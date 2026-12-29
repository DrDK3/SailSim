/**
 * The sky's light from the physics of the air (29 Dec 2026, graphics tranche 3), after Hillaire (2020), "A Scalable
 * and Production Ready Sky and Atmosphere Rendering Technique" (Eurographics Symposium on Rendering), with
 * Bruneton and Neyret's (2008) parameterisation of the transmittance table:
 *
 * - The air is a shell 100 km thick round a 6360 km Earth: molecules scattering after Rayleigh (blue most), aerosols
 *   after Mie (white, mostly forwards), ozone absorbing (orange most, which keeps the zenith blue at dusk).
 * - **Transmittance** (how much light gets through from a point to space, by height and angle) and **multiple
 *   scattering** (the light scattered more than once, as an isotropic glow by height and sun angle) are tables made
 *   once per haze level.
 * - **The sky as seen from the camera** (by direction relative to the sun) is marched through the air from those
 *   tables whenever the sun moves or the weather changes, a few rows at a time.
 *
 * Sunrise and sunset follow: a low sun's light crosses so much air that its blue is scattered away (an orange sun,
 * a red horizon beneath it, the Earth's shadow rising opposite as a blue-grey band with pink above it).
 *
 * Haze is taken from the weather's visibility: aerosol extinction at sea level 3.912 / V less the air's own (the
 * Koschmieder relation), so a 40 km day has an aerosol optical depth of about 0.1, typical of a clear day; what a
 * hazier day has beyond that lies in a shallow layer over the sea (a 7 km day's optical depth about 0.3). Everything here is in kilometres. Pure arithmetic: no three.js (the sky's mesh is in
 * physicalSky.ts).
 */

export const R_GROUND = 6360;
export const R_TOP = 6460;
const H_RAYLEIGH = 8;
const H_MIE = 1.2;
/**
 * The haze of a hazy or misty day beyond a clear day's aerosols: a shallow layer over the sea (the marine boundary
 * layer's humid haze), so a 7 km day dims the sun to about two-thirds at noon rather than blotting out a low sun (E).
 */
const H_HAZE = 0.5;
/** Rayleigh scattering at sea level (per km, red, green, blue), Hillaire's values. */
export const RAYLEIGH = [5.802e-3, 13.558e-3, 33.1e-3] as const;
/** Ozone absorption at its peak (per km), in a layer 30 km thick about 25 km up. */
const OZONE = [0.65e-3, 1.881e-3, 0.085e-3] as const;
/** The aerosols' share of their extinction that is scattering (single-scattering albedo, E). */
const MIE_ALBEDO = 0.9;
const MIE_G = 0.8;
/** The sea and land's albedo seen from above (light thrown back up into the air; E). */
const GROUND_ALBEDO = 0.1;
/** Green light's Rayleigh extinction at sea level, taken from the visibility's extinction to leave the aerosols'. */
const AIR_EXT_GREEN = 0.0116;
/** The sun's angular radius (rad). */
export const SUN_RADIUS = 0.00465;

export const T_W = 256;
export const T_H = 64;
export const MS_N = 32;
export const SV_W = 96;
export const SV_H = 64;

/** Aerosol extinction at sea level (per km) for a horizontal visibility (m). */
export function mieExtinction(visibilityM: number): number {
  return Math.max(4.4e-3, 3.912 / Math.max(visibilityM / 1000, 0.3) - AIR_EXT_GREEN);
}
/** A clear day's aerosols at sea level (40 km visibility): those beyond are the shallow haze. */
const MIE_CLEAR = mieExtinction(40000);

/** The haze levels the tables are made for: aerosol extinctions a factor 1.6 apart, so the cache stays small. */
export function hazeLevel(visibilityM: number): number {
  const m = mieExtinction(visibilityM);
  return Math.round(Math.log(m / 4.4e-3) / Math.log(1.6));
}
export function hazeOfLevel(level: number): number {
  return 4.4e-3 * Math.pow(1.6, level);
}

