import * as THREE from 'three';

/**
 * Wildlife (graphics tranche 6): gulls wheeling over the harbour and the quays, gannets patrolling Start Bay and
 * diving with a splash, cormorants and shags standing on the islets off the mouth (some with their wings spread to
 * dry), and seals hauled out on the rocks at low water, swimming with their heads up when the tide covers them.
 *
 * Visual only: nothing here touches the simulation, and nothing is solid. Each kind is one instanced mesh with a fixed
 * count per preset (WILDLIFE_BUDGET), so the cost is a handful of draw calls and under a thousand triangles each, and
 * the CPU work a few dozen matrices a frame. Wings flap in the vertex shader. Where the birds fly and the seals lie
 * follows what is usual for the Dart (gulls over the town quays, gannets offshore, cormorants on the Shag Stone and
 * the Mew Stone, seals by the mouth), not a survey: positions, numbers and behaviour are estimates (E).
 */

/** How many of each are drawn, by the scenery's detail scale (src/render/detail.ts detailScale: 0.6, 1, 1.5). */
export interface WildlifeCounts {
  gulls: number;
  gannets: number;
  cormorants: number;
  seals: number;
}

export const WILDLIFE_BUDGET: { scale: number; counts: WildlifeCounts }[] = [
  { scale: 0.6, counts: { gulls: 10, gannets: 3, cormorants: 8, seals: 3 } },
  { scale: 1, counts: { gulls: 24, gannets: 6, cormorants: 14, seals: 5 } },
  { scale: 1.5, counts: { gulls: 36, gannets: 10, cormorants: 20, seals: 7 } },
];

/** The budget for a detail scale: the largest row at or below it. */
export function wildlifeCounts(scale: number): WildlifeCounts {
  let best = WILDLIFE_BUDGET[0]!.counts;
  for (const r of WILDLIFE_BUDGET) if (scale >= r.scale - 1e-6) best = r.counts;
  return best;
}

const MAX = WILDLIFE_BUDGET[WILDLIFE_BUDGET.length - 1]!.counts;

/** Where the gulls gather (local e, n): the town quays, the Boatfloat, Kingswear, the castle, Dart Haven, Sandquay, Noss, Dittisham's quay. */
export const GULL_HAUNTS: [number, number][] = [
  [-330, 300], [-320, 120], [20, 70], [-160, 40], [140, 250], [540, -660], [-380, 1240], [-250, 2060], [-1590, 3830], [-300, 700],
];

/** Patrol centres for the gannets in Start Bay (local e, n): deep water off the mouth (E). */
export const GANNET_WATERS: [number, number][] = [
  [1200, -2200], [2200, -2600], [300, -3000], [-1000, -3300], [3200, -2000], [1700, -3600],
];

export interface WildlifeInput {
  /** Where cormorants may stand: points on rock tops above high water (local e, n; m ODN). */
  perches: { e: number; n: number; y: number }[];
  /** Where seals may haul out: rock tops between the tides (local e, n; m ODN). */
  haulOuts: { e: number; n: number; y: number }[];
}

const hash = (a: number, b: number) => {
  const s = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453;
  return s - Math.floor(s);
};

/** Heights (m ODN) for the sites: perches clear of the waves at high water; haul-outs between the tides (E). */
export const SITE_HEIGHTS = { perchMin: 3.5, haulMin: 0.5, haulMax: 2.2 };

/**
 * Where the cormorants stand and the seals haul out, found on the rocks as drawn: points dropped from above onto
 * `rocks` (the islets and the coast's boulders, in the land-fixed frame, m ODN). Perches are on the islets above
 * high water on ground no steeper than about 60°; haul-outs on the islets and on the larger boulders off the mouth
 * (`boulders`, south of `mouthN`) between the tides, on ground no steeper than about 45°.
 */
