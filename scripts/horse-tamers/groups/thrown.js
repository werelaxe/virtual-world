/**
 * South-east corner: "The youth thrown down by the horse" (1850). The horse stands high on its hocks, both forelegs
 * striking out, its head level and wide-mouthed; the youth has fallen on his hip at its left side, props himself on his
 * right arm and still holds the rein with his left.
 */
import { V, M3, union, add, torus, box, hash } from '../lib/sdf.js';
import { camera } from '../lib/camera.js';
import { horse, hooves, skin, cord, lock, snap } from '../lib/horse.js';
import { sheet, folds, strapOn, sleeve, cast } from '../lib/drape.js';
import { man } from '../lib/man.js';
import { headstall } from '../lib/tack.js';

export const CAM = camera({ eye: [-31.306, -0.65, 2.119], yaw: -85.88, pitch: -4.57, focal: 4939, cx: 480, cy: 320 });
const S = 1.22;
/** Points as read on the study picture (2.4 x, moved 170 px). */
const p = (x, y, d = 0) => CAM.at(x / 2.4 + 170, y / 2.4, d);

export function pose() {
  const P = (x, y, d) => { const q = p(x, y, d); return [q[0], 0.082 * S, q[2]]; };
  return {
    s: S, muscle: 1.05, ribs: 0.12,
    trunk: [
      { top: p(985, 455), bot: p(1030, 580), w: 0.15 },
      { top: p(652, 545), bot: p(985, 625), w: 0.21 },
      { top: p(612, 618), bot: p(935, 692), w: 0.255 },
      { top: p(480, 705), bot: p(840, 805), w: 0.28, mid: 0.5 },
      { top: p(400, 770), bot: p(720, 895), w: 0.26, mid: 0.45 },
      { top: p(345, 835), bot: p(600, 940), w: 0.265, mid: 0.38 },
      { top: p(322, 880), bot: p(400, 1015), w: 0.17 },
    ],
    neck: [
      { top: p(618, 620), bot: p(1012, 565), w: 0.2 },
      { top: p(636, 455), bot: p(955, 412), w: 0.14 },
      { top: p(618, 305), bot: p(868, 303), w: 0.092 },
      { top: p(628, 200), bot: p(796, 235), w: 0.072 },
      { top: p(665, 120), bot: p(750, 180), w: 0.062 },
    ],
    head: { poll: p(706, 84, 0), muzzle: p(962, 132, 0.05), open: 11, tongue: 0.02, ears: { L: [0.3, 0.92, 0.05], R: [-0.3, 0.92, 0.05], faceL: [0.8, 0, 0.6], faceR: [-0.8, 0, 0.6], len: 0.15 } },
    fore: {
      L: { S: p(1000, 525, 0.18), E: p(1005, 580, 0.22), K: p(1150, 428, 0.21), F: p(1328, 462, 0.2), P: p(1368, 482, 0.2) },
      R: { S: p(1000, 545, -0.18), E: p(958, 645, -0.22), K: p(1152, 676, -0.2), F: p(1266, 806, -0.19), P: p(1296, 850, -0.19) },
    },
    hind: {
      L: { H: p(440, 840, 0.19), T: p(580, 985, 0.23), C: p(436, 1198, 0.21), F: p(540, 1370, 0.2), P: P(585, 1415, 0.2) },
      R: { H: p(430, 840, -0.19), T: p(580, 990, -0.23), C: p(546, 1198, -0.2), F: p(746, 1392, -0.19), P: P(796, 1425, -0.19) },
    },
  };
}
/** The youth on the ground at the horse's left: chest and face to the street, legs drawn back under the horse. */
export function youth() {
  return man({
    s: 1.43, pelvis: [0.57, 0.27, 0.36], pelvisFront: [0.6, 0.1, -0.75], pelvisUp: [0.2, 0.8, 0.3],
    neck: [0.83, 1.0, 0.6], chestFront: [0.72, 0.1, -0.69],
    hip: { L: [0.47, 0.32, 0.29], R: [0.66, 0.2, 0.43] }, knee: { L: [0.46, 0.34, -0.31], R: [0.68, 0.15, -0.13] }, ankle: { L: [0.42, 0.15, -0.91], R: [0.14, 0.1, -0.33] },
    kneeFront: { L: [0.5, 0.85, -0.1], R: [0.55, 0.5, -0.6] },
    sh: { L: [0.72, 1.25, 0.46], R: [0.97, 0.79, 0.72] }, el: { L: [0.68, 1.6, 0.4], R: [0.77, 0.45, 0.83] }, wr: { L: [0.52, 1.9, 0.18], R: [0.64, 0.1, 0.86] },
    foot: { L: { toe: [-0.1, -0.35, -0.95], up: [0.45, 0.85, -0.3], bend: 8 }, R: { toe: [-0.45, -0.25, -0.85], up: [-0.6, 0.75, 0.1], bend: 8 } },
    hand: { L: { dir: [-0.35, 0.85, -0.35], back: [0.75, 0.2, -0.3], kind: 'grip' }, R: { dir: [0.45, -0.25, 0.8], back: [0.1, 0.96, 0.2], kind: 'flat' } },
    head: { at: [0.98, 1.09, 0.63], look: [-0.38, 0.52, -0.72], up: [0.3, 0.8, 0.5], hair: { flow: true, seed: 23, wind: [0.1, -0.8, -0.6], len: 0.19, r: 0.0088, n: 88, wave: 0.5, puff: 0.026 } },
  });
}

