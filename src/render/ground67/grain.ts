/**
 * Gull Britannia (groundeye; W-15, E-20): the grain of a surface seen from a gull's eye, 0.35 m over it, shared by the
 * shaders that draw the ground: the terrain (./paint.ts), the roads (src/render/roads.ts), the ferries' slips
 * (./slips.ts), and the landmarks' stone (src/render/landmarks.ts, src/render/fabric/facade.ts). Every pattern fades to its
 * own mean before it is the size of a pixel, so nothing here crawls from the air. Drawing only. Illustrative (E).
 *
 * Each takes the names of the hash and the noise its shader already has, so no program gets a second copy of them.
 */

/**
 * `gStones(p, tone)`: the stone nearest p in a bed of stones about one a unit: 1 at its middle, falling to 0 at the gaps
 * between; `tone` is the stone's own number (0 … 1). The four nearest cells are looked at, a hash each: what a noise costs,
 * and a bed of uneven stones where a noise cut at its peaks gave a few pale dashes on a smear.
 */
export const stonesGlsl = (hash: string): string => /* glsl */ `
float gStones(vec2 p, out float tone) {
  vec2 b = floor(p - 0.5);
  float best = 9.0;
  tone = 0.5;
  for (int i = 0; i < 4; i++) {
    vec2 c = b + vec2(float(i - (i / 2) * 2), float(i / 2));
    float a = ${hash}(c);
    float size = 0.75 + 0.5 * fract(a * 91.7);
    vec2 d = p - c - 0.5 - 0.78 * (vec2(a, fract(a * 13.73)) - 0.5);
    float r = dot(d, d) * size;
    if (r < best) { best = r; tone = fract(a * 57.31); }
  }
  return 1.0 - smoothstep(0.02, 0.42, best);
}
// The stones as a factor on a surface's colour, of mean about 1: amp is how far their tones range, k their fade (0 … 1).
float gGrain(vec2 p, float amp, float k) {
  if (k <= 0.0) return 1.0;
  float t;
  float d = gStones(p, t);
  return 1.0 + k * amp * (0.55 * (d - 0.62) + 1.0 * (t - 0.5) * d);
}
`;

/**
 * (ground11, C-9) The lanes across the New Ground, as today's data has them (tests/ground/groundeye.test.ts holds these
 * to it): the ways the cars wear in it (metres east and north).
 */
export const NEW_GROUND_LANES: readonly (readonly (readonly [number, number])[])[] = [
  [[-289.9, 527.3], [-365.3, 481.5], [-375.7, 490.3], [-385.4, 502.3], [-383.6, 507.7], [-347.8, 527.6], [-301.7, 558.7], [-288.4, 531.3], [-289.9, 527.3]],
  [[-294.3, 544.2], [-375.7, 490.3]],
];
/** Round the lanes' box, how far what the cars wear reaches (m). */
const WEAR_REACH = 9;
const gl = (x: number): string => x.toFixed(2);
const LANES_E = NEW_GROUND_LANES.flat().map((p) => p[0]);
const LANES_N = NEW_GROUND_LANES.flat().map((p) => p[1]);
/** The least squared distance to a lane, in the shader's own arithmetic: no texture is read. */
const LANES_GLSL = NEW_GROUND_LANES.flatMap((l) => l.slice(1).map((b, i) => `d2 = min(d2, gOff2(gp, vec2(${gl(l[i]![0])}, ${gl(l[i]![1])}), vec2(${gl(b[0])}, ${gl(b[1])})));`)).join('\n    ');

/**
 * `openGround(gp, near, mpp, grass, h)`: open ground of rolled gravel, trodden and driven on, as an albedo (linear):
 * grey-buff stone in its own fines, paler where it is worn, a rut, damp hollows darker and dull, and grass come up in
 * it: `grass` is how much (0 a yard in use, 1 a verge). `h` is a height for a bump. The New Ground and the
 * Floating Bridge Inn's hard (docs/1967/groundeye.md: that they were open is the maps'; that they were gravel is an
 * assumption).
 *
 * (ground11, C-9) On the New Ground, in the box of its lanes alone, the town's cars have been at it: two wheel tracks
 * along each lane, rolled pale and bare of loose stone, with the damp lying in them here and there; the bays either side
 * worn pale where cars stand, tracks curving into some of them and a drip of oil; and grass only beyond. The third
 * grain, a hand's breadth, carries the gravel out to where its stones are under a pixel. No texture is read.
 */
