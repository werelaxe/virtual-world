/**
 * What a Russian general of 1812-1815 wears, in clay: the high open collar sewn with oak leaves, epaulettes with a heavy fringe, stars and
 * crosses, buttons, the gloved hand and its cuff, soft boots, the marshal's baton, the standards on the ground. Used by kutuzov.js and
 * barclay.js. Metres of a man of about 1.8; every part is given as fields with the radius of its seam: `[[field, k], ...]` for `add`.
 */
import { V, M3, sphere, ellipsoid as ball, cone, torus, box, union, add, carve, intersect, displace, hash, noise3, smoothstep } from '../../horse-tamers/lib/sdf.js';
import { wide } from '../../garden-statues/lib/body.js';
import { limb } from '../../garden-statues/lib/anatomy.js';
import { normalAt } from '../../horse-tamers/lib/clay.js';

export const RAD = Math.PI / 180, ALL = [-1.5, -0.4, -1.5, 1.5, 2.4, 1.5];
export const E = (c, r, R) => wide(ball(c, r, R), 0.02);
export const region = (g, b = ALL) => { g.b = b; g.slack = 0; return g; };
/** The point of the skin of `f` seen from `o` along `-d`. */
export function onto(f, o, d, far = 0.8) { let t = 0; for (let i = 0; i < 90; i++) { const v = f(o[0] - d[0] * t, o[1] - d[1] * t, o[2] - d[2] * t); if (v < 5e-4 || t > far) break; t += v * 0.8; } return V.mad(o, d, -t); }
/** Points on the skin by azimuth (degrees from the front to his left) round a vertical axis at `c` and height. */
export const roundOf = (f, c, reach = 0.7) => (deg, y) => { const d = [Math.sin(deg * RAD), 0, Math.cos(deg * RAD)]; return onto(f, [c[0] + d[0] * reach, y, c[1] + d[2] * reach], d, reach); };
/** The azimuth of a point round that axis. */
export const azimuth = (c) => (x, z) => Math.atan2(x - c[0], z - c[1]) / RAD;
/** A smooth curve through [t, value] knots. */
export const curveOf = (k) => (t) => { if (t <= k[0][0]) return k[0][1]; const n = k.length - 1; if (t >= k[n][0]) return k[n][1]; let i = 0; while (t > k[i + 1][0]) i++; const s = (t - k[i][0]) / (k[i + 1][0] - k[i][0]), p0 = k[Math.max(0, i - 1)][1], p1 = k[i][1], p2 = k[i + 1][1], p3 = k[Math.min(n, i + 2)][1]; return 0.5 * (2 * p1 + (p2 - p0) * s + (2 * p0 - 5 * p1 + 4 * p2 - p3) * s * s + (3 * p1 - p0 - 3 * p2 + p3) * s * s * s); };

/**
 * The standing collar round the neck, open before: `at` the middle of its foot, `up` its axis, `front` where it opens; radii `r0` at the foot, `r1` at the
 * edge, height `h`. Sprigs of oak run back along it.
 */
