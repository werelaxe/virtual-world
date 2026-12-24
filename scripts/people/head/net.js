/**
 * A control net and its smooth surface: Catmull-Clark subdivision with creases that may be half sharp, on meshes of any faces.
 * A net is `{ pos: Float64Array (x, y, z of every corner), faces: number[][], sharp: Map(edge key -> sharpness) }`.
 */
const KEY = 1 << 22;
export const edgeKey = (a, b) => (a < b ? a * KEY + b : b * KEY + a);

/** Turn all faces of a closed net the same way round, outwards. */
export function orient(net) {
  const { faces, pos } = net, at = new Map();
  faces.forEach((f, i) => f.forEach((v, k) => { const e = edgeKey(v, f[(k + 1) % f.length]); if (!at.has(e)) at.set(e, []); at.get(e).push(i); }));
  const done = new Uint8Array(faces.length), goes = (f, a, b) => { const k = f.indexOf(a); return f[(k + 1) % f.length] === b; };
  for (let s = 0; s < faces.length; s++) {
    if (done[s]) continue;
    const list = [s], part = []; done[s] = 1;
    while (list.length) {
      const i = list.pop(), f = faces[i]; part.push(i);
      f.forEach((a, k) => { const b = f[(k + 1) % f.length]; for (const j of at.get(edgeKey(a, b))) if (!done[j]) { done[j] = 1; if (goes(faces[j], a, b)) faces[j].reverse(); list.push(j); } });
    }
    let vol = 0;
    for (const i of part) { const f = faces[i]; for (let k = 1; k + 1 < f.length; k++) { const [a, b, c] = [f[0] * 3, f[k] * 3, f[k + 1] * 3]; vol += pos[a] * (pos[b + 1] * pos[c + 2] - pos[b + 2] * pos[c + 1]) + pos[a + 1] * (pos[b + 2] * pos[c] - pos[b] * pos[c + 2]) + pos[a + 2] * (pos[b] * pos[c + 1] - pos[b + 1] * pos[c]); } }
    if (vol < 0) for (const i of part) faces[i].reverse();
  }
  return { ...net, open: [...at.values()].filter((l) => l.length !== 2).length };
}

/** One step. `dim` numbers a corner (3, or 3 and weights that travel along). */
export function step({ pos, faces, sharp, dim = 3 }) {
  const n = pos.length / dim, nf = faces.length, edge = new Map(), ea = [], eb = [], ef = [], eg = [];
  for (let i = 0; i < nf; i++) { const f = faces[i], m = f.length; for (let k = 0; k < m; k++) { const a = f[k], b = f[k + 1 === m ? 0 : k + 1], key = a < b ? a * KEY + b : b * KEY + a, e = edge.get(key); if (e === undefined) { edge.set(key, ea.length); ea.push(a); eb.push(b); ef.push(i); eg.push(-1); } else eg[e] = i; } }
  const ne = ea.length, out = new Float64Array((n + nf + ne) * dim), F = n * dim, G = (n + nf) * dim, next = new Map();
  for (let i = 0; i < nf; i++) { const f = faces[i], m = f.length; for (let c = 0; c < dim; c++) { let s = 0; for (let k = 0; k < m; k++) s += pos[f[k] * dim + c]; out[F + i * dim + c] = s / m; } }
  const val = new Uint16Array(n), fs = new Float64Array(n * dim), es = new Float64Array(n * dim), cs = new Float64Array(n * dim), nc = new Uint8Array(n), sum = new Float64Array(n);
  for (let i = 0; i < nf; i++) for (const v of faces[i]) for (let c = 0; c < dim; c++) fs[v * dim + c] += out[F + i * dim + c];
  for (let e = 0; e < ne; e++) {
    const a = ea[e], b = eb[e], key = a < b ? a * KEY + b : b * KEY + a, s = eg[e] < 0 ? 9 : sharp && sharp.size ? sharp.get(key) || 0 : 0;
    val[a]++; val[b]++;
    const t = Math.min(1, s);
    for (let c = 0; c < dim; c++) { const p = pos[a * dim + c], q = pos[b * dim + c], m = (p + q) / 2; es[a * dim + c] += m; es[b * dim + c] += m; out[G + e * dim + c] = t >= 1 ? m : m * t + (1 - t) * (p + q + out[F + ef[e] * dim + c] + out[F + eg[e] * dim + c]) / 4; if (s > 0) { cs[a * dim + c] += q; cs[b * dim + c] += p; } }
    if (s > 0) { nc[a]++; nc[b]++; sum[a] += s; sum[b] += s; if (s > 1) { next.set(a * KEY + n + nf + e, s - 1); next.set(b * KEY + n + nf + e, s - 1); } }
  }
  for (let v = 0; v < n; v++) {
    const k = val[v] || 1, t = nc[v] < 2 ? 0 : Math.min(1, sum[v] / nc[v]);
    for (let c = 0; c < dim; c++) {
      const p = pos[v * dim + c], soft = (fs[v * dim + c] / k + 2 * es[v * dim + c] / k + (k - 3) * p) / k;
      out[v * dim + c] = t === 0 ? soft : (1 - t) * soft + t * (nc[v] === 2 ? 0.75 * p + 0.125 * cs[v * dim + c] : p);
    }
  }
  const quads = [];
  for (let i = 0; i < nf; i++) { const f = faces[i], m = f.length; for (let k = 0; k < m; k++) { const a = f[k], b = f[k + 1 === m ? 0 : k + 1], z = f[k ? k - 1 : m - 1]; quads.push([a, n + nf + edge.get(a < b ? a * KEY + b : b * KEY + a), n + i, n + nf + edge.get(a < z ? a * KEY + z : z * KEY + a)]); } }
  return { pos: out, faces: quads, sharp: next, dim };
}

