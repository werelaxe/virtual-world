/**
 * Surface helpers of the carved beasts (kit/beast/): the smooth grid, the tube and the statue finish are the ones
 * of the sculpted figure (kit/figure/mesh.js, imported here in one place), so a bronze lion weathers like the
 * bronze rider next to it. On top of them:
 *
 * - `Loft`: a body skinned over stations along a spine (rump to skull, or the sleeve of a mane), each a section
 *   with its own half width, height above and below the spine and squareness; it can be sampled anywhere
 *   (`at(s, phi)`), which is how a mane lock or a wing knows where the body's surface is;
 * - `carve`: a second pass over a grid of points that pushes them along the surface normal by a field of bumps,
 *   dents and grooves given in space (brows, sockets, the cleft of a lip): the way a face is cut into a head;
 * - `lock`: one lock of a mane, a flattened tapering tube with strand grooves, laid on a surface;
 * - `plate`: a feather or a leaf: a thin pointed blade with a raised midrib.
 *
 * Everything is in the beast's own frame (origin on the ground under the body, +y up, +z the way it faces) and
 * written through `g.vert`, so the caller's transform applies. Deterministic, DOM-free.
 */
import {
  Finish, TAU, DEG, add, sub, mul, madd, dot, cross, len, lerp3, norm, perp, clamp, smooth, mix, rotX, rotY, rotZ, mm, mv, rotAxis,
  prng, noise3, grid, capRing, chainAt, tube, blob,
} from '../figure/mesh.js';

export {
  Finish, TAU, DEG, add, sub, mul, madd, dot, cross, len, lerp3, norm, perp, clamp, smooth, mix, rotX, rotY, rotZ, mm, mv, rotAxis,
  prng, noise3, grid, capRing, chainAt, tube, blob,
};

/** Gaussian of a distance. */
export const gauss = (d, s) => Math.exp(-((d / s) ** 2));

/** `|v|^e` with the sign of `v` (superellipse sections). */
const spow = (v, e) => (v < 0 ? -Math.pow(-v, e) : Math.pow(v, e));

/** Catmull-Rom value between `b` and `c`. */
function cr1(a, b, c, d, t) {
  const t2 = t * t, t3 = t2 * t;
  return 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
}

/**
 * A body skinned over stations along a spine. A station is `{ p: [x, y, z], w, up, lo, e?, x?: [..] }`: the centre,
 * the half width across, the half heights towards the back (`up`) and the belly (`lo`) of a section square to the
 * spine, the squareness exponent `e` (1 = an ellipse, 0.7 = a rounded box), the taper `tp` (a pear: the section is
 * narrower by that share towards the back and wider towards the belly) and, optionally, its own lateral axis (a
 * turned head). `phi` runs round the section from the back (0) over the beast's +x flank (PI / 2) to the belly
 * (PI). `s` runs 0 .. stations - 1.
 */
export class Loft {
  /**
   * @param {{p: number[], w: number, up: number, lo: number, e?: number, x?: number[]}[]} st
   * @param {{axis?: number[]}} [o] `axis`: keep every section square to this direction instead of to the spine
   *   (a head: sections stay upright however the centre line of the muzzle rises and falls)
   */
  constructor(st, o = {}) {
    this.st = st;
    this.n = st.length;
    this.axis = o.axis ? norm(o.axis) : null;
  }

  /** Centre, tangent, lateral and up axes and the radii at `s`. */
  frame(s) {
    const st = this.st, n = this.n;
    const u = clamp(s, 0, n - 1);
    const i = Math.min(n - 2, Math.floor(u)), t = u - i;
    const a = st[Math.max(0, i - 1)], b = st[i], c = st[i + 1], d = st[Math.min(n - 1, i + 2)];
    const p = [0, 0, 0], T = [0, 0, 0];
    const t2 = t * t;
    for (let k = 0; k < 3; k++) {
      p[k] = cr1(a.p[k], b.p[k], c.p[k], d.p[k], t);
      T[k] = 0.5 * (-a.p[k] + c.p[k] + 2 * (2 * a.p[k] - 5 * b.p[k] + 4 * c.p[k] - d.p[k]) * t + 3 * (-a.p[k] + 3 * b.p[k] - 3 * c.p[k] + d.p[k]) * t2);
    }
    const Tn = this.axis || norm(T, norm(sub(c.p, b.p), [0, 0, 1]));
    const e = t * t * (3 - 2 * t);
    const xa = b.x || [1, 0, 0], xb = c.x || [1, 0, 0];
    const X = perp([mix(xa[0], xb[0], e), mix(xa[1], xb[1], e), mix(xa[2], xb[2], e)], Tn, [1, 0, 0]);
    const U = cross(Tn, X);
    return { p, T: Tn, X, U, w: mix(b.w, c.w, e), up: mix(b.up, c.up, e), lo: mix(b.lo, c.lo, e), e: mix(b.e || 1, c.e || 1, e), tp: mix(b.tp || 0, c.tp || 0, e) };
  }

