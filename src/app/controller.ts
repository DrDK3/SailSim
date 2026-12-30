import { gpuCardSeen, markGpuCardSeen, saveFix, type MaterialCheck, type MaterialFix } from '../render/gpuCheck';
import { raceClub } from '../sim/race/class1866';
import { signalCaption } from './signalCaption';
import { ocsGuide, type OcsGuide } from './ocsGuide';
import { helmAction, loadSteering, saveSteering, type SteeringMode } from './steering';
import { DT, Simulation, type BoatSnapshot, type ControlInput, type InputLogEntry } from '../sim/simulation';
import { quayPiers } from '../sim/env/quays';
import { loadPrefs, savePrefs, type Prefs } from './prefs';
import { MastheadInsetView } from '../render/mastheadInset';
import { HintEngine, loadMilestones, loadSeenHints, saveMilestones, saveSeenHints, type Hint, type HintSample, type Milestones, type ShowMe } from './hints';
import { autopilotHelm } from '../sim/control/autopilot';
import type { ReportDetail } from './visualReport';
import { SignalScheduler, blastsInWords } from './soundSignals';
import { FRAME_EVERY_S, IncidentRecorder, type ProtestCase } from './protestRoom';
import { WindTrend, laylineSupport, laylines, legKind, shiftCall, type Layline, type ShiftCall } from './raceAids';
import { finishStory, legMarkName, markPlaces, type BoatPassings, type FinishStory, type MarkPlace } from './raceStory';
import { FleetTrack } from './fleetTrack';
import { SailTrack, TRACK_EVERY_S, summarise, type SailSummary, type StartInfo, type TrackPoint } from './sailLog';
import { GHOST_EVERY, ghostPoseAt, poseOf } from './ghost';
import { DAYLIGHT_VIEW_BELOW_DEG, REAL_TIME_WITHIN_MS, SUNSET_DEG, ukClock, viewSun } from './daylightView';
import { RESUME_MIN_S, clearResume, loadResume, resumeSummary, saveResume } from './resume';
import { onStorageStatus, storageStatus, type StorageStatus } from './storage';
import type { PierInput } from '../sim/race/piers';
import { RDYC_FRONTAGE } from '../render/rdyc';
import { buildRiverTraffic, type RiverTraffic } from '../sim/env/traffic';
import { DEFAULT_SQUIB_TYPE, isSquibType, squibParams, squibTypeParams, type SquibTypeId } from '../sim/boat/squib';
import { bestSpinSheet, withSpinnaker } from '../sim/boat/spinnaker';
import { buildConditions, type BuiltConditions, type ConditionsSettings } from '../sim/env/conditions';
import { clamp } from '../sim/math/angles';
import { optimalSheets } from '../sim/control/trim';
import { CAMERA_MODES, SceneView, type CameraMode, type SceneWeather } from '../render/scene';
import { Telemetry } from './telemetry';
import { loadDartData, type DartData } from './geoLoader';
import { DartScene } from '../render/dart';
import { courseFor, type CourseChoice } from './courseLibrary';
import type { ResolvedCourse } from '../sim/course/course';
import type { RaceEvent } from '../sim/course/judge';
import { DART_LEVELS, type CourseIssue } from '../sim/course/validate';
import { createRace, practiceLineLength, raceStructures, startClearWater, startPositions, type ClearWater } from '../sim/race/setup';
import { Fleet } from '../sim/race/fleet';
import { committeeHeading, mooredBoatPose, mooringSwingDeg } from '../sim/race/anchored';
import type { RaceSession, LogEntry } from '../sim/race/session';
import type { Flag, PrepFlag, ResultRow } from '../sim/race/committee';
import type { AiLevel } from '../sim/ai/skipper';
import type { FleetPose } from '../render/fleet';
import { buildRestrictions } from '../sim/course/restrictions';
import type { Course } from '../sim/course/types';
import { DART_PROJECTION, RDYC_ORIGIN } from '../sim/geo/projection';
import { sunPosition } from '../sim/env/sun';
import { presetSky } from '../sim/env/sky';
import type { HullFilter, WaveSample } from '../sim/env/waves';
import { windFrom } from '../sim/boat/forces';
import type { CrewBuild } from '../render/crew';
import { loadLive, parseLiveIndex, type Freshness, type LiveIndexEntry } from '../sim/env/liveData';
import { CHECKPOINT_STEPS, encodeInputs, encodeInputsCompact, parseRecording, quantiseInput, recordingLog, recordingSchema, replacingInput, REPLAY_SCHEMA_COMPACT, INPUT_GRID, type Recording, type ReplayStatus } from './replay';
import { Tutorial, type TutorialState } from './tutorial';
import { Exercise, type ExerciseState } from './exercises/engine';
import { EXERCISES, buildExercise, isExerciseId, type ExerciseId, type ExerciseInfo, type ExerciseSpec } from './exercises/index';
import { CONTENT_STATUS, loadThresholds, mergeThresholds, resetThresholds, saveThresholds, thresholdsChanged, type ContentStatus } from './exercises/config';
import { exportRuns, importRuns, loadRuns, saveRun } from './exercises/records';
import { courseGeometry, loadBests, otherConditionsBest, raceIdentityKey, raceIdentityLabel, recordRaceTime, recordStart, RULESET, windBand, type RaceIdentity } from './bests';
import { levelDefaults, loadLevel, saveLevel, type InterfaceLevel } from './level';
import { featureOn, setFeatureFlag, type FeatureFlag } from './flags';
import { LESSONS, lessonAfter, lessonById, lessonsIn, loadLessonProgress, nextLessonFor, saveLessonResult, type Lesson, type LessonGroup, type LessonId, type LessonProgress, type OverlayPart } from './lessons';
import { sailState } from './sailStatus';
import { COACH, RaceCoach, type Debrief, type Tip } from './coach';
import { quickRaceScenario, type QuickRaceOptions } from './quickRace';
import { countdownCall } from './countdown';
import { SHARE_LONG_CHARS, SHARE_MAX_CHARS, decodeShare, encodeShare, sharedPayload, shareUrl } from './shareLink';
import { Speaker } from '../render/speech';
import { WindFollower, drillVerdict, lineBias, lineReadout, scoreStart, type DrillStart, type LineBias, type LineReadout, type P } from './startLine';
import { thunderDelay } from '../render/lightning';
import { SoundScape, type AudioSettings } from '../render/audio';
import { PRESET_ORDER, presetSettings, type GraphicsPreset, type GraphicsSettings } from '../render/graphics';
import { lightingStart, type LightingPreset } from './lighting';
import { DEVICE_CHECK_SCENARIO, type DeviceReport } from './deviceCheck';
import { DeviceCheckRunner, StartupMonitor } from './deviceCheckRunner';
import { DynamicResolution } from '../render/dynamicResolution';
import { SocialHub, type SocialUi } from './social';
import { hapticPulse, padState, readPad, type HapticEvent, type PadState } from './gamepad';
import { freshLiveWeather, liveNowConditions, nowStartTime } from './liveNow';

/**
 * Start positions on the River Dart (local metres from the RDYC origin). Chosen in deep water from the
 * geodata (E); the heading is only the default.
 */
export const START_LOCATIONS = [
  { id: 'off-rdyc', label: 'Off RDYC, mid-river', n: 0, e: -150, headingDeg: 170 },
  { id: 'dart-marina', label: 'Off Dart Marina, upriver', n: 1150, e: -180, headingDeg: 170 },
  { id: 'entrance', label: 'Harbour entrance, between the castles', n: -680, e: 755, headingDeg: 150 },
  { id: 'start-bay', label: 'Start Bay, west of Castle Ledge buoy', n: -1800, e: 1300, headingDeg: 200 },
  { id: 'start-bay-practice', label: 'Start Bay practice area (open water)', n: -3500, e: 1200, headingDeg: 0 },
] as const;
export type StartLocationId = (typeof START_LOCATIONS)[number]['id'];

/** Everything needed to (re)start a run in the app. Serialisable, so runs can be shared and replayed. */
export interface AppScenario {
  conditions: ConditionsSettings;
  startLocation: StartLocationId;
  startHeadingDeg: number;
  startSpeedKn: number;
  /** Optional course to sail; practice courses are laid at the start position, relative to the wind. */
  course?: CourseChoice;
  /** Start sequence: kind, and when the start signal is (seconds after the run begins). */
  race?: { sequence: 'one-minute' | 'three-minute' | 'five-minute'; startInS: number };
  /** AI boats racing against the user (0 = sail the course alone), their level and the preparatory flag. */
  fleet?: { aiCount: number; level: AiLevel; prepFlag: PrepFlag };
  /** The user's Squib type (data/boats/squib/variants.json); default the Rondar. AI boats sail the default. */
  boat?: SquibTypeId;
  /** Who helms the user's boat, as drawn: a man (default) or a woman. Appearance only (the physics' crew weight is its calibration estimate). */
  helm?: CrewBuild;
  /**
   * The symmetric spinnaker aboard (package B): the user's boat and any AI fleet carry one. Absent: none, so every
   * scenario, replay and share link from before keeps its physics.
   */
  spinnaker?: boolean;
}

/** One row of the live fleet ranking or the results. */
export interface FleetRow {
  id: string;
  name: string;
  sailNumber: string;
  colour: number;
  you: boolean;
  /** Live: legs completed; results: place. */
  place: number | null;
  code?: ResultRow['code'];
  elapsed?: number;
  points?: number;
  penalties?: string;
  status: string;
}

export interface RaceUi {
  courseName: string;
  courseStatus: Course['status'];
  phase: 'pre-start' | 'racing' | 'finished';
  /** Seconds to the start signal (negative after it). */
  toStart: number;
  nextSignal?: string;
  ocs: boolean;
  /** While OCS after the start: the nearer end of the line and which way it lies (src/app/ocsGuide.ts). */
  ocsGuide?: OcsGuide;
  mayStart: boolean;
  legIndex: number;
  legCount: number;
  lap: number;
  laps: number;
  nextLabel?: string;
  nextDistance?: number;
  nextBearingDeg?: number;
  startTime?: number;
  finishTime?: number;
  events: RaceEvent[];
  warnings: CourseIssue[];
  /** Flags the race committee is showing, and the signal log. */
  flags: Flag[];
  signals: LogEntry[];
  /** Race-wide log: signals, other boats' starts and roundings, incidents, penalties. */
  log: LogEntry[];
  attempt: number;
  prepFlag: PrepFlag;
  /** The user's place in the fleet now (by progress round the course), and the fleet size. */
  position?: number;
  fleetSize: number;
  /** Penalty turns the user still owes (0 = none). */
  penaltyOwed: number;
  /** Results (low points), once the race is over or the user has finished. */
  results?: FleetRow[];
  raceOver: boolean;
  disqualified?: string;
  /** Before you start: where you are against the line and which end the wind favours (src/app/startLine.ts). */
  line?: { readout: LineReadout; bias?: LineBias; ends: [string, string] };
  /** A start drill: this start scored once made, and the starts before it this session. */
  drill?: { attempt: number; last?: DrillStart & { verdict: string }; history: DrillStart[]; bestLateS?: number };
  /** Your start and finish against your bests in this browser (src/app/bests.ts). */
  /**
   * Your bests for this race. An ordinary race's finish is compared only with times of the same identity (design
   * handover item 6): `label` names it; `other` is the best on the same course in other conditions, not compared.
   */
  best?: {
    start?: { delayS: number; best: boolean; previousS?: number; kn?: number };
    finish?: { timeS: number; best: boolean; previousS?: number; label: string; other?: { timeS: number; label: string } };
  };
  /** Race aids on (laylines, lifted or headed: src/app/raceAids.ts), and the wind's shift now when sailing upwind. */
  aids: boolean;
  /** What the laylines assume, or why they are hidden here (design handover item 14). */
  laylineNote?: string;
  shift?: ShiftCall;
  /** Once you have finished: your place with the gaps either side, and your place at the start and at each mark. */
  story?: FinishStory;
  markPlaces?: MarkPlace[];
  /** With the results: every incident and penalty of the race, as the simplified judge found them. */
  rulings?: LogEntry[];
}

export const DEFAULT_SCENARIO: AppScenario = {
  conditions: {
    startTime: '2026-07-15T13:00:00Z',
    weather: { source: 'manual', twsKn: 10, twdDeg: 225 },
    gusts: { preset: 'moderate', seed: 1 },
    current: { mode: 'none' },
  },
  startLocation: 'off-rdyc',
  startHeadingDeg: 170,
  startSpeedKn: 3,
};

/** A data file the app can offer as a weather or tide source. */
export interface DataSource {
  id: string;
  /** 'live' = rewritten by the scheduled job and judged by its freshness; 'replay' = a fixed recording. */
  kind: 'live' | 'replay';
  label: string;
  url: string;
  validTime?: string;
  json: unknown;
  /** For live files: fresh, stale (usable, with a warning) or expired (shown as a recording only). */
  freshness?: Freshness;
  /** Tide only: whether the gauge reading is recent enough to apply the measured surge. */
  gaugeUsable?: boolean;
}

/** A lesson's result card (design handover item 3: complete only when every step with a goal was sailed). */
export interface LessonResult {
  lines: string[];
  complete: boolean;
  /** The steps skipped, by title, in the lesson's order. */
  skipped: string[];
  /** How many steps have a goal. */
  steps: number;
  next?: { id: LessonId; title: string };
}

export interface UiState {
  snapshot: BoatSnapshot;
  paused: boolean;
  camera: CameraMode;
  /** Drone view: carried along with the boat. */
  droneFollow: boolean;
  /** Race aids (laylines, lifted or headed) on: by the interface level unless set in Settings. */
  raceAids: boolean;
  /** The race coach (races only): its briefing, latest tips and, after the finish, the debrief. */
  coach?: { on: boolean; briefing: string[]; tips: readonly Tip[]; debrief?: Debrief; now: number };
  /** A hint when you are stuck (src/app/hints.ts), and your first sails counted in this browser. */
  hint?: Hint;
  milestones: Milestones;
  /** A run kept from the last visit, offered as "Continue where you left off" (src/app/resume.ts). */
  resume?: { label: string; summary: string; note?: string };
  /** Sailing the kept run again to where it was left (0–1), before handing over. */
  catchingUp?: number;
  /**
   * The light (src/app/daylightView.ts): the real sun's height, whether it is down, whether this run is in real time,
   * whether the picture is drawn in the daylight view now, and whether to offer it (a dark real-time run).
   */
  light: { sunDeg: number; dark: boolean; realTime: boolean; daylightView: boolean; offer: boolean; notice: boolean; clock: string };
  /** Racing a ghost: its title and how long its recording lasts; or learning its path (0–1). */
  ghost?: { title: string; endS: number };
  ghostLoading?: number;
  showForces: boolean;
  showDebug: boolean;
  showHelp: boolean;
  showDashboard: boolean;
  showPolar: boolean;
  scenario: AppScenario;
  envLabel: string;
  fps: number;
  physicsMsPerFrame: number;
  webglError?: string;
  /** The browser has taken the GPU context away: the picture is gone until it is restored (the run is paused). */
  graphicsLost?: boolean;
  /** The simulation is not keeping up with real time: the share it manages, and any preset the graphics were lowered to. */
  runningSlow?: { ratio: number; lowered?: string };
  autoLowerGraphics: boolean;
  /** Dynamic resolution (juniors round): the share of the preset's resolution drawn now, when lowered (< 1). */
  dynamicScale?: number;
  /** Social goals: the weekly course, its targets, challenges, the run's assist record (src/app/social.ts). */
  social: SocialUi;
  /** Shaders are being prepared (the picture and the sailing wait). */
  warming?: boolean;
  /** A game controller is connected (src/app/gamepad.ts). */
  gamepad?: boolean;
  /** The device check: running (its progress 0…1) and its last report. */
  deviceCheck?: { progress: number };
  deviceReport?: DeviceReport;
  /**
   * Why the device check cannot start now (design handover item 1): it sails its own route, so it waits until
   * the race, lesson, exercise, drill or replay in progress is over. Absent when it can start.
   */
  deviceCheckBlocked?: string;
  /** Saving to this browser: ok, or full or blocked and what was not kept (src/app/storage.ts). */
  saveStatus: StorageStatus;
  /** The player's preferences kept in this browser (src/app/prefs.ts). */
  prefs: Prefs;
  /** The small 3D picture of the masthead is drawing (else the interface shows the 2D one): review #2. */
  insetOk: boolean;
  scenarioError?: string;
  race?: RaceUi;
  weatherSources: DataSource[];
  tideSources: DataSource[];
  /** Problems finding or reading the live-data files (shown in the scenario panel). */
  liveIssues: string[];
  /** Playing back a recording (controls disabled until "Take over"). */
  replay?: ReplayStatus;
  /** Simulation speed relative to real time (1, 2, 4, 8). */
  timeScale: number;
  /** The lesson running (src/app/lessons.ts), with its step, and its result card once it is finished. */
  tutorial?: TutorialState & {
    finished: boolean;
    lesson: { id: LessonId; number: number; title: string; count: number; group: LessonGroup; inGroup: number };
    /** The result card: what you did, whether it was your best time, and the next lesson. */
    result?: LessonResult;
  };
  /** The six lessons, with what is done in this browser. */
  /**
   * The lessons and this browser's progress: done (every step sailed in a run, or an older record: `legacy`), and the
   * steps the last run skipped when it was not complete (design handover item 3).
   */
  lessons: { id: LessonId; group: LessonGroup; number: number; title: string; summary: string; minutes: number; done: boolean; legacy?: boolean; skipped?: string[] }[];
  /** The exercise running (src/app/exercises): its state, and how its content and thresholds stand. */
  exercise?: { info: ExerciseInfo; state: ExerciseState; status: ContentStatus; thresholdsChanged: boolean; overlay: boolean; saved?: boolean };
  /** The exercises on offer, with how many runs this browser keeps for each. */
  exercises: (ExerciseInfo & { runs: number })[];
  /** The teaching overlay (heading, course over ground, stream, winds, VMG) is on outside the lessons. */
  teaching: boolean;
  /** How much the interface shows by default (src/app/level.ts). */
  level: InterfaceLevel;
  /** Reset was asked for during a race: the UI asks before throwing the race away. */
  confirmReset: boolean;
  /** Something else was asked for during a race (what, in a few words): the UI asks before leaving the race. */
  confirmLeave?: string;
  telemetryVersion: number;
  /** River Dart data: loading, loaded, or unavailable; plus anything that failed to load. */
  /**
   * The River Dart data: 'ready' when it arrived during a run that goes on without it (it joins at the next start);
   * `ask` while the card offers to restart with it (review #9).
   */
  dart: { status: 'loading' | 'loaded' | 'ready' | 'unavailable'; issues: DartData['issues']; ask: boolean };
  showLabels: boolean;
  showMinimap: boolean;
  showLayers: boolean;
  showEditor: boolean;
  showResults: boolean;
  /** The debrief panel: the track, the tacks and gybes, the start. */
  showDebrief: boolean;
  /** The protest room: whether it is open, and how many of your incidents it holds. */
  protest: { open: boolean; count: number };
  /** Other boats of the fleet (for the minimap), 10 Hz. */
  fleet: { id: string; n: number; e: number; heading: number; colour: number; label: string }[];
  /** The user's latest contact with a boat, mark, moored boat or ferry, for 8 s after it happened. */
  contact?: string;
  /** The latest race-committee sound signal in words, for 5 s after it (the visual equivalent of the horn, GR-6). */
  soundCaption?: string;
  /** Graphics and sound settings (the panel), and the scenery detail the view was built with. */
  showSettings: boolean;
  graphics?: GraphicsSettings;
  sceneryBuilt?: 'high' | 'low';
  shadowsBuilt?: 'standard' | 'fine';
  audio: AudioSettings;
  audioRunning: boolean;
  /** Which way the steering keys and buttons move the boat (src/app/steering.ts). */
  steering: SteeringMode;
  /** The graphics check of painted surfaces on this card (src/render/gpuCheck.ts), and the mode in use. */
  materialCheck?: { fault: boolean; reason: string; mode: string; at: string };
  /** A shared link (#ghost=…) that could not be opened, and why. */
  shareError?: string;
  /** The device's own voice for the spoken countdown, if it has one (src/render/speech.ts). */
  voice?: string;
  /** Recorded sounds in use in place of the synthesised ones (src/render/audioSamples.ts). */
  recordedSounds: string[];
  /** The automatic graphics check has just run: show its result (a fault found, fixed or not), with the report to copy or save. */
  gpuCard?: 'none' | 'fixed' | 'unfixed';
  materialMode?: MaterialFix;
  gpuName?: string;
  /** This build: the commit it was made from and when. */
  build: { id: string; time: string };
}

type Listener = () => void;

/** Helm and sheet rates for held keys/buttons (fraction of full travel per second). */
/** Sailing a recording through (continue, ghosts): run this long between letting the page update (ms). */
const CATCH_UP_SLICE_MS = 150;
/** A drill start is scored this long after the gun if you have not started (s, E), and so many are kept. */
const DRILL_SCORE_AFTER_S = 30;
const DRILL_HISTORY = 12;
const HELM_RATE = 1.4;
const HELM_RETURN = 1.8;
const SHEET_RATE = 0.35;
const MAX_STEPS_PER_FRAME = 12;
/** Identifies the build in recordings (Vite's mode and the package version; a commit id when CI provides one). */
/** How long a single activation of a held control acts (s of sailing): design handover item 2. */
export const TAP_S = 0.25;

export const BUILD_ID = `${import.meta.env.MODE}-${import.meta.env.VITE_BUILD_ID ?? 'local'}`;
/** When this build was made (vite.config.ts), shown with the build id so the owner can tell which version runs. */
const BUILD_TIME = typeof __BUILD_TIME__ === 'string' ? __BUILD_TIME__ : 'unknown';
/** Fills a partial starting input to a full one for the recording. */
const DEFAULT_INPUT_FOR_RECORD: ControlInput = { helm: 0, mainSheet: 0.3, jibSheet: 0.3, autoMain: false, autoJib: true, crewHike: 0.6, autoCrew: true, flatten: 0 };

/**
 * The controls a restart carries over from the previous run (one that does not pass its own starting controls): the
 * sheets and the trim as they were, the helm centred, and no spinnaker call. The call to hoist and the count of
 * pole-gybe calls are cleared, so the crew do not hoist again at the new start, even on a beat, and no pole gybe is
 * pending (fixes of 21 Nov 2026, §2.1). A control the previous run never set stays unset.
 */
export function carriedInput(prev: ControlInput): ControlInput {
  const next: ControlInput = { ...prev, helm: 0 };
  if (next.spin !== undefined) next.spin = 0;
  if (next.spinGybe !== undefined) next.spinGybe = 0;
  return next;
}

/** The list of live and replay data files served next to the app (public/live/README.md). */
const LIVE_INDEX = 'live/index.json';
/** Replays built into every deployment, tried when the index cannot be read. */
const BUNDLED_REPLAYS: LiveIndexEntry[] = [
  { path: 'metoffice-replay-2026-10-23T1400Z.json', kind: 'weather', mode: 'replay' },
  { path: 'metoffice-replay-2026-10-22T0715Z.json', kind: 'weather', mode: 'replay' },
];

/**
 * Owns the simulation and the render loop. Inputs (keys, buttons) are sampled once per physics step so
 * runs are reproducible from the input log. Publishes a UI snapshot ~10 times a second and records
 * telemetry for the validation dashboard at 10 Hz.
 */
/** The first day whose challenge is sailed with the boats feeling the waves (src/sim/env/waves.ts; owner, 29 Dec 2026). */
export const CHALLENGE_WAVES_FROM = '2026-12-30';

