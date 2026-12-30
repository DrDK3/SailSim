import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BUMP_GLSL, bumpBlock } from './bump';

/**
 * Woodland and hedgerow trees, where the satellite image (the terrain drape, Sentinel-2, 10 m) shows them: a
 * dark, green-dominant pixel is woodland (the Dart valley's hanging oak woods), a lighter green one field or
 * pasture with an occasional hedgerow tree. Since the photo round (the owner's photographs of the harbour), the
 * steep valley sides outside the towns are wooded down to the rocks wherever the picture is dark or spoiled
 * (a pale 10 m pixel of surf or sunlit rock), and the towns' gardens have trees and shrubs between the houses,
 * as the photographs show. Trees are kept off the water and foreshore, out of building footprints and off the
 * roads. Positions, sizes and kinds are drawn from a seeded hash of the place (the same trees every time), not
 * surveyed: illustrative (E). Built in chunks around the camera as instanced meshes, with a coarser shape
 * further off; beyond that the drape's colour stands for the woods.
 */

export interface WoodlandInput {
  /** The drape's pixels (RGBA, rows north to south) and where they lie. */
  pixels: Uint8ClampedArray;
  drape: { nx: number; ny: number; cell: number; e0: number; n0: number };
  /** Ground (m ODN) where the picture draws it. */
  groundAt(e: number, n: number): number;
  /** Building footprints (e, n rings): no trees in them. */
  buildings?: [number, number][][];
  /** On a road (no tree there). */
  onRoad?: (e: number, n: number) => boolean;
  /** The towns (garden trees and shrubs; no woodland by slope), as well as wherever houses stand. */
  towns?: readonly { eMin: number; eMax: number; nMin: number; nMax: number }[];
  /** Bare ground where no tree grows: the cliffs' rock and the open coast (src/sim/env/coastRocks.ts). */
  bare?: (e: number, n: number) => boolean;
}

const CHUNK = 400;
const SPACING = 8.5;
/**
 * Within this the trees have their lobed crowns (about 140 triangles); out to MID_M each keeps its kind's shape with
 * a single crown (about 40), beyond that one shape per family. Graphics tranche 4 (E: a 12 m tree is about 30 pixels
 * tall at 350 m on a 1280 × 720 screen, where the lobes stop showing); times the detail scale.
 */
const NEAR_M = 350;
const MID_M = 850;
/** Trees cast shadows only within the sun's shadow cascades (src/render/sunlight.ts, 1.1 km). */
const SHADOW_M = 1100;
const FAR_M = 2300;
/** Beyond this the trees are crossed-quad impostors (package C), when they are on. */
const IMPOSTOR_M = 1400;
const DROP_M = 2700;
/** Ground below this (m ODN) is foreshore or water: no trees (about high water springs, E). */
const SHORE_ODN = 3.2;

function hash(x: number, y: number, k: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7 + k * 74.7) * 43758.5453;
  return s - Math.floor(s);
}

/**
 * A unit tree (height 1, crown 1 across): trunk and a crown. Near trees have a crown of several overlapping
 * lobes (a cloud of foliage rather than a ball), far ones a single lumpy ball. Normals point out from the
 * crown's centre, so the crown shades softly as a whole; it is darker towards its underside where the leaves
 * shade each other.
 */
