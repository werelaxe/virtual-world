/**
 * Нереида (ЛС-44, Antonio Corradini, 1716-1717), the marble of the round room in the Summer Garden, as one implicit sculpt: a nude at
 * rest on her left leg, a small shell in the hand before her breast, a scarf gathered in the other one across her lap; it comes from
 * behind her right hip, runs round the left thigh and falls behind that leg to the slab. At her right a broken trunk under a cloth.
 *
 * Frame: metres, y up, the slab stands on y = 0, its name NAREIDS faces +z, her left is +x.
 * The cameras of three photographs of the original (the Russian Museum's catalogue plate and two from the garden) were solved with
 * scripts/garden-statues/match.mjs from the corners of the slab and nineteen points (1.7 pixels off on the average); every joint and
 * every fold in front is placed on them. Her back is on no photograph: there the cloth and the trunk follow what the sides show.
 * How to look at it and how to bake it: scripts/garden-statues/sculpt.mjs.
 */
import { V, M3, sphere, ellipsoid, cone, union, add, carve, move, scale, intersect, offset, displace, noise3 } from '../../horse-tamers/lib/sdf.js';
import { foot, hand, limb } from '../lib/anatomy.js';
import { trunk, leg, arm, frame, shoulders, armpit, breast, nipple, navel, furrow, wide } from '../lib/body.js';
import { visage } from '../lib/visage.js';
import { ear } from '../lib/face.js';
import { waveLock, comb } from '../lib/hair.js';
import { slab } from '../lib/plinth.js';
import { stump } from '../lib/plants.js';
import { column, drawRound, lineThrough, relief, all, handmade } from '../lib/cloth.js';
import { photo } from '../lib/photo.js';

/** The photographs: `plate` the museum's, a little to her left and from above; `garden` nearly the same way from below, `side` from her right. */
export const PLATE = photo({ eye: [1.2108, 1.9826, 4.8818], yaw: 13.5977, pitch: 11.4471, roll: -0.8795, focal: 2156.794, size: [543, 900] });
export const GARDEN = photo({ eye: [0.6032, 0.677, 2.8969], yaw: 10.4977, pitch: -4.0471, roll: -1.1752, focal: 1150.537, size: [572, 900] });
export const SIDE = photo({ eye: [-0.5633, 0.8026, 3.7696], yaw: -9.5111, pitch: -1.8977, roll: -1.4489, focal: 1466.163, size: [675, 900] });

/** From the throat up the cells are half as wide (lib/cast.js). */
export const FINE = 1.585;
export const BOUNDS = [-0.33, -0.01, -0.26, 0.45, 1.98, 0.31];
const EDGE = 0.084;

const J = {
  hipR: [0.052, 0.96, 0.098], kneeR: [0.01, 0.592, 0.142], ankleR: [-0.012, 0.232, -0.03],
  hipL: [0.196, 0.965, 0.066], kneeL: [0.134, 0.582, 0.108], ankleL: [0.058, 0.176, -0.002],
  shR: [-0.1, 1.442, 0.06], elR: [-0.128, 1.19, 0.108], wrR: [-0.022, 0.99, 0.212],
  shL: [0.192, 1.455, 0.078], elL: [0.356, 1.266, 0.18], wrL: [0.152, 1.252, 0.226],
  head: [0.0416, 1.7232, 0.0685],
};
const HEAD_S = 0.98, HEAD_R = [0.735, -0.075, 0.674, -0.23, 0.908, 0.352, -0.638, -0.413, 0.649];
const skull = (p) => M3.apply(HEAD_R, V.mul(p, HEAD_S));
const orth = (v, y) => V.norm(V.sub(v, V.mul(y, V.dot(v, y))));
const HAND_R = (() => { const y = V.norm([0.84, -0.53, 0.1]), z = orth([-0.05, 0.3, 0.95], y); return M3.fromAxes(V.mul(V.cross(y, z), -1), y, z); })();
const HAND_L = (() => { const y = V.norm([-0.93, 0.18, 0.16]), z = orth([0.12, -0.42, 0.9], y); return M3.fromAxes(V.cross(y, z), y, z); })();

