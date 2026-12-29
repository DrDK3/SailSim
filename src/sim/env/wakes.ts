/**
 * Boats' and vessels' wakes as the physics feels them (29 Dec 2026, water tranche 2): a ferry's or a RIB's wash
 * rocks and pushes a Squib that crosses it, as the waves of the sea do (src/sim/env/waves.ts), when the run's boats
 * feel the waves.
 *
 * Each vessel's track is kept as the points her stern passed, once a second of the run's time, for a minute. At a
 * point on the water her wake is the one formula the picture draws (src/render/wakeMap.ts, its wake waves): from the
 * track the age of the water there (how long since her stern passed), how far it lies off her track, and her speed
 * then, give transverse waves (2πU²/g long, following her) inside her Kelvin wedge and divergent waves along its
 * arms, as high as her size and speed make them, spreading and dying away astern. Each is taken as a local plane
 * wave for its slope, its water's orbital velocity and that velocity's change along the boat's path, so the boat
 * feels it as she feels a wave of the sea: averaged over her hull, its slope rolling her and its orbits pushing her.
 *
 * Deterministic: the tracks are recorded at fixed steps of the fleet, from the traffic's timetable and the boats'
 * own states, so a replay feels the same wakes. Sizes and timing are estimates (E), the same as the picture's.
 */
import type { NE } from '../boat/forces';
import { G } from '../units';
import type { WaveSample, HullFilter } from './waves';
import { planeWaveGain } from './waves';

/** The Kelvin wedge's half-angle, 19.47°: tan. */
export const KELVIN = Math.tan((19.47 * Math.PI) / 180);
/** How long a track is kept (s): by then her wake has died to under 2% (exp(−60/16)). */
export const WAKE_KEEP_S = 60;
/** How often the tracks are recorded (s of the run). */
export const WAKE_RECORD_S = 1;

/** A hull's wake: where it starts, how wide and high it is, and the speed at which it is full. */
export interface WakeHull {
  /** From her centre to her stern (m). */
  sternOffset: number;
  halfBeam: number;
  /** Her wake waves' height at full speed (m, the waves' amplitude). */
  waveHeight: number;
  /** The speed of her full wake (m/s). */
  fullSpeed: number;
  /** The widest her wake spreads either side of her track (m). */
  maxHalfWidth: number;
}

/** A Squib's (and the drawn trail's default). */
export const SQUIB_WAKE: WakeHull = { sternOffset: 2.55, halfBeam: 0.7, waveHeight: 0.05, fullSpeed: 2.6, maxHalfWidth: 28 };

/**
 * A vessel's wake (E, for the eye, from photographs): her stern half her length aft, her half-beam, waves about 0.6%
 * of her length high at her hull speed (Froude number 0.4; a planing RIB's lower), the arms spreading up to about her
 * own length and 20 m. A motor vessel's wash is full by about 3 m/s (6 kn) whatever her length: a ferry crossing at
 * 4 kn churns the water, though her hull speed is far above that.
 */
export function vesselWakeHull(kind: string, length: number, beam: number): WakeHull {
  const motor = kind !== 'yacht';
  const planing = kind === 'rib';
  return {
    sternOffset: length * 0.48,
    halfBeam: beam / 2,
    waveHeight: (planing ? 0.004 : 0.006) * length * (kind === 'paddle-steamer' ? 1.4 : 1),
    fullSpeed: Math.min(0.4 * Math.sqrt(G * length), motor ? 3 : 4.5),
    maxHalfWidth: Math.min(60, length + 20),
  };
}

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** The wake's half-width (m) where the water is `age` s old, her speed then `speed` (m/s): her beam, then the wedge. */
export function wakeHalfWidth(hull: WakeHull, speed: number, age: number): number {
  return Math.min(hull.maxHalfWidth, hull.halfBeam + speed * age * KELVIN);
}

/**
 * Her wake waves where the water is `age` s old, `lat` m off her track (either side), her speed then `speed`: each
 * train's amplitude (m) and phase (rad, η = a cos ψ). The picture's formula (src/render/wakeMap.ts HEIGHT_FRAGMENT),
 * less its limit to the waves its map can hold. Spreading as a ship's wake does with the distance astern (the
 * transverse waves as its inverse square root, the divergent waves along the arms as its inverse cube root: they
 * carry far), losing a little to the water as they go (an e-folding of 40 s, E), gone by WAKE_KEEP_S.
 */
