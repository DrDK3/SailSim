import * as THREE from 'three';
import { Kit, buildExtra, landmarkFor, partsOf } from './landmarks';
import { buildFrontSign } from './signs';

/**
 * Dittisham's Quay beyond what the footprints give (graphics tranche 5).
 *
 * - The Ferry Boat Inn's name, gold on a dark board across its front between the first and second floors
 *   (Geograph LM3; docs/SOURCES.md).
 * - The Anchorstone Café, which has no outline in the OSM data at Dittisham: OSM's only "Anchorstone Cafe" outline is
 *   in Dartmouth, by the North Embankment (docs/LANDMARKS.md). It is placed from one Geograph photograph (LM9, whose
 *   subject reference is within 10 m of (−1579, 3772)): a timber café on the sea wall above the beach, a deck with a
 *   glass balustrade, tables with parasols, a white marquee beside it, and its name on a board on the wall below.
 *   Position, sizes and colours are estimates (E).
 */
export const ANCHORSTONE = {
  /** The middle of the deck's back edge (local e, n). */
  at: [-1569, 3779] as [number, number],
  /** The bearing the deck faces: out over the beach, square to the shore (E). */
  frontDeg: 67,
  deckDepth: 5,
  deckLength: 11,
};

const TIMBER = 0xa88f6e;
const ROOF = 0x55524e;

/** A roof slope: a slab `width` across and `len` along the bearing `alongDeg`, tilted up by `tilt` (rad) towards `side`. */
function slope(kit: Kit, mid: [number, number], y: number, alongDeg: number, len: number, width: number, tilt: number, side: 1 | -1, hex: number): void {
  const b = (alongDeg * Math.PI) / 180;
  // Across the ridge (to the right of the bearing).
  const ae = Math.cos(b);
  const an = -Math.sin(b);
  const off = (width / 2) * Math.cos(tilt) * side;
  const m = new THREE.Matrix4().compose(
    new THREE.Vector3(mid[0] + ae * off, y - (width / 2) * Math.sin(tilt), -(mid[1] + an * off)),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI - b, side * tilt, 'YXZ')),
    new THREE.Vector3(1, 1, 1),
  );
  kit.add(new THREE.BoxGeometry(width, 0.14, len), m, hex);
}

