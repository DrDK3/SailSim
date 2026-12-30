/**
 * The finish (src/render/finish.ts, brought back from Gull Britannia): the softer tone curve, the matt rule, shade's
 * colour, the flat normal, and the chunks patched once.
 */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { FLAT_NORMAL_THREE, TONE_CURVE_GLSL, TODAY_GRADE_GLSL, acesFit, flatNormal, installFinish, shadeIrradiance, skyMirror, toneCurve, todayGrade } from '../../src/render/finish';

describe('the tone curve', () => {
  it('lifts the toe: shade a few per cent of white keeps more of itself than under three.js ACES', () => {
    for (const x of [0.01, 0.05, 0.1]) expect(toneCurve(x)).toBeGreaterThan(acesFit(x) * 1.3);
    expect(toneCurve(0)).toBe(0);
  });
  it('keeps ACES from a quarter of white up (within 0.01)', () => {
    for (const x of [0.25, 0.5, 1, 2, 4, 8]) expect(Math.abs(toneCurve(x) - acesFit(x))).toBeLessThan(0.01);
  });
  it('rises steadily', () => {
    let last = 0;
    for (let x = 0.001; x < 30; x *= 1.2) {
      const y = toneCurve(x);
      expect(y).toBeGreaterThan(last);
      last = y;
    }
  });
});

describe('the rules', () => {
  it('a matt surface mirrors none of the sky, a glossy one all of it', () => {
    expect(skyMirror(0.3)).toBe(1);
    expect(skyMirror(0.9)).toBe(0);
    expect(skyMirror(0.7)).toBeGreaterThan(0);
    expect(skyMirror(0.7)).toBeLessThan(1);
  });
  it("shade keeps the sky's brightness and less of its colour", () => {
    const sky: [number, number, number] = [0.2, 0.4, 0.9];
    const y = 0.2126 * 0.2 + 0.7152 * 0.4 + 0.0722 * 0.9;
    const s = shadeIrradiance(sky);
    expect(0.2126 * s[0] + 0.7152 * s[1] + 0.0722 * s[2]).toBeCloseTo(y, 6);
    expect(s[2] - s[0]).toBeLessThan((sky[2] - sky[0]) * 0.5);
  });
  it('a face seen edge on looks at the eye instead of having no normal', () => {
    expect(flatNormal([1, 0, 0], [2, 0, 0])).toEqual([0, 0, 1]);
    expect(flatNormal([1, 0, 0], [0, 1, 0])).toEqual([0, 0, 1]);
    expect(flatNormal([0, 1, 0], [1, 0, 0])).toEqual([0, 0, -1]);
  });
});

describe("today's grade", () => {
  const sat = (c: readonly number[]) => (Math.max(...c) - Math.min(...c)) / Math.max(...c);
  it('gives a painted front a little more colour, and leaves grey grey', () => {
    const teal: [number, number, number] = [0.12, 0.3, 0.3];
    expect(sat(todayGrade(teal))).toBeGreaterThan(sat(teal) * 1.05);
    const grey = todayGrade([0.4, 0.4, 0.4]);
    expect(grey[0]).toBeCloseTo(grey[1], 6);
    expect(grey[1]).toBeCloseTo(grey[2], 6);
  });
  it('keeps black black and white white, and mid grey about where it was', () => {
    expect(todayGrade([0, 0, 0])).toEqual([0, 0, 0]);
    expect(todayGrade([1, 1, 1]).every((x) => Math.abs(x - 1) < 1e-9)).toBe(true);
    expect(Math.abs(todayGrade([0.214, 0.214, 0.214])[0] - 0.214)).toBeLessThan(0.01);
  });
});

describe("three.js's chunks", () => {
  it('are patched once, and three.js 0.186 still has what is patched', () => {
    const C = THREE.ShaderChunk as unknown as Record<string, string>;
    expect(C.normal_fragment_begin).toContain(FLAT_NORMAL_THREE);
    installFinish();
    const once = C.lights_fragment_end;
    installFinish();
    expect(C.lights_fragment_end).toBe(once);
    expect(C.tonemapping_pars_fragment).toContain(TONE_CURVE_GLSL.trim());
    expect(C.tonemapping_pars_fragment).toContain(TODAY_GRADE_GLSL.trim());
    expect(C.tonemapping_pars_fragment).toContain('return todayGrade( ACESFilmicToneMapping( color ) );');
    expect(C.roughnessmap_fragment).toContain('the wet line');
    expect(C.normal_fragment_begin).not.toContain(FLAT_NORMAL_THREE);
  });
});
