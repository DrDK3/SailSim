import { leadFlatGlsl } from './leadFlat'; // Gull Britannia: (leads)
import { hash01 } from './streetFit';

/**
 * Gull Britannia: (houses) what a roof is covered with and how it is finished at its edges, for the roofs' part of the
 * facade shader (facade.ts, ROOF_GLSL below): drawing only, nothing here moves a vertex. Docs: docs/1967/fabric.md, "Roofs".
 *
 * A roof's triangle carries, in the attributes a wall uses for its windows:
 *   aWall.x, aWall.y   metres in from the roof's two ends, measured on the slope's plan (a gable's wall, or the hip's line)
 *   aGround            the ridge's and the eaves' heights (m ODN), 1
 *   aFace              the covering (ROOF), its ends (END, and which end has a stack), the house's seed, 0
 * (aWall.z and .w stay 0: that is how the shader knows a roof.)
 * An ordinary building's flat roof (sides) has instead:
 *   aWall.x, aWall.y   its place (m) in the roof's own frame, along its longest wall and across it (`flatFrame`)
 *   aGround            the frame's length and width (m), 0
 *   aFace              ROOF.flat, the covering (FLAT), the house's seed, 0
 */

/** Coverings (aFace.x). */
export const ROOF = { slate: 0, old: 1, slurried: 2, asbestos: 3, iron: 4, tile: 5, flat: 6 } as const;

/**
 * SailSim: how far today's roofs have weathered against 1967's: the moss and lichen by a roof's age, scaled. Many of
 * the town's roofs have been relaid since, and the owner chose a brighter, cleaner town (30 Dec 2026; E).
 */
export const TODAY_ROOF_AGE = 0.15;
/** SailSim: the strength of a roof's broad stains and runs (soot and water) against Gull Britannia's (E, as above). */
export const TODAY_ROOF_STAIN = 0.5;

/** What a slope ends in: nothing drawn, a verge over a free gable, a neighbour or a wall standing up, a hip. */
export const END = { none: 0, verge: 1, abutment: 2, hip: 3 } as const;

/** aFace.y of a roof: the two ends, and whether a stack stands at each. */
export const roofEnds = (a: number, b: number, stackA = false, stackB = false): number => a + 8 * b + (stackA ? 64 : 0) + (stackB ? 128 : 0);

/**
 * The covering of an ordinary building's roof, by its number (E: the shares). Sheds, garages and stores: corrugated
 * asbestos-cement or iron on about half. Houses: half in old slate laid in diminishing courses, one in fourteen of the old
 * town's washed over with cement ("slurried": how a failing Devon roof was kept going), the rest clean slate.
 */
/** SailSim: (today) the shares of a shed's roof in asbestos-cement sheets and in corrugated or profiled steel (E; 1967's: 0.32, 0.22). */
export const TODAY_SHED = { asbestos: 0.1, iron: 0.36 } as const;

export function roofKind(num: number, o: { tile: boolean; flat: boolean; shed: boolean; oldTown: boolean; listed: boolean; parent?: number }): number {
  if (o.flat) return ROOF.flat;
  if (o.tile) return ROOF.tile;
  if (o.shed) {
    const s = hash01(num, 71);
    // SailSim: (today) most of 1967's asbestos-cement sheets have been stripped since: profiled steel in their place (E).
    if (s < TODAY_SHED.asbestos) return ROOF.asbestos;
    if (s < TODAY_SHED.asbestos + TODAY_SHED.iron) return ROOF.iron;
  }
  if (o.oldTown && !o.shed && hash01(num, 72) < (o.listed ? 0.04 : 0.075)) return ROOF.slurried;
  // A terrace was slated at one time: old or clean by the terrace's number.
  return o.listed || hash01(o.parent ?? num, 73) < (o.oldTown ? 0.62 : 0.4) ? ROOF.old : ROOF.slate;
}

/** Gull Britannia: (sides) what an ordinary flat roof is laid with (aFace.y). A landmark's is as it was: its own colour. */
export const FLAT = { felt: 1, lead: 2, asphalt: 3, chippings: 4, tarred: 5 } as const;
// (Tarred: asphalt newly blacked, for the one roof with the garrison's white letters on it. No roof has it by its number.)

export const LEAD_MOST = 220;

/** A flat roof's covering by the building's number (E: the shares). A shed or a garage has felt more often than not, and never lead. */
export function flatKind(num: number, shed: boolean, area = 0): number {
  const s = hash01(num, 74);
  // (Nor has a big block: LEAD_MOST m² of it is a church's roof.)
  if (shed || area > LEAD_MOST) return s < 0.62 ? FLAT.felt : s < 0.8 ? FLAT.asphalt : FLAT.chippings;
  return s < 0.36 ? FLAT.felt : s < 0.56 ? FLAT.lead : s < 0.82 ? FLAT.asphalt : FLAT.chippings;
}

/** A flat roof's own frame: u along its longest wall, v across it, both from 0. */
export interface FlatFrame {
  u: (e: number, n: number) => number;
  v: (e: number, n: number) => number;
  long: number;
  wide: number;
  kind: number;
}
export function flatFrame(ring: readonly (readonly [number, number])[], kind: number, num: number): FlatFrame {
  let [best, x, y] = [0, 1, 0];
  ring.forEach((p, i) => {
    const q = ring[(i + 1) % ring.length]!;
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (l > best) [best, x, y] = [l, (q[0] - p[0]) / l, (q[1] - p[1]) / l];
  });
  // Which side it falls to, and which end its strips start from, by its number.
  const [a, b] = [hash01(num, 75) < 0.5 ? -1 : 1, hash01(num, 76) < 0.5 ? -1 : 1];
  const along = (e: number, n: number) => a * (e * x + n * y);
  const across = (e: number, n: number) => b * (n * x - e * y);
  const us = ring.map((p) => along(p[0], p[1]));
  const vs = ring.map((p) => across(p[0], p[1]));
  const [u0, v0] = [Math.min(...us), Math.min(...vs)];
  return { u: (e, n) => along(e, n) - u0, v: (e, n) => across(e, n) - v0, long: Math.max(...us) - u0, wide: Math.max(...vs) - v0, kind };
}

