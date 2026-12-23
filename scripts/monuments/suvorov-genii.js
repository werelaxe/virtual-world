/**
 * The gilded relief of the pedestal of the Suvorov monument (Fyodor Gordeev): Glory and Peace hold a wreath and a palm over the oval board with the
 * name; below them colours of the enemy hang over a ledge, crossed by their staffs, with a drum and trophies. (The board and its letters are model geometry.)
 *
 * Drawn flat, as the photograph shows it unrolled from the drum (u to the right of who looks at it, v up from the foot of the ledge, w out of the
 * stone, metres of the monument itself), and bent round the drum of radius `DRUM` at the end.
 */
import { V, M3, ellipsoid as ball, torus, box, union, add, carve, intersect, hash, smoothstep } from '../horse-tamers/lib/sdf.js';
import { wide } from '../garden-statues/lib/body.js';
import { limb } from '../garden-statues/lib/anatomy.js';
import { visage } from '../garden-statues/lib/visage.js';
import { move, scale } from '../horse-tamers/lib/sdf.js';

export const DRUM = 0.92;
const RAD = Math.PI / 180, E = (c, r, R) => wide(ball(c, r, R), 0.02), rz = (d) => M3.rotZ(d);
const view = (yaw, at, span, aspect, pitch = -4) => ({ yaw, pitch, roll: 0, dist: 9, target: at, span, aspect });
export const BOUNDS = [-0.95, -0.04, -0.1, 0.95, 1.72, 1.16];
export const VIEWS = { front: view(0, [0, 0.83, 0.8], 1.8, 1.05, -8), left: view(-38, [0, 0.83, 0.6], 1.8, 1.05), right: view(38, [0, 0.83, 0.6], 1.8, 1.05), heads: view(-6, [-0.1, 1.35, 0.8], 0.75, 1.5) };
export const CLOSED = true;

const U = (y, x, z) => [x, y, z]; void U;
/** A flat object bent round the drum. */
function bent(f) {
  const g = (x, y, z) => f(Math.atan2(x, z) * DRUM, y, Math.hypot(x, z) - DRUM) * 0.9;
  g.b = [-DRUM - 0.3, f.b[1], -0.25, DRUM + 0.3, f.b[4], DRUM + 0.35]; g.slack = 0;
  return g;
}
/** A wing: a bony edge through `edge` (points u, v), feathers from it towards `tips`, short ones over their roots. */
function wing(edge, tips, w = 0.03, n = 13) {
  const at = (list, t) => { const q = t * (list.length - 1), i = Math.min(list.length - 2, Math.floor(q)), k = q - i, s = k * k * (3 - 2 * k); return [0, 1].map((c) => list[i][c] + (list[i + 1][c] - list[i][c]) * (0.5 * k + 0.5 * s)); }, out = [];
  for (let i = 0; i < n; i++) { const t = i / (n - 1), a = at(edge, t), b = at(tips, t), m = [0, 1].map((c) => a[c] + (b[c] - a[c]) * 0.55); out.push([limb([[a[0], a[1], w, 0.014], [m[0], m[1], w + 0.004 * (i % 2), 0.0215], [b[0], b[1], w - 0.012, 0.009]]), 0.003]); }
  for (let r = 0; r < 2; r++) for (let i = 0; i < n + 2; i++) { const t = i / (n + 1), a = at(edge, t), b = at(tips, t), k = 0.42 - 0.17 * r; out.push([limb([[a[0], a[1], w + 0.012 + 0.008 * r, 0.013], [a[0] + (b[0] - a[0]) * k * 0.6, a[1] + (b[1] - a[1]) * k * 0.6, w + 0.02 + 0.007 * r, 0.0175], [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, w + 0.013 + 0.006 * r, 0.009]]), 0.003]); }
  out.push([limb(edge.map(([u, v], i) => [u, v, w + 0.026, 0.026 - 0.016 * (i / (edge.length - 1)) ** 2])), 0.012]);
  return add(out[0][0], out.slice(1));
}
/** A head on a neck: the face of the library turned, curls combed back into a knot or a wreath of hair. */
function head(at, yaw, pitch, roll, s, seed) {
  let f = visage({ width: 0.98, jaw: 1, cheek: 0.005, eye: { gap: 0.0315, w: 0.017, open: 0.011, lid: 0.003, fold: 0.0015 }, nose: { root: 0.012, tip: 0.025 }, mouth: { w: 0.021 } });
  const curls = [];
  for (let k = 0; k < 64; k++) { const a = hash(seed, k) * 6.283, e = -0.35 + 1.9 * Math.sqrt((k + 0.5) / 64) * 0.92, d = [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)]; if (d[2] > 0.5 && d[1] < 0.6) continue; const c = [d[0] * 0.082, 0.028 + d[1] * 0.1, -0.012 + d[2] * 0.098], t = V.norm(V.cross(d, [0.3, 1, 0.2])); curls.push([limb([[...V.mad(c, t, -0.018), 0.012], [...V.mad(c, d, 0.006), 0.017], [...V.mad(c, t, 0.018), 0.011]]), 0.003]); }
  curls.push([E([0, 0.05, -0.02], [0.081, 0.088, 0.098]), 0.004], [E([0, 0.055, -0.115], [0.038, 0.034, 0.034]), 0.008]);
  f = add(f, curls);
  const R = M3.mul(M3.rotY(yaw), M3.mul(M3.rotX(pitch), M3.rotZ(roll)));
  return scale(move(f, R, V.mul(at, 1 / s)), s);
}
const path = (pts, k = 1) => limb(pts.map(([u, v, w, r]) => [u, v, w, r * k]));
const folds = (list, k = 0.006) => list.map((p) => [path(p), k]);

