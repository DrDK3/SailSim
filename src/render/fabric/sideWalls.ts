import { STOREY, hash01, type P2 } from './streetFit';

/**
 * Gull Britannia: (sides; the owner, 25 Dec 2026, O-104) the few openings of a blank side wall: a wall the data calls a party
 * wall is drawn without a window, and where it stands clear of its neighbour (over a lower roof, across a gap) it was a cliff.
 * Such a wall has what an ordinary one has, by the house's number: a small sash to a floor at most, or the stairs' lights one
 * above another, a little light in the gable's head, now and then a window blocked long ago. A rule, not a record: no source
 * says what any one side wall had. Drawing only.
 *
 * The rule wants every roof of the town (what stands before the wall), so the builder (src/render/dart.ts) notes its blank
 * walls as it makes them and `planSides` is worked when the last house is up. An opening keeps CLEAR from a corner, from the
 * eaves or the verge over it, and from the neighbour's roof under it; it stands on the house's own storey lines; a wall under
 * LEAST_RUN has none; and a party wall between two houses of one height has nowhere clear, and so stays blank.
 *
 * To the shader a wall's openings go as two numbers: aFace.w = 1 + the first two (the second × 512) + 2^18 where a stack stands
 * at the gable, and aGround.z the last two (a blank wall has no doors there). aWall.w is seed / 200: under a half, so
 * no rows of windows. SIDES_GLSL takes them apart with these same figures.
 */

/** An opening's distance from a corner, an eaves, a verge and a neighbour's roof, at least (m). */
export const CLEAR = 0.6;
/** Over the ground outside, at least (m), and off the middle of its own gable's chimney breast. */
const OVER_GROUND = 1.0;
export const LEAST_RUN = 3;
/** Off a chimney breast's middle (it is 1.2 m wide: facade.ts), and off a neighbour's stack before the wall (m). */
const OFF_BREAST = 0.78;
const OFF_STACK = 0.85;
/** Another building's roof nearer than this before the wall covers it (m). */
export const REACH_M = 1.2;
/** The places along a run. */
export const PLACES = 16;
export const MOST = 4;
/** A wall this long and more is a block's, and has its openings in as many parts (m). */
export const PART_M = 14;

export const SIDE = { sash: 0, stair: 1, attic: 2, blocked: 3 } as const;
/** Half widths (m), and sill and head: shares of a storey over the floor (the stairs' from half a floor down), or storey units over the eaves in a gable's head. */
export const SIDE_FORM = {
  half: [0.36, 0.42, 0.3, 0.4],
  sill: [0.24, -0.32, 0.2, 0.22],
  head: [0.595, 0.3, 0.95, 0.595],
} as const;

export interface SideOpening {
  kind: number;
  floor: number;
  place: number;
}
export const packOpening = (o: SideOpening): number => o.place + PLACES * (o.floor + 8 * o.kind);
export const unpackOpening = (x: number): SideOpening => ({ place: x % PLACES, floor: Math.floor(x / PLACES) % 8, kind: Math.floor(x / (PLACES * 8)) });
export function packSides(os: readonly SideOpening[], stack: boolean): { face: number; gnd: number } {
  const x = (k: number) => (os[k] ? packOpening(os[k]!) : 0);
  return { face: 1 + x(0) + 512 * x(1) + (stack ? 2 ** 18 : 0), gnd: x(2) + 512 * x(3) };
}
export function unpackSides(face: number, gnd: number): SideOpening[] {
  const f = Math.round(face) - 1;
  const g = Math.round(gnd);
  return [f % 512, Math.floor(f / 512) % 512, g % 512, Math.floor(g / 512) % 512].filter((x) => x > 0).map(unpackOpening);
}

/** Where an opening is: along the run (m), its sill and head in storey units over the datum (aWall.y). */
export function sideBox(o: SideOpening, runLen: number, zTop: number): { a: number; b: number; sill: number; head: number } {
  const c = ((o.place + 0.5) / PLACES) * runLen;
  const h = SIDE_FORM.half[o.kind]!;
  const y = (x: number) => (o.kind === SIDE.attic ? zTop + x : (o.floor + x) * STOREY);
  return { a: c - h, b: c + h, sill: y(SIDE_FORM.sill[o.kind]!), head: y(SIDE_FORM.head[o.kind]!) };
}

