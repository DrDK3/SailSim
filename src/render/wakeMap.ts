import * as THREE from 'three';
import type { WakeTrail } from './boatWater';

/**
 * The wake map: what the boats leave on the water, held in a square of the sea round the camera (owner, 29 Dec 2026:
 * wake persistence, wake interaction, ferry wakes, boat-generated disturbance). Every vessel's trail (the user's boat,
 * the fleet, the ferries and the motor boats) is drawn into it from above each frame:
 *
 * - **Foam and slick** persist (the R and G channels of a pair of textures drawn in turn): each frame the old map is
 *   carried with the stream (whole texels at a time, so it never blurs), faded (foam over some fifteen seconds, the
 *   smoothed slick over a minute or two, E), and every trail drawn over it, keeping the larger of the two. So a
 *   ferry's track across the harbour lingers as a pale lane that drifts on the tide after the ferry has gone, and the
 *   fleet's tracks cross and mingle.
 * - **Wake waves** are drawn afresh each frame (a third texture): each trail's Kelvin pattern (transverse waves
 *   g·t/U behind her, divergent waves along the arms), its height set by her size and speed, added to every other
 *   trail's, so crossing wakes add up where they meet.
 *
 * The water shader reads all three (Water.setWakeMap): foam whitens it, the slick calms its ripples, and the wake
 * waves lift the surface and tilt its normals. The boats feel the same wake waves when they feel the waves
 * (src/sim/env/wakes.ts). Off on the Low preset (the trails are drawn as ribbons instead).
 */
export interface WakeMapSize {
  texels: number;
  metres: number;
}

/** How long the foam and the slick last once their trail has gone (s, e-folding; E, for the eye). */
const FOAM_LIFE_S = 15;
const SLICK_LIFE_S = 90;

const QUAD_VERTEX = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

const DECAY_FRAGMENT = /* glsl */ `
uniform sampler2D uPrev;
uniform vec2 uShift;   // where this texel was last frame (uv offset, whole texels)
uniform vec2 uDecay;   // foam, slick: kept per frame
varying vec2 vUv;
void main() {
  vec2 uv = vUv + uShift;
  float inside = step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0);
  vec4 p = texture2D(uPrev, uv);
  gl_FragColor = vec4(p.r * uDecay.x, p.g * uDecay.y, 0.0, 1.0) * inside;
}
`;

const STAMP_VERTEX = /* glsl */ `
attribute float aAge;
attribute float aLat;
attribute float aSpeed;
attribute float aStir;
attribute float aHalf;
varying float vAge;
varying float vLat;
varying float vSpeed;
varying float vStir;
varying float vHalf;
varying vec2 vXZ;
void main() {
  vXZ = position.xz;
  vAge = aAge; vLat = aLat; vSpeed = aSpeed; vStir = aStir; vHalf = aHalf;
  gl_Position = projectionMatrix * viewMatrix * vec4(position.x, 0.0, position.z, 1.0);
}
`;

const STAMP_COMMON = /* glsl */ `
uniform float uBeam;      // her half-beam over a Squib's
uniform float uFoamGain;  // how white her wake is
uniform float uAmp;       // her wake waves' height at full speed (m)
uniform float uFull;      // the speed of her full wake (m/s)
uniform float uTexel;     // the map's texel (m)
varying float vAge;
varying float vLat;
varying float vSpeed;
varying float vStir;
varying float vHalf;
varying vec2 vXZ;
float stHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float stNoise(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(stHash(i), stHash(i + vec2(1.0, 0.0)), u.x), mix(stHash(i + vec2(0.0, 1.0)), stHash(i + vec2(1.0, 1.0)), u.x), u.y);
}
`;

// Foam (R) and slick (G), as the ribbon draws them (boatWater.ts trailFragment), kept by the larger of old and new.
const FOAM_FRAGMENT = /* glsl */ `
${STAMP_COMMON}
void main() {
  float speedF = smoothstep(0.2 * uFull, uFull, vSpeed);
  float lat = abs(vLat);
  float e = lat / max(vHalf, 1e-3);
  float coreW = 0.55 * uBeam + 0.09 * vAge;
  float core = (1.0 - smoothstep(0.35 * coreW, coreW, lat)) * exp(-vAge / (5.0 + 3.0 * speedF)) * speedF * (0.8 + 0.4 * vStir);
  float slickW = 0.9 * uBeam + 0.12 * vAge;
  float slick = (1.0 - smoothstep(0.6 * slickW, slickW, lat)) * exp(-vAge / 14.0) * speedF;
  float arms = smoothstep(0.8, 0.95, e) * (1.0 - smoothstep(0.95, 1.0, e)) * exp(-vAge / 6.0) * speedF;
  arms *= smoothstep(0.35, 0.8, stNoise(vec2(vAge * 3.2, e * 3.0) + vXZ * 0.35));
  float fadeIn = smoothstep(0.0, 0.25, vAge);
  float foam = clamp((core * 0.9 + arms * 0.3) * uFoamGain, 0.0, 1.0) * fadeIn;
  gl_FragColor = vec4(foam, clamp(slick + core, 0.0, 1.0) * fadeIn, 0.0, 1.0);
}
`;