  /** The point of the section `f` (a `frame`) at `phi`, pushed out by `d` along the section's own radius. */
  static ring(f, phi, d = 0) {
    const sn = Math.sin(phi), cs = Math.cos(phi);
    const x = (f.w + d) * spow(sn, f.e) * (1 - (f.tp || 0) * cs), y = ((cs >= 0 ? f.up : f.lo) + d) * spow(cs, f.e);
    return [f.p[0] + f.X[0] * x + f.U[0] * y, f.p[1] + f.X[1] * x + f.U[1] * y, f.p[2] + f.X[2] * x + f.U[2] * y];
  }

  /** Surface point at (`s`, `phi`), `d` metres outside the surface. */
  at(s, phi, d = 0) {
    return Loft.ring(this.frame(s), phi, d);
  }

  /** Outward normal at (`s`, `phi`) by differences. */
  normal(s, phi) {
    const h = 0.02;
    const a = this.at(Math.max(0, s - h), phi), b = this.at(Math.min(this.n - 1, s + h), phi);
    const c = this.at(s, phi - 0.03), d = this.at(s, phi + 0.03);
    // phi runs towards +x at the top and s towards the head: (dP/dphi) x (dP/ds) points inwards
    return norm(cross(sub(b, a), sub(d, c)), [0, 1, 0]);
  }

  /**
   * The grid of points of the loft between `s0` and `s1`: `ns + 1` rows of `nphi` points. `sAt(i)` may give the
   * station parameter of row `i` (crowd the rows where the form turns), `disp(s, phi)` an extra push along the
   * radius (ribs, a shoulder blade). Poles at the ends: `capStart` / `capEnd`. The rings never cross on the
   * inside of a sharp bend (`unfold`; `fold: true` leaves them as they fall).
   */
  rows(o = {}) {
    const ns = o.ns || 8, nphi = o.nphi || 8;
    const s0 = o.s0 === undefined ? 0 : o.s0, s1 = o.s1 === undefined ? this.n - 1 : o.s1;
    const rows = [];
    const ss = [];
    for (let i = 0; i <= ns; i++) {
      const s = o.sAt ? o.sAt(i / ns) : s0 + ((s1 - s0) * i) / ns;
      const f = this.frame(s);
      const row = [];
      for (let j = 0; j < nphi; j++) {
        const phi = (j / nphi) * TAU;
        row.push(Loft.ring(f, phi, o.disp ? o.disp(s, phi) : 0));
      }
      rows.push(row);
      ss.push(s);
    }
    if (o.capStart) {
      const f = this.frame(ss[0]);
      rows.unshift(new Array(nphi).fill(madd(f.p, f.T, -(o.capStart === true ? 0.35 * Math.min(f.w, f.up) : o.capStart))));
      ss.unshift(ss[0]);
    }
    if (o.capEnd) {
      const f = this.frame(ss[ss.length - 1]);
      rows.push(new Array(nphi).fill(madd(f.p, f.T, o.capEnd === true ? 0.35 * Math.min(f.w, f.up) : o.capEnd)));
      ss.push(ss[ss.length - 1]);
    }
    if (!o.fold) unfold(rows);
    return { rows, ss };
  }
}

/**
 * Take the folds out of a grid of rings. Where a tube bends sharply its rings cross on the inside of the bend (the
 * back of a knee, the nape of a bowed neck) and the skin there would turn inside out. Every point is kept at least
 * `min` of the spacing of the ring centres ahead of the same point of the ring before, so the rings pile up into
 * a crease instead. Changes `rows` in place and returns it. Poles stay poles.
 * @param {number[][][]} rows
 * @param {number} [min]
 */
