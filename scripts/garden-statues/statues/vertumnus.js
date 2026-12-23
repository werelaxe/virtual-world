/**
 * Вертумн (ЛС-73, position 41 of the Summer Garden) as one implicit sculpt.
 *
 * Frame: metres, y up, the slab stands on y = 0 and is centred on the axis, its name faces +z, his left is +x. Shaped by eye
 * against photographs: the original in the Russian Museum (camera 35 degrees to his left) and two views in the garden (32
 * degrees to his left, 18 to his right). How to look at it and how to bake it: scripts/garden-statues/sculpt.mjs.
 */
import { V, M3, ellipsoid, union, add, carve, move, scale, intersect, offset, displace, noise3, hash } from '../../horse-tamers/lib/sdf.js';
import { foot, hand, limb } from '../lib/anatomy.js';
import { trunk, leg, arm, frame, shoulders, armpit, nipple, navel, furrow, wide } from '../lib/body.js';
import { face, ear } from '../lib/face.js';
import { waveLock, comb } from '../lib/hair.js';
import { rose, leaf } from '../lib/flowers.js';
import { slab, grounded } from '../lib/plinth.js';
import { stump, grapes, vineLeaf, apple, pumpkin } from '../lib/plants.js';
import { column, drawFrom, drawRound, lineThrough, under, all, laid, drape, handmade, seenFrom } from '../lib/cloth.js';

/** From the throat up the cells are half as wide (lib/cast.js). */
export const FINE = 1.655;
export const BOUNDS = [-0.42, -0.01, -0.3, 0.36, 2.03, 0.36];
const EDGE = 0.095, MUSEUM = 35, U = seenFrom(MUSEUM);

const J = {
  hipR: [-0.05, 0.985, 0.024], kneeR: [0.004, 0.672, 0.208], ankleR: [0.006, 0.222, 0.098],
  hipL: [0.158, 1.0, 0.012], kneeL: [0.064, 0.71, -0.022], ankleL: [-0.004, 0.326, -0.058],
  shR: [-0.143, 1.566, 0.004], elR: [-0.256, 1.335, 0.024], wrR: [-0.182, 1.158, 0.148],
  shL: [0.182, 1.558, 0.046], elL: [0.19, 1.415, 0.166], wrL: [-0.078, 1.322, 0.194],
  head: [0.026, 1.794, 0.062],
};
const HEAD_S = 1.08, HEAD_R = M3.mul(M3.euler(57, -3, 0), M3.rotZ(-3));
const skull = (p) => M3.apply(HEAD_R, V.mul(p, HEAD_S));

const orth = (v, y) => V.norm(V.sub(v, V.mul(y, V.dot(v, y))));
// the right hand holds the fruit from below, its back outwards; the left one lies over it, the fingers hanging
const HAND_R = (() => { const y = V.norm([0.47, -0.8, 0.28]), z = orth([-0.55, -0.45, 0.7], y); return M3.fromAxes(V.mul(V.cross(y, z), -1), y, z); })();
const HAND_L = (() => { const y = V.norm([-0.66, -0.7, -0.2]), z = orth([-0.3, 0.1, 0.95], y); return M3.fromAxes(V.cross(y, z), y, z); })();

