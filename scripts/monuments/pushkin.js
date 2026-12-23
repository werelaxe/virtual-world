/**
 * Pushkin on Arts Square (M. K. Anikushin, 1957), modelled in clay from photographs of the monument (cameras found by lib/match.mjs).
 *
 * What makes it unlike any other: the poet speaks. The weight is on the left leg set back and out, the chest is wide open, the right arm is
 * flung out to the side with the open palm up and the thumb in the air, the head is thrown back and turned the other way, to his left. A mop
 * of thick curls stands over a high bare forehead and runs down as side-whiskers to the jaw; the points of a high soft collar, a neckcloth whose
 * ends fly to his right. The long frock coat hangs open: its left front falls straight as a board from a broad notched lapel, the right one
 * is caught by the wind and shows its lining to the corner that flies out behind the arm. The bronze is left rough from the modelling tool.
 *
 * Frame of the garden library (scripts/garden-statues): metres of a figure 1.82 m tall on its plate, y up, +z the front, +x his left; the recipe
 * scales it to 4.1 m. Pixels in the drawings are those of the photographs: B three quarters from his left, S his left side, F the front.
 *
 *   node scripts/garden-statues/sculpt.mjs scripts/monuments/pushkin.js --preview=<file>.png --views=bust,side,front
 */
import { V, M3, sphere, ellipsoid, cone, box, union, add, carve, intersect, scale, move, castRay, hash, displace, noise3 } from '../horse-tamers/lib/sdf.js';
import { photo } from '../garden-statues/lib/photo.js';
import { wide, trunk } from '../garden-statues/lib/body.js';
import { hand, limb } from '../garden-statues/lib/anatomy.js';
import { relief, handmade, lineThrough } from '../garden-statues/lib/cloth.js';
import { net, mantle } from '../garden-statues/lib/mantle.js';
import { visage } from '../garden-statues/lib/visage.js';
import { snail, waveLock } from '../garden-statues/lib/hair.js';

const SIDE = photo({ eye: [12.462, -1.217, 1.038], yaw: 85.17, pitch: -9.37, roll: 0.34, focal: 18074.6, size: [1920, 3271] });
const BUST = photo({ eye: [4.934, -1.258, 6.268], yaw: 38.97, pitch: -12.81, roll: 2.41, focal: 6832.6, size: [1920, 2888] });
const FRONT = photo({ eye: [0.208, -0.502, 7.381], yaw: 1.57, pitch: -0.16, roll: -0.01, focal: 4131.5, size: [1920, 2995] });

const PLATE = 0.078;
/** Strokes of the modelling tool on a field, drawn on a photograph: [[x, y, left, right, height], ...]. */
const pen = (field, cam) => { const at = (x, y) => cam.onto(field, x, y); at.field = field; return at; };
const drawn = (field, cam, list) => list.map(([w, h, ...pts]) => ({ draw: pen(field, cam), knots: pts.map(([x, y, k = 1], i) => { const e = i === 0 || i === pts.length - 1 ? 0.45 : 1; return [x, y, w * k, w * k, h * k * e]; }) }));
/** The surface as the modeller left it: uneven dabs of clay drawn downwards, `a` metres deep, `w` metres wide. */
const dabbed = (f, a = 0.0018, w = 0.034) => displace(f, (x, y, z) => { const n = noise3(x / w + 3, y / w * 0.62, z / w), m = noise3(x / w * 2.4 + 11, y / w * 1.5 + 5, z / w * 2.4); return a * (1.15 * n + 0.75 * m); }, a * 1.9, 0.007);
/** A scrap of thin cloth through rows of points. */
const scrap = (rows, half = 0.0045, lines = [], o = {}) => mantle(net(rows, { cell: 0.007 }), { step: 0.0028, half, spread: 0.04, lines, ...o }).field;

/* ------------------------------------------------------------------------------------------------ the legs */

function legs() {
  // [x, y, z, half width, front, back]
  const R = trunk([[-0.125, 0.86, 0, 0.09, 0.095, 0.105], [-0.143, 0.7, 0.01, 0.086, 0.1, 0.098], [-0.155, 0.6, 0.03, 0.078, 0.096, 0.09], [-0.142, 0.47, 0.022, 0.07, 0.08, 0.08], [-0.135, 0.38, 0.008, 0.066, 0.075, 0.074], [-0.118, 0.28, 0.0, 0.058, 0.066, 0.066], [-0.108, 0.2, 0.002, 0.051, 0.064, 0.06], [-0.106, 0.14, 0.006, 0.054, 0.076, 0.072, 0, 0.12], [-0.106, 0.106, 0.004, 0.054, 0.078, 0.075, 0, 0.32]]);
  const L = trunk([[0.025, 0.86, -0.005, 0.09, 0.095, 0.105], [0.058, 0.7, -0.01, 0.084, 0.092, 0.105], [0.073, 0.6, -0.026, 0.078, 0.084, 0.092], [0.1, 0.47, -0.05, 0.069, 0.077, 0.08], [0.111, 0.38, -0.07, 0.063, 0.072, 0.072], [0.124, 0.28, -0.096, 0.056, 0.066, 0.066], [0.133, 0.2, -0.115, 0.052, 0.072, 0.07], [0.14, 0.14, -0.122, 0.057, 0.09, 0.078, 0, 0.12], [0.14, 0.107, -0.124, 0.057, 0.092, 0.082, 0, 0.32]]);
  const r = relief(wide(R, 0.03), [...drawn(R, BUST, [
    [0.018, 0.009, [920, 1420], [935, 1520], [968, 1620], [980, 1700]], [0.02, -0.008, [945, 1420], [962, 1520], [990, 1600]], [0.014, 0.008, [975, 1440], [985, 1540], [1000, 1640]],
    [0.014, 0.0075, [925, 1640], [950, 1700], [985, 1735]], [0.013, -0.007, [922, 1680], [950, 1725], [975, 1750]], [0.013, 0.0065, [920, 1715], [945, 1752], [975, 1770]], [0.012, -0.006, [1000, 1600], [1006, 1680], [1000, 1760]],
    [0.012, 0.006, [930, 1560], [950, 1600], [990, 1650]]]), ...drawn(R, FRONT, [[0.02, 0.007, [850, 900], [858, 1000], [872, 1100]], [0.016, -0.006, [885, 900], [886, 1000], [893, 1080]]])]);
  const l = relief(wide(L, 0.03), [...drawn(L, BUST, [
    [0.02, 0.009, [1035, 1405], [1065, 1500], [1100, 1600], [1120, 1700]], [0.02, -0.008, [1075, 1400], [1100, 1500], [1130, 1600], [1150, 1690]], [0.016, 0.008, [1112, 1400], [1140, 1500], [1165, 1600], [1190, 1700]],
    [0.014, 0.0075, [1115, 1660], [1150, 1720], [1195, 1745]], [0.013, -0.007, [1120, 1700], [1155, 1748], [1200, 1770]], [0.012, 0.006, [1140, 1610], [1170, 1650], [1205, 1670]]]),
  ...drawn(L, SIDE, [
    [0.018, 0.009, [905, 1960], [940, 2080], [1010, 2200], [1090, 2300]], [0.018, -0.009, [960, 1960], [1000, 2080], [1075, 2190], [1125, 2260]], [0.016, 0.008, [1010, 1960], [1055, 2060], [1110, 2150]],
    [0.017, 0.009, [900, 2080], [945, 2220], [1010, 2360], [1090, 2480]], [0.015, -0.008, [925, 2260], [985, 2390], [1060, 2490], [1130, 2560]], [0.016, 0.0085, [950, 2360], [1010, 2470], [1090, 2560], [1170, 2620]],
    [0.014, -0.007, [975, 2460], [1030, 2540], [1110, 2610]], [0.014, 0.0075, [990, 2540], [1040, 2590], [1120, 2640]]])]);
  // boots: the vamp comes out from under the trousers, a sole with a welt under it
  const boot = (heel, toe, w) => {
    const d = V.sub(toe, heel), n = V.norm([d[0], 0, d[2]]), s = [n[2], 0, -n[0]], L0 = Math.hypot(d[0], d[2]), P = (t, y, o = 0) => [heel[0] + n[0] * L0 * t + s[0] * o, y, heel[2] + n[2] * L0 * t + s[2] * o], A = M3.fromAxes(s, [0, 1, 0], n);
    const up = union(0.03, ellipsoid(P(0.18, 0.1), [w * 0.8, 0.045, L0 * 0.17], A), ellipsoid(P(0.42, 0.108), [w * 0.86, 0.05, L0 * 0.24], A), ellipsoid(P(0.7, 0.09), [w, 0.036, L0 * 0.22], A), ellipsoid(P(0.86, 0.086), [w * 0.82, 0.028, L0 * 0.14], A));
    return relief(wide(up, 0.02), [{ knots: [[...P(0.6, 0.12, 0.9 * w), 0.012, 0.012, 0.001], [...P(0.6, 0.128, 0), 0.012, 0.012, 0.004], [...P(0.6, 0.12, -0.9 * w), 0.012, 0.012, 0.001]] }]);
  };
  return union(0.005, r, l, boot([-0.104, 0, -0.1], [-0.113, 0, 0.135], 0.043), boot([0.1, 0, -0.195], [0.278, 0, 0.02], 0.045));
}

