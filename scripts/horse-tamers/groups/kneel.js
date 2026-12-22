/**
 * North-east corner: "The youth curbing the horse" (1850, cast 1849). The horse is all but mastered: it rises for the last
 * time with its neck arched, its chin drawn in and its head turned to the man; he is down on his right knee and holds it
 * with both hands on a rope.
 */
import { V, union, add, box, sphere, hash, spline, smoothstep } from '../lib/sdf.js';
import { camera } from '../lib/camera.js';
import { horse, hooves, skin, throatFolds, lock, fan, snap } from '../lib/horse.js';
import { sheet, folds, strapOn, cast } from '../lib/drape.js';
import { man } from '../lib/man.js';
import { rope } from '../lib/tack.js';

export const CAM = camera({ eye: [-16.335, -0.65, -10.219], yaw: -121.48, pitch: -6.29, focal: 3476, cx: 480, cy: 320 });
const S = 1.22;
/** Points as read on the study picture (2.3 x, moved by 110, 30 px); `d` metres to the horse's left of its middle plane. */
const p = (x, y, d = 0) => CAM.at(x / 2.3 + 110, y / 2.3 + 30, d);

/** The horse stands to the left of the middle of the slab, to leave room for the man. */
const D = 0.11;

export function pose() {
  const q = (x, y, d = 0) => p(x, y, D + d), P = (x, y, d) => { const v = q(x, y, d); return [v[0], 0.082 * S, v[2]]; };
  return {
    s: S, muscle: 1.05, ribs: 0.05, breast: 0,
    trunk: [
      { top: q(1195, 420, 0.05), bot: q(1185, 590, 0.04), w: 0.15 },
      { top: q(870, 335, 0.06), bot: q(1030, 655, 0.07), w: 0.2 },
      { top: q(780, 350, 0.1), bot: q(930, 690, 0.13), w: 0.27 },
      { top: q(650, 385, 0.12), bot: q(790, 740, 0.16), w: 0.3, mid: 0.5 },
      { top: q(560, 405, 0.1), bot: q(680, 740, 0.11), w: 0.25, mid: 0.46 },
      { top: q(490, 445, 0.08), bot: q(570, 770, 0.08), w: 0.245, mid: 0.4 },
      { top: q(430, 500, 0.06), bot: q(440, 660, 0.06), w: 0.17 },
    ],
    neck: [
      { top: q(872, 332, 0.03), bot: q(1198, 575, 0.06), w: 0.19 },
      { top: q(990, 157, 0.137), bot: q(1206, 420, 0.1), w: 0.147 },
      { top: q(1080, 65, 0.13), bot: q(1212, 305, 0.09), w: 0.11 },
      { top: q(1220, 44, 0.07), bot: q(1236, 256, 0.02), w: 0.088 },
      { top: q(1345, 108, 0.0), bot: q(1285, 276, -0.03), w: 0.074 },
    ],
    head: { poll: q(1386, 149, -0.03), muzzle: q(1339, 418, -0.16), face: [-0.5, 0, 0.87], open: 1.5, ears: { world: true, L: [0.22, 0.96, 0.1], R: [-0.14, 0.98, 0.1], faceL: [0.6, 0, 0.8], faceR: [-0.75, 0, 0.6], len: 0.165 } },
    fore: {
      L: { S: q(1190, 520, 0.23), E: q(1130, 560, 0.26), K: q(1330, 600, 0.22), F: q(1440, 740, 0.21), P: q(1470, 800, 0.21) },
      R: { S: q(1150, 520, -0.13), E: q(1100, 640, -0.15), K: q(1300, 735, -0.13), F: q(1240, 890, -0.1), P: q(1170, 910, -0.09) },
    },
    hind: {
      L: { H: q(560, 560, 0.28), T: q(700, 700, 0.32), C: q(590, 1000, 0.27), F: q(740, 1180, 0.24), P: P(770, 1240, 0.23) },
      R: { H: q(530, 560, -0.1), T: q(670, 790, -0.14), C: q(455, 890, -0.05), F: q(540, 1180, -0.14), P: P(585, 1240, -0.16) },
    },
  };
}

