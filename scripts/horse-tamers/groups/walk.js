/**
 * North-west corner: "Horse with a walking youth" (1841). The most peaceful of the four: the horse prances on bent hocks with
 * an arched neck, its head turned a little to the man; he strides beside it, chest to the street, one hand at the bit,
 * the other holding the ends of the reins. A lion's skin with its paws, tail and mask lies over the horse's back.
 */
import { V, M3, union, add, carve, box, sphere, ellipsoid, cone, displace, hash, noise3, plane, intersect, bounded } from '../lib/sdf.js';
import { camera } from '../lib/camera.js';
import { horse, hooves, skin, throatFolds, cord, lock, tress, snap } from '../lib/horse.js';
import { sheet, strapOn, cast } from '../lib/drape.js';
import { normalAt } from '../lib/clay.js';
import { man } from '../lib/man.js';
import { headstall } from '../lib/tack.js';

export const CAM = camera({ eye: [22.719, -0.65, 4.742], yaw: 78.62, pitch: -5.96, focal: 3631, cx: 480, cy: 320 });
const S = 1.22;
/** The horse stands to the right of the middle of the slab, to leave room for the man. */
const D = -0.15;
/** Points as read on the study picture (2.4 x, moved by 230, 20 px); `d` metres to the horse's left of its middle plane. */
const q = (x, y, d = 0) => CAM.at(x / 2.4 + 230, y / 2.4 + 20, D + d);

export function pose() {
  return {
    s: S, muscle: 1.05, ribs: 0.05,
    trunk: [
      { top: q(420, 480, 0.03), bot: q(375, 620, 0.03), w: 0.15 },
      { top: q(715, 440), bot: q(455, 725), w: 0.205 },
      { top: q(765, 500, -0.02), bot: q(560, 812, -0.03), w: 0.255 },
      { top: q(880, 590, -0.04), bot: q(705, 925, -0.07), w: 0.285, mid: 0.5 },
      { top: q(1000, 660, -0.05), bot: q(835, 985, -0.07), w: 0.26, mid: 0.45 },
      { top: q(1080, 715, -0.04), bot: q(950, 1000, -0.05), w: 0.26, mid: 0.38 },
      { top: q(1145, 790), bot: q(1108, 950), w: 0.17 },
    ],
    neck: [
      { top: q(710, 465), bot: q(368, 560), w: 0.2 },
      { top: q(700, 320), bot: q(400, 450), w: 0.145 },
      { top: q(670, 200), bot: q(410, 345), w: 0.105 },
      { top: q(590, 112), bot: q(436, 285), w: 0.082 },
      { top: q(505, 75), bot: q(452, 240), w: 0.07 },
    ],
    head: { poll: q(443, 90, 0.1), muzzle: q(306, 305, 0.36), open: 3.5, ears: { world: true, L: [0.2, 0.97, 0.02], R: [-0.2, 0.97, 0.0], faceL: [0.75, 0, 0.7], faceR: [-0.35, 0, 0.94], len: 0.19 }, flare: 1.12 },
    fore: {
      L: { S: q(450, 560, 0.18), E: q(490, 690, 0.22), K: q(262, 585, 0.21), F: q(180, 742, 0.2), P: q(162, 822, 0.2) },
      R: { S: q(430, 610, -0.18), E: q(430, 720, -0.21), K: q(210, 772, -0.23), F: q(92, 915, -0.2), P: q(62, 985, -0.19) },
    },
    hind: {
      L: { H: q(1030, 840, 0.2), T: q(905, 960, 0.24), C: q(1085, 1130, 0.18), F: q(945, 1290, 0.17), P: (() => { const v = q(890, 1330, 0.17); return [v[0], 0.082 * S, v[2]]; })() },
      R: { H: q(1030, 840, -0.2), T: q(800, 1010, -0.24), C: q(905, 1140, -0.2), F: q(685, 1205, -0.19), P: q(655, 1275, -0.19) },
    },
  };
}

