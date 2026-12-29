import * as THREE from 'three';
import { WATER_MASK_ORDER } from './squibModel';
import { BAND_MAX_M, BAND_MIN_M, KNOT_HS, KNOT_M, KNOT_PEAK_L, KNOT_SLOTS, KNOT_STEEPNESS, KNOT_WHITECAPS, N_WAVES, WIND_BANDS, WaveField, type LocalWaves } from '../sim/env/waves';

/**
 * The sea surface: the wave field the boats sail on (src/sim/env/waves.ts, since 29 Dec 2026). Its 27 components (24
 * wind-sea bands from 0.5 to 90 m and three swell components) have fixed directions, wavelengths and phases for the
 * run; their amplitudes are worked out at knots 40 m apart (the sea-state model's grid) from the wind sea's significant
 * height and peak wavelength there and the swell that reaches it past the land, and are held for a 48 × 48 window of
 * knots round the camera in a texture, which the GPU interpolates as the physics does. So the waves change from place to
 * place - short, steep and breaking where the stream runs against them (wind over tide), small in a lee, long swell in
 * Start Bay that dies away inside the harbour - and the waves drawn are the ones the boats feel. The vertices take the
 * Gerstner (trochoidal) displacement, its horizontal part limited so the crests sharpen but never fold; normals are
 * evaluated per pixel; foam forms where crests are compressed, in proportion to the whitecap cover.
 */
const N_COMP = N_WAVES;
/** Simple water's first wave drawn per pixel: the first wind band at least 3 m long (shorter: its ripple trains). */
const LOW_FIRST_PIXEL_WAVE = Math.ceil(Math.log(3 / BAND_MIN_M) / Math.log(Math.pow(BAND_MAX_M / BAND_MIN_M, 1 / (WIND_BANDS - 1))) - 1e-9);
/**
 * GLSL for each wave component in turn, with its index written in (a loop over the components indexed its arrays by a
 * variable, which a software renderer such as SwiftShader runs several times slower; a graphics card does not mind).
 */
const eachWave = (f: (i: number) => string): string => Array.from({ length: N_COMP }, (_, i) => f(i)).join('\n');
const AMP_SLOTS = Math.ceil(N_COMP / 4);
/** Unpack four amplitudes from a vec4 expression into amp[4t … 4t+3] (those that exist). */
const unpack4 = (t: number, v: string): string => [0, 1, 2, 3].filter((k) => 4 * t + k < N_COMP).map((k) => `amp[${4 * t + k}] = ${v}.${'xyzw'[k]};`).join(' ');
const pack4 = (t: number): string => `vec4(${[0, 1, 2, 3].map((k) => (4 * t + k < N_COMP ? `amp[${4 * t + k}]` : '0.0')).join(', ')})`;
/** The knot window round the camera (knots a side) and the texture's tiles (four slots of each knot's record per tile). */
const KN = 48;
const TILES = KNOT_SLOTS / 4;
/**
 * The crests' horizontal displacement as a share of the waves' height (1: the trochoid of first-order Lagrangian theory;
 * more, sharper crests). Also limited so the surface never folds over: the Jacobian stays above 1 − crestQ.
 */
const CHOP = 1.2;
/** How far onto the bank (m, beyond the tidal water outline) the water may be drawn: high water springs, E. */
export const MASK_MARGIN_M = 24;
/** The bed texture's range (m ODN): deeper reads as deep, higher as dry land. */
const BED_MIN = -12;
const BED_MAX = 12;
/** Wind-ripple trains drawn per pixel: all of them with detailed water, the first few (coarser) with simple. */
const N_RIP = 13;
/** The trains simple water draws: every other one of the detailed spectrum, from the finest to the longest. */
export const LOW_RIPPLES = [0, 2, 4, 6, 8, 10, 12];
const G = 9.81;

/**
 * The sea's wave components and their amplitudes at each place (GLSL), shared with everything that lies on the surface
 * (wake, foam). uComp[i] = (dirX, dirZ, k, the phase at uWaveOrigin now): the CPU works the phase out in double
 * precision each frame (Water.setWaveTime), so long runs and far places keep their accuracy in single-precision GPUs.
 */
export const SEA_COMMON = /* glsl */ `
uniform float uTime;
uniform vec4 uComp[${N_COMP}];
uniform vec2 uWaveOrigin;        // xz the phases are referred to
uniform sampler2D uField;        // the knots' records: ${TILES} tiles of ${KN} × ${KN} texels, four slots each
uniform vec2 uFieldKnot;         // the window's first knot (east, north index)
const float KN = ${KN}.0;
const float TILES = ${TILES}.0;
const float KNOT_M = ${KNOT_M.toFixed(1)};

// Where a point falls among the window's knots (texel units, clamped inside a tile so filtering never mixes tiles).
vec2 knotPx(vec2 xz) { return clamp(vec2(xz.x, -xz.y) / KNOT_M - uFieldKnot, 0.5, KN - 0.5); }
vec4 knotTile(vec2 px, float tile) { return texture2D(uField, vec2((tile * KN + px.x) / (TILES * KN), px.y / KN)); }

// (total Hs, wind sea's peak wavelength, whitecaps, steepness): the last tile.
vec4 seaField(vec2 xz) { return knotTile(knotPx(xz), ${(KNOT_HS / 4).toFixed(1)}); }

void amplitudes(vec2 xz, out float amp[${N_COMP}]) {
  vec2 px = knotPx(xz);
  vec4 v;
${Array.from({ length: AMP_SLOTS }, (_, t) => `  v = knotTile(px, ${t}.0); ${unpack4(t, 'v')}`).join('\n')}
}

float crestQ(vec4 f) { return mix(0.25, 0.9, smoothstep(0.02, 0.09, f.a)); }

// The crests' horizontal displacement factor: CHOP, less where the waves are steep enough that it would fold the
// surface (the Jacobian 1 − chop·Σ k a sin stays above 1 − crestQ).
float chopOf(vec4 f, float amp[${N_COMP}]) {
  float ka = 0.0;
${eachWave((i) => `  ka += uComp[${i}].z * amp[${i}];`)}
  return min(${CHOP.toFixed(2)}, crestQ(f) / max(ka, 1e-4));
}

float phaseOf(int i, vec2 xz) { return uComp[i].z * dot(uComp[i].xy, xz - uWaveOrigin) + uComp[i].w; }
`;
const common = SEA_COMMON;

/**
 * The stream on the water (src/render/streamMap.ts): foam strings along the fastest water, slick lines where it meets
 * slacker water, a ruffled band along that edge, carried down the stream (a flow map: two phases of one pattern,
 * each fading as the other takes over). The lines run along the stream: the two nearest of sixteen fixed
 * directions, blended (a pattern turned to each point's own direction would be torn apart where the stream bends).
 * Sizes and thresholds E, from photographs of tidal rivers.
 */
const STREAM_GLSL = /* glsl */ `
#ifdef STREAM_MAP
uniform sampler2D uStream;   // R east, G north (m/s), B shear (1/s)
uniform vec4 uStreamBox;     // x0, z0, metres, texel (m)
// Foam strings (x) and slick (y) carried to p, the lines along d; pdx, pdy the pixel's footprint.
vec2 streamLinesAt(vec2 p, vec2 d, vec2 pdx, vec2 pdy) {
  vec2 e = vec2(-d.y, d.x);
  float al = dot(p, d);
  float ac = dot(p, e);
  // Strings: thin ridges some 8 m apart, a hundred long and broken; faded to their share of the water when the
  // pixel is wider than they are.
  float ridge = 1.0 - abs(2.0 * noise(vec2(al * 0.01, ac * 0.12)) - 1.0);
  float str = smoothstep(0.95, 0.99, ridge) * smoothstep(0.35, 0.7, noise(vec2(al * 0.025, ac * 0.12) + 5.3));
  // Bubbles and scum, not a drawn line.
  str *= 0.35 + 0.65 * smoothstep(0.3, 0.7, noise(p * 1.7 + 2.1));
  str = mix(str, 0.015, smoothstep(0.2, 1.0, reach(e, pdx, pdy)));
  // Slicks: smooth bands tens of metres wide and a few hundred long.
  float sl = smoothstep(0.55, 0.78, noise(vec2(al * 0.004, ac * 0.03) + 11.0));
  return vec2(str, sl);
}
vec2 streamLines(vec2 xz, vec2 flow, vec2 pdx, vec2 pdy) {
  float k = mod(atan(flow.y, flow.x) / 0.39269908, 16.0);
  float k0 = floor(k);
  float fk = k - k0;
  vec2 d0 = vec2(cos(k0 * 0.39269908), sin(k0 * 0.39269908));
  vec2 d1 = vec2(cos((k0 + 1.0) * 0.39269908), sin((k0 + 1.0) * 0.39269908));
  const float T = 20.0;
  float ph0 = fract(uTime / T);
  float ph1 = fract(uTime / T + 0.5);
  float w0 = 1.0 - abs(2.0 * ph0 - 1.0);
  vec2 a0 = xz - flow * (ph0 * T);
  vec2 a1 = xz - flow * (ph1 * T) + vec2(37.0, 11.0);
  // A sharp hand-over between the two directions: an even blend shows both sets of lines, crossing.
  float wk = smoothstep(0.4, 0.6, fk);
  vec2 l0 = mix(streamLinesAt(a0, d0, pdx, pdy), streamLinesAt(a0, d1, pdx, pdy), wk);
  vec2 l1 = mix(streamLinesAt(a1, d0, pdx, pdy), streamLinesAt(a1, d1, pdx, pdy), wk);
  return mix(l1, l0, w0);
}
#endif
`;

/** The wake map (src/render/wakeMap.ts): foam and slick that persist, wake waves this frame. */
const WAKE_GLSL = /* glsl */ `
#ifdef WAKE_MAP
uniform sampler2D uWake;   // R foam, G slick
uniform sampler2D uWakeH;  // R wake waves (m)
uniform vec4 uWakeBox;     // x0, z0, metres, texel (m)
vec2 wakeUV(vec2 xz) { return vec2((xz.x - uWakeBox.x) / uWakeBox.z, 1.0 - (xz.y - uWakeBox.y) / uWakeBox.z); }
// Fades out over the map's outer tenth, so its edge never shows.
float wakeEdge(vec2 uv) { vec2 d = min(uv, 1.0 - uv); return smoothstep(0.0, 0.1, min(d.x, d.y)); }
#endif
`;

