import * as THREE from 'three';
import {
  AtmosphereTables,
  SkyViewBuilder,
  SUN_RADIUS,
  SV_H,
  SV_W,
  elevationOfV,
  horizonAngle,
  mieExtinction,
  vOfElevation,
} from './atmosphere';

/**
 * The physically based sky (graphics tranche 3): the sky dome drawn from the atmosphere's sky-view table
 * (atmosphere.ts), the sun's disc on it (limb-darkened, in the colour the air leaves it), and at night a dark floor
 * with stars. The sun's light for the scene's lights, and the sky's light on a level surface, come from the same
 * tables, so the light on the water, the hills and the boats changes with the sky's colour at sunrise and sunset.
 *
 * Work is spread over frames: the tables (a new haze) and the sky-view (the sun has moved) are made a few rows a
 * frame, and the old sky stays up until the new one is complete. The first sky is made at once.
 */

/** The table's values are stored ×64 (half floats keep their precision in the dim twilight sky). */
const STORE = 64;
/** The sun's elevation step (rad) that makes a new sky-view table (0.25°). */
const SUN_STEP = 0.25 * (Math.PI / 180);
/** A haze change (ratio of aerosol extinctions) that makes new tables. */
const HAZE_STEP = 1.08;
/** Height of the cloud layer the clouds are lit at (km; E). */
export const CLOUD_KM = 1.5;

const vertex = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = (modelMatrix * vec4(position, 0.0)).xyz;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_Position.z = gl_Position.w;
}
`;

const fragment = /* glsl */ `
uniform sampler2D uSkyView;
uniform vec3 uSunDir;
uniform float uHorizon;
uniform float uGain;
uniform vec3 uSunDisc;
uniform float uShowSun;
uniform float uNight;
uniform vec3 uFloor;
uniform vec3 uBalance;
varying vec3 vDir;

float starHash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }

// The sky-view table's v for an elevation (atmosphere.ts vOfElevation).
float vOfEl(float el) {
  float s = el >= uHorizon ? sqrt(max(el - uHorizon, 0.0) / (1.5707963 - uHorizon)) : -sqrt(max(uHorizon - el, 0.0) / (1.5707963 + uHorizon));
  return (s + 1.0) * 0.5;
}

