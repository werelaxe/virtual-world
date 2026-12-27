/**
 * The weather right now (`WeatherModel`): turns the calendar (or a pinned state) into the values the world
 * shows, and carries the things that have a memory: how wet the ground is, how much snow lies, how fresh the
 * snow on the roadway and on the pavements still is (docs/style/life.md §9.7-§9.9).
 *
 * Two layers:
 * - `truth`: what the mode and the simulated time give. In the calendar mode the remembered values are
 *   integrated over the past (60 hours of rain and drying) whenever the clock jumps, and step by step while it
 *   runs, so a date and an hour always give the same ground. A pinned state has its steady values.
 * - the fields of the model itself (`cloud`, `rain`, `wetness`, ...): the truth, eased over a few seconds of
 *   real time, so that switching the mode in the menu rolls the weather in instead of cutting to it.
 *
 * No three.js, no DOM.
 */
import { LOOKS, makeSample, monthOf, noise1 as hashNoise, sunshineOf, YEAR_HOURS } from './calendar.js';
import { DEG2RAD } from '../../core/geo.js';
import { theCity } from '../../cities/index.js';

/** Modes: the calendar, hands off (the sky's own settings rule), or a pinned look of `LOOKS`. */
export const MODES = Object.freeze(['auto', 'sky', ...Object.keys(LOOKS)]);

/** Depth of snow (cm) at which up-facing surfaces are fully white. */
const FULL_COVER_CM = 2.5;
/** Hours of history that the ground remembers (several drying time constants of a cold wet autumn). */
const HISTORY_HOURS = 60;
const HISTORY_STEP = 1 / 12;

const sstep = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));

/** Share of up-facing undisturbed surfaces that is white, for a snow depth in cm. */
export function snowCoverOf(depthCm) {
  return sstep((depthCm - 0.15) / (FULL_COVER_CM - 0.15));
}

/**
 * Hours for wet ground to lose 63 % of its water (§9.8): 40 minutes in sun above 15 °C, 2.5 hours under a
 * summer overcast, 10-12 hours in autumn and in a winter thaw, a third longer at night; in frost the film
 * freezes, is sanded or sublimes over 7-12 hours.
 * @param {number} temp °C @param {number} sunshine direct sun 0..1 @param {number} sunAltitude radians
 * @param {number} wind m/s
 */
export function dryingHours(temp, sunshine, sunAltitude, wind) {
  let base;
  if (temp >= 16) base = 2.5;
  else if (temp >= 10) base = 10 - (temp - 10) * (7.5 / 6);
  else if (temp > 0) base = 10 + (10 - temp) * 0.2;
  else base = 12 - 5 * sstep(-temp / 6); // a wet film freezes and is sanded, or sublimes in dry frost
  const direct = sunshine * sstep((sunAltitude / DEG2RAD - 2) / 13);
  // no sun: the damp air of the night and of the dark months dries nothing quickly
  const night = sunAltitude < 0 ? 1.35 : 1;
  return (base * night * (1 - 0.73 * direct)) / (1 + 0.05 * wind);
}

/**
 * How wet the roadway is kept by lying snow: melt water in a thaw (0.85), salted slush down to about -3 °C
 * (§9.7: 0.6), nearly dry in hard frost. In the mild days of spring the last snow lies in yards, parks and
 * heaps only: the cleared streets dry above about 7 °C.
 * @param {number} temp °C
 */
export function slushWetness(temp) {
  if (temp > 0.3) return 0.85 * (1 - sstep((temp - 3) / 4));
  return 0.6 - 0.5 * sstep((-temp - 1) / 5);
}

/**
 * Dampness that a grey, raw day keeps on the ground without any rain: up to 0.38 under a closed cloud deck
 * between -1 and +8 °C (humidity 80-96 % in winter, §9.5), nothing in sun, in summer or in frost.
 * @param {{cloud: number, temp: number, sunshine: number}} s
 */
