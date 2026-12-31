# Graphics fidelity: what is done and the programme for the rest (30 Dec 2026)

The owner asked for the highest graphical fidelity free tools and practical hardware allow, "comparable to a modern,
premium independent racing game", with water the most important element. The brief covers water (twenty-two
features), regional water character, environment graphics, eleven named landmarks, living scenery, and five graphics
presets. That is several months of work. This document records:

- what the first six tranches (branch `water-fidelity`) do;
- the standard the owner set on 30 Dec 2026 (Gull Britannia, §7) and the plan to meet it;
- the technique choices and why;
- the programme for the rest;
- what needs the owner.

**Caveat on every measurement:** this container has no graphics card. Chromium draws with SwiftShader, a software
renderer, so the times here show relative load, not frame rates on a real machine. No real GPU, phone or tablet has
been checked (#32).

## 1. Tranche 1: the sea, the wakes and the presets

### 1.1 One sea for the physics and the drawing

`src/sim/env/waves.ts` holds a single wave field. The physics samples it, and the GPU draws it from the same numbers:

- **27 components:**
  - 24 wind-sea bands, log-spaced from 0.5 to 90 m, with a JONSWAP spectrum (γ = 3.3) about the local peak;
  - 3 swell components (default Hs 0.5 m, 8 s, from 160°, E; there is no live swell source).
- **Fixed per run:** directions, wavelengths and phases. Deep-water dispersion.
- **Amplitudes vary with place:** they are computed at 40 m knots (the sea-state grid) and interpolated bilinearly.
  The CPU and the shader interpolate the same knots, held in a half-float texture.
- **Swell from the open sea:**
  - each knot is sheltered by land along seven rays about the swell's direction;
  - so Start Bay gets the full swell, the harbour mouth part of it, and the river almost none;
  - it is capped by depth.
- **Drawing:**
  - Gerstner displacement with a chop factor capped so crests never fold;
  - per-pixel normals over all 27 components (on Low, those of 3 m and longer; its ripple trains draw the shorter);
  - components shorter than the pixel fade into a roughness term, so the sea dulls with distance instead of shimmering;
  - phases are computed in double precision on the CPU each frame, so there is no precision loss far from the origin.
- **The boat in the waves** (Simulation option `waves`; on for races from 2027-W01 and the daily challenge from
  30 Dec 2026, off for lessons):
  - the hull-filtered orbital velocity is added to the current;
  - surfing force −m(V·∇)u;
  - roll from the wave slope;
  - added resistance in a head sea (E).

  Results from 15 kn with swell: upwind speed 5.41 → 5.20 kn; heel standard deviation 1.3° close-hauled and 4.2° on a
  reach.
- **Physics cost:** 1.38 ms mean per frame for a 20-boat race (it was 1.22 ms with waves off). The budget is 1.5 ms.

So **the waves the boat rides are the waves on the screen**, which the brief asks for ("visible waves and physical
boat behaviour derive from compatible simulation information").

### 1.2 Wakes that persist and interact

`src/render/wakeMap.ts` keeps a square of the sea around the camera: 384 m on Medium and High, 512 m on Ultra and
Cinematic. Every vessel's trail is drawn into it from above each frame: the user's boat, the fleet, the ferries and the
motor boats.

- **Foam and slick persist** (a ping-pong pair of half-float textures):
  - each frame the old map is carried with the tidal stream in whole texels, so it never blurs;
  - it then fades: foam e-folds in 15 s, slick in 90 s (E).
  - So a ferry's track lingers as a pale, calm lane that drifts on the tide after she has passed.
- **Wake waves add up:** each trail's Kelvin pattern is drawn with additive blending. Where two wakes cross, their
  heights add.
- **On the water:**
  - the wake heights lift the surface and tilt its normals;
  - the slick calms the ripples;
  - the foam whitens the water, broken up by noise.
- **Sized for each vessel** (E): a ferry's wake is wider and taller than a Squib's.
- **The ferries ride the drawn sea**, the same way the user's boat does.
- **Since tranche 2** the physics feels other boats' wakes (§2.6). The drawn boats' heave (the CPU ride) still
  ignores the wake heights: a boat rolls in a wake but does not rise and fall with it.

### 1.3 Smaller additions

- **Rain on the water:** rings where drops land and a duller sheen, from the same rain rate as the falling streaks.
- **Distant water:** wave trains too short for the mesh are left to the pixels. The pixel's footprint is worked out
  from distance and view angle, not from screen derivatives. Without this, the finer wave bands showed the sea's
  triangles as a faint grid from the drone camera.
- **Bloom on Cinematic:** UnrealBloomPass on the linear light before tone mapping.

### 1.4 Presets

| Preset | Resolution | Water | Reflections | Wake map | Shadows | Occlusion | Bloom | For |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Low | 0.75 | simple | off | off (ribbons) | standard | off | off | software renderers, old phones |
| Medium | 0.9, ≤1.25 px | detailed | off | 384 m | standard | off | off | integrated graphics, tablets |
| High | 1, ≤1.5 px | detailed | ⅓ resolution | 384 m | standard | off | off | a mid-range graphics card |
| Ultra | 1, ≤2 px | detailed | ½ resolution | 512 m, fine | fine | on | off | a strong graphics card |
| Cinematic | 1, ≤2 px | detailed | full resolution | 512 m, fine | fine | on | on | replays, pictures, the desktop edition |

The stored keys are unchanged (`performance`, `balanced`, `ultra`), so saved settings still load. Settings saved
before this change get the wake map and bloom of their preset. When frames run slow, the automatic step down goes
Cinematic → Ultra → High → Medium → Low.

### 1.5 Measurements (SwiftShader, ms for four frames; relative only)

Four views, 1280 × 720, four frames each with the GPU synchronised (`tools/gfx-bench.mjs`). "main" is the build
before this branch (d52de6e) at the same settings. Two runs of the same build differed by up to 10%.

| View | Low, main | Low, now | High, main | High, now | Cinematic, now |
| --- | --- | --- | --- | --- | --- |
| Start Bay, chase camera | 428 | 421 | 789 | 867 | 1552 |
| Start Bay, behind the wake (nearly all water) | 481 | 420 | 858 | 1222 | 1538 |
| River, chase camera | 796 | 722 | 2181 | 2100 | 3540 |
| Harbour from the drone | 784 | 952 | 2366 | 2297–2612 | 3938 |

- **Low** costs about what it did. Its pixels leave the waves shorter than 3 m to its ripple trains.
- **High** costs up to 42% more in the worst case: a near view that is nearly all water, where every wave component is
  drawn per pixel. On a graphics card 27 sines and cosines a pixel are cheap; on a software renderer they are not.
- **Unrolling mattered.** At first the shader looped over the components with a variable index into its arrays, and
  SwiftShader runs that several times slower. Writing each component's code out with its index fixed halved the
  water's pixel cost: the High wake view went from 1375 to 1222, the Start Bay chase view from 1156 to 867.
- **The wake map itself measured no cost** within the noise in an A/B test (it is a few small texture passes).
- Screenshots of every view are in `docs/graphics/tranche1-2026-12-29/` (`before-after-high.jpg` compares main and now
  at High).

## 2. Tranche 2: the rest of the water

### 2.1 The bed through the water

Where the water is shallow enough, the bed shows through it:

- **Refraction:** the line of sight bends at the surface (Snell's law, by the per-pixel normal) and is followed down to
  the bed. The bed's height is the depth grid the physics uses, so no extra drawing pass is needed and nothing is
  copied from the screen (§8).
- **Depth colour and transparency:** the bed's light is absorbed along the path down and back. River water is
  browner and murkier than the bay's (E); the change runs from north −760 to −1150 m, about the harbour mouth (E).
- **The bed itself:** mud with weed and shingle in the river; sand with ripples and shingle in the bay.
- **Caustics:** a moving net of light on a sunlit bed under 5 m, fainter in the murky river (High and above).
- **Cost:** the bed is coloured only where some of its light comes back (in the channel, under some 5 m, none does).

### 2.2 The foreshore: wet after the tide

- The ground below the waves' run-up is wet: darker and glossier, reflecting the sky.
- Ground the falling tide uncovered in the last six hours dries over those hours: mud more slowly (e-folding about
  3 h, E) than sand (about 1 h, E). Dry mud is paler.
- Pools left on flat mud shine like mirrors.

### 2.3 The shoreline

- **Swash:** on the beaches, the water's edge runs up and back with the waves (run-up 0.4 × Hs, E), with a thin foam
  front.
- **Surf at the rocks:** a map of where rock meets the sea (cliff feet, ledges, boulders, islets). White water boils
  there in proportion to the sea's height (High and above). The castle rocks are sheltered from the south: Hs about
  0.2 m in a southerly, so they boil only in a big sea.

### 2.4 Whitecaps, streaks, and wind against the tide

- **White horses by Beaufort:** their number follows the whitecap cover the sea-state model gives (Monahan's
  formula). Their size grows with it. Near the camera each is drawn; far away, their averaged whiteness. In
  screenshots, force 3 shows a few scattered white horses, force 4 more, force 6 many, and force 7 large, irregular
  patches.
- **Streaks along the wind** from about force 5.
- **A light air against a strong stream no longer raises a breaking sea.** Where an ebb is strong enough to stop the
  short wind waves ("blocking"), the sea state gave them the steepest height a wave can have at that length, however
  little wind there was, and at least 15% whitecaps. So a 5 kn breeze over a spring ebb drew a 0.4 m breaking sea in
  the harbour. The wave field now takes blocked waves at most 2.5 times their slack-water height. White water from
  blocking needs 8 to 14 kn of wind over the water (both E). The cockpit and the damage report keep the old height,
  so runs recorded before reproduce.

### 2.5 Spray

- **Spindrift:** puffs blown off the crests ahead of the camera, from force 6, at full strength by force 8.
- **Bow splash:** sized by how hard the bow drops into a wave and how fast she is going.
- **Planing craft:** RIBs and motor cruisers trim bow-up over the hump (about 5.5° and 4.5°) and settle on the
  plane (3.5° and 3°, E). They throw bow sheets, and a RIB a rooster tail, within 500 m of the camera. Squibs do not
  plane.

### 2.6 The boats feel other vessels' wakes

When the boats feel the waves (the '+waves' rules), each feels every other boat's and vessel's wake.

- **Tracks:** the fleet keeps each track for a minute, recorded once a second from the traffic's timetable and the
  boats' own states. A replay feels the same wakes.
- **Wake waves:** at a boat, each wake adds transverse waves inside its Kelvin wedge and divergent waves along its
  arms. They are averaged over her hull, as the sea's waves are.
- **One formula and one set of sizes** serve the physics and the drawn wake (`src/sim/env/wakes.ts`). The drawn wake
  now spreads as a ship's wake does: its transverse waves fall off as the inverse square root of the distance astern,
  its divergent waves as the inverse cube root. It lasts a minute, and its divergent waves run outward.
- **Result:** a Squib lying head to wind 10 m off an 18 m ferry's track (3 m/s) rolls up to ±7° in its wash, with
  the wash's two-second period. In calm water she rolls ±0.7°. Her own roll period is close to two seconds, so the
  roll builds up over a few waves.
- **Cost:** a ten-boat fleet bunched inside each other's wakes took 25 ms of computing a simulated second, against
  18–22 ms without. That is under 3% of one processor core.

### 2.7 The stream on the water

A small map of the tidal stream follows the camera: 64 × 64 points over 2 km, eight rows sampled a frame. From it the
water shows:

- **foam strings:** thin, broken lines of bubbles about a hundred metres long, along the fastest water;
- **slick lines:** smooth bands where the stream meets slacker water;
- **ruffled water** along that edge.

All three are carried down the stream at its own speed. Their lines follow its direction (the two nearest of sixteen
fixed directions, handed over sharply). High and above, on the Dart.

### 2.8 Regional character, checked against the brief

| Place | The brief asks | Now |
| --- | --- | --- |
| Start Bay | Offshore swell, larger waves, whitecaps, exposed wind, harder handling | Swell from the open sea; white horses by Beaufort; spindrift in a gale; surf at the rocks; swash on the beaches. The boat feels the swell and the wind sea (tranche 1). |
| Dartmouth Harbour | Sheltered but dynamic; ferry wakes; boat disturbance; tidal currents | Little swell. Wakes that linger, cross and now rock the boats. The stream shown on the water. No breaking sea from a light air on the ebb. |
| Noss, Dittisham, the middle river | Broad reflections; changing currents; sheltered and exposed reaches | Planar reflections in calm water (High and above). The stream's lines change with the tide and the reach. The wind sea grows with the fetch along each reach (sea-state model). |

### 2.9 Measurements

Same four views and method as §1.5 (`tools/gfx-bench.mjs`, ms for four frames). Two runs of this build differed by
up to 22% (the machine's speed drifted), so only large changes mean anything. "Tranche 2" gives the first run, then
the second; both were taken before the last two savings below.

| View | Low, tranche 1 | Low, tranche 2 | High, tranche 1 | High, tranche 2 | Cinematic, tranche 1 | Cinematic, tranche 2 |
| --- | --- | --- | --- | --- | --- | --- |
| Start Bay, chase camera | 421 | 562, 463 | 867 | 1006, 1181 | 1552 | 1660 |
| Start Bay, behind the wake | 420 | 525, 588 | 1222 | 1112, 1158 | 1538 | 1620 |
| River, chase camera | 722 | 1027, 997 | 2100 | 2629, 3212 | 3540 | 4806 |
| Harbour from the drone | 952 | 809, 965 | 2297–2612 | 2918, 3050 | 3938 | 5338 |

The parts were measured against each other in one page instead: frames timed in turn, each part switched off in
the shader. Each cost is the time over the same view without that part (same caveat):

| Part | View | Cost |
| --- | --- | --- |
| The bed under the water | River chase, High | 6% (it was 13% before it was skipped where unseen) |
| White horses | River chase, High, 12 kn | 11% |
| White horses | Start Bay chase, Low, 16 kn | 17% |
| Streaks along the wind | Start Bay chase, Low, 16 kn | none measurable |
| The shore's wash and swash | Start Bay chase and river chase, Low | 11–13%, nearly all of it far from any shore; now skipped there |
| The stream's lines | River chase and harbour drone, High | 0–8% |
| The High water against the Low | River chase | High costs a third more |

- **Savings made after measuring:**
  - the bed is coloured only where its light comes back;
  - the bay's sand is not worked out in the river, nor the river's mud in the bay;
  - the shore's wash and swash are worked out only near the water's edge;
  - Low's white horses reuse a noise lookup;
  - the land's wet foreshore and pools are worked out only near tidal water.

  The last two came after both benchmark runs.
- **What is left:** the river views cost a quarter to a third more than after tranche 1, mostly the white horses
  and the bed. On a graphics card these are cheap, but no card has been tried (#32). Tranche 4 should measure on
  real hardware first.
- **The physics:** the wakes cost under 3% of a processor core for ten boats (§2.6). The stream map samples 512
  points of the stream a frame.
- **Screenshots:** every view at each preset, and the stream on a spring ebb (`stream-*.jpg`), are in
  `docs/graphics/tranche2-2026-12-29/`.

## 3. Tranche 3: light and air

### 3.1 A physically based sky

The gradient sky is replaced by one worked out from the atmosphere, after Hillaire (2020) (`atmosphere.ts`,
`physicalSky.ts`):

- **Tables:**
  - the transmittance (256 × 64) and the light scattered many times (32 × 32) are computed on the CPU at start-up, a
    few rows a frame (about 0.12 s in all here);
  - a sky-view table (96 × 64, about 0.03 s) is made for the sun's height and the camera's, again when the sun has
    moved a quarter of a degree, the camera has climbed into another band or the haze has changed.
- **The air:** Rayleigh scattering, ozone (the blue of the twilight overhead) and aerosols.
- **Haze from the visibility:** the extinction is taken from the visibility (Koschmieder) in two layers:
  - a clear day's aerosols, thinning with height (1.2 km scale height);
  - any haze beyond that, in a shallow marine layer (0.5 km, E).

  So a hazy day whitens the sky and dims and reddens the low sun without hiding it.
- **The scene's light follows the sky:**
  - the sun's colour and strength come from the air's transmittance towards it, at the camera's height;
  - the fill (the hemisphere light and the environment map) comes from the sky's own irradiance;
  - the clouds take the sun as it reaches them, 1.5 km up, so they stay lit gold for a while after it has set at the
    sea.
- **Sunrise and sunset:**
  - a warm, low sun and the glow after sunset;
  - the earth's shadow in the tables: the clouds and the air above stay lit after the sea is in shadow;
  - twilight until the sun is about 10° down, then the night sky (a faint airglow and stars).

  The old sky was black 13 minutes after sunset.
- **Exposure:** it adapts through the dusk (up to six times, E), as the eye does, so the twilight reads. It comes in
  as the sun sets (from 6° up to 2° down, E): in the golden hour the picture keeps the day's exposure, so a low sun
  stays bright against the land it leaves in shadow.

### 3.2 Volumetric clouds (Ultra and Cinematic)

`volumetricClouds.ts`, after Schneider (2015) and Hillaire (2016):

- **The march:** each pixel's ray is followed through a layer of cloud round the curved earth, at a quarter of the
  screen's resolution (half its width and half its height), in 40 steps. Each frame starts the steps at a fresh
  offset and is blended with the frames before (reprojected by the camera's turn), so 40 steps look like several
  hundred.
- **The density** comes from tiling Perlin–Worley and Worley noise (a 64³ texture, made on the CPU a few rows a frame
  over the first few seconds; the painted cloud layer shows until it is ready).
  - It is shaped by the cover: from scattered cumulus to a closed deck.
  - It is shaped by the kind of cloud: low stratus is lower and flatter.
  - A thunderstorm's cloud towers higher, so its base is darker (E).
- **The light:**
  - the sun as it reaches the layer through the atmosphere (§3.1), marched five steps towards the sun;
  - the light scattered many times inside the cloud, approximated in three octaves (Wrenninge 2013);
  - the sky's light from above and the sea's from below.

  So the clouds go gold and red at sunset and grey in the earth's shadow. A lightning flash lights them from within.
- **Over the sky only:** the clouds are laid over the sky where nothing nearer was drawn, faded by the haze between.
- **Limits:**
  - The planar reflections and the environment map keep the painted cloud layer, so in a calm the clouds reflected
    in the water are not the ones overhead.
  - No cloud shadows on the land or the water.

The other presets keep the painted cloud layer. Settings → Graphics has a **Volumetric clouds** switch.

### 3.3 Thunderstorms

A new sky, **Thunderstorm** (4 strikes a minute, E), in the scenario's sky list (not drawn for random weather).
`lightning.ts`:

- **Strikes:** drawn from a hash of the run's clock (at most one in each two seconds), so a replay sees and hears the
  same storm. They are 1.2–12 km away, spread evenly over the area, so far strikes are commoner; a third strike the
  ground.
- **The flash:** a single rise and fall lighting the clouds (most round the strike), the scene's fill light and the
  water's reflected sky, weaker with distance.
- **The bolt:** a branching, camera-facing ribbon for strikes to the ground, flickering with its return strokes.
- **Thunder:** after the light by the distance over the speed of sound (343 m/s). A rumble of filtered noise, longer
  and duller from far off, with a crack when the strike is near.
- **Light:** under a thunderstorm's cloud the day is about half as light as under an overcast (E).
- **Photosensitivity** (WCAG 2.3.1): no part of the picture flashes more than three times a second.
  - Each strike is one rise and fall of the light, never a run of flashes.
  - Strikes are at least two seconds apart.
  - The bolt's flicker is confined to the thin bolt, a small part of the view.
  - With reduced motion asked for, the flash is softer and slower and the bolt does not flicker.
- **Visual and sound only:** the physics never reads the strikes.

### 3.4 Wet surfaces

`materialFx.ts` (addWetness), on every lit material:

- **How wet:** the surfaces wet through in a couple of minutes of rain and dry over half an hour (E). Mist or fog leaves
  them damp. A new run starts as wet as its weather leaves them.
- **Darker:** water fills the pores, so porous, rough surfaces (stone, render, soil, wood) darken most (after Lagarde,
  2013).
- **Glossier:** a film of water smooths the surface, most on surfaces facing up.
- **Puddles:** once it has rained a while, puddles stand in hollows on the quays, roads, pavements and slipways, from a
  noise pattern, and grow as the rain goes on. Each is a smooth, level mirror: of the environment map, and of the low
  sky over the far side (about the haze's colour), weak looking down and strong at a glancing angle (Schlick's
  Fresnel). Roofs and cars stay without them.

### 3.5 Night

- **Waterfront lamps** (`lamps.ts`):
  - posts every 24 m along the towns' quay walls, a metre back from the edge, their lanterns 4.2 m up, lit from dusk
    to dawn (positions illustrative, not surveyed: E);
  - their heads glow as sprites;
  - the water reflects the 16 nearest the camera, each light drawn into a streak towards the viewer by the waves'
    tilt, as lights across a harbour are.
- **Navigation lights** existed already.
- **Lit windows:**
  - each building has its own share of rooms in use (from a holiday let all but dark to a busy house), fewer late at
    night: from 22:30, most houses are dark by 01:30, and early risers light theirs from 05:30;
  - shops stay lit until between 21:00 and 22:30 (Dartmouth time, summer or winter);
  - each room's light is its own: tungsten, LED, drawn curtains or a television's flicker.

### 3.6 Vegetation

- **The seasons from the date** (`trees.ts`):
  - spring's fresh green (from mid-April, deepening by June);
  - autumn's gold and bronze (from October);
  - bare crowns from late November to April;
  - about one tree in seven evergreen.

  Each tree is a few days early or late. The far woods, drawn by the land's picture where the planted trees stop,
  take the same season.
- **Wind:**
  - the trees bend and sway with the wind at the camera (from the wind field), more at the top, with a flutter of
    leaves (a vertex shader on the instanced trees);
  - the grass shows lighter bands running downwind as gusts bend it.

### 3.7 Measurements

Tranche 2's build (16fc053) and this one were served side by side and timed in turn on the same machine, the same
four views and method as §1.5 (`tools/gfx-bench.mjs`, ms for four frames, 1280 × 720), each twice, in the opposite
order the second time. The benchmark now finishes the cloud noise before it times anything (in play it is made over
the first few seconds, §3.2), so Cinematic is timed with the volumetric clouds drawn. The same build differed by up to 40% between its two runs (High, river chase),
so only large changes mean anything.

| View | Low, tranche 2 | Low, tranche 3 | High, tranche 2 | High, tranche 3 | Cinematic, tranche 2 | Cinematic, tranche 3 |
| --- | --- | --- | --- | --- | --- | --- |
| Start Bay, chase camera | 420, 424 | 526, 407 | 934, 919 | 899, 911 | 1302, 1308 | 1400, 1561 |
| Start Bay, behind the wake | 455, 550 | 619, 564 | 1455, 1006 | 1063, 999 | 1415, 1378 | 1391, 1492 |
| River, chase camera | 779, 745 | 814, 758 | 2701, 2254 | 2374, 3161 | 3785, 4202 | 4135, 3989 |
| Harbour from the drone | 801, 779 | 857, 864 | 2720, 2654 | 2708, 2518 | 4675, 4104 | 4291, 4372 |

- **Low and High:** no change larger than the spread between runs, except the harbour from the drone on Low (about
  9% in both runs). That was mostly the sky (below), since fixed.
- **Cinematic:** the Start Bay views cost up to a fifth more, the volumetric clouds over open sea. The river views
  show no clear change.
- **Shader programs:** 9 or 10 more on Low and High, 6 more on Cinematic. The textures on materials are unchanged
  (39.4 MB, E).

The parts were timed against each other in one page (frames timed in turn, the part switched off; ms a frame, medians
of three; same caveat):

| Part | View | Cost |
| --- | --- | --- |
| Volumetric clouds | River chase and harbour drone, High, fair sky | none measurable (most rays are below the horizon and stop at once) |
| Volumetric clouds | Start Bay, looking just above the horizon, High, fair sky | 22% (896 → 1096) |
| The sky, drawn first (as built) | Harbour drone, Low | 9% (every pixel was shaded twice) |
| The sky, drawn after the opaque scene (now) | Harbour drone, Low | none measurable |
| The lamps and their streaks on the water | River chase, High, 21:30 in October | none measurable |
| The lamps' loop in the water's shader, by day | Harbour drone, Low | none measurable (skipped while the lamps are off) |
| Finding new materials to wet, each frame | Harbour drone (2,109 objects) | 0.2 ms of the processor a frame |

- **At start-up** (processor, spread over frames):
  - the sky's tables take about 0.12 s, and a new sky view about 0.03 s when the sun, the camera's height or the
    haze has changed enough;
  - the cloud noise (Ultra and Cinematic) about 1.1 s, a few milliseconds a frame over the first 256 frames (E).
- **Screenshots:** the sky before and after, the volumetric clouds, and the seasons, lamps, storms and rain are in
  `docs/graphics/tranche3-2026-12-29/`.

### 3.8 Not done

- **No real GPU** has drawn any of this (#32). The volumetric clouds most need checking on real hardware.
- **No moon.** The night sky is airglow and stars.
- **Lightning** does not strike anything in the scene, and there are no cloud shadows.
- **Rain on surfaces:** no running water on walls or splashes on quays.

## 4. Tranche 4: optimisation

The scene's cost was measured first, pass by pass and part by part (a probe that counts each pass's draw calls and
triangles by the scene's groups, and the memory each group holds), so the work went where the cost was. On High, from
the chase camera in the river, a frame was 1,523 draw calls and 13.2 million triangles:

- 7.3 million for the sun's shadow maps;
- 3.0 million for the water's reflection;
- 2.9 million for the screen.

Most of the shadow and reflection triangles were small things far off: parked cars, people, pontoon cleats and
railway sleepers across the whole town, the woods' full trees out to 850 m, and every tree in range casting a shadow.
Memory on High (E, each buffer counted once) was about 205 MB of geometry, 60 MB of textures and three 2048² shadow
maps.
The largest parts of the geometry:

| Part | MB |
| --- | --- |
| The ground (the map and the town's finer grid) | 58 |
| The traffic's models | 43 |
| Buildings | 30 |
| The landmarks' details | 19 |
| Coast rocks | 13 |
| Roads | 12 |

### 4.1 Level of detail

- **Small scenery in tiles** (`src/render/detail.ts`). Each kind of small detail was built across the town as one
  mesh. Now each is split into tiles 150 to 250 m across, and each tile is drawn within a distance and casts a shadow
  within a shorter one:

  | Part | Drawn within | Shadow within |
  | --- | --- | --- |
  | Parked cars | 900 m | 300 m |
  | The landmarks' details | always | 700 m |
  | Railway sleepers | 450 m | 150 m |
  | Pontoon cleats and hoops | 300 m | 100 m |
  | Pontoon and jetty piles | 900 m | 250 m |
  | People on the quays and pontoons | 500 m | 120 m |
  | Benches | 400 m | 120 m |

  - The distances are E: a 0.3 m cleat is about a pixel at 300 m on a 1280 × 720 screen.
  - They are scaled by the preset: × 0.6 on Low, × 1.5 on Ultra and Cinematic.
  - The people, cars, sleepers and cleats are also left out of the water's reflection, where each was a few pixels.
- **Street life and moorings.** The moving cars (within 900 m), the walkers (450 m) and the mooring buoys (700 m) are
  drawn only near the camera. They are packed at the front of their instanced meshes, so the far ones cost nothing.
- **Trees** (`src/render/trees.ts`) now have four bands where they had three:
  - full lobed crowns (about 140 triangles) within 350 m, where the lobes stop showing (E);
  - each tree's kind in a single crown (about 40 triangles) out to 850 m;
  - one shape per family beyond that;
  - impostors (crossed quads) beyond 1.4 km on Low, Medium and High. They were on Low only.

  Trees cast shadows only within the shadow maps' reach (1.1 km), and impostors none.
- **The ground's levels were picked by the wrong distance.** three.js picks a LOD's level by the camera's distance
  to the LOD's own position, and every ground chunk's position was the map's origin (the Royal Dart Yacht Club). So
  the whole map switched its detail at once: all fine near the club, all coarse from Start Bay. Each chunk now sits at
  its own centre.
- **Buildings: no distance levels, unlike the plan.**
  - All the buildings together come to about 180,000 triangles (E, from their 30 MB of vertices), fewer than the
    woods draw within 850 m.
  - They are merged in tiles 800 m across, so a distance level would rarely switch.
  - Occlusion hides those behind the hills (§4.2), which from the bay is most of them.
- **Shadow maps are redrawn less often** (`src/render/sunlight.ts`):
  - the nearest cascade, with the boat's own shadow, every frame;
  - the two farther ones, mostly woods, ground and town, on alternate frames;
  - any of them at once when the camera has moved 10 m or turned 3° since it was drawn (E).

  A map not redrawn keeps the matrix it was drawn with, so its shadows do not slide.

### 4.2 Occlusion

`src/render/occlusion.ts` uses the ground itself as the occluder:

- Every fixed piece of scenery is registered as a group with its bounds.
- The map is divided into 64 m cells, each taken at its lowest point in the 8 m elevation grid and the 4 m town grid.
- From the camera, a sight line is traced over those cells to every cell that holds scenery. This gives the height a
  thing there must reach to be seen.
- A group lower than that in every cell it covers is hidden. It moves to a layer that the camera, the reflection
  camera and the shadow pass do not draw.

It errs towards showing:

- the eye is taken 8 m above the camera, in m ODN, so a high tide lifts it with the water;
- a thing must be 5 m plus 1% of its distance below the sight line to be hidden (E);
- everything within 400 m of the camera is drawn (E);
- trees and buildings hide nothing.

A new set of sight lines is traced each time the camera moves 30 m or rises 4 m. About 12,100 cells are traced,
3,000 a frame (1,500 on Low), so a sweep takes 5 frames (9 on Low), and the last sweep's answer holds meanwhile. After
a jump of more than 150 m (a cut, a restart elsewhere), everything is shown until the new sweep is done. Things that
move (the traffic, the trains, the woods' chunks as they are built and dropped) are looked up every 8 frames, against
the last sweep, where they are then. A cell that sweep did not trace is traced when something comes into it.

**Why not precomputed, as planned.** Worked out from the camera, the answer holds for the camera's own height: the
drone sees the town over the hills, and a boat does not. It also needs no data file. A whole sweep costs about
6 to 9 ms in the page (software rendering, this machine, E), about 2 ms a frame (1 ms on Low) while it runs.

**How the method was chosen.** Cheaper horizon sweeps (XDraw: each cell's horizon from its neighbours') were tried
first. They were measured against exact sight lines over the real ground:

- taking the lower neighbour hid a quarter less than exact lines did;
- interpolating between neighbours wrongly hid moored boats up the river, where the sight line runs along a narrow
  valley (a horizon of 27 m against a true −5 m).

Exact lines on 64 m cells hid 90% of what exact lines on the 8 m grid hid, in 9.8 ms a sweep in Node. On 32 m cells
they hid 92%, in 75.6 ms.

**Checked by eye.** The same views were drawn with occlusion on and off, at six places: Start Bay towards the harbour
mouth, the harbour mouth, both ways from Dart Marina, off Noss, and towards Dittisham. Nothing on land or water was
missing. The only differences were leaves swaying, whitecaps and the moving ferry, cars and people. Two drawings with
occlusion on differed more than on did from off.

Draw calls and triangles in all passes, with occlusion off and on (High):

| View | Draw calls, off | Draw calls, on | Triangles, off | Triangles, on |
| --- | --- | --- | --- | --- |
| Start Bay, 4 m up, towards the harbour mouth | 1,535 | 668 | 1.87 M | 1.04 M |
| Below Dittisham, looking up the river | 467 | 386 | 2.54 M | 2.22 M |

From the bay it hides 913 of the 1,513 groups, and towards Dittisham 1,301. Most of those are small, so the draw
calls fall further than the triangles. From the river chase camera off the yacht club, where the town is in view, it
hides 533.

### 4.3 Terrain streaming

`src/render/terrainStream.ts`. Each of the 287 ground chunks had its finest grid built at load: the whole map at
8 m, and the town at 4 m. The ground was about 58 MB of geometry, most of it those fine grids, though the camera only
needs them within a few hundred metres.

Now each chunk's fine level starts as its next level's geometry, so no hole shows. The fine grid is built when the
camera comes within 300 m of the distance at which it shows, and freed when the camera is 700 m beyond it (both E).
It builds two chunks every 8 frames, nearest first, or all at once after a jump of 400 m. About 40 to 70 chunks are built
around the camera at a time.

Measured geometry (E, each buffer counted once):

| Geometry | Tranche 3 | Tranche 4 |
| --- | --- | --- |
| On High | 205 MB | 164 MB |
| The ground, on High | 58.5 MB | 18.6 MB |
| On Low | 203 MB | 162 MB |

These were taken at the start, off the yacht club, with 52 chunks' fine grids built.

**The buildings are not streamed.** They are merged into meshes 800 m across at load. Streaming them would mean
building those again on the move, for about 30 MB. Distance levels and occlusion already keep the far and hidden ones
from being drawn.

### 4.4 Textures

- **On Low** (`src/render/textureBudget.ts`), textures drawn in the browser that are larger than 512 pixels on a
  side are drawn again at 512:
  - the scenery's, at load: the Noss marina lettering, the Royal Castle's and the yacht club's signs;
  - each vessel's name, as the vessel is built. Each was drawn 1,024 pixels wide, and that was most of the saving.

  On Low, the textures fell from 48.9 MB to 31.9 MB (E, each counted once with its mipmaps). The survey had expected
  little, having looked only at the largest single textures. The player's boat keeps its own.
- **KTX2 (Basis Universal):** not used. There are no photographic textures to compress yet. It belongs with tranche
  5, if that brings any.

### 4.5 Shaders compiled before the first frame

Changing the graphics (a preset chosen, or the game lowering it when frames run slow) used to compile the new shaders
in the next frame, a stall. Now the view compiles every shader in the scene first (`compileAsync`, where the browser
compiles in parallel), including the hidden ones. Meanwhile the "Preparing the 3D view…" notice shows and the game
does not run. Without parallel compiling (measured earlier: slower), the shaders compile as they are first drawn, as
before.

### 4.6 Measurements

Tranche 3's build (d04c5b4) and this one were served side by side and timed in turn on the same machine, by the same
method as §1.5 (`tools/gfx-bench.mjs`, ms for four frames, 1280 × 720). Each was timed twice, in the opposite order the
second time. A fifth view was added: from Start Bay, 4 m up, towards the harbour mouth, where the hills hide most of
the towns.

| View | Low, tranche 3 | Low, tranche 4 | High, tranche 3 | High, tranche 4 | Cinematic, tranche 3 | Cinematic, tranche 4 |
| --- | --- | --- | --- | --- | --- | --- |
| Start Bay, chase camera | 331, 331 | 295, 292 | 752, 866 | 630, 649 | 1180, 1158 | 935, 924 |
| Start Bay, behind the wake | 347, 351 | 308, 304 | 818, 809 | 672, 707 | 1318, 1221 | 1018, 979 |
| River, chase camera | 625, 717 | 483, 479 | 1979, 1943 | 1222, 1292 | 3479, 3279 | 1884, 2123 |
| Harbour from the drone | 659, 674 | 517, 513 | 2429, 2191 | 1457, 1428 | 3542, 3637 | 2103, 2100 |
| Start Bay, towards the harbour mouth | 434, 427 | 320, 314 | 854, 907 | 686, 623 | 1440, 1439 | 1024, 1012 |

- **Every view is faster on every preset**, each by more than its own spread between runs (at most 14%):
  - Low, 11 to 28%;
  - High, 15 to 38%;
  - Cinematic, 20 to 42%.

  The river and the harbour gain most, where the woods and the town's small things were.
- **Draw calls and triangles** for the screen and the shadow maps, as three.js counts them (the reflection is drawn
  separately and not counted here). On Cinematic, the bloom's last pass resets the count, so it is not shown.

  | View | Calls, tranche 3 | Calls, tranche 4 | Triangles, tranche 3 | Triangles, tranche 4 |
  | --- | --- | --- | --- | --- |
  | Start Bay, chase camera, High | 233 | 136 | 2.65 M | 0.31 M |
  | River, chase camera, High | 1,186 | 854 | 10.2 M | 3.55 M |
  | Harbour from the drone, High | 1,303 | 994 | 10.8 M | 3.93 M |
  | Start Bay, towards the harbour mouth, High | 1,328 | 594 | 4.44 M | 0.97 M |
  | River, chase camera, Low | 374 | 319 | 2.65 M | 1.17 M |
  | Start Bay, towards the harbour mouth, Low | 1,196 | 590 | 2.30 M | 0.87 M |

- **Shader programs:** 6 more on High, for the far trees' impostors, which High now draws. Low and Cinematic are
  unchanged.
- **The final build** (with the halved sweep on Low and the vessels' lettering shrunk) was timed again on Low, with
  both builds settling for twelve frames instead of six, so the sweep after the camera's move is done before the
  timing (`tools/gfx-bench.mjs` now settles for twelve). The times, in the table's order, were within the spread
  above:
  - tranche 4: 292, 309, 494, 524 and 322;
  - tranche 3: 337, 370, 631, 689 and 426.

### 4.7 Not done

- **No real GPU** has drawn any of this (#32). The saving in draw calls should matter more on a phone than it does
  in software rendering, where the pixels cost most. That is unmeasured.
- **The buildings are not streamed** (§4.3).
- **No texture compression** (§4.4).
- **Occlusion by buildings and trees:** the ground alone hides things. In the town, buildings hide the streets behind
  them, but that would need sight lines through the buildings.
- **The traffic's models** are now the largest part of the geometry (43 MB on every preset). They are kept as
  twelve liveries of each size; colouring one model per size for each vessel would save most of it.

## 5. Tranche 5: landmarks

The owner lifted the scenery freeze on 30 Dec 2026 for this tranche and the next. The eleven landmarks of the brief
are listed in **docs/LANDMARKS.md**, each with what it is drawn from and what it is not, and the same notes are in
the app's Layers panel. The claim for each is recognisable massing from its outline and photographs; none is called
accurate, as nobody who knows the place has checked them.

### 5.1 Sources

- **Outlines:** OpenStreetMap's, from the cached Overture extract (docs/SOURCES.md G1). Overpass could not be
  reached from here (the connection failed three times), so no fresh query was made.
- **Photographs:** 24 on Geograph, all CC BY-SA 2.0 (docs/LANDMARKS.md LM1–LM24). Wikimedia Commons refused
  automated requests ("too many requests"). Geograph's subject positions were used with the outlines to tell which
  outline is which building.
- None of the photographs is shipped. The models are drawn in code.

### 5.2 What was built

- **Outlines holding several buildings** are drawn in parts (`LandmarkSpec.parts`, `partsOf`, `sliceRing` in
  `src/render/landmarks.ts`): slices along or across the outline, each with its own walls, roof, heights and details.
  The slices tile the outline exactly. Used for the Quay terrace and the cottages at Dittisham, St Petrox and Greenway
  House.
- **Dittisham:** the Quay terrace is the Ferry Boat Inn (pink, its board across the front, the bar's bay window), a
  grey stone house and a cream one. The cottages north of it are blue, pink, white, yellow and a taller grey house. A
  pale blue house with pointed windows stands behind the pub.
- **The Anchorstone Café** has no outline at Dittisham. It is a bespoke model (`src/render/dittisham.ts`): a timber
  kiosk with a glazed front and a deck on the sea wall, a white marquee and its name board, placed within about 12 m
  of its photograph's reference. The OSM outline named for the café is in Dartmouth by the North Embankment. It is
  unverified, and it is drawn there as an ordinary building (§10 item 3).
- **Greenway House:** a white three-storey block of five bays behind a cornice, between single-storey colonnades on
  columns, a porch at the door, and a stack at each end. From the river it shows only through the trees, as the
  photographs show it (LM24). Its boathouse is stone under slate.
- **Dartmouth Castle:** the square tower (14.5 m above its base, E), a stair turret rising above it, and the round
  tower at the water, with lower walls between. **St Petrox:** three gables side by side and its west tower.
  **Kingswear Castle:** grey-buff, as in daylight; it was near-black before.
- **Dart Haven Marina:** the chandlery (white, a dark solar roof, DARTHAVEN CHANDLERY and DARTHAVEN MARINA across the
  front), the reception, and an illustrative boatyard: a blue travel hoist with a motor cruiser in its slings, and
  three boats on stands (`src/render/darthaven.ts`).
- **Unchanged:** the Dartmouth and Kingswear waterfronts, Noss and Sandquay. They were already built from the owner's
  photographs and the Geograph pictures V2–V7; docs/LANDMARKS.md lists them.

### 5.3 Checks

- **Pictures** of each landmark were taken before and after, from the water, on High at midday (software renderer),
  and compared with the photographs. Dittisham's Quay reads in the photographs' order and colours. Greenway House is
  hidden from mid-river as it is in LM24, and shows from its lawn.
- **Tests:** `tests/render/landmarks5.test.ts` (the slices tile their outline; the pub is the south end of the
  terrace, nearest the photographs' reference; Greenway's parts; the café's place; the signs; the notes for all
  eleven, none claiming accuracy) and an end-to-end check (`tests/e2e/graphics.spec.ts`).

### 5.4 Measurements

Tranche 4's build (dfee440) and this one were served side by side and timed in turn by the method of §1.5
(`tools/gfx-bench.mjs`, ms for four frames, 1280 × 720, software renderer), twice, in the opposite order the second
time, on Low and High. The machine was busier and less steady than for §4.6: the same build's two runs differed by up
to 45%, so only a difference larger than that would show.

| View | Low, tranche 4 | Low, tranche 5 | High, tranche 4 | High, tranche 5 |
| --- | --- | --- | --- | --- |
| Start Bay, chase camera | 341, 444 | 424, 374 | 956, 1027 | 751, 778 |
| Start Bay, behind the wake | 365, 535 | 347, 396 | 890, 849 | 843, 798 |
| River, chase camera | 577, 655 | 567, 752 | 1603, 1822 | 1521, 1436 |
| Harbour from the drone | 695, 605 | 654, 678 | 2134, 2130 | 1953, 1588 |
| Start Bay, towards the harbour mouth | 379, 406 | 387, 478 | 1000, 749 | 794, 741 |

- **No change in the time** beyond the spread between runs, on either preset.
- **Draw calls:** 2 or 3 more where the harbour is in view (the boatyard's boats and the lettered boards), none at sea.
  **Triangles:** under 0.01 M more.
- **Texture memory:** 0.6 MB more on Low, 2.5 MB more on High, for the four lettered boards (the Ferry Boat Inn,
  the Anchorstone Café and Dart Haven's two). **Geometries:** about 34 more (the boatyard's models and the boards).
- Dittisham and Greenway are 3 to 4 km up the river from all five views, so these views barely see their changes. No
  view there was timed.

### 5.5 Not done

- **Nobody who knows the place has checked any landmark.** That is what would let any of them be called accurate.
- **Interiors, gardens, gun ports, window tracery, hanging baskets, the solar panels as panels**: not modelled.
- **Commons images and a fresh OSM query**: not reachable from here (§5.1).

## 6. Tranche 6: living scenery

Visual only: nothing here changes the simulation, and nothing added is solid. Each kind has a fixed allowance per
preset, so the harbour's size does not change the frame's cost.

### 6.1 What was already there

- **The Dartmouth Steam Railway** (`railway.ts`), **the ferries and the river boats**, people, cars and moving flags.
- **Marina boats leaving and returning:** all three marinas (Dart Haven, Dart Marina and Noss on Dart) already send
  motor cruisers, yachts under engine and RIBs out to sea and upriver and back to their berths (`src/sim/env/traffic.ts`).
  They are part of the simulation: solid, and the same in the physics and the picture.
- **Moorings swinging to the tide and the wind:** each moored boat lies head to the stream, and head to the wind in slack
  water, blending between the two as the stream rises (`src/sim/race/anchored.ts`). The physics and the picture use the
  same pose. The picture updates it every 2 s of the run: the swing at the turn of the tide takes many minutes, so the
  steps are under a degree (E).

### 6.2 What was added

- **Seabirds and seals** (`src/render/wildlife.ts`), each kind one instanced mesh:
  - **gulls** wheeling over the town quays, the Boatfloat, Kingswear, Dart Haven, Sandquay, Noss and Dittisham's
    quay, banked into their turns, a few wingbeats and then a long glide;
  - **gannets** patrolling Start Bay offshore, now and then tipping over into a dive with their wings drawn back, a
    splash where they strike, a few seconds under, then sitting on the water and labouring off it again;
  - **cormorants** standing on the islets off the mouth above high water, facing roughly south (out to sea, E), a third
    with their wings held out to dry;
  - **seals** hauled out on the rocks between the tides at low water; when the tide covers their rock they swim near
    it with their heads up for half a minute at a time.

  The wings flap in the vertex shader. A bird is under 40 triangles; all the birds on the top preset are under 3,000.
  Where the cormorants stand and the seals haul out is found on the rocks as drawn: points dropped onto the islets and
  the coast's boulders, above high water and on ground no steeper than about 60° for the birds, between the tides and
  no steeper than about 45° for the seals.
- **Moored boats riding the water:** the nearest moored and berthed boats heave, pitch and roll on the drawn sea over
  their length, as the traffic does (a long hull rides short chop flat). In runs that feel the waves they also rock in
  the wakes the physics feels: a ferry's wash passing through the moorings lifts and rolls each boat in turn
  (`addSlopeRide`, `src/render/frames.ts`). The rest lie still as before. Only the picture moves: the physics' outline
  of a moored boat is unchanged (heave, pitch and roll do not move it on the water).

### 6.3 Allowances per preset

| Preset | Gulls | Gannets | Cormorants | Seals | Moored boats riding |
| --- | --- | --- | --- | --- | --- |
| Low | 10 | 3 | 8 | 3 | 0 (they lie still) |
| Medium, High | 24 | 6 | 14 | 5 | 24 |
| Ultra, Cinematic | 36 | 10 | 20 | 7 | 48 |

Six draw calls for the wildlife on every preset, no shadows. All numbers are estimates (E), chosen for the eye.

### 6.4 Measurements

Tranche 5's build (da9edfd) and this one, timed by the method of §1.5 (ms for four frames, 1280 × 720, software
renderer): High twice, in opposite orders, and Low once. The run-to-run spread on this machine was up to 20%.

| View | Low, tranche 5 | Low, tranche 6 | High, tranche 5 | High, tranche 6 |
| --- | --- | --- | --- | --- |
| Start Bay, chase camera | 418 | 377 | 930, 977 | 772, 884 |
| Start Bay, behind the wake | 387 | 394 | 832, 1029 | 905, 961 |
| River, chase camera | 760 | 613 | 1593, 1675 | 1762, 1485 |
| Harbour from the drone | 734 | 643 | 1870, 1960 | 1701, 1784 |
| Start Bay, towards the harbour mouth | 421 | 398 | 834, 815 | 826, 827 |

- **No change in the time** beyond the spread, on either preset.
- **Draw calls:** 5 more in every view (of the six wildlife meshes, one with nothing to draw at the
  time).
  **Triangles:** about 1,700 more. **Shader programs:** 4 more on Low and 8 on High (the birds' and seals' materials in
  their variants).
- The riding moored boats cost no draw calls (they are moved within the meshes they were in). Their cost is CPU work:
  samples of the drawn sea (and of the wakes) for each of 24 or 48 boats a frame.

### 6.5 Not done

- **Dinghies sailing:** they would be new traffic, which the boats can hit. That is a simulation change and would need
  the waves rules' gate (`+waves`) to keep recorded runs replaying as they were.
- **The travel hoist at work** (lifting a boat out at Dart Haven): drawn standing.
- **Gulls landing** on roofs, posts and boats; **birds following the ferries**; **herons and egrets** on the mudflats.
- **People at work in the marinas** (on the pontoons, in the boats).
- **Where the wildlife is** follows what is usual for the Dart, not a survey: nobody who knows the place has checked it.
- **Close to, the birds and seals are too plain** for the standard the owner set the same day (§7): a cormorant is a
  dark spindle, a seal a grey capsule, and the islets and boulders they stand on are faceted. From a boat at racing
  distance they read as birds and seals; from the drone camera, or close to, they do not. Gull Britannia's jointed
  birds, built to each species' measurements and painted in its plumage, and its grey seal, are the models to replace
  them with (§7.3).

## 7. The standard: Gull Britannia (set 30 Dec 2026)

The owner, on 30 Dec 2026: "the standard for graphics should meet that of the following game:
https://drdk3.github.io/gull-britannia/".

### 7.1 What Gull Britannia is

The same owner's browser game, set in Dartmouth and Kingswear in an alternate June 1967 (repository
`DrDK3/gull-britannia`, MIT). It took SailSim's River Dart scenery, water, sky and rendering at commit `e3fa0ed` (its
`VENDORED.md`), 103 commits before this tranche, and has since added about 240 files to `src/render` and a view layer
of its own (`src/gull/view`, about 36,000 lines). The page itself could not be opened from this container (the host is
not on its network allowlist); the repository could, and its own screenshots (`public/shots/`) are the reference here.

### 7.2 Where SailSim falls short of it

From the game's screenshots against SailSim at the same places (the Embankment from the river, the Boat Float at low
water, Kingswear), SailSim on High, software renderer:

| | Gull Britannia | SailSim now |
| --- | --- | --- |
| Building fronts | Drawn per pixel on whole bays: sash windows with glazing bars, sills and reveals, doors with fanlights, shopfronts with fascias and blinds, quoins, string courses, slate-hanging, weathering under sills (`fabric/facade.ts`) | Flat colour with small window marks |
| Roofs | Slate courses, hips, lead flats, chimney stacks with pots (`fabric/roofs.ts`, `stacks.ts`) | Plain slopes; one stack on houses |
| Ground | A painted mask over the town: tarmac, paving, setts, kerbs, grass, gravel, from CC0 photographs (`ground67/`, `photo/`) | The aerial drape, blurred close to |
| Trees and green | Kinds of tree from one instanced shape, leaf cards with photographed sprigs, hedges, lawns (`green/`) | Rounded clumps |
| The Boat Float at low water | Mud with standing water and channels, boats sitting on it | A flat dark floor |
| Stone and wear | One patina for every wall, roof and landmark: lichen, runs, soot, wet (`patina.ts`, `bump.ts`) | Clean flat colour |
| The finish | A tone curve with a softer toe (shade keeps its detail), haze by distance in the sky's colour (`src/gull/view/finish.ts`, `air.ts`) | three.js's ACES; exponential fog |
| Sky | Clouds on its middle preset | Clouds on Ultra and Cinematic only |
| Wildlife | Jointed birds per species, a grey seal (`src/gull/view/fauna/`) | §6.5 |

Where SailSim is level or ahead: the sea (the shared wave field, wakes, whitecaps, spray: tranches 1 and 2), the
physically based sky and night (tranche 3), and the optimisation (tranche 4), which Gull Britannia took from SailSim.

### 7.3 The plan: bring it back, in the present day

The way to meet the standard is to bring Gull Britannia's render work back into SailSim, as Gull Britannia took
SailSim's: the files copied into the same paths, each change for SailSim marked, and a record of what came from where
(`docs/PORTED.md`, started with the first port). SailSim is today's river, not 1967's, so:

- what is research about form and material (sash windows, slate, render, setts, kerbs, tree kinds) comes across as it
  is;
- what is 1967 does not: the occupation and the game's set-dressing, the 1967 layout and buildings since rebuilt, the
  period colour grade, the 1967 boats; and the palette goes back to today's painted fronts (Gull Britannia's own
  research notes that today's strong colours are later than 1967);
- every piece is measured against the frame budgets of tranche 4 on each preset before it is committed, and Low keeps
  its present cost.

In order, the cheapest gain for the whole picture first:

1. **The finish:** the softer tone curve and the haze by distance. No new pass; every lit material. Done but for
   the haze (§7.4).
2. **Building fronts and roofs:** the facade and roof shaders, the bays fitted to each front, stacks and pots, with
   today's palette and shop trades. Done (§7.5).
3. **Stone and wear:** the shared patina and the shader-made relief.
4. **The ground:** the painted ground mask and the photographed surfaces (CC0, each licence recorded).
5. **Trees and green:** the instanced tree kinds, leaf cards, hedges and lawns.
6. **The Boat Float and the foreshore close to:** mud, standing water, channels.
7. **Wildlife models:** the jointed birds and the seal in place of §6's.
8. **Clouds on Medium and High** as Gull Britannia draws them on its middle preset.

What is of 1967 in what comes across is replaced with today's, or left out: §7.6 lists it.

Each step is a tranche of its own here, with pictures against Gull Britannia's at the same place, measurements, and
what was left out.

### 7.4 Step 1: the finish (done)

Brought across from Gull Britannia's `src/gull/view/finish.ts` into `src/render/finish.ts`, without the 1967 colour
grade and without the haze, which needs the sky's tables and the water to agree with it and comes with a later step.
Installed once, before the renderer is made (`installFinish`), into three.js's shared shader chunks, so every lit
material has it:

- **The tone curve:** a filmic curve that matches three.js's ACES fit from a quarter of white upwards (within 0.01) and
  lifts the toe: 1% of white comes out at 15 of 255 instead of 3, so shadows keep their detail.
- **The wet line:** surfaces in the band from 0.6 m under to 0.42 m over the water's level are darker and glossier.
  Hulls are left out (they have their own wet band).
- **Matt surfaces:** the mirror of the sky fades with roughness, whole at 0.55 and gone at 0.85, so slate, render and
  tarmac seen from above are no longer the pale colour of the sky.
- **Shade:** the environment's diffuse light keeps its brightness but only 30% of the sky's colour, so the shaded side
  of a street is no longer the blue of the sky.
- **Paint:** paint keeps 75% of the sky's brightness in its mirror and 35% of its colour; chrome and glass keep all of
  it. Under the shadow cascades only (Medium and up).
- **Flat normals:** a face seen edge on had no normal (not a number, which the water's mirror spread as a black block);
  it is given one that looks at the eye.
- **Today's grade** (added with §7.5's brighter, cleaner town): the curve took about a sixth of the colour over the town
  (saturation 70 → 57), so Gull Britannia's grade came across too, without its postcard's blues and tints.

Measured on three views (High, software renderer: over Dartmouth, the Boat Float at low water, the harbour
in the evening):

| View | Mean brightness, before → after | Near-black pixels | Saturation |
| --- | --- | --- | --- |
| Over Dartmouth | 122 → 124 | 2.9% → 1.2% | −6% |
| The Boat Float at low water | 92 → 99 | 14.2% → 3.8% | −18% |
| The harbour in the evening | 76 → 80 | 13.9% → 10.2% | −15% |

The finish adds no pass, draw call or texture. Its shader cost is a few instructions in every lit material (E: not
timed apart from the rest).

### 7.5 Step 2: building fronts and roofs (done)

Gull Britannia's facade and roof shader (`src/render/fabric/facade.ts`, with `roofs.ts`, `bays.ts`, `shops.ts`,
`shopWindow.ts`, `goods.ts` and the files they need) now draws SailSim's ordinary buildings on every preset. Each
copied file and each change for SailSim is in `docs/PORTED.md`. The landmarks with models of their own (§5) keep them;
a landmark drawn from its outline takes the shader, with its own colour and covering.

What it draws, all in the shader (the only image is the shop windows' displays):

- **Fronts** in painted render, stucco with quoins and string courses, roughcast, bare stone and slate-hung upper
  floors. Paint weathers by the front's age, less than in 1967 (`TODAY_COAT`, E). Side walls take the front's render on
  most buildings, bare stone on one in ten and slate on one in twenty (E).
- **Windows** in bays fitted to each run of wall: sashes with frames, sills and glazing bars, set back in the wall,
  each pane mirroring a slightly different piece of the sky. A gable gets only small windows.
- **Doors** where the ground lets one stand: about every other bay on a street, always one on the main front.
- **Shops** on the street fronts of buildings the map tags as shops: a fascia with the trade's name, and displays
  behind the glass (Gull Britannia's own renderings). The trades are today's, not 1967's (`src/render/fabric/today.ts`,
  E).
- **Roofs:** slate in courses, old slate, tile, asbestos and iron sheets on sheds, and flat roofs in felt, lead,
  asphalt and chippings, with moss and lichen by age and aspect. Today's roofs carry about a third of 1967's weathering
  (`TODAY_ROOF_AGE`, E).
- **At night,** each house has its own share of rooms lit (fewer late at night) and the shops stay lit until they
  shut, as in tranche 3. Rooms are lit amber, cool white or by a television, and some have their curtains drawn. One
  room in four is dim, and house lamps are brightened to SailSim's night exposure (`HOUSE_LAMP_GAIN`, E).

What SailSim had to add for it (`src/render/dart.ts buildBuildings`):

- **The ground floor's level.** The shader draws a row of windows only where the sill is 0.4 m over the ground. At
  first, walls on sloping ground lost their windows, because the map's base for a building is the lowest ground under
  it. The ground floor is now set from the ground in front of the main front (the road's surface where there is one):
  the highest point along it, but no more than 0.6 m over the lowest, so the door still stands.
- **Storeys fitted to the wall.** A wall gets as many rows of windows as the map counts floors, with storeys a little
  lower where that holds them (Gull Britannia's `lowStorey`). A low wall of 2 to 2.6 m gets its one row.
- **The ground grid's error.** SailSim's ground is a 4 m grid and reads a few tenths of a metre high or low along a
  wall, so ground up to 0.6 m over the ground floor is taken as level with it.

Counted over every wall in the town (High), the shader draws 64,289 windows. Of the 28,230 pieces of wall that may
carry windows, 11,185 have none: most are the halves of a gable end split at the ridge, or walls under 2 m. The first
version had 49,772 windows and 14,357 empty pieces.

**Brighter and cleaner (the owner's choice, 30 Dec 2026).** As first committed the town read greyer than before. Measured
against a build of step 1 alone, step 2 had not taken the colour (saturation over the town 57 → 60) but had darkened it
(84 → 79); the colour had gone with step 1's curve. So:

- **Today's grade** (`src/render/finish.ts TODAY_GRADE`): Gull Britannia's grade without its postcard's blues and tints:
  colour 12% richer (least in deep shade and bright light) and a gentle contrast about the middle. The renderer's tone
  mapping is the curve and then this grade.
- **Less weathering:** paint to about six years at the worst (`TODAY_COAT` 0.35), blank sides and gables no older than
  that (`TODAY_SIDE_AGE`), a sixth of 1967's moss and lichen on the roofs (`TODAY_ROOF_AGE` 0.15) and their stains half
  as strong (`TODAY_ROOF_STAIN`), and a softer shade at the foot of the walls (`FOOT_SHADE`).
- **Fewer grey walls:** bare stone on a third of the stone-coloured fronts (from a half), on one side wall in twenty and
  slate on one in fifty; a dark plinth on a third of fronts; soot on one house in sixteen (all E).

Measured on the same views (High, software renderer). The tranche 6 build is from before both steps:

| Measure | Tranche 6 | Step 1 | Step 2 as first committed | Brighter and cleaner |
| --- | --- | --- | --- | --- |
| Over the town, low: mean brightness (of 255) | 76 | 84 | 79 | 77 |
| Over the town, low: mean saturation (of 255) | 70 | 57 | 60 | 70 |
| Along the embankment (the town's strip): brightness | 118 | 123 | 121 | 121 |
| The same: saturation | 68 | 53 | 55 | 61 |
| The town from the embankment at night: lit-window light (pixels over 40 of 255, by how far over) | 100% | | 55% | 60% |

- **Colour** is back to the tranche 6 build's over the town, and most of the way back along the embankment.
- **Brightness** is a little above the tranche 6 build's and below step 1's: the grade's contrast takes some of the
  middle down. Gull Britannia's own pictures are brighter still. Its palette is whiter, and the views are not the same.
- **Fewer lit windows at night,** but each one is a room: frames, glazing bars and curtains take some of the glass,
  and gable ends have few windows.
- **Cost:** the grade is a few instructions a pixel at the end of each frame, with no new pass (E: not timed); the rest
  are constants.

Cost, the same five views as §6.4 (frame time in ms, software renderer; High measured twice):

| View | Low before | Low after | High before | High after |
| --- | --- | --- | --- | --- |
| chase-sea | 391 | 402 | 758, 768 | 858, 749 |
| wake-stern | 414 | 397 | 879, 859 | 862, 803 |
| chase-river | 583 | 592 | 1650, 1634 | 1654, 1562 |
| drone-harbour | 662 | 657 | 1722, 1892 | 2194, 1762 |
| bay-harbour | 381 | 385 | 754, 748 | 834, 759 |

- **Draw calls, triangles and programs** are unchanged. There are three more textures: the trades' boards, the
  displays and a noise tile.
- **Low** is unchanged within the spread. Low uses the shader's shorter form, without quoins, string courses,
  rustication, chimney breasts, six-pane glazing bars, soot or door panels. Low keeps it (`FACADE_ON_LOW` in
  `dart.ts`), and the earlier material stays in the code as a fallback.
- **High:** the view over the harbour, mostly town, is about a tenth slower on average over the two runs (1,978
  against 1,807 ms), and one run was over the spread. The other views are within it. A real GPU has not been measured.
- **Download:** the main script is 169 kB larger (59 kB compressed). The shop windows' displays are an image of
  2.9 MB on Medium and up and 1 MB on Low, fetched when the first shop is drawn.

Left for later:

- The real pipes, hoods and lamps near the camera (`nearThings.ts`): the shader paints them at every distance.
- Wall plans and side-wall openings (`wallPlan.ts`, `sideWalls.ts`): Gull Britannia draws these from its 1967 survey.
- The landmarks' own models keep their earlier materials.

### 7.6 Today's town (31 Dec 2026)

The owner: "Update the scenery and accuracy of buildings to reflect the area as it is today: the Gull Britannia
scenery is from 1967 and needs to be adapted/updated."

Already today's before this: every building's outline and height (Overture Maps 2026, from OpenStreetMap and Microsoft's
footprints: SOURCES G1, G6), the landmarks (§5, from today's photographs), the roads, the marinas and the moorings.
What came across from Gull Britannia was its way of drawing, and with it some of its 1967. Gull Britannia's 1967 is
also not quite the real one: the game imagines Britain under occupation, and that showed in the shop windows (cards in
Russian, rationing, a censor's jokes) and on the door cards.

| What | Gull Britannia (1967) | SailSim now (today) | From |
| --- | --- | --- | --- |
| Which buildings are shops | A named building low in the town (173) | A building where a shop, cafe, restaurant or pub is today (157; 93 of them were shops before) | Overture places, Dec 2026 (G11) |
| Their trades | Dealt by chance from 1967's: drapers, bootmakers, tobacconists, a wool shop | Each shop's own: clothing 22, cafes 20, restaurants 17, gifts 13, pubs 13, estate agents 10, hairdressers 9, galleries 8, booksellers 7, delis 7, and 15 trades of fewer | G11 |
| The words on the window cards | Shillings and pence ("1/4", "9d", "7 gns"), rationing ("NO SUGAR", "ONE PACKET PER PATRIOT"), Russian ("ОЧЕРЕДЬ"), the regime ("WATCHES SET TO MOSCOW TIME", "DITTISHAM PERMIT NEEDED") | Today's: decimal prices (E), today's goods and services ("PASSPORTS CHECK AND SEND", "LOCAL HONEY FROM DARTMOOR", "SEA VIEWS NEW TO MARKET"). 183 of the 366 words changed; all 50 displays redrawn | GB2 |
| The travel agent's fourth poster | Onion domes, "MOSCOW BY COACH" | A river, a bridge and a clock tower, "LONDON BY TRAIN" | GB2 |
| The third door card | ПЕРЕРЫВ (Russian: on a break) | BACK SOON | |
| Shopfront paint | Dark green, maroon, navy, black, stone; gilt lettering on half | Navy, charcoal, dark green, black, sage, grey-blue and off-white, few maroons, the light ones painted all one colour; cream or white lettering, gilt on fewer (E) | |
| Windows | Timber sashes on every house | Replacement windows (no glazing bars, a mullion and a transom) on two houses in five away from the old shopping streets and one in seven in them (E) | |
| Shed roofs | Asbestos-cement on a third | On a tenth; profiled steel on more (E) | |
| Weathering, soot | 1967's | Painted within about six years, little moss, little soot (§7.5) | |

New trade words (in the lettering sheet's five free cells, and in place of the electricity showroom) borrow the display
of a trade that sells the like: CLOTHING the ladies' wear and the outfitter's, GIFTS the beach shop's buckets and the
china shop's, DELI the grocer's, and a PUB has veiled glass. GALLERY and ICE CREAM have displays of their own (in the
cells of the wireless shop and the tobacconist, which no shop of today's has), ICE CREAM the confectioner's for its second. Fascias carry the trade's word, never a business's name.

Not brought across at all: Gull Britannia's 1967 street lines and palette (`streets67.ts`, imported but not called),
its record's trades, and its near things (milk bottles on the step, coal bunkers: not drawn in SailSim).

Not yet today's, and open:
- Today's goods are in the displays the commonest trades use (31 Dec 2026, `tools/vitrine/today.py`): both clothes
  displays (breton tops, linen, a print dress, knitwear, shell gilets and jackets, deck shoes, a coil of rope), both cafes
  (an espresso machine and grinder on the counter, cakes under glass, a board of flat whites and crab sandwiches), the
  restaurant (wine, a tea light and a bud vase in place of the straw flask with a candle), and two new displays in cells
  no trade of today's uses: the gallery (paintings of the estuary, a bronze cormorant, pots, an easel) and the ice-cream
  parlour (a cabinet of tubs under curved glass, cones). Those seven cover 69 of the 157 shops (CLOTHING 22, CAFE 20,
  RESTAURANT 17, GALLERY 8, ICE CREAM 2; the two ladies' wear and outfitter cells are CLOTHING's). The rest are still
  Gull Britannia's 1960s goods with today's words: the gift shop's plastic bowls and dustpans, the china shop's dogs, the
  hairdresser's hood dryers, the chemist's carboys and box cameras, the deli's grocer's tins (and its second display, a
  grocer short of everything), the estate agent's mahogany frames, the post office's parcels tied with string. Left so by
  the owner's direction of 31 Dec 2026 ("Do not waste your time refining scenery that cannot be seen from the squib"):
  from the water a display is a few pixels across, and its goods read only as colour.
- No solar panels on roofs, satellite dishes, today's signs or street furniture.
- The places data carry some shops that have closed (the confidence and closed marks leave most out). No one has walked
  the streets to check which building has which shop.
- One trade a building: a long building with several shops shows the first by the order in `tools/geodata/today_shops.py`.

Pictures (High, software renderer; each pair is before above, after below; before is the brighter pass of §7.5):

- `docs/img/today/corner-cafe.jpg`: Dartmouth from above the old shopping streets. The building at the bottom left was
  an ironmonger by the old rule and is a house today; the red-brick corner building is a cafe today and has its
  shopfront, with the trade on the fascia.
- `docs/img/today/embankment.jpg`: the Embankment's row. The same three shops, now in sage, charcoal and grey-blue in
  place of navy, green and navy.
- `docs/img/today/kingswear.jpg`: Kingswear by the ferry. The low building on the quay has a shopfront today.
- `docs/img/today/windows.jpg`: three streets outside the old shopping streets. Replacement windows (a top light over a
  fixed light and an opener) on the grey, blue and stone houses, sashes on their neighbours.
- `docs/img/today/displays.jpg`: twelve of the 50 redrawn displays: the newsagent's two, the newspaper office, the
  post office, the estate agent, the cafe, the fish and chip shop, the grocer, the tobacconist, the sweet shop, the
  launderette and the hotel.
- `docs/img/today/goods.jpg`: today's goods (31 Dec 2026), seen as the Squib sees them: from the river at 2 m above the
  water, 45 to 50 m off, enlarged four times. Above, a clothes shop on the Embankment (1960s dresses on heads, then
  today's forms in red, yellow and navy on a light ground); below, the cafe on Kingswear's quay (Gull Britannia's
  formica and urn, then white tiles, a counter and its coffee machines). From the water these are the only changes: 200
  to 2,900 pixels in a shot of 921,600.

Landmarks, and the buildings of both waterfronts modelled from photographs (§5: at Kingswear the square's stone house,
the Royal Dart and the yacht club's buildings, for example), keep their own windows and fronts; the replacement windows
are on ordinary houses only.

Measured:

| Measure | Before (§7.5) | Today's town |
| --- | --- | --- |
| Buildings with a shopfront | 173 (GB's rule) | 157 (all from G11), 93 the same buildings |
| Trades | Dealt by chance from 25, in shares set by eye (E) | 24, each shop's own (G11) |
| Words painted in the windows | 366 | 366, 183 changed; none Russian, none pre-decimal, none of the regime (checked by `tests/render/todayShops.test.ts`) |
| The display sheet | 2,884 kB (3,840 × 3,840); half size 987 kB | 2,887 kB; 987 kB |
| With today's goods in seven displays (31 Dec 2026) | | 2,818 kB; 962 kB (the same size; the other 43 cells unchanged) |
| Draw calls, triangles, programs, textures | | unchanged (the same materials; new words are in the free cells of the same lettering sheet) |

Cost (frame time in ms, High, software renderer; two runs each, alternated):

| View | Before | Today's town |
| --- | --- | --- |
| chase-river | 1,674, 1,712 | 1,505, 1,595 |
| drone-harbour (mostly town) | 1,842, 1,912 | 1,708, 1,866 |
| bay-harbour | 765, 768 | 799, 949 |

- **Draw calls, triangles, programs and textures** are the same in every view (862, 895 and 647 calls).
- **Frame time** is within the spread between runs: the river and harbour views are a little faster, the bay a little
  slower, and one run of the bay is over the spread. The shader gains one branch for the replacement windows. A real
  GPU has not been measured.

## 8. Technique choices

| Technique | Used? | Why |
| --- | --- | --- |
| **Gerstner sum from a spectrum** | Yes | The physics needs the waves at any point, cheaply and exactly, on the CPU. A 27-component sum is identical on both sides, costs the physics 0.16 ms a frame, and draws convincingly with per-pixel normals. |
| **FFT spectral ocean** (Tessendorf) | Not yet | It gives richer short chop, but its heights live in GPU textures: the physics would need a GPU readback (a frame late, and stalling in WebGL2) or a second FFT on the CPU. **Proposal:** add FFT cascades on Ultra and Cinematic for waves shorter than about 3 m only. The physics filters those out over the hull anyway (the hull filter), so the boat and the drawing stay compatible. A WebGL2 build needs float render targets and about 2 × log₂N passes per cascade; it should be measured on a real GPU first. |
| **Planar reflection** | Yes (High and above) | The water is nearly flat, so one mirrored drawing is exact and works off-screen. Cinematic draws it at full resolution. |
| **Screen-space reflection** | No | It misses whatever is off-screen (the hills behind the camera, the sky near the horizon) and costs as much as a reduced planar pass in a scene this size. Kept as an option if planar reflection gets too dear in the town. |
| **Refraction and transparency** | Yes (tranche 2) | Traced to the bed in the shader. The bed's height is the physics' depth grid, so the refracted ray finds it directly and the bed is coloured from its material, absorbed along the path. No screen copy and no extra pass, with no gaps at the screen's edge. It does not show what is under the water but not in the grid (hulls, chains); a screen copy would. |
| **Fluid simulation** (SPH, shallow-water grid) | No | Too costly for the gameplay it adds. The wake map gives persistence and interaction for a few texture passes. |
| **Wake map** (render-to-texture) | Yes (Medium and above) | It persists, interacts, drifts on the stream and costs about the same for one boat or thirty. |
| **Physically based sky** (Hillaire 2020 tables) | Yes (tranche 3) | Sunrise, sunset, twilight and haze follow from one model, and the scene's light is taken from the same tables, so the sky and the lighting agree. The tables cost about 0.15 s of CPU at start-up, spread over frames. |
| **Volumetric clouds** (raymarched, reprojected) | Yes (Ultra and Cinematic, tranche 3) | Clouds with depth, lit through by the sun at its height. Quarter resolution with a fresh offset each frame keeps the cost to 40 steps a pixel: about a fifth more on a view mostly of sky, nothing measurable on one mostly of land and water (§3.7). A painted layer stays on the other presets, in the reflections and in the environment map. |
| **Occlusion by sight lines over the ground** | Yes (tranche 4) | The hills are the occluders that matter, and the ground is known in advance. Sight lines from the camera over 64 m cells cost about 10 ms each time the camera moves 30 m, spread over frames, and hold for the camera's own height (§4.2). |
| **GPU occlusion queries** | No | In WebGL2 a query's answer comes a frame or more late, so things pop in at the edge of a hill, and each query is a draw call of its own. |

## 9. The programme for the rest

Each tranche is a branch and a draft PR for the owner. The owner lifted the scenery freeze on 30 Dec 2026 for tranches 5
and 6.

### Tranche 2: water, the rest (done, §2)

Done as planned, with three differences:

- **Refraction** is traced to the bed in the shader, not done with a screen copy (§8).
- **The physics' copy of the wakes** is the trails' formula run on the boats' and vessels' recorded tracks, rather
  than a read of the wake map. The two share the formula and the sizes, so they agree.
- **Added:** the stream's lines on the water, and the fix for a breaking sea from a light air on a strong ebb (§2.4).

### Tranche 3: light and air (done, §3)

Done as planned, with these differences:

- **The volumetric clouds** are not in the reflections or the environment map, which keep the painted layer (§3.2).
- **Added:**
  - a darker day under a thunderstorm;
  - the far woods taking the season as the trees do;
  - lit windows following the hour (fewer late at night, the shops shutting).

### Tranche 4: optimisation (done, §4)

Done as planned, with these differences:

- **Occlusion** is worked out from the camera as it moves, not precomputed for each area of water (§4.2).
- **The buildings** have no distance levels and are not streamed: they are few triangles, in large tiles, and
  occlusion hides those behind the hills (§4.1, §4.3).
- **No texture compression:** there are no photographic textures yet (§4.4).
- **Added:**
  - the small scenery (cars, people, cleats, sleepers) in tiles by distance, and out of the reflection;
  - the shadow maps' farther cascades redrawn on alternate frames;
  - the fix for the ground's detail levels, which all switched by the distance from the map's origin.

### Tranche 5: landmarks (done, §5)

The eleven landmarks, from their outlines and 24 Geograph photographs, each labelled with what it is not
(docs/LANDMARKS.md). The Anchorstone Café's outline turned out to be in Dartmouth: the café is drawn at Dittisham
from its photograph, and the outline is left as an ordinary building.

### Tranche 6: living scenery (done, §6)

Gulls, gannets, cormorants and seals in a fixed allowance per preset; the nearest moored boats riding the sea and the
wakes. Marina boats coming and going and moorings swinging to the tide were there already.

### Tranches 7 onwards: the Gull Britannia standard (§7)

The finish, building fronts and roofs, stone and wear, the ground, trees and green, the Boat Float, wildlife models,
and clouds on Medium and High, brought back from Gull Britannia in that order.

### The desktop edition (needs an owner decision)

The brief asks for the highest fidelity on desktop and an attractive, playable browser edition. The same code can be
packaged for desktop:

- **Electron** bundles Chromium. Its WebGL2 (and later WebGPU) behaves the same on every machine, so Cinematic and the
  FFT ocean behave predictably. The download is about 100 MB.
- **Tauri** uses the system's web view. The download is small, but on Linux (WebKitGTK) and older macOS the WebGL2
  performance and features vary.

**Recommendation:** Electron, if the desktop edition is for the highest fidelity. **WebGPU** (three.js's
WebGPURenderer) later, for compute-shader FFT waves and GPU-driven culling, once it is in every browser the owner
targets.

## 10. What needs the owner

1. **The scenery freeze (#29):** lifted by the owner on 30 Dec 2026 for the landmarks and living scenery (tranches 5
   and 6).
2. **Reference photographs:** where Geograph had few views (the Anchorstone Café: one; Kingswear Castle: one) or
   none used this time (Sandquay and Noss from the water, which rest on the owner's photographs of 5 Nov 2026).
   Photos the owner takes are best: no licence question.
3. **The Anchorstone Café:** OSM's outline named for it is in Dartmouth by the North Embankment (−275, 733), and there
   is none at Dittisham. The café is drawn at Dittisham from its photograph (§5.2). Is the Dartmouth outline another
   café of the same name, or mislabelled? Someone who knows the town could say.
4. **The desktop edition:** Electron or Tauri, or none for now.
5. **A real-GPU check:** someone runs the device check (Settings → Device check) on a gaming PC, a laptop with
   integrated graphics, and a phone, on each preset. Every figure here is from a software renderer.
6. **CC0 texture libraries** (Poly Haven, ambientCG): blocked from this container. If photographic textures are
   wanted for rock, sand and stone, the environment's network allowlist needs them, and each texture's licence is
   recorded in `docs/SOURCES.md`.
7. **A check of the landmarks** by someone who knows the place (docs/LANDMARKS.md): the only way any of them could be
   called accurate.
8. **Gull Britannia's code here (§7.3):** both projects are MIT, and Gull Britannia's licence carries its own copyright
   line, where SailSim's says "The SailSim authors". The owner holds both: say whether code brought back should keep
   Gull Britannia's line beside SailSim's (`docs/PORTED.md` points to it meanwhile) or come under SailSim's alone.
9. **The Gull Britannia page itself** (drdk3.github.io) is not on this container's network allowlist, so the game was
   judged from its repository and screenshots, not played. Allowing the host would let the pictures be matched view
   for view.
10. **How weathered today's town should look (§7.5):** answered by the owner on 30 Dec 2026: brighter and cleaner.
    Done (§7.5).

Estimates are marked E in the code and here. Nothing here is checked against the real place by someone who knows it,
and no claim of accuracy is made.
