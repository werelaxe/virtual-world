/**
 * The monument to Catherine II before the Alexandrinsky Theatre (M. Mikeshin, M. Opekushin, M. Chizhov, 1873) in clay: the empress and the
 * nine men and one woman of her reign. Their places and joints are measured on photographs (catherine/poses.js), the clothes, wigs and
 * faces come from lib/court.js, each head with its own measures.
 *
 *   node scripts/monuments/catherine/cast.mjs potemkin --png=.shots/x.png --photo=m126,560,680,1000,1700
 *   node scripts/monuments/catherine/bake.mjs potemkin
 */
import { POSES, SCALE, RING } from './catherine/poses.js';
import * as K from './lib/court.js';
import { mark } from '../chariots/lib/keep.js';
import { dashkova, empress } from './lib/gown.js';
import { bracket, cartouche, swag } from './lib/ornament.js';

const { V, M3, sphere, cone, torus, box, union, add, hash, noise3, smoothstep, ellipsoid, limb, D } = K, both = (fn) => [fn(1), fn(-1)];

/** The bench of the ring, for cloth to lie on. */
const bench = (() => { const f = (x, y, z) => Math.max(Math.hypot(x, z) - RING.bench, y - RING.seat); f.b = [-2, -1, -2, 2, RING.seat, 2]; f.slack = 0; return f; })();
/** The skirts of the coat of a sitting man, one side: out of the waist, over the hip, on to the bench and over its edge. `e` moves the hem ([out, up, forward]), `f` the front corner. */
function skirtsOf(S, s, { e = [0, 0, 0], f = [0, 0, 0], waist = 0.1, seed = 1, n = 4, amp = 0.022, braid = 1, over = 0.3 } = {}) {
  const p = (a, b, c) => V.add(S.P, V.add(V.mul(S.Px, a * s), V.add([0, b, 0], V.mul(S.Pz, c)))), rows = [
    [p(0.095, waist, 0.125), p(0.165, waist, 0.055), p(0.172, waist, -0.03), p(0.11, waist, -0.105), p(0.02, waist, -0.135)],
    [p(0.15, 0.015, 0.13), p(0.2, -0.005, 0.07), p(0.215, -0.01, -0.02), p(0.15, 0.0, -0.13), p(0.02, 0.0, -0.165)],
    [p(0.205 + f[0] * 0.5, -0.075 + f[1] * 0.3, 0.145 + f[2] * 0.5), p(0.235 + e[0] * 0.4, -0.085, 0.09), p(0.265 + e[0] * 0.5, -0.085, -0.01), p(0.19, -0.085, -0.14), p(0.03, -0.085, -0.175)],
    [p(0.235 + f[0], -0.08 - over * 0.55 + f[1], 0.165 + f[2]), p(0.275 + e[0] * 0.8, -0.08 - over * 0.5 + e[1], 0.12 + e[2]), p(0.32 + e[0], -0.09 - over * 0.2 + e[1] * 0.5, 0.0), p(0.21 + e[0] * 0.5, -0.088, -0.14), p(0.04, -0.088, -0.18)],
    [p(0.25 + f[0] * 1.3, -0.08 - over + f[1] * 1.4, 0.16 + f[2] * 1.2), p(0.3 + e[0], -0.08 - over * 0.95 + e[1] * 1.3, 0.125 + e[2] * 1.2), p(0.36 + e[0] * 1.2, -0.09 - over * 0.42 + e[1] * 0.7, 0.02), p(0.23 + e[0] * 0.6, -0.09, -0.135), p(0.05, -0.09, -0.185)]];
  return K.tails(rows, { body: union(0.02, S.body, bench), side: -s, seed, n, amp, braid });
}
/** A heap of cloth or a cloak hanging from a line of points to another. */
export function hang(rows, { n = 6, amp = 0.028, seed = 1, body = null, gap = 0.02, side = 1, thick = 0.016, start = 0.3, nu = 90, nv = 70, keen = 1.6, drift = 0.25, hold = null } = {}) {
  return K.sheet(rows, { nu, nv, thick, body, gap, side, hold, hem: 1.25, fold: (u, v) => { const q = u * n + drift * Math.sin(v * 3 + seed) + 0.3 * Math.sin(u * 7 + seed * 2); return amp * (2 * K.fold(q, keen) * (0.55 + 0.75 * hash(seed, Math.floor(q))) - 0.85) * (start + (1 - start) * smoothstep(0, 0.6, v)); } });
}
const baton = (a, b, r = 0.0165) => { const u = V.norm(V.sub(b, a)), R = M3.alongY(u), L = V.dist(a, b); return add(cone(a, b, r), [...[0.02, 0.05, L - 0.05, L - 0.02].map((t) => [torus(V.mad(a, u, t), r, r * 0.3, R), 0.002]), [sphere(a, r * 1.1), 0.002], [sphere(b, r * 1.1), 0.002], ...Array.from({ length: 5 }, (_, i) => [ellipsoid(V.add(V.mad(a, u, L * (0.2 + 0.15 * i)), M3.apply(R, [0, 0, r * 0.8])), [r * 0.55, r * 0.9, r * 0.5], R), 0.002])]); };
/** The figure with what he holds; marks the places that stay dense when the cast is thinned. */
function finish(S, more, name) { const w = S.S.wr; mark('head', S.at, 0.16); for (const q of ['L', 'R']) mark('hand' + q, V.mad(w[q], V.norm(V.sub(w[q], S.S.el[q])), 0.07), 0.1); void name; return add(S.field, more.filter(Boolean)); }

/* ------------------------------------------------------------------------------------------------ Potemkin */

