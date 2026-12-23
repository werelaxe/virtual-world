/**
 * What lies on the clay and is thinner than a muscle: cloth in deep folds, locks of hair, fur, straps. Drawn as closed
 * meshes into a bench (soup.js), fine enough that no facet shows, and melted into the clay when the group is cast; they
 * find the body through the field of the clay (`C.at`, `C.snap`).
 */
import { grid, chainAt, Finish } from '../../../src/world/landmark/kit/figure/mesh.js';
import { part } from './soup.js';
import { add, sub, mul, madd, dot, cross, len, norm, clamp, smooth, mix, prng, noise3 } from './clay.js';

/** How wide the seam is where a part runs into the clay (metres). */
const MELT = 0.004, HOLLOW = 0.22, LAID = 0.016;

const middle = (r) => { const c = [0, 0, 0]; for (const p of r) for (let k = 0; k < 3; k++) c[k] += p[k] / r.length; return c; };

/**
 * A closed body from rings of points `P[i][j]` (open ends are capped), as one part. `o.flip` as for `grid` of the figure
 * kit, `o.k` the width of its seam, `o.pn` see `part`.
 */
export function body(g, F, P, o = {}) {
  part(g, o.k === undefined ? MELT : o.k, () => {
    const n = P[0].length;
    grid(g, F, [new Array(n).fill(middle(P[0])), ...P, new Array(n).fill(middle(P[P.length - 1]))], { closed: true, flip: !!o.flip });
  }, { pn: o.pn });
}

/** A slab: the open patch `P[i][j]` given a thickness, `th` (m) behind it; `N(i, j)` the way out of its face. */
export function slab(g, F, P, N, th, o = {}) {
  const rows = P.map((r, i) => [...r, ...r.map((p, j) => madd(p, N(i, j), -th)).reverse()]);
  body(g, F, rows, o);
}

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

/** Smooth value of a table of points at the fractional place (i, c). */
function between(A, i, c) {
  const M = A.length - 1, K = A[0].length - 1, i0 = Math.min(M - 1, Math.max(0, Math.floor(i))), c0 = Math.min(K - 1, Math.max(0, Math.floor(c))), u = i - i0, v = c - c0;
  const w = (t) => [(-t + 2 * t * t - t * t * t) / 2, (2 - 5 * t * t + 3 * t * t * t) / 2, (t + 4 * t * t - 3 * t * t * t) / 2, (-t * t + t * t * t) / 2], a = w(u), b = w(v), r = [0, 0, 0];
  const get = (p, q) => { // past the edge the table goes on straight
    const p1 = clamp(p, 0, M), q1 = clamp(q, 0, K), e = A[p1][q1];
    if (p === p1 && q === q1) return e;
    const f = A[p < 0 ? 1 : p > M ? M - 1 : p][q < 0 ? 1 : q > K ? K - 1 : q];
    return [2 * e[0] - f[0], 2 * e[1] - f[1], 2 * e[2] - f[2]];
  };
  for (let m = 0; m < 4; m++) for (let n = 0; n < 4; n++) { const e = get(i0 + m - 1, c0 + n - 1), k = a[m] * b[n]; r[0] += k * e[0]; r[1] += k * e[1]; r[2] += k * e[2]; }
  return r;
}

/**
 * Cloth in folds between guide paths: every guide runs along the folds, from where the cloth is held to its hem;
 * the guides stand side by side across it.
 * @param {import('../../../src/world/landmark/kit/geo.js').Geo} g
 * @param {Finish} F
 * @param {import('./clay.js').Clay|null} C what it lies on (it is pushed out of it)
 * @param {number[][][]} G the guides
 * @param {Object} o `n` folds, `depth` (m) of the folds, `th` (m) thickness of the cloth, `back` a point behind the
 *   cloth (its outer side turns away from it), `out` (m) off the clay, `top` 0..1 how deep the folds are where it is
 *   held, `lean` 0..1 how far the crests hang over the hollows, `wander` how the folds run across, `born` 0..1 the share
 *   of folds that begin on the way, `env(v, u)` a factor on the depth, `soft` the exponent of the crests (1 = round,
 *   0.6 = full pipes, 1.6 = sharp ridges), `seed`, `swell` (m) a slow billow, `zig` 0..1 how far the hem runs up and down
 *   over the folds, `hem(v)` the length of the cloth at `v` (0..1 of the guide), `roll` how thick the hem is (times `th`),
 *   `span` how often the sheet is drawn taut over the hollows of the body (2), `keep` how near the clay it may come at its
 *   edges: `keep(v, u)` 0..1 presses it down on the body there (a hem that lies, not one that gapes)
 * @returns {{outer: number[][][], nor: number[][][], n: number, m: number}} the outer side of the sheet, row by row
 */
