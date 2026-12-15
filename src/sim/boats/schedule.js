/**
 * When boats run (life.md 2.2 month, 2.3 hour, 2.4 weather, 8.3 per waterway, 8.6 season, 10.4 the night
 * flotilla). Pure functions, DOM-free.
 */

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
  'Нева': 8,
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

/**
 * The night flotilla of life.md 10.4 / 8.4: excursion ships holding station either side of Palace Bridge
 * before it opens (01:10-02:50 in the drawbridge schedule) and while the first bridges rise.
 * @param {number} hours @param {number} doy
 * @returns {number} 0..1: share of the full flotilla (30-60 ships) there now
 */
export function flotillaFactor(hours, doy) {
  if (!inSeason('river', doy)) return 0;
  const h = ((hours % 24) + 24) % 24;
  // gathering from 00:20, full 00:50-01:35, dispersing by 02:05
  const t = h < 12 ? h : h - 24;
  const up = smooth((t - 0.33) / 0.5);
  const down = 1 - smooth((t - 1.58) / 0.5);
  return Math.max(0, Math.min(up, down)) * Math.min(1, monthFactor(doy) * 1.3 + 0.2);
}

function smooth(x) {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
}

/**
 * Departure times of the hydrofoils from the Palace pier: every 30 minutes 10:00-18:00 (life.md 8.2).
 * Returns the minutes since the last departure, or -1 outside the schedule.
 * @param {number} hours
 */
export function meteorPhase(hours) {
  const h = ((hours % 24) + 24) % 24;
  if (h < 10 || h > 18.25) return -1;
  return ((h - 10) * 60) % 30;
}

/**
 * Occupancy of the excursion boats (0..1): fuller in the afternoon and in good weather.
 * @param {number} hours @param {number} doy @param {number} weather factor
 */
export function occupancy(hours, doy, weather) {
  return Math.max(0.15, Math.min(0.95, 0.35 + 0.5 * hourFactor(hours) * monthFactor(doy) * Math.min(1.2, weather)));
}