export class SimController {
  sim!: Simulation;
  built!: BuiltConditions;
  readonly telemetry = new Telemetry();
  private view?: SceneView;
  private prevSnap!: BoatSnapshot;
  private currSnap!: BoatSnapshot;
  private detailSnap!: BoatSnapshot;
  private accumulator = 0;
  private lastFrame = 0;
  private renderTime = 0;
  private raf = 0;
  private paused = false;
  /** Pace against the wall clock (`watchPace`). */
  private readonly pace = { wall: 0, sim: 0, slowWindows: 0, lastLowered: -Infinity, skipFrames: 0 };
  private runningSlow?: { ratio: number; lowered?: GraphicsPreset };
  /** Step the graphics down when the simulation cannot keep up (a setting; on by default). */
  autoLowerGraphics = true;
  /** Start-up timing for the device check (first frame, sailable, stalls). */
  readonly startup = new StartupMonitor();
  /** Dynamic resolution, before any preset step down (src/render/dynamicResolution.ts). */
  readonly dynRes = new DynamicResolution();
  private deviceCheck?: { runner: DeviceCheckRunner; before: AppScenario };
  /** Shaders being compiled behind the loading state (renderer.compileAsync): no drawing and no sailing until done. */
  private warming?: Promise<void>;
  private deviceReport?: DeviceReport;
  /** The player's own preferences, kept in this browser (src/app/prefs.ts). */
  prefs: Prefs = loadPrefs();
  private readonly hints = new HintEngine(loadSeenHints());
  /** Hints are kept out of automated test runs (?nowelcome) unless asked for (&hints): they appear on their own. */
  private readonly hintsAllowed = typeof location === 'undefined' || !new URLSearchParams(location.search).has('nowelcome') || new URLSearchParams(location.search).has('hints');
  private milestones: Milestones = loadMilestones();
  /** "Continue where you left off": the run kept from the last visit (not in automated tests unless &resume). */
  private resumePoint = typeof location === 'undefined' || !new URLSearchParams(location.search).has('nowelcome') || new URLSearchParams(location.search).has('resume') ? loadResume() : undefined;
  private catchUp?: { from: number; to: number };
  /** This run started at the real clock (Real time, or today's live weather): its dark is the river's real dark. */
  private realTime = false;
  /** "Keep it dark": the daylight view is not offered again this visit (nor in automated tests unless &dark). */
  private darkDismissed = typeof location !== 'undefined' && new URLSearchParams(location.search).has('nowelcome') && !new URLSearchParams(location.search).has('dark');
  /**
   * The daylight view is on from an earlier visit and it is dark now: said once a visit (owner, 18 Nov 2026: "real
   * time does not seem to be working … it is still daylight": the setting was on, and nothing on screen said so).
   */
  private daylightNoted = this.darkDismissed;
  /** Ghost racing: the recorded boat's poses every GHOST_EVERY steps, and the scenario it belongs to. */
  private ghost?: { title: string; poses: FleetPose[]; scenario: string; endS: number };
  /** Sailing the ghost's recording through to learn its path (0–1). */
  private ghostLoading?: number;
  /** The tiller dragged on a touch screen: the helm it is being moved to. */
  private helmDrag?: number;
  /** A game controller (src/app/gamepad.ts): its stick's helm target, its sheet rates, what it holds, its last state. */
  private pad: { helm?: number; main: number; jib: number; held: Set<string>; prev?: PadState; index?: number } = { main: 0, jib: 0, held: new Set() };
  /** Battery saver: when the last frame was drawn (ms). */
  private lastDrawn = -Infinity;
  /** "Show me": the boat sails herself out of trouble until `until` (simulated time). */
  private showMe?: { action: ShowMe; until: number; side: number };
  private lastMainSide = 0;
  /** The GPU context is lost, and whether that (not the user) paused the run. */
  private graphicsLost = false;
  private pausedForGraphics = false;
  private held = new Set<string>();
  /**
   * Single activations (design handover item 2): an action pressed for a bounded moment by a click that is neither a
   * pointer press nor a key held on the button (assistive technology, voice control), released at this sim time.
   */
  private taps = new Map<string, number>();
  private steeringMode: SteeringMode = loadSteering();
  private listeners = new Set<Listener>();
  private ui!: UiState;
  private lastPublish = 0;
  /** Real time (ms) of the last weather/sun update sent to the scene; -Infinity forces one. */
  private lastWeather = -Infinity;
  /** The input the user's boat was built with (part of a recording), and the state hashes so far. */
  private initialInput: ControlInput | null = null;
  /** Whether this run's race gives rule 18 penalties (Settings → Advanced, or as its recording says; §2.2). */
  private runMarkRoomPenalties = false;
  /** Whether this run's AI fleet steers by its spinnaker table downwind (§2.3; false only for an older replay). */
  private runAiSpinPolar = true;
  /** Whether this run's boats feel the waves (recorded with it), and whether a run has set it yet. */
  private runWaves = false;
  private runWavesSet = false;
  private checkpoints: [number, string][] = [];
  /** Replay in progress: the recording, its decoded inputs and how far it has been checked. */
  private replay?: { rec: Recording; inputs: InputLogEntry[]; next: number; matched: number; total: number; verifiedTo: number; divergedAt?: number; ended: boolean; notes: string[] };
  private timeScale = 1;
  /** The lesson running (src/app/lessons.ts) and its step engine (src/app/tutorial.ts). */
  private tutorial?: Tutorial;
  private lesson?: Lesson;
  /** The lesson's buoy (local metres), placed from where the boat started. */
  private lessonTarget?: { n: number; e: number };
  private lessonResult?: LessonResult;
  private lessonProgress: LessonProgress = loadLessonProgress();
  /** The exercise running (src/app/exercises): its engine, how each attempt is set up, and its overlay. */
  private exercise?: { info: ExerciseInfo; engine: Exercise; spec: ExerciseSpec; scenarioKey: string; changed: boolean; overlay: boolean; saved?: boolean; lastKey: string };
  /** Set while the exercise itself restarts the boat (so the restart does not end it). */
  private exerciseRestarting = false;
  /** Today's challenge, while it is the race being sailed. */
  private raceTag?: { key: string; scenario: string };
  /** This race's start and finish against your bests (once each). */
  private raceBest: NonNullable<RaceUi['best']> = {};
  /** The wind at the start line, followed slowly so the line's bias shows the shifts that last (src/app/startLine.ts). */
  private lineWind = new WindFollower();
  /** A start drill (src/app/startLine.ts): the same start again and again, each one scored. */
  private drill?: {
    options: QuickRaceOptions;
    scenario: string;
    attempt: number;
    history: DrillStart[];
    gun?: { t: number; pos: P; vel: P; bias: LineBias; ocs: boolean };
    crossed?: P;
    scored?: DrillStart;
  };
  /** The teaching overlay outside lessons (Settings; on by default at the Learn level). */
  private teachingOn = readFlag('squib.teaching', false);
  private interfaceLevel: InterfaceLevel = loadLevel();
  private confirmReset = false;
  private lastRecordT = -Infinity;
  private frames = 0;
  private coach?: RaceCoach;
  private debrief?: Debrief;
  private coachOn = readFlag('squib.coach', true);
  /** Race aids (laylines, lifted or headed): by the interface level unless set in Settings. */
  private raceAidsOn = readFlag('squib.raceAids', levelDefaults(loadLevel()).raceAids);
  /** The wind's recent mean for the lifted/headed readout: the coach's definition (src/app/raceAids.ts). */
  private readonly aidTrend = new WindTrend(COACH.meanWindS);
  private aidTrendT?: number;
  private fpsT0 = 0;
  private fps = 0;
  private physMs = 0;
  scenario: AppScenario = structuredClone(DEFAULT_SCENARIO);
  private showForces = false;
  private showDebug = false;
  private showHelp = false;
  private showDashboard = false;
  private showPolar = false;
  private webglError?: string;
  private scenarioError?: string;
  weatherSources: DataSource[] = [];
  tideSources: DataSource[] = [];
  liveIssues: string[] = [];
  dartData?: DartData;
  /** The river traffic of the current run (ferries, Dart Marina boats). */
  traffic?: RiverTraffic;
  private dartStatus: UiState['dart']['status'] = 'loading';
  private dartScene?: DartScene;
  /** Place labels on the water (and the boats' names): on at Expert, off at Learn and Club (review #20). */
  private showLabels = levelDefaults(loadLevel()).labels;
  /** The course being sailed, the race (fleet, committee, judges, rules) and the validator's warnings. */
  race?: { course: Course; resolved: ResolvedCourse; session: RaceSession; warnings: CourseIssue[] };
  private fleetPrev = new Map<string, FleetPose>();
  private fleetCurr = new Map<string, FleetPose>();
  private showResults = false;
  /** The debrief (src/app/sailLog.ts): the boat's track once a second, and whether its panel is open. */
  private readonly track = new SailTrack();
  private showDebrief = false;
  /** The protest room (src/app/protestRoom.ts): clips of your incidents in a race, and whether its panel is open. */
  private readonly incidents = new IncidentRecorder();
  /** The whole fleet's positions through the race, once a second: the replay from above (src/app/fleetTrack.ts). */
  readonly fleetTrack = new FleetTrack();
  private showProtest = false;
  /** Free sailing: the user's boat in a one-boat fleet (contact with moored boats and ferries). */
  private soloFleet?: Fleet;
  private resultsShown = false;
  /** The results have opened for your own finish (they open again when the race is over). */
  private finishShown = false;
  private showMinimap = true;
  private showLayers = false;
  private showEditor = false;

  constructor() {
    // Free sailing at Club and Expert carries the spinnaker (package B); at Learn it does not.
    if (this.level !== 'learn') this.scenario.spinnaker = true;
    this.restart();
    // A failed save says so on screen (design handover item 1).
    onStorageStatus(() => this.publish(true));
    this.social.buildId = BUILD_ID;
  }

  // ------------------------------------------------------------ lifecycle

  /** Start (or restart) a run. On invalid settings the previous run continues and the error is shown. */
  /**
   * Start (or restart) a run. `initialInput` overrides the input the user's boat is built with (a replay
   * passes the recorded one; by default the previous run's input carries over with the helm centred).
   */
  restart(scenario: AppScenario = this.scenario, opts: { initialInput?: ControlInput | null; keepReplay?: boolean; openWater?: boolean; markRoomPenalties?: boolean; aiSpinPolar?: boolean; waves?: boolean } = {}): boolean {
    // The exercise's own scenario, restarted from outside the exercise while an attempt (or the warm-up) runs: the
    // attempt starts again through the exercise, so its measurements start again with the boat. In a review or the
    // result the exercise is not measuring, so the boat simply restarts.
    if (this.exercise && !this.exerciseRestarting && !opts.keepReplay && JSON.stringify(scenario) === this.exercise.scenarioKey) {
      const stage = this.exercise.engine.state.stage;
      if (stage === 'attempt' || stage === 'intro') {
        this.exerciseRestartAttempt();
        return true;
      }
    }
    // A replay (or a ghost) is a recording, not an attempt: it ends the exercise.
    if (opts.keepReplay) this.endExercise(false);
    // River data that arrived during the last run joins from this start (review #9).
    if (this.dartPending) this.adoptDart(this.dartPending);
    let built: BuiltConditions;
    // A recording whose river joined part-way starts in open water, as it did (the replay joins it at the same step).
    const geo = opts.openWater ? undefined : this.dartData?.geo;
    try {
      built = buildConditions(scenario.conditions, geo);
    } catch (err) {
      this.scenarioError = (err as Error).message;
      this.publish(true);
      return false;
    }
    const loc = START_LOCATIONS.find((l) => l.id === scenario.startLocation) ?? START_LOCATIONS[0];
    // Rule 18's penalties as switched in Settings → Advanced (off by default), or as a replay was recorded (§2.2).
    const runMarkRoomPenalties = opts.markRoomPenalties ?? featureOn('markRoomPenalties');
    // The AI fleet steers by its spinnaker table downwind (§2.3), unless a replay recorded before that says otherwise.
    const runAiSpinPolar = opts.aiSpinPolar ?? true;
    // The boats feel the waves (src/sim/env/waves.ts) unless the switch is off. A replay sails as it was recorded;
    // restarting the same run (Reset) keeps its setting; lessons and exercises ask for flat water (their thresholds were
    // set on it, and teaching conditions stay repeatable).
    const runWaves = opts.waves ?? (this.runWavesSet && scenario === this.scenario ? this.runWaves : featureOn('waves'));
    const prevInput = this.sim?.input;
    const startInput: ControlInput | undefined =
      opts.initialInput !== undefined ? (opts.initialInput ?? undefined) : prevInput ? carriedInput(prevInput) : undefined;
    let race: SimController['race'];
    let sim: Simulation;
    const typeParams = squibTypeParams(isSquibType(scenario.boat) ? scenario.boat : DEFAULT_SQUIB_TYPE);
    // Settings → Advanced: with the spinnaker switched off nothing carries one, as before package B; a replay sails as it
    // was recorded (fixes of 21 Nov 2026, §3.1).
    const spinAboard = !!scenario.spinnaker && (!!opts.keepReplay || featureOn('spinnaker'));
    const boatParams = spinAboard ? withSpinnaker(typeParams) : typeParams;
    // River traffic for this run (its ferries crab in this run's stream): shared by the physics and the picture.
    const runData = geo ? this.dartData : undefined;
    const feats = runData?.features;
    const traffic = this.trafficFor(built, scenario, runData);
    if (scenario.course) {
      try {
        const w = windFrom(built.env.wind(0, loc.n, loc.e));
        const fleet = scenario.fleet ?? { aiCount: 0, level: 'good' as AiLevel, prepFlag: 'P' as PrepFlag };
        const course = courseFor(scenario.course, { n: loc.n, e: loc.e }, (w.fromDir * 180) / Math.PI, practiceLineLength(fleet.aiCount + 1));
        const seq = scenario.race ?? { sequence: 'one-minute', startInS: 90 };
        const created = createRace({
          conditions: scenario.conditions,
          env: built.env,
          geo,
          features: feats ? { ...feats, piers: [...feats.piers, ...this.solidWalls(runData)] } : undefined,
          course,
          aiCount: Math.max(0, Math.min(20, Math.round(fleet.aiCount))),
          level: fleet.level,
          seed: scenario.conditions.gusts.seed,
          spinnaker: spinAboard,
          markRoomPenalties: runMarkRoomPenalties,
          aiSpinPolar: runAiSpinPolar,
          waves: runWaves,
          human: {
            controller: () => this.sampleInputs(),
            input: startInput,
            params: boatParams,
            // Sailing the course alone: 100 m behind the line as before; with a fleet, the first starting slot.
            // Either way in clear water (not on the mud of a river bank).
            initial: fleet.aiCount > 0 ? undefined : (r) => preStartPosition(r, geo ? startClearWater(geo, built.env.waterLevel?.(0), boatParams.draft, feats?.mooringAreas.map((a) => ({ ring: a.ring.map(([e, n]) => ({ n, e })) })), [...raceStructures(feats, geo), ...this.solidWalls(runData)]) : undefined),
          },
          committee: { startAt: Math.round(seq.startInS), sequence: seq.sequence, prepFlag: fleet.prepFlag },
          traffic,
        });
        const session = created.session;
        race = { course: created.course, resolved: session.course, session, warnings: created.warnings };
        sim = session.fleet.boat('you')!.sim;
      } catch (err) {
        this.scenarioError = (err as Error).message;
        this.publish(true);
        return false;
      }
    } else {
      // Free sailing: the user's boat alone in a one-boat fleet, so moored boats and ferries are solid.
      sim = new Simulation({
        params: boatParams,
        env: built.env,
        seabed: geo,
        ownsEnvironment: false,
        initial: { n: loc.n, e: loc.e, headingDeg: scenario.startHeadingDeg, speedKn: scenario.startSpeedKn },
        input: startInput,
        controller: () => this.sampleInputs(),
        waves: runWaves,
      });
      this.soloFleet = this.soloFleetFor(sim, built, traffic, runData);
    }
    if (race) this.soloFleet = undefined;
    this.scenarioError = undefined;
    this.traffic = traffic;
    this.dartFromStep = undefined;
    this.scenario = structuredClone(scenario);
    this.realTime = Math.abs(Date.parse(scenario.conditions.startTime) - Date.now()) < REAL_TIME_WITHIN_MS;
    this.built = built;
    this.race = race;
    this.runMarkRoomPenalties = runMarkRoomPenalties;
    this.runAiSpinPolar = runAiSpinPolar;
    this.runWaves = runWaves;
    this.runWavesSet = true;
    this.sim = sim;
    this.coach = race ? this.makeCoach(race, built, scenario) : undefined;
    this.debrief = undefined;
    // Start with sensible manual sheet settings for the starting point of sail.
    if (!startInput) this.sim.setInput(quantiseInput(optimalSheets(this.sim)));
    this.initialInput = startInput ? { ...DEFAULT_INPUT_FOR_RECORD, ...startInput } : null;
    this.sheetHeld = {};
    this.checkpoints = [];
    if (!opts.keepReplay) {
      this.replay = undefined;
      this.timeScale = 1;
    }
    this.confirmReset = false;
    this.leave = undefined;
    this.raceBest = {};
    if (this.raceTag && this.raceTag.scenario !== JSON.stringify(scenario)) this.raceTag = undefined;
    this.social.onRestart(scenario);
    // The ghost stays for a reset of its own scenario; anything else ends it.
    if (this.ghost && this.ghost.scenario !== JSON.stringify(scenario)) this.ghost = undefined;
    // Starting anything other than the exercise's own set-up ends the exercise.
    if (this.exercise && !this.exerciseRestarting && JSON.stringify(scenario) !== this.exercise.scenarioKey) this.endExercise(false);
    // Starting anything other than the lesson's own scenario ends the lesson (a Reset keeps it).
    if (this.tutorial && JSON.stringify(scenario) !== JSON.stringify(this.lesson?.scenario)) this.endLesson();
    else if (this.tutorial) {
      // Reset keeps the step but starts its measuring again from the new start, and sets the boat up for it
      // again (a sheet handed over stays handed over).
      this.tutorial.restartStep();
      this.applyTutorialInput();
    }
    this.currSnap = this.sim.snapshot(false);
    this.prevSnap = this.currSnap;
    this.detailSnap = this.sim.snapshot();
    this.captureFleet();
    this.fleetPrev = this.fleetCurr;
    this.showResults = false;
    this.track.clear();
    this.incidents.reset();
    this.fleetTrack.clear();
    this.aidTrend.reset();
    this.aidTrendT = undefined;
    this.lineWind.reset();
    // A drill goes on through a Reset of its own start (the next attempt); anything else ends it.
    if (this.drill && this.drill.scenario === JSON.stringify(this.scenario)) this.drill = { ...this.drill, attempt: this.drill.attempt + 1, gun: undefined, crossed: undefined, scored: undefined };
    else this.drill = undefined;
    this.showProtest = false;
    this.resultsShown = false;
    this.finishShown = false;
    this.view?.setBoatType(isSquibType(scenario.boat) ? scenario.boat : DEFAULT_SQUIB_TYPE, boatParams, scenario.helm === 'female' ? 'female' : 'male');
    this.view?.setCourse(this.race?.resolved, this.race?.course, this.dartData?.features?.marks);
    this.view?.setFleet(this.fleetList());
    this.lastWeather = -Infinity; // new conditions: update the sky at the next frame
    this.view?.resetSea(); // and the sea's field at once
    this.accumulator = 0;
    this.telemetry.clear();
    this.showMe = undefined;
    this.lastMainSide = 0;
    if (!this.replay) {
      this.milestones.sessions++;
      this.milestones.firstVisit ??= new Date().toISOString().slice(0, 10);
      saveMilestones(this.milestones);
    }
    this.lastRecordT = -Infinity;
    // New boats, marks or sea: their shaders compile now, behind "Preparing", not in the first frame of the run.
    if (this.view && this.raf) this.warmShaders();
    this.publish(true);
    return true;
  }

  /**
   * The walls standing in the water, solid to the boats: the towns' quays and the yacht club's frontage sea wall
   * (each drawn as a vertical stone face; owner, 6 Nov 2026: the Squib going through solid objects).
   */
  private solidWalls(data = this.dartData): PierInput[] {
    if (!data?.geo) return [];
    return [...quayPiers(data.quays ?? []), ...quayPiers([{ line: [...RDYC_FRONTAGE] }], "the yacht club's sea wall")];
  }

  /** The river traffic of a run (its ferries crab in the run's stream): shared by the physics and the picture. */
  private trafficFor(built: BuiltConditions, scenario: AppScenario, data: DartData | undefined): RiverTraffic | undefined {
    const feats = data?.features;
    if (!feats) return undefined;
    const startMs = built.env.startEpochMs ?? Date.parse(scenario.conditions.startTime);
    return buildRiverTraffic({
      ferries: feats.ferries,
      current: (ms, n, e) => built.env.current((ms - startMs) / 1000, n, e),
      waterLevel: built.env.waterLevel ? (ms) => built.env.waterLevel!((ms - startMs) / 1000) : undefined,
      geo: data.geo,
      moorings: feats.moorings,
      marinas: feats.marinas,
      piers: feats.piers,
    });
  }

  /** Free sailing: the user's boat alone in a one-boat fleet, so moored boats, ferries and walls are solid. */
  private soloFleetFor(sim: Simulation, built: BuiltConditions, traffic: RiverTraffic | undefined, data: DartData | undefined): Fleet {
    const fleet = new Fleet(built.env);
    fleet.add({ id: 'you', name: 'You', sailNumber: 'GBR', colour: 0xf5f5f2, kind: 'human', sim });
    const f = data?.features;
    if (f) fleet.setObstacles({ moored: f.moorings.map((m) => ({ n: m.n, e: m.e, l: m.l, area: m.a, swingDeg: mooringSwingDeg(m.h) })), ferries: f.ferries, traffic, piers: [...raceStructures(f, data.geo), ...this.solidWalls(data)] });
    return fleet;
  }

  /** Validation context: with the River Dart data when it is loaded (land, depth, restrictions). */
  validationContext() {
    const d = this.dartData;
    return {
      projection: DART_PROJECTION,
      seabed: d?.geo,
      inDomain: d?.geo ? (n: number, e: number) => d.geo!.inDomain(n, e) : undefined,
      restrictions: d?.features ? buildRestrictions(d.features) : undefined,
      draft: squibParams().draft,
      ...DART_LEVELS,
      lowWaterOdn: -(d?.geo?.cdBelowOdn ?? 2.62),
    };
  }

  /** One physics step: the whole race (fleet, committee, judges, rules, AI) or the user's boat alone. */
  private stepSim(): void {
    // A recording whose river joined part-way: join it at the same step (review #9).
    if (this.replay?.rec.dartFromStep === this.sim.step && this.dartFromStep === undefined && !this.sim.seabed) this.joinRiverHere();
    if (this.replay && !this.replay.ended && this.sim.step >= this.replay.rec.endStep) {
      // The recording's last checkpoint is where it was saved, usually between the regular ones.
      if (this.sim.step % CHECKPOINT_STEPS !== 0) this.verify(this.sim.step, this.stateHash());
      this.replay.ended = true;
      this.paused = true;
      this.publish(true);
    }
    if (this.replay?.ended) return; // hold at the end of the recording until "Take over"
    // A single activation ends after its moment (in simulated time, so a paused boat keeps it until it sails).
    for (const [a, until] of this.taps) {
      if (this.sim.time >= until) {
        this.taps.delete(a);
        this.held.delete(a);
      }
    }
    if (this.race) this.race.session.step();
    else if (this.soloFleet) this.soloFleet.stepOnce();
    else this.sim.stepOnce();
    if (this.sim.step % CHECKPOINT_STEPS === 0) this.checkpoint();
    if (this.tutorial && this.sim.step % 10 === 0) this.updateTutorial();
    else if (this.exercise && !this.replay && this.sim.step % 10 === 0) this.updateExercise();
    else if (!this.replay && this.prefs.hints && this.hintsAllowed && this.sim.step % 10 === 0) this.updateHints();
    if (this.coach && this.sim.step % 50 === 0) this.updateCoach();
    if (this.race && this.sim.step % 50 === 0) this.updateAidTrend();
    if (this.race && !this.replay && this.sim.step % 100 === 0) this.recordFleetTrack();
    if (!this.replay && this.sim.step % 10 === 0) this.noteRunAssists();
    if (this.sim.step % 6000 === 0) this.keepResumePoint();
    if (this.sim.step % (TRACK_EVERY_S * 100) === 0) this.recordTrack();
    if (this.race && !this.replay && this.sim.step % Math.round(FRAME_EVERY_S * 100) === 0) this.recordFleetFrame();
    if (this.race && this.sim.step % 10 === 0) this.followLine();
    // Only your own sailing counts towards your bests, not a replay of a recording.
    if (this.race && !this.replay && this.sim.step % 50 === 0) this.checkRaceBests();
  }

