/**
 * Named gardens and avenues of the city whose planting the style bible describes (street.md §11.1, §11.4;
 * landmarks.md §3.16, §3.17). Plain data in planar metres (east, north of the city origin), so that it can be
 * handed to the workers as it is.
 *
 * - `gardens`: a polygon, the species mix of its trees and the style of its mapped hedges
 *   (`clipped` box hedges, `trellis` the green walls of the Summer Garden, `lilac` unclipped lilac banks).
 * - `boulevards`: street names whose trees are old lindens with the lower crown lifted over the road.
 * - `clippedRows`: street names whose mapped tree rows are clipped lindens (Nevsky before Gostiny Dvor).
 * - `rows`: young trees that stand on photographs and not on the map: `{ name, from: [e, n], to: [e, n], step, h: [min, max] }`.
 */

import { theCity } from '../../cities/index.js';

/**
 * @typedef {Object} GardenRule
 * @property {string} id
 * @property {string} name
 * @property {number[]} ring planar metres, counter-clockwise or not (even-odd test)
 * @property {Object<string, number>} [mix] species id -> weight for broad-leaved trees
 * @property {'clipped'|'trellis'|'lilac'} [hedge] style of the mapped hedges inside
 * @property {number} [hedgeHeight] height of those hedges, metres (overrides the data's default 1.2)
 * @property {number} [minHeight] the old trees of the garden are at least this tall (the data's synthesised
 *   heights are generic)
 * @property {boolean} [sofa] the benches before its green walls are green sofas (`benches.js` `treillageSofa`)
 * @property {boolean} [broadleaved] no conifers but the mapped ones: the data plants a wood with one in five
 * @property {boolean} [mown] all its grass is kept short, that between the walls of the bosquets too
 * @property {number} [old] share of the mapped trees that are old ones of that height too (the map gives their
 *   places, the data fills in a generic height)
 * @property {boolean} [liftCrowns] the trees carry their crowns high, no branch below about 4 m
 */

/**
 * The keep-outs of the trellis walls (classify.js: `KEEP_STRIDE` floats each, e, n, front e, front n, width,
 * depth, planar metres) from the statue anchors of the landmark system (`ctx.world.landmarks.anchors('statue')`,
 * world metres, `yaw` radians from north, clockwise). The walls make room for them (landmarks.md §3.16: the
 * statues stand on the alley side, in front of the lattice or in a shallow niche of it; classify.js `clearZone`).
 * @param {{x: number, z: number, yaw: number, w: number, d: number}[]} anchors
 * @returns {number[]}
 */
export function keepOutOf(anchors) {
  const out = [];
  for (const a of anchors || []) {
    if (!a || !Number.isFinite(a.x) || !Number.isFinite(a.z)) continue;
    const yaw = Number.isFinite(a.yaw) ? a.yaw : 0;
    out.push(a.x, -a.z, Math.sin(yaw), Math.cos(yaw), a.w > 0 ? a.w : 1, a.d > 0 ? a.d : 1);
  }
  return out;
}

/**
 * The rules of the city this page shows (key `gardens` of its module, src/cities/index.js; empty for a city without any).
 * @returns {{gardens: GardenRule[], boulevards: string[], clippedRows: string[], rows?: Object[], works?: Object[], openings?: number[], gravel?: {color: string, ring: number[][]}, ponds?: Object[]}}
 */
export const cityGardens = () => theCity().gardens;
