/**
 * Помона (ЛС-75, position 42 of the Summer Garden) as one implicit sculpt.
 *
 * Frame: metres, y up, the slab stands on y = 0 and is centred on the axis, its name faces +z, her left is +x. Shaped by eye
 * against photographs of the original in the Russian Museum (camera 30 degrees to her right) and in the garden (frontal).
 * How to look at it and how to bake it: scripts/garden-statues/sculpt.mjs.
 */
import { V, M3, sphere, ellipsoid, union, add, carve, move, scale, intersect, offset } from '../../horse-tamers/lib/sdf.js';
import { foot, hand } from '../lib/anatomy.js';
import { trunk, leg, arm, frame, shoulders, armpit, breast, nipple, navel, furrow, wide } from '../lib/body.js';
import { face, ear } from '../lib/face.js';
import { waveLock, comb } from '../lib/hair.js';
import { slab, clods, grounded } from '../lib/plinth.js';
import { stump, grapes, vineLeaf, apple } from '../lib/plants.js';
import { column, drawFrom, drawRound, lineThrough, under, all, laid, drape, handmade, seenFrom } from '../lib/cloth.js';

/** From the throat up the cells are half as wide (lib/cast.js). */
export const FINE = 1.655;
export const BOUNDS = [-0.46, -0.01, -0.32, 0.34, 2.0, 0.3];
const FLOOR = 0.155, EDGE = 0.1;                                // the ground under her feet, and the height of the slab at its edge
const MUSEUM = -30, U = seenFrom(MUSEUM);                      // the museum photograph; (u, y) below are its axes

const J = {
  hipR: [-0.172, 0.985, -0.006], kneeR: [-0.144, 0.628, -0.018], ankleR: [-0.084, 0.243, -0.012],
  hipL: [-0.012, 0.965, 0.0], kneeL: [0.028, 0.606, 0.118], ankleL: [0.054, 0.247, -0.014],
  shR: [-0.232, 1.542, -0.012], elR: [-0.343, 1.285, -0.046], wrR: [-0.37, 1.012, -0.012],
  shL: [0.082, 1.535, -0.016], elL: [0.214, 1.312, -0.04], wrL: [0.158, 1.392, 0.098],
  head: [-0.085, 1.816, 0.044],
};
const HEAD_S = 1.0, HEAD_R = M3.mul(M3.euler(-31, 0, 0), M3.rotZ(2));
const skull = (p) => M3.apply(HEAD_R, V.mul(p, HEAD_S));

const orth = (v, y) => V.norm(V.sub(v, V.mul(y, V.dot(v, y))));
// right hand: hangs from the wrist over the cloth, its back outwards, the thumb in front
const HAND_R = (() => { const y = V.norm([0.3, -0.9, 0.27]), z = orth([-0.78, 0, 0.5], y); return M3.fromAxes(V.mul(V.cross(y, z), -1), y, z); })();
const HAND_L = (() => { const y = V.norm([-0.72, 0.12, 0.62]), z = orth([0.62, -0.1, 0.76], y); return M3.fromAxes(V.cross(y, z), y, z); })();

