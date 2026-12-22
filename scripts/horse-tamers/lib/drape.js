/**
 * Cloth, straps and hides as thin sheets: a net of points is drawn by hand, smoothed into a fine surface, laid over the
 * body where it would sink into it, pleated, and becomes the clay within half a thickness of that surface.
 */
import { V, spline, hash, noise3, intersect, cone, plane, offset } from './sdf.js';
import { normalAt } from './clay.js';

/** Unsigned distance to a triangle soup minus `r[i]` (a half thickness per vertex): a bounding box tree over the triangles. */
export function shell(pos, idx, half) {
  const nt = idx.length / 3, order = Array.from({ length: nt }, (_, i) => i);
  const bb = new Float64Array(nt * 6), ce = new Float64Array(nt * 3);
  let rmax = 0;
  for (const h of half) rmax = Math.max(rmax, h);
  for (let t = 0; t < nt; t++) for (let c = 0; c < 3; c++) {
    const a = pos[idx[t * 3] * 3 + c], b = pos[idx[t * 3 + 1] * 3 + c], d = pos[idx[t * 3 + 2] * 3 + c];
    bb[t * 6 + c] = Math.min(a, b, d); bb[t * 6 + 3 + c] = Math.max(a, b, d); ce[t * 3 + c] = (a + b + d) / 3;
  }
  const nodes = []; // [x0,y0,z0,x1,y1,z1, left|-1, right|start, count]
  const make = (lo, hi) => {
    const n = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity, -1, lo, hi - lo], id = nodes.push(n) - 1;
    for (let i = lo; i < hi; i++) { const t = order[i] * 6; for (let c = 0; c < 3; c++) { if (bb[t + c] < n[c]) n[c] = bb[t + c]; if (bb[t + 3 + c] > n[c + 3]) n[c + 3] = bb[t + 3 + c]; } }
    if (hi - lo > 4) {
      const e = [n[3] - n[0], n[4] - n[1], n[5] - n[2]], ax = e[0] > e[1] && e[0] > e[2] ? 0 : e[1] > e[2] ? 1 : 2;
      const part = order.slice(lo, hi).sort((a, b) => ce[a * 3 + ax] - ce[b * 3 + ax]);
      for (let i = 0; i < part.length; i++) order[lo + i] = part[i];
      const mid = (lo + hi) >> 1, l = make(lo, mid), r = make(mid, hi);
      n[6] = l; n[7] = r; n[8] = 0;
    }
    return id;
  };
  make(0, nt);
  const N = new Float64Array(nodes.length * 9);
  nodes.forEach((n, i) => N.set(n, i * 9));
  const T = new Float64Array(nt * 12);
  order.forEach((t, i) => { for (let k = 0; k < 3; k++) { const v = idx[t * 3 + k]; T[i * 12 + k * 3] = pos[v * 3]; T[i * 12 + k * 3 + 1] = pos[v * 3 + 1]; T[i * 12 + k * 3 + 2] = pos[v * 3 + 2]; T[i * 12 + 9 + k] = half[v]; } });
  const boxD2 = (o, x, y, z) => {
    const dx = x < N[o] ? N[o] - x : x > N[o + 3] ? x - N[o + 3] : 0, dy = y < N[o + 1] ? N[o + 1] - y : y > N[o + 4] ? y - N[o + 4] : 0, dz = z < N[o + 2] ? N[o + 2] - z : z > N[o + 5] ? z - N[o + 5] : 0;
    return dx * dx + dy * dy + dz * dz;
  };
  const stack = new Int32Array(64);
  const triD = (o, px, py, pz) => { // distance to a triangle minus the thickness at the nearest point
    const ax = T[o], ay = T[o + 1], az = T[o + 2], abx = T[o + 3] - ax, aby = T[o + 4] - ay, abz = T[o + 5] - az, acx = T[o + 6] - ax, acy = T[o + 7] - ay, acz = T[o + 8] - az;
    const apx = px - ax, apy = py - ay, apz = pz - az;
    const d1 = abx * apx + aby * apy + abz * apz, d2 = acx * apx + acy * apy + acz * apz;
    let v, w;
    if (d1 <= 0 && d2 <= 0) { v = 0; w = 0; } else {
      const bpx = apx - abx, bpy = apy - aby, bpz = apz - abz, d3 = abx * bpx + aby * bpy + abz * bpz, d4 = acx * bpx + acy * bpy + acz * bpz;
      if (d3 >= 0 && d4 <= d3) { v = 1; w = 0; } else {
        const vc = d1 * d4 - d3 * d2;
        if (vc <= 0 && d1 >= 0 && d3 <= 0) { v = d1 / (d1 - d3 || 1); w = 0; } else {
          const cpx = apx - acx, cpy = apy - acy, cpz = apz - acz, d5 = abx * cpx + aby * cpy + abz * cpz, d6 = acx * cpx + acy * cpy + acz * cpz;
          if (d6 >= 0 && d5 <= d6) { v = 0; w = 1; } else {
            const vb = d5 * d2 - d1 * d6;
            if (vb <= 0 && d2 >= 0 && d6 <= 0) { v = 0; w = d2 / (d2 - d6 || 1); } else {
              const va = d3 * d6 - d5 * d4;
              if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { w = (d4 - d3) / (d4 - d3 + (d5 - d6) || 1); v = 1 - w; } else { const den = 1 / (va + vb + vc || 1); v = vb * den; w = vc * den; }
            }
          }
        }
      }
    }
    const ex = apx - abx * v - acx * w, ey = apy - aby * v - acy * w, ez = apz - abz * v - acz * w;
    return Math.sqrt(ex * ex + ey * ey + ez * ez) - (T[o + 9] * (1 - v - w) + T[o + 10] * v + T[o + 11] * w);
  };
  const f = (x, y, z, cut = 1e9) => {
    let best = cut, sp = 0;
    stack[sp++] = 0;
    while (sp) {
      const o = stack[--sp] * 9, lim = best + rmax;
      if (lim <= 0 || boxD2(o, x, y, z) >= lim * lim) continue;
      if (N[o + 6] < 0) { for (let i = N[o + 7], e = i + N[o + 8]; i < e; i++) { const d = triD(i * 12, x, y, z); if (d < best) best = d; } } else {
        const l = N[o + 6], r = N[o + 7], dl = boxD2(l * 9, x, y, z), dr = boxD2(r * 9, x, y, z);
        const l2 = (best + rmax) * (best + rmax);
        if (dl < dr) { if (dr < l2) stack[sp++] = r; if (dl < l2) stack[sp++] = l; } else { if (dl < l2) stack[sp++] = l; if (dr < l2) stack[sp++] = r; }
      }
    }
    return best;
  };
  f.b = [0, 1, 2].map((c) => N[c] - rmax).concat([3, 4, 5].map((c) => N[c] + rmax));
  f.slack = 0;
  return f;
}