export const VIEWS = {
  1: { cam: CAM, photo: '.shots/w4-horse-kit/refs/anichkov-01.jpg', crop: [170, 0, 780, 640, 1.2] },
  61: { cam: camera({ eye: [4.453, -0.739, -2.655], yaw: 119.33, pitch: -27.33, focal: 1082, roll: 1.07, cx: 480, cy: 360 }), photo: '.shots/w4-klodt-groups/refs/big/c-t3-61.jpg', crop: [130, 50, 920, 710, 0.95] },
  70: { cam: camera({ eye: [3.847, -1.433, -2.047], yaw: 115.63, pitch: -35.34, focal: 997, roll: 5.4, cx: 480, cy: 360 }), photo: '.shots/w4-klodt-groups/refs/big/c-t3-70.jpg', crop: [100, 40, 930, 640, 0.95] },
};
export const slab = () => box([0, -0.12, 0], [0.75 - 0.012, 0.12 - 0.012, 1.31 - 0.012], 0.012);
export const draft = () => { const h = horse(pose()); return union(0.002, add(h.flesh, Object.values(hooves(h, { shod: true })).map((q) => [q.field, 0.008])), youth().field, slab()); };

function mane(h) {
  const N = h.N, list = [], rows = 20;
  // long smooth locks that lie on the left of the crest, side by side, waving a little
  for (let i = 0; i < rows; i++) {
    const t = 0.55 + 3.35 * i / (rows - 1), H = (k) => hash(52, i, k), len = 0.24 + 0.1 * H(1), w = 0.026 + 0.008 * H(2);
    const p0 = N(t, 2, -0.008), p1 = N(t, 24, 0.022), p2 = N(Math.max(0, t - 0.32), 42 + 10 * H(3), 0.024);
    const d = V.norm([0.1 + 0.15 * H(4), -1, -0.18 - 0.25 * H(5)]);
    list.push(lock([[...p0, w], [...p1, w * 1.05], [...p2, w * 0.95], [...V.mad(p2, d, len * 0.5), w * 0.75], [...V.mad(p2, d, len), w * 0.2]], { n: 4, seed: 200 + i, wave: 0.42, waves: 1.3, flat: 0.7, tip: 0.2, up: [1, 0, 0], k: 0.007 }));
  }
  // the short fringe of the right side
  for (let i = 0; i < 15; i++) {
    const t = 0.5 + 3.3 * i / 14, H = (k) => hash(53, i, k), w = 0.018;
    list.push(lock([[...N(t, 4, -0.006), w], [...N(Math.max(0, t - 0.05), -14, 0.008), w], [...N(Math.max(0, t - 0.22 - 0.1 * H(1)), -27, 0.004), w * 0.4]], { n: 3, seed: 240 + i, wave: 0.4, waves: 0.9, flat: 0.6, tip: 0.2, up: [1, 0, 0], k: 0.006, steps: 8 }));
  }
  return union(0.005, ...list);
}

