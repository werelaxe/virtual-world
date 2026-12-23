/**
 * South-west corner: "The youth taking the horse by the bridle" (1841). The horse rears, its neck upright and its open
 * mouth thrust forward against the pull; the youth strides wide on its right and hauls on the bridle.
 */
import { V, M3, union, add, carve, sphere, box, torus, hash } from '../lib/sdf.js';
import { camera } from '../lib/camera.js';
import { horse, hooves, skin, throatFolds, cord, lock, fan, snap, HEFT } from '../lib/horse.js';
import { sheet, folds, strapOn } from '../lib/drape.js';
import { mass } from '../lib/hair.js';
import { man } from '../lib/man.js';

/** The youth's face and hair (lib/man.js `youthFace`, lib/hair.js `locks`). */
export const HEAD = { visage: { width: 1.01, cheek: 0.0028, mouth: { part: 0.0036 }, eye: { open: 0.0118 } }, hair: { locks: { seed: 11, n: 175, len: 0.056, width: 0.0088, combs: 3, wave: 0.8, waves: 1.6, turn: 2.3, line: 0.045, nape: -0.5, lift: 0.016, wind: [0, 0.05, -0.25] } } };
/** His head is cast finer than the rest (lib/lens.js). */
export const LENS = { c: [-0.82, 2.2, -0.1], r: 0.21, m: 2.3 };

/** The camera of the photograph the joints are read from (960 x 640). */
export const CAM = camera({ eye: [7.007, -0.65, 3.164], yaw: 65.13, pitch: -17.1, focal: 1298, cx: 480, cy: 320 });
const S = 1.28;
/** Points as read on the study picture (2.4 x, moved 180 px). */
const p = (x, y, d = 0) => CAM.at(x / 2.4 + 180, y / 2.4, d);

export function pose() {
  const ground = (x, y, d) => { const q = p(x, y, d); return q; };
  const foot = (hx, hy, d, cx, cy) => ({ F: ground(hx, hy, d), P: (() => { const q = ground(cx, cy, d); return [q[0], 0.082 * S, q[2]]; })() });
  return {
    s: S, heft: HEFT, muscle: 1.05, ribs: 0,
    trunk: [
      { top: p(470, 470), bot: p(395, 690), w: 0.14 },
      { top: p(730, 498), bot: p(480, 765), w: 0.18 },
      { top: p(812, 588), bot: p(620, 835), w: 0.245 },
      { top: p(945, 672), bot: p(780, 925), w: 0.285, mid: 0.5 },
      { top: p(1042, 712), bot: p(915, 945), w: 0.215, mid: 0.5 },
      { top: p(1108, 766), bot: p(1010, 1000), w: 0.19, mid: 0.42 },
      { top: p(1176, 842), bot: p(1120, 965), w: 0.12 },
    ],
    neck: [
      { top: p(775, 490), bot: p(395, 560), w: 0.17 },
      { top: p(726, 380), bot: p(445, 430), w: 0.118 },
      { top: p(738, 270), bot: p(527, 322), w: 0.088 },
      { top: p(733, 172), bot: p(596, 256), w: 0.07 },
      { top: p(708, 108), bot: p(650, 185), w: 0.062 },
    ],
    head: { poll: p(693, 95, 0), muzzle: p(383, 174, -0.3), open: 9.5, tongue: 0.01, ears: { L: [0.25, 0.49, -0.87], R: [-0.25, 0.49, -0.87], faceL: [1, 0.3, 0.3], faceR: [-1, 0.3, 0.3], len: 0.155 } },
    fore: {
      L: { S: p(440, 610, 0.2), E: p(505, 735, 0.22), K: p(287, 780, 0.2), F: p(352, 945, 0.17), P: p(412, 985, 0.16) },
      R: { S: p(432, 622, -0.17), E: p(400, 668, -0.22), K: p(208, 566, -0.2), F: p(90, 690, -0.2), P: p(66, 740, -0.2) },
    },
    hind: {
      L: { H: p(1090, 810, 0.17), T: p(975, 960, 0.23), C: p(985, 1192, 0.2), ...foot(845, 1385, 0.2, 800, 1400) },
      R: { H: p(1110, 800, -0.17), T: p(1020, 960, -0.23), C: p(1080, 1185, -0.2), ...foot(985, 1385, -0.2, 950, 1400) },
    },
  };
}