/** The surface at a world point: the Gerstner displacement the sea's vertices get (needs SEA_COMMON). */
export const SEA_DISPLACE = /* glsl */ `
vec3 seaDisplaceWith(vec3 world, vec4 f, float amp[${N_COMP}]) {
  vec2 xz = world.xz;
  float c = chopOf(f, amp);
  // The sea's mesh is centred on the camera, its vertices about 5% of the distance apart (0.4 m at the nearest): a wave
  // shorter than about three spacings would alias into false patterns, so it is left to the pixels' normals there.
  float spacing = max(0.4, 0.05 * length(xz - cameraPosition.xz));
  vec3 p = world;
${eachWave((i) => `  if (amp[${i}] >= 1e-4) {
    vec4 cw = uComp[${i}];
    float keep = smoothstep(2.5 * spacing, 4.0 * spacing, 6.2831853 / cw.z);
    if (keep > 0.0) {
      float ph = cw.z * dot(cw.xy, xz - uWaveOrigin) + cw.w;
      p.xz += c * amp[${i}] * keep * cw.xy * cos(ph);
      p.y += amp[${i}] * keep * sin(ph);
    }
  }`)}
  return p;
}
vec3 seaDisplace(vec3 world) {
  float amp[${N_COMP}];
  amplitudes(world.xz, amp);
  return seaDisplaceWith(world, seaField(world.xz), amp);
}
`;

/**
 * The bed under the water, and the swash at the shore: each wave's run-up over the beach and back (both stages: the
 * vertices rise with it, so the water's edge moves up a gentle shore; the pixels put foam at its front).
 */
const SHORE_GLSL = /* glsl */ `
uniform sampler2D uBed;      // bed and ground elevation, 8 m grid (0 … 1 over ±12 m ODN): LIDAR near the shore, provisional mid-channel
uniform vec4 uBedBox;        // e0, n0, width, height (m); width 0 = no bed
uniform float uWaterLevel;   // the tide (m ODN)
// Where the bed grid is at xz, or (-1, -1) off it.
vec2 bedUV(vec2 xz) {
  if (uBedBox.z <= 0.0) return vec2(-1.0);
  vec2 buv = (vec2(xz.x, -xz.y) - uBedBox.xy) / uBedBox.zw;
  return (buv.x > 0.0 && buv.y > 0.0 && buv.x < 1.0 && buv.y < 1.0) ? buv : vec2(-1.0);
}
float bedDepthAt(vec2 buv) { return uWaterLevel - (${BED_MIN.toFixed(1)} + texture2D(uBed, buv).r * ${(BED_MAX - BED_MIN).toFixed(1)}); }
// The run-up over a beach: about 0.4 of the waves' height (Hs) above the still water at its top (E, in the range of
// the run-up formulas for gentle beaches), once a wave period of the local peak wavelength: the river's chop laps
// every second or two, the bay's swell surges up the sand every eight or ten. 0 … 1 through a wave: up fast (the
// broken wave's bore), back slowly. Neighbouring stretches of shore a little out of step.
float swashPhase(vec2 xz, vec4 f) {
  float k = 6.2831853 / max(f.g, 2.0);
  vec2 d = uComp[${WIND_BANDS}].xy;
  float wobble = sin(dot(xz, vec2(0.013, 0.021))) + sin(dot(xz, vec2(-0.019, 0.011)) + 1.7);
  return fract((sqrt(9.81 * k) * uTime - 0.3 * k * dot(d, xz - uWaveOrigin)) / 6.2831853 + 0.15 * wobble);
}
float swashShape(float ph) { return ph < 0.3 ? smoothstep(0.0, 0.3, ph) : 1.0 - smoothstep(0.3, 1.0, ph); }
float runUp(vec4 f) { return 0.4 * f.r; }
`;

const vertex = /* glsl */ `
${common}
${SEA_DISPLACE}
${WAKE_GLSL}
${SHORE_GLSL}
// The swash's lift here now (m).
varying float vSwash;
varying vec3 vWorld;
varying vec2 vPlanar;
// The sea's amplitudes and field at this vertex, for the pixels between (they vary over the 40 m knots, the near
// vertices are under a metre apart): eight texture reads a vertex instead of a pixel. 1 on the far plane, whose pixels
// read their own (its vertices are 20 km apart).
varying vec4 vAmp[${Math.ceil(N_COMP / 4)}];
varying vec4 vField;
varying float vFar;

void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  float amp[${N_COMP}];
  amplitudes(world.xz, amp);
  vec4 f = seaField(world.xz);
${Array.from({ length: AMP_SLOTS }, (_, t) => `  vAmp[${t}] = ${pack4(t)};`).join('\n')}
  vField = f;
  // The far plane (its corners 20 km out) stays flat: displaced only there, it would tilt and cut up through
  // the near sea's troughs, flattening them and hiding the wake that lies in them.
  bool far = dot(position.xz, position.xz) > 2.5e7;
  vFar = far ? 1.0 : 0.0;
  vec3 p = far ? world.xyz : seaDisplaceWith(world.xyz, f, amp);
  // The swash: at the water's edge and up the beach above it, the surface rises with each wave's run-up and drains
  // back (a fifth of it below the still level, so the mean edge is where the tide puts it).
  vSwash = 0.0;
  vec2 sbuv = far ? vec2(-1.0) : bedUV(world.xz);
  float A = runUp(f);
  if (sbuv.x >= 0.0 && A > 0.004) {
    float depth = bedDepthAt(sbuv);
    float near = 1.0 - smoothstep(0.0, 0.3 + 1.5 * f.r, depth);
    if (near > 0.0) {
      vSwash = A * (swashShape(swashPhase(world.xz, f)) - 0.2) * near;
      p.y += vSwash;
    }
  }
#ifdef WAKE_MAP
  // The boats' wake waves on top of the sea's.
  vec2 wuv = wakeUV(world.xz);
  p.y += texture2D(uWakeH, wuv).r * wakeEdge(wuv);
#endif
  vWorld = p;
  vPlanar = world.xz;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}
`;

