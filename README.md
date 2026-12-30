# Squib Sailing Simulator: Royal Dart / Dartmouth

A browser-based 3D sailing simulator for the National Squib one-design keelboat on the River Dart, based at the Royal Dart Yacht Club, Kingswear. It aims for:

- a sailing physics model that can be calibrated;
- geographically grounded scenery;
- authentic local courses, verified against official club documents.

**Where it stands: [docs/STATUS.md](docs/STATUS.md)**: what the simulator does, what is measured, estimated or
validated (nothing is validated yet), the open decisions and what needs people. Open issues by area:
[docs/OUTSTANDING_ISSUES.md](docs/OUTSTANDING_ISSUES.md).

**Scenery freeze (#29):** recorded 21 Nov 2026, lifted by the owner on 30 Dec 2026 for the landmarks and the living
scenery (graphics tranches 5 and 6).

## Status

| Phase | State |
|---|---|
| 0: research and feasibility | Done ([research report](docs/RESEARCH_REPORT.md)) |
| 1: a working boat in simple water | Done, 22 Oct 2026 ([phase report](docs/PHASE1_REPORT.md)) |
| 2: tested physics (dynamic roll, hinged boom, gusts, tide and stream, Met Office wind, dashboard, calibration workflow) | Done, 22 Oct 2026 ([phase report](docs/PHASE2_REPORT.md)) |
| 3: the River Dart from open data (terrain, buildings, piers, moorings, ferries, grounding, channel stream, minimap) | Done, 22 Oct 2026 ([phase report](docs/PHASE3_REPORT.md)) |
| 4: courses, course judge and editor (practice courses, validation, starts, roundings, finishes) | Done, 22 Oct 2026 ([phase report](docs/PHASE4_REPORT.md)). No RDYC club courses yet: the documents are needed |
| 5: race management and AI competitors (fleet physics and contact, race committee, rules subset, penalties, results, AI Squibs) | Done, 23 Oct 2026 ([phase report](docs/PHASE5_REPORT.md), [racing](docs/RACING.md)) |
| **6: deployment, live data, visual weather, replays, scenario library, performance** | **Done, 23 Oct 2026** ([phase report](docs/PHASE6_REPORT.md), [deployment](docs/DEPLOYMENT.md)). Deployed 24 Oct 2026 from [DrDK3/SailSim](https://github.com/DrDK3/SailSim) to GitHub Pages, with the live-data job running |
| UX review: watertight boat, crew and buildings, tutorial, phone layout | Done, 24 Oct 2026 ([review](docs/UX_REVIEW.md)) |
| Hi-fi: three Squib types with their physics, detailed Squib with the RDYC burgee and transom, wind over tide, river traffic, town roofs | Done, 25 Oct 2026 ([report](docs/HIFI_REPORT.md)) |
| Hi-fi, second pass: closed transom and boats riding the waves, sailors posed by inverse kinematics, remodelled river traffic, no flooded streets or buried floors, woodland and terrain detail | Done, 25 Oct 2026 ([report](docs/HIFI2_REPORT.md)) |
| Round 3: Lower Ferry units pass port to port and berth with the tide, marinas full of boats with traffic from every marina, Kingswear station and steam trains, a decluttered screen | Done, 27 Oct 2026 ([report](docs/HIFI3_REPORT.md)) |
| Realism round: fluid crew, sails that fill the right way, a man or a woman at the helm, damage from collisions and groundings, knockdowns that recover, solid pontoons, no starts on the mud, the land shaping the wind and stream, RDYC rebuilt with its ensign at colours, people who walk, chat, sit and queue | Done, 28 Oct 2026 ([report](docs/REALISM_REPORT.md)) |
| Pre-UAT red team: RDYC modelled from the owner's photographs, robotic racing marks with sponsors' names, roads rebuilt, the paddle steamer Kingswear Castle (and the Cardiff Castle named), lighting no longer washed out, a whole-build review | Done, 28 Oct 2026 ([report](docs/PREUAT_REPORT.md)); **ready for user acceptance testing** ([UAT plan](docs/UAT_PLAN.md)) |
| Photo round: the harbour matched to the owner's 40 photographs (green-teal water, neutral light, woods to the water, gardens, painted fronts, stone quay walls that boats meet, the castle, St Petrox, BRNC, the Lower Ferry and the steamer) | Done, 28 Oct 2026 ([report](docs/PHOTO_REPORT.md)) |
| Fix round: the river boats lie alongside their landings (the Kingswear Castle no longer across the Town Jetty); the Hindostan drawn as a ship and solid, with buildings in the water, start slots and the AI keeping clear and the river course moved to open water; the Cardiff Castle as photographed | Done, 29 Oct 2026 ([report](docs/FIX_REPORT.md)) |
| Graphics round: water that reflects the sky and never shimmers, a wake with Kelvin arms, a bow wave, hull foam and spray (AI boats too), sails shaped by the controls that glow against the sun, haze from the sky's colour, lighting presets, a scenic camera, wheel zoom and camera blends, synthesised sound, Performance / Balanced / Ultra presets (Low / High / Ultra since 29 Dec 2026); physics unchanged | Done, 29 Oct 2026 ([report](docs/GRAPHICS_REPORT.md)) |
| UI v2, Phase 0 and slice 1: audit of every feature (preservation matrix), design tokens, an experience hub (Learn to sail, Free sailing, Race against AI, Scenarios) with an activity button that says what you are doing, and leaving a race in progress now asks first; nothing removed | Done, 29 Oct 2026 ([report](docs/UI_V2_REPORT.md)) |
| Comprehensive review (review gate): evidence-led review of physics, collision and damage, the Dart and live data, UI and UX, graphics, racing and AI, and software performance, with a validation sheet, acceptance scenarios and dependency-ordered revision packages. No production code changed; awaiting approval of a package | Review, 3 Nov 2026 ([review](docs/COMPREHENSIVE_REVIEW.md)) |
| Review decisions D1–D12 and Package 1, "Measure and make consistent": the behaviour-envelope report (`npm run envelope`), one polar generator with the crew's trim, the committee boat and moored boats collide where they are drawn, the illustrative tidal stream off by default on the river, a running-slow indicator, GPU memory given back on restarts, lost graphics contexts handled | Done, 3 Nov 2026 ([review §12–13](docs/COMPREHENSIVE_REVIEW.md#12-decisions-3-nov-2026)) |
| Club documents (owner, 3 Nov 2026): the RDYC marks from the club's Sailing Programme 2026 on the map; eight RDYC courses (B1, B5, B6, C1–C4, C8) entered pending a club check, with the committee boat placed for the day's wind; a quick-race venue that sails the course for the wind; the class spec from the Class Rules 2025 | Done, 3 Nov 2026 ([club documents](docs/CLUB_DOCUMENTS.md)) |
| Review Package 2, round A: dialogs keep the keyboard in; controls at least 24 px and text at least 12 px; no panel overlaps at five screen sizes; guidance when over the line at the start; bow or tiller steering, asked on the first visit, with a tiller drawing; reduced motion for the camera; horn signals (captioned), contact and grounding sounds | Done, 3 Nov 2026 ([review §14](docs/COMPREHENSIVE_REVIEW.md#14-package-2-round-a-what-changed)) |
| The owner's improvements of 4 Nov 2026: a graphics check that measures painted surfaces on the user's card and fixes black ones; the build shown in Help and Settings; a one-row top bar; a UI review against best-in-class practice; the RDYC (dinghy rack, stone, bargeboards, neighbours, pines); Bayard's Cove Fort; the Higher Ferry (36 cars, fixed orientation, cables) | Done, 4 Nov 2026 ([review §15](docs/COMPREHENSIVE_REVIEW.md#15-the-owners-required-improvements-4-nov-2026)); Noss and Sandquay drawn from photographs on 5 Nov |
| Review Package 2, round B: six short lessons with result cards and a teaching overlay (heading, course over ground, stream, true and apparent wind, VMG); one race set-up with a five-minute short course, today's challenge and personal bests (kept in the browser); interface levels (Learn, Club, Expert) set by the first-visit question, with "Sail now" first; a start-line camera; the compass's winds labelled T and A | Done, 4 Nov 2026 ([review §16](docs/COMPREHENSIVE_REVIEW.md#16-package-2-round-b-what-changed)) |
| The owner's photographs and requests of 5 Nov 2026: the RDYC's flickering rack and shoreline fixed; walkers kept off the sea wall; the Lower Ferry's float without a cabin; the Higher Ferry and the Noss ferry as photographed; Noss (the Philip & Son hall) and Sandquay (Royal Navy training boats, boathouses); the sailing dock redesigned to read in full; the old Royal Dart building modelled as itself (its bay, balconies and canopy, its north wing's loggia) with the passenger pier's white truss gangway to its pontoon, and the buildings at the top of the Square | Done, 5 Nov 2026 ([review §17](docs/COMPREHENSIVE_REVIEW.md#17-the-owners-photographs-and-requests-of-5-nov-2026)); some positions at Noss and Sandquay, and details of the Royal Dart, are estimates |
| The owner's review of the interface, the sea and the sky (5 Nov 2026): the keys steer after a camera is chosen; straight hull paint bands; Start Bay first in Race with today's challenge kept; a helm console of four fixed-size instrument modules (MAIN, JIB, HELM, BOAT) that glows the button to press; the minimap's scale under the map; live cloud cover in the published forecast and today's sky for seeded races; white horses and surf in Start Bay | Done, 5 Nov 2026 ([review §18](docs/COMPREHENSIVE_REVIEW.md#18-the-owners-review-of-the-interface-the-sea-and-the-sky-5-nov-2026)); the cloud fix reaches the site with the next scheduled job after the merge |
| Training slice (17 Nov 2026, PR #31): two exercises built on evidence. **Trim, tack and recover** (beginner): a 30 s warm-up, then four attempts with falling assistance and graduated help (Look, Why, Try), results for assisted and independent attempts apart. **Wind shift on a beat** (tactics): a scripted shift that returns, a heading history, an optional prediction, and the decision judged apart from the outcome against model demonstrations ("in this model"). Five fixes (issues 198–201 and 203: the Options source, sail advice that asks only for what can be done, by the lee told from stalled, the auto-trim hand-over, sound that cannot start). Debrief notes after every sail; instructor files and links; a validation protocol (sheet section T). **All content draft; thresholds provisional (E); not tried by learners or instructors** | In progress, draft PR ([report](docs/TRAINING_SLICE_REPORT.md)) |
| Juniors round: feel, sailing cues and social goals. An in-app device check (Settings → Check this device) with throttled stand-ins (not real devices) and the start-up and in-play stalls the profiles found, fixed; dynamic resolution with hysteresis before any preset step; game controllers, with optional vibration; the lowest preset renamed Smooth, with haze and spray; one cue state each frame for water, sails, telltales, spray, sound, camera and vibration, with optional gust outlines; challenge links with word-list names and splits, like-for-like bests (independent or assisted), a weekly course with model-sailed targets from a scheduled Action; a club table (one free-tier endpoint, verified automatically) written but **off until the owner sets it up**; physics unchanged | Draft, 17 Nov 2026 ([report](docs/JUNIORS_REPORT.md)); real-device performance, the low preset's look and the club table's set-up await people (validation sheet §E) |
| Next round, package A (21 Nov 2026): **hold T to look up at the masthead**; the masthead in a small picture by the compass; the RDYC burgee or a masthead vane (which sailors use is still to be asked); the masthead kept clear of the interface. The River Dart data no longer resets a run (it joins a free sail where the boat is, or asks). A weekly course for juniors (5–10 minutes) with gold, silver and bronze spread apart, the RDYC courses as an optional long course. "Conditions" and "Scenarios and replays" (were Options and Library); sail status colour and words agree; plain words at Learn; VMG upwind or downwind; place labels by level; phones: a compact instrument strip and 44 px controls; the helm view from the helm's eye; a flogging sail that flaps seen from astern. **No physics changed; software rendering only** | In progress, draft PR ([report](docs/NEXT_ROUND_REPORT.md)) |
| Next round, package B (21 Nov 2026): **the spinnaker**: the Squib's 13.5 m² symmetric spinnaker on its pole, called for with O (hoist or drop) and I (gybe the pole), hoisted, trimmed and gybed by the simulated crew as timed tasks, collapsing when the wind comes too far forward or onto the wrong side of the pole; on by default in races, the weekly course (from 2026-W48) and free sailing at Club and Expert, off in lessons and the beginner exercise; the AI fleets fly theirs. At Expert the kicker, cunningham, outhaul and jib lead one by one, and the spinnaker trimmed by hand. **Physics added; every spinnaker figure except the class area and pole is an estimate (E)**; with it down, every earlier trace, envelope row and the hash are identical | In progress, draft PR ([report](docs/NEXT_ROUND_REPORT.md)) |
| Next round, package C (21 Nov 2026): **Start Bay without stripes at the lowest preset** (simple water draws every other ripple train of the detailed water's spectrum, faded and patchy); the lowest preset's sky checked against Balanced (the same, unchanged); **trees in five shapes** (no tree moved or added) and, at the lowest preset, far trees as impostors (7.5 % fewer triangles in the benchmark's views); **replays 6–22 times smaller** compressed (schema /4: the player's controls on a grid of thousandths, only what changed written), every older replay, link and saved run still read. A replay of a control handed back to the Flat control now plays back as sailed (issue 264). **No physics changed; software rendering only** | In progress, draft PR ([report](docs/NEXT_ROUND_REPORT.md)) |
| Next round, package D (21 Nov 2026): **the Learn map** (Settings → Learn map): the six lessons, the three seamanship lessons, the two exercises and four challenges in one order, each marked done or started from what this browser already keeps, with the next step suggested; nothing removed. **The instructor view** (Settings): where each figure comes from, its evidence label, the exercises' thresholds and the assist record, where they apply; in the player view they are gathered in About behind one "How far to trust this" link. **No physics changed; software rendering only** | In progress, draft PR ([report](docs/NEXT_ROUND_REPORT.md)) |
| Next round, package E (21 Nov 2026): **sharing**: a current page description and sharing cards (Open Graph, Twitter) pointing at the simulator's own render; `npm run media` makes a hero image, social cards and a 24-second trailer, deterministically, captioned as simulator output; a web app manifest and icons (no service worker, for the reasons in the report); a static [landing page](public/landing.html) beside the app, whose address is unchanged; About leads with what you can do. Names proposed, none adopted; a note to the NSOA drafted, not sent. **No physics changed; software rendering only** | In progress, draft PR ([report](docs/NEXT_ROUND_REPORT.md)) |
| Next round, package F (21 Nov 2026): **a simplified rule 18** (mark-room: the zone of three hull lengths, who must give room when the first boat reaches it, until when; scenario tests; labelled simplified, not authoritative; from secondary sources, the World Sailing text being out of reach); **safer AI fleets**: the causes of the trials' contacts found and fixed (start spots that coincided, waiting places too close, too much room asked of boats alongside, the stern at marks, dead-run headings, mark-room, finished boats, locks). 10-boat races clean on seeds never used for tuning: 79 → 81 of 100 (short of the 90% aimed for; contacts 42 → 26); 5-boat: 92 → 98. **No physics changed** (golden traces and envelope identical) | In progress, draft PR ([report](docs/NEXT_ROUND_REPORT.md)) |
| Next round, package G (21 Nov 2026): **one status page** ([docs/STATUS.md](docs/STATUS.md): what the simulator does; what is measured, estimated or validated, which is nothing yet; the open decisions; what needs people), linked above; **the issue list regrouped by area**, the closed issues in an [archive](docs/OUTSTANDING_ISSUES_ARCHIVE.md), every issue's number and words unchanged; **the scenery freeze** recorded. Documents only | In progress, draft PR ([report](docs/NEXT_ROUND_REPORT.md)) |
| Fixes after the next round (21 Nov 2026): the spinnaker call no longer survives a restart; **rule 18's penalties behind a switch, off** (advisory until the club's instructors review it); **a spinnaker table** for the coach (its debrief names the table), the laylines and the AI (racing in 20 kn or less; the weekly targets from 2026-W49); the overlay's VMG as the instruments'; phone pills and the helm's words in full at 360–430 px; Learn's wind in words by bands; **feature switches** (Settings → Advanced); bests keyed by the rules; look up as a toggle; the helm view upwind (eye, field of view, crew shown or faded); the spinnaker's set checked by geometry with screenshots for a sailor; a new hero and social card (a fleet under spinnaker, Balanced); a **post-deploy check** of the live site. **No physics changed** (golden traces and envelope identical); software rendering only | Done, 22 Nov 2026 (PR #46; [report](docs/FIXES_21NOV_REPORT.md)). Then flags along their staffs, a clean mast foot and rigging clear of the crew (PR #47), and the MIT licence (PR #48), 22–23 Nov 2026 |
| Design handover (23 Nov 2026): **36 recommendations** from the design team, done where software can do them. Saving says when it fails, and the device check waits for the activity in progress; sailing buttons work from the keyboard and assistive technology; **a lesson counts only when every step is sailed** (no lesson times); rules wording corrected, with findings that unjudged rules could change labelled provisional; coaching names what it measured; **personal bests compare like with like**; what a Learn map tick means; the Sails panel's focus; **Deploy publishes only a build that passed the critical checks**; after a race, one observation and Race it again; a quiet clean-tack acknowledgement; laylines only in still water; the challenge card's preview; **a progress backup**; the free story and the public source; a build-linked spec; investigations run in software and kits for people. **No physics changed**; software rendering only | Ready for review on its branch ([report](docs/HANDOVER_23NOV_REPORT.md)) |
| Graphics fidelity, tranches 1 to 6 (30 Dec 2026). Tranche 1: **one sea for the physics and the drawing** (27 wave components from a JONSWAP spectrum plus swell, sheltered by the land: full in Start Bay, little in the river), the boat **feels the waves** in races from 2027-W01 and the daily challenge from 30 Dec 2026 (lessons on flat water); **wakes that persist and cross** (a wake map: every boat's and ferry's foam and slick linger and drift on the tide, crossing wakes add up); rain rings on the water; **five presets, Low, Medium, High, Ultra and Cinematic** (bloom and full-resolution reflections); a programme for the rest of the brief in [docs/GRAPHICS_ROADMAP.md](docs/GRAPHICS_ROADMAP.md). Tranche 2: **the bed seen through the shallows** (refraction, depth colour, caustics); **the foreshore wet after the tide**, drying over the hours; **swash and surf**; **white horses by Beaufort** and streaks along the wind; spindrift, bow splash and planing craft; **boats feel other vessels' wakes**; **the tidal stream shown on the water**; no breaking sea from a light air on a strong ebb. Tranche 3: **a physically based sky** (the atmosphere's scattering worked out, so sunrise, sunset and the twilight follow from it and the haze from the visibility); **volumetric clouds** on Ultra and Cinematic; **thunderstorms** (a new sky: lightning lighting the clouds, the land and the water, bolts, and thunder after the light by the distance; one rise and fall of light a strike, for photosensitive players); **wet surfaces** in rain, with puddles on the quays and roads; **waterfront lamps** with their light streaked across the water, and lit windows varying building to building and through the night; **trees through the seasons** and swaying in the wind, grass rippling. Tranche 4, optimisation: **what the hills hide is not drawn** (sight lines over the ground from the camera: from Start Bay most of the towns and the river); small scenery (cars, people, cleats, sleepers) **drawn and shadowed by distance**; four bands of trees, with impostors far off on Low to High; the ground's finest detail **built only near the camera**; the far shadow maps redrawn on alternate frames; the shaders of a new preset **compiled before it is drawn**; the scenery's larger textures halved on Low. Tranche 5, **the eleven landmarks** of the brief from their outlines and 24 Geograph photographs, each listed with what it is built from and **what it is not** ([docs/LANDMARKS.md](docs/LANDMARKS.md), and the Layers panel): Dittisham's Quay with the **Ferry Boat Inn**, its cottages and the **Anchorstone Café** (no outline there: drawn from its photograph), **Greenway House** between its colonnades, Dartmouth Castle's towers and St Petrox's gables, Kingswear Castle in daylight colours, and **Dart Haven**'s chandlery and boatyard. Recognisable massing, not surveys; nobody who knows the place has checked them. Tranche 6, living scenery: **gulls, gannets diving, cormorants and seals** hauled out at low water, each within a fixed allowance per preset; the nearest **moored boats ride the sea and the wakes**. **The standard from here is Gull Britannia** (the owner, 30 Dec 2026): the gap and the plan to meet it are in the roadmap's §7. Its work comes back step by step ([docs/PORTED.md](docs/PORTED.md)): **the finish** (a softer tone curve, the wet line, matt surfaces) and **building fronts and roofs** (sash windows, doors, shopfronts with today's trades, render, stone and slate, weathered roofs; lit rooms with curtains at night), made brighter and cleaner, and **today's town**: shopfronts where today's shops, cafes, restaurants and pubs are, each with its own trade (Overture Maps places, Dec 2026; trade words, no names), the window displays redrawn with today's words (decimal prices, nothing of Gull Britannia's imagined occupation), today's shopfront paints and replacement windows (roadmap §7.6). Software rendering only | In progress, branch `water-fidelity` |

**New here?** The app asks whether you have sailed before and offers **Sail now**: for a newcomer that is lesson 1 of **six short lessons** (steering, the wind, trim, tacking and gybing, the start, the stream), each checked as you sail and ending on a result card. Four ways in follow (Learn to sail, Free sailing, Race against AI, Scenarios; the activity button at the start of the toolbar brings them back). The lessons are also under More → Lessons and in Help. A usability review and the changes it led to are in [docs/UX_REVIEW.md](docs/UX_REVIEW.md).

**Choose your Squib** in Conditions → Boat: the Rondar (the modern standard, self-draining), a classic Hunter or Parker hull (keeps the water it ships until it is bailed), or the new Hyde B3 / Batt sail package. Waves follow the wind, the fetch and the tidal stream, so the harbour entrance is short and steep with wind against tide; the ferries and the marinas' boats move with the clock and the stream, the steam trains come and go at Kingswear on the published timetable, and in summer the paddle steamer Kingswear Castle runs her river cruises from the South Embankment. Racing marks are robotic marks carrying a sponsor's name. Scenario → Helm puts a man or a woman at the tiller. Hitting a boat, a pontoon or the bottom hard can damage the hull, rudder or rig (estimated thresholds), and in the harbour the hills shelter and turn the wind (this can be switched off).

Physics coefficients are **estimates** awaiting Squib performance data ([calibration workflow](docs/CALIBRATION.md)). Mid-channel depths, individual moorings, ferry timetables and the tidal stream are provisional estimates (the in-app **Layers** panel lists them), and Met Office wind is forecast-model output. This is not for navigation or performance prediction.

![Phase 3: the River Dart up-river from above Kingswear](docs/img/phase3-overview.png)

## Needs people

These cannot be done by the simulator's builders alone, and none is claimed done:

- **#28 Validation session** with Squib sailors (nothing in the simulator is validated). For the spinnaker (package B),
  the **B6 questions**:
  1. With the spinnaker up, do Squib crews keep the jib drawing, furl it, or drop it? (The model keeps it up and
     blanketed: × (1 − 0.55 × how full the spinnaker is), an estimate.)
  2. How long do a hoist, a drop and a pole gybe take a club crew of two, and a good one? (Model: 9, 7 and 8 s, ±20 %.)
  3. How far forward can it be carried (apparent wind angle), and how far by the lee before it collapses? (Model: about
     62° and 12°.)
  4. In what wind do club crews stop hoisting it? (The AI: not above 20 kn.)
  5. Is it hoisted from a bag in the cockpit or forward, and does the helm or the crew trim it?
  6. Does the boat broach under it, in what wind and at what angle? (The model shows none up to 20 kn at 100–140°.)
- **#32 Real-device checks**: phones, tablets and a real GPU (everything here was checked in software rendering).
- **#4 The wind indicator** Squib sailors use (a burgee or a masthead vane): both are offered until it is known.
- **NSOA**: the National Squib Owners' Association has not been contacted.
- **The name and a domain** (#40): not chosen here.
- **A listening test** of the sounds.

## Quick start

Requires Node.js 22+.

```bash
npm install          # .npmrc sets legacy-peer-deps (works around an npm peer-resolution bug)
npm run dev          # open the printed URL; press H in the app for help
```

| Command | What it does |
|---|---|
| `npm run dev` | Development server with hot reload |
| `npm run build` | Typecheck everything, build static files to `dist/`, then check them for secrets (`npm run check:secrets`) |
| `npm run preview` | Serve the production build on http://localhost:4173 |
| `npm test` | Physics, environment, calibration and golden-trace tests (Vitest, about 35 s) |
| `npm run test:e2e` | Build, serve and run the browser tests (Playwright) on the production build, at the root and under a GitHub Pages sub-path. Uses `/opt/pw-browsers/chromium` or `$PW_CHROMIUM` |
| `.venv/bin/python -I -m unittest discover -s tools/ingest -p 'test_*.py'` | Live-data ingest tests (weather, tide, harmonics, index); `tools/ingest/requirements.txt` |
| `node tools/load-timing.mjs URL [Mbit/s] [runs]` | Loading time and bytes over a throttled connection ([how](docs/PERFORMANCE.md)) |
| `node tools/gfx-bench.mjs out/gfx [low\|high]` | Graphics benchmark: frame time, draw calls, triangles and screenshots of eight fixed views (`GFX` for settings, `GPU=1` for the machine's graphics card; [how](docs/GRAPHICS_REPORT.md#6-benchmarks-before-and-after)) |
| `npm run typecheck` / `npm run lint` | TypeScript (app, DOM-free sim, tests) and ESLint |
| `npm run scenario -- scenarios/beat-10kn.json` | Run a scenario headlessly and write a CSV trace to `out/` |
| `npm run polar` | Model-output speed table (not validated data) |
| `npm run params` | Regenerate [docs/PARAMETERS.md](docs/PARAMETERS.md) from the boat data |
| `npm run calibrate -- obs.csv [--fit knobs]` | Compare the model with observed sailing points; optionally fit coefficient multipliers ([how](docs/CALIBRATION.md)) |
| `npm run golden:update` | Regenerate the golden regression traces after an intended physics change |
| `npm run perf` | Criterion 12: cost per frame for 21 boats on the River Dart (physics only) and for a full race with 20 AI boats |
| `npm run exploits` | Exploit search: control patterns against steady sailing, upwind and on a reach (`out/exploit-search.md`) |
| `npm run shift-sensitivity` | The wind-shift exercise's better choice under changed coefficients and pointing (`out/shift-sensitivity.md`; test harness only) |
| `npm run ai:trials [-- --runs 100 --boats 5 --first 1 --river]` | Phase 5 acceptance: seeded AI races in parallel processes, clean-run rate, every contact listed (`out/ai-trials.json`); `--first 101` runs seeds the AI was not tuned on |
| `npm run ai:polar` | Regenerate the AI target-speed table from the boat parameters (model output) |
| `.venv/bin/python -I tools/geodata/build.py EXTRACT` | Rebuild the River Dart data in `public/geo/` from open data ([how](docs/GEODATA.md)); not needed to run the app |

## Controls

| Key | Action |
|---|---|
| A / ← and D / → | Steer to port / starboard (hold; the helm self-centres; hold Shift to keep it) |
| W / ↑ and S / ↓ | Trim / ease the mainsheet |
| E / Q | Trim / ease the jib sheet |
| M / J | Auto-trim assist for main / jib |
| K | Auto crew weight |
| X | Release both sheets (the sails luff; head to wind as well to stop) |
| Space | Centre the helm |
| P / R | Pause / reset (in a race that has started, reset asks first) |
| Esc | Close the open panels and menus |
| C | Cycle camera: chase (wheel to zoom), scenic, helm (drag to look round), orbit, drone (drag, right-drag to pan, wheel to climb), top |
| B | Drone view: back to the boat |
| Z / Shift+Z | Flatten the sails to depower / power them up, a quarter at a time |
| O | Spinnaker: call for it to be hoisted or dropped (the crew do it, in a few seconds) |
| I | Spinnaker: call for the crew to gybe the pole |
| F / G | Force arrows / physics panel |
| V | Validation dashboard (live charts, table, CSV export) |
| L / N | Place labels / minimap |
| U | Sound on / off |
| H | Help |

Game controllers (standard layout): left stick steers (a little or a lot), right / left trigger trims / eases the main, right / left shoulder the jib, A tacks and B gybes (the helm goes over while held), X lets both sheets go, Y centres the helm, d-pad up calls the spinnaker up or down and d-pad down gybes its pole, Start pauses, Back changes the camera. Vibration for gusts, the boom crossing and contact is optional (Settings → Controls) and off with reduced motion.

On-screen buttons provide the same controls, with their keys shown on them. The sail status is one word when all is well and says what to do when not ("Luffing · trim in (W)"). The sailing controls can be put away (▾) when you sail by keyboard. On a phone the toolbar folds behind a Menu button.

The toolbar keeps to the essentials:
- **Pause** (or **Resume**), **Reset** and the **camera**;
- **Race**: a quick race in one step (0–20 AI boats, their level, Start Bay or the river, random, live or as-set conditions), with the **race coach** (briefing, tips, debrief);
- **Library** and **Scenario**;
- **More**: the **Tutorial** and the **course editor**; **Graphics and sound** (quality presets, effects, camera motion, lighting presets, volumes); what is shown (labels, minimap, sailing controls, force arrows, layers and sources); the physics tools (validation dashboard, polar sweep, physics panel);
- **Help** (?).

The instruments show the essentials; **All instruments and conditions** opens the rest, and the choice is remembered.

The panels:
- the **Polar** panel: the model polar, computed in a Web Worker;
- the **Scenario** panel: start position and time, wind source, gusts, tide, current, course, start sequence, and the fleet (0–20 AI boats, their level, the preparatory flag: [docs/RACING.md](docs/RACING.md));
- the **Layers** panel: what is data and what is provisional, with sources and licences;
- the **Courses** editor: draw, check, import and export courses ([docs/COURSES.md](docs/COURSES.md));
- the **Library**: ready-made scenarios (light air, fresh and shifty, wind against tide, fog, rain, sunset, practice and river races), your own saved scenarios, scenario export and import, and **replays**. Save a replay of the run as a file; opening it plays the run again, checks it matches bit for bit, at ×1 to ×8, and lets you take over at any point.

## Real-time conditions

| Input | Source | In this build |
|---|---|---|
| Wind | Met Office UKV 2 km model (AWS Open Data), spatially interpolated, following the forecast every 15 min, with gust and shift statistics from the model and nearby observations | A scheduled job publishes `live/latest.json` every 30 min on the deployed site; the app judges it fresh, stale or expired. Two dated replays are bundled. Labelled as model output, with its age |
| Sky | The same forecast: cloud, visibility, rain (hourly); or a preset | Visual only: cloud layer, fog, rain, and the sun for the run's time |
| Tide height | EA Dartmouth gauge; UKHO predictions (optional key, kept in CI only) or predictions derived from the gauge's own harmonic constants; or manual HW/LW | The tide job is built but tested on fixtures only: the EA and UKHO hosts are blocked here ([LIVE_TIDES.md](docs/LIVE_TIDES.md), [DEPLOYMENT.md](docs/DEPLOYMENT.md)) |
| Tidal stream | Provisional channel-following model on the River Dart, driven by the tide timing | Labelled "modelled": not measured current data |
| Water depth | LIDAR near the shore; provisional estimate mid-channel; level from the tide | The boat can run aground |

No API keys are in the client code; the build fails if one appears in `dist/`. **External services:** none at run time beyond static hosting. The scheduled jobs need GitHub Actions; the UKHO tide API is optional (free tier); costs are in [DEPLOYMENT.md](docs/DEPLOYMENT.md#6-costs) (£0 on a public GitHub repository).

## Project layout

```
src/sim/      physics core: pure TypeScript, no DOM/Three/React (lint and tsconfig enforced)
src/sim/race/ fleet and contact, race committee, rules subset, race session, trials
src/sim/ai/   AI skippers, AI sheet handling, AI target-speed polar
src/render/   Three.js scene, water (with per-boat deck masks), wake, bow wave and spray, sound, graphics presets, procedural Squib and crew, force arrows, River Dart (terrain, buildings with roofs and windows, piers, moorings, ferries)
src/ui/       React instruments, controls, toolbar menus, welcome, tutorial card, dashboard, polar, debug, scenario, library and help panels
src/app/      game loop (fixed 100 Hz step with render interpolation), input, telemetry, polar worker, replays, scenario library, tutorial
public/live/  data files the app discovers through index.json (bundled Met Office replays; live weather and tide when deployed)
public/geo/   River Dart data (packed elevation and stream grids, drape, minimap, features, manifest with provenance)
.github/      CI, deploy to GitHub Pages, scheduled live data and tide harmonics
data/boats/   class data and calibration coefficients, each with source and confidence tag
data/observations/  template for observed sailing points (calibration); no data yet
data/courses/ simulated practice courses; club/ for RDYC courses entered from official documents (none yet)
scenarios/    repeatable headless scenarios (JSON)
tests/        Vitest (sim) and Playwright (browser) suites, golden traces, fixtures (synthetic ones labelled)
tools/        scenario runner, polar, parameter table, golden traces, calibration, performance, secret check, Pages-like server; geodata/ and ingest/ (Python); ci/ (publish scripts)
research/     Phase 0 geodata and live-weather feasibility scripts (Python)
docs/         research, sources, architecture, plan, physics, parameters, reports
```

## Documentation

| Document | Contents |
|---|---|
| [docs/CLUB_DOCUMENTS.md](docs/CLUB_DOCUMENTS.md) | What the RDYC Sailing Programme 2026, the Squib Class Rules 2025 and the Dart Harbour guide say that matters here, what is built in, and what is still needed |
| [docs/COMPREHENSIVE_REVIEW.md](docs/COMPREHENSIVE_REVIEW.md) | The comprehensive review: findings matrix, physics validation specification, collision and damage specification, environment and live data, UI and graphics, validation plan, revision packages and the decisions needed; with [validation sheet](docs/review/VALIDATION_SHEET.md), [acceptance scenarios](docs/review/ACCEPTANCE_SCENARIOS.md) and [source register](docs/review/SOURCE_REGISTER.md) |
| [docs/HIFI_REPORT.md](docs/HIFI_REPORT.md) | Hi-fi pass: Squib types and their physics, the detailed Squib, burgee and transom, wind over tide, river traffic, town roofs; sources, estimates and gaps |
| [docs/HIFI2_REPORT.md](docs/HIFI2_REPORT.md) | Hi-fi, second pass: the stern, the sailors, the houses, the traffic and the overall look, with what was found and fixed |
| [docs/HIFI3_REPORT.md](docs/HIFI3_REPORT.md) | Round 3: the Lower Ferry's passing and berths, the marinas and their traffic, Kingswear station and the trains, the redesigned screen |
| [docs/REDTEAM_REPORT.md](docs/REDTEAM_REPORT.md) | Red-team round: overpowered and gusts (depowering), drone and first-person views, the quick race and the coach, random and live conditions, landmarks, streets and people |
| [docs/UX_REVIEW.md](docs/UX_REVIEW.md) | Usability review (heuristics, accessibility, phones): findings, severities, changes, what is not done |
| [docs/PHASE6_REPORT.md](docs/PHASE6_REPORT.md) | Phase 6: what works, test results, acceptance, decisions, known defects, manual test steps |
| [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) | Publishing to GitHub Pages, the scheduled live-data jobs, freshness rules, automatic checks, first-run checklist, costs |
| [docs/PERFORMANCE.md](docs/PERFORMANCE.md) | Simulation cost per frame, download size and load profile, how to measure |
| [docs/PHASE5_REPORT.md](docs/PHASE5_REPORT.md) | Phase 5 report |
| [docs/RACING.md](docs/RACING.md) | Fleet contact, race committee, the racing-rules subset, penalties, scoring and how the AI sails |
| [docs/UAT_PLAN.md](docs/UAT_PLAN.md) | The user acceptance test script: what to do and what to expect, part by part |
| [docs/PREUAT_REPORT.md](docs/PREUAT_REPORT.md) | The pre-UAT red team: RDYC from photographs, robotic marks, roads, the paddle steamer, and the whole-build review |
| [docs/PHOTO_REPORT.md](docs/PHOTO_REPORT.md) | The photo round: what the owner's photographs showed, what changed, before and after |
| [docs/FIX_REPORT.md](docs/FIX_REPORT.md) | The fix round: boats at their landings, the river start and the Hindostan, the Cardiff Castle |
| [docs/GRAPHICS_ROADMAP.md](docs/GRAPHICS_ROADMAP.md) | Graphics fidelity (Dec 2026): the shared wave field, the wake map, the five presets, the sky, clouds, storms, rain and night (tranche 3), optimisation (tranche 4), the landmarks (tranche 5), living scenery (tranche 6), the Gull Britannia standard and the plan to meet it, technique choices, and the programme and owner decisions for the rest |
| [docs/LANDMARKS.md](docs/LANDMARKS.md) | The eleven landmarks (graphics tranche 5): what each is drawn from and what it is not, and the 24 Geograph photographs with their photographers and licences |
| [docs/GRAPHICS_REPORT.md](docs/GRAPHICS_REPORT.md) | The graphics round: audit, plan, water, wake, sails, light, cameras, sound, presets, benchmarks before and after, final configuration |
| [docs/UI_V2_REPORT.md](docs/UI_V2_REPORT.md) | UI and UX transformation: the audit, the feature preservation matrix, journeys, state transitions, the plan, and each stage's report |
| [docs/PHASE4_REPORT.md](docs/PHASE4_REPORT.md) | Phase 4 report |
| [docs/COURSES.md](docs/COURSES.md) | Course format, validation rules, how the judge works, entering and verifying club courses |
| [docs/PHASE3_REPORT.md](docs/PHASE3_REPORT.md) | Phase 3 report |
| [docs/GEODATA.md](docs/GEODATA.md) | River Dart data: frame, datums, every layer with source and method, rebuild steps, checks |
| [docs/PHASE2_REPORT.md](docs/PHASE2_REPORT.md) | Phase 2 report |
| [docs/PHASE1_REPORT.md](docs/PHASE1_REPORT.md) | Phase 1 report |
| [docs/PHYSICS.md](docs/PHYSICS.md) | Every force and environment model, its equations and conventions, plus model outputs |
| [docs/CALIBRATION.md](docs/CALIBRATION.md) | How to compare the model with observations and fit coefficients |
| [docs/PARAMETERS.md](docs/PARAMETERS.md) | Generated table of every boat parameter with value, unit, tag and source |
| [docs/RESEARCH_REPORT.md](docs/RESEARCH_REPORT.md) | Phase 0 findings with confidence tags |
| [docs/SOURCES.md](docs/SOURCES.md) | Source register |
| [docs/MISSING_INFORMATION.md](docs/MISSING_INFORMATION.md) | Documents, data and decisions still needed |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Architecture and trade-offs |
| [docs/DEVELOPMENT_PLAN.md](docs/DEVELOPMENT_PLAN.md) | Phases and acceptance criteria |
| [docs/LIVE_WEATHER.md](docs/LIVE_WEATHER.md), [docs/LIVE_TIDES.md](docs/LIVE_TIDES.md) | Real-time wind and tide: sources and design |
| [docs/OUTSTANDING_ISSUES.md](docs/OUTSTANDING_ISSUES.md) | Open issues and risks |

## Research spikes (Python)

```bash
python3 -m venv .venv && .venv/bin/pip install -r research/geodata/requirements.txt -r research/weather/requirements.txt
.venv/bin/python -I research/geodata/extract_overture.py /tmp/dart-extract
.venv/bin/python -I research/geodata/feasibility_report.py /tmp/dart-extract research/geodata/output
.venv/bin/python -I research/geodata/probe_terrain.py
.venv/bin/python -I research/weather/live_conditions.py /tmp/live.json
```

## Data attribution

| Data | Attribution and licence |
|---|---|
| Map data | © OpenStreetMap contributors, ODbL 1.0, via Overture Maps Foundation; Microsoft ML Building Footprints, ODbL |
| Today's shops (which buildings, and the generic word of each trade) | © Overture Maps Foundation, places theme (release 2026-12-16.0; its datasets include Meta, Microsoft, Foursquare and AllThePlaces), CDLA Permissive 2.0 as Overture publishes it (to confirm for each dataset before publishing) |
| Satellite colour | Contains modified Copernicus Sentinel data 2025 |
| Weather (app replay and research) | British Crown copyright, the Met Office, CC BY-SA 4.0 (UKV model and land observations, via AWS Open Data) |
| Tide (when deployed) | Contains Environment Agency data, Open Government Licence v3; UKHO predictions © Crown copyright (terms to confirm before publishing them: OUTSTANDING_ISSUES 15) |
| Terrain | © Environment Agency copyright and/or database right 2015. All rights reserved. Open Government Licence v3, via Tilezen terrain tiles |

## Licence

The simulator's code is released under the [MIT licence](LICENSE) (© 2026 The SailSim authors). That covers the
source code, the tools, the tests, the documentation written for this project and the simulator's own renders
(`public/media/`, `public/icons/`, the screenshots in `docs/img/`). It comes with no warranty, and the simulator is
not for navigation.

The MIT licence does **not** cover:

- **Data from other sources,** which keeps its own licence and attribution (the table above). That includes the map
  files in `public/geo/` (built from OpenStreetMap and Microsoft building footprints: ODbL 1.0, share-alike; with
  Environment Agency data under the Open Government Licence v3 and Copernicus Sentinel data) and the Met Office
  replays in `public/live/` and `research/weather/output/` (CC BY-SA 4.0, share-alike). Anyone reusing them must follow
  those licences.
- **The Royal Dart Yacht Club's material:** its course and mark data (`data/courses/club/`, `data/marks/`, from the
  club's Sailing Programme 2026; the marks' lights from the Dart Harbour guide), the transcriptions in
  `docs/CLUB_DOCUMENTS.md`, the club's name and burgee (used
  with the club's approval of 20 Nov 2026) and its ensign. None of these is licensed for reuse.
- **Names and marks of others:** the sponsors' names shown on the racing marks, the National Squib class name and the
  names of boats, places and organisations. Their use here grants no right to use them elsewhere.
- **Third-party libraries** (React, three.js and the others in `package.json`), which come under their own licences.