function tail() {
  const list = [], L = (pts, seed, n = 5) => list.push(lock(pts.map(([x, y, d, w]) => [...p(x, y, d), w]), { n, seed, wave: 0.4, waves: 1.6, flat: 0.95, tip: 0.18, up: [1, 0, 0], k: 0.006, steps: 20 }));
  const root = [[322, 885, 0, 0.05], [262, 868, 0, 0.066]];
  L([...root, [165, 868, 0, 0.066], [100, 930, -0.04, 0.055], [82, 1050, -0.06, 0.042], [35, 1180, -0.08, 0.018]], 31, 6);
  L([...root, [175, 875, 0.05, 0.062], [122, 950, 0.07, 0.058], [100, 1090, 0.09, 0.046], [44, 1268, 0.1, 0.018]], 32, 6);
  L([...root, [190, 885, -0.05, 0.058], [140, 965, -0.09, 0.054], [118, 1100, -0.12, 0.042], [76, 1230, -0.14, 0.017]], 33);
  L([...root, [205, 895, 0.02, 0.052], [165, 985, 0.1, 0.052], [148, 1110, 0.18, 0.042], [120, 1262, 0.27, 0.017]], 34);
  L([...root, [215, 905, -0.04, 0.046], [190, 985, -0.05, 0.042], [185, 1075, -0.07, 0.034], [158, 1172, -0.08, 0.015]], 35);
  L([[318, 895, 0, 0.044], [262, 895, 0.03, 0.05], [218, 970, 0.05, 0.042], [205, 1080, 0.1, 0.034], [160, 1160, 0.14, 0.015]], 36);
  L([[318, 897, 0, 0.04], [270, 905, -0.02, 0.042], [250, 975, -0.02, 0.03], [236, 1076, -0.02, 0.014]], 37, 4);
  L([[320, 905, 0, 0.034], [292, 920, 0.01, 0.034], [282, 960, 0.01, 0.022], [274, 1008, 0.01, 0.012]], 38, 3);
  return union(0.006, ...list);
}

