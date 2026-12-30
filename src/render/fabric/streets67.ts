import { hash01, rowsUnder, type P2 } from './streetFit';

/**
 * Gull Britannia: (storeys; the owner, 25 Dec 2026: "maxise graphic fidelity and accuracy of all buildings") one line a
 * street: what the record of June 1967 says of the houses nobody listed there (docs/1967/buildings-record.md §2), read by
 * `facadeFor` (the walling) and by the town's builder where it fits a house to its street (the storeys).
 *
 * That an unlisted house had the walling and the storeys of its street is inferred (its listed neighbours, and the
 * conservation area appraisal's words for each street); no source gives any one of them. Shares are estimates.
 *
 * A house belongs to the street its longest street wall stands on (`StreetIndex.of`): the nearest road with a name, by
 * the wall's middle. Its look within the line is by its own number, so a street's line changes that street alone.
 *
 * Pure: no three.js, no DOM.
 */

/** Shares of a street's fronts, in any unit. `paint` is painted render, `painted` painted brick. */
export interface WallShares {
  paint?: number;
  stucco?: number;
  roughcast?: number;
  rubble?: number;
  brick?: number;
  painted?: number;
  slateAbove?: number;
  slate?: number;
}
export type WallKind = keyof WallShares;

export interface StreetLine {
  id: string;
  name: string;
  /** The roads' names in the data (public/geo/roads.json); an apostrophe is ignored. */
  roads: readonly string[];
  /** Only the houses in this box (m east and north: west, south, east, north). */
  within?: readonly [number, number, number, number];
  /** Only the houses whose street wall faces within 90 degrees of this bearing: one side of the street. */
  faces?: number;
  /** The least storeys a house shows its street, and the height of its eaves over it (m), from and to by its number. */
  least?: { storeys: number; eaves: readonly [number, number] };
  /** The fronts' walling. */
  walls?: WallShares;
  /** Where the street's draws start (0 to 1), found so that its houses come out nearest its shares. */
  phase?: number;
  /** Of the side and back walls: the shares in hung slate and in bare rubble; the rest take the front's. */
  sides?: { slate: number; rubble: number };
  /** Of the exposed gables, the share hung with slate, whatever the other sides are. */
  gables?: number;
  /**
   * How the fronts are made: a back lane's `cottage` (thick rubble rendered over: small deep windows, a black plinth, no
   * quoins or strings), a `plain` front of the 1950s (wide metal casements, a flat coping), a terrace built as one `row`.
   */
  make?: 'cottage' | 'plain' | 'row';
}

const THREE = 3;
const TWO = 2;