function nude() {
  let f = trunk([
    [0.134, 0.872, 0.082, 0.05, 0.04, 0.05, 14], [0.133, 0.905, 0.083, 0.128, 0.082, 0.1, 14], [0.132, 0.95, 0.082, 0.17, 0.102, 0.12, 14], [0.131, 1.02, 0.078, 0.173, 0.111, 0.122, 13], [0.128, 1.1, 0.072, 0.168, 0.116, 0.106, 11],
    [0.116, 1.175, 0.064, 0.153, 0.112, 0.092, 8], [0.102, 1.245, 0.06, 0.147, 0.106, 0.088, 5], [0.085, 1.325, 0.064, 0.15, 0.105, 0.09, 1], [0.066, 1.405, 0.068, 0.147, 0.101, 0.092, -2],
    [0.052, 1.47, 0.066, 0.134, 0.088, 0.088, -3], [0.045, 1.52, 0.062, 0.108, 0.07, 0.077, -2], [0.041, 1.562, 0.06, 0.08, 0.049, 0.057, 0], [0.037, 1.592, 0.06, 0.046, 0.034, 0.04, 0]]);
  const C = frame([0.045, 1.553, 0.104], [-0.06, 1, -0.08], [-0.02, 0, 1]);
  f = shoulders(f, { C, head: J.head, skull, sh: { L: J.shL, R: J.shR }, el: { L: J.elL, R: J.elR }, neck: 0.0535, turn: -1, s: 0.93 });
  const aR = arm({ sh: J.shR, el: J.elR, wr: J.wrR, into: V.add(J.wrR, M3.apply(HAND_R, [0, 0.045, -0.002])), front: [0.3, 0.2, 1], s: 0.93, r: 0.93 });
  const aL = arm({ sh: J.shL, el: J.elL, wr: J.wrL, into: V.add(J.wrL, M3.apply(HAND_L, [0, 0.04, -0.002])), front: [-0.3, 0.4, 0.9], s: 0.94, r: 0.97 });
  f = add(f, [[aR.field, 0.034], [aL.field, 0.034]]);
  const lR = leg({ hip: J.hipR, knee: J.kneeR, ankle: J.ankleR, front: [-0.05, 0.25, 1], side: -1, s: 1, thigh: 1.03, dimples: 0.0 }), lL = leg({ hip: J.hipL, knee: J.kneeL, ankle: J.ankleL, front: [0.12, 0.1, 1], side: 1, s: 0.98, thigh: 1.06, dimples: 0 });
  // the shins are round, not edged; the calf of the easy leg swells to the outside
  const round = ({ C }, o = 0) => limb([[...C(0.12, 0, 0.004), 0.05], [...C(0.3, o, 0.002), 0.0555], [...C(0.52, o * 0.6, 0.002), 0.048], [...C(0.78, 0, 0.002), 0.0375], [...C(0.95, 0, 0), 0.033]]);
  f = add(f, [[union(0.012, lR.field, lL.field, round(lR, 0.009), round(lL, 0.004)), 0.04]]);
  f = add(f, [[wide(ellipsoid([0.136, 1.07, 0.138], [0.108, 0.11, 0.058])), 0.05], [wide(ellipsoid([0.235, 1.03, 0.09], [0.06, 0.12, 0.07])), 0.05], [wide(ellipsoid([0.03, 1.04, 0.105], [0.06, 0.11, 0.07])), 0.05], [wide(ellipsoid([0.196, 0.985, 0.118], [0.05, 0.075, 0.052])), 0.05], [wide(ellipsoid([0.05, 0.98, 0.132], [0.05, 0.075, 0.05])), 0.05], [wide(ellipsoid([0.054, 0.945, -0.002], [0.086, 0.1, 0.072])), 0.05], [wide(ellipsoid([0.2, 0.95, -0.03], [0.088, 0.1, 0.072])), 0.05]]);
  const bR = breast([-0.012, 1.382, 0.138], M3.rotY(-18), 0.057), bL = breast([0.146, 1.379, 0.136], M3.rotY(18), 0.061);
  f = add(f, [[bR.field, 0.032], [bL.field, 0.032]]);
  f = carve(f, [
    armpit(f, [[[-0.066, 1.455, 0.2], 0.1], [[-0.074, 1.425, 0.18], 0.5], [[-0.081, 1.395, 0.15], 0.7], [[-0.086, 1.36, 0.11], 0.5]], 0.005, 0.022),
    armpit(f, [[[0.166, 1.455, 0.2], 0.1], [[0.18, 1.43, 0.18], 0.5], [[0.194, 1.4, 0.15], 0.7], [[0.203, 1.365, 0.11], 0.5]], 0.005, 0.022),
    navel(f, [0.128, 1.128, 0.3]),
    furrow(f, [[0.055, 1.47, 0.3], [0.066, 1.4, 0.3], [0.074, 1.33, 0.3]], 0.005, 0.034, 0.9),
    furrow(f, [[0.08, 1.31, 0.3], [0.105, 1.22, 0.3], [0.124, 1.15, 0.3]], 0.003, 0.034, 1.7),
    // the groins under the soft belly, before the scarf covers them
    furrow(f, [[252, 432], [264, 447], [280, 463]].map(([x, y]) => PLATE.atZ(x, y, 0.25)), 0.0022, 0.03, 1.2), furrow(f, [[338, 439], [327, 450], [316, 463]].map(([x, y]) => PLATE.atZ(x, y, 0.25)), 0.0022, 0.03, 1.2),
    furrow(f, [[0.05, 1.46, -0.2], [0.076, 1.34, -0.2], [0.11, 1.2, -0.2], [0.133, 1.04, -0.2]], 0.008, 0.036, 0.6),
    furrow(f, [[0.13, 0.985, -0.2], [0.13, 0.93, -0.2], [0.13, 0.87, -0.15]], 0.011, 0.02, 0.1)]);
  f = add(f, [...nipple(f, bR.tip, bR.out, 0.45), ...nipple(f, bL.tip, bL.out, 0.45)]);
  // her right foot stands on its ball: the heel is up, the foot slopes down to the toes
  const dir = V.norm([-0.76, 0, 0.65]), across = V.cross(dir, [0, 1, 0]), pitch = 33 * Math.PI / 180, K = M3.fromAxes(across, V.add(V.mul([0, 1, 0], Math.cos(pitch)), V.mul(dir, Math.sin(pitch))), V.add(V.mul(dir, Math.cos(pitch)), V.mul([0, 1, 0], -Math.sin(pitch))));
  const turn = M3.mul(K, M3.transpose(M3.fromAxes(across, [0, 1, 0], dir)));
  const right = move(foot(J.ankleR, dir, -1, J.ankleR[1] - 0.07, 0.9), turn, [0, 0, 0], J.ankleR);
  return add(f, [[right, 0.024], [foot(J.ankleL, [0.3, 0, 0.954], 1, EDGE + 0.003, 0.88), 0.024]]);
}

function hands() {
  const right = hand(J.wrR, HAND_R, { curl: [[12, 10, 6], [16, 14, 10], [44, 46, 26], [52, 50, 30]], spread: [9, -3, -8, -14], thumb: [[0.72, 0.68, -0.12], [0.5, 0.86, -0.08], [0.4, 0.9, -0.12]], knuckle: 0.35 }, 1.02, 1.2);
  const left = hand(J.wrL, HAND_L, { curl: [[26, 40, 26], [36, 40, 24], [42, 44, 26], [48, 46, 28]], spread: [6, 1, -5, -11], thumb: [[0.86, 0.5, 0.0], [0.55, 0.83, 0.02], [0.1, 0.99, 0.05]], knuckle: 0.35 }, 1.0, 1.2);
  return union(0, right, left);
}

