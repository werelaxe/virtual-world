/**
 * North-east corner: "The youth curbing the horse" (1850, cast 1849). The horse is all but mastered: it rises for the last
 * time with its neck arched, its chin drawn in and its head turned to the man; he is down on his right knee and holds it
 * with both hands on a rope.
 */
import { V, union, add, box, sphere, cone, hash, spline, smoothstep, intersect, plane } from '../lib/sdf.js';
import { camera } from '../lib/camera.js';
import { horse, hooves, skin, throatFolds, lock, fan, snap, HEFT } from '../lib/horse.js';
import { sheet, folds, strapOn, cast } from '../lib/drape.js';
import { settle } from '../lib/settle.js';
import { mass } from '../lib/hair.js';
import { man } from '../lib/man.js';
import { rope } from '../lib/tack.js';

/** The youth's face and hair (lib/man.js `youthFace`, lib/hair.js `locks`). */
export const HEAD = { visage: { jaw: 1.06, taper: 1.12, brow: { out: 0.0046 }, mouth: { w: 0.0208, part: 0.0022 } }, hair: { locks: { seed: 41, n: 135, len: 0.086, width: 0.0098, combs: 3, wave: 0.7, waves: 1.8, turn: 1.5, line: 0.05, nape: -0.6, lift: 0.014, crown: [0.1, 0.9, 0.3], wind: [0, -0.35, -0.3], thick: 1.3 } } };
/** His head is cast finer than the rest (lib/lens.js). */
export const LENS = { c: [-0.92, 1.38, -0.65], r: 0.21, m: 2.3 };

export const CAM = camera({ eye: [-16.335, -0.65, -10.219], yaw: -121.48, pitch: -6.29, focal: 3476, cx: 480, cy: 320 });
const S = 1.22;
/** Points as read on the study picture (2.3 x, moved by 110, 30 px); `d` metres to the horse's left of its middle plane. */
const p = (x, y, d = 0) => CAM.at(x / 2.3 + 110, y / 2.3 + 30, d);

/** The horse stands to the left of the middle of the slab, to leave room for the man. */
const D = 0.11;