export function dampFloor(s) {
  const grey = sstep((s.cloud - 0.85) / 0.13) * (1 - s.sunshine);
  const raw = sstep((9 - s.temp) / 4) * sstep((s.temp + 1.5) / 1.5);
  return 0.38 * grey * raw;
}

/**
 * The remembered state of the ground.
 * @typedef {Object} GroundMemory
 * @property {number} wetness 0..1
 * @property {number} road fresh snow on the roadway 0..1 (white for an hour or three, then slush)
 * @property {number} pave fresh snow on pavements 0..1 (white for a day, then trodden grey)
 */

/**
 * Advance the remembered ground state.
 * @param {GroundMemory} g updated in place
 * @param {import('./calendar.js').WeatherSample} s the weather during the step
 * @param {number} sunAltitude radians
 * @param {number} depthCm lying snow
 * @param {number} hour clock hour 0..24 (traffic)
 * @param {number} dtHours
 */
export function stepGround(g, s, sunAltitude, depthCm, hour, dtHours) {
  const cover = snowCoverOf(depthCm);
  // Wetting (§9.7: drizzle reaches 0.7 in 20 minutes, rain 1.0 in 5, a shower in 1) and drying (§9.8).
  let w = g.wetness;
  const target = s.wetTarget;
  if (target > w + 1e-4) {
    const tau = Math.max(0.5, s.wetMinutes) / 180; // hours; three time constants to arrive
    w += (target - w) * (1 - Math.exp(-dtHours / tau));
  } else {
    const tau = dryingHours(s.temp, s.sunshine, sunAltitude, s.windSpeed);
    w = target + (w - target) * Math.exp(-dtHours / tau);
    if (w < 0.02) w = Math.max(target, 0);
  }
  // Under snow the roadway is salted and wet (§9.7: 0.6); in a thaw melt water is everywhere; hard frost dries it.
  // Under the low grey cloud of the cold months the air is saturated and nothing dries: the asphalt stays damp
  // (life.md §14.20: "for half the year the asphalt is wet").
  // The last thin snow of spring lies in yards and heaps, off the cleared streets: no slush from it.
  const slush = cover * slushWetness(s.temp) * sstep((depthCm - 4) / 10);
  const floor = Math.max(slush, dampFloor(s));
  if (w < floor) w += (floor - w) * (1 - Math.exp(-dtHours / 0.4));
  g.wetness = w > 1 ? 1 : w;

  // Fresh snow where people and cars go (§9.9). Wet snow vanishes on the roadway and lies thin on pavements.
  const dry = s.rain < 0.02 && s.temp < 0.8;
  const traffic = sstep((hour - 5.5) / 2.5) * (1 - sstep((hour - 22) / 2)); // 0 at night, 1 by day
  const thaw = s.temp > 0.5 ? 1 + (s.temp - 0.5) * 0.6 : 1;
  const roadTau = (2.6 - 1.7 * traffic) / thaw;
  const paveTau = (20 - 15 * traffic) / thaw; // half a day under few feet, some hours under the crowds of the day
  const roadGain = dry ? s.snow * 5 : 0;
  const paveGain = s.snow * (dry ? 4 : 1.2);
  g.road += roadGain * dtHours * (1 - g.road) - g.road * (1 - Math.exp(-dtHours / roadTau));
  g.pave += paveGain * dtHours * (1 - g.pave) - g.pave * (1 - Math.exp(-dtHours / paveTau));
  g.road = g.road < 0.003 ? 0 : g.road > 1 ? 1 : g.road;
  g.pave = g.pave < 0.003 ? 0 : g.pave > 1 ? 1 : g.pave;
  // No lying snow, no fresh snow either.
  if (cover <= 0 && s.snow <= 0) {
    g.road *= Math.exp(-dtHours / 0.3);
    g.pave *= Math.exp(-dtHours / 0.5);
  }
}

/**
 * The steady sample of a pinned look.
 * @param {string} look key of `LOOKS`
 * @param {number} t time of the year, for the temperature of the season
 * @param {import('./calendar.js').WeatherSample} [out]
 */
