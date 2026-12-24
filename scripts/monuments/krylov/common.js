/** What the four walls of the pedestal of the monument to Krylov share: the wall with its rough ground, bark, the cello. */
import { V, M3, T, leaf, box, ellipsoid, sphere, union, add, carve, displace, noise3, hash, tube, smoothstep, HEADS } from '../lib/fauna.js';

/** Half the width of the wall, and of the bronze plate under the beasts (its edge stands this far out of the wall). */
export const HALF = 1.1, OUT = 0.36;

/** Bark: ridges that run up and down. */
export const bark = (f) => displace(f, (x, y, z) => 0.006 * (0.6 - 2 * Math.abs(noise3(x / 0.02, y / 0.075, z / 0.02))), 0.01, 0.03);

/**
 * The wall and the earth at its foot, strewn with fallen leaves. `mound`: `[u, height]` of the earth along the wall.
 */
export function ground({ seed = 1, wall = true, mound = 0.05, litter = 44 } = {}) {
  const w = displace(box([0, 0.9, -0.02], [HALF + 0.02, 0.9, 0.02], 0.004), (x, y, z) => 0.014 * noise3(x / 0.16 + seed * 7, y / 0.12, 0.3) + 0.006 * noise3(x / 0.04, y / 0.05 + seed, 0.7), 0.02, 0.05);
  const plate = box([0, 0.022, OUT / 2 - 0.02], [HALF + OUT - 0.004, 0.022, OUT / 2 + 0.018], 0.004);
  const earth = displace(union(0.05, ellipsoid([-0.75, 0.0, 0.06], [0.62, 0.1 + mound, 0.21]), ellipsoid([0, 0.0, 0.06], [0.7, 0.09 + mound, 0.2]), ellipsoid([0.75, 0.0, 0.06], [0.62, 0.1 + mound, 0.21])), (x, y, z) => 0.012 * noise3(x / 0.05, y / 0.04, z / 0.05 + seed), 0.014, 0.03);
  const P = [[plate, 0.004]];
  if (wall) P.push([w, 0.03]);
  for (let i = 0; i < litter; i++) {
    const h = (k) => hash(i, k, seed * 31), x = (h(1) - 0.5) * 2 * (HALF + 0.2), z = 0.1 + 0.17 * h(2), y = 0.055 + (0.1 + mound) * 0.72 * Math.sqrt(Math.max(0, 1 - ((z - 0.06) / 0.215) ** 2)), a = 6.28 * h(3);
    P.push([leaf([x, y, z], [Math.cos(a), 0.35 * (h(4) - 0.3), Math.sin(a) * 0.8 + 0.2], [0.2 * (h(5) - 0.5), 1, 0.75], 0.075 + 0.05 * h(6), 0.02 + 0.01 * h(7), { bend: 0.1 + 0.2 * h(8), seed: i + seed * 90 }), 0.002]);
  }
  return add(earth, P);
}