/** What she holds: a small round shell, its mouth to the front, drawn out into a beak towards her left. */
function cockle() {
  const c = [0.06, 1.337, 0.236], R = M3.mul(M3.rotY(-14), M3.rotX(-8));
  const body = ellipsoid(c, [0.038, 0.036, 0.027], R), beak = limb([[...V.add(c, [0.01, 0.018, -0.006]), 0.016], [...V.add(c, [0.034, 0.026, -0.012]), 0.0095], [...V.add(c, [0.056, 0.026, -0.018]), 0.004]]);
  const bowl = ellipsoid(V.add(c, M3.apply(R, [-0.002, -0.001, 0.024])), [0.0285, 0.0265, 0.0185], R), whorl = limb([[...V.add(c, M3.apply(R, [-0.012, -0.004, 0.006])), 0.006], [...V.add(c, M3.apply(R, [-0.004, 0.004, 0.013])), 0.0055], [...V.add(c, M3.apply(R, [0.006, 0.001, 0.012])), 0.004], [...V.add(c, M3.apply(R, [0.006, -0.009, 0.008])), 0.003]]);
  return add(carve(add(body, [[beak, 0.01]]), [[bowl, 0.002]]), [[whorl, 0.002]]);
}

/* ------------------------------------------------------------------------------------------------ head */

function headLocal() {
  const f = add(visage({ high: { brow: 0.0205, eye: 0.0055, nose: -0.0495, mouth: -0.0675, chin: -0.1285 }, width: 0.98, jaw: 0.98, taper: 1.2, cheek: 0.0092, bone: 0.0004, chin: 0.005, under: 0.0045, eye: { gap: 0.0305, w: 0.0188, open: 0.0148, tilt: 0.0003, lid: 0.0036, fold: 0.0024, ball: 0.0046 }, brow: { edge: 0.5, arch: 0.004, deep: 0.0086, out: 0.001 }, nose: { root: 0.0125, tip: 0.025, bridge: 0.008, ball: 0.0096, wings: 0.0168 }, mouth: { w: 0.0215, upper: 0.0082, lower: 0.011, full: 0.0048, smile: -0.0003, bow: 0.0014, part: 0.003 } }),
    [[ear(1, [0.0705, -0.02, -0.02], 0.98), 0.005], [ear(-1, [0.0705, -0.02, -0.02], 0.98), 0.005]]);
  const { c, r, lay, locks, on } = comb([0, 0.041, -0.014], [0.08, 0.094, 0.101]);
  const cap = intersect(ellipsoid(c, r), (() => { const g = (x, y, z) => { const ax = Math.abs(x); return z * 0.8 - (y - 0.062 - 0.01 * Math.cos(ax * 40)) * 0.6 - 0.036; }; g.b = [-1, -1, -1, 1, 1, 1]; return g; })(), 0.006);
  for (const s of [1, -1]) {
    // combed up from the brow to the foot of the shell
    lay([[4 * s, 58, 0.0, 0.6], [10 * s, 68, 0.004, 1], [18 * s, 80, 0.005, 1]], 0.0125, { phase: 0.6, wave: 0.12, waves: 1.4 });
    lay([[14 * s, 52, 0.0, 0.6], [24 * s, 62, 0.005, 1], [40 * s, 75, 0.006, 1]], 0.013, { phase: 1.6, wave: 0.15, waves: 1.6 });
    lay([[24 * s, 46, 0.0, 0.6], [38 * s, 54, 0.006, 1], [62 * s, 66, 0.007, 1]], 0.0135, { phase: 2.7, wave: 0.18, waves: 1.6 });
    // the thick roll at the temple: out from the brow, over, and round into itself above the ear
    lay([[30 * s, 44, 0.0, 0.6], [44 * s, 47, 0.008, 1.1], [62 * s, 45, 0.013, 1.35], [80 * s, 38, 0.015, 1.4], [96 * s, 30, 0.013, 1.2], [112 * s, 26, 0.008, 0.9]], 0.0165, { phase: 0.4, wave: 0.16, waves: 1.3, wind: 1.2 });
    lay([[37 * s, 33, 0.0, 0.6], [50 * s, 33, 0.008, 1.1], [66 * s, 29, 0.014, 1.35], [82 * s, 21, 0.015, 1.3], [97 * s, 15, 0.011, 1.05], [110 * s, 14, 0.006, 0.8]], 0.0155, { phase: 1.5, wave: 0.18, waves: 1.3, wind: 1.2 });
    // and the smaller one under it, curling round the top of the ear
    lay([[47 * s, 17, 0.0, 0.6], [59 * s, 13, 0.008, 1.05], [73 * s, 6, 0.013, 1.3], [88 * s, -1, 0.014, 1.3], [102 * s, -2, 0.010, 1.1], [112 * s, 6, 0.006, 0.8]], 0.0155, { phase: 2.6, wave: 0.2, waves: 1.4, wind: 1.2 });
    lay([[56 * s, 5, 0.0, 0.55], [68 * s, -3, 0.008, 1.0], [82 * s, -11, 0.012, 1.15], [97 * s, -14, 0.010, 1.0], [110 * s, -8, 0.006, 0.8]], 0.0125, { phase: 3.4, wave: 0.2, waves: 1.3, wind: 1.1 });
    // from the nape up
    lay([[116 * s, -27, 0.0, 0.6], [126 * s, -8, 0.005, 1], [138 * s, 18, 0.007, 1.1], [150 * s, 48, 0.008, 1], [160 * s, 72, 0.006, 0.8]], 0.0155, { phase: 1.2, wave: 0.18 });
    lay([[142 * s, -31, 0.0, 0.6], [148 * s, -8, 0.005, 1], [154 * s, 18, 0.007, 1.1], [162 * s, 48, 0.008, 1], [170 * s, 72, 0.006, 0.8]], 0.0155, { phase: 2.8, wave: 0.18 });
    lay([[92 * s, 44, 0.004, 0.6], [112 * s, 48, 0.010, 1], [134 * s, 54, 0.010, 1], [156 * s, 64, 0.007, 0.8]], 0.0155, { phase: 0.9, wave: 0.2 });
    lay([[60 * s, 58, 0.004, 0.6], [90 * s, 62, 0.009, 1], [124 * s, 68, 0.009, 1], [158 * s, 78, 0.006, 0.8]], 0.0155, { phase: 2.1, wave: 0.2 });
  }
  lay([[180, -31, 0.0, 0.7], [180, -8, 0.005, 1], [180, 20, 0.007, 1.1], [180, 50, 0.008, 1], [180, 74, 0.006, 0.8]], 0.0155, { phase: 0.3, wave: 0.18 });
  void on;
  return add(f, [[add(cap, locks.map((l) => [l, 0.005])), 0.004], [shell(), 0.004]]);
}

