import * as THREE from 'three';

/**
 * Occlusion by the hills (graphics tranche 4). From Start Bay the hills between the bay and the harbour hide most of
 * the two towns, the river and its boats, yet they were drawn: about 1,150 draw calls in a view from the bay towards
 * the harbour mouth (docs/GRAPHICS_ROADMAP.md §4). Here the ground itself is the occluder. The scenery is registered
 * in groups (each mesh or terrain chunk), each covering some cells of a 64 m grid. From the camera, a line of sight is
 * traced over the ground to each cell that holds scenery, giving the lowest height a thing there must reach to be
 * seen over the hills between; a group that rises above it in none of its cells is hidden: moved to a layer the
 * camera does not draw, which leaves it out of the view, the water's reflection and the sun's shadows alike.
 *
 * The roadmap asked for visibility precomputed for each area of water. Computed from the camera instead, the answer
 * holds for the camera's own height (a drone view over the hills sees the town; a boat's view does not) and needs no
 * data file. A new set of sight lines is traced each time the camera has moved 30 m, a few thousand cells a frame
 * (6 to 9 ms for all 12,100 cells in the page under software rendering, E; on 32 m cells about eight times as long,
 * for 2% more hidden). Cheaper horizon sweeps
 * (XDraw: each cell's horizon from its neighbours') were tried first and measured against exact sight lines on the
 * real ground: taking the lower neighbour hid a quarter less than it could, and interpolating wrongly hid moored boats
 * up the river, where the line of sight runs along a narrow valley (§4).
 *
 * Things that move (the ferries and other traffic, the trains, the woods' chunks, which are built and dropped as
 * the camera moves) are looked up every few frames against the last sweep where they are now.
 *
 * It errs towards showing things: the ground is taken at the lowest point of each cell, the eye a few metres above
 * the camera and the sight lines' ends a margin above the scenery's top; trees and buildings occlude nothing.
 * Anything near the camera, outside the grid or not yet known is shown.
 */

/** A grid of ground heights (m ODN): rows south to north, cell centres at e0 + (i + 0.5)·cell. */
export interface HeightGrid {
  e0: number;
  n0: number;
  cell: number;
  nx: number;
  ny: number;
  values: ArrayLike<number>;
}

/** The grid's cell (m). */
export const OCCLUSION_CELL_M = 64;
/** The eye is taken this far above the camera (m), so a short move between sweeps cannot reveal what was hidden. */
const EYE_LIFT_M = 8;
/**
 * A sight line ends this far above the scenery's top (m, at distance d m): for the parts of a cell away from its
 * centre (E: with it no group was wrongly hidden at ten viewpoints over the harbour, river and bay, §4).
 */
const margin = (d: number) => 5 + 0.01 * d;
// Sight lines are traced in steps of a cell (skipping a cell whose corner a line clips errs towards showing).
/** A new sweep after the camera moves this far (m) or rises or falls this far. */
const RESWEEP_M = 30;
const RESWEEP_UP_M = 4;
/** Beyond this jump (a cut, a restart elsewhere) nothing is hidden until the next sweep is done. */
const JUMP_M = 150;
/** Within this distance of the camera (m) nothing is hidden (its shadows fall in view; E). */
const NEAR_M = 400;
/** Floating things stand this high above the chart datum at most (high water springs and the thing's own height). */
const FLOAT_TOP_ODN = 3.5;

const HIDDEN_MASK = 1 << 1;
const SHOWN_MASK = 1 << 0;

interface Entry {
  meshes: THREE.Object3D[];
  i0: number;
  i1: number;
  j0: number;
  j1: number;
  /** Top (m ODN) and the footprint's middle (e, n) and half width, for the near test. */
  top: number;
  e: number;
  n: number;
  half: number;
  hidden: boolean;
}

/** A moving thing's meshes and its bounds in its own frame, kept for the next look. */
interface Mover {
  meshes: THREE.Object3D[];
  box: THREE.Box3;
  hidden: boolean;
}

/** Moving things are looked up this often (frames). */
const MOVER_EVERY = 8;

interface Sweep {
  e: number;
  n: number;
  h: number;
  /** The next of `targets` to trace. */
  k: number;
  need: Float32Array;
}

