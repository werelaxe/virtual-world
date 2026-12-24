/** The copper figures and vases on the roof of the Winter Palace, the side towards the Admiralty. Everything is in `winter-palace/roof.js`. */
import { bodies, drawRoof, kindsOf, metaOf, sculpts as files } from './winter-palace/roof.js';

export const meta = { ...metaOf('admiralty', 'сторона Адмиралтейства'), studio: { detail: [-110, 25, 60, 30, -80, 4] } };
export const sculpts = files(kindsOf('admiralty'));
export const build = (k, env) => drawRoof(k, env, 'admiralty');
export const collision = (c) => bodies(c, 'admiralty');
