import * as THREE from 'three';

/**
 * Landmarks drawn as themselves rather than as plain blocks. Each is matched to its OSM footprint by a point
 * inside it; its materials, windows, roof and additions (towers, battlements, a cupola, a flagstaff, a balcony)
 * follow what published descriptions say of it (docs/SOURCES.md L1–L8). Where a description says what is there
 * but not its size, the proportions are estimates (E): the footprints and heights are the data's.
 */

/**
 * Window styles, carried in the integer part of the wall attribute's w (the building shader in src/render/dart.ts).
 * 7 is sash windows on a front hung with slate above the ground floor, as many Dartmouth and Kingswear houses are;
 * 8 is sash windows in navy-painted surrounds over a ground floor of wide windows under a navy fascia, as the Royal
 * Castle Hotel's front is (the owner's photographs; Geograph pictures, docs/SOURCES.md V1–V7); 9 and 10 are
 * half-timbered fronts above shops, dark timbers on white (York House) and white timbers on a coloured front (the
 * pink terrace on the South Embankment), from the owner's photographs of 12 Nov 2026.
 */
export const WIN = { none: 0, sash: 1, tall: 2, slit: 3, brickAndStone: 4, glazed: 5, shopfront: 6, slateHung: 7, navySash: 8, timberDark: 9, timberLight: 10 } as const;

export type Extra =
  /** A square tower on plan (w by d m, faces along `bearingDeg`), from `fromM` to `toM` (m ODN), with a top. */
  | { kind: 'tower'; at: [number, number]; w: number; d: number; bearingDeg: number; fromM: number; toM: number; top: 'battlements' | 'clock-cupola'; walls: number; dressing: number }
  /** A many-sided turret (radius m), from `fromM` to `toM` (m ODN), embattled. */
  | { kind: 'turret'; at: [number, number]; radius: number; sides: number; fromM: number; toM: number; walls: number }
  /** A flagstaff with a yard, foot at `fromM` (m ODN). */
  | { kind: 'flagstaff'; at: [number, number]; fromM: number; height: number }
  /** A first-floor balcony with a tented canopy on thin columns along the wall from a to b (outward to the right of a→b). */
  | { kind: 'veranda'; a: [number, number]; b: [number, number]; floorM: number; topM: number; depth: number; canopy: number }
  /** Balconies with glass fronts along a wall a→b at these floor levels (m ODN). */
  | { kind: 'balconies'; a: [number, number]; b: [number, number]; floorsM: number[]; depth: number; rail?: number }
  /** Gables standing out of the roof along the wall a→b (`count` of them side by side, facing out), from the eaves (m ODN). */
  | { kind: 'gables'; a: [number, number]; b: [number, number]; count: number; eavesM: number; rise: number; depth: number; wall: number; roof: number; board: number; timber?: number }
  /** A canted (three-sided) bay on the wall a→b at `f` (0…1) along it, `width` wide, from `fromM` to `toM` (m ODN), topped flat or with a lead dome. */
  | { kind: 'bay'; a: [number, number]; b: [number, number]; f: number; width: number; depth: number; fromM: number; toM: number; walls: number; frame: number; dome?: number }
  /** A chimney stack (brick, E) with pots, from `fromM` to `toM` (m ODN). */
  | { kind: 'stack'; at: [number, number]; w: number; d: number; bearingDeg: number; fromM: number; toM: number; colour: number }
  /**
   * A paved terrace at `floorM` (m ODN) out from the wall a→b, with a rail along its edge and tables with parasols;
   * `glass` for a glass balustrade, `downToM` to carry its front down as a wall to that height.
   */
  | { kind: 'terrace'; a: [number, number]; b: [number, number]; floorM: number; depth: number; tables: number; glass?: boolean; downToM?: number; deck?: number }
  /** A clock face (radius m) centred at `at`, `y` (m ODN), facing the bearing `facingDeg`: dark dial, gilt ring and hands. */
  | { kind: 'clock'; at: [number, number]; y: number; radius: number; facingDeg: number }
  /**
   * A colonnade or porch: `columns` round columns on a line `depth` m out from the wall a→b, from `fromM` to `toM`
   * (m ODN), carrying an entablature and a flat roof back to the wall (graphics tranche 5).
   */
  | { kind: 'portico'; a: [number, number]; b: [number, number]; depth: number; fromM: number; toM: number; columns: number; radius: number; colour: number; roof: number };

export interface Look {
  /** sRGB colours. */
  walls: number;
  roof: number;
  win: number;
  /** Roof override: 'p' perimeter slopes round a flat top (large complex ranges), 'g' gable on the long axis, 'f' flat. */
  shape?: 'p' | 'g' | 'f';
  /** For 'p' and 'g': eaves below the data's top (m). */
  roofDrop?: number;
  parapet?: 'battlements' | 'corbelled-battlements' | 'cornice-balustrade' | 'cornice';
  /** For 'g': the ridge's bearing (deg), where it is not the footprint's long axis (the parts of a terrace). */
  ridgeDeg?: number;
}

/**
 * One of several buildings drawn in one footprint (graphics tranche 5): a terrace that OSM maps as one outline, or a
 * church's aisles side by side. A slice of the footprint from fraction f[0] to f[1] of its length, measured from the
 * end nearest the spec's `parts.from`, with its own look and heights.
 */
export interface Part extends Partial<Look> {
  name: string;
  f: [number, number];
  /** Eaves and top (m ODN); the base is the footprint's. */
  heights?: { eaves: number; top: number };
  extras?: (base: number, top: number, ring: [number, number][]) => Extra[];
}

export interface LandmarkSpec extends Look {
  id: string;
  /** A point inside the footprint (local e, n). */
  at: [number, number];
  /** Heights (m ODN) to use instead of the data's, where photographs show the data is wrong (E). */
  heights?: { base: number; eaves: number; top: number };
  /** Extras, given the footprint's base and top (m ODN) and its ring (counter-clockwise). */
  extras?: (base: number, top: number, ring: [number, number][]) => Extra[];
  /**
   * Several buildings in this footprint: slices along its long axis (or across it, `across`), measured from the end
   * nearest `from` (src/render/landmarks.ts partsOf).
   */
  parts?: { from: [number, number]; across?: boolean; list: Part[] };
  source: string;
  /** What the model is not: the limits of what the footprint and the photographs show (graphics tranche 5). */
  isNot?: string;
}

const BRICK = 0x9a4d3c;
const PORTLAND = 0xe6e0d0;
// Slate as it reads in the owner's photographs: mid grey (a bluer or darker slate turns navy under the sky).
const SLATE = 0x4a4743;
// Grey-buff rubble, as the castles and St Petrox look in the photographs (lightened in tranche 5 to the sunlit
// stone of Geograph LM15–LM18).
const RUBBLE = 0x857f74;
const LEAD = 0x6f7d78;