export class OcclusionCuller {
  readonly e0: number;
  readonly n0: number;
  readonly nx: number;
  readonly ny: number;
  /** The cell (m). */
  readonly cell: number;
  /** Lowest ground in each cell (m ODN). */
  private readonly low: Float32Array;
  /** The lowest height seen in each cell from the last finished sweep's eye (m ODN); NaN where not traced. */
  private need: Float32Array;
  private readonly entries: Entry[] = [];
  /** The cells holding scenery (traced each sweep), once registration is done. */
  private targets?: Uint32Array;
  /** The eye (e, h, n) of the last sweep started. */
  private readonly eye = new THREE.Vector3(Infinity, 0, 0);
  private job?: Sweep;
  /** The eye of the last finished sweep. */
  private last?: Sweep;
  private swept = false;
  private frames = 0;
  private readonly movers = new WeakMap<THREE.Object3D, Mover>();
  private readonly moving: (() => Iterable<THREE.Object3D>)[] = [];
  private readonly movingNow = new Set<Mover>();
  enabled = true;

  constructor(grids: readonly HeightGrid[], cell = OCCLUSION_CELL_M) {
    const g = grids[0]!;
    const C = cell;
    this.cell = cell;
    this.e0 = g.e0;
    this.n0 = g.n0;
    this.nx = Math.ceil((g.nx * g.cell) / C);
    this.ny = Math.ceil((g.ny * g.cell) / C);
    this.low = new Float32Array(this.nx * this.ny).fill(Infinity);
    for (const h of grids) {
      for (let j = 0; j < h.ny; j++) {
        const gj = Math.floor((h.n0 + (j + 0.5) * h.cell - this.n0) / C);
        if (gj < 0 || gj >= this.ny) continue;
        for (let i = 0; i < h.nx; i++) {
          const gi = Math.floor((h.e0 + (i + 0.5) * h.cell - this.e0) / C);
          if (gi < 0 || gi >= this.nx) continue;
          const v = h.values[j * h.nx + i]!;
          const k = gj * this.nx + gi;
          if (v < this.low[k]!) this.low[k] = v;
        }
      }
    }
    for (let k = 0; k < this.low.length; k++) if (!Number.isFinite(this.low[k]!)) this.low[k] = -50;
    this.need = new Float32Array(this.nx * this.ny).fill(NaN);
  }

  /**
   * Register each mesh (or LOD) under `root` that `take` accepts and whose footprint is under `maxSpan` m across, as
   * its own group. `floating`: the root sits at the water's surface (its heights above the surface), not on the land.
   */
  register(root: THREE.Object3D, take: (o: THREE.Object3D) => boolean, floating = false, maxSpan = 2000): void {
    root.updateMatrixWorld(true);
    const toRoot = new THREE.Matrix4().copy(root.matrixWorld).invert();
    const m = new THREE.Matrix4();
    const box = new THREE.Box3();
    const visit = (o: THREE.Object3D): void => {
      if (!take(o)) return;
      const lod = (o as THREE.LOD).isLOD ? (o as THREE.LOD) : undefined;
      const mesh = (o as THREE.Mesh).isMesh ? (o as THREE.Mesh) : undefined;
      if (!lod && !mesh) {
        for (const c of o.children) visit(c);
        return;
      }
      const meshes: THREE.Object3D[] = lod ? lod.levels.map((l) => l.object) : [o];
      const sizer = lod ? (lod.levels[lod.levels.length - 1]!.object as THREE.Mesh) : mesh!;
      const im = sizer as THREE.InstancedMesh;
      if (im.isInstancedMesh) {
        if (!im.boundingBox) im.computeBoundingBox();
        box.copy(im.boundingBox!);
      } else {
        if (!sizer.geometry.boundingBox) sizer.geometry.computeBoundingBox();
        box.copy(sizer.geometry.boundingBox!);
      }
      if (box.isEmpty()) return;
      box.applyMatrix4(m.multiplyMatrices(toRoot, sizer.matrixWorld));
      const span = Math.max(box.max.x - box.min.x, box.max.z - box.min.z);
      if (span > maxSpan) return;
      const C = this.cell;
      // e = x, n = -z.
      this.entries.push({
        meshes,
        i0: Math.floor((box.min.x - this.e0) / C),
        i1: Math.floor((box.max.x - this.e0) / C),
        j0: Math.floor((-box.max.z - this.n0) / C),
        j1: Math.floor((-box.min.z - this.n0) / C),
        top: floating ? Math.max(box.max.y, 0) + FLOAT_TOP_ODN : box.max.y + 1,
        e: (box.min.x + box.max.x) / 2,
        n: -(box.min.z + box.max.z) / 2,
        half: span / 2,
        hidden: false,
      });
    };
    for (const c of root.children) visit(c);
    this.targets = undefined;
  }

  /** Look up what `list` gives (things that move, or come and go) every few frames, where each is then. */
  track(list: () => Iterable<THREE.Object3D>): void {
    this.moving.push(list);
  }

