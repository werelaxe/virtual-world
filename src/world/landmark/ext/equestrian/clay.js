/**
 * Clay: a statue modelled the way a sculptor models it, by adding and taking away soft masses, and skinned as one
 * surface. Bones, muscles, locks of hair and folds are primitives of a signed distance field (`cone`, `ell`,
 * `loft`, `sheet`, or any function), joined by smooth unions, cut by smooth subtractions, raised by bumps; `emit`
 * finds the surface with a sparse surface-nets walk, moves every vertex onto the exact surface, takes the normal
 * from the field and the depth of every hollow from it too (the statue finish: patina in the folds).
 *
 * One field gives all levels of detail: the mid level is the same sculpture with a coarser cell, so the silhouette
 * holds. Runs in the worker, deterministic, DOM-free. A horse with its rider at a cell of 2 cm takes about a second.
 *
 * Every primitive is `{ f(x, y, z) -> distance (negative inside), b: [x0, y0, z0, x1, y1, z1] }`; distances may be
 * first-order approximations, but must not be much larger than the true ones.
 */
import { add, sub, mul, madd, dot, cross, len, norm, clamp, smooth, mix, noise3, prng, Finish } from '../../kit/figure/mesh.js';

export { add, sub, mul, madd, dot, cross, len, norm, clamp, smooth, mix, noise3, prng };

/* ------------------------------------------------------------------------------------------ primitives */

const boxOf = (pts, r) => {
  const b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
  pts.forEach((p, i) => {
    const q = Array.isArray(r) ? r[i] : r;
    for (let k = 0; k < 3; k++) {
      if (p[k] - q < b[k]) b[k] = p[k] - q;
      if (p[k] + q > b[k + 3]) b[k + 3] = p[k] + q;
    }
  });
  return b;
};

/** A round cone: the hull of a ball of radius `ra` at `a` and one of `rb` at `b` (a muscle, a bone, a finger). */
export function cone(a, b, ra, rb = ra) {
  const [ax, ay, az] = a;
  const bx = b[0] - ax, by = b[1] - ay, bz = b[2] - az;
  const l2 = bx * bx + by * by + bz * bz;
  const box = boxOf([a, b], [ra, rb]);
  if (l2 < 1e-12 || Math.abs(ra - rb) >= Math.sqrt(l2)) {
    const [c, r] = ra >= rb ? [a, ra] : [b, rb];
    return { b: box, f: (x, y, z) => Math.sqrt((x - c[0]) * (x - c[0]) + (y - c[1]) * (y - c[1]) + (z - c[2]) * (z - c[2])) - r };
  }
  const rr = ra - rb, a2 = l2 - rr * rr, il2 = 1 / l2;
  return {
    b: box,
    f(x, y, z) {
      const px = x - ax, py = y - ay, pz = z - az;
      const yy = px * bx + py * by + pz * bz;
      const zz = yy - l2;
      const qx = px * l2 - bx * yy, qy = py * l2 - by * yy, qz = pz * l2 - bz * yy;
      const x2 = qx * qx + qy * qy + qz * qz;
      const y2 = yy * yy * l2, z2 = zz * zz * l2;
      const k = Math.sign(rr) * rr * rr * x2;
      if (Math.sign(zz) * a2 * z2 > k) return Math.sqrt(x2 + z2) * il2 - rb;
      if (Math.sign(yy) * a2 * y2 < k) return Math.sqrt(x2 + y2) * il2 - ra;
      return (Math.sqrt(x2 * a2 * il2) + yy * rr) * il2 - ra;
    },
  };
}

/** An ellipsoid: centre `c`, radii `r` along the three unit vectors `ax` (default the axes of the frame). */
export function ell(c, r, ax) {
  const [X, Y, Z] = ax || [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  const e = [0, 1, 2].map((k) => Math.hypot(X[k] * r[0], Y[k] * r[1], Z[k] * r[2]));
  const i0 = 1 / r[0], i1 = 1 / r[1], i2 = 1 / r[2], rm = Math.min(r[0], r[1], r[2]);
  return {
    b: [c[0] - e[0], c[1] - e[1], c[2] - e[2], c[0] + e[0], c[1] + e[1], c[2] + e[2]],
    f(x, y, z) {
      const px = x - c[0], py = y - c[1], pz = z - c[2];
      const u = (px * X[0] + py * X[1] + pz * X[2]) * i0, v = (px * Y[0] + py * Y[1] + pz * Y[2]) * i1, w = (px * Z[0] + py * Z[1] + pz * Z[2]) * i2;
      const k0 = Math.sqrt(u * u + v * v + w * w);
      const k1 = Math.sqrt(u * u * i0 * i0 + v * v * i1 * i1 + w * w * i2 * i2);
      if (k1 < 1e-9) return -rm;
      const d = (k0 * (k0 - 1)) / k1;
      return d < -rm ? -rm : d;
    },
  };
}

/** Three unit vectors for `ell` / `loft`: `z` along `d`, `y` as near `up` as it can be, `x = y x z`. */
export function frameTo(d, up = [0, 1, 0]) {
  const Z = norm(d);
  let Y = madd(up, Z, -dot(up, Z));
  Y = len(Y) < 1e-6 ? norm(cross(Z, [1, 0, 0])) : norm(Y);
  return [cross(Y, Z), Y, Z];
}

/** Catmull-Rom value of the columns of `rows` at the fractional row `u`. */
function crRow(rows, u, k) {
  const n = rows.length;
  const i = Math.min(n - 2, Math.max(0, Math.floor(u))), t = u - i;
  const p1 = rows[i][k], p2 = rows[i + 1][k];
  const p0 = i > 0 ? rows[i - 1][k] : 2 * p1 - p2, p3 = i + 2 < n ? rows[i + 2][k] : 2 * p2 - p1;
  return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t * t * t);
}