export function unfold(rows, min = 0.3) {
  const cen = (r) => {
    const c = [0, 0, 0];
    for (const p of r) {
      c[0] += p[0] / r.length;
      c[1] += p[1] / r.length;
      c[2] += p[2] / r.length;
    }
    return c;
  };
  let before = cen(rows[0]);
  for (let i = 1; i < rows.length; i++) {
    const c = cen(rows[i]);
    const a = sub(c, before);
    const l = len(a);
    before = c;
    if (l < 1e-9) continue;
    // a pole (the tip of a cap) stays one point
    const r0 = rows[i][0];
    if (rows[i].every((p) => Math.abs(p[0] - r0[0]) + Math.abs(p[1] - r0[1]) + Math.abs(p[2] - r0[2]) < 1e-9)) continue;
    const ax = [a[0] / l, a[1] / l, a[2] / l];
    const need = l * min;
    const prev = rows[i - 1];
    rows[i] = rows[i].map((p, j) => {
      const adv = dot(sub(p, prev[j]), ax);
      return adv < need ? madd(p, ax, need - adv) : p;
    });
  }
  return rows;
}

/** Numeric normals of a grid of points (rows of the same length, closed round or open), outside as in `grid`. */
export function gridNormals(P, closed = true, flip = false) {
  const R = P.length, C = P[0].length;
  const N = [];
  for (let i = 0; i < R; i++) {
    const row = [];
    const im = Math.max(0, i - 1), ip = Math.min(R - 1, i + 1);
    for (let j = 0; j < C; j++) {
      const jm = closed ? (j + C - 1) % C : Math.max(0, j - 1), jp = closed ? (j + 1) % C : Math.min(C - 1, j + 1);
      let n = cross(sub(P[i][jp], P[i][jm]), sub(P[ip][j], P[im][j]));
      const l = len(n);
      if (l < 1e-12) {
        // a pole: away from the middle of the next ring
        const q = P[i === 0 ? Math.min(R - 1, 1) : Math.max(0, R - 2)];
        const c = [0, 0, 0];
        for (const v of q) {
          c[0] += v[0] / C;
          c[1] += v[1] / C;
          c[2] += v[2] / C;
        }
        n = norm(sub(P[i][j], c), [0, 1, 0]);
      } else {
        n = [n[0] / l, n[1] / l, n[2] / l];
        if (flip) n = [-n[0], -n[1], -n[2]];
      }
      row.push(n);
    }
    N.push(row);
  }
  return N;
}

/**
 * Carve a grid of points: every point moves along its surface normal by the sum of the features that reach it.
 * A feature is `{ c: [x, y, z], r: number | [rx, ry, rz], a, cav?, to?: [x, y, z] }`: a bump (`a` > 0) or a dent
 * (`a` < 0) of Gaussian fall-off round `c` with the radii `r`, or, with `to`, along the segment `c`..`to` (a
 * groove: the line of a mouth, a furrow). `cav` adds to the cavity shade where the feature acts (a dent's default
 * is its depth; pass 0 for a soft hollow that should stay light). With `dir` the points move `a` along that fixed
 * direction instead of the normal (a socket pushed straight back into a face). Features with `mirror: true` act on
 * both sides (x and -x). Returns `{ P, cav }` for `grid`.
 * @param {number[][][]} P
 * @param {Object[]} feats
 * @param {{closed?: boolean, flip?: boolean, cav?: number[][], scale?: number}} [o]
 */
