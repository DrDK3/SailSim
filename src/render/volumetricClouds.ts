import * as THREE from 'three';

/**
 * Volumetric clouds (graphics tranche 3; Ultra and Cinematic): clouds marched as volumes through a layer round the
 * earth, after Schneider (Horizon Zero Dawn, 2015) and Hillaire (Frostbite, 2016). Each pixel's ray is marched through
 * the layer at a quarter of the screen's resolution, a fresh offset along the ray each frame blended with the frames
 * before; the clouds' density comes from tiling Perlin and Worley noise (cloudNoise, made on the CPU over the first
 * frames), shaped by the cover and the kind of cloud. The light: the sun as it reaches the layer through the
 * atmosphere (physicalSky.ts, so the clouds go gold and red at sunset and grey in the earth's shadow), marched a few
 * steps towards the sun, with an approximation of the light scattered many times (Wrenninge 2013), and the sky's.
 * The result is laid over the sky only (where nothing nearer was drawn), faded by the haze between.
 * The cloud layer drawn on the sky (weather.ts) stays in the reflections and the environment map.
 */

/** The earth's radius (m). */
const R_EARTH = 6.36e6;

/** Size of the noise texture (voxels a side). */
export const NOISE_N = 64;
/** The range of the Perlin–Worley noise spread over the byte (measured over the tile, tests/render/clouds.test.ts). */
const PW_LO = 0.45;
const PW_HI = 1.0;
/** And of the Worley sums. */
const W_LO = 0.25;
const W_HI = 0.8;

const mod = (a: number, n: number) => ((a % n) + n) % n;
function hash3(x: number, y: number, z: number, k: number): number {
  let h = Math.imul(x, 0x8da6b343) ^ Math.imul(y, 0xd8163841) ^ Math.imul(z, 0xcb1ab31f) ^ Math.imul(k, 0x165667b1);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}

/** Tiling Worley noise, inverted (1 at a feature point, falling to 0 a cell away): `f` cells across the tile. */
function worley(x: number, y: number, z: number, f: number, k: number): number {
  const px = x * f;
  const py = y * f;
  const pz = z * f;
  const cx = Math.floor(px);
  const cy = Math.floor(py);
  const cz = Math.floor(pz);
  let best = 9;
  for (let dz = -1; dz <= 1; dz++)
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        const ix = cx + dx;
        const iy = cy + dy;
        const iz = cz + dz;
        const wx = mod(ix, f);
        const wy = mod(iy, f);
        const wz = mod(iz, f);
        const fx = ix + hash3(wx, wy, wz, k) - px;
        const fy = iy + hash3(wx, wy, wz, k + 1) - py;
        const fz = iz + hash3(wx, wy, wz, k + 2) - pz;
        const d = fx * fx + fy * fy + fz * fz;
        if (d < best) best = d;
      }
  return 1 - Math.min(1, Math.sqrt(best));
}

const GRAD = [[1, 1, 0], [-1, 1, 0], [1, -1, 0], [-1, -1, 0], [1, 0, 1], [-1, 0, 1], [1, 0, -1], [-1, 0, -1], [0, 1, 1], [0, -1, 1], [0, 1, -1], [0, -1, -1]] as const;

/** Tiling gradient (Perlin) noise, about −1 … 1: `f` cells across the tile. */
function perlin(x: number, y: number, z: number, f: number): number {
  const px = x * f;
  const py = y * f;
  const pz = z * f;
  const ix = Math.floor(px);
  const iy = Math.floor(py);
  const iz = Math.floor(pz);
  const tx = px - ix;
  const ty = py - iy;
  const tz = pz - iz;
  const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
  const ux = fade(tx);
  const uy = fade(ty);
  const uz = fade(tz);
  let out = 0;
  for (let c = 0; c < 8; c++) {
    const ox = c & 1;
    const oy = (c >> 1) & 1;
    const oz = (c >> 2) & 1;
    const g = GRAD[Math.floor(hash3(mod(ix + ox, f), mod(iy + oy, f), mod(iz + oz, f), 7) * 12)]!;
    const dot = g[0] * (tx - ox) + g[1] * (ty - oy) + g[2] * (tz - oz);
    out += dot * (ox ? ux : 1 - ux) * (oy ? uy : 1 - uy) * (oz ? uz : 1 - uz);
  }
  return out;
}

