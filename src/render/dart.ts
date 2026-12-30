import { buildBayardsCoveFort } from './bayards';
import { NOSS_HALL_AT, buildNossLettering } from './noss';
import { ROYAL_CASTLE_AT, buildRoyalCastleLettering } from './royalCastle';
import { buildFrontSign } from './signs';
import { buildAnchorstone, buildFerryBoatInnSign } from './dittisham';
import { buildDarthavenYard } from './darthaven';
import { buildStation } from './station';
import { Boatfloat, boatfloatWalls, missingBasinWalls } from './boatfloat';
import * as THREE from 'three';
import type { DartGeo } from '../sim/geo/dart';
import type { NE } from '../sim/boat/forces';
import { mooringSwingDeg } from '../sim/race/anchored';
import { isTrotArea, trotBuoys, trotHeading } from '../sim/env/trots';
import type { DartFeatures, ManifestFull } from '../app/geoLoader';
import { ferryStates } from '../app/ferrySchedule';
import { FIXED_BOATS, berthOccupancy, type Berth } from '../sim/env/marinas';
import { BerthedFleet } from './berthed';
import { PONTOON, buildPontoons, type Pontoons } from './pontoons';
import { ClubBurgee, ClubEnsign } from './clubEnsign';
import { trueWindAt, type WindAt } from './flagMotion';
import { ShipBuoysView } from './mosaique';
import { MOSAIQUE, SHIP_BUOYS, mooredBerth } from '../sim/env/shipBuoys';
import { buildIslets } from './islets';
import { Wildlife, wildlifeSites, type WildlifeInput } from './wildlife';
import { addSlopeRide, rideWaves, type WaveRide } from './frames';
import type { HullFilter, WaveSample } from '../sim/env/waves';
import { DAYMARK, buildDaymark } from './daymark';
import { BayardsLightView, KingswearLightView } from './kingswearLight';
import { buildCoastRocks, surfMask, type SurfMask } from './coastRocks';
import { coastRockCover, coastRocks, openCoast } from '../sim/env/coastRocks';
import { BAYARDS_COVE_LIGHT, kingswearLightLocal, kingswearRockTop, lightLocal } from '../sim/env/shoreLights';
import { isletOutlines } from '../sim/env/islets';
import { DART_PROJECTION } from '../sim/geo/projection';
import { RailwayView } from './railway';
import { dartBerths, type RiverTraffic } from '../sim/env/traffic';
import { makeLabel } from './labels';
import { TrafficView, minehunterModel, navyTrainingBoatModel, shipOnFootprint } from './traffic';
import { FOLIAGE, Woodland, dayOfYear } from './trees';
import { BUMP_GLSL, bumpBlock } from './bump';
import { StreetLife, TOWNS, type RoadsData } from './population';
import { quayMesh } from './quays';
import { WaterfrontLamps, quayLamps } from './lamps';
import { fillBehindQuays, type QuayWall } from '../sim/env/quays';
import { RoadNetwork } from './roads';
import { buildRdycClub, buildRdycPines, buildRdycPontoonGear, rdycForeshore, rdycKeepOut, rdycPlatformAt, type RdycClub } from './rdyc';
import { buildRoyalDart, passengerPierAsDrawn, type RoyalDart } from './royalDart';
import { MASK_MARGIN_M } from './water';
import { Kit, NOSS, WIN, battlements, buildExtra, cornice, corniceBalustrade, insetRingAdaptive, landmarkFor, longAxisDeg, partsOf, simplifyRing, type LandmarkSpec, type Look, notABuilding } from './landmarks';
import type { WakeMap } from './wakeMap';
import type { SeaUniforms } from './boatWater';
import { DetailCuller } from './detail';
// SailSim: Gull Britannia's building fronts and roofs (docs/PORTED.md, step 2).
import { FINISH, FLAG, facadeMaterial, inShopStreets } from './fabric/facade';
import { doorBaysOn, runsOf } from './fabric/bays';
import { ROOF, SHED_CLASSES, flatFrame, flatKind, roofKind, type FlatFrame } from './fabric/roofs';
import { Shops, shopCode } from './fabric/shops';
import { hash01, lowStorey, rowsUnder } from './fabric/streetFit';
import { TODAY_TRADE_WEIGHTS, todayFront, todayShopsOf } from './fabric/today';
import { centreLod, TerrainStreamer } from './terrainStream';
import { OcclusionCuller } from './occlusion';
import { shrinkCanvasTextures } from './textureBudget';

/**
 * The River Dart scene, built from public/geo (see docs/GEODATA.md). Vertical frame: the water surface stays
 * at y = 0 (the boat, wake and waves are unchanged), so everything fixed to the land is drawn at
 * y = elevation(ODN) − water level: the `fixed` group moves down as the tide rises. Floating things
 * (pontoons, moorings, ferries, buoys) are in the `floating` group at the surface.
 */
const CHUNK = 64;
const FAR_LOD_M = 1400;
/**
 * SailSim: whether the Low preset draws the buildings with Gull Britannia's facade shader (in its shorter form, FAB_LOW)
 * or with SailSim's earlier, plainer one (docs/GRAPHICS_ROADMAP.md §7.5 has the measurements).
 */
const FACADE_ON_LOW = true;

/**
 * SailSim: the storey (m) that gives a low wall (a bungalow, a store: under about 2.6 m from its floor to its eaves) its
 * one row of windows, where its own storey gives none: Gull Britannia's shader draws a window's head 0.25 m under the
 * eaves (fabric/streetFit.ts rowsUnder). None for a wall under 2 m. Drawing only.
 */
export function oneRow(height: number, storey: number): number | undefined {
  if (height < 2 || rowsUnder(height, storey) >= 1) return undefined;
  return (height * STOREY_M) / (0.85 * STOREY_M + 0.25 + 1e-3);
}
/**
 * Where the bed turns from the harbour's mud to the open coast's sand and shingle, and the water clears (northings,
 * m): from just seaward of the castles (Dartmouth Castle stands at n −637) to fully past the mouth. E, from the
 * owner's photographs and the charts' seabed notes (S, Sh outside; M inside).
 */
export const SEAWARD_BED = { fromN: -760, fullN: -1150 };
const SUBMERGED_ODN = -3.6; // chunks entirely below this never show (below the lowest tides)
const FIXED_DECK_ODN = 3.0; // E: deck level of fixed jetties and quays
const LABEL_RANGE_M = 1600;
/** OSM buildings that are moored ships (drawn as ships; their outlines are solid in the race, sim/env/structures). */
const MOORED_SHIPS = new Set(['Hindostan']);
/** Landmarks drawn by their own modules, not from the plain footprint. */
const MODELLED = new Set(['rdyc', 'bayards-fort', 'royal-dart-hotel', 'royal-dart-wing', 'dartmouth-station']);

export interface DartSceneInput {
  manifest: ManifestFull;
  geo: DartGeo;
  features?: DartFeatures;
  drape?: TexImageSource;
  /** Finer ground over the towns (4 m), drawn in place of the 8 m grid there. */
  town?: { spec: { cell: number; nx: number; ny: number; e0: number; n0: number }; values: Float32Array };
  /** Signed distance to tidal water (watermask.png): the water surface is drawn only near tidal water. */
  waterMask?: { spec: { cell: number; nx: number; ny: number; e0: number; n0: number }; image: TexImageSource };
  /** 'low' (a software renderer): detailed boats nearer the camera, sleepers only at the station. */
  detail?: 'high' | 'low';
  /** Roads and footways: their surfaces, and cars and people on them (illustrative). */
  roads?: RoadsData;
  /** The towns' quay walls (src/sim/env/quays.ts): drawn, and the ground behind them filled to their tops. */
  quays?: readonly QuayWall[];
}

/** Where the water surface may be drawn: a distance texture over a box (e0, n0, width, height in m). */
export interface WaterMask {
  texture: THREE.Texture;
  box: THREE.Vector4;
}

/**
 * How many of the nearest moored and berthed boats ride the water, by the scenery's detail scale (detail.ts
 * detailScale): none on Low (they lie still), 24 on Medium and High, 48 on Ultra and Cinematic. Each costs a few
 * dozen samples of the drawn sea a frame (E: a fixed allowance, so the frame rate is unchanged by the harbour's size).
 */
export function mooringRideBudget(scale: number): number {
  if (scale < 0.99) return 0;
  return scale < 1.49 ? 24 : 48;
}

export interface DartUpdate {
  waterLevel: number;
  /**
   * The tide 1, 2, … 6 hours ago (m ODN): the foreshore the falling tide has just uncovered is wet and dries over the
   * hours after. Without it, only the water's edge is wet.
   */
  tideHistory?: number[];
  /** The waves' run-up above the tide at the shore near the camera (m): the beach is wet to its top. */
  runUp?: number;
  epochMs: number;
  time: number;
  camera: THREE.Camera;
  stream: (n: number, e: number) => NE;
  windFromDir: number;
  /** True wind speed at the surface (m/s), for the flags and vanes. */
  windSpeed?: number;
  /**
   * The true wind at a point now, from the simulation's wind field (read only): each flag and vane reads the wind
   * where it is (flagMotion.ts). Without it, they all read `windFromDir` and `windSpeed`.
   */
  windAt?: WindAt;
  showLabels: boolean;
  /** The run's river traffic (ferries crabbing in its stream, Dart Marina boats); else ferries alone. */
  traffic?: RiverTraffic;
  /**
   * Where a moored boat lies now: the simulation's own pose (src/sim/race/anchored.ts), so the drawn boat is
   * the one the physics collides with. Without it (tests), boats lie head to the stream or `windFromDir`.
   */
  mooredPose?: (m: { n: number; e: number; l: number; swingDeg: number; area?: string }) => { n: number; e: number; heading: number };
  /**
   * Other vessels' wakes at a point now as the physics feels them (src/sim/env/wakes.ts), averaged over a hull and added
   * to `out`; true if any wake was there. Only in runs that feel the waves. The nearest moored boats rock in them.
   */
  wakeAt?: (n: number, e: number, hull: HullFilter, out: WaveSample) => boolean;
}


/** The towns' 4 m ground (bilinear, m ODN) at (e, n), or undefined outside it. */
function townGround(input: DartSceneInput, e: number, n: number): number | undefined {
  const town = input.town;
  if (!town) return undefined;
  const t = town.spec;
  const x = (e - t.e0) / t.cell - 0.5;
  const y = (n - t.n0) / t.cell - 0.5;
  if (!(x >= 0 && y >= 0 && x < t.nx - 1 && y < t.ny - 1)) return undefined;
  const i = Math.floor(x);
  const j = Math.floor(y);
  const fx = x - i;
  const fy = y - j;
  const v = town.values;
  const k = j * t.nx + i;
  const h = (v[k]! * (1 - fx) + v[k + 1]! * fx) * (1 - fy) + (v[k + t.nx]! * (1 - fx) + v[k + t.nx + 1]! * fx) * fy;
  // In front of the club's sea wall the bed is drawn below the water (src/render/rdyc.ts).
  return rdycForeshore(e, n, h);
}

/** A hover or tap within this of a place (px) shows its label for this long (ms), with the labels off (review #20). */
export const REVEAL_PX = 48;
export const REVEAL_MS = 3000;

export class DartScene {
  readonly fixed = new THREE.Group();
  readonly floating = new THREE.Group();
  private boatfloat?: Boatfloat;
  readonly labels = new THREE.Group();
  /** Boats on the moorings, swinging or on trots (first), and in the marinas and on the pontoons (after). */
  private readonly boats?: BerthedFleet;
  private readonly berths: readonly Berth[] = [];
  private readonly buoys?: THREE.InstancedMesh;
  private readonly traffic = new TrafficView();
  /** The tide now and over the last six hours, and the seaward line, for the foreshore's wetness (terrainDetail). */
  private readonly foreshore = {
    uTideNow: { value: 0 },
    uRunUp: { value: 0 },
    uTideAgo1: { value: new THREE.Vector3() },
    uTideAgo2: { value: new THREE.Vector3() },
    uSeawardT: { value: new THREE.Vector2(SEAWARD_BED.fromN, SEAWARD_BED.fullN) },
  };
  /** Where the waves break white against the rocks, for the water (built with the mouth). */
  surf?: SurfMask;
  /** Where the bed turns from mud to sand and shingle, for the water (SEAWARD_BED). */
  readonly seaward = SEAWARD_BED;

  /** The wake map the vessels trail into, and the sea's uniforms (src/render/wakeMap.ts); undefined: their flat Vs. */
  setWakeMap(map: WakeMap | undefined, sea: SeaUniforms | undefined): void {
    this.traffic.setWakeMap(map, sea);
  }

  /** The drawn sea's height at a Three.js (x, z), for the vessels to float on. */
  setWaterHeight(h: ((x: number, z: number) => number) | undefined): void {
    this.traffic.waterHeight = h;
  }
  private readonly markLights: { mesh: THREE.Mesh; period: number; flashes: number }[] = [];
  private lastMooringUpdate = -Infinity;
  private readonly features?: DartFeatures;
  private readonly buildingUniforms: BuildingUniforms = { uNight: { value: 0 }, uLateNight: { value: 0 }, uShopsShut: { value: 0 } };
  /** For the water surface (scene.ts): tidal water and its banks, so low ground inland stays dry. */
  readonly waterMask?: WaterMask;
  /** The same mask read back (signed distance to the tidal water, m, > 0 in it), where the browser could read it. */
  private readonly maskDistance?: (e: number, n: number) => number;
  private readonly woodland?: Woodland;
  /** The small scenery in tiles, drawn and casting shadows by distance (detail.ts). */
  private readonly detail = new DetailCuller();
  private detailScale = 1;
  private readonly cameraAt = new THREE.Vector3();
  /** The ground's finest levels, built near the camera and freed far from it (terrainStream.ts). */
  readonly terrainStream = new TerrainStreamer();
  /** What drawing the textures smaller saved on the lowest detail (textureBudget.ts). */
  textureSaving?: { textures: number; savedBytes: number };
  /** Scenery hidden by the hills from where the camera is (occlusion.ts). */
  readonly occlusion: OcclusionCuller;
  private readonly railway?: RailwayView;
  private readonly street?: StreetLife;
  /** The waterfront lamps (lamps.ts) and how far they are lit; the picture's height (the glows' size). */
  private readonly lamps?: WaterfrontLamps;
  private lampsOn = 0;
  private hoursAt = NaN;
  private viewportH = 720;
  private pontoons?: Pontoons;
  private readonly ensigns: ClubEnsign[] = [];
  private readonly burgees: ClubBurgee[] = [];
  /** The main-stream ship buoys and the superyacht on them (src/render/mosaique.ts). */
  private shipBuoys?: ShipBuoysView;
  /** The Kingswear light (src/render/kingswearLight.ts), and the daylight (0 night … 1 day) its light follows. */
  private kingswearLight?: KingswearLightView;
  /** Bayard's Cove light (src/render/kingswearLight.ts). */
  private bayardsLight?: BayardsLightView;
  private daylight = 1;
  /** Letters by lights for players who cannot tell red from green. */
  private lightLetters = false;
  /** The terrain's material (the satellite picture with its detail), for the cliff tops to share. */
  private terrainMaterial?: THREE.Material;
  /** Where the rocky coast's faces and tops lie, and the open coast: no trees there (src/sim/env/coastRocks.ts). */
  private coastBare?: (e: number, n: number) => boolean;
  /** The yacht club (src/render/rdyc.ts). */
  private club?: RdycClub;
  /** The Royal Dart and its north wing (src/render/royalDart.ts). */
  private royalDart?: RoyalDart;

  private readonly input: DartSceneInput;
  /** The roads (src/render/roads.ts): their surfaces, and the town ground cut and filled to them. */
  private readonly roadNet?: RoadNetwork;