export function wildlifeSites(o: {
  islets: readonly { name: string; ring: readonly [number, number][] }[];
  boulders: readonly { e: number; n: number; size: number }[];
  rocks: THREE.Object3D;
  mouthN?: number;
}): WildlifeInput {
  const ray = new THREE.Raycaster();
  const down = new THREE.Vector3(0, -1, 0);
  o.rocks.updateMatrixWorld(true);
  const drop = (e: number, n: number): { y: number; up: number } | undefined => {
    ray.set(new THREE.Vector3(e, 200, -n), down);
    const hit = ray.intersectObject(o.rocks, true)[0];
    if (!hit || !hit.face) return undefined;
    const nrm = hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
    return { y: hit.point.y, up: Math.abs(nrm.y) };
  };
  const perches: WildlifeInput['perches'] = [];
  const haulOuts: WildlifeInput['haulOuts'] = [];
  for (const isl of o.islets) {
    const ce = isl.ring.reduce((a, p) => a + p[0], 0) / isl.ring.length;
    const cn = isl.ring.reduce((a, p) => a + p[1], 0) / isl.ring.length;
    // Points on rays from the middle out to the outline, at shares of the way.
    for (let i = 0; i < isl.ring.length; i += Math.max(1, Math.floor(isl.ring.length / 12))) {
      const [re, rn] = isl.ring[i]!;
      for (const s of [0.15, 0.35, 0.55, 0.75, 0.9]) {
        const e = ce + (re - ce) * s;
        const n = cn + (rn - cn) * s;
        const h = drop(e, n);
        if (!h) continue;
        if (h.y >= SITE_HEIGHTS.perchMin && h.up > 0.5) perches.push({ e, n, y: h.y });
        else if (h.y >= SITE_HEIGHTS.haulMin && h.y <= SITE_HEIGHTS.haulMax && h.up > 0.7) haulOuts.push({ e, n, y: h.y });
      }
    }
  }
  const mouthN = o.mouthN ?? -350;
  for (const b of o.boulders) {
    if (b.n > mouthN || b.size < 2) continue;
    const h = drop(b.e, b.n);
    if (h && h.y >= SITE_HEIGHTS.haulMin && h.y <= SITE_HEIGHTS.haulMax && h.up > 0.7) haulOuts.push({ e: b.e, n: b.n, y: h.y });
  }
  // No two seals or birds on the same spot: keep sites at least 2.5 m apart.
  const spaced = <T extends { e: number; n: number }>(list: T[]): T[] => {
    const out: T[] = [];
    for (const p of list) if (out.every((q) => Math.hypot(q.e - p.e, q.n - p.n) >= 2.5)) out.push(p);
    return out;
  };
  return { perches: spaced(perches), haulOuts: spaced(haulOuts) };
}

/**
 * A bird: body, two wings of two panels (inner, outer), and a tail, forward along +z, wings along ±x. Attributes:
 * aWing (0 on the body, 0…1 out along a wing) and aSide (±1). Non-indexed, each triangle its own colour.
 */
