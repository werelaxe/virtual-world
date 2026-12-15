/**
 * Worker tasks of the `props` system (street furniture, src/world/props.js):
 *
 * - `setup` (broadcast once, again when the settings or the landmark zones change): city constants;
 * - `models`: the geometry of the model catalogue (src/world/props/models.js);
 * - `tile`: what stands on one tile (src/world/props/place.js), from the tile as JSON bytes.
 */
import { placeTile } from '../../world/props/place.js';
import { buildModels } from '../../world/props/models.js';
import { TileMask } from '../../world/props/mask.js';
import { facadeZones } from '../../world/facade/zones.js';

const state = { tileSize: 250, special: null, zones: [], style: {}, density: 1 };
const decoder = new TextDecoder();

/**
 * @param {{tileSize?: number, special?: Object, zones?: Array, style?: Object, density?: number}} args
 */
export function setup(args) {
  if (!args) return true;
  if (args.tileSize > 0) state.tileSize = args.tileSize;
  if (args.special !== undefined) state.special = args.special;
  if (Array.isArray(args.zones)) state.zones = args.zones;
  if (args.style) state.style = args.style;
  if (Number.isFinite(args.density)) state.density = args.density;
  return true;
}

/** @returns {Object[]} MeshData of every model, in catalogue order */
export function models() {
  return buildModels();
}

/**
 * @param {{bytes?: Uint8Array, tile?: Object, i: number, j: number, density?: number}} args
 */
export function tile(args) {
  const t0 = performance.now();
  const data = args.tile || (args.bytes ? JSON.parse(decoder.decode(args.bytes)) : {});
  if (!Number.isFinite(data.i)) data.i = args.i;
  if (!Number.isFinite(data.j)) data.j = args.j;
  const T = state.tileSize;
  const mask = new TileMask(data, T);
  let facade = null;
  const t1 = performance.now();
  if (Array.isArray(data.buildings) && data.buildings.length) {
    try {
      facade = facadeZones(data, state.style);
    } catch (e) {
      facade = null;
    }
  }
  const t2 = performance.now();
  const out = placeTile(data, {
    i: args.i,
    j: args.j,
    tileSize: T,
    density: Number.isFinite(args.density) ? args.density : state.density,
    special: state.special,
    zones: state.zones,
    facade,
    mask,
  });
  out.stats.maskMs = Math.round(t1 - t0);
  out.stats.zonesMs = Math.round(t2 - t1);
  out.stats.ms = performance.now() - t0;
  return out;
}