  /** The coach for a race: the line, the first mark and the conditions at the line when the run begins. */
  private makeCoach(race: NonNullable<SimController['race']>, built: BuiltConditions, scenario: AppScenario): RaceCoach {
    const [a, b] = race.resolved.start;
    const mid = { n: (a.n + b.n) / 2, e: (a.e + b.e) / 2 };
    const w = windFrom(built.env.wind(0, mid.n, mid.e));
    const c = built.env.current(0, mid.n, mid.e);
    const kindOf = (id: string) => race.course.marks.find((m) => m.id === id)?.kind;
    const label = (id: string) => (kindOf(id) === 'committee-boat' ? 'committee boat' : kindOf(id) === 'pin' ? 'pin' : (race.course.marks.find((m) => m.id === id)?.name ?? id));
    const ends = race.course.start.ends;
    return new RaceCoach(
      {
        twsKn: w.speed / 0.514444,
        twdDeg: (w.fromDir * 180) / Math.PI,
        gusts: scenario.conditions.gusts.preset,
        current: Math.hypot(c.n, c.e) > 0.05 ? { setDeg: ((Math.atan2(c.e, c.n) * 180) / Math.PI + 360) % 360, rateKn: Math.hypot(c.n, c.e) / 0.514444 } : undefined,
        line: { a, b },
        endLabels: [label(ends[0]), label(ends[1])],
        firstMark: race.resolved.legs[0]?.target ?? mid,
        sequence: race.session.committee.opts.sequence,
        competitors: race.session.fleet.boats.length - 1,
      },
      race.session.humanPolar,
    );
  }

  /** Every half second of a race: what the coach sees of your boat; the debrief once you are done. */
  private updateCoach(): void {
    const r = this.race;
    const coach = this.coach;
    if (!r || !coach) return;
    const s = this.sim.snapshot(false);
    const t = s.t;
    const session = r.session;
    const st = session.judgeOf('you').state(t);
    const leg = r.resolved.legs[st.legIndex];
    coach.update({
      t, n: s.n, e: s.e, stw: s.stw, vmg: s.vmg, tws: s.tws, twd: s.twd, twa: s.twa, heel: s.heel,
      rudderFrac: s.rudder / this.sim.params.rudder.maxAngle,
      mainLuff: s.forces.main.luff, mainStall: s.forces.main.stall, mainSheet: this.sim.currentSheet('main'), autoMain: s.input.autoMain, flatten: s.input.flatten ?? 0,
      race: { phase: st.phase, toStart: session.committee.startTime - t, ocs: st.ocs, mark: leg?.target, penaltyOwed: session.owesPenalty('you') },
    });
    const done = st.phase === 'finished' || session.outOfRace('you') || session.committee.finished || session.committee.abandoned;
    if (done && !this.debrief) {
      const row = session.results().find((x) => x.id === 'you');
      this.debrief = coach.debrief({ place: row?.place ?? undefined, fleet: session.fleet.boats.length, incidents: session.incidents.filter((i) => i.atFault === 'you').length });
      this.publish(true);
    }
  }

  /** Whether the race coach is shown (in races). */
  get coachEnabled(): boolean {
    return this.coachOn;
  }

  /** Show or hide the race coach's briefing and tips (remembered in this browser). */
  toggleCoach(force?: boolean): void {
    this.coachOn = force ?? !this.coachOn;
    writeFlag('squib.coach', this.coachOn);
    this.publish(true);
  }

  /** Start a quick race (one step: competitors, level, venue and conditions). Returns a summary, or undefined. */
  startQuickRace(o: QuickRaceOptions): { summary: string; note?: string } | undefined {
    const live = this.weatherSources.find((w) => w.kind === 'live');
    const liveTide = this.tideSources.find((t) => t.kind === 'live');
    const q = quickRaceScenario(o, this.scenario, live, liveTide);
    // Today's challenge is sailed with the waves felt only from the first day after they arrived, so no day's challenge
    // changes how it is sailed part-way through (CHALLENGE_WAVES_FROM).
    const waves = o.challenge ? o.challenge.slice(10, 20) >= CHALLENGE_WAVES_FROM && featureOn('waves') : undefined;
    if (!this.restart(q.scenario, waves === undefined ? {} : { waves })) return undefined;
    // Today's challenge keeps its best apart (it stays the challenge through a Reset of the same race).
    this.raceTag = o.challenge ? { key: o.challenge, scenario: JSON.stringify(q.scenario) } : undefined;
    if (this.paused) this.togglePause();
    return { summary: q.summary, note: q.note };
  }

  /**
   * A start drill (src/app/startLine.ts): a race set up as usual but sailed for its start, which is scored once you
   * have started (or half a minute after the gun); then the same start again, or a new wind.
   */
  startDrill(o: QuickRaceOptions, keepHistory = false): { summary: string; note?: string } | undefined {
    const prev = keepHistory ? this.drill : undefined;
    this.drill = undefined;
    const r = this.startQuickRace(o);
    if (!r) return undefined;
    this.drill = { options: o, scenario: JSON.stringify(this.scenario), attempt: (prev?.attempt ?? 0) + 1, history: prev?.history ?? [] };
    this.publish(true);
    return r;
  }

  /** The drill again: the same start (`newWind`: a fresh draw of the random conditions). */
  drillAgain(newWind = false): void {
    const d = this.drill;
    if (!d) return;
    if (!newWind) {
      this.restart();
      return;
    }
    this.startDrill({ ...d.options, seed: 1 + Math.floor(Math.random() * 9998) }, true);
  }

  /** Stop drilling: the race goes on as an ordinary race. */
  endDrill(): void {
    this.drill = undefined;
    this.publish(true);
  }

  get drilling(): boolean {
    return !!this.drill;
  }

  /** The ends of the start line in words: the committee boat, the pin end, or the mark's name. */
  private endLabels(r: NonNullable<SimController['race']>): [string, string] {
    const kindOf = (id: string) => r.course.marks.find((m) => m.id === id)?.kind;
    const label = (id: string) => (kindOf(id) === 'committee-boat' ? 'the committee boat' : kindOf(id) === 'pin' ? 'the pin end' : (r.course.marks.find((m) => m.id === id)?.name ?? id));
    const [ia, ib] = r.course.start.ends;
    return [label(ia), label(ib)];
  }

  /** Ten times a second in a race: the wind at the line followed; in a drill, the gun and your start caught and scored. */
  private followLine(): void {
    const r = this.race!;
    const [a, b] = r.resolved.start;
    const t = this.sim.time;
    this.lineWind.update(this.sim.env.wind(t, (a.n + b.n) / 2, (a.e + b.e) / 2), 0.1);
    const d = this.drill;
    if (!d || d.scored || this.replay) return;
    const cm = r.session.committee;
    const st = r.session.judgeOf('you').state(t);
    const s = this.sim.snapshot(false);
    const vel = { n: s.sog * Math.cos(s.cog), e: s.sog * Math.sin(s.cog) };
    const first = r.resolved.legs[0]?.target ?? { n: (a.n + b.n) / 2, e: (a.e + b.e) / 2 };
    // A general recall moves the gun: catch it again.
    if (d.gun && d.gun.t !== cm.startTime) d.gun = undefined;
    if (!d.gun && t >= cm.startTime) d.gun = { t: cm.startTime, pos: { n: s.n, e: s.e }, vel, bias: lineBias([a, b], first, this.lineWind.value ?? vel), ocs: st.ocs };
    if (st.startTime !== undefined && !d.crossed) d.crossed = { n: s.n, e: s.e };
    const done = d.gun && ((st.startTime !== undefined && t >= st.startTime + 2) || t >= cm.startTime + DRILL_SCORE_AFTER_S);
    if (!done || !d.gun) return;
    d.scored = scoreStart({ attempt: d.attempt, line: [a, b], firstMark: first, gunT: d.gun.t, startedT: st.startTime, ocs: d.gun.ocs, atGun: d.gun.pos, velocityAtGun: d.gun.vel, crossed: d.crossed, bias: d.gun.bias });
    d.history = [...d.history, d.scored].slice(-DRILL_HISTORY);
    this.publish(true);
  }

  /**
   * Reset from the toolbar or R. Once the start signal has gone (and until you finish), ask first: one key
   * would otherwise throw the race away (error prevention). Otherwise reset at once.
   */
  requestReset(): void {
    // In an exercise, Reset starts the attempt (or the warm-up) again from its own start. In a review or the result
    // it only restarts the boat: the attempt reviewed is kept.
    if (this.exercise) {
      const stage = this.exercise.engine.state.stage;
      if (stage === 'attempt' || stage === 'intro') this.exerciseRestartAttempt();
      else this.restart();
      return;
    }
    if (this.raceAtStake()) {
      this.confirmReset = true;
      this.publish(true);
      return;
    }
    this.restart();
  }

  /** A race the user would lose by starting again or starting something else: from its start signal to your finish. */
  private raceAtStake(): boolean {
    const judge = this.race?.session.judgeOf('you');
    return !!judge && !this.replay && this.sim.time >= judge.startSignalTime && judge.phase !== 'finished';
  }

  // ------------------------------------------------------- leaving the current activity

  /** Waiting for the user to confirm leaving a race in progress: what would start instead. */
  private leave?: { what: string; start: () => void };

  /**
   * Start something else: another scenario, a race, the tutorial, new settings, a replay. During a race that has
   * started (when Reset asks too) ask first, since the race would be lost; otherwise start it at once.
   * `what` says it in a few words ("Loading Fog in the harbour").
   */
  leaveTo(what: string, start: () => void): void {
    if (this.raceAtStake()) {
      this.leave = { what, start };
      this.publish(true);
      return;
    }
    start();
  }

  answerLeave(go: boolean): void {
    const l = this.leave;
    this.leave = undefined;
    if (go && l) l.start();
    this.publish(true);
  }

  /** Start a session and sail: a restart, then on from a pause (a new activity starts moving, as a quick race does). */
  startSession(scenario: AppScenario): boolean {
    if (!this.restart(scenario)) return false;
    this.resume();
    return true;
  }

  /**
   * Free sailing from whatever is running: a replay hands over where it is, the tutorial ends where the boat is,
   * and a course with its fleet is left (the place, conditions and boat stay); then the boat sails.
   */
  /** Read the progress kept in this browser again (after a backup is restored: design handover item 25). */
  reloadProgress(): void {
    this.lessonProgress = loadLessonProgress();
    this.publish(true);
  }

  /**
   * Race the same race again (design handover item 10): the same scenario (course, wind, tide, fleet, start sequence,
   * random seed), the same rules setting and the same tag (today's challenge, the weekly course), so the new time is
   * compared like with like (item 6). Only once you are out of the race: nothing is thrown away.
   */
  raceAgain(): boolean {
    if (!this.race || this.raceAtStake() || this.replay) return false;
    this.showResults = false;
    const ok = this.restart(this.scenario, { markRoomPenalties: this.runMarkRoomPenalties, aiSpinPolar: this.runAiSpinPolar, waves: this.runWaves });
    if (ok) this.resume();
    return ok;
  }

  freeSail(): void {
    if (this.replay) this.takeOver();
    if (this.tutorial) this.endLesson();
    if (this.exercise) this.endExercise(false);
    if (this.race) {
      const free = structuredClone(this.scenario);
      delete free.course;
      delete free.race;
      delete free.fleet;
      if (!this.restart(free)) return;
    }
    this.resume();
  }

  private resume(): void {
    if (!this.paused) return this.publish(true);
    this.paused = false;
    this.lastFrame = performance.now();
    this.publish(true);
  }

  answerReset(reset: boolean): void {
    this.confirmReset = false;
    if (reset) this.restart();
    else this.publish(true);
  }

  /**
   * What makes this race's time comparable (design handover item 6): the course and its shape, laps, the wind band at
   * the line when the race began, the fleet, the boat, the spinnaker, the rules and whether any assist was used.
   */
  raceIdentity(): RaceIdentity {
    const r = this.race!;
    const [a, b] = r.resolved.start;
    const mid = { n: (a.n + b.n) / 2, e: (a.e + b.e) / 2 };
    const legs: number[] = [];
    let from = mid;
    for (const leg of r.resolved.legs) {
      legs.push(Math.hypot(leg.target.n - from.n, leg.target.e - from.e));
      from = leg.target;
    }
    const w = this.built ? windFrom(this.built.env.wind(0, mid.n, mid.e)) : undefined;
    return {
      course: r.course.name,
      laps: r.course.laps,
      geometry: courseGeometry(legs, Math.hypot(b.n - a.n, b.e - a.e)),
      windBand: windBand(w ? w.speed / 0.514444 : 0),
      fleet: r.session.fleet.boats.length,
      boat: isSquibType(this.scenario?.boat) ? this.scenario!.boat! : DEFAULT_SQUIB_TYPE,
      spinnaker: this.scenario?.spinnaker === true,
      rules: `${RULESET}${this.runMarkRoomPenalties ? '+rule18' : ''}${this.runWaves ? '+waves' : ''}`,
      assistance: this.social.ui().assist.independent ? 'independent' : 'assisted',
    };
  }

  /** A clean start and a finish are compared with your bests in this browser, once each per race. */
  private checkRaceBests(): void {
    const r = this.race!;
    const t = this.sim.time;
    const cm = r.session.committee;
    const st = r.session.judgeOf('you').state(t);
    if (!this.raceBest.start && st.startTime !== undefined) {
      const delayS = Math.max(0, st.startTime - cm.startTime);
      const kn = this.sim.snapshot(false).stw / 0.514444;
      this.raceBest.start = { delayS, kn: Math.round(kn * 10) / 10, ...recordStart(delayS, new Date(), kn) };
      this.publish(true);
    }
    if (!this.raceBest.finish && st.phase === 'finished' && st.finishTime !== undefined && st.startTime !== undefined) {
      const timeS = st.finishTime - cm.startTime;
      const key = this.raceTag?.key;
      if (key) {
        const label = key.endsWith(':long') ? `This week's long course (${key.slice(7, -5)})` : key.startsWith('weekly:') ? `This week's course (${key.slice(7)})` : `Today's challenge (${key.slice(10)})`;
        this.raceBest.finish = { timeS, label, ...recordRaceTime(key, label, timeS) };
      } else {
        // An ordinary race: compared only with the same identity; other conditions shown apart (item 6).
        const id = this.raceIdentity();
        const label = raceIdentityLabel(id);
        const other = otherConditionsBest(loadBests(), id);
        this.raceBest.finish = { timeS, label, ...recordRaceTime(raceIdentityKey(id), label, timeS), ...(other ? { other: { timeS: other.timeS, label: other.label } } : {}) };
      }
      const label = this.raceBest.finish.label;
      if (!this.replay) this.social.onFinish(key, label, timeS, st.events, cm.startTime);
      this.publish(true);
    }
  }

  // ------------------------------------------------------------- lessons

  /** Start a lesson (src/app/lessons.ts): its own water and wind, steps checked as you sail. Default: the next one not done. */
  startLesson(id?: LessonId): void {
    const lesson = id ? lessonById(id) : nextLessonFor(this.lessonProgress);
    this.endExercise(false);
    this.endLesson();
    if (!this.restart(structuredClone(lesson.scenario), { initialInput: lesson.input, waves: false })) return;
    this.lesson = lesson;
    this.tutorial = new Tutorial(lesson.steps);
    const s = this.sim.state;
    const b = ((lesson.target?.bearingDeg ?? 0) * Math.PI) / 180;
    this.lessonTarget = lesson.target ? { n: s.n + Math.cos(b) * lesson.target.distM, e: s.e + Math.sin(b) * lesson.target.distM } : undefined;
    this.lessonResult = undefined;
    this.paused = false;
    this.lastFrame = performance.now();
    this.applyTutorialInput();
    this.applyTeaching();
    this.publish(true);
  }

  // ------------------------------------------------------------- exercises (src/app/exercises)

  /** Start an exercise: a warm-up, then attempts that each start the boat afresh (training slice §7–§8). */
  startExercise(id: ExerciseId): void {
    this.endLesson();
    this.endExercise(false);
    const info = EXERCISES.find((e) => e.id === id)!;
    const thresholds = loadThresholds();
    const spec = buildExercise(id, thresholds, this.steeringMode);
    this.exercise = { info, engine: new Exercise(spec.def), spec, scenarioKey: '', changed: thresholdsChanged(thresholds), overlay: true, lastKey: '' };
    // A free-sailing hint (and its "show me") does not carry into the exercise: the exercise has its own help.
    this.hints.dismiss();
    this.showMe = undefined;
    this.applyExerciseSetup();
    this.publish(true);
  }

  /** The engine asked for the boat to be set up afresh (the warm-up, a new attempt, or a restart). */
  private applyExerciseSetup(): void {
    const x = this.exercise;
    const setup = x?.engine.pendingSetup;
    if (!x || !setup) return;
    x.engine.pendingSetup = undefined;
    const start = setup.intro ? { autoMain: true, autoJib: true, autoCrew: true, overlay: true, help: 'auto' as const } : setup.plan.start;
    const scenario = x.spec.scenario(setup.plan);
    x.scenarioKey = JSON.stringify(scenario);
    x.overlay = start.overlay;
    this.exerciseRestarting = true;
    try {
      if (!this.restart(scenario, { initialInput: x.spec.input(start), waves: false })) return;
    } finally {
      this.exerciseRestarting = false;
    }
    // The exercise's mark (drawn as the lesson buoy, whatever the overlay).
    this.lessonTarget = x.spec.mark;
    this.paused = false;
    this.lastFrame = performance.now();
    this.applyTeaching();
  }

  private exerciseSample() {
    const twd = (this.sim.snapshot(false).twd * 180) / Math.PI;
    return { ...this.lessonSample(), mainSheet: this.sim.currentSheet('main'), jibSheet: this.sim.currentSheet('jib'), overlay: !!this.exercise?.overlay, twdDeg: ((twd % 360) + 360) % 360 };
  }

  /** Every 0.1 s of simulated time: the engine checks the phase, raises help, and may ask for a new set-up. */
  private updateExercise(): void {
    const x = this.exercise!;
    if (x.engine.finished) return;
    x.engine.update(this.exerciseSample());
    this.afterExerciseChange();
  }

  private afterExerciseChange(): void {
    const x = this.exercise;
    if (!x) return;
    if (x.engine.pendingSetup) this.applyExerciseSetup();
    if (x.engine.finished && x.saved === undefined) {
      x.saved = saveRun({ exercise: x.info.id, at: new Date().toISOString(), build: BUILD_ID, thresholdsChanged: x.changed, status: CONTENT_STATUS, attempts: x.engine.records, help: x.engine.log });
      this.exerciseRuns = undefined;
    }
    const st = x.engine.state;
    const key = `${st.stage}|${st.attempt}|${st.phase?.id}|${st.done}|${st.help?.level}|${st.help?.id}|${Math.round(st.progress * 10)}|${st.readout ?? ''}`;
    if (key !== x.lastKey) {
      x.lastKey = key;
      this.publish(true);
    }
  }

  /** Next: end the warm-up, skip a phase, or go on to the next attempt after a review. */
  exerciseNext(): void {
    this.exercise?.engine.next();
    this.afterExerciseChange();
    this.publish(true);
  }

  /** The learner's prediction before the first attempt (or skip it with exerciseNext). */
  exercisePredict(choice: string): void {
    this.exercise?.engine.predict(choice);
    this.afterExerciseChange();
    this.publish(true);
  }

  /** The learner asks for help (one level more, logged as asked for). */
  exerciseHelp(): void {
    this.exercise?.engine.askHelp();
    this.afterExerciseChange();
    this.publish(true);
  }

  /** Start the current attempt again from its own start. */
  exerciseRestartAttempt(): void {
    this.exercise?.engine.restartAttempt();
    this.afterExerciseChange();
    this.publish(true);
  }

  /** Show or hide the teaching overlay in an exercise (shown counts as assistance for the attempt). */
  setExerciseOverlay(on: boolean): void {
    if (!this.exercise) return;
    this.exercise.overlay = on;
    if (on) this.exercise.engine.noteAssists({ overlay: true });
    this.applyTeaching();
    this.publish(true);
  }

  endExercise(publish = true): void {
    if (!this.exercise) return;
    this.exercise = undefined;
    if (!this.lesson) this.lessonTarget = undefined;
    this.applyTeaching();
    if (publish) this.publish(true);
  }

  /** How many runs of each exercise this browser keeps (read when they change, not every frame). */
  private exerciseRuns?: Map<string, number>;

  private exerciseList(): UiState['exercises'] {
    if (!this.exerciseRuns) {
      this.exerciseRuns = new Map();
      for (const r of loadRuns()) this.exerciseRuns.set(r.exercise, (this.exerciseRuns.get(r.exercise) ?? 0) + 1);
    }
    return EXERCISES.map((e) => ({ ...e, runs: this.exerciseRuns!.get(e.id) ?? 0 }));
  }

  /** The exercise records kept in this browser, as a file's text (nothing personal: attempts, help and build). */
  exportExerciseRecords(): string {
    return exportRuns();
  }

  /** The exercise thresholds in use (shipped, or an instructor's for this browser), as a file's text. */
  exportThresholds(): string {
    return JSON.stringify({ schema: 'squib-exercise-thresholds-override/1', note: 'Values only; every one provisional (E). Units and sources: data/exercises/thresholds.json.', ...loadThresholds() }, null, 1);
  }

  /** Load an instructor's thresholds file for this browser (unknown keys and bad values are ignored). */
  importThresholds(text: string): string {
    let raw: unknown;
    try {
      raw = JSON.parse(text);
    } catch {
      return 'Not a JSON file.';
    }
    const t = mergeThresholds(raw);
    if (!thresholdsChanged(t)) return 'The file holds no changed thresholds: nothing was changed.';
    if (!saveThresholds(t)) return 'This browser does not allow saving settings.';
    return 'Thresholds loaded for this browser: exercises started from now use them, and their results say so.';
  }

  resetExerciseThresholds(): string {
    resetThresholds();
    return 'Back to the shipped thresholds.';
  }

  importExerciseRecords(text: string): ReturnType<typeof importRuns> {
    const r = importRuns(text);
    this.exerciseRuns = undefined;
    this.publish(true);
    return r;
  }

  /** An exercise named in the address (?exercise=tack-recover): an instructor's repeatable set-up as a link. */
  private openExerciseLink(): void {
    if (typeof location === 'undefined') return;
    const id = new URLSearchParams(location.search).get('exercise');
    if (isExerciseId(id) && !this.exercise) this.startExercise(id);
  }

  /** The lessons began as one tutorial; "Learn to sail" starts the next lesson not yet done. */
  startTutorial(): void {
    this.startLesson();
  }

  endTutorial(): void {
    this.endLesson();
    this.publish(true);
  }

  private endLesson(): void {
    this.tutorial = undefined;
    this.lesson = undefined;
    this.lessonTarget = undefined;
    this.lessonResult = undefined;
    this.applyTeaching();
  }

  tutorialNext(): void {
    this.tutorial?.next();
    this.applyTutorialInput();
    this.checkLessonDone();
    this.publish(true);
  }

