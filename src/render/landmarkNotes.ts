/**
 * The eleven named landmarks of the graphics brief: what each is built from and what it is not (graphics tranche 5).
 * Shown in the Layers panel (src/ui/LayersPanel.tsx); docs/LANDMARKS.md lists the photographs and their licences.
 * The honest claim for each is recognisable massing from the footprint and photographs; none is called accurate
 * unless someone who knows the place has checked it.
 */
export interface LandmarkNote {
  name: string;
  /** The specs (src/render/landmarks.ts LANDMARKS ids) or bespoke models (BESPOKE_MODELS) it is drawn with. */
  models: string[];
  builtFrom: string;
  isNot: string;
}

/** Bespoke models that are not footprint specs: the café (src/render/dittisham.ts), the boatyard (src/render/darthaven.ts). */
export const BESPOKE_MODELS = ['anchorstone-cafe', 'darthaven-yard'] as const;

export const LANDMARK_NOTES: LandmarkNote[] = [
  {
    name: 'Dartmouth Castle',
    models: ['dartmouth-castle', 'dartmouth-castle-battery', 'st-petrox', 'castle-tea-room'],
    builtFrom: "OSM outlines; Historic England list descriptions; the owner's photographs; Geograph photographs from the river (LM15–LM18).",
    isNot: "Not a survey. The towers' heights, which part of the outline is the round tower, and St Petrox's aisles are read from photographs (E). The gun ports and the Old Battery's guns are not modelled.",
  },
  {
    name: 'Kingswear Castle',
    models: ['kingswear-castle'],
    builtFrom: 'OSM outline; Historic England list entry 1108543; a Geograph photograph (LM19).',
    isNot: "The heights are the data's. The gun ports, the sandstone dressings and the later house against it are not modelled.",
  },
  {
    name: 'Dartmouth waterfront',
    models: ['royal-castle-hotel', 'york-house', 'south-embankment-yellow', 'dartmouth-yacht-club', 'st-saviours', 'bayards-fort', 'dartmouth-station', 'brnc'],
    builtFrom: "OSM outlines; the owner's photographs of the Embankment (Nov 2026); Geograph photographs (V1–V7).",
    isNot: "Not each house as built. Apart from the named buildings, the waterfront is houses on their real outlines, coloured from the photographs' palette, with heights from the elevation data.",
  },
  {
    name: 'Kingswear waterfront',
    models: ['royal-dart-hotel', 'royal-dart-wing', 'rdyc', 'rdyc-north', 'rdyc-south', 'rdyc-south-east', 'kingswear-square-north', 'kingswear-square-stone'],
    builtFrom: "OSM outlines; the owner's photographs (Nov 2026).",
    isNot: "Not each house as built. Apart from the named buildings, the waterfront is houses on their real outlines, coloured from the photographs' palette.",
  },
  {
    name: 'Noss on Dart Marina',
    models: ['noss-philip-hall', 'noss-shed', 'noss-commercial-1', 'noss-commercial-2', 'noss-commercial-3'],
    builtFrom: "OSM outlines and pontoons; the owner's photographs of 5 Nov 2026.",
    isNot: 'Which outlines are the 2023 buildings, and their cladding, are estimates (E).',
  },
  {
    name: 'Dart Haven Marina',
    models: ['darthaven-chandlery', 'darthaven-office', 'darthaven-yard'],
    builtFrom: 'OSM outlines and pontoons; Geograph photographs (LM20–LM23).',
    isNot: "The boatyard is illustrative: where each boat stands and the hoist's size are estimates (E). The solar panels are drawn as a dark roof.",
  },
  {
    name: 'Sandquay',
    models: ['dart-marina-hotel', 'sandquay-boathouse-1', 'sandquay-boathouse-2', 'sandquay-shed-1', 'sandquay-shed-2'],
    builtFrom: "OSM outlines; Overture's place for the hotel; the owner's photographs of 5 Nov 2026.",
    isNot: "Which outlines are the boathouses and sheds is an estimate (E). The college's boats ashore are not modelled.",
  },
  {
    name: 'Dittisham waterfront',
    models: ['dittisham-quay-terrace', 'dittisham-quay-cottages', 'dittisham-gothic-house'],
    builtFrom: 'OSM outlines and the jetty; Geograph photographs (LM1–LM8).',
    isNot: 'The houses within each outline, their widths and the order of their colours are read from photographs (E). The rest of the village is houses on their real outlines in the shared palette.',
  },
  {
    name: 'Ferry Boat Inn',
    models: ['dittisham-quay-terrace'],
    builtFrom: "Its part of the Quay terrace's OSM outline; Geograph photographs (LM1–LM4).",
    isNot: 'Where the pub ends and its neighbour begins is read from photographs (E). The lettering on its side wall and the hanging baskets are not modelled.',
  },
  {
    name: 'Anchorstone Café',
    models: ['anchorstone-cafe'],
    builtFrom: "One Geograph photograph (LM9) and its subject reference: there is no OSM outline for the café at Dittisham.",
    isNot: "Placed within about 12 m of the photograph's reference: position, size and colours are estimates (E). OSM's only outline named for the café is in Dartmouth by the North Embankment; it is unverified and drawn there as an ordinary building.",
  },
  {
    name: 'Greenway House',
    models: ['greenway-house', 'greenway-boathouse'],
    builtFrom: 'OSM outlines; Geograph photographs (LM10–LM14, LM24).',
    isNot: "Which edge of the outline is the front, the colonnades' depth and the heights are read from photographs (E). The gardens are not modelled. From the river it shows through trees, as the photographs show it.",
  },
];