export function wakeWaves(hull: WakeHull, age: number, lat: number, speed: number): { ampT: number; ampD: number; psiT: number; psiD: number; half: number } {
  const U = Math.max(speed, 0.05);
  const half = wakeHalfWidth(hull, speed, age);
  const e = Math.abs(lat) / Math.max(half, 1e-3);
  const ph = (G * age) / U;
  // cos(ph) and cos(1.35 ph − 10 e) as η = a cos ψ: ψ = −ph and −1.35 ph + 10 e.
  const out = { ampT: 0, ampD: 0, psiT: -ph, psiD: -1.35 * ph + 10 * e, half };
  if (e > 1) return out;
  const base = hull.waveHeight * smooth(0.3 * hull.fullSpeed, hull.fullSpeed, U) * smooth(0, 0.3, age) * Math.exp(-age / 40) * (1 - smooth(0.7 * WAKE_KEEP_S, WAKE_KEEP_S, age));
  const spread = 1 + (age * U) / (6 * (hull.halfBeam / 0.7));
  out.ampT = (base * 0.6 * (1 - smooth(0.45, 0.9, e))) / Math.sqrt(spread);
  out.ampD = (base * smooth(0.6, 0.92, e) * (1 - smooth(0.96, 1, e))) / Math.cbrt(spread);
  return out;
}

/** A vessel (or boat) whose wake is recorded: her centre, heading (rad, compass), speed over the ground (m/s). */
export interface WakeSource {
  id: string;
  n: number;
  e: number;
  heading: number;
  speed: number;
  hull: WakeHull;
}

interface TrackPoint {
  n: number;
  e: number;
  t: number;
  s: number;
}

interface Track {
  hull: WakeHull;
  /** Newest first. */
  pts: TrackPoint[];
  /** The track's box, grown by her widest wake. */
  nMin: number;
  nMax: number;
  eMin: number;
  eMax: number;
}

/** The wakes on the water: every vessel's track for the last minute, and the waves they leave there. */
export class WakeField {
  private readonly tracks = new Map<string, Track>();

  /** The vessels whose wakes are kept now. */
  get sources(): string[] {
    return [...this.tracks.keys()];
  }

  /** How many points a source's track holds (tests). */
  trackLength(id: string): number {
    return this.tracks.get(id)?.pts.length ?? 0;
  }

  /** Record where each source's stern is at time t (s); tracks not renewed for WAKE_KEEP_S are dropped. */
  record(t: number, sources: readonly WakeSource[]): void {
    for (const s of sources) {
      let tr = this.tracks.get(s.id);
      if (!tr) this.tracks.set(s.id, (tr = { hull: s.hull, pts: [], nMin: 0, nMax: 0, eMin: 0, eMax: 0 }));
      tr.hull = s.hull;
      const n = s.n - Math.cos(s.heading) * s.hull.sternOffset;
      const e = s.e - Math.sin(s.heading) * s.hull.sternOffset;
      const last = tr.pts[0];
      // A jump (a vessel that has come back into the run elsewhere): her old track goes.
      if (last && (Math.hypot(n - last.n, e - last.e) > Math.max(30, 3 * s.speed * (t - last.t)) || t <= last.t)) tr.pts.length = 0;
      tr.pts.unshift({ n, e, t, s: s.speed });
    }
    for (const [id, tr] of this.tracks) {
      while (tr.pts.length && t - tr.pts[tr.pts.length - 1]!.t > WAKE_KEEP_S) tr.pts.pop();
      if (!tr.pts.length) {
        this.tracks.delete(id);
        continue;
      }
      let nMin = Infinity;
      let nMax = -Infinity;
      let eMin = Infinity;
      let eMax = -Infinity;
      for (const p of tr.pts) {
        nMin = Math.min(nMin, p.n);
        nMax = Math.max(nMax, p.n);
        eMin = Math.min(eMin, p.e);
        eMax = Math.max(eMax, p.e);
      }
      const w = tr.hull.maxHalfWidth;
      tr.nMin = nMin - w;
      tr.nMax = nMax + w;
      tr.eMin = eMin - w;
      tr.eMax = eMax + w;
    }
  }

