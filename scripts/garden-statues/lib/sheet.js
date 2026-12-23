/**
 * A sheet of paper or parchment in marble: an even, thin leaf that spans between what carries it and leans on the body
 * where that stands in its way. It is drawn from one viewpoint (`yaw`): its edge as a line in that view, and how far
 * towards the viewer it lies at a few points; a thin plate is bent through them.
 */
import { V, castRay, smax, spline, carve } from '../../horse-tamers/lib/sdf.js';
import { limb } from './anatomy.js';

/** u: to the right as seen from `yaw`, w: towards the viewer. */
export const viewFrame = (yaw) => { const a = yaw * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return { to: (x, z) => [x * c - z * s, x * s + z * c], at: (u, y, w) => [u * c + w * s, y, w * c - u * s], out: [s, 0, c] }; };

/** The stiff thin plate through scattered points [u, y, w] (a thin plate spline). */
function plate(P, stiff = 1e-5) {
  const n = P.length, m = n + 3, A = Array.from({ length: m }, () => new Float64Array(m + 1)), g = (d2) => (d2 < 1e-12 ? 0 : 0.5 * d2 * Math.log(d2));
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) A[i][j] = g((P[i][0] - P[j][0]) ** 2 + (P[i][1] - P[j][1]) ** 2) + (i === j ? stiff : 0);
    [1, P[i][0], P[i][1]].forEach((v, q) => { A[i][n + q] = v; A[n + q][i] = v; });
    A[i][m] = P[i][2];
  }
  for (let c = 0; c < m; c++) {
    let r = c;
    for (let i = c + 1; i < m; i++) if (Math.abs(A[i][c]) > Math.abs(A[r][c])) r = i;
    [A[c], A[r]] = [A[r], A[c]];
    for (let i = 0; i < m; i++) if (i !== c) { const k = A[i][c] / A[c][c]; if (k) for (let j = c; j <= m; j++) A[i][j] -= k * A[c][j]; }
  }
  const w = A.map((row, i) => row[m] / row[i]);
  return (u, y) => { let s = w[n] + w[n + 1] * u + w[n + 2] * y; for (let i = 0; i < n; i++) s += w[i] * g((u - P[i][0]) ** 2 + (y - P[i][1]) ** 2); return s; };
}

/** Values on a square grid, read smoothly (Catmull-Rom). */
function smoothGrid(u0, y0, h, nu, ny, value) {
  const G = new Float64Array(nu * ny);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nu; i++) G[j * nu + i] = value(i, j);
  const c = [0, 0, 0, 0], d = [0, 0, 0, 0];
  const weights = (t, o) => { const t2 = t * t, t3 = t2 * t; o[0] = -0.5 * t3 + t2 - 0.5 * t; o[1] = 1.5 * t3 - 2.5 * t2 + 1; o[2] = -1.5 * t3 + 2 * t2 + 0.5 * t; o[3] = 0.5 * t3 - 0.5 * t2; };
  return (u, y) => {
    let a = (u - u0) / h, b = (y - y0) / h;
    a = a < 1 ? 1 : a > nu - 3 ? nu - 3 : a; b = b < 1 ? 1 : b > ny - 3 ? ny - 3 : b;
    const i = Math.min(nu - 4, a | 0), j = Math.min(ny - 4, b | 0);
    weights(a - i, c); weights(b - j, d);
    let s = 0;
    for (let q = 0; q < 4; q++) { const o = (j - 1 + q) * nu + i - 1; s += d[q] * (c[0] * G[o] + c[1] * G[o + 1] + c[2] * G[o + 2] + c[3] * G[o + 3]); }
    return s;
  };
}

/** The distance to a closed line of [u, y] points in its plane, negative inside, tabulated; true to 4 cm outside it. */
export function outline(line, g = 0.004) {
  const m = line.length, us = line.map((p) => p[0]), ys = line.map((p) => p[1]), pad = 0.045, u0 = Math.min(...us) - pad, y0 = Math.min(...ys) - pad;
  const nu = Math.ceil((Math.max(...us) + pad - u0) / g) + 1, ny = Math.ceil((Math.max(...ys) + pad - y0) / g) + 1;
  return smoothGrid(u0, y0, g, nu, ny, (i, j) => {
    const x = u0 + i * g, y = y0 + j * g;
    let best = Infinity, inside = false;
    for (let k = 0; k < m; k++) {
      const [ax, ay] = line[k], [bx, by] = line[(k + 1) % m], dx = bx - ax, dy = by - ay, t = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1))), q = (x - ax - dx * t) ** 2 + (y - ay - dy * t) ** 2;
      if (q < best) best = q;
      if ((ay > y) !== (by > y) && x < ax + dx * (y - ay) / dy) inside = !inside;
    }
    return inside ? -Math.sqrt(best) : Math.sqrt(best);
  });
}

/**
 * @param {{yaw: number, edge: number[][], through: number[][], over?: Function, gap?: number, soft?: number, thick?: number, waves?: Function}} o
 *   `edge` the outline [u, y], closed, smoothed through its points; `through` [u, y, w] what it is bent through; `over` a field it lies on,
 *   `gap` above that, `soft` how gently it leaves it; `waves(u, y)` is added to w
 * @returns the field, with `depth(u, y)`: where its middle lies
 */