/** Prince Grigory Potemkin: his own hair brushed up from the brow, a full proud face turned up to Suvorov, the foot on a turban. */
function potemkin() {
  const R = K.rig(POSES.potemkin, { seat: 0.645, wide: 0.166, set: { SL: [0.284, 1.158, 0.776], SR: [-0.04, 1.142, 0.868], AR: [0.045, 0.225, 1.145], TR: [0.0, 0.16, 1.3] } });
  const hair = union(0.004, K.drawn({ top: 0.019, side: 0.0085, back: 0.012, line: 0.079, rise: 0.008, n: 30, deep: 0.0034, seed: 3, temple: 0.034 }),
    // the wave that stands over the brow and rolls back, thick locks over the temples, a curl before the ear
    K.strands([[[[-32, 40, 0.0, 0.8], [-27, 62, 0.02, 1.25], [-40, 86, 0.018, 1.2], [-120, 72, 0.004, 0.9]], 0.0165, { strands: 3, wave: 0.2 }], [[[-9, 41, 0.0, 0.8], [-5, 62, 0.028, 1.35], [-10, 86, 0.024, 1.3], [180, 66, 0.004, 1]], 0.018, { strands: 3, phase: 1 }], [[[15, 41, 0.0, 0.8], [17, 62, 0.027, 1.35], [40, 84, 0.021, 1.2], [140, 66, 0.004, 1]], 0.0175, { strands: 3, phase: 2 }], [[[38, 36, -0.002, 0.8], [42, 57, 0.017, 1.15], [80, 72, 0.012, 1.1], [130, 50, 0.002, 0.9]], 0.0165, { strands: 3, phase: 3 }],
      ...both((s) => [[[54 * s, 27, -0.003, 0.7], [68 * s, 40, 0.009, 1.1], [96 * s, 46, 0.009, 1.1], [130 * s, 24, 0.003, 0.9]], 0.0155, { strands: 3, wave: 0.25, phase: s }]), ...both((s) => [[[62 * s, 12, -0.002, 0.7], [79 * s, 24, 0.009, 1.1], [104 * s, 22, 0.01, 1.1], [138 * s, 0, 0.003, 0.9]], 0.0155, { strands: 3, wave: 0.25, phase: 2 + s }]), ...both((s) => [[[104 * s, 6, 0.006, 1], [124 * s, -8, 0.008, 1.1], [150 * s, -26, 0.004, 0.9]], 0.0155, { strands: 3, phase: s * 2 }])]),
    ...both((s) => K.curlRoll(s, -0.014, -0.014, { r: 0.0215, len: 0.05, x: 0.0925 })), K.queue({ len: 0.13, r: 0.018 }));
  const S = K.courtier({
    R, fat: 0.95, seed: 2, coat: { open: [0.1, 0.085, 0.05], braid: 1, collar: 0.05 }, sash: { from: 'R', w: 0.092 }, jabot: { len: 0.17, w: 0.04, deep: 0.02 },
    stars: [[0.112, 0.42, 0.044, 0], [0.108, 0.33, 0.044, 1], [0.112, 0.235, 0.046, 0], [-0.005, 0.225, 0.034, 0]],
    hands: { L: { dir: [-0.86, -0.3, 0.34], back: [0.05, 0.9, 0.42], kind: { curl: [[24, 30, 16], [28, 34, 18], [32, 36, 20], [36, 38, 22]], thumb: [[0.7, 0.68, -0.25], [0.4, 0.88, -0.25], [0.25, 0.94, -0.2]] } }, R: { dir: [0.35, -0.86, 0.38], back: [-0.1, 0.35, 0.9], kind: { curl: [[26, 28, 14], [30, 34, 16], [36, 36, 18], [40, 38, 20]], thumb: [[0.6, 0.75, -0.25], [0.35, 0.9, -0.25], [0.2, 0.95, -0.2]] } } },
    head: { yaw: 38, pitch: 12, roll: 3, size: 1.04, hair, face: { width: 1.13, jaw: 1.17, taper: 1.22, cheek: 0.0105, bone: 0.001, chin: 0.0062, under: 0.017, age: 0.4, high: { crown: 0.125, brow: 0.024, eye: 0.0045, nose: -0.046, mouth: -0.0645, chin: -0.114 }, eye: { gap: 0.032, w: 0.0185, open: 0.0132, lid: 0.0036, fold: 0.0026, pupil: 0.0034 }, brow: { edge: 0.85, arch: 0.0062, deep: 0.0135, out: 0.006 }, nose: { root: 0.013, tip: 0.0282, hump: 0.0016, bridge: 0.0076, ball: 0.0104, wings: 0.0178 }, mouth: { w: 0.0215, upper: 0.0068, lower: 0.0102, full: 0.0062, smile: 0.0026, part: 0.002 } } },
  });
  const c = [0.012, 0.078, 1.235];
  // the turban: a bolster wound round and round, creased, with the end of the cloth and a tassel of beads
  const ball = ellipsoid(c, [0.118, 0.079, 0.112]), wound = K.grown(ball, (x, y, z) => { const p = [x - c[0], y - c[1], z - c[2]], q = 0.5 * p[0] + 0.62 * p[1] - 0.5 * p[2], a = Math.atan2(p[0] + p[2], p[1]); return 0.012 * K.fold(q * 17 + 0.35 * Math.sin(a * 2) + noise3(x * 9, y * 9, z * 9) * 0.5, 1.5); }, 0.014);
  const beads = union(0.001, ...Array.from({ length: 26 }, (_, i) => { const t = i / 25, k = i % 2; return sphere(V.add(c, [0.03 + 0.06 * t + 0.008 * k, -0.03 + 0.055 * t - 0.01 * k, 0.103 - 0.03 * t]), 0.0085); }));
  return finish(S, [[skirtsOf(S, -1, { seed: 2, e: [0.02, 0.02, 0.0], over: 0.26, amp: 0.028 }), 0.004], [skirtsOf(S, 1, { seed: 5, over: 0.2, e: [-0.02, 0.03, 0] }), 0.004], [wound, 0.004], [beads, 0.002]]);
}

/* ------------------------------------------------------------------------------------------------ Suvorov */