function nude() {
  let f = trunk([
    [0.07, 0.93, 0.014, 0.05, 0.04, 0.05, 6], [0.075, 0.955, 0.016, 0.128, 0.08, 0.1, 6], [0.08, 0.995, 0.018, 0.164, 0.096, 0.116, 7], [0.079, 1.075, 0.016, 0.168, 0.098, 0.106, 6],
    [0.071, 1.165, 0.013, 0.156, 0.097, 0.092, 3], [0.061, 1.255, 0.011, 0.147, 0.096, 0.09, 0], [0.05, 1.355, 0.014, 0.156, 0.102, 0.097, -4], [0.038, 1.455, 0.016, 0.168, 0.104, 0.106, -7], [0.027, 1.545, 0.016, 0.168, 0.089, 0.098, -8], [0.021, 1.612, 0.018, 0.134, 0.068, 0.08, -8], [0.018, 1.65, 0.022, 0.08, 0.046, 0.058, -8], [0.018, 1.682, 0.026, 0.04, 0.03, 0.038, -8]]);
  const C = frame([0.012, 1.638, 0.064], [-0.03, 1, 0.08], [-0.14, -0.08, 1]);
  f = shoulders(f, { C, head: J.head, skull, sh: { L: J.shL, R: J.shR }, el: { L: J.elL, R: J.elR }, neck: 0.06, turn: 1, male: 0.7 });
  // the chest: two broad plates, the arch of the ribs, the belly in soft pads, the flank rolling over the hip, the seat
  const R0 = C.R, E = (p, r, R = R0) => wide(ellipsoid(p, r, R));
  f = add(f, [
    [E(C.at(-0.07, -0.112, -0.004), [0.09, 0.07, 0.037]), 0.034], [E(C.at(0.07, -0.109, -0.004), [0.09, 0.07, 0.037]), 0.034],
    ...[[-0.235, 0.034], [-0.305, 0.036], [-0.375, 0.038]].flatMap(([y, h], i) => [-1, 1].map((s) => [E([0.052 + 0.008 * i + s * 0.034, C.o[1] + y, 0.096 - 0.001 * i], [0.032, h, 0.018], M3.rotY(-3 + 3 * i)), 0.02])),
    [E([-0.065, 1.225, 0.028], [0.034, 0.06, 0.062]), 0.03], [E([0.186, 1.225, 0.022], [0.034, 0.06, 0.062]), 0.03],
    [E([-0.0, 0.965, -0.06], [0.082, 0.09, 0.074]), 0.04], [E([0.148, 0.975, -0.068], [0.084, 0.094, 0.078]), 0.04]]);
  const F = (pts, r, k, l) => furrow(f, pts, r, k, l);
  f = carve(f, [
    F([C.at(0, -0.07, 0.1), C.at(0, -0.12, 0.1), C.at(0, -0.175, 0.1)], 0.0038, 0.034, 0.5), F([C.at(0.002, -0.19, 0.1), [0.056, 1.36, 0.2], [0.064, 1.26, 0.2]], 0.0036, 0.03, 0.7),
    F([C.at(-0.03, -0.176, 0.1), C.at(-0.08, -0.184, 0.1), C.at(-0.126, -0.156, 0.07)], 0.0022, 0.026, 0.45), F([C.at(0.03, -0.176, 0.1), C.at(0.08, -0.182, 0.1), C.at(0.126, -0.154, 0.07)], 0.0022, 0.026, 0.45),
    F([[0.04, 1.55, -0.2], [0.055, 1.4, -0.2], [0.065, 1.25, -0.2], [0.075, 1.1, -0.2]], 0.009, 0.036, 0.35), F([[0.075, 1.04, -0.2], [0.075, 0.97, -0.2], [0.072, 0.9, -0.15]], 0.011, 0.02, 0.1),
    navel(f, [0.07, 1.2, 0.2])]);
  f = add(f, [...nipple(f, C.at(-0.088, -0.135, 0.05), C.dir([-0.2, 0, 1]), 0.8), ...nipple(f, C.at(0.088, -0.132, 0.05), C.dir([0.2, 0, 1]), 0.8)]);
  const aR = arm({ sh: J.shR, el: J.elR, wr: J.wrR, into: V.add(J.wrR, M3.apply(HAND_R, [0, 0.045, -0.002])), front: [0.3, 0.2, 1], male: 0.35, r: 1.13 });
  const aL = arm({ sh: J.shL, el: J.elL, wr: J.wrL, into: V.add(J.wrL, M3.apply(HAND_L, [0, 0.045, -0.002])), front: [-0.9, 0.4, 0.3], male: 0.3, r: 1.2 });
  f = add(f, [[aR.field, 0.036], [aL.field, 0.036]]);
  const lR = leg({ hip: J.hipR, knee: J.kneeR, ankle: J.ankleR, front: [-0.12, 0.2, 1], side: -1, male: 0.1, dimples: 0 }), lL = leg({ hip: J.hipL, knee: J.kneeL, ankle: J.ankleL, front: [0.3, 0, 1], side: 1, male: 0.1 });
  f = add(f, [[lR.field, 0.034], [lL.field, 0.036]]);
  f = carve(f, [armpit(f, [[[-0.112, 1.6, 0.14], 0.4], [[-0.128, 1.555, 0.13], 0.8], [[-0.142, 1.5, 0.12], 1], [[-0.152, 1.44, 0.09], 1]], 0.0045, 0.026)]);
  const step = (at, yaw, pitch, side) => move(foot([0, 0, 0], [0, 0, 1], side, -0.09, 1.0), M3.euler(yaw, pitch, 0), at), fR = step(J.ankleR, -2, 13, -1), fL = step(J.ankleL, 30, 6, 1);
  return add(f, [[fR, 0.024], [fL, 0.024]]);
}

