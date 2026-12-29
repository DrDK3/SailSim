import { G } from '../units';
import type { SeaState } from './seaState';

/**
 * The wave field: one deterministic sea surface that the physics feels and the renderer draws (owner, 29 Dec 2026:
 * "ensure visible waves and physical boat behaviour derive from compatible simulation information").
 *
 * A fixed set of wave components for the whole run: WIND_BANDS wind-sea components at log-spaced wavelengths from
 * BAND_MIN_M to BAND_MAX_M, their directions spread about the run's mean wind direction, and SWELL_COMPONENTS swell
 * components about the swell's own period and direction. Their directions, wavelengths and phases never change
 * during a run. What changes from place to place is how much each component carries:
 * - the wind sea: a JONSWAP spectrum about the local peak wavelength, scaled to the local significant height, both
 *   from the sea-state model (src/sim/env/seaState.ts: fetch, the stream, depth);
 * - the swell: the offshore swell height times the place's exposure (rays towards the swell over the land: open sea
 *   in Start Bay, sheltered inside the harbour and up the river), capped where the depth makes it break.
 * The surface at a point is the sum of linear (Airy) waves, deep-water dispersion ω = √(gk). The stream is not in the
 * phase (it would make the field depend on where the current was sampled); it shapes the waves through the sea state
 * instead (wind over tide: shorter, steeper, breaking).
 *
 * Everything is a pure function of the run's conditions, time and place: a replay, every boat in a race and the
 * renderer see the same sea. The renderer's water shader uses the same components (componentsForShader) and the same
 * amplitude rule (AMPLITUDE_GLSL); its sea-state texture samples the same 40 m grid knots as the physics.
 */

/** Wind-sea bands (log-spaced wavelengths). */
export const WIND_BANDS = 24;
export const BAND_MIN_M = 0.5;
export const BAND_MAX_M = 90;
/** Swell components about the swell's peak. */
export const SWELL_COMPONENTS = 3;
export const N_WAVES = WIND_BANDS + SWELL_COMPONENTS;
/**
 * The wind sea's spectrum over the bands: JONSWAP (Hasselmann et al. 1973) per log-wavelength, with x = λ / λp:
 * x² exp(−1.25 x²) (the Pierson–Moskowitz shape: energy falls fast for waves longer than the peak and as x² for
 * shorter ones, the tail that short chop lives in) times the peak enhancement γ^exp(−(x^−½ − 1)² / 2σ²), γ = 3.3,
 * σ = 0.07 below the peak frequency and 0.09 above. Until 29 Dec 2026 the water used a narrow log-normal about the
 * peak, which left almost no energy in waves of a boat's length.
 */
export const JONSWAP_GAMMA = 3.3;
export function spectrumWeight(lnL: number, lnPeak: number): number {
  const x = Math.exp(lnL - lnPeak);
  const x2 = x * x;
  const f = 1 / Math.sqrt(x); // ω / ωp
  const sig = f <= 1 ? 0.07 : 0.09;
  const d = f - 1;
  return x2 * Math.exp(-1.25 * x2) * Math.pow(JONSWAP_GAMMA, Math.exp(-(d * d) / (2 * sig * sig)));
}
/** Directions of the wind-sea components about the mean (rad): a wide spread keeps the crests short, as a wind sea's are. */
const SPREAD = [-0.85, 0.5, -0.3, 0.12, -0.06, 0.35, -0.6, 0.8, -0.18, 0.62, -0.45, 0.25];
/** The swell's components: wavelength factors, direction offsets (rad) and energy shares (E). */
const SWELL_FACTOR = [0.88, 1, 1.14];
const SWELL_DIR = [-0.12, 0, 0.1];
const SWELL_SHARE = [0.3, 0.45, 0.25];