/** Prince Alexander Suvorov: gaunt, bent down to Potemkin, a foot on the scroll of the bracket, the hand on his sword. */
function suvorov() {
  const R = K.rig(POSES.suvorov, { loose: 0.05, wide: 0.168, set: { N: [0.045, 1.36, 1.0], SL: [0.17, 1.255, 1.105], SR: [-0.02, 1.265, 0.845], WL: [0.31, 0.79, 1.28], EL: [0.34, 1.02, 1.2], P: [0.09, 0.93, 1.12], HL: [0.15, 0.9, 1.19], HR: [0.03, 0.9, 1.05], KL: [0.1, 0.52, 1.24], AL: [0.15, 0.1, 1.12], TL: [0.05, 0.03, 1.25], KR: [-0.2, 0.62, 1.3], AR: [0.1, 0.4, 0.96], TR: [0.2, 0.2, 0.88] }, level: { R: 0 } });
  const hair = union(0.003, K.drawn({ top: 0.004, side: -0.003, line: 0.09, n: 30, deep: 0.0036, seed: 7, temple: 0.036 }),
    // the tuft over the bald brow, short locks waved back over the ears
    K.strands([[[[-14, 54, -0.002, 0.8], [-6, 64, 0.011, 1.2], [10, 60, 0.018, 1.2], [16, 48, 0.012, 0.8]], 0.0125, { strands: 3, phase: 1 }], [[[6, 60, -0.002, 0.8], [14, 72, 0.014, 1.1], [2, 64, 0.022, 1.1], [-8, 52, 0.013, 0.7]], 0.012, { strands: 3, phase: 2 }], [[[-26, 60, -0.002, 0.8], [-24, 74, 0.01, 1], [-6, 80, 0.013, 1], [8, 74, 0.009, 0.8]], 0.011, { strands: 3 }],
      ...both((s) => [[[44 * s, 40, -0.003, 0.7], [66 * s, 44, 0.005, 1], [96 * s, 40, 0.006, 1], [124 * s, 26, 0.002, 0.8]], 0.013, { strands: 3, wave: 0.3, phase: 1.5 * s }]), ...both((s) => [[[60 * s, 24, -0.003, 0.7], [78 * s, 28, 0.005, 1], [104 * s, 22, 0.006, 1], [130 * s, 6, 0.002, 0.8]], 0.013, { strands: 3, wave: 0.3, phase: 2.5 * s }]), ...both((s) => [[[66 * s, 12, -0.003, 0.7], [82 * s, 10, 0.006, 1], [92 * s, -4, 0.01, 1], [82 * s, -14, 0.007, 0.6]], 0.0115, { strands: 3, wave: 0.3, phase: s }]), ...both((s) => [[[92 * s, 10, 0.0, 0.7], [108 * s, 4, 0.008, 1], [112 * s, -12, 0.01, 1], [100 * s, -22, 0.007, 0.7]], 0.012, { strands: 3, wave: 0.3, phase: 2 * s }])]),
    K.queue({ len: 0.12, r: 0.0125 }));
  const S = K.courtier({
    R, fat: -0.7, seed: 4, feet: 'boots', coat: { open: [0.115, 0.085, 0.055], braid: 1, collar: 0.05, fall: true }, vest: { low: -0.05, flap: 0.1 }, sash: { from: 'R', w: 0.092, end: 0.09, folds: 2.4, deep: 0.009, front: [[-0.13, 0.53, -0.02], [-0.15, 0.47, 0.07], [-0.15, 0.36, 0.15], [-0.125, 0.23, 0.2], [-0.05, 0.13, 0.21], [0.06, 0.085, 0.18], [0.14, 0.085, 0.09], [0.18, 0.09, -0.02]] }, footUp: { R: [-0.5, 0.2, -0.8] }, jabot: { len: 0.13, w: 0.028 },
    stars: [[0.115, 0.42, 0.04, 1], [0.12, 0.325, 0.042, 1], [0.13, 0.23, 0.042, 0]],
    hands: { L: { dir: [0.08, -0.97, 0.1], back: [0.85, 0, 0.35], kind: 'grip' }, R: { dir: [-0.28, -0.75, 0.6], back: [-0.15, 0.6, 0.75], kind: { curl: [[16, 24, 12], [22, 28, 14], [28, 30, 16], [32, 32, 18]], thumb: [[0.8, 0.55, -0.2], [0.6, 0.78, -0.2], [0.45, 0.88, -0.2]] } } },
    head: { yaw: -52, pitch: -27, roll: 0, shift: [-0.02, -0.042, 0.0], hair, face: { width: 0.92, jaw: 0.94, taper: 0.88, cheek: -0.0018, bone: 0.0052, chin: 0.0085, under: 0, age: 0.95, high: { crown: 0.13, brow: 0.0245, eye: 0.0045, nose: -0.05, mouth: -0.071, chin: -0.1175 }, eye: { gap: 0.0298, w: 0.0155, open: 0.0078, lid: 0.0024, fold: 0.0026, pupil: 0.0022 }, brow: { edge: 0.95, arch: 0.005, deep: 0.0142, out: 0.0066 }, nose: { root: 0.0125, tip: 0.0288, hump: 0.0026, bridge: 0.006, ball: 0.0082, wings: 0.0152 }, mouth: { w: 0.0215, upper: 0.0045, lower: 0.0062, full: 0.0028, smile: -0.0016, part: 0.0022 } } },
  });
  const g = K.grip(R.wr.L, [0.08, -0.97, 0.1], [0.85, 0, 0.35], 'L'), tip = [0.215, 0.004, 1.3], hilt = V.mad(g.c, [0, 1, 0], 0.03), blade = V.norm(V.sub(tip, hilt)), guard = V.mad(hilt, blade, 0.085);
  const sword = union(0.002, limb([[...V.mad(hilt, blade, -0.045), 0.0095], [...hilt, 0.0105], [...guard, 0.009]]), sphere(V.mad(hilt, blade, -0.055), 0.0165), ellipsoid(guard, [0.036, 0.007, 0.024], M3.alongY(blade)), limb([[...V.mad(guard, [0.5, 0, 0.8], 0.034), 0.0055], [...V.add(V.mad(hilt, blade, 0.02), V.mul([0.5, 0, 0.8], 0.05)), 0.005], [...V.mad(hilt, blade, -0.05), 0.005]]), cone(guard, tip, 0.0105, 0.006));
  const q = (a, b, c) => V.add(R.P, V.add(V.mul(R.Px, a), V.add([0, b, 0], V.mul(R.Pz, c))));
  // the skirts of the coat: open in front, hanging behind both legs
  const tail = (s, e = 0, f = 0) => K.tails([[q(0.1 * s, 0.1, 0.12 - f), q(0.17 * s, 0.1, 0.03 - f * 0.4), q(0.13 * s, 0.1, -0.09), q(0.015 * s, 0.1, -0.13)], [q(0.15 * s, -0.06, 0.12 - f), q(0.205 * s, -0.06, 0.02 - f * 0.4), q(0.17 * s, -0.06, -0.12), q(0.02 * s, -0.06, -0.16)], [q((0.16 + e) * s, -0.24, 0.09 - f), q((0.22 + e) * s, -0.24, 0.0 - f * 0.4), q(0.19 * s, -0.24, -0.13), q(0.02 * s, -0.24, -0.18)], [q((0.17 + e) * s, -0.4, 0.06 - f), q((0.235 + e) * s, -0.41, -0.02 - f * 0.4), q(0.2 * s, -0.42, -0.14), q(0.02 * s, -0.42, -0.18)]], { body: S.body, side: -s, seed: 3 + s, n: 3, amp: 0.024 });
  // the cloak on his shoulders, thrown back over the bracket
  const w = (a, b, c) => V.add(R.N, V.add(V.mul(R.Sx, a), V.add([0, b, 0], V.mul(R.Cz, c))));
  const cloak = hang([[w(-0.15, 0.01, 0.06), w(-0.19, 0.0, -0.06), w(-0.07, 0.045, -0.1), w(0.07, 0.045, -0.1), w(0.17, 0.02, -0.07)], [w(-0.24, -0.16, 0.0), w(-0.26, -0.16, -0.1), w(-0.1, -0.12, -0.16), w(0.08, -0.12, -0.16), w(0.16, -0.14, -0.13)], [w(-0.3, -0.45, 0.0), w(-0.28, -0.45, -0.11), w(-0.12, -0.45, -0.17), w(0.06, -0.45, -0.17), w(0.16, -0.45, -0.13)], [w(-0.3, -0.75, 0.05), w(-0.27, -0.76, -0.08), w(-0.12, -0.78, -0.16), w(0.08, -0.8, -0.16), w(0.2, -0.8, -0.1)], [w(-0.26, -0.95, 0.1), w(-0.24, -1.0, -0.04), w(-0.1, -1.08, -0.12), w(0.1, -1.18, -0.1), w(0.22, -1.2, -0.04)]], { body: S.body, seed: 2, n: 6, amp: 0.03, side: -1 });
  return finish(S, [[tail(1, -0.03), 0.004], [tail(-1, 0.03, 0.12), 0.004], [cloak, 0.004], [sword, 0.002]]);
}

/* ------------------------------------------------------------------------------------------------ Rumyantsev */

