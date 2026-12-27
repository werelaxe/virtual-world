/**
 * Worker tasks of the `vegetation` system (`ctx.workers.call('vegetation.<export>', args)`).
 *
 * - `setup` (broadcast once): city constants, the named gardens and the parade lines;
 * - `tile`: what grows on one tile (src/world/vegetation/classify.js), from the tile as JSON bytes;
 * - `geometry`: the tree models of one family and level (src/world/vegetation/treegeom.js).
 */
import { classifyTile } from '../../world/vegetation/classify.js';
import { buildTreeGeometry } from '../../world/vegetation/treegeom.js';
import { theCity } from '../../cities/index.js';

const city = { tileSize: 250, curbHeight: 0.15, rules: null, parade: [], synth: 1 };
const decoder = new TextDecoder();

/**
 * @param {{tileSize?: number, curbHeight?: number, rules?: Object, parade?: Array<number[]>, synth?: number}} args
 */
export function setup(args) {
  if (!args) return true;
  if (args.tileSize > 0) city.tileSize = args.tileSize;
  if (Number.isFinite(args.curbHeight)) city.curbHeight = args.curbHeight;
  if (args.rules !== undefined) city.rules = args.rules;
  if (Array.isArray(args.parade)) city.parade = args.parade;
  if (Number.isFinite(args.synth)) city.synth = args.synth;
  return true;
}

/**
 * @param {{bytes?: Uint8Array, tile?: Object, i: number, j: number, synth?: number}} args
 */
export function tile(args) {
  const t0 = performance.now();
  const data = args.tile || (args.bytes ? JSON.parse(decoder.decode(args.bytes)) : {});
  const out = classifyTile(data, {
    i: args.i,
    j: args.j,
    tileSize: city.tileSize,
    curbHeight: city.curbHeight,
    rules: city.rules,
    parade: city.parade,
    synth: Number.isFinite(args.synth) ? args.synth : city.synth,
  });
  out.stats.ms = performance.now() - t0;
  return out;
}

/**
 * @param {{family: number, lod: number, seed?: number}} args
 */
export function geometry(args) {
  return buildTreeGeometry(args.family, args.lod, args.seed || 1, !!(theCity().gardens && theCity().gardens.denseConifers));
}
