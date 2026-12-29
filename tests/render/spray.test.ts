import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { BowSpray, Spindrift, bowImpact, spindriftAmount } from '../../src/render/boatWater';
import { TrafficView, planingTrim } from '../../src/render/traffic';

const DEG = Math.PI / 180;

describe('spray (29 Dec 2026, tranche 2: water spray, splash, planing, airborne spray)', () => {
  it('spindrift from force 6, full in a gale; none below', () => {
    expect(spindriftAmount(10)).toBe(0);
    expect(spindriftAmount(10.8)).toBe(0);
    expect(spindriftAmount(13.9)).toBeGreaterThan(0.3);
    expect(spindriftAmount(17.2)).toBe(1);
  });

  it('spindrift leaves the crests near where you look, blown downwind', () => {
    const cam = new THREE.PerspectiveCamera();
    cam.position.set(0, 4, 0);
    cam.lookAt(0, 0, -50);
    cam.updateMatrixWorld();
    const crests = { heightAt: () => 1.2, seaAt: () => ({ hs: 2.5, wavelength: 45 }) };
    const gale = new Spindrift();
    for (let i = 0; i < 10; i++) gale.update(cam, crests, 15, 0, 0.1);
    expect(gale.points.visible).toBe(true);
    const fresh = new Spindrift();
    for (let i = 0; i < 10; i++) fresh.update(cam, crests, 9, 0, 0.1);
    expect(fresh.points.visible).toBe(false);
    // Only off crests: in the troughs, none.
    const troughs = new Spindrift();
    for (let i = 0; i < 10; i++) troughs.update(cam, { ...crests, heightAt: () => -1 }, 15, 0, 0.1);
    expect(troughs.points.visible).toBe(false);
    // The river's chop is too short to break in white horses: none there either.
    const chop = new Spindrift();
    for (let i = 0; i < 10; i++) chop.update(cam, { heightAt: () => 0.3, seaAt: () => ({ hs: 0.4, wavelength: 4 }) }, 15, 0, 0.1);
    expect(chop.points.visible).toBe(false);
  });

  it('the bow splash is bigger the harder she strikes', () => {
    expect(bowImpact(3, -0.3)).toBeCloseTo(0.12 * 1.4, 9);
    expect(bowImpact(3, -1.5)).toBeGreaterThan(bowImpact(3, -0.8));
    expect(bowImpact(5, -1)).toBeGreaterThan(bowImpact(3, -1));
    const s = new BowSpray();
    const boat = new THREE.Object3D();
    s.update(boat, 3.5, -1.5, 0, 0, 0.1);
    expect(s.points.visible).toBe(true);
  });

  it('a RIB runs bow up over the hump and planes at a few degrees; ferries and yachts do not', () => {
    const at = (kind: Parameters<typeof planingTrim>[0], v: number, l: number) => planingTrim(kind, v, l);
    const l = 6.5;
    const hull = Math.sqrt(9.80665 * l);
    const hump = at('rib', 0.5 * hull, l);
    const plane = at('rib', 10, l);
    expect(hump.trim / DEG).toBeCloseTo(5.5, 1);
    expect(plane.planing).toBeGreaterThan(0.95);
    expect(plane.trim / DEG).toBeGreaterThan(3);
    expect(plane.trim / DEG).toBeLessThan(4);
    expect(plane.lift).toBeGreaterThan(0.15);
    expect(at('rib', 1, l).trim / DEG).toBeLessThan(0.5);
    // A motor cruiser at her sea speed is semi-planing.
    const mc = at('motor-cruiser', 7.5, 10.5);
    expect(mc.planing).toBeGreaterThan(0.3);
    expect(mc.trim / DEG).toBeGreaterThan(2);
    for (const k of ['passenger-ferry', 'yacht', 'tug-float', 'launch'] as const) expect(at(k, 5, 15).trim).toBe(0);
  });

  it('a planing RIB is drawn bow up and throws her spray', () => {
    const view = new TrafficView();
    const cam = new THREE.PerspectiveCamera();
    const rib = { id: 'r', name: 'rib', label: 'RIB', unit: 0, kind: 'rib', length: 6.5, beam: 2.5, ram: false, n: 50, e: 0, heading: 0, sog: 10, moving: true, phase: 'underway', ramp: 1, parts: [] };
    view.update([rib] as never, 0, cam, false, { fromDir: 0, speed: 5 });
    view.update([{ ...rib, n: 51 }] as never, 0.1, cam, false, { fromDir: 0, speed: 5 });
    const spray = view.group.getObjectByName('traffic-spray')!;
    expect(spray.visible).toBe(true);
    const root = view.group.children.find((c) => c.name !== 'traffic-spray' && c.position.z === -51);
    expect(root).toBeDefined();
    expect(root!.rotation.x).toBeGreaterThan(3 * DEG);
  });
});