/** The scallop over her brow, upright on the piled hair: seven ribs that open like a fan, each ending in a round lobe of the rim. */
function shell() {
  const foot0 = [-0.002, 0.108, 0.034], up = V.norm([-0.02, 1, 0.12]), n = V.norm([0.05, -0.12, 1]), x = V.cross(up, n), ribs = [], N = 7;
  const at = (a, r, d) => { const q = a * Math.PI / 180, bend = 0.012 * (r / 0.1) ** 2; return V.add(foot0, V.add(V.add(V.mul(x, Math.sin(q) * r * 0.86), V.mul(up, Math.cos(q) * r)), V.mul(n, d - bend * 0.6))); };
  for (let i = 0; i < N; i++) {
    const a = -54 + i * 22.5, L = 0.114 * (1 - 0.07 * Math.abs(i - 2.6) / 3) * (1 + 0.04 * Math.sin(i * 2.3)), w = 0.0205 + 0.0015 * Math.sin(i * 1.7);
    ribs.push(limb([[...at(a, 0.012, 0), 0.009], [...at(a, L * 0.45, 0.004), 0.0145], [...at(a, L * 0.8, 0.004), 0.0195], [...at(a, L * 0.97, -0.003), w * 0.92]]));
  }
  const fan = union(0.004, ...ribs);
  // a rolled band of hair holds its foot
  const band = waveLock([[...at(-96, 0.05, 0.006), 0.012], [...at(-60, 0.022, 0.016), 0.015], [...at(0, 0.008, 0.02), 0.016], [...at(60, 0.022, 0.016), 0.015], [...at(96, 0.05, 0.006), 0.012]], () => n, { strands: 3, wind: 0.8, wave: 0.1, k: 0.002, steps: 12 });
  const back = union(0.012, ellipsoid(at(0, 0.03, -0.026), [0.07, 0.056, 0.03], M3.fromAxes(x, up, n)), ellipsoid(at(12, 0.062, -0.013), [0.074, 0.062, 0.018], M3.fromAxes(x, up, n)));
  return add(union(0.004, fan, back), [[band, 0.004]]);
}
const headOn = () => move(scale(headLocal(), HEAD_S), HEAD_R, J.head);

/** The long lock down her nape and over the left shoulder. */
function tress() {
  const root = (p) => V.add(J.head, skull(p)), o = (p) => V.norm([p[0] - 0.045, 0.3, p[2] - 0.05]);
  const P = (x, y, z, r) => [...PLATE.atZ(x, y, z), r];
  return union(0.003,
    // down her nape it hangs free of the neck
    waveLock([[...root([-0.004, 0.024, -0.104]), 0.015], [...root([-0.004, -0.03, -0.104]), 0.0175], [-0.035, 1.622, 0.004, 0.0185], [-0.031, 1.58, -0.012, 0.0185], [-0.018, 1.535, -0.024, 0.0185], [0.001, 1.49, -0.032, 0.016], [0.018, 1.45, -0.036, 0.007]], (p) => V.norm([p[0] - 0.04, 0.1, p[2] - 0.08]), { strands: 3, wind: 0.5, wave: 0.12, waves: 1.8, thin: 0.52, k: 0.004, steps: 24 }),
    // the lock that lies on her left shoulder and curls out over the collar bone
    waveLock([P(281, 178, 0.035, 0.012), P(287, 189, 0.05, 0.0165), P(293, 199, 0.075, 0.0165), P(292, 209, 0.115, 0.0145), P(287, 217, 0.138, 0.0115), P(290, 225, 0.145, 0.009), P(289, 233, 0.15, 0.004)], o, { strands: 3, wind: 0.7, wave: 0.2, waves: 1.6, thin: 0.5, k: 0.003, steps: 24 }));
}

/* ------------------------------------------------------------------------------------------------ cloth */

/** Drawing on a field in the pixels of the museum plate. */
const onPlate = (field, lift = 0) => { const at = (px, py) => PLATE.onto(field, px, py, lift); at.field = field; return at; };
/** A region of the picture as a field: negative below the line y = L(x) (pixels, y down) or above it. */
const past = (L, above = false) => {
  const f = (x, y, z) => { const q = PLATE.project([x, y, z]), d = (L(q[0]) - q[1]) * q[2] / PLATE.focal * 0.7; return above ? -d : d; };
  f.b = [-1, -1, -1, 1, 3, 1]; f.slack = 0; return f;
};
const side = (fn, slope = 1) => { const f = (x, y, z) => fn(x, y, z) / slope; f.b = [-1, -1, -1, 1, 3, 1]; f.slack = 0; return f; };

/** What lies on the slab keeps to it; a hand above it cloth and bough may stand out over its edge. */
const onSlab = side((x, y, z) => { const free = 2 * Math.max(0, y - 0.1); return Math.max(-y, Math.abs(x) - 0.234 - free, Math.abs(z) - 0.2145 - free); }, 2.24);

