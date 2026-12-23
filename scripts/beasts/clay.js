/**
 * Clay: the carved step of the beasts. A solid is described as a list of masses (limbs swept along a chain of
 * joints, ellipsoids of muscle, cuts, dents, folds) that melt into each other over a given radius, the way a
 * modeller presses clay on an armature, and the surface of the whole is then taken off as one skin. So a haunch
 * grows out of the flank without a seam, a lock of the mane sinks into its neighbour, and a cut (a mouth, the cleft
 * between two toes) goes into whatever is there. The lofts of cat.js, head.js and mane.js stay the cheap steps.
 *
 * How it works: every mass is a signed distance (negative inside); masses are joined by a smooth minimum, cuts by a
 * smooth maximum, dents and folds shift the distance locally. `skin` samples the field on a grid in bricks (only
 * the bricks the surface passes through are filled, each with only the masses that reach it), takes the surface off
 * with surface nets, pulls every vertex onto the true surface, and takes normals from the field itself, which is
 * finer than the grid: a groove narrower than two cells still shades. The hollowness of a place (`cav`) is measured
 * in the same field by stepping away from the surface (ambient occlusion), so folds, the mouth and the gaps between
 * locks are dark without anybody painting them.
 *
 * Regions: a beast is skinned in several boxes with their own cell (a face at 7 mm, a flank at 25 mm). The finer box
 * comes first in the list; a coarser one leaves out what lies inside it but for a narrow overlap, where both skins
 * lie on the same surface with the same normals.
 *
 * Deterministic, DOM-free, no dependence on the material.
 */
import { sub, madd, dot, cross, norm, perp, clamp } from '../../src/world/landmark/kit/figure/mesh.js';

/** Numbers per segment of a chain in the packed table (see `Clay.chain`). */
const SEG = 37;

/** Smooth minimum: like `Math.min`, but the two surfaces melt together where they are nearer than `k`. */
const smin = (a, b, k) => {
  if (k <= 0) return a < b ? a : b;
  const h = k - Math.abs(a - b);
  return h > 0 ? (a < b ? a : b) - (h * h) / (4 * k) : a < b ? a : b;
};

/** The square of the distance of a point from a dent, in its radii. */
const reach = (m, x, y, z) => {
  const c = m.c, r = m.r;
  let px = x - c[0], py = y - c[1], pz = z - c[2];
  let t = (px * m.ab[0] + py * m.ab[1] + pz * m.ab[2]) * m.il;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  px -= m.ab[0] * t;
  py -= m.ab[1] * t;
  pz -= m.ab[2] * t;
  let a, b, e;
  if (m.A) {
    const A = m.A;
    a = (px * A[0][0] + py * A[0][1] + pz * A[0][2]) / r[0];
    b = (px * A[1][0] + py * A[1][1] + pz * A[1][2]) / r[1];
    e = (px * A[2][0] + py * A[2][1] + pz * A[2][2]) / r[2];
  } else {
    a = px / r[0];
    b = py / r[1];
    e = pz / r[2];
  }
  return a * a + b * b + e * e;
};

export class Clay {
  constructor() {
    /** @type {Object[]} the masses in the order they are pressed on */
    this.list = [];
    this.segs = [];
    this.ground = null;
  }

  /** Mark the place: masses added after `mark()` can be told from those before (see `skin`, `from`). */
  get size() {
    return this.list.length;
  }