/** The youth's joints: down on his right knee before the horse's right flank, leaning back on the rope. */
export function joints() {
  return {
    s: 1.43, girth: 2.3, pelvis: [-0.61, 0.62, -0.35], pelvisFront: [0.1, 0.15, 0.98], pelvisUp: [-0.1, 0.95, -0.3],
    neck: [-0.72, 1.24, -0.68], chestFront: [-0.2, 0.25, 0.94],
    hip: { L: [-0.5, 0.63, -0.33], R: [-0.72, 0.6, -0.37] }, knee: { L: [-0.32, 0.55, 0.36], R: [-0.63, 0.12, 0.23] }, ankle: { L: [-0.11, 0.12, 0.8], R: [-0.63, 0.16, -0.4] },
    kneeFront: { L: [-0.3, 0.8, 0.5], R: [0, -0.3, 0.95] },
    sh: { L: [-0.47, 1.28, -0.62], R: [-0.92, 1.17, -0.77] }, el: { L: [-0.47, 1.46, -0.21], R: [-0.83, 0.99, -0.37] }, wr: { L: [-0.36, 1.66, 0.13], R: [-0.64, 1.21, -0.07] },
    foot: { L: { toe: [0.2, -0.3, 0.93], up: [-0.1, 0.9, 0.3] }, R: { toe: [0.1, -0.6, -0.8], up: [0, -0.8, 0.6], bend: 30 } },
    hand: { L: { dir: [0.1, 0.4, 0.9], back: [-0.5, 0.75, -0.3], kind: 'grip' }, R: { dir: [0.3, 0.4, 0.85], back: [-0.7, 0.6, 0], kind: 'grip' } },
    head: { at: [-0.92, 1.38, -0.65], look: [0.45, 0.35, 0.82], up: [-0.1, 0.93, -0.35], hair: { waved: true, seed: 41, thick: 5, amp: 0.0065, pitch: 0.025, wave: 0.014, loose: 70, wind: [0, -0.6, -0.6], len: 0.085, r: 0.012 } },
  };
}
export const youth = () => man(joints());

export const slab = () => box([0, -0.12, 0], [0.75 - 0.012, 0.12 - 0.012, 1.31 - 0.012], 0.012);
export const draft = () => { const h = horse(pose()); return union(0.002, add(h.flesh, Object.values(hooves(h, { shod: false })).map((q) => [q.field, 0.008])), youth().field, slab()); };
export const VIEWS = {
  2: { cam: CAM, photo: '.shots/w4-horse-kit/refs/anichkov-02.jpg', crop: [110, 30, 800, 630, 1.2] },
  25: { cam: camera({ eye: [-5.235, -1.136, 1.375], yaw: -74.27, pitch: -23.46, focal: 1228, roll: 3.48, cx: 480, cy: 360 }), photo: '.shots/w4-klodt-groups/refs/big/c-t4-25.jpg', crop: [120, 10, 940, 650, 1] },
  10: { cam: camera({ eye: [-3.426, -0.877, 2.995], yaw: -49.45, pitch: -30.59, focal: 1199, roll: 4.07, cx: 480, cy: 360 }), photo: '.shots/w4-klodt-groups/refs/big/c-t4-10.jpg', crop: [140, 0, 960, 720, 0.9] },
  49: { cam: camera({ eye: [-1.63, -0.75, 0.404], yaw: -85.42, pitch: -55.63, focal: 801, roll: 2.79, cx: 480, cy: 360 }), photo: '.shots/w4-klodt-groups/refs/big/c-t4-49.jpg', crop: [0, 60, 960, 620, 1.1] },
};

/** The short mane: crimped tufts on both sides of the crest, and the forelock blown over the brow. */
function mane(h) {
  const N = h.N, list = [];
  for (const sd of [-1, 1]) for (let i = 0; i < 24; i++) {
    const t = 0.35 + 3.75 * i / 23, H = (k) => hash(81 + sd, i, k), w = 0.02 + 0.006 * H(1), a = 24 + 12 * H(2);
    list.push(lock([[...N(t, 2 * sd, -0.004), w], [...N(t - 0.03, 13 * sd, 0.002), w * 1.1], [...N(Math.max(0, t - 0.12 - 0.06 * H(3)), a * sd, 0.003), w * 0.95], [...N(Math.max(0, t - 0.26 - 0.1 * H(4)), (a + 13) * sd, 0.002), w * 0.5]], { n: 4, seed: 400 + i * 2 + sd, wave: 0.75, waves: 1.5, flat: 0.7, tip: 0.35, up: [sd, 0.2, 0], k: 0.006, steps: 10 }));
  }
  const W = h.head.W;
  for (let i = 0; i < 6; i++) {
    const x = (i - 2.5) * 0.015, H = (k) => hash(83, i, k);
    list.push(lock([[...W([x * 0.6, 0.02, -0.045]), 0.02], [...W([x - 0.01, 0.058, 0.0]), 0.021], [...W([x * 1.4 - 0.03, 0.062 + 0.01 * H(1), 0.06]), 0.019], [...W([x * 1.6 - 0.07 - 0.02 * H(2), 0.05 + 0.02 * H(3), 0.1]), 0.01]], { n: 3, seed: 460 + i, wave: 0.55, waves: 1.2, flat: 0.7, tip: 0.4, up: [0, 1, 0], k: 0.005, steps: 10 }));
  }
  return union(0.005, ...list);
}