  constructor(input0: DartSceneInput) {
    // The quays first (the ground behind each wall filled level to its top), then the roads: they cut and fill
    // the town ground the terrain, buildings and everything else stand on.
    let input = input0;
    if (input0.town && input0.quays?.length) input = { ...input0, town: { ...input0.town, values: fillBehindQuays(input0.town, input0.quays) } };
    if (input.roads) {
      const base = input;
      const t = base.town;
      const raw = (e: number, n: number) => rdycPlatformAt(e, n) ?? townGround(base, e, n) ?? base.geo.bedElevation(n, e);
      this.roadNet = new RoadNetwork(base.roads!, raw, t?.spec ? { e0: t.spec.e0, n0: t.spec.n0, cell: t.spec.cell, nx: t.spec.nx, ny: t.spec.ny } : undefined);
      if (t) input = { ...base, town: { ...t, values: this.roadNet.carve(t.values) } };
    }
    this.input = input;
    this.fixed.name = 'dart-fixed';
    this.floating.name = 'dart-floating';
    this.features = input.features;
    const wm = input.waterMask;
    if (wm) {
      const texture = new THREE.Texture(wm.image);
      texture.colorSpace = THREE.NoColorSpace;
      texture.generateMipmaps = false;
      texture.minFilter = THREE.LinearFilter;
      texture.magFilter = THREE.LinearFilter;
      texture.needsUpdate = true;
      const s = wm.spec;
      this.waterMask = { texture, box: new THREE.Vector4(s.e0, s.n0, s.nx * s.cell, s.ny * s.cell) };
      this.maskDistance = readWaterMask(s, wm.image);
    }
    this.buildTerrain();
    if (input.quays?.length) {
      this.fixed.add(quayMesh(input.quays));
      // Lamp posts along the quays, lit from dusk (lamps.ts).
      this.lamps = new WaterfrontLamps(quayLamps(input.quays), (e, n) => this.groundAt(e, n));
      this.fixed.add(this.lamps.group);
      // The Boatfloat's railings, ladders, arch and small boats (src/render/boatfloat.ts).
      const bfWalls = boatfloatWalls(input.quays);
      if (bfWalls.length) {
        // Its walls all round (where the quay rule left banks), drawn as the other quays are.
        const extra = missingBasinWalls(bfWalls, (e, n) => this.groundAt(e, n));
        if (extra.length) this.fixed.add(quayMesh(extra));
        this.boatfloat = new Boatfloat([...bfWalls, ...extra], input.quays, (e, n) => this.groundAt(e, n));
        this.fixed.add(this.boatfloat.fixed);
        this.floating.add(this.boatfloat.floating);
      }
    }
    const f = input.features;
    if (f) {
      this.buildBuildings(f);
      this.buildShips(f);
      for (const en of this.ensigns) this.fixed.add(en.group);
      for (const b of this.burgees) this.fixed.add(b.group);
      this.buildPiers(f);
      this.berths = dartBerths({ piers: f.piers, marinas: f.marinas ?? [], geo: input.geo });
      const low = input.detail === 'low';
      this.boats = new BerthedFleet(f.moorings.length + this.berths.length, low ? 150 : 420, low ? 1500 : 3000);
      this.boats.rideBudget = mooringRideBudget(this.detailScale);
      this.floating.add(this.boats.group);
      this.buoys = this.buildMoorings(f);
      const month = new Date().getUTCMonth();
      this.berths.forEach((b, i) =>
        this.boats!.set(f.moorings.length + i, { n: b.n, e: b.e, heading: b.heading, length: b.length, kind: b.kind, seed: b.id * 7 + 3, visible: b.u < berthOccupancy(b.style, month) }),
      );
      this.buildFerries(f);
      if (f.railway) {
        this.railway = new RailwayView(f.railway, (e, n) => this.groundAt(e, n), input.detail);
        this.fixed.add(this.railway.group);
      }
      this.buildMarks(f);
      this.buildLabels(f);
      this.buildShipBuoys();
      this.buildMouth();
    }
    if (input.roads && this.roadNet) {
      const net = this.roadNet;
      const deckAt = f ? fixedDeckAt(f) : () => undefined;
      this.fixed.add(net.mesh((e, n) => this.groundAt(e, n), input.detail === 'low' ? 'low' : 'high'));
      this.street = new StreetLife({
        roads: input.roads,
        groundAt: (e, n) => this.groundAt(e, n),
        // On a fixed jetty people walk on its deck, not on the bed under it.
        surfaceAt: (e, n) => deckAt(e, n) ?? net.surfaceAt(e, n),
        standing: f ? standingSpots(f) : [],
        queues: f ? ferryQueues(f) : [],
        detail: input.detail,
        // Nobody walks through the clubhouse or off the end of the footway past its sea wall, nor through the river
        // (owner, 6 Nov 2026: people walking through the water to the foot ferry).
        keepOut: walkKeepOut({
          club: f ? rdycKeepOut(f.buildings.find((b) => b.n === 'Royal Dart Yacht Club')?.r ?? []) : () => false,
          standAt: (e, n) => net.surfaceAt(e, n) ?? this.groundAt(e, n),
          deckAt,
          tidal: this.maskDistance ? (e, n) => this.maskDistance!(e, n) > -MASK_MARGIN_M : undefined,
        }),
      });
      this.fixed.add(this.street.fixed);
      this.floating.add(this.street.floating);
    }
    const pixels = input.drape ? drapePixels(input.drape) : undefined;
    if (pixels) {
      const roads = this.roadNet;
      this.woodland = new Woodland({
        pixels,
        drape: input.manifest.drape,
        groundAt: (e, n) => this.groundAt(e, n),
        buildings: f?.buildings.map((b) => b.r),
        onRoad: roads ? (e, n) => roads.surfaceAt(e, n) !== undefined || rdycPlatformAt(e, n) !== undefined : (e, n) => rdycPlatformAt(e, n) !== undefined,
        towns: TOWNS,
        bare: this.coastBare,
      });
      // The lowest scenery detail draws far trees as impostors (package C).
      this.woodland.impostors = input.detail === 'low';
      this.fixed.add(this.woodland.group);
    }
    // The small scenery built across the whole town in one mesh, in tiles by distance (graphics tranche 4).
    this.detail.tile(this.fixed);
    this.detail.tile(this.floating);
    // What the hills hide (graphics tranche 4): every fixed piece of scenery, not what moves about.
    const town = input.town;
    this.occlusion = new OcclusionCuller([input.geo.elevation, ...(town ? [{ ...town.spec, values: town.values }] : [])]);
    const moving = new Set<THREE.Object3D>([this.traffic.group, this.labels, ...(this.woodland ? [this.woodland.group] : []), ...(this.buoys ? [this.buoys] : []), ...(this.street?.movers ?? []), ...(this.railway?.movers ?? [])]);
    const take = (o: THREE.Object3D) => !moving.has(o) && !(o as THREE.Light).isLight && !(o as THREE.Sprite).isSprite && !(o as THREE.Points).isPoints;
    this.occlusion.register(this.fixed, take);
    this.occlusion.register(this.floating, take, true);
    // Wildlife (graphics tranche 6): added after the hills' culling is set up, as it moves (never culled by it).
    if (this.wildSites) {
      this.wildlife = new Wildlife(this.wildSites, this.detailScale);
      this.fixed.add(this.wildlife.fixed);
      this.floating.add(this.wildlife.floating);
    }
    // On the lowest detail (phones) the scenery's browser-drawn textures at half their size or less.
    if (input.detail === 'low') {
      const saving = (this.textureSaving = shrinkCanvasTextures([this.fixed, this.floating]));
      // The traffic's models are built as the vessels come out: their names' lettering likewise.
      this.traffic.onBuilt = (root) => {
        const s = shrinkCanvasTextures([root]);
        saving.textures += s.textures;
        saving.savedBytes += s.savedBytes;
      };
    }
    // What moves, looked up where it is every few frames.
    this.occlusion.track(() => this.traffic.roots);
    if (this.railway) this.occlusion.track(() => this.railway!.movers);
    if (this.woodland) this.occlusion.track(() => this.woodland!.group.children);
  }

  // ------------------------------------------------------------------ terrain

  /** Ground (m ODN) as the picture draws it: the towns' 4 m grid where there is one, else the 8 m grid. */
  groundAt(e: number, n: number): number {
    // The Royal Dart Yacht Club's terrace, on its sea wall (src/render/rdyc.ts).
    const terrace = rdycPlatformAt(e, n);
    if (terrace !== undefined) return terrace;
    const g = townGround(this.input, e, n);
    if (g !== undefined) return g;
    return this.input.geo.bedElevation(n, e);
  }

  private get townBox(): { eMin: number; eMax: number; nMin: number; nMax: number } | undefined {
    const t = this.input.town?.spec;
    return t ? { eMin: t.e0, eMax: t.e0 + t.nx * t.cell, nMin: t.n0, nMax: t.n0 + t.ny * t.cell } : undefined;
  }

  /** The towns' finer ground (4 m LIDAR), in chunks with a far LOD and skirts, sharing the drape material. */
  private buildTownTerrain(material: THREE.Material): void {
    const town = this.input.town;
    if (!town) return;
    const t = town.spec;
    const d = this.input.manifest.drape;
    const width = d.nx * d.cell;
    const height = d.ny * d.cell;
    // The cell's height, with the bed in front of the club's sea wall below the water (src/render/rdyc.ts).
    const z = (i: number, j: number) => {
      const ii = Math.max(0, Math.min(i, t.nx - 1));
      const jj = Math.max(0, Math.min(j, t.ny - 1));
      return rdycForeshore(t.e0 + (ii + 0.5) * t.cell, t.n0 + (jj + 0.5) * t.cell, town.values[jj * t.nx + ii]!);
    };
    const C = 64;
    for (let j0 = 0; j0 < t.ny - 1; j0 += C) {
      for (let i0 = 0; i0 < t.nx - 1; i0 += C) {
        const i1 = Math.min(i0 + C, t.nx - 1);
        const j1 = Math.min(j0 + C, t.ny - 1);
        // One level of the chunk: every `step` cells.
        const level = (step: number): THREE.BufferGeometry => {
          const is: number[] = [];
          for (let i = i0; i < i1; i += step) is.push(i);
          is.push(i1);
          const js: number[] = [];
          for (let j = j0; j < j1; j += step) js.push(j);
          js.push(j1);
          const cols = is.length;
          const rows = js.length;
          const count = cols * rows + 2 * (cols + rows);
          const pos = new Float32Array(count * 3);
          const nor = new Float32Array(count * 3);
          const uv = new Float32Array(count * 2);
          let k = 0;
          const put = (i: number, j: number, drop: number) => {
            const e = t.e0 + (i + 0.5) * t.cell;
            const n = t.n0 + (j + 0.5) * t.cell;
            const h = z(i, j);
            pos.set([e, h - drop, -n], k * 3);
            const nv = new THREE.Vector3(-(z(i + 1, j) - z(i - 1, j)) / (2 * t.cell), 1, (z(i, j + 1) - z(i, j - 1)) / (2 * t.cell)).normalize();
            nor.set([nv.x, nv.y, nv.z], k * 3);
            uv.set([(e - d.e0) / width, (n - d.n0) / height], k * 2);
            return k++;
          };
          for (const j of js) for (const i of is) put(i, j, 0);
          const idx: number[] = [];
          for (let r = 0; r < rows - 1; r++) {
            for (let c = 0; c < cols - 1; c++) {
              const a = r * cols + c;
              idx.push(a, a + 1, a + cols, a + 1, a + cols + 1, a + cols);
            }
          }
          const skirt = (edge: number[]) => {
            const start = k;
            for (const v of edge) put(is[v % cols]!, js[Math.floor(v / cols)]!, 20);
            for (let q = 0; q < edge.length - 1; q++) {
              const a = edge[q]!;
              const b = edge[q + 1]!;
              idx.push(a, start + q, b, b, start + q, start + q + 1);
              idx.push(a, b, start + q, b, start + q + 1, start + q);
            }
          };
          skirt(Array.from({ length: cols }, (_, c) => c));
          skirt(Array.from({ length: cols }, (_, c) => (rows - 1) * cols + c));
          skirt(Array.from({ length: rows }, (_, r) => r * cols));
          skirt(Array.from({ length: rows }, (_, r) => r * cols + cols - 1));
          const geo = new THREE.BufferGeometry();
          geo.setAttribute('position', new THREE.BufferAttribute(pos.subarray(0, k * 3), 3));
          geo.setAttribute('normal', new THREE.BufferAttribute(nor.subarray(0, k * 3), 3));
          geo.setAttribute('uv', new THREE.BufferAttribute(uv.subarray(0, k * 2), 2));
          geo.setIndex(idx);
          geo.computeBoundingSphere();
          return geo;
        };
        // Full 4 m detail only near the camera (built there, terrainStream.ts); 8 m, then 16 m further off.
        const lod = new THREE.LOD();
        const mid = level(2);
        lod.addLevel(shadowed(new THREE.Mesh(mid, material)), 0);
        lod.addLevel(shadowed(new THREE.Mesh(mid, material)), 450);
        lod.addLevel(shadowed(new THREE.Mesh(level(4), material)), FAR_LOD_M);
        centreLod(lod);
        const o = lod.position.clone();
        this.terrainStream.add(lod, () => level(1).translate(-o.x, 0, -o.z));
        lod.name = 'terrain-town';
        this.fixed.add(lod);
      }
    }
  }

