/**
 * When boats run (life.md 2.2 month, 2.3 hour, 2.4 weather, 8.3 per waterway, 8.6 season, 10.4 the night
 * flotilla). Pure functions, DOM-free.
 */
import { cityDraw } from '../../world/bridges/schedule.js';

/** Boats column of life.md 2.3, hours 0..23. */
export const HOUR_BOATS = Object.freeze([
  0.35, 0.5, 0.4, 0.2, 0.1, 0, 0, 0, 0, 0.05, 0.25, 0.5, 0.7, 0.85, 0.95, 1, 1, 1, 1, 0.95, 0.85, 0.7, 0.5, 0.4,
]);

/** Excursion boats row of life.md 2.2, months 1..12 (index 0 = January). */
export const MONTH_BOATS = Object.freeze([0, 0, 0, 0.15, 0.7, 1.0, 1.0, 0.95, 0.6, 0.3, 0.05, 0]);

/** Cumulative day of year at the start of each month (non-leap year). */
const MONTH_START = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];

/** Day of year (1..365) of a date. @param {number} month 1..12 @param {number} day 1..31 */
export function dayOfYear(month, day) {
  return MONTH_START[month - 1] + day;
}

/** Month 1..12 of a day of the year. */
export function monthOf(doy) {
  let m = 0;
  for (let i = 0; i < 12; i++) if (doy > MONTH_START[i]) m = i;
  return m + 1;
}

/** Navigation season (life.md 8.6): the Neva 10 April - 30 November, rivers and canals 20 April - 15 November. */
export const SEASON = Object.freeze({
  river: [dayOfYear(4, 10), dayOfYear(11, 30)],
  canal: [dayOfYear(4, 20), dayOfYear(11, 15)],
  /** hydrofoils: May to the end of September */
  meteor: [dayOfYear(5, 1), dayOfYear(9, 30)],
});

/**
 * Is a kind of water open to navigation on a day?
 * @param {'river'|'canal'|'meteor'} kind @param {number} doy 1..365
 */
export function inSeason(kind, doy) {
  const s = SEASON[kind];
  return doy >= s[0] && doy <= s[1];
}

/** Month factor of the boats, interpolated through the month so the season starts and ends smoothly. */
export function monthFactor(doy) {
  const m = monthOf(doy) - 1;
  const start = MONTH_START[m];
  const len = (m < 11 ? MONTH_START[m + 1] : 365) - start;
  const f = (doy - start - 0.5) / len; // 0..1 through the month
  // centre of the month carries its value; blend with the neighbour on each side
  const a = MONTH_BOATS[m];
  if (f < 0.5) {
    const b = MONTH_BOATS[(m + 11) % 12];
    return b + (a - b) * (0.5 + f);
  }
  const b = MONTH_BOATS[(m + 1) % 12];
  return a + (b - a) * (f - 0.5);
}

/** Hour factor (life.md 2.3), linear between the hours. @param {number} hours 0..24 */
export function hourFactor(hours) {
  const h = ((hours % 24) + 24) % 24;
  const i = Math.floor(h);
  const f = h - i;
  return HOUR_BOATS[i] * (1 - f) + HOUR_BOATS[(i + 1) % 24] * f;
}

/**
 * The wind that decides whether boats go out: the mean of the weather, not `env.windSpeed`, which carries the gusts
 * (up to twice the mean for half a minute at a time) and would empty the Neva at every one of them.
 * @param {{windSpeed?: number, wind?: {x: number, z: number}}} env @param {{windSpeed?: number}|null} [weather]
 */
export function steadyWind(env, weather) {
  if (weather && Number.isFinite(weather.windSpeed)) return weather.windSpeed;
  if (Number.isFinite(env.windSpeed)) return env.windSpeed;
  return env.wind ? Math.hypot(env.wind.x || 0, env.wind.z || 0) : 0;
}

/**
 * Weather factor (life.md 2.4) from the environment: rain 0..1 (0.3 drizzle, 0.6 rain, 0.9 shower), wind m/s,
 * fog density (0..1 visibility loss).
 * @param {{rain?: number, wind?: number, fog?: number, sun?: number}} w
 */
