import * as THREE from 'three';
import { noiseTile } from './noiseTile';

/**
 * Gull Britannia: (patina) what sixty wet years and a coal fire in every grate do to a town, and what its window panes
 * show, in one piece that every shader of a wall, a roof or a landmark's stone shares (the houses': fabric/facade.ts and
 * roofs.ts; the landmarks' kits: landmarks.ts and landmarks67/surfaces.ts; the quay walls: quays.ts). Colour, roughness and
 * the normal only: nothing here moves a vertex, nothing is solid, and nothing changes of itself.
 *
 * To take part, a material calls `patinaUniforms(shader)` in its `onBeforeCompile`, puts `PATINA_PARS_GLSL` before its own
 * functions, reads the one tile of noise (noiseTile.ts) by its own place in metres, and uses:
 *   stoneAge(…)    a stone's lichen, its dark runs and pale ones, green to the north, orange by the sea
 *   paneLight(…)   what a pane mirrors: the sky by `skylight.ts`'s own table, the houses over the way, the river
 *   paneFresnel(…) how much of it, by the angle
 *   uWet           how wet the town is (0 … 1, `wetOf`)
 * A photograph's layer could take a made one's place at the readings: the masks are all built from the tile's four channels.
 */

type Rgb = readonly [number, number, number];

/** The sky as a pane mirrors it, and the town's wetness. One set of objects, shared by reference by every material. */
const PANE_SKY = Array.from({ length: 8 }, () => new THREE.Vector3());
const PANE_SUN = new THREE.Vector4(0, 1, 0, 0);
export const PATINA = {
  /** 0 overhead, 1 at the horizon away from the sun, 2 towards it, 3 its glow, 4 a cloud, 5 the ground as it shows, 6 the sun's light on a card, 7 the sky's on one. */
  uPane: { value: PANE_SKY },
  /** The way to the sun, and the share of the sky that is cloud (0 under a lid, which is all one). */
  uPaneSun: { value: PANE_SUN },
  uWet: { value: 0 },
  uTile: { value: undefined as THREE.Texture | undefined },
};

/** What `setPatina` asks of the day's light (src/gull/view/skylight.ts SkyLight). */
export interface PaneSky {
  sun: number;
  sunCol: Rgb;
  zen: Rgb;
  away: Rgb;
  toward: Rgb;
  glow: Rgb;
  lid: number;
  skyE: Rgb;
  ground: Rgb;
  cloudLit: Rgb;
}

/**
 * How wet the town stands (0 dry … 1 streaming): in rain and after it; in File 5's mist; a little under a closed low cloud;
 * and by night, when a slate roof takes the dew.
 */
export function wetOf(sky: { cloud: number; lowCloud: number; visibilityM: number; rainMmH: number }, sunElevationDeg: number): number {
  const rain = Math.min(1, sky.rainMmH);
  const mist = 0.7 * Math.min(1, Math.max(0, (6000 - sky.visibilityM) / 3500));
  const lid = sky.cloud > 0.8 ? 0.5 * Math.min(1, Math.max(0, (sky.lowCloud - 0.4) / 0.4)) : 0;
  const dew = 0.6 * Math.min(1, Math.max(0, (-1 - sunElevationDeg) / 6));
  return Math.max(rain, mist, lid, dew);
}

/** Once for each change of the weather (gullScene.ts applyWeather). */
export function setPatina(s: PaneSky, cover: number, sunDir: THREE.Vector3, wet: number): void {
  const put = (i: number, c: Rgb, k = 1) => PANE_SKY[i]!.set(c[0] * k, c[1] * k, c[2] * k);
  put(0, s.zen);
  put(1, s.away);
  put(2, s.toward);
  put(3, s.glow);
  put(4, s.cloudLit);
  put(5, s.ground);
  put(6, s.sunCol, s.sun);
  put(7, s.skyE);
  PANE_SUN.set(sunDir.x, sunDir.y, sunDir.z, cover * (1 - s.lid));
  PATINA.uWet.value = wet;
}