/** Distance from radius r along cos-zenith mu to the top of the air. */
function toTop(r: number, mu: number): number {
  const disc = r * r * (mu * mu - 1) + R_TOP * R_TOP;
  return Math.max(0, -r * mu + Math.sqrt(Math.max(0, disc)));
}
/** Distance to the ground, or −1 if the ray misses it. */
function toGround(r: number, mu: number): number {
  if (mu >= 0) return -1;
  const disc = r * r * (mu * mu - 1) + R_GROUND * R_GROUND;
  if (disc < 0) return -1;
  return -r * mu - Math.sqrt(disc);
}

const H_TT = Math.sqrt(R_TOP * R_TOP - R_GROUND * R_GROUND);

/** The air's tables for one haze level. */
export class AtmosphereTables {
  readonly mieExt: number;
  readonly transmittance = new Float32Array(T_W * T_H * 3);
  readonly multiple = new Float32Array(MS_N * MS_N * 3);

  private readonly work: Generator<void, void, void>;
  private finished = false;

  /** With `incremental`, the tables are made by `step` a few rows at a time; otherwise at once. */
  private readonly mieBase: number;
  private readonly mieHaze: number;

  constructor(mieExt: number, incremental = false) {
    this.mieExt = mieExt;
    this.mieBase = Math.min(mieExt, MIE_CLEAR);
    this.mieHaze = Math.max(0, mieExt - MIE_CLEAR);
    this.work = this.rows();
    if (!incremental) this.step(Infinity);
  }

  get ready(): boolean {
    return this.finished;
  }

  /** Make up to `rows` rows of the tables (64 of transmittance, then 32 of multiple scattering); true when done. */
  step(rows: number): boolean {
    for (let k = 0; k < rows && !this.finished; k++) this.finished = !!this.work.next().done;
    return this.finished;
  }

  private *rows(): Generator<void, void, void> {
    for (let j = 0; j < T_H; j++) {
      this.transmittanceRow(j);
      yield;
    }
    for (let j = 0; j < MS_N; j++) {
      this.multipleRow(j);
      yield;
    }
  }

  /** Extinction at height h (km) into out[0..2]; returns the scattering coefficients too (rayleigh rgb, mie). */
  medium(h: number, ext: Float64Array, sca: Float64Array): void {
    const rr = Math.exp(-Math.max(0, h) / H_RAYLEIGH);
    const hh = Math.max(0, h);
    const ro = Math.max(0, 1 - Math.abs(h - 25) / 15);
    const me = this.mieBase * Math.exp(-hh / H_MIE) + this.mieHaze * Math.exp(-hh / H_HAZE);
    for (let c = 0; c < 3; c++) {
      ext[c] = RAYLEIGH[c]! * rr + me + OZONE[c]! * ro;
      sca[c] = RAYLEIGH[c]! * rr;
    }
    sca[3] = me * MIE_ALBEDO;
  }

  private readonly ext = new Float64Array(3);
  private readonly sca = new Float64Array(4);
  private readonly tr = new Float64Array(3);

  private transmittanceRow(j: number): void {
    const ext = this.ext;
    const sca = this.sca;
    const N = 30;
    {
      const rho = H_TT * ((j + 0.5) / T_H);
      const r = Math.sqrt(rho * rho + R_GROUND * R_GROUND);
      for (let i = 0; i < T_W; i++) {
        const dMin = R_TOP - r;
        const dMax = rho + H_TT;
        const d = dMin + ((i + 0.5) / T_W) * (dMax - dMin);
        const mu = d === 0 ? 1 : Math.min(1, Math.max(-1, (H_TT * H_TT - rho * rho - d * d) / (2 * r * d)));
        let t0 = 0;
        let t1 = 0;
        let t2 = 0;
        let tPrev = 0;
        for (let k = 0; k < N; k++) {
          // Steps crowded near the start, where the air (and a shallow haze) is densest.
          const tNext = d * ((k + 1) / N) ** 2;
          const dt = tNext - tPrev;
          const t = tPrev + 0.5 * dt;
          tPrev = tNext;
          const rt = Math.sqrt(t * t + 2 * r * mu * t + r * r);
          this.medium(rt - R_GROUND, ext, sca);
          t0 += ext[0]! * dt;
          t1 += ext[1]! * dt;
          t2 += ext[2]! * dt;
        }
        const o = (j * T_W + i) * 3;
        this.transmittance[o] = Math.exp(-t0);
        this.transmittance[o + 1] = Math.exp(-t1);
        this.transmittance[o + 2] = Math.exp(-t2);
      }
    }
  }

