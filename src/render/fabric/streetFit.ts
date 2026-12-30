/**
 * How a building meets its street (owner, 2 Dec 2026: "houses are below street level").
 *
 * The data gives each building one base (`b`, its lowest ground) and heights from it, and the roads cut and fill the
 * hillside to a level carriageway. Counted from the base, a house on the downhill side of a street showed the street
 * a window at kerb height, its eaves at the pavement and no door. Real Dartmouth houses there have their front door
 * and ground floor on the street and more floors below, behind.
 *
 * So each building gets a floor datum: the pavement level at its longest street face (a face with a road or
 * pavement within a few metres of it along most of its length); without one, its base as before. Every wall's
 * storeys are counted from that datum (so floors line up round the corners and run below it at the back), and each
 * wall is told the ground it faces at its ends, sampled just outside it: no window is drawn that the ground would
 * cut, doors stand on the ground, and what lies below the datum and above the ground is a plain basement or
 * retaining wall. Where a street face would have its eaves less than MIN_FRONT_M above the pavement, the building
 * is raised by the shortfall (at most MAX_LIFT_M; a deeper shortfall is a building truly below its road, left as it
 * is), unless a mission perches on it. Walls reach down to the lowest ground round them, so none floats.
 *
 * Pure geometry: used by the renderer (src/render/dart.ts) and measured by tests/fabric/streetFit.test.ts.
 */

export type P2 = readonly [number, number];

/** Eaves at least this far above the pavement on a street face (m): a ground floor with its door, and the board. */
export const MIN_FRONT_M = 2.9;
/** A building is raised by at most this (m); a deeper shortfall is a building truly below its road (E). */
export const MAX_LIFT_M = 3.5;
/** The storey height the facades are drawn with (m) (src/render/dart.ts STOREY_M). */
export const STOREY = 2.8;
/** Probes for a street outside a wall: these distances out (m), every metre along it. */
const PROBE_M = [1.0, 2.6] as const;
/** A wall is a street face when a road or pavement lies outside it along this share of its length. */
const STREET_SHARE = 0.5;
/** Walls shorter than this are never street faces (m). */
const MIN_FACE_M = 2.5;
/** The ground a wall faces is read this far outside it (m), and this far in from its ends. */
const FACE_OUT_M = 0.8;
const FACE_IN_M = 0.4;

/**
 * Mission perches on buildings (src/gull/game: m1–m6, free.ts): their roofs keep their heights. Any building whose
 * outline holds one of these points, or lies within 3 m of it, is never raised.
 */
export const PERCHED: readonly P2[] = [
  [-396, 346], [-325, 60], [-320.6, 59], [-270.5, 955.75], [-290, 388.5], [-267.9, 386.5], [-330, 298], [-302, 187],
  [-305.5, 1150], [-363, 390], [-372, 390], [-375.2, 390.1], [-277, 372], [-312.8, 40.2], [-290, -8.2],
];

export interface FitBuilding {
  /** Outline, counter-clockwise in (e, n). */
  ring: readonly P2[];
  /** Base, eaves and top (m ODN). */
  b: number;
  eaves: number;
  t: number;
  /** Party walls: a flag per edge of `ring` (no street face on a party wall). */
  party?: (i: number) => boolean;
}

export interface Surfaces {
  /** A road's or pavement's surface (m ODN) at a point, or undefined off the roads. */
  surfaceAt(e: number, n: number): number | undefined;
  /** The ground as drawn (m ODN). */
  groundAt(e: number, n: number): number;
}

export interface WallFace {
  /** A street face: a road or pavement outside it along most of its length. */
  street: boolean;
  /** The pavement's level along it (m ODN; median), on a street face. */
  level?: number;
  /** The pavement's highest point along it (m ODN), on a street face. */
  high?: number;
  /** The ground it faces at its two ends (m ODN): the road or pavement there, else the ground. */
  g0: number;
  g1: number;
}