export interface BlankPiece {
  p0: P2;
  p1: P2;
  /** Along the run at p0 and p1 (m), and the wall's top there (m ODN). */
  u0: number;
  u1: number;
  top0: number;
  top1: number;
}
export interface BlankWall {
  /** The house's number and the run's. */
  key: number;
  num: number;
  runLen: number;
  datum: number;
  /** Storey units to a metre; the eaves in storey units over the datum (aWall.z). */
  scale: number;
  zTop: number;
  gable: boolean;
  stack: boolean;
  pieces: BlankPiece[];
  /** What it was given. */
  openings?: SideOpening[];
}

/** What stands before a wall: the highest roof over a point (m ODN), the ground there, and the stacks (their places and tops). */
export interface Before {
  roofAt(e: number, n: number): number;
  groundAt(e: number, n: number): number;
  stacks(e: number, n: number): readonly { at: P2; top: number }[];
}

/** The point of a run `u` along it and `out` before it, and the wall's top there; undefined where no wall is drawn. */
export function onWall(w: BlankWall, u: number, out: number): { e: number; n: number; top: number } | undefined {
  for (const p of w.pieces) {
    if (u < p.u0 - 1e-6 || u > p.u1 + 1e-6) continue;
    const l = p.u1 - p.u0;
    const f = (u - p.u0) / l;
    const d = [(p.p1[0] - p.p0[0]) / l, (p.p1[1] - p.p0[1]) / l] as const;
    // (The ring is counter-clockwise: outside is to the right.)
    return { e: p.p0[0] + d[0] * (u - p.u0) + d[1] * out, n: p.p0[1] + d[1] * (u - p.u0) - d[0] * out, top: p.top0 + (p.top1 - p.top0) * f };
  }
  return undefined;
}

/** Is there clear wall for the opening, CLEAR all round? */
export function sideClear(w: BlankWall, o: SideOpening, b: Before): boolean {
  const x = sideBox(o, w.runLen, w.zTop);
  if (x.a < CLEAR || x.b > w.runLen - CLEAR) return false;
  if (w.stack && Math.abs((x.a + x.b) / 2 - w.runLen / 2) < OFF_BREAST + (x.b - x.a) / 2) return false;
  const sill = w.datum + x.sill / w.scale;
  const head = w.datum + x.head / w.scale;
  const n = Math.ceil((x.b - x.a + 2 * CLEAR) / 0.4);
  for (let k = -2; k <= n; k++) {
    const u = k === -2 ? x.a : k === -1 ? x.b : x.a - CLEAR + ((x.b - x.a + 2 * CLEAR) * k) / n;
    const at = onWall(w, Math.min(w.runLen, Math.max(0, u)), 0);
    if (!at) return false;
    // Under a sloping verge the clear is measured over the opening itself; the run-in on each side only up to its head.
    const over = u < x.a - 0.05 || u > x.b + 0.05 ? 0.05 : CLEAR;
    if (at.top - head < over) return false;
    for (const d of [0.1, 0.45, 0.8, REACH_M]) {
      const q = onWall(w, Math.min(w.runLen, Math.max(0, u)), d)!;
      if (b.roofAt(q.e, q.n) > sill - CLEAR) return false;
    }
    const g = onWall(w, Math.min(w.runLen, Math.max(0, u)), 0.5)!;
    if (b.groundAt(g.e, g.n) > sill - OVER_GROUND) return false;
  }
  const c = onWall(w, (x.a + x.b) / 2, 0.4)!;
  return !b.stacks(c.e, c.n).some((s) => s.top > sill - 0.2 && Math.hypot(s.at[0] - c.e, s.at[1] - c.n) < OFF_STACK + (x.b - x.a) / 2);
}

