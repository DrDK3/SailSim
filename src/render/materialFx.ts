import * as THREE from 'three';

/**
 * Small shader additions to three.js's lit materials. Each keeps any hook the material already has and gives
 * the program its own cache key (sunlight.ts chains its shadow cascades onto these in the same way).
 */

type Hook = THREE.Material['onBeforeCompile'];

function chain(m: THREE.Material, key: string, add: Hook): void {
  const base = m.onBeforeCompile;
  const baseKey = m.customProgramCacheKey();
  m.onBeforeCompile = function (this: THREE.Material, shader, renderer) {
    base.call(this, shader, renderer);
    add.call(this, shader, renderer);
  };
  m.customProgramCacheKey = () => `${baseKey}|${key}`;
  m.needsUpdate = true;
}

/**
 * The sun's light for translucent cloth, set once a frame by the scene: its direction in view space and its
 * colour × intensity, already zero when the hills hide the sun from the boat. (The shadow map cannot be used:
 * a thin sail shadows its own far face, so light passing through would always read as shadowed.)
 */
export const SUN_THROUGH = { uSunDirView: { value: new THREE.Vector3(0, 1, 0) }, uSunLight: { value: new THREE.Color(0, 0, 0) } };

/**
 * Light through a thin, pale fabric: sunlight striking one face of a sail also shows on the other, as the glow
 * of a sail seen against the sun, darker where the cloth is doubled (seams and patches, from its map). `amount`
 * is the share of the light that passes (Dacron sailcloth: a quarter to a third, E).
 */
export function addTranslucency(m: THREE.MeshStandardMaterial, amount: number): void {
  const u = { uTranslucency: { value: amount } };
  chain(m, `translucent`, (shader) => {
    shader.uniforms.uTranslucency = u.uTranslucency;
    shader.uniforms.uSunDirView = SUN_THROUGH.uSunDirView;
    shader.uniforms.uSunLight = SUN_THROUGH.uSunLight;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uTranslucency;\nuniform vec3 uSunDirView;\nuniform vec3 uSunLight;')
      .replace(
        '#include <lights_fragment_end>',
        /* glsl */ `#include <lights_fragment_end>
// The sun on the far face shows through (the normal faces the viewer on either side of a double-sided sail).
reflectedLight.directDiffuse += uSunLight * saturate( - dot( normal, uSunDirView ) ) * uTranslucency * BRDF_Lambert( material.diffuseColor );`,
      );
  });
}

/**
 * A wet band at the waterline: the gelcoat just above the water (in the model's frame, y = 0 at the waterline)
 * darker and glossier, as spray and the bow wave keep it wet. `height` (m) is how far up it reaches.
 */
export function addWetBand(m: THREE.MeshStandardMaterial, height = 0.14): void {
  chain(m, `wet${height}`, (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vModelY;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvModelY = position.y;');
    // A hull has its own band: not the scene's wet line at the water's edge too (finish.ts).
    shader.fragmentShader = `#define NO_WETLINE\n${shader.fragmentShader}`
      .replace('#include <common>', '#include <common>\nvarying float vModelY;')
      .replace(
        '#include <roughnessmap_fragment>',
        /* glsl */ `#include <roughnessmap_fragment>
float wetBand = 1.0 - smoothstep(${(height * 0.4).toFixed(3)}, ${height.toFixed(3)}, vModelY);
diffuseColor.rgb *= 1.0 - 0.16 * wetBand;
roughnessFactor = mix(roughnessFactor, 0.08, wetBand);`,
      );
  });
}

/** The drawing buffer's height (px), set by the scene each frame: how large a pixel is at a given depth. */
export const VIEWPORT = { uViewportH: { value: 800 } };

/**
 * Thin wires and spars (the stays and shrouds, and the mast, spreaders and boom seen from afar) drawn at least
 * `minPx` pixels wide, their coverage cut in proportion so they look no heavier (the "phone-wire AA" technique
 * of the humus.name graphics demos; docs/SOURCES.md Q3). Finer than a pixel, a wire otherwise breaks into dashes that crawl as it moves, which
 * multisampling alone cannot fix. For a cylinder whose axis is its local y (rod() and the spars in squibModel.ts);
 * the coverage needs multisampling (alpha to coverage), which the main view has.
 */
