/**
 * Истина (ЛС-27, position 35 of the Summer Garden) as one implicit sculpt: a nude leaning with her elbow on a tall stump, the face
 * of the sun in that hand, a half-open book under the other, one foot on the globe; a cloth is bunched before her hip.
 *
 * Frame: metres, y up, the slab stands on y = 0, its name VERITAS faces +z, her left is +x.
 * Every point was triangulated by eye from two photographs of the original in the Russian Museum (cameras 3 m away, 22 degrees
 * to her left and 46 degrees to her right). How to look at it and how to bake it: scripts/garden-statues/sculpt.mjs.
 */
import { V, M3, sphere, ellipsoid, cone, box, union, add, carve, move, scale, intersect, offset } from '../../horse-tamers/lib/sdf.js';
import { foot, hand, limb } from '../lib/anatomy.js';
import { trunk, leg, arm, frame, shoulders, armpit, breast, nipple, navel, furrow, wide } from '../lib/body.js';
import { face, ear } from '../lib/face.js';
import { waveLock, comb } from '../lib/hair.js';
import { slab } from '../lib/plinth.js';
import { stump } from '../lib/plants.js';
import { column, drawFrom, drawRound, lineThrough, under, all, laid, drape, handmade, seenFrom } from '../lib/cloth.js';

/** From the throat up, the mask of the sun with it, the cells are half as wide (lib/cast.js). */
export const FINE = 1.64;
export const BOUNDS = [-0.47, -0.01, -0.33, 0.52, 2.01, 0.26];
const EDGE = 0.08;

const J = {
  hipR: [-0.036, 0.975, -0.008], kneeR: [-0.11, 0.602, 0.088], ankleR: [-0.244, 0.376, -0.196],
  hipL: [0.168, 0.985, -0.004], kneeL: [0.134, 0.588, 0.006], ankleL: [0.012, 0.168, -0.046],
  shR: [-0.118, 1.588, -0.05], elR: [-0.316, 1.41, -0.136], wrR: [-0.306, 1.622, -0.014],
  shL: [0.236, 1.592, -0.024], elL: [0.356, 1.315, -0.062], wrL: [0.446, 1.082, -0.006],
  head: [0.072, 1.818, 0.032],
};
const HEAD_S = 0.96, HEAD_R = M3.mul(M3.euler(-66, 2, 0), M3.rotZ(-14));
const skull = (p) => M3.apply(HEAD_R, V.mul(p, HEAD_S));
const orth = (v, y) => V.norm(V.sub(v, V.mul(y, V.dot(v, y))));
const HAND_R = (() => { const y = V.norm([0.02, 0.97, 0.2]), z = orth([-0.7, 0, -0.72], y); return M3.fromAxes(V.mul(V.cross(y, z), -1), y, z); })();
const HAND_L = (() => { const y = V.norm([0.03, -0.95, 0.24]), z = orth([1, 0, 0.1], y); return M3.fromAxes(V.cross(y, z), y, z); })();

