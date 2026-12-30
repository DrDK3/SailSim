/**
 * SailSim: today's fronts for the facade shader brought back from Gull Britannia (fabric/facade.ts; docs/PORTED.md).
 *
 * Gull Britannia chooses a house's walling from its research into the town of 1967 (facade.ts facadeFor). SailSim draws
 * today's town, painted in the colours of the owner's photographs of both waterfronts (dart.ts wallPalette). Here each
 * building keeps its colour from that palette and is given what the facade shader draws with it:
 * - a finish: painted render, stucco with its dressings, roughcast, bare stone, or slate-hanging above the ground floor;
 * - its joinery;
 * - what its side walls are finished in.
 * And a shop is dealt one of today's trades. All the shares are estimates by eye from the photographs (E).
 *
 * Pure: used by src/render/dart.ts and tests/render/todayFronts.test.ts.
 */
import { FINISH, FLAG, SLATE_WALL, STONE } from './facade';
import { TRADE_LIST } from './shops';
import { hash01 } from './streetFit';

/** What a building's walls are finished in. `side.wall` undefined: the front's own colour. */
export interface TodayFront {
  finish: number;
  /** FLAG bits for the whole building (the street and gable bits are added per wall). */
  flags: number;
  side: { wall?: [number, number, number]; finish: number };
}

/** The palette's colours that read as stone in the photographs (grey and buff): about a third are bare stone (E). */
const STONE_LIKE = new Set([0x9aa2a8, 0xc7b79b]);

/** A pale render (white, off-white, cream): stucco or roughcast as often as plain paint. */
function pale(hex: number): boolean {
  const [r, g, b] = [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
  return Math.min(r, g, b) > 0xc4 && r - b < 0x30;
}

/** The finish of an ordinary building of colour `hex` (sRGB), by its index (E: the shares). */
export function todayFront(idx: number, hex: number, o: { storeys: number; shop: boolean; garage: boolean; slateHung: boolean }): TodayFront {
  const h = (k: number) => hash01(idx, 100 + k);
  let finish: number = FINISH.paint;
  const u = h(1);
  if (o.slateHung && o.storeys >= 2 && !o.shop && !o.garage) finish = FINISH.slateAbove;
  else if (STONE_LIKE.has(hex) && !o.garage && u < 0.3) finish = FINISH.rubble;
  else if (pale(hex) && u < 0.22) finish = FINISH.stucco;
  else if (pale(hex) && u < 0.32) finish = FINISH.roughcast;
  let flags = 0;
  if (finish === FINISH.stucco) flags |= (h(4) < 0.6 ? FLAG.quoins : 0) | (h(5) < 0.5 ? FLAG.strings : 0) | (h(6) < 0.35 ? FLAG.rustic : 0);
  else if (finish === FINISH.paint && h(4) < 0.12) flags |= FLAG.quoins;
  // A dark painted plinth on about a third (E: the owner chose a brighter, cleaner town, 30 Dec 2026).
  if (finish !== FINISH.rubble && h(7) < 0.35) flags |= FLAG.plinth;
  if (h(8) < 0.3) flags |= FLAG.sixPane;
  // Today's joinery is mostly white (painted timber or plastic); dark on a few (E).
  if (h(9) < 0.12) flags |= FLAG.darkJoinery;
  // Few coal fires today: soot under the stacks of about one house in sixteen (E).
  if (h(10) < 0.06) flags |= FLAG.sooty;
  // Side and back walls: the front's render on most, bare stone on one in twenty and slate-hanging on one in fifty
  // (E: a town seen from the river reads as painted fronts; the owner chose a brighter, cleaner town, 30 Dec 2026).
  const s = h(11);
  const plain = finish === FINISH.slateAbove || finish === FINISH.stucco ? FINISH.paint : finish;
  const side = finish === FINISH.rubble || s < 0.93 ? { finish: plain } : s < 0.98 ? { wall: STONE, finish: FINISH.rubble } : { wall: SLATE_WALL, finish: FINISH.slate };
  return { finish, flags, side };
}

/**
 * Today's trades on the fascias, by how often each is dealt (E, by eye from the waterfronts: cafes, galleries and
 * clothes, chandlers and estate agents; few of 1967's drapers, bootmakers or tobacconists). The words are those the
 * lettering and the window displays were made for (shops.ts TRADE_LIST); a trade not named here is never dealt.
 */
export const TODAY_TRADES: Readonly<Record<string, number>> = {
  BAKER: 2,
  BUTCHER: 1,
  GROCER: 1,
  CHEMIST: 1,
  IRONMONGER: 0.5,
  NEWSAGENT: 1,
  'FISH AND CHIPS': 1,
  'TEA ROOMS': 2,
  ANTIQUES: 2,
  CHANDLER: 2,
  OUTFITTER: 2,
  HAIRDRESSER: 1,
  'WOOL SHOP': 0.5,
  CAFE: 4,
  GREENGROCER: 0.5,
  FISHMONGER: 1,
  BOOKSELLER: 1,
  CONFECTIONER: 1,
  JEWELLER: 1,
  BANK: 0.5,
  'CHINA SHOP': 0.5,
  RESTAURANT: 2,
  'ESTATE AGENT': 2,
  "CHILDREN'S WEAR": 0.5,
  "LADIES' WEAR": 1,
};

/** TODAY_TRADES as weights in TRADE_LIST's order (for Shops.take). */
export const TODAY_TRADE_WEIGHTS: readonly number[] = TRADE_LIST.map((t) => TODAY_TRADES[t.word] ?? 0);