/** The bespoke landmarks (positions in the OSM footprints; see SOURCES.md for each description). */
export const LANDMARKS: LandmarkSpec[] = [
  {
    id: 'brnc',
    at: [-640, 1000],
    walls: BRICK,
    roof: SLATE,
    win: WIN.brickAndStone,
    shape: 'p',
    roofDrop: 3.5,
    parapet: 'cornice-balustrade',
    // The central entrance block's tower in the middle of the 150 m river front (azimuth 141°), set in 7 m, and
    // the towers with cupolas on the pavilions at each end of the front (the owner's photographs from the river).
    extras: (base, top) => [
      { kind: 'tower', at: [-639.4, 1002.1], w: 9, d: 9, bearingDeg: 50.7, fromM: base, toM: top + 13, top: 'clock-cupola', walls: BRICK, dressing: PORTLAND },
      { kind: 'tower', at: [-704, 926], w: 6, d: 6, bearingDeg: 50.7, fromM: base, toM: top + 5, top: 'clock-cupola', walls: BRICK, dressing: PORTLAND },
      { kind: 'tower', at: [-561, 1046], w: 6, d: 6, bearingDeg: 50.7, fromM: base, toM: top + 5, top: 'clock-cupola', walls: BRICK, dressing: PORTLAND },
    ],
    source: 'Britannia Royal Naval College (Aston Webb, 1899–1905): Flemish-bond brick with Portland stone dressings, slate roofs, a central entrance block with a balustraded parapet and a central clock tower (Historic England list entry 1208626, via search; photographs, including the owner\'s from the river). Tower and cupola proportions E.',
  },
  {
    id: 'dartmouth-castle',
    at: [529, -637],
    walls: RUBBLE,
    roof: RUBBLE,
    win: WIN.slit,
    shape: 'f',
    parapet: 'battlements',
    // The walls between the towers lower than the towers (Geograph LM15–LM18): the data's top is the square tower's.
    heights: { base: 1, eaves: 9.5, top: 9.5 },
    // The square tower rising behind the round gun tower, as the owner's photographs show it from the river, with a
    // stair turret standing above its battlements at one corner; the round gun tower on the outline's rounded east
    // end, facing the river (LM15, LM16).
    extras: (base) => [
      { kind: 'tower', at: [523, -633], w: 8, d: 8, bearingDeg: 30, fromM: base, toM: base + 14.5, top: 'battlements', walls: RUBBLE, dressing: 0x8b857a },
      { kind: 'tower', at: [525.6, -637.4], w: 2.8, d: 2.8, bearingDeg: 30, fromM: base + 12, toM: base + 18, top: 'battlements', walls: RUBBLE, dressing: 0x8b857a },
      { kind: 'turret', at: [537.4, -637.6], radius: 4.0, sides: 20, fromM: base, toM: base + 10.6, walls: RUBBLE },
    ],
    source: 'Dartmouth Castle gun tower (1481): stone artillery tower, round and square towers together at the water (Historic England photograph captions, via search; the owner\'s photographs; Geograph LM15–LM18 from the river). Battlement spacing, the towers\' heights and the stair turret\'s size E.',
    isNot: 'Not a survey of the castle: which part of the outline is the round tower, the heights, the gun ports and the turret are read from photographs (E). The Old Battery\'s guns and the lighthouse are not modelled.',
  },
  {
    id: 'dartmouth-castle-battery',
    at: [544, -696],
    walls: RUBBLE,
    roof: RUBBLE,
    win: WIN.slit,
    shape: 'f',
    parapet: 'battlements',
    source: 'Dartmouth Castle, southern works (gun platforms): stone. Detail E.',
  },
  {
    id: 'st-saviours',
    at: [-396, 346],
    walls: 0x7d776d,
    roof: SLATE,
    win: WIN.tall,
    shape: 'g',
    roofDrop: 0,
    // The tall west tower (21 m, E) in grey stone, embattled with pinnacles at its corners, and the clock on the face
    // that looks down the nave to the river.
    extras: (base, _top, ring) => {
      const brg = longAxisDeg(ring);
      const t = (brg * Math.PI) / 180;
      const along = ring.map(([e, n]) => e * Math.sin(t) + n * Math.cos(t));
      const across = ring.map(([e, n]) => e * Math.cos(t) - n * Math.sin(t));
      const westIsLo = Math.sin(t) > 0;
      const endAlong = westIsLo ? Math.min(...along) + 3.2 : Math.max(...along) - 3.2;
      const mid = across.reduce((a, x) => a + x, 0) / across.length;
      const pos = (al: number): [number, number] => [al * Math.sin(t) + mid * Math.cos(t), al * Math.cos(t) - mid * Math.sin(t)];
      const w = 5.5;
      const h = 21;
      const east = westIsLo ? 1 : -1;
      return [
        { kind: 'tower', at: pos(endAlong), w, d: w, bearingDeg: brg, fromM: base, toM: base + h, top: 'battlements', walls: 0x7d776d, dressing: 0x8f897e },
        { kind: 'clock', at: pos(endAlong + east * (w / 2 + 0.06)), y: base + h * 0.7, radius: 1.1, facingDeg: (brg + (east > 0 ? 0 : 180)) % 360 },
      ];
    },
    source: "St Saviour's church, Dartmouth (Grade I, Historic England list entry 1293197): a tall unbuttressed west tower (Historic England's description, as quoted in search results; the full entry could not be read from here) and a plain embattled tower (GENUKI; docs/SOURCES.md V5). The picture of the South Embankment by Tom Jolliffe, 2016 (Geograph 5221398, CC BY-SA 2.0, docs/SOURCES.md V3) shows it from the river in grey stone with pinnacles at its corners and a clock under the belfry. The tower's height (21 m), size and the clock's size and height are estimates from the picture (E); the nave's walls and slate roof follow the data's footprint.",
  },
  {
    id: 'castle-tea-room',
    at: [535, -681],
    walls: RUBBLE,
    roof: SLATE,
    win: WIN.sash,
    source: 'The castle\'s tea room (OSM): a stone building under slate, as the buildings round the castle are in the owner\'s photographs. Details E.',
  },
  {
    id: 'st-petrox',
    at: [509, -648],
    // Limewashed walls under slate, as the owner's aerial photograph shows (the tower in grey stone); the river end
    // shows two gables side by side, a nave and aisle each under its own roof (Geograph LM15, LM16, LM18): three
    // ridges on the long axis (E: the third, out of sight from the river, from the outline's width).
    walls: 0xd9d1bb,
    roof: SLATE,
    win: WIN.tall,
    shape: 'g',
    roofDrop: 0,
    heights: { base: 8, eaves: 12.6, top: 16.2 },
    parts: {
      from: [512, -656],
      across: true,
      list: [
        {
          name: 'south-aisle',
          f: [0, 0.34],
          // The two-stage west tower, embattled (the data's top).
          extras: (base) => [{ kind: 'tower', at: [500, -645], w: 5, d: 5, bearingDeg: 75, fromM: base, toM: 23, top: 'battlements', walls: RUBBLE, dressing: 0x8b857a }],
        },
        { name: 'nave', f: [0.34, 0.68] },
        { name: 'north-aisle', f: [0.68, 1] },
      ],
    },
    source: 'St Petrox church (1641): two-stage west tower, round-arched windows (listed building description, via search); gables side by side at the east end (Geograph LM15, LM16, LM18). Tower position at the west end, its size and the aisles\' widths E.',
    isNot: 'The window tracery, the churchyard and the tower\'s stages are not modelled; the third gable is inferred (E).',
  },
  {
    id: 'kingswear-castle',
    at: [965, -668],
    // Grey-buff slate rubble as it reads in daylight (Geograph LM19; it was drawn near-black before tranche 5).
    walls: 0x857d71,
    roof: 0x857d71,
    win: WIN.slit,
    shape: 'f',
    parapet: 'corbelled-battlements',
    // The octagonal stair turret on the north-west corner (the round part of the footprint).
    extras: (base, top) => [{ kind: 'turret', at: [956, -657], radius: 3, sides: 8, fromM: base, toM: top + 3, walls: 0x56524d }],
    source: 'Kingswear Castle (1491–1502): square on plan, corbelled embattled parapet, octagonal stair turret on the north-west corner; slate rubble with red sandstone dressings (Historic England list entry 1108543, via search; Geograph LM19). Turret height E.',
    isNot: 'The gun ports, the red sandstone dressings and the later house against it are not modelled; heights are the data\'s.',
  },
  {
    id: 'rdyc',
    at: [2, 1],
    // Matched here, drawn by src/render/rdyc.ts: red brick and white render under slate, from photographs.
    walls: 0x9b4a37,
    roof: SLATE,
    win: WIN.sash,
    source: 'Royal Dart Yacht Club clubhouse, Priory Street, Kingswear (1881): ground-floor bar and dining area opening onto a riverside terrace; upstairs a formal dining room, the Quarter Deck function room and a large balcony overlooking the harbour (Wikipedia, via search). Modelled from the owner\'s photographs of the river front (October 2026, src/render/rdyc.ts): a red-brick wing with its gable to the river (bay window, RDYC sign, porch), a round turret with a conical roof, a white balcony on posts over the terrace, a white-rendered south wing, the flagstaff, a stone sea wall. Proportions E.',
  },
  {
    id: 'bayards-fort',
    at: [-290, -13],
    // Drawn by src/render/bayards.ts (an open round tower with its gunports); the footprint is added in
    // src/app/geoLoader.ts so that boats meet its wall.
    walls: 0x8a8170,
    roof: 0x5c6e3a,
    win: WIN.none,
    source: "Bayard's Cove Fort, Dartmouth: a small Tudor artillery blockhouse protecting the town quay, a round tower with eleven gunports for heavy guns round its ground floor close to sea level, managed by English Heritage (English Heritage; Historic England; Wikipedia; via search, 4 Nov 2026). Position 50.34789 N, 3.57749 W. Size and height judged from the owner's photographs (E).",
  },
  {
    id: 'rdyc-north',
    at: [-3, 20],
    // North of the club, behind the hedge and the sea wall: cream render under slate, set back and lower than the
    // clubhouse (owner's photographs, 28 Oct 2026; re-read 4 Nov 2026: the earlier red brick and clay tile made
    // a block that dominated the club, which the photographs do not show).
    walls: 0xeee8d8,
    roof: SLATE,
    win: WIN.sash,
    shape: 'g',
    heights: { base: 3.0, eaves: 8.0, top: 11.0 },
    source: "The houses immediately north of the club on Priory Street: light render under slate, behind a hedge and the sea wall (the owner's photographs, October 2026). Heights, roof form and colours E.",
  },
  {
    id: 'rdyc-south',
    at: [15, -39],
    walls: 0xf1f0ea,
    roof: SLATE,
    win: WIN.sash,
    shape: 'g',
    // On the sea wall, two storeys and an attic (the data's base of 0.5 m ODN is the foreshore beside it).
    heights: { base: 2.6, eaves: 8.2, top: 12.0 },
    source: "The white-rendered houses with slate roofs south of the club, behind its pontoon (the owner's photographs, October 2026). Heights and colours E.",
  },
  {
    id: 'rdyc-south-east',
    at: [27, -16],
    walls: 0xeeece4,
    roof: SLATE,
    win: WIN.sash,
    shape: 'g',
    source: "A white-rendered house behind the club's south wing (the owner's photographs, October 2026). Colours E.",
  },
  {
    id: 'royal-dart-hotel',
    at: [12, 54],
    // Matched here, drawn by src/render/royalDart.ts from the owner's photographs (5 Nov 2026, P8).
    walls: 0xf1e8d0,
    roof: 0x8c9399,
    win: WIN.sash,
    source: "The Royal Dart, Kingswear (c. 1850, Italianate, Grade II; the Royal Dart Hotel until it fell into disrepair, refurbished for Darthaven Marina as five apartments and a commercial unit, with a zinc-clad roof, Hydrock, Gillespie Yunnie Architects and Waterside Properties, via search): river front with a wide splayed two-storey bay and a cast-iron balcony with a tented roof on thin iron columns (Historic England list entry 1146644, via search). Modelled from the owner's photographs of 5 Nov 2026 (src/render/royalDart.ts): cream render, a low hipped roof on deep bracketed eaves, the bay with two balconies under a grey tented canopy, the ROYAL DART BARS sign, a navy base on a granite plinth at the water. Storey heights, the balconies and the canopy's profile E.",
  },
  {
    id: 'royal-dart-wing',
    at: [15, 62.2],
    walls: 0xf4f3ee,
    roof: SLATE,
    win: WIN.glazed,
    source: "The Royal Dart's north wing beside the passenger ferry's gangway: white, a first floor of large windows over an open loggia on white columns where the gangway lands, a slate roof and a small square lantern (the owner's photographs, 5 Nov 2026; drawn by src/render/royalDart.ts). Its heights and details E.",
  },
  {
    id: 'royal-castle-hotel',
    at: [-375, 390],
    walls: 0xf4f3ee,
    roof: SLATE,
    win: WIN.navySash,
    shape: 'p',
    roofDrop: 2.9,
    parapet: 'battlements',
    // Four storeys and a parapet over the Quay (the picture), where the data's top (9.4 m ODN) would give two.
    heights: { base: 2.3, eaves: 2.3 + 11.8, top: 2.3 + 11.8 + 2.9 },
    // The turrets at the front's corners, rising a little above the parapet, white like the front.
    extras: (base, top, ring) => {
      const [a, b] = facing(ring, 30, 130);
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const ue = (b[0] - a[0]) / len;
      const un = (b[1] - a[1]) / len;
      const brg = (Math.atan2(ue, un) * 180) / Math.PI;
      // 0.6 m along the front from each corner and 0.4 m in from its face (E).
      const at = (p: [number, number], s: number): [number, number] => [p[0] + ue * 0.6 * s - un * 0.4, p[1] + un * 0.6 * s + ue * 0.4];
      const eaves = top - 2.9;
      return [at(a, 1), at(b, -1)].map((p): Extra => ({ kind: 'tower', at: p, w: 1.5, d: 1.5, bearingDeg: brg, fromM: base, toM: eaves + 0.3, top: 'battlements', walls: 0xf4f3ee, dressing: 0xeceae2 }));
    },
    source: "The Royal Castle Hotel, the Quay, Dartmouth, facing the Boatfloat: a white front of four storeys, its sash windows in navy-painted surrounds, ROYAL CASTLE HOTEL in gold letters between the upper floors, a castellated parapet with turrets at the corners, a slate roof with dormers and a chimney behind it, wide windows under a navy fascia on the ground floor (picture by Mike White, 2008, Geograph 940043, CC BY-SA 2.0, docs/SOURCES.md V2; the owner's photographs of the Quay). The lettering is drawn by src/render/royalCastle.ts. Heights, the turrets' size and the letter size E.",
  },
  // ---- The South Embankment and the Boatfloat, Dartmouth (the owner's photographs of 12 Nov 2026, docs/SOURCES.md
  // V8–V12). Which footprints these are is judged from their order along the Embankment in the photographs (E).
  {
    id: 'york-house',
    at: [-304, 348],
    walls: 0xf1efe9,
    roof: SLATE,
    win: WIN.timberDark,
    shape: 'g',
    heights: { base: 2.6, eaves: 2.6 + 11.4, top: 2.6 + 11.4 + 3.4 },
    extras: (base, top, ring) => {
      const eaves = top - 3.4;
      const [na, nb] = facingDir(ring, 0);
      const [ea, eb] = facingDir(ring, 90);
      const floors = [base + 2.85, base + 5.65];
      return [
        { kind: 'gables', a: na, b: nb, count: 3, eavesM: eaves - 0.1, rise: 3.2, depth: 3.7, wall: 0xf1efe9, roof: SLATE, board: 0x161616, timber: 0x161616 },
        { kind: 'balconies', a: na, b: nb, floorsM: floors, depth: 0.9, rail: 0xf2f1ec },
        { kind: 'balconies', a: ea, b: eb, floorsM: floors, depth: 0.9, rail: 0xf2f1ec },
        { kind: 'stack', at: [-310.2, 347.4], w: 1.0, d: 1.6, bearingDeg: 90, fromM: top - 1.5, toM: top + 1.8, colour: 0x9a4d3c },
        { kind: 'stack', at: [-299.2, 347.6], w: 1.0, d: 1.6, bearingDeg: 90, fromM: top - 1.5, toM: top + 1.8, colour: 0x9a4d3c },
      ];
    },
    source: "York House, South Embankment, Dartmouth, facing the Boatfloat: a half-timbered Victorian building of four storeys (probably 1893, by E. H. Back, the borough surveyor), timber-framed show fronts, gables with diagonal bracing and bargeboards with finials (Historic England list entry 1197512 and the Wrenn report, as quoted in search results, docs/SOURCES.md V13). As the owner's photographs of 12 Nov 2026 show it: black timbers on white, three gables to the Boatfloat, white balconies on the upper floors, tall brick stacks, shops below. That this footprint is York House is judged from the photographs (E); heights, the gables' size and the timbers' spacing E.",
  },
  {
    id: 'south-embankment-yellow',
    at: [-304, 339],
    walls: 0xe9cf6a,
    roof: SLATE,
    win: WIN.sash,
    heights: { base: 2.5, eaves: 10.9, top: 13.9 },
    extras: (base, top, ring) => {
      const [ea, eb] = facingDir(ring, 90);
      return [
        { kind: 'gables', a: ea, b: eb, count: 1, eavesM: top - 3.1, rise: 3.0, depth: 8, wall: 0xe9cf6a, roof: SLATE, board: 0xf2f1ec },
        { kind: 'balconies', a: ea, b: eb, floorsM: [base + 2.85, base + 5.65], depth: 0.9, rail: 0x1b1d20 },
      ];
    },
    source: "On the South Embankment next to York House: a yellow front with black balconies across the first and second floors and a gable to the river (the owner's photographs of 12 Nov 2026). OSM names the footprint The Angel; which building it is, its heights and colours are judged from the photographs (E).",
  },
  ...([[-302, 331], [-302, 325], [-302, 318]] as [number, number][]).map(
    (at, i): LandmarkSpec => ({
      id: `south-embankment-pink-${i + 1}`,
      at,
      walls: 0xe9a9b4,
      roof: SLATE,
      win: WIN.timberLight,
      heights: { base: 2.5, eaves: 12.0, top: 15.4 },
      extras: (base, top, ring) => {
        const [ea, eb] = facingDir(ring, 90);
        return [
          { kind: 'gables', a: ea, b: eb, count: 1, eavesM: top - 3.5, rise: 3.4, depth: 6, wall: 0xe9a9b4, roof: SLATE, board: 0xf4f3ee, timber: 0xf4f3ee },
          { kind: 'balconies', a: ea, b: eb, floorsM: [base + 2.85, base + 5.65], depth: 0.9, rail: 0xf4f3ee },
        ];
      },
      source: "The pink terrace on the South Embankment, between the yellow front and the Lower Ferry: white mock timbering on pink, three gables to the river with white bargeboards and finials, white balconies on the first and second floors, shops below (the owner's photographs of 12 Nov 2026). Taken as the three footprints OSM names the Yorkshire Building Society, The Seahorse and The Raleigh Court, one gable each (E); heights and colours E.",
    }),
  ),
  {
    id: 'dartmouth-yacht-club',
    at: [-300, 145],
    walls: 0xece0bd,
    roof: SLATE,
    win: WIN.sash,
    heights: { base: 2.5, eaves: 8.9, top: 13.4 },
    extras: (base, top, ring) => {
      const [ea, eb] = facingDir(ring, 90);
      return [
        { kind: 'gables', a: ea, b: eb, count: 1, eavesM: 8.8, rise: 3.6, depth: 5, wall: 0xece0bd, roof: SLATE, board: 0xf2f1ec },
        ...[0.27, 0.73].map((f): Extra => ({ kind: 'bay', a: ea, b: eb, f, width: 2.6, depth: 0.75, fromM: base + 2.9, toM: base + 5.4, walls: 0xece0bd, frame: 0xf2f1ec })),
      ];
    },
    source: "Dartmouth Yacht Club on the South Embankment (OSM names the footprint): cream render, a gable to the Embankment with a round-headed window, two canted bays on the first floor, DARTMOUTH YACHT CLUB in gold on a navy board over the ground floor (the owner's photograph at night, 12 Nov 2026; the sign drawn by src/render/signs.ts). Heights and the bays' size E.",
  },
  ...([[-309, 241], [-310, 247], [-307, 254]] as [number, number][]).map(
    (at, i): LandmarkSpec => ({
      id: `cottage-hospital-${i + 1}`,
      at,
      walls: 0xa04c38,
      roof: SLATE,
      win: WIN.sash,
      shape: 'g',
      heights: { base: 2.5, eaves: 8.1, top: 11.4 },
      extras: i === 1
        ? (base, _top, ring) => {
          const [ea, eb] = facingDir(ring, 90);
          return [{ kind: 'bay', a: ea, b: eb, f: 0.5, width: 2.8, depth: 0.9, fromM: base + 2.8, toM: base + 5.4, walls: 0xe8e2d4, frame: 0xf2f1ec, dome: LEAD }];
        }
        : i === 2
          ? (base, _top, ring) => {
            const [ea, eb] = facingDir(ring, 90);
            return [{ kind: 'balconies', a: ea, b: eb, floorsM: [base + 2.85], depth: 0.8, rail: 0x1b1d20 }];
          }
          : undefined,
      source: "Dartmouth's old cottage hospital on the South Embankment (OSM: hospital): red brick with stone bands, gables to the river, a canted bay under a lead cap, a first-floor balcony with an iron railing, slate roofs (the owner's photographs of 12 Nov 2026). Its heights and details E. An architect's picture among the photographs shows the site redeveloped; it is not drawn, as it is not known to be built.",
    }),
  ),
  {
    id: 'cottage-hospital-annexe',
    at: [-310, 232],
    walls: 0xe6e2da,
    roof: 0x5d6b77,
    win: WIN.glazed,
    shape: 'f',
    source: "The later, flat-roofed building beside the old cottage hospital (the owner's aerial photograph, 12 Nov 2026): light panels and large windows, a flat roof. Colours E.",
  },
  {
    id: 'dartmouth-station',
    at: [-276, 371],
    // Drawn by src/render/station.ts.
    walls: 0xe8cf7a,
    roof: 0x4a4f55,
    win: WIN.glazed,
    source: "The former Dartmouth station on the South Embankment by the Boatfloat: the Great Western Railway's booking office for the trains across the river at Kingswear, which never had a railway; Grade II, now a restaurant (Historic England 'Former Dartmouth Station', Wikipedia and CAMRA, via search, docs/SOURCES.md V14). As the owner's photographs of 12 Nov 2026 show it: one storey of pale yellow boarding with maroon trim and big windows, a hipped slate roof with a raised lantern along its ridge and iron cresting, a canopy along the front and a gabled canopy on posts at its end. Its size is the footprint's; heights and details E.",
  },
  // ---- The top of the Square, Kingswear, facing the river up the Lower Ferry's slipway (the owner's photographs,
  // 5 Nov 2026, P8: which footprints these are is judged from where they stand in the photographs, E).
  {
    id: 'kingswear-square-north',
    at: [41, 50.5],
    walls: 0xeee5cc,
    roof: SLATE,
    win: WIN.sash,
    source: "At the top of the Square, north: three storeys in cream render with round-headed windows and string courses, a slate roof (the owner's photographs, 5 Nov 2026). Which footprint it is, and its colours, E.",
  },
  {
    id: 'kingswear-square-stone',
    at: [40, 40.5],
    walls: 0x8f7e6c,
    roof: SLATE,
    win: WIN.sash,
    source: "At the top of the Square beside the slipway: three storeys of rubble stone with red-brick arches over white sashes, string courses, a shopfront and a slate roof with brick stacks (the owner's photograph from the river, 5 Nov 2026; painted pink in older photographs). Which footprint it is, and its colours, E.",
  },
  {
    id: 'dart-marina-hotel',
    at: [-289, 1033],
    walls: 0xf4f4f0,
    roof: 0x585d63,
    win: WIN.glazed,
    shape: 'f',
    // On the river (east) front.
    extras: (base, top, ring) => {
      const [a, b] = facing(ring, 45, 135);
      return [{ kind: 'balconies', a, b, floorsM: [base + 3.2, base + 6.2].filter((y) => y < top - 1), depth: 1.6 }];
    },
    source: 'Dart Marina Hotel, Sandquay (Overture place 50.35719, -3.57733; its building is the nearest footprint): rooms with river views, some with balconies (venue listing, via search). White walls and balcony fronts E.',
  },
  // ---- Noss on Dart (the former Philip & Son shipyard): the owner's photographs of 5 Nov 2026 (P5).
  {
    id: 'noss-philip-hall',
    at: [-188, 2106],
    walls: BRICK,
    roof: 0x54585b,
    win: WIN.glazed,
    shape: 'g',
    roofDrop: 3.2,
    source: "The former Philip & Son shipbuilding hall at Noss, kept in the 2023 redevelopment (NO1): red brick, a grey pitched roof, PHILIP & SON LTD · SHIPBUILDERS & ENGINEERS on its gable with three round windows above, glazed below (the owner's photographs, 5 Nov 2026; the lettering is drawn by src/render/noss.ts). That this footprint, the largest at the waterfront, is the hall is an estimate (E).",
  },
  {
    id: 'noss-shed',
    at: [-247, 2126],
    walls: BRICK,
    roof: 0x54585b,
    win: WIN.sash,
    shape: 'g',
    roofDrop: 2.4,
    source: "Noss on Dart: the brick shed at the water's edge beside the hall (the owner's aerial photograph, 5 Nov 2026: red brick sheds with grey roofs). Colours E.",
  },
  ...([[-75.5, 2134.5], [-63, 2013], [-35, 1988]] as [number, number][]).map(
    (at, i): LandmarkSpec => ({
      id: `noss-commercial-${i + 1}`,
      at,
      walls: 0xa9824f,
      roof: 0x45494c,
      win: WIN.glazed,
      shape: 'g',
      roofDrop: 2,
      source: "Noss on Dart's new commercial buildings (2023, NO1): larch-clad walls, dark grey roofs and large glazing, as the owner's photograph of 5 Nov 2026 shows one of them. Which footprints are the new buildings, and their cladding, are estimates (E).",
    }),
  ),
  // ---- Sandquay (Britannia Royal Naval College's waterfront): the owner's photographs of 5 Nov 2026 (P6).
  ...([[-406, 1298], [-386, 1262]] as [number, number][]).map(
    (at, i): LandmarkSpec => ({
      id: `sandquay-boathouse-${i + 1}`,
      at,
      walls: 0xf1f1ec,
      roof: 0x6f9a7c,
      win: WIN.sash,
      shape: 'g',
      roofDrop: 2.5,
      source: "BRNC's Sandquay boathouses behind the pier: white walls under pale green roofs (the owner's photographs, 5 Nov 2026). Which footprints they are is an estimate (E).",
    }),
  ),
  ...([[-448, 1363], [-435, 1363]] as [number, number][]).map(
    (at, i): LandmarkSpec => ({
      id: `sandquay-shed-${i + 1}`,
      at,
      walls: 0x2f4a3c,
      roof: 0x5a5f62,
      win: WIN.none,
      source: "Sandquay: the dark green timber sheds at the water's edge behind the Hindostan's berth (the owner's photograph, 5 Nov 2026). Colours E.",
    }),
  ),
  // ---- Dittisham, the Quay (graphics tranche 5): Geograph photographs LM1–LM8 (docs/SOURCES.md, licences there). The
  // pub and its neighbours are one OSM outline (26 m along the shore); the photographs show three houses under one
  // roofline, the Ferry Boat Inn at the south end, and north of them a row of lower painted cottages to the jetty.
  {
    id: 'dittisham-quay-terrace',
    at: [-1597, 3823],
    walls: 0x8a8580,
    roof: SLATE,
    win: WIN.sash,
    shape: 'g',
    // Three storeys below the eaves in every photograph; the data's top (8 m over the quay) is too low for that (E).
    heights: { base: 3.2, eaves: 11.0, top: 13.5 },
    parts: {
      from: [-1592, 3810],
      list: [
        {
          name: 'ferry-boat-inn',
          f: [0, 0.27],
          walls: 0xe3a2bd,
          // The bar's wide window in a flat-topped bay on the front, under a dark fascia (LM3).
          extras: (base, _top, ring) => {
            const [a, b] = facingDir(ring, 67);
            return [
              { kind: 'bay', a, b, f: 0.5, width: 3.4, depth: 1.1, fromM: base + 0.15, toM: base + 2.8, walls: 0xe3a2bd, frame: 0x24262a },
              ridgeStack(ring, [-1592, 3810], 0.92, 157, 12.2, 14.7),
            ];
          },
        },
        { name: 'stone-house', f: [0.27, 0.65], extras: (_b, _t, ring) => [ridgeStack(ring, [-1592, 3810], 0.95, 157, 12.2, 14.7)] },
        { name: 'cream-house', f: [0.65, 1], walls: 0xede3c3, extras: (_b, _t, ring) => [ridgeStack(ring, [-1592, 3810], 0.94, 157, 12.2, 14.7)] },
      ],
    },
    source:
      "Dittisham, the Quay: the Ferry Boat Inn (pink, its name on a dark board across the front, the bar's window in a bay), then a grey stone house and a cream one, three storeys under one slate roofline (Geograph LM1–LM5, LM8). The OSM outline is the three together; where each house starts is read from the photographs (E: about 7, 10 and 9 m).",
    isNot:
      'Not a survey: the split between the three houses, the heights, the bay and the stacks are read from photographs (E). The side wall\'s painted lettering, the porch, hanging baskets and the slipway steps are not modelled.',
  },
  {
    id: 'dittisham-quay-cottages',
    at: [-1606, 3845],
    walls: 0xf0eee6,
    roof: SLATE,
    win: WIN.sash,
    shape: 'g',
    ridgeDeg: 157,
    heights: { base: 2.5, eaves: 7.9, top: 10.4 },
    parts: {
      from: [-1604, 3839],
      list: [
        { name: 'blue', f: [0, 0.17], walls: 0xa7c6dc, extras: (_b, _t, ring) => [ridgeStack(ring, [-1604, 3839], 0.9, 157, 9.4, 11.4)] },
        { name: 'pink', f: [0.17, 0.33], walls: 0xe8bac7, extras: (_b, _t, ring) => [ridgeStack(ring, [-1604, 3839], 0.9, 157, 9.4, 11.4)] },
        { name: 'white', f: [0.33, 0.5] },
        { name: 'yellow', f: [0.5, 0.7], walls: 0xeee0b0, extras: (_b, _t, ring) => [ridgeStack(ring, [-1604, 3839], 0.9, 157, 9.4, 11.4)] },
        { name: 'grey-house', f: [0.7, 1], walls: 0xcfcdc6, heights: { eaves: 9.6, top: 12.2 } },
      ],
    },
    source:
      "Dittisham, the Quay north of the Ferry Boat Inn: a row of two-storey cottages painted blue, pink, white and pale yellow, and a taller house at the north end, under slate (Geograph LM5–LM7). One OSM outline; the houses' widths and order are read from the photographs (E).",
    isNot: 'Not each house as built: the widths, colours in order, porches, dormers and the heights are estimates from photographs (E).',
  },
  {
    id: 'dittisham-gothic-house',
    at: [-1607, 3808],
    walls: 0xb4cdd0,
    roof: SLATE,
    win: WIN.tall,
    shape: 'g',
    source: "The pale blue house with pointed (Gothic) windows beside the Ferry Boat Inn, up the lane from the Quay (Geograph LM3, LM2). That it is this OSM outline is an estimate (E).",
    isNot: 'Its window tracery and porch are not modelled; the colour is from one photograph (E).',
  },
  // ---- Greenway (graphics tranche 5): Geograph LM10–LM14.
  {
    id: 'greenway-house',
    at: [-1025, 3770],
    walls: 0xeeece5,
    roof: SLATE,
    win: WIN.sash,
    shape: 'p',
    roofDrop: 2.0,
    parapet: 'cornice',
    // Three tall storeys to the cornice (LM10–LM12); the data's top is too low for them (E).
    heights: { base: 34.8, eaves: 45.2, top: 47.2 },
    parts: {
      from: [-1040, 3765],
      list: [
        {
          name: 'west-colonnade',
          f: [0, 0.2],
          roofDrop: 1.0,
          heights: { eaves: 39.0, top: 40.0 },
          extras: (base, _top, ring) => {
            const [a, b] = facingDir(ring, 168);
            return [{ kind: 'portico', a, b, depth: 2.2, fromM: base, toM: base + 3.5, columns: 4, radius: 0.26, colour: 0xf6f4ee, roof: LEAD }];
          },
        },
        {
          name: 'house',
          f: [0.2, 0.78],
          extras: (base, top, ring) => {
            const [a, b] = facingDir(ring, 168);
            const m: [number, number] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
            const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
            const u: [number, number] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
            const pa: [number, number] = [m[0] - u[0] * 1.9, m[1] - u[1] * 1.9];
            const pb: [number, number] = [m[0] + u[0] * 1.9, m[1] + u[1] * 1.9];
            return [
              // The door's porch on two pairs of columns (LM10, LM11).
              { kind: 'portico', a: pa, b: pb, depth: 1.8, fromM: base, toM: base + 3.4, columns: 2, radius: 0.22, colour: 0xf6f4ee, roof: LEAD },
              // A stack at each end of the roof (LM11).
              { kind: 'stack', at: alongFootprint(ring, [-1040, 3765], 0.1, 78), w: 1.0, d: 2.2, bearingDeg: 168, fromM: top - 2.2, toM: top + 1.4, colour: 0xeeece5 },
              { kind: 'stack', at: alongFootprint(ring, [-1040, 3765], 0.9, 78), w: 1.0, d: 2.2, bearingDeg: 168, fromM: top - 2.2, toM: top + 1.4, colour: 0xeeece5 },
            ];
          },
        },
        {
          name: 'east-colonnade',
          f: [0.78, 1],
          roofDrop: 1.0,
          heights: { eaves: 39.0, top: 40.0 },
          extras: (base, _top, ring) => {
            const [a, b] = facingDir(ring, 168);
            return [{ kind: 'portico', a, b, depth: 2.2, fromM: base, toM: base + 3.5, columns: 4, radius: 0.26, colour: 0xf6f4ee, roof: LEAD }];
          },
        },
      ],
    },
    source:
      "Greenway House (National Trust): a white rendered Georgian house of three storeys and five bays under a low slate roof behind a cornice, a porch on columns at the door, and single-storey colonnades at both ends of the front (Geograph LM10–LM12; from the river LM13). The front is taken to be the outline's long south side, with the colonnades at its ends (E).",
    isNot:
      "Not the house as surveyed: the colonnades' depth, the column count, the heights and which outline edge is the front are read from photographs (E). The service ranges behind are drawn as part of the main block; the gardens and the lawn are not modelled.",
  },
  {
    id: 'greenway-boathouse',
    at: [-853, 3511],
    walls: 0x8e877b,
    roof: SLATE,
    win: WIN.sash,
    shape: 'g',
    heights: { base: -0.3, eaves: 5.2, top: 7.8 },
    source: "Greenway's boathouse on the shore below the house (OSM 'Boat House'): stone walls and a slate roof (Geograph LM14).",
    isNot: "Its arched plunge-pool openings, the timber balcony room and the steps are not modelled; heights E.",
  },
  // ---- Dart Haven Marina, Kingswear (graphics tranche 5): Geograph LM20–LM23.
  {
    id: 'darthaven-chandlery',
    at: [251, 285],
    walls: 0xf2f1ec,
    // The roof's slopes are covered in solar panels (LM23): dark blue-grey.
    roof: 0x2f3a46,
    win: WIN.sash,
    shape: 'p',
    roofDrop: 3.0,
    heights: { base: 3.2, eaves: 9.2, top: 12.2 },
    source: "Darthaven Marina's chandlery and office beside the railway: white walls, two storeys, a hipped roof covered in solar panels, DARTHAVEN CHANDLERY and DARTHAVEN MARINA in dark blue letters across the front (Geograph LM23). The letters are drawn by src/render/dart.ts.",
    isNot: "The roof's shape (hipped round a flat top here), the window pattern and the heights are estimates (E); the solar panels are drawn as a dark roof, not as panels.",
  },
  {
    id: 'darthaven-office',
    at: [192, 277],
    walls: 0xf2f1ec,
    roof: SLATE,
    win: WIN.sash,
    shape: 'g',
    source: "Darthaven Marina's reception at the head of the pontoons: a small white building under slate (Geograph LM21).",
    isNot: 'Its roof lantern and the grey office beside it are not modelled.',
  },
];

