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
| `src/render/finish.ts` | `src/gull/view/finish.ts` | The 1967 colour grade is left out (today's river). The haze by distance (Gull Britannia's `src/gull/view/air.ts`) is not brought across yet. `installFinish` is called from `src/render/scene.ts` before the renderer is made. |
| `src/render/materialFx.ts` (one line) | (SailSim's own) | Hulls define `NO_WETLINE`, so the world's wet line does not darken a hull twice. |
| `tests/render/finish.test.ts` | (new) | The curve, the matt and shade rules, the flat normal, and the chunks patched once. |
