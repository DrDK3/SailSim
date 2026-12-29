# Graphics fidelity: what is done and the programme for the rest (29 Dec 2026)

The owner asked for the highest graphical fidelity free tools and practical hardware allow, "comparable to a modern,
premium independent racing game", with water the most important element. The brief covers water (twenty-two
features), regional water character, environment graphics, eleven named landmarks, living scenery, and five graphics
presets. That is several months of work. This document records:

- what the first tranche (branch `water-fidelity`) does;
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
- **Not yet:** the physics does not feel other boats' wakes, and the CPU ride (the boats' heave) ignores the wake
  heights.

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

## 2. Technique choices

| Technique | Used? | Why |
| --- | --- | --- |
| **Gerstner sum from a spectrum** | Yes | The physics needs the waves at any point, cheaply and exactly, on the CPU. A 27-component sum is identical on both sides, costs the physics 0.16 ms a frame, and draws convincingly with per-pixel normals. |
| **FFT spectral ocean** (Tessendorf) | Not yet | It gives richer short chop, but its heights live in GPU textures: the physics would need a GPU readback (a frame late, and stalling in WebGL2) or a second FFT on the CPU. **Proposal:** add FFT cascades on Ultra and Cinematic for waves shorter than about 3 m only. The physics filters those out over the hull anyway (the hull filter), so the boat and the drawing stay compatible. A WebGL2 build needs float render targets and about 2 × log₂N passes per cascade; it should be measured on a real GPU first. |
| **Planar reflection** | Yes (High and above) | The water is nearly flat, so one mirrored drawing is exact and works off-screen. Cinematic draws it at full resolution. |
| **Screen-space reflection** | No | It misses whatever is off-screen (the hills behind the camera, the sky near the horizon) and costs as much as a reduced planar pass in a scene this size. Kept as an option if planar reflection gets too dear in the town. |
| **Refraction and transparency** | Next | Proposal: copy the opaque scene's colour and depth before the water, then distort the copy by the water's normal and fade it with depth. Clear shallows over sand and mud, murky deep water. High and above. |
| **Fluid simulation** (SPH, shallow-water grid) | No | Too costly for the gameplay it adds. The wake map gives persistence and interaction for a few texture passes. |
| **Wake map** (render-to-texture) | Yes (Medium and above) | It persists, interacts, drifts on the stream and costs about the same for one boat or thirty. |

## 3. The programme for the rest

Each tranche is a branch and a draft PR for the owner. Tranches 2 to 4 need no owner input. Tranche 5 needs the
scenery freeze lifted (§4).

### Tranche 2: water, the rest (no owner input)

- **Refraction and transparency** (§2), and the colour of shallow water over sand and mud.
- **Exposed mudflats:** a wet sheen where the falling tide has just uncovered the mud, and drying over the hours after
  (the tide height is already drawn).
- **Shoreline:** a swash line that runs up and back with the swell on the open beaches; foam lines along the rocks in
  Start Bay.
- **Whitecaps:** the thresholds tuned against Beaufort descriptions, as they look sparse at 16 kn. Foam streaks along
  the wind at force 5 and above.
- **Spray:**
  - airborne spray blown off the crests in strong wind;
  - splashes where the bow meets a wave, sized by the relative speed;
  - planing pleasure craft with a raised bow, a flat stern wash and a rooster tail (Squibs do not plane).
- **The physics feels other boats' wakes:** sample the wake map's heights for each boat (a CPU copy of the trails'
  Kelvin patterns, as the GPU draws them).
- **Regional character, checked against the brief:**
  - Start Bay: swell and whitecaps;
  - the harbour: ferry wakes that linger, and the tide (done in tranche 1);
  - Noss to Dittisham: broad reflections in calm water, and the current shown as slick lines and foam strings where
    it runs fastest.

### Tranche 3: light and air (no owner input)

- **Sky:** a physically based sky (Hillaire 2020 transmittance and multiple-scattering tables, computed at start-up),
  in place of the gradient sky. Sunrise and sunset follow from it.
- **Clouds:** raymarched volumetric clouds at quarter resolution on Ultra and Cinematic; the present cloud layer
  stays on the other presets.