export function collar({ at, up, front, r0, r1, h, gap = 24, deep = 1.12, drop = 0.35 }) {
  const y = V.norm(up), z = V.norm(V.mad(front, y, -V.dot(front, y))), x = V.cross(y, z), P = (a, t, o = 0) => { const r = r0 + (r1 - r0) * t + o, f = 1 - drop * 0.5 * (1 + Math.cos(a * RAD)) * 0.5; return V.add(at, V.add(V.mul(y, h * t * f), V.add(V.mul(x, Math.sin(a * RAD) * r), V.mul(z, Math.cos(a * RAD) * r * deep)))); };
  const wall = (x0, y0, z0) => { const p = V.sub([x0, y0, z0], at), v = V.dot(p, y), a = V.dot(p, x), b = V.dot(p, z) / deep, q = Math.hypot(a, b), ang = Math.abs(Math.atan2(a, b)) / RAD, top = h * (1 - drop * 0.25 * (1 + Math.cos(ang * RAD))), r = r0 + (r1 - r0) * v / h; return Math.max(Math.abs(q - r) - 0.0052, v - top, -0.012 - v, (gap * (0.35 + 0.65 * Math.max(0, v) / h) - ang) * RAD * q); };
  const parts = [[region(wall, [at[0] - 0.14, at[1] - 0.08, at[2] - 0.16, at[0] + 0.14, at[1] + h + 0.08, at[2] + 0.16]), 0.006]];
  for (const s of [-1, 1]) {
    parts.push([limb(Array.from({ length: 13 }, (_, i) => [...P(s * (gap + 3 + i * 12.2), 0.955), 0.0052])), 0.003], [limb([0, 0.33, 0.66, 1].map((t) => [...P(s * (gap * (0.35 + 0.65 * t) + 2.5), t * 0.96), 0.0052])), 0.003]);
    // a stem with leaves in pairs
    const stem = Array.from({ length: 12 }, (_, i) => { const a = s * (gap + 12 + i * 11.5); return [a, 0.48 + 0.11 * Math.sin(i * 1.5)]; });
    parts.push([limb(stem.map(([a, t]) => [...P(a, t, 0.006), 0.0024])), 0.002]);
    stem.forEach(([a, t], i) => { for (const q of [-1, 1]) { const b = P(a + s * 3, t + q * 0.13, 0.006), c = P(a + s * 8, t + q * 0.3, 0.006); parts.push([limb([[...P(a, t, 0.006), 0.0022], [...b, 0.0054 - 0.001 * (i % 2)], [...c, 0.0026]]), 0.002]); } });
  }
  return parts;
}
/** The stock and the points of the shirt inside the collar. */
export function stock({ at, up, front, r, h }) {
  const y = V.norm(up), z = V.norm(V.mad(front, y, -V.dot(front, y))), x = V.cross(y, z), parts = [];
  for (let k = 0; k < 5; k++) parts.push([limb(Array.from({ length: 13 }, (_, i) => { const a = -90 + i * 15; return [...V.add(at, V.add(V.mul(y, h * (0.1 + 0.2 * k) + 0.002 * Math.sin(a * 0.05 + k)), V.add(V.mul(x, Math.sin(a * RAD) * r), V.mul(z, Math.cos(a * RAD) * r * 1.12)))), 0.0088]; })), 0.005]);
  return parts;
}

/** An epaulette: `at` on the ridge of the shoulder, `out` along it to the arm, `up`; the strap runs to the collar, two rows of heavy bullion hang round the end. */
export function epaulette({ at, out, up, s = 1, fringe = 0.052, drop = 0.012 }) {
  const x = V.norm(out), y = V.norm(V.mad(up, x, -V.dot(up, x))), z = V.cross(x, y), R = M3.fromAxes(x, y, z), P = (a, b, c) => V.add(at, V.add(V.mul(x, a * s), V.add(V.mul(y, b * s), V.mul(z, c * s)))), parts = [];
  parts.push([E(P(0.006, 0.001, 0), [0.066 * s, 0.018 * s, 0.062 * s], R), 0.006], [limb([[...P(-0.125, drop, 0), 0.016 * s], [...P(-0.05, 0.4 * drop + 0.006, 0), 0.022 * s], [...P(0, 0.008, 0), 0.026 * s]]), 0.012]);
  for (const q of [-1, 1]) parts.push([limb([[...P(-0.12, drop + 0.008, 0.018 * q), 0.0042 * s], [...P(-0.04, 0.4 * drop + 0.0185, 0.024 * q), 0.0042 * s]]), 0.002]);
  parts.push([limb(Array.from({ length: 17 }, (_, i) => { const a = (-118 + i * 14.75) * RAD; return [...P(0.006 + Math.cos(a) * 0.057, 0.007, Math.sin(a) * 0.054), 0.0088 * s]; })), 0.004], [limb(Array.from({ length: 17 }, (_, i) => { const a = (-118 + i * 14.75) * RAD; return [...P(0.006 + Math.cos(a) * 0.042, 0.0155, Math.sin(a) * 0.04), 0.004 * s]; })), 0.002]);
  // fringe: it hangs straight down whatever the slope of the shoulder
  for (let i = 0; i < 21; i++) { const a = (-122 + i * 12.2) * RAD, c = P(0.006 + Math.cos(a) * 0.063, -0.003, Math.sin(a) * 0.06), l = fringe * s * (0.94 + 0.1 * hash(i, 4)), o = V.add(V.mul(x, Math.cos(a) * 0.012 * s), V.mul(z, Math.sin(a) * 0.012 * s)); parts.push([limb([[...c, 0.0086 * s], [...V.add(c, V.add(V.mul(o, 0.6), [0, -l * 0.45, 0])), 0.0092 * s], [...V.add(c, V.add(o, [0, -l, 0])), 0.0082 * s]]), 0.0015]); }
  return parts;
}

