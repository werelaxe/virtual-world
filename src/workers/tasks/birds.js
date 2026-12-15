/**
 * Worker tasks of the birds (`ctx.workers.call('birds.<export>', args)`), see src/sim/birds/.
 *
 * - `sites`: where the birds of one tile live (src/sim/birds/sites.js).
 */
import { extractSites } from '../../sim/birds/sites.js';

const decoder = new TextDecoder();

/**
 * @param {{bytes?: Uint8Array, tile?: Object, tileSize: number}} args the tile as JSON bytes (or decoded)
 * @returns {{sites: Object[], roof: Uint8Array, roofMax: number}}
 */
export function sites(args) {
  const tile = args.tile || (args.bytes ? JSON.parse(decoder.decode(args.bytes)) : {});
  return extractSites(tile, { tileSize: args.tileSize });
}
