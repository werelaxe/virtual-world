/**
 * Clay pressed into slits. Where a thin cloth leaves the body under it, where two folds or a lock and a neck nearly touch, a gap of a few millimetres stays open: a black line close by, and a black hole as soon as the packer thins the cloth.
 * `mortar(f, boxes)` closes in the given boxes everything narrower than `2 r` (a morphological closing on a grid): what is open wider, every edge and every fold stay as they are, and the filling ends `sink` under the lips of the slit, so no new face is seen.
 *
 *   f = union(0.001, f, ...mortar(f, [[x0, y0, z0, x1, y1, z1], ...]))      metres; last of all before `worked`; boxes of a hand's breadth (0.1 x 0.1 x 0.1 m: a second)
 *
 * The filling is no true distance: in the open air of its box it never says more than `r + sink`. Whatever is laid on the breast with `CAM.onto(f, x, y, up)` is laid on `f` as it was before the mortar.
 * A whole breast (`cell: 0.003`) takes a quarter of a minute in every thread; look at the coarse cast from yaw 60, 90, -60, -90 and from above, and give a box to every black line.
 */
const INF = 1e12;
/** Squared distance to the nearest set cell along one line (Felzenszwalb and Huttenlocher). */
function line(g, n, off, step, v, z, t) {
  let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF; for (let q = 0; q < n; q++) t[q] = g[off + q * step];
  for (let q = 1; q < n; q++) { let s; for (;;) { const p = v[k]; s = (t[q] + q * q - t[p] - p * p) / (2 * q - 2 * p); if (s > z[k] || k === 0) break; k--; } if (s <= z[k]) { v[k] = q; z[k + 1] = INF; continue; } k++; v[k] = q; z[k] = s; z[k + 1] = INF; }
  k = 0; for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; g[off + q * step] = (q - v[k]) ** 2 + t[v[k]]; }
}
function far(g, [nx, ny, nz]) {
  const n = Math.max(nx, ny, nz), v = new Int32Array(n), z = new Float64Array(n + 1), t = new Float64Array(n);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) line(g, nx, (k * ny + j) * nx, 1, v, z, t);
  for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) line(g, ny, k * ny * nx + i, nx, v, z, t);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) line(g, nz, j * nx + i, nx * ny, v, z, t);
  return g;
}

/** @param {Function} f a field  @param {number[][]} boxes metres  @param {{ r?: number, sink?: number, cell?: number }} [o] metres  @returns {Function[]} one filling for every box, for `union` */
export function mortar(f, boxes, { r = 0.0045, sink = 0.0022, cell = 0.002 } = {}) {
  return boxes.map((b) => {
    const N = [0, 1, 2].map((i) => Math.ceil((b[i + 3] - b[i]) / cell) + 1), [nx, ny, nz] = N, n = nx * ny * nz, g = new Float64Array(n), R = r / cell;
    // cubes of four cells that lie wholly in the clay or in the air are not looked at cell by cell
    const M = 4, slack = (f.slack || 0) + 0.002, wide = M * cell * 0.87 + slack;
    for (let k = 0; k < nz; k += M) for (let j = 0; j < ny; j += M) for (let i = 0; i < nx; i += M) {
      const c = f(b[0] + (i + 1.5) * cell, b[1] + (j + 1.5) * cell, b[2] + (k + 1.5) * cell), whole = Math.abs(c) > wide, F = f.local && !whole ? f.local([b[0] + (i + 1.5) * cell, b[1] + (j + 1.5) * cell, b[2] + (k + 1.5) * cell], M * cell) || f : f;
      for (let w = k; w < Math.min(nz, k + M); w++) for (let v = j; v < Math.min(ny, j + M); v++) for (let u = i; u < Math.min(nx, i + M); u++) g[(w * ny + v) * nx + u] = (whole ? c : F(b[0] + u * cell, b[1] + v * cell, b[2] + w * cell)) <= 0 ? 0 : INF;
    }
    far(g, N); for (let k = 0, q = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++, q++) g[q] = g[q] > R * R || !i || !j || !k || i === nx - 1 || j === ny - 1 || k === nz - 1 ? 0 : INF;
    far(g, N); const C = Float32Array.from(g, (d) => r + sink - Math.sqrt(d) * cell);
    const h = (x, y, z) => {
      const u = [(x - b[0]) / cell, (y - b[1]) / cell, (z - b[2]) / cell], out = Math.hypot(...u.map((v, i) => Math.max(0, -v, v - (N[i] - 1)))) * cell; if (out > 0) return out + r + sink;
      const [i, j, k] = u.map((v, c) => Math.min(N[c] - 2, Math.floor(v))), [a, e, w] = [u[0] - i, u[1] - j, u[2] - k], at = (p, q, s) => C[((k + s) * ny + j + q) * nx + i + p], mix = (q, s) => at(0, q, s) * (1 - a) + at(1, q, s) * a;
      return (mix(0, 0) * (1 - e) + mix(1, 0) * e) * (1 - w) + (mix(0, 1) * (1 - e) + mix(1, 1) * e) * w;
    };
    h.b = b.slice(); h.slack = 0; return h;
  });
}