/** A cello or a fiddle standing on its spike at `foot`, the scroll at `head`; `half` the width of its lower bouts, `out` the way its belly looks. */
export function cello(foot, head, half, out) {
  const t = V.norm(V.sub(head, foot)), len = V.dist(foot, head), n = V.norm(V.mad(out, t, -V.dot(out, t))), b = V.cross(t, n), at = (u, s, h) => V.add(foot, V.add(V.mul(t, u * len), V.add(V.mul(b, s * half), V.mul(n, h * half))));
  const body = len * 0.56;
  // half its width from the foot to the neck: the broad lower bouts, the corners, the waist cut in between them, the upper bouts, round shoulders
  const W = [[0, 0.42], [0.03, 0.68], [0.08, 0.88], [0.15, 0.98], [0.22, 1], [0.3, 0.95], [0.37, 0.86], [0.4, 0.87], [0.43, 0.7], [0.5, 0.6], [0.57, 0.6], [0.63, 0.66], [0.66, 0.77], [0.7, 0.75], [0.77, 0.78], [0.84, 0.75], [0.91, 0.62], [0.96, 0.42], [1, 0.16]];
  const outline = (y) => { const u = Math.min(1, Math.max(0, y / body)); let i = 1; while (i < W.length - 1 && W[i][0] < u) i++; const [a, p] = W[i - 1], [b, q] = W[i]; return half * (p + (q - p) * (u - a) / (b - a)); };
  const th = half * 0.24, f = (x, y, z) => {
    const px = x - foot[0], py = y - foot[1], pz = z - foot[2], s = px * b[0] + py * b[1] + pz * b[2], v = px * t[0] + py * t[1] + pz * t[2] - len * 0.05, h = px * n[0] + py * n[1] + pz * n[2];
    const w = outline(v), over = Math.max(-v, v - body), e = Math.max(Math.abs(s) - w, over), rim = w - Math.abs(s), arch = th + half * 0.17 * Math.max(0, 1 - (s / (w + 1e-6)) ** 2) + half * 0.045 * smoothstep(half * 0.1, half * 0.03, rim), g = Math.abs(h) - arch;
    return (e > 0 && g > 0 ? Math.hypot(e, g) : Math.max(e, g)) * 0.55;
  };
  const c = at(0.33, 0, 0), e = [0, 1, 2].map((i) => Math.abs(b[i]) * half * 1.15 + Math.abs(t[i]) * body * 0.55 + Math.abs(n[i]) * half * 0.6);
  f.b = [c[0] - e[0], c[1] - e[1], c[2] - e[2], c[0] + e[0], c[1] + e[1], c[2] + e[2]]; f.slack = 0.01;
  const line = (list) => T(list.map(([u, s, h, r]) => [...at(u, s, h), r * half]), 4), P = [];
  P.push([line([[0.42, 0, 0.62, 0.13], [0.7, 0, 0.62, 0.11], [0.92, 0, 0.5, 0.1]]), 0.002], [line([[0.6, 0, 0.35, 0.15], [0.92, 0, 0.35, 0.13]]), 0.004]);
  // the peg box and the scroll, the pegs
  P.push([line([[0.9, 0, 0.42, 0.14], [0.97, 0, 0.36, 0.13], [1.0, 0, 0.5, 0.11], [0.985, 0, 0.66, 0.08], [0.965, 0, 0.58, 0.06]]), 0.004], [line([[0.935, -0.42, 0.4, 0.06], [0.935, 0.42, 0.4, 0.06]]), 0.001], [line([[0.955, -0.4, 0.4, 0.055], [0.955, 0.4, 0.4, 0.055]]), 0.001]);
  // the bridge, the tail piece, four strings as one flat band, the spike
  P.push([line([[0.26, -0.24, 0.52, 0.05], [0.265, 0, 0.62, 0.05], [0.26, 0.24, 0.52, 0.05]]), 0.001], [tube([[...at(0.08, 0, 0.5), 0.09 * half], [...at(0.2, 0, 0.6), 0.16 * half]], { flat: 0.4, up: n }), 0.001], [line([[0, 0, 0, 0.07], [0.08, 0, 0, 0.06]]), 0.002]);
  for (const s of [-0.09, -0.03, 0.03, 0.09]) P.push([line([[0.2, s, 0.66, 0.018], [0.265, s * 1.15, 0.7, 0.018], [0.9, s * 0.8, 0.66, 0.016]]), 0]);
  const holes = [-1, 1].map((s) => [line([[0.2, s * 0.42, 0.42, 0.05], [0.25, s * 0.36, 0.44, 0.045], [0.31, s * 0.3, 0.45, 0.05]]), 0.001]);
  HEADS.push({ kind: 'cello', p: at(0.42, 0, 0.3), s: len });
  return add(carve(f, holes), P);
}

/**
 * A small figure of a flat relief, drawn in the pixels of the lens `L`, `w0` metres out of the wall: `head [x, y, r, yaw, pitch]`, `torso`, `arms`,
 * `legs`, `skirt` rolls of `[x, y, r]`, `folds` ridges of cloth `[x, y]`.
 */
