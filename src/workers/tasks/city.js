/**
 * The city of this worker (see src/cities/index.js).
 *
 * - `use` (broadcast once, before anything else): what `theCity()` answers in the pure functions this worker runs.
 */
import { useCity } from '../../cities/index.js';

/** @param {{id: string}} args */
export async function use({ id }) {
  await useCity(id);
}
