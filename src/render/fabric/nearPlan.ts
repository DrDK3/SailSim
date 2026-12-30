import { baysFor } from './bays';
import { hash01 } from './streetFit';
import type { WallPlan } from './wallPlan';
import { DEPTH } from './depth';

/**
 * Gull Britannia: (houses2) the small real things on and about an ordinary house's walls, by rule from the wall as the builder
 * made it: gutters with their brackets, rainwater pipes with hoppers and shoes, soil stacks, flat hoods, doorsteps, boot
 * scrapers, the milk, area railings, the dustbin and the coal bunker by a back door, a washing line. They stand exactly
 * where the wall's shader paints them (wallPlan.ts, facade.ts), with the same seed, and are drawn near the camera only
 * (nearThings.ts). Drawing only: nothing here is solid.
 *
 * Pure: no three.js, no DOM. Heights are m ODN; a thing is placed in its wall's own frame: `u` along the wall from p0 (m),
 * `v` out of it (m), `h` up. tests/fabric/nearThings.test.ts holds every thing in the towns to the rules below.
 */

type P2 = readonly [number, number];

/** A wall as the builder made it (src/render/dart.ts emitWall), one edge or half a gable of a house. */
export interface NearWall {
  p0: P2;
  p1: P2;
  /** Where p0 stands along the wall's run (m), and the run's length. */
  u0: number;
  runLen: number;
  /** The ground floor's level (m ODN), storey units (facade.ts aWall.y) to a metre, the eaves (m ODN). */
  datum: number;
  scale: number;
  eaves: number;
  /** Its top rises to a ridge: no gutter. */
  gable: boolean;
  /** An end wall as the shader has it (FLAG.gable): its pipe is paint at any distance. A gable to the street has a real one. */
  end: boolean;
  street: boolean;
  /** Its painted board and gutter are drawn (facade.ts `boarded`, on paint, roughcast and stucco). */
  gutter: boolean;
  /** The ground floor is a shop's. */
  shop: boolean;
  /** The house's number, its seed as the shader has it (0 to 96), the wall's edge. */
  num: number;
  seed: number;
  edge: number;
  doors: number;
  plan?: WallPlan;
  colour: readonly [number, number, number];
  /** What the kit hung on this house (bays, dormers, porches): its triangles (x, y, −n), for the gutter to stop at. */
  hung?: Float32Array;
}

/** What the plan asks of the town about it. */
export interface NearWorld {
  /** What is drawn underfoot (m ODN). */
  foot(e: number, n: number): number;
  /** A road, a drawn pavement, a path, a flight or an apron. */
  way(e: number, n: number): boolean;
  carriageway(e: number, n: number): boolean;
  /** Within r of a building's outline, or in it. */
  built(e: number, n: number, r: number): boolean;
  /** Nothing of the street's, the dressing's or the garden's stands within r. */
  clear(e: number, n: number, r: number): boolean;
}

export type NearMesh = 'pipe' | 'gutter' | 'hopper' | 'box' | 'bottles' | 'bin' | 'bunker' | 'rail' | 'sheet' | 'shirt';
export const NEAR_MESHES: readonly NearMesh[] = ['pipe', 'gutter', 'hopper', 'box', 'bottles', 'bin', 'bunker', 'rail', 'sheet', 'shirt'];
export type NearKind = 'gutter' | 'pipe' | 'soil' | 'hood' | 'step' | 'scraper' | 'milk' | 'railing' | 'bin' | 'bunker' | 'washing';

/** One instance: x = along + …, as three axes in the wall's frame (u, h, v), each scaled, and an origin. */
export interface Part {
  mesh: NearMesh;
  at: [number, number, number];
  x: [number, number, number];
  y: [number, number, number];
  z: [number, number, number];
  rgb: readonly [number, number, number];
  /** How far it goes back into the wall as it fades out (m); 0: it shrinks into the ground. */
  sink: number;
  /** Seen from this near (m). */
  range: number;
}