export function addWireAA(m: THREE.MeshStandardMaterial, minPx = 1): void {
  m.alphaToCoverage = true;
  chain(m, `wireaa${minPx}`, (shader) => {
    shader.uniforms.uViewportH = VIEWPORT.uViewportH;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nuniform float uViewportH;\nvarying float vWireCover;').replace(
      '#include <begin_vertex>',
      /* glsl */ `#include <begin_vertex>
vWireCover = 1.0;
{
  float wireR = length(transformed.xz);
  if (wireR > 1e-5) {
    vec4 wireAxis = modelViewMatrix * vec4(0.0, transformed.y, 0.0, 1.0);
    // One pixel's size at this depth: 2 d / (P11 H) in perspective.
    float wirePx = 2.0 * max(-wireAxis.z, 0.0) / (projectionMatrix[1][1] * uViewportH);
    float wireWant = max(wireR, ${(minPx * 0.5).toFixed(3)} * wirePx);
    transformed.xz *= wireWant / wireR;
    vWireCover = wireR / wireWant;
  }
}`,
    );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vWireCover;')
      .replace('#include <alphamap_fragment>', '#include <alphamap_fragment>\ndiffuseColor.a *= vWireCover;');
  });
}

/**
 * Rain on every lit surface (graphics tranche 3): 0 dry … 1 soaked, set by the scene from the weather (it wets through
 * in a couple of minutes of rain and dries over half an hour after it).
 */
export const WET = { uWet: { value: 0 }, uWetSky: { value: new THREE.Color(0, 0, 0) } };

/**
 * Hooks that add nothing a simpler material would need (the wetness): the hook each wraps, so the lighting fallback
 * (sunlight.ts isPlain) still sees a plain material through them.
 */
export const NEUTRAL_HOOKS = new WeakMap<Hook, Hook>();
const wetMaterials = new WeakSet<THREE.Material>();

/**
 * Wetness on a lit material: water fills a porous surface's pores (darker, most for rough stone, wood and soil; E,
 * after Lagarde, "Water drop", 2013) and lies on it as a film (glossier, most on surfaces facing up); and, once it has
 * rained a while, puddles stand on flat grey ground (quays, roads, pavements, flat roofs): dark mirrors of the sky.
 */
