import { rubbleGlsl } from '../ground67/grain'; // Gull Britannia: (groundeye)
import { PATINA_PARS_GLSL, patinaUniforms } from '../patina'; // Gull Britannia: (patina)
import * as THREE from 'three';
import { streetSides, streetWalling, type StreetLine } from './streets67'; // Gull Britannia: (storeys)
import { BUMP_GLSL } from '../bump';
import { BAY, STOREY, hash01 } from './streetFit';
import { BAYS_GLSL } from './bays';
import { GOODS_DEPTH, GOODS_SLIDE, GOODS_WIDE, goodsAtlas } from './goods';
import { DOOR_CARD_SLOT, DOOR_CARDS, SHOP_LAMP_GLSL, SHOP_LIGHT, SHOP_PANE_GLSL, SHOP_PARS_GLSL, SHOP_SLANT } from './shopWindow';
import { DEPTH, DEPTH_PARS_GLSL, FRAME_GLSL, MIRROR_GLSL, SUN_GLSL } from './depth'; // Gull Britannia: (houses)
import { SIDES_GLSL } from './sideWalls'; // Gull Britannia: (sides)
import { ROOF_GLSL, ROOF_PARS_GLSL } from './roofs';
import { flatRelief } from './leadFlat'; // Gull Britannia: (leads)
import { LARDER, PEAK, PLAN_GLSL } from './wallPlan';
import { NEAR, NEAR_RANGE } from './nearPlan'; // Gull Britannia: (houses2)
import { FADE_M, NEAR_LOW_REACH } from './nearThings';

/**
 * The town's buildings as Dartmouth and Kingswear looked in June 1967 (docs/1967/fabric.md): the finishes (painted
 * render, roughcast, bare rubble, slate-hanging, brick), the 1967 palette, and the facades drawn per fragment from
 * each wall's coordinates: sash windows with glazing bars, sills and reveals; doors with fanlights and steps;
 * shopfronts with stall risers, plate glass, a fascia with plain trade lettering and a rolled blind; quoins, string
 * courses, plinths and rusticated ground floors; gable ends with a chimney breast; weathering under sills and eaves.
 * One material for every building (src/render/dart.ts merges them into a few meshes); variation by a fixed hash of
 * each building, never Math.random.
 *
 * Attributes per vertex (set by src/render/dart.ts):
 *   aWall   (u along the wall's run m (src/render/fabric/bays.ts), height above the datum in storey units·2.8, wall top
 *            likewise, style + seed/100)
 *   aGround (ground the wall faces rel. datum, its slope along the wall, door bits: bit bay + 1)
 *   aFace   (finish, flags, the run's length m, trade: 0 none, else the fascia's word + 1; Gull Britannia: (houses) below
 *            0, −the plan of the wall's stairs' windows, larder, pipes and gable: wallPlan.ts)
 * The windows are set out on whole bays fitted to each run (bays.ts): no window is cut by a corner.
 * Gull Britannia: (houses) what is set back or stands out and its shade: depth.ts. Roofs carry their covering and their ends
 * in the same attributes (roofs.ts), with aWall.z and aWall.w zero.
 */

/** Wall finishes (aFace.x). */
export const FINISH = { paint: 0, roughcast: 1, rubble: 2, slate: 3, brick: 4, stucco: 5, slateAbove: 6, /** Gull Britannia: (groundeye) a church's rubble (ground67/grain.ts rubbleWall). */ masonry: 7 } as const;
/** Facade flags (bits of aFace.y). */
// Gull Britannia: (churches) noBoard: a stone church or chapel, with no painted board along its eaves.
export const FLAG = { quoins: 1, strings: 2, rustic: 4, plinth: 8, gable: 16, street: 32, sixPane: 64, darkJoinery: 128, sooty: 256, noBoard: 512, riverWall: 1024, /** Gull Britannia: (storeys) the makes of a street's line (streets67.ts): a back lane's cottage, a plain front of the 1950s, and a brick front's heads of stone or yellow brick. */ cottage: 2048, plain: 4096, heads: 8192, /** Slates painted over; and slate-hanging at the second floor alone, with bands of shaped slates. */ limed: 16384, slateTop: 32768, /** SailSim: (today) replacement windows in the old openings: a white frame, a mullion and a transom, no glazing bars (today.ts). */ modern: 65536 } as const;

/** Plain trade lettering for fascias (rule 3: no brand, no person's name): src/render/fabric/shops.ts. */
export { TRADES } from './shops';
import { TRADES } from './shops';

/**
 * The shopping streets of 1967 (the research report's DHRG directory: Duke Street, Foss Street, Fairfax Place, the
 * Quay, Lower Street, Smith and Higher Streets, the foot of Victoria Road; Kingswear's Fore Street and the Square):
 * rough boxes round them (E).
 */
export function inShopStreets(e: number, n: number): boolean {
  return (e >= -440 && e <= -290 && n >= 180 && n <= 470) || (e >= 20 && e <= 180 && n >= -90 && n <= 40);
}

/** sRGB hex to linear RGB scaled to a painted wall's albedo (the sun, sky and environment light would drive it white). */
const lin = (hex: number, k = 1): [number, number, number] => {
  const c = new THREE.Color().setHex(hex, THREE.SRGBColorSpace);
  return [c.r * k, c.g * k, c.b * k];
};
const ALBEDO = 0.74;

/**
 * Wall colours of 1967 with their shares (docs/1967/fabric.md, "Walls"): mostly off-white, cream and grey render,
 * weathered; bare grey-brown rubble; a few pale washes; very little strong paint.
 * (limewash) The creams and the four washes hold a little more of their earth than they did, so that the river's air and a grey day leave
 * some of it: still pale, still about one front in eight, as the retouched card of the 1960s has them (cream, yellow, pink, a light blue).
 */
export const WALLS: { hex: number; w: number; finish: number }[] = [
  { hex: 0xe6e1d3, w: 9, finish: FINISH.paint },
  { hex: 0xddd6c4, w: 9, finish: FINISH.paint },
  { hex: 0xcfc3ab, w: 8, finish: FINISH.paint },
  { hex: 0xe2ddd0, w: 6, finish: FINISH.stucco },
  { hex: 0xe3d09f, w: 6, finish: FINISH.paint },
  { hex: 0xd6c194, w: 5, finish: FINISH.paint },
  { hex: 0xdbc89b, w: 4, finish: FINISH.stucco },
  { hex: 0xc4c1b8, w: 6, finish: FINISH.roughcast },
  { hex: 0xb4b1a8, w: 5, finish: FINISH.roughcast },
  { hex: 0xbdb9ae, w: 4, finish: FINISH.paint },
  { hex: 0x8c857a, w: 6, finish: FINISH.rubble },
  { hex: 0x7d776d, w: 5, finish: FINISH.rubble },
  { hex: 0x958a76, w: 4, finish: FINISH.rubble },
  { hex: 0xd8b3a4, w: 3, finish: FINISH.paint },
  { hex: 0xbcc8a6, w: 3, finish: FINISH.paint },
  { hex: 0xb8c3c6, w: 3, finish: FINISH.paint },
  { hex: 0xd6bd86, w: 3, finish: FINISH.paint },
  { hex: 0x8e4a3c, w: 2, finish: FINISH.brick },
  { hex: 0xdcd6c8, w: 5, finish: FINISH.slateAbove },
];
const WALL_SUM = WALLS.reduce((a, x) => a + x.w, 0);

/** Roofs: weathered blue-grey slate, a few plain clay tiles (docs/1967/fabric.md, "Roofs"). */
// Read under a blue sky, a bluish slate turns navy: kept near neutral, a little warm (the old palette's lesson).
// Gull Britannia: (limewash) eight greys a shade apart made one grey of a town of roofs seen from over it. A quarry a roof: the blue-grey of
// north Cornwall (two and a dark one), the heather and plum of north Wales, a green-grey, old slate bleached and lichened, and the neutral ones
// of before. (Every one keeps red under 1.4 times blue: over 1.5 is tile, src/render/dart.ts.)
const ROOFS = [0x4a4f56, 0x565b60, 0x3f4247, 0x5d524f, 0x4d4340, 0x545a4e, 0x676862, 0x6d6a5f, 0x4c4b48, 0x5c5a55, 0x3a3a3b, 0x52514d];
/** Red tile, "rare: fewer than one in twenty" (docs/1967/fabric.md, "Roofs"); an outline's under this, a terrace's one house in five. */
const TILED = 0.045;
const TILE = 0x8a5040;

/** The rubble and slate the finishes are drawn in (linear, albedo scaled): exposed side walls take these. */
export const STONE = lin(0x847d72, ALBEDO);
export const SLATE_WALL = lin(0x4b4f55, ALBEDO);

/** Gull Britannia: (the lead) a wall's paint from its sRGB colour, a roof of red tile, and a slate by a building's number (listed.ts). */
export const paintOf = (hex: number): [number, number, number] => lin(hex, ALBEDO);
export const TILE_ROOF = lin(TILE);
export const slateRoof = (num: number): [number, number, number] => lin(ROOFS[Math.floor(hash01(num, 3) * ROOFS.length)]!);

export interface FacadeChoice {
  /** Linear RGB, scaled to a wall's albedo. */
  wall: [number, number, number];
  roof: [number, number, number];
  finish: number;
  /** FLAG bits for the whole building (the street and gable bits are added per wall). */
  flags: number;
  /** What an exposed party wall or a plain side wall is finished in: its colour and finish. */
  side: { wall: [number, number, number]; finish: number };
  /** Gull Britannia: (storeys) an exposed gable's, where its street hangs it with slate and its other sides are not. */
  gable?: { wall: [number, number, number]; finish: number };
  /** Gull Britannia: (storeys) the seed of its windows and joinery (0 to 96), where a row shares one; else its number's. */
  seed?: number;
}

/** What `facadeFor` is told of a house. `street`: its street's line (streets67.ts), for a house nobody listed. */
export interface FacadeOf {
  storeys: number;
  shop: boolean;
  garage: boolean;
  street?: StreetLine;
  /** Gull Britannia: (sides) flat-topped: its walls are never hung with slate. */
  flat?: boolean;
}

/**
 * Gull Britannia: (sides) a street's line for a block with a flat top: its shares without hung slate. Slates were hung on old
 * framed and rubble houses, which had a roof over them; a flat-topped block hung from top to bottom read as a tower of slate.
 */
function unhung(line: StreetLine): StreetLine {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- SailSim: Gull Britannia names what it leaves out
  const { slate: _s, slateAbove: _a, ...walls } = line.walls ?? {};
  return { ...line, walls: line.walls && Object.keys(walls).length ? walls : undefined, sides: { slate: 0, rubble: line.sides?.rubble ?? 0 }, gables: undefined };
}

/** Gull Britannia: (storeys) brick of the terraces of about 1900 (upper Victoria Road): the palette's red and three of its neighbours. */
const BRICKS = [0x8e4a3c, 0x96523f, 0x84453a, 0x8a4f42];
/** The seeds that give a light eaves board and a sash of the middle width: a row of one design takes one of them (E). */
const ROW_SEEDS = Array.from({ length: 97 }, (_, i) => i).filter((s) => (s * 0.051) % 1 < 0.6 && Math.abs(((s * 0.37) % 1) - 0.5) < 0.06 && Math.abs(((s * 0.618) % 1) - 0.5) < 0.25);

/** Gull Britannia: (storeys) a palette colour of the given finishes, by weight and a hash (0 to 1). */
function paletteOf(finish: number, u: number): number {
  const of = WALLS.filter((x) => x.finish === finish);
  let pick = u * of.reduce((a, x) => a + x.w, 0);
  for (const x of of) if ((pick -= x.w) < 0) return x.hex;
  return of[of.length - 1]!.hex;
}

/**
 * Gull Britannia: (storeys) an ordinary house's walling by its street (docs/1967/buildings-record.md §2, R-20, R-21, R-69,
 * R-71): the finish by the street's shares, the colour from the palette of that finish by its own number, and how its
 * front is made. Its roof and its joinery are as they were.
 */
function streetFacade(base: FacadeChoice, idx: number, line: StreetLine, o: FacadeOf): FacadeChoice {
  const h = (k: number) => hash01(idx, k);
  const kind = o.garage ? undefined : streetWalling(line, idx);
  const row = line.make === 'row';
  let { finish, wall, flags } = base;
  const dressings = FLAG.quoins | FLAG.strings | FLAG.rustic;
  if (kind) {
    const tall = o.storeys >= 2;
    finish = kind === 'painted' ? FINISH.brick : kind === 'slateAbove' && !tall ? FINISH.paint : FINISH[kind];
    wall = lin(row ? 0xd9d3c6 : kind === 'brick' ? BRICKS[Math.floor(h(12) * BRICKS.length)]! : kind === 'rubble' || kind === 'roughcast' || kind === 'stucco' ? paletteOf(FINISH[kind], h(12)) : kind === 'slate' ? 0x4b4f55 : paletteOf(FINISH.paint, h(12)), ALBEDO);
    flags &= ~(dressings | FLAG.plinth);
    if (finish === FINISH.stucco) flags |= (h(4) < 0.7 ? FLAG.quoins : 0) | (h(5) < 0.6 ? FLAG.strings : 0) | (h(6) < 0.5 ? FLAG.rustic : 0);
    else if (finish === FINISH.paint && h(4) < 0.18) flags |= FLAG.quoins;
    if (row || (finish !== FINISH.rubble && finish !== FINISH.brick && h(7) < 0.75)) flags |= FLAG.plinth;
    if (finish === FINISH.brick) flags |= FLAG.heads;
  }
  if (line.make && !o.garage) {
    flags &= ~(dressings | FLAG.heads);
    if (line.make === 'cottage') flags |= FLAG.cottage | FLAG.plinth;
    else if (line.make === 'plain') flags = (flags & ~(FLAG.sixPane | FLAG.plinth)) | FLAG.plain;
    else flags &= ~(FLAG.sixPane | FLAG.darkJoinery);
  }
  const s = streetSides(line, idx);
  const as = finish === FINISH.slateAbove || finish === FINISH.stucco ? FINISH.paint : finish;
  const slate = { wall: SLATE_WALL, finish: FINISH.slate };
  const side = !line.sides ? base.side : s.side === 'slate' ? slate : s.side === 'rubble' ? { wall: STONE, finish: FINISH.rubble } : { wall, finish: as };
  return { ...base, wall, finish, flags, side, ...(s.gable === 'slate' ? { gable: slate } : {}), ...(row ? { seed: ROW_SEEDS[Math.floor(h(13) * ROW_SEEDS.length)]! } : {}) };
}

/** The facade of an ordinary town building, by a fixed hash of its index. */
export function facadeFor(idx: number, o: FacadeOf): FacadeChoice {
  let base = townFacade(idx, o);
  if (o.flat) base = { ...base, finish: base.finish === FINISH.slateAbove ? FINISH.paint : base.finish, side: base.side.finish === FINISH.slate ? { wall: base.wall, finish: base.finish === FINISH.slateAbove || base.finish === FINISH.stucco ? FINISH.paint : base.finish } : base.side };
  return o.street ? streetFacade(base, idx, o.flat ? unhung(o.street) : o.street, o) : base;
}

/** The town's own palette, for a house on no street of the table. */
function townFacade(idx: number, o: FacadeOf): FacadeChoice {
  const h = (k: number) => hash01(idx, k);
  let pick = h(1) * WALL_SUM;
  let w = WALLS[0]!;
  for (const x of WALLS) {
    pick -= x.w;
    if (pick < 0) {
      w = x;
      break;
    }
  }
  let finish = w.finish;
  // Slate above a ground floor needs two storeys; never a shop's or a garage's front.
  if (finish === FINISH.slateAbove && (o.storeys < 2 || o.shop || o.garage)) finish = FINISH.paint;
  const wall = finish === FINISH.slateAbove ? lin(w.hex, ALBEDO) : lin(w.hex, ALBEDO);
  const roof = lin(h(2) < TILED ? TILE : ROOFS[Math.floor(h(3) * ROOFS.length)]!);
  let flags = 0;
  if (finish === FINISH.stucco) flags |= (h(4) < 0.7 ? FLAG.quoins : 0) | (h(5) < 0.6 ? FLAG.strings : 0) | (h(6) < 0.5 ? FLAG.rustic : 0);
  else if (finish === FINISH.paint && h(4) < 0.18) flags |= FLAG.quoins;
  if (finish !== FINISH.rubble && finish !== FINISH.brick && h(7) < 0.75) flags |= FLAG.plinth;
  if (h(8) < 0.35) flags |= FLAG.sixPane;
  if (h(9) < 0.18) flags |= FLAG.darkJoinery;
  if (h(10) < 0.5) flags |= FLAG.sooty;
  // Side and back walls: the same render on most; bare rubble or slate-hanging on others (exposed gables, E).
  const s = h(11);
  const side = s < 0.55 || finish === FINISH.rubble || finish === FINISH.brick ? { wall, finish: finish === FINISH.slateAbove || finish === FINISH.stucco ? FINISH.paint : finish } : s < 0.8 ? { wall: STONE, finish: FINISH.rubble } : { wall: SLATE_WALL, finish: FINISH.slate };
  return { wall, roof, finish, flags, side };
}

/**
 * Gull Britannia: a house of a terrace that is drawn from one outline (terrace.ts). A terrace was built at one time,
 * so its houses share the terrace's walling, roof and dressings (the outline's own number); only a painted front's
 * colour is the house's own, taken from the paints of that finish. Without this a slate terrace had one roof of red
 * tile in it and one front of brick (lead, 4 Dec 2026).
 */
