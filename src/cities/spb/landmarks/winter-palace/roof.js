/**
 * The figures and vases on the balustrade of the Winter Palace: where each stands, and the drawing of one side of the palace.
 *
 * Hammered copper (1892-1902, after the sandstone figures of Rastrelli's roof). Sculpted by scripts/monuments/roof/winter.js after
 * photographs: seven figures, each with an outline of its own, the urn out of which a head in a crown of leaves looks, and the trophy with two
 * boys that stands over the coupled columns. Turned and mirrored they make the crowd. On the slopes of the gables (`gables.js`) sit a woman and a
 * bearded man; the gilded cartouches hang before them, the imperial crown stands over the clock.
 *
 * The four sides are four models (`winter-palace-roof-*.js`), so that only the side in front of the walker is dense; the palace itself
 * (`winter-palace.js`) ends with the pedestals. The lists follow its columns and gables (`plan.js`; tests/landmark.building-sculpture-fix.test.js holds
 * them together): `[what, x, z, turn, mirrored, y, scale]` in the frame of the palace.
 */
import { drawSculpt, sculptFiles } from '../../../../world/landmark/sculpt.js';
import { roofStatues, vasePart } from '../../../../world/landmark/ext/palace-square/classic.js';
import youth from './sculpts/roof-youth.far.js';
import goddess from './sculpts/roof-goddess.far.js';
import mars from './sculpts/roof-mars.far.js';
import minerva from './sculpts/roof-minerva.far.js';
import vase from './sculpts/roof-vase.far.js';
import sage from './sculpts/roof-sage.far.js';
import flora from './sculpts/roof-flora.far.js';
import hunter from './sculpts/roof-hunter.far.js';
import leana from './sculpts/roof-leana.far.js';
import leano from './sculpts/roof-leano.far.js';
import crown from './sculpts/roof-crown.far.js';
import shield from './sculpts/roof-shield.far.js';
import arms from './sculpts/roof-arms.far.js';
import trophy from './sculpts/roof-trophy.far.js';

const FAR = { youth, goddess, mars, minerva, vase, trophy, sage, flora, hunter, leana, leano, crown, shield, arms }, GILT = new Set(['shield', 'arms']);
/** The top of the pedestals (the balustrade ends at 23.5 m, its posts carry a cap). */
const TOP = 23.68;
/**
 * The copper is painted: photographs of 2013-2022 show nearly all of it a matt pale grey-buff with a little green in it, here and there a figure that has weathered
 * to a green-grey. (Those of 2005-2010 show the bare green.) This is the weathered one; the material itself darkens and greens it.
 */
export const COPPER = '#9AA396';
const TINTS = [COPPER, '#A6ACA0'];
/** The painted ones: no two neighbours are quite of a colour. */
const PAINTED = ['#A9AB9A', '#9DA192', '#B2B19F', '#A3A695', '#ACAE9F', '#979C8D'];
/** The ochre of the cartouches, as on the capitals. */
const OCHRE = '#C2A15A';