  /** Transmittance from radius r along cos-zenith mu to space (the ray must not meet the ground), into out. */
  transmittanceAt(r: number, mu: number, out: Float64Array): void {
    const rho = Math.sqrt(Math.max(0, r * r - R_GROUND * R_GROUND));
    const d = toTop(r, mu);
    const dMin = R_TOP - r;
    const dMax = rho + H_TT;
    const xMu = (d - dMin) / Math.max(dMax - dMin, 1e-9);
    const xR = rho / H_TT;
    bilinear(this.transmittance, T_W, T_H, xMu, xR, out);
  }

  /** Light that reaches radius r from a sun at cos-zenith muS: transmittance, or 0 in the Earth's shadow. */
  sunlightAt(r: number, muS: number, out: Float64Array): void {
    if (toGround(r, muS) >= 0) {
      out[0] = out[1] = out[2] = 0;
      return;
    }
    this.transmittanceAt(r, muS, out);
  }

  /** The multiple-scattering glow (per unit scattering) at radius r for a sun at cos-zenith muS, into out. */
  multipleAt(r: number, muS: number, out: Float64Array): void {
    bilinear(this.multiple, MS_N, MS_N, (muS + 1) / 2, (r - R_GROUND) / (R_TOP - R_GROUND), out);
  }

  private multipleRow(j: number): void {
    const ext = this.ext;
    const sca = this.sca;
    const tr = this.tr;
    const dirs = MS_DIRS;
    const DIRS = dirs.length;
    const STEPS = 16;
    {
      const h = Math.max(0.01, ((j + 0.5) / MS_N) * (R_TOP - R_GROUND));
      const r = R_GROUND + h;
      for (let i = 0; i < MS_N; i++) {
        const muS = ((i + 0.5) / MS_N) * 2 - 1;
        const sun: [number, number, number] = [Math.sqrt(1 - muS * muS), 0, muS];
        const L = new Float64Array(3);
        const F = new Float64Array(3);
        for (const dir of dirs) {
          const mu = dir[2];
          const g = toGround(r, mu);
          const tMax = g >= 0 ? g : toTop(r, mu);
          const thr = Float64Array.of(1, 1, 1);
          let tPrev = 0;
          for (let k = 0; k < STEPS; k++) {
            const tNext = tMax * ((k + 1) / STEPS) ** 2;
            const dt = tNext - tPrev;
            const t = tPrev + 0.5 * dt;
            tPrev = tNext;
            const px = dir[0] * t;
            const py = dir[1] * t;
            const pz = r + dir[2] * t;
            const rt = Math.sqrt(px * px + py * py + pz * pz);
            const muSt = (px * sun[0] + pz * sun[2]) / rt;
            this.medium(rt - R_GROUND, ext, sca);
            this.sunlightAt(rt, muSt, tr);
            for (let c = 0; c < 3; c++) {
              const e = Math.max(ext[c]!, 1e-9);
              const s = sca[c]! + sca[3]!;
              const stepT = Math.exp(-e * dt);
              // Integrated over the step (Hillaire's energy-conserving form), isotropic phase 1/4π.
              const integ = (thr[c]! * (1 - stepT)) / e;
              L[c] = L[c]! + (integ * s * tr[c]!) / (4 * Math.PI);
              F[c] = F[c]! + integ * s;
              thr[c] = thr[c]! * stepT;
            }
          }
          if (g >= 0) {
            // The ground's light thrown back up (Lambertian).
            const gx = dir[0] * g;
            const gy = dir[1] * g;
            const gz = r + dir[2] * g;
            const rg = Math.sqrt(gx * gx + gy * gy + gz * gz);
            const muG = (gx * sun[0] + gz * sun[2]) / rg;
            this.sunlightAt(rg, muG, tr);
            for (let c = 0; c < 3; c++) L[c] = L[c]! + (thr[c]! * tr[c]! * Math.max(0, muG) * GROUND_ALBEDO) / Math.PI;
          }
        }
        const o = (j * MS_N + i) * 3;
        for (let c = 0; c < 3; c++) {
          // Over the sphere with the isotropic phase: (1/4π) Σ (4π/N) = Σ / N.
          const l2 = L[c]! / DIRS;
          const f = F[c]! / DIRS;
          this.multiple[o + c] = l2 / (1 - Math.min(f, 0.99));
        }
      }
    }
  }
}