export function terraceFacadeFor(parent: number, own: number, o: FacadeOf, row: readonly number[] = [own]): FacadeChoice {
  const base0 = facadeFor(parent, o);
  // Gull Britannia (kingswear5): each house its own roof from the slate palette, by its own number: a terrace's houses
  // were re-slated one by one, and a terrace whose outline drew red tile had it on every house (3646 over Kingswear's
  // yard). Where the outline's roof is tile, one house in five keeps it.
  const base = { ...base0, roof: terraceRoof(parent, own) };
  if (base.finish === FINISH.rubble || base.finish === FINISH.brick || (own === parent && row.length < 2)) return base;
  const hex = rowPaint(row, row.indexOf(own), base.finish);
  if (hex === undefined) return base;
  const wall = lin(hex, ALBEDO);
  return { ...base, wall, side: base.side.wall === base.wall ? { ...base.side, wall } : base.side };
}

/** Gull Britannia: (blocks) what a paint of WALLS is called from across the river: off-white, cream, grey or a pale wash. */
const paintKind = (hex: number): number => {
  const [r, g, b] = [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
  return r - g > 30 ? 3 : r - b > 40 ? 1 : g > r || b > g || r - g > 18 ? 3 : r < 0xc8 ? 2 : 0;
};

/**
 * Gull Britannia: (blocks) the paint of the i-th house of a terrace, in `row`'s order: each house draws from the paints of
 * the terrace's finish by its own number, leaving out the last house's paint and, where the finish has other kinds, its
 * kind. Drawn one by one from ten creams and off-whites, a hillside row read as one long pale wall (sides).
 */
export function rowPaint(row: readonly number[], i: number, finish: number): number | undefined {
  const all = WALLS.filter((x) => x.finish === finish);
  if (all.length < 2 || i < 0) return undefined;
  let last: number | undefined;
  for (let k = 0; k <= i; k++) {
    const others = all.filter((x) => x.hex !== last);
    const unlike = last === undefined ? all : others.filter((x) => paintKind(x.hex) !== paintKind(last!));
    const from = unlike.length ? unlike : others;
    let pick = hash01(row[k]!, 1) * from.reduce((a, x) => a + x.w, 0);
    last = (from.find((x) => (pick -= x.w) < 0) ?? from[from.length - 1]!).hex;
  }
  return last;
}

/**
 * Gull Britannia (kingswear5): the roof of a terrace's house: a slate of the palette by the house's own number; red tile
 * only where the terrace's outline drew tile, and then on one house in five (by the house's number).
 */
export function terraceRoof(parent: number, own: number): [number, number, number] {
  const tiled = hash01(parent, 2) < TILED;
  if (tiled && hash01(own, 12) < 0.2) return lin(TILE);
  return lin(ROOFS[Math.floor(hash01(own, 3) * ROOFS.length)]!);
}

/** The fascia lettering: one word per cell, white on transparent, cells of 512 by 64 px, TRADE_COLS columns of sixteen. */
const TRADE_COLS = 3; // handoff: (trades2) two columns were full; the third holds the rest of the directory's trades
function tradeAtlas(): THREE.Texture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 512 * TRADE_COLS; // handoff: (trades2)
  c.height = 1024;
  const g = c.getContext('2d');
  if (!g) return null;
  g.clearRect(0, 0, c.width, c.height);
  g.fillStyle = '#fff';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  // Gull Britannia: (shopfronts) columns of sixteen words (shops.ts TRADES): word k at column k / 16, row k % 16.
  TRADES.forEach((t, i) => {
    // Spaced capitals, as a signwriter's. Gull Britannia: (signs) fitted as they are painted, hair spaces and all, or a
    // long word runs out of its cell into its neighbour's.
    const word = t.split('').join(String.fromCharCode(8202));
    let size = 46;
    g.font = `bold ${size}px Georgia, 'Times New Roman', serif`;
    while (g.measureText(word).width > 490 && size > 20) g.font = `bold ${--size}px Georgia, 'Times New Roman', serif`;
    g.fillText(word, 256 + 512 * Math.floor(i / 16), (i % 16) * 64 + 34);
  });
  // Gull Britannia: (vitrine) and the cards in the shops' doors, in the last cells of the sheet.
  g.font = 'bold 46px Arial, sans-serif';
  DOOR_CARDS.forEach((t, k) => {
    const i = DOOR_CARD_SLOT + k;
    g.fillText(t, 256 + 512 * Math.floor(i / 16), (i % 16) * 64 + 34, 490);
  });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.NoColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.anisotropy = 4;
  return tex;
}

const S = STOREY.toFixed(2);

const B = BAY.toFixed(2);

/**
 * Gull Britannia: (cinema) a wall's foot sees less of the sky than its eaves do: the houses across the way, the pavement and
 * whatever stands on it take their share. So the sky's light on a wall falls off towards the street, most in the last
 * hand's breadth, where wall and paving meet. The sun's light is not touched. Every preset; three smooth steps a pixel.
 */
// SailSim: softer than Gull Britannia's (0.66, 0.72): the owner chose a brighter, cleaner town (30 Dec 2026; E).
export const FOOT_SHADE = { street: 0.82, joint: 0.84 } as const;
const FOOT_SHADE_GLSL = /* glsl */ `
if (vWall.z > 0.0) reflectedLight.indirectDiffuse *= mix(${FOOT_SHADE.street.toFixed(2)}, 1.0, smoothstep(-0.5, 7.0, vWall.y)) * mix(${FOOT_SHADE.joint.toFixed(2)}, 1.0, smoothstep(-0.05, 0.45, vWall.y));
`;

/**
 * Gull Britannia: (limewash) how long ago a front was painted, by the house's seed (0 to 96): 0.05 this spring, 0.5 to 1 some
 * years since, up to 1.8 not since before the war. Not even: `fresh` of the houses are new, `old` of them long neglected, and the
 * rest between. Next-door numbers are far apart in it, so a row has all three. Every stain and flake is scaled by it, and so is
 * the paint's own lightness (`COAT_YEARS`), which is what tells from the river.
 */
export const COAT = { fresh: 0.24, old: 0.2 } as const;
export function coatAge(seed: number): number {
  const u = (seed * 0.387 + 0.21) % 1;
  if (u < COAT.fresh) return 0.05 + (0.13 * u) / COAT.fresh;
  if (u < 1 - COAT.old) return 0.5 + (0.5 * (u - COAT.fresh)) / (1 - COAT.old - COAT.fresh);
  return 1.3 + (0.5 * (u - 1 + COAT.old)) / COAT.old;
}
/**
 * What those years do to a painted front as a whole: lightness this spring (the palette's own, and no paler: a
 * white gull must stand out against it), at one (some ten years) and at the worst; and the
 * strength of its own colour, new and at the worst (lime and pigment wash out together; a new wash is the palette's, no stronger).
 */
export const COAT_YEARS = { light: [1, 0.87, 0.64], colour: [1.15, 0.85] } as const;
/** A painted front's colour (linear) after its years: the shader's rule, for tests. */
export function yearsOf(c: readonly [number, number, number], age: number): [number, number, number] {
  const mix = (a: number, b: number, t: number) => a + (b - a) * t;
  const on = Math.max(age - 1, 0) * 1.25;
  const l = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  const k = mix(COAT_YEARS.colour[0], COAT_YEARS.colour[1], Math.min(age * 0.6, 1));
  const light = mix(mix(COAT_YEARS.light[0], COAT_YEARS.light[1], Math.min(age, 1)), COAT_YEARS.light[2], on);
  return c.map((x, i) => Math.max(mix(l, x, k), 0) * light * mix(1, YEARS_TINT[i]!, on)) as [number, number, number];
}
const YEARS_TINT = [1.02, 0.985, 0.91] as const;
/**
 * SailSim: how long since a front was painted, as a share of Gull Britannia's 1967 years (coatAge): today's waterfronts
 * are kept painted, and the worst of them has about six years on it, not thirty (E; the owner chose a brighter,
 * cleaner town, 30 Dec 2026).
 */
export const TODAY_COAT = 0.35;
/** SailSim: the least age of a blank side or gable (Gull Britannia: 0.6, some six years; E, as TODAY_COAT). */
export const TODAY_SIDE_AGE = 0.35;
/**
 * SailSim: the brightness of a house's lit rooms against Gull Britannia's lamps. Gull Britannia's dim rooms, drawn
 * curtains and lamps at the back come to about a third of the mean brightness of SailSim's lit windows of graphics
 * tranche 3, under SailSim's darker night exposure; this brings them back to it (E, from the two shaders' colours).
 */
export const HOUSE_LAMP_GAIN = 2.6;
const COAT_GLSL = /* glsl */ `
          float ageU = fract(seed * 0.387 + 0.21);
          float age = ageU < ${COAT.fresh.toFixed(2)} ? 0.05 + ${(0.13 / COAT.fresh).toFixed(4)} * ageU
            : ageU < ${(1 - COAT.old).toFixed(2)} ? 0.5 + ${(0.5 / (1 - COAT.old - COAT.fresh)).toFixed(4)} * (ageU - ${COAT.fresh.toFixed(2)})
            : 1.3 + ${(0.5 / COAT.old).toFixed(4)} * (ageU - ${(1 - COAT.old).toFixed(2)});
          // SailSim: today's town is kept better painted than 1967's (TODAY_COAT, E).
          age *= ${TODAY_COAT.toFixed(2)};
          // Nobody paints a blank side or a gable for the look of it.
          if (sided || gableWall) age = max(age, ${TODAY_SIDE_AGE.toFixed(2)}); // SailSim: TODAY_SIDE_AGE
`;

