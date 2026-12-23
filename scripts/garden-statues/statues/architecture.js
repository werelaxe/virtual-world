/**
 * Архитектура (ЛС-59, position 54 of the Summer Garden) as one implicit sculpt: a nude leaning with her left elbow on a pier of rough
 * hewn blocks, the dividers in that hand; with the other she holds a half-unrolled plan before her thighs.
 *
 * Frame: metres, y up, the slab stands on y = 0, its name ARCHITETTVRA faces +z, her left is +x (`SHIFT` centres it on the pedestal).
 * Every point was triangulated by eye from two photographs of the original (the Russian Museum: 31 degrees to her left; the garden:
 * 12 degrees to her right). How to look at it and how to bake it: scripts/garden-statues/sculpt.mjs.
 */
import { V, M3, sphere, ellipsoid, cone, box, union, add, carve, move, scale, intersect, displace, noise3, hash } from '../../horse-tamers/lib/sdf.js';
import { foot, hand, limb } from '../lib/anatomy.js';
import { trunk, leg, arm, frame, shoulders, armpit, breast, nipple, navel, furrow, wide } from '../lib/body.js';
import { face, ear } from '../lib/face.js';
import { waveLock, comb } from '../lib/hair.js';
import { slab } from '../lib/plinth.js';
import { handmade } from '../lib/cloth.js';
import { sheet, rolled, viewFrame } from '../lib/sheet.js';

/** From the throat up the cells are half as wide (lib/cast.js). */
export const FINE = 1.665;
export const BOUNDS = [-0.41, -0.01, -0.26, 0.45, 2.03, 0.24];
const EDGE = 0.092, SHIFT = [0.03, 0, 0.09];

const J = {
  hipR: [-0.305, 0.975, -0.03], kneeR: [-0.226, 0.655, -0.004], ankleR: [-0.104, 0.174, -0.052],
  hipL: [-0.118, 0.97, -0.016], kneeL: [-0.108, 0.678, 0.042], ankleL: [0.008, 0.17, -0.036],
  shR: [-0.24, 1.596, -0.06], elR: [-0.214, 1.366, -0.004], wrR: [0.05, 1.243, -0.004],
  shL: [0.078, 1.556, -0.134], elL: [0.232, 1.285, -0.166], wrL: [0.264, 1.462, -0.1],
  head: [-0.081, 1.857, -0.104],
};
const HEAD_S = 1.05, HEAD_R = M3.mul(M3.euler(-60, 0, 0), M3.rotZ(3));
const skull = (p) => M3.apply(HEAD_R, V.mul(p, HEAD_S));
const orth = (v, y) => V.norm(V.sub(v, V.mul(y, V.dot(v, y))));
const HAND_R = (() => { const y = V.norm([0.96, -0.03, -0.26]), z = orth([0.1, 0.42, 0.9], y); return M3.fromAxes(V.mul(V.cross(y, z), -1), y, z); })();
const HAND_L = (() => { const y = V.norm([0.74, 0.56, -0.38]), z = orth([-0.5, 0.1, -0.86], y); return M3.fromAxes(V.cross(y, z), y, z); })();

/* Drawn over the museum photograph: `u` to the right of the axis from 31 degrees, `w` towards that camera, 3 m away at y = 1.2. */
const YAW = 31, VIEW = viewFrame(YAW), seen = (u, v, w) => { const k = (3 - w) / 3; return [u * k, 1.2 + (v - 1.2) * k, w]; }, point = (u, v, w) => VIEW.at(...seen(u, v, w));

