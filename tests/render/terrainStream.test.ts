import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { BUILD_AHEAD_M, centreLod, DROP_BEYOND_M, TerrainStreamer } from '../../src/render/terrainStream';

/** A chunk 500 m square at (e, -z) = (x0, z0), in world coordinates: a fine and a coarse grid. */
function chunk(x0: number, z0: number): { lod: THREE.LOD; fine: () => THREE.BufferGeometry } {
  const grid = (seg: number) => new THREE.PlaneGeometry(500, 500, seg, seg).rotateX(-Math.PI / 2).translate(x0 + 250, 0, z0 + 250);
  const coarse = grid(4);
  const material = new THREE.MeshBasicMaterial();
  const lod = new THREE.LOD();
  lod.addLevel(new THREE.Mesh(coarse, material), 0);
  lod.addLevel(new THREE.Mesh(coarse, material), 1400);
  return { lod, fine: () => grid(64) };
}

describe('terrain streaming (graphics tranche 4)', () => {
  it('puts each chunk at its own centre, so the level shown follows the distance to that chunk', () => {
    const { lod } = chunk(3000, 0);
    const worldBefore = (lod.levels[1]!.object as THREE.Mesh).geometry.getAttribute('position').getX(0);
    centreLod(lod);
    expect(lod.position.x).toBeCloseTo(3250, 6);
    expect(lod.position.z).toBeCloseTo(250, 6);
    // The geometry moved by the same amount, once (both levels share it): the ground stays where it was.
    lod.updateMatrixWorld(true);
    const p = new THREE.Vector3().fromBufferAttribute((lod.levels[1]!.object as THREE.Mesh).geometry.getAttribute('position') as THREE.BufferAttribute, 0);
    expect(p.applyMatrix4(lod.matrixWorld).x).toBeCloseTo(worldBefore, 4);
    // A camera at the origin is 3.25 km from this chunk: its coarse level, though it is near the map's origin.
    const cam = new THREE.PerspectiveCamera();
    cam.position.set(0, 10, 0);
    cam.updateMatrixWorld();
    lod.update(cam);
    expect(lod.getCurrentLevel()).toBe(1);
    cam.position.set(3200, 10, 300);
    cam.updateMatrixWorld();
    lod.update(cam);
    expect(lod.getCurrentLevel()).toBe(0);
  });

  it('builds fine grids near the camera, nearest first and a few at a time, and frees them far off', () => {
    const s = new TerrainStreamer();
    const lods: THREE.LOD[] = [];
    let builds = 0;
    for (let k = 0; k < 12; k++) {
      const { lod, fine } = chunk(k * 500, 0);
      centreLod(lod);
      const o = lod.position.clone();
      s.add(lod, () => (builds++, fine().translate(-o.x, 0, -o.z)));
      lods.push(lod);
    }
    const tris = (l: THREE.LOD) => ((l.levels[0]!.object as THREE.Mesh).geometry.index!.count / 3);
    // Until built, the fine level shows the coarse grid: no hole.
    expect(tris(lods[0]!)).toBe(32);
    // First update (a jump from nowhere): all within 1400 + BUILD_AHEAD_M at once.
    const cam = new THREE.Vector3(0, 10, 250);
    s.update(cam, 2, true);
    const within = lods.filter((l) => l.position.distanceTo(cam) < 1400 + BUILD_AHEAD_M).length;
    expect(s.counts.built).toBe(within);
    expect(tris(lods[0]!)).toBe(64 * 64 * 2);
    // Sailing east 200 m: at most two more built per update.
    cam.x += 200;
    s.update(cam, 2, true);
    expect(s.counts.built - within).toBeLessThanOrEqual(2);
    // Far off: those beyond the drop distance are freed back to the coarse grid.
    const freed = (lods[0]!.levels[0]!.object as THREE.Mesh).geometry;
    let disposed = false;
    freed.addEventListener('dispose', () => (disposed = true));
    cam.x += 300;
    for (let k = 0; k < 20; k++) {
      cam.x += 150;
      s.update(cam, 2, true);
    }
    expect(lods[0]!.position.distanceTo(cam)).toBeGreaterThan(1400 + DROP_BEYOND_M);
    expect(disposed).toBe(true);
    expect(tris(lods[0]!)).toBe(32);
    expect(builds).toBeGreaterThan(within);
    // Only those near the camera hold a fine grid.
    for (const l of lods) if (l.position.distanceTo(cam) > 1400 + DROP_BEYOND_M) expect(tris(l)).toBe(32);
  });
});
