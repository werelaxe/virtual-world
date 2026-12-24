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

import { gardenPlan } from '../../cities/spb/landmarks/summer-garden/plan.js';

/** Rectangle around a centre: half-lengths along a compass bearing and across it. */
function rect(e, n, bearingDeg, halfLong, halfWide) {
  const b = (bearingDeg * Math.PI) / 180;
  const u = [Math.sin(b), Math.cos(b)];
  const v = [-u[1], u[0]];
  const at = (a, c) => [e + u[0] * a + v[0] * c, n + u[1] * a + v[1] * c];
  return [...at(-halfLong, -halfWide), ...at(halfLong, -halfWide), ...at(halfLong, halfWide), ...at(-halfLong, halfWide)];
}

/** Regular polygon (a round garden). */
function disc(e, n, r, sides = 12) {
  const out = [];
  for (let k = 0; k < sides; k++) {
    const a = (k / sides) * Math.PI * 2;
    out.push(e + Math.cos(a) * r, n + Math.sin(a) * r);
  }
  return out;
}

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

/** @type {Object<string, {gardens: GardenRule[], boulevards: string[], clippedRows: string[], rows?: Object[], works?: Object[], openings?: number[], gravel?: {color: string, ring: number[][]}, ponds?: Object[]}>} */
export const CITY_GARDENS = {
  spb: {
    gardens: [
      {
        // landmarks.md §3.16: old lindens 20-26 m closing overhead, their crowns lifted clear of the trellis walls
        // round the bosquets (lattice to 2.2 m, the clipped linden behind it to about 2.6 m)
        id: 'summer-garden',
        name: 'Летний сад',
        ring: [927, 859, 1137, 945, 1223, 376, 1103, 368],
        mix: { lime: 0.82, oak: 0.07, maple: 0.07, elm: 0.04 },
        broadleaved: true,
        hedge: 'trellis',
        hedgeHeight: 2.65,
        sofa: true,
        minHeight: 23,
        old: 0.9,
        liftCrowns: true,
        // street.md §11.5: a mown lawn, 5-8 cm; the photographs show it short under the trees of the bosquets too
        mown: true,
      },
      {
        // the rest of the same garden, outside the walled bosquets: the strip along the Fontanka, the row on the
        // Swan Canal, the land round the Karpiev pond. The same old trees and mown grass, but its hedges are low
        // and stand free (the photographs of the pond show no lattice there)
        id: 'summer-garden', // the first ring that holds a point decides
        name: 'Летний сад',
        ring: gardenPlan().gravel.ring.flat(),
        mix: { lime: 0.82, oak: 0.07, maple: 0.07, elm: 0.04 },
        broadleaved: true,
        hedge: 'clipped',
        minHeight: 23,
        old: 0.9,
        liftCrowns: true,
        mown: true,
      },
      {
        // street.md §11.4: clumps of very old oaks and lindens round a great lawn
        id: 'mikhailovsky-garden',
        name: 'Михайловский сад',
        ring: [765, -5, 745, 180, 805, 262, 1010, 252, 1175, 210, 1195, 60, 1165, -10],
        mix: { lime: 0.45, oak: 0.3, maple: 0.12, elm: 0.08, ash: 0.05 },
        hedge: 'clipped',
        minHeight: 14,
        mown: true,
      },
      {
        // street.md §11.4: old oaks and lindens, lawns, rose beds
        id: 'alexander-garden',
        name: 'Александровский сад',
        ring: [-640, -60, -330, 120, -200, -110, -330, -300, -560, -330],
        mix: { lime: 0.45, oak: 0.25, maple: 0.14, elm: 0.1, chestnut: 0.06 },
        hedge: 'clipped',
        mown: true,
      },
      {
        // landmarks.md §3.17: lawn panels, gravel, lilac in masses, few tall trees
        id: 'field-of-mars',
        name: 'Марсово поле',
        ring: rect(894, 520, 70, 215, 115),
        mix: { lime: 0.45, maple: 0.25, ash: 0.1, birch: 0.1, rowan: 0.1 },
        hedge: 'lilac',
        hedgeHeight: 2.8,
        mown: true,
      },
      {
        // street.md §11.4: a lawn in the hemicycle, banks of lilac at the sides
        id: 'kazan-square',
        name: 'Казанская площадь',
        ring: disc(486, -462, 75, 10),
        hedge: 'lilac',
        hedgeHeight: 2.6,
        mown: true,
      },
    ],
    boulevards: [
      'Конногвардейский бульвар',
      'Большая Конюшенная улица',
      'Фурштатская улица',
      'улица Чернышевского',
      'Большой проспект В.О.',
      'Большой проспект Васильевского острова',
      'Адмиралтейский проспект',
    ],
    clippedRows: ['Невский проспект'],
    rows: [
      // the young lindens before the Nakhimov School, on the river side of the road: the mapped row at the Aurora goes on
      { name: 'Петроградская набережная', from: [1188.95, 1821.27], to: [1143.45, 1919.22], step: 7.6, h: [6, 7.4] },
    ],
    // the green architecture of the Summer Garden: `works` (treillage.js) and the stretches of mapped trellis they
    // replace, `openings` (classify.js `cutOpening`); `gravel` the colour of its paths (ground.js)
    ...gardenPlan(),
  },
};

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
 * Rules of a city (empty for a city without any).
 * @param {string} cityId
 */
export function cityGardens(cityId) {
  return CITY_GARDENS[cityId] || { gardens: [], boulevards: [], clippedRows: [] };
}