/** The buildings' material (one for all; `uNight` 0 by day … 1 at night lights some windows). */
export function facadeMaterial(
  uniforms: {
    uNight: { value: number };
    uNearEye?: { value: THREE.Vector4 };
    /** SailSim: 0 in the evening … 1 in the small hours (most houses dark), and 0 … 1 as the shops shut (dart.ts nightHours). */
    uLateNight?: { value: number };
    uShopsShut?: { value: number };
    /** SailSim: the clock (s), for a television's flicker. */
    uClock?: { value: number };
  },
  low = false,
): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, envMapIntensity: 0.35 });
  // On a software renderer (detail 'low') the smaller ornaments are left out (quoins, string courses, rustication,
  // a gable's chimney breast, glazing bars of six-pane sashes, soot streaks, door panels): a shorter program to
  // compile at load and less to draw each frame.
  if (low) mat.defines = { ...(mat.defines ?? {}), FAB_LOW: '' };
  const atlas = tradeAtlas();
  // Gull Britannia: (vitrine) the displays in the shop windows (goods.ts): half the pixels a side on Smooth.
  const goods = goodsAtlas(low);
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uNight = uniforms.uNight;
    shader.uniforms.uNearEye = uniforms.uNearEye ?? { value: new THREE.Vector4() }; // Gull Britannia: (houses2) nearThings.ts
    shader.uniforms.uLateNight = uniforms.uLateNight ?? { value: 0 }; // SailSim
    shader.uniforms.uShopsShut = uniforms.uShopsShut ?? { value: 0 };
    shader.uniforms.uClock = uniforms.uClock ?? { value: 0 };
    shader.uniforms.uTrade = { value: atlas };
    shader.uniforms.uGoods = { value: goods };
    patinaUniforms(shader);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aWall;\nattribute vec3 aGround;\nattribute vec4 aFace;\nvarying vec4 vWall;\nvarying vec3 vGround;\nvarying vec4 vFace;\nvarying vec3 vBWorld;\nvarying vec3 vBNormal;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWall = aWall;\nvGround = aGround;\nvFace = aFace;\nvBWorld = transformed;\nvBNormal = objectNormal;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uNight;
        uniform float uLateNight; // SailSim
        uniform float uShopsShut;
        uniform float uClock;
        uniform vec4 uNearEye;
        uniform sampler2D uTrade;
        uniform sampler2D uGoods;
        varying vec4 vWall;
        varying vec3 vGround;
        varying vec4 vFace;
        varying vec3 vBWorld;
        varying vec3 vBNormal;
        float bHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        // 1 inside [a, b], 0 outside, its edges smoothed over the pixel's footprint w (in the same units as x).
        float aaBox(float x, float a, float b, float w) { return clamp(min(x - a, b - x) / w + 0.5, 0.0, 1.0); }
        float bNoise(vec2 p) {
          vec2 i = floor(p); vec2 f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(mix(bHash(i), bHash(i + vec2(1.0, 0.0)), u.x), mix(bHash(i + vec2(0.0, 1.0)), bHash(i + vec2(1.0, 1.0)), u.x), u.y);
        }
        bool hasBit(float flags, float bit) { return mod(floor((flags + 0.5) / bit), 2.0) > 0.5; }
        // Joints of a coursed pattern: x along, y up, course height h, unit length l, the courses offset by half.
        // Returns (joint 0..1, cell id x, cell id y) with joints fading to their share when smaller than a pixel.
        vec3 courses(vec2 p, float l, float h, float jw, vec2 at) {
          float row = floor(p.y / h);
          float x = p.x / l + 0.5 * mod(row, 2.0);
          vec2 f = vec2(fract(x), fract(p.y / h));
          // Gull Britannia: (houses2) the footprint of the place, not of the staggered course: that jumps half a stone at each
          // bed, and the pixels on the jump took the far pattern's mean, a dotted line along it.
          vec2 fw = max(at / vec2(l, h), vec2(1e-4));
          float jx = 1.0 - aaBox(f.x, jw * h / l, 1.0, fw.x);
          float jy = 1.0 - aaBox(f.y, jw, 1.0, fw.y);
          float far = smoothstep(0.15, 0.45, max(fw.x, fw.y));
          float j = mix(max(jx, jy), jw * (1.0 + h / l), far);
          return vec3(j, floor(x), row);
        }
        // Gull Britannia: (surfaces) a roof's own frame from its flat normal: x along the courses (m, level, across the
        // fall), y up the slope (m), z the slope's length per metre of height. Slates lie square to the ridge, whatever
        // way the roof faces (they were laid on the world's diagonal).
        vec3 roofFrame() {
          vec3 rn = normalize(vBNormal);
          float sinT = length(rn.xz);
          vec2 dd = sinT > 0.05 ? rn.xz / sinT : vec2(0.0, 1.0);
          float k = 1.0 / max(sinT, 0.3);
          return vec3(dot(vBWorld.xz, vec2(-dd.y, dd.x)), vBWorld.y * k, k);
        }
        // How much of a pattern of period 1 in u survives the pixel's footprint: 1 near, 0 once a cell is under ~2 px.
        float keep(float u) { return 1.0 - smoothstep(0.25, 0.55, fwidth(u)); }
        ${rubbleGlsl('bHash', 'bNoise')}
        ${BUMP_GLSL}
        ${PATINA_PARS_GLSL}
        ${DEPTH_PARS_GLSL}
        ${ROOF_PARS_GLSL}
        ${BAYS_GLSL}
        ${SHOP_PARS_GLSL}
        ${SHOP_PANE_GLSL}`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        {
          // One bump for every surface (one tilt in the program, not four: the compile time on a software renderer
          // grows with each copy). Slates: each course's lower edge proud of the next, joints staggered. Rubble:
          // each stone proud of its mortar. Roughcast: a coarse grain. Render: a little unevenness.
          float bumpH = 0.0;
          vec3 bumpK = vec3(0.0, 15.0, 140.0);
          if (vWall.w <= 0.0 && vWall.z <= 0.0 && vBNormal.y > 0.25) {
            // Gull Britannia: (houses) as the roof's colour left it (roofs.ts): each course's tail proud of the next, or a
            // sheet's corrugations, already faded where they near the pixel's size (a flat roof has none: S-4).
            bumpH = rfH;
            bumpK = vec3(1.1 * rfK, 25.0, 220.0);
            if (rfFlat > 0.5) bumpK = vec3(rfK, 10.0, 40.0); // Gull Britannia: (leads)
          } else if (vWall.z > 0.0) {
            // Gull Britannia: the retaining wall under a house, and the river wall under one at the tide (below)
            float fin = vWall.y < -2.0 * ${S} || (hasBit(floor(vFace.y + 0.5), ${FLAG.riverWall.toFixed(1)}) && vWall.y < vGround.x) ? 2.0 : floor(vFace.x + 0.5);
            bool rub = fin > 1.5 && fin < 2.5 || fin > 6.5;
            bool rough = fin > 0.5 && fin < 1.5;
            vec2 bf = rub ? vec2(2.6, 11.0) : vec2(19.0, 41.0);
            bumpK = rub ? vec3(1.2, 15.0, 120.0) : rough ? vec3(0.9, 10.0, 90.0) : vec3(0.5, 15.0, 140.0);
            // Gull Britannia: (houses) worked only where it is felt; and glass has none of the wall's grain.
            bumpK.x *= 1.0 - facGloss;
            if (length(vViewPosition) < bumpK.z) bumpH = rub || rough ? bNoise(vWall.xy * bf.x) * 0.7 + bNoise(vWall.xy * bf.y) * 0.35 : 0.6 * ptA.g + 0.25 * ptA.a;
          }
          vec2 bumpD = vec2(dFdx(bumpH), dFdy(bumpH));
          vec2 bumpM = ${flatRelief('bumpH', '1.0')};
          // Gull Britannia: (leads) metres, and the tilt of what is too sharp to difference
          if (rfFlat > 0.5) bumpD = bumpM + vec2(dot(rfTilt, wallDx) / max(length(dFdx(vViewPosition)), 1e-5), dot(rfTilt, wallDy) / max(length(dFdy(vViewPosition)), 1e-5));
          float bumpS = bumpK.x * bumpFade(bumpK.y, bumpK.z);
          if (bumpS > 0.0) normal = bumpTilt(-vViewPosition, normal, bumpD * bumpS, faceDirection);
        }
`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        // Gull Britannia: (patina) the tile of noise by the wall's own metres, or the roof's: at 5 m, in runs down it, and broad.
        // Read here, outside every branch (a reading in one has no footprint of its own), each house from its own corner of it.
        vec2 ptP = vWall.z > 0.0 ? vWall.xy : vBNormal.y > 0.985 ? vBWorld.xz : roofFrame().xy;
        float ptS = vWall.z > 0.0 ? floor(fract(vWall.w + 0.004) * 200.0 + 0.5) : floor(vFace.z + 0.5);
        vec2 ptO = vec2(ptS * 0.377, ptS * 0.713);
        ptA = texture2D(uTile, ptP * 0.19 + ptO);
        wallDx = dFdx(vWall.xy); // Gull Britannia: (vitrine) for the shop windows' readings
        wallDy = dFdy(vWall.xy);
        vec4 ptB = texture2D(uTile, ptP * vec2(0.27, 0.019) + ptO.yx);
        vec4 ptC = texture2D(uTile, ptP * 0.037 + ptO + 0.31);
        float winLit = 0.0;
        float litGain = 1.0; // SailSim: HOUSE_LAMP_GAIN on a house's rooms
        vec3 litCol = vec3(1.0, 0.72, 0.38);
        if (vWall.z > 0.0) {
          float fin = floor(vFace.x + 0.5);
          float flags = floor(vFace.y + 0.5);
          float wallLen = vFace.z;
          // Gull Britannia: (sides) taken with a little over: a house whose seed is 0 has a whole number here, and a pixel where the
          // varying came out a hair under it was a pixel of the style below with a seed of 100 (pale specks on No. 5 the Cove).
          float wstyle = floor(vWall.w + 0.004);
          // Quantised: a hash of an interpolated value would differ pixel to pixel.
          // (A blank side wall has it halved, so that its aWall.w stays under the half that means rows of windows.)
          bool sided = wstyle < 0.5 && vFace.w > 0.5;
          float seed = floor((vWall.w - wstyle) * (sided ? 200.0 : 100.0) + 0.5);
          // SailSim: each house its own share of rooms in use (a holiday let all but dark, a busy house), fewer late at
          // night (dart.ts nightHours, E).
          float bSeed = fract(seed * 0.917 + 0.13);
          float occ = mix(0.1, 0.8, bSeed) * (1.0 - uLateNight * mix(0.55, 0.95, fract(bSeed * 7.1)));
          float storeyY = vWall.y;
          // Gull Britannia: more than two floors below the ground floor, a wall is no longer the house but what it
          // stands on: a retaining wall of local rubble with no windows. On a steep street a house's wall is carried
          // down to the lowest ground round it (streetFit.ts); with windows all the way down, a house above Crowthers
          // Hill read as a seven-storey block.
          // Gull Britannia: (the lead, O-16) and a wall that stands in the tide is a river wall up to the ground it
          // believes (streetFit.ts onRiverWall: the river wall's top), weedy under high water (vBWorld.y is metres
          // above datum: the fixed scenery is built in them).
          bool riverWall = hasBit(flags, ${FLAG.riverWall.toFixed(1)}) && storeyY < vGround.x;
          bool underWall = storeyY < -2.0 * ${S} || riverWall;
          if (underWall) {
            fin = 2.0;
            diffuseColor.rgb = vec3(0.152, 0.136, 0.113) * (0.9 + 0.2 * fract(seed * 0.13));
            // The quay walls' own stone and weed line (src/render/quays.ts: 0x7a736a, weedy under +2.0 m), so a house's
            // river wall and the quay beside it are one waterfront.
            if (riverWall) diffuseColor.rgb = vec3(0.195, 0.171, 0.144) * (0.92 + 0.16 * fract(seed * 0.13)) * mix(vec3(1.0), vec3(0.5, 0.52, 0.42), smoothstep(2.15, 1.9, vBWorld.y + 0.12 * bNoise(vec2(vWall.x * 0.7, seed))));
          }
          float cv = storeyY / ${S};
          float storey = floor(cv);
          float fv = fract(cv);
          float wv = max(fwidth(cv), 1e-4);
          float wy = max(fwidth(storeyY), 1e-4);
          float wx = max(fwidth(vWall.x), 1e-4);
          float farY = smoothstep(0.03, 0.09, wy);
          bool gableWall = hasBit(flags, ${FLAG.gable.toFixed(1)});
          ${FRAME_GLSL}
          ${PLAN_GLSL}
          // Gull Britannia: (sides) a blank side wall of an ordinary house: its few openings (sideWalls.ts), and a chimney breast only
          // where a stack stands over it.
          float sideOps = sided ? floor(vFace.w + 0.5) - 1.0 : 0.0;
          float sideOps2 = sided ? floor(vGround.z + 0.5) : 0.0;
          if (sided) {
            plBreast = gableWall && sideOps > 262143.5;
            sideOps = mod(sideOps, 262144.0);
          }
          // Gull Britannia: (patina; limewash) how long since this front was painted (coatAge, above), and whether it looks over the
          // river: salt in its paint, and the weather on it.
          ${COAT_GLSL}
          float riverside = patOpen(vBWorld, wN);
          float shopZoneK = 0.0;
          float sillRun = 0.0;
          // How far this wall looks north (0 to 1): what the sun never dries is green.
          float northW = smoothstep(-0.2, 0.75, -wN.z);
          // ---------------------------------------------------------------- the wall's finish
          vec3 base = diffuseColor.rgb;
          // Gull Britannia: (storeys) a front hung with slate at its second floor alone (No. 28 Fairfax Place).
          bool slateTop = hasBit(flags, ${FLAG.slateTop.toFixed(1)}) && storeyY > 2.0 * ${S} - 0.05;
          if (fin > 1.5 && fin < 2.5) {
            // Local shale rubble: thin stones, about 0.34 by 0.14 m, laid roughly to courses, close in tone, in a
            // lighter lime mortar. (At 0.45 by 0.24 m with a wide range of tones it read as toy blocks from the air.)
            // Irregular: each course its own stone length, the joints wavering.
            // Gull Britannia: (houses2) the course is taken where its waver puts it: read level, the stones' length changed along a
            // dotted line a hand above or below the bed, through the middle of a stone (the seam in Clarence Street).
            float rowY = storeyY + 0.04 * bNoise(vec2(vWall.x * 3.0, 7.0));
            float rowK = floor(rowY / 0.14);
            float stretch = 0.6 + 0.8 * bHash(vec2(rowK, seed + 3.0));
            vec2 rp = vec2(vWall.x * stretch + 0.3 * bNoise(vec2(storeyY * 6.0, vWall.x * 0.5)), rowY);
            vec3 c = courses(rp, 0.34, 0.14, 0.12, fwidth(vec2(vWall.x, storeyY)) * vec2(stretch, 1.0));
            // Gull Britannia: (surfaces) each stone's tone fades to the mean once a stone is under a couple of pixels.
            float tone = mix(0.5, bHash(c.yz + seed), keep(storeyY / 0.14) * keep(vWall.x / 0.34));
            // Broad weathering over several stones carries more of the variation than any one stone does.
            float broad = bNoise(vec2(vWall.x, storeyY) * 0.7 + seed);
            vec3 stone = base * (0.88 + 0.16 * tone + 0.2 * (broad - 0.5)) * mix(vec3(1.0), vec3(1.04, 1.0, 0.94), step(0.8, bHash(c.zy)));
            diffuseColor.rgb = mix(stone, base * 1.16, c.x * 0.5);
            // Gull Britannia: (limewash) "from grey to brown" (docs/1967/fabric.md): one house's stone is not the next one's.
            if (!underWall) diffuseColor.rgb *= (0.86 + 0.26 * fract(seed * 0.618)) * mix(vec3(0.95, 0.99, 1.05), vec3(1.1, 1.0, 0.84), fract(seed * 0.377));
          } else if (fin > 6.5) {
            float masonH;
            diffuseColor.rgb = rubbleWall(vec2(vWall.x + seed * 3.7, storeyY), vec2(wx, wy), base, masonH);
          } else if (fin > 2.5 && fin < 3.5 || (fin > 5.5 && fin < 6.5 && storeyY > ${S} - 0.05) || slateTop) {
            // Slate-hanging: courses of 0.2 m, slates 0.3 m wide, staggered; grey with a few purple slates.
            // The course lines (each slate's lower edge casting a thin shadow) carry it; the side joints are faint.
            vec3 c = courses(vec2(vWall.x, storeyY), 0.24, 0.13, 0.03, fwidth(vec2(vWall.x, storeyY)));
            float t = mix(0.5, bHash(c.yz + 7.0), keep(storeyY / 0.13) * keep(vWall.x / 0.24));
            // (storeys) weathered as the roofs are: at 0.068 a street's slate-hung gables were black.
            vec3 sl = vec3(0.1, 0.1, 0.1) * (0.92 + 0.14 * t);
            sl = mix(sl, vec3(0.106, 0.095, 0.103), step(0.88, bHash(c.zy + 3.0)));
            // Gull Britannia: (storeys) painted over with the rest of the front; and bands of shaped slates, three courses in ten.
            if (hasBit(flags, ${FLAG.limed.toFixed(1)})) sl = base * (0.94 + 0.08 * t);
            if (slateTop && mod(c.z, 10.0) < 3.0) sl = mix(sl, vec3(0.135, 0.103, 0.11), 0.75 * (1.0 - farY));
            float edge = smoothstep(0.0, 0.2, fract(storeyY / 0.13));
            diffuseColor.rgb = sl * mix(0.72 + 0.28 * edge, 0.9, farY) * (1.0 - 0.06 * c.x);
            // Gull Britannia: (limewash) a quarry a house, as on the roofs: blue-grey, plum, green-grey or plain, darker or bleached.
            if (!hasBit(flags, ${FLAG.limed.toFixed(1)})) diffuseColor.rgb *= (0.78 + 0.5 * fract(seed * 0.618)) * (ageU < 0.3 ? vec3(0.92, 0.98, 1.08) : ageU < 0.55 ? vec3(1.1, 0.95, 1.02) : ageU < 0.7 ? vec3(0.97, 1.03, 0.94) : vec3(1.0));
          } else if (fin > 3.5 && fin < 4.5) {
            // Flemish bond brick, 0.225 by 0.075 m with lighter joints.
            vec3 c = courses(vec2(vWall.x, storeyY), 0.225, 0.075, 0.13, fwidth(vec2(vWall.x, storeyY)));
            diffuseColor.rgb = mix(base * (0.85 + 0.3 * mix(0.5, bHash(c.yz), keep(storeyY / 0.075) * keep(vWall.x / 0.225))), vec3(0.42, 0.4, 0.36), c.x * 0.6) * (0.9 + 0.2 * bNoise(vec2(vWall.x, storeyY) * vec2(0.5, 1.6) + seed));
          } else if (fin > 0.5 && fin < 1.5) {
            // Roughcast: speckled. Gull Britannia: (surfaces) faded to its mean by the pixel's footprint, not by range
            // (the 33 mm speckle crawled from 10 m; at night it read as tan dots under the lamps).
            vec2 rc = vec2(vWall.x, storeyY) * 30.0;
            float rk = keep(rc.x) * keep(rc.y);
            diffuseColor.rgb = base * (0.92 + 0.16 * mix(0.5, bHash(floor(rc)), rk));
          } else {
            // Painted render and stucco: brush and patch variation.
            diffuseColor.rgb = base * (0.95 + 0.08 * ptA.r);
          }
          // Gull Britannia: (houses) no two neighbours were painted from one tin in one year: a shade lighter or darker, a
          // shade warmer or cooler, about the palette's own colour.
          float coat = fract(seed * 0.6180) - 0.5;
          // Gull Britannia: (storeys) not on hung slate over a plastered ground floor: thin paint showed there as pale blots.
          bool bareSlate = (fin > 5.5 && fin < 6.5 && storeyY > ${S} - 0.05 || slateTop) && !hasBit(flags, ${FLAG.limed.toFixed(1)});
          if ((wstyle > 0.5 || sided) && !underWall && !bareSlate && (fin < 1.5 || fin > 4.5 && fin < 6.5)) {
            diffuseColor.rgb *= 1.0 + 0.15 * coat + vec3(0.035, 0.0, -0.055) * (fract(seed * 0.377) - 0.5) * 2.0;
            // Gull Britannia: (limewash) the years, on the whole front: chalk white this spring, dull and grey-brown at the last.
            float yearsOn = max(age - 1.0, 0.0) * 1.25;
            diffuseColor.rgb = max(mix(vec3(dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722))), diffuseColor.rgb, mix(${COAT_YEARS.colour[0].toFixed(2)}, ${COAT_YEARS.colour[1].toFixed(2)}, min(age * 0.6, 1.0))), 0.0);
            diffuseColor.rgb *= mix(mix(${COAT_YEARS.light[0].toFixed(2)}, ${COAT_YEARS.light[1].toFixed(2)}, min(age, 1.0)), ${COAT_YEARS.light[2].toFixed(2)}, yearsOn) * mix(vec3(1.0), vec3(${YEARS_TINT.map((x) => x.toFixed(3)).join(', ')}), yearsOn);
            // Gull Britannia: (patina) limewash and paint gone thin: what is under it shows, grey and patchy, more on an old coat;
            // and nearer to, where it has lifted, a flake with an edge.
            float gone = 0.5 * ptA.r + 0.5 * ptC.g + 0.16 * (age - 0.8);
            diffuseColor.rgb = mix(diffuseColor.rgb, base * vec3(0.76, 0.735, 0.69), 0.55 * smoothstep(0.1, 0.6, age) * smoothstep(0.6, 0.98, gone));
            float flake = 0.62 * ptA.g + 0.38 * ptC.r + 0.13 * (age - 1.15) + 0.03 * riverside - 0.05 * step(4.5, fin) + 0.1 * (ptB.a - 0.5) + 0.05 * (ptA.b - 0.5); // (few houses, and most of them a little; its edge crumbled)
            float fw1 = 0.25 * wx + 0.012;
            float lifted = smoothstep(0.8 - fw1, 0.8 + fw1, flake);
            diffuseColor.rgb = mix(diffuseColor.rgb, base * vec3(0.6, 0.565, 0.51), 0.36 * lifted);
            diffuseColor.rgb *= 1.0 - 0.18 * (smoothstep(0.765, 0.8, flake) - lifted) * (1.0 - farY);
            // The front done again to a man's reach off a chair, and never above it.
            if (fract(seed * 0.437) < 0.17 && fin < 1.5 && !gableWall && age > 0.4) {
              float reach = 2.35 + 0.5 * ptB.g + 0.1 * ptA.g;
              float below = 1.0 - smoothstep(reach - 0.04 - wy, reach + 0.04 + wy, storeyY - vGround.x);
              diffuseColor.rgb = mix(diffuseColor.rgb * vec3(0.9, 0.885, 0.85), base * 1.05, below);
            }
#ifndef FAB_LOW
            // A patch of new render on the odd wall, squarish, its edge feathered by the float.
            vec2 pq = vec2(vWall.x / 3.7 + seed * 0.31, storeyY / 3.1 + seed * 0.17);
            float pw = bHash(floor(pq) + seed);
            vec2 pv = fract(pq) + 0.03 * (bNoise(vec2(vWall.x, storeyY) * 3.0) - 0.5);
            float newer = step(0.4, age) * step(pw, 0.1) * inBox(pv, vec2(0.2), vec2(0.5 + 3.0 * pw, 0.48 + 2.0 * fract(pw * 57.0) * 0.18), vec2(0.02));
            diffuseColor.rgb = mix(diffuseColor.rgb, base * vec3(0.86, 0.87, 0.87), 0.75 * newer);
#endif
          }
          // Gull Britannia: (facades) u runs from 0 at the start of the wall's run (a straight front) to its length.
          float uMid = vWall.x - wallLen * 0.5;