/**
 * The clouds' noise, a tile NOISE_N voxels a side (RGBA, 0 … 255), `rowsPerStep` rows at each step of the generator
 * (64³ takes about a second on the CPU, so a step a frame keeps each frame's share to a few milliseconds):
 * R Perlin–Worley (the clouds' billowing shape), G, B and A Worley noise summed over three octaves from 4, 8 and 16
 * cells across (the shape's low frequencies and the edges' detail).
 */
export function* cloudNoise(n = NOISE_N, rowsPerStep = 16): Generator<number, Uint8Array> {
  const out = new Uint8Array(n * n * n * 4);
  const wfbm = (x: number, y: number, z: number, f: number, k: number) => worley(x, y, z, f, k) * 0.625 + worley(x, y, z, f * 2, k + 3) * 0.25 + worley(x, y, z, f * 4, k + 6) * 0.125;
  for (let iz = 0; iz < n; iz++) {
    for (let iy = 0; iy < n; iy++) {
      for (let ix = 0; ix < n; ix++) {
        const x = (ix + 0.5) / n;
        const y = (iy + 0.5) / n;
        const z = (iz + 0.5) / n;
        const p = Math.min(1, Math.max(0, 0.5 + 0.7 * (perlin(x, y, z, 4) * 0.6 + perlin(x, y, z, 8) * 0.3 + perlin(x, y, z, 16) * 0.1)));
        const w4 = wfbm(x, y, z, 4, 11);
        // Perlin–Worley: the Perlin noise lifted where the Worley cells are full (round, billowing lumps), spread over
        // the byte's range.
        const pw = w4 + p * (1 - w4);
        const o = ((iz * n + iy) * n + ix) * 4;
        out[o] = Math.round(255 * remap(pw, PW_LO, PW_HI, 0, 1));
        out[o + 1] = Math.round(255 * remap(w4, W_LO, W_HI, 0, 1));
        out[o + 2] = Math.round(255 * remap(wfbm(x, y, z, 8, 23), W_LO, W_HI, 0, 1));
        out[o + 3] = Math.round(255 * remap(wfbm(x, y, z, 16, 37), W_LO, W_HI, 0, 1));
      }
      if ((iy + 1) % rowsPerStep === 0 || iy === n - 1) yield iz;
    }
  }
  return out;
}

function remap(x: number, a: number, b: number, c: number, d: number): number {
  return Math.min(Math.max(c, d), Math.max(Math.min(c, d), c + ((x - a) / (b - a)) * (d - c)));
}

/**
 * Distance along a ray (m) from a camera `h0` m up to the height `H` m above the sea, the ray climbing with sine of
 * elevation `mu`, the earth's curve included to second order (the height along the ray h0 + mu t + t²(1 − mu²)/2R,
 * as the shader has it).
 */
export function shellDistance(h0: number, mu: number, H: number): number {
  const k = (1 - mu * mu) / (2 * R_EARTH);
  const dh = H - h0;
  return (2 * dh) / (mu + Math.sqrt(mu * mu + 4 * k * dh));
}

const marchVertex = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = position.xy * 0.5 + 0.5;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