  tutorialBack(): void {
    this.tutorial?.back();
    this.applyTutorialInput();
    this.publish(true);
  }

  private applyTutorialInput(): void {
    const t = this.tutorial;
    if (!t?.pendingInput) return;
    this.sim.setInput(quantiseInput(this.handOver(t.pendingInput)));
    t.pendingInput = undefined;
  }

  /** The teaching overlay: the lesson's parts during a lesson, else all of them when switched on (or none). */
  /** Gust outlines: when chosen in Settings, and in a race only if also chosen for races. */
  /** The tide 1 … 6 hours before now (m ODN), for the foreshore's wetness; worked out again each minute of sim time. */
  private tideHistory(sim: Simulation): number[] | undefined {
    const level = sim.env.waterLevel;
    if (!level) return undefined;
    const minute = Math.floor(sim.time / 60);
    if (this.tideHist && this.tideHist.sim === sim && this.tideHist.minute === minute) return this.tideHist.levels;
    const levels = [1, 2, 3, 4, 5, 6].map((h) => level(sim.time - h * 3600));
    this.tideHist = { sim, minute, levels };
    return levels;
  }
  private tideHist?: { sim: Simulation; minute: number; levels: number[] };

  private applyGustOutlines(): void {
    if (this.view) this.view.gustOutlines.visible = this.prefs.gustOutlines && (!this.race || this.prefs.gustOutlinesInRaces);
  }

  private applyTeaching(): void {
    this.applyGustOutlines();
    const parts: OverlayPart[] = this.lesson
      ? this.lesson.overlay
      : this.exercise
        ? this.exercise.overlay ? this.exercise.spec.overlay : []
        : this.teachingOn ? ['heading', 'cog', 'current', 'wind', 'vmg'] : [];
    this.view?.setTeaching(parts, this.lessonTarget);
  }

  /**
   * The interface level: kept in this browser, and it sets the defaults it governs (the teaching overlay, the
   * coach, all the instruments, the dock's advanced controls), each of which can still be changed by hand.
   */
  setLevel(l: InterfaceLevel): void {
    this.interfaceLevel = l;
    saveLevel(l);
    const d = levelDefaults(l);
    this.teachingOn = d.teaching;
    writeFlag('squib.teaching', d.teaching);
    this.coachOn = d.coach;
    writeFlag('squib.coach', d.coach);
    this.raceAidsOn = d.raceAids;
    writeFlag('squib.raceAids', d.raceAids);
    this.showLabels = d.labels;
    // On a phone upright the instruments stay a compact strip at Expert too ("All instruments" a tap away), so the water
    // keeps at least half the screen (fixes of 21 Nov 2026, §2.4: the full panel covered most of it).
    const phone = typeof matchMedia === 'function' && matchMedia('(pointer: coarse) and (max-width: 700px)').matches;
    try {
      localStorage.setItem('squib.instruments.more', d.allInstruments && !phone ? '1' : '0');
    } catch {
      // storage unavailable
    }
    this.applyTeaching();
    this.publish(true);
  }

  get level(): InterfaceLevel {
    return this.interfaceLevel;
  }

  get teachingEnabled(): boolean {
    return this.teachingOn;
  }

  /** The teaching overlay outside the lessons (kept in this browser). */
  toggleTeaching(force?: boolean): void {
    // In an exercise the overlay is the exercise's own (and counts as assistance while it shows).
    if (this.exercise) {
      this.setExerciseOverlay(force ?? !this.exercise.overlay);
      return;
    }
    this.teachingOn = force ?? !this.teachingOn;
    writeFlag('squib.teaching', this.teachingOn);
    this.applyTeaching();
    this.publish(true);
  }

  /** Hints when you are stuck, and the first-sail milestones (src/app/hints.ts). */
  private updateHints(): void {
    const s = this.sim.snapshot(false);
    const KN = 0.514444;
    const R2D = 180 / Math.PI;
    const stwKn = s.stw / KN;
    // Milestones: the first time she sails at 2 kn, the first tack.
    const m = this.milestones;
    let changed = false;
    if (m.firstSailS === undefined && stwKn > 2) {
      m.firstSailS = Math.round(s.t);
      changed = true;
    }
    if (this.lastMainSide && s.mainSide !== this.lastMainSide && Math.abs(s.twa) * R2D < 90 && m.firstTackS === undefined) {
      m.firstTackS = Math.round(s.t);
      changed = true;
    }
    this.lastMainSide = s.mainSide;
    let ferryM: number | undefined;
    const fleet = this.race?.session.fleet ?? this.soloFleet;
    // Only where the traffic can be (its routes' box): elsewhere there is nothing to be close to.
    if (fleet && fleet.nearFerries(s.n, s.e)) {
      for (const v of fleet.ferriesAt(s.t)) {
        if (!v.moving || !(v.kind === 'tug-float' || v.kind === 'floating-bridge' || v.kind === 'passenger-ferry' || v.kind === 'paddle-steamer' || v.kind === 'river-cruiser')) continue;
        const d = Math.hypot(v.n - s.n, v.e - s.e) - v.length / 2;
        ferryM = Math.min(ferryM ?? Infinity, d);
      }
    }
    const sample: HintSample = {
      t: s.t,
      twaDeg: Math.abs(s.twa) * R2D,
      stwKn,
      sogKn: s.sog / KN,
      heelDeg: Math.abs(s.heel) * R2D,
      grounded: s.grounded,
      main: sailState(s.forces.main, s.boomMain),
      jib: sailState(s.forces.jib, s.boomJib),
      autoMain: s.input.autoMain,
      autoJib: s.input.autoJib,
      // The harbour's 6 kn limit runs from Castle Ledge buoy (n −1651 here) up the river (harbour guide).
      inHarbour: !!this.dartData?.geo && s.n > -1651 && s.n < 9000,
      ferryM,
    };
    const was = this.hints.current?.id;
    const h = this.hints.update(sample);
    if (h) {
      m.hintsShown++;
      changed = true;
      saveSeenHints(this.hints.seenIds);
    }
    if (changed) saveMilestones(m);
    if (h || was !== this.hints.current?.id) this.publish(true);
  }

  /** Close the hint showing. */
  dismissHint(): void {
    this.hints.dismiss();
    this.publish(true);
  }

  /** The hint's "Show me": the boat sails out of it herself for a few seconds, or the crew take the sheets. */
  hintShowMe(): void {
    const a = this.hints.current?.showMe?.action;
    if (!a) return;
    this.milestones.showMeUsed++;
    saveMilestones(this.milestones);
    if (a.kind === 'auto-sheets') this.sim.setInput({ autoMain: true, autoJib: true });
    else this.showMe = { action: a, until: this.sim.time + a.seconds, side: Math.sign(this.sim.snapshot(false).twa) || 1 };
    this.hints.dismiss();
    this.publish(true);
  }

  /** What the lesson sees of the boat now. */
  private lessonSample() {
    const s = this.sim.snapshot(false);
    const R2D = 180 / Math.PI;
    const KN = 0.514444;
    let race: { toStart: number; ocs: boolean; startedAt?: number; signalAt: number } | undefined;
    if (this.race) {
      const cm = this.race.session.committee;
      const st = this.race.session.judgeOf('you').state(s.t);
      race = { toStart: cm.startTime - s.t, ocs: st.ocs, startedAt: st.startTime, signalAt: cm.startTime };
    }
    const tg = this.lessonTarget;
    return {
      t: s.t,
      headingDeg: s.heading * R2D,
      twaDeg: Math.abs(s.twa) * R2D,
      stwKn: s.stw / KN,
      mainSide: s.mainSide,
      main: sailState(s.forces.main, s.boomMain),
      autoMain: s.input.autoMain,
      autoCrew: s.input.autoCrew,
      crewHike: s.input.crewHike,
      n: s.n,
      e: s.e,
      sogKn: s.sog / KN,
      vmgKn: s.vmg / KN,
      awsKn: s.aws / KN,
      jib: sailState(s.forces.jib, s.boomJib),
      autoJib: s.input.autoJib,
      targetDistM: tg ? Math.hypot(tg.n - s.n, tg.e - s.e) : undefined,
      targetBearingRelDeg: tg ? ((((Math.atan2(tg.e - s.e, tg.n - s.n) - s.heading) * R2D) % 360) + 540) % 360 - 180 : undefined,
      targetBearingDeg: tg ? (((Math.atan2(tg.e - s.e, tg.n - s.n) * R2D) % 360) + 360) % 360 : undefined,
      race,
    };
  }

  /** Every 0.1 s of simulated time: check the step's goal; move on 2 s after it is met. */
  private updateTutorial(): void {
    const t = this.tutorial!;
    t.update(this.lessonSample());
    const since = t.sinceDone(this.sim.time);
    if (since !== undefined && since >= 2 && t.state.index < t.state.total - 1) {
      t.next();
      this.applyTutorialInput();
      this.checkLessonDone();
      this.publish(true);
    }
  }

  /** On reaching the lesson's last step: its result card, and the lesson recorded in this browser (done if no step was skipped). */
  private checkLessonDone(): void {
    const t = this.tutorial;
    const l = this.lesson;
    if (!t || !l || !t.finished || this.lessonResult) return;
    // Complete only if every step with a goal was sailed; reaching the end by skipping is recorded as such.
    const { skipped, required } = t.outcome;
    const { progress, complete } = saveLessonResult(l.id, skipped);
    this.lessonProgress = progress;
    const next = lessonAfter(l.id);
    this.lessonResult = { lines: l.result(t.record), complete, skipped, steps: required.length, next: next && { id: next.id, title: next.title } };
  }

  /** The whole run's state hash: every boat (and so, through determinism, everything else). */
  stateHash(): string {
    return this.race ? this.race.session.stateHash() : this.soloFleet ? this.soloFleet.stateHash() : this.sim.stateHash();
  }

  private checkpoint(): void {
    const step = this.sim.step;
    const hash = this.stateHash();
    this.checkpoints.push([step, hash]);
    this.verify(step, hash);
  }

  /** In a replay, compare a state hash with the recording's for the same step (if it has one). */
  private verify(step: number, hash: string): void {
    const r = this.replay;
    if (!r) return;
    const expected = r.rec.checkpoints.find((c) => c[0] === step);
    if (!expected) return;
    if (expected[1] === hash && r.divergedAt === undefined) {
      r.matched++;
      r.verifiedTo = step * DT;
    } else if (r.divergedAt === undefined) r.divergedAt = step * DT;
  }

  // ------------------------------------------------------------ recordings

  /** The run so far as a recording (the replay file). */
  saveRecording(title = 'Squib session'): Recording {
    const sc = structuredClone(this.scenario);
    // Carry the course itself, so the replay does not depend on this browser's course library.
    if (this.race) sc.course = { source: 'inline', course: structuredClone(this.race.course) };
    const checkpoints = this.checkpoints.filter((c) => c[0] <= this.sim.step);
    if (!checkpoints.length || checkpoints[checkpoints.length - 1]![0] !== this.sim.step) checkpoints.push([this.sim.step, this.stateHash()]);
    // The compact form when every input is on the player's grid (package C); else the rows, as before.
    const compact = encodeInputsCompact(this.sim.inputLog);
    const inputs = compact ? undefined : encodeInputs(this.sim.inputLog);
    return {
      schema: compact ? REPLAY_SCHEMA_COMPACT : recordingSchema(inputs!, this.dartFromStep),
      created: new Date().toISOString(),
      title,
      build: BUILD_ID,
      scenario: sc,
      initialInput: this.initialInput,
      // What this run sailed on (river data that arrived and waits for the next start is not part of it).
      dart: this.sim.seabed ? 'loaded' : 'none',
      ...(this.dartFromStep === undefined ? {} : { dartFromStep: this.dartFromStep }),
      // A race sailed with rule 18's penalties on says so (its replay rules the same way); absent: off (§2.2).
      ...(this.race && this.runMarkRoomPenalties ? { markRoomPenalties: true } : {}),
      // A race with spinnakers whose AI steered by its spinnaker table says so; absent: the table without one (§2.3).
      ...(this.race && this.runAiSpinPolar && this.race.session.fleet.boats.some((b) => b.kind === 'ai' && !!b.sim.params.spin) ? { aiSpinPolar: true } : {}),
      // A run in which the boats felt the waves says so; absent: a flat sea (every run recorded before 29 Dec 2026).
      ...(this.runWaves ? { waves: true } : {}),
      ...(compact ? { inputsQ: compact } : { inputs }),
      checkpoints,
      endStep: this.sim.step,
    };
  }

  /** Play a recording back: same scenario and starting input, the user's inputs fed step by step, checked. */
  startReplay(json: unknown): boolean {
    let rec: Recording;
    try {
      rec = parseRecording(json);
    } catch (err) {
      this.scenarioError = (err as Error).message;
      this.publish(true);
      return false;
    }
    const notes: string[] = [];
    const dartNow = this.dartData?.geo ? 'loaded' : 'none';
    if (rec.dart !== dartNow) notes.push(`Recorded ${rec.dart === 'loaded' ? 'with' : 'without'} the River Dart data, played ${dartNow === 'loaded' ? 'with' : 'without'} it: it will not match.`);
    if (rec.build !== BUILD_ID) notes.push(`Recorded with build ${rec.build}; this is ${BUILD_ID}. A different build may not reproduce it exactly.`);
    if (rec.dartFromStep !== undefined && dartNow === 'loaded') notes.push(`The River Dart joined this run ${Math.round(rec.dartFromStep / 100)} s in; it joins the replay there too.`);
    if (!this.restart(rec.scenario, { initialInput: rec.initialInput, keepReplay: true, openWater: rec.dartFromStep !== undefined, markRoomPenalties: rec.markRoomPenalties === true, aiSpinPolar: rec.aiSpinPolar === true, waves: rec.waves === true })) return false;
    this.replay = { rec, inputs: recordingLog(rec), next: 0, matched: 0, total: rec.checkpoints.length, verifiedTo: 0, ended: false, notes };
    this.held.clear();
    this.taps.clear();
    this.paused = false;
    this.publish(true);
    return true;
  }

  // ------------------------------------------------------------ continue where you left off

  /** Keep the run so far in this browser (free sailing and races, after the first 30 s; not lessons or replays). */
  private keepResumePoint(): void {
    // Not while last visit's run is still on offer (unanswered), so ignoring the card for a minute does not lose it.
    if (this.resumePoint || this.replay || this.catchUp || this.tutorial || this.sim.time < RESUME_MIN_S) return;
    if (this.race && this.race.session.judgeOf('you').phase === 'finished') return;
    const loc = START_LOCATIONS.find((l) => l.id === this.scenario.startLocation)?.label ?? this.scenario.startLocation;
    const label = this.race ? `Race: ${this.race.course.name}` : `Free sailing from ${loc.charAt(0).toLowerCase()}${loc.slice(1)}`;
    saveResume({ rec: this.saveRecording('Where you left off'), label, savedAt: new Date().toISOString() });
  }

  /**
   * Sail the kept run again, step by step and as fast as the device allows (a little at a time, so the page keeps
   * drawing), to where it was left; then hand over. The same build lands exactly there; another may differ a little.
   */
  continueSession(): boolean {
    const p = this.resumePoint;
    if (!p) return false;
    this.resumePoint = undefined;
    if (!this.startReplay(p.rec)) {
      this.publish(true);
      return false;
    }
    this.catchUp = { from: this.sim.step, to: p.rec.endStep };
    this.paused = true;
    const chunk = () => {
      if (!this.catchUp || !this.replay) return;
      const t0 = performance.now();
      while (this.sim.step < this.catchUp.to && !this.replay.ended && performance.now() - t0 < CATCH_UP_SLICE_MS) {
        this.stepSim();
        if (this.sim.step % 10 === 0) this.recordTelemetry(this.sim.snapshot());
      }
      if (this.sim.step < this.catchUp.to && !this.replay.ended) {
        this.publish(true);
        setTimeout(chunk, 0);
        return;
      }
      this.catchUp = undefined;
      this.currSnap = this.sim.snapshot(false);
      this.prevSnap = this.currSnap;
      this.captureFleet();
      this.fleetPrev = this.fleetCurr;
      this.takeOver();
    };
    this.publish(true);
    setTimeout(chunk, 0);
    return true;
  }

  /** "Start fresh": forget the kept run. */
  dismissResume(): void {
    this.resumePoint = undefined;
    clearResume();
    this.publish(true);
  }

  /** Stop the replay here and sail on from this point (the recording continues from the replayed part). */
  takeOver(): void {
    this.replay = undefined;
    this.catchUp = undefined;
    this.ghostLoading = undefined;
    this.timeScale = 1;
    this.held.clear();
    this.taps.clear();
    this.paused = false;
    this.publish(true);
  }

  setTimeScale(x: number): void {
    this.timeScale = [1, 2, 4, 8].includes(x) ? x : 1;
    this.publish(true);
  }

  private contactText(): string | undefined {
    const events = this.race?.session.fleet.events ?? this.soloFleet?.events ?? [];
    for (let i = events.length - 1; i >= 0; i--) {
      const e = events[i]!;
      if (this.sim.time - e.t > 8) break;
      if (e.a !== 'you' && e.b !== 'you') continue;
      const other = e.kind === 'boat' ? this.race?.session.fleet.boat(e.a === 'you' ? e.b : e.a)?.name ?? 'another boat' : e.label;
      // What it did to the boat (the impact recorded at the same moment).
      const hit = this.sim.impacts.find((i) => Math.abs(i.t - e.t) < 0.05 && i.effects.length);
      return `Contact with ${other} at ${e.speed.toFixed(1)} m/s${hit ? `: ${hit.effects.join(', ')}` : ''}`;
    }
    // Running aground hard; the mast coming down.
    const g = this.sim.impacts[this.sim.impacts.length - 1];
    if (g && g.what === 'the bottom' && this.sim.time - g.t < 8) return `Ran aground at ${g.speed.toFixed(1)} m/s${g.effects.length ? `: ${g.effects.join(', ')}` : ''}`;
    if (g && g.what === 'the rig' && this.sim.time - g.t < 8) return `Dismasted: ${g.effects.join(', ')}`;
    return undefined;
  }

  /** Contacts in free sailing (moored boats, ferries), newest last. */
  get soloContacts() {
    return this.soloFleet?.events ?? [];
  }

  /** The other boats of the fleet (for the 3D view). */
  private fleetList(): { id: string; label: string; colour: number; ghost?: boolean; club?: string }[] {
    // A Class of 1866 boat is labelled with her club and sail number (RUYC · AI01).
    const list: { id: string; label: string; colour: number; ghost?: boolean; club?: string }[] = (this.race?.session.fleet.boats ?? [])
      .filter((b) => b.id !== 'you')
      .map((b) => ({ id: b.id, label: raceClub(b.club) ? `${raceClub(b.club)!.short} · ${b.sailNumber}` : b.sailNumber, colour: b.colour, club: b.club }));
    if (this.ghost) list.push({ id: 'ghost', label: `Ghost: ${this.ghost.title}`, colour: 0xbfe3ff, ghost: true });
    return list;
  }

  // ------------------------------------------------------------ ghost racing

  /**
   * Race a ghost (red team, 10 Nov 2026): a recording (a replay file, src/app/replay.ts) is sailed again quickly,
   * step by step, to learn where its boat was every 0.1 s; then the same scenario starts again and you sail it with
   * that boat drawn as a ghost beside you. The ghost is only a picture: no contact, no wind shadow, not in the race.
   */
  startGhost(json: unknown): boolean {
    let rec: Recording;
    try {
      rec = parseRecording(json);
    } catch (err) {
      this.scenarioError = (err as Error).message;
      this.publish(true);
      return false;
    }
    if (!this.startReplay(rec)) return false;
    const poses: FleetPose[] = [];
    this.ghost = undefined;
    this.ghostLoading = 0;
    this.paused = true;
    const end = rec.endStep;
    const chunk = () => {
      if (!this.replay || this.ghostLoading === undefined) return;
      const t0 = performance.now();
      while (this.sim.step <= end && performance.now() - t0 < CATCH_UP_SLICE_MS) {
        if (this.sim.step % GHOST_EVERY === 0) poses.push(poseOf('ghost', this.sim.snapshot(false)));
        if (this.sim.step === end || this.replay.ended) break;
        this.stepSim();
      }
      if (this.sim.step < end && !this.replay.ended) {
        this.ghostLoading = this.sim.step / Math.max(1, end);
        this.publish(true);
        setTimeout(chunk, 0);
        return;
      }
      this.ghostLoading = undefined;
      this.replay = undefined;
      if (!this.restart(rec.scenario, { initialInput: rec.initialInput })) return;
      this.ghost = { title: rec.title, poses, scenario: JSON.stringify(rec.scenario), endS: end * DT };
      this.captureFleet();
      this.fleetPrev = this.fleetCurr;
      this.view?.setFleet(this.fleetList());
      this.paused = false;
      this.lastFrame = performance.now();
      this.publish(true);
    };
    this.publish(true);
    setTimeout(chunk, 0);
    return true;
  }

  /**
   * Race a ghost whose poses are already known (a model-sailed weekly target: src/app/targets.ts), every 0.1 s from the
   * scenario's start. A picture only, like any ghost: no contact, no wind shadow, not in the race.
   */
  startPoseGhost(title: string, scenario: AppScenario, poses: FleetPose[]): boolean {
    if (this.replay) this.takeOver();
    if (!this.restart(scenario)) return false;
    this.ghost = { title, poses, scenario: JSON.stringify(scenario), endS: poses.length * 0.1 };
    this.captureFleet();
    this.fleetPrev = this.fleetCurr;
    this.view?.setFleet(this.fleetList());
    if (this.paused) this.togglePause();
    this.publish(true);
    return true;
  }

  /** Social goals (src/app/social.ts): the weekly course, targets, challenges, the assist record. */
  readonly social: SocialHub = new SocialHub({
    restart: (s, o) => this.restart(s, o ?? {}),
    startGhost: (rec) => this.startGhost(rec),
    startPoseGhost: (t, s, p) => this.startPoseGhost(t, s, p),
    saveRecording: (t) => this.saveRecording(t),
    tagRace: (key, s) => {
      this.raceTag = { key, scenario: JSON.stringify(s) };
    },
    publish: () => this.publish(true),
  });

  /** What assists are on now, for the run's assist record (src/app/assists.ts). */
  private noteRunAssists(): void {
    const i = this.sim.input;
    const overlay = !!this.lesson?.overlay.length || this.teachingOn || !!this.view?.gustOutlines.visible;
    const liveHelp = !!this.hints.current || (this.coachOn && !!this.coach?.recent.length);
    this.social.noteAssists({ autoMain: i.autoMain, autoJib: i.autoJib, autoCrew: i.autoCrew, overlay, liveHelp });
  }

  /** Stop showing the ghost. */
  endGhost(): void {
    this.ghost = undefined;
    this.view?.setFleet(this.fleetList());
    this.captureFleet();
    this.fleetPrev = this.fleetCurr;
    this.publish(true);
  }

  /** Poses of the other boats now (kept for the last two physics states, for render interpolation). */
  private captureFleet(): void {
    const m = new Map<string, FleetPose>();
    for (const b of this.race?.session.fleet.boats ?? []) {
      if (b.id === 'you') continue;
      m.set(b.id, poseOf(b.id, b.sim.snapshot(false)));
    }
    const g = this.ghost && ghostPoseAt(this.ghost.poses, this.sim.step / GHOST_EVERY);
    if (g) m.set('ghost', g);
    this.fleetCurr = m;
  }