export const ROOF = {
  square: [
    ['vase', -93.02, 47.63, 180], ['sage', -100.87, 47.65, 172], ['trophy', -109.26, 47.68, 180, 1], ['vase', -108.99, 80.5, 0], ['hunter', -95.64, 82.39, 248],
    ['vase', -93.82, 85.23, 0], ['minerva', -81.42, 85.21, 0], ['vase', -69.75, 85.18, 0], ['youth', -57.35, 85.16, 6, 1], ['leana', -78.04, 85.6, 0, 0, 24.28],
    ['leana', -73.14, 85.59, 0, 1, 24.28], ['shield', -75.59, 85.87, 0, 0, 21.68, 1.02], ['vase', -55.54, 82.37, 90], ['trophy', -43.16, 86.82, 270, 1], ['goddess', -41.35, 88.43, 348],
    ['vase', -28.35, 88.4, 0], ['trophy', -15.68, 88.37, 0, 1], ['trophy', 6.72, 88.32, 0], ['hunter', 19.38, 88.29, 338, 1], ['vase', 32.38, 88.27, 0],
    ['trophy', -37.03, 88.67, 0, 0, 22.42, 0.62], ['trophy', -31.93, 88.66, 0, 1, 22.42, 0.62], ['shield', -34.48, 89.06, 0, 0, 21.35, 0.76], ['leana', -7.28, 88.65, 0, 0, 25.09], ['leano', -1.68, 88.64, 0, 1, 25.09],
    ['crown', -4.48, 88.1, 0, 0, 27.7, 1.05], ['shield', -4.48, 89.35, 0, 0, 22.45, 0.42], ['trophy', 22.96, 88.54, 0, 0, 22.42, 0.62], ['trophy', 28.06, 88.53, 0, 1, 22.42, 0.62], ['shield', 25.51, 88.93, 0, 0, 21.35, 0.76],
    ['trophy', 34.19, 86.65, 90], ['youth', 45.2, 81.56, 276], ['vase', 47.03, 83.99, 0], ['sage', 59.5, 83.95, 352, 1], ['vase', 71.23, 83.91, 0],
    ['goddess', 83.7, 83.87, 348, 1], ['leana', 62.91, 84.34, 0, 0, 24.28], ['leana', 67.81, 84.32, 0, 1, 24.28], ['shield', 65.36, 84.6, 0, 0, 21.68, 1.02], ['vase', 85.5, 81.4, 90],
    ['mars', 104.19, 79.81, 20], ['trophy', 111.35, 73.43, 0, 1],
  ],
  neva: [
    ['trophy', 111.52, -81.99, 180], ['vase', 105.75, -85.85, 90], ['trophy', 105.74, -89.71, 90, 1], ['minerva', 103.93, -91.31, 180, 1], ['vase', 93.44, -91.29, 180],
    ['youth', 88.57, -91.28, 186, 1], ['vase', 83.7, -91.27, 180], ['sage', 67.48, -91.23, 172], ['vase', 62.61, -91.22, 180], ['goddess', 57.73, -91.21, 168],
    ['vase', 47.25, -91.19, 180], ['leano', 77.54, -91.66, 180, 0, 23.8], ['leana', 73.64, -91.65, 180, 1, 23.8], ['shield', 75.59, -91.92, 180, 0, 21.8, 0.95], ['trophy', 45.44, -89.58, 270],
    ['flora', 36.08, -85.2, 194, 1], ['vase', 27.27, -85.18, 180], ['hunter', 18.45, -85.16, 158], ['vase', 9.63, -85.14, 180], ['minerva', -21.23, -85.08, 180],
    ['vase', -30.04, -85.06, 180], ['youth', -38.86, -85.04, 186, 1], ['vase', -47.68, -85.02, 180], ['leano', -2.1, -85.52, 180, 0, 24], ['leano', -9.5, -85.5, 180, 1, 24],
    ['arms', -5.8, -85.66, 180, 0, 22.35, 1], ['trophy', -57.05, -89.98, 90, 1], ['goddess', -58.86, -91.58, 168], ['vase', -65.07, -91.57, 180], ['mars', -70.53, -91.56, 200],
    ['vase', -75.99, -91.55, 180], ['flora', -93.98, -91.51, 194, 1], ['vase', -99.44, -91.5, 180], ['hunter', -104.9, -91.49, 158, 1], ['vase', -111.1, -91.48, 180],
    ['leano', -83.03, -91.94, 180, 0, 23.8], ['leana', -86.93, -91.93, 180, 1, 23.8], ['shield', -84.99, -92.2, 180, 0, 21.8, 0.95],
  ],
  admiralty: [
    ['vase', -112.88, -89.66, 272], ['minerva', -112.59, -78.96, 272], ['vase', -112.2, -64.04, 272], ['youth', -111.91, -53.34, 278], ['leana', -112.86, -73.94, 272, 0, 24.28],
    ['leana', -112.73, -69.04, 272, 1, 24.28], ['shield', -113.06, -71.48, 272, 0, 21.68, 1.02], ['trophy', -110.26, -51.56, 1], ['vase', -105.64, -51.61, 1], ['goddess', -97.47, -51.71, 349, 1],
    ['vase', -88.75, -48.05, 270], ['mars', -89.96, -44.28, 200], ['vase', -92.07, -42.47, 270], ['flora', -92.06, -37.49, 284], ['vase', -92.05, -33.25, 270],
    ['hunter', -92.04, -28.27, 248, 1], ['vase', -89.93, -26.47, 0], ['minerva', -88.7, -21.47, 270, 1], ['vase', -88.68, -12.54, 270], ['trophy', -93.74, -7.49, 180],
    ['sage', -95.22, -3.69, 265], ['vase', -95.14, -0.5, 271], ['trophy', -93.5, 1.88, 2], ['mars', -88.65, 6.75, 290, 1], ['vase', -88.62, 15.71, 270],
    ['flora', -89.82, 20.74, 194], ['vase', -91.94, 22.55, 270], ['hunter', -91.92, 27.76, 248], ['vase', -91.92, 32.22, 270], ['minerva', -91.9, 37.42, 270, 1],
    ['vase', -89.78, 39.23, 0], ['youth', -88.56, 43.42, 276, 1], ['vase', -110.86, 49.49, 270], ['mars', -110.85, 58.15, 290, 1], ['vase', -110.82, 70.04, 270],
    ['flora', -110.8, 78.7, 284, 1], ['leana', -111.24, 61.65, 270, 0, 24.28], ['leana', -111.23, 66.55, 270, 1, 24.28], ['shield', -111.5, 64.1, 270, 0, 21.68, 1.02], ['leana', -55.96, -2.82, 90, 0, 24.28],
    ['leana', -55.96, -7.72, 90, 1, 24.28], ['shield', -55.69, -5.27, 90, 0, 21.68, 1.02],
  ],
  hermitage: [
    ['vase', 112.95, 71.61, 90], ['vase', 112.94, 66.83, 90], ['vase', 112.93, 62.78, 90], ['vase', 112.92, 58.74, 90], ['vase', 112.91, 54.69, 90],
    ['vase', 112.9, 50.65, 90], ['vase', 112.89, 46.6, 90], ['vase', 112.88, 42.56, 90], ['vase', 112.87, 37.77, 90], ['hunter', 75.47, 9.25, 338, 1],
    ['vase', 84.14, 9.23, 0], ['vase', 92.81, 9.21, 0], ['vase', 101.48, 9.19, 0], ['trophy', 110.69, 9.17, 0, 1], ['vase', 112.29, 7.36, 90],
    ['vase', 112.28, 2.45, 90], ['vase', 112.27, -1.72, 90], ['vase', 112.26, -5.89, 90], ['vase', 112.25, -10.06, 90], ['vase', 112.24, -14.96, 90],
    ['youth', 73.86, -36.34, 6], ['vase', 82.46, -36.36, 0], ['vase', 91.05, -36.38, 0], ['vase', 99.65, -36.4, 0], ['trophy', 104.49, -36.41, 0, 1],
    ['trophy', 111.6, -43.82, 0], ['vase', 113.2, -45.63, 90], ['vase', 113.19, -50.5, 90], ['vase', 113.18, -54.64, 90], ['vase', 113.18, -58.77, 90],
    ['vase', 113.17, -62.91, 90], ['vase', 113.16, -67.04, 90], ['mars', 113.15, -71.17, 110, 1], ['vase', 113.14, -75.31, 90], ['vase', 113.13, -80.18, 90],
    ['leana', 37.57, -4.2, 270, 0, 24.28], ['leana', 37.57, 0.7, 270, 1, 24.28], ['shield', 37.3, -1.75, 270, 0, 21.68, 1.02],
  ],
};