function nude() {
  let f = trunk([
    [-0.092, 0.886, -0.006, 0.05, 0.04, 0.05], [-0.092, 0.92, -0.004, 0.13, 0.082, 0.1], [-0.093, 0.965, -0.004, 0.176, 0.1, 0.118], [-0.092, 1.04, -0.004, 0.186, 0.108, 0.12], [-0.086, 1.12, 0.002, 0.178, 0.118, 0.102],
    [-0.076, 1.21, 0.006, 0.161, 0.112, 0.09], [-0.071, 1.3, 0.002, 0.15, 0.1, 0.09], [-0.072, 1.4, -0.004, 0.155, 0.099, 0.097], [-0.075, 1.49, -0.01, 0.158, 0.09, 0.096], [-0.078, 1.555, -0.014, 0.136, 0.072, 0.082], [-0.08, 1.605, -0.014, 0.088, 0.05, 0.062], [-0.08, 1.64, -0.012, 0.045, 0.032, 0.04]]);
  const C = frame([-0.079, 1.605, 0.03], [0.02, 1, 0.05], [0, -0.05, 1]);
  f = shoulders(f, { C, head: J.head, skull, sh: { L: J.shL, R: J.shR }, el: { L: J.elL, R: J.elR }, neck: 0.0495, turn: -1 });
  const aR = arm({ sh: J.shR, el: J.elR, wr: J.wrR, into: V.add(J.wrR, M3.apply(HAND_R, [0, 0.045, -0.002])), front: [0.3, 0, 1] });
  const aL = arm({ sh: J.shL, el: J.elL, wr: J.wrL, into: V.add(J.wrL, M3.apply(HAND_L, [0, 0.04, -0.002])), front: [-0.3, 0.2, 1] });
  f = add(f, [[aR.field, 0.034], [aL.field, 0.034]]);
  const lR = leg({ hip: J.hipR, knee: J.kneeR, ankle: J.ankleR, front: [0.06, 0, 1], side: -1 }), lL = leg({ hip: J.hipL, knee: J.kneeL, ankle: J.ankleL, front: [0.22, 0, 1], side: 1 });
  f = add(f, [[union(0, lR.field, lL.field), 0.045]]);
  // belly, flanks, seat
  f = add(f, [[wide(ellipsoid([-0.083, 1.115, 0.066], [0.105, 0.098, 0.058])), 0.04], [wide(ellipsoid([-0.165, 0.955, -0.075], [0.088, 0.098, 0.078])), 0.04], [wide(ellipsoid([-0.015, 0.94, -0.07], [0.086, 0.096, 0.075])), 0.04]]);
  const bR = breast([-0.139, 1.446, 0.083], M3.rotY(-14), 0.053), bL = breast([-0.008, 1.444, 0.08], M3.rotY(16), 0.053);
  f = add(f, [[bR.field, 0.03], [bL.field, 0.03]]);
  f = carve(f, [
    armpit(f, [[[-0.2, 1.555, 0.09], 0.4], [[-0.214, 1.515, 0.09], 0.7], [[-0.225, 1.465, 0.08], 0.9], [[-0.233, 1.41, 0.05], 1]], 0.006, 0.026),
    armpit(f, [[[0.046, 1.55, 0.09], 0.4], [[0.06, 1.51, 0.09], 0.7], [[0.071, 1.46, 0.08], 0.9], [[0.08, 1.405, 0.05], 1]], 0.006, 0.026),
    navel(f, [-0.074, 1.21, 0.2]),
    furrow(f, [[-0.076, 1.53, 0.2], [-0.074, 1.45, 0.2], [-0.074, 1.38, 0.2]], 0.004, 0.036, 1.0),                               // between the breasts
    furrow(f, [[-0.074, 1.36, 0.2], [-0.074, 1.29, 0.2], [-0.075, 1.225, 0.2]], 0.003, 0.034, 1.7),                            // down to the navel
    furrow(f, [[-0.13, 1.345, 0.2], [-0.17, 1.305, 0.15], [-0.2, 1.255, 0.1]], 0.003, 0.036, 2.2), furrow(f, [[-0.018, 1.345, 0.2], [0.024, 1.305, 0.15], [0.055, 1.255, 0.1]], 0.003, 0.036, 2.2),   // the arch of the ribs
    furrow(f, [[-0.08, 1.5, -0.2], [-0.075, 1.35, -0.2], [-0.078, 1.2, -0.2], [-0.088, 1.06, -0.2]], 0.008, 0.036, 0.6),       // the spine
    furrow(f, [[-0.09, 1.0, -0.2], [-0.09, 0.94, -0.2], [-0.092, 0.88, -0.15]], 0.011, 0.02, 0.1)]);
  f = add(f, [...nipple(f, bR.tip, bR.out), ...nipple(f, bL.tip, bL.out)]);
  const feet = union(0, foot(J.ankleR, [-0.06, 0, 1], -1, FLOOR, 0.94), foot(J.ankleL, [0.5, 0, 0.86], 1, FLOOR, 0.94));
  return add(f, [[feet, 0.024]]);
}

function hands() {
  const right = hand(J.wrR, HAND_R, { curl: [[14, 22, 12], [26, 30, 14], [30, 34, 16], [26, 28, 16]], spread: [10, 2, -4, -10], thumb: [[0.6, 0.72, -0.35], [0.3, 0.9, -0.3], [0.15, 0.95, -0.2]], knuckle: 0.6 }, 0.95, 1.12);
  const left = hand(J.wrL, HAND_L, { curl: [[62, 80, 46], [68, 84, 50], [72, 86, 52], [76, 86, 52]], spread: [3, 0, -2, -5], thumb: [[0.6, 0.65, -0.4], [0.35, 0.75, -0.55], [0.1, 0.8, -0.6]], knuckle: 0.8 }, 0.95, 1.12);
  return union(0, right, left);
}

