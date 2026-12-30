/**
 * Graphics tranche 6: the nearest moored and berthed boats ride the water (the drawn sea, and the wakes the physics
 * feels), a fixed number per preset; the rest lie still as before.
 */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { BerthedFleet } from '../../src/render/berthed';
import { addSlopeRide } from '../../src/render/frames';
import { mooringRideBudget } from '../../src/render/dart';

const camera = () => {
  const c = new THREE.PerspectiveCamera();
  c.position.set(0, 5, 0);
  return c;
};

/** Five yachts in a row going north from the camera, 20 m apart. */
function fleet(budget: number): BerthedFleet {
  const f = new BerthedFleet(10);
  f.rideBudget = budget;
  for (let i = 0; i < 5; i++) f.set(i, { n: 20 + i * 20, e: 0, heading: 0, length: 10, kind: 'yacht', seed: 0, visible: true });
  f.update(camera());
  return f;
}

/** Where each drawn instance of the yacht variant 0's first mesh is, and how far it is tilted from upright. */
function poses(f: BerthedFleet): { n: number; y: number; tilt: number }[] {
  const im = f.group.children.find((c) => c.name === 'berthed-yacht#0') as THREE.InstancedMesh;
  const out: { n: number; y: number; tilt: number }[] = [];
  const m = new THREE.Matrix4();
  const p = new THREE.Vector3();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();
  for (let i = 0; i < im.count; i++) {
    im.getMatrixAt(i, m);
    m.decompose(p, q, s);
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(q);
    out.push({ n: -p.z, y: p.y, tilt: Math.acos(Math.min(1, up.y)) });
  }
  return out.sort((a, b) => a.n - b.n);
}

describe('graphics tranche 6: moored boats ride the water', () => {
  it('with no allowance (Low), nothing rides and the boats lie level, as before', () => {
    const f = fleet(0);
    let called = 0;
    f.rock(1, () => called++);
    expect(called).toBe(0);
    expect(f.riding).toBe(0);
    for (const p of poses(f)) {
      expect(p.y).toBe(0);
      expect(p.tilt).toBeLessThan(1e-6);
    }
  });

  it('the nearest ones ride, up to the allowance; the rest lie level', () => {
    const f = fleet(2);
    expect(f.riding).toBe(2);
    f.rock(0, (_s, out) => {
      out.heave = 0.3;
      out.pitch = 0.05;
      out.roll = 0.08;
    });
    const p = poses(f);
    expect(p.map((x) => x.n)).toEqual([20, 40, 60, 80, 100]);
    for (const x of p.slice(0, 2)) {
      expect(x.y).toBeCloseTo(0.3, 6);
      expect(x.tilt).toBeGreaterThan(0.05);
    }
    for (const x of p.slice(2)) {
      expect(x.y).toBe(0);
      expect(x.tilt).toBeLessThan(1e-6);
    }
  });

  it('eases into the motion as a hull does, not in one frame', () => {
    const f = fleet(1);
    const lift = (_s: unknown, out: { heave: number; pitch: number; roll: number }) => {
      out.heave = 0.2;
      out.pitch = 0.1;
      out.roll = 0;
    };
    f.rock(0, () => undefined);
    f.rock(0.02, lift);
    const early = poses(f)[0]!.tilt;
    for (let t = 0.04; t < 2; t += 0.02) f.rock(t, lift);
    const late = poses(f)[0]!.tilt;
    expect(early).toBeGreaterThan(0);
    expect(early).toBeLessThan(late * 0.5);
    expect(late).toBeCloseTo(0.1, 2);
  });

  it("a wake's slope pitches her bow up when it rises ahead and rolls her away from the side it rises on", () => {
    // Heading north; the water rising to the north (ahead): bow up.
    const ahead = addSlopeRide({ heave: 0, pitch: 0, roll: 0 }, { eta: 0.1, slopeN: 0.05, slopeE: 0 }, 0);
    expect(ahead.heave).toBeCloseTo(0.1, 9);
    expect(ahead.pitch).toBeCloseTo(Math.atan(0.05), 9);
    expect(ahead.roll).toBeCloseTo(0, 9);
    // Heading north; rising to the east (to starboard): she rolls to port (negative roll).
    const side = addSlopeRide({ heave: 0, pitch: 0, roll: 0 }, { eta: 0, slopeN: 0, slopeE: 0.05 }, 0);
    expect(side.pitch).toBeCloseTo(0, 9);
    expect(side.roll).toBeLessThan(0);
    // Heading east, the same eastward rise is ahead of her.
    const east = addSlopeRide({ heave: 0, pitch: 0, roll: 0 }, { eta: 0, slopeN: 0, slopeE: 0.05 }, Math.PI / 2);
    expect(east.pitch).toBeCloseTo(Math.atan(0.05), 9);
    expect(east.roll).toBeCloseTo(0, 9);
  });
});

describe('the allowance per preset', () => {
  it('none on Low, 24 on Medium and High, 48 on Ultra and Cinematic (detail scales 0.6, 1, 1.5)', () => {
    expect(mooringRideBudget(0.6)).toBe(0);
    expect(mooringRideBudget(1)).toBe(24);
    expect(mooringRideBudget(1.5)).toBe(48);
  });
});
