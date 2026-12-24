/** The copper figures and vases on the roof of the Winter Palace, the side towards the Small Hermitage (vases only: nobody sees it from the ground). Everything is in `winter-palace/roof.js`. */
import { bodies, drawRoof, kindsOf, metaOf, sculpts as files } from './winter-palace/roof.js';

export const meta = { ...metaOf('hermitage', 'сторона Малого Эрмитажа'), studio: { detail: [112, 25, 55, 30, 90, 4] } };
export const sculpts = files(kindsOf('hermitage'));
export const build = (k, env) => drawRoof(k, env, 'hermitage');
export const collision = (c) => bodies(c, 'hermitage');