export function pose() {
  const q = (x, y, d = 0) => p(x, y, D + d), P = (x, y, d) => { const v = q(x, y, d); return [v[0], 0.082 * S, v[2]]; };
  return {
    s: S, heft: HEFT, muscle: 1.05, ribs: 0, breast: 0,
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
    s: 1.43, girth: 2.9, brawn: 1.06, lax: 1, pelvis: [-0.61, 0.62, -0.35], pelvisFront: [0.1, 0.15, 0.98], pelvisUp: [-0.1, 0.95, -0.3],
    neck: [-0.72, 1.24, -0.68], chestFront: [-0.2, 0.25, 0.94],
    hip: { L: [-0.5, 0.63, -0.33], R: [-0.72, 0.6, -0.37] }, knee: { L: [-0.32, 0.55, 0.36], R: [-0.63, 0.12, 0.23] }, ankle: { L: [-0.11, 0.12, 0.8], R: [-0.63, 0.16, -0.4] },
    kneeFront: { L: [-0.3, 0.8, 0.5], R: [0, -0.3, 0.95] },
    sh: { L: [-0.47, 1.28, -0.62], R: [-0.92, 1.17, -0.77] }, el: { L: [-0.47, 1.46, -0.21], R: [-0.83, 0.99, -0.37] }, wr: { L: [-0.36, 1.66, 0.13], R: [-0.64, 1.21, -0.07] },
    foot: { L: { toe: [0.2, -0.3, 0.93], up: [-0.1, 0.9, 0.3] }, R: { toe: [0.1, -0.6, -0.8], up: [0, -0.8, 0.6], bend: 30 } },
    hand: { L: { dir: [0.1, 0.4, 0.9], back: [-0.5, 0.75, -0.3], kind: 'grip' }, R: { dir: [0.3, 0.4, 0.85], back: [-0.7, 0.6, 0], kind: 'grip' } },
    head: { at: [-0.92, 1.38, -0.65], look: [0.45, 0.35, 0.82], up: [-0.1, 0.93, -0.35], ...HEAD },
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
  for (const sd of [-1, 1]) {
    const lines = Array.from({ length: 11 }, (_, i) => { const t = 0.3 + 3.8 * i / 10, a = 32 + 5 * Math.sin(i * 2.3); return [N(t, -1 * sd, -0.006), N(t - 0.03, 13 * sd, 0.004), N(Math.max(0, t - 0.14), a * sd, 0.006), N(Math.max(0, t - 0.3), (a + 16) * sd, 0.004)]; });
    list.push(mass(lines, { seed: 81 + sd, tufts: 19, combs: 3, depth: 0.014, face: [sd, 0.4, 0], both: false, core: false, part: 0.4, ends: [0.62, 1.03], waves: 1.5, sway: 0.012, loose: 0.008, curl: 0.02, amp: 0.008, half: 0.0075, nv: 30 }));
  }
  const W = h.head.W;
  for (let i = 0; i < 6; i++) {
    const x = (i - 2.5) * 0.015, H = (k) => hash(83, i, k);
    list.push(lock([[...W([x * 0.6, 0.02, -0.045]), 0.02], [...W([x - 0.01, 0.058, 0.0]), 0.021], [...W([x * 1.4 - 0.03, 0.062 + 0.01 * H(1), 0.06]), 0.019], [...W([x * 1.6 - 0.07 - 0.02 * H(2), 0.05 + 0.02 * H(3), 0.1]), 0.01]], { n: 3, seed: 460 + i, wave: 0.55, waves: 1.2, flat: 0.7, tip: 0.4, up: [0, 1, 0], k: 0.005, steps: 10 }));
  }
  return union(0.005, ...list);
}

/** The cloth, the man and the horse's body alone, for a quick look. */
export const clothes = () => { const h = horse(pose()), y = youth(); return union(0.004, h.flesh, y.field, cloth(h, y), slab()); };

export function tail() {
  const root = [[428, 508, 0], [370, 516, 0]];
  return mass([
    [...root, [266, 536, 0], [204, 614, 0], [188, 740, 0], [118, 878, 0], [18, 958, 0]],
    [...root, [280, 545, 0], [228, 640, 0], [220, 768, 0], [156, 890, 0], [44, 978, 0]],
    [...root, [292, 552, 0], [258, 650, 0], [262, 780, 0], [206, 896, 0], [112, 968, 0]],
    [...root, [306, 556, 0], [290, 660, 0], [304, 780, 0], [262, 888, 0], [176, 958, 0]],
    [...root, [322, 556, 0], [324, 650, 0], [346, 760, 0], [318, 850, 0], [236, 926, 0]],
    [[428, 512, 0], [384, 525, 0], [350, 562, 0], [356, 640, 0], [380, 725, 0], [360, 812, 0]],
    [[428, 516, 0], [396, 535, 0], [388, 575, 0], [416, 618, 0], [446, 650, 0]],
  ].map((g) => g.map(([x, y, d]) => p(x, y, D + d))), { seed: 51, tufts: 8, waves: 1.6, sway: 0.02, depth: 0.075, part: 0.5 });
}

/** The cloth: over the loins, in deep curved folds down the right side, behind the man and across his left thigh. */
function cloth(h, y) {
  const T = h.T, body = union(0.004, h.flesh, y.field), t5 = [3.72, 3.2, 2.65, 2.1, 1.42], row = (a, o = 0.02, lean = 0) => t5.map((t, i) => T(t - lean * (i < 4 ? 1 : 0.4), Array.isArray(a) ? a[i] : a, o));
  // heavy wool stands off his thigh in its own folds: what it falls on is fuller than the leg
  const J = joints(), stand = union(0.05, body, cone(J.hip.L, V.lerp(J.hip.L, J.knee.L, 0.86), 0.19, 0.165));
  // on the back it lies in the folds it was thrown in, on his thigh in those of its hem: held there; between them it sags
  const laid = (u, v) => { // broad rolls with narrow valleys between them, some split in two, that lean and run together towards the front edge
    const q = 5.8 * (u + 0.2 * v * (1 - u) * (0.4 + u)) + 0.34 * Math.sin(5.2 * u + 3.1 * v + 0.6) + 0.16 * Math.sin(9 * v + 11 * u), i = Math.floor(q), f = q - i, w = 1 - Math.abs(2 * f - 1) ** 1.9, two = 1 - Math.abs(2 * ((2 * f) % 1) - 1) ** 1.9;
    const split = hash(91, i, 2) < 0.4 ? smoothstep(0.2, 0.5, v) * 0.55 : 0, edge = Math.min(1, u / 0.05, (1 - u) / 0.05);
    return edge * (0.046 + 0.026 * hash(91, i, 1)) * (1 - 0.35 * smoothstep(0.35, 0.55, v)) * (w * (1 - split) + two * split);
  };
  const rows = [
    row([62, 56, 50, 50, 46], 0.02, -0.1), row([28, 26, 24, 24, 20], 0.02, -0.05), row(-4), row(-34, 0.02, 0.1), row(-66, 0.026, 0.22),
    [[-0.17, 1.42, -0.66], [-0.24, 1.42, -0.5], [-0.28, 1.42, -0.3], [-0.28, 1.42, -0.08], [-0.22, 1.44, 0.2]],
    [[-0.24, 1.16, -0.6], [-0.33, 1.08, -0.42], [-0.37, 1.0, -0.18], [-0.36, 0.98, 0.04], [-0.29, 1.0, 0.27]],
    [[-0.34, 0.94, -0.52], [-0.42, 0.84, -0.34], [-0.5, 0.78, -0.08], [-0.48, 0.76, 0.14], [-0.42, 0.77, 0.34]],
    [[-0.44, 0.74, -0.42], [-0.54, 0.64, -0.28], [-0.62, 0.55, -0.05], [-0.6, 0.55, 0.12], [-0.53, 0.62, 0.27]],
    [[-0.46, 0.58, -0.38], [-0.56, 0.42, -0.24], [-0.62, 0.28, -0.04], [-0.62, 0.36, 0.07], [-0.57, 0.5, 0.19]],
  ], fall = { nu: 72, nv: 78, lay: laid, side: -1, long: 1.05, body: stand, gap: 0.014, ground: 0.014, seed: 91, stiff: 0.4, grip: 0.62, steps: 160,
    pin: (u, v) => v < 0.4 || v > 0.94 };
  // the way it lies passes into the way it hangs over a hand's breadth: no crease where the one ends
  const lies = settle(rows, { ...fall, steps: 0 }), hangs = settle(rows, fall); let net = lies.map((l, j) => { const w = smoothstep(0.34, 0.66, j / fall.nv); return l.map((q, i) => V.lerp(q, hangs[j][i], w)); });
  // thick wool makes no creases finer than itself: even out what the settling left on his thigh
  for (let n = 0; n < 4; n++) net = net.map((l, j) => l.map((q, i) => { const w = 0.5 * smoothstep(0.55, 0.75, j / fall.nv), at = (b, a) => net[Math.min(net.length - 1, Math.max(0, b))][Math.min(l.length - 1, Math.max(0, a))]; return V.lerp(q, V.mul(V.add(V.add(at(j - 1, i), at(j + 1, i)), V.add(at(j, i - 1), at(j, i + 1))), 0.25), w); }));
  const main = sheet(net, { nu: 170, nv: 170, thick: 0.019, body, gap: 0.011, side: -1, hem: 1.35 });
  // the end that hangs over the croup behind the rest, its edge broken in a zigzag
  const strip = (v, o) => [0, 0.34, 0.67, 1].map((u, i) => T(4.05 - 0.55 * u - 0.12 * v, 26 - v * (116 + 34 * u) + (v > 0.85 ? [8, -7, 9, -7][i] : 0), o + 0.02 * v));
  const rear = sheet([0, 0.2, 0.4, 0.6, 0.8, 1].map((v) => strip(v, 0.03)), { nu: 80, nv: 90, thick: 0.02, side: -1, hem: 1.25, body: h.flesh, gap: 0.012, fold: (u, v) => { const q = 2.7 * u + 0.5 * v + 0.2 * Math.sin(7 * v), i = Math.floor(q); return 0.004 + (0.03 + 0.02 * hash(17, i)) * (0.7 + 0.5 * smoothstep(0.4, 1, v)) * (1 - Math.abs(2 * (q - i) - 1) ** 1.6); } });
  // the turned-back edge that runs down behind his head
  const on = union(0.004, h.flesh, main), g = (x, yy) => [x / 2.3 + 110, yy / 2.3 + 30], at = (x, yy, o = 0.012) => cast(CAM, ...g(x, yy), on, o);
  const lip = sheet([
    [at(850, 332), at(925, 400), at(945, 470), at(925, 540), at(850, 605)],
    [at(840, 362, 0.03), at(895, 420, 0.045), at(910, 485, 0.05), at(895, 540, 0.045), at(845, 580, 0.03)],
    [at(832, 344), at(868, 426), at(880, 485), at(868, 540), at(844, 590)],
  ], { nu: 60, nv: 36, thick: 0.017, side: -1, hem: 1.2, fold: (u, v) => 0.02 * Math.sin(Math.PI * u) ** 0.6 * (1 - Math.abs(2 * ((v * 2.3 + 0.5 * u + 0.2) % 1) - 1) ** 1.7) });
  // (between his thighs it ends behind the right one)
  const d = V.norm(V.sub(J.knee.R, J.hip.R)), inner = V.norm(V.mad([1, 0.35, 0], d, -V.dot([1, 0.35, 0], d)));
  return union(0.008, intersect(main, plane(J.hip.R, V.mul(inner, -1))), rear, lip);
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