export function subdivide(net, levels) { let m = net; for (let i = 0; i < levels; i++) m = step(m); return m; }

/** Move the corners until the surface runs through the given places: `full` 1 = exactly, less keeps it calmer. */
export function through(net, { rounds = 4, full = 0.85, levels = 2 } = {}) {
  const want = net.pos, n = want.length, pos = Float64Array.from(want);
  for (let r = 0; r < rounds; r++) { const m = subdivide({ ...net, pos }, levels); for (let i = 0; i < n; i++) pos[i] += full * (want[i] - m.pos[i]); }
  return { ...net, pos };
}

/** Quads to triangles, smooth normals (weighted by angle). */
export function triangles(m) {
  const n = m.pos.length / (m.dim || 3), pos = new Float32Array(n * 3), idx = new Uint32Array(m.faces.reduce((s, f) => s + (f.length - 2) * 3, 0));
  for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) pos[i * 3 + c] = m.pos[i * (m.dim || 3) + c];
  let q = 0;
  for (const f of m.faces) for (let k = 1; k + 1 < f.length; k++) { idx[q++] = f[0]; idx[q++] = f[k]; idx[q++] = f[k + 1]; }
  return { pos, idx, nrm: normals(pos, idx) };
}

export function normals(pos, idx) {
  const nrm = new Float32Array(pos.length);
  for (let t = 0; t < idx.length; t += 3) {
    const v = [idx[t] * 3, idx[t + 1] * 3, idx[t + 2] * 3], [a, b, c] = v, ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = Math.hypot(x, y, z); if (!(l > 1e-14)) continue;
    for (let k = 0; k < 3; k++) {
      const p = v[k], q = v[(k + 1) % 3], r = v[(k + 2) % 3], ax = pos[q] - pos[p], ay = pos[q + 1] - pos[p + 1], az = pos[q + 2] - pos[p + 2], bx = pos[r] - pos[p], by = pos[r + 1] - pos[p + 1], bz = pos[r + 2] - pos[p + 2];
      const w = Math.acos(Math.max(-1, Math.min(1, (ax * bx + ay * by + az * bz) / (Math.hypot(ax, ay, az) * Math.hypot(bx, by, bz) || 1)))) / l;
      nrm[p] += x * w; nrm[p + 1] += y * w; nrm[p + 2] += z * w;
    }
  }
  for (let i = 0; i < nrm.length; i += 3) { const l = Math.hypot(nrm[i], nrm[i + 1], nrm[i + 2]) || 1; nrm[i] /= l; nrm[i + 1] /= l; nrm[i + 2] /= l; }
  return nrm;
}

/** Take the dents out of plain regions: corners with `free[i]` > 0 move to where the net bends least (two Laplacians), held to their place by `hold`. */
export function fair(net, free, { rounds = 60, hold = 0.06 } = {}) {
  const n = net.pos.length / 3, near = Array.from({ length: n }, () => new Set()), P = Float64Array.from(net.pos), Q = net.pos, L = new Float64Array(n * 3);
  for (const f of net.faces) if (f.length <= 6) f.forEach((a, k) => { const b = f[(k + 1) % f.length]; near[a].add(b); near[b].add(a); });
  const N = near.map((s) => [...s]);
  for (let r = 0; r < rounds; r++) {
    for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) { let s = 0; for (const j of N[i]) s += P[j * 3 + c]; L[i * 3 + c] = N[i].length ? s / N[i].length - P[i * 3 + c] : 0; }
    for (let i = 0; i < n; i++) { const w = free[i]; if (!w || !N[i].length) continue; for (let c = 0; c < 3; c++) { let s = 0; for (const j of N[i]) s += L[j * 3 + c]; const d = s / N[i].length - L[i * 3 + c]; P[i * 3 + c] += w * (-0.45 * d + hold * (Q[i * 3 + c] - P[i * 3 + c])); } }
  }
  return { ...net, pos: P };
}