/** The cloth that slipped from the horse: caught in the girth, falling to the ground, drawn round the youth's hips. */
function cloth(h, y) {
  const body = union(0.004, h.flesh, y.field);
  const fall = sheet([
    [[0.3, 2.02, 0.22], [0.36, 2.04, 0.12], [0.39, 2.03, 0.02], [0.39, 2.02, -0.08], [0.36, 1.98, -0.17]],
    [[0.33, 1.7, 0.21], [0.4, 1.7, 0.1], [0.42, 1.7, 0.0], [0.41, 1.7, -0.12], [0.35, 1.7, -0.23]],
    [[0.32, 1.35, 0.17], [0.41, 1.33, 0.07], [0.42, 1.32, -0.06], [0.38, 1.32, -0.18], [0.3, 1.33, -0.31]],
    [[0.29, 0.92, 0.12], [0.4, 0.9, 0.02], [0.41, 0.9, -0.13], [0.35, 0.9, -0.28], [0.26, 0.9, -0.42]],
    [[0.24, 0.5, 0.14], [0.36, 0.48, 0.0], [0.36, 0.48, -0.17], [0.3, 0.5, -0.33], [0.22, 0.55, -0.47]],
    [[0.18, 0.03, 0.2], [0.3, 0.03, 0.04], [0.28, 0.04, -0.12], [0.22, 0.06, -0.26], [0.16, 0.12, -0.4]],
  ], { nu: 80, nv: 80, thick: 0.02, body, gap: 0.012, side: 1, hem: 1.5,
    fold: folds([{ u: 0.1, w: 0.14, h: (v) => 0.05 + 0.03 * v, bend: 0.03, sharp: 0.7 }, { u: (v) => 0.36 + 0.05 * v, w: (v) => 0.12 + 0.07 * v, h: 0.1, bend: -0.04, sharp: 0.75 }, { u: (v) => 0.7 - 0.05 * v, w: 0.17, h: (v) => 0.07 + 0.05 * v, bend: 0.05, phase: 0.8, sharp: 0.7 }, { u: 0.95, w: 0.12, h: 0.06, sharp: 0.6 }], { n: 5, amp: 0.014, seed: 17, warp: 0.16, crisp: true, grow: (u, v) => 1 - 0.6 * v }) });
  // the gathered end over the girth: a ruffle that curls back on itself
  const q = (px, py, x) => VIEWS[61].cam.at(px / 1.65 + 60, py / 1.65 + 40, x);
  const ruffle = sheet([
    [q(655, 392, 0.36), q(662, 440, 0.4), q(668, 480, 0.42), q(600, 505, 0.44), q(590, 520, 0.4), q(650, 556, 0.42), q(585, 570, 0.4), q(530, 560, 0.36)],
    [q(640, 400, 0.4), q(650, 440, 0.46), q(660, 486, 0.52), q(596, 512, 0.53), q(588, 528, 0.48), q(646, 562, 0.5), q(575, 578, 0.47), q(520, 562, 0.42)],
    [q(620, 430, 0.36), q(612, 450, 0.4), q(600, 470, 0.42), q(570, 490, 0.42), q(560, 505, 0.4), q(580, 525, 0.4), q(550, 540, 0.38), q(520, 540, 0.34)],
  ], { nu: 90, nv: 24, thick: 0.02, side: 1, hem: 1.6 });
  // round the back of his hips, from the fall to the slab
  const wrap = sheet([
    [[0.2, 0.82, 0.06], [0.24, 0.66, 0.15], [0.32, 0.6, 0.26], [0.4, 0.62, 0.37], [0.46, 0.66, 0.46], [0.56, 0.68, 0.54], [0.68, 0.66, 0.55]],
    [[0.18, 0.6, 0.04], [0.22, 0.5, 0.15], [0.3, 0.45, 0.28], [0.37, 0.44, 0.4], [0.44, 0.46, 0.5], [0.56, 0.48, 0.6], [0.7, 0.46, 0.6]],
    [[0.16, 0.3, 0.03], [0.2, 0.26, 0.16], [0.28, 0.24, 0.3], [0.36, 0.23, 0.43], [0.44, 0.24, 0.54], [0.56, 0.25, 0.62], [0.68, 0.25, 0.6]],
    [[0.13, 0.015, 0.03], [0.18, 0.015, 0.17], [0.27, 0.015, 0.32], [0.36, 0.015, 0.46], [0.45, 0.015, 0.58], [0.56, 0.02, 0.64], [0.66, 0.03, 0.62]],
  ], { nu: 80, nv: 50, thick: 0.02, body, gap: 0.012, side: -1, hem: 1.5, hold: (u, v) => 0.3 * (1 - v),
    fold: folds([{ u: 0.16, w: 0.14, h: (v) => 0.03 + 0.06 * v, bend: 0.05, sharp: 0.7 }, { u: (v) => 0.36 + 0.1 * v, w: 0.13, h: (v) => 0.03 + 0.07 * v, bend: -0.03, sharp: 0.7 }, { u: (v) => 0.58 + 0.12 * v, w: 0.13, h: (v) => 0.02 + 0.07 * v, bend: 0.03, sharp: 0.7 }, { u: 0.86, w: 0.12, h: (v) => 0.02 + 0.05 * v, sharp: 0.7 }], { n: 6, amp: 0.012, seed: 19, warp: 0.2, crisp: true }) });
  // tight round the left thigh to its middle, and the bunch of folds that falls over the groin
  const hipL = [0.47, 0.32, 0.29], kneeL = [0.46, 0.34, -0.31], F = y.field, C = VIEWS[61].cam;
  const tight = sleeve(F, hipL, kneeL, { t: 0.02, from: -0.22, to: 0.56, r: 0.21, tiltB: [0.25, 0.1, 0], tiltA: [0.5, 0.55, 0] });
  const z = (px, py, off = 0.015) => cast(C, px / 3 + 70, py / 3 + 390, F, off);
  const apron = sheet([
    [z(905, 592), z(935, 580), z(972, 590), z(1005, 602), z(1040, 616)],
    [z(888, 690), z(925, 684), z(965, 688), z(1010, 700), z(1050, 720)],
    [z(876, 775), z(918, 785), z(965, 790), z(1015, 808), z(1070, 830)],
    [z(905, 830, 0.03), z(940, 850, 0.04), z(980, 860, 0.05), z(1030, 872, 0.04), z(1084, 888, 0.02)],
  ], { nu: 64, nv: 50, thick: 0.02, body: F, gap: 0.014, side: -1, hem: 1.5, hold: () => 0.5,
    fold: folds([{ u: 0.14, w: 0.16, h: 0.028, bend: 0.03, sharp: 0.8 }, { u: 0.47, w: 0.24, h: 0.06, bend: -0.06, sharp: 0.8 }, { u: 0.8, w: 0.18, h: 0.03, bend: 0.04, sharp: 0.8 }]) });
  const lap = union(0.012, tight, apron);
  return union(0.01, fall, ruffle, wrap, lap);
}