  /** Groups registered, how many are hidden now, and how many cells each sweep traces. */
  get counts(): { groups: number; hidden: number; cells: number } {
    return { groups: this.entries.length, hidden: this.entries.filter((e) => e.hidden).length, cells: this.cells().length };
  }

  /**
   * Follow the camera (world position) and the water level (m ODN; the world's y = 0): start a sweep when it has moved
   * far enough, trace up to `budget` cells of it, and when it is done show or hide each group.
   */
  update(camera: THREE.Vector3, waterLevel: number, budget = Infinity): void {
    if (!this.enabled) {
      this.job = undefined;
      if (this.swept) this.showAll();
      return;
    }
    const lookMovers = this.frames++ % MOVER_EVERY === 0;
    const e = camera.x;
    const n = -camera.z;
    const h = camera.y + waterLevel + EYE_LIFT_M;
    const moved = Math.hypot(e - this.eye.x, n - this.eye.z);
    if (moved > JUMP_M && this.swept) this.showAll();
    if (moved >= RESWEEP_M || Math.abs(h - this.eye.y) >= RESWEEP_UP_M) {
      this.eye.set(e, h, n);
      this.job = { e, n, h, k: 0, need: new Float32Array(this.nx * this.ny).fill(NaN) };
    }
    const job = this.job;
    if (!job) {
      if (lookMovers) this.applyMovers(waterLevel);
      return;
    }
    const cells = this.cells();
    const end = Math.min(cells.length, job.k + budget);
    for (; job.k < end; job.k++) {
      const c = cells[job.k]!;
      job.need[c] = this.trace(job, c % this.nx, Math.floor(c / this.nx));
    }
    if (job.k < cells.length) {
      if (lookMovers) this.applyMovers(waterLevel);
      return;
    }
    this.need = job.need;
    this.last = job;
    this.job = undefined;
    this.swept = true;
    this.apply(job);
    this.applyMovers(waterLevel);
  }

  /** The lowest height (m ODN) seen at (e, n) from the last sweep, or undefined where not traced. */
  needAt(e: number, n: number): number | undefined {
    const i = Math.floor((e - this.e0) / this.cell);
    const j = Math.floor((n - this.n0) / this.cell);
    if (i < 0 || j < 0 || i >= this.nx || j >= this.ny) return undefined;
    const v = this.need[j * this.nx + i]!;
    return Number.isNaN(v) ? undefined : v;
  }

  /** Every cell any group covers, inside the grid. */
  private cells(): Uint32Array {
    if (this.targets) return this.targets;
    const set = new Set<number>();
    for (const en of this.entries) {
      for (let j = Math.max(0, en.j0); j <= Math.min(this.ny - 1, en.j1); j++) {
        for (let i = Math.max(0, en.i0); i <= Math.min(this.nx - 1, en.i1); i++) set.add(j * this.nx + i);
      }
    }
    return (this.targets = Uint32Array.from(set));
  }

  /** Show everything (the culler off, or the camera jumped). */
  private showAll(): void {
    for (const en of this.entries) this.set(en, false);
    for (const mv of this.movingNow) this.set(mv, false);
    this.swept = false;
  }

  /** A cell's horizon from the last sweep, traced now if that sweep did not (a moving thing has come there). */
  private cellNeed(c: number): number {
    let v = this.need[c]!;
    if (Number.isNaN(v) && this.last) v = this.need[c] = this.trace(this.last, c % this.nx, Math.floor(c / this.nx));
    return v;
  }