  private buildTerrain(): void {
    const g = this.input.geo.elevation;
    const d = this.input.manifest.drape;
    let material: THREE.Material;
    if (this.input.drape) {
      const tex = new THREE.Texture(this.input.drape);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      tex.needsUpdate = true;
      // The satellite colours already contain sunlight: scale the albedo down so the scene's lights don't double it.
      material = new THREE.MeshStandardMaterial({ map: tex, color: 0x8a8a8a, roughness: 1, metalness: 0, envMapIntensity: 0.25 });
      // Rain stands in puddles on its roads and quaysides (materialFx.ts addWetness).
      material.userData.puddles = true;
      terrainDetail(material as THREE.MeshStandardMaterial, this.waterMask, this.foreshore);
      this.terrainMaterial = material;
    } else {
      material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
      material.userData.puddles = true;
    }
    const z = (i: number, j: number) => g.values[Math.min(j, g.ny - 1) * g.nx + Math.min(i, g.nx - 1)]!;
    const width = d.nx * d.cell;
    const height = d.ny * d.cell;
    for (let j0 = 0; j0 < g.ny - 1; j0 += CHUNK) {
      for (let i0 = 0; i0 < g.nx - 1; i0 += CHUNK) {
        const i1 = Math.min(i0 + CHUNK, g.nx - 1);
        const j1 = Math.min(j0 + CHUNK, g.ny - 1);
        let max = -Infinity;
        for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) max = Math.max(max, z(i, j));
        if (max < SUBMERGED_ODN) continue;
        // Wholly under the town's finer ground: not drawn at all.
        const tb = this.townBox;
        if (tb && this.input.drape) {
          const e0 = g.e0 + (i0 + 0.5) * g.cell;
          const e1 = g.e0 + (i1 + 0.5) * g.cell;
          const n0 = g.n0 + (j0 + 0.5) * g.cell;
          const n1 = g.n0 + (j1 + 0.5) * g.cell;
          if (e0 > tb.eMin + g.cell && e1 < tb.eMax - g.cell && n0 > tb.nMin + g.cell && n1 < tb.nMax - g.cell) continue;
        }
        // The 8 m grid near the camera (built there, terrainStream.ts), every fourth point further off.
        const lod = new THREE.LOD();
        const far = this.chunkGeometry(i0, j0, i1, j1, 4, width, height, !this.input.drape);
        lod.addLevel(shadowed(new THREE.Mesh(far, material)), 0);
        lod.addLevel(shadowed(new THREE.Mesh(far, material)), FAR_LOD_M);
        centreLod(lod);
        const o = lod.position.clone();
        this.terrainStream.add(lod, () => this.chunkGeometry(i0, j0, i1, j1, 1, width, height, !this.input.drape).translate(-o.x, 0, -o.z));
        lod.name = 'terrain';
        this.fixed.add(lod);
      }
    }
    if (this.input.drape) this.buildTownTerrain(material);
  }

  private chunkGeometry(i0: number, j0: number, i1: number, j1: number, step: number, width: number, height: number, colours: boolean): THREE.BufferGeometry {
    const g = this.input.geo.elevation;
    const d = this.input.manifest.drape;
    const zi = (i: number, j: number) => g.values[Math.max(0, Math.min(j, g.ny - 1)) * g.nx + Math.max(0, Math.min(i, g.nx - 1))]!;
    const is: number[] = [];
    for (let i = i0; i < i1; i += step) is.push(i);
    is.push(i1);
    const js: number[] = [];
    for (let j = j0; j < j1; j += step) js.push(j);
    js.push(j1);
    const cols = is.length;
    const rows = js.length;
    // Grid vertices, then a skirt ring (hangs 20 m down) that hides cracks between LOD levels.
    const count = cols * rows + 2 * (cols + rows);
    const pos = new Float32Array(count * 3);
    const nor = new Float32Array(count * 3);
    const uv = new Float32Array(count * 2);
    const col = colours ? new Float32Array(count * 3) : undefined;
    let k = 0;
    const tb = this.townBox;
    const put = (i: number, j: number, drop: number) => {
      const e = g.e0 + (i + 0.5) * g.cell;
      const n = g.n0 + (j + 0.5) * g.cell;
      // Inside the town the finer ground is drawn instead: sink the coarse surface out of sight there.
      const under = tb && e > tb.eMin + g.cell && e < tb.eMax - g.cell && n > tb.nMin + g.cell && n < tb.nMax - g.cell ? 60 : 0;
      const h = zi(i, j) - under;
      pos.set([e, h - drop, -n], k * 3);
      const dzde = (zi(i + 1, j) - zi(i - 1, j)) / (2 * g.cell);
      const dzdn = (zi(i, j + 1) - zi(i, j - 1)) / (2 * g.cell);
      const nv = new THREE.Vector3(-dzde, 1, dzdn).normalize();
      nor.set([nv.x, nv.y, nv.z], k * 3);
      uv.set([(e - d.e0) / width, (n - d.n0) / height], k * 2);
      if (col) {
        const c = h < -2 ? [0.25, 0.4, 0.45] : h < 2.5 ? [0.6, 0.55, 0.42] : [0.38 + Math.min(h, 120) / 600, 0.48, 0.3];
        col.set(c, k * 3);
      }
      return k++;
    };
    for (const j of js) for (const i of is) put(i, j, 0);
    const idx: number[] = [];
    for (let r = 0; r < rows - 1; r++) {
      for (let c = 0; c < cols - 1; c++) {
        const a = r * cols + c;
        idx.push(a, a + 1, a + cols, a + 1, a + cols + 1, a + cols);
      }
    }
    const skirt = (edge: number[]) => {
      const start = k;
      for (const v of edge) {
        const i = is[v % cols]!;
        const j = js[Math.floor(v / cols)]!;
        put(i, j, 20);
      }
      for (let q = 0; q < edge.length - 1; q++) {
        const a = edge[q]!;
        const b = edge[q + 1]!;
        idx.push(a, start + q, b, b, start + q, start + q + 1);
        idx.push(a, b, start + q, b, start + q + 1, start + q);
      }
    };
    skirt(Array.from({ length: cols }, (_, c) => c));
    skirt(Array.from({ length: cols }, (_, c) => (rows - 1) * cols + c));
    skirt(Array.from({ length: rows }, (_, r) => r * cols));
    skirt(Array.from({ length: rows }, (_, r) => r * cols + cols - 1));
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos.subarray(0, k * 3), 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(nor.subarray(0, k * 3), 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv.subarray(0, k * 2), 2));
    if (col) geo.setAttribute('color', new THREE.BufferAttribute(col.subarray(0, k * 3), 3));
    geo.setIndex(idx);
    geo.computeBoundingSphere();
    return geo;
  }

  /** The bed and ground elevation grid (m ODN, 8 m): the water's colour follows its depth. */
  get bed(): DartGeo['elevation'] {
    return this.input.geo.elevation;
  }

  // ---------------------------------------------------------------- moored ships

  /** Ships OSM maps as buildings (the Hindostan off Sandquay), drawn as ships on their outlines, afloat. */
  private buildShips(f: DartFeatures): void {
    for (const b of f.buildings) {
      if (!MOORED_SHIPS.has(b.n ?? '') || b.r.length < 3) continue;
      const p = shipOnFootprint(b.r);
      const ship = minehunterModel(p.length, p.beam);
      ship.position.set(p.e, 0, -p.n);
      ship.rotation.y = -p.heading;
      this.floating.add(ship);
    }
  }

  // ---------------------------------------------------------------- buildings

  /**
   * Buildings from the OSM footprints, heights and bases (GEODATA.md), with the roofs the data gives or the
   * pipeline infers: gables along a terrace with party walls (no windows on those), hips, flat roofs. Detail
   * added here is illustrative, not data: windows drawn by the material (some lit after dark), chimney stacks,
   * and painted-render wall colours like those of the Dartmouth and Kingswear waterfronts.
   */
  private buildBuildings(f: DartFeatures): void {
    const tiles = new Map<string, { pos: number[]; nor: number[]; col: number[]; wall: number[]; gnd: number[]; face: number[] }>();
    // Colours are sRGB (painted render, stone; slate and tile roofs), converted to linear for lighting.
    const lin = (hex: number) => {
      const c = new THREE.Color().setHex(hex, THREE.SRGBColorSpace);
      return [c.r, c.g, c.b];
    };
    // Off-white and pastel render, ochre, sandstone and grey stone; mostly slate roofs, some clay tile.
    // Scaled to a painted wall's albedo (about 0.5–0.7): the sun, sky and environment light together would
    // otherwise drive pale render to white.
    // Matched to the owner's photographs of both waterfronts (photo round): many white and cream fronts, and
    // strong painted colours among them (cornflower and navy blue, teal, sage green, pink, ochre, brick red,
    // grey); slate roofs mid to dark grey (sky light turns a darker or bluer slate navy), a few clay tile.
    const wallHexes = [
      0xf1efe7, 0xe9e4d6, 0xf3f0ea, 0xe4dcc8, 0xddc394, 0xd9a5a8, 0x7f9fc4, 0x46607e, 0x7fb1b0, 0x9fbf9f,
      0xe2c46a, 0xb2584a, 0x9aa2a8, 0xe8e3d8, 0xc7b79b, 0xf0ece0,
    ];
    const wallPalette = wallHexes.map((h) => lin(h).map((c) => c * 0.74));
    // SailSim: the shops' trades, dealt so that no two neighbours are alike (fabric/shops.ts, today's weights).
    const shops = new Shops();
    const roofPalette = [0x4a4743, 0x55514c, 0x403f3d, 0x5d5852, 0x8a4c38, 0x4f4a45].map(lin);
    const v = new THREE.Vector3();
    const w = new THREE.Vector3();
    const DEG = Math.PI / 180;
    const kit = new Kit();
    // Where the data's outlines overlap (23 pairs: the College Chapel lies wholly inside BRNC's; arcades and annexes
    // in Dartmouth), the hidden building or wall is left out. Drawn, two surfaces in one place take turns to show as
    // the view moves (owner, 11 Nov 2026: "flickering on BRNC").
    const cover = buildingCover(f.buildings);
    // SailSim: today's shops, by building (fabric/today.ts).
    const todayShops = todayShopsOf(f.buildings.map((bb) => bb.r as readonly (readonly [number, number])[]));
    type BuildingRecord = (typeof f.buildings)[number];
    const drawOne = (bData: BuildingRecord, idx: number, spec: LandmarkSpec | undefined) => {
      const ring = bData.r;
      if (ring.length < 3) return;
      if (cover.inside(idx)) return;
      // A landmark may correct the data's heights where photographs show them wrong (src/render/landmarks.ts).
      const hSpec = spec?.heights;
      const b0 = hSpec ? { ...bData, b: hSpec.base, t: hSpec.top, e: hSpec.eaves } : bData;
      let b = b0;
      const cx = ring.reduce((a, p) => a + p[0], 0) / ring.length;
      const cn = ring.reduce((a, p) => a + p[1], 0) / ring.length;
      const key = `${Math.floor(cx / 800)},${Math.floor(cn / 800)}`;
      let t = tiles.get(key);
      if (!t) tiles.set(key, (t = { pos: [], nor: [], col: [], wall: [], gnd: [], face: [] }));
      const T = t;
      // Landmarks as themselves (src/render/landmarks.ts); churches and chapels in stone with tall windows; the
      // marina buildings at Noss; shopfronts on the named buildings of the town streets.
      // The yacht club (src/render/rdyc.ts), Bayard's Cove Fort and the Royal Dart with its wing
      // (src/render/royalDart.ts) are modelled as themselves, added after the loop.
      if (spec && MODELLED.has(spec.id)) return;
      // The Hindostan is a moored ship that OSM maps as a building: drawn as a ship below (buildShips).
      if (MOORED_SHIPS.has(b.n ?? '')) return;
      // Footprints in the river that are not buildings (src/render/landmarks.ts NOT_BUILDINGS).
      if (notABuilding(ring)) return;
      const church = !spec && (b.c === 'church' || /\bchurch\b|^st\.? |^saint /i.test(b.n ?? ''));
      const chapel = !spec && !church && (b.c === 'chapel' || /chapel/i.test(b.n ?? ''));
      const ce0 = ring.reduce((a, p) => a + p[0], 0) / ring.length;
      const cn0 = ring.reduce((a, p) => a + p[1], 0) / ring.length;
      const noss = !spec && Math.hypot(ce0 - NOSS.centre[0], cn0 - NOSS.centre[1]) < NOSS.radius && b.b < 8;
      const town = TOWNS.some((t) => ce0 >= t.eMin && ce0 <= t.eMax && cn0 >= t.nMin && cn0 <= t.nMax);
      // SailSim: (today) a shopfront where a shop, cafe, restaurant or pub is today, with its trade (fabric/todayShops.json),
      // in place of Gull Britannia's rule of a named building low in the town with a trade dealt by chance.
      const todayTrade = !spec && !church && !chapel && town ? todayShops.get(idx) : undefined;
      const shop = todayTrade !== undefined;
      const look: Look | undefined = spec ?? (noss ? NOSS.look : church || chapel ? { walls: 0x8a8378, roof: 0x3d4148, win: WIN.tall, shape: 'g' } : undefined);
      const landmark = !!look;
      const wall = look ? lin(look.walls).map((c) => c * 0.72) : wallPalette[(idx * 7919) % wallPalette.length]!;
      const roof = look ? lin(look.roof) : roofPalette[(idx * 104729) % roofPalette.length]!;
      // Windows (the integer part is the style, src/render/landmarks.ts WIN; the fraction seeds which are lit).
      // About one town house in eight has its front hung with slate above the ground floor (the photographs, E: the
      // share); never a shop, a garage or a building of one storey.
      const slateHung = !look && town && !shop && b.c !== 'garage' && b.t - b.b >= 6 && (idx * 2654435761) % 1000 < 125;
      const style = look ? look.win : b.c === 'garage' ? WIN.none : shop ? WIN.shopfront : slateHung ? WIN.slateHung : WIN.sash;
      const winFlag = style === WIN.none ? 0 : style + ((idx * 37) % 97) / 100;
      // Roof overrides: a gable along the long axis (churches, chapels: low walls, steep roof, the data's top
      // kept for a tower), flat (castles, modern buildings), or slopes round a flat top (BRNC's ranges).
      const ccwRing = (() => {
        let a = 0;
        for (let i = 0; i < ring.length; i++) a += ring[i]![0] * ring[(i + 1) % ring.length]![1] - ring[(i + 1) % ring.length]![0] * ring[i]![1];
        return (a >= 0 ? [...ring] : [...ring].reverse()) as [number, number][];
      })();
      if (look?.shape === 'g' && b0.t - b0.b > 3) {
        const bearing = look.ridgeDeg ?? longAxisDeg(ring);
        const t = (bearing * Math.PI) / 180;
        const across = ring.map(([e, n]) => e * Math.cos(t) - n * Math.sin(t));
        const width = Math.max(...across) - Math.min(...across);
        const eavesG = hSpec?.eaves ?? b0.b + Math.min(8, Math.max(4, 0.45 * (b0.t - b0.b)));
        b = { ...b0, s: 'g', d: bearing, e: eavesG, t: Math.min(b0.t, eavesG + 0.35 * width) };
        if (church && b0.r.length >= 4) {
          // A tower at the west end, as most parish churches have (E: position and size).
          const along = ring.map(([e, n]) => e * Math.sin(t) + n * Math.cos(t));
          const lo = Math.min(...along);
          const hi = Math.max(...along);
          const westIsLo = Math.sin(t) > 0;
          const endAlong = westIsLo ? lo + 3 : hi - 3;
          const mid = across.reduce((a, x) => a + x, 0) / across.length;
          const at: [number, number] = [endAlong * Math.sin(t) + mid * Math.cos(t), endAlong * Math.cos(t) - mid * Math.sin(t)];
          const top = b0.b + Math.min(30, Math.max(b0.t - b0.b, 2.2 * (eavesG - b0.b)));
          buildExtra(kit, { kind: 'tower', at, w: 5, d: 5, bearingDeg: bearing, fromM: b0.b, toM: top, top: 'battlements', walls: 0x8a8378, dressing: 0x9d978b });
        }
      } else if (look?.shape === 'f') b = { ...b0, s: 'f' };
      if (look) {
        // On a roof sloping up from the parapet ('p'), the parapet stands at the eaves.
        const top = look.shape === 'p' ? b.t - (look.roofDrop ?? 3) : b.t;
        if (look.parapet === 'battlements' || look.parapet === 'corbelled-battlements') battlements(kit, ccwRing, top, look.walls, look.parapet === 'corbelled-battlements');
        if (spec?.extras) {
          for (const x of spec.extras(b0.b, b0.t, ccwRing)) buildExtra(kit, x);
        }
      }
      // Counter-clockwise (in e, n) so that wall normals face out; party-wall flags follow the ring.
      let area = 0;
      for (let i = 0; i < ring.length; i++) {
        const [e0, n0] = ring[i]!;
        const [e1, n1] = ring[(i + 1) % ring.length]!;
        area += e0 * n1 - e1 * n0;
      }
      const ccw = area >= 0;
      const pts = ccw ? ring : [...ring].reverse();
      const flags = b.w ? (ccw ? [...b.w] : [...b.w].reverse().slice(1).concat([...b.w].reverse()[0]!)) : [];
      const party = (i: number) => flags[i] === '1';
      // Roof: from the data (gable along the ridge bearing, hip, flat), else the older rule (hip on small simple
      // footprints).
      const shape = b.s ?? (!landmark && pts.length <= 8 && Math.abs(area) / 2 <= 400 && b.t - b.b >= 3.5 && b.c !== 'garage' ? 'h' : 'f');
      const eaves = b.s ? (b.e ?? b.t) : b.t;
      const wallH = eaves - b.b;

      // SailSim: what Gull Britannia's facade shader is told of the building (fabric/facade.ts, docs/PORTED.md): each
      // wall's distance along its run and the run's length (whole bays are fitted to the run, fabric/bays.ts), the
      // ground along it, its doors, its finish and dressings, and a shop's trade.
      const garage = b.c === 'garage';
      const storeys = Math.max(1, Math.round(wallH / STOREY_M));
      const wallHex = wallHexes[(idx * 7919) % wallHexes.length]!;
      const front = look ? undefined : todayFront(idx, wallHex, { storeys, shop, garage, slateHung, core: inShopStreets(ce0, cn0) });
      // A landmark keeps its own colour: stone for a church or chapel (with no painted board at its eaves), brick for
      // the College's brick and stone, painted render for the rest.
      const lookFinish = church || chapel ? FINISH.rubble : look?.win === WIN.brickAndStone ? FINISH.brick : FINISH.paint;
      const lookFlags = church || chapel ? FLAG.noBoard : 0;
      const runs = runsOf(pts as [number, number][], (i, j) => party(i) === party(j));
      // Which walls face a street: a road's surface 2.5 m out from the wall's middle.
      const streetEdge = pts.map((p0, i) => {
        if (party(i) || !this.roadNet) return false;
        const p1 = pts[(i + 1) % pts.length]!;
        const L = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
        if (L < 2) return false;
        const e = (p0[0] + p1[0]) / 2 + ((p1[1] - p0[1]) / L) * 2.5;
        const n = (p0[1] + p1[1]) / 2 - ((p1[0] - p0[0]) / L) * 2.5;
        return this.roadNet.surfaceAt(e, n) !== undefined;
      });
      const anyStreet = streetEdge.some(Boolean);
      // The main front: the longest street wall, else the longest wall with windows. It always has a door.
      let mainEdge = -1;
      for (let i = 0, best = 0; i < pts.length; i++) {
        if (party(i) || (anyStreet && !streetEdge[i])) continue;
        if (runs.len[i]! > best) [best, mainEdge] = [runs.len[i]!, i];
      }
      // A shop's front is its street walls (or its main front): the fascia, the goods and its one door; its other walls
      // are a house's.
      const shopEdges = shop ? pts.flatMap((p0, i) => ((anyStreet ? streetEdge[i] : i === mainEdge) ? [{ a: p0, b: pts[(i + 1) % pts.length]! }] : [])) : [];
      const shopOf = shopEdges.length ? shops.take(idx, shopEdges, { trade: todayTrade, weights: TODAY_TRADE_WEIGHTS }) : undefined;
      const tradeCode = shopOf ? shopCode(shopOf.trade, shopOf.look) : 0;
      const seedFrac = winFlag % 1;
      const roofSeed = (idx * 37) % 97;
      // The ground before a wall, 0.8 m out from it: the pavement where a road's surface is, else the ground.
      const groundBefore = (q: readonly [number, number], outE: number, outN: number) => {
        const e = q[0] + outE * 0.8;
        const n = q[1] + outN * 0.8;
        return this.roadNet?.surfaceAt(e, n) ?? this.groundAt(e, n);
      };
      // The ground floor's level (Gull Britannia's datum): the highest ground along the main front, so its whole row of
      // windows stands clear of the ground (the shader draws a sill 0.4 m over it), but no more than 0.6 m over the
      // lowest, where the door still stands (bays.ts doorBaysOn); within half a metre under the base and a storey under
      // the eaves.
      let datum = b.b;
      if (mainEdge >= 0) {
        const q0 = pts[mainEdge]!;
        const q1 = pts[(mainEdge + 1) % pts.length]!;
        const L = Math.hypot(q1[0] - q0[0], q1[1] - q0[1]) || 1;
        const [oE, oN] = [(q1[1] - q0[1]) / L, -(q1[0] - q0[0]) / L];
        const mid: [number, number] = [(q0[0] + q1[0]) / 2, (q0[1] + q1[1]) / 2];
        const along = [groundBefore(q0, oE, oN), groundBefore(mid, oE, oN), groundBefore(q1, oE, oN)];
        datum = Math.min(Math.max(...along), Math.min(...along) + 0.6);
        datum = Math.max(b.b - 0.5, Math.min(datum, eaves - 2.4));
        if (!Number.isFinite(datum)) datum = b.b;
      }
      // Storeys fitted to the wall: as many rows of windows as the data counts floors, or a second row where a storey a
      // little lower would hold one (fabric/streetFit.ts lowStorey); in the shader's storeys of STOREY_M.
      const ownStorey = b.f ? Math.max(2.4, (eaves - datum) / b.f) : STOREY_M;
      const wallScale = STOREY_M / (lowStorey(eaves - datum, ownStorey, b.f) ?? oneRow(eaves - datum, ownStorey) ?? ownStorey);

      const emitWall = (p0: [number, number], p1: [number, number], top0: number, top1: number, windows: boolean, edge = -1) => {
        const len = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
        if (len < 1e-6) return;
        if (cover.wallHidden(idx, p0, p1, Math.max(top0, top1))) return;
        const nx = (p1[1] - p0[1]) / len;
        const nz = (p1[0] - p0[0]) / len;
        const runStart = edge >= 0 ? runs.start[edge]! + Math.hypot(p0[0] - pts[edge]![0], p0[1] - pts[edge]![1]) : 0;
        const runLen = edge >= 0 ? runs.len[edge]! : len;
        const street = edge >= 0 && streetEdge[edge]!;
        // A gable end (a wall rising to the ridge) not on a street, or a blank wall, takes the side walls' finish.
        const gableEnd = Math.max(top0, top1) > eaves + 0.05;
        const gable = !windows || (gableEnd && !street);
        let colour = wall;
        let finish: number = lookFinish;
        let flags = lookFlags | (street ? FLAG.street : 0);
        let style = windows ? winFlag : 0;
        if (front) {
          const side = gable || (anyStreet && !street && hash01(idx, 50 + Math.max(edge, 0)) < 0.35);
          finish = side ? front.side.finish : front.finish;
          colour = side && front.side.wall ? front.side.wall : wall;
          flags = front.flags & ~(side ? FLAG.quoins | FLAG.strings | FLAG.rustic : 0);
          if (street) flags |= FLAG.street;
          if (style >= WIN.slateHung && style < WIN.slateHung + 1) style = WIN.sash + seedFrac;
        }
        if (gable) flags |= FLAG.gable;
        const shopWall = !!shopOf && windows && shopEdges.some((x) => x.a === pts[edge]);
        if (shop && windows) style = (shopWall ? WIN.shopfront : WIN.sash) + seedFrac;
        // The ground before the wall, relative to the datum in storeys, and its slope (storeys per m along the wall).
        const ga = groundBefore(p0, nx, -nz);
        const gb = groundBefore(p1, nx, -nz);
        // SailSim: the ground is a 4 m grid, and reads a few tenths of a metre high or low along a wall; ground up to
        // 0.6 m over the floor is taken as level with it, so a ground floor's row of windows is not lost to it (E).
        const level = (g: number) => (g > 0 && g < 0.6 ? 0 : g);
        const g0 = level(ga - datum) * wallScale;
        const g1 = level(gb - datum) * wallScale;
        const slope = (g1 - g0) / len;
        // Front doors where the ground lets one stand (bays.ts doorBaysOn): about every other bay on a street, one in
        // seven elsewhere, always one on the main front; a shop's front has its one door. A bit per bay of the run.
        let doors = 0;
        if (windows && edge >= 0 && !garage) {
          // SailSim: a door stands where the ground before it is within a step of the ground floor (the datum above).
          const ok = doorBaysOn([[0, ga], [1, gb]], runStart, len, runLen, datum, eaves, -0.05);
          let chosen = ok.filter((k) => hash01(idx * 131 + edge, k) < (street ? 0.45 : 0.14));
          if (!chosen.length && edge === mainEdge && ok.length) chosen = [ok[Math.floor(hash01(idx, edge) * ok.length)]!];
          if (shopWall) chosen = ok.length ? [ok[ok.length >> 1]!] : [];
          for (const k of chosen) if (k < 23) doors += 2 ** k;
        }
        const zTop = Math.max(0.5, eaves - datum) * wallScale;
        const quad: [number, number, number, number, number, number][] = [
          [p0[0], b.b, -p0[1], runStart, b.b - datum, g0], [p1[0], b.b, -p1[1], runStart + len, b.b - datum, g1], [p1[0], top1, -p1[1], runStart + len, top1 - datum, g1],
          [p0[0], b.b, -p0[1], runStart, b.b - datum, g0], [p1[0], top1, -p1[1], runStart + len, top1 - datum, g1], [p0[0], top0, -p0[1], runStart, top0 - datum, g0],
        ];
        for (const [x, y, z, u, h, g] of quad) {
          T.pos.push(x, y, z);
          T.nor.push(nx, 0, nz);
          T.col.push(...colour);
          T.wall.push(u, h * wallScale, zTop, style);
          T.gnd.push(g, slope, doors);
          T.face.push(finish, flags, runLen, shopWall ? tradeCode : 0);
        }
      };
      // SailSim: what each roof is covered with (fabric/roofs.ts): red tile where its colour is, sheets on some sheds,
      // old or new slate on the rest; an ordinary flat roof in its own frame.
      const covering = roofKind(idx, { tile: roof[0]! > 1.5 * roof[2]!, flat: false, shed: !look && SHED_CLASSES.has(b.c ?? ''), oldTown: false, listed: landmark });
      let flatOn: FlatFrame | undefined;
      const tri = (a: number[], b2: number[], c: number[], colour = roof) => {
        // Flat-shaded triangle, wound to face up (roofs) or out (vertical faces keep their winding).
        v.set(b2[0]! - a[0]!, b2[1]! - a[1]!, b2[2]! - a[2]!);
        w.set(c[0]! - a[0]!, c[1]! - a[1]!, c[2]! - a[2]!);
        const nrm = v.cross(w);
        if (nrm.lengthSq() < 1e-10) return;
        nrm.normalize();
        const flip = nrm.y < -1e-6;
        const verts = flip ? [a, c, b2] : [a, b2, c];
        if (flip) nrm.negate();
        // SailSim: a roof's triangle carries its ridge and eaves heights (its highest and lowest corners), its covering
        // and the house's seed (fabric/roofs.ts); an ordinary flat roof, its place in its own frame and its covering.
        const ridgeY = Math.max(a[1]!, b2[1]!, c[1]!);
        const eavesY = Math.min(a[1]!, b2[1]!, c[1]!);
        for (const q of verts) {
          T.pos.push(q[0]!, q[1]!, q[2]!);
          T.nor.push(nrm.x, nrm.y, nrm.z);
          T.col.push(...colour);
          if (flatOn) {
            T.wall.push(flatOn.u(q[0]!, -q[2]!), flatOn.v(q[0]!, -q[2]!), 0, 0);
            T.gnd.push(flatOn.long, flatOn.wide, 0);
            T.face.push(ROOF.flat, flatOn.kind, roofSeed, 0);
            continue;
          }
          T.wall.push(0, 0, 0, 0);
          T.gnd.push(ridgeY, eavesY, ridgeY - eavesY > 0.3 ? 1 : 0);
          T.face.push(covering, 0, roofSeed, 0);
        }
      };
      const flatTop = (poly: [number, number][], height: (p: [number, number]) => number) => {
        const contour = poly.map(([e, n]) => new THREE.Vector2(e, n));
        for (const tr of THREE.ShapeUtils.triangulateShape(contour, [])) {
          const [p0, p1, p2] = [poly[tr[0]!]!, poly[tr[1]!]!, poly[tr[2]!]!];
          tri([p0[0], height(p0), -p0[1]], [p1[0], height(p1), -p1[1]], [p2[0], height(p2), -p2[1]]);
        }
      };
      /** A chimney stack (render or stone, E): a box on the roof with a cap. */
      const chimney = (p: [number, number], along: [number, number], foot: number, top: number) => {
        const [ax, an] = along;
        const [px, pn] = [an, -ax];
        const hw = 0.3;
        const hd = 0.5;
        const c = [
          [p[0] - ax * hw - px * hd, p[1] - an * hw - pn * hd], [p[0] + ax * hw - px * hd, p[1] + an * hw - pn * hd],
          [p[0] + ax * hw + px * hd, p[1] + an * hw + pn * hd], [p[0] - ax * hw + px * hd, p[1] - an * hw + pn * hd],
        ] as [number, number][];
        for (let i = 0; i < 4; i++) {
          const q0 = c[i]!;
          const q1 = c[(i + 1) % 4]!;
          const a0 = [q0[0], foot, -q0[1]];
          const a1 = [q1[0], foot, -q1[1]];
          const b0 = [q0[0], top, -q0[1]];
          const b1 = [q1[0], top, -q1[1]];
          // Side faces, both windings (cheap and always visible).
          for (const [x, y, z] of [a0, a1, b1, a0, b1, b0, a0, b1, a1, a0, b0, b1]) {
            T.pos.push(x!, y!, z!);
            T.nor.push(0, 0.2, 0);
            T.col.push(...wall);
            T.wall.push(0, 0, 0, 0);
            T.gnd.push(0, 0, 0);
            T.face.push(0, 0, 0, 0);
          }
        }
        tri([c[0]![0], top, -c[0]![1]], [c[1]![0], top, -c[1]![1]], [c[2]![0], top, -c[2]![1]], lin(0x3a3633));
        tri([c[0]![0], top, -c[0]![1]], [c[2]![0], top, -c[2]![1]], [c[3]![0], top, -c[3]![1]], lin(0x3a3633));
        // Clay pots along the stack (two, terracotta; the photographs show them on most stacks).
        for (const f of [-0.45, 0.45]) {
          const q: [number, number] = [p[0] + px * hd * f, p[1] + pn * hd * f];
          kit.box(q[0], top, q[1], 0.22, 0.42, 0.22, 0, 0xa45a3c);
        }
      };

      if (look?.shape === 'p') {
        // Walls to the eaves, then slopes up and in to a flat top at the data's height.
        const drop = look.roofDrop ?? 3;
        const eavesP = b.t - drop;
        // The roof follows the footprint without its small jogs (the walls keep them; the cornice hides the join).
        const outer = simplifyRing(pts);
        let inner: [number, number][] | undefined;
        for (const d of [6, 4, 2.5]) if ((inner = insetRingAdaptive(outer, d))) break;
        for (let i = 0; i < pts.length; i++) emitWall(pts[i]!, pts[(i + 1) % pts.length]!, eavesP, eavesP, !party(i), i);
        if (look.parapet === 'cornice-balustrade') corniceBalustrade(kit, pts as [number, number][], eavesP, 0xe6e0d0);
        if (look.parapet === 'cornice') cornice(kit, pts as [number, number][], eavesP, look.walls);
        if (inner) {
          flatTop(pts as [number, number][], () => eavesP - 0.05);
          for (let i = 0; i < outer.length; i++) {
            const p0 = outer[i]!;
            const p1 = outer[(i + 1) % outer.length]!;
            const q0 = inner[i]!;
            const q1 = inner[(i + 1) % outer.length]!;
            tri([p0[0], eavesP, -p0[1]], [p1[0], eavesP, -p1[1]], [q1[0], b.t, -q1[1]]);
            tri([p0[0], eavesP, -p0[1]], [q1[0], b.t, -q1[1]], [q0[0], b.t, -q0[1]]);
          }
          flatTop(inner, () => b.t);
        } else flatTop(pts as [number, number][], () => eavesP);
        return;
      }
      if (look?.parapet === 'cornice-balustrade') corniceBalustrade(kit, pts as [number, number][], b.s ? (b.e ?? b.t) : b.t, 0xe6e0d0);
      if (shape === 'g' && b.d !== undefined && eaves < b.t) {
        // Gable: the ridge runs on the bearing b.d across the middle of the footprint; each side slopes down
        // to the eaves; the gable ends are walls that rise to the ridge.
        const d = b.d * DEG;
        const pv: [number, number] = [Math.cos(d), -Math.sin(d)];
        const vOf = (q: [number, number]) => q[0] * pv[0] + q[1] * pv[1];
        const vs = pts.map(vOf);
        const vMid = (Math.min(...vs) + Math.max(...vs)) / 2;
        const half = (Math.max(...vs) - Math.min(...vs)) / 2;
        const rise = b.t - eaves;
        const h = (q: [number, number]) => eaves + rise * Math.max(0, 1 - Math.abs(vOf(q) - vMid) / half);
        // The ring with the ridge's two ends inserted on the gable edges.
        const aug: { p: [number, number]; edge: number; ridge: boolean }[] = [];
        for (let i = 0; i < pts.length; i++) {
          const p0 = pts[i]!;
          const p1 = pts[(i + 1) % pts.length]!;
          aug.push({ p: p0, edge: i, ridge: Math.abs(vOf(p0) - vMid) < 1e-6 });
          const a = vOf(p0) - vMid;
          const c = vOf(p1) - vMid;
          if (a * c < 0) {
            const f2 = a / (a - c);
            aug.push({ p: [p0[0] + (p1[0] - p0[0]) * f2, p0[1] + (p1[1] - p0[1]) * f2], edge: i, ridge: true });
          }
        }
        const ridgePts = aug.filter((x) => x.ridge);
        if (ridgePts.length === 2) {
          for (let i = 0; i < aug.length; i++) {
            const a = aug[i]!;
            const c = aug[(i + 1) % aug.length]!;
            emitWall(a.p, c.p, h(a.p), h(c.p), !party(a.edge), a.edge);
          }
          for (const side of [-1, 1]) {
            const poly = aug.filter((x) => x.ridge || Math.sign(vOf(x.p) - vMid) === side).map((x) => x.p);
            if (poly.length >= 3) flatTop(poly, h);
          }
          // Chimneys at the ridge ends on party walls (terraces), or on one gable of a detached house (E).
          const along: [number, number] = [Math.sin(d), Math.cos(d)];
          const [r0, r1] = [ridgePts[0]!, ridgePts[1]!];
          const span = Math.hypot(r1.p[0] - r0.p[0], r1.p[1] - r0.p[1]);
          if (span > 3 && !landmark) {
            const ends = [r0, r1].filter((x, k) => party(x.edge) || (!flags.includes('1') && k === idx % 2));
            for (const x of ends) {
              const other = x === r0 ? r1 : r0;
              const inward: [number, number] = [(other.p[0] - x.p[0]) / span, (other.p[1] - x.p[1]) / span];
              const at: [number, number] = [x.p[0] + inward[0] * 0.35, x.p[1] + inward[1] * 0.35];
              chimney(at, along, b.t - 0.6, b.t + 0.9);
            }
          }
          return;
        }
      }
      const ridge = shape === 'h' ? hipRidge(pts) : undefined;
      if (ridge) {
        // Hipped roof: every eave edge rises to its nearest point on the ridge.
        const rise = b.s ? Math.max(0.8, b.t - eaves) : Math.min(3.5, Math.max(1.0, 0.55 * ridge.halfWidth));
        const top = b.s ? eaves : b.t;
        // A stack rising through the roof near one end of the ridge, on houses (not garages or big buildings).
        if (!landmark && b.c !== 'garage' && Math.abs(area) / 2 <= 400 && rise >= 1) {
          const ends = [ridge.at(pts[0]!), ridge.at(pts[Math.floor(pts.length / 2)]!)];
          const [r0, r1] = ends as [[number, number], [number, number]];
          const span = Math.hypot(r1[0] - r0[0], r1[1] - r0[1]);
          const along: [number, number] = span > 0.5 ? [(r1[0] - r0[0]) / span, (r1[1] - r0[1]) / span] : [1, 0];
          const at: [number, number] = span > 1.5 ? [r0[0] + along[0] * 0.8, r0[1] + along[1] * 0.8] : r0;
          chimney(at, along, top + rise - 0.8, top + rise + 1.0);
        }
        for (let i = 0; i < pts.length; i++) emitWall(pts[i]!, pts[(i + 1) % pts.length]!, top, top, !party(i), i);
        for (let i = 0; i < pts.length; i++) {
          const p0 = pts[i]!;
          const p1 = pts[(i + 1) % pts.length]!;
          const r0 = ridge.at(p0);
          const r1 = ridge.at(p1);
          const a = [p0[0], top, -p0[1]];
          const c = [p1[0], top, -p1[1]];
          const ra = [r0[0], top + rise, -r0[1]];
          const rc = [r1[0], top + rise, -r1[1]];
          tri(a, c, rc);
          tri(a, rc, ra);
        }
        return;
      }
      for (let i = 0; i < pts.length; i++) emitWall(pts[i]!, pts[(i + 1) % pts.length]!, b.t, b.t, !party(i), i);
      // SailSim: an ordinary building's flat roof in felt, lead, asphalt or chippings (fabric/roofs.ts); a landmark's in
      // its own colour.
      if (!landmark) flatOn = flatFrame(pts, flatKind(idx, SHED_CLASSES.has(b.c ?? ''), Math.abs(area) / 2), idx);
      flatTop(pts, () => b.t);
      flatOn = undefined;
    };
    f.buildings.forEach((bData, idx) => {
      const spec = bData.r.length >= 3 ? landmarkFor(bData.r) : undefined;
      // A footprint that holds several buildings (a terrace mapped as one outline): each drawn as itself
      // (graphics tranche 5, src/render/landmarks.ts partsOf).
      if (spec?.parts) {
        for (const p of partsOf(spec, bData.r, spec.heights?.base ?? bData.b)) drawOne({ ...bData, r: p.ring, w: undefined, s: undefined, e: undefined, d: undefined }, idx, p.spec);
        return;
      }
      drawOne(bData, idx, spec);
    });
    // SailSim: Gull Britannia's facade and roof shader (fabric/facade.ts), with SailSim's night (dart.ts nightHours).
    const mat = this.input.detail === 'low' && !FACADE_ON_LOW ? buildingMaterial(this.buildingUniforms) : facadeMaterial({ ...this.buildingUniforms, uClock: FOLIAGE.uFoliageTime }, this.input.detail === 'low');
    for (const t of tiles.values()) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(t.pos, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(t.nor, 3));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(t.col, 3));
      geo.setAttribute('aWall', new THREE.Float32BufferAttribute(t.wall, 4));
      geo.setAttribute('aGround', new THREE.Float32BufferAttribute(t.gnd, 3));
      geo.setAttribute('aFace', new THREE.Float32BufferAttribute(t.face, 4));
      geo.computeBoundingSphere();
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.name = 'buildings';
      this.fixed.add(mesh);
    }
    if (kit.pos.length) this.fixed.add(kit.mesh('landmark-details'));
    // The Royal Dart Yacht Club as itself, with its terrace and sea wall; its ensign flies from the flagstaff's gaff
    // and its burgee at the masthead.
    if (f.buildings.some((b) => landmarkFor(b.r)?.id === 'rdyc')) {
      const club = buildRdycClub();
      this.club = club;
      this.fixed.add(club.group);
      this.fixed.add(buildRdycPines((e, n) => this.groundAt(e, n)));
      this.ensigns.push(new ClubEnsign(club.flagstaff.at, club.flagstaff.fromM, club.flagstaff.height));
      this.burgees.push(new ClubBurgee(club.flagstaff.at, club.flagstaff.fromM, club.flagstaff.height));
    }
    // The Royal Dart and its north wing as themselves, from the owner's photographs (src/render/royalDart.ts).
    if (f.buildings.some((b) => landmarkFor(b.r)?.id === 'royal-dart-hotel')) {
      const wing = f.buildings.find((b) => landmarkFor(b.r)?.id === 'royal-dart-wing');
      this.royalDart = buildRoyalDart(wing?.r);
      this.fixed.add(this.royalDart.group);
    }
    // Bayard's Cove Fort as itself (src/render/bayards.ts).
    if (f.buildings.some((b) => landmarkFor(b.r)?.id === 'bayards-fort')) {
      this.fixed.add(buildBayardsCoveFort());
    }
    // Noss: the lettering on the Philip & Son hall's river gable (src/render/noss.ts); named boats at their berths.
    const hall = f.buildings.find((b) => insideRing(b.r as [number, number][], NOSS_HALL_AT[0], NOSS_HALL_AT[1]));
    if (hall) this.fixed.add(buildNossLettering(hall.r as [number, number][], (hall.t ?? 10) - 3.2, hall.t ?? 10));
    // The Royal Castle Hotel's name across its front (src/render/royalCastle.ts).
    const castle = f.buildings.find((b) => insideRing(b.r as [number, number][], ROYAL_CASTLE_AT[0], ROYAL_CASTLE_AT[1]));
    const castleSpec = castle && landmarkFor(castle.r);
    if (castle && castleSpec?.heights) {
      let a2 = 0;
      for (let i = 0; i < castle.r.length; i++) a2 += castle.r[i]![0] * castle.r[(i + 1) % castle.r.length]![1] - castle.r[(i + 1) % castle.r.length]![0] * castle.r[i]![1];
      const ring = (a2 >= 0 ? [...castle.r] : [...castle.r].reverse()) as [number, number][];
      this.fixed.add(buildRoyalCastleLettering(ring, castleSpec.heights.base));
    }
    const ccwOf = (r: readonly (readonly [number, number])[]): [number, number][] => {
      let a2 = 0;
      for (let i = 0; i < r.length; i++) a2 += r[i]![0] * r[(i + 1) % r.length]![1] - r[(i + 1) % r.length]![0] * r[i]![1];
      return (a2 >= 0 ? [...r] : [...r].reverse()) as [number, number][];
    };
    // Dartmouth Yacht Club's name over its ground floor, gold on navy (the owner's photograph, 12 Nov 2026).
    const dyc = f.buildings.find((b) => landmarkFor(b.r)?.id === 'dartmouth-yacht-club');
    if (dyc) {
      const base = landmarkFor(dyc.r)?.heights?.base ?? dyc.b;
      this.fixed.add(buildFrontSign('dyc-sign', ccwOf(dyc.r), { text: 'DARTMOUTH YACHT CLUB', y: base + 2.55, faceDeg: 90, width: 7.5, height: 0.6, fg: '#d9b45a', bg: '#18233a' }));
    }
    // The former Dartmouth station as itself (src/render/station.ts).
    const station = f.buildings.find((b) => landmarkFor(b.r)?.id === 'dartmouth-station');
    if (station) {
      const r = ccwOf(station.r);
      const ce = r.reduce((a, p) => a + p[0], 0) / r.length;
      const cn = r.reduce((a, p) => a + p[1], 0) / r.length;
      this.fixed.add(buildStation(r, this.groundAt(ce, cn)));
    }
    // Dittisham's Quay: the Ferry Boat Inn's name board and the Anchorstone Café (graphics tranche 5,
    // src/render/dittisham.ts).
    const fbi = buildFerryBoatInnSign(f.buildings);
    if (fbi) {
      this.fixed.add(fbi);
      this.fixed.add(buildAnchorstone((e, n) => this.groundAt(e, n)));
    }
    // Dart Haven Marina: its name across the chandlery's front, and the boatyard with its travel hoist and boats ashore
    // (graphics tranche 5, src/render/darthaven.ts).
    const chandlery = f.buildings.find((b) => landmarkFor(b.r)?.id === 'darthaven-chandlery');
    if (chandlery) {
      const base = landmarkFor(chandlery.r)?.heights?.base ?? chandlery.b;
      const ring = ccwOf(chandlery.r);
      for (const [text, along] of [['DARTHAVEN CHANDLERY', -5.5], ['DARTHAVEN MARINA', 5.5]] as const) {
        this.fixed.add(buildFrontSign(`darthaven-${along < 0 ? 'chandlery' : 'marina'}-sign`, ring, { text, y: base + 2.75, faceDeg: 285, width: 7, height: 0.6, fg: '#1f3b66', along, font: '700 110px Arial, Helvetica, sans-serif' }));
      }
      const yard = buildDarthavenYard(this.input.detail === 'low');
      this.yardBoats = yard.boats;
      this.fixed.add(yard.group);
    }
    for (const b of namedBerths()) this.floating.add(b);
  }

  private skipList?: THREE.Object3D[];
  /** Dart Haven's boats ashore (src/render/darthaven.ts). */
  private yardBoats?: BerthedFleet;
  /** Seabirds and seals (src/render/wildlife.ts), and where they may stand and haul out. */
  wildlife?: Wildlife;
  private wildSites?: WildlifeInput;

  private readonly wakeSample: WaveSample = { eta: 0, slopeN: 0, slopeE: 0, velN: 0, velE: 0, convN: 0, convE: 0 };
  private readonly wakeHull: HullFilter = { psi: 0, length: 10, beam: 3.3, draft: 1.2 };

  /**
   * A moored boat's heave, pitch and roll now: on the drawn sea over her length (as the traffic rides it: a long hull
   * rides short chop flat), plus the wakes the physics feels where she lies, taken as a local slope under her.
   */
  private mooredRide(s: { n: number; e: number; heading: number; length: number }, u: DartUpdate, out: WaveRide): void {
    const wh = this.traffic.waterHeight;
    if (wh) rideWaves(wh, s.e, -s.n, s.heading, out, Math.max(1, s.length / 5.8));
    if (!u.wakeAt) return;
    const w = this.wakeSample;
    w.eta = w.slopeN = w.slopeE = w.velN = w.velE = w.convN = w.convE = 0;
    const h = this.wakeHull;
    h.psi = s.heading;
    h.length = s.length * 0.9;
    h.beam = s.length * 0.33;
    if (u.wakeAt(s.n, s.e, h, w)) addSlopeRide(out, w, s.heading);
  }

  /** Small scenery left out of the water's reflection (graphics tranche 4): people, cars, sleepers, cleats. */
  reflectionSkip(): readonly THREE.Object3D[] {
    return (this.skipList ??= [...this.detail.small(), ...(this.street?.movers ?? [])]);
  }

  /** How far the small scenery is drawn, against detail.ts's rules (detailScale of the graphics settings). */
  setDetailScale(scale: number): void {
    this.detailScale = scale;
    this.wildlife?.setScale(scale);
    if (this.boats) this.boats.rideBudget = mooringRideBudget(scale);
    if (this.woodland) {
      this.woodland.detailScale = scale;
      // Far trees as impostors beyond 1.4 km except on the top presets (graphics tranche 4; on the lowest scenery
      // already, package C).
      this.woodland.impostors = this.input.detail === 'low' || scale < 1.5;
    }
  }

  /** 0 by day … 1 at night: lights some windows (src/render/scene.ts passes the sun's daylight). */
  /** Letters by the vessels' sidelights for players who cannot tell red from green (src/render/navLights.ts). */
  setLightLabels(on: boolean): void {
    this.traffic.lightLabels = on;
    this.lightLetters = on;
  }

  /** Point size scale for the drawing buffer's height (pixels), for the boats' spray. */
  setSprayViewport(heightPx: number, fovDeg: number): void {
    this.traffic.setSprayViewport(heightPx, fovDeg);
    this.viewportH = heightPx;
    this.lamps?.set(this.lampsOn, heightPx);
  }

  /** The waterfront lamps nearest a point (three.js x, z) for the water's reflections, and how far they are lit. */
  lampsNear(x: number, z: number, waterLevel: number, out: Float32Array): number {
    if (!this.lamps || !(this.lampsOn > 0)) return 0;
    this.lamps.nearest(x, z, waterLevel, out);
    return this.lampsOn;
  }

  setDaylight(day: number): void {
    this.traffic.setDaylight(day);
    this.street?.setDaylight(day);
    this.shipBuoys?.setDaylight(day);
    this.daylight = day;
    const x = Math.min(1, Math.max(0, (0.55 - day) / 0.4));
    this.buildingUniforms.uNight.value = x * x * (3 - 2 * x);
    this.club?.setNight(x * x * (3 - 2 * x));
    this.royalDart?.setNight(x * x * (3 - 2 * x));
    // The lamps come on a little before the windows (dusk) and stay on until dawn.
    const l = Math.min(1, Math.max(0, (0.7 - day) / 0.35));
    this.lampsOn = l * l * (3 - 2 * l);
    this.lamps?.set(this.lampsOn, this.viewportH);
  }

  // ------------------------------------------------------------- piers etc.

  private buildPiers(f: DartFeatures): void {
    // Decks, floats, fenders, cleats and pile hoops float with the water; piles, jetties and gangways are fixed.
    // Kingswear's passenger pier is drawn as a truss gangway and a pontoon (src/render/royalDart.ts).
    this.pontoons = buildPontoons(f.piers.flatMap((p) => passengerPierAsDrawn(p)), (e, n) => this.groundAt(e, n));
    this.floating.add(this.pontoons.floating);
    this.fixed.add(this.pontoons.fixed);
    // The yacht club's dinghy racks, its RIB and the pontoon's guide piles.
    const club = f.piers.find((p) => p.name === 'Royal Dart Yacht Club pontoon');
    if (club && 'poly' in club) {
      const gear = buildRdycPontoonGear(club.poly, PONTOON.floatDeck);
      this.floating.add(gear.floating);
      this.fixed.add(gear.fixed);
    }
  }

  /** Mooring buoys: one per swinging mooring, two per trot mooring (bow and stern, src/sim/env/trots.ts). */
  private buildMoorings(f: DartFeatures): THREE.InstancedMesh {
    const count = f.moorings.reduce((k, m) => k + (isTrotArea(m.a) ? 2 : 1), 0);
    const buoys = new THREE.InstancedMesh(new THREE.SphereGeometry(0.3, 10, 8), new THREE.MeshStandardMaterial({ color: 0xf0f0f0, roughness: 0.6 }), count);
    buoys.name = 'moorings';
    buoys.frustumCulled = false;
    this.floating.add(buoys);
    return buoys;
  }

  private updateMoorings(u: DartUpdate): void {
    const f = this.features;
    if (!f || !this.boats || !this.buoys) return;
    const m = new THREE.Matrix4();
    let k = 0;
    const cam = u.camera.getWorldPosition(this.cameraAt);
    const reach = 700 * this.detailScale;
    f.moorings.forEach((b, i) => {
      const swingDeg = mooringSwingDeg(b.h);
      const trot = trotHeading(b.a);
      let pose = u.mooredPose?.({ n: b.n, e: b.e, l: b.l, swingDeg, area: b.a });
      if (!pose && trot !== undefined) pose = { n: b.n, e: b.e, heading: trot };
      if (!pose) {
        // No simulation pose: head to the stream, in slack water head to the wind; the buoy is at the bow end
        // of the chain and the boat lies downstream of it.
        const c = u.stream(b.n, b.e);
        const bowTo = Math.hypot(c.n, c.e) > 0.08 ? Math.atan2(-c.e, -c.n) : u.windFromDir + swingDeg * (Math.PI / 180);
        const back = b.l * 0.5 + 2;
        pose = { n: b.n - Math.cos(bowTo) * back, e: b.e - Math.sin(bowTo) * back, heading: bowTo };
      }
      this.boats!.set(i, { n: pose.n, e: pose.e, heading: pose.heading, length: b.l, kind: b.k === 'motor' ? 'motor' : 'yacht', seed: b.h, visible: true });
      // On a trot, her buoys ahead and astern on the row; on a swinging mooring, the one buoy. Only those within
      // 700 m (E, times the detail scale: a 0.6 m buoy is about two pixels there) are drawn, packed at the front.
      for (const p of trot !== undefined ? trotBuoys(b, trot) : [{ n: b.n, e: b.e }]) {
        if ((p.e - cam.x) ** 2 + (-p.n - cam.z) ** 2 > reach * reach) continue;
        m.makeTranslation(p.e, 0.05, -p.n);
        this.buoys!.setMatrixAt(k++, m);
      }
    });
    this.buoys.count = k;
    this.buoys.visible = k > 0;
    this.buoys.instanceMatrix.needsUpdate = true;
  }

  /** Which marina and pontoon berths have a boat in them now (the run's traffic: boats out, visitors in). */
  private updateBerths(taken: Uint8Array): void {
    const off = this.features?.moorings.length ?? 0;
    for (let i = 0; i < this.berths.length && i < taken.length; i++) this.boats?.setVisible(off + i, taken[i] === 1);
  }

  /** Vessels are drawn by the traffic view; the Higher Ferry's guide cables are fixed, just under the surface. */
  private buildFerries(f: DartFeatures): void {
    this.floating.add(this.traffic.group);
    this.traffic.ground = (e, n) => this.groundAt(e, n);
    // The Higher Ferry's two cables, slip to slip, drawn with the ferry (src/render/traffic.ts).
    this.traffic.setCables(
      f.ferries.filter((x) => /Higher Ferry/.test(x.name) && x.route.length >= 2).map((fr) => ({ name: fr.name, a: fr.route[0]! as [number, number], b: fr.route[fr.route.length - 1]! as [number, number] })),
      (e, n) => this.groundAt(e, n),
    );
    this.fixed.add(this.buildSlipways(f));
  }

  /**
   * The vehicle ferries' slipways: a concrete ramp down the last 50 m of each end of the Lower and Higher
   * Ferry routes (OSM), on the ground and into the water, kerbed at the sides. Widths E (Lower 9 m, Higher 12 m).
   */
  private buildSlipways(f: DartFeatures): THREE.Mesh {
    const pos: number[] = [];
    const idx: number[] = [];
    for (const fr of f.ferries.filter((x) => /Lower Ferry|Higher Ferry/.test(x.name))) {
      const w = (/Higher/.test(fr.name) ? 12 : 9) / 2;
      for (const fromStart of [true, false]) {
        const r = fromStart ? fr.route : [...fr.route].reverse();
        const a = r[0]!;
        const b = r[Math.min(r.length - 1, 1)]!;
        const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        const ue = (b[0] - a[0]) / len;
        const un = (b[1] - a[1]) / len;
        const base = pos.length / 3;
        const steps = 10;
        for (let k = 0; k <= steps; k++) {
          // From 6 m behind the route's end (the top of the slip) to 50 m out, towards the water.
          const d = -6 + (56 * k) / steps;
          const e = a[0] + ue * d;
          const n = a[1] + un * d;
          // Never above the ground there (a ramp laid on it) and on down below low water.
          const y = Math.min(this.groundAt(e, n) + 0.15, 3.2 - 0.12 * Math.max(0, d));
          for (const side of [-1, 1]) pos.push(e - un * w * side, y, -(n + ue * w * side));
          if (k > 0) {
            const i0 = base + (k - 1) * 2;
            idx.push(i0, i0 + 2, i0 + 1, i0 + 1, i0 + 2, i0 + 3);
          }
        }
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0x9c988e, roughness: 0.9, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }));
    (mesh.material as THREE.MeshStandardMaterial).userData.puddles = true;
    mesh.name = 'slipways';
    mesh.receiveShadow = true;
    return mesh;
  }

  /**
   * Navigation and club marks: shapes and colours as the documents describe them (red can, green conical,
   * yellow conical; a south cardinal's yellow-over-black pillar with two cones pointing down, as IALA
   * buoyage has it); a plain yellow buoy where the shape is not given. Lights flash only where the harbour
   * guide gives a character (Q = quick, about one flash a second).
   */
  private buildMarks(f: DartFeatures): void {
    const mat = (color: number) => new THREE.MeshStandardMaterial({ color, roughness: 0.6 });
    for (const mk of f.marks) {
      const colour = mk.colour ?? (/starboard/i.test(mk.kind) ? 'green' : 'red');
      const shape = mk.shape ?? (/starboard/i.test(mk.kind) ? 'cone' : 'can');
      const g = new THREE.Group();
      let top: number;
      if (colour === 'south-cardinal') {
        const yellow = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 1.1, 16), mat(0xf2c21b));
        yellow.position.y = 1.25;
        const black = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.65, 1.0, 16), mat(0x1b1d20));
        black.position.y = 0.45;
        const cone = new THREE.ConeGeometry(0.3, 0.45, 12);
        const c1 = new THREE.Mesh(cone, mat(0x1b1d20));
        c1.rotation.x = Math.PI;
        c1.position.y = 2.15;
        const c2 = new THREE.Mesh(cone, mat(0x1b1d20));
        c2.rotation.x = Math.PI;
        c2.position.y = 2.65;
        g.add(yellow, black, c1, c2);
        top = 2.95;
      } else {
        const hex = colour === 'green' ? 0x1f8f3a : colour === 'yellow' ? 0xf2c21b : 0xc0282d;
        const body = shape === 'cone'
          ? new THREE.Mesh(new THREE.ConeGeometry(0.9, 2.2, 16), mat(hex))
          : shape === 'can'
            ? new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.75, 1.8, 16), mat(hex))
            : new THREE.Mesh(new THREE.SphereGeometry(0.8, 16, 12), mat(hex));
        body.position.y = shape === 'unspecified' ? 0.6 : 1.0;
        g.add(body);
        top = shape === 'unspecified' ? 1.55 : 2.35;
      }
      g.position.set(mk.e, 0, -mk.n);
      g.name = 'mark';
      this.floating.add(g);
      if (mk.light) {
        const glow = colour === 'green' ? 0x33ff66 : colour === 'red' ? 0xff3333 : 0xffffff;
        const light = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), new THREE.MeshStandardMaterial({ color: 0x222222, emissive: glow, emissiveIntensity: 0 }));
        light.position.y = top;
        g.add(light);
        const fl = /Fl(?:\((\d+)\))?\s*\w*\s*(\d+)s/.exec(mk.light);
        const quick = /^Q\b/.test(mk.light);
        this.markLights.push({ mesh: light, flashes: fl?.[1] ? Number(fl[1]) : 1, period: quick ? 1 : fl?.[2] ? Number(fl[2]) : 5 });
      }
      // The course letter after the name ("Homestone [H]"), unless the name already ends with it ("RDYC 3").
      const showId = mk.id && !new RegExp(`\\b${mk.id}$`).test(mk.name);
      const lab = makeLabel(`${mk.name}${showId ? ` [${mk.id}]` : ''}${mk.light ? ` (${mk.light})` : ''}`, '#bff5c8');
      lab.position.set(mk.e, 5, -mk.n);
      lab.userData.priority = 0;
      this.labels.add(lab);
    }
  }

  /**
   * The mouth of the Dart (owner, 16–17 Nov 2026): the islets and rocks off it (the Mew Stone, Shag Stone, Shooter
   * Rock, Eastern Black Rock, the Western Blackstone, the Dancing Beggars: src/sim/env/islets.ts) and the Daymark on
   * the hill above Froward Point, with labels for the larger ones.
   */
  private buildMouth(): void {
    // The rocky coast south of the towns: cliffs and ledges along the shore, boulders at their foot.
    const geo = this.input.geo;
    const rocks = coastRocks(geo, (n, e) => geo.bedElevation(n, e), this.features);
    const dr = this.input.manifest.drape;
    this.fixed.add(
      buildCoastRocks(rocks, {
        ground: (e, n) => this.groundAt(e, n),
        topMaterial: this.terrainMaterial,
        uvAt: (e, n) => [(e - dr.e0) / (dr.nx * dr.cell), (n - dr.n0) / (dr.ny * dr.cell)],
      }),
    );
    const onRock = coastRockCover(rocks);
    const open = openCoast();
    this.coastBare = (e, n) => onRock(e, n) || open(e, n);
    const outlines = isletOutlines();
    const islets = buildIslets(outlines);
    this.fixed.add(islets);
    // Where the cormorants stand and the seals haul out (graphics tranche 6): found on the islets and boulders as drawn.
    const rockGroup = new THREE.Group();
    rockGroup.add(islets.clone(), ...(this.fixed.children.filter((c) => c.name === 'coast-rocks').map((c) => c.clone())));
    this.wildSites = wildlifeSites({ islets: outlines, boulders: rocks.boulders, rocks: rockGroup });
    this.surf = surfMask(rocks, outlines);
    const labelled = new Set(['Mew Stone', 'Eastern Black Rock', 'Western Blackstone', 'Shag Stone']);
    const done = new Set<string>();
    for (const o of outlines) {
      if (!labelled.has(o.name) || done.has(o.name)) continue;
      done.add(o.name);
      const ce = o.ring.reduce((a, p) => a + p[0], 0) / o.ring.length;
      const cn = o.ring.reduce((a, p) => a + p[1], 0) / o.ring.length;
      const lab = makeLabel(o.name, '#ffffff');
      lab.position.set(ce, o.height + 8, -cn);
      lab.userData.fixedToLand = true;
      lab.userData.priority = 1;
      this.labels.add(lab);
    }
    const d = DART_PROJECTION.toLocal(DAYMARK.lat, DAYMARK.lon);
    const g = this.groundAt(d.e, d.n);
    this.fixed.add(buildDaymark(d.e, d.n, g));
    // The Kingswear light on its rock at the water's edge inside the entrance.
    this.kingswearLight = new KingswearLightView();
    this.fixed.add(this.kingswearLight.group);
    const kl = kingswearLightLocal();
    const klab = makeLabel('Kingswear light (Iso WRG 3s)', '#bff5c8');
    klab.position.set(kl.e, kingswearRockTop() + 9, -kl.n);
    klab.userData.fixedToLand = true;
    klab.userData.priority = 0;
    this.labels.add(klab);
    // Bayard's Cove light on the Dartmouth shore (its place and sectors estimated: src/sim/env/shoreLights.ts).
    const bc = lightLocal(BAYARDS_COVE_LIGHT);
    this.bayardsLight = new BayardsLightView(this.groundAt(bc.e, bc.n));
    this.fixed.add(this.bayardsLight.group);
    const blab = makeLabel("Bayard's Cove light (Fl WRG 2s)", '#bff5c8');
    blab.position.set(bc.e, this.groundAt(bc.e, bc.n) + 9, -bc.n);
    blab.userData.fixedToLand = true;
    blab.userData.priority = 0;
    this.labels.add(blab);
    const lab = makeLabel('The Daymark', '#ffffff');
    lab.position.set(d.e, g + DAYMARK.height + 8, -d.n);
    lab.userData.fixedToLand = true;
    lab.userData.priority = 1;
    this.labels.add(lab);
  }

  /** MS1–MS5 and Mosaique on MS1–MS2, with their labels (positions: src/sim/env/shipBuoys.ts, estimates). */
  private buildShipBuoys(): void {
    this.shipBuoys = new ShipBuoysView();
    this.floating.add(this.shipBuoys.group);
    for (const b of SHIP_BUOYS) {
      const lab = makeLabel(`${b.id} ship buoy`, '#ffe9a8');
      lab.position.set(b.e, 4, -b.n);
      lab.userData.priority = 1;
      this.labels.add(lab);
    }
    const berth = mooredBerth();
    const lab = makeLabel(`${MOSAIQUE.name} (superyacht)`, '#ffffff');
    lab.position.set(berth.e, 23, -berth.n);
    lab.userData.priority = 1;
    this.labels.add(lab);
  }

  private buildLabels(f: DartFeatures): void {
    for (const l of f.landmarks) {
      const s = makeLabel(l.name, '#ffffff');
      const h = this.input.geo.bedElevation(l.n, l.e);
      s.position.set(l.e, h + 25, -l.n);
      s.userData.fixedToLand = true;
      s.userData.priority = 1;
      this.labels.add(s);
    }
  }

  // ------------------------------------------------------------------ update

  update(u: DartUpdate): void {
    this.fixed.position.y = -u.waterLevel;
    const h = u.tideHistory;
    const ago = (k: number) => h?.[k] ?? u.waterLevel;
    this.foreshore.uTideNow.value = u.waterLevel;
    this.foreshore.uRunUp.value = u.runUp ?? 0;
    this.foreshore.uTideAgo1.value.set(ago(0), ago(1), ago(2));
    this.foreshore.uTideAgo2.value.set(ago(3), ago(4), ago(5));
    this.pontoons?.update(u.waterLevel);
    this.boatfloat?.update(u.waterLevel);
    // Flags and vanes ashore and moored: the true wind where each one is.
    const wind = { fromDir: u.windFromDir, speed: u.windSpeed ?? 5 };
    for (const en of this.ensigns) en.update(u.epochMs, trueWindAt(u.windAt, en.at.n, en.at.e, wind), u.time);
    for (const b of this.burgees) b.update(u.epochMs, trueWindAt(u.windAt, b.at.n, b.at.e, wind), u.time);
    if (this.shipBuoys) {
      const at = this.shipBuoys.flagsAt;
      this.shipBuoys.update(u.epochMs, trueWindAt(u.windAt, at.n, at.e, wind), u.time, u.camera);
    }
    this.kingswearLight?.update(u.camera, u.epochMs / 1000, this.daylight < 0.35, this.lightLetters);
    this.bayardsLight?.update(u.camera, u.epochMs / 1000, this.daylight < 0.35, this.lightLetters);
    for (const l of this.labels.children) l.position.y = (l.userData.baseY ??= l.position.y) - (l.userData.fixedToLand ? u.waterLevel : 0);
    if (u.time - this.lastMooringUpdate > 2 || u.time < this.lastMooringUpdate) {
      this.lastMooringUpdate = u.time;
      this.updateMoorings(u);
      if (u.traffic && u.traffic.berths.length === this.berths.length) this.updateBerths(u.traffic.berthsTaken(u.epochMs));
    }
    this.boats?.setWind(u.windFromDir);
    this.boats?.update(u.camera);
    // The nearest moored and berthed boats ride the drawn sea and the vessels' wakes (graphics tranche 6).
    this.boats?.rock(u.time, (s, out) => this.mooredRide(s, u, out));
    this.yardBoats?.setWind(u.windFromDir);
    this.yardBoats?.update(u.camera);
    this.wildlife?.update(u.time, u.waterLevel);
    this.boats?.updateVanes(u.windAt, u.windSpeed ?? 5, u.time);
    // Steam trains: smoke drifts downwind (about 3 m/s, E).
    this.railway?.update(u.epochMs, u.time, { e: -Math.sin(u.windFromDir) * 3, n: -Math.cos(u.windFromDir) * 3 });
    if (this.features) {
      const states = u.traffic ? u.traffic.states(u.epochMs) : ferryStates(this.features.ferries, u.epochMs);
      this.traffic.update(states, u.time, u.camera, u.showLabels, u.windSpeed !== undefined ? { fromDir: u.windFromDir, speed: u.windSpeed, at: u.windAt } : undefined, u.waterLevel);
    }
    // Lights: flash groups within the period (e.g. Fl G 5s: one 0.5 s flash every 5 s).
    for (const ml of this.markLights) {
      const ph = (u.epochMs / 1000) % ml.period;
      const on = ml.period <= 1 ? ph < 0.4 : ph < ml.flashes * 1.0 && ph % 1.0 < 0.5;
      (ml.mesh.material as THREE.MeshStandardMaterial).emissiveIntensity = on ? 3 : 0;
    }
    const cam = u.camera.position;
    // With the labels off, one place a hover or a tap pointed at is labelled for a few seconds (review #20).
    const reveal = !u.showLabels && this.revealed && performance.now() < this.revealUntil ? this.revealed : undefined;
    this.labels.visible = u.showLabels || !!reveal;
    for (const l of this.labels.children) l.visible = u.showLabels ? l.position.distanceTo(cam) < LABEL_RANGE_M : l === reveal;

    this.woodland?.update(u.camera);
    this.terrainStream.update(u.camera.getWorldPosition(this.cameraAt));
    this.detail.update(u.camera.getWorldPosition(this.cameraAt), this.detailScale);
    // 3,000 sight lines a frame (about 2.4 ms in Node here, E), half that on the lowest detail (phones): a sweep
    // over 5 or 9 frames each time the camera has moved 30 m.
    this.occlusion.update(this.cameraAt, u.waterLevel, this.input.detail === 'low' ? 1500 : 3000);
    // The windows' hour: fewer lit late at night, the shops shut (nightHours; a minute's resolution is plenty).
    if (!(Math.abs(u.epochMs - this.hoursAt) < 60000)) {
      const nh = nightHours(u.epochMs);
      this.buildingUniforms.uLateNight.value = nh.late;
      this.buildingUniforms.uShopsShut.value = nh.shut;
      this.hoursAt = u.epochMs;
    }
    // The trees' wind (from the wind field at the camera), clock and day of the year (trees.ts).
    FOLIAGE.uFoliageTime.value = u.time;
    FOLIAGE.uFoliageDay.value = dayOfYear(u.epochMs);
    const fw = trueWindAt(u.windAt, -cam.z, cam.x, wind);
    // The way the wind blows to, in three.js x, z (fromDir is the compass direction it comes from).
    FOLIAGE.uFoliageWind.value.set(-Math.sin(fw.fromDir) * fw.speed, Math.cos(fw.fromDir) * fw.speed);
    this.street?.update(u.time, u.camera, this.detailScale);
    if (u.showLabels) this.declutter(u.camera);
  }

  private revealed?: THREE.Object3D;
  private revealUntil = 0;

  /**
   * A hover or a tap at (px, py) on a view `width`×`height` px (review #20): the nearest place label within REVEAL_PX
   * of the point, in range, is shown for REVEAL_MS while the labels are off. Its text, or undefined if none is near.
   */
  revealNear(px: number, py: number, camera: THREE.Camera, width: number, height: number): string | undefined {
    const p = new THREE.Vector3();
    let best: THREE.Object3D | undefined;
    let bestD = REVEAL_PX;
    for (const l of this.labels.children) {
      if (l.position.distanceTo(camera.position) > LABEL_RANGE_M) continue;
      p.copy(l.position).project(camera);
      if (p.z > 1 || p.z < -1) continue;
      const d = Math.hypot(((p.x + 1) / 2) * width - px, ((1 - p.y) / 2) * height - py);
      if (d < bestD) {
        bestD = d;
        best = l;
      }
    }
    if (!best) return undefined;
    this.revealed = best;
    this.revealUntil = performance.now() + REVEAL_MS;
    return (best.userData.text as string | undefined) ?? best.name;
  }

  /**
   * Hide labels that would overlap one already shown on screen: navigation marks first, then landmarks, then
   * ferries; nearer before farther. Sprites are drawn at a fixed screen size (sizeAttenuation off), so their
   * extent in normalised device coordinates is ½·scale·P (P = the projection's x or y scale).
   */
  private declutter(camera: THREE.Camera): void {
    const shown: { x0: number; x1: number; y0: number; y1: number }[] = [];
    const cand: { s: THREE.Object3D; pri: number; d: number; p: THREE.Vector3 }[] = [];
    const sprites = [...this.labels.children, ...this.traffic.labels()];
    for (const s of sprites) {
      if (!s.visible) continue;
      const p = s.getWorldPosition(new THREE.Vector3());
      cand.push({ s, pri: (s.userData.priority as number | undefined) ?? 1, d: p.distanceToSquared(camera.position), p });
    }
    cand.sort((a, b) => a.pri - b.pri || a.d - b.d);
    const P = camera.projectionMatrix.elements;
    for (const c of cand) {
      const ndc = c.p.project(camera);
      if (ndc.z > 1 || ndc.z < -1) continue; // behind the camera or beyond the far plane: not drawn anyway
      const hw = 0.5 * c.s.scale.x * P[0]! + 0.004;
      const hh = 0.5 * c.s.scale.y * P[5]! + 0.004;
      const r = { x0: ndc.x - hw, x1: ndc.x + hw, y0: ndc.y - hh, y1: ndc.y + hh };
      if (shown.some((o) => r.x0 < o.x1 && r.x1 > o.x0 && r.y0 < o.y1 && r.y1 > o.y0)) c.s.visible = false;
      else shown.push(r);
    }
  }
}

