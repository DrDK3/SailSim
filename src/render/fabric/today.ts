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
import TODAY_SHOPS from './todayShops.json';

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

/** SailSim: (today) the share of houses with replacement windows, in the old shopping streets and elsewhere (E). */
export const TODAY_MODERN = { core: 0.15, elsewhere: 0.4 } as const;

/** The finish of an ordinary building of colour `hex` (sRGB), by its index (E: the shares). */
export function todayFront(idx: number, hex: number, o: { storeys: number; shop: boolean; garage: boolean; slateHung: boolean; core?: boolean }): TodayFront {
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
  // Replacement windows (plastic or new timber, no glazing bars) in about two houses in five away from the old shopping
  // streets, one in seven in them, where listing and the conservation area keep the sashes (E, by eye from the river).
  if (!o.shop && h(12) < (o.core ? TODAY_MODERN.core : TODAY_MODERN.elsewhere)) flags = (flags & ~FLAG.sixPane) | FLAG.modern;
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
 * Today's trades on the fascias, by how often each is dealt: only where a shop's trade is not known, which today is
 * nowhere (todayShopsOf below gives every shopfront its own). In the shares of today's (todayShops.json), E.
 */
export const TODAY_TRADES: Readonly<Record<string, number>> = {
  CLOTHING: 4,
  CAFE: 4,
  RESTAURANT: 3,
  GIFTS: 2,
  PUB: 2,
  'ESTATE AGENT': 2,
  HAIRDRESSER: 2,
  GALLERY: 2,
  BOOKSELLER: 1,
  DELI: 1,
  BAKER: 1,
  GROCER: 1,
  CONFECTIONER: 0.5,
  'ICE CREAM': 0.5,
  CHANDLER: 0.5,
  ANTIQUES: 0.5,
  JEWELLER: 0.5,
};

/**
 * Today's shops (todayShops.json: Overture Maps places, generic trade words only; tools/geodata/today_shops.py): for each
 * building (by its index in `rings`) the word of the trade it has today. A shop's point goes to the building whose
 * outline holds it or is nearest, within `near` metres (the points stand on the pavement as often as not), and to that
 * one alone.
 */
export function todayShopsOf(rings: readonly (readonly (readonly [number, number])[])[], near = TODAY_SHOP_NEAR, shops = TODAY_SHOPS.shops as unknown as readonly (readonly [number, number, string])[]): Map<number, string> {
  const box = rings.map((r) => {
    let [e0, e1, n0, n1] = [Infinity, -Infinity, Infinity, -Infinity];
    for (const [e, n] of r) [e0, e1, n0, n1] = [Math.min(e0, e), Math.max(e1, e), Math.min(n0, n), Math.max(n1, n)];
    return [e0 - near, e1 + near, n0 - near, n1 + near] as const;
  });
  const out = new Map<number, string>();
  for (const [e, n, word] of shops) {
    let best = -1;
    let bd = near;
    rings.forEach((r, k) => {
      const b = box[k]!;
      if (r.length < 3 || e < b[0] || e > b[1] || n < b[2] || n > b[3]) return;
      const d = distanceToRing(r, e, n);
      if (d <= bd) [best, bd] = [k, d];
    });
    if (best >= 0 && !out.has(best)) out.set(best, word);
  }
  return out;
}

/** How far (m) a shop's point may stand off its building's outline (tools/geodata/today_shops.py NEAR). */
export const TODAY_SHOP_NEAR = 4;

/** The distance (m) from a point to an outline: 0 inside it. */
export function distanceToRing(r: readonly (readonly [number, number])[], e: number, n: number): number {
  let inside = false;
  let d2 = Infinity;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [ae, an] = r[j]!;
    const [be, bn] = r[i]!;
    if (bn > n !== an > n && e < ((ae - be) * (n - bn)) / (an - bn) + be) inside = !inside;
    const de = be - ae;
    const dn = bn - an;
    const l2 = de * de + dn * dn;
    const t = l2 > 0 ? Math.max(0, Math.min(1, ((e - ae) * de + (n - an) * dn) / l2)) : 0;
    const qe = ae + t * de - e;
    const qn = an + t * dn - n;
    d2 = Math.min(d2, qe * qe + qn * qn);
  }
  return inside ? 0 : Math.sqrt(d2);
}

/** TODAY_TRADES as weights in TRADE_LIST's order (for Shops.take). */
export const TODAY_TRADE_WEIGHTS: readonly number[] = TRADE_LIST.map((t) => TODAY_TRADES[t.word] ?? 0);
