import { presetLabel } from '../render/graphics';
import { featureOn } from '../app/flags';
import { ChallengeCard, SocialResult } from './Social';
import { Suspense, lazy, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import type { SimController, UiState } from '../app/controller';
import { Instruments } from './Instruments';
import { DamageBanner, DamageCard } from './DamageCard';
import { Controls } from './Controls';
import { Minimap } from './Minimap';
import { RacePanel } from './RacePanel';
import { AboutDialog } from './About';
import { TrustContext } from './trust';
import { LearnMapDialog } from './LearnMap';
import { MarkPointer, RaceStrip, StartCountdown, useNarrow } from './RaceGlance';
import { CoachCard, CoachTip, coachTipShowing } from './Coach';
import { HintCard } from './HintCard';
import { GhostChip, GhostStatus, ResumeCard, RiverCard } from './ResumeCard';
import { DarkCard } from './DarkCard';
import { GpuCard } from './GpuCard';
import { ReplayBar } from './ReplayBar';
import { Menu } from './Menu';
import { TutorialPanel } from './TutorialPanel';
import { ExercisePanel } from './ExercisePanel';
import { ExperienceHub, markWelcomed, shouldWelcome } from './Welcome';
import { hasStoredLevel } from '../app/level';
import { storageNotice } from '../app/storage';
import { Confirm } from './Confirm';
import { MastheadInset } from './MastheadInset';
import { activityOf } from './activity';
import { ActivityIcon } from './icons';
import type { CameraMode } from '../render/scene';

/** Panels opened on demand load their code when first opened (docs/PERFORMANCE.md). */
const DebugPanel = lazy(() => import('./DebugPanel').then((m) => ({ default: m.DebugPanel })));
const ScenarioPanel = lazy(() => import('./ScenarioPanel').then((m) => ({ default: m.ScenarioPanel })));
const Help = lazy(() => import('./Help').then((m) => ({ default: m.Help })));
const Dashboard = lazy(() => import('./Dashboard').then((m) => ({ default: m.Dashboard })));
const PolarPanel = lazy(() => import('./PolarPanel').then((m) => ({ default: m.PolarPanel })));
const LayersPanel = lazy(() => import('./LayersPanel').then((m) => ({ default: m.LayersPanel })));
const SettingsPanel = lazy(() => import('./SettingsPanel').then((m) => ({ default: m.SettingsPanel })));
const ResultsPanel = lazy(() => import('./ResultsPanel').then((m) => ({ default: m.ResultsPanel })));
const DebriefPanel = lazy(() => import('./DebriefPanel').then((m) => ({ default: m.DebriefPanel })));
const ProtestRoom = lazy(() => import('./ProtestRoom').then((m) => ({ default: m.ProtestRoom })));
const CourseEditor = lazy(() => import('./CourseEditor').then((m) => ({ default: m.CourseEditor })));
const LibraryPanel = lazy(() => import('./LibraryPanel').then((m) => ({ default: m.LibraryPanel })));
const QuickRacePanel = lazy(() => import('./QuickRacePanel').then((m) => ({ default: m.QuickRacePanel })));

const CONTROLS_KEY = 'squib.controls.hidden';

/** A remembered on/off choice (localStorage may be unavailable: then it lasts for the visit). */
function readFlag(key: string): boolean {
  try {
    return localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}

function writeFlag(key: string, v: boolean): void {
  try {
    localStorage.setItem(key, v ? '1' : '0');
  } catch {
    // storage unavailable
  }
}

/** The side column's top in styles.css (.side), and the room the camera strip takes above it (its height and a gap). */
const SIDE_TOP_DEFAULT = 70;
const CAMERA_BAR_ROOM = 46;

export function App({ ctl }: { ctl: SimController }) {
  const host = useRef<HTMLDivElement>(null);
  const toolbar = useRef<HTMLElement>(null);
  // Side panels open just below the toolbar, which wraps to two rows on narrower screens.
  const [sideTop, setSideTop] = useState<number>();
  // The camera hint strip sits just below the toolbar, however many rows the toolbar wraps onto.
  const [barTop, setBarTop] = useState<number>();
  // The left column (instruments, race, coach) stops above the dock and scrolls, whatever their heights (UX-5).
  // How much of the toolbar shows on one row (owner review, 4 Nov 2026: no wrapping, no blank space).
  const [density, setDensity] = useState<'full' | 'compact' | 'minimal' | 'menu'>('full');
  const ui = useSyncExternalStore(ctl.subscribe, ctl.getState);
  // Phones: the race panel as one line, opened on demand (owner, 18 Nov 2026).
  const narrow = useNarrow();
  const [raceOpenNarrow, setRaceOpenNarrow] = useState(false);
  // The "resolution lowered" notice: said once a visit, until dismissed or for a quarter of a minute (owner, 18 Nov
  // 2026: it stayed up and could not be dismissed). Settings → Graphics shows the resolution in use at any time.
  const [qualityNoteDone, setQualityNoteDone] = useState(false);
  // The saving notice, dismissed for the failure it reported (a different failure shows it again).
  const [saveNoteDone, setSaveNoteDone] = useState<string | undefined>(undefined);
  const lowered = ui.dynamicScale !== undefined;
  useEffect(() => {
    if (!lowered || qualityNoteDone) return;
    const id = window.setTimeout(() => setQualityNoteDone(true), 15_000);
    return () => window.clearTimeout(id);
  }, [lowered, qualityNoteDone]);
  // What the simulator is and how far to trust it (the caveats that were in the welcome).
  const [showAbout, setShowAbout] = useState<false | 'top' | 'trust'>(false);
  // The Learn map (review #13): one ordered path through the lessons, exercises and challenges.
  const [showLearnMap, setShowLearnMap] = useState(false);
  // Player view or instructor view (review #14): where the honesty labels are shown.
  const trust = useMemo(() => ({ instructor: ui.prefs.instructorView, openTrust: () => setShowAbout('trust') }), [ui.prefs.instructorView]);
  const [scenarioOpen, setScenarioOpen] = useState(false);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [raceOpen, setRaceOpen] = useState(false);
  // The experience hub: by itself on the first visit only; the activity button brings it back.
  const [hubFirst, setHubFirst] = useState(shouldWelcome);
  const [hubOpen, setHubOpen] = useState(hubFirst);
  // A first visit with no level chosen yet starts at Learn ("Not yet" in the welcome's question), so that
  // "Sail now" starts lesson 1; answering the question changes it.
  useEffect(() => {
    if (hubFirst && !hasStoredLevel()) ctl.setLevel('learn');
  }, []);
  // Small screens: the toolbar folds behind a Menu button (styles.css).
  const [toolsOpen, setToolsOpen] = useState(false);
  // The sailing controls can be put away (keyboard sailors), remembered in this browser.
  const [controlsHidden, setControlsHiddenState] = useState(() => readFlag(CONTROLS_KEY));
  const setControlsHidden = (v: boolean) => {
    setControlsHiddenState(v);
    writeFlag(CONTROLS_KEY, v);
  };
  // One side panel at a time: opening one of Race, Scenarios and replays (the library) and Conditions closes the others.
  const openScenario = (open: boolean) => {
    setScenarioOpen(open);
    if (open) {
      setLibraryOpen(false);
      setRaceOpen(false);
    }
  };
  const openLibrary = (open: boolean) => {
    setLibraryOpen(open);
    if (open) {
      setScenarioOpen(false);
      setRaceOpen(false);
    }
  };
  const openRace = (open: boolean) => {
    setRaceOpen(open);
    if (open) {
      setScenarioOpen(false);
      setLibraryOpen(false);
    }
  };
  // The main menu (owner, 14 Nov 2026: "a main menu option that allows the player to return to the top menu
  // quickly"; 16 Nov: "please remove the home button"): the hub, from the activity button (first on the toolbar) or the
  // Home key. The sail waits while it is open and goes
  // on as it was when it closes (a new activity starts itself).
  const hubPaused = useRef(false);
  const openHub = () => {
    setToolsOpen(false);
    hubPaused.current = !ctl.getState().paused;
    if (hubPaused.current) ctl.togglePause();
    setHubOpen(true);
  };
  const closeHub = (then?: () => void) => {
    markWelcomed();
    setHubOpen(false);
    setHubFirst(false);
    then?.();
    if (hubPaused.current && ctl.getState().paused) ctl.togglePause();
    hubPaused.current = false;
  };
  const homeKey = useRef({ open: hubOpen, openHub });
  homeKey.current = { open: hubOpen, openHub };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== 'Home' || e.ctrlKey || e.metaKey || e.altKey) return;
      // Home belongs to a text field, a list or a slider when one has the focus, and to an open menu or dialog.
      const t = e.target as HTMLElement | null;
      if (t?.tagName && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable || t.closest('[role="menu"], [role="dialog"]'))) return;
      e.preventDefault();
      if (!homeKey.current.open) homeKey.current.openHub();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  const activity = activityOf(ui);
  const startTutorial = () => ctl.leaveTo('Starting a lesson', () => ctl.startTutorial());

  // Escape closes the panels this component owns (the controller closes help, polar and layers).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setScenarioOpen(false);
      setLibraryOpen(false);
      setRaceOpen(false);
      setToolsOpen(false);
      ctl.toggleEditor(false);
      ctl.toggleDashboard(false);
      ctl.toggleResults(false);
      if (ctl.getState().confirmReset) ctl.answerReset(false);
      if (ctl.getState().confirmLeave) ctl.answerLeave(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [ctl]);

  useEffect(() => {
    const nav = toolbar.current;
    if (!nav) return;
    const instruments = document.querySelector<HTMLElement>('.hud-left');
    const dockNow = () => document.querySelector<HTMLElement>('.controls, .controls-show');
    const dock = dockNow();
    const root = nav.parentElement;
    const place = () => {
      // The toolbar keeps clear of the left column, however wide the column's panels make it (UX-5).
      if (instruments && root) root.style.setProperty('--hud-w', `${Math.round(instruments.getBoundingClientRect().width)}px`);
      // One row, sized to its content: the fullest form that fits beside the left column (labels shorten, then
      // the less used buttons move into More, then everything goes behind the Menu button as on a phone).
      if (window.innerWidth > 700 && instruments) {
        const avail = window.innerWidth - instruments.getBoundingClientRect().right - 12 - 12;
        let d: typeof density = 'menu';
        for (const k of ['full', 'compact', 'minimal'] as const) {
          nav.dataset.density = k;
          if (nav.offsetWidth <= avail) {
            d = k;
            break;
          }
        }
        nav.dataset.density = d;
        setDensity(d);
      } else {
        nav.dataset.density = 'menu';
        setDensity('menu');
      }
      const r = nav.getBoundingClientRect();
      // On tablets the toolbar sits at the bottom (styles.css): keep the default position then.
      let top = r.top < window.innerHeight / 2 ? r.bottom + 8 : undefined;
      setBarTop(top === undefined ? undefined : Math.round(top));
      // On phones the instruments span the top: open panels (the tutorial too) below them, not over them.
      if (window.innerWidth <= 700 && instruments) top = Math.max(top ?? 0, instruments.getBoundingClientRect().bottom + 8);
      setSideTop(top === undefined ? undefined : Math.round(top));
      // The part of the screen the interface leaves clear above the boat and below it (review #3: the masthead, where
      // the wind indicator flies, is kept below whatever lies across the middle of the top of the screen).
      {
        const W = window.innerWidth;
        const H = window.innerHeight;
        const across = (b: DOMRect) => b.width > 0 && b.height > 0 && b.right > W * 0.35 && b.left < W * 0.65;
        let safeTop = 0;
        for (const el of [nav, instruments, document.querySelector('.masthead-inset')]) {
          const b = el?.getBoundingClientRect();
          if (b && across(b) && b.top < H / 2) safeTop = Math.max(safeTop, b.bottom);
        }
        const d = dockNow()?.getBoundingClientRect();
        ctl.setViewSafeArea(Math.round(safeTop), d && across(d) && d.top > H / 2 ? Math.round(d.top) : H);
      }
      if (instruments) {
        const h = instruments.getBoundingClientRect();
        const d = dockNow()?.getBoundingClientRect();
        // Above the dock where the two share columns of the screen; otherwise down to the bottom edge. Written
        // straight to the column (no re-render); styles.css also caps it above the console, whose height is fixed
        // at each width, so a measurement taken before a resize has settled cannot let the two overlap.
        const bottom = d && d.height > 0 && d.left < h.right && d.right > h.left ? d.top - 8 : window.innerHeight - 8;
        instruments.style.setProperty('--hud-js', `${Math.max(96, Math.floor(bottom - h.top))}px`);
      }
    };
    place();
    const ro = new ResizeObserver(place);
    ro.observe(nav);
    if (instruments) ro.observe(instruments);
    if (dock) ro.observe(dock);
    // The window's resize event can come before the new layout; the root's size comes after it.
    if (root) ro.observe(root);
    window.addEventListener('resize', place);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', place);
    };
  }, [controlsHidden, !!ui.replay]);

  useEffect(() => {
    const el = host.current!;
    ctl.attach(el);
    const ro = new ResizeObserver(() => ctl.resize(el.clientWidth, el.clientHeight));
    ro.observe(el);
    return () => {
      ro.disconnect();
      ctl.detach();
    };
  }, [ctl]);

  // The drone and helm views have a strip of hints at the top right: the notices and side panels start below it
  // (CI, 21 Nov 2026: the "running slow" notice lay over "Back to boat").
  const sideBase = sideTop ?? SIDE_TOP_DEFAULT;
  const sideAt = sideBase + (ui.camera === 'drone' || ui.camera === 'helm' ? CAMERA_BAR_ROOM : 0);
  const sideStyle = sideAt === SIDE_TOP_DEFAULT ? undefined : { top: sideAt, maxHeight: `calc(100% - ${sideAt + 230}px)` };

  // Notices (paused, running slow, resolution lowered, preparing): at the top right under the toolbar, above any open
  // side panel, and above the console on a phone; never at the top centre, where the masthead and its wind indicator
  // are (review #3, 20 Nov 2026).
  const save = storageNotice(ui.saveStatus);
  const saveKey = `${ui.saveStatus.state}:${ui.saveStatus.what ?? ''}`;
  const notices = (
    <>
      {save && saveNoteDone !== saveKey && (
        // Design handover item 1: a failed save says so, and what to do, instead of failing silently.
        <div className="banner save-note" role="alert" data-testid="save-status">
          <strong>{save.title}</strong> <span className="fine">{save.detail}</span>
          <button className="pill-close" onClick={() => setSaveNoteDone(saveKey)} aria-label="Dismiss this notice" title="Dismiss" data-testid="save-status-dismiss">
            <span aria-hidden="true">×</span>
          </button>
        </div>
      )}
      {ui.paused && (
        <div className="banner paused-pill" role="status">
          {ui.replay?.finished ? 'End of the replay: “Take over” to sail on' : 'Paused (P to resume)'}
        </div>
      )}
      {ui.runningSlow && (
        <div className="banner paused-pill slow-pill" role="status" data-testid="running-slow">
          Running slow: {Math.round(ui.runningSlow.ratio * 100)}% of real time
          {ui.runningSlow.lowered ? ` · graphics lowered to ${presetLabel(ui.runningSlow.lowered)}` : ''}
        </div>
      )}
      {!ui.runningSlow && (ui.warming || (!ui.paused && ((lowered && !qualityNoteDone) || ui.deviceCheck))) && (
        <div className="banner paused-pill slow-pill" role="status" data-testid="quality-pill">
          {ui.warming ? (
            'Preparing the 3D view…'
          ) : ui.deviceCheck ? (
            <>
              Checking this device: {Math.round(ui.deviceCheck.progress * 100)}%{' '}
              <button className="link" onClick={() => ctl.cancelDeviceCheck()}>Stop</button>
            </>
          ) : (
            <>
              Resolution lowered to {Math.round((ui.dynamicScale ?? 1) * 100)}% to keep it smooth{' '}
              <button className="link" onClick={() => ctl.setAutoLowerGraphics(false)} data-testid="keep-quality">Keep full quality</button>
              <button className="pill-close" onClick={() => setQualityNoteDone(true)} aria-label="Dismiss this notice" title="Dismiss" data-testid="quality-dismiss">
                <span aria-hidden="true">×</span>
              </button>
            </>
          )}
        </div>
      )}
    </>
  );

  return (
    <TrustContext.Provider value={trust}>
    <div className={`app${ui.showMinimap ? ' has-minimap' : ''}${!ui.replay && !controlsHidden ? ' console-on' : ''}`}>
      <div ref={host} className="viewport" data-testid="viewport" />
      {ui.webglError && <div className="banner error" role="alert">{ui.webglError}</div>}
      <DamageBanner ctl={ctl} ui={ui} />
      {ui.graphicsLost && (
        <div className="banner error" role="alert" data-testid="graphics-lost">
          The browser reset the graphics. Restoring the picture… The simulation is paused and carries on when the picture is back.{' '}
          <button onClick={() => window.location.reload()}>Reload the page</button>
        </div>
      )}
      {/* What the helmsman reads, together on the left: the instruments, and the race when there is one. */}
      <div className="hud-left">
        <Instruments s={ui.snapshot} level={ui.level} light={ui.light} onRealLight={() => ctl.showRealLight()} />
        <DamageCard ctl={ctl} ui={ui} />
        {/* On a phone the race is one line (the panel covered the water); tap it for the panel and the coach. */}
        {ui.race && narrow && <RaceStrip race={ui.race} ctl={ctl} open={raceOpenNarrow} onToggle={() => setRaceOpenNarrow(!raceOpenNarrow)} />}
        {ui.race && (!narrow || raceOpenNarrow) && <RacePanel race={ui.race} ctl={ctl} caption={ui.soundCaption} />}
        {ui.race && (!narrow || raceOpenNarrow) && <CoachCard ctl={ctl} ui={ui} />}
      </div>
      {/* The masthead's picture by the compass (review #2): right of the instruments under the toolbar; on a phone,
          under the Menu button. */}
      <MastheadInset ctl={ctl} ui={ui} top={narrow || barTop === undefined ? undefined : barTop} />
      {ui.race && !narrow && <StartCountdown race={ui.race} top={(barTop ?? 72) + (ui.camera === 'drone' || ui.camera === 'helm' ? 104 : 64)} />}
      {/* On a phone the strip carries the arrow to the next mark; a second one at the edge would only cover water. */}
      {ui.race && !narrow && <MarkPointer ctl={ctl} />}
      <nav ref={toolbar} className={`panel toolbar ${toolsOpen ? 'open' : ''}`} aria-label="Simulation" data-density={density}>
        <button className="tb-toggle" aria-expanded={toolsOpen} onClick={() => setToolsOpen(!toolsOpen)} title={`The activity (now ${activity.label}) and the other ways to sail, settings and tools`}>
          {toolsOpen ? 'Close menu' : 'Menu'}
        </button>
        <div className="tb-items">
          {/* What you are doing, and the way back to the main menu (the other experiences). */}
          <div className="tb-group">
            <button
              className="activity-chip"
              data-kind={activity.kind}
              onClick={openHub}
              aria-haspopup="dialog"
              aria-label={`Activity: ${activity.label}${activity.detail ? `, ${activity.detail}` : ''}. Choose another`}
              title={`${activity.label}${activity.detail ? ` · ${activity.detail}` : ''}: learn to sail, sail freely, race against AI or choose a scenario`}
              data-testid="activity"
            >
              <ActivityIcon kind={activity.kind} />
              <span className="chip-label">{activity.label}</span>
              {activity.detail && <span className="chip-detail">{activity.detail}</span>}
              <span className="chip-caret" aria-hidden="true">▾</span>
            </button>
          </div>
          {/* Playback: the commonest actions, first. */}
          <div className="tb-group">
            <button className="tb-primary" onClick={() => ctl.togglePause()} data-testid="pause" title="Pause or resume (P)">
              <span className="icon" aria-hidden="true">{ui.paused ? '▶' : '❚❚'}</span>
              {ui.paused ? 'Resume' : 'Pause'}
            </button>
            <button onClick={() => ctl.requestReset()} title="Reset to the scenario start (R)" aria-label="Reset">
              <span className="icon" aria-hidden="true">↺</span>
              <span className="tb-label">Reset</span>
            </button>
            <label className="select">
              <span className="sr-only">Camera</span>
              <select
                value={ui.camera}
                onChange={(e) => {
                  ctl.setCamera(e.target.value as CameraMode);
                  // Back to the water: the keys sail the boat again at once (the list kept them otherwise).
                  e.currentTarget.blur();
                }}
                title="Camera (C cycles)"
              >
                <option value="chase">Chase view</option>
                <option value="scenic">Scenic (wide, slow orbit)</option>
                <option value="helm">Helm (first person)</option>
                <option value="orbit">Orbit the boat</option>
                <option value="drone">Drone (fly and pan)</option>
                <option value="top">Top-down</option>
                <option value="line" disabled={!ui.race}>Start line (from the committee boat){ui.race ? '' : ': with a course'}</option>
              </select>
            </label>
          </div>
          {/* Setting up a sail: ready-made scenarios, or your own. */}
          <div className="tb-group">
            <button aria-pressed={raceOpen} onClick={() => openRace(!raceOpen)} title="Race: today\u2019s challenge, or choose the course, the fleet, the start and the conditions">Race</button>
            <button className="tb-secondary" aria-pressed={libraryOpen} onClick={() => openLibrary(!libraryOpen)} title="Scenarios and replays: ready-made scenarios, your saved ones, and replays (was Library)" data-tutorial="library" aria-label="Scenarios and replays">
              {/* Where the toolbar is short of room (compact densities) it reads "Scenarios"; its name stays the same. */}
              Scenarios<span className="tb-label"> and replays</span>
            </button>
            <button className="tb-secondary" aria-pressed={scenarioOpen} onClick={() => openScenario(!scenarioOpen)} title="Conditions: the boat, wind, tide, place, course and fleet (was Options)">Conditions</button>
          </div>
          {/* Everything else, one click further away. */}
          <div className="tb-group">
            <Menu
              label="Settings"
              title="Settings: lessons, course editor, what is shown, sound, all settings, and physics tools"
              items={[
                // The Learn map unless switched off in Settings → Advanced (§3.1): then Lessons heads the group, as before.
                ...(featureOn('learnMap') ? [{ section: 'Learn and plan', label: 'Learn map', checked: showLearnMap, onSelect: () => setShowLearnMap(!showLearnMap) }] : []),
                { ...(featureOn('learnMap') ? {} : { section: 'Learn and plan' }), label: 'Lessons', checked: !!ui.tutorial, onSelect: () => (ui.tutorial ? ctl.endTutorial() : startTutorial()) },
                ...ui.exercises.map((e) => ({
                  label: `Exercise: ${e.title}`,
                  checked: ui.exercise?.info.id === e.id,
                  onSelect: () => (ui.exercise?.info.id === e.id ? ctl.endExercise() : ctl.leaveTo(`Starting the exercise ${e.title}`, () => ctl.startExercise(e.id))),
                })),
                { label: 'Teaching overlay', checked: ui.teaching, onSelect: () => ctl.toggleTeaching() },
                { label: 'Course editor', checked: ui.showEditor, onSelect: () => ctl.toggleEditor() },
                { label: 'Your sail (debrief)', checked: ui.showDebrief, onSelect: () => ctl.toggleDebrief() },
                ...(ui.race ? [{ label: `Protest room${ui.protest.count ? ` (${ui.protest.count})` : ''}`, checked: ui.protest.open, onSelect: () => ctl.toggleProtestRoom() }] : []),
                { label: 'Race coach', checked: ui.coach?.on ?? ctl.coachEnabled, onSelect: () => ctl.toggleCoach() },
                { label: 'Race aids (laylines, lifted or headed)', checked: ui.raceAids, onSelect: () => ctl.setRaceAids(!ui.raceAids) },
                { section: 'Show', label: 'Place labels', keys: 'L', checked: ui.showLabels, onSelect: () => ctl.toggleLabels() },
                { label: 'Daylight view when dark', checked: ui.prefs.daylightView, onSelect: () => ctl.setPrefs({ daylightView: !ui.prefs.daylightView }) },
                { label: 'Minimap', keys: 'N', checked: ui.showMinimap, onSelect: () => ctl.toggleMinimap() },
                { label: 'Masthead picture', checked: ui.prefs.mastheadInset, onSelect: () => ctl.setPrefs({ mastheadInset: !ui.prefs.mastheadInset }) },
                { label: 'Sailing controls', checked: !controlsHidden, onSelect: () => setControlsHidden(!controlsHidden) },
                { label: 'Layers and sources', checked: ui.showLayers, onSelect: () => ctl.toggleLayers() },
                { section: 'Settings', label: 'All settings…', checked: ui.showSettings, onSelect: () => ctl.toggleSettings() },
                { label: 'Instructor view (where each figure comes from)', checked: ui.prefs.instructorView, onSelect: () => ctl.setPrefs({ instructorView: !ui.prefs.instructorView }) },
                { label: 'About this simulator', checked: !!showAbout, onSelect: () => setShowAbout(showAbout ? false : 'top') },
                { label: ui.audio.muted ? 'Sound off' : 'Sound on', keys: 'U', checked: !ui.audio.muted, onSelect: () => ctl.toggleMute() },
                // The engineering tools (calibration and checking the physics): Expert level, or Settings → Help and accessibility.
                ...(ui.prefs.devTools || ui.level === 'expert'
                  ? [
                      { section: 'Physics tools', label: 'Validation dashboard', keys: 'V', checked: ui.showDashboard, onSelect: () => ctl.toggleDashboard() },
                      { label: 'Polar sweep', checked: ui.showPolar, onSelect: () => ctl.togglePolar() },
                      { label: 'Physics panel', keys: 'G', checked: ui.showDebug, onSelect: () => ctl.toggleDebug() },
                      { label: 'Force arrows', keys: 'F', checked: ui.showForces, onSelect: () => ctl.toggleForces() },
                    ]
                  : []),
              ]}
            />
            <button className="tb-help" onClick={() => ctl.toggleHelp()} title="Help and keys (H)" data-tutorial="help" aria-label="Help">
              <span aria-hidden="true">?</span>
            </button>
          </div>
        </div>
      </nav>
      <div className="side" style={sideStyle}>
        <div className="notice-stack" data-testid="notice-stack">{notices}</div>
        {ui.tutorial && <TutorialPanel ctl={ctl} ui={ui} onRace={() => openRace(true)} />}
        {ui.exercise && <ExercisePanel ctl={ctl} ui={ui} />}
        <Suspense fallback={null}>{scenarioOpen && <ScenarioPanel ctl={ctl} ui={ui} onClose={() => openScenario(false)} onRace={() => openRace(true)} />}</Suspense>
        <Suspense fallback={null}>{libraryOpen && <LibraryPanel ctl={ctl} ui={ui} onClose={() => openLibrary(false)} />}</Suspense>
        <Suspense fallback={null}>{raceOpen && <QuickRacePanel ctl={ctl} ui={ui} onClose={() => openRace(false)} />}</Suspense>
        <Suspense fallback={null}>{ui.showPolar && <PolarPanel onClose={() => ctl.togglePolar(false)} />}</Suspense>
        <Suspense fallback={null}>{ui.showDebug && <DebugPanel ui={ui} />}</Suspense>
      </div>
      <Suspense fallback={null}>{ui.showDashboard && <Dashboard ctl={ctl} ui={ui} onClose={() => ctl.toggleDashboard(false)} />}</Suspense>
      {ui.replay && ui.ghostLoading === undefined && ui.catchingUp === undefined ? (
        <ReplayBar ctl={ctl} ui={ui} />
      ) : controlsHidden ? (
        <button className="panel controls-show" onClick={() => setControlsHidden(false)} title="Show the trim, helm and crew controls">
          Show sailing controls
        </button>
      ) : (
        <Controls ctl={ctl} ui={ui} onHide={() => setControlsHidden(true)} />
      )}
      {ui.camera === 'drone' && (
        <div className="camera-bar panel" role="group" aria-label="Drone view" style={barTop === undefined ? undefined : { top: barTop }}>
          <span className="fine">Drag to turn · right-drag or two fingers to pan · wheel to climb</span>
          <button onClick={() => ctl.centreDrone()} title="Fly back to the boat (B)">Back to boat <kbd className="key-hint" aria-hidden="true">B</kbd></button>
          <label className="toggle" title="Carry the view along with the boat">
            <input type="checkbox" checked={ui.droneFollow} onChange={(e) => ctl.setDroneFollow(e.target.checked)} />
            Follow
          </label>
        </div>
      )}
      {ui.camera === 'helm' && (
        <div className="camera-bar panel" role="note" aria-label="Helm view" style={barTop === undefined ? undefined : { top: barTop }}>
          <span className="fine">Drag to look around · double-click to look ahead · wheel to zoom</span>
        </div>
      )}
      {/* One message at a time, most important first (the owner's review: no cards on top of one another). */}
      {ui.ghostLoading !== undefined || ui.shareError ? (
        <GhostStatus ctl={ctl} ui={ui} />
      ) : ui.resume || ui.catchingUp !== undefined ? (
        <ResumeCard ctl={ctl} ui={ui} />
      ) : ui.dart.ask ? (
        <RiverCard ctl={ctl} ui={ui} />
      ) : ui.gpuCard ? (
        <GpuCard ctl={ctl} ui={ui} />
      ) : ui.light.offer || ui.light.notice ? (
        <DarkCard ctl={ctl} ui={ui} />
      ) : coachTipShowing(ui) ? (
        <CoachTip ui={ui} />
      ) : (
        !ui.tutorial && <HintCard ctl={ctl} ui={ui} />
      )}
      <GhostChip ctl={ctl} ui={ui} />
      {ui.contact && (
        <div className="banner error contact-banner" role="alert" data-testid="contact">
          {ui.contact}
          {ui.race && ui.protest.count > 0 && (
            <button className="link" onClick={() => ctl.toggleProtestRoom(true)} data-testid="contact-review">
              Review it in the protest room
            </button>
          )}
        </div>
      )}
      {ui.showMinimap && <Minimap ctl={ctl} ui={ui} />}
      {(ui.dart.issues.length > 0 || ui.dart.status === 'unavailable') && (
        <div className="banner warn-banner" role="alert" data-testid="dart-warning">
          {ui.dart.status === 'unavailable' ? 'River Dart data could not be loaded: sailing on open water.' : `Some River Dart data failed to load (${ui.dart.issues.map((i) => i.asset).join(', ')}).`}{' '}
          <button onClick={() => ctl.toggleLayers(true)}>Details</button>
        </div>
      )}
      <Suspense fallback={null}>{ui.showLayers && <LayersPanel ctl={ctl} ui={ui} onClose={() => ctl.toggleLayers(false)} />}</Suspense>
      <Suspense fallback={null}>{ui.showSettings && <SettingsPanel ctl={ctl} ui={ui} onClose={() => ctl.toggleSettings(false)} />}</Suspense>
      <Suspense fallback={null}>{ui.race?.results && ui.showResults && <ResultsPanel rows={ui.race.results} final={ui.race.raceOver} race={ui.race} onClose={() => ctl.toggleResults(false)} onDebrief={() => ctl.toggleDebrief(true)} onProtest={ui.protest.count ? () => ctl.toggleProtestRoom(true) : undefined} onShare={ui.social.finish ? undefined : () => copyShareLink(ctl)} next={featureOn('raceRetry') && !ui.replay ? { observation: raceObservation(ui), onAgain: () => void ctl.raceAgain(), onOther: () => { ctl.toggleResults(false); openHub(); }, onFree: () => { ctl.toggleResults(false); ctl.freeSail(); } } : undefined} />}</Suspense>
      {ui.race?.results && ui.showResults && <SocialResult ctl={ctl} ui={ui} />}
      <ChallengeCard ctl={ctl} ui={ui} />
      <Suspense fallback={null}>{ui.showDebrief && <DebriefPanel ctl={ctl} ui={ui} onClose={() => ctl.toggleDebrief(false)} />}</Suspense>
      <Suspense fallback={null}>{ui.protest.open && <ProtestRoom ctl={ctl} ui={ui} onClose={() => ctl.toggleProtestRoom(false)} />}</Suspense>
      <Suspense fallback={null}>{ui.showEditor && <CourseEditor ctl={ctl} ui={ui} onClose={() => ctl.toggleEditor(false)} />}</Suspense>
      <Suspense fallback={null}>
        {ui.showHelp && (
          <Help
            onClose={() => ctl.toggleHelp(false)}
            build={ui.build}
            onTutorial={() => {
              ctl.toggleHelp(false);
              startTutorial();
            }}
          />
        )}
      </Suspense>
      {ui.confirmReset && (
        <Confirm id="reset" title="Restart the race?" keep="Keep racing" go="Restart" onAnswer={(yes) => ctl.answerReset(yes)} testId="confirm-reset">
          The race has started. Resetting goes back to the beginning of the sequence and your progress is lost.
        </Confirm>
      )}
      {hubOpen && (
        <ExperienceHub
          first={hubFirst}
          activity={activity}
          onClose={() => closeHub()}
          onLearn={() => closeHub(startTutorial)}
          onFree={() => closeHub(() => ctl.leaveTo('Free sailing', () => ctl.freeSail()))}
          onRace={() => closeHub(() => openRace(true))}
          onScenarios={() => closeHub(() => openLibrary(true))}
          steering={ui.steering}
          level={ui.level}
          onAnswer={(l, m) => {
            ctl.setLevel(l);
            ctl.setSteering(m);
          }}
          onSailNow={() => closeHub(() => (ui.level === 'learn' ? ctl.leaveTo('Starting lesson 1', () => ctl.startLesson('steer')) : ctl.leaveTo('Free sailing', () => ctl.freeSail())))}
          lessonsDone={ui.lessons.filter((l) => l.done && l.group === 'basics').length}
          onLearnMap={featureOn('learnMap') ? () => closeHub(() => setShowLearnMap(true)) : undefined}
        />
      )}
      {showAbout && <AboutDialog at={showAbout} onClose={() => setShowAbout(false)} />}
      {showLearnMap && featureOn('learnMap') && <LearnMapDialog ctl={ctl} ui={ui} onClose={() => setShowLearnMap(false)} onOpenRace={() => openRace(true)} />}
      {ui.confirmLeave && (
        <Confirm id="leave" title="Leave the race?" keep="Keep racing" go="Leave the race" onAnswer={(yes) => ctl.answerLeave(yes)} testId="confirm-leave">
          The race is under way. {ui.confirmLeave} ends it, and the race is lost.
        </Confirm>
      )}
    </div>
    </TrustContext.Provider>
  );
}

/** This run as a link on the clipboard (src/app/shareLink.ts), and what happened, in words. */
async function copyShareLink(ctl: SimController): Promise<string | undefined> {
  const r = await ctl.shareLink(ctl.getState().race?.courseName ? `a race on ${ctl.getState().race!.courseName}` : 'a friend’s run');
  if (!r.url) return r.reason;
  try {
    await navigator.clipboard.writeText(r.url);
  } catch {
    return `Copy this link: ${r.url}`;
  }
  return `Link copied: whoever opens it races you as a ghost.${r.long ? ' It is long: if a messaging app cuts it short, save the replay file (Scenarios and replays) and send that.' : ''}`;
}

/**
 * The one observation offered after a race (design handover item 10): the coach's first thing to work on, else its
 * first thing done well, from the debrief (whose messages name what they were measured from: item 5).
 */
function raceObservation(ui: UiState): string | undefined {
  const d = ui.coach?.debrief;
  if (!d) return undefined;
  const item = d.items.find((i) => i.verdict === 'work') ?? d.items.find((i) => i.verdict === 'good');
  return item ? `${item.area}: ${item.text}` : undefined;
}
