import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { DETAIL_RULES, DetailCuller, detailScale, tileInstances, tileTriangles } from '../../src/render/detail';
import { cascadeDue, CASCADE_EVERY } from '../../src/render/sunlight';
import { PRESETS } from '../../src/render/graphics';

/** A row of `n` instances 50 m apart along x, each coloured and with a per-instance attribute holding its index. */
function row(n: number): THREE.InstancedMesh {
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const tag = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) tag.set([i, i * 10], i * 2);
  geo.setAttribute('iTag', new THREE.InstancedBufferAttribute(tag, 2));
  const mesh = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial(), n);
  for (let i = 0; i < n; i++) {
    mesh.setMatrixAt(i, new THREE.Matrix4().makeTranslation(i * 50, 0, 0));
    mesh.setColorAt(i, new THREE.Color(i / n, 0, 0));
  }
  mesh.name = 'sleepers';
  mesh.castShadow = true;
  mesh.frustumCulled = false;
  return mesh;
}

describe('scenery detail by distance (graphics tranche 4)', () => {
  it('tiles an instanced mesh without losing or moving an instance, its colour or its per-instance attributes', () => {
    const mesh = row(40);
    const tiles = tileInstances(mesh, 200);
    expect(tiles.length).toBe(10);
    const seen = new Set<number>();
    const m = new THREE.Matrix4();
    const p = new THREE.Vector3();
    const c = new THREE.Color();
    for (const t of tiles) {
      expect(t.name).toBe('sleepers');
      expect(t.castShadow).toBe(true);
      // Tiles have bounds of their own, so the view and each shadow cascade can skip them.
      expect(t.frustumCulled).toBe(true);
      expect(t.boundingSphere!.radius).toBeLessThan(150);
      const tag = t.geometry.getAttribute('iTag') as THREE.InstancedBufferAttribute;
      expect(tag.count).toBe(t.count);
      // The shape itself is shared, not copied.
      expect(t.geometry.getAttribute('position')).toBe(mesh.geometry.getAttribute('position'));
      for (let k = 0; k < t.count; k++) {
        t.getMatrixAt(k, m);
        p.setFromMatrixPosition(m);
        const i = Math.round(p.x / 50);
        expect(tag.getX(k)).toBe(i);
        expect(tag.getY(k)).toBe(i * 10);
        t.getColorAt(k, c);
        expect(c.r).toBeCloseTo(i / 40, 5);
        seen.add(i);
      }
    }
    expect(seen.size).toBe(40);
  });

  it('tiles a merged mesh by triangle without losing one', () => {
    const parts = [0, 300, 600, 900].map((x) => new THREE.BoxGeometry(2, 2, 2).translate(x + 10, 0, 10));
    const merged = new THREE.BufferGeometry();
    const pos: number[] = [];
    for (const g of parts) {
      const n = g.toNonIndexed().getAttribute('position');
      for (let i = 0; i < n.count; i++) pos.push(n.getX(i), n.getY(i), n.getZ(i));
    }
    merged.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    const mesh = new THREE.Mesh(merged, new THREE.MeshBasicMaterial());
    mesh.name = 'landmark-details';
    const tiles = tileTriangles(mesh, 250);
    expect(tiles.length).toBe(4);
    expect(tiles.reduce((a, t) => a + t.geometry.getAttribute('position').count, 0)).toBe(pos.length / 3);
    for (const t of tiles) expect(t.geometry.boundingSphere!.radius).toBeLessThan(3);
  });

  it('draws each tile within its distance and lets it cast shadows within a shorter one', () => {
    const root = new THREE.Group();
    root.add(row(40));
    const culler = new DetailCuller();
    culler.tile(root);
    // 40 sleepers 50 m apart (0–1950 m) in the rule's 150 m tiles.
    const n = Math.floor(1950 / DETAIL_RULES.sleepers!.tile) + 1;
    expect(culler.size).toBe(n);
    expect(root.children.length).toBe(n);
    root.updateMatrixWorld(true);
    // The camera at the row's west end: sleepers draw within 450 m and cast shadows within 150 m.
    culler.update(new THREE.Vector3(0, 10, 0));
    const tiles = root.children as THREE.InstancedMesh[];
    const near = (t: THREE.InstancedMesh) => t.boundingSphere!.center.x - t.boundingSphere!.radius;
    for (const t of tiles) {
      expect(t.visible).toBe(near(t) < DETAIL_RULES.sleepers!.within);
      if (near(t) > DETAIL_RULES.sleepers!.shadows + 20) expect(t.castShadow).toBe(false);
    }
    expect(tiles.filter((t) => t.visible).length).toBeLessThan(n);
    expect(tiles.some((t) => t.castShadow)).toBe(true);
    // Twice the distances: more drawn.
    const before = tiles.filter((t) => t.visible).length;
    culler.update(new THREE.Vector3(0, 10, 0), 2);
    expect(tiles.filter((t) => t.visible).length).toBeGreaterThan(before);
    // Small detail is left out of the water's reflection; the landmarks' details (always drawn) are not.
    expect(culler.small().length).toBe(n);
  });

  it('draws less far on Low and more on Ultra and Cinematic', () => {
    expect(detailScale(PRESETS.performance)).toBeLessThan(1);
    expect(detailScale(PRESETS.balanced)).toBe(1);
    expect(detailScale(PRESETS.ultra)).toBeGreaterThan(1);
    expect(detailScale(PRESETS.cinematic)).toBeGreaterThan(1);
  });

  it('redraws the near shadow cascade every frame and the far ones on alternate frames, at once when the camera jumps', () => {
    expect(CASCADE_EVERY[0]).toBe(1);
    const due = (i: number) => Array.from({ length: 6 }, (_, f) => cascadeDue(i, f, 0, 1));
    expect(due(0).every(Boolean)).toBe(true);
    expect(due(1).filter(Boolean).length).toBe(3);
    expect(due(2).filter(Boolean).length).toBe(3);
    // The two far cascades take turns, so each frame redraws at most two maps.
    for (let f = 0; f < 6; f++) expect(cascadeDue(1, f, 0, 1) && cascadeDue(2, f, 0, 1)).toBe(false);
    // A cut to another camera, or a fast turn, redraws all three.
    expect(cascadeDue(2, 0, 50, 1)).toBe(true);
    expect(cascadeDue(2, 0, 0, Math.cos(0.2))).toBe(true);
  });
});
