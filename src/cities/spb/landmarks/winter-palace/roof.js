/**
 * The figures and vases on the balustrade of the Winter Palace: where each stands, and the drawing of one side of the palace.
 *
 * Hammered copper (1892-1902, after the sandstone figures of Rastrelli's roof). Sculpted by scripts/monuments/roof/winter.js after
 * photographs: four figures, each with an outline of its own, the vase with two masks and a bush of acanthus, and the trophy with two
 * boys that stands over the coupled columns at the ends of the long fronts. Turned and mirrored they make the crowd.
 *
 * The four sides are four models (`winter-palace-roof-*.js`), so that only the side in front of the walker is dense; the palace itself
 * (`winter-palace.js`) ends with the pedestals. The lists follow its columns: `[what, x, z, turn, mirrored]` in the frame of the palace.
 */
import { drawSculpt, sculptFiles } from '../../../../world/landmark/sculpt.js';
import { roofStatues, vasePart } from '../../../../world/landmark/ext/palace-square/classic.js';
import youth from './sculpts/roof-youth.far.js';
import goddess from './sculpts/roof-goddess.far.js';
import mars from './sculpts/roof-mars.far.js';
import minerva from './sculpts/roof-minerva.far.js';
import vase from './sculpts/roof-vase.far.js';
import trophy from './sculpts/roof-trophy.far.js';

const FAR = { youth, goddess, mars, minerva, vase, trophy };
/** The top of the pedestals (the balustrade ends at 23.5 m, its posts carry a cap). */
const TOP = 23.68;
/**
 * Dark green-grey copper. The palace has them in two states today, some near black with green streaks, some newly painted a pale
 * grey-green; this is between the two, dark against the sky and still with a front and a shadow side (the material itself darkens and greens it). [E] from photographs of 2019-2024.
 */
export const COPPER = '#9AA396';
/** The same between the freshly painted ones and those near black: no two neighbours are quite of a colour. */
const TINTS = [COPPER, '#B0B6AB', '#87968A', '#9AA396', '#A6ACA0', '#7F8E84'];
/** About every third one is painted a matt grey-buff and shows no green at all. */
const PAINTED = ['#8C8E80', '#7C8277', '#969687'];