/**
 * A loft: a body through sections that stand in their own planes (they may fan, as the sections of a horse do from
 * the barrel into the neck). `st[i]` = `{ c, u, s, rs, ru, rd, n, nd }`: centre (at the widest level), the unit
 * vectors up and to the side in the plane of the section, the half width, the height above and below the centre and
 * the exponents of the upper and lower half (2 = an ellipse; more = squarer). `o.sub` sections are put between two
 * given ones (2); `o.capA`, `o.capB`: how far the rounded ends reach out.
 */
export function loft(st, o = {}) {
  const nsub = o.sub || 2;
  const rows = st.map((s) => [...s.c, ...s.u, ...s.s, s.rs, s.ru, s.rd === undefined ? s.ru : s.rd, s.n || 2, s.nd || s.n || 2]);
  const M = (rows.length - 1) * nsub + 1;
  const W = 17;
  const A = new Float64Array(M * W); // c3 u3 s3 rs ru rd n nd | normal of the plane 3
  let pow = false;
  for (let i = 0; i < M; i++) {
    const v = i / nsub;
    for (let k = 0; k < 14; k++) A[i * W + k] = crRow(rows, v, k);
    const u = norm([A[i * W + 3], A[i * W + 4], A[i * W + 5]]);
    let s = [A[i * W + 6], A[i * W + 7], A[i * W + 8]];
    s = norm(madd(s, u, -dot(s, u)));
    for (let k = 0; k < 3; k++) {
      A[i * W + 3 + k] = u[k];
      A[i * W + 6 + k] = s[k];
    }
    for (let k = 9; k < 12; k++) A[i * W + k] = Math.max(1e-4, A[i * W + k]);
    if (Math.abs(A[i * W + 12] - 2) > 0.02 || Math.abs(A[i * W + 13] - 2) > 0.02) pow = true;
    const nn = cross(s, u);
    // the planes face along the loft
    A[i * W + 14] = nn[0];
    A[i * W + 15] = nn[1];
    A[i * W + 16] = nn[2];
  }
  const dir = [A[(M - 1) * W] - A[0], A[(M - 1) * W + 1] - A[1], A[(M - 1) * W + 2] - A[2]];
  let sgn = 0;
  for (let i = 0; i + 1 < M; i++) sgn += (A[(i + 1) * W] - A[i * W]) * A[i * W + 14] + (A[(i + 1) * W + 1] - A[i * W + 1]) * A[i * W + 15] + (A[(i + 1) * W + 2] - A[i * W + 2]) * A[i * W + 16];
  if (sgn < 0) for (let i = 0; i < M; i++) for (let k = 14; k < 17; k++) A[i * W + k] = -A[i * W + k];
  void dir;
  const capA = o.capA || 0.5 * Math.min(A[9], A[10]), capB = o.capB || 0.5 * Math.min(A[(M - 1) * W + 9], A[(M - 1) * W + 10]);
  const segBox = [];
  for (let i = 0; i + 1 < M; i++) {
    const r = (j) => Math.max(A[j * W + 9], A[j * W + 10], A[j * W + 11]) * 1.12 + (j === 0 ? capA : 0) + (j === M - 1 ? capB : 0);
    segBox.push(boxOf([[A[i * W], A[i * W + 1], A[i * W + 2]], [A[(i + 1) * W], A[(i + 1) * W + 1], A[(i + 1) * W + 2]]], [r(i), r(i + 1)]));
  }
  const section = (i, t, x, y, z, zz, cap) => {
    const a = i * W, b = a + W, m = 1 - t;
    const L = (k) => A[a + k] * m + A[b + k] * t;
    const px = x - L(0), py = y - L(1), pz = z - L(2);
    const v = px * L(3) + py * L(4) + pz * L(5), h = px * L(6) + py * L(7) + pz * L(8);
    const rs = L(9), rv = v >= 0 ? L(10) : L(11);
    const e = zz / cap;
    if (!pow) {
      const p = h / rs, q = v / rv;
      const k0 = Math.sqrt(p * p + q * q + e * e);
      const k1 = Math.sqrt((p * p) / (rs * rs) + (q * q) / (rv * rv) + (e * e) / (cap * cap));
      const rm = rs < rv ? rs : rv;
      if (k1 < 1e-9) return -rm;
      const d = (k0 * (k0 - 1)) / k1;
      return d < -rm ? -rm : d;
    }
    const n = v >= 0 ? L(12) : L(13);
    const p = Math.abs(h) / rs, q = Math.abs(v) / rv, w = Math.abs(e);
    const pp = Math.pow(p, n - 1), qq = Math.pow(q, n - 1), ww = zz ? Math.pow(w, n - 1) : 0;
    const sum = pp * p + qq * q + ww * w;
    const rm = rs < rv ? rs : rv;
    if (sum < 1e-9) return -rm;
    const k0 = Math.pow(sum, 1 / n);
    const g = Math.pow(k0, 1 - n) * Math.sqrt((pp / rs) * (pp / rs) + (qq / rv) * (qq / rv) + (ww / cap) * (ww / cap));
    if (g < 1e-9) return -rm;
    const d = (k0 - 1) / g;
    return d < -rm ? -rm : d;
  };
  const evalSegs = (list) => (x, y, z) => {
    let best = 1e9;
    for (let q = 0; q < list.length; q++) {
      const i = list[q];
      const a = i * W, b = a + W;
      const s0 = (x - A[a]) * A[a + 14] + (y - A[a + 1]) * A[a + 15] + (z - A[a + 2]) * A[a + 16];
      const s1 = (x - A[b]) * A[b + 14] + (y - A[b + 1]) * A[b + 15] + (z - A[b + 2]) * A[b + 16];
      let d;
      if (s0 < 0) {
        if (i > 0) continue;
        d = section(0, 0, x, y, z, s0, capA);
      } else if (s1 > 0) {
        if (i < M - 2) continue;
        d = section(i, 1, x, y, z, s1, capB);
      } else {
        const den = s0 - s1;
        d = section(i, den > 1e-12 ? s0 / den : 0, x, y, z, 0, 1);
      }
      if (d < best) best = d;
    }
    return best;
  };
  const all = segBox.map((_, i) => i);
  const bb = segBox[0].slice();
  for (const s of segBox) for (let k = 0; k < 3; k++) {
    bb[k] = Math.min(bb[k], s[k]);
    bb[k + 3] = Math.max(bb[k + 3], s[k + 3]);
  }
  return {
    b: bb,
    f: evalSegs(all),
    /** Only the segments that can matter inside the box `c` (the walk calls this for every block). */
    cull(c) {
      if (M < 6) return this;
      const keep = all.filter((i) => hit(segBox[i], c, 0));
      if (!keep.length) return null;
      if (keep.length === all.length) return this;
      const b = segBox[keep[0]].slice();
      for (const i of keep) for (let k = 0; k < 3; k++) {
        b[k] = Math.min(b[k], segBox[i][k]);
        b[k + 3] = Math.max(b[k + 3], segBox[i][k + 3]);
      }
      return { f: evalSegs(keep), b };
    },
  };
}

