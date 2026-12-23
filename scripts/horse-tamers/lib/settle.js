/**
 * Cloth that is hung up and left to fall: a net of points with the true length of the stuff between them, held where it is caught, drawn
 * down by its weight, stopped by the bodies and the ground. Drawn folds (`sheet` with `fold`) run beside one another like boards; stuff
 * that was gathered and let go breaks, joins its folds and changes their direction by itself. Always the same result for the same input.
 */
import { V, spline, hash, noise3 } from './sdf.js';
import { normalAt } from './clay.js';

/**
 * @param {number[][][]} rows the net the stuff is hung on before it falls: rows across the cloth (u), one after another down it (v), knots [x, y, z]
 * @param {object} o
 * @param {number|((v: number) => number)} [o.full] width of the stuff over the width it is hung on: what is too much is laid in `pleats` at first
 * @param {number} [o.pleats] how many @param {number} [o.side] 1 or -1, the way they rise @param {number} [o.long] length of the stuff over the length of the net
 * @param {(u: number, v: number) => number} [o.lay] height of the folds it is laid in, metres, in place of `full` and `pleats`: the stuff is as wide as that takes
 * @param {(u: number, v: number) => boolean} [o.pin] where it is held @param {Function} [o.body] field it falls on @param {number} [o.gap] metres kept from it (the middle of the cloth)
 * @param {number} [o.ground] height it cannot fall below @param {number} [o.steps] @param {number} [o.stiff] 0..1 how much it dislikes a sharp fold
 * @param {number} [o.grip] 0..1 friction on the body @param {number[]} [o.wind] steady push, parts of its weight @param {number} [o.reach] how far apart two points of a fold are kept
 * @returns {number[][][]} the rows of the fallen cloth, for `sheet`
 */