const fragment = /* glsl */ `
${common}
${WAKE_GLSL}
${SHORE_GLSL}
varying float vSwash;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform vec3 uDeep;
uniform vec3 uShallow;
uniform vec3 uShallowBank;
uniform vec3 uSky;
uniform vec3 uHorizon;
uniform vec3 uFogColor;
uniform float uFogDensity;
uniform float uRipple;
uniform float uGlint;
uniform float uLight;
uniform float uCloud;
uniform vec2 uWindTo;        // unit xz direction the wind blows towards (the ripples run with it)
uniform vec4 uPuffs[16];     // (x, z, radius, strength) in world metres; strength 0 = unused
uniform sampler2D uMask;     // signed distance to tidal water (m) = (v·255 - 128) / 2, > 0 in the water
uniform vec4 uMaskBox;       // e0, n0, width, height (m); width 0 = no mask
uniform vec3 uBedColour;
uniform sampler2D uSurf;     // where the waves break white against rock: 1 at a rock's foot (coastRocks.ts surfMask)
uniform vec4 uSurfBox;       // e0, n0, width, height (m); width 0 = none
uniform vec2 uSeaward;       // northings (m) where the bed turns from the river's mud to the sea's sand and shingle; x = y: none
uniform float uPixelAngle;   // the angle one pixel spans (rad): the pixel's footprint on the water
uniform float uFlash;        // a lightning flash lighting the sky the water reflects (lightning.ts)
uniform vec4 uLamps[16];     // the waterfront lamps nearest the camera (lamps.ts): x, height above the water, z, 1 (0: none)
uniform vec3 uLampLight;     // their light (colour × intensity; 0 by day)
#ifdef SKY_ENV
uniform sampler2D envMap;    // the sky's light (PMREM of the sky without the sun's disc)
#include <cube_uv_reflection_fragment>
#endif
#ifdef PLANAR_REFLECT
uniform sampler2D uReflect;  // the scene mirrored in the water (reflection.ts), linear light
uniform mat4 uReflectMatrix; // world → its projective texture coordinates
uniform float uReflectOn;    // 0 … 1: how calm the wind leaves the water (setWind); 0 = not drawn this frame
#endif
varying vec3 vWorld;
varying vec2 vPlanar;
varying vec4 vAmp[${Math.ceil(N_COMP / 4)}];
uniform vec2 uCompL[${N_COMP}];  // where each component fades: the pixel's reach at 0.15 and 0.5 of its wavelength
varying vec4 vField;
varying float vFar;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}

// How far one pixel reaches along a train's direction (m): a train aliases only when its crests pass faster than
// the pixels across them, so at a glancing view the trains running across the line of sight keep their detail
// while those running along it fade (anisotropic, as texture filtering is). dx, dy: the pixel's steps on the water.
float reach(vec2 dir, vec2 dx, vec2 dy) { return max(abs(dot(dir, dx)) + abs(dot(dir, dy)), 1e-4); }
${STREAM_GLSL}

// Wind ripples: short wave trains (0.12 … 3 m) spread about the wind, each with its slope; a train finer than
// the pixel can show fades out and its slope variance goes into the roughness instead (no shimmer, no tiling).
// Each train's constants come from the CPU (setRipples): (dirX, dirZ, wavelength, slope factor), (k, omega, phase).
const int NR = ${N_RIP};
uniform vec4 uRipA[${N_RIP}];
uniform vec4 uRipB[${N_RIP}];
uniform float uRipCount;
vec2 ripples(vec2 xz, vec2 dx, vec2 dy, float strength, out float lostVar) {
  vec2 g = vec2(0.0);
  lostVar = 0.0;
#ifndef WATER_HIGH
  // Simple water draws fewer trains, which would run in step over the whole bay: two slow noise fields (patches
  // some 30-60 m across) vary them in alternate groups, as the wind's ripples are patchy (package C).
  float patchA = 0.45 + 0.55 * noise(xz * 0.021 + vec2(3.1, 7.7));
  float patchB = 0.45 + 0.55 * noise(xz * 0.033 + vec2(11.3, 1.9));
#endif
  for (int i = 0; i < NR; i++) {
    if (float(i) >= uRipCount) break;
    vec4 a = uRipA[i];
    float slope = strength * a.w;
#ifdef WATER_HIGH
    // Gone before the pixel reaches half the wavelength (the Nyquist limit): no moiré in the distance.
    float vis = 1.0 - smoothstep(a.z * 0.15, a.z * 0.5, reach(a.xy, dx, dy));
#else
    // Simple water (the lowest preset draws at three-quarters resolution): each train gone before the pixel reaches
    // half its wavelength (the Nyquist limit), so the distance shows no moiré bands (package C).
    float vis = 1.0 - smoothstep(a.z * 0.12, a.z * 0.45, reach(a.xy, dx, dy));
#endif
    lostVar += 0.5 * slope * slope * (1.0 - vis);
    // A train finer than the pixel costs nothing more.
    if (vis <= 0.0) continue;
    vec4 b = uRipB[i];
    float ph = b.x * dot(a.xy, xz) - b.y * uTime + b.z;
#ifndef WATER_HIGH
    vis *= mod(float(i), 2.0) < 0.5 ? patchA : patchB;
#endif
    g += a.xy * slope * cos(ph) * vis;
  }
  return g;
}

// Rain on the water: each drop's ring spreading and fading over about a second, cells about 0.6 m across, several
// drops a second in each (more in heavier rain); their slopes on the normal, their splashes roughening it (E: for
// the eye). uRain: 0 dry … 1 heavy rain (about 8 mm/h).
uniform float uRain;
vec2 rainRings(vec2 xz, float pixel, out float rough) {
  rough = 0.0;
  if (uRain <= 0.0) return vec2(0.0);
  vec2 g = vec2(0.0);
  float fadeFar = 1.0 - smoothstep(0.03, 0.09, pixel);
  for (int layer = 0; layer < 2; layer++) {
    vec2 p = xz / 0.6 + float(layer) * vec2(0.37, 0.71);
    vec2 cell = floor(p);
    vec2 f = fract(p) - 0.5;
    float r = hash(cell + float(layer) * 17.0);
    vec2 c = vec2(hash(cell + 3.1), hash(cell + 7.7)) - 0.5;
    float t = fract(uTime * (0.7 + 0.6 * r) + r * 9.0);
    // Only some cells have a drop now: more in heavier rain.
    float live = step(r, uRain * 0.9 + 0.1) ;
    vec2 d = f - c * 0.5;
    float dist = length(d);
    float radius = t * 0.42;
    float ring = exp(-pow((dist - radius) / 0.035, 2.0)) * (1.0 - t) * live;
    g += (dist > 1e-4 ? d / dist : vec2(0.0)) * ring * 0.35 * fadeFar;
    rough += live * (1.0 - t) * 0.5;
  }
  rough *= uRain;
  return g * uRain;
}

vec3 skyLight(vec3 r, float rough) {
  // A ray reflected downwards off a steep facet meets another wave and then the sky: fold it up.
  r.y = abs(r.y);
  vec3 grad = mix(uHorizon, uSky, clamp(r.y * 2.0, 0.0, 1.0));
#ifdef SKY_ENV
  vec3 env = textureCubeUV(envMap, normalize(vec3(r.x, max(r.y, 0.015), r.z)), max(rough, 0.12)).rgb;
  #ifdef TONE_MAPPING
  env = toneMapping(env);
  #endif
  // The sky's own colours (golden at sunset, pale at the horizon) tempered by the water's usual sky tones, so
  // the ripples' tilt does not flash between white and blue; under cloud (drawn by its own dome, not in the
  // sky's map) the grey sky takes over.
  return mix(mix(grad, env, 0.65), grad, clamp(uCloud * 1.1, 0.0, 1.0)) + vec3(0.7, 0.74, 0.9) * uFlash;
#else
  return grad + vec3(0.7, 0.74, 0.9) * uFlash;
#endif
}

// What lies on the bed (a pre-lit colour on the water's own scale, like uBedColour): the river's mud with weed and
// shingle patches, or towards the sea sand in ripples across the swell, with pebbles (E, for the eye; the Dart's
// shores in the owner's photographs: mud and weed inside the harbour, shingle and sand on the open coast).
vec3 bedColour(vec2 xz, float coarse) {
  float tn = noise(xz * 0.21) * 0.55 + noise(xz * 0.9) * 0.3 + noise(xz * 3.1) * 0.15;
  // Each of the river's mud and the bay's sand only where it shows (most of the water is one or the other).
  vec3 mud = vec3(0.0);
  if (coarse < 1.0) {
    mud = uBedColour * (0.55 + 0.45 * tn);
    vec2 xw = mat2(0.34, 0.94, -0.94, 0.34) * xz;
    mud = mix(mud, uBedColour * vec3(0.55, 0.75, 0.35), smoothstep(0.5, 0.8, noise(xw * 0.35 + 9.0) * 0.75 + noise(xw * 1.7) * 0.25) * 0.6);
    mud = mix(mud, uBedColour * 1.6, step(0.8, tn) * 0.5);
  }
  vec3 sand = vec3(0.42, 0.37, 0.26) * (0.8 + 0.3 * tn);
#ifdef WATER_HIGH
  if (coarse > 0.0) {
    // Ripples in the sand, crests about 0.6 m apart, wandering; pebbles where the noise runs high.
    float rip = sin(dot(xz, vec2(0.6, 0.8)) * 10.5 + 2.5 * noise(xz * 0.4));
    sand *= 0.9 + 0.12 * rip;
    vec2 xr = mat2(0.8, -0.6, 0.6, 0.8) * xz;
    float shingle = smoothstep(0.45, 0.8, noise(xr * 0.45 + 3.0) * 0.7 + noise(xr * 2.3) * 0.3);
    sand = mix(sand, vec3(0.24, 0.22, 0.18) * (0.8 + 0.4 * noise(xr * 9.0)), shingle * 0.55);
  }
#endif
  return mix(mud, sand, coarse);
}

// The sun's light focused by the waves onto a shallow bed: a shimmering net of bright threads (an iterated warp of
// the bed's coordinates, after the well-known "tileable water caustic" pattern; scale and speed for the eye, E).
// 0 … about 1.
float caustics(vec2 xz) {
  // The pattern repeats every 2π (here about 3 m of bed); its arithmetic wants coordinates of a fixed size.
  vec2 p = mod(xz * 2.0, 6.2831853) - 250.0;
  vec2 i = p;
  float c = 1.0;
  float t = uTime * 0.5 + 23.0;
  for (int k = 0; k < 4; k++) {
    float t2 = t * (1.0 - 3.5 / float(k + 1));
    i = p + vec2(cos(t2 - i.x) + sin(t2 + i.y), sin(t2 - i.y) + cos(t2 + i.x));
    c += 1.0 / length(vec2(p.x / (sin(i.x + t2) / 0.005), p.y / (cos(i.y + t2) / 0.005)));
  }
  c = 1.17 - pow(c / 4.0, 1.4);
  return clamp(pow(abs(c), 8.0), 0.0, 1.0);
}

void main() {
  // Only tidal water and its banks: low ground inland (below the tide but not connected) stays dry.
  // Distance into the water from its edge (m); far out at sea, off the mask.
  float inWater = 60.0;
  if (uMaskBox.z > 0.0) {
    vec2 muv = (vec2(vWorld.x, -vWorld.z) - uMaskBox.xy) / uMaskBox.zw;
    if (muv.x > 0.0 && muv.y > 0.0 && muv.x < 1.0 && muv.y < 1.0) {
      inWater = (texture2D(uMask, muv).r * 255.0 - 128.0) * 0.5;
      if (inWater < -${MASK_MARGIN_M.toFixed(1)}) discard;
    }
  }
  // Depth here (m) from the bed grid and the tide; far out of the grid, deep.
  float depthHere = 1e4;
  vec2 buv = bedUV(vPlanar);
  bool onBed = buv.x >= 0.0;
  if (onBed) depthHere = bedDepthAt(buv);
  float dist = length(cameraPosition - vWorld);
  // The pixel's footprint on the water (m): along the line of sight (stretched at a glancing view) and across it. From
  // the distance and the view's angle, not from screen derivatives: those are constant over each of the mesh's
  // triangles and jump at its edges, and a wave faded by them showed the mesh as a grid of lines.
  vec3 toCam = cameraPosition - vWorld;
  vec2 vd = -toCam.xz / max(length(toCam.xz), 1e-3);
  float across = length(toCam) * uPixelAngle;
  float alongF = across / max(abs(toCam.y) / max(length(toCam), 1e-3), 0.03);
  vec2 pdx = vd * alongF;
  vec2 pdy = vec2(-vd.y, vd.x) * across;
  vec4 f;
  float amp[${N_COMP}];
  if (vFar > 0.5) {
    f = seaField(vPlanar);
    amplitudes(vPlanar, amp);
  } else {
    f = vField;
${Array.from({ length: AMP_SLOTS }, (_, t) => `    ${unpack4(t, `vAmp[${t}]`)}`).join('\n')}
  }
  float chop = chopOf(f, amp);
  // Gerstner normal and crest compression (Jacobian) at this pixel; a component finer than the pixel fades out and
  // adds to the roughness.
  vec3 n = vec3(0.0, 1.0, 0.0);
  float jac = 1.0;
  float h = 0.0;
  float lostVar = 0.0;
  // Simple water: the waves shorter than about 3 m (the first eight bands) are left to its ripple trains and add only
  // to the roughness (the trains draw that scale anyway). A component finer than the pixel adds only to the roughness.
${eachWave((i) => `  if (amp[${i}] >= 1e-4) {
    vec4 cw = uComp[${i}];
    float wa = cw.z * amp[${i}];
#if defined(WATER_HIGH) || ${i >= LOW_FIRST_PIXEL_WAVE ? 1 : 0}
    float fade = 1.0 - smoothstep(uCompL[${i}].x, uCompL[${i}].y, reach(cw.xy, pdx, pdy));
    lostVar += 0.5 * wa * wa * (1.0 - fade);
    if (fade > 0.0) {
      float ph = cw.z * dot(cw.xy, vPlanar - uWaveOrigin) + cw.w;
      float s = sin(ph) * fade;
      float c = cos(ph) * fade;
      h += amp[${i}] * s;
      n.x -= cw.x * wa * c;
      n.z -= cw.y * wa * c;
      n.y -= chop * wa * s;
      jac -= chop * wa * s;
    }
#else
    lostVar += 0.5 * wa * wa;
#endif
  }`)}
#ifdef WAKE_MAP
  // The boats' wakes: their waves tilt the surface (the slope of this frame's wake heights), their slick calms it.
  vec2 wuv = wakeUV(vPlanar);
  float wEdge = wakeEdge(wuv);
  vec4 wake = texture2D(uWake, wuv) * wEdge;
  float wt = uWakeBox.w / uWakeBox.z;
  float hE = texture2D(uWakeH, wuv + vec2(wt, 0.0)).r;
  float hW = texture2D(uWakeH, wuv - vec2(wt, 0.0)).r;
  float hN = texture2D(uWakeH, wuv + vec2(0.0, wt)).r;
  float hS = texture2D(uWakeH, wuv - vec2(0.0, wt)).r;
  // +v is north (−z): dh/dz = −(hN − hS) / 2·texel.
  n.x -= (hE - hW) / (2.0 * uWakeBox.w) * wEdge;
  n.z += (hN - hS) / (2.0 * uWakeBox.w) * wEdge;
#endif
  n = normalize(n);
  // Puffs: darker, rougher water ("cat's paws"), as sailors read gusts on the surface.
  float puff = 0.0;
  for (int i = 0; i < 16; i++) {
    vec4 p = uPuffs[i];
    if (p.w <= 0.0) continue;
    vec2 d = vWorld.xz - p.xy;
    puff += p.w * exp(-dot(d, d) / (2.0 * p.z * p.z));
  }
  puff = clamp(puff * 2.5, 0.0, 1.0);
  float steep = smoothstep(0.02, 0.08, f.a);
  // Ripples grow with the wind (uRipple), in the puffs and on a steep sea; broad, slow patches of stronger and
  // weaker ripple (the wind's own streaks) keep the surface from looking uniform.
  float patches = 0.75 + 0.5 * noise(vWorld.xz * 0.025 + uWindTo * uTime * 0.04);
  float strength = uRipple * patches * (1.0 + 0.9 * puff + 0.6 * steep);
#ifdef WAKE_MAP
  // A slick: the water a hull has smoothed carries fewer ripples (a glassy lane behind every boat, E).
  strength *= 1.0 - 0.65 * wake.g;
#endif
  float streamFoam = 0.0;
#ifdef STREAM_MAP
  // The stream: slick lines calm the ripples, its edge (where the speed changes sharply) ruffles them, and foam
  // strings lie along the fastest water, the more along that edge.
  vec2 suv = vec2((vPlanar.x - uStreamBox.x) / uStreamBox.z, 1.0 - (vPlanar.y - uStreamBox.y) / uStreamBox.z);
  vec2 sIn = min(suv, 1.0 - suv);
  float sEdge = smoothstep(0.0, 0.08, min(sIn.x, sIn.y)) * (1.0 - smoothstep(900.0, 1400.0, dist));
  vec4 stm = texture2D(uStream, clamp(suv, 0.0, 1.0));
  vec2 flow = vec2(stm.r, -stm.g);
  float sp = length(flow);
  if (sEdge > 0.0 && sp > 0.12) {
    vec2 ls = streamLines(vPlanar, flow, pdx, pdy);
    float edgeS = smoothstep(0.002, 0.008, stm.b);
    float slickS = ls.y * smoothstep(0.12, 0.3, sp) * (0.35 + 0.65 * edgeS) * sEdge;
    float rip = edgeS * smoothstep(0.35, 0.9, sp) * (1.0 - ls.y) * sEdge;
    strength *= (1.0 - 0.5 * slickS) * (1.0 + 0.7 * rip);
    streamFoam = 0.32 * ls.x * smoothstep(0.25, 0.7, sp) * (0.5 + 0.5 * edgeS) * sEdge;
  }
#endif
  float rippleLost;
  vec2 g = ripples(vWorld.xz, pdx, pdy, strength, rippleLost);
  n = normalize(n + vec3(-g.x, 0.0, -g.y));
  lostVar += rippleLost;
  // Rain: rings on the surface near, a rougher, duller sheen everywhere.
  float rainRough;
  vec2 rg = rainRings(vPlanar, length(pdx) + length(pdy), rainRough);
  n = normalize(n + vec3(rg.x, 0.0, rg.y));
  lostVar += 0.02 * rainRough + 0.01 * uRain;
  // Roughness (GGX alpha) from the slopes the pixel cannot show.
  float rough = clamp(0.035 + 1.4 * sqrt(lostVar), 0.035, 0.45);
  vec3 viewDir = normalize(cameraPosition - vWorld);
  float facing = max(dot(n, viewDir), 0.0);
  // Slopes too fine for the pixel to show still tilt the facets towards the eye: far out, a rough sea is no mirror
  // at a glancing view. It reflects less of the sky, and a higher, bluer part of it, and shows more of the water's
  // own colour; without this the open sea (seen much further than the river) fades into a milky band of reflected
  // horizon (owner, 17 Nov 2026: "ensure the graphic quality for the sea matches the quality of the river").
  // The amounts are for the eye (E).
  float lostSlope = sqrt(lostVar);
  float facingEff = clamp(facing + 0.9 * lostSlope, 0.0, 1.0);
  float fres = 0.02 + 0.98 * pow(1.0 - facingEff, 5.0);
  vec3 rdir = reflect(-viewDir, n);
  rdir.y += 1.1 * lostSlope;
  vec3 skyCol = skyLight(normalize(rdir), rough);
#ifdef PLANAR_REFLECT
  // Calm water mirrors the shore, the boats and the sky; the waves' slope shifts the picture (more for nearer
  // water) so it wobbles and breaks up, and wind ripples, a puff, a swell or roughness the pixel cannot resolve
  // fade it into the sky's light (the amounts are chosen for the eye, E).
  if (uReflectOn > 0.0) {
    vec4 rp = uReflectMatrix * vec4(vPlanar.x, 0.0, vPlanar.y, 1.0);
    vec2 ruv = rp.xy / rp.w + n.xz * (0.9 / (1.0 + dist * 0.04));
    vec3 mirror = texture2D(uReflect, clamp(ruv, vec2(0.001), vec2(0.999))).rgb;
    #ifdef TONE_MAPPING
    mirror = toneMapping(mirror);
    #endif
    float calm = uReflectOn * (1.0 - smoothstep(0.2, 0.45, strength)) * (1.0 - smoothstep(0.12, 0.5, f.r)) * (1.0 - smoothstep(0.05, 0.22, rough));
    // Off the picture's edge (looking down past its bottom) there is nothing to show.
    calm *= smoothstep(0.0, 0.04, ruv.y) * smoothstep(1.0, 0.96, ruv.y);
    skyCol = mix(skyCol, mirror, calm);
  }
#endif
  vec3 body = mix(uDeep, uShallow, pow(1.0 - facing, 2.0) * 0.5) * uLight;
  // Shallows along the banks: lighter and greener over the bed (as the photographs from above show), fading
  // out over the first 40 m (E). Where the bed is known, through the water's depth instead: the bed shows less
  // the longer the light's path through the Dart's green water (about 1.5 m hides it, E), and so less at a
  // glancing view; the shallows' greener water over it.
  if (onBed) {
    // Seen through the water: the bed where the ray from the eye, bent at the surface (Snell, water 1.33), meets it,
    // so it shifts and wobbles with the waves; the light absorbed along its path down and back by colour (red
    // first) and scattered back by the water itself. The river's water is green-brown and hides the bed in about
    // a metre and a half; the sea's off the beaches is clearer and bluer (E, for the eye).
    float dz = max(depthHere, 0.0);
    vec3 tr = refract(-viewDir, n, 0.752);
    vec2 bedXZ = vPlanar + tr.xz * (dz / max(-tr.y, 0.25));
    float coarse = uSeaward.x == uSeaward.y ? 0.0 : 1.0 - smoothstep(uSeaward.y, uSeaward.x, -bedXZ.y);
    vec3 sigma = mix(vec3(0.8, 0.5, 0.66), vec3(0.42, 0.16, 0.13), coarse);
    float path = dz * (1.0 + 1.0 / max(-tr.y, 0.25));
    vec3 seen = exp(-sigma * path) * 0.85;
    body = mix(body, uShallowBank * uLight, (1.0 - smoothstep(0.5, 5.0, depthHere)) * 0.45 * (1.0 - coarse));
    // The bed only where some of its light comes back (in the river's channel, under some 5 m, none does).
    if (max(seen.r, max(seen.g, seen.b)) > 0.004) {
      vec3 bed = bedColour(bedXZ, coarse) * uLight;
#ifdef WATER_HIGH
      // Sunlit shallows: the caustics, fading with depth and under cloud.
      float sunUp = max(uSunDir.y, 0.0);
      // Murky river water spreads them out: fainter there than over the sea's sand.
      if (dz < 5.0 && uGlint * sunUp > 0.0) bed *= 1.0 + 3.0 * caustics(bedXZ) * mix(0.3, 1.0, coarse) * uGlint * sunUp * exp(-dz / 2.0) * smoothstep(0.02, 0.3, dz) * (1.0 - uCloud);
#endif
      body = body * (1.0 - seen) + bed * seen;
    }
  } else {
    body = mix(body, uShallowBank * uLight, (1.0 - smoothstep(4.0, 40.0, inWater)) * 0.55);
  }
  // Light through the thin crest of a steep wave, most when looking towards the sun through it.
  float crestLift = smoothstep(0.2, 0.9, h / max(f.r * 0.5, 0.02)) * steep;
  float towardSun = pow(max(dot(-viewDir, normalize(uSunDir)), 0.0), 3.0);
  body += uShallow * uLight * (0.45 + 0.8 * towardSun) * crestLift;
  // In a puff the surface is rougher, so it reflects less sky and reads darker; the edge of a puff is darker
  // still, as sailors see a gust line coming (strengths chosen for the eye, E).
  float edge = smoothstep(0.15, 0.45, puff) * (1.0 - smoothstep(0.55, 0.9, puff));
  vec3 col = mix(body, skyCol, fres * (1.0 - 0.6 * puff));
  col *= 1.0 - 0.3 * puff - 0.08 * edge;
  // The sun's glint: a microfacet (GGX) highlight. Fine ripples the pixel cannot show widen it into the long
  // glitter path a low sun lays across the water.
  vec3 L = normalize(uSunDir);
  vec3 H = normalize(L + viewDir);
  float NdotH = max(dot(n, H), 0.0);
  float NdotL = max(dot(n, L), 0.0);
  float a2 = rough * rough;
  float dd = NdotH * NdotH * (a2 - 1.0) + 1.0;
  float D = a2 / (3.14159 * dd * dd);
  float Fs = 0.02 + 0.98 * pow(1.0 - max(dot(H, viewDir), 0.0), 5.0);
  float spec = D * Fs * NdotL / (4.0 * max(facing, 0.05));
  col += uSunColor * (1.0 - exp(-spec * 0.12)) * 1.5 * uGlint;
  // The waterfront lamps at night (lamps.ts): the same highlight for each lamp, its light falling off with the
  // square of the distance; the waves' tilt draws each into a streak towards the viewer, as lights across a harbour.
  if (uLampLight.r > 0.0) {
    float lampSpec = 0.0;
    float la2 = max(rough, 0.06);
    la2 *= la2;
    for (int i = 0; i < 16; i++) {
      vec4 lp = uLamps[i];
      if (lp.w > 0.0) {
        vec3 Lv = lp.xyz - vWorld;
        float d2 = dot(Lv, Lv);
        vec3 Ll = Lv * inversesqrt(d2);
        vec3 Hl = normalize(Ll + viewDir);
        float nh = max(dot(n, Hl), 0.0);
        float ddl = nh * nh * (la2 - 1.0) + 1.0;
        float Fl = 0.02 + 0.98 * pow(1.0 - max(dot(Hl, viewDir), 0.0), 5.0);
        lampSpec += la2 / (3.14159 * ddl * ddl) * Fl * max(dot(n, Ll), 0.0) / (4.0 * max(facing, 0.05)) / d2;
      }
    }
    col += uLampLight * (1.0 - exp(-lampSpec * 400.0));
  }
  // Whitecaps: foam on compressed crests, as much as the modelled cover, broken up and streaked downwind.
  // A few per cent cover already reads as a sea of white horses, so the cover is mapped for the eye: none in a
  // light air, scattered white horses at about 10 kn, frequent ones from 15 kn, many at 20 kn and more
  // (Beaufort's descriptions; owner review, 5 Nov 2026: breaking waves when the weather calls for them).
  float near = exp(-dist / 450.0);
  float cover = clamp((sqrt(f.b) - 0.02) * 5.0, 0.0, 0.9);
  float crest = smoothstep(0.85, 0.15, jac) * smoothstep(0.0, 0.5, h / max(f.r * 0.5, 0.02));
  float breakup = noise(vWorld.xz * 0.35 + uComp[4].xy * uTime * 0.6) * 0.6 + noise(vWorld.xz * 1.7) * 0.4;
  float streaks = noise(vec2(dot(vWorld.xz, uComp[4].xy) * 0.08, dot(vWorld.xz, vec2(-uComp[4].y, uComp[4].x)) * 1.2));
  // Waves long enough to carry white horses (E: from about 6 m, all from 12 m): Start Bay's sea and the surf. The
  // river's chop (1-5 m long) breaks in flecks, so its crests only whiten, at most a third (E); at full strength
  // they read as scattered white blobs and spots (owner, 5 Nov 2026: "like a disco ball reflection").
  float longWaves = smoothstep(6.0, 12.0, f.g);
  float crestWhite = min(cover * 2.5, mix(0.35, 1.0, longWaves));
  float foam = clamp(crest * crestWhite * smoothstep(0.3, 0.7, breakup) + cover * 0.25 * smoothstep(0.62, 0.9, streaks) * steep, 0.0, 1.0);
  // White horses: the tops of crests that break, scattered over the sea as often as the cover says, each patch
  // a few metres across, drifting with the waves and coming and going over a few seconds (E: sizes and timing
  // for the eye). The sea folds too rarely in this wave model for the crest test above to show them alone.
  // Only where the waves are long enough to carry a patch that size (longWaves, above): drawn on the river's
  // chop as 5 m patches they were bigger than the waves themselves.
  float crestTop = smoothstep(0.2, 0.7, h / max(f.r * 0.5, 0.02));
  // Cells about 5 m across drift with the waves; a share of them breaks, each for a few seconds in every fifteen or
  // so, as a patch longer across the wave than along it, brightest on the crests. The share and the patches' size
  // from the modelled cover W (Monahan and O'Muircheartaigh's fraction of the sea that is white): drawn, the white
  // covers about 0.3% of the sea in force 3 ("scattered white horses"), 1.4% in force 4 ("fairly frequent"), 3.5%
  // in force 5 ("many"), 10% in force 6 ("white foam crests everywhere") and more in force 7: two to four times W
  // (E, by eye: a low eye sees the crests' faces and few of the troughs between, and the whole patch, breaking and
  // fading, against the threshold of Monahan's photographs).
  float pBreak = clamp((sqrt(f.b) - 0.015) * 9.0, 0.0, 1.0);
  float size = 1.0 + 1.5 * smoothstep(0.004, 0.035, f.b);
  vec2 hp = vWorld.xz * 0.2 - uComp[4].xy * uTime * 1.1;
  // A patch stays drawn while a cell spans at least three pixels across the line of sight (to 300-900 m); along it,
  // where a glancing view squeezes the patch to under a pixel, it is spread over its footprint and dimmed to match
  // (a filtered patch: a thin white streak far off, as in a photograph, not a flicker). Beyond, a soft whitening of
  // the same mean takes its place.
  float resolved = 1.0 - smoothstep(0.08, 0.25, across * 0.2);
  vec2 cellId = floor(hp);
  float r = fract(sin(dot(cellId, vec2(127.1, 311.7))) * 43758.5453);
  float phase = fract(r * 7.13 + uTime * 0.07);
  // The crest breaks over about a second, and its foam thins and fades over the next several.
  float alive = smoothstep(0.0, 0.05, phase) * (1.0 - smoothstep(0.2, 0.65, phase));
  float fresh = mix(1.0, 0.5, smoothstep(0.06, 0.35, phase));
  vec2 inCell = fract(hp) - 0.5;
  vec2 along = uComp[4].xy;
  vec2 acrossW = vec2(-along.y, along.x);
  // Broken white water, not a smooth blob: the patch's edge and inside torn by fine noise (on the Low water, the
  // crest foam's noise again, a lookup fewer).
#ifdef WATER_HIGH
  float lace = noise(vWorld.xz * 1.6 + uComp[4].xy * uTime * 0.4);
#else
  float lace = breakup;
#endif
  // The patch stays inside its cell (one cell is looked at a pixel; a patch running over its edge would be cut
  // square): it grows from 0.15 × 0.36 of a cell to 0.27 × 0.44 as the wind rises.
  float grow = (size - 1.0) / 1.5;
  float ra = 0.15 + 0.12 * grow;
  float rc = 0.36 + 0.08 * grow;
  float spread = 0.5 * alongF * 0.2;
  float cv = dot(vd, along);
  float ra2 = sqrt(ra * ra + spread * spread * cv * cv);
  float rc2 = sqrt(rc * rc + spread * spread * (1.0 - cv * cv));
  float ell = length(vec2(dot(inCell, along) / min(ra2, 0.4), dot(inCell, acrossW) / min(rc2, 0.4))) + 0.2 * (lace - 0.5);
  float blob = (1.0 - smoothstep(0.55, 1.0, ell)) * (ra * rc) / (ra2 * rc2) * (1.0 - smoothstep(0.42, 0.5, max(abs(inCell.x), abs(inCell.y))));
  float horse = step(r, pBreak) * alive * fresh * blob * (0.4 + 0.6 * crestTop) * smoothstep(0.2, 0.55, lace * 0.6 + breakup * 0.4);
  // Far off: the white horses' mean (their share, life and area), slowly varying, with no single patch.
  float farWhite = pBreak * 0.42 * 0.6 * ra * rc * 3.14 * 1.6 * smoothstep(0.2, 0.8, noise(vWorld.xz * 0.03 + uComp[4].xy * uTime * 0.02));
  // (The foam is dimmed with distance where it is drawn, below; a white horse stays bright.)
  float keepWhite = (0.55 + 0.45 * near) / max(0.3 + 0.7 * near, 1e-3);
  foam = max(foam, longWaves * mix(farWhite, horse * keepWhite, resolved));
  // Force 5 and up: the foam of broken crests drawn out downwind in streaks, long and narrow, more of them as the
  // wind rises ("foam blown in streaks" from force 7); each a little lace of white, not a line.
  float streakAmt = smoothstep(0.008, 0.05, f.b) * longWaves;
  if (streakAmt > 0.0) {
    vec2 sq = vec2(dot(vWorld.xz, along) * 0.025, dot(vWorld.xz, acrossW) * 0.9) - vec2(uTime * 0.05, 0.0);
    float sl = noise(sq) * 0.7 + noise(sq * vec2(2.0, 3.1) + 5.0) * 0.3;
    float streak = smoothstep(0.82 - 0.14 * streakAmt, 0.95, sl) * smoothstep(0.3, 0.7, lace);
    foam = max(foam, streakAmt * 0.7 * streak * mix(0.35, 1.0, resolved));
  }
  // The wash at the water's edge: a thin, broken line of foam where waves run up the shore (none on a calm
  // river: it grows with the wave height).
  if (onBed) {
    float A = runUp(f);
    // Only near the edge (the wash and the swash's front reach no deeper): the rest of the bed's water pays nothing.
    bool edge = depthHere < 0.15 + 1.5 * f.r + A && f.r > 0.03;
    float swash = edge ? swashShape(swashPhase(vPlanar, f)) : 0.5;
    if (edge) {
      float wash = (1.0 - smoothstep(0.02, 0.15 + 1.5 * f.r, depthHere)) * step(-0.05, depthHere) * smoothstep(0.03, 0.25, f.r);
      float lap = noise(vPlanar * 1.4 + vec2(uTime * 0.35, -uTime * 0.2)) + 0.35 * sin(uTime * 1.2 + dot(vPlanar, vec2(0.21, 0.17)));
      foam = max(foam, wash * (0.6 + 0.4 * swash) * smoothstep(0.45, 0.95, lap));
      // The swash's front: a line of foam where the run-up's water thins to nothing, up the beach as it rises and
      // back as it drains, laced on the way down.
      float thin = depthHere + vSwash;
      float front = (1.0 - smoothstep(0.0, 0.03 + 0.5 * A, thin)) * step(0.0, thin) * smoothstep(0.03, 0.2, f.r);
      float laceS = noise(vPlanar * 2.3 + vec2(0.0, uTime * 0.15));
      foam = max(foam, front * mix(0.85, smoothstep(0.35, 0.75, laceS), smoothstep(0.3, 0.6, swash)));
    }
#ifdef WATER_HIGH
    // Against rock (the cliffs and ledges of the coast, boulders, the islets) the waves surge up and fall back white:
    // foam round the rocks' feet, reaching further out with each wave's surge. Grows with the waves: none on a calm
    // day, a ring of white round the rocks in a Start Bay swell.
    if (uSurfBox.z > 0.0 && f.r > 0.1) {
      vec2 suv = (vec2(vPlanar.x, -vPlanar.y) - uSurfBox.xy) / uSurfBox.zw;
      float rockNear = (suv.x > 0.0 && suv.y > 0.0 && suv.x < 1.0 && suv.y < 1.0) ? texture2D(uSurf, suv).r : 0.0;
      if (rockNear > 0.0) {
        if (!edge) swash = swashShape(swashPhase(vPlanar, f));
        float boil = noise(vPlanar * 0.9 + vec2(uTime * 0.2, 0.0)) * 0.6 + noise(vPlanar * 3.7 - vec2(0.0, uTime * 0.3)) * 0.4;
        float reach = rockNear * (0.55 + 0.45 * swash);
        foam = max(foam, smoothstep(0.1, 0.6, f.r) * smoothstep(0.15, 0.5, reach) * smoothstep(0.7 - 0.55 * reach, 0.92, boil + 0.25 * reach));
      }
    }
#endif
  }
#ifdef WAKE_MAP
  // The wakes' foam, broken into bubbles and streaks anchored to the water.
  // Three octaves on rotated grids (one grid thresholded shows its squares), the finest smallest bubbles.
  vec2 q1 = mat2(0.80, -0.60, 0.60, 0.80) * vPlanar;
  vec2 q2 = mat2(0.34, 0.94, -0.94, 0.34) * vPlanar;
  float wBreak = noise(q1 * 1.6) * 0.5 + noise(q2 * 4.1 + 7.0) * 0.3 + noise(q1.yx * 10.3 + 3.0) * 0.2;
  foam = max(foam, 0.8 * wake.r * smoothstep(0.45 - 0.35 * wake.r, 0.9, wBreak + 0.25 * wake.r));
#endif
  foam = max(foam, streamFoam);
  col = mix(col, vec3(0.92, 0.95, 0.96) * (0.35 + 0.65 * uLight), foam * (0.3 + 0.7 * near));
  float fog = 1.0 - exp(-pow(uFogDensity * dist, 2.0));
  gl_FragColor = vec4(mix(col, uFogColor, fog), 1.0);
  #include <colorspace_fragment>
}
`;