export interface Fit {
  /** Storeys are counted from here (m ODN): the street's pavement at the main street face, else the base. */
  datum: number;
  /** The building is raised by this (m): eaves and top. */
  lift: number;
  /** The walls start here (m ODN): the lowest ground round them, or the base if lower. */
  foot: number;
  /** Per edge of the ring. */
  faces: WallFace[];
  /** The edge whose pavement set the datum, or -1. */
  main: number;
}

/** A wall's foot is read this far outside it, along its length (m). */
const FOOT_OUT_M = 0.4;

/** The ground a point outside a building stands on: a road or pavement there, else the ground. */
export const faceGround = (s: Surfaces, e: number, n: number): number => s.surfaceAt(e, n) ?? s.groundAt(e, n);

function inside(ring: readonly P2[], x: number, y: number): boolean {
  let c = false;
  for (let i = 0, k = ring.length - 1; i < ring.length; k = i++) {
    const [xi, yi] = ring[i]!;
    const [xk, yk] = ring[k]!;
    if (yi > y !== yk > y && x < ((xk - xi) * (y - yi)) / (yk - yi) + xi) c = !c;
  }
  return c;
}

function nearRing(ring: readonly P2[], x: number, y: number, d: number): boolean {
  if (inside(ring, x, y)) return true;
  for (let i = 0; i < ring.length; i++) {
    const [ax, ay] = ring[i]!;
    const [bx, by] = ring[(i + 1) % ring.length]!;
    const dx = bx - ax;
    const dy = by - ay;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
    if (Math.hypot(x - (ax + dx * t), y - (ay + dy * t)) < d) return true;
  }
  return false;
}

/** Does a mission perch on this outline? */
export const perched = (ring: readonly P2[]): boolean => PERCHED.some(([e, n]) => nearRing(ring, e, n, 3));

/** The face of the wall from p0 to p1 (ring counter-clockwise, so the outside is on the right). */
export function wallFace(s: Surfaces, p0: P2, p1: P2, party = false): WallFace {
  const len = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
  const ue = len > 0 ? (p1[0] - p0[0]) / len : 0;
  const un = len > 0 ? (p1[1] - p0[1]) / len : 0;
  const oe = un;
  const on = -ue;
  const inset = Math.min(FACE_IN_M, len / 2);
  const g0 = faceGround(s, p0[0] + ue * inset + oe * FACE_OUT_M, p0[1] + un * inset + on * FACE_OUT_M);
  const g1 = faceGround(s, p1[0] - ue * inset + oe * FACE_OUT_M, p1[1] - un * inset + on * FACE_OUT_M);
  if (party || len < MIN_FACE_M) return { street: false, g0, g1 };
  const hs: number[] = [];
  let probes = 0;
  for (let q = 0.5; q < len; q += 1.5) {
    probes++;
    for (const d of PROBE_M) {
      const h = s.surfaceAt(p0[0] + ue * q + oe * d, p0[1] + un * q + on * d);
      if (h !== undefined) {
        hs.push(h);
        break;
      }
    }
  }
  if (hs.length < Math.max(2, probes * STREET_SHARE)) return { street: false, g0, g1 };
  hs.sort((a, b) => a - b);
  return { street: true, level: hs[hs.length >> 1]!, high: hs[hs.length - 1]!, g0, g1 };
}

/**
 * The ground a wall faces along its length, as few points as keep it within `tol` m of the samples (every metre,
 * read just outside the wall): [fraction along the wall, ground (m ODN)], from 0 to 1. The renderer draws the wall
 * in pieces between these points, so the ground it believes is there follows a hump or a step in the street.
 */
