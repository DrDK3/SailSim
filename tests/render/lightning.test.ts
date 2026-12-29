import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { Lightning, STRIKE_BIN_S, boltLevel, boltPath, flashLevel, strikesBetween, thunderDelay } from '../../src/render/lightning';
import { SKY_PRESETS, presetSky } from '../../src/sim/env/sky';

describe('thunderstorms (graphics tranche 3)', () => {
  it('draws the same strikes from the run clock however the time is stepped', () => {
    const whole = strikesBetween(0, 600, 4);
    const parts: ReturnType<typeof strikesBetween> = [];
    for (let t = 0; t < 600; t += 0.37) parts.push(...strikesBetween(t, Math.min(600, t + 0.37), 4));
    expect(parts).toEqual(whole);
    expect(strikesBetween(0, 600, 4)).toEqual(whole);
  });

  it('strikes about as often as asked, never closer than the bin, 1.2 to 12 km off, a third of them to the ground', () => {
    const s = strikesBetween(0, 3600, 4);
    expect(s.length).toBeGreaterThan(190);
    expect(s.length).toBeLessThan(290);
    for (let i = 1; i < s.length; i++) expect(s[i]!.t - s[i - 1]!.t).toBeGreaterThanOrEqual(STRIKE_BIN_S);
    for (const x of s) {
      expect(x.distanceM).toBeGreaterThanOrEqual(1200);
      expect(x.distanceM).toBeLessThanOrEqual(12000);
    }
    const ground = s.filter((x) => x.ground).length / s.length;
    expect(ground).toBeGreaterThan(0.2);
    expect(ground).toBeLessThan(0.45);
    expect(strikesBetween(0, 3600, 0)).toEqual([]);
  });

  it('gives one rise and fall of light a strike (no run of flashes), softer with reduced motion', () => {
    for (const reduced of [false, true]) {
      const s = { distanceM: 1500, ground: true };
      let peaks = 0;
      let prev = 0;
      let rising = true;
      let max = 0;
      for (let tau = 0; tau < 2; tau += 0.001) {
        const v = flashLevel(tau, s, reduced);
        if (rising && v < prev) {
          peaks++;
          rising = false;
        } else if (!rising && v > prev + 1e-9) rising = true;
        prev = v;
        max = Math.max(max, v);
      }
      expect(peaks).toBe(1);
      expect(flashLevel(2, s, reduced)).toBe(0);
      if (reduced) expect(max).toBeLessThan(0.5);
    }
    // Far and in-cloud flashes are dimmer.
    expect(flashLevel(0.035, { distanceM: 9000, ground: false })).toBeLessThan(0.3 * flashLevel(0.035, { distanceM: 1500, ground: true }));
    // The bolt flickers with its return strokes, but not with reduced motion.
    let up = 0;
    for (let tau = 0.001; tau < 0.42; tau += 0.001) if (boltLevel(tau, true) > boltLevel(tau - 0.001, true)) up++;
    expect(up).toBe(0);
    expect(boltLevel(0.5)).toBe(0);
  });

  it('hears the thunder after the light by the distance over the speed of sound', () => {
    expect(thunderDelay(3430)).toBeCloseTo(10, 6);
    expect(thunderDelay(343)).toBeCloseTo(1, 6);
  });

  it('makes a bolt from the cloud base to the ground, with branches', () => {
    const { main, branches } = boltPath(0.42);
    expect(main[0]!.y).toBeCloseTo(1100, 6);
    expect(main[main.length - 1]!.y).toBe(0);
    expect(main.length).toBeGreaterThan(100);
    expect(branches.length).toBe(4);
    for (const b of branches) expect(b[b.length - 1]!.y).toBeLessThan(b[0]!.y);
  });

  it('has a thunderstorm sky preset with lightning, and the other presets none', () => {
    expect(presetSky('thunderstorm').at(0).lightningPerMin).toBeGreaterThan(0);
    expect(SKY_PRESETS.thunderstorm.rainMmH).toBeGreaterThan(4);
    expect(presetSky('heavy-rain').at(0).lightningPerMin).toBeUndefined();
  });

  it('draws a ground strike\'s bolt for a moment, then removes it; a jump in the clock replays nothing', () => {
    const l = new Lightning();
    const cam = new THREE.PerspectiveCamera();
    const s = strikesBetween(0, 3600, 4).find((x) => x.ground)!;
    l.update(s.t - 0.5, 4, cam, 20000, false);
    let seen = false;
    let flash = 0;
    for (let t = s.t - 0.5; t < s.t + 1.5; t += 1 / 60) {
      const got = l.update(t, 4, cam, 20000, false);
      if (got.some((x) => x.t === s.t)) expect(l.group.children.length).toBe(1);
      if (l.group.children.length) seen = true;
      flash = Math.max(flash, l.level);
    }
    expect(seen).toBe(true);
    expect(flash).toBeGreaterThan(0);
    expect(l.group.children.length).toBe(0);
    expect(l.update(s.t + 500, 4, cam, 20000, false)).toEqual([]);
    l.dispose();
  });
});
