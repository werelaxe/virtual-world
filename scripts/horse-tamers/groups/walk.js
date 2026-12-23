/**
 * North-west corner: "Horse with a walking youth" (1841). The most peaceful of the four: the horse prances on bent hocks with
 * an arched neck, its head turned a little to the man; he strides beside it, chest to the street, one hand at the bit,
 * the other holding the ends of the reins. A lion's skin with its paws, tail and mask lies over the horse's back.
 */
import { V, M3, union, add, carve, box, sphere, ellipsoid, cone, displace, hash, noise3, plane, intersect, bounded, spline } from '../lib/sdf.js';
import { camera } from '../lib/camera.js';
import { horse, hooves, skin, throatFolds, cord, lock, tress, snap, HEFT } from '../lib/horse.js';
import { sheet, strapOn, cast } from '../lib/drape.js';
import { normalAt } from '../lib/clay.js';
import { mass } from '../lib/hair.js';
import { man } from '../lib/man.js';
import { headstall } from '../lib/tack.js';

/** The youth's face and hair (lib/man.js `youthFace`, lib/hair.js `locks`). */
export const HEAD = { visage: { high: { chin: -0.118 }, jaw: 1.02 }, hair: { locks: { seed: 61, n: 150, len: 0.072, width: 0.0082, combs: 3, wave: 0.85, waves: 2.3, turn: 1.3, line: 0.04, nape: -0.56, wind: [0.05, -0.1, -0.2] } } };
/** His head is cast finer than the rest (lib/lens.js). */
export const LENS = { c: [0.61, 2.53, -0.38], r: 0.21, m: 2.3 };

export const CAM = camera({ eye: [22.719, -0.65, 4.742], yaw: 78.62, pitch: -5.96, focal: 3631, cx: 480, cy: 320 });
const S = 1.22;
/** The horse stands to the right of the middle of the slab, to leave room for the man. */
const D = -0.15;
/** Points as read on the study picture (2.4 x, moved by 230, 20 px); `d` metres to the horse's left of its middle plane. */
const q = (x, y, d = 0) => CAM.at(x / 2.4 + 230, y / 2.4 + 20, D + d);