/** The waistcoat and the high waist of the trousers, and the neck. */
function trunkOf() {
  const f = trunk([[-0.055, 0.8, 0, 0.14, 0.095, 0.1], [-0.06, 0.93, 0.008, 0.152, 0.105, 0.11], [-0.07, 1.08, 0.015, 0.146, 0.11, 0.095], [-0.08, 1.2, 0.022, 0.138, 0.112, 0.09], [-0.078, 1.32, 0.02, 0.153, 0.128, 0.12], [-0.07, 1.43, 0.004, 0.165, 0.128, 0.13], [-0.066, 1.51, -0.012, 0.14, 0.1, 0.105], [-0.064, 1.565, -0.025, 0.085, 0.065, 0.07]]);
  const neck = limb([[-0.064, 1.5, -0.025, 0.07], [-0.068, 1.58, -0.012, 0.064], [-0.075, 1.67, 0.006, 0.062]]);
  let b = union(0.03, wide(f, 0.04), neck);
  // the edge of the waistcoat, and the flap of the trousers below it
  const hem = lineThrough([[-0.3, 1.2], [-0.2, 1.188], [-0.12, 1.192], [-0.04, 1.2], [0.1, 1.2]]), base = b;
  const vest = (x, y, z) => Math.max(base(x, y, z) - 0.0075, hem(x) - y, y - 1.5, -z); vest.b = [-0.27, 1.15, -0.01, 0.13, 1.52, 0.18]; vest.slack = 0.01;
  b = add(b, [[vest, 0.002]]);
  const thigh = drawn(b, BUST, [[0.02, 0.008, [893, 960], [880, 1060], [885, 1200], [900, 1330]], [0.018, -0.008, [905, 955], [902, 1060], [915, 1180], [925, 1300]], [0.013, 0.006, [915, 960], [918, 1040], [925, 1120]],
    [0.012, 0.005, [893, 850], [905, 838], [925, 842]], [0.012, -0.005, [893, 870], [908, 862], [928, 866]], [0.011, 0.005, [893, 893], [905, 884], [928, 888]], [0.012, -0.0045, [900, 800], [915, 815], [930, 850]], [0.01, 0.005, [892, 918], [908, 910], [926, 914]]]);
  // the front of the waistcoat overlaps along the buttons
  const flap = drawn(b, BUST, [[0.007, -0.005, [950, 760], [945, 800], [938, 860], [934, 930]]]);
  b = relief(b, [...thigh, ...flap]);
  return b;
}

/* ------------------------------------------------------------------------------------------------- the coat */

const Y = [1.485, 1.36, 1.25, 1.19, 1.06, 0.9, 0.75, 0.6];
/** The coat below the shoulders as one sheet: rows down it, each from the edge of the left front round the back to the edge of the right one. */
const ROWS = [
  [[-0.02, 0.128], [0.03, 0.138], [0.085, 0.126], [0.13, 0.085], [0.15, 0], [0.135, -0.085], [0.05, -0.13], [-0.065, -0.137], [-0.17, -0.13], [-0.25, -0.085], [-0.275, -0.01], [-0.265, 0.06], [-0.225, 0.11]],
  [[-0.04, 0.186], [0.02, 0.19], [0.08, 0.162], [0.125, 0.1], [0.14, 0], [0.125, -0.085], [0.045, -0.13], [-0.07, -0.139], [-0.18, -0.125], [-0.255, -0.08], [-0.29, -0.01], [-0.3, 0.065], [-0.285, 0.115]],
  [[-0.048, 0.202], [0.01, 0.203], [0.07, 0.168], [0.115, 0.1], [0.13, 0.005], [0.115, -0.075], [0.03, -0.107], [-0.075, -0.112], [-0.18, -0.102], [-0.255, -0.06], [-0.29, 0], [-0.302, 0.06], [-0.295, 0.1]],
  [[-0.045, 0.202], [0.01, 0.2], [0.07, 0.165], [0.12, 0.1], [0.135, 0.01], [0.12, -0.065], [0.03, -0.092], [-0.08, -0.096], [-0.19, -0.088], [-0.26, -0.055], [-0.3, -0.005], [-0.318, 0.045], [-0.318, 0.085]],
  [[-0.04, 0.207], [0.02, 0.202], [0.085, 0.165], [0.135, 0.1], [0.155, 0.01], [0.14, -0.08], [0.045, -0.12], [-0.08, -0.122], [-0.2, -0.115], [-0.29, -0.085], [-0.345, -0.04], [-0.37, 0], [-0.38, 0.033]],
  [[-0.036, 0.214], [0.03, 0.208], [0.1, 0.168], [0.15, 0.1], [0.176, 0.005], [0.16, -0.09], [0.055, -0.142], [-0.08, -0.145], [-0.21, -0.15], [-0.32, -0.13], [-0.385, -0.09], [-0.42, -0.045], [-0.437, -0.012]],
  [[-0.032, 0.22], [0.035, 0.213], [0.108, 0.172], [0.162, 0.1], [0.194, 0], [0.175, -0.1], [0.06, -0.168], [-0.08, -0.172], [-0.22, -0.178], [-0.35, -0.155], [-0.425, -0.115], [-0.475, -0.065], [-0.497, -0.033]],
  [[-0.029, 0.223, 0.593], [0.045, 0.215, 0.596], [0.12, 0.172, 0.606], [0.174, 0.1, 0.624], [0.21, 0, 0.634], [0.185, -0.105, 0.616], [0.065, -0.187, 0.6], [-0.08, -0.19, 0.586], [-0.22, -0.195, 0.6], [-0.36, -0.165, 0.63], [-0.45, -0.12, 0.655], [-0.505, -0.07, 0.675], [-0.532, -0.037, 0.691]],
];

