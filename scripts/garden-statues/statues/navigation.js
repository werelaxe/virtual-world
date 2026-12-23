/**
 * Мореплавание (ЛС-61, position 55 of the Summer Garden) as one implicit sculpt: a nude who leans her right elbow on a ship's
 * rudder with carved panels, a round compass card in that hand; the other holds a sea chart that unrolls over her thighs, runs round
 * her hip and is still rolled up at its far end, standing at her left. She looks away to her left, a diadem in her hair.
 *
 * Frame: metres, y up, the slab stands on y = 0, its name NAVIGATIONE faces +z, her left is +x.
 * Shaped by eye against photographs of the original in the Russian Museum (33 degrees to her right, 1.86 mm per pixel) and in the
 * garden (11 degrees to her left, from below). How to look at it and how to bake it: scripts/garden-statues/sculpt.mjs.
 */
import { V, M3, sphere, ellipsoid, box, cone, torus, spline, union, add, carve, move, scale, intersect, displace, noise3, smoothstep } from '../../horse-tamers/lib/sdf.js';
import { foot, hand, limb } from '../lib/anatomy.js';
import { trunk, leg, arm, frame, shoulders, armpit, breast, nipple, navel, furrow, wide } from '../lib/body.js';
import { face, ear } from '../lib/face.js';
import { waveLock, comb } from '../lib/hair.js';
import { slab } from '../lib/plinth.js';
import { handmade } from '../lib/cloth.js';
import { sheet, rolled, outline, viewFrame } from '../lib/sheet.js';

/** From the throat up the cells are half as wide (lib/cast.js). */
export const FINE = 1.66;
export const BOUNDS = [-0.42, -0.01, -0.35, 0.44, 2.03, 0.32];
const EDGE = 0.095;

const J = {
  hipR: [-0.055, 0.965, 0.07], kneeR: [-0.098, 0.645, 0.148], ankleR: [-0.049, 0.172, -0.088],
  hipL: [0.115, 0.955, 0.028], kneeL: [0.101, 0.632, 0.058], ankleL: [0.042, 0.168, -0.004],
  shR: [-0.158, 1.582, -0.066], elR: [-0.298, 1.33, -0.112], wrR: [-0.282, 1.25, 0.076],
  shL: [0.178, 1.588, 0.066], elL: [0.268, 1.298, 0.102], wrL: [0.158, 1.092, 0.216],
  head: [0.008, 1.83, 0.082],
};
const HEAD_S = 0.95, HEAD_R = M3.mul(M3.euler(54, 0, 0), M3.rotX(4));
const skull = (p) => M3.apply(HEAD_R, V.mul(p, HEAD_S));
const orth = (v, y) => V.norm(V.sub(v, V.mul(y, V.dot(v, y))));
const HAND_R = (() => { const y = V.norm([0.6, -0.34, 0.72]), z = orth([-0.72, 0.1, 0.68], y); return M3.fromAxes(V.mul(V.cross(y, z), -1), y, z); })();
const HAND_L = (() => { const y = V.norm([-0.5, -0.86, 0.06]), z = orth([0.12, 0.05, 1], y); return M3.fromAxes(V.cross(y, z), y, z); })();