function hands() {
  const right = hand(J.wrR, HAND_R, { curl: [[22, 36, 20], [28, 42, 24], [33, 46, 26], [38, 48, 28]], spread: [4, 0, -3, -7], thumb: [[0.55, 0.75, -0.45], [0.18, 0.88, -0.5], [-0.05, 0.92, -0.45]], knuckle: 0.8 }, 1.0, 1.12);
  const left = hand(J.wrL, HAND_L, { curl: [[22, 34, 18], [26, 38, 20], [30, 42, 22], [34, 44, 24]], spread: [5, 1, -2, -5], thumb: [[0.45, 0.82, -0.35], [0.12, 0.94, -0.35], [-0.02, 0.95, -0.35]], knuckle: 0.8 }, 1.0, 1.12);
  return union(0, right, left);
}

/** The head: a young god, short curls about the ears and the nape, a heavy wreath of roses with their petals flying. */
function headLocal() {
  const f = add(face({ width: 0.97, jaw: 1.09, cheek: 0.003, smile: -0.0006, mouth: 0.0215, lips: 0.82, open: 1.05, eyes: 1.14, socket: 1.05, chin: 0.0085, brow: 1.15, nose: 1.0, bone: 1.1 }), [[ear(1, [0.072, -0.012, 0.0], 1.08), 0.005], [ear(-1, [0.072, -0.012, 0.0], 1.08), 0.005]]);
  const { c, r, on, out, lay, locks } = comb([0, 0.034, -0.02], [0.081, 0.094, 0.102]);
  const cap = intersect(ellipsoid(c, r), (() => { const g = (x, y, z) => z * 0.84 - (y - 0.06) * 0.54 - 0.054; g.b = [-1, -1, -1, 1, 1, 1]; return g; })(), 0.006);
  // curls: they spring from under the wreath, each its own way
  let k = 0;
  const curl = (az, el, len, turn, w = 0.0105) => {
    const pts = []; let a = az, e = el, d = -90 + turn * 20;
    for (let i = 0; i <= 5; i++) { const t = i / 5; pts.push([a, e, 0.002 + 0.012 * Math.sin(Math.PI * Math.min(1, t * 1.1)), 0.7 + 0.5 * Math.sin(Math.PI * (0.2 + 0.7 * t)) - 0.35 * t * t]); a += Math.cos(d * Math.PI / 180) * len / 5 * 60 / Math.max(0.5, Math.cos(e * Math.PI / 180)); e += Math.sin(d * Math.PI / 180) * len / 5 * 60; d += turn * 34; }
    lay(pts, w, { phase: k++ * 1.3, wave: 0.12, strands: 3, wind: 0.8 });
  };
  for (const s of [1, -1]) {
    [[66, 20, 0.62, -1], [76, 6, 0.6, 1], [84, -9, 0.5, -1], [93, 14, 0.7, 1], [101, -4, 0.62, -1], [108, -20, 0.55, 1], [117, 10, 0.7, -1], [124, -10, 0.62, 1], [132, -28, 0.55, -1], [141, 6, 0.7, 1], [148, -14, 0.62, -1], [155, -32, 0.55, 1], [164, 2, 0.7, -1], [172, -18, 0.62, 1], [176, -36, 0.5, -1], [57, 30, 0.4, 1]].forEach(([a, e, l, t]) => curl(a * s, e, l, t * s));
    curl(48 * s, 37, 0.32, -s, 0.009); curl(28 * s, 43, 0.26, s, 0.009); curl(10 * s, 45, 0.24, -s, 0.009);
  }
  for (let i = 0; i < 12; i++) curl(i * 30 + 8, 66 + 8 * (i % 2), 0.4, i % 2 ? 1 : -1, 0.0115);
  for (let i = 0; i < 5; i++) curl(i * 72, 86, 0.3, i % 2 ? 1 : -1, 0.0115);
  // the wreath
  const fl = [];
  [[0, 42, 0.036], [35, 40, 0.034], [-36, 41, 0.041], [68, 38, 0.036], [-74, 38, 0.043], [103, 38, 0.037], [-110, 37, 0.036], [139, 37, 0.036], [-146, 37, 0.037], [174, 37, 0.036]].forEach(([az, el, R], i) => { const p = on(az, el, R * 0.7); fl.push(rose(p, V.norm(V.add(out(p), [0, 0.05, 0])), R, 240 + i, { hole: 0.08, step: 0.74, deep: 0.2 })); });
  [[18, 57, 0.019], [-17, 58, 0.02], [49, 55, 0.019], [-50, 56, 0.018], [81, 53, 0.019], [-84, 54, 0.02], [115, 54, 0.018], [-117, 54, 0.019]].forEach(([az, el, R], i) => { const p = on(az, el, R * 0.5); fl.push(rose(p, out(p), R, 260 + i, { hole: 0.13, deep: 0.16 })); });
  // broad petals and leaves standing out at the sides
  for (const s of [1, -1]) for (const [az, el, L, W, dy, dz] of [[74, 32, 0.05, 0.03, -0.3, 0.25], [92, 29, 0.057, 0.034, -0.4, -0.2], [112, 31, 0.05, 0.03, -0.15, -0.6], [84, 46, 0.05, 0.03, 0.15, -0.1], [130, 29, 0.042, 0.026, -0.3, -0.8]]) { const p = on(az * s, el, 0.022); fl.push(leaf(p, [s, dy, dz], [0.1 * s, 1, 0.3], L, W)); }
  for (let i = 0; i < 16; i++) { const az = i * 22.5 + 11, p = on(az, 36 + (i % 3) * 4, 0.01); if (Math.abs(((az + 180) % 360) - 180) > 24) fl.push(leaf(p, V.add(V.cross(out(p), [0, i % 2 ? 1 : -1, 0]), [0, -0.3, 0]), out(p), 0.022, 0.0105)); }
  return add(f, [[add(cap, [...locks.map((l) => [l, 0.004]), ...fl.map((q) => [q, 0.002])]), 0.004]]);
}
const headOn = () => move(scale(headLocal(), HEAD_S), HEAD_R, J.head);