#ifndef FAB_LOW
          // Stucco: ground floor blocked out as ashlar (rustic), string courses at each floor, quoins at the corners.
          if (hasBit(flags, ${FLAG.rustic.toFixed(1)}) && storeyY > 0.0 && storeyY < ${S}) {
            vec3 c = courses(vec2(vWall.x, storeyY), 1.2, 0.35, 0.05, fwidth(vec2(vWall.x, storeyY)));
            diffuseColor.rgb *= 1.0 - 0.3 * c.x;
          }
          if (hasBit(flags, ${FLAG.strings.toFixed(1)}) && storey > 0.5) {
            float band = aaBox(fv, -0.01, 0.045, wv) + aaBox(fv, 0.955, 1.01, wv);
            diffuseColor.rgb = mix(diffuseColor.rgb, base * 1.12, clamp(band, 0.0, 1.0) * step(storeyY, vWall.z - 0.3));
          }
          if (hasBit(flags, ${FLAG.quoins.toFixed(1)}) && wallLen > 2.0) {
            float uS = vWall.x;
            float dEnd = min(uS, wallLen - uS);
            float course = floor(storeyY / 0.32);
            float w = mod(course, 2.0) < 0.5 ? 0.55 : 0.32;
            float q = aaBox(dEnd, -1.0, w, wx) * (1.0 - smoothstep(0.88, 1.0, fract(storeyY / 0.32)) * (1.0 - farY));
            diffuseColor.rgb = mix(diffuseColor.rgb, base * vec3(1.1, 1.09, 1.05), q * step(-0.2, storeyY));
          }
          // Gable end: a chimney breast up the middle (a shallow pier catching the light differently).
          if (plBreast && wallLen > 3.0) {
            float breast = aaBox(uMid, -0.6, 0.6, wx);
            float edgeL = aaBox(uMid, -0.66, -0.56, wx) + aaBox(uMid, 0.56, 0.66, wx);
            // Gull Britannia: (houses2) seen from the lane below, one colour with two faint stripes was no chimney: its face is
            // the lighter, the angle at each side holds the shade and the green, and an arris takes the light at the edge.
            float inAngle = 1.0 - smoothstep(0.6, 0.98, abs(uMid));
            float arris = aaBox(abs(uMid), 0.55, 0.6, wx) * (1.0 - farY);
            diffuseColor.rgb *= (1.0 + 0.07 * breast + 0.08 * arris) * (1.0 - 0.1 * edgeL * (1.0 - farY)) * (1.0 - 0.24 * inAngle * (1.0 - breast));
            // Gull Britannia: (houses) it stands 0.2 m out: its shade lies beside it, and soot has come through it.
            float bs = clamp(sO.x, -4.0, 4.0) * 0.2;
            facSun *= 1.0 - 0.9 * (bs > 0.0 ? aaBox(uMid, -0.6 - bs, -0.6, wx) : aaBox(uMid, 0.6, 0.6 - bs, wx)) * (1.0 - farY);
            // Gull Britannia: (houses2) the soot: thick under the stack and thinning down the flue, in runs, and a cloud of it on the wall either side.
            float sootUp = smoothstep(-3.2, plRise, storeyY - vWall.z);
            float runs = bNoise(vec2(vWall.x * 2.6, storeyY * 0.3) + seed);
            float cloudS = bNoise(vec2(vWall.x * 0.8, storeyY * 0.55) + seed * 1.7);
            float soot = sootUp * (breast * (0.12 + 0.5 * runs) + (1.0 - breast) * 0.42 * smoothstep(2.4, 0.5, abs(uMid)) * cloudS * sootUp);
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.075, 0.068, 0.06), clamp(soot, 0.0, 0.55));
          }
