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

/**
 * Cut the edges of a mesh of triangles that are longer than `want(x, y, z)` mm (Infinity = leave it), `rounds` times over. The face needs its net, the hair its locks: a lock
 * 8 mm wide on edges of 2 mm comes out with teeth. Neighbours agree on every cut edge, so the mesh stays closed.
 */
export function refine(mesh, want, rounds = 2) {
  let pos = Array.from(mesh.pos), idx = Array.from(mesh.idx);
  for (let r = 0; r < rounds; r++) {
    const mids = new Map(), out = []; let cut = 0; const lim = new Float32Array(pos.length / 3); for (let i = 0; i < lim.length; i++) lim[i] = want(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]);
    const mid = (a, b) => {
      const l = Math.min(lim[a], lim[b]); if (l === Infinity) return -1; const p = a * 3, q = b * 3, d = Math.hypot(pos[p] - pos[q], pos[p + 1] - pos[q + 1], pos[p + 2] - pos[q + 2]); if (d <= l) return -1;
      const key = a < b ? a * 4194304 + b : b * 4194304 + a; let m = mids.get(key); if (m === undefined) { m = pos.length / 3; mids.set(key, m); pos.push((pos[p] + pos[q]) / 2, (pos[p + 1] + pos[q + 1]) / 2, (pos[p + 2] + pos[q + 2]) / 2); cut++; } return m;
    };
    for (let t = 0; t < idx.length; t += 3) {
      const c = [idx[t], idx[t + 1], idx[t + 2]], m = [mid(c[0], c[1]), mid(c[1], c[2]), mid(c[2], c[0])], n = (m[0] >= 0) + (m[1] >= 0) + (m[2] >= 0);
      if (!n) out.push(...c); else if (n === 3) out.push(c[0], m[0], m[2], m[0], c[1], m[1], m[2], m[1], c[2], m[0], m[1], m[2]);
      else if (n === 1) { const i = m.findIndex((v) => v >= 0), a = c[i], b = c[(i + 1) % 3], d = c[(i + 2) % 3]; out.push(a, m[i], d, m[i], b, d); }
      else { const i = m.findIndex((v) => v < 0), a = c[i], b = c[(i + 1) % 3], d = c[(i + 2) % 3], e = m[(i + 1) % 3], f = m[(i + 2) % 3]; out.push(e, d, f, a, b, e, a, e, f); }
    }
    idx = out; if (!cut) break;
  }
  const p = Float32Array.from(pos), t = Uint32Array.from(idx); return { ...mesh, pos: p, idx: t, nrm: normals(p, t) };
}

/** Draw edges shorter than `least(x, y, z)` mm (0 = leave it) together, `rounds` times over: at the back of the skull all lines of the net meet, and locks cut into slivers fold over themselves. */
export function loosen(mesh, least, rounds = 9) {
  const pos = Float64Array.from(mesh.pos), n = pos.length / 3; let idx = Array.from(mesh.idx); const up = normals(mesh.pos, mesh.idx), lim = new Float32Array(n); for (let i = 0; i < n; i++) lim[i] = least(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]);
  const cross = (a, b, c) => { const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2]; return [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]; }, P = (i) => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]];
  for (let r = 0; r < rounds; r++) {
    const near = new Map(); for (let t = 0; t < idx.length; t += 3) if (lim[idx[t]] || lim[idx[t + 1]] || lim[idx[t + 2]]) for (let k = 0; k < 3; k++) { const l = near.get(idx[t + k]); if (l) l.push(t); else near.set(idx[t + k], [t]); }
    const held = new Uint8Array(n), dead = new Set(), edges = [];
    for (const [a, l] of near) for (const t of l) for (let k = 0; k < 3; k++) { const b = idx[t + k]; if (b <= a || !lim[a] || !lim[b]) continue; const d = Math.hypot(pos[a * 3] - pos[b * 3], pos[a * 3 + 1] - pos[b * 3 + 1], pos[a * 3 + 2] - pos[b * 3 + 2]); if (d < Math.min(lim[a], lim[b])) edges.push([d, a, b]); }
    edges.sort((x, y) => x[0] - y[0] || x[1] - y[1] || x[2] - y[2]); let done = 0;
    for (const [, a, b] of edges) {
      if (held[a] || held[b]) continue; const ta = near.get(a), tb = near.get(b), ring = (l, v) => new Set(l.flatMap((t) => [idx[t], idx[t + 1], idx[t + 2]]).filter((q) => q !== v)), na = ring(ta, a), nb = ring(tb, b); let both = 0; for (const v of na) if (nb.has(v)) both++; if (both !== 2) continue;
      const m = P(a).map((v, c) => (v + pos[b * 3 + c]) / 2); let ok = true;
      for (const t of [...ta, ...tb]) { const v = [idx[t], idx[t + 1], idx[t + 2]]; if (v.includes(a) && v.includes(b)) continue; const q = cross(...v.map((i) => (i === a || i === b ? m : P(i)))); if (q[0] * up[a * 3] + q[1] * up[a * 3 + 1] + q[2] * up[a * 3 + 2] < 0.6 * Math.hypot(...q)) { ok = false; break; } }
      if (!ok) continue; for (const v of na) held[v] = 1; for (const v of nb) held[v] = 1; held[a] = held[b] = 1; pos.set(m, a * 3); done++;
      for (const t of tb) { const v = [idx[t], idx[t + 1], idx[t + 2]]; if (v.includes(a)) dead.add(t); else for (let k = 0; k < 3; k++) if (idx[t + k] === b) idx[t + k] = a; }
    }
    if (dead.size) { const out = []; for (let t = 0; t < idx.length; t += 3) if (!dead.has(t)) out.push(idx[t], idx[t + 1], idx[t + 2]); idx = out; } if (!done) break;
  }
  const map = new Int32Array(n).fill(-1), p = [], t = Uint32Array.from(idx, (v) => { if (map[v] < 0) { map[v] = p.length / 3; p.push(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]); } return map[v]; }), q = Float32Array.from(p); return { ...mesh, pos: q, idx: t, nrm: normals(q, t) };
}