function nude() {
  let f = trunk([
    [0.03, 0.892, 0.04, 0.05, 0.04, 0.05, 0], [0.03, 0.925, 0.042, 0.134, 0.084, 0.1, 0], [0.032, 0.975, 0.042, 0.176, 0.103, 0.12, -2], [0.034, 1.05, 0.034, 0.182, 0.112, 0.12, -5], [0.032, 1.13, 0.022, 0.17, 0.114, 0.102, -9],
    [0.027, 1.22, 0.008, 0.153, 0.113, 0.092, -13], [0.021, 1.31, -0.004, 0.147, 0.106, 0.09, -17], [0.014, 1.41, -0.012, 0.157, 0.103, 0.097, -21], [0.01, 1.505, -0.014, 0.162, 0.096, 0.097, -24],
    [0.009, 1.58, -0.01, 0.142, 0.075, 0.084, -25], [0.009, 1.635, -0.002, 0.092, 0.05, 0.062, -25], [0.009, 1.675, 0.004, 0.047, 0.035, 0.041, -24]]);
  const C = frame([-0.008, 1.648, 0.027], [0.02, 1, -0.02], [-0.42, 0, 0.91]);
  f = shoulders(f, { C, head: J.head, skull, sh: { L: J.shL, R: J.shR }, el: { L: J.elL, R: J.elR }, neck: 0.058, turn: 1, pit: 0.45 });
  const aR = arm({ sh: J.shR, el: J.elR, wr: J.wrR, front: [0.5, 0.1, 0.86], s: 1.07, r: 1.12, sharp: true });
  const aL = arm({ sh: J.shL, el: J.elL, wr: J.wrL, into: V.add(J.wrL, M3.apply(HAND_L, [0, 0.04, -0.002])), front: [-0.2, 0.1, 0.97], s: 1.07, r: 1.12 });
  f = add(f, [[aR.field, 0.034], [aL.field, 0.034]]);
  const lR = leg({ hip: J.hipR, knee: J.kneeR, ankle: J.ankleR, front: [-0.34, 0, 0.94], side: -1, s: 1.06, thigh: 1.08 }), lL = leg({ hip: J.hipL, knee: J.kneeL, ankle: J.ankleL, front: [0.08, 0, 1], side: 1, s: 1.08, thigh: 1.06 });
  f = add(f, [[union(0, lR.field, lL.field), 0.045], [ellipsoid(V.add(J.wrR, M3.apply(HAND_R, [0, 0.016, -0.004])), [0.026, 0.034, 0.02], HAND_R), 0.012]]);
  // the belly, the seat
  f = add(f, [[wide(ellipsoid([0.022, 1.12, 0.098], [0.1, 0.1, 0.056])), 0.04], [wide(ellipsoid([-0.052, 0.955, -0.03], [0.086, 0.1, 0.078])), 0.04], [wide(ellipsoid([0.112, 0.955, -0.036], [0.086, 0.1, 0.076])), 0.04]]);
  const bR = breast([-0.082, 1.468, 0.045], M3.rotY(-33), 0.064, 1.25), bL = breast([0.061, 1.472, 0.083], M3.rotY(-10), 0.064, 1.25);
  f = add(f, [[bR.field, 0.034], [bL.field, 0.034]]);
  f = carve(f, [
    armpit(f, [[[-0.152, 1.535, 0.02], 0.1], [[-0.157, 1.48, 0.01], 0.75], [[-0.156, 1.43, -0.02], 1]], 0.006, 0.026),
    armpit(f, [[[0.152, 1.51, 0.13], 0.1], [[0.155, 1.475, 0.13], 0.75], [[0.156, 1.43, 0.11], 1]], 0.0055, 0.03),
    navel(f, [-0.002, 1.236, 0.2]),
    // the groins over the thighs
    furrow(f, [[-0.13, 1.08, 0.2], [-0.095, 1.03, 0.2], [-0.04, 0.985, 0.2]], 0.005, 0.03, 0.7), furrow(f, [[0.165, 1.07, 0.2], [0.13, 1.02, 0.2], [0.075, 0.98, 0.2]], 0.005, 0.03, 0.7),
    furrow(f, [[0.052, 1.54, -0.2], [0.05, 1.38, -0.2], [0.045, 1.22, -0.2], [0.035, 1.07, -0.2]], 0.008, 0.036, 0.6),
    furrow(f, [[0.031, 1.0, -0.2], [0.03, 0.94, -0.2], [0.03, 0.88, -0.15]], 0.011, 0.02, 0.1)]);
  f = add(f, [...nipple(f, bR.tip, bR.out, 0.85), ...nipple(f, bL.tip, bL.out, 0.85)]);
  return add(f, [[foot(J.ankleR, [-0.63, 0, 0.78], -1, EDGE + 0.003, 0.95), 0.024], [foot(J.ankleL, [0.18, 0, 0.98], 1, EDGE + 0.001, 0.95), 0.024]]);
}

/* ------------------------------------------------------------------------------------------------ head */