function nude() {
  let f = trunk([
    [0.066, 0.886, -0.012, 0.05, 0.04, 0.05, -10], [0.066, 0.92, -0.014, 0.128, 0.082, 0.1, -10], [0.066, 0.97, -0.016, 0.17, 0.102, 0.12, -11], [0.066, 1.05, -0.02, 0.178, 0.112, 0.12, -12], [0.066, 1.13, -0.018, 0.17, 0.119, 0.104, -12],
    [0.064, 1.22, -0.022, 0.153, 0.119, 0.092, -12], [0.06, 1.31, -0.026, 0.152, 0.111, 0.09, -11], [0.055, 1.41, -0.032, 0.163, 0.107, 0.096, -9], [0.057, 1.51, -0.036, 0.165, 0.095, 0.095, -7], [0.062, 1.585, -0.038, 0.142, 0.075, 0.082, -6], [0.067, 1.64, -0.036, 0.09, 0.052, 0.062, -6], [0.068, 1.678, -0.032, 0.046, 0.034, 0.04, -6]]);
  const C = frame([0.068, 1.642, 0.008], [0.02, 1, 0.05], [-0.1, -0.05, 1]);
  f = shoulders(f, { C, head: J.head, skull, sh: { L: J.shL, R: J.shR }, el: { L: J.elL, R: J.elR }, neck: 0.054, turn: -1 });
  const aR = arm({ sh: J.shR, el: J.elR, wr: J.wrR, into: V.add(J.wrR, M3.apply(HAND_R, [0, 0.045, -0.002])), front: [0.5, 0.6, 0.6] });
  const aL = arm({ sh: J.shL, el: J.elL, wr: J.wrL, into: V.add(J.wrL, M3.apply(HAND_L, [0, 0.04, -0.002])), front: [-0.1, 0, 1] });
  f = add(f, [[aR.field, 0.034], [aL.field, 0.034]]);
  const lR = leg({ hip: J.hipR, knee: J.kneeR, ankle: J.ankleR, front: [-0.12, 0.1, 1], side: -1, thigh: 1.1, dimples: 0 }), lL = leg({ hip: J.hipL, knee: J.kneeL, ankle: J.ankleL, front: [0.2, 0, 1], side: 1, thigh: 1.16 });
  f = add(f, [[union(0, lR.field, lL.field), 0.045]]);
  f = add(f, [[wide(ellipsoid([0.072, 1.11, 0.054], [0.104, 0.1, 0.06])), 0.04], [wide(ellipsoid([-0.012, 0.96, -0.09], [0.088, 0.1, 0.078])), 0.04], [wide(ellipsoid([0.152, 0.965, -0.084], [0.088, 0.1, 0.078])), 0.04]]);
  const bR = breast([-0.05, 1.487, 0.046], M3.rotY(-22), 0.054), bL = breast([0.126, 1.48, 0.052], M3.rotY(8), 0.054);
  f = add(f, [[bR.field, 0.03], [bL.field, 0.03]]);
  f = carve(f, [
    armpit(f, [[[-0.092, 1.6, 0.07], 0.1], [[-0.106, 1.56, 0.07], 0.5], [[-0.116, 1.52, 0.06], 0.9], [[-0.126, 1.48, 0.03], 1]], 0.006, 0.026),
    armpit(f, [[[0.206, 1.53, 0.08], 0.1], [[0.216, 1.505, 0.08], 0.4], [[0.224, 1.47, 0.07], 0.8], [[0.23, 1.43, 0.03], 1]], 0.0055, 0.03),
    navel(f, [0.076, 1.19, 0.2]),
    furrow(f, [[0.055, 1.57, 0.2], [0.046, 1.49, 0.2], [0.044, 1.42, 0.2]], 0.005, 0.034, 0.9),
    furrow(f, [[0.045, 1.39, 0.2], [0.055, 1.3, 0.2], [0.07, 1.21, 0.2]], 0.003, 0.034, 1.7),
    furrow(f, [[-0.02, 1.36, 0.2], [-0.052, 1.32, 0.15], [-0.074, 1.27, 0.1]], 0.003, 0.036, 2.2), furrow(f, [[0.106, 1.37, 0.2], [0.15, 1.33, 0.15], [0.184, 1.28, 0.1]], 0.003, 0.036, 2.2),
    // the flesh folds at her waist, where she leans away from the stump
    furrow(f, [[0.158, 1.298, 0.2], [0.196, 1.301, 0.12], [0.222, 1.308, 0.03]], 0.004, 0.016, 0.8),
    furrow(f, [[0.08, 1.54, -0.2], [0.066, 1.38, -0.2], [0.06, 1.22, -0.2], [0.068, 1.07, -0.2]], 0.008, 0.036, 0.6),
    furrow(f, [[0.07, 1.0, -0.2], [0.07, 0.94, -0.2], [0.07, 0.88, -0.15]], 0.011, 0.02, 0.1)]);
  f = add(f, [...nipple(f, bR.tip, bR.out), ...nipple(f, bL.tip, bL.out)]);
  // the foot on the globe slopes down over it, heel in the air
  const dir = V.norm([-0.48, 0, 0.88]), across = V.cross(dir, [0, 1, 0]), pitch = 5 * Math.PI / 180, K = M3.fromAxes(across, V.add(V.mul([0, 1, 0], Math.cos(pitch)), V.mul(dir, Math.sin(pitch))), V.add(V.mul(dir, Math.cos(pitch)), V.mul([0, 1, 0], -Math.sin(pitch))));
  const B = M3.fromAxes(across, [0, 1, 0], dir), turn = M3.mul(K, M3.transpose(B));
  const right = move(foot(J.ankleR, dir, -1, J.ankleR[1] - 0.07, 0.97), turn, [0, 0, 0], J.ankleR);
  return add(f, [[right, 0.024], [foot(J.ankleL, [0.36, 0, 0.93], 1, EDGE + 0.004, 0.98), 0.024]]);
}

function hands() {
  const right = hand(J.wrR, HAND_R, { curl: [[4, 14, 8], [2, 16, 10], [4, 18, 10], [8, 22, 12]], spread: [10, 1, -7, -16], thumb: [[0.4, 0.75, -0.5], [0.1, 0.9, -0.35], [-0.05, 0.95, -0.25]], knuckle: 0.6 }, 1.0, 1.2);
  const left = hand(J.wrL, HAND_L, { curl: [[10, 16, 10], [12, 20, 12], [16, 24, 14], [20, 30, 16]], spread: [9, 1, -5, -12], thumb: [[0.45, 0.85, -0.1], [0.2, 0.97, -0.1], [0.1, 0.99, -0.12]], knuckle: 0.6 }, 0.97, 1.1);
  return union(0, right, left);
}