export function lookSample(look, t, out = makeSample()) {
  const L = LOOKS[look] || LOOKS.clear;
  out.state = L.state;
  out.look = LOOKS[look] ? look : 'clear';
  out.index = -1;
  out.cloud = (L.cloud[0] + L.cloud[1]) / 2;
  out.dark = L.dark;
  out.rain = L.rain;
  out.snow = L.snow;
  out.fogDensity = 1.98 / Math.sqrt(L.vis[0] * L.vis[1]);
  out.thunder = look === 'shower' ? 1 : 0;
  out.wetTarget = L.wet;
  out.wetMinutes = L.wetMin;
  out.sunshine = sunshineOf(out.cloud);
  const season = theCity().climate.tempMean[monthOf(t)];
  out.temp = Math.min(L.tmax, Math.max(L.tmin, season));
  // Wet weather comes from the gulf; a clear day has a light northerly.
  out.windFrom = L.rain > 0 || L.snow > 0 || L.state === 'overcast' ? 255 : 320;
  out.windSpeed = L.wind;
  return out;
}

/**
 * Gusts (§9.6: 1.5 to 2 times the mean, a few seconds long): a factor on the mean wind speed and a small
 * swing of its direction, both smooth functions of real time.
 * @param {number} seconds real time
 * @param {{factor: number, swing: number}} [out] swing in degrees
 */
export function gustAt(seconds, out = { factor: 1, swing: 0 }) {
  const slow = hashNoise(seconds / 23, 71);
  const burst = sstep((hashNoise(seconds / 6.1, 11) * 0.7 + hashNoise(seconds / 1.9, 23) * 0.3 - 0.52) / 0.3);
  out.factor = 0.72 + 0.3 * slow + burst * (0.75 + 0.35 * hashNoise(seconds / 31, 5));
  out.swing = (hashNoise(seconds / 9.3, 41) - 0.5) * 30 * (0.4 + 0.6 * burst);
  return out;
}

/** Rows of life.md §2.4: residents, tourists, sitting, cars, car speed, boats. */
const POP_ROWS = [
  [0.9, 0.75, 0.3, 1.05, 1, 0.8], // drizzle
  [0.8, 0.55, 0.05, 1.1, 1, 0.6], // steady rain
  [0.4, 0.25, 0, 1.1, 0.8, 0.3], // shower
  [0.9, 0.8, 0.1, 0.9, 0.7, 0], // snowfall
  [1.0, 0.9, 0.8, 1.0, 0.85, 0.7], // fog
  [0.9, 0.7, 0.3, 1.0, 1, 0.5], // strong wind
  [0.8, 0.5, 0.02, 1.0, 1, 1], // hard frost
  [1.1, 1.3, 1.5, 1.0, 1, 1.2], // a fine warm day
];
const POP_KEYS = ['residents', 'tourists', 'sitting', 'cars', 'carSpeed', 'boats'];
const _popWeights = new Float64Array(POP_ROWS.length);

/**
 * Population factors of life.md §2.4 for the weather right now: multipliers for residents, tourists, people
 * sitting and standing, cars, car speed and boats. The rows of the table are blended, not switched.
 * @param {{rain: number, snow: number, fogDensity: number, temp: number, windSpeed: number, sunshine: number}} w
 * @param {Object} [out]
 */
export function populationFactors(w, out = {}) {
  const snowing = sstep(w.snow / 0.3);
  const rain = snowing > 0.5 ? 0 : w.rain;
  const k = _popWeights;
  // drizzle 0.15, rain 0.5, shower 1.0: three rows, each fading into the next
  k[0] = sstep(rain / 0.12) * (1 - sstep((rain - 0.2) / 0.25));
  k[1] = sstep((rain - 0.2) / 0.25) * (1 - sstep((rain - 0.6) / 0.3));
  k[2] = sstep((rain - 0.6) / 0.3);
  k[3] = snowing;
  k[4] = sstep((w.fogDensity - 0.0012) / 0.003);
  k[5] = sstep((w.windSpeed - 8) / 4);
  k[6] = sstep((-10 - w.temp) / 5);
  k[7] = sstep((w.temp - 13) / 4) * w.sunshine * (1 - sstep(rain / 0.05)) * (1 - snowing) * (1 - sstep((w.windSpeed - 5) / 3));
  for (let j = 0; j < POP_KEYS.length; j++) {
    let v = 1;
    for (let i = 0; i < POP_ROWS.length; i++) v *= 1 + (POP_ROWS[i][j] - 1) * k[i];
    out[POP_KEYS[j]] = v;
  }
  return out;
}