export function faceProfile(s: Surfaces, p0: P2, p1: P2, tol = 0.3): [number, number][] {
  const len = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
  if (len < 1e-6) return [[0, faceGround(s, p0[0], p0[1])], [1, faceGround(s, p1[0], p1[1])]];
  const ue = (p1[0] - p0[0]) / len;
  const un = (p1[1] - p0[1]) / len;
  const at = (q: number): [number, number] => {
    const qq = Math.min(Math.max(q, Math.min(FACE_IN_M, len / 2)), len - Math.min(FACE_IN_M, len / 2));
    return [q / len, faceGround(s, p0[0] + ue * qq + un * FACE_OUT_M, p0[1] + un * qq - ue * FACE_OUT_M)];
  };
  const n = Math.max(1, Math.round(len / 1.5));
  const pts: [number, number][] = [];
  for (let k = 0; k <= n; k++) pts.push(at((len * k) / n));
  if (pts.length <= 2) return pts;
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const split = (a: number, b: number) => {
    let worst = -1;
    let dmax = tol;
    for (let k = a + 1; k < b; k++) {
      const f = (pts[k]![0] - pts[a]![0]) / (pts[b]![0] - pts[a]![0]);
      const d = Math.abs(pts[k]![1] - (pts[a]![1] + (pts[b]![1] - pts[a]![1]) * f));
      if (d > dmax) {
        dmax = d;
        worst = k;
      }
    }
    if (worst < 0) return;
    keep[worst] = 1;
    split(a, worst);
    split(worst, b);
  };
  split(0, pts.length - 1);
  return pts.filter((_, k) => keep[k]);
}

/** Width of a window bay along a wall (m) (src/render/dart.ts WINDOW_BAY_M). */
export const BAY = 3.0;

/** Where the bays along a wall start (m): whole bays centred on the wall. */
export const bayOrigin = (len: number): number => (len < BAY ? (BAY - len) / 2 : -(len % BAY) / 2);

/**
 * The bays of a wall that may have a front door: the ground under the door (read from the wall's face profile, at its
 * middle and its two jambs) is level within 0.3 m and from just above to 0.65 m below the ground floor (the datum),
 * so the door stands on it with a step or two; and the wall rises at least 2.4 m above the datum. Bays are indexed
 * from the one holding the wall's start (index 0 is the bay at u = floor(u0 / BAY)), as the shader counts them.
 */
export function doorBays(profile: readonly (readonly [number, number])[], len: number, datum: number, eaves: number): number[] {
  if (eaves - datum < 2.4 || len < 1.2) return [];
  const u0 = bayOrigin(len);
  const first = Math.floor(u0 / BAY);
  const out: number[] = [];
  for (let j = first; (j + 0.5) * BAY < u0 + len; j++) {
    const uc = (j + 0.5) * BAY;
    if (uc - 0.5 < u0 || uc + 0.5 > u0 + len) continue;
    const gs = [-0.45, 0, 0.45].map((d) => profileAt(profile, (uc + d - u0) / len));
    const hi = Math.max(...gs);
    const lo = Math.min(...gs);
    if (hi - lo > 0.3) continue;
    const below = datum - hi;
    if (below >= -0.05 && below <= 0.65) out.push(j - first);
  }
  return out;
}

/** A fixed hash of integers to [0, 1) (no Math.random: the same town every time). */
export function hash01(a: number, b: number): number {
  let h = (Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul((b | 0) + 0x9e3779b9, 0x165667b1)) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// ------------------------------------------------------------------------------------------------- at the tide

/**
 * Gull Britannia: (the lead; owner, 14 Dec 2026: "there are also areas where houses are in the water, for example
 * towards Dartmouth castle") a house whose wall stands in the tide stands on a river wall.
 *
 * Along Southtown, below Warfleet Road and on the way to the castle the data's outlines reach past the bank, and the
 * ground under their river walls is the foreshore: the walls were drawn down to it as the house itself, render,
 * windows and all, with a ground floor's windows at the waterline or under it. The real houses there rise from the
 * river on walls of local stone, with the house on top. So: a wall's foot is *in the tide* where the ground it faces
 * is under TIDE_ODN, no road or pavement, and the river's bed (ground under BED_ODN) lies within RIVER_REACH_M; a building with
 * TIDAL_MIN_M of wall or more in the tide is *tidal*. A tidal building's walls believe the ground at the river to be
 * RIVER_WALL_ODN (no window is drawn that would be cut by it, and no door opens over the water), what is drawn of a
 * wall under that is rubble (FLAG.riverWall, src/render/fabric/facade.ts), and without a street to take its ground
 * floor from, its ground floor is the river wall's top. Drawing only: no height is changed. The levels are estimates
 * (E): high water springs about +2.3 m ODN, the Embankments' copings about +3 m.
 */
export const TIDE_ODN = 2.3;
export const RIVER_WALL_ODN = 3.0;
const BED_ODN = 0.3;
const RIVER_REACH_M = 6;
export const TIDAL_MIN_M = 3;
const REACH: readonly P2[] = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => [Math.cos((k * Math.PI) / 4) * RIVER_REACH_M, Math.sin((k * Math.PI) / 4) * RIVER_REACH_M] as const);