/** The youth on the left, seen from the front: bare to the hips, a cloth knotted round them, the left arm lifted with a palm. */
function glory() {
  const W = 0.055;
  let f = union(0.03, E([-0.495, 1.315, W], [0.083, 0.075, 0.05]), E([-0.49, 1.225, W + 0.004], [0.066, 0.075, 0.047]), E([-0.495, 1.135, W], [0.062, 0.065, 0.045]), E([-0.5, 1.06, W], [0.074, 0.06, 0.048]));
  f = add(f, [[E([-0.525, 1.325, W + 0.034], [0.038, 0.03, 0.02]), 0.018], [E([-0.462, 1.325, W + 0.034], [0.038, 0.03, 0.02]), 0.018], [path([[-0.485, 1.36, W, 0.036], [-0.472, 1.39, W + 0.008, 0.031], [-0.463, 1.42, W + 0.012, 0.031]]), 0.02]]);
  f = carve(f, [[path([[-0.492, 1.33, W + 0.056, 0.006], [-0.49, 1.24, W + 0.056, 0.005], [-0.495, 1.12, W + 0.052, 0.005]]), 0.014], [E([-0.495, 1.12, W + 0.05], [0.006, 0.007, 0.01]), 0.008]]);
  const cloth = [[-0.57, 1.075], [-0.535, 1.085], [-0.5, 1.08], [-0.465, 1.075], [-0.43, 1.085]].map(([u, v], i) => [[u, v, W + 0.03, 0.013], [u - 0.012 + 0.004 * i, v - 0.16, W + 0.044, 0.018], [u - 0.03 + 0.004 * i, v - 0.33, W + 0.035, 0.0165], [u - 0.05 + 0.002 * i, 0.555 + 0.012 * (i % 2), W + 0.025, 0.017]]);
  f = add(f, [
    [union(0.03, path([[-0.53, 1.05, W, 0.056], [-0.535, 0.85, W, 0.05], [-0.56, 0.6, W - 0.01, 0.04]]), path([[-0.47, 1.05, W + 0.006, 0.058], [-0.468, 0.84, W + 0.022, 0.05], [-0.515, 0.6, W, 0.038]])), 0.03],
    ...folds(cloth, 0.012), ...folds([[[-0.58, 1.06, W + 0.026, 0.014], [-0.52, 1.03, W + 0.05, 0.017], [-0.46, 1.05, W + 0.054, 0.017], [-0.42, 1.1, W + 0.03, 0.014]], [[-0.58, 1.09, W + 0.02, 0.012], [-0.51, 1.065, W + 0.046, 0.015], [-0.43, 1.105, W + 0.036, 0.015]], [[-0.43, 1.1, W + 0.04, 0.02], [-0.405, 1.02, W + 0.04, 0.017], [-0.415, 0.9, W + 0.034, 0.02], [-0.44, 0.78, W + 0.028, 0.012]]], 0.008),
    // feet
    [path([[-0.565, 0.56, W, 0.024], [-0.575, 0.535, W + 0.03, 0.021], [-0.585, 0.527, W + 0.06, 0.014]]), 0.012], [path([[-0.52, 0.56, W + 0.01, 0.024], [-0.505, 0.535, W + 0.04, 0.021], [-0.495, 0.527, W + 0.07, 0.014]]), 0.012],
    // the right arm folded on the breast, the left one lifted to the palm
    [path([[-0.565, 1.345, W, 0.03], [-0.6, 1.25, W + 0.01, 0.0265], [-0.588, 1.18, W + 0.03, 0.0245], [-0.52, 1.22, W + 0.055, 0.0205], [-0.485, 1.25, W + 0.062, 0.017], [-0.46, 1.262, W + 0.062, 0.013]]), 0.016],
    [path([[-0.415, 1.35, W, 0.031], [-0.345, 1.345, W + 0.012, 0.0265], [-0.29, 1.37, W + 0.02, 0.0235], [-0.25, 1.45, W + 0.024, 0.02], [-0.215, 1.52, W + 0.026, 0.0155], [-0.2, 1.55, W + 0.028, 0.017]]), 0.02],
  ]);
  return union(0.003, wing([[-0.555, 1.36], [-0.6, 1.475], [-0.68, 1.53], [-0.77, 1.47], [-0.83, 1.33]], [[-0.62, 1.13], [-0.68, 1.02], [-0.76, 0.98], [-0.83, 0.98], [-0.88, 1.03]], 0.022, 12), wing([[-0.44, 1.37], [-0.41, 1.44], [-0.36, 1.49], [-0.3, 1.5]], [[-0.4, 1.28], [-0.34, 1.29], [-0.28, 1.34], [-0.24, 1.42]], 0.014, 7), f, head([-0.455, 1.457, W + 0.03], 28, 4, -8, 0.6, 3));
}
/** The woman on the right, in profile, in a high-girt gown: one arm holds the wreath out over the board, the other keeps its edge. */
function peace() {
  const W = 0.06;
  let f = union(0.035, E([0.424, 1.31, W], [0.064, 0.078, 0.058], rz(-14)), E([0.45, 1.215, W], [0.063, 0.085, 0.055], rz(-10)), E([0.475, 1.15, W], [0.067, 0.07, 0.055]), E([0.5, 1.09, W], [0.076, 0.085, 0.056], rz(16)), path([[0.5, 1.05, W, 0.078], [0.5, 0.85, W + 0.004, 0.075], [0.52, 0.6, W - 0.004, 0.078]]), path([[0.54, 1.06, W - 0.01, 0.072], [0.6, 0.84, W - 0.012, 0.066], [0.66, 0.62, W - 0.02, 0.058]]));
  f = add(f, [[E([0.375, 1.275, W + 0.022], [0.034, 0.034, 0.034]), 0.022], [path([[0.42, 1.365, W, 0.037], [0.398, 1.4, W, 0.032], [0.378, 1.43, W + 0.002, 0.032]]), 0.02]]);
  // the bunched cloth round the hips, the gown in long folds down to the feet, blown back
  f = add(f, folds([[[0.36, 1.1, W + 0.03, 0.018], [0.43, 1.045, W + 0.06, 0.026], [0.52, 1.05, W + 0.066, 0.028], [0.6, 1.12, W + 0.04, 0.022]], [[0.37, 1.05, W + 0.03, 0.017], [0.45, 0.99, W + 0.062, 0.024], [0.54, 1.0, W + 0.062, 0.025], [0.61, 1.08, W + 0.03, 0.018]], [[0.38, 1.16, W + 0.036, 0.014], [0.45, 1.13, W + 0.054, 0.018], [0.53, 1.16, W + 0.05, 0.018], [0.57, 1.21, W + 0.03, 0.013]], [[0.36, 1.08, W + 0.03, 0.024], [0.33, 1.0, W + 0.034, 0.022], [0.345, 0.9, W + 0.03, 0.022], [0.33, 0.81, W + 0.022, 0.012]]], 0.01));
  f = add(f, folds(Array.from({ length: 9 }, (_, i) => { const t = i / 8, a = 0.415 + 0.19 * t; return [[a, 1.0 - 0.03 * ((i * 2) % 3), W + 0.052 - 0.03 * t * t, 0.012], [a - 0.006 + 0.03 * t * t, 0.86, W + 0.068 - 0.05 * t * t, 0.0165], [a - 0.012 + 0.085 * t * t, 0.7, W + 0.064 - 0.055 * t * t, 0.0185], [a - 0.02 + 0.17 * t * t, 0.555 + 0.02 * t + 0.01 * (i % 2), W + 0.056 - 0.05 * t * t, 0.0195]]; }), 0.009));
  f = add(f, folds([[[0.375, 1.31, W + 0.045, 0.008], [0.42, 1.26, W + 0.056, 0.01], [0.47, 1.23, W + 0.045, 0.009]], [[0.385, 1.345, W + 0.04, 0.008], [0.43, 1.3, W + 0.055, 0.01], [0.48, 1.29, W + 0.04, 0.008]], [[0.39, 1.205, W + 0.04, 0.01], [0.445, 1.19, W + 0.056, 0.011], [0.5, 1.205, W + 0.035, 0.01]]], 0.007));
  f = add(f, [
    [path([[0.46, 0.545, W + 0.02, 0.026], [0.425, 0.53, W + 0.045, 0.02], [0.39, 0.526, W + 0.055, 0.013]]), 0.012], [path([[0.7, 0.575, W - 0.02, 0.022], [0.735, 0.55, W - 0.01, 0.018], [0.75, 0.53, W, 0.013]]), 0.012],
    [path([[0.415, 1.35, W + 0.03, 0.033], [0.35, 1.385, W + 0.046, 0.031], [0.27, 1.4, W + 0.046, 0.029]]), 0.016], [path([[0.3, 1.395, W + 0.046, 0.024], [0.18, 1.405, W + 0.044, 0.021], [0.07, 1.415, W + 0.044, 0.016], [0.02, 1.405, W + 0.044, 0.018], [-0.02, 1.385, W + 0.044, 0.012]]), 0.008],
    [path([[0.44, 1.33, W + 0.044, 0.028], [0.4, 1.22, W + 0.07, 0.025], [0.345, 1.13, W + 0.064, 0.022], [0.31, 1.06, W + 0.05, 0.019], [0.29, 1.015, W + 0.05, 0.022], [0.27, 0.975, W + 0.04, 0.012]]), 0.012],
  ]);
  for (let i = 0; i < 4; i++) f = add(f, [[torus([0.36 - 0.028 * i, 1.382 + 0.005 * i, W + 0.046], 0.029, 0.0065, M3.alongY(V.norm([1, -0.15, 0]), [0, 0, 1])), 0.006]]);
  return union(0.003, wing([[0.47, 1.34], [0.53, 1.47], [0.65, 1.53], [0.79, 1.44], [0.92, 1.29], [1.0, 1.15]], [[0.56, 1.24], [0.68, 1.16], [0.8, 1.1], [0.92, 1.04], [1.03, 1.0], [1.075, 1.02]], 0.026, 16), f, head([0.35, 1.472, W + 0.004], -72, 2, 6, 0.61, 8));
}
/** The ledge with the colours of the enemy hung over it, two staffs crossed behind the knots, a drum, a helmet, tassels. */
function trophies() {
  const T = 0.03, parts = [];
  let f = union(0.002, box([0.01, 0.255, 0.0], [0.79, 0.255, T], 0.006), box([-0.045, 0.555, 0.0], [0.215, 0.055, T], 0.005));
  // the cloth: folds fan from the two knots and meet in the swag
  const L = [-0.6, 0.485], R = [0.47, 0.475], S = (a, k, b, w, r) => [[a[0], a[1], w * 0.6, r * 0.7], [(a[0] * 0.55 + b[0] * 0.45) + k[0], (a[1] * 0.55 + b[1] * 0.45) + k[1], w, r], [b[0], b[1], w * 0.85, r * 0.9]];
  const skin = [[S(L, [0, -0.1], [0.02, 0.06], 0.045, 0.05)], [S(R, [0, -0.08], [0.02, 0.06], 0.045, 0.05)], [S(L, [0, -0.02], [-0.5, 0.05], 0.04, 0.045)], [S(L, [0, -0.06], [-0.26, 0.05], 0.045, 0.055)], [S(R, [0, -0.05], [0.3, 0.07], 0.04, 0.05)]].map(([p]) => [path(p), 0.06]);
  f = add(f, [[union(0.05, ...skin.map((q) => q[0]), E([-0.12, 0.2, 0.03], [0.42, 0.15, 0.03])), 0.012]]);
  const lines = [];
  for (let i = 0; i < 9; i++) { const t = i / 8; lines.push(S(L, [0.03 * t, -0.03 - 0.09 * t], [-0.6 + 0.72 * t, 0.035 + 0.03 * Math.sin(i * 2.3)], 0.068 + 0.01 * (i % 2), 0.014 + 0.006 * hash(i, 2))); }
  for (let i = 0; i < 8; i++) { const t = i / 7; lines.push(S(R, [-0.02 * t, -0.02 - 0.085 * t], [0.4 - 0.5 * t, 0.05 + 0.05 * t + 0.02 * Math.sin(i * 1.9)], 0.064 + 0.01 * (i % 2), 0.013 + 0.006 * hash(i, 5))); }
  for (let i = 0; i < 4; i++) lines.push([[-0.54 + 0.02 * i, 0.44 - 0.05 * i, 0.06, 0.012], [-0.1, 0.315 - 0.055 * i, 0.066, 0.017], [0.4, 0.42 - 0.055 * i, 0.055, 0.012]]);
  f = add(f, folds(lines, 0.022));
  // the wavy lower edge
  parts.push([path(Array.from({ length: 25 }, (_, i) => { const u = -0.64 + i * 0.047; return [u, 0.035 + 0.02 * Math.sin(i * 1.35) + 0.018 * Math.sin(i * 0.6), 0.055 + 0.018 * Math.sin(i * 1.35 + 1), 0.0125]; })), 0.006]);
  // staffs with their points
  for (const [a, b] of [[[-0.17, 0.66], [0.72, 0.17]], [[0.1, 0.655], [-0.73, 0.33]]]) { const d = V.norm([b[0] - a[0], b[1] - a[1], 0]), p = (t, w = 0.088) => [a[0] + d[0] * t, a[1] + d[1] * t, w], l = Math.hypot(b[0] - a[0], b[1] - a[1]); parts.push([limb([[...p(0, 0.05), 0.0085], [...p(l * 0.3, 0.086), 0.009], [...p(l * 0.7, 0.1), 0.009], [...p(l, 0.075), 0.009]]), 0.002], [E(p(-0.035, 0.045), [0.012, 0.045, 0.009], M3.rotZ(-Math.atan2(d[0], d[1]) / RAD)), 0.004], [torus(p(0.01, 0.052), 0.012, 0.004, M3.alongY(d, [0, 0, 1])), 0.002]); }
  // knots, the drum, helmet and tassels
  parts.push([E([L[0], L[1] + 0.005, 0.055], [0.036, 0.03, 0.026]), 0.012], [E([R[0], R[1] + 0.005, 0.055], [0.034, 0.028, 0.026]), 0.012], [path([[L[0], L[1] + 0.01, 0.05, 0.018], [L[0] - 0.05, L[1] - 0.05, 0.05, 0.017], [L[0] - 0.06, L[1] - 0.16, 0.046, 0.02], [L[0] - 0.09, L[1] - 0.26, 0.04, 0.012]]), 0.008]);
  const drum = [0.6, 0.29], ringOf = (k, w, r) => path(Array.from({ length: 25 }, (_, i) => { const t = i * 15 * RAD; return [drum[0] + Math.sin(t) * 0.088 * k, drum[1] + Math.cos(t) * 0.125 * k, w, r]; }));
  parts.push([E([drum[0], drum[1], 0.03], [0.09, 0.127, 0.02]), 0.003], [ringOf(1, 0.045, 0.0085), 0.003], [ringOf(0.86, 0.048, 0.004), 0.002]);
  parts.push([E([-0.61, 0.09, 0.06], [0.055, 0.06, 0.045]), 0.01], [torus([-0.61, 0.065, 0.065], 0.057, 0.009, M3.rotX(20)), 0.005], [path([[-0.66, 0.15, 0.05, 0.014], [-0.6, 0.175, 0.07, 0.017], [-0.54, 0.13, 0.06, 0.012]]), 0.006], [path([[-0.74, 0.06, 0.04, 0.02], [-0.68, 0.045, 0.05, 0.02], [-0.55, 0.035, 0.05, 0.014]]), 0.01]);
  for (const [u, v, s] of [[0.63, 0.115, 1], [0.7, 0.085, 1], [0.57, 0.07, 0.9]]) parts.push([path([[u, v + 0.045 * s, 0.05, 0.008], [u, v + 0.02 * s, 0.056, 0.016], [u + 0.004, v - 0.035 * s, 0.05, 0.02]]), 0.004], [torus([u, v + 0.026 * s, 0.056], 0.015, 0.005), 0.003]);
  parts.push([path([[0.44, 0.045, 0.045, 0.02], [0.55, 0.035, 0.05, 0.022], [0.7, 0.04, 0.045, 0.018], [0.77, 0.06, 0.04, 0.01]]), 0.01]);
  return add(f, parts);
}
/** The palm branch and the laurel wreath between the two hands. */
function palm() {
  const W = 0.095, stem = [[-0.27, 1.5], [-0.19, 1.565], [-0.06, 1.62], [0.09, 1.63], [0.23, 1.59]], parts = [[path(stem.map(([u, v], i) => [u, v, W, 0.0095 - 0.0012 * i])), 0.002]];
  for (let i = 0; i < 14; i++) { const t = i / 13, q = 1.05 + t * 2.95, k = Math.min(3, Math.floor(q)), s = q - k, a = [0, 1].map((c) => stem[k][c] + (stem[k + 1][c] - stem[k][c]) * s), L = 0.17 * (1 - 0.45 * t) * (0.65 + 0.35 * Math.sin(Math.min(1, t * 3) * 1.57)); parts.push([path([[a[0], a[1], W, 0.006], [a[0] + 0.05 * L / 0.17 + 0.02, a[1] - L * 0.42, W + 0.006, 0.0085], [a[0] + 0.075 * L / 0.17 + 0.03, a[1] - L, W - 0.006, 0.004]]), 0.002]); if (i % 2) parts.push([path([[a[0], a[1], W, 0.005], [a[0] + 0.045, a[1] + 0.012, W, 0.0065], [a[0] + 0.085, a[1] - 0.008, W - 0.004, 0.003]]), 0.002]); }
  for (let i = 0; i < 3; i++) parts.push([path([[-0.2 + 0.02 * i, 1.56, W, 0.009], [-0.205 + 0.035 * i, 1.61, W + 0.004, 0.013], [-0.23 + 0.05 * i, 1.655 - 0.01 * i, W, 0.005]]), 0.003]);
  const c = [-0.055, 1.365, W + 0.004];
  for (let i = 0; i < 24; i++) { const a = i * 15 * RAD, r = 0.066, p = [c[0] + Math.sin(a) * r * 0.86, c[1] + Math.cos(a) * r * 1.15, c[2]], t = [Math.cos(a), -Math.sin(a)], o = i % 2 ? 1 : -1; parts.push([path([[p[0] - t[0] * 0.012, p[1] - t[1] * 0.012, p[2], 0.006], [p[0] + t[0] * 0.006 + Math.sin(a) * 0.008 * o, p[1] + t[1] * 0.006 + Math.cos(a) * 0.008 * o, p[2] + 0.006, 0.0095], [p[0] + t[0] * 0.024 + Math.sin(a) * 0.014 * o, p[1] + t[1] * 0.024 + Math.cos(a) * 0.014 * o, p[2], 0.004]]), 0.003]); }
  return add(parts[0][0], parts.slice(1));
}
export function build() {
  const flat = union(0.003, trophies(), glory(), peace(), palm());
  const back = (x, y, z) => -0.025 - z; back.b = [-2, -1, -0.025, 2, 3, 1]; back.slack = 0;
  void carve; void smoothstep;
  return bent(intersect(flat, back, 0.002));
}
