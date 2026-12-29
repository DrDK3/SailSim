import { describe, expect, it } from 'vitest';
import { dayOfYear, season } from '../../src/render/trees';

describe('trees through the year (graphics tranche 3)', () => {
  it('counts the day of the year from the run time', () => {
    expect(dayOfYear(Date.parse('2026-01-01T00:00:00Z'))).toBe(1);
    expect(dayOfYear(Date.parse('2026-07-15T12:00:00Z'))).toBe(196);
    expect(dayOfYear(Date.parse('2028-12-31T23:00:00Z'))).toBe(366);
  });

  it('greens in spring, is in full leaf in summer, turns bronze in autumn and is bare in winter', () => {
    const at = (iso: string) => season(dayOfYear(Date.parse(iso)));
    const jan = at('2026-01-20T12:00:00Z');
    expect(jan.leafOn).toBe(0);
    const may = at('2026-05-05T12:00:00Z');
    expect(may.leafOn).toBeGreaterThan(0.8);
    expect(may.fresh).toBeGreaterThan(0.8);
    const jul = at('2026-07-15T12:00:00Z');
    expect(jul.leafOn).toBe(1);
    expect(jul.fresh).toBe(0);
    expect(jul.turn).toBe(0);
    const oct = at('2026-10-25T12:00:00Z');
    expect(oct.turn).toBeGreaterThan(0.8);
    expect(oct.leafOn).toBeGreaterThan(0.8);
    const dec = at('2026-12-10T12:00:00Z');
    expect(dec.leafOn).toBeLessThan(0.05);
  });

  it('staggers the trees: an early tree turns before a late one', () => {
    const day = dayOfYear(Date.parse('2026-10-05T12:00:00Z'));
    expect(season(day, 1).turn).toBeGreaterThan(season(day, 0).turn + 0.2);
  });
});
