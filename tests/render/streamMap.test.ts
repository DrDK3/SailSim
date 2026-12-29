import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { STREAM_METRES, STREAM_TEXELS, StreamMap } from '../../src/render/streamMap';
import { Water } from '../../src/render/water';

const fromHalf = THREE.DataUtils.fromHalfFloat;
/** The map's value at (n, e), read as the water shader reads it (its UVs, nearest texel). */
const at = (m: StreamMap, n: number, e: number) => {
  const box = m.uniforms.uStreamBox.value;
  const x = e;
  const z = -n;
  const u = (x - box.x) / box.z;
  const v = 1 - (z - box.y) / box.z;
  const i = Math.min(STREAM_TEXELS - 1, Math.floor(u * STREAM_TEXELS));
  const j = Math.min(STREAM_TEXELS - 1, Math.floor(v * STREAM_TEXELS));
  const d = m.texture.image.data as Uint16Array;
  const o = (j * STREAM_TEXELS + i) * 4;
  return { e: fromHalf(d[o]!), n: fromHalf(d[o + 1]!), shear: fromHalf(d[o + 2]!) };
};

describe('the stream on the water (29 Dec 2026, tranche 2: tidal currents shown)', () => {
  it('holds the stream where the water shader looks for it, on whole texels round the camera', () => {
    const m = new StreamMap();
    // A stream that varies across the map both ways, so a flipped or mirrored map shows.
    const stream = (n: number, e: number) => ({ n: 0.3 + n / 4000, e: 0.2 + e / 5000 });
    m.update(130, -470, stream, true);
    expect(m.ready).toBe(true);
    const texel = STREAM_METRES / STREAM_TEXELS;
    const box = m.uniforms.uStreamBox.value;
    expect(box.x / texel).toBeCloseTo(Math.round(box.x / texel), 9);
    expect(box.z).toBe(STREAM_METRES);
    for (const [n, e] of [[470, 130], [900, -500], [100, 700]] as const) {
      const s = at(m, n, e);
      const want = stream(n, e);
      expect(s.n).toBeCloseTo(want.n, 1);
      expect(s.e).toBeCloseTo(want.e, 1);
    }
  });

  it('marks the stream’s edge: shear where the fast water meets the slack, none in a uniform stream', () => {
    const m = new StreamMap();
    // A main stream 200 m wide, 0.8 m/s east, slack either side.
    m.update(0, 0, (n) => ({ n: 0, e: Math.abs(n) < 100 ? 0.8 : 0.05 }), true);
    expect(at(m, 0, 0).shear).toBeLessThan(1e-4);
    expect(at(m, 300, 0).shear).toBeLessThan(1e-4);
    expect(Math.max(at(m, 100, 0).shear, at(m, 116, 0).shear, at(m, 84, 0).shear)).toBeGreaterThan(0.008);
  });

  it('spreads its sampling over frames: a whole map every eight', () => {
    const m = new StreamMap();
    let calls = 0;
    const stream = () => {
      calls++;
      return { n: 0.5, e: 0 };
    };
    for (let f = 0; f < 7; f++) m.update(0, 0, stream);
    expect(m.ready).toBe(false);
    expect(calls).toBe(7 * 8 * STREAM_TEXELS);
    m.update(0, 0, stream);
    expect(m.ready).toBe(true);
  });

  it('the water draws its lines only once given the map, and only where the stream runs', () => {
    const w = new Water(new THREE.Vector3(0, 1, 0), new THREE.Color(0xffffff), 0.0004);
    expect(w.streamMapOn).toBe(false);
    const m = new StreamMap();
    w.setStreamMap(m);
    expect(w.streamMapOn).toBe(true);
    const mat = w.mesh.material as THREE.ShaderMaterial;
    expect(mat.uniforms.uStream).toBe(m.uniforms.uStream);
    expect(mat.fragmentShader).toContain('vec2 streamLines(vec2 xz, vec2 flow, vec2 pdx, vec2 pdy)');
    expect(mat.fragmentShader).toContain('if (sEdge > 0.0 && sp > 0.12)');
    expect(mat.fragmentShader).toContain('foam = max(foam, streamFoam);');
    w.setStreamMap(undefined);
    expect(w.streamMapOn).toBe(false);
  });
});
