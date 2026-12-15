/**
 * Worker tasks of the small animals (`ctx.workers.call('animals.<export>', args)`), see src/sim/animals/.
 *
 * - `sites`: where rats and cats live on one tile (src/sim/animals/sites.js). With `facade: true` the facade
 *   plan of the tile is computed too (20-60 ms) for the window sills, belt heights and risalit depths.
 */
import { extractSites } from '../../sim/animals/sites.js';
import { facadeZones } from '../../world/facade/zones.js';

const decoder = new TextDecoder();

/**
 * @param {{bytes?: Uint8Array, tile?: Object, tileSize: number, style?: Object, facade?: boolean}} args
 * @returns {Object<string, Float32Array>}
 */
export function sites(args) {
  const tile = args.tile || (args.bytes ? JSON.parse(decoder.decode(args.bytes)) : {});
  let zones = null;
  if (args.facade && args.style) {
    try {
      zones = facadeZones(tile, args.style);
    } catch (err) {
      zones = null;
    }
  }
  return extractSites(tile, { tileSize: args.tileSize, zones });
}