/** The mask of the sun: a round face on a disc with holes for metal rays round its rim. */
function sun() {
  const R = 0.088, F = 1.2, e = (x, y, z, a, b, c, k, rot = null) => [ellipsoid([x * F, y * F, z * F], [a * F, b * F, c * F], rot), k * F], l = (pts, k) => [limb(pts.map((q) => q.map((v) => v * F))), k * F], parts = [
    e(0, 0.004, -0.012, 0.05, 0.057, 0.02, 0.016), e(0.027, -0.014, -0.002, 0.016, 0.018, 0.013, 0.012), e(-0.027, -0.014, -0.002, 0.016, 0.018, 0.013, 0.012), e(0, -0.046, 0.0, 0.014, 0.0095, 0.012, 0.01),
    l([[0, 0.022, 0.004, 0.0062], [0, 0.004, 0.0095, 0.0066], [0, -0.0085, 0.0145, 0.0078]], 0.005), e(0.0085, -0.0105, 0.0105, 0.0055, 0.005, 0.0055, 0.0025), e(-0.0085, -0.0105, 0.0105, 0.0055, 0.005, 0.0055, 0.0025),
    l([[-0.0145, -0.0275, 0.0062, 0.002], [0, -0.0255, 0.0102, 0.0031], [0.0145, -0.0275, 0.0062, 0.002]], 0.002), l([[-0.012, -0.0318, 0.006, 0.0019], [0, -0.0338, 0.0092, 0.0033], [0.012, -0.0318, 0.006, 0.0019]], 0.002)];
  for (const s of [1, -1]) parts.push(e(0.0205 * s, 0.014, 0.0058, 0.0084, 0.0058, 0.0062, 0.0015), l([[0.006 * s, 0.022, 0.0095, 0.0036], [0.019 * s, 0.0295, 0.0095, 0.0043], [0.034 * s, 0.0275, 0.003, 0.003]], 0.003),
    l([[0.0115 * s, 0.0155, 0.0095, 0.0016], [0.0205 * s, 0.0195, 0.012, 0.0022], [0.03 * s, 0.015, 0.0075, 0.0016]], 0.0012), l([[0.0115 * s, 0.013, 0.0092, 0.0014], [0.0205 * s, 0.0083, 0.0112, 0.0019], [0.03 * s, 0.013, 0.0072, 0.0014]], 0.0012));
  let f = add(intersect(ellipsoid([0, 0, -0.018], [R, R * 1.04, 0.03]), (() => { const g = (x, y, z) => Math.max(z - 0.004, -0.03 - z); g.b = [-1, -1, -1, 1, 1, 1]; return g; })(), 0.006), parts);
  const cuts = [furrow(f, [[-0.0165, -0.0355, 0.1], [0, -0.0357, 0.1], [0.0165, -0.0355, 0.1]], 0.002, 0.0015, 0.1), furrow(f, [[0.005, 0.044, 0.1], [0.0035, 0.03, 0.1]], 0.0025, 0.005, 0.1), furrow(f, [[-0.005, 0.044, 0.1], [-0.0035, 0.03, 0.1]], 0.0025, 0.005, 0.1)];
  for (let i = 0; i < 14; i++) { const a = (i + 0.35) / 14 * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a) * 1.04; cuts.push([cone([c * (R - 0.02), s * (R - 0.02), -0.012], [c * (R + 0.02), s * (R + 0.02), -0.012], 0.0036, 0.0036), 0.001]); }
  f = carve(f, cuts);
  return move(f, M3.mul(M3.euler(41, -5, 0), M3.rotZ(8)), [-0.282, 1.728, 0.084]);
}

/** The book: two covers and the leaves between them, open a little at the top, standing on its spine. */
function book() {
  const Z = [-0.115, 0.092], zc = (Z[0] + Z[1]) / 2, hz = (Z[1] - Z[0]) / 2;
  // a board from (x0, y0) to (x1, y1), t thick, d longer or shorter than the covers
  const board = (x0, y0, x1, y1, t, d = 0, round = 0.003) => { const l = Math.hypot(x1 - x0, y1 - y0), a = Math.atan2(-(x1 - x0), y1 - y0) * 180 / Math.PI; return box([(x0 + x1) / 2, (y0 + y1) / 2, zc], [t / 2, l / 2, hz - d], round, M3.rotZ(a)); };
  const covers = union(0.002, board(0.345, 0.898, 0.272, 1.22, 0.0125), board(0.424, 0.904, 0.421, 1.216, 0.0125), board(0.348, 0.904, 0.42, 0.908, 0.0125));
  // a bundle of leaves: a prism over a quadrangle (listed anticlockwise)
  const bundle = (P, d) => {
    const E = P.map(([x, y], i) => { const [u, v] = P[(i + 1) % P.length], l = Math.hypot(u - x, v - y), n = [(v - y) / l, -(u - x) / l]; return [...n, n[0] * x + n[1] * y]; }), z0 = Z[0] + d, z1 = Z[1] - d;
    const f = (x, y, z) => { let m = Math.max(z0 - z, z - z1); for (const [a, b, c] of E) { const v = a * x + b * y - c; if (v > m) m = v; } return m; };
    f.b = [Math.min(...P.map((q) => q[0])), Math.min(...P.map((q) => q[1])), z0, Math.max(...P.map((q) => q[0])), Math.max(...P.map((q) => q[1])), z1]; f.slack = 0; return f;
  };
  const leaves = union(0.0005, bundle([[0.346, 0.906], [0.386, 0.906], [0.343, 1.2], [0.277, 1.208]], 0.006), bundle([[0.386, 0.906], [0.423, 0.906], [0.42, 1.205], [0.36, 1.199]], 0.0085));
  return add(covers, [[leaves, 0.001]]);
}