export const openGroundGlsl = (noise: string): string => /* glsl */ `
float gOff2(vec2 p, vec2 a, vec2 b) {
  vec2 ab = b - a;
  vec2 v = p - a - ab * clamp(dot(p - a, ab) / dot(ab, ab), 0.0, 1.0);
  return dot(v, v);
}
vec3 openGround(vec2 gp, float near, float mpp, float grass, out float h) {
  float n1 = ${noise}(gp * 0.55);
  float n2 = ${noise}(gp * 2.3 + 4.0);
  float broad = ${noise}(gp * 0.12 + 9.0);
  vec3 c = mix(vec3(0.116, 0.106, 0.087), vec3(0.158, 0.146, 0.121), n1 * 0.6 + broad * 0.4);
  c *= 0.93 + 0.14 * mix(0.5, n2, 1.0 - smoothstep(0.1, 0.4, mpp));
  // Damp in the hollows: darker, never bright.
  c *= 1.0 - 0.25 * smoothstep(0.6, 0.85, broad);
  h = 0.0;
  float ragged = 0.0;
  float rolled = 0.0;
  if (gp.x > ${gl(Math.min(...LANES_E) - WEAR_REACH)} && gp.x < ${gl(Math.max(...LANES_E) + WEAR_REACH)} && gp.y > ${gl(Math.min(...LANES_N) - WEAR_REACH)} && gp.y < ${gl(Math.max(...LANES_N) + WEAR_REACH)}) {
    float d2 = 1.0e4;
    ${LANES_GLSL}
    float wob = (${noise}(gp * 0.31 + 2.0) - 0.5) * 0.7;
    float off = sqrt(d2) + wob;
    float soft = 0.14 + mpp;
    // The tracks along the lane, and their own mean where they are finer than the pixel.
    float rut = mix(1.0 - smoothstep(0.17, 0.17 + soft, abs(off - 0.76)), 0.42 * (1.0 - smoothstep(1.3, 1.9, off)), smoothstep(0.35, 0.9, mpp));
    float bay = smoothstep(1.2, 2.0, off) * (1.0 - smoothstep(5.4, 7.4, off + 2.0 * (n1 - 0.5)));
    // Into a bay: a pair of tracks on a curve from the lane, at some of the places.
    float turnK = bay * (1.0 - smoothstep(0.12, 0.35, mpp));
    float turn = 0.0;
    float oil = 0.0;
    if (turnK > 0.0) {
      float along = dot(gp, vec2(0.834, 0.552));
      float place = (along + 0.13 * (6.5 - off) * (6.5 - off)) / 3.0;
      float id = floor(place);
      float used = step(0.42, ${noise}(vec2(id * 3.7, floor(dot(gp, vec2(-0.552, 0.834)) / 7.0) * 5.3)));
      turn = used * turnK * (1.0 - smoothstep(0.1, 0.1 + soft, abs(abs(fract(place) - 0.5) * 3.0 - 0.66)));
      vec2 drip = vec2((fract(along / 3.0) - 0.5) * 3.0, off - 3.6 - 0.9 * n1);
      oil = turnK * smoothstep(0.42, 0.08, length(drip) + 0.3 * (n2 - 0.5));
    }
    rolled = clamp(rut + 0.6 * turn, 0.0, 1.0);
    c *= 1.0 + 0.1 * bay + 0.24 * rolled - 0.07 * (1.0 - rut) * (1.0 - smoothstep(1.2, 2.0, off));
    // The last rain, dull and dark in the tracks and the turning places.
    float damp = smoothstep(0.56, 0.68, ${noise}(gp * 0.19 + 27.0) + 0.12 * (n2 - 0.5)) * clamp(rut * 1.4 + 0.35 * bay, 0.0, 1.0);
    c *= 1.0 - 0.42 * damp;
    c = mix(c, vec3(0.045, 0.042, 0.038), 0.6 * oil);
    grass *= smoothstep(6.0, 9.0, off);
  }
  float k3 = 1.0 - smoothstep(0.35, 0.9, mpp * 6.5);
  if (k3 > 0.0) c *= gGrain(gp * 6.5 + n1, 0.17 * (1.0 - 0.6 * rolled), k3);
  if (near > 0.0) {
    float k1 = near * (1.0 - smoothstep(0.35, 0.9, mpp * 46.0));
    float k2 = near * (1.0 - smoothstep(0.35, 0.9, mpp * 17.0));
    float g = gGrain(gp * 46.0, 0.72, k1) * gGrain(gp * 15.0 + n2, 0.5 * (1.0 - 0.75 * rolled), k2);
    c *= g;
    h = (g - 1.0) * 0.25;
    ragged = (${noise}(gp * 11.0) - 0.5) * near;
  }
  // Grass: tufts in the gravel, thick at the edges of what is driven on.
  float cut = mix(0.95, 0.22, grass);
  float g0 = n1 * 0.45 + n2 * 0.35 + broad * 0.2 + ragged * 0.3;
  float tuft = smoothstep(cut - 0.1, cut + 0.12, g0);
  vec3 blade = mix(vec3(0.052, 0.078, 0.026), vec3(0.088, 0.112, 0.042), n2) * (1.0 + 0.5 * ragged);
  h += tuft * near * (0.1 + 0.3 * ragged);
  return mix(c, blade, tuft * 0.9);
}
`;