/** The youth's joints: he strides out with his left foot, his chest turned to the street, looking at the horse. */
export function joints() {
  return {
    s: 1.43, girth: 2.4, pelvis: [0.55, 1.42, -0.17], pelvisFront: [0.25, 0, 0.97], pelvisUp: [0.05, 0.99, -0.12],
    neck: [0.6, 2.2, -0.37], chestFront: [0.5, 0.05, 0.86],
    hip: { L: [0.67, 1.4, -0.14], R: [0.44, 1.42, -0.2] }, knee: { L: [0.66, 0.825, 0.24], R: [0.34, 0.69, -0.43] }, ankle: { L: [0.67, 0.108, 0.41], R: [0.35, 0.186, -0.8] },
    kneeFront: { L: [0.1, 0.25, 0.96], R: [0.1, -0.4, 0.9] },
    sh: { L: [0.83, 2.09, -0.45], R: [0.36, 2.22, -0.19] }, el: { L: [0.85, 1.65, -0.47], R: [0.24, 2.36, 0.17] }, wr: { L: [0.97, 1.26, -0.27], R: [0.14, 2.56, 0.47] },
    foot: { L: { toe: [0.05, 0, 1], up: [0, 1, 0] }, R: { toe: [0.05, -0.55, 0.83], up: [0, 0.83, 0.55], bend: 30 } },
    hand: { L: { dir: [-0.1, -0.86, 0.5], back: [0.97, -0.1, 0.05], kind: 'grip' }, R: { dir: [-0.12, 0.35, 0.93], back: [0.5, 0.8, -0.25], kind: 'grip' } },
    head: { at: [0.61, 2.53, -0.38], look: [-0.22, 0.12, 0.97], up: [0.02, 0.98, -0.15], hair: { seed: 61, wind: [0.1, -0.2, -0.7], len: 0.062 } },
  };
}
export const youth = () => man(joints());

const P = '.shots/w4-klodt-groups/refs/big/';
export const VIEWS = {
  3: { cam: CAM, photo: '.shots/w4-horse-kit/refs/anichkov-03.jpg', crop: [230, 20, 800, 640, 1.2] },
  42: { cam: camera({ eye: [3.273, -0.503, -4.635], yaw: 138.58, pitch: -20.8, focal: 982, roll: 2.02, cx: 480, cy: 320 }), photo: `${P}c-t1-42.jpg`, crop: [100, 60, 700, 640, 1.2] },
  12: { cam: camera({ eye: [2.219, -0.53, 3.902], yaw: 32.63, pitch: -34.33, focal: 1629, roll: 1.42, cx: 480, cy: 471.5 }), photo: `${P}c-t1-12.jpg`, crop: [0, 80, 960, 943, 0.8] },
};
export const slab = () => box([0, -0.12, 0], [0.75 - 0.012, 0.12 - 0.012, 1.31 - 0.012], 0.012);

/** Broken ground under the hooves: flat chipped stones. */
export function rocks() {
  const list = [[-0.12, 0.09, 0.02, 0.17], [-0.32, 0.11, -0.12, 0.19], [-0.45, 0.08, 0.14, 0.15], [-0.05, 0.07, -0.32, 0.13], [-0.3, 0.085, -0.42, 0.17], [-0.12, 0.055, 0.28, 0.12], [-0.42, 0.09, -0.78, 0.2], [-0.2, 0.07, -1.02, 0.15], [-0.52, 0.075, -1.05, 0.14], [0.08, 0.05, -0.98, 0.1], [-0.24, 0.05, -0.66, 0.12], [-0.54, 0.05, -0.3, 0.11]];
  const stones = list.map(([x, h, z, r], i) => {
    let f = plane([x, h, z], V.norm([hash(9, i, 1) - 0.5, 2.4, hash(9, i, 2) - 0.5]));
    for (let k = 0; k < 7; k++) { const a = (k + 0.7 * hash(9, i, 10 + k)) / 7 * Math.PI * 2, w = r * (0.7 + 0.5 * hash(9, i, 20 + k)), n = V.norm([Math.cos(a), 0.25 + 0.9 * hash(9, i, 30 + k), Math.sin(a)]); f = intersect(f, plane([x + Math.cos(a) * w, h * 0.45, z + Math.sin(a) * w], n), 0.006); }
    return bounded(intersect(f, plane([x, -0.02, z], [0, -1, 0])), [x - 0.3, -0.03, z - 0.3, x + 0.3, h + 0.05, z + 0.3]);
  });
  return displace(union(0.006, ...stones), (x, y, z) => 0.005 * noise3(x * 24, y * 24, z * 24) + 0.004 * noise3(x * 60, y * 60, z * 60), 0.009, 0.04);
}