/** Is the river's bed within reach of (e, n)? */
export const atRiver = (groundAt: (e: number, n: number) => number, e: number, n: number): boolean => REACH.some(([de, dn]) => groundAt(e + de, n + dn) < BED_ODN);

/**
 * Metres of a building's walls (ring counter-clockwise, party walls left out) whose foot is in the tide. A road, a
 * pavement or a slip outside a wall is no tide: the low streets by the Boat Float lie under high water behind the
 * Embankment.
 */
export function wallInTide(ring: readonly P2[], s: Surfaces, party?: (i: number) => boolean): number {
  const groundAt = (e: number, n: number) => s.groundAt(e, n);
  let wet = 0;
  for (let i = 0; i < ring.length; i++) {
    if (party?.(i)) continue;
    const p0 = ring[i]!;
    const p1 = ring[(i + 1) % ring.length]!;
    const len = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
    if (len < 0.5) continue;
    const ue = (p1[0] - p0[0]) / len;
    const un = (p1[1] - p0[1]) / len;
    for (let q = 0.5; q < len; q += 1) {
      const e = p0[0] + ue * q + un * FACE_OUT_M;
      const n = p0[1] + un * q - ue * FACE_OUT_M;
      if (groundAt(e, n) < TIDE_ODN && s.surfaceAt(e, n) === undefined && atRiver(groundAt, e, n)) wet++;
    }
  }
  return wet;
}

/** The ground a tidal building's walls believe: the river wall's top wherever the ground at the river is under it. */
export function onRiverWall(s: Surfaces): Surfaces {
  return {
    surfaceAt: (e, n) => s.surfaceAt(e, n),
    groundAt: (e, n) => {
      const g = s.groundAt(e, n);
      return g < RIVER_WALL_ODN && atRiver(s.groundAt, e, n) ? RIVER_WALL_ODN : g;
    },
  };
}

/** Fit one building to its street (see the file's comment). `fixed` keeps its heights (a landmark, a perch). */
export function fitBuilding(bd: FitBuilding, s: Surfaces, fixed = false): Fit {
  const ring = bd.ring;
  const faces: WallFace[] = [];
  let main = -1;
  let mainLen = 0;
  let foot = bd.b;
  for (let i = 0; i < ring.length; i++) {
    const p0 = ring[i]!;
    const p1 = ring[(i + 1) % ring.length]!;
    const f = wallFace(s, p0, p1, bd.party?.(i) ?? false);
    faces.push(f);
    foot = Math.min(foot, f.g0 - 0.3, f.g1 - 0.3);
    const len = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
    // Gull Britannia: (the lead, O-44) and the ground along the wall between its ends, just outside it: a shelf cut
    // behind a house (src/render/layout67/hillCut.ts) can be lower at a wall's middle than at both its ends, and the
    // wall stopped short of it (a gap under the wall that the eye saw through).
    for (let q = 1; q < len; q += 2) {
      const e = p0[0] + ((p1[0] - p0[0]) * q) / len;
      const n = p0[1] + ((p1[1] - p0[1]) * q) / len;
      foot = Math.min(foot, s.groundAt(e + ((p1[1] - p0[1]) / len) * FOOT_OUT_M, n - ((p1[0] - p0[0]) / len) * FOOT_OUT_M) - 0.3);
    }
    if (f.street && len > mainLen) {
      main = i;
      mainLen = len;
    }
  }
  if (main < 0) return { datum: bd.b, lift: 0, foot, faces, main };
  // The ground floor's floor is the pavement's level, but never below the base nor so high that the street front
  // would have less than one storey and the shortfall could not be made good.
  let datum = Math.max(bd.b, faces[main]!.level!);
  // Every street face keeps its eaves a storey above its pavement, at the pavement's highest point.
  const high = Math.max(datum, ...faces.filter((f) => f.street).map((f) => f.high!));
  const short = high + MIN_FRONT_M - bd.eaves;
  let lift = 0;
  if (short > 0) {
    if (short <= MAX_LIFT_M && !fixed) lift = short;
    else datum = Math.max(bd.b, Math.min(datum, bd.eaves - MIN_FRONT_M));
  }
  return { datum, lift, foot, faces, main };
}

