/**
 * Worker task of the transit system: builds and packs the geometry of every bus, trolleybus and tram body and
 * of the small parts (bellows, bogies, poles, pantographs, people) for the instanced renderer.
 * `ctx.workers.call('transit.build', { width })` → `{ sections: PackedLod[3], parts: PackedLod[2], params }`.
 */
import { buildAll } from '../../sim/transit/build.js';
import { buildInteriors } from '../../sim/transit/interior.js';

/** @param {{width?: number}} [args] */
export function build(args = {}) {
  return buildAll(args);
}

/** The inside of every section of model `mi` for the passenger (transit/interior.js). */
export function interior(args = {}) {
  return buildInteriors(args.model || 0);
}