/**
 * A tube through `path` with the radii `r`: a number, one per point (numbers or `[across, thick, below]`), or one such
 * `[across, thick]` for the whole of a path with more points than that: a lock of hair, a fold, a strap, a tail. `o.up`: the direction of the thickness of a flat tube (a vector, or one per point); `o.sub`.
 */
export function tube(path, r, o = {}) {
  const n = path.length;
  const same = Array.isArray(r) && r.length < n && typeof r[0] === 'number';
  const R = (i) => (Array.isArray(r) && !same ? r[i] : typeof r === 'function' ? r(i / (n - 1)) : r);
  let up0 = null;
  const st = path.map((p, i) => {
    const t = norm(sub(path[Math.min(n - 1, i + 1)], path[Math.max(0, i - 1)]));
    let u = Array.isArray(o.up && o.up[0]) ? o.up[i] : o.up || up0 || (Math.abs(t[1]) < 0.9 ? [0, 1, 0] : [0, 0, 1]);
    u = norm(madd(u, t, -dot(u, t)));
    up0 = u;
    const q = R(i);
    const rs = Array.isArray(q) ? q[0] : q, ru = Array.isArray(q) ? q[1] : q;
    return { c: p, u, s: cross(t, u), rs, ru, rd: Array.isArray(q) && q[2] !== undefined ? q[2] : ru, n: o.n };
  });
  return loft(st, { sub: o.sub || 2, capA: o.capA, capB: o.capB });
}

/**
 * Several masses `[{ p, k }]` melted together first, then added to the clay as one, so that their own softness stays
 * theirs: the folds of a cloak, the tufts of a hide.
 */
export function group(items) {
  const b = items[0].p.b.slice();
  for (const q of items) for (let k = 0; k < 3; k++) {
    b[k] = Math.min(b[k], q.p.b[k]);
    b[k + 3] = Math.max(b[k + 3], q.p.b[k + 3]);
  }
  return {
    b,
    f(x, y, z) {
      let D = 1e3;
      for (let i = 0; i < items.length; i++) {
        const q = items[i], k = q.k, c = q.p.b, m = D + k;
        const dx = x < c[0] ? c[0] - x : x > c[3] ? x - c[3] : 0;
        if (dx > m) continue;
        const dy = y < c[1] ? c[1] - y : y > c[4] ? y - c[4] : 0;
        if (dy > m) continue;
        const dz = z < c[2] ? c[2] - z : z > c[5] ? z - c[5] : 0;
        if (dz > m || (m > 0 && dx * dx + dy * dy + dz * dz > m * m)) continue;
        const d = q.p.f(x, y, z);
        const h = k - Math.abs(D - d);
        D = D < d ? D : d;
        if (h > 0) D -= (h * h) / (4 * k);
      }
      return D;
    },
    cull(c) {
      const keep = [];
      for (const q of items) {
        if (!hit(q.p.b, c, q.k)) continue;
        const e = q.k, p = q.p.cull ? q.p.cull([c[0] - e, c[1] - e, c[2] - e, c[3] + e, c[4] + e, c[5] + e]) : q.p;
        if (p) keep.push(p === q.p ? q : { p, k: q.k });
      }
      return keep.length ? group(keep) : null;
    },
  };
}

/** Do the boxes `a` and `b`, the first grown by `e`, meet? */
export const hit = (a, b, e) => a[0] - e <= b[3] && a[3] + e >= b[0] && a[1] - e <= b[4] && a[4] + e >= b[1] && a[2] - e <= b[5] && a[5] + e >= b[2];

