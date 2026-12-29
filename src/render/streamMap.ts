/**
 * The stream on the water (29 Dec 2026, water tranche 2): a small map of the run's tidal stream (its velocity, and
 * how sharply its speed changes across the water, the shear) around the water the camera looks at, for the water
 * shader. Sailors read the stream on the surface: lines of foam and scum strung out along the fastest water, smooth
 * slick lines where the stream meets slacker water, and a rougher, ruffled band along that edge. The shader
 * (src/render/water.ts STREAM_GLSL) draws them from this map, carried down the stream at its own speed.
 *
 * The stream is the physics' (sim.env.current, as the renderer's DartUpdate.stream gives it), sampled on a coarse
 * grid (STREAM_TEXELS a side over STREAM_METRES), a few rows a frame so the cost is spread: the map shows the
 * stream as it was some frames ago, which at the tide's pace is the same. Off on the Low water (WATER_HIGH only).
 */
import * as THREE from 'three';
import type { NE } from '../sim/boat/forces';

export const STREAM_TEXELS = 64;
export const STREAM_METRES = 2048;
/** Rows sampled per frame: a full map every STREAM_TEXELS / ROWS_PER_FRAME frames. */
const ROWS_PER_FRAME = 8;

export class StreamMap {
  readonly texture: THREE.DataTexture;
  /** x0, z0 (the map's west and north edges, Three.js), metres, texel (m). */
  readonly uniforms: { uStream: THREE.IUniform<THREE.DataTexture>; uStreamBox: THREE.IUniform<THREE.Vector4> };
  private readonly data: Uint16Array;
  /** The map being filled (velocity east, north per texel), and the box it is for. */
  private readonly next = new Float32Array(STREAM_TEXELS * STREAM_TEXELS * 2);
  private nextBox = { x0: 0, z0: 0 };
  private row = -1;
  private filled = false;

  constructor() {
    const n = STREAM_TEXELS;
    this.data = new Uint16Array(n * n * 4);
    this.texture = new THREE.DataTexture(this.data, n, n, THREE.RGBAFormat, THREE.HalfFloatType);
    this.texture.magFilter = THREE.LinearFilter;
    this.texture.minFilter = THREE.LinearFilter;
    this.texture.wrapS = THREE.ClampToEdgeWrapping;
    this.texture.wrapT = THREE.ClampToEdgeWrapping;
    this.texture.name = 'stream-map';
    this.texture.needsUpdate = true;
    this.uniforms = { uStream: { value: this.texture }, uStreamBox: { value: new THREE.Vector4(0, 0, STREAM_METRES, STREAM_METRES / n) } };
  }

  /** Whether a whole map has been made (until then the shader is given an empty one). */
  get ready(): boolean {
    return this.filled;
  }

  /**
   * One frame: sample some rows of the stream (`stream(n, e)`, m/s north and east) for a map centred on (x, z)
   * (Three.js); when a map is complete, upload it. `all`: the whole map now (tests, a new scene).
   */
  update(x: number, z: number, stream: (n: number, e: number) => NE, all = false): void {
    const N = STREAM_TEXELS;
    const texel = STREAM_METRES / N;
    if (this.row < 0) {
      // A new map, on whole texels (so the stream's pattern does not swim as the camera moves).
      this.nextBox = { x0: Math.round((x - STREAM_METRES / 2) / texel) * texel, z0: Math.round((z - STREAM_METRES / 2) / texel) * texel };
      this.row = 0;
    }
    const end = all ? N : Math.min(N, this.row + ROWS_PER_FRAME);
    for (let j = this.row; j < end; j++) {
      // Row j: north (v = 1 − (z − z0)/metres) at the top, as the water shader's map UVs.
      const tz = this.nextBox.z0 + (j + 0.5) * texel;
      for (let i = 0; i < N; i++) {
        const tx = this.nextBox.x0 + (i + 0.5) * texel;
        const s = stream(-tz, tx);
        const k = ((N - 1 - j) * N + i) * 2;
        this.next[k] = s.e;
        this.next[k + 1] = s.n;
      }
    }
    this.row = end;
    if (this.row < N) return;
    this.row = -1;
    this.upload();
  }

  /** The completed map into the texture: velocity east, north (m/s), and the shear (the speed's gradient, 1/s). */
  private upload(): void {
    const N = STREAM_TEXELS;
    const texel = STREAM_METRES / N;
    const v = this.next;
    const speed = (i: number, j: number) => {
      const k = (Math.min(N - 1, Math.max(0, j)) * N + Math.min(N - 1, Math.max(0, i))) * 2;
      return Math.hypot(v[k]!, v[k + 1]!);
    };
    const h = THREE.DataUtils.toHalfFloat;
    for (let j = 0; j < N; j++) {
      for (let i = 0; i < N; i++) {
        const k = (j * N + i) * 2;
        const gx = (speed(i + 1, j) - speed(i - 1, j)) / (2 * texel);
        const gy = (speed(i, j + 1) - speed(i, j - 1)) / (2 * texel);
        const o = (j * N + i) * 4;
        this.data[o] = h(v[k]!);
        this.data[o + 1] = h(v[k + 1]!);
        this.data[o + 2] = h(Math.hypot(gx, gy));
        this.data[o + 3] = h(1);
      }
    }
    this.texture.needsUpdate = true;
    this.uniforms.uStreamBox.value.set(this.nextBox.x0, this.nextBox.z0, STREAM_METRES, texel);
    this.filled = true;
  }

  dispose(): void {
    this.texture.dispose();
  }
}
