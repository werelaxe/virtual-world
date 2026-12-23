/**
 * What hangs and lies on a monument of bronze outside its sculpture, as small meshes: straps and bands, locks, leaves and
 * swags of cloth, tassels. For the ornament and the reliefs of the equestrian monuments; the riders themselves are baked
 * (scripts/equestrian/).
 */
import { grid, chainAt, Finish, sub, madd, dot, cross, norm, mix, TAU } from '../../kit/figure/mesh.js';

/** A finish for the current material, `H` the height of the figure (the scale of the weathering). */
export const finishOf = (g, H) => new Finish(g, H, true);

/**
 * A lock of hair (a tuft of fur) along `path` (metres): flat, carved into strands, pointed: `w` half width and `th`
 * half thickness at its fullest, `o.up` its outer side (a vector or a function of 0..1), `o.root` 0..1 the width at the
 * root, `o.tip` 0..1 at the end, `o.rows`, `o.seg`, `o.ridges` (3), `o.cut` depth of the grooves (0.4), `o.full` where
 * it is widest (0..1).
 */
export function lockMesh(g, F, path, w, th, o = {}) {
  const near = g.near;
  const m = near ? o.rows || 9 : 3, S = near ? o.seg || 10 : 4;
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
 * A band along the way points `path` (metres), `w` wide, `th` thick, its edges rounded, its flat side towards `o.up`; `o.n`
 * steps.
 */
export function strap(g, F, path, w, th, o = {}) {
  const n = o.n || (g.near ? Math.max(8, 5 * path.length) : 2 * path.length), pts = [], rows = [], cav = [], up = o.up || [0, 1, 0];
  const edge = g.near ? [[-0.5, -0.5], [-0.5, 0.5], [-0.25, 1], [0.25, 1], [0.5, 0.5], [0.5, -0.5], [0.25, -1], [-0.25, -1]] : [[-0.5, -0.8], [-0.5, 0.8], [0.5, 0.8], [0.5, -0.8]];
  for (let i = 0; i <= n; i++) pts.push(chainAt(path, (i / n) * (path.length - 1)).p);
  for (let i = 0; i <= n; i++) {
    const t = norm(sub(pts[Math.min(n, i + 1)], pts[Math.max(0, i - 1)])), N = norm(madd(up, t, -dot(up, t)), [0, 1, 0]), s = cross(t, N);
    rows.push(edge.map(([a, b]) => madd(madd(pts[i], s, a * w), N, b * th)));
    cav.push(edge.map(([a, b]) => (b < -0.6 ? 0.2 : Math.abs(a) > 0.3 ? 0.1 : 0)));
  }
  grid(g, F, rows, { closed: true, flip: false, cav });
}

/** A tassel hanging from `p`: a knob and a skirt of threads, `l` long. */
export function tassel(g, F, p, l, r = l * 0.2, dir = [0, -1, 0]) {
  const n = g.near ? 10 : 6, X = norm(cross(dir, [0.2, 0.1, 1])), Y = cross(dir, X), rows = [], cav = [];
  for (const [a, b] of [[0, 0.1], [0.05, 0.75], [0.16, 0.95], [0.26, 0.6], [0.34, 0.75], [0.7, 1.0], [1, 1.1], [1.0, 0.02]]) {
    const row = [], cr = [];
    for (let i = 0; i < n; i++) {
      const k = a > 0.3 && i % 2 ? 0.78 : 1;
      row.push(madd(madd(madd(p, dir, a * l), X, Math.cos((i / n) * TAU) * r * b * k), Y, Math.sin((i / n) * TAU) * r * b * k));
      cr.push(k < 1 ? 0.7 : 0.05);
    }
    rows.push(row);
    cav.push(cr);
  }
  grid(g, F, rows, { closed: true, flip: false, cav });
}