function coat(body) {
  const rows = ROWS.map((r, j) => r.map(([x, z, y]) => (j ? [x, y ?? Y[j], z] : [-0.068 + (x + 0.068) * 0.86, Y[0], z * 0.84]))), b = (pts) => ({ in: BUST, pts }), U = (c, v) => ({ u: c / 12, v });
  const L = (kind, cam, h, w, ...pts) => ({ [kind]: pts, in: cam, h, w, ends: [0.05, 0] });
  const lines = [
    // his left front, three quarters: folds that start at the drawn-in waist and open towards the hem
    L('dart', BUST, [0.008, 0.018, 0.017], 0.03, [1062, 885], [1040, 1010], [1025, 1160], [1019, 1360]), L('ridge', BUST, [0.006, 0.011, 0.01], 0.032, [1040, 880], [1008, 1010], [985, 1180], [968, 1365]),
    L('dart', BUST, [0.003, 0.008, 0.008], 0.026, [1000, 900], [962, 1040], [943, 1200], [938, 1370]), L('ridge', BUST, [0.008, 0.015, 0.014], 0.023, [1086, 880], [1074, 1020], [1059, 1170], [1050, 1355]),
    L('dart', BUST, [0.008, 0.016, 0.015], 0.021, [1099, 900], [1091, 1080], [1087, 1230], [1083, 1355]), L('ridge', BUST, [0.006, 0.013, 0.013], 0.019, [1113, 925], [1110, 1110], [1109, 1355]), L('dart', BUST, [0.005, 0.013, 0.012], 0.019, [1133, 960], [1140, 1160], [1147, 1350]),
    L('ridge', BUST, 0.006, 0.02, [925, 905], [919, 1060], [915, 1220], [912, 1370]),
    { ridge: [[1030, 800], [1055, 840], [1085, 872]], in: BUST, h: 0.008, w: 0.02 }, { dart: [[1012, 850], [1045, 872], [1085, 890]], in: BUST, h: 0.008, w: 0.016 }, { ridge: [[1000, 880], [1035, 896], [1080, 905]], in: BUST, h: 0.006, w: 0.014 }, { dart: [[985, 905], [1020, 915], [1060, 918]], in: BUST, h: 0.005, w: 0.012 },
    { dart: [[1075, 700], [1092, 780], [1098, 850]], in: BUST, h: 0.007, w: 0.022 }, { ridge: [[1050, 740], [1066, 800], [1088, 850]], in: BUST, h: 0.006, w: 0.022 },
    // the left side and the left half of the back
    L('ridge', SIDE, 0.016, 0.022, [835, 1300], [848, 1500], [853, 1700], [850, 1890]), L('dart', SIDE, 0.018, 0.022, [905, 1420], [900, 1600], [905, 1890]),
    L('ridge', SIDE, 0.014, 0.022, [955, 1330], [962, 1560], [975, 1890]), L('dart', SIDE, 0.016, 0.02, [975, 1290], [1012, 1560], [1035, 1920]), L('ridge', SIDE, 0.015, 0.02, [1005, 1240], [1065, 1560], [1085, 1935]), L('dart', SIDE, 0.013, 0.018, [1040, 1200], [1110, 1500], [1135, 1950]),
    // the back: pleats from the two buttons at the waist, the vent between them
    { lap: [U(6.35, 0.42), U(6.12, 0.58), U(6.38, 0.78), U(6.1, 1)], h: 0.012, up: [1, 0], ends: [0.05, 0] }, { lap: [U(7.05, 0.44), U(7.12, 0.6), U(6.92, 0.8), U(7.02, 1)], h: 0.014, up: [-1, 0], ends: [0.05, 0] }, { lap: [U(7.7, 0.42), U(7.95, 0.58), U(7.7, 0.8), U(7.95, 1)], h: 0.012, up: [-1, 0], ends: [0.05, 0] },
    { ridge: [U(5.7, 0.45), U(5.35, 0.62), U(5.55, 0.82), U(5.3, 1)], h: 0.013, w: 0.022, ends: [0.05, 0] }, { ridge: [U(8.4, 0.44), U(8.65, 0.64), U(8.4, 0.84), U(8.6, 1)], h: 0.016, w: 0.026, ends: [0.05, 0] }, { dart: [U(8.8, 0.44), U(9, 0.7), U(9.1, 1)], h: 0.016, w: 0.028, ends: [0.05, 0] },
    { ridge: [U(9.2, 0.42), U(9.6, 0.7), U(9.8, 1)], h: 0.02, w: 0.034, ends: [0.05, 0] }, { dart: [U(9.8, 0.42), U(10.3, 0.7), U(10.5, 1)], h: 0.014, w: 0.03, ends: [0.05, 0] }, { ridge: [U(10.4, 0.45), U(11, 0.75), U(11.2, 1)], h: 0.01, w: 0.03, ends: [0.05, 0] },
    // the seam of the waist, and the pull from it to the shoulder blades
    { dart: [U(3.2, 0.43), U(5, 0.425), U(7, 0.42), U(9, 0.425), U(10.8, 0.43)], h: 0.005, w: 0.009, ends: [0.02, 0.02] },
    { ridge: [U(5.2, 0.12), U(6, 0.26), U(6.6, 0.4)], h: 0.008, w: 0.022 }, { ridge: [U(9, 0.12), U(8.3, 0.26), U(7.5, 0.4)], h: 0.008, w: 0.022 }, { dart: [U(5, 0.22), U(5.8, 0.33), U(6.3, 0.41)], h: 0.007, w: 0.016 }, { dart: [U(9.3, 0.22), U(8.6, 0.33), U(7.9, 0.41)], h: 0.007, w: 0.016 },
    { ridge: [U(4.2, 0.2), U(4.7, 0.31), U(5.3, 0.4)], h: 0.006, w: 0.016 }, { ridge: [U(9.9, 0.18), U(9.5, 0.3), U(9, 0.4)], h: 0.006, w: 0.016 },
    // the right front bends outward along its edge
    { ridge: [U(11.35, 0.02), U(11.4, 0.3), U(11.5, 0.6), U(11.6, 0.95)], h: 0.006, w: 0.018 },
  ];
  return mantle(net(rows, { cell: 0.011 }), { photo: BUST, lines, step: 0.0032, spread: 0.06, half: 0.0055, rounds: 3 }).field;
}