export function birdGeometry(o: { halfSpan: number; length: number; body: number; wing: number; tip: number; head?: number; upright?: boolean }): THREE.BufferGeometry {
  const pos: number[] = [];
  const col: number[] = [];
  const wing: number[] = [];
  const side: number[] = [];
  const c = new THREE.Color();
  const tri = (a: number[], b: number[], d: number[], hex: number, w: [number, number, number] = [0, 0, 0], s = 0) => {
    c.setHex(hex, THREE.SRGBColorSpace);
    for (const [k, p] of [a, b, d].entries()) {
      pos.push(p[0]!, p[1]!, p[2]!);
      col.push(c.r, c.g, c.b);
      wing.push(w[k]!);
      side.push(s);
    }
  };
  const L = o.length;
  const r = L * 0.11;
  // The body: a spindle of eight faces (upright for a standing bird: its length up the y axis).
  const P = (x: number, y: number, z: number) => (o.upright ? [x, z + L * 0.45, -y * 0.6] : [x, y, z]);
  const nose = P(0, 0, L * 0.55);
  const tail = P(0, 0, -L * 0.45);
  const top = P(0, r, 0.05 * L);
  const bot = P(0, -r * 0.9, 0.05 * L);
  const lft = P(-r, 0, 0.05 * L);
  const rgt = P(r, 0, 0.05 * L);
  const head = o.head ?? o.body;
  for (const [a, b] of [[top, rgt], [rgt, bot], [bot, lft], [lft, top]] as const) {
    tri(nose, a, b, head);
    tri(tail, b, a, o.body);
  }
  // Tail fan.
  tri(P(-r * 0.6, 0, -L * 0.38), P(r * 0.6, 0, -L * 0.38), P(0, 0, -L * 0.62), o.body);
  tri(P(-r * 1.1, 0, -L * 0.6), P(0, 0, -L * 0.4), P(r * 1.1, 0, -L * 0.6), o.body);
  // Wings: root to wrist (inner panel), wrist to tip (outer panel), swept back a little.
  const S = o.halfSpan;
  const sh = o.upright ? L * 0.62 : 0;
  for (const s of [-1, 1] as const) {
    const W = (x: number, z: number) => [s * x, (o.upright ? sh : r * 0.3), o.upright ? -0.02 : z];
    const rootF = W(r * 0.8, L * 0.2);
    const rootB = W(r * 0.8, -L * 0.1);
    const wristF = W(S * 0.5, L * 0.14);
    const wristB = W(S * 0.5, -L * 0.14);
    const tip = W(S, -L * 0.2);
    const wr = r * 0.8 / S;
    tri(rootF, rootB, wristB, o.wing, [wr, wr, 0.5], s);
    tri(rootF, wristB, wristF, o.wing, [wr, 0.5, 0.5], s);
    tri(wristF, wristB, tip, o.tip, [0.5, 0.5, 1], s);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('aWing', new THREE.Float32BufferAttribute(wing, 1));
  g.setAttribute('aSide', new THREE.Float32BufferAttribute(side, 1));
  g.computeVertexNormals();
  return g;
}

/**
 * The birds' material: vertex colours, both sides, and the wings turned about the body's long axis in the vertex
 * shader: angle = dihedral + amplitude · sin(time · rate + phase), more towards the tips; `fold` (1 open … 0.3) draws
 * them in and back for a dive. Per instance, iWing = (phase, amplitude, fold, dihedral) and iRate.
 */
function birdMaterial(time: { value: number }): THREE.MeshLambertMaterial {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = time;
    sh.vertexShader = sh.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
uniform float uTime;
attribute float aWing;
attribute float aSide;
attribute vec4 iWing;
attribute float iRate;
vec3 birdWing(vec3 p, out float ca, out float sa) {
  float a = iWing.w + iWing.y * sin(uTime * iRate + iWing.x - aWing * 0.6);
  a *= 0.75 + 0.5 * aWing;
  ca = cos(a); sa = sin(a);
  float fold = mix(1.0, iWing.z, aWing);
  vec3 q = vec3(p.x * fold, p.y, p.z - (1.0 - iWing.z) * aWing * abs(p.x) * 0.6);
  if (aWing <= 0.0) return p;
  return vec3(q.x * ca - aSide * q.y * sa, aSide * q.x * sa + q.y * ca, q.z);
}`,
      )
      .replace(
        '#include <beginnormal_vertex>',
        `vec3 objectNormal = vec3(normal);
float bca; float bsa;
vec3 birdP = birdWing(position, bca, bsa);
if (aWing > 0.0) objectNormal = vec3(objectNormal.x * bca - aSide * objectNormal.y * bsa, aSide * objectNormal.x * bsa + objectNormal.y * bca, objectNormal.z);
#ifdef USE_TANGENT
vec3 objectTangent = vec3(tangent.xyz);
#endif`,
      )
      .replace('#include <begin_vertex>', 'vec3 transformed = birdP;');
  };
  m.customProgramCacheKey = () => 'squib-bird';
  return m;
}

