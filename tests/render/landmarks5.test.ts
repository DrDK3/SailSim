/**
 * Graphics tranche 5: the landmarks. Footprints that hold several buildings are split along their length (the
 * Ferry Boat Inn and its neighbours are one OSM outline), each new landmark is matched to its outline, the café that
 * has no outline at Dittisham is placed on its shore, and every one of the eleven named landmarks is listed with
 * what it is built from and what it is not.
 */
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Kit, LANDMARKS, buildExtra, insideRing, landmarkFor, partsOf, sliceRing } from '../../src/render/landmarks';
import { BESPOKE_MODELS, LANDMARK_NOTES } from '../../src/render/landmarkNotes';
import { ANCHORSTONE, buildAnchorstone, buildFerryBoatInnSign } from '../../src/render/dittisham';
import { DARTHAVEN_YARD, buildDarthavenYard } from '../../src/render/darthaven';
import type { DartFeatures } from '../../src/app/geoLoader';

const features = JSON.parse(readFileSync(new URL('../../public/geo/features.json', import.meta.url), 'utf8')) as DartFeatures;

const area = (r: readonly (readonly [number, number])[]) => {
  let a = 0;
  for (let i = 0; i < r.length; i++) a += r[i]![0] * r[(i + 1) % r.length]![1] - r[(i + 1) % r.length]![0] * r[i]![1];
  return Math.abs(a) / 2;
};
const centroid = (r: readonly (readonly [number, number])[]): [number, number] => [r.reduce((s, p) => s + p[0], 0) / r.length, r.reduce((s, p) => s + p[1], 0) / r.length];
const footprintOf = (id: string) => {
  const spec = LANDMARKS.find((l) => l.id === id)!;
  return { spec, b: features.buildings.find((b) => insideRing(b.r, spec.at[0], spec.at[1]))! };
};

describe('graphics tranche 5: footprints holding several buildings', () => {
  it('slices of a ring add up to it, on any axis and for a concave ring', () => {
    const L: [number, number][] = [[0, 0], [20, 0], [20, 6], [8, 6], [8, 14], [0, 14]];
    for (const axis of [0, 30, 90, 157]) {
      const t = (axis * Math.PI) / 180;
      const as = L.map((p) => p[0] * Math.sin(t) + p[1] * Math.cos(t));
      const lo = Math.min(...as);
      const hi = Math.max(...as);
      let sum = 0;
      for (let k = 0; k < 5; k++) sum += area(sliceRing(L, axis, lo + ((hi - lo) * k) / 5, lo + ((hi - lo) * (k + 1)) / 5));
      expect(sum, `axis ${axis}`).toBeCloseTo(area(L), 6);
    }
  });

  it('the Quay terrace is three houses, the Ferry Boat Inn at the south end by the photographs\' references', () => {
    const { spec, b } = footprintOf('dittisham-quay-terrace');
    const parts = partsOf(spec, b.r, spec.heights!.base);
    expect(parts.map((p) => p.spec.id.split(':')[1])).toEqual(['ferry-boat-inn', 'stone-house', 'cream-house']);
    expect(parts.reduce((s, p) => s + area(p.ring), 0)).toBeCloseTo(area(b.r), 4);
    const [pub, stone, cream] = parts.map((p) => centroid(p.ring));
    // South to north along the shore.
    expect(pub![1]).toBeLessThan(stone![1]);
    expect(stone![1]).toBeLessThan(cream![1]);
    // Geograph's pictures titled for the pub reference (-1600 ± 10, 3802 ± 10): the pub's part is the nearest.
    const d = (c: [number, number]) => Math.hypot(c[0] + 1600, c[1] - 3802);
    expect(d(pub!)).toBeLessThan(15);
    expect(d(pub!)).toBeLessThan(d(stone!));
    // Pink, and drawn with the terrace's heights and a ridge along the shore.
    expect(parts[0]!.spec.walls).toBe(0xe3a2bd);
    expect(parts[0]!.spec.heights).toEqual({ base: 3.2, eaves: 11.0, top: 13.5 });
    expect(parts[0]!.spec.ridgeDeg).toBeCloseTo(157, 0);
    // Its extras: the bar's bay on the river front, and a stack.
    const kit = new Kit();
    for (const x of parts[0]!.spec.extras!(3.2, 13.5, parts[0]!.ring)) buildExtra(kit, x);
    expect(kit.pos.length).toBeGreaterThan(0);
  });

  it("St Petrox's aisles are slices across its length, each with a ridge on the long axis", () => {
    const { spec, b } = footprintOf('st-petrox');
    const parts = partsOf(spec, b.r, b.b);
    expect(parts).toHaveLength(3);
    expect(parts.reduce((s, p) => s + area(p.ring), 0)).toBeCloseTo(area(b.r), 4);
    for (const p of parts) expect(p.spec.ridgeDeg).toBe(parts[0]!.spec.ridgeDeg);
    // Exactly one part carries the tower.
    expect(parts.filter((p) => p.spec.extras).length).toBe(1);
  });
});