function nude() {
  let f = trunk([
    [-0.205, 0.892, -0.03, 0.05, 0.04, 0.05, 3], [-0.208, 0.925, -0.032, 0.132, 0.083, 0.1, 3], [-0.212, 0.975, -0.034, 0.172, 0.103, 0.12, 4], [-0.212, 1.05, -0.038, 0.179, 0.112, 0.122, 5], [-0.2, 1.125, -0.046, 0.17, 0.118, 0.106, 6],
    [-0.172, 1.205, -0.058, 0.151, 0.117, 0.094, 8], [-0.136, 1.295, -0.076, 0.143, 0.109, 0.09, 12], [-0.102, 1.385, -0.1, 0.152, 0.106, 0.096, 16], [-0.076, 1.475, -0.12, 0.158, 0.097, 0.097, 20],
    [-0.07, 1.552, -0.128, 0.14, 0.078, 0.084, 20], [-0.072, 1.607, -0.124, 0.092, 0.054, 0.062, 18], [-0.072, 1.647, -0.12, 0.047, 0.035, 0.041, 15]]);
  const C = frame([-0.052, 1.64, -0.078], [0.13, 1, -0.1], [0.32, 0, 0.94]);
  f = shoulders(f, { C, head: J.head, skull, sh: { L: J.shL, R: J.shR }, el: { L: J.elL, R: J.elR }, neck: 0.063, turn: -1 });
  const aR = arm({ sh: J.shR, el: J.elR, wr: J.wrR, into: V.add(J.wrR, M3.apply(HAND_R, [0, 0.045, -0.002])), front: [0.3, 0.2, 1], s: 1.1, r: 1.16 });
  const aL = arm({ sh: J.shL, el: J.elL, wr: J.wrL, into: V.add(J.wrL, M3.apply(HAND_L, [0, 0.04, -0.002])), front: [0.3, 0.4, 0.9], s: 1.08, r: 1.14, sharp: true });
  f = add(f, [[aR.field, 0.034], [aL.field, 0.034]]);
  const lR = leg({ hip: J.hipR, knee: J.kneeR, ankle: J.ankleR, front: [-0.3, 0, 1], side: -1, s: 1.08, thigh: 1.04 }), lL = leg({ hip: J.hipL, knee: J.kneeL, ankle: J.ankleL, front: [0.05, 0, 1], side: 1, s: 1.12, thigh: 1.02 });
  f = add(f, [[union(0, lR.field, lL.field), 0.045]]);
  f = add(f, [[wide(ellipsoid([-0.196, 1.1, 0.03], [0.1, 0.1, 0.056])), 0.04], [wide(ellipsoid([-0.29, 0.955, -0.104], [0.086, 0.1, 0.076])), 0.04], [wide(ellipsoid([-0.126, 0.955, -0.108], [0.086, 0.1, 0.074])), 0.04]]);
  const bR = breast([-0.122, 1.512, -0.014], M3.rotY(8), 0.064, 1.2), bL = breast([0.036, 1.492, -0.068], M3.rotY(30), 0.064, 1.2);
  f = add(f, [[bR.field, 0.03], [bL.field, 0.03]]);
  // the fleshy bend of her right arm
  f = add(f, [[wide(ellipsoid(V.add(V.lerp(J.elR, J.wrR, 0.2), [0, 0.004, 0.002]), [0.088, 0.062, 0.06], M3.rotZ(-22))), 0.03]]);
  f = carve(f, [
    armpit(f, [[[0.088, 1.485, 0.0], 0.2], [[0.093, 1.462, -0.01], 0.6], [[0.094, 1.44, -0.03], 1], [[0.09, 1.41, -0.05], 1]], 0.005, 0.03),
    navel(f, [-0.156, 1.182, 0.1]),
    furrow(f, [[-0.038, 1.565, 0.2], [-0.05, 1.5, 0.2], [-0.058, 1.43, 0.2]], 0.005, 0.034, 0.9),
    // the groins, before the plan covers them
    furrow(f, [[-0.345, 1.09, 0.2], [-0.3, 1.035, 0.2], [-0.25, 0.985, 0.2]], 0.005, 0.03, 0.7), furrow(f, [[-0.09, 1.08, 0.2], [-0.13, 1.03, 0.2], [-0.18, 0.985, 0.2]], 0.005, 0.03, 0.7),
    furrow(f, [[-0.085, 1.57, -0.3], [-0.115, 1.4, -0.3], [-0.16, 1.24, -0.3], [-0.205, 1.07, -0.3]], 0.008, 0.036, 0.6),
    furrow(f, [[-0.208, 1.0, -0.3], [-0.208, 0.94, -0.3], [-0.207, 0.88, -0.2]], 0.011, 0.02, 0.1)]);
  f = add(f, [...nipple(f, bR.tip, bR.out, 0.85), ...nipple(f, bL.tip, bL.out, 0.85)]);
  return add(f, [[foot(J.ankleR, [-0.62, 0, 0.785], -1, EDGE + 0.003, 0.93), 0.024], [foot(J.ankleL, [0.33, 0, 0.94], 1, EDGE + 0.001, 0.95), 0.024]]);
}