function instanced(geo: THREE.BufferGeometry, mat: THREE.Material, n: number, name: string): THREE.InstancedMesh {
  const im = new THREE.InstancedMesh(geo, mat, Math.max(1, n));
  im.count = 0;
  im.frustumCulled = false;
  im.name = name;
  im.castShadow = false;
  im.receiveShadow = false;
  im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  return im;
}

interface Gull {
  ce: number;
  cn: number;
  home: [number, number];
  r: number;
  alt: number;
  omega: number;
  theta: number;
  ph: number;
  flapUntil: number;
  glideUntil: number;
}

type GannetState = 'patrol' | 'dive' | 'under' | 'rest' | 'climb';
interface Gannet {
  home: [number, number];
  e: number;
  n: number;
  alt: number;
  heading: number;
  speed: number;
  pitch: number;
  state: GannetState;
  until: number;
  ph: number;
}

interface Seal {
  e: number;
  n: number;
  y: number;
  heading: number;
  ph: number;
}

const Q = new THREE.Quaternion();
const EUL = new THREE.Euler(0, 0, 0, 'YXZ');
const POS = new THREE.Vector3();
const SCL = new THREE.Vector3();
const MAT = new THREE.Matrix4();
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);

/** Wildlife: `floating` (flying and swimming, heights over the water) and `fixed` (on the rocks, m ODN) groups. */
export class Wildlife {
  readonly floating = new THREE.Group();
  readonly fixed = new THREE.Group();
  readonly time = { value: 0 };
  private readonly gullMesh: THREE.InstancedMesh;
  private readonly gannetMesh: THREE.InstancedMesh;
  private readonly splashMesh: THREE.InstancedMesh;
  private readonly cormorantMesh: THREE.InstancedMesh;
  private readonly sealMesh: THREE.InstancedMesh;
  private readonly headMesh: THREE.InstancedMesh;
  private readonly gulls: Gull[] = [];
  private readonly gannets: Gannet[] = [];
  private readonly splashes: { e: number; n: number; t0: number }[] = [];
  private readonly seals: Seal[] = [];
  private counts: WildlifeCounts;
  private readonly cormorantSpots: { e: number; n: number; y: number; heading: number; spread: boolean }[] = [];
  private last = -1;

