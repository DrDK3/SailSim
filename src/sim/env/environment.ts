import { DEG } from '../math/angles';
import { knToMs } from '../units';
import { windVelocity, type NE } from '../boat/forces';
import { NO_CURRENT, uniformCurrent, type CurrentModel } from './current';
import type { TideSource, TideState } from './tide';
import type { WindField } from './wind';
import type { SkySource, SkyState } from './sky';
import { SeaStateModel, type SeaState } from './seaState';
import { SwellExposure, WaveField, localFromSea, swellHeightAt, type SwellSettings } from './waves';
import type { TerrainWind } from './terrainWind';

/** Where the wind comes from, for labelling and provenance in the UI. */
export interface WeatherInfo {
  kind: 'manual' | 'model' | 'observed' | 'replay';
  label: string;
  /** Valid time of the data (ISO), for live/replay sources. */
  validTime?: string;
  attribution?: string;
  notes: string[];
}

export interface EnvironmentInfo {
  weather: WeatherInfo;
  currentLabel: string;
  currentNotes: string[];
  tide?: TideState & { label: string; notes: string[] };
  /** Wind and current more than 120° opposed with enough of both: steep, short chop (visual flag). */
  windAgainstTide: boolean;
  gustFactor: number;
  /** The land's effect on the wind here (shelter: speed factor; valley steering: turn in degrees), when any. */
  landEffect?: { speed: number; turnDeg: number };
  epochMs: number;
  /** Cloud, visibility and rain (visual only), with where they come from. */
  sky?: SkyState & { label: string; kind: SkySource['kind'] };
  /** Waves here (modelled from the wind, fetch and stream). */
  sea?: SeaState;
}

/**
 * The boat's surroundings. Sim time t is seconds since the scenario start; `startEpochMs` maps it to real
 * time for tides and live data.
 */
export interface Environment {
  /** True wind velocity over the ground at a point (where the air moves to), m/s. */
  wind(t: number, n: number, e: number): NE;
  /** Current (water velocity over ground), m/s. */
  current(t: number, n: number, e: number): NE;
  /** Human-readable provenance for the UI. */
  readonly label: string;
  /** Advance internal state (gusts, shifts) by one fixed step. Called once per step by the owner. */
  step?(t: number, dt: number): void;
  describe?(t: number, n: number, e: number): EnvironmentInfo;
  /** Water level (m above Ordnance Datum Newlyn) from the tide, when a vertical datum is known. */
  waterLevel?(t: number): number;
  readonly windField?: WindField;
  readonly startEpochMs?: number;
  /** Cloud, visibility and rain for the renderer. Visual only: never read by the physics. */
  readonly sky?: SkySource;
  /** Waves at a point (wind sea shaped by fetch and current, src/sim/env/seaState.ts), when modelled. */
  seaState?(t: number, n: number, e: number): SeaState;
  /**
   * The wave field (src/sim/env/waves.ts): the one sea surface the physics feels and the renderer draws, from the sea
   * state and the swell. Present whenever the sea state is.
   */
  waves?: WaveField;
}

export interface UniformConditions {
  twsKn: number;
  /** Direction the wind blows FROM, degrees true. */
  twdDeg: number;
  /** Direction the current flows TOWARDS (nautical "set"), degrees true. */
  currentSetDeg?: number;
  currentRateKn?: number;
}

/** Uniform, steady wind and current (Phase 1 behaviour; used by many tests). */
export function uniformEnvironment(c: UniformConditions, label = 'Manual scenario (uniform, steady)'): Environment {
  const wind = windVelocity(knToMs(c.twsKn), c.twdDeg * DEG);
  const cur = uniformCurrent(c.currentSetDeg ?? 0, c.currentRateKn ?? 0).at(0, 0, 0);
  return { wind: () => wind, current: () => cur, label };
}

export interface ComposedOptions {
  wind: WindField;
  weather: WeatherInfo;
  current?: CurrentModel;
  tide?: TideSource;
  startEpochMs: number;
  /**
   * Vertical datum for water levels: chart datum below ODN, and the level (m above CD) used when there is
   * no tide. Needed only with a seabed (the River Dart data).
   */
  datum?: { cdBelowOdn: number; meanLevelCd: number };
  sky?: SkySource;
  /** Land and water for the waves' fetch (the River Dart data); without it the sea is open all round. */
  terrain?: { bedElevation(n: number, e: number): number; inDomain(n: number, e: number): boolean };
  /** The land's effect on the wind (shelter, valley steering); none without it. */
  terrainWind?: TerrainWind;
  /** Offshore swell (src/sim/env/waves.ts), sheltered by the land; none without it. */
  swell?: SwellSettings;
}