/** Width of one window bay along a wall, and storey height (m): typical of the terraces (E). */
const WINDOW_BAY_M = 3.0;
const STOREY_M = 2.8;

/**
 * The ridge of a hipped roof over a footprint: along the footprint's long axis (principal axis of its
 * corners), through its centre, shortened at each end by half the width so the hips slope like the sides.
 */
function hipRidge(pts: [number, number][]): { halfWidth: number; at: (p: [number, number]) => [number, number] } | undefined {
  const n = pts.length;
  const cx = pts.reduce((a, p) => a + p[0], 0) / n;
  const cy = pts.reduce((a, p) => a + p[1], 0) / n;
  let sxx = 0;
  let syy = 0;
  let sxy = 0;
  for (const [x, y] of pts) {
    sxx += (x - cx) ** 2;
    syy += (y - cy) ** 2;
    sxy += (x - cx) * (y - cy);
  }
  const ang = 0.5 * Math.atan2(2 * sxy, sxx - syy);
  const ax = Math.cos(ang);
  const ay = Math.sin(ang);
  let lo = Infinity;
  let hi = -Infinity;
  let wlo = Infinity;
  let whi = -Infinity;
  for (const [x, y] of pts) {
    const u = (x - cx) * ax + (y - cy) * ay;
    const v = -(x - cx) * ay + (y - cy) * ax;
    lo = Math.min(lo, u);
    hi = Math.max(hi, u);
    wlo = Math.min(wlo, v);
    whi = Math.max(whi, v);
  }
  const halfWidth = (whi - wlo) / 2;
  if (!(halfWidth > 0.5)) return undefined;
  const mu = (lo + hi) / 2;
  const mv = (wlo + whi) / 2;
  const halfRidge = Math.max(0, (hi - lo) / 2 - halfWidth);
  const ox = cx + mu * ax - mv * ay;
  const oy = cy + mu * ay + mv * ax;
  return {
    halfWidth,
    at: ([x, y]) => {
      const u = Math.min(halfRidge, Math.max(-halfRidge, (x - ox) * ax + (y - oy) * ay));
      return [ox + u * ax, oy + u * ay];
    },
  };
}