export function weatherFactor(w) {
  const rain = w.rain || 0;
  let f = 1;
  if (rain > 0.8) f = 0.3;
  else if (rain > 0.45) f = 0.6;
  else if (rain > 0.12) f = 0.8;
  else if ((w.sun || 0) > 0.6) f = 1.2;
  if ((w.wind || 0) >= 10) f = Math.min(f, 0.5);
  if ((w.fog || 0) > 0.5) f = Math.min(f, 0.7);
  return f;
}

/**
 * Boats per km of each waterway at factor 1 (life.md 8.3), the middle of each range.
 * The Neva figure is per km of the route between Trinity and Palace bridges (15-25 in view over ~1.5 km).
 */
export const PER_KM = Object.freeze({
  'Мойка': 7,
  'Зимняя канавка': 4,
  'Фонтанка': 4.5,
  'канал Грибоедова': 3,
  'Крюков канал': 2.5,
  'Нева': 14,
  'Большая Нева': 6,
  'Малая Нева': 2.5,
  'Большая Невка': 2.5,
  'Кронверкский пролив': 3,
  'Обводный канал': 0.3,
});

/**
 * How many boats should be under way per km of a waterway at a time.
 * @param {string} name waterway name @param {boolean} river the Neva and its arms
 * @param {{hours: number, doy: number, weather?: number, wind?: number}} when
 */
export function boatsPerKm(name, river, when) {
  const base = PER_KM[name] ?? (river ? 2 : 0.5);
  if (!inSeason(river ? 'river' : 'canal', when.doy)) return 0;
  const h = ((when.hours % 24) + 24) % 24;
  // after 23:00 the canals are empty; at night only the Neva ships (life.md 2.3, 8.4)
  if (!river && (h >= 23 || h < 9)) return 0;
  if (river && (when.wind || 0) > 14) return 0;
  return base * hourFactor(h) * monthFactor(when.doy) * (when.weather ?? 1);
}

/** The bridge the flotilla watches, and when it is there: hours before and after the leaves begin to rise. */
export const FLOTILLA = Object.freeze({ bridge: 'Дворцовый мост', from: 40 / 60, full: 14 / 60, until: 34 / 60, gone: 62 / 60 });

/** Hours from the moment Palace Bridge begins to rise (negative before it). @param {number} hours */
export function flotillaHours(hours) {
  const h = ((hours % 24) + 24) % 24;
  const t = h < 12 ? h : h - 24;
  return t - cityDraw().times[FLOTILLA.bridge][0][0];
}

/**
 * The night flotilla of life.md 10.4 / 8.4: excursion ships holding station either side of Palace Bridge from half an
 * hour before it opens and while the first ships of the convoy pass.
 * @param {number} hours @param {number} doy
 * @returns {number} 0..1: share of the full flotilla (30-60 ships) there now
 */
export function flotillaFactor(hours, doy) {
  if (!inSeason('river', doy)) return 0;
  const t = flotillaHours(hours);
  const up = smooth((t + FLOTILLA.from) / (FLOTILLA.from - FLOTILLA.full));
  const down = 1 - smooth((t - FLOTILLA.until) / (FLOTILLA.gone - FLOTILLA.until));
  return Math.max(0, Math.min(up, down)) * Math.min(1, monthFactor(doy) * 1.3 + 0.2);
}

/**
 * The convoys of river-sea ships (life.md 10.4, 8.2): up the river while Palace Bridge stands open the first time,
 * down to the sea the second time. `mark`: the first bridge they pass; `from`, `to`: hours they pass it.
 */
export const CONVOYS = Object.freeze([
  { lane: 'convoy-up', mark: 'Благовещенский мост', from: 1 + 29.5 / 60, to: 2 + 26 / 60 },
  { lane: 'convoy-down', mark: 'Литейный мост', from: 3 + 8 / 60, to: 4 + 12 / 60 },
]);