export function tail() {
  const root = [[428, 508, 0], [370, 516, 0]];
  return fan([
    [...root, [282, 540, 0], [220, 630, 0], [212, 762, 0], [150, 860, 0], [22, 950, 0]],
    [...root, [288, 548, 0], [234, 645, 0], [232, 772, 0], [178, 880, 0], [44, 974, 0]],
    [...root, [292, 552, 0], [250, 650, 0], [258, 780, 0], [212, 880, 0], [120, 942, 0]],
    [...root, [302, 556, 0], [280, 660, 0], [292, 780, 0], [262, 872, 0], [205, 945, 0]],
    [...root, [316, 556, 0], [308, 650, 0], [324, 760, 0], [302, 850, 0], [250, 916, 0]],
    [[428, 512, 0], [380, 525, 0], [342, 560, 0], [345, 640, 0], [368, 725, 0], [350, 812, 0]],
    [[428, 516, 0], [392, 535, 0], [380, 580, 0], [404, 640, 0], [424, 690, 0]],
  ].map((g) => g.map(([x, y, d]) => p(x, y, D + d))), { seed: 51, n: 18, waves: 2.4, sway: 0.024, depth: 0.075 });
}

/** The cloth: over the loins, in deep curved folds down the right side, behind the man and across his left thigh. */
function cloth(h, y) {
  const T = h.T, body = union(0.004, h.flesh, y.field), t5 = [3.75, 3.2, 2.65, 2.1, 1.45], row = (a, o = 0.02) => t5.map((t, i) => T(t, Array.isArray(a) ? a[i] : a, o));
  const calm = (v) => 1 - 0.65 * smoothstep(0.5, 0.95, v);
  const main = sheet([
    row([62, 56, 50, 50, 46]), row([28, 26, 24, 24, 20]), row(-4), row(-34), row(-68, 0.03),
    [[-0.16, 1.42, -0.76], [-0.24, 1.42, -0.58], [-0.28, 1.42, -0.36], [-0.28, 1.42, -0.1], [-0.22, 1.44, 0.2]],
    [[-0.22, 1.16, -0.7], [-0.32, 1.08, -0.5], [-0.37, 1.0, -0.22], [-0.36, 0.98, 0.04], [-0.29, 1.0, 0.27]],
    [[-0.32, 0.94, -0.6], [-0.42, 0.84, -0.38], [-0.49, 0.78, -0.08], [-0.45, 0.76, 0.14], [-0.39, 0.77, 0.38]],
    [[-0.44, 0.74, -0.46], [-0.54, 0.64, -0.3], [-0.6, 0.55, -0.04], [-0.56, 0.52, 0.14], [-0.48, 0.57, 0.31]],
    [[-0.46, 0.58, -0.4], [-0.56, 0.42, -0.24], [-0.61, 0.28, -0.02], [-0.58, 0.3, 0.1], [-0.52, 0.42, 0.28]],
  ], { nu: 130, nv: 120, thick: 0.022, body, gap: 0.014, side: -1, hem: 1.6, hold: (u, v) => 0.9 * (1 - Math.min(1, Math.max(0, (v - 0.4) / 0.2))),
    fold: folds([
      { u: (v) => 0.07 + 0.1 * v, w: 0.06, h: (v) => (0.03 + 0.04 * v) * calm(v), bend: 0.05, sharp: 0.8 }, { u: (v) => 0.2 + 0.07 * v, w: 0.075, h: (v) => (0.035 + 0.09 * v) * calm(v), bend: 0.06, phase: 0.4, sharp: 0.7 },
      { u: (v) => 0.35 + 0.05 * v, w: 0.06, h: (v) => (0.03 + 0.05 * v) * calm(v), bend: 0.05, phase: 0.9, sharp: 0.9 }, { u: (v) => 0.5 + 0.03 * v, w: 0.08, h: (v) => (0.04 + 0.1 * v) * calm(v), bend: 0.045, phase: 1.2, sharp: 0.7 },
      { u: (v) => 0.655, w: 0.055, h: (v) => (0.03 + 0.04 * v) * calm(v), bend: 0.03, phase: 1.4, sharp: 0.9 }, { u: (v) => 0.86 - 0.03 * v, w: 0.13, h: (v) => (0.035 + 0.09 * v) * calm(v), bend: 0.02, sharp: 0.35 },
    ], { n: 11, amp: 0.007, seed: 91, warp: 0.2, crisp: true, grow: (u, v) => (0.6 + 0.4 * Math.sin(Math.PI * v)) * calm(v) }) });
  // the turned-back edge that runs down behind his head
  const on = union(0.004, h.flesh, main), g = (x, yy) => [x / 2.3 + 110, yy / 2.3 + 30], at = (x, yy, o = 0.012) => cast(CAM, ...g(x, yy), on, o);
  const lip = sheet([
    [at(862, 340), at(925, 400), at(945, 470), at(925, 540), at(850, 605)],
    [at(840, 362, 0.03), at(895, 420, 0.045), at(910, 485, 0.05), at(895, 540, 0.045), at(845, 580, 0.03)],
    [at(820, 372), at(872, 430), at(885, 485), at(872, 530), at(838, 562)],
  ], { nu: 60, nv: 24, thick: 0.02, side: -1, hem: 1.5 });
  return union(0.008, main, lip);
}

