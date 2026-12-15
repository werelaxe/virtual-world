/**
 * Worker tasks of the horse-drawn carriages (`ctx.workers.call('carriages.<export>', args)`), see src/sim/carriages/.
 *
 * - `build`: the horse (near and far models) and every carriage type packed into vertex textures.
 */
import { buildHorse } from '../../sim/carriages/horse.js';
import { buildVehicle } from '../../sim/carriages/vehicles.js';
import { packVehiclesData } from '../../sim/carriages/pack.js';

/**
 * @returns {{horse: Object[], vehicles: Object[]}} horse models `[near, far]`; packed vehicles `[near, far]`
 */
export function build() {
  const horse = [buildHorse({ detail: true }), buildHorse({ detail: false })];
  const vehicles = [true, false].map((detail) => packVehiclesData([0, 1, 2].map((t) => buildVehicle(t, { detail }))));
  return { horse, vehicles };
}