  /**
   * Show or hide each moving thing by where it is now (its bounds in the world: the land and the water share one
   * datum, so m ODN = y + the water level).
   */
  private applyMovers(waterLevel: number): void {
    if (!this.swept || !this.last) return;
    const eye = this.last;
    const C = this.cell;
    const box = new THREE.Box3();
    const seen = new Set<Mover>();
    for (const list of this.moving) {
      for (const root of list()) {
        let mv = this.movers.get(root);
        if (!mv) {
          const meshes: THREE.Object3D[] = [];
          // Meshes and lines only: particles and sprites (spray, smoke) move on their own and are always drawn.
          root.traverse((o) => {
            if ((o as THREE.Mesh).isMesh || (o as THREE.Line).isLine) meshes.push(o);
          });
          // Bounds in the root's own frame (an instanced mesh: of its instances).
          const local = new THREE.Box3();
          root.updateMatrixWorld(true);
          const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
          const m = new THREE.Matrix4();
          for (const o of meshes) {
            const im = o as THREE.InstancedMesh;
            const g = (o as THREE.Mesh).geometry;
            if (im.isInstancedMesh) {
              if (!im.boundingBox) im.computeBoundingBox();
              box.copy(im.boundingBox!);
            } else {
              if (!g.boundingBox) g.computeBoundingBox();
              box.copy(g.boundingBox!);
            }
            if (!box.isEmpty()) local.union(box.applyMatrix4(m.multiplyMatrices(inv, o.matrixWorld)));
          }
          mv = { meshes, box: local, hidden: false };
          this.movers.set(root, mv);
        }
        seen.add(mv);
        if (mv.box.isEmpty()) continue;
        box.copy(mv.box).applyMatrix4(root.matrixWorld);
        const top = box.max.y + waterLevel + 1;
        const i0 = Math.floor((box.min.x - this.e0) / C);
        const i1 = Math.floor((box.max.x - this.e0) / C);
        const j0 = Math.floor((-box.max.z - this.n0) / C);
        const j1 = Math.floor((-box.min.z - this.n0) / C);
        const e = (box.min.x + box.max.x) / 2;
        const n = -(box.min.z + box.max.z) / 2;
        const half = Math.max(box.max.x - box.min.x, box.max.z - box.min.z) / 2;
        let shown = Math.hypot(e - eye.e, n - eye.n) - half < NEAR_M || i0 < 0 || j0 < 0 || i1 >= this.nx || j1 >= this.ny;
        for (let j = Math.max(0, j0); !shown && j <= Math.min(this.ny - 1, j1); j++) {
          for (let i = Math.max(0, i0); i <= Math.min(this.nx - 1, i1); i++) {
            if (!(this.cellNeed(j * this.nx + i) > top)) {
              shown = true;
              break;
            }
          }
        }
        this.set(mv, !shown);
      }
    }
    // Gone (a vessel moored up, a wood's chunk rebuilt): forget them.
    for (const mv of this.movingNow) if (!seen.has(mv)) this.set(mv, false);
    this.movingNow.clear();
    for (const mv of seen) this.movingNow.add(mv);
  }

  private set(en: Entry | Mover, hidden: boolean): void {
    if (en.hidden === hidden) return;
    en.hidden = hidden;
    for (const o of en.meshes) o.layers.mask = hidden ? HIDDEN_MASK : SHOWN_MASK;
  }

  /**
   * The lowest height a thing in cell (i, j) must reach to be seen from the eye (m ODN, less the margin): the eye's
   * height plus the steepest slope up to the ground along the line between, times the distance.
   */
  private trace(eye: Sweep, i: number, j: number): number {
    const C = this.cell;
    const ce = this.e0 + (i + 0.5) * C;
    const cn = this.n0 + (j + 0.5) * C;
    const de = ce - eye.e;
    const dn = cn - eye.n;
    const d = Math.hypot(de, dn);
    if (d < C) return -Infinity;
    const vi = Math.floor((eye.e - this.e0) / C);
    const vj = Math.floor((eye.n - this.n0) / C);
    const steps = Math.ceil(d / C);
    let slope = -Infinity;
    for (let s = 1; s < steps; s++) {
      const t = s / steps;
      const pi = Math.floor((eye.e + de * t - this.e0) / C);
      const pj = Math.floor((eye.n + dn * t - this.n0) / C);
      if (pi === i && pj === j) break;
      if ((pi === vi && pj === vj) || pi < 0 || pj < 0 || pi >= this.nx || pj >= this.ny) continue;
      const sl = (this.low[pj * this.nx + pi]! - eye.h) / (d * t);
      if (sl > slope) slope = sl;
    }
    return eye.h + slope * d - margin(d);
  }

  /** Hide each group that rises above the horizon in none of its cells. */
  private apply(eye: Sweep): void {
    const nx = this.nx;
    const ny = this.ny;
    for (const en of this.entries) {
      // Near the camera, or partly or wholly outside the grid: shown.
      let seen = Math.hypot(en.e - eye.e, en.n - eye.n) - en.half < NEAR_M || en.i0 < 0 || en.j0 < 0 || en.i1 >= nx || en.j1 >= ny;
      for (let j = Math.max(0, en.j0); !seen && j <= Math.min(ny - 1, en.j1); j++) {
        for (let i = Math.max(0, en.i0); i <= Math.min(nx - 1, en.i1); i++) {
          if (!(this.need[j * nx + i]! > en.top)) {
            seen = true;
            break;
          }
        }
      }
      this.set(en, !seen);
    }
  }
}
