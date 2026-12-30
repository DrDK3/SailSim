import * as THREE from 'three';
import { flagFlutter, type FlagWind } from '../flagMotion';
import { NEAR_MESHES, NEAR_RANGE, planNear, type NearMesh, type NearWall, type NearWorld, type Part, type Thing } from './nearPlan';

/**
 * Gull Britannia: (houses2) the pool that draws the small real things (nearPlan.ts) about the camera and nowhere else: one
 * instanced mesh a shape, filled again whenever the camera has gone a few metres, nearest wall first, until the preset's
 * triangles are spent. Nothing pops: a thing on a wall goes back into it over the last metres of its range, one on the
 * ground goes down into it, and the wall's painted pipe or hood comes up as the real one goes (`uNearEye`, which the
 * facade's shader reads too: its w is how far off the real ones are whole). Where the triangles run out before the range
 * does, that range is what shrinks, so there is never a painted pipe beside a real one, nor a wall with neither.
 */

/** The bands over which a thing goes (m before the end of its range). */
export const FADE_M = 3;
/** The pool is filled again when the camera has gone this far (m). */
const STEP_M = 4;
/** Floats an instance: its matrix, colour, and the way out of its wall, how far it sinks and its range. */
const STRIDE = 16 + 3 + 4;

export const NEAR_CAP = { high: 56_000, low: 15_000 } as const;
/** On the lower preset things are seen from this share of their range. */
export const NEAR_LOW_REACH = 0.62;

class Shape {
  pos: number[] = [];
  col: number[] = [];
  tri(a: number[], b: number[], c: number[], g = 1): this {
    this.pos.push(...a, ...b, ...c);
    for (let i = 0; i < 9; i++) this.col.push(g);
    return this;
  }
  quad(a: number[], b: number[], c: number[], d: number[], g = 1): this {
    return this.tri(a, b, c, g).tri(a, c, d, g);
  }
  /** A box without its underside, from (x0, y0, z0) to (x1, y1, z1). */
  box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, g = 1): this {
    return this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], g)
      .quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], g)
      .quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], g)
      .quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], g)
      .quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], g);
  }
  /** Turned about the y axis: [radius, height, tone] up the side. */
  lathe(prof: readonly (readonly [number, number, number])[], seg: number, cx = 0, cz = 0): this {
    for (let k = 1; k < prof.length; k++) {
      const [r0, y0] = prof[k - 1]!;
      const [r1, y1, g] = prof[k]!;
      for (let i = 0; i < seg; i++) {
        const a = (i / seg) * 2 * Math.PI;
        const b = ((i + 1) / seg) * 2 * Math.PI;
        const p = (r: number, t: number, y: number) => [cx + r * Math.sin(t), y, cz + r * Math.cos(t)];
        if (r0 > 0) this.tri(p(r0, a, y0), p(r0, b, y0), p(r1, b, y1), g);
        if (r1 > 0) this.tri(p(r0, a, y0), p(r1, b, y1), p(r1, a, y1), g);
      }
    }
    return this;
  }
  geometry(smooth = false): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.computeVertexNormals();
    if (smooth) {
      // Round the axis: a bar's facets do not show.
      const n = g.getAttribute('normal');
      for (let i = 0; i < n.count; i++) {
        const x = this.pos[i * 3]!;
        const z = this.pos[i * 3 + 2]!;
        const l = Math.hypot(x, z) || 1;
        n.setXYZ(i, x / l, 0, z / l);
      }
    }
    return g;
  }
}

