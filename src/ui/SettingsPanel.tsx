import { LEVELS } from '../app/level';
import { SPINNAKER_COLOURS, type SpinnakerColourId } from '../app/spinnakerColours';
import { INDICATOR_LABEL, TAB_DEG_RANGE, clampTabDeg } from '../app/windIndicator';
import { HELM_FOV_RANGE, clampHelmFov } from '../app/prefs';
import { useRef, useState } from 'react';
import type { SimController, UiState } from '../app/controller';
import { ReportProblem } from './ReportProblem';
import { useModal } from './useModal';
import { PRESETS, matchPreset, presetSettings, type GraphicsPreset, type GraphicsSettings } from '../render/graphics';
import { LIGHTING_PRESETS } from '../app/lighting';
import type { AudioSettings } from '../render/audio';
import { DEVICE_CHECK_SECONDS, reportText } from '../app/deviceCheck';
import { FEATURE_FLAGS, FLAG_ORDER, flagSetting } from '../app/flags';
import { exportProgress, restoreProgress } from '../app/progressBackup';

const PRESET_INFO: Record<GraphicsPreset, { label: string; note: string }> = {
  performance: { label: 'Low', note: 'For school laptops, tablets and older computers: every sailing cue (gusts on the water, sails, telltales, wake) at a lower resolution, with simpler water, shadows and scenery.' },
  medium: { label: 'Medium', note: 'For integrated graphics: the detailed water and scenery, and every vessel’s wake lingering on the water and drifting with the tide, without reflections of the shore.' },
  balanced: { label: 'High', note: 'The sky and, in calm water, the shore and boats reflected; lingering wakes, foam and spray, haze, shadows over the town and woods.' },
  ultra: { label: 'Ultra', note: 'As High, with sharper reflections, wakes and shadows, soft shadows where surfaces meet, drawn at full sharpness on high-density screens.' },
  cinematic: { label: 'Cinematic', note: 'For a capable graphics card, replays and pictures: everything at full resolution, reflections included, with bloom round the brightest light.' },
};

/**
 * Settings, in groups (display, controls, help and accessibility, sound, troubleshooting). Display: three presets and the options they set, the lighting presets (a time of day and sky for
 * the scenario's date), and the sound's levels. Everything is visual or audible only: the physics never changes.
 */