export function cloth(g, F, C, G, o) {
  const rnd = prng((o.seed || 1) * 131 + 17);
  const n = Math.max(2, Math.round(o.n || 8)), q0 = 4, m0 = 30;
  const depth = o.depth, th = o.th || 0.012, deep = Math.max(th, 1.8 * g.fine);
  const w = [], cum = [0];
  for (let j = 0; j < n; j++) w.push(0.55 + 0.9 * rnd());
  const sum = w.reduce((a, b) => a + b, 0);
  for (let j = 0; j < n; j++) cum.push(cum[j] + w[j] / sum);
  const fold = [];
  for (let j = 0; j < n; j++) fold.push({ a: 0.6 + 0.65 * rnd(), from: rnd() < (o.born === undefined ? 0.4 : o.born) ? 0.12 + 0.4 * rnd() : -1, to: rnd() < 0.2 ? 0.6 + 0.3 * rnd() : 2, l: (rnd() - 0.35) * 0.9, ph: rnd() * 6.28 });
  const top = o.top === undefined ? 0.35 : o.top, lean = o.lean === undefined ? 0.6 : o.lean, soft = o.soft || 0.85;
  const wan = (o.wander === undefined ? 0.5 : o.wander) / n;
  const ph = rnd() * 6.28, ph2 = rnd() * 6.28;
  // the smooth sheet first, pushed out of the body: a coarse table, read smoothly afterwards
  const K0 = n * q0, base = [], nor = [];
  let sgn = 1;
  {
    const c = across(G, 0.5, 0.5), nn = cross(sub(across(G, 0.55, 0.5), across(G, 0.45, 0.5)), sub(across(G, 0.5, 0.55), across(G, 0.5, 0.45)));
    if (o.back && dot(nn, sub(c, o.back)) < 0) sgn = -1;
    if (o.flip) sgn = -sgn;
  }
  for (let i = 0; i <= m0; i++) {
    const row = [];
    for (let c = 0; c <= K0; c++) {
      const j = Math.min(n - 1, Math.floor(c / q0)), x = (c - j * q0) / q0, v0 = cum[j] + (cum[j + 1] - cum[j]) * x;
      const zg = o.zig ? 1 - o.zig * (0.6 + 0.4 * ((j * 7) % 3)) * (j % 2 ? x : 1 - x) : 1; // the hem of cloth in pipes runs up and down
      const U = (i / m0) * (o.hem ? o.hem(v0) : 1) * zg;
      const v = clamp(v0 + 4 * v0 * (1 - v0) * wan * (Math.sin(U * 2.6 + v0 * 5 + ph) - Math.sin(v0 * 5 + ph)) * smooth(0, 0.5, U), 0, 1);
      let p = across(G, v, U);
      if (o.swell) p = add(p, mul(norm(sub(p, o.back || [0, 0, 0])), o.swell * Math.sin(U * Math.PI) * Math.sin(v * 7 + ph2)));
      row.push(p);
    }
    base.push(row);
  }
  const push = () => {
    if (!C) return;
    const want = (o.out || 0) + th;
    for (let i = 0; i <= m0; i++) for (let c = 0; c <= K0; c++) {
      let p = base[i][c];
      const kp = o.keep ? o.keep(c / K0, i / m0) : 0;
      for (let it = 0; it < 3; it++) {
        const d = C.at(p[0], p[1], p[2]);
        if (d >= want - 0.002 && !(kp > 0 && d > want + 0.004)) break;
        p = madd(p, C.normal(p, 0.03), d < want ? clamp(want - d, 0, 0.35) : -clamp((d - want) * kp, 0, 0.35));
      }
      base[i][c] = p;
    }
  };
  push();
  // the pushed sheet is drawn taut, so that the cloth spans the hollows of the body
  for (let pass = 0; pass < (o.span === undefined ? 2 : o.span); pass++) {
    const src = base.map((r) => r.slice());
    for (let i = 1; i < m0; i++) for (let c = 1; c < K0; c++) base[i][c] = [0, 1, 2].map((k) => mix(src[i][c][k], (src[i - 1][c][k] + src[i + 1][c][k] + src[i][c - 1][k] + src[i][c + 1][k]) / 4, 0.6));
  }
  for (let i = 0; i <= m0; i++) {
    const nr = [];
    for (let c = 0; c <= K0; c++) {
      const nn = cross(sub(base[i][Math.min(K0, c + 1)], base[i][Math.max(0, c - 1)]), sub(base[Math.min(m0, i + 1)][c], base[Math.max(0, i - 1)][c]));
      nr.push(len(nn) < 1e-12 ? [0, 1, 0] : mul(norm(nn), sgn));
    }
    nor.push(nr);
  }
  // the folds on it
  let wide = 0, long = 0;
  for (let c = 0; c < K0; c++) wide += len(sub(base[m0 >> 1][c + 1], base[m0 >> 1][c]));
  for (let i = 0; i < m0; i++) long += len(sub(base[i + 1][K0 >> 1], base[i][K0 >> 1]));
  const q = clamp(Math.round((wide * 1.5) / n / g.fine), 8, 26), m = clamp(Math.round((long * 1.1) / g.fine), 12, 150), K = n * q, rl = o.roll === undefined ? 1.25 : o.roll;
  const outer = [], inner = [], no = [];
  for (let i = 0; i <= m; i++) {
    const a = [], b = [], nn = [], U = i / m, I = U * m0;
    for (let c = 0; c <= K; c++) {
      const j = Math.min(n - 1, Math.floor(c / q)), x = ((c - j * q) / q) * 2 - 1, f = fold[j], C0 = (c / q) * q0;
      const p = between(base, I, C0), N = norm(between(nor, I, C0)), T = norm(sub(between(base, I, Math.min(K0, C0 + 0.5)), between(base, I, Math.max(0, C0 - 0.5))), [1, 0, 0]);
      const wid = (len(sub(between(base, I, (j + 1) * q0), between(base, I, j * q0))) || 0.01) / 2;
      let am = depth * f.a * mix(top, 1, smooth(0, 0.5, U)) * (o.env ? o.env(c / K, U) : 1);
      if (f.from >= 0) am *= smooth(f.from, f.from + 0.35, U);
      if (f.to < 1) am *= 1 - 0.8 * smooth(f.to, Math.min(1, f.to + 0.3), U);
      am = Math.min(am, wid * 1.7);
      // (the hollow between two folds is round, wide enough for the cells of the cast)
      const cs = Math.max(0, Math.cos((x * Math.PI) / 2)), h = ((Math.hypot(Math.pow(cs, soft), HOLLOW) - HOLLOW) / (Math.hypot(1, HOLLOW) - HOLLOW)) * (1 + 0.12 * Math.sin(U * 6 + f.ph));
      const ov = lean * Math.min(1, am / (wid + 1e-6)) * wid * (0.25 * Math.sin(Math.PI * x) + 0.55 * f.l * cs * cs);
      const nz = (noise3(p[0] * 5 + 3, p[1] * 5, p[2] * 5) - 0.5) * depth * 0.22, fat = 1 + (rl - 1) * smooth(1 - (2.6 * th * rl) / long, 1 - (0.8 * th) / long, U);
      a.push(madd(madd(p, N, h * am + nz + (fat - 1) * th), T, ov));
      // the folds are solid but for their mouths at the hem: a steep side of a thin sheet would break up in the cast
      b.push(madd(madd(p, N, h * am * mix(0.1, 0.55, smooth(1 - 0.3 / long, 1, U)) + nz - deep * (1 + (fat - 1) * 0.5)), T, ov * 0.9));
      nn.push(N);
    }
    outer.push(a);
    inner.push(b);
    no.push(nn);
  }
  // the hem and the upper edge are round
  const edge = (i, k) => { const s = i === 0 ? 1 : -1, bend = (r) => r.map((p, c) => madd(add(mul(p, 1 - k), mul(add(outer[i][c], inner[i][c]), k / 2)), norm(sub(outer[i][c], outer[i + s][c])), th * (k === 1 ? 0.6 : 0.4))); return [...bend(outer[i]), ...bend(inner[i]).reverse()]; };
  const rows = outer.map((a, i) => [...a, ...inner[i].slice().reverse()]);
  part(g, o.melt || LAID, () => grid(g, F, [edge(0, 1), edge(0, 0.45), ...rows, edge(m, 0.45), edge(m, 1)], { closed: true, flip: sgn < 0 }));
  return { outer, nor: no, n: K, m };
}