  /**
   * Add the wakes at (n, e) at time t to `out` (as waves.ts's sample: elevation, slope, the water's orbital velocity and
   * its change along `ground`, her velocity over the ground), averaged over the hull `hull`. Her own wake (`self`) is
   * left out. Returns whether any wake was there.
   */
  addAt(t: number, n: number, e: number, self: string | undefined, hull: HullFilter, ground: NE | undefined, out: WaveSample): boolean {
    let any = false;
    for (const [id, tr] of this.tracks) {
      if (id === self || tr.pts.length < 2) continue;
      if (n < tr.nMin || n > tr.nMax || e < tr.eMin || e > tr.eMax) continue;
      // The nearest point of her track (between two of its points; newest first).
      let best = Infinity;
      let bi = -1;
      let bu = 0;
      for (let i = 0; i + 1 < tr.pts.length; i++) {
        const a = tr.pts[i]!;
        const b = tr.pts[i + 1]!;
        const dn = a.n - b.n;
        const de = a.e - b.e;
        const l2 = dn * dn + de * de;
        // u: 0 at the older point, 1 at the newer.
        const u = l2 > 1e-9 ? ((n - b.n) * dn + (e - b.e) * de) / l2 : 0;
        // Ahead of her newest point, or astern of her oldest: not in this stretch's wake. Beyond a stretch's end by
        // more than a little (outside a bend's corner), the next stretch's.
        if ((i === 0 && u > 1) || (i + 2 === tr.pts.length && u < 0)) continue;
        const uc = Math.min(1, Math.max(0, u));
        if (Math.abs(u - uc) * Math.sqrt(l2) > 2) continue;
        const qn = b.n + dn * uc - n;
        const qe = b.e + de * uc - e;
        const d2 = qn * qn + qe * qe;
        if (d2 < best) {
          best = d2;
          bi = i;
          bu = uc;
        }
      }
      if (bi < 0) continue;
      const a = tr.pts[bi]!;
      const b = tr.pts[bi + 1]!;
      const dn = a.n - b.n;
      const de = a.e - b.e;
      const len = Math.hypot(dn, de);
      if (len < 1e-6) continue;
      // Along her track (the way she was going) and across it.
      const tn = dn / len;
      const te = de / len;
      const pn = b.n + dn * bu;
      const pe = b.e + de * bu;
      const lat = (e - pe) * tn - (n - pn) * te;
      const passed = b.t + (a.t - b.t) * bu;
      const speed = b.s + (a.s - b.s) * bu;
      const age = t - passed;
      if (age <= 0) continue;
      const w = wakeWaves(tr.hull, age, lat, speed);
      if (w.ampT + w.ampD < 1e-5) continue;
      any = true;
      const U = Math.max(speed, 0.05);
      const kT = G / (U * U);
      // Outward from her track, towards this point.
      const side = lat >= 0 ? 1 : -1;
      const on = -te * side;
      const oe = tn * side;
      if (w.ampT > 0) addPlane(out, w.ampT, w.psiT, kT * tn, kT * te, G / U, hull, ground);
      if (w.ampD > 0) {
        const kd = 10 / Math.max(w.half, 1e-3);
        addPlane(out, w.ampD, w.psiD, 1.35 * kT * tn + kd * on, 1.35 * kT * te + kd * oe, (1.35 * G) / U, hull, ground);
      }
    }
    return any;
  }
}

/**
 * One train η = a cos ψ, wave vector (kn, ke) and angular frequency ω, as a plane wave averaged over the hull: its
 * height, slope, the water's orbital velocity at half her draft, and that velocity's change along her path.
 */
function addPlane(out: WaveSample, a: number, psi: number, kn: number, ke: number, omega: number, hull: HullFilter, ground: NE | undefined): void {
  const k = Math.hypot(kn, ke);
  if (k < 1e-9) return;
  const g = a * planeWaveGain(kn, ke, hull);
  if (g < 1e-7) return;
  const c = Math.cos(psi);
  const s = Math.sin(psi);
  const dn = kn / k;
  const de = ke / k;
  out.eta += g * c;
  out.slopeN -= g * s * kn;
  out.slopeE -= g * s * ke;
  const gd = g * omega * Math.exp(-k * hull.draft * 0.5);
  out.velN += gd * c * dn;
  out.velE += gd * c * de;
  if (ground) {
    const du = -gd * s * (ground.n * kn + ground.e * ke);
    out.convN += du * dn;
    out.convE += du * de;
  }
}
