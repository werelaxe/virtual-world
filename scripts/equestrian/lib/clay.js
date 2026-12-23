/**
 * Clay: a statue modelled the way a sculptor models it, by adding and taking away soft masses, and skinned as one
 * surface. Bones, muscles, locks of hair and folds are primitives of a signed distance field (`cone`, `ell`,
 * `loft`, `sheet`, `soup` of soup.js, or any function), joined by smooth unions, cut by smooth subtractions, raised by
 * bumps; cast.js finds the surface of the `field()` offline. Nothing of this travels to the player.
 *
 * Every primitive is `{ f(x, y, z) -> distance (negative inside), b: [x0, y0, z0, x1, y1, z1] }`; distances may be
 * first-order approximations, but must not be much larger than the true ones.
 */
import { add, sub, mul, madd, dot, cross, len, norm, clamp, smooth, mix, noise3, prng } from '../../../src/world/landmark/kit/figure/mesh.js';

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
 * given ones (6: fewer show as facets in polished bronze); `o.capA`, `o.capB`: how far the rounded ends reach out.
 */
export function loft(st, o = {}) {
  const nsub = Math.max(6, o.sub || 0);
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
    // (the exponent changes gradually at the widest level: past the ends of the loft a change at once would be a step)
    let e2 = v / rv + 0.5;
    e2 = e2 <= 0 ? 0 : e2 >= 1 ? 1 : e2 * e2 * (3 - 2 * e2);
    const n = L(13) + (L(12) - L(13)) * e2;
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
   * The clay as a field that scripts/horse-tamers/lib/mesh.js can skin: `f(x, y, z)`, its box `f.b`, and `f.local(centre,
   * radius)`, a lighter field with only the masses that matter inside that ball.
   */
  field() {
    const make = (L) => {
      const f = (x, y, z) => evalList(L, x, y, z);
      f.local = (c, r) => {
        const e = r + 0.04, bx = [c[0] - e, c[1] - e, c[2] - e, c[0] + e, c[1] + e, c[2] + e], near = L.filter((p) => hit(p.b, bx, p.far));
        return make(cullAll(near, bx, 0));
      };
      return f;
    };
    // a mass out of reach of the surface still bends the seam between two others: it stays while it is nearer than its own
    // softness and the greatest one that follows (else the skin steps by a millimetre from block to block)
    let k = 0;
    const all = this.L.map((p) => ({ ...p, far: p.k }));
    for (let i = all.length - 1; i >= 0; i--) {
      all[i].far += k;
      if (all[i].op === UNION) k = Math.max(k, all[i].k);
    }
    const f = make(all);
    f.b = this.bounds();
    return f;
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
    const e = (p.far === undefined ? p.k : p.far) + grow;
    const q = p.src.cull([c[0] - e, c[1] - e, c[2] - e, c[3] + e, c[4] + e, c[5] + e]);
    if (q) out.push(q === p.src ? p : { op: p.op, k: p.k, far: p.far, f: q.f, b: q.b, src: q });
  }
  return out;
}

function evalList(L, x, y, z) {
  let D = 1e3;
  for (let i = 0; i < L.length; i++) {
    const p = L[i];
    const op = p.op, k = p.k, m = D + k;
    if (op === BUMP) {
      if (D < 4 * k + 0.5) D -= p.f(x, y, z);
      continue;
    }
    if (op === UNION) {
      // too far to matter: the box of the mass is farther away than what is here already
      const b = p.b;
      const dx = x < b[0] ? b[0] - x : x > b[3] ? x - b[3] : 0;
      if (dx > m) continue;
      const dy = y < b[1] ? b[1] - y : y > b[4] ? y - b[4] : 0;
      if (dy > m) continue;
      const dz = z < b[2] ? b[2] - z : z > b[5] ? z - b[5] : 0;
      if (dz > m || (m > 0 && dx * dx + dy * dy + dz * dz > m * m)) continue;
    }
    const d = p.f(x, y, z, op === UNION ? m : 1e9);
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