/** Footprints in the building data that are not there (src/sim/env/notBuildings.ts): not drawn, not solid. */
export { NOT_BUILDINGS, notABuilding } from '../sim/env/notBuildings';

/** Noss on Dart Marina's buildings: modern timber-clad marina buildings (E: the redevelopment's materials are not described in the sources found). */
export const NOSS = { centre: [-230, 2100] as [number, number], radius: 110, look: { walls: 0x8a7a66, roof: 0x4a4f55, win: WIN.glazed, shape: 'f' } as Look };

/** Outward unit normal (e, n) of a counter-clockwise ring's edge a→b: the right of travel. */
export function outward(a: readonly [number, number], b: readonly [number, number]): [number, number] {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l];
}

/** The longest edge of a counter-clockwise ring whose outward normal points between two bearings (deg). */
export function facing(ring: readonly [number, number][], fromDeg: number, toDeg: number): [[number, number], [number, number]] {
  let best: [[number, number], [number, number]] = [ring[0]!, ring[1]!];
  let bestLen = -1;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i]!;
    const b = ring[(i + 1) % ring.length]!;
    const [oe, on] = outward(a, b);
    const az = ((Math.atan2(oe, on) * 180) / Math.PI + 360) % 360;
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (az >= fromDeg && az <= toDeg && len > bestLen) {
      best = [a, b];
      bestLen = len;
    }
  }
  return best;
}