/* ------------------------------------------------------------------------------------------------ cloth */

/* The cloth about his hips: ellipses [y, cx, cz, rx, rz]. */
const HIP = column([[0.66, 0.112, -0.03, 0.08, 0.09], [0.74, 0.118, -0.024, 0.092, 0.1], [0.84, 0.12, -0.008, 0.108, 0.116], [0.93, 0.094, -0.006, 0.156, 0.147], [1.0, 0.082, 0.0, 0.178, 0.15], [1.08, 0.08, 0.01, 0.182, 0.131], [1.17, 0.074, 0.013, 0.176, 0.117], [1.26, 0.068, 0.012, 0.166, 0.112], [1.31, 0.066, 0.012, 0.158, 0.106]], { cap: 0.01 });
const LOW = lineThrough([[-0.24, 1.0], [-0.14, 0.975], [-0.06, 0.975], [-0.02, 0.95], [0.03, 0.9], [0.08, 0.868], [0.125, 0.815], [0.16, 0.762], [0.19, 0.735], [0.23, 0.74], [0.3, 0.76]]);
const HIGH = lineThrough([[-0.24, 0.98], [-0.12, 1.0], [-0.04, 1.045], [0.04, 1.1], [0.12, 1.155], [0.19, 1.205], [0.26, 1.225]]);
const behind = (x, z) => { const w = (Math.sin(0.611) * x + Math.cos(0.611) * z - 0.03) / 0.05; return w > 1 ? 0 : w < 0 ? 1 : 1 - w * w * (3 - 2 * w); };

