/** The copper figures and vases on the roof of the Winter Palace, the side towards the Neva. Everything is in `winter-palace/roof.js`. */
import { bodies, drawRoof, kindsOf, metaOf, sculpts as files } from './winter-palace/roof.js';

export const meta = { ...metaOf('neva', 'сторона Невы'), studio: { detail: [-5, 25, -91, 30, 200, 4] } };
export const sculpts = files(kindsOf('neva'));
export const build = (k, env) => drawRoof(k, env, 'neva');
export const collision = (c) => bodies(c, 'neva');