/** The scarf where it lies on her: round the left thigh, from the bunch at the groin to behind the hip. */
function band(body) {
  const mass = offset(body, 0.011), d = onPlate(mass);
  const UP = lineThrough([[300, 505], [312, 490], [326, 480], [340, 484], [352, 496], [364, 513], [378, 540], [400, 580]]), LOW = lineThrough([[300, 512], [312, 507], [320, 515], [332, 531], [346, 549], [360, 564], [380, 584], [400, 604]]);
  const S = (knots, o) => ({ draw: d, knots, sharp: 0.4, ...o });
  const cloth = relief(mass, [
    S([[318, 487, 0.01, 0.01, 0.006], [340, 492, 0.012, 0.013, 0.009], [356, 510, 0.013, 0.014, 0.0095], [372, 536, 0.013, 0.015, 0.008]]),
    S([[318, 495, 0.008, 0.008, 0.006], [336, 508, 0.011, 0.012, 0.0085], [354, 527, 0.012, 0.013, 0.009], [372, 552, 0.012, 0.013, 0.007]]),
    S([[316, 499, 0.007, 0.007, 0.005], [332, 519, 0.01, 0.011, 0.008], [350, 542, 0.011, 0.012, 0.0085], [370, 566, 0.011, 0.012, 0.007]]),
    S([[313, 503, 0.006, 0.006, 0.006], [326, 521, 0.006, 0.007, 0.009], [344, 545, 0.007, 0.008, 0.009], [364, 567, 0.008, 0.009, 0.007]], { sharp: 0.3 }),
  ], { fade: 0.03 });
  // only the part of the thigh to the left of the bunch, back to where the hanging cloth takes over
  return intersect(cloth, all(past(UP), past(LOW, true), side((x, y, z) => 0.105 - x - (z - 0.1) * 0.2), side((x, y, z) => -0.02 - z)), 0.005);
}

/** The bunch in her hand: a turned-over fold above, the gathered end that comes to a point between her thighs. */
function bunch() {
  const at = (px, py, z, r) => [...PLATE.atZ(px, py, z), r];
  const L = (list, o) => limb(list.map((q) => at(...q)), o);
  const roof = L([[277, 486, 0.196, 0.011], [281, 478, 0.198, 0.0165], [292, 473, 0.199, 0.0205], [308, 471, 0.196, 0.0205], [322, 473, 0.19, 0.018], [333, 479, 0.182, 0.0135], [343, 490, 0.17, 0.008]]);
  const lap = L([[277, 484, 0.196, 0.014], [286, 491, 0.2, 0.018], [300, 490, 0.202, 0.0195], [314, 485, 0.198, 0.0165], [326, 480, 0.19, 0.0105]]);
  const tip = union(0.012, L([[262, 497, 0.196, 0.012], [276, 505, 0.196, 0.0165], [288, 512, 0.192, 0.0165], [295, 520, 0.186, 0.0105]]), L([[296, 496, 0.194, 0.018], [297, 505, 0.194, 0.0185], [296, 514, 0.188, 0.013], [295, 522, 0.182, 0.006]]), L([[312, 498, 0.184, 0.012], [307, 507, 0.184, 0.015], [301, 516, 0.182, 0.011], [296, 523, 0.18, 0.005]]));
  const mass = union(0.007, roof, lap, tip, L([[284, 482, 0.188, 0.014], [300, 481, 0.19, 0.017], [316, 480, 0.186, 0.014], [328, 481, 0.18, 0.009]]), L([[318, 482, 0.19, 0.013], [312, 494, 0.19, 0.0135], [303, 502, 0.19, 0.012]])), d = onPlate(mass);
  const S = (knots, o) => ({ draw: d, knots, sharp: 0.5, ...o });
  return relief(mass, [
    S([[284, 483, 0.005, 0.005, -0.006], [296, 482, 0.006, 0.0055, -0.013], [312, 482, 0.006, 0.0055, -0.013], [329, 482, 0.004, 0.004, -0.005]], { sharp: 0.8, life: 0 }),       // the mouth of the turned-over fold
    S([[279, 486, 0.005, 0.005, 0.004], [288, 495, 0.006, 0.006, 0.008], [299, 499, 0.006, 0.006, 0.008], [313, 492, 0.006, 0.006, 0.008], [328, 484, 0.004, 0.005, 0.004]]),
    S([[286, 505, 0.004, 0.005, 0.003], [293, 513, 0.005, 0.005, 0.005], [295, 521, 0.004, 0.004, 0.003]]), S([[302, 500, 0.004, 0.004, -0.004], [300, 510, 0.005, 0.005, -0.007], [297, 519, 0.004, 0.004, -0.004]]),
    S([[312, 500, 0.004, 0.004, 0.004], [307, 510, 0.005, 0.005, 0.006], [299, 520, 0.004, 0.004, 0.003]]),
  ], { fade: 0.025 });
}