function hands() {
  const right = hand(J.wrR, HAND_R, { curl: [[8, 12, 6], [12, 14, 8], [14, 16, 10], [16, 18, 10]], spread: [6, -4, -12, -20], thumb: [[0.6, 0.8, 0.05], [0.5, 0.86, 0.02], [0.46, 0.88, 0.0]], knuckle: 0.6 }, 1.06, 1.3);
  const left = hand(J.wrL, HAND_L, { curl: [[72, 84, 30], [68, 84, 32], [64, 84, 34], [66, 82, 34]], spread: [8, 2, -5, -13], thumb: [[0.7, 0.68, -0.24], [0.72, 0.68, -0.14], [0.7, 0.7, -0.1]], knuckle: 0.7 }, 1.02, 1.35);
  return union(0, right, left);
}

/** The dividers: two legs shut against each other, a round hinge between two cheeks. */
const DIV = { top: [0.332, 1.578, -0.088], tip: [0.208, 1.286, -0.0335] };
function dividers() {
  const { top, tip } = DIV, y = V.norm(V.sub(top, tip)), z = orth([0.5, 0, 0.86], y), x = V.cross(y, z), R = M3.fromAxes(x, y, z), L = V.dist(top, tip), at = (a, b, c) => V.add(tip, M3.apply(R, [a, b * L, c]));
  const legs = [1, -1].map((s) => union(0.002, ...[[0.0, 0.004, 0.0035], [0.3, 0.0075, 0.0065], [0.62, 0.0105, 0.009]].map(([t, w, d], i, all) => {
    const [t1, w1, d1] = all[i + 1] || [0.92, 0.012, 0.0105];
    return union(0.001, cone(at(s * w, t, 0), at(s * w1, t1, 0), d, d1), cone(at(s * w * 0.4, t, d * 0.35), at(s * w1 * 0.5, t1, d1 * 0.35), d * 0.75, d1 * 0.75));
  })));
  const f = union(0.0006, ...legs), hinge = add(ellipsoid(at(0, 0.985, 0), [0.0225, 0.0215, 0.0135], R), [[ellipsoid(at(0, 1.05, 0), [0.012, 0.013, 0.0095], R), 0.006]]);
  return add(carve(f, [[limb([[...at(0, 0.1, 0.0125), 0.0026], [...at(0, 0.45, 0.015), 0.0034], [...at(0, 0.88, 0.0175), 0.0034]]), 0.002]]), [[hinge, 0.003]]);
}