/** The place of the palace on the map (`winter-palace.js`), and what the four models have in common. */
export const metaOf = (side, name) => ({
  id: `winter-palace-roof-${side}`,
  name: `Зимний дворец: статуи и вазы на кровле, ${name}`,
  replaces: [],
  at: { lat: 59.94044, lon: 30.31388 },
  facing: 144,
  ground: 'curb',
  radius: 120,
  height: 29.5,
  // a figure is 25 pixels tall at the first distance and 9 at the second
  nearTo: 150,
  midTo: 460,
  flood: { color: '#FFE2B8', strength: 1.0 },
});

export const sculpts = (kinds) => (q) => sculptFiles(kinds.map((w) => `roof-${w}`), q, (name) => new URL(`./sculpts/${name}.vws`, import.meta.url));
export const kindsOf = (side) => [...new Set(ROOF[side].map((q) => q[0]))];

/** Draw one side. A sculpt that has not come yet is stood in for by the plain figure of the kit. */
export function drawRoof(k, env, side) {
  const g = k.geo(env), tints = [...TINTS.map((c) => k.mat(k.KIND.patina, c)), ...PAINTED.map((c) => k.mat(k.KIND.porous, c))], copper = tints[0], gilt = k.mat(k.KIND.plaster, OCHRE);
  g.ao(1);
  let plain = null;
  ROOF[side].forEach(([what, x, z, turn, mirrored, y = TOP, s = 1], i) => {
    g.mat(GILT.has(what) ? gilt : g.far ? tints[2] : tints[(i * 5 + (i >> 2)) % tints.length]);
    g.push().at(x, y, z).rotY(turn);
    if (mirrored) g.mirrorX();
    if (s !== 1) g.scale(s, s, s);
    if (!drawSculpt(g, env, `roof-${what}`, { far: FAR[what], height: 3.2 }) && !g.far && y === TOP) {
      plain ||= { men: roofStatues(k, g, 3.0, copper), vase: vasePart(k, g, 2.3, copper) };
      g.put(what === 'vase' ? plain.vase : plain.men[Math.abs(Math.round(x)) % plain.men.length], 0, 0, 0);
    }
    g.pop();
  });
  return g;
}

/** A flier can land between the figures, not in them. */
export const bodies = (c, side) => { for (const [what, x, z, turn, , y] of ROOF[side]) if (y === undefined || y === TOP) { const w = what === 'vase' ? 1.3 : 1.1; c.box({ x, z, w, d: w, deg: turn, y0: TOP, y1: TOP + (what === 'vase' ? 2.2 : 3.2) }); } };
