/**
 * Worker tasks of the street lamps (`ctx.workers.call('lamps.<export>', args)`):
 *
 * - `setup` (broadcast): the city style (for the facade plan), the tile size and the named gardens;
 * - `models`: the lamp catalogue as packed vertex textures, both levels of detail (src/world/lamps/geometry.js);
 * - `tile`: plan the facades of one tile (src/world/facade/zones.js) and place its lamps, lights, anchors and
 *   wires (src/world/lamps/place.js). The typed arrays of the result are transferred.
 */
import { facadeZones } from '../../world/facade/zones.js';
import { placeTile } from '../../world/lamps/place.js';
import { buildModels, packModels } from '../../world/lamps/geometry.js';
import { isReplaced } from '../../world/landmark/replace.js';

const state = { style: {}, tileSize: 250, gardens: [] };
const decoder = new TextDecoder();

/** @param {{style?: Object, tileSize?: number, gardens?: Array<{id: string, ring: number[]}>}} args */
export function setup(args) {
  if (!args) return true;
  if (args.style) state.style = args.style;
  if (args.tileSize > 0) state.tileSize = args.tileSize;
  if (Array.isArray(args.gardens)) state.gardens = args.gardens;
  return true;
}

/**
 * Both levels of the catalogue, packed.
 * @param {{width?: number}} [args]
 */
export function models(args = {}) {
  const t0 = performance.now();
  const near = packModels(buildModels(true), args.width || 512);
  const mid = packModels(buildModels(false), args.width || 512);
  return { near, mid, ms: performance.now() - t0 };
}

/**
 * Lamps of one tile.
 * @param {{bytes: Uint8Array, i: number, j: number, wires?: Object|null, cableDensity?: number, floods?: boolean}} args
 */
export function tile(args) {
  const t0 = performance.now();
  const data = args.bytes ? JSON.parse(decoder.decode(args.bytes)) : args.tile || {};
  if (!Number.isFinite(data.i)) data.i = args.i;
  if (!Number.isFinite(data.j)) data.j = args.j;
  let zones = null;
  try {
    zones = facadeZones(data, state.style);
  } catch (err) {
    zones = null;
  }
  const t1 = performance.now();
  const out = placeTile(data, zones, {
    tileSize: state.tileSize,
    wires: args.wires || null,
    gardens: state.gardens,
    isReplaced: (id) => isReplaced(id),
    cableDensity: args.cableDensity,
    floods: args.floods,
  });
  out.stats.zonesMs = Math.round(t1 - t0);
  out.stats.ms = Math.round(performance.now() - t0);
  return out;
}