const SH = { L: [0.135, 1.495, -0.012], R: [-0.255, 1.475, -0.01] };
/** The shoulders of the coat, cut open in front over the waistcoat. */
function yoke() {
  const t = trunk([[-0.07, 1.36, -0.012, 0.18, 0.13, 0.122], [-0.07, 1.43, -0.01, 0.192, 0.136, 0.13], [-0.066, 1.51, -0.018, 0.165, 0.115, 0.115], [-0.064, 1.565, -0.028, 0.098, 0.075, 0.08]]);
  const top = union(0.045, wide(t, 0.05), limb([[-0.064, 1.555, -0.03, 0.062], [0.04, 1.525, -0.022, 0.055], [...SH.L, 0.052]]), limb([[-0.064, 1.555, -0.03, 0.062], [-0.17, 1.52, -0.022, 0.056], [...SH.R, 0.055]]));
  const mark = (pts) => { const q = pts.map((p) => BUST.onto(top, ...p)).filter(Boolean); return lineThrough(q.map((p) => [p[1], p[0]])); };
  const xl = mark([[1002, 640], [985, 690], [976, 740], [962, 800]]), xr = mark([[925, 690], [908, 740], [897, 790], [890, 830]]);
  const cut = (x, y, z) => Math.max(top(x, y, z), Math.min(xl(y) - x, x - xr(y), z - 0.02) < 0 ? Math.max(top(x, y, z), -9) : Math.min(xl(y) - x, x - xr(y), z - 0.02));
  cut.b = top.b; cut.slack = top.slack;
  return { field: cut, top, xl, xr };
}

/** The left arm hanging beside him, the right one flung out: sleeves with full heads, creased at the elbow, wide at the cuff. */
function sleeves() {
  const L0 = trunk([[0.128, 1.556, -0.012, 0.035, 0.045, 0.045], [0.135, 1.535, -0.012, 0.056, 0.066, 0.066], [0.147, 1.48, -0.01, 0.065, 0.082, 0.084], [0.166, 1.4, -0.008, 0.059, 0.079, 0.083], [0.175, 1.32, -0.005, 0.054, 0.07, 0.072], [0.183, 1.25, 0, 0.053, 0.058, 0.057], [0.2, 1.15, 0.018, 0.045, 0.056, 0.055], [0.212, 1.05, 0.042, 0.042, 0.055, 0.052], [0.218, 1.0, 0.051, 0.043, 0.055, 0.053]]);
  const L = relief(wide(L0, 0.03), [...drawn(L0, BUST, [
    [0.012, 0.0075, [1150, 838], [1180, 826], [1216, 843]], [0.011, -0.0085, [1150, 868], [1186, 874], [1226, 862]], [0.011, 0.0075, [1150, 886], [1186, 880], [1224, 889]], [0.01, -0.007, [1152, 905], [1190, 899], [1226, 911]], [0.012, 0.007, [1153, 926], [1181, 931], [1208, 918]],
    [0.01, -0.006, [1150, 946], [1176, 951], [1206, 940]], [0.012, 0.006, [1152, 975], [1185, 968], [1216, 985]], [0.01, -0.0055, [1150, 1000], [1186, 996], [1212, 1008]], [0.011, 0.005, [1152, 1022], [1185, 1018], [1212, 1030]],
    [0.009, -0.006, [1118, 655], [1108, 705], [1113, 780], [1126, 860]], [0.013, 0.008, [1140, 645], [1130, 690], [1135, 745]], [0.009, -0.007, [1158, 650], [1172, 690], [1160, 735]], [0.013, 0.008, [1178, 648], [1188, 700], [1175, 760]], [0.01, -0.005, [1200, 650], [1206, 700], [1200, 750]], [0.016, 0.005, [1150, 760], [1180, 790], [1215, 800]]]),
  ...drawn(L0, SIDE, [
    [0.012, -0.0085, [868, 1032], [912, 1046], [958, 1020]], [0.014, 0.0085, [866, 1002], [920, 1016], [975, 986]], [0.013, 0.008, [872, 1072], [925, 1078], [980, 1044]], [0.012, -0.007, [858, 1146], [915, 1134], [972, 1092]], [0.014, 0.0075, [850, 1186], [910, 1170], [965, 1128]],
    [0.012, -0.0065, [842, 1240], [900, 1218], [955, 1172]], [0.013, 0.007, [838, 1284], [895, 1262], [950, 1214]], [0.011, -0.006, [832, 1330], [880, 1306], [935, 1268]], [0.011, -0.006, [835, 1374], [872, 1360], [930, 1378]], [0.011, 0.006, [836, 1352], [880, 1340], [940, 1348]],
    [0.012, -0.0075, [840, 800], [900, 762], [970, 770], [1035, 830]], [0.015, 0.008, [842, 770], [900, 732], [975, 742], [1045, 795]], [0.012, 0.0055, [905, 640], [918, 690], [915, 730]], [0.012, 0.0055, [960, 640], [980, 690], [985, 740]], [0.012, -0.005, [930, 650], [948, 700], [948, 740]], [0.014, 0.006, [1000, 840], [985, 900], [990, 960]]])]);
  const R0 = union(0.03, limb([[-0.21, 1.47, -0.012, 0.075], [-0.272, 1.462, -0.014, 0.0895], [-0.34, 1.438, -0.019, 0.08], [-0.41, 1.424, -0.026, 0.069], [-0.475, 1.421, -0.034, 0.0625], [-0.56, 1.446, -0.054, 0.06], [-0.65, 1.472, -0.077, 0.0575], [-0.72, 1.483, -0.093, 0.057]]), ellipsoid([-0.262, 1.508, -0.012], [0.062, 0.052, 0.07]));
  const R = relief(wide(R0, 0.03), [...drawn(R0, BUST, [
    [0.014, 0.009, [842, 765], [812, 795], [792, 832]], [0.012, -0.009, [832, 762], [800, 792], [780, 830]], [0.014, 0.009, [818, 772], [785, 792], [765, 830]], [0.011, -0.007, [800, 784], [765, 800], [748, 836]], [0.012, 0.0065, [785, 787], [745, 805], [730, 845]],
    [0.012, 0.007, [842, 830], [810, 845], [775, 862]], [0.011, -0.007, [842, 846], [805, 860], [770, 872]], [0.012, 0.005, [715, 793], [690, 820], [688, 855]], [0.011, -0.005, [695, 792], [670, 822], [668, 858]]]),
  ...drawn(R0, FRONT, [[0.015, 0.009, [785, 385], [750, 410], [715, 440]], [0.012, -0.009, [785, 402], [748, 428], [712, 455]], [0.014, 0.008, [785, 425], [745, 448], [705, 462]], [0.012, -0.007, [760, 385], [725, 405], [690, 430]], [0.014, 0.007, [735, 380], [700, 402], [675, 432]],
    [0.012, 0.006, [600, 392], [585, 415], [592, 440]], [0.011, -0.005, [575, 385], [562, 408], [568, 436]]])]);
  // the cuffs flare into a thin edge, hollow round the wrist, dropping at the back
  const flare = (p, d, r, long, squash, n) => { const y = V.norm(d), z = V.norm(V.sub(n, V.mul(y, V.dot(n, y)))), A = M3.fromAxes(V.cross(y, z), y, z); return [trunkAlong(p, A, [[-0.05, r * 0.86], [-0.02, r * 0.95], [0, r * 1.02], [long, r * 1.24]], squash), trunkAlong(p, A, [[-0.006, r * 0.6], [long * 0.4, r * 0.84], [long + 0.02, r * 1.14]], squash)]; };
  const cl = flare([0.219, 0.972, 0.055], [0.05, -1, -0.12], 0.0555, 0.03, 0.82, [0, 0, 1]), cr = flare([-0.742, 1.484, -0.099], [-0.95, -0.2, -0.2], 0.0585, 0.032, 0.98, [0, 1, 0]);
  return { L: carve(add(L, [[cl[0], 0.012]]), [[cl[1], 0.002]]), R: carve(add(R, [[cr[0], 0.012]]), [[cr[1], 0.002]]) };
}
/** A short tube of oval sections [along, radius] round `p`, along the y of `A`; the x axis is squeezed. */
function trunkAlong(p, A, rows, squash) {
  const Q = (v) => M3.apply(M3.transpose(A), V.sub(v, p)), line = lineThrough(rows), a = rows[0][0], b = rows[rows.length - 1][0], m = Math.max(...rows.map((r) => r[1])) + 0.02;
  const f = (x, y, z) => { const q = Q([x, y, z]), r = Math.hypot(q[0] / squash, q[2]); return Math.max((r - line(q[1])) * squash * 0.92, a - q[1], q[1] - b); };
  const c = V.add(p, M3.apply(A, [0, (a + b) / 2, 0])), e = m + (b - a) / 2; f.b = [...c.map((v) => v - e), ...c.map((v) => v + e)]; f.slack = 0; return f;
}