export function person(L, w0, { head, neck, torso, arms = [], legs = [], skirt = [], folds = [], beard = false, hair = 'short', out = 1 }) {
  const P = [], R = (list, w, flat = 0.55) => L.R(list.map(([x, y, r, dw = 0]) => [x, y, r, w + dw]), 4, { flat, up: [0, 0, 1] }), K = L.k(w0);
  // the clothes hang from the neck in ridges
  const top = V.add(L.q(neck[0], neck[1], w0), [0, 0.22, 0]);
  P.push([displace(union(0.022, R(torso, w0), ...skirt.map((s) => R(s, w0 - 0.004, 0.5)), ...arms.map((a) => R(a.slice(0, 2), w0 + 0.008 * out, 0.8))), (x, y, z) => {
    const dx = x - top[0], dy = top[1] - y, a = Math.atan2(dx, dy) * 13 + 0.8 * noise3(x / 0.09, y / 0.09, 0.4);
    return 0.0085 * (0.55 - 1.9 * Math.abs(noise3(a, Math.hypot(dx, dy) / 0.22 + head[0], 0.5)));
  }, 0.01, 0.024), 0.004]);
  for (const f of folds) { P.push([L.R(f.map(([x, y], i) => [x, y, i === f.length - 1 ? 6 : 4.4, w0 + 0.026 * out]), 5), 0.005]); }
  for (const l of legs) P.push([R(l, w0 + 0.006, 0.7), 0.005]);
  for (const a of arms) P.push([R(a, w0 + 0.02 * out, 0.8), 0.004]);
  const [hx, hy, hr, yaw = 0, pitch = 0] = head, r = hr * K, c = L.q(hx, hy, w0 + 0.014), M = M3.mul(M3.rotY(yaw), M3.rotX(-pitch)), at = (x, y, z) => V.add(c, M3.apply(M, [x * r, y * r, z * r]));
  if (neck) P.push([T([[...L.q(neck[0], neck[1] + 10, w0 + 0.006), r * 0.62], [...at(0, -0.5, -0.1), r * 0.5]]), 0.004]);
  let h = union(r * 0.25, ellipsoid(at(0, 0.15, -0.05), [r * 0.78, r * 0.9, r * 0.92], M), ellipsoid(at(0, -0.35, 0.18), [r * 0.56, r * 0.6, r * 0.62], M));
  h = add(h, [[T([[...at(0, 0.3, 0.82), r * 0.1], [...at(0, 0.02, 1.02), r * 0.13], [...at(0, -0.08, 1.0), r * 0.15]]), r * 0.12], [T([[...at(-0.45, 0.32, 0.66), r * 0.1], [...at(0, 0.3, 0.84), r * 0.1], [...at(0.45, 0.32, 0.66), r * 0.1]]), r * 0.12], [ellipsoid(at(0, -0.4, 0.74), [r * 0.24, r * 0.1, r * 0.16], M), r * 0.06]]);
  h = carve(h, [...[-1, 1].map((s) => [ellipsoid(at(s * 0.32, 0.12, 0.86), [r * 0.17, r * 0.1, r * 0.14], M), r * 0.06]), [T([[...at(-0.24, -0.4, 0.84), r * 0.05], [...at(0, -0.39, 0.93), r * 0.05], [...at(0.24, -0.4, 0.84), r * 0.05]]), r * 0.03]]);
  h = add(h, [-1, 1].map((s) => [ellipsoid(at(s * 0.32, 0.12, 0.72), [r * 0.12, r * 0.09, r * 0.1], M), 0]));
  const locks = [[ellipsoid(at(0, 0.36, -0.2), [r * 0.88, r * 0.82, r * 0.86], M), r * 0.1]];
  for (let i = 0; i < 26; i++) { const a = (i * 137.5 * Math.PI) / 180, v = Math.sqrt(i / 26), x = Math.sin(a) * v, z = Math.cos(a) * v; if (z > 0.55) continue; const y = Math.sqrt(Math.max(0, 1 - x * x * 0.8 - z * z * 0.8)); locks.push([T([[...at(x * 0.8, 0.2 + y * 0.72, z * 0.85 - 0.05), r * 0.21], [...at(x * 0.98, 0.0 + y * 0.6, z * 0.95 - 0.1), r * 0.22], [...at(x * 1.0, -0.2 + y * 0.45 - (hair === 'long' ? 0.45 : 0), z * 0.9 - 0.14), r * 0.1]]), r * 0.05]); }
  if (hair === 'knot') locks.push([sphere(at(0, 0.45, -1.02), r * 0.36), r * 0.08], [T([[...at(-0.75, 0.3, 0.3), r * 0.08], [...at(0, 0.85, 0.45), r * 0.09], [...at(0.75, 0.3, 0.3), r * 0.08]]), r * 0.04]);
  if (beard) for (let i = 0; i < 14; i++) { const s = (i / 13 - 0.5) * 2; locks.push([T([[...at(s * 0.52, -0.45 + 0.25 * Math.abs(s), 0.7 - 0.36 * Math.abs(s)), r * 0.16], [...at(s * 0.42, -0.85, 0.74 - 0.25 * Math.abs(s)), r * 0.18], [...at(s * 0.2, -1.25 - 0.15 * hash(i, 3), 0.62), r * 0.08]]), r * 0.05]); }
  P.push([add(h, locks), 0.003]);
  return P;
}

/** A frog: `c` the middle of the belly on the ground, `s` metres long, looking `yaw` degrees round the vertical. */
export function frog(c, s, yaw) {
  const M = M3.rotY(yaw), q = (x, y, z) => V.add(c, M3.apply(M, [x * s, y * s, z * s])), both = (fn) => [-1, 1].flatMap(fn);
  return add(union(0.12 * s, T([[...q(0, 0.2, -0.42), 0.17 * s], [...q(0, 0.32, -0.05), 0.25 * s], [...q(0, 0.4, 0.3), 0.2 * s], [...q(0, 0.4, 0.5), 0.1 * s]])), [...both((k) => [[sphere(q(k * 0.15, 0.58, 0.25), 0.075 * s), 0.03 * s], [T([[...q(k * 0.2, 0.2, -0.35), 0.14 * s], [...q(k * 0.42, 0.24, 0.02), 0.12 * s], [...q(k * 0.38, 0.06, -0.3), 0.07 * s], [...q(k * 0.52, 0.02, 0.02), 0.05 * s]]), 0.05 * s], [T([[...q(k * 0.2, 0.25, 0.2), 0.08 * s], [...q(k * 0.33, 0.12, 0.28), 0.055 * s], [...q(k * 0.36, 0.0, 0.42), 0.05 * s]]), 0.03 * s]])]);
}

