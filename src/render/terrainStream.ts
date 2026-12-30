import * as THREE from 'three';

/**
 * Terrain streaming (graphics tranche 4). The ground is drawn in chunks, each a THREE.LOD of a fine grid near the
 * camera and coarser ones further off. Building every chunk's fine grid at load kept the whole map's ground in
 * memory (about 58 MB of the 204 MB of geometry measured on High: docs/GRAPHICS_ROADMAP.md §4), though the camera
 * only ever needs it within a kilometre or so. Here each chunk's fine level starts as its next level's geometry, so
 * no hole shows, and the fine grid is built when the camera comes within reach of the chunk and dropped (freed)
 * when it goes well beyond, a few chunks at a time, nearest first.
 */

/** A chunk's LOD with its fine level streamed. */
interface Streamed {
  lod: THREE.LOD;
  fine: THREE.Mesh;
  /** The next level's geometry, shown in the fine level's place until the fine grid is built. */
  stand: THREE.BufferGeometry;
  build: () => THREE.BufferGeometry;
  built: boolean;
}

/** Built this far beyond the distance at which the fine level shows (m, E: a few seconds' approach by ferry). */
export const BUILD_AHEAD_M = 300;
/** Dropped this far beyond it (more than BUILD_AHEAD_M, so a chunk on the edge is not rebuilt over and over). */
export const DROP_BEYOND_M = 700;
/** A camera that has moved this far since the last update (a cut, a restart elsewhere) builds all it needs at once. */
const JUMP_M = 400;
/** Updates run every this many frames, like the woodland's. */
const EVERY = 8;

const at = new THREE.Vector3();

/**
 * Put a LOD at its chunk's centre (the middle of its last level's bounds), with its levels' geometry moved to match:
 * three.js picks a LOD's level by the camera's distance to the LOD's own position, so a LOD left at the origin with
 * its geometry in world coordinates switched every chunk at once by the camera's distance from the map's origin.
 */
export function centreLod(lod: THREE.LOD): void {
  const last = lod.levels[lod.levels.length - 1]!.object as THREE.Mesh;
  const g = last.geometry;
  if (!g.boundingBox) g.computeBoundingBox();
  const c = g.boundingBox!.getCenter(new THREE.Vector3());
  const seen = new Set<THREE.BufferGeometry>();
  for (const l of lod.levels) {
    const m = l.object as THREE.Mesh;
    if (seen.has(m.geometry)) continue;
    seen.add(m.geometry);
    m.geometry.translate(-c.x, 0, -c.z);
  }
  lod.position.set(c.x, 0, c.z);
}

export class TerrainStreamer {
  private readonly chunks: Streamed[] = [];
  private frames = 0;
  private readonly last = new THREE.Vector3(Infinity, 0, 0);

  /**
   * Stream `lod`'s first level: it shows level 1's geometry until `build` (which makes the fine grid in the LOD's own
   * frame, as centreLod leaves it) has run.
   */
  add(lod: THREE.LOD, build: () => THREE.BufferGeometry): void {
    const fine = lod.levels[0]!.object as THREE.Mesh;
    const stand = (lod.levels[1]!.object as THREE.Mesh).geometry;
    fine.geometry = stand;
    this.chunks.push({ lod, fine, stand, build, built: false });
  }

  /** How many chunks are streamed, and how many have their fine grid now. */
  get counts(): { chunks: number; built: number } {
    return { chunks: this.chunks.length, built: this.chunks.filter((c) => c.built).length };
  }

  /** Build and drop fine grids around the camera (world position); every few frames, a few at a time. */
  update(camera: THREE.Vector3, maxBuild = 2, force = false): void {
    if (!force && this.frames++ % EVERY !== 0) return;
    const jump = this.last.distanceTo(camera) > JUMP_M;
    this.last.copy(camera);
    const want: [number, Streamed][] = [];
    for (const c of this.chunks) {
      const reach = c.lod.levels[1]!.distance;
      const d = camera.distanceTo(c.lod.getWorldPosition(at));
      if (!c.built && d < reach + BUILD_AHEAD_M) want.push([d, c]);
      else if (c.built && d > reach + DROP_BEYOND_M) {
        c.fine.geometry.dispose();
        c.fine.geometry = c.stand;
        c.built = false;
      }
    }
    want.sort((a, b) => a[0] - b[0]);
    const n = jump ? want.length : Math.min(maxBuild, want.length);
    for (let k = 0; k < n; k++) {
      const c = want[k]![1];
      c.fine.geometry = c.build();
      c.built = true;
    }
  }
}
