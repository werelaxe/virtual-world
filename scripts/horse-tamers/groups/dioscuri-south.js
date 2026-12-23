/**
 * Before the Manege, on the side of St Isaac's Square: a Dioscurus of P. Triscorni (Carrara marble, 1810) after the group
 * of the Quirinal. The horse rises over a moulded pillar and turns its head away from the man; the hero strides out on its
 * right side, his left fist lifted for the rein (the ancients had it in bronze, it is not there), a chlamys falls from that
 * shoulder to the ground behind him, an empty cuirass stands at his right leg. Metres of the city, +z = towards the avenue.
 */
import { V, union, add, hash, offset, cone, intersect, plane, smoothstep } from '../lib/sdf.js';
import { camera, meet } from '../lib/camera.js';
import { horse, hooves, skin, lock, tress, HEFT } from '../lib/horse.js';
import { sheet, folds } from '../lib/drape.js';
import { man } from '../lib/man.js';
import { pillar, cuirass } from '../lib/antique.js';

export const SIDE = camera({ eye: [-43.59, -1.65, 9.76], yaw: -68.05, pitch: 0, focal: 5400, cx: 1200, cy: 790 });
export const FRONT = camera({ eye: [0.6, -1.21, 32.16], yaw: -16.08, pitch: 0, focal: 3400, cx: 1200, cy: 640 });
export const CAM = SIDE;
export const VIEWS = {
  side: { cam: SIDE, photo: '.shots/w4-klodt-groups/refs/rid/s-side.jpg', crop: [1820, 20, 2400, 620, 1.8] },
  front: { cam: FRONT, photo: '.shots/w4-klodt-groups/refs/rid/s-front.jpg', crop: [0, 40, 330, 580, 1.8] },
};
export const S = 1.13;
/** The hero's face and his short thick curls, combed forward over the brow. */
export const HEAD = { visage: { jaw: 1.06, width: 1.01, eye: { open: 0.0126 }, mouth: { w: 0.0205, part: 0.0034 }, brow: { out: 0.004 } }, hair: { locks: { seed: 107, n: 165, len: 0.06, width: 0.0092, combs: 3, wave: 0.75, waves: 1.5, turn: 2.0, line: 0.05, nape: -0.52, lift: 0.015, wind: [-0.05, -0.1, -0.3] } } };
/** What the caster looks at closely: the head (lib/lens.js). */
export const LENS = { c: [-0.7396, 2.5791, 0.2504], r: 0.22, m: 2.3 };
/** A point of the enlarged study picture of the side view, `x` metres to the horse's left. */
const p = (X, Y, x) => SIDE.at((1283.1 - 360 + X / 2.2446) * 2, (784.1 - 760 + Y / 2.2446) * 2, x);
/** The same place marked on the side view (sx, sy) and on the front view (fx, fy). */
const J = (sx, sy, fx, fy) => meet(SIDE, [(1283.1 - 360 + sx / 2.2446) * 2, (784.1 - 760 + sy / 2.2446) * 2], FRONT, [(340 - 360 + fx / 2.5) * 2, (770 - 742 + fy / 2.5) * 2]);
const D = 0.68;