function tack(h, y) {
  const F = h.flesh, g = (x, yy, d) => p(x, yy, d), hold = y.hands.L.hold, st = headstall(h), up = [0.8, 0.2, 0.2];
  const girth = strapOn([g(640, 600, -0.02), g(690, 665, -0.3), g(760, 740, -0.33), g(815, 790, -0.2), g(850, 812, 0), g(815, 790, 0.2), g(760, 740, 0.33), g(690, 665, 0.3), g(640, 600, 0.02)], { w: 0.07, t: 0.02, body: F, n: 60 });
  const near = strapOn([V.add(st.ring.L, [0, -0.03, 0]), V.lerp(st.ring.L, hold, 0.35).map((v, i) => v + [0.05, -0.02, -0.04][i]), V.lerp(st.ring.L, hold, 0.75).map((v, i) => v + [0.03, 0, -0.02][i]), hold, V.add(hold, [0.03, -0.14, 0.02])], { w: 0.04, t: 0.016, up });
  // the other rein goes back along the right of the neck, over the crest and down to the same hand
  const R0 = st.ring.R, bow = [g(800, 262, -0.13), g(720, 330, -0.16), g(655, 385, -0.1), g(634, 402, 0.02), g(665, 410, 0.14), g(740, 470, 0.24)];
  const free = strapOn([R0, V.lerp(R0, bow[0], 0.5), bow[0]], { w: 0.04, t: 0.016, up: [0, 0.6, 0.8] });
  const laid = strapOn(bow, { w: 0.04, t: 0.016, body: F, lift: 0.004, n: 40 });
  const down = strapOn([bow[5], V.lerp(bow[5], hold, 0.5).map((v, i) => v + [0.05, 0, 0][i]), hold], { w: 0.04, t: 0.016, up });
  return union(0.003, st.field, girth, near, free, laid, down);
}

export function build() {
  const h = horse(pose()), y = youth(), hv = hooves(h, { shod: true });
  const beast = add(skin(h), [...Object.values(hv).map((q) => [q.field, 0.008]), [mane(h), 0.012], [tail(), 0.016]]);
  return union(0.004, beast, y.field, cloth(h, y), tack(h, y), slab());
}
void M3; void torus; void cord; void snap;
