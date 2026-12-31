/**
 * The shops of 1967 (owner, 9 Dec 2026: "All shop windows look the same and need to be improved - they are currently
 * all blank slabs of grey"): which trade each shop follows and how its front is made, so that no two neighbours are
 * alike. Seeded by the building's number, as the rest of its look is (nothing is renumbered).
 *
 * A shop's front is told to the shader in aFace.w: `trade + 64 · look` (src/render/fabric/facade.ts), where `trade` is
 * the fascia's word + 1 (0: none) and `look` packs how the front is made (LOOK below). The goods in its window are the
 * trade's display (src/render/fabric/goods.ts), varied bay by bay in the shader.
 *
 * Pure: used by src/render/dart.ts, src/render/fabric/goods.ts and facade.ts; measured by
 * tests/fabric/facadeAudit.test.ts and tests/fabric/shops.test.ts.
 */
import { hash01 } from './streetFit';

/**
 * The trades on the fascias (rule 3: plain words, no brand, no person's name), in the order of the lettering atlas
 * and of the goods atlas. `w` is how often the trade is drawn by chance; `tiles` its riser white-tiled (meat and fish);
 * `veiled` a window that is not for looking into (a bank's obscured glass, a cafe's net curtain).
 */
export const TRADE_LIST = [
  { word: 'BAKER', w: 3 },
  { word: 'BUTCHER', w: 3, tiles: true },
  { word: 'GROCER', w: 4 },
  { word: 'CHEMIST', w: 2 },
  { word: 'IRONMONGER', w: 2 },
  { word: 'DRAPER', w: 2 },
  { word: 'NEWSAGENT', w: 3 },
  { word: 'FISH AND CHIPS', w: 1, tiles: true },
  { word: 'TEA ROOMS', w: 2, veiled: true },
  { word: 'ANTIQUES', w: 2 },
  { word: 'CHANDLER', w: 2 },
  { word: 'OUTFITTER', w: 2 },
  { word: 'HAIRDRESSER', w: 1, veiled: true },
  { word: 'TOBACCONIST', w: 2 },
  { word: 'WOOL SHOP', w: 2 },
  { word: 'CAFE', w: 2, veiled: true },
  { word: 'GREENGROCER', w: 3 },
  { word: 'FISHMONGER', w: 2, tiles: true },
  { word: 'BOOKSELLER', w: 2 },
  { word: 'CONFECTIONER', w: 2 },
  { word: 'POST OFFICE', w: 1 },
  { word: 'BOOTMAKER', w: 2 },
  { word: 'JEWELLER', w: 1 },
  { word: 'RADIO AND TELEVISION', w: 1 },
  { word: 'BANK', w: 1, veiled: true },
  // Gull Britannia: (trades, O-104) the record's own trades, given by a line of ./trades67.ts and never dealt.
  { word: 'LAUNDERETTE', w: 0 },
  { word: 'NEWSPAPER OFFICE', w: 0 },
  { word: 'CHINA SHOP', w: 0 },
  { word: 'VARIETY STORE', w: 0 },
  { word: 'MOTOR ENGINEERS', w: 0 },
  { word: 'PRIVATE HOTEL', w: 0, veiled: true },
  { word: 'TRAVEL AGENT', w: 0 },
  // Gull Britannia: (trades2, O-104) and the rest of the directory's. The sheet of words holds 48 (three columns of sixteen).
  { word: 'ESTATE AGENT', w: 0 },
  { word: 'RESTAURANT', w: 0, veiled: true },
  { word: 'DRY CLEANERS', w: 0 },
  // SailSim: (today) the electricity board's showroom is long gone from the high street; its place in the sheets holds
  // today's ice-cream parlour (./todayShops.json), with a display of its own (the tobacconist's cell, tools/vitrine/today.py)
  // and the confectioner's for its second.
  { word: 'ICE CREAM', w: 0, tile: 'ICE CREAM', alt: 'CONFECTIONER' },
  { word: 'AUCTION ROOMS', w: 0 },
  { word: "CHILDREN'S WEAR", w: 0 },
  { word: 'CARPETS', w: 0 },
  { word: "LADIES' WEAR", w: 0 },
  // SailSim: (today) the trades of today's waterfronts that 1967 had no word for (./todayShops.json), in the sheet's five
  // free cells. Each borrows the display of a trade that sells the like (`tile`, and `alt` its second; names as
  // windowSheet.json `tiles`): clothes, the beach shop's buckets and china, a grocer's shelves, a pub's glass; the gallery
  // has a display of its own (the wireless shop's cell, tools/vitrine/today.py).
  { word: 'CLOTHING', w: 0, tile: "LADIES' WEAR", alt: 'OUTFITTER' },
  { word: 'GIFTS', w: 0, tile: 'VARIETY STORE', alt: 'CHINA SHOP' },
  { word: 'GALLERY', w: 0, tile: 'GALLERY' },
  { word: 'DELI', w: 0, tile: 'GROCER', alt: 'grocerThin' },
  { word: 'PUB', w: 0, veiled: true, tile: 'veiled' },
] as const satisfies readonly { word: string; w: number; tiles?: boolean; veiled?: boolean; tile?: string; alt?: string }[];