/**
 * `rubbleWall(p, fw, base, h)`: a wall of local rubble brought roughly to courses, p metres along and up it, fw the
 * change of p a pixel: stones of 0.24 to 0.6 m by 0.1 to 0.22 m, some courses of two thin stones to one thick, grey
 * limestone, blue-grey slate and a few buff and rusty, in a pale lime mortar set back and shaded. `base` is the wall's
 * mean colour. St Saviour's (Historic England 1293197: "Local stone rubble with Bathstone and Salcombe stone
 * dressings").
 */
export const rubbleGlsl = (hash: string, noise: string): string => /* glsl */ `
vec3 rubbleWall(vec2 p, vec2 fw, vec3 base, out float h) {
  float ry = (p.y + 0.06 * (${noise}(vec2(p.x * 0.8, 3.0)) - 0.5)) / 0.215;
  float row = floor(ry);
  float len = 0.26 + 0.34 * ${hash}(vec2(row, 1.7));
  float sx = p.x / len + 5.0 * ${hash}(vec2(row, 7.3)) + 0.12 * (${noise}(p * 4.0) - 0.5);
  float col = floor(sx);
  float two = step(0.58, ${hash}(vec2(col, row) + 3.1));
  float fy = fract(ry) * (1.0 + two);
  vec3 id = vec3(col, row, floor(fy) * two);
  vec2 f = vec2(fract(sx) * len, fract(fy) * 0.215 / (1.0 + two));
  vec2 size = vec2(len, 0.215 / (1.0 + two));
  vec2 e = min(f, size - f);
  float fine = 1.0 - smoothstep(0.04, 0.11, max(fw.x, fw.y));
  float t = ${hash}(id.xy + id.z * 17.0 + 5.0);
  float u = ${hash}(id.xy + id.z * 11.0 + 23.0);
  vec3 stone = base * (0.7 + 0.5 * t);
  stone = mix(stone, base * vec3(0.78, 0.82, 0.88), step(0.7, u) * 0.7);
  stone = mix(stone, base * vec3(1.14, 1.04, 0.88), step(u, 0.16) * 0.75);
  // The face of each stone: hammer-dressed, uneven.
  stone *= 0.92 + 0.16 * ${noise}(p * 23.0 + t * 9.0);
  float jw = 0.012;
  float j = 1.0 - min(smoothstep(jw - fw.x, jw + fw.x + 0.004, e.x), smoothstep(jw - fw.y, jw + fw.y + 0.004, e.y));
  vec3 wall = mix(stone, base * vec3(1.42, 1.38, 1.3), j * 0.8);
  // Shaded under each stone's lower edge.
  wall *= 1.0 - 0.22 * (1.0 - smoothstep(0.0, 0.03, f.y - jw)) * (1.0 - j);
  h = (1.0 - j) * fine * 0.5;
  // Weather, over several stones: streaks down from the eaves and patches of older and newer pointing.
  float weather = 0.86 + 0.16 * ${noise}(vec2(p.x * 0.9, p.y * 0.16)) + 0.12 * ${noise}(p * 0.35 + 2.0);
  return mix(base * 1.03, wall, fine) * weather;
}
`;