// ------------------------------------------------------------------------------------------------- measurement

/** A profile from faceProfile as a function of the fraction along the wall (linear between its points). */
export function profileAt(p: readonly (readonly [number, number])[], f: number): number {
  for (let k = 1; k < p.length; k++) {
    if (f <= p[k]![0] || k === p.length - 1) {
      const [f0, g0] = p[k - 1]!;
      const [f1, g1] = p[k]!;
      return g0 + ((g1 - g0) * Math.min(1, Math.max(0, (f - f0) / (f1 - f0 || 1))));
    }
  }
  return p[0]![1];
}

/** The facade as the renderer draws it, reduced to what the street-fit test measures. */
export interface Drawn {
  /** Storeys counted from here (m ODN). */
  datum: number;
  /** Storey height as drawn (m). */
  storey: number;
  /** Eaves (m ODN). */
  eaves: number;
  /** The ground the renderer believes the wall stands on, at a fraction along it (m ODN). */
  ground: (f: number) => number;
  /** The renderer tests the ground across a window's whole width (1.1 m), not just under the pixel. */
  wholeWindows?: boolean;
  /** The bays given a door (doorBays), when the renderer chooses them; else the old rule (ground near the datum). */
  doors?: number;
  /** The height in a storey (as a fraction) at which the renderer tests a sill against the ground (default SILL_F). */
  checkF?: number;
}

/** Sill and head of the window rows, as fractions of a storey (src/render/dart.ts: sash r.z, r.w). */
export const SILL_F = 0.17;
export const HEAD_F = 0.85;

/** The wall's shader works in storeys of this height (src/render/fabric/facade.ts, STOREY_M in src/render/dart.ts). */
const SHADER_STOREY = 2.8;
/** A top floor's windows are shorter: their head, as a fraction of the storey (the wall's shader, sash windows). */
export const TOP_HEAD_F = 0.72;
/** The head of a row of windows is drawn at least this far under the wall's top (shader units). */
const HEAD_UNDER = 0.25;
/** A top floor is one whose ceiling is within this of the wall's top (shader units). */
const TOP_WITHIN = 0.6;

/**
 * How many rows of windows a wall holds, by the wall shader's own rule for sash windows: `height` from the datum to
 * the eaves (m), in storeys of `storey` (m).
 */
export function rowsUnder(height: number, storey: number): number {
  const z = (height / storey) * SHADER_STOREY;
  let k = 0;
  for (; k < 12; k++) {
    const head = k >= 1 && (k + 1) * SHADER_STOREY > z - TOP_WITHIN ? TOP_HEAD_F : HEAD_F;
    if ((k + head) * SHADER_STOREY > z - HEAD_UNDER) break;
  }
  return k;
}

/** Gull Britannia: (walls12, D377) the lowest storey a second row of windows is made with (m). */
export const LOW_STOREY_LEAST = 2.4;