function headLocal() {
  const f = add(face({ width: 1.04, jaw: 1.1, cheek: 0.005, bone: 0.6, smile: 0.0008, mouth: 0.0208, lips: 0.86, open: 0.95, eyes: 1.2, socket: 0.9, chin: 0.0085, brow: 1.05, nose: 1.06 }), [[ear(1, [0.0745, -0.018, -0.036], 1.08), 0.005], [ear(-1, [0.0745, -0.018, -0.036], 1.08), 0.005], ...[1, -1].map((s) => [wide(ellipsoid([0.0385 * s, -0.066, 0.012], [0.024, 0.04, 0.044], M3.rotX(-24)), 0.03), 0.03])]);
  const { c, r, lay, locks } = comb([0, 0.034, -0.01], [0.083, 0.099, 0.096]);
  const cap = intersect(ellipsoid(c, r), (() => { const g = (x, y, z) => { const ax = Math.abs(x); return z * 0.8 - (y - 0.055 + ax * 0.35) * 0.62 - 0.044; }; g.b = [-1, -1, -1, 1, 1, 1]; return g; })(), 0.006);
  for (const s of [1, -1]) {
    // parted over the brow, in deep waves to both sides and back
    lay([[2 * s, 56, 0.004, 0.6], [14 * s, 62, 0.01, 1], [46 * s, 74, 0.009, 1.1], [110 * s, 78, 0.006, 1.05], [160 * s, 62, 0.006, 0.9]], 0.0145, { strands: 4, thin: 0.46, phase: 0.5, wave: 0.42, waves: 2.6 });
    lay([[4 * s, 46, 0.004, 0.6], [18 * s, 51, 0.012, 1.05], [44 * s, 60, 0.011, 1.15], [86 * s, 66, 0.008, 1.1], [142 * s, 58, 0.007, 0.9]], 0.0155, { strands: 4, thin: 0.46, phase: 1.7, wave: 0.46, waves: 2.8 });
    lay([[9 * s, 37, 0.003, 0.6], [25 * s, 41, 0.012, 1.05], [47 * s, 47, 0.013, 1.15], [80 * s, 52, 0.011, 1.15], [128 * s, 50, 0.01, 1]], 0.0155, { strands: 4, thin: 0.46, phase: 2.9, wave: 0.48, waves: 2.8 });
    lay([[20 * s, 31, 0.001, 0.55], [36 * s, 32, 0.01, 1], [56 * s, 34, 0.014, 1.15], [84 * s, 38, 0.015, 1.2], [122 * s, 40, 0.014, 1]], 0.0155, { strands: 4, thin: 0.46, phase: 0.2, wave: 0.46, waves: 2.6 });
    lay([[38 * s, 25, 0.0, 0.5], [54 * s, 22, 0.007, 1], [72 * s, 20, 0.013, 1.15], [94 * s, 24, 0.018, 1.2], [122 * s, 29, 0.017, 1.05]], 0.0155, { strands: 4, thin: 0.46, phase: 1.3, wave: 0.44, waves: 2.4 });
    lay([[50 * s, 15, 0.0, 0.5], [63 * s, 10, 0.006, 1], [78 * s, 8, 0.013, 1.1], [98 * s, 11, 0.02, 1.2], [124 * s, 17, 0.019, 1.05]], 0.0145, { strands: 4, thin: 0.46, phase: 2.5, wave: 0.4, waves: 2.2 });
    // from behind the ear the strands sweep down and back into the roll over the nape
    lay([[96 * s, 0, 0.004, 0.6], [108 * s, -6, 0.014, 1], [126 * s, -10, 0.022, 1.15], [150 * s, -8, 0.018, 1.1], [172 * s, -2, 0.01, 0.9]], 0.0145, { strands: 4, thin: 0.46, phase: 0.6, wave: 0.18, wind: 0.5 });
    lay([[96 * s, -12, 0.002, 0.6], [108 * s, -19, 0.012, 1], [126 * s, -25, 0.021, 1.15], [150 * s, -25, 0.026, 1.1], [174 * s, -18, 0.024, 0.9]], 0.0145, { strands: 4, thin: 0.46, phase: 1.8, wave: 0.18, wind: 0.5 });
    lay([[100 * s, -25, 0.0, 0.55], [112 * s, -33, 0.008, 1], [130 * s, -40, 0.015, 1.1], [152 * s, -42, 0.02, 1.05], [175 * s, -34, 0.021, 0.9]], 0.0135, { strands: 4, thin: 0.46, phase: 3.0, wave: 0.18, wind: 0.5 });
    lay([[104 * s, 10, 0.012, 0.6], [122 * s, 7, 0.02, 1.1], [146 * s, 9, 0.014, 1.1], [170 * s, 14, 0.004, 0.9]], 0.0145, { strands: 4, thin: 0.46, phase: 0.1, wave: 0.2, wind: 0.5 });
    lay([[118 * s, 38, 0.012, 0.6], [140 * s, 32, 0.014, 1], [162 * s, 27, 0.012, 0.9]], 0.015, { phase: 1.1, wave: 0.2 });
  }
  // the knot behind the crown: a strand wound twice
  const K = [0, 0.028, -0.129], ring = []; for (let i = 0; i <= 12; i++) { const a = (110 + i * 48) * Math.PI / 180, q = 0.0225 - 0.0009 * i; ring.push([K[0] + q * Math.cos(a), K[1] + q * Math.sin(a), K[2] - 0.0012 * i, 0.0135 - 0.0003 * i]); }
  locks.push(waveLock(ring, (p) => V.norm([(p[0] - K[0]) * 0.6, (p[1] - K[1]) * 0.6, -0.016]), { strands: 3, wind: 0.8, k: 0.0016, thin: 0.55, steps: 56 }), ellipsoid(V.add(K, [0, 0, 0.012]), [0.026, 0.026, 0.02]));
  return add(f, [[add(cap, locks.map((l) => [l, 0.005])), 0.004]]);
}
const headOn = () => move(scale(headLocal(), HEAD_S), HEAD_R, J.head);