export const STREETS_1967: readonly StreetLine[] = [
  // ------------------------------------------------------------------------------------------ the old town, by the water
  {
    id: 'higher', name: 'Higher Street', roads: ['Higher Street'], within: [-430, 160, -330, 330],
    least: { storeys: THREE, eaves: [8.0, 9.0] },
    phase: 0.3,
    walls: { paint: 40, stucco: 8, roughcast: 12, rubble: 5, slateAbove: 35 }, sides: { slate: 40, rubble: 40 }, gables: 60,
  },
  {
    id: 'market', name: 'Market Street and Union Street', roads: ['Market Street', 'Union Street', 'Market Square'],
    least: { storeys: THREE, eaves: [7.6, 8.6] },
    walls: { paint: 35, stucco: 5, roughcast: 10, slateAbove: 50 }, sides: { slate: 40, rubble: 30 }, gables: 60,
  },
  {
    id: 'foss', name: 'Foss Street', roads: ['Foss Street', 'Foss Slip'],
    least: { storeys: THREE, eaves: [7.0, 7.9] },
    phase: 0.27,
    walls: { paint: 57, roughcast: 10, slateAbove: 33 }, sides: { slate: 40, rubble: 25 }, gables: 60,
  },
  {
    id: 'lower', name: 'Lower Street and Newcomen Road', roads: ['Lower Street', 'Newcomen Road', 'Oxford Street', 'Mansion House Street', 'Hauley Road', 'Raleigh Street'],
    least: { storeys: THREE, eaves: [8.0, 9.0] },
    phase: 0.24,
    walls: { paint: 45, stucco: 8, roughcast: 10, rubble: 4, slateAbove: 33 }, sides: { slate: 35, rubble: 35 }, gables: 60,
  },
  {
    id: 'fairfax', name: 'Fairfax Place', roads: ['Fairfax Place'],
    least: { storeys: THREE, eaves: [8.6, 9.6] },
    phase: 0.06,
    walls: { paint: 40, stucco: 20, slateAbove: 40 }, sides: { slate: 45, rubble: 20 }, gables: 80,
  },
  {
    id: 'smith', name: 'Smith Street', roads: ['Smith Street'],
    least: { storeys: THREE, eaves: [7.8, 8.6] },
    phase: 0.19,
    walls: { paint: 42, roughcast: 40, slateAbove: 18 }, sides: { slate: 35, rubble: 25 }, gables: 80,
  },
  {
    // Two and a half: two storeys and an attic under the slates.
    id: 'close', name: 'Church Close', roads: ['Church Close'],
    least: { storeys: TWO, eaves: [5.8, 6.6] },
    phase: 0.37,
    walls: { paint: 45, roughcast: 40, slateAbove: 15 }, sides: { slate: 35, rubble: 25 }, gables: 80,
  },
  {
    id: 'duke-south', name: 'Duke Street, the south side', roads: ['Duke Street'], faces: 0,
    least: { storeys: THREE, eaves: [9.2, 9.8] },
    phase: 0.64,
    walls: { paint: 60, stucco: 25, slateAbove: 15 }, sides: { slate: 40, rubble: 25 }, gables: 60,
  },
  {
    // Bombed in 1943 and rebuilt plainly in the 1950s and 1960s: heights as they are.
    id: 'duke-north', name: 'Duke Street, the north side', roads: ['Duke Street'], faces: 180,
    walls: { brick: 60, paint: 40 }, sides: { slate: 0, rubble: 0 }, make: 'plain',
  },
  {
    id: 'embankment', name: 'The South Embankment and the Quay', roads: ['South Embankment', 'The Quay'], within: [-330, 100, -260, 420],
    least: { storeys: THREE, eaves: [8.4, 9.4] },
    phase: 0.06,
    walls: { paint: 45, stucco: 45, painted: 5, slateAbove: 5 }, sides: { slate: 25, rubble: 25 },
  },
  // ------------------------------------------------------------------------------------------------ Victoria Road
  {
    id: 'victoria-low', name: 'Victoria Road, lower', roads: ['Victoria Road'], within: [-600, 250, -400, 480],
    least: { storeys: THREE, eaves: [8.0, 8.2] },
    phase: 0.8,
    walls: { paint: 28, stucco: 8, roughcast: 50, rubble: 2, slateAbove: 12 }, sides: { slate: 45, rubble: 25 }, gables: 60,
  },
  {
    id: 'victoria-high', name: 'Victoria Road, upper', roads: ['Victoria Road'], within: [-900, 200, -600, 420],
    least: { storeys: TWO, eaves: [5.6, 6.2] },
    phase: 0.05,
    walls: { brick: 45, painted: 20, paint: 22, roughcast: 13 }, sides: { slate: 0, rubble: 15 },
  },
  // ------------------------------------------------------------------------------------------------ the hills
  {
    id: 'above', name: 'Above Town', roads: ['Above Town'],
    least: { storeys: TWO, eaves: [5.5, 6.2] },
    phase: 0.35,
    walls: { paint: 52, stucco: 8, roughcast: 16, rubble: 16, slateAbove: 8 }, sides: { slate: 12, rubble: 55 },
  },
  {
    // The hill side looks east, over the road to the river; the river side stands on its own walls and keeps its heights.
    id: 'southtown-hill', name: 'Southtown, the hill side', roads: ['Southtown'], faces: 75,
    least: { storeys: THREE, eaves: [8.0, 8.8] },
    walls: { paint: 45, stucco: 42, roughcast: 8, slateAbove: 5 }, sides: { slate: 50, rubble: 25 }, gables: 50,
  },
  {
    id: 'southtown-river', name: 'Southtown, the river side', roads: ['Southtown'], faces: 255,
    phase: 0.24,
    walls: { paint: 45, stucco: 42, roughcast: 8, slateAbove: 5 }, sides: { slate: 50, rubble: 25 }, gables: 50,
  },
  {
    // The south side stands over Undercliff: three storeys to its street.
    id: 'clarence-south', name: 'Clarence Street, the south side', roads: ['Clarence Street'], faces: 335,
    least: { storeys: THREE, eaves: [7.8, 8.4] },
    phase: 0.2,
    walls: { paint: 45, stucco: 10, roughcast: 30, rubble: 5, slateAbove: 10 }, sides: { slate: 40, rubble: 30 }, gables: 50,
  },
  {
    id: 'clarence-north', name: 'Clarence Street, the north side', roads: ['Clarence Street'], faces: 155,
    least: { storeys: TWO, eaves: [5.4, 6.0] },
    phase: 0.09,
    walls: { paint: 45, stucco: 10, roughcast: 30, rubble: 5, slateAbove: 10 }, sides: { slate: 40, rubble: 30 }, gables: 50,
  },
  {
    id: 'clarence-hill', name: 'Clarence Hill', roads: ['Clarence Hill'],
    least: { storeys: TWO, eaves: [5.3, 5.8] },
    phase: 0.19,
    walls: { paint: 50, roughcast: 42, slateAbove: 8 }, sides: { slate: 25, rubble: 25 }, gables: 50, make: 'cottage',
  },
  {
    id: 'lanes', name: 'Crowther\'s Hill, Brown\'s Hill and Undercliff', roads: ['Crowther\'s Hill', 'Brown\'s Hill', 'Undercliff', 'Cox\'s Steps'],
    least: { storeys: TWO, eaves: [5.2, 5.7] },
    phase: 0.57,
    walls: { paint: 50, roughcast: 42, slateAbove: 8 }, sides: { slate: 20, rubble: 25 }, gables: 35, make: 'cottage',
  },
  {
    id: 'southford', name: 'South Ford Road', roads: ['South Ford Road'],
    least: { storeys: TWO, eaves: [5.4, 5.8] },
    phase: 0.89,
    walls: { paint: 55, stucco: 6, roughcast: 25, rubble: 10, slateAbove: 4 }, sides: { slate: 10, rubble: 40 },
  },
  {
    id: 'northford', name: 'North Ford Road and Ford Valley', roads: ['North Ford Road', 'Ford Valley'],
    least: { storeys: TWO, eaves: [5.4, 5.8] },
    phase: 0.11,
    walls: { paint: 62, stucco: 6, roughcast: 22, rubble: 6, slateAbove: 4 }, sides: { slate: 10, rubble: 35 },
  },
  {
    // Built about 1900 for seamen, a row of one design; its houses share one front (the corner house: STREET_HOUSES).
    id: 'lake-south', name: 'Lake Street, the south row', roads: ['Lake Street'], faces: 340,
    least: { storeys: TWO, eaves: [5.8, 6.4] },
    walls: { paint: 1 }, sides: { slate: 0, rubble: 0 }, make: 'row',
  },
  { id: 'lake-corner', name: 'Lake Street, the corner house', roads: [], walls: { brick: 1 } },
  {
    id: 'lake-north', name: 'Lake Street, the north side', roads: ['Lake Street'], faces: 160,
    least: { storeys: TWO, eaves: [5.6, 6.2] },
    walls: { paint: 45, roughcast: 25, stucco: 5, brick: 15, painted: 10 }, sides: { slate: 5, rubble: 25 },
  },
  {
    id: 'roseville', name: 'Roseville Street', roads: ['Roseville Street'],
    least: { storeys: TWO, eaves: [5.5, 5.9] },
    phase: 0.38,
    walls: { brick: 45, painted: 20, paint: 22, roughcast: 13 }, sides: { slate: 0, rubble: 15 },
  },
  {
    // Garages, stores and a few houses of two storeys.
    id: 'mayors', name: 'Mayor\'s Avenue and Flavel Street', within: [-470, 430, -240, 680], roads: ['Mayor\'s Avenue', 'Mayors Avenue', 'Flavel Street', 'Flavel Place', 'King\'s Quay'],
    least: { storeys: TWO, eaves: [5.4, 5.8] },
    phase: 0.2,
    walls: { paint: 55, stucco: 8, roughcast: 25, brick: 8, slateAbove: 4 }, sides: { slate: 10, rubble: 35 },
  },
  // ------------------------------------------------------------------------------------------------ Kingswear
  {
    // Its level rows have a rule of their own for their heights (terrace.ts): the walling of its exposed ends alone.
    id: 'kingswear', name: 'Kingswear, Fore Street and the Contour Roads', roads: ['Fore Street', 'Lower Contour Road', 'Higher Contour Road'], within: [0, -100, 560, 300],
    gables: 50,
  },
];