export interface WaveComponent {
  /** Unit direction the component travels towards (north, east). */
  dn: number;
  de: number;
  wavelength: number;
  /** Wavenumber (rad/m) and angular frequency (rad/s, deep water). */
  k: number;
  omega: number;
  /** Phase at t = 0, x = 0 (rad). */
  phase: number;
  /** ln(wavelength): the spectrum's weight is a function of this and the local peak's. */
  lnL: number;
  swell: boolean;
}

export interface SwellSettings {
  /** Offshore significant height (m). */
  hsM: number;
  /** Peak period (s). */
  periodS: number;
  /** Where the swell comes from (compass degrees). */
  fromDeg: number;
}

/** What sets the components' amplitudes at a place. */
export interface LocalWaves {
  /** Wind sea: significant height and peak wavelength (m). */
  seaHs: number;
  seaPeakL: number;
  /** Swell: significant height here (m). */
  swellHs: number;
  /** The wind sea's whitecap cover (0 … 1) and steepness (Hs / L), for the drawing (foam, crest shape). */
  whitecaps: number;
  steepness: number;
}

/** Surface elevation, slope and orbital velocity at a point (all filtered for a hull when one is given). */
export interface WaveSample {
  /** Elevation above the mean water level (m). */
  eta: number;
  /** Surface slope ∂η/∂n, ∂η/∂e. */
  slopeN: number;
  slopeE: number;
  /** Horizontal orbital velocity of the water at the surface (m/s, north, east). */
  velN: number;
  velE: number;
  /**
   * (V·∇)u: how fast the orbital velocity changes along the path of something moving at V over the ground (m/s²,
   * north, east), when sampleWaves is given V. A boat's velocity relative to the water feels −(V·∇)u: nothing when
   * she is still (she bobs with the orbits), the waves' full push down their slope when she moves at their speed
   * (surfing).
   */
  convN: number;
  convE: number;
}

/** A hull's footprint, for averaging the waves over it: waves shorter than the hull lift and push it less. */
export interface HullFilter {
  /** Heading (rad, compass). */
  psi: number;
  /** Waterline length and beam (m); draft (m) for the orbital velocity's decay with depth. */
  length: number;
  beam: number;
  draft: number;
}

/** The components for a run: wind-sea bands about the mean wind direction, swell about its own. */
export function waveComponents(windDirTo: number, swell?: SwellSettings): WaveComponent[] {
  const out: WaveComponent[] = [];
  const ratio = Math.pow(BAND_MAX_M / BAND_MIN_M, 1 / (WIND_BANDS - 1));
  for (let i = 0; i < WIND_BANDS; i++) {
    const wavelength = BAND_MIN_M * Math.pow(ratio, i);
    out.push(component(windDirTo + SPREAD[i % SPREAD.length]!, wavelength, (i * 2.399963) % (2 * Math.PI), false));
  }
  const swellL = swell && swell.periodS > 0 ? (G * swell.periodS * swell.periodS) / (2 * Math.PI) : 100;
  const swellTo = swell ? ((swell.fromDeg + 180) * Math.PI) / 180 : windDirTo;
  for (let i = 0; i < SWELL_COMPONENTS; i++) out.push(component(swellTo + SWELL_DIR[i]!, swellL * SWELL_FACTOR[i]!, (1.3 + i * 2.1) % (2 * Math.PI), true));
  return out;
}

function component(dirTo: number, wavelength: number, phase: number, swell: boolean): WaveComponent {
  const k = (2 * Math.PI) / wavelength;
  return { dn: Math.cos(dirTo), de: Math.sin(dirTo), wavelength, k, omega: Math.sqrt(G * k), phase, lnL: Math.log(wavelength), swell };
}

/**
 * Each component's amplitude (m) at a place, into `out`: the wind sea's spectral weights about the local peak,
 * scaled so that Hs = 4√m0 (m0 = Σ a²/2); the swell's shares of its local height. Worked out at the knots (WaveField.knot);
 * the physics and the water shader both interpolate those.
 */
