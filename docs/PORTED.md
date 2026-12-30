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
| `src/render/fabric/shops.ts` | the same path | `Shops.take` accepts weights for the trades (today's, from `today.ts`). |
| `src/render/fabric/roofs.ts` | the same path | Today's roofs carry a sixth of 1967's moss and lichen (`TODAY_ROOF_AGE`) and half its stains (`TODAY_ROOF_STAIN`; E). |
| `src/render/fabric/bays.ts`, `depth.ts`, `goods.ts`, `leadFlat.ts`, `nearPlan.ts`, `nearThings.ts`, `shopWindow.ts`, `sideWalls.ts`, `streetFit.ts`, `streets67.ts`, `wallPlan.ts`, `windowSheet.json` | the same paths | None. |
| `src/render/ground67/grain.ts`, `src/render/noiseTile.ts`, `src/render/patina.ts` | the same paths | None. |
| `public/windows/displays.webp`, `displays-half.webp` | the same paths | None. Gull Britannia's own renderings of the shop windows' displays (made by its `tools/vitrine`). |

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