function headLocal() {
  const f = add(face({ width: 1.02, jaw: 0.95, cheek: 0.0055, bone: 0.7, smile: 0.0012, mouth: 0.0205, lips: 0.92, open: 0.85, eyes: 1.12, socket: 0.95, chin: 0.0075, brow: 1.0, nose: 1.06 }), [[ear(1, [0.0735, -0.016, -0.03], 1.02), 0.005], [ear(-1, [0.0735, -0.016, -0.03], 1.02), 0.005],
    ...[1, -1].map((s) => [wide(ellipsoid([0.034 * s, -0.06, 0.016], [0.0225, 0.038, 0.043], M3.rotX(-24)), 0.03), 0.03])]);
  const { c, r, lay, locks } = comb([0, 0.042, -0.012], [0.083, 0.106, 0.097]);
  const cap = intersect(ellipsoid(c, r), (() => { const g = (x, y, z) => { const ax = Math.abs(x); return z * 0.8 - (y - 0.055 + ax * 0.35) * 0.62 - 0.044; }; g.b = [-1, -1, -1, 1, 1, 1]; return g; })(), 0.006);
  for (const s of [1, -1]) {
    const o = (phase, wave = 0.42, waves = 2.4) => ({ strands: 4, thin: 0.46, phase, wave, waves });
    // drawn back from the brow in thick waves over the ears to the knot
    lay([[4 * s, 37, 0.001, 0.6], [20 * s, 38, 0.009, 1.0], [44 * s, 44, 0.013, 1.1], [84 * s, 44, 0.011, 1.1], [138 * s, 30, 0.012, 1], [167 * s, 8, 0.014, 0.85]], 0.016, o(2.9));
    lay([[15 * s, 31, 0.002, 0.55], [32 * s, 32, 0.012, 1], [54 * s, 34, 0.015, 1.15], [87 * s, 33, 0.016, 1.2], [134 * s, 19, 0.017, 1.05], [164 * s, -1, 0.016, 0.85]], 0.0165, o(0.2));
    lay([[32 * s, 25, 0, 0.5], [49 * s, 22, 0.009, 1], [69 * s, 21, 0.015, 1.15], [96 * s, 20, 0.02, 1.25], [134 * s, 7, 0.021, 1.1], [162 * s, -10, 0.018, 0.85]], 0.0165, o(1.3));
    lay([[46 * s, 15, 0, 0.5], [60 * s, 10, 0.008, 1], [77 * s, 8, 0.015, 1.15], [101 * s, 6, 0.021, 1.25], [134 * s, -5, 0.022, 1.15], [160 * s, -20, 0.018, 0.85]], 0.0165, o(2.5, 0.38, 2.2));
    lay([[60 * s, 4, 0, 0.5], [73 * s, -2, 0.009, 1], [90 * s, -5, 0.016, 1.15], [112 * s, -9, 0.021, 1.2], [138 * s, -18, 0.021, 1.1], [163 * s, -30, 0.017, 0.85]], 0.0155, o(0.9, 0.34, 2));
    lay([[92 * s, -19, 0.004, 0.6], [108 * s, -24, 0.015, 1.1], [132 * s, -31, 0.019, 1.15], [164 * s, -40, 0.016, 0.9]], 0.0155, o(2.6, 0.2, 1.6));
  }
  // what is combed up to the diadem falls back from its top to the knot
  for (const [a, b] of [[62, 150], [92, 158], [118, 165], [144, 172], [170, 178], [-170, -178], [-144, -172], [-118, -165], [-92, -158], [-62, -150]]) {
    const p = [0, 0.2, 0.42, 0.64, 0.84, 1].map((t, i) => { const g = (a + (b - a) * t) * Math.PI / 180, q = 0.028 + 0.068 * Math.min(1, t * 1.15) ** 0.85; return [q * Math.sin(g) * (1 - 0.3 * t), 0.17 - 0.135 * t ** 1.15, 0.02 - 0.05 * t + q * Math.cos(g), 0.0145 * [0.55, 1, 1.15, 1.2, 1.1, 0.8][i]]; });
    locks.push(waveLock(p, (v) => V.norm([v[0], 0.03, v[2] + 0.01]), { strands: 3, thin: 0.5, phase: a * 0.07, wave: 0.3, waves: 1.8, steps: 40 }));
  }
  // the knot at the back: a thick strand wound round itself
  const K = [0, 0.0, -0.124], ring = []; for (let i = 0; i <= 14; i++) { const a = (200 - i * 46) * Math.PI / 180, q = 0.04 - 0.0016 * i; ring.push([K[0] + q * Math.cos(a), K[1] + q * Math.sin(a), K[2] - 0.0014 * i, 0.0225 - 0.0006 * i]); }
  locks.push(waveLock(ring, (p) => V.norm([(p[0] - K[0]) * 0.6, (p[1] - K[1]) * 0.6, -0.02]), { strands: 3, wind: 0.8, k: 0.0016, thin: 0.55, steps: 64 }), ellipsoid(V.add(K, [0, 0, 0.012]), [0.046, 0.046, 0.032]));
  return add(f, [[add(cap, [...locks.map((l) => [l, 0.005]), ...diadem()]), 0.004]]);
}

