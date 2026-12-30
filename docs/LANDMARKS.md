# Landmarks (graphics tranche 5, 30 Dec 2026)

The graphics brief names eleven landmarks. This file says what each is drawn from and what it is **not**. The same
notes are shown in the app's Layers panel ("Landmarks"), from `src/render/landmarkNotes.ts`.

**The claim made for every one of them:** recognisable massing from the building's outline (OpenStreetMap, via the
Overture extract, docs/SOURCES.md G1) and from photographs. None is called geographically accurate. That would need
someone who knows the place to check it, and nobody has yet. Heights, widths, colours and the parts of an outline
that hold more than one building are read from photographs and are estimates (E).

The pictures were taken here with a software renderer (SwiftShader), not on a real graphics card.

## The eleven

| Landmark | Drawn with (`src/render/landmarks.ts` ids, bespoke models) | Built from | What it is not |
|---|---|---|---|
| Dartmouth Castle | `dartmouth-castle`, `dartmouth-castle-battery`, `st-petrox`, `castle-tea-room` | OSM outlines; Historic England descriptions (docs/SOURCES.md L3); the owner's photographs; LM15–LM18 | Not a survey. Which part of the outline is the round tower, the towers' heights (square tower 14.5 m, stair turret to 18 m, round tower 10.6 m above its base, E) and St Petrox's three gables are read from photographs. Gun ports, the Old Battery's guns and the lighthouse are not modelled. |
| Kingswear Castle | `kingswear-castle` | OSM outline; Historic England list entry 1108543 (L4); LM19 | The heights are the data's. Gun ports, the red sandstone dressings and the later house against it are not modelled. The walls were near-black before this tranche and are now the grey-buff of the photographs. |
| Dartmouth waterfront | `royal-castle-hotel`, `york-house`, `south-embankment-yellow`, `dartmouth-yacht-club`, `st-saviours`, `bayards-fort`, `dartmouth-station`, `brnc` | OSM outlines; the owner's photographs (V1, V8–V14); Geograph V2–V4, V7 | Not each house as built. Apart from the named buildings, the waterfront is houses on their real outlines, coloured from the photographs' palette. Unchanged in this tranche. |
| Kingswear waterfront | `royal-dart-hotel`, `royal-dart-wing`, `rdyc`, `rdyc-north`, `rdyc-south`, `rdyc-south-east`, `kingswear-square-north`, `kingswear-square-stone` | OSM outlines; the owner's photographs (P1, P2, P8, V1) | As the Dartmouth waterfront. Unchanged in this tranche. |
| Noss on Dart Marina | `noss-philip-hall`, `noss-shed`, `noss-commercial-1` to `-3` | OSM outlines and pontoons; the owner's photographs (P5) | Which outlines are the 2023 buildings, and their cladding, are estimates. Unchanged in this tranche. |
| Dart Haven Marina | `darthaven-chandlery`, `darthaven-office`; the boatyard `darthaven-yard` (`src/render/darthaven.ts`) | OSM outlines and pontoons; LM20–LM23 | The roof's shape, the window pattern and the heights are estimates. The solar panels are drawn as a dark roof. The boatyard is illustrative: the travel hoist's size and where each boat stands are estimates. |
| Sandquay | `dart-marina-hotel`, `sandquay-boathouse-1`, `-2`, `sandquay-shed-1`, `-2` | OSM outlines; Overture's place for the hotel (L7); the owner's photographs (P6) | Which outlines are the boathouses and sheds is an estimate. The college's boats ashore are not modelled. Unchanged in this tranche. |
| Dittisham waterfront | `dittisham-quay-terrace`, `dittisham-quay-cottages`, `dittisham-gothic-house` | OSM outlines and the jetty; LM1–LM8 | One OSM outline holds the Ferry Boat Inn and its two neighbours, and another holds the row of cottages. Where each house starts, their colours in order and their heights are read from photographs. The rest of the village is houses on their real outlines in the shared palette. |
| Ferry Boat Inn | its part of `dittisham-quay-terrace` (`ferry-boat-inn`), the board `ferry-boat-inn-sign` (`src/render/dittisham.ts`) | LM1–LM4 | Where the pub ends and its neighbour begins is read from photographs (about 7 m of the 26 m outline, E). The lettering on its side wall and the hanging baskets are not modelled. |
| Anchorstone Café | `anchorstone-cafe` (`src/render/dittisham.ts`) | LM9 and its subject reference | **No outline:** OSM has no building for the café at Dittisham. The model is placed within about 12 m of the photograph's reference, a timber kiosk with a glazed front and a deck on the sea wall, a white marquee and its name board. Position, size and colours are estimates. OSM's only outline named "Anchorstone Cafe" is in Dartmouth by the North Embankment (local −275, 733). It is unverified and drawn there as an ordinary building. |
| Greenway House | `greenway-house`, `greenway-boathouse` | OSM outlines ("Greenway House", "Boat House"); LM10–LM14, LM24 | The front is taken to be the outline's long south side, with the single-storey colonnades at its ends. The colonnades' depth and the heights (three storeys to the cornice, E) are read from photographs. The gardens are not modelled. From the river it shows only through the trees, as LM24 shows it. |

## How an outline holding several buildings is drawn

The Quay terrace at Dittisham, the cottages north of it, St Petrox and Greenway House are each one OSM outline. A
landmark spec can list **parts** along the outline's length or across it, each with its own walls, roof, heights and
details (`LandmarkSpec.parts`, `partsOf` and `sliceRing` in `src/render/landmarks.ts`). The parts tile the outline
exactly (tests/render/landmarks5.test.ts). Where each part starts is an estimate from the photographs.

