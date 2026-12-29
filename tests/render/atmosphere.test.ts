import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import {
  AtmosphereTables,
  SkyViewBuilder,
  elevationOfV,
  horizonAngle,
  mieExtinction,
  skyRadiance,
  sunTransmittance,
  vOfElevation,
} from '../../src/render/atmosphere';
import { PhysicalSky, skyIrradiance } from '../../src/render/physicalSky';

const D = Math.PI / 180;
const lum = (c: ArrayLike<number>) => 0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]!;
const clear = new AtmosphereTables(mieExtinction(40000));
const hazy = new AtmosphereTables(mieExtinction(7000));

function sky(t: AtmosphereTables, sunEl: number, el: number, az: number): Float64Array {
  const o = new Float64Array(3);
  skyRadiance(t, 0.02, sunEl * D, el * D, az * D, o);
  return o;
}
function sun(t: AtmosphereTables, el: number, km = 0.02): Float64Array {
  return sunTransmittance(t, km, el * D, new Float64Array(3));
}
function irradiance(t: AtmosphereTables, sunEl: number): Float64Array {
  const b = new SkyViewBuilder();
  b.begin(t, 0.01, sunEl * D);
  b.step(Infinity);
  return skyIrradiance(b.data, horizonAngle(0.01), new Float64Array(3));
}

describe('the physically based sky (graphics tranche 3)', () => {
  it('is blue overhead on a clear day, paler and brighter towards the horizon', () => {
    const zenith = sky(clear, 38, 89, 90);
    const horizon = sky(clear, 38, 3, 90);
    expect(zenith[2]).toBeGreaterThan(zenith[1]!);
    expect(zenith[1]).toBeGreaterThan(zenith[0]!);
    expect(lum(horizon)).toBeGreaterThan(lum(zenith));
    expect(horizon[2]! / horizon[0]!).toBeLessThan(zenith[2]! / zenith[0]!);
  });

  it('reddens a low sun and the sky beneath it, more than the sky opposite', () => {
    const high = sun(clear, 60);
    const low = sun(clear, 5);
    expect(low[0]! / low[2]!).toBeGreaterThan(4 * (high[0]! / high[2]!));
    expect(lum(low)).toBeLessThan(0.2 * lum(high));
    const toward = sky(clear, 5, 2, 0);
    const away = sky(clear, 5, 2, 180);
    expect(toward[0]).toBeGreaterThan(toward[2]!);
    expect(toward[0]! / toward[2]!).toBeGreaterThan(2 * (away[0]! / away[2]!));
    expect(lum(toward)).toBeGreaterThan(lum(away));
  });

  it('still glows after sunset, fading over the next ten degrees, and lights the clouds a little longer', () => {
    const noon = lum(irradiance(clear, 38));
    expect(lum(sun(clear, -0.5))).toBe(0);
    expect(lum(irradiance(clear, -2))).toBeGreaterThan(0.01 * noon);
    expect(lum(irradiance(clear, -9))).toBeLessThan(0.001 * noon);
    // The cloud layer (1.5 km) still sees the sun as it sets at the sea.
    expect(lum(sun(clear, 0, 1.5))).toBeGreaterThan(0);
    // The sky's light on open ground at noon: a fifth to a third of the sun's (a clear day's diffuse share).
    const direct = lum(sun(clear, 38)) * Math.sin(38 * D);
    expect(noon / direct).toBeGreaterThan(0.15);
    expect(noon / direct).toBeLessThan(0.35);
  });

  it('dims the sun and whitens the sky in haze', () => {
    const c = lum(sun(clear, 38));
    const h = lum(sun(hazy, 38));
    expect(h).toBeLessThan(0.85 * c);
    expect(h).toBeGreaterThan(0.55 * c);
    const zc = sky(clear, 38, 60, 120);
    const zh = sky(hazy, 38, 60, 120);
    expect(zh[2]! / zh[0]!).toBeLessThan(zc[2]! / zc[0]!);
    expect(lum(irradiance(hazy, 38))).toBeGreaterThan(lum(irradiance(clear, 38)));
  });

  it('makes the same tables a few rows at a time as at once', () => {
    const step = new AtmosphereTables(mieExtinction(12000), true);
    let frames = 0;
    while (!step.step(7)) frames++;
    expect(frames).toBeGreaterThan(5);
    const once = new AtmosphereTables(mieExtinction(12000));
    expect(Array.from(step.transmittance)).toEqual(Array.from(once.transmittance));
    expect(Array.from(step.multiple)).toEqual(Array.from(once.multiple));
  });

  it("maps the sky-view table's rows to elevations and back, the horizon in the middle", () => {
    const hz = horizonAngle(0.01);
    expect(vOfElevation(hz, hz)).toBeCloseTo(0.5, 9);
    for (const v of [0.02, 0.2, 0.45, 0.55, 0.8, 0.98]) expect(vOfElevation(elevationOfV(v, hz), hz)).toBeCloseTo(v, 9);
    expect(elevationOfV(1, hz)).toBeCloseTo(Math.PI / 2, 9);
  });

  it('redraws the sky over a few frames once the sun has moved, not for a small step', () => {
    const s = new PhysicalSky(6.5);
    const dir = (el: number) => new THREE.Vector3(0, Math.sin(el * D), -Math.cos(el * D));
    s.set({ sunDir: dir(20), visibilityM: 40000, cameraHeightM: 10 }, true);
    const v0 = s.version;
    s.set({ sunDir: dir(20.1), visibilityM: 40000, cameraHeightM: 10 });
    expect(s.update()).toBe(false);
    expect(s.version).toBe(v0);
    s.set({ sunDir: dir(19), visibilityM: 40000, cameraHeightM: 10 });
    let frames = 0;
    while (!s.update(4)) frames++;
    expect(frames).toBeGreaterThan(5);
    expect(s.version).toBe(v0 + 1);
    // A new haze: new tables first, then the sky from them.
    s.set({ sunDir: dir(19), visibilityM: 5000, cameraHeightM: 10 });
    frames = 0;
    while (!s.update(4)) frames++;
    expect(frames).toBeGreaterThan(20);
    expect(lum(s.irradiance)).toBeGreaterThan(0);
    s.dispose();
  });

  it('is drawn after the opaque scene, so only the pixels left empty pay for it', () => {
    // three.js draws opaque objects by render order, then nearest first; the sky box is centred on the camera, so
    // at the default order it would come first and every pixel would be shaded twice.
    const s = new PhysicalSky(6.5);
    const opaque = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial());
    opaque.renderOrder = 10;
    expect(s.mesh.renderOrder).toBeGreaterThan(opaque.renderOrder);
    expect((s.mesh.material as THREE.ShaderMaterial).transparent).toBe(false);
    expect((s.mesh.material as THREE.ShaderMaterial).depthTest).toBe(true);
    s.dispose();
  });
});