function headLocal() {
  const f = add(face({ width: 0.95, jaw: 1.0, cheek: 0.005, smile: 0.0018, mouth: 0.021, lips: 0.72, open: 1.15, eyes: 1.2, socket: 1, chin: 0.006, brow: 1, nose: 0.96 }), [
    [ear(1, [0.071, -0.012, 0.0], 1.05), 0.005], [ear(-1, [0.071, -0.012, 0.0], 1.05), 0.005],
    [ellipsoid([0.0755, -0.047, 0.003], [0.005, 0.0125, 0.005]), 0.004], [ellipsoid([-0.0755, -0.047, 0.003], [0.005, 0.0125, 0.005]), 0.004]]);     // pearls in her ears
  const { c, r, out, on, lay, locks } = comb([0, 0.036, -0.02], [0.081, 0.094, 0.103]);
  const cap = intersect(ellipsoid(c, r), (() => { const g = (x, y, z) => { const ax = Math.abs(x); return z * 0.86 - (y - 0.052 - 0.02 * Math.cos(ax * 38)) * 0.5 - 0.058; }; g.b = [-1, -1, -1, 1, 1, 1]; return g; })(), 0.006);
  for (const s of [1, -1]) {
    // the hair parts over the brow and is combed back in scallops to a roll over each ear
    lay([[1 * s, 58, -0.002, 0.6], [7 * s, 44, 0.004, 0.9], [22 * s, 40, 0.008, 1.05], [44 * s, 35, 0.009, 1.1], [66 * s, 26, 0.014, 1.1], [84 * s, 16, 0.02, 1]], 0.0135, { phase: 0.5, wave: 0.25, waves: 3 });
    lay([[2 * s, 70, 0.0, 0.6], [14 * s, 58, 0.005, 1], [36 * s, 51, 0.008, 1.1], [62 * s, 42, 0.011, 1.1], [84 * s, 30, 0.02, 1.05], [102 * s, 14, 0.026, 0.9]], 0.0145, { phase: 1.4, wave: 0.25, waves: 3 });
    lay([[8 * s, 83, 0.0, 0.6], [38 * s, 70, 0.004, 1], [68 * s, 58, 0.007, 1.1], [92 * s, 44, 0.014, 1.1], [112 * s, 26, 0.022, 1]], 0.0145, { phase: 2.2, wave: 0.2, waves: 2.5 });
    // the roll: the hair swept up and out over the ear, turned back under itself behind it
    const o2 = (p) => V.norm([p[0] * 1.4, p[1] - 0.03, (p[2] + 0.03) * 0.8]);
    for (const [pts, w, ph] of [
      [[[0.058, 0.062, 0.05], [0.083, 0.072, 0.024], [0.106, 0.07, -0.012], [0.112, 0.046, -0.044], [0.098, 0.016, -0.06], [0.078, 0.0, -0.066]], 0.0165, 0.2],
      [[[0.064, 0.04, 0.042], [0.089, 0.052, 0.02], [0.116, 0.044, -0.01], [0.12, 0.018, -0.036], [0.104, -0.006, -0.05], [0.08, -0.018, -0.062]], 0.0165, 1.5],
      [[[0.068, 0.018, 0.034], [0.087, 0.03, 0.016], [0.112, 0.018, -0.004], [0.114, -0.006, -0.024], [0.098, -0.026, -0.04], [0.076, -0.036, -0.06]], 0.015, 2.6],
      [[[0.05, 0.088, 0.034], [0.074, 0.097, 0.008], [0.094, 0.09, -0.03], [0.096, 0.064, -0.062], [0.08, 0.03, -0.078]], 0.0155, 3.4]])
      locks.push(waveLock(pts.map(([x, y, z], i) => [x * s, y, z, w * [0.5, 1, 1.12, 1.08, 0.95, 0.7][i]]), o2, { phase: ph, wave: 0.16, waves: 1.4, strands: 3 }));
    locks.push(ellipsoid([0.09 * s, 0.032, -0.022], [0.026, 0.034, 0.034]));
    lay([[92 * s, -8, 0.012, 0.6], [104 * s, -20, 0.012, 1], [124 * s, -28, 0.008, 1.05], [148 * s, -34, 0.006, 1]], 0.0135, { phase: 1.9, wave: 0.2 });
  }
  for (let i = 0; i < 9; i++) {
    const az = 100 + i * 20, d = (180 - az) / 80, q = ((i * 37) % 10 - 5) * 0.8;
    lay([[az * 0.55 + 81, 86, 0.0, 0.5], [180 - d * 95 + q, 62, 0.003, 0.95], [180 - d * 84 - q, 36, 0.004, 1.05], [180 - d * 62 + q, 8, 0.004, 1.05], [180 - d * 38, -18, 0.004, 1], [180 - d * 18, -36, 0.002, 0.8]], 0.0138, { phase: i * 1.7, wave: 0.2 });
  }
  for (let i = 0; i < 5; i++) { const a = i * 72 * Math.PI / 180; locks.push(ellipsoid([Math.cos(a) * 0.017, -0.036 + Math.sin(a) * 0.014, -0.112], [0.019, 0.013, 0.02], M3.rotZ(i * 72 + 60))); }
  void out; void on;
  return add(f, [[add(cap, locks.map((l) => [l, 0.005])), 0.004]]);
}
const headOn = () => move(scale(headLocal(), HEAD_S), HEAD_R, J.head);