/** The longest edge whose outward normal is within `tolDeg` of the bearing `deg` (wrapping round north). */
export function facingDir(ring: readonly [number, number][], deg: number, tolDeg = 45): [[number, number], [number, number]] {
  let best: [[number, number], [number, number]] = [ring[0]!, ring[1]!];
  let bestLen = -1;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i]!;
    const b = ring[(i + 1) % ring.length]!;
    const [oe, on] = outward(a, b);
    const az = (Math.atan2(oe, on) * 180) / Math.PI;
    const off = Math.abs(((az - deg + 540) % 360) - 180);
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (off <= tolDeg && len > bestLen) {
      best = [a, b];
      bestLen = len;
    }
  }
  return best;
}

/** Is (e, n) inside the ring? */
export function insideRing(ring: readonly (readonly [number, number])[], e: number, n: number): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const ri = ring[i]!;
    const rj = ring[j]!;
    const xi = ri[0], yi = ri[1], xj = rj[0], yj = rj[1];
    if (yi > n !== yj > n && e < ((xj - xi) * (n - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** The landmark whose footprint this is, if any. */
export function landmarkFor(ring: readonly (readonly [number, number])[]): LandmarkSpec | undefined {
  return LANDMARKS.find((l) => insideRing(ring, l.at[0], l.at[1]));
}

/** Bearing (deg, clockwise from north) of a footprint's long axis (principal axis of its vertices). */
export function longAxisDeg(ring: readonly (readonly [number, number])[]): number {
  const n = ring.length;
  const ce = ring.reduce((a, p) => a + p[0], 0) / n;
  const cn = ring.reduce((a, p) => a + p[1], 0) / n;
  let see = 0;
  let snn = 0;
  let sen = 0;
  for (const [e, nn] of ring) {
    see += (e - ce) ** 2;
    snn += (nn - cn) ** 2;
    sen += (e - ce) * (nn - cn);
  }
  // Angle of the principal axis from east, then as a bearing from north.
  const th = 0.5 * Math.atan2(2 * sen, see - snn);
  return ((90 - (th * 180) / Math.PI) % 180 + 180) % 180;
}

/** A chimney stack on a terrace's ridge at fraction f along the footprint from `from`, long across the ridge (E). */
function ridgeStack(ring: readonly (readonly [number, number])[], from: readonly [number, number], f: number, ridgeDeg: number, fromM: number, toM: number): Extra {
  return { kind: 'stack', at: alongFootprint(ring, from, f, ridgeDeg), w: 0.6, d: 1.5, bearingDeg: (ridgeDeg + 90) % 180, fromM, toM, colour: 0x8a8580 };
}

/** The part of a ring between two lines across the bearing `axisDeg`: where lo ≤ e·sin + n·cos ≤ hi (Sutherland–Hodgman). */
export function sliceRing(ring: readonly (readonly [number, number])[], axisDeg: number, lo: number, hi: number): [number, number][] {
  const t = (axisDeg * Math.PI) / 180;
  const s = Math.sin(t);
  const c = Math.cos(t);
  const clip = (pts: [number, number][], keep: (a: number) => boolean, at: number): [number, number][] => {
    const out: [number, number][] = [];
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i]!;
      const q = pts[(i + 1) % pts.length]!;
      const ap = p[0] * s + p[1] * c;
      const aq = q[0] * s + q[1] * c;
      if (keep(ap)) out.push(p);
      if (keep(ap) !== keep(aq)) {
        const f = (at - ap) / (aq - ap);
        out.push([p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f]);
      }
    }
    return out;
  };
  const pts = ring.map((p) => [p[0], p[1]] as [number, number]);
  return clip(clip(pts, (a) => a >= lo, lo), (a) => a <= hi, hi);
}

/**
 * The buildings of a footprint that holds several (graphics tranche 5): each part's ring (a slice of the footprint)
 * and the spec it is drawn with: the footprint's spec with the part's look and heights over it. Gable ridges run on
 * the footprint's long axis (a terrace's roof runs along it whether each house is wide or narrow).
 */
export function partsOf(spec: LandmarkSpec, ring: readonly (readonly [number, number])[], base: number): { ring: [number, number][]; spec: LandmarkSpec }[] {
  if (!spec.parts) return [];
  const ridge = spec.ridgeDeg ?? longAxisDeg(ring);
  const axis = spec.parts.across ? (ridge + 90) % 180 : ridge;
  const t = (axis * Math.PI) / 180;
  const along = (p: readonly [number, number]) => p[0] * Math.sin(t) + p[1] * Math.cos(t);
  const as = ring.map(along);
  const lo = Math.min(...as);
  const hi = Math.max(...as);
  const len = hi - lo;
  const fromHi = along(spec.parts.from) - lo > hi - along(spec.parts.from);
  const out: { ring: [number, number][]; spec: LandmarkSpec }[] = [];
  for (const part of spec.parts.list) {
    const a0 = fromHi ? hi - part.f[1] * len : lo + part.f[0] * len;
    const a1 = fromHi ? hi - part.f[0] * len : lo + part.f[1] * len;
    const sub = sliceRing(ring, axis, a0, a1);
    if (sub.length < 3) continue;
    const { name, heights, extras, ...rest } = part;
    const look: Partial<Look> = { ...rest };
    delete (look as { f?: unknown }).f;
    out.push({
      ring: sub,
      spec: {
        ...spec,
        ...look,
        id: `${spec.id}:${name}`,
        ridgeDeg: part.ridgeDeg ?? ridge,
        heights: heights ? { base: spec.heights?.base ?? base, ...heights } : spec.heights,
        extras,
        parts: undefined,
      },
    });
  }
  return out;
}

/** The point at fraction f along the middle line of a footprint's long axis, from the end nearest `from`. */
export function alongFootprint(ring: readonly (readonly [number, number])[], from: readonly [number, number], f: number, axisDeg = longAxisDeg(ring)): [number, number] {
  const t = (axisDeg * Math.PI) / 180;
  const u: [number, number] = [Math.sin(t), Math.cos(t)];
  const v: [number, number] = [Math.cos(t), -Math.sin(t)];
  const as = ring.map((p) => p[0] * u[0] + p[1] * u[1]);
  const vs = ring.map((p) => p[0] * v[0] + p[1] * v[1]);
  const lo = Math.min(...as);
  const hi = Math.max(...as);
  const fromHi = from[0] * u[0] + from[1] * u[1] - lo > hi - (from[0] * u[0] + from[1] * u[1]);
  const a = fromHi ? hi - f * (hi - lo) : lo + f * (hi - lo);
  const m = (Math.min(...vs) + Math.max(...vs)) / 2;
  return [a * u[0] + m * v[0], a * u[1] + m * v[1]];
}

/**
 * A ring without its near-straight corners (turns under `minTurnDeg`) and its very short jogs (edges under
 * `minLen` m), for roofs: the walls keep the full footprint.
 */
export function simplifyRing(ring: readonly (readonly [number, number])[], minLen = 1.5, minTurnDeg = 10): [number, number][] {
  let pts = ring.map((p) => [p[0], p[1]] as [number, number]);
  for (let pass = 0; pass < 4; pass++) {
    const out: [number, number][] = [];
    for (let i = 0; i < pts.length; i++) {
      const p0 = out.length ? out[out.length - 1]! : pts[(i + pts.length - 1) % pts.length]!;
      const p1 = pts[i]!;
      const p2 = pts[(i + 1) % pts.length]!;
      const a1 = Math.atan2(p1[1] - p0[1], p1[0] - p0[0]);
      const a2 = Math.atan2(p2[1] - p1[1], p2[0] - p1[0]);
      const turn = Math.abs(Math.atan2(Math.sin(a2 - a1), Math.cos(a2 - a1))) * (180 / Math.PI);
      const short = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) < minLen;
      if (turn < minTurnDeg || (short && pts.length - (i - out.length) > 4)) continue;
      out.push(p1);
    }
    if (out.length < 3 || out.length === pts.length) break;
    pts = out;
  }
  return pts;
}