/** Count Pyotr Rumyantsev-Zadunaisky: stout, a double chin and a small turned-up nose, the marshal's baton stood on the thigh, the hand on his hat. */
function rumyantsev() {
  const wl = [0.2, 0.965, 1.18], R = K.rig(POSES.rumyantsev, { seat: 0.645, wide: 0.17, set: { SL: [0.18, 1.19, 1.0], SR: [-0.153, 1.094, 1.075], WL: wl, EL: [0.36, 0.92, 0.98], WR: [-0.29, 0.69, 1.06], ER: [-0.33, 0.84, 0.86] } });
  const hair = union(0.004, K.drawn({ top: 0.012, side: 0.009, back: 0.012, line: 0.083, n: 34, deep: 0.0044, seed: 11, temple: 0.036 }), K.rolls([[0.003, -0.018, 0.019, 0.056, 0.0935], [-0.037, -0.03, 0.019, 0.054, 0.091]]), K.queue({ len: 0.15, r: 0.018, bow: 1 }));
  const S = K.courtier({
    R, fat: 1.35, seed: 3, coat: { open: [0.125, 0.095, 0.055], braid: 1 }, sash: { from: 'R', w: 0.1, end: 0.17, front: [[-0.12, 0.53, -0.02], [-0.108, 0.49, 0.08], [-0.075, 0.4, 0.17], [-0.01, 0.315, 0.2], [0.08, 0.255, 0.19], [0.15, 0.215, 0.1], [0.178, 0.19, 0.0]] }, jabot: { len: 0.17, w: 0.042, deep: 0.022 }, stars: [[0.118, 0.41, 0.043, 0], [0.122, 0.315, 0.043, 0]],
    hands: { L: { dir: [-0.88, 0.05, 0.42], back: [0.42, 0.1, 0.88], kind: 'grip' }, R: { dir: [-0.25, -0.35, 0.9], back: [-0.2, 0.92, 0.3], kind: { curl: [[18, 26, 14], [22, 28, 14], [26, 30, 16], [30, 32, 18]], thumb: [[0.8, 0.5, -0.25], [0.6, 0.75, -0.25], [0.45, 0.85, -0.2]] } } },
    head: { yaw: 76, pitch: 13, roll: 0, size: 1.05, hair, face: { width: 1.1, jaw: 1.2, taper: 1.3, cheek: 0.0115, bone: 0, chin: 0.005, under: 0.024, age: 0.45, high: { crown: 0.124, brow: 0.0225, eye: 0.004, nose: -0.042, mouth: -0.0615, chin: -0.109 }, eye: { gap: 0.0325, w: 0.0168, open: 0.0112, lid: 0.0032, fold: 0.0026, pupil: 0.0032 }, brow: { edge: 0.7, arch: 0.0058, deep: 0.0118, out: 0.0046 }, nose: { root: 0.0105, tip: 0.0272, hump: -0.0008, bridge: 0.0078, ball: 0.0114, wings: 0.0182, up: 0.004 }, mouth: { w: 0.0205, upper: 0.0064, lower: 0.0094, full: 0.006, smile: -0.0004, part: 0.002 } } },
  });
  const g = K.grip(R.wr.L, [-0.88, 0.05, 0.42], [0.42, 0.1, 0.88], 'L'), foot = [0.215, 0.62, 1.24], top = V.mad(g.c, V.norm(V.sub(g.c, foot)), 0.042), u = V.norm(V.sub(top, foot)), q = M3.alongY(u), L = V.dist(top, foot);
  // the baton: a rod wound with a relief of leaves
  const rod = K.grown(cone(foot, top, 0.0205), (x, y, z) => { const p = V.sub([x, y, z], foot), t = V.dot(p, u), a = Math.atan2(V.dot(p, [q[0], q[3], q[6]]), V.dot(p, [q[2], q[5], q[8]])); return t > 0.03 && t < L - 0.03 ? 0.004 * K.fold(a * 0.48 + t * 13, 1.6) * K.fold(-a * 0.48 + t * 13, 1.6) : 0.0025; }, 0.006), staff = union(0.002, rod, ...[0.0, 0.03, L * 0.5, L - 0.03, L].map((t) => torus(V.mad(foot, u, t), 0.0205, 0.0055, q)), ellipsoid(V.mad(foot, u, L + 0.012), [0.017, 0.017, 0.017], q));
  const sh = R.sh.R, ep = union(0.003, ...Array.from({ length: 9 }, (_, i) => { const a = (i / 8 - 0.5) * 2.4, o = V.norm(V.add(V.mul(R.Sx, -Math.cos(a)), V.mul(R.Cz, Math.sin(a)))); return limb([[...V.add(V.mad(sh, R.up, 0.068), V.mul(o, 0.01)), 0.011], [...V.add(V.mad(sh, R.up, 0.054), V.mul(o, 0.058)), 0.0105], [...V.add(V.mad(sh, R.up, 0.018), V.mul(o, 0.078)), 0.009]]); }), limb([[...V.mad(sh, R.up, 0.07), 0.013], [...V.lerp(V.mad(sh, R.up, 0.074), V.mad(R.N, R.up, 0.03), 0.5), 0.012]]));
  return finish(S, [[skirtsOf(S, 1, { seed: 6, e: [0.03, 0.0, 0.0], f: [0.02, 0, -0.02], over: 0.36, amp: 0.03 }), 0.004], [skirtsOf(S, -1, { seed: 3, e: [0.03, 0.02, 0], over: 0.26, amp: 0.028 }), 0.004], [staff, 0.002], [ep, 0.004], [K.tricorne([-0.345, 0.64, 1.16], M3.mul(M3.euler(35, 14, 8), M3.rotX(0)), 0.95), 0.003]]);
}

/* ------------------------------------------------------------------------------------------------ Bezborodko */

