/**
 * Worker tasks of the landmark system (src/world/landmarks.js):
 * - `setup` (broadcast once): which OSM buildings the models replace and what they clear, for `stripTile`;
 * - `build`: run a model's `build(k, env)` for one level of detail and hand back the geometry.
 */
import { setReplaced } from '../../world/landmark/replace.js';
import { setBasins } from '../../world/landmark/basin.js';
import { buildLandmark } from '../../world/landmark/build.js';

/** @param {Parameters<typeof setReplaced>[0]} args */
export function setup(args) {
  setReplaced(args);
  setBasins(args);
  return true;
}

/**
 * @param {{city: string, id: string, lod: 'near'|'mid'|'far', quality?: number, constants?: Object, collision?: boolean}} args
 */
export function build(args) {
  return buildLandmark(args);
}