/** The data's classes that are not houses: sheds, stores and workshops. */
export const SHED_CLASSES = new Set(['garage', 'garages', 'shed', 'farm_auxiliary', 'industrial', 'static_caravan']);

/** Metres in from the line p to q, on the side of `within` (linear in the point, so a triangle carries it exactly). */
export function inwardOf(p: readonly [number, number], q: readonly [number, number], within: readonly [number, number]): (e: number, n: number) => number {
  const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
  const x = -(q[1] - p[1]) / l;
  const y = (q[0] - p[0]) / l;
  const s = (within[0] - p[0]) * x + (within[1] - p[1]) * y < 0 ? -1 : 1;
  return (e, n) => s * ((e - p[0]) * x + (n - p[1]) * y);
}

/** Does an outline turn a corner at b (by more than about 20 degrees)? */
export function turns(a: readonly [number, number], b: readonly [number, number], c: readonly [number, number]): boolean {
  const [ux, uy, vx, vy] = [b[0] - a[0], b[1] - a[1], c[0] - b[0], c[1] - b[1]];
  return Math.abs(ux * vy - uy * vx) > 0.34 * Math.hypot(ux, uy) * Math.hypot(vx, vy);
}

/** The old towns, where the failing roofs were (rough boxes, E): Dartmouth's old streets and Kingswear's foot. */
export const inOldTown = (e: number, n: number): boolean => (e >= -520 && e <= -230 && n >= -160 && n <= 700) || (e >= -20 && e <= 200 && n >= -120 && n <= 140);

/** Diminishing courses: how deep a course shows at the eaves and at the ridge (m). */
export const COURSE = { eaves: 0.34, ridge: 0.17, plain: 0.25 } as const;
const D = COURSE.eaves - COURSE.ridge;
const f = (x: number) => (Number.isInteger(x) ? x.toFixed(1) : String(x));

/** GLSL: globals the roof's colour leaves for its relief (the colour is worked first), and a thin line's true share of a pixel. */
export const ROOF_PARS_GLSL = /* glsl */ `
        float rfH = 0.0;   // the roof's relief here (0 to 1), and how strongly it is felt
        float rfK = 0.0;
        // The share of a pixel of width w that a band from a to b covers (a line thinner than the pixel gives its share, no more).
        float aaLine(float x, float a, float b, float w) { return clamp((x - a) / w + 0.5, 0.0, 1.0) - clamp((x - b) / w + 0.5, 0.0, 1.0); }
        vec2 rfTilt = vec2(0.0); // Gull Britannia: (leads) the slope of a flat roof's sharp things, along its own frame
        float rfFlat = 0.0; // Gull Britannia: (leads) 1 on a flat roof, whose relief is in metres
        ${leadFlatGlsl('bHash', 'bNoise')}`;

/**
 * GLSL: a roof's fragment (in `<color_fragment>`, where vWall.z is 0 and the face looks up). Slates in courses, each a
 * little its own colour and its tail in shade, deeper courses at the eaves of an old roof; sheets with their corrugations
 * and laps; tiles. Every pattern is a share of the pixel it covers, so it fades to its own mean. Then the edges, moss by
 * aspect, a patch of newer slate and the weather.
 */
