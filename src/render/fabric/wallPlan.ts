import { baysFor } from './bays';
import { STOREY, hash01 } from './streetFit';

/**
 * Gull Britannia: (houses) what an ordinary house's wall has besides its row of sashes, by rule from what the builder knows
 * of the wall: no blank cliffs (the owner, 25 Dec 2026: "improve graphic fidelity of … Dartmouth buildings"). Drawing only.
 *
 *   raise    the ground floor's sills lifted together where the ground outside stands over the ground floor's level, so that
 *            the storey keeps its windows (shorter ones) where it had none
 *   landing  one column of a side or back wall lit half way between the floors: the stairs' windows
 *   larder   a small light between two windows of the ground floor: the larder's, the scullery's or the privy's
 *   pipe     a rainwater pipe near an end of the wall, from the eaves' gutter to the ground
 *   soil     a soil stack between two columns, with its branches
 *   gable    the rise of a gable over the eaves (for the shade of its verge), whether a chimney breast stands up it, and a
 *            small light in its peak
 *
 * The plan is packed into one number, below 2^18, and goes to the shader as −(plan + 1) in aFace.w (a shop has its
 * trade there and no plan): a varying of three equal values may come out a few units in the last place off, and is rounded.
 * PLAN_GLSL unpacks it with these same figures; `extraOpenings` is the CPU's account of what the shader draws, for the tests.
 */

export const RAISE_STEP = 0.15;
export const RISE_STEP = 0.25;
/** The least height a sash is cut down to (storey units, as aWall.y: STOREY to a floor). */
export const LEAST_SASH = 0.8;
/** The larder's light: its half width (m) and its sill and head over the ground floor (storey units). */
export const LARDER = { half: 0.23, sill: 1.3, head: 1.95 } as const;
/** The light in a gable's peak: its half width (m), its sill over the eaves and its height (storey units), and how far off the middle it stands beside a breast. */
export const PEAK = { half: 0.27, sill: 0.15, tall: 0.75, off: 1.15 } as const;
/** A sash's sill and heads as shares of a storey (facade.ts): the ordinary head, and the top floor's lower one. */
export const SASH = { sill: 0.17, head: 0.85, top: 0.72 } as const;

export interface WallPlan {
  raise: number;
  /** 0 none, 1 at the wall's start (its left as you face it is its end), 2 at its end, 3 both. */
  pipe: number;
  /** A bay, or -1. */
  landing: number;
  /** The line between bay k − 1 and bay k; 0 none. */
  larder: number;
  soil: number;
  /** A gable's: */
  gable: boolean;
  rise: number;
  breast: boolean;
  /** 0 none, 1 in the middle, 2 to the start's side, 3 to the end's. */
  peak: number;
}

export const NO_PLAN: WallPlan = { raise: 0, pipe: 0, landing: -1, larder: 0, soil: 0, gable: false, rise: 0, breast: false, peak: 0 };

export function packPlan(p: WallPlan): number {
  const lo = p.raise + 8 * p.pipe;
  return p.gable ? lo + 32 * (Math.min(63, Math.round(p.rise / RISE_STEP)) + 64 * ((p.breast ? 1 : 0) + 2 * p.peak)) : lo + 32 * (p.landing + 1 + 16 * (p.larder + 16 * p.soil));
}

export function unpackPlan(code: number, gable: boolean): WallPlan {
  const c = Math.floor(code + 0.5);
  const p: WallPlan = { ...NO_PLAN, gable, raise: c % 8, pipe: Math.floor(c / 8) % 4 };
  const r = Math.floor(c / 32);
  return gable ? { ...p, rise: (r % 64) * RISE_STEP, breast: Math.floor(r / 64) % 2 === 1, peak: Math.floor(r / 128) % 4 } : { ...p, landing: (r % 16) - 1, larder: Math.floor(r / 16) % 16, soil: Math.floor(r / 256) % 16 };
}