export function pose() {
  const q = (X, Y, d = 0) => p(X, Y, D + d), P = (X, d) => { const v = q(X, 590, d); return [v[0], 0.082 * S, v[2]]; };
  return {
    s: S, heft: HEFT, muscle: 0.9, ribs: 0, breast: 0,
    trunk: [
      { top: q(396, 268), bot: q(390, 345), w: 0.182 },
      { top: q(300, 276), bot: q(362, 368), w: 0.239 },
      { top: q(264, 304), bot: q(338, 398), w: 0.299 },
      { top: q(236, 322), bot: q(304, 424), w: 0.331, mid: 0.5 },
      { top: q(208, 336), bot: q(258, 428), w: 0.299, mid: 0.46 },
      { top: q(182, 350), bot: q(206, 440), w: 0.291, mid: 0.4 },
      { top: q(166, 372), bot: q(163, 420), w: 0.194 },
    ],
    neck: [
      { top: q(300, 276), bot: q(398, 330), w: 0.236 },
      { top: q(316, 222, 0.0), bot: q(405, 262, 0.0), w: 0.186 },
      { top: q(332, 180, 0.01), bot: q(403, 216, 0.01), w: 0.142 },
      { top: q(348, 152, 0.03), bot: q(398, 194, 0.03), w: 0.112 },
      { top: q(364, 138, 0.06), bot: q(396, 178, 0.08), w: 0.09 },
    ],
    head: { poll: q(378, 142, 0.09), muzzle: q(421, 172, 0.6), open: 6, ears: { world: true, L: [0.22, 0.96, -0.15], R: [-0.02, 0.98, 0.12], faceL: [0.9, 0, 0.3], faceR: [0.7, 0, 0.7], len: 0.15 }, flare: 1.1 },
    fore: {
      L: { S: q(386, 318, 0.18), E: q(350, 350, 0.21), K: q(434, 306, 0.2), F: q(428, 372, 0.19), P: q(421, 392, 0.19) },
      R: { S: q(382, 314, -0.18), E: q(346, 346, -0.21), K: q(438, 292, -0.22), F: q(442, 362, -0.2), P: q(436, 383, -0.2) },
    },
    hind: {
      L: { H: q(196, 384, 0.16), T: q(238, 446, 0.2), C: q(152, 510, 0.18), F: q(178, 568, 0.18), P: P(190, 0.18) },
      R: { H: q(196, 384, -0.16), T: q(232, 440, -0.2), C: q(145, 502, -0.17), F: q(186, 566, -0.17), P: P(200, -0.17) },
    },
  };
}

export function joints() {
  return {
    s: 1.47, girth: 2.3, pelvis: J(293, 392, 165, 368), pelvisFront: [-0.4, 0, 0.92], pelvisUp: [-0.06, 0.99, 0.02],
    neck: J(292, 270, 150, 240), chestFront: [-0.5, 0.05, 0.86],
    hip: { L: J(305, 402, 186, 384), R: J(279, 400, 142, 382) }, knee: { L: J(312, 488, 217, 462), R: J(284, 487, 92, 456) }, ankle: { L: J(318, 583, 253, 538), R: J(288, 580, 112, 538) },
    kneeFront: { L: [0.4, 0.2, 0.9], R: [-0.75, 0.2, 0.65] },
    sh: { L: J(318, 266, 198, 238), R: J(258, 288, 106, 266) }, el: { L: [0.02, 2.29, 0.66], R: J(250, 350, 97, 330) }, wr: { L: J(343, 232, 244, 182), R: J(268, 395, 86, 374) },
    foot: { L: { toe: [0.55, 0, 0.84], up: [0, 1, 0] }, R: { toe: [-0.86, 0, 0.5], up: [0, 1, 0] } },
    hand: { L: { dir: [0.05, 0.99, 0.1], back: [0.75, 0, -0.65], kind: 'grip' }, R: { dir: [-0.12, -0.85, 0.5], back: [-0.95, 0.1, -0.1], kind: 'grip' } },
    head: { at: J(283, 232, 130, 207), look: [0.62, 0.14, 0.77], up: [-0.12, 0.98, -0.1], ...HEAD },
  };
}
export const youth = () => man(joints());