export function amplitudes(comps: readonly WaveComponent[], local: LocalWaves, out: Float64Array): Float64Array {
  const lp = Math.log(Math.max(local.seaPeakL, 0.3));
  let wsum = 0;
  for (let i = 0; i < WIND_BANDS; i++) {
    const w = spectrumWeight(comps[i]!.lnL, lp);
    out[i] = w;
    wsum += w;
  }
  const seaScale = local.seaHs * 0.25 * Math.sqrt(2 / Math.max(wsum, 1e-4));
  for (let i = 0; i < WIND_BANDS; i++) out[i] = seaScale * Math.sqrt(out[i]!);
  for (let i = 0; i < SWELL_COMPONENTS; i++) out[WIND_BANDS + i] = local.swellHs * 0.25 * Math.sqrt(2 * SWELL_SHARE[i]!);
  return out;
}

/**
 * How much a hull feels a component (0 … 1): the average of a sine over the hull's length and beam, |sinc|. A wave as
 * long as the hull lifts both ends together (≈ 1); one much shorter averages out (→ 0).
 */
function hullGain(c: WaveComponent, f: HullFilter | undefined): number {
  if (!f) return 1;
  return planeWaveGain(c.k * c.dn, c.k * c.de, f);
}

/** A plane wave (wave vector kn, ke: rad/m north, east) averaged over a hull's waterline length and beam: 0 … 1. */
export function planeWaveGain(kn: number, ke: number, f: HullFilter): number {
  const along = kn * Math.cos(f.psi) + ke * Math.sin(f.psi);
  const across = -kn * Math.sin(f.psi) + ke * Math.cos(f.psi);
  return sinc((along * f.length) / 2) * sinc((across * f.beam) / 2);
}

function sinc(x: number): number {
  const a = Math.abs(x);
  return a < 1e-4 ? 1 : Math.abs(Math.sin(a) / a);
}

/** Sum the components at (t, n, e) with the given amplitudes, optionally averaged over a hull. */
export function sampleWaves(
  comps: readonly WaveComponent[],
  amp: Float64Array,
  t: number,
  n: number,
  e: number,
  hull?: HullFilter,
  out?: WaveSample,
  ground?: { n: number; e: number },
): WaveSample {
  const o = out ?? { eta: 0, slopeN: 0, slopeE: 0, velN: 0, velE: 0, convN: 0, convE: 0 };
  o.eta = o.slopeN = o.slopeE = o.velN = o.velE = o.convN = o.convE = 0;
  for (let i = 0; i < comps.length; i++) {
    const a = amp[i]!;
    if (a < 1e-5) continue;
    const c = comps[i]!;
    const g = a * hullGain(c, hull);
    if (g < 1e-6) continue;
    const ph = c.k * (c.dn * n + c.de * e) - c.omega * t + c.phase;
    const s = Math.sin(ph);
    const co = Math.cos(ph);
    o.eta += g * s;
    o.slopeN += g * c.k * c.dn * co;
    o.slopeE += g * c.k * c.de * co;
    // Deep-water orbital velocity at the surface, decayed to the hull's mean depth (half the draft).
    const decay = hull ? Math.exp(-c.k * hull.draft * 0.5) : 1;
    const u = g * c.omega * s * decay;
    o.velN += u * c.dn;
    o.velE += u * c.de;
    if (ground) {
      // ∂u/∂x along the component = a ω k cos(phase); along V: × (V·d).
      const du = g * c.omega * c.k * co * decay * (ground.n * c.dn + ground.e * c.de);
      o.convN += du * c.dn;
      o.convE += du * c.de;
    }
  }
  return o;
}

/**
 * The components a hull feels, made ready once for many samples (the physics' RK4 stages within a step): each one's
 * amplitude times the hull's filter at its heading, and its orbital decay at half the draft. Only those that matter
 * are kept, so a sample costs one sine and cosine each.
 */
export interface PreparedWaves {
  count: number;
  index: Int32Array;
  gain: Float64Array;
  decay: Float64Array;
}

