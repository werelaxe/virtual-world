/**
 * Worker tasks of the road vehicles (`ctx.workers.call('vehicles.<export>', args)`), see src/sim/vehicles/.
 *
 * - `build`: the geometry of every body type at every level of detail, packed into the float textures of the
 *   batch renderer (src/sim/vehicles/build.js `packLod`).
 * - `buildClose`: the close-up level of the bodies that have one (src/sim/vehicles/close.js), asked for only when
 *   the setting of that level is on.
 */
import { BODY } from '../../sim/vehicles/catalog.js';
import { buildAllLods, packLod } from '../../sim/vehicles/build.js';
import { buildCloseLod, packCloseLod } from '../../sim/vehicles/close.js';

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

/**
 * @param {{width?: number}} [args]
 * @returns {{lod: ReturnType<typeof packCloseLod>, ms: number}}
 */
export function buildClose(args = {}) {
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const lod = packCloseLod(buildCloseLod(BODY), args.width || 1024);
  const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  return { lod, ms: t1 - t0 };
}