/** Prince Alexander Bezborodko: heavy, thick-lipped, his own waved hair; he leans to Betskoy and points on the plan with a pencil. */
function bezborodko() {
  const R = K.rig(POSES.bezborodko, { seat: 0.625, set: { N: [0.05, 1.05, 1.04], WR: [0.2, 0.74, 1.22], ER: [-0.06, 0.8, 1.25], WL: [0.34, 0.72, 0.95], EL: [0.34, 0.86, 0.78], KL: [0.2, 0.62, 1.2], AL: [0.26, 0.11, 1.09], TL: [0.33, 0.03, 1.24] } });
  const hair = union(0.004, K.drawn({ top: 0.012, side: 0.004, line: 0.082, n: 26, deep: 0.0046, seed: 13, temple: 0.034 }), K.strands([
    ...both((s) => [[[20 * s, 45, -0.002, 0.8], [30 * s, 62, 0.012, 1.2], [60 * s, 72, 0.012, 1.2], [140 * s, 60, 0.004, 0.9]], 0.0165, { strands: 3, wave: 0.35, phase: s }]), ...both((s) => [[[48 * s, 32, -0.002, 0.8], [62 * s, 46, 0.011, 1.2], [92 * s, 48, 0.011, 1.2], [140 * s, 30, 0.004, 0.9]], 0.0165, { strands: 3, wave: 0.35, phase: 2 * s }]), ...both((s) => [[[60 * s, 14, -0.002, 0.8], [78 * s, 26, 0.011, 1.2], [106 * s, 24, 0.012, 1.2], [146 * s, 6, 0.006, 0.9]], 0.0165, { strands: 3, wave: 0.35, phase: 3 * s }]),
    ...both((s) => [[[84 * s, 6, 0.004, 0.9], [98 * s, -6, 0.014, 1.2], [92 * s, -22, 0.016, 1.1], [80 * s, -26, 0.012, 0.7]], 0.0165, { strands: 3, wave: 0.3, phase: s }]), ...both((s) => [[[112 * s, 0, 0.004, 0.9], [126 * s, -16, 0.014, 1.2], [118 * s, -34, 0.014, 1.1], [104 * s, -36, 0.01, 0.7]], 0.0165, { strands: 3, wave: 0.3, phase: 2 * s }]), ...both((s) => [[[146 * s, -2, 0.004, 0.9], [156 * s, -20, 0.012, 1.2], [148 * s, -38, 0.014, 1.1], [134 * s, -44, 0.01, 0.7]], 0.0165, { strands: 3, wave: 0.3, phase: 3 * s }])]));
  const S = K.courtier({
    R, fat: 0.95, seed: 5, coat: { open: [0.115, 0.08, 0.05], braid: 0.9 }, sash: { from: 'R', w: 0.11 }, jabot: { len: 0.14, w: 0.036 }, stars: [[0.115, 0.36, 0.042, 0], [0.115, 0.265, 0.04, 1]],
    hands: { R: { dir: [0.72, -0.4, 0.42], back: [-0.35, 0.72, 0.6], kind: { curl: [[14, 20, 10], [40, 52, 24], [46, 56, 28], [50, 58, 30]], thumb: [[0.7, 0.62, -0.35], [0.35, 0.86, -0.35], [0.1, 0.94, -0.3]] } }, L: { dir: [0.3, -0.45, 0.84], back: [0.1, 0.9, 0.42], kind: 'rest' } },
    head: { yaw: 68, pitch: -10, roll: 0, hair, face: { width: 1.11, jaw: 1.23, taper: 1.3, cheek: 0.0105, bone: 0, chin: 0.004, under: 0.02, age: 0.7, high: { crown: 0.124, brow: 0.0235, eye: 0.004, nose: -0.047, mouth: -0.0675, chin: -0.114 }, eye: { gap: 0.0325, w: 0.0165, open: 0.0085, lid: 0.0036, fold: 0.0032, pupil: 0.0026 }, brow: { edge: 0.75, arch: 0.0044, deep: 0.0124, out: 0.0052 }, nose: { root: 0.012, tip: 0.0282, hump: 0.0006, bridge: 0.0086, ball: 0.0122, wings: 0.0192 }, mouth: { w: 0.024, upper: 0.0082, lower: 0.012, full: 0.0078, smile: -0.0014, part: 0.0024 } } },
  });
  const g = V.add(R.wr.R, [0.085, -0.03, 0.035]);
  return finish(S, [[skirtsOf(S, 1, { seed: 2, e: [0.0, 0.03, -0.02], over: 0.24 }), 0.004], [skirtsOf(S, -1, { seed: 8, e: [0.05, 0.03, -0.03], f: [0.03, 0.03, -0.03], over: 0.38, amp: 0.034 }), 0.004], [cone(V.add(g, [-0.03, 0.05, -0.012]), V.add(g, [0.055, -0.05, 0.03]), 0.0048, 0.003), 0.002]]);
}

/* ------------------------------------------------------------------------------------------------ Betskoy */

/** Ivan Betskoy: old, a long face under a high smooth wig; the plan of the Foundling Hospital lies over his knees and his neighbour's. */
function betskoy() {
  const R = K.rig(POSES.betskoy, { seat: 0.625, set: { N: [-0.03, 1.11, 1.0], WR: [-0.2, 0.735, 1.16], ER: [-0.29, 0.84, 0.95], WL: [0.31, 0.71, 1.07], EL: [0.25, 0.83, 0.9], KR: [-0.12, 0.55, 1.2], KL: [0.12, 0.5, 1.2], AR: [-0.05, 0.095, 1.12], TR: [-0.02, 0.045, 1.3], AL: [0.03, 0.11, 1.0], TL: [0.09, 0.045, 1.12] } });
  const hair = union(0.004, K.drawn({ top: 0.024, side: 0.006, line: 0.084, rise: 0.012, back: 0.006, n: 44, deep: 0.0028, seed: 17, temple: 0.03 }), K.rolls([[0.03, -0.024, 0.0155, 0.048, 0.092], [-0.002, -0.026, 0.0155, 0.05, 0.09], [-0.034, -0.032, 0.0155, 0.05, 0.086]]), K.queue({ len: 0.19, r: 0.017 }));
  const S = K.courtier({
    R, fat: 0.35, seed: 6, coat: { open: [0.12, 0.085, 0.05], braid: 1 }, sash: { from: 'R', w: 0.1 }, jabot: { len: 0.2, w: 0.036, deep: 0.022, rows: 6 }, stars: [[0.11, 0.4, 0.04, 0], [0.112, 0.31, 0.04, 1], [-0.02, 0.2, 0.026, 0]],
    hands: { R: { dir: [0.4, -0.5, 0.77], back: [-0.4, 0.7, 0.6], kind: { curl: [[6, 8, 4], [44, 56, 26], [50, 60, 30], [54, 62, 32]], thumb: [[0.75, 0.55, -0.3], [0.45, 0.8, -0.3], [0.2, 0.92, -0.25]] } }, L: { dir: [-0.35, -0.4, 0.84], back: [0.1, 0.9, 0.42], kind: { curl: [[22, 30, 16], [24, 32, 16], [26, 34, 18], [28, 36, 20]], thumb: [[0.75, 0.6, -0.3], [0.5, 0.8, -0.3], [0.35, 0.88, -0.3]] } } },
    head: { yaw: -6, pitch: -24, roll: -2, hair, face: { width: 0.97, jaw: 0.98, taper: 0.98, cheek: -0.0004, bone: 0.0046, chin: 0.0062, under: 0.009, age: 1, high: { crown: 0.127, brow: 0.0245, eye: 0.0045, nose: -0.051, mouth: -0.0715, chin: -0.1185 }, eye: { gap: 0.0305, w: 0.016, open: 0.0082, lid: 0.0034, fold: 0.0034, pupil: 0.0026 }, brow: { edge: 0.85, arch: 0.0056, deep: 0.0136, out: 0.0056 }, nose: { root: 0.0138, tip: 0.0305, hump: 0.0032, bridge: 0.0068, ball: 0.0092, wings: 0.016 }, mouth: { w: 0.0225, upper: 0.0044, lower: 0.0066, full: 0.003, smile: 0.0006, part: 0.0022 } } },
  });
  // the plan: a stiff sheet over both laps, its front edge curling down, its left end rolled; walls and wings of the house engraved
  const w = (u, v) => { const x = -0.46 + 0.6 * u, z = 0.985 + 0.36 * v + 0.05 * u; return [x, 0.712 + 0.016 * Math.sin(u * 5) - 0.36 * (z - 0.985) - 0.06 * smoothstep(0.62, 1, v) ** 1.5 * (0.5 + 0.9 * u), z]; };
  const plan = K.sheet(Array.from({ length: 7 }, (_, j) => Array.from({ length: 9 }, (_, i) => w(i / 8, j / 6))), { nu: 70, nv: 44, thick: 0.0125, side: -1, hem: 1.1 }), lines = []; for (const [a, b] of [[[0.3, 0.2], [0.62, 0.2]], [[0.3, 0.2], [0.3, 0.56]], [[0.62, 0.2], [0.62, 0.56]], [[0.3, 0.56], [0.42, 0.56]], [[0.5, 0.56], [0.62, 0.56]], [[0.4, 0.3], [0.52, 0.3]], [[0.4, 0.3], [0.4, 0.46]], [[0.52, 0.3], [0.52, 0.46]], [[0.72, 0.24], [0.88, 0.24]], [[0.72, 0.32], [0.88, 0.32]], [[0.72, 0.4], [0.84, 0.4]]]) lines.push(cone(V.add(plan.at(...a), [0, 0.0062, 0]), V.add(plan.at(...b), [0, 0.0062, 0]), 0.0026));
  const rl = [0.36, 0.665, 1.13], rolls = union(0.002, K.roll(V.add(rl, [-0.09, 0, 0.055]), V.add(rl, [0.13, -0.01, -0.08]), 0.027), K.roll(V.add(rl, [-0.055, -0.045, 0.06]), V.add(rl, [0.13, -0.05, -0.05]), 0.022));
  return finish(S, [[skirtsOf(S, 1, { seed: 4, e: [0.02, 0.02, 0], over: 0.3, amp: 0.03 }), 0.004], [skirtsOf(S, -1, { seed: 9, e: [-0.02, 0.02, 0], over: 0.22, amp: 0.026 }), 0.004], [plan, 0.002], [union(0.001, ...lines), 0.001], [rolls, 0.003]]);
}

