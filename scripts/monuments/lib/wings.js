/**
 * Wings for figures that are seen from the street, 15 to 40 m below them: few broad feathers, each with a ridge along it and an edge over the
 * next one, in clear rows. (The wings of scripts/chariots/lib/lady.js carry fine thin feathers and run together at this distance and size.)
 * Set one on a back with `pinned(w, at, up, trail, s)`: u of the wing goes to `trail`, v to `up`.
 */
import { wing, pinned } from '../../chariots/lib/lady.js';

const bold = (bone, rows, thick = 0.026) => wing({ bone, rows: rows.map((r) => ({ roll: 15, ...r })), thick, k: 0.0025 });
/**
 * Half open: the arm climbs from the shoulder in an arch to the outer joint, from there the long feathers run down (-v) and out, shorter and shorter
 * towards the body. `len` of the longest, `wide` from the shoulder to the joint.
 */
export const arched = ({ len = 0.95, wide: w = 0.5, thick } = {}) => bold(
  [[0.0, -0.04, 0.05], [w * 0.18, 0.08, 0.06], [w * 0.5, 0.17, 0.066], [w * 0.8, 0.15, 0.062], [w * 0.97, 0.03, 0.05], [w * 1.02, -0.12, 0.032]],
  [
    { n: 7, t: [0.99, 0.6], dir: [176, 182], len: [len * 0.86, len * 1.08, len * 0.92], w: 0.125 },
    { n: 6, t: [0.54, 0.06], dir: [183, 190], len: [len * 0.84, len * 0.5], w: 0.13 },
    { n: 9, t: [0.98, 0.04], dir: [177, 190], len: [len * 0.52, len * 0.52, len * 0.3], w: 0.115, lift: 0.024 },
    { n: 9, t: [0.95, 0.04], dir: [180, 190], len: [len * 0.29, len * 0.32, len * 0.19], w: 0.105, lift: 0.048 },
    { n: 9, t: [0.9, 0.05], dir: [184, 188], len: [len * 0.13, len * 0.16, len * 0.1], w: 0.095, lift: 0.068 },
  ], thick);
/** Closed behind the back: the joint over the shoulder, all the long feathers hang down close together, their tips one after the other. */
export const closed = ({ len = 1.25, wide: w = 0.32, thick } = {}) => bold(
  [[w, -0.14, 0.05], [w * 0.8, 0.03, 0.062], [w * 0.42, 0.12, 0.064], [0.07, 0.07, 0.056], [0.02, -0.08, 0.042], [0.015, -0.26, 0.028]],
  [
    { n: 6, t: [0.98, 0.48], dir: [178, 180], len: [len * 0.8, len * 1.02, len * 0.96], w: 0.115 },
    { n: 4, t: [0.42, 0.06], dir: [180, 183], len: [len * 0.86, len * 0.66], w: 0.12 },
    { n: 7, t: [0.99, 0.05], dir: [180, 182], len: [len * 0.48, len * 0.54, len * 0.4], w: 0.112, lift: 0.024 },
    { n: 7, t: [0.96, 0.05], dir: [181, 181], len: [len * 0.27, len * 0.32, len * 0.24], w: 0.104, lift: 0.047 },
    { n: 7, t: [0.92, 0.04], dir: [183, 180], len: [len * 0.12, len * 0.16, len * 0.12], w: 0.092, lift: 0.066 },
  ], thick);
export { pinned };