// Wake waves (R, metres): added to every other trail's. The physics feels the same waves (src/sim/env/wakes.ts
// wakeWaves: keep the two in step), less those this map cannot hold.
const HEIGHT_FRAGMENT = /* glsl */ `
${STAMP_COMMON}
void main() {
  float U = max(vSpeed, 0.05);
  // Transverse waves are 2πU²/g long; those the map cannot hold (under four texels) are left out.
  float lambda = 6.2831853 * U * U / 9.80665;
  float A = uAmp * smoothstep(0.3 * uFull, uFull, U) * smoothstep(2.0 * uTexel, 4.0 * uTexel, lambda);
  // Spreading astern (the transverse waves as the distance's inverse square root, the divergent as its inverse cube
  // root), losing a little to the water, gone in a minute (E).
  A *= exp(-vAge / 40.0) * (1.0 - smoothstep(42.0, 60.0, vAge)) * smoothstep(0.0, 0.3, vAge);
  float spread = 1.0 + vAge * U / (6.0 * uBeam);
  float e = abs(vLat) / max(vHalf, 1e-3);
  float ph = 9.80665 * vAge / U;
  float trans = 0.6 * cos(ph) * (1.0 - smoothstep(0.45, 0.9, e)) / sqrt(spread);
  // The divergent waves run forward and outward from her track (their crests' phase grows outward).
  float div = cos(ph * 1.35 - e * 10.0) * smoothstep(0.6, 0.92, e) * (1.0 - smoothstep(0.96, 1.0, e)) / pow(spread, 1.0 / 3.0);
  gl_FragColor = vec4(A * (trans + div), 0.0, 0.0, 1.0);
}
`;

interface Stamped {
  trail: WakeTrail;
  foam: THREE.Mesh;
  height: THREE.Mesh;
}