/** Hand a material's shader the shared uniforms. */
export function patinaUniforms(shader: { uniforms: Record<string, { value: unknown }> }): void {
  PATINA.uTile.value ??= noiseTile();
  Object.assign(shader.uniforms, PATINA);
}

/** The street a pane looks across, and the houses over it (m): what a mirror low in a street is full of. */
export const OVER_THE_WAY = { width: 8.5, eaves: 7.2, more: 3.6 } as const;
/** A window mirrors with two faces, and the eye in a street is set for the walls, so a little over life (0.08): at a square look, and all of it edge on. The third power of the angle is two old panes' (E). */
export const PANE_FACE = 0.13;
export const paneFresnel = (cos: number): number => PANE_FACE + (1 - PANE_FACE) * (1 - Math.min(1, Math.abs(cos))) ** 4;

export const PATINA_PARS_GLSL = /* glsl */ `
        #ifndef TILE_DECLARED
        #define TILE_DECLARED
        uniform sampler2D uTile; // (a cloud's shadow reads it too: src/gull/view/cloudShade.ts)
        #endif
        uniform float uWet;
        uniform vec3 uPane[8];
        uniform vec4 uPaneSun;
        // The river's own side: 1 on a front that looks over the water with nothing between, 0 in a street. The river's middle is
        // at e -110 by the towns and 640 off the castle (rough: a wall's own weather, not a map).
        float patOpen(vec3 p, vec3 n) {
          float mid = mix(-110.0, 640.0, smoothstep(300.0, 560.0, p.z));
          float off = mid - p.x;
          float faces = smoothstep(0.25, 0.7, n.x * sign(off));
          return faces * max(1.0 - smoothstep(205.0, 232.0, abs(off)), smoothstep(20.0, 34.0, p.y));
        }
        // How much of the sea is in the air: the castle and the mouth, less up the river, little up the hill.
        float patSea(vec3 p) {
          return max(smoothstep(330.0, 560.0, p.z) * smoothstep(60.0, 20.0, p.y), 0.4 * (1.0 - smoothstep(4.0, 11.0, p.y)));
        }
        // Lichen where the spots are over \`t\`: x how much, its edge softened over the pixel.
        float patSpots(float s, float t, float w) { return smoothstep(t - w, t + 0.07 + w, s); }
        // A stone's age. c its colour; a and b the tile by its place, at 5 m and in runs down it; d the tile broad; p in the world,
        // n its face, w the pixel (m).
        vec3 stoneAge(vec3 c, vec4 a, vec4 b, vec4 d, vec3 p, vec3 n, float w) {
          float up = clamp(n.y, 0.0, 1.0);
          float side = 1.0 - abs(n.y);
          float north = smoothstep(-0.1, 0.8, -n.z) * side;
          float sea = patSea(p);
          float k = 1.0 - smoothstep(0.03, 0.14, w);
          c *= 0.8 + 0.42 * mix(d.r, a.r, 0.4);
          // Where water runs it is dark, and between the runs lime and salt have come out of the joints.
          float run = side * smoothstep(0.52, 0.96, 0.6 * b.r + 0.4 * d.g);
          c *= 1.0 - (0.44 + 0.2 * uWet) * run;
          c = mix(c, c * 1.18 + 0.02, 0.6 * side * smoothstep(0.72, 0.97, b.g * 0.6 + d.b * 0.4) * (1.0 - run));
          // Green where the sun does not dry it, and in every bed that lies flat.
          float green = smoothstep(0.5, 0.95, 0.55 * a.g + 0.45 * d.r + 0.28 * north + 0.12 * up - 0.16);
          c = mix(c, vec3(0.066, 0.078, 0.036), 0.5 * green * (0.35 + 0.65 * max(north, 0.6 * up)));
          // Grey and white crusts, and by the sea the orange one (most on what the sun warms).
          float grey = mix(0.1, patSpots(a.b * 0.62 + a.g * 0.38, 0.76 - 0.06 * up, 0.5 * (1.0 - k)), k) * smoothstep(0.25, 0.75, d.g);
          c = mix(c, vec3(0.3, 0.305, 0.275), 0.5 * grey);
          float gold = mix(0.12, patSpots(a.b * 0.5 + b.g * 0.2 + a.a * 0.12 + d.b * 0.24, 0.74 - 0.12 * sea, 0.5 * (1.0 - k)), k) * smoothstep(0.3, 0.8, 1.0 - d.g) * smoothstep(0.05, 0.4, sea);
          c = mix(c, vec3(0.33, 0.19, 0.055), 0.55 * gold * (1.0 - 0.7 * north));
          return c * (1.0 - 0.22 * uWet);
        }
        // The sky on a bearing, as skylight.ts has it (skyAt), with its clouds.
        vec3 paneSky(vec3 r) {
          float t = 0.5 + 0.5 * dot(r.xz, uPaneSun.xz) / max(length(r.xz) * length(uPaneSun.xz), 1e-3);
          t *= t;
          float up = max(r.y, 0.0);
          vec3 c = mix(uPane[0], mix(uPane[1], uPane[2], t), exp(-3.4 * up)) + uPane[3] * (t * t * exp(-9.0 * up));
          float n = textureLod(uTile, r.xz * (0.125 / (up + 0.09)), 2.0).r;
          return mix(c, uPane[4], 0.85 * smoothstep(0.95 - uPaneSun.w, 1.2 - uPaneSun.w, n) * smoothstep(0.03, 0.16, up));
        }
        float paneFresnel(float cosA) { float g = 1.0 - clamp(cosA, 0.0, 1.0); g *= g; return ${PANE_FACE.toFixed(3)} + ${(1 - PANE_FACE).toFixed(3)} * g * g; }
        // What a pane mirrors. look: to the eye; wn: the wall's face, level; n: the pane's own, a little off it; up: how high it is
        // over its street (m); along: its place along the wall (m); open: over the river (patOpen); fine: 1 near … 0 far.
        vec3 paneLight(vec3 look, vec3 wn, vec3 n, float up, float along, float open, float fine) {
          vec3 r = reflect(-look, n);
          float out1 = max(dot(r, wn), 0.03);
          vec3 sky = paneSky(r);
          // In a street: where the look back meets the front over the way, or its roofs, or the road.
          float far1 = ${OVER_THE_WAY.width.toFixed(1)} / out1;
          float hit = up + r.y * far1;
          float at = along + dot(r, vec3(wn.z, 0.0, -wn.x)) * far1;
          float house = floor(at / 5.7);
          float h1 = fract(sin(house * 12.9898) * 43758.5453);
          float eaves = ${OVER_THE_WAY.eaves.toFixed(1)} + ${OVER_THE_WAY.more.toFixed(1)} * h1;
          vec3 front = (uPane[6] * max(-dot(uPaneSun.xyz, wn), 0.0) * step(0.0, uPaneSun.y) + uPane[7] * 0.55) * (0.09 + 0.09 * fract(h1 * 7.7));
          vec2 sash = abs(fract(vec2(at / 2.85, hit / 2.8)) - 0.5);
          front *= 1.0 - 0.7 * mix(0.22, (1.0 - smoothstep(0.17, 0.21, sash.x)) * (1.0 - smoothstep(0.28, 0.33, sash.y)), fine);
          vec3 street = mix(uPane[5] * 0.55, front, smoothstep(-0.1, 0.25, hit));
          street = mix(street, vec3(0.02) * dot(uPane[7], vec3(0.33)), smoothstep(eaves, eaves + 0.1, hit)); // its roof
          street = mix(street, sky, smoothstep(eaves + 1.5, eaves + 1.7, hit));
          // Over the river: the water, the far bank's woods, the sky.
          vec3 low = mix(uPane[1], uPane[2], 0.3);
          vec3 river = mix(low * vec3(0.3, 0.36, 0.38), low * vec3(0.26, 0.33, 0.25), smoothstep(-0.03, 0.0, r.y));
          river = mix(river, sky, smoothstep(0.1, 0.12, r.y + 0.03 * sin(along * 0.31 + 6.0 * r.x)));
          return mix(street, river, open);
        }`;