/** The youth: on the horse's right, his back to the street, hauling the bridle down with his right arm. */
export function youth() {
  const s = 1.43;
  return man({
    s, girth: 2.8, brawn: 1.08, lax: 1, pelvis: [-0.545, 1.26, 0.575], pelvisFront: [0.75, -0.1, -0.66], pelvisUp: [-0.1, 0.95, -0.3],
    neck: [-0.7, 2.0, 0.17], chestFront: [0.72, -0.1, -0.62],
    hip: { L: [-0.63, 1.21, 0.48], R: [-0.47, 1.24, 0.68] }, knee: { L: [-0.3, 0.72, 0.2], R: [-0.545, 0.655, 0.93] }, ankle: { L: [-0.275, 0.13, 0.29], R: [-0.47, 0.19, 1.33] },
    kneeFront: { L: [0.5, 0.1, -0.85], R: [0.2, 0.1, -1] },
    sh: { L: [-0.86, 1.8, 0.0], R: [-0.5, 2.18, 0.33] }, el: { L: [-0.93, 1.47, -0.22], R: [-0.45, 2.52, 0.52] }, wr: { L: [-0.68, 1.42, -0.5], R: [-0.36, 2.88, 0.39] },
    foot: { L: { toe: [0.35, 0, -0.95], up: [0, 1, 0] }, R: { toe: [0.1, -0.42, -0.9], up: [0.1, 0.9, -0.42], bend: 26 } },
    hand: { L: { dir: [0.5, 0.25, -0.8], back: [-0.8, 0.1, -0.5], kind: 'grip' }, R: { dir: [0.1, 0.95, -0.25], back: [-0.7, 0.1, 0.7], kind: 'grip' } },
    head: { at: [-0.82, 2.2, -0.1], look: [0.72, 0.42, 0.45], up: [-0.3, 0.9, -0.3], ...HEAD },
  });
}

export const VIEWS = {
  55: { cam: camera({ eye: [-3.936, -0.669, 0.388], yaw: -83.86, pitch: -33.59, focal: 632, roll: 2.85, cx: 480, cy: 319 }), photo: '.shots/w4-klodt-groups/refs/big/c-t2-55.jpg', crop: [330, 130, 780, 600, 1.5] },
  '07': { cam: camera({ eye: [-7.466, -3.733, 4.046], yaw: -57.32, pitch: -30.98, focal: 1658, roll: 8.53, cx: 480, cy: 381 }), photo: '.shots/w4-klodt-groups/refs/big/c-tcopies-07.jpg', crop: [430, 60, 880, 560, 1.5] },
  43: { cam: camera({ eye: [-3.454, -0.563, 4.891], yaw: -47.79, pitch: -17.47, focal: 830, roll: 1.78, cx: 480, cy: 368 }), photo: '.shots/w4-klodt-groups/refs/big/c-t2-43.jpg', crop: [120, 40, 500, 560, 1.6] },
  4: { cam: CAM, photo: '.shots/w4-horse-kit/refs/anichkov-04.jpg', crop: [180, 0, 780, 620, 1.2] },
};

/** Points of the picture as the crops of the study show them: `L` on the horse's left side, `O` at a depth of its own. */
const q4 = (x, y) => [x / 5 + 330, y / 5 + 150];
const h4 = (x, y) => [x / 3.8 + 330, y / 3.8];

