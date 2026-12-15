/**
 * The night timetable of the drawbridges (docs/style/life.md 10.4, 2026 season). DOM-free.
 *
 * ```js
 * drawOpening('Дворцовый мост', 1.5, 200);   // -> 0..1: how far the leaves are up (1 = about 70°)
 * ```
 */

/** Opening windows in clock hours (after midnight); a second pair: the bridge closes in between. */
export const DRAW_TIMES = Object.freeze({
  'Дворцовый мост': [[1 + 10 / 60, 2 + 50 / 60], [3 + 10 / 60, 4 + 55 / 60]],
  'Благовещенский мост': [[1 + 25 / 60, 2 + 45 / 60], [3 + 10 / 60, 5]],
  'Троицкий мост': [[1 + 20 / 60, 4 + 50 / 60]],
  'Литейный мост': [[1 + 40 / 60, 4 + 45 / 60]],
  'Большеохтинский мост': [[2, 5]],
  'мост Александра Невского': [[2 + 20 / 60, 5 + 10 / 60]],
  'Биржевой мост': [[2, 4 + 55 / 60]],
  'Тучков мост': [[2, 2 + 55 / 60], [3 + 35 / 60, 4 + 55 / 60]],
});

/** Raised angle of the leaves, radians (about 70°, life.md 10.4 [E−]). */
export const LEAF_ANGLE = (70 * Math.PI) / 180;
/** Hours the leaves take to rise or come down (about 4 min). */
export const LEAF_TIME = 4 / 60;
/** Navigation season: 10 April (day 100) to 30 November (day 334). */
export const SEASON = Object.freeze([100, 334]);
/** Nights without raising: 1-2 May and 9-10 May (the night after the day listed). */
const HOLIDAY_NIGHTS = new Set([121, 122, 129, 130]);

/**
 * How far the leaves of a bridge are raised.
 * @param {string|null|undefined} name `BridgePiece.n`
 * @param {number} hours local clock time 0..24
 * @param {number} day day of the year 1..365 (of the calendar date at that clock time)
 * @returns {number} 0 down .. 1 fully up
 */
export function drawOpening(name, hours, day) {
  const times = name ? DRAW_TIMES[name] : null;
  if (!times) return 0;
  const h = ((hours % 24) + 24) % 24;
  // the night belongs to the evening before it
  const eve = h < 12 ? day - 1 : day;
  if (eve < SEASON[0] || eve > SEASON[1] || HOLIDAY_NIGHTS.has(eve)) return 0;
  let best = 0;
  for (const [a, b] of times) {
    let v = 0;
    if (h >= a && h <= b) v = Math.min(1, (h - a) / LEAF_TIME, (b - h) / LEAF_TIME);
    if (v > best) best = v;
  }
  // smooth start and stop of the machinery
  return best * best * (3 - 2 * best);
}
