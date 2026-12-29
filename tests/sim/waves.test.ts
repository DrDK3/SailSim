import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { DEG, Simulation, autopilotHelm, buildConditions, squibParams } from '../../src/sim/index';
import {
  KNOT_HS,
  KNOT_M,
  KNOT_SLOTS,
  N_WAVES,
  SWELL_COMPONENTS,
  WIND_BANDS,
  WaveField,
  amplitudes,
  newPreparedWaves,
  prepareWaves,
  sampleWaves,
  samplePrepared,
  waveComponents,
  type LocalWaves,
} from '../../src/sim/env/waves';
import { DEFAULT_SWELL } from '../../src/sim/env/conditions';
import { G } from '../../src/sim/units';
import { Water } from '../../src/render/water';
import { loadDartGeo } from './helpers';

/**
 * The shared wave field (owner, 29 Dec 2026: "ensure visible waves and physical boat behaviour derive from compatible
 * simulation information"): one sea, the same for the physics and the drawing, a pure function of the conditions, time
 * and place.
 */
const m0 = (amp: Float64Array) => amp.reduce((s, a) => s + (a * a) / 2, 0);

describe('the wave field', () => {
  const local: LocalWaves = { seaHs: 0.6, seaPeakL: 14, swellHs: 0.5, whitecaps: 0.02, steepness: 0.04 };
  const comps = waveComponents(0.4, { hsM: 0.8, periodS: 9, fromDeg: 160 });

  it('has 24 wind-sea bands and 3 swell components; the swell is as long as its period says (deep water)', () => {
    expect(comps.length).toBe(N_WAVES);
    expect(comps.filter((c) => c.swell).length).toBe(SWELL_COMPONENTS);
    const swellL = (G * 81) / (2 * Math.PI);
    expect(comps[WIND_BANDS + 1]!.wavelength).toBeCloseTo(swellL, 6);
    for (const c of comps) expect(c.omega).toBeCloseTo(Math.sqrt(G * c.k), 12);
  });

  it('its amplitudes carry the sea state: Hs = 4√m0 for the wind sea and for the swell', () => {
    const amp = amplitudes(comps, local, new Float64Array(N_WAVES));
    const sea = amp.slice(0, WIND_BANDS);
    const swell = amp.slice(WIND_BANDS);
    expect(4 * Math.sqrt(m0(sea))).toBeCloseTo(0.6, 9);
    expect(4 * Math.sqrt(m0(swell))).toBeCloseTo(0.5, 9);
    // The wind sea's energy peaks at its peak wavelength.
    const peak = sea.indexOf(Math.max(...sea));
    expect(Math.abs(Math.log(comps[peak]!.wavelength / 14))).toBeLessThan(0.25);
  });

  it('is deterministic: the same conditions give the same surface, bit for bit', () => {
    const f1 = new WaveField(0.4, DEFAULT_SWELL, () => local);
    const f2 = new WaveField(0.4, DEFAULT_SWELL, () => local);
    for (const [t, n, e] of [[0, 0, 0], [123.4, -3500, 1200], [3600, 812, -77]] as const) {
      expect(f2.surface(t, n, e)).toEqual(f1.surface(t, n, e));
    }
  });

  it('the knots: amplitudes interpolated between 40 m knots, exact at a knot', () => {
    let calls = 0;
    const varying = (t: number, n: number, e: number): LocalWaves => {
      calls++;
      return { ...local, seaHs: 0.3 + 0.0005 * e + 0.0002 * n };
    };
    const f = new WaveField(0.4, undefined, varying);
    const atKnot = f.amplitudesAt(0, 2.5 * KNOT_M, 3.5 * KNOT_M, new Float64Array(N_WAVES));
    const direct = amplitudes(f.components, varying(0, 2.5 * KNOT_M, 3.5 * KNOT_M), new Float64Array(N_WAVES));
    for (let i = 0; i < N_WAVES; i++) expect(atKnot[i]).toBeCloseTo(direct[i]!, 12);
    expect(calls).toBeGreaterThan(0);
    // Half-way between knots: the mean of the two.
    const mid = f.knotsAt(0, 2.5 * KNOT_M, 4 * KNOT_M, new Float64Array(KNOT_SLOTS));
    const a = new Float64Array(KNOT_SLOTS);
    const b = new Float64Array(KNOT_SLOTS);
    f.knot(0, 3, 2, a);
    f.knot(0, 4, 2, b);
    expect(mid[KNOT_HS]).toBeCloseTo((a[KNOT_HS]! + b[KNOT_HS]!) / 2, 12);
  });

  it('a hull averages short waves out: a wave much shorter than she is barely moves her', () => {
    const amp = amplitudes(comps, { ...local, swellHs: 0 }, new Float64Array(N_WAVES));
    let open = 0;
    let felt = 0;
    for (let k = 0; k < 400; k++) {
      const t = k * 0.37;
      open += sampleWaves(comps, amp, t, 0, 0).slopeN ** 2;
      felt += sampleWaves(comps, amp, t, 0, 0, { psi: 0.3, length: 5.8, beam: 1.9, draft: 1 }).slopeN ** 2;
    }
    expect(felt).toBeLessThan(open * 0.6);
  });

  it('the prepared sums (the physics, once a step) equal the plain ones', () => {
    const amp = amplitudes(comps, local, new Float64Array(N_WAVES));
    const hull = { psi: 1.1, length: 5.8, beam: 1.9, draft: 1 };
    const p = prepareWaves(comps, amp, hull, newPreparedWaves());
    const ground = { n: 1.2, e: -2.3 };
    const a = sampleWaves(comps, amp, 77.7, 140, -60, hull, undefined, ground);
    const b = samplePrepared(comps, p, 77.7, 140, -60, { eta: 0, slopeN: 0, slopeE: 0, velN: 0, velE: 0, convN: 0, convE: 0 }, ground);
    for (const k of Object.keys(a) as (keyof typeof a)[]) expect(b[k]).toBeCloseTo(a[k], 12);
  });

  it('surfing: moving with a wave on its front face pushes her forward; at rest it does not', () => {
    // One component (the swell alone), travelling north.
    const one = waveComponents(Math.PI, { hsM: 1, periodS: 6, fromDeg: 180 });
    const amp = new Float64Array(N_WAVES);
    amp[WIND_BANDS + 1] = 0.5;
    const c = one[WIND_BANDS + 1]!;
    const speed = c.omega / c.k;
    // On the front face (the surface falling ahead: cos(phase) < 0) at the wave's speed.
    const t = 0;
    const n = (Math.PI - c.phase) / c.k / c.dn; // phase = π there: cos = −1
    const moving = sampleWaves(one, amp, t, n, 0, undefined, undefined, { n: speed * c.dn, e: speed * c.de });
    const still = sampleWaves(one, amp, t, n, 0, undefined, undefined, { n: 0, e: 0 });
    // The force is −m (V·∇)u: forward (along the wave) when conv is against it.
    expect(-(moving.convN * c.dn + moving.convE * c.de)).toBeGreaterThan(0);
    expect(still.convN).toBe(0);
    expect(still.convE).toBe(0);
  });
});

