import { lambertOf, loadFix, measureMaterials, saveFix, type MaterialCheck, type MaterialFix } from './gpuCheck';
import * as THREE from 'three';
import { DEFAULT_SPINNAKER_COLOURS, SPINNAKER_COLOURS, type SpinnakerColourId } from './spinnakerView';
import { disposeObject } from './dispose';
import { installFinish } from './finish';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type { BoatSnapshot } from '../sim/simulation';
import type { BoatParams } from '../sim/boat/params';
import type { Puff } from '../sim/env/wind';
import { SunLight, rendererName, shadowQuality } from './sunlight';
import { boxesOverlap, cameraFloor, chaseFraming, chaseHeight, clampHelmLook, easeRide, followHeave, helmLookDir, lerpAngle, lookUpBlend, nedToThree, orientBoat, rideWaves, scenicPose, type WaveRide } from './frames';
import { LABEL_SPRITES, labelScreenBox } from './labels';
import type { IndicatorType } from '../app/windIndicator';
import { SquibModel, sailFill } from './squibModel';
import type { CrewBuild } from './crew';
import type { SquibTypeId } from '../sim/boat/squib';
import { Water } from './water';
import type { WaveField } from '../sim/env/waves';
import { PlanarReflection } from './reflection';
import { PostPipeline } from './post';
import { WakeMap } from './wakeMap';
import { StreamMap, STREAM_METRES } from './streamMap';
import { WakeTrail, HullFoam, BowSpray, Spindrift } from './boatWater';
import { SUN_THROUGH, VIEWPORT, WET, prepareWetness, wetnessAfter } from './materialFx';
import { setPatina } from './patina';
import { DEFAULT_CAMERA_MOTION, loadGraphics, pixelRatioFor, saveGraphics, type GraphicsSettings } from './graphics';
import { ForceArrows } from './arrows';
import { TeachingOverlay } from './teaching';
import { PuffOutlines } from './puffOutlines';
import { auditCues, type CueAudit } from './cueAudit';
import type { OverlayPart } from '../app/lessons';
import type { DartScene, DartUpdate } from './dart';
import { CourseScene } from './course';
import { FleetView, type FleetBoatLook, type FleetPose } from './fleet';
import type { ResolvedCourse } from '../sim/course/course';
import type { Course } from '../sim/course/types';
import type { SkyState } from '../sim/env/sky';
import { CLOUD_KM, PhysicalSky } from './physicalSky';
import { mieExtinction } from './atmosphere';
import { VolumetricClouds } from './volumetricClouds';
import { detailScale } from './detail';
import { Lightning, type Strike } from './lightning';
import { daylight } from '../sim/env/sun';
import { CloudDome, Rain } from './weather';
import { CueMemory, cameraFeel, deriveCues, selectPuffsForShader, type CuePuff, type CueState } from './cues';
import { setFlagMotionReduced, type WindAt } from './flagMotion';

export type CameraMode = 'chase' | 'scenic' | 'helm' | 'orbit' | 'drone' | 'top' | 'line' | 'free';

/** Environment state the scene shows (read-only from the simulation). */
export interface SceneEnvironment {
  puffs: readonly Puff[];
  windAgainstTide: boolean;
  /**
   * The wave field the boats sail on (src/sim/env/waves.ts): the water draws it at the boats' own time. `felt`: the
   * physics rolls the boats with it, so their heel already holds the waves' roll and the drawing adds none (it still
   * heaves and pitches them, which the physics does not model). Without a field, a sea from the wind alone.
   */
  waves?: { field?: WaveField; felt: boolean };
  /** River Dart state (when the geodata is loaded). */
  dart?: Omit<DartUpdate, 'camera' | 'time'>;
  /**
   * The true wind at a point now, from the simulation's wind field (read only): flags and vanes moored or ashore
   * fly in the wind where they are (src/render/flagMotion.ts). Without it they read the one wind at the boat.
   */
  windAt?: WindAt;
  course?: { nextLeg: number; phase: string; showLabels: boolean; committeeHeading?: (n: number, e: number) => number; laylines?: readonly { tack: 'starboard' | 'port'; from: { n: number; e: number }; to: { n: number; e: number } }[] };
  /** The other boats of the fleet: poses at the last two physics states, interpolated like the user's boat. */
  fleet?: { prev: Map<string, FleetPose>; curr: Map<string, FleetPose>; showLabels: boolean };
  /** The wind model's gust factor at the boat (speed / mean here), for the cue state (src/render/cues.ts). */
  gustFactor?: number;
  /** Contact and grounding since the last frame (0…1), for the cue state. */
  contact?: number;
  grounding?: number;
}
/** The camera's near plane (m): in every view but the helm's, and in the helm's (see setFov). */
export const NEAR_M = 0.5;
export const NEAR_HELM_M = 0.2;
export const CAMERA_MODES: CameraMode[] = ['chase', 'scenic', 'helm', 'orbit', 'drone', 'top', 'line'];

/**
 * Helm view: how much of the boat's heel tilts the view at the usual camera motion (0 = horizon level, 1 = fixed
 * to the boat); none with the motion off, up to 0.8 with it full.
 */
const HELM_HEEL_FRACTION = 0.5;
/** Field of view (deg): the usual, the helm view's wider one (as the eye sees from a cockpit), its zoom range. */
const FOV = 55;
/** The scenic camera's narrower lens, and how long a change of camera takes to blend (s). */
const SCENIC_FOV = 38;
/** The field of view while looking up at the masthead (deg, E). */
const LOOK_UP_FOV = 30;
const BLEND_S = 0.7;
const HELM_FOV = 68;
const HELM_FOV_MIN = 20;
/** Drone: highest it flies (m from its target) and how far it starts behind and above the boat. */
const DRONE_MAX_DISTANCE = 6000;
const DRONE_START = { back: 140, up: 95 };
const SUN_ELEVATION = 38 * (Math.PI / 180);
/**
 * How bright the sky is drawn (and reflected): the sky's light is a fraction of the sun's above the air
 * (physicalSky.ts), drawn at this many render units (E, matched by eye to the old sky's noon blue; the image
 * lighting below is divided by the old gain, 0.45, so the fill on the boats and the hills is as before at noon).
 */
const SKY_E = 11;
const SKY_GAIN = 0.45;
/**
 * The image lighting's gain over the old sky's setting: the physical sky is bluer and dimmer than the old one was
 * drawn, so the fill on shaded walls and the woods is brought back to the photo round's (E, matched to the old noon
 * pictures' brightness); and its colour balanced part way towards neutral (ENV_BALANCE, a camera's white balance).
 */
const ENV_GAIN = 2.3;
const ENV_BALANCE: [number, number, number] = [1.1, 1, 0.82];
/** The sky's light on a level surface at the reference noon (38°, clear; per unit of the sun's, atmosphere.ts). */
const SKY_IRR_NOON = 0.113;
/** The sun's luminance through the reference noon's air (atmosphere.ts transmittance at 38°, clear). */
const SUN_T_NOON = 0.69;
const SUN_AZIMUTH = 200 * (Math.PI / 180);
const FOG = new THREE.Color(0xc4d6e2);
const SUN_COLOUR = new THREE.Color();
const FOG_OVERCAST = new THREE.Color(0x8f989e);
const CLOUD_SUN = new THREE.Color();
const FLASH_COLOUR = new THREE.Color(0.8, 0.85, 1.0);
/** The lamps the water reflects (lamps.ts nearest), reused each frame. */
const LAMPS = new Float32Array(64);
const WHITE = new THREE.Color(1, 1, 1);
const luminance = (c: ArrayLike<number>) => 0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]!;
const smooth01 = (x: number) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};
/**
 * The sun's colour from the air's transmittance towards it: normalised to unit luminance and a fifth of the way back
 * to white (three wavelengths stand for each colour's band, which overstates the reddening a little; E).
 */
function sunColour(T: ArrayLike<number>, out: THREE.Color): THREE.Color {
  const l = luminance(T);
  if (!(l > 1e-7)) return out.setRGB(1.5, 0.8, 0.45);
  return out.setRGB(T[0]! / l, T[1]! / l, T[2]! / l).lerp(WHITE, 0.2);
}
/** The colour of the sky's light on a level surface (linear, per unit of the sun's), at the reference noon (E: atmosphere.ts). */
const SKY_IRR_NOON_RGB = [0.096, 0.113, 0.16];
/** How the sky's light differs in colour from a clear noon's, half way (1 = as at noon). */
function skyTint(irr: ArrayLike<number>): [number, number, number] {
  const l = luminance(irr);
  const l0 = luminance(SKY_IRR_NOON_RGB);
  if (!(l > 1e-7)) return [1, 1, 1];
  const t = [0, 1, 2].map((c) => (irr[c]! / l) / (SKY_IRR_NOON_RGB[c]! / l0));
  const m = luminance(t);
  return [0.5 + (0.5 * t[0]!) / m, 0.5 + (0.5 * t[1]!) / m, 0.5 + (0.5 * t[2]!) / m];
}
const NIGHT = new THREE.Color(0x0b1016);

/** How far a sheet lets its sail out (0 hard in … 1 fully eased), from the angle it allows (rad). */
function sheetEase(limit: number): number {
  const x = Math.min(1, Math.max(0, (limit - 0.15) / (1.3 - 0.15)));
  return x * x * (3 - 2 * x);
}

/**
 * The sky's colour at the horizon (3° up) at 16 compass bearings, as it is displayed (tone-mapped, sRGB): read
 * once from the sky's light map whenever that is rebuilt (the sun has moved or the cloud changed).
 */
/**
 * The horizon reader's material, quad and target, kept (juniors round profile): a new material each time the sky was
 * rebuilt was compiled afresh and deleted after one read, a stall of seconds on a software renderer at every new
 * scenario or 3° of sun movement. Keyed by the light map's size (its defines).
 */
interface HorizonKit {
  mat: THREE.ShaderMaterial;
  scene: THREE.Scene;
  cam: THREE.Camera;
  rt: THREE.WebGLRenderTarget;
}
const horizonKits = new Map<string, HorizonKit>();

