/**
 * The city-specific rules of the ground, by city id (see src/cities/spb/ground.js for what a city provides).
 * A city without rules gets plain streets: no parade pavements, no plaza pattern.
 */
import spb from '../../cities/spb/ground.js';

const CITIES = { spb };

/**
 * @param {string} id city id
 * @returns {{ground: import('../geom/terrain.js').GroundSpecial|null, plazaGlsl: string}}
 */
export function cityGround(id) {
  return CITIES[id] || { ground: null, plazaGlsl: '' };
}