export function newPreparedWaves(): PreparedWaves {
  return { count: 0, index: new Int32Array(N_WAVES), gain: new Float64Array(N_WAVES), decay: new Float64Array(N_WAVES) };
}

export function prepareWaves(comps: readonly WaveComponent[], amp: Float64Array, hull: HullFilter, out: PreparedWaves): PreparedWaves {
  let m = 0;
  for (let i = 0; i < comps.length; i++) {
    const a = amp[i]!;
    if (a < 1e-5) continue;
    const c = comps[i]!;
    const g = a * hullGain(c, hull);
    if (g < 1e-6) continue;
    out.index[m] = i;
    out.gain[m] = g;
    out.decay[m] = Math.exp(-c.k * hull.draft * 0.5);
    m++;
  }
  out.count = m;
  return out;
}

/** sampleWaves over prepared components (the same sums, the filter and decay as prepared). */
export function samplePrepared(comps: readonly WaveComponent[], p: PreparedWaves, t: number, n: number, e: number, out: WaveSample, ground?: { n: number; e: number }): WaveSample {
  let eta = 0;
  let sN = 0;
  let sE = 0;
  let vN = 0;
  let vE = 0;
  let cN = 0;
  let cE = 0;
  for (let m = 0; m < p.count; m++) {
    const c = comps[p.index[m]!]!;
    const g = p.gain[m]!;
    const ph = c.k * (c.dn * n + c.de * e) - c.omega * t + c.phase;
    const s = Math.sin(ph);
    const co = Math.cos(ph);
    eta += g * s;
    const gk = g * c.k * co;
    sN += gk * c.dn;
    sE += gk * c.de;
    const gd = g * c.omega * p.decay[m]!;
    vN += gd * s * c.dn;
    vE += gd * s * c.de;
    if (ground) {
      const du = gd * c.k * co * (ground.n * c.dn + ground.e * c.de);
      cN += du * c.dn;
      cE += du * c.de;
    }
  }
  out.eta = eta;
  out.slopeN = sN;
  out.slopeE = sE;
  out.velN = vN;
  out.velE = vE;
  out.convN = cN;
  out.convE = cE;
  return out;
}

/** The sea's wind-sea inputs from a sea state. */
export function localFromSea(sea: SeaState | undefined, swellHs: number): LocalWaves {
  // The waves as the wind can feed them (SeaState.fed: no breaking sea from a light air over a strong stream).
  return { seaHs: sea?.fed.hs ?? 0, seaPeakL: sea?.wavelength || 1, swellHs, whitecaps: sea?.fed.whitecaps ?? 0, steepness: sea?.fed.steepness ?? 0 };
}

/**
 * Knots: the amplitudes are worked out at the sea-state model's grid points (40 m apart, centred on (i + ½)·40 m, as
 * src/sim/env/seaState.ts caches them) and interpolated bilinearly between them. The physics (amplitudesAt) and the
 * water shader (its field texture holds the same knots, filtered by the GPU) interpolate the same values the same
 * way, so the sea the boats feel and the sea that is drawn agree.
 */
export const KNOT_M = 40;
/** A knot's record: N_WAVES amplitudes, then swell Hs, the total Hs (wind sea and swell), the wind sea's peak wavelength, whitecaps, steepness. */
export const KNOT_SLOTS = 32;
export const KNOT_SWELL_HS = N_WAVES;
export const KNOT_HS = N_WAVES + 1;
export const KNOT_PEAK_L = N_WAVES + 2;
export const KNOT_WHITECAPS = N_WAVES + 3;
export const KNOT_STEEPNESS = N_WAVES + 4;