export interface Thing {
  kind: NearKind;
  /** Its box in the wall's frame. */
  u0: number;
  u1: number;
  v0: number;
  v1: number;
  h0: number;
  h1: number;
  parts: Part[];
}

/** How near a thing is seen (m), at the most: a thing goes before it is a pixel wide at 540 lines. */
export const NEAR_RANGE = { slim: 32, wide: 44, small: 20, line: 16 } as const;
/** The real things' figures (m), those the shader's painting has first. */
export const NEAR = {
  pipeAt: 0.22,
  pipeR: 0.042,
  soilR: 0.062,
  pipeOut: 0.07,
  collarEvery: 1.8,
  hoodHalf: 0.72,
  hoodTall: 0.09,
  /** The share of front doors with a flat hood (facade.ts; a hair under a whole hundredth: the seed counts in them). */
  hoodShare: 0.375,
  gutterOut: 0.125,
  gutterDeep: 0.12,
  stepOut: 0.28,
  stepHalf: 0.6,
} as const;

const IRON = [0.045, 0.045, 0.048] as const;
const PALE = [0.5, 0.5, 0.48] as const;
const STONE = [0.24, 0.235, 0.215] as const;
const SLATE = [0.105, 0.108, 0.112] as const;
const ZINC = [0.27, 0.285, 0.29] as const;
const CONCRETE = [0.27, 0.262, 0.24] as const;
const WOOD = [0.11, 0.085, 0.06] as const;
const TIMBER = [0.17, 0.14, 0.1] as const;
const WHITE = [0.72, 0.72, 0.69] as const;
const WASH: readonly (readonly [number, number, number])[] = [[0.74, 0.74, 0.72], [0.7, 0.71, 0.72], [0.42, 0.54, 0.66], [0.68, 0.46, 0.45], [0.7, 0.64, 0.45], [0.35, 0.42, 0.33]];

const fract = (x: number) => x - Math.floor(x);

/** The door's hood, as the shader rules it: a planned front's door, by the house's seed and the bay. */
export const hooded = (w: Pick<NearWall, 'plan' | 'street' | 'shop' | 'seed'>, bay: number): boolean => !!w.plan && w.street && !w.shop && fract(w.seed * 0.47 + bay * 0.31 + 1e-7) < NEAR.hoodShare;

/** The spans along a wall's eaves, from a to b, that nothing the kit hung on the house stands through. */
export function clearEaves(w: NearWall, len: number, a: number, b: number): [number, number][] {
  const cuts: [number, number][] = [];
  const T = w.hung;
  if (T) {
    const ae = (w.p1[0] - w.p0[0]) / len;
    const an = (w.p1[1] - w.p0[1]) / len;
    for (let i = 0; i + 8 < T.length; i += 9) {
      let lo = Infinity, hi = -Infinity, v0 = Infinity, v1 = -Infinity, h0 = Infinity, h1 = -Infinity;
      for (let k = 0; k < 9; k += 3) {
        const e = T[i + k]! - w.p0[0];
        const n = -T[i + k + 2]! - w.p0[1];
        const u = e * ae + n * an;
        const v = e * an - n * ae;
        lo = Math.min(lo, u); hi = Math.max(hi, u);
        v0 = Math.min(v0, v); v1 = Math.max(v1, v);
        h0 = Math.min(h0, T[i + k + 1]!); h1 = Math.max(h1, T[i + k + 1]!);
      }
      if (h1 < w.eaves - NEAR.gutterDeep - 0.02 || h0 > w.eaves + 0.02 || v1 < -0.02 || v0 > NEAR.gutterOut + 0.05) continue;
      if (hi < a || lo > b) continue;
      cuts.push([lo - 0.03, hi + 0.03]);
    }
  }
  cuts.sort((p, q) => p[0] - q[0]);
  const out: [number, number][] = [];
  let at = a;
  for (const [c, d] of cuts) {
    if (c - at > 0.35) out.push([at, c]);
    at = Math.max(at, d);
  }
  if (b - at > 0.35) out.push([at, b]);
  return out;
}