/** Hours at which each ship of a convoy passes its mark: 3-6 minutes apart (deterministic for a day). */
export function convoyTimes(c, doy, seed = 1) {
  const out = [];
  if (!inSeason('river', doy)) return out;
  let t = c.from;
  for (let k = 0; t < c.to; k++) {
    out.push(t);
    const u = Math.abs(Math.sin((k + 1) * 12.9898 + doy * 0.61 + seed * 7.13 + c.lane.length) * 43758.5453) % 1;
    t += (3 + 3 * u) / 60;
  }
  return out;
}

function smooth(x) {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
}

/**
 * The hydrofoils at the pier of the Palace Embankment: one leaves every 30 minutes 10:00-17:30, one comes back
 * between two departures (life.md 8.2).
 * @param {number} hours @param {number} doy @param {Object} [out] where to write it
 * @returns {{open: boolean, index: number, gone: number, toGo: number, inbound: boolean}} minutes since the last and
 *   to the next departure
 */
export function meteorTimes(hours, doy, out = {}) {
  const h = ((hours % 24) + 24) % 24;
  const m = (h - 10) * 60;
  const open = inSeason('meteor', doy) && m > -16 && m < 8 * 60;
  const index = Math.floor(m / 30);
  const gone = m - index * 30;
  const leaves = index >= 0 && index <= 15;
  out.open = open;
  out.index = index;
  out.gone = leaves ? gone : 99;
  out.toGo = index < 15 ? 30 - gone : 99;
  out.inbound = open && index >= 1 && gone > 7 && gone < 16;
  return out;
}

/** Catamarans to Kronstadt from the Palace Embankment (life.md 8.2), hours of the departures. */
export const CATAMARANS = Object.freeze([10 + 10 / 60, 11 + 40 / 60, 13 + 10 / 60, 14.75, 16 + 10 / 60, 17 + 40 / 60]);

/**
 * The catamarans at their pier, as `meteorTimes`: aboard for a quarter of an hour before each departure, and the one that
 * comes back from its hour at sea lies down about twenty minutes before the next.
 * @param {number} hours @param {number} doy @param {Object} [out]
 */
export function catamaranTimes(hours, doy, out = {}) {
  const h = ((hours % 24) + 24) % 24;
  let index = -1;
  for (let i = 0; i < CATAMARANS.length; i++) if (h >= CATAMARANS[i]) index = i;
  out.open = inSeason('meteor', doy) && h > 9.9 && h < 18.4;
  out.index = index;
  out.gone = index >= 0 ? (h - CATAMARANS[index]) * 60 : 99;
  out.toGo = index < CATAMARANS.length - 1 ? (CATAMARANS[index + 1] - h) * 60 : 99;
  out.inbound = out.open && index >= 0 && out.toGo > 17 && out.toGo < 30;
  return out;
}

/** Navy Day, the last Sunday of July (life.md 8.5): the grey ships lie in the Neva through the week before it. */
export const NAVY_DAYS = Object.freeze([dayOfYear(7, 20), dayOfYear(7, 26)]);

/** Groups of jet skis on the open river (life.md 8.1): the warm months, by day, in good weather. 0..1 */
export function jetFactor(hours, doy, weather = 1, wind = 0) {
  const m = monthOf(doy);
  if (m < 6 || m > 8 || weather < 0.85 || wind > 10) return 0;
  return hours >= 11.5 && hours < 21.5 ? 1 : 0;
}

/** Paddle boards on the canals: tours of 5-10 in the early morning of the warm months (life.md 8.3). */
export function supFactor(hours, doy) {
  const m = monthOf(doy);
  if (m < 6 || m > 8) return 0;
  return hours >= 5.8 && hours < 9 ? 4 : 0;
}

/**
 * Occupancy of the excursion boats (0..1): fuller in the afternoon and in good weather.
 * @param {number} hours @param {number} doy @param {number} weather factor
 */
export function occupancy(hours, doy, weather) {
  return Math.max(0.15, Math.min(0.95, 0.35 + 0.5 * hourFactor(hours) * monthFactor(doy) * Math.min(1.2, weather)));
}
