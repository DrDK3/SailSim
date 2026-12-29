import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { DEG, Simulation, buildConditions, squibParams } from '../../src/sim/index';
import { KELVIN, SQUIB_WAKE, WakeField, vesselWakeHull, wakeHalfWidth, wakeWaves, type WakeSource } from '../../src/sim/env/wakes';
import type { HullFilter, WaveSample } from '../../src/sim/env/waves';
import { Fleet } from '../../src/sim/race/fleet';

const zero = (): WaveSample => ({ eta: 0, slopeN: 0, slopeE: 0, velN: 0, velE: 0, convN: 0, convE: 0 });
const squibHull: HullFilter = { psi: 0, length: 5.8, beam: 1.9, draft: 0.9 };
// The passenger ferry (18 m, 5.2 m beam) going north at 3 m/s along e = 0; or east along n = 0.
const ferryHull = vesselWakeHull('passenger-ferry', 18, 5.2);
const ferryAt = (t: number): WakeSource => ({ id: 'ferry', n: 3 * t, e: 0, heading: 0, speed: 3, hull: ferryHull });
const ferryEastAt = (t: number): WakeSource => ({ id: 'ferry', n: 0, e: 3 * t, heading: Math.PI / 2, speed: 3, hull: ferryHull });

describe('wakes the boats feel (29 Dec 2026, tranche 2: wake interaction, hull displacement)', () => {
  it('the felt wake is the one drawn: the same formula as the picture’s wake waves', () => {
    const glsl = readFileSync(new URL('../../src/render/wakeMap.ts', import.meta.url), 'utf8');
    expect(glsl).toContain('A *= exp(-vAge / 40.0) * (1.0 - smoothstep(42.0, 60.0, vAge)) * smoothstep(0.0, 0.3, vAge);');
    expect(glsl).toContain('float spread = 1.0 + vAge * U / (6.0 * uBeam);');
    expect(glsl).toContain('float trans = 0.6 * cos(ph) * (1.0 - smoothstep(0.45, 0.9, e)) / sqrt(spread);');
    expect(glsl).toContain('float div = cos(ph * 1.35 - e * 10.0) * smoothstep(0.6, 0.92, e) * (1.0 - smoothstep(0.96, 1.0, e)) / pow(spread, 1.0 / 3.0);');
    expect(glsl).toContain('float ph = 9.80665 * vAge / U;');
    // And the same hull sizes: the picture's trails take theirs from the physics.
    const traffic = readFileSync(new URL('../../src/render/traffic.ts', import.meta.url), 'utf8');
    expect(traffic).toContain('...vesselWakeHull(s.kind, s.length, s.beam)');
    // Her wake spreads at the Kelvin angle from her beam, to its widest.
    expect(wakeHalfWidth(ferryHull, 3, 10)).toBeCloseTo(2.6 + 30 * KELVIN, 9);
    expect(wakeHalfWidth(ferryHull, 3, 1000)).toBe(ferryHull.maxHalfWidth);
    // Full at 3 m/s; nothing outside her wake.
    // Her transverse waves astern, about 2 cm high 20 s on; the divergent waves along the arms carry further.
    const w = wakeWaves(ferryHull, 20, 10, 3);
    expect(w.ampT).toBeGreaterThan(0.015);
    expect(w.ampD).toBe(0);
    const arm = wakeWaves(ferryHull, 20, 0.85 * w.half, 3);
    expect(arm.ampD).toBeGreaterThan(w.ampT);
    expect(wakeWaves(ferryHull, 20, 40, 3)).toMatchObject({ ampT: 0, ampD: 0 });
    // Gone in a minute.
    expect(wakeWaves(ferryHull, 60, 10, 3).ampT).toBe(0);
  });

  it('a ferry’s wake lies astern of her, inside her wedge, and dies away; never her own', () => {
    const f = new WakeField();
    for (let t = 0; t <= 60; t++) f.record(t, [ferryAt(t)]);
    const at = (n: number, e: number, self?: string) => {
      const s = zero();
      const any = f.addAt(60, n, e, self, squibHull, { n: 0, e: 0 }, s);
      return { any, s };
    };
    // Abeam of water she passed 24 s ago, inside her wedge (half-width about 28 m there): waves.
    const inside = at(100, 18);
    expect(inside.any).toBe(true);
    expect(Math.hypot(inside.s.slopeN, inside.s.slopeE)).toBeGreaterThan(0);
    // Outside it, ahead of her, far astern: none.
    expect(at(100, 45).any).toBe(false);
    expect(at(200, 0).any).toBe(false);
    expect(at(-300, 0).any).toBe(false);
    // Her own wake is not felt by her.
    expect(at(100, 18, 'ferry').any).toBe(false);
    // Over time the water there rises and falls with her waves (the transverse waves' period 2πU/g, about 1.9 s).
    const etas: number[] = [];
    for (let k = 0; k < 20; k++) {
      const s = zero();
      f.addAt(60 + k * 0.1, 100, 5, undefined, { ...squibHull, length: 0.1, beam: 0.1 }, undefined, s);
      etas.push(s.eta);
    }
    expect(Math.max(...etas)).toBeGreaterThan(0);
    expect(Math.min(...etas)).toBeLessThan(0);
    // A minute on, her old track is gone.
    f.record(130, []);
    expect(f.sources).toEqual([]);
  });

  const built = buildConditions({
    startTime: '2026-07-15T12:00:00Z',
    weather: { source: 'manual', twsKn: 4, twdDeg: 0 },
    gusts: { preset: 'steady', seed: 1 },
    current: { mode: 'none' },
    swell: { hsM: 0, periodS: 9, fromDeg: 160 },
  });
  const lie = (ferry: boolean) => {
    // A Squib lying head to wind 10 m off the ferry's track (her wake's waves come across her), sails eased.
    const sim = new Simulation({ params: squibParams(), env: built.env, initial: { n: 10, e: 120, headingDeg: 0, speedKn: 0 }, input: { mainSheet: 1, jibSheet: 1 }, logInputs: false, waves: true });
    const f = new WakeField();
    sim.setWakes(f, 'you');
    const heel: number[] = [];
    for (let t = 0; t < 60; t++) {
      f.record(t, ferry ? [ferryEastAt(t)] : []);
      for (let k = 0; k < 10; k++) {
        sim.advance(0.1);
        // From when the ferry's stern has passed her.
        if (t >= 44) heel.push(sim.snapshot(false).heel);
      }
    }
    const mean = heel.reduce((s, x) => s + x, 0) / heel.length;
    return { sim, sd: Math.sqrt(heel.reduce((s, x) => s + (x - mean) ** 2, 0) / heel.length) };
  };

  it('a Squib in a ferry’s wake rolls in it, deterministically', () => {
    const calm = lie(false);
    const washed = lie(true);
    expect(washed.sd).toBeGreaterThan(3 * calm.sd);
    expect(washed.sd / DEG).toBeGreaterThan(1.5);
    expect(washed.sd / DEG).toBeLessThan(12);
    expect(lie(true).sim.stateHash()).toBe(washed.sim.stateHash());
  });

  it('a fleet that feels the waves records its boats’ tracks; one on a flat sea keeps none', () => {
    const make = (waves: boolean) => {
      const fleet = new Fleet(built.env);
      for (const [id, e] of [['a', 0], ['b', 30]] as const) {
        fleet.add({ id, name: id, sailNumber: id, colour: 0xffffff, kind: 'ai', sim: new Simulation({ params: squibParams(), env: built.env, ownsEnvironment: false, initial: { n: 0, e, headingDeg: 90, speedKn: 3 }, logInputs: false, waves }) });
      }
      for (let i = 0; i < 300; i++) fleet.stepOnce();
      return fleet;
    };
    const felt = make(true);
    expect(felt.wakes).toBeDefined();
    expect(felt.wakes!.sources.sort()).toEqual(['a', 'b']);
    expect(felt.wakes!.trackLength('a')).toBe(3);
    expect(make(false).wakes).toBeUndefined();
    // A Squib's own wake is small: a twentieth of a metre at her full speed.
    expect(SQUIB_WAKE.waveHeight).toBe(0.05);
  });
});