export function mane(h) {
  const N = h.N, list = [];
  // the hair comes over the left of the crest and is blown off it in ringlets; the upper part is flung back
  const rows = 10, lines = [];
  for (let i = 0; i < rows; i++) {
    const top = i / (rows - 1), t = 0.3 + 3.5 * top, wild = Math.max(0, (top - 0.74) / 0.26) * 0.8, len = 0.3 - 0.05 * top;
    const p1 = N(Math.max(0, t - 0.08 + 0.25 * wild), 20, 0.05), d = V.norm([0.6, -0.95 + 1.2 * wild, -0.45 - 0.5 * wild]), e = V.norm([0.05 - 0.2 * wild, -1 + 1.2 * wild, -0.15 - 0.8 * wild]), p2 = V.mad(p1, d, len * 0.45);
    lines.push([N(t, 6, -0.012), N(t, 14, 0.02), p1, p2, V.mad(p2, e, len * 0.62)]);
  }
  list.push(mass(lines, { seed: 41, tufts: 15, combs: 3, depth: 0.026, face: [0.9, 0.3, 0], part: 0.3, ends: [0.66, 1.06], waves: 2.2, sway: 0.016, loose: 0.03, curl: 0.05, amp: 0.009, blunt: 0.16 }));
  return union(0.004, ...list);
}

export function forelock() {
  const g = (x, y, d) => CAM.at(...h4(x, y), d), list = [];
  const L = (pts, seed) => list.push(lock(pts.map(([x, y, d, w]) => [...g(x, y, d), w]), { n: 3, seed, wave: 0.6, waves: 1.3, flat: 0.8, tip: 0.2, up: [1, 0, 0], k: 0.005 }));
  L([[505, 130, 0, 0.022], [470, 100, 0, 0.022], [445, 85, 0, 0.016], [434, 62, 0, 0.006]], 1);
  L([[510, 125, 0.02, 0.022], [490, 95, 0.03, 0.022], [500, 78, 0.03, 0.014], [522, 76, 0.02, 0.005]], 2);
  L([[500, 135, 0.02, 0.022], [455, 110, 0.03, 0.022], [425, 105, 0.03, 0.015], [412, 118, 0.03, 0.006]], 3);
  L([[505, 130, -0.03, 0.022], [470, 105, -0.05, 0.022], [440, 100, -0.07, 0.015], [420, 92, -0.08, 0.006]], 4);
  L([[515, 120, -0.02, 0.02], [505, 90, -0.03, 0.018], [480, 72, -0.03, 0.012], [462, 70, -0.03, 0.005]], 5);
  return union(0.004, ...list);
}

export function tail() {
  const root = [[1172, 852, 0], [1225, 836, 0]];
  return mass([
    [...root, [1326, 824, 0], [1394, 860, 0], [1414, 936, 0], [1404, 1026, 0]],
    [...root, [1322, 822, 0], [1388, 885, 0], [1392, 985, 0], [1352, 1085, 0]],
    [...root, [1300, 832, 0], [1355, 915, 0], [1350, 1030, 0], [1292, 1150, 0]],
    [...root, [1284, 844, 0], [1322, 940, 0], [1302, 1060, 0], [1232, 1185, 0]],
    [[1174, 858, 0], [1232, 852, 0], [1284, 920, 0], [1262, 1050, 0], [1172, 1240, 0]],
    [[1175, 862, 0], [1225, 866, 0], [1254, 925, 0], [1226, 1020, 0], [1165, 1105, 0]],
    [[1176, 868, 0], [1212, 882, 0], [1222, 930, 0], [1196, 990, 0], [1160, 1030, 0]],
  ].map((g) => g.map((a) => p(...a))), { seed: 21, tufts: 10, waves: 3, sway: 0.026, depth: 0.07, part: 0.38, ends: [0.7, 1.05], combs: 3 });
}

