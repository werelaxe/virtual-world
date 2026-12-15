/**
 * Worker tasks of the road vehicles (`ctx.workers.call('vehicles.<export>', args)`), see src/sim/vehicles/.
 *
 * - `build`: the geometry of every body type at every level of detail, packed into the float textures of the
 *   batch renderer (src/sim/vehicles/build.js `packLod`).
 */
import { BODY } from '../../sim/vehicles/catalog.js';
import { buildAllLods, packLod } from '../../sim/vehicles/build.js';

/**
 * @param {{width?: number}} [args]
 * @returns {{lods: ReturnType<typeof packLod>[], ms: number}}
 */
export function build(args = {}) {
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const lods = buildAllLods(BODY).map((l) => packLod(l, args.width || 1024));
  const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  return { lods, ms: t1 - t0 };
}
