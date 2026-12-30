import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { OcclusionCuller, type HeightGrid } from '../../src/render/occlusion';

/**
 * Flat ground at 0 m ODN, 4 km by 4 km on an 8 m grid, with a ridge 60 m high and 100 m wide running east–west at
 * n = 1500–1600 m; the eye is to the south, out on the water.
 */
function ground(): HeightGrid {
  const cell = 8;
  const nx = 500;
  const ny = 500;
  const values = new Float32Array(nx * ny);
  for (let j = 0; j < ny; j++) {
    const n = (j + 0.5) * cell;
    for (let i = 0; i < nx; i++) values[j * nx + i] = n > 1500 && n < 1600 ? 60 : 0;
  }
  return { e0: 0, n0: 0, cell, nx, ny, values };
}

/** A box `h` m tall standing at (e, n) on the ground. */
function house(e: number, n: number, h: number): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(20, h, 20).translate(0, h / 2, 0), new THREE.MeshBasicMaterial());
  m.position.set(e, 0, -n);
  return m;
}

const shown = (o: THREE.Object3D, camera: THREE.Camera) => o.layers.test(camera.layers);

describe('occlusion by the hills (graphics tranche 4)', () => {
  it('hides what is behind a ridge from a low eye, and shows it from a high one or if it rises above the ridge line', () => {
    const occ = new OcclusionCuller([ground()]);
    const root = new THREE.Group();
    const behind = house(2000, 2000, 10); // 400 m beyond the ridge, low
    const tower = house(2050, 1700, 120); // just beyond it, taller than the ridge
    const before = house(2000, 1200, 10); // in front of the ridge
    const aside = house(2000, 400, 10); // on the eye's side, near
    root.add(behind, tower, before, aside);
    occ.register(root, () => true);
    expect(occ.counts.groups).toBe(4);
    const cam = new THREE.PerspectiveCamera();
    // A boat's camera, 5 m up, 1.2 km south of the ridge.
    occ.update(new THREE.Vector3(2000, 5, -300), 0);
    expect(shown(behind, cam)).toBe(false);
    expect(shown(tower, cam)).toBe(true);
    expect(shown(before, cam)).toBe(true);
    expect(shown(aside, cam)).toBe(true);
    expect(occ.counts.hidden).toBe(1);
    // The horizon behind the ridge: what must be reached there to be seen, the line over the ridge (about 85 m) less
    // the margin kept for the parts of a cell away from its centre (5 m and 1% of the distance).
    expect(occ.needAt(2000, 2000)!).toBeGreaterThan(50);
    expect(occ.needAt(2000, 2000)!).toBeLessThan(85);
    // A drone's camera 300 m up sees over it.
    occ.update(new THREE.Vector3(2000, 300, -300), 0);
    expect(shown(behind, cam)).toBe(true);
    expect(occ.counts.hidden).toBe(0);
  });

  it('shows everything after a cut to somewhere else until the next sweep, and when switched off', () => {
    const occ = new OcclusionCuller([ground()]);
    const root = new THREE.Group();
    const behind = house(2000, 2000, 10);
    root.add(behind);
    occ.register(root, () => true);
    const cam = new THREE.PerspectiveCamera();
    occ.update(new THREE.Vector3(2000, 5, -300), 0);
    expect(shown(behind, cam)).toBe(false);
    // A short move: still hidden (no new sweep needed).
    occ.update(new THREE.Vector3(2010, 5, -300), 0);
    expect(shown(behind, cam)).toBe(false);
    // Cut to just south of the house, beyond the ridge: a new sweep, and it shows (it is near).
    occ.update(new THREE.Vector3(2000, 5, -1900), 0);
    expect(shown(behind, cam)).toBe(true);
    occ.update(new THREE.Vector3(2000, 5, -300), 0);
    expect(shown(behind, cam)).toBe(false);
    occ.enabled = false;
    occ.update(new THREE.Vector3(2000, 5, -300), 0);
    expect(shown(behind, cam)).toBe(true);
  });

  it('looks up moving things where they are now, every few frames, and forgets those that are gone', () => {
    const occ = new OcclusionCuller([ground()]);
    const root = new THREE.Group();
    root.add(house(2000, 1200, 10)); // something static, so a sweep has cells to trace
    occ.register(root, () => true);
    const boat = new THREE.Group();
    const hull = new THREE.Mesh(new THREE.BoxGeometry(4, 3, 10), new THREE.MeshBasicMaterial());
    boat.add(hull);
    boat.position.set(2000, 1, -2200); // beyond the ridge
    boat.updateMatrixWorld(true);
    const fleet = [boat];
    occ.track(() => fleet);
    const cam = new THREE.PerspectiveCamera();
    const eye = new THREE.Vector3(2000, 5, -300);
    occ.update(eye, 0);
    expect(shown(hull, cam)).toBe(false);
    // She sails round in front of the ridge: shown at the next look (every 8 frames).
    boat.position.set(2000, 1, -1000);
    boat.updateMatrixWorld(true);
    for (let k = 0; k < 8; k++) occ.update(eye, 0);
    expect(shown(hull, cam)).toBe(true);
    // Back behind it, then gone from the list: shown again (nothing hidden that is not being looked after).
    boat.position.set(2000, 1, -2200);
    boat.updateMatrixWorld(true);
    for (let k = 0; k < 8; k++) occ.update(eye, 0);
    expect(shown(hull, cam)).toBe(false);
    fleet.length = 0;
    for (let k = 0; k < 8; k++) occ.update(eye, 0);
    expect(shown(hull, cam)).toBe(true);
  });

  it('a high tide lifts the eye with the water: heights are kept in m ODN', () => {
    const occ = new OcclusionCuller([ground()]);
    const root = new THREE.Group();
    // 1.4 km beyond the ridge, 50 m tall: hidden from 5 m above a low tide (the line over the ridge is at about
    // 120 m there).
    const h = house(2000, 3000, 50);
    root.add(h);
    occ.register(root, () => true);
    const cam = new THREE.PerspectiveCamera();
    occ.update(new THREE.Vector3(2000, 5, -300), 0);
    const atLow = shown(h, cam);
    // The same camera height above a 60 m higher water level looks down over the ridge (an exaggerated tide, to make
    // the point): the line over it falls to about 45 m there.
    occ.update(new THREE.Vector3(2000, 5, -300), 60);
    expect(shown(h, cam)).toBe(true);
    expect(atLow).toBe(false);
  });
});