/** The lion's skin: two flanks from the spine down, collar, paws, tail and the mask hanging under the belly. */
function lion(h, y, hair) {
  const T = h.T, F = h.flesh, parts = [], edges = [];
  // columns of the hide from the front hem to the rear one: place on the spine, then the place and the angle (degrees from the spine) of the hem below it
  const columns = [[0.95, 2.6, 178], [1.22, 2.75, 177], [1.48, 2.85, 152], [1.74, 2.72, 120], [2.0, 2.62, 104], [2.45, 2.7, 108], [2.95, 3.1, 106], [3.45, 3.6, 84], [3.95, 4.55, 98], [4.35, 5.05, 120], [4.65, 5.45, 126], [4.88, 5.85, 108], [4.98, 5.7, 62], [5.04, 5.3, 22]];
  for (const side of [1, -1]) {
    const cols = side > 0 ? columns : columns.map(([a, b, c], i) => [a, b + (i > 5 ? 0.1 * Math.sin(i * 2.3) : 0), Math.min(178, c + (i > 1 ? 7 * Math.cos(i * 1.9) : 0))]), rows = [];
    for (let j = 0; j <= 7; j++) rows.push(cols.map(([top, low, deg], i) => {
      const e = j / 7, a = Math.max(0.5, deg * e), t = i ? top + (low - top) * e ** 1.15 : 0.95 + (low - 0.95) * Math.max(0, (a - 72) / 106);
      return T(t, side * a, 0.02);
    }));
    const flank = sheet(rows, { nu: 190, nv: 110, thick: 0.034, body: F, gap: 0.018, side, hem: 1.15, hold: (u, v) => 0.9 - 0.3 * v,
      fold: (u, v) => 0.016 * noise3(u * 9 + side, v * 6, 3.3) * v + (v > 0.95 ? 0.012 * noise3(u * 60, 1.7, side) : 0) + 0.028 * Math.max(0, 1 - Math.abs(u - 0.09 - 0.03 * v) / 0.04) ** 1.4 * v });
    parts.push(flank);
    for (let i = side > 0 ? 0 : 1; i <= 24; i++) edges[side > 0 ? 40 - i : 40 + i] = [...flank.at(0, i / 24), 0.028 - 0.006 * i / 24];
    // the hem in tongues, and the paw at the end of the hind flap
    for (let i = 0; i < 26; i++) {
      const u = 0.1 + 0.86 * (i + 0.6 * hash(61, i, side)) / 26, a = flank.at(u, 0.93), b = flank.at(u, 1), d = V.norm(V.sub(b, a)), l = 0.02 + 0.035 * hash(62, i, side);
      parts.push(cone(V.mad(b, d, -0.05), V.mad(b, d, l), 0.034, 0.013));
    }
    const at = flank.at(0.77, 1), up = flank.at(0.77, 0.8), dn = V.norm(V.sub(at, up)), nr = [side, 0.15, -0.2], sd = V.norm(V.cross(dn, nr));
    parts.push(ellipsoid(V.mad(at, dn, 0.0), [0.08, 0.1, 0.034], M3.alongY(dn, nr)));
    for (let k = 0; k < 4; k++) { const c = V.add(V.mad(at, dn, 0.075 - 0.014 * Math.abs(k - 1.5)), V.mul(sd, (k - 1.5) * 0.043)); parts.push(cone(V.mad(c, dn, -0.06), V.mad(c, dn, 0.03), 0.02, 0.026)); }
  }
  // the tail lies over the croup and the root of the horse's own
  const on = union(0.004, F, hair), C = VIEWS[42].cam, w = (px, py) => cast(C, px / 1.2 + 100, py / 1.2 + 60, on, 0.024);
  const strip = sheet([[w(512, 212), w(530, 214), w(548, 217)], [w(530, 232), w(552, 233), w(570, 238)], [w(548, 264), w(570, 265), w(590, 270)], [w(560, 298), w(582, 298), w(604, 303)], [w(566, 320), w(588, 330), w(610, 322)]], { nu: 16, nv: 40, thick: 0.045, side: 1, hem: 1 });
  // the mask, chin up, under the belly
  const M = [-0.1, 1.28, 0.0], K = 1.25, dn = [0.35, -0.75, -0.55];
  const R = M3.alongY(V.mul(V.norm(dn), -1), [0.7, 0.1, -0.7]), W = (p) => V.add(M, M3.apply(R, V.mul(p, K))), r3 = (r) => r.map((q) => q * K);
  let mask = union(0.03, ellipsoid(W([0, 0, 0]), r3([0.11, 0.13, 0.085]), R), ellipsoid(W([0, -0.11, 0.05]), r3([0.06, 0.06, 0.055]), R), cone(W([0, 0.03, 0.08]), W([0, -0.12, 0.095]), 0.026 * K, 0.03 * K));
  mask = add(mask, [1, -1].flatMap((d) => [[ellipsoid(W([0.045 * d, 0.045, 0.075]), r3([0.036, 0.02, 0.026]), R), 0.014], [ellipsoid(W([0.034 * d, -0.135, 0.075]), r3([0.034, 0.032, 0.03]), R), 0.012], [ellipsoid(W([0.095 * d, 0.1, 0.0]), r3([0.034, 0.04, 0.02]), R), 0.012]]));
  mask = carve(mask, [1, -1].map((d) => [ellipsoid(W([0.045 * d, 0.012, 0.09]), r3([0.02, 0.012, 0.016]), R), 0.008]));
  const tuft = [];
  for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); tuft.push(lock([[...W([c * 0.085, 0.03 + s * 0.1, 0.0]), 0.027], [...W([c * 0.14, 0.05 + s * 0.15, -0.02]), 0.028], [...W([c * 0.17, 0.02 + s * 0.18, -0.05]), 0.014]], { n: 3, seed: 700 + i, wave: 0.4, waves: 1, flat: 0.8, up: [0, 0, 1], steps: 8 })); }
  // the scruff that ties the mask to the hem, hanging in two heavy folds
  const B = snap(F, T(2.9, 176), 0.02), A = snap(F, T(2.35, 160), 0.02), scruff = sheet([
    [V.add(A, [0.1, 0.02, 0.1]), A, B, V.add(B, [0.0, 0.0, -0.14])],
    [V.add(V.lerp(A, M, 0.5), [0.09, -0.02, 0.08]), V.add(V.lerp(A, M, 0.5), [0.02, -0.04, 0.0]), V.add(V.lerp(B, M, 0.5), [0.04, -0.03, 0.0]), V.add(V.lerp(B, M, 0.5), [0.02, 0.0, -0.1])],
    [V.add(M, [0.1, 0.12, 0.06]), V.add(M, [0.04, 0.09, 0.05]), V.add(M, [0.0, 0.09, -0.02]), V.add(M, [-0.02, 0.1, -0.1])],
  ], { nu: 40, nv: 30, thick: 0.05, side: 1, fold: (u, v) => 0.03 * Math.sin(u * 13) * Math.sin(Math.PI * Math.min(1, v + 0.15)) });
  let fur = union(0.02, ...parts, strip, scruff);
  // close curled wool: short tufts that lie down and back
  const wool = (x, y, z) => { const a = noise3(x * 52, y * 36, z * 52), b = noise3(x * 88 + 5, y * 60, z * 88 + 2); return 0.0026 * a + 0.0024 * (1 - 2 * Math.abs(b)) - 0.0005; };
  fur = displace(fur, wool, 0.011, 0.03);
  // the front hem: a smooth roll over the withers
  const roll = edges.filter(Boolean);
  // a foreleg of the skin crosses the man's groin, its paw on the front of his left thigh
  const Y = y.field, q = (p) => snap(Y, p, 0.022), way = [V.add(M, [0.1, 0.16, 0.04]), q([0.32, 1.5, -0.08]), q([0.48, 1.42, 0.03]), q([0.62, 1.36, 0.08]), q([0.72, 1.28, 0.12]), q([0.785, 1.2, 0.12])];
  const over = strapOn(way, { w: 0.125, t: 0.044, body: Y, lift: 0.004, n: 44 }), ends = [], tip = way[5], gd = V.norm(V.sub(way[5], way[4])), gs = V.norm(V.cross(gd, normalAt(Y, tip, 5e-3)));
  for (let k = 0; k < 4; k++) { const c = V.add(V.mad(tip, gd, 0.03 - 0.012 * Math.abs(k - 1.5)), V.mul(gs, (k - 1.5) * 0.034)); ends.push(cone(V.mad(c, gd, -0.04), V.mad(c, gd, 0.02), 0.017, 0.022)); }
  const leg = displace(union(0.014, over, ...ends), wool, 0.011, 0.03);
  return union(0.012, fur, leg, cord(roll), mask, ...tuft);
}