#endif

          // Gull Britannia: (houses2) how far the painted pipe and hood stand here: the real ones (nearThings.ts) take their
          // place near the camera, and go back into the wall as these come up.
          float reachN = min(uNearEye.w, ${(NEAR_RANGE.slim * (low ? NEAR_LOW_REACH : 1)).toFixed(2)});
          float painted = smoothstep(reachN - ${FADE_M.toFixed(1)}, reachN - ${(FADE_M * 0.5).toFixed(1)}, distance(vBWorld, uNearEye.xyz));
          // An end wall's pipe is paint at any distance: it runs up under the verge, where there is no gutter for a real one to serve.
          if (gableWall) painted = 1.0;
          // ---------------------------------------------------------------- openings
          // Gull Britannia: (facades) whole bays fitted to the run (src/render/fabric/bays.ts), each a little wider or
          // narrower than ${B} m; the openings keep their widths in metres (kB scales a 3 m bay's fractions to this one).
          // Gull Britannia: (the lead, O-22) a great house in brick and stone has its own, wider bay (bays.ts BAY_WIDE).
          float nB = wstyle > 3.5 && wstyle < 4.5 ? bayCountWide(wallLen) : bayCount(wallLen);
          float bw = wallLen / max(nB, 1.0);
          float kB = ${B} / bw;
          float cu = vWall.x / bw;
          float bay = floor(cu);
          float fu = fract(cu);
          float wu = max(fwidth(cu), 1e-4);
          float inRun = step(0.0, bay) * step(bay, nB - 0.5);
          float far = smoothstep(0.1, 0.3, max(wu, wv));
          bool shopStyle = (wstyle > 5.5 && wstyle < 6.5) || (wstyle > 7.5 && wstyle < 8.5) || wstyle > 8.5;
          bool navy = wstyle > 7.5 && wstyle < 8.5;
          bool timbered = wstyle > 8.5;
          // Gull Britannia: (the lead, O-11) dark framing is tarred oak, as dark as the jetties' beams drawn over it; at 0.07
          // and a shade blue it was navy on every front in shade.
          vec3 timberCol = wstyle > 9.5 ? vec3(0.93, 0.92, 0.9) : vec3(0.024, 0.021, 0.019);
          // handoff: (trades2) a named front (shops.ts LOOK.toGround) is a shop's front under its floor too, down to the ground
          // where the street falls away along it: the plain wall showed there as a white strip.
          bool toGround = shopStyle && mod(floor(floor(vFace.w + 0.5) / 4096.0), 2.0) > 0.5;
          bool shopFloor = shopStyle && (abs(storey) < 0.5 || (toGround && storeyY < 0.0));
          float st = wstyle;
          if (wstyle > 6.5 || (wstyle > 5.5 && wstyle < 6.5)) st = 1.0;
          vec3 frameCol = hasBit(flags, ${FLAG.darkJoinery.toFixed(1)}) ? vec3(0.06, 0.1, 0.07) : vec3(0.86, 0.86, 0.83);
          float inWin = 0.0;
          // Gull Britannia: (houses) what is behind the wall's face (depth.ts): the opening's cheeks, the sun inside it, and
          // the things that stand out.
          float near = 1.0 - far;
          vec2 inv = vec2(1.0 / bw, 1.0 / ${S});
          float sunFace = step(0.0, sunN);
          float dp = ${DEPTH.sash.toFixed(3)} + ${DEPTH.sashMore.toFixed(3)} * fract(seed * 0.19);
          vec2 gP = vec2(0.5);
          float cheek = 0.0;
          float cheekTone = 0.9;
          float cheekSun = 0.0;
          float inSash = 0.0;
          float openSun = 1.0;
          float sillDark = 0.0;
          float sillLit = 0.0;
          float blocked = 0.0;
          float lift = 0.0;
          if (plLanding >= 0.0 && abs(bay - plLanding) < 0.5) {
            // The stairs' column: its windows stand half way between the floors.
            lift = 0.5;
            storey = floor(cv + 0.5);
            fv = fract(cv + 0.5);
          }
          float glass = 0.0;
          float frame = 0.0;
          float sillBand = 0.0;
          float door = 0.0;
          float steps = 0.0;
          float doorStorey = 0.0;
          vec4 r = vec4(0.32, 0.68, 0.17, 0.85);
          if (vWall.w > 0.5) {
            // Sash windows: about 1.1 m by 1.9 m, narrower on some houses, shorter on the top floor.
            float hw = 0.165 + 0.035 * fract(seed * 0.37);
            r = vec4(0.5 - hw, 0.5 + hw, 0.17, 0.85);
            // Gull Britannia: (storeys) a back lane's cottage: windows 0.8 of the width, shorter and deeper set; a front of the 1950s: wide low casements.
            bool cottage = hasBit(flags, ${FLAG.cottage.toFixed(1)}) && st < 1.5;
            bool casement = hasBit(flags, ${FLAG.plain.toFixed(1)}) && st < 1.5;
            if (cottage) { r = vec4(0.5 - 0.8 * hw, 0.5 + 0.8 * hw, 0.27, 0.8); dp += 0.07; }
            if (casement) r = vec4(0.22, 0.78, 0.31, 0.8);
            bool top = (storey - lift + 1.0) * ${S} > vWall.z - 0.6;
            if (top && storey > 0.5) r.w = 0.72;
            float fw = 0.04;
            if (st > 1.5 && st < 2.5) { r = vec4(0.4, 0.6, 0.12, 0.92); fw = 0.025; }
            else if (st > 2.5 && st < 3.5) { r = vec4(0.47, 0.53, 0.35, 0.72); fw = 0.0; }
            else if (st > 3.5 && st < 4.5) { r = vec4(0.25, 0.75, 0.3, 0.8); fw = 0.03; }
            else if (st > 4.5 && st < 5.5) { r = vec4(0.06, 0.94, 0.12, 0.92); fw = 0.015; }
            // A gable end: a small window in a bay of some floors, clear of the chimney breast up its middle.
            if (gableWall && st < 1.5) r = vec4(0.39, 0.61, 0.3, 0.72);
            r.xy = clamp(0.5 + (r.xy - 0.5) * kB, 0.32 / bw, 1.0 - 0.32 / bw);
            if (lift > 0.0) r.xy = vec2(0.5 - 0.4 / bw, 0.5 + 0.4 / bw);
            // The ground floor's sills lifted together where the street stands over its floor (wallPlan.ts).
            else if (st < 1.5 && abs(storey) < 0.5) r.z += plRaise / ${S};
            float fwU = fw * kB;
            bool clearBreast = !plBreast || abs((bay + 0.5) * bw - wallLen * 0.5) > 0.6 + 0.5 * (r.y - r.x) * bw + 0.15;
            float gableOk = gableWall ? (clearBreast ? 1.0 : 0.0) * step(0.45, fract(seed * 0.61 + storey * 0.3)) : 1.0;
            if (shopFloor) { r = vec4(0.03, 0.97, 0.2, 0.7); fw = 0.02; fwU = fw; }
            // Whole windows only: the sill clear of the ground at both the window's edges, the head under the eaves.
            float sill = (storey - lift + r.z) * ${S};
            float gL = vGround.x + vGround.y * ((bay + r.x) * bw - vWall.x);
            float gR = vGround.x + vGround.y * ((bay + r.y) * bw - vWall.x);
            float okHere = inRun * (underWall ? 0.0 : 1.0) * step(storeyY, vWall.z - 0.2) * step(max(gL, gR) + (shopFloor ? 0.0 : 0.4), sill) * step((storey - lift + r.w) * ${S}, vWall.z - 0.25);
            // Gull Britannia: (houses2) a sill lifted to within half a metre of its head is no window: a gable's small one was left a
            // sill and a rail with nothing over them.
            okHere *= step(0.5, (r.w - r.z) * ${S});
            float ok = okHere * gableOk;
            // Gull Britannia (kingswear5): the window itself fades to its share later than its details do, at about two
            // pixels a bay (from Dartmouth's Embankment, 300 to 500 m, a house still reads as rows of windows, not as a
            // plain painted wall); the pixel's own footprint smooths its edges (aaBox) until then.
            // Across and up fade apart: a bay goes to its share first, a storey's row of windows keeps its band (a
            // darker line per floor) until the storey itself is under about a pixel and a half.
            float farU = smoothstep(0.3, 0.65, wu);
            float farV = smoothstep(0.45, 0.8, wv);
            float oW = r.y - r.x;
            float oH = r.w - r.z;
            float iW = fw > 0.0 ? max(oW - 2.0 * fwU, 0.0) : oW;
            float iH = fw > 0.0 ? max(oH - 2.8 * fw, 0.0) : oH;
            float hole = mix(aaBox(fu, r.x, r.y, wu), oW, farU) * mix(aaBox(fv, r.z, r.w, wv), oH, farV);
            inWin = hole * ok;
            // Gull Britannia: (houses) a gable's window blocked long ago, on some of those that have none.
            if (gableWall && ok < 0.5 && okHere > 0.5 && clearBreast && storey > 0.5 && fract(seed * 0.83 + storey * 0.41 + bay * 0.27) < 0.45) blocked = hole * near;
            // The sash is ${DEPTH.sash.toFixed(2)} to ${(DEPTH.sash + DEPTH.sashMore).toFixed(2)} m behind the face: seen where the look meets its plane.
            gP = vec2(fu, fv);
#ifndef FAB_LOW
            gP -= vO * dp * inv * near;
#endif
            inSash = min(inWin, mix(aaBox(gP.x, r.x, r.y, wu), oW, farU) * mix(aaBox(gP.y, r.z, r.w, wv), oH, farV) * ok);
            vec2 litP = gP + sO * dp * inv;
            openSun = mix(inBox(litP, r.xz, r.yw, vec2(wu, wv) + 0.008), clamp(1.0 - abs(sO.x) * dp * inv.x / oW, 0.0, 1.0) * clamp(1.0 - sO.y * dp * inv.y / oH, 0.0, 1.0), far);
            glass = (fw > 0.0 ? mix(aaBox(gP.x, r.x + fwU, r.y - fwU, wu), iW, farU) * mix(aaBox(gP.y, r.z + fw * 1.4, r.w - fw * 1.4, wv), iH, farV) : 1.0) * ok;
            glass = min(glass, inSash);
            if (st < 1.5 && !shopFloor) {
              // Sashes: the meeting rail and a glazing bar up the middle; on older houses six panes to a sash.
              float mu = (r.x + r.y) * 0.5;
              float mv = r.z + (r.w - r.z) * 0.52;
              float bars = max(aaBox(gP.x, mu - 0.008, mu + 0.008, wu), aaBox(gP.y, mv - 0.012, mv + 0.012, wv));
              // Gull Britannia: (storeys) a metal casement: three lights, a thin transom over the outer two.
              if (casement) {
                float t3 = (r.y - r.x) / 3.0;
                bars = max(aaBox(gP.x, r.x + t3 - 0.007, r.x + t3 + 0.007, wu), aaBox(gP.x, r.y - t3 - 0.007, r.y - t3 + 0.007, wu));
                bars = max(bars, aaBox(gP.y, r.w - 0.14, r.w - 0.122, wv) * (1.0 - aaBox(gP.x, r.x + t3, r.y - t3, wu)));
              }
              // SailSim: (today) a replacement window in the old opening: a broad white frame, a mullion off the middle
              // (a fixed light and an opener) and a transom under a top light; no glazing bars and no meeting rail.
              else if (hasBit(flags, ${FLAG.modern.toFixed(1)})) {
                float mm = r.x + (r.y - r.x) * (fract(seed * 0.29) < 0.5 ? 0.5 : 0.36);
                float tv = r.w - (r.w - r.z) * 0.24;
                bars = max(aaBox(gP.x, mm - 0.011, mm + 0.011, wu), aaBox(gP.y, tv - 0.013, tv + 0.013, wv));
                bars = max(bars, 1.0 - aaBox(gP.x, r.x + 0.052, r.y - 0.052, wu) * aaBox(gP.y, r.z + 0.06, r.w - 0.06, wv));
              }
#ifndef FAB_LOW
              // Gull Britannia: (storeys) a brick front's heads, of stone or of yellow brick.
              if (hasBit(flags, ${FLAG.heads.toFixed(1)}) && !gableWall) {
                float headB = aaBox(fu, r.x - 0.03, r.y + 0.03, wu) * aaBox(fv, r.w, r.w + 0.085, wv) * ok * near;
                diffuseColor.rgb = mix(diffuseColor.rgb, fract(seed * 0.59) < 0.55 ? vec3(0.42, 0.4, 0.35) : vec3(0.41, 0.31, 0.16), headB);
              }
#endif
#ifndef FAB_LOW
              if (hasBit(flags, ${FLAG.sixPane.toFixed(1)}) && !hasBit(flags, ${FLAG.modern.toFixed(1)})) {
                float third = (r.y - r.x) / 3.0;
                bars = max(bars, max(aaBox(gP.x, r.x + third - 0.006, r.x + third + 0.006, wu), aaBox(gP.x, r.y - third - 0.006, r.y - third + 0.006, wu)));
                bars = max(bars, max(aaBox(gP.y, r.z + (mv - r.z) * 0.5 - 0.007, r.z + (mv - r.z) * 0.5 + 0.007, wv), aaBox(gP.y, mv + (r.w - mv) * 0.5 - 0.007, mv + (r.w - mv) * 0.5 + 0.007, wv)));
              }
#endif

              glass *= 1.0 - mix(bars, 0.12, far);
              // A sill under the window, a little wider. Gull Britannia: (houses) it stands ${DEPTH.sill.toFixed(2)} m out: its front seen where the
              // look meets it, its underside from below or its top from above, and its shade on the wall under it.
              float zb = r.z - 0.035;
              vec2 sa = vec2(r.x - 0.025, zb);
              vec2 sb = vec2(r.y + 0.025, r.z);
              float okS = ok * near;
#ifndef FAB_LOW
              vec2 sp = vO * ${DEPTH.sill.toFixed(3)} * inv * near;
              sillBand = inBox(vec2(fu, fv) + sp, sa, sb, vec2(wu, wv)) * okS;
              float outS = clamp((sp.y < 0.0 ? fv - zb : r.z - fv) / max(abs(sp.y), 1e-4), 0.0, 1.0);
              float sweep = aaBox(fu + outS * sp.x, sa.x, sb.x, wu) * aaBox(fv, zb - max(sp.y, 0.0), r.z - min(sp.y, 0.0), wv) * okS;
              sillDark = sp.y < 0.0 ? max(sweep - sillBand, 0.0) : 0.0;
              sillLit = sp.y >= 0.0 ? max(sweep - sillBand, 0.0) : 0.0;
#else
              sillBand = inBox(vec2(fu, fv), sa, sb, vec2(wu, wv)) * okS;
#endif
              float st1 = clamp((zb - fv) * ${S} / max(sO.y, 0.05), 0.0, ${DEPTH.sill.toFixed(3)});
              float shadowBelow = aaBox(fu + sO.x * st1 * inv.x, sa.x, sb.x, wu) * aaBox(fv, zb - max(sO.y, 0.0) * ${DEPTH.sill.toFixed(3)} * inv.y, zb, wv) * okS;
              facSun *= 1.0 - 0.95 * shadowBelow;
              diffuseColor.rgb *= 1.0 - 0.2 * aaBox(fu, sa.x, sb.x, wu) * aaBox(fv, zb - 0.025, zb, wv) * okS;
              // Gull Britannia: (patina) what runs off a sill: from its two ends where the drip fails, and thinner all along it, down
              // to the head of the window below and past it.
              bool mine = fv < zb;
              float dropM = (mine ? zb - fv : 1.0 + zb - fv) * ${S};
              float under1 = (mine ? ok : inRun * gableOk * step(storeyY + dropM, vWall.z - 1.2)) * step(0.0, dropM);
              float inA = (fu - sa.x) * bw;
              float inB = (sb.x - fu) * bw;
              float ends = exp(-inA * inA * 130.0) + exp(-inB * inB * 130.0);
              float along1 = smoothstep(-0.04, 0.1, min(inA, inB));
              float reach1 = 0.4 + 1.5 * fract(seed * 0.29 + bay * 0.37 + 0.2 * (mine ? storey : storey + 1.0)) * (0.5 + ptB.g);
              sillRun = under1 * (0.9 * ends * (0.45 + 0.55 * ptB.r) + along1 * (0.16 + 0.75 * ptB.r * ptB.g)) * smoothstep(reach1, 0.0, dropM) * (1.0 - 0.6 * far);
            }
            // Doors: the bays chosen on the CPU where the ground lets a door stand (a bit per bay in vGround.z), the
            // door from the ground floor's floor (the datum, y = 0) up, and stone steps from the ground up to it.
            // Gull Britannia: (facades) bit k of aGround.z is the run's bay k (src/render/fabric/bays.ts doorBaysOn).
            float gD = vGround.x + vGround.y * ((bay + 0.5) * bw - vWall.x);
            float doorBit = mod(floor((vGround.z + 0.5) / exp2(bay)), 2.0);
            float doorBay = (st < 1.5 || st > 3.5 && st < 4.5) ? step(0.5, doorBit) * inRun : 0.0;
            if (doorBay > 0.5) {
              float doorH = 2.0;
              // Gull Britannia: (houses) in metres from the bay's middle: the leaf ${DEPTH.door.toFixed(2)} m back in its frame, with a fanlight over a
              // front door; a back door is planks with nothing over it.
              float dx = (fu - 0.5) * bw;
              float dh = shopFloor ? 0.36 : 0.42;
              bool front = hasBit(flags, ${FLAG.street.toFixed(1)}) || !isPlanned || plFront; // Gull Britannia: (walls12) plFront: its only door, off the street
              float headH = shopFloor ? doorH + 0.05 : front ? doorH + 0.44 : doorH + 0.09;
              float hole2 = aaBox(dx, -dh - 0.09, dh + 0.09, wx) * aaBox(storeyY, 0.0, headH, wy);
              vec2 dG = vec2(dx, storeyY);
#ifndef FAB_LOW
              dG -= vO * ${DEPTH.door.toFixed(3)} * near;
#endif
              float leaf = aaBox(dG.x, -dh, dh, wx) * aaBox(dG.y, 0.0, doorH, wy) * hole2;
              door = mix(leaf, 0.2 * step(storeyY, doorH) * step(0.0, storeyY), far);
              // Gull Britannia: (hollows) down to the street under each of them: on a ramp the downhill end stood over it.
              steps = aaBox(fu, 0.5 - (dh + 0.09) / bw, 0.5 + (dh + 0.09) / bw, wu) * step(min(gD, vGround.x) - 0.05, storeyY) * step(storeyY, 0.0);
              // The ground-floor window of a door's bay gives way to the door, its fanlight and its surround.
              doorStorey = step(abs(storey), 0.5) * step(-0.3, storeyY);
              float fan = front && !shopFloor ? doorStorey * aaBox(dG.x, -dh + 0.03, dh - 0.03, wx) * aaBox(dG.y, doorH + 0.06, doorH + 0.38, wy) : 0.0;
              float inFrame = doorStorey * hole2 * aaBox(dG.x, -dh - 0.09, dh + 0.09, wx) * aaBox(dG.y, 0.0, headH, wy);
              float dk = doorStorey * near;
              inWin = mix(inWin * (1.0 - doorStorey), doorStorey * hole2, dk);
              inSash = mix(inSash * (1.0 - doorStorey), inFrame, dk);
              glass = mix(glass * (1.0 - doorStorey), fan, dk);
              vec2 dL = dG + sO * ${DEPTH.door.toFixed(3)};
              openSun = mix(openSun, aaBox(dL.x, -dh - 0.09, dh + 0.09, wx + 0.02) * aaBox(dL.y, -1.0, headH, wy + 0.02), dk);
              if (dk > 0.5) {
                gP = vec2(dG.x * inv.x + 0.5, dG.y * inv.y);
                r = vec4(0.5 - (dh + 0.09) * inv.x, 0.5 + (dh + 0.09) * inv.x, 0.0, headH * inv.y);
              }
              float gone = 1.0 - doorStorey;
              sillBand *= gone;
              sillDark *= gone;
              sillLit *= gone;
              // A flat hood on some front doors: its board, its underside and the shade it throws.
              if (isPlanned && front && !plFront && !shopFloor && fract(seed * 0.47 + bay * 0.31) < ${NEAR.hoodShare.toFixed(3)}) {
                float hb = headH + 0.06;
                vec2 hq = vec2(dx, storeyY);
#ifndef FAB_LOW
                vec2 hs = vO * ${DEPTH.hood.toFixed(3)} * near;
#else
                vec2 hs = vec2(0.0);
#endif
                float hf = aaBox(hq.x + hs.x, -0.72, 0.72, wx) * aaBox(hq.y + hs.y, hb, hb + 0.09, wy) * near * painted;
                float outH = clamp((hs.y < 0.0 ? hq.y - hb : hb + 0.09 - hq.y) / max(abs(hs.y), 1e-4), 0.0, 1.0);
                float hw = aaBox(hq.x + outH * hs.x, -0.72, 0.72, wx) * aaBox(hq.y, hb - max(hs.y, 0.0), hb + 0.09 - min(hs.y, 0.0), wy) * near * painted;
                float ht = clamp((hb - hq.y) / max(sO.y, 0.05), 0.0, ${DEPTH.hood.toFixed(3)});
                facSun *= 1.0 - 0.95 * near * step(hq.y, hb) * aaBox(hq.x + sO.x * ht, -0.72, 0.72, wx + 0.02) * aaBox(hq.y, hb - max(sO.y, 0.0) * ${DEPTH.hood.toFixed(3)}, hb, wy + 0.02);
                sillBand = max(sillBand, hf);
                if (hs.y < 0.0) sillDark = max(sillDark, hw - hf);
                else sillLit = max(sillLit, hw - hf);
              }
            }
            frame = max(inSash - glass - door, 0.0);
            // The opening's cheek, soffit or sill board, where the look comes in at a slant.
            cheek = max(inWin - inSash, 0.0) * near;
            bool atA = gP.x < r.x;
            bool atB = gP.x > r.y;
            cheekSun = atA ? sO.x : atB ? -sO.x : gP.y < r.z ? sO.y : 0.0;
            cheekSun = 0.8 * clamp(cheekSun, 0.0, 1.25);
            cheekTone = atA || atB ? 0.9 : gP.y < r.z ? 1.0 : 0.55;
            // Gull Britannia: (houses) the small lights the wall's plan gives it: the larder's, and one in a gable's peak.
            if (plLarder > 0.5 || plPeak > 0.5) {
              float sc = plPeak > 0.5 ? wallLen * 0.5 + (plPeak < 1.5 ? 0.0 : plPeak < 2.5 ? -${PEAK.off.toFixed(3)} : ${PEAK.off.toFixed(3)}) : plLarder * bw;
              vec2 so = plPeak > 0.5 ? vec2(vWall.z + ${PEAK.sill.toFixed(3)}, vWall.z + ${(PEAK.sill + PEAK.tall).toFixed(3)}) : vec2(${LARDER.sill.toFixed(3)}, ${LARDER.head.toFixed(3)});
              float sh = plPeak > 0.5 ? ${PEAK.half.toFixed(3)} : ${LARDER.half.toFixed(3)};
              vec2 sq = vec2(vWall.x - sc, storeyY);
              float holeS = inBox(sq, vec2(-sh, so.x), vec2(sh, so.y), vec2(wx, wy));
              if (abs(sq.x) < sh + 0.2 && sq.y > so.x - 0.5 && sq.y < so.y + 0.2) {
                vec2 sg = sq;
#ifndef FAB_LOW
                sg -= vO * dp * near;
#endif
                float sIn = inBox(sg, vec2(-sh, so.x), vec2(sh, so.y), vec2(wx, wy)) * holeS;
                float sGl = min(inBox(sg, vec2(-sh + 0.05, so.x + 0.05), vec2(sh - 0.05, so.y - 0.05), vec2(wx, wy)), sIn) * (1.0 - aaLine(sg.x, -0.015, 0.015, wx));
                inWin = max(inWin, holeS);
                glass = max(glass, sGl);
                frame = max(frame, sIn - sGl);
                cheek = max(cheek, holeS - sIn);
                cheekSun = 0.5 * clamp(abs(sO.x), 0.0, 1.0);
                gP = vec2(0.5, r.z + (r.w - r.z) * (sg.y - so.x) / (so.y - so.x));
                vec2 sl = sg + sO * dp;
                openSun = inBox(sl, vec2(-sh, so.x), vec2(sh, so.y), vec2(wx, wy) + 0.015);
                sillBand = max(sillBand, inBox(sq, vec2(-sh - 0.06, so.x - 0.08), vec2(sh + 0.06, so.x), vec2(wx, wy)) * near);
                facSun *= 1.0 - 0.9 * near * inBox(sq, vec2(-sh - 0.06, so.x - 0.08 - max(sO.y, 0.0) * 0.06), vec2(sh + 0.06, so.x - 0.08), vec2(wx, wy));
              }
            }
          }
          // Gull Britannia: (sides) and the few openings of a blank side wall.
          ${SIDES_GLSL('0.045')}
          // Slate-hanging above the ground floor, timbering, BRNC's bands, as before.
          if (timbered && storeyY > ${S} - 0.1 && !slateTop) {
            float su = vWall.x / 0.9;
            float tu = fract(su);
            float swu = max(fwidth(su), 1e-4);
            float post = 1.0 - aaBox(tu, 0.08, 0.92, swu);
            float rails = (1.0 - aaBox(fv, 0.04, 0.96, wv)) + aaBox(fv, 0.12, 0.16, wv);
            float panel = floor(su);
            float d = mod(panel, 3.0) < 0.5 ? abs(tu - fv) : (mod(panel, 3.0) < 1.5 ? abs(tu - (1.0 - fv)) : 1.0);
            float brace = 1.0 - smoothstep(0.05, 0.05 + 2.0 * swu, d * 0.9);
            float timber = clamp(post + rails + brace, 0.0, 1.0);
            // Gull Britannia: (the lead, O-11) the framing keeps its lines until a post is about a pixel wide (a post is 0.16
            // of its spacing); fading from half that, a framed front across a street was grey lines on grey.
            diffuseColor.rgb = mix(diffuseColor.rgb, timberCol, mix(timber, 0.32, max(far, smoothstep(0.14, 0.32, swu))));
          }
          vec3 stoneCol = vec3(0.62, 0.6, 0.55);
          if (st > 3.5 && st < 4.5) {
            // Gull Britannia: (the lead, O-22) the stone at the top is the cornice, not everything over it: a gable end
            // above its eaves is brick (the College's bay and its chapel had white triangles for gables).
            float band = (1.0 - step(0.07, fv)) + step(vWall.z - 0.6, storeyY) * (1.0 - step(vWall.z + 0.12, storeyY));
            diffuseColor.rgb = mix(diffuseColor.rgb, stoneCol, clamp(band, 0.0, 1.0) * step(0.5, storeyY));
          }
          // ---------------------------------------------------------------- the shopfront
          // Gull Britannia: (shopfronts) a shopfront as one was made in 1967 (owner, 9 Dec: "all blank slabs of grey"):
          // a stall riser (render, panels, coloured or white tiles), the window in lights with a transom and its small
          // lights over it, a recessed doorway with a glazed door, pilasters with consoles at the ends, a blind in its
          // box on some, the fascia and its lettering; and goods in every bay, the trade's display (goods.ts) behind
          // glass that is darker inside than out with the sky faint in it. aFace.w = trade + 64 · look (shops.ts).
          float code = floor(vFace.w + 0.5);
          float trade = mod(code, 64.0);
          float slook = floor(code / 64.0 + 0.001);
          vec3 shopCol = vec3(0.0);
          float shopGlass = 0.0;
          float shopLit = 0.0;
          if (shopFloor && vWall.w > 0.5) {
            float riserT = mod(slook, 4.0);
            float panesT = mod(floor(slook / 4.0), 4.0);
            bool blind = mod(floor(slook / 16.0), 2.0) > 0.5;
            bool noName = mod(floor(slook / 32.0), 2.0) > 0.5;
            float sh1 = fract(seed * 0.173);
            // SailSim: (today) today's heritage paints on Dartmouth's and Kingswear's fronts (E, by eye from the river and
            // the streets): navy, charcoal, dark green, black, sage, a grey-blue and off-white, and few of 1967's maroons.
            vec3 board = sh1 < 0.2 ? vec3(0.035, 0.045, 0.08) : sh1 < 0.36 ? vec3(0.055, 0.06, 0.065) : sh1 < 0.5 ? vec3(0.04, 0.09, 0.06) : sh1 < 0.6 ? vec3(0.03, 0.03, 0.03) : sh1 < 0.72 ? vec3(0.2, 0.25, 0.19) : sh1 < 0.82 ? vec3(0.32, 0.4, 0.42) : sh1 < 0.93 ? vec3(0.64, 0.62, 0.56) : vec3(0.17, 0.04, 0.04);
            // Gull Britannia: (look4, V-19) navy, not royal blue: in the sun the old blue read as a chain store's.
            if (navy) board = vec3(0.04, 0.05, 0.09);
            // handoff: (trades) the variety store's board is red, whatever its number.
            if (abs(trade - ${(TRADES.indexOf('VARIETY STORE') + 1).toFixed(1)}) < 0.5) board = vec3(0.24, 0.016, 0.014);
            bool lightBoard = !navy && sh1 >= 0.6 && sh1 < 0.93 && abs(trade - ${(TRADES.indexOf('VARIETY STORE') + 1).toFixed(1)}) > 0.5; // SailSim
            // The joinery: the board's colour, or cream.
            // Gull Britannia: (look4, V-19) the joinery in the board's own dark paint; cream only on a few black boards,
            // and a light board has dark joinery (white bars and risers under a bright board over white render read as
            // a convenience store of the 1990s).
            // SailSim: today's fronts are mostly painted all one colour, the light ones too (joinery as the board); cream
            // joinery on a few black boards still.
            vec3 work = lightBoard ? board : (sh1 >= 0.5 && sh1 < 0.6 && fract(seed * 0.41) > 0.6) ? vec3(0.78, 0.77, 0.72) : board * 1.5 + 0.015;
            // Along the run (m) and to its nearer end; across the bay (m).
            float uS = vWall.x;
            float toEnd = min(uS, wallLen - uS);
            float xb = fu * bw;
            // Gull Britannia: (look4, V-19) a long front is cut into shopfronts of at most 7.5 m, each between its own
            // pilasters with a console over each (a run of 12 m of glass from end to end read as a supermarket): the
            // bays shared out evenly among the units, unit floor(bay · nU / nB).
            float nU = max(1.0, ceil(wallLen / 7.5 - 0.02));
            float unitOf = floor(bay * nU / nB + 1e-3);
            float toUnit = 1e3;
            if (bay > 0.5 && floor((bay - 1.0) * nU / nB + 1e-3) < unitOf) toUnit = xb;
            if (bay < nB - 1.5 && floor((bay + 1.0) * nU / nB + 1e-3) > unitOf) toUnit = min(toUnit, bw - xb);
            toEnd = min(toEnd, toUnit);
            float pil = aaBox(toEnd, -1.0, 0.26, wx);
            float sv = storeyY;
            float footS = toGround ? -20.0 : -0.8; // handoff: (trades2)
            // The shop's door bay (bit bay of aGround.z, as the houses' doors).
            float dBit = mod(floor((vGround.z + 0.5) / exp2(bay)), 2.0) * inRun;
            float dc = xb - bw * 0.5;
            float inDoorway = dBit * aaBox(dc, -0.62, 0.62, wx);
            // Gull Britannia: (vitrine) the doorway is ${DEPTH.shopDoorway.toFixed(1)} m deep: a look into it meets the door at its back, the
            // windows' return at a side, the tiles of its floor or its boarded ceiling. lob: where, in the plane it meets; lobZ: how far in.
            vec2 lob = vec2(dc, sv);
            float lobZ = ${DEPTH.shopDoorway.toFixed(2)};
            float lobOn = 0.0; // 0 the back, 1 a side, 2 the floor, 3 the ceiling
#ifndef FAB_LOW
            if (dBit > 0.5 && near > 0.0) {
              float zs = (vO.x > 0.0 ? dc + 0.62 : 0.62 - dc) / max(abs(vO.x), 1e-3);
              float zf = (vO.y > 0.0 ? sv : 2.02 - sv) / max(abs(vO.y), 1e-3);
              float zb = ${DEPTH.shopDoorway.toFixed(2)} * near;
              lobZ = max(min(zb, min(zs, zf)), 0.0);
              lob -= vO * lobZ;
              lobOn = lobZ > zb - 1e-4 ? 0.0 : zs < zf ? 1.0 : vO.y > 0.0 ? 2.0 : 3.0;
              lobZ += ${DEPTH.shopDoorway.toFixed(2)} * far;
            }
#endif
            float lobBox = inDoorway * aaBox(sv, 0.0, 2.02, wy);
            float lobBack = lobBox * (1.0 - step(0.5, lobOn));
            float inDoor = lobBack * aaBox(lob.x, -0.46, 0.46, wx) * aaBox(lob.y, 0.0, 2.02, wy);
            // The joinery's sections: each member's edges are planed off, and take the light by the way they face.
            float relX = -0.3 * clamp(sO.x, -1.0, 1.0) * sunFace * near; // an edge that faces back along the wall
            float relUp = 0.3 * near;
            // ---- the stall riser and its sill
            vec3 riserCol = fract(seed * 0.29) < 0.5 ? board * 1.1 : vec3(0.12, 0.13, 0.12);
            if (riserT > 1.5) {
              vec2 tp = vec2(uS / 0.152, sv / 0.152);
              vec2 tf = fract(tp);
              vec2 tw = max(fwidth(tp), vec2(1e-4));
              float tileJ = mix(1.0 - aaBox(tf.x, 0.06, 1.0, tw.x) * aaBox(tf.y, 0.06, 1.0, tw.y), 0.12, smoothstep(0.15, 0.4, max(tw.x, tw.y)));
              float h = fract(seed * 0.57);
              vec3 glaze = riserT > 2.5 ? vec3(0.84, 0.85, 0.83) : h < 0.3 ? vec3(0.07, 0.2, 0.12) : h < 0.55 ? vec3(0.26, 0.07, 0.05) : h < 0.8 ? vec3(0.62, 0.55, 0.36) : vec3(0.2, 0.12, 0.06);
              glaze *= 0.93 + 0.1 * bHash(floor(tp) + seed);
              riserCol = mix(glaze, riserT > 2.5 ? vec3(0.6, 0.6, 0.58) : glaze * 1.5 + 0.05, tileJ);
              // A dark skirting at the foot, a band along the top.
              riserCol = mix(riserCol, vec3(0.04, 0.06, 0.05), clamp(aaBox(sv, footS - 0.2, 0.1, wy) + aaBox(sv, 0.45, 0.5, wy), 0.0, 1.0));
            } else if (riserT > 0.5) {
              float pu = fract(xb / (bw / 3.0));
              float pw = max(fwidth(xb / (bw / 3.0)), 1e-4);
              float inner = aaBox(pu, 0.1, 0.9, pw) * aaBox(sv, 0.1, 0.44, wy);
              // Gull Britannia: (vitrine) sunk panels: the upper edge in shade, the lower one lit, a moulding round them.
              float pLip = (aaBox(sv, 0.1, 0.122, wy) - 1.4 * aaBox(sv, 0.412, 0.44, wy)) * aaBox(pu, 0.1, 0.9, pw);
              float pSide = (aaBox(pu, 0.87, 0.9, pw) - aaBox(pu, 0.1, 0.13, pw)) * aaBox(sv, 0.1, 0.44, wy);
              riserCol = work * (1.0 - 0.12 * inner * near) * (1.0 + relUp * pLip + relX * pSide);
            }
            // The sill's shade on what is under it, and the street's dirt at the foot.
            riserCol *= (1.0 - 0.45 * near * smoothstep(0.43, 0.55, sv)) * (0.8 + 0.2 * smoothstep(footS > -1.0 ? 0.0 : footS, 0.16, sv)) * (1.0 - 0.25 * uWet);
            // (vitrine) The front's own timber under everything drawn on it: the house's wall showed as a pale line at every joint.
            diffuseColor.rgb = mix(diffuseColor.rgb, work, aaBox(sv, footS, 2.08, wy));
            float riser = max(aaBox(sv, footS, 0.55, wy) * (1.0 - inDoorway), aaBox(sv, footS, -0.16, wy) * inDoorway);
            diffuseColor.rgb = mix(diffuseColor.rgb, riserCol, riser);
            float cill = aaBox(sv, 0.55, 0.63, wy) * (1.0 - inDoorway);
            diffuseColor.rgb = mix(diffuseColor.rgb, work * (1.12 + 0.5 * near * aaBox(sv, 0.612, 0.63, wy) - 0.5 * near * aaBox(sv, 0.55, 0.566, wy)), cill);
            // ---- the lights: mullions by the front's panes, glazing bars in a small-paned window, the transom
            float nL = panesT < 0.5 ? 1.0 : panesT < 1.5 ? 2.0 : 3.0;
            float lw = bw / nL;
            float lp = mod(xb, lw);
            float mullW = panesT < 0.5 ? 0.05 : 0.035;
            float mull = 1.0 - aaBox(lp, mullW, lw - mullW, wx);
            float glassV = aaBox(sv, 0.63, 1.72, wy);
            float bars = 0.0;
            if (panesT > 2.5) {
              float rowP = (sv - 0.63) / (1.09 / 3.0);
              bars = (1.0 - aaBox(fract(rowP), 0.03, 0.97, max(fwidth(rowP), 1e-4))) * (1.0 - mull);
            }
            float transom = aaBox(sv, 1.72, 1.78, wy);
            float tl = mod(xb, 0.34);
            float tlights = aaBox(sv, 1.78, 1.94, wy) * aaBox(tl, 0.02, 0.32, wx);
            float head = aaBox(sv, 1.94, 2.02, wy);
            float frameAll = aaBox(sv, 0.55, 2.02, wy);
            // The door: its glass over a panel, brass on it; and the tiled step.
            float doorGlass = inDoor * aaBox(lob.x, -0.36, 0.36, wx) * aaBox(lob.y, 0.82, 1.86, wy);
            float doorWood = inDoor * (1.0 - doorGlass);
            float stepTile = dBit * aaBox(dc, -0.62, 0.62, wx) * aaBox(sv, -0.16, 0.0, wy);
            // The woodwork, then the glass over it. Each bar's edge that faces up or to the sun is lit, the one that faces down or away dark.
            float wood = max(frameAll * max(max(mull, transom), max(head, bars)), aaBox(sv, 1.78, 1.94, wy) * (1.0 - aaBox(tl, 0.02, 0.32, wx)));
            wood *= 1.0 - inDoorway;
            float fromMull = lp > lw * 0.5 ? lp - lw : lp;
            float edges = relX * (aaBox(fromMull, -mullW - 0.01, -mullW + 0.016, wx) - aaBox(fromMull, mullW - 0.016, mullW + 0.01, wx)) * step(0.63, sv);
            edges += relUp * (aaBox(sv, 1.762, 1.79, wy) - 1.5 * aaBox(sv, 1.71, 1.735, wy) - 1.5 * aaBox(sv, 1.93, 1.955, wy)) * (1.0 - mull);
            diffuseColor.rgb = mix(diffuseColor.rgb, work * (1.0 + 1.3 * edges) + 0.06 * max(edges, 0.0), wood);
            vec3 doorPaint = fract(seed * 0.83) < 0.5 ? work : board * 1.25 + 0.02;
            // The doorway's back: the door between its posts, two panels under the glass, a kicking plate, a letter plate and a pull.
            float dPan = aaBox(lob.y, 0.2, 0.7, wy) * aaBox(abs(lob.x), 0.03, 0.34, wx);
            float dLip = aaBox(lob.y, 0.2, 0.222, wy) - 1.4 * aaBox(lob.y, 0.675, 0.7, wy);
            vec3 lobCol = doorPaint * (1.0 - 0.15 * dPan * near) * (1.0 + relUp * dLip * aaBox(abs(lob.x), 0.03, 0.34, wx));
            float brass = max(aaBox(lob.x, -0.425, -0.395, wx) * aaBox(lob.y, 0.96, 1.26, wy), aaBox(lob.x, -0.13, 0.13, wx) * aaBox(lob.y, 0.735, 0.785, wy));
            brass = max(brass, aaBox(abs(lob.x), -1.0, 0.41, wx) * aaBox(lob.y, 0.03, 0.15, wy)) * near;
            lobCol = mix(lobCol, vec3(0.5, 0.36, 0.13) * (0.7 + 0.6 * ptA.g), brass);
            lobCol = mix(work * 0.8, lobCol, aaBox(lob.x, -0.46, 0.46, wx));
            lobCol *= 1.0 - 0.6 * near * (1.0 - smoothstep(0.0, 0.03, abs(abs(lob.x) - 0.46)));
#ifndef FAB_LOW
            if (lobOn > 2.5) lobCol = vec3(0.5, 0.47, 0.4);
            else if (lobOn > 1.5) {
              // Small tiles, black and buff, with a plain border.
              vec2 tq = vec2(lob.x, lobZ) / 0.076;
              float tk = mix(mod(floor(tq.x) + floor(tq.y), 2.0), 0.5, smoothstep(0.3, 0.9, max(wx, wy) / 0.076 * (1.0 + abs(vO.y))));
              lobCol = mix(vec3(0.05), vec3(0.5, 0.42, 0.28), tk);
              if (abs(lob.x) > 0.54 || lobZ < 0.08) lobCol = vec3(0.36, 0.2, 0.12);
              lobCol *= 1.0 - 0.3 * uWet;
            }
#endif
            lobCol *= 1.0 - (lobOn > 2.5 ? 0.5 : 0.62) * smoothstep(0.0, 0.75, lobZ);
            float lobWood = lobBox * (1.0 - doorGlass);
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.5, 0.45, 0.37) * (1.0 - 0.3 * uWet), stepTile);
            // ---- pilasters with their consoles
            float console = aaBox(toEnd, -1.0, 0.34, wx) * aaBox(sv, 2.0, 2.64, wy);
            diffuseColor.rgb = mix(diffuseColor.rgb, work * 1.05 * (1.0 - 0.15 * aaBox(toEnd, 0.2, 0.26, wx)
              // Gull Britannia: (vitrine) a sunk panel up each, its plinth block under it.
              + near * aaBox(sv, 0.62, 1.86, wy) * (0.35 * (aaBox(sv, 0.62, 0.64, wy) - aaBox(sv, 1.835, 1.86, wy)) * aaBox(toEnd, 0.06, 0.2, wx) - 0.22 * aaBox(toEnd, 0.06, 0.075, wx) + 0.12 * aaBox(toEnd, 0.185, 0.2, wx) - 0.08 * aaBox(toEnd, 0.075, 0.185, wx))
              - 0.3 * near * aaBox(sv, 0.5, 0.52, wy)), pil * aaBox(sv, footS, 2.08, wy)); // handoff: (trades2) footS
            // ---- the blind's box, the fascia, its cornice
            float fascia = aaBox(sv, 2.08, 2.52, wy);
            float cornice = aaBox(sv, 2.52, 2.64, wy);
            float blindBox = blind ? aaBox(sv, 1.98, 2.08, wy) : 0.0;
            // Gull Britannia: (vitrine) a bead along the board's foot, and its top under the cornice.
            diffuseColor.rgb = mix(diffuseColor.rgb, board * (1.0 - 0.35 * near * smoothstep(2.4, 2.52, sv)) + near * (0.05 + board * 0.7) * (aaBox(sv, 2.105, 2.12, wy) - 0.5 * aaBox(sv, 2.08, 2.1, wy)), fascia * (1.0 - console));
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.8, 0.78, 0.72) * (1.0 - near * (0.35 * aaBox(sv, 2.52, 2.55, wy) + 0.18 * aaBox(sv, 2.585, 2.595, wy))), cornice);
            diffuseColor.rgb = mix(diffuseColor.rgb, work * 1.15 * (1.0 - 0.3 * aaBox(sv, 2.3, 2.36, wy)), console);
            float stripe = step(0.5, fract(vWall.x * 2.5));
            vec3 canvas = mix(vec3(0.55, 0.5, 0.38), mix(vec3(0.6, 0.15, 0.1), vec3(0.15, 0.3, 0.2), step(0.5, fract(seed * 0.53))), stripe * (1.0 - far));
            diffuseColor.rgb = mix(diffuseColor.rgb, canvas * 0.8, blindBox * (1.0 - pil));
            // The lettering, centred on the wall, cream or gilt on a dark board, dark on a light one (columns of
            // sixteen words in the atlas).
            if (trade > 0.5 && !noName && fascia > 0.01) {
              float textH = 0.36;
              float textW = textH * 8.0;
              // Gull Britannia: (look4, V-19) the name over the shopfront with the door (the run's middle one where
              // the door is on another front), level and centred between its consoles.
              float doorBay = floor((nB - 1.0) * 0.5);
              for (int k = 22; k >= 0; k--) {
                if (float(k) < nB && mod(floor((vGround.z + 0.5) / exp2(float(k))), 2.0) > 0.5) doorBay = float(k);
              }
              float tU = floor(doorBay * nU / nB + 1e-3);
              float b0 = ceil(tU * nB / nU - 1e-3);
              float b1 = ceil((tU + 1.0) * nB / nU - 1e-3);
              float unitLen = (b1 - b0) * bw;
              float scale = min(mod(floor(slook / 128.0), 2.0) > 0.5 ? 1.5 : 1.0, (unitLen - 0.7) * 0.8 / textW); // handoff: (trades2) LOOK.large
              vec2 tuv = vec2((uS - (b0 + b1) * 0.5 * bw) / (textW * scale) + 0.5, ((sv - 2.3) / (textH * scale)) + 0.5);
              if (tuv.x > 0.0 && tuv.x < 1.0 && tuv.y > 0.0 && tuv.y < 1.0) {
                float slot = trade - 1.0;
                float colA = floor(slot / 16.0);
                float rowA = mod(slot, 16.0);
                float a = texture2D(uTrade, vec2((colA + tuv.x) / ${TRADE_COLS.toFixed(1)}, 1.0 - (rowA + 1.0 - tuv.y) / 16.0)).r;
                // SailSim: dark on today's light boards; on a dark one cream or white, gilt on fewer than in 1967.
                vec3 ink = lightBoard ? vec3(0.05, 0.06, 0.05) : (fract(seed * 0.71) < 0.3 ? vec3(0.78, 0.6, 0.25) : vec3(0.85, 0.83, 0.76));
                diffuseColor.rgb = mix(diffuseColor.rgb, ink, a * fascia * (1.0 - console));
              }
            }
            // ---- Gull Britannia: (vitrine) what is behind the glass: the trade's display, its two takes turn about along the front
            // and each bay further along them (goods.ts bayPicture is the same sum), met where the look meets it (shopWindow.ts).
            float tile = trade > 0.5 ? goodsTile(trade - 1.0) : GOODS_VEILED; // handoff: (trades)
            if (trade > 0.5 && mod(bay + floor(seed * 0.37 + 0.001), 2.0) > 0.5) tile = goodsAlt(tile);
            vec2 tileAt = vec2(mod(tile, GOODS_COLS), floor(tile / GOODS_COLS));
            float slide = mod(bay * ${GOODS_SLIDE.toFixed(2)} + seed * 0.71, ${GOODS_WIDE.toFixed(1)});