/** Directions spread evenly over the sphere (a Fibonacci lattice) for the multiple-scattering table. */
const MS_DIRS: [number, number, number][] = [];
for (let k = 0; k < 36; k++) {
  const z = 1 - (2 * (k + 0.5)) / 36;
  const s = Math.sqrt(1 - z * z);
  const a = k * Math.PI * (3 - Math.sqrt(5));
  MS_DIRS.push([s * Math.cos(a), s * Math.sin(a), z]);
}

/** Bilinear sample of an RGB table (x, y in 0 … 1, texel centres at (i + 0.5) / n). */
function bilinear(tab: Float32Array, w: number, h: number, x: number, y: number, out: Float64Array): void {
  const fx = Math.min(w - 1, Math.max(0, x * w - 0.5));
  const fy = Math.min(h - 1, Math.max(0, y * h - 0.5));
  const i0 = Math.floor(fx);
  const j0 = Math.floor(fy);
  const i1 = Math.min(w - 1, i0 + 1);
  const j1 = Math.min(h - 1, j0 + 1);
  const ax = fx - i0;
  const ay = fy - j0;
  for (let c = 0; c < 3; c++) {
    const a = tab[(j0 * w + i0) * 3 + c]!;
    const b = tab[(j0 * w + i1) * 3 + c]!;
    const d = tab[(j1 * w + i0) * 3 + c]!;
    const e = tab[(j1 * w + i1) * 3 + c]!;
    out[c] = (a + (b - a) * ax) * (1 - ay) + (d + (e - d) * ax) * ay;
  }
}

const PHASE_R = 3 / (16 * Math.PI);
const phaseMie = (cos: number) => {
  const g2 = MIE_G * MIE_G;
  return ((3 / (8 * Math.PI)) * (1 - g2) * (1 + cos * cos)) / ((2 + g2) * Math.pow(1 + g2 - 2 * MIE_G * cos, 1.5));
};

/**
 * The sky-view table's mapping: u = √(azimuth from the sun / π) (more texels near the sun, where the aerosols'
 * glow is), v from the elevation, squared about the horizon (more texels near it, where the colour changes fastest).
 */
export function horizonAngle(heightKm: number): number {
  const r = R_GROUND + Math.max(heightKm, 0.001);
  return -Math.acos(Math.min(1, R_GROUND / r));
}
export function elevationOfV(v: number, horizon: number): number {
  const s = 2 * v - 1;
  return s >= 0 ? horizon + s * s * (Math.PI / 2 - horizon) : horizon - s * s * (Math.PI / 2 + horizon);
}
export function vOfElevation(el: number, horizon: number): number {
  const s = el >= horizon ? Math.sqrt((el - horizon) / (Math.PI / 2 - horizon)) : -Math.sqrt((horizon - el) / (Math.PI / 2 + horizon));
  return (s + 1) / 2;
}

/**
 * The sky's radiance seen from height h (km) in direction (elevation, azimuth from the sun, rad), for a sun at
 * elevation sunEl, as a fraction of the sun's illuminance (per steradian), into out. 32 steps through the air.
 */