export const ROOF = {
  square: [
    ['vase', -78.12, 91.87, 0], ['minerva', -73.36, 91.87, 16, 1], ['trophy', -41.35, 88.43, 0], ['youth', -36.39, 88.42, 340], ['vase', -32.17, 88.41, 0],
    ['mars', -27.95, 88.4, 346], ['vase', -23.73, 88.39, 0], ['goddess', -19.5, 88.38, 10, 1], ['vase', -15.28, 88.37, 0], ['youth', -8.08, 88.35, 22],
    ['goddess', -0.88, 88.34, 354], ['vase', 6.32, 88.32, 90], ['minerva', 10.54, 88.31, 0, 1], ['vase', 14.76, 88.3, 0], ['mars', 18.98, 88.29, 16],
    ['vase', 23.2, 88.29, 90], ['goddess', 27.42, 88.28, 340], ['trophy', 32.38, 88.27, 0, 1], ['vase', 63.93, 90.52, 0], ['mars', 67.91, 90.49, 346, 1],
    ['vase', -104.5, 80.49, 0], ['minerva', -95.64, 82.39, 292], ['vase', -94.02, 85.23, 0], ['youth', -89.15, 85.22, 354, 1], ['vase', -66.58, 85.19, 0],
    ['mars', -57.15, 85.16, 0], ['vase', -55.54, 82.37, 90], ['goddess', -51.24, 80.48, 16], ['vase', 39.68, 80, 0], ['youth', 45.2, 81.56, 250, 1],
    ['vase', 46.83, 83.99, 0], ['goddess', 52.08, 83.97, 346], ['vase', 74.59, 83.87, 0], ['minerva', 83.89, 83.87, 10], ['vase', 85.5, 81.4, 90],
    ['mars', 90.49, 79.83, 22, 1], ['vase', 99.4, 79.82, 0], ['goddess', 104.39, 79.81, 354],
  ],
  neva: [
    ['trophy', 103.93, -91.31, 180], ['vase', 98.94, -91.3, 270], ['youth', 94.7, -91.29, 190], ['vase', 90.45, -91.28, 180], ['minerva', 86.2, -91.27, 202],
    ['vase', 81.96, -91.27, 270], ['mars', 77.71, -91.26, 174, 1], ['minerva', 73.46, -91.25, 180], ['vase', 69.22, -91.24, 180], ['goddess', 64.97, -91.23, 196],
    ['vase', 60.73, -91.22, 180], ['youth', 56.48, -91.21, 160, 1], ['vase', 52.23, -91.2, 180], ['trophy', 47.25, -91.19, 180, 1], ['vase', 4.09, -90.04, 180],
    ['minerva', -2.74, -90.07, 166], ['youth', -8.84, -90.09, 190], ['vase', -15.67, -90.12, 180], ['trophy', -58.86, -91.58, 180], ['vase', -63.83, -91.57, 270],
    ['mars', -68.06, -91.56, 202, 1], ['vase', -72.29, -91.56, 180], ['goddess', -76.52, -91.55, 174], ['vase', -80.75, -91.54, 270], ['youth', -84.98, -91.53, 180],
    ['vase', -89.21, -91.52, 180], ['goddess', -93.44, -91.52, 196, 1], ['vase', -97.67, -91.51, 270], ['minerva', -101.9, -91.5, 160], ['vase', -106.13, -91.49, 180],
    ['vase', 105.75, -85.85, 90], ['vase', 40.63, -85.21, 180], ['goddess', 32.08, -85.19, 202], ['youth', 23.52, -85.17, 174], ['vase', 14.97, -85.15, 180],
    ['minerva', 5.89, -87.13, 90, 1], ['vase', -17.5, -87.16, 269], ['vase', -22.35, -85.07, 180], ['youth', -30.88, -85.05, 196], ['mars', -39.42, -85.04, 160],
    ['vase', -47.96, -85.02, 180],
  ],
  admiralty: [
    ['trophy', -112.88, -89.66, 272], ['vase', -112.74, -84.56, 2], ['youth', -112.63, -80.21, 282], ['vase', -112.51, -75.85, 272], ['minerva', -112.4, -71.5, 294],
    ['vase', -112.28, -67.15, 2], ['mars', -112.16, -62.79, 266, 1], ['vase', -112.05, -58.44, 272], ['trophy', -111.91, -53.34, 272, 1], ['vase', -92.07, -42.47, 270],
    ['goddess', -92.06, -37.49, 270], ['mars', -92.05, -33.25, 286], ['vase', -92.04, -28.27, 270], ['vase', -91.94, 22.55, 270], ['youth', -91.92, 27.76, 250, 1],
    ['minerva', -91.92, 32.22, 256], ['vase', -91.9, 37.42, 270], ['trophy', -110.86, 49.49, 270], ['mars', -110.86, 54.19, 280], ['vase', -110.85, 58.15, 270],
    ['minerva', -110.84, 62.11, 292, 1], ['goddess', -110.83, 66.08, 264], ['vase', -110.82, 70.04, 0], ['youth', -110.81, 74, 270], ['trophy', -110.8, 78.7, 270, 1],
    ['vase', -105.64, -51.61, 1], ['mars', -97.47, -51.71, 347], ['vase', -88.75, -48.05, 270], ['goddess', -89.96, -44.28, 190, 1], ['vase', -89.93, -26.47, 0],
    ['mars', -88.7, -21.47, 292], ['vase', -88.68, -12.54, 270], ['youth', -93.74, -7.49, 174], ['vase', -95.22, -3.69, 273], ['minerva', -95.14, -0.5, 271, 1],
    ['vase', -93.5, 1.88, 2], ['mars', -88.65, 6.75, 286], ['vase', -88.62, 15.71, 270], ['minerva', -89.82, 20.74, 160], ['vase', -89.78, 39.23, 0],
    ['goddess', -88.56, 43.42, 256, 1], ['vase', -93.02, 47.63, 180], ['youth', -100.87, 47.65, 190], ['mars', 75.47, 9.25, 0], ['vase', 84.14, 9.23, 90],
    ['youth', 92.81, 9.21, 16, 1], ['vase', 101.48, 9.19, 0], ['minerva', 73.86, -36.34, 340], ['vase', 82.46, -36.36, 90], ['mars', 91.05, -36.38, 346],
    ['vase', 99.65, -36.4, 0], ['minerva', 104.49, -36.41, 10, 1],
  ],
  hermitage: [
    ['vase', 112.95, 71.61, 90], ['vase', 112.94, 66.83, 180], ['vase', 112.93, 62.78, 90], ['vase', 112.92, 58.74, 90], ['vase', 112.91, 54.69, 90],
    ['vase', 112.9, 50.65, 180], ['vase', 112.89, 46.6, 90], ['vase', 112.88, 42.56, 90], ['vase', 112.87, 37.77, 90], ['vase', 112.29, 7.36, 90],
    ['vase', 112.28, 2.45, 90], ['vase', 112.27, -1.72, 90], ['vase', 112.26, -5.89, 90], ['vase', 112.25, -10.06, 90], ['vase', 112.24, -14.96, 90],
    ['vase', 113.2, -45.63, 90], ['vase', 113.19, -50.5, 180], ['vase', 113.18, -54.64, 90], ['vase', 113.18, -58.77, 90], ['vase', 113.17, -62.91, 90],
    ['vase', 113.16, -67.04, 180], ['vase', 113.15, -71.17, 90], ['vase', 113.14, -75.31, 90], ['vase', 113.13, -80.18, 90],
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
  height: 27.2,
  // a figure is 25 pixels tall at the first distance and 9 at the second
  nearTo: 150,
  midTo: 460,
  flood: { color: '#FFE2B8', strength: 1.0 },
});

