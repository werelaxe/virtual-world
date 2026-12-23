/** What the gods of the garden carry and lean on: stumps, vines, grapes, leaves, apples, pumpkins. */
import { V, M3, sphere, ellipsoid, cone, union, add, carve, displace, noise3, hash } from '../../horse-tamers/lib/sdf.js';
import { limb } from './anatomy.js';

/** A tree trunk along [x, y, z, r] points: long strings of bark, knots where branches were cut (`stubs`: [from, to, radius]). */
export function stump(points, { stubs = [], bark = 0.0035, seed = 1, twist = 3 } = {}) {
  const body = limb(points), at = (y) => { let i = 0; while (i < points.length - 2 && y > points[i + 1][1]) i++; const t = Math.min(1, Math.max(0, (y - points[i][1]) / (points[i + 1][1] - points[i][1] || 1))); return V.lerp(points[i], points[i + 1], t); };
  const rough = displace(body, (x, y, z) => {
    const c = at(y), a = Math.atan2(x - c[0], z - c[2]) + twist * y, n = noise3(Math.cos(a) * 3.4 + seed, y * 5, Math.sin(a) * 3.4), m = noise3(Math.cos(a) * 9 + seed * 3, y * 9, Math.sin(a) * 9);
    return bark * (1 - 2.2 * Math.abs(n)) + bark * 0.5 * (1 - 2 * Math.abs(m));
  }, bark * 2, 0.02);
  return add(rough, stubs.flatMap(([a, b, r]) => {
    const d = V.norm(V.sub(b, a));
    return [[carve(cone(a, b, r * 1.25, r), [[ellipsoid(V.mad(b, d, r * 0.95), [r * 0.62, r * 0.62, r * 0.62]), 0.004]]), r * 0.8]];
  }));
}

/** A bunch of grapes hanging from `p` along `dir`: berries packed on a cone. */
export function grapes(p, dir, L, W, r, seed = 1, face = [0, 0, 1]) {
  const y = V.norm(dir), R = M3.alongY(y, face), list = [], n = Math.round(2.6 * L * W / (r * r));
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n, k = 1 - (1 - t) ** 1.6 * 1, w = W * (0.35 + 1.1 * Math.sin(Math.PI * Math.min(1, 0.22 + 0.78 * (1 - k)))) * 0.62, a = i * 2.39996 + seed;
    list.push(sphere(V.add(p, M3.apply(R, [Math.cos(a) * w, L * k + r * 0.4 * (hash(i, seed) - 0.5), Math.sin(a) * w])), r * (0.88 + 0.24 * hash(i, seed + 1))));
  }
  return union(0.0012, ...list, cone(p, V.mad(p, y, L * 0.75), W * 0.42, W * 0.15));
}

/** A vine leaf: five pointed lobes with ribs, its face to `up`, its tip along `dir`. */
export function vineLeaf(c, dir, up, S, seed = 1) {
  const y = V.norm(dir), R = M3.alongY(y, up), W = (a, b, h) => V.add(c, M3.apply(R, [a * S, b * S, h * S])), lobes = [], ribs = [];
  [[0, 1], [48, 0.86], [-48, 0.86], [104, 0.62], [-104, 0.62]].forEach(([deg, l], i) => {
    const a = (deg + 8 * (hash(seed, i) - 0.5)) * Math.PI / 180, d = [Math.sin(a), Math.cos(a)], bow = 0.09 * Math.sin(i * 2 + seed);
    lobes.push(limb([[...W(0, 0, 0.03), 0.17 * S], [...W(d[0] * l * 0.45, d[1] * l * 0.45, 0.05 + bow), 0.2 * S], [...W(d[0] * l * 0.8, d[1] * l * 0.8, 0.0 + bow), 0.11 * S], [...W(d[0] * l, d[1] * l, -0.08), 0.025 * S]]));
    ribs.push([limb([[...W(0, 0, 0.21), 0.022 * S], [...W(d[0] * l * 0.45, d[1] * l * 0.45, 0.265 + bow), 0.02 * S], [...W(d[0] * l * 0.82, d[1] * l * 0.82, 0.13 + bow), 0.012 * S]]), 0.03 * S]);
  });
  return carve(union(0.03 * S, ...lobes), ribs);
}

/** An apple: a ball drawn in where the stalk stands. `axis` points to the stalk. */
export function apple(c, axis, r, seed = 1) {
  const d = V.norm(axis), R = M3.alongY(d, [0.3, 0.1, 1]), ball = displace(ellipsoid(c, [r, r * 0.9, r], R), (x, y, z) => 0.0008 * noise3(x * 40 + seed, y * 40, z * 40), 0.001, 0.006);
  return add(carve(ball, [[cone(V.mad(c, d, r * 1.25), V.mad(c, d, r * 0.62), r * 0.34, r * 0.05), r * 0.3], [sphere(V.mad(c, d, -r * 0.98), r * 0.1), r * 0.1]]), [[cone(V.mad(c, d, r * 0.55), V.add(V.mad(c, d, r * 1.02), [r * 0.12, 0, 0]), r * 0.09, r * 0.07), r * 0.04]]);
}

/** A pumpkin: ribs round a flattened ball, the stalk on top. */
export function pumpkin(c, axis, r, ribs = 11, seed = 1) {
  const d = V.norm(axis), R = M3.alongY(d, [0.2, 0.1, 1]), [a0, a1, a2, a3, a4, a5, a6, a7, a8] = R, body = ellipsoid(c, [r, r * 0.74, r], R);
  void a1; void a4; void a7;
  const f = displace(body, (x, y, z) => { const qx = x - c[0], qy = y - c[1], qz = z - c[2], u = a0 * qx + a3 * qy + a6 * qz, w = a2 * qx + a5 * qy + a8 * qz, t = Math.min(1, Math.hypot(u, w) / (r * 0.35)); return r * 0.1 * t * (Math.abs(Math.sin(Math.atan2(w, u) * ribs / 2 + seed)) ** 0.7 - 0.7); }, r * 0.08, r * 0.3);
  return add(carve(f, [[sphere(V.mad(c, d, r * 0.86), r * 0.17), r * 0.16]]), [[cone(V.mad(c, d, r * 0.5), V.add(V.mad(c, d, r * 0.98), [r * 0.12, 0, 0]), r * 0.12, r * 0.09), r * 0.06]]);
}