#ifdef FAB_LOW
            vec4 met = goodsRead(tileAt, vec2(xb + slide, sv - 0.63));
#else
            // Aslant, a look goes along no more than SHOP_SLANT for each metre in: the sheet has nothing behind a thing, and past that the
            // gaps behind the goods are wider than the goods.
            vec2 gO = vO / sqrt(1.0 + dot(vO, vO) * ${(1 / (SHOP_SLANT * SHOP_SLANT)).toFixed(3)});
            // (Looked for only where there is glass: the riser, the board and the bars are most of a shop floor's pixels.)
            vec4 met = goodsLook(tileAt, vec2(xb + slide, sv - 0.63), -gO, glassV + tlights > 0.0 ? near : 0.0);
            // The window's own cheeks, at the front's ends and beside its doorway, and its ceiling: they stop the look first.
            float wayL2 = bay < 0.5 || floor((bay - 1.0) * nU / nB + 1e-3) < unitOf ? 0.12 : -1e3;
            float wayR2 = bay > nB - 1.5 || floor((bay + 1.0) * nU / nB + 1e-3) > unitOf ? bw - 0.12 : 1e3;
            if (dBit > 0.5) {
              if (dc < 0.0) wayR2 = bw * 0.5 - 0.62;
              else wayL2 = bw * 0.5 + 0.62;
            }
            float zc = (gO.x > 0.0 ? xb - wayL2 : wayR2 - xb) / max(abs(gO.x), 1e-3);
            float zt = gO.y < 0.0 ? (1.32 - (sv - 0.63)) / max(-gO.y, 1e-3) : 1e3;
            float zw = max(min(zc, zt), 0.0);
            if (near > 0.0 && zw < met.a * near) {
              vec3 inPaint = (zt < zc ? vec3(0.4, 0.38, 0.33) : mix(vec3(0.34, 0.27, 0.18), vec3(0.42, 0.4, 0.34), step(0.5, fract(seed * 0.47)))) * (1.0 - 0.75 * smoothstep(0.0, ${GOODS_DEPTH.deep.toFixed(2)}, zw));
              met.rgb = mix(met.rgb, inPaint * 0.55, near);
              met.a = zw;
            }