function mane(h) {
  const N = h.N, list = [];
  // combed over to the right; from the middle of the neck down the wind lifts it straight back
  for (let i = 0; i < 28; i++) {
    const t = 0.72 + 3.25 * i / 27, H = (k) => hash(71, i, k), fly = Math.max(0, Math.min(1, (2.9 - t) / 1.1)), low = Math.min(1, 0.55 + 0.45 * Math.max(0, (t - 0.8) / 0.6)), len = (0.2 + 0.2 * fly * (0.6 + 0.7 * H(1))) * low, w = 0.026 + 0.01 * H(2);
    const at = (u, a, o) => N(Math.max(0.08, u), a, o), p0 = at(t + 0.1, 7, -0.022), pa = at(t - 0.03, -2, 0.01), p1 = at(t - 0.2, -13, 0.018), p2 = at(t - 0.38, -22, 0.03 + 0.03 * fly);
    const back = V.norm([-0.35 - 0.25 * H(3), -0.95 + 0.6 * fly * H(4), -0.28 - 0.42 * fly]), end = V.norm([-0.2 + 0.5 * (H(5) - 0.5), -0.1 - 0.9 * H(6), -0.75]);
    const p3 = V.mad(p2, back, len * 0.42);
    list.push(lock([[...p0, w * 0.8], [...pa, w * 0.95], [...p1, w * 1.1], [...p2, w], [...p3, w * 0.8], [...V.mad(p3, end, len * 0.42), w * 0.32]], { n: 4, seed: 300 + i, wave: 0.42, waves: 1.3, flat: 0.75, tip: 0.35, full: 1.5, up: [1, 0.2, 0], k: 0.007, steps: 12 }));
  }
  // the roots, combed down along the crest: long flat strands, each under the next
  for (let i = 0; i < 26; i++) {
    const t = 1.0 + 3.1 * i / 25, H = (k) => hash(73, i, k), w = 0.013 + 0.004 * H(2), a = 7 + 9 * H(1);
    list.push(lock([[...N(t, 1, -0.018), w], [...N(t - 0.12, a * 0.55, -0.001), w], [...N(t - 0.32, a, 0.001), w], [...N(Math.max(0.05, t - 0.6 - 0.2 * H(3)), a * 0.7, -0.012), w * 0.7]], { n: 2, seed: 340 + i, wave: 0.3, waves: 0.8, flat: 0.5, tip: 0.6, up: [0.7, 0.7, 0], k: 0.006, steps: 10 }));
  }
  // the forelock: heavy waves that fall forward between the ears and lie to the left of the brow
  const W = h.head.W, H0 = h.head.field, lay = (p, o) => snap(H0, W(p), o * h.head.s);
  for (let i = 0; i < 7; i++) {
    const x = (i - 3) * 0.0115, H = (k) => hash(74, i, k), drift = 0.012 + 0.014 * H(1);
    list.push(lock([[...W([x * 0.7, 0.012, -0.05]), 0.02], [...lay([x, 0.06, 0.0], 0.012), 0.021], [...lay([x * 1.35 + drift, 0.06, 0.05], 0.013), 0.02], [...lay([x * 1.6 + drift * 1.2, 0.05, 0.1], 0.01), 0.018], [...lay([x * 1.9 + drift * 2.2, 0.05, 0.135 + 0.03 * H(2)], 0.004), 0.01]], { n: 3, seed: 360 + i, wave: 0.55, waves: 1.6, flat: 0.6, tip: 0.5, full: 1.4, up: [0, 1, 0], k: 0.006, steps: 10 }));
  }
  return union(0.005, ...list);
}