/** The ring moved in by `dist[i]` at each corner (along its bisector), and where the result folds. */
function insetTrial(ring: readonly (readonly [number, number])[], dist: readonly number[]): { pts: [number, number][]; bad: Set<number>; area: number } {
  const n = ring.length;
  const pts: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const p0 = ring[(i + n - 1) % n]!;
    const p1 = ring[i]!;
    const p2 = ring[(i + 1) % n]!;
    const l1 = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) || 1;
    const l2 = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) || 1;
    // Inward normals of the two edges (left of travel for a counter-clockwise ring).
    const n1 = [-(p1[1] - p0[1]) / l1, (p1[0] - p0[0]) / l1];
    const n2 = [-(p2[1] - p1[1]) / l2, (p2[0] - p1[0]) / l2];
    let bx = n1[0]! + n2[0]!;
    let by = n1[1]! + n2[1]!;
    const bl = Math.hypot(bx, by) || 1;
    bx /= bl;
    by /= bl;
    const k = dist[i]! / Math.max(0.35, bx * n1[0]! + by * n1[1]!);
    pts.push([p1[0] + bx * k, p1[1] + by * k]);
  }
  const bad = new Set<number>();
  // An edge reversed or shrunk to under a fifth of its length (inset past a notch's middle).
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const dot = (pts[j]![0] - pts[i]![0]) * (ring[j]![0] - ring[i]![0]) + (pts[j]![1] - pts[i]![1]) * (ring[j]![1] - ring[i]![1]);
    const len2 = (ring[j]![0] - ring[i]![0]) ** 2 + (ring[j]![1] - ring[i]![1]) ** 2;
    if (dot < 0.2 * len2) bad.add(i).add(j);
  }
  // Two non-adjacent edges crossing.
  const cross = (a: [number, number], b: [number, number], c: [number, number]) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  for (let i = 0; i < n; i++) {
    const a = pts[i]!;
    const b = pts[(i + 1) % n]!;
    for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue;
      const c = pts[j]!;
      const e = pts[(j + 1) % n]!;
      if (cross(a, b, c) * cross(a, b, e) < 0 && cross(c, e, a) * cross(c, e, b) < 0) {
        bad.add(i).add((i + 1) % n).add(j).add((j + 1) % n);
      }
    }
  }
  let area = 0;
  for (let i = 0; i < n; i++) area += pts[i]![0] * pts[(i + 1) % n]![1] - pts[(i + 1) % n]![0] * pts[i]![1];
  return { pts, bad, area };
}

