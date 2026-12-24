/**
 * A closed mesh as clay: its signed distance (nearest triangle in a tree of boxes, the sign from the angle weighted normal of the corner, edge or face that is
 * nearest; inside the box `tight`, where lids, lips and folds may run through each other, from the number of walls a ray crosses: twice inside is inside), so that hair can be laid over the head and the whole can be cast in one piece. Meshes are in millimetres of the head, the field in metres.
 */
const LEAF = 6;
export function solid(mesh, k = 0.001, tight = null) {
  const pos = Float64Array.from(mesh.pos, (v) => v * k), idx = mesh.idx, n = idx.length / 3, N = pos.length / 3;
  const fn = new Float32Array(n * 3), vn = new Float32Array(N * 3), en = new Float32Array(n * 9), edge = new Map();
  for (let t = 0; t < n; t++) {
    const v = [idx[t * 3], idx[t * 3 + 1], idx[t * 3 + 2]], P = v.map((i) => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]]), u = P[1].map((q, c) => q - P[0][c]), w = P[2].map((q, c) => q - P[0][c]), c = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...c) || 1e-30;
    for (let j = 0; j < 3; j++) { fn[t * 3 + j] = c[j] / l; }
    for (let j = 0; j < 3; j++) { const a = P[j], b = P[(j + 1) % 3], d = P[(j + 2) % 3], e = b.map((q, i) => q - a[i]), f = d.map((q, i) => q - a[i]), g = Math.acos(Math.max(-1, Math.min(1, (e[0] * f[0] + e[1] * f[1] + e[2] * f[2]) / (Math.hypot(...e) * Math.hypot(...f) || 1e-30)))); for (let i = 0; i < 3; i++) vn[v[j] * 3 + i] += g * c[i] / l; const x = v[j], y = v[(j + 1) % 3], key = Math.min(x, y) * N + Math.max(x, y); if (edge.has(key)) edge.get(key).push(t * 3 + j); else edge.set(key, [t * 3 + j]); }
  }
  for (const l of edge.values()) for (const e of l) for (const f of l) for (let i = 0; i < 3; i++) en[e * 3 + i] += fn[Math.floor(f / 3) * 3 + i];
  // the tree
  const order = Uint32Array.from({ length: n }, (_, i) => i), mid = new Float64Array(n * 3), box = [], kid = [], count = [];
  for (let t = 0; t < n; t++) for (let c = 0; c < 3; c++) mid[t * 3 + c] = pos[idx[t * 3] * 3 + c] + pos[idx[t * 3 + 1] * 3 + c] + pos[idx[t * 3 + 2] * 3 + c];
  const fresh = () => { box.push(0, 0, 0, 0, 0, 0); kid.push(0); count.push(0); return kid.length - 1; };
  const build = (me, from, to) => {
    const b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (let i = from; i < to; i++) for (let j = 0; j < 3; j++) { const v = idx[order[i] * 3 + j] * 3; for (let c = 0; c < 3; c++) { if (pos[v + c] < b[c]) b[c] = pos[v + c]; if (pos[v + c] > b[c + 3]) b[c + 3] = pos[v + c]; } }
    for (let c = 0; c < 6; c++) box[me * 6 + c] = b[c]; if (to - from <= LEAF) { kid[me] = from; count[me] = to - from; return; }
    const s = [0, 1, 2].map((c) => b[c + 3] - b[c]), a = s.indexOf(Math.max(...s)); order.subarray(from, to).sort((p, q) => mid[p * 3 + a] - mid[q * 3 + a] || p - q);
    const h = (from + to) >> 1, c = fresh(); fresh(); kid[me] = c; build(c, from, h); build(c + 1, h, to);
  };
  build(fresh(), 0, n); const B = Float64Array.from(box), K = Int32Array.from(kid), C = Uint8Array.from(count), stack = new Int32Array(96), sd = new Float64Array(96);
  let last = 0, bs = 0, bt = 0; const T = new Float64Array(n * 9); for (let t = 0; t < n; t++) for (let j = 0; j < 3; j++) for (let c = 0; c < 3; c++) T[t * 9 + j * 3 + c] = pos[idx[t * 3 + j] * 3 + c] - (j ? pos[idx[t * 3] * 3 + c] : 0);
  const tri = (t, x, y, z) => {
    const o = t * 9, px = x - T[o], py = y - T[o + 1], pz = z - T[o + 2], ux = T[o + 3], uy = T[o + 4], uz = T[o + 5], vx = T[o + 6], vy = T[o + 7], vz = T[o + 8], d1 = ux * px + uy * py + uz * pz, d2 = vx * px + vy * py + vz * pz; let s, q;
    if (d1 <= 0 && d2 <= 0) { s = 0; q = 0; } else { const uu = ux * ux + uy * uy + uz * uz, vv = vx * vx + vy * vy + vz * vz, uv = ux * vx + uy * vy + uz * vz, d3 = d1 - uu, d4 = d2 - uv, d5 = d1 - uv, d6 = d2 - vv, vc = d1 * d4 - d3 * d2, vb = d5 * d2 - d1 * d6, va = d3 * d6 - d5 * d4;
      if (d3 >= 0 && d4 <= d3) { s = 1; q = 0; } else if (vc <= 0 && d1 >= 0 && d3 <= 0) { s = d1 / (d1 - d3 || 1e-30); q = 0; } else if (d6 >= 0 && d5 <= d6) { s = 0; q = 1; } else if (vb <= 0 && d2 >= 0 && d6 <= 0) { s = 0; q = d2 / (d2 - d6 || 1e-30); } else if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { q = (d4 - d3) / (d4 - d3 + d5 - d6 || 1e-30); s = 1 - q; } else { const w = 1 / (va + vb + vc || 1e-30); s = vb * w; q = vc * w; } }
    bs = s; bt = q; const ex = px - s * ux - q * vx, ey = py - s * uy - q * vy, ez = pz - s * uz - q * vz; return ex * ex + ey * ey + ez * ez;
  };
  // how often the skin goes round a point: walls left minus walls entered on the way out
  const Dx = 0.0713, Dy = 0.1137, Dz = 0.99, rs = new Int32Array(96);
  const round = (x, y, z) => {
    let w = 0, top = 1; rs[0] = 0;
    while (top) { const m = rs[--top], o = m * 6, a0 = (B[o] - x) / Dx, a1 = (B[o + 3] - x) / Dx, b0 = (B[o + 1] - y) / Dy, b1 = (B[o + 4] - y) / Dy, c0 = (B[o + 2] - z) / Dz, c1 = (B[o + 5] - z) / Dz, near = Math.max(a0, b0, c0, 0), end = Math.min(a1, b1, c1); if (near > end + 1e-12) continue;
      if (!C[m]) { rs[top++] = K[m]; rs[top++] = K[m] + 1; continue; }
      for (let i = K[m], e = i + C[m]; i < e; i++) { const t = order[i] * 9, ux = T[t + 3], uy = T[t + 4], uz = T[t + 5], vx = T[t + 6], vy = T[t + 7], vz = T[t + 8], px = Dy * vz - Dz * vy, py = Dz * vx - Dx * vz, pz = Dx * vy - Dy * vx, det = ux * px + uy * py + uz * pz; if (det > -1e-18 && det < 1e-18) continue; const sx = x - T[t], sy = y - T[t + 1], sz = z - T[t + 2], u = (sx * px + sy * py + sz * pz) / det; if (u < 0 || u >= 1) continue; const qx = sy * uz - sz * uy, qy = sz * ux - sx * uz, qz = sx * uy - sy * ux, v = (Dx * qx + Dy * qy + Dz * qz) / det; if (v < 0 || u + v >= 1) continue; if ((vx * qx + vy * qy + vz * qz) / det > 0) w += det > 0 ? -1 : 1; }
    }
    return w;
  };
  const f = (x, y, z, lim = 1e9) => {
    let best = tri(last, x, y, z), hit = last, s = bs, q = bt; const far = lim > 0 && lim < 1e8 ? lim * lim : Infinity; let top = 1; stack[0] = 0; sd[0] = 0;
    const gap = (m) => { const o = m * 6, a = x < B[o] ? B[o] - x : x > B[o + 3] ? x - B[o + 3] : 0, b = y < B[o + 1] ? B[o + 1] - y : y > B[o + 4] ? y - B[o + 4] : 0, c = z < B[o + 2] ? B[o + 2] - z : z > B[o + 5] ? z - B[o + 5] : 0; return a * a + b * b + c * c; };
    while (top) { const m = stack[--top]; if (sd[top] >= best) continue; if (C[m]) { for (let i = K[m], e = i + C[m]; i < e; i++) { const d = tri(order[i], x, y, z); if (d < best) { best = d; hit = order[i]; s = bs; q = bt; } } continue; } const a = K[m], ga = gap(a), gb = gap(a + 1); if (ga < gb) { if (gb < best) { stack[top] = a + 1; sd[top++] = gb; } if (ga < best) { stack[top] = a; sd[top++] = ga; } } else { if (ga < best) { stack[top] = a; sd[top++] = ga; } if (gb < best) { stack[top] = a + 1; sd[top++] = gb; } } }
    last = hit; const o = hit * 9, dx = x - T[o] - s * T[o + 3] - q * T[o + 6], dy = y - T[o + 1] - s * T[o + 4] - q * T[o + 7], dz = z - T[o + 2] - s * T[o + 5] - q * T[o + 8], E = 1e-9; let A = fn, a = hit * 3;
    if (s <= E && q <= E) { A = vn; a = idx[hit * 3] * 3; } else if (s >= 1 - E) { A = vn; a = idx[hit * 3 + 1] * 3; } else if (q >= 1 - E) { A = vn; a = idx[hit * 3 + 2] * 3; } else if (q <= E) { A = en; a = hit * 9; } else if (s + q >= 1 - E) { A = en; a = hit * 9 + 3; } else if (s <= E) { A = en; a = hit * 9 + 6; }
    const d = Math.sqrt(best); if (tight && x > tight[0] && y > tight[1] && z > tight[2] && x < tight[3] && y < tight[4] && z < tight[5]) return round(x, y, z) > 0 ? -d : d;
    return dx * A[a] + dy * A[a + 1] + dz * A[a + 2] < 0 ? -d : d;
  };
  f.b = [B[0], B[1], B[2], B[3], B[4], B[5]]; f.slack = 0; return f;
}

