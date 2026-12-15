/**
 * Worker tasks of the `roads` system (`ctx.workers.call('roads.<export>', args)`).
 *
 * - `setup` (broadcast once): city constants and the city rules of the ground;
 * - `build`: the street decal mesh of one tile (src/world/roads/street.js), from the tile as JSON bytes.
 */
import { buildStreet } from '../../world/roads/street.js';

const city = { tileSize: 250, curbHeight: 0.15, special: null };
const decoder = new TextDecoder();

/** @param {{tileSize?: number, curbHeight?: number, special?: Object|null}} args */
export function setup(args) {
  if (!args) return true;
  if (args.tileSize > 0) city.tileSize = args.tileSize;
  if (Number.isFinite(args.curbHeight)) city.curbHeight = args.curbHeight;
  if (args.special !== undefined) city.special = args.special;
  return true;
}

/**
 * @param {{bytes?: Uint8Array, tile?: Object, i: number, j: number, density?: number}} args
 * @returns {{mesh: Object|null, stats: Object}}
 */
export function build(args) {
  const t0 = performance.now();
  const tile = args.tile || (args.bytes ? JSON.parse(decoder.decode(args.bytes)) : {});
  const out = buildStreet(tile, {
    i: args.i,
    j: args.j,
    tileSize: city.tileSize,
    curbHeight: city.curbHeight,
    density: args.density,
    special: city.special,
  });
  out.stats.ms = performance.now() - t0;
  return out;
}