function hipCloth() {
  const d = drawFrom(HIP, 0, MUSEUM), h = drawRound(HIP, 0, 0.08, 0.01), R = (k, o) => laid(d, k, o), folds = [
    // from the middle of the front, where the sash holds them, a few folds fly apart to his left thigh; the hip stays smooth
    R([[-0.012, 1.018, 0.008, 0.002], [0.02, 0.966, 0.014, 0.0085], [0.066, 0.906, 0.018, 0.012], [0.112, 0.85, 0.018, 0.012], [0.15, 0.795, 0.016, 0.01], [0.176, 0.752, 0.012, 0.006]], { lift: 0.1 }),
    R([[0.03, 1.036, 0.006, 0.001], [0.066, 0.984, 0.011, 0.006], [0.112, 0.922, 0.014, 0.0085], [0.16, 0.862, 0.015, 0.009], [0.206, 0.822, 0.013, 0.007], [0.24, 0.81, 0.01, 0.002]]),
    R([[0.082, 1.045, 0.005, 0.0004], [0.124, 0.99, 0.008, 0.0035], [0.172, 0.936, 0.01, 0.0045], [0.214, 0.9, 0.01, 0.004], [0.245, 0.88, 0.008, 0.001]]),
    R([[0.18, 1.14, 0.006, 0.001], [0.21, 1.08, 0.009, 0.0032], [0.234, 1.02, 0.009, 0.003], [0.246, 0.96, 0.008, 0.0005]]),
    R([[0.108, 0.836, 0.006, 0.001], [0.142, 0.83, 0.011, 0.007], [0.182, 0.822, 0.013, 0.009], [0.222, 0.84, 0.012, 0.008], [0.245, 0.862, 0.009, 0.002]], { lift: 0.15 })];
  // round the back the cloth is drawn over the seat to the left hip
  for (const [y, a, q, w] of [[1.19, 0.005, 0.05, 0.012], [1.13, 0.0075, 0.075, 0.014], [1.06, 0.006, 0.1, 0.013], [0.98, 0.0085, 0.13, 0.016], [0.9, 0.0075, 0.1, 0.015]]) folds.push(laid(h, [[100, y - 0.01, 0.009, 0.001], [126, y - q * 0.4, w, a], [156, y - q * 0.75, w * 1.15, a * 1.1], [186, y - q * 0.95, w * 1.15, a], [218, y - q, w, a * 0.6], [246, y - q * 0.9, 0.009, 0.001]]));
  const low = (x, z) => { const k = behind(x, z); return LOW(U(x, z)) * (1 - k) + (0.8 + 0.02 * Math.sin(x * 50)) * k; };
  const top = (x, z) => { const k = behind(x, z); return HIGH(U(x, z)) * (1 - k) + 1.19 * k; };
  const solid = intersect(drape(HIP, folds), all(under(low, { above: true, steep: 1.4 }), under(top, { steep: 0.8 })), 0.005);
  return carve(solid, [[intersect(offset(HIP, -0.012), under((x, z) => low(x, z) + 0.02, { steep: 1.4 }), 0.006), 0.004]]);
}

/** The sash: it comes round his left hip, crosses to the right thigh and falls between the leg and the stump. */
function sash() {
  const o = (p) => V.norm([p[0] - 0.08, 0.035, p[2] - 0.01]);
  const band = waveLock([[-0.18, 1.115, -0.052, 0.03], [-0.104, 1.14, -0.07, 0.036], [-0.03, 1.16, -0.108, 0.04], [0.07, 1.186, -0.122, 0.042], [0.176, 1.214, -0.094, 0.043], [0.24, 1.216, -0.01, 0.046], [0.219, 1.186, 0.078, 0.052], [0.147, 1.13, 0.126, 0.058], [0.058, 1.07, 0.147, 0.06], [-0.032, 1.01, 0.138, 0.057], [-0.096, 0.95, 0.106, 0.052], [-0.126, 0.88, 0.078, 0.047], [-0.133, 0.81, 0.064, 0.042], [-0.13, 0.735, 0.055, 0.036], [-0.122, 0.665, 0.046, 0.022]], o, { strands: 9, wind: 0.3, wave: 0.11, waves: 2.3, phase: 0.7, steps: 56, k: 0.004, flat: 0.8, thin: 0.21 });
  // the rest of it hangs behind, seen between his legs, and ends on his left in a gathered tail
  const mass = column([[0.6, 0.06, -0.12, 0.06, 0.04], [0.68, 0.066, -0.118, 0.085, 0.046], [0.8, 0.07, -0.106, 0.108, 0.05], [0.93, 0.08, -0.084, 0.122, 0.052], [1.02, 0.08, -0.06, 0.124, 0.052], [1.12, 0.08, -0.03, 0.11, 0.05]], { cap: 0.014 });
  const d = drawFrom(mass, 0, 10), e = drawFrom(mass, 0, 180), f = [];
  for (const [u, w, a] of [[-0.03, 0.013, 0.01], [-0.002, 0.016, 0.014], [0.03, 0.013, 0.01], [0.062, 0.016, 0.014], [0.096, 0.014, 0.011]]) f.push(laid(d, [[u - 0.03, 0.98, w * 0.6, a * 0.2], [u - 0.012, 0.88, w * 0.9, a * 0.7], [u + 0.01, 0.78, w, a], [u + 0.03, 0.69, w * 1.1, a * 0.9], [u + 0.036, 0.62, w * 1.1, a * 0.8]]));
  for (const [u, w, a] of [[-0.15, 0.015, 0.013], [-0.118, 0.012, 0.009], [-0.086, 0.017, 0.015], [-0.05, 0.013, 0.01], [-0.016, 0.017, 0.014], [0.016, 0.012, 0.009]]) f.push(laid(e, [[u * 0.5, 1.08, w * 0.4, 0], [u * 0.75, 0.98, w * 0.7, 0], [u * 0.95, 0.88, w, a * 0.35], [u + 0.01, 0.78, w * 1.1, a * 0.75], [u + 0.01, 0.69, w * 1.2, a * 0.85], [u + 0.004, 0.62, w * 1.2, a * 0.7]]));
  const HEM = (x) => 0.655 + 0.035 * Math.sin(x * 26 + 0.8) + 0.12 * Math.max(0, x - 0.1);
  const back = intersect(drape(mass, f), under((x) => HEM(x), { above: true, steep: 1.2 }), 0.005);
  const tail = waveLock([[0.236, 0.905, 0.0, 0.008], [0.228, 0.855, -0.012, 0.02], [0.21, 0.795, -0.028, 0.032], [0.192, 0.735, -0.046, 0.036], [0.178, 0.68, -0.06, 0.033]], (p) => V.norm([p[0] - 0.08, 0.1, p[2] + 0.05]), { strands: 7, wind: 0.42, wave: 0.12, phase: 2, steps: 16, k: 0.004, flat: 0.8, thin: 0.28 });
  // and a fold of it drops between his thighs on to the stump
  const drop = waveLock([[0.05, 0.99, 0.05, 0.034], [0.03, 0.92, 0.03, 0.044], [0.006, 0.84, 0.012, 0.05], [-0.018, 0.76, -0.004, 0.05], [-0.036, 0.69, -0.016, 0.044], [-0.046, 0.645, -0.022, 0.03]], () => [-0.25, 0, 1], { strands: 6, wind: 0.22, wave: 0.1, waves: 1.2, phase: 1.1, steps: 26, k: 0.004, flat: 0.8, thin: 0.27 });
  return union(0.006, band, back, tail, drop);
}