/* ------------------------------------------------------------------------------------------------ the hands */

function hands() {
  // the right one: open, palm up and to the front, the thumb in the air
  const f = V.norm([-0.93, 0.13, 0.2]), p0 = [0.12, 0.86, 0.5], p = V.norm(V.sub(p0, V.mul(f, V.dot(p0, f)))), t = V.cross(f, p);
  const R = hand([-0.79, 1.503, -0.094], M3.fromAxes(t, f, V.mul(p, -1)), { curl: [[-2, 16, 14], [6, 22, 18], [14, 28, 22], [20, 34, 24]], spread: [7, 1, -4, -10], thumb: [[0.78, 0.6, 0.05], [0.5, 0.86, 0.06], [0.38, 0.92, 0.14]] }, 0.98, 1.08);
  // the left one: hanging, the fingers bent at their middle joints, the thumb by itself in front
  const g = V.norm([0.12, -0.985, 0.1]), b0 = [1, 0.1, 0.12], b = V.norm(V.sub(b0, V.mul(g, V.dot(b0, g)))), u = V.cross(g, b);
  const L = hand([0.226, 1.0, 0.055], M3.fromAxes(u, g, b), { curl: [[6, 42, 26], [14, 50, 30], [22, 56, 32], [30, 58, 34]], spread: [5, 1, -3, -7], thumb: [[0.72, 0.66, -0.2], [0.3, 0.94, -0.14], [0.08, 0.99, -0.05]] }, 1.04, 1.12);
  return { R: union(0.012, R, limb([[-0.7, 1.485, -0.088, 0.03], [-0.79, 1.503, -0.094, 0.0285]])), L: union(0.012, L, limb([[0.212, 1.08, 0.043, 0.03], [0.226, 1.0, 0.055, 0.0275]])) };
}

/* -------------------------------------------------------------------------------------- collar and neckcloth */

