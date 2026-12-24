/**
 * An ear as bodies of clay: the rim rolls out of the bowl over the top and dies in the lobe, the inner rim runs along it and forks above, between them a channel;
 * the bowl with its dark hole lies under the flap in front. It leans on the head (a root of flesh behind it) and does not stand off like a plate.
 * Shares of the height of the ear: a backwards, b up, c away from the head.
 */
import { V, M3, tube, ellipsoid, spline, add, carve } from '../../../horse-tamers/lib/sdf.js';

const RAD = Math.PI / 180;
/** The three places by which a photograph holds an ear, on the master in mm: `'@73,-4,3'` the hole, `'@75,28,-5'` the top, `'@73,-33,1'` the end of the lobe (x < 0 on the figure's right). */
export const EAR = { hole: [73, -4, 3], top: [75, 28, -5], lobe: [73, -33, 1] };
/** `flare` degrees the back edge stands off; `out` mm the ear is moved off the head; `wide`, `thick` shares; `lobe` its fullness; `lean` degrees added to what the marks say, `roll` how far the top stands further off than the lobe; `size`;
 * `free` 0..1: the lobe grows into the cheek (0, most people and nearly every marble) or hangs free of it (1). */
export const SHAPE = { flare: 18, out: 0, wide: 1, thick: 1, lobe: 1, lean: 0, roll: 7, size: 1, hole: 1, free: 0 };

/** @param {Function} field the bend of the head (fit.js)  @param {object} o SHAPE  @param {number} side 1 the figure's left, -1 its right  @returns `[[field, k, cut?], ...]` metres of the head, for `press` */
export function ear(field, o = {}, side = 1) {
  const E = { ...SHAPE, ...o }, go = (p) => { const q = [p[0] * side, p[1], p[2]], d = field(q); return [(q[0] + d[0]) * side, q[1] + d[1], q[2] + d[2]]; }, H = go(EAR.hole), T = go(EAR.top), B = go(EAR.lobe);
  const high = Math.hypot(T[1] - B[1], T[2] - B[2]) * 1.02 * E.size, lean = Math.atan2(-(T[2] - B[2]), T[1] - B[1]) + (E.lean - 3) * RAD, yaw = E.flare * RAD, roll = E.roll * RAD, cy = Math.cos(yaw), sy = Math.sin(yaw), cl = Math.cos(lean), sl = Math.sin(lean);
  const A = [sy, 0, -cy], C0 = [cy, 0, sy], Up = [0, 1, 0], a1 = V.add(V.mul(A, cl), V.mul(Up, -sl)), b0 = V.add(V.mul(A, sl), V.mul(Up, cl)), b1 = V.add(V.mul(b0, Math.cos(roll)), V.mul(C0, Math.sin(roll))), c1 = V.sub(V.mul(C0, Math.cos(roll)), V.mul(b0, Math.sin(roll)));
  const mid = [H[0] - 1.5 + E.out, (T[1] + B[1]) / 2, (T[2] + B[2]) / 2], at = V.sub(mid, [0, a1[1] * 0.27 * high * E.wide, a1[2] * 0.27 * high * E.wide]), k = high / 1000;
  const P = (a, b, c = 0) => { const q = V.add(at, V.add(V.mul(a1, a * high * E.wide), V.add(V.mul(b1, b * high), V.mul(c1, c * high)))); return [q[0] * side / 1000, q[1] / 1000, q[2] / 1000]; };
  const cord = (pts, n = 6) => tube(spline(pts.map(([a, b, c, r]) => [...P(a, b, c), r * k * E.thick]), (pts.length - 1) * n)), R = M3.fromAxes([a1[0] * side, a1[1], a1[2]], [b1[0] * side, b1[1], b1[2]], [c1[0] * side, c1[1], c1[2]]), el = (c, r) => ellipsoid(P(...c), r.map((v, i) => v * k * (i === 0 ? E.wide : 1)), R), m = 0.001;
  const rim = cord([[0.17, -0.03, -0.02, 0.022], [0.09, 0.06, 0.03, 0.03], [0.055, 0.19, 0.06, 0.036], [0.09, 0.34, 0.075, 0.038], [0.2, 0.45, 0.075, 0.038], [0.34, 0.47, 0.07, 0.038], [0.46, 0.4, 0.065, 0.037], [0.53, 0.25, 0.07, 0.036], [0.535, 0.08, 0.075, 0.033], [0.49, -0.09, 0.07, 0.03], [0.42, -0.23, 0.05, 0.03], [0.32, -0.35, 0.02, 0.036], [0.2, -0.41, -0.01, 0.034]]), F = 1 - E.free;
  const inner = cord([[0.21, -0.235, 0.045, 0.03], [0.31, -0.19, 0.045, 0.034], [0.385, -0.07, 0.055, 0.036], [0.41, 0.07, 0.06, 0.037], [0.385, 0.2, 0.05, 0.037], [0.33, 0.31, 0.035, 0.034], [0.26, 0.385, 0.03, 0.026]]), leg = cord([[0.39, 0.17, 0.045, 0.034], [0.3, 0.215, 0.03, 0.03], [0.19, 0.235, 0.02, 0.026], [0.1, 0.23, 0.015, 0.02]], 4);
  return [
    [el([0.14, -0.02, -0.12], [0.2, 0.32, 0.17]), 5 * m], [el([0.29, 0.13, 0], [0.26, 0.35, 0.05]), 2 * m], [el([0.26, -0.2, 0], [0.17, 0.24, 0.045]), 6 * m], [el([0.24 - 0.05 * F, -0.37, 0.03 - 0.03 * F], [0.13 * E.lobe, 0.105 * E.lobe, 0.05]), 4 * m], ...(F ? [[el([0.08, -0.36, -0.07], [0.15, 0.13, 0.1 * F]), 7 * m]] : []),
    [el([0.235, -0.02, 0.055], [0.13, 0.165, 0.085]), 3 * m, true], [el([0.24, 0.13, 0.045], [0.11, 0.06, 0.045]), 3 * m, true], [el([0.46, 0.14, 0.05], [0.045, 0.24, 0.03]), 2.5 * m, true], [el([0.24, 0.3, 0.05], [0.07, 0.06, 0.03]), 3 * m, true],
    [rim, 1.8 * m], [inner, 2.4 * m], [leg, 2.6 * m], [el([0.215, -0.235, 0.055], [0.05, 0.04, 0.035]), 2.5 * m], [el([0.075, -0.085, 0.03], [0.05, 0.085, 0.055]), 3 * m],
    ...(E.hole ? [[el([0.12, -0.07, 0], [0.045, 0.06, 0.1]), 2 * m, true]] : []),
  ];
}

/** Press parts `[field, k, cut?]` into a base one after the other: a cut takes away from what lies there, the parts after it are laid into the cut. */
export function press(base, parts) {
  let f = base, i = 0;
  while (i < parts.length) { let j = i; while (j < parts.length && !parts[j][2] === !parts[i][2]) j++; f = (parts[i][2] ? carve : add)(f, parts.slice(i, j)); i = j; }
  return f;
}
