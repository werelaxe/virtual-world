/**
 * What lies on the clay and is thinner than its cells: cloth in deep folds, locks of hair, fur, straps. Drawn as
 * meshes of their own straight into the Geo; they find the body through the field of the clay (`C.at`, `C.snap`).
 */
import { grid, chainAt, Finish } from '../../kit/figure/mesh.js';
import { add, sub, mul, madd, dot, cross, len, norm, clamp, smooth, mix, prng, noise3 } from './clay.js';

/** The value at `v` (0..1) across the guide paths `G` and `u` (0..1) along them (smooth both ways). */
export function across(G, v, u) {
  const n = G.length;
  const x = clamp(v, 0, 1) * (n - 1), i = Math.min(n - 2, Math.floor(x)), t = x - i;
  const q = (j) => {
    const e = G[clamp(j, 0, n - 1)];
    return chainAt(e, clamp(u, 0, 1) * (e.length - 1)).p;
  };
  const p1 = q(i), p2 = q(i + 1), p0 = i > 0 ? q(i - 1) : sub(mul(p1, 2), p2), p3 = i + 2 < n ? q(i + 2) : sub(mul(p2, 2), p1);
  return [0, 1, 2].map((k) => 0.5 * (2 * p1[k] + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t * t + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t * t * t));
}

/**
 * Cloth in folds between guide paths: every guide runs along the folds, from where the cloth is held to its hem;
 * the guides stand side by side across it.
 * @param {import('../../kit/geo.js').Geo} g
 * @param {Finish} F
 * @param {import('./clay.js').Clay|null} C what it lies on (it is pushed out of it)
 * @param {number[][][]} G the guides
 * @param {Object} o `n` folds, `depth` (m) of the folds, `th` (m) thickness of the cloth, `back` a point behind the
 *   cloth (its outer side turns away from it), `rows`, `cols` (per fold), `out` (m) off the clay, `top` 0..1 how deep
 *   the folds are where it is held, `lean` 0..1 how far the crests hang over the hollows, `wander` how the folds run
 *   across, `born` 0..1 the share of folds that begin on the way, `env(v, u)` a factor on the depth, `soft` the
 *   exponent of the crests (1 = round, 0.6 = full pipes, 1.6 = sharp ridges), `seed`, `swell` (m) a slow billow,
 *   `single`: draw only the outer side and the hem (cloth whose back is never seen: half the triangles),
 *   `zig` 0..1 how far the hem runs up and down over the folds, `hem(v)` the length of the cloth at `v` (0..1 of the guide), `roll` how thick the hem is (times `th`)
 */