/** What he holds against the stump: a melon, apples, long leaves of maize curling between his hands, a bunch of grapes. */
function fruit() {
  const o = [-0.4, 0.05, 1], ribbon = (pts, w, phase) => [waveLock(pts.map(([x, y, z, k]) => [x, y, z, w * k]), () => o, { strands: 3, wind: 0.4, wave: 0.1, phase, steps: 16, k: 0.0055, flat: 0.8, thin: 0.4 }), 0.003];
  return add(pumpkin([-0.158, 1.232, 0.126], [-0.2, 0.8, 0.5], 0.053, 9, 3), [
    [apple([-0.072, 1.062, 0.188], [0.5, 0.5, 0.7], 0.034, 5), 0.003], [apple([-0.196, 1.186, 0.09], [-0.7, 0.4, 0.5], 0.036, 6), 0.003], [apple([-0.1, 1.182, 0.146], [0.5, 0.6, 0.6], 0.033, 7), 0.003], [apple([-0.066, 1.13, 0.152], [0.8, 0.4, 0.4], 0.028, 8), 0.003],
    [grapes([-0.148, 1.05, 0.142], [-0.05, -1, 0.02], 0.118, 0.036, 0.0105, 21), 0.002],
    ribbon([[-0.116, 1.236, 0.168, 0.7], [-0.09, 1.2, 0.19, 1], [-0.106, 1.158, 0.196, 1.05], [-0.082, 1.124, 0.196, 0.8], [-0.06, 1.108, 0.184, 0.25]], 0.0165, 0.3), ribbon([[-0.078, 1.226, 0.15, 0.6], [-0.05, 1.196, 0.166, 1], [-0.052, 1.156, 0.172, 1], [-0.03, 1.13, 0.162, 0.7], [-0.012, 1.122, 0.146, 0.2]], 0.0155, 1.7),
    [vineLeaf([-0.178, 1.046, 0.128], [-0.85, -0.2, 0.0], [-0.5, 0.1, 1], 0.055, 31), 0.003], [vineLeaf([-0.12, 1.048, 0.166], [0.5, -0.8, -0.1], [0.1, 0.3, 1], 0.042, 32), 0.003], [vineLeaf([-0.152, 1.08, 0.156], [-0.7, 0.5, 0.05], [-0.3, 0.3, 1], 0.04, 33), 0.003],
    [union(0.02, ellipsoid([-0.15, 1.15, 0.12], [0.05, 0.09, 0.05]), ellipsoid([-0.13, 1.06, 0.14], [0.04, 0.05, 0.04])), 0.004]]);
}