/** Rushes and blades: `[x0, y0, x1, y1, w]` foot and tip in pixels; `heads`: with the brown clubs of the reed-mace. */
export function rushes(L, list, heads, seed = 1) {
  return list.flatMap(([x0, y0, x1, y1, w], i) => {
    const a = L.q(x0, y0, w), b = L.q(x1, y1, w), h = (n) => hash(i, n, seed), m = V.add(V.lerp(a, b, 0.55), [0.02 * (h(1) - 0.5), 0, 0.03 + 0.02 * h(2)]);
    if (heads) return [[T([[...a, 0.006], [...m, 0.005], [...b, 0.004]]), 0.002], [T([[...V.lerp(m, b, 0.35), 0.009], [...V.lerp(m, b, 0.6), 0.0125], [...V.lerp(m, b, 0.85), 0.009]]), 0.002]];
    const wd = 0.017 + 0.012 * h(3), up = [0.5 * (h(4) - 0.5), 0.2, 1];
    return [[T([[...a, wd * 0.7], [...V.lerp(a, m, 0.6), wd], [...m, wd * 0.9], [...V.add(b, [0, 0, 0.03]), wd * 0.25]], 5, { flat: 0.24, up }), 0.003], [T([[...V.add(a, [0, 0, 0.004]), 0.004], [...V.add(m, [0, 0, 0.007]), 0.0045], [...V.add(b, [0, 0, 0.033]), 0.002]]), 0.002]];
  });
}

/** Leaves that lie low on the wall behind everything: `[x0, y0, x1, y1, n, len]` fields in pixels. */
export function thicket(L, fields, { kind = 'plain', broad = 0.32, seed = 1, w = 0.035 } = {}) {
  return fields.flatMap(([x0, y0, x1, y1, n, len], j) => Array.from({ length: n }, (_, i) => {
    const h = (c) => hash(i + j * 97, c, seed + 60), p = L.q(x0 + (x1 - x0) * h(1), y0 + (y1 - y0) * h(2), w * (0.5 + h(3))), a = 6.28 * h(4);
    return [leaf(p, [Math.sin(a), Math.cos(a) - 0.4, 0.35 * h(5)], [0.4 * (h(6) - 0.5), 0.3, 1], len * (0.8 + 0.5 * h(7)), len * broad, { kind, bend: 0.25, seed: i + seed * 40, thick: 0.006 }), 0.004];
  }));
}

/** A bough of fir along `path` (points of the wall): short thick needles on both sides of it, like a brush. */
export function fir(path, { n = 70, len = 0.06, broad = 0.011, seed = 1 } = {}) {
  let long = 0; for (let i = 1; i < path.length; i++) long += V.dist(path[i], path[i - 1]);
  const S = path.length > 1 ? [...Array(61)].map((_, i) => { const t = (i / 60) * (path.length - 1), a = Math.min(path.length - 2, Math.floor(t)); return V.lerp(path[a], path[a + 1], t - a); }) : path, m = Math.round(long * n), P = [[T(path.map((p) => [...p, 0.03])), 0.02]];
  for (let r = -2; r <= 2; r++) for (let i = 0; i < m; i++) {
    const j = Math.min(59, Math.round(((i + 0.5 + r * 0.2) / m) * 59)), t = V.norm(V.sub(S[Math.min(60, j + 1)], S[Math.max(0, j - 1)])), s = [-t[1], t[0], 0], h = (c) => hash(i * 5 + r, c, seed), a = r * 0.55 + 0.25 * (h(1) - 0.5), p = V.add(S[Math.max(0, j)], V.add(V.mul(s, r * 0.012), [0, 0, 0.026 - Math.abs(r) * 0.006]));
    P.push([leaf(p, V.add(V.add(V.mul(t, Math.cos(a)), V.mul(s, Math.sin(a) * 1.1)), [0, 0, 0.45 - 0.12 * Math.abs(r)]), [s[0] * r * 0.4, s[1] * r * 0.4 + 0.1, 1], len * (0.85 + 0.35 * h(2)), broad, { bend: 0.12, seed: i, thick: 0.0065 }), 0.001]);
  }
  return P;
}
