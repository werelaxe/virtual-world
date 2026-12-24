/**
 * A studio without a browser: a mesh lit pixel by pixel, with real shadows (one shadow map a light, a dome of lights for the sky). It shows what the
 * vertex colours of sculpt.mjs --preview smear over: the edge of a lid, the line between two lips.
 */
const norm = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** A view through a photograph's camera (`R` rows right, up, back; `project(x, y, z, q)` to its pixels), `crop` [x0, y0, x1, y1] of it, `H` pixels high. */
export const through = (cam, crop, H) => { const k = H / (crop[3] - crop[1]), W = Math.round((crop[2] - crop[0]) * k); return { W, H, R: cam.R, project(x, y, z, q) { cam.project(x, y, z, q); q[0] = (q[0] - crop[0]) * k; q[1] = (q[1] - crop[1]) * k; return q; } }; };

/** A view from `yaw` (0 = in front of the figure, 90 = at its left hand) and `pitch` (+ from above) at `at`, `span` high, from `dist` away, in the unit of the mesh. */
export function turned({ yaw = 0, pitch = 0, at = [0, 0, 0], span, dist = 2.6, H, aspect = 0.8 }) {
  const a = yaw * Math.PI / 180, p = pitch * Math.PI / 180, bk = [Math.sin(a) * Math.cos(p), Math.sin(p), Math.cos(a) * Math.cos(p)], rt = [Math.cos(a), 0, -Math.sin(a)], up = cross(bk, rt), W = Math.round(H * aspect), k = H / span;
  return { W, H, R: [rt, up, bk], project(x, y, z, q) { const d = [x - at[0], y - at[1], z - at[2]], w = dot(d, bk), g = k / (1 - w / dist); q[0] = W / 2 + dot(d, rt) * g; q[1] = H / 2 - dot(d, up) * g; q[2] = dist - w; return q; } };
}

function raster(P, idx, W, H, zb, fn) {
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3, ax = P[a], ay = P[a + 1], bx = P[b], by = P[b + 1], cx = P[c], cy = P[c + 1], ar = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax); if (!(ar !== 0)) continue;
    const x0 = Math.max(0, Math.ceil(Math.min(ax, bx, cx) - 0.5)), x1 = Math.min(W - 1, Math.floor(Math.max(ax, bx, cx) - 0.5)), y0 = Math.max(0, Math.ceil(Math.min(ay, by, cy) - 0.5)), y1 = Math.min(H - 1, Math.floor(Math.max(ay, by, cy) - 0.5)); if (x1 < x0 || y1 < y0) continue;
    const inv = 1 / ar, az = P[a + 2], bz = P[b + 2] - az, cz = P[c + 2] - az;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const px = x + 0.5 - ax, py = y + 0.5 - ay, u = (px * (cy - ay) - py * (cx - ax)) * inv, v = ((bx - ax) * py - (by - ay) * px) * inv; if (u < -1e-6 || v < -1e-6 || u + v > 1.000001) continue; const z = az + u * bz + v * cz, k = y * W + x; if (z < zb[k]) { zb[k] = z; if (fn) fn(k, t, u, v); } }
  }
}
const fib = (n) => Array.from({ length: n }, (_, i) => { const y = 1 - 2 * (i + 0.5) / n, r = Math.sqrt(1 - y * y), a = i * 2.399963; return [Math.cos(a) * r, y, Math.sin(a) * r]; });
const round = (k, r, n) => { const u = norm(cross([0, 1, 0], k)), v = cross(k, u); return Array.from({ length: n }, (_, i) => { const a = i * 2.4, q = r * Math.sqrt((i + 0.5) / n); return norm([0, 1, 2].map((j) => k[j] + q * (Math.cos(a) * u[j] + Math.sin(a) * v[j]))); }); };
/** Lights as [direction in the frame of the view, weight]: `even` the soft light of a museum photograph, `side` a raking window, `noon` the garden in the sun. */
export const LIGHTS = {
  even: (() => { const k1 = norm([-0.15, 0.6, 0.78]), k2 = norm([0.5, 0.2, 0.8]), n = 110; return fib(n).map((v) => [v, 0.2 * (1 + 0.6 * v[1]) + 2.86 * Math.max(0, dot(v, k1)) ** 5 + 0.5 * Math.max(0, dot(v, k2)) ** 4]).filter((q) => q[0][2] > -0.5).map(([v, w]) => [v, w * 2 / n]); })(),
  side: [...fib(50).map((v) => [v, 0.1 * (1 + 0.4 * v[1]) * 4 / 50]), ...round(norm([-0.93, 0.32, 0.18]), 0.16, 12).map((v) => [v, 1.7 / 12])],
  noon: [...fib(60).map((v) => [v, (v[1] > 0 ? 0.24 * (0.6 + 0.4 * v[1]) : 0.10) * 4 / 60]), ...round(norm([0.24, 0.82, 0.52]), 0.03, 6).map((v) => [v, 1.9 / 6])],
};
const srgb = (x) => (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055);

