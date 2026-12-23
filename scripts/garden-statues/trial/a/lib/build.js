/**
 * The pipeline shared by the sculpted statues: polygonise the field on worker threads, bake ambient shading
 * into vertex colours, simplify to the levels of the city and write them in the baked level format.
 */
import { MeshoptSimplifier as simplifier } from 'three/addons/libs/meshopt_simplifier.module.js';
import { startPool } from './pool.js';
import { writeLevel } from './pack.js';

export const AO_RADII = [0.004, 0.012, 0.035, 0.1];

/** Polygonise `module[entry](params)` with `threads` workers. */
export async function sculpt(module, entry, params, { bounds, cell, threads = 2, slack = 0, safety = 1.25 }) {
  const pool = await startPool(module, entry, params, threads);
  try {
    return await pool.polygonise({ bounds, cell, slack, safety, aoRadii: AO_RADII });
  } finally {
    await pool.close();
  }
}

/**
 * Vertex colours: the marble tone times the baked ambient shading. The openness samples of the field at four
 * reaches are blended (fine creases weigh less than the big hollows), optionally multiplied by `sky`, a
 * per-vertex visibility of the sky (see skyVisibility). The curve is floor + (1 - floor) * min(1, gain * openness) ^ gamma:
 * `gain` lifts the open surfaces to the full tone, `gamma` deepens the hollows, `floor` is the darkest a crease gets.
 * `soft(x, y, z)` (0..1) says where the curve is to be mild, with the exponent 1.7: a face keeps its light.
 */
export function shade(mesh, { tone = [245, 238, 226], floor = 0.2, gamma = 1.0, gain = 1, sky = null, soft = null, weights = [0.2, 0.25, 0.3, 0.25] } = {}) {
  const nv = mesh.pos.length / 3, k = AO_RADII.length;
  const col = new Uint8Array(nv * 3);
  const lin = (c) => { const x = c / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; };
  const srgb = (x) => Math.round(255 * (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055));
  const t = tone.map(lin);
  for (let v = 0; v < nv; v++) {
    let a = 0;
    for (let r = 0; r < k; r++) a += weights[r] * mesh.ao[v * k + r];
    if (sky) a *= 0.35 + 0.65 * sky[v];
    const s = floor + (1 - floor) * Math.pow(Math.min(1, a * gain), soft ? gamma + (1.7 - gamma) * soft(mesh.pos[v * 3], mesh.pos[v * 3 + 1], mesh.pos[v * 3 + 2]) : gamma);
    col[v * 3] = srgb(t[0] * s); col[v * 3 + 1] = srgb(t[1] * s); col[v * 3 + 2] = srgb(t[2] * s);
  }
  mesh.col = col;
  return mesh;
}

/**
 * Keep only the largest connected piece of a closed mesh: sealed pockets where two forms meet inside, specks and anything
 * that does not touch the figure go. @returns {{pieces: number, triangles: number}} what was removed
 */
export function keepLargest(mesh) {
  const nv = mesh.pos.length / 3, { idx } = mesh, up = new Int32Array(nv).map((_, i) => i);
  const root = (a) => { while (up[a] !== a) { up[a] = up[up[a]]; a = up[a]; } return a; };
  for (let i = 0; i < idx.length; i += 3) { up[root(idx[i])] = root(idx[i + 1]); up[root(idx[i + 1])] = root(idx[i + 2]); }
  const count = new Map();
  for (let i = 0; i < idx.length; i += 3) { const q = root(idx[i]); count.set(q, (count.get(q) || 0) + 1); }
  let best = -1;
  for (const [q, n] of count) if (best < 0 || n > count.get(best)) best = q;
  const gone = { pieces: count.size - 1, triangles: idx.length / 3 - count.get(best) };
  if (!gone.pieces) return gone;
  const to = new Int32Array(nv).fill(-1);
  let n = 0;
  for (let v = 0; v < nv; v++) if (root(v) === best) to[v] = n++;
  for (const [name, size] of [['pos', 3], ['nrm', 3], ['col', 3], ['ao', mesh.ao ? mesh.ao.length / nv : 0]]) {
    const src = mesh[name];
    if (!src || !size) continue;
    const dst = new src.constructor(n * size);
    for (let v = 0; v < nv; v++) if (to[v] >= 0) for (let c = 0; c < size; c++) dst[to[v] * size + c] = src[v * size + c];
    mesh[name] = dst;
  }
  mesh.idx = idx.filter((_, i) => to[idx[i - i % 3]] >= 0).map((v) => to[v]);
  return gone;
}

