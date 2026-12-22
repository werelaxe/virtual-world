/**
 * What an antique marble needs besides the horse and the man: the moulded pillar under the horse's belly and the empty
 * cuirass that props the hero's leg (both stand in the Quirinal groups and in P. Triscorni's copies before the Manege).
 */
import { V, M3, add, carve, union, box, ellipsoid, sphere, tube, cone, torus, spline } from './sdf.js';
import { loft } from './clay.js';

/** The pillar: base, shaft and a small cornice. `c` = the middle of its foot, `w` along x, `d` along z, `h` to the top. */
export function pillar(c, { w = 0.44, d = 0.4, h = 1.23, stub = 0 } = {}) {
  const B = (y0, y1, e, r = 0.006) => box([c[0], c[1] + (y0 + y1) / 2, c[2]], [w / 2 + e, (y1 - y0) / 2, d / 2 + e], r), top = h;
  return union(0.004,
    B(0, 0.13, 0.07), B(0.12, 0.165, 0.045, 0.018), B(0.16, 0.2, 0.02, 0.012),
    B(0.19, top - 0.13, 0),
    B(top - 0.15, top - 0.1, 0.018, 0.012), B(top - 0.11, top - 0.055, 0.045, 0.022), B(top - 0.06, top, 0.075),
    stub && box([c[0], top + stub / 2 - 0.02, c[2]], [w / 2 - 0.04, stub / 2 + 0.02, d / 2 - 0.05], 0.03));
}

/**
 * The muscled cuirass on its skirt of strips, `s` metres high, standing on the ground at `at` with its chest towards `face`.
 */
export function cuirass(at, face, s = 1.05, lean = [0, 1, 0]) {
  const y = V.norm(lean), z = V.norm(V.mad(face, y, -V.dot(face, y))), x = V.cross(y, z), R = M3.fromAxes(x, y, z);
  const P = (a, b, c) => V.add(at, M3.apply(R, [a * s, b * s, c * s]));
  const ring = (h, rx, rz, off = 0) => ({ c: P(0, h, off), u: M3.apply(R, [0, 0, 1]), rt: rz * s, rb: rz * s, w: rx * s });
  let f = loft([ring(0.0, 0.2, 0.165), ring(0.1, 0.19, 0.155), ring(0.24, 0.165, 0.13), ring(0.36, 0.152, 0.115), ring(0.5, 0.168, 0.122, 0.005), ring(0.66, 0.192, 0.13, 0.01), ring(0.78, 0.19, 0.115, 0.0), ring(0.88, 0.16, 0.085, -0.01), ring(0.94, 0.11, 0.06, -0.015)], { n: 40, cap: 0.3 });
  const both = (fn) => [fn(1), fn(-1)], E = (a, b, c, r) => ellipsoid(P(a, b, c), r.map((v) => v * s), R);
  f = add(f, [
    ...both((d) => [E(0.078 * d, 0.715, 0.082, [0.094, 0.07, 0.048]), 0.035]),                 // breasts
    ...both((d) => [E(0.04 * d, 0.57, 0.108, [0.038, 0.03, 0.024]), 0.012]),
    ...both((d) => [E(0.038 * d, 0.5, 0.106, [0.037, 0.03, 0.022]), 0.012]),
    ...both((d) => [E(0.034 * d, 0.41, 0.1, [0.04, 0.045, 0.022]), 0.014]),
    ...both((d) => [E(0.115 * d, 0.42, 0.04, [0.036, 0.05, 0.06]), 0.03]),
    ...both((d) => [cone(P(0.13 * d, 0.86, -0.05), P(0.1 * d, 0.8, 0.09), 0.042 * s, 0.034 * s), 0.012]),   // shoulder straps
  ]);
  // the belt and its knot
  const belt = Array.from({ length: 25 }, (_, i) => { const a = i / 24 * 6.2832; return [...P(0.158 * Math.sin(a), 0.335 + 0.012 * Math.cos(a), 0.12 * Math.cos(a) + 0.004), 0.011 * s]; });
  f = add(f, [[tube(belt), 0.004]]);
  // two rows of strips with rounded ends
  const strips = [];
  for (const [n, y0, y1, r0, r1, off] of [[15, 0.31, 0.15, 1.02, 1.07, 0], [15, 0.2, 0.0, 1.0, 1.05, 0.5]]) for (let i = 0; i < n; i++) {
    const a = (i + off) / n * 6.2832, sn = Math.sin(a), cs = Math.cos(a), at2 = (h, k) => { const q = h > 0.2 ? (h - 0.1) * 0.18 : 0, rx = 0.2 - (h * 0.14) - q * 0.02, rz = 0.165 - h * 0.14; return P(rx * k * sn, h, rz * k * cs); };
    strips.push(tube([[...at2(y0, r0), 0.019 * s], [...at2((y0 + y1) / 2, (r0 + r1) / 2), 0.0245 * s], [...at2(y1 + 0.022, r1), 0.026 * s]], { flat: 0.55, up: M3.apply(R, [sn, 0, cs]) }));
  }
  f = union(0.003, f, ...strips);
  return carve(f, [
    [E(0, 0.96, 0.02, [0.085, 0.1, 0.07]), 0.008],                                          // neck
    ...both((d) => [E(0.215 * d, 0.77, -0.005, [0.075, 0.1, 0.07]), 0.008]),              // arms
  ]);
}

/** A coil of cloth wound round a limb: from `a` to `b` in `n` slanting rounds. */
export function coil(a, b, { r = 0.09, t = 0.03, n = 4, slant = 0.35, up = [0, 1, 0] } = {}) {
  const d = V.sub(b, a), ax = V.norm(d), list = [];
  for (let i = 0; i < n; i++) {
    const c = V.mad(a, d, (i + 0.5) / n), k = i % 2 ? 1 : -0.6, tilt = V.norm(V.mad(ax, up, slant * k)), RR = M3.alongY(tilt, up);
    list.push(torus(c, r * (1 + 0.12 * Math.sin(i * 2.1)), t * (0.85 + 0.3 * ((i * 0.618) % 1)), RR));
  }
  return union(0.018, cone(a, b, r, r), ...list);
}
void spline;
