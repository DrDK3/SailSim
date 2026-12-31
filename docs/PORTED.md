# Code brought back from Gull Britannia

Gull Britannia (github.com/DrDK3/gull-britannia) is a game by SailSim's owner. It began as a copy of SailSim (at
SailSim commit e3fa0ed) and went on to draw Dartmouth in far more detail. Its look is the standard SailSim's graphics are
held to (docs/GRAPHICS_ROADMAP.md §7). Both projects are MIT-licensed and have the same owner.

This file records each piece of Gull Britannia that is in SailSim: where it came from, and what SailSim changed. Gull
Britannia's own licence carries its own copyright line. Whether code brought back keeps that line beside SailSim's is
for the owner to say (docs/GRAPHICS_ROADMAP.md §10, item 8). Until then, this file is the record of where the code came
from.

All files below are from Gull Britannia at commit 3ee15b8. In the code, Gull Britannia's own notes keep their
"Gull Britannia:" marks, and SailSim's changes are marked "SailSim:".

## Step 1: the finish (docs/GRAPHICS_ROADMAP.md §7.4)

| SailSim file | From | Changes |
| --- | --- | --- |
| `src/render/finish.ts` | `src/gull/view/finish.ts` | Of the 1967 colour grade, only the richer colour and the gentle contrast (`TODAY_GRADE`, added with the brighter, cleaner town of step 2); the postcard's deeper blues, warm light and cool shade are left out (today's river). The haze by distance (Gull Britannia's `src/gull/view/air.ts`) is not brought across yet. `installFinish` is called from `src/render/scene.ts` before the renderer is made. |
| `src/render/materialFx.ts` (one line) | (SailSim's own) | Hulls define `NO_WETLINE`, so the world's wet line does not darken a hull twice. |
| `tests/render/finish.test.ts` | (new) | The curve, the matt and shade rules, the flat normal, and the chunks patched once. |

## Step 2: building fronts and roofs (docs/GRAPHICS_ROADMAP.md §7.5)

Copied unchanged unless the table says otherwise:

| SailSim file | From | Changes |
| --- | --- | --- |
| `src/render/fabric/facade.ts` | the same path | SailSim's night is merged in: each house its own share of lit rooms, fewer late at night, and shops lit until they shut (`uLateNight`, `uShopsShut`, from `dart.ts nightHours`). A cool white lamp in some rooms and a television's flicker in a few (`uClock`). One room in four is dim, as Gull Britannia's comment there says (its code dims three in five), and house lamps are brightened to SailSim's night exposure (`HOUSE_LAMP_GAIN`, E). Fronts are painted more recently than in 1967 (`TODAY_COAT`), blank sides no older than that (`TODAY_SIDE_AGE`), and the shade at the foot of the walls is softer (`FOOT_SHADE`; all E, the owner's brighter, cleaner town). One lint exception. |
| `src/render/fabric/shops.ts` | the same path | `Shops.take` accepts weights for the trades (today's, from `today.ts`). Today's trades (§7.6): CLOTHING, GIFTS, GALLERY, DELI and PUB in the lettering sheet's five free cells, and ICE CREAM in place of the electricity showroom; each borrows a display (`tile`, `alt`). |
| `src/render/fabric/roofs.ts` | the same path | Today's roofs carry a sixth of 1967's moss and lichen (`TODAY_ROOF_AGE`) and half its stains (`TODAY_ROOF_STAIN`; E). Fewer sheds in asbestos-cement (`TODAY_SHED`, E). |
| `src/render/fabric/goods.ts` | the same path | A trade may borrow another's display (`GOODS_BORROWED`, `tileNamed`). |
| `src/render/fabric/shopWindow.ts` | the same path | The borrowed displays in the shader's `goodsTile`; `goodsAlt` keyed by the first display's tile. The third door card says BACK SOON (Gull Britannia's was in Russian). |
| `src/render/fabric/windowWords.json` | the same path | `today`: the word each of Gull Britannia's cards is painted as today (§7.6). |
| `src/render/fabric/windowSheet.json` | the same path | Its blurred copy remade with the displays (below). |
| `src/render/fabric/bays.ts`, `depth.ts`, `leadFlat.ts`, `nearPlan.ts`, `nearThings.ts`, `sideWalls.ts`, `streetFit.ts`, `streets67.ts`, `wallPlan.ts` | the same paths | None. |
| `src/render/ground67/grain.ts`, `src/render/noiseTile.ts`, `src/render/patina.ts` | the same paths | None. |
| `public/windows/displays.webp`, `displays-half.webp` | the same paths | Redrawn by `tools/vitrine` with today's words, and today's goods in seven displays (§7.6). |
| `tools/vitrine/` (`kit.py`, `make.py`, `props.py`, `scenes.py`, `trace.cpp`, `frames.json`) | the same paths | `kit.say` paints each card as today's word (`windowWords.json` `today`) and refuses Russian; the fourth travel poster is London, not domes. `today.py` (SailSim's own, imported at the end of `scenes.py`) takes the places of seven displays with today's goods: ladies' wear, outfitter, both cafes, restaurant, and two new ones, GALLERY and ICE CREAM, in the cells of the wireless shop and the tobacconist (`windowSheet.json` `tiles`; §7.6). |

Only parts of some of these are used:
- `streets67.ts` is 1967's street lines; it is there because `facade.ts` imports it, and SailSim does not call it.
- SailSim sends the shader no wall plans (`wallPlan.ts`) or side-wall openings (`sideWalls.ts`).
- The real pipes and hoods near the camera (`nearThings.ts`) are not drawn yet: the shader paints them at every distance.

SailSim's own code for this step:
- `src/render/fabric/today.ts`: today's finishes for SailSim's palette, and today's trades (E).
- `src/render/dart.ts buildBuildings` (and `oneRow`): the attributes the shader reads, for each wall and roof. The ground floor's
  level is fitted to the main front, the storeys to the wall's height, and the ground before each wall is read from the
  road surface where there is one (§7.5 in the roadmap gives the rules).
- `src/render/scene.ts setPaneSky` and `src/render/physicalSky.ts radiance`: the sky the window panes mirror, taken
  from SailSim's physical sky.
- `tests/render/todayFronts.test.ts`.

Today's town (§7.6), SailSim's own:
- `tools/geodata/today_shops.py` and `src/render/fabric/todayShops.json`: today's shops from Overture Maps places
  (SOURCES G11), the generic word of each trade, never a name.
- `src/render/fabric/today.ts todayShopsOf`, used by `dart.ts`: a shopfront where a shop is today, with its trade.
- `today.ts TODAY_MODERN` and `facade.ts FLAG.modern`: replacement windows on a share of houses. `facade.ts`: today's
  shopfront paints, the lettering dark on a light board.
- `tests/render/todayShops.test.ts`.