export class WeatherModel {
  /** @param {import('./calendar.js').WeatherCalendar} calendar */
  constructor(calendar) {
    this.calendar = calendar;
    /** `'auto'`, `'sky'` or a key of `LOOKS`. */
    this.mode = 'auto';
    /** Simulated time, hours since 1 January. */
    this.t = 0;
    /** What the weather is heading for: the calendar's sample or the pinned look. */
    this.truth = makeSample();
    /** @type {GroundMemory} */
    this.ground = { wetness: 0, road: 0, pave: 0 };
    /** Lying snow of the truth, cm. */
    this.truthDepth = 0;

    // The shown values.
    this.state = 'clear';
    this.look = 'clear';
    this.cloud = 0.3;
    this.dark = 0;
    this.rain = 0;
    this.snow = 0;
    this.fogDensity = 0.00012;
    this.temp = 10;
    this.windFrom = 270;
    this.windSpeed = 2;
    this.thunder = 0;
    this.sunshine = 1;
    this.wetness = 0;
    this.snowDepth = 0;
    this.snowCover = 0;
    this.roadSnow = 0;
    this.paveSnow = 0;
    /** 0..1: it thaws and snow lies (drips, slush, running drainpipes). */
    this.thaw = 0;
    /** Overrides for screenshots and tests: a number 0..1 replaces the remembered value, null leaves it. */
    this.wetOverride = null;
    this.snowOverride = null;

    this._valid = false;
    this._s = makeSample();
  }

  /**
   * Put the model at a mode and a time without easing (start, screenshots, tests).
   * @param {string} mode @param {number} t
   */
  reset(mode, t) {
    this._settle(mode, t);
    this._show(1e9);
    this._valid = true;
  }

  /**
   * Advance the model.
   * @param {number} dt real seconds since the last call
   * @param {string} mode
   * @param {number} t simulated time, hours since 1 January
   */
  update(dt, mode, t) {
    if (!this._valid) {
      this.reset(mode, t);
      return;
    }
    t = ((t % YEAR_HOURS) + YEAR_HOURS) % YEAR_HOURS;
    let step = t - this.t;
    if (step < -YEAR_HOURS / 2) step += YEAR_HOURS; // the year turned over
    if (mode !== this.mode || step < -1e-6 || step > 0.5) {
      // Another mode or a jump of the clock: a new truth; the shown values ease towards it.
      this._settle(mode, t);
    } else {
      this.t = t;
      this._truthAt(mode, t);
      if (mode === 'auto') {
        this.truthDepth = this.calendar.snowDepthAt(t);
        if (step > 0) stepGround(this.ground, this.truth, this.calendar.sunAltitude(t), this.truthDepth, t % 24, step);
      }
    }
    this._show(dt);
  }

  /** The calendar's weather `hours` from now (for forecasts and for agents that plan ahead). */
  forecast(hours, out = makeSample()) {
    if (this.mode === 'auto') return this.calendar.sample(this.t + hours, out);
    return Object.assign(out, this.truth);
  }

  _truthAt(mode, t) {
    if (mode === 'auto') this.calendar.sample(t, this.truth);
    else lookSample(mode === 'sky' ? 'clear' : mode, t, this.truth);
  }