/** The puff at her right hip: the scarf comes round from behind, swells out below the forearm and is drawn in to the hand. */
function puff() {
  const mass = union(0.022,
    ellipsoid([-0.1, 0.892, 0.1], [0.048, 0.062, 0.058], M3.rotZ(8)), ellipsoid([-0.088, 0.852, 0.11], [0.04, 0.042, 0.046]), ellipsoid([-0.056, 0.868, 0.142], [0.03, 0.054, 0.04], M3.rotZ(-10)),
    limb([[-0.045, 1.05, -0.026, 0.024], [-0.072, 1.0, 0.012, 0.034], [-0.09, 0.945, 0.06, 0.04]]), limb([[-0.07, 0.885, 0.13, 0.03], [-0.03, 0.88, 0.176, 0.025], [0.01, 0.895, 0.196, 0.018]]));
  const d = onPlate(mass), h = drawRound(mass, 0, -0.09, 0.09), S = (knots, o) => ({ draw: d, knots, sharp: 0.45, ...o }), H = (knots, o) => ({ draw: h, knots, sharp: 0.4, ...o });
  return relief(mass, [
    // two pockets that open towards the side, the cloth soft between them
    S([[191, 481, 0.008, 0.007, -0.002], [200, 484, 0.009, 0.007, -0.012], [212, 489, 0.007, 0.006, -0.015], [219, 491, 0.004, 0.004, -0.005]], { sharp: 0.55 }),
    S([[193, 515, 0.007, 0.007, -0.003], [202, 510, 0.008, 0.007, -0.013], [209, 503, 0.007, 0.007, -0.01], [213, 498, 0.004, 0.004, -0.003]], { sharp: 0.55 }),
    S([[188, 499, 0.012, 0.012, 0.002], [200, 498, 0.013, 0.012, 0.009], [213, 496, 0.009, 0.008, 0.006]], { sharp: 0.2 }),
    S([[196, 470, 0.013, 0.013, 0.002], [208, 473, 0.014, 0.012, 0.008], [221, 482, 0.009, 0.009, 0.006]], { sharp: 0.2 }),
    // the end that falls beside the thigh
    S([[231, 484, 0.006, 0.007, 0.003], [227, 498, 0.008, 0.008, 0.009], [221, 513, 0.009, 0.009, 0.01], [218, 524, 0.007, 0.007, 0.005]]), S([[222, 490, 0.005, 0.005, -0.003], [219, 503, 0.006, 0.006, -0.009], [213, 516, 0.006, 0.006, -0.006]]),
    H([[-84, 1.0, 0.014, 0.014, 0.004], [-92, 0.95, 0.015, 0.016, 0.011], [-98, 0.9, 0.014, 0.015, 0.008], [-96, 0.85, 0.01, 0.01, 0.003]]),
    H([[-118, 0.99, 0.013, 0.013, 0.004], [-124, 0.93, 0.015, 0.015, 0.012], [-130, 0.87, 0.013, 0.013, 0.008]]),
    H([[-104, 0.98, 0.009, 0.009, -0.004], [-109, 0.92, 0.01, 0.01, -0.01], [-113, 0.86, 0.008, 0.008, -0.005]]),
  ], { fade: 0.035 });
}

/** Behind her: the scarf lies across the small of her back and the buttocks, from the right hip down to the left thigh. */
function across(body) {
  const mass = offset(body, 0.012), h = drawRound(mass, 0, 0.13, 0.02), top = (x) => 0.985 - 0.55 * Math.max(-0.06, x - 0.02) + 0.03 * Math.sin(x * 9), S = (knots, o) => ({ draw: h, knots, sharp: 0.45, ...o }), folds = [];
  for (const [a, k] of [[-0.012, 0.011], [-0.05, 0.013], [-0.088, 0.013], [-0.124, 0.011]]) {
    const y = (x) => top(x) + a, X = (th) => 0.13 + 0.17 * Math.sin(th * Math.PI / 180);
    folds.push(S([110, 135, 160, 185, 210, 235, 256].map((th, i, l) => [th, y(X(th)) - 0.012 * Math.sin(i / (l.length - 1) * Math.PI), 0.013, 0.016, i === 0 || i === l.length - 1 ? k * 0.4 : k])));
  }
  return intersect(relief(mass, folds, { fade: 0.03 }), all(side((x, y) => y - top(x), 1.3), side((x, y) => top(x) - 0.16 - y, 1.3), side((x, y, z) => z - 0.045 - 0.3 * Math.max(0, x - 0.2))), 0.006);
}

/** The fall behind her left leg: from the thigh straight down, drawn in at the shin, spread out on the slab to its back corner. */
const FALL = [[0.05, 0.118, -0.128, 0.13, 0.088], [0.08, 0.112, -0.128, 0.112, 0.082], [0.11, 0.1, -0.124, 0.088, 0.072], [0.15, 0.088, -0.118, 0.072, 0.06], [0.2, 0.08, -0.112, 0.067, 0.054], [0.28, 0.078, -0.104, 0.068, 0.05], [0.37, 0.084, -0.092, 0.076, 0.047], [0.45, 0.104, -0.08, 0.092, 0.046], [0.53, 0.13, -0.066, 0.113, 0.046], [0.62, 0.144, -0.05, 0.118, 0.05], [0.72, 0.152, -0.028, 0.118, 0.056], [0.8, 0.154, -0.008, 0.114, 0.062], [0.88, 0.154, -0.006, 0.108, 0.056]];
function fall() {
  const mass = union(0.03, column(FALL, { cap: 0.02 }), limb([[0.115, 0.17, -0.13, 0.03], [0.15, 0.118, -0.15, 0.032], [0.195, 0.09, -0.176, 0.024], [0.222, 0.078, -0.194, 0.014]]), limb([[0.11, 0.115, -0.09, 0.028], [0.165, 0.09, -0.07, 0.022], [0.215, 0.08, -0.076, 0.012]]));
  const X = lineThrough(FALL.map((q) => [q[0], q[1]])), Z = lineThrough(FALL.map((q) => [q[0], q[2]]));
  const h = (theta, y) => drawRound(mass, 0, X(y), Z(y))(theta, y); h.field = mass;
  const S = (knots, o) => ({ draw: h, knots, sharp: 0.35, ...o }), out = [];
  // long folds, close together where the cloth is drawn in, apart above and below; angles round its own axis (90 = her left, 180 = behind)
  for (const [t0, t1, t2, t3, k, w] of [[78, 84, 88, 78, 0.009, 0.016], [102, 108, 108, 100, 0.014, 0.018], [120, 128, 128, 120, 0.013, 0.017], [138, 146, 146, 138, 0.019, 0.021], [160, 166, 164, 158, 0.015, 0.018], [180, 184, 184, 180, 0.02, 0.022], [202, 204, 204, 200, 0.015, 0.019], [226, 228, 224, 222, 0.017, 0.02], [250, 250, 246, 246, 0.012, 0.018]]) {
    out.push(S([[t0, 0.87, w, w * 1.1, k * 0.3], [(t0 + t1) / 2, 0.72, w * 1.2, w * 1.3, k], [t1, 0.52, w, w * 1.1, k * 1.1], [t2, 0.33, w * 0.66, w * 0.74, k * 0.75], [(t2 + t3) / 2, 0.2, w * 0.74, w * 0.84, k * 0.8], [t3, 0.105, w * 1.1, w * 1.2, k * 0.5]]));
  }
  // what the plate shows beside the calf: the edge of the cloth turned back, one crease along it, its skirt on the slab
  const d = onPlate(mass), P = (knots, o) => ({ draw: d, knots, sharp: 0.45, ...o });
  out.push(P([[329, 684, 0.005, 0.006, -0.003], [325, 710, 0.006, 0.006, -0.008], [327, 735, 0.006, 0.007, -0.008], [334, 757, 0.006, 0.008, -0.005], [348, 772, 0.006, 0.008, -0.002]]),
    P([[318, 716, 0.009, 0.008, 0.003], [316, 740, 0.012, 0.01, 0.007], [321, 760, 0.013, 0.01, 0.006], [336, 775, 0.012, 0.01, 0.003]]),
    P([[303, 755, 0.009, 0.008, 0.002], [306, 772, 0.01, 0.009, 0.006], [317, 783, 0.01, 0.009, 0.005], [338, 791, 0.008, 0.008, 0.002]]));
  const cloth = relief(mass, out, { fade: 0.04 });
  return intersect(cloth, onSlab, 0.004);
}

