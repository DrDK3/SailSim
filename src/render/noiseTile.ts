import * as THREE from 'three';

/**
 * One small tile of noise, 256², made once at the start (no download), read by everything that wants a picture of chance:
 * the clouds (agent cinema; src/gull/view/skyDome.ts) and the weather on walls, roofs and stone (agent patina; patina.ts).
 * Every channel is spread evenly over 0 … 1, so that a threshold of 1 − c leaves a share c of the tile over it.
 *   red    heaps: broad patches with ragged edges
 *   green  rags: fine torn patches
 *   blue   spots: round growths of all sizes, each highest at its middle (lichen on a slate or a stone)
 *   alpha  grain: near to white noise (stucco, the grit in a lead sheet)
 */
const NOISE_N = 256;

export function cloudNoise(size = NOISE_N): Uint8Array {
  let seed = 1967;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) >>> 0) >>> 8) / 16777216;
  const lattice = (n: number) => Float32Array.from({ length: n * n }, rnd);
  const octave = (out: Float32Array, n: number, amp: number, billow: boolean) => {
    const L = lattice(n);
    const step = size / n;
    for (let y = 0; y < size; y++) {
      const fy = y / step;
      const j = Math.floor(fy);
      const v = fy - j;
      const sv = v * v * (3 - 2 * v);
      const r0 = (j % n) * n;
      const r1 = ((j + 1) % n) * n;
      for (let x = 0; x < size; x++) {
        const fx = x / step;
        const i = Math.floor(fx);
        const u = fx - i;
        const su = u * u * (3 - 2 * u);
        const i0 = i % n;
        const i1 = (i + 1) % n;
        const a = L[r0 + i0]! + (L[r0 + i1]! - L[r0 + i0]!) * su;
        const b = L[r1 + i0]! + (L[r1 + i1]! - L[r1 + i0]!) * su;
        const k = a + (b - a) * sv;
        out[y * size + x]! += amp * (billow ? 1 - Math.abs(2 * k - 1) : k);
      }
    }
  };
  const heaps = new Float32Array(size * size);
  octave(heaps, 4, 0.8, false);
  octave(heaps, 9, 1, false);
  octave(heaps, 19, 0.42, true);
  octave(heaps, 41, 0.2, true);
  octave(heaps, 85, 0.1, true);
  const rags = new Float32Array(size * size);
  octave(rags, 16, 1, true);
  octave(rags, 37, 0.6, true);
  octave(rags, 80, 0.35, true);
  // Growths: discs strewn over the tile, small ones the most, each fading from its middle.
  const spots = new Float32Array(size * size);
  for (let k = Math.round((size * size) / 46); k > 0; k--) {
    const cx = rnd() * size;
    const cy = rnd() * size;
    const u = rnd();
    const r = 1.4 + 6.5 * u * u * u * u;
    const top = 0.35 + 0.65 * rnd();
    const q = Math.ceil(r);
    for (let y = -q; y <= q; y++) {
      for (let x = -q; x <= q; x++) {
        const px = Math.floor(cx) + x;
        const py = Math.floor(cy) + y;
        const d2 = ((px + 0.5 - cx) ** 2 + (py + 0.5 - cy) ** 2) / (r * r);
        if (d2 >= 1) continue;
        const i = ((py + size) % size) * size + ((px + size) % size);
        spots[i] = Math.max(spots[i]!, top * (1 - d2));
      }
    }
  }
  // (Their edges a little ragged; and no two bare places alike, so that the evening-out below has something to rank.)
  for (let i = 0; i < spots.length; i++) spots[i]! += 0.09 * rags[i]!;
  const grain = new Float32Array(size * size);
  octave(grain, 128, 1, false);
  octave(grain, 64, 0.7, false);
  const out = new Uint8Array(size * size * 4);
  const spread = (f: Float32Array, c: number) => {
    // Even out the histogram: rank by a fine count, not a sort.
    let lo = Infinity;
    let hi = -Infinity;
    for (const v of f) {
      if (v < lo) lo = v;
      if (v > hi) hi = v;
    }
    const B = 4096;
    const k = (B - 1) / (hi - lo);
    const count = new Uint32Array(B + 1);
    for (const v of f) count[Math.floor((v - lo) * k) + 1]!++;
    for (let i = 1; i <= B; i++) count[i]! += count[i - 1]!;
    for (let i = 0; i < f.length; i++) out[i * 4 + c] = Math.round((255 * count[Math.floor((f[i]! - lo) * k)]!) / f.length);
  };
  spread(heaps, 0);
  spread(rags, 1);
  spread(spots, 2);
  spread(grain, 3);
  return out;
}

let tile: THREE.DataTexture | undefined;
/** The tile as every reader has it: one upload, repeating, with its smaller copies. */
export function noiseTile(): THREE.DataTexture {
  if (tile) return tile;
  tile = new THREE.DataTexture(cloudNoise(), NOISE_N, NOISE_N, THREE.RGBAFormat, THREE.UnsignedByteType);
  tile.wrapS = tile.wrapT = THREE.RepeatWrapping;
  tile.magFilter = THREE.LinearFilter;
  tile.minFilter = THREE.LinearMipmapLinearFilter;
  tile.generateMipmaps = true;
  tile.needsUpdate = true;
  return tile;
}