/** Where the ray through a pixel of `cam` first meets `field` (`off` metres in front of it); when it passes by, the place where it comes nearest. */
export function cast(cam, x, y, field, off = 0) {
  const d = V.norm(V.sub(cam.at(x, y, 0), cam.eye));
  let best = Infinity, near = cam.eye;
  for (let t = 0.3, k = 0; k < 900 && t < 60; k++) {
    const p = V.mad(cam.eye, d, t), v = field(...p);
    if (v < 1e-3 + off) return p;
    if (v < best) { best = v; near = p; }
    t += Math.max(0.002, (v - off) * 0.7);
  }
  return near;
}

/** Rounded ridges with sharp valleys: the profile of a carved fold, 0..1, for a phase in turns. */
export const ridge = (t) => Math.pow(Math.abs(Math.sin(Math.PI * t)), 0.75);

/**
 * A sheet of cloth.
 * @param {number[][][]} rows a net of knots [x, y, z]: every row runs across the cloth (u), the rows follow one another along the
 *   folds (v). All rows have the same number of knots.
 * @param {object} o
 * @param {number} [o.nu] @param {number} [o.nv] points of the fine surface @param {number} [o.thick] metres
 * @param {Function} [o.body] field the cloth lies on; `o.gap` metres kept between them (the middle of the cloth)
 * @param {(u: number, v: number, p: number[]) => number} [o.fold] height of the folds, metres, along the outer side
 * @param {number} [o.side] 1 or -1: which side of the net is the outer one (the folds rise there)
 * @param {Function} [o.hold] `(u, v) => 0..1` how closely the cloth is pulled on to the body (1 = lies on it)
 * @param {number} [o.hem] the edge is this much thicker than the cloth (1 = no hem)
 * @returns field, with `.at(u, v)` (nearest fine point) and `.grid`
 */