/**
 * The swell's exposure at a place (0 sheltered … 1 open sea): rays towards where the swell comes from, over the
 * water, out of the mapped area (the open sea beyond Start Bay) or into the land. A ray that reaches the open sea
 * counts fully; one that meets land counts in proportion to how far it got over the water (waves bend round a short
 * obstacle and fade behind a long one; E). Seven rays across ±20° soften the shadow's edges, as diffraction does.
 * Cached on a 40 m grid (static: the land does not move; the depth limit is applied at query time).
 */
export class SwellExposure {
  static readonly CELL_M = 40;
  private readonly cache = new Map<number, number>();
  constructor(
    private readonly fromDir: number,
    private readonly land: { isWater(n: number, e: number): boolean; inDomain(n: number, e: number): boolean },
  ) {}

  at(n: number, e: number): number {
    const c = SwellExposure.CELL_M;
    const x = e / c - 0.5;
    const y = n / c - 0.5;
    const i = Math.floor(x);
    const j = Math.floor(y);
    const fx = x - i;
    const fy = y - j;
    const v = (ii: number, jj: number) => this.cell(ii, jj);
    return (v(i, j) * (1 - fx) + v(i + 1, j) * fx) * (1 - fy) + (v(i, j + 1) * (1 - fx) + v(i + 1, j + 1) * fx) * fy;
  }

  private cell(i: number, j: number): number {
    const key = (i + 32768) * 65536 + (j + 32768);
    let v = this.cache.get(key);
    if (v === undefined) {
      const c = SwellExposure.CELL_M;
      v = this.evaluate((j + 0.5) * c, (i + 0.5) * c);
      this.cache.set(key, v);
    }
    return v;
  }

  private evaluate(n: number, e: number): number {
    if (!this.land.isWater(n, e)) return 0;
    let sum = 0;
    const RAYS = 7;
    for (let r = 0; r < RAYS; r++) {
      const a = this.fromDir + ((r - (RAYS - 1) / 2) / ((RAYS - 1) / 2)) * (20 * Math.PI) / 180;
      sum += this.ray(n, e, Math.cos(a), Math.sin(a));
    }
    return sum / RAYS;
  }

  /** One ray towards the swell's source: 1 out to sea; otherwise a fall-off with how soon it met the land. */
  private ray(n: number, e: number, dn: number, de: number): number {
    const STEP = 30;
    for (let d = STEP; d < 12_000; d += STEP) {
      const pn = n + dn * d;
      const pe = e + de * d;
      if (!this.land.inDomain(pn, pe)) return 1;
      // Land in the way: behind a nearby shore almost nothing arrives; a long stretch of water before it lets some
      // energy bend in (E).
      if (!this.land.isWater(pn, pe)) return 0.35 * (1 - Math.exp(-d / 600));
    }
    return 1;
  }
}

/** Swell height at a place: offshore height × exposure, capped where the depth breaks it (Hs ≤ 0.55 h, as the sea state). */
export function swellHeightAt(swell: SwellSettings | undefined, exposure: number, depth: number): number {
  if (!swell || swell.hsM <= 0) return 0;
  return Math.min(swell.hsM * exposure, 0.55 * Math.max(0, depth));
}

/**
 * The wave field a simulation feels: the components, the place's amplitudes (refreshed by the caller), and the hull's
 * response. Pure given its inputs.
 */
export class WaveField {
  readonly components: WaveComponent[];
  constructor(
    windDirTo: number,
    readonly swell: SwellSettings | undefined,
    private readonly localAt: (t: number, n: number, e: number) => LocalWaves,
  ) {
    this.components = waveComponents(windDirTo, swell);
  }

  /** The place's inputs (sea state and swell) at time t. */
  local(t: number, n: number, e: number): LocalWaves {
    return this.localAt(t, n, e);
  }