function headLocal() {
  const f = add(face({ width: 1.02, jaw: 1.06, cheek: 0.006, smile: 0.0018, mouth: 0.0212, lips: 0.74, open: 1.05, eyes: 1.14, socket: 1, chin: 0.008, brow: 1, nose: 1.0 }), [[ear(1, [0.0715, -0.018, -0.026], 1.05), 0.005], [ear(-1, [0.0715, -0.018, -0.026], 1.05), 0.005]]);
  const { c, r, lay, locks } = comb([0, 0.036, -0.026], [0.083, 0.103, 0.112]);
  const cap = intersect(ellipsoid(c, r), (() => { const g = (x, y, z) => { const ax = Math.abs(x); return z * 0.8 - (y - 0.07 - 0.01 * Math.cos(ax * 40)) * 0.6 - 0.036; }; g.b = [-1, -1, -1, 1, 1, 1]; return g; })(), 0.006);
  for (const s of [1, -1]) {
    // from the brow smoothly back over the crown to the knot
    lay([[2 * s, 66, 0.0, 0.6], [14 * s, 76, 0.003, 1], [70 * s, 84, 0.003, 1.05], [150 * s, 76, 0.004, 1.05], [172 * s, 62, 0.006, 0.8]], 0.0135, { phase: 0.6, wave: 0.2, waves: 2 });
    lay([[8 * s, 54, 0.0, 0.6], [24 * s, 63, 0.004, 1], [62 * s, 71, 0.005, 1.1], [120 * s, 71, 0.005, 1.1], [164 * s, 60, 0.007, 0.8]], 0.0145, { phase: 1.6, wave: 0.25, waves: 2.2 });
    lay([[18 * s, 47, 0.0, 0.6], [36 * s, 52, 0.005, 1], [70 * s, 57, 0.006, 1.1], [112 * s, 58, 0.006, 1.1], [158 * s, 54, 0.008, 0.8]], 0.0145, { phase: 2.7, wave: 0.25, waves: 2.2 });
    lay([[29 * s, 40, 0.0, 0.6], [48 * s, 42, 0.006, 1], [78 * s, 43, 0.008, 1.1], [114 * s, 45, 0.007, 1.1], [154 * s, 46, 0.008, 0.8]], 0.0145, { phase: 0.4, wave: 0.25, waves: 2 });
    // the wavy masses behind the temples: down over the ear, round below it and up behind
    lay([[44 * s, 35, 0.0, 0.5], [60 * s, 32, 0.009, 1], [80 * s, 19, 0.018, 1.15], [100 * s, 5, 0.024, 1.2], [120 * s, 9, 0.021, 1.1], [136 * s, 25, 0.012, 0.8]], 0.0165, { phase: 1.0, wave: 0.42, waves: 2.6 });
    lay([[52 * s, 25, 0.0, 0.5], [66 * s, 19, 0.009, 1], [82 * s, 4, 0.019, 1.15], [100 * s, -10, 0.026, 1.2], [120 * s, -5, 0.023, 1.1], [138 * s, 12, 0.012, 0.8]], 0.0165, { phase: 2.4, wave: 0.42, waves: 2.6 });
    lay([[60 * s, 13, 0.0, 0.5], [70 * s, 6, 0.008, 1], [83 * s, -8, 0.015, 1.1], [98 * s, -22, 0.02, 1.1], [116 * s, -20, 0.019, 1], [134 * s, -6, 0.012, 0.8]], 0.0145, { phase: 3.8, wave: 0.42, waves: 2.4 });
    lay([[38 * s, 41, 0.003, 0.5], [58 * s, 42, 0.01, 1], [84 * s, 33, 0.018, 1.1], [108 * s, 22, 0.02, 1.05], [128 * s, 27, 0.015, 1], [142 * s, 38, 0.01, 0.7]], 0.0155, { phase: 0.2, wave: 0.38, waves: 2.4 });
    // from the nape up to the knot
    lay([[118 * s, -32, 0.0, 0.6], [128 * s, -10, 0.004, 1], [140 * s, 16, 0.006, 1.1], [158 * s, 42, 0.008, 0.9]], 0.0155, { phase: 1.2, wave: 0.2 });
    lay([[142 * s, -36, 0.0, 0.6], [148 * s, -10, 0.004, 1], [156 * s, 16, 0.006, 1.1], [168 * s, 42, 0.008, 0.9]], 0.0155, { phase: 2.8, wave: 0.2 });
    // the small bow on her brow
    const R = M3.mul(M3.rotY(20 * s), M3.rotZ(34 * s)), o = [0.0125 * s, 0.1225, 0.053];
    locks.push(carve(ellipsoid(o, [0.0145, 0.0095, 0.0095], R), [[ellipsoid(V.add(o, M3.apply(R, [0.002 * s, 0, 0.0085])), [0.0085, 0.0045, 0.0085], R), 0.003]]));
  }
  lay([[180, -34, 0.0, 0.7], [180, -8, 0.004, 1], [180, 18, 0.006, 1.1], [180, 44, 0.008, 0.9]], 0.0155, { phase: 0.3, wave: 0.2 });
  locks.push(ellipsoid([0, 0.118, 0.058], [0.0075, 0.0075, 0.007]));
  // the knot: a thick lock wound into a ring that stands on the back of the crown
  const K = [0, 0.128, -0.15], ring = []; for (let i = 0; i <= 10; i++) { const a = (-70 + i * 40) * Math.PI / 180, q = 0.031 - 0.0014 * i; ring.push([K[0] + 0.007 * Math.sin(i * 0.55 - 2), K[1] + q * Math.sin(a), K[2] - q * Math.cos(a), 0.0215 - 0.0007 * i]); }
  locks.push(waveLock(ring, (p) => V.norm([0, p[1] - K[1], p[2] - K[2]]), { strands: 3, wind: 1.1, k: 0.002, thin: 0.58, steps: 40 }), ellipsoid([0, 0.092, -0.12], [0.02, 0.022, 0.024]));
  return add(f, [[add(cap, locks.map((l) => [l, 0.005])), 0.004]]);
}
const headOn = () => move(scale(headLocal(), HEAD_S), HEAD_R, J.head);