export function settle(rows, { nu = 44, nv = 60, full = 1, pleats = 6, side = 1, long = 1, pin = (u, v) => v === 0, body = null, gap = 0.014, ground = null, steps = 260, stiff = 0.35, grip = 0.5, wind = [0, 0, 0], seed = 1, damp = 0.965, wander = 0.08, lay = null } = {}) {
  const W = nu + 1, H = nv + 1, n = W * H, P = new Float64Array(n * 3), Q = new Float64Array(n * 3), held = new Uint8Array(n);
  const across = rows.map((r) => spline(r, nu)), base = new Array(n);
  for (let i = 0; i <= nu; i++) { const col = spline(across.map((r) => r[i]), nv); for (let j = 0; j <= nv; j++) base[j * W + i] = col[j]; }
  const F = typeof full === 'function' ? full : () => full, width = new Float64Array(H);
  for (let j = 0; j < H; j++) {
    // the pleats of this row: a wave whose length is that of the stuff, its points as far apart as in the cloth
    const v = j / nv, line = [], at = (s) => { const x = Math.min(nu - 1e-6, s * nu), i = Math.floor(x); return V.lerp(base[j * W + i], base[j * W + i + 1], x - i); };
    const up = Math.max(0, j - 1), dn = Math.min(nv, j + 1), nr = (s) => { const i = Math.min(nu - 1, Math.floor(s * nu)); return V.mul(V.norm(V.cross(V.sub(base[j * W + i + 1], base[j * W + i]), V.sub(base[dn * W + i], base[up * W + i]))), side); };
    const ph = (s) => pleats * (s + wander * Math.sin(6.28 * 1.7 * s + seed) + 0.5 * wander * noise3(s * 5, v * 1.5, seed));
    let L0 = 0; for (let i = 0; i < nu; i++) L0 += V.dist(base[j * W + i], base[j * W + i + 1]);
    width[j] = L0 * F(v);
    const M = nu * 8, make = (A) => { line.length = 0; for (let k = 0; k <= M; k++) { const s = k / M, e = Math.min(1, Math.min(s, 1 - s) * pleats * 2); line.push(V.mad(at(s), nr(s), lay ? lay(s, v) : A * e * (0.5 - 0.5 * Math.cos(6.2832 * ph(s))) * (0.7 + 0.6 * hash(seed, Math.floor(ph(s)), 3)))); } let l = 0; for (let k = 0; k < M; k++) l += V.dist(line[k], line[k + 1]); return l; };
    let lo = 0, hi = 0.5;
    if (!lay) for (let k = 0; k < 18; k++) { const m = (lo + hi) / 2; if (make(m) < width[j]) lo = m; else hi = m; }
    const total = make(lo);
    if (lay) width[j] = total;
    let run = 0, k = 0;
    for (let i = 0; i <= nu; i++) {
      const want = total * i / nu;
      while (k < M - 1 && run + V.dist(line[k], line[k + 1]) < want) { run += V.dist(line[k], line[k + 1]); k++; }
      const d = V.dist(line[k], line[k + 1]) || 1, p = V.lerp(line[k], line[k + 1], Math.min(1, (want - run) / d));
      P.set(p, (j * W + i) * 3);
      held[j * W + i] = pin(i / nu, v) ? 1 : 0;
    }
  }
  Q.set(P);
  // what is tied to what, and how far apart it is in the stuff
  const A = [], B = [], R = [], K = [];
  const tie = (a, b, r, k) => { A.push(a); B.push(b); R.push(r); K.push(k); };
  const down = Array.from({ length: nv }, (_, j) => { let s = 0; for (let i = 0; i <= nu; i++) s += V.dist(base[j * W + i], base[(j + 1) * W + i]); return long * s / W; });
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const o = j * W + i, du = width[j] / nu;
    if (i < nu) tie(o, o + 1, du, 1);
    if (j < nv) tie(o, o + W, down[j], 1);
    if (i < nu && j < nv) { const g = Math.hypot(du, down[j]); tie(o, o + W + 1, g, 0.5); tie(o + 1, o + W, g, 0.5); }
    if (i + 2 <= nu) tie(o, o + 2, du * 2, -stiff);
    if (i + 4 <= nu) tie(o, o + 4, du * 4 * 0.62, -stiff * 0.7);
    if (j + 2 <= nv) tie(o, o + 2 * W, down[j] * 2, -stiff);
    if (j + 5 <= nv) tie(o, o + 5 * W, down[j] * 5 * 0.8, -stiff * 0.6);
  }
  const m = A.length, cells = new Map(), near = (x, y, z) => { // the part of the body close by, found once for every 20 cm
    if (!body.local) return body;
    const k = `${Math.floor(x * 5)},${Math.floor(y * 5)},${Math.floor(z * 5)}`;
    let f = cells.get(k);
    if (!f) cells.set(k, f = body.local([(Math.floor(x * 5) + 0.5) / 5, (Math.floor(y * 5) + 0.5) / 5, (Math.floor(z * 5) + 0.5) / 5], 0.24));
    return f;
  };
  const bb = body?.b, g = 9.81 / 3600;
  for (let s = 0; s < steps; s++) {
    const calm = s > steps * 0.75 ? 0.9 : damp;
    for (let i = 0; i < n; i++) {
      if (held[i]) continue;
      for (let c = 0; c < 3; c++) { const o = i * 3 + c, v = (P[o] - Q[o]) * calm; Q[o] = P[o]; P[o] += Math.max(-0.03, Math.min(0.03, v)) + g * (wind[c] - (c === 1 ? 1 : 0)); }
    }
    for (let it = 0; it < 7; it++) for (let q = 0; q < m; q++) {
      const e = it & 1 ? m - 1 - q : q, a = A[e] * 3, b = B[e] * 3, dx = P[b] - P[a], dy = P[b + 1] - P[a + 1], dz = P[b + 2] - P[a + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-9;
      let k = K[e];
      if (k < 0) { if (d >= R[e]) continue; k = -k; }                                // a fold: only pushed apart
      const wa = held[A[e]] ? 0 : 1, wb = held[B[e]] ? 0 : 1; if (!(wa + wb)) continue;
      const f = k * (d - R[e]) / d / (wa + wb);
      P[a] += dx * f * wa; P[a + 1] += dy * f * wa; P[a + 2] += dz * f * wa;
      P[b] -= dx * f * wb; P[b + 1] -= dy * f * wb; P[b + 2] -= dz * f * wb;
    }
    for (let i = 0; i < n; i++) {
      if (held[i]) continue;
      const o = i * 3, x = P[o], y = P[o + 1], z = P[o + 2];
      let hit = 0;
      if (body && x > bb[0] - gap && x < bb[3] + gap && y > bb[1] - gap && y < bb[4] + gap && z > bb[2] - gap && z < bb[5] + gap) {
        const f = near(x, y, z), d = f(x, y, z) - gap;
        if (d < 0) { const nr = normalAt(f, [x, y, z], 4e-3); if (V.len(nr) > 0.5) { for (let c = 0; c < 3; c++) P[o + c] -= nr[c] * Math.max(d, -0.03); hit = 1; } }
      }
      if (ground != null && P[o + 1] < ground) { P[o + 1] = ground; hit = 1; }
      if (hit) for (let c = 0; c < 3; c++) Q[o + c] += (P[o + c] - Q[o + c]) * grip;
    }
  }
  return Array.from({ length: H }, (_, j) => Array.from({ length: W }, (_, i) => [P[(j * W + i) * 3], P[(j * W + i) * 3 + 1], P[(j * W + i) * 3 + 2]]));
}