export function cloth(g, F, C, G, o) {
  const rnd = prng((o.seed || 1) * 131 + 17);
  const n = Math.max(2, Math.round(o.n || 8)), q = o.cols || (g.near ? 8 : 3), m = o.rows || (g.near ? 22 : 7);
  const depth = o.depth, th = o.th || 0.012;
  const w = [], cum = [0];
  for (let j = 0; j < n; j++) w.push(0.55 + 0.9 * rnd());
  const sum = w.reduce((a, b) => a + b, 0);
  for (let j = 0; j < n; j++) cum.push(cum[j] + w[j] / sum);
  const fold = [];
  for (let j = 0; j < n; j++) fold.push({ a: 0.6 + 0.65 * rnd(), from: rnd() < (o.born === undefined ? 0.4 : o.born) ? 0.12 + 0.4 * rnd() : -1, to: rnd() < 0.2 ? 0.6 + 0.3 * rnd() : 2, l: (rnd() - 0.35) * 0.9, ph: rnd() * 6.28 });
  const top = o.top === undefined ? 0.35 : o.top, lean = o.lean === undefined ? 0.6 : o.lean, soft = o.soft || 0.85;
  const wan = (o.wander === undefined ? 0.5 : o.wander) / n;
  const ph = rnd() * 6.28, ph2 = rnd() * 6.28;
  const K = n * q;
  // the smooth sheet first, pushed out of the body
  const base = [], nor = [];
  let sgn = 1;
  {
    const c = across(G, 0.5, 0.5), nn = cross(sub(across(G, 0.55, 0.5), across(G, 0.45, 0.5)), sub(across(G, 0.5, 0.55), across(G, 0.5, 0.45)));
    if (o.back && dot(nn, sub(c, o.back)) < 0) sgn = -1;
    if (o.flip) sgn = -sgn;
  }
  for (let i = 0; i <= m; i++) {
    const row = [];
    for (let c = 0; c <= K; c++) {
      const j = Math.min(n - 1, Math.floor(c / q)), x = (c - j * q) / q;
      const v0 = cum[j] + (cum[j + 1] - cum[j]) * x;
      // the hem of cloth in pipes runs up and down in a zigzag
      const zg = o.zig ? 1 - o.zig * (0.6 + 0.4 * ((j * 7) % 3)) * (j % 2 ? x : 1 - x) : 1;
      const U = (i / m) * (o.hem ? o.hem(v0) : 1) * zg;
      const v = clamp(v0 + 4 * v0 * (1 - v0) * wan * (Math.sin(U * 2.6 + v0 * 5 + ph) - Math.sin(v0 * 5 + ph)) * smooth(0, 0.5, U), 0, 1);
      let p = across(G, v, U);
      if (o.swell) p = add(p, mul(norm(sub(p, o.back || [0, 0, 0])), o.swell * Math.sin(U * Math.PI) * Math.sin(v * 7 + ph2)));
      row.push(p);
    }
    base.push(row);
  }
  if (C) for (const row of base) for (let c = 0; c <= K; c++) {
    let p = row[c];
    const want = (o.out || 0) + th;
    for (let it = 0; it < 3; it++) {
      const d = C.at(p[0], p[1], p[2]);
      if (d >= want - 0.002) break;
      const nn = C.normal(p, 0.03);
      p = madd(p, nn, clamp(want - d, 0, 0.35));
    }
    row[c] = p;
  }
  // the pushed sheet is smoothed once, so that the cloth spans the hollows of the body
  for (let pass = 0; pass < (o.span === undefined ? 1 : o.span); pass++) {
    const src = base.map((r) => r.slice());
    for (let i = 1; i < m; i++) for (let c = 1; c < K; c++) {
      const a = [0, 1, 2].map((k) => (src[i - 1][c][k] + src[i + 1][c][k] + src[i][c - 1][k] + src[i][c + 1][k]) / 4);
      base[i][c] = [0, 1, 2].map((k) => mix(src[i][c][k], a[k], 0.6));
    }
  }
  for (let i = 0; i <= m; i++) {
    const nr = [];
    for (let c = 0; c <= K; c++) {
      const dv = sub(base[i][Math.min(K, c + 1)], base[i][Math.max(0, c - 1)]), du = sub(base[Math.min(m, i + 1)][c], base[Math.max(0, i - 1)][c]);
      const nn = cross(dv, du);
      nr.push(len(nn) < 1e-12 ? [0, 1, 0] : mul(norm(nn), sgn));
    }
    nor.push(nr);
  }
  const rows = [], cav = [];
  const outer = [], inner = [], cv = [];
  for (let i = 0; i <= m; i++) {
    const a = [], b = [], cc = [];
    const U = i / m;
    for (let c = 0; c <= K; c++) {
      const j = Math.min(n - 1, Math.floor(c / q)), x = ((c - j * q) / q) * 2 - 1, f = fold[j];
      const p = base[i][c], N = nor[i][c];
      const dv = sub(base[i][Math.min(K, c + 1)], base[i][Math.max(0, c - 1)]);
      const T = norm(dv, [1, 0, 0]);
      const wid = (len(sub(base[i][Math.min(K, (j + 1) * q)], base[i][j * q])) || 0.01) / 2;
      let am = depth * f.a * mix(top, 1, smooth(0, 0.5, U)) * (o.env ? o.env(c / K, U) : 1);
      if (f.from >= 0) am *= smooth(f.from, f.from + 0.35, U);
      if (f.to < 1) am *= 1 - 0.8 * smooth(f.to, Math.min(1, f.to + 0.3), U);
      am = Math.min(am, wid * 1.7);
      const cs = Math.cos((x * Math.PI) / 2);
      const h = Math.pow(Math.max(0, cs), soft) * (1 + 0.12 * Math.sin(U * 6 + f.ph));
      const ov = lean * Math.min(1, am / (wid + 1e-6)) * wid * (0.42 * Math.sin(Math.PI * x) + 0.55 * f.l * Math.max(0, cs));
      const nz = (noise3(p[0] * 5 + 3, p[1] * 5, p[2] * 5) - 0.5) * depth * 0.22;
      a.push(madd(madd(p, N, h * am + nz), T, ov));
      b.push(madd(madd(p, N, h * am * 0.92 + nz - th), T, ov * 0.96));
      cc.push(clamp((1 - h) * 0.85 * Math.min(1, am / (0.35 * wid + 1e-6)), 0, 0.95));
    }
    outer.push(a);
    inner.push(b);
    cv.push(cc);
  }
  const rl = o.roll === undefined ? 1.25 : o.roll;
  for (let i = 0; i <= m; i++) {
    const row = [], cr = [];
    const fat = i === m ? rl : 1;
    for (let c = 0; c <= K; c++) {
      row.push(fat === 1 ? outer[i][c] : madd(outer[i][c], nor[i][c], (fat - 1) * th));
      cr.push(cv[i][c]);
    }
    for (let c = K; c >= 0; c--) {
      row.push(inner[i][c]);
      cr.push(0.75);
    }
    rows.push(row);
    cav.push(cr);
  }
  // the hem and the upper edge are closed
  const close = (i) => {
    const row = [], cr = [];
    const dir = i === 0 ? -1 : 1;
    for (let c = 0; c <= K; c++) row.push(0);
    for (let c = 0; c <= K; c++) {
      const t = norm(sub(outer[i][c], outer[i - dir][c]));
      row[c] = madd(mul(add(outer[i][c], inner[i][c]), 0.5), t, th * 0.55);
    }
    for (let c = K; c >= 0; c--) row.push(row[c]);
    for (let c = 0; c < row.length; c++) cr.push(0.3);
    return [row, cr];
  };
  if (o.single) {
    const inn = (i) => [inner[i].map((p, c) => madd(p, nor[i][c], -th)), inner[i].map(() => 0.8)];
    const [q1, d1] = inn(m), [q0, d0] = inn(0), half = (a) => a.map((e) => e.slice(0, K + 1));
    grid(g, F, [q0, ...half(rows), q1], { closed: false, flip: sgn < 0, cav: [d0, ...half(cav), d1] });
    return { outer, nor, n: K, m, flip: sgn < 0 };
  }
  const [h1, c1] = close(m), [h0, c0] = close(0);
  grid(g, F, [h0, ...rows, h1], { closed: true, flip: sgn < 0, cav: [c0, ...cav, c1] });
  return { outer, nor, n: K, m, flip: sgn < 0 };
}