function tack(h, y) {
  const W = h.head.W, H = h.head.field, s = h.head.s, w = 0.036 * s, parts = [], up = [0, 1, 0];
  for (const d of [1, -1]) {
    parts.push(strapOn([W([0.0, 0.03, 0.33]), W([0.045 * d, 0.01, 0.335]), W([0.085 * d, -0.06, 0.335]), W([0.075 * d, -0.13, 0.33]), W([0.03 * d, -0.2, 0.31]), W([0.0, -0.215, 0.305])], { w, t: 0.016, body: H, lift: 0.003 }));
    parts.push(strapOn([W([0.085 * d, -0.06, 0.33]), W([0.1 * d, -0.055, 0.2]), W([0.095 * d, -0.04, 0.09]), W([0.075 * d, 0.0, -0.01]), W([0.035 * d, 0.045, -0.05])], { w, t: 0.016, body: H, lift: 0.003 }));
    parts.push(strapOn([W([0.0, 0.07, 0.03]), W([0.05 * d, 0.05, 0.03]), W([0.095 * d, -0.02, 0.05])], { w, t: 0.016, body: H, lift: 0.003 }));
  }
  parts.push(strapOn([W([0.035, 0.045, -0.05]), W([0, 0.055, -0.055]), W([-0.035, 0.045, -0.05])], { w, t: 0.016, up }));
  const K = W([-0.02, -0.225, 0.3]), L = y.hands.L.hold, Rh = y.hands.R.hold, r = 0.017;
  const line = (pts, n) => spline(pts, n).map((v) => [...v, r]);
  parts.push(rope(line([V.add(K, [0, 0.03, 0]), K, V.lerp(K, L, 0.5).map((v, i) => v + [0, -0.03, 0][i]), L], 40), { turns: 17 }));
  parts.push(rope(line([L, V.lerp(L, Rh, 0.5).map((v, i) => v + [0, -0.02, 0][i]), Rh], 16), { turns: 7 }));
  // the free end hangs in a loop and lies on his thigh
  const lie = (v) => snap(y.field, v, 0.014);
  const C = VIEWS[25].cam, a = C.at(482, 350, -0.6), b = C.at(462, 392, -0.6), c = C.at(425, 412, -0.64);
  parts.push(rope(line([Rh, a, b, c, lie([-0.66, 0.78, -0.2]), lie([-0.74, 0.72, -0.32]), lie([-0.8, 0.66, -0.38])], 44), { turns: 17 }));
  parts.push(union(0.01, sphere(K, 0.032), sphere(V.add(K, [-0.02, -0.03, 0.01]), 0.022)));
  return union(0.003, ...parts);
}

export function build({ base = true } = {}) {
  const h = horse(pose()), y = youth(), hv = hooves(h, { shod: false });
  const beast = add(skin(h, { folds: 0.7, w: throatFolds(h, { amp: 0.0018 }) }), [...Object.values(hv).map((v) => [v.field, 0.008]), [mane(h), 0.012], [tail(), 0.016]]);
  return union(0.004, beast, y.field, cloth(h, y), tack(h, y), base && slab());
}