  _settle(mode, t) {
    t = ((t % YEAR_HOURS) + YEAR_HOURS) % YEAR_HOURS;
    this.mode = mode;
    this.t = t;
    const cal = this.calendar;
    const g = this.ground;
    if (mode === 'auto') {
      // Replay the last days: the ground remembers rain for many hours.
      g.wetness = 0;
      g.road = 0;
      g.pave = 0;
      const s = this._s;
      for (let h = HISTORY_HOURS; h > 0; h -= HISTORY_STEP) {
        const th = t - h + HISTORY_STEP / 2;
        cal.sample(th, s);
        stepGround(g, s, cal.sunAltitude(th), cal.snowDepthAt(th), (((th % 24) + 24) % 24), HISTORY_STEP);
      }
      this._truthAt(mode, t);
      this.truthDepth = cal.snowDepthAt(t);
      return;
    }
    this._truthAt(mode, t);
    const s = this.truth;
    // A pinned state has lasted long enough for the ground to show it.
    const seasonal = mode === 'sky' ? 0 : cal.snowDepthAt(t);
    let depth = seasonal;
    if (s.snow > 0) depth = Math.max(depth, s.rain > 0.02 ? 1.2 : 6 + 8 * s.snow);
    else if (s.rain > 0.3 || s.temp > 3) depth = Math.min(depth, s.rain > 0.3 ? depth * 0.5 : depth);
    this.truthDepth = depth;
    const cover = snowCoverOf(depth);
    const dry = s.rain < 0.02 && s.temp < 0.8;
    g.wetness = Math.max(s.wetTarget, cover * slushWetness(s.temp) * sstep((depth - 4) / 10), dampFloor(s));
    // fresh snow on the roadway: the balance of stepGround between the fall and the traffic of the hour
    const hour = ((t % 24) + 24) % 24;
    const traffic = sstep((hour - 5.5) / 2.5) * (1 - sstep((hour - 22) / 2));
    const gain = s.snow * 5;
    g.road = s.snow > 0 && dry ? gain / (gain + 1 / (2.6 - 1.7 * traffic)) : 0;
    g.pave = s.snow > 0 ? (dry ? 1 : 0.5) : cover * 0.15;
  }

  _show(dt) {
    const s = this.truth;
    const k = 1 - Math.exp(-dt / 3);
    const kSlow = 1 - Math.exp(-dt / 6);
    this.state = s.state;
    this.look = s.look;
    this.cloud += (s.cloud - this.cloud) * k;
    this.dark += (s.dark - this.dark) * k;
    this.rain += (s.rain - this.rain) * k;
    this.snow += (s.snow - this.snow) * k;
    this.thunder += (s.thunder - this.thunder) * k;
    this.sunshine += (s.sunshine - this.sunshine) * k;
    this.temp += (s.temp - this.temp) * k;
    // fog in the logarithm: visibility falls evenly
    this.fogDensity = Math.exp(Math.log(this.fogDensity) + (Math.log(s.fogDensity) - Math.log(this.fogDensity)) * k);
    this.windSpeed += (s.windSpeed - this.windSpeed) * k;
    const turn = ((((s.windFrom - this.windFrom) % 360) + 540) % 360) - 180;
    this.windFrom = (((this.windFrom + turn * k) % 360) + 360) % 360;
    if (this.rain < 1e-4) this.rain = 0;
    if (this.snow < 1e-4) this.snow = 0;

    const g = this.ground;
    const depth = this.snowOverride !== null ? this.snowOverride * 8 : this.truthDepth;
    const wet = this.wetOverride !== null ? this.wetOverride : g.wetness;
    this.snowDepth += (depth - this.snowDepth) * kSlow;
    this.snowCover = snowCoverOf(this.snowDepth);
    this.wetness += (wet - this.wetness) * kSlow;
    this.roadSnow += (g.road - this.roadSnow) * kSlow;
    this.paveSnow += (g.pave - this.paveSnow) * kSlow;
    if (this.wetness < 1e-3) this.wetness = 0;
    this.thaw = this.snowCover * sstep(this.temp / 2);
  }
}