describe('the swell and the land (River Dart data)', () => {
  const geo = loadDartGeo();
  const built = buildConditions({
    startTime: '2026-07-15T12:00:00Z',
    weather: { source: 'manual', twsKn: 12, twdDeg: 225 },
    gusts: { preset: 'steady', seed: 1 },
    current: { mode: 'none' },
  }, geo);
  const waves = built.env.waves!;

  it('Start Bay is open to the swell; the harbour and the river are sheltered from it', () => {
    const bay = waves.local(0, -3500, 1200).swellHs;
    const harbour = waves.local(0, 0, -150).swellHs;
    const river = waves.local(0, 2500, -700).swellHs;
    expect(bay).toBeGreaterThan(DEFAULT_SWELL.hsM * 0.7);
    expect(harbour).toBeLessThan(bay * 0.35);
    expect(river).toBeLessThan(bay * 0.2);
  });

  it('Start Bay has the bigger, longer sea; the river short chop (fetch and shelter)', () => {
    const bay = waves.local(0, -3500, 1200);
    const river = waves.local(0, 2500, -700);
    expect(bay.seaHs).toBeGreaterThan(river.seaHs);
    expect(bay.seaPeakL).toBeGreaterThan(river.seaPeakL);
  });
});

describe('boats that feel the waves', () => {
  const built = buildConditions({
    startTime: '2026-07-15T12:00:00Z',
    weather: { source: 'manual', twsKn: 15, twdDeg: 0 },
    gusts: { preset: 'steady', seed: 1 },
    current: { mode: 'none' },
    swell: { hsM: 0.8, periodS: 9, fromDeg: 160 },
  });
  const sail = (waves: boolean | undefined, twa: number) => {
    const sim = new Simulation({
      params: squibParams(), env: built.env, initial: { headingDeg: -twa, speedKn: 4 }, input: { autoMain: true, autoJib: true, autoCrew: true },
      controller: (s) => ({ helm: autopilotHelm(s, { mode: 'twa', target: twa * DEG }) }), logInputs: false, ...(waves === undefined ? {} : { waves }),
    });
    const heel: number[] = [];
    for (let i = 0; i < 600; i++) {
      sim.advance(0.1);
      heel.push(sim.snapshot(false).heel);
    }
    return { sim, heel };
  };

  it('off unless asked: a boat sails exactly as on a flat sea, as every run recorded before', () => {
    const a = sail(undefined, 95);
    const b = sail(false, 95);
    expect(a.sim.wavesOn).toBe(false);
    expect(b.sim.stateHash()).toBe(a.sim.stateHash());
  });

  it('felt: the waves roll her about her mean heel, deterministically', () => {
    const a = sail(true, 95);
    const b = sail(true, 95);
    expect(a.sim.wavesOn).toBe(true);
    expect(b.sim.stateHash()).toBe(a.sim.stateHash());
    const mean = a.heel.reduce((s, x) => s + x, 0) / a.heel.length;
    const sd = Math.sqrt(a.heel.reduce((s, x) => s + (x - mean) ** 2, 0) / a.heel.length);
    expect(sd / DEG).toBeGreaterThan(1);
    expect(sd / DEG).toBeLessThan(10);
  });
});