/** A star of an order lying on `f` at `p`: eight bundles of rays round a boss. */
export function star(f, p, r, turn = 0) {
  const n = normalAt(f, p, 5e-3), x = V.norm(V.cross([0, 1, 0], n)), y = V.cross(n, x), P = (a, q, h) => V.add(p, V.add(V.mul(n, h), V.add(V.mul(x, Math.sin(a) * q), V.mul(y, Math.cos(a) * q)))), parts = [[E(p, [r * 0.3, r * 0.3, 0.0062], M3.fromAxes(x, y, n)), 0.001], [torus(V.mad(p, n, 0.004), r * 0.3, 0.0018, M3.alongY(n, x)), 0.001]];
  for (let i = 0; i < 24; i++) { const a = i * 15 * RAD + turn * RAD, q = r * [1, 0.86, 0.86][i % 3]; parts.push([limb([[...P(a, r * 0.2, 0.0025), 0.0032], [...P(a, r * 0.6, 0.0028), 0.0036], [...P(a, q, 0.0008), 0.0018]]), 0.0008]); }
  return parts;
}
/** A small cross with a crown or a ribbon over it. */
export function crossOf(f, p, r) {
  const n = normalAt(f, p, 5e-3), x = V.norm(V.cross([0, 1, 0], n)), y = V.cross(n, x), P = (a, b, h = 0.004) => V.add(p, V.add(V.mul(n, h), V.add(V.mul(x, a * r), V.mul(y, b * r)))), parts = [[sphere(P(0, 0, 0.003), r * 0.27), 0.001]];
  for (let i = 0; i < 4; i++) { const a = i * 90 * RAD; for (const q of [-0.3, 0, 0.3]) parts.push([limb([[...P(Math.sin(a) * 0.2, Math.cos(a) * 0.2), r * 0.14], [...P(Math.sin(a + q * 0.8) * 1, Math.cos(a + q * 0.8) * 1), r * 0.18]]), 0.001]); }
  parts.push([torus(P(0, 1.3), r * 0.26, r * 0.1, M3.alongY(n, x)), 0.001]);
  return parts;
}

/** A soft boot: leg from under the knee, creases at the ankle, foot. `knee`, `ankle`, `toe` a direction on the ground, `top` 0..1 where it ends. */
export function boot({ knee, ankle, toe, s = 1, top = 0.12, seed = 1, ground = 0, pitch = 0 }) {
  const f = V.norm([toe[0], 0, toe[2]]), c = [f[2], 0, -f[0]], P = (z, y, x = 0) => [ankle[0] + f[0] * z * s + c[0] * x * s, ground + y * s + Math.max(0, z) * pitch, ankle[2] + f[2] * z * s + c[2] * x * s], R = M3.mul(M3.fromAxes(c, [0, 1, 0], f), M3.rotX(-Math.atan(pitch) / RAD)), d = V.norm(V.sub(ankle, knee)), L = V.dist(ankle, knee), back = V.mul(f, -1);
  const at = (t, o, r) => [...V.mad(V.lerp(knee, ankle, t), back, o * s), r * s];
  let shaft = union(0.02, limb([at(0.02, 0, 0.059), at(0.16, 0.006, 0.058), at(0.34, 0.015, 0.0615), at(0.55, 0.012, 0.0545), at(0.78, 0.004, 0.0445), at(0.95, 0.002, 0.045), at(1.03, 0, 0.044)]));
  // creases that run round the leather, deep at the ankle
  shaft = displace(shaft, (x, y, z) => { const p = V.sub([x, y, z], knee), t = V.dot(p, d) / L, a = Math.atan2(p[0] * c[0] + p[2] * c[2] - V.dot(V.mul(d, t * L), c), p[0] * f[0] + p[2] * f[2] - V.dot(V.mul(d, t * L), f)); const g = smoothstep(0.5, 0.84, t) * (1 - smoothstep(1.02, 1.12, t)) + 0.05; const q = t * 6.5 + 0.28 * Math.sin(a * 2 + seed) + 0.22 * Math.sin(a + seed * 2.3) + 0.75 * noise3(a * 1.1 + seed, t * 6, seed); return 0.0066 * s * g * (Math.sin(q * 6.283) * 0.5 + 0.35 * Math.sin(q * 11.3 + a * 1.5)); }, 0.0075 * s, 0.014);
  const foot = union(0.028, E(P(-0.03, 0.036), [0.034 * s, 0.038 * s, 0.042 * s], R), limb([[...ankle, 0.045 * s], [...P(0.035, 0.07), 0.042 * s], [...P(0.095, 0.046), 0.041 * s], [...P(0.155, 0.031), 0.0345 * s], [...P(0.2, 0.024), 0.022 * s]]), E(P(0.1, 0.022, 0.006), [0.048 * s, 0.026 * s, 0.085 * s], R));
  const parts = [[foot, 0.026], [intersect(union(0.02, limb([[...P(-0.035, 0.0), 0.036 * s], [...P(0.03, 0.0), 0.032 * s], [...P(0.1, 0.0), 0.049 * s], [...P(0.16, 0.0), 0.042 * s], [...P(0.21, 0.0), 0.02 * s]])), region((x, y, z) => Math.max(y - ground - 0.012 * s - pitch * Math.max(0, (x - ankle[0]) * f[0] + (z - ankle[2]) * f[2]), ground - y)), 0.003), 0.004], [box(P(-0.04, 0.012), [0.03 * s, 0.014 * s, 0.03 * s], 0.006, R), 0.006]];
  if (top != null) parts.push([limb(Array.from({ length: 17 }, (_, i) => { const a = i * 22.5 * RAD, o = V.add(V.mul(f, Math.cos(a)), V.mul(c, Math.sin(a))), m = V.lerp(knee, ankle, top - 0.03 * Math.cos(a)); return [...V.mad(V.mad(m, o, 0.0575 * s), back, 0.004), 0.0048 * s]; })), 0.003]);
  return add(shaft, parts);
}

