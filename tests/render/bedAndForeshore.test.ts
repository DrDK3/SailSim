import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { Water } from '../../src/render/water';
import { SEAWARD_BED, terrainDetail } from '../../src/render/dart';

describe('the bed seen through the water, and the foreshore the tide leaves wet (29 Dec 2026, tranche 2)', () => {
  it('the bed is seen where the refracted ray meets it, its light absorbed by colour along the path', () => {
    const w = new Water(new THREE.Vector3(0, 1, 0), new THREE.Color(0xffffff), 0.0004);
    const m = w.mesh.material as THREE.ShaderMaterial;
    // Snell at the surface (air to water, 1/1.33), then down to the bed at its depth.
    expect(m.fragmentShader).toContain('refract(-viewDir, n, 0.752)');
    expect(m.fragmentShader).toContain('vec2 bedXZ = vPlanar + tr.xz * (dz / max(-tr.y, 0.25));');
    // Absorbed red first, more in the river's water than the sea's, down and back up.
    expect(m.fragmentShader).toMatch(/exp\(-sigma \* path\)/);
    // Caustics only on the detailed water (they cost a few dozen instructions a pixel).
    const caustic = m.fragmentShader.indexOf('caustics(bedXZ)');
    expect(caustic).toBeGreaterThan(0);
    expect(m.fragmentShader.lastIndexOf('#ifdef WATER_HIGH', caustic)).toBeGreaterThan(m.fragmentShader.lastIndexOf('#endif', caustic));
    // No seaward line until a scene sets one: mud everywhere.
    const u = m.uniforms.uSeaward!.value as THREE.Vector2;
    expect(u.x).toBe(u.y);
    w.setSeaward(SEAWARD_BED);
    expect([u.x, u.y]).toEqual([SEAWARD_BED.fromN, SEAWARD_BED.fullN]);
    // Seaward of Dartmouth Castle (n −637), fully past the mouth.
    expect(SEAWARD_BED.fromN).toBeLessThan(-637);
    expect(SEAWARD_BED.fullN).toBeLessThan(SEAWARD_BED.fromN);
    w.setSeaward(undefined);
    expect(u.x).toBe(u.y);
  });

  it('the ground the falling tide uncovers stays wet and dries over the hours after', () => {
    const m = new THREE.MeshStandardMaterial();
    const fore = {
      uTideNow: { value: 0 },
      uRunUp: { value: 0 },
      uTideAgo1: { value: new THREE.Vector3() },
      uTideAgo2: { value: new THREE.Vector3() },
      uSeawardT: { value: new THREE.Vector2(SEAWARD_BED.fromN, SEAWARD_BED.fullN) },
    };
    terrainDetail(m, undefined, fore);
    const shader = { uniforms: {} as Record<string, unknown>, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader };
    m.onBeforeCompile(shader as never, undefined as never);
    // The scene's tide uniforms, shared, so its per-frame update reaches the compiled material.
    expect(shader.uniforms.uTideNow).toBe(fore.uTideNow);
    expect(shader.uniforms.uTideAgo1).toBe(fore.uTideAgo1);
    expect(shader.uniforms.uTideAgo2).toBe(fore.uTideAgo2);
    const f = shader.fragmentShader;
    expect(f).toContain('float hd = hoursDry(vGround.y);');
    // Wet ground is darker and glossier, and pools mirror the sky.
    expect(f).toMatch(/roughnessFactor = mix\(roughnessFactor, mix\(0\.3, 0\.42, coarseT\), tWet\);/);
    expect(f).toMatch(/radiance \*= mix\(1\.0 \+ 2\.5 \* tWet, 16\.0, tPool\);/);
    // The fixed darkening towards the water has gone: the tide decides.
    expect(f).not.toContain('0.65 + 0.35 * smoothstep(-2.5, 1.5, vGround.y)');
    // Every chunk the wetness needs was found (three.js renames them now and then).
    for (const chunk of ['#include <roughnessmap_fragment>', '#include <lights_fragment_maps>', '#include <map_fragment>']) expect(THREE.ShaderLib.standard.fragmentShader).toContain(chunk);
  });
});