describe('the drawn sea is the one sailed', () => {
  const local: LocalWaves = { seaHs: 0.7, seaPeakL: 18, swellHs: 0.6, whitecaps: 0.02, steepness: 0.05 };
  const field = new WaveField(0.9, DEFAULT_SWELL, () => local);

  it('the water holds the field’s knots in its texture, four slots a tile, as half floats', () => {
    const w = new Water(new THREE.Vector3(0, 1, 0), new THREE.Color(0xffffff), 0.0004);
    w.updateWaves(field, 12, 100, -200, 0);
    const u = w.seaUniforms;
    const tex = u.uField.value as THREE.DataTexture;
    const data = tex.image.data as Uint16Array;
    const [i0, j0] = (u.uFieldKnot.value as THREE.Vector2).toArray();
    const rec = new Float64Array(KNOT_SLOTS);
    field.knot(12, i0 + 5, j0 + 7, rec);
    const W = tex.image.width;
    for (let slot = 0; slot < KNOT_SLOTS; slot++) {
      const tile = Math.floor(slot / 4);
      const texel = (7 * W + tile * 48 + 5) * 4 + (slot % 4);
      expect(THREE.DataUtils.fromHalfFloat(data[texel]!)).toBeCloseTo(rec[slot]!, 2);
    }
  });

  it('a floating point’s height is the displaced surface’s there (the Gerstner shift undone)', () => {
    const w = new Water(new THREE.Vector3(0, 1, 0), new THREE.Color(0xffffff), 0.0004);
    const t = 40;
    w.updateWaves(field, t, 0, 0, 0);
    // Displace a surface point as the vertex shader does, then ask for the height where it lands.
    const amp = field.amplitudesAt(t, 100, 30, new Float64Array(N_WAVES));
    let ka = 0;
    field.components.forEach((c, i) => (ka += c.k * amp[i]!));
    const q = 0.25 + 0.65 * (() => {
      const x = Math.min(1, Math.max(0, (local.steepness - 0.02) / 0.07));
      return x * x * (3 - 2 * x);
    })();
    const chop = Math.min(1.2, q / ka);
    let n = 100;
    let e = 30;
    let y = 0;
    field.components.forEach((c, i) => {
      const ph = c.k * (c.dn * 100 + c.de * 30) - c.omega * t + c.phase;
      n += chop * amp[i]! * c.dn * Math.cos(ph);
      e += chop * amp[i]! * c.de * Math.cos(ph);
      y += amp[i]! * Math.sin(ph);
    });
    expect(w.heightAt(e, -n)).toBeCloseTo(y, 2);
  });
});
