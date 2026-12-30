import { describe, expect, it } from 'vitest';
import { FINISH, FLAG, HOUSE_LAMP_GAIN, TODAY_COAT, TODAY_SIDE_AGE, coatAge } from '../../src/render/fabric/facade';
import { Shops, TRADE_LIST } from '../../src/render/fabric/shops';
import { TODAY_ROOF_AGE } from '../../src/render/fabric/roofs';
import { rowsUnder } from '../../src/render/fabric/streetFit';
import { TODAY_MODERN, TODAY_TRADES, TODAY_TRADE_WEIGHTS, todayFront } from '../../src/render/fabric/today';
import { oneRow } from '../../src/render/dart';

/**
 * Gull Britannia's building fronts brought back for today's town (docs/PORTED.md, step 2; docs/GRAPHICS_ROADMAP.md
 * §7.5): the finishes chosen for SailSim's palette, today's trades, and the storey fitted to a low wall.
 */
describe("today's fronts", () => {
  const house = { storeys: 2, shop: false, garage: false, slateHung: false };

  it('keeps painted render the commonest finish, with stucco, roughcast and bare stone among it', () => {
    const counts = new Map<number, number>();
    const palette = [0xf1efe7, 0xe4dcc8, 0x7f9fc4, 0x9aa2a8, 0xc7b79b, 0xd9a5a8];
    for (let i = 0; i < 3000; i++) {
      const f = todayFront(i, palette[i % palette.length]!, house).finish;
      counts.set(f, (counts.get(f) ?? 0) + 1);
    }
    const share = (f: number) => (counts.get(f) ?? 0) / 3000;
    expect(share(FINISH.paint)).toBeGreaterThan(0.5);
    for (const f of [FINISH.stucco, FINISH.roughcast, FINISH.rubble]) expect(share(f)).toBeGreaterThan(0.02);
    // Brick and the 1967 slurries are not today's palette.
    expect(share(FINISH.brick)).toBe(0);
  });

  it('gives bare stone only to the stone-coloured paints, and slate-hanging only to a house of two storeys', () => {
    for (let i = 0; i < 500; i++) {
      expect(todayFront(i, 0x7f9fc4, house).finish).not.toBe(FINISH.rubble);
      expect(todayFront(i, 0xf1efe7, { ...house, slateHung: true }).finish).toBe(FINISH.slateAbove);
      expect(todayFront(i, 0xf1efe7, { ...house, storeys: 1, slateHung: true }).finish).not.toBe(FINISH.slateAbove);
      expect(todayFront(i, 0xf1efe7, { ...house, shop: true, slateHung: true }).finish).not.toBe(FINISH.slateAbove);
    }
  });

  it('leaves the dressings to stucco and painted render, and puts no quoins on a side wall', () => {
    for (let i = 0; i < 500; i++) {
      const f = todayFront(i, 0x9aa2a8, house);
      if (f.finish === FINISH.rubble) expect(f.flags & (FLAG.quoins | FLAG.strings | FLAG.rustic | FLAG.plinth)).toBe(0);
      expect([FINISH.paint, FINISH.rubble, FINISH.slate, FINISH.roughcast]).toContain(f.side.finish);
    }
  });

  it("deals only today's trades, and no two neighbours alike", () => {
    expect(TODAY_TRADE_WEIGHTS).toHaveLength(TRADE_LIST.length);
    for (const word of Object.keys(TODAY_TRADES)) expect(TRADE_LIST.some((t) => t.word === word)).toBe(true);
    const shops = new Shops();
    const dealt: number[] = [];
    for (let i = 0; i < 40; i++) {
      const a: [number, number] = [i * 6, 0];
      const b: [number, number] = [i * 6 + 6, 0];
      dealt.push(shops.take(i, [{ a, b }], { weights: TODAY_TRADE_WEIGHTS }).trade);
    }
    for (const t of dealt) expect(TODAY_TRADE_WEIGHTS[t - 1]).toBeGreaterThan(0);
    for (let i = 1; i < dealt.length; i++) expect(dealt[i]).not.toBe(dealt[i - 1]);
    // Never a 1967 trade that today's town has lost.
    for (const gone of ['DRAPER', 'BOOTMAKER', 'TOBACCONIST', 'RADIO AND TELEVISION', 'POST OFFICE']) {
      expect(dealt).not.toContain(TRADE_LIST.findIndex((t) => t.word === gone) + 1);
    }
  });

  it('gives a low wall its one row of windows by a lower storey, and leaves a wall that has one alone', () => {
    for (const h of [2.0, 2.2, 2.4, 2.6]) {
      const s = oneRow(h, 2.8);
      expect(s).toBeDefined();
      expect(rowsUnder(h, s!)).toBeGreaterThanOrEqual(1);
    }
    expect(oneRow(1.9, 2.8)).toBeUndefined();
    expect(oneRow(3.0, 2.8)).toBeUndefined();
  });

  it("paints today's fronts more recently than 1967's, and lights a house's rooms as brightly as before", () => {
    // The oldest front: about six years since it was painted (Gull Britannia's age 1 is some ten), not thirty; and a
    // blank side no older than the median front.
    const ages = Array.from({ length: 97 }, (_, s) => coatAge(s));
    const worst = Math.max(...ages);
    expect(worst * TODAY_COAT).toBeLessThan(0.7);
    expect(worst * TODAY_COAT).toBeGreaterThan(0.5);
    const median = [...ages].sort((a, b) => a - b)[48]! * TODAY_COAT;
    expect(TODAY_SIDE_AGE).toBeLessThanOrEqual(median + 0.15);
    expect(HOUSE_LAMP_GAIN).toBeGreaterThan(1);
    // Today's roofs: well under a third of 1967's moss and lichen (the owner chose a brighter, cleaner town).
    expect(TODAY_ROOF_AGE).toBeLessThan(0.25);
  });

  it("gives a share of today's houses replacement windows, fewer in the old shopping streets, none on a shop", () => {
    const share = (core: boolean, shop = false) => {
      let n = 0;
      for (let i = 0; i < 4000; i++) {
        const f = todayFront(i, 0xf2efe6, { storeys: 3, shop, garage: false, slateHung: false, core });
        if (f.flags & FLAG.modern) {
          n++;
          expect(f.flags & FLAG.sixPane).toBe(0);
        }
      }
      return n / 4000;
    };
    expect(Math.abs(share(false) - TODAY_MODERN.elsewhere)).toBeLessThan(0.04);
    expect(Math.abs(share(true) - TODAY_MODERN.core)).toBeLessThan(0.03);
    expect(share(false, true)).toBe(0);
  });
});