export const sculpts = (kinds) => (q) => sculptFiles(kinds.map((w) => `roof-${w}`), q, (name) => new URL(`./sculpts/${name}.vws`, import.meta.url));
export const kindsOf = (side) => [...new Set(ROOF[side].map((q) => q[0]))];

/** Draw one side. A sculpt that has not come yet is stood in for by the plain figure of the kit. */
export function drawRoof(k, env, side) {
  const g = k.geo(env), tints = [...TINTS.map((c) => k.mat(k.KIND.patina, c)), ...PAINTED.map((c) => k.mat(k.KIND.porous, c))], copper = tints[0];
  g.ao(1);
  let plain = null;
  ROOF[side].forEach(([what, x, z, turn, mirrored], i) => {
    g.mat(g.far ? copper : tints[(i * 5 + (i >> 2)) % tints.length]);
    g.push().at(x, TOP, z).rotY(turn);
    if (mirrored) g.mirrorX();
    if (!drawSculpt(g, env, `roof-${what}`, { far: FAR[what], height: 3.2 }) && !g.far) {
      plain ||= { men: roofStatues(k, g, 3.0, copper), vase: vasePart(k, g, 2.3, copper) };
      g.put(what === 'vase' ? plain.vase : plain.men[Math.abs(Math.round(x)) % plain.men.length], 0, 0, 0);
    }
    g.pop();
  });
  return g;
}

/** A flier can land between the figures, not in them. */
export const bodies = (c, side) => { for (const [what, x, z, turn] of ROOF[side]) { const w = what === 'vase' ? 1.3 : 1.1; c.box({ x, z, w, d: w, deg: turn, y0: TOP, y1: TOP + (what === 'vase' ? 2.2 : 3.2) }); } };