/**
 * The embroidered border of a cloth `q`: a raised band that follows every fold, `a`..`b` metres from the hem (or, with
 * `o.side`, from its last column), between two cords, with a pattern of `o.step` (m): `o.motif(s, t)` 0..1 its height at `s`
 * along (one motif a unit) and `t` -1..1 across.
 */
export function border(g, F, q, a, b, o = {}) {
  const M = o.side ? q.n : q.m, N = o.side ? q.m : q.n, hi = o.high || 0.012, first = o.side ? 2 : 0;
  const at = (i, c) => (o.side ? q.outer[c][M - i] : q.outer[M - i][c]), nr = (i, c) => (o.side ? q.nor[c][M - i] : q.nor[M - i][c]);
  // how far every row lies from the edge, measured in each column
  const col = [];
  for (let c = first; c <= N; c++) { const d = [0]; for (let i = 1; i <= M && d[i - 1] < b * 1.5; i++) d.push(d[i - 1] + len(sub(at(i, c), at(i - 1, c)))); col.push(d); }
  const rows = [], T = 13;
  let s = 0;
  for (let c = first; c <= N; c++) {
    const d = col[c - first], ring = [], under = [];
    if (c > first) s += len(sub(at(0, c), at(0, c - 1)));
    for (let t = 0; t <= T; t++) {
      const e = mix(b, a, t / T);
      let i = 0;
      while (i < d.length - 2 && d[i + 1] < e) i++;
      const k = clamp((e - d[i]) / (d[i + 1] - d[i] || 1), 0, 1), p = add(mul(at(i, c), 1 - k), mul(at(i + 1, c), k)), n = norm(add(mul(nr(i, c), 1 - k), mul(nr(i + 1, c), k)));
      const x = (t / T) * 2 - 1, cord = Math.exp(-(((Math.abs(x) - 0.84) / 0.13) ** 2)), field = Math.abs(x) < 0.72 ? (o.motif || leaf)(s / (o.step || 0.14), x / 0.72) : 0;
      ring.push(madd(p, n, t === 0 || t === T ? -0.003 : hi * (0.3 + 0.7 * Math.max(cord, field))));
      under.push(madd(p, n, -0.012));
    }
    rows.push([...ring, ...under.reverse()]);
  }
  body(g, F, rows, { k: 0.002 });
}
/** Leaves on either side of a waving stem. */
export function leaf(s, t) {
  const y = 0.34 * Math.sin(s * Math.PI * 2), stem = Math.exp(-(((t - y) / 0.13) ** 2)), k = Math.floor(s * 2), u = s * 2 - k - 0.5, d = k % 2 ? 1 : -1;
  const l = Math.hypot((u + 0.1 * d) / 0.36, (t - 0.42 * d) / 0.4);
  return Math.max(stem, l < 1 ? Math.sqrt(1 - l * l) : 0);
}