export const ROOF_GLSL = /* glsl */ `
          vec3 rf = roofFrame();
          vec3 rN = normalize(vBNormal);
          float kind = floor(vFace.x + 0.5);
          float rFlags = floor(vFace.y + 0.5);
          // (Rounded: a hash of an interpolated value differs pixel to pixel.)
          float rSeed = floor(vFace.z + 0.5);
          // A flat roof (lead, felt or asphalt) has no courses.
          float pitched = smoothstep(0.995, 0.97, rN.y);
          bool edged = vGround.z > 0.5;
          float fromRidge = edged ? (vGround.x - vBWorld.y) * rf.z : 4.0;
          float toEaves = edged ? (vBWorld.y - vGround.y) * rf.z : 4.0;
          float north = clamp(-rN.z / max(length(rN.xz), 0.05), -1.0, 1.0) * pitched;
          float wrx = max(fwidth(rf.x), 1e-4);
          float wry = max(fwidth(rf.y), 1e-4);
          vec3 roofBase = diffuseColor.rgb;
          float sheet = step(2.5, kind) * step(kind, 4.5);
          float flatK = pitched < 0.5 && kind > 5.5 && vGround.z < 0.5 ? rFlags : 0.0;
          bool tarred = flatK > 4.5;
          if (tarred) flatK = 3.0;
          if (flatK > 0.5) {
            // Gull Britannia: (sides) an ordinary flat roof, in its own frame (flatFrame): it falls to the wall at v = 0. Its
            // strips, rolls or bays; the joints' tar; patches; the edges' upstand and flashing; and the water: a stain along the
            // gutter's side, and ponds that dry from their rims.
            vec2 fp = vWall.xy;
            vec2 fw2 = max(fwidth(fp), vec2(1e-4));
            float fr1 = fract(rSeed * 0.313);
            float fr2 = fract(rSeed * 0.717);
            float edgeD = min(min(fp.x, vGround.x - fp.x), min(fp.y, vGround.y - fp.y));
            float edgeW = max(fw2.x, fw2.y);
            float grain = mix(0.5, bNoise(fp * 9.0 + rSeed), keep(fp.x * 9.0) * keep(fp.y * 9.0));
            float broad = ptC.r; // (patina) the tile's
            vec3 col;
            if (flatK < 1.5 || flatK > 3.5) {
              // Felt in strips 0.9 m wide, each lapped over the next one down and joined at its own place along; every strip has
              // weathered a little its own way. Chippings: the same under limestone chips, thin where the wind has it.
              float row = floor(fp.y / 0.9);
              float along = fp.x / 7.3 + bHash(vec2(row, rSeed));
              float one = bHash(vec2(floor(along), row) + rSeed);
              // Gull Britannia: (leads) each lap stands proud of the strip below it, with the bitumen it was stuck down in squeezed
              // out along it in a ragged bead: near to, the bead is the mark; from the air, the band it always was.
              float ly = fract(fp.y / 0.9) * 0.9;
              float lx = fract(along) * 7.3;
              float bead = 0.008 + 0.05 * pow(bNoise(vec2(fp.x * 4.3, row * 3.0 + rSeed)), 2.0) + 0.012 * bNoise(vec2(fp.x * 23.0, row));
              float kLap = 1.0 - smoothstep(0.02, 0.06, fw2.y);
              float lap = mix(aaLine(ly, 0.0, 0.063, fw2.y), 0.32 * aaLine(ly, 0.0, 0.063, fw2.y) + 1.7 * aaLine(ly, -0.001, bead, fw2.y), kLap);
              float end = aaLine(lx, 0.0, mix(0.08, 0.02 + 0.05 * bNoise(vec2(fp.y * 9.0, row)), kLap), fw2.x);
              // Blisters, where the wet has got under it, and the odd long ruck.
              vec2 bg = fp / 1.7 + rSeed;
              float b1 = bHash(floor(bg));
              vec2 bo = (fract(bg) - 0.3 - 0.4 * vec2(b1, fract(b1 * 53.0))) * 1.7;
              float bubble = step(b1, 0.42) * smoothstep(1.0, 0.0, length(bo * vec2(1.0, 1.0 + b1)) / (0.12 + 0.2 * fract(b1 * 17.0)));
              rfTilt.y = -0.45 * aaLine(ly, 0.0, 0.012, fw2.y) * kLap;
              rfH = 0.03 * bubble + 0.004 * ptA.g + 0.0012 * bNoise(fp * 27.0);
              vec3 felt = fr1 < 0.3 ? vec3(0.125, 0.128, 0.118) : fr1 < 0.55 ? vec3(0.1, 0.112, 0.094) : fr1 < 0.8 ? vec3(0.085, 0.084, 0.082) : vec3(0.135, 0.118, 0.105);
              col = felt * (0.8 + 0.34 * one + 0.18 * (grain - 0.5)) * (1.0 - min(0.42 * lap, 0.8)) * (1.0 - 0.45 * end);
              // Its mineral facing, green or grey, as grains; worn off to the black where water and feet go.
              float kGrit = 1.0 - smoothstep(0.004, 0.011, edgeW);
              col *= 1.0 + 0.5 * (bHash(floor(fp / 0.007)) - 0.5) * kGrit + 0.34 * (bHash(floor(fp / 0.019) + 7.0) - 0.5) * (1.0 - smoothstep(0.01, 0.024, edgeW));
              float bald = smoothstep(0.6, 0.72, 0.5 * ptA.g + 0.3 * ptA.b + 0.2 * ptC.g + 0.1 * bubble);
              col = mix(col, vec3(0.05, 0.049, 0.047) * (0.85 + 0.3 * grain), 0.55 * bald);
              col = mix(col, col * 1.5 + 0.018, 0.5 * smoothstep(0.55, 0.85, 0.6 * ptA.r + 0.4 * ptC.b)); // bleached
              col *= 1.0 - 0.25 * aaLine(length(bo) - 0.12 - 0.2 * fract(b1 * 17.0), -0.03, 0.02, edgeW) * step(b1, 0.42) * kLap;
              if (flatK > 3.5) {
                float bare = smoothstep(0.5, 0.75, 0.6 * broad + 0.4 * bNoise(fp * 1.7 + 5.0));
                vec2 chip = floor(fp / 0.05);
                float stone = mix(0.5, bHash(chip), keep(fp.x / 0.05) * keep(fp.y / 0.05));
                vec3 chips = (fr2 < 0.5 ? vec3(0.27, 0.265, 0.245) : vec3(0.225, 0.205, 0.175)) * (0.72 + 0.5 * stone);
                chips *= 1.0 + 0.7 * (bHash(floor(fp / 0.017) + 3.0) - 0.5) * (1.0 - smoothstep(0.008, 0.02, edgeW)); // Gull Britannia: (leads)
                rfH += 0.012 * bNoise(fp * 44.0) * (1.0 - bare);
                col = mix(chips, col, 0.85 * bare);
              }
            } else if (flatK < 2.5) {
              // Gull Britannia: (leads) lead in bays between rolls, with drips: leadFlat.ts, one rule with the landmarks' flats.
              col = leadFlat(fp, vGround.xy, fw2, rSeed, ptA, ptB, ptC, rfH, rfTilt);
              facRough = 0.74;
            } else {
              // Asphalt laid in bays, gone grey, cracked across here and there and mended with tar.
              vec2 by = fp / vec2(3.1, 2.6) + 0.5 * vec2(fr1, fr2);
              vec2 jt = vec2(aaLine(fract(by.x), 0.0, 0.012, fw2.x / 3.1), aaLine(fract(by.y), 0.0, 0.014, fw2.y / 2.6));
              float one = bHash(floor(by) + rSeed);
              // (leads: laid black, it bleaches to a mid grey in a few summers; black, File 4's at dusk was a hole.)
              col = (tarred ? vec3(0.042, 0.042, 0.044) : fr1 < 0.5 ? vec3(0.152, 0.15, 0.147) : vec3(0.17, 0.165, 0.154)) * (0.86 + 0.24 * one + 0.24 * (broad - 0.5) + 0.12 * (grain - 0.5)) * (1.0 - 0.3 * max(jt.x, jt.y));
              float cr = fp.y - vGround.y * fr2 - 0.7 * (bNoise(vec2(fp.x * 0.7, rSeed)) - 0.5) - 0.12 * bNoise(vec2(fp.x * 5.0, rSeed));
              col = mix(col, vec3(0.028), 0.75 * aaLine(cr, -0.05, 0.05, fw2.y));
              // Gull Britannia: (leads) crazed all over like an old plate, where it is seen from near enough; trodden pale along the
              // middle; and dressed up to the edge in a skirt that has kept its black.
              float kCraze = (1.0 - smoothstep(0.006, 0.02, edgeW)) * smoothstep(0.35, 0.6, ptC.g + 0.3 * ptA.r - 0.15);
              float cz = min(abs(bNoise(fp * vec2(17.0, 23.0) + rSeed) - 0.5), abs(bNoise(fp * vec2(29.0, 21.0) + 31.0) - 0.5));
              col *= 1.0 - 0.26 * kCraze * (1.0 - smoothstep(0.02, 0.05 + 12.0 * edgeW, cz));
              col = mix(col, col * 1.45 + 0.012, 0.55 * smoothstep(0.24, 0.02, abs(fp.y / max(vGround.y, 0.5) - 0.45 - 0.16 * bNoise(vec2(fp.x * 0.35, rSeed)))) * smoothstep(0.3, 0.7, ptA.r));
              col *= 1.0 - 0.36 * smoothstep(0.62 + 0.12 * bNoise(fp * 3.0), 0.55, edgeD);
              col *= 1.0 + 0.34 * (bHash(floor(fp / 0.009)) - 0.5) * (1.0 - smoothstep(0.004, 0.012, edgeW));
              rfH = 0.004 * ptA.g;
            }
            // A patch or two of new felt, squarish, its edge tarred.
            vec2 pc = fp / vec2(5.2, 4.1) + rSeed * 0.31;
            float ph = bHash(floor(pc) + rSeed + 17.0);
            vec2 pf = (fract(pc) - vec2(0.18, 0.2)) * vec2(5.2, 4.1);
            vec2 ps = vec2(0.9 + 1.6 * fract(ph * 31.0), 0.8 + 1.1 * fract(ph * 57.0));
            if (ph < 0.22 && flatK != 2.0) {
              float pin = aaLine(pf.x, 0.0, ps.x, fw2.x) * aaLine(pf.y, 0.0, ps.y, fw2.y);
              float pout = aaLine(pf.x, -0.07, ps.x + 0.07, fw2.x) * aaLine(pf.y, -0.07, ps.y + 0.07, fw2.y);
              col = mix(col, vec3(0.03), 0.8 * pout);
              col = mix(col, ph < 0.11 ? vec3(0.066, 0.068, 0.07) : vec3(0.115, 0.12, 0.105), 0.9 * pin);
            }
            rfFlat = 1.0;
            rfK = 1.0 - smoothstep(0.006, 0.028, edgeW);
            bool sheetLead = flatK > 1.5 && flatK < 2.5; // Gull Britannia: (leads) it has its own silt, upstand and droppings
            // Where the water stands: darker, green in the middle, with a pale rim of silt where it has dried back.
            // (One or two to a roof, soft, and more on the side it falls to: more, or sharper, and a roof reads as camouflage.)
            float pond = 0.7 * bNoise(fp * 0.23 + rSeed * 0.71) + 0.3 * bNoise(fp * 0.8 + rSeed) + 0.14 * smoothstep(4.0, 0.5, fp.y) - 0.07 * fr2;
            float rim = smoothstep(0.62, 0.7, pond) * (1.0 - smoothstep(0.7, 0.8, pond));
            col *= 1.0 - 0.2 * smoothstep(0.66, 0.86, pond);
            col = mix(col, vec3(0.075, 0.085, 0.05), 0.22 * smoothstep(0.76, 0.95, pond));
            col = mix(col, 1.35 * col + 0.012, 0.4 * rim);
            // The gutter's side: damp and dirt drawn down to it, in runs.
            float run1 = bNoise(vec2(fp.x * 1.4, rSeed));
            col *= 1.0 - (sheetLead ? 0.12 : 0.3) * smoothstep(0.35 + 1.5 * run1, 0.0, fp.y);
            if (!sheetLead) {
            // The upstand round the edge: a tarred fillet, and a lip of lead or felt that catches the light.
            col = mix(col, vec3(0.045, 0.045, 0.044), 0.6 * aaLine(edgeD, 0.16, 0.26, edgeW));
            vec3 lip = (fr2 < 0.5 ? vec3(0.22, 0.222, 0.22) : vec3(0.13, 0.13, 0.126)) * (0.8 + 0.4 * ptA.r);
            // Gull Britannia: (leads) the lip is in lengths, lapped; silt lies along the fillet's foot, and green in the damp.
            float lipAt = (edgeD < min(fp.x, vGround.x - fp.x) - 1e-4 ? fp.x : fp.y) / 1.9;
            lip *= 1.0 - 0.6 * aaLine(fract(lipAt), 0.0, 0.006, edgeW / 1.9) * (1.0 - smoothstep(0.02, 0.06, edgeW));
            col = mix(col, lip, 0.85 * aaLine(edgeD, -1.0, 0.16, edgeW));
            col *= 1.0 - 0.45 * aaLine(edgeD, 0.155, 0.175, edgeW);
            float silt = smoothstep(0.1 + 0.7 * bNoise(vec2(lipAt * 5.1, rSeed)), 0.0, edgeD - 0.24) * step(0.24, edgeD);
            col = mix(col, mix(vec3(0.1, 0.092, 0.07), vec3(0.078, 0.088, 0.044), smoothstep(0.45, 0.8, ptA.g)), 0.5 * silt);
            }
            // Gull Britannia: (patina) grit, moss in the corners, and what gulls leave.
            col *= 0.86 + 0.28 * mix(0.5, ptA.a, keep(ptP.x * 24.0));
            col = mix(col, vec3(0.085, 0.1, 0.04), 0.55 * smoothstep(0.55, 0.95, 0.55 * ptA.r + 0.45 * smoothstep(1.4, 0.0, edgeD)));
            if (!sheetLead) { // Gull Britannia: (leads) most of it along the edges, where they sit
              vec2 gull = flDropped(fp, fw2, rSeed, 0.08 + 0.22 * smoothstep(1.4, 0.3, edgeD));
              col = mix(col, vec3(0.46, 0.46, 0.43), 0.8 * gull.x);
              col = mix(col, vec3(0.08, 0.076, 0.055), 0.7 * gull.y);
            }
            col *= 1.0 - 0.35 * uWet;
            facRough = mix(facRough, 0.4, uWet * smoothstep(0.35, 0.7, pond));
            diffuseColor.rgb = col;
          } else if (pitched < 0.5) {
            // Flat: felt in strips of 0.9 m, or lead with a roll every 0.7 m, and where the water stands.
            bool lead = fract(rSeed * 0.31) < 0.4;
            float sx = lead ? vBWorld.x / 0.7 : vBWorld.x / 0.9;
            float seam = aaLine(fract(sx), 0.0, lead ? 0.08 : 0.04, max(fwidth(sx), 1e-4));
            diffuseColor.rgb *= 1.0 - 0.22 * (seam - 0.05);
            float pond = smoothstep(0.55, 0.75, bNoise(vBWorld.xz * 0.45 + rSeed));
            diffuseColor.rgb *= 1.03 - 0.14 * pond;
          } else if (sheet > 0.5) {
            // Corrugated sheet: asbestos-cement (0.146 m) or iron (0.076 m), in sheets 1 m wide, lapped every 1.8 m.
            bool iron = kind > 3.5;
            float fr0 = fract(rSeed * 0.529);
            float pitch = iron ? 0.076 : 0.146;
            float cx = rf.x / pitch;
            float kc = 1.0 - smoothstep(0.25, 0.5, fwidth(cx));
            float wave = 0.5 + 0.5 * cos(6.2832 * cx);
            float ly = rf.y / 1.8;
            float lx = rf.x / 1.02 + 0.5 * mod(floor(ly), 2.0);
            float lap = aaLine(fract(ly), 0.0, 0.035, max(wry / 1.8, 1e-4));
            float side = aaLine(fract(lx), 0.0, 0.03, max(wrx / 1.02, 1e-4));
            float one = bHash(vec2(floor(lx), floor(ly)) + rSeed);
            // Gull Britannia: (sides) no two sheds of one stuff: asbestos pale, weathered or near black with soot; iron bare, in red
            // oxide, tarred, or in old green paint. A sheet here and there has been renewed, and an asbestos roof has a clear one.
            float sk1 = fract(rSeed * 0.37);
            vec3 sheetCol = iron
              ? (sk1 < 0.35 ? vec3(0.21, 0.22, 0.23) : sk1 < 0.62 ? vec3(0.15, 0.056, 0.036) : sk1 < 0.82 ? vec3(0.05, 0.05, 0.05) : vec3(0.07, 0.105, 0.075))
              : (sk1 < 0.4 ? vec3(0.25, 0.245, 0.225) : sk1 < 0.75 ? vec3(0.19, 0.187, 0.17) : vec3(0.135, 0.135, 0.127));
            float kOne = keep(lx) * keep(ly);
            float renewed = step(fract(one * 9.7), 0.06) * kOne;
            sheetCol = mix(sheetCol, iron ? vec3(0.27, 0.285, 0.3) : vec3(0.31, 0.305, 0.285), renewed);
            if (!iron && fr0 > 0.45) sheetCol = mix(sheetCol, vec3(0.33, 0.35, 0.31), 0.85 * step(fract(one * 5.3), 0.035) * kOne * step(1.0, ly) * step(1.0, fromRidge));
            roofBase = sheetCol;
            diffuseColor.rgb = sheetCol * (1.0 + 0.24 * (one - 0.5) * kOne) * (1.0 - 0.22 * (1.0 - wave) * kc - 0.11 * (1.0 - kc)) * (1.0 - 0.4 * lap) * (1.0 - 0.2 * side);
            if (iron) {
              float rust = smoothstep(0.5, 0.78, 0.65 * bNoise(vec2(rf.x * 1.3, rf.y * 0.5) + rSeed) + 0.35 * bNoise(rf.xy * 4.0) + 0.12 * (1.0 - smoothstep(0.0, 0.5, toEaves)));
              diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.17, 0.07, 0.03), 0.8 * rust);
            }
            // Gull Britannia: (sides) its fixings: hook bolts in a line at each purlin, a hand up from the lap, and the rust run down
            // from them; and dirt held along every lap.
            float py = fract(ly + 0.04) * 1.8;
            float bx = rf.x / 0.36;
            float kBolt = keep(bx);
            float bolt = aaLine(fract(bx), 0.42, 0.58, max(wrx / 0.36, 1e-4)) * aaLine(py, 0.17, 0.235, wry);
            float bh = bHash(vec2(floor(bx), floor(ly + 0.04)) + rSeed);
            float bled = aaLine(fract(bx), 0.44, 0.56, max(wrx / 0.36, 1e-4)) * step(bh, 0.55) * smoothstep(0.17 - 0.16 * bh * 1.8, 0.17, py) * step(py, 0.17);
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.13, 0.055, 0.025), clamp((0.75 * bolt + 0.6 * bled) * kBolt + 0.035 * (1.0 - kBolt), 0.0, 1.0));
            // (From further than a bolt can be seen the purlin's line of them still can.)
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.13, 0.06, 0.035), 0.2 * aaLine(py, 0.05, 0.24, wry) * (0.4 + 0.6 * bNoise(vec2(rf.x * 0.8, floor(ly) + rSeed))));
            float held = smoothstep(0.42, 0.0, fract(ly) * 1.8) * (0.3 + 0.7 * bNoise(vec2(rf.x * 1.9, floor(ly) * 3.1 + rSeed)));
            diffuseColor.rgb = mix(diffuseColor.rgb, north > 0.1 ? vec3(0.075, 0.088, 0.04) : vec3(0.08, 0.078, 0.066), (0.28 + 0.4 * max(north, 0.0)) * held * keep(ly));
            rfH = wave;
            rfK = (1.0 - smoothstep(0.1, 0.25, fwidth(cx))) * 0.9;
          } else {
            bool tile = kind > 4.5 && kind < 5.5;
            bool slurry = kind > 1.5 && kind < 2.5;
            bool old = kind > 0.5 && !tile;
            float courseM = tile ? 0.1 : ${f(COURSE.plain)};
            float rowF = rf.y / courseM;
            if (old && edged) {
              // Diminishing courses: ${COURSE.eaves} m at the eaves to ${COURSE.ridge} at the ridge; the row is the courses' count from the eaves.
              float L = max(toEaves + fromRidge, 0.5);
              float up = clamp(toEaves / L, 0.0, 1.0);
              courseM = ${f(COURSE.eaves)} - ${f(+D.toFixed(3))} * up;
              rowF = -L / ${f(+D.toFixed(3))} * log(1.0 - ${f(+(D / COURSE.eaves).toFixed(4))} * up);
            }
            float row = floor(rowF);
            float wide = tile ? 0.165 : 0.3;
            float shift = old ? bHash(vec2(row, 5.0)) : 0.5 * mod(row, 2.0);
            float colF = rf.x / wide + shift;
            float fwR = wry / courseM;
            float fwC = wrx / wide;
            // The slope's courses are kept to nearly half a pixel's beat (aaLine gives each its share), the slates a little less.
            float kR = 1.0 - smoothstep(0.3, 0.6, fwR);
            float kC = 1.0 - smoothstep(0.25, 0.5, fwC);
            float kS = kR * kC;
            float tail = mix(0.12, aaLine(fract(rowF), 0.0, 0.12, max(fwR, 1e-4)), kR);
            float joint = mix(0.04, aaLine(fract(colF), 0.0, 0.04, max(fwC, 1e-4)), kS);
            vec2 cell = vec2(floor(colF), row);
            float one = bHash(cell + rSeed);
            // What a course is by itself: a run of slates from one quarry, which reads as courses from further than one slate does.
            float band = bNoise(vec2(rf.x * 0.22 + rSeed, rowF * 0.8)) - 0.5;
            float kB = 1.0 - smoothstep(0.35, 0.8, fwR * 0.8);
            float two = fract(one * 5.31);
            float tone = (tile ? 0.42 : old ? 0.5 : 0.34) * (one - 0.5) * kS + 0.3 * band * kB;
            vec3 slateCol = roofBase;
            // Slate leans blue, green-grey or purple from one house to the next, a little.
            // Gull Britannia: (patina) further apart than they were (a town of roofs was one grey), and each slate its own: most grey, some
            // purple, some green, as they came off the ship.
            if (!tile) slateCol *= rSeed < 28.0 ? vec3(0.9, 0.97, 1.06) : rSeed < 46.0 ? vec3(0.97, 1.03, 0.95) : rSeed < 58.0 ? vec3(1.05, 0.965, 1.02) : rSeed < 74.0 ? vec3(1.08, 1.0, 0.9) : vec3(1.0);
            slateCol *= 1.0 + 0.42 * (fract(rSeed * 0.713) - 0.5);
            if (!tile) slateCol *= mix(vec3(1.0), two < 0.2 ? vec3(1.1, 0.965, 1.05) : two < 0.36 ? vec3(0.96, 1.04, 0.95) : two < 0.48 ? vec3(0.9, 0.97, 1.06) : vec3(1.0), 0.8 * kS);
            else slateCol *= mix(vec3(1.0), two < 0.22 ? vec3(0.72, 0.66, 0.66) : two < 0.4 ? vec3(1.12, 1.16, 1.1) : vec3(1.0), 0.8 * kS);
            if (!slurry) {
              // The odd slate replaced: bluer and cleaner than its neighbours; and a patch of them on some roofs.
              float swap = step(0.985, fract(one * 7.31)) * kS;
              vec2 pc = vec2(rf.x / 4.3 + rSeed * 0.37, rowF / 11.0);
              float ph = bHash(floor(pc) + rSeed + 31.0);
              vec2 pf = fract(pc) - vec2(0.2, 0.25);
              float patchS = step(ph, 0.075) * aaBox(pf.x, 0.0, 0.18 + 2.6 * ph + 0.035 * (shift - 0.5), wrx / 4.3) * aaBox(pf.y, 0.0, 0.45, fwR / 11.0);
              slateCol = mix(slateCol, slateCol * vec3(0.74, 0.82, 0.95), max(swap, patchS));
              tone *= 1.0 - 0.6 * patchS;
            } else {
              // Cement wash over the slates: pale, thin on the tails, gone in places.
              float wash = 0.58 + 0.42 * smoothstep(0.2, 0.55, bNoise(rf.xy * 0.8 + rSeed)) - 0.25 * smoothstep(0.62, 0.8, bNoise(rf.xy * vec2(2.2, 3.1) + 4.0));
              slateCol = mix(slateCol, vec3(0.235, 0.228, 0.205), 0.85 * wash);
              tone *= 0.45;
            }
            diffuseColor.rgb = slateCol * (1.0 + tone) * (1.0 - (slurry ? 0.22 : 0.42) * (tail - 0.12)) * (1.0 - (slurry ? 0.1 : 0.28) * (joint - 0.04)) * 0.985;
            // Gull Britannia: (patina) one in some hundreds has slipped: the batten's dark over it, its tail hanging on the next.
            if (!slurry && !tile && one > 0.9962) diffuseColor.rgb *= 1.0 - 0.72 * kS * step(0.45, fract(rowF));
            // The relief: each slate lifted at its tail, a little askew of the next.
            // It goes sooner than the colour does: a course a few pixels deep has one bright pixel a slate in a low sun (rows of
            // orange dots on a dark roof at File 4's evening).
            float kH = (1.0 - smoothstep(0.07, 0.18, fwR)) * (1.0 - smoothstep(0.1, 0.25, fwC));
            rfH = fract(rowF) * 0.7 + 0.25 * (one - 0.5) * fract(colF);
            rfK = kH * (slurry ? 0.6 : 0.9);
          }
          // ---- weather. Moss and lichen by aspect: thick on a north slope and along the eaves, thin in the sun.
          // Gull Britannia: (patina) drawn from the tile, and by the roof's age: none to speak of on a new slope, the most on an old one.
          float drift = 0.4 * ptC.r + 0.35 * ptA.r + 0.25 * ptA.g;
          float oldR = (kind > 0.5 && kind < 1.5 || kind > 4.5 && kind < 5.5 ? 1.0 : kind > 1.5 && kind < 3.5 ? 0.7 : 0.4) * (0.55 + 0.9 * fract(rSeed * 0.417)) * pitched
            * ${TODAY_ROOF_AGE.toFixed(2)}; // SailSim: today's roofs, more of them laid since 1967
          float w1 = max(wrx, wry);
          float kFine = 1.0 - smoothstep(0.03, 0.12, w1);
          // Broad stains, and the runs down the fall: soot and water, dark and pale by turns.
          // SailSim: half as strong on today's roofs (TODAY_ROOF_STAIN).
          diffuseColor.rgb *= 1.0 + ${TODAY_ROOF_STAIN.toFixed(2)} * pitched * (0.34 * (ptC.g - 0.5) + 0.2 * (ptA.r - 0.5));
          diffuseColor.rgb *= 1.0 - ${TODAY_ROOF_STAIN.toFixed(2)} * 0.34 * pitched * smoothstep(0.5, 0.95, ptB.r * 0.7 + ptC.r * 0.3) * smoothstep(0.1, 1.6, fromRidge);
          // Moss: cushions in the joints of a north slope and along the eaves, thick in the lee.
          float mossy = drift + (0.2 + 0.1 * sheet) * north + 0.16 * (1.0 - smoothstep(0.1, 1.6, toEaves)) - 0.24 * (1.0 - min(oldR, 1.0));
          float mossK = smoothstep(0.66, 0.92, mossy) * pitched;
          diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.05, 0.058, 0.026), vec3(0.105, 0.112, 0.042), ptA.g), 0.72 * mossK);
          // Lichen: grey-white crusts on any side, gold on the sunny one, in rosettes near to and as a bloom from the air.
          float crust = mix(0.17, patSpots(0.66 * ptA.b + 0.34 * ptA.g, 0.79, 0.0), kFine) * smoothstep(0.3, 0.8, ptC.b * 0.5 + ptC.r * 0.5);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.255, 0.26, 0.232), 0.62 * min(oldR, 1.0) * crust * (1.0 - mossK));
          float goldR = mix(0.2, patSpots(ptA.b * 0.5 + ptA.g * 0.36 + ptA.a * 0.14, 0.75, 0.0), kFine) * smoothstep(0.45, 0.85, 1.0 - ptC.g) * (1.0 - 0.8 * max(north, 0.0));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.25, 0.18, 0.06), 0.5 * min(oldR, 1.0) * goldR * (1.0 - mossK));
          diffuseColor.rgb *= 1.0 - 0.16 * (1.0 - smoothstep(0.15, 1.1, fromRidge)) * pitched;
#ifndef FAB_LOW
          // Rust from an iron nail or hook in the odd one.
          vec2 rc = vec2(rf.x / 2.7 + rSeed, rf.y / 3.0);
          float rh = bHash(floor(rc) + 11.0);
          float rs = step(rh, 0.06) * aaLine(fract(rc.x), 0.4, 0.43 + 0.02 * bNoise(rf.xy * 3.0), max(wrx / 2.7, 1e-4)) * smoothstep(0.0, 0.7, fract(rc.y)) * step(fract(rc.y), 0.8);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.17, 0.075, 0.035), 0.5 * rs * pitched);
#endif
          // Gull Britannia: (patina) wet, slate is near to black and takes the sky and the lamps; moss drinks it.
          if (flatK < 0.5) {
            diffuseColor.rgb *= 1.0 - 0.42 * uWet;
            facRough = mix(0.92, sheet > 0.5 ? 0.6 : 0.46, uWet * (1.0 - 0.8 * mossK) * (0.7 + 0.3 * ptA.g));
          }
          // ---- the edges (a pitched roof whose builder gave them)
          if (edged && pitched > 0.5) {
            float dE = min(vWall.x, vWall.y);
            bool isA = vWall.x < vWall.y;
            float code = isA ? mod(rFlags, 8.0) : mod(floor(rFlags / 8.0 + 1e-3), 8.0);
            bool stack = isA ? mod(floor(rFlags / 64.0 + 1e-3), 2.0) > 0.5 : floor(rFlags / 128.0 + 1e-3) > 0.5;
            vec3 mortar = vec3(0.22, 0.21, 0.185) * (0.85 + 0.3 * bNoise(rf.xy * 5.0));
            vec3 clay = vec3(0.088, 0.066, 0.052) * (0.85 + 0.3 * bHash(vec2(floor(rf.y / 0.45), rSeed)));
            // Two rows bedded under the ridge tiles, in mortar.
            float bed = aaLine(fromRidge, 0.0, 0.2, wry);
            diffuseColor.rgb = mix(diffuseColor.rgb, mortar, 0.7 * bed * (1.0 - sheet));
            if (code > 0.5 && code < 1.5) {
              // A verge: the slates' ends pointed up in mortar on an undercloak, a dark line at the very edge.
              float v0 = aaLine(dE, 0.035, 0.1, wrx);
              diffuseColor.rgb = mix(diffuseColor.rgb, mortar, 0.75 * v0);
              diffuseColor.rgb *= 1.0 - 0.6 * aaLine(dE, -1.0, 0.035, wrx);
              diffuseColor.rgb *= 1.0 - 0.3 * aaLine(dE, 0.1, 0.13, wrx);
            } else if (code > 1.5 && code < 2.5) {
              // Against a neighbour's wall: a cement fillet, or lead, and the dirt that gathers by it.
              vec3 fil = fract(rSeed * 0.19) < 0.5 ? mortar : vec3(0.15, 0.16, 0.17);
              diffuseColor.rgb = mix(diffuseColor.rgb, fil, 0.65 * aaLine(dE, -1.0, 0.11, wrx));
              diffuseColor.rgb *= 1.0 - 0.25 * aaLine(dE, 0.11, 0.24, wrx);
            } else if (code > 2.5) {
              // A hip: a row of clay ridge tiles down it, jointed, bedded in mortar either side.
              float hj = aaLine(fract(rf.y / 0.45), 0.0, 0.05, max(wry / 0.45, 1e-4));
              diffuseColor.rgb = mix(diffuseColor.rgb, clay * (1.15 - 0.45 * smoothstep(0.0, 0.13, dE)) * (1.0 - 0.4 * hj), aaLine(dE, -1.0, 0.13, wrx));
              diffuseColor.rgb = mix(diffuseColor.rgb, mortar, 0.7 * aaLine(dE, 0.13, 0.17, wrx));
            }
            if (stack) {
              // Lead round the stack (roofscape.ts has its flashing up the shaft): an apron below it and soakers beside it; and
              // the wash of soot and lime down the slope under it.
              float apron = aaLine(dE, -1.0, 0.78, wrx) * aaLine(fromRidge, 0.0, 0.78, wry);
              diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.15, 0.16, 0.172) * (0.85 + 0.25 * bNoise(rf.xy * 3.0)), 0.8 * apron);
              diffuseColor.rgb *= 1.0 - 0.3 * aaLine(fromRidge, 0.78, 0.84, wry) * aaLine(dE, -1.0, 0.78, wrx);
              float wash = smoothstep(1.15, 0.5, dE + 0.5 * ptB.r) * smoothstep(0.7, 0.9, fromRidge) * smoothstep(4.2, 1.0, fromRidge);
              diffuseColor.rgb *= 1.0 - 0.42 * wash;
            }
            // The gutter at the eaves as it is seen from above: its dark trough and the lip beyond.
            diffuseColor.rgb *= 1.0 - 0.72 * aaLine(toEaves, 0.03, 0.12, wry);
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(fract(rSeed * 0.51) < 0.5 ? 0.03 : 0.3), 0.8 * aaLine(toEaves, -1.0, 0.03, wry));
          }`;