export function skyRadiance(tables: AtmosphereTables, heightKm: number, sunEl: number, el: number, az: number, out: Float64Array, work = new SkyWork()): void {
  const r0 = R_GROUND + Math.max(heightKm, 0.001);
  const ce = Math.cos(el);
  const dx = ce * Math.cos(az);
  const dy = ce * Math.sin(az);
  const dz = Math.sin(el);
  const sx = Math.cos(sunEl);
  const sz = Math.sin(sunEl);
  const cosT = dx * sx + dz * sz;
  const pr = PHASE_R * (1 + cosT * cosT);
  const pm = phaseMie(cosT);
  const g = toGround(r0, dz);
  const tMax = Math.min(g >= 0 ? g : toTop(r0, dz), 1200);
  const STEPS = 32;
  const { ext, sca, tr, ms } = work;
  let t0 = 1;
  let t1 = 1;
  let t2 = 1;
  let l0 = 0;
  let l1 = 0;
  let l2 = 0;
  let tPrev = 0;
  for (let k = 0; k < STEPS; k++) {
    // More steps near the camera, where the air is densest.
    const f = (k + 1) / STEPS;
    const tNext = tMax * f * f;
    const dt = tNext - tPrev;
    const t = tPrev + 0.5 * dt;
    tPrev = tNext;
    const px = dx * t;
    const py = dy * t;
    const pz = r0 + dz * t;
    const rt = Math.sqrt(px * px + py * py + pz * pz);
    const muS = (px * sx + pz * sz) / rt;
    tables.medium(rt - R_GROUND, ext, sca);
    tables.sunlightAt(rt, muS, tr);
    tables.multipleAt(rt, muS, ms);
    const m = sca[3]!;
    for (let c = 0; c < 3; c++) {
      const e = Math.max(ext[c]!, 1e-9);
      const s = sca[c]! * (pr * tr[c]! + ms[c]!) + m * (pm * tr[c]! + ms[c]!);
      const stepT = Math.exp(-e * dt);
      const thr = c === 0 ? t0 : c === 1 ? t1 : t2;
      const add = (thr * s * (1 - stepT)) / e;
      if (c === 0) {
        l0 += add;
        t0 *= stepT;
      } else if (c === 1) {
        l1 += add;
        t1 *= stepT;
      } else {
        l2 += add;
        t2 *= stepT;
      }
    }
  }
  out[0] = l0;
  out[1] = l1;
  out[2] = l2;
}

/** Scratch arrays for skyRadiance (one per caller, so no allocation per sample). */
export class SkyWork {
  readonly ext = new Float64Array(3);
  readonly sca = new Float64Array(4);
  readonly tr = new Float64Array(3);
  readonly ms = new Float64Array(3);
}

/** The sun's light at the camera (transmittance through the air towards it), into out; 0 below the horizon. */
export function sunTransmittance(tables: AtmosphereTables, heightKm: number, sunEl: number, out: Float64Array): Float64Array {
  tables.sunlightAt(R_GROUND + Math.max(heightKm, 0.001), Math.sin(sunEl), out);
  return out;
}

/**
 * The sky-view table (SV_W × SV_H, RGB radiance as a fraction of the sun's illuminance), made a few rows at a time:
 * `begin` a new table, `step` until it returns true.
 */
export class SkyViewBuilder {
  readonly data = new Float32Array(SV_W * SV_H * 3);
  private row = SV_H;
  private tables?: AtmosphereTables;
  private sunEl = 0;
  private height = 0;
  private readonly work = new SkyWork();
  private readonly px = new Float64Array(3);

  begin(tables: AtmosphereTables, heightKm: number, sunEl: number): void {
    this.tables = tables;
    this.height = heightKm;
    this.sunEl = sunEl;
    this.row = 0;
  }

  get busy(): boolean {
    return this.row < SV_H;
  }

  /** Make up to `rows` rows; true when the table is complete. */
  step(rows: number): boolean {
    if (!this.tables) return false;
    const hz = horizonAngle(this.height);
    const end = Math.min(SV_H, this.row + rows);
    for (let j = this.row; j < end; j++) {
      const el = elevationOfV((j + 0.5) / SV_H, hz);
      for (let i = 0; i < SV_W; i++) {
        const u = (i + 0.5) / SV_W;
        skyRadiance(this.tables, this.height, this.sunEl, el, u * u * Math.PI, this.px, this.work);
        const o = (j * SV_W + i) * 3;
        this.data[o] = this.px[0]!;
        this.data[o + 1] = this.px[1]!;
        this.data[o + 2] = this.px[2]!;
      }
    }
    this.row = end;
    return this.row >= SV_H;
  }
}