export function carve(P, feats, o = {}) {
  const N = gridNormals(P, o.closed !== false, !!o.flip);
  const out = [], cavs = [];
  const k = o.scale || 1;
  const list = [];
  for (const f of feats) {
    if (!f) continue;
    list.push(f);
    if (f.mirror) list.push({ ...f, c: [-f.c[0], f.c[1], f.c[2]], to: f.to ? [-f.to[0], f.to[1], f.to[2]] : undefined, dir: f.dir ? [-f.dir[0], f.dir[1], f.dir[2]] : undefined, mirror: false });
  }
  for (let i = 0; i < P.length; i++) {
    const row = [], cr = [];
    for (let j = 0; j < P[i].length; j++) {
      const p = P[i][j];
      let d = 0, fx = 0, fy = 0, fz = 0, cv = o.cav ? o.cav[i][j] : 0;
      for (const f of list) {
        const r = f.r;
        let q = f.c;
        if (f.to) {
          // the nearest point of the segment
          const ab = sub(f.to, f.c);
          const t = clamp(dot(sub(p, f.c), ab) / (dot(ab, ab) || 1e-9), 0, 1);
          q = madd(f.c, ab, t);
        }
        const dx = (p[0] - q[0]) / (r.length ? r[0] : r), dy = (p[1] - q[1]) / (r.length ? r[1] : r), dz = (p[2] - q[2]) / (r.length ? r[2] : r);
        const d2 = dx * dx + dy * dy + dz * dz;
        if (d2 > 9) continue;
        const w = Math.exp(-d2);
        if (f.dir) {
          fx += f.dir[0] * f.a * w;
          fy += f.dir[1] * f.a * w;
          fz += f.dir[2] * f.a * w;
        } else d += f.a * w;
        if (f.cav !== undefined) cv += f.cav * w;
        else if (f.a < 0) cv += 0.6 * w;
      }
      const n = N[i][j];
      row.push([p[0] + (n[0] * d + fx) * k, p[1] + (n[1] * d + fy) * k, p[2] + (n[2] * d + fz) * k]);
      cr.push(cv);
    }
    out.push(row);
    cavs.push(cr);
  }
  return { P: out, cav: cavs };
}

/**
 * One lock of a mane (or a tuft, a curl of a beard): a flattened tube through `pts`, thin at the root, widest a
 * third of the way, pointed at the tip, with `strands` grooves along it. `w` = full width, `t` = thickness (out of
 * the surface, towards `out`), `seg` points round (5 = a plain blade, 8 and more show the strands).
 * @param {import('../geo.js').Geo} g
 * @param {Finish} F
 * @param {number[][]} pts three or more points from the root to the tip
 * @param {{w: number, t: number, out: number[] | ((u: number) => number[]), seg?: number, strands?: number, cav?: number, root?: number}} o
 */
export function lock(g, F, pts, o) {
  const n = pts.length - 1;
  const seg = o.seg || 6;
  const w = o.w / 2, t = o.t / 2;
  const root = o.root === undefined ? 0.55 : o.root;
  const lobes = o.strands && seg >= 8 ? { n: o.strands * 2, a: 0.16, ph: Math.PI } : null;
  const st = [];
  const m = Math.max(3, o.stations || n + 2);
  for (let i = 0; i <= m; i++) {
    const u = i / m;
    // the outline of a flame: root, belly, a long taper to the point
    const k = u < 0.3 ? mix(root, 1, smooth(0, 0.3, u)) : mix(1, 0.1, smooth(0.3, 1, u) ** 1.3);
    st.push([u * n, w * k, t * (0.5 + 0.5 * k), 0, null, lobes && i > 0 && i < m ? lobes : null]);
  }
  const base = o.cav === undefined ? 0.22 : o.cav;
  tube(g, F, pts, st, {
    seg,
    ref: typeof o.out === 'function' ? undefined : o.out,
    refAt: typeof o.out === 'function' ? o.out : undefined,
    endCap: 'pole',
    startCap: o.startCap ? 'pole' : false,
    // the flanks of a lock lie in the shade of its neighbours; the strand grooves are cut a little deeper
    cav: (u, a) => base + 0.35 * Math.abs(Math.sin(a)) ** 3 + (lobes ? 0.18 * (0.5 - 0.5 * Math.cos(lobes.n * a + lobes.ph)) : 0),
  });
}

/**
 * A lock of hair cut in relief: a ribbon along `pts` lying on a surface (`outs` = the surface normals at the
 * points), with `strands` rounded ridges along it and grooves between them; its edges are tucked under by `sink`
 * so that it needs no back. `w(t)` = the full width and `th(t)` = the height of the ridges at `t` (0 the root, 1
 * the tip); a width of 0 closes the tip to a point.
 * @param {import('../geo.js').Geo} g
 * @param {Finish} F
 * @param {number[][]} pts
 * @param {number[][]} outs
 * @param {{w: (t: number) => number, th: (t: number) => number, strands?: number, sink?: number, cav?: number}} o
 */
