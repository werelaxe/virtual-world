/** The two hands of Shemyakin's Peter (peter-shemyakin.js) as a cast of their own: long bony fingers over the ends of the arm-rests, polished to gold by the visitors. */
import { union } from '../horse-tamers/lib/sdf.js';
import { hands, VIEWS as V } from './peter-shemyakin.js';
export const VIEWS = { r02: V.r02, l02: V.l02, l06: V.l06, r06: V.r06 };
export const BOUNDS = [-0.5, 0.85, 0.15, 0.55, 1.05, 0.5];
export const CLOSED = true;
export function build() { return union(0.001, ...hands()); }