const marchFragment = /* glsl */ `
precision highp float;
precision highp sampler3D;
uniform sampler3D uNoise;
uniform sampler2D uHistory;
uniform float uHistoryWeight;
uniform mat4 uInvProj;
uniform mat3 uCamRot;
uniform mat4 uPrevRotVP;   // last frame's projection × rotation (directions to its screen)
uniform float uCamH;       // the camera's height above the sea (m)
uniform vec2 uCamXZ;
uniform vec2 uWind;        // how far the air aloft has carried the clouds (m)
uniform float uBase;       // the layer's base and depth (m)
uniform float uThick;
uniform float uCover;      // 0 clear … 1 overcast
uniform float uLow;        // 0 cumulus … 1 a stratus deck
uniform float uSigma;      // extinction at full density (1/m)
uniform vec3 uSunDir;
uniform vec3 uSunLight;    // the sun at the layer (radiance units of the sky, gain included)
uniform vec3 uAmbTop;      // the sky's light above the clouds and below them
uniform vec3 uAmbBottom;
uniform float uHazeExt;    // the haze's extinction at the sea (1/m) and its scale height (m)
uniform float uHazeH;
uniform float uFrame;
uniform int uSteps;
varying vec2 vUv;

const float R_EARTH = ${R_EARTH.toFixed(1)};

float remap(float x, float a, float b, float c, float d) { return c + (x - a) / max(b - a, 1e-4) * (d - c); }
float hg(float c, float g) {
  float g2 = g * g;
  return (1.0 - g2) / (12.566 * pow(max(1.0 + g2 - 2.0 * g * c, 1e-4), 1.5));
}
float heightShape(float hf) {
  float cumulus = smoothstep(0.0, 0.1, hf) * (1.0 - smoothstep(0.3, 1.0, hf));
  float stratus = smoothstep(0.0, 0.12, hf) * (1.0 - smoothstep(0.3, 0.75, hf));
  return mix(cumulus, stratus, uLow);
}
// Density 0 … 1 at a point (x, height, z in metres); the detail erodes the edges.
float density(vec3 p, bool detail) {
  float hf = (p.y - uBase) / uThick;
  if (hf <= 0.0 || hf >= 1.0) return 0.0;
  vec3 q = vec3(p.x + uWind.x, p.y, p.z + uWind.y);
  // Where the clouds gather (a pattern some 40 km across) and how much of the sky they cover there.
  float gather = texture(uNoise, vec3(q.xz / 40000.0, 0.27)).g;
  float cov = clamp(uCover * mix(0.75, 1.25, gather) + 0.1 * (uCover - 0.5), 0.0, 1.0);
  vec4 n = texture(uNoise, q.xzy / vec3(5200.0, 5200.0, 2600.0));
  float lowF = n.g * 0.625 + n.b * 0.25 + n.a * 0.125;
  float base = remap(n.r, lowF - 1.0, 1.0, 0.0, 1.0);
  float shape = clamp(remap(base * heightShape(hf), 1.0 - cov, 1.0, 0.0, 1.0), 0.0, 1.0) * mix(0.6, 1.0, cov);
  // An overcast closes into a deck.
  shape = max(shape, smoothstep(0.82, 1.0, uCover) * heightShape(hf) * (0.45 + 0.4 * n.r));
  if (!detail || shape <= 0.0) return shape;
  vec4 d = texture(uNoise, q.xzy / 900.0 + vec3(0.0, 0.0, 0.13));
  float df = d.g * 0.5 + d.b * 0.3 + d.a * 0.2;
  // Wisps at the base, billows above.
  float erode = mix(1.0 - df, df, clamp(hf * 5.0, 0.0, 1.0));
  return clamp(remap(shape, erode * 0.4, 1.0, 0.0, 1.0), 0.0, 1.0);
}
float heightAt(float t, float mu) { return uCamH + mu * t + t * t * (1.0 - mu * mu) / (2.0 * R_EARTH); }
float shell(float mu, float H) {
  float k = (1.0 - mu * mu) / (2.0 * R_EARTH);
  float dh = H - uCamH;
  return 2.0 * dh / (mu + sqrt(max(mu * mu + 4.0 * k * dh, 0.0)));
}

void main() {
  vec4 view = uInvProj * vec4(vUv * 2.0 - 1.0, 1.0, 1.0);
  vec3 dir = normalize(uCamRot * (view.xyz / view.w));
  vec4 result = vec4(0.0, 0.0, 0.0, 1.0);
  float mu = dir.y;
  if (mu > -0.02 && uCover > 0.01) {
    float t0 = shell(mu, uBase);
    float t1 = min(shell(mu, uBase + uThick), t0 + 30000.0);
    if (t0 < 90000.0) {
      int n = uSteps;
      float dt = (t1 - t0) / float(n);
      // A fresh offset each frame (interleaved gradient noise, golden-ratio steps), blended with the frames before.
      float jitter = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))) + uFrame * 0.618034);
      float cosT = dot(dir, uSunDir);
      float sunUp = smoothstep(-0.12, 0.0, uSunDir.y);
      vec3 scat = vec3(0.0);
      float T = 1.0;
      float tHit = -1.0;
      for (int i = 0; i < 64; i++) {
        if (i >= n || T < 0.01) break;
        float t = t0 + (float(i) + jitter) * dt;
        vec3 p = vec3(uCamXZ.x + dir.x * t, heightAt(t, mu), uCamXZ.y + dir.z * t);
        float dens = density(p, true);
        if (dens > 0.003) {
          if (tHit < 0.0) tHit = t;
          // Towards the sun: five steps out to a kilometre and a half.
          float od = 0.0;
          if (sunUp > 0.0) {
            float s0 = 0.0;
            for (int j = 0; j < 5; j++) {
              float s1 = 60.0 * float((j + 1) * (j + 1));
              od += density(p + uSunDir * (0.5 * (s0 + s1)), false) * (s1 - s0);
              s0 = s1;
            }
            od *= uSigma;
          }
          // Light scattered many times: octaves of weaker extinction and a flatter phase (Wrenninge 2013).
          float sun = 0.0;
          float a = 1.0;
          float b = 1.0;
          float c = 1.0;
          for (int k = 0; k < 3; k++) {
            sun += b * exp(-od * a) * mix(hg(cosT, 0.8 * c), hg(cosT, -0.3 * c), 0.25);
            a *= 0.25; b *= 0.5; c *= 0.5;
          }
          float hf = clamp((p.y - uBase) / uThick, 0.0, 1.0);
          vec3 amb = mix(uAmbBottom, uAmbTop, hf) * (0.4 + 0.6 * hf);
          float sig = dens * uSigma;
          vec3 S = sig * (uSunLight * sun * sunUp + amb);
          float tr = exp(-sig * dt);
          scat += T * (S - S * tr) / sig;
          T *= tr;
        }
      }
      if (tHit > 0.0) {
        // The haze between: through an atmosphere thinning with height (exact for an exponential layer).
        float path = abs(mu) > 1e-3 ? uHazeH / mu * (1.0 - exp(-mu * tHit / uHazeH)) : tHit;
        float fade = exp(-uHazeExt * max(path, 0.0) - 1.0e-5 * tHit);
        result = vec4(scat * fade, 1.0 - (1.0 - T) * fade);
      }
    }
  }
  // Blend with the frames before where this ray was on the last frame's screen (the clouds are far: rotation only).
  vec4 prev = uPrevRotVP * vec4(dir, 0.0);
  vec2 puv = prev.xy / max(prev.w, 1e-5) * 0.5 + 0.5;
  float w = prev.w > 0.0 && puv.x > 0.0 && puv.x < 1.0 && puv.y > 0.0 && puv.y < 1.0 ? uHistoryWeight : 0.0;
  gl_FragColor = mix(result, texture2D(uHistory, puv), w);
}
`;