  /** Knot (i, j)'s record at time t into `out` (KNOT_SLOTS long, from offset `at`): knot i east, j north. */
  knot(t: number, i: number, j: number, out: Float32Array | Float64Array, at = 0): void {
    const l = this.localAt(t, (j + 0.5) * KNOT_M, (i + 0.5) * KNOT_M);
    const amp = amplitudes(this.components, l, this.scratch);
    for (let k = 0; k < N_WAVES; k++) out[at + k] = amp[k]!;
    out[at + KNOT_SWELL_HS] = l.swellHs;
    out[at + KNOT_HS] = Math.sqrt(l.seaHs * l.seaHs + l.swellHs * l.swellHs);
    out[at + KNOT_PEAK_L] = l.seaPeakL;
    out[at + KNOT_WHITECAPS] = l.whitecaps;
    out[at + KNOT_STEEPNESS] = l.steepness;
    for (let k = KNOT_STEEPNESS + 1; k < KNOT_SLOTS; k++) out[at + k] = 0;
  }
  private readonly scratch = new Float64Array(N_WAVES);
  private readonly knots = new Float64Array(4 * KNOT_SLOTS);

  /** The amplitudes at (n, e), time t: the four surrounding knots' records, interpolated bilinearly (as the GPU does). */
  amplitudesAt(t: number, n: number, e: number, out: Float64Array): Float64Array {
    return this.knotsAt(t, n, e, out, N_WAVES);
  }

  /** The first `slots` of the knot record at (n, e), time t, interpolated bilinearly from the four knots round it. */
  knotsAt(t: number, n: number, e: number, out: Float64Array, slots = KNOT_SLOTS): Float64Array {
    const x = e / KNOT_M - 0.5;
    const y = n / KNOT_M - 0.5;
    const i = Math.floor(x);
    const j = Math.floor(y);
    const fx = x - i;
    const fy = y - j;
    const k = this.knots;
    this.knot(t, i, j, k, 0);
    this.knot(t, i + 1, j, k, KNOT_SLOTS);
    this.knot(t, i, j + 1, k, 2 * KNOT_SLOTS);
    this.knot(t, i + 1, j + 1, k, 3 * KNOT_SLOTS);
    for (let c = 0; c < slots; c++) {
      const a = k[c]! * (1 - fx) + k[KNOT_SLOTS + c]! * fx;
      const b = k[2 * KNOT_SLOTS + c]! * (1 - fx) + k[3 * KNOT_SLOTS + c]! * fx;
      out[c] = a * (1 - fy) + b * fy;
    }
    return out;
  }

  /** The surface at a point at time t (unfiltered unless a hull is given): what is drawn there. */
  surface(t: number, n: number, e: number, hull?: HullFilter): WaveSample {
    return sampleWaves(this.components, this.amplitudesAt(t, n, e, new Float64Array(N_WAVES)), t, n, e, hull);
  }

  /** The surface's height only (m), at time t: for drawing things that float on it. */
  heightAt(t: number, n: number, e: number): number {
    const amp = this.amplitudesAt(t, n, e, this.heightAmp);
    let h = 0;
    for (let i = 0; i < this.components.length; i++) {
      const a = amp[i]!;
      if (a < 1e-5) continue;
      const c = this.components[i]!;
      h += a * Math.sin(c.k * (c.dn * n + c.de * e) - c.omega * t + c.phase);
    }
    return h;
  }
  private readonly heightAmp = new Float64Array(N_WAVES);

  /**
   * The shader's constants: per component (dirX, dirZ, wavelength, phase) in Three.js axes (x = east, z = −north),
   * and ln(wavelength), with the indices of the swell components.
   */
  componentsForShader(): { comp: [number, number, number, number][]; lnL: number[] } {
    return {
      comp: this.components.map((c) => [c.de, -c.dn, c.wavelength, c.phase] as [number, number, number, number]),
      lnL: this.components.map((c) => c.lnL),
    };
  }
}

/** The GLSL constants and amplitude rule the water shader shares with `amplitudes` (keep the two in step). */
export const WAVE_GLSL_CONSTANTS = { WIND_BANDS, SWELL_COMPONENTS, N_WAVES, JONSWAP_GAMMA, SWELL_SHARE } as const;