/** The buildings' night: how dark it is, how late (most houses dark in the small hours) and whether the shops have shut. */
interface BuildingUniforms {
  uNight: { value: number };
  uLateNight: { value: number };
  uShopsShut: { value: number };
}

/**
 * The hour's effect on the lit windows (local time in Dartmouth): `late` 0 in the evening … 1 from 01:30 until early
 * risers from 05:30, `shut` 0 while shops are open … 1 from 22:30 to 07:00 (E).
 */
export function nightHours(epochMs: number): { late: number; shut: number } {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).formatToParts(new Date(epochMs));
  const h = Number(parts.find((p) => p.type === 'hour')?.value ?? 0) + Number(parts.find((p) => p.type === 'minute')?.value ?? 0) / 60;
  const ss = (a: number, b: number, x: number) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  // Hours after noon, so the night runs on without a break at midnight.
  const x = (h + 12) % 24;
  return { late: ss(10.5, 13.5, x) * (1 - ss(17.5, 19, x)), shut: ss(9, 10.5, x) * (1 - ss(18.5, 19, x)) };
}

/**
 * Walls and roofs with vertex colours, plus windows drawn per fragment from each wall's (u along the wall,
 * height above the base) coordinates: a grid of bays and storeys, dark glass by day, some lit warm at night.
 */
