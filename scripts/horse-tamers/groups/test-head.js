/** A horse's head by itself, level, for work on the head (study.mjs test-head --views=left,front,fl). */
import { horseHead } from '../lib/horse.js';
const O = {};
export const build = () => horseHead({ poll: [0, 0, 0], muzzle: [0, 0, 0.75], face: [0, 1, 0], open: 6, flare: 1.12, ears: { L: [0.2, 0.9, -0.1], R: [-0.2, 0.9, -0.1], faceL: [0.75, 0, 0.7], faceR: [-0.35, 0, 0.94], len: 0.17 }, ...O }).field;