/** The shapes, each in its own unit frame: x along the wall (from −½ to ½), y up from 0, z out of the wall from 0. */
export function nearShape(mesh: NearMesh, low: boolean): THREE.BufferGeometry {
  const s = new Shape();
  switch (mesh) {
    case 'pipe':
      // An open round bar of radius 1 from y 0 to 1.
      return s.lathe([[1, 0, 1], [1, 1, 1]], low ? 6 : 8).geometry(true);
    case 'gutter': {
      // An ogee gutter from below: its flat bottom, the curve of its front, the lip, and the dark bed inside.
      const f: [number, number][] = [[0, -1], [0.5, -1], [0.66, -0.72], [0.8, -0.42], [1, -0.28], [1, 0]];
      for (let k = 1; k < f.length; k++) s.quad([-0.5, f[k - 1]![1], f[k - 1]![0]], [0.5, f[k - 1]![1], f[k - 1]![0]], [0.5, f[k]![1], f[k]![0]], [-0.5, f[k]![1], f[k]![0]]);
      s.quad([-0.5, 0, 1], [0.5, 0, 1], [0.5, 0, 0.9], [-0.5, 0, 0.9]);
      s.quad([-0.5, 0, 0.9], [0.5, 0, 0.9], [0.5, -0.4, 0.8], [-0.5, -0.4, 0.8], 0.6);
      s.quad([-0.5, -0.4, 0.8], [0.5, -0.4, 0.8], [0.5, -0.4, 0], [-0.5, -0.4, 0], 0.35);
      for (const x of [-0.5, 0.5]) for (let k = 1; k < f.length; k++) {
        const p = [x, f[k - 1]![1], f[k - 1]![0]];
        const q = [x, f[k]![1], f[k]![0]];
        if (x < 0) s.tri([x, 0, 0], p, q);
        else s.tri([x, 0, 0], q, p);
      }
      return s.geometry();
    }
    case 'hopper': {
      // A rainwater head: narrow at the pipe, wide at the mouth, a rim round it.
      const b = [0.19, 0.12, 0.6];
      const r = (w: number, y: number, z0: number, z1: number) => [[-w, y, z1], [w, y, z1], [w, y, z0], [-w, y, z0]];
      const a = r(b[0]!, 0, b[1]!, b[2]!);
      const c = r(0.44, 0.72, 0, 0.92);
      const d = r(0.5, 0.74, 0, 1);
      const e = r(0.5, 1, 0, 1);
      for (const [p, q] of [[a, c], [d, e]] as const) for (let i = 0; i < 4; i++) if (i !== 2) s.quad(p[i]!, p[(i + 1) % 4]!, q[(i + 1) % 4]!, q[i]!);
      s.quad(d[1]!, d[0]!, d[3]!, d[2]!, 0.8);
      s.quad(e[0]!, e[1]!, e[2]!, e[3]!, 0.25);
      return s.geometry();
    }
    case 'box':
      return s.box(-0.5, 0.5, 0, 1, 0, 1).geometry();
    case 'bottles': {
      // Two pint bottles, full, with foil tops (m: not scaled).
      for (const x of [-0.052, 0.05]) s.lathe([[0.037, 0, 0.7], [0.037, 0.13, 0.72], [0.019, 0.18, 0.74], [0.019, 0.21, 0.5], [0.023, 0.212, 0.45], [0.021, 0.228, 0.55], [0, 0.23, 0.6]], low ? 6 : 8, x, x > 0 ? 0.02 : -0.01);
      return s.geometry();
    }
    case 'bin':
      // A galvanised bin: ribbed by its tone, a rolled rim, a lid that overhangs with its handle.
      s.lathe([[0.82, 0, 1], [0.84, 0.05, 0.6], [0.88, 0.25, 0.95], [0.89, 0.28, 1.15], [0.93, 0.55, 0.92], [0.94, 0.58, 1.15], [0.98, 0.82, 0.92], [1.06, 0.83, 0.5], [1.06, 0.9, 1.1], [0.7, 0.96, 1.05], [0, 0.985, 1]], low ? 8 : 12);
      s.box(-0.24, 0.24, 0.96, 1.03, -0.05, 0.05, 0.8);
      for (const x of [-1, 1]) s.box(x * 1.02 - 0.07, x * 1.02 + 0.07, 0.6, 0.68, -0.22, 0.22, 0.7);
      return s.geometry();
    case 'bunker': {
      // A coal bunker: high at the wall, its lid sloping to the front, a hatch at the foot.
      const [h0, h1] = [0.94, 0.72];
      s.quad([-0.5, 0, 1], [0.5, 0, 1], [0.5, h1, 1], [-0.5, h1, 1]);
      s.quad([0.5, 0, 1], [0.5, 0, 0], [0.5, h0, 0], [0.5, h1, 1], 0.95);
      s.quad([-0.5, 0, 0], [-0.5, 0, 1], [-0.5, h1, 1], [-0.5, h0, 0], 0.95);
      const [a, b] = [0.035, 0.06];
      s.quad([-0.5 - a, h1 + b, 1 + a], [0.5 + a, h1 + b, 1 + a], [0.5 + a, h0 + b, 0], [-0.5 - a, h0 + b, 0], 0.55);
      s.quad([-0.5 - a, h1 - 0.01, 1 + a], [0.5 + a, h1 - 0.01, 1 + a], [0.5 + a, h1 + b, 1 + a], [-0.5 - a, h1 + b, 1 + a], 0.45);
      for (const x of [-1, 1]) {
        const p = [x * (0.5 + a), h1 - 0.01, 1 + a];
        const q = [x * (0.5 + a), h0 - 0.01, 0];
        const t = [x * (0.5 + a), h0 + b, 0];
        const u = [x * (0.5 + a), h1 + b, 1 + a];
        if (x > 0) s.quad(p, q, t, u, 0.45);
        else s.quad(q, p, u, t, 0.45);
      }
      s.box(-0.24, 0.24, 0.05, 0.36, 1, 1.03, 0.4);
      return s.geometry();
    }
    case 'rail': {
      // A panel of cast railings: two rails, bars with their spear heads.
      const bar = 0.011;
      const n = low ? 6 : 8;
      for (const y of [0.1, 0.86]) s.box(-0.5, 0.5, y, y + 0.028, -0.014, 0.014);
      for (let i = 0; i < n; i++) {
        const x = -0.5 + (i + 0.5) / n;
        const ends = [[x - bar, bar], [x + bar, bar], [x + bar, -bar], [x - bar, -bar]] as const;
        for (let k = 0; k < 4; k++) {
          const [p, q] = [ends[k]!, ends[(k + 1) % 4]!];
          s.quad([p[0], 0, p[1]], [q[0], 0, q[1]], [q[0], 0.92, q[1]], [p[0], 0.92, p[1]]);
          s.tri([x + (p[0] - x) * 2, 0.93, p[1] * 2], [x + (q[0] - x) * 2, 0.93, q[1] * 2], [x, 1.05, 0]);
        }
      }
      return s.geometry();
    }
    case 'sheet':
    case 'shirt': {
      // Hung cloth, y from 0 down to −1: a sheet or a towel; a shirt by its tails, its sleeves hanging past the yoke.
      const strip = (xs: (y: number) => [number, number], y0: number, y1: number, nx: number, ny: number, g: number) => {
        for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
          const ya = y0 + ((y1 - y0) * j) / ny;
          const yb = y0 + ((y1 - y0) * (j + 1)) / ny;
          const at = (y: number, f: number) => [xs(y)[0] + (xs(y)[1] - xs(y)[0]) * f, y, 0];
          s.quad(at(yb, i / nx), at(yb, (i + 1) / nx), at(ya, (i + 1) / nx), at(ya, i / nx), g);
        }
      };
      if (mesh === 'sheet') strip(() => [-0.5, 0.5], 0, -1, low ? 4 : 6, low ? 3 : 4, 1);
      else {
        strip((y) => [-0.34 + 0.03 * y, 0.34 - 0.03 * y], 0, -0.78, low ? 2 : 4, low ? 2 : 3, 1);
        for (const x of [-1, 1]) strip((y) => { const c = x * (0.33 + 0.12 * Math.min(1, (-y - 0.55) / 0.3)); return [c - 0.085, c + 0.085]; }, -0.58, -1, 1, 2, 0.93);
      }
      return s.geometry();
    }
  }
}