/** The mane: wavy locks that stream back from the crest, one over another. */
export function mane(h, low = -1, full = 0) {                               // `low` = the side it falls on: -1 the horse's right; `full`: a second bank of locks standing off that side
  const list = [], N = h.N;
  for (let i = 0; i < 26; i++) for (const sd of [1, -1, 0]) {
    const t = 0.5 + 3.4 * i / 25, H = (k) => hash(207 + sd, i, k), w = 0.021 + 0.005 * H(1), l = 1.15 + 0.35 * H(2);
    const back = sd ? [[...N(t, 12 * sd, -0.004), w], [...N(t - 0.05, 4 * sd, 0.03), w * 1.1], [...N(Math.max(0, t - 0.2), 3 * sd, 0.062 * l), w], [...N(Math.max(0, t - 0.4), 6 * sd, 0.085 * l), w * 0.55]]
      : [[...N(t, 2 * low, 0.004), w * 1.1], [...N(t - 0.05, 20 * low, 0.024), w * 1.25], [...N(Math.max(0, t - 0.22), 40 * low, 0.036 * l), w * 1.15], [...N(Math.max(0, t - 0.5), (54 + 12 * H(3)) * low, 0.026 * l), w * 0.6]];
    list.push(lock(back, { n: 3, seed: 300 + i * 2 + sd, wave: 0.6, waves: 1.4, flat: 0.75, tip: 0.35, up: [1, 0, 0], k: 0.006, steps: 9 }));
  }
  if (full) for (let i = 0; i < 17; i++) for (const [a, e] of [[0, 1], [20, 0.85]]) {
    const t = 0.62 + 3.3 * (i + (a ? 0.5 : 0)) / 16, H = (k) => hash(407 + a, i, k), w = 0.033 + 0.007 * H(1), l = full * e * (0.9 + 0.35 * H(2)), N1 = (d, g, o) => N(Math.max(0, t - d), (g + a) * low, o);
    list.push(lock([[...N1(0, 10, 0.004), w], [...N1(0.06, 22, 0.042 * l), w * 1.25], [...N1(0.24, 34, 0.07 * l), w * 1.3], [...N1(0.46, 42 + 8 * H(3), 0.052 * l), w * 1.1], [...N1(0.64, 50 + 10 * H(4), 0.07 * l), w * 0.7]], { n: 3, seed: 420 + i * 2 + a, wave: 0.55, waves: 1.3, flat: 0.8, tip: 0.45, up: [1, 0, 0], k: 0.008, steps: 11 }));
  }
  const W = h.head.W;                                                                       // the forelock
  for (let i = 0; i < 5; i++) list.push(lock([[...W([0.012 * (i - 2), 0.05, 0.0]), 0.016], [...W([0.016 * (i - 2), 0.066, 0.06]), 0.018], [...W([0.02 * (i - 2), 0.05, 0.13]), 0.012]], { n: 3, seed: 360 + i, wave: 0.6, waves: 1.2, flat: 0.7, tip: 0.35, up: [0, 1, 0], k: 0.005, steps: 9 }));
  return union(0.008, ...list);
}

/** The tail falls to the hocks and curls at its end; it helps to carry the marble. */
export function tail(q = (X, Y, d = 0) => p(X, Y, D + d)) {
  const root = [[...q(176, 384), 0.05], [...q(154, 374), 0.062]], o = { waves: 1.5, flat: 0.95, up: [1, 0, 0], blunt: 0.4 };
  return union(0.014,
    tress([...root, [...q(136, 398), 0.07], [...q(128, 445, -0.03), 0.078], [...q(133, 488, -0.04), 0.072], [...q(120, 522, -0.03), 0.05]], { ...o, seed: 61, grooves: 9, sway: 0.16 }),
    tress([...root, [...q(138, 400, 0.03), 0.068], [...q(132, 448, 0.05), 0.074], [...q(124, 488, 0.05), 0.066], [...q(100, 512, 0.03), 0.045]], { ...o, seed: 62, grooves: 9, sway: 0.18 }),
    tress([...root, [...q(142, 404), 0.06], [...q(140, 452, 0.01), 0.066], [...q(142, 496, 0.02), 0.06], [...q(136, 526, 0.03), 0.045]], { ...o, seed: 63, grooves: 8, sway: 0.16 }));
}

