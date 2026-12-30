import { describe, expect, it } from 'vitest';
import { FINISH, FLAG, HOUSE_LAMP_GAIN, TODAY_COAT, coatAge } from '../../src/render/fabric/facade';
import { Shops, TRADE_LIST } from '../../src/render/fabric/shops';
import { rowsUnder } from '../../src/render/fabric/streetFit';
import { TODAY_TRADES, TODAY_TRADE_WEIGHTS, todayFront } from '../../src/render/fabric/today';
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
    // The oldest front: about ten years since it was painted (age 1), not thirty.
    const worst = Math.max(...Array.from({ length: 97 }, (_, s) => coatAge(s)));
    expect(worst * TODAY_COAT).toBeLessThan(1.1);
    expect(worst * TODAY_COAT).toBeGreaterThan(0.9);
    expect(HOUSE_LAMP_GAIN).toBeGreaterThan(1);
  });
});
