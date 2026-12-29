import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { Water } from '../../src/render/water';
import { WakeTrail } from '../../src/render/boatWater';

const sea = () => ({ uTime: { value: 0 }, uComp: { value: [] }, uWaveOrigin: { value: new THREE.Vector2() }, uField: { value: null }, uFieldKnot: { value: new THREE.Vector2() } });

describe('wake map on the water (29 Dec 2026: wake persistence, wake interaction)', () => {
  it('the water reads the map only when it has one, through the map’s own uniforms', () => {
    const w = new Water(new THREE.Vector3(0, 1, 0), new THREE.Color(0xffffff), 0.0004);
    const m = w.mesh.material as THREE.ShaderMaterial;
    expect(w.wakeMapOn).toBe(false);
    // Foam, slick and wake-wave heights from the map, behind its define (none of it compiled in without a map).
    expect(m.fragmentShader).toContain('#ifdef WAKE_MAP');
    expect(m.vertexShader).toContain('#ifdef WAKE_MAP');
    const map = { uniforms: { uWake: { value: new THREE.Texture() }, uWakeH: { value: new THREE.Texture() }, uWakeBox: { value: new THREE.Vector4(-192, -192, 384, 0.75) } } };
    w.setWakeMap(map);
    expect(w.wakeMapOn).toBe(true);
    // Shared, not copied: the map swaps its textures each frame and the water follows.
    expect(m.uniforms.uWake).toBe(map.uniforms.uWake);
    expect(m.uniforms.uWakeBox).toBe(map.uniforms.uWakeBox);
    w.setWakeMap(undefined);
    expect(w.wakeMapOn).toBe(false);
  });

  it('wave trains too short for the mesh are left to the pixels (no aliased grid at a distance)', () => {
    const w = new Water(new THREE.Vector3(0, 1, 0), new THREE.Color(0xffffff), 0.0004);
    const m = w.mesh.material as THREE.ShaderMaterial;
    expect(m.vertexShader).toContain('float spacing = max(0.4, 0.05 * length(xz - cameraPosition.xz));');
    // The pixel's footprint from distance and view angle, not screen derivatives (which jump at the mesh's edges).
    expect(m.fragmentShader).toContain('uPixelAngle');
    w.update(0, new THREE.PerspectiveCamera(55, 16 / 9, 0.1, 1000), 720);
    expect(m.uniforms.uPixelAngle!.value).toBeCloseTo((2 * Math.tan((55 * Math.PI) / 360)) / 720, 9);
  });

  it('rain rings: none when dry, full at heavy rain', () => {
    const w = new Water(new THREE.Vector3(0, 1, 0), new THREE.Color(0xffffff), 0.0004);
    const u = (w.mesh.material as THREE.ShaderMaterial).uniforms.uRain!;
    w.setRain(0);
    expect(u.value).toBe(0);
    w.setRain(4);
    expect(u.value).toBeCloseTo(0.5, 9);
    w.setRain(30);
    expect(u.value).toBe(1);
  });

  it('a ferry’s trail is sized for her: wider and faster than a Squib’s; a jump starts it again', () => {
    const ferry = new WakeTrail(sea(), { sternOffset: 12, halfBeam: 4, waveHeight: 0.25, fullSpeed: 4, foam: 1, maxHalfWidth: 60 });
    const squib = new WakeTrail(sea());
    const boat = new THREE.Object3D();
    for (let t = 0; t <= 6.001; t += 0.1) {
      boat.position.set(0, 0, -3 * t);
      boat.updateMatrixWorld();
      ferry.update(boat, 3, 0, t);
      squib.update(boat, 3, 0, t);
    }
    const widest = (w: WakeTrail) => Math.max(...(w.geo.getAttribute('aHalf') as THREE.BufferAttribute).array.slice(0, w.geo.drawRange.count));
    expect(widest(ferry)).toBeGreaterThan(widest(squib) + 3);
    expect(ferry.geo.drawRange.count).toBeGreaterThan(0);
    // Seen again 200 m away: a fresh trail, not a streak across the harbour.
    boat.position.set(200, 0, 0);
    boat.updateMatrixWorld();
    ferry.update(boat, 3, 0, 6.2);
    expect(ferry.geo.drawRange.count).toBe(0);
    ferry.update(boat, 3, 0, 6.3);
    ferry.clear();
    expect(ferry.geo.drawRange.count).toBe(0);
  });
});

describe('the ferries’ wakes (29 Dec 2026)', () => {
  it('a ferry crossing at 4 kn churns white: her wash is full by 3 m/s, not at her hull speed', async () => {
    const { trailHull } = await import('../../src/render/traffic');
    const lower = trailHull({ kind: 'tug-float', length: 33, beam: 11 });
    // The stamp's foam: smoothstep(0.2 · full, full, speed). At 2 m/s, well over half.
    const foamAt = (full: number, u: number) => {
      const t = Math.min(1, Math.max(0, (u - 0.2 * full) / (0.8 * full)));
      return t * t * (3 - 2 * t);
    };
    expect(lower.fullSpeed).toBeLessThanOrEqual(3);
    expect(foamAt(lower.fullSpeed, 2)).toBeGreaterThan(0.5);
    // A yacht's wake still builds to her hull speed; a RIB's is whiter than a launch's, a launch's than a yacht's.
    const yacht = trailHull({ kind: 'yacht', length: 10, beam: 3.3 });
    expect(yacht.fullSpeed).toBeCloseTo(0.4 * Math.sqrt(9.80665 * 10), 6);
    expect(trailHull({ kind: 'rib', length: 6, beam: 2.4 }).foam).toBeGreaterThan(trailHull({ kind: 'launch', length: 10, beam: 3.5 }).foam);
    expect(trailHull({ kind: 'launch', length: 10, beam: 3.5 }).foam).toBeGreaterThan(yacht.foam);
  });
});

describe('the wake as a sailing cue at every preset (juniors rule)', () => {
  it('drawn through the wake map counts as drawn, as the ribbon does', async () => {
    const { auditCues } = await import('../../src/render/cueAudit');
    const scene = new THREE.Scene();
    expect(auditCues(scene, 0, 0).wake).toBe(false);
    expect(auditCues(scene, 0, 0, true).wake).toBe(true);
    const ribbon = new THREE.Mesh();
    ribbon.name = 'wake';
    scene.add(ribbon);
    expect(auditCues(scene, 0, 0).wake).toBe(true);
  });
});