/** The chlamys: laid over the left shoulder, it falls behind him to the ground. */
function chlamys(y) {
  const row = (yy, x0, x1, z0, z1) => [0, 0.33, 0.66, 1].map((u) => [x0 + (x1 - x0) * u, yy, z0 + (z1 - z0) * u]);
  const h5 = (v) => 0.05 * smoothstep(0.2, 0.5, v), pleats = (seed) => folds([{ u: 0.14, w: 0.12, h: h5, sharp: 0.6, bend: 0.03 }, { u: 0.4, w: 0.13, h: (v) => 1.2 * h5(v), sharp: 0.7, bend: -0.03 }, { u: 0.66, w: 0.12, h: h5, sharp: 0.6, bend: 0.03 }, { u: 0.9, w: 0.11, h: h5, sharp: 0.5 }], { n: 8, amp: 0.012, seed, warp: 0.15, crisp: true, grow: (u, v) => 0.55 + 0.45 * smoothstep(0.2, 0.5, v) });
  // the short end: few soft folds that leave the elbow together, turn as they fall and spread to the corner of the cloth
  const soft = (u, v) => { const w = u * (2.6 + 0.9 * v) + 0.5 * v + 0.12 * Math.sin(5 * v + 7 * u), r = 0.5 + 0.5 * Math.cos(2 * Math.PI * w); return smoothstep(0.18, 0.42, v) * (0.052 - 0.014 * v) * r ** 1.5 + 0.01 * smoothstep(0.3, 0.6, v) * Math.sin(23 * u + 5 * v); };
  const behind = sheet([
    [[-0.46, 2.36, 0.46], [-0.38, 2.43, 0.5], [-0.3, 2.45, 0.53], [-0.2, 2.44, 0.55]], [[-0.47, 2.46, 0.3], [-0.38, 2.49, 0.36], [-0.29, 2.48, 0.4], [-0.18, 2.46, 0.44]],
    row(2.24, -0.48, -0.1, 0.12, 0.34), row(1.85, -0.5, -0.08, 0.08, 0.28), row(1.35, -0.48, -0.1, 0.06, 0.24), row(0.8, -0.44, -0.12, 0.06, 0.2), row(0.3, -0.44, -0.12, 0.08, 0.17), row(-0.01, -0.45, -0.1, 0.08, 0.17),
  ], { nu: 80, nv: 130, thick: 0.03, body: y.field, gap: 0.014, side: 1, hem: 1.35, fold: pleats(17) });
  // the other half hangs over the arm to the hip
  const over = sheet([
    [[-0.3, 2.4, 0.62], [-0.2, 2.42, 0.64], [-0.1, 2.4, 0.68], [0.0, 2.36, 0.72]], [[-0.3, 2.5, 0.44], [-0.19, 2.49, 0.5], [-0.08, 2.45, 0.55], [0.03, 2.4, 0.62]],
    row(2.2, -0.24, 0.08, 0.28, 0.5), row(1.95, -0.19, 0.09, 0.27, 0.46), row(1.72, -0.13, 0.08, 0.28, 0.42), [[-0.09, 1.6, 0.3], [-0.04, 1.5, 0.33], [0.01, 1.43, 0.36], [0.05, 1.33, 0.39]],
  ], { nu: 84, nv: 100, thick: 0.02, body: y.field, gap: 0.014, side: 1, hem: 1.05, fold: soft });
  return union(0.008, behind, over);
}

/** All of it, cut level a finger under the top of the plinth. */
export const ground = (...a) => intersect(union(...a), plane([0, -0.015, 0], [0, -1, 0]));

/** Marble wants more flesh than bronze: the whole beast a finger thicker, the gaskins full. */
export function marble(h) {
  const legs = ['L', 'R'].map((k) => { const q = h.o.hind[k]; return [cone(V.lerp(q.T, q.C, -0.05), V.lerp(q.T, q.C, 0.62), 0.098 * S, 0.05 * S), 0.07]; });
  h.flesh = offset(add(h.flesh, [...legs, [offset(h.trunk, 0.018 * S), 0.05]]), 0.01);
  return h;
}

export function build() {
  const h = marble(horse(pose())), y = youth(), hv = hooves(h, { shod: false });
  const beast = add(skin(h, { veins: 0.3, folds: 0.4 }), [...Object.values(hv).map((v) => [v.field, 0.008]), [mane(h), 0.012], [tail(), 0.016]]);
  return ground(0.004, beast, y.field, chlamys(y), cuirass([-0.68, 0, -0.15], [-0.86, 0, -0.5], 1.22), pillar([D, 0, 0.17], { w: 0.46, d: 0.42, h: 1.36, stub: 0.12 }));
}
