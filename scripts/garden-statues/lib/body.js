/**
 * The nude in clay for the statues of the garden: the trunk lofted through drawn sections, the limbs as one soft form each,
 * the muscles and the flesh laid over them. A shoulder is a broad overlap with a cap of muscle and a fold in the armpit, a
 * hip runs into the thigh without a seam: nowhere does one part end and the next begin.
 *
 * World frame of a statue: y up, +z in front, +x her left. Sizes are metres of a figure about 1.8 m tall.
 */
import { V, M3, sphere, ellipsoid as ball, union, add, carve } from '../../horse-tamers/lib/sdf.js';
import { loft, furrow, strap, snap } from '../../horse-tamers/lib/clay.js';
import { limb } from './anatomy.js';

/** The same field with a wider box: an ellipsoid runs lower than the true distance, and a soft join must feel it in time. */
export const wide = (f, m = 0.06) => { const g = (x, y, z, lim) => f(x, y, z, lim); g.b = f.b.map((v, i) => v + (i < 3 ? -m : m)); g.slack = f.slack; g.local = f.local; return g; };

const ellipsoid = (c, r, R) => wide(ball(c, r, R));

/** A frame of a body part: origin, up, front; `at(x, y, z)`: x to the left of the figure, y up, z to the front. */
export function frame(o, up, front) {
  const y = V.norm(up), z = V.norm(V.mad(front, y, -V.dot(front, y))), x = V.cross(y, z), R = M3.fromAxes(x, y, z);
  return { o, x, y, z, R, at: (a, b, c) => V.add(o, M3.apply(R, [a, b, c])), dir: (v) => M3.apply(R, v) };
}

/** The trunk through sections [x, y, z, half width, depth in front, depth behind, yaw]: yaw is where the section faces (degrees). */
export function trunk(sections, n = 44) {
  return loft(sections.map(([x, y, z, w, f, b, yaw = 0, tip = 0]) => ({ c: [x, y, z], u: [Math.sin(yaw * Math.PI / 180), tip, Math.cos(yaw * Math.PI / 180)], w, rt: f, rb: b })), { n, cap: 0.5 });
}

const axis = (a, b, front) => { const y = V.norm(V.sub(b, a)), z = V.norm(V.mad(front, y, -V.dot(front, y))); return { y, z, x: V.cross(y, z), len: V.dist(a, b) }; };

/**
 * A leg from the hip joint to the ankle. `front` is where the knee looks, `side` +1 for the left one; `male` draws the muscles, `dimples` 0 leaves out
 * the pits beside the knee cap (a knee bent far).
 * @param {{hip: number[], knee: number[], ankle: number[], front?: number[], side: number, s?: number, male?: number, thigh?: number, dimples?: number}} o
 */