/**
 * Normals for a simplified level. The master's normals are kept where they still describe the facets round the vertex; along
 * creases, where one vertex now serves both walls, the vertex is split and every wall gets the normal of its own facets.
 * Without this the light runs the wrong way over the triangles in a crease and the fold looks bristly.
 * @returns {{before: number, after: number, split: number}} triangles lit from behind by one of their normals, before and after
 */
export function dressNormals(out, { crease = 52, agree = 38 } = {}) {
  const { pos, nrm, idx } = out, nt = idx.length / 3, nv = pos.length / 3, cosC = Math.cos(crease * Math.PI / 180), cosA = Math.cos(agree * Math.PI / 180);
  const F = new Float64Array(nt * 3), good = new Uint8Array(nt), ang = new Float64Array(nt * 3), len = new Float64Array(nt * 3);
  for (let t = 0; t < nt; t++) {
    const p = [0, 1, 2].map((c) => idx[t * 3 + c] * 3), e = [0, 1, 2].map((c) => [0, 1, 2].map((a) => pos[p[(c + 1) % 3] + a] - pos[p[c] + a])), l = e.map((q) => Math.hypot(...q));
    const n = [e[0][1] * e[1][2] - e[0][2] * e[1][1], e[0][2] * e[1][0] - e[0][0] * e[1][2], e[0][0] * e[1][1] - e[0][1] * e[1][0]], a = Math.hypot(...n) || 1e-30;
    for (let c = 0; c < 3; c++) { F[t * 3 + c] = n[c] / a; len[t * 3 + c] = l[c]; ang[t * 3 + c] = Math.asin(Math.min(1, a / (l[c] * l[(c + 2) % 3] + 1e-30))); }
    good[t] = a > 0.06 * Math.max(...l) ** 2 ? 1 : 0;                                 // a sliver has no direction of its own
  }
  const wrong = () => { let k = 0; for (let t = 0; t < nt; t++) for (let c = 0; c < 3; c++) { const v = idx[t * 3 + c] * 3; if (nrmAt(v) * F[t * 3] + nrmAt(v + 1) * F[t * 3 + 1] + nrmAt(v + 2) * F[t * 3 + 2] < 0) { k++; break; } } return k; };
  let N = Array.from(nrm), P = null, C = null;
  const nrmAt = (i) => N[i];
  const before = wrong();
  P = Array.from(pos); C = Array.from(out.col);
  const start = new Int32Array(nv + 1);
  for (const v of idx) start[v + 1]++;
  for (let v = 0; v < nv; v++) start[v + 1] += start[v];
  const list = new Int32Array(idx.length), at = start.slice();
  for (let i = 0; i < idx.length; i++) list[at[idx[i]]++] = i;
  const src = idx.slice();
  let split = 0;
  for (let v = 0; v < nv; v++) {
    const k = start[v + 1] - start[v];
    if (!k) continue;
    const cs = list.subarray(start[v], start[v + 1]), up = Array.from({ length: k }, (_, i) => i);
    const root = (a) => { while (up[a] !== a) a = up[a]; return a; };
    // walk the fan: neighbours over an edge at this vertex belong together unless the edge is a crease
    const pairs = [];
    for (let i = 0; i < k; i++) for (let j = 0; j < k; j++) {
      if (i === j) continue;
      const ti = (cs[i] / 3) | 0, tj = (cs[j] / 3) | 0, next = src[ti * 3 + (cs[i] + 1) % 3], prev = src[tj * 3 + (cs[j] + 2) % 3];
      if (next === prev) pairs.push([i, j, F[ti * 3] * F[tj * 3] + F[ti * 3 + 1] * F[tj * 3 + 1] + F[ti * 3 + 2] * F[tj * 3 + 2], good[ti] && good[tj], len[ti * 3 + cs[i] % 3]]);
    }
    for (const [i, j, d, ok] of pairs) if (ok && d > cosC) up[root(i)] = root(j);
    for (const [i, j, , ok] of pairs.filter((q) => !q[3]).sort((a, b) => b[4] - a[4])) { const a = root(i), b = root(j); if (!ok && a !== b && (up.filter((_, q) => root(q) === a).every((_, q) => !good[(cs[q] / 3) | 0]) || !good[(cs[i] / 3) | 0] || !good[(cs[j] / 3) | 0])) up[a] = b; }
    const groups = new Map();
    for (let i = 0; i < k; i++) { const q = root(i); if (!groups.has(q)) groups.set(q, []); groups.get(q).push(i); }
    let first = true;
    for (const g of groups.values()) {
      const m = [0, 0, 0];
      for (const i of g) { const t = (cs[i] / 3) | 0, w = good[t] ? ang[cs[i]] : 1e-6; for (let c = 0; c < 3; c++) m[c] += F[t * 3 + c] * w; }
      const l = Math.hypot(...m) || 1;
      let o = m.map((c) => c / l);
      const n = [nrm[v * 3], nrm[v * 3 + 1], nrm[v * 3 + 2]], d = o[0] * n[0] + o[1] * n[1] + o[2] * n[2];
      if (d > cosA) o = n;                                                              // the sculpted normal still fits
      let id = v;
      if (!first) { id = P.length / 3; P.push(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]); N.push(0, 0, 0); C.push(C[v * 3], C[v * 3 + 1], C[v * 3 + 2]); split++; }
      first = false;
      for (let c = 0; c < 3; c++) N[id * 3 + c] = o[c];
      for (const i of g) idx[cs[i]] = id;
    }
  }
  const after = wrong();
  out.pos = Float32Array.from(P); out.nrm = Float32Array.from(N); out.col = Uint8Array.from(C);
  return { before, after, split };
}

