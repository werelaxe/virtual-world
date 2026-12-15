/**
 * Worker task of the transit system: builds and packs the geometry of every bus, trolleybus and tram body and
 * of the small parts (bellows, bogies, poles, pantographs, people) for the instanced renderer.
 * `ctx.workers.call('transit.build', { width })` → `{ sections: PackedLod[3], parts: PackedLod[2], params }`.
 */
import { buildAll } from '../../sim/transit/build.js';

/** @param {{width?: number}} [args] */
export function build(args = {}) {
  return buildAll(args);
}