/** The long tress from the knot: behind the neck, over her left shoulder blade to a point beside the arm. */
function tress() {
  const root = (p) => V.add(J.head, skull(p)), o = (p) => V.norm([p[0] - 0.09, 0.15, p[2] - 0.06]);
  return waveLock([[...root([0.004, 0.09, -0.136]), 0.018], [...root([0.004, 0.03, -0.142]), 0.0235], [...root([0.004, -0.045, -0.128]), 0.0275], [0.178, 1.708, -0.068, 0.0305], [0.198, 1.65, -0.096, 0.033], [0.24, 1.604, -0.108, 0.031], [0.276, 1.572, -0.098, 0.022], [0.294, 1.556, -0.086, 0.008]], o, { strands: 4, wind: 0.5, waves: 1.3, wave: 0.12, thin: 0.42, k: 0.007, steps: 40 });
}

/* ------------------------------------------------------------------------------------------------ cloth */

/* Over her left hip, across the belly to the groin; drawn as seen in the first photograph (`u` to the right of the axis from 22 degrees). */
const HIP = column([[0.8, 0.066, -0.008, 0.17, 0.11], [0.86, 0.066, -0.01, 0.182, 0.122], [0.92, 0.068, -0.014, 0.192, 0.134], [0.98, 0.07, -0.018, 0.196, 0.139], [1.05, 0.07, -0.02, 0.197, 0.14], [1.12, 0.07, -0.018, 0.19, 0.137], [1.19, 0.069, -0.018, 0.178, 0.133], [1.28, 0.066, -0.022, 0.165, 0.126]], { cap: 0.01 });
const YAW = 22, seen = seenFrom(YAW);
const TOP = lineThrough([[-0.12, 1.0], [-0.085, 1.075], [-0.055, 1.098], [0.0, 1.094], [0.05, 1.1], [0.1, 1.125], [0.15, 1.168], [0.2, 1.214], [0.24, 1.246], [0.3, 1.25]]);
const RIM = lineThrough([[-0.12, 1.1], [-0.085, 1.076], [-0.06, 1.02], [-0.03, 0.985], [0.01, 0.955], [0.05, 0.915], [0.08, 0.895], [0.12, 0.93], [0.16, 0.965], [0.2, 1.0], [0.25, 1.03], [0.3, 1.04]]);
const behind = (x, z) => { const w = (z + 0.03 + Math.max(0, x - 0.1) * 0.5) / 0.05; return w > 1 ? 0 : w < 0 ? 1 : 1 - w * w * (3 - 2 * w); };