/* ------------------------------------------------------------------------------------------------ Chichagov */

/** Admiral Vasily Chichagov: lean, a high brow; a spy-glass across the lap, the flag of a Swedish ship sliding out of his hand to the ground. */
function chichagov() {
  const R = K.rig(POSES.chichagov, { seat: 0.645, set: { WL: [0.05, 0.8, 1.02], EL: [0.24, 0.85, 0.87], WR: [-0.2, 0.7, 1.17], ER: [-0.33, 0.86, 1.02], KL: [0.13, 0.62, 1.18], KR: [-0.24, 0.58, 1.2], TL: [0.21, 0.04, 1.28] } });
  const hair = union(0.004, K.drawn({ top: 0.012, side: 0.004, line: 0.09, rise: 0.004, n: 32, deep: 0.004, seed: 19, temple: 0.034 }), K.strands(both((s) => [[[24 * s, 48, -0.002, 0.8], [40 * s, 58, 0.009, 1.2], [80 * s, 58, 0.01, 1.2], [140 * s, 40, 0.003, 0.9]], 0.016, { strands: 3, wave: 0.3, phase: s }]).concat(both((s) => [[[52 * s, 28, -0.002, 0.8], [72 * s, 34, 0.01, 1.2], [104 * s, 30, 0.01, 1.2], [146 * s, 12, 0.003, 0.9]], 0.016, { strands: 3, wave: 0.3, phase: 2 * s }]))), K.rolls([[-0.012, -0.022, 0.018, 0.06, 0.088]]), K.queue({ len: 0.2, r: 0.016 }));
  const S = K.courtier({
    R, fat: -0.2, seed: 7, coat: { open: [0.11, 0.08, 0.05], braid: 0.9 }, sash: { from: 'R', w: 0.11 }, jabot: { len: 0.15, w: 0.034 }, stars: [[0.112, 0.4, 0.042, 0], [0.116, 0.305, 0.042, 0]],
    hands: { L: { dir: [-0.85, -0.18, 0.44], back: [0.3, 0.55, 0.78], kind: { curl: [[22, 30, 16], [28, 36, 18], [34, 40, 20], [38, 42, 22]], thumb: [[0.7, 0.65, -0.3], [0.45, 0.85, -0.3], [0.3, 0.9, -0.3]] } }, R: { dir: [0.18, -0.9, 0.4], back: [-0.35, 0.3, 0.88], kind: { curl: [[26, 34, 18], [32, 38, 20], [36, 42, 22], [40, 44, 24]], thumb: [[0.7, 0.68, -0.3], [0.45, 0.85, -0.3], [0.3, 0.9, -0.3]] } } },
    head: { yaw: 60, pitch: -8, roll: 0, hair, face: { width: 0.94, jaw: 0.94, taper: 0.86, cheek: -0.0012, bone: 0.0056, chin: 0.0078, under: 0.002, age: 0.8, high: { crown: 0.131, brow: 0.0235, eye: 0.0035, nose: -0.049, mouth: -0.069, chin: -0.1165 }, eye: { gap: 0.0302, w: 0.0158, open: 0.0092, lid: 0.0028, fold: 0.0026, pupil: 0.0028 }, brow: { edge: 0.95, arch: 0.004, deep: 0.0138, out: 0.0062 }, nose: { root: 0.0128, tip: 0.0276, hump: 0.0012, bridge: 0.0064, ball: 0.0084, wings: 0.0156 }, mouth: { w: 0.0222, upper: 0.0046, lower: 0.007, full: 0.0034, smile: -0.0008, part: 0.0022 } } },
  });
  const a = [-0.06, 0.755, 1.06], b = [0.24, 0.745, 1.12], u = V.norm(V.sub(b, a)), sp = M3.alongY(u), glass = union(0.0015, cone(a, V.lerp(a, b, 0.5), 0.0145), cone(V.lerp(a, b, 0.48), b, 0.0185), ...[0, 0.24, 0.48, 0.97].map((t) => torus(V.lerp(a, b, t), t < 0.4 ? 0.015 : 0.0185, 0.0042, sp)));
  // the flag: gathered in the hand, over the bench edge, a heap on the ring
  const flag = hang([[[-0.19, 0.63, 1.215], [-0.165, 0.64, 1.24], [-0.135, 0.635, 1.23], [-0.125, 0.62, 1.2]], [[-0.17, 0.5, 1.19], [-0.13, 0.5, 1.225], [-0.08, 0.5, 1.2], [-0.075, 0.5, 1.15]], [[-0.15, 0.3, 1.16], [-0.1, 0.3, 1.21], [-0.03, 0.3, 1.18], [-0.01, 0.3, 1.12]], [[-0.13, 0.12, 1.15], [-0.07, 0.12, 1.215], [0.01, 0.12, 1.19], [0.04, 0.12, 1.12]], [[-0.13, 0.03, 1.16], [-0.05, 0.025, 1.25], [0.07, 0.025, 1.235], [0.11, 0.03, 1.13]]], { n: 3.4, amp: 0.03, seed: 4, side: -1, thick: 0.017, start: 0.5, drift: 0.7 });
  const chain = [[-0.2, 0.66, 1.24], [-0.24, 0.6, 1.25], [-0.25, 0.53, 1.27], [-0.21, 0.48, 1.285], [-0.16, 0.5, 1.29]], ch = [K.tube(K.spline(chain, 14).map((p, i) => [...p, 0.0075 + 0.0035 * (i % 2)]))];
  return finish(S, [[skirtsOf(S, 1, { seed: 2, e: [0.04, 0.02, 0.02], over: 0.34, amp: 0.032 }), 0.004], [skirtsOf(S, -1, { seed: 7, e: [0.0, 0.02, 0], over: 0.26, amp: 0.028 }), 0.004], [glass, 0.002], [flag, 0.004], [union(0.002, ...ch), 0.002]]);
}