/** The saddle cloth: knotted on the chest, spread over the withers, gathered by the youth's left hand, blown across his thighs. */
export function cloak(h, y) {
  const flesh = h.flesh, L = (x, yy, d = 0.25) => snap(flesh, CAM.at(...q4(x, yy), d)), O = (x, yy, d) => CAM.at(...q4(x, yy), d);
  const ridge = [[855, 215], [880, 310], [930, 410], [1000, 470], [1090, 520], [1180, 560], [1255, 605]].map(([a, b]) => O(a, b, -0.02));
  const lower = [[190, 240], [430, 400], [700, 520], [950, 575], [1250, 600]];
  const left = sheet([
    [[185, 205], [188, 210], [190, 216], [190, 222], [192, 228], [195, 235], [200, 240]].map(([a, b]) => L(a, b)),
    [[430, 172], [435, 200], [430, 235], [425, 270], [420, 305], [415, 345], [410, 385]].map(([a, b]) => L(a, b)),
    [[690, 178], [710, 235], [720, 300], [730, 365], [735, 420], [735, 470], [725, 525]].map(([a, b]) => L(a, b)),
    [[800, 190], [820, 280], [850, 375], [890, 440], [950, 490], [1000, 535], [1050, 582]].map(([a, b]) => L(a, b, 0.16)),
    ridge,
  ], { nu: 72, nv: 60, thick: 0.02, body: flesh, gap: 0.012, hold: () => 0.85, side: -1, hem: 1.5,
    fold: folds([{ u: 0.1, w: 0.09, h: 0.03, bend: 0.03 }, { u: 0.34, w: 0.08, h: (v) => 0.02 + 0.03 * v, bend: -0.05 }, { u: 0.56, w: 0.1, h: (v) => 0.05 * v, bend: 0.05, from: 0.25 }, { u: 0.8, w: 0.07, h: 0.03, bend: 0.03 }, { u: 0.96, w: 0.06, h: 0.026 }], { n: 4, amp: 0.008, seed: 3, warp: 0.2 }) });
  void lower;
  const K = [0.0, 2.41, 0.79];
  const right = sheet([
    [...ridge.slice().reverse(), [-0.17, 2.66, -0.02], [-0.2, 2.6, 0.25], [-0.14, 2.5, 0.55], [-0.02, 2.44, 0.77]],
    [[-0.26, 2.02, -0.84], [-0.3, 2.06, -0.7], [-0.32, 2.1, -0.55], [-0.32, 2.13, -0.4], [-0.31, 2.17, -0.28], [-0.3, 2.22, -0.15], [-0.28, 2.3, -0.02], [-0.3, 2.35, 0.15], [-0.3, 2.38, 0.35], [-0.2, 2.4, 0.58], K],
    [[-0.38, 1.74, -0.82], [-0.42, 1.8, -0.62], [-0.42, 1.8, -0.45], [-0.42, 1.8, -0.3], [-0.41, 1.82, -0.15], [-0.4, 1.86, 0.0], [-0.4, 1.95, 0.14], [-0.4, 2.05, 0.28], [-0.38, 2.2, 0.42], [-0.24, 2.32, 0.62], [-0.03, 2.38, 0.79]],
    [[-0.44, 1.56, -0.76], [-0.5, 1.56, -0.58], [-0.5, 1.5, -0.4], [-0.48, 1.48, -0.25], [-0.47, 1.48, -0.1], [-0.46, 1.5, 0.05], [-0.45, 1.6, 0.18], [-0.44, 1.76, 0.32], [-0.42, 2.0, 0.46], [-0.28, 2.24, 0.64], [-0.05, 2.35, 0.79]],
    [[-0.44, 1.38, -0.7], [-0.54, 1.36, -0.52], [-0.54, 1.22, -0.35], [-0.52, 1.16, -0.2], [-0.5, 1.14, -0.05], [-0.48, 1.16, 0.08], [-0.46, 1.28, 0.22], [-0.45, 1.5, 0.36], [-0.43, 1.84, 0.5], [-0.31, 2.16, 0.66], [-0.06, 2.32, 0.79]],
  ], { nu: 110, nv: 70, thick: 0.02, body: flesh, gap: 0.014, hold: (u, v) => 0.5 * (1 - v), side: -1, hem: 1.5,
    fold: (() => {
      const f = folds([{ u: 0.3, w: 0.1, h: 0.05, bend: 0.08 }, { u: 0.52, w: 0.08, h: 0.06, bend: -0.06 }, { u: 0.78, w: 0.1, h: 0.055, bend: 0.05 }, { u: 0.96, w: 0.07, h: 0.04 }], { n: 5, amp: 0.022, seed: 9, warp: 0.22, grow: (v, u) => Math.min(1, v * 2) * Math.min(1, Math.min(u, 1 - u) * 6) });
      return (u, v, q) => f(v - 0.45 * (u - 0.45) * (u < 0.8 ? 1 : (1 - u) * 5), u, q);
    })() });
  const bodies = union(0.004, flesh, y.field);
  const swag = sheet([
    [[-0.62, 1.46, -0.6], [-0.58, 1.25, -0.32], [-0.59, 1.09, -0.05], [-0.68, 1.02, 0.2], [-0.79, 1.03, 0.41], [-0.85, 1.05, 0.57], [-0.83, 0.98, 0.74]],
    [[-0.61, 1.38, -0.64], [-0.6, 1.18, -0.34], [-0.65, 1.03, -0.05], [-0.76, 0.96, 0.2], [-0.87, 0.97, 0.41], [-0.92, 0.98, 0.58], [-0.88, 0.91, 0.75]],
    [[-0.52, 1.3, -0.66], [-0.52, 1.13, -0.33], [-0.57, 1.0, -0.04], [-0.67, 0.92, 0.2], [-0.77, 0.9, 0.41], [-0.82, 0.83, 0.58], [-0.8, 0.76, 0.74]],
    [[-0.45, 1.25, -0.62], [-0.43, 1.11, -0.32], [-0.46, 1.0, -0.04], [-0.54, 0.9, 0.18], [-0.66, 0.77, 0.4], [-0.74, 0.66, 0.57], [-0.73, 0.54, 0.7]],
  ], { nu: 90, nv: 56, thick: 0.02, body: bodies, gap: 0.014, side: -1, hem: 1.5, hold: (u) => 0.6 * Math.max(0, (u - 0.7) / 0.3),
    fold: (() => { const f = folds([{ u: 0.03, w: 0.12, h: 0.035 }, { u: (v) => 0.62 - 0.2 * v, w: 0.16, h: (v) => 0.03 + 0.03 * v, bend: 0.06 }, { u: 0.9, w: 0.1, h: 0.02 }], { n: 3, amp: 0.012, seed: 5, warp: 0.25 }); return (u, v, q) => f(v, u, q) + 0.07 * Math.sin(v * 11 + 0.9) * Math.max(0, u - 0.78) / 0.22; })() });
  // the bunch in the fist, and its end that hangs behind
  const fist = y.hands.L.hold;
  const bunch = sheet([
    [[-0.05, 0.1, -0.03], [-0.02, 0.1, 0.0], [0.02, 0.08, 0.02], [0.05, 0.05, 0.05]].map((v) => V.add(fist, v)),
    [[-0.06, 0.0, -0.07], [-0.05, 0.0, -0.09], [0.0, 0.0, -0.1], [0.06, 0.0, -0.09]].map((v) => V.add(fist, v)),
    [[-0.05, -0.14, -0.05], [-0.08, -0.13, -0.12], [0.02, -0.12, -0.16], [0.1, -0.12, -0.14]].map((v) => V.add(fist, v)),
    [[-0.02, -0.33, -0.05], [-0.05, -0.36, -0.12], [0.05, -0.4, -0.18], [0.14, -0.36, -0.15]].map((v) => V.add(fist, v)),
  ], { nu: 40, nv: 36, thick: 0.02, side: 1, hem: 1.4, fold: folds([], { n: 4, amp: 0.05, seed: 13, warp: 0.05, grow: (u, v) => 0.35 + 0.65 * v }) });
  // the knot on the breast with its two short ends
  const kp = O(125, 215, 0.02), kn = (x, yy, z) => V.add(kp, [x, yy, z]);
  const knot = union(0.006,
    cord([[...kn(0.09, -0.02, -0.04), 0.03], [...kn(0.05, 0.015, 0.0), 0.034], [...kn(0.0, 0.02, 0.02), 0.036], [...kn(-0.06, 0.0, -0.01), 0.032]]),
    cord([[...kn(0.03, -0.03, 0.0), 0.024], [...kn(0.055, 0.02, 0.03), 0.024], [...kn(0.02, 0.055, 0.02), 0.022], [...kn(0.0, 0.0, -0.01), 0.02]]),
    lock([[...kn(0.02, 0.01, 0.02), 0.024], [...kn(-0.01, 0.035, 0.06), 0.026], [...kn(-0.03, 0.03, 0.1), 0.024], [...kn(-0.04, 0.05, 0.14), 0.018]], { n: 3, seed: 5, wave: 0.3, flat: 0.5, tip: 0.6 }),
    lock([[...kn(0.03, 0.0, 0.02), 0.02], [...kn(0.05, -0.03, 0.05), 0.024], [...kn(0.05, -0.02, 0.085), 0.02], [...kn(0.04, 0.02, 0.1), 0.014]], { n: 3, seed: 6, wave: 0.3, flat: 0.5, tip: 0.6 }));
  return union(0.01, left, right, swag, bunch, knot);
}

