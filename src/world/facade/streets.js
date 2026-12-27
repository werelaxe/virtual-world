/**
 * What the name of a street says about the fronts on it (pure, worker-safe): the parade tier A of street.md 2.1 and the fronts
 * that are floodlit at night (life.md 10.2). The lists are the city's: key `streets` of its module (src/cities/index.js).
 */
import { theCity } from '../../cities/index.js';
import { normName } from '../../cities/names.js';

export { normName };

/**
 * Is a way of this name a tier A street at planar `(e, n)`?
 * @param {string} name `n` of the way
 * @param {number} e @param {number} [n] planar metres of the point considered
 * @param {string} [cls] class of the way
 */
export function isTierA(name, e, n, cls) {
  return !!name && theCity().streets.tierOf(name, cls, e, n) === 'A';
}

/**
 * How the fronts on a way of this name are floodlit: 0 not, 1 until about 01:00, 2 to sunrise.
 * @param {string} name
 * @param {number} e @param {number} [n] planar metres
 * @param {string} [cls] class of the way
 * @returns {0|1|2}
 */
export function floodKind(name, e, n, cls) {
  return name ? theCity().streets.flood(name, cls, e, n) : 0;
}

/**
 * The tier the city's own list gives a street, in the letters every builder knows: the expressways, the ring and radial roads and
 * the boulevards of a city that tells them apart (W, R, V) count as main streets. Undefined: the class of the way decides.
 * @returns {'A'|'B'|'C'|'D'|'E'|'P'|undefined}
 */
export function ownTier(name, cls, e, n) {
  const t = theCity().streets.tierOf(name, cls, e, n);
  return t === 'W' || t === 'R' || t === 'V' ? 'B' : t;
}

/** Are the fronts on a way of this name floodlit at night (life.md 10.2)? */
export function isFloodlit(name, e, n, cls) {
  return floodKind(name, e, n, cls) > 0;
}
