/**
 * Worker tasks of the `yards` system (src/world/yards.js):
 *
 * - `setup` (broadcast once): tile size, facade style, landmark footprints;
 * - `models`: the geometry of the catalogue (src/world/yards/models.js);
 * - `tile`: the things of the courtyards of one tile with their collision (src/world/yards/place.js), from the tile as JSON bytes.
 */
import { placeYards } from '../../world/yards/place.js';
import { buildYardModels } from '../../world/yards/models.js';
import { TileMask } from '../../world/props/mask.js';
import { facadeZones } from '../../world/facade/zones.js';
import { inZone } from '../../world/landmark/replace.js';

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
  return buildYardModels();
}

/** @param {{bytes?: Uint8Array, tile?: Object, i: number, j: number, density?: number}} args */
export function tile(args) {
  const t0 = performance.now();
  const data = args.tile || (args.bytes ? JSON.parse(decoder.decode(args.bytes)) : {});
  if (!Number.isFinite(data.i)) data.i = args.i;
  if (!Number.isFinite(data.j)) data.j = args.j;
  const T = state.tileSize;
  const facade = Array.isArray(data.buildings) && data.buildings.length ? facadeZones(data, state.style) : null;
  const out = placeYards(data, { i: args.i, j: args.j, tileSize: T, density: args.density, facade, mask: new TileMask(data, T), inZone });
  out.stats.ms = performance.now() - t0;
  return out;
}