/** The hair that falls from the knot: a lock behind her right shoulder, the long tress over the left one, held at the breast. */
function tresses() {
  const root = (p) => V.add(J.head, skull(p)), o1 = (p) => V.norm([p[0] + 0.08, 0.5, p[2] + 0.02]);
  return union(0.002,
    waveLock([[...root([-0.01, -0.045, -0.108]), 0.017], [-0.13, 1.722, -0.058, 0.022], [-0.158, 1.674, -0.058, 0.025], [-0.176, 1.628, -0.07, 0.026], [-0.18, 1.58, -0.092, 0.024], [-0.166, 1.53, -0.108, 0.018], [-0.15, 1.49, -0.112, 0.008]], (p) => V.norm([p[0] + 0.05, 0.4, p[2] - 0.05]), { strands: 4, wind: 1.1, waves: 1.6, wave: 0.35, steps: 22 }),
    waveLock([[...root([0.012, -0.045, -0.108]), 0.016], [-0.024, 1.712, -0.058, 0.019], [0.008, 1.662, -0.036, 0.021], [0.036, 1.626, 0.006, 0.0225], [0.066, 1.594, 0.042, 0.0235], [0.098, 1.558, 0.064, 0.0235], [0.116, 1.512, 0.082, 0.022], [0.128, 1.468, 0.096, 0.02], [0.118, 1.424, 0.112, 0.017], [0.106, 1.386, 0.118, 0.017], [0.098, 1.35, 0.12, 0.021], [0.092, 1.316, 0.118, 0.016], [0.1, 1.292, 0.112, 0.007]], o1, { strands: 4, wind: 1.5, waves: 2.6, wave: 0.5, phase: 1.1, steps: 46 }));
}

/* ------------------------------------------------------------------------------------------------ cloth */

/* The cloth over her right hip and thigh: ellipses [y, cx, cz, rx, rz]. */
const HIP = column([[0.72, -0.165, 0.002, 0.086, 0.094], [0.78, -0.168, 0.004, 0.1, 0.11], [0.85, -0.166, 0.004, 0.113, 0.122], [0.92, -0.142, 0.002, 0.15, 0.134], [0.98, -0.113, 0.0, 0.19, 0.138], [1.04, -0.1, -0.002, 0.204, 0.137], [1.1, -0.092, -0.002, 0.198, 0.13], [1.14, -0.088, 0, 0.186, 0.12]], { cap: 0.01 });
const RIM = lineThrough([[-0.36, 0.86], [-0.3, 0.862], [-0.26, 0.82], [-0.215, 0.776], [-0.17, 0.754], [-0.12, 0.758], [-0.07, 0.794], [-0.03, 0.85], [0.005, 0.905], [0.04, 0.95], [0.1, 0.97]]);
const TOP = lineThrough([[-0.36, 1.03], [-0.29, 1.05], [-0.24, 1.085], [-0.18, 1.094], [-0.1, 1.058], [-0.02, 1.0], [0.06, 0.94], [0.14, 0.9]]);
const behind = (x, z) => { const w = (-0.5 * x + 0.866 * z - 0.02) / 0.05; return w > 1 ? 0 : w < 0 ? 1 : 1 - w * w * (3 - 2 * w); };