/** A leaf of gold standing up out of the hair from ear to ear, its rim rolled, a row of pearls along it. */
function diadem() {
  const D = Math.PI / 180, at = (az, t) => {
    const a = az * D, h = 0.016 + 0.094 * Math.max(0, Math.cos(a * 1.05)) ** 1.7, base = [0.088 * Math.sin(a), 0.052 + 0.052 * Math.cos(a), 0.098 * Math.cos(a) - 0.01], up = V.norm([-0.12 * Math.sin(a), 0.83, -0.56]);
    return V.mad(base, up, h * t);
  };
  const row = (t, r, lift = 0) => { const p = []; for (let az = -84; az <= 84; az += 12) { const q = at(az, t), a = az * D; p.push([q[0] + Math.sin(a) * lift, q[1], q[2] + Math.cos(a) * lift, r * (Math.abs(az) > 80 ? 0.6 : 1)]); } return limb(p); };
  const leaf = union(0.014, row(0.0, 0.011), row(0.25, 0.0095), row(0.5, 0.0085), row(0.75, 0.0075), row(0.96, 0.006));
  // what fills the hollow behind it is hair combed up to it
  const behind = union(0.02, cone([0, 0.065, -0.028], [0, 0.17, 0.018], 0.08, 0.024), ellipsoid([0, 0.1, 0.02], [0.066, 0.05, 0.06]));
  const pearls = []; for (let az = -66; az <= 66; az += 6) { const q = at(az, 0.76), a = az * D; pearls.push([sphere([q[0] + Math.sin(a) * 0.007, q[1], q[2] + Math.cos(a) * 0.007 + 0.002], 0.0052), 0.0008]); }
  return [[behind, 0.012], [leaf, 0.006], [row(1.0, 0.0062, 0.002), 0.002], [row(0.62, 0.0036, 0.006), 0.002], ...pearls];
}
const headOn = () => move(scale(headLocal(), HEAD_S), HEAD_R, J.head);

/** The lock that has come loose: from the nape in waves over the slope of her right shoulder. */
function tress() {
  const root = (p) => V.add(J.head, skull(p)), o = (p) => V.norm([p[0] - 0.02, 0.09, p[2] - 0.03]);
  const path = [[...root([-0.004, -0.045, -0.085]), 0.018], [-0.05, 1.75, 0.022, 0.023], [-0.058, 1.722, 0.004, 0.026], [-0.084, 1.712, -0.018, 0.028], [-0.094, 1.69, -0.022, 0.0285], [-0.088, 1.668, -0.012, 0.0275], [-0.112, 1.655, -0.038, 0.026], [-0.144, 1.65, -0.052, 0.025], [-0.156, 1.628, -0.05, 0.0225], [-0.158, 1.602, -0.036, 0.018], [-0.178, 1.588, -0.05, 0.0125], [-0.198, 1.572, -0.066, 0.005]];
  return waveLock(path, o, { strands: 4, wind: 0.6, waves: 2, wave: 0.1, thin: 0.42, k: 0.003, steps: 72 });
}

/* ------------------------------------------------------------------------------------------------ hands, compass, chart */

/** The compass card: a disc with a raised rim and a hub, its rays cut in. */
const CARD = { at: [-0.158, 1.252, 0.1], n: V.norm([0.13, -0.27, 0.95]), R: 0.078 };
function card() {
  const { at, n, R } = CARD, x = V.norm(V.cross([0, 1, 0], n)), y = V.cross(n, x), P = (a, r, h) => V.add(at, V.add(V.add(V.mul(x, r * Math.cos(a)), V.mul(y, r * Math.sin(a))), V.mul(n, h)));
  const f = (px, py, pz) => { const q = [px - at[0], py - at[1], pz - at[2]], h = V.dot(q, n), r = Math.sqrt(Math.max(0, V.dot(q, q) - h * h)), a = r - R + 0.003, b = Math.abs(h) - 0.0065 + 0.003; return a > 0 && b > 0 ? Math.hypot(a, b) - 0.003 : Math.max(a, b) - 0.003; };
  f.b = at.map((v) => v - R - 0.01).concat(at.map((v) => v + R + 0.01)); f.slack = 0;
  const rays = [], rim = []; for (let i = 0; i < 16; i++) { const a = (i + 0.5) * Math.PI / 8; rays.push(cone(P(a, 0.02, 0.0075), P(a, 0.058, 0.008), 0.0018, 0.0044)); }
  for (let i = 0; i <= 40; i++) { const a = i * Math.PI / 20; rim.push([...P(a, R - 0.0075, 0.0058), 0.0056]); }
  return add(carve(f, [[union(0, ...rays), 0.001]]), [[limb(rim), 0.003], [ellipsoid(P(0, 0, 0.007), [0.0135, 0.0135, 0.0065], M3.fromAxes(x, y, n)), 0.002]]);
}

function hands() {
  const right = hand(J.wrR, HAND_R, { curl: [[44, 30, 12], [48, 32, 14], [50, 34, 16], [50, 36, 16]], spread: [6, 0, -5, -12], thumb: [[0.66, 0.5, -0.56], [0.56, 0.56, -0.6], [0.5, 0.6, -0.62]], knuckle: 0.7 }, 1.0, 1.32);
  const left = hand(J.wrL, HAND_L, { curl: [[6, 8, 6], [34, 46, 24], [40, 52, 26], [44, 52, 28]], spread: [4, -5, -13, -21], thumb: [[0.42, 0.78, -0.46], [0.55, 0.78, -0.3], [0.69, 0.72, 0.0]], knuckle: 0.7 }, 1.12, 1.24);
  return { right, left };
}

