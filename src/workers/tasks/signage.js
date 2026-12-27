/**
 * Worker tasks of the signage system (`ctx.workers.call('signage.<export>', args)`).
 *
 * - `atlas`: draw the glyph atlas (system fonts on an OffscreenCanvas, signed distance fields); once, in one worker;
 * - `setup` (broadcast once the atlas exists): the atlas metrics and the city constants every worker needs;
 * - `tile`: plan the facades of one tile (src/world/facade/zones.js), place its plates, signs and plaques
 *   (src/world/signage/place.js) and return the two meshes and the list of what hangs where.
 */
import { buildAtlas, defaultMetrics } from '../../world/signage/glyphs.js';
import { facadeZones } from '../../world/facade/zones.js';
import { placeTile } from '../../world/signage/place.js';
import { inZone, isReplaced } from '../../world/landmark/replace.js';

const state = { metrics: null, style: {}, tileSize: 250 };
const decoder = new TextDecoder();

/**
 * @param {{metrics?: Object, style?: Object, tileSize?: number}} args
 */
export function setup(args) {
  if (!args) return true;
  if (args.metrics) state.metrics = args.metrics;
  if (args.style) state.style = args.style;
  if (args.tileSize > 0) state.tileSize = args.tileSize;
  return true;
}

/**
 * Build the glyph atlas with OffscreenCanvas.
 * @returns {{metrics: Object, data: Uint8Array, ms: number}}
 */
export function atlas() {
  if (typeof OffscreenCanvas === 'undefined') throw new Error('signage.atlas: no OffscreenCanvas in workers');
  return buildAtlas((w, h) => new OffscreenCanvas(w, h));
}

/**
 * Signage of one tile.
 * @param {{bytes: Uint8Array, i: number, j: number, density?: number, holiday?: boolean, summer?: boolean}} args
 * @returns {{body: Object|null, glyphs: Object|null, items: Object[], stats: Object, ms: number}}
 */
export function tile(args) {
  const t0 = performance.now();
  const data = args.bytes ? JSON.parse(decoder.decode(args.bytes)) : args.tile || {};
  if (!Number.isFinite(data.i)) data.i = args.i;
  if (!Number.isFinite(data.j)) data.j = args.j;
  const zones = facadeZones(data, state.style);
  const t1 = performance.now();
  const out = placeTile(data, zones, {
    metrics: state.metrics || defaultMetrics(),
    tileSize: state.tileSize,
    density: args.density,
    holiday: args.holiday,
    summer: args.summer,
    isReplaced: (id) => isReplaced(id),
    ownMetro: (e, n) => inZone(e, n, 'props', 'metro'),
  });
  out.stats.zonesMs = Math.round(t1 - t0);
  out.ms = performance.now() - t0;
  return out;
}