  constructor(input: WildlifeInput, scale: number) {
    this.floating.name = 'wildlife-floating';
    this.fixed.name = 'wildlife-fixed';
    this.counts = wildlifeCounts(scale);
    const mat = birdMaterial(this.time);
    this.gullMesh = instanced(birdGeometry({ halfSpan: 0.68, length: 0.58, body: 0xf4f4f0, wing: 0xa9b2ba, tip: 0x1d1d1f, head: 0xf7f7f3 }), mat, MAX.gulls, 'gulls');
    this.gannetMesh = instanced(birdGeometry({ halfSpan: 0.9, length: 0.92, body: 0xf6f5ef, wing: 0xf1f0ea, tip: 0x18181a, head: 0xe7d6a2 }), mat, MAX.gannets, 'gannets');
    this.cormorantMesh = instanced(birdGeometry({ halfSpan: 0.6, length: 0.8, body: 0x1b1f1d, wing: 0x232826, tip: 0x161918, upright: true }), mat, MAX.cormorants, 'cormorants');
    for (const im of [this.gullMesh, this.gannetMesh, this.cormorantMesh]) {
      const n = im.instanceMatrix.count;
      const w = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4);
      const r = new THREE.InstancedBufferAttribute(new Float32Array(n), 1);
      w.setUsage(THREE.DynamicDrawUsage);
      im.geometry.setAttribute('iWing', w);
      im.geometry.setAttribute('iRate', r);
    }
    // A gannet's splash: a white plume that rises and falls back.
    const plume = new THREE.CylinderGeometry(0.15, 0.7, 1, 8, 1, true).translate(0, 0.5, 0);
    this.splashMesh = instanced(plume, new THREE.MeshLambertMaterial({ color: 0xf2f4f4, side: THREE.DoubleSide }), MAX.gannets, 'gannet-splashes');
    // A seal: a long grey body, the head and tail raised a little (the "banana" pose of a hauled-out seal), mottled.
    const body = new THREE.CapsuleGeometry(0.34, 1.3, 4, 10).rotateX(Math.PI / 2).scale(1, 0.75, 1);
    const p = body.getAttribute('position');
    const colours: number[] = [];
    const tmp = new THREE.Color();
    for (let k = 0; k < p.count; k++) {
      const z = p.getZ(k);
      p.setY(k, p.getY(k) + 0.12 * (z / 1) ** 2);
      const belly = p.getY(k) < 0.05 + 0.12 * z * z - 0.12;
      tmp.setHex(belly ? 0x9a948a : hash(Math.round(p.getX(k) * 9), Math.round(z * 9)) > 0.6 ? 0x4b4a47 : 0x6b6863, THREE.SRGBColorSpace);
      colours.push(tmp.r, tmp.g, tmp.b);
    }
    body.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
    body.computeVertexNormals();
    const sealMat = new THREE.MeshLambertMaterial({ vertexColors: true });
    this.sealMesh = instanced(body, sealMat, MAX.seals, 'seals');
    const headGeo = new THREE.SphereGeometry(0.2, 10, 8).scale(1, 0.95, 1.35);
    this.headMesh = instanced(headGeo, new THREE.MeshLambertMaterial({ color: 0x55534f }), MAX.seals, 'seal-heads');
    this.floating.add(this.gullMesh, this.gannetMesh, this.splashMesh, this.headMesh);
    this.fixed.add(this.cormorantMesh, this.sealMesh);

