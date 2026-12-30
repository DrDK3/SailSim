import * as THREE from 'three';
import { BerthedFleet } from './berthed';
import { Kit } from './landmarks';

/**
 * Dart Haven Marina's boatyard (graphics tranche 5): boats ashore on stands on the apron between the quay and the
 * railway, and the blue travel hoist with a motor cruiser in its slings, as the Geograph photographs show the yard
 * (docs/SOURCES.md LM20–LM22). Where each boat stands, the boats themselves, and the hoist's size are estimates (E):
 * the photographs show a hoist and boats ashore there, not a plan of the yard.
 */
export const DARTHAVEN_YARD = {
  /** The apron's level (m ODN): the elevation grid there, about 3.6 m. */
  apronM: 3.6,
  hoist: { at: [196, 255] as [number, number], bearingDeg: 33, span: 7.4, length: 9.6, height: 8.4 },
  /** Boats ashore (local e, n; heading deg; length m). The last is the one in the hoist's slings. */
  boats: [
    { at: [170.5, 208] as [number, number], headingDeg: 33, length: 10.5, kind: 'yacht' as const },
    { at: [175, 220] as [number, number], headingDeg: 33, length: 9.4, kind: 'yacht' as const },
    { at: [177.5, 233] as [number, number], headingDeg: 213, length: 11, kind: 'motor' as const },
    { at: [196, 255] as [number, number], headingDeg: 33, length: 12.5, kind: 'motor' as const },
  ],
};

const HOIST_BLUE = 0x2c5e9e;
const STAND = 0x3a3d40;

export interface DarthavenYard {
  group: THREE.Group;
  boats: BerthedFleet;
}

/** The hoist, the stands and the boats ashore. The boats are a fleet of the berthed models raised onto the apron. */
export function buildDarthavenYard(low: boolean): DarthavenYard {
  const Y = DARTHAVEN_YARD;
  const group = new THREE.Group();
  group.name = 'darthaven-yard';
  const kit = new Kit();
  const h = Y.hoist;
  const t = (h.bearingDeg * Math.PI) / 180;
  const u: [number, number] = [Math.sin(t), Math.cos(t)];
  const v: [number, number] = [Math.cos(t), -Math.sin(t)];
  const at = (al: number, ac: number): [number, number] => [h.at[0] + u[0] * al + v[0] * ac, h.at[1] + u[1] * al + v[1] * ac];
  const g = Y.apronM;
  // Four legs on wheels, a box beam along each side at the top, one cross beam at the back: open at the front, so
  // the hoist can drive over a boat (as travel hoists are).
  for (const sl of [-1, 1]) {
    for (const sa of [-1, 1]) {
      const p = at((sl * h.length) / 2, (sa * h.span) / 2);
      kit.box(p[0], g + 0.9, p[1], 0.55, h.height - 0.9, 0.7, h.bearingDeg, HOIST_BLUE);
      kit.box(p[0], g + 0.3, p[1], 0.9, 0.6, 1.8, h.bearingDeg, HOIST_BLUE);
      for (const w of [-0.55, 0.55]) {
        const wp = at((sl * h.length) / 2 + w, (sa * h.span) / 2);
        kit.add(new THREE.CylinderGeometry(0.45, 0.45, 0.42, 12).rotateZ(Math.PI / 2), new THREE.Matrix4().compose(new THREE.Vector3(wp[0], g + 0.45, -wp[1]), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -t + Math.PI / 2), new THREE.Vector3(1, 1, 1)), 0x1b1c1e);
      }
    }
    const side = at(0, (sl * h.span) / 2);
    kit.box(side[0], g + h.height - 0.8, side[1], 0.6, 0.8, h.length + 0.7, h.bearingDeg, HOIST_BLUE);
    // The slings: straps from each side beam down under the hull, fore and aft.
    for (const al of [-2.4, 2.4]) {
      const sp = at(al, sl * (h.span / 2 - 0.4));
      kit.box(sp[0], g + 1.9, sp[1], 0.08, h.height - 2.7, 0.22, h.bearingDeg, 0x2a2a2a);
    }
  }
  const back = at(-h.length / 2, 0);
  kit.box(back[0], g + h.height - 0.8, back[1], h.span + 0.6, 0.8, 0.6, h.bearingDeg, HOIST_BLUE);
  // The driver's cab on the back corner.
  const cab = at(-h.length / 2 + 0.9, h.span / 2 + 0.2);
  kit.box(cab[0], g + 2.2, cab[1], 1.3, 1.6, 1.3, h.bearingDeg, 0x24292e);
  // Stands under the boats ashore: a keel block and a pair of props each side (dark steel).
  for (const b of Y.boats.slice(0, -1)) {
    const bt = (b.headingDeg * Math.PI) / 180;
    const bu: [number, number] = [Math.sin(bt), Math.cos(bt)];
    const bv: [number, number] = [Math.cos(bt), -Math.sin(bt)];
    const k = b.length / 10;
    kit.box(b.at[0], g, b.at[1], 0.5, 1.15, b.length * 0.5, b.headingDeg, 0x5b4a3a);
    for (const al of [-0.22, 0.22]) {
      for (const sa of [-1, 1]) {
        const p: [number, number] = [b.at[0] + bu[0] * al * b.length + bv[0] * sa * 1.45 * k, b.at[1] + bu[1] * al * b.length + bv[1] * sa * 1.45 * k];
        kit.box(p[0], g, p[1], 0.12, 1.55 * Math.max(1, k), 0.12, b.headingDeg, STAND);
        kit.box(p[0], g, p[1], 0.5, 0.06, 0.5, b.headingDeg, STAND);
      }
    }
  }
  const mesh = kit.mesh('darthaven-yard-kit');
  mesh.castShadow = true;
  group.add(mesh);
  // The boats: the berthed models (their hulls draw 0.5 m below their waterline at 10 m), raised so that their
  // keels sit on the blocks (E).
  const boats = new BerthedFleet(Y.boats.length, low ? 150 : 300, 1500);
  boats.group.name = 'darthaven-boats-ashore';
  boats.group.position.y = g + 1.65;
  Y.boats.forEach((b, i) => boats.set(i, { n: b.at[1], e: b.at[0], heading: (b.headingDeg * Math.PI) / 180, length: b.length, kind: b.kind, seed: 11 + i * 5, visible: true }));
  group.add(boats.group);
  return { group, boats };
}