function collars(coatField, yk) {
  const on = (field, x, y, up) => BUST.onto(field, x, y, up) || BUST.atZ(x, y, 0.14), body = union(0.01, coatField, yk.top), P = (x, y, z) => BUST.atZ(x, y, z);
  // the broad lapel of the left front: from the roll line at the opening to its free edge, which stands off the coat towards the point
  const lap = [
    [[1001, 653, 0.013], [1022, 668, 0.017], [1042, 681, 0.018], [1059, 690, 0.014]], [[990, 690, 0.013], [1008, 700, 0.019], [1026, 711, 0.021], [1041, 719, 0.017]],
    [[978, 728, 0.013], [992, 736, 0.021], [1007, 745, 0.025], [1021, 748, 0.022]], [[966, 764, 0.013], [977, 767, 0.022], [988, 771, 0.028], [999, 768, 0.028]],
    [[951, 798, 0.013], [956, 800, 0.022], [962, 803, 0.029], [969, 800, 0.031]], [[936, 832, 0.012], [939, 834, 0.019], [942, 837, 0.025], [946, 836, 0.028]], [[926, 855, 0.01], [927, 857, 0.014], [929, 859, 0.018], [931, 860, 0.02]]].map((r) => r.map((q) => on(body, ...q)));
  const lapel = scrap(lap, 0.0055, [{ ridge: [{ u: 0.12, v: 0.02 }, { u: 0.12, v: 0.5 }, { u: 0.2, v: 0.95 }], h: 0.005, w: 0.012 }]);
  const flat = (rows) => rows.map((r) => r.map((q) => P(...q)));
  const lapelR = scrap(flat([[[914, 712, 0.142], [894, 724, 0.142], [872, 742, 0.118]], [[905, 758, 0.142], [881, 774, 0.138], [858, 792, 0.11]], [[896, 820, 0.136], [871, 830, 0.13], [849, 842, 0.1]], [[885, 882, 0.124], [866, 886, 0.118], [847, 893, 0.092]], [[868, 914, 0.112], [860, 916, 0.108], [846, 917, 0.09]]]), 0.0055, [{ dart: [{ u: 0.5, v: 0.05 }, { u: 0.45, v: 0.5 }, { u: 0.5, v: 0.95 }], h: 0.004, w: 0.016 }]);
  // the collar: stands high round the nape, falls in one flat slope on to the shoulders and ends in front at the notch
  const C = [-0.066, -0.016], ring = (deg, r, y, dz = 0) => { const a = deg * Math.PI / 180; return [C[0] + Math.sin(a) * r, y, C[1] + Math.cos(a) * r * 0.98 + dz]; };
  const cols = [[P(1000, 650, 0.112), P(1006, 640, 0.124), P(1029, 661, 0.146), P(1059, 686, 0.138)], [ring(50, 0.088, 1.56), P(1036, 611, 0.09), P(1062, 640, 0.106), P(1080, 663, 0.1)], [ring(76, 0.078, 1.585), P(1070, 594, 0.026), P(1094, 618, 0.04), P(1111, 637, 0.044)]];
  for (const [deg, ri, yi, rt, yt, ro, yo] of [[104, 0.075, 1.6, 0.089, 1.638, 0.136, 1.572], [140, 0.075, 1.6, 0.089, 1.643, 0.122, 1.57], [180, 0.076, 1.595, 0.09, 1.638, 0.116, 1.565], [220, 0.075, 1.6, 0.089, 1.638, 0.122, 1.57], [256, 0.075, 1.598, 0.089, 1.632, 0.134, 1.57], [284, 0.078, 1.58, 0.092, 1.608, 0.145, 1.55], [312, 0.088, 1.55, 0.102, 1.57, 0.155, 1.525]]) cols.push([ring(deg, ri, yi), ring(deg, rt, yt), ring(deg, (rt + ro) / 2 + 0.003, (yt + yo) / 2 + 0.003), ring(deg, ro, yo)]);
  const collar = scrap([0, 1, 2, 3].map((k) => cols.map((c) => c[k])), 0.0055);
  // the shirt: two soft points high against the jaw, bent outward
  const pt = (rows) => scrap(rows, 0.0032);
  const shirt = [
    pt([[ring(300, 0.072, 1.555), ring(325, 0.072, 1.55), ring(345, 0.074, 1.545)], [ring(296, 0.078, 1.6), ring(318, 0.082, 1.6), ring(338, 0.082, 1.586)], [P(978, 618, 0.045), P(955, 622, 0.075), P(962, 634, 0.088)], [P(966, 612, 0.05), P(940, 630, 0.076), P(927, 641, 0.082)]]),
    pt([[ring(28, 0.074, 1.55), ring(50, 0.072, 1.555), ring(80, 0.07, 1.565)], [ring(22, 0.083, 1.585), ring(46, 0.082, 1.6), ring(80, 0.077, 1.612)], [P(1012, 622, 0.098), P(1032, 600, 0.082), P(1058, 596, 0.045)], [P(1022, 612, 0.104), P(1044, 592, 0.086), P(1061, 573, 0.052)]])];
  // the neckcloth: a band round the collar, a knot, and four ends blown to his right
  const band = limb([[...ring(-75, 0.076, 1.548), 0.02], [...ring(-40, 0.082, 1.54), 0.021], [...ring(-8, 0.09, 1.532), 0.022], [...ring(25, 0.086, 1.54), 0.02], [...ring(60, 0.076, 1.55), 0.018]]);
  const K = P(985, 668, 0.132), knot = ellipsoid(K, [0.021, 0.018, 0.017], M3.rotZ(20));
  const end = (line, half = 0.0052) => {        // [x, y, z, half width px] along its middle
    const rows = line.map(([x, y, z, w, tilt = 0]) => [P(x - tilt, y - w, z - 0.004), P(x - tilt * 0.4, y - w * 0.35, z + 0.009), P(x + tilt * 0.4, y + w * 0.35, z + 0.006), P(x + tilt, y + w, z - 0.006)]);
    return scrap(rows.map((r) => r.slice().reverse()), half, [{ ridge: [{ u: 0.35, v: 0.05 }, { u: 0.4, v: 0.5 }, { u: 0.3, v: 0.95 }], h: 0.004, w: 0.008 }]);
  };
  const ends = [
    end([[984, 668, 0.13, 5], [955, 668, 0.137, 8, 2], [925, 668, 0.132, 9, -3], [895, 677, 0.117, 7, 2], [873, 682, 0.105, 6]]),
    end([[984, 662, 0.128, 4], [958, 653, 0.132, 6, 3], [932, 655, 0.128, 7, -3], [908, 662, 0.118, 5]]),
    end([[984, 676, 0.138, 5], [962, 684, 0.15, 8, -2], [936, 692, 0.15, 9, 3], [914, 703, 0.14, 7], [893, 716, 0.126, 5]]),
    end([[994, 670, 0.138, 4], [978, 688, 0.15, 7, 2], [955, 703, 0.153, 8, -2], [936, 716, 0.144, 5]])];
  // the small collar of the waistcoat, two flaps that meet over the first button
  const vest = union(0.002, scrap([[[968, 718], [948, 724], [936, 734]], [[962, 738], [949, 742], [941, 747]], [[950, 758], [946, 759], [943, 760]]].map((r) => r.map(([x, y]) => on(yk.body, x, y, 0.011))), 0.004), scrap([[[935, 730], [920, 728], [908, 730]], [[938, 746], [926, 747], [914, 748]], [[942, 760], [939, 760], [935, 760]]].map((r) => r.map(([x, y]) => on(yk.body, x, y, 0.01))), 0.004));
  return union(0.003, lapel, lapelR, collar, ...shirt, band, knot, ...ends, vest);
}

function buttons(coatField, body) {
  const b = (field, cam, x, y, r) => { const p = cam.onto(field, x, y), e = 0.004; if (!p) return null; const n = V.norm([field(p[0] + e, p[1], p[2]) - field(p[0] - e, p[1], p[2]), field(p[0], p[1] + e, p[2]) - field(p[0], p[1] - e, p[2]), field(p[0], p[1], p[2] + e) - field(p[0], p[1], p[2] - e)]), y1 = V.norm(V.cross(n, [1, 0.1, 0])); return ellipsoid(V.mad(p, n, 0.0008), [r, r, 0.0055], M3.fromAxes(V.cross(y1, n), y1, n)); };
  const all = [[coatField, BUST, 1007, 797, 0.0098], [coatField, BUST, 1000, 846, 0.0098], [coatField, BUST, 991, 896, 0.0098], [coatField, BUST, 952, 893, 0.009], [body, BUST, 941, 779, 0.0075], [body, BUST, 938, 806, 0.0075], [body, BUST, 934, 834, 0.0075], [body, BUST, 929, 905, 0.0075], [body, BUST, 927, 934, 0.008]].map((q) => b(...q)).filter(Boolean);
  // on the outside of the right front, seen on its edge, and the two at the waist of the back
  for (const p of [[-0.305, 1.31, 0.075], [-0.316, 1.24, 0.062], [-0.01, 1.2, -0.102], [-0.15, 1.2, -0.1]]) all.push(ellipsoid(p, p[2] < 0 ? [0.012, 0.012, 0.0085] : [0.009, 0.012, 0.012]));
  return all;
}