export function ribbon(g, F, pts, outs, o) {
  const n = pts.length;
  const S = Math.max(1, o.strands || 1);
  const cols = 2 * S + 1;
  const base = o.cav === undefined ? 0.1 : o.cav;
  const rows = [], cav = [];
  for (let i = 0; i < n; i++) {
    const T = norm(sub(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)]), [0, 0, 1]);
    const O = perp(outs[i], T, [0, 1, 0]);
    const B = cross(T, O);
    const t = i / (n - 1);
    const w = o.w(t) / 2, th = o.th(t);
    const sink = (o.sink === undefined ? 0.5 : o.sink) * th;
    const row = [], cr = [];
    for (let j = 0; j < cols; j++) {
      const x = (j / (cols - 1)) * 2 - 1;
      const edge = j === 0 || j === cols - 1, ridge = j % 2 === 1;
      row.push(madd(madd(pts[i], B, x * w), O, edge ? -sink : ridge ? th : th * 0.42));
      cr.push(edge ? 0.8 : ridge ? base : base + 0.5);
    }
    rows.push(row);
    cav.push(cr);
  }
  // columns run along B = T x O, rows along T: (dP/dcol) x (dP/drow) = B x T = O
  grid(g, F, rows, { closed: false, flip: false, cav });
}

/**
 * A feather or a leaf: a thin pointed blade from `a` to `b`, `w` wide, lying in the plane of `side` (the
 * direction across it) with its face towards `out`; a midrib raised by `rib`, the blade bowed by `bow` towards
 * `out` in the middle. `n` segments along (1 = a flat kite of 4 triangles). One-sided unless `back`. `root`: the
 * width at the root as a share of `w` (0.3 by default: a quill; 1 = a blade as broad at the root as further out,
 * for the few feathers of a coarse wing, which must overlap from the root on).
 */
export function plate(g, F, a, b, o) {
  const n = Math.max(1, o.n || 2);
  const ax = sub(b, a);
  const L = len(ax) || 1e-6;
  const T = [ax[0] / L, ax[1] / L, ax[2] / L];
  const S = perp(o.side, T, [1, 0, 0]);
  let O = cross(S, T);
  if (dot(O, o.out) < 0) O = [-O[0], -O[1], -O[2]];
  const w = o.w / 2, rib = o.rib === undefined ? o.w * 0.12 : o.rib, bow = o.bow || 0;
  const cav = o.cav === undefined ? 0.12 : o.cav;
  const tipAt = o.tip === undefined ? 0.72 : o.tip;
  // outline half width along the blade: a rounded root, parallel sides, a pointed (or rounded) tip
  const rootW = o.root === undefined ? 0 : o.root;
  const wAt = (u) => w * Math.max(rootW, Math.min(1, smooth(-0.08, 0.14, u) * 1.02)) * (u > tipAt ? Math.sqrt(Math.max(0, 1 - ((u - tipAt) / (1 - tipAt)) ** 2)) * (o.blunt ? 1 : 1 - 0.55 * ((u - tipAt) / (1 - tipAt))) : 1);
  // the rows: evenly up to the shoulder of the tip, then the tip itself, so that a blade of two or three rows
  // still ends in a broad rounded point and not in a spike
  const uAt = (i) => (i === n ? 1 : n === 1 ? 0 : (i / (n - 1)) * Math.min(0.84, tipAt + 0.1));
  const rows = [];
  for (let i = 0; i <= n; i++) {
    const u = uAt(i);
    const c = madd(madd(a, T, L * u), O, bow * Math.sin(Math.PI * u));
    const ww = i === n ? 0 : wAt(u);
    rows.push([madd(c, S, -ww), madd(c, O, rib * (i === n ? 0.3 : 1)), madd(c, S, ww)]);
  }
  // normals: each half of the blade slopes away from the midrib
  const v0 = g.nv;
  const nl = norm(madd(O, S, -rib / (w || 1e-6))), nr = norm(madd(O, S, rib / (w || 1e-6)));
  for (let i = 0; i <= n; i++) {
    const r = rows[i];
    F.vert(r[0], nl, cav + 0.25, 0, uAt(i));
    F.vert(r[1], O, 0, 0.5, uAt(i));
    F.vert(r[2], nr, cav + 0.25, 1, uAt(i));
  }
  // orientation: seen from `out`, counter-clockwise
  const ccw = dot(cross(S, T), O) > 0;
  for (let i = 0; i < n; i++) {
    const p = v0 + i * 3, q = p + 3;
    for (const [x, y, z, w2] of [[p, p + 1, q + 1, q], [p + 1, p + 2, q + 2, q + 1]]) {
      if (ccw) {
        g.tri(x, y, z);
        g.tri(x, z, w2);
      } else {
        g.tri(x, z, y);
        g.tri(x, w2, z);
      }
    }
  }
  if (o.back) {
    // the other face: flat, in shade
    const v1 = g.nv;
    const nb = [-O[0], -O[1], -O[2]];
    for (let i = 0; i <= n; i++) {
      F.vert(rows[i][0], nb, cav + 0.2, 0, i / n);
      F.vert(rows[i][2], nb, cav + 0.2, 1, i / n);
    }
    for (let i = 0; i < n; i++) {
      const p = v1 + i * 2, q = p + 2;
      if (ccw) {
        g.tri(p, q + 1, p + 1);
        g.tri(p, q, q + 1);
      } else {
        g.tri(p, p + 1, q + 1);
        g.tri(p, q + 1, q);
      }
    }
  }
}