/** What the rule is told of a wall. Heights are in storey units over the ground floor's datum (aWall.y). */
export interface WallFacts {
  /** A number for the wall: the house's and the run's. */
  key: number;
  runLen: number;
  /** The eaves. */
  zTop: number;
  street: boolean;
  gable: boolean;
  /** Another building stands within a metre of it: it keeps what it had. */
  close: boolean;
  /** The rise of the gable (storey units), 0 where the wall is not one whole gable. */
  rise: number;
  /** A stack stands at this gable. */
  stack: boolean;
  /** The ground along the run (m along it). */
  ground: (u: number) => number;
  /** The bays with a door. */
  doors: (k: number) => boolean;
}

/** Half a sash's width, at most (m): what the rule keeps clear. */
const HALF = 0.62;

/** Gull Britannia: (walls12) the lift of the ground floor's sills (in RAISE_STEP) that gives a run the most windows over its ground. */
export function raiseFor(runLen: number, ground: (u: number) => number, doors: (k: number) => boolean = () => false): number {
  const { n, w: bw } = baysFor(runLen);
  let best = 0;
  let raise = 0;
  for (let k = 0; k < 8; k++) {
    if ((SASH.head - SASH.sill) * STOREY - k * RAISE_STEP < LEAST_SASH) break;
    const sill = SASH.sill * STOREY + k * RAISE_STEP;
    let got = 0;
    for (let j = 0; j < n; j++) if (!doors(j) && Math.max(ground((j + 0.5) * bw - HALF), ground((j + 0.5) * bw), ground((j + 0.5) * bw + HALF)) + 0.42 <= sill) got++;
    if (got > best) [best, raise] = [got, k];
  }
  return raise;
}

export function planWall(w: WallFacts): WallPlan {
  const { n, w: bw } = baysFor(w.runLen);
  const h = (k: number) => hash01(w.key, k);
  const p: WallPlan = { ...NO_PLAN, gable: w.gable };
  if (!n) return p;
  const under = (u: number) => Math.max(w.ground(u - HALF), w.ground(u), w.ground(u + HALF));
  // The sills of the ground floor: the least lift that gives it the most windows.
  p.raise = raiseFor(w.runLen, w.ground, w.doors);
  if (w.gable) {
    p.rise = Math.max(0, w.rise);
    p.breast = w.stack;
    if (!w.close && p.rise >= 1.9 && h(3) < 0.72) {
      // The peak's light stands clear under the verge: the slope over its outer edge is above its head.
      const off = w.stack ? PEAK.off : 0;
      const over = p.rise * (1 - (off + PEAK.half + 0.15) / (w.runLen / 2));
      if (over > PEAK.sill + PEAK.tall + 0.25) p.peak = w.stack ? (h(4) < 0.5 ? 2 : 3) : 1;
    }
    return p;
  }
  // One pipe a front, at the end its number says; a back wall has one at each end when it is long.
  if (w.runLen > 3.2 && w.zTop > 2) p.pipe = w.street ? (h(5) < 0.8 ? 1 + Math.floor(h(6) * 2) : 0) : w.runLen > 9 ? 3 : 1 + Math.floor(h(6) * 2);
  if (w.street || w.close) return p;
  const storeys = Math.floor(w.zTop / STOREY + 0.15);
  if (storeys >= 2 && n >= 2 && n <= 15 && h(7) < 0.75) {
    // The stairs' column: never a door's, nor the first or last of a long wall by choice.
    const free = Array.from({ length: n }, (_, k) => k).filter((k) => !w.doors(k));
    if (free.length > 1) p.landing = free[Math.floor(h(8) * free.length)]!;
  }
  const lines = Array.from({ length: Math.min(n - 1, 15) }, (_, k) => k + 1).filter((k) => {
    // Room between the two columns for the light and its reveals.
    if (bw - 2 * HALF < 2 * LARDER.half + 0.5) return false;
    return under(k * bw) + 0.4 <= LARDER.sill && w.zTop > LARDER.head + 0.6;
  });
  if (lines.length && h(9) < 0.65) p.larder = lines[Math.floor(h(10) * lines.length)]!;
  if (n >= 2 && storeys >= 2 && h(11) < 0.7) {
    const at = Array.from({ length: Math.min(n - 1, 15) }, (_, k) => k + 1).filter((k) => k !== p.larder && bw > 2 * HALF + 0.5);
    // Beside the stairs' column if it can be: that is where the closet is.
    const by = at.filter((k) => p.landing >= 0 && (k === p.landing || k === p.landing + 1));
    if (at.length) p.soil = (by.length ? by : at)[0]!;
  }
  return p;
}