export function sheet(rows, { nu = 80, nv = 60, thick = 0.016, body = null, gap = 0, fold = null, side = 1, hold = null, hem = 1.25, taper = null } = {}) {
  const across = rows.map((r) => spline(r, nu)), W = nu + 1, H = nv + 1;
  const P = new Array(W * H);
  for (let i = 0; i <= nu; i++) { const col = spline(across.map((r) => r[i]), nv); for (let j = 0; j <= nv; j++) P[j * W + i] = col[j]; }
  const press = (p, w) => { // out of the body, and down on to it
    let q = p;
    for (let k = 0; k < 6; k++) {
      const d = body(...q) - gap;
      if (d >= 0 && !(w > 0)) break;
      const n = normalAt(body, q, 4e-3);
      if (!(V.len(n) > 0.5)) break;
      q = V.mad(q, n, -(d < 0 ? d : d * w));
      if (Math.abs(d) < 1e-4) break;
    }
    return q;
  };
  if (body) for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) P[j * W + i] = press(P[j * W + i], hold ? hold(i / nu, j / nv) : 0);
  const nrm = (Q) => {
    const N = new Array(W * H);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const a = Q[j * W + Math.max(0, i - 1)], b = Q[j * W + Math.min(nu, i + 1)], c = Q[Math.max(0, j - 1) * W + i], d = Q[Math.min(nv, j + 1) * W + i];
      N[j * W + i] = V.mul(V.norm(V.cross(V.sub(b, a), V.sub(d, c))), side);
    }
    return N;
  };
  // the pressed net has kinks where it leaves the body: smooth it a little before the folds go on
  for (let k = 0; k < 2; k++) {
    const Q = P.slice();
    for (let j = 1; j < nv; j++) for (let i = 1; i < nu; i++) { const o = j * W + i; P[o] = Q[o].map((v, c) => v * 0.5 + 0.125 * (Q[o - 1][c] + Q[o + 1][c] + Q[o - W][c] + Q[o + W][c])); }
  }
  if (fold) {
    let N = nrm(P);
    for (let k = 0; k < 3; k++) { const M = N.slice(); for (let j = 1; j < nv; j++) for (let i = 1; i < nu; i++) { const o = j * W + i; N[o] = V.norm(V.add(V.mul(M[o], 2), V.add(V.add(M[o - 1], M[o + 1]), V.add(M[o - W], M[o + W])))); } }
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const o = j * W + i; P[o] = V.mad(P[o], N[o], fold(i / nu, j / nv, P[o])); }
  }
  const pos = new Float64Array(W * H * 3), half = new Float64Array(W * H), idx = [];
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const o = j * W + i;
    pos.set(P[o], o * 3);
    half[o] = thick / 2 * (i === 0 || i === nu || j === 0 || j === nv ? hem : 1) * (taper ? taper(i / nu, j / nv) : 1);
    if (i < nu && j < nv) idx.push(o, o + 1, o + W, o + 1, o + W + 1, o + W);
  }
  const f = shell(pos, idx, half);
  f.at = (u, v) => P[Math.round(v * nv) * W + Math.round(u * nu)];
  return f;
}

/**
 * Folds that run along v: `list` of { u, w, h, bend?, from?, to? } (place across the cloth, half width, height) over fine
 * uneven pleats `{ n, amp, seed }`. `sharp` 0..1 and `crisp` turn the round rolls into hanging folds: a keen crest between hollows.
 */