/** The chart: rolled up under her left hand, hanging over the thighs, round her hip and rolled up again beside her. */
function chart(body) {
  // both leaves are drawn as points in space and seen from where they face
  const leaf = (yaw, rim, inside, o) => { const F = viewFrame(yaw), to = ([x, y, z]) => { const [u, w] = F.to(x, z); return [u, y, w]; }; return sheet({ yaw, edge: rim.map(to), through: [...rim, ...inside].map(to), over: body, ...o }); };
  const front = leaf(14, [[-0.132, 0.946, 0.194], [-0.124, 0.91, 0.19], [-0.096, 0.884, 0.188], [-0.063, 0.866, 0.188], [-0.014, 0.823, 0.194], [0.002, 0.783, 0.206], [0.012, 0.742, 0.214], [0.04, 0.705, 0.198], [0.083, 0.68, 0.174], [0.14, 0.652, 0.158], [0.195, 0.622, 0.148], [0.224, 0.598, 0.146],
    [0.238, 0.66, 0.132], [0.243, 0.75, 0.112], [0.245, 0.84, 0.092], [0.238, 0.94, 0.084], [0.212, 1.02, 0.096], [0.16, 1.03, 0.126], [0.09, 1.01, 0.166], [0, 0.982, 0.182], [-0.08, 0.96, 0.19]], [[0.1, 0.8, 0.168], [0.13, 0.9, 0.155]], { gap: 0.0065, soft: 0.04, thick: 0.0105 });
  // from the hip back to the second roll
  const side = leaf(52, [[0.168, 1.125, 0.09], [0.196, 1.14, 0.045], [0.232, 1.04, 0.035], [0.268, 0.94, 0.045], [0.3, 0.87, 0.062], [0.334, 0.815, 0.08], [0.3, 0.79, 0.08], [0.25, 0.755, 0.098], [0.212, 0.775, 0.118], [0.204, 0.88, 0.122], [0.176, 1.0, 0.12]], [], { gap: 0.005, soft: 0.02, thick: 0.012 });
  const upper = rolled([[-0.124, 0.947, 0.198, 0.0425], [-0.05, 0.968, 0.19, 0.038], [0.03, 0.99, 0.183, 0.0345], [0.105, 1.012, 0.172, 0.0335], [0.15, 1.025, 0.158, 0.032]], { ends: [true, false], turns: 1.7, sense: -1, groove: 0.0042, deep: 0.026 });
  const far = rolled([[0.292, 0.775, 0.122, 0.056], [0.276, 0.665, 0.086, 0.047], [0.257, 0.54, 0.044, 0.04], [0.238, 0.42, 0.006, 0.034], [0.222, 0.3, -0.03, 0.03]], { ends: [[0.2, 0.63, 0.75], false], turns: 1.45, groove: 0.0068, deep: 0.045 });
  const lap = limb([[0.252, 0.75, 0.152, 0.004], [0.236, 0.62, 0.108, 0.0044], [0.222, 0.5, 0.066, 0.0042], [0.212, 0.42, 0.034, 0.003]]);
  return add(handmade(front, 0.0007), [[side, 0.006], [upper, 0.014], [far, 0.01], [lap, 0.004]]);
}

/* ------------------------------------------------------------------------------------------------ the rudder */

/** Its face looks 15 degrees to her right; `s` runs along it to her left, `n` out of it; the head leans forward to her elbow. */
const RUD = { o: [-0.243, -0.181], d: [0.9644, 0.2645], n: [-0.2645, 0.9644], t: 0.1 };
const lean = (y) => 0.078 * smoothstep(0.42, 1.2, y);
const onRudder = (s, y, n = 0) => { const h = lean(y) + n; return [RUD.o[0] + RUD.d[0] * s + RUD.n[0] * h, y, RUD.o[1] + RUD.d[1] * s + RUD.n[1] * h]; };

