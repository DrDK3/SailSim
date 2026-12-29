import { describe, expect, it } from 'vitest';
import { NOISE_N, cloudNoise, shellDistance } from '../../src/render/volumetricClouds';

function make(n: number): Uint8Array {
  const g = cloudNoise(n);
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}

describe('volumetric clouds (graphics tranche 3)', () => {
  it('reaches the cloud layer as the curved earth has it', () => {
    // Straight up: the height difference.
    expect(shellDistance(2, 1, 1202)).toBeCloseTo(1200, 6);
    // Exact sphere for comparison (R = 6360 km).
    const R = 6.36e6;
    const exact = (h0: number, mu: number, H: number) => {
      const r0 = R + h0;
      const b = r0 * mu;
      return -b + Math.sqrt(b * b + (R + H - r0) * (R + H + r0));
    };
    for (const mu of [0, 0.02, 0.1, 0.5]) {
      const t = shellDistance(2, mu, 1200);
      expect(Math.abs(t - exact(2, mu, 1200)) / exact(2, mu, 1200)).toBeLessThan(2e-3);
    }
    // Level: the layer 1.2 km up is over 120 km off; at 5° about 13 km.
    expect(shellDistance(2, 0, 1200)).toBeGreaterThan(120000);
    expect(shellDistance(2, Math.sin((5 * Math.PI) / 180), 1200)).toBeGreaterThan(12500);
    expect(shellDistance(2, Math.sin((5 * Math.PI) / 180), 1200)).toBeLessThan(14000);
  });

  it('makes noise that tiles and fills its range', () => {
    const n = 16;
    const d = make(n);
    expect(d.length).toBe(n * n * n * 4);
    for (let c = 0; c < 4; c++) {
      let sum = 0;
      let min = 255;
      let max = 0;
      // Across the seam (x = n−1 to x = 0) no bigger a step than between neighbours inside.
      let seam = 0;
      let inner = 0;
      for (let z = 0; z < n; z++)
        for (let y = 0; y < n; y++) {
          for (let x = 0; x < n; x++) {
            const v = d[((z * n + y) * n + x) * 4 + c]!;
            sum += v;
            min = Math.min(min, v);
            max = Math.max(max, v);
          }
          seam += Math.abs(d[((z * n + y) * n + n - 1) * 4 + c]! - d[((z * n + y) * n) * 4 + c]!);
          inner += Math.abs(d[((z * n + y) * n + n / 2 - 1) * 4 + c]! - d[((z * n + y) * n + n / 2) * 4 + c]!);
        }
      const mean = sum / (n * n * n);
      expect(mean, `channel ${c} mean`).toBeGreaterThan(60);
      expect(mean, `channel ${c} mean`).toBeLessThan(195);
      expect(max - min, `channel ${c} range`).toBeGreaterThan(120);
      expect(seam, `channel ${c} seam`).toBeLessThan(inner * 2 + n * n * 4);
    }
  });

  it('makes the full tile in reasonable time, a few rows a step', () => {
    const g = cloudNoise(NOISE_N);
    const t0 = performance.now();
    let steps = 0;
    let r = g.next();
    let worst = 0;
    while (!r.done) {
      const t = performance.now();
      r = g.next();
      worst = Math.max(worst, performance.now() - t);
      steps++;
    }
    expect(steps).toBe(NOISE_N * (NOISE_N / 16));
    // Generous for a loaded test machine; a slice a frame is a few milliseconds on a desktop.
    expect(performance.now() - t0).toBeLessThan(20000);
    expect(worst).toBeLessThan(200);
  });
});