/** The ground: the slab rising to the back, the stump he leans on, the pile of the garden's gifts at his left foot. */
const rise = (x, z) => { const w = 0.3 * x + 0.95 * z, t = Math.min(1, Math.max(0, (0.15 - w) / 0.2)); return 0.128 * t * t * (3 - 2 * t) + 0.004 * Math.sin(x * 33 + 1) * Math.sin(z * 29); };
function ground() {
  const flat = slab({ half: [0.215, 0.222], cut: 0.092, h: EDGE, top: rise, name: ['VERTVNO', -0.112, 0.118, 0.03, 0.222, 0.042], seed: 180 });
  // grass as the carver drew it: tufts of fine curved lines cut in the ground
  const tuft = Array.from({ length: 34 }, (_, i) => [-0.24 + 0.48 * hash(i, 71), -0.24 + 0.48 * hash(i, 72), 170 + 60 * hash(i, 73), 6.28 * hash(i, 74)]);
  const base = displace(flat, (x, y, z) => {
    if (y < EDGE + rise(x, z) - 0.0035) return 0;
    let d = 1, k = 0; for (let i = 0; i < tuft.length; i++) { const q = (x - tuft[i][0]) ** 2 + (z - tuft[i][1]) ** 2; if (q < d) { d = q; k = i; } }
    const t = tuft[k], l = Math.sqrt(d), a = Math.atan2(z - t[1], x - t[0]);
    return 0.0013 * Math.sin(l * t[2] + 1.2 * Math.sin(a * 2 + t[3])) * Math.min(1, l * 60) * (0.55 + 0.45 * Math.sin(a + t[3]));
  }, 0.0014, 0.006);
  // the trunk, as thick as his thigh, sawn off under the elbow; two boughs were cut from it
  const prop = stump([[-0.13, 0.06, -0.05, 0.1], [-0.13, 0.2, -0.045, 0.108], [-0.131, 0.36, -0.04, 0.11], [-0.134, 0.52, -0.038, 0.108], [-0.15, 0.7, -0.04, 0.102], [-0.186, 0.9, -0.042, 0.095], [-0.226, 1.08, -0.042, 0.089], [-0.25, 1.2, -0.034, 0.082], [-0.256, 1.255, -0.03, 0.062]], { bark: 0.0014, seed: 7, twist: 0.5, stubs: [[[-0.24, 0.9, -0.06], [-0.316, 0.962, -0.09], 0.036], [[-0.13, 0.66, 0.02], [-0.142, 0.7, 0.082], 0.02]] });
  const core = union(0.05, ellipsoid([-0.02, 0.4, -0.07], [0.11, 0.3, 0.055]), ellipsoid([0.03, 0.26, -0.12], [0.12, 0.12, 0.075]), ellipsoid([0.105, 0.34, -0.13], [0.06, 0.16, 0.055]), ellipsoid([0.1, 0.5, -0.13], [0.048, 0.16, 0.05]), ellipsoid([0.06, 0.52, -0.125], [0.05, 0.18, 0.045]));
  const rough = displace(core, (x, y, z) => 0.0045 * noise3(x * 17, y * 17, z * 17) + 0.0012 * noise3(x * 50, y * 50, z * 50), 0.006, 0.02);
  const pile = [], P = (f, k = 0.003) => pile.push([f, k]);
  P(pumpkin([0.112, 0.374, -0.066], [0.42, 0.3, 0.86], 0.058, 12, 1));
  P(rose([0.122, 0.588, -0.1], V.norm([0.5, 0.35, 0.8]), 0.05, 301, { hole: 0.04, flat: 0.5, deep: 0.26, step: 0.7 })); P(rose([0.085, 0.655, -0.112], V.norm([0.1, 0.5, 0.8]), 0.034, 302, { hole: 0.04, flat: 0.55 })); P(rose([0.15, 0.548, -0.112], V.norm([0.8, 0.1, 0.6]), 0.032, 303, { hole: 0.04, flat: 0.6 }));
  // a broad acanthus leaf, its lobes one over the other, and lesser leaves pushed in wherever a gap would show
  for (let i = 0; i < 5; i++) { const t = i / 4, y = 0.43 + 0.105 * t; for (const q of [-1, 1]) P(leaf([0.116 + q * (0.03 - 0.012 * t), y + 0.012, -0.082 + 0.01 * Math.sin(t * 3)], [q * (0.95 - 0.35 * t), 0.5 + 0.3 * t, 0.16], [0.3 + q * 0.35, -0.25, 1], 0.042 - 0.012 * t, 0.0175 - 0.003 * t), 0.003); }
  P(limb([[0.112, 0.415, -0.07, 0.007], [0.116, 0.48, -0.064, 0.0065], [0.12, 0.555, -0.074, 0.004]]), 0.006);
  [[0.05, 0.46, -0.092], [0.06, 0.4, -0.08], [0.165, 0.45, -0.12], [0.16, 0.52, -0.13], [0.15, 0.6, -0.14], [0.06, 0.58, -0.1], [0.07, 0.33, -0.05], [0.165, 0.34, -0.1], [0.176, 0.4, -0.12], [0.1, 0.305, -0.03], [0.14, 0.3, -0.03], [0.172, 0.29, -0.06], [0.19, 0.27, -0.1], [0.06, 0.28, -0.02], [0.12, 0.265, 0.02], [0.16, 0.25, 0.0], [0.19, 0.24, -0.04], [0.09, 0.25, 0.04], [0.15, 0.22, 0.06], [0.19, 0.2, 0.03]].forEach(([x, y, z], i) => {
    const a = i * 2.4 + 0.6, d = [Math.cos(a), 0.55 * Math.sin(a) - 0.25, 0.35 * Math.sin(a * 1.7)]; P(leaf([x, y, z], d, [0.35 * Math.sin(i), 0.55, 0.9], 0.036 + 0.012 * hash(i, 5), 0.017 + 0.005 * hash(i, 6)), 0.004);
  });
  P(rose([0.14, 0.262, 0.035], V.norm([0.3, 0.7, 0.7]), 0.027, 310, { hole: 0.05, flat: 0.6 })); P(rose([0.184, 0.262, -0.018], V.norm([0.7, 0.6, 0.4]), 0.024, 311, { hole: 0.05, flat: 0.6 })); P(rose([0.166, 0.318, -0.05], V.norm([0.6, 0.4, 0.7]), 0.024, 312, { hole: 0.05, flat: 0.6 }));
  return add(base, [[prop, 0.035], [rough, 0.03], ...pile]);
}