/** The things of one wall. `turn`: how far its gutter runs on past each end to meet the next wall's at a corner (m). */
export function planNear(w: NearWall, world: NearWorld, turn: readonly [number, number] = [0, 0]): Thing[] {
  const out: Thing[] = [];
  const len = Math.hypot(w.p1[0] - w.p0[0], w.p1[1] - w.p0[1]);
  if (len < 0.4) return out;
  const ae = (w.p1[0] - w.p0[0]) / len;
  const an = (w.p1[1] - w.p0[1]) / len;
  const at = (u: number, v: number): [number, number] => [w.p0[0] + ae * u + an * v, w.p0[1] + an * u - ae * v];
  const foot = (u: number, v: number) => world.foot(...at(u, v));
  const h = (k: number) => hash01(w.num * 131 + w.edge, 700 + k);
  const { n: bays, w: bw } = baysFor(w.runLen);
  /** A box: from u0, h0, v0 to u1, h1, v1. */
  const box = (u0: number, u1: number, h0: number, h1: number, v0: number, v1: number, rgb: Part['rgb'], sink: number, range: number, mesh: NearMesh = 'box'): Part => ({
    mesh, at: [(u0 + u1) / 2, h0, v0], x: [u1 - u0, 0, 0], y: [0, h1 - h0, 0], z: [0, 0, v1 - v0], rgb, sink, range,
  });
  /** A round bar from a to b (u, h, v). */
  const bar = (a: [number, number, number], b: [number, number, number], r: number, rgb: Part['rgb'], sink: number, range: number): Part => {
    const d: [number, number, number] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const L = Math.hypot(...d) || 1;
    const q = d.map((x) => x / L) as [number, number, number];
    // Any two axes square to it: from the wall's outward way, or along it for a bar that runs straight out.
    const s: [number, number, number] = Math.abs(q[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
    const x: [number, number, number] = [q[1] * s[2] - q[2] * s[1], q[2] * s[0] - q[0] * s[2], q[0] * s[1] - q[1] * s[0]];
    const xl = Math.hypot(...x);
    const X = x.map((c) => (c / xl) * r) as [number, number, number];
    const Z: [number, number, number] = [X[1] * q[2] - X[2] * q[1], X[2] * q[0] - X[0] * q[2], X[0] * q[1] - X[1] * q[0]];
    return { mesh: 'pipe', at: a, x: X, y: d, z: Z, rgb, sink, range };
  };
  const { slim, wide, small, line } = NEAR_RANGE;
  const light = fract(w.seed * 0.051) < 0.6;
  const gutterRgb = light && fract(w.seed * 0.37) < 0.45 ? PALE : IRON;
  const iron = fract(w.seed * 0.93) < 0.6 ? IRON : (w.colour.map((c) => c * 0.9) as [number, number, number]);

  // ------------------------------------------------------------------------------------------------ the gutter
  if (w.gutter && !w.gable && w.eaves - foot(len / 2, 0.3) > 1.8) {
    const top = w.eaves + 0.004;
    for (const [a, b] of clearEaves(w, len, -turn[0], len + turn[1])) {
      const parts: Part[] = [{ mesh: 'gutter', at: [(a + b) / 2, top, 0], x: [b - a, 0, 0], y: [0, NEAR.gutterDeep, 0], z: [0, 0, NEAR.gutterOut], rgb: gutterRgb, sink: 0.16, range: wide }];
      const n = Math.max(1, Math.round((b - a) / 0.95));
      for (let i = 0; i < n; i++) {
        const u = a + ((i + 0.5) * (b - a)) / n;
        parts.push(box(u - 0.014, u + 0.014, top - NEAR.gutterDeep - 0.014, top - 0.02, 0, NEAR.gutterOut + 0.01, gutterRgb, 0.16, small));
      }
      out.push({ kind: 'gutter', u0: a, u1: b, v0: 0, v1: NEAR.gutterOut + 0.01, h0: top - NEAR.gutterDeep - 0.014, h1: top, parts });
    }
  }
  const here = (u: number) => u - w.u0 > 0 && u - w.u0 <= len;

  // ------------------------------------------------------------------------------------------------ the pipes
  const plan = w.plan;
  if (plan && !w.end) {
    const pipe = (ru: number, r: number, soil: boolean) => {
      if (!here(ru)) return;
      const u = ru - w.u0;
      const g = Math.min(foot(u, 0.12), foot(u, 0.02));
      const top = w.eaves - (soil ? 0.1 : 0.62) / w.scale + (soil ? 0 : 0.02);
      const base = g + (soil ? -0.1 : 0.13);
      if (top - base < 1) return;
      const v = Math.max(NEAR.pipeOut, r + 0.012);
      const parts: Part[] = [bar([u, base, v], [u, top, v], r, iron, 0.2, slim)];
      // Its collars, where the painted ones are, each held to the wall by its ears.
      for (let k = Math.ceil(((base - w.datum) * w.scale) / NEAR.collarEvery); ; k++) {
        const y = w.datum + (k * NEAR.collarEvery) / w.scale;
        if (y + 0.09 > top) break;
        if (y < base + 0.25) continue;
        parts.push(bar([u, y, v], [u, y + 0.09, v], r * 1.42, iron, 0.2, slim));
        parts.push(box(u - r - 0.055, u + r + 0.055, y + 0.015, y + 0.07, 0, 0.03, iron, 0.2, small));
      }
      let v1 = v + r * 1.42;
      let h0 = base;
      if (soil) {
        // A branch from the closet on each floor above the ground's.
        for (let s = 1; s * 2.8 + 0.3 < (w.eaves - w.datum) * w.scale; s++) {
          const y = w.datum + (s * 2.8 + 0.23) / w.scale;
          if (y < base + 0.4) continue;
          parts.push(bar([u, y, v], [u + 0.6, y + 0.108 / w.scale, 0.02], 0.05, iron, 0.2, slim));
        }
      } else {
        // The hopper, the swan neck up to the gutter, and the shoe that throws the water clear of the wall's foot.
        const hb = w.eaves - 0.62 / w.scale;
        const ht = w.eaves - 0.3 / w.scale;
        parts.push({ mesh: 'hopper', at: [u, hb, 0], x: [0.27, 0, 0], y: [0, ht - hb, 0], z: [0, 0, 0.19], rgb: iron, sink: 0.25, range: slim });
        parts.push(bar([u, ht - 0.05, 0.08], [u, w.eaves - 0.1, 0.075], 0.034, iron, 0.2, slim));
        parts.push(bar([u, base + 0.03, v], [u, g + 0.035, v + 0.13], r * 1.08, iron, 0.25, slim));
        v1 = Math.max(0.19, v + 0.13 + r);
        h0 = g;
      }
      out.push({ kind: soil ? 'soil' : 'pipe', u0: u - (soil ? r * 1.42 : 0.135), u1: u + (soil ? (w.eaves - w.datum) * w.scale > 3.1 ? 0.6 : r * 1.42 : 0.135), v0: 0, v1, h0, h1: soil ? top : w.eaves - 0.1, parts });
    };
    if (plan.pipe % 2 === 1) pipe(NEAR.pipeAt, NEAR.pipeR, false);
    if (plan.pipe >= 2) pipe(w.runLen - NEAR.pipeAt, NEAR.pipeR, false);
    if (plan.soil > 0) pipe(plan.soil * bw, NEAR.soilR, true);
  }

  // ------------------------------------------------------------------------------------------------ the doors
  const doors: { bay: number; u: number }[] = [];
  for (let k = 0; k < Math.min(bays, 23); k++) if (Math.floor(w.doors / 2 ** k) % 2 === 1 && here((k + 0.5) * bw)) doors.push({ bay: k, u: (k + 0.5) * bw - w.u0 });
  for (const { bay, u } of doors) {
    const hd = (k: number) => hash01(w.num * 131 + w.edge, 760 + bay * 12 + k);
    const half = w.shop ? 0.5 : NEAR.stepHalf;
    // The step: its top at the ground floor's floor, its foot in what is drawn under it. Two at most: a taller flight stays the wall's.
    const under = [-half, 0, half].flatMap((d) => [foot(u + d, 0.02), foot(u + d, NEAR.stepOut)]);
    const lo = Math.min(...under);
    // Gull Britannia: (walls12) and at the wall itself: on a pavement that rises to it a step was 3 cm proud at one corner.
    const hi = Math.max(...under, foot(u - half, 0), foot(u + half, 0));
    const rise = w.datum - lo;
    const inRoad = (v: number) => [-half, half].some((d) => world.carriageway(...at(u + d, v + 0.05)));
    let stepTop: number | undefined;
    if (hi < w.datum - 0.035 && rise < 0.5 && u - half > 0 && u + half < len && !inRoad(NEAR.stepOut)) {
      const rgb = hd(0) < 0.4 ? SLATE : STONE;
      const wideFeet = [-half - 0.08, half + 0.08].flatMap((d) => [foot(u + d, 0.02), foot(u + d, 2 * NEAR.stepOut - 0.04)]);
      const far = Math.max(...wideFeet);
      const two = rise > 0.27 && far < w.datum - rise / 2 - 0.02 && !inRoad(2 * NEAR.stepOut - 0.04);
      const foot0 = (two ? Math.min(lo, ...wideFeet) : lo) - 0.12; // handoff: (storeys) the wider lower step reaches its own ground
      // Gull Britannia: (limewash) worn stone, the same block: its riser in the colour of the street's dirt, its tread trodden pale, and
      // between the tread and the wall the joint, 4 mm down and dark.
      const pale = rgb.map((x) => x * (1.12 + 0.2 * hd(4))) as unknown as Part['rgb'];
      const dirt = rgb.map((x, i) => x * [0.62, 0.6, 0.54][i]!) as unknown as Part['rgb'];
      const parts = [
        box(u - half, u + half, foot0, w.datum - 0.004, 0, NEAR.stepOut - 0.004, dirt, 0.32, wide),
        box(u - half, u + half, w.datum - 0.05, w.datum, 0.018, NEAR.stepOut, pale, 0.32, wide),
      ];
      const v1 = two ? 2 * NEAR.stepOut - 0.04 : NEAR.stepOut;
      if (two) parts.push(box(u - half - 0.08, u + half + 0.08, foot0, w.datum - rise / 2, 0, v1, pale, 0.6, wide));
      const o = two ? half + 0.08 : half;
      out.push({ kind: 'step', u0: u - o, u1: u + o, v0: 0, v1, h0: foot0, h1: w.datum, parts });
      stepTop = w.datum;
    }
    if (w.shop) continue;
    if (hooded(w, bay)) {
      const hb = w.datum + (2.44 + 0.06) / w.scale;
      const parts = [box(u - NEAR.hoodHalf, u + NEAR.hoodHalf, hb, hb + NEAR.hoodTall / w.scale, 0, DEPTH.hood, light ? WHITE : IRON, 0.42, slim)];
      for (const s of [-1, 1]) {
        // A cut bracket under each end: an upright, an arm, and the brace between them.
        const c = u + s * (NEAR.hoodHalf - 0.12);
        parts.push(box(c - 0.03, c + 0.03, hb - 0.26, hb, 0, 0.05, light ? WHITE : IRON, 0.42, small));
        parts.push(box(c - 0.03, c + 0.03, hb - 0.12, hb, 0.05, 0.17, light ? WHITE : IRON, 0.42, small));
      }
      out.push({ kind: 'hood', u0: u - NEAR.hoodHalf, u1: u + NEAR.hoodHalf, v0: 0, v1: DEPTH.hood, h0: hb - 0.26, h1: hb + NEAR.hoodTall / w.scale, parts });
    }
    if (w.street && hd(1) < 0.4) {
      // The boot scraper, beside the step: two uprights with a bar between, leaded into the paving against the wall.
      const s = hd(2) < 0.5 ? -1 : 1;
      const c = u + s * (half + 0.3);
      const level = [-0.17, 0.17].flatMap((d) => [foot(c + d, 0.05), foot(c + d, 0.14)]);
      if (c - 0.17 > 0.32 && c + 0.17 < len - 0.32 && !world.carriageway(...at(c, 0.2)) && Math.abs(foot(c, 0.1) - w.datum) < 0.5 && world.clear(...at(c, 0.1), 0.15) && Math.max(...level) - Math.min(...level) < 0.08) {
        const g = Math.max(...level);
        out.push({ kind: 'scraper', u0: c - 0.16, u1: c + 0.16, v0: 0.06, v1: 0.13, h0: g - 0.12, h1: g + 0.2, parts: [
          box(c - 0.16, c - 0.135, g - 0.12, g + 0.2, 0.06, 0.13, IRON, 0.2, small),
          box(c + 0.135, c + 0.16, g - 0.12, g + 0.2, 0.06, 0.13, IRON, 0.2, small),
          box(c - 0.135, c + 0.135, g + 0.1, g + 0.13, 0.085, 0.105, IRON, 0.2, small),
        ] });
      }
    }
    if (w.street && stepTop !== undefined && hd(3) < 0.2) {
      const s = hd(4) < 0.5 ? -1 : 1;
      const c = u + s * (half - 0.17);
      if (world.clear(...at(c, 0.1), 0.1)) out.push({ kind: 'milk', u0: c - 0.1, u1: c + 0.1, v0: 0.05, v1: 0.15, h0: stepTop, h1: stepTop + 0.24, parts: [{ mesh: 'bottles', at: [c, stepTop, 0.1], x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1], rgb: [1, 1, 1], sink: 0, range: small }] });
    }
  }

  // ------------------------------------------------------------------------------------------------ the area railings
  if (w.street && !w.shop && len > 2.6 && h(1) < 0.75) {
    // How far off the pavement starts, along the wall: railings stand just inside it, on ground that is nobody's way.
    const first: (number | undefined)[] = [];
    const m = Math.max(2, Math.round(len / 1.0));
    for (let i = 0; i <= m; i++) {
      const u = 0.1 + ((len - 0.2) * i) / m;
      let got: number | undefined;
      for (let v = 0.25; v <= 3.2 && got === undefined; v += 0.15) if (world.way(...at(u, v))) got = v;
      first.push(got);
    }
    const known = first.filter((x): x is number => x !== undefined);
    const v = known.length === first.length ? Math.min(...known) - 0.2 : 0;
    if (v >= 0.85 && Math.max(...known) - v < 0.9) {
      const spans: [number, number][] = [];
      let from = 0.12;
      for (const d of [...doors.map((x) => x.u), len + 0.55]) {
        if (d - 0.67 - from > 0.7) spans.push([from, d - 0.67]);
        from = d + 0.67;
      }
      for (const [a, b] of spans) {
        const n = Math.max(1, Math.round((b - a) / 1.1));
        const parts: Part[] = [];
        let ok = true;
        let h0 = Infinity;
        let h1 = -Infinity;
        const panel = (x0: number, v0: number, x1: number, v1: number) => {
          const gs = [foot(x0, v0), foot((x0 + x1) / 2, (v0 + v1) / 2), foot(x1, v1)];
          const g = Math.max(...gs);
          const l = Math.min(...gs);
          const L = Math.hypot(x1 - x0, v1 - v0);
          if (g - l > 0.32 || Math.abs(g - w.datum) > 1.3) ok = false;
          for (const f of [0, 0.5, 1]) {
            const [e, nn] = at(x0 + (x1 - x0) * f, v0 + (v1 - v0) * f);
            if (world.way(e, nn) || world.built(e, nn, 0) || !world.clear(e, nn, 0.35)) ok = false;
          }
          const q: [number, number, number] = [(x1 - x0) / L, 0, (v1 - v0) / L];
          // The kerb it is leaded into, and the panel.
          const cross: [number, number, number] = [-q[2], 0, q[0]];
          const mid: [number, number, number] = [(x0 + x1) / 2, l - 0.1, (v0 + v1) / 2];
          parts.push({ mesh: 'box', at: [mid[0] - cross[0] * 0.09, mid[1], mid[2] - cross[2] * 0.09], x: [q[0] * L, 0, q[2] * L], y: [0, g + 0.1 - l + 0.1, 0], z: [cross[0] * 0.18, 0, cross[2] * 0.18], rgb: STONE, sink: 0, range: wide });
          parts.push({ mesh: 'rail', at: [mid[0], g + 0.1, mid[2]], x: [q[0] * L, 0, q[2] * L], y: [0, 0.92, 0], z: [cross[0], 0, cross[2]], rgb: IRON, sink: 0, range: slim });
          h0 = Math.min(h0, l - 0.1);
          h1 = Math.max(h1, g + 1.02);
        };
        for (let i = 0; i < n; i++) panel(a + ((b - a) * i) / n, v, a + ((b - a) * (i + 1)) / n, v);
        // The returns to the wall.
        panel(a, 0.03, a, v);
        panel(b, 0.03, b, v);
        if (ok) out.push({ kind: 'railing', u0: a - 0.09, u1: b + 0.09, v0: 0, v1: v + 0.09, h0, h1, parts });
      }
    }
  }

  // ------------------------------------------------------------------------------------------------ the yard at the back
  if (!w.street && !w.shop && !w.gable && doors.length) {
    const door = doors[0]!;
    /** Level, dry ground of the house's own, clear of everything, under (u0..u1, v0..v1). */
    const free = (u0: number, u1: number, v0: number, v1: number, fall: number): number | undefined => {
      let lo = Infinity;
      let hi = -Infinity;
      for (const u of [u0, (u0 + u1) / 2, u1]) for (const v of [v0, (v0 + v1) / 2, v1]) {
        const [e, n] = at(u, v);
        const g = world.foot(e, n);
        if (g < 2.7 || world.way(e, n) || world.built(e, n, v < 0.3 ? 0 : 0.12)) return undefined;
        lo = Math.min(lo, g);
        hi = Math.max(hi, g);
      }
      return hi - lo > fall || !world.clear(...at((u0 + u1) / 2, (v0 + v1) / 2), 0.7) ? undefined : lo;
    };
    // Between two columns of windows beside the door: the line with no soil stack or pipe down it.
    const lines = [door.bay, door.bay + 1].filter((k) => k > 0 && k < bays && k !== plan?.soil);
    if (h(2) < 0.5) lines.reverse();
    const room = bw - 2 * 0.62;
    for (const k of h(3) < 0.88 ? lines : []) {
      const c = k * bw - w.u0;
      const bunk = room > 1.62 && h(4) < 0.6;
      const s = k === door.bay ? 1 : -1;
      const b = bunk ? c + s * 0.52 : c;
      const g = free(b - 0.24, b + 0.24, 0.1, 0.58, 0.2);
      if (g === undefined || b < 0.6 || b > len - 0.6) continue;
      out.push({ kind: 'bin', u0: b - 0.25, u1: b + 0.25, v0: 0.09, v1: 0.59, h0: g, h1: g + 0.72, parts: [{ mesh: 'bin', at: [b, g, 0.34], x: [0.24, 0, 0], y: [0, 0.72, 0], z: [0, 0, 0.24], rgb: ZINC, sink: 0, range: wide }] });
      if (bunk) {
        const m = c - s * 0.3;
        const q = free(m - 0.48, m + 0.48, 0.04, 0.8, 0.22);
        if (q !== undefined && m > 0.9 && m < len - 0.9) out.push({ kind: 'bunker', u0: m - 0.5, u1: m + 0.5, v0: 0.02, v1: 0.82, h0: q - 0.06, h1: q + 1.0, parts: [{ mesh: 'bunker', at: [m, q - 0.06, 0.02], x: [1.0, 0, 0], y: [0, 1.06, 0], z: [0, 0, 0.8], rgb: h(5) < 0.6 ? CONCRETE : WOOD, sink: 0, range: wide }] });
      }
      break;
    }
    // The washing line, from a hook by the far side of the wall out to a post, on a fine day in June.
    if (h(6) < 0.7) {
      const long = 5 + 2 * h(7);
      const ends = h(8) < 0.5 ? [0.8, 0.2] : [0.2, 0.8];
      for (const [f, reach] of [[ends[0]!, long], [ends[1]!, long], [ends[0]!, 3.8], [ends[1]!, 3.8]] as const) {
        const u = f * len;
        if (Math.abs(u - door.u) < 0.9) continue;
        let lo = Infinity;
        let hi = -Infinity;
        let ok = true;
        for (let v = 0.5; v <= reach + 0.31 && ok; v += 0.5) for (const d of [-0.7, 0, 0.7]) {
          const [e, n] = at(u + d, v);
          const g = world.foot(e, n);
          lo = Math.min(lo, g);
          hi = Math.max(hi, g);
          if (g < 2.7 || world.way(e, n) || (v > 0.6 && world.built(e, n, 0.3)) || !world.clear(e, n, 0.8)) ok = false;
        }
        if (!ok || hi - lo > 1.6) continue;
        const top = Math.max(hi + 2.05, foot(u, reach) + 2.15);
        if (top > w.eaves - 0.3 || top - foot(u, reach) > 3.1) continue;
        const parts: Part[] = [];
        const post = foot(u, reach);
        parts.push(box(u - 0.045, u + 0.045, post - 0.2, top + 0.12, reach - 0.045, reach + 0.045, TIMBER, 0, wide));
        parts.push(box(u - 0.035, u + 0.035, top - 0.04, top + 0.04, 0, 0.07, IRON, 0.1, small));
        const sag = (v: number) => top - 0.22 * (1 - ((2 * v) / reach - 1) ** 2);
        for (let i = 0; i < 6; i++) parts.push(bar([u, sag((reach * i) / 6), (reach * i) / 6], [u, sag((reach * (i + 1)) / 6), (reach * (i + 1)) / 6], 0.008, [0.4, 0.39, 0.35], 0, line));
        let v = 0.75 + 0.3 * h(9);
        for (let i = 0; v < reach - 0.7 && i < 8; i++) {
          const r = hash01(w.num * 131 + w.edge, 800 + i);
          const shirt = r > 0.5;
          const wide2 = shirt ? 0.62 : r < 0.22 ? 1.45 : 0.55;
          if (v + wide2 > reach - 0.4) break;
          const tall = shirt ? 0.85 : r < 0.22 ? 1.25 : 0.8;
          const rgb = WASH[Math.floor(hash01(w.num * 131 + w.edge, 820 + i) * WASH.length)]!;
          parts.push({ mesh: shirt ? 'shirt' : 'sheet', at: [u, sag(v + wide2 / 2) - 0.01, v + wide2 / 2], x: [0, 0, wide2], y: [0, tall, 0], z: [-1, 0, 0], rgb, sink: 0, range: wide });
          v += wide2 + 0.12;
        }
        out.push({ kind: 'washing', u0: u - 0.75, u1: u + 0.75, v0: 0, v1: reach + 0.05, h0: Math.min(lo, post) - 0.2, h1: top + 0.12, parts });
        break;
      }
    }
  }
  return out;
}

/** The corners of a thing's box on the map (e, n), in order. */
export function footprintOf(w: Pick<NearWall, 'p0' | 'p1'>, t: Thing): [number, number][] {
  const len = Math.hypot(w.p1[0] - w.p0[0], w.p1[1] - w.p0[1]);
  const ae = (w.p1[0] - w.p0[0]) / len;
  const an = (w.p1[1] - w.p0[1]) / len;
  return ([[t.u0, t.v0], [t.u1, t.v0], [t.u1, t.v1], [t.u0, t.v1]] as const).map(([u, v]) => [w.p0[0] + ae * u + an * v, w.p0[1] + an * u - ae * v]);
}
