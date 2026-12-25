/** Worker tasks of the rideable kick scooter (`ctx.workers.call('scooter.build')`), see src/sim/scooter/model.js. */
import { buildScooterModel } from '../../sim/scooter/model.js';

export function build() {
  return buildScooterModel();
}