export function tail() {
  const root = [[1150, 792, 0.0, 0.05], [1205, 805, 0.0, 0.066]], list = [];
  const L = (pts, seed, grooves = 8) => list.push(tress([...root, ...pts].map(([x, y, d, w]) => [...q(x, y, d), w * 1.5]), { seed, grooves, waves: 2.4, sway: 0.26, flat: 0.85, blunt: 1, up: [1, 0, 0] }));
  L([[1262, 850, -0.02, 0.06], [1300, 950, -0.04, 0.055], [1285, 1090, 0.0, 0.05], [1285, 1322, 0.04, 0.046]], 41, 10);
  L([[1250, 855, 0.05, 0.06], [1282, 960, 0.07, 0.055], [1262, 1100, 0.08, 0.05], [1255, 1325, 0.08, 0.045]], 42, 10);
  L([[1245, 860, -0.08, 0.055], [1268, 970, -0.1, 0.052], [1250, 1100, -0.08, 0.046], [1240, 1318, -0.05, 0.042]], 43);
  L([[1232, 865, 0.08, 0.052], [1250, 980, 0.12, 0.05], [1222, 1120, 0.13, 0.045], [1210, 1322, 0.1, 0.042]], 44);
  L([[1225, 868, 0.0, 0.05], [1235, 985, 0.02, 0.048], [1205, 1130, 0.03, 0.04], [1192, 1312, 0.03, 0.036]], 45);
  L([[1215, 865, 0.06, 0.04], [1200, 960, 0.12, 0.036], [1165, 1060, 0.14, 0.028], [1140, 1150, 0.12, 0.022]], 46, 7);
  L([[1210, 870, -0.05, 0.04], [1205, 980, -0.09, 0.036], [1180, 1080, -0.1, 0.028], [1160, 1200, -0.1, 0.022]], 47, 7);
  return union(0.014, ...list);
}