/** The whole figure. `params.parts` limits it to some parts while one of them is being worked on. */
export function build(params = {}) {
  const want = (name) => !params.parts || params.parts.includes(name);
  const parts = [];
  if (want('ground')) parts.push([grounded(ground()), 0.004]);
  if (want('nude')) parts.push([nude(), 0.008]);
  if (want('head')) parts.push([headOn(), 0.013]);
  if (want('hip')) parts.push([handmade(hipCloth(), 0.0006), 0.003]);
  if (want('sash')) parts.push([handmade(sash(), 0.0006), 0.004]);
  if (want('fruit')) parts.push([fruit(), 0.004]);
  if (want('hands')) parts.push([hands(), 0.01]);
  const [first, ...rest] = parts;
  return add(first[0], rest);
}

export const VIEWS = {
  // the museum photograph: 773 x 1200, 1.75 mm per pixel, the slab centred on pixel column 379, its foot at row 1162
  museum: { yaw: 35, target: [0, 0.98, 0], span: 2.08, dist: 4.6, aspect: 0.42 },
  gardenR: { yaw: -18, pitch: -6, target: [0, 0.98, 0], span: 2.08, dist: 4.6, aspect: 0.42 },
  front: { yaw: 0, target: [0, 1.0, 0], span: 2.08, dist: 7, aspect: 0.42 },
  left: { yaw: 90, target: [0, 1.0, 0], span: 2.08, dist: 7, aspect: 0.4 },
  right: { yaw: -90, target: [0, 1.0, 0], span: 2.08, dist: 7, aspect: 0.4 },
  back: { yaw: 180, target: [0, 1.0, 0], span: 2.08, dist: 7, aspect: 0.42 },
  bust: { yaw: 35, target: [0, 1.6, 0], span: 0.8, dist: 4.6, aspect: 0.85 },
  bustR: { yaw: -18, target: [0, 1.6, 0], span: 0.8, dist: 4.6, aspect: 0.85 },
  head: { yaw: 35, target: [0.028, 1.85, 0.06], span: 0.42, dist: 4, aspect: 1 },
  headF: { yaw: 50, target: [0.028, 1.85, 0.06], span: 0.42, dist: 4, aspect: 1 },
  hips: { yaw: 35, target: [0, 1.0, 0], span: 0.7, dist: 4.6, aspect: 1.0 },
  hipsR: { yaw: -18, target: [0, 1.0, 0], span: 0.7, dist: 4.6, aspect: 1.0 },
  hipsL: { yaw: 90, target: [0, 0.98, 0], span: 0.7, dist: 4.6, aspect: 0.8 },
  hipsB: { yaw: 180, target: [0, 0.98, 0], span: 0.7, dist: 4.6, aspect: 0.8 },
  fruit: { yaw: 0, target: [-0.1, 1.15, 0.15], span: 0.42, dist: 3, aspect: 1 },
  legs: { yaw: 35, target: [0, 0.45, 0], span: 1.0, dist: 4.6, aspect: 0.75 },
};