function drapery() {
  const d = drawFrom(HIP, 0, YAW), h = drawRound(HIP, 0, 0.068, -0.02), R = (k, o) => laid(d, k, o), folds = [
    // the rolled upper rim, thick over the hip, thinning towards the groin and turned over there
    R([[0.255, 1.225, 0.014, 0.014], [0.2, 1.192, 0.015, 0.017], [0.15, 1.148, 0.014, 0.018], [0.1, 1.108, 0.013, 0.017], [0.05, 1.085, 0.012, 0.016], [0.0, 1.078, 0.013, 0.018], [-0.045, 1.08, 0.012, 0.017], [-0.07, 1.066, 0.009, 0.01]], { lift: 0.3 }),
    // the deep pocket: folds hang from the hip and swing up again at the bunch
    R([[0.25, 1.19, 0.01, 0.01], [0.19, 1.14, 0.012, 0.016], [0.13, 1.08, 0.014, 0.02], [0.07, 1.03, 0.016, 0.022], [0.015, 1.008, 0.015, 0.021], [-0.03, 1.024, 0.013, 0.019], [-0.058, 1.05, 0.01, 0.012]], { lift: 0.2 }),
    R([[0.25, 1.15, 0.01, 0.009], [0.2, 1.095, 0.013, 0.016], [0.15, 1.03, 0.014, 0.019], [0.105, 0.975, 0.014, 0.018], [0.07, 0.915, 0.013, 0.016], [0.05, 0.88, 0.012, 0.014]], { lift: 0.15 }),
    R([[0.245, 1.1, 0.01, 0.008], [0.2, 1.045, 0.013, 0.014], [0.155, 0.992, 0.013, 0.014], [0.11, 0.935, 0.012, 0.013], [0.085, 0.9, 0.011, 0.011]], { lift: 0.1 }),
    R([[0.1, 1.045, 0.008, 0.004], [0.06, 1.0, 0.012, 0.015], [0.03, 0.972, 0.012, 0.016], [-0.005, 0.975, 0.011, 0.014], [-0.035, 0.995, 0.009, 0.008]], { lift: 0.25 })];
  for (const [y, a] of [[1.1, 0.012], [1.05, 0.014], [1.0, 0.015], [0.95, 0.013]]) folds.push(laid(h, [[96, y + 0.04, 0.012, 0.007], [130, y + 0.005, 0.016, a], [165, y - 0.016, 0.018, a * 1.1], [200, y - 0.016, 0.017, a], [235, y + 0.004, 0.014, a * 0.8], [262, y + 0.03, 0.012, 0.004]]));
  const edge = (x, z) => { const k = behind(x, z); return RIM(seen(x, z)) * (1 - k) + (0.905 + 0.012 * Math.sin(x * 46)) * k; };
  const top = (x, z) => { const k = behind(x, z), hip = Math.min(1, Math.max(0, (x - 0.08) / 0.17)); return TOP(seen(x, z)) * (1 - k) + (1.135 + 0.11 * hip * hip * (3 - 2 * hip)) * k; };
  const solid = intersect(drape(HIP, folds), all(under(edge, { above: true, steep: 1.6 }), under(top, { steep: 1 })), 0.005);
  const band = carve(solid, [[intersect(offset(HIP, -0.012), under((x, z) => edge(x, z) + 0.02, { steep: 1.6 }), 0.006), 0.004]]);
  // the end that hangs from the bunch between her thighs: a flap turned over itself, its corner rolled
  const w = (u, y, z) => { const a = YAW * Math.PI / 180; return [u * Math.cos(a) + z * Math.sin(a), y, z * Math.cos(a) - u * Math.sin(a)]; };
  const P = (list) => limb(list.map(([u, y, z, r]) => [...w(u, y, z), r]));
  const sheet = move(column([[0.79, 0.034, 0.094, 0.006, 0.006], [0.82, 0.034, 0.098, 0.018, 0.0085], [0.86, 0.033, 0.104, 0.03, 0.0105], [0.9, 0.026, 0.109, 0.043, 0.012], [0.95, 0.014, 0.112, 0.058, 0.014], [1.0, 0.008, 0.108, 0.068, 0.018], [1.04, 0.01, 0.1, 0.072, 0.02]], { cap: 0.006 }), M3.rotY(YAW));
  const flap = add(sheet, [
    [P([[-0.055, 1.0, 0.112, 0.0075], [-0.04, 0.962, 0.122, 0.0085], [-0.012, 0.92, 0.127, 0.009], [0.014, 0.878, 0.124, 0.0085], [0.034, 0.835, 0.112, 0.007], [0.04, 0.8, 0.102, 0.004]]), 0.005],
    [P([[-0.02, 1.0, 0.118, 0.0075], [0.002, 0.955, 0.125, 0.009], [0.024, 0.905, 0.124, 0.009], [0.038, 0.86, 0.116, 0.0075], [0.042, 0.82, 0.106, 0.005]]), 0.005],
    [P([[0.03, 1.0, 0.12, 0.008], [0.048, 0.95, 0.123, 0.0095], [0.058, 0.9, 0.12, 0.009], [0.056, 0.86, 0.112, 0.0065], [0.046, 0.826, 0.103, 0.004]]), 0.005],
    [P([[0.066, 1.0, 0.112, 0.008], [0.076, 0.95, 0.112, 0.01], [0.076, 0.905, 0.108, 0.0085], [0.066, 0.868, 0.103, 0.005]]), 0.005],
    [P([[-0.035, 0.955, 0.112, 0.006], [-0.022, 0.915, 0.113, 0.0075], [-0.002, 0.875, 0.112, 0.0075], [0.016, 0.84, 0.106, 0.0065], [0.028, 0.806, 0.099, 0.004]]), 0.005]]);
  return add(band, [[flap, 0.008]]);
}