/** A house that is another line's than its longest street wall says, by its number. */
export interface StreetHouse {
  street: string;
  /** The level its storeys are counted from (m ODN), where a corner house's own is up the hill from its neighbours'. */
  datum?: number;
  /** Its storeys, where it is high enough and only its floors are set to its neighbours'. */
  floors?: number;
  /** Eaves of its own (m ODN), the least that hold its street's storeys: a house near under a file's sight line. */
  eaves?: number;
}
export const STREET_HOUSES: Record<number, StreetHouse> = {
  // The corner shops whose longest walls stand on a side lane: Duke Street's south side (R-6).
  2820: { street: 'duke-south' },
  2930: { street: 'duke-south' },
  // On the Boat Float's west side, not one of the three rebuilt after the bombing.
  2975: { street: 'embankment' },
  // Smith Street's corner with Church Close: its floors run on from the listed house's beside it.
  2904: { street: 'smith', datum: 8.8 },
  // Church Close, under Sgt Sorokin's line from St Saviour's tower to the Boat Float (File 3): two low storeys, as No. 2978's.
  2941: { street: 'close', eaves: 10.1 },
  2946: { street: 'close', eaves: 10.7 },
  // Lower Street: the data's four floors of 3.2 m, between houses of 2.7 m.
  2971: { street: 'lower', floors: 4 },
  // Lake Street's corner house, of brick (R-69).
  2675: { street: 'lake-corner' },
};