describe('graphics tranche 5: the new landmarks', () => {
  it('each new landmark lies in its own footprint; Greenway and its boathouse are the outlines OSM names', () => {
    const ids = ['dittisham-quay-terrace', 'dittisham-quay-cottages', 'dittisham-gothic-house', 'greenway-house', 'greenway-boathouse', 'darthaven-chandlery', 'darthaven-office'];
    const rings = new Set<unknown>();
    for (const id of ids) {
      const hits = features.buildings.filter((b) => insideRing(b.r, LANDMARKS.find((l) => l.id === id)!.at[0], LANDMARKS.find((l) => l.id === id)!.at[1]));
      expect(hits, id).toHaveLength(1);
      expect(landmarkFor(hits[0]!.r)?.id, id).toBe(id);
      rings.add(hits[0]);
    }
    expect(rings.size).toBe(ids.length);
    expect(footprintOf('greenway-house').b.n).toBe('Greenway House');
    expect(footprintOf('greenway-boathouse').b.n).toBe('Boat House');
  });

  it('Greenway House: a three-storey block between single-storey colonnades on its long south front', () => {
    const { spec, b } = footprintOf('greenway-house');
    const parts = partsOf(spec, b.r, spec.heights!.base);
    expect(parts.map((p) => p.spec.id.split(':')[1])).toEqual(['west-colonnade', 'house', 'east-colonnade']);
    const [w, house, e] = parts;
    expect(house!.spec.heights!.top - house!.spec.heights!.base).toBeGreaterThan(10);
    expect(w!.spec.heights!.top - w!.spec.heights!.base).toBeLessThan(6);
    expect(e!.spec.heights!.top - e!.spec.heights!.base).toBeLessThan(6);
    // Columns on each colonnade (a portico) and at the door.
    for (const p of parts) {
      const xs = p.spec.extras!(p.spec.heights!.base, p.spec.heights!.top, p.ring);
      expect(xs.some((x) => x.kind === 'portico'), p.spec.id).toBe(true);
    }
  });

  it('the Anchorstone Café stands on the Dittisham shore near its photograph\'s reference, not in Dartmouth', () => {
    expect(Math.hypot(ANCHORSTONE.at[0] + 1579, ANCHORSTONE.at[1] - 3772)).toBeLessThan(15);
    const g = buildAnchorstone(() => 6);
    const box = new THREE.Box3().setFromObject(g);
    expect(box.isEmpty()).toBe(false);
    // Within 25 m of the reference, about a café's size.
    const c = box.getCenter(new THREE.Vector3());
    expect(Math.hypot(c.x + 1579, -c.z - 3772)).toBeLessThan(25);
    expect(box.max.x - box.min.x).toBeLessThan(20);
    // The deck follows the ground behind it, within limits (built into the slope).
    expect(box.max.y).toBeGreaterThan(6 + 2.5);
    // OSM's outline named for the café is in Dartmouth: it is left as an ordinary building, not this model.
    const osm = features.buildings.find((b) => b.n === 'Anchorstone Cafe');
    expect(osm).toBeDefined();
    expect(centroid(osm!.r)[1]).toBeLessThan(1000);
    expect(landmarkFor(osm!.r)).toBeUndefined();
  });

  it("the Ferry Boat Inn's board is on the pub's river front", () => {
    const sign = buildFerryBoatInnSign(features.buildings);
    expect(sign).toBeDefined();
    const plane = sign!.getObjectByName('ferry-boat-inn-sign-plane') as THREE.Mesh;
    expect(plane).toBeDefined();
    const p = plane.getWorldPosition(new THREE.Vector3());
    expect(Math.hypot(p.x + 1593, -p.z - 3814)).toBeLessThan(8);
    expect(p.y).toBeGreaterThan(3.2 + 4);
  });

  it("Dart Haven's yard: boats ashore and the hoist on the apron, clear of the sheds", () => {
    const yard = buildDarthavenYard(false);
    expect(yard.boats.size).toBe(DARTHAVEN_YARD.boats.length);
    const sheds = features.buildings.filter((b) => Math.hypot(centroid(b.r)[0] - 190, centroid(b.r)[1] - 240) < 60);
    for (const b of DARTHAVEN_YARD.boats) for (const s of sheds) expect(insideRing(s.r, b.at[0], b.at[1]), `${b.at}`).toBe(false);
    for (const s of sheds) expect(insideRing(s.r, DARTHAVEN_YARD.hoist.at[0], DARTHAVEN_YARD.hoist.at[1])).toBe(false);
  });
});

describe('graphics tranche 5: provenance', () => {
  it('lists the eleven named landmarks, each built from something and saying what it is not', () => {
    expect(LANDMARK_NOTES.map((l) => l.name)).toEqual([
      'Dartmouth Castle', 'Kingswear Castle', 'Dartmouth waterfront', 'Kingswear waterfront', 'Noss on Dart Marina', 'Dart Haven Marina', 'Sandquay',
      'Dittisham waterfront', 'Ferry Boat Inn', 'Anchorstone Café', 'Greenway House',
    ]);
    const ids = new Set<string>([...LANDMARKS.map((l) => l.id), ...BESPOKE_MODELS]);
    for (const l of LANDMARK_NOTES) {
      expect(l.models.length, l.name).toBeGreaterThan(0);
      for (const m of l.models) expect(ids.has(m), `${l.name}: ${m}`).toBe(true);
      expect(l.builtFrom.length, l.name).toBeGreaterThan(20);
      expect(l.isNot.length, l.name).toBeGreaterThan(20);
      // Nothing claims to be accurate.
      expect(`${l.builtFrom} ${l.isNot}`).not.toMatch(/\b(accurate|exact|precise|realistic|validated)\b/i);
    }
  });

  it('every landmark built or changed in tranche 5 says what it is not', () => {
    for (const id of ['dartmouth-castle', 'st-petrox', 'kingswear-castle', 'dittisham-quay-terrace', 'dittisham-quay-cottages', 'dittisham-gothic-house', 'greenway-house', 'greenway-boathouse', 'darthaven-chandlery', 'darthaven-office']) {
      expect(LANDMARKS.find((l) => l.id === id)?.isNot, id).toBeTruthy();
    }
  });
});