const NEAR_PARS = /* glsl */ `
attribute vec4 aSink;
uniform vec4 uNearEye;
#ifdef NEAR_CLOTH
uniform vec4 uNearWind;
uniform float uNearTime;
#endif`;

/** The vertex's place: back into its wall, or down into the ground, over the last metres of its range; cloth in the wind. */
const NEAR_BEGIN = /* glsl */ `
{
	vec3 mx = instanceMatrix[0].xyz;
	vec3 my = instanceMatrix[1].xyz;
	vec3 mz = instanceMatrix[2].xyz;
#ifdef NEAR_CLOTH
	float hang = -position.y * length(my);
	float ph = instanceMatrix[3].x * 1.7 + instanceMatrix[3].z * 2.3;
	vec3 nz = normalize(mz);
	float lean = dot(uNearWind.xy, nz.xz);
	float wave = uNearWind.z * (sin(uNearTime * uNearWind.w * 6.2832 + ph + position.x * 3.0 + hang * 2.0) * 0.6 + 0.4 * sin(uNearTime * uNearWind.w * 11.3 + ph * 1.9 - position.x * 4.0));
	float swing = (lean + 0.16 * wave) * hang * (0.55 + 0.45 * hang);
	transformed.z += swing / length(mz);
	transformed.y += 0.5 * swing * swing / max(hang, 0.05) / length(my);
	// A fold turned from the light is a little darker: lit by its flat normal alone a sheet reads as a card.
	vColor.rgb *= 0.9 + 0.1 * sin(position.x * 9.0 + ph + wave) * min(1.0, hang + 0.3) - 0.14 * wave * min(1.0, hang);
#endif
	float reach = min(aSink.w, uNearEye.w);
	if (aSink.z > 0.0) {
		vec3 there = (instanceMatrix * vec4(transformed, 1.0)).xyz;
		float gone = smoothstep(reach - ${FADE_M.toFixed(1)}, reach, distance(there, uNearEye.xyz));
		vec3 back = vec3(-aSink.x, 0.0, -aSink.y) * gone * aSink.z;
		transformed += vec3(dot(back, mx) / dot(mx, mx), dot(back, my) / dot(my, my), dot(back, mz) / dot(mz, mz));
		if (gone >= 1.0) transformed = vec3(0.0);
	} else {
		transformed *= 1.0 - smoothstep(reach - ${FADE_M.toFixed(1)}, reach, distance(instanceMatrix[3].xyz, uNearEye.xyz));
	}
}`;