## The photographs (Geograph Britain and Ireland, all CC BY-SA 2.0)

Each was looked at to read the buildings' shapes, colours and order. None is shipped with the app. The models are
drawn in code; they are not traced from the photographs. The app's Layers panel credits Geograph and points here.

| Ref | Geograph | Title | Photographer | Taken | Used for |
|---|---|---|---|---|---|
| LM1 | [369419](https://www.geograph.org.uk/photo/369419) | Ferry Boat Inn, Dittisham from Greenway Quay | Tom Jolliffe | 2007 | The Quay terrace from the river: pink, grey stone, cream |
| LM2 | [4880890](https://www.geograph.org.uk/photo/4880890) | Ferry Boat Inn and houses on The Quay at Dittisham | David Martin | 2016 | The terrace's three houses; the pale blue Gothic house behind |
| LM3 | [3201774](https://www.geograph.org.uk/photo/3201774) | Ferry Boat Inn | N Chadwick | 2012 | The board across the front, the bar's bay window |
| LM4 | [2514803](https://www.geograph.org.uk/photo/2514803) | The Ferry Boat Inn, Dittisham | Bill Boaden | 2011 | The pub's front |
| LM5 | [1603187](https://www.geograph.org.uk/photo/1603187) | Waterfront at Dittisham from the River Dart | Anthony O'Neil | 2006 | The whole waterfront: terrace, cottages and their colours |
| LM6 | [2587066](https://www.geograph.org.uk/photo/2587066) | Dittisham Waterfront from the River | k g brewster | 2011 | The waterfront from the river |
| LM7 | [1479781](https://www.geograph.org.uk/photo/1479781) | The Waterfront at Dittisham | Gerald Massey | 2009 | The cottages north of the pub |
| LM8 | [3805718](https://www.geograph.org.uk/photo/3805718) | Waterfront at Dittisham | David Smith | 2013 | The Quay in winter |
| LM9 | [3201797](https://www.geograph.org.uk/photo/3201797) | Anchorstone Cafe | N Chadwick | 2012 | The café's kiosk, deck, marquee and name board; its place |
| LM10 | [8037382](https://www.geograph.org.uk/photo/8037382) | Greenway House | Derek Harper | 2025 | The south front, the colonnades, the porch |
| LM11 | [7281069](https://www.geograph.org.uk/photo/7281069) | Greenway House | David M Clark | 2010 | Three storeys and five bays; the stacks |
| LM12 | [4681552](https://www.geograph.org.uk/photo/4681552) | Greenway House, near Kingswear, Devon | Derek Voller | 2015 | The front from the lawn |
| LM13 | [7017535](https://www.geograph.org.uk/photo/7017535) | Greenway House from the river | Stephen Craven | 2021 | How much shows from the water |
| LM14 | [885391](https://www.geograph.org.uk/photo/885391) | The Boathouse at Greenway | Graham Taylor | 2007 | The boathouse: stone walls, slate roof |
| LM15 | [224441](https://www.geograph.org.uk/photo/224441) | Dartmouth Castle from the Dart | David Hawgood | 2006 | The towers from the river |
| LM16 | [8105111](https://www.geograph.org.uk/photo/8105111) | Dartmouth Castle and Petrox Church | DS Pugh | 2025 | The castle and St Petrox's gables |
| LM17 | [8105113](https://www.geograph.org.uk/photo/8105113) | Dartmouth Castle from the river | DS Pugh | 2025 | The round and square towers together |
| LM18 | [6606152](https://www.geograph.org.uk/photo/6606152) | Dartmouth Castle and the Church of St Petrox | Martin Dawes | 2020 | St Petrox's tower and gables |
| LM19 | [1353334](https://www.geograph.org.uk/photo/1353334) | Kingswear Castle and the mouth of the Dart | Derek Harper | 2009 | Kingswear Castle's colour and massing |
| LM20 | [7020439](https://www.geograph.org.uk/photo/7020439) | Darthaven Marina, Kingswear | Stephen Craven | 2021 | The yard and pontoons |
| LM21 | [7020500](https://www.geograph.org.uk/photo/7020500) | Entrance to Darthaven Marina | Stephen Craven | 2021 | The reception building |
| LM22 | [4529465](https://www.geograph.org.uk/photo/4529465) | Darthaven Marina, Kingswear | jeff collins | 2015 | The boats ashore and the hoist |
| LM23 | [7020497](https://www.geograph.org.uk/photo/7020497) | Darthaven Chandlery | Stephen Craven | 2021 | The chandlery: white walls, solar roof, the lettering |
| LM24 | [6603327](https://www.geograph.org.uk/photo/6603327) | Greenway House (NT) from River Dart | Martin Dawes | 2020 | The house glimpsed through the trees from the river |

Licence: [Creative Commons Attribution-ShareAlike 2.0](https://creativecommons.org/licenses/by-sa/2.0/). Copyright
stays with each photographer. Nothing derived from the images' pixels is in the repository.

## Not used

- **Wikimedia Commons** refused automated requests from here ("too many requests"), so no Commons images were used
  this time.
- **Overpass** (OpenStreetMap's query service) could not be reached: the connection failed three times. The outlines
  are the cached Overture extract's (docs/SOURCES.md G1) as before. The positions of the Geograph subjects were used
  together with those outlines to tell which outline is which building.