/** The openings of a blank wall: at most one a floor and MOST in all. */
export function planSides(w: BlankWall, b: Before): SideOpening[] {
  if (w.runLen < LEAST_RUN) return [];
  // (Most party walls have a neighbour as tall all along: nowhere between its roof and this wall's top is there room for the least opening.)
  const least = 2 * CLEAR + 0.7 / w.scale;
  if (!Array.from({ length: PLACES }, (_, p) => onWall(w, ((p + 0.5) / PLACES) * w.runLen, 0.45)).some((q) => q && q.top - b.roofAt(q.e, q.n) > least)) return [];
  const h = (k: number) => hash01(w.key, 100 + k);
  const floors = Math.min(8, Math.max(1, Math.ceil(w.zTop / STOREY)));
  const known = new Map<number, boolean>();
  const clear = (o: SideOpening): boolean => {
    const k = packOpening(o);
    if (k === 0) return false;
    let r = known.get(k);
    if (r === undefined) known.set(k, (r = sideClear(w, o, b)));
    return r;
  };
  // The place nearest the one its number asks for.
  const nearest = (kind: number, floor: number, want: number, part = 0, of = 1): number => {
    for (let d = 0; d < PLACES; d++) for (const p of d ? [want - d, want + d] : [want]) if (p >= 0 && p < PLACES && Math.floor((p * of) / PLACES) === part && clear({ kind, floor, place: p })) return p;
    return -1;
  };
  const all = Array.from({ length: floors }, (_, k) => floors - 1 - k);
  const out: SideOpening[] = [];
  // A little light in the gable's head, beside the breast where there is one.
  if (w.gable && h(1) < 0.7) {
    const place = nearest(SIDE.attic, 0, h(2) < 0.5 ? PLACES / 2 - 1 : PLACES / 2);
    if (place >= 0) out.push({ kind: SIDE.attic, floor: 0, place });
  }
  const want = Math.floor(h(3) * PLACES);
  const stairs = h(4) < 0.42;
  const long = w.runLen >= 7;
  const taken = new Set<number>();
  let stairAt = -1;
  if (stairs) {
    // One column, as the stairs go up behind it.
    const count = (p: number) => all.filter((floor) => floor > 0 && clear({ kind: SIDE.stair, floor, place: p })).length;
    let best = 0;
    let col = -1;
    for (let d = 0; d < PLACES; d++) for (const p of d ? [want - d, want + d] : [want]) if (p >= 0 && p < PLACES && count(p) > best) [best, col] = [count(p), p];
    if (col >= 0) for (const floor of all) if (floor > 0 && out.length < MOST && clear({ kind: SIDE.stair, floor, place: col })) {
      out.push({ kind: SIDE.stair, floor, place: col });
      taken.add(floor);
      stairAt = col;
    }
    // A long wall's rooms have their own light, well along from the stairs.
    if (col >= 0 && !long) return out;
  }
  // Of a very long wall, a part for every PART_M: it is a block more than one house deep.
  const parts = Math.max(1, Math.floor(w.runLen / PART_M));
  const free = (kind: number, floor: number, place: number): boolean => {
    // Never beside another opening of its floor.
    const c = sideBox({ kind, floor, place }, w.runLen, w.zTop);
    return !out.some((o) => {
      const q = sideBox(o, w.runLen, w.zTop);
      return c.a < q.b + 0.9 && q.a < c.b + 0.9 && c.sill < q.head + 0.5 && q.sill < c.head + 0.5;
    });
  };
  for (let part = 0; part < parts; part++) {
    const other = Math.floor(((stairs && parts === 1 ? (want + PLACES / 2) % PLACES : want) + part * PLACES) / parts);
    for (const floor of all) {
      if (out.length >= MOST) break;
      if (taken.has(floor) && Math.floor((stairAt * parts) / PLACES) === part && h(20 + floor) < 0.6) continue;
      if (h(30 + floor + 8 * part) > (long ? 0.85 : 0.55)) continue;
      const kind = h(40 + floor + 8 * part) < 0.18 ? SIDE.blocked : SIDE.sash;
      const place = nearest(kind, floor, other, part, parts);
      if (place < 0 || !free(kind, floor, place)) continue;
      out.push({ kind, floor, place });
    }
  }
  // A wall with room for one and none by the draw has one after all, four times in five.
  if (!out.length && h(5) < 0.8) {
    for (const [kind, floor] of [...all.map((x) => [SIDE.sash, x] as const), [SIDE.attic, 0] as const, ...all.filter((x) => x > 0).map((x) => [SIDE.stair, x] as const)]) {
      const place = nearest(kind, floor, want);
      if (place >= 0) return [{ kind, floor, place }];
    }
  }
  return out;
}