export function addWetness(m: THREE.MeshStandardMaterial): void {
  if (wetMaterials.has(m)) return;
  wetMaterials.add(m);
  const base = m.onBeforeCompile;
  // Puddles only on the ground, the quays and roads (userData.puddles), not on every level surface (car roofs,
  // chimney tops).
  const puddles = !!m.userData.puddles;
  chain(m, puddles ? 'rainwet-p' : 'rainwet', (shader) => {
    // Once only, even where a copied material's hook already carries it (a clone keeps no hook, but code that copies
    // one over would bring this along).
    if (shader.fragmentShader.includes('uniform float uWet;')) return;
    shader.uniforms.uWet = WET.uWet;
    shader.uniforms.uWetSky = WET.uWetSky;
    if (puddles) shader.fragmentShader = '#define WET_PUDDLES\n' + shader.fragmentShader;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWetPos;').replace(
      '#include <fog_vertex>',
      /* glsl */ `#include <fog_vertex>
{
  vec4 wetP = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
  wetP = instanceMatrix * wetP;
  #endif
  vWetPos = (modelMatrix * wetP).xyz;
}`,
    );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
uniform float uWet;
uniform vec3 uWetSky;
varying vec3 vWetPos;
float wetHash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
float wetNoise(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(wetHash(i), wetHash(i + vec2(1.0, 0.0)), f.x), mix(wetHash(i + vec2(0.0, 1.0)), wetHash(i + vec2(1.0, 1.0)), f.x), f.y);
}`,
      )
      .replace(
        '#include <lights_physical_fragment>',
        /* glsl */ `float wGloss = 0.0;
float wPool = 0.0;
if (uWet > 0.0) {
  vec3 wUp = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
  float wUpness = dot(normal, wUp);
  float wAmt = uWet * mix(0.45, 1.0, smoothstep(-0.3, 0.6, wUpness));
  float wPor = smoothstep(0.3, 0.8, roughnessFactor);
  float wL = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
  float wSat = (max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)) - min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b))) / max(wL, 1e-3);
  diffuseColor.rgb *= 1.0 - wAmt * mix(0.12, 0.45, wPor);
  roughnessFactor = mix(roughnessFactor, mix(0.28, 0.1, smoothstep(0.3, 0.9, wUpness)), wAmt * 0.85);
  wGloss = wAmt * smoothstep(0.3, 0.9, wUpness);
  // Level ground by the surface itself, not its bumps (the water fills them).
  #ifdef WET_PUDDLES
  float wFlat = smoothstep(0.985, 0.998, dot(nonPerturbedNormal, wUp)) * (1.0 - smoothstep(0.25, 0.6, wSat));
  if (wFlat > 0.0 && uWet > 0.4) {
    float pn = wetNoise(vWetPos.xz * 0.28) * 0.7 + wetNoise(vWetPos.xz * 1.1) * 0.3;
    float pool = smoothstep(0.58, 0.72, pn + 0.3 * (uWet - 1.0)) * wFlat;
    diffuseColor.rgb *= 1.0 - 0.2 * pool;
    roughnessFactor = mix(roughnessFactor, 0.03, pool);
    normal = normalize(mix(normal, wUp, pool));
    wPool = pool;
    // The sky low over the opposite side, mirrored (Schlick's Fresnel for water): the reflection that makes a
    // puddle read at any angle, beside the environment map's.
    float wNV = clamp(dot(wUp, normalize(vViewPosition)), 0.0, 1.0);
    totalEmissiveRadiance += uWetSky * (0.02 + 0.98 * pow(1.0 - wNV, 5.0)) * pool;
  }
  #endif
}
#include <lights_physical_fragment>`,
      )
      .replace(
        '#include <lights_fragment_maps>',
        /* glsl */ `#include <lights_fragment_maps>
#if defined( RE_IndirectSpecular ) && defined( USE_ENVMAP )
// Many surfaces keep the sky's reflection faint (a low envMapIntensity: rough, dry ground); a film of water shows
// more of it and a puddle all of it, as a mirror.
{
  float wFull = 1.0 / max(envMapIntensity, 0.05);
  radiance *= mix(mix(1.0, 0.5 + 0.5 * wFull, wGloss), wFull, wPool);
}
#endif`,
      );
  });
  NEUTRAL_HOOKS.set(m.onBeforeCompile, base);
}

const wetDone = new WeakSet<THREE.Material>();

/** Give every lit material under `root` its wetness (once each; call before drawing, as new ones appear). */
export function prepareWetness(root: THREE.Object3D): void {
  root.traverse((o) => {
    const mat = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
    if (!mat) return;
    for (const m of Array.isArray(mat) ? mat : [mat]) {
      if (wetDone.has(m)) continue;
      wetDone.add(m);
      if (m instanceof THREE.MeshStandardMaterial && !m.userData.dry) addWetness(m);
    }
  });
}

/**
 * How wet the surfaces are after `dt` seconds more of `rainMmH` (and fog's damp): they wet through in a couple of
 * minutes of rain and dry over about half an hour (E).
 */
export function wetnessAfter(wet: number, rainMmH: number, visibilityM: number, dt: number): number {
  const target = Math.max(Math.min(1, Math.sqrt(Math.max(0, rainMmH) / 1.5)), visibilityM < 1000 ? 0.3 : 0);
  const tau = target > wet ? 120 : 1800;
  return target + (wet - target) * Math.exp(-Math.max(0, dt) / tau);
}