/**
 * A lock of hair (a tuft of fur) along `path` (metres): flat, carved into strands, pointed: `w` half width and `th`
 * half thickness at its fullest, `o.up` its outer side (a vector or a function of 0..1), `o.root` 0..1 the width at the
 * root, `o.tip` 0..1 at the end, `o.rows`, `o.seg`, `o.ridges` (3), `o.cut` depth of the grooves (0.4), `o.full` where
 * it is widest (0..1).
 */
export function lockMesh(g, F, path, w, th, o = {}) {
  const near = g.near;
  const m = o.rows || (near ? 9 : 4), S = o.seg || (near ? 10 : 5);
  const rg = o.ridges === undefined ? 3 : o.ridges, cut = o.cut === undefined ? 0.45 : o.cut, full = o.full === undefined ? 0.35 : o.full;
  const root = o.root === undefined ? 0.7 : o.root, tip = o.tip === undefined ? 0.06 : o.tip;
  const rows = [], cav = [];
  let prev = null;
  const L = path.length - 1;
  for (let i = 0; i <= m; i++) {
    const t = i / m;
    const e = chainAt(path, t * L);
    const up0 = typeof o.up === 'function' ? o.up(t) : o.up || prev || [0, 1, 0];
    const B = norm(madd(up0, e.t, -dot(up0, e.t)), prev || [0, 1, 0]);
    prev = B;
    const A = cross(e.t, B);
    const s = t < full ? mix(root, 1, Math.sin((t / full) * Math.PI * 0.5)) : mix(1, tip, Math.pow((t - full) / (1 - full), 1.7));
    const row = [], cr = [];
    for (let j = 0; j < S; j++) {
      const a = (j / S) * Math.PI * 2;
      const x = Math.sin(a), z = Math.cos(a);
      const r = near && rg ? 0.5 + 0.5 * Math.cos(x * Math.PI * (rg - 1) + (o.ph || 0)) : 1;
      const zz = z > 0 ? z * (1 - cut * (1 - r)) : z * 0.8;
      row.push(madd(madd(e.p, A, x * w * s), B, zz * th * (0.35 + 0.65 * s)));
      cr.push(z > 0.05 ? (1 - r) * 0.7 : 0.55);
    }
    rows.push(row);
    cav.push(cr);
  }
  const c0 = path[0], c1 = path[L];
  rows.unshift(new Array(S).fill(c0));
  rows.push(new Array(S).fill(c1));
  cav.unshift(new Array(S).fill(0.6));
  cav.push(new Array(S).fill(0.1));
  // A = t x B: columns turn from B towards A, rows run along t: B x ... the outside is on the left of the walk
  grid(g, F, rows, { closed: true, flip: false, cav });
}