/** Pictures `{ W, H, rgb }` of a mesh `{ pos, nrm, idx }` in `views`, all under the same light; `frame` the axes the light is given in (the first view's). */
export function shoot(mesh, views, light = LIGHTS.even, frame = views[0].R, { ss = 2, bg = [10, 9, 9], gain = 1 } = {}) {
  const { pos, nrm, idx } = mesh, n = pos.length / 3, S = 1200;
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < n * 3; i++) { const c = i % 3; if (pos[i] < lo[c]) lo[c] = pos[i]; if (pos[i] > hi[c]) hi[c] = pos[i]; }
  const mid = lo.map((v, c) => (v + hi[c]) / 2), rad = Math.hypot(...lo.map((v, c) => hi[c] - v)) / 2 * 1.01, sc = (S - 4) / (2 * rad), tex = 1 / sc;
  const G = views.map((v) => {
    const w = v.W * ss, h = v.H * ss, P = new Float32Array(n * 3), q = [0, 0, 0]; for (let i = 0; i < n; i++) { v.project(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2], q); P[i * 3] = q[0] * ss; P[i * 3 + 1] = q[1] * ss; P[i * 3 + 2] = q[2]; }
    const zb = new Float32Array(w * h).fill(1e9), tr = new Int32Array(w * h).fill(-1), U = new Float32Array(w * h), Vv = new Float32Array(w * h); raster(P, idx, w, h, zb, (k, t, u, vv) => { tr[k] = t; U[k] = u; Vv[k] = vv; });
    let m = 0; for (let k = 0; k < w * h; k++) if (tr[k] >= 0) m++; const at = new Int32Array(m), p = new Float32Array(m * 3), N = new Float32Array(m * 3), E = new Float32Array(m); let j = 0;
    for (let k = 0; k < w * h; k++) { const t = tr[k]; if (t < 0) continue; at[j] = k; const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3, u = U[k], vv = Vv[k], s = 1 - u - vv; let l = 0; for (let e = 0; e < 3; e++) { p[j * 3 + e] = pos[a + e] * s + pos[b + e] * u + pos[c + e] * vv; const x = nrm[a + e] * s + nrm[b + e] * u + nrm[c + e] * vv; N[j * 3 + e] = x; l += x * x; } l = Math.sqrt(l) || 1; for (let e = 0; e < 3; e++) N[j * 3 + e] /= l; j++; }
    return { w, h, m, at, p, N, E, v };
  });
  const Q = new Float32Array(n * 3), sm = new Float32Array(S * S);
  for (const [d0, wt] of light) {
    if (wt < 1e-4) continue; const d = [0, 1, 2].map((i) => frame[0][i] * d0[0] + frame[1][i] * d0[1] + frame[2][i] * d0[2]), X = norm(cross(Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], d)), Y = cross(d, X);
    for (let i = 0; i < n; i++) { const a = pos[i * 3] - mid[0], b = pos[i * 3 + 1] - mid[1], c = pos[i * 3 + 2] - mid[2]; Q[i * 3] = S / 2 + (a * X[0] + b * X[1] + c * X[2]) * sc; Q[i * 3 + 1] = S / 2 + (a * Y[0] + b * Y[1] + c * Y[2]) * sc; Q[i * 3 + 2] = -(a * d[0] + b * d[1] + c * d[2]); }
    sm.fill(1e9); raster(Q, idx, S, S, sm, null);
    for (const g of G) for (let j = 0; j < g.m; j++) {
      const o = j * 3, nx = g.N[o], ny = g.N[o + 1], nz = g.N[o + 2], c0 = nx * d[0] + ny * d[1] + nz * d[2]; if (c0 <= 0) continue;
      const off = tex * 1.3, a = g.p[o] + nx * off - mid[0], b = g.p[o + 1] + ny * off - mid[1], c = g.p[o + 2] + nz * off - mid[2], x = S / 2 + (a * X[0] + b * X[1] + c * X[2]) * sc - 0.5, y = S / 2 + (a * Y[0] + b * Y[1] + c * Y[2]) * sc - 0.5, xi = Math.floor(x), yi = Math.floor(y); if (xi < 0 || yi < 0 || xi >= S - 1 || yi >= S - 1) { g.E[j] += wt * c0; continue; }
      const fx = x - xi, fy = y - yi, z = -(a * d[0] + b * d[1] + c * d[2]) - tex * (0.5 + 1.2 * Math.min(3, Math.sqrt(1 - c0 * c0) / c0)), k = yi * S + xi;
      g.E[j] += wt * c0 * ((z <= sm[k] ? (1 - fx) * (1 - fy) : 0) + (z <= sm[k + 1] ? fx * (1 - fy) : 0) + (z <= sm[k + S] ? (1 - fx) * fy : 0) + (z <= sm[k + S + 1] ? fx * fy : 0));
    }
  }
  const tint = [1, 0.97, 0.925];
  return G.map((g) => {
    const { W, H } = g.v, acc = new Float32Array(W * H), cnt = new Uint8Array(W * H), rgb = new Uint8Array(W * H * 3); for (let j = 0; j < g.m; j++) { const y = Math.floor(Math.floor(g.at[j] / g.w) / ss), x = Math.floor((g.at[j] % g.w) / ss), l = g.E[j] * gain, b = l + 0.12 * l * (1 - Math.min(1, l)); acc[y * W + x] += Math.min(1, 1 - Math.exp(-1.15 * b)); cnt[y * W + x]++; }
    for (let k = 0; k < W * H; k++) { const f = cnt[k] / (ss * ss), l = cnt[k] ? acc[k] / cnt[k] : 0; for (let e = 0; e < 3; e++) rgb[k * 3 + e] = Math.round(f * 255 * srgb(Math.min(1, l * tint[e])) + (1 - f) * bg[e]); } return { W, H, rgb };
  });
}