/* ------------------------------------------------------------------------------------------------ trunk, ground */

/** The broken trunk at her right, a bough of it standing out under a cloth that is drawn together below. */
function support() {
  const stem = stump([[-0.115, 0.03, -0.118, 0.13], [-0.114, 0.1, -0.118, 0.112], [-0.112, 0.18, -0.118, 0.098], [-0.11, 0.3, -0.116, 0.09], [-0.112, 0.42, -0.112, 0.09], [-0.118, 0.54, -0.1, 0.094], [-0.13, 0.65, -0.08, 0.09], [-0.138, 0.7, -0.07, 0.07]], { bark: 0.0012, seed: 44, twist: 0.4 });
  // the shin side: the marble was left between the trunk and her right leg
  const web = limb([[-0.055, 0.09, -0.1, 0.075], [-0.045, 0.2, -0.095, 0.06], [-0.035, 0.34, -0.088, 0.055], [-0.03, 0.5, -0.06, 0.05], [-0.03, 0.64, -0.03, 0.05]]);
  const mass = union(0.03, ellipsoid([-0.212, 0.672, -0.078], [0.084, 0.076, 0.082], M3.rotZ(24)), ellipsoid([-0.126, 0.725, -0.058], [0.092, 0.064, 0.082], M3.rotZ(20)), ellipsoid([-0.166, 0.588, -0.078], [0.08, 0.11, 0.088], M3.rotZ(-17)), ellipsoid([-0.164, 0.485, -0.084], [0.054, 0.08, 0.076], M3.rotZ(-16)));
  const d = onPlate(mass), h = drawRound(mass, 0, -0.17, -0.08), S = (knots, o) => ({ draw: d, knots, sharp: 0.5, ...o }), H = (knots, o) => ({ draw: h, knots, sharp: 0.45, ...o });
  const cloth = relief(mass, [
    // folds sweep from the thigh down to the point at the knee's height
    S([[219, 566, 0.006, 0.007, 0.005], [212, 592, 0.008, 0.008, 0.011], [204, 620, 0.008, 0.008, 0.012], [196, 645, 0.006, 0.006, 0.007]]), S([[209, 560, 0.007, 0.008, 0.005], [203, 588, 0.008, 0.009, 0.012], [196, 616, 0.008, 0.009, 0.012], [190, 642, 0.006, 0.006, 0.007]]),
    S([[199, 566, 0.008, 0.008, 0.005], [193, 592, 0.009, 0.009, 0.012], [187, 618, 0.008, 0.008, 0.01], [186, 640, 0.006, 0.006, 0.005]]), S([[223, 592, 0.005, 0.006, 0.004], [215, 616, 0.007, 0.007, 0.011], [205, 638, 0.006, 0.007, 0.01], [196, 654, 0.004, 0.005, 0.005]]),
    S([[224, 618, 0.005, 0.005, 0.004], [213, 638, 0.006, 0.006, 0.009], [203, 652, 0.005, 0.005, 0.007], [195, 661, 0.004, 0.004, 0.003]]), S([[186, 575, 0.008, 0.009, 0.004], [181, 598, 0.009, 0.009, 0.01], [178, 622, 0.008, 0.008, 0.007]]),
    // over the end of the bough the cloth is stretched and breaks in short bows
    S([[157, 561, 0.008, 0.007, -0.002], [168, 564, 0.009, 0.008, -0.009], [180, 569, 0.008, 0.007, -0.008], [190, 573, 0.005, 0.005, -0.002]]), S([[160, 581, 0.007, 0.007, -0.002], [171, 579, 0.008, 0.008, -0.007], [182, 574, 0.006, 0.006, -0.004]]),
    S([[161, 540, 0.014, 0.014, 0.002], [178, 545, 0.016, 0.014, 0.008], [195, 553, 0.012, 0.012, 0.004]], { sharp: 0.2 }), S([[153, 588, 0.009, 0.01, 0.002], [163, 594, 0.011, 0.011, 0.008], [175, 591, 0.009, 0.009, 0.004]], { sharp: 0.25 }),
    H([[-70, 0.72, 0.012, 0.012, 0.004], [-84, 0.65, 0.013, 0.014, 0.013], [-92, 0.57, 0.012, 0.012, 0.012], [-88, 0.5, 0.008, 0.008, 0.005]]), H([[-104, 0.73, 0.013, 0.013, 0.004], [-112, 0.65, 0.014, 0.014, 0.014], [-114, 0.56, 0.012, 0.012, 0.012], [-104, 0.49, 0.008, 0.008, 0.005]]),
    H([[-140, 0.74, 0.013, 0.013, 0.004], [-142, 0.65, 0.014, 0.014, 0.014], [-140, 0.55, 0.012, 0.012, 0.012], [-128, 0.48, 0.009, 0.009, 0.004]]), H([[-172, 0.74, 0.013, 0.013, 0.004], [-170, 0.65, 0.014, 0.014, 0.013], [-166, 0.55, 0.012, 0.012, 0.011], [-150, 0.48, 0.009, 0.009, 0.004]]),
    H([[154, 0.74, 0.013, 0.013, 0.004], [158, 0.65, 0.014, 0.014, 0.012], [164, 0.56, 0.012, 0.012, 0.009]]),
  ], { fade: 0.045 });
  // the hem of the cloth runs down to a point at the outer side
  const HEM = lineThrough([[140, 634], [170, 652], [182, 668], [190, 676], [200, 669], [213, 660], [226, 653], [250, 646]]);
  const hung = intersect(cloth, past(HEM, true), 0.004);
  const whole = add(union(0.02, stem, web), [[hung, 0.004]]);
  return intersect(handmade(whole, 0.0012), onSlab, 0.004);
}

