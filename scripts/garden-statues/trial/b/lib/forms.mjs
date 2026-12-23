/**
 * Forms a carving spec is written with: vectors and frames, curves, and the two ways a shape reaches the volume:
 * as spheres strung along curves and spread over sheets (`tube`, `ribbon`, `sheet`: free forms with thickness
 * and undercut edges), or as an analytic distance function (`ellipsoid`, `capsule`, `roundCone`, `box`, `torus`:
 * solid masses).
 */

export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
export const madd = (a, b, s) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = (a) => Math.hypot(a[0], a[1], a[2]);
export const norm = (a) => {
  const l = len(a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
export const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const mix = (a, b, t) => a + (b - a) * t;
export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
/** 0 below `a`, 1 above `b`, smooth between (works with a > b too). */
export const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
/** A bump: 1 at 0, 0 at |x| >= 1, smooth. */
export const bump = (x) => {
  const t = 1 - x * x;
  return t <= 0 ? 0 : t * t;
};

/** A deterministic random stream (mulberry32). */
export function rng(seed) {
  let a = seed >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * A frame: an origin and three axes. `F.at([x, y, z])` gives the world point of local coordinates,
 * `F.dir(v)` turns a direction, `F.local(p)` goes back.
 */
export function frame(o, X, Y, Z) {
  return {
    o, X, Y, Z,
    at: (p) => [o[0] + X[0] * p[0] + Y[0] * p[1] + Z[0] * p[2], o[1] + X[1] * p[0] + Y[1] * p[1] + Z[1] * p[2], o[2] + X[2] * p[0] + Y[2] * p[1] + Z[2] * p[2]],
    dir: (p) => [X[0] * p[0] + Y[0] * p[1] + Z[0] * p[2], X[1] * p[0] + Y[1] * p[1] + Z[1] * p[2], X[2] * p[0] + Y[2] * p[1] + Z[2] * p[2]],
    local: (p) => {
      const d = [p[0] - o[0], p[1] - o[1], p[2] - o[2]];
      return [dot(d, X), dot(d, Y), dot(d, Z)];
    },
  };
}

/** A frame from an origin, a forward axis and an up hint. */
export function frameLook(o, fwd, up = [0, 1, 0]) {
  const Z = norm(fwd);
  const X = norm(cross(up, Z));
  const Y = cross(Z, X);
  return frame(o, X, Y, Z);
}

/* --------------------------------------------------------------------------------------------- curves */

/**
 * A smooth curve through points (Catmull-Rom, uniform), each point `[x, y, z, ...extra]`: the extras (a radius,
 * a width) are carried along. Returns `(t in 0..1) => point`.
 */
export function curve(pts, closed = false) {
  const n = pts.length;
  const dim = pts[0].length;
  const P = (i) => (closed ? pts[((i % n) + n) % n] : pts[i < 0 ? 0 : i >= n ? n - 1 : i]);
  const segs = closed ? n : n - 1;
  return (t) => {
    const f = clamp(t) * segs;
    let i = Math.floor(f);
    if (i >= segs) i = segs - 1;
    const u = f - i;
    const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2);
    const out = new Array(dim);
    const u2 = u * u, u3 = u2 * u;
    for (let k = 0; k < dim; k++) {
      out[k] = 0.5 * (2 * p1[k] + (-p0[k] + p2[k]) * u + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * u2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * u3);
    }
    return out;
  };
}

/** Points along a curve about `step` apart (the extras carried), with the tangent appended as `.t`. */
export function walk(c, step, guess = 64) {
  // measure
  let L = 0, prev = c(0);
  const N = guess * 4;
  const cum = [0];
  for (let i = 1; i <= N; i++) {
    const p = c(i / N);
    L += Math.hypot(p[0] - prev[0], p[1] - prev[1], p[2] - prev[2]);
    cum.push(L);
    prev = p;
  }
  const m = Math.max(1, Math.ceil(L / step));
  const out = [];
  let j = 0;
  for (let i = 0; i <= m; i++) {
    const s = (i / m) * L;
    while (j < N - 1 && cum[j + 1] < s) j++;
    const t = (j + (cum[j + 1] > cum[j] ? (s - cum[j]) / (cum[j + 1] - cum[j]) : 0)) / N;
    const p = c(t);
    const e = 1 / N;
    const a = c(Math.max(0, t - e)), b = c(Math.min(1, t + e));
    p.t = norm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
    p.s = L ? s / L : 0;
    out.push(p);
  }
  out.length_ = L;
  return out;
}

/* -------------------------------------------------------------------------------------- sphere forms */

/**
 * A tube along a curve through `pts` = `[x, y, z, r]`: spheres for `Layer.spheres`.
 * @param {number[][]} pts @param {{closed?: boolean, step?: number, min?: number}} o `step` = spacing as a share
 *   of the radius (0.3)
 */
export function tube(pts, o = {}) {
  const c = curve(pts, o.closed);
  let rmin = Infinity;
  for (const p of pts) rmin = Math.min(rmin, p[3]);
  const w = walk(c, Math.max(o.min || 0.0004, rmin * (o.step || 0.14)));
  const out = new Float32Array(w.length * 4);
  for (let i = 0; i < w.length; i++) out.set([w[i][0], w[i][1], w[i][2], Math.max(1e-4, w[i][3])], i * 4);
  return out;
}

/**
 * A flat band along a curve through `pts` = `[x, y, z, halfWidth, halfThickness]`, lying across `side` (a
 * direction hint, made perpendicular to the curve): a hem, a strap, a leaf, a flattened fold.
 */
export function ribbon(pts, side, o = {}) {
  const c = curve(pts, o.closed);
  let tmin = Infinity;
  for (const p of pts) tmin = Math.min(tmin, p[4]);
  const w = walk(c, Math.max(0.0004, tmin * (o.step || 0.35)));
  const out = [];
  for (const p of w) {
    const sd = typeof side === 'function' ? side(p) : side;
    let s = sub(sd, mul(p.t, dot(sd, p.t)));
    s = norm(s);
    const hw = p[3], ht = Math.max(1e-4, p[4]);
    const m = Math.max(0, hw - ht);
    const n = Math.max(1, Math.ceil(m / (ht * 0.4)));
    for (let i = -n; i <= n; i++) {
      const q = (i / n) * m;
      // an elliptic section: thinner towards the edges when `lens` is set
      const r = o.lens ? ht * Math.sqrt(Math.max(0.15, 1 - (o.lens * i * i) / (n * n))) : ht;
      out.push(p[0] + s[0] * q, p[1] + s[1] * q, p[2] + s[2] * q, r);
    }
  }
  return new Float32Array(out);
}

/**
 * A sheet through a grid of control points `rows[i][j]` = `[x, y, z]` (rows along u, columns along v), smooth in
 * both directions, with thickness and an optional relief along its normal: cloth with free edges.
 * @param {number[][][]} rows
 * @param {{t?: number|((u: number, v: number) => number), step?: number, relief?: (u: number, v: number) => number,
 *   closedV?: boolean, flip?: boolean}} o `t` = thickness (metres), `step` = sample spacing (metres),
 *   `relief(u, v)` = offset along the normal (metres)
 */
export function sheet(rows, o = {}) {
  const nu = rows.length, nv = rows[0].length;
  const colCurves = [];
  for (let j = 0; j < nv; j++) colCurves.push(curve(rows.map((r) => r[j])));
  const at = (u, v) => {
    const pts = colCurves.map((c) => c(u));
    return curve(pts, o.closedV)(v);
  };
  const step = o.step || 0.0012;
  // estimate the size to choose the sampling
  let Lu = 0, Lv = 0;
  for (let i = 0; i < 8; i++) {
    let a = 0, b = 0;
    for (let k = 0; k < 16; k++) {
      a += len(sub(at((k + 1) / 16, i / 7), at(k / 16, i / 7)));
      b += len(sub(at(i / 7, (k + 1) / 16), at(i / 7, k / 16)));
    }
    Lu = Math.max(Lu, a);
    Lv = Math.max(Lv, b);
  }
  const mu = Math.max(2, Math.ceil(Lu / step)), mv = Math.max(2, Math.ceil(Lv / step));
  const out = new Float32Array((mu + 1) * (mv + 1) * 4);
  const tOf = typeof o.t === 'function' ? o.t : () => o.t || 0.006;
  let q = 0;
  // sample row by row: the column curves once per u, then the cross curve
  for (let i = 0; i <= mu; i++) {
    const u = i / mu;
    const e = 0.5 / mu;
    const cv = curve(colCurves.map((c) => c(u)), o.closedV);
    const cva = curve(colCurves.map((c) => c(Math.max(0, u - e))), o.closedV), cvb = curve(colCurves.map((c) => c(Math.min(1, u + e))), o.closedV);
    for (let j = 0; j <= mv; j++) {
      const v = j / mv;
      const p = cv(v);
      let r = tOf(u, v) / 2;
      if (o.relief) {
        const ev = 0.5 / mv;
        const du = sub(cvb(v), cva(v)), dv = sub(cv(Math.min(1, v + ev)), cv(Math.max(0, v - ev)));
        let n = norm(cross(du, dv));
        if (o.flip) n = mul(n, -1);
        const h = o.relief(u, v);
        p[0] += n[0] * h;
        p[1] += n[1] * h;
        p[2] += n[2] * h;
      }
      out[q++] = p[0];
      out[q++] = p[1];
      out[q++] = p[2];
      out[q++] = Math.max(2e-4, r);
    }
  }
  return out;
}

/* ---------------------------------------------------------------------------------- distance functions */

/** An ellipsoid at `c` with radii `r` in a frame (bound of the distance, good near the surface). */
export function ellipsoid(F, c, r) {
  const m = Math.min(r[0], r[1], r[2]);
  return (x, y, z) => {
    const p = F.local([x, y, z]);
    const a = (p[0] - c[0]) / r[0], b = (p[1] - c[1]) / r[1], e = (p[2] - c[2]) / r[2];
    const k0 = Math.sqrt(a * a + b * b + e * e);
    if (k0 < 1e-6) return -m;
    const k1 = Math.sqrt((a / r[0]) ** 2 + (b / r[1]) ** 2 + (e / r[2]) ** 2);
    return (k0 * (k0 - 1)) / k1;
  };
}

/** A capsule from `a` to `b` (world) with radii `ra`, `rb` (a round cone, exact when the radii are equal). */
export function roundCone(a, b, ra, rb) {
  const ba = sub(b, a);
  const l2 = dot(ba, ba) || 1e-12;
  return (x, y, z) => {
    const px = x - a[0], py = y - a[1], pz = z - a[2];
    let t = (px * ba[0] + py * ba[1] + pz * ba[2]) / l2;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const dx = px - ba[0] * t, dy = py - ba[1] * t, dz = pz - ba[2] * t;
    return Math.sqrt(dx * dx + dy * dy + dz * dz) - (ra + (rb - ra) * t);
  };
}

/** A box at local `c` with half sizes `b` and corner radius `r`, in a frame. */
export function box(F, c, b, r = 0) {
  return (x, y, z) => {
    const p = F.local([x, y, z]);
    const qx = Math.abs(p[0] - c[0]) - b[0] + r, qy = Math.abs(p[1] - c[1]) - b[1] + r, qz = Math.abs(p[2] - c[2]) - b[2] + r;
    const ox = Math.max(qx, 0), oy = Math.max(qy, 0), oz = Math.max(qz, 0);
    return Math.sqrt(ox * ox + oy * oy + oz * oz) + Math.min(Math.max(qx, qy, qz), 0) - r;
  };
}

/** A torus in the local xy plane of a frame at `c`: ring radius `R`, tube radius `r`. */
export function torus(F, c, R, r) {
  return (x, y, z) => {
    const p = F.local([x, y, z]);
    const q = Math.hypot(p[0] - c[0], p[1] - c[1]) - R;
    return Math.hypot(q, p[2] - c[2]) - r;
  };
}

/** Smooth minimum and maximum of two distances (radius `k`). */
export function smin(a, b, k) {
  const h = k - Math.abs(a - b);
  return h > 0 ? Math.min(a, b) - (h * h) / (4 * k) : Math.min(a, b);
}
export function smax(a, b, k) {
  const h = k - Math.abs(a - b);
  return h > 0 ? Math.max(a, b) + (h * h) / (4 * k) : Math.max(a, b);
}

/** Bounds `[lo, hi]` of a list of spheres. */
export function boundsOfSpheres(s) {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < s.length; i += 4) {
    for (let k = 0; k < 3; k++) {
      if (s[i + k] - s[i + 3] < lo[k]) lo[k] = s[i + k] - s[i + 3];
      if (s[i + k] + s[i + 3] > hi[k]) hi[k] = s[i + k] + s[i + 3];
    }
  }
  return [lo, hi];
}

/** Join sphere lists. */
export function joinSpheres(list) {
  let n = 0;
  for (const s of list) n += s.length;
  const out = new Float32Array(n);
  let o = 0;
  for (const s of list) {
    out.set(s, o);
    o += s.length;
  }
  return out;
}

/**
 * A tube of cloth through closed loops of points (a sleeve): every loop has the same number of points, in the same
 * order. Returns spheres `[x, y, z, r]` that fill a sheet of thickness `t`. `fold(u, v)` (u 0..1 round, v 0..1 from
 * the first loop to the last) moves the cloth outwards from the axis of the tube, metres.
 */
export function sleeve(loops, { t = 0.008, step = 0.002, fold = null } = {}) {
  const m = loops.length, n = loops[0].length;
  const round = loops.map((l) => curve(l, true));
  const mid = loops.map((l) => [0, 1, 2].map((k) => l.reduce((a, p) => a + p[k], 0) / n));
  // how long the longest line down the cloth and the longest loop are
  let down = 0, about = 0;
  for (let j = 0; j < n; j++) {
    let q = 0;
    for (let i = 0; i + 1 < m; i++) q += len(sub(loops[i + 1][j], loops[i][j]));
    down = Math.max(down, q);
  }
  for (const l of loops) {
    let q = 0;
    for (let j = 0; j < n; j++) q += len(sub(l[(j + 1) % n], l[j]));
    about = Math.max(about, q);
  }
  const nv = Math.ceil((down * 1.25) / step), nu = Math.ceil((about * 1.15) / step);
  const out = new Float32Array((nv + 1) * nu * 4);
  const axis = curve(mid);
  let o = 0;
  for (let a = 0; a < nu; a++) {
    const u = a / nu;
    const c = curve(round.map((f) => f(u)));
    for (let b = 0; b <= nv; b++) {
      const v = b / nv;
      let p = c(v);
      if (fold) {
        const q = axis(v), d = norm(sub(p, q));
        p = madd(p, d, fold(u, v));
      }
      out[o++] = p[0]; out[o++] = p[1]; out[o++] = p[2]; out[o++] = t / 2;
    }
  }
  return out;
}