/** Squared distance from a point to a triangle stored at `T[o..o+8]`. */
function triD2(T, o, x, y, z) {
  const ax = T[o], ay = T[o + 1], az = T[o + 2];
  const abx = T[o + 3] - ax, aby = T[o + 4] - ay, abz = T[o + 5] - az, acx = T[o + 6] - ax, acy = T[o + 7] - ay, acz = T[o + 8] - az;
  const apx = x - ax, apy = y - ay, apz = z - az;
  const d1 = abx * apx + aby * apy + abz * apz, d2 = acx * apx + acy * apy + acz * apz;
  let v = 0, w = 0;
  if (d1 > 0 || d2 > 0) {
    const bpx = apx - abx, bpy = apy - aby, bpz = apz - abz;
    const d3 = abx * bpx + aby * bpy + abz * bpz, d4 = acx * bpx + acy * bpy + acz * bpz;
    if (d3 >= 0 && d4 <= d3) v = 1;
    else {
      const vc = d1 * d4 - d3 * d2;
      if (vc <= 0 && d1 >= 0 && d3 <= 0) v = d1 / (d1 - d3);
      else {
        const cpx = apx - acx, cpy = apy - acy, cpz = apz - acz;
        const d5 = abx * cpx + aby * cpy + abz * cpz, d6 = acx * cpx + acy * cpy + acz * cpz;
        if (d6 >= 0 && d5 <= d6) w = 1;
        else {
          const vb = d5 * d2 - d1 * d6;
          if (vb <= 0 && d2 >= 0 && d6 <= 0) w = d2 / (d2 - d6);
          else {
            const va = d3 * d6 - d5 * d4;
            if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) {
              w = (d4 - d3) / (d4 - d3 + (d5 - d6));
              v = 1 - w;
            } else {
              const den = 1 / (va + vb + vc);
              v = vb * den;
              w = vc * den;
            }
          }
        }
      }
    }
  }
  const dx = apx - abx * v - acx * w, dy = apy - aby * v - acy * w, dz = apz - abz * v - acz * w;
  return dx * dx + dy * dy + dz * dz;
}

/**
 * A sheet of cloth or hide of thickness `2 th` over a grid of points `P[i][j]` (its folds are in the points);
 * `th` may be a function of `(i, j)` in grid indices for hems that thin out or roll up.
 */
export function sheet(P, th) {
  const R = P.length, C = P[0].length;
  const T = [], H = [], B = [];
  const hh = (i, j) => (typeof th === 'function' ? th(i, j) : th);
  const put = (a, b, c, h) => {
    if (len(cross(sub(b, a), sub(c, a))) < 1e-12) return;
    T.push(...a, ...b, ...c);
    H.push(h);
    B.push(boxOf([a, b, c], h));
  };
  for (let i = 0; i + 1 < R; i++) for (let j = 0; j + 1 < C; j++) {
    const h = (hh(i, j) + hh(i + 1, j) + hh(i, j + 1) + hh(i + 1, j + 1)) / 4;
    if ((i + j) % 2) {
      put(P[i][j], P[i][j + 1], P[i + 1][j + 1], h);
      put(P[i][j], P[i + 1][j + 1], P[i + 1][j], h);
    } else {
      put(P[i][j], P[i][j + 1], P[i + 1][j], h);
      put(P[i][j + 1], P[i + 1][j + 1], P[i + 1][j], h);
    }
  }
  const TT = Float64Array.from(T);
  const bb = B[0].slice();
  for (const s of B) for (let k = 0; k < 3; k++) {
    bb[k] = Math.min(bb[k], s[k]);
    bb[k + 3] = Math.max(bb[k + 3], s[k + 3]);
  }
  const make = (list) => ({
    b: bb,
    f(x, y, z) {
      let best = 1e9;
      for (let q = 0; q < list.length; q++) {
        const i = list[q];
        const d = Math.sqrt(triD2(TT, i * 9, x, y, z)) - H[i];
        if (d < best) best = d;
      }
      return best;
    },
    cull: (c) => {
      const l = list.filter((i) => hit(B[i], c, 0));
      return l.length ? make(l) : null;
    },
  });
  return make(H.map((_, i) => i));
}

/* ------------------------------------------------------------------------------------------- the field */

const UNION = 0, CUT = 1, BUMP = 2, KEEP = 3;

export class Clay {
  constructor() {
    this.L = [];
    /** Radii are never thinner than this (set for the coarse levels, so that a leg does not vanish). */
    this.grow = 0;
  }