/* Behind her right thigh the same cloth hangs down over the bough. */
const HANG = column([[0.74, -0.18, -0.052, 0.05, 0.02], [0.8, -0.186, -0.05, 0.057, 0.024], [0.9, -0.184, -0.054, 0.056, 0.026], [1.0, -0.17, -0.056, 0.053, 0.026], [1.09, -0.155, -0.06, 0.052, 0.027], [1.15, -0.142, -0.068, 0.05, 0.027], [1.178, -0.13, -0.08, 0.044, 0.02]], { cap: 0.008 });
function hanging() {
  const d = drawFrom(HANG, 0, -20), R = (k, o) => laid(d, k, o);
  const HEM = lineThrough([[-0.25, 0.83], [-0.225, 0.795], [-0.2, 0.765], [-0.175, 0.772], [-0.15, 0.79], [-0.12, 0.775]]), cloth = drape(HANG, [
    R([[-0.165, 1.14, 0.01, 0.006], [-0.185, 1.05, 0.013, 0.015], [-0.2, 0.95, 0.012, 0.018], [-0.212, 0.86, 0.013, 0.018], [-0.212, 0.76, 0.012, 0.014]]),
    R([[-0.13, 1.14, 0.009, 0.006], [-0.148, 1.05, 0.012, 0.013], [-0.166, 0.95, 0.01, 0.014], [-0.178, 0.87, 0.01, 0.013], [-0.168, 0.76, 0.01, 0.01]]),
    R([[-0.11, 1.1, 0.009, 0.003], [-0.128, 1.0, 0.011, 0.012], [-0.144, 0.9, 0.012, 0.012], [-0.138, 0.8, 0.012, 0.01]]),
    R([[-0.24, 0.85, 0.008, 0.004], [-0.215, 0.81, 0.011, 0.012], [-0.185, 0.786, 0.012, 0.013], [-0.14, 0.796, 0.01, 0.01]])]);
  return intersect(cloth, under((x) => HEM(x), { above: true, steep: 1 }), 0.004);
}

/* ------------------------------------------------------------------------------------------------ tree, globe, ground */

function tree() {
  const main = [[0.09, 0.02, -0.165, 0.178], [0.1, 0.12, -0.16, 0.158], [0.115, 0.24, -0.15, 0.145], [0.128, 0.4, -0.142, 0.139], [0.136, 0.55, -0.144, 0.137], [0.138, 0.7, -0.14, 0.13], [0.122, 0.84, -0.122, 0.112], [0.1, 0.95, -0.09, 0.088], [0.085, 1.03, -0.06, 0.06]];
  const bough = [[0.1, 0.62, -0.142, 0.115], [0.0, 0.66, -0.146, 0.104], [-0.1, 0.72, -0.148, 0.094], [-0.18, 0.8, -0.146, 0.084], [-0.226, 0.9, -0.142, 0.075], [-0.252, 1.02, -0.138, 0.071], [-0.276, 1.15, -0.13, 0.073], [-0.3, 1.28, -0.122, 0.081], [-0.316, 1.39, -0.118, 0.087]];
  const cut = (p, n) => { const m = V.norm(n), g = (x, y, z) => (x - p[0]) * m[0] + (y - p[1]) * m[1] + (z - p[2]) * m[2]; g.b = [-1, -1, -1, 1, 3, 1]; return g; };
  const B = { bark: 0.0014, seed: 21, twist: 1.2 };
  const top = carve(intersect(stump(bough, { ...B, seed: 5 }), cut([-0.316, 1.373, -0.13], [0.06, 1, 0.08]), 0.004), [[limb([[-0.337, 1.385, -0.02, 0.012], [-0.314, 1.31, -0.036, 0.009], [-0.29, 1.24, -0.052, 0.002]]), 0.004]]);   // the split in the cut
  const stub = intersect(stump([[-0.262, 1.05, -0.142, 0.05], [-0.32, 1.085, -0.15, 0.046], [-0.38, 1.118, -0.158, 0.047], [-0.43, 1.145, -0.165, 0.047]], { bark: 0.0012, seed: 9, twist: 1 }), cut([-0.396, 1.122, -0.16], [-0.94, 0.2, -0.26]), 0.003);
  // a bough torn off: a cup with a jagged lip
  const torn = carve(stump([[-0.21, 0.84, -0.15, 0.07], [-0.26, 0.85, -0.17, 0.068], [-0.31, 0.868, -0.19, 0.062], [-0.35, 0.885, -0.205, 0.045]], { bark: 0.0014, seed: 14, twist: 1 }), [[ellipsoid([-0.37, 0.872, -0.19], [0.062, 0.04, 0.05], M3.rotZ(-26)), 0.004], [cone([-0.33, 0.86, -0.12], [-0.42, 0.84, -0.18], 0.012, 0.026), 0.004]]);
  const low = intersect(stump([[0.16, 0.12, -0.13, 0.09], [0.24, 0.18, -0.16, 0.082], [0.3, 0.28, -0.18, 0.07], [0.328, 0.38, -0.19, 0.06], [0.338, 0.48, -0.195, 0.055], [0.342, 0.56, -0.197, 0.055]], { bark: 0.0014, seed: 33, twist: 1 }), cut([0.348, 0.505, -0.195], [0.05, 1, 0.12]), 0.003);
  const root = limb([[0.04, 0.1, -0.155, 0.115], [-0.05, 0.11, -0.15, 0.092], [-0.14, 0.1, -0.135, 0.078], [-0.22, 0.095, -0.115, 0.055]]), knot = limb([[-0.09, 0.63, -0.07, 0.034], [-0.122, 0.642, -0.035, 0.029], [-0.13, 0.645, -0.02, 0.026]]);
  const slabOnly = (x, y, z) => { const a = -y, b = Math.min(EDGE - 0.004 - y, Math.max(-0.206 - z, Math.abs(x) - 0.256, z - 0.126)); return a > b ? a : b; };       // below the top of the slab only inside it
  slabOnly.b = [-1, 0, -1, 1, 3, 1]; slabOnly.slack = 0;
  return intersect(handmade(union(0.03, stump(main, B), top, stub, torn, low, root, knot), 0.0022), slabOnly, 0.003);
}

