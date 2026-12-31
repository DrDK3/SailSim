import * as THREE from 'three';
import SHEET from './windowSheet.json';
import { TRADE_LIST } from './shops';

/**
 * SailSim: the displays are drawn with today's words (tools/vitrine, windowWords.json `today`), seven with today's goods
 * (tools/vitrine/today.py, among them the gallery's and the ice-cream parlour's in two cells no trade of today's uses), and
 * today's other trades that 1967 had no display for borrow one (shops.ts `tile`).
 *
 * What is in the shop windows of 1967 (the owner, 28 Dec 2026: "please improve shop windows, where they currently are poor
 * quality"). Gull Britannia: (vitrine) one display a trade, and a second for the commonest, each a set modelled in full (its
 * bed, its shelves, its tins and loaves) and lit through its glass from the street, traced beforehand by tools/vitrine and
 * shipped as one picture. Nothing is painted at load any more, and no outside asset is used (rule 1).
 *
 * The sheet: GOODS_COLS × GOODS_ROWS tiles (windowSheet.json, which the tools read too), tile k for trade k + 1 (TRADE_LIST
 * order, the 25 that chance deals), then the second displays and the veiled window, then those of the record's own trades and
 * of a front with its blind down (goodsTile), then two second displays more. A tile is `wide` metres of window, and goes on into
 * itself at its ends, by `seen` metres up from the bed. It is seen a little from above, by an even slant: what stands at height
 * y and z metres behind the glass is at y + fall · z in the tile, and the alpha says z (GOODS_DEPTH). So the shader
 * (./shopWindow.ts) finds what any other look meets, and a window seen aslant shows its depth.
 *
 * Every word in a window is in windowWords.json. No brand, maker's name, logo or person (rule 3).
 */

export const GOODS_COLS = SHEET.cols;
export const GOODS_ROWS = SHEET.rows;
/** Gull Britannia: (trades) the trades with a tile of their own number, and the first tile of those after them. */
export const GOODS_DEALT = 25;
export const GOODS_NAMED = 32;
/** Gull Britannia: (trades2) how many of the record's trades stand before the blind's tile; the rest come after it. */
export const GOODS_FIRST = 7;
export const GOODS_BLIND = GOODS_NAMED + GOODS_FIRST;
/** SailSim: the tile of the display named `name` (windowSheet.json `tiles`). */
export function tileNamed(name: string): number {
  const k = SHEET.tiles.indexOf(name);
  if (k < 0) throw new Error(`no display named ${name} in windowSheet.json`);
  return k;
}
/** SailSim: (today) the tile a trade borrows from another (shops.ts `tile`), by trade (0-based). */
export const GOODS_BORROWED: readonly (number | undefined)[] = TRADE_LIST.map((t) => ('tile' in t ? tileNamed(t.tile) : undefined));
/** The tile of a trade (0-based, as TRADE_LIST; one past its end is a front with its blind down). */
export const goodsTile = (i: number): number =>
  GOODS_BORROWED[i] ?? (i < GOODS_DEALT ? i : i === TRADE_LIST.length ? GOODS_BLIND : GOODS_NAMED + i - GOODS_DEALT + (i < GOODS_DEALT + GOODS_FIRST ? 0 : 1));
/** Tiles after the trades': a second display for the commonest trades, then the veiled glass of a bar. */
export const GOODS_EXTRA = { grocerThin: 25, bakerAlt: 26, greengrocerAlt: 27, newsAlt: 28, butcherAlt: 29, chemistAlt: 30, veiled: 31, cafeAlt: 48, draperAlt: 49 } as const;
const SECOND: Readonly<Record<string, number>> = {
  GROCER: GOODS_EXTRA.grocerThin,
  BAKER: GOODS_EXTRA.bakerAlt,
  GREENGROCER: GOODS_EXTRA.greengrocerAlt,
  NEWSAGENT: GOODS_EXTRA.newsAlt,
  BUTCHER: GOODS_EXTRA.butcherAlt,
  CHEMIST: GOODS_EXTRA.chemistAlt,
  CAFE: GOODS_EXTRA.cafeAlt,
  DRAPER: GOODS_EXTRA.draperAlt,
};
/** For each trade (index = trade − 1), the tile of its second display (or its own). */
export const GOODS_ALT: readonly number[] = TRADE_LIST.map((t, i) => SECOND[t.word] ?? ('alt' in t ? tileNamed(t.alt) : goodsTile(i)));