#endif
            vec3 goods = met.rgb;
            float paneG = glassV * (1.0 - max(mull, bars)) * (1.0 - inDoorway);
            // The frame's own shade on what is close behind it.
            float under = 1.0 - near * (0.4 * (1.0 - smoothstep(0.0, 0.09, 1.72 - sv)) * glassV + 0.22 * (1.0 - smoothstep(0.0, 0.05, abs(fromMull) - mullW)));
            vec3 shown = goods * ${SHOP_LIGHT.toFixed(2)} * under;
            // The small lights over the transom: plain, or in amber glass on one front in three.
            bool amber = fract(seed * 0.67) < 0.35;
            vec3 transCol = amber ? goods * vec3(1.1, 0.72, 0.26) + vec3(0.05, 0.032, 0.01) : shown;
            // The door's glass: the shop's dim inside, and the card.
            vec3 doorGlassCol = vec3(0.075, 0.066, 0.052) * (0.6 + 0.8 * ptA.r);
            // SailSim: most shops lit until they shut, a few after (dart.ts nightHours).
            shopLit = step(fract(seed * 0.377 + 0.11), 0.8 * (1.0 - uShopsShut) + 0.1 * uShopsShut);
            float cardOn = 0.0;
            vec3 cardCol = vec3(0.0);
            if (doorGlass > 0.0 && near > 0.0) {
              float slotC = ${DOOR_CARD_SLOT.toFixed(1)} + (uNight > 0.5 && shopLit < 0.5 ? 1.0 : fract(seed * 0.59) < 0.2 ? 2.0 : 0.0);
              vec2 q = vec2(lob.x / 0.56 + 0.5, (lob.y - 1.42) / 0.07 + 0.5);
              cardOn = aaBox(lob.x, -0.18, 0.18, wx) * aaBox(lob.y, 1.36, 1.48, wy) * near;
              float a = 0.0;
              if (q.y > 0.0 && q.y < 1.0) a = textureGrad(uTrade, vec2((floor(slotC / 16.0) + q.x) / ${TRADE_COLS.toFixed(1)}, 1.0 - (mod(slotC, 16.0) + 1.0 - q.y) / 16.0), wallDx * vec2(${(1 / (0.56 * TRADE_COLS)).toFixed(4)}, ${(1 / (0.07 * 16)).toFixed(4)}), wallDy * vec2(${(1 / (0.56 * TRADE_COLS)).toFixed(4)}, ${(1 / (0.07 * 16)).toFixed(4)})).r;
              cardCol = mix(vec3(0.78, 0.75, 0.66), slotC > ${(DOOR_CARD_SLOT + 0.5).toFixed(1)} ? vec3(0.42, 0.03, 0.02) : vec3(0.03, 0.16, 0.07), a);
              doorGlassCol = mix(doorGlassCol, cardCol, cardOn);
            }
            // The word on the glass, in an arch: gold leaf with a dark edge, or white.
            float word = 0.0;
            float kind1 = trade > 0.5 ? onGlass(trade - 1.0) : 0.0;
            if (kind1 > 0.5 && near > 0.0 && panesT < 2.5 && dBit < 0.5) {
              float wTall = min(1.36, lw - 0.16) / 8.0;
              float midX = (floor(nL * 0.5) + 0.5) * lw;
              vec2 q = vec2((xb - midX) / (wTall * 8.0) + 0.5, (sv - 1.53 + 0.2 * (xb - midX) * (xb - midX)) / wTall + 0.5);
              if (q.x > 0.0 && q.x < 1.0 && q.y > 0.0 && q.y < 1.0) {
                float slot = trade - 1.0;
                vec2 k = vec2(1.0 / (wTall * ${(8 * TRADE_COLS).toFixed(1)}), 1.0 / (wTall * 16.0));
                vec2 at = vec2((floor(slot / 16.0) + q.x) / ${TRADE_COLS.toFixed(1)}, 1.0 - (mod(slot, 16.0) + 1.0 - q.y) / 16.0);
                word = textureGrad(uTrade, at, wallDx * k, wallDy * k).r * near * paneG;
                float edge = textureGrad(uTrade, at + vec2(-0.0016, 0.0016), wallDx * k, wallDy * k).r * near;
                vec3 leaf = kind1 > 1.5 ? vec3(0.8, 0.79, 0.74) : vec3(0.72, 0.5, 0.16) * (0.75 + 0.5 * ptA.g);
                shown = mix(mix(shown, vec3(0.02), 0.7 * edge), leaf, word);
              }
            }
            // The return of the window seen in the doorway's side: its riser, its post, its glass with the display behind.
            if (lobOn > 0.5 && lobOn < 1.5) {
              vec3 inSide = goodsRead(tileAt, vec2(bw * 0.5 + sign(lob.x) * (0.75 + 0.9 * (${DEPTH.shopDoorway.toFixed(1)} - lobZ)) + slide, lob.y - 0.63 + 0.07)).rgb * 1.1 + 0.02;
              float sideGlass = aaBox(lob.y, 0.63, 1.94, wy) * aaBox(lobZ, 0.05, 0.64, wx);
              lobCol = mix(work * (1.0 - 0.5 * smoothstep(0.0, 0.75, lobZ)), inSide, sideGlass);
            }
            diffuseColor.rgb = mix(diffuseColor.rgb, lobCol, lobWood);
            shopCol = doorGlass > 0.0 ? doorGlassCol : sv > 1.75 ? transCol : shown;
            shopGlass = clamp(paneG + tlights * (1.0 - inDoorway) + doorGlass, 0.0, 1.0) * (1.0 - pil);
            facShop = shopGlass;
            // The sun comes in under the board on the front of the display alone: it was traced by the street's light.
            facSun *= 1.0 - 0.72 * shopGlass * (1.0 - word);
            // ---- Lit at night: about a shop in four, its whole window: a row of lamps behind the head, so the goods are lit from above and
            // before, best on the top shelf, with a pool of light under each on the bed; the door's glass takes what is left.
            shopLit *= shopGlass;
            float hUp = clamp((sv - 0.63 - ${(0.25).toFixed(2)} * met.a) / 1.31, 0.0, 1.0);
            float pool = 0.5 + 0.5 * cos((xb + slide - 0.5) * 6.28318);
            float lamps = (0.5 + 0.95 * hUp * hUp + 0.4 * pool * (1.0 - 0.5 * hUp)) * (1.0 - 0.45 * smoothstep(0.35, 0.95, met.a));
            litCol = goods * vec3(1.0, 0.7, 0.4) * lamps * (1.0 - 0.85 * word) * under;
            litCol = mix(litCol, amber ? goods * vec3(1.0, 0.46, 0.1) * 1.3 : litCol, tlights);
            litCol = mix(litCol, mix(vec3(0.17, 0.105, 0.05) * (0.6 + 0.8 * ptA.r), cardCol * vec3(0.05, 0.035, 0.02), cardOn), doorGlass);
            // Nothing else of the house's openings on the shop floor.
            float shopZone = aaBox(sv, footS, 2.02, wy); // handoff: (trades2) footS
            glass *= 1.0 - shopZone;
            frame *= 1.0 - shopZone;
            door *= 1.0 - shopZone;
            sillBand *= 1.0 - shopZone;
            inWin *= 1.0 - shopZone;
            cheek *= 1.0 - shopZone;
            // Gull Britannia: (houses) the cornice's shade over the board, the board's over the glass, and the doorway's own.
            float sy = max(sO.y, 0.0);
            facSun *= 1.0 - 0.9 * aaBox(sv, 2.52 - sy * 0.12, 2.52, wy);
            facSun *= 1.0 - 0.9 * clamp((sv + sy * ${DEPTH.shopCornice.toFixed(3)} - 2.08) / (wy + 0.03) + 0.5, 0.0, 1.0) * step(sv, 2.08) * step(0.02, sy);
            float wayBox = inDoorway * aaBox(sv, 0.0, 2.02, wy);
            vec2 wayL = vec2(dc, sv) + sO * ${DEPTH.shopDoorway.toFixed(3)};
            facSun *= 1.0 - wayBox * (1.0 - inBox(wayL, vec2(-0.62, -1.0), vec2(0.62, 2.02), vec2(0.03)));
          }
          // ---------------------------------------------------------------- plinth, eaves, colours of the openings
          if (hasBit(flags, ${FLAG.plinth.toFixed(1)}) && !(shopFloor && vWall.w > 0.5)) {
            // Gull Britannia: (limewash) a plinth is painted to a level line, stepped by 0.6 m where the street has climbed that far: it copied every
            // kerb and slab of the ground under it, a hand up from each. And it stops at the door's frame, not at the whole bay the door is in.
            float pl = step(storeyY, 0.6 * floor(vGround.x / 0.6 + 0.9) + (hasBit(flags, ${FLAG.cottage.toFixed(1)}) ? 0.6 : 0.42)) * (1.0 - doorStorey * step(0.0, storeyY) * step(abs((fu - 0.5) * bw), 0.51));
            diffuseColor.rgb = mix(diffuseColor.rgb, hasBit(flags, ${FLAG.cottage.toFixed(1)}) ? vec3(0.028) : vec3(0.09, 0.09, 0.09), pl * (hasBit(flags, ${FLAG.cottage.toFixed(1)}) ? 0.95 : 0.85));
          }
          // Under the eaves the wall is in the roof's shade; along the top a board (white on most, dark on the rest).
          // Gull Britannia: (houses) and the shade itself, thrown by the gutter and the slates' overhang (${DEPTH.eaves.toFixed(2)} m) down the
          // wall as far as the sun is high; on a gable, by its verge. The gutter runs along the top of the board.
          float underEaves = vWall.z - storeyY;
          bool boarded = !gableWall && !hasBit(flags, ${FLAG.noBoard.toFixed(1)});
          float underTop = gableWall ? 1e3 : underEaves;
          float over = ${DEPTH.eaves.toFixed(3)};
          if (gableWall && plRise > 0.1) {
            // How far under the slope of the gable's top, where the builder gave its rise; the sun over one shoulder clears
            // one verge and is stopped by the other.
            float half1 = max(wallLen * 0.5, 0.5);
            underTop = underEaves + plRise * (1.0 - abs(uMid) / half1);
            over = ${DEPTH.verge.toFixed(3)} * max(1.0 + plRise / half1 * sign(uMid) * sO.x / max(sO.y, 0.3), 0.0);
          }
          if (!boarded && !gableWall) over = 0.0;
          float eaveShade = max(sO.y, 0.0) * over;
          facSun *= 1.0 - 0.92 * clamp((eaveShade - underTop) / (wy + 0.04) + 0.5, 0.0, 1.0) * step(-0.4, underTop) * step(0.01, eaveShade);
          if (fin < 1.5 || fin > 4.5) {
            diffuseColor.rgb *= 1.0 - 0.16 * (1.0 - smoothstep(0.25, 0.9, underTop)) * step(-0.5, underTop);
            if (boarded) {
              float light = step(fract(seed * 0.051), 0.6);
              diffuseColor.rgb = mix(diffuseColor.rgb, light > 0.5 ? vec3(0.8, 0.8, 0.77) : vec3(0.05, 0.055, 0.05), aaLine(underEaves, -0.5, 0.27, wy));
              diffuseColor.rgb *= 1.0 - 0.45 * aaLine(underEaves, 0.12, 0.165, wy);
              float gut = aaLine(underEaves, -0.5, 0.12, wy);
              float round1 = clamp(underEaves / 0.12, 0.0, 1.0);
              diffuseColor.rgb = mix(diffuseColor.rgb, (light > 0.5 && fract(seed * 0.37) < 0.45 ? vec3(0.62) : vec3(0.05, 0.05, 0.052)) * (1.3 - 0.85 * round1), gut);
              facSun = mix(facSun, 1.0 - 0.6 * smoothstep(0.4, 1.0, round1), gut);
            }
          }
          // The pipes (wallPlan.ts): cast iron, black or the wall's own colour, collared at each joint, with a hopper under the
          // gutter; the soil stack, fatter, with its branch to the closet on each floor.
          if (plPipe > 0.5 || plSoil > 0.5) {
            float pA = mod(plPipe, 2.0) > 0.5 ? vWall.x - 0.22 : 1e3;
            float pB = plPipe > 1.5 ? vWall.x - wallLen + 0.22 : 1e3;
            float pu = abs(pA) < abs(pB) ? pA : pB;
            float pr = 0.042;
            float pTop = vWall.z - 0.1;
            if (plSoil > 0.5 && abs(vWall.x - plSoil * bw) < 0.8) {
              pu = vWall.x - plSoil * bw;
              pr = 0.062;
              pTop = vWall.z;
            }
            if (abs(pu) < 0.7) {
              float zone = step(storeyY, pTop) * step(vGround.x - 0.1, storeyY);
              float wide = pr * (1.0 + 0.45 * aaLine(fract(storeyY / 1.8), 0.0, 0.05, wy / 1.8));
              if (pr < 0.05 && storeyY > vWall.z - 0.62 && storeyY < vWall.z - 0.3) wide = 0.13;
#ifndef FAB_LOW
              float pq = pu + vO.x * 0.07 * near;
#else
              float pq = pu;
#endif
              float pipe = aaLine(pq, -wide, wide, wx) * zone;
              if (pr > 0.05) pipe = max(pipe, zone * step(0.5, storey) * aaLine(fv * ${S} - 0.18 * abs(pu), 0.18, 0.28, wy) * aaBox(pu, 0.0, 0.6, wx));
              pipe *= painted;
              facSun *= 1.0 - 0.85 * zone * aaLine(pu + clamp(sO.x, -4.0, 4.0) * 0.08, -wide, wide, wx) * (1.0 - pipe);
              vec3 iron = fract(seed * 0.93) < 0.6 ? vec3(0.045, 0.045, 0.048) : diffuseColor.rgb * 0.92;
              diffuseColor.rgb = mix(diffuseColor.rgb, iron * (1.15 - 0.6 * abs(clamp(pq / wide, -1.0, 1.0) + 0.25)), pipe);
              // Where a joint has leaked: green down the wall beside it.
              float rusty = step(fract(seed * 0.71), 0.55) * smoothstep(0.16, 0.02, abs(pu)) * smoothstep(1.0, 0.0, fract(-storeyY / 1.8) * (1.6 + 2.0 * fract(floor(storeyY / 1.8) * 0.37))) * zone;
              diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.17, 0.075, 0.03), 0.4 * rusty * (1.0 - pipe)); // (patina) under each collar
              float leak = step(fract(seed * 0.29), 0.4) * smoothstep(0.35, 0.05, abs(pu)) * (1.0 - smoothstep(0.0, 0.3 + 2.0 * fract(seed * 0.77), storeyY - vGround.x));
              diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.13, 0.15, 0.08), 0.35 * leak * (1.0 - pipe));
            }
          }
          // Gull Britannia: (patina) the weather, on the wall and never on a shop's front or its lettering (O-97). Each part by where
          // the wall is and which way it looks, as strong as the front is old, drawn from the tile's three readings.
          if (shopStyle) shopZoneK = 1.0 - aaBox(storeyY, toGround ? -20.0 : -0.8, 2.66, wy);
          else shopZoneK = 1.0;
          if (shopZoneK > 0.0) {
            vec3 wc = diffuseColor.rgb;
            float low1 = storeyY - vGround.x;
            bool hung = fin > 2.5 && fin < 3.5 || bareSlate;
            bool stony = fin > 1.5 && fin < 2.5 || fin > 6.5;
            bool bricks = fin > 3.5 && fin < 4.5;
            float old1 = age * (sided || gableWall ? 1.15 : 1.0);
            // Broad: no wall is one tone from end to end, and a tea-coloured stain lies over part of it.
            wc *= 1.02 + (0.3 * (ptC.r - 0.5) + 0.13 * (ptA.r - 0.5)) * old1;
            wc = mix(wc, wc * vec3(0.97, 0.89, 0.75), 0.6 * min(old1, 1.0) * smoothstep(0.42, 0.95, ptC.g));
            // From the eaves down: soot in the still air under them, and runs where the gutter spills.
            float topD = max(underTop < 100.0 ? underTop : 0.6 + 0.4 * underEaves, 0.0);
            float hang = 0.3 + 3.4 * ptB.r * ptB.r;
            float spill = smoothstep(hang, 0.1 * hang, topD) * (0.3 + 0.7 * ptB.g);
            wc *= 1.0 - (hasBit(flags, ${FLAG.sooty.toFixed(1)}) ? 0.42 : 0.26) * old1 * spill;
            wc *= 1.0 - 0.2 * old1 * smoothstep(1.3, 0.1, topD);
            // Under the sills. Brick blooms there: lime out of its joints.
            wc = mix(wc, bricks ? wc * 0.75 + vec3(0.1, 0.095, 0.085) : wc * vec3(0.5, 0.485, 0.445), clamp((stony || hung ? 0.4 : 0.72) * old1 * sillRun, 0.0, 0.75));
            // The foot: what a wet road throws up, thickest in the last hand's breadth, its edge as uneven as the splashes.
            float splash = smoothstep(0.28 + 0.75 * ptA.r + 0.3 * ptB.g, 0.0, low1);
            wc = mix(wc, wc * vec3(0.55, 0.51, 0.44) + vec3(0.004, 0.004, 0.003), min(0.2 + 0.6 * old1, 0.9) * splash * (hung ? 0.4 : 1.0));
            wc *= 0.86 + 0.14 * smoothstep(-0.1, 1.5, low1);
            // Rising damp on some, and on most that stand by the river: dark to a line, and salt along the line.
            float damp = 0.5 + 0.85 * ptC.r + 0.35 * ptB.r; // (limewash) by the broad cloud: by the runs it stood in fingers with hard sides
            float rises = smoothstep(0.1, 0.7, age) * step(fract(seed * 0.531 + 0.1), 0.26 + 0.4 * riverside) * (stony || hung ? 0.0 : 1.0);
            wc *= 1.0 - 0.17 * rises * smoothstep(0.32, -0.5, low1 - damp);
            wc = mix(wc, wc * 1.1 + 0.05, 0.45 * rises * smoothstep(0.24, 0.0, abs(low1 - damp - 0.12)) * ptA.g * (1.0 - farY));
            // Green: from the ground up on what looks north, and in the runs.
            float moist = northW * (0.4 + 0.6 * step(0.4, fract(seed * 0.123 + 0.2)));
            float green = moist * (smoothstep(0.7 + 2.6 * ptC.r, 0.0, low1) + 0.6 * spill) * smoothstep(0.15, 0.75, ptA.g * 0.5 + ptB.r * 0.5) + 0.5 * splash * smoothstep(0.6, 0.95, ptC.r);
            wc = mix(wc, vec3(0.105, 0.118, 0.052), 0.52 * min(0.15 + age, 1.15) * clamp(green, 0.0, 1.0)); // (limewash) a new coat has none yet
            // Off the river: a chalky bloom on the paint, in patches.
            wc = mix(wc, wc * 1.12 + 0.03, 0.5 * riverside * smoothstep(0.55, 0.95, ptC.b * 0.5 + ptA.r * 0.5) * (stony ? 0.4 : 1.0));
            // Crazing in old render, near to.
            if (near > 0.0 && !hung && !stony && !bricks) wc *= 1.0 - 0.13 * near * old1 * (1.0 - smoothstep(0.0, 0.012 + 0.5 * wx, abs(ptA.g - 0.5))) * smoothstep(0.35, 0.75, ptC.r);
            // Lichen on what is bare: grey on slate and stone, and gold by the water.
            if (stony || hung || bricks) {
              float crust = patSpots(0.62 * ptA.b + 0.38 * ptA.g, 0.8, 0.4 * farY) * smoothstep(0.3, 0.8, ptC.g) * (1.0 - farY * 0.8);
              wc = mix(wc, ptC.b > 0.62 && riverside > 0.3 && stony ? vec3(0.33, 0.19, 0.05) : vec3(0.27, 0.275, 0.25), (stony ? 0.5 : 0.22) * crust * (bricks ? 0.5 : 1.0));
            }
            // A slate or two of another colour.
            if (hung) wc *= mix(vec3(1.0), vec3(1.18, 1.02, 1.08), step(0.8, bHash(floor(vec2(vWall.x / 0.24 + 0.5 * mod(floor(storeyY / 0.13), 2.0), storeyY / 0.13)) + 3.0)) * (1.0 - farY));
            // Wet, it is darker where it holds the water: at the foot, in the runs, in bare stone.
            wc *= 1.0 - uWet * (0.12 + 0.25 * max(splash, spill) + (stony ? 0.14 : 0.0));
            diffuseColor.rgb = mix(diffuseColor.rgb, wc, shopZoneK);
            facRough = 0.92 - 0.3 * uWet * max(splash, stony ? 0.4 : 0.0);
          }