/**
 * The ring moved inwards by d (m), each vertex along its corner's bisector; undefined when the result folds
 * over itself (a part of the footprint narrower than 2d). The ring must be counter-clockwise.
 */
export function insetRing(ring: readonly (readonly [number, number])[], d: number): [number, number][] | undefined {
  const t = insetTrial(ring, ring.map(() => d));
  return t.bad.size || t.area <= 0 ? undefined : t.pts;
}

/**
 * As insetRing, but where the inset would fold (a notch narrower than twice the inset) it is reduced at the
 * corners concerned, as often as needed: the roof is steeper there, like a hip. Undefined if it still folds.
 */
export function insetRingAdaptive(ring: readonly (readonly [number, number])[], d: number): [number, number][] | undefined {
  const dist = ring.map(() => d);
  for (let pass = 0; pass < 16; pass++) {
    const t = insetTrial(ring, dist);
    if (!t.bad.size) return t.area > 0 ? t.pts : undefined;
    for (const i of t.bad) dist[i] = dist[i]! * 0.6;
  }
  return undefined;
}

// ------------------------------------------------------------------ geometry

/**
 * A closed prism between two triangles (local space): the ends and the three sides. `kind` only names it. Used for
 * gables (the wall triangle and its roof) and anything else shaped like a ridge.
 */
export function prism(front: [number, number, number][], back: [number, number, number][], kind: 'wall' | 'roof'): THREE.BufferGeometry {
  void kind;
  const v = (p: [number, number, number]) => p;
  const tris: [number, number, number][][] = [
    [v(front[0]!), v(front[1]!), v(front[2]!)],
    [v(back[0]!), v(back[2]!), v(back[1]!)],
  ];
  for (let i = 0; i < 3; i++) {
    const j = (i + 1) % 3;
    tris.push([front[i]!, back[i]!, back[j]!], [front[i]!, back[j]!, front[j]!]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(tris.flat(2), 3));
  return g;
}

/** Accumulates coloured, flat-shaded geometry in Three.js space (x = e, y = up, z = -n). */
export class Kit {
  readonly pos: number[] = [];
  readonly nor: number[] = [];
  readonly col: number[] = [];

  private rgb(hex: number): [number, number, number] {
    const c = new THREE.Color().setHex(hex, THREE.SRGBColorSpace);
    return [c.r * 0.72, c.g * 0.72, c.b * 0.72];
  }

  /** Add a geometry (local space) transformed by m, in one colour. */
  add(geo: THREE.BufferGeometry, m: THREE.Matrix4, hex: number): void {
    const g = (geo.index ? geo.toNonIndexed() : geo).applyMatrix4(m);
    g.computeVertexNormals();
    const p = g.getAttribute('position');
    const nn = g.getAttribute('normal');
    const c = this.rgb(hex);
    for (let i = 0; i < p.count; i++) {
      this.pos.push(p.getX(i), p.getY(i), p.getZ(i));
      this.nor.push(nn.getX(i), nn.getY(i), nn.getZ(i));
      this.col.push(...c);
    }
  }

  /** A box w (across) × h × l (along), its base centre at (e, y, n), its length along bearing (deg). */
  box(e: number, y: number, n: number, w: number, h: number, l: number, bearingDeg: number, hex: number): void {
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(e, y + h / 2, -n),
      new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), (-bearingDeg * Math.PI) / 180),
      new THREE.Vector3(1, 1, 1),
    );
    this.add(new THREE.BoxGeometry(w, h, l), m, hex);
  }

  mesh(name: string): THREE.Mesh {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.computeBoundingSphere();
    const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, envMapIntensity: 0.4 }));
    mesh.name = name;
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  }
}

/** Battlements along each edge of a ring at height `top`: a parapet wall and merlons (sizes E). */
export function battlements(kit: Kit, ring: readonly (readonly [number, number])[], top: number, hex: number, corbelled = false): void {
  const out = corbelled ? 0.3 : 0;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i]!;
    const b = ring[(i + 1) % ring.length]!;
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (len < 0.8) continue;
    const brg = (Math.atan2(b[0] - a[0], b[1] - a[1]) * 180) / Math.PI;
    // Outward offset (right of a→b for a counter-clockwise ring) for the corbelled parapet.
    const ox = ((b[1] - a[1]) / len) * (out - 0.25);
    const oy = (-(b[0] - a[0]) / len) * (out - 0.25);
    const me = (a[0] + b[0]) / 2 + ox;
    const mn = (a[1] + b[1]) / 2 + oy;
    if (corbelled) kit.box(me, top - 0.45, mn, 0.7, 0.45, len + 0.6, brg, hex);
    kit.box(me, top, mn, 0.5, 0.9, len + 0.5, brg, hex);
    const count = Math.max(1, Math.floor(len / 1.6));
    for (let k = 0; k < count; k++) {
      const f = (k + 0.5) / count;
      kit.box(a[0] + (b[0] - a[0]) * f + ox, top + 0.9, a[1] + (b[1] - a[1]) * f + oy, 0.5, 0.65, 0.8, brg, hex);
    }
  }
}

/** A stone cornice and a balustrade (rail on balusters) along each edge at the eaves (sizes E). */
export function corniceBalustrade(kit: Kit, ring: readonly (readonly [number, number])[], eaves: number, hex: number): void {
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i]!;
    const b = ring[(i + 1) % ring.length]!;
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (len < 0.8) continue;
    const brg = (Math.atan2(b[0] - a[0], b[1] - a[1]) * 180) / Math.PI;
    const me = (a[0] + b[0]) / 2;
    const mn = (a[1] + b[1]) / 2;
    kit.box(me, eaves - 0.45, mn, 0.7, 0.45, len + 0.5, brg, hex);
    kit.box(me, eaves + 0.75, mn, 0.32, 0.12, len, brg, hex);
    const count = Math.floor(len / 0.5);
    for (let k = 1; k < count; k++) {
      const f = k / count;
      kit.box(a[0] + (b[0] - a[0]) * f, eaves, a[1] + (b[1] - a[1]) * f, 0.16, 0.75, 0.16, brg, hex);
    }
  }
}

/** A plain cornice with a low parapet over it along each edge at the eaves, as Regency houses have (sizes E). */
export function cornice(kit: Kit, ring: readonly (readonly [number, number])[], eaves: number, hex: number): void {
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i]!;
    const b = ring[(i + 1) % ring.length]!;
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (len < 0.8) continue;
    const brg = (Math.atan2(b[0] - a[0], b[1] - a[1]) * 180) / Math.PI;
    const ox = ((b[1] - a[1]) / len) * 0.12;
    const oy = (-(b[0] - a[0]) / len) * 0.12;
    const me = (a[0] + b[0]) / 2;
    const mn = (a[1] + b[1]) / 2;
    kit.box(me + ox, eaves - 0.35, mn + oy, 0.55, 0.35, len + 0.45, brg, hex);
    kit.box(me, eaves, mn, 0.3, 0.6, len + 0.2, brg, hex);
  }
}

function ringAround(c: [number, number], w: number, d: number, bearingDeg: number): [number, number][] {
  const t = (bearingDeg * Math.PI) / 180;
  const u = [Math.sin(t), Math.cos(t)];
  const v = [Math.cos(t), -Math.sin(t)];
  const pts: [number, number][] = [];
  for (const [su, sv] of [[-1, -1], [-1, 1], [1, 1], [1, -1]] as const) pts.push([c[0] + (u[0]! * su * d) / 2 + (v[0]! * sv * w) / 2, c[1] + (u[1]! * su * d) / 2 + (v[1]! * sv * w) / 2]);
  // Counter-clockwise in (e, n).
  let area = 0;
  for (let i = 0; i < 4; i++) area += pts[i]![0] * pts[(i + 1) % 4]![1] - pts[(i + 1) % 4]![0] * pts[i]![1];
  return area >= 0 ? pts : pts.reverse();
}