function hipCloth() {
  const d = drawFrom(HIP, 0, MUSEUM), h = drawRound(HIP, 0, -0.12, 0), R = (k, o) => laid(d, k, o), folds = [];
  // swags from the hand under the thigh and up to the sash
  folds.push(
    R([[-0.268, 0.872, 0.014, 0.008], [-0.23, 0.806, 0.021, 0.015], [-0.178, 0.774, 0.025, 0.018], [-0.12, 0.779, 0.024, 0.017], [-0.068, 0.818, 0.019, 0.013], [-0.025, 0.875, 0.013, 0.008], [0.01, 0.93, 0.008, 0.002]], { lift: 0.2 }),
    R([[-0.246, 0.9, 0.009, 0.003], [-0.212, 0.848, 0.013, 0.01], [-0.17, 0.822, 0.013, 0.011], [-0.13, 0.826, 0.01, 0.007], [-0.1, 0.842, 0.007, 0.001]]),
    R([[-0.142, 0.812, 0.006, 0.001], [-0.104, 0.832, 0.011, 0.009], [-0.062, 0.874, 0.012, 0.01], [-0.022, 0.925, 0.01, 0.006], [0.0, 0.955, 0.007, 0.001]]),
    R([[-0.152, 0.852, 0.006, 0.001], [-0.112, 0.874, 0.009, 0.007], [-0.068, 0.914, 0.0095, 0.007], [-0.034, 0.952, 0.008, 0.003], [-0.016, 0.972, 0.006, 0.001]]),
    R([[-0.232, 0.93, 0.007, 0.001], [-0.206, 0.884, 0.009, 0.006], [-0.176, 0.864, 0.008, 0.004], [-0.15, 0.862, 0.006, 0.0005]]),
    // and those that spring from the hip and run in under the sash
    R([[-0.295, 0.955, 0.011, 0.003], [-0.262, 1.002, 0.015, 0.012], [-0.208, 1.026, 0.016, 0.013], [-0.144, 1.022, 0.013, 0.008], [-0.09, 0.996, 0.009, 0.002]], { lift: 0.1 }),
    R([[-0.27, 0.935, 0.008, 0.001], [-0.236, 0.974, 0.01, 0.007], [-0.19, 0.99, 0.0095, 0.007], [-0.14, 0.986, 0.007, 0.002]]),
    R([[-0.295, 1.03, 0.013, 0.006], [-0.25, 1.058, 0.017, 0.014], [-0.2, 1.066, 0.015, 0.011], [-0.14, 1.048, 0.011, 0.005]], { lift: 0.1 }));
  // behind: loose swags across the seat from the hand to her left hip
  for (const [y, a] of [[1.03, 0.012], [0.985, 0.014], [0.935, 0.015], [0.885, 0.013]]) folds.push(laid(h, [[-112, y + 0.02, 0.012, 0.004], [-140, y - 0.012, 0.016, a], [-170, y - 0.03, 0.018, a * 1.1], [-200, y - 0.022, 0.017, a], [-228, y + 0.015, 0.014, a * 0.7], [-250, y + 0.05, 0.01, 0.002]]));
  const edge = (x, z) => { const u = U(x, z), k = behind(x, z); return RIM(u) * (1 - k) + (0.815 + 0.02 * Math.sin(u * 40)) * k; };
  const top = (x, z) => { const k = behind(x, z); return TOP(U(x, z)) * (1 - k) + 1.085 * k; };
  const region = all(under(edge, { above: true, steep: 1.4 }), under(top, { steep: 0.8 }));
  const solid = intersect(drape(HIP, folds), region, 0.005);
  return carve(solid, [[intersect(offset(HIP, -0.012), under((x, z) => edge(x, z) + 0.02, { steep: 1.4 }), 0.006), 0.004]]);
}

/** The twisted sash across her front, its end tucked in at her left; the bunch drawn up from it over the vine. */
function sash() {
  const o = (p) => V.norm([p[0] + 0.09, 0.25, p[2] + 0.01]);
  const band = waveLock([[-0.06, 1.078, -0.126, 0.036], [-0.2, 1.064, -0.098, 0.04], [-0.29, 1.046, -0.016, 0.042], [-0.247, 1.062, 0.07, 0.046], [-0.178, 1.038, 0.112, 0.052], [-0.098, 0.985, 0.137, 0.057], [-0.012, 0.926, 0.144, 0.059], [0.066, 0.878, 0.127, 0.055], [0.124, 0.852, 0.103, 0.045], [0.152, 0.84, 0.086, 0.031]], o, { strands: 7, wind: 0.42, wave: 0.07, waves: 1.3, phase: 1.1, steps: 40, k: 0.0045, flat: 0.7, thin: 0.3 });
  const tip = union(0.006, ellipsoid([0.156, 0.846, 0.086], [0.024, 0.032, 0.02], M3.rotZ(20)), ellipsoid([0.166, 0.83, 0.076], [0.014, 0.03, 0.018], M3.rotZ(-14)));
  const mass = column([[0.9, 0.106, 0.02, 0.05, 0.05], [0.96, 0.11, 0.014, 0.076, 0.066], [1.02, 0.116, 0.004, 0.092, 0.068], [1.07, 0.132, -0.016, 0.09, 0.06], [1.11, 0.156, -0.036, 0.07, 0.056], [1.16, 0.186, -0.052, 0.062, 0.058], [1.22, 0.2, -0.058, 0.064, 0.06], [1.255, 0.2, -0.06, 0.05, 0.048]], { cap: 0.02 });
  const d = drawFrom(mass, 0, MUSEUM), e = drawFrom(mass, 0, 10), R = (k, q) => laid(d, k, q), folds = [
    R([[0.03, 1.02, 0.011, 0.006], [0.07, 1.0, 0.014, 0.013], [0.1, 0.965, 0.014, 0.011], [0.116, 0.92, 0.012, 0.01]], { lift: 0.05 }), R([[0.05, 1.055, 0.011, 0.006], [0.092, 1.04, 0.014, 0.014], [0.124, 1.0, 0.015, 0.012], [0.138, 0.945, 0.013, 0.012]], { lift: 0.15 }),
    R([[0.075, 1.085, 0.011, 0.005], [0.112, 1.075, 0.014, 0.013], [0.146, 1.035, 0.014, 0.011], [0.156, 0.97, 0.012, 0.01]], { lift: 0.15 }), R([[0.1, 1.225, 0.011, 0.005], [0.115, 1.17, 0.013, 0.011], [0.142, 1.115, 0.013, 0.012], [0.165, 1.06, 0.011, 0.007]]),
    R([[0.13, 1.24, 0.011, 0.007], [0.146, 1.19, 0.013, 0.012], [0.17, 1.14, 0.012, 0.009]]), R([[0.085, 1.2, 0.01, 0.006], [0.12, 1.215, 0.013, 0.012], [0.16, 1.2, 0.013, 0.011], [0.19, 1.17, 0.01, 0.004]]),
    laid(e, [[0.11, 1.08, 0.012, 0.005], [0.15, 1.04, 0.014, 0.013], [0.176, 0.99, 0.013, 0.012], [0.17, 0.93, 0.011, 0.006]]), laid(e, [[0.15, 1.24, 0.011, 0.006], [0.185, 1.2, 0.013, 0.012], [0.21, 1.14, 0.013, 0.011], [0.206, 1.08, 0.01, 0.004]])];
  return union(0.006, band, tip, drape(mass, folds, 0.75));
}