export function SettingsPanel({ ctl, ui, onClose }: { ctl: SimController; ui: UiState; onClose: () => void }) {
  const g = ui.graphics;
  const a = ui.audio;
  const setG = (change: Partial<GraphicsSettings>) => {
    if (!g) return;
    const next = { ...g, ...change };
    ctl.setGraphics({ ...next, preset: matchPreset(next) });
  };
  const setA = (change: Partial<AudioSettings>) => ctl.setAudio({ ...a, ...change });
  const needsReload = !!g && ((!!ui.sceneryBuilt && g.scenery !== ui.sceneryBuilt) || (!!ui.shadowsBuilt && g.shadows !== ui.shadowsBuilt));
  const pct = (x: number) => `${Math.round(x * 100)}%`;
  const ref = useRef<HTMLDivElement>(null);
  useModal(ref, onClose);
  const [copied, setCopied] = useState(false);
  return (
    <div ref={ref} className="overlay" role="dialog" aria-modal="true" aria-label="Settings" onClick={onClose}>
      <section className="panel settings" onClick={(e) => e.stopPropagation()} data-testid="settings-panel">
        <div className="dash-head">
          <h3>Settings</h3>
          <button onClick={onClose}>Close</button>
        </div>
        <h4 className="settings-group">Display</h4>
        {!g ? (
          <p className="error">The 3D view is not running.</p>
        ) : (
          <>
            <h5>Graphics quality</h5>
            <div className="seg" role="radiogroup" aria-label="Graphics preset">
              {(Object.keys(PRESETS) as GraphicsPreset[]).map((p) => (
                <button key={p} role="radio" aria-checked={g.preset === p} className={g.preset === p ? 'on' : ''} title={PRESET_INFO[p].note} onClick={() => ctl.setGraphics(presetSettings(p, g.cameraMotion))}>
                  {PRESET_INFO[p].label}
                </button>
              ))}
              {g.preset === 'custom' && <span className="fine">Custom</span>}
            </div>
            <p className="fine">{g.preset !== 'custom' ? PRESET_INFO[g.preset].note : 'Your own mix of the options below.'} Measured now: {ui.fps.toFixed(ui.fps < 10 ? 1 : 0)} frames a second.</p>
            <label className="check">
              <input type="checkbox" checked={ui.autoLowerGraphics} onChange={(e) => ctl.setAutoLowerGraphics(e.target.checked)} />
              Automatic quality: lower the resolution, then the graphics, when frames come too slowly or the simulation cannot keep up (until you choose graphics yourself)
              {ui.dynamicScale !== undefined && <span className="fine-inline" data-testid="resolution-now"> · resolution at {Math.round(ui.dynamicScale * 100)}% now</span>}
            </label>
            <DeviceCheck ctl={ctl} ui={ui} />
            <div className="settings-grid">
              <label>
                Resolution <span className="fine">{pct(g.resolutionScale)}</span>
                <input type="range" min={0.5} max={1} step={0.05} value={g.resolutionScale} onChange={(e) => setG({ resolutionScale: Number(e.target.value) })} />
              </label>
              <label>
                Sharpness on high-density screens
                <select value={String(g.maxPixelRatio)} onChange={(e) => setG({ maxPixelRatio: Number(e.target.value) })}>
                  <option value="1">Standard (1×)</option>
                  <option value="1.5">High (1.5×)</option>
                  <option value="2">Full (2×)</option>
                </select>
              </label>
              <label>
                Water
                <select value={g.water} onChange={(e) => setG({ water: e.target.value as 'low' | 'high' })}>
                  <option value="high">Detailed: reflects the sky, fine ripples</option>
                  <option value="low">Simple</option>
                </select>
              </label>
              <label>
                Reflections in calm water
                <select value={g.water === 'high' ? g.reflections : 'off'} disabled={g.water !== 'high'} onChange={(e) => setG({ reflections: e.target.value as 'off' | 'low' | 'high' | 'full' })}>
                  <option value="full">Full: the shore and boats mirrored at full resolution (costs most)</option>
                  <option value="high">Sharp: the shore and boats mirrored (costs more)</option>
                  <option value="low">Soft</option>
                  <option value="off">Off: the sky only</option>
                </select>
              </label>
              <label>
                Scenery and shadows
                <select value={g.scenery} onChange={(e) => setG({ scenery: e.target.value as 'low' | 'high' })}>
                  <option value="high">Detailed: shadows over the town and woods</option>
                  <option value="low">Light: shadow of the boat only</option>
                </select>
              </label>
              <label>
                Shadow detail
                <select value={g.shadows} onChange={(e) => setG({ shadows: e.target.value as 'standard' | 'fine' })}>
                  <option value="standard">Standard</option>
                  <option value="fine">Fine (sharper, costs more)</option>
                </select>
              </label>
              <label className="check">
                <input type="checkbox" checked={g.ambientOcclusion} onChange={(e) => setG({ ambientOcclusion: e.target.checked })} data-testid="gfx-ao" /> Soft shadows where
                surfaces meet (ambient occlusion: eaves, corners, the cockpit; costs more)
              </label>
              <label>
                Wakes on the water
                <select value={g.wakeMap} onChange={(e) => setG({ wakeMap: e.target.value as 'off' | 'standard' | 'fine' })} data-testid="gfx-wakemap">
                  <option value="fine">Lingering, fine: every vessel’s wake drifts with the tide and crosses the others (costs more)</option>
                  <option value="standard">Lingering</option>
                  <option value="off">Simple: each boat’s trail only</option>
                </select>
              </label>
              <label className="check">
                <input type="checkbox" checked={g.hullFoam} onChange={(e) => setG({ hullFoam: e.target.checked })} /> Foam round the hull and the bow wave
              </label>
              <label className="check">
                <input type="checkbox" checked={g.bloom} onChange={(e) => setG({ bloom: e.target.checked })} data-testid="gfx-bloom" /> Bloom: the brightest light glows (the sun on the water, lamps at night; costs more)
              </label>
              <label className="check">
                <input type="checkbox" checked={g.clouds === 'volumetric'} onChange={(e) => setG({ clouds: e.target.checked ? 'volumetric' : 'layer' })} data-testid="gfx-clouds" /> Volumetric clouds: clouds with depth, lit through by the sun (costs more)
              </label>
              <label className="check">
                <input type="checkbox" checked={g.spray} onChange={(e) => setG({ spray: e.target.checked })} /> Spray from the bow
              </label>
              <label className="check">
                <input type="checkbox" checked={g.atmosphere} onChange={(e) => setG({ atmosphere: e.target.checked })} /> Haze matched to the sky (warm towards a low sun)
              </label>
              <label>
                Camera motion <span className="fine">{g.cameraMotion < 0.05 ? 'steady horizon' : pct(g.cameraMotion)}</span>
                <input type="range" min={0} max={1} step={0.05} value={g.cameraMotion} onChange={(e) => setG({ cameraMotion: Number(e.target.value) })} />
              </label>
            </div>
            {needsReload && (
              <p className="notice-inline">
                The scenery and shadow settings take effect when the page is reloaded. <button onClick={() => location.reload()}>Reload now</button>
              </p>
            )}
            <h5>Light</h5>
            <label className="check">
              <input type="checkbox" checked={ui.prefs.daylightView} onChange={(e) => ctl.setPrefs({ daylightView: e.target.checked })} data-testid="pref-daylight" />
              Daylight view when it is dark: the picture lit as at midday whenever the sun is low or down; the time, tide, wind and traffic stay real
              {ui.light.daylightView ? <span className="fine-inline"> · on now</span> : ui.light.dark ? <span className="fine-inline"> · it is dark now</span> : null}
            </label>
            <p className="fine">Or change the time itself: these restart the scenario at that time of day on the same date (the tide follows); the wind is kept. Real time: now, in today's live weather where the site has it.</p>
            <div className="seg">
              {LIGHTING_PRESETS.map((l) => (
                <button key={l.id} title={l.detail} onClick={() => ctl.leaveTo(`Changing the light to ${l.label.toLowerCase()}`, () => ctl.setLighting(l.id))}>
                  {l.label}
                </button>
              ))}
            </div>
          </>
        )}
        <h4 className="settings-group">Controls</h4>
        <h5>Steering</h5>
        <div className="row left" role="radiogroup" aria-label="Steering keys">
          <label className="check">
            <input type="radio" name="steering" checked={ui.steering === 'bow'} onChange={() => ctl.setSteering('bow')} /> Turn the bow (A / ← bow to port)
          </label>
          <label className="check">
            <input type="radio" name="steering" checked={ui.steering === 'tiller'} onChange={() => ctl.setSteering('tiller')} /> Move the tiller, as on the boat (A / ← tiller to port, bow to starboard)
          </label>
        </div>
        <h5>Spinnaker colours</h5>
        <label className="field select-field">
          <span>Your spinnaker</span>
          <select value={ui.prefs.spinnakerColours} onChange={(e) => ctl.setPrefs({ spinnakerColours: e.target.value as SpinnakerColourId })} data-testid="pref-spinnaker-colours">
            {(Object.keys(SPINNAKER_COLOURS) as SpinnakerColourId[]).map((id) => (
              <option key={id} value={id}>{SPINNAKER_COLOURS[id].label}</option>
            ))}
          </select>
        </label>
        <h5>Wind indicator</h5>
        <div className="row left wrap" role="radiogroup" aria-label="Wind indicator at the masthead" data-testid="pref-indicator">
          {(['burgee', 'vane'] as const).map((t) => (
            <label key={t} className="check">
              <input type="radio" name="indicator" checked={ui.prefs.windIndicator === t} onChange={() => ctl.setPrefs({ windIndicator: t })} /> {INDICATOR_LABEL[t]}
            </label>
          ))}
        </div>
        {ui.prefs.windIndicator === 'vane' && (
          <label className="slider">
            <span>Tacking tabs {ui.prefs.vaneTabDeg}° either side of dead aft</span>
            <input
              type="range"
              min={TAB_DEG_RANGE[0]}
              max={TAB_DEG_RANGE[1]}
              step={1}
              value={ui.prefs.vaneTabDeg}
              onChange={(e) => ctl.setPrefs({ vaneTabDeg: clampTabDeg(Number(e.target.value)) })}
              aria-label="Tacking tab angle (degrees either side of dead aft)"
              data-testid="pref-tab-deg"
            />
          </label>
        )}
        <label className="check">
          <input type="checkbox" checked={ui.prefs.mastheadInset} onChange={(e) => ctl.setPrefs({ mastheadInset: e.target.checked })} data-testid="pref-inset" />
          The masthead in a small picture by the compass. Hold T (or ⇡ on the console) to look up at it
        </label>
        <p className="fine">
          Both fly in the apparent wind the simulation gives (one value for the whole rig). Which of the two Squib sailors use is still to be asked; the
          tabs' angle is an estimate (E) to set to suit.
        </p>
        <h5>Helm view</h5>
        <label className="slider">
          <span>Field of view {ui.prefs.helmFovDeg}° (the wheel or a pinch zooms in from it)</span>
          <input
            type="range"
            min={HELM_FOV_RANGE[0]}
            max={HELM_FOV_RANGE[1]}
            step={1}
            value={ui.prefs.helmFovDeg}
            onChange={(e) => ctl.setPrefs({ helmFovDeg: clampHelmFov(Number(e.target.value)) })}
            aria-label="Helm view field of view (degrees)"
            data-testid="pref-helm-fov"
          />
        </label>
        <label className="field select-field">
          <span>Crew in helm view</span>
          <select value={ui.prefs.helmCrew} onChange={(e) => ctl.setPrefs({ helmCrew: e.target.value === 'faded' ? 'faded' : 'shown' })} data-testid="pref-helm-crew">
            <option value="shown">Shown</option>
            <option value="faded">Faded</option>
          </select>
        </label>
        <p className="fine">Faded is a presentation choice: the crew are still aboard and still sail the boat; they are drawn see-through so they do not fill the view ahead.</p>
        <h5>Game controller</h5>
        <p className="fine" data-testid="gamepad-help">
          {ui.gamepad ? 'A game controller is connected. ' : 'Connect a game controller (and press a button) to use it. '}
          Left stick: the helm, a little or a lot · right / left trigger: trim / ease the main · right / left shoulder: trim / ease the jib · A: tack (helm
          over while held) · B: gybe · X: let both sheets go · Y: centre the helm · Start: pause · Back: camera · d-pad: the steering keys.
        </p>
        <label className="check">
          <input type="checkbox" checked={ui.prefs.haptics} onChange={(e) => ctl.setPrefs({ haptics: e.target.checked })} data-testid="pref-haptics" />
          Vibration on the controller for a gust, the boom crossing and contact (where the browser supports it; never with reduced motion; each also
          shows on screen and has a sound)
        </label>
        <h5>Interface level</h5>
        <div className="row left wrap" role="radiogroup" aria-label="Interface level" data-testid="level">
          {LEVELS.map((l) => (
            <label key={l.id} className="check" title={l.text}>
              <input type="radio" name="level" checked={ui.level === l.id} onChange={() => ctl.setLevel(l.id)} /> {l.label}
            </label>
          ))}
        </div>
        <p className="fine">{LEVELS.find((l) => l.id === ui.level)?.text} It sets what is shown by default; each part can still be switched on or off.</p>
        <label className="check">
          <input type="checkbox" checked={ui.raceAids} onChange={(e) => ctl.setRaceAids(e.target.checked)} data-testid="pref-race-aids" />
          Race aids: the laylines to the next mark (on the water and on the minimap) and a lifted or headed readout. Model estimates: the laylines
          are approach lines in still water (no allowance for leeway or the stream), so they are drawn only where the stream is under 0.3 kn. On at
          Learn and Club, off at Expert. The course on the minimap and the arrow to the next mark are always shown.
        </label>
        <h4 className="settings-group">Help and accessibility</h4>
        <label className="check">
          <input type="checkbox" checked={ui.prefs.instructorView} onChange={(e) => ctl.setPrefs({ instructorView: e.target.checked })} data-testid="pref-instructor" />
          Instructor view: show where each figure comes from and its evidence label (E for an estimate), the exercises&apos; thresholds and each
          attempt&apos;s assist record, where they apply. Off, they are gathered in About (&ldquo;How far to trust this&rdquo;)
        </label>
        <label className="check">
          <input type="checkbox" checked={ui.prefs.lookUpToggle} onChange={(e) => ctl.setPrefs({ lookUpToggle: e.target.checked })} data-testid="pref-lookup-toggle" />
          Look up at the masthead with one press: T (or the Look up button) looks up, and a second press looks back, instead of holding the key
        </label>
        <label className="check">
          <input type="checkbox" checked={ui.prefs.lightLabels} onChange={(e) => ctl.setPrefs({ lightLabels: e.target.checked })} data-testid="pref-light-labels" />
          Name the ships' sidelights at night (P port, red; S starboard, green), for anyone who finds red and green hard to tell apart
        </label>
        <label className="check">
          <input type="checkbox" checked={ui.prefs.hints} onChange={(e) => ctl.setPrefs({ hints: e.target.checked })} data-testid="pref-hints" />
          Hints when you are stuck (in irons, sails flapping, aground)
        </label>
        <label className="check">
          <input type="checkbox" checked={ui.prefs.batterySaver} onChange={(e) => ctl.setPrefs({ batterySaver: e.target.checked })} data-testid="pref-battery" />
          Battery saver: draw at most 30 frames a second (the sailing is the same; on by default on phones and tablets)
        </label>
        <label className="check">
          <input type="checkbox" checked={ui.prefs.devTools} onChange={(e) => ctl.setPrefs({ devTools: e.target.checked })} data-testid="pref-dev" />
          Physics and developer tools in the Settings menu (validation dashboard, polar sweep, physics panel, force arrows; on at the Expert level)
        </label>
        <label className="check">
          <input type="checkbox" checked={ui.prefs.gustOutlines} onChange={(e) => ctl.setPrefs({ gustOutlines: e.target.checked })} data-testid="pref-gust-outlines" />
          Outline the gusts on the water (a teaching aid: rings round each gust, the nearest labelled with its strength; the darker, rougher
          water of a gust is always drawn)
        </label>
        {ui.prefs.gustOutlines && (
          <label className="check">
            <input type="checkbox" checked={ui.prefs.gustOutlinesInRaces} onChange={(e) => ctl.setPrefs({ gustOutlinesInRaces: e.target.checked })} />
            Also in races
          </label>
        )}
        <h4 className="settings-group">Sound</h4>
        <div className="settings-grid">
          <label className="check">
            <input type="checkbox" checked={!a.muted} onChange={(e) => setA({ muted: !e.target.checked })} /> Sound on <kbd>U</kbd>
          </label>
          {(
            [
              ['master', 'Volume'],
              ['wind', 'Wind'],
              ['water', 'Water'],
              ['effects', 'Sails and boom'],
              ['ambience', 'Harbour'],
            ] as const
          ).map(([k, label]) => (
            <label key={k}>
              {label} <span className="fine">{pct(a[k])}</span>
              <input type="range" min={0} max={1} step={0.05} value={a[k]} disabled={a.muted} onChange={(e) => setA({ [k]: Number(e.target.value) })} />
            </label>
          ))}
        </div>
        {!a.muted && !ui.audioRunning && <p className="fine">Sound starts when you press a key or click in the view.</p>}
        <label className="check">
          <input type="checkbox" checked={ui.prefs.spokenCountdown} onChange={(e) => ctl.setPrefs({ spokenCountdown: e.target.checked })} data-testid="pref-countdown" />
          Spoken start countdown in races (the minutes, 30 and 20 seconds, then from ten), in this device's own voice
          {ui.voice ? <span className="fine-inline"> · {ui.voice}</span> : <span className="fine-inline"> · no voice on this device: nothing will be spoken</span>}
        </label>
        <p className="fine">
          The sounds are made in the browser from the wind, the boat's speed and her sails, and placed round you (the horn at the committee boat, ships'
          whistles at each ship, halyards at the moorings): best on headphones.{' '}
          {ui.recordedSounds.length ? `Recordings in use: ${ui.recordedSounds.join(', ')}.` : 'No recordings are included; any added to the audio folder are used in place of the synthesised sound (docs/SOUND.md).'} The
          countdown uses only voices on this device; nothing is sent anywhere.
        </p>
        <h4 className="settings-group">Your progress</h4>
        <ProgressBackupControls ctl={ctl} ui={ui} />
        <h4 className="settings-group">Advanced</h4>
        <p className="fine">
          Feature switches, kept in this browser: each turns a feature off without changing the simulator. Off, it behaves as it did before that feature
          was added.
        </p>
        <div data-testid="feature-flags">
          {FLAG_ORDER.map((f) => (
            <div key={f} className="flag-row">
              <label className="toggle">
                <input type="checkbox" checked={flagSetting(f)} onChange={(e) => ctl.setFeature(f, e.target.checked)} data-testid={`flag-${f}`} />
                <span>{FEATURE_FLAGS[f].label}{FEATURE_FLAGS[f].defaultOn === 'learn' ? ' (Learn level)' : ''}</span>
              </label>
              <p className="fine">Off: {FEATURE_FLAGS[f].off}</p>
            </div>
          ))}
        </div>
        <h4 className="settings-group">Troubleshooting</h4>
        <h5>Graphics check</h5>
        <div data-testid="gpu-check">
          <p className="fine">
            Measures how this graphics card draws painted surfaces (hulls, racing marks) and, if they come out black, uses the first drawing mode that
            fixes it. On a graphics card it runs by itself in daylight, 8 s after loading, and shows its result once for each graphics card (and whenever
            it finds a fault). The report stays on this device until you paste or attach it.
          </p>
          <p>
            {ui.materialCheck ? (
              <>
                <strong>{ui.materialCheck.fault ? 'Fault found' : 'Painted surfaces draw correctly'}</strong> ({ui.materialCheck.mode}):{' '}
                {ui.materialCheck.reason}.
              </>
            ) : (
              'Not measured yet.'
            )}
          </p>
          <label>
            Drawing mode{' '}
            <select value={ui.materialMode ?? 'none'} onChange={(e) => ctl.setMaterialMode(e.target.value as 'none' | 'no-reflections' | 'simple-materials')}>
              <option value="none">As built</option>
              <option value="no-reflections">Without sky reflections</option>
              <option value="simple-materials">Simple materials</option>
            </select>
          </label>
          <div className="row left">
            <button onClick={() => ctl.runMaterialCheck()}>Run the check</button>
            <button
              onClick={() => {
                const text = ctl.materialReport();
                void navigator.clipboard?.writeText(text).catch(() => undefined);
                setCopied(true);
              }}
              data-testid="gpu-copy"
            >
              {copied ? 'Report copied' : 'Copy the report'}
            </button>
          </div>
          <p className="fine">
            Graphics card: {ui.gpuName ?? 'unknown'} · build {ui.build.id} ({ui.build.time})
          </p>
        </div>
        <h5>Something looks wrong?</h5>
        <ReportProblem ctl={ctl} />
      </section>
    </div>
  );
}