function tack(h, y) {
  const st = headstall(h, { nose: false, brow: true }), R = y.hands.R.hold, L = y.hands.L.hold, up = [0.85, 0.1, 0.4];
  const short = strapOn([st.ring.L, V.lerp(st.ring.L, R, 0.5), R], { w: 0.04, t: 0.016, up });
  const r1 = strapOn([R, [0.27, 2.2, 0.55], [0.42, 1.78, 0.45], [0.66, 1.4, 0.12], L], { w: 0.036, t: 0.016, up, n: 40 });
  const r2 = strapOn([R, [0.24, 2.16, 0.5], [0.36, 1.68, 0.42], [0.56, 1.31, 0.16], [0.76, 1.2, -0.14], L], { w: 0.036, t: 0.016, up, n: 44 });
  const ends = strapOn([L, V.add(L, [0.0, -0.09, 0.03]), V.add(L, [0.02, -0.2, 0.01])], { w: 0.036, t: 0.016, up });
  const far = strapOn([st.ring.R, V.lerp(st.ring.R, R, 0.5).map((v, i) => v + [0, -0.03, 0.02][i]), R], { w: 0.036, t: 0.016, up });
  return union(0.003, st.field, short, r1, r2, ends, far);
}

export const draft = () => { const h = horse(pose()); return union(0.002, add(h.flesh, Object.values(hooves(h, { shod: true })).map((v) => [v.field, 0.008])), youth().field, slab(), rocks()); };
export function build({ base = true } = {}) {
  const h = horse(pose()), y = youth(), hv = hooves(h, { shod: true });
  const hair = tail(), beast = add(skin(h, { w: throatFolds(h, { amp: 0.0034 }) }), [...Object.values(hv).map((v) => [v.field, 0.008]), [mane(h), 0.012], [hair, 0.016]]);
  return union(0.004, beast, y.field, lion(h, y, hair), tack(h, y), rocks(), base && slab());
}
void sphere; void box;