const BY_ID = new Map(STREETS_1967.map((s) => [s.id, s]));
export const streetLine = (id: string): StreetLine | undefined => BY_ID.get(id);

const plain = (s: string): string => s.replace(/['’]/g, '').toLowerCase();
const LINES = new Map<string, StreetLine[]>();
for (const s of STREETS_1967) for (const r of s.roads) LINES.set(plain(r), [...(LINES.get(plain(r)) ?? []), s]);

/** The ground the lines cover: nothing outside it is looked up. */
const BOX = [-1000, -420, 600, 760] as const;
const CELL = 16;
/** A street wall's middle is this far or less from the middle of the road that names its street (m). */
export const STREET_REACH_M = 11;
/** And a house with no street wall is its street's by its middle, for its walling alone, within this (m). */
export const BEHIND_REACH_M = 20;

interface Seg {
  name: string;
  a: P2;
  b: P2;
}

const segDist = (s: Seg, e: number, n: number): number => {
  const dx = s.b[0] - s.a[0];
  const dy = s.b[1] - s.a[1];
  const t = Math.max(0, Math.min(1, ((e - s.a[0]) * dx + (n - s.a[1]) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(s.a[0] + dx * t - e, s.a[1] + dy * t - n);
};

/** An outline counter-clockwise in (e, n), with its party walls' flags (the data's `w`) following it. */
export function outlineCcw(r: readonly P2[], w?: string): { ring: readonly P2[]; party: (i: number) => boolean } {
  let a = 0;
  for (let i = 0; i < r.length; i++) a += r[i]![0] * r[(i + 1) % r.length]![1] - r[(i + 1) % r.length]![0] * r[i]![1];
  if (a >= 0) return { ring: r, party: (i) => w?.[i] === '1' };
  // Turned round, the wall after vertex i is the one that was before its old place.
  const n = r.length;
  return { ring: [...r].reverse(), party: (i) => w?.[(2 * n - 2 - i) % n] === '1' };
}

export const ringAreaOf = (r: readonly P2[]): number => Math.abs(r.reduce((a, p, i) => a + p[0] * r[(i + 1) % r.length]![1] - r[(i + 1) % r.length]![0] * p[1], 0)) / 2;

/** A house as the builder drew it (src/render/dart.ts `housesBuilt`). */
export interface HouseBuilt {
  /** handoff: (level12) a house of a level row, at the heights of the long house it was cut from (terrace.ts Terrace.stand). */
  stand?: boolean;
  num: number;
  idx: number;
  /** Its place in a terrace, or the range of a building drawn as its ranges. */
  house?: number;
  part?: number;
  ring: readonly P2[];
  /** Its street's line (`StreetLine.id`). */
  line?: string;
  listed: boolean;
  landmark: boolean;
  /** It keeps the data's heights: a landmark, or a perch. */
  kept: boolean;
  kind: string | null;
  name: string | null;
  shape: string;
  /** Its main street wall (-1 for none), the pavement's level there, and the storeys' lines (m ODN; the storey in m). */
  main: number;
  level?: number;
  datum: number;
  storey: number;
  eaves: number;
  top: number;
  /** Its eaves before its street's line raised them. */
  was: number;
  finish?: number;
  side?: number;
}

/** Bearing (degrees, clockwise from north) a counter-clockwise outline's wall from `a` to `b` faces. */
export const wallBearing = (a: P2, b: P2): number => (Math.atan2(b[1] - a[1], a[0] - b[0]) * 180) / Math.PI;

/**
 * A house's walling by its street's shares. The numbers of a street's houses run together, so each takes the next step of
 * the golden section and not a hash: a street of six then has its shares too, and a house's walling is still its own
 * number's and no neighbour's.
 */
export function streetWalling(line: StreetLine, num: number): WallKind | undefined {
  if (!line.walls) return undefined;
  return share(line.walls as Record<string, number>, line, num, 0) as WallKind;
}

/** What a house's side and back walls, and its exposed gables, are finished in where not as its front. */
export function streetSides(line: StreetLine, num: number): { side: 'front' | 'slate' | 'rubble'; gable: 'side' | 'slate' } {
  const s = line.sides;
  const side = s ? (share({ slate: s.slate, rubble: s.rubble, front: Math.max(0, 100 - s.slate - s.rubble) }, line, num, 1) as 'front' | 'slate' | 'rubble') : 'front';
  const gable = line.gables && share({ slate: line.gables, side: 100 - line.gables }, line, num, 2) === 'slate' ? 'slate' : 'side';
  return { side, gable };
}

const GOLDEN = 0.6180339887498949;
function share(of: Record<string, number>, line: StreetLine, num: number, k: number): string {
  // Each question its own step, so that a house's side does not follow from its front.
  const step = [GOLDEN, Math.SQRT2 - 1, Math.sqrt(3) - 1][k] ?? GOLDEN;
  const keys = Object.keys(of).filter((x) => of[x]! > 0);
  let u = ((num * step + (line.phase ?? 0)) % 1) * keys.reduce((a, x) => a + of[x]!, 0);
  for (const x of keys) if ((u -= of[x]!) < 0) return x;
  return keys[keys.length - 1]!;
}

/**
 * Why an ordinary house keeps its height on a street whose houses are taller, by its number. (Garages, sheds and works keep
 * theirs by their class, `NOT_HOUSES`; a house with no wall on the street has no pavement to count from.)
 */
export const KEEPS_HEIGHT: Record<number, string> = {
  2819: 'a store on Flavel Street, over 200 m²',
  2824: 'a store on Flavel Street, over 200 m²',
  2845: 'an outbuilding behind Flavel Street',
  2846: 'a store behind Flavel Street',
  2847: 'an outbuilding behind Flavel Street',
  2999: 'a store on Mayor’s Avenue',
  3094: 'a store behind the garages at Clarence Street’s foot',
  3183: 'a store at the yard on the river side',
  5319: 'a flat-topped store at the yard on the river side',
  2857: 'a hall, one lofty storey',
  2636: 'an outhouse of 16 m²',
  2731: 'an outhouse of 15 m²',
  3184: 'a shelter on the river side of the Embankment',
};
export const NOT_HOUSES = /garage|industrial|warehouse|shed|barn|greenhouse|school|church|chapel|service|hut|roof|carport|civic|public|hospital/;
/** An outline smaller than this is an outhouse (m²). */
export const LEAST_AREA_M2 = 17;
/** A storey of an old house is seldom lower than this (m, floor to floor), and it is what makes room for one more row. */
const LEAST_STOREY_M = 2.33;

/** The old town's own storey, about its listed houses' (m): a taller front has the rest over its top windows. */
const COMMON_STOREY_M = 2.67;

export interface ToRaise {
  num: number;
  kind: string | null;
  area: number;
  /** The pavement at its main street wall, and the level its storeys are counted from (m ODN). */
  level: number;
  datum: number;
  eaves: number;
  /** Its storeys as it is (m, floor to floor). */
  storey: number;
}

/**
 * What a house's street makes of it: its eaves (m ODN; as they were, or raised), its storeys and their height; undefined to
 * leave it be. A street's raised houses share one storey height, so that their floors meet, and differ in the wall over it.
 */
export interface Raised {
  eaves: number;
  storeys: number;
  storey: number;
}
export function raiseTo(line: StreetLine | undefined, h: ToRaise): Raised | undefined {
  const least = line?.least;
  if (!least || KEEPS_HEIGHT[h.num] || NOT_HOUSES.test(h.kind ?? '') || h.area < LEAST_AREA_M2) return undefined;
  const n = least.storeys;
  const [lo, hi] = least.eaves;
  const has = h.eaves - h.datum;
  const floors = STREET_HOUSES[h.num]?.floors;
  if (floors) return { eaves: h.eaves, storeys: floors, storey: COMMON_STOREY_M };
  if (rowsUnder(has, h.storey) >= n) return undefined;
  const low = STREET_HOUSES[h.num]?.eaves;
  if (low) return { eaves: Math.max(h.eaves, low), storeys: n, storey: (low - 0.25 - h.datum) / (n - 0.28) };
  const at = Math.max(h.level, h.datum);
  // High enough already: at most its floors are set closer. (rowsUnder wants the last row's head 0.25 m under the eaves.)
  if (h.eaves - h.level >= lo - 0.4 && has / n >= LEAST_STOREY_M) return { eaves: h.eaves, storeys: n, storey: Math.min(lo / n, has / n, COMMON_STOREY_M) };
  return { eaves: Math.max(h.eaves, at + lo + (hi - lo) * hash01(h.num, 14)), storeys: n, storey: Math.min(lo / n, COMMON_STOREY_M) };
}

/** The eaves that hold `n` rows of windows at these floors (m ODN): the top row's head 0.25 m under them (`rowsUnder`). */
export const eavesOver = (datum: number, storey: number, n: number): number => datum + storey * (n - 0.28) + 0.27;

/** Which street of the table a house stands on. */
export class StreetIndex {
  private readonly cells = new Map<number, Seg[]>();

  constructor(roads: readonly { n?: string; l: readonly (readonly [number, number])[] }[]) {
    for (const r of roads) {
      if (!r.n) continue;
      const name = plain(r.n);
      for (let i = 1; i < r.l.length; i++) {
        const seg: Seg = { name, a: r.l[i - 1]!, b: r.l[i]! };
        const e0 = Math.min(seg.a[0], seg.b[0]) - BEHIND_REACH_M;
        const e1 = Math.max(seg.a[0], seg.b[0]) + BEHIND_REACH_M;
        const n0 = Math.min(seg.a[1], seg.b[1]) - BEHIND_REACH_M;
        const n1 = Math.max(seg.a[1], seg.b[1]) + BEHIND_REACH_M;
        if (e1 < BOX[0] || e0 > BOX[2] || n1 < BOX[1] || n0 > BOX[3]) continue;
        for (let x = Math.floor(e0 / CELL); x <= Math.floor(e1 / CELL); x++)
          for (let y = Math.floor(n0 / CELL); y <= Math.floor(n1 / CELL); y++) {
            const k = x * 65536 + y;
            const l = this.cells.get(k);
            if (l) l.push(seg);
            else this.cells.set(k, [seg]);
          }
      }
    }
  }

  /** The nearest named road within `reach` of a point. */
  private roadAt(e: number, n: number, reach: number): string | undefined {
    let best: string | undefined;
    let d = reach;
    for (const s of this.cells.get(Math.floor(e / CELL) * 65536 + Math.floor(n / CELL)) ?? []) {
      const q = segDist(s, e, n);
      if (q < d) [d, best] = [q, s.name];
    }
    return best;
  }

  private line(name: string | undefined, e: number, n: number, bearing: number | undefined): StreetLine | undefined {
    if (!name) return undefined;
    return LINES.get(name)?.find((s) => (!s.within || (e >= s.within[0] && n >= s.within[1] && e <= s.within[2] && n <= s.within[3])) && (s.faces === undefined || (bearing !== undefined && Math.abs(((bearing - s.faces + 540) % 360) - 180) <= 90)));
  }

  /**
   * The street of a counter-clockwise outline, given which of its walls are street walls, and the wall that gave it (-1
   * for a house behind the street, which takes the street's walling and not its storeys).
   */
  of(num: number, ring: readonly P2[], street: (i: number) => boolean): { line: StreetLine; edge: number } | undefined {
    const own = streetLine(STREET_HOUSES[num]?.street ?? '');
    if (own) return { line: own, edge: 0 };
    const c = [0, 0];
    for (const p of ring) {
      c[0]! += p[0] / ring.length;
      c[1]! += p[1] / ring.length;
    }
    const [e, n] = c as [number, number];
    if (e < BOX[0] || e > BOX[2] || n < BOX[1] || n > BOX[3]) return undefined;
    let best: { line: StreetLine; edge: number } | undefined;
    let bestLen = 0;
    let named = false;
    for (let i = 0; i < ring.length; i++) {
      if (!street(i)) continue;
      const a = ring[i]!;
      const b = ring[(i + 1) % ring.length]!;
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const [me, mn] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      const name = this.roadAt(me, mn, STREET_REACH_M);
      if (name) named = true;
      if (len <= bestLen) continue;
      const line = this.line(name, me, mn, wallBearing(a, b));
      if (line) [best, bestLen] = [{ line, edge: i }, len];
    }
    if (best) return best;
    if (named) return undefined;
    const line = this.line(this.roadAt(e, n, BEHIND_REACH_M), e, n, undefined);
    return line && { line, edge: -1 };
  }
}
