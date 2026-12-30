/**
 * How windows are set out on a house front (owner, 9 Dec 2026: "windows do not line up with walls, some buildings have
 * half windows on the corners, or misaligned across a row of buildings").
 *
 * A front is a run: the edges of a building's outline that go on in a straight line (a vertex on a straight front, or a
 * gable end cut at its ridge, does not start it again; a real corner does). Each run is divided into a whole number of
 * bays, stretched a little to suit (BAY_MIN to BAY_MAX), with the window, door or shopfront in the middle of each, so
 * every window is whole and has solid wall between it and the corner. A run too short for a window (under MIN_WALL)
 * gets none; a run under a bay and a half gets one, centred.
 *
 * The facade shader (src/render/fabric/facade.ts) draws from this: each wall vertex carries u, its distance along its
 * run (aWall.x), and the run's length (aFace.z); BAYS_GLSL is generated from the same numbers, and
 * tests/fabric/facadeAudit.test.ts counts what the shader would draw on every wall of the real town.
 *
 * Pure: used by the renderer (src/render/dart.ts), the dressing (which keeps its notices off the windows) and the tests.
 */

/** The bay the runs are divided into, before stretching (m). */
export const BAY = 3.0;
/** A run shorter than this has no window (m): a window of 1.2 m and 0.5 m of wall each side. */
export const MIN_WALL = 2.2;
/** Edges meeting at less than this turn (degrees) are one straight front. */
export const RUN_TURN_DEG = 8;

/**
 * Gull Britannia: (the lead, O-22) the bay of a great house in brick and stone (m): the College's list entry counts 37
 * bays along its main range, which is 150 m, five of them the entrance block's. The walls of that style
 * (WIN.brickAndStone, src/render/landmarks.ts: the College alone) are divided by this and not by BAY.
 */
export const BAY_WIDE = 4.05;

/** The bays of a run of length L: how many, and their width (m). `bay` is the bay before stretching (BAY_WIDE for the College). */
export function baysFor(L: number, bay: number = BAY): { n: number; w: number } {
  if (!(L >= MIN_WALL)) return { n: 0, w: bay };
  const n = Math.max(1, Math.floor(L / bay + 0.5));
  return { n, w: L / n };
}

/** GLSL: the number of bays of a run of length L, as baysFor (bayCountWide: with BAY_WIDE). */
export const BAYS_GLSL = `
float bayCount(float L) { return L < ${MIN_WALL.toFixed(2)} ? 0.0 : max(1.0, floor(L / ${BAY.toFixed(2)} + 0.5)); }
float bayCountWide(float L) { return L < ${MIN_WALL.toFixed(2)} ? 0.0 : max(1.0, floor(L / ${BAY_WIDE.toFixed(2)} + 0.5)); }
`;

/** Half the width of a sash window (m), by the house's seed (0..99): 1.0 to 1.2 m wide. */
export const sashHalf = (seed: number): number => BAY * (0.165 + 0.035 * ((seed * 0.37) % 1));

/**
 * The runs of a counter-clockwise outline: for each edge, where it starts along its run (m) and the run's length (m).
 * Consecutive edges join a run when they turn by less than RUN_TURN_DEG and `same(i, j)` holds (both carry windows, or
 * neither). A ring that is straight all round (it cannot be) would be one run starting at edge 0.
 */
export function runsOf(ring: readonly (readonly [number, number])[], same: (i: number, j: number) => boolean = () => true): { start: number[]; len: number[]; run: number[] } {
  const m = ring.length;
  const L = ring.map((p, i) => Math.hypot(ring[(i + 1) % m]![0] - p[0], ring[(i + 1) % m]![1] - p[1]));
  const cosT = Math.cos((RUN_TURN_DEG * Math.PI) / 180);
  /** Does edge i go straight on into edge i + 1? */
  const joins = (i: number) => {
    const j = (i + 1) % m;
    if (L[i]! < 1e-6 || L[j]! < 1e-6 || !same(i, j)) return false;
    const a = ring[i]!;
    const b = ring[j]!;
    const c = ring[(j + 1) % m]!;
    const d = ((b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1])) / (L[i]! * L[j]!);
    return d > cosT;
  };
  const start = new Array<number>(m).fill(0);
  const len = new Array<number>(m).fill(0);
  const run = new Array<number>(m).fill(-1);
  // Begin at an edge that does not continue the one before it (a corner); if there is none, at edge 0.
  let first = 0;
  for (let i = 0; i < m; i++) {
    if (!joins((i + m - 1) % m)) {
      first = i;
      break;
    }
  }
  let r = -1;
  let members: number[] = [];
  let acc = 0;
  const close = () => {
    for (const k of members) len[k] = acc;
  };
  for (let s = 0; s < m; s++) {
    const i = (first + s) % m;
    if (s === 0 || !joins((i + m - 1) % m)) {
      if (members.length) close();
      r++;
      members = [];
      acc = 0;
    }
    run[i] = r;
    start[i] = acc;
    acc += L[i]!;
    members.push(i);
  }
  close();
  return { start, len, run };
}