export function leg({ hip, knee, ankle, front = [0, 0, 1], side, s = 1, male = 0, thigh = 1, dimples = 1 }) {
  const t = axis(hip, knee, front), c = axis(knee, ankle, front);
  // out: away from the other leg. The axes run down, so their x points to the right of the figure
  const T = (k, out, z) => V.add(V.lerp(hip, knee, k), V.add(V.mul(t.x, -out * side * s), V.mul(t.z, z * s)));
  const C = (k, out, z) => V.add(V.lerp(knee, ankle, k), V.add(V.mul(c.x, -out * side * s), V.mul(c.z, z * s)));
  const RT = M3.fromAxes(t.x, t.y, t.z), RC = M3.fromAxes(c.x, c.y, c.z), q = (p, r) => [...p, r * s];
  const w = thigh;
  let f = union(0.03 * s,
    limb([q(T(-0.08, 0, 0), 0.09 * w), q(T(0.15, 0.002, 0.004), 0.092 * w), q(T(0.42, 0.004, 0.008), 0.083 * w), q(T(0.72, 0.001, 0.004), 0.0675), q(C(0, 0, -0.004), 0.0565), q(C(0.12, 0, -0.01), 0.0525), q(C(0.3, 0.003, -0.017), 0.0555), q(C(0.55, 0.001, -0.012), 0.0455), q(C(0.8, 0, -0.003), 0.034), q(C(1, 0, 0), 0.032), q(C(1.1, 0, 0.012), 0.0325)]),
    ellipsoid(T(0.45, 0.004, 0.036), [0.054 * s, t.len * 0.36, 0.044 * s], RT),                 // the front of the thigh
    ellipsoid(T(0.3, 0.012, -0.034), [0.062 * s, t.len * 0.34, 0.05 * s], RT),                 // and its back
    ellipsoid(C(0.27, -0.016, -0.022), [0.036 * s, c.len * 0.21, 0.04 * s], RC),               // the calf: the inner head lower and fuller
    ellipsoid(C(0.24, 0.018, -0.02), [0.032 * s, c.len * 0.19, 0.036 * s], RC),
    limb([q(C(0.13, -0.002, 0.029), 0.013), q(C(0.5, -0.006, 0.021), 0.016), q(C(0.92, -0.001, 0.012), 0.018)]),      // the shin
    limb([q(C(0.6, 0, -0.03), 0.014), q(C(0.85, 0, -0.027), 0.011), q(C(1.02, 0, -0.029), 0.012)]));                  // the Achilles tendon
  f = add(f, [
    [ellipsoid(T(0.995, 0, 0.0375), [0.0265 * s, 0.031 * s, 0.02 * s], RT), 0.016 * s],          // the knee cap in its fat
    [ellipsoid(T(0.86, -0.026, 0.024), [0.026 * s, 0.05 * s, 0.026 * s], RT), 0.024 * s],        // the drop of muscle over it on the inside
    [ellipsoid(T(0.84, 0.028, 0.022), [0.02 * s, 0.05 * s, 0.024 * s], RT), 0.024 * s],
    [limb([q(C(0.055, 0, 0.034), 0.011), q(C(0.115, 0, 0.032), 0.013)]), 0.012 * s],
    [sphere(T(1.03, -0.03, 0.006), 0.03 * s), 0.024 * s]]);
  const cuts = [[ellipsoid(C(0.02, 0, -0.077), [0.026 * s, 0.05 * s, 0.014 * s], RC), 0.034 * s]];                       // the hollow of the knee
  if (dimples) for (const o of [-1, 1]) cuts.push([ellipsoid(C(0.03, 0.0315 * o, 0.0545), [0.009 * s, 0.026 * s, 0.0105 * s], RC), 0.024 * s]);   // the dimples beside the knee cap
  f = carve(f, cuts);
  if (male) {
    const g = (pts, r, k) => furrow(f, pts, r * s * male, k * s, 0.35);
    f = carve(f, [g([T(0.2, 0.08, 0.0), T(0.55, 0.085, 0.0), T(0.88, 0.055, 0.0)], 0.006, 0.026), g([T(0.15, -0.02, 0.09), T(0.45, -0.05, 0.075), T(0.78, -0.07, 0.03)], 0.006, 0.026), g([C(0.15, 0.05, 0.01), C(0.38, 0.05, 0.006), C(0.62, 0.04, 0)], 0.005, 0.02)]);
  }
  return { field: f, T, C };
}

/**
 * An arm: from over the shoulder joint to the wrist, running on into the palm (`into`, a point in the hand).
 * `front` is the side of the biceps. Its root is broad, so that it grows out of the chest instead of hanging on it.
 */