/**
 * Simplify to `target` triangles keeping `lock`ed vertices (Uint8Array) and write the level.
 * @returns {{verts: number, tris: number, bytes: number}}
 */
/**
 * The simplifier now and then leaves a triangle folded back onto its neighbour: two faces in one place that look away from each
 * other and flicker as a dark speck. Turning the edge they share lays them side by side. Works on `idx` in place.
 */
export function unfold(idx, pos, nrm) {
  const n = pos.length / 3, own = new Map(), T = idx.length / 3;
  const key = (a, b) => a * n + b;
  for (let t = 0; t < T; t++) for (let e = 0; e < 3; e++) { const k = key(idx[t * 3 + e], idx[t * 3 + (e + 1) % 3]); own.set(k, own.has(k) ? -1 : t); }
  // how well a triangle agrees with the surface of the master at its corners
  const fit = (a, b, c) => {
    const A = a * 3, B = b * 3, C = c * 3, ux = pos[B] - pos[A], uy = pos[B + 1] - pos[A + 1], uz = pos[B + 2] - pos[A + 2], vx = pos[C] - pos[A], vy = pos[C + 1] - pos[A + 1], vz = pos[C + 2] - pos[A + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = Math.hypot(x, y, z);
    if (l < 1e-12) return -0.01;
    const mx = nrm[A] + nrm[B] + nrm[C], my = nrm[A + 1] + nrm[B + 1] + nrm[C + 1], mz = nrm[A + 2] + nrm[B + 2] + nrm[C + 2];
    return (x * mx + y * my + z * mz) / (l * (Math.hypot(mx, my, mz) || 1));
  };
  let turned = 0;
  for (let pass = 0; pass < 12; pass++) {
    let now = 0;
    for (let t = 0; t < T; t++) {
      const f0 = fit(idx[t * 3], idx[t * 3 + 1], idx[t * 3 + 2]);
      if (f0 > 0.1) continue;
      let best = null, score = f0 + 0.02;                                       // a chain of slivers is worked through turn by turn
      for (let e = 0; e < 3; e++) {
        const a = idx[t * 3 + e], b = idx[t * 3 + (e + 1) % 3], c = idx[t * 3 + (e + 2) % 3], u = own.get(key(b, a));
        if (u === undefined || u < 0 || u === t || own.get(key(a, b)) !== t) continue;
        const d = idx[u * 3] + idx[u * 3 + 1] + idx[u * 3 + 2] - a - b;
        if (d === c || own.has(key(c, d)) || own.has(key(d, c))) continue;
        const q = Math.min(fit(a, d, c), fit(d, b, c));
        if (q > score) { score = q; best = [a, b, c, d, u]; }
      }
      if (!best) continue;
      const [a, b, c, d, u] = best;
      own.delete(key(a, b)); own.delete(key(b, a));
      idx.set([a, d, c], t * 3); idx.set([d, b, c], u * 3);
      own.set(key(a, d), t); own.set(key(d, c), t); own.set(key(c, a), t);
      own.set(key(d, b), u); own.set(key(b, c), u); own.set(key(c, d), u);
      now++;
    }
    turned += now;
    if (!now) break;
  }
  let left = 0;
  for (let t = 0; t < T; t++) if (fit(idx[t * 3], idx[t * 3 + 1], idx[t * 3 + 2]) < 0) left++;
  return { turned, left };
}

/** `focus` (optional, one number per vertex) makes the shape count for more where it is above 1: a face, an inscription. */
export async function bakeLevel(file, mesh, target, { lock = null, weight = 0.003, focus = null } = {}) {
  await simplifier.ready;
  const { pos, nrm, col, idx } = mesh;
  const locks = lock || new Uint8Array(pos.length / 3);
  let indices;
  if (target * 3 >= idx.length) indices = idx.slice();
  else {
    const attr = focus ? nrm.slice() : nrm;
    if (focus) for (let i = 0; i < attr.length; i++) attr[i] *= focus[(i / 3) | 0];
    [indices] = simplifier.simplifyWithAttributes(idx, pos, 3, attr, 3, [weight, weight, weight], locks, target * 3, 1);
  }
  const turned = unfold(indices, pos, nrm);
  const [remap, count] = simplifier.compactMesh(indices);
  const out = { pos: new Float32Array(count * 3), nrm: new Float32Array(count * 3), col: new Uint8Array(count * 3), idx: indices };
  for (let i = 0; i < remap.length; i++) {
    const j = remap[i];
    if (j >= count) continue;
    for (let c = 0; c < 3; c++) {
      out.pos[j * 3 + c] = pos[i * 3 + c]; out.nrm[j * 3 + c] = nrm[i * 3 + c]; out.col[j * 3 + c] = col[i * 3 + c];
    }
  }
  const normals = dressNormals(out);
  const bytes = writeLevel(file, out);
  return { verts: out.pos.length / 3, tris: indices.length / 3, bytes, normals, folds: turned };
}

/** Lock the six extreme vertices of the mesh so every level keeps the silhouette box. */
export function lockExtremes(mesh, lock = new Uint8Array(mesh.pos.length / 3)) {
  for (let axis = 0; axis < 3; axis++) {
    for (const sign of [-1, 1]) {
      let best = axis;
      for (let i = axis; i < mesh.pos.length; i += 3) if (sign * mesh.pos[i] > sign * mesh.pos[best]) best = i;
      lock[Math.floor(best / 3)] = 1;
    }
  }
  return lock;
}

export function parseArgs(argv) {
  const opt = { _: [] };
  for (const a of argv) {
    if (a.startsWith('--')) { const i = a.indexOf('='); if (i < 0) opt[a.slice(2)] = true; else opt[a.slice(2, i)] = a.slice(i + 1); } else opt._.push(a);
  }
  return opt;
}