function rudder() {
  const line = spline([[-0.048, 1.2, 0], [-0.046, 1.1, 0], [-0.044, 1.0, 0], [-0.036, 0.8, 0], [-0.024, 0.6, 0], [-0.012, 0.45, 0], [0.002, 0.3, 0], [0.024, 0.2, 0], [0.06, 0.135, 0], [0.11, 0.095, 0], [0.2, 0.082, 0], [0.32, 0.08, 0], [0.46, 0.088, 0], [0.54, 0.118, 0], [0.6, 0.178, 0], [0.63, 0.232, 0], [0.605, 0.262, 0],
    [0.53, 0.296, 0], [0.455, 0.335, 0], [0.395, 0.405, 0], [0.32, 0.5, 0], [0.257, 0.6, 0], [0.222, 0.7, 0], [0.193, 0.8, 0], [0.172, 0.9, 0], [0.162, 1.0, 0], [0.16, 1.1, 0], [0.16, 1.2, 0]], 160);
  const rim = outline(line), half = RUD.t / 2, r = 0.007;
  const plank = (x, y, z) => {
    const px = x - RUD.o[0], pz = z - RUD.o[1], s = px * RUD.d[0] + pz * RUD.d[1], n = px * RUD.n[0] + pz * RUD.n[1] - lean(y), e = rim(s, y), a = (Math.abs(n + half) - half) * 0.98;
    return e > 0.04 ? Math.max(e * 0.9, a) : a > -r && e > -r ? Math.hypot(a + r, e + r) - r : a > e ? a : e;
  };
  plank.b = [-0.36, 0.07, -0.35, 0.4, 1.22, 0.02]; plank.slack = 0;
  const P = (s, y, n, w) => [...onRudder(s, y, n), w], L = (pts, w) => limb(pts.map(([s, y, k = 1, n = 0]) => P(s, y, n, w * k)));
  // the sunk panels: a flat cutter with the outline of the panel
  const sunk = (pts, deep) => { const q = outline(spline([...pts, pts[0]].map(([a, b]) => [a, b, 0]), 90).slice(0, -1)), g = (x, y, z) => { const px = x - RUD.o[0], pz = z - RUD.o[1], s = px * RUD.d[0] + pz * RUD.d[1], n = px * RUD.n[0] + pz * RUD.n[1] - lean(y); return Math.max(q(s, y), -n - deep); }; const S = pts.map((p) => p[0]), Y = pts.map((p) => p[1]), a = onRudder(Math.min(...S) - 0.02, 0.6), b = onRudder(Math.max(...S) + 0.02, 0.6); g.b = [a[0] - 0.05, Math.min(...Y) - 0.01, a[2] - 0.06, b[0] + 0.05, Math.max(...Y) + 0.01, b[2] + 0.12]; g.slack = 0; return g; };
  const upper = [[0.024, 0.985], [0.03, 0.9], [0.032, 0.75], [0.036, 0.6], [0.042, 0.556], [0.12, 0.552], [0.196, 0.556], [0.186, 0.63], [0.162, 0.72], [0.142, 0.82], [0.13, 0.92], [0.128, 0.985], [0.075, 0.97]];
  const lower = [[0.045, 0.398], [0.05, 0.3], [0.072, 0.21], [0.11, 0.168], [0.25, 0.15], [0.42, 0.15], [0.5, 0.165], [0.555, 0.215], [0.5, 0.25], [0.42, 0.29], [0.355, 0.36], [0.3, 0.395], [0.17, 0.4]];
  const volute = (s0, y0, r0, from, turns, sense, w) => { const p = []; const N = Math.round(turns * 12); for (let i = 0; i <= N; i++) { const t = i / N, a = (from + sense * t * turns * 360) * Math.PI / 180, q = r0 * (1 - 0.8 * t); p.push([s0 + q * Math.cos(a), y0 + q * Math.sin(a), 1 - 0.25 * t, -0.0015]); } return union(0.001, L(p, w), ellipsoid(onRudder(s0, y0, -0.001), [w * 1.5, w * 1.5, w * 1.2])); };
  /** An acanthus leaf: a rib with lobes to both sides, from (s, y) towards `dir` degrees. */
  const leaf = (s0, y0, dir, len, wide0, bend = 0) => {
    const rib = [], lobes = []; let a = dir * Math.PI / 180, s = s0, y = y0;
    for (let i = 0; i <= 5; i++) { const t = i / 5, q = wide0 * Math.sin(Math.PI * (0.15 + 0.8 * t)); rib.push([s, y, 1 - 0.55 * t, -0.001]); if (i < 5) for (const k of [1, -1]) { const b = a + k * 0.85; lobes.push(L([[s, y, 0.8, -0.002], [s + Math.cos(b) * q * 0.6, y + Math.sin(b) * q * 0.6, 1.15, 0.0005], [s + Math.cos(b - k * 0.3) * q * 1.1, y + Math.sin(b - k * 0.3) * q * 1.1, 0.6, -0.002]], wide0 * 0.2)); } s += Math.cos(a) * len / 5; y += Math.sin(a) * len / 5; a += bend * Math.PI / 180 / 5; }
    return union(0.0015, L(rib, wide0 * 0.17), ...lobes);
  };
  const flower = (s, y, r) => union(0.001, ellipsoid(onRudder(s, y, 0.001), [r * 0.34, r * 0.34, r * 0.3]), ...Array.from({ length: 6 }, (_, i) => { const a = i * Math.PI / 3 + 0.3; return ellipsoid(onRudder(s + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62, -0.0015), [r * 0.34, r * 0.34, r * 0.24]); }));
  const relief = [
    // the upper panel: a tendril that climbs from the sheave to a flower
    volute(0.134, 0.6, 0.03, 100, 1.5, -1, 0.0056), L([[0.129, 0.63], [0.108, 0.658, 1.1], [0.078, 0.678, 1.2], [0.055, 0.706, 1.1], [0.056, 0.742], [0.084, 0.77], [0.112, 0.79]], 0.005),
    volute(0.094, 0.79, 0.027, 0, 1.5, -1, 0.0054), L([[0.058, 0.742], [0.045, 0.79], [0.05, 0.84, 1.1], [0.078, 0.872, 1.1], [0.092, 0.9], [0.08, 0.93]], 0.0048), volute(0.102, 0.856, 0.017, 180, 1.2, -1, 0.0036),
    flower(0.074, 0.94, 0.025), leaf(0.1, 0.685, 55, 0.075, 0.034, 30), leaf(0.058, 0.715, 95, 0.05, 0.026, -40), leaf(0.052, 0.84, 112, 0.055, 0.026, -30), leaf(0.1, 0.88, 40, 0.05, 0.026, 60), leaf(0.075, 0.68, 175, 0.04, 0.024, 40), leaf(0.108, 0.745, 20, 0.04, 0.024, 60), leaf(0.11, 0.83, 20, 0.03, 0.02, 60),
    // the lower one: broader leaves and two volutes, then along the keel to the tip
    leaf(0.12, 0.345, 145, 0.075, 0.038, -50), leaf(0.12, 0.345, 40, 0.09, 0.04, 40), leaf(0.13, 0.345, 92, 0.05, 0.03, 0), L([[0.12, 0.36], [0.112, 0.32, 1.2], [0.128, 0.29, 1.2], [0.16, 0.285], [0.178, 0.262]], 0.0054), volute(0.158, 0.252, 0.03, 20, 1.5, -1, 0.006), volute(0.098, 0.232, 0.034, 60, 1.6, 1, 0.006), leaf(0.115, 0.3, 200, 0.055, 0.03, 50),
    L([[0.18, 0.24], [0.22, 0.2, 1.1], [0.27, 0.19, 1.1], [0.31, 0.21], [0.33, 0.25]], 0.005), volute(0.305, 0.26, 0.028, -20, 1.6, 1, 0.005), leaf(0.25, 0.2, 100, 0.08, 0.03, -30), leaf(0.3, 0.33, 60, 0.05, 0.024, 40), leaf(0.345, 0.22, 60, 0.07, 0.028, -40), L([[0.32, 0.2], [0.37, 0.178, 1.1], [0.42, 0.185, 1.1], [0.45, 0.21]], 0.005), volute(0.432, 0.222, 0.024, 0, 1.5, 1, 0.0046), leaf(0.45, 0.19, 15, 0.075, 0.024, 20)];
  // iron straps with studs, one under the head and one at the waist
  const strap = (y, h, s0, s1) => box([0, 0, 0], [(s1 - s0) / 2, h / 2, 0.01], 0.003), place = (f, s, y) => { const R = M3.fromAxes([RUD.d[0], 0, RUD.d[1]], [0, 1, 0], [RUD.n[0], 0, RUD.n[1]]); return move(f, R, onRudder(s, y, -0.006)); };
  const straps = [];
  for (const [y, h, s0, s1, studs] of [[1.045, 0.052, -0.02, 0.158, [0.012, 0.07, 0.13]], [0.45, 0.05, 0.012, 0.35, [0.045, 0.13, 0.23, 0.31]]]) {
    straps.push([place(strap(y, h, s0, s1), (s0 + s1) / 2, y), 0.002], [place(box([0, 0, 0], [0.012, h / 2 - 0.012, 0.01], 0.003), s0 - 0.008, y), 0.003]);
    for (const s of studs) straps.push([ellipsoid(onRudder(s, y, 0.004), [0.0095, 0.0095, 0.007]), 0.0015]);
  }
  let f = carve(plank, [[sunk(upper, 0.0055), 0.003], [sunk(lower, 0.0055), 0.003], [place(box([0, 0, 0], [0.027, 0.043, 0.04], 0.002), 0.075, 0.607), 0.001]]);
  // the sheave in its slot
  const wheel = [-0.017, -0.007, 0.007, 0.017].map((o) => cone(onRudder(0.075 + o, 0.607, -0.034), onRudder(0.075 + o * 1.15, 0.607, -0.034), 0.031 + Math.abs(o) * 0.35, 0.031 + Math.abs(o) * 0.35));
  const tilt = M3.mul(M3.fromAxes([RUD.d[0], 0, RUD.d[1]], [0, 1, 0], [RUD.n[0], 0, RUD.n[1]]), M3.rotX(6)), head = (s, y, n, hs, hy, hn, round) => move(box([0, 0, 0], [hs, hy, hn], round), tilt, onRudder(s, y, n));
  f = add(f, [[union(0.0008, ...relief), 0.0016], ...straps, [union(0.002, ...wheel), 0]]);
  // the head: a moulding, and over it the stock hollowed out for her arm
  const stock = carve(head(0.052, 1.212, -0.048, 0.1, 0.056, 0.05, 0.006), [[limb([P(-0.03, 1.225, 0.034, 0.045), P(0.05, 1.226, 0.034, 0.045), P(0.2, 1.226, 0.034, 0.045)].map((p) => p)), 0.004]]);
  return add(f, [[head(0.057, 1.142, -0.048, 0.116, 0.027, 0.062, 0.008), 0.003], [head(0.057, 1.108, -0.05, 0.107, 0.007, 0.055, 0.003), 0.003], [stock, 0.004], [limb([P(-0.052, 1.17, -0.02, 0.012), P(-0.058, 1.21, -0.02, 0.011), P(-0.07, 1.25, -0.022, 0.009)]), 0.012]]);
}