/**
 * A lock of hair (a tuft of fur) along `path` (metres): flat, combed into strands, pointed: `w` half width and `th`
 * half thickness at its fullest, `o.up` its outer side (a vector or a function of 0..1), `o.root` 0..1 the width at the
 * root, `o.tip` 0..1 at the end, `o.ridges` (3), `o.cut` depth of the grooves (0.4), `o.full` where it is widest (0..1),
 * `o.k` the width of its seam, `o.pn` 2 = twice as smooth (a broad leaf seen close).
 */
export function lockMesh(g, F, path, w, th, o = {}) {
  let long = 0;
  for (let i = 1; i < path.length; i++) long += len(sub(path[i], path[i - 1]));
  const rg = o.ridges === undefined ? 3 : o.ridges, cut = o.cut === undefined ? 0.45 : o.cut, full = o.full === undefined ? 0.35 : o.full;
  const m = clamp(Math.round((long * 1.1) / g.fine), 8, 140), S = clamp(Math.round((4 * (w + th)) / g.fine / 2) * 2, Math.max(14, rg * 9), 48);
  const root = o.root === undefined ? 0.7 : o.root, tip = o.tip === undefined ? 0.06 : o.tip;
  const rows = [];
  let prev = null;
  const L = path.length - 1;
  const up = (t) => { // the given directions are few: read them smoothly
    if (typeof o.up !== 'function') return o.up || prev || [0, 1, 0];
    const e = t * L, i = Math.min(L - 1, Math.floor(e)), k = e - i;
    return add(mul(o.up(i / L), 1 - k), mul(o.up((i + 1) / L), k));
  };
  for (let i = 0; i <= m; i++) {
    const t = i / m, e = chainAt(path, t * L), up0 = up(t);
    const B = norm(madd(up0, e.t, -dot(up0, e.t)), prev || [0, 1, 0]);
    prev = B;
    const A = cross(e.t, B);
    const s = t < full ? mix(root, 1, Math.sin((t / full) * Math.PI * 0.5)) : mix(1, tip, Math.pow((t - full) / (1 - full), 1.7));
    const row = [];
    for (let j = 0; j < S; j++) {
      const a = (j / S) * Math.PI * 2, x = Math.sin(a), z = Math.cos(a);
      const r = rg ? 0.5 + 0.5 * Math.cos(x * Math.PI * (rg - 1) + (o.ph || 0)) : 1, zz = z > 0 ? z * (1 - cut * (1 - r)) : z * 0.8;
      row.push(madd(madd(e.p, A, x * w * s), B, zz * th * (0.35 + 0.65 * s)));
    }
    rows.push(row);
  }
  part(g, o.k === undefined ? Math.max(MELT, 0.4 * g.fine) : o.k, () => grid(g, F, [new Array(S).fill(path[0]), ...rows, new Array(S).fill(path[L])], { closed: true, flip: false }), { pn: o.pn });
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
    lockMesh(g, F, pts, ww, th, { up: N, ridges: 2, cut: 0.5, root: 0.45, full: 0.35, tip: 0.05, ph: rnd() * 2 });
  }
}