function buildingMaterial(uniforms: BuildingUniforms): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, envMapIntensity: 0.4 });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uNight = uniforms.uNight;
    shader.uniforms.uLateNight = uniforms.uLateNight;
    shader.uniforms.uShopsShut = uniforms.uShopsShut;
    shader.uniforms.uFoliageTime = FOLIAGE.uFoliageTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aWall;\nattribute float aGround;\nvarying vec4 vWall;\nvarying float vGround;\nvarying vec3 vBWorld;\nvarying vec3 vBNormal;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWall = aWall;\nvGround = aGround;\nvBWorld = transformed;\nvBNormal = objectNormal;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uNight;
        uniform float uLateNight;   // 0 in the evening … 1 in the small hours: most houses dark
        uniform float uShopsShut;   // 0 while the shops are open … 1 once they have shut
        uniform float uFoliageTime; // the clock (s), for a television's flicker
        vec3 winTint = vec3(1.0, 0.72, 0.38);
        varying vec4 vWall;
        varying float vGround;
        varying vec3 vBWorld;
        varying vec3 vBNormal;
        float bHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        // 1 inside [a, b], 0 outside, its edges smoothed over the pixel's footprint w (in the same units as x).
        float aaBox(float x, float a, float b, float w) { return clamp(min(x - a, b - x) / w + 0.5, 0.0, 1.0); }
        float bNoise(vec2 p) {
          vec2 i = floor(p); vec2 f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(mix(bHash(i), bHash(i + vec2(1.0, 0.0)), u.x), mix(bHash(i + vec2(0.0, 1.0)), bHash(i + vec2(1.0, 1.0)), u.x), u.y);
        }
        ${BUMP_GLSL}`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        if (vWall.w <= 0.0 && vWall.z <= 0.0 && vBNormal.y > 0.25) {
          // Slates: each course's lower edge stands proud of the next; joints staggered course to course.
          ${bumpBlock('fract(vBWorld.y * 4.2) * 0.7 + 0.25 * step(0.9, fract(dot(vBWorld.xz, vec2(0.7071)) * 3.3 + floor(vBWorld.y * 4.2) * 0.5)) + 0.15 * bNoise(vBWorld.xz * 9.0)', 1.0, 25, 220)}
        } else if (vWall.z > 0.0) {
          // Rough render (or stone) on the walls.
          ${bumpBlock('bNoise(vWall.xy * 7.0) * 0.6 + bNoise(vWall.xy * 23.0) * 0.4', 0.6, 15, 160)}
        }`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float winLit = 0.0;
        if (vWall.w > 0.5) {
          // Window style (src/render/landmarks.ts WIN): 1 sash, 2 tall (churches), 3 slits (castles),
          // 4 brick with stone bands (BRNC), 5 glazed (modern), 6 shopfront on the ground floor, 7 sash windows on a
          // front hung with slate above the ground floor, 8 sash windows in navy surrounds over wide windows under a
          // navy fascia (the Royal Castle Hotel), 9 and 10 half-timbered fronts over shops: dark timbers on white, or
          // white timbers on a coloured front.
          float wstyle = floor(vWall.w);
          bool slateFront = wstyle > 6.5 && wstyle < 7.5;
          bool navy = wstyle > 7.5 && wstyle < 8.5;
          bool timbered = wstyle > 8.5;
          vec3 timberCol = wstyle > 9.5 ? vec3(0.93, 0.92, 0.9) : vec3(0.07, 0.07, 0.08);
          bool shopStyle = (wstyle > 5.5 && wstyle < 6.5) || navy || timbered;
          if (slateFront || navy || timbered) wstyle = 1.0;
          float cu = vWall.x / ${WINDOW_BAY_M.toFixed(1)};
          float cv = vWall.y / ${STOREY_M.toFixed(1)};
          float bay = floor(cu);
          float storey = floor(cv);
          float fu = fract(cu);
          float fv = fract(cv);
          // The pattern's size on screen (one pixel's footprint, in bays and storeys): edges are smoothed over it, and
          // where a window is only a few pixels across the pattern gives way to its average colour, so the windows of a
          // distant town do not shimmer as the view moves (owner, 11 Nov 2026).
          float wu = max(fwidth(cu), 1e-4);
          float wv = max(fwidth(cv), 1e-4);
          float far = smoothstep(0.1, 0.3, max(wu, wv));
          float seed = fract(vWall.w) * 61.0;
          // Tall sash windows with thick white frames (the photographs): about 1.1 m wide and 1.9 m tall.
          vec4 r = vec4(0.32, 0.68, 0.17, 0.85);
          float fw = 0.045;
          if (wstyle > 1.5 && wstyle < 2.5) { r = vec4(0.4, 0.6, 0.12, 0.92); fw = 0.025; }
          else if (wstyle > 2.5 && wstyle < 3.5) { r = vec4(0.47, 0.53, 0.35, 0.72); fw = 0.0; }
          else if (wstyle > 3.5 && wstyle < 4.5) { r = vec4(0.3, 0.7, 0.3, 0.8); fw = 0.03; }
          else if (wstyle > 4.5 && wstyle < 5.5) { r = vec4(0.06, 0.94, 0.12, 0.92); fw = 0.015; }
          bool shopFloor = shopStyle && storey < 0.5;
          if (shopFloor) { r = vec4(0.08, 0.92, 0.08, 0.66); fw = 0.02; }
          // Whole windows only, starting at least 0.4 m above the ground along the wall (hillside walls).
          float sill = (storey + 0.3) * ${STOREY_M.toFixed(1)};
          float lowest = shopFloor ? 0.2 : 0.7;
          float ok = step(lowest, vWall.y) * step(vWall.y, vWall.z - 0.5) * step(vGround + (shopFloor ? 0.0 : 0.4), sill);
          float outerA = (r.y - r.x) * (r.w - r.z);
          float innerA = fw > 0.0 ? max(r.y - r.x - 2.0 * fw, 0.0) * max(r.w - r.z - 2.8 * fw, 0.0) : outerA;
          float outerP = aaBox(fu, r.x, r.y, wu) * aaBox(fv, r.z, r.w, wv);
          float innerP = fw > 0.0 ? aaBox(fu, r.x + fw, r.y - fw, wu) * aaBox(fv, r.z + fw * 1.4, r.w - fw * 1.4, wv) : outerP;
          float inWin = mix(outerP, outerA, far) * ok;
          float glass = mix(innerP, innerA, far) * ok;
          // Sashes: a glazing bar up the middle and the meeting rail across (the bars thin to their share far off).
          if (wstyle < 1.5) {
            float mu = (r.x + r.y) * 0.5;
            float mv = r.z + (r.w - r.z) * 0.52;
            float bars = max(aaBox(fu, mu - 0.009, mu + 0.009, wu), aaBox(fv, mv - 0.013, mv + 0.013, wv));
            glass *= 1.0 - mix(bars, 0.1, far);
          }
          float frame = max(inWin - glass, 0.0);
          // A door on some ground-floor bays where the ground is level (painted: blue, green, red, black).
          float doorHash = fract(sin(dot(vec2(bay + seed * 3.1, seed), vec2(41.3, 289.1))) * 43758.5453);
          float door = (wstyle < 1.5 || wstyle > 3.5 && wstyle < 4.5) ? step(doorHash, 0.16) * step(storey, 0.5) * step(abs(vGround), 0.35) * mix(aaBox(fu, 0.36, 0.64, wu) * aaBox(fv, -1.0, 0.72, wv), 0.2, far) * step(vWall.y, vWall.z - 0.5) : 0.0;
          inWin *= 1.0 - door;
          glass *= 1.0 - door;
          frame *= 1.0 - door;
          vec3 stoneCol = vec3(0.62, 0.6, 0.55);
          vec3 frameCol = wstyle > 3.5 && wstyle < 4.5 ? stoneCol : (wstyle > 4.5 && wstyle < 5.5 ? vec3(0.18, 0.19, 0.2) : vec3(0.92, 0.92, 0.9));
          // A front hung with slate above the ground floor: grey slates in narrow courses.
          if (slateFront && vWall.y > ${STOREY_M.toFixed(1)} - 0.1) {
            float course = fract(vWall.y / 0.2);
            float line = mix(smoothstep(0.0, 0.12 + fwidth(vWall.y / 0.2), course), 0.8, smoothstep(0.15, 0.5, fwidth(vWall.y / 0.2)));
            diffuseColor.rgb = vec3(0.1, 0.11, 0.12) * (0.78 + 0.22 * line) * (0.9 + 0.2 * bHash(vec2(floor(vWall.x / 0.3), floor(vWall.y / 0.2))));
          }
          // Half-timbering above the ground floor: posts about every 0.9 m, a rail at each floor and under the sills,
          // and braces crossing every third panel; at a distance, the timbers' share of the colour.
          if (timbered && vWall.y > ${STOREY_M.toFixed(1)} - 0.1) {
            float su = vWall.x / 0.9;
            float tu = fract(su);
            float swu = max(fwidth(su), 1e-4);
            float post = 1.0 - aaBox(tu, 0.08, 0.92, swu);
            float rails = (1.0 - aaBox(fv, 0.04, 0.96, wv)) + aaBox(fv, 0.12, 0.16, wv);
            float panel = floor(su);
            float sv = fract(cv);
            float d = mod(panel, 3.0) < 0.5 ? abs(tu - sv) : (mod(panel, 3.0) < 1.5 ? abs(tu - (1.0 - sv)) : 1.0);
            float brace = 1.0 - smoothstep(0.05, 0.05 + 2.0 * swu, d * 0.9);
            float timber = clamp(post + rails + brace, 0.0, 1.0);
            diffuseColor.rgb = mix(diffuseColor.rgb, timberCol, mix(timber, 0.32, max(far, smoothstep(0.08, 0.2, swu))));
          }
          // BRNC: stone string courses at each floor and a stone band at the eaves.
          if (wstyle > 3.5 && wstyle < 4.5) {
            float band = (1.0 - step(0.07, fv)) + step(vWall.z - 0.6, vWall.y);
            diffuseColor.rgb = mix(diffuseColor.rgb, stoneCol, clamp(band, 0.0, 1.0) * step(0.5, vWall.y));
          }
          // Shopfront: a painted fascia board over the window, in one of a few colours.
          if (shopFloor) {
            float fascia = aaBox(fv, 0.72, 0.9, wv);
            vec3 board = mix(vec3(0.12, 0.2, 0.32), vec3(0.45, 0.12, 0.12), step(0.5, fract(seed * 7.3)));
            board = mix(board, vec3(0.16, 0.28, 0.2), step(0.75, fract(seed * 3.7)));
            if (navy) board = vec3(0.05, 0.08, 0.2);
            diffuseColor.rgb = mix(diffuseColor.rgb, board, fascia);
          }
          // Under the eaves the wall is in the roof's shade; along the top a board (fascia, and bargeboards up a
          // gable's slope), white on most painted houses and dark on the rest (E).
          float underEaves = vWall.z - vWall.y;
          if (wstyle < 1.5 || wstyle > 4.5) {
            diffuseColor.rgb *= 1.0 - 0.18 * (1.0 - smoothstep(0.25, 0.9, underEaves));
            float boardW = max(fwidth(vWall.y), 1e-3);
            float board = smoothstep(0.24 + boardW, 0.24 - boardW, underEaves);
            diffuseColor.rgb = mix(diffuseColor.rgb, fract(seed * 5.1) < 0.65 ? vec3(0.86, 0.86, 0.84) : vec3(0.1, 0.1, 0.11), board);
          }
          vec3 doorCol = mix(vec3(0.09, 0.16, 0.3), vec3(0.32, 0.07, 0.07), step(0.5, fract(doorHash * 13.0)));
          doorCol = mix(doorCol, vec3(0.08, 0.2, 0.12), step(0.7, fract(doorHash * 29.0)));
          // The glass: dark rooms behind it and the sky in it, more of the sky at a glancing view (Fresnel) and in
          // the upper panes; set back in the wall, so the reveal shades its top (E: about 15 cm).
          vec3 viewDir = normalize(cameraPosition - vBWorld);
          float cosv = abs(dot(viewDir, normalize(vBNormal)));
          float fres = 0.04 + 0.96 * pow(1.0 - cosv, 5.0);
          vec3 skyIn = mix(vec3(0.3, 0.37, 0.45), vec3(0.55, 0.63, 0.72), clamp((fv - r.z) / max(r.w - r.z, 0.01), 0.0, 1.0));
          vec3 glassCol = mix(vec3(0.03, 0.035, 0.042), skyIn * 0.85, 0.1 + 0.6 * fres);
          glassCol *= 1.0 - 0.35 * aaBox(fv, r.w - fw * 1.4 - 0.05, r.w - fw * 1.4, wv) * (1.0 - far);
          diffuseColor.rgb = mix(diffuseColor.rgb, doorCol, door);
          // Navy-painted surrounds about the upper windows (a band about 15 cm wide, E).
          if (navy && !shopFloor) {
            float sur = aaBox(fu, r.x - 0.05, r.y + 0.05, wu) * aaBox(fv, r.z - 0.055, r.w + 0.055, wv);
            float surA = (r.y - r.x + 0.1) * (r.w - r.z + 0.11);
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.05, 0.08, 0.2), max(mix(sur, surA, far) * ok - inWin, 0.0));
          }
          diffuseColor.rgb = mix(diffuseColor.rgb, frameCol, frame);
          diffuseColor.rgb = mix(diffuseColor.rgb, glassCol, glass);
          // Lit windows, building by building: each has its own share of rooms in use (a holiday let all but dark, a
          // busy house), fewer late at night; shops lit until they shut. Each room's light its own: tungsten, LED,
          // drawn curtains or a television (E, by eye).
          float bSeed = fract(seed * 0.917 + 0.13);
          float occ = mix(0.1, 0.8, bSeed) * (1.0 - uLateNight * mix(0.55, 0.95, fract(bSeed * 7.1)));
          float wHash = fract(sin(dot(vec2(bay + seed, storey + seed * 1.7), vec2(12.9898, 78.233))) * 43758.5453);
          winLit = glass * step(1.0 - (shopFloor ? 0.8 * (1.0 - uShopsShut) + 0.1 * uShopsShut : occ), wHash);
          float kind = fract(wHash * 17.3 + bSeed * 3.1);
          winTint = kind < 0.55 ? vec3(1.0, 0.72, 0.38) : kind < 0.75 ? vec3(0.95, 0.9, 0.8) : kind < 0.93 ? vec3(0.75, 0.36, 0.16) * 0.7
            : vec3(0.42, 0.52, 0.9) * (0.55 + 0.15 * sin(uFoliageTime * 2.3 + wHash * 40.0));
        }`,
      )
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += winTint * 1.6 * winLit * uNight;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        if (vWall.w <= 0.0 && vWall.z <= 0.0 && vBNormal.y > 0.25) {
          // Roofs: courses of slates or tiles (lines across the slope) and a little weathering.
          float course = fract(vBWorld.y * 4.2);
          diffuseColor.rgb *= 0.86 + 0.14 * smoothstep(0.0, 0.12, course) + 0.06 * (bHash(floor(vBWorld.xz * 2.5)) - 0.5);
        } else if (vWall.z > 0.0) {
          // Walls: the render's texture, darker towards the foot (splash and shade).
          diffuseColor.rgb *= 0.94 + 0.08 * bHash(floor(vBWorld.xz * 6.0 + vBWorld.y * 3.0));
          diffuseColor.rgb *= 0.72 + 0.28 * smoothstep(max(vGround, 0.0) - 0.1, max(vGround, 0.0) + 1.6, vWall.y);
        }`,
      );
  };
  return mat;
}