/** Build the extras of one landmark into the kit. */
export function buildExtra(kit: Kit, x: Extra): void {
  if (x.kind === 'tower') {
    const h = x.toM - x.fromM;
    if (x.top === 'battlements') {
      kit.box(x.at[0], x.fromM, x.at[1], x.w, h, x.d, x.bearingDeg, x.walls);
      // A string course between the two stages.
      kit.box(x.at[0], x.fromM + h * 0.55, x.at[1], x.w + 0.3, 0.35, x.d + 0.3, x.bearingDeg, x.dressing);
      battlements(kit, ringAround(x.at, x.w, x.d, x.bearingDeg), x.toM, x.walls);
      // Pinnacles at the corners.
      for (const p of ringAround(x.at, x.w - 0.4, x.d - 0.4, x.bearingDeg)) kit.box(p[0], x.toM + 0.9, p[1], 0.45, 1.6, 0.45, x.bearingDeg, x.dressing);
      return;
    }
    // Clock tower: brick shaft with stone quoins, a stone clock stage with a face on each side, an octagonal
    // lantern and a lead dome with a finial.
    const shaft = h * 0.68;
    kit.box(x.at[0], x.fromM, x.at[1], x.w, shaft, x.d, x.bearingDeg, x.walls);
    for (const p of ringAround(x.at, x.w - 0.5, x.d - 0.5, x.bearingDeg)) kit.box(p[0], x.fromM, p[1], 0.7, shaft, 0.7, x.bearingDeg, x.dressing);
    const stage = x.fromM + shaft;
    kit.box(x.at[0], stage - 0.4, x.at[1], x.w + 0.6, 0.5, x.d + 0.6, x.bearingDeg, x.dressing);
    kit.box(x.at[0], stage, x.at[1], x.w - 0.6, 4.2, x.d - 0.6, x.bearingDeg, x.dressing);
    const t = (x.bearingDeg * Math.PI) / 180;
    for (let k = 0; k < 4; k++) {
      const a = t + (k * Math.PI) / 2;
      const off = (k % 2 === 0 ? x.d : x.w) / 2 - 0.25;
      const ce = x.at[0] + Math.sin(a) * off;
      const cn = x.at[1] + Math.cos(a) * off;
      const face = new THREE.CircleGeometry(1.3, 24);
      const m = new THREE.Matrix4().compose(new THREE.Vector3(ce, stage + 2.2, -cn), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -a + Math.PI, 0)), new THREE.Vector3(1, 1, 1));
      kit.add(face, m, 0xf4f1e6);
      // The hands (at ten past ten): two thin bars.
      for (const [len, ang] of [[0.75, -0.9], [1.05, 0.55]] as const) {
        const hand = new THREE.PlaneGeometry(0.1, len).translate(0, len / 2, 0.02);
        const hm = new THREE.Matrix4().compose(new THREE.Vector3(ce, stage + 2.2, -cn), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -a + Math.PI, ang)), new THREE.Vector3(1, 1, 1));
        kit.add(hand, hm, 0x202020);
      }
    }
    kit.box(x.at[0], stage + 4.2, x.at[1], x.w + 0.2, 0.45, x.d + 0.2, x.bearingDeg, x.dressing);
    const lantern = new THREE.CylinderGeometry(x.w * 0.32, x.w * 0.36, h * 0.12, 8);
    kit.add(lantern, new THREE.Matrix4().makeTranslation(x.at[0], stage + 4.65 + h * 0.06, -x.at[1]), x.dressing);
    const domeY = stage + 4.65 + h * 0.12;
    const dome = new THREE.SphereGeometry(x.w * 0.36, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2);
    kit.add(dome, new THREE.Matrix4().makeTranslation(x.at[0], domeY, -x.at[1]), LEAD);
    kit.add(new THREE.CylinderGeometry(0.08, 0.12, 2.6, 6), new THREE.Matrix4().makeTranslation(x.at[0], domeY + x.w * 0.36 + 1.2, -x.at[1]), 0x2a2a2a);
    return;
  }
  if (x.kind === 'turret') {
    const geo = new THREE.CylinderGeometry(x.radius, x.radius * 1.04, x.toM - x.fromM, x.sides);
    kit.add(geo, new THREE.Matrix4().makeTranslation(x.at[0], (x.fromM + x.toM) / 2, -x.at[1]), x.walls);
    const ring: [number, number][] = [];
    for (let k = 0; k < x.sides; k++) {
      const a = (k / x.sides) * Math.PI * 2;
      ring.push([x.at[0] + Math.cos(a) * x.radius, x.at[1] + Math.sin(a) * x.radius]);
    }
    battlements(kit, ring, x.toM, x.walls);
    return;
  }
  if (x.kind === 'clock') {
    const a = (x.facingDeg * Math.PI) / 180;
    const m = (dz: number) => new THREE.Matrix4().compose(new THREE.Vector3(x.at[0] + Math.sin(a) * dz, x.y, -(x.at[1] + Math.cos(a) * dz)), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI - a, 0)), new THREE.Vector3(1, 1, 1));
    kit.add(new THREE.RingGeometry(x.radius * 0.86, x.radius, 32), m(0.02), 0xc9a646);
    kit.add(new THREE.CircleGeometry(x.radius * 0.86, 32), m(0.01), 0x1c2633);
    // The hands at ten past ten, gilt like the ring.
    for (const [len, ang] of [[0.55, -0.9], [0.8, 0.55]] as const) {
      const hand = new THREE.PlaneGeometry(0.08 * x.radius, len * x.radius).translate(0, (len * x.radius) / 2, 0.03);
      kit.add(hand, new THREE.Matrix4().compose(new THREE.Vector3(x.at[0], x.y, -x.at[1]), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI - a, ang)), new THREE.Vector3(1, 1, 1)), 0xc9a646);
    }
    return;
  }
  if (x.kind === 'flagstaff') {
    kit.add(new THREE.CylinderGeometry(0.07, 0.13, x.height, 8), new THREE.Matrix4().makeTranslation(x.at[0], x.fromM + x.height / 2, -x.at[1]), 0xf5f5f2);
    // Yard across, and a gaff aft, two-thirds up; a truck on top.
    kit.box(x.at[0], x.fromM + x.height * 0.66, x.at[1], 4.2, 0.1, 0.1, 0, 0xf5f5f2);
    kit.add(new THREE.CylinderGeometry(0.04, 0.05, 2.6, 6).rotateX(Math.PI / 2.6), new THREE.Matrix4().makeTranslation(x.at[0], x.fromM + x.height * 0.7, -(x.at[1] - 1.1)), 0xf5f5f2);
    kit.add(new THREE.SphereGeometry(0.16, 8, 6), new THREE.Matrix4().makeTranslation(x.at[0], x.fromM + x.height + 0.1, -x.at[1]), 0xe9e4d6);
    return;
  }
  if (x.kind === 'stack') {
    kit.box(x.at[0], x.fromM, x.at[1], x.w, x.toM - x.fromM, x.d, x.bearingDeg, x.colour);
    kit.box(x.at[0], x.toM, x.at[1], x.w + 0.12, 0.14, x.d + 0.12, x.bearingDeg, 0x3a3633);
    const t = (x.bearingDeg * Math.PI) / 180;
    for (const f of [-0.3, 0, 0.3]) kit.box(x.at[0] + Math.sin(t) * x.d * f, x.toM + 0.14, x.at[1] + Math.cos(t) * x.d * f, 0.22, 0.45, 0.22, 0, 0xa45a3c);
    return;
  }
  const dx = x.b[0] - x.a[0];
  const dn = x.b[1] - x.a[1];
  const len = Math.hypot(dx, dn) || 1;
  const brg = (Math.atan2(dx, dn) * 180) / Math.PI;
  // Outward: the right of a→b.
  const oe = dn / len;
  const on = -dx / len;
  // Turn local +z (out of the wall) to face outward; local +x runs along the wall a→b.
  const faceY = Math.atan2(oe, -on);
  if (x.kind === 'gables') {
    const w = len / x.count;
    for (let k = 0; k < x.count; k++) {
      const f = (k + 0.5) / x.count;
      const pe = x.a[0] + dx * f;
      const pn = x.a[1] + dn * f;
      const m = new THREE.Matrix4().compose(new THREE.Vector3(pe, x.eavesM, -pn), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, faceY, 0)), new THREE.Vector3(1, 1, 1));
      const hw = w / 2 - 0.15;
      // The gable's wall (a triangle a little proud of the front) and its two roof slopes running back into the roof.
      kit.add(prism([[-hw, 0, 0.12], [hw, 0, 0.12], [0, x.rise, 0.12]], [[-hw, 0, -x.depth], [hw, 0, -x.depth], [0, x.rise, -x.depth]], 'wall'), m, x.wall);
      kit.add(prism([[-hw - 0.25, -0.05, 0.4], [hw + 0.25, -0.05, 0.4], [0, x.rise + 0.12, 0.4]], [[-hw - 0.25, -0.05, -x.depth], [hw + 0.25, -0.05, -x.depth], [0, x.rise + 0.12, -x.depth]], 'roof'), m, x.roof);
      // Bargeboards up both slopes, a finial at the apex.
      const slope = Math.hypot(hw + 0.25, x.rise + 0.17);
      const ang = Math.atan2(x.rise + 0.17, hw + 0.25);
      for (const sd of [-1, 1]) {
        const bm = new THREE.Matrix4().compose(new THREE.Vector3(sd * (hw + 0.25) / 2, x.rise / 2 - 0.02, 0.42), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, -sd * ang)), new THREE.Vector3(1, 1, 1));
        kit.add(new THREE.BoxGeometry(slope, 0.28, 0.06), m.clone().multiply(bm), x.board);
      }
      kit.add(new THREE.BoxGeometry(0.1, 0.9, 0.1), m.clone().multiply(new THREE.Matrix4().makeTranslation(0, x.rise + 0.5, 0.42)), x.board);
      if (x.timber !== undefined) {
        // The gable's framing: a king post, a collar and two braces.
        kit.add(new THREE.BoxGeometry(0.16, x.rise * 0.9, 0.04), m.clone().multiply(new THREE.Matrix4().makeTranslation(0, x.rise * 0.45, 0.15)), x.timber);
        kit.add(new THREE.BoxGeometry(hw * 1.1, 0.14, 0.04), m.clone().multiply(new THREE.Matrix4().makeTranslation(0, x.rise * 0.42, 0.15)), x.timber);
        for (const sd of [-1, 1]) {
          const bm = new THREE.Matrix4().compose(new THREE.Vector3(sd * hw * 0.3, x.rise * 0.2, 0.15), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, sd * 0.7)), new THREE.Vector3(1, 1, 1));
          kit.add(new THREE.BoxGeometry(0.13, x.rise * 0.5, 0.04), m.clone().multiply(bm), x.timber);
        }
      }
    }
    return;
  }
  if (x.kind === 'bay') {
    const pe = x.a[0] + dx * x.f;
    const pn = x.a[1] + dn * x.f;
    const m = new THREE.Matrix4().compose(new THREE.Vector3(pe, x.fromM, -pn), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, faceY, 0)), new THREE.Vector3(1, 1, 1));
    const h = x.toM - x.fromM;
    const hw = x.width / 2;
    const fw = hw - x.depth * 0.6;
    // Three faces: the front and two splayed sides, each with a window (glass on a frame).
    const faces: [[number, number], [number, number]][] = [[[-hw, 0], [-fw, x.depth]], [[-fw, x.depth], [fw, x.depth]], [[fw, x.depth], [hw, 0]]];
    for (const [p0, p1] of faces) {
      const l = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
      const a = Math.atan2(p1[1] - p0[1], p1[0] - p0[0]);
      const c = new THREE.Matrix4().compose(new THREE.Vector3((p0[0] + p1[0]) / 2, h / 2, (p0[1] + p1[1]) / 2), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -a, 0)), new THREE.Vector3(1, 1, 1));
      kit.add(new THREE.BoxGeometry(l, h, 0.14), m.clone().multiply(c), x.walls);
      const g = new THREE.Matrix4().compose(new THREE.Vector3((p0[0] + p1[0]) / 2, h * 0.55, (p0[1] + p1[1]) / 2), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -a, 0)), new THREE.Vector3(1, 1, 1));
      const out = new THREE.Matrix4().makeTranslation(0, 0, 0.08);
      kit.add(new THREE.BoxGeometry(l * 0.78, h * 0.62, 0.03), m.clone().multiply(g).multiply(out), x.frame);
      kit.add(new THREE.BoxGeometry(l * 0.66, h * 0.52, 0.04), m.clone().multiply(g).multiply(new THREE.Matrix4().makeTranslation(0, 0, 0.1)), 0x1d2731);
    }
    const capShape = new THREE.Shape([new THREE.Vector2(-hw - 0.1, 0), new THREE.Vector2(-fw - 0.1, x.depth + 0.12), new THREE.Vector2(fw + 0.1, x.depth + 0.12), new THREE.Vector2(hw + 0.1, 0)]);
    const cap = new THREE.ExtrudeGeometry(capShape, { depth: 0.18, bevelEnabled: false }).rotateX(Math.PI / 2);
    kit.add(cap, m.clone().multiply(new THREE.Matrix4().makeTranslation(0, h + 0.18, 0)), x.frame);
    if (x.dome !== undefined) {
      // A lead cap rising to a point (an ogee dome, E), over the bay's middle.
      const dome = new THREE.SphereGeometry(Math.min(hw, x.depth + 0.4), 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 1.3, 0.8);
      kit.add(dome, m.clone().multiply(new THREE.Matrix4().makeTranslation(0, h + 0.18, x.depth * 0.45)), x.dome);
      kit.add(new THREE.ConeGeometry(0.12, 0.8, 6), m.clone().multiply(new THREE.Matrix4().makeTranslation(0, h + 0.18 + Math.min(hw, x.depth + 0.4) * 1.3 + 0.3, x.depth * 0.45)), x.dome);
    }
    return;
  }
  if (x.kind === 'portico') {
    const h = x.toM - x.fromM;
    const n = Math.max(2, x.columns);
    for (let k = 0; k < n; k++) {
      const f = (0.5 + k * ((len - 1) / (n - 1))) / len;
      const pe = x.a[0] + dx * f + oe * x.depth;
      const pn = x.a[1] + dn * f + on * x.depth;
      kit.add(new THREE.CylinderGeometry(x.radius * 0.88, x.radius, h - 0.5, 10), new THREE.Matrix4().makeTranslation(pe, x.fromM + 0.2 + (h - 0.5) / 2, -pn), x.colour);
      // Base and capital.
      kit.box(pe, x.fromM, pn, x.radius * 2.6, 0.2, x.radius * 2.6, brg, x.colour);
      kit.box(pe, x.toM - 0.3, pn, x.radius * 2.5, 0.3, x.radius * 2.5, brg, x.colour);
    }
    // The entablature on the columns, the flat roof back to the wall (lead, E), and a step along the front.
    const ee = (x.a[0] + x.b[0]) / 2 + oe * x.depth;
    const en = (x.a[1] + x.b[1]) / 2 + on * x.depth;
    kit.box(ee, x.toM, en, x.radius * 2.6, 0.55, len, brg, x.colour);
    const ce = (x.a[0] + x.b[0]) / 2 + oe * ((x.depth + x.radius * 1.3) / 2);
    const cn = (x.a[1] + x.b[1]) / 2 + on * ((x.depth + x.radius * 1.3) / 2);
    kit.box(ce, x.toM + 0.55, cn, x.depth + x.radius * 1.3, 0.18, len + 0.2, brg, x.roof);
    kit.box(ce, x.fromM - 0.15, cn, x.depth + x.radius * 1.3, 0.15, len, brg, 0xc9c4b8);
    return;
  }
  if (x.kind === 'veranda') {
    const ce = (x.a[0] + x.b[0]) / 2 + oe * (x.depth / 2);
    const cn = (x.a[1] + x.b[1]) / 2 + on * (x.depth / 2);
    kit.box(ce, x.floorM, cn, x.depth, 0.18, len, brg, 0x2d3236);
    // Cast-iron railing, thin columns, and the tented canopy (a shallow ridge, striped by the colours).
    kit.box((x.a[0] + x.b[0]) / 2 + oe * x.depth, x.floorM + 0.18, (x.a[1] + x.b[1]) / 2 + on * x.depth, 0.06, 0.95, len, brg, 0x2d3236);
    const cols = Math.max(2, Math.round(len / 2.2) + 1);
    for (let k = 0; k < cols; k++) {
      const f = k / (cols - 1);
      kit.box(x.a[0] + dx * f + oe * x.depth, x.floorM, x.a[1] + dn * f + on * x.depth, 0.12, x.topM - x.floorM, 0.12, brg, 0x2d3236);
    }
    const stripes = Math.max(4, Math.round(len / 0.9));
    for (let k = 0; k < stripes; k++) {
      const f = (k + 0.5) / stripes;
      const pe = x.a[0] + dx * f + oe * (x.depth / 2);
      const pn = x.a[1] + dn * f + on * (x.depth / 2);
      const roof = new THREE.BoxGeometry(len / stripes, 0.08, x.depth + 0.5);
      const tilt = Math.atan2(x.canopy, x.depth);
      const m = new THREE.Matrix4().compose(
        new THREE.Vector3(pe, x.topM + x.canopy / 2, -pn),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(-tilt, (-brg * Math.PI) / 180 + Math.PI / 2, 0, 'YXZ')),
        new THREE.Vector3(1, 1, 1),
      );
      kit.add(roof, m, k % 2 ? 0xe8e4da : 0x2f4f6e);
    }
    return;
  }
  if (x.kind === 'terrace') {
    const ce = (x.a[0] + x.b[0]) / 2 + oe * (x.depth / 2);
    const cn = (x.a[1] + x.b[1]) / 2 + on * (x.depth / 2);
    // The slab, down to the ground below it (or as a wall to `downToM`); a rail along the outer edge: white posts
    // and a top rail, or glass panes between posts.
    const down = x.downToM !== undefined ? Math.max(1.2, x.floorM - x.downToM) : 1.2;
    kit.box(ce, x.floorM - down, cn, x.depth, down, len, brg, 0xb9b3a6);
    if (x.deck !== undefined) kit.box(ce, x.floorM, cn, x.depth - 0.1, 0.06, len - 0.1, brg, x.deck);
    const ee = (x.a[0] + x.b[0]) / 2 + oe * (x.depth - 0.1);
    const en = (x.a[1] + x.b[1]) / 2 + on * (x.depth - 0.1);
    kit.box(ee, x.floorM + 0.95, en, 0.07, 0.07, len, brg, x.glass ? 0x9a9a96 : 0xf2f2ee);
    if (x.glass) kit.box(ee, x.floorM + 0.08, en, 0.03, 0.86, len, brg, 0x9fb8c0);
    const posts = Math.max(2, Math.round(len / 1.8) + 1);
    for (let k = 0; k < posts; k++) {
      const f = k / (posts - 1);
      kit.box(x.a[0] + dx * f + oe * (x.depth - 0.1), x.floorM, x.a[1] + dn * f + on * (x.depth - 0.1), 0.06, 0.95, 0.06, brg, x.glass ? 0x9a9a96 : 0xf2f2ee);
    }
    // Tables with parasols (navy and white), set back from the rail.
    for (let k = 0; k < x.tables; k++) {
      const f = (k + 0.5) / x.tables;
      const te = x.a[0] + dx * f + oe * (x.depth * 0.55);
      const tn = x.a[1] + dn * f + on * (x.depth * 0.55);
      kit.add(new THREE.CylinderGeometry(0.45, 0.45, 0.05, 10), new THREE.Matrix4().makeTranslation(te, x.floorM + 0.74, -tn), 0xe8e6e0);
      kit.add(new THREE.CylinderGeometry(0.03, 0.03, 2.3, 5), new THREE.Matrix4().makeTranslation(te, x.floorM + 1.15, -tn), 0xd8d8d4);
      kit.add(new THREE.ConeGeometry(1.25, 0.45, 8, 1, true), new THREE.Matrix4().makeTranslation(te, x.floorM + 2.2, -tn), k % 2 ? 0x24364e : 0xf1efe8);
    }
    return;
  }
  for (const y of x.floorsM) {
    const ce = (x.a[0] + x.b[0]) / 2 + oe * (x.depth / 2);
    const cn = (x.a[1] + x.b[1]) / 2 + on * (x.depth / 2);
    kit.box(ce, y, cn, x.depth, 0.2, len - 1, brg, x.rail ?? 0xe9e9e6);
    if (x.rail === undefined) {
      kit.box((x.a[0] + x.b[0]) / 2 + oe * x.depth, y + 0.2, (x.a[1] + x.b[1]) / 2 + on * x.depth, 0.04, 1.0, len - 1, brg, 0x8fb1bf);
      continue;
    }
    // An open railing: a top rail, a bottom rail and balusters, all in the rail's colour.
    const fe = (x.a[0] + x.b[0]) / 2 + oe * (x.depth - 0.04);
    const fn = (x.a[1] + x.b[1]) / 2 + on * (x.depth - 0.04);
    kit.box(fe, y + 1.0, fn, 0.08, 0.08, len - 1, brg, x.rail);
    kit.box(fe, y + 0.28, fn, 0.06, 0.06, len - 1, brg, x.rail);
    const n = Math.max(4, Math.round((len - 1) / 0.16));
    for (let k = 0; k <= n; k++) {
      const f = 0.5 / len + ((len - 1) / len) * (k / n);
      kit.box(x.a[0] + dx * f + oe * (x.depth - 0.04), y + 0.2, x.a[1] + dn * f + on * (x.depth - 0.04), 0.04, 0.82, 0.04, brg, x.rail);
    }
    for (const s of [0, 1]) {
      const f = s ? (len - 0.5) / len : 0.5 / len;
      kit.box(x.a[0] + dx * f + oe * (x.depth / 2), y + 0.2, x.a[1] + dn * f + on * (x.depth / 2), x.depth, 0.06, 0.06, brg, x.rail);
      kit.box(x.a[0] + dx * f + oe * (x.depth / 2), y + 1.0, x.a[1] + dn * f + on * (x.depth / 2), x.depth, 0.06, 0.06, brg, x.rail);
    }
  }
}
