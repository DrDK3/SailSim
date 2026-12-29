import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { NEUTRAL_HOOKS, WET, addWetness, prepareWetness, wetnessAfter } from '../../src/render/materialFx';

/** Run a material's shader hook over three.js's own physical-material sources. */
function compiled(m: THREE.Material): { vertexShader: string; fragmentShader: string; uniforms: Record<string, THREE.IUniform> } {
  const shader = { vertexShader: THREE.ShaderLib.physical.vertexShader, fragmentShader: THREE.ShaderLib.physical.fragmentShader, uniforms: {} as Record<string, THREE.IUniform> };
  m.onBeforeCompile(shader as unknown as THREE.WebGLProgramParametersWithUniforms, {} as THREE.WebGLRenderer);
  return shader;
}

describe('wet surfaces in rain (graphics tranche 3)', () => {
  it('wets through in a few minutes of rain and dries over the next hours', () => {
    let w = 0;
    w = wetnessAfter(w, 2, 20000, 300);
    expect(w).toBeGreaterThan(0.9);
    const afterRain = w;
    w = wetnessAfter(afterRain, 0, 20000, 600);
    expect(w).toBeGreaterThan(0.6);
    w = wetnessAfter(afterRain, 0, 20000, 3 * 3600);
    expect(w).toBeLessThan(0.05);
    // Light rain wets less than a downpour; fog leaves things damp.
    expect(wetnessAfter(0, 0.3, 20000, Infinity)).toBeLessThan(wetnessAfter(0, 4, 20000, Infinity));
    expect(wetnessAfter(0, 0, 300, Infinity)).toBeCloseTo(0.3, 6);
    expect(wetnessAfter(0, 0, 20000, Infinity)).toBe(0);
  });

  it("adds the wetness to a lit material's shader once, and the lighting fallback still sees a plain material", () => {
    const m = new THREE.MeshStandardMaterial();
    const original = m.onBeforeCompile;
    addWetness(m);
    addWetness(m);
    const s = compiled(m);
    expect(s.uniforms.uWet).toBe(WET.uWet);
    expect(s.fragmentShader.match(/uniform float uWet;/g)?.length).toBe(1);
    // Darker and glossier where wet, puddles on flat grey ground: before the lighting reads them.
    expect(s.fragmentShader).toContain('roughnessFactor = mix(roughnessFactor, 0.03, pool)');
    expect(s.fragmentShader.indexOf('if (uWet > 0.0)')).toBeLessThan(s.fragmentShader.indexOf('#include <lights_physical_fragment>'));
    // A surface that keeps the sky's reflection faint (rough, dry ground) shows all of it in a puddle.
    expect(s.fragmentShader.indexOf('1.0 / max(envMapIntensity, 0.05)')).toBeGreaterThan(s.fragmentShader.indexOf('#include <lights_fragment_maps>'));
    expect(s.fragmentShader).toContain('dot(nonPerturbedNormal, wUp)');
    expect(s.vertexShader).toContain('vWetPos = (modelMatrix * wetP).xyz;');
    expect(NEUTRAL_HOOKS.get(m.onBeforeCompile)).toBe(original);
    expect(m.customProgramCacheKey()).toContain('rainwet');
    // Puddles only where the material asks for them (the ground, the quays), not on car roofs and chimney tops.
    expect(s.fragmentShader).not.toMatch(/^#define WET_PUDDLES/m);
    const ground = new THREE.MeshStandardMaterial();
    ground.userData.puddles = true;
    addWetness(ground);
    const g = compiled(ground);
    expect(g.fragmentShader).toMatch(/^#define WET_PUDDLES/m);
    expect(ground.customProgramCacheKey()).not.toBe(m.customProgramCacheKey());
    // A puddle mirrors the low sky over the far side as well, by Fresnel, so it reads from any height: the colour is
    // shared (the scene sets it from the haze each frame) and added to the light the surface gives out.
    expect(g.uniforms.uWetSky).toBe(WET.uWetSky);
    expect(g.fragmentShader).toContain('totalEmissiveRadiance += uWetSky');
    expect(g.fragmentShader.indexOf('totalEmissiveRadiance += uWetSky')).toBeGreaterThan(g.fragmentShader.indexOf('#include <emissivemap_fragment>'));
  });

  it('prepares every lit material in a scene once, clones included, and leaves others alone', () => {
    const scene = new THREE.Scene();
    const lit = new THREE.MeshStandardMaterial();
    const basic = new THREE.MeshBasicMaterial();
    const dry = new THREE.MeshStandardMaterial();
    dry.userData.dry = true;
    scene.add(new THREE.Mesh(new THREE.BoxGeometry(), lit), new THREE.Mesh(new THREE.BoxGeometry(), basic), new THREE.Mesh(new THREE.BoxGeometry(), dry));
    prepareWetness(scene);
    prepareWetness(scene);
    expect(compiled(lit).fragmentShader.match(/uniform float uWet;/g)?.length).toBe(1);
    expect(compiled(dry).fragmentShader).not.toContain('uWet');
    const copy = lit.clone();
    scene.add(new THREE.Mesh(new THREE.BoxGeometry(), copy));
    prepareWetness(scene);
    expect(compiled(copy).fragmentShader.match(/uniform float uWet;/g)?.length).toBe(1);
  });
});