/** The skull seen from its middle: how far the skin lies in every direction, and the way back. `az` degrees from the face (+ to the figure's left), `el` up; metres. */
export function globe(mesh, c, step = 1.5) {
  const NA = Math.round(360 / step), NE = Math.round(180 / step), R = new Float32Array(NA * NE), k = 0.001, { pos } = mesh;
  for (let i = 0; i < pos.length; i += 3) { const x = pos[i] * k - c[0], y = pos[i + 1] * k - c[1], z = pos[i + 2] * k - c[2], r = Math.hypot(x, y, z), a = Math.floor((Math.atan2(x, z) / Math.PI + 1) * NA / 2) % NA, e = Math.min(NE - 1, Math.floor((Math.asin(y / r) / Math.PI + 0.5) * NE)), j = e * NA + a; if (r > R[j]) R[j] = r; }
  for (let it = 0; it < 40; it++) { let holes = 0; const S = R.slice(); for (let e = 0; e < NE; e++) for (let a = 0; a < NA; a++) if (!S[e * NA + a]) { let s = 0, w = 0; for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const f = e + j; if (f < 0 || f >= NE) continue; const v = S[f * NA + (a + i + NA) % NA]; if (v) { s += v; w++; } } if (w) R[e * NA + a] = s / w; else holes++; } if (!holes) break; }
  for (let it = 0; it < 3; it++) { const S = R.slice(); for (let e = 1; e < NE - 1; e++) for (let a = 0; a < NA; a++) R[e * NA + a] = 0.4 * S[e * NA + a] + 0.15 * (S[e * NA + (a + 1) % NA] + S[e * NA + (a + NA - 1) % NA] + S[(e + 1) * NA + a] + S[(e - 1) * NA + a]); }
  const rad = (az, el) => { const u = ((az / 360 + 0.5) * NA - 0.5 + NA) % NA, v = Math.min(NE - 1.001, Math.max(0, (el / 180 + 0.5) * NE - 0.5)), a = Math.floor(u), e = Math.floor(v), s = u - a, t = v - e, b = (a + 1) % NA; return (R[e * NA + a] * (1 - s) + R[e * NA + b] * s) * (1 - t) + (R[(e + 1) * NA + a] * (1 - s) + R[(e + 1) * NA + b] * s) * t; };
  const dir = (az, el) => { const a = az * Math.PI / 180, e = el * Math.PI / 180; return [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)]; };
  return { c, rad, dir, on: (az, el, lift = 0) => { const d = dir(az, el), r = rad(az, el) + lift; return [c[0] + d[0] * r, c[1] + d[1] * r, c[2] + d[2] * r]; }, at: (p) => { const x = p[0] - c[0], y = p[1] - c[1], z = p[2] - c[2], r = Math.hypot(x, y, z) || 1e-9; return [Math.atan2(x, z) * 180 / Math.PI, Math.asin(y / r) * 180 / Math.PI, r]; } };
}