  /**
   * A limb: elliptical sections swept along `pts`. `st` = `[t, w, up, lo]` rows (or `[t, r]`): the section at `t`
   * (in points of the chain, 0 .. n - 1) is `w` half wide across `x` and `up` / `lo` half thick towards and away
   * from the up side (`up` = tangent x `x`). `o`: `k` (blend radius with what is there), `x` (the lateral axis,
   * or an axis per point), `n` (how many straight pieces: 4 per span), `cut` (take it away instead), `strands` (that many grooves
   * along the limb, `sd` deep), `cap` (how far the round ends stand out, 1 = as round as the section), `disp(s, a)` (a push outwards; `s` in points, `a` = the angle round the section
   * from the up side towards `x`), `flow` (where a limb widens, the piece ahead shows before its joint is reached: read `disp`
   * there at the place itself, not at the joint, or the push jumps from joint to joint), `smoothPts: false` (straight spans).
   */
  chain(pts, st, o = {}) {
    const n = pts.length - 1;
    const per = o.n || 4;
    const m = Math.max(1, Math.round(n * per));
    const at = (t) => {
      const u = clamp(t, 0, n), i = Math.min(n - 1, Math.floor(u)), f = u - i;
      if (o.smoothPts === false || n < 2) return madd(pts[i], sub(pts[i + 1], pts[i]), f);
      const a = pts[Math.max(0, i - 1)], b = pts[i], c = pts[i + 1], d = pts[Math.min(n, i + 2)];
      const f2 = f * f, f3 = f2 * f;
      return [0, 1, 2].map((q) => 0.5 * (2 * b[q] + (-a[q] + c[q]) * f + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * f2 + (-a[q] + 3 * b[q] - 3 * c[q] + d[q]) * f3));
    };
    const rad = (t) => {
      let i = 0;
      while (i < st.length - 2 && st[i + 1][0] <= t) i++;
      const a = st[i], b = st[i + 1] || a;
      const span = b[0] - a[0];
      const f = span > 1e-9 ? clamp((t - a[0]) / span, 0, 1) : 0;
      const p0 = st[i - 1] || a, p1 = st[i + 2] || b;
      // a cubic through the sections, its slopes held back so that it never swings past them
      const v = (q) => {
        const g = (r) => (r[q] === undefined ? r[1] : r[q]);
        const x = g(a), y = g(b);
        const s = span > 1e-9 ? (y - x) / span : 0;
        const sa = a !== p0 ? (x - g(p0)) / (a[0] - p0[0] || 1e-9) : s, sb = p1 !== b ? (g(p1) - y) / (p1[0] - b[0] || 1e-9) : s;
        const slope = (m, l) => (m * l <= 0 ? 0 : (2 * m * l) / (m + l));
        const ma = a !== p0 ? slope(sa, s) : s, mb = p1 !== b ? slope(s, sb) : s;
        const f2 = f * f, f3 = f2 * f;
        return Math.max(1e-5, x * (2 * f3 - 3 * f2 + 1) + ma * span * (f3 - 2 * f2 + f) + y * (3 * f2 - 2 * f3) + mb * span * (f3 - f2));
      };
      return [v(1), v(2), a[3] === undefined && b[3] === undefined ? v(2) : v(3)];
    };
    const axis = (t) => {
      if (!o.x) return [1, 0, 0];
      if (typeof o.x[0] === 'number') return o.x;
      const i = Math.min(o.x.length - 2, Math.floor(clamp(t, 0, n))), f = clamp(t - i, 0, 1);
      const a = o.x[Math.max(0, i)], b = o.x[Math.max(0, i) + 1] || a;
      return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
    };
    const first = this.segs.length / SEG;
    const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    const P = [], R = [];
    for (let j = 0; j <= m; j++) {
      P.push(at((j / m) * n));
      R.push(rad((j / m) * n));
    }
    // the frame at every joint, shared by the two pieces that meet there: a groove runs through without a break
    const fr = P.map((p, j) => {
      const T = norm(sub(P[Math.min(m, j + 1)], P[Math.max(0, j - 1)]), [0, 0, 1]);
      const X = perp(axis((j / m) * n), T, [1, 0, 0]);
      return [...X, ...cross(T, X), ...T];
    });
    for (let j = 1; j <= m; j++) {
      const t0 = ((j - 1) / m) * n, t1 = (j / m) * n;
      const pa = P[j - 1], pb = P[j], ra = R[j - 1], rb = R[j], fa = fr[j - 1], fb = fr[j];
      const d = sub(pb, pa);
      const l2 = dot(d, d) || 1e-12;
      const rm = Math.max(ra[0], ra[1], ra[2], rb[0], rb[1], rb[2]);
      this.segs.push(
        pa[0], pa[1], pa[2], d[0], d[1], d[2], 1 / l2, ...fa,
        ra[0], rb[0] - ra[0], ra[1], rb[1] - ra[1], ra[2], rb[2] - ra[2], t0, t1 - t0,
        (pa[0] + pb[0]) / 2, (pa[1] + pb[1]) / 2, (pa[2] + pb[2]) / 2, Math.sqrt(l2) / 2 + rm,
        ...fb.map((v, q) => v - fa[q]),
      );
      for (let q = 0; q < 3; q++) {
        lo[q] = Math.min(lo[q], pa[q] - rm, pb[q] - rm);
        hi[q] = Math.max(hi[q], pa[q] + rm, pb[q] + rm);
      }
    }
    this.list.push({ type: 0, cut: !!o.cut, k: o.k || 0, lo, hi, first, count: m, strands: o.strands || 0, sd: o.sd || 0, disp: o.disp || null, flow: !!o.flow, len: n, cap: o.cap || 1 });
    return this;
  }

