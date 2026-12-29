import * as THREE from 'three';

/**
 * Thunderstorms (graphics tranche 3): lightning that lights the clouds, the scene and the water for a moment, a bolt
 * to the ground for about one strike in three, and thunder after the light by the distance over the speed of sound.
 *
 * Strikes are drawn from the run's clock (a hash of the time), so a replay sees and hears the same storm. Visual and
 * sound only: the physics never reads them.
 *
 * Photosensitivity: a strike gives one rise and fall of the scene's light (never a run of flashes), strikes are at
 * least two seconds apart, and a bolt's flicker (its return strokes) is confined to the thin bolt itself, a small part
 * of the view; so no part of the picture flashes more than three times a second (WCAG 2.3.1). With reduced motion
 * asked for, the flash is softer and slower and the bolt does not flicker.
 */

export interface Strike {
  /** Run time of the flash (s). */
  t: number;
  /** Bearing from the camera (rad, compass) and distance (m). */
  bearing: number;
  distanceM: number;
  /** A bolt to the ground (else a flash within the cloud). */
  ground: boolean;
  /** For the bolt's shape. */
  seed: number;
}

const hash = (a: number, b: number) => {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/** Strikes are drawn in bins of this many seconds, at most one a bin (at its middle): never closer than this. */
export const STRIKE_BIN_S = 2;
/** Nearest and furthest strikes drawn (m; E: a storm over the area, not on top of the boat). */
const NEAR_M = 1200;
const FAR_M = 12000;
/** Speed of sound in air (m/s, about 15 °C). */
export const SOUND_MS = 343;

/** The strikes in the run-time interval (t0, t1] for a storm of `perMinute` strikes a minute. */
export function strikesBetween(t0: number, t1: number, perMinute: number): Strike[] {
  const out: Strike[] = [];
  if (!(perMinute > 0) || !(t1 > t0)) return out;
  const p = Math.min(1, (perMinute / 60) * STRIKE_BIN_S);
  for (let k = Math.floor(t0 / STRIKE_BIN_S); k <= Math.floor(t1 / STRIKE_BIN_S); k++) {
    const t = (k + 0.5) * STRIKE_BIN_S;
    if (!(t > t0 && t <= t1) || hash(k, 1) >= p) continue;
    // Uniform over the area between the nearest and furthest: far strikes are the commoner.
    const u = hash(k, 3);
    const d = Math.sqrt(NEAR_M * NEAR_M + (FAR_M * FAR_M - NEAR_M * NEAR_M) * u);
    out.push({ t, bearing: hash(k, 4) * Math.PI * 2, distanceM: d, ground: hash(k, 5) < 0.32, seed: hash(k, 6) });
  }
  return out;
}

/** When the thunder of a strike is heard, after its flash (s). */
export function thunderDelay(distanceM: number): number {
  return distanceM / SOUND_MS;
}

/**
 * The scene's light from a strike `tau` seconds after it (0 … 1 at the peak): one quick rise and a slower fall,
 * dimmer for a far or in-cloud flash; softer and slower with reduced motion.
 */
export function flashLevel(tau: number, s: Pick<Strike, 'distanceM' | 'ground'>, reduced = false): number {
  if (tau < 0) return 0;
  const near = Math.pow(NEAR_M / Math.max(s.distanceM, NEAR_M), 0.7);
  const amp = (s.ground ? 1 : 0.6) * near * (reduced ? 0.4 : 1);
  const rise = reduced ? 0.15 : 0.035;
  const fall = reduced ? 0.4 : 0.16;
  const v = tau < rise ? tau / rise : Math.exp(-(tau - rise) / fall);
  return v < 0.01 ? 0 : amp * v;
}

/** The bolt's own brightness `tau` seconds after the strike (its return strokes), 0 once it has gone. */
export function boltLevel(tau: number, reduced = false): number {
  if (tau < 0 || tau > 0.42) return 0;
  if (reduced) return 1 - tau / 0.42;
  let b = 0.18 * (1 - tau / 0.42);
  for (const t0 of [0, 0.1, 0.22]) if (tau >= t0) b += Math.exp(-(tau - t0) / 0.035);
  return Math.min(1.4, b);
}

/** The bolt's path: a jagged line from the cloud base to the ground with a few branches (metres, around 0). */
export function boltPath(seed: number, height = 1100): { main: THREE.Vector3[]; branches: THREE.Vector3[][] } {
  let n = 0;
  const rnd = () => hash(seed * 1000 + n++, 7.3) - 0.5;
  const subdivide = (a: THREE.Vector3, b: THREE.Vector3, levels: number, rough: number): THREE.Vector3[] => {
    let pts = [a, b];
    for (let l = 0; l < levels; l++) {
      const next: THREE.Vector3[] = [pts[0]!];
      for (let i = 0; i < pts.length - 1; i++) {
        const p = pts[i]!;
        const q = pts[i + 1]!;
        const len = p.distanceTo(q);
        const m = p.clone().add(q).multiplyScalar(0.5);
        m.x += rnd() * len * rough;
        m.z += rnd() * len * rough;
        m.y += rnd() * len * rough * 0.3;
        next.push(m, q);
      }
      pts = next;
    }
    return pts;
  };
  const top = new THREE.Vector3(rnd() * 300, height, rnd() * 300);
  const main = subdivide(top, new THREE.Vector3(0, 0, 0), 7, 0.45);
  const branches: THREE.Vector3[][] = [];
  for (let k = 0; k < 4; k++) {
    const i = Math.floor((0.12 + 0.55 * (rnd() + 0.5)) * main.length);
    const from = main[i]!;
    const drop = from.y * (0.25 + 0.3 * (rnd() + 0.5));
    const to = from.clone().add(new THREE.Vector3(rnd() * drop * 1.4, -drop, rnd() * drop * 1.4));
    branches.push(subdivide(from, to, 5, 0.5));
  }
  return { main, branches };
}

/** A ribbon along a path, facing the camera (built once: a bolt lasts less than half a second). */
function ribbon(paths: { pts: THREE.Vector3[]; width: number }[], eye: THREE.Vector3): THREE.BufferGeometry {
  const pos: number[] = [];
  const alpha: number[] = [];
  const side = new THREE.Vector3();
  const view = new THREE.Vector3();
  for (const { pts, width } of paths) {
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i]!;
      const b = pts[i + 1]!;
      view.copy(a).sub(eye);
      side.copy(b).sub(a).cross(view).normalize().multiplyScalar(width / 2);
      // Thinner towards a branch's tip.
      const w0 = 1 - (0.7 * i) / pts.length;
      const w1 = 1 - (0.7 * (i + 1)) / pts.length;
      const a0 = a.clone().addScaledVector(side, -w0);
      const a1 = a.clone().addScaledVector(side, w0);
      const b0 = b.clone().addScaledVector(side, -w1);
      const b1 = b.clone().addScaledVector(side, w1);
      pos.push(a0.x, a0.y, a0.z, a1.x, a1.y, a1.z, b1.x, b1.y, b1.z, a0.x, a0.y, a0.z, b1.x, b1.y, b1.z, b0.x, b0.y, b0.z);
      for (let k = 0; k < 6; k++) alpha.push(w0);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('alpha', new THREE.Float32BufferAttribute(alpha, 1));
  return g;
}

const boltVertex = /* glsl */ `
attribute float alpha;
varying float vAlpha;
void main() {
  vAlpha = alpha;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;
const boltFragment = /* glsl */ `
uniform float uLevel;
uniform float uClear;
varying float vAlpha;
void main() {
  // Hot white-violet core, bright enough to bloom on the presets with bloom.
  gl_FragColor = vec4(vec3(0.82, 0.86, 1.0) * 6.0 * uLevel * vAlpha * uClear, 1.0);
}
`;

/** The storm as drawn: strikes from the run's clock, their bolts, and the flash the scene and the clouds take. */
export class Lightning {
  readonly group = new THREE.Group();
  private readonly material: THREE.ShaderMaterial;
  private bolt?: { mesh: THREE.Mesh; strike: Strike };
  private last?: Strike;
  private lastT = NaN;
  /** The flash now (0 … 1), and the direction it comes from (three.js, unit). */
  level = 0;
  readonly direction = new THREE.Vector3(0, 1, 0);

  constructor() {
    this.material = new THREE.ShaderMaterial({
      vertexShader: boltVertex,
      fragmentShader: boltFragment,
      uniforms: { uLevel: { value: 0 }, uClear: { value: 1 } },
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
    });
    this.group.name = 'lightning';
  }

  /**
   * Advance to run time `t` for a storm of `perMinute` strikes a minute; `visibilityM` dims far bolts in the rain.
   * Returns the strikes that have just happened (for their thunder).
   */
  update(t: number, perMinute: number, camera: THREE.Camera, visibilityM: number, reduced: boolean): Strike[] {
    // A jump in the clock (a restart, a replay's seek) starts afresh rather than replaying every strike between.
    const fresh = !(t >= this.lastT && t - this.lastT < 2);
    const strikes = fresh ? [] : strikesBetween(this.lastT, t, perMinute);
    this.lastT = t;
    for (const s of strikes) this.start(s, camera, visibilityM);
    const s = this.last;
    const tau = s ? t - s.t : Infinity;
    this.level = s ? flashLevel(tau, s, reduced) : 0;
    if (this.bolt) {
      const b = boltLevel(tau, reduced);
      this.material.uniforms.uLevel!.value = b;
      if (!(b > 0)) this.endBolt();
    }
    return strikes;
  }

  private start(s: Strike, camera: THREE.Camera, visibilityM: number): void {
    this.last = s;
    const dx = Math.sin(s.bearing) * s.distanceM;
    const dz = -Math.cos(s.bearing) * s.distanceM;
    this.direction.set(dx, 1100, dz).normalize();
    this.endBolt();
    if (!s.ground) return;
    const { main, branches } = boltPath(s.seed);
    const at = new THREE.Vector3(camera.position.x + dx, 0, camera.position.z + dz);
    const eye = camera.position.clone().sub(at);
    // Wide enough to be seen far off (a few pixels at 10 km), the branches thinner.
    const w = Math.max(3, s.distanceM / 900);
    const geo = ribbon([{ pts: main, width: w }, ...branches.map((pts) => ({ pts, width: w * 0.5 }))], eye);
    const mesh = new THREE.Mesh(geo, this.material);
    mesh.position.copy(at);
    mesh.frustumCulled = false;
    this.material.uniforms.uClear!.value = Math.exp(-s.distanceM / Math.max(2 * visibilityM, 500));
    this.group.add(mesh);
    this.bolt = { mesh, strike: s };
  }

  private endBolt(): void {
    if (!this.bolt) return;
    this.group.remove(this.bolt.mesh);
    this.bolt.mesh.geometry.dispose();
    this.bolt = undefined;
  }

  dispose(): void {
    this.endBolt();
    this.material.dispose();
  }
}