  /**
   * Find the live and replay data files served with the app: live/index.json lists them (so nothing that is
   * absent is requested), each is fetched, checked and judged for freshness. Without an index only the
   * bundled replays are tried. Problems are reported, never fatal: the app falls back to manual conditions.
   */
  async discoverSources(nowMs = Date.now()): Promise<void> {
    const weather: DataSource[] = [];
    const tide: DataSource[] = [];
    const issues: string[] = [];
    let entries: LiveIndexEntry[];
    try {
      const res = await fetch(LIVE_INDEX, { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      entries = parseLiveIndex(await res.json()).files;
    } catch (e) {
      issues.push(`Live-data index (${LIVE_INDEX}) not available: ${(e as Error).message}. Only the bundled replay is offered.`);
      entries = BUNDLED_REPLAYS;
    }
    for (const entry of entries) {
      const url = `live/${entry.path}`;
      try {
        const res = await fetch(url, { cache: 'no-store' });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const loaded = loadLive(entry, await res.json(), nowMs);
        const expired = loaded.freshness?.status === 'expired';
        const kind = entry.mode === 'live' && !expired ? 'live' : 'replay';
        if (loaded.kind === 'weather') {
          const valid = loaded.snapshot.model.valid;
          const stale = loaded.freshness?.status === 'stale' ? ' (stale)' : '';
          weather.push({
            id: url,
            kind,
            url,
            validTime: valid,
            json: loaded.snapshot,
            freshness: loaded.freshness,
            label: kind === 'live' ? `Live${stale}: Met Office UKV, from ${valid}` : `${expired ? 'Recorded' : 'Replay'}: Met Office UKV, valid ${valid}`,
          });
        } else {
          const ev = loaded.snapshot.predictions.events;
          tide.push({
            id: url,
            kind,
            url,
            validTime: ev[0]?.time,
            json: loaded.snapshot,
            freshness: loaded.freshness,
            gaugeUsable: loaded.freshness?.gaugeUsable ?? false,
            label: `${kind === 'live' ? 'Live' : expired ? 'Recorded' : 'Replay'} tide: ${loaded.snapshot.predictions.source}`,
          });
        }
      } catch (e) {
        issues.push(`${url}: ${(e as Error).message}. Not offered.`);
      }
    }
    this.weatherSources = weather;
    this.tideSources = tide;
    this.liveIssues = issues;
    this.publish(true);
    // With the River Dart still loading, the switch waits for it (loadDart rebuilds the session anyway).
    if (this.dartStatus !== 'loading') this.goLiveIfUntouched();
  }

  /**
   * Real-time conditions (owner review, 1 Nov 2026): when the site's live forecast covers now and the user has not
   * started anything yet (the default free sail, a few seconds in), sail in today's weather from this minute, so
   * the wind, the sky and the sun are the Dart's now. Not with ?conditions=set (tests that need the defaults).
   */
  private goLiveIfUntouched(): void {
    if (typeof location !== 'undefined' && new URLSearchParams(location.search).get('conditions') === 'set') return;
    // The default free sail, with or without the spinnaker its level gives it.
    const { spinnaker: _spin, ...asSet } = this.scenario;
    void _spin;
    const untouched = !this.race && !this.tutorial && !this.replay && this.sim.time < 60 && JSON.stringify(asSet) === JSON.stringify(DEFAULT_SCENARIO);
    if (!untouched) return;
    try {
      this.useLiveNow();
    } catch (err) {
      // Never let the switch stop the app: report it with the live data's other problems and sail on as set.
      this.liveIssues = [...this.liveIssues, `Could not start in the live conditions: ${(err as Error).message}`];
      this.publish(true);
    }
  }

  /** Restart the current activity in the live conditions of now (forecast, sky, the real clock); false if none covers now. */
  useLiveNow(): boolean {
    const w = freshLiveWeather(this.weatherSources);
    if (!w) return false;
    const tide = this.tideSources.find((t) => t.kind === 'live');
    // On the river, a live tide drives the channel stream (it needs the River Dart data); in Start Bay, none.
    const river = this.scenario.startLocation !== 'start-bay-practice' && this.dartStatus === 'loaded';
    return this.restart({ ...this.scenario, conditions: liveNowConditions(w, { tide, stream: river, seed: this.scenario.conditions.gusts.seed }) });
  }

  /**
   * Load the River Dart data, then restart the current scenario with the seabed and channel stream. Any file
   * that fails is reported in the UI; the app keeps running with what it has (open water at worst).
   */
  async loadDart(base?: string): Promise<void> {
    this.dartStatus = 'loading';
    this.publish(true);
    const data = await loadDartData(base);
    const how = this.riverArrival(data);
    if (how === 'ask' || how === 'wait') {
      // The run goes on as it is; the river joins at its next start (or now, from the card).
      this.dartPending = data;
      this.dartStatus = 'ready';
      this.riverAsk = how === 'ask';
      this.publish(true);
    } else {
      this.adoptDart(data);
      if (how === 'in-place') this.joinRiverHere();
      // A scenario that needed the Dart (channel stream) may not have started: rebuild it (nothing sailed is lost).
      else if (how === 'restart') this.restart(this.scenario);
      else this.publish(true);
    }
    // Live data that arrived while the Dart loaded: switch to it now, in one restart.
    this.goLiveIfUntouched();
    // A shared run in the address (#ghost=…): race it, now the water it was sailed on is here.
    void this.openSharedLink();
    // An exercise in the address (?exercise=…).
    this.openExerciseLink();
  }

  // ------------------------------------------------------------ the river arriving during a run (review #9)

  /** River Dart data that arrived during a run, kept for the run's next start (the card asks, or a replay plays on). */
  private dartPending?: DartData;
  /** The card "The river is ready. Restart here?" is up. */
  private riverAsk = false;
  /** The step at which the river joined this run in place (recorded in its replay, which joins it at the same step). */
  private dartFromStep?: number;

  /**
   * What the River Dart data does to the run under way when it arrives (review #9, 20 Nov 2026: arriving data used
   * to restart whatever was running). Untouched (no input from the sailor yet; an activity in its first seconds):
   * restart as before, nothing sailed is lost. Free sailing already under way: the river joins the run where the boat
   * is, if that is safe (water deeper than her draught, clear of structures and moorings); if not, ask. A lesson, an
   * exercise, a race, a drill or a ghost race is never restarted without asking. A replay plays on, and the river
   * joins at the next start. Data that did not load (open water) changes nothing for a run under way.
   */
  private riverArrival(data: DartData): 'restart' | 'in-place' | 'ask' | 'wait' | 'none' {
    if (this.replay || this.catchUp) return data.geo ? 'wait' : 'none';
    // Settings → Advanced: with the river joining a run switched off, it restarts the run, as before package A (§3.1).
    if (!featureOn('riverHotSwap')) return 'restart';
    const activity = !!(this.race || this.tutorial || this.exercise || this.drill || this.ghost);
    const touched = this.sim.inputLog.length > 1 || this.sim.time >= (activity ? 5 : Infinity);
    if (!touched) return 'restart';
    if (!data.geo) return this.scenarioError ? 'restart' : 'none';
    if (activity) return 'ask';
    return this.riverSafeHere(data) ? 'in-place' : 'ask';
  }

  /** Whether the boat's place now is clear water on the river: deep enough for her keel, clear of structures and moorings. */
  private riverSafeHere(data: DartData): boolean {
    const geo = data.geo;
    if (!geo) return false;
    let wl: number | undefined;
    try {
      wl = buildConditions(this.scenario.conditions, geo, { wind: this.built.wind }).env.waterLevel?.(this.sim.time);
    } catch {
      return false;
    }
    const f = data.features;
    const clear = startClearWater(geo, wl, this.sim.params.draft, f?.mooringAreas.map((a) => ({ ring: a.ring.map(([e, n]) => ({ n, e })) })), [...raceStructures(f, geo), ...this.solidWalls(data)]);
    return clear(this.sim.state.n, this.sim.state.e);
  }

  /** Take the River Dart data as this app's: the scene drawn, the data used by every run from now on. */
  private adoptDart(data: DartData): void {
    this.dartPending = undefined;
    this.riverAsk = false;
    this.dartData = data;
    this.dartStatus = data.geo ? 'loaded' : 'unavailable';
    if (data.geo && data.manifest && this.view) {
      try {
        this.dartScene = new DartScene({ manifest: data.manifest, geo: data.geo, features: data.features, drape: data.drape, town: data.town, waterMask: data.waterMask, roads: data.roads, quays: data.quays, detail: this.view.quality });
        this.dartScene.setLightLabels(this.prefs.lightLabels);
        this.view.setDart(this.dartScene, (n, e) => data.geo!.depth(n, e, this.sim.waterLevel()));
        this.settlePace();
        this.warmShaders();
        // A course already drawn learns which of its marks are real buoys the harbour now draws.
        if (this.race) this.view.setCourse(this.race.resolved, this.race.course, data.features?.marks);
      } catch (err) {
        data.issues.push({ asset: '3D scene', message: (err as Error).message, effect: 'River Dart not drawn; the physics still uses it.' });
      }
    }
  }

  /**
   * The river joins the free sail under way, where the boat is: the same wind field (the gusts carry on), the river's
   * bed, stream and obstacles from this step. The run is not restarted; its recording notes the step (schema /2).
   */
  private joinRiverHere(): boolean {
    const data = this.dartData;
    const old = this.soloFleet;
    if (!data?.geo || !old || this.race) return false;
    let built: BuiltConditions;
    try {
      built = buildConditions(this.scenario.conditions, data.geo, { wind: this.built.wind });
    } catch (err) {
      this.liveIssues = [...this.liveIssues, `The River Dart could not join this sail: ${(err as Error).message}`];
      this.publish(true);
      return false;
    }
    const traffic = this.trafficFor(built, this.scenario, data);
    this.sim.joinRiver(built.env, data.geo);
    const fleet = this.soloFleetFor(this.sim, built, traffic, data);
    fleet.time = old.time;
    fleet.step = old.step;
    fleet.events.push(...old.events);
    this.soloFleet = fleet;
    this.built = built;
    this.traffic = traffic;
    this.dartFromStep = this.sim.step;
    this.view?.setFleet(this.fleetList());
    this.lastWeather = -Infinity;
    this.publish(true);
    return true;
  }

  /** The card's "Restart here": the current activity starts again, with the river. */
  riverRestart(): void {
    const data = this.dartPending;
    if (!data) return;
    this.adoptDart(data);
    this.restart(this.scenario);
  }

  /** The card's "Keep sailing": the run goes on in open water; the river joins at its next start. */
  riverKeep(): void {
    this.riverAsk = false;
    this.publish(true);
  }

  // ------------------------------------------------------------ shared runs (src/app/shareLink.ts)

  private sharedOpened = false;
  /** A link pasted into the address of a page already open (only its fragment changes: no reload). */
  private onHashChange = () => {
    if (!sharedPayload(location.hash)) return;
    this.sharedOpened = false;
    if (this.dartStatus !== 'loading') void this.openSharedLink();
  };
  /** A shared link that could not be opened, and why. */
  private shareError?: string;

  /** This run as a link: whoever opens it races it as a ghost in their own browser (nothing is uploaded). */
  async shareLink(title: string): Promise<{ url?: string; chars: number; long: boolean; reason?: string }> {
    const url = shareUrl(location.href, await encodeShare(this.saveRecording(title)));
    if (url.length > SHARE_MAX_CHARS) return { chars: url.length, long: true, reason: 'This run is too long to share as a link: save the replay file and send that instead.' };
    return { url, chars: url.length, long: url.length > SHARE_LONG_CHARS };
  }

  /** The run in the address's fragment (#ghost=…), raced as a ghost; the fragment is cleared so a reload does not repeat it. */
  private async openSharedLink(): Promise<void> {
    if (this.sharedOpened || typeof location === 'undefined') return;
    this.sharedOpened = true;
    // A challenge (#challenge=…): the card asks first; the fragment is cleared so a reload does not repeat it.
    if (/[#&]challenge=/.test(location.hash)) {
      const hash = location.hash;
      history.replaceState(null, '', location.pathname + location.search);
      await this.social.openLink(hash);
      return;
    }
    const payload = sharedPayload(location.hash);
    if (!payload) return;
    history.replaceState(null, '', location.pathname + location.search);
    try {
      const rec = await decodeShare(payload);
      if (!this.startGhost(rec)) this.shareError = `The shared run could not be started: ${this.scenarioError ?? 'its scenario is not valid here'}.`;
    } catch (e) {
      this.shareError = (e as Error).message;
    }
    this.publish(true);
  }

  dismissShareError(): void {
    this.shareError = undefined;
    this.publish(true);
  }

  /** The part of the screen the interface leaves clear (kept for a view built later). */
  private safeArea = { top: 0, bottom: 0 };

  attach(container: HTMLElement): void {
    // Start downloading the River Dart data first: building the view compiles shaders for a second or more,
    // and the download runs meanwhile (the scene is added when both are ready).
    void this.loadDart();
    try {
      this.view = new SceneView(container, this.sim.params);
      this.view.onContextChange = (lost) => this.onGraphicsContext(lost);
      this.applyTeaching();
    } catch (err) {
      this.webglError = `3D view unavailable: ${(err as Error).message}. The simulation still runs; instruments remain live.`;
    }
    this.view?.setBoatType(isSquibType(this.scenario.boat) ? this.scenario.boat : DEFAULT_SQUIB_TYPE, this.sim.params, this.scenario.helm === 'female' ? 'female' : 'male');
    this.view?.setIndicator(this.prefs.windIndicator, this.prefs.vaneTabDeg);
    this.view?.setSpinnakerColours(this.prefs.spinnakerColours);
    this.view?.setHelmFov(this.prefs.helmFovDeg);
    this.view?.setHelmCrewFaded(this.prefs.helmCrew === 'faded');
    this.view?.setSafeArea(this.safeArea.top, this.safeArea.bottom);
    this.view?.setCourse(this.race?.resolved, this.race?.course, this.dartData?.features?.marks);
    this.view?.setFleet(this.fleetList());
    this.lastWeather = -Infinity; // new conditions: update the sky at the next frame
    this.view?.resetSea(); // and the sea's field at once
    this.warmShaders();
    this.lastFrame = performance.now();
    this.fpsT0 = this.lastFrame;
    const loop = (now: number) => {
      this.raf = requestAnimationFrame(loop);
      // Battery saver (Settings; on by default on touch screens): draw at most 30 frames a second.
      if (this.prefs.batterySaver && now - this.lastDrawn < 1000 / 30 - 4) return;
      this.lastDrawn = now;
      this.frame(now);
    };
    this.raf = requestAnimationFrame(loop);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    window.addEventListener('pagehide', this.onPageHide);
    window.addEventListener('hashchange', this.onHashChange);
    window.addEventListener('pointerdown', this.onGesture);
    document.addEventListener('visibilitychange', this.onVisibility);
    void this.discoverSources();
    // The graphics check, once the scene has been drawn for a while (owner review, 4 Nov 2026), on a graphics card
    // (the fault was seen on one; a software renderer draws these surfaces correctly). Settings runs it anywhere.
    // `?gpucheck` runs it on a software renderer too (tests).
    const forced = new URLSearchParams(location.search).has('gpucheck');
    if (this.view && (forced || !/swiftshader|llvmpipe|software|basic render/i.test(this.view.gpuName))) this.checkTimer = window.setTimeout(() => this.runMaterialCheck(true), 8000);
    this.publish(true);
  }

  private checkTimer = 0;
  private lastMaterialCheck?: MaterialCheck;
  /** The automatic graphics check's result card is showing, and what it found. */
  private gpuCard?: 'none' | 'fixed' | 'unfixed';

  dismissGpuCard(): void {
    this.gpuCard = undefined;
    this.publish(true);
  }

  /**
   * Measure how this graphics card draws painted surfaces and apply the first fix that works if they come out
   * black (src/render/gpuCheck.ts). `?gpucheck=fault` simulates the fault (tests).
   */
  runMaterialCheck(auto = false): MaterialCheck | undefined {
    if (!this.view) return undefined;
    const simulate = new URLSearchParams(location.search).get('gpucheck') === 'fault';
    const before = this.view.materialChecks.length;
    const c = this.view.checkMaterials(simulate);
    if (c) this.lastMaterialCheck = c;
    // The automatic check's result as a card, once for each graphics card and whenever it finds a fault (fixed by
    // another drawing mode, or not).
    const found = this.view.materialChecks.slice(before).some((m) => m.fault);
    if (c && auto && (found || !gpuCardSeen(this.view.gpuName))) {
      this.gpuCard = c.fault ? 'unfixed' : found ? 'fixed' : 'none';
      markGpuCardSeen(this.view.gpuName);
    }
    this.settlePace();
    this.publish(true);
    return c;
  }

  /** Draw painted surfaces as built, without reflections, or with simple materials (Settings). */
  setMaterialMode(fix: MaterialFix): void {
    if (!this.view) return;
    this.view.setMaterialFix(fix);
    saveFix(this.view.gpuName, fix);
    this.settlePace();
    this.publish(true);
  }

  /** Everything the graphics check measured, as text to paste into a message. */
  materialReport(): string {
    const v = this.view;
    const lines = [
      `Squib simulator graphics check`,
      `Build: ${BUILD_ID} (${BUILD_TIME})`,
      `Graphics card: ${v?.gpuName ?? 'unknown'}`,
      `Browser: ${navigator.userAgent}`,
      `Screen: ${window.innerWidth}×${window.innerHeight} at ${window.devicePixelRatio}× · preset ${v?.graphics.preset} · shadows ${v?.quality} · mode ${v?.materialMode}`,
    ];
    for (const c of v?.materialChecks ?? []) {
      lines.push(`${c.at} [${c.mode}] ${c.fault ? 'FAULT' : 'ok'}: ${c.reason}`);
      for (const p of c.probes) lines.push(`  ${p.name}: ${p.rgb.map((x) => x.toFixed(3)).join(' ')}`);
    }
    if (!v?.materialChecks.length) lines.push('No measurement yet (it runs in daylight, 8 s after loading).');
    return lines.join('\n');
  }

  /**
   * A picture of the 3D view (a PNG data URL): drawn now and read in the same task, since the canvas keeps no copy of
   * a frame once it is shown. Undefined without a 3D view or if the browser refuses.
   */
  captureView(): Promise<string | undefined> {
    if (!this.view) return Promise.resolve(undefined);
    try {
      this.drawScene(performance.now(), 1, 0);
      return Promise.resolve(this.view.renderer.domElement.toDataURL('image/png'));
    } catch {
      return Promise.resolve(undefined);
    }
  }

  /** Everything needed to see the view again: build, graphics, settings, the scenario, the boat and the camera. */
  visualReportDetails(): ReportDetail[] {
    const v = this.view;
    const s = this.currSnap;
    const sc = this.scenario;
    const R2D = 180 / Math.PI;
    const KN = 0.514444;
    const w = sc.conditions.weather;
    const epochMs = (this.sim.env.startEpochMs ?? Date.parse(sc.conditions.startTime)) + this.sim.time * 1000;
    const pose = v?.cameraPose();
    const f1 = (x: number) => x.toFixed(1);
    const out: ReportDetail[] = [
      { label: 'Made', value: new Date().toISOString() },
      { label: 'Build', value: `${BUILD_ID} (${BUILD_TIME})` },
      { label: 'Address', value: location.pathname + location.search },
      { label: 'Browser', value: navigator.userAgent },
      { label: 'Screen', value: `${window.innerWidth}×${window.innerHeight} at ${window.devicePixelRatio}×` },
      { label: 'Graphics card', value: v?.gpuName ?? (this.webglError || 'unknown') },
      { label: 'Graphics', value: v ? `preset ${v.graphics.preset} · scenery and shadows built ${v.quality} · drawing mode ${v.materialMode} · ${f1(this.fps)} frames/s` : 'no 3D view' },
      { label: 'Graphics settings', value: v ? JSON.stringify(v.graphics) : '' },
      { label: 'Camera', value: v && pose ? `${v.cameraMode} · at ${pose.position.map(f1).join(', ')} · looking at ${pose.target.map(f1).join(', ')} (x east, y up, z south; metres from the club)` : '' },
      { label: 'Boat', value: `n ${f1(s.n)} m, e ${f1(s.e)} m from the club · heading ${Math.round(((s.heading * R2D) % 360 + 360) % 360)}° · heel ${f1(s.heel * R2D)}° · ${f1(s.stw / KN)} kn${s.grounded ? ' · aground' : ''}` },
      { label: 'Time in the run', value: `${f1(this.sim.time)} s (${new Date(epochMs).toISOString()})` },
      { label: 'Start', value: `${sc.startLocation} · heading ${sc.startHeadingDeg}° · ${sc.startSpeedKn} kn${sc.boat ? ` · ${sc.boat}` : ''}` },
      { label: 'Wind', value: w.source === 'manual' ? `set: ${w.twsKn} kn from ${w.twdDeg}°` : `Met Office${w.replay ? ' (replayed)' : ''} · now ${f1(s.twsGround / KN)} kn from ${Math.round(((s.twdGround * R2D) % 360 + 360) % 360)}°` },
      { label: 'Sky', value: JSON.stringify(sc.conditions.sky ?? 'default') },
      { label: 'Water level', value: `${this.sim.waterLevel().toFixed(2)} m ODN` },
      { label: 'Mode', value: [this.race ? 'race' : this.tutorial ? 'lesson' : 'free sailing', this.replay ? 'replay' : ''].filter(Boolean).join(' · ') },
    ];
    for (const c of v?.materialChecks ?? []) out.push({ label: `Graphics check ${c.at}`, value: `[${c.mode}] ${c.fault ? 'FAULT' : 'ok'}: ${c.reason}` });
    return out;
  }

  detach(): void {
    this.attachInset(undefined);
    window.clearTimeout(this.checkTimer);
    cancelAnimationFrame(this.raf);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    window.removeEventListener('pagehide', this.onPageHide);
    window.removeEventListener('hashchange', this.onHashChange);
    window.removeEventListener('pointerdown', this.onGesture);
    document.removeEventListener('visibilitychange', this.onVisibility);
    this.sound.dispose();
    this.view?.dispose();
    this.view = undefined;
  }

  resize(w: number, h: number): void {
    this.view?.resize(w, h);
  }

  /** The sky (cloud, visibility, rain) and the sun for the current moment of the run, for the scene. */
  sceneWeather(): SceneWeather {
    const sim = this.sim;
    // The daylight view (a picture setting): the day's midday sun when the real one is low or down.
    const sun = viewSun(this.epochNow(), RDYC_ORIGIN.lat, RDYC_ORIGIN.lon, this.prefs.daylightView);
    return { sky: (sim.env.sky ?? presetSky('clear')).at(sim.time), sunElevationDeg: sun.elevationDeg, sunAzimuthDeg: sun.azimuthDeg };
  }

  /** The run's moment as a real time (ms). */
  private epochNow(): number {
    return (this.sim.env.startEpochMs ?? Date.parse(this.scenario.conditions.startTime)) + this.sim.time * 1000;
  }

  private lightState(): UiState['light'] {
    const epoch = this.epochNow();
    const real = sunPosition(epoch, RDYC_ORIGIN.lat, RDYC_ORIGIN.lon);
    const dark = real.elevationDeg < SUNSET_DEG;
    const daylightView = this.prefs.daylightView && real.elevationDeg < DAYLIGHT_VIEW_BELOW_DEG;
    const offer = dark && this.realTime && !this.prefs.daylightView && !this.darkDismissed && !this.tutorial && !this.replay;
    const notice = dark && this.realTime && this.prefs.daylightView && !this.daylightNoted && !this.tutorial && !this.replay;
    return { sunDeg: real.elevationDeg, dark, realTime: this.realTime, daylightView, offer, notice, clock: ukClock(epoch) };
  }

  /** "Keep the daylight view": the note that it is on has been read. */
  acknowledgeDaylight(): void {
    this.daylightNoted = true;
    this.publish(true);
  }

  /** The real light again (the daylight view off), without then offering it straight back. */
  showRealLight(): void {
    this.darkDismissed = true;
    this.daylightNoted = true;
    this.setPrefs({ daylightView: false });
  }

  /** "Keep it dark": do not offer the daylight view again this visit. */
  dismissDark(): void {
    this.darkDismissed = true;
    this.publish(true);
  }

  /** Draw the 3D view for this moment (alpha: between the last two physics states). */
  private drawScene(now: number, alpha: number, dt: number): void {
    const info = this.detailSnap.env;
    const sim = this.sim;
    if (now - this.lastWeather > 1000) {
      this.lastWeather = now;
      this.view?.setWeather(this.sceneWeather());
    }
    const ev = this.cueEvents;
    this.applyGustOutlines();
    this.view?.render(this.prevSnap, this.currSnap, alpha, this.renderTime, dt, {
      puffs: sim.env.windField?.puffs() ?? [],
      // Read-only: the wind model's gust factor at the boat (no state is changed by sampling).
      gustFactor: sim.env.windField ? sim.env.windField.sample(this.currSnap.n, this.currSnap.e).gustFactor : 1,
      contact: this.cueEvents.contact,
      grounding: this.cueEvents.grounding,
      // Flags and vanes read the true wind where each one is (read only; src/render/flagMotion.ts).
      windAt: (n, e) => sim.env.wind(sim.time, n, e),
      windAgainstTide: info?.windAgainstTide ?? false,
      waves: { field: sim.env.waves, felt: sim.wavesOn },
      dart: this.dartScene
        ? {
            waterLevel: sim.waterLevel(),
            tideHistory: this.tideHistory(sim),
            epochMs: (sim.env.startEpochMs ?? Date.parse(this.scenario.conditions.startTime)) + sim.time * 1000,
            stream: (n, e) => sim.env.current(sim.time, n, e),
            traffic: this.traffic,
            windFromDir: this.currSnap.twdGround,
            windSpeed: this.currSnap.twsGround,
            showLabels: this.showLabels,
            mooredPose: (m) => mooredBoatPose(m, sim.env, sim.time),
            wakeAt: this.wakeAt(),
          }
        : undefined,
      course: this.race
        ? { nextLeg: this.race.session.judgeOf('you').legIndex, phase: this.race.session.judgeOf('you').phase, showLabels: true, committeeHeading: (n, e) => committeeHeading(sim.env, sim.time, n, e), laylines: this.raceLaylines?.lines }
        : undefined,
      fleet: this.race || this.ghost ? { prev: this.fleetPrev, curr: this.fleetCurr, showLabels: this.showLabels } : undefined,
    });
    // Thunder for the lightning just drawn, after the light by the distance over the speed of sound (lightning.ts).
    for (const st of this.view?.takeStrikes() ?? []) this.sound.thunder(st.distanceM, thunderDelay(st.distanceM), st.seed);
    // The masthead's picture by the compass: the same apparent wind and draw clock as the burgee at the masthead.
    this.inset?.render(this.currSnap.awa, this.currSnap.aws, this.renderTime, now);
    ev.contact = ev.grounding = 0;
  }

  /**
   * Other vessels' wakes as the physics feels them now (src/sim/env/wakes.ts), for the moored boats to rock in (graphics
   * tranche 6); read only. Undefined in runs that do not feel the waves (no wake field).
   */
  private wakeAt(): ((n: number, e: number, hull: HullFilter, out: WaveSample) => boolean) | undefined {
    const wakes = (this.race?.session.fleet ?? this.soloFleet)?.wakes;
    if (!wakes) return undefined;
    const t = this.sim.time;
    return (n, e, hull, out) => wakes.addAt(t, n, e, undefined, hull, undefined, out);
  }

  /** The small 3D picture of the masthead (review #2), drawn after the main view; undefined while not shown. */
  private inset?: MastheadInsetView;

  /**
   * Give the small masthead picture its canvas (or take it away with undefined). Returns whether a 3D picture can be
   * drawn there; when it cannot (no WebGL for a second canvas), the interface draws the 2D one instead.
   */
  attachInset(canvas: HTMLCanvasElement | undefined): boolean {
    if (this.inset && this.inset.canvas === canvas) return this.inset.ok;
    this.inset?.dispose();
    this.inset = undefined;
    if (!canvas) return false;
    this.inset = new MastheadInsetView(canvas);
    this.inset.setType(this.prefs.windIndicator, this.prefs.vaneTabDeg);
    return this.inset.ok;
  }

  /** Hold (true) or let go of (false) "look up" at the masthead (review #1: the T key, or the console's button). */
  setLookUp(on: boolean): void {
    this.lookingUpNow = on;
    this.view?.setLookUp(on);
  }

  private lookingUpNow = false;
  /** Whether the view is (or is going) looking up at the masthead now. */
  get lookingUp(): boolean {
    return this.lookingUpNow;
  }

  /**
   * The T key or the console's button pressed (`down`) or released: held, look up while held; with the toggle setting
   * (§3.3), each press switches between looking up and back, and a release does nothing.
   */
  lookUpPress(down: boolean): void {
    if (this.prefs.lookUpToggle) {
      if (down) this.setLookUp(!this.lookingUpNow);
    } else this.setLookUp(down);
  }

  /** The part of the screen the interface leaves clear, top and bottom (CSS px): the chase view frames within it. */
  setViewSafeArea(top: number, bottom: number): void {
    this.safeArea = { top, bottom };
    this.view?.setSafeArea(top, bottom);
  }

  /** Contact and grounding heard since the last frame (0…1), for the next frame's cue state. */
  private readonly cueEvents = { contact: 0, grounding: 0 };

  private frame(now: number): void {
    // Never backwards: a frame's timestamp can fall a little before a clock reading taken on resume.
    const rawDt = (now - this.lastFrame) / 1000;
    const dt = Math.max(0, Math.min(0.1, rawDt));
    const cpuT0 = performance.now();
    this.pollGamepad();
    this.lastFrame = now;
    let steps = 0;
    if (!this.paused && this.warming === undefined) {
      const t0 = performance.now();
      this.accumulator += dt * this.timeScale;
      while (this.accumulator >= DT && steps < MAX_STEPS_PER_FRAME * this.timeScale) {
        // Keep (light) snapshots of the last two physics states for render interpolation.
        const last = this.accumulator - DT < DT;
        if (last) {
          this.prevSnap = this.sim.snapshot(false);
          this.fleetPrev = this.fleetCurr;
        }
        this.stepSim();
        this.accumulator -= DT;
        steps++;
        if (last) {
          this.currSnap = this.sim.snapshot(false);
          this.captureFleet();
        }
      }
      // Too slow to keep up: drop simulated time rather than spiral.
      if (steps > 0 && this.currSnap.step !== this.sim.step) {
        this.accumulator = 0;
        this.currSnap = this.sim.snapshot(false);
        this.prevSnap = this.currSnap;
        this.captureFleet();
        this.fleetPrev = this.fleetCurr;
      }
      this.physMs = this.physMs * 0.9 + (performance.now() - t0) * 0.1;
      this.renderTime += dt;
      this.watchPace(rawDt, steps * DT);
    }
    // While a kept run or a ghost's recording is sailed through, the picture would only show it paused: skip drawing,
    // so the device spends its time on the sailing (a software renderer takes seconds a frame).
    if (this.catchUp === undefined && this.ghostLoading === undefined && this.warming === undefined) {
      this.drawScene(now, this.paused ? 1 : clamp(this.accumulator / DT, 0, 1), dt);
      this.afterDraw(now, rawDt * 1000, performance.now() - cpuT0);
    }
    this.frames++;
    if (now - this.fpsT0 > 1000) {
      this.fps = (this.frames * 1000) / (now - this.fpsT0);
      this.frames = 0;
      this.fpsT0 = now;
    }
    this.updateSound(now);
    if (now - this.lastPublish > 100) this.publish();
  }

  // --------------------------------------------------------------- sound, graphics, lighting

  readonly sound = new SoundScape();
  private showSettings = false;
  private lastBoomT = -1;
  /** What the event sounds have played so far (the committee's signal log, contacts, groundings). */
  private heard = { log: undefined as unknown, signals: 0, contactT: -1, groundT: -1, knockAt: -1, crunchT: -1 };
  /** The river traffic's whistle signals (COLREGs Rules 34–35; src/app/soundSignals.ts). */
  private readonly whistles = new SignalScheduler();
  private whistleAt = -Infinity;
  private caption?: { text: string; t: number };
  private harbour: { at: number; value: number; where?: [number, number, number] } = { at: -Infinity, value: 0 };
  private onGesture = () => this.sound.resume();
  private onPageHide = () => this.keepResumePoint();

  private onVisibility = () => {
    // A hidden page gets no key or pointer releases: let go of everything held (design handover item 2).
    if (document.hidden) {
      this.held.clear();
      this.taps.clear();
    }
    if (document.hidden) this.keepResumePoint();
    this.sound.setHidden(document.hidden);
    this.pace.skipFrames = Math.max(this.pace.skipFrames, 1);
  };

  /** The sounds follow the boat as drawn (the latest physics state). */
  private updateSound(now: number): void {
    const c = this.currSnap;
    const boom = c.lastBoomEvent?.t ?? -1;
    const crossed = boom !== this.lastBoomT && boom > this.lastBoomT;
    this.lastBoomT = boom;
    // Moored boats near (their halyards), once a second: the nearest mooring within 180 m.
    if (now - this.harbour.at > 1000) {
      this.harbour.at = now;
      let best = Infinity;
      let at: { n: number; e: number } | undefined;
      for (const m of this.dartData?.features?.moorings ?? []) {
        const d = (m.n - c.n) ** 2 + (m.e - c.e) ** 2;
        if (d < best) {
          best = d;
          at = m;
        }
      }
      this.harbour.value = Math.max(0, 1 - Math.sqrt(best) / 180);
      this.harbour.where = at ? scenePoint(at, 0) : undefined;
    }
    // The sound follows the frame's cue state (src/render/cues.ts) when there is a picture; else the snapshot.
    // Only this frame's (when drawing is skipped, the last drawn frame's events must not repeat).
    const q = this.view?.cues && this.view.cues.t === c.t ? this.view.cues : undefined;
    if (q && q.events.gustOnset > 0) this.rumble('gust', q.events.gustOnset);
    if (q?.events.boom) this.rumble('boom', 0.6);
    this.sound.update({
      aws: q?.wind.aws ?? c.aws, awa: q?.wind.awa ?? c.awa, stw: q?.stw ?? c.stw, luffMain: q?.main.luff ?? c.forces.main.luff, luffJib: q?.jib.luff ?? c.forces.jib.luff,
      bowDrop: q?.bowDrop ?? 0, boomCrossed: crossed, gustOnset: q?.events.gustOnset ?? 0,
      spinFlog: q?.spin ? (1 - q.spin.fill) * q.spin.deployed : 0, spinHoist: q?.events.spinHoist, spinFilled: q?.events.spinFilled, spinCollapsed: q?.events.spinCollapsed,
      harbour: this.harbour.value, paused: this.paused || !!this.replay?.ended,
      listener: this.view?.listenerPose(), boat: scenePoint(c, 1.5), harbourAt: this.harbour.where,
    });
    this.eventSounds();
    this.speakCountdown();
  }

  /** The time to the start signal at the last frame, for the spoken countdown. */
  private lastToStart?: number;

  /** The start countdown, spoken by the device's own voice when chosen (src/app/countdown.ts). */
  private speakCountdown(): void {
    const r = this.race;
    if (!r || !this.prefs.spokenCountdown || this.replay || this.paused || this.timeScale !== 1 || this.sound.settings.muted) {
      this.lastToStart = undefined;
      return;
    }
    const toStart = r.session.committee.startTime - this.sim.time;
    const call = this.lastToStart !== undefined ? countdownCall(this.lastToStart, toStart) : undefined;
    this.lastToStart = toStart;
    if (call) this.speaker.say(call.text, this.sound.settings.master * 1.6);
  }

  /** The device's own voices (src/render/speech.ts): none are fetched or sent anywhere. */
  readonly speaker = new Speaker();

  /** The committee boat (where the horn sounds), or the line's middle. */
  private committeeAt(): { n: number; e: number } | undefined {
    const r = this.race;
    if (!r) return undefined;
    const [a, b] = r.resolved.start;
    const [ia, ib] = r.course.start.ends;
    const kind = (id: string) => r.course.marks.find((m) => m.id === id)?.kind;
    return kind(ia) === 'committee-boat' ? a : kind(ib) === 'committee-boat' ? b : { n: (a.n + b.n) / 2, e: (a.e + b.e) / 2 };
  }

  /** Twice a second: the traffic's fog signals and doubt signal, heard and captioned (not in replays). */
  private trafficSignals(now: number): void {
    if (now < this.whistleAt) this.whistles.reset();
    if (Math.abs(now - this.whistleAt) < 0.5) return;
    this.whistleAt = now;
    const fleet = this.race?.session.fleet ?? this.soloFleet;
    if (!fleet || this.replay) return;
    const s = this.currSnap;
    const visibilityM = (this.sim.env.sky ?? presetSky('clear')).at(now).visibilityM;
    const own = { n: s.n, e: s.e, vn: s.sog * Math.cos(s.cog), ve: s.sog * Math.sin(s.cog) };
    const due = this.whistles.update(now, fleet.ferriesAt(now), visibilityM, own);
    for (const sig of due) {
      const d = Math.hypot(sig.n - s.n, sig.e - s.e);
      this.sound.whistle(sig.blasts, d, sig.lengthM, scenePoint(sig, 6));
      this.caption = { text: `${sig.label}: ${blastsInWords(sig.blasts)} (${sig.rule}: ${sig.meaning})`, t: now };
    }
  }

  /**
   * Sounds for events (review GR-6): the race committee's sound signals with a caption, a knock for a contact and a
   * scrape for a grounding (their banner is the visual equivalent). Each event sounds once; a new run starts over.
   */
  private eventSounds(): void {
    const h = this.heard;
    const now = this.sim.time;
    if (now < h.contactT || now < h.groundT) Object.assign(h, { contactT: -1, groundT: -1, knockAt: -1, crunchT: -1 });
    this.trafficSignals(now);
    const log = this.race?.session.committee.log;
    if (log !== h.log) Object.assign(h, { log, signals: 0 });
    if (log) {
      for (; h.signals < log.length; h.signals++) {
        const s = log[h.signals]!;
        const text = signalCaption(s);
        if (!text) continue;
        const cb = this.committeeAt();
        const own = this.currSnap;
        this.sound.horn(s.long ? 1 : s.sounds, !!s.long, cb ? scenePoint(cb, 3) : undefined, cb ? Math.hypot(cb.n - own.n, cb.e - own.e) : 0);
        this.caption = { text, t: now };
      }
    }
    const events = this.race?.session.fleet.events ?? this.soloFleet?.events ?? [];
    for (let i = events.length - 1; i >= 0 && events[i]!.t > h.contactT; i--) {
      const e = events[i]!;
      if ((e.a === 'you' || e.b === 'you') && now - h.knockAt > 0.4 && now - e.t < 2) {
        this.sound.knock(e.speed / 3);
        this.rumble('contact', Math.min(1, e.speed / 3));
        this.cueEvents.contact = Math.max(this.cueEvents.contact, Math.min(1, e.speed / 3));
        h.knockAt = now;
      }
    }
    if (events.length) h.contactT = Math.max(h.contactT, events[events.length - 1]!.t);
    const g = this.sim.impacts[this.sim.impacts.length - 1];
    if (g && g.what === 'the bottom' && g.t > h.groundT) {
      if (now - g.t < 2) {
        this.sound.scrape(g.speed / 2);
        this.rumble('contact', Math.min(1, g.speed / 2));
        this.cueEvents.grounding = Math.max(this.cueEvents.grounding, Math.min(1, g.speed / 2));
      }
      h.groundT = g.t;
    }
    // Glassfibre breaking or the rig coming down: a crunch, louder the worse it is.
    if (g && g.t > h.crunchT && g.effects.some((x) => /cracked|holed|parted|broken|fell|torn|keel joint/.test(x))) {
      if (now - g.t < 2) this.sound.crunch(g.what === 'the rig' ? 1 : Math.min(1, g.energy / 8000));
      h.crunchT = g.t;
    }
  }

  setAudio(a: AudioSettings): void {
    this.sound.resume();
    this.sound.setSettings(a);
    this.publish(true);
  }

  toggleMute(): void {
    this.setAudio({ ...this.sound.settings, muted: !this.sound.settings.muted });
  }

  toggleSettings(force?: boolean): void {
    this.showSettings = force ?? !this.showSettings;
    this.publish(true);
  }

  setAutoLowerGraphics(on: boolean): void {
    this.autoLowerGraphics = on;
    this.dynRes.enabled = on;
    if (!on) this.resetDynamicResolution();
    this.publish(true);
  }

  /**
   * Compile the scene's shaders without blocking a frame (juniors round, issue 43): the river's scene compiled at its
   * first draw in one frame of 5–7 s under software rendering. With the browser's parallel shader compile it happens
   * off the main thread; either way the run waits (no drawing, no sailing) and says so, rather than freezing mid-sail.
   */
  private warmShaders(): void {
    const v = this.view;
    if (!v || this.warming) return;
    this.warming = v.warmUp().catch(() => undefined).finally(() => {
      this.warming = undefined;
      this.lastFrame = performance.now();
      this.settlePace();
      this.publish(true);
    });
    this.publish(true);
  }

  private resetDynamicResolution(): void {
    this.dynRes.reset(performance.now());
    this.view?.setDynamicScale(1);
  }

  /**
   * After each drawn frame (juniors round): start-up timing, the device check, and dynamic resolution. Dynamic
   * resolution lowers the pixels drawn while frames are over budget and only then asks for a lower preset; it is off
   * with "lower the graphics" (the player's override) and after the player chooses graphics.
   */
  private afterDraw(now: number, frameMs: number, cpuMs: number): void {
    const v = this.view;
    if (!v) return;
    this.startup.frame(now, frameMs, this.dartStatus !== 'loading' && !this.warming, v.programCount);
    const dc = this.deviceCheck;
    if (dc) {
      const report = dc.runner.onFrame(now, frameMs, this.currSnap.rudder, cpuMs);
      if (report) {
        this.deviceReport = report;
        this.deviceCheck = undefined;
        this.restart(dc.before);
        this.publish(true);
      }
    }
    if (this.paused || this.pace.skipFrames > 0) {
      this.dynRes.skipWindow(now);
      return;
    }
    const a = this.dynRes.frame(now, frameMs);
    if (!a) return;
    if (a.kind === 'scale') {
      v.setDynamicScale(a.scale);
      this.dynRes.skipWindow(performance.now());
    } else {
      const order = PRESET_ORDER;
      const g = v.graphics;
      const at = g.preset === 'custom' ? 0 : order.indexOf(g.preset);
      const next = order[Math.min(order.length - 1, at + 1)]!;
      if (next === g.preset) return;
      v.applyGraphics(presetSettings(next, g.cameraMotion), false);
      this.warmShaders();
      this.resetDynamicResolution();
      this.settlePace();
      this.runningSlow = { ratio: this.runningSlow?.ratio ?? 1, lowered: next };
    }
    this.publish(true);
  }

  /**
   * Check this device (Settings → Graphics): sail the fixed route on the fixed seed for `seconds` of wall time, then
   * put back the scenario that was running and show the report. Nothing is sent anywhere.
   */
  startDeviceCheck(seconds?: number): void {
    if (!this.view || this.deviceCheck || this.deviceCheckBlocker()) return;
    if (this.paused) this.togglePause();
    const before = this.scenario;
    this.restart(structuredClone(DEVICE_CHECK_SCENARIO));
    this.view.setCameraMode('chase');
    const v = this.view;
    this.deviceCheck = {
      before,
      runner: new DeviceCheckRunner({
        build: BUILD_ID,
        gpuName: v.gpuName,
        preset: () => v.graphics.preset,
        resolution: () => Math.round(v.graphics.resolutionScale * v.dynamicScale * 100) / 100,
        autoLowered: () => !!this.runningSlow?.lowered || v.dynamicScale < 1,
        startup: this.startup,
      }, performance.now(), seconds),
    };
    this.deviceReport = undefined;
    this.publish(true);
  }

  /**
   * Why the device check must wait (design handover item 1, owner's choice of 23 Nov 2026: between activities). It
   * sails its own fixed route, so starting it mid-race or mid-lesson ended that activity, and only the scenario came
   * back afterwards, started again. Free sailing may be checked: it starts again from its starting place afterwards.
   */
  deviceCheckBlocker(): string | undefined {
    if (this.replay || this.catchUp) return 'a replay is playing: close it first';
    if (this.race && !this.race.session.outOfRace('you')) return 'a race is under way: finish or leave it first';
    if (this.tutorial) return 'a lesson is under way: finish or leave it first';
    if (this.exercise) return 'an exercise is under way: finish or leave it first';
    if (this.drill) return 'start practice is under way: leave it first';
    return undefined;
  }

  cancelDeviceCheck(): void {
    const dc = this.deviceCheck;
    if (!dc) return;
    dc.runner.cancel();
    this.deviceCheck = undefined;
    this.restart(dc.before);
    this.publish(true);
  }

  /** Which sailing cues the picture shows now (tests: every preset keeps them all). */
  cueAudit() {
    return this.view?.cueAudit();
  }

  get lastDeviceReport(): DeviceReport | undefined {
    return this.deviceReport;
  }

  /** Change and keep a preference (src/app/prefs.ts). */
  setPrefs(change: Partial<Prefs>): void {
    this.prefs = { ...this.prefs, ...change };
    savePrefs(this.prefs);
    this.dartScene?.setLightLabels(this.prefs.lightLabels);
    if ('helmFovDeg' in change) this.view?.setHelmFov(this.prefs.helmFovDeg);
    if ('helmCrew' in change) this.view?.setHelmCrewFaded(this.prefs.helmCrew === 'faded');
    // Changing how look-up works brings the view back down (§3.3).
    if ('lookUpToggle' in change) this.setLookUp(false);
    if ('spinnakerColours' in change) this.view?.setSpinnakerColours(this.prefs.spinnakerColours);
    if ('windIndicator' in change || 'vaneTabDeg' in change) {
      this.view?.setIndicator(this.prefs.windIndicator, this.prefs.vaneTabDeg);
      this.inset?.setType(this.prefs.windIndicator, this.prefs.vaneTabDeg);
    }
    // The light changes at once (the sky is otherwise refreshed once a second).
    if ('daylightView' in change) this.lastWeather = -Infinity;
    // Chosen just now: no need to be told that it is on.
    if (change.daylightView) this.daylightNoted = true;
    this.publish(true);
  }

  /** Apply and keep graphics settings (scenery detail and shadows need a reload of the page). */
  setGraphics(g: GraphicsSettings): void {
    // The user's own choice wins: no automatic lowering for the rest of this visit.
    this.autoLowerGraphics = false;
    this.dynRes.enabled = false;
    this.dynRes.reset();
    if (this.view) this.view.dynamicScale = 1;
    this.view?.applyGraphics(g, true);
    // The new preset's shaders compiled behind the "Preparing" notice, not in the next frame (graphics tranche 4).
    this.warmShaders();
    this.settlePace();
    this.publish(true);
  }

  /**
   * Restart at the time of day (and with the sky) of a lighting preset on the scenario's date; the wind and
   * everything else are kept, and the tide follows the new time.
   */
  setLighting(preset: LightingPreset): void {
    const c = this.scenario.conditions;
    if (preset === 'now') {
      // Real time: today's live weather and sky if the site has them, else the wind as set at this minute.
      if (this.useLiveNow()) return;
      this.restart({ ...this.scenario, conditions: { ...c, startTime: nowStartTime() } });
      return;
    }
    const l = lightingStart(c.startTime, preset, RDYC_ORIGIN.lat, RDYC_ORIGIN.lon);
    this.restart({ ...this.scenario, conditions: { ...c, startTime: l.startTime, sky: { source: 'preset', preset: l.sky } } });
  }

  // --------------------------------------------------------------- inputs

  /** Sheets being moved by a held key or trigger: their exact positions (the input is each on the grid). */
  private sheetHeld: { main?: number; jib?: number } = {};

  /** Called by the simulation at the start of every step (deterministic sampling of held controls). */
  private sampleInputs(): Partial<ControlInput> | void {
    const r = this.replay;
    if (r) {
      // Playing back: the recorded input for this step, if there is one; the keyboard is ignored.
      const step = this.sim.step;
      while (r.next < r.inputs.length && r.inputs[r.next]!.step < step) r.next++;
      const e = r.inputs[r.next];
      if (e && e.step === step) {
        r.next++;
        return replacingInput(e.input);
      }
      return undefined;
    }
    const i = this.sim.input;
    const change: Partial<ControlInput> = {};
    // "Show me" (a hint): the boat sails herself out of trouble for a few seconds; any key takes over again.
    const sm = this.showMe;
    if (sm && (this.sim.time >= sm.until || this.held.size > 0)) this.showMe = undefined;
    else if (sm) {
      // With no way on she answers the helm slowly (about 3°/s: there is no "back the jib" control yet).
      if (sm.action.kind === 'bear-away') change.helm = autopilotHelm(this.sim, { mode: 'twa', target: (sm.side * sm.action.twaDeg * Math.PI) / 180 });
      else if (sm.action.kind === 'ease-main') {
        change.autoMain = false;
        change.mainSheet = this.heldSheet('main', 1);
      }
      return quantiseInput(change);
    }
    const left = this.held.has('helmLeft');
    const right = this.held.has('helmRight');
    if (left !== right) change.helm = clamp(i.helm + (right ? 1 : -1) * HELM_RATE * DT, -1, 1);
    // Dragging the tiller (touch screens): the helm follows the finger at the keys' rate.
    else if (this.helmDrag !== undefined || this.pad.helm !== undefined) {
      const d = (this.helmDrag ?? this.pad.helm!) - i.helm;
      if (Math.abs(d) > 1e-4) change.helm = i.helm + Math.sign(d) * Math.min(Math.abs(d), HELM_RATE * DT);
    }
    else if (!this.held.has('helmHold') && i.helm !== 0) {
      const d = Math.min(Math.abs(i.helm), HELM_RETURN * DT);
      change.helm = i.helm - Math.sign(i.helm) * d;
    }
    const sheet = (name: 'main' | 'jib', inKey: string, outKey: string) => {
      // Keys and buttons at the full rate; a game controller's trigger in proportion to how far it is pulled.
      const keys = (this.held.has(outKey) ? 1 : 0) - (this.held.has(inKey) ? 1 : 0);
      const dir = keys !== 0 ? keys : this.pad[name];
      if (dir === 0) return;
      const autoKey = name === 'main' ? 'autoMain' : 'autoJib';
      const sheetKey = name === 'main' ? 'mainSheet' : 'jibSheet';
      change[autoKey] = false;
      change[sheetKey] = this.heldSheet(name, dir);
    };
    sheet('main', 'mainIn', 'mainOut');
    sheet('jib', 'jibIn', 'jibOut');
    return Object.keys(change).length ? quantiseInput(change) : undefined;
  }

  /**
   * A sheet moved by a held key, a trigger or "show me": its position advanced at the exact rate here, the input being
   * that position on the grid of thousandths (package C). Rounding each step's move instead would make a key 14 %
   * fast (0.0035 a step rounds to 0.004) and leave a lightly pulled trigger still.
   */
  private heldSheet(name: 'main' | 'jib', dir: number): number {
    const current = this.sim.currentSheet(name);
    const held = this.sheetHeld[name];
    // Start from the sheet itself if anything else moved it (a slider, auto-trim, a restart).
    const base = held !== undefined && Math.abs(held - current) < 1 / INPUT_GRID ? held : current;
    const next = clamp(base + dir * SHEET_RATE * DT, 0, 1);
    this.sheetHeld[name] = next;
    return next;
  }

  /**
   * Game controllers, once a frame before the physics steps (src/app/gamepad.ts): the stick sets a helm target that
   * the helm follows at the keys' rate (as dragging the tiller does), the triggers set the mainsheet's rate, and the
   * buttons press the same held controls and commands as the keys. Nothing when no controller is connected.
   */
  private pollGamepad(): void {
    const pads = typeof navigator !== 'undefined' && typeof navigator.getGamepads === 'function' ? navigator.getGamepads() : [];
    let s: PadState | undefined;
    let index: number | undefined;
    for (const g of pads) {
      s = padState(g);
      if (s) {
        index = g!.index;
        break;
      }
    }
    const pad = this.pad;
    if (!s || this.replay) {
      if (pad.prev) {
        for (const a of pad.held) this.press(a, false);
        this.pad = { main: 0, jib: 0, held: new Set() };
      }
      return;
    }
    const f = readPad(s, pad.prev, this.currSnap?.twa ?? 0);
    const tiller = this.steeringMode === 'tiller';
    pad.helm = f.helm === undefined ? undefined : tiller ? -f.helm : f.helm;
    pad.main = f.main;
    pad.jib = f.jib;
    // The d-pad steers as the arrow keys do (in the steering mode chosen); tack and gybe are in the bow's sense.
    const want = new Set<string>([...f.dpad.map((side) => helmAction(side, this.steeringMode)), ...f.held]);
    for (const a of pad.held) if (!want.has(a)) this.press(a, false);
    for (const a of want) if (!pad.held.has(a)) this.press(a, true);
    pad.held = want;
    if (f.commands.length || (!pad.prev && s)) this.sound.resume();
    for (const c of f.commands) {
      if (c === 'releaseSheets') this.releaseSheets();
      else if (c === 'centreHelm') this.centreHelm();
      else if (c === 'pause') this.togglePause();
      else if (c === 'spinnaker') this.callSpinnaker();
      else if (c === 'gybePole') this.gybePole();
      else this.cycleCamera();
    }
    const connected = pad.index === undefined;
    pad.prev = s;
    pad.index = index;
    if (connected) this.publish(true);
  }

  /** Whether a game controller is in use (for the help and the haptics setting). */
  get gamepadConnected(): boolean {
    return this.pad.index !== undefined;
  }

  /**
   * A vibration pulse on the game controller, when the browser supports it and the player has not switched it off;
   * never with reduced motion. Every event that pulses also has a picture and a sound.
   */
  rumble(kind: HapticEvent, size = 1): void {
    if (!this.prefs.haptics || this.pad.index === undefined || size <= 0) return;
    if (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const g = navigator.getGamepads?.()[this.pad.index] as (Gamepad & { vibrationActuator?: { playEffect?: (t: string, p: object) => Promise<unknown> } }) | null;
    void g?.vibrationActuator?.playEffect?.('dual-rumble', hapticPulse(kind, size))?.catch(() => undefined);
    this.lastRumble = { kind, size, at: performance.now() };
  }

  /** The last pulse asked for (tests). */
  lastRumble?: { kind: HapticEvent; size: number; at: number };

  /** Dragging the tiller picture (touch): where the helm should go (−1 … 1), or undefined on letting go. */
  setHelmDrag(target: number | undefined): void {
    if (this.replay) return;
    this.helmDrag = target === undefined ? undefined : clamp(target, -1, 1);
  }

  /** Held controls (keyboard or on-screen buttons). */
  press(action: string, down: boolean): void {
    if (this.replay && down) return;
    // A press or release by a pointer or a key takes over from a single activation of the same control.
    this.taps.delete(action);
    if (down) this.held.add(action);
    else this.held.delete(action);
  }

  /**
   * A single, bounded activation of a held control (design handover item 2): what a click with no pointer or key
   * held behind it does (assistive technology, voice control, a switch). The control acts for `seconds` of sailing,
   * then lets go: a small, predictable adjustment, never a control left held.
   */
  tap(action: string, seconds = TAP_S): void {
    if (this.replay) return;
    if (this.held.has(action) && !this.taps.has(action)) return; // already held by a pointer or a key
    this.held.add(action);
    this.taps.set(action, this.sim.time + seconds);
  }

  /** Test hook: advance the simulation synchronously (held controls still apply). */
  advance(seconds: number): void {
    const steps = Math.round(seconds / DT);
    for (let i = 0; i < steps; i++) {
      this.stepSim();
      if (this.sim.step % 10 === 0) this.recordTelemetry(this.sim.snapshot());
    }
    this.currSnap = this.sim.snapshot(false);
    this.prevSnap = this.currSnap;
    this.captureFleet();
    this.fleetPrev = this.fleetCurr;
    this.publish(true);
  }

  /** Retire from the race (scored RET). */
  retire(): void {
    if (!this.race) return;
    this.race.session.retire('you');
    this.publish(true);
  }

  /**
   * The crew stuff the worst hole they can reach with a sail bag or a cushion (it takes them about 20 s and
   * stops most of the flow): an input, so a replay repeats it (src/sim/boat/flooding.ts).
   */
  plugLeak(): void {
    if (this.replay) return;
    this.sim.setInput({ plug: (this.sim.input.plug ?? 0) + 1 });
    this.publish(true);
  }

  toggleResults(force?: boolean): void {
    this.showResults = force ?? !this.showResults;
    this.publish(true);
  }

  // --------------------------------------------------------------- the debrief

  private recordTrack(): void {
    const s = this.sim.snapshot(false);
    this.track.add({ t: s.t, n: s.n, e: s.e, sog: s.sog, vmg: s.vmg, twaDeg: (Math.abs(s.twa) * 180) / Math.PI, mainSide: s.mainSide });
  }

  /** Five times a second in a race: the fleet's poses, for the protest room's clips. */
  private recordFleetFrame(): void {
    const r = this.race!;
    const boats = r.session.fleet.boats.map((b) => {
      const sn = b.sim.snapshot(false);
      return { id: b.id, label: b.id === 'you' ? 'You' : b.sailNumber, n: sn.n, e: sn.e, heading: sn.heading, mainSide: sn.mainSide };
    });
    const fresh = this.incidents.record({ t: this.sim.time, boats }, r.session.incidents, this.currSnap.twdGround);
    if (fresh.length) this.publish(true);
  }

  toggleProtestRoom(force?: boolean): void {
    this.showProtest = force ?? !this.showProtest;
    this.publish(true);
  }

  // --------------------------------------------------------------- the race at a glance, and its aids

  /** Once a second in a race: where every boat is, for the replay from above. */
  private recordFleetTrack(): void {
    const r = this.race!;
    this.fleetTrack.add(
      this.sim.time,
      r.session.fleet.boats.map((b) => {
        const st = b.sim.state;
        return { id: b.id, label: b.id === 'you' ? 'You' : b.sailNumber, colour: b.colour, you: b.id === 'you', n: st.n, e: st.e, heading: st.psi };
      }),
    );
  }

  /** Every half second of a race: the wind's direction into its recent mean (the lifted/headed readout). */
  private updateAidTrend(): void {
    const s = this.sim.snapshot(false);
    const dt = this.aidTrendT === undefined ? 0 : Math.max(0, Math.min(2, s.t - this.aidTrendT));
    this.aidTrendT = s.t;
    this.aidTrend.update(dt, s.twd);
  }

  /** Race aids (laylines, lifted or headed) on or off; the interface level sets the default. */
  get raceAids(): boolean {
    return this.raceAidsOn;
  }

  setRaceAids(on: boolean): void {
    this.raceAidsOn = on;
    writeFlag('squib.raceAids', on);
    this.publish(true);
  }

  /**
   * The laylines to the next mark, while racing with the aids on: on a beat or a run, at the model polar's best angle
   * in the wind at the boat now (E: no allowance for leeway or the stream). Undefined on a reach and before the start.
   */
  get raceLaylines(): { kind: 'beat' | 'run'; twaDeg: number; lines: [Layline, Layline] } | undefined {
    const r = this.race;
    if (!r || !this.raceAidsOn) return undefined;
    const judge = r.session.judgeOf('you');
    const leg = r.resolved.legs[judge.legIndex];
    if (judge.phase !== 'racing' || !leg) return undefined;
    if (!this.laylineSupport()?.supported) return undefined;
    const s = this.currSnap;
    return laylines(leg.target, { n: s.n, e: s.e }, s.twd, s.tws, r.session.humanPolar);
  }

  /**
   * Whether the laylines are offered now (design handover item 14): only in still water, checked at the boat and at
   * the next mark; with the note that says what they assume, or why they are hidden. Undefined when not racing with the
   * aids on, or on a reach.
   */
  laylineSupport(): ReturnType<typeof laylineSupport> | undefined {
    const r = this.race;
    if (!r || !this.raceAidsOn) return undefined;
    const judge = r.session.judgeOf('you');
    const leg = r.resolved.legs[judge.legIndex];
    if (judge.phase !== 'racing' || !leg) return undefined;
    const s = this.currSnap;
    if (legKind({ n: s.n, e: s.e }, leg.target, s.twd) === 'reach') return undefined;
    const rate = (n: number, e: number) => {
      const c = this.sim.env.current(this.sim.time, n, e);
      return Math.hypot(c.n, c.e) / 0.514444;
    };
    return laylineSupport(Math.max(rate(s.n, s.e), rate(leg.target.n, leg.target.e)));
  }

  /**
   * What the race's arrow points at: before the start the nearest point of the starting line (the nearer end to round
   * when over it after the signal), then the next mark, then the finishing line. With how far off it is.
   */
  get raceTarget(): { n: number; e: number; label: string; short: string; distanceM: number } | undefined {
    const r = this.race;
    if (!r) return undefined;
    const t = this.sim.time;
    const st = r.session.judgeOf('you').state(t);
    if (st.phase === 'finished' || r.session.outOfRace('you')) return undefined;
    const s = this.sim.state;
    const to = (p: { n: number; e: number }, label: string, short = label) => ({ n: p.n, e: p.e, label, short, distanceM: Math.hypot(p.n - s.n, p.e - s.e) });
    if (st.phase === 'pre-start') {
      const [a, b] = r.resolved.start;
      if (st.ocs && t >= r.session.committee.startTime) {
        const [la, lb] = this.endLabels(r);
        return Math.hypot(a.n - s.n, a.e - s.e) <= Math.hypot(b.n - s.n, b.e - s.e) ? to(a, la) : to(b, lb);
      }
      // The nearest point of the line (kept a little inside its ends).
      const len2 = (b.n - a.n) ** 2 + (b.e - a.e) ** 2 || 1;
      const f = Math.max(0.08, Math.min(0.92, ((s.n - a.n) * (b.n - a.n) + (s.e - a.e) * (b.e - a.e)) / len2));
      return to({ n: a.n + (b.n - a.n) * f, e: a.e + (b.e - a.e) * f }, 'Start line', 'Line');
    }
    const leg = r.resolved.legs[st.legIndex];
    // A mark with the side to leave it ("Windward to port"); a gate by its short name.
    const name = this.legName(r, st.legIndex);
    if (leg) return to(leg.target, leg.leg.type === 'mark' ? leg.label : (name ?? leg.label), name);
    const [fa, fb] = r.resolved.finish;
    return to({ n: (fa.n + fb.n) / 2, e: (fa.e + fb.e) / 2 }, 'Finish line', 'Finish');
  }

  /** The mark or gate of a leg by a short name (src/app/raceStory.ts), for the arrow, the strip and the results. */
  private legName(r: NonNullable<SimController['race']>, legIndex: number): string | undefined {
    const leg = r.resolved.legs[legIndex];
    if (!leg) return undefined;
    return legMarkName(leg.leg, (id) => r.course.marks.find((m) => m.id === id)?.name ?? id);
  }

  /**
   * Where a point on the water is on the screen: x right and y up, each −1…1 across the view; `behind` when it is
   * behind the camera. Undefined without a 3D view.
   */
  screenOf(n: number, e: number): { x: number; y: number; behind: boolean } | undefined {
    return this.view?.screenOf(n, e);
  }

  /** The compass heading the camera looks along (rad): for an arrow drawn where the 3D view cannot be asked. */
  get viewHeading(): number {
    return this.view?.viewHeading ?? this.currSnap.heading;
  }

  /** The protest room's cases: your incidents in this race, each with its clip. */
  get protestCases(): readonly ProtestCase[] {
    return this.incidents.cases;
  }

  toggleDebrief(force?: boolean): void {
    this.showDebrief = force ?? !this.showDebrief;
    this.publish(true);
  }

  /** The sail so far: its track, the tacks and gybes with what each cost, and in a race the start (src/app/sailLog.ts). */
  sailDebrief(): { points: readonly TrackPoint[]; summary: SailSummary; line?: [{ n: number; e: number }, { n: number; e: number }]; coach?: Debrief } {
    let start: StartInfo | undefined;
    if (this.race) {
      const cm = this.race.session.committee;
      const st = this.race.session.judgeOf('you').state(this.sim.time);
      if (this.sim.time >= cm.startTime) start = { gunT: cm.startTime, line: this.race.resolved.start, startedT: st.startTime, ocs: st.ocs };
    }
    return { points: this.track.points, summary: summarise(this.track.points, start), line: this.race?.resolved.start, coach: this.debrief };
  }

  setInput(change: Partial<ControlInput>): void {
    if (this.replay) return; // playing back: the recording drives the boat
    // The player's controls on a grid of thousandths, so a replay stores them exactly and compactly (package C).
    this.sim.setInput(quantiseInput(this.handOver(change)));
    // Auto-trim or auto-crew switched on in an exercise counts for the attempt at once (even while paused).
    this.exercise?.engine.noteAssists({ autoMain: change.autoMain, autoJib: change.autoJib, autoCrew: change.autoCrew });
    this.publish(true);
  }

  /**
   * Turning auto-trim off hands the sheet to the crew where auto-trim had it, as the sheet keys do (issue 201).
   * Before, the sheet jumped back to the crew's last manual setting: taking over a sheet stalled or overpowered the
   * boat at once. A change that sets the sheet itself keeps its own value. Control input only: no physics changes.
   */
  private handOver(change: Partial<ControlInput>): Partial<ControlInput> {
    const out = { ...change };
    if (change.autoMain === false && this.sim.input.autoMain && change.mainSheet === undefined) out.mainSheet = this.sim.currentSheet('main');
    if (change.autoJib === false && this.sim.input.autoJib && change.jibSheet === undefined) out.jibSheet = this.sim.currentSheet('jib');
    return out;
  }

  releaseSheets(): void {
    if (this.replay) return;
    this.sim.setInput({ autoMain: false, autoJib: false, mainSheet: 1, jibSheet: 1 });
    this.publish(true);
  }

  centreHelm(): void {
    if (this.replay) return;
    this.sim.setInput({ helm: 0 });
  }

  /**
   * Settings → Advanced (fixes of 21 Nov 2026, §3.1): switch a feature on or off in this browser. The screens follow at
   * once; the spinnaker and rule 18's penalties from the next start; the river's arrival the next time it loads.
   */
  setFeature(f: FeatureFlag, on: boolean): void {
    setFeatureFlag(f, on);
    this.publish(true);
  }

  /** Whether this run's boat carries a spinnaker (package B). */
  get carriesSpinnaker(): boolean {
    return !!this.sim.params.spin;
  }

  /**
   * Call for the spinnaker (package B): up (hoist it), down (drop it), or the other way from the last call. The crew
   * carry the call out as a timed task; it is an input like the others, so replays repeat it.
   */
  callSpinnaker(up?: boolean): void {
    if (this.replay || !this.carriesSpinnaker) return;
    const want = up ?? !((this.sim.input.spin ?? 0) >= 0.5);
    this.setInput({ spin: want ? 1 : 0 });
    this.publish(true);
  }

  /** Call for the crew to gybe the spinnaker pole (package B). */
  gybePole(): void {
    if (this.replay || !this.carriesSpinnaker) return;
    this.setInput({ spinGybe: (this.sim.input.spinGybe ?? 0) + 1 });
    this.publish(true);
  }

  /**
   * The spinnaker trimmed by the crew (the default) or by hand (Expert): `sheet` 0 trimmed in … 1 eased. Handing over
   * keeps the crew's last trim, as the main and jib do (issue 201).
   */
  setSpinnakerTrim(auto: boolean, sheet?: number): void {
    if (this.replay || !this.carriesSpinnaker) return;
    const sn = this.currSnap;
    const best = sn?.spin ? bestSpinSheet(sn.spin.awa) : 0.5;
    this.setInput(auto ? { autoSpin: true } : { autoSpin: false, spinSheet: clamp(sheet ?? this.sim.input.spinSheet ?? best, 0, 1) });
    this.publish(true);
  }

  /**
   * The flattening controls one by one and the jib lead (Expert, review #25). `null` hands a control back to the Flat
   * control (it follows it exactly again).
   */
  setSailControl(k: 'kicker' | 'cunningham' | 'outhaul' | 'jibLead', v: number | null): void {
    if (this.replay) return;
    const lo = k === 'jibLead' ? -1 : 0;
    // setInput merges, so a control handed back is set to undefined explicitly.
    this.setInput({ [k]: v === null ? undefined : clamp(v, lo, 1) } as Partial<ControlInput>);
    this.publish(true);
  }

  /**
   * A one-off pause the app makes itself (new shaders compiled after the river scene arrives, a change of drawing
   * mode or graphics, the graphics check): leave its frames out and start the measurement again, so it is not
   * taken for a device too slow to keep up (which would lower the graphics for nothing).
   */
  private settlePace(frames = 4): void {
    const w = this.pace;
    w.skipFrames = Math.max(w.skipFrames, frames);
    w.wall = 0;
    w.sim = 0;
    w.slowWindows = 0;
  }

  /**
   * Keeping up with real time (review PH-5). Each frame may advance at most 0.1 s and 12 steps, so on a slow
   * device the simulation runs slower than the clock. Over windows of 3 s of wall time (the frame after a hidden
   * tab returns is left out) the share of real time simulated is measured; under 90% the run is "running
   * slow", which the UI shows. After two slow windows in a row the graphics step down one preset (not saved),
   * at most every 30 s, while "lower the graphics when slow" is on.
   */
  private watchPace(wallS: number, simS: number): void {
    const w = this.pace;
    // The first frame after the tab is shown again spans the time it was hidden: not slowness.
    if (w.skipFrames > 0 || wallS > 30 || wallS <= 0) {
      w.skipFrames = Math.max(0, w.skipFrames - 1);
      return;
    }
    w.wall += wallS;
    w.sim += simS / this.timeScale;
    if (w.wall < 3) return;
    const ratio = w.sim / w.wall;
    w.wall = 0;
    w.sim = 0;
    const slow = ratio < 0.9;
    w.slowWindows = slow ? w.slowWindows + 1 : 0;
    const was = this.runningSlow;
    this.runningSlow = slow ? { ratio, lowered: was?.lowered } : undefined;
    if (slow && w.slowWindows >= 2 && this.autoLowerGraphics && this.view && performance.now() - w.lastLowered > 30_000) {
      const order = PRESET_ORDER;
      const g = this.view.graphics;
      const at = g.preset === 'custom' ? 0 : order.indexOf(g.preset);
      const next = order[Math.min(order.length - 1, at + 1)]!;
      if (next !== g.preset) {
        this.view.applyGraphics(presetSettings(next, g.cameraMotion), false);
        this.warmShaders();
        w.lastLowered = performance.now();
        // Its own recompiling is not more slowness (the next step down is still at least 30 s away).
        w.skipFrames = Math.max(w.skipFrames, 4);
        this.runningSlow = { ratio, lowered: next };
      }
    }
    if (!!was !== !!this.runningSlow || was?.lowered !== this.runningSlow?.lowered) this.publish(true);
  }

  /**
   * The browser took the GPU context away or gave it back (review GR-3): pause while the picture is gone, so
   * nothing happens unseen, and carry on when it returns (unless the user had paused already).
   */
  private onGraphicsContext(lost: boolean): void {
    this.graphicsLost = lost;
    if (lost && !this.paused) {
      this.paused = true;
      this.pausedForGraphics = true;
    } else if (!lost && this.pausedForGraphics) {
      this.paused = false;
      this.pausedForGraphics = false;
      this.lastFrame = performance.now();
    }
    this.publish(true);
  }

  togglePause(): void {
    if (this.replay?.ended) return; // the recording is over: "Take over" sails on
    this.paused = !this.paused;
    this.lastFrame = performance.now();
    this.publish(true);
  }

  cycleCamera(): void {
    if (!this.view) return;
    // The start-line view is offered only when there is a course (a start line to look along).
    const modes = CAMERA_MODES.filter((m) => m !== 'line' || this.view!.hasStartLine);
    const i = modes.indexOf(this.view.cameraMode);
    this.setCamera(modes[(i + 1) % modes.length]!);
  }

  setCamera(mode: CameraMode): void {
    this.view?.setCameraMode(mode);
    this.publish(true);
  }

  /** The camera's pose (Three.js coordinates) and the helm view's look direction: for tests and screenshots. */
  cameraInfo(): { position: [number, number, number]; target: [number, number, number]; helm: { yaw: number; pitch: number; fov: number } } | undefined {
    return this.view ? { ...this.view.cameraPose(), helm: this.view.helmView } : undefined;
  }

  /** Drone view: fly back to the boat (B). */
  centreDrone(): void {
    this.view?.centreDrone();
  }

  /** Drone view: follow the boat, or stay where it was flown. */
  setDroneFollow(on: boolean): void {
    if (!this.view) return;
    this.view.droneFollow = on;
    if (on) this.view.centreDrone();
    this.publish(true);
  }

  toggleForces(): void {
    this.showForces = !this.showForces;
    if (this.view) this.view.showForces = this.showForces;
    this.publish(true);
  }

  toggleDebug(): void {
    this.showDebug = !this.showDebug;
    this.publish(true);
  }

  toggleDashboard(force?: boolean): void {
    this.showDashboard = force ?? !this.showDashboard;
    this.publish(true);
  }

  togglePolar(force?: boolean): void {
    this.showPolar = force ?? !this.showPolar;
    this.publish(true);
  }

  toggleLabels(force?: boolean): void {
    this.showLabels = force ?? !this.showLabels;
    this.publish(true);
  }

  toggleMinimap(force?: boolean): void {
    this.showMinimap = force ?? !this.showMinimap;
    this.publish(true);
  }

  toggleLayers(force?: boolean): void {
    this.showLayers = force ?? !this.showLayers;
    this.publish(true);
  }

  toggleEditor(force?: boolean): void {
    this.showEditor = force ?? !this.showEditor;
    this.publish(true);
  }

  toggleHelp(force?: boolean): void {
    this.showHelp = force ?? !this.showHelp;
    this.publish(true);
  }

  get steering(): SteeringMode {
    return this.steeringMode;
  }

  /** Bow or tiller steering (D4), kept in this browser. Held helm keys are let go, so none sticks. */
  setSteering(m: SteeringMode): void {
    this.steeringMode = m;
    saveSteering(m);
    this.held.delete('helmLeft');
    this.held.delete('helmRight');
    this.publish(true);
  }

  /** A held key's action; the steering keys follow the steering mode. */
  private keyAction(code: string): string | undefined {
    const a = SimController.KEYMAP[code];
    if (a === 'helmLeft' || a === 'helmRight') return helmAction(a === 'helmLeft' ? 'left' : 'right', this.steeringMode);
    return a;
  }

  private static readonly KEYMAP: Record<string, string> = {
    ArrowLeft: 'helmLeft', KeyA: 'helmLeft', ArrowRight: 'helmRight', KeyD: 'helmRight',
    ArrowUp: 'mainIn', KeyW: 'mainIn', ArrowDown: 'mainOut', KeyS: 'mainOut',
    KeyE: 'jibIn', KeyQ: 'jibOut', ShiftLeft: 'helmHold', ShiftRight: 'helmHold',
  };

  /**
   * Whether a key belongs to the focused control rather than the boat: everything in a text field; in a list,
   * slider, checkbox or button only the keys that work it (the arrows, Space, Enter, Home and End). The letter keys
   * sail the boat even while the camera list or a slider has the focus (owner review, 5 Nov 2026: after the
   * camera was chosen from its list, A and D no longer steered, and D chose the drone view).
   */
  static keyForControl(target: EventTarget | null, code: string): boolean {
    const t = target as HTMLElement | null;
    if (!t || !t.tagName) return false;
    if (t.tagName === 'TEXTAREA' || t.isContentEditable) return true;
    if (t.tagName === 'INPUT') {
      const type = (t as HTMLInputElement).type;
      if (!['range', 'checkbox', 'radio', 'button', 'submit', 'reset', 'color'].includes(type)) return true;
    } else if (t.tagName !== 'SELECT' && t.tagName !== 'BUTTON') return false;
    // Escape always reaches the app (it closes the panels), whatever has the focus.
    return /^(Arrow|Page)|^(Space|Enter|NumpadEnter|Home|End)$/.test(code);
  }

  private onKeyDown = (ev: KeyboardEvent) => {
    // Browsers let sound start only after the user has pressed a key or clicked.
    this.sound.resume();
    if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
    if (SimController.keyForControl(ev.target, ev.code)) return;
    const held = this.keyAction(ev.code);
    if (held) {
      this.press(held, true);
      ev.preventDefault();
      return;
    }
    // Look up at the masthead while T is held (review #1). Not a sailing input: nothing is recorded in a replay.
    if (ev.code === 'KeyT') {
      if (!ev.repeat) this.lookUpPress(true);
      ev.preventDefault();
      return;
    }
    switch (ev.code) {
      case 'Space': this.centreHelm(); break;
      case 'KeyX': this.releaseSheets(); break;
      case 'KeyJ': this.setInput({ autoJib: !this.sim.input.autoJib }); break;
      case 'KeyM': this.setInput({ autoMain: !this.sim.input.autoMain }); break;
      case 'KeyK': this.setInput({ autoCrew: !this.sim.input.autoCrew }); break;
      case 'KeyO': this.callSpinnaker(); break;
      case 'KeyI': this.gybePole(); break;
      case 'KeyZ': this.setInput({ flatten: Math.round(((this.sim.input.flatten ?? 0) + (ev.shiftKey ? -0.25 : 0.25)) * 4) / 4 }); break;
      case 'KeyP': this.togglePause(); break;
      case 'KeyR': this.requestReset(); break;
      case 'KeyC': this.cycleCamera(); break;
      case 'KeyU': this.toggleMute(); break;
      case 'KeyB': this.centreDrone(); break;
      case 'KeyF': this.toggleForces(); break;
      case 'KeyG': this.toggleDebug(); break;
      case 'KeyV': this.toggleDashboard(); break;
      case 'KeyL': this.toggleLabels(); break;
      case 'KeyN': this.toggleMinimap(); break;
      case 'KeyH': case 'Slash': this.toggleHelp(); break;
      case 'Escape': this.toggleHelp(false); this.togglePolar(false); this.toggleLayers(false); this.toggleSettings(false); break;
      default: return;
    }
    ev.preventDefault();
  };

  private onKeyUp = (ev: KeyboardEvent) => {
    if (ev.code === 'KeyT') this.lookUpPress(false);
    const held = this.keyAction(ev.code);
    if (held) this.press(held, false);
  };

  private onBlur = () => {
    this.held.clear();
    this.taps.clear();
    // A held look-up ends when the window loses the keys (the release would never come); a toggled one stays (§3.3).
    if (!this.prefs.lookUpToggle) this.setLookUp(false);
  };

  // ------------------------------------------------------------ UI store

  private recordTelemetry(s: BoatSnapshot): void {
    if (s.t - this.lastRecordT < 0.099) return;
    this.lastRecordT = s.t;
    this.telemetry.record(s);
  }

  private publish(force = false): void {
    if (!force && performance.now() - this.lastPublish < 100) return;
    this.lastPublish = performance.now();
    // Sunk in a race: she retires (she cannot finish).
    if (this.race && !this.replay && this.sim.damage.state === 'sunk' && !this.race.session.outOfRace('you')) this.race.session.retire('you');
    // Show the results once when you finish (your place, large, while the others are still racing: owner, 18 Nov
    // 2026, "make the finish a moment"), and once when the race is over.
    if (this.race && !this.finishShown && this.race.session.judgeOf('you').phase === 'finished') {
      this.finishShown = true;
      this.showResults = true;
    }
    const over = !!this.race && (this.race.session.committee.finished || this.race.session.committee.abandoned);
    if (over && !this.resultsShown) {
      this.resultsShown = true;
      this.showResults = true;
    }
    // One detailed snapshot per publish (10 Hz) feeds the UI and the telemetry.
    this.detailSnap = this.sim.snapshot();
    if (!this.paused) this.recordTelemetry(this.detailSnap);
    this.ui = {
      snapshot: this.detailSnap,
      paused: this.paused,
      timeScale: this.timeScale,
      tutorial:
        this.tutorial && this.lesson
          ? {
              ...this.tutorial.state,
              finished: this.tutorial.finished,
              lesson: {
                id: this.lesson.id,
                number: this.lesson.number,
                title: this.lesson.title,
                group: this.lesson.group,
                count: lessonsIn(this.lesson.group).length,
                inGroup: lessonsIn(this.lesson.group).findIndex((l) => l.id === this.lesson!.id) + 1,
              },
              result: this.lessonResult,
            }
          : undefined,
      lessons: LESSONS.map((l) => ({ id: l.id, group: l.group, number: l.number, title: l.title, summary: l.summary, minutes: l.minutes, done: !!this.lessonProgress[l.id]?.done, legacy: this.lessonProgress[l.id]?.legacy, skipped: this.lessonProgress[l.id]?.done ? undefined : this.lessonProgress[l.id]?.skipped })),
      exercise: this.exercise
        ? { info: this.exercise.info, state: this.exercise.engine.state, status: CONTENT_STATUS, thresholdsChanged: this.exercise.changed, overlay: this.exercise.overlay, saved: this.exercise.saved }
        : undefined,
      exercises: this.exerciseList(),
      teaching: this.teachingOn,
      level: this.interfaceLevel,
      confirmReset: this.confirmReset,
      confirmLeave: this.leave?.what,
      replay: this.replay
        ? {
            title: this.replay.rec.title,
            state: this.replay.divergedAt !== undefined ? 'diverged' : this.replay.ended ? 'ended' : 'playing',
            finished: this.replay.ended,
            verifiedToS: this.replay.verifiedTo,
            checkpointsMatched: this.replay.matched,
            checkpointsTotal: this.replay.total,
            divergedAtS: this.replay.divergedAt,
            endS: this.replay.rec.endStep * DT,
            notes: this.replay.notes,
          }
        : undefined,
      camera: this.view?.cameraMode ?? 'chase',
      droneFollow: this.view?.droneFollow ?? false,
      coach: this.coach ? { on: this.coachOn, briefing: this.coach.briefing, tips: this.coach.recent, debrief: this.debrief, now: this.sim.time } : undefined,
      showForces: this.showForces,
      showDebug: this.showDebug,
      showHelp: this.showHelp,
      showDashboard: this.showDashboard,
      showPolar: this.showPolar,
      scenario: this.scenario,
      envLabel: this.sim.env.label,
      fps: this.fps,
      physicsMsPerFrame: this.physMs,
      webglError: this.webglError,
      graphicsLost: this.graphicsLost,
      runningSlow: this.paused ? undefined : this.runningSlow,
      autoLowerGraphics: this.autoLowerGraphics,
      raceAids: this.raceAidsOn,
      gamepad: this.gamepadConnected || undefined,
      social: this.social.ui(),
      warming: !!this.warming || undefined,
      dynamicScale: this.view && this.view.dynamicScale < 1 ? this.view.dynamicScale : undefined,
      deviceCheck: this.deviceCheck ? { progress: this.deviceCheck.runner.progress(performance.now()) } : undefined,
      deviceReport: this.deviceReport,
      deviceCheckBlocked: this.deviceCheck ? undefined : this.deviceCheckBlocker(),
      saveStatus: storageStatus(),
      prefs: { ...this.prefs },
      hint: this.exercise ? undefined : this.hints.current,
      milestones: { ...this.milestones },
      resume: this.resumePoint
        ? {
            label: this.resumePoint.label,
            summary: resumeSummary(this.resumePoint, new Date(), DT),
            note: this.resumePoint.rec.build !== BUILD_ID ? 'Kept by an earlier version: she may not end exactly where you left her.' : undefined,
          }
        : undefined,
      light: this.lightState(),
      ghost: this.ghost ? { title: this.ghost.title, endS: this.ghost.endS } : undefined,
      ghostLoading: this.ghostLoading,
      catchingUp: this.catchUp ? clamp((this.sim.step - this.catchUp.from) / Math.max(1, this.catchUp.to - this.catchUp.from), 0, 1) : undefined,
      scenarioError: this.scenarioError,
      race: this.raceUi(),
      weatherSources: this.weatherSources,
      tideSources: this.tideSources,
      liveIssues: this.liveIssues,
      telemetryVersion: this.telemetry.version,
      dart: { status: this.dartStatus, issues: (this.dartData ?? this.dartPending)?.issues ?? [], ask: this.riverAsk },
      showLabels: this.showLabels,
      showMinimap: this.showMinimap,
      showLayers: this.showLayers,
      showEditor: this.showEditor,
      showResults: this.showResults,
      showDebrief: this.showDebrief,
      protest: { open: this.showProtest, count: this.incidents.cases.length },
      fleet: (this.race?.session.fleet.boats ?? []).filter((b) => b.id !== 'you').map((b) => ({ id: b.id, n: b.sim.state.n, e: b.sim.state.e, heading: b.sim.state.psi, colour: b.colour, label: b.sailNumber })),
      contact: this.contactText(),
      soundCaption: this.caption && this.sim.time - this.caption.t < 5 && this.sim.time >= this.caption.t ? this.caption.text : undefined,
      showSettings: this.showSettings,
      graphics: this.view?.graphics,
      insetOk: !!this.inset?.ok,
      sceneryBuilt: this.view?.sceneryBuilt,
      shadowsBuilt: this.view?.shadowsBuilt,
      audio: this.sound.settings,
      audioRunning: this.sound.running,
      steering: this.steeringMode,
      gpuCard: this.lastMaterialCheck ? this.gpuCard : undefined,
      voice: this.speaker.voiceName,
      shareError: this.shareError,
      recordedSounds: this.sound.recorded.kinds,
      materialCheck: this.lastMaterialCheck && { fault: this.lastMaterialCheck.fault, reason: this.lastMaterialCheck.reason, mode: this.lastMaterialCheck.mode, at: this.lastMaterialCheck.at },
      materialMode: this.view?.materialMode,
      gpuName: this.view?.gpuName,
      build: { id: BUILD_ID, time: BUILD_TIME },
    };
    for (const l of this.listeners) l();
  }

  /** The nearer end of the starting line from the user's boat, for a boat over the line at the start. */
  private ocsGuideNow(r: NonNullable<SimController['race']>, s: { n: number; e: number; psi: number }, sinceStartS: number): OcsGuide {
    const [a, b] = r.resolved.start;
    const [la, lb] = this.endLabels(r);
    return ocsGuide({ n: s.n, e: s.e, headingRad: s.psi }, [{ ...a, label: la }, { ...b, label: lb }], sinceStartS);
  }

  private raceUi(): RaceUi | undefined {
    const r = this.race;
    if (!r) return undefined;
    const session = r.session;
    const t = this.sim.time;
    const judge = session.judgeOf('you');
    const st = judge.state(t);
    const leg = r.resolved.legs[st.legIndex];
    const s = this.sim.state;
    const target = leg?.target ?? (st.phase === 'racing' ? { n: (r.resolved.finish[0].n + r.resolved.finish[1].n) / 2, e: (r.resolved.finish[0].e + r.resolved.finish[1].e) / 2 } : undefined);
    const cm = session.committee;
    const statusOf = session.status();
    // Live ranking: finished boats by time, then legs completed, then distance to the next mark.
    const progress = session.fleet.boats.map((b) => {
      const j = session.judgeOf(b.id);
      const sj = statusOf.find((x) => x.id === b.id)!;
      const l = r.resolved.legs[j.legIndex];
      const tgt = l?.target ?? r.resolved.finish[0];
      const d = Math.hypot(tgt.n - b.sim.state.n, tgt.e - b.sim.state.e);
      return { b, key: sj.finished ? -1e9 + (sj.finishTime ?? 0) : sj.started ? -j.legIndex * 1e6 + d : 1e9 + d };
    }).sort((a, b) => a.key - b.key);
    const position = progress.findIndex((p) => p.b.id === 'you') + 1;
    const raceOver = cm.finished || cm.abandoned;
    const youDone = st.phase === 'finished' || session.outOfRace('you');
    const results: FleetRow[] | undefined = raceOver || youDone
      ? session.results().map((row) => {
          const b = session.fleet.boat(row.id)!;
          const sj = statusOf.find((x) => x.id === row.id)!;
          return {
            id: row.id, name: row.name, sailNumber: row.sailNumber, colour: b.colour, you: row.id === 'you',
            place: row.place, code: row.code, elapsed: row.elapsed, points: row.points, penalties: row.penalties,
            status: row.code === 'FIN' ? 'Finished' : raceOver ? row.code : sj.started ? 'Racing' : 'Not started',
          };
        })
      : undefined;
    const dq = cm.bfd.has('you') ? 'Black flag (rule 30.4): disqualified (BFD)' : cm.ufd.has('you') ? 'U flag (rule 30.3): disqualified (UFD)' : undefined;
    // Once there are results: each boat's start, marks and finish as her judge recorded them, for the places at each mark.
    const passings: BoatPassings[] | undefined = results
      ? session.fleet.boats.map((b) => {
          const ev = session.judgeOf(b.id).state(t).events;
          const start = ev.find((x) => x.type === 'start');
          const finish = ev.find((x) => x.type === 'finish');
          return {
            id: b.id,
            start: start?.type === 'start' ? start.time : undefined,
            marks: ev.flatMap((x) => (x.type === 'rounded' || x.type === 'gate' ? [{ leg: x.leg, label: this.legName(r, x.leg) ?? x.label, time: x.time }] : [])),
            finish: finish?.type === 'finish' ? finish.time : undefined,
          };
        })
      : undefined;
    const snap = this.currSnap;
    const shift = this.raceAidsOn && this.aidTrend.shiftDeg !== undefined && st.phase !== 'finished' ? shiftCall(this.aidTrend.shiftDeg, snap.twa) : undefined;
    return {
      courseName: r.course.name,
      courseStatus: r.course.status,
      phase: st.phase,
      toStart: cm.startTime - t,
      nextSignal: cm.nextSignal(t)?.name,
      ocs: st.ocs,
      ocsGuide: st.ocs && t >= cm.startTime ? this.ocsGuideNow(r, s, t - cm.startTime) : undefined,
      mayStart: st.mayStart,
      legIndex: st.legIndex,
      legCount: st.legCount,
      lap: leg?.lap ?? r.course.laps,
      laps: r.course.laps,
      nextLabel: st.phase === 'pre-start' ? 'Start line' : leg?.label ?? (st.phase === 'racing' ? 'Finish line' : undefined),
      nextDistance: target ? Math.hypot(target.n - s.n, target.e - s.e) : undefined,
      nextBearingDeg: target ? (((Math.atan2(target.e - s.e, target.n - s.n) * 180) / Math.PI) + 360) % 360 : undefined,
      startTime: st.startTime,
      finishTime: st.finishTime,
      events: st.events.slice(-12),
      warnings: r.warnings,
      flags: [...cm.flags],
      signals: session.log.filter((l) => l.kind === 'signal').slice(-8),
      log: session.log.filter((l) => l.kind !== 'signal').slice(-10),
      attempt: cm.attempt,
      prepFlag: cm.prepFlag,
      position: session.fleet.boats.length > 1 ? position : undefined,
      fleetSize: session.fleet.boats.length,
      penaltyOwed: session.owesPenalty('you'),
      results,
      raceOver,
      disqualified: dq,
      best: this.raceBest.start || this.raceBest.finish ? { ...this.raceBest } : undefined,
      aids: this.raceAidsOn,
      laylineNote: this.laylineSupport()?.note,
      shift,
      story: results ? finishStory(results) : undefined,
      rulings: results ? session.log.filter((l) => l.kind === 'incident' || l.kind === 'penalty') : undefined,
      markPlaces: passings ? markPlaces(passings) : undefined,
      line: st.phase === 'pre-start' && !st.ocs ? this.lineUi(r, cm.startTime - t) : undefined,
      drill: this.drill
        ? {
            attempt: this.drill.attempt,
            last: this.drill.scored ? { ...this.drill.scored, verdict: drillVerdict(this.drill.scored) } : undefined,
            history: this.drill.history,
            bestLateS: this.drill.history.reduce<number | undefined>((m, h) => (h.lateS === undefined || h.ocs ? m : m === undefined ? h.lateS : Math.min(m, h.lateS)), undefined),
          }
        : undefined,
    };
  }

  private lineUi(r: NonNullable<SimController['race']>, toGunS: number): NonNullable<RaceUi['line']> {
    const [a, b] = r.resolved.start;
    const s = this.currSnap;
    const first = r.resolved.legs[0]?.target ?? { n: (a.n + b.n) / 2, e: (a.e + b.e) / 2 };
    const vel = { n: s.sog * Math.cos(s.cog), e: s.sog * Math.sin(s.cog) };
    const w = this.lineWind.value;
    return { readout: lineReadout([a, b], first, { n: s.n, e: s.e }, vel, toGunS), bias: w ? lineBias([a, b], first, w) : undefined, ends: this.endLabels(r) };
  }

  subscribe = (l: Listener): (() => void) => {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  };

  getState = (): UiState => this.ui;
}

/**
 * Where to put the boat before the start when sailing a course alone: 100 m behind the start line on the
 * pre-start side and 160 m along it towards the committee-boat end (the second end), heading along the line
 * towards the pin. From there, turning up to close-hauled on starboard crosses the line near its middle.
 */
export function preStartPosition(r: ResolvedCourse, clear?: ClearWater): { n: number; e: number; headingDeg: number; speedKn: number } {
  const [a, b] = r.start;
  const m = { n: (a.n + b.n) / 2, e: (a.e + b.e) / 2 };
  const len = Math.hypot(b.n - a.n, b.e - a.e) || 1;
  // Unit normal to the line, pointing away from the first mark.
  let nn = -(b.e - a.e) / len;
  let ne = (b.n - a.n) / len;
  const first = r.legs[0]!.target;
  if ((first.n - m.n) * nn + (first.e - m.e) * ne > 0) {
    nn = -nn;
    ne = -ne;
  }
  const heading = (Math.atan2(a.e - b.e, a.n - b.n) * 180) / Math.PI;
  const along = 160;
  const p = { n: m.n + nn * 100 + ((b.n - a.n) / len) * along, e: m.e + ne * 100 + ((b.e - a.e) / len) * along, headingDeg: (heading + 360) % 360, speedKn: 3 };
  if (!clear || clear(p.n, p.e)) return p;
  // Not clear there (a river line runs from bank to bank): the first clear starting slot instead.
  const slot = startPositions(r, 1, clear)[0]!;
  return { n: slot.n!, e: slot.e!, headingDeg: slot.headingDeg ?? p.headingDeg, speedKn: 3 };
}

/** A remembered on/off choice in this browser (storage can be unavailable: then the default). */
function readFlag(key: string, def: boolean): boolean {
  try {
    const v = localStorage.getItem(key);
    return v === null ? def : v === '1';
  } catch {
    return def;
  }
}

function writeFlag(key: string, on: boolean): void {
  try {
    localStorage.setItem(key, on ? '1' : '0');
  } catch {
    // Not remembered: storage is unavailable.
  }
}

/** A point on the chart (n, e) at `y` m up, in the scene's coordinates (x east, y up, z south). */
function scenePoint(p: { n: number; e: number }, y: number): [number, number, number] {
  return [p.e, y, -p.n];
}