function readHorizon(renderer: THREE.WebGLRenderer, env: THREE.Texture): Promise<Float32Array> | null {
  const hgt = (env.image as { height?: number } | undefined)?.height;
  if (!hgt) return null;
  const maxMip = Math.log2(hgt) - 2;
  const key = `${hgt}`;
  let kit = horizonKits.get(key);
  if (kit) {
    kit.mat.uniforms.envMap!.value = env;
    kit.mat.uniforms.uExposure!.value = renderer.toneMappingExposure;
    return drawHorizon(renderer, kit);
  }
  const rt = new THREE.WebGLRenderTarget(16, 1, { type: THREE.UnsignedByteType, depthBuffer: false });
  const mat = new THREE.ShaderMaterial({
    defines: { ENVMAP_TYPE_CUBE_UV: 1, CUBEUV_TEXEL_WIDTH: 1 / (3 * Math.max(Math.pow(2, maxMip), 7 * 16)), CUBEUV_TEXEL_HEIGHT: 1 / hgt, CUBEUV_MAX_MIP: `${maxMip}.0` },
    uniforms: { envMap: { value: env }, uExposure: { value: renderer.toneMappingExposure } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: /* glsl */ `
      uniform sampler2D envMap;
      uniform float uExposure;
      varying vec2 vUv;
      #include <cube_uv_reflection_fragment>
      vec3 aces(vec3 color) {
        // three.js's ACES filmic fit (the renderer's tone mapping), with the renderer's exposure.
        const mat3 ACESInputMat = mat3(vec3(0.59719, 0.07600, 0.02840), vec3(0.35458, 0.90834, 0.13383), vec3(0.04823, 0.01566, 0.83777));
        const mat3 ACESOutputMat = mat3(vec3(1.60475, -0.10208, -0.00327), vec3(-0.53108, 1.10813, -0.07276), vec3(-0.07367, -0.00605, 1.07602));
        color *= uExposure / 0.6;
        color = ACESInputMat * color;
        vec3 a = color * (color + 0.0245786) - 0.000090537;
        vec3 b = color * (0.983729 * color + 0.4329510) + 0.238081;
        color = ACESOutputMat * (a / b);
        return clamp(color, 0.0, 1.0);
      }
      void main() {
        float az = (floor(vUv.x * 16.0) + 0.5) / 16.0 * 6.2831853;
        vec3 c = textureCubeUV(envMap, normalize(vec3(sin(az), 0.05, -cos(az))), 0.3).rgb;
        gl_FragColor = sRGBTransferOETF(vec4(aces(c), 1.0));
      }`,
    depthTest: false,
    depthWrite: false,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
  quad.frustumCulled = false;
  const scene = new THREE.Scene();
  scene.add(quad);
  kit = { mat, scene, cam: new THREE.Camera(), rt };
  horizonKits.set(key, kit);
  return drawHorizon(renderer, kit);
}

/**
 * Draw the 16 horizon samples and read them back without waiting for the GPU (WebGL 2's asynchronous read, where the
 * browser has it): a synchronous read waited for every drawing queued before it, the sky's light map included, a
 * stall of seconds on a software renderer (juniors round profile). The colours arrive a frame or two later.
 */
async function drawHorizon(renderer: THREE.WebGLRenderer, kit: HorizonKit): Promise<Float32Array> {
  const prev = renderer.getRenderTarget();
  const px = new Uint8Array(16 * 4);
  let pending: Promise<unknown> | undefined;
  try {
    renderer.setRenderTarget(kit.rt);
    renderer.render(kit.scene, kit.cam);
    const r = renderer as THREE.WebGLRenderer & { readRenderTargetPixelsAsync?: (...a: unknown[]) => Promise<unknown> };
    if (renderer.capabilities.isWebGL2 && typeof r.readRenderTargetPixelsAsync === 'function') pending = r.readRenderTargetPixelsAsync(kit.rt, 0, 0, 16, 1, px);
    else renderer.readRenderTargetPixels(kit.rt, 0, 0, 16, 1, px);
  } finally {
    renderer.setRenderTarget(prev);
  }
  if (pending) await pending;
  const out = new Float32Array(16 * 3);
  for (let i = 0; i < 16; i++) for (let c = 0; c < 3; c++) out[i * 3 + c] = px[i * 4 + c]! / 255;
  return out;
}

/** Unit vector to the sun in Three.js coordinates (x east, y up, z south) from compass azimuth and elevation. */
export function sunVector(elevationRad: number, azimuthRad: number, out = new THREE.Vector3()): THREE.Vector3 {
  const c = Math.cos(elevationRad);
  return out.set(Math.sin(azimuthRad) * c, Math.sin(elevationRad), -Math.cos(azimuthRad) * c);
}

/** What the scene shows of the weather and the time of day (visual only). */
export interface SceneWeather {
  sky: SkyState;
  sunElevationDeg: number;
  sunAzimuthDeg: number;
}
const SCREEN_SCRATCH = new THREE.Vector3();
const FOG_DENSITY = 0.0016;
/** With the River Dart loaded the hills should stay visible across the harbour. */
const FOG_DENSITY_DART = 0.00024;
const MAX_FLOATS = 400;

/** Owns the Three.js renderer, scene and cameras. Reads simulation snapshots; never writes to the sim. */
export class SceneView {
  readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera: THREE.PerspectiveCamera;
  private readonly controls: OrbitControls;
  private readonly water: Water;
  private boat: SquibModel;
  private readonly boatRoot = new THREE.Group();
  private readonly wake: WakeTrail;
  private readonly hullFoam: HullFoam;
  private readonly spray: BowSpray;
  /** Spray torn off the crests from force 6. */
  private readonly spindrift = new Spindrift();
  /** The bow's height last frame (m) and how fast it is moving (m/s, < 0 falling): spray and the slap's sound. */
  private bowY = NaN;
  bowDrop = 0;
  /** This frame's cue state (src/render/cues.ts): what the water, sails, spray, sound, camera and vibration show. */
  cues?: CueState;
  private readonly cueMemory = new CueMemory();
  private readonly shaderPuffs: CuePuff[] = [];
  /** Puffs left out of the water shader's 16 slots this frame (all further than every one drawn). */
  puffsDropped = 0;
  /** The chase camera's ease into a gust (m further back) and its settle after the boom crosses (m), from the cues. */
  private feel = { gust: 0, boom: 0 };
  graphics: GraphicsSettings;
  private readonly arrows: ForceArrows;
  /** The teaching overlay (heading, course over ground, stream, winds, VMG, a lesson's buoy): src/render/teaching.ts. */
  readonly teaching = new TeachingOverlay();
  /** Optional gust outlines on the water (teaching aid; src/render/puffOutlines.ts). */
  readonly gustOutlines = new PuffOutlines();
  private readonly floats: THREE.InstancedMesh;
  private readonly sun: SunLight;

  /** Drawing detail: 'low' on a software renderer (or ?quality=low), for the scenery's heavier parts too. */
  get quality(): 'high' | 'low' {
    return this.sun.quality;
  }
  private readonly hemi: THREE.HemisphereLight;
  private readonly skyMesh: PhysicalSky;
  private readonly skyInput = { sunDir: new THREE.Vector3(), visibilityM: 40000, cameraHeightM: 20 };
  private readonly sunT = new Float64Array(3);
  private readonly cloudT = new Float64Array(3);
  private readonly pmrem: THREE.PMREMGenerator;
  private envMap?: THREE.Texture;
  private readonly sunDir = sunVector(SUN_ELEVATION, SUN_AZIMUTH);
  private readonly clouds = new CloudDome();
  /** Volumetric clouds (Ultra and Cinematic: volumetricClouds.ts), made when the settings ask for them; the cover now. */
  private volumetric?: VolumetricClouds;
  private cloudCover = 0;
  private readonly rain = new Rain();
  /** Thunderstorms' lightning (lightning.ts); the strikes not yet taken for their thunder. */
  private readonly lightning = new Lightning();
  private readonly strikes: Strike[] = [];
  /** The hemisphere light as the weather sets it (a flash adds to it for a moment). */
  private readonly hemiBase = { intensity: 0.6, color: new THREE.Color(0xcfe3f5) };
  /** SailSim: the cloud cover and low cloud the panes' sky was last set for. */
  private paneCloud: [number, number] = [0, 0];
  /** SailSim: the sky the window panes mirror (patina.ts PaneSky), filled by setPaneSky. */
  private readonly paneSky = { sun: 0, sunCol: [1, 1, 1] as [number, number, number], zen: [0, 0, 0] as [number, number, number], away: [0, 0, 0] as [number, number, number], toward: [0, 0, 0] as [number, number, number], glow: [0, 0, 0] as [number, number, number], lid: 0, skyE: [0, 0, 0] as [number, number, number], ground: [0, 0, 0] as [number, number, number], cloudLit: [0, 0, 0] as [number, number, number] };
  /** The rain's wetness on the surfaces (materialFx.ts), as of run time wetAt; and the run time of the last frame. */
  private wetness = 0;
  private wetAt = NaN;
  private clock = 0;
  /** The scene mirrored in calm water (reflection.ts), as the graphics settings ask. */
  private readonly reflection = new PlanarReflection();
  /** Finishing effects (post.ts), built when first switched on. */
  private post?: PostPipeline;
  /** What the post pipeline was built with ('ao', 'bloom', 'ao+bloom'): rebuilt when that changes. */
  private postKey = '';
  /** Every vessel's wake persisting on the water (wakeMap.ts); undefined on the Low preset or without half-float targets. */
  private wakeMap?: WakeMap;
  /** The stream drawn on the water (streamMap.ts): with the High water, on the Dart only. */
  private streamMap?: StreamMap;
  private waterHigh = false;
  private readonly bufferSize = new THREE.Vector2();
  private baseFogDensity = FOG_DENSITY;
  private weather?: SceneWeather;
  private envFor = { el: NaN, cloud: NaN };
  private skyFor = { el: NaN, vis: NaN };
  /** The sky's colour at the horizon (as displayed, sRGB 0 … 1) at 16 compass bearings, read from its map. */
  private horizon: Float32Array | null = null;
  /** How the haze's colour is made from the horizon's: shares of overcast grey and of night (set with the weather). */
  private fogMix = { overcast: 0, night: 0, gloom: 1 };
  private sunIntensity = 2.2;
  private sunCheck = { t: -Infinity, lit: 1, eased: 1, last: 0 };
  private waterLevel = 0;
  private mode: CameraMode = 'chase';
  private chaseHeading = 0;
  /** Chase camera distance behind the boat (m; the wheel zooms), the heave it follows, and a view blend in progress. */
  private chaseDist = 15;
  private camHeave = 0;
  private scenicT = 0;
  /**
   * The reader's "reduce motion" setting (review GR-4): a level horizon in every view, no wave heave on the camera,
   * cuts instead of blends between views, and the scenic view holds still instead of circling.
   */
  private reducedMotion = false;
  /** How painted surfaces are drawn on this graphics card (gpuCheck.ts), and the measurements made. */
  private materialFix: MaterialFix = 'none';
  private readonly lambertCache = new WeakMap<THREE.Material, THREE.Material>();
  readonly materialChecks: MaterialCheck[] = [];
  private readonly motionQuery = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : undefined;
  private readonly onMotionPref = () => {
    this.reducedMotion = !!this.motionQuery?.matches;
    if (this.reducedMotion) this.blend = undefined;
    // Flags still follow the wind; their flutter is cut (flagMotion.ts).
    setFlagMotionReduced(this.reducedMotion);
  };
  private blend?: { p: THREE.Vector3; q: THREE.Quaternion; t: number };
  private readonly ride: WaveRide = { heave: 0, pitch: 0, roll: 0 };
  private readonly rideTarget: WaveRide = { heave: 0, pitch: 0, roll: 0 };
  private rideStarted = false;
  private lastWind = { tws: -1, twd: -1, wat: false };
  private crewSide = 1;
  private dart?: DartScene;
  /** Helm view: where the head is turned (rad, yaw > 0 to starboard, pitch > 0 up) and the zoom. */
  private helmLook = { yaw: 0, pitch: 0 };
  /** The helm's eye in the boat's frame at the last frame (review #15; tests read it). */
  readonly helmEyeLocal = new THREE.Vector3();
  /** The eye as the reduced-motion helm view holds it (it follows helmEyeLocal smoothly). */
  private helmEyeSteady?: THREE.Vector3;
  private helmFov = HELM_FOV;
  /** The widest the helm view zooms out to (deg): Settings → helm view (review #15). */
  private helmFovMax = HELM_FOV;
  private dragLook?: { x: number; y: number };
  /** Drone: carry the view along with the boat (otherwise it stays where it was flown). */
  droneFollow = false;
  private lastBoat = new THREE.Vector3();
  private course?: CourseScene;
  private depthAt?: (n: number, e: number) => number;
  private readonly fleet: FleetView;
  showForces = false;
  /** What flies at the player's masthead (review #4: a setting), kept across a rebuild of the boat. */
  private indicator: { type: IndicatorType; tabDeg: number } = { type: 'burgee', tabDeg: 30 };
  /**
   * Look up at the masthead (review #1): held (`lookUpOn`) the view eases to look up the mast from the cockpit, and back
   * on release; `lookUp` is how far it has gone (0 … 1). The pose the view had before is restored at the next frame,
   * so the orbit view's own controls never see the borrowed pose.
   */
  private lookUpOn = false;
  private lookUp = 0;
  private lookUpBase?: { p: THREE.Vector3; q: THREE.Quaternion; fov: number };
  /**
   * The part of the screen the interface leaves clear (CSS px from the top): the masthead is kept below `top` and the
   * hull above `bottom` in the chase view (review #3). Set by the interface as its layout changes.
   */
  private safe = { top: 0, bottom: Infinity };
  /** The chase framing in use (eased): the look-at height above the water and the distance behind. */
  private chaseFrame?: { lookH: number; dist: number };
  /** Labels hidden this frame because they lay over the masthead, and the masthead's box on screen (CSS px). */
  private labelsHidden: THREE.Sprite[] = [];
  private mastBox?: { l: number; t: number; r: number; b: number; x: number; y: number };
  private readonly mastScratch = new THREE.Vector3();

  constructor(container: HTMLElement, params: BoatParams) {
    this.onMotionPref();
    this.motionQuery?.addEventListener('change', this.onMotionPref);
    // Stencil: boats mark their decks so the sea is not drawn inside the hulls (squibModel.ts, water.ts).
    // The finish (tone curve, wet line, matt surfaces, shade): three.js's chunks patched before anything is compiled.
    installFinish();
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', stencil: true });
    this.graphics = loadGraphics(rendererName(this.renderer));
    // A fix found for this graphics card on an earlier visit (gpuCheck.ts): applied before anything is drawn.
    const fix = loadFix(rendererName(this.renderer));
    if (fix && fix !== 'none') this.materialFix = fix;
    this.renderer.setPixelRatio(pixelRatioFor(this.graphics, window.devicePixelRatio));
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    // The softer-toed ACES curve, then today's grade (finish.ts TODAY_GRADE).
    this.renderer.toneMapping = THREE.CustomToneMapping;
    this.renderer.toneMappingExposure = 0.9;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    container.appendChild(this.renderer.domElement);
    // The browser may take the GPU context away (memory pressure, a backgrounded tab on a phone, a driver
    // reset): three.js stops drawing and rebuilds its GPU state when the context comes back (review GR-3).
    this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.onContextRestored);

    this.camera = new THREE.PerspectiveCamera(55, container.clientWidth / container.clientHeight, NEAR_M, 25000);
    this.camera.position.set(0, 6, 16);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enabled = false;
    this.controls.maxPolarAngle = Math.PI * 0.49;
    this.controls.minDistance = 4;
    this.controls.maxDistance = 400;
    // Drone panning moves across the map (not the screen), as a map does.
    this.controls.screenSpacePanning = false;
    this.listenForHelmLook(this.renderer.domElement);
    this.listenForLabelReveal(this.renderer.domElement);

    // Sky and lighting (setWeather moves the sun and changes them with the weather)
    const sunDir = this.sunDir;
    // The physically based sky (physicalSky.ts): its first table is made now, for the default sun and a clear day.
    const sky = new PhysicalSky(SKY_E);
    this.skyInput.sunDir.copy(sunDir);
    sky.set(this.skyInput, true);
    this.scene.add(sky.mesh);
    this.skyMesh = sky;
    this.pmrem = new THREE.PMREMGenerator(this.renderer);
    this.rebuildEnvironment();
    this.scene.fog = new THREE.FogExp2(FOG.clone(), FOG_DENSITY);
    this.scene.add(this.clouds.mesh, this.rain.lines, this.lightning.group);

    this.hemi = new THREE.HemisphereLight(0xcfe3f5, 0x31505a, 0.6);
    this.scene.add(this.hemi);
    this.sun = new SunLight(this.scene, this.camera, shadowQuality(this.renderer, this.graphics.scenery), this.graphics.shadows === 'fine' ? 4096 : 2048);
    this.shadowsBuilt = this.graphics.shadows;
    this.sun.set(sunDir, 2.2, new THREE.Color(0xfff3e0));

    this.water = new Water(sunDir, FOG, FOG_DENSITY);
    this.scene.add(this.water.mesh, this.water.farMesh);
    this.water.setDetail(this.graphics.water);
    this.water.setEnv(this.envMap ?? null);

    this.boat = new SquibModel(params);
    this.boatRoot.add(this.boat.group);
    this.scene.add(this.boatRoot);

    this.wake = new WakeTrail(this.water.seaUniforms);
    this.hullFoam = new HullFoam(this.water.seaUniforms);
    this.spray = new BowSpray();
    this.scene.add(this.wake.mesh, this.hullFoam.mesh, this.spray.points, this.spindrift.points);

    this.fleet = new FleetView(params);
    this.fleet.sea = this.water.seaUniforms;
    this.scene.add(this.fleet.group);
    this.applyGraphics(this.graphics);

    this.arrows = new ForceArrows();
    this.boat.group.add(this.arrows.bodyGroup);
    this.scene.add(this.arrows.worldGroup);
    this.scene.add(this.teaching.group);
    this.scene.add(this.gustOutlines.group);

    // Reference floats (lobster-pot buoys) on a jittered grid around the boat: visual motion cues only.
    const floatGeo = new THREE.SphereGeometry(0.22, 12, 8);
    floatGeo.scale(1, 0.8, 1);
    this.floats = new THREE.InstancedMesh(floatGeo, new THREE.MeshStandardMaterial({ color: 0xf2a516, roughness: 0.5 }), MAX_FLOATS);
    this.floats.frustumCulled = false;
    this.scene.add(this.floats);
  }

  /** Build the user's boat as another Squib type (data/boats/squib/variants.json). */
  /** The user's Squib type, and who helms her (drawn as a man or a woman; visual only). */
  setBoatType(type: SquibTypeId, params: BoatParams, helm: CrewBuild = 'male'): void {
    if (this.boat.type === type && this.boat.helmBuild === helm) return;
    this.boat.group.remove(this.arrows.bodyGroup);
    this.boatRoot.remove(this.boat.group);
    disposeObject(this.boat.group);
    this.boat = new SquibModel(params, { type, helm });
    this.boatRoot.add(this.boat.group);
    this.boat.group.add(this.arrows.bodyGroup);
    this.boat.setIndicator(this.indicator.type, this.indicator.tabDeg);
    this.boat.setSpinnakerColours(SPINNAKER_COLOURS[this.spinColours].panels);
  }

  private spinColours: SpinnakerColourId = DEFAULT_SPINNAKER_COLOURS;

  /** The player's spinnaker colours (Settings). */
  setSpinnakerColours(id: SpinnakerColourId): void {
    this.spinColours = id;
    this.boat.setSpinnakerColours(SPINNAKER_COLOURS[id].panels);
  }

  /** What flies at the masthead of the player's boat: the RDYC burgee or a masthead vane (review #4). */
  setIndicator(type: IndicatorType, tabDeg: number): void {
    this.indicator = { type, tabDeg };
    this.boat.setIndicator(type, tabDeg);
  }

  /** Hold (true) or let go of (false) "look up" at the masthead (review #1). */
  setLookUp(on: boolean): void {
    this.lookUpOn = on;
  }

  /** How far the view is looking up at the masthead (0 … 1; tests). */
  get lookUpAmount(): number {
    return this.lookUp;
  }

  /** The part of the screen the interface leaves clear (CSS px from the top): see `safe`. */
  setSafeArea(top: number, bottom: number): void {
    this.safe = { top: Math.max(0, top), bottom: bottom > 0 ? bottom : Infinity };
  }

  /** Where the masthead was drawn last frame (CSS px), with the box kept clear round it; undefined behind the camera. */
  get mastheadScreen(): { x: number; y: number; l: number; t: number; r: number; b: number } | undefined {
    return this.mastBox;
  }

  /** Labels hidden at the last frame because they lay over the masthead (tests). */
  get labelsHiddenForMasthead(): number {
    return this.labelsHidden.length;
  }

  /** Show the River Dart (or remove it with undefined). `depthAt` keeps the motion-cue floats in the water. */
  /** New conditions: the sea's field is filled afresh at the next frame (not after its next refresh). */
  resetSea(): void {
    this.water.resetField();
    // New conditions: the surfaces as wet as the weather leaves them, not drying or wetting from the last run's.
    this.wetAt = NaN;
  }

  setDart(dart: DartScene | undefined, depthAt?: (n: number, e: number) => number): void {
    if (this.dart) this.scene.remove(this.dart.fixed, this.dart.floating, this.dart.labels);
    this.dart = dart;
    this.depthAt = dart ? depthAt : undefined;
    if (dart) this.scene.add(dart.fixed, dart.floating, dart.labels);
    // The vessels float on the drawn sea and trail their wakes into the wake map.
    dart?.setWaterHeight((x, z) => this.water.heightAt(x, z));
    dart?.setWakeMap(this.wakeMap, this.wakeMap ? this.water.seaUniforms : undefined);
    this.water.setMask(dart?.waterMask);
    this.water.setBed(dart?.bed);
    this.water.setSeaward(dart?.seaward);
    this.water.setSurf(dart?.surf);
    this.applyStreamMap();
    if (dart) {
      const size = this.renderer.getDrawingBufferSize(new THREE.Vector2());
      dart.setSprayViewport(size.y, this.camera.fov);
      dart.setDetailScale(detailScale(this.graphics));
    }
    this.baseFogDensity = dart ? FOG_DENSITY_DART : FOG_DENSITY;
    this.applyWeather();
  }

  /** Sky, light, fog and rain for the weather and the time of day (visual only; call about once a second). */
  setWeather(w: SceneWeather): void {
    this.weather = w;
    this.applyWeather();
  }

  private rebuildEnvironment(): void {
    const skyScene = new THREE.Scene();
    skyScene.add(this.skyMesh.mesh.clone());
    // The clouds too, so an overcast sky is reflected grey and fair-weather cumulus shows in the water (the dome
    // scaled inside the map's far plane; its shader reads only the direction).
    if (this.clouds.wanted) {
      const c = this.clouds.mesh.clone();
      c.visible = true;
      c.position.set(0, 0, 0);
      c.scale.setScalar(0.01);
      skyScene.add(c);
    }
    // The sky's light without the sun's disc: the sun is the directional light. With the disc in it, the image
    // lighting counted the sun a second time, many times over, and washed every colour out to pastel.
    this.skyMesh.showSun = false;
    this.skyMesh.setBalance(...ENV_BALANCE);
    const old = this.envMap;
    this.envMap = this.pmrem.fromScene(skyScene, 0.02).texture;
    this.skyMesh.showSun = true;
    this.skyMesh.setBalance(1, 1, 1);
    this.scene.environment = this.materialFix === 'no-reflections' ? null : this.envMap;
    // The water reflects the same sky (so a golden or grey sky shows in it); set before the old map goes.
    this.water?.setEnv(this.envMap);
    old?.dispose();
    const gen = ++this.horizonGen;
    readHorizon(this.renderer, this.envMap)
      ?.then((h) => {
        // A later rebuild's colours win over an earlier one still in flight.
        if (gen !== this.horizonGen) return;
        this.horizon = h;
        if (this.graphics.atmosphere) this.updateFogColour();
      })
      .catch(() => undefined);
  }

  private horizonGen = 0;

  /**
   * A thunderstorm's lightning (lightning.ts): the strikes now, their flash on the clouds, the light and the water,
   * and their thunder queued for the sound (takeStrikes).
   */
  private applyLightning(time: number): void {
    const sky = this.weather?.sky;
    const rate = sky?.lightningPerMin ?? 0;
    if (!rate && !this.lightning.level) return;
    const fresh = this.lightning.update(time, rate, this.camera, sky?.visibilityM ?? 20000, this.reducedMotion);
    for (const s of fresh) if (this.strikes.length < 8) this.strikes.push(s);
    const f = this.lightning.level;
    this.clouds.setFlash(this.lightning.direction, f);
    this.volumetric?.setFlash(this.lightning.direction, f);
    this.water.setFlash(0.5 * f);
    // The scene lit by the flash: the hemisphere light (always present, so no shader is rebuilt) for a moment.
    this.hemi.intensity = this.hemiBase.intensity + 1.6 * f;
    this.hemi.color.copy(this.hemiBase.color).lerp(FLASH_COLOUR, Math.min(1, 2 * f));
  }

  /** The lightning strikes since the last call, for their thunder (lightning.ts thunderDelay). */
  takeStrikes(): Strike[] {
    return this.strikes.splice(0);
  }

  private applyWeather(): void {
    const fog = this.scene.fog as THREE.FogExp2;
    const w = this.weather;
    if (!w) {
      fog.density = this.baseFogDensity;
      this.water.setFog(this.baseFogDensity);
      return;
    }
    const DEG = Math.PI / 180;
    const { cloud, lowCloud, visibilityM, rainMmH } = w.sky;
    const day = daylight(w.sunElevationDeg);
    this.dart?.setDaylight(day);
    sunVector(w.sunElevationDeg * DEG, w.sunAzimuthDeg * DEG, this.sunDir);
    // The sky (physicalSky.ts): the sun, the haze (from the visibility) and the camera's height. A large change (a new
    // scenario, a jump in the time) is made at once; the sun's slow movement over the next frames.
    const jump = !(Math.abs(w.sunElevationDeg - this.skyFor.el) < 5) || !(Math.abs(Math.log(visibilityM / this.skyFor.vis)) < 0.7);
    this.skyInput.sunDir.copy(this.sunDir);
    this.skyInput.visibilityM = visibilityM;
    this.skyInput.cameraHeightM = this.camera.position.y;
    this.skyMesh.set(this.skyInput, jump);
    if (jump) this.skyFor = { el: w.sunElevationDeg, vis: visibilityM };
    // Direct sun: the air's transmittance towards it from the camera (reddened and dimmed near the horizon, nothing
    // once it has set), relative to a clear noon's, then dimmed by cloud (low cloud most).
    const T = this.skyMesh.sunTransmittance(Math.max(0.001, this.camera.position.y / 1000), this.sunT);
    const lum = luminance(T);
    const clearSun = lum / SUN_T_NOON;
    const sunVis = clearSun * Math.max(0, 1 - 0.75 * cloud - 0.2 * lowCloud);
    sunColour(T, SUN_COLOUR);
    this.sunIntensity = 3.5 * sunVis;
    this.sun.set(this.sunDir, this.sunIntensity, SUN_COLOUR);
    // The sun's disc on the dome: in its colour, dimmer and redder as it sets (a bright disc is white once tone-mapped;
    // a low sun is still far brighter than the sky round it, hence the compressed scale).
    const disc = 40 * Math.min(1, Math.pow(clearSun, 0.4)) * Math.max(0, 1 - 0.9 * cloud);
    this.skyMesh.setSunDisc(SUN_COLOUR.r * disc, SUN_COLOUR.g * disc, SUN_COLOUR.b * disc);
    // Night: the night air's glow and the stars, from the end of civil twilight.
    this.skyMesh.setNight(1 - smooth01((w.sunElevationDeg + 10) / 6), 1 - cloud);
    // The sky's light on a level surface, as a share of a clear noon's: it fades through the dusk, and is bluer then.
    const irr = this.skyMesh.irradiance;
    const skyLight = luminance(irr) / SKY_IRR_NOON;
    // The sky's light comes partly from the environment map (reflections, a little fill) and partly from the
    // hemisphere light, nearly neutral above and olive below (light thrown back by the woods and fields).
    // Matched by eye to the owner's photographs of the harbour (photo round): with the blue sky dome as most
    // of the fill, white render read blue-grey and slate read navy; in the photographs whites are neutral. The
    // physical sky tints it only by how far its colour has moved from noon's (bluer at dusk), half way.
    // Under a thunderstorm's towering cloud the day is darker still (about half an overcast's light, E).
    const storm = Math.min(1, (w.sky.lightningPerMin ?? 0) / 4);
    const gloom = 1 - 0.5 * storm;
    this.hemi.intensity = (0.03 + 0.35 * Math.min(1.2, skyLight)) * (1 + 0.6 * cloud) * gloom;
    const tint = skyTint(irr);
    this.hemi.color.setRGB((0.97 - 0.3 * cloud) * tint[0], (0.96 - 0.3 * cloud) * tint[1], (0.93 - 0.26 * cloud) * tint[2]);
    this.hemi.groundColor.setRGB(0.3, 0.29, 0.2);
    this.hemiBase.intensity = this.hemi.intensity;
    this.hemiBase.color.copy(this.hemi.color);
    // The sky's share through the environment map: on a clear day about a tenth of the sun's on open ground. The map
    // is the sky itself, so it darkens through the dusk of its own accord.
    this.scene.environmentIntensity = (ENV_GAIN * (0.2 * (1 - 0.3 * cloud) + 0.12 * cloud) * gloom) / SKY_GAIN;
    // Fog: the visibility (σ = 3.912 / V; exp² fog reaches 98% at V when d = 1.978 / V), never thinner than
    // the scene's own haze; grey under cloud, dark at night.
    const density = Math.max(this.baseFogDensity, 1.978 / Math.max(visibilityM, 50));
    fog.density = density;
    this.fogMix = { overcast: Math.min(1, cloud * 0.9 + (visibilityM < 3000 ? 0.3 : 0)), night: 1 - (0.03 + 0.97 * day), gloom };
    this.updateFogColour();
    this.water.setSky({ sunDir: this.sunDir, fogColor: fog.color, fogDensity: density, cloud, day, glint: Math.max(0, sunVis), sunColor: SUN_COLOUR, gloom });
    const light = this.water.light;
    this.wake.setLight(light);
    this.hullFoam.setLight(light);
    this.spray.setLight(light);
    this.spindrift.setLight(light);
    this.fleet.setLight(light);
    this.rain.setRate(rainMmH);
    // Wet surfaces: through in a couple of minutes of rain, dry over half an hour; a new run (or a seek) starts as
    // the weather has left them.
    const wdt = this.clock - this.wetAt;
    this.wetness = wetnessAfter(wdt >= 0 && wdt < 120 ? this.wetness : 0, rainMmH, visibilityM, wdt >= 0 && wdt < 120 ? wdt : Infinity);
    this.wetAt = this.clock;
    WET.uWet.value = this.wetness;
    this.water.setRain(rainMmH);
    // Exposure: darker at night; through the dusk the picture brightens as the light fades (as a camera's or the
    // eye's would, in part), from the clear sky's light so cloud keeps its own tuned look (E). While the sun is up the
    // picture keeps the day's exposure, so a low sun stays bright and gold against the land it leaves in shadow (the
    // golden hour); the brightening comes in as it sets (from 6° up to 2° down, E).
    const level = 0.85 * clearSun * Math.max(0, this.sunDir.y) / Math.sin(38 * DEG) + 0.15 * skyLight;
    const adapt = Math.min(6, Math.max(1, Math.pow(1 / Math.max(level, 1e-4), 0.5)));
    const dusk = smooth01((w.sunElevationDeg + 10) / 6) * smooth01((6 - w.sunElevationDeg) / 8);
    this.renderer.toneMappingExposure = 0.9 * (0.75 + 0.25 * day) * (1 + (adapt - 1) * dusk);
    // The clouds: lit by the sun at their own height (still lit for a while after it has set at the sea, and
    // coloured by the longer path through the air) and by the sky.
    const Tc = this.skyMesh.sunTransmittance(CLOUD_KM, this.cloudT);
    const cloudColour = sunColour(Tc, CLOUD_SUN);
    const cloudWarm = Math.min(1, Math.max(0, (Tc[0]! - Tc[2]!) / Math.max(Tc[0]!, 1e-9) - 0.25) / 0.6);
    // The dome is drawn as displayed (not tone-mapped), so it takes the dusk's exposure here.
    const cloudLight = Math.min(1, Math.sqrt(0.8 * luminance(Tc) / SUN_T_NOON + 0.2 * skyLight) * (1 + (adapt - 1) * dusk)) * (1 - 0.55 * storm);
    this.clouds.set(cloud, lowCloud, Math.max(cloudLight, 0.04 * day), this.sunDir, fog.color, Math.min(1, Math.max(0, (6000 - visibilityM) / 5000)), cloudColour, cloudWarm);
    this.cloudCover = cloud;
    this.paneCloud = [cloud, lowCloud];
    this.setPaneSky(cloud, lowCloud, irr, fog.color);
    this.volumetric?.set({
      cover: cloud,
      low: lowCloud,
      storm,
      sunDir: this.sunDir,
      sunTransmittance: Tc,
      skyIrradiance: this.skyMesh.irradiance,
      gain: SKY_E,
      hazePerKm: mieExtinction(visibilityM),
      night: 1 - day,
    });
    // The environment (reflections, image lighting) follows the sky: rebuilt when a new sky has been drawn (the
    // frame loop) or the cloud has changed noticeably; it costs a few ms.
    if (jump || !(Math.abs(cloud - this.envFor.cloud) < 0.15)) {
      this.rebuildEnvironment();
      this.envFor = { el: w.sunElevationDeg, cloud };
    }
  }

  /**
   * SailSim: the sky as the town's window panes mirror it, and how wet the town stands (Gull Britannia's patina.ts, read
   * by the facade shader, fabric/facade.ts). Taken from the drawn sky (physicalSky.ts), so a pane shows the sky's own
   * colours at sunrise and sunset; under a closed low cloud, the fog's grey.
   */
  private setPaneSky(cloud: number, lowCloud: number, irr: Float64Array, fogColour: THREE.Color): void {
    const P = this.paneSky;
    const sky = this.skyMesh;
    const el = Math.asin(Math.max(-1, Math.min(1, this.sunDir.y)));
    sky.radiance(0, Math.PI / 2, P.zen);
    sky.radiance(Math.PI, 0.03, P.away);
    sky.radiance(0, 0.03, P.toward);
    const low: [number, number, number] = [0, 0, 0];
    sky.radiance(0.05, Math.max(0.01, Math.min(0.2, el)), low);
    for (let k = 0; k < 3; k++) P.glow[k] = Math.max(0, low[k]! - P.toward[k]!);
    // A closed low cloud is a lid: the panes show its grey all over (E: from cloud over 0.8, as Gull Britannia).
    const lid = cloud > 0.8 ? Math.min(1, Math.max(0, (lowCloud - 0.4) / 0.4)) : 0;
    const grey = [fogColour.r, fogColour.g, fogColour.b];
    const sunCol = [SUN_COLOUR.r, SUN_COLOUR.g, SUN_COLOUR.b] as const;
    const sun = this.sunIntensity;
    for (let k = 0; k < 3; k++) {
      const overcast = Math.max(cloud * 0.6, lid);
      P.zen[k] = P.zen[k]! + (grey[k]! * 1.1 - P.zen[k]!) * overcast;
      P.away[k] = P.away[k]! + (grey[k]! * 1.2 - P.away[k]!) * overcast;
      P.toward[k] = P.toward[k]! + (grey[k]! * 1.3 - P.toward[k]!) * overcast;
      P.glow[k] = P.glow[k]! * (1 - 0.92 * lid);
      P.sunCol[k] = sunCol[k]!;
      P.skyE[k] = irr[k]! * SKY_E;
      // The ground as the panes see it below the horizon: what the sun and sky light, thrown back (E: albedo 0.15).
      P.ground[k] = (0.15 * (sun * Math.max(0, this.sunDir.y) * sunCol[k]! + P.skyE[k]!)) / Math.PI;
      P.cloudLit[k] = (sun * sunCol[k]! * 0.82) / Math.PI + 0.35 * (P.away[k]! + P.zen[k]!);
    }
    P.sun = sun;
    P.lid = lid;
    setPatina(P, cloud, this.sunDir, Math.min(1, this.wetness));
  }

  /**
   * The haze's colour: with the atmosphere on, the sky's own colour at the horizon in the direction the camera
   * looks (warm towards a low sun, blue-grey away from it), so distant hills fade into the sky behind them;
   * otherwise a fixed pale blue-grey. Then greyed under cloud and in mist, and darkened at night.
   */
  private updateFogColour(): void {
    const fog = this.scene.fog as THREE.FogExp2;
    const h = this.graphics.atmosphere ? this.horizon : null;
    if (h) {
      const d = new THREE.Vector3();
      this.camera.getWorldDirection(d);
      const az = Math.atan2(d.x, -d.z);
      // Average over the view (±30°), as the haze across the picture.
      let r = 0;
      let g = 0;
      let b = 0;
      let wsum = 0;
      for (let k = -2; k <= 2; k++) {
        const a = az + (k * 15 * Math.PI) / 180;
        const f = (((a / (2 * Math.PI)) % 1) + 1) % 1 * 16;
        const i0 = Math.floor(f) % 16;
        const i1 = (i0 + 1) % 16;
        const t = f - Math.floor(f);
        const w = 1 - Math.abs(k) * 0.2;
        r += w * (h[i0 * 3]! * (1 - t) + h[i1 * 3]! * t);
        g += w * (h[i0 * 3 + 1]! * (1 - t) + h[i1 * 3 + 1]! * t);
        b += w * (h[i0 * 3 + 2]! * (1 - t) + h[i1 * 3 + 2]! * t);
        wsum += w;
      }
      fog.color.setRGB(r / wsum, g / wsum, b / wsum, THREE.SRGBColorSpace);
    } else fog.color.copy(FOG);
    fog.color.lerp(FOG_OVERCAST, this.fogMix.overcast).lerp(NIGHT, this.fogMix.night).multiplyScalar(this.fogMix.gloom);
    // Puddles mirror the sky low over the far side, about the haze's colour (materialFx.ts; the fog is laid on after
    // the tone mapping, so lifted to stand before it, E).
    WET.uWetSky.value.copy(fog.color).multiplyScalar(0.75);
    this.water.setFogColour(fog.color);
    this.clouds.setFogColour(fog.color);
  }

  /**
   * The sun as translucent sails see it (materialFx.ts): its direction in view space, and its light, faded out
   * while the hills stand between the boat and the sun (a ray over the terrain, four times a second).
   */
  private updateSunThrough(time: number): void {
    const b = this.boatRoot.position;
    if (this.dart && time - this.sunCheck.t > 0.25) {
      this.sunCheck.t = time;
      const s = this.sunDir;
      let lit = s.y > 0 ? 1 : 0;
      for (let d = 20; lit && d < 2500; d += d < 200 ? 20 : 60) {
        const x = b.x + s.x * d;
        const z = b.z + s.z * d;
        if (this.dart.groundAt(x, -z) - this.waterLevel > b.y + 3 + s.y * d) lit = 0;
      }
      this.sunCheck.lit = lit;
    } else if (!this.dart) this.sunCheck.lit = this.sunDir.y > 0 ? 1 : 0;
    // Ease over a second, as a shadow edge passes.
    this.sunCheck.eased += (this.sunCheck.lit - this.sunCheck.eased) * Math.min(1, 4 * Math.max(0, time - this.sunCheck.last));
    this.sunCheck.last = time;
    SUN_THROUGH.uSunDirView.value.copy(this.sunDir).transformDirection(this.camera.matrixWorldInverse);
    SUN_THROUGH.uSunLight.value.copy(SUN_COLOUR).multiplyScalar(this.sunIntensity * this.sunCheck.eased);
  }

  /** Show a course (marks, lines), replacing any previous one; undefined removes it. */
  setCourse(r: ResolvedCourse | undefined, course: Course | undefined, realMarks: readonly { n: number; e: number }[] = []): void {
    if (this.course) {
      this.scene.remove(this.course.group);
      disposeObject(this.course.group);
    }
    this.course = r && course ? new CourseScene(r, course, realMarks) : undefined;
    if (this.course) this.scene.add(this.course.group);
    // The start line, committee boat end first (the end whose mark is the committee boat; else the second end,
    // as the practice courses lay it).
    if (r && course) {
      const kindOf = (id: string) => course.marks.find((m) => m.id === id)?.kind;
      const [a, b] = r.start;
      this.startLine = kindOf(course.start.ends[0]) === 'committee-boat' ? [a, b] : [b, a];
    } else this.startLine = undefined;
    if (!this.startLine && this.mode === 'line') this.setCameraMode('chase');
  }

  /** The start line (committee boat end first), when there is a course: for the start-line view. */
  private startLine?: [{ n: number; e: number }, { n: number; e: number }];

  get hasStartLine(): boolean {
    return !!this.startLine;
  }

  /** The other boats to draw (id, sail-number label, hull colour); an empty list removes them. */
  setFleet(list: FleetBoatLook[]): void {
    this.fleet.setBoats(list);
  }

  setCameraMode(mode: CameraMode): void {
    const was = this.mode;
    this.mode = mode;
    // Blend from the old view to the new one (not into the orbit and drone views, which the mouse flies).
    this.blend = !this.reducedMotion && was !== mode && mode !== 'orbit' && mode !== 'drone' && was !== 'free' ? { p: this.camera.position.clone(), q: this.camera.quaternion.clone(), t: 0 } : undefined;
    this.controls.enabled = mode === 'orbit' || mode === 'drone';
    this.controls.enablePan = mode === 'drone';
    this.controls.minDistance = mode === 'drone' ? 10 : 4;
    this.controls.maxDistance = mode === 'drone' ? DRONE_MAX_DISTANCE : 400;
    this.controls.maxPolarAngle = mode === 'drone' ? Math.PI * 0.495 : Math.PI * 0.49;
    if (mode === 'orbit') {
      this.controls.target.copy(this.boatRoot.position).add(new THREE.Vector3(0, 2, 0));
      this.camera.position.copy(this.boatRoot.position).add(new THREE.Vector3(10, 7, 12));
    } else if (mode === 'drone' && was !== 'drone') {
      // Take off behind the boat, looking down at it.
      const back = new THREE.Vector3(-Math.sin(this.chaseHeading), 0, Math.cos(this.chaseHeading));
      this.controls.target.copy(this.boatRoot.position);
      this.camera.position.copy(this.boatRoot.position).addScaledVector(back, DRONE_START.back).add(new THREE.Vector3(0, DRONE_START.up, 0));
    }
    if (mode !== 'helm') {
      this.helmLook = { yaw: 0, pitch: 0 };
      this.helmFov = this.helmFovMax;
    }
    this.lastBoat.copy(this.boatRoot.position);
    this.setFov(mode === 'helm' ? this.helmFov : mode === 'scenic' ? SCENIC_FOV : FOV);
  }

  /** Drone: fly back to the boat, keeping the height and angle the view had. */
  centreDrone(): void {
    if (this.mode !== 'drone') return;
    const offset = new THREE.Vector3().subVectors(this.camera.position, this.controls.target);
    this.controls.target.copy(this.boatRoot.position);
    this.camera.position.copy(this.boatRoot.position).add(offset);
    this.controls.update();
  }

  /** Helm view: look straight ahead again (also a double-click on the view). */
  resetHelmLook(): void {
    this.helmLook = { yaw: 0, pitch: 0 };
    this.helmFov = this.helmFovMax;
    if (this.mode === 'helm') this.setFov(this.helmFov);
  }

  /** Helm view: turn the head by (yaw, pitch) radians, as a drag does. */
  turnHelmLook(dYaw: number, dPitch: number): void {
    this.helmLook = clampHelmLook(this.helmLook.yaw + dYaw, this.helmLook.pitch + dPitch);
  }

  /** The helm view's widest field of view (deg; Settings, review #15): the view opens at it, the wheel zooms in from it. */
  /** "Crew in helm view: faded" (§3.4): the crew drawn see-through in the helm view only. */
  setHelmCrewFaded(on: boolean): void {
    this.helmCrewFaded = on;
  }
  private helmCrewFaded = false;

  setHelmFov(deg: number): void {
    this.helmFovMax = deg;
    this.helmFov = deg;
    if (this.mode === 'helm') this.setFov(this.helmFov);
  }

  /** Where the helm is looking (rad) and the field of view (deg). */
  get helmView(): { yaw: number; pitch: number; fov: number } {
    return { ...this.helmLook, fov: this.helmFov };
  }

  /** The camera's position and target in Three.js coordinates (for tests and screenshots). */
  cameraPose(): { position: [number, number, number]; target: [number, number, number] } {
    const p = this.camera.position;
    const t = this.controls.target;
    return { position: [p.x, p.y, p.z], target: [t.x, t.y, t.z] };
  }

  private setFov(fov: number): void {
    // The near plane as far out as the view allows: the depth buffer's precision at a distance d goes as
    // d² / near, so 0.5 m instead of 0.1 m makes distant surfaces (BRNC at a kilometre) five times easier to tell
    // apart. The helm view needs the tiller and the coaming close to the eye (E: 0.2 m clears them).
    const near = this.mode === 'helm' ? NEAR_HELM_M : NEAR_M;
    if (this.camera.fov === fov && this.camera.near === near) return;
    this.camera.fov = fov;
    this.camera.near = near;
    this.camera.updateProjectionMatrix();
    this.sun?.resize();
  }

  /** The place label the last hover or tap revealed (review #20; tests read it). */
  revealedLabel?: string;

  /** With the place labels off, a mouse resting on a place, or a tap on it, labels it for a few seconds (review #20). */
  private listenForLabelReveal(el: HTMLElement): void {
    let last = 0;
    let down: { x: number; y: number; t: number } | undefined;
    const reveal = (x: number, y: number) => {
      const r = el.getBoundingClientRect();
      const t = this.dart?.revealNear(x - r.left, y - r.top, this.camera, r.width, r.height);
      if (t) this.revealedLabel = t;
    };
    el.addEventListener('pointermove', (ev) => {
      if (ev.pointerType !== 'mouse' || ev.buttons !== 0) return;
      const now = performance.now();
      if (now - last < 120) return;
      last = now;
      reveal(ev.clientX, ev.clientY);
    });
    el.addEventListener('pointerdown', (ev) => {
      down = { x: ev.clientX, y: ev.clientY, t: performance.now() };
    });
    el.addEventListener('pointerup', (ev) => {
      // A tap (a short press that does not drag), from a finger, a pen or a click.
      if (down && Math.hypot(ev.clientX - down.x, ev.clientY - down.y) < 10 && performance.now() - down.t < 400) reveal(ev.clientX, ev.clientY);
      down = undefined;
    });
  }

  /** Helm view: drag to turn the head, double-click to look ahead, the wheel zooms (binoculars). */
  private listenForHelmLook(el: HTMLElement): void {
    el.addEventListener('pointerdown', (ev) => {
      if (this.mode !== 'helm' || ev.button !== 0) return;
      this.dragLook = { x: ev.clientX, y: ev.clientY };
      try {
        el.setPointerCapture(ev.pointerId);
      } catch {
        // Synthetic pointers cannot be captured; dragging still works.
      }
    });
    el.addEventListener('pointermove', (ev) => {
      if (!this.dragLook || this.mode !== 'helm') return;
      // A drag across the whole view turns the head by about the field of view.
      const k = ((this.helmFov * Math.PI) / 180) / Math.max(1, el.clientHeight);
      this.turnHelmLook((ev.clientX - this.dragLook.x) * k, -(ev.clientY - this.dragLook.y) * k);
      this.dragLook = { x: ev.clientX, y: ev.clientY };
    });
    const end = () => (this.dragLook = undefined);
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
    el.addEventListener('dblclick', () => this.mode === 'helm' && this.resetHelmLook());
    el.addEventListener(
      'wheel',
      (ev) => {
        if (this.mode === 'chase' || this.mode === 'scenic') {
          // Chase and scenic: the wheel moves the camera in or out (7 … 45 m behind).
          ev.preventDefault();
          this.chaseDist = Math.max(7, Math.min(45, this.chaseDist * Math.exp(ev.deltaY * 0.001)));
          return;
        }
        if (this.mode !== 'helm') return;
        ev.preventDefault();
        this.helmFov = Math.max(HELM_FOV_MIN, Math.min(this.helmFovMax, this.helmFov * Math.exp(ev.deltaY * 0.001)));
        this.setFov(this.helmFov);
      },
      { passive: false },
    );
  }

  /** Debug and screenshot aid: a fixed viewpoint (three.js coordinates) that does not follow the boat. */
  freeCamera(position: [number, number, number], target: [number, number, number]): void {
    this.mode = 'free';
    this.blend = undefined;
    this.controls.enabled = true;
    this.camera.position.set(...position);
    this.controls.target.set(...target);
    this.controls.update();
  }

  get cameraMode(): CameraMode {
    return this.mode;
  }

  /** Apply graphics settings (the scenery detail and shadow technique take effect on the next load). */
  applyGraphics(g: GraphicsSettings, persist = false): void {
    this.graphics = g;
    if (persist) saveGraphics(g);
    this.resolutionDirty = true;
    this.water.setDetail(g.water);
    this.reflection.quality = g.water === 'high' ? g.reflections : 'off';
    this.water.setReflection(this.reflection.quality === 'off' ? null : this.reflection.target.texture, this.reflection.matrix);
    this.spray.enabled = g.spray;
    this.spindrift.enabled = g.spray;
    this.fleet.foamOn = g.hullFoam;
    this.dart?.setDetailScale(detailScale(g));
    this.applyWakeMap(g.wakeMap ?? 'off');
    if (g.clouds === 'volumetric' && !this.volumetric) {
      this.volumetric = new VolumetricClouds();
      this.scene.add(this.volumetric.composite);
    } else if (g.clouds !== 'volumetric' && this.volumetric) {
      this.scene.remove(this.volumetric.composite);
      this.volumetric.dispose();
      this.volumetric = undefined;
      this.clouds.suppress(false);
    }
    this.waterHigh = g.water === 'high';
    this.applyStreamMap();
    this.applyWeather();
  }

  /** The stream map with the High water on the Dart (its lines are drawn once a whole map is made), else none. */
  private applyStreamMap(): void {
    if (this.waterHigh && this.dart) {
      this.streamMap ??= new StreamMap();
      return;
    }
    this.water.setStreamMap(undefined);
    this.streamMap?.dispose();
    this.streamMap = undefined;
  }

  /** Where the camera's line of sight meets the sea, at most `reach` m ahead (Three.js x, z). */
  private lookPoint(reach: number): { x: number; z: number } {
    const cam = this.camera.position;
    const look = this.camera.getWorldDirection(SCREEN_SCRATCH);
    const ahead = look.y < -0.02 ? Math.min(reach, (Math.max(0, cam.y) / -look.y) * Math.hypot(look.x, look.z)) : reach;
    const flat = Math.hypot(look.x, look.z) || 1;
    return { x: cam.x + (look.x / flat) * ahead, z: cam.z + (look.z / flat) * ahead };
  }

  /** The wake map at the preset's size, or none (each boat's trail drawn as a ribbon, the ferries' as flat Vs). */
  private applyWakeMap(mode: 'off' | 'standard' | 'fine'): void {
    if (mode === 'off' || !WakeMap.supported(this.renderer)) {
      if (this.wakeMap) {
        this.water.setWakeMap(undefined);
        this.fleet.setWakeMap(undefined);
        this.dart?.setWakeMap(undefined, undefined);
        this.wakeMap.dispose();
        this.wakeMap = undefined;
      }
      this.wake.mesh.visible = true;
      return;
    }
    const size = mode === 'fine' ? { texels: 1024, metres: 512 } : { texels: 512, metres: 384 };
    if (this.wakeMap) this.wakeMap.resize(size);
    else {
      this.wakeMap = new WakeMap(this.renderer, size);
      this.wakeMap.add(this.wake);
    }
    this.wake.mesh.visible = false;
    this.water.setWakeMap(this.wakeMap);
    this.fleet.setWakeMap(this.wakeMap);
    this.dart?.setWakeMap(this.wakeMap, this.water.seaUniforms);
  }

  /** The drawing resolution (the preset's, times the dynamic scale) changed and is applied at the next draw. */
  private resolutionDirty = false;

  /**
   * Apply a changed drawing resolution, at the start of a draw. Resizing the canvas empties it, so a resize between
   * two draws showed an empty canvas for a frame. Dynamic resolution steps came just after a frame was drawn, every
   * few seconds on a device near its frame budget, and the screen blinked at each one (owner, 18 Nov 2026). Here the
   * canvas is resized and drawn in the same frame.
   */
  private applyResolution(): void {
    if (!this.resolutionDirty) return;
    this.resolutionDirty = false;
    this.renderer.setPixelRatio(Math.max(0.35, pixelRatioFor(this.graphics, window.devicePixelRatio) * this.dynamicScale));
    const size = this.renderer.getSize(new THREE.Vector2());
    this.renderer.setSize(size.x, size.y, false);
    this.post?.resize();
    this.spray.setViewport(size.y * this.renderer.getPixelRatio(), this.camera.fov);
    this.spindrift.setViewport(size.y * this.renderer.getPixelRatio(), this.camera.fov);
    this.dart?.setSprayViewport(size.y * this.renderer.getPixelRatio(), this.camera.fov);
  }

  /**
   * Where a point on the water (local n, e; 1 m above it) is in the camera's view: x right and y up, each −1…1 across
   * the screen, and whether it is behind the camera (then x and y are mirrored, as a projection gives them).
   */
  screenOf(n: number, e: number): { x: number; y: number; behind: boolean } {
    const behind = SCREEN_SCRATCH.set(e, 1, -n).applyMatrix4(this.camera.matrixWorldInverse).z > 0;
    const v = SCREEN_SCRATCH.set(e, 1, -n).project(this.camera);
    return { x: v.x, y: v.y, behind };
  }

  /** The compass heading the camera looks along (rad, 0 = north, clockwise). */
  get viewHeading(): number {
    const d = this.camera.getWorldDirection(SCREEN_SCRATCH);
    return Math.atan2(d.x, -d.z);
  }

  /**
   * Dynamic resolution (src/render/dynamicResolution.ts): a multiplier on the preset's own resolution, set by the
   * controller while frames are over budget. Pixels only: what is drawn is unchanged.
   */
  dynamicScale = 1;

  setDynamicScale(f: number): void {
    if (Math.abs(f - this.dynamicScale) < 1e-6) return;
    this.dynamicScale = f;
    // Pixels only: nothing else in the graphics settings changed, so the water, reflections and weather are left be.
    this.resolutionDirty = true;
  }

  /**
   * Compile every shader the scene needs now, without blocking (the browser compiles in parallel where it can):
   * the boat, sea, sky and, once added, the river's scene. Resolves when all are ready.
   */
  async warmUp(): Promise<void> {
    if (!this.parallelCompile) return;
    // With the wetness already in (it changes the shaders, which would otherwise compile twice).
    prepareWetness(this.scene);
    const r = this.renderer as THREE.WebGLRenderer & { compileAsync?: (s: THREE.Object3D, c: THREE.Camera) => Promise<unknown> };
    if (typeof r.compileAsync === 'function') await r.compileAsync(this.scene, this.camera);
  }

  /**
   * Whether the browser compiles shaders in parallel (KHR_parallel_shader_compile). Without it, compiling the whole
   * scene up front blocks for longer than compiling what is in view at the first draw (measured under software
   * rendering: the river became sailable at 19.4 s instead of 10.1 s at a ×4 CPU throttle), so warming is skipped.
   */
  get parallelCompile(): boolean {
    return this.renderer.extensions.has('KHR_parallel_shader_compile');
  }

  /** Which sailing cues are drawn this frame (src/render/cueAudit.ts). */
  cueAudit(): CueAudit {
    // The wake through the wake map: the boat's trail is in it, it has points, and the water shown reads the map.
    const inMap = !!this.wakeMap?.has(this.wake) && this.wake.geo.drawRange.count > 0 && this.water.wakeMapOn && this.water.mesh.visible;
    return auditCues(this.scene, this.water.drawnPuffs().length, this.cues?.heel ?? 0, inMap);
  }

  /** Shader programs compiled so far (a rise in a frame means it compiled new ones: a stall the device check reports). */
  get programCount(): number {
    return this.renderer.info.programs?.length ?? 0;
  }

  /** The scenery detail and shadow resolution actually drawn (chosen when the view was built). */
  get sceneryBuilt(): 'high' | 'low' {
    return this.sun.quality;
  }
  readonly shadowsBuilt: GraphicsSettings['shadows'];

  resize(w: number, h: number): void {
    this.spray.setViewport(h * this.renderer.getPixelRatio(), this.camera.fov);
    this.spindrift.setViewport(h * this.renderer.getPixelRatio(), this.camera.fov);
    this.dart?.setSprayViewport(h * this.renderer.getPixelRatio(), this.camera.fov);
    this.renderer.setSize(w, h);
    this.post?.resize();
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.sun.resize();
  }

  /** Draw one frame, interpolating between the last two physics states (alpha in [0, 1]). */
  render(prev: BoatSnapshot, curr: BoatSnapshot, alpha: number, time: number, frameDt: number, env?: SceneEnvironment): void {
    this.applyResolution();
    const n = prev.n + (curr.n - prev.n) * alpha;
    const e = prev.e + (curr.e - prev.e) * alpha;
    const heading = lerpAngle(prev.heading, curr.heading, alpha);
    const heel = prev.heel + (curr.heel - prev.heel) * alpha;
    const [x, , z] = nedToThree(n, e);

    const wat = env?.windAgainstTide ?? false;
    if (Math.abs(curr.twsGround - this.lastWind.tws) > 0.3 || Math.abs(curr.twdGround - this.lastWind.twd) > 0.05 || wat !== this.lastWind.wat) {
      this.water.setWind(curr.twsGround, curr.twdGround);
      this.lastWind = { tws: curr.twsGround, twd: curr.twdGround, wat };
    }
    // The waves at the boats' own time (between the last two physics states), so the sea drawn is the one sailed.
    const waveT = prev.t + (curr.t - prev.t) * alpha;
    this.water.updateWaves(env?.waves?.field, waveT, this.camera.position.x, this.camera.position.z, time);
    const felt = env?.waves?.felt ?? false;

    // The hull floats on the surface over its waterplane: heave and pitch (the physics has neither), and roll unless
    // the physics already rolls her with the waves.
    rideWaves((wx, wz) => this.water.heightAt(wx, wz), x, z, heading, this.rideTarget);
    easeRide(this.ride, this.rideTarget, frameDt, !this.rideStarted);
    this.rideStarted = true;
    const prevPos = this.boatRoot.position.clone();
    // Water inside a damaged hull: she floats lower and trimmed (bow down > 0), and goes under when she sinks.
    const dmg = curr.damage;
    const sink = dmg ? THREE.MathUtils.lerp(prev.damage?.sinkage ?? dmg.sinkage, dmg.sinkage, alpha) : 0;
    const trim = dmg ? THREE.MathUtils.lerp(prev.damage?.trim ?? dmg.trim, dmg.trim, alpha) : 0;
    this.boatRoot.position.set(x, this.ride.heave - sink, z);
    orientBoat(this.boatRoot, heading, heel + (felt ? 0 : this.ride.roll), this.ride.pitch - trim);
    this.boat.setDamage(dmg, frameDt);
    this.boat.setViewDistance(this.camera.position.distanceTo(this.boatRoot.position));
    const moved = prevPos.distanceTo(this.boatRoot.position);

    const mainAngle = lerpAngle(prev.boomMain, curr.boomMain, alpha);
    const jibAngle = lerpAngle(prev.boomJib, curr.boomJib, alpha);
    const f = curr.forces;
    this.boat.update({
      main: { angle: mainAngle, luff: f.main.luff, stall: f.main.stall, fill: sailFill(f.main.aws > 0 ? f.main.awa : curr.awa, mainAngle) },
      jib: { angle: jibAngle, luff: f.jib.luff, stall: f.jib.stall, fill: sailFill(f.jib.aws > 0 ? f.jib.awa : curr.awa, jibAngle) },
      rudder: curr.rudder,
      crewY: curr.crewY,
      crewTo: curr.crewTo,
      time,
      hideHelm: this.mode === 'helm',
      fadeCrew: this.mode === 'helm' && this.helmCrewFaded,
      awa: curr.awa,
      aws: curr.aws,
      heel,
      water: curr.cockpitWater,
      sailsDown: (curr.damage?.rig ?? 0) >= 1,
      // The sails' set follows the physics' controls: flattening, and how far each sheet lets the sail out.
      flatten: curr.input.flatten ?? 0,
      mainEase: sheetEase(curr.mainSheetLimit),
      jibEase: sheetEase(curr.jibSheetLimit),
      spin: curr.spin ? { ...curr.spin, aws: curr.aws } : undefined,
      dt: frameDt,
    });
    this.crewSide = curr.crewY >= 0 ? 1 : -1;

    this.wake.update(this.boatRoot, curr.stw, curr.rudder, time);
    this.hullFoam.mesh.visible = this.graphics.hullFoam;
    if (this.graphics.hullFoam) this.hullFoam.update(x, z, heading, curr.stw, heel);
    // The bow's vertical speed over the waves (pitch and heave of the visual ride).
    const bowY = this.ride.heave + Math.sin(this.ride.pitch) * 2.4;
    this.bowDrop = Number.isFinite(this.bowY) && frameDt > 0 ? (bowY - this.bowY) / frameDt : 0;
    this.bowY = bowY;
    // The cue state for this frame, from the snapshots (src/render/cues.ts); the water's puffs come from it.
    // The wave height the water is drawn with here (wind sea and swell), for the spray cue.
    const seaHere = env?.waves?.field ? this.water.seaAt(x, z) : undefined;
    this.cues = deriveCues(prev, curr, alpha, {
      puffs: env?.puffs ?? [], gustFactor: env?.gustFactor ?? 1, waveHeight: seaHere ? seaHere.hs : 0, bowDrop: this.bowDrop,
      contact: env?.contact, grounding: env?.grounding,
    }, this.cueMemory, this.cues);
    this.updatePuffs(this.cues.puffs, n, e);
    {
      const to = curr.twdGround + Math.PI;
      this.spray.update(this.boatRoot, curr.stw, this.bowDrop, Math.sin(to) * curr.twsGround, -Math.cos(to) * curr.twsGround, frameDt);
      if (env?.waves?.field) this.spindrift.update(this.camera, this.water, Math.sin(to) * curr.twsGround, -Math.cos(to) * curr.twsGround, frameDt);
      else this.spindrift.points.visible = false;
    }
    this.arrows.visible = this.showForces;
    if (this.showForces) this.arrows.update(curr, this.boat.anchors, this.boatRoot.position);
    this.teaching.update(curr, this.boatRoot.position, 0);
    this.gustOutlines.update(this.cues.puffs, n, e, 0);
    this.updateFloats(x, z);
    this.updateCamera(heading, frameDt, moved, heel);

    if (this.graphics.atmosphere && this.horizon) this.updateFogColour();
    this.updateSunThrough(time);
    if (this.materialFix === 'simple-materials') this.simplifyMaterials(this.scene);
    this.sun.update(this.boatRoot.position);
    // Every lit material takes the rain's wetness (new ones as they appear, before any pass first draws them).
    prepareWetness(this.scene);
    this.water.update(time, this.camera, this.renderer.getDrawingBufferSize(this.bufferSize).y);
    // Clouds and rain drift with the wind (Three.js xz direction the air moves to).
    const windTo = curr.twdGround + Math.PI;
    const wx = Math.sin(windTo) * curr.twsGround;
    const wz = -Math.cos(windTo) * curr.twsGround;
    this.clouds.update(this.camera, frameDt, wx, wz);
    this.volumetric?.update(this.renderer, this.camera, frameDt, wx, wz, this.cloudCover);
    this.rain.update(this.camera, frameDt, wx, wz);
    this.clock = time;
    this.applyLightning(time);
    // The sky: a few rows of a new table a frame (the sun has moved, the camera has climbed); the reflections follow.
    this.skyInput.cameraHeightM = this.camera.position.y;
    this.skyMesh.set(this.skyInput);
    if (this.skyMesh.update()) {
      this.rebuildEnvironment();
      // SailSim: the panes mirror the new sky too.
      this.setPaneSky(this.paneCloud[0], this.paneCloud[1], this.skyMesh.irradiance, (this.scene.fog as THREE.FogExp2).color);
    }
    if (this.dart && env?.dart) {
      // The waves' run-up near the camera (the water's swash, src/render/water.ts): the beach stays wet to its top.
      const runUp = env.waves?.field ? 0.4 * this.water.seaAt(this.camera.position.x, this.camera.position.z).hs : 0;
      this.dart.update({ ...env.dart, windAt: env.dart.windAt ?? env.windAt, camera: this.camera, time, runUp });
      this.water.setWaterLevel(env.dart.waterLevel);
      this.waterLevel = env.dart.waterLevel;
      // The waterfront lamps nearest the camera, streaked across the water at night (lamps.ts).
      this.water.setLamps(LAMPS, this.dart.lampsNear(this.camera.position.x, this.camera.position.z, env.dart.waterLevel, LAMPS));
    }
    if (this.course && env?.course) {
      this.course.setWind(curr.twdGround, env.windAt, curr.twsGround);
      if (env.course.committeeHeading) this.course.setCommitteeHeading(env.course.committeeHeading);
      this.course.setLaylines(env.course.laylines);
      this.course.update(env.course.nextLeg, env.course.phase, env.course.showLabels, time, { height: (cx, cz) => this.water.heightAt(cx, cz), dt: frameDt });
    }
    if (env?.fleet && this.fleet.count) this.fleet.update(env.fleet.prev, env.fleet.curr, alpha, time, frameDt, (fx, fz) => this.water.heightAt(fx, fz), env.fleet.showLabels, felt);
    if (this.wakeMap) {
      // Every trail is up to date: draw them into the map, the old one carried by the stream. The map is centred on
      // the water the camera looks at (where its line of sight meets the sea, at most a third of the map ahead), so a
      // high camera looking down the harbour holds the wakes it sees, not those behind it.
      const c = this.lookPoint(this.wakeMap.metres / 3);
      const st = env?.dart?.stream ? env.dart.stream(-c.z, c.x) : { n: 0, e: 0 };
      this.wakeMap.update(c.x, c.z, frameDt, { x: st.e, z: -st.n });
    }
    if (this.streamMap && env?.dart?.stream) {
      // A few rows of the stream a frame; its lines are drawn once the first whole map is made.
      const c = this.lookPoint(STREAM_METRES / 3);
      this.streamMap.update(c.x, c.z, env.dart.stream);
      if (this.streamMap.ready && !this.water.streamMapOn) this.water.setStreamMap(this.streamMap);
    }
    this.drawReflection();
    VIEWPORT.uViewportH.value = this.renderer.getDrawingBufferSize(this.bufferSize).y;
    this.clearMasthead();
    const postKey = [this.graphics.ambientOcclusion ? 'ao' : '', this.graphics.bloom ? 'bloom' : ''].filter(Boolean).join('+');
    if (postKey !== this.postKey) {
      this.post?.dispose();
      this.post = postKey ? new PostPipeline(this.renderer, this.scene, this.camera, { ao: this.graphics.ambientOcclusion, bloom: !!this.graphics.bloom }) : undefined;
      this.postKey = postKey;
    }
    if (this.post) this.post.render(frameDt);
    else this.renderer.render(this.scene, this.camera);
    // Labels hidden for this draw only: each part of the scene sets its labels' visibility again next frame.
    for (const l of this.labelsHidden) l.visible = true;
  }

  /**
   * Keep the masthead clear of labels (review #3): find where it is on the screen and hide, for this draw only, any
   * label whose box comes within a few pixels of it. Labels taken out of the scene are dropped from the registry.
   */
  private clearMasthead(): void {
    this.labelsHidden = [];
    const el = this.renderer.domElement;
    const w = el.clientWidth || this.renderer.getSize(this.bufferSize).x;
    const h = el.clientHeight || this.renderer.getSize(this.bufferSize).y;
    const m = this.boatRoot.localToWorld(this.mastScratch.copy(this.boat.anchors.masthead));
    const v = m.clone().applyMatrix4(this.camera.matrixWorldInverse);
    if (v.z >= 0) {
      this.mastBox = undefined;
      return;
    }
    m.project(this.camera);
    const x = ((m.x + 1) / 2) * w;
    const y = ((1 - m.y) / 2) * h;
    // The burgee or vane streams up to about 0.4 m from the stick in any direction: a box of at least 24 px round it.
    const r = Math.max(24, (0.6 * this.camera.projectionMatrix.elements[5] * h) / 2 / Math.max(1, -v.z));
    this.mastBox = { x, y, l: x - r, t: y - r, r: x + r, b: y + r };
    const scratch = new THREE.Vector3();
    for (const sp of LABEL_SPRITES) {
      if (!sp.parent) {
        if (sp.userData.seenInScene) LABEL_SPRITES.delete(sp);
        continue;
      }
      let o: THREE.Object3D | null = sp;
      let shown = true;
      while (o && o !== this.scene) {
        if (!o.visible) shown = false;
        o = o.parent;
      }
      if (o !== this.scene) continue;
      sp.userData.seenInScene = true;
      if (!shown) continue;
      const box = labelScreenBox(sp, this.camera, w, h, scratch);
      if (box && boxesOverlap(box, this.mastBox, 4)) {
        sp.visible = false;
        this.labelsHidden.push(sp);
      }
    }
  }

  /** The scene mirrored in calm water (reflection.ts), when the settings and the wind allow it. */
  private drawReflection(): void {
    // The reflections keep the cloud layer (the volumetric clouds are marched for the main view's rays only).
    this.clouds.suppress(false);
    const drawn = this.water.reflectionWanted && this.reflection.render(this.renderer, this.scene, this.camera, this.reflectionHidden(), (this.scene.fog as THREE.FogExp2 | null)?.color ?? FOG);
    this.water.reflectionDrawn(drawn);
    this.clouds.suppress(!!this.volumetric?.composite.visible);
  }

  /** What only the main view draws: the water itself and what lies on or over it, and the rain. */
  private reflectionHidden(): THREE.Object3D[] {
    const out: THREE.Object3D[] = [this.water.mesh, this.water.farMesh, this.wake.mesh, this.hullFoam.mesh, this.spray.points, this.spindrift.points, this.rain.lines];
    if (this.volumetric) out.push(this.volumetric.composite);
    if (this.dart) out.push(...this.dart.reflectionSkip());
    return out;
  }

  /** Where the sound is heard (the camera, src/render/audio.ts): its position and which way it looks and is up. */
  listenerPose(): { at: [number, number, number]; forward: [number, number, number]; up: [number, number, number] } {
    const c = this.camera;
    const e = c.matrixWorld.elements;
    // The camera looks down its own −z; its up is its own +y.
    const f = new THREE.Vector3(-e[8]!, -e[9]!, -e[10]!).normalize();
    const u = new THREE.Vector3(e[4]!, e[5]!, e[6]!).normalize();
    return { at: [e[12]!, e[13]!, e[14]!], forward: [f.x, f.y, f.z], up: [u.x, u.y, u.z] };
  }

  /** The graphics card's name, as the browser reports it. */
  get gpuName(): string {
    return rendererName(this.renderer);
  }

  get materialMode(): MaterialFix {
    return this.materialFix;
  }

  /**
   * Draw painted surfaces as built, without the sky's reflections, or with simpler (Lambert) materials (owner
   * review, 4 Nov 2026: painted hulls and marks drew black on the owner's card; gpuCheck.ts).
   */
  setMaterialFix(fix: MaterialFix): void {
    if (fix === this.materialFix) return;
    const was = this.materialFix;
    this.materialFix = fix;
    this.scene.environment = fix === 'no-reflections' ? null : (this.envMap ?? null);
    if (was === 'simple-materials') this.restoreMaterials(this.scene);
    if (fix === 'simple-materials') this.simplifyMaterials(this.scene);
  }

  /** Swap every plain PBR material without a texture for its Lambert copy (shared materials share one copy). */
  private readonly lambertOriginal = new WeakMap<THREE.Material, THREE.Material>();

  private simplifyMaterials(root: THREE.Object3D): void {
    root.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh || Array.isArray(mesh.material)) return;
      const m = mesh.material as THREE.Material;
      if (!(m instanceof THREE.MeshStandardMaterial) || m.map || !this.sun.isPlain(m)) return;
      let l = this.lambertCache.get(m);
      if (!l) {
        l = lambertOf(m);
        // Kept out of userData: three.js copies userData through JSON when a material is cloned.
        this.lambertOriginal.set(l, m);
        this.lambertCache.set(m, l);
      }
      mesh.material = l;
    });
  }

  private restoreMaterials(root: THREE.Object3D): void {
    root.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh || Array.isArray(mesh.material)) return;
      const orig = this.lambertOriginal.get(mesh.material as THREE.Material);
      if (orig) mesh.material = orig;
    });
  }

  /**
   * Measure how this card draws painted surfaces and, when they come out black, find the first fix that works
   * (no reflections, then simple materials) and keep it (gpuCheck.ts). Only in daylight (the measurement needs
   * the sun); returns undefined at night.
   */
  checkMaterials(simulateFault = false): MaterialCheck | undefined {
    if (this.sunIntensity < 0.6) return undefined;
    const name = this.gpuName;
    const label = { none: 'as built', 'no-reflections': 'no reflections', 'simple-materials': 'simple materials' } as const;
    // Each drawing mode is tried on the test spheres alone. The scene itself changes mode at most once, at the end:
    // every change recompiles all its shaders, a pause of seconds on some cards.
    const measure = (fix: MaterialFix) => {
      const prepare = (probes: THREE.Object3D) => {
        if (fix === 'simple-materials') {
          probes.traverse((o) => {
            const mesh = o as THREE.Mesh;
            const m = mesh.material as THREE.Material | undefined;
            if (!mesh.isMesh || !(m instanceof THREE.MeshStandardMaterial) || m.map || !this.sun.isPlain(m)) return;
            mesh.material = lambertOf(m);
            m.dispose();
          });
        }
        this.sun.prepareNow(probes);
      };
      const c = measureMaterials(this.renderer, this.scene, this.sunDir, name, label[fix], prepare, fix === 'no-reflections' ? null : (this.envMap ?? null));
      if (simulateFault && fix === 'none') Object.assign(c, { fault: true, reason: 'simulated fault (test)' });
      this.materialChecks.push(c);
      return c;
    };
    let c = measure(this.materialFix);
    if (!c.fault) return c;
    for (const fix of ['no-reflections', 'simple-materials'] as const) {
      if (fix === this.materialFix) continue;
      const t = measure(fix);
      if (!t.fault) {
        this.setMaterialFix(fix);
        saveFix(name, fix);
        return t;
      }
      c = t;
    }
    // Nothing helped: the scene is left as it is, and the report says so.
    return c;
  }

  private updateCamera(heading: number, dt: number, moved: number, heel = 0): void {
    // The pose borrowed for "look up" last frame is given back first: the views (the orbit's controls above all)
    // carry on from their own.
    if (this.lookUpBase) {
      this.camera.position.copy(this.lookUpBase.p);
      this.camera.quaternion.copy(this.lookUpBase.q);
      this.camera.fov = this.lookUpBase.fov;
      this.camera.updateProjectionMatrix();
      this.lookUpBase = undefined;
    }
    // Follow the boat, but not down when she sinks: never more than half a metre under the sea's surface.
    const b = this.boatRoot.position.clone();
    b.y = Math.max(b.y, this.ride.heave - 0.5);
    const k = 1 - Math.exp(-dt * 2.5);
    this.chaseHeading = lerpAngle(this.chaseHeading, heading, k);
    // The heave the camera follows: a slow average (about 1.5 s) with part of each wave, by the motion setting.
    this.camHeave += (b.y - this.camHeave) * (1 - Math.exp(-dt / 1.5));
    if (moved > 50) this.camHeave = b.y;
    const reduced = this.reducedMotion;
    const motion = reduced ? 0 : this.graphics.cameraMotion;
    const y = followHeave(this.camHeave, b.y, motion);
    // Feel (juniors round): the chase camera eases back a little as a gust arrives and settles a little as the boom
    // crosses, each from the cue state's event and its size, scaled by the camera-motion setting (none at 0 or with
    // reduced motion). At most 1.2 m and 0.25 m (E).
    const fe = cameraFeel(this.feel, this.cues, dt, motion);
    if (this.mode === 'chase') {
      // Framed so the masthead (the wind indicator) lies below the interface at the top and the hull above the
      // console (review #3): tilted up a little, or drawn back, only when the natural framing would hide either.
      const el = this.renderer.domElement;
      const viewH = el.clientHeight || this.renderer.getSize(this.bufferSize).y;
      const want = chaseFraming({
        dist: this.chaseDist,
        lookH: 2.5,
        mastH: this.boat.anchors.masthead.y,
        fovDeg: this.camera.fov,
        viewH,
        topPx: this.safe.top + 30,
        bottomPx: Math.min(viewH - 6, this.safe.bottom - 10),
      });
      const fk = this.chaseFrame && moved < 50 ? 1 - Math.exp(-dt * 3) : 1;
      this.chaseFrame ??= { lookH: want.lookH, dist: want.dist };
      this.chaseFrame.lookH += (want.lookH - this.chaseFrame.lookH) * fk;
      this.chaseFrame.dist += (want.dist - this.chaseFrame.dist) * fk;
      const cf = this.chaseFrame;
      const back = new THREE.Vector3(-Math.sin(this.chaseHeading), 0, Math.cos(this.chaseHeading));
      this.camera.position.set(b.x, y - fe.drop, b.z).addScaledVector(back, cf.dist + fe.back).add(new THREE.Vector3(0, chaseHeight(cf.dist), 0));
      // A little of the heel in the horizon with more camera motion (none at 0: a level horizon).
      const fwd = new THREE.Vector3(Math.sin(this.chaseHeading), 0, -Math.cos(this.chaseHeading));
      this.camera.up.set(0, 1, 0).applyAxisAngle(fwd, -heel * 0.12 * motion);
      this.camera.lookAt(b.x, y + cf.lookH, b.z);
      this.camera.up.set(0, 1, 0);
    } else if (this.mode === 'scenic') {
      // Low and well off, circling slowly: the boat in her setting. Never below the hills' or the water's floor.
      if (!reduced) this.scenicT += dt;
      const sp = scenicPose(this.scenicT);
      const dist = sp.distance * (this.chaseDist / 15);
      let cx = b.x + Math.sin(sp.bearing) * dist;
      let cz = b.z - Math.cos(sp.bearing) * dist;
      let cy = y + sp.height;
      if (this.dart) {
        // Over land: come in closer until over the water, and stay above the ground (heights from the water's
        // surface, which is the scene's zero: the land lies at its height above datum less the tide).
        const ground = (gx: number, gz: number) => this.dart!.groundAt(gx, -gz) - this.waterLevel;
        for (let i = 0; i < 6 && ground(cx, cz) > -0.5; i++) {
          cx = b.x + (cx - b.x) * 0.7;
          cz = b.z + (cz - b.z) * 0.7;
        }
        cy = Math.max(cy, ground(cx, cz) + 2);
      }
      this.camera.position.set(cx, cy, cz);
      this.camera.lookAt(b.x, y + 2.8, b.z);
    } else if (this.mode === 'helm') {
      // The helm's own eye, sitting on the windward side deck aft (review #15): where the helm figure's head is, which
      // is not drawn in this view (the hands, the tiller and the legs are), ducking under the boom as it comes over.
      const side = this.crewSide;
      // With reduced motion the eye follows the heading only: no heel, pitch or wave heave.
      const frame = reduced ? new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -heading) : this.boatRoot.quaternion;
      const base = reduced ? new THREE.Vector3(b.x, y, b.z) : this.boatRoot.position;
      this.boat.helmEye(this.helmEyeLocal);
      // With reduced motion the eye also moves smoothly as the helm shifts on the deck (hiking, tacking): at most
      // 0.5 m/s and under 1 cm a frame, so it never jumps however slowly frames come (review GR-4).
      if (reduced && this.helmEyeSteady) {
        const d = this.helmEyeLocal.clone().sub(this.helmEyeSteady);
        const step = Math.min(0.5 * dt, 0.009);
        if (d.length() > step) d.setLength(step);
        this.helmEyeSteady.add(d);
      } else this.helmEyeSteady = this.helmEyeLocal.clone();
      const eye = this.helmEyeSteady.clone().applyQuaternion(frame).add(base);
      // Awash or sinking, the helm's head stays above the water.
      eye.y = Math.max(eye.y, this.ride.heave + 0.45);
      this.camera.position.copy(eye);
      // Looking where the head is turned (ahead by default), from the boat's frame.
      const [lx, ly, lz] = helmLookDir(this.helmLook.yaw, this.helmLook.pitch);
      const ahead = new THREE.Vector3(side * 0.2 + lx * 25, 0.9 + ly * 25, lz * 25).applyQuaternion(frame).add(base);
      // The horizon tilts with part of the heel, as it does on board: a sailor's head stays nearer upright
      // than the boat (the fraction is a visual choice, E).
      const boatUp = new THREE.Vector3(0, 1, 0).applyQuaternion(this.boatRoot.quaternion);
      this.camera.up.set(0, 1, 0).lerp(boatUp, Math.min(0.8, (HELM_HEEL_FRACTION * motion) / DEFAULT_CAMERA_MOTION)).normalize();
      this.camera.lookAt(ahead);
      this.camera.up.set(0, 1, 0);
    } else if (this.mode === 'line' && this.startLine) {
      // The start-line view (review §8.6): from just outside the committee boat end, looking along the line to
      // the pin, a little above the water, so you can judge whether you are over.
      const [rc, pin] = this.startLine;
      const dn = pin.n - rc.n;
      const de = pin.e - rc.e;
      const len = Math.hypot(dn, de) || 1;
      const eye = new THREE.Vector3(rc.e - (de / len) * 12, 4, -(rc.n - (dn / len) * 12));
      this.camera.position.copy(eye);
      this.camera.up.set(0, 1, 0);
      this.camera.lookAt(pin.e, 1.2, -pin.n);
    } else if (this.mode === 'top') {
      this.camera.position.set(b.x, 48, b.z + 0.01);
      this.camera.up.set(0, 0, -1);
      this.camera.lookAt(b.x, 0, b.z);
      this.camera.up.set(0, 1, 0);
    } else if (this.mode === 'free') {
      this.controls.update();
    } else if (this.mode === 'drone') {
      // Free flight; following carries the view along with the boat.
      if (this.droneFollow && moved < 50) {
        const delta = new THREE.Vector3().subVectors(b, this.lastBoat);
        this.camera.position.add(delta);
        this.controls.target.add(delta);
      }
      this.controls.update();
      // Never into the hills or the water.
      const t = this.controls.target;
      const floor = cameraFloor(this.dart ? this.dart.groundAt(this.camera.position.x, -this.camera.position.z) : 0);
      if (this.camera.position.y < floor) this.camera.position.y = floor;
      if (this.dart) t.y = Math.max(0, Math.min(t.y, this.dart.groundAt(t.x, -t.z) + 30));
    } else {
      // Orbit: keep the user's viewpoint relative to the boat while it sails.
      const delta = new THREE.Vector3().subVectors(b, this.controls.target).add(new THREE.Vector3(0, 2, 0));
      if (moved < 50) {
        this.camera.position.add(delta);
        this.controls.target.add(delta);
      }
      this.controls.update();
    }
    // A change of camera blends over a moment rather than jumping.
    if (this.blend && this.mode !== 'free' && this.mode !== 'orbit' && this.mode !== 'drone') {
      this.blend.t += dt;
      const t = Math.min(1, Math.max(0, this.blend.t / BLEND_S));
      const e = t * t * (3 - 2 * t);
      // (The targets are copied first: the camera's own pose is what it blends towards.)
      this.camera.position.lerpVectors(this.blend.p, this.camera.position.clone(), e);
      this.camera.quaternion.slerpQuaternions(this.blend.q, this.camera.quaternion.clone(), e);
      if (t >= 1) this.blend = undefined;
    }
    this.applyLookUp(dt);
    this.lastBoat.copy(b);
  }

  /**
   * Look up at the masthead (review #1): while held, the view eases from wherever it is to the view up the mast from
   * the cockpit (just to windward of the centreline, near the tiller), and back on release; a cut with reduced motion.
   * In the chase, helm and orbit views. The pose before is kept and given back at the next frame.
   */
  private applyLookUp(dt: number): void {
    const allowed = this.mode === 'chase' || this.mode === 'helm' || this.mode === 'orbit';
    this.lookUp = lookUpBlend(this.lookUp, this.lookUpOn && allowed, dt, this.reducedMotion);
    if (this.lookUp < 0.002 || !allowed) {
      if (!this.lookUpOn) this.lookUp = this.lookUp < 0.002 ? 0 : this.lookUp;
      return;
    }
    this.lookUpBase = { p: this.camera.position.clone(), q: this.camera.quaternion.clone(), fov: this.camera.fov };
    const eye = this.boatRoot.localToWorld(new THREE.Vector3(this.crewSide * 0.25, 1.55, 2.7));
    const top = this.boatRoot.localToWorld(this.mastScratch.copy(this.boat.anchors.masthead));
    eye.y = Math.max(eye.y, this.ride.heave + 0.45);
    const look = new THREE.Matrix4().lookAt(eye, top, new THREE.Vector3(0, 1, 0));
    const q = new THREE.Quaternion().setFromRotationMatrix(look);
    const u = this.lookUp;
    this.camera.position.lerpVectors(this.lookUpBase.p, eye, u);
    this.camera.quaternion.slerpQuaternions(this.lookUpBase.q, q, u);
    // A narrower view up the mast, as a sailor's eye picks out the flag (E: 30°).
    this.camera.fov = this.lookUpBase.fov + (LOOK_UP_FOV - this.lookUpBase.fov) * u;
    this.camera.updateProjectionMatrix();
  }

  /** The 16 puffs nearest the boat, with their life envelope, as water-shader uniforms. */
  /**
   * The water's cat's paws, from the cue state: every live puff with the wind model's own envelope and strength; when
   * there are more than the shader's 16 slots, the nearest to the boat by the edge are drawn (never a near one dropped
   * for a far one). Positions in Three.js world coordinates.
   */
  private updatePuffs(puffs: readonly CuePuff[], bn: number, be: number): void {
    this.puffsDropped = selectPuffsForShader(puffs, bn, be, 16, this.shaderPuffs);
    this.water.setPuffsNE(this.shaderPuffs);
  }

  private updateFloats(bx: number, bz: number): void {
    const cell = 70;
    const r = 9;
    const cx = Math.round(bx / cell);
    const cz = Math.round(bz / cell);
    const m = new THREE.Matrix4();
    let i = 0;
    for (let gx = cx - r; gx <= cx + r; gx++) {
      for (let gz = cz - r; gz <= cz + r; gz++) {
        if (i >= MAX_FLOATS) break;
        const hash = Math.sin(gx * 127.1 + gz * 311.7) * 43758.5453;
        const fr = hash - Math.floor(hash);
        if (fr > 0.55) continue;
        const jx = (fr * 7.3 % 1 - 0.5) * cell * 0.8;
        const jz = (fr * 3.1 % 1 - 0.5) * cell * 0.8;
        const x = gx * cell + jx;
        const z = gz * cell + jz;
        if (this.depthAt && this.depthAt(-z, x) < 2) continue;
        m.makeTranslation(x, this.water.heightAt(x, z) + 0.05, z);
        this.floats.setMatrixAt(i++, m);
      }
    }
    this.floats.count = i;
    this.floats.instanceMatrix.needsUpdate = true;
  }

  /** Told when the browser takes the GPU context away (true) and when it gives it back (false). */
  onContextChange?: (lost: boolean) => void;
  private lost = false;

  /** Whether the GPU context is lost (nothing is drawn until it is restored). */
  get contextLost(): boolean {
    return this.lost;
  }

  private readonly onContextLost = (ev: Event) => {
    ev.preventDefault(); // allow the browser to restore it
    this.lost = true;
    this.onContextChange?.(true);
  };

  private readonly onContextRestored = () => {
    this.lost = false;
    this.onContextChange?.(false);
  };

  /** The teaching overlay's parts and a lesson's buoy (src/app/lessons.ts). */
  setTeaching(parts: OverlayPart[], target?: { n: number; e: number }): void {
    this.teaching.set(parts, target);
  }

  dispose(): void {
    this.teaching.dispose();
    this.motionQuery?.removeEventListener('change', this.onMotionPref);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.onContextRestored);
    this.controls.dispose();
    this.reflection.dispose();
    this.volumetric?.dispose();
    this.post?.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
