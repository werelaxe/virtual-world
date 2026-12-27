/**
 * The stands of the carriages: how many wait where. The table is the city's (`carriages.stands` of the city module;
 * Petersburg: src/cities/spb/carriages.js); in a city without carriages the system stays off.
 */
import { theCity } from '../../cities/index.js';

/** Stand rules for a stop name (a default for a stop the table does not know). */
export function standRules(name) {
  const own = theCity().carriages;
  for (const s of own ? own.stands : []) if (name.includes(s.match)) return s;
  return { match: name, wait: [1, 2, 0, 1] };
}