/* What hangs from her right hand behind the leg. */
const FALL = column([[0.33, -0.222, -0.084, 0.05, 0.04], [0.42, -0.25, -0.086, 0.078, 0.05], [0.55, -0.284, -0.088, 0.1, 0.056], [0.7, -0.294, -0.084, 0.1, 0.058], [0.82, -0.29, -0.07, 0.084, 0.058], [0.92, -0.278, -0.048, 0.062, 0.058], [1.0, -0.268, -0.03, 0.042, 0.05], [1.05, -0.262, -0.02, 0.03, 0.04]], { cap: 0.02 });
function fall() {
  const d = drawFrom(FALL, 0, MUSEUM), h = drawRound(FALL, 0, -0.28, -0.08), f = [];
  for (const [u0, u1, y0, y1, w, a, bend] of [[-0.312, -0.376, 0.86, 0.54, 0.012, 0.009, 0.004], [-0.3, -0.344, 0.93, 0.47, 0.021, 0.026, -0.008], [-0.286, -0.314, 0.8, 0.46, 0.01, 0.007, 0.004], [-0.276, -0.284, 0.95, 0.38, 0.019, 0.024, 0.012], [-0.262, -0.25, 0.74, 0.36, 0.011, 0.01, -0.006], [-0.252, -0.214, 0.93, 0.34, 0.02, 0.024, 0.006], [-0.24, -0.186, 0.7, 0.35, 0.011, 0.01, -0.004]])
    f.push(laid(d, [[u0, y0, w * 0.55, a * 0.3], [u0 + (u1 - u0) * 0.2, y0 - (y0 - y1) * 0.22, w * 0.8, a * 0.9], [u0 + (u1 - u0) * 0.52 + bend, y0 - (y0 - y1) * 0.5, w, a], [u0 + (u1 - u0) * 0.85 + bend * 0.6, y0 - (y0 - y1) * 0.8, w * 1.2, a * 1.1], [u1, y1, w * 1.3, a * 1.1]]));
  for (const [th, y0, w, a, bend] of [[-80, 0.95, 0.02, 0.022, 4], [-104, 0.8, 0.012, 0.01, -3], [-124, 0.95, 0.021, 0.024, -6], [-150, 0.76, 0.012, 0.01, 4], [-172, 0.95, 0.021, 0.024, 6], [-205, 0.9, 0.016, 0.016, -4]]) f.push(laid(h, [[th + 6, y0, w * 0.6, a * 0.4], [th + 4 + bend * 0.5, y0 - (y0 - 0.36) * 0.25, w * 0.9, a], [th + bend, y0 - (y0 - 0.36) * 0.5, w, a * 1.1], [th - 4, y0 - (y0 - 0.36) * 0.78, w * 1.15, a * 1.15], [th - 8, 0.36, w * 1.2, a]]));
  const HEM = lineThrough([[-0.4, 0.585], [-0.372, 0.55], [-0.352, 0.506], [-0.325, 0.486], [-0.31, 0.462], [-0.304, 0.41], [-0.285, 0.382], [-0.25, 0.366], [-0.215, 0.352], [-0.18, 0.36], [-0.1, 0.38]]);
  const hem = (x, z) => HEM(U(x, z));
  const cloth = intersect(drape(FALL, f), under(hem, { above: true, steep: 1.6 }), 0.005);
  const hollow = intersect(offset(FALL, -0.012), under((x, z) => hem(x, z) + 0.025, { steep: 1.6 }), 0.01);
  return carve(cloth, [[hollow, 0.004]]);
}