function ground() {
  const top = (x, z) => 0.0022 * Math.sin(x * 25 + 2) * Math.sin(z * 27);
  return move(slab({ half: [0.25, 0.225], cut: 0.018, h: EDGE, top, name: ['NAVIGATIONE', -0.16, 0.19, 0.026, 0.225, 0.034], seed: 610 }), null, [0, 0, -0.02]);
}

export function build(params = {}) {
  const want = (name) => !params.parts || params.parts.includes(name), parts = [];
  if (want('ground')) parts.push([ground(), 0.004]);
  if (want('rudder')) parts.push([displace(rudder(), (x, y, z) => 0.0008 * noise3(x * 40, y * 30, z * 40), 0.001, 0.008), 0.004]);
  const body = want('nude') || want('chart') ? nude() : null;
  if (want('nude')) parts.push([body, 0.006]);
  if (want('head')) parts.push([headOn(), 0.013], [tress(), 0.005]);
  if (want('chart')) parts.push([chart(body), 0.003]);
  // the wrist of the right hand melts into the arm; its fingers lie clear on the card
  if (want('hands')) { const h = hands(); parts.push([h.right, 0.018], [card(), 0.002], [h.left, 0.01]); }
  const [first, ...rest] = parts;
  return add(first[0], rest);
}

