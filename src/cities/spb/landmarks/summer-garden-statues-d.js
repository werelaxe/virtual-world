/**
 * Летний сад: one group of the garden's statues (see `summer-garden/statuary.js`, GROUPS key 'd'), its own
 * landmark model so that it loads its near level by its own distance. Drawn in the frame of `summer-garden.js`,
 * shifted to the middle of the group.
 */
import { statueModel } from './summer-garden/statuary.js';

const model = statueModel('d');

export const meta = model.meta;

export function build(k, env) {
  return model.build(k, env);
}

export function collision(c) {
  model.collision(c);
}
