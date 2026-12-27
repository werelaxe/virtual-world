/**
 * Street lamps of Moscow until its own posts are built (ML1-ML9 of docs/style-msk/street.md 6, wave 5 of docs/design/plan.md):
 * the plain modern posts of the shared code, none of the posts of Petersburg, no lamp on a cable, no bracket on a facade, no cable from
 * roof to roof. Key `lamps` of the city module (../index.js says what the shared code asks).
 */
import { LIGHT, TYPE } from '../../world/lamps/catalog.js';
import { inGardenRing } from './streets.js';

/**
 * The colour of the light (street.md 6 [E]): warm on the lanes inside the Garden Ring, neutral on the masts of the main streets and
 * of the districts, orange sodium nowhere in the centre and on a tenth of the lamps of the yards outside.
 * @param {number} type @param {string} tier @param {number} r a random number of the street @param {number} e @param {number} n
 */
function colour(type, tier, r, e, n) {
  const centre = inGardenRing(e, n);
  if (type === TYPE.FLOOD) return r < 0.8 ? LIGHT.NEUTRAL : LIGHT.WARM;
  if (centre) return tier === 'C' || tier === 'P' ? LIGHT.WARM : LIGHT.NEUTRAL;
  return tier === 'D' && r < 0.1 ? LIGHT.SODIUM : LIGHT.NEUTRAL;
}

export default { colour };