/**
 * Check this device (juniors round): sails a fixed route for about 50 s and says how smoothly this device drew it,
 * with the reasons, and offers the result to copy or save. Nothing is sent anywhere.
 */
function DeviceCheck({ ctl, ui }: { ctl: SimController; ui: UiState }) {
  const r = ui.deviceReport;
  const [copied, setCopied] = useState(false);
  const json = r ? JSON.stringify(r, null, 2) : '';
  return (
    <div data-testid="device-check" className="device-check">
      <h5>Check this device</h5>
      <p className="fine">
        Sails its own fixed route for about {DEVICE_CHECK_SECONDS} s and measures how smoothly this device draws it, how long it took to load and how
        quickly the helm shows a key press. It runs between activities: a race, lesson or exercise in progress has to finish first, and free sailing
        starts again from its starting place afterwards. The result stays on this device until you copy or save it; it contains no personal details.
      </p>
      {ui.deviceCheck ? (
        <p role="status">
          Checking: {Math.round(ui.deviceCheck.progress * 100)}% <button onClick={() => ctl.cancelDeviceCheck()}>Stop the check</button>
        </p>
      ) : (
        <>
          <button onClick={() => ctl.startDeviceCheck()} disabled={!!ui.deviceCheckBlocked} aria-describedby={ui.deviceCheckBlocked ? 'device-check-blocked' : undefined} data-testid="device-check-start">
            Check this device
          </button>
          {ui.deviceCheckBlocked && (
            <p className="fine" id="device-check-blocked" data-testid="device-check-blocked">
              Not now: {ui.deviceCheckBlocked}.
            </p>
          )}
        </>
      )}
      {r && (
        <div data-testid="device-check-result" role="status">
          <p>
            <strong data-testid="device-verdict">{r.verdict.label}</strong>
          </p>
          <ul className="fine">
            {r.verdict.reasons.map((x) => <li key={x}>{x}</li>)}
          </ul>
          <p className="fine">
            Typical frame {r.frames.medianMs} ms, 95% under {r.frames.p95Ms} ms, longest {r.frames.longestMs} ms; {r.frames.over33} of {r.frames.frames} frames over 33 ms.
            {r.input.medianMs !== undefined ? ` Helm shown about ${r.input.medianMs} ms after a key press.` : ''}
          </p>
          <div className="row left">
            <button
              onClick={() => {
                void navigator.clipboard?.writeText(`${reportText(r)}\n\n${json}`).catch(() => undefined);
                setCopied(true);
              }}
              data-testid="device-check-copy"
            >
              {copied ? 'Copied' : 'Copy the result'}
            </button>
            <a className="button" download={`sailsim-device-check-${r.ranAt.slice(0, 10)}.json`} href={`data:application/json;charset=utf-8,${encodeURIComponent(json)}`} data-testid="device-check-save">
              Save as a file
            </a>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Back up and restore the progress kept in this browser (design handover item 25): one file, no account. Restoring
 * merges and never loses what is here; a file that is not a backup, newer or damaged changes nothing.
 */
function ProgressBackupControls({ ctl, ui }: { ctl: SimController; ui: UiState }) {
  const [message, setMessage] = useState<{ ok: boolean; text: string }>();
  const file = useRef<HTMLInputElement>(null);
  const save = () => {
    const blob = new Blob([exportProgress(ui.build.id)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `sailsim-progress-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    setMessage({ ok: true, text: 'Backup saved as a file. Keep it somewhere safe, or open it in another browser with Restore.' });
  };
  const restore = async (f: File | undefined) => {
    if (!f) return;
    const r = restoreProgress(await f.text());
    ctl.reloadProgress();
    setMessage(
      r.ok
        ? { ok: true, text: r.changes.length ? `Restored and merged: ${r.changes.join('; ')}. Nothing that was here was lost.` : 'Everything in that backup was already here: nothing changed.' }
        : { ok: false, text: r.error ?? 'Nothing was restored.' },
    );
    if (file.current) file.current.value = '';
  };
  return (
    <div data-testid="progress-backup">
      <p className="fine">
        Your lessons done, exercise records, best and challenge times and the Learn map, in one file: to keep them safe or move them to another
        browser, with no account. Not a replay (one run) or a scenario (a set-up). Restoring merges with what is here and never loses it.
      </p>
      <div className="row left wrap">
        <button onClick={save} data-testid="progress-backup-save">
          Back up progress (file)
        </button>
        <label className="file-btn">
          Restore from a backup…
          <input ref={file} type="file" accept=".json,application/json" aria-label="Restore progress from a backup file" onChange={(e) => void restore(e.target.files?.[0])} data-testid="progress-backup-file" />
        </label>
      </div>
      {message && (
        <p className={`fine${message.ok ? '' : ' warn-text'}`} role="status" data-testid="progress-backup-message">
          {message.text}
        </p>
      )}
    </div>
  );
}
