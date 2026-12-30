import * as THREE from 'three';

/**
 * Scenery detail by distance (graphics tranche 4). Several kinds of small scenery were built as one mesh across
 * the whole town (every parked car, every railway sleeper, the castles' battlements and so on), so their bounds held
 * the town and they were drawn whole from anywhere: in the view, its reflection and each of the three shadow
 * cascades, even from Start Bay. Here they are split into tiles, each drawn only within a distance where it can
 * still be seen, and casting shadows only within a shorter one (where its shadow is more than a pixel or two in
 * the cascade that holds it).
 */

/** How far one kind of detail is drawn and casts shadows (m, to the nearest point of a tile), and its tile size. */
export interface DetailRule {
  within: number;
  shadows: number;
  tile: number;
}

/**
 * The rules by object name (E: by eye, from the size of each thing on a 1280 × 720 screen at a 50° view, about
 * three pixels at `within`).
 */
export const DETAIL_RULES: Readonly<Record<string, DetailRule>> = {
  // A car (4.5 m) is about five pixels long at 900 m.
  'parked-cars': { within: 900, shadows: 300, tile: 200 },
  // The castles' battlements and the landmarks' other details: part of their outline from far off (Dartmouth
  // Castle from Start Bay), so always drawn; tiled so the view and the shadows take only those in them.
  'landmark-details': { within: Infinity, shadows: 700, tile: 250 },
  // Sleepers (0.26 m wide) are lost in the track beyond a few hundred metres.
  sleepers: { within: 450, shadows: 150, tile: 150 },
  'pontoon-cleats': { within: 300, shadows: 100, tile: 150 },
  'pontoon-hoops': { within: 300, shadows: 100, tile: 150 },
  'pontoon-piles': { within: 900, shadows: 250, tile: 200 },
  'jetty-piles': { within: 900, shadows: 250, tile: 200 },
  // People (1.7 m) are about three pixels tall at 500 m.
  'people-on-quays': { within: 500, shadows: 120, tile: 150 },
  'people-on-pontoons': { within: 500, shadows: 120, tile: 150 },
  benches: { within: 400, shadows: 120, tile: 150 },
};

const keyOf = (x: number, z: number, size: number) => `${Math.floor(x / size)},${Math.floor(z / size)}`;

function copyProps(from: THREE.Mesh, to: THREE.Mesh): void {
  to.name = from.name;
  to.castShadow = from.castShadow;
  to.receiveShadow = from.receiveShadow;
  to.renderOrder = from.renderOrder;
  to.layers.mask = from.layers.mask;
  to.userData = { ...from.userData };
  to.position.copy(from.position);
  to.quaternion.copy(from.quaternion);
  to.scale.copy(from.scale);
  to.frustumCulled = true;
}

/**
 * Split an instanced mesh into one per tile of `size` m (by each instance's position in the mesh's own frame), with
 * the same geometry, material, colours and per-instance attributes. A mesh within one tile is returned as it is.
 */
export function tileInstances(mesh: THREE.InstancedMesh, size: number): THREE.InstancedMesh[] {
  const m = mesh.instanceMatrix.array;
  const tiles = new Map<string, number[]>();
  for (let i = 0; i < mesh.count; i++) {
    const k = keyOf(m[i * 16 + 12]!, m[i * 16 + 14]!, size);
    let list = tiles.get(k);
    if (!list) tiles.set(k, (list = []));
    list.push(i);
  }
  if (tiles.size <= 1) return [mesh];
  const src = mesh.geometry;
  const perInstance = Object.entries(src.attributes).filter(([, a]) => (a as THREE.InstancedBufferAttribute).isInstancedBufferAttribute) as [string, THREE.InstancedBufferAttribute][];
  const out: THREE.InstancedMesh[] = [];
  for (const list of tiles.values()) {
    let geo = src;
    if (perInstance.length) {
      // The shape is shared; only the per-instance attributes are cut to the tile's instances.
      geo = new THREE.BufferGeometry();
      geo.setIndex(src.index);
      for (const [name, a] of Object.entries(src.attributes)) geo.setAttribute(name, a);
      for (const g of src.groups) geo.addGroup(g.start, g.count, g.materialIndex);
      for (const [name, a] of perInstance) {
        const s = a.itemSize;
        const arr = new (a.array.constructor as new (n: number) => THREE.TypedArray)(list.length * s);
        list.forEach((i, k) => arr.set(a.array.subarray(i * s, i * s + s), k * s));
        geo.setAttribute(name, new THREE.InstancedBufferAttribute(arr, s, a.normalized));
      }
    }
    const t = new THREE.InstancedMesh(geo, mesh.material, list.length);
    list.forEach((i, k) => {
      t.instanceMatrix.array.set(m.subarray(i * 16, i * 16 + 16), k * 16);
      if (mesh.instanceColor) {
        if (!t.instanceColor) t.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(list.length * 3), 3);
        t.instanceColor.array.set(mesh.instanceColor.array.subarray(i * 3, i * 3 + 3), k * 3);
      }
    });
    copyProps(mesh, t);
    t.computeBoundingSphere();
    out.push(t);
  }
  return out;
}