export const TRADES: readonly string[] = TRADE_LIST.map((t) => t.word);

/**
 * The trades (1-based) that are never dealt by chance: a town has one post office, and its place is a fact (C-21); and
 * those whose weight is 0, which are somebody's (trades: ./trades67.ts).
 */
export const NOT_BY_CHANCE: ReadonlySet<number> = new Set(TRADE_LIST.flatMap((t, i) => (t.w === 0 || t.word === 'POST OFFICE' ? [i + 1] : [])));

/** The look's bits: riser (2 bits), panes (2 bits), a rolled blind, no lettering (a front drawn as a landmark), and two that only a line of ./trades67.ts gives. */
export const LOOK = {
  /** Riser: 0 painted render, 1 panelled, 2 coloured tiles, 3 white tiles (meat and fish always). */
  riser: 1,
  /** Panes across a bay: 0 one plate, 1 two lights, 2 three lights, 3 small panes. */
  panes: 4,
  blind: 16,
  noName: 32,
  /** (trades2) The riser and pilasters go on down to the ground where the street falls away under the front. */
  toGround: 64,
  /** (trades2) The name half as large again, where the board holds it. */
  large: 128,
} as const;

/** aFace.w for a shop: its trade (1-based, 0 none) and look. */
export const shopCode = (trade: number, look: number): number => trade + 64 * look;

interface Front {
  a: readonly [number, number];
  b: readonly [number, number];
  trade: number;
  look: number;
}

/** Ends this close (m), and fronts turning less than this (degrees), are neighbours along a street. */
const NEAR_M = 2.5;
const TURN_DEG = 35;

const segDist = (p: readonly [number, number], a: readonly [number, number], b: readonly [number, number]) => {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const L2 = dx * dx + dy * dy;
  const t = L2 > 0 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2)) : 0;
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
};

/**
 * The shops as the town is built: each takes a trade and a look by its number, then steps on from them past any its
 * neighbours (shops already built whose fronts meet its own) have, so no two neighbours are alike.
 * Gull Britannia: (trades) this is the deal by chance. What a house is known to have been is laid over it afterwards
 * (./trades67.ts), so that naming one house moves nobody else's trade or front.
 */
export class Shops {
  private readonly fronts: Front[] = [];
  private readonly grid = new Map<string, number[]>();

  private static key(x: number, y: number): string {
    return `${Math.floor(x / 8)},${Math.floor(y / 8)}`;
  }