/** The marshal's baton from `a` to `b`: a thick rod wound with laurel, plain rims at the ends. */
export function baton(a, b, r) {
  const d = V.norm(V.sub(b, a)), L = V.dist(a, b), e = V.norm(V.cross(d, [0.2, 1, 0.1])), g = V.cross(d, e), rod = cone(V.mad(a, d, r), V.mad(b, d, -r), r, r);
  const f = displace(rod, (x, y, z) => { const p = V.sub([x, y, z], a), t = V.dot(p, d), u = Math.atan2(V.dot(p, e), V.dot(p, g)) / 6.2832, q = t / 0.105 - u, w = q - Math.floor(q), k = smoothstep(0.03, 0.05, t) * smoothstep(0.03, 0.05, L - t), band = Math.max(0, 1 - Math.abs(w - 0.5) / 0.3), v = t / 0.021 + u * 5, leafy = 0.55 + 0.45 * Math.abs(Math.sin(v * Math.PI)); return k * band ** 0.6 * leafy * 0.0062; }, 0.0066, 0.01);
  return add(intersect(f, region((x, y, z) => { const t = (x - a[0]) * d[0] + (y - a[1]) * d[1] + (z - a[2]) * d[2]; return Math.max(-t, t - L); }), 0.003), [0.004, 0.03, L - 0.03, L - 0.004].map((t) => [torus(V.mad(a, d, t), r * 0.98, 0.0042, M3.alongY(d, e)), 0.002]));
}

/** A thin rod with a finial, for the staff of a standard. */
export const staff = (a, b, r = 0.0125) => limb([[...a, r], [...V.lerp(a, b, 0.5), r], [...b, r * 0.95]]);