  /** Add a mass, melted into what is there over the width `k` (metres; 0 = laid on it with a sharp line). */
  add(p, k = 0) {
    this.L.push({ op: UNION, f: p.f, b: p.b, k: Math.max(k, 1e-6), src: p });
    return this;
  }
  /** Take a mass away (a groove, a nostril), the edge softened over `k`. */
  cut(p, k = 0) {
    this.L.push({ op: CUT, f: p.f, b: p.b, k: Math.max(k, 1e-6), src: p });
    return this;
  }
  /** Keep only what lies inside `p` (a flat cut). */
  keep(p, k = 0) {
    this.L.push({ op: KEEP, f: p.f, b: [-1e9, -1e9, -1e9, 1e9, 1e9, 1e9], k: Math.max(k, 1e-6), src: p });
    return this;
  }
  /**
   * Raise the surface by `amp` (metres; negative sinks it) round `c`: a bell with the radii `r` along the axes `ax`.
   * `h(x, y, z)` instead of a bell: any relief (fur, bark) inside the box `b`, with `max` its greatest height.
   */
  bump(c, r, amp, ax) {
    const [X, Y, Z] = ax || [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
    const i0 = 1 / r[0], i1 = 1 / r[1], i2 = 1 / r[2];
    const e = [0, 1, 2].map((k) => 1.9 * Math.hypot(X[k] * r[0], Y[k] * r[1], Z[k] * r[2]));
    this.L.push({
      op: BUMP, k: Math.abs(amp), b: [c[0] - e[0], c[1] - e[1], c[2] - e[2], c[0] + e[0], c[1] + e[1], c[2] + e[2]],
      f(x, y, z) {
        const px = x - c[0], py = y - c[1], pz = z - c[2];
        const u = (px * X[0] + py * X[1] + pz * X[2]) * i0, v = (px * Y[0] + py * Y[1] + pz * Y[2]) * i1, w = (px * Z[0] + py * Z[1] + pz * Z[2]) * i2;
        const q = u * u + v * v + w * w;
        if (q > 3.6) return 0;
        const s = 1 - q / 3.6;
        return amp * s * s * s;
      },
    });
    return this;
  }
  /** Any relief: `h(x, y, z)` metres added to the surface inside the box `b`; `max` = its greatest height. */
  relief(h, b, max) {
    this.L.push({ op: BUMP, f: h, b, k: max });
    return this;
  }

  /** The value of the field (all primitives). */
  at(x, y, z) {
    return evalList(this.L, x, y, z) - this.grow;
  }

  /** Move `p` onto the surface along the gradient (a few Newton steps): seats, straps and hems find the body so. */
  snap(p, off = 0, steps = 6) {
    let q = p.slice();
    for (let i = 0; i < steps; i++) {
      const d = this.at(q[0], q[1], q[2]) - off;
      const n = this.normal(q);
      q = madd(q, n, -clamp(d, -0.3, 0.3));
      if (Math.abs(d) < 1e-4) break;
    }
    return q;
  }
  /** The direction out of the surface near `p`. */
  normal(p, e = 0.004) {
    const [x, y, z] = p;
    return norm([this.at(x + e, y, z) - this.at(x - e, y, z), this.at(x, y + e, z) - this.at(x, y - e, z), this.at(x, y, z + e) - this.at(x, y, z - e)]);
  }

  /** The box of all masses. */
  bounds() {
    const b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
    for (const p of this.L) if (p.op === UNION) for (let k = 0; k < 3; k++) {
      b[k] = Math.min(b[k], p.b[k] - this.grow);
      b[k + 3] = Math.max(b[k + 3], p.b[k + 3] + this.grow);
    }
    return b;
  }

  /**
   * Skin the field and write it into the Geo with its current material, through the statue finish.
   * `cell`: size of the cells (m); `ao`: how far hollows are felt (m; default 5 cells); `H`: the scale of the
   * weathering; `eps`: the reach of the normals (default 0.35 cell). `only` / `skip`: balls `{ c, r }`: skin only
   * what is inside them, or all but that (a head gets a finer cell than the body: the two skins meet on the exact
   * surface and overlap by a cell). `finish: false` leaves out the statue finish (stone); `paint(p, n, cavity)` is
   * called before every vertex and may set the material and `g.ao`. Returns `{ tris, verts, holes }`.
   */
  emit(g, o) {
    const cell = o.cell, grow = this.grow;
    const F = o.finish === false ? null : new Finish(g, o.H || 3, true);
    const aoR = o.ao || cell * 5;
    const eps = o.eps || cell * 0.35;
    const B = this.bounds();
    const org = [0, 1, 2].map((k) => Math.floor(B[k] / cell) * cell - cell * 2.37);
    const N = [0, 1, 2].map((k) => Math.ceil((B[k + 3] - org[k]) / cell) + 3);
    const S = 8, S1 = S + 1;
    let top = S;
    while (top < Math.max(...N)) top *= 2;
    const blocks = new Map(), shared = new Map(), NN = top + 1;
    const BK = 4096;
    const key = (i, j, k) => (i * BK + j) * BK + k;
    const verts = []; // px py pz of the raw net vertices
    const vBlock = [], vGrad = [];
    const nodeBox = [0, 0, 0, 0, 0, 0];
    const samples = new Float64Array(S1 * S1 * S1);
    const filter = (L, bx, pad) => {
      const out = [];
      for (const p of L) {
        if (!hit(p.b, bx, p.k + pad)) continue;
        out.push(p);
      }
      return out;
    };
    const walk = (i, j, k, size, L, wide) => {
      if (i * 1 >= N[0] || j >= N[1] || k >= N[2]) return;
      const half = (size * cell) / 2;
      const cx = org[0] + i * cell + half, cy = org[1] + j * cell + half, cz = org[2] + k * cell + half;
      nodeBox[0] = cx - half;
      nodeBox[1] = cy - half;
      nodeBox[2] = cz - half;
      nodeBox[3] = cx + half;
      nodeBox[4] = cy + half;
      nodeBox[5] = cz + half;
      const bx = nodeBox.slice();
      if (o.only) {
        let near = false;
        for (const q of o.only) if (Math.hypot(cx - q.c[0], cy - q.c[1], cz - q.c[2]) < q.r + half * 1.7321 + 2 * cell) near = true;
        if (!near) return;
      }
      if (o.skip) {
        for (const q of o.skip) if (Math.hypot(cx - q.c[0], cy - q.c[1], cz - q.c[2]) < q.r - half * 1.7321 - 3 * cell) return;
      }
      const l2 = filter(L, bx, grow + cell);
      let any = false;
      for (const p of l2) if (p.op === UNION) {
        any = true;
        break;
      }
      if (!any) return;
      if (size <= 32) {
        const d = evalList(l2, cx, cy, cz) - grow;
        if (Math.abs(d) > half * 1.7321 * 1.55 + cell) return;
      }
      const w2 = filter(wide, bx, grow + aoR + cell);
      if (size > S) {
        const h = size / 2;
        for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) for (let c = 0; c < 2; c++) walk(i + a * h, j + b * h, k + c * h, h, l2, w2);
        return;
      }
      leaf(i, j, k, bx, l2, w2);
    };
    const far = new Float64Array(8), FAR = (2 * 1.7321 * 2 + 1) * cell;
    const leaf = (i, j, k, bx, l2, w2) => {
      // 9 x 9 x 9 samples, a vertex in every cell the surface passes
      const cb = [bx[0] - cell, bx[1] - cell, bx[2] - cell, bx[3] + cell, bx[4] + cell, bx[5] + cell];
      const l3 = cullAll(l2, cb, grow);
      // an eighth of the block whose middle is far from the surface is all inside or all outside: its sign is enough
      let open = 0;
      for (let n = 0; n < 8; n++) {
        const d = evalList(l3, org[0] + (i + (n >> 2) * 4 + 2) * cell, org[1] + (j + ((n >> 1) & 1) * 4 + 2) * cell, org[2] + (k + (n & 1) * 4 + 2) * cell) - grow;
        far[n] = Math.abs(d) > FAR ? d : 0;
        if (!far[n] || far[n] < 0 !== far[0] < 0) open++;
      }
      if (!open) return;
      let q = 0, neg = 0;
      for (let a = 0; a < S1; a++) for (let b = 0; b < S1; b++) for (let c = 0; c < S1; c++) {
        const a0 = a < 5 ? 0 : 4, a1 = a < 4 ? 0 : 4, b0 = b < 5 ? 0 : 2, b1 = b < 4 ? 0 : 2, c0 = c < 5 ? 0 : 1, c1 = c < 4 ? 0 : 1;
        const e = far[a0 + b0 + c0];
        if (e && far[a1 + b1 + c1] && far[a0 + b0 + c1] && far[a0 + b1 + c0] && far[a0 + b1 + c1] && far[a1 + b0 + c0] && far[a1 + b0 + c1] && far[a1 + b1 + c0]) {
          samples[q++] = e;
          if (e < 0) neg++;
          continue;
        }
        // the nodes on the common sides of the blocks are measured once: both sides must agree where the surface is
        let v, id = -1;
        if (a % S === 0 || b % S === 0 || c % S === 0) {
          id = ((i + a) * NN + j + b) * NN + k + c;
          v = shared.get(id);
        }
        if (v === undefined) {
          v = evalList(l3, org[0] + (i + a) * cell, org[1] + (j + b) * cell, org[2] + (k + c) * cell) - grow;
          if (id >= 0) shared.set(id, v);
        }
        samples[q++] = v;
        if (v < 0) neg++;
      }
      if (!neg || neg === q) return;
      const ids = new Int32Array(S * S * S).fill(-1);
      const wb = [cb[0] - aoR, cb[1] - aoR, cb[2] - aoR, cb[3] + aoR, cb[4] + aoR, cb[5] + aoR];
      const blk = { i, j, k, ids, L: l3, W: F || o.paint ? cullAll(w2, wb, grow) : null, s: samples.slice() };
      for (let a = 0; a < S; a++) for (let b = 0; b < S; b++) for (let c = 0; c < S; c++) {
        const o0 = (a * S1 + b) * S1 + c;
        let m = 0, x = 0, y = 0, z = 0;
        for (let e = 0; e < 12; e++) {
          const E = EDGES[e];
          const v0 = samples[o0 + (E[0] * S1 + E[1]) * S1 + E[2]], v1 = samples[o0 + (E[3] * S1 + E[4]) * S1 + E[5]];
          if (v0 < 0 === v1 < 0) continue;
          const t = v0 / (v0 - v1);
          x += E[0] + (E[3] - E[0]) * t;
          y += E[1] + (E[4] - E[1]) * t;
          z += E[2] + (E[5] - E[2]) * t;
          m++;
        }
        if (!m) continue;
        ids[(a * S + b) * S + c] = verts.length / 3;
        verts.push(org[0] + (i + a + x / m) * cell, org[1] + (j + b + y / m) * cell, org[2] + (k + c + z / m) * cell);
        vBlock.push(blk);
        const s8 = (p, q2, r2) => samples[o0 + (p * S1 + q2) * S1 + r2];
        const f = 0.25 / cell;
        vGrad.push(f * (s8(1, 0, 0) + s8(1, 1, 0) + s8(1, 0, 1) + s8(1, 1, 1) - s8(0, 0, 0) - s8(0, 1, 0) - s8(0, 0, 1) - s8(0, 1, 1)),
          f * (s8(0, 1, 0) + s8(1, 1, 0) + s8(0, 1, 1) + s8(1, 1, 1) - s8(0, 0, 0) - s8(1, 0, 0) - s8(0, 0, 1) - s8(1, 0, 1)),
          f * (s8(0, 0, 1) + s8(1, 0, 1) + s8(0, 1, 1) + s8(1, 1, 1) - s8(0, 0, 0) - s8(1, 0, 0) - s8(0, 1, 0) - s8(1, 1, 0)));
      }
      blocks.set(key(i / S, j / S, k / S), blk);
    };
    walk(0, 0, 0, top, this.L, this.L);
    // the walk trusts the distances; where one of them was too long and a block was passed over, its neighbours show
    // it: an edge of the lattice crossed on their common side. Those blocks are built now.
    for (let round = 0, list = [...blocks.values()]; round < 5 && list.length; round++) {
      const miss = new Map();
      for (const b of list) {
        const s = b.s;
        for (let side = 0; side < 6; side++) {
          const ax = side >> 1, hi = side & 1;
          const o3 = [b.i, b.j, b.k];
          o3[ax] += hi ? S : -S;
          if (o3[ax] < 0 || blocks.has(key(o3[0] / S, o3[1] / S, o3[2] / S))) continue;
          let neg = 0;
          for (let p = 0; p < S1; p++) for (let q = 0; q < S1; q++) {
            const c = ax === 0 ? [hi ? S : 0, p, q] : ax === 1 ? [p, hi ? S : 0, q] : [p, q, hi ? S : 0];
            if (s[(c[0] * S1 + c[1]) * S1 + c[2]] < 0) neg++;
          }
          if (neg && neg < S1 * S1) miss.set(key(o3[0] / S, o3[1] / S, o3[2] / S), o3);
        }
      }
      list = [];
      for (const [kk, [i, j, k]] of miss) {
        const bx = [org[0] + i * cell, org[1] + j * cell, org[2] + k * cell, org[0] + (i + S) * cell, org[1] + (j + S) * cell, org[2] + (k + S) * cell];
        if (o.only && !o.only.some((q) => Math.hypot((bx[0] + bx[3]) / 2 - q.c[0], (bx[1] + bx[4]) / 2 - q.c[1], (bx[2] + bx[5]) / 2 - q.c[2]) < q.r + S * cell * 0.87 + 2 * cell)) continue;
        if (o.skip && o.skip.some((q) => Math.hypot((bx[0] + bx[3]) / 2 - q.c[0], (bx[1] + bx[4]) / 2 - q.c[1], (bx[2] + bx[5]) / 2 - q.c[2]) < q.r - S * cell * 0.87 - 3 * cell)) continue;
        leaf(i, j, k, bx, filter(this.L, bx, grow + cell), filter(this.L, bx, grow + aoR + cell));
        if (blocks.has(kk)) list.push(blocks.get(kk));
      }
    }

    // quads round every edge of the lattice the surface crosses
    const T = [];
    let holes = 0;
    const cellId = (i, j, k) => {
      const b = blocks.get(key(Math.floor(i / S), Math.floor(j / S), Math.floor(k / S)));
      return b ? b.ids[((i % S) * S + (j % S)) * S + (k % S)] : -1;
    };
    for (const b of blocks.values()) {
      const s = b.s;
      for (let a = 0; a < S; a++) for (let bb = 0; bb < S; bb++) for (let c = 0; c < S; c++) {
        const o0 = (a * S1 + bb) * S1 + c;
        const v0 = s[o0];
        const i = b.i + a, j = b.j + bb, k = b.k + c;
        for (let ax = 0; ax < 3; ax++) {
          const v1 = s[o0 + (ax === 0 ? S1 * S1 : ax === 1 ? S1 : 1)];
          if (v0 < 0 === v1 < 0) continue;
          let q;
          if (ax === 0) q = [cellId(i, j - 1, k - 1), cellId(i, j, k - 1), cellId(i, j, k), cellId(i, j - 1, k)];
          else if (ax === 1) q = [cellId(i - 1, j, k - 1), cellId(i - 1, j, k), cellId(i, j, k), cellId(i, j, k - 1)];
          else q = [cellId(i - 1, j - 1, k), cellId(i, j - 1, k), cellId(i, j, k), cellId(i - 1, j, k)];
          if (o.only || o.skip) {
            const x = org[0] + i * cell, y = org[1] + j * cell, z = org[2] + k * cell;
            if (o.only && !o.only.some((s2) => Math.hypot(x - s2.c[0], y - s2.c[1], z - s2.c[2]) < s2.r)) continue;
            if (o.skip && o.skip.some((s2) => Math.hypot(x - s2.c[0], y - s2.c[1], z - s2.c[2]) < s2.r - cell * 1.2)) continue;
          }
          if (q[0] < 0 || q[1] < 0 || q[2] < 0 || q[3] < 0) {
            holes++;
            continue;
          }
          if (v0 >= 0) q.reverse();
          T.push(q[0], q[1], q[2], q[3]);
        }
      }
    }

    // onto the exact surface; the normal and the hollows from the field
    const nv = verts.length / 3;
    const N3 = new Float32Array(nv * 3), cav = new Float32Array(nv);
    for (let v = 0; v < nv; v++) {
      const { L, W } = vBlock[v];
      let x = verts[v * 3], y = verts[v * 3 + 1], z = verts[v * 3 + 2];
      let gx = 0, gy = 1, gz = 0;
      {
        // the first step with the slope of the lattice: it costs nothing but the distance
        const d = evalList(L, x, y, z) - grow;
        const g0 = vGrad[v * 3], g1 = vGrad[v * 3 + 1], g2 = vGrad[v * 3 + 2], l = Math.sqrt(g0 * g0 + g1 * g1 + g2 * g2);
        if (l > 0.3) {
          const st = clamp(d / l, -cell * 0.6, cell * 0.6) / l;
          x -= g0 * st;
          y -= g1 * st;
          z -= g2 * st;
        }
      }
      for (let it = 0; it < 1; it++) {
        const d = evalList(L, x, y, z) - grow;
        // tetrahedral differences
        const e = eps * 0.7;
        const a = evalList(L, x + e, y - e, z - e) - grow, b = evalList(L, x - e, y - e, z + e) - grow, c = evalList(L, x - e, y + e, z - e) - grow, f = evalList(L, x + e, y + e, z + e) - grow;
        gx = a - b - c + f;
        gy = -a - b + c + f;
        gz = -a + b - c + f;
        const l2 = gx * gx + gy * gy + gz * gz;
        if (l2 < 1e-18) {
          gx = 0;
          gy = 1;
          gz = 0;
          break;
        }
        const lg = Math.sqrt(l2), slope = Math.max(lg / (4 * e), 0.5);
        const st = clamp(d / slope, -cell * 0.6, cell * 0.6);
        gx /= lg;
        gy /= lg;
        gz /= lg;
        x -= gx * st;
        y -= gy * st;
        z -= gz * st;
      }
      verts[v * 3] = x;
      verts[v * 3 + 1] = y;
      verts[v * 3 + 2] = z;
      N3[v * 3] = gx;
      N3[v * 3 + 1] = gy;
      N3[v * 3 + 2] = gz;
      if (F || o.paint) {
        const r1 = aoR * 0.3, r2 = aoR;
        const d1 = evalList(W, x + gx * r1, y + gy * r1, z + gz * r1) - grow, d2 = evalList(W, x + gx * r2, y + gy * r2, z + gz * r2) - grow;
        cav[v] = clamp((1 - d1 / r1) * 0.55 + (1 - d2 / r2) * 0.55, 0, 1);
      }
    }
    const id = new Int32Array(nv).fill(-1);
    const wr = (v) => {
      if (id[v] < 0) {
        const p = [verts[v * 3], verts[v * 3 + 1], verts[v * 3 + 2]], n = [N3[v * 3], N3[v * 3 + 1], N3[v * 3 + 2]];
        if (o.paint) o.paint(p, n, cav[v]);
        id[v] = F ? F.vert(p, n, cav[v]) : g.vert(p[0], p[1], p[2], n[0], n[1], n[2]);
      }
      return id[v];
    };
    let tris = 0;
    const bent = (a, b, c) => {
      // how far the triangle turns away from the normals of the field
      const ax = verts[a * 3], ay = verts[a * 3 + 1], az = verts[a * 3 + 2];
      const ux = verts[b * 3] - ax, uy = verts[b * 3 + 1] - ay, uz = verts[b * 3 + 2] - az, vx = verts[c * 3] - ax, vy = verts[c * 3 + 1] - ay, vz = verts[c * 3 + 2] - az;
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const l = Math.sqrt(nx * nx + ny * ny + nz * nz);
      if (l < 1e-14) return -2;
      return (nx * (N3[a * 3] + N3[b * 3] + N3[c * 3]) + ny * (N3[a * 3 + 1] + N3[b * 3 + 1] + N3[c * 3 + 1]) + nz * (N3[a * 3 + 2] + N3[b * 3 + 2] + N3[c * 3 + 2])) / (l * 3);
    };
    for (let t = 0; t < T.length; t += 4) {
      const [a, b, c, d] = [T[t], T[t + 1], T[t + 2], T[t + 3]];
      // the diagonal that lies better on the surface
      const q1 = Math.min(bent(a, b, c), bent(a, c, d)), q2 = Math.min(bent(a, b, d), bent(b, c, d));
      const tr = q1 >= q2 ? [a, b, c, a, c, d] : [a, b, d, b, c, d];
      for (let k = 0; k < 6; k += 3) {
        if (bent(tr[k], tr[k + 1], tr[k + 2]) === -2) continue;
        g.tri(wr(tr[k]), wr(tr[k + 1]), wr(tr[k + 2]));
        tris++;
      }
    }
    return { tris, verts: nv, holes };
  }
}