const compositeVertex = /* glsl */ `
varying vec3 vDir;
void main() {
  vec4 view = inverse(projectionMatrix) * vec4(position.xy, 1.0, 1.0);
  vDir = (inverse(viewMatrix) * vec4(view.xyz / view.w, 0.0)).xyz;
  // At the far plane: drawn only where nothing nearer was.
  gl_Position = vec4(position.xy, 1.0, 1.0);
}
`;

const compositeFragment = /* glsl */ `
uniform sampler2D uClouds;
uniform vec2 uScreen;
uniform vec4 uFlash;
varying vec3 vDir;
void main() {
  vec4 c = texture2D(uClouds, gl_FragCoord.xy / uScreen);
  float a = 1.0 - c.a;
  if (a < 0.003) discard;
  vec3 col = c.rgb / a;
  // Lightning lights the cloud from within, most round the strike (lightning.ts).
  if (uFlash.w > 0.0) {
    float near = pow(max(dot(normalize(vDir), uFlash.xyz), 0.0), 8.0);
    col += vec3(0.78, 0.82, 1.0) * uFlash.w * (0.25 + 2.0 * near);
  }
  gl_FragColor = vec4(col, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

export interface CloudLight {
  /** Cover (0 … 1) and how much of it is a low stratus deck (0 … 1); a storm's deeper cloud (0 … 1). */
  cover: number;
  low: number;
  storm: number;
  /** Unit vector to the sun (three.js frame). */
  sunDir: THREE.Vector3;
  /** The sun's light at the layer and the sky's above it (relative to the sun's above the atmosphere: physicalSky.ts). */
  sunTransmittance: ArrayLike<number>;
  skyIrradiance: ArrayLike<number>;
  /** The sky's gain (physicalSky.ts), so the clouds and the sky agree. */
  gain: number;
  /** The haze's extinction at the sea (1/km) and visibility. */
  hazePerKm: number;
  /** Light from the towns below at night (0 … 1). */
  night: number;
}

/** The noise once made (kept for the visit: turning the clouds off and on again does not make it again). */
let noiseMade: Uint8Array | null = null;

/** The clouds marched as volumes, and the pass that lays them over the sky. */
export class VolumetricClouds {
  /** The pass laying the clouds over the sky: add it to the scene. */
  readonly composite: THREE.Mesh;
  private readonly march: THREE.ShaderMaterial;
  private readonly compositeMat: THREE.ShaderMaterial;
  private readonly quad: THREE.Mesh;
  private readonly quadScene = new THREE.Scene();
  private readonly quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private targets: [THREE.WebGLRenderTarget, THREE.WebGLRenderTarget];
  private current = 0;
  private readonly noise: THREE.Data3DTexture;
  private building: Generator<number, Uint8Array> | null;
  private frame = 0;
  private readonly prevRotVP = new THREE.Matrix4();
  private readonly lastCam = new THREE.Vector3(NaN, NaN, NaN);
  private readonly wind = new THREE.Vector2(Math.random() * 40000, Math.random() * 40000);
  private readonly size = new THREE.Vector2();
  private resetHistory = true;

  constructor(steps = 40) {
    const n = NOISE_N;
    this.noise = new THREE.Data3DTexture(new Uint8Array(n * n * n * 4), n, n, n);
    this.noise.format = THREE.RGBAFormat;
    this.noise.minFilter = THREE.LinearFilter;
    this.noise.magFilter = THREE.LinearFilter;
    this.noise.wrapS = this.noise.wrapT = this.noise.wrapR = THREE.RepeatWrapping;
    if (noiseMade) {
      (this.noise.image as { data: Uint8Array }).data = noiseMade;
      this.noise.needsUpdate = true;
      this.building = null;
    } else this.building = cloudNoise(n);
    const target = () =>
      new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    this.targets = [target(), target()];
    this.march = new THREE.ShaderMaterial({
      vertexShader: marchVertex,
      fragmentShader: marchFragment,
      uniforms: {
        uNoise: { value: this.noise },
        uHistory: { value: this.targets[1].texture },
        uHistoryWeight: { value: 0 },
        uInvProj: { value: new THREE.Matrix4() },
        uCamRot: { value: new THREE.Matrix3() },
        uPrevRotVP: { value: this.prevRotVP },
        uCamH: { value: 2 },
        uCamXZ: { value: new THREE.Vector2() },
        uWind: { value: this.wind },
        uBase: { value: 1200 },
        uThick: { value: 1400 },
        uCover: { value: 0.3 },
        uLow: { value: 0 },
        uSigma: { value: 0.035 },
        uSunDir: { value: new THREE.Vector3(0, 1, 0) },
        uSunLight: { value: new THREE.Vector3(1, 1, 1) },
        uAmbTop: { value: new THREE.Vector3(0.3, 0.35, 0.45) },
        uAmbBottom: { value: new THREE.Vector3(0.1, 0.1, 0.1) },
        uHazeExt: { value: 1e-4 },
        uHazeH: { value: 1200 },
        uFrame: { value: 0 },
        uSteps: { value: steps },
      },
      depthTest: false,
      depthWrite: false,
    });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.march);
    this.quad.frustumCulled = false;
    this.quadScene.add(this.quad);
    this.compositeMat = new THREE.ShaderMaterial({
      vertexShader: compositeVertex,
      fragmentShader: compositeFragment,
      uniforms: { uClouds: { value: this.targets[0].texture }, uScreen: { value: new THREE.Vector2(1, 1) }, uFlash: { value: new THREE.Vector4(0, 1, 0, 0) } },
      transparent: true,
      depthWrite: false,
      depthTest: true,
      depthFunc: THREE.LessEqualDepth,
    });
    this.composite = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.compositeMat);
    this.composite.frustumCulled = false;
    // First among the transparent: over the sky, under the spray, the rain and the labels.
    this.composite.renderOrder = -1;
    this.composite.name = 'volumetric-clouds';
    this.composite.visible = false;
  }

  /** Whether the noise is made (the clouds show from then). */
  get ready(): boolean {
    return this.building === null;
  }

  set steps(n: number) {
    this.march.uniforms.uSteps!.value = Math.max(8, Math.min(64, Math.round(n)));
  }

  /** The weather and light the clouds take. */
  set(o: CloudLight): void {
    const u = this.march.uniforms;
    u.uCover!.value = o.cover;
    u.uLow!.value = o.low;
    // Cumulus from about 1.2 km, 1.4 km deep; a stratus deck lower and thinner; a storm's cloud towering (E).
    u.uBase!.value = 1250 - 650 * o.low;
    u.uThick!.value = (1400 - 700 * o.low) * (1 + 1.6 * o.storm);
    (u.uSunDir!.value as THREE.Vector3).copy(o.sunDir);
    const T = o.sunTransmittance;
    const I = o.skyIrradiance;
    (u.uSunLight!.value as THREE.Vector3).set(T[0]!, T[1]!, T[2]!).multiplyScalar(o.gain);
    // The sky above: its irradiance spread over the hemisphere (E = π L); below, the sea's and the land's few per cent
    // and the towns' lights at night (E).
    const top = new THREE.Vector3(I[0]!, I[1]!, I[2]!).multiplyScalar(o.gain / Math.PI);
    const up = Math.max(0, o.sunDir.y);
    (u.uAmbTop!.value as THREE.Vector3).copy(top);
    (u.uAmbBottom!.value as THREE.Vector3)
      .set(T[0]! * up + I[0]!, T[1]! * up + I[1]!, T[2]! * up + I[2]!)
      .multiplyScalar((0.08 * o.gain) / Math.PI)
      .add(new THREE.Vector3(0.012, 0.009, 0.006).multiplyScalar(o.night));
    u.uHazeExt!.value = o.hazePerKm / 1000;
  }

  /** A lightning flash: its direction (unit) and level (0 … 1). */
  setFlash(dir: THREE.Vector3, level: number): void {
    (this.compositeMat.uniforms.uFlash!.value as THREE.Vector4).set(dir.x, dir.y, dir.z, level);
  }

  /**
   * March the clouds for this frame (before the scene is drawn): the noise made a few slices a frame until done; the
   * clouds carried by the wind aloft (three.js x, z, m/s; about twice the surface wind, E).
   */
  update(renderer: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera, dt: number, windToX: number, windToZ: number, cover: number): void {
    if (this.building) {
      const r = this.building.next();
      if (r.done) {
        (this.noise.image as { data: Uint8Array }).data = r.value;
        this.noise.needsUpdate = true;
        this.building = null;
        noiseMade = r.value;
      }
      this.composite.visible = false;
      return;
    }
    this.composite.visible = cover > 0.01;
    if (!this.composite.visible) {
      this.resetHistory = true;
      return;
    }
    this.wind.x += windToX * 2 * dt;
    this.wind.y += windToZ * 2 * dt;
    const buf = renderer.getDrawingBufferSize(this.size);
    const w = Math.max(1, Math.ceil(buf.x / 2));
    const h = Math.max(1, Math.ceil(buf.y / 2));
    if (this.targets[0].width !== w || this.targets[0].height !== h) {
      this.targets.forEach((t) => t.setSize(w, h));
      this.resetHistory = true;
    }
    // A jump of the camera (a cut, a restart) starts the blend afresh.
    if (!(this.lastCam.distanceToSquared(camera.position) < 60 * 60)) this.resetHistory = true;
    this.lastCam.copy(camera.position);
    const u = this.march.uniforms;
    camera.updateMatrixWorld();
    (u.uInvProj!.value as THREE.Matrix4).copy(camera.projectionMatrixInverse);
    (u.uCamRot!.value as THREE.Matrix3).setFromMatrix4(camera.matrixWorld);
    u.uCamH!.value = Math.max(0.5, camera.position.y);
    (u.uCamXZ!.value as THREE.Vector2).set(camera.position.x, camera.position.z);
    u.uFrame!.value = this.frame++ % 1024;
    const read = this.targets[this.current]!;
    const write = this.targets[1 - this.current]!;
    u.uHistory!.value = read.texture;
    u.uHistoryWeight!.value = this.resetHistory ? 0 : 0.85;
    const prevTarget = renderer.getRenderTarget();
    renderer.setRenderTarget(write);
    renderer.render(this.quadScene, this.quadCam);
    renderer.setRenderTarget(prevTarget);
    this.current = 1 - this.current;
    this.compositeMat.uniforms.uClouds!.value = write.texture;
    (this.compositeMat.uniforms.uScreen!.value as THREE.Vector2).set(buf.x, buf.y);
    // This frame's rotation and projection, for the next frame's blend.
    const rot = new THREE.Matrix4().extractRotation(camera.matrixWorld).invert();
    this.prevRotVP.multiplyMatrices(camera.projectionMatrix, rot);
    this.resetHistory = false;
  }

  dispose(): void {
    this.targets.forEach((t) => t.dispose());
    this.noise.dispose();
    this.march.dispose();
    this.compositeMat.dispose();
    this.quad.geometry.dispose();
    this.composite.geometry.dispose();
  }
}
