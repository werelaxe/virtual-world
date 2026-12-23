/**
 * The east wing of the colonnade of the Kazan Cathedral, with its gate pavilion and the general in front of it
 * (Barclay de Tolly west, Kutuzov east). Drawn by `kazan/parts.js` in the frame of the cathedral (header of
 * `kazan.js`); this model is anchored at the middle of the wing so that it loads its near level by its own distance.
 */
import { wingModel } from './kazan/parts.js';

const wing = wingModel(-1);

export const meta = wing.meta;

export const sculpts = wing.sculpts;

export function build(k, env) {
  return wing.build(k, env);
}

export function collision(c) {
  wing.collision(c);
}
