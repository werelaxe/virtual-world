/**
 * How a carriageway is divided between its lanes and the rows of parked cars at its kerbs. One rule for the painted
 * lines (street.js), the lanes of the navigation graph (src/sim/nav/build.js) and the cars that stand there
 * (src/sim/traffic/parked.js). DOM-free: workers, tests.
 */

/** Bits of `pk` of a Way and of a nav edge (docs/data-format.md), sides relative to the direction of the line. */
export const PARK = Object.freeze({ RIGHT: 1, LEFT: 2, HALF_RIGHT: 4, HALF_LEFT: 8, DECIDED: 16 });

/** Width of a row of parked cars, metres (`PARKING_STRIP` of src/sim/nav/const.js). */
export const ROW = 2;
/** Least room of one direction beside parked cars, metres. */
const CHANNEL = 2.6;

/**
 * The rows that the bake decided on, as far as the room allows them.
 * @param {number} pk the bits of the way
 * @param {number} left room between the line and the kerb (or the opposite carriageway) on its left, metres
 * @param {number} right the same on its right
 * @param {number} dirs directions with lanes (1 or 2)
 * @param {boolean} [shutLeft] no kerb on the left (the opposite carriageway begins there) @param {boolean} [shutRight]
 * @returns {{left: boolean, right: boolean}}
 */
export function parkRows(pk, left, right, dirs, shutLeft = false, shutRight = false) {
  const out = { left: !!(pk & PARK.LEFT) && !shutLeft, right: !!(pk & PARK.RIGHT) && !shutRight };
  const room = (rows) => (left + right - rows * ROW) / Math.max(1, dirs);
  if (out.left && out.right && room(2) < CHANNEL) out.left = false;
  if ((out.left || out.right) && room(1) < CHANNEL) out.left = out.right = false;
  return out;
}

/** Narrowest lane, metres: a street with less room than this for each of its lanes gets fewer (`MIN_LANE` of the nav). */
const LANE_LEAST = 2.7;

/**
 * The lanes of a way as the traffic uses them. Offsets are metres to the LEFT of the line.
 * @param {{w: number, ln?: number, ow?: number, pk?: number, br?: number}} way
 * @param {number} laneWidth the usual lane of its class, metres
 * @returns {{rowL: number, rowR: number, edgeL: number, edgeR: number, lanes: number, back: number, lw: number, top: number}}
 *   `rowL`/`rowR` width of the rows of parked cars; `edgeL`/`edgeR` the kerbs, or the rows, that bound the lanes; `lanes`
 *   counted from the left, `back` of them against the line; `lw` their width; `top` the left edge of the first
 */
export function laneLayout(way, laneWidth) {
  const width = way.w > 0 ? way.w : 4;
  const n0 = Math.max(1, way.ln | 0);
  const oneway = !!way.ow;
  const two = !oneway && n0 >= 2;
  const rows = way.pk & PARK.DECIDED && !way.br ? parkRows(way.pk, width / 2, width / 2, oneway ? 1 : 2) : { left: false, right: false };
  const rowL = rows.left ? ROW : 0;
  const rowR = rows.right ? ROW : 0;
  const edgeL = width / 2 - rowL;
  const edgeR = -width / 2 + rowR;
  const band = edgeL - edgeR;
  const most = (n) => Math.max(1, Math.min(n, Math.floor((band * n) / n0 / LANE_LEAST)));
  const back = two ? most(Math.floor(n0 / 2)) : 0;
  const lanes = back + most(n0 - (two ? Math.floor(n0 / 2) : 0));
  const lw = Math.min(laneWidth, band / lanes);
  return { rowL, rowR, edgeL, edgeR, lanes, back, lw, top: (edgeL + edgeR + lanes * lw) / 2 };
}