  /** A ball or a muscle: an ellipsoid at `c` with the half axes `r` (a number or three) along `ax` (3 unit axes). */
  ell(c, r, o = {}) {
    const rr = typeof r === 'number' ? [r, r, r] : r;
    const A = o.ax || [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
    const lo = [], hi = [];
    for (let q = 0; q < 3; q++) {
      const e = Math.hypot(A[0][q] * rr[0], A[1][q] * rr[1], A[2][q] * rr[2]);
      lo.push(c[q] - e);
      hi.push(c[q] + e);
    }
    this.list.push({ type: 1, cut: !!o.cut, k: o.k || 0, lo, hi, c, r: rr, A });
    return this;
  }

  /** A muscle between two points: an ellipsoid whose long axis runs from `a` to `b`, `w` half wide, `t` half thick
   * towards `out`. */
  muscle(a, b, w, t, out, o = {}) {
    const d = sub(b, a);
    const L = Math.hypot(d[0], d[1], d[2]) || 1e-6;
    const Z = [d[0] / L, d[1] / L, d[2] / L];
    const Y = perp(out, Z, [0, 1, 0]);
    const X = cross(Y, Z);
    return this.ell([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], [w, t, L / 2], { ...o, ax: [X, Y, Z] });
  }

  /** A box with rounded edges (`round`), given like `ell` by its centre, half sizes and axes. */
  box(c, h, o = {}) {
    const A = o.ax || [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
    const lo = [], hi = [];
    for (let q = 0; q < 3; q++) {
      const e = Math.abs(A[0][q] * h[0]) + Math.abs(A[1][q] * h[1]) + Math.abs(A[2][q] * h[2]);
      lo.push(c[q] - e);
      hi.push(c[q] + e);
    }
    this.list.push({ type: 3, cut: !!o.cut, k: o.k || 0, lo, hi, c, r: h, A, round: o.round || 0 });
    return this;
  }

  /** Any solid, given by its own signed distance `f(x, y, z)` (metres, negative inside; near the surface it must be right) in the box `lo` .. `hi`. */
  field(lo, hi, f, o = {}) {
    this.list.push({ type: 4, cut: !!o.cut, k: o.k || 0, lo, hi, f });
    return this;
  }

  /**
   * A soft swelling (`a` > 0, metres) or a dent (`a` < 0) of Gaussian fall-off round `c` with the radii `r` (a number
   * or three, along `ax`), or along the segment `c` .. `to` (a furrow, a fold).
   */
  dent(c, r, a, o = {}) {
    const rr = typeof r === 'number' ? [r, r, r] : r;
    const R = 2.2 * Math.max(rr[0], rr[1], rr[2]);
    const e = o.to || c;
    const lo = [], hi = [];
    for (let q = 0; q < 3; q++) {
      lo.push(Math.min(c[q], e[q]) - R);
      hi.push(Math.max(c[q], e[q]) + R);
    }
    const ab = sub(e, c);
    this.list.push({ type: 2, cut: false, k: 0, lo, hi, c, r: rr, a, ab, il: 1 / (dot(ab, ab) || 1e-12), A: o.ax || null });
    return this;
  }

  /** A furrow (or a welt, `a` > 0) along a line of points: like `dent`, of one depth all the way, also at the points. */
  crease(pts, r, a, o = {}) {
    for (let i = 1; i < pts.length; i++) this.dent(pts[i - 1], r, a, { ...o, to: pts[i] });
    const run = this.list.splice(this.list.length - pts.length + 1);
    const m = run[0];
    m.more = run.slice(1);
    for (const q of m.more) {
      for (let k = 0; k < 3; k++) {
        m.lo[k] = Math.min(m.lo[k], q.lo[k]);
        m.hi[k] = Math.max(m.hi[k], q.hi[k]);
      }
    }
    this.list.push(m);
    return this;
  }

  /**
   * A cloth on the skin: whatever is there stands out by `a` where `f(x, y, z)` (0 .. 1, over the box `lo` .. `hi`) is
   * 1, with an edge where `f` falls to 0.
   */
  cloth(lo, hi, a, f) {
    this.list.push({ type: 2, cut: false, k: 0, lo, hi, a, f });
    return this;
  }

  /** Bounds of the masses (cuts and dents left out). */
  bounds() {
    const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (const m of this.list) {
      if (m.cut || m.type === 2) continue;
      for (let q = 0; q < 3; q++) {
        if (m.lo[q] < lo[q]) lo[q] = m.lo[q];
        if (m.hi[q] > hi[q]) hi[q] = m.hi[q];
      }
    }
    return { lo, hi };
  }

  /**
   * The masses (and the pieces of the chains) that can matter within `R` of the point `c`. A mass matters as far as the
   * widest blend of its own or of any mass there that is pressed on after it: those melt into what is there with
   * *their* radius (kept only within its own, the trunk dropped out of the blends with the legs, and the skin tore along
   * the bricks). Where two masses melt over `k`, neither is further from the surface than 1.25 k.
   */
  near(c, R) {
    const out = [];
    const S = this.table || (this.table = Float64Array.from(this.segs));
    let k = 0;
    for (let n = this.list.length - 1; n >= 0; n--) {
      const m = this.list[n];
      const own = m.type !== 2 && m.k > k ? m.k : k;
      const reach = R + 1.25 * own + 0.01;
      const dx = Math.max(m.lo[0] - c[0], 0, c[0] - m.hi[0]), dy = Math.max(m.lo[1] - c[1], 0, c[1] - m.hi[1]), dz = Math.max(m.lo[2] - c[2], 0, c[2] - m.hi[2]);
      if (dx * dx + dy * dy + dz * dz > reach * reach) continue;
      if (m.type !== 0) {
        k = own;
        out.push({ m, idx: null });
        continue;
      }
      const idx = [];
      for (let i = 0; i < m.count; i++) {
        const o = (m.first + i) * SEG;
        const d = Math.hypot(S[o + 24] - c[0], S[o + 25] - c[1], S[o + 26] - c[2]);
        if (d - S[o + 27] <= reach) idx.push(o);
      }
      if (idx.length) {
        k = own;
        out.push({ m, idx });
      }
    }
    return out.reverse();
  }

  /**
   * Leave out of `act` what turns out not to reach within `R` of `c` by its own distance (the boxes of `near` are
   * wide for a slanting limb): `R` = half the diagonal of the place that is about to be sampled.
   */
  tighten(act, c, R) {
    const out = [];
    let k = 0;
    for (let n = act.length - 1; n >= 0; n--) {
      const e = act[n], m = e.m;
      if (m.type === 2) {
        out.push(e);
        continue;
      }
      const own = Math.max(k, m.k), reach = 1.35 * R + 1.25 * own + 0.02;
      if (e.idx && e.idx.length > 1) {
        // the pieces of a chain that can be the nearest somewhere in the place
        const ds = e.idx.map((o) => this.dist([{ m: { type: 0, cut: false, k: 0, strands: 0, disp: null, len: 1, cap: m.cap, first: m.first, count: m.count }, idx: [o] }], c[0], c[1], c[2]));
        const best = Math.min(...ds);
        if (best > reach) continue;
        k = own;
        out.push({ m, idx: e.idx.filter((o, i) => ds[i] <= best + 2.4 * R) });
        continue;
      }
      const v = this.dist([{ m: { ...m, cut: false, k: 0, strands: 0, disp: null }, idx: e.idx }], c[0], c[1], c[2]);
      // (the distance of a free solid is right only near its surface: further out it may be told twice too far)
      if ((m.type === 4 ? 0.4 * v : v) > reach) continue;
      k = own;
      out.push(e);
    }
    return out.reverse();
  }

  /**
   * The point of the surface next to `p` and the direction out of it: for what is laid on a skin that is there already
   * (locks, feathers, a line of relief). Call it only after the last mass it should see: it closes the table.
   */
  onto(p, u = 1) {
    let g = [0, 1, 0];
    for (let i = 0; i < 5; i++) {
      let act = this.near(p, 0.12 * u);
      if (!act.length) act = this.near(p, u);
      g = this.grad(act, p, 0.012 * u);
      const d = this.dist(act, p[0], p[1], p[2]);
      p = madd(p, g, -Math.max(-0.1 * u, Math.min(0.1 * u, d)));
    }
    return { p, n: g };
  }

  /** Signed distance (approximate, exact near the surface) at `x, y, z` for the masses `act` (from `near`). */
  dist(act, x, y, z) {
    const S = this.table;
    let d = 1e3;
    for (let i = 0; i < act.length; i++) {
      const m = act[i].m;
      let v;
      if (m.type === 0) {
        const idx = act[i].idx;
        v = 1e3;
        let bs = 0, bx = 0, by = 0;
        for (let j = 0; j < idx.length; j++) {
          const o = idx[j];
          const px = x - S[o], py = y - S[o + 1], pz = z - S[o + 2];
          const raw = (px * S[o + 3] + py * S[o + 4] + pz * S[o + 5]) * S[o + 6];
          const t = raw < 0 ? 0 : raw > 1 ? 1 : raw;
          const qx = px - S[o + 3] * t, qy = py - S[o + 4] * t, qz = pz - S[o + 5] * t;
          const a = qx * (S[o + 7] + S[o + 28] * t) + qy * (S[o + 8] + S[o + 29] * t) + qz * (S[o + 9] + S[o + 30] * t);
          const b = qx * (S[o + 10] + S[o + 31] * t) + qy * (S[o + 11] + S[o + 32] * t) + qz * (S[o + 12] + S[o + 33] * t);
          const c = qx * (S[o + 13] + S[o + 34] * t) + qy * (S[o + 14] + S[o + 35] * t) + qz * (S[o + 15] + S[o + 36] * t);
          const w = S[o + 16] + S[o + 17] * t;
          const hu = S[o + 18] + S[o + 19] * t, hl = S[o + 20] + S[o + 21] * t;
          const h = b >= 0 ? hu : hl;
          // the round end: the same on both sides of the section, or it would break along its middle; in the wedge
          // between two pieces, on the outside of a bend, as deep as the section is there, or every joint would show
          const end = (0.5 * w + 0.25 * (hu + hl)) * m.cap;
          const ab = a * a + b * b, share = ab / (ab + c * c + 1e-18);
          const kk = (a * a) / (w * w) + (b * b) / (h * h);
          // (`cap` shapes only the two real ends of the limb)
          const tip = (t === 0 && idx[j] === m.first * SEG) || (t === 1 && idx[j] === (m.first + m.count - 1) * SEG);
          const e = kk > 1e-18 && !(tip && m.cap < 1) ? end + (Math.sqrt(ab / kk) - end) * share * share : end;
          // between two joints whose frames differ much the blended frame shrinks: give it back its length
          const len2 = a * a + b * b + c * c;
          const fit = len2 > 1e-18 ? Math.sqrt((qx * qx + qy * qy + qz * qz) / len2) : 1;
          const ka = (a / w) * fit, kb = (b / h) * fit, kc = (c / e) * fit;
          const k0 = Math.sqrt(ka * ka + kb * kb + kc * kc);
          const ga = ka / w, gb = kb / h, gc = kc / e;
          const k1 = Math.sqrt(ga * ga + gb * gb + gc * gc);
          const dd = k1 > 1e-9 ? (k0 * (k0 - 1)) / k1 : -Math.min(w, h);
          if (dd < v) {
            v = dd;
            bs = S[o + 22] + S[o + 23] * (m.flow ? raw : t);
            bx = ka;
            by = kb;
          }
        }
        if (m.strands) {
          // grooves between the strands of a lock, fading out at its root and its tip
          const u = bs / m.len;
          const f = u < 0.15 ? u / 0.15 : u > 0.85 ? (1 - u) / 0.15 : 1;
          if (by > -0.4) {
            const q = Math.cos((bx < -1 ? -1 : bx > 1 ? 1 : bx) * Math.PI * m.strands + (m.strands % 2 ? 0 : Math.PI));
            v += m.sd * f * (0.5 - 0.5 * q) ** 1.6;
          }
        }
        if (m.flow) bs = bs < 0 ? 0 : bs > m.len ? m.len : bs;
        if (m.disp) v -= m.disp(bs, Math.atan2(bx, by));
      } else if (m.type === 1) {
        const c = m.c, r = m.r, A = m.A;
        const px = x - c[0], py = y - c[1], pz = z - c[2];
        const a = (px * A[0][0] + py * A[0][1] + pz * A[0][2]) / r[0], b = (px * A[1][0] + py * A[1][1] + pz * A[1][2]) / r[1], e = (px * A[2][0] + py * A[2][1] + pz * A[2][2]) / r[2];
        const k0 = Math.sqrt(a * a + b * b + e * e);
        const ga = a / r[0], gb = b / r[1], ge = e / r[2];
        const k1 = Math.sqrt(ga * ga + gb * gb + ge * ge);
        v = k1 > 1e-9 ? (k0 * (k0 - 1)) / k1 : -Math.min(r[0], r[1], r[2]);
      } else if (m.type === 3) {
        const c = m.c, r = m.r, A = m.A, e = m.round;
        const px = x - c[0], py = y - c[1], pz = z - c[2];
        const a = Math.abs(px * A[0][0] + py * A[0][1] + pz * A[0][2]) - r[0] + e, b = Math.abs(px * A[1][0] + py * A[1][1] + pz * A[1][2]) - r[1] + e, f = Math.abs(px * A[2][0] + py * A[2][1] + pz * A[2][2]) - r[2] + e;
        const ma = a > 0 ? a : 0, mb = b > 0 ? b : 0, mf = f > 0 ? f : 0;
        v = Math.sqrt(ma * ma + mb * mb + mf * mf) + Math.min(0, Math.max(a, b, f)) - e;
      } else if (m.type === 4) {
        v = m.f(x, y, z);
      } else {
        // a dent or a fold: shifts what is there
        if (m.f) {
          d -= m.a * m.f(x, y, z);
          continue;
        }
        let q = reach(m, x, y, z);
        if (m.more) for (let j = 0; j < m.more.length; j++) q = Math.min(q, reach(m.more[j], x, y, z));
        if (q < 4.8) d -= m.a * Math.exp(-q);
        continue;
      }
      if (m.cut) d = -smin(-d, v, m.k);
      else d = smin(d, v, m.k);
    }
    return d;
  }

  /**
   * Take the skin off. `regions` = `[{ c, half, ax?, cell }]` boxes, the finest first. `ao` = the steps (metres) at
   * which the hollowness is measured. Returns `{ pos, nrm, cav, idx }` (plain arrays; `idx` counts from 0).
   */
  skin(regions, o = {}) {
    this.table = Float64Array.from(this.segs);
    const pos = [], nrm = [], cav = [], idx = [];
    const steps = o.ao || [0.03, 0.08, 0.17];
    const far = this.coarse(o.coarse || steps[2] * 0.33, steps[2]);
    regions.forEach((rg, ri) => {
      const t = idx.length;
      this.region(rg, regions.slice(0, ri), { pos, nrm, cav, idx, steps, far });
      rg.tris = (idx.length - t) / 3;
    });
    return { pos: Float32Array.from(pos), nrm: Float32Array.from(nrm), cav: Float32Array.from(cav), idx: Uint32Array.from(idx) };
  }

  /** The field on a coarse grid round the whole solid, for the far steps of the hollowness. */
  coarse(h, reach) {
    const b = this.bounds();
    const pad = reach + h;
    const o = b.lo.map((v) => v - pad);
    const n = [0, 1, 2].map((q) => Math.max(2, Math.ceil((b.hi[q] + pad - o[q]) / h) + 1));
    const v = new Float32Array(n[0] * n[1] * n[2]);
    const B = 4;
    for (let kz = 0; kz < n[2]; kz += B) {
      for (let ky = 0; ky < n[1]; ky += B) {
        for (let kx = 0; kx < n[0]; kx += B) {
          const c = [o[0] + (kx + (B - 1) / 2) * h, o[1] + (ky + (B - 1) / 2) * h, o[2] + (kz + (B - 1) / 2) * h];
          const act = this.near(c, 0.87 * B * h + reach * 1.1);
          for (let z = kz; z < Math.min(kz + B, n[2]); z++) {
            for (let y = ky; y < Math.min(ky + B, n[1]); y++) {
              for (let x = kx; x < Math.min(kx + B, n[0]); x++) {
                v[(z * n[1] + y) * n[0] + x] = act.length ? Math.min(this.dist(act, o[0] + x * h, o[1] + y * h, o[2] + z * h), reach * 1.5) : reach * 1.5;
              }
            }
          }
        }
      }
    }
    const top = reach * 1.5;
    return (x, y, z) => {
      const fx = (x - o[0]) / h, fy = (y - o[1]) / h, fz = (z - o[2]) / h;
      const ix = Math.floor(fx), iy = Math.floor(fy), iz = Math.floor(fz);
      if (ix < 0 || iy < 0 || iz < 0 || ix >= n[0] - 1 || iy >= n[1] - 1 || iz >= n[2] - 1) return top;
      const tx = fx - ix, ty = fy - iy, tz = fz - iz;
      const q = (iz * n[1] + iy) * n[0] + ix, sy = n[0], sz = n[0] * n[1];
      const m = (a, c, t) => a + (c - a) * t;
      return m(m(m(v[q], v[q + 1], tx), m(v[q + sy], v[q + sy + 1], tx), ty), m(m(v[q + sz], v[q + sz + 1], tx), m(v[q + sz + sy], v[q + sz + sy + 1], tx), ty), tz);
    };
  }

  /** Skin one box (see `skin`). */
  region(rg, finer, O) {
    const h = rg.cell;
    const A = rg.ax || [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
    const n = rg.half.map((v) => Math.max(2, Math.ceil((2 * v) / h)));
    const org = [0, 1, 2].map((q) => rg.c[q] - (A[0][q] * n[0] + A[1][q] * n[1] + A[2][q] * n[2]) * 0.5 * h);
    const P = (x, y, z) => [org[0] + (A[0][0] * x + A[1][0] * y + A[2][0] * z) * h, org[1] + (A[0][1] * x + A[1][1] * y + A[2][1] * z) * h, org[2] + (A[0][2] * x + A[1][2] * y + A[2][2] * z) * h];
    const nx = n[0] + 1, ny = n[1] + 1, nz = n[2] + 1;
    const f = new Float32Array(nx * ny * nz).fill(1);
    const B = 6;
    const bx = Math.ceil(nx / B), by = Math.ceil(ny / B), bz = Math.ceil(nz / B);
    const acts = new Array(bx * by * bz).fill(null);
    const hd = 0.866 * B * h;
    // a cell of this region is left to a finer one that covers it (with an overlap of one and a half cells)
    const covered = (p) => finer.some((r) => {
      const a = r.ax || [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
      const d = sub(p, r.c);
      const lap = 1.5 * h;
      return Math.abs(dot(d, a[0])) < r.half[0] - lap && Math.abs(dot(d, a[1])) < r.half[1] - lap && Math.abs(dot(d, a[2])) < r.half[2] - lap;
    });
    for (let kz = 0; kz < bz; kz++) {
      for (let ky = 0; ky < by; ky++) {
        for (let kx = 0; kx < bx; kx++) {
          const c = P(kx * B + (B - 1) / 2, ky * B + (B - 1) / 2, kz * B + (B - 1) / 2);
          // what can change the surface within this brick (and one cell round it)
          let act = this.near(c, hd + 2.2 * h);
          if (!act.length) continue;
          const dc = this.dist(act, c[0], c[1], c[2]);
          const all = Math.abs(dc) > hd * 1.9 + 3 * h;
          if (!all) act = this.tighten(act, c, hd + 2.2 * h);
          if (!all) acts[(kz * by + ky) * bx + kx] = act;
          for (let z = kz * B; z < Math.min(kz * B + B, nz); z++) {
            for (let y = ky * B; y < Math.min(ky * B + B, ny); y++) {
              for (let x = kx * B; x < Math.min(kx * B + B, nx); x++) {
                let v = dc;
                if (!all) {
                  const p = P(x, y, z);
                  v = this.dist(act, p[0], p[1], p[2]);
                }
                f[(z * ny + y) * nx + x] = v === 0 ? 1e-9 : v;
              }
            }
          }
        }
      }
    }
    // surface nets: one vertex in every cell the surface passes through
    const vid = new Int32Array(nx * ny * nz).fill(-1);
    const { pos, nrm, cav, idx, steps, far } = O;
    const sy = nx, sz = nx * ny;
    const C = [0, 1, sy, sy + 1, sz, sz + 1, sz + sy, sz + sy + 1];
    const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
    const eps = 0.35 * h;
    let nv = pos.length / 3;
    for (let z = 0; z < n[2]; z++) {
      for (let y = 0; y < n[1]; y++) {
        for (let x = 0; x < n[0]; x++) {
          const q = (z * ny + y) * nx + x;
          let mask = 0;
          for (let i = 0; i < 8; i++) if (f[q + C[i]] < 0) mask |= 1 << i;
          if (mask === 0 || mask === 255) continue;
          let ax = 0, ay = 0, az = 0, cnt = 0;
          for (const [a, b] of E) {
            const va = f[q + C[a]], vb = f[q + C[b]];
            if (va < 0 === vb < 0) continue;
            const t = va / (va - vb);
            ax += (a & 1) + ((b & 1) - (a & 1)) * t;
            ay += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t;
            az += (a >> 2) + ((b >> 2) - (a >> 2)) * t;
            cnt++;
          }
          const p = P(x + ax / cnt, y + ay / cnt, z + az / cnt);
          if (finer.length && covered(P(x + 0.5, y + 0.5, z + 0.5))) continue;
          const kb = (Math.floor(z / B) * by + Math.floor(y / B)) * bx + Math.floor(x / B);
          const act = acts[kb] || acts.near || this.near(p, 4 * h);
          // the normal of the field, by four samples round the point; then the point goes onto the surface
          let g = this.grad(act, p, eps);
          for (let it = 0; it < 2; it++) {
            const d0 = clamp(this.dist(act, p[0], p[1], p[2]), -0.5 * h, 0.5 * h);
            p[0] -= g[0] * d0;
            p[1] -= g[1] * d0;
            p[2] -= g[2] * d0;
            g = this.grad(act, p, eps);
          }
          // hollowness: how much less room there is above the surface than over an open one
          const s0 = steps[0], s1 = steps[1], s2 = steps[2];
          const r0 = clamp(1 - this.dist(act, p[0] + g[0] * s0, p[1] + g[1] * s0, p[2] + g[2] * s0) / s0, 0, 1.4);
          const r1 = clamp(1 - far(p[0] + g[0] * s1, p[1] + g[1] * s1, p[2] + g[2] * s1) / s1, 0, 1.4);
          const r2 = clamp(1 - far(p[0] + g[0] * s2, p[1] + g[1] * s2, p[2] + g[2] * s2) / s2, 0, 1.2);
          vid[q] = nv++;
          pos.push(p[0], p[1], p[2]);
          nrm.push(g[0], g[1], g[2]);
          cav.push(0.45 * r0 + 0.4 * r1 + 0.35 * r2);
        }
      }
    }
    // a quad round every edge of the grid the surface crosses
    const quad = (a, b, c, d, flip) => {
      if (a < 0 || b < 0 || c < 0 || d < 0) return;
      // cut along the shorter diagonal
      const D = (i, j) => (pos[i * 3] - pos[j * 3]) ** 2 + (pos[i * 3 + 1] - pos[j * 3 + 1]) ** 2 + (pos[i * 3 + 2] - pos[j * 3 + 2]) ** 2;
      const t = D(a, c) <= D(b, d) ? [a, b, c, a, c, d] : [b, c, d, b, d, a];
      for (let i = 0; i < 6; i += 3) {
        if (flip) idx.push(t[i], t[i + 2], t[i + 1]);
        else idx.push(t[i], t[i + 1], t[i + 2]);
      }
    };
    for (let z = 0; z < nz; z++) {
      for (let y = 0; y < ny; y++) {
        for (let x = 0; x < nx; x++) {
          const q = (z * ny + y) * nx + x;
          const v = f[q] < 0;
          if (x < n[0] && y > 0 && z > 0 && f[q + 1] < 0 !== v) quad(vid[q], vid[q - sy], vid[q - sy - sz], vid[q - sz], v);
          if (y < n[1] && x > 0 && z > 0 && f[q + sy] < 0 !== v) quad(vid[q], vid[q - sz], vid[q - sz - 1], vid[q - 1], v);
          if (z < n[2] && x > 0 && y > 0 && f[q + sz] < 0 !== v) quad(vid[q], vid[q - 1], vid[q - 1 - sy], vid[q - sy], v);
        }
      }
    }
  }

  /** The outward normal of the field at `p` (four samples at the corners of a tetrahedron). */
  grad(act, p, e) {
    const a = this.dist(act, p[0] + e, p[1] - e, p[2] - e), b = this.dist(act, p[0] - e, p[1] - e, p[2] + e);
    const c = this.dist(act, p[0] - e, p[1] + e, p[2] - e), d = this.dist(act, p[0] + e, p[1] + e, p[2] + e);
    const x = a - b - c + d, y = -a - b + c + d, z = -a + b - c + d;
    const l = Math.hypot(x, y, z);
    return l > 1e-12 ? [x / l, y / l, z / l] : [0, 1, 0];
  }
}

/** Write a skin (from `Clay.skin`) into the Geo through the finish `F`; `cavOf(cav, p, n)` may repaint the hollows. */
export function writeSkin(g, F, sk, cavOf) {
  const { pos, nrm, cav, idx } = sk;
  const v0 = g.nv;
  for (let i = 0; i < cav.length; i++) {
    const p = [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]], n = [nrm[i * 3], nrm[i * 3 + 1], nrm[i * 3 + 2]];
    F.vert(p, n, cavOf ? cavOf(cav[i], p, n) : cav[i]);
  }
  for (let t = 0; t < idx.length; t += 3) g.tri(v0 + idx[t], v0 + idx[t + 1], v0 + idx[t + 2]);
}