  /** The shops already built whose street fronts meet one of these. */
  neighbours(edges: readonly { a: readonly [number, number]; b: readonly [number, number] }[]): Front[] {
    const out = new Set<Front>();
    const cosT = Math.cos((TURN_DEG * Math.PI) / 180);
    for (const e of edges) {
      const L = Math.hypot(e.b[0] - e.a[0], e.b[1] - e.a[1]);
      if (L < 0.5) continue;
      for (const p of [e.a, e.b]) {
        const x = Math.floor(p[0] / 8);
        const y = Math.floor(p[1] / 8);
        for (let i = x - 1; i <= x + 1; i++)
          for (let j = y - 1; j <= y + 1; j++)
            for (const k of this.grid.get(`${i},${j}`) ?? []) {
              const f = this.fronts[k]!;
              const fl = Math.hypot(f.b[0] - f.a[0], f.b[1] - f.a[1]);
              if (fl < 0.5) continue;
              const dot = ((f.b[0] - f.a[0]) * (e.b[0] - e.a[0]) + (f.b[1] - f.a[1]) * (e.b[1] - e.a[1])) / (fl * L);
              // Along one street (or round a corner of it: a shop on the corner meets both).
              const near = segDist(f.a, e.a, e.b) < NEAR_M || segDist(f.b, e.a, e.b) < NEAR_M || segDist(e.a, f.a, f.b) < NEAR_M || segDist(e.b, f.a, f.b) < NEAR_M;
              if (near && (dot > cosT || Math.abs(dot) < 0.2)) out.add(f);
            }
      }
    }
    return [...out];
  }

  /**
   * A shop's trade (1-based) and look for building `num`, its street fronts `edges`. `trade`: the trade it must have
   * (a listed house's), else by chance among those its neighbours do not have. `noName`: drawn as a landmark,
   * its own front with no lettering.
   */
  take(num: number, edges: readonly { a: readonly [number, number]; b: readonly [number, number] }[], o: { noName?: boolean; trade?: string; weights?: readonly number[] } = {}): { trade: number; look: number } {
    const near = this.neighbours(edges);
    const used = new Set(near.map((f) => f.trade));
    // Gull Britannia: (the lead, review 11, C-21) chance deals no post office: there were two on the Quay, 60 m
    // apart, and neither where the town's was. A shop that draws it steps on as past a neighbour's trade; one named
    // by a listed house's line (`o.trade`) still has it, when somebody says where the post office of 1967 stood.
    // SailSim: `o.weights` (today's trades, ./today.ts) in place of 1967's; a trade of weight 0 is never dealt.
    const wOf = (i: number) => (o.weights ? (o.weights[i] ?? 0) : TRADE_LIST[i]!.w);
    if (o.weights) TRADE_LIST.forEach((_, i) => wOf(i) <= 0 && used.add(i + 1));
    else for (const t of NOT_BY_CHANCE) used.add(t);
    const sum = TRADE_LIST.reduce((a, _, i) => a + wOf(i), 0);
    let pick = hash01(num, 43) * sum;
    let first = 0;
    for (let i = 0; i < TRADE_LIST.length; i++) {
      pick -= wOf(i);
      if (pick < 0) {
        first = i;
        break;
      }
    }
    let trade = first + 1;
    for (let k = 0; k < TRADE_LIST.length && used.has(trade); k++) trade = ((first + k + 1) % TRADE_LIST.length) + 1;
    // Gull Britannia: (the lead, O-11) a shop whose trade is known (a listed house's: the bank on the Quay) has it.
    const known = o.trade === undefined ? -1 : TRADE_LIST.findIndex((x) => x.word === o.trade);
    if (known >= 0) trade = known + 1;
    const t = TRADE_LIST[trade - 1]!;
    // The look: riser, panes and blind by chance, stepped on past the neighbours'.
    const usedLooks = new Set(near.map((f) => f.look & 31));
    const base = Math.floor(hash01(num, 44) * 32);
    let look = base;
    for (let k = 0; k < 32; k++) {
      look = (base + k * 7) % 32;
      if ('tiles' in t && t.tiles) look = (look & ~3) | 3;
      else if ((look & 3) === 3) look = (look & ~3) | 2;
      if (!usedLooks.has(look)) break;
    }
    if (o.noName) look |= LOOK.noName;
    for (const e of edges) this.add({ a: e.a, b: e.b, trade, look });
    return { trade, look };
  }

  private add(f: Front): void {
    const k = this.fronts.push(f) - 1;
    for (const p of [f.a, f.b]) {
      const key = Shops.key(p[0], p[1]);
      const l = this.grid.get(key);
      if (l) {
        if (!l.includes(k)) l.push(k);
      } else this.grid.set(key, [k]);
    }
  }
}