export function sheet({ yaw, edge, through, over = null, gap = 0.006, soft = 0.03, thick = 0.009, waves = null }) {
  const F = viewFrame(yaw), h = 0.008, line = spline([...edge, edge[0]], edge.length * 5).slice(0, -1);
  const us = line.map((p) => p[0]), ys = line.map((p) => p[1]), pad = 0.045, u0 = Math.min(...us) - pad, y0 = Math.min(...ys) - pad;
  const nu = Math.ceil((Math.max(...us) + pad - u0) / h) + 1, ny = Math.ceil((Math.max(...ys) + pad - y0) / h) + 1, bend = plate(through);
  // the body as the sheet feels it: seen from the front, its small forms smoothed away
  let B = new Float64Array(nu * ny).fill(-9);
  if (over) {
    for (let j = 0; j < ny; j++) for (let i = 0; i < nu; i++) { const o = F.at(u0 + i * h, y0 + j * h, 0.6), t = castRay(over, o, V.mul(F.out, -1), 0.95); if (t >= 0) B[j * nu + i] = 0.6 - t; }
    const top = B.slice();
    for (let k = 0; k < 3; k++) { const C = B.slice(); for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nu - 1; i++) { let s = 0, q = 0; for (const [a, b, m] of [[0, 0, 2], [1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1]]) { const v = B[(j + b) * nu + i + a]; if (v > -8) { s += v * m; q += m; } } if (B[j * nu + i] > -8) C[j * nu + i] = Math.max(s / q, top[j * nu + i] - 0.002); } B = C; }
  }
  const depth = smoothGrid(u0, y0, h, nu, ny, (i, j) => { const u = u0 + i * h, y = y0 + j * h, s = bend(u, y) + (waves ? waves(u, y) : 0), b = B[j * nu + i]; return b > -8 ? smax(s, b + gap + thick / 2, soft) : s; });
  const slope = smoothGrid(u0, y0, h, nu, ny, (i, j) => { const u = u0 + i * h, y = y0 + j * h, e = 0.004; return 1 / Math.hypot(1, (depth(u + e, y) - depth(u - e, y)) / (2 * e), (depth(u, y + e) - depth(u, y - e)) / (2 * e)); });
  const rim = outline(line);
  let lo = Infinity, hi = -Infinity;
  for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nu - 1; i++) { const u = u0 + i * h, y = y0 + j * h; if (rim(u, y) < 0.01) { const d = depth(u, y); lo = Math.min(lo, d); hi = Math.max(hi, d); } }
  const half = thick / 2, f = (x, y, z) => {
    const [u, w] = F.to(x, z), e = rim(u, y);
    if (e > 0.04) return e * 0.8;
    const a = (Math.abs(w - depth(u, y)) - half) * slope(u, y), r = half * 0.9;
    // the edge is rounded off like worn marble
    return a > -r && e > -r ? Math.hypot(a + r, e + r) - r : a > e ? a : e;
  };
  const q = [];
  for (const u of [u0 + pad, u0 + (nu - 1) * h - pad]) for (const w of [lo - half, hi + half]) q.push(F.at(u, 0, w));
  f.b = [Math.min(...q.map((p) => p[0])), Math.min(...ys), Math.min(...q.map((p) => p[2])), Math.max(...q.map((p) => p[0])), Math.max(...ys), Math.max(...q.map((p) => p[2]))];
  f.slack = 0; f.depth = depth;
  return f;
}

/**
 * The rolled end of a sheet along [x, y, z, r] points: a tube with its two ends cut square, the winding of the sheet drawn into them.
 * `ends`: which of them to cut open (first, last), `true` square or [x, y, z] the way a slanting cut looks; `turns` of the spiral.
 */
export function rolled(points, { ends = [true, true], turns = 2.2, groove = 0.0024, deep = 0.012, sense = 1 } = {}) {
  let f = limb(points);
  const n = points.length, cuts = [];
  [[0, 1], [n - 1, n - 2]].forEach(([a, b], k) => {
    if (!ends[k]) return;
    const p = points[a], along = V.norm(V.sub(points[a], points[b])), t = Array.isArray(ends[k]) ? V.norm(ends[k]) : along, r = p[3], cap = V.mad(p, t, -0.001), x = V.norm(V.cross(t, [0, 1, 0.01])), y = V.cross(t, x);
    cuts.push([null, 0, cap, t]);
    // a slanting cut shows the winding drawn out in the direction of the slant
    const c = V.dot(along, t), e = c > 0.999 ? null : V.norm(V.mad(along, t, -c));
    const at = (s, d) => { const g = s * turns * 2 * Math.PI, q = r * (0.8 - 0.72 * s); let o = V.add(V.mul(x, q * Math.cos(g) * sense), V.mul(y, q * Math.sin(g))); if (e) o = V.mad(o, e, V.dot(o, e) * (1 / c - 1)); return V.mad(V.add(cap, o), t, d); };
    const N = Math.ceil(turns * 16), wind = (d) => Array.from({ length: N + 1 }, (_, i) => [...at(i / N, d), groove * (i < 2 ? 0.6 : 1)]);
    cuts.push([limb(wind(-0.001)), 0.001], [limb(wind(-deep * 0.5)), 0.001], [limb(wind(-deep)), 0.001]);
  });
  // a flat cut instead of the round end of the tube
  const flat = cuts.filter((c) => c.length === 4), g = (x, y, z) => { let d = f(x, y, z); for (const [, , c, t] of flat) { const e = (x - c[0]) * t[0] + (y - c[1]) * t[1] + (z - c[2]) * t[2], r = 0.003, m = d > -r && e > -r ? Math.hypot(d + r, e + r) - r : d > e ? d : e; d = m; } return d; };
  g.b = f.b; g.slack = 0;
  return carve(g, cuts.filter((c) => c.length === 2));
}