/* ------------------------------------------------------------------------------------------------ Orlov */

/** Count Alexei Orlov-Chesmensky: broad, bold, a scar on the cheek, loose curls; a rolled chart under his fist, the foot on a pasha's horse-tail. */
function orlov() {
  const R = K.rig(POSES.orlov, { seat: 0.66, set: { N: [-0.05, 1.2, 0.89], WR: [-0.33, 1.25, 0.86], ER: [-0.45, 1.03, 0.74], WL: [0.24, 0.74, 1.02], EL: [0.23, 0.95, 0.86], KL: [-0.12, 0.58, 1.25], KR: [-0.42, 0.56, 1.12], AL: [-0.17, 0.16, 1.12], TL: [-0.12, 0.09, 1.29], AR: [-0.36, 0.1, 0.99], TR: [-0.46, 0.04, 1.12] } });
  const lock = (s, a, e, t, h) => [[[a * s, e, 0.0, 0.9], [(a + 12) * s, e + 12, 0.014, 1.2], [(a + 26) * s, e + 4, 0.02, 1.2], [(a + 24) * s, e - 14, 0.02, 1.1], [(a + 10) * s, e - 16, 0.014, 0.7]], 0.0155, { strands: 3, wave: 0.2, phase: t + (h || 0) }];
  const hair = union(0.004, K.drawn({ top: 0.012, side: 0.005, line: 0.081, n: 22, deep: 0.005, seed: 23, temple: 0.032 }), K.strands([...both((s) => lock(s, 14, 54, s)), ...both((s) => lock(s, 44, 40, 2 * s)), ...both((s) => lock(s, 58, 18, 3 * s)), ...both((s) => lock(s, 74, 0, 4 * s)), ...both((s) => lock(s, 82, 38, 5 * s)), ...both((s) => lock(s, 100, 14, 6 * s)), ...both((s) => lock(s, 112, -10, 7 * s)), ...both((s) => lock(s, 134, 30, 8 * s)), ...both((s) => lock(s, 142, 0, 9 * s)), ...both((s) => lock(s, 60, 66, 10 * s))]));
  const S = K.courtier({
    R, fat: 0.45, seed: 8, coat: { open: [0.12, 0.09, 0.05], braid: 1 }, sash: { from: 'R', w: 0.1 }, jabot: { len: 0.15, w: 0.034, deep: 0.022 }, stars: [[0.115, 0.38, 0.045, 0], [0.12, 0.285, 0.04, 1]],
    hands: { R: { dir: [0.45, -0.15, 0.88], back: [-0.1, 0.95, 0.2], kind: { curl: [[30, 40, 20], [34, 42, 22], [38, 44, 24], [42, 46, 26]], thumb: [[0.75, 0.55, -0.4], [0.5, 0.75, -0.45], [0.3, 0.8, -0.5]] } }, L: { dir: [0.05, -0.96, 0.22], back: [0.55, 0.2, 0.8], kind: { curl: [[4, 6, 4], [48, 60, 28], [54, 64, 32], [58, 66, 34]], thumb: [[0.75, 0.6, -0.3], [0.4, 0.85, -0.35], [0.1, 0.94, -0.3]] } } },
    head: { yaw: -54, pitch: 6, roll: 0, hair, face: { width: 1.06, jaw: 1.13, taper: 1.14, cheek: 0.0056, bone: 0.0026, chin: 0.0096, under: 0.008, age: 0.4, high: { crown: 0.124, brow: 0.0235, eye: 0.004, nose: -0.0485, mouth: -0.068, chin: -0.1165 }, eye: { gap: 0.0318, w: 0.017, open: 0.0112, lid: 0.0028, fold: 0.0022, pupil: 0.0034 }, brow: { edge: 0.95, arch: 0.0044, deep: 0.0142, out: 0.0068 }, nose: { root: 0.0138, tip: 0.0298, hump: 0.0012, bridge: 0.008, ball: 0.0096, wings: 0.017 }, mouth: { w: 0.0226, upper: 0.006, lower: 0.009, full: 0.0054, smile: -0.0002, part: 0.0022 } } },
  });
  const top = V.add(R.wr.R, [0.045, -0.055, 0.075]), low = [-0.36, 0.545, 0.84], chart = K.roll(low, top, 0.031), band = torus(V.lerp(low, top, 0.55), 0.031, 0.0065, M3.alongY(V.norm(V.sub(top, low))));
  // the horse-tail of a Turkish standard on the ground: the crescent, a ball, a long tail of hair
  const T = (x, z, y = 0.03) => [x, y, z], hairs = union(0.004, ...Array.from({ length: 13 }, (_, i) => { const k = i / 12 - 0.5, q = hash(31, i) - 0.5, w = 0.017 + 0.005 * hash(32, i); return limb([[...T(-0.31, 1.13 + 0.02 * k, 0.05), w * 0.8], [...T(-0.2, 1.135 + 0.11 * k, 0.062 - 0.05 * Math.abs(k)), w * 1.25], [...T(-0.04, 1.145 + 0.17 * k + 0.014 * q, 0.05 - 0.05 * Math.abs(k)), w * 1.2], [...T(0.1, 1.135 + 0.19 * k + 0.03 * q, 0.034), w], [...T(0.2 + 0.08 * q, 1.1 + 0.2 * k + 0.05 * q, 0.02), w * 0.45]]); })), tail = K.grown(hairs, (x, y, z) => 0.007 * K.fold(z * 46 + 3 * noise3(x * 6, y * 6, z * 6) + 1.5 * Math.sin(x * 9), 1.5), 0.009);
  const moon = limb(Array.from({ length: 9 }, (_, i) => { const a = (i / 8 - 0.5) * 4.4; return [-0.475 - 0.045 * Math.cos(a), 0.045, 1.09 + 0.045 * Math.sin(a), 0.004 + 0.009 * Math.cos(a / 2.3) ** 2]; })), pole = union(0.004, limb([[-0.44, 0.045, 1.1, 0.011], [-0.3, 0.05, 1.13, 0.012]]), sphere([-0.36, 0.05, 1.117, ], 0.026), torus([-0.325, 0.05, 1.125], 0.021, 0.008, M3.alongY([1, 0, 0.2])), moon);
  return finish(S, [[skirtsOf(S, 1, { seed: 3, e: [0.06, 0.02, 0], over: 0.34, amp: 0.034 }), 0.004], [skirtsOf(S, -1, { seed: 5, e: [0.03, 0.02, -0.02], f: [0.03, 0.02, -0.05], over: 0.24, amp: 0.026 }), 0.004], [chart, 0.004], [band, 0.003], [tail, 0.004], [pole, 0.003]]);
}

