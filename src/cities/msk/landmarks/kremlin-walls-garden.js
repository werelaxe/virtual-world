/** The Kremlin wall along the Alexander Garden, from the Угловая Арсенальная to the Боровицкая (line and heights: ./kremlin-walls/line.js). */
import { wallMeta, buildWall, wallCollision } from './kremlin-walls/line.js';

export const meta = wallMeta('kremlin-walls-garden', 'garden', [-395, -205], 290, [-1360629, -2470043, -2470033, -2470049, -3272131, -2470050], { studio: { detail: [0, 12, 0, 60, 30, 8] } });
export const build = buildWall;
export const collision = wallCollision;
