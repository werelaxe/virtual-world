/**
 * Worker tasks of the `barriers` system (fences and walls, src/world/barriers.js):
 *
 * - `setup` (broadcast once): city constants;
 * - `models`: the geometry of the bay and post catalogue (src/world/barriers/models.js);
 * - `tile`: the bays, posts, cards and collision of one tile (src/world/barriers/place.js), from the tile as
 *   JSON bytes.
 */
import { placeBarriers } from '../../world/barriers/place.js';
import { buildBarrierModels } from '../../world/barriers/models.js';
import { TileMask } from '../../world/props/mask.js';

const state = { tileSize: 250, curbHeight: 0.15, waterLevel: -2.6, special: null };
const decoder = new TextDecoder();

/** @param {{tileSize?: number, curbHeight?: number, waterLevel?: number, special?: Object}} args */
export function setup(args) {
  if (!args) return true;
  if (args.tileSize > 0) state.tileSize = args.tileSize;
  if (Number.isFinite(args.curbHeight)) state.curbHeight = args.curbHeight;
  if (Number.isFinite(args.waterLevel)) state.waterLevel = args.waterLevel;
  if (args.special !== undefined) state.special = args.special;
  return true;
}

/** @returns {Object[]} MeshData of every model, in catalogue order */
export function models() {
  return buildBarrierModels();
}

/**
 * @param {{bytes?: Uint8Array, tile?: Object, i: number, j: number}} args
 */
export function tile(args) {
  const t0 = performance.now();
  const data = args.tile || (args.bytes ? JSON.parse(decoder.decode(args.bytes)) : {});
  if (!Array.isArray(data.barriers) || !data.barriers.length) {
    return { inst: new Float32Array(0), models: new Uint16Array(0), faces: new Float32Array(0), segs: new Float32Array(0), stats: { instances: 0, faces: 0, solids: 0, metres: 0, counts: {}, ms: 0 } };
  }
  const T = state.tileSize;
  const mask = new TileMask(data, T);
  const out = placeBarriers(data, { i: args.i, j: args.j, tileSize: T, curbHeight: state.curbHeight, waterLevel: state.waterLevel, special: state.special, mask });
  out.stats.ms = performance.now() - t0;
  return out;
}
