/**
 * The drawbridges: the night timetable (docs/style/life.md 10.4, 2026 season) and where the lifting parts are.
 * A pure module (no three.js, no DOM): importable anywhere, workers and tests included.
 *
 * ```js
 * drawOpening('Дворцовый мост', 1.5, 200);   // -> 0..1: how far the leaves are up (1 = about 70°, `raisedAngle`)
 * drawClosed('Дворцовый мост', 1.1, 200);    // -> true: barriers down, nobody may enter the draw span
 * DRAW_SPANS;                                // where the lifting part of each deck is, world metres
 * drawSpan('Дворцовый мост');                // the entry of one bridge, or null
 * ```
 * Bridges are keyed by their name (`BridgePiece.n`): ids change with every bake. `time` is the local clock
 * (`ctx.env.time`, hours 0..24), `dayOfYear` the calendar day 1..365 at that clock time (`ctx.env.dayOfYear`).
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

/** Raised angle of the leaves where the sources give none, radians: about 70° (life.md 10.4 [E−], 65-75° [K]). */
export const LEAF_ANGLE = (70 * Math.PI) / 180;
/** Sourced raised angles, degrees: Trinity opens to 72° [S:WP-TR], Liteyny to 67° [S:B] (landmarks.md 4.2). */
const RAISED = Object.freeze({ 'Троицкий мост': 72, 'Литейный мост': 67 });

/** How far the leaves of a bridge stand up when fully open, radians. @param {string|null|undefined} [name] */
export function raisedAngle(name) {
  const deg = name ? RAISED[name] : 0;
  return deg ? (deg * Math.PI) / 180 : LEAF_ANGLE;
}

/**
 * The lifting part of every deck of the timetable that lies inside the city rectangle, world metres (x east,
 * z south; the height is the deck's: `ctx.world.ground`).
 *
 * `(x0, z0)`-`(x1, z1)` is the axis of the lifting part along the middle of the deck (not the mapped way, which
 * runs along one carriageway), `hw` its half-width (the deck with its footways, railing to railing).
 * - `leaves: 2`: both ends are pivots; the two leaves part in the middle of the axis and turn up about their ends.
 * - `leaves: 1`: `(x0, z0)` is the pivot, `(x1, z1)` the free end, which rises.
 * `angle`: how far a leaf stands up when fully open, radians (`raisedAngle`).
 * `y0`, `y1`: deck surface at the two ends when down. `piers`: thickness along the axis of the pier that stands
 * behind each end (the bridge builder puts the piers of the draw span there).
 *
 * From the baked decks (bake of 2026-12): the pier platforms in the outlines of the decks give the piers of each
 * draw span, the leaves lie between them (tests/drawbridges.test.js fails when a re-bake moves a deck from under
 * its entry). Types and sizes: Дворцовый two leaves, 56.6 m between the pivots [S:WP-PA]; Благовещенский two
 * leaves in the middle [S:B]; Троицкий one leaf of 43 m by the left bank, its axis in the granite pier at the
 * bank side [S:WP-TR]; Литейный one leaf of 55.4 m, its axis in the big pier by the left bank [S:B, the side of
 * the axis E from the outline]; Большеохтинский two leaves between the towers (48 m [S:B]; 42.2 m between the
 * mapped tower platforms); Александра Невского two leaves of a 50 m span in the middle [S:W]; Биржевой and
 * Тучков two leaves in the middle (lengths from the mapped piers [E]).
 */