/** The lock that has come loose: from the nape in two waves over the slope of her left shoulder. */
function tress() {
  const root = (p) => V.add(J.head, skull(p)), o = (p) => V.norm([p[0] + 0.03, 0.12, p[2] + 0.115]);
  const w = (u, v, d, r) => [...VIEW.at(u, v, d), r];
  const path = [[...root([0.006, -0.055, -0.078]), 0.016], w(0.066, 1.758, -0.146, 0.023), w(0.093, 1.738, -0.158, 0.0265), w(0.098, 1.716, -0.164, 0.0275), w(0.078, 1.695, -0.166, 0.0275), w(0.074, 1.675, -0.166, 0.0265), w(0.098, 1.654, -0.162, 0.025), w(0.116, 1.632, -0.154, 0.021), w(0.12, 1.608, -0.144, 0.0145), w(0.13, 1.59, -0.136, 0.005)];
  return waveLock(path, o, { strands: 5, wind: 0.5, waves: 2.5, wave: 0.1, thin: 0.36, k: 0.003, steps: 60 });
}

/* ------------------------------------------------------------------------------------------------ the plan */

const ROLL = [[-0.362, 0.758, -0.165, 0.0245], [-0.3, 0.782, -0.092, 0.0255], [-0.225, 0.81, -0.018, 0.027], [-0.15, 0.838, 0.034, 0.0285], [-0.105, 0.86, 0.058, 0.0305], [-0.075, 0.876, 0.084, 0.032], [-0.06, 0.888, 0.11, 0.0325]];

function plan(body) {
  const edge = [[0.262, 1.2, 0.045], [0.267, 1.15, 0.045], [0.258, 1.1, 0.045], [0.235, 1.06, 0.03], [0.2, 1.035, 0.02], [0.16, 1.003, 0.02], [0.13, 0.965, 0.03], [0.1, 0.925, 0.035], [0.05, 0.875, 0.045], [0, 0.846, 0.045], [-0.045, 0.84, 0.04], [-0.1, 0.848, 0.03], [-0.2, 0.815, -0.03], [-0.29, 0.785, -0.12],
    [-0.302, 0.84, -0.11], [-0.296, 0.9, -0.09], [-0.28, 0.95, -0.08], [-0.25, 1.0, -0.07], [-0.222, 1.05, -0.055], [-0.196, 1.087, -0.045], [-0.155, 1.112, -0.03], [-0.123, 1.13, -0.015], [-0.114, 1.155, 0], [-0.095, 1.177, 0.01], [-0.05, 1.172, 0.035], [0.03, 1.164, 0.05], [0.1, 1.166, 0.065], [0.16, 1.176, 0.07], [0.2, 1.2, 0.055], [0.235, 1.222, 0.03]].map((p) => seen(...p));
  const through = [[0.25, 1.21, 0.028], [0.262, 1.14, 0.045], [0.225, 1.06, 0.034], [0.16, 1.01, 0.03], [0.1, 0.93, 0.036], [0.05, 0.88, 0.04], [0, 0.85, 0.036], [-0.05, 0.85, 0.03], [-0.13, 0.84, 0.0], [-0.22, 0.81, -0.05], [-0.29, 0.785, -0.13], [-0.29, 0.9, -0.105], [-0.25, 1.0, -0.08], [-0.2, 1.08, -0.06], [-0.13, 1.12, -0.02], [-0.1, 1.17, 0.006], [-0.03, 1.165, 0.046], [0.05, 1.16, 0.062], [0.13, 1.165, 0.07], [0.19, 1.185, 0.06], [0.16, 1.1, 0.062], [0.05, 1.06, 0.07], [0.03, 0.97, 0.066]].map((p) => seen(...p));
  const S = sheet({ yaw: YAW, edge, through, over: body, gap: 0.0065, soft: 0.036, thick: 0.0105 }), W = (list) => list.map(([u, v, w, r]) => [...point(u, v, w), r]);
  const on = (u, v, r, up = 0) => { const [a, b] = seen(u, v, 0.03); return [...VIEW.at(a, b, S.depth(a, b) + up), r]; };
  // between her thighs the sheet dips: the stone behind it is left standing there
  const behind = [[-0.186, 0.9], [-0.18, 0.86]].map(([u, v]) => { const [a, b] = seen(u, v, 0.03); return [ellipsoid(VIEW.at(a, b, S.depth(a, b) - 0.013), [0.02, 0.034, 0.015]), 0.008]; });
  // the winding stands before the sheet, which turns up into it; the upper edge curls back at the groin
  const roll = rolled(W(ROLL), { ends: [false, true], turns: 1.9, sense: -1, groove: 0.0026 });
  const lip = limb([on(-0.196, 1.087, 0.0055), on(-0.155, 1.112, 0.0062), on(-0.126, 1.128, 0.0078, 0.003), on(-0.115, 1.155, 0.0085, 0.005), on(-0.095, 1.175, 0.0078, 0.002), on(-0.05, 1.171, 0.0062), on(0.03, 1.163, 0.006), on(0.1, 1.165, 0.006), on(0.16, 1.175, 0.0058)]);
  // the architect's lines, scratched into the marble: a gate with its columns and steps
  const scratch = (a, b) => limb([0, 0.34, 0.67, 1].map((t) => on(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, 0.0012, 0.0058))), turn = (x, y) => [0.0 + x * 0.94 + y * 0.34, 0.935 + y * 0.94 - x * 0.34];
  const lines = [[[-0.055, 0], [0.055, 0]], [[-0.05, 0.008], [0.05, 0.008]], [[-0.045, 0.01], [-0.045, 0.1]], [[-0.03, 0.01], [-0.03, 0.1]], [[0.045, 0.01], [0.045, 0.1]], [[0.03, 0.01], [0.03, 0.1]], [[-0.052, 0.1], [0.052, 0.1]], [[-0.052, 0.11], [0.052, 0.11]], [[-0.05, 0.112], [0, 0.138]], [[0.05, 0.112], [0, 0.138]]].map(([a, b]) => [scratch(turn(...a), turn(...b)), 0.0008]);
  // what is still rolled up of the upper end, under her forefinger
  const upper = rolled(W([[0.186, 1.282, 0.045, 0.0175], [0.226, 1.262, 0.036, 0.0185], [0.266, 1.244, 0.02, 0.0185]]), { ends: [true, true], turns: 1.4, groove: 0.0022 });
  return add(carve(handmade(S, 0.0007), lines), [[roll, 0.03], [lip, 0.004], [upper, 0.004], ...behind]);
}