/* ------------------------------------------------------------------------------------------------ Derzhavin */

/** Gavrila Derzhavin stands and reads his ode to Princess Dashkova: chin up, the right hand marking the metre, the book hanging from the left. */
function derzhavin() {
  const R = K.rig(POSES.derzhavin, { set: { P: [0.0, 0.925, 1.09], N: [-0.045, 1.435, 1.045], AR: [-0.08, 0.1, 1.1], AL: [0.09, 0.105, 1.05], KL: [0.12, 0.52, 1.2], TL: [0.17, 0.04, 1.2], TR: [-0.13, 0.03, 1.24], WR: [-0.34, 0.92, 1.24], WL: [0.3, 1.01, 1.12] } });
  const hair = union(0.004, K.drawn({ top: 0.02, side: 0.0095, line: 0.085, rise: 0.008, back: 0.008, n: 34, deep: 0.0042, seed: 29, temple: 0.034 }), K.rolls([[0.02, -0.028, 0.0185, 0.056, 0.095], [-0.017, -0.034, 0.0185, 0.056, 0.094], [-0.053, -0.042, 0.017, 0.052, 0.088]]), K.queue({ len: 0.22, r: 0.017 }));
  const S = K.courtier({
    R, fat: 0.4, seed: 9, coat: { open: [0.105, 0.085, 0.055], braid: 0.75 }, vest: { low: -0.06, flap: 0.1, buttons: 11 }, jabot: { len: 0.12, w: 0.034 }, stars: [[0.125, 0.35, 0.036, 2]],
    hands: { R: { dir: [-0.42, -0.42, 0.8], back: [-0.5, 0.75, 0.1], kind: { curl: [[6, 14, 8], [14, 20, 10], [20, 24, 12], [22, 26, 14]], thumb: [[0.85, 0.45, -0.2], [0.75, 0.6, -0.2], [0.65, 0.7, -0.2]] } }, L: { dir: [-0.05, -0.8, 0.6], back: [0.5, 0.25, 0.8], kind: { curl: [[22, 34, 18], [26, 38, 20], [30, 40, 22], [34, 42, 24]], thumb: [[0.7, 0.65, -0.35], [0.45, 0.82, -0.4], [0.3, 0.88, -0.4]] } } },
    head: { yaw: 8, pitch: 10, roll: 0, hair, face: { width: 1.01, jaw: 1.04, taper: 1.06, cheek: 0.0036, bone: 0.0024, chin: 0.0074, under: 0.008, age: 0.65, high: { crown: 0.126, brow: 0.024, eye: 0.0045, nose: -0.0485, mouth: -0.069, chin: -0.1165 }, eye: { gap: 0.031, w: 0.0165, open: 0.0104, lid: 0.003, fold: 0.0024, pupil: 0.003 }, brow: { edge: 0.85, arch: 0.0062, deep: 0.013, out: 0.0056 }, nose: { root: 0.0128, tip: 0.0302, hump: 0.002, bridge: 0.0078, ball: 0.0104, wings: 0.0172 }, mouth: { w: 0.0232, upper: 0.0052, lower: 0.0084, full: 0.0048, smile: 0.001, part: 0.0034 } } },
  });
  const q = (a, b, c) => V.add(R.P, V.add(V.mul(R.Px, a), V.add([0, b, 0], V.mul(R.Pz, c)))), w = (a, b, c) => V.add(R.N, V.add(V.mul(R.Sx, a), V.add([0, b, 0], V.mul(R.Cz, c))));
  // the frock coat hangs open to the knees
  const tail = (s, e, f) => K.tails([[q(0.155 * s, 0.1, 0.085 - f), q(0.18 * s, 0.1, 0.015 - f * 0.4), q(0.14 * s, 0.1, -0.09), q(0.015 * s, 0.1, -0.13)], [q(0.185 * s, -0.08, 0.08 - f), q(0.215 * s, -0.08, 0.0 - f * 0.4), q(0.175 * s, -0.08, -0.12), q(0.02 * s, -0.08, -0.165)], [q((0.215 + e) * s, -0.28, 0.06 - f), q((0.25 + e) * s, -0.28, -0.03 - f * 0.4), q(0.205 * s, -0.28, -0.14), q(0.02 * s, -0.28, -0.185)], [q((0.225 + e) * s, -0.44, 0.04 - f), q((0.27 + e) * s, -0.45, -0.04 - f * 0.4), q(0.22 * s, -0.46, -0.15), q(0.02 * s, -0.46, -0.19)]], { body: S.body, side: -s, seed: 6 + s, n: 3.4, amp: 0.026 });
  // the cloak: over the left shoulder, down behind him on the bracket
  const cloak = hang([[w(-0.05, 0.05, -0.09), w(0.06, 0.06, -0.09), w(0.155, 0.02, -0.06), w(0.2, -0.02, 0.0), w(0.17, 0.0, 0.05)], [w(-0.08, -0.2, -0.16), w(0.06, -0.2, -0.18), w(0.2, -0.2, -0.13), w(0.3, -0.2, -0.05), w(0.27, -0.18, 0.03)], [w(-0.08, -0.5, -0.17), w(0.08, -0.5, -0.2), w(0.25, -0.48, -0.17), w(0.36, -0.45, -0.1), w(0.34, -0.42, 0.0)], [w(-0.06, -0.85, -0.12), w(0.12, -0.84, -0.16), w(0.3, -0.8, -0.14), w(0.43, -0.75, -0.08), w(0.42, -0.72, 0.03)], [w(-0.02, -1.25, -0.06), w(0.14, -1.24, -0.08), w(0.31, -1.2, -0.06), w(0.45, -1.1, 0.0), w(0.45, -1.05, 0.08)]], { body: S.body, seed: 5, n: 6.5, amp: 0.036, side: -1, nu: 110 });
  const up = V.norm([0.12, 0.96, -0.24]), n = V.norm([0.28, 0.2, 0.94]), bc = V.add(R.wr.L, [0.0, -0.15, 0.095]);
  return finish(S, [[tail(1, 0.02, 0.05), 0.004], [tail(-1, 0.03, 0.03), 0.004], [cloak, 0.004], [K.book(bc, up, n, 0.115, 0.16, 14, 0.014), 0.002]]);
}

/* ------------------------------------------------------------------------------------------------ */

export const PARTS = { rumyantsev, potemkin, suvorov, bezborodko, betskoy, chichagov, orlov, derzhavin, dashkova: () => dashkova(mark), catherine: () => empress(mark), bracket, cartouche, swag };
/** How much larger than the clay the cast is. */
export const scaleOf = (part) => (part === 'catherine' ? 2.43 : SCALE);
export function build({ part }) { if (!PARTS[part]) throw new Error(`no part ${part}: ${Object.keys(PARTS).join(', ')}`); return PARTS[part](); }