/** The eagle of a French regiment lying on its side: `at`, its axes `R` (x along the spread wings, y towards the head). */
export function eagle(at, R, s = 1) {
  const P = (x, y, z) => V.add(at, V.mul(M3.apply(R, [x, y, z]), s)), parts = [];
  const body = union(0.02 * s, E(P(0, 0, 0), [0.036 * s, 0.062 * s, 0.032 * s], R), limb([[...P(0, 0.045, 0.004), 0.026 * s], [...P(0.004, 0.085, 0.008), 0.018 * s], [...P(0.018, 0.108, 0.012), 0.017 * s]]), limb([[...P(0.024, 0.108, 0.014), 0.011 * s], [...P(0.042, 0.102, 0.013), 0.007 * s], [...P(0.047, 0.092, 0.012), 0.003 * s]]), limb([[...P(0, -0.05, 0), 0.026 * s], [...P(0, -0.1, -0.004), 0.03 * s], [...P(0, -0.13, -0.006), 0.022 * s]]));
  for (const q of [-1, 1]) for (let i = 0; i < 8; i++) { const t = i / 7; parts.push([limb([[...P(q * (0.03 + 0.05 * t), 0.045 + 0.02 * Math.sin(t * 3), -0.004), 0.013 * s], [...P(q * (0.05 + 0.085 * t), 0.0 - 0.02 * (1 - t), -0.008 + 0.006 * (i % 2)), 0.0125 * s], [...P(q * (0.055 + 0.11 * t), -0.075 + 0.05 * t * t, -0.012), 0.006 * s]]), 0.004]); }
  for (let i = 0; i < 5; i++) parts.push([limb([[...P((i - 2) * 0.008, -0.08, 0.008), 0.009 * s], [...P((i - 2) * 0.015, -0.15, 0.0), 0.007 * s]]), 0.003]);
  return add(body, parts);
}
/** Cloth thrown on the ground: a bundle of rolls along `lines` ([x, y, z, r] each) on a soft bed. */
export function heap(lines, k = 0.018) { return union(k, ...lines.map((l) => limb(l))); }
export { carve };

/* ------------------------------------------------------------------------------------------------ cloth from photographs */

/** The view of a photograph `P` (lib/photo.js of the garden) cut to a rectangle of its pixels. */
export const cut = (P, x0, y0, x1, y1) => { const { o, d } = P.ray((x0 + x1) / 2, (y0 + y1) / 2), t = V.dist(o, [0, 0.9, 0]); return { yaw: Math.atan2(-d[0], -d[2]) / RAD, pitch: Math.asin(-d[1]) / RAD, roll: 0, dist: t, target: V.mad(o, d, t), span: (y1 - y0) * t / P.focal, aspect: (x1 - x0) / (y1 - y0) }; };
/** The point of the clay under a pixel; a mark just off its edge is moved in towards the axis. */
export const under = (P, f, x, y, lift = 0) => { const c = P.project([0.02, 1.2, 0]); for (let i = 0; i < 40; i++) { const p = P.onto(f, x + (c[0] - x) * i / 80, y + (c[1] - y) * i / 80, lift, 18); if (p) return p; } throw new Error(`no clay under the mark ${x}, ${y}`); };
const crest = (q) => 1 - Math.abs(2 * (q - Math.floor(q)) - 1) ** 1.5;
/** Folds side by side for `sheet`: `n` of them, `amp` high, uneven, dying out where the cloth is gathered (v = 0). */
export const pleat = (n, amp, seed, slant = 0) => (u, v) => { const q = u * n + 0.22 * Math.sin(v * 3 + seed) + 0.18 * Math.sin(u * 7 + seed * 2) + slant * v, k = Math.floor(q); return amp * (0.65 + 0.7 * hash(k, seed)) * (0.08 + 0.92 * smoothstep(0, 0.4, v)) * (crest(q) - 0.45); };
/** Single folds along the cloth for `sheet`: [where across it, its drift, reach, height, where it is born, where it dies]; `root` how high they are at v = 0. */
export const ribs = (list, root = 0.45) => (u, v) => { let h = 0; for (const [a, b, w, t, v0 = -1, v1 = 2] of list) { const c = a + b * v + 0.02 * Math.sin(v * 6 + a * 40), d = (u - c) / w, k = Math.min(smoothstep(v0, v0 + 0.25, v), smoothstep(v1, v1 - 0.25, v)); h += t * k * Math.exp(-(Math.abs(d * (d > 0 ? 1.25 : 0.85)) ** 1.35)); } return h * (root + (1 - root) * smoothstep(0, 0.3, v)); };
/** A net of knots thickened along its rows, for `sheet`. */
export const net = (rows, n = 10) => Array.from({ length: n + 1 }, (_, j) => { const q = j / n * (rows.length - 1), a = Math.min(rows.length - 2, Math.floor(q)), t = q - a, R = (k) => rows[Math.max(0, Math.min(rows.length - 1, k))]; return rows[0].map((_p, i) => [0, 1, 2].map((c) => { const [A, B, C, D] = [R(a - 1)[i][c], R(a)[i][c], R(a + 1)[i][c], R(a + 2)[i][c]]; return 0.5 * (2 * B + (C - A) * t + (2 * A - 5 * B + 4 * C - D) * t * t + (3 * B - A - 3 * C + D) * t * t * t); })); });
