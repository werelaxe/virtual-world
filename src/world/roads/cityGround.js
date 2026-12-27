/**
 * The rules of the ground of the city this page shows (key `ground` of its module, src/cities/index.js; what it holds:
 * src/cities/spb/ground.js). A city without rules gets plain streets: no parade pavements, no plaza pattern.
 */
import { theCity } from '../../cities/index.js';

/** @returns {{ground: import('../geom/terrain.js').GroundSpecial|null, plazaGlsl: string}} */
export const cityGround = () => theCity().ground;