/** A lathe round the axis `ax` from `base`: `prof` = `[[r, h, cav?], ...]`, `seg` points round. */
export function turned(g, F, base, ax, prof, seg, o = {}) {
  const A = norm(ax);
  const X = perp(o.ref || [1, 0, 0], A, [0, 0, 1]);
  const Z = cross(X, A);
  const rows = [], cav = [];
  for (const [r, h, cv] of prof) {
    const row = [], cr = [];
    const c = madd(base, A, h);
    for (let j = 0; j < seg; j++) {
      const a = (j / seg) * TAU;
      const rr = o.lobes ? r * (1 + o.lobes.a * Math.cos(o.lobes.n * a)) : r;
      row.push(madd(madd(c, X, Math.sin(a) * rr), Z, Math.cos(a) * rr));
      cr.push(cv || 0);
    }
    rows.push(row);
    cav.push(cr);
  }
  // columns turn from Z towards X, rows climb along A: (dP/dcol) x (dP/drow) = X x A = Z at a = 0: outwards
  grid(g, F, rows, { closed: true, flip: false, cav });
}

/** A box given by its centre, three unit axes and half sizes (flat shaded). */
export function cuboid(g, F, c, X, Y, Z, hx, hy, hz, cav = 0) {
  const P = (sx, sy, sz) => [c[0] + X[0] * hx * sx + Y[0] * hy * sy + Z[0] * hz * sz, c[1] + X[1] * hx * sx + Y[1] * hy * sy + Z[1] * hz * sz, c[2] + X[2] * hx * sx + Y[2] * hy * sy + Z[2] * hz * sz];
  const face = (n, a, b, c2, d) => {
    const v = g.nv;
    for (const p of [a, b, c2, d]) F.vert(p, n, cav);
    const nn = cross(sub(b, a), sub(c2, a));
    if (dot(nn, n) > 0) {
      g.tri(v, v + 1, v + 2);
      g.tri(v, v + 2, v + 3);
    } else {
      g.tri(v, v + 2, v + 1);
      g.tri(v, v + 3, v + 2);
    }
  };
  const neg = (v) => [-v[0], -v[1], -v[2]];
  face(Z, P(-1, -1, 1), P(1, -1, 1), P(1, 1, 1), P(-1, 1, 1));
  face(neg(Z), P(1, -1, -1), P(-1, -1, -1), P(-1, 1, -1), P(1, 1, -1));
  face(X, P(1, -1, 1), P(1, -1, -1), P(1, 1, -1), P(1, 1, 1));
  face(neg(X), P(-1, -1, -1), P(-1, -1, 1), P(-1, 1, 1), P(-1, 1, -1));
  face(Y, P(-1, 1, 1), P(1, 1, 1), P(1, 1, -1), P(-1, 1, -1));
  face(neg(Y), P(-1, -1, -1), P(1, -1, -1), P(1, -1, 1), P(-1, -1, 1));
}