void main() {
  vec3 d = normalize(vDir);
  float el = asin(clamp(d.y, -1.0, 1.0));
  vec2 h = d.xz / max(length(d.xz), 1e-5);
  vec2 s = uSunDir.xz / max(length(uSunDir.xz), 1e-5);
  float az = acos(clamp(dot(h, s), -1.0, 1.0));
  vec2 uv = vec2(sqrt(az / 3.14159265), vOfEl(el));
  vec3 col = texture2D(uSkyView, uv).rgb * uGain;
  // The sun's disc, darker towards its limb (u = 0.6 for visible light).
  float cosT = dot(d, uSunDir);
  float r = sqrt(max(0.0, 1.0 - cosT * cosT)) / ${SUN_RADIUS.toFixed(5)};
  if (uShowSun > 0.0 && cosT > 0.0 && r < 1.0) {
    float mu = sqrt(max(0.0, 1.0 - r * r));
    col += uSunDisc * (0.4 + 0.6 * mu) * smoothstep(1.0, 0.9, r) * uShowSun;
  }
  // Night: the faint glow of the night air (and the towns' light low down), and the stars.
  if (uNight > 0.0) {
    float up = max(d.y, 0.0);
    col += uFloor * uNight * (1.0 + 1.2 * exp(-up * 9.0));
    vec3 cell = floor(d * 260.0);
    float n = starHash(cell);
    if (n > 0.9975 && d.y > 0.02) {
      vec3 c = normalize(cell + 0.5);
      float px = length(fwidth(d)) * 0.9;
      float a = 1.0 - smoothstep(0.0, px, length(d - c));
      float b = pow(fract(n * 911.0), 3.0);
      col += vec3(0.85, 0.9, 1.0) * a * (0.02 + 0.25 * b) * uNight * smoothstep(0.02, 0.15, d.y);
    }
  }
  gl_FragColor = vec4(col * uBalance, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

export interface SkyInput {
  /** The sun's direction (three.js frame, unit). */
  sunDir: THREE.Vector3;
  /** Horizontal visibility (m): the haze. */
  visibilityM: number;
  /** Height of the camera (m). */
  cameraHeightM: number;
}

const ratio = (a: number, b: number) => Math.max(a / b, b / a);

/** Heights the sky is made for (km): the nearest one to the camera's. */
const HEIGHTS = [0.01, 0.06, 0.25, 1, 3];
function heightBucket(m: number): number {
  const km = Math.max(m, 1) / 1000;
  let best = 0;
  for (let i = 1; i < HEIGHTS.length; i++) if (Math.abs(Math.log(km / HEIGHTS[i]!)) < Math.abs(Math.log(km / HEIGHTS[best]!))) best = i;
  return best;
}

export class PhysicalSky {
  readonly mesh: THREE.Mesh;
  readonly material: THREE.ShaderMaterial;
  private readonly texture: THREE.DataTexture;
  private readonly texels = new Uint16Array(SV_W * SV_H * 4);
  private tables: AtmosphereTables;
  private nextTables?: AtmosphereTables;
  private readonly builder = new SkyViewBuilder();
  /** What the drawn table was made for, and what the one being made is for. */
  private drawn = { el: NaN, height: -1, mie: NaN };
  private making?: { el: number; height: number; mie: number };
  private want = { el: 38 * (Math.PI / 180), height: 0, mie: mieExtinction(40000) };
  /** The sky's light on a level surface (per unit of the sun's illuminance), from the drawn table. */
  readonly irradiance = new Float64Array(3);
  /** The drawn table (linear, per unit of the sun's illuminance), for `radiance`. */
  private readonly drawnTable = new Float32Array(SV_W * SV_H * 3);
  private drawnHorizon = 0;
  private readonly scratch = new Float64Array(3);
  private generation = 0;

  /** `gain`: render units for a fraction of the sun's illuminance above the air (the sky's brightness). */
  constructor(gain: number) {
    this.texture = new THREE.DataTexture(this.texels, SV_W, SV_H, THREE.RGBAFormat, THREE.HalfFloatType);
    this.texture.minFilter = THREE.LinearFilter;
    this.texture.magFilter = THREE.LinearFilter;
    this.texture.wrapS = THREE.ClampToEdgeWrapping;
    this.texture.wrapT = THREE.ClampToEdgeWrapping;
    this.texture.colorSpace = THREE.NoColorSpace;
    this.material = new THREE.ShaderMaterial({
      name: 'PhysicalSky',
      vertexShader: vertex,
      fragmentShader: fragment,
      uniforms: {
        uSkyView: { value: this.texture },
        uSunDir: { value: new THREE.Vector3(0, 1, 0) },
        uHorizon: { value: horizonAngle(HEIGHTS[0]!) },
        uGain: { value: gain / STORE },
        uSunDisc: { value: new THREE.Vector3() },
        uShowSun: { value: 1 },
        uNight: { value: 0 },
        uFloor: { value: new THREE.Vector3(0.0022, 0.0036, 0.0085) },
        uBalance: { value: new THREE.Vector3(1, 1, 1) },
      },
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    });
    this.mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), this.material);
    this.mesh.scale.setScalar(20000);
    this.mesh.frustumCulled = false;
    // After everything else opaque: drawn at the far plane, it is then shaded only where nothing nearer was drawn
    // (left at the default, it sorts first, being centred on the camera, and every pixel pays for it).
    this.mesh.renderOrder = 1000;
    this.mesh.name = 'sky';
    this.tables = new AtmosphereTables(this.want.mie);
    this.rebuild(true);
  }

  /**
   * The sky's brightness as the dome draws it, without the sun's disc or the night (render units): `az` from the sun's
   * bearing (0 … π rad), `el` above the horizon (rad). Nearest texel of the drawn table. (What the town's window panes
   * mirror: fabric/facade.ts through patina.ts setPatina.)
   */
  radiance(az: number, el: number, out: [number, number, number]): [number, number, number] {
    const u = Math.sqrt(Math.min(Math.PI, Math.abs(az)) / Math.PI);
    const v = vOfElevation(el, this.drawnHorizon);
    const i = Math.min(SV_W - 1, Math.max(0, Math.floor(u * SV_W)));
    const j = Math.min(SV_H - 1, Math.max(0, Math.floor(v * SV_H)));
    const o = (j * SV_W + i) * 3;
    const g = (this.material.uniforms.uGain!.value as number) * STORE;
    const b = this.material.uniforms.uBalance!.value as THREE.Vector3;
    out[0] = this.drawnTable[o]! * g * b.x;
    out[1] = this.drawnTable[o + 1]! * g * b.y;
    out[2] = this.drawnTable[o + 2]! * g * b.z;
    return out;
  }

  /** Bumped each time a new table is drawn (the scene rebuilds its reflections from it). */
  get version(): number {
    return this.generation;
  }

  /** The sun, the haze and the camera's height; a new sky is made (over the next frames) when they have changed. */
  set(input: SkyInput, now = false): void {
    const u = this.material.uniforms;
    (u.uSunDir!.value as THREE.Vector3).copy(input.sunDir);
    this.want = { el: Math.asin(Math.max(-1, Math.min(1, input.sunDir.y))), height: heightBucket(input.cameraHeightM), mie: mieExtinction(input.visibilityM) };
    if (now) this.rebuild(true);
  }

  /** Whether the sun is drawn on the dome (off for the reflections' map: the sun is the scene's light). */
  set showSun(on: boolean) {
    this.material.uniforms.uShowSun!.value = on ? 1 : 0;
  }

  /**
   * A colour balance for the sky as drawn (1, 1, 1 on screen): the scene's reflections' map is made from the sky with
   * a camera's white balance, part way, so whites in the shade stay near neutral as in photographs.
   */
  setBalance(r: number, g: number, b: number): void {
    (this.material.uniforms.uBalance!.value as THREE.Vector3).set(r, g, b);
  }

  /** 0 by day … 1 at night: the night air's glow and the stars (hidden by cloud: the dome draws over them). */
  setNight(night: number, clear: number): void {
    this.material.uniforms.uNight!.value = night * clear + 0.35 * night * (1 - clear);
  }

  /** The sun's disc, in render units (its colour × brightness, before the disc's area). */
  setSunDisc(r: number, g: number, b: number): void {
    (this.material.uniforms.uSunDisc!.value as THREE.Vector3).set(r, g, b);
  }

  /** The air's transmittance towards the sun from a height (km) above the sea: the sun's colour there. */
  sunTransmittance(heightKm: number, out: Float64Array): Float64Array {
    this.tables.sunlightAt(6360 + Math.max(heightKm, 0.001), Math.sin(this.want.el), out);
    return out;
  }

  /** A slice of the work towards the sky wanted (call once a frame); true when a new sky has just been drawn. */
  update(rows = 3): boolean {
    return this.rebuild(false, rows);
  }

  private stale(): boolean {
    const w = this.want;
    const d = this.drawn;
    return !(Math.abs(w.el - d.el) < SUN_STEP) || w.height !== d.height || !(ratio(w.mie, d.mie) < HAZE_STEP);
  }

  private rebuild(all: boolean, rows = Infinity): boolean {
    const w = this.want;
    const budget = all ? Infinity : rows;
    if (all) this.making = undefined;
    // A new haze: new tables, made alongside (the sky is drawn from the old ones until they are done).
    if (!(ratio(w.mie, (this.nextTables ?? this.tables).mieExt) < HAZE_STEP)) {
      this.nextTables = new AtmosphereTables(w.mie, true);
      this.making = undefined;
    }
    if (this.nextTables) {
      if (!this.nextTables.step(budget)) return false;
      this.tables = this.nextTables;
      this.nextTables = undefined;
      this.making = undefined;
      // The sky from them is begun next frame (or now, if all at once).
      if (!all) return false;
    }
    if (!this.making) {
      if (!this.stale()) return false;
      this.making = { el: w.el, height: w.height, mie: this.tables.mieExt };
      this.builder.begin(this.tables, HEIGHTS[w.height]!, w.el);
    }
    if (!this.builder.step(budget)) return false;
    this.upload(this.making);
    this.making = undefined;
    return true;
  }

  private upload(made: { el: number; height: number; mie: number }): void {
    const src = this.builder.data;
    const dst = this.texels;
    const h = THREE.DataUtils.toHalfFloat;
    for (let k = 0, n = SV_W * SV_H; k < n; k++) {
      dst[k * 4] = h(src[k * 3]! * STORE);
      dst[k * 4 + 1] = h(src[k * 3 + 1]! * STORE);
      dst[k * 4 + 2] = h(src[k * 3 + 2]! * STORE);
      dst[k * 4 + 3] = 0x3c00;
    }
    this.texture.needsUpdate = true;
    this.material.uniforms.uHorizon!.value = horizonAngle(HEIGHTS[made.height]!);
    this.drawnTable.set(src.subarray(0, this.drawnTable.length));
    this.drawnHorizon = horizonAngle(HEIGHTS[made.height]!);
    this.drawn = made;
    skyIrradiance(src, horizonAngle(HEIGHTS[made.height]!), this.irradiance);
    this.generation++;
  }

  dispose(): void {
    this.texture.dispose();
    this.material.dispose();
    this.mesh.geometry.dispose();
  }
}

/** The sky's light on a level surface (∫ L cos θ dω over the sky above the horizon), from a sky-view table. */
export function skyIrradiance(table: Float32Array, horizon: number, out: Float64Array): Float64Array {
  out[0] = out[1] = out[2] = 0;
  for (let j = 0; j < SV_H; j++) {
    const v0 = j / SV_H;
    const v1 = (j + 1) / SV_H;
    const e0 = Math.max(0, elevationOfV(v0, horizon));
    const e1 = Math.max(0, elevationOfV(v1, horizon));
    if (e1 <= e0) continue;
    // ∫ sin e cos e de over the row (the cosine to the vertical, and the solid angle's cos e).
    const w = (Math.sin(e1) ** 2 - Math.sin(e0) ** 2) / 2;
    for (let i = 0; i < SV_W; i++) {
      const u0 = i / SV_W;
      const u1 = (i + 1) / SV_W;
      // Azimuth u²π each side of the sun: twice the half-circle's share.
      const da = 2 * Math.PI * (u1 * u1 - u0 * u0);
      const o = (j * SV_W + i) * 3;
      out[0] += table[o]! * w * da;
      out[1] += table[o + 1]! * w * da;
      out[2] += table[o + 2]! * w * da;
    }
  }
  return out;
}