/** The ground under a profile from faceProfile at a fraction along its wall. */
function profileAt(p: readonly (readonly [number, number])[], f: number): number {
  for (let k = 1; k < p.length; k++) {
    if (f <= p[k]![0] || k === p.length - 1) {
      const [f0, g0] = p[k - 1]!;
      const [f1, g1] = p[k]!;
      return g0 + (g1 - g0) * Math.min(1, Math.max(0, (f - f0) / (f1 - f0 || 1)));
    }
  }
  return p[0]![1];
}

/**
 * The bays of a run that may have a front door, among those whose middle lies on this piece of wall (from `from` to
 * `from + len` along the run, its ground `profile` over that piece): the ground under the door (its middle and its two
 * jambs) level within 0.3 m and from just above (`step`, -0.05 m) to 0.65 m below the ground floor (the datum), and the
 * wall at least 2.4 m above the datum. Returned as the run's bay indices (the shader reads bit `bay` of aGround.z).
 * Gull Britannia: (platforms) off a street the renderer asks a step (`step` 0.05 m): ground up to 0.05 m over the
 * threshold, read 0.8 m out, stood over it half a metre out on a slope (tests/fabric/sunkenAudit.ts, "a door under the
 * ground"). A street front's ground floor is its pavement's level, and its door stands on the pavement.
 */
export function doorBaysOn(profile: readonly (readonly [number, number])[], from: number, len: number, runLen: number, datum: number, eaves: number, step = -0.05): number[] {
  const { n, w } = baysFor(runLen);
  if (eaves - datum < 2.4 || len < 1.2 || !n) return [];
  const out: number[] = [];
  for (let j = 0; j < n; j++) {
    const uc = (j + 0.5) * w - from;
    if (uc - 0.5 < 0 || uc + 0.5 > len) continue;
    const gs = [-0.45, 0, 0.45].map((d) => profileAt(profile, (uc + d) / len));
    const hi = Math.max(...gs);
    const lo = Math.min(...gs);
    if (hi - lo > 0.3) continue;
    const below = datum - hi;
    if (below >= step && below <= 0.65) out.push(j);
  }
  return out;
}

/** Gull Britannia: (hollows) the most steps up to a door on a ramp (m; about nine of them). */
export const RAMP_STEPS_M = 1.5;

/**
 * Gull Britannia: (hollows) the bay for a house's door where its street is a ramp and no bay is level enough for
 * doorBaysOn: of the run's bays whose middle lies on this piece of wall, the one where the street comes nearest the
 * ground floor's level from below, neither jamb more than a hand (0.05 m) under the street and the foot of its steps no
 * more than RAMP_STEPS_M under the threshold. That is where a mason puts it: where the ground crosses the floor, or
 * else, on a street that is all below it, where the fewest steps are wanted. The door and its steps are the
 * shader's (facade.ts). Undefined where there is none (the whole wall is under its street).
 */
export function rampDoorBayOn(profile: readonly (readonly [number, number])[], from: number, len: number, runLen: number, datum: number, eaves: number, most = RAMP_STEPS_M): { k: number; steps: number } | undefined {
  const { n, w } = baysFor(runLen);
  if (eaves - datum < 2.4 || len < 1.2 || !n) return undefined;
  let best: { k: number; steps: number } | undefined;
  for (let k = 0; k < n; k++) {
    const uc = (k + 0.5) * w - from;
    if (uc - 0.5 < 0 || uc + 0.5 > len) continue;
    const gs = [-0.45, 0, 0.45].map((d) => profileAt(profile, (uc + d) / len));
    const steps = datum - Math.min(...gs);
    if (Math.max(...gs) > datum + 0.05 || steps > most) continue;
    if (!best || steps < best.steps) best = { k, steps };
  }
  return best;
}

/**
 * A shop's door where the ground offers no bay a front door would have (doorBaysOn): of the run's bays whose middle
 * lies on this piece, the one whose ground is nearest the ground floor's level, its middles first (shopfronts.ts: every
 * shop has a door). -1 when no bay's middle lies on the piece.
 */
export function shopDoorBayOn(profile: readonly (readonly [number, number])[], from: number, len: number, runLen: number, datum: number): number {
  const { n, w } = baysFor(runLen);
  let best = -1;
  let score = Infinity;
  for (let j = 0; j < n; j++) {
    const uc = (j + 0.5) * w - from;
    if (uc - 0.5 < 0 || uc + 0.5 > len) continue;
    const g = profileAt(profile, uc / len);
    const s = Math.abs(datum - 0.2 - g) + 0.05 * Math.abs(j - (n - 1) / 2);
    if (s < score) {
      score = s;
      best = j;
    }
  }
  return best;
}

/**
 * Where windows stand along a run (m from its start), for things hung on walls to keep clear of: the opening's half
 * width either side of each bay's middle (`half`, by the window style; a shopfront fills its bays).
 */
export function openingSpans(runLen: number, half: number): [number, number][] {
  const { n, w } = baysFor(runLen);
  const out: [number, number][] = [];
  for (let j = 0; j < n; j++) {
    const c = (j + 0.5) * w;
    const h = Math.min(half, w / 2);
    out.push([c - h, c + h]);
  }
  return out;
}