/** The masses of `L` cut down to what can matter inside the box `c`. */
function cullAll(L, c, grow) {
  const out = [];
  for (const p of L) {
    if (!p.src || !p.src.cull) {
      out.push(p);
      continue;
    }
    const e = p.k + grow;
    const q = p.src.cull([c[0] - e, c[1] - e, c[2] - e, c[3] + e, c[4] + e, c[5] + e]);
    if (q) out.push({ op: p.op, k: p.k, f: q.f, b: q.b });
  }
  return out;
}

/** The twelve edges of a cell, corner to corner. */
const EDGES = [
  [0, 0, 0, 1, 0, 0], [0, 1, 0, 1, 1, 0], [0, 0, 1, 1, 0, 1], [0, 1, 1, 1, 1, 1],
  [0, 0, 0, 0, 1, 0], [1, 0, 0, 1, 1, 0], [0, 0, 1, 0, 1, 1], [1, 0, 1, 1, 1, 1],
  [0, 0, 0, 0, 0, 1], [1, 0, 0, 1, 0, 1], [0, 1, 0, 0, 1, 1], [1, 1, 0, 1, 1, 1],
];

function evalList(L, x, y, z) {
  let D = 1e3;
  for (let i = 0; i < L.length; i++) {
    const p = L[i];
    const op = p.op, k = p.k;
    if (op === BUMP) {
      if (D < 4 * k + 0.5) D -= p.f(x, y, z);
      continue;
    }
    if (op === UNION) {
      // too far to matter: the box of the mass is farther away than what is here already
      const b = p.b, m = D + k;
      const dx = x < b[0] ? b[0] - x : x > b[3] ? x - b[3] : 0;
      if (dx > m) continue;
      const dy = y < b[1] ? b[1] - y : y > b[4] ? y - b[4] : 0;
      if (dy > m) continue;
      const dz = z < b[2] ? b[2] - z : z > b[5] ? z - b[5] : 0;
      if (dz > m || (m > 0 && dx * dx + dy * dy + dz * dz > m * m)) continue;
    }
    const d = p.f(x, y, z);
    if (op === UNION) {
      const h = k - Math.abs(D - d);
      D = D < d ? D : d;
      if (h > 0) D -= (h * h) / (4 * k);
    } else {
      const e = op === CUT ? -d : d;
      const h = k - Math.abs(D - e);
      D = D > e ? D : e;
      if (h > 0) D += (h * h) / (4 * k);
    }
  }
  return D;
}