/* ------------------------------------------------------------------------------------------------ pier and ground */

/** One course of the pier: a block with a smooth draft round every face and the rest left rough from the point. */
function block(x0, x1, y0, y1, z0, z1, seed) {
  const c = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], h = [(x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2], draft = 0.0145, out = 0.0042;
  const core = box(c, h, 0.004), bosses = [box(c, [h[0] + out, h[1] - draft, h[2] - draft], 0.003), box(c, [h[0] - draft, h[1] - draft, h[2] + out], 0.003)];
  // the point leaves short slanting pits
  const rough = (f) => displace(f, (x, y, z) => { const p = x * 0.8 + z * 0.8; return 0.0021 * noise3((p + y * 0.7) * 62 + seed, (y - p * 0.6) * 150, (z - x) * 40) + 0.0012 * noise3(p * 230, y * 230 + seed, (z - x) * 90); }, 0.0034, 0.012);
  return union(0.0015, core, ...bosses.map(rough));
}

function pier() {
  const Y = [0.375, 0.545, 0.72, 0.89, 1.066, 1.214], gap = 0.0075, parts = [];
  // the plain foot with its small moulding
  for (const [x0, x1, z0, z1] of [[0.064, 0.256, -0.141, -0.059], [-0.05, 0.17, -0.232, -0.166]]) {
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, hx = (x1 - x0) / 2, hz = (z1 - z0) / 2;
    parts.push(box([cx, 0.27, cz], [hx - 0.004, 0.102, hz - 0.004], 0.003), box([cx, 0.202, cz], [hx + 0.004, 0.007, hz + 0.004], 0.004), box([cx, 0.13, cz], [hx + 0.009, 0.066, hz + 0.009], 0.004));
    for (let i = 0; i + 1 < Y.length; i++) if (z1 > -0.1 || i < 4) parts.push(block(x0, x1, Y[i] + gap, Y[i + 1] - gap, z0, z1, hash(i, 7, x0 < 0 ? 1 : 0) * 50));
  }
  // the joints between the courses, and the core that ties the two parts
  parts.push(box([0.16, 0.72, -0.1], [0.087, 0.5, 0.032], 0.002), box([0.06, 0.57, -0.199], [0.101, 0.33, 0.027], 0.002), box([0.112, 0.57, -0.15], [0.044, 0.5, 0.04], 0.002));
  // her elbow lies on a cushion of stone cut back from the edges
  parts.push(box([0.158, 1.222, -0.112], [0.082, 0.018, 0.05], 0.008));
  return move(union(0.0015, ...parts), M3.rotX(-3.5), [0, 0, 0], [0, 0.1, -0.055]);
}