function ground() {
  const top = (x, z) => 0.0025 * Math.sin(x * 27 + 1) * Math.sin(z * 25);
  const base = move(slab({ half: [0.26, 0.17], cut: 0, h: EDGE, top, name: ['VERITAS', -0.12, 0.11, 0.024, 0.17, 0.034], seed: 310 }), null, [0, 0, -0.04]);
  const globe = sphere([-0.322, 0.197, -0.078], 0.107), seat = add(box([-0.322, 0.078, -0.08], [0.072, 0.017, 0.062], 0.006), [[cone([-0.29, 0.05, -0.08], [-0.24, 0.0, -0.08], 0.05, 0.03), 0.03]]);
  const above = (x, y) => -y;        // the bracket ends on the pedestal, like the slab
  above.b = [-1, 0, -1, 1, 3, 1]; above.slack = 0;
  return union(0.002, add(base, [[intersect(handmade(seat, 0.0016), above, 0.002), 0.006]]), globe);
}

export function build(params = {}) {
  const want = (name) => !params.parts || params.parts.includes(name), parts = [];
  if (want('ground')) parts.push([ground(), 0.004]);
  if (want('tree')) parts.push([tree(), 0.014]);
  if (want('hanging')) parts.push([handmade(hanging()), 0.005]);
  if (want('nude')) parts.push([nude(), 0.004]);
  if (want('head')) parts.push([headOn(), 0.013], [tress(), 0.005]);
  if (want('drapery')) parts.push([handmade(drapery(), 0.0006), 0.003]);
  if (want('hands')) parts.push([book(), 0.002], [sun(), 0.002], [hands(), 0.01]);
  const [first, ...rest] = parts;
  return add(first[0], rest);
}

export const VIEWS = {
  // the two museum photographs: the camera 3 m away at y = 1.05
  museum: { yaw: 22, target: [0.02, 0.98, 0.008], span: 2.2, dist: 3, aspect: 0.5 },
  museumR: { yaw: -46, target: [0.0, 0.98, 0], span: 2.2, dist: 3, aspect: 0.5 },
  front: { yaw: 0, target: [0, 1.0, 0], span: 2.1, dist: 7, aspect: 0.48 },
  left: { yaw: 90, target: [0, 1.0, 0], span: 2.05, dist: 7, aspect: 0.4 },
  back: { yaw: 180, target: [0, 1.0, 0], span: 2.05, dist: 7, aspect: 0.48 },
  bust: { yaw: 22, target: [0.02, 1.62, 0.008], span: 0.86, dist: 3, aspect: 1 },
  bustR: { yaw: -46, target: [0, 1.62, 0], span: 0.86, dist: 3, aspect: 0.95 },
  head: { yaw: 22, target: [0.07, 1.84, 0.03], span: 0.4, dist: 3, aspect: 1 },
  headR: { yaw: -46, target: [0.07, 1.84, 0.03], span: 0.4, dist: 3, aspect: 1 },
  hips: { yaw: 22, target: [0.09, 1.0, 0.036], span: 0.62, dist: 3, aspect: 1.05 },
  hipsR: { yaw: -46, target: [0.03, 1.0, 0], span: 0.62, dist: 3, aspect: 1 },
  sun: { yaw: 30, target: [-0.28, 1.72, 0.08], span: 0.3, dist: 3, aspect: 0.8 },
};