/* ------------------------------------------------------------------------------------------------- the head */

export const HEAD = { at: [-0.0865, 1.7456, 0.002], R: M3.mul(M3.mul(M3.rotY(29.8), M3.rotX(-15.9)), M3.rotZ(0.5)), s: 1.045 };
/** A pixel of a photograph in the frame of the head, in the plane where coordinate `k` is `v`. */
const inHead = (cam, x, y, k, v) => { const { o, d } = cam.ray(x, y), Q = (q) => V.mul(M3.apply(M3.transpose(HEAD.R), q), 1 / HEAD.s), a = Q(V.sub(o, HEAD.at)), b = Q(d); return V.mad(a, b, (v - a[k]) / b[k]); };

function headLocal() {
  // high open forehead, long straight nose with a low tip, heavy lids, wide full lips, an oval that narrows to a round firm chin
  const face = visage({
    width: 0.94, jaw: 0.875, taper: 0.82, cheek: 0.0038, bone: 0.0026, chin: 0.008, under: 0.001, male: 0.7, age: 0.1, high: { crown: 0.128, brow: 0.0268, eye: 0.0066, nose: -0.0462, mouth: -0.0735, chin: -0.1168 },
    eye: { gap: 0.0332, w: 0.0168, open: 0.0136, tilt: 0.0006, lid: 0.0038, fold: 0.0036, deep: 1.3, pupil: 0.004 }, brow: { edge: 0.95, arch: 0.006, deep: 0.015, out: 0.0056 },
    nose: { root: 0.0135, tip: 0.0292, hump: 0.0012, bridge: 0.0058, ball: 0.0086, wings: 0.0168, up: -0.009 }, mouth: { w: 0.0238, upper: 0.0102, lower: 0.012, full: 0.0086, bow: 0.0016, smile: 0.0014, part: 0.0025 } });
  const brow = wide(ellipsoid([0, 0.066, 0.038], [0.058, 0.047, 0.056]), 0.03);
  // the mass of the hair ends at the temples: in front of them stands nothing but the forehead
  const ball = wide(ellipsoid([0, 0.036, -0.028], [0.091, 0.114, 0.09]), 0.03), mop = (x, y, z) => { const e = z - 0.04 - 0.5 * Math.max(0, y - 0.085) - 0.62 * Math.min(0, y + 0.008); const d = ball(x, y, z); return e > d - 0.012 ? Math.max(d, e) + 0.25 * Math.max(0, 0.012 - Math.abs(d - e)) ** 2 / 0.012 : d; };
  mop.b = ball.b; mop.slack = 0.004;
  const under = displace(mop, (x, y, z) => 0.0035 * noise3(x / 0.013, y / 0.017, z / 0.013) + 0.002 * noise3(x / 0.005 + 9, y / 0.012, z / 0.005), 0.0055, 0.01);
  const skull = add(face, [[brow, 0.02]]), scalp = union(0.012, skull, under), parts = [];
  // the mop: thick curls each with its own size, turn and lift, set where the photographs show them and scattered evenly over the rest
  const c = [0, 0.036, -0.03], out = (p) => V.norm([(p[0] - c[0]) / 0.01, (p[1] - c[1]) / 0.0116, (p[2] - c[2]) / 0.01]);
  const on = (az, el, lift) => { const a = az * Math.PI / 180, e = el * Math.PI / 180, d = [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)], t = castRay(scalp, V.mad(c, d, 0.3), V.mul(d, -1), 0.3); return V.mad(c, d, 0.3 - (t < 0 ? 0.19 : t) + lift); };
  const curlAt = (p, r, i, face0 = null) => {
    const n0 = face0 || out(p), h = (k) => hash(i, k, 1799), n = V.norm(V.add(n0, [0.9 * (h(1) - 0.5), 0.9 * (h(2) - 0.42), 0.6 * (h(3) - 0.5)])), open = h(9) < 0.45;
    // every third is a closed snail; the rest are commas: a lock of three strands that springs from the scalp, bends over and hooks in at its end
    if (h(9) < (i < 12 ? 0.6 : 0.36)) { parts.push([snail(p, n, r, { thick: 0.36 + 0.07 * h(4), turns: 0.95 + 0.35 * h(5), hand: h(6) < 0.5 ? 1 : -1, at: 360 * h(7), rise: 0.3 + 0.3 * h(8) }), 0.0024]); return; }
    const a = V.norm(V.cross(Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], n)), b = V.cross(n, a), hand = h(6) < 0.5 ? 1 : -1, a0 = 6.283 * h(7), R = r * (0.62 + 0.2 * h(4)), turn = 3.6 + 1.5 * h(5), path = [];
    for (let q = 0; q <= 5; q++) {
      const u = q / 5, w = a0 + hand * turn * u, e = R * (1.12 - 0.62 * u * u);
      path.push([...V.add(V.add(p, V.add(V.mul(a, e * Math.cos(w)), V.mul(b, e * Math.sin(w)))), V.mul(n, r * (-0.42 + 1.15 * Math.sin(Math.PI * (0.1 + 0.75 * u)) * (0.6 + 0.5 * h(8))))), r * (0.47 - 0.2 * u * u)]);
    }
    parts.push([waveLock(path, () => n, { strands: 3, wind: 1.5, phase: 6 * h(10), steps: 4, k: 0.0014, flat: 1, thin: 0.74 }), 0.0024]);
  };
  // the crest that hangs over the forehead, [x, y, z, radius] in millimetres
  [[-60, 88, 50, 17], [-45, 102, 70, 18.5], [-24, 107, 88, 18], [-1, 108, 96, 19.5], [22, 107, 90, 18], [43, 99, 72, 19], [59, 86, 50, 17], [-35, 126, 58, 20], [-10, 130, 70, 21], [16, 129, 64, 20], [40, 120, 50, 19]].forEach(([x, y, z, r], i) => curlAt([x / 1000, y / 1000, z / 1000], r / 1000, i + 1, V.norm([x / 60, 0.5, z / 70])));
  // rows round the head from one temple to the other, no two curls alike: [elevation, where the row begins, lift mm]
  let i = 40;
  for (const [el, off, lift] of [[78, 30, 6], [63, 34, 5], [49, 43, 5], [35, 51, 5], [21, 51, 6], [7, 54, 9], [-7, 57, 10], [-21, 58, 9], [-35, 64, 7], [-48, 78, 3]]) {
    const n = Math.round((360 - 2 * off) / 360 * 2 * Math.PI * 0.104 * Math.cos(el * Math.PI / 180) / 0.0245);
    for (let k = 0; k <= n; k++, i++) {
      const h = (q) => hash(i, q, 5), az = off + k / n * (360 - 2 * off) + (i % 2 ? 4 : -4) + 9 * (h(3) - 0.5), e = el + 9 * (h(4) - 0.5), side = Math.abs(Math.sin(az * Math.PI / 180)) ** 4;
      curlAt(on(az, e, (lift - 6 + 5 * h(6) + 7 * h(5) + 5 * side) / 1000), 0.0128 + 0.0115 * h(5) ** 1.5, i);
    }
  }
  // the side-whiskers: a thick pile along the jaw, all small tight curls
  for (const s of [1, -1]) {
    const line = [[0.072, 0.022, 0.032], [0.07, -0.01, 0.042], [0.0635, -0.036, 0.053], [0.053, -0.058, 0.061], [0.041, -0.077, 0.063]], pad = limb(line.map(([x, y, z], q) => [s * (x - 0.004), y, z, 0.0145 + 0.001 * q]));
    parts.push([pad, 0.014]);
    for (let k = 0; k < 52; k++) {
      const h = (q) => hash(k, q, s > 0 ? 37 : 53), t = (k + 0.5) / 52 * 4, q = Math.min(3, Math.floor(t)), m = V.lerp(line[q], line[q + 1], t - q), side = (k % 3 - 1) * (0.0105 + 0.0014 * t) + 0.005 * (h(1) - 0.5), y = m[1] + 0.006 * (h(2) - 0.5), z = m[2] + side - 0.004;
      const dir = V.norm([-s, 0.05, -0.55]), from = V.add([s * m[0], y, z], V.mul(dir, -0.05)), hit = castRay(union(0.006, skull, pad), from, dir, 0.12), p = hit < 0 ? [s * m[0], y, z] : V.mad(from, dir, hit - 0.0015), r = 0.0078 + 0.0046 * h(3);
      parts.push([snail(p, V.norm([s, 0.5 * (h(4) - 0.6), 0.55 + 0.5 * (h(5) - 0.5)]), r, { thick: 0.44, turns: 0.8 + 0.6 * h(6), hand: h(7) < 0.5 ? 1 : -1, at: 360 * h(8), rise: 0.6 }), 0.0014]);
    }
  }
  return add(scalp, parts);
}
const headOn = () => move(scale(headLocal(), HEAD.s), HEAD.R, HEAD.at);