export function arm({ sh, el, wr, into = null, root = null, front = [0, 0, 1], s = 1, male = 0, r = 1, sharp = false }) {
  const u = axis(sh, el, front), e = axis(el, wr, front), q = (p, k) => [...p, k * s * r];
  const U = (k, x, z) => V.add(V.lerp(sh, el, k), V.add(V.mul(u.x, x * s), V.mul(u.z, z * s))), E = (k, x, z) => V.add(V.lerp(el, wr, k), V.add(V.mul(e.x, x * s), V.mul(e.z, z * s)));
  const pts = [...(root ? [q(root, 0.05)] : []), q(U(0, 0, 0), 0.0535), q(U(0.3, 0, 0.002), 0.0525), q(U(0.62, 0, 0.002), 0.0475), q(U(0.88, 0, 0), 0.0435)], fore = [q(E(0.02, 0, 0), 0.0435), q(E(0.24, 0, 0), 0.0455), q(E(0.6, 0, 0), 0.0375), q(E(0.97, 0, 0), 0.0275), ...(into ? [q(into, 0.021)] : [])];
  const RU = M3.fromAxes(u.x, u.y, u.z), m = 0.5 + 0.5 * male;
  // one sweep through the elbow; an arm folded back on itself (`sharp`) is two, for the sections of one would cross in the crook
  let f = union(0.024 * s, ...(sharp ? [limb([...pts, q(U(1, 0, 0), 0.043)]), limb([q(E(0, 0, 0), 0.043), ...fore])] : [limb([...pts, ...fore])]),
    ellipsoid(U(0.5, 0, 0.014 + 0.007 * male), [0.036 * s, u.len * 0.3, 0.036 * s * r], RU),              // biceps
    ellipsoid(U(0.42, 0, -0.016 - 0.006 * male), [0.036 * s, u.len * 0.32, 0.036 * s * r], RU),          // triceps
    sphere(V.add(el, V.mul(V.norm(V.sub(V.lerp(sh, wr, 0.5), el)), -0.018 * s)), 0.021 * s * (0.8 + 0.4 * male)));  // the point of the elbow
  if (male) f = carve(f, [furrow(f, [U(0.25, 0.05, 0), U(0.55, 0.05, 0), U(0.85, 0.045, 0)], 0.005 * s * male, 0.022 * s, 0.35), furrow(f, [U(0.25, -0.05, 0), U(0.55, -0.05, 0), U(0.85, -0.045, 0)], 0.005 * s * male, 0.022 * s, 0.35), furrow(f, [E(0.05, 0.0, 0.05), E(0.3, 0.006, 0.05), E(0.55, 0.006, 0.04)], 0.0045 * s * male, 0.02 * s, 0.35)]);
  return { field: f, U, E };
}

/** The cap of the shoulder: the deltoid runs from the collar bone and the blade over the joint to the middle of the upper arm. */
export function deltoid(C, sh, el, side, s = 1, k = 1) {
  const ad = V.norm(V.sub(el, sh)), out = V.mul(C.x, side), sd = V.norm(V.mad(V.add(out, V.mul(C.y, 0.3)), ad, -V.dot(V.add(out, V.mul(C.y, 0.3)), ad)));
  const D = (z, w) => limb([[...V.add(sh, V.add(V.mul(C.y, 0.03 * s), V.add(V.mul(C.z, z * s), V.mul(out, -0.012 * s)))), w * 0.8 * s], [...V.add(V.lerp(sh, el, 0.18), V.add(V.mul(sd, 0.021 * s * k), V.mul(C.z, z * 0.9 * s))), w * s], [...V.add(V.lerp(sh, el, 0.46), V.add(V.mul(sd, 0.018 * s), V.mul(C.z, z * 0.3 * s))), w * 0.6 * s]]);
  return union(0.022 * s, D(0.022, 0.034), D(0, 0.036), D(-0.024, 0.033));
}