/** The ground: the slab with her name, the vine she leans to, tufts of grass, the apples at her right foot. */
const rise = (x, z) => 0.056 * Math.exp(-(((x + 0.02) / 0.19) ** 4) - (((z - 0.0) / 0.17) ** 4)) + 0.004 * Math.sin(x * 31 + 1) * Math.sin(z * 27);
function ground() {
  const base = slab({ half: [0.236, 0.205], cut: 0.082, h: EDGE, top: rise, name: ['POMONNA', -0.122, 0.142, 0.03, 0.205, 0.045], seed: 140 });
  const trunk0 = [[0.146, 0.06, -0.112, 0.106], [0.146, 0.16, -0.114, 0.086], [0.15, 0.3, -0.118, 0.071], [0.16, 0.5, -0.112, 0.066], [0.172, 0.72, -0.098, 0.063], [0.186, 0.95, -0.078, 0.058], [0.198, 1.12, -0.062, 0.052], [0.205, 1.243, -0.052, 0.045]];
  const vine = stump(trunk0, { bark: 0.004, seed: 4, twist: 4 }), side = (y, a, l = 0.05) => { let i = 0; while (i < trunk0.length - 2 && y > trunk0[i + 1][1]) i++; const t = (y - trunk0[i][1]) / (trunk0[i + 1][1] - trunk0[i][1]), p = V.lerp(trunk0[i], trunk0[i + 1], t), q = a * Math.PI / 180; return [p[0] + Math.sin(q) * l, y, p[2] + Math.cos(q) * l]; };
  // the vine itself winds up the prop
  const wind = [[0.16, -50, 0.066, 0.022], [0.3, -20, 0.056, 0.021], [0.42, 15, 0.054, 0.02], [0.54, 40, 0.056, 0.019], [0.66, 20, 0.056, 0.018], [0.78, -8, 0.054, 0.017], [0.9, 10, 0.05, 0.015], [1.0, 30, 0.046, 0.012]].map(([y, a, l, r]) => [...side(y, a, l), r]);
  const twig = [[0.2, 60, 0.064, 0.015], [0.36, 70, 0.056, 0.014], [0.5, 95, 0.054, 0.013], [0.66, 110, 0.054, 0.012], [0.8, 85, 0.054, 0.01]].map(([y, a, l, r]) => [...side(y, a, l), r]);
  const parts = [[stump(wind, { bark: 0.0022, seed: 9, twist: 0 }), 0.012], [stump(twig, { bark: 0.0018, seed: 12, twist: 0 }), 0.012]];
  const leafAt = (y, a, S, dir, k) => { const p = side(y, a, 0.066), n = V.norm([Math.sin(a * Math.PI / 180), 0.25, Math.cos(a * Math.PI / 180)]); parts.push([vineLeaf(p, dir, n, S * 1.5, k), 0.004]); };
  leafAt(0.6, 0, 0.056, [-0.25, -1, 0], 1); leafAt(0.46, 60, 0.052, [0.35, -0.9, 0], 2); leafAt(0.72, 65, 0.05, [0.2, -1, 0], 3); leafAt(0.34, 20, 0.05, [-0.4, -0.8, 0.1], 4); leafAt(0.5, -45, 0.046, [-0.5, -0.7, 0], 5); leafAt(0.86, -20, 0.045, [-0.2, -1, 0], 6); leafAt(0.62, 150, 0.052, [0.2, -1, 0], 7); leafAt(0.84, 170, 0.05, [-0.2, -1, 0], 8);
  parts.push([grapes(side(0.85, 42, 0.07), [0.04, -1, 0.05], 0.11, 0.034, 0.0092, 3), 0.002], [grapes(side(0.66, 88, 0.068), [0.02, -1, 0.02], 0.09, 0.03, 0.0088, 5), 0.002]);
  // tufts and the root behind her right foot, up to the hem
  const prop = column([[0.1, -0.186, -0.088, 0.08, 0.062], [0.2, -0.19, -0.09, 0.066, 0.05], [0.3, -0.204, -0.09, 0.054, 0.042], [0.42, -0.226, -0.088, 0.046, 0.036]], { cap: 0.02 }), h = drawRound(prop, 0, -0.195, -0.09), tuft = [];
  for (let i = 0; i < 16; i++) tuft.push(laid(h, [[i * 22.5, 0.115, 0.009, 0.006], [i * 22.5 + 4, 0.18, 0.009, 0.008], [i * 22.5 + 1, 0.25 + 0.02 * (i % 3), 0.006, 0.002]]));
  const grass = [];
  for (let i = 0; i < 26; i++) { const a = i * 2.4, q = 0.03 + 0.075 * ((i * 0.618) % 1), x = -0.17 + Math.cos(a) * q, z = -0.03 + Math.sin(a) * q * 0.8, l = 0.03 + 0.02 * ((i * 0.37) % 1); if (z < 0.05 && x < -0.09) grass.push(waveLock([[x, EDGE + 0.03, z, 0.006], [x - 0.006, EDGE + 0.05 + l * 0.6, z + 0.006, 0.005], [x - 0.016, EDGE + 0.05 + l, z + 0.014, 0.0016]], () => [0, 0, 1], { strands: 1, steps: 5 })); }
  const apples = [[-0.278, 0.253, -0.05, 0.037, [0.2, 1, 0.5]], [-0.226, 0.226, -0.004, 0.036, [-0.3, 0.6, 0.9]], [-0.302, 0.2, -0.012, 0.037, [-0.8, 0.5, 0.6]], [-0.248, 0.176, 0.036, 0.0385, [0.1, 0.3, 1]], [-0.3, 0.134, 0.036, 0.034, [-0.7, -0.2, 0.7]], [-0.28, 0.094, 0.012, 0.0345, [-0.9, 0.2, 0.5]], [-0.242, 0.104, 0.062, 0.032, [0.2, 0.4, 1]], [-0.33, 0.158, -0.052, 0.032, [-1, 0.2, 0]], [-0.31, 0.236, -0.092, 0.033, [-0.6, 0.8, -0.4]], [-0.3, 0.1, -0.05, 0.034, [-1, 0.1, -0.1]], [-0.214, 0.155, 0.085, 0.024, [0.4, 0.6, 0.8]]].map(([x, y, z, r, a], i) => [apple([x, y, z], a, r, i), 0.0025]);
  const leaves = [vineLeaf([-0.236, 0.076, 0.082], [0.5, -0.8, 0.2], [-0.4, 0.2, 1], 0.045, 11), vineLeaf([-0.33, 0.096, -0.012], [-0.3, -1, 0], [-1, 0.1, 0.2], 0.042, 12), vineLeaf([-0.262, 0.292, -0.076], [-0.3, 0.9, 0], [0, 0.4, 1], 0.036, 13)];
  return add(add(base, [[vine, 0.03], [drape(prop, tuft), 0.02], [clods([[-0.22, 0.12, 0.0, 0.05], [-0.25, 0.1, -0.05, 0.045], [-0.2, 0.12, 0.06, 0.035]]), 0.02], [union(0.002, ...grass), 0.006], ...parts]), [...apples, ...leaves.map((l) => [l, 0.003])]);
}