/** The roofs of the built town, looked up by a point: triangles in the plan (e, n) with their heights. */
export class RoofIndex implements Before {
  private readonly cells = new Map<number, number[]>();
  private readonly tris: number[] = [];
  private readonly wanted = new Set<number>();
  private readonly stackCells = new Map<number, { at: P2; top: number }[]>();
  private static readonly CELL = 4;
  constructor(readonly groundAt: (e: number, n: number) => number) {}
  private static key(e: number, n: number): number {
    return Math.floor(e / RoofIndex.CELL) * 65536 + Math.floor(n / RoofIndex.CELL);
  }
  /** Only the roofs before the given walls are kept. */
  want(walls: readonly BlankWall[]): void {
    for (const w of walls) for (let u = 0; u <= w.runLen + 0.7; u += 0.7) for (const d of [0, REACH_M]) {
      const q = onWall(w, Math.min(u, w.runLen), d);
      if (q) for (const x of [-1, 1]) for (const y of [-1, 1]) this.wanted.add(RoofIndex.key(q.e + x, q.n + y));
    }
  }
  add(a: readonly number[], b: readonly number[], c: readonly number[]): void {
    const C = RoofIndex.CELL;
    const [e0, e1] = [Math.min(a[0]!, b[0]!, c[0]!), Math.max(a[0]!, b[0]!, c[0]!)];
    const [n0, n1] = [Math.min(a[1]!, b[1]!, c[1]!), Math.max(a[1]!, b[1]!, c[1]!)];
    let id = -1;
    for (let x = Math.floor(e0 / C); x <= Math.floor(e1 / C); x++) for (let y = Math.floor(n0 / C); y <= Math.floor(n1 / C); y++) {
      const k = x * 65536 + y;
      if (!this.wanted.has(k)) continue;
      if (id < 0) {
        id = this.tris.length;
        this.tris.push(a[0]!, a[1]!, a[2]!, b[0]!, b[1]!, b[2]!, c[0]!, c[1]!, c[2]!);
      }
      const l = this.cells.get(k);
      if (l) l.push(id);
      else this.cells.set(k, [id]);
    }
  }
  /** Something drawn by a file of its own: its whole outline to a height. */
  addBlock(r: readonly P2[], top: number, triangles: readonly (readonly number[])[]): void {
    for (const t of triangles) {
      const [a, b, c] = t.map((i) => [r[i]![0], r[i]![1], top]) as [number[], number[], number[]];
      this.add(a, b, c);
    }
  }
  addStack(at: P2, top: number): void {
    for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) {
      const k = RoofIndex.key(at[0] + x * RoofIndex.CELL, at[1] + y * RoofIndex.CELL);
      const l = this.stackCells.get(k);
      if (l) l.push({ at, top });
      else this.stackCells.set(k, [{ at, top }]);
    }
  }
  stacks(e: number, n: number): readonly { at: P2; top: number }[] {
    return this.stackCells.get(RoofIndex.key(e, n)) ?? [];
  }
  roofAt(e: number, n: number): number {
    let best = -Infinity;
    const T = this.tris;
    for (const i of this.cells.get(RoofIndex.key(e, n)) ?? []) {
      const [ax, ay, bx, by, cx, cy] = [T[i]!, T[i + 1]!, T[i + 3]!, T[i + 4]!, T[i + 6]!, T[i + 7]!];
      const d = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy);
      if (Math.abs(d) < 1e-9) continue;
      const l1 = ((by - cy) * (e - cx) + (cx - bx) * (n - cy)) / d;
      const l2 = ((cy - ay) * (e - cx) + (ax - cx) * (n - cy)) / d;
      const l3 = 1 - l1 - l2;
      if (l1 < -1e-6 || l2 < -1e-6 || l3 < -1e-6) continue;
      best = Math.max(best, l1 * T[i + 2]! + l2 * T[i + 5]! + l3 * T[i + 8]!);
    }
    return best;
  }
}

const f = (x: number) => (Number.isInteger(x) ? x.toFixed(1) : String(+x.toFixed(4)));
const pick = (k: string, v: readonly number[]) => `(${k} < 0.5 ? ${f(v[0]!)} : ${k} < 1.5 ? ${f(v[1]!)} : ${k} < 2.5 ? ${f(v[2]!)} : ${f(v[3]!)})`;

/**
 * GLSL (the wall's block, after its rows of windows): the one opening of a blank wall this pixel is at, set back, silled and
 * shaded as the sashes are (depth.ts), and left to the same glass, curtains and light. No derivative is taken inside.
 */