/** After the opaque scene and the boats' water masks (WATER_MASK_ORDER), so the stencil is set when it is drawn. */
const WATER_ORDER = WATER_MASK_ORDER + 1;

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** crestQ (SEA_COMMON) on the CPU. */
const crestQ = (steepness: number) => 0.25 + 0.65 * smooth(0.02, 0.09, steepness);

/** Concentric rings, dense near the centre (0.4 m) and sparse at the edge: the camera sits at the centre. */
function polarGrid(rings: number, segments: number, r0: number, r1: number): THREE.BufferGeometry {
  const pos: number[] = [0, 0, 0];
  const idx: number[] = [];
  for (let j = 0; j < rings; j++) {
    const r = r0 * Math.pow(r1 / r0, j / (rings - 1));
    for (let i = 0; i < segments; i++) {
      const a = (i / segments) * Math.PI * 2;
      pos.push(Math.cos(a) * r, 0, Math.sin(a) * r);
    }
  }
  for (let i = 0; i < segments; i++) idx.push(0, 1 + ((i + 1) % segments), 1 + i);
  for (let j = 0; j < rings - 1; j++) {
    for (let i = 0; i < segments; i++) {
      const a = 1 + j * segments + i;
      const b = 1 + j * segments + ((i + 1) % segments);
      idx.push(a, b, a + segments, b, b + segments, a + segments);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  // The shader works out the waves' normals itself; a flat one here is for passes that draw the scene with a
  // stock material (the ambient occlusion's normals, post.ts), where a missing normal reads as fully occluded.
  const nor = new Float32Array(pos.length);
  for (let i = 1; i < nor.length; i += 3) nor[i] = 1;
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setIndex(idx);
  return geo;
}

export class Water {
  readonly mesh: THREE.Mesh;
  /** Flat, very large plane beyond the detailed mesh (same shader), so the horizon is water, not seabed. */
  readonly farMesh: THREE.Mesh;
  private readonly material: THREE.ShaderMaterial;
  /** The window's knots' records (knot (ti, tj) at ((tj·KN) + ti)·KNOT_SLOTS), as the texture holds them. */
  private readonly knotData = new Float32Array(KN * KN * KNOT_SLOTS);
  private readonly texData = new Uint16Array(TILES * KN * KN * 4);
  private readonly fieldTex: THREE.DataTexture;
  /** The window's first knot (east, north index); NaN before the first fill. */
  private knotI = NaN;
  private knotJ = NaN;
  /** A window being filled over several frames (first knot, records, next knot). */
  private pending?: { i0: number; j0: number; data: Float32Array; next: number; t: number };
  private lastRefresh = -Infinity;
  /** The wave field drawn: the run's, or one from the wind alone when the run has none (fallback). */
  private field?: WaveField;
  private fallback?: WaveField;
  private fallbackLocal: LocalWaves = { seaHs: 0.1, seaPeakL: 4, swellHs: 0, whitecaps: 0, steepness: 0.02 };
  private fallbackDir = NaN;
  /** The sim time the waves are drawn at (s). */
  private waveTime = 0;
  private readonly slotScratch = new Float64Array(KNOT_SLOTS);

  constructor(sunDir: THREE.Vector3, fogColor: THREE.Color, fogDensity: number) {
    // Half floats: filterable on every WebGL2 device (32-bit float filtering is an extension some phones lack).
    this.fieldTex = new THREE.DataTexture(this.texData, TILES * KN, KN, THREE.RGBAFormat, THREE.HalfFloatType);
    this.fieldTex.magFilter = THREE.LinearFilter;
    this.fieldTex.minFilter = THREE.LinearFilter;
    this.fieldTex.wrapS = this.fieldTex.wrapT = THREE.ClampToEdgeWrapping;
    this.fieldTex.needsUpdate = true;
    this.material = new THREE.ShaderMaterial({
      vertexShader: vertex,
      fragmentShader: fragment,
      uniforms: {
        uTime: { value: 0 },
        uComp: { value: Array.from({ length: N_COMP }, () => new THREE.Vector4(1, 0, 1, 0)) },
        uWaveOrigin: { value: new THREE.Vector2() },
        uField: { value: this.fieldTex },
        uFieldKnot: { value: new THREE.Vector2() },
        uSunDir: { value: sunDir.clone().normalize() },
        uSunColor: { value: new THREE.Color(1, 0.96, 0.85) },
        uCloud: { value: 0 },
        uWindTo: { value: new THREE.Vector2(0, -1) },
        uRipA: { value: Array.from({ length: N_RIP }, () => new THREE.Vector4()) },
        uRipB: { value: Array.from({ length: N_RIP }, () => new THREE.Vector4()) },
        uRipCount: { value: N_RIP },
        envMap: { value: null },
        uFlash: { value: 0 },
        uLamps: { value: Array.from({ length: 16 }, () => new THREE.Vector4()) },
        uLampLight: { value: new THREE.Color(0, 0, 0) },
        // The estuary's green-teal (the owner's photographs from above, and the satellite picture's water).
        uDeep: { value: new THREE.Color(0x0f3a36) },
        uShallow: { value: new THREE.Color(0x2a6c62) },
        uShallowBank: { value: new THREE.Color(0x3d8273) },
        uSky: { value: new THREE.Color(0x6a9ccf) },
        uHorizon: { value: new THREE.Color(0xc9dbe6) },
        uFogColor: { value: fogColor.clone() },
        uFogDensity: { value: fogDensity },
        uRipple: { value: 0.35 },
        uGlint: { value: 1 },
        uLight: { value: 1 },
        uPuffs: { value: Array.from({ length: 16 }, () => new THREE.Vector4(0, 0, 1, 0)) },
        uMask: { value: null },
        uMaskBox: { value: new THREE.Vector4(0, 0, 0, 0) },
        uBed: { value: null },
        uBedBox: { value: new THREE.Vector4(0, 0, 0, 0) },
        uWaterLevel: { value: 0 },
        uReflect: { value: null },
        uReflectMatrix: { value: new THREE.Matrix4() },
        uReflectOn: { value: 0 },
        uRain: { value: 0 },
        uCompL: { value: Array.from({ length: N_COMP }, () => new THREE.Vector2(1, 2)) },
        uPixelAngle: { value: 0.001 },
        uWake: { value: null },
        uWakeH: { value: null },
        uWakeBox: { value: new THREE.Vector4(0, 0, 1, 1) },
        // Estuary mud and sand seen through a little water (E).
        uBedColour: { value: new THREE.Color(0x6a6440) },
        uSeaward: { value: new THREE.Vector2(0, 0) },
        uSurf: { value: null },
        uSurfBox: { value: new THREE.Vector4(0, 0, 0, 0) },
      },
      defines: { WATER_HIGH: 1 },
      // Not drawn where a boat's deck mask marked the stencil (inside the hulls: squibModel.ts).
      stencilWrite: true,
      stencilRef: 1,
      stencilFunc: THREE.NotEqualStencilFunc,
      stencilFail: THREE.KeepStencilOp,
      stencilZFail: THREE.KeepStencilOp,
      stencilZPass: THREE.KeepStencilOp,
    });
    this.mesh = new THREE.Mesh(polarGrid(170, 200, 0.4, 1800), this.material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = WATER_ORDER;
    this.mesh.name = 'water';
    const far = new THREE.PlaneGeometry(40000, 40000, 1, 1);
    far.rotateX(-Math.PI / 2);
    this.farMesh = new THREE.Mesh(far, this.material);
    // Beyond the near mesh (1.8 km), below the deepest trough so it never shows through the near sea.
    this.farMesh.position.y = -4;
    this.farMesh.frustumCulled = false;
    this.farMesh.renderOrder = WATER_ORDER;
    this.farMesh.name = 'water-far';
    this.setWind(5, 0);
  }

  /**
   * The wind-ripple trains: wavelengths from 0.12 m up (finer steps with detailed water), directions within
   * about ±80° of the wind (short-crested), capillary-gravity speeds; fixed pseudo-random jitter (E).
   */
  private setRipples(): void {
    const u = this.material.uniforms;
    const high = !!(this.material.defines as Record<string, unknown>).WATER_HIGH;
    const w = u.uWindTo!.value as THREE.Vector2;
    const A = u.uRipA!.value as THREE.Vector4[];
    const B = u.uRipB!.value as THREE.Vector4[];
    const frac = (x: number) => x - Math.floor(x);
    // Simple water draws every other train of the detailed spectrum (seven of thirteen, the same jittered wavelengths
    // and spread of directions). It drew five at regular steps (0.12 m × 2.2ⁿ, no jitter) before: the longest train
    // then showed as parallel stripes across Start Bay at the lowest preset (package C, 21 Nov 2026).
    const pick = high ? Array.from({ length: N_RIP }, (_, i) => i) : LOW_RIPPLES;
    const count = pick.length;
    for (let j = 0; j < N_RIP; j++) {
      const i = pick[j] ?? j;
      const lambda = 0.12 * Math.pow(1.3, i) * (0.85 + 0.3 * frac(Math.sin(i * 78.233) * 43758.5453));
      const ang = (frac(Math.sin(i * 12.9898 + 4.1) * 43758.5453) - 0.5) * 2.8;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const k = (2 * Math.PI) / lambda;
      A[j]!.set(w.x * ca - w.y * sa, w.x * sa + w.y * ca, lambda, 0.075 * Math.pow(lambda / 3, 0.2));
      B[j]!.set(k, Math.sqrt(G * k + 7.4e-5 * k * k * k), i * 1.7, 0);
    }
    u.uRipCount!.value = count;
  }

  /** The wave uniforms (the same objects), for things drawn on the surface that must move with it. */
  /** Rain on the water (mm/h): rings where the drops land, a duller sheen. */
  setRain(mmH: number): void {
    this.material.uniforms.uRain!.value = Math.min(1, Math.max(0, mmH / 8));
  }

  /** Draw the boats' wakes from the wake map (src/render/wakeMap.ts); undefined: none (the trails draw themselves). */
  setWakeMap(map: { uniforms: { uWake: THREE.IUniform; uWakeH: THREE.IUniform; uWakeBox: THREE.IUniform } } | undefined): void {
    const u = this.material.uniforms;
    const d = this.material.defines as Record<string, unknown>;
    if (map) {
      // The map's own uniform objects: it swaps its textures each frame.
      u.uWake = map.uniforms.uWake;
      u.uWakeH = map.uniforms.uWakeH;
      u.uWakeBox = map.uniforms.uWakeBox;
    }
    if (!!d.WAKE_MAP === !!map) return;
    if (map) d.WAKE_MAP = 1;
    else delete d.WAKE_MAP;
    this.material.needsUpdate = true;
  }

  /** The stream map (src/render/streamMap.ts): its lines on the water (the High water only); undefined: none. */
  setStreamMap(map: { uniforms: { uStream: THREE.IUniform; uStreamBox: THREE.IUniform } } | undefined): void {
    const u = this.material.uniforms;
    const d = this.material.defines as Record<string, unknown>;
    if (map) {
      u.uStream = map.uniforms.uStream;
      u.uStreamBox = map.uniforms.uStreamBox;
    }
    if (!!d.STREAM_MAP === !!map) return;
    if (map) d.STREAM_MAP = 1;
    else delete d.STREAM_MAP;
    this.material.needsUpdate = true;
  }

  get streamMapOn(): boolean {
    return !!(this.material.defines as Record<string, unknown>).STREAM_MAP;
  }

  get wakeMapOn(): boolean {
    return !!(this.material.defines as Record<string, unknown>).WAKE_MAP;
  }

  get seaUniforms(): Record<'uTime' | 'uComp' | 'uWaveOrigin' | 'uField' | 'uFieldKnot', THREE.IUniform> {
    const u = this.material.uniforms;
    return { uTime: u.uTime!, uComp: u.uComp!, uWaveOrigin: u.uWaveOrigin!, uField: u.uField!, uFieldKnot: u.uFieldKnot! };
  }

  /**
   * Detail: 'high' reflects the sky's own light (the environment map, when there is one) and draws thirteen ripple
   * trains; 'low' a sky gradient and five trains.
   */
  setDetail(detail: 'low' | 'high'): void {
    const d = this.material.defines as Record<string, unknown>;
    const want = detail === 'high';
    if (!!d.WATER_HIGH === want) return;
    if (want) d.WATER_HIGH = 1;
    else delete d.WATER_HIGH;
    this.setRipples();
    this.setEnv(want ? this.env : null, true);
    this.setReflection(this.reflectTex);
    this.material.needsUpdate = true;
  }

  private env: THREE.Texture | null = null;
  private reflectTex: THREE.Texture | null = null;
  /** How calm the wind leaves the surface for reflections (0 … 1), from setWind. */
  private calm = 1;

  /**
   * The scene mirrored in the water (reflection.ts), or null for none: only with detailed water. Its matrix is
   * the same object every frame.
   */
  setReflection(tex: THREE.Texture | null, matrix?: THREE.Matrix4): void {
    this.reflectTex = tex;
    const d = this.material.defines as Record<string, unknown>;
    const want = !!tex && !!d.WATER_HIGH;
    this.material.uniforms.uReflect!.value = want ? tex : null;
    if (matrix) this.material.uniforms.uReflectMatrix!.value = matrix;
    if (!!d.PLANAR_REFLECT === want) return;
    if (want) d.PLANAR_REFLECT = 1;
    else delete d.PLANAR_REFLECT;
    this.material.needsUpdate = true;
  }

  /** Whether reflections would show at all now (calm enough, detailed water): the pass is skipped otherwise. */
  get reflectionWanted(): boolean {
    return !!(this.material.defines as Record<string, unknown>).PLANAR_REFLECT && this.calm > 0.01;
  }

  /** This frame's reflection was drawn (or not): the water shows it only when it was. */
  reflectionDrawn(drawn: boolean): void {
    this.material.uniforms.uReflectOn!.value = drawn ? this.calm : 0;
  }

  /**
   * The sky's light to reflect: a PMREM (cube UV) texture of the sky, or null for the gradient. Its size sets
   * the lookup's constants, as three.js does for its own materials.
   */
  setEnv(tex: THREE.Texture | null, keep = false): void {
    if (!keep) this.env = tex;
    const d = this.material.defines as Record<string, unknown>;
    const use = !!tex && !!d.WATER_HIGH;
    const h = (tex?.image as { height?: number } | undefined)?.height ?? 0;
    this.material.uniforms.envMap!.value = use ? tex : null;
    const maxMip = h ? Math.log2(h) - 2 : 0;
    const want = use && h ? { SKY_ENV: 1, ENVMAP_TYPE_CUBE_UV: 1, CUBEUV_TEXEL_WIDTH: 1 / (3 * Math.max(Math.pow(2, maxMip), 7 * 16)), CUBEUV_TEXEL_HEIGHT: 1 / h, CUBEUV_MAX_MIP: `${maxMip}.0` } : {};
    const same = !!d.SKY_ENV === !!want.SKY_ENV && d.CUBEUV_TEXEL_HEIGHT === (want as { CUBEUV_TEXEL_HEIGHT?: number }).CUBEUV_TEXEL_HEIGHT;
    if (same) return;
    for (const k of ['SKY_ENV', 'ENVMAP_TYPE_CUBE_UV', 'CUBEUV_TEXEL_WIDTH', 'CUBEUV_TEXEL_HEIGHT', 'CUBEUV_MAX_MIP']) delete d[k];
    Object.assign(d, want);
    this.material.needsUpdate = true;
  }

  /** Draw the water only near tidal water (the River Dart's mask), or everywhere (undefined). */
  setMask(mask: { texture: THREE.Texture; box: THREE.Vector4 } | undefined): void {
    const u = this.material.uniforms;
    u.uMask!.value = mask?.texture ?? null;
    (u.uMaskBox!.value as THREE.Vector4).copy(mask?.box ?? new THREE.Vector4(0, 0, 0, 0));
  }

  /**
   * The bed and ground elevation grid (m ODN; rows south to north, cell-centred), uploaded once as a texture:
   * the water's colour then follows its depth at every tide. Undefined removes it.
   */
  setBed(g: { e0: number; n0: number; cell: number; nx: number; ny: number; values: Float32Array } | undefined): void {
    const u = this.material.uniforms;
    (u.uBed!.value as THREE.Texture | null)?.dispose();
    if (!g) {
      u.uBed!.value = null;
      (u.uBedBox!.value as THREE.Vector4).set(0, 0, 0, 0);
      return;
    }
    // 8 bits over ±12 m ODN (9 cm steps): every depth at which the bed can show, filtered on any GPU. (A
    // half-float texture stopped the scenery drawing under a software renderer.)
    const bytes = new Uint8Array(g.values.length);
    for (let i = 0; i < bytes.length; i++) bytes[i] = Math.round(Math.min(1, Math.max(0, (g.values[i]! - BED_MIN) / (BED_MAX - BED_MIN))) * 255);
    const tex = new THREE.DataTexture(bytes, g.nx, g.ny, THREE.RedFormat, THREE.UnsignedByteType);
    tex.unpackAlignment = 1;
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearFilter;
    tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.needsUpdate = true;
    u.uBed!.value = tex;
    (u.uBedBox!.value as THREE.Vector4).set(g.e0, g.n0, g.nx * g.cell, g.ny * g.cell);
  }

  /** Where the waves break white against rock (coastRocks.ts surfMask); undefined: nowhere. */
  setSurf(m: { e0: number; n0: number; cell: number; nx: number; ny: number; values: Uint8Array } | undefined): void {
    const u = this.material.uniforms;
    (u.uSurf!.value as THREE.Texture | null)?.dispose();
    if (!m) {
      u.uSurf!.value = null;
      (u.uSurfBox!.value as THREE.Vector4).set(0, 0, 0, 0);
      return;
    }
    const tex = new THREE.DataTexture(m.values, m.nx, m.ny, THREE.RedFormat, THREE.UnsignedByteType);
    tex.unpackAlignment = 1;
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearFilter;
    tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.needsUpdate = true;
    u.uSurf!.value = tex;
    (u.uSurfBox!.value as THREE.Vector4).set(m.e0, m.n0, m.nx * m.cell, m.ny * m.cell);
  }

  /**
   * Where the bed turns from mud to sand and shingle (northings, m: from `fromN` to fully at `fullN`, towards the
   * sea), and the water clears; undefined: mud everywhere.
   */
  setSeaward(s: { fromN: number; fullN: number } | undefined): void {
    (this.material.uniforms.uSeaward!.value as THREE.Vector2).set(s?.fromN ?? 0, s?.fullN ?? 0);
  }

  /** The tide (m ODN): the water's depth over the bed. */
  setWaterLevel(odn: number): void {
    this.material.uniforms.uWaterLevel!.value = odn;
  }

  /** The haze's colour (changes as the camera turns when the atmosphere follows the sky). */
  setFogColour(c: THREE.Color): void {
    (this.material.uniforms.uFogColor!.value as THREE.Color).copy(c);
  }

  /**
   * The waterfront lamps nearest the camera (lamps.ts nearest: x, height above the water, z, 1 per lamp) and how far
   * they are lit (0 by day … 1 at night): their light streaked across the water.
   */
  setLamps(lamps: Float32Array, on: number): void {
    const u = this.material.uniforms.uLamps!.value as THREE.Vector4[];
    for (let i = 0; i < u.length; i++) u[i]!.fromArray(lamps, i * 4);
    (this.material.uniforms.uLampLight!.value as THREE.Color).setRGB(1, 0.72, 0.4).multiplyScalar(1.4 * on);
  }

  /** A lightning flash (0 … 1): the reflected sky brightens for a moment. */
  setFlash(level: number): void {
    this.material.uniforms.uFlash!.value = level;
  }

  setFog(density: number): void {
    this.material.uniforms.uFogDensity!.value = density;
  }

  /**
   * The sky the water reflects and the light on it: sun direction, fog, cloud cover (greys the reflected sky),
   * daylight (0 night … 1 day) and the strength of the sun's glint (0 when the sun is hidden).
   */
  setSky(o: { sunDir: THREE.Vector3; fogColor: THREE.Color; fogDensity: number; cloud: number; day: number; glint: number; sunColor?: THREE.Color; gloom?: number }): void {
    const u = this.material.uniforms;
    if (o.sunColor) (u.uSunColor!.value as THREE.Color).copy(o.sunColor);
    u.uCloud!.value = o.cloud;
    (u.uSunDir!.value as THREE.Vector3).copy(o.sunDir).normalize();
    (u.uFogColor!.value as THREE.Color).copy(o.fogColor);
    u.uFogDensity!.value = o.fogDensity;
    // Colours are linear here; the output's sRGB encoding lifts dark values, so night needs a low floor.
    // A thunderstorm's darker day (scene.ts gloom) dims it too.
    const light = (0.012 + 0.988 * o.day * o.day) * (o.gloom ?? 1);
    (u.uSky!.value as THREE.Color).setHex(0x75a0c4).lerp(new THREE.Color(0x6f777c), o.cloud).multiplyScalar(light);
    (u.uHorizon!.value as THREE.Color).setHex(0xc9dbe6).lerp(new THREE.Color(0x8e979c), o.cloud).multiplyScalar(light);
    u.uGlint!.value = o.glint;
    u.uLight!.value = light * (1 - 0.3 * o.cloud);
  }

  /** The light on the water (0 at night … 1 in full daylight): foam and spray are lit alike. */
  get light(): number {
    return this.material.uniforms.uLight!.value as number;
  }

  /**
   * Up to 16 puffs from the cue state (north, east in metres; strength as the wind model adds it), without allocating:
   * Three.js x = east, z = −north (src/render/frames.ts nedToThree).
   */
  setPuffsNE(puffs: readonly { n: number; e: number; radius: number; strength: number }[]): void {
    const u = this.material.uniforms.uPuffs!.value as THREE.Vector4[];
    for (let i = 0; i < u.length; i++) {
      const p = puffs[i];
      if (p) u[i]!.set(p.e, -p.n, p.radius, p.strength);
      else u[i]!.w = 0;
    }
  }

  /** The puffs the shader draws now, back in north/east (tests: they must match the wind model's). */
  drawnPuffs(): { n: number; e: number; radius: number; strength: number }[] {
    return (this.material.uniforms.uPuffs!.value as THREE.Vector4[]).filter((v) => v.w > 0).map((v) => ({ n: -v.y, e: v.x, radius: v.z, strength: v.w }));
  }

  /** Up to 16 puffs as (x, z, radius, strength) in Three.js world coordinates. */
  setPuffs(puffs: { x: number; z: number; radius: number; strength: number }[]): void {
    const u = this.material.uniforms.uPuffs!.value as THREE.Vector4[];
    for (let i = 0; i < u.length; i++) {
      const p = puffs[i];
      if (p) u[i]!.set(p.x, p.z, p.radius, p.strength);
      else u[i]!.w = 0;
    }
  }

  /**
   * Fine ripples follow the wind; without a sea state (no sampler) this also sets a plausible uniform sea
   * from the wind alone (TWS m/s, FROM direction twd, compass radians).
   */
  setWind(twsMs: number, twdFrom: number): void {
    const s = Math.min(1, twsMs / 10);
    this.material.uniforms.uRipple!.value = 0.15 + 0.5 * s;
    // Reflections: clear in a light air, broken by a sailing breeze, gone by about 14 kn (E, for the eye).
    const r = 0.15 + 0.5 * s;
    const t = Math.min(1, Math.max(0, (r - 0.33) / (0.5 - 0.33)));
    this.calm = 1 - t * t * (3 - 2 * t);
    // The ripples run downwind (Three.js xz of the compass direction the wind blows to).
    (this.material.uniforms.uWindTo!.value as THREE.Vector2).set(Math.sin(twdFrom + Math.PI), -Math.cos(twdFrom + Math.PI));
    this.setRipples();
    // Without the run's wave field (a uniform scenario), a plausible sea from the wind alone.
    const hs = 0.04 + 0.3 * s * s;
    const l = 3 + 10 * s;
    this.fallbackLocal = { seaHs: hs, seaPeakL: l, swellHs: 0, whitecaps: 0.01 * s, steepness: hs / l };
    const dirTo = twdFrom + Math.PI;
    if (!(Math.abs(Math.atan2(Math.sin(dirTo - this.fallbackDir), Math.cos(dirTo - this.fallbackDir))) < 0.2)) {
      this.fallbackDir = dirTo;
      this.fallback = new WaveField(dirTo, undefined, () => this.fallbackLocal);
    }
    if (this.field && this.field === this.fallback) this.resetField();
  }

  /**
   * Keep the knot window round the camera up to date from the wave field at sim time t (the run's, or the fallback from
   * the wind). The first fill is immediate; after that, when the camera has moved or every few seconds, a new window is
   * filled a few knots a frame and swapped in whole. The phases are set for time t every frame.
   */
  updateWaves(runField: WaveField | undefined, t: number, camX: number, camZ: number, now: number): void {
    const field = runField ?? this.fallback!;
    if (field !== this.field) {
      this.field = field;
      this.resetField();
    }
    const i0 = Math.round(camX / KNOT_M) - KN / 2;
    const j0 = Math.round(-camZ / KNOT_M) - KN / 2;
    const fill = (p: { i0: number; j0: number; data: Float32Array; t: number }, from: number, to: number) => {
      for (let k = from; k < to; k++) field.knot(p.t, p.i0 + (k % KN), p.j0 + Math.floor(k / KN), p.data, k * KNOT_SLOTS);
    };
    const total = KN * KN;
    if (Number.isNaN(this.knotI)) {
      const p = { i0, j0, data: this.knotData, t };
      fill(p, 0, total);
      this.swapIn(i0, j0);
      this.lastRefresh = now;
    } else {
      const moved = Math.abs(i0 - this.knotI) > 6 || Math.abs(j0 - this.knotJ) > 6;
      if (!this.pending && (moved || now - this.lastRefresh > 4)) this.pending = { i0, j0, data: new Float32Array(total * KNOT_SLOTS), next: 0, t };
      const p = this.pending;
      if (p) {
        const to = Math.min(total, p.next + 96);
        fill(p, p.next, to);
        p.next = to;
        if (to >= total) {
          this.knotData.set(p.data);
          this.pending = undefined;
          this.lastRefresh = now;
          this.swapIn(p.i0, p.j0);
        }
      }
    }
    this.setWaveTime(t);
  }

  /** The components' phases at time t, referred to the window's first knot (double precision here, small numbers on the GPU). */
  private setWaveTime(t: number): void {
    this.waveTime = t;
    const comps = this.field?.components;
    if (!comps || Number.isNaN(this.knotI)) return;
    const e0 = this.knotI * KNOT_M;
    const n0 = this.knotJ * KNOT_M;
    const u = this.material.uniforms.uComp!.value as THREE.Vector4[];
    const ul = this.material.uniforms.uCompL!.value as THREE.Vector2[];
    for (let i = 0; i < N_COMP; i++) {
      const c = comps[i]!;
      const ph = c.phase + c.k * (c.dn * n0 + c.de * e0) - c.omega * t;
      u[i]!.set(c.de, -c.dn, c.k, ph - 2 * Math.PI * Math.floor(ph / (2 * Math.PI)));
      const lambda = (2 * Math.PI) / c.k;
      ul[i]!.set(0.15 * lambda, 0.5 * lambda);
    }
    (this.material.uniforms.uWaveOrigin!.value as THREE.Vector2).set(e0, -n0);
  }

  /** New conditions (a restart): the next frame fills the whole window at once from the new sea. */
  resetField(): void {
    this.knotI = this.knotJ = NaN;
    this.pending = undefined;
  }

  /** The window's records into the texture (half floats, tile by tile), the window starting at knot (i0, j0). */
  private swapIn(i0: number, j0: number): void {
    this.knotI = i0;
    this.knotJ = j0;
    const d = this.knotData;
    const out = this.texData;
    const toHalf = THREE.DataUtils.toHalfFloat;
    const row = TILES * KN * 4;
    for (let tj = 0; tj < KN; tj++) {
      for (let ti = 0; ti < KN; ti++) {
        const src = (tj * KN + ti) * KNOT_SLOTS;
        for (let tile = 0; tile < TILES; tile++) {
          const dst = tj * row + (tile * KN + ti) * 4;
          for (let c = 0; c < 4; c++) out[dst + c] = toHalf(d[src + tile * 4 + c]!);
        }
      }
    }
    (this.material.uniforms.uFieldKnot!.value as THREE.Vector2).set(i0, j0);
    this.fieldTex.needsUpdate = true;
  }

  update(time: number, camera: THREE.Camera, bufferHeight = 720): void {
    this.material.uniforms.uTime!.value = time;
    const fov = (camera as THREE.PerspectiveCamera).isPerspectiveCamera ? (camera as THREE.PerspectiveCamera).fov : 55;
    this.material.uniforms.uPixelAngle!.value = (2 * Math.tan(((fov * Math.PI) / 180) / 2)) / Math.max(1, bufferHeight);
    this.mesh.position.set(camera.position.x, 0, camera.position.z);
    this.farMesh.position.x = camera.position.x;
    this.farMesh.position.z = camera.position.z;
  }

  /** A knot record at a world point (bilinear, as the GPU samples the window; the field itself outside the window). */
  private slotsAt(x: number, z: number): Float64Array {
    const out = this.slotScratch;
    const e = x;
    const n = -z;
    const px = e / KNOT_M - this.knotI;
    const py = n / KNOT_M - this.knotJ;
    if (!(px >= 0.5 && py >= 0.5 && px <= KN - 0.5 && py <= KN - 0.5)) {
      if (this.field) return this.field.knotsAt(this.waveTime, n, e, out);
      out.fill(0);
      return out;
    }
    const fx = px - 0.5;
    const fy = py - 0.5;
    const i = Math.min(KN - 2, Math.floor(fx));
    const j = Math.min(KN - 2, Math.floor(fy));
    const tx = fx - i;
    const ty = fy - j;
    const d = this.knotData;
    const a = (j * KN + i) * KNOT_SLOTS;
    const b = a + KNOT_SLOTS;
    const c = a + KN * KNOT_SLOTS;
    const dd = c + KNOT_SLOTS;
    for (let k = 0; k < KNOT_SLOTS; k++) out[k] = (d[a + k]! * (1 - tx) + d[b + k]! * tx) * (1 - ty) + (d[c + k]! * (1 - tx) + d[dd + k]! * tx) * ty;
    return out;
  }

  /** The sea state the water is drawn with at a world point: total Hs, peak wavelength, whitecaps, steepness. */
  seaAt(x: number, z: number): { hs: number; wavelength: number; whitecaps: number; steepness: number } {
    const s = this.slotsAt(x, z);
    return { hs: s[KNOT_HS]!, wavelength: s[KNOT_PEAK_L]!, whitecaps: s[KNOT_WHITECAPS]!, steepness: s[KNOT_STEEPNESS]! };
  }

  /**
   * The drawn surface's height at a world point (x, z), at the time the waves are drawn (for floating objects and the
   * boats' heave and pitch): the vertices are displaced sideways as well as up (Gerstner), so the point whose displaced
   * position is (x, z) is found first (x₀ = x − D(x₀), a few fixed-point steps), then its height.
   */
  heightAt(x: number, z: number): number {
    const comps = this.field?.components;
    if (!comps || Number.isNaN(this.knotI)) return 0;
    const s = this.slotsAt(x, z);
    let ka = 0;
    for (let i = 0; i < N_COMP; i++) ka += comps[i]!.k * s[i]!;
    const chop = Math.min(CHOP, crestQ(s[KNOT_STEEPNESS]!) / Math.max(ka, 1e-4));
    const t = this.waveTime;
    let e0 = x;
    let n0 = -z;
    for (let it = 0; it < 4; it++) {
      let de = 0;
      let dn = 0;
      for (let i = 0; i < N_COMP; i++) {
        const a = s[i]!;
        if (a < 1e-4) continue;
        const c = comps[i]!;
        const w = chop * a * Math.cos(c.k * (c.dn * n0 + c.de * e0) - c.omega * t + c.phase);
        de += w * c.de;
        dn += w * c.dn;
      }
      e0 = x - de;
      n0 = -z - dn;
    }
    let h = 0;
    for (let i = 0; i < N_COMP; i++) {
      const a = s[i]!;
      if (a < 1e-4) continue;
      const c = comps[i]!;
      h += a * Math.sin(c.k * (c.dn * n0 + c.de * e0) - c.omega * t + c.phase);
    }
    return h;
  }
}