export function build(params = {}) {
  const want = (name) => !params.parts || params.parts.includes(name);
  const parts = [];
  if (want('ground')) parts.push([grounded(ground()), 0.004]);
  if (want('fall')) parts.push([handmade(fall()), 0.006]);
  if (want('nude')) parts.push([nude(), 0.008]);
  if (want('head')) parts.push([headOn(), 0.013], [tresses(), 0.004]);
  if (want('hip')) parts.push([handmade(hipCloth(), 0.0006), 0.003]);
  if (want('sash')) parts.push([handmade(sash(), 0.0006), 0.004]);
  if (want('hands')) parts.push([hands(), 0.012]);
  const [first, ...rest] = parts;
  return add(first[0], rest);
}

export const VIEWS = {
  // the museum photograph: 807 x 1200, 1.74 mm per pixel, the slab centred on pixel column 440, its foot at row 1156
  museum: { yaw: -30, target: [0, 0.97, 0], span: 2.05, dist: 4.6, aspect: 0.42 },
  garden: { yaw: 0, pitch: -8, target: [-0.05, 0.97, 0], span: 2.05, dist: 4.5, aspect: 0.42 },
  left: { yaw: 90, target: [0, 1.0, 0], span: 2.05, dist: 7, aspect: 0.4 },
  right: { yaw: -90, target: [0, 1.0, 0], span: 2.05, dist: 7, aspect: 0.4 },
  back: { yaw: 180, target: [0, 1.0, 0], span: 2.05, dist: 7, aspect: 0.42 },
  bust: { yaw: -30, target: [-0.06, 1.62, 0], span: 0.75, dist: 4.6, aspect: 0.9 },
  bustF: { yaw: 0, target: [-0.06, 1.62, 0], span: 0.75, dist: 4.6, aspect: 0.9 },
  head: { yaw: -30, target: [-0.085, 1.82, 0.04], span: 0.42, dist: 4, aspect: 1 },
  head3: { yaw: 15, target: [-0.085, 1.82, 0.04], span: 0.42, dist: 4, aspect: 1 },
  headB: { yaw: 150, target: [-0.085, 1.78, 0.0], span: 0.5, dist: 4, aspect: 1 },
  hips: { yaw: -30, target: [-0.06, 0.93, 0], span: 0.62, dist: 4.6, aspect: 1.1 },
  hipsF: { yaw: 0, target: [-0.06, 0.93, 0], span: 0.62, dist: 4.6, aspect: 1.1 },
  legs: { yaw: -30, target: [-0.04, 0.45, 0], span: 1.0, dist: 4.6, aspect: 0.75 },
};