export const SIDES_GLSL = (frontSash: string) => /* glsl */ `
          if (sided && sideOps + sideOps2 > 0.5) {
            float sNear = 0.6;
            vec4 sOp = vec4(0.0);
            vec2 sY = vec2(0.0);
            for (int i = 0; i < ${MOST}; i++) {
              float op = i == 0 ? mod(sideOps, 512.0) : i == 1 ? floor(sideOps / 512.0) : i == 2 ? mod(sideOps2, 512.0) : floor(sideOps2 / 512.0);
              if (op < 0.5) continue;
              float sPlace = mod(op, ${f(PLACES)});
              float sFloor = mod(floor(op / ${f(PLACES)}), 8.0);
              float sKind = floor(op / ${f(PLACES * 8)});
              float sHalf = ${pick('sKind', SIDE_FORM.half)};
              vec2 y2 = vec2(${pick('sKind', SIDE_FORM.sill)}, ${pick('sKind', SIDE_FORM.head)});
              y2 = sKind > 1.5 && sKind < 2.5 ? y2 + vWall.z : (y2 + sFloor) * ${f(STOREY)};
              float sx = vWall.x - (sPlace + 0.5) / ${f(PLACES)} * wallLen;
              float d = max(abs(sx) - sHalf, max(y2.x - storeyY, storeyY - y2.y));
              if (d < sNear) { sNear = d; sOp = vec4(sx, sHalf, sKind, sFloor + 8.0 * sPlace); sY = y2; }
            }
            if (sNear < 0.6) {
              vec2 sq = vec2(sOp.x, storeyY);
              float sh = sOp.y;
              float holeS = aaLine(sq.x, -sh, sh, wx) * aaLine(sq.y, sY.x, sY.y, wy);
              // The glass, the curtains and the sun below are told of it as of any window.
              bay = 20.0 + sOp.w;
              storey = 1.0;
              fu = sq.x * inv.x + 0.5;
              fv = storeyY * inv.y;
              r = vec4(0.5 - sh * inv.x, 0.5 + sh * inv.x, sY.x * inv.y, sY.y * inv.y);
              bool hungS = fin > 2.5 && fin < 3.5 || fin > 5.5 && fin < 6.5;
              if (sOp.z > 2.5) {
                blocked = holeS * near;
              } else {
                vec2 sg = sq;
#ifndef FAB_LOW
                sg -= vO * dp * near;
#endif
                gP = vec2(sg.x * inv.x + 0.5, sg.y * inv.y);
                inWin = holeS;
                inSash = min(holeS, aaLine(sg.x, -sh, sh, wx) * aaLine(sg.y, sY.x, sY.y, wy));
                float fwS = ${frontSash};
                float inner = aaLine(sg.x, -sh + fwS, sh - fwS, wx) * aaLine(sg.y, sY.x + fwS, sY.y - fwS, wy);
                float sMid = mix(sY.x, sY.y, 0.52);
                float sBars = aaLine(sg.y, sMid - 0.02, sMid + 0.02, wy);
                // The stairs' light is a taller one of small panes; the others a sash of two or four.
                if (sOp.z > 0.5 && sOp.z < 1.5) {
                  sBars = max(aaLine(sg.x, -0.012, 0.012, wx), aaLine(fract((sg.y - sY.x) / (sY.y - sY.x) * 4.0), 0.0, 0.055, wy * 4.0 / (sY.y - sY.x)));
                } else if (fract(seed * 0.77) < 0.6) sBars = max(sBars, aaLine(sg.x, -0.012, 0.012, wx));
                glass = min(inner, inSash) * (1.0 - sBars);
                frame = max(inSash - glass, 0.0);
                cheek = max(inWin - inSash, 0.0) * near;
                cheekSun = abs(sg.x) > sh ? 0.8 * clamp(-sign(sg.x) * sO.x, 0.0, 1.25) : sg.y < sY.x ? 0.8 * clamp(sO.y, 0.0, 1.25) : 0.0;
                cheekTone = sg.y > sY.y ? 0.55 : 0.9;
                vec2 sl = sg + sO * dp;
                openSun = inBox(sl, vec2(-sh, sY.x), vec2(sh, sY.y), vec2(wx, wy) + 0.02);
              }
              // A sill, and on hung slate a painted lining the slates are cut to.
              sillBand = aaLine(sq.x, -sh - 0.07, sh + 0.07, wx) * aaLine(sq.y, sY.x - 0.09, sY.x, wy) * (sOp.z > 2.5 ? 0.0 : 1.0);
              if (hungS && sOp.z < 2.5) sillBand = max(sillBand, aaLine(sq.x, -sh - 0.075, sh + 0.075, wx) * aaLine(sq.y, sY.x - 0.09, sY.y + 0.085, wy) - holeS);
              facSun *= 1.0 - 0.9 * near * aaLine(sq.x, -sh - 0.07, sh + 0.07, wx) * aaLine(sq.y, sY.x - 0.09 - max(sO.y, 0.0) * 0.07, sY.x - 0.09, wy) * (sOp.z > 2.5 ? 0.0 : 1.0);
            }
          }`;
