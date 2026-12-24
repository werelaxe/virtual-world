/** The copper figures and vases on the roof of the Winter Palace, the side towards Palace Square. Everything is in `winter-palace/roof.js`. */
import { bodies, drawRoof, kindsOf, metaOf, sculpts as files } from './winter-palace/roof.js';

export const meta = { ...metaOf('square', 'сторона Дворцовой площади'), studio: { detail: [-5, 25, 88, 30, 12, 4] } };
export const sculpts = files(kindsOf('square'));
export const build = (k, env) => drawRoof(k, env, 'square');
export const collision = (c) => bodies(c, 'square');