export function folds(list, { n = 0, amp = 0, seed = 1, warp = 0.12, grow = null, crisp = false } = {}) {
  const at = (a, v) => (typeof a === 'function' ? a(v) : a);
  return (u, v) => {
    let h = 0;
    for (const f of list) {
      const c = at(f.u, v) + (f.bend || 0) * Math.sin(v * 3.1 + (f.phase || 0)), w = at(f.w, v), d = Math.abs(u - c) / w;
      if (d >= 1) continue;
      const e = f.from != null || f.to != null ? Math.min(1, Math.max(0, (v - (f.from ?? -1)) / 0.12)) * Math.min(1, Math.max(0, ((f.to ?? 2) - v) / 0.12)) : 1;
      h += at(f.h, v) * e * ((1 - (f.sharp ?? 0)) * (1 - d * d) ** 1.5 + (f.sharp ?? 0) * (1 - d) ** 1.5);
    }
    if (n) {
      const q = u + warp * (noise3(u * 3.7 + seed, v * 1.3, seed * 7.7) - 0) + 0.02 * Math.sin(v * 5 + seed);
      const k = Math.floor(q * n), a = 0.45 + 0.9 * hash(seed, k, 5);
      h += amp * a * (crisp ? 1.2 * (1 - ridge(q * n + 0.5)) : ridge(q * n)) * (grow ? grow(u, v) : 1);
    }
    return h;
  };
}

/** A flat strap `w` wide and `t` thick through the knots; with `body` it lies on it. `up` = its face where it hangs free. */
export function strapOn(pts, { w = 0.05, t = 0.012, body = null, up = null, n = 0, lift = 0 } = {}) {
  let line = spline(pts, n || (pts.length - 1) * 8);
  const fit = (p) => { if (!body) return p; let q = p; for (let k = 0; k < 8; k++) { const d = body(...q) - t / 2 - lift; if (!(Math.abs(d) > 1e-4)) break; q = V.mad(q, normalAt(body, q, 4e-3), -d); } return q; };
  if (body) { line = line.map(fit); for (let k = 0; k < 2; k++) line = line.map((p, i) => (i && i < line.length - 1 ? p.map((v, c) => 0.5 * v + 0.25 * (line[i - 1][c] + line[i + 1][c])) : p)); }
  const m = line.length, pos = [], half = [], idx = [];
  let last = null;
  for (let i = 0; i < m; i++) {
    const d = V.norm(V.sub(line[Math.min(m - 1, i + 1)], line[Math.max(0, i - 1)]));
    let nr = body ? normalAt(body, line[i], 6e-3) : typeof up === 'function' ? up(i / (m - 1)) : up || last || [0, 1, 0.01];
    nr = V.norm(V.mad(nr, d, -V.dot(nr, d))); last = nr;
    const s = V.cross(nr, d);
    for (const e of [-1, 0, 1]) { pos.push(...V.mad(line[i], s, e * (w / 2 - t / 2))); half.push(t / 2); }
    if (i) { const a = (i - 1) * 3, b = i * 3; for (const k of [0, 1]) idx.push(a + k, a + k + 1, b + k, a + k + 1, b + k + 1, b + k); }
  }
  const f = shell(Float64Array.from(pos), idx, half);
  f.line = line;
  return f;
}

/**
 * Cloth drawn tight round a limb: `body` grown by `t` metres between two cuts across the line a..b (`from`, `to` in parts of it),
 * inside `r` metres of the line; `tilt` leans the cuts (a vector added to the axis for each).
 */
export function sleeve(body, a, b, { t = 0.018, from = 0, to = 1, r = 0.25, tiltA = [0, 0, 0], tiltB = [0, 0, 0], k = 0.004 } = {}) {
  const d = V.sub(b, a), ax = V.norm(d);
  const reg = intersect(intersect(cone(V.mad(a, d, from - 0.3), V.mad(a, d, to + 0.3), r, r), plane(V.mad(a, d, to), V.norm(V.add(ax, tiltB))), k), plane(V.mad(a, d, from), V.norm(V.add(V.mul(ax, -1), tiltA))), k);
  return intersect(offset(body, t), reg, k);
}