/**
 * Gull Britannia: (walls12, H-4) the storey (m) that gives a wall of `height` its second row of windows, or as many rows as the
 * data counts floors, where its own storey gives fewer: the highest that does, and none under LOW_STOREY_LEAST. The fewest
 * rows short of that count otherwise; undefined where its own storey gives as many.
 */
export function lowStorey(height: number, storey: number, floors?: number): number | undefined {
  const has = rowsUnder(height, storey);
  if (has < 1) return undefined;
  for (let r = Math.max(2, floors ?? 2); r > has; r--) {
    const s = (height * SHADER_STOREY) / ((r - 1 + TOP_HEAD_F) * SHADER_STOREY + HEAD_UNDER + 1e-3);
    if (s >= LOW_STOREY_LEAST) return Math.min(s, storey);
  }
  return undefined;
}

/** A house keeps the floors the data counts for it by storeys at most this much lower (a fraction). */
export const KEEP_SQUEEZE = 0.03;

/**
 * Gull Britannia: (the lead, O-73) a house whose floors the data counts keeps them when its street moves a hand. Its
 * storeys are counted from its street and must end under its eaves, and both are read off the road: with the pieces
 * of a road mended to meet at one level (RoadNetwork.meetRoadEnds) the lane by Warfleet's new arch rose half a metre
 * along one house and its upper windows missed the eaves by 2 cm, and a house in Lower Street lost its top floor by
 * 20. Where `want` rows no longer fit and storeys lower by KEEP_SQUEEZE or less would hold them, this is that storey
 * (m); else undefined. Drawing only: the wall's own windows, nothing solid.
 */
export function keepStoreys(height: number, storey: number, want: number): number | undefined {
  if (want < 1 || rowsUnder(height, storey) >= want) return undefined;
  const z = (want - 1 + (want > 1 ? TOP_HEAD_F : HEAD_F)) * SHADER_STOREY + HEAD_UNDER + 0.01;
  const s = (height * SHADER_STOREY) / z;
  return s >= storey * (1 - KEEP_SQUEEZE) && rowsUnder(height, s) >= want ? s : undefined;
}

/**
 * Along a street face: the lowest sill the renderer draws, less the pavement level there (m), at worst along the
 * wall; and whether a door can stand on the pavement. The renderer draws a row of windows at storey k when its sill
 * is at least 0.4 m above the ground it believes is there (interpolated between its ends) and its head below the
 * eaves; a door only where that ground is within 0.6 m below a floor.
 */
export function measureFace(d: Drawn, p0: P2, p1: P2, s: Surfaces): { sillAbove: number; eavesAbove: number; door: boolean } {
  const len = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
  const ue = (p1[0] - p0[0]) / len;
  const un = (p1[1] - p0[1]) / len;
  let sillAbove = Infinity;
  let eavesAbove = Infinity;
  let door = false;
  for (let q = 0.5; q < len; q += 1) {
    const believed = d.wholeWindows ? Math.max(d.ground(Math.max(0, q - 0.6) / len), d.ground(Math.min(len, q + 0.6) / len)) : d.ground(q / len);
    const e = p0[0] + ue * q + un * 1.0;
    const n = p0[1] + un * q - ue * 1.0;
    const street = s.surfaceAt(e, n);
    if (street === undefined) continue;
    eavesAbove = Math.min(eavesAbove, d.eaves - street);
    const k0 = Math.ceil((believed + 0.4 - d.datum) / d.storey - (d.checkF ?? SILL_F));
    const sill = d.datum + (k0 + SILL_F) * d.storey;
    if (d.datum + (k0 + HEAD_F) * d.storey < d.eaves - 0.3) sillAbove = Math.min(sillAbove, sill - street);
    // A door is drawn in the ground floor (storey 0) where the ground there is just below its threshold.
    if (d.datum - street >= -0.05 && d.datum - street <= 0.6 && d.datum + 2.1 < d.eaves) door = true;
  }
  return { sillAbove, eavesAbove, door: d.doors !== undefined ? d.doors > 0 : door };
}