export interface NearUniforms {
  /** The camera in the fixed scenery's frame (x, y m ODN, z), and the range within which the real things stand. */
  uNearEye: { value: THREE.Vector4 };
}

export class NearThings {
  readonly group = new THREE.Group();
  /** What the walls plan, for the tests and the tools. */
  drawn = { things: 0, triangles: 0, reach: 0 };
  private readonly cells = new Map<number, number[]>();
  private readonly plans = new Map<number, { list: { mesh: number; at: Float32Array }[]; triangles: number; things: number }>();
  private readonly turns = new Map<string, [number, number]>();
  private readonly meshes: THREE.InstancedMesh[] = [];
  private readonly sinks: THREE.InstancedBufferAttribute[] = [];
  private readonly tris: number[] = [];
  private readonly last = new THREE.Vector3(NaN, NaN, NaN);
  private target = 0;
  private readonly wind = { value: new THREE.Vector4() };
  private readonly time = { value: 0 };
  private static readonly CELL = 16;

  constructor(
    private readonly walls: readonly NearWall[],
    private readonly world: NearWorld,
    private readonly uniforms: NearUniforms,
    private readonly low: boolean,
  ) {
    this.group.name = 'near-things';
    const C = NearThings.CELL;
    walls.forEach((w, i) => {
      const cells = new Set<number>();
      const L = Math.hypot(w.p1[0] - w.p0[0], w.p1[1] - w.p0[1]);
      for (let k = 0, n = Math.ceil(L / 8); k <= n; k++) cells.add(NearThings.key(Math.floor((w.p0[0] + ((w.p1[0] - w.p0[0]) * k) / n) / C), Math.floor((w.p0[1] + ((w.p1[1] - w.p0[1]) * k) / n) / C)));
      for (const c of cells) (this.cells.get(c) ?? this.cells.set(c, []).get(c)!).push(i);
    });
    const plain = this.material(false);
    const cloth = this.material(true);
    for (const mesh of NEAR_MESHES) {
      const hung = mesh === 'sheet' || mesh === 'shirt';
      const geo = nearShape(mesh, low);
      const m = new THREE.InstancedMesh(geo, hung ? cloth : plain, 1);
      m.name = 'near-things';
      m.count = 0;
      m.visible = false;
      m.frustumCulled = false;
      m.receiveShadow = true;
      // What stands on the ground throws a shade of its own; what hangs on a wall has its shade painted there.
      m.castShadow = !low && (mesh === 'bin' || mesh === 'bunker' || hung);
      this.tris.push(geo.getAttribute('position').count / 3);
      this.meshes.push(m);
      this.sinks.push(new THREE.InstancedBufferAttribute(new Float32Array(4), 4));
      this.room(this.meshes.length - 1, low ? 64 : 256);
      this.group.add(m);
    }
  }

  private static key(i: number, j: number): number {
    return (i + 5000) * 100003 + j + 5000;
  }