/** The tile in metres: along the window, up it, and how much higher a thing is drawn for each metre it stands back. */
export const GOODS_WIDE = SHEET.wide;
export const GOODS_SEEN = SHEET.seen;
export const GOODS_FALL = SHEET.fall;
/** The alpha's depth: 1 at the glass, `least` at `deep` metres behind it (never 0: a picture's colour is lost with its alpha in some browsers). */
export const GOODS_DEPTH = { deep: SHEET.depth, least: SHEET.least } as const;
/** The share of a tile that is its margin, each side (the picture goes on into it, for the small copies' sake). */
export const GOODS_EDGE = [SHEET.gutter[0]! / SHEET.tile[0]!, SHEET.gutter[1]! / SHEET.tile[1]!] as const;

/** How far a front's next bay has moved along its display (m). */
export const GOODS_SLIDE = 1.1;
/**
 * What bay `bay` of a front shows: its tile, and how far along it (m) the bay begins. The two displays of a trade take turns,
 * and each bay begins further along, so no two neighbours are one picture. The shader does the same sum (./shopWindow.ts).
 */
export function bayPicture(tile: number, second: number, bay: number, seed: number): { tile: number; slide: number } {
  const turn = Math.floor(seed * 0.37 + 0.001);
  return { tile: (bay + turn) % 2 < 0.5 ? tile : second, slide: (((bay * GOODS_SLIDE + seed * 0.71) % GOODS_WIDE) + GOODS_WIDE) % GOODS_WIDE };
}

/** The displays as a few colours each, for the moment before the sheet has come (and for good, if it does not). */
function blurred(): { data: Uint8Array; w: number; h: number } {
  const s = atob(SHEET.blur);
  const n = s.length / 3;
  const w = SHEET.cols * SHEET.blurred[0]!;
  const data = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < 3; k++) data[i * 4 + k] = s.charCodeAt(i * 3 + k);
    data[i * 4 + 3] = 150;
  }
  return { data, w, h: n / w };
}

/** The sheet the town was built with, for the kit's shader too (landmarks67/surfaces.ts DRESS.goods). */
export const GOODS_SHEET: { value: THREE.Texture | null } = { value: null };

/** Where a point of a display is in the sheet: `along` it (m; the caller keeps inside one tile's width), and up it (0 to 1). */
export function goodsPlace(tile: number, along: number, up: number): [number, number] {
  const u = GOODS_EDGE[0] + (along / GOODS_WIDE) * (1 - 2 * GOODS_EDGE[0]);
  const v = GOODS_EDGE[1] + (1 - up) * (1 - 2 * GOODS_EDGE[1]);
  return [((tile % GOODS_COLS) + u) / GOODS_COLS, (Math.floor(tile / GOODS_COLS) + v) / GOODS_ROWS];
}

const fileOf = (half: boolean) => `${import.meta.env?.BASE_URL ?? '/'}windows/${half ? 'displays-half' : 'displays'}.webp`;

/**
 * The sheet, for the shader. It is asked for when the town has first been drawn, so it holds up neither the load nor the title;
 * the browser decodes it off the main thread, and until then the windows have the displays' colours without their forms.
 */
export function goodsAtlas(half = false): THREE.Texture | null {
  if (typeof document === 'undefined') return null;
  if (GOODS_SHEET.value && GOODS_SHEET.value.userData.half === half) return GOODS_SHEET.value;
  const small = blurred();
  const tex = new THREE.DataTexture(small.data, small.w, small.h, THREE.RGBAFormat) as THREE.Texture;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  tex.userData.half = half;
  GOODS_SHEET.value = tex;
  tex.onUpdate = () => {
    tex.onUpdate = null;
    void bring(tex, fileOf(half));
  };
  return tex;
}

async function bring(tex: THREE.Texture, url: string): Promise<void> {
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`${res.status} ${url}`);
    const image = await createImageBitmap(await res.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
    tex.dispose(); // its place on the card is the small one's size
    tex.image = image;
    (tex as THREE.Texture & { isDataTexture?: boolean }).isDataTexture = false;
    tex.generateMipmaps = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
  } catch (e) {
    console.info(`the shop windows keep their blurred displays: ${String(e)}`);
  }
}
