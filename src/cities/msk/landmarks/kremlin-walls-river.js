/** The Kremlin wall over the Kremlin embankment, from the Боровицкая to the Беклемишевская (line and heights: ./kremlin-walls/line.js). */
import { wallMeta, buildWall, wallCollision } from './kremlin-walls/line.js';

export const meta = wallMeta('kremlin-walls-river', 'river', [-185, -520], 170, [-2470041, -2470038, -2470037, -2470047], { studio: { detail: [0, 9, 0, 60, 30, 8] } });
export const build = buildWall;
export const collision = wallCollision;