function ground() {
  const b = box([0, PLATE / 2, 0.002], [0.287 - 0.004, PLATE / 2 - 0.004, 0.261 - 0.004], 0.004);
  return handmade(b, 0.0012);
}

export function build(params = {}) {
  const want = (n) => !params.parts || params.parts.includes(n), parts = [], body = trunkOf();
  if (want('ground')) parts.push([ground(), 0.002]);
  if (want('legs')) parts.push([dabbed(legs(), 0.0015), 0.012]);
  if (want('body')) parts.push([dabbed(body, 0.0012), 0.006]);
  if (want('coat')) {
    const yk = yoke(), c = coat(body), sl = sleeves(), solid = union(0.006, c, yk.field);
    parts.push([dabbed(union(0.012, solid, sl.L, sl.R)), 0.002]);
    parts.push([dabbed(collars(c, { ...yk, body }), 0.0012, 0.03), 0.003]);
    for (const q of buttons(c, body)) parts.push([q, 0.0015]);
  }
  if (want('hands')) { const h = hands(); parts.push([h.R, 0.002], [h.L, 0.002]); }
  if (want('head')) parts.push([headOn(), 0.006]);
  const [first, ...rest] = parts;
  return add(first[0], rest);
}

export const BOUNDS = [-1.0, -0.004, -0.29, 0.36, 1.945, 0.29];
export const CLOSED = true;
export const FINE = 1.6;
const near = (x, y, z, r) => V.add(HEAD.at, M3.apply(HEAD.R, V.mul([x, y, z], HEAD.s))).flatMap((v) => [v - r, v + r]);
const boxed = ([x0, x1, y0, y1, z0, z1]) => [x0, y0, z0, x1, y1, z1];
export const CLOSE = [{ box: boxed(near(0.0335, 0.0066, 0.085, 0.023)), rounds: 1 }, { box: boxed(near(-0.0335, 0.0066, 0.085, 0.023)), rounds: 1 }, { box: boxed(near(0, -0.066, 0.1, 0.03)), rounds: 1 }];

/** The cameras of the photographs, for pictures side by side. */
export const CAMS = { bust: BUST, side: SIDE, front: FRONT };
export const VIEWS = {
  bust: BUST.view(), side: SIDE.view(), front: FRONT.view(),
  back: { yaw: 180, target: [-0.3, 0.97, 0], span: 2.05, dist: 7, aspect: 0.72 }, right: { yaw: -90, target: [0, 0.97, 0], span: 2.05, dist: 7, aspect: 0.5 },
  backR: { yaw: 225, target: [-0.3, 0.97, 0], span: 2.05, dist: 7, aspect: 0.6 }, backL: { yaw: 135, target: [-0.1, 0.97, 0], span: 2.05, dist: 7, aspect: 0.6 }, frontR: { yaw: -40, target: [-0.2, 0.97, 0], span: 2.05, dist: 7, aspect: 0.7 },
  face: { yaw: 38.97, pitch: -21, roll: 2.4, target: [-0.075, 1.735, 0.03], span: 0.34, dist: 6, aspect: 1.05 }, face0: { yaw: 30, pitch: -2, target: [-0.075, 1.745, 0.03], span: 0.34, dist: 6, aspect: 0.95 }, profile: { yaw: 85, pitch: -12, target: [-0.07, 1.75, 0.0], span: 0.34, dist: 6, aspect: 0.95 }, face2: { yaw: -10, pitch: -14, target: [-0.08, 1.74, 0.02], span: 0.34, dist: 6, aspect: 0.95 },
  backhead: { yaw: 200, pitch: 5, target: [-0.09, 1.76, 0], span: 0.42, dist: 6, aspect: 1 },
  chest: { yaw: 38.97, pitch: -16, roll: 2.4, target: [-0.03, 1.42, 0.08], span: 0.55, dist: 6, aspect: 1.15 },
  handR: { yaw: 10, pitch: -12, target: [-0.86, 1.53, -0.07], span: 0.3, dist: 6, aspect: 1.3 }, handR2: { yaw: 38.97, pitch: -14, target: [-0.86, 1.53, -0.07], span: 0.3, dist: 6, aspect: 1.1 }, handL: { yaw: 38.97, pitch: -12, target: [0.24, 0.94, 0.06], span: 0.26, dist: 6, aspect: 0.9 }, handLs: { yaw: 85, pitch: -9, target: [0.24, 0.93, 0.06], span: 0.26, dist: 6, aspect: 1 },
};