- **Thunderstorms:** lightning lighting the sky and the water for a few frames, a bolt mesh, and thunder delayed by
  the distance.
- **Wet surfaces:** a global wetness that darkens materials and smooths their roughness in rain, and puddle sheen on
  quays.
- **Night:**
  - waterfront lamps as instanced sprites, with their reflections streaked on the water;
  - navigation lights (these exist);
  - lit windows in the towns, varying building to building.
- **Vegetation:** seasonal colour from the date (spring green, autumn bronze), and trees and grass swaying in the wind
  (a vertex shader on the instanced trees, from the wind field).

### Tranche 4: optimisation (no owner input)

- **Level of detail:** distance levels for buildings and trees, and impostors (billboards) for far trees.
- **Occlusion:** the hills between the harbour and the bay hide most of the town from Start Bay. Precompute which
  groups of buildings can be seen from each area of water, and skip the rest.
- **Terrain streaming:** load the ground and buildings in tiles by distance, so the river and the bay need not both
  be in memory on a phone.
- **Texture compression:** KTX2 (Basis Universal) for photographic textures if tranche 5 brings any. Most textures
  today are drawn in the browser; on Low they could be drawn at lower resolution.
- **Shaders:** compile each preset's shaders behind a loading screen, so the first frame after a change does not
  stall.

### Tranche 5: landmarks (needs the scenery freeze lifted)

The eleven named landmarks:

- Dartmouth Castle;
- Kingswear Castle;
- the Dartmouth waterfront;
- the Kingswear waterfront;
- Noss on Dart Marina;
- Dart Haven Marina;
- Sandquay;
- the Dittisham waterfront;
- the Ferry Boat Inn;
- the Anchorstone Café;
- Greenway House.

Each is to be built in code from:

- its OpenStreetMap footprint (already in the geodata for most of them);
- reference photographs from Wikimedia Commons and Geograph (both reachable from here, with their licences
  recorded).

Each model is labelled with its provenance and with what it is not. "Recognisable massing from the footprint and
photographs" is the honest claim. None is called geographically accurate unless someone who knows the place checks
it.

**Known data issue:** the "Anchorstone Café" footprint sits in Dartmouth at (−270, 736). The café is at Dittisham, so
the footprint is misplaced or mislabelled, and needs checking before the model is built.

### Tranche 6: living scenery (needs the scenery freeze lifted)

- **Exists:** the Dartmouth Steam Railway (`railway.ts`), the ferries and motor boats (`traffic.ts`), people and moving
  flags.
- **To add:**
  - seabirds (gulls wheeling over the harbour, gannets diving in the bay, cormorants on the rocks), as instanced
    animated sprites or low meshes;
  - wildlife (seals hauled out at low water);
  - marina activity (boats leaving and returning, dinghies);
  - moorings swinging to the tide and wind;
  - waterfront lighting at dusk.
- **Budget:** each within a fixed allowance per preset, so the racing frame rate is untouched.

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

## 4. What needs the owner

1. **The scenery freeze (#29):** the brief implies lifting it for the landmarks and living scenery (tranches 5 and 6).
   This document does not lift it. The owner's word is needed.
2. **Reference photographs:** for any landmark where Commons and Geograph lack good views (likely Sandquay, the
   Anchorstone Café, and the marinas from the water). Photos the owner takes are best: no licence question.
3. **The Anchorstone Café footprint:** where it is, and whether the OSM entry is mislabelled.
4. **The desktop edition:** Electron or Tauri, or none for now.
5. **A real-GPU check:** someone runs the device check (Settings → Device check) on a gaming PC, a laptop with
   integrated graphics, and a phone, on each preset. Every figure here is from a software renderer.
6. **CC0 texture libraries** (Poly Haven, ambientCG): blocked from this container. If photographic textures are
   wanted for rock, sand and stone, the environment's network allowlist needs them, and each texture's licence is
   recorded in `docs/SOURCES.md`.

Estimates are marked E in the code and here. Nothing here is checked against the real place by someone who knows it,
and no claim of accuracy is made.