function ground() {
  const top = (x, z) => 0.003 * Math.sin(x * 27 + 1) * Math.sin(z * 25) + 0.02 * Math.max(0, -x - 0.05) * Math.max(0, 0.1 - z) / 0.03;
  const h = 0.056, y0 = 0.012, z = 0.2165, x0 = -0.222, x1 = 0.118, step = (x1 - x0) / 7, w = Math.min(h * 0.72, step * 0.78), X = x0 + 5 * step;
  const D = [[0.05, 0], [0.05, 1], [0.42, 1], [0.68, 0.9], [0.82, 0.66], [0.82, 0.34], [0.68, 0.1], [0.42, 0], [0.05, 0]], cuts = [];
  for (let k = 0; k + 1 < D.length; k++) cuts.push(cone([X + D[k][0] * w, y0 + D[k][1] * h, z], [X + D[k + 1][0] * w, y0 + D[k + 1][1] * h, z], 0.0024, 0.0024));
  const base = slab({ half: [0.2355, 0.216], cut: 0, h: 0.08, top, name: ['NAREI S', x0, x1, y0, z, h, 0.0024], seed: 440 });
  // the front corner at her left is a later piece: the joint runs round it
  return carve(base, [[union(0, cone([0.126, -0.02, 0.2165], [0.126, 0.11, 0.2165], 0.0016), cone([0.126, 0.0835, 0.23], [0.24, 0.0835, 0.13], 0.0016)), 0.001], [union(0, ...cuts), 0.0008]]);
}

export function build(params = {}) {
  const want = (name) => !params.parts || params.parts.includes(name), parts = [];
  if (want('ground')) parts.push([ground(), 0.004]);
  if (want('support')) parts.push([support(), 0.014]);
  if (want('fall')) parts.push([handmade(fall(), 0.0006), 0.01]);
  const body = want('nude') || want('scarf') ? nude() : null;
  if (want('nude')) parts.push([body, 0.005]);
  if (want('head')) parts.push([headOn(), 0.013], [tress(), 0.004]);
  if (want('scarf')) parts.push([handmade(union(0.008, puff(), across(body)), 0.0006), 0.003], [band(body), 0.003], [bunch(), 0.003]);
  if (want('hands')) parts.push([cockle(), 0.002], [hands(), 0.01]);
  const [first, ...rest] = parts;
  void sphere; void displace; void noise3;
  return add(first[0], rest);
}

const eye = (yaw, x, y, z, span, dist, aspect, pitch = 0) => ({ yaw, pitch, target: [x, y, z], span, dist, aspect });
export const VIEWS = {
  plate: PLATE.view(5), garden: GARDEN.view(3), side: SIDE.view(3.8),
  front: eye(0, 0.06, 1.0, 0, 2.1, 7, 0.48), left: eye(90, 0, 1.0, 0, 2.05, 7, 0.4), right: eye(-90, 0, 1.0, 0, 2.05, 7, 0.4), back: eye(180, 0.06, 1.0, 0, 2.05, 7, 0.48),
  bust: eye(13.6, 0.06, 1.6, 0.06, 0.86, 5, 1, 11), bustR: eye(-20, 0.06, 1.6, 0.06, 0.86, 5, 1), head: eye(13.6, 0.042, 1.78, 0.068, 0.42, 5, 0.9, 11), headF: eye(46, 0.042, 1.78, 0.068, 0.42, 5, 0.9), headR: eye(-44, 0.042, 1.78, 0.068, 0.42, 5, 0.9), headB: eye(180, 0.042, 1.74, 0.068, 0.5, 5, 0.9),
  hips: eye(13.6, 0.08, 0.9, 0.14, 0.62, 5, 1.05, 11), hipsR: eye(-40, 0.0, 0.9, 0.1, 0.62, 5, 1.05), hand: eye(13.6, 0.07, 1.31, 0.22, 0.36, 5, 1.1, 11), legs: eye(13.6, 0.04, 0.34, 0, 0.8, 5, 0.85, 11), stump: eye(-60, -0.1, 0.5, -0.05, 1.1, 5, 0.7), rear: eye(140, 0.06, 0.5, -0.05, 1.2, 5, 0.7),
};
