import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { Water } from '../../src/render/water';
import { surfMask } from '../../src/render/coastRocks';
import { terrainDetail } from '../../src/render/dart';
import type { CoastRocks, CoastSection } from '../../src/sim/env/coastRocks';

const section = (e: number, n: number, cliff = true): CoastSection => ({ e, n, ue: 0, un: 1, face: 10, shelf: 4, cliff, backGround: 12, seed: 0 });

describe('the shore: swash up the beaches and surf on the rocks (29 Dec 2026, tranche 2)', () => {
  it('the water rises up the beach with each wave’s run-up and drains back, foam at its front', () => {
    const w = new Water(new THREE.Vector3(0, 1, 0), new THREE.Color(0xffffff), 0.0004);
    const m = w.mesh.material as THREE.ShaderMaterial;
    // The vertices near and above the water's edge rise with the swash (the edge moves up a gentle beach).
    expect(m.vertexShader).toContain('p.y += vSwash;');
    expect(m.vertexShader).toMatch(/float near = 1\.0 - smoothstep\(0\.0, 0\.3 \+ 1\.5 \* f\.r, depth\);/);
    // Its period is the local waves' (deep-water dispersion from the peak wavelength), its height 0.4 Hs.
    expect(m.vertexShader).toContain('sqrt(9.81 * k) * uTime');
    expect(m.vertexShader).toContain('float runUp(vec4 f) { return 0.4 * f.r; }');
    // The pixels put foam where the run-up's water thins to nothing.
    expect(m.fragmentShader).toContain('float thin = depthHere + vSwash;');
  });

  it('a surf mask marks the rocks’ feet, the boulders and the islets, and the water whitens there in waves', () => {
    const rocks: CoastRocks = { runs: [[section(100, 200), section(102.5, 200)]], boulders: [{ e: 300, n: 210, size: 2, base: 0, seed: 1 }] };
    const islet = { ring: [[500, 500], [520, 500], [520, 520], [500, 520]] as [number, number][] };
    const s = surfMask(rocks, [islet])!;
    const at = (e: number, n: number) => s.values[Math.floor((n - s.n0) / s.cell) * s.nx + Math.floor((e - s.e0) / s.cell)]!;
    // A cliff's foot (3 m seaward of it, here south), a boulder and the islet's edge: white; open water: none.
    expect(at(101, 197)).toBeGreaterThan(200);
    expect(at(300, 210)).toBeGreaterThan(200);
    expect(at(510, 500)).toBeGreaterThan(200);
    expect(at(200, 200)).toBe(0);
    expect(at(300, 197)).toBe(0);
    expect(at(400, 300)).toBe(0);
    const w = new Water(new THREE.Vector3(0, 1, 0), new THREE.Color(0xffffff), 0.0004);
    const m = w.mesh.material as THREE.ShaderMaterial;
    w.setSurf(s);
    expect((m.uniforms.uSurfBox!.value as THREE.Vector4).toArray()).toEqual([s.e0, s.n0, s.nx * s.cell, s.ny * s.cell]);
    expect(m.uniforms.uSurf!.value).toBeInstanceOf(THREE.DataTexture);
    // None on a calm sea: the foam grows with the waves' height there.
    expect(m.fragmentShader).toContain('smoothstep(0.1, 0.6, f.r) * smoothstep(0.15, 0.5, reach)');
    w.setSurf(undefined);
    expect(m.uniforms.uSurf!.value).toBeNull();
  });

  it('the beach is wet to the top of the run-up', () => {
    const m = new THREE.MeshStandardMaterial();
    const fore = { uTideNow: { value: 0 }, uRunUp: { value: 0.4 }, uTideAgo1: { value: new THREE.Vector3() }, uTideAgo2: { value: new THREE.Vector3() }, uSeawardT: { value: new THREE.Vector2() } };
    terrainDetail(m, undefined, fore);
    const shader = { uniforms: {} as Record<string, unknown>, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader };
    m.onBeforeCompile(shader as never, undefined as never);
    expect(shader.uniforms.uRunUp).toBe(fore.uRunUp);
    expect(shader.fragmentShader).toContain('vGround.y < uTideNow + 0.06 + uRunUp');
  });
});

describe('white horses by Beaufort (29 Dec 2026, tranche 2)', () => {
  // The share of crests that break and the patches' size, as the shader sets them from the modelled cover W.
  const pBreak = (w: number) => Math.min(1, Math.max(0, (Math.sqrt(w) - 0.015) * 9));
  const smooth = (a: number, b: number, x: number) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  const size = (w: number) => 1 + 1.5 * smooth(0.004, 0.035, w);
  // Area white: breaking share × the patch's area (π·ra·rc of a cell, soft-edged) × its life (0.42) × its lace (0.7).
  const white = (w: number) => {
    const g = (size(w) - 1) / 1.5;
    return pBreak(w) * Math.PI * (0.15 + 0.12 * g) * (0.36 + 0.08 * g) * 0.8 * 0.42 * 0.7;
  };
  // Monahan and O'Muircheartaigh (1980) at a 10 m wind (m/s), the cover the wave field gives the water.
  const monahan = (u: number) => 3.84e-6 * u ** 3.41;

  it('the shader uses these sums', () => {
    const w = new Water(new THREE.Vector3(0, 1, 0), new THREE.Color(0xffffff), 0.0004);
    const f = (w.mesh.material as THREE.ShaderMaterial).fragmentShader;
    expect(f).toContain('float pBreak = clamp((sqrt(f.b) - 0.015) * 9.0, 0.0, 1.0);');
    expect(f).toContain('float size = 1.0 + 1.5 * smoothstep(0.004, 0.035, f.b);');
    expect(f).toContain('float ra = 0.15 + 0.12 * grow;');
    expect(f).toContain('float rc = 0.36 + 0.08 * grow;');
    // Foam streaks downwind from force 5, drawn out from force 7.
    expect(f).toContain('float streakAmt = smoothstep(0.008, 0.05, f.b) * longWaves;');
  });

  it('none in a light air, scattered in force 3, frequent in 4, many in 5, everywhere in 6', () => {
    const kn = (k: number) => k * 0.5144;
    expect(white(monahan(kn(5)))).toBe(0);
    expect(white(monahan(kn(9)))).toBeGreaterThan(0.001);
    expect(white(monahan(kn(9)))).toBeLessThan(0.006);
    expect(white(monahan(kn(14)))).toBeGreaterThan(0.008);
    expect(white(monahan(kn(19)))).toBeGreaterThan(0.025);
    expect(white(monahan(kn(25)))).toBeGreaterThan(0.05);
    // At most a tenth of the sea in a gale: each patch inside its cell.
    expect(white(monahan(kn(40)))).toBeLessThan(0.1);
    // Rising with the wind throughout.
    for (let k = 6; k < 34; k++) expect(white(monahan(kn(k + 1)))).toBeGreaterThanOrEqual(white(monahan(kn(k))));
  });
});
