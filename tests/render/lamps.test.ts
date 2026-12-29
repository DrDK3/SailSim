import { describe, expect, it } from 'vitest';
import { WaterfrontLamps, quayLamps } from '../../src/render/lamps';
import { nightHours } from '../../src/render/dart';

describe('night on the waterfront (graphics tranche 3)', () => {
  it('stands a lamp post every 24 m along a quay, a metre back on the land side, its head above the quay', () => {
    // A wall running east along n = 0: the land (on the left going along it) is to the north.
    const lamps = quayLamps([{ line: [[0, 0], [100, 0]], top: 3 }]);
    expect(lamps.map((l) => l.e)).toEqual([12, 36, 60, 84]);
    for (const l of lamps) {
      expect(l.n).toBeCloseTo(1, 9);
      expect(l.odn).toBeCloseTo(7.2, 9);
    }
    // Round a corner the spacing carries on along the wall.
    const bent = quayLamps([{ line: [[0, 0], [30, 0], [30, 60]], top: 3 }]);
    expect(bent.length).toBe(4);
    expect(bent[1]!.e).toBeCloseTo(30 - 1, 9);
    expect(bent[1]!.n).toBeCloseTo(6, 9);
  });

  it('gives the water the nearest lamps, their heads above the water as the tide stands', () => {
    const lamps = new WaterfrontLamps(quayLamps([{ line: [[0, 0], [1000, 0]], top: 3 }]), () => 3);
    const out = new Float32Array(64);
    lamps.nearest(500, 0, 2, out);
    const xs = Array.from({ length: 16 }, (_, k) => out[k * 4]!);
    expect(Math.min(...xs.map((x) => Math.abs(x - 500)))).toBeLessThanOrEqual(12);
    expect(Math.max(...xs.map((x) => Math.abs(x - 500)))).toBeLessThanOrEqual(8 * 24 + 12);
    expect(out[1]).toBeCloseTo(7.2 - 2, 5);
    expect(out[3]).toBe(1);
  });

  it('lights fewer windows late at night and shuts the shops (Dartmouth time, summer and winter)', () => {
    // BST: 21:00 UTC is 22:00 in Dartmouth.
    expect(nightHours(Date.parse('2026-07-15T11:00:00Z'))).toEqual({ late: 0, shut: 0 });
    const evening = nightHours(Date.parse('2026-07-15T19:00:00Z'));
    expect(evening.shut).toBe(0);
    const ten = nightHours(Date.parse('2026-07-15T21:00:00Z'));
    expect(ten.shut).toBeGreaterThan(0.5);
    expect(ten.late).toBe(0);
    const small = nightHours(Date.parse('2026-07-15T01:30:00Z'));
    expect(small.late).toBe(1);
    expect(small.shut).toBe(1);
    // GMT in winter: 02:00 UTC is 02:00 in Dartmouth.
    expect(nightHours(Date.parse('2026-12-15T02:00:00Z')).late).toBe(1);
    expect(nightHours(Date.parse('2026-12-15T07:30:00Z')).late).toBe(0);
  });
});