const eye = (yaw, u, y, span, dist, aspect) => { const a = yaw * Math.PI / 180; return { yaw, target: [u * Math.cos(a), y, -u * Math.sin(a)], span, dist, aspect }; };
export const VIEWS = {
  // the museum photograph: the camera 3.1 m away; the garden one from below, 5 m away
  museum: eye(-33, 0.0, 1.0, 2.2, 3.1, 0.5), garden: eye(11, 0.02, 1.0, 2.2, 5, 0.5),
  bust: eye(-33, 0.0, 1.6, 0.9, 3.1, 1), bustG: eye(11, 0.0, 1.6, 0.9, 5, 1), head: eye(-33, 0.03, 1.86, 0.42, 3.1, 1), headG: eye(11, 0.0, 1.86, 0.42, 5, 1), headF: eye(54, 0.0, 1.86, 0.42, 3, 1),
  chart: eye(-33, 0.14, 0.86, 0.7, 3.1, 0.8), chartG: eye(11, 0.08, 0.86, 0.7, 5, 0.9), hand: eye(-33, -0.1, 1.23, 0.42, 3.1, 1), handG: eye(11, -0.17, 1.25, 0.42, 5, 1), legs: eye(-33, 0, 0.4, 0.95, 3.1, 0.75), rudder: eye(-15, -0.1, 0.65, 1.3, 4, 0.6),
  front: eye(0, 0, 1.0, 2.1, 7, 0.48), left: eye(90, 0, 1.0, 2.05, 7, 0.4), right: eye(-90, 0, 1.0, 2.05, 7, 0.4), back: eye(180, 0, 1.0, 2.05, 7, 0.48),
};