/**
 * Split a mesh into one per tile of `size` m by each triangle's centre (in the mesh's own frame), keeping every
 * vertex attribute. A mesh within one tile is returned as it is.
 */
export function tileTriangles(mesh: THREE.Mesh, size: number): THREE.Mesh[] {
  const src = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry;
  const pos = src.getAttribute('position');
  const tris = pos.count / 3;
  const tiles = new Map<string, number[]>();
  for (let t = 0; t < tris; t++) {
    const x = (pos.getX(t * 3) + pos.getX(t * 3 + 1) + pos.getX(t * 3 + 2)) / 3;
    const z = (pos.getZ(t * 3) + pos.getZ(t * 3 + 1) + pos.getZ(t * 3 + 2)) / 3;
    const k = keyOf(x, z, size);
    let list = tiles.get(k);
    if (!list) tiles.set(k, (list = []));
    list.push(t);
  }
  if (tiles.size <= 1) return [mesh];
  const out: THREE.Mesh[] = [];
  for (const list of tiles.values()) {
    const geo = new THREE.BufferGeometry();
    for (const [name, a] of Object.entries(src.attributes)) {
      const s = a.itemSize;
      const arr = new (a.array.constructor as new (n: number) => THREE.TypedArray)(list.length * 3 * s);
      list.forEach((t, k) => arr.set((a.array as THREE.TypedArray).subarray(t * 3 * s, (t + 1) * 3 * s), k * 3 * s));
      geo.setAttribute(name, new THREE.BufferAttribute(arr, s, a.normalized));
    }
    geo.computeBoundingSphere();
    const t = new THREE.Mesh(geo, mesh.material);
    copyProps(mesh, t);
    out.push(t);
  }
  return out;
}

interface Entry {
  obj: THREE.Mesh;
  rule: DetailRule;
  cast: boolean;
  centre: THREE.Vector3;
  radius: number;
}

const tmp = new THREE.Vector3();

/** Shows each registered piece of detail, and lets it cast shadows, by its distance from the camera. */
export class DetailCuller {
  private readonly entries: Entry[] = [];

  /** Register a mesh under a rule; its bounds are taken from its geometry, in its parent's frame each update. */
  add(obj: THREE.Mesh, rule: DetailRule): void {
    const g = obj.geometry;
    if (!g.boundingSphere) g.computeBoundingSphere();
    const s = (obj as THREE.InstancedMesh).isInstancedMesh ? ((obj as THREE.InstancedMesh).boundingSphere ?? ((obj as THREE.InstancedMesh).computeBoundingSphere(), (obj as THREE.InstancedMesh).boundingSphere!)) : g.boundingSphere!;
    this.entries.push({ obj, rule, cast: obj.castShadow, centre: s.center.clone(), radius: s.radius });
  }

  get size(): number {
    return this.entries.length;
  }

  /**
   * The small pieces (all but those always drawn): left out of the water's reflection, where they would be a
   * pixel or two at a grazing angle but cost a second drawing.
   */
  small(): THREE.Object3D[] {
    return this.entries.filter((e) => Number.isFinite(e.rule.within)).map((e) => e.obj);
  }

  /**
   * Show or hide each piece by the camera's distance (world frame) to the nearest point of its bounds, `scale` times
   * the rule's distances (more on the top presets, fewer on the lowest).
   */
  update(camera: THREE.Vector3, scale = 1): void {
    for (const e of this.entries) {
      tmp.copy(e.centre).applyMatrix4(e.obj.matrixWorld);
      const d = Math.max(0, tmp.distanceTo(camera) - e.radius * e.obj.scale.x);
      e.obj.visible = d < e.rule.within * scale;
      e.obj.castShadow = e.cast && d < e.rule.shadows * scale;
    }
  }

  /** Split each mesh under `root` named in the rules into tiles, in its place, and register the tiles. */
  tile(root: THREE.Object3D, rules: Readonly<Record<string, DetailRule>> = DETAIL_RULES): void {
    const found: THREE.Mesh[] = [];
    root.traverse((o) => {
      if ((o as THREE.Mesh).isMesh && rules[o.name]) found.push(o as THREE.Mesh);
    });
    for (const mesh of found) {
      const rule = rules[mesh.name]!;
      const parent = mesh.parent;
      if (!parent) continue;
      const tiles = (mesh as THREE.InstancedMesh).isInstancedMesh ? tileInstances(mesh as THREE.InstancedMesh, rule.tile) : tileTriangles(mesh, rule.tile);
      if (tiles.length > 1 || tiles[0] !== mesh) {
        parent.remove(mesh);
        parent.add(...tiles);
      }
      for (const t of tiles) this.add(t, rule);
    }
  }
}

/** How far the scenery's detail is drawn on a preset: less on the lowest scenery, more on the finest shadows. */
export function detailScale(g: { scenery: 'low' | 'high'; shadows: string }): number {
  if (g.scenery === 'low') return 0.6;
  return g.shadows === 'fine' ? 1.5 : 1;
}