/** Combine a wind field, a current model and an optional tide source into an Environment. */
export function composeEnvironment(o: ComposedOptions): Environment {
  const current = o.current ?? NO_CURRENT;
  const epoch = (t: number) => o.startEpochMs + t * 1000;
  const level = o.datum ? (t: number) => (o.tide ? o.tide.at(epoch(t)).height : o.datum!.meanLevelCd) - o.datum!.cdBelowOdn : undefined;
  const runTime = (epochMs: number) => (epochMs - o.startEpochMs) / 1000;
  const terrain = o.terrain;
  const tw = o.terrainWind;
  // Waves from the mean wind (gusts are too short-lived to raise a sea), the stream and the land.
  const sea = new SeaStateModel({
    startEpochMs: o.startEpochMs,
    wind: (ms, n, e) => {
      const b = o.wind.base.at(n, e, runTime(ms));
      const w = { n: -b.speed * Math.cos(b.fromDir), e: -b.speed * Math.sin(b.fromDir) };
      return tw ? tw.apply(w, n, e) : w;
    },
    current: (ms, n, e) => current.at(ms, n, e),
    depth: terrain && level ? (ms, n, e) => level(runTime(ms)) - terrain.bedElevation(n, e) : undefined,
    inDomain: terrain ? (n, e) => terrain.inDomain(n, e) : undefined,
  });
  // The wave field: the run's mean wind direction at its start sets the wind sea's components; the swell's exposure
  // comes from the land at mean water.
  const b0 = o.wind.base.at(0, 0, 0);
  const swell = o.swell && o.swell.hsM > 0 ? o.swell : undefined;
  const exposure = swell
    ? new SwellExposure(((swell.fromDeg * Math.PI) / 180) % (2 * Math.PI), {
        isWater: terrain && level ? (n, e) => terrain.inDomain(n, e) && level(0) - terrain.bedElevation(n, e) > 0.2 : () => true,
        inDomain: terrain ? (n, e) => terrain.inDomain(n, e) : () => false,
      })
    : undefined;
  const depthNow = (t: number, n: number, e: number) => (terrain && level ? level(t) - terrain.bedElevation(n, e) : 50);
  const waves = new WaveField(b0.fromDir + Math.PI, swell, (t, n, e) =>
    localFromSea(sea.at(t, n, e), exposure ? swellHeightAt(swell, exposure.at(n, e), depthNow(t, n, e)) : 0),
  );
  return {
    waves,
    label: o.weather.label,
    windField: o.wind,
    startEpochMs: o.startEpochMs,
    sky: o.sky,
    wind: tw ? (_t, n, e) => tw.apply(o.wind.wind(n, e), n, e) : (_t, n, e) => o.wind.wind(n, e),
    current: (t, n, e) => current.at(epoch(t), n, e),
    step: (t, dt) => o.wind.step(t, dt),
    waterLevel: level,
    seaState: (t, n, e) => sea.at(t, n, e),
    describe(t, n, e) {
      const w = o.wind.sample(n, e);
      const f = tw?.factor(n, e, w.fromDir);
      const shaped = f ? { speed: f.speed, turn: f.turn } : { speed: 1, turn: 0 };
      const here = sea.at(t, n, e);
      const c = current.at(epoch(t), n, e);
      const cRate = Math.hypot(c.n, c.e);
      const windTo = { n: -Math.cos(w.fromDir), e: -Math.sin(w.fromDir) };
      const cos = cRate > 1e-9 ? (windTo.n * c.n + windTo.e * c.e) / cRate : 1;
      const tide = o.tide ? { ...o.tide.at(epoch(t)), label: o.tide.label, notes: o.tide.notes } : undefined;
      return {
        weather: o.weather,
        currentLabel: current.label,
        currentNotes: current.notes,
        tide,
        windAgainstTide: here.windAgainstTide || (cos < Math.cos(120 * DEG) && cRate > knToMs(0.5) && w.speed > knToMs(8)),
        sea: here,
        gustFactor: w.gustFactor,
        landEffect: shaped.speed !== 1 || shaped.turn !== 0 ? { speed: shaped.speed, turnDeg: (shaped.turn * 180) / Math.PI } : undefined,
        epochMs: epoch(t),
        sky: o.sky ? { ...o.sky.at(t), label: o.sky.label, kind: o.sky.kind } : undefined,
      };
    },
  };
}
