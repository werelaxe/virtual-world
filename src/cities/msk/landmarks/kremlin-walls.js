/** The Kremlin wall along Red Square and the Vasilyevsky slope, from the Беклемишевская to the Угловая Арсенальная (line and heights: ./kremlin-walls/line.js). */
import { wallMeta, buildWall, wallCollision } from './kremlin-walls/line.js';

export const meta = wallMeta('kremlin-walls', 'square', [-60, -165], 48, [-2470048, -2470039, -2470034, -2470042, -3233168, -2470036], { studio: { detail: [0, 12, 0, 60, 30, 8] } });
export const build = buildWall;
export const collision = wallCollision;