export function pose() {
  return {
    s: S, heft: HEFT, muscle: 1.05, ribs: 0,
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
    s: 1.43, girth: 3.6, brawn: 1.14, lax: 1, pelvis: [0.55, 1.42, -0.17], pelvisFront: [0.25, 0, 0.97], pelvisUp: [0.05, 0.99, -0.12],
    neck: [0.6, 2.2, -0.37], chestFront: [0.5, 0.05, 0.86],
    hip: { L: [0.67, 1.4, -0.14], R: [0.44, 1.42, -0.2] }, knee: { L: [0.66, 0.825, 0.24], R: [0.34, 0.69, -0.43] }, ankle: { L: [0.67, 0.108, 0.41], R: [0.35, 0.186, -0.8] },
    kneeFront: { L: [0.1, 0.25, 0.96], R: [0.1, -0.4, 0.9] },
    sh: { L: [0.83, 2.09, -0.45], R: [0.36, 2.22, -0.19] }, el: { L: [0.85, 1.65, -0.47], R: [0.24, 2.36, 0.17] }, wr: { L: [0.97, 1.26, -0.27], R: [0.14, 2.56, 0.47] },
    foot: { L: { toe: [0.05, 0, 1], up: [0, 1, 0] }, R: { toe: [0.05, -0.55, 0.83], up: [0, 0.83, 0.55], bend: 30 } },
    hand: { L: { dir: [-0.1, -0.86, 0.5], back: [0.97, -0.1, 0.05], kind: 'grip' }, R: { dir: [-0.12, 0.35, 0.93], back: [0.5, 0.8, -0.25], kind: 'grip' } },
    head: { at: [0.61, 2.53, -0.38], look: [-0.22, 0.12, 0.97], up: [0.02, 0.98, -0.15], ...HEAD },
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
  const columns = [[0.95, 2.6, 178], [1.22, 2.75, 177], [1.48, 2.85, 152], [1.74, 2.72, 120], [2.0, 2.62, 104], [2.45, 2.7, 108], [2.95, 3.1, 106], [3.45, 3.6, 80], [3.95, 4.5, 84], [4.35, 4.9, 98], [4.65, 5.2, 104], [4.88, 5.45, 92], [4.98, 5.5, 60], [5.04, 5.3, 22]];
  // the edge of a hide: torn a little everywhere, with a few deeper nicks, flat on the body
  const torn = (u, side) => { let d = 2.6 * noise3(u * 13, side * 3.1, 0.7) + 1.7 * noise3(u * 31, side * 5.7, 2.1); for (let i = 0; i < 9; i++) { const c = 0.12 + 0.8 * (i + 0.8 * hash(61, i, side)) / 9, w = 0.006 + 0.008 * hash(62, i, side); d -= (3 + 5 * hash(63, i, side)) * Math.max(0, 1 - Math.abs(u - c) / w); } return d; };
  for (const side of [1, -1]) {
    const cols = side > 0 ? columns : columns.map(([a, b, c], i) => [a, b + (i > 5 ? 0.1 * Math.sin(i * 2.3) : 0), Math.min(178, c + (i > 1 ? 7 * Math.cos(i * 1.9) : 0))]), rows = [], fine = spline(cols.map((c, i) => [...c, i]), 96);
    for (let j = 0; j <= 7; j++) rows.push(fine.map(([top, low, deg, i]) => {
      const e = j / 7, a = Math.max(0.5, (deg + (i > 1.5 ? torn(i / 13, side) : 0)) * e), t = i > 0.02 ? top + (low - top) * e ** 1.15 : 0.95 + (low - 0.95) * Math.max(0, (a - 72) / 106);
      return T(t, side * a, 0.02);
    }));
    const flank = sheet(rows, { nu: 240, nv: 90, thick: 0.02, body: F, gap: 0.011, side, hem: 1, hold: (u, v) => 0.97 - 0.12 * v,
      fold: (u, v) => 0.007 * noise3(u * 7 + side, v * 3, 3.3) * v + 0.02 * Math.max(0, 1 - Math.abs(u - 0.09 - 0.03 * v) / 0.04) ** 1.4 * v });
    parts.push(flank);
    for (let i = side > 0 ? 0 : 1; i <= 24; i++) edges[side > 0 ? 40 - i : 40 + i] = [...flank.at(0, i / 24), 0.026 - 0.006 * i / 24];
    // the hind leg of the skin: a narrow flap that hangs flat down the flank, with the paw at its end
    const at = flank.at(0.77, 0.96), up = flank.at(0.77, 0.8), dn0 = V.norm(V.sub(at, up)), dn = V.norm(V.add(V.mul(dn0, 0.6), [0, -0.4, 0])), body = F, nr0 = normalAt(F, at, 6e-3), sd = V.norm(V.cross(dn, nr0));
    const lie = (p, o = 0.013) => snap(body, p, o), c1 = lie(V.mad(at, dn, 0.08)), c2 = lie(V.mad(at, dn, 0.17)), c3 = lie(V.mad(at, dn, 0.23));
    parts.push(sheet([[-1.25, -0.4, 0.4, 1.25].map((k) => lie(V.mad(V.mad(at, dn, -0.05), sd, 0.09 * k))), [-1, -0.35, 0.35, 1].map((k) => lie(V.mad(c1, sd, 0.082 * k))), [-1, -0.35, 0.35, 1].map((k) => lie(V.mad(c2, sd, 0.074 * k), 0.016)), [-1, -0.35, 0.35, 1].map((k) => lie(V.mad(c3, sd, 0.08 * k), 0.018))], { nu: 20, nv: 30, thick: 0.022, side, hem: 1 }));
    const pn = normalAt(F, c3, 8e-3), pd = V.norm(V.mad(dn, pn, -V.dot(dn, pn))), ps = V.cross(pd, pn), W0 = lie(V.mad(c3, pd, 0.012), 0.02), pr = M3.alongY(pd, pn);
    parts.push(ellipsoid(W0, [0.09, 0.07, 0.023], pr));
    for (let k = 0; k < 4; k++) { const q = lie(V.add(V.mad(W0, pd, 0.06 - 0.016 * Math.abs(k - 1.5)), V.mul(ps, (k - 1.5) * 0.044)), 0.021); parts.push(ellipsoid(q, [0.0215, 0.045, 0.022], pr)); }
  }
  // the tail lies over the croup and the root of the horse's own
  const on = union(0.004, F, hair), C = VIEWS[42].cam, w = (px, py) => cast(C, px / 1.2 + 100, py / 1.2 + 60, on, 0.024);
  const strip = sheet([[w(512, 212), w(530, 214), w(548, 217)], [w(530, 232), w(552, 233), w(570, 238)], [w(548, 264), w(570, 265), w(590, 270)], [w(560, 298), w(582, 298), w(604, 303)], [w(566, 320), w(588, 330), w(610, 322)]], { nu: 16, nv: 40, thick: 0.018, side: 1, hem: 1 });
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
  // short curled wool: round grains of one size, close together
  const G = 1 / 0.025, wool = (x, y, z) => {
    const wx = noise3(x * 17, y * 17, z * 17), wy = noise3(x * 17 + 9, y * 17, z * 17 + 4), wz = noise3(x * 17, y * 17 + 7, z * 17 + 2), X = (x + 0.71 * y) * G + 1.3 * wx, Y = (y - 0.55 * z) * G + 1.3 * wy, Z = (z + 0.63 * x) * G + 1.3 * wz, i0 = Math.floor(X - 0.5), j0 = Math.floor(Y - 0.5), k0 = Math.floor(Z - 0.5);
    let d1 = 9;
    for (let i = i0; i < i0 + 2; i++) for (let j = j0; j < j0 + 2; j++) for (let k = k0; k < k0 + 2; k++) {
      const id = i * 7919 + j * 104729 + k * 1299709, dx = X - i - 0.5 - 0.75 * (hash(71, id, 1) - 0.5), dy = Y - j - 0.5 - 0.75 * (hash(71, id, 2) - 0.5), dz = Z - k - 0.5 - 0.75 * (hash(71, id, 3) - 0.5), d = dx * dx + dy * dy + dz * dz;
      if (d < d1) d1 = d;
    }
    return 0.0042 * (1 - Math.min(1, 1.9 * d1)) - 0.002;
  };
  fur = displace(fur, wool, 0.008, 0.03);
  // the front hem: a smooth roll over the withers
  const roll = edges.filter(Boolean);
  // a foreleg of the skin crosses the man's groin, its paw on the front of his left thigh
  const Y = y.field, q = (p) => snap(Y, p, 0.022), way = [V.add(M, [0.1, 0.16, 0.04]), q([0.32, 1.5, -0.08]), q([0.48, 1.42, 0.03]), q([0.62, 1.36, 0.08]), q([0.72, 1.28, 0.12]), q([0.785, 1.2, 0.12])];
  const over = strapOn(way, { w: 0.125, t: 0.03, body: Y, lift: 0.004, n: 44 }), ends = [], tip = way[5], gd = V.norm(V.sub(way[5], way[4])), gs = V.norm(V.cross(gd, normalAt(Y, tip, 5e-3)));
  for (let k = 0; k < 4; k++) { const c = V.add(V.mad(tip, gd, 0.03 - 0.012 * Math.abs(k - 1.5)), V.mul(gs, (k - 1.5) * 0.034)); ends.push(cone(V.mad(c, gd, -0.04), V.mad(c, gd, 0.02), 0.017, 0.022)); }
  const leg = displace(union(0.014, over, ...ends), wool, 0.008, 0.03);
  return union(0.012, fur, leg, cord(roll), mask, ...tuft);
}

function mane(h) {
  const N = h.N, list = [];
  // combed over to the right; from the middle of the neck down the wind lifts it straight back
  const lines = [], rows = 10;
  for (let i = 0; i < rows; i++) {
    const k = i / (rows - 1), t = 0.7 + 3.3 * k, fly = Math.max(0, Math.min(1, (3.1 - t) / 1.1)), low = Math.min(1, 0.6 + 0.4 * Math.max(0, (t - 0.8) / 0.6)), len = (0.26 + 0.24 * fly) * low;
    const at = (u, a, o) => N(Math.max(0.08, u), a, o), p2 = at(t - 0.38, -23, 0.03 + 0.035 * fly);
    const back = V.norm([-0.4, -0.95 + 0.45 * fly, -0.28 - 0.5 * fly]), end = V.norm([-0.12 + 0.1 * Math.sin(i * 2.1), -0.62 + 0.2 * fly, -0.8]), p3 = V.mad(p2, back, len * 0.45);
    lines.push([at(t + 0.1, 7, -0.024), at(t - 0.03, -2, 0.008), at(t - 0.2, -13, 0.018), p2, p3, V.mad(p3, end, len * 0.6)]);
  }
  list.push(mass(lines, { seed: 71, tufts: 13, combs: 4, depth: 0.03, face: [-1, 0.3, 0], part: 0.42, ends: [0.68, 1.06], waves: 1.3, sway: 0.018, loose: 0.035, curl: 0.05, amp: 0.009, blunt: 0.16 }));
  // the roots, combed down along the crest: long flat strands, each under the next
  for (let i = 0; i < 26; i++) {
    const t = 1.0 + 3.1 * i / 25, H = (k) => hash(73, i, k), w = 0.013 + 0.004 * H(2), a = 7 + 9 * H(1);
    list.push(lock([[...N(t, 1, -0.018), w], [...N(t - 0.12, a * 0.55, -0.001), w], [...N(t - 0.32, a, 0.001), w], [...N(Math.max(0.05, t - 0.6 - 0.2 * H(3)), a * 0.7, -0.012), w * 0.7]], { n: 2, seed: 340 + i, wave: 0.3, waves: 0.8, flat: 0.5, tip: 0.6, up: [0.7, 0.7, 0], k: 0.006, steps: 10 }));
  }
  // seen from the left the mane stands over the crest as a ragged fringe
  for (let i = 0; i < 40; i++) {
    const t = 1.3 + 2.75 * (i + 0.5 * hash(75, i, 0)) / 40, H = (k) => hash(75, i, k), up = 0.022 + 0.016 * H(1), w = 0.012 + 0.004 * H(2);
    list.push(lock([[...N(t + 0.03, 4 + 5 * H(3), -0.012), w], [...N(t - 0.05, 3 + 5 * H(3), up * 0.8), w], [...N(t - 0.15, -4, up), w * 0.9], [...N(t - 0.27 - 0.08 * H(4), -12, up * 0.6), w * 0.5]], { n: 2, seed: 380 + i, wave: 0.4, waves: 1, flat: 0.7, tip: 0.35, up: [0.3, 0.9, 0], k: 0.005, steps: 8 }));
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
  const root = [[1150, 792, 0], [1200, 802, 0]], g = (...pts) => [...root, ...pts].map((v) => q(...v));
  // a full tail that hangs to the ground: the hair comes down in long waves and ends in a ragged fringe
  return mass([
    g([1258, 832, 0], [1306, 925, 0], [1318, 1060, 0.01], [1300, 1200, 0.02], [1312, 1328, 0.03]),
    g([1252, 838, 0], [1292, 935, 0], [1300, 1065, 0.02], [1282, 1205, 0.03], [1290, 1334, 0.04]),
    g([1244, 846, 0], [1272, 950, 0], [1274, 1075, 0.02], [1256, 1215, 0.04], [1262, 1336, 0.05]),
    g([1236, 852, 0], [1252, 960, 0], [1246, 1085, 0.03], [1226, 1220, 0.05], [1232, 1330, 0.06]),
    g([1226, 860, 0], [1230, 970, 0], [1216, 1095, 0.03], [1196, 1220, 0.05], [1198, 1318, 0.06]),
    g([1216, 866, 0], [1206, 965, 0], [1184, 1075, 0.03], [1160, 1170, 0.05], [1150, 1235, 0.06]),
    g([1206, 868, 0], [1188, 945, 0], [1164, 1030, 0.02], [1142, 1100, 0.03], [1130, 1150, 0.03]),
  ], { seed: 41, tufts: 8, combs: 4, depth: 0.105, waves: 1.7, sway: 0.03, part: 0.6, ends: [0.88, 1.03], blunt: 0.55, width: 1.5, curl: 0.03, loose: 0.02, amp: 0.013 });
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
  const hair = tail(), beast = add(skin(h, { w: [...throatFolds(h, { t: 2.75, r: 0.25, pitch: 0.021, amp: 0.002 }), ...throatFolds(h, { t: 1.5, deg: 85, r: 0.24, pitch: 0.027, amp: 0.0013 })] }), [...Object.values(hv).map((v) => [v.field, 0.008]), [mane(h), 0.012], [hair, 0.016]]);
  return union(0.004, beast, y.field, lion(h, y, hair), tack(h, y), rocks(), base && slab());
}
void sphere; void box;