/** The drape image's RGBA pixels (rows north to south), or undefined outside a browser. */
function drapePixels(img: TexImageSource): Uint8ClampedArray | undefined {
  if (typeof document === 'undefined') return undefined;
  const w = (img as HTMLImageElement).naturalWidth || (img as ImageBitmap).width;
  const h = (img as HTMLImageElement).naturalHeight || (img as ImageBitmap).height;
  if (!w || !h) return undefined;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true });
  if (!g) return undefined;
  g.drawImage(img as CanvasImageSource, 0, 0);
  return g.getImageData(0, 0, w, h).data;
}

/**
 * Detail the 10 m satellite colours cannot show: a fine variation of the ground (two octaves of noise), bare
 * rock where the slope is steep (the cliffs at the entrance), and mud and shingle below high water, which the
 * picture taken at an unknown tide shows as water or weed. Illustrative (E).
 */
export function terrainDetail(m: THREE.MeshStandardMaterial, mask?: WaterMask, foreshore?: Record<'uTideNow' | 'uRunUp' | 'uTideAgo1' | 'uTideAgo2' | 'uSeawardT', THREE.IUniform>): void {
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uMask = { value: mask?.texture ?? null };
    shader.uniforms.uMaskBox = { value: mask?.box ?? new THREE.Vector4(0, 0, 0, 0) };
    shader.uniforms.uTideNow = foreshore?.uTideNow ?? { value: -99 };
    shader.uniforms.uRunUp = foreshore?.uRunUp ?? { value: 0 };
    shader.uniforms.uTideAgo1 = foreshore?.uTideAgo1 ?? { value: new THREE.Vector3(-99, -99, -99) };
    shader.uniforms.uTideAgo2 = foreshore?.uTideAgo2 ?? { value: new THREE.Vector3(-99, -99, -99) };
    shader.uniforms.uSeawardT = foreshore?.uSeawardT ?? { value: new THREE.Vector2(0, 0) };
    shader.uniforms.uFoliageDay = FOLIAGE.uFoliageDay;
    shader.uniforms.uFoliageWind = FOLIAGE.uFoliageWind;
    shader.uniforms.uFoliageTime = FOLIAGE.uFoliageTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGround;\nvarying float vUpright;')
      // The ground's place (e, n from the world: the chunks sit at their own centres, terrainStream.ts centreLod) and
      // its height (m ODN, the geometry's own: the land is lowered by the water level as a whole).
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGround = vec3((modelMatrix * vec4(transformed, 1.0)).x, transformed.y, (modelMatrix * vec4(transformed, 1.0)).z);\nvUpright = objectNormal.y;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vGround;
        varying float vUpright;
        uniform sampler2D uMask;
        uniform vec4 uMaskBox;
        uniform float uTideNow;     // the tide now (m ODN)
        uniform float uRunUp;       // the waves' run-up above it (m)
        uniform vec3 uTideAgo1;     // 1, 2, 3 hours ago
        uniform vec3 uTideAgo2;     // 4, 5, 6 hours ago
        uniform vec2 uSeawardT;     // northings where the foreshore turns from mud to sand and shingle
        uniform float uFoliageDay;  // the day of the year, the wind (three.js x, z, m/s) and the clock (trees.ts)
        uniform vec2 uFoliageWind;
        uniform float uFoliageTime;
        // Hours since the tide last stood at height y (0 under water now; 99 if not in the last six hours), between
        // the hourly levels.
        float tStep(float y, float a, float b, float k) { return (b >= y && a < y) ? k + (y - a) / max(b - a, 1e-4) : 99.0; }
        float hoursDry(float y) {
          if (y <= uTideNow) return 0.0;
          // Back through the hours: the first in which the tide was at or above y.
          float h = tStep(y, uTideNow, uTideAgo1.x, 0.0);
          if (h >= 99.0) h = tStep(y, uTideAgo1.x, uTideAgo1.y, 1.0);
          if (h >= 99.0) h = tStep(y, uTideAgo1.y, uTideAgo1.z, 2.0);
          if (h >= 99.0) h = tStep(y, uTideAgo1.z, uTideAgo2.x, 3.0);
          if (h >= 99.0) h = tStep(y, uTideAgo2.x, uTideAgo2.y, 4.0);
          if (h >= 99.0) h = tStep(y, uTideAgo2.y, uTideAgo2.z, 5.0);
          return h;
        }
        float tHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float tNoise(vec2 p) {
          vec2 i = floor(p); vec2 f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(mix(tHash(i), tHash(i + vec2(1.0, 0.0)), u.x), mix(tHash(i + vec2(0.0, 1.0)), tHash(i + vec2(1.0, 1.0)), u.x), u.y);
        }
        ${BUMP_GLSL}`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        // Grass tussocks and bare rock where it is steep.
        ${bumpBlock('tNoise(vGround.xz * 1.6) * 0.55 + tNoise(vGround.xz * 5.5) * 0.3 + smoothstep(0.8, 0.58, vUpright) * tNoise(vGround.xz * 0.7 + vGround.y) * 1.5', 1.2, 30, 260)}`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, mix(0.3, 0.42, coarseT), tWet);
        roughnessFactor = mix(roughnessFactor, 0.05, tPool);`,
      )
      .replace(
        '#include <lights_fragment_maps>',
        `#include <lights_fragment_maps>
        #if defined( RE_IndirectSpecular )
        // The ground's sky reflection is kept faint (envMapIntensity 0.25); a film of water shows more of it, and a
        // pool about all of it, like the river (E, by eye against the water beside it).
        radiance *= mix(1.0 + 2.5 * tWet, 16.0, tPool);
        #endif`,
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        float tn = tNoise(vGround.xz * 0.21) * 0.55 + tNoise(vGround.xz * 0.9) * 0.3 + tNoise(vGround.xz * 3.1) * 0.15;
        // Every colour added here is on the picture's own scale (the material colour \`diffuse\` times a linear
        // albedo), so it sits with the satellite colours around it. Albedos are the owner's photographs' (photo
        // round): slate rock, weed and mud at the shore, the woods' floor.
        vec3 px = diffuseColor.rgb / max(diffuse, vec3(1e-3));
        float pl = dot(px, vec3(0.2126, 0.7152, 0.0722));
        float psat = max(px.r, max(px.g, px.b)) - min(px.r, min(px.g, px.b));
        float d2w = -1000.0;
        if (uMaskBox.z > 0.0) {
          vec2 muv = (vec2(vGround.x, -vGround.z) - uMaskBox.xy) / uMaskBox.zw;
          d2w = (texture2D(uMask, muv).r * 255.0 - 128.0) * 0.5;
        }
        float tidal = smoothstep(-24.0, -6.0, d2w);
        float steep = smoothstep(0.93, 0.78, vUpright);
        // Pale pixels on a slope are not ground: a 10 m pixel of surf, sunlit rock, a white boat or a roof
        // stretched down a bank. The photographs show woods and gardens there (rock only at the water).
        float pale = smoothstep(0.17, 0.3, pl) * (1.0 - smoothstep(0.05, 0.12, psat)) * steep;
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuse * vec3(0.04, 0.062, 0.022) * (0.75 + 0.5 * tn), pale);
        // Summer green: the picture (July 2025, a dry month) shows many fields parched; the photographs show
        // most of them green. Yellow-brown on gentle ground is moved part way towards green (a grade, E).
        float brown = smoothstep(0.0, 0.05, px.r - px.g) * smoothstep(0.03, 0.12, px.r - px.b) * (1.0 - steep);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuse * vec3(px.g * 0.78, (px.r + px.g) * 0.56, px.b * 0.85), brown * 0.5);
        // Satellite colour is hazy and flat: a little more saturation and depth, as the eye sees fields (a grade).
        float tl = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
        diffuseColor.rgb = max(mix(vec3(tl), diffuseColor.rgb, 1.4) * 0.9, 0.0);
        diffuseColor.rgb *= 0.84 + 0.32 * tn;
        // The woods the trees no longer reach (the picture stands for them far off) take the trees' season (trees.ts:
        // a dark, green pixel, the planting's own test); grass shows the wind, lighter bands running downwind as the
        // blades bend and show their paler sides (E, by eye).
        float greenPx = step(px.r * 1.12, px.g) * step(px.b * 1.08, px.g);
        float woodPx = greenPx * smoothstep(0.065, 0.042, pl);
        if (woodPx > 0.0) {
          float sd = uFoliageDay + (tn - 0.5) * 18.0;
          float leafOn = smoothstep(102.0, 125.0, sd) * (1.0 - smoothstep(312.0, 340.0, sd));
          float fresh = smoothstep(102.0, 118.0, sd) * (1.0 - smoothstep(135.0, 165.0, sd));
          float turn = smoothstep(272.0, 302.0, sd);
          vec3 sc = diffuseColor.rgb;
          float sl = dot(sc, vec3(0.2126, 0.7152, 0.0722));
          vec3 hue = mix(vec3(1.4, 0.85, 0.22), vec3(1.2, 0.6, 0.2), tNoise(vGround.xz * 0.05));
          vec3 seasonal = mix(vec3(1.05, 0.9, 0.85) * sl, mix(mix(sc, sc * vec3(1.15, 1.3, 0.62), fresh), hue * sl, turn * 0.85), leafOn);
          diffuseColor.rgb = mix(sc, seasonal, woodPx);
        }
        float windU = length(uFoliageWind);
        float grassPx = greenPx * (1.0 - woodPx) * (1.0 - steep) * (1.0 - tidal);
        if (grassPx > 0.0 && windU > 2.0) {
          float gd = length(vGround.xz - cameraPosition.xz);
          if (gd < 1500.0) {
            vec2 gdir = uFoliageWind / windU;
            vec2 gq = vGround.xz - uFoliageWind * uFoliageTime * 0.8;
            vec2 gr = vec2(dot(gq, gdir), dot(gq, vec2(-gdir.y, gdir.x)));
            float band = tNoise(gr * vec2(0.06, 0.02)) * 0.65 + tNoise(gr * vec2(0.2, 0.07)) * 0.35;
            diffuseColor.rgb *= 1.0 + (band - 0.5) * 0.22 * smoothstep(2.0, 10.0, windU) * grassPx * (1.0 - smoothstep(900.0, 1500.0, gd));
          }
        }
        // Rock: dark slate with ochre lichen, on steep ground at the water and on the steepest faces.
        float rock = steep * max(smoothstep(-30.0, -6.0, d2w) * smoothstep(14.0, 6.0, vGround.y), smoothstep(0.62, 0.5, vUpright));
        float lichen = smoothstep(0.55, 0.8, tNoise(vGround.xz * 0.9 + vGround.y * 0.6));
        vec3 rockCol = mix(vec3(0.075, 0.07, 0.058), vec3(0.2, 0.165, 0.075), lichen * 0.55) * (0.7 + 0.6 * tn);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuse * rockCol, rock * 0.85);
        // The foreshore (near tidal water only, not low ground inland): weed-dark rock and mud with a little paler
        // shingle; darker where wet, below.
        float mud = smoothstep(2.6, 1.6, vGround.y) * smoothstep(-4.0, -2.5, vGround.y) * tidal;
        vec3 shore = mix(vec3(0.058, 0.05, 0.036), vec3(0.05, 0.052, 0.024), smoothstep(0.4, 0.7, tn));
        shore = mix(shore, vec3(0.15, 0.135, 0.1), step(0.78, tn) * 0.6);
        // On the open coast (seaward of the castles) the foreshore is sand and shingle, not mud.
        float coarseT = uSeawardT.x == uSeawardT.y ? 0.0 : 1.0 - smoothstep(uSeawardT.y, uSeawardT.x, -vGround.z);
        vec3 beach = mix(vec3(0.21, 0.185, 0.135), vec3(0.15, 0.14, 0.12), smoothstep(0.45, 0.75, tn));
        shore = mix(shore, beach, coarseT);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuse * shore * (0.8 + 0.4 * tn), mud * 0.85);
        // Wet where the tide has been: at the water's edge, and where the falling tide has uncovered the ground, drying
        // over the hours after (mud holds its water for hours, sand drains in about one, E). Wet ground is darker and
        // glossier; on flat mud the water stands in pools that mirror the sky.
        // Worked out only near tidal water (most of the land is not: its pixels pay nothing for it).
        float tWet = 0.0;
        float tPool = 0.0;
        if (tidal > 0.0) {
          float hd = hoursDry(vGround.y);
          tWet = (vGround.y < uTideNow + 0.06 + uRunUp ? 1.0 : exp(-hd / mix(3.0, 1.0, coarseT))) * tidal * (1.0 - 0.6 * steep);
          if (mud > 0.0 && tWet > 0.3 && vUpright > 0.985 && coarseT < 1.0) {
            vec2 tq = mat2(0.8, -0.6, 0.6, 0.8) * vGround.xz;
            tPool = smoothstep(0.58, 0.72, tNoise(tq * 0.12) * 0.7 + tNoise(tq * 0.6) * 0.3) * smoothstep(0.985, 0.998, vUpright)
              * smoothstep(0.3, 0.7, tWet) * (1.0 - coarseT) * mud;
          }
        }
        // The foreshore's colours above were matched by eye to the owner's photographs with a fixed darkening towards
        // the water (×0.65 at −2.5 m to ×1 at +1.5 m ODN): wet ground keeps that ×0.65, dried mud lightens past the old
        // top (dry mud reflects about twice the light of wet, E). Other ground the tide covers darkens a little less.
        diffuseColor.rgb *= mix(1.0, mix(1.25, 0.65, tWet), mud) * mix(1.0, 0.7, tWet * (1.0 - mud)) * mix(1.0, 0.85, tPool);`,
      );
  };
}

/** Ground casts and receives the sun's shadows (hills shade the river at a low sun; houses and trees shade it). */
function shadowed(m: THREE.Mesh): THREE.Mesh {
  m.castShadow = m.receiveShadow = true;
  return m;
}

/**
 * Where people stand (E): on the quays and jetties and on the pontoons in the two towns, about one person per
 * 60 m² of deck (fewer on long pontoons), never more than 40 on one. Seeded, so the same each time.
 */
/**
 * Where foot passengers queue: at each end of the ferry routes that carry them (every route but the vehicle-only
 * floats), a few metres back from the landing, facing the way the boat leaves (each end once).
 */
export function ferryQueues(f: DartFeatures): { e: number; n: number; de: number; dn: number }[] {
  const out: { e: number; n: number; de: number; dn: number }[] = [];
  const seen: [number, number][] = [];
  for (const r of f.ferries) {
    if (r.route.length < 2) continue;
    for (const [end, next] of [[r.route[0]!, r.route[1]!], [r.route[r.route.length - 1]!, r.route[r.route.length - 2]!]] as const) {
      if (seen.some(([e, n]) => Math.hypot(e - end[0], n - end[1]) < 15)) continue;
      seen.push([end[0], end[1]]);
      const L = Math.hypot(next[0] - end[0], next[1] - end[1]) || 1;
      const de = (next[0] - end[0]) / L;
      const dn = (next[1] - end[1]) / L;
      out.push({ e: end[0] - de * 4, n: end[1] - dn * 4, de, dn });
    }
  }
  return out;
}

export function standingSpots(f: DartFeatures): { e: number; n: number; floating: boolean; deck: number }[] {
  const out: { e: number; n: number; floating: boolean; deck: number }[] = [];
  let seed = 991;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const town = (e: number, n: number) => TOWNS.some((t) => e >= t.eMin && e <= t.eMax && n >= t.nMin && n <= t.nMax);
  const deck = (floating: boolean) => (floating ? 0.4 : FIXED_DECK_ODN);
  // The piers as drawn: Kingswear's passenger pier is a gangway (nobody stands on it) and a pontoon.
  for (const p of f.piers.flatMap((x) => passengerPierAsDrawn(x))) {
    if (p.line) {
      const width = p.width ?? 2.4;
      const [a, b] = [p.line[0]!, p.line[p.line.length - 1]!];
      if (!town(a[0], a[1])) continue;
      let len = 0;
      for (let i = 1; i < p.line.length; i++) len += Math.hypot(p.line[i]![0] - p.line[i - 1]![0], p.line[i]![1] - p.line[i - 1]![1]);
      const count = Math.min(40, Math.floor((len * width) / 60 * (p.floating ? 0.5 : 1)));
      for (let k = 0; k < count; k++) {
        const t = rnd();
        // Along the line at a random point, within its width.
        let s = t * len;
        for (let i = 1; i < p.line.length; i++) {
          const q0 = p.line[i - 1]!;
          const q1 = p.line[i]!;
          const l = Math.hypot(q1[0] - q0[0], q1[1] - q0[1]);
          if (s <= l || i === p.line.length - 1) {
            const f2 = l > 0 ? Math.min(1, s / l) : 0;
            const w = (rnd() - 0.5) * width * 0.6;
            const ue = l > 0 ? (q1[0] - q0[0]) / l : 0;
            const un = l > 0 ? (q1[1] - q0[1]) / l : 0;
            out.push({ e: q0[0] + (q1[0] - q0[0]) * f2 - un * w, n: q0[1] + (q1[1] - q0[1]) * f2 + ue * w, floating: p.floating, deck: deck(p.floating) });
            break;
          }
          s -= l;
        }
      }
      void b;
    } else if (p.poly) {
      const poly = p.poly;
      const xs = poly.map((q) => q[0]);
      const ys = poly.map((q) => q[1]);
      const [e0, e1, n0, n1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
      if (!town((e0 + e1) / 2, (n0 + n1) / 2)) continue;
      let area = 0;
      for (let i = 0; i < poly.length; i++) {
        const [x0, y0] = poly[i]!;
        const [x1, y1] = poly[(i + 1) % poly.length]!;
        area += x0 * y1 - x1 * y0;
      }
      const count = Math.min(40, Math.floor(Math.abs(area / 2) / 60 * (p.floating ? 0.5 : 1)));
      for (let k = 0, tries = 0; k < count && tries < count * 20; tries++) {
        const e = e0 + (e1 - e0) * rnd();
        const n = n0 + (n1 - n0) * rnd();
        if (!insideRing(poly, e, n)) continue;
        out.push({ e, n, floating: p.floating, deck: deck(p.floating) });
        k++;
      }
    }
  }
  return out;
}

/**
 * The highest ground (m ODN) the tide covers: high water springs, about +2.3 m ODN (E; the same level counts as
 * land for marks, docs/COURSES.md). Walkers stay above it wherever the picture can draw the river.
 */
export const WALK_DRY_ODN = 2.3;

/** The deck height (m ODN) at (e, n) on a fixed jetty as drawn (src/render/pontoons.ts), else undefined. */
export function fixedDeckAt(f: DartFeatures): (e: number, n: number) => number | undefined {
  // Each deck with its bounding box (plus its half-width), so a point far from every jetty is answered at once: the
  // walkers ask this every frame (juniors round profile: it was the largest allocator in the frame loop).
  const decks = f.piers.flatMap((p) => passengerPierAsDrawn(p)).filter((p) => !p.floating).map((p) => {
    const pts = (p.poly ?? p.line ?? []) as readonly (readonly [number, number])[];
    const pad = p.line ? (p.width ?? 2.4) / 2 : 0;
    let e0 = Infinity, e1 = -Infinity, n0 = Infinity, n1 = -Infinity;
    for (const q of pts) {
      e0 = Math.min(e0, q[0]); e1 = Math.max(e1, q[0]); n0 = Math.min(n0, q[1]); n1 = Math.max(n1, q[1]);
    }
    return { p, e0: e0 - pad, e1: e1 + pad, n0: n0 - pad, n1: n1 + pad };
  });
  return (e, n) => {
    for (const d of decks) {
      if (e < d.e0 || e > d.e1 || n < d.n0 || n > d.n1) continue;
      const p = d.p;
      if (p.poly && insideRing(p.poly as [number, number][], e, n)) return PONTOON.fixedDeck;
      if (p.line) {
        const half = (p.width ?? 2.4) / 2;
        for (let i = 1; i < p.line.length; i++) {
          const a = p.line[i - 1]!;
          const b = p.line[i]!;
          const ae = a[0], an = a[1];
          const de = b[0] - ae;
          const dn = b[1] - an;
          const t = Math.max(0, Math.min(1, ((e - ae) * de + (n - an) * dn) / (de * de + dn * dn || 1)));
          const x = e - (ae + de * t);
          const y = n - (an + dn * t);
          if (x * x + y * y <= half * half) return PONTOON.fixedDeck;
        }
      }
    }
    return undefined;
  };
}

/**
 * Where nobody walks: the club's keep-out (`club`), and the river: where the picture can draw the water (`tidal`,
 * from the water mask; without one, anywhere) and the walker would stand (`standAt`, m ODN) below high water
 * springs, unless on a fixed jetty's deck (`deckAt`). An OSM footway can run over water where the drawing differs
 * from the data: along the Kingswear passenger pier's old fixed jetty, now drawn as a gangway to a pontoon
 * (src/render/royalDart.ts), people walked across the river. People on floating pontoons are the standing and
 * queueing spots, which ride with the tide. Low ground inland that the tide does not reach (Dartmouth's town centre,
 * +1.3 to +1.9 m ODN) is walked as before.
 */
export function walkKeepOut(o: {
  club: (e: number, n: number) => boolean;
  standAt: (e: number, n: number) => number;
  deckAt: (e: number, n: number) => number | undefined;
  tidal?: (e: number, n: number) => boolean;
}): (e: number, n: number) => boolean {
  return (e, n) => o.club(e, n) || (o.deckAt(e, n) === undefined && (o.tidal?.(e, n) ?? true) && o.standAt(e, n) < WALK_DRY_ODN);
}

/**
 * The water mask read back from its image: signed distance (m) to the tidal water at (e, n), > 0 in the water, as
 * the water shader reads it (src/render/water.ts). Undefined where there is no 2D canvas to read it with (tests).
 */
export function readWaterMask(spec: { cell: number; nx: number; ny: number; e0: number; n0: number }, image: TexImageSource): ((e: number, n: number) => number) | undefined {
  if (typeof document === 'undefined') return undefined;
  try {
    const canvas = document.createElement('canvas');
    canvas.width = spec.nx;
    canvas.height = spec.ny;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return undefined;
    ctx.drawImage(image as CanvasImageSource, 0, 0, spec.nx, spec.ny);
    const rgba = ctx.getImageData(0, 0, spec.nx, spec.ny).data;
    return maskSampler(spec, (i) => rgba[i * 4]!);
  } catch {
    return undefined;
  }
}

/** Signed distance (m) from the mask's grey levels (`grey(index)`, rows north to south), nearest cell; outside it, far inland. */
export function maskSampler(spec: { cell: number; nx: number; ny: number; e0: number; n0: number }, grey: (index: number) => number): (e: number, n: number) => number {
  return (e, n) => {
    const i = Math.floor((e - spec.e0) / spec.cell);
    const j = spec.ny - 1 - Math.floor((n - spec.n0) / spec.cell);
    if (i < 0 || j < 0 || i >= spec.nx || j >= spec.ny) return -1000;
    return (grey(j * spec.nx + i) - 128) / 2;
  };
}

function insideRing(ring: [number, number][], x: number, y: number): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i]!;
    const [xj, yj] = ring[j]!;
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/**
 * Named boats lying at their berths (visual only; the owner's photographs of 5 Nov 2026): three grey Royal Navy
 * training boats along the river side of the college's pontoon at Sandquay. The pontoon is the data's (OSM via
 * Overture); where along it the boats lie is an estimate (E). (The Noss ferry runs in the river traffic,
 * src/sim/env/traffic.ts, drawn as herself by src/render/traffic.ts.)
 */
export function namedBerths(): THREE.Object3D[] {
  return [
    // Sandquay: the east arm of the college's pontoon, from its south end to its north end; the river to its east.
    ...FIXED_BOATS.map((b, i) => {
      const m = navyTrainingBoatModel(b.length, b.beam, i + 1);
      m.position.set(b.e, 0, -b.n);
      // The models' bows point along -z (north): turn them to the boat's heading.
      m.rotation.y = -b.heading;
      m.name = b.name;
      return m;
    }),
  ];
}


/**
 * Overlapping outlines in the building data (src/render/dart.ts buildBuildings): which buildings lie wholly inside a
 * taller one, and which walls have a building at least as tall pressed against their outside face. Both would be
 * hidden, and drawn they fight the surface in front of them for the same pixels. A 40 m grid keeps the search local.
 */
export function buildingCover(buildings: readonly { r: readonly (readonly [number, number])[]; t: number; b: number }[]): {
  inside(i: number): boolean;
  wallHidden(i: number, p0: readonly [number, number], p1: readonly [number, number], top: number): boolean;
} {
  const CELL = 40;
  const grid = new Map<string, number[]>();
  const boxes = buildings.map((b) => {
    const es = b.r.map((p) => p[0]);
    const ns = b.r.map((p) => p[1]);
    return [Math.min(...es), Math.max(...es), Math.min(...ns), Math.max(...ns)] as const;
  });
  boxes.forEach(([e0, e1, n0, n1], i) => {
    for (let x = Math.floor(e0 / CELL); x <= Math.floor(e1 / CELL); x++) {
      for (let y = Math.floor(n0 / CELL); y <= Math.floor(n1 / CELL); y++) {
        const k = `${x},${y}`;
        const list = grid.get(k);
        if (list) list.push(i);
        else grid.set(k, [i]);
      }
    }
  });
  const near = (e: number, n: number) => grid.get(`${Math.floor(e / CELL)},${Math.floor(n / CELL)}`) ?? [];
  const within = (j: number, e: number, n: number) => {
    const [e0, e1, n0, n1] = boxes[j]!;
    return e >= e0 && e <= e1 && n >= n0 && n <= n1 && insideRing(buildings[j]!.r as [number, number][], e, n);
  };
  const insideCache = new Map<number, boolean>();
  return {
    inside(i) {
      const hit = insideCache.get(i);
      if (hit !== undefined) return hit;
      const b = buildings[i]!;
      const ce = b.r.reduce((a, p) => a + p[0], 0) / b.r.length;
      const cn = b.r.reduce((a, p) => a + p[1], 0) / b.r.length;
      // Every corner, drawn 0.3 m in towards the middle, inside one other building that is at least as tall.
      const pts = b.r.map(([e, n]) => {
        const d = Math.hypot(ce - e, cn - n) || 1;
        return [e + ((ce - e) / d) * 0.3, n + ((cn - n) / d) * 0.3] as const;
      });
      let res = false;
      for (const j of near(ce, cn)) {
        if (j === i || buildings[j]!.t < b.t - 0.2) continue;
        if (pts.every(([e, n]) => within(j, e, n))) {
          res = true;
          break;
        }
      }
      insideCache.set(i, res);
      return res;
    },
    wallHidden(i, p0, p1, top) {
      const de = p1[0] - p0[0];
      const dn = p1[1] - p0[1];
      const len = Math.hypot(de, dn);
      if (len < 0.5) return false;
      // Just outside the wall's middle (the ring is counter-clockwise, so outside is to the right).
      const me = (p0[0] + p1[0]) / 2 + (dn / len) * 0.15;
      const mn = (p0[1] + p1[1]) / 2 - (de / len) * 0.15;
      for (const j of near(me, mn)) {
        if (j === i || buildings[j]!.t < top - 0.2 || buildings[j]!.b > buildings[i]!.b + 0.5) continue;
        if (within(j, me, mn)) return true;
      }
      return false;
    },
  };
}