/** The café, its deck and marquee, and its board (one merged mesh and one sign). */
export function buildAnchorstone(groundAt: (e: number, n: number) => number): THREE.Group {
  const group = new THREE.Group();
  group.name = 'anchorstone-cafe';
  const kit = new Kit();
  const { at, frontDeg, deckDepth, deckLength } = ANCHORSTONE;
  const f = (frontDeg * Math.PI) / 180;
  const v: [number, number] = [Math.sin(f), Math.cos(f)];
  // Along the shore: a→b runs so that the deck lies to its right (outward).
  const u: [number, number] = [-v[1], v[0]];
  const p = (along: number, out: number): [number, number] => [at[0] + u[0] * along + v[0] * out, at[1] + u[1] * along + v[1] * out];
  // The deck at the ground's height under the café behind it (the café is built into the slope), its front carried
  // down to the beach as the sea wall.
  const kioskMid = p(0, -2.4);
  const deckM = Math.min(8, Math.max(4.5, groundAt(kioskMid[0], kioskMid[1])));
  const alongDeg = (Math.atan2(u[0], u[1]) * 180) / Math.PI;
  const half = deckLength / 2;
  buildExtra(kit, { kind: 'terrace', a: p(half, 0), b: p(-half, 0), floorM: deckM, depth: deckDepth, tables: 4, glass: true, downToM: 0.3, deck: 0x8e7656 });
  // The café: weatherboarded timber under a slate-grey gable roof, its long side to the deck, with a glazed front.
  const kw = 7;
  const kd = 4.6;
  const kh = 2.7;
  kit.box(kioskMid[0], deckM - 0.4, kioskMid[1], kd, kh + 0.4, kw, alongDeg, TIMBER);
  const glass = p(0, -0.05);
  kit.box(glass[0], deckM + 0.5, glass[1], 0.08, 1.6, kw - 1.6, alongDeg, 0x26313a);
  const tilt = 0.5;
  slope(kit, kioskMid, deckM + kh + (kd / 2) * Math.tan(tilt) + 0.1, alongDeg, kw + 0.6, kd / 2 / Math.cos(tilt) + 0.35, tilt, 1, ROOF);
  slope(kit, kioskMid, deckM + kh + (kd / 2) * Math.tan(tilt) + 0.1, alongDeg, kw + 0.6, kd / 2 / Math.cos(tilt) + 0.35, tilt, -1, ROOF);
  // Gable ends: a triangle at each end of the roof, in the timber's colour.
  for (const s of [-1, 1] as const) {
    const g = p((s * kw) / 2, -2.4);
    const tri = new THREE.BufferGeometry();
    const rise = (kd / 2) * Math.tan(tilt);
    tri.setAttribute('position', new THREE.Float32BufferAttribute([-kd / 2, 0, 0, kd / 2, 0, 0, 0, rise, 0, kd / 2, 0, 0, -kd / 2, 0, 0, 0, rise, 0], 3));
    const m = new THREE.Matrix4().compose(new THREE.Vector3(g[0], deckM + kh, -g[1]), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI - (alongDeg * Math.PI) / 180 + Math.PI / 2, 0)), new THREE.Vector3(1, 1, 1));
    kit.add(tri, m, TIMBER);
  }
  // The white marquee on the deck's south end: a tent with a pyramid top (LM9).
  const tent = p(-half + 2.4, 2.3);
  kit.box(tent[0], deckM, tent[1], 3.8, 2.2, 3.8, alongDeg, 0xf2f1ec);
  const cone = new THREE.ConeGeometry(2.8, 1.3, 4, 1).rotateY(Math.PI / 4);
  kit.add(cone, new THREE.Matrix4().compose(new THREE.Vector3(tent[0], deckM + 2.85, -tent[1]), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), (-alongDeg * Math.PI) / 180), new THREE.Vector3(1, 1, 1)), 0xf6f5f1);
  group.add(kit.mesh('anchorstone-cafe-body'));
  // The name on a white board on the sea wall below the deck's rail, dark letters (LM9).
  const wall: [number, number][] = [p(-half, 0), p(half, 0), p(half, deckDepth), p(-half, deckDepth)];
  const ccw = (() => {
    let a = 0;
    for (let i = 0; i < 4; i++) a += wall[i]![0] * wall[(i + 1) % 4]![1] - wall[(i + 1) % 4]![0] * wall[i]![1];
    return a >= 0 ? wall : [...wall].reverse();
  })();
  group.add(buildFrontSign('anchorstone-sign', ccw, { text: 'Anchorstone Café', y: deckM - 0.85, faceDeg: frontDeg, width: 4.2, height: 0.62, fg: '#26323c', bg: '#f4f3ee', font: '700 80px Georgia, "Times New Roman", serif' }));
  return group;
}

/** The Ferry Boat Inn's name board, on the pub's part of the Quay terrace's outline (src/render/landmarks.ts). */
export function buildFerryBoatInnSign(buildings: readonly { r: readonly (readonly [number, number])[]; b: number }[]): THREE.Object3D | undefined {
  for (const bd of buildings) {
    const spec = landmarkFor(bd.r);
    if (spec?.id !== 'dittisham-quay-terrace') continue;
    const base = spec.heights?.base ?? bd.b;
    const pub = partsOf(spec, bd.r, base).find((x) => x.spec.id.endsWith(':ferry-boat-inn'));
    if (!pub) return undefined;
    let a = 0;
    const r = pub.ring;
    for (let i = 0; i < r.length; i++) a += r[i]![0] * r[(i + 1) % r.length]![1] - r[(i + 1) % r.length]![0] * r[i]![1];
    const ccw = a >= 0 ? r : [...r].reverse();
    return buildFrontSign('ferry-boat-inn-sign', ccw, { text: 'FERRY BOAT INN', y: base + 5.4, faceDeg: 67, width: 4.4, height: 0.6, fg: '#d8b24c', bg: '#1f2622' });
  }
  return undefined;
}