  private material(cloth: boolean): THREE.MeshStandardMaterial {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, side: cloth ? THREE.DoubleSide : THREE.FrontSide });
    if (cloth) m.defines = { ...(m.defines ?? {}), NEAR_CLOTH: '' };
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uNearEye = this.uniforms.uNearEye;
      sh.uniforms.uNearWind = this.wind;
      sh.uniforms.uNearTime = this.time;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>${NEAR_PARS}`).replace('#include <begin_vertex>', `#include <begin_vertex>${NEAR_BEGIN}`);
    };
    m.customProgramCacheKey = () => (cloth ? 'near-cloth' : 'near-things');
    return m;
  }

  /** Room for `n` instances of mesh k. */
  private room(k: number, n: number): void {
    const m = this.meshes[k]!;
    if (m.instanceMatrix.count >= n && m.instanceColor) return;
    const size = Math.ceil(n * 1.3);
    m.dispose();
    m.instanceMatrix = new THREE.InstancedBufferAttribute(new Float32Array(size * 16), 16).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedMesh['instanceMatrix'];
    m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(size * 3), 3).setUsage(THREE.DynamicDrawUsage);
    const sink = new THREE.InstancedBufferAttribute(new Float32Array(size * 4), 4).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute;
    this.sinks[k] = sink;
    m.geometry.setAttribute('aSink', sink);
  }

  /** How far a wall's gutter runs on at each end, to meet the next wall's round a corner that stands out (m). */
  private turnOf(i: number): [number, number] {
    const w = this.walls[i]!;
    const key = String(i);
    const known = this.turns.get(key);
    if (known) return known;
    const out: [number, number] = [0, 0];
    const C = NearThings.CELL;
    const way = Math.atan2(w.p1[1] - w.p0[1], w.p1[0] - w.p0[0]);
    for (const [end, p] of [[0, w.p0], [1, w.p1]] as const) {
      const ci = Math.floor(p[0] / C);
      const cj = Math.floor(p[1] / C);
      for (let a = ci - 1; a <= ci + 1; a++) for (let b = cj - 1; b <= cj + 1; b++) for (const j of this.cells.get(NearThings.key(a, b)) ?? []) {
        const o = this.walls[j]!;
        if (j === i || o.num !== w.num || o.gable || !o.gutter || Math.abs(o.eaves - w.eaves) > 0.02) continue;
        const q = end === 0 ? o.p1 : o.p0;
        if (Math.hypot(q[0] - p[0], q[1] - p[1]) > 0.05) continue;
        const t = Math.atan2(o.p1[1] - o.p0[1], o.p1[0] - o.p0[0]) - way;
        const turn = Math.atan2(Math.sin(end ? t : -t), Math.cos(end ? t : -t));
        // Counter-clockwise outlines: a turn to the left is a corner that stands out.
        if (turn > 0.1 && turn < 2.2) out[end] = Math.min(0.2, 0.125 * Math.tan(turn / 2));
        else if (turn < -0.1) out[end] = -0.01;
      }
    }
    this.turns.set(key, out);
    return out;
  }

  /** The things of wall i (for the tests: as planned, not as cached). */
  things(i: number): Thing[] {
    return planNear(this.walls[i]!, this.world, this.turnOf(i));
  }

  private planOf(i: number) {
    let p = this.plans.get(i);
    if (p) return p;
    const w = this.walls[i]!;
    const len = Math.hypot(w.p1[0] - w.p0[0], w.p1[1] - w.p0[1]) || 1;
    const ae = (w.p1[0] - w.p0[0]) / len;
    const an = (w.p1[1] - w.p0[1]) / len;
    const things = this.things(i);
    const by = new Map<number, Part[]>();
    let triangles = 0;
    for (const t of things) for (const q of t.parts) {
      const k = NEAR_MESHES.indexOf(q.mesh);
      (by.get(k) ?? by.set(k, []).get(k)!).push(q);
      triangles += this.tris[k]!;
    }
    // From (u, h, v) to the scene: u along the wall, v out of it, z = −n.
    const dir = (d: readonly [number, number, number]) => [ae * d[0] + an * d[2], d[1], -(an * d[0] - ae * d[2])] as const;
    const list = [...by].map(([mesh, parts]) => {
      const at = new Float32Array(parts.length * STRIDE);
      parts.forEach((q, j) => {
        const o = dir(q.at);
        at.set([...dir(q.x), 0, ...dir(q.y), 0, ...dir(q.z), 0, o[0] + w.p0[0], o[1], o[2] - w.p0[1], 1, ...q.rgb, an, ae, q.sink, q.range * (this.low ? NEAR_LOW_REACH : 1)], j * STRIDE);
      });
      return { mesh, at };
    });
    p = { list, triangles, things: things.length };
    if (this.plans.size > 4000) this.plans.clear();
    this.plans.set(i, p);
    return p;
  }

  /** `eye`: the camera in the fixed scenery's frame. */
  update(eye: THREE.Vector3, time: number, wind: FlagWind, reduced: boolean): void {
    const to = this.uniforms.uNearEye.value;
    const gone = Number.isNaN(this.last.x) ? Infinity : this.last.distanceTo(eye);
    if (gone > STEP_M) {
      this.fill(eye);
      // A leap (a file's start, a photograph) shows at once what is there; in flight the range grows as it is filled.
      if (gone > 25) to.w = this.target;
      this.last.copy(eye);
    }
    const most = this.target - Math.min(STEP_M, this.last.distanceTo(eye));
    const dt = Math.min(0.1, Math.max(0, time - this.time.value));
    to.set(eye.x, eye.y, eye.z, Math.min(most, to.w + 12 * dt + (gone > 25 ? STEP_M : 0)));
    this.time.value = time;
    // Washing leans downwind; under reduced motion it hangs as still as the flags do in a calm.
    const { amp, freq } = flagFlutter(wind.speed, false);
    const lean = reduced ? 0 : Math.min(0.7, 0.012 * wind.speed * wind.speed);
    this.wind.value.set(-Math.sin(wind.fromDir) * lean, Math.cos(wind.fromDir) * lean, reduced ? 0 : amp, freq);
  }

  private fill(eye: THREE.Vector3): void {
    const range = NEAR_RANGE.wide * (this.low ? NEAR_LOW_REACH : 1) + STEP_M;
    const C = NearThings.CELL;
    const e = eye.x;
    const n = -eye.z;
    const seen = new Set<number>();
    const near: { i: number; d: number }[] = [];
    const r = Math.ceil(range / C);
    const ci = Math.floor(e / C);
    const cj = Math.floor(n / C);
    for (let a = ci - r; a <= ci + r; a++) for (let b = cj - r; b <= cj + r; b++) for (const i of this.cells.get(NearThings.key(a, b)) ?? []) {
      if (seen.has(i)) continue;
      seen.add(i);
      const w = this.walls[i]!;
      const de = w.p1[0] - w.p0[0];
      const dn = w.p1[1] - w.p0[1];
      const t = Math.max(0, Math.min(1, ((e - w.p0[0]) * de + (n - w.p0[1]) * dn) / (de * de + dn * dn || 1)));
      const up = Math.max(0, eye.y - w.eaves - 0.1);
      const d = Math.hypot(w.p0[0] + de * t - e, w.p0[1] + dn * t - n, up);
      if (d < range) near.push({ i, d });
    }
    near.sort((a, b) => a.d - b.d || a.i - b.i);
    const cap = this.low ? NEAR_CAP.low : NEAR_CAP.high;
    const counts = NEAR_MESHES.map(() => 0);
    const take: { mesh: number; at: Float32Array }[] = [];
    let triangles = 0;
    let things = 0;
    let reach = range;
    for (const { i, d } of near) {
      const p = this.planOf(i);
      if (triangles + p.triangles > cap) {
        reach = d;
        break;
      }
      triangles += p.triangles;
      things += p.things;
      for (const l of p.list) {
        take.push(l);
        counts[l.mesh]! += l.at.length / STRIDE;
      }
    }
    // Everything nearer than this is in the pool.
    this.target = reach;
    counts.forEach((c, k) => this.room(k, c));
    const at = NEAR_MESHES.map(() => 0);
    for (const l of take) {
      const m = this.meshes[l.mesh]!;
      const M = m.instanceMatrix.array as Float32Array;
      const K = m.instanceColor!.array as Float32Array;
      const S = this.sinks[l.mesh]!.array as Float32Array;
      for (let o = 0; o < l.at.length; o += STRIDE) {
        const j = at[l.mesh]!++;
        M.set(l.at.subarray(o, o + 16), j * 16);
        K.set(l.at.subarray(o + 16, o + 19), j * 3);
        S.set(l.at.subarray(o + 19, o + 23), j * 4);
      }
    }
    this.meshes.forEach((m, k) => {
      m.count = counts[k]!;
      m.visible = m.count > 0;
      m.instanceMatrix.needsUpdate = true;
      m.instanceColor!.needsUpdate = true;
      this.sinks[k]!.needsUpdate = true;
      // The shadow pass asks for a sphere: all of it is about the camera.
      (m.boundingSphere ??= new THREE.Sphere()).set(eye, NEAR_RANGE.wide + 2 * STEP_M);
    });
    this.drawn = { things, triangles, reach };
  }
}