/** Smooth the skin where `share(x, y, z)` is above 0, `rounds` times: what will lie under hair may be round, and locks moved out along rough normals would cross. */
export function calm(mesh, share, rounds = 12) {
  const { pos, idx } = mesh, n = pos.length / 3, w = new Float32Array(n), cnt = new Uint16Array(n), sum = new Float64Array(n * 3); for (let i = 0; i < n; i++) w[i] = share(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]);
  for (let r = 0; r < rounds; r++) { sum.fill(0); cnt.fill(0); for (let t = 0; t < idx.length; t += 3) for (let k = 0; k < 3; k++) { const a = idx[t + k], b = idx[t + (k + 1) % 3]; cnt[a]++; for (let c = 0; c < 3; c++) sum[a * 3 + c] += pos[b * 3 + c]; } for (let i = 0; i < n; i++) if (w[i] && cnt[i]) for (let c = 0; c < 3; c++) pos[i * 3 + c] += 0.6 * w[i] * (sum[i * 3 + c] / cnt[i] - pos[i * 3 + c]); }
  mesh.nrm = normals(pos, idx); return mesh;
}

/** Triangles that lie on their backs or stand steeper than a chisel leaves them (against `out`, a direction for every vertex) are drawn smooth until none is left: a skin that folds over itself has no inside, and its cast is full of crumbs. */
export function unfold(mesh, out, { steep = 0.26, rounds = 60 } = {}) {
  const { pos, idx } = mesh, n = pos.length / 3, bad = new Uint8Array(n), cnt = new Uint16Array(n), sum = new Float64Array(n * 3); let left = 0;
  for (let r = 0; r < rounds; r++) {
    bad.fill(0); left = 0;
    for (let t = 0; t < idx.length; t += 3) {
      const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3, ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
      if (x * (out[a] + out[b] + out[c]) + y * (out[a + 1] + out[b + 1] + out[c + 1]) + z * (out[a + 2] + out[b + 2] + out[c + 2]) < 3 * steep * Math.hypot(x, y, z)) { bad[idx[t]] = bad[idx[t + 1]] = bad[idx[t + 2]] = 1; left++; }
    }
    if (!left) break; sum.fill(0); cnt.fill(0);
    for (let t = 0; t < idx.length; t += 3) for (let k = 0; k < 3; k++) { const a = idx[t + k], b = idx[t + (k + 1) % 3]; if (!bad[a]) continue; cnt[a]++; for (let c = 0; c < 3; c++) sum[a * 3 + c] += pos[b * 3 + c]; }
    for (let i = 0; i < n; i++) if (bad[i] && cnt[i]) for (let c = 0; c < 3; c++) pos[i * 3 + c] += 0.5 * (sum[i * 3 + c] / cnt[i] - pos[i * 3 + c]);
  }
  mesh.nrm = normals(pos, idx); mesh.folds = left; return mesh;
}