/** Neck, slopes of the shoulders and collar bones over a trunk. `C` chest frame with its origin in the pit of the neck. */
export function shoulders(f, { C, head, skull, sh, el, s = 1, male = 0, neck = 0.0565, turn = 1, pit = 1 }) {
  const base = C.at(0, -0.045 * s, -0.03 * s), top = V.add(head, skull([0, -0.05, -0.022]));
  const parts = [[limb([[...base, (neck + 0.006) * s], [...V.lerp(base, top, 0.5), neck * s], [...top, neck * s]]), 0.045 * s]];
  for (const q of ['L', 'R']) {
    const d = q === 'L' ? 1 : -1, S = sh[q];
    parts.push([limb([[...C.at(0.025 * d, 0.0, -0.035), 0.045 * s], [...V.lerp(C.at(0.05 * d, -0.01, -0.03), S, 0.45), 0.046 * s], [...V.mad(S, C.z, -0.004 * s), 0.05 * s]]), 0.045 * s]);   // trapezius and the top of the chest
    parts.push([limb([[...C.at(0.07 * d, -0.1, -0.055), 0.05 * s], [...V.mad(V.lerp(C.at(0.09 * d, -0.09, -0.05), S, 0.6), C.z, -0.012 * s), 0.046 * s]]), 0.04 * s]);                             // behind it
    parts.push([limb([[...C.at(0.06 * d, -0.095, 0.022), 0.044 * s], [...V.lerp(C.at(0.09 * d, -0.08, 0.02), S, 0.62), 0.04 * s]]), 0.04 * s]);                                               // chest into the arm
    parts.push([deltoid(C, S, el[q], d, s, 1 + 0.3 * male), 0.034 * s]);
    parts.push([limb([[...C.at(0.012 * d, 0.0, 0.004), 0.0075 * s], [...V.lerp(C.at(0.014 * d, 0.004, 0.006), V.add(S, V.add(V.mul(C.y, 0.036 * s), V.mul(C.z, 0.014 * s))), 0.5), 0.0075 * s], [...V.add(S, V.add(V.mul(C.y, 0.036 * s), V.mul(C.z, 0.006 * s))), 0.01 * s]]), 0.024 * s]);   // the collar bone
    // the muscle that turns the head, strong on the side away from the look
    parts.push([limb([[...V.add(head, skull([0.052 * d, -0.055, -0.016])), 0.012 * s], [...V.lerp(V.add(head, skull([0.045 * d, -0.1, 0.0])), C.at(0.008 * d, 0.0, 0.0), 0.5), 0.0125 * s], [...C.at(0.009 * d, -0.002, 0.0), 0.009 * s]]), (0.018 + (turn * d > 0 ? 0 : 0.008)) * s]);
  }
  const whole = add(f, parts);
  return carve(whole, [[ellipsoid(V.mad(snap(whole, C.at(0, 0.004, 0.03)), C.z, (0.0052 + 0.006 * (1 - pit)) * s), [0.013 * s, 0.0105 * s, 0.0075 * s], C.R), 0.008 * s]]);      // the pit of the neck
}

/** The way out of a body at a point of its skin. */
const outward = (f, [x, y, z], e = 0.004) => V.norm([f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)]);

/**
 * The fold where the arm lies against the chest: from the front of the armpit down between them. [point, weight]: a soft cut
 * sinks a quarter of `k` whatever its width, so where the weight is below 1 the cutter is lifted off the skin and the fold runs out.
 */
export function armpit(f, pts, r = 0.0075, k = 0.02) { return [limb(pts.map(([p, m = 1]) => { const q = snap(f, p); return [...V.mad(q, outward(f, q), Math.max(0, 1 - m) * k * 0.8), r * m]; })), k]; }

/** A breast as a soft form on the ribs: `at` its middle on the chest, `R` where it looks, `r` its radius, `droop` its weight. */
export function breast(at, R, r = 0.052, droop = 1) {
  const p = (x, y, z) => V.add(at, M3.apply(R, [x * r, y * r, z * r]));
  return { field: wide(union(0.034, ellipsoid(p(0, 0.32, -0.45), [1.12 * r, 1.25 * r, 0.72 * r], R), ellipsoid(p(0, -0.1 * droop, 0.02), [0.95 * r, 0.9 * r, 0.8 * r], R))), tip: p(0.02, -0.06, 0.8), out: M3.apply(R, [0, 0, 1]) };
}

/** The nipple: a small soft button, hardly there. */
export function nipple(f, tip, out, k = 1) { const q = snap(f, tip); return [[ellipsoid(V.mad(q, out, -0.0012), [0.0085 * k, 0.0085 * k, 0.0026], M3.alongY(V.norm(V.cross(out, [1, 0, 0])), out)), 0.004], [sphere(V.mad(q, out, -0.0014), 0.0034 * k), 0.004]]; }

/** The navel: a small slanting pit with a soft lid. */
export function navel(f, p, k = 1) { const q = snap(f, p); return [ellipsoid(V.add(q, [0, 0.001, 0.001]), [0.0052 * k, 0.008 * k, 0.0095 * k]), 0.009]; }

export { furrow, strap, snap };