/** The slab follows what stands on it: its left front corner is taken off, its back drawn in behind the pier. */
const PLAN = [[-0.252, 0.118], [0.176, 0.12], [0.262, 0.035], [0.262, -0.09], [0.168, -0.246], [-0.17, -0.246], [-0.257, -0.17]];
function ground() {
  const top = (x, z) => 0.0022 * Math.sin(x * 27 + 1) * Math.sin(z * 25) - 0.014 * Math.max(0, x + 0.05) / 0.2;
  const base = slab({ half: [0.27, 0.183], cut: 0, h: EDGE, top, name: ['ARCHITETTVRA', -0.232, 0.166, 0.026, 0.183, 0.034], seed: 540 });
  const E = PLAN.map(([x, z], i) => { const [u, w] = PLAN[(i + 1) % PLAN.length], l = Math.hypot(u - x, w - z), n = [(z - w) / l, (u - x) / l]; return [...n, n[0] * x + n[1] * z]; });
  const cut = (x, y, z) => { let m = -1; for (const [a, b, c] of E) m = Math.max(m, a * x + b * z - c); return m; }; cut.b = [-1, -1, -1, 1, 1, 1];
  return intersect(move(base, null, [0, 0, -0.063]), displace(cut, (x, y, z) => 0.002 * noise3(x * 16, y * 20, z * 16), 0.002, 0.02), 0.005);
}

export function build(params = {}) {
  const want = (name) => !params.parts || params.parts.includes(name), parts = [];
  if (want('ground')) parts.push([ground(), 0.004]);
  if (want('pier')) parts.push([pier(), 0.003]);
  const body = want('nude') || want('plan') ? nude() : null;
  if (want('nude')) parts.push([body, 0.006]);
  if (want('head')) parts.push([headOn(), 0.013], [tress(), 0.005]);
  if (want('plan')) parts.push([plan(body), 0.003]);
  if (want('hands')) parts.push([hands(), 0.01], [dividers(), 0.002]);
  const [first, ...rest] = parts;
  return move(add(first[0], rest), null, SHIFT);
}

const eye = (yaw, u, y, span, dist, aspect) => { const a = yaw * Math.PI / 180; return { yaw, target: [SHIFT[0] + u * Math.cos(a), y, SHIFT[2] - u * Math.sin(a)], span, dist, aspect }; };
export const VIEWS = {
  // the museum photograph: the camera 3 m away; the garden one from below, 5 m away
  museum: eye(31, 0.0, 0.98, 2.2, 3, 0.5), garden: eye(-12, -0.03, 0.98, 2.2, 5, 0.5),
  bust: eye(31, 0.03, 1.6, 0.86, 3, 1), bustG: eye(-12, -0.02, 1.6, 0.86, 5, 1), head: eye(31, 0.0, 1.84, 0.42, 3, 1), headG: eye(-12, -0.09, 1.84, 0.42, 5, 1), headF: eye(-55, 0.02, 1.84, 0.42, 3, 1),
  plan: eye(31, -0.04, 1.0, 0.72, 3, 1.05), crook: eye(75, 0.1, 1.42, 0.5, 3, 0.8), crook2: eye(0, 0.2, 1.42, 0.5, 3, 0.8), hand: eye(31, 0.24, 1.42, 0.5, 3, 0.8), legs: eye(31, 0, 0.44, 1.0, 3, 0.72),
  front: eye(0, 0, 1.0, 2.1, 7, 0.48), left: eye(90, 0, 1.0, 2.05, 7, 0.4), right: eye(-90, 0, 1.0, 2.05, 7, 0.4), back: eye(180, 0, 1.0, 2.05, 7, 0.48),
};