/**
 * A strap along the way points `path` (metres): laid on the clay (`o.free`: as given), `w` wide, `th` thick, its edges
 * rounded, a groove along the middle when `o.groove`; `o.sink` 0..1 the part at its end that goes down into the clay. Returns
 * the points of its `o.n` steps.
 */
export function strap(g, F, C, path, w, th, o = {}) {
  let long = 0;
  for (let i = 1; i < path.length; i++) long += len(sub(path[i], path[i - 1]));
  const n0 = o.n || Math.max(8, 5 * path.length), times = Math.max(1, Math.round((long * 0.8) / g.fine / n0)), n = n0 * times;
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
  // a strap does not follow every dimple of the hide
  if (!o.free && C) for (let it = 0; it < 2; it++) for (const A of [pts, nr]) { const s = A.slice(); for (let i = 1; i < n; i++) A[i] = [0, 1, 2].map((k) => s[i][k] * 0.5 + (s[i - 1][k] + s[i + 1][k]) * 0.25); }
  const rows = [], gr = o.groove ? 0.5 : 1;
  for (let i = 0; i <= n; i++) {
    const t = norm(sub(pts[Math.min(n, i + 1)], pts[Math.max(0, i - 1)]));
    const N = norm(madd(nr[i], t, -dot(nr[i], t)), [0, 1, 0]), s = cross(t, N), at = ([a, b]) => madd(madd(pts[i], s, a * w), N, b * th);
    rows.push((o.free
      ? [[-0.5, -0.5], [-0.5, 0.5], [-0.42, 0.88], [-0.25, 1], [0, 1], [0.25, 1], [0.42, 0.88], [0.5, 0.5], [0.5, -0.5], [0.42, -0.88], [0.25, -1], [0, -1], [-0.25, -1], [-0.42, -0.88]]
      : [[-0.5, -1.6], [-0.5, 0.55], [-0.44, 0.9], [-0.32, 1], [-0.17, 0.5 + gr / 2], [0, gr], [0.17, 0.5 + gr / 2], [0.32, 1], [0.44, 0.9], [0.5, 0.55], [0.5, -1.6], [0, -1.6]]).map(at));
  }
  body(g, F, rows, { k: o.free ? 0.002 : Math.max(0.0015, 0.35 * g.fine) });
  return times === 1 ? pts : pts.filter((_, i) => i % times === 0);
}

/** A finish for the current material, `H` the height of the figure (the scale of the weathering). */
export const finishOf = (g, H) => new Finish(g, H, false);