export class WakeMap {
  private targets: [THREE.WebGLRenderTarget, THREE.WebGLRenderTarget];
  private heightTarget: THREE.WebGLRenderTarget;
  private cur = 0;
  private readonly decayMaterial: THREE.ShaderMaterial;
  private readonly quadScene = new THREE.Scene();
  private readonly quadCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly foamScene = new THREE.Scene();
  private readonly heightScene = new THREE.Scene();
  private readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 400);
  private readonly stamped = new Map<WakeTrail, Stamped>();
  /** The map's corner (world x, z of its least x and z), in whole texels; NaN before the first frame. */
  private ox = NaN;
  private oz = NaN;
  /** The stream's carry not yet applied (texels). */
  private carryX = 0;
  private carryZ = 0;
  private size: WakeMapSize;
  /** Read by the water shader: the persistent map, the wake waves and (x0, z0, metres, texel). */
  readonly uniforms = {
    uWake: { value: null as THREE.Texture | null },
    uWakeH: { value: null as THREE.Texture | null },
    uWakeBox: { value: new THREE.Vector4(0, 0, 1, 1) },
  };

  constructor(private readonly renderer: THREE.WebGLRenderer, size: WakeMapSize) {
    this.size = size;
    [this.targets, this.heightTarget] = this.makeTargets();
    this.decayMaterial = new THREE.ShaderMaterial({
      vertexShader: QUAD_VERTEX,
      fragmentShader: DECAY_FRAGMENT,
      uniforms: { uPrev: { value: null }, uShift: { value: new THREE.Vector2() }, uDecay: { value: new THREE.Vector2(1, 1) } },
      depthTest: false,
      depthWrite: false,
    });
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.decayMaterial);
    quad.frustumCulled = false;
    this.quadScene.add(quad);
    // Looking straight down; the picture's up is north (−z), so v grows northwards.
    this.camera.up.set(0, 0, -1);
    this.camera.position.set(0, 200, 0);
    this.camera.lookAt(0, 0, 0);
  }

  /** Whether the device can draw into half-float textures (WebGL2 with the colour-buffer extension). */
  static supported(renderer: THREE.WebGLRenderer): boolean {
    return renderer.capabilities.isWebGL2 && (renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float'));
  }

  private makeTargets(): [[THREE.WebGLRenderTarget, THREE.WebGLRenderTarget], THREE.WebGLRenderTarget] {
    const opts = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, stencilBuffer: false, generateMipmaps: false };
    const n = this.size.texels;
    return [[new THREE.WebGLRenderTarget(n, n, opts), new THREE.WebGLRenderTarget(n, n, opts)], new THREE.WebGLRenderTarget(n, n, opts)];
  }

  /** A different size (a preset change): the map starts again. */
  resize(size: WakeMapSize): void {
    if (size.texels === this.size.texels && size.metres === this.size.metres) return;
    for (const t of [...this.targets, this.heightTarget]) t.dispose();
    this.size = size;
    [this.targets, this.heightTarget] = this.makeTargets();
    this.ox = this.oz = NaN;
    for (const s of this.stamped.values()) for (const m of [s.foam, s.height]) (m.material as THREE.ShaderMaterial).uniforms.uTexel!.value = size.metres / size.texels;
  }

  /** Draw this trail into the map (until `remove`). */
  add(trail: WakeTrail): void {
    if (this.stamped.has(trail)) return;
    const h = trail.hull;
    const uniforms = () => ({
      uBeam: { value: h.halfBeam / 0.7 },
      uFoamGain: { value: h.foam },
      uAmp: { value: h.waveHeight },
      uFull: { value: h.fullSpeed },
      uTexel: { value: this.size.metres / this.size.texels },
    });
    const foam = new THREE.Mesh(trail.geo, new THREE.ShaderMaterial({
      vertexShader: STAMP_VERTEX, fragmentShader: FOAM_FRAGMENT, uniforms: uniforms(), depthTest: false, depthWrite: false, side: THREE.DoubleSide,
      blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    }));
    const height = new THREE.Mesh(trail.geo, new THREE.ShaderMaterial({
      vertexShader: STAMP_VERTEX, fragmentShader: HEIGHT_FRAGMENT, uniforms: uniforms(), depthTest: false, depthWrite: false, side: THREE.DoubleSide,
      blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    }));
    for (const m of [foam, height]) m.frustumCulled = false;
    this.foamScene.add(foam);
    this.heightScene.add(height);
    this.stamped.set(trail, { trail, foam, height });
  }

  remove(trail: WakeTrail): void {
    const s = this.stamped.get(trail);
    if (!s) return;
    this.foamScene.remove(s.foam);
    this.heightScene.remove(s.height);
    for (const m of [s.foam, s.height]) (m.material as THREE.Material).dispose();
    this.stamped.delete(trail);
  }

  /** Whether this trail is drawn into the map. */
  has(trail: WakeTrail): boolean {
    return this.stamped.has(trail);
  }

  /** The side of the square of sea the map holds (m). */
  get metres(): number {
    return this.size.metres;
  }

  get trails(): number {
    return this.stamped.size;
  }

  /**
   * One frame: the map follows the camera (x, z), the old one carried by the stream (Three.js x, z velocity, m/s) and
   * faded over `dt` seconds, then every trail drawn over it.
   */
  update(camX: number, camZ: number, dt: number, stream: { x: number; z: number }): void {
    const { texels, metres } = this.size;
    const texel = metres / texels;
    const ox = Math.round(camX / texel) * texel - metres / 2;
    const oz = Math.round(camZ / texel) * texel - metres / 2;
    const fresh = Number.isNaN(this.ox) || Math.abs(ox - this.ox) > metres || Math.abs(oz - this.oz) > metres;
    // The stream's carry, in whole texels (the rest waits for later frames).
    this.carryX += (stream.x * dt) / texel;
    this.carryZ += (stream.z * dt) / texel;
    const cx = Math.trunc(this.carryX);
    const cz = Math.trunc(this.carryZ);
    this.carryX -= cx;
    this.carryZ -= cz;
    // Texel (u, v) now shows world (ox + u·m, oz + m − v·m); last frame that water was at (x − carry) in the old map.
    const dxT = fresh ? 0 : Math.round((ox - this.ox) / texel) - cx;
    const dzT = fresh ? 0 : Math.round((oz - this.oz) / texel) - cz;
    this.ox = ox;
    this.oz = oz;
    const r = this.renderer;
    const prevTarget = r.getRenderTarget();
    const prevAutoClear = r.autoClear;
    const prevClear = r.getClearColor(new THREE.Color());
    const prevAlpha = r.getClearAlpha();
    r.autoClear = false;
    r.setClearColor(0x000000, 0);
    const src = this.targets[this.cur]!;
    const dst = this.targets[1 - this.cur]!;
    r.setRenderTarget(dst);
    if (fresh) {
      r.clear(true, false, false);
    } else {
      const u = this.decayMaterial.uniforms;
      u.uPrev!.value = src.texture;
      (u.uShift!.value as THREE.Vector2).set(dxT / texels, -dzT / texels);
      (u.uDecay!.value as THREE.Vector2).set(Math.exp(-dt / FOAM_LIFE_S), Math.exp(-dt / SLICK_LIFE_S));
      r.render(this.quadScene, this.quadCamera);
    }
    // From above, over the map.
    const cam = this.camera;
    cam.left = -metres / 2;
    cam.right = metres / 2;
    cam.top = metres / 2;
    cam.bottom = -metres / 2;
    cam.position.set(ox + metres / 2, 200, oz + metres / 2);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    r.render(this.foamScene, cam);
    r.setRenderTarget(this.heightTarget);
    r.clear(true, false, false);
    r.render(this.heightScene, cam);
    r.setRenderTarget(prevTarget);
    r.setClearColor(prevClear, prevAlpha);
    r.autoClear = prevAutoClear;
    this.cur = 1 - this.cur;
    this.uniforms.uWake.value = dst.texture;
    this.uniforms.uWakeH.value = this.heightTarget.texture;
    this.uniforms.uWakeBox.value.set(ox, oz, metres, texel);
  }

  dispose(): void {
    for (const t of [...this.targets, this.heightTarget]) t.dispose();
    for (const t of [...this.stamped.keys()]) this.remove(t);
    this.decayMaterial.dispose();
  }
}