function broadleaf(detail: number, kind = 0): THREE.BufferGeometry {
  // Kind (package C, review #35): 0 a round crown (oak), 1 tall and narrow (ash, lime), 2 broad and flat-topped
  // (a spreading oak or sycamore in the open). All in the unit box the instance scales to the tree's size.
  const shape = BROAD_SHAPES[kind] ?? BROAD_SHAPES[0]!;
  const centre = new THREE.Vector3(0, 0.62 * shape.lift, 0);
  // Lobes: centre (x, y, z) and radius; one ball when far.
  const lobes: [number, number, number, number][] = detail >= 1
    ? [[0, 0.62, 0, 0.34], [0.2, 0.56, 0.07, 0.27], [-0.18, 0.58, 0.11, 0.26], [0.04, 0.55, -0.21, 0.27], [-0.1, 0.78, -0.06, 0.24], [0.12, 0.76, 0.12, 0.22]]
    : [[0, 0.62, 0, 0.5]];
  const pos: number[] = [];
  const nor: number[] = [];
  const col: number[] = [];
  const leaf = new THREE.Color().setHex(0x42552c, THREE.SRGBColorSpace);
  lobes.forEach(([lx, ly, lz, r], li) => {
    const ico = new THREE.IcosahedronGeometry(r, 0);
    const g = ico.index ? ico.toNonIndexed() : ico;
    const p = g.getAttribute('position');
    for (let i = 0; i < p.count; i++) {
      const v = new THREE.Vector3().fromBufferAttribute(p, i);
      const bump = 1 + 0.25 * (hash(Math.round(v.x * 50) + li * 7, Math.round(v.y * 50), Math.round(v.z * 50)) - 0.5);
      v.multiplyScalar(bump).multiply(new THREE.Vector3(shape.wide, (detail >= 1 ? 0.9 : 0.8) * shape.tall, shape.wide));
      v.add(new THREE.Vector3(lx * shape.wide, (ly - (detail >= 1 ? 0 : 0.02)) * shape.lift, lz * shape.wide));
      const dir = v.clone().sub(centre).normalize();
      // Lobes vary a little in tone (sunlit and shaded clumps).
      const tone = 0.9 + 0.2 * hash(li, 3, 9);
      const shade = (0.6 + 0.4 * (0.5 + 0.5 * dir.y)) * tone;
      pos.push(v.x, v.y, v.z);
      nor.push(dir.x, dir.y * 1.2, dir.z);
      col.push(leaf.r * shade, leaf.g * shade, leaf.b * shade);
    }
  });
  const trunk = new THREE.CylinderGeometry(0.035, 0.05, 0.42 * shape.lift, 5).translate(0, 0.21 * shape.lift, 0).toNonIndexed();
  const bark = new THREE.Color().setHex(0x45372a, THREE.SRGBColorSpace);
  const tp = trunk.getAttribute('position');
  const tn = trunk.getAttribute('normal');
  for (let i = 0; i < tp.count; i++) {
    pos.push(tp.getX(i), tp.getY(i), tp.getZ(i));
    nor.push(tn.getX(i), tn.getY(i), tn.getZ(i));
    col.push(bark.r, bark.g, bark.b);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const nv = new THREE.Float32BufferAttribute(nor, 3);
  for (let k = 0; k < nv.count; k++) {
    const n = new THREE.Vector3().fromBufferAttribute(nv, k).normalize();
    nv.setXYZ(k, n.x, n.y, n.z);
  }
  g.setAttribute('normal', nv);
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}

function conifer(sides: number, kind = 0): THREE.BufferGeometry {
  if (kind === 1) {
    // A pine: a tall bare trunk and a flattish crown at the top (Scots and Monterey pines on the headlands, E).
    const top = new THREE.SphereGeometry(0.5, Math.max(5, sides), 4);
    top.scale(1, 0.45, 1).translate(0, 0.78, 0);
    const trunk = new THREE.CylinderGeometry(0.03, 0.05, 0.7, 5);
    trunk.translate(0, 0.35, 0);
    return coloured([
      [top, 0x2f4a2a],
      [trunk, 0x5a4532],
    ]);
  }
  const crown = new THREE.ConeGeometry(0.42, 0.85, sides);
  crown.translate(0, 0.58, 0);
  const lower = new THREE.ConeGeometry(0.5, 0.5, sides);
  lower.translate(0, 0.38, 0);
  const trunk = new THREE.CylinderGeometry(0.03, 0.045, 0.3, 5);
  trunk.translate(0, 0.15, 0);
  return coloured([
    [crown, 0x2a4529],
    [lower, 0x2d4a2b],
    [trunk, 0x4a3a2a],
  ]);
}

function coloured(parts: [THREE.BufferGeometry, number][]): THREE.BufferGeometry {
  const pos: number[] = [];
  const nor: number[] = [];
  const col: number[] = [];
  const c = new THREE.Color();
  for (const [g0, hex] of parts) {
    const g = g0.index ? g0.toNonIndexed() : g0;
    c.setHex(hex, THREE.SRGBColorSpace);
    const p = g.getAttribute('position');
    const n = g.getAttribute('normal');
    for (let i = 0; i < p.count; i++) {
      pos.push(p.getX(i), p.getY(i), p.getZ(i));
      nor.push(n.getX(i), n.getY(i), n.getZ(i));
      col.push(c.r, c.g, c.b);
    }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return out;
}

/** Crown proportions of the broadleaf kinds (E: an eye for the woods in the owner's photographs, not a survey). */
const BROAD_SHAPES = [
  { wide: 1, tall: 1, lift: 1 },
  { wide: 0.72, tall: 1.25, lift: 1.06 },
  { wide: 1.22, tall: 0.72, lift: 0.94 },
];
/** How many shapes of each, and the share of each (a stable hash of the tree's position picks it). */
const BROAD_KINDS = 3;
const CONIFER_KINDS = 2;
const kindOf = (x: number, y: number, kinds: number) => Math.min(kinds - 1, Math.floor(hash(x, y, 11) * kinds));

/**
 * A far tree as an impostor: two crossed upright quads with the tree's silhouette (drawn in code), 4 triangles
 * against about 30 for the far crown. Alpha-tested so it sorts and shades with the scene.
 */
function crossedQuads(): THREE.BufferGeometry {
  const a = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
  const b = a.clone().rotateY(Math.PI / 2);
  const g = mergeGeometries([a.toNonIndexed(), b.toNonIndexed()])!;
  // Normals pointing up and out, so the quads light like a crown rather than a sheet.
  const n = g.getAttribute('normal') as THREE.BufferAttribute;
  const p = g.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < n.count; i++) {
    const v = new THREE.Vector3(p.getX(i), p.getY(i) - 0.35, p.getZ(i)).normalize();
    n.setXYZ(i, v.x, Math.max(0.3, v.y + 0.4), v.z);
  }
  const col = new Float32Array(p.count * 3).fill(1);
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

/** The silhouette for the impostors: a broadleaf crown on a trunk, or a cone, in leaf and bark colours. */
function silhouette(kind: 'broad' | 'conifer'): THREE.Texture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const g = c.getContext('2d');
  if (!g) return null;
  g.fillStyle = '#45372a';
  g.fillRect(29, 34, 6, 30);
  g.fillStyle = kind === 'broad' ? '#42552c' : '#2a4529';
  if (kind === 'broad') {
    for (const [x, y, r] of [[32, 26, 18], [20, 30, 12], [44, 30, 12], [26, 16, 11], [40, 17, 10]] as const) {
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
    }
  } else {
    g.beginPath();
    g.moveTo(32, 2);
    g.lineTo(54, 50);
    g.lineTo(10, 50);
    g.closePath();
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

interface TreeList {
  broad: Float32Array; // e, n, y, crown, height, yaw, tint
  conifer: Float32Array;
}

interface Chunk {
  key: string;
  ce: number;
  cn: number;
  trees: TreeList;
  meshes?: { near: boolean; band: Band; list: THREE.InstancedMesh[] };
}

const STRIDE = 7;

export class Woodland {
  readonly group = new THREE.Group();
  private readonly chunks = new Map<string, Chunk>();
  private readonly material = leafMaterial(true);
  /** Conifers keep their needles all year: the same foliage without the season. */
  private readonly coniferMaterial = leafMaterial(false);
  private readonly geo = {
    broadNear: Array.from({ length: BROAD_KINDS }, (_, k) => broadleaf(1, k)),
    broadFar: Array.from({ length: BROAD_KINDS }, (_, k) => broadleaf(0, k)),
    coniferNear: Array.from({ length: CONIFER_KINDS }, (_, k) => conifer(8, k)),
    coniferFar: Array.from({ length: CONIFER_KINDS }, (_, k) => conifer(5, k)),
    impostor: crossedQuads(),
  };
  /**
   * Far trees as crossed-quad impostors (beyond IMPOSTOR_M) when on; the far crowns otherwise. On at the lowest
   * scenery detail (the Performance preset; src/render/dart.ts): with them the benchmark's views drew 7.5 % fewer
   * triangles than before the tree shapes, with no measurable change in frame time under software rendering (package C).
   */
  impostors = false;
  /** The near band's reach, times this (src/render/detail.ts detailScale). */
  detailScale = 1;
  private readonly impostorMat = { broad: impostorMaterial('broad'), conifer: impostorMaterial('conifer') };
  private readonly built = new Set<Chunk>();
  private readonly occupied: Set<number>;
  /** 24 m cells with a building within about one cell: gardens there, not woods. */
  private readonly settled = new Set<number>();
  /** Building footprints on a 4 m grid, no margin (garden trees grow right up to the houses). */
  private readonly footprint = new Set<number>();
  private frames = 0;
  /** How many trees there are in the chunks built so far (for tests and the report). */
  count = 0;

  constructor(private readonly input: WoodlandInput) {
    this.group.name = 'woodland';
    // Building footprints on an 8 m grid (with a cell's margin), where no tree stands.
    this.occupied = new Set();
    for (const ring of input.buildings ?? []) {
      let e0 = Infinity;
      let e1 = -Infinity;
      let n0 = Infinity;
      let n1 = -Infinity;
      for (const [e, n] of ring) {
        e0 = Math.min(e0, e);
        e1 = Math.max(e1, e);
        n0 = Math.min(n0, n);
        n1 = Math.max(n1, n);
      }
      for (let i = Math.floor(e0 / 8) - 1; i <= Math.floor(e1 / 8) + 1; i++) for (let j = Math.floor(n0 / 8) - 1; j <= Math.floor(n1 / 8) + 1; j++) this.occupied.add(cellKey(i, j));
      for (let i = Math.floor(e0 / 4); i <= Math.floor(e1 / 4); i++) for (let j = Math.floor(n0 / 4); j <= Math.floor(n1 / 4); j++) this.footprint.add(cellKey(i, j));
      for (let i = Math.floor(e0 / 24) - 1; i <= Math.floor(e1 / 24) + 1; i++) for (let j = Math.floor(n0 / 24) - 1; j <= Math.floor(n1 / 24) + 1; j++) this.settled.add(cellKey(i, j));
    }
  }

  /** The drape's pixel (sRGB 0–255) at (e, n), or undefined off the picture. */
  private pixel(e: number, n: number): [number, number, number] | undefined {
    const d = this.input.drape;
    const i = Math.floor((e - d.e0) / d.cell);
    const j = d.ny - 1 - Math.floor((n - d.n0) / d.cell);
    if (i < 0 || j < 0 || i >= d.nx || j >= d.ny) return undefined;
    const k = (j * d.nx + i) * 4;
    const px = this.input.pixels;
    return [px[k]!, px[k + 1]!, px[k + 2]!];
  }

  /** Woodland density 0…1 from the drape at (e, n): dark green woods, an occasional tree in green fields. */
  density(e: number, n: number): number {
    const p = this.pixel(e, n);
    if (!p) return 0;
    const [r, g, b] = p;
    if (!(g > r * 1.12 && g > b * 1.08)) return 0;
    const lum = 0.3 * r + 0.59 * g + 0.11 * b;
    const wood = Math.min(1, Math.max(0, (72 - lum) / 14));
    const hedge = lum < 100 ? 0.012 : 0;
    return Math.max(wood * 0.92, hedge);
  }

  /**
   * Woods on a steep bank (outside the towns) where the picture cannot be trusted: dark of any hue (woods
   * shading the water's edge) or pale and grey (surf, sunlit rock, a white boat). Steep green fields keep
   * their grass. 0…1.
   */
  steepWood(e: number, n: number, slope: number): number {
    const p = this.pixel(e, n);
    if (!p) return 0;
    const [r, g, b] = p;
    const lum = 0.3 * r + 0.59 * g + 0.11 * b;
    const sat = Math.max(r, g, b) - Math.min(r, g, b);
    const dark = lum < 82 ? 1 : 0;
    const pale = lum > 105 && sat < 30 ? 0.8 : 0;
    const k = Math.min(1, Math.max(0, (slope - 0.32) / 0.22));
    return k * Math.max(dark, pale) * 0.9;
  }

  private plant(ce: number, cn: number): TreeList {
    const broad: number[] = [];
    const con: number[] = [];
    const towns = this.input.towns ?? [];
    const G = (e: number, n: number) => this.input.groundAt(e, n);
    for (let n = cn; n < cn + CHUNK; n += SPACING) {
      for (let e = ce; e < ce + CHUNK; e += SPACING) {
        const x = e + (hash(e, n, 1) - 0.5) * SPACING * 0.9;
        const y = n + (hash(e, n, 2) - 0.5) * SPACING * 0.9;
        const town = towns.some((t) => x >= t.eMin && x <= t.eMax && y >= t.nMin && y <= t.nMax) || this.settled.has(cellKey(Math.floor(x / 24), Math.floor(y / 24)));
        let p = this.density(x, y);
        let garden = false;
        if (p < 0.5) {
          const ground0 = G(x, y);
          if (!(ground0 > SHORE_ODN)) continue;
          const slope = Math.hypot(G(x + 3, y) - G(x - 3, y), G(x, y + 3) - G(x, y - 3)) / 6;
          if (town) {
            // Gardens: a tree or a shrub on most open plots, more on the steep gardens of the hillsides (E).
            const g = 0.5 + 0.3 * Math.min(1, slope / 0.5);
            if (g > p) {
              p = g;
              garden = true;
            }
          } else p = Math.max(p, this.steepWood(x, y, slope));
        }
        if (p <= 0 || hash(e, n, 3) > p) continue;
        if (garden ? this.footprint.has(cellKey(Math.floor(x / 4), Math.floor(y / 4))) : this.occupied.has(cellKey(Math.floor(x / 8), Math.floor(y / 8)))) continue;
        const ground = G(x, y);
        if (!(ground > SHORE_ODN)) continue;
        if ((town || garden) && this.input.onRoad?.(x, y)) continue;
        if (!town && this.input.bare?.(x, y)) continue;
        const isConifer = hash(e, n, 4) < (garden ? 0.18 : 0.1);
        let h = isConifer ? 12 + 9 * hash(e, n, 5) : 10 + 8 * hash(e, n, 5);
        // Crowns wider than the spacing in woodland, so the canopy closes over.
        let crown = isConifer ? 3.6 + 1.8 * hash(e, n, 6) : (p > 0.3 ? 10 : 7) + 4 * hash(e, n, 6);
        if (garden) {
          // Garden trees and shrubs: smaller, and half of them bushes (E).
          const shrub = hash(e, n, 9) < 0.5;
          h = shrub ? 2 + 1.5 * hash(e, n, 5) : 5 + 5 * hash(e, n, 5);
          crown = shrub ? 2.4 + 1.6 * hash(e, n, 6) : (isConifer ? 3 : 4.5) + 3 * hash(e, n, 6);
        }
        (isConifer ? con : broad).push(x, y, ground - (garden ? 0.2 : 0.4), crown, h, hash(e, n, 7) * Math.PI * 2, hash(e, n, 8));
      }
    }
    return { broad: Float32Array.from(broad), conifer: Float32Array.from(con) };
  }

  private mesh(list: Float32Array, geo: THREE.BufferGeometry, material: THREE.Material = this.material): THREE.InstancedMesh {
    const count = list.length / STRIDE;
    const m = new THREE.InstancedMesh(geo, material, Math.max(1, count));
    m.count = count;
    const mat = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const c = new THREE.Color();
    for (let k = 0; k < count; k++) {
      const o = k * STRIDE;
      q.setFromAxisAngle(Y, list[o + 5]!);
      mat.compose(new THREE.Vector3(list[o]!, list[o + 2]!, -list[o + 1]!), q, new THREE.Vector3(list[o + 3]!, list[o + 4]!, list[o + 3]!));
      m.setMatrixAt(k, mat);
      // Greens from dark oak and holm oak to lighter ash and birch, a few yellowing (the photographs' woods
      // are olive, not emerald).
      const t = list[o + 6]!;
      c.setRGB(0.74 + 0.4 * t, 0.8 + 0.3 * t, 0.78 + 0.02 * t);
      if (t > 0.94) c.setRGB(1.2, 1.06, 0.6);
      m.setColorAt(k, c);
    }
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    m.frustumCulled = true;
    m.castShadow = m.receiveShadow = true;
    m.computeBoundingSphere();
    return m;
  }

  /**
   * Build, coarsen and drop chunks around the camera: every few frames (whether or not the simulation is
   * running), nearest first, a few new chunks at a time so no frame stalls.
   */
  update(camera: THREE.Camera, maxNew = 3): void {
    if (this.frames++ % 8 !== 0) return;
    const cx = camera.position.x;
    const cn = -camera.position.z;
    // The first time, everything in range (planting is cheap: about a millisecond a chunk).
    let budget = this.chunks.size ? maxNew : Infinity;
    const r = Math.ceil(FAR_M / CHUNK);
    const i0 = Math.floor(cx / CHUNK);
    const j0 = Math.floor(cn / CHUNK);
    const near: [number, number, number][] = [];
    for (let j = j0 - r; j <= j0 + r; j++) {
      for (let i = i0 - r; i <= i0 + r; i++) {
        const d = Math.hypot(i * CHUNK + CHUNK / 2 - cx, j * CHUNK + CHUNK / 2 - cn);
        if (d <= FAR_M) near.push([d, i, j]);
      }
    }
    near.sort((a, b) => a[0] - b[0]);
    const wanted: [number, Chunk][] = [];
    for (const [d, i, j] of near) {
      const key = `${i},${j}`;
      let c = this.chunks.get(key);
      if (!c) {
        if (budget-- <= 0) continue;
        c = { key, ce: i * CHUNK, cn: j * CHUNK, trees: this.plant(i * CHUNK, j * CHUNK) };
        this.chunks.set(key, c);
        this.count += (c.trees.broad.length + c.trees.conifer.length) / STRIDE;
      }
      wanted.push([d, c]);
    }
    for (const [d, c] of wanted) {
      const band: Band = d < NEAR_M * this.detailScale ? 'near' : d < MID_M ? 'mid' : this.impostors && d > IMPOSTOR_M ? 'impostor' : 'far';
      // Shadows only from chunks reaching into the cascades (the nearest point of the chunk).
      const cast = band !== 'impostor' && d - CHUNK * Math.SQRT1_2 < SHADOW_M;
      if (c.meshes && c.meshes.band === band) {
        for (const m of c.meshes.list) m.castShadow = cast;
        continue;
      }
      if (c.meshes) this.dropMeshes(c);
      if (!c.trees.broad.length && !c.trees.conifer.length) continue;
      const list: THREE.InstancedMesh[] = [];
      const add = (trees: Float32Array, kinds: number, geos: THREE.BufferGeometry[], impostor: THREE.Material, crown: THREE.Material) => {
        for (let k = 0; k < kinds; k++) {
          const sub = byKind(trees, kinds, k);
          if (!sub.length) continue;
          const m = band === 'impostor' ? this.mesh(sub, this.geo.impostor, impostor) : this.mesh(sub, geos[k]!, crown);
          if (band === 'impostor') m.castShadow = false;
          list.push(m);
          if (band === 'impostor') break;
        }
      };
      // The shapes near only (inside 850 m, where they show): far crowns and impostors draw each family in one shape,
      // so the far chunks cost the draw calls they did before the shapes (package C: sail-close stayed within the
      // Smooth budget of 700 calls).
      // The mid band keeps each tree's kind (its crown's proportions) in the far crown's few triangles.
      const near = band === 'near';
      const shaped = near || band === 'mid';
      add(c.trees.broad, shaped ? BROAD_KINDS : 1, near ? this.geo.broadNear : this.geo.broadFar, this.impostorMat.broad, this.material);
      add(c.trees.conifer, shaped ? CONIFER_KINDS : 1, near ? this.geo.coniferNear : this.geo.coniferFar, this.impostorMat.conifer, this.coniferMaterial);
      for (const m of list) m.castShadow = cast;
      c.meshes = { near: band === 'near', band, list };
      if (list.length) this.group.add(...list);
      this.built.add(c);
    }
    for (const c of [...this.built]) {
      if (Math.hypot(c.ce + CHUNK / 2 - cx, c.cn + CHUNK / 2 - cn) > DROP_M) {
        this.dropMeshes(c);
        this.built.delete(c);
      }
    }
  }

  private dropMeshes(c: Chunk): void {
    if (!c.meshes) return;
    for (const m of c.meshes.list) {
      this.group.remove(m);
      m.dispose();
    }
    c.meshes = undefined;
  }
}

const Y = new THREE.Vector3(0, 1, 0);

type Band = 'near' | 'mid' | 'far' | 'impostor';

/** The trees of one kind from a list (the kind from a hash of each tree's position: the same tree, the same kind). */
function byKind(list: Float32Array, kinds: number, k: number): Float32Array {
  if (kinds <= 1) return list;
  const out: number[] = [];
  for (let o = 0; o < list.length; o += STRIDE) if (kindOf(list[o]!, list[o + 1]!, kinds) === k) for (let i = 0; i < STRIDE; i++) out.push(list[o + i]!);
  return Float32Array.from(out);
}

function impostorMaterial(kind: 'broad' | 'conifer'): THREE.MeshStandardMaterial {
  const map = silhouette(kind);
  const m = new THREE.MeshStandardMaterial({ map, alphaTest: 0.5, side: THREE.DoubleSide, vertexColors: true, roughness: 0.95, metalness: 0, envMapIntensity: 0.35 });
  if (!map) m.color.set(kind === 'broad' ? 0x42552c : 0x2a4529);
  m.onBeforeCompile = (shader) => {
    foliage(shader, kind === 'broad', !!map);
  };
  m.customProgramCacheKey = () => `impostor-${kind}-${!!map}`;
  return m;
}

/**
 * The trees' wind and season (graphics tranche 3), shared by every tree material: the wind (three.js x, z: the way
 * it blows, m/s) from the wind field where the camera looks, the clock (s) and the day of the year.
 */
export const FOLIAGE = {
  uFoliageTime: { value: 0 },
  uFoliageWind: { value: new THREE.Vector2() },
  uFoliageDay: { value: 196 },
};

/** The day of the year (1 … 366) of a time (ms since 1970, UTC). */
export function dayOfYear(epochMs: number): number {
  const d = new Date(epochMs);
  return Math.floor((epochMs - Date.UTC(d.getUTCFullYear(), 0, 1)) / 86400000) + 1;
}

/**
 * How a broadleaf crown looks on a day of the year, for a tree whose timing is `seed` (0 … 1, ±9 days): leafOn
 * (0 bare … 1 in leaf), fresh (spring's light green) and turn (autumn's colour), each 0 … 1. Devon's woods (E: budburst
 * from mid April, full leaf by late May, colour from early October, bare by late November).
 */
export function season(day: number, seed = 0.5): { leafOn: number; fresh: number; turn: number } {
  const d = day + (seed - 0.5) * 18;
  const ss = (a: number, b: number, x: number) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  return {
    leafOn: ss(102, 125, d) * (1 - ss(312, 340, d)),
    fresh: ss(102, 118, d) * (1 - ss(135, 165, d)),
    turn: ss(272, 302, d),
  };
}

/**
 * Shader additions for a tree material: the crown bends downwind (most at its top), swaying with gusts that sweep
 * through the wood at the wind's speed, its leaves fluttering; with `seasonal`, a broadleaf crown changes colour
 * through the year (the season() above, in the shader), about one tree in seven evergreen (holm oak, holly).
 */
function foliage(shader: THREE.WebGLProgramParametersWithUniforms, seasonal: boolean, mapped = false): void {
  shader.uniforms.uFoliageTime = FOLIAGE.uFoliageTime;
  shader.uniforms.uFoliageWind = FOLIAGE.uFoliageWind;
  shader.uniforms.uFoliageDay = FOLIAGE.uFoliageDay;
  shader.vertexShader = shader.vertexShader
    .replace(
      '#include <common>',
      `#include <common>
      uniform float uFoliageTime;
      uniform vec2 uFoliageWind;
      varying float vTreeSeed;
      varying float vTreeCrown;`,
    )
    .replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      #ifdef USE_INSTANCING
      {
        vec3 tBase = instanceMatrix[3].xyz;
        mat3 tM = mat3(instanceMatrix);
        float tH = length(tM[1]);
        float tU = length(uFoliageWind);
        vec2 tDir = tU > 0.01 ? uFoliageWind / tU : vec2(1.0, 0.0);
        vTreeSeed = fract(sin(dot(tBase.xz, vec2(12.9898, 78.233))) * 43758.5453);
        // Gusts sweep downwind through the wood at about the wind's speed; each tree sways at its own phase too.
        float tPh = uFoliageTime * 1.7 - dot(tBase.xz, tDir) * 1.7 / max(tU, 2.0) + vTreeSeed * 1.9;
        float tBend = clamp(position.y, 0.0, 1.2);
        tBend *= tBend;
        // Lean and sway ~ U² (E: about 5 % of the height at 8 m/s, half of it swinging), leaves fluttering.
        float tSway = 0.0006 * tU * tU * (1.0 + 0.6 * sin(tPh) + 0.25 * sin(tPh * 2.3 + 1.7));
        vec3 tOff = vec3(tDir.x, 0.0, tDir.y) * tSway * tH * tBend;
        tOff += 0.0008 * tU * tH * tBend * vec3(sin(uFoliageTime * 7.0 + position.x * 13.0 + tPh), 0.3 * sin(uFoliageTime * 5.1 + position.y * 17.0), cos(uFoliageTime * 6.3 + position.z * 11.0));
        // The world offset into the tree's own frame (rotated about the vertical and scaled).
        vec3 tL = transpose(tM) * tOff;
        transformed += tL / vec3(dot(tM[0], tM[0]), dot(tM[1], tM[1]), dot(tM[2], tM[2]));
      }
      #else
      vTreeSeed = 0.5;
      #endif
      #ifdef USE_COLOR
      vTreeCrown = ${mapped ? '1.0' : 'step(color.r * 1.05, color.g)'};
      #else
      vTreeCrown = 1.0;
      #endif`,
    );
  if (!seasonal) {
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vTreeSeed;\nvarying float vTreeCrown;');
    return;
  }
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', `#include <common>\nuniform float uFoliageDay;\nvarying float vTreeSeed;\nvarying float vTreeCrown;`)
    .replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      if (fract(vTreeSeed * 13.7) > 0.14) {
        float sd = uFoliageDay + (vTreeSeed - 0.5) * 18.0;
        float leafOn = smoothstep(102.0, 125.0, sd) * (1.0 - smoothstep(312.0, 340.0, sd));
        float fresh = smoothstep(102.0, 118.0, sd) * (1.0 - smoothstep(135.0, 165.0, sd));
        float turn = smoothstep(272.0, 302.0, sd);
        vec3 sc = diffuseColor.rgb;
        float sl = dot(sc, vec3(0.2126, 0.7152, 0.0722));
        // Spring: lighter and yellower. Autumn: gold (birch, ash) to bronze and russet (oak, beech), staggered.
        vec3 spring = sc * vec3(1.15, 1.3, 0.62);
        vec3 hue = mix(vec3(1.5, 0.92, 0.2), vec3(1.25, 0.55, 0.16), fract(vTreeSeed * 7.3));
        hue = mix(hue, vec3(0.95, 1.05, 0.25), step(0.82, fract(vTreeSeed * 3.1)) * 0.7);
        vec3 autumn = hue * sl * mix(0.6, 1.0, smoothstep(272.0, 290.0, sd));
        // Bare: grey-brown twigs (from afar a winter wood reads as a purple-brown haze).
        vec3 bare = vec3(1.05, 0.88, 0.84) * sl;
        vec3 seasonal = mix(bare, mix(mix(sc, spring, fresh), autumn, turn), leafOn);
        diffuseColor.rgb = mix(diffuseColor.rgb, seasonal, vTreeCrown);
      }`,
    );
}

/** Foliage: clumps of light and shade over each crown (noise in the tree's own frame, offset per tree). */
function leafMaterial(seasonal: boolean): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0, envMapIntensity: 0.35 });
  m.customProgramCacheKey = () => `leaf-${seasonal}`;
  m.onBeforeCompile = (shader) => {
    foliage(shader, seasonal);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vLeaf;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLeaf = position * vec3(7.0, 9.0, 7.0) + instanceMatrix[3].xyz * 0.37;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vLeaf;
        float lHash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
        float lNoise(vec3 p) {
          vec3 i = floor(p); vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(mix(lHash(i), lHash(i + vec3(1, 0, 0)), f.x), mix(lHash(i + vec3(0, 1, 0)), lHash(i + vec3(1, 1, 0)), f.x), f.y),
                     mix(mix(lHash(i + vec3(0, 0, 1)), lHash(i + vec3(1, 0, 1)), f.x), mix(lHash(i + vec3(0, 1, 1)), lHash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
        }
        ${BUMP_GLSL}`,
      )
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= 0.62 + 0.5 * (lNoise(vLeaf) * 0.65 + lNoise(vLeaf * 2.7) * 0.35);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${bumpBlock('lNoise(vLeaf) * 0.65 + lNoise(vLeaf * 2.7) * 0.35', 1.6, 15, 450)}`);
  };
  return m;
}
const cellKey = (i: number, j: number) => i * 100003 + j;
