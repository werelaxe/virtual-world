/**
 * Worker tasks of the drawbridges (`ctx.workers.call('drawbridge.<export>', args)`).
 *
 * - `leaf`: the mesh, railing lists, lights and walkable top of one leaf (src/world/bridges/leaf.js).
 */
import { buildLeaf } from '../../world/bridges/leaf.js';

/**
 * One leaf of a drawbridge.
 * @param {{name: string, k: number, curbHeight?: number, waterLevel?: number}} args
 */
export function leaf(args) {
  const t0 = performance.now();
  const out = buildLeaf(args);
  if (out) out.stats.ms = performance.now() - t0;
  return out;
}
