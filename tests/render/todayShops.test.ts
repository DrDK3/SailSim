import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { GOODS_ALT, GOODS_EXTRA, goodsTile, tileNamed } from '../../src/render/fabric/goods';
import { DOOR_CARD_SLOT, DOOR_CARDS, SHOP_PARS_GLSL } from '../../src/render/fabric/shopWindow';
import { TRADE_LIST, TRADES } from '../../src/render/fabric/shops';
import { distanceToRing, todayShopsOf } from '../../src/render/fabric/today';
import SHOPS from '../../src/render/fabric/todayShops.json';
import WORDS from '../../src/render/fabric/windowWords.json';
import { TOWNS } from '../../src/render/population';

/**
 * Today's town (docs/GRAPHICS_ROADMAP.md §7.6): the shops are today's, from Overture Maps places (generic trade words,
 * never a name), and nothing of the 1967 that Gull Britannia imagines is painted in a window or on a door.
 */
const CYRILLIC = /[\u0400-\u04ff]/;
/** Shillings and pence, and guineas: "1/4", "2/- lb", "9d", "6d A QUARTER", "11 gns", "£29 10s". */
const PRE_DECIMAL = /\b\d+\/(\d+|-)|\b\d+[½]?d\b|\bgns\b|\b\d+s\b/;
const REGIME = /MOSCOW|PATRIOT|COMRADE|REGIME|ROUBLE|PERMIT|APPROVED|OFFICERS|QUEUE|RATION|PARTY/;
const today = WORDS.today as Record<string, string>;
const painted = (w: string) => today[w] ?? w;

describe("today's shops", () => {
  const shops = SHOPS.shops as unknown as [number, number, string][];

  it('has a trade word for each, from the lettering sheet, and no name', () => {
    expect(shops.length).toBeGreaterThan(100);
    for (const [e, n, word] of shops) {
      expect(TRADES).toContain(word);
      expect(TOWNS.some((t) => e >= t.eMin && e <= t.eMax && n >= t.nMin && n <= t.nMax)).toBe(true);
    }
    // The waterfronts' mix: clothes, cafes, restaurants, galleries and gifts lead (Overture places, Dec 2026).
    const count = (w: string) => shops.filter((s) => s[2] === w).length;
    expect(count('CLOTHING') + count('CAFE') + count('RESTAURANT') + count('GIFTS') + count('GALLERY')).toBeGreaterThan(shops.length / 2);
    expect(count('TOBACCONIST') + count('BOOTMAKER') + count('DRAPER') + count('WOOL SHOP')).toBe(0);
    expect(SHOPS.release).toBe('2026-12-16.0');
  });

  it("finds each in its own building of the map, one building a shop", () => {
    const features = JSON.parse(readFileSync(resolve(__dirname, '../../public/geo/features.json'), 'utf8')) as { buildings: { r: [number, number][] }[] };
    const got = todayShopsOf(features.buildings.map((b) => b.r));
    expect(got.size).toBe(shops.length);
    for (const [k] of got) {
      const r = features.buildings[k]!.r;
      const e = r.reduce((a, p) => a + p[0], 0) / r.length;
      const n = r.reduce((a, p) => a + p[1], 0) / r.length;
      expect(TOWNS.some((t) => e >= t.eMin && e <= t.eMax && n >= t.nMin && n <= t.nMax)).toBe(true);
    }
  });

  it("goes to the building that holds it, or the nearest within 4 m, and to that one alone", () => {
    const sq = (e: number, n: number, s = 10): [number, number][] => [[e, n], [e + s, n], [e + s, n + s], [e, n + s]];
    const rings = [sq(0, 0), sq(13, 0), sq(40, 0)];
    const got = todayShopsOf(rings, 4, [
      [5, 5, 'CAFE'], // inside the first
      [11, 5, 'GIFTS'], // between the first and second, nearer the first (1 m against 2 m): the first already has one
      [12.5, 5, 'PUB'], // 0.5 m off the second
      [35.5, 5, 'BAKER'], // 4.5 m off the third: none
      [6, 6, 'DELI'], // a second in the first: the first keeps its own
    ]);
    expect([...got.entries()].sort()).toEqual([
      [0, 'CAFE'],
      [1, 'PUB'],
    ]);
    expect(distanceToRing(sq(0, 0), 5, 5)).toBe(0);
    expect(distanceToRing(sq(0, 0), 13, 5)).toBeCloseTo(3, 9);
    expect(distanceToRing(sq(0, 0), 13, 14)).toBeCloseTo(5, 9);
  });
});