#ifndef FAB_LOW
          // Hairline cracks run up from the corners of some openings.
          if (near > 0.01 && wstyle > 0.5 && !shopFloor && inWin < 0.01 && (fin < 1.5 || fin > 4.5 && fin < 6.5)) {
            float ch = fract(seed * 0.531 + bay * 0.381 + storey * 0.617);
            if (ch < 0.3 && inRun > 0.5) {
              vec2 cq = vec2((ch < 0.15 ? fu - r.y : r.x - fu) * bw, (fv - r.w) * ${S});
              float run1 = cq.y - cq.x * 1.7 + 0.16 * (bNoise(vec2(cq.x * 9.0, seed)) - 0.5);
              float crack = aaLine(run1, -0.006, 0.006, wy + wx) * step(0.0, cq.x) * step(0.0, cq.y) * step(cq.x, 0.15 + ch * 1.4);
              diffuseColor.rgb *= 1.0 - 0.5 * crack * near;
            }
          }
#endif
          float doorHash = fract(sin(dot(vec2(bay + seed * 3.1, seed), vec2(41.3, 289.1))) * 43758.5453);
          vec3 doorCol = doorHash < 0.3 ? vec3(0.03, 0.08, 0.05) : doorHash < 0.5 ? vec3(0.02, 0.02, 0.02) : doorHash < 0.65 ? vec3(0.09, 0.022, 0.022) : doorHash < 0.8 ? vec3(0.02, 0.03, 0.058) : doorHash < 0.9 ? vec3(0.13, 0.08, 0.04) : vec3(0.55, 0.52, 0.46);
          // Gull Britannia: (houses) on the leaf where it stands (depth.ts): two tall panels over two short, each moulding
          // shaded along its upper edge and lit along its lower; a letterbox and a knob in brass; a back door is planks.
          // Gull Britannia: (sides) on every preset, and worked on the door's own pixels only.
          if (door > 0.0) {
          vec2 dq = vec2((gP.x - 0.5) * bw, gP.y * ${S});
          if (hasBit(flags, ${FLAG.street.toFixed(1)}) || !isPlanned) {
            vec2 pa = vec2(abs(dq.x), dq.y);
            vec2 pw2 = vec2(wx, wy);
            float outerP = inBox(pa, vec2(0.05, 0.2), vec2(0.32, 0.82), pw2) + inBox(pa, vec2(0.05, 1.04), vec2(0.32, 1.84), pw2);
            float fieldP = inBox(pa, vec2(0.085, 0.235), vec2(0.285, 0.785), pw2) + inBox(pa, vec2(0.085, 1.075), vec2(0.285, 1.805), pw2);
            float midP = dq.y < 0.93 ? 0.51 : 1.44;
            doorCol *= 1.0 + near * (outerP - fieldP) * (dq.y > midP ? -0.55 : 0.5);
            float brass = inBox(dq, vec2(-0.13, 0.9), vec2(0.13, 0.96), pw2) + inBox(dq, vec2(0.3, 0.98), vec2(0.36, 1.04), pw2);
            doorCol = mix(doorCol, vec3(0.3, 0.2, 0.07), 0.8 * brass * near);
          } else {
            doorCol = mix(doorCol, vec3(0.1, 0.085, 0.065), step(0.5, fract(seed * 0.91)));
            doorCol *= 1.0 - 0.4 * near * aaLine(fract(dq.x / 0.14), 0.0, 0.08, max(wx / 0.14, 1e-4));
          }
          doorCol *= 0.8 + 0.2 * smoothstep(0.0, 0.3, dq.y);
          }

          // The glass: dark rooms behind it and the sky in it, more of the sky at a glancing view (Fresnel) and in the upper panes.
          // Gull Britannia: (houses) no two windows of a street alike: nets over half or the whole of one, curtains drawn back
          // in the house's own stuff, a holland blind part way down, or a bare dark room, a hand behind the glass. Where
          // there is a sky to mirror (not FAB_LOW) the glass takes it in the light, not here.
          float wh = fract(sin(dot(vec2(bay + seed, storey + seed * 1.7), vec2(12.9898, 78.233))) * 43758.5453);
          float w2 = fract(wh * 17.13);
          float w3 = fract(wh * 131.7);
          vec2 rm = gP;
#ifndef FAB_LOW
          rm -= vO * ${DEPTH.curtain.toFixed(3)} * inv * near;
#endif
          vec2 rq = clamp((rm - r.xz) / max(r.yw - r.xz, vec2(0.01)), 0.0, 1.0);
          // Gull Britannia: (finish12) the lamp in the room, by the window's own number: an amber that falls off from where the
          // lamp hangs, and in one room of four (a landing, a lamp at the back) a third of it. Curtains, with the cloth, below.
          float litKind = fract(wh * 53.9);
          // SailSim: one room in four dim, as the comment above says (Gull Britannia's code dims three in five).
          if (!shopFloor) litCol = vec3(0.86, 0.48, 0.16) * (litKind < 0.25 ? 0.3 : 1.0) * (0.42 + 0.58 * smoothstep(0.95, 0.1, distance(rq, vec2(0.3 + 0.4 * w3, 0.74))));
          // SailSim: today's rooms: a cool white lamp in some, a television's flicker in a few (E).
          if (!shopFloor) litGain = ${HOUSE_LAMP_GAIN.toFixed(2)};
          if (!shopFloor && litKind > 0.82) litCol = litKind > 0.94 ? vec3(0.42, 0.52, 0.9) * (0.55 + 0.15 * sin(uClock * 2.3 + wh * 40.0)) : vec3(0.95, 0.9, 0.8) * (0.42 + 0.58 * smoothstep(0.95, 0.1, distance(rq, vec2(0.5, 0.74))));
          vec3 room = vec3(0.03, 0.03, 0.031) * (0.6 + 0.9 * w3);
          float ajar = 0.0;
          if (!shopFloor && doorStorey < 0.5 && st < 1.5) {
            float hs1 = fract(seed * 0.83);
            vec3 stuff = hs1 < 0.2 ? vec3(0.16, 0.07, 0.05) : hs1 < 0.4 ? vec3(0.07, 0.1, 0.06) : hs1 < 0.55 ? vec3(0.22, 0.17, 0.08) : hs1 < 0.75 ? vec3(0.24, 0.22, 0.18) : vec3(0.07, 0.085, 0.12);
#ifndef FAB_LOW
            float folds = 0.86 + 0.14 * sin(rm.x * bw * 70.0 + 3.0 * w2) * keep(rm.x * bw * 11.0);
#else
            float folds = 0.86;
#endif
            // Nets: by the house, with the odd window of its own mind.
            float netTop = w2 < 0.14 ? 0.0 : hs1 < 0.45 ? 0.5 : hs1 < 0.75 ? 1.0 : w2 < 0.5 ? 0.5 : 0.0;
            room = mix(room, vec3(0.34, 0.34, 0.32) * folds, 0.62 * step(0.01, netTop) * (1.0 - smoothstep(netTop - 0.01, netTop + 0.01, rq.y)));
            float drawn = 0.1 + 0.16 * w3;
            float cloth = (1.0 - smoothstep(drawn - 0.02, drawn + 0.02, min(rq.x, 1.0 - rq.x))) * step(0.3, w2);
            room = mix(room, stuff * folds, cloth);
            // Gull Britannia: (patina) a plant on the sill of a few, and the lower sash of a few up a hand for the air.
            float pot = step(0.86, fract(wh * 7.77)) * near;
            if (pot > 0.0) {
              vec2 pv = vec2((rq.x - 0.35 - 0.3 * w2) * (r.y - r.x) * bw, rq.y * (r.w - r.z) * ${S});
              float leaves = smoothstep(0.17, 0.1, length((pv - vec2(0.0, 0.3)) * vec2(1.0, 0.8)) + 0.07 * sin(pv.x * 90.0 + 5.0 * sin(pv.y * 47.0)));
              room = mix(room, vec3(0.045, 0.085, 0.03), leaves);
              room = mix(room, vec3(0.2, 0.085, 0.05), inBox(pv, vec2(-0.07, 0.02), vec2(0.07, 0.15), vec2(wx, wy) + 0.004));
            }
            ajar = step(0.93, fract(wh * 23.3)) * near * smoothstep(0.085, 0.075, rq.y);
            room *= 1.0 - 0.85 * ajar;
            if (wh < 0.24) room = mix(room, w3 < 0.6 ? vec3(0.36, 0.31, 0.2) : vec3(0.09, 0.13, 0.08), smoothstep(0.98 - 0.75 * w2, 1.01 - 0.75 * w2, rq.y));
            litCol *= 1.0 - 0.4 * cloth;
            // Gull Britannia: (finish12) a lit window is a room (below): one in three has its curtains drawn, and the lamp comes
            // through them in one of four dull colours (all of them warmed by it), darker where they meet.
            if (uNight > 0.0 && wh > 1.0 - occ && litKind < 0.34) { // SailSim: the house's own share lit
              float dye = fract(wh * 91.7);
              litCol = (dye < 0.34 ? vec3(0.17, 0.058, 0.03) : dye < 0.6 ? vec3(0.2, 0.12, 0.04) : dye < 0.82 ? vec3(0.105, 0.09, 0.04) : vec3(0.12, 0.095, 0.07)) * folds;
              litCol *= (0.75 + 0.35 * rq.y) * (1.0 - 0.6 * (1.0 - smoothstep(0.0, 0.05, abs(rq.x - 0.5 - 0.08 * (w3 - 0.5)))));
            }
          }
          vec3 glassCol = room;
          glassCol *= 1.0 - 0.3 * (1.0 - openSun) * near;
          // The opening: its cheeks in the wall's own finish, the frame, the glass, the door; and the sun that gets in to each.
          diffuseColor.rgb = mix(diffuseColor.rgb, base * vec3(0.95, 0.94, 0.92) * cheekTone, cheek);
          diffuseColor.rgb = mix(diffuseColor.rgb, fin > 2.5 && fin < 3.5 || fin > 5.5 && fin < 6.5 ? vec3(0.06, 0.059, 0.057) : base * 0.86, blocked);
          vec2 inEdge = abs(vec2(fu, fv) - 0.5 * (r.xz + r.yw)) - 0.5 * (r.yw - r.xz);
          float edge1 = max(inEdge.x * bw, inEdge.y * ${S});
          facSun *= 1.0 - 0.8 * blocked * smoothstep(-0.07, -0.03, edge1) * step(0.5 * (r.z + r.w), fv);
          float setBack = clamp(inWin, 0.0, 1.0);
          facSun *= mix(1.0, mix(openSun, cheekSun, clamp(cheek / max(setBack, 1e-3), 0.0, 1.0)), setBack);
          facSun *= 1.0 - sillDark;
          diffuseColor.rgb = mix(diffuseColor.rgb, doorCol, door);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.41, 0.38) * (0.8 + 0.2 * step(0.2, fract(storeyY / 0.17))), steps * (1.0 - far));
          // Navy surrounds about the Royal Castle Hotel's upper windows.
          if (navy && !shopFloor) {
            float sur = aaBox(fu, r.x - 0.05, r.y + 0.05, wu) * aaBox(fv, r.z - 0.055, r.w + 0.055, wv);
            float surA = (r.y - r.x + 0.1) * (r.w - r.z + 0.11);
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.05, 0.08, 0.2), max(mix(sur, surA, far) - inWin, 0.0));
          }
          // Gull Britannia: (patina) gloss paint, gone yellow and dirty in its corners by the front's age.
          frameCol *= 1.0 - (0.1 + 0.12 * ptA.g) * (shopFloor ? 0.3 + ageU : min(age * 1.3, 2.0)) * vec3(0.8, 0.95, 1.3);
          diffuseColor.rgb = mix(diffuseColor.rgb, frameCol, frame);
          diffuseColor.rgb = mix(diffuseColor.rgb, glassCol, glass);
          float standsOut = clamp(sillBand + sillLit, 0.0, 1.0);
          diffuseColor.rgb = mix(diffuseColor.rgb, frameCol * 0.95, standsOut);
          diffuseColor.rgb = mix(diffuseColor.rgb, frameCol * 0.72, sillDark);
          facGloss = max(glass * (1.0 - clamp(standsOut + sillDark, 0.0, 1.0)), shopGlass);
          winLit = glass * step(1.0 - occ, wh); // SailSim: the house's own share of rooms in use
          // Gull Britannia: (shopfronts) the shop window and its goods, over everything of the wall's.
          diffuseColor.rgb = mix(diffuseColor.rgb, shopCol, shopGlass);
          // Gull Britannia: (patina) what the panes show. Each hangs a little off true and is a little uneven, so a sash's four show four
          // pieces of the street, and a row of them glints one after another as the eye goes by.
          facRough = mix(facRough, 0.62, clamp(frame + standsOut, 0.0, 1.0));
          facRough = mix(facRough, 0.45, door * (1.0 - far));
          float paneK = max(facGloss * (1.0 - ajar), 0.0);
          if (paneK > 0.002) {
            vec2 pq = clamp((gP - r.xz) / max(r.yw - r.xz, vec2(0.01)), 0.0, 1.0);
            vec2 pn = floor(pq * (hasBit(flags, ${FLAG.sixPane.toFixed(1)}) ? vec2(3.0, 4.0) : vec2(2.0)));
            if (shopFloor) pn = floor(vec2(fu * 3.0, 0.0));
            float ph1 = fract(sin(dot(pn + vec2(bay * 5.3 + seed, storey * 3.1), vec2(12.9898, 78.233))) * 43758.5453);
            vec3 pN = wN + wT * ((ph1 - 0.5) * 0.07) + vec3(0.0, (fract(ph1 * 91.3) - 0.5) * 0.055, 0.0);
            pN += (wT * (ptA.r - 0.5) + vec3(0.0, ptA.g - 0.5, 0.0)) * (0.05 * near);
            pN = normalize(pN);
            float cosP = max(dot(lookW, pN), 0.0);
            float share = paneFresnel(cosP) * paneK * (0.55 + 0.45 * openSun);
            if (shopFloor) {
              // Gull Britannia: (vitrine) a shop's plate: one sheet, hung true but for a hair's breadth, clean, and rain on it when it rains.
              vec3 pS = normalize(wN + wT * ((ph1 - 0.5) * 0.012 + (ptA.r - 0.5) * 0.006 * near) + vec3(0.0, (ptB.r - 0.5) * 0.03 * uWet * near, 0.0));
              share = shopFresnel(max(dot(lookW, pS), 0.0)) * paneK;
              facPane = share * shopPane(lookW, wN, pS, max(storeyY - vGround.x, 0.0), vWall.x, riverside, uNight);
            } else facPane = share * paneLight(lookW, wN, pN, max(storeyY - vGround.x, 0.0), vWall.x, riverside, near);
            diffuseColor.rgb *= 1.0 - share;
          }
          winLit = max(winLit, shopLit);
        } else if (vBNormal.y > 0.25) {
          // Gull Britannia: (houses) roofs.ts.
          ${ROOF_GLSL}
        }`,
      )
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += litCol * 1.6 * litGain * winLit * uNight + facPane;')
      // Gull Britannia: (houses) glass is smooth where there is a sky to mirror, and the sun is kept out of the reveals.
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n\troughnessFactor = mix(facRough, 0.13, facGloss); // (patina) on every preset')
      .replace('#include <lights_fragment_begin>', `#include <lights_fragment_begin>\n${SUN_GLSL}`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n${FOOT_SHADE_GLSL}\n${MIRROR_GLSL}\n${SHOP_LAMP_GLSL}`);
  };
  return mat;
}
