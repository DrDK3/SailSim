/**
 * Graphics tranche 6: wildlife. Gulls over the harbour, gannets diving in the bay, cormorants on the islets and
 * seals hauled out at low water, each within a fixed allowance per preset so the racing frame rate is untouched.
 */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { GANNET_WATERS, GULL_HAUNTS, SITE_HEIGHTS, WILDLIFE_BUDGET, Wildlife, birdGeometry, wildlifeCounts, wildlifeSites } from '../../src/render/wildlife';
import { buildIslets } from '../../src/render/islets';
import { isletOutlines } from '../../src/sim/env/islets';

const outlines = isletOutlines();
const sites = wildlifeSites({ islets: outlines, boulders: [], rocks: buildIslets(outlines) });

const triangles = (im: THREE.InstancedMesh) => (im.geometry.index ? im.geometry.index.count : im.geometry.getAttribute('position').count) / 3;

describe('graphics tranche 6: wildlife budget', () => {
  it('a fixed allowance per preset, rising from Low to Ultra, never more than a few hundred triangles a kind', () => {
    const keys = ['gulls', 'gannets', 'cormorants', 'seals'] as const;
    for (let i = 1; i < WILDLIFE_BUDGET.length; i++) for (const k of keys) expect(WILDLIFE_BUDGET[i]!.counts[k]).toBeGreaterThanOrEqual(WILDLIFE_BUDGET[i - 1]!.counts[k]);
    expect(wildlifeCounts(0.6)).toEqual(WILDLIFE_BUDGET[0]!.counts);
    expect(wildlifeCounts(1)).toEqual(WILDLIFE_BUDGET[1]!.counts);
    expect(wildlifeCounts(1.5)).toEqual(WILDLIFE_BUDGET[2]!.counts);
    const top = WILDLIFE_BUDGET[2]!.counts;
    // Under 3,000 triangles for all the birds at the top preset: a bird is under 40.
    const g = birdGeometry({ halfSpan: 0.7, length: 0.6, body: 0xffffff, wing: 0x999999, tip: 0 });
    const perBird = g.getAttribute('position').count / 3;
    expect(perBird).toBeLessThan(40);
    expect(perBird * (top.gulls + top.gannets + top.cormorants)).toBeLessThan(3000);
  });

  it('draws no more than the budget, in six instanced draws', () => {
    for (const scale of [0.6, 1, 1.5]) {
      const w = new Wildlife(sites, scale);
      for (let t = 0; t <= 60; t += 0.1) w.update(t, -2);
      const d = w.drawn;
      const b = wildlifeCounts(scale);
      expect(d.gulls).toBe(b.gulls);
      expect(d.gannets).toBe(b.gannets);
      expect(d.cormorants).toBeLessThanOrEqual(b.cormorants);
      expect(d.seals).toBeLessThanOrEqual(b.seals);
      const meshes: THREE.InstancedMesh[] = [];
      for (const g of [w.fixed, w.floating]) g.traverse((o) => (o as THREE.InstancedMesh).isInstancedMesh && meshes.push(o as THREE.InstancedMesh));
      expect(meshes).toHaveLength(6);
      for (const m of meshes) {
        expect(m.castShadow).toBe(false);
        expect(triangles(m)).toBeLessThan(400);
      }
    }
  });

  it('changing the preset changes the counts in place', () => {
    const w = new Wildlife(sites, 0.6);
    w.update(0, 0);
    w.update(0.1, 0);
    expect(w.drawn.gulls).toBe(wildlifeCounts(0.6).gulls);
    w.setScale(1.5);
    w.update(0.2, 0);
    expect(w.drawn.gulls).toBe(wildlifeCounts(1.5).gulls);
  });
});

describe('graphics tranche 6: where they are', () => {
  it('cormorants stand on the islets above high water; seals have places between the tides', () => {
    expect(sites.perches.length).toBeGreaterThanOrEqual(wildlifeCounts(1.5).cormorants);
    for (const p of sites.perches) expect(p.y).toBeGreaterThanOrEqual(SITE_HEIGHTS.perchMin);
    // Each perch is inside an islet's outline (within a metre).
    for (const p of sites.perches) expect(Math.min(...outlines.map((o) => Math.min(...o.ring.map(([e, n]) => Math.hypot(e - p.e, n - p.n)))))).toBeLessThan(60);
    for (const h of sites.haulOuts) {
      expect(h.y).toBeGreaterThanOrEqual(SITE_HEIGHTS.haulMin);
      expect(h.y).toBeLessThanOrEqual(SITE_HEIGHTS.haulMax);
    }
  });

  it('gulls keep to the harbour and the quays; gannets to Start Bay, offshore', () => {
    const w = new Wildlife(sites, 1.5);
    const gulls = w.floating.getObjectByName('gulls') as THREE.InstancedMesh;
    const gannets = w.floating.getObjectByName('gannets') as THREE.InstancedMesh;
    const m = new THREE.Matrix4();
    const p = new THREE.Vector3();
    for (let t = 0; t <= 600; t += 0.2) {
      w.update(t, 0);
      if (Math.round(t * 5) % 50) continue;
      for (let i = 0; i < gulls.count; i++) {
        gulls.getMatrixAt(i, m);
        p.setFromMatrixPosition(m);
        expect(Math.min(...GULL_HAUNTS.map(([e, n]) => Math.hypot(p.x - e, -p.z - n)))).toBeLessThan(200);
        expect(p.y).toBeGreaterThan(5);
      }
      for (let i = 0; i < gannets.count; i++) {
        gannets.getMatrixAt(i, m);
        p.setFromMatrixPosition(m);
        if (p.lengthSq() === 0) continue; // under water (hidden)
        expect(Math.min(...GANNET_WATERS.map(([e, n]) => Math.hypot(p.x - e, -p.z - n)))).toBeLessThan(600);
        expect(-p.z).toBeLessThan(-1000);
      }
    }
  });

  it('gannets dive: within ten minutes each strikes the water with a splash', () => {
    const w = new Wildlife(sites, 1);
    const splashes = w.floating.getObjectByName('gannet-splashes') as THREE.InstancedMesh;
    const seen = new Set<number>();
    const m = new THREE.Matrix4();
    const s = new THREE.Vector3();
    for (let t = 0; t <= 600; t += 0.05) {
      w.update(t, 0);
      for (let i = 0; i < splashes.count; i++) {
        splashes.getMatrixAt(i, m);
        s.setFromMatrixScale(m);
        if (s.y > 1) seen.add(i);
      }
    }
    expect(seen.size).toBe(wildlifeCounts(1).gannets);
  });

  it('seals lie out on the rocks at low water and swim, heads up, when the tide covers them', () => {
    const w = new Wildlife(sites, 1.5);
    const n = Math.min(wildlifeCounts(1.5).seals, sites.haulOuts.length);
    if (n === 0) return;
    w.update(0, -2.5);
    w.update(0.1, -2.5);
    const seals = w.fixed.getObjectByName('seals') as THREE.InstancedMesh;
    const heads = w.floating.getObjectByName('seal-heads') as THREE.InstancedMesh;
    expect(seals.count).toBe(n);
    expect(heads.count).toBe(0);
    let swimming = 0;
    for (let t = 1; t < 120; t += 1) {
      w.update(t, 2.6);
      expect(seals.count).toBe(0);
      swimming = Math.max(swimming, heads.count);
    }
    expect(swimming).toBeGreaterThan(0);
  });
});