/** The bridle: cheek straps from the corners of the mouth over the poll, a ring at the bit, the rein in the youth's fist. */
export function bridle(h, y) {
  const W = h.head.W, J = h.head.jaw, H = h.head.field, s = h.head.s, hold = y.hands.R.hold, parts = [];
  for (const d of [1, -1]) {
    const mouth = W([0.052 * d, -0.165, 0.425]), ring = W([0.066 * d, -0.17, 0.44]);
    parts.push(strapOn([mouth, W([0.075 * d, -0.13, 0.32]), W([0.095 * d, -0.095, 0.2]), W([0.09 * d, -0.055, 0.08]), W([0.07 * d, -0.01, -0.02]), W([0.035 * d, 0.045, -0.055])], { w: 0.042 * s, t: 0.016, body: H, lift: 0.003 }));
    parts.push(torus(ring, 0.03 * s, 0.0075 * s, M3.mul(h.head.R, M3.rotZ(90))));
    parts.push(strapOn([V.add(ring, [0, -0.03, 0]), V.lerp(ring, hold, 0.4).map((v, i) => v + [0.05 * d, -0.04, 0.02][i]), V.add(hold, [0.03 * d, 0.03, 0.0]), hold], { w: 0.036 * s, t: 0.015, up: [0.2, 0.4, 0.9] }));
  }
  parts.push(strapOn([W([0.035, 0.045, -0.055]), W([0, 0.055, -0.06]), W([-0.035, 0.045, -0.055])], { w: 0.042 * s, t: 0.016, up: [0, 1, 0] }));
  parts.push(cord([[...W([0.066, -0.165, 0.44]), 0.011], [...W([0, -0.14, 0.45]), 0.011], [...W([-0.066, -0.165, 0.44]), 0.011]], 6));   // the bit
  // the end of the rein that hangs from the fist
  parts.push(strapOn([V.add(hold, [0.0, 0.03, 0.0]), hold, V.add(hold, [-0.03, -0.1, 0.02]), V.add(hold, [-0.05, -0.24, 0.0]), V.add(hold, [-0.035, -0.36, -0.03])], { w: 0.044 * s, t: 0.016, up: [-0.7, 0, 0.7] }));
  return union(0.003, ...parts);
}

const raw = () => { const h = horse(pose()); return add(h.flesh, Object.values(hooves(h, { shod: true })).map((q) => [q.field, 0.008])); };
export const draft = () => union(0.002, raw(), youth().field);

export function build({ base = true } = {}) {
  const h = horse(pose()), hv = hooves(h, { shod: true }), y = youth();
  const beast = add(skin(h, { w: throatFolds(h, { t: 2.75, r: 0.27, pitch: 0.024, amp: 0.0013 }) }), [...Object.values(hv).map((q) => [q.field, 0.008]), [mane(h), 0.012], [forelock(), 0.01], [tail(), 0.016]]);
  return union(0.004, beast, y.field, cloak(h, y), bridle(h, y), base && slab());
}
export const slab = () => box([0, -0.12, 0], [0.75 - 0.012, 0.12 - 0.012, 1.31 - 0.012], 0.012);
void carve; void sphere;