/**
 * Fur: tufts on the clay at the points `P`, combed along `dir(p)`: `l` length, `w` half width, `th` thickness (m);
 * `o.lift`: how far the tips stand off (a share of `l`), `o.hang`: 0..1 how freely the tips hang instead of lying on
 * the body, `o.spread` how much they stray (0.9), `o.seed`.
 */
export function furMesh(g, F, C, P, dir, l, w, th, o = {}) {
  const rnd = prng((o.seed || 1) * 53 + 3);
  for (const p0 of P) {
    const p = C.snap(p0, 0, 3), N = C.normal(p, 0.03);
    let d = dir(p);
    d = norm(madd(d, N, -dot(d, N)));
    const s = cross(N, d);
    d = norm(madd(d, s, (rnd() - 0.5) * (o.spread === undefined ? 0.7 : o.spread)));
    const ll = l * (0.7 + 0.6 * rnd()), cu = (rnd() - 0.5) * 0.45, ww = w * (0.8 + 0.4 * rnd());
    const pts = [];
    for (let i = 0; i <= 4; i++) {
      const t = i / 4;
      let c = madd(madd(p, d, ll * (t - 0.12)), s, cu * ll * t * t);
      const e = C.at(c[0], c[1], c[2]);
      c = madd(c, N, e < 0 ? -e : -e * (1 - (o.hang || 0) * smooth(0.2, 0.9, t)));
      pts.push(madd(c, N, th * 0.5 + (o.lift === undefined ? 0.1 : o.lift) * l * t * t - (i === 0 ? th * 0.7 : 0)));
    }
    lockMesh(g, F, pts, ww, th, { up: N, rows: g.near ? 4 : 3, seg: g.near ? 6 : 4, ridges: 2, cut: 0.5, root: 0.45, full: 0.35, tip: 0.05, ph: rnd() * 2 });
  }
}

/**
 * A strap along the way points `path` (metres): laid on the clay (`o.free`: as given), `w` wide, `th` thick, its edges
 * rounded, a groove along the middle when `o.groove`; `o.sink` 0..1 the part at its end that goes down into the clay. Returns its points.
 */
export function strap(g, F, C, path, w, th, o = {}) {
  const n = o.n || (g.near ? Math.max(8, 5 * path.length) : 2 * path.length);
  const pts = [], nr = [];
  for (let i = 0; i <= n; i++) {
    const p = chainAt(path, (i / n) * (path.length - 1)).p;
    if (o.free || !C) {
      pts.push(p);
      nr.push(o.up || [0, 1, 0]);
    } else {
      const q = C.snap(p, o.off || 0, 4);
      nr.push(C.normal(q, Math.max(0.01, w * 0.5)));
      const e = o.sink ? smooth(1 - o.sink, 1, i / n) : 0;
      pts.push(e ? madd(q, nr[i], -4 * th * e) : q);
    }
  }
  const rows = [], cav = [];
  for (let i = 0; i <= n; i++) {
    const t = norm(sub(pts[Math.min(n, i + 1)], pts[Math.max(0, i - 1)]));
    const N = norm(madd(nr[i], t, -dot(nr[i], t)), [0, 1, 0]), s = cross(t, N);
    const at = (a, b) => madd(madd(pts[i], s, a * w), N, b * th);
    const gr = o.groove ? 0.55 : 1;
    rows.push(o.free
      ? [at(-0.5, -0.5), at(-0.5, 0.5), at(-0.25, 1), at(0.25, 1), at(0.5, 0.5), at(0.5, -0.5), at(0.25, -1), at(-0.25, -1)]
      : [at(-0.55, -0.8), at(-0.5, 0.75), at(-0.3, 1), at(0, gr), at(0.3, 1), at(0.5, 0.75), at(0.55, -0.8)]);
    cav.push(o.free ? [0.1, 0.1, 0, 0, 0.1, 0.1, 0.2, 0.2] : [0.7, 0.12, 0, o.groove ? 0.5 : 0, 0, 0.12, 0.7]);
  }
  grid(g, F, rows, { closed: !!o.free, flip: false, cav });
  return pts;
}

/** A finish for the current material, `H` the height of the figure (the scale of the weathering). */
export const finishOf = (g, H) => new Finish(g, H, true);