describe("today's trades in the sheets", () => {
  it('fit the lettering sheet before the door cards', () => {
    expect(TRADE_LIST.length).toBeLessThanOrEqual(DOOR_CARD_SLOT);
    for (const w of [...TRADES, ...DOOR_CARDS]) expect(w).not.toMatch(CYRILLIC);
    expect(DOOR_CARDS).toContain('BACK SOON');
  });

  it("borrow the display of a trade that sells the like, in the shader as in goods.ts", () => {
    const at = (w: string) => TRADES.indexOf(w);
    expect(goodsTile(at('CLOTHING'))).toBe(tileNamed("LADIES' WEAR"));
    expect(GOODS_ALT[at('CLOTHING')]).toBe(tileNamed('OUTFITTER'));
    expect(goodsTile(at('GIFTS'))).toBe(tileNamed('VARIETY STORE'));
    // SailSim: today's gallery and ice-cream parlour have displays of their own, in cells no trade of today's uses.
    expect(goodsTile(at('GALLERY'))).toBe(tileNamed('GALLERY'));
    expect(goodsTile(at('GALLERY'))).toBe(23);
    expect(goodsTile(at('DELI'))).toBe(tileNamed('GROCER'));
    expect(goodsTile(at('PUB'))).toBe(GOODS_EXTRA.veiled);
    expect(goodsTile(at('ICE CREAM'))).toBe(tileNamed('ICE CREAM'));
    expect(goodsTile(at('ICE CREAM'))).toBe(13);
    expect(GOODS_ALT[at('ICE CREAM')]).toBe(tileNamed('CONFECTIONER'));
    // Gull Britannia's own trades keep theirs.
    expect(goodsTile(at('BAKER'))).toBe(0);
    expect(goodsTile(at('CAFE'))).toBe(15);
    expect(goodsTile(at('ESTATE AGENT'))).toBe(tileNamed('ESTATE AGENT'));
    for (const w of ['CLOTHING', 'GIFTS', 'GALLERY', 'DELI', 'PUB', 'ICE CREAM']) {
      expect(SHOP_PARS_GLSL).toContain(`if (abs(t - ${at(w).toFixed(1)}) < 0.5) return ${goodsTile(at(w)).toFixed(1)}; // SailSim: ${w}`);
    }
    expect(SHOP_PARS_GLSL).toContain(`if (abs(t - ${tileNamed("LADIES' WEAR").toFixed(1)}) < 0.5) return ${tileNamed('OUTFITTER').toFixed(1)};`);
  });
});

describe("today's words in the windows (tools/vitrine)", () => {
  const all = [...WORDS.cards, ...Object.keys(WORDS.russian)];

  it('paints no Russian, no shillings and pence, and nothing of the regime', () => {
    for (const w of all) {
      const p = painted(w);
      expect(p, w).not.toMatch(CYRILLIC);
      expect(p, w).not.toMatch(PRE_DECIMAL);
      expect(p, w).not.toMatch(REGIME);
    }
  });

  it('maps only words that are listed, to words of today', () => {
    for (const [from, to] of Object.entries(today)) {
      expect(all).toContain(from);
      expect(to.length).toBeGreaterThan(0);
    }
  });
});
