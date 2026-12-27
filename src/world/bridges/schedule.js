/**
 * The drawbridges of the city: when they open and where the lifting parts are. The tables are the city's own
 * (`bridges.draw` of the city module; Petersburg: src/cities/spb/bridges.js). A city without them has no drawbridges:
 * no span, nothing ever closed, whatever a bridge is called.
 * A pure module (no three.js, no DOM): importable anywhere, workers and tests included.
 *
 * ```js
 * drawOpening('Дворцовый мост', 1.5, 200);   // -> 0..1: how far the leaves are up (1 = about 70°, `raisedAngle`)
 * drawClosed('Дворцовый мост', 1.1, 200);    // -> true: barriers down, nobody may enter the draw span
 * cityDraw().spans;                          // where the lifting part of each deck is, world metres
 * cityDraw().times;                          // opening windows by name, clock hours
 * drawSpan('Дворцовый мост');                // the entry of one bridge, or null
 * ```
 * Bridges are keyed by their name (`BridgePiece.n`): ids change with every bake. `time` is the local clock
 * (`ctx.env.time`, hours 0..24), `dayOfYear` the calendar day 1..365 at that clock time (`ctx.env.dayOfYear`).
 */
import { theCity } from '../../cities/index.js';

const NO_DRAW = Object.freeze({ times: Object.freeze({}), raised: Object.freeze({}), spans: Object.freeze([]), decks: Object.freeze({}), season: Object.freeze([0, 0]), holidayNights: new Set() });

/**
 * The drawbridges of this city, empty tables where it has none.
 * @returns {{water?: string, times: Object<string, number[][]>, raised: Object<string, number>, spans: Object[], decks: Object<string, Object>, season: number[], holidayNights: Set<number>}}
 */
export const cityDraw = () => theCity().bridges.draw || NO_DRAW;

/** Raised angle of the leaves where the sources give none, radians: about 70° (life.md 10.4 [E−], 65-75° [K]). */
export const LEAF_ANGLE = (70 * Math.PI) / 180;
/** How far the leaves of a bridge stand up when fully open, radians. @param {string|null|undefined} [name] */
export function raisedAngle(name) {
  const deg = name ? cityDraw().raised[name] : 0;
  return deg ? (deg * Math.PI) / 180 : LEAF_ANGLE;
}

/**
 * The lifting part of a bridge.
 * @param {string|null|undefined} name `BridgePiece.n`
 * @returns {{name: string, x0: number, z0: number, x1: number, z1: number, hw: number, leaves: number, y0: number,
 *   y1: number, angle: number, piers: number[]}|null}
 */
export function drawSpan(name) {
  return (name && cityDraw().spans.find((s) => s.name === name)) || null;
}

/** Hours before the leaves start to rise when the barriers come down (5 min, life.md 10.4). */
export const CLOSE_AHEAD = 5 / 60;

/** Hours the leaves take to rise or come down (about 4 min). */
export const LEAF_TIME = 4 / 60;
/** Whether the bridges are raised in the night that holds clock time `h` of calendar day `day`. */
function nightInSeason(h, day) {
  // the evening the night begins on, and the calendar day its openings fall on
  const eve = h < 12 ? day - 1 : day;
  const on = eve + 1;
  const { season, holidayNights } = cityDraw();
  return on >= season[0] && on <= season[1] && !holidayNights.has(eve);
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
  const times = name ? cityDraw().times[name] : null;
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
  const times = name ? cityDraw().times[name] : null;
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