/** Gull Britannia: (walls12, H-8) over every other figure of a packed plan: this wall's door is the house's way in, a front door off the street. */
export const FRONT_DOOR = 2 ** 18;
/** A packed plan when its wall is given a door in bay `k` after the rest (src/render/fabric/wayIn.ts): no stairs' light in that bay. */
export function doorPlan(code: number, k: number, gable: boolean): number {
  const c = Math.round(code);
  const p = unpackPlan(c, gable);
  return (!gable && p.landing === k ? packPlan({ ...p, landing: -1 }) : c) + FRONT_DOOR;
}

export interface Opening {
  kind: 'larder' | 'peak' | 'landing';
  /** Along the run (m). */
  a: number;
  b: number;
  /** Sill and head (storey units over the datum). */
  sill: number;
  head: number;
}

/** The openings the plan adds to a wall, as the shader draws them (`ground` as the shader has it, along the run). */
export function extraOpenings(p: WallPlan, runLen: number, zTop: number, ground: (u: number) => number): Opening[] {
  const { n, w } = baysFor(runLen);
  const out: Opening[] = [];
  if (p.larder) out.push({ kind: 'larder', a: p.larder * w - LARDER.half, b: p.larder * w + LARDER.half, sill: LARDER.sill, head: LARDER.head });
  if (p.gable && p.peak) {
    const c = runLen / 2 + (p.peak === 1 ? 0 : p.peak === 2 ? -PEAK.off : PEAK.off);
    out.push({ kind: 'peak', a: c - PEAK.half, b: c + PEAK.half, sill: zTop + PEAK.sill, head: zTop + PEAK.sill + PEAK.tall });
  }
  if (p.landing >= 0 && p.landing < n) {
    const c = (p.landing + 0.5) * w;
    for (let s = 0; s * STOREY < zTop + STOREY; s++) {
      const sill = (s - 0.5 + SASH.sill) * STOREY;
      const top = (s + 0.5) * STOREY > zTop - 0.6;
      const head = (s - 0.5 + (top && s > 0.5 ? SASH.top : SASH.head)) * STOREY;
      if (Math.max(ground(c - 0.4), ground(c + 0.4)) + 0.4 > sill || head > zTop - 0.25) continue;
      out.push({ kind: 'landing', a: c - 0.4, b: c + 0.4, sill, head });
    }
  }
  return out;
}

const f = (x: number) => (Number.isInteger(x) ? x.toFixed(1) : String(x));

/** GLSL: unpacks aFace.w into `pl…` (in the wall's block, after `gableWall`). */
export const PLAN_GLSL = /* glsl */ `
          bool isPlanned = vFace.w < -0.5;
          float plan = isPlanned ? floor(-0.5 - vFace.w) : 0.0;
          bool plFront = plan > ${f(FRONT_DOOR - 0.5)}; // Gull Britannia: (walls12)
          float plRaise = mod(plan, 8.0) * ${f(RAISE_STEP)};
          float plPipe = mod(floor(plan / 8.0), 4.0);
          float plRest = floor(plan / 32.0);
          float plLanding = gableWall ? -1.0 : mod(plRest, 16.0) - 1.0;
          float plLarder = gableWall ? 0.0 : mod(floor(plRest / 16.0), 16.0);
          float plSoil = gableWall ? 0.0 : mod(floor(plRest / 256.0), 16.0);
          float plRise = gableWall ? mod(plRest, 64.0) * ${f(RISE_STEP)} : 0.0;
          bool plBreast = gableWall && (!isPlanned || mod(floor(plRest / 64.0), 2.0) > 0.5);
          float plPeak = gableWall ? mod(floor(plRest / 128.0), 4.0) : 0.0;`;