    for (let i = 0; i < MAX.gulls; i++) {
      const home = GULL_HAUNTS[i % GULL_HAUNTS.length]!;
      const r = 25 + 55 * hash(i, 1);
      this.gulls.push({ ce: home[0] + (hash(i, 2) - 0.5) * 60, cn: home[1] + (hash(i, 3) - 0.5) * 60, home, r, alt: 12 + 28 * hash(i, 4), omega: ((hash(i, 5) > 0.5 ? 1 : -1) * (7 + 4 * hash(i, 6))) / r, theta: hash(i, 7) * Math.PI * 2, ph: hash(i, 8) * 6.28, flapUntil: hash(i, 9) * 3, glideUntil: 0 });
    }
    for (let i = 0; i < MAX.gannets; i++) {
      const home = GANNET_WATERS[i % GANNET_WATERS.length]!;
      this.gannets.push({ home, e: home[0] + (hash(i, 11) - 0.5) * 300, n: home[1] + (hash(i, 12) - 0.5) * 300, alt: 18 + 12 * hash(i, 13), heading: hash(i, 14) * Math.PI * 2, speed: 13, pitch: 0, state: 'patrol', until: 8 + 40 * hash(i, 15), ph: hash(i, 16) * 6.28 });
    }
    // Cormorants: spread over the perches, a third with wings held out to dry, facing out to sea (south, E).
    const perches = [...input.perches].sort((a, b) => hash(a.e, a.n) - hash(b.e, b.n));
    for (let i = 0; i < Math.min(MAX.cormorants, perches.length); i++) {
      const pp = perches[i]!;
      this.cormorantSpots.push({ ...pp, heading: Math.PI + (hash(pp.e, 21) - 0.5) * 2.2, spread: hash(pp.e, pp.n * 3) < 0.33 });
    }
    const hauls = [...input.haulOuts].sort((a, b) => hash(a.e, a.n) - hash(b.e, b.n));
    for (let i = 0; i < Math.min(MAX.seals, hauls.length); i++) {
      const h = hauls[i]!;
      this.seals.push({ ...h, heading: hash(h.e, 31) * Math.PI * 2, ph: hash(h.n, 32) * 6.28 });
    }
    this.placeCormorants();
  }

  /** The budget for the scenery's detail scale (Low, Medium and High, Ultra and Cinematic). */
  setScale(scale: number): void {
    this.counts = wildlifeCounts(scale);
    this.placeCormorants();
  }

  get drawn(): WildlifeCounts {
    return { gulls: this.gullMesh.count, gannets: this.gannetMesh.count, cormorants: this.cormorantMesh.count, seals: this.sealMesh.count + this.headMesh.count };
  }

  private setWing(im: THREE.InstancedMesh, i: number, phase: number, amp: number, fold: number, dihedral: number, rate: number): void {
    const w = im.geometry.getAttribute('iWing') as THREE.InstancedBufferAttribute;
    const r = im.geometry.getAttribute('iRate') as THREE.InstancedBufferAttribute;
    w.setXYZW(i, phase, amp, fold, dihedral);
    r.setX(i, rate);
  }

  private placeCormorants(): void {
    const n = Math.min(this.counts.cormorants, this.cormorantSpots.length);
    for (let i = 0; i < n; i++) {
      const s = this.cormorantSpots[i]!;
      EUL.set(0, Math.PI - s.heading, 0);
      Q.setFromEuler(EUL);
      this.cormorantMesh.setMatrixAt(i, MAT.compose(POS.set(s.e, s.y, -s.n), Q, SCL.set(1, 1, 1)));
      // Spread: wings out and a little raised, slowly fanned; at rest: down along the body.
      if (s.spread) this.setWing(this.cormorantMesh, i, hash(s.e, 5) * 6.28, 0.05, 1, 0.15, 0.8);
      else this.setWing(this.cormorantMesh, i, 0, 0, 0.55, -1.35, 0);
    }
    this.cormorantMesh.count = n;
    this.cormorantMesh.instanceMatrix.needsUpdate = true;
    (this.cormorantMesh.geometry.getAttribute('iWing') as THREE.BufferAttribute).needsUpdate = true;
    (this.cormorantMesh.geometry.getAttribute('iRate') as THREE.BufferAttribute).needsUpdate = true;
  }

  /** Move everything to time t (s); `waterLevel` (m ODN) decides which seals are out on the rocks. */
  update(t: number, waterLevel: number): void {
    const dt = this.last < 0 ? 0 : Math.min(0.2, Math.max(0, t - this.last));
    this.last = t;
    this.time.value = t;
    this.updateGulls(t, dt);
    this.updateGannets(t, dt);
    this.updateSeals(t, waterLevel);
  }

  private updateGulls(t: number, dt: number): void {
    const im = this.gullMesh;
    const n = this.counts.gulls;
    for (let i = 0; i < n; i++) {
      const g = this.gulls[i]!;
      g.theta += g.omega * dt;
      // The circle's centre wanders about the haunt (within 70 m).
      g.ce += (Math.sin(t * 0.021 + g.ph) * 0.5) * dt;
      g.cn += (Math.cos(t * 0.017 + g.ph * 1.3) * 0.5) * dt;
      if (Math.hypot(g.ce - g.home[0], g.cn - g.home[1]) > 70) {
        g.ce += (g.home[0] - g.ce) * 0.05;
        g.cn += (g.home[1] - g.cn) * 0.05;
      }
      const e = g.ce + g.r * Math.cos(g.theta);
      const nn = g.cn + g.r * Math.sin(g.theta);
      const s = Math.sign(g.omega);
      // Heading along the circle; banked into the turn: tan(bank) = v² / (g r).
      const heading = Math.atan2(-Math.sin(g.theta) * s, Math.cos(g.theta) * s);
      const v = Math.abs(g.omega) * g.r;
      const bank = Math.atan((v * v) / (9.81 * g.r)) * s;
      const alt = g.alt + 3 * Math.sin(t * 0.13 + g.ph);
      // Flap for a few seconds, then glide for longer, wings set in a slight dihedral.
      if (t > g.flapUntil && t > g.glideUntil) {
        if (g.glideUntil >= g.flapUntil) g.flapUntil = t + 1.5 + 2 * hash(i, Math.floor(t));
        else g.glideUntil = t + 4 + 6 * hash(i + 7, Math.floor(t));
      }
      const flapping = t <= g.flapUntil;
      this.setWing(im, i, g.ph, flapping ? 0.55 : 0.04, 1, flapping ? 0.05 : 0.12, flapping ? 15 : 2);
      EUL.set(0, Math.PI - heading, bank);
      Q.setFromEuler(EUL);
      im.setMatrixAt(i, MAT.compose(POS.set(e, alt, -nn), Q, SCL.set(1, 1, 1)));
    }
    im.count = n;
    im.instanceMatrix.needsUpdate = true;
    (im.geometry.getAttribute('iWing') as THREE.BufferAttribute).needsUpdate = true;
    (im.geometry.getAttribute('iRate') as THREE.BufferAttribute).needsUpdate = true;
  }

  private updateGannets(t: number, dt: number): void {
    const im = this.gannetMesh;
    const n = this.counts.gannets;
    for (let i = 0; i < n; i++) {
      const g = this.gannets[i]!;
      let amp = 0.05;
      let fold = 1;
      let dih = 0.06;
      let rate = 2;
      let visible = true;
      if (g.state === 'patrol' || g.state === 'climb') {
        // Straight runs with gentle turns, back towards the patrol's centre when far from it.
        const toHome = Math.atan2(g.home[0] - g.e, g.home[1] - g.n);
        const far = Math.hypot(g.home[0] - g.e, g.home[1] - g.n) > 250;
        const want = far ? toHome : g.heading + Math.sin(t * 0.05 + g.ph) * 0.3;
        const d = Math.atan2(Math.sin(want - g.heading), Math.cos(want - g.heading));
        g.heading += Math.max(-0.35 * dt, Math.min(0.35 * dt, d));
      }
      if (g.state === 'patrol') {
        // Now and then a few wingbeats.
        g.pitch += (0 - g.pitch) * Math.min(1, dt * 2);
        if (Math.sin(t * 0.7 + g.ph) > 0.6) {
          amp = 0.5;
          rate = 16;
        }
        if (t > g.until) {
          g.state = 'dive';
        }
      } else if (g.state === 'dive') {
        // Tip over and fall, wings drawn back, gathering speed until it strikes the water.
        g.pitch = Math.min(1.25, g.pitch + dt * 2.5);
        g.speed = Math.min(26, g.speed + 9.81 * dt);
        fold = 0.32;
        dih = 0.1;
        g.alt -= g.speed * Math.sin(g.pitch) * dt;
        if (g.alt <= 0) {
          g.alt = 0;
          this.splashes[i] = { e: g.e, n: g.n, t0: t };
          g.state = 'under';
          g.until = t + 4 + 4 * hash(i, Math.floor(t));
        }
      } else if (g.state === 'under') {
        visible = false;
        if (t > g.until) {
          g.state = 'rest';
          g.until = t + 3 + 4 * hash(i + 3, Math.floor(t));
          g.speed = 0;
          g.pitch = 0;
        }
      } else if (g.state === 'rest') {
        // Sitting on the water, wings folded.
        fold = 0.35;
        dih = -0.5;
        g.alt = 0.12;
        if (t > g.until) {
          g.state = 'climb';
          g.speed = 9;
        }
      } else {
        // Off the water with hard wingbeats, climbing back to the patrol's height.
        amp = 0.7;
        rate = 18;
        g.pitch = -0.2;
        g.alt += 2.2 * dt;
        if (g.alt >= 18 + 10 * hash(i, 17)) {
          g.state = 'patrol';
          g.speed = 13;
          g.until = t + 20 + 45 * hash(i, Math.floor(t) + 1);
        }
      }
      const hs = g.state === 'dive' ? g.speed * Math.cos(g.pitch) : g.state === 'rest' ? 0.3 : g.speed;
      g.e += Math.sin(g.heading) * hs * dt;
      g.n += Math.cos(g.heading) * hs * dt;
      if (!visible) {
        im.setMatrixAt(i, ZERO);
        continue;
      }
      this.setWing(im, i, g.ph, amp, fold, dih, rate);
      EUL.set(g.pitch, Math.PI - g.heading, 0);
      Q.setFromEuler(EUL);
      im.setMatrixAt(i, MAT.compose(POS.set(g.e, g.alt, -g.n), Q, SCL.set(1, 1, 1)));
    }
    im.count = n;
    im.instanceMatrix.needsUpdate = true;
    (im.geometry.getAttribute('iWing') as THREE.BufferAttribute).needsUpdate = true;
    (im.geometry.getAttribute('iRate') as THREE.BufferAttribute).needsUpdate = true;
    // The splashes: up to 2.6 m in a quarter of a second, falling back over a second.
    const sm = this.splashMesh;
    for (let i = 0; i < n; i++) {
      const s = this.splashes[i];
      const age = s ? t - s.t0 : Infinity;
      if (!s || age > 1.3 || age < 0) {
        sm.setMatrixAt(i, ZERO);
        continue;
      }
      const h = 2.6 * Math.sin(Math.PI * Math.min(1, age / 1.3)) ** 0.6;
      const w = 0.6 + age * 0.9;
      Q.identity();
      sm.setMatrixAt(i, MAT.compose(POS.set(s.e, -0.1, -s.n), Q, SCL.set(w, Math.max(0.01, h), w)));
    }
    sm.count = n;
    sm.instanceMatrix.needsUpdate = true;
  }

  private updateSeals(t: number, level: number): void {
    const n = Math.min(this.counts.seals, this.seals.length);
    let out = 0;
    let swim = 0;
    for (let i = 0; i < n; i++) {
      const s = this.seals[i]!;
      if (level < s.y - 0.25) {
        // Hauled out on the rock (m ODN), now and then lifting its head and tail a little.
        const lift = 0.04 * Math.max(0, Math.sin(t * 0.4 + s.ph));
        EUL.set(-lift, Math.PI - s.heading, 0.08 * Math.sin(s.ph));
        Q.setFromEuler(EUL);
        this.sealMesh.setMatrixAt(out++, MAT.compose(POS.set(s.e, s.y + 0.22, -s.n), Q, SCL.set(1, 1, 1)));
      } else {
        // The rock is covered: the seal swims near it, its head up for half a minute, then under for a while.
        const up = Math.sin(t * 0.09 + s.ph);
        if (up <= 0) continue;
        const a = t * 0.05 + s.ph;
        Q.identity();
        EUL.set(0, Math.PI - (a + Math.PI / 2), 0);
        Q.setFromEuler(EUL);
        const r = 6 + 4 * Math.sin(s.ph);
        this.headMesh.setMatrixAt(swim++, MAT.compose(POS.set(s.e + r * Math.cos(a), -0.08 + 0.05 * Math.min(1, up * 4), -(s.n + r * Math.sin(a))), Q, SCL.set(1, 1, 1)));
      }
    }
    this.sealMesh.count = out;
    this.headMesh.count = swim;
    this.sealMesh.instanceMatrix.needsUpdate = true;
    this.headMesh.instanceMatrix.needsUpdate = true;
  }
}