export const DRAW_SPANS = Object.freeze(
  [
    { name: 'Дворцовый мост', x0: -444.47, z0: -261.75, x1: -410.85, z1: -216.22, hw: 14.1, leaves: 2, y0: 4.28, y1: 4.15, piers: [11.2, 11.2] },
    { name: 'Благовещенский мост', x0: -1443.79, z0: 504.61, x1: -1461.65, z1: 467.37, hw: 18.77, leaves: 2, y0: 5.54, y1: 6.21, piers: [9.7, 9.6] },
    { name: 'Троицкий мост', x0: 747.09, z0: -858.18, x1: 730.29, z1: -897.76, hw: 12.25, leaves: 1, y0: 0.75, y1: 2.72, piers: [11.6, 7] },
    { name: 'Литейный мост', x0: 1862.71, z0: -1279.27, x1: 1868.92, z1: -1334.32, hw: 17.9, leaves: 1, y0: 5.45, y1: 5.45, piers: [17.7, 7] },
    { name: 'Большеохтинский мост', x0: 4789.99, z0: -403.14, x1: 4747.86, z1: -405.58, hw: 11.22, leaves: 2, y0: 5.45, y1: 5.45, piers: [11.8, 10] },
    { name: 'мост Александра Невского', x0: 4430.33, z0: 1491.66, x1: 4477.1, z1: 1472.61, hw: 17.93, leaves: 2, y0: 5.45, y1: 5.45, piers: [6.5, 5.8] },
    { name: 'Биржевой мост', x0: -693, z0: -780.68, x1: -689.64, z1: -833.48, hw: 13.56, leaves: 2, y0: 3.94, y1: 4, piers: [9.1, 9.2] },
    { name: 'Тучков мост', x0: -1672.88, z0: -1125.95, x1: -1702.37, z1: -1082.51, hw: 18.08, leaves: 2, y0: 3.65, y1: 3.55, piers: [8, 7.5] },
  ].map((s) => Object.freeze({ ...s, angle: raisedAngle(s.name), piers: Object.freeze(s.piers) })),
);

const SPAN_BY_NAME = new Map(DRAW_SPANS.map((s) => [s.name, s]));

/**
 * The lifting part of a bridge.
 * @param {string|null|undefined} name `BridgePiece.n`
 * @returns {{name: string, x0: number, z0: number, x1: number, z1: number, hw: number, leaves: number, y0: number,
 *   y1: number, angle: number, piers: number[]}|null}
 */
export function drawSpan(name) {
  return (name && SPAN_BY_NAME.get(name)) || null;
}

/** Hours before the leaves start to rise when the barriers come down (5 min, life.md 10.4). */
export const CLOSE_AHEAD = 5 / 60;

/** Hours the leaves take to rise or come down (about 4 min). */
export const LEAF_TIME = 4 / 60;
/**
 * Navigation season: 10 April (day 100) to 30 November (day 334), both included (life.md 10.4). The dates are those
 * of the calendar at the hour of the opening: every bridge opens after midnight, so the first opening of the year is
 * in the small hours of 10 April and the last in the small hours of 30 November.
 */
export const SEASON = Object.freeze([100, 334]);
/** Nights without raising: 1-2 May and 9-10 May, by the evening they begin on (the night after the day listed). */
const HOLIDAY_NIGHTS = new Set([121, 122, 129, 130]);

/** Whether the bridges are raised in the night that holds clock time `h` of calendar day `day`. */
function nightInSeason(h, day) {
  // the evening the night begins on, and the calendar day its openings fall on
  const eve = h < 12 ? day - 1 : day;
  const on = eve + 1;
  return on >= SEASON[0] && on <= SEASON[1] && !HOLIDAY_NIGHTS.has(eve);
}

/**
 * Whether road and foot traffic may not enter the draw span of a bridge: from 5 min before the leaves start to
 * rise (barriers down, signals red) until they are fully down again. Between the two windows of a bridge that
 * closes in the middle of the night (Дворцовый, Благовещенский, Тучков) the span is open to traffic.
 * @param {string|null|undefined} name `BridgePiece.n`
 * @param {number} hours local clock time 0..24
 * @param {number} day day of the year 1..365 (of the calendar date at that clock time)
 * @returns {boolean}
 */
export function drawClosed(name, hours, day) {
  const times = name ? DRAW_TIMES[name] : null;
  if (!times) return false;
  const h = ((hours % 24) + 24) % 24;
  if (!nightInSeason(h, day)) return false;
  for (const [a, b] of times) if (h >= a - CLOSE_AHEAD && h < b) return true;
  return false;
}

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
  if (!nightInSeason(h, day)) return 0;
  let best = 0;
  for (const [a, b] of times) {
    let v = 0;
    if (h >= a && h <= b) v = Math.min(1, (h - a) / LEAF_TIME, (b - h) / LEAF_TIME);
    if (v > best) best = v;
  }
  // smooth start and stop of the machinery
  return best * best * (3 - 2 * best);
}
