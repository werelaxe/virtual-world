/**
 * Worker tasks of the system `festive` (src/world/festive.js):
 *
 * - `setup` (broadcast once): tile size, facade style;
 * - `models`: the geometry of the catalogue (src/world/festive/models.js);
 * - `plan`: the layout of the whole city (src/world/festive/plan.js) and the figure of a Nevsky post;
 * - `trees`: the strings of the wrapped trees;
 * - `fronts`: garlands and icicles on the shop fronts of one tile (src/world/festive/fronts.js).
 */
import { buildFestiveModels } from '../../world/festive/models.js';
import { buildPlan, postTemplate, wrapTrees } from '../../world/festive/plan.js';
import { planFronts } from '../../world/festive/fronts.js';
import { facadeZones } from '../../world/facade/zones.js';

const state = { tileSize: 250, style: {} };
const decoder = new TextDecoder();

/** @param {{tileSize?: number, style?: Object}} args */
export function setup(args) {
  if (!args) return true;
  if (args.tileSize > 0) state.tileSize = args.tileSize;
  if (args.style) state.style = args.style;
  return true;
}

/** @returns {Object[]} MeshData of every model, in catalogue order */
export function models() {
  return buildFestiveModels();
}

/** @param {{city: Object, food?: string[], goods?: string[]}} args */
export function plan(args) {
  return { ...buildPlan(args.city, args), post: postTemplate() };
}

/** @param {{trees: Float32Array}} args 7 floats each (plan.js `wrapTrees`) */
export function trees(args) {
  return wrapTrees(args.trees);
}

/** @param {{bytes?: Uint8Array, tile?: Object, i: number, j: number, streets: string[], share: number, skip?: number[]}} args */
export function fronts(args) {
  const data = args.tile || (args.bytes ? JSON.parse(decoder.decode(args.bytes)) : {});
  if (!Array.isArray(data.buildings)) return null;
  // nothing to do in most tiles: do not plan the facades for it
  if (!data.buildings.some((b) => b.ad && args.streets.some((s) => String(b.ad).startsWith(`${s},`)))) return null;
  if (!Number.isFinite(data.i)) data.i = args.i;
  if (!Number.isFinite(data.j)) data.j = args.j;
  return planFronts(data, facadeZones(data, state.style), { i: args.i, j: args.j, tileSize: state.tileSize, streets: args.streets, share: args.share, skip: args.skip });
}
