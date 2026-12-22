/**
 * Implicit clay: signed distance fields composed in code.
 *
 * A field is a function f(x, y, z) -> metres (negative inside) carrying `f.b = [x0, y0, z0, x1, y1, z1]`, a box
 * that contains everything the field can add (its surface). Fields are kept close to 1-Lipschitz so the sparse
 * polygoniser may skip space by the value at a block centre; bounded displacements declare their amplitude in
 * `f.slack`.
 */

/* ------------------------------------------------------------------------------------------ vectors */

export const V = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  mul: (a, s) => [a[0] * s, a[1] * s, a[2] * s],
  mad: (a, b, s) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s],
  lerp: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  len: (a) => Math.hypot(a[0], a[1], a[2]),
  dist: (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]),
  norm: (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
};

const RAD = Math.PI / 180;

/** Rotation matrices as 9 numbers in row order; `apply(R, v)` rotates a vector. */
export const M3 = {
  ident: () => [1, 0, 0, 0, 1, 0, 0, 0, 1],
  rotX: (deg) => { const c = Math.cos(deg * RAD), s = Math.sin(deg * RAD); return [1, 0, 0, 0, c, -s, 0, s, c]; },
  rotY: (deg) => { const c = Math.cos(deg * RAD), s = Math.sin(deg * RAD); return [c, 0, s, 0, 1, 0, -s, 0, c]; },
  rotZ: (deg) => { const c = Math.cos(deg * RAD), s = Math.sin(deg * RAD); return [c, -s, 0, s, c, 0, 0, 0, 1]; },
  mul: (a, b) => {
    const o = new Array(9);
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) o[r * 3 + c] = a[r * 3] * b[c] + a[r * 3 + 1] * b[3 + c] + a[r * 3 + 2] * b[6 + c];
    return o;
  },
  apply: (m, v) => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]],
  transpose: (m) => [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]],
  /** Columns are the local x, y, z axes in the parent frame. */
  fromAxes: (x, y, z) => [x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]],
  /** A frame whose local y runs along `dir`, its z as close to `fwd` as it can be. */
  alongY: (dir, fwd = [0, 0, 1]) => {
    const y = V.norm(dir);
    let x = V.cross(y, fwd);
    if (V.len(x) < 1e-6) x = V.cross(y, [1, 0, 0]);
    x = V.norm(x);
    return M3.fromAxes(x, y, V.cross(x, y));
  },
  /** yaw about y, then pitch about x, then roll about z (degrees), applied to a local vector as R = Ry Rx Rz. */
  euler: (yaw = 0, pitch = 0, roll = 0) => M3.mul(M3.rotY(yaw), M3.mul(M3.rotX(pitch), M3.rotZ(roll))),
};

/* ------------------------------------------------------------------------------------- smooth joins */

/** Polynomial smooth minimum: the join has radius about k; exact min when k = 0. */
export function smin(a, b, k) {
  if (k <= 0) return a < b ? a : b;
  const h = k - Math.abs(a - b);
  return h <= 0 ? (a < b ? a : b) : (a < b ? a : b) - h * h / (4 * k);
}
export function smax(a, b, k) { return -smin(-a, -b, k); }

function withBounds(f, b) { f.b = b; return f; }
function boxUnion(list) {
  const b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  for (const q of list) for (let i = 0; i < 3; i++) { b[i] = Math.min(b[i], q[i]); b[i + 3] = Math.max(b[i + 3], q[i + 3]); }
  return b;
}
function grow(b, m) { return [b[0] - m, b[1] - m, b[2] - m, b[3] + m, b[4] + m, b[5] + m]; }

/* ------------------------------------------------------------------------------------- local fields */

/**
 * The same field for a small neighbourhood: parts that cannot matter inside the ball (c, r) are left out, so sampling a
 * block of a big sculpt costs little. Fields without parts return themselves.
 */
export const localise = (f, c, r) => (f.local ? f.local(c, r) : f);
const STEEP = 1.6;      // the fields are not exact distances: allow this slope when a part is dropped
const boxDist = (b, c) => Math.hypot(Math.max(0, b[0] - c[0], c[0] - b[3]), Math.max(0, b[1] - c[1], c[1] - b[4]), Math.max(0, b[2] - c[2], c[2] - b[5]));
const far = () => 1e9;
far.b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
/** Which of the fields joined by minimum (with radii `k`) can matter in the ball: their local forms, null for the others. */
function near(F, K, c, r) {
  const lo = [], n = F.length, kmax = Math.max(0, ...K);
  let up = Infinity;
  for (let i = 0; i < n; i++) {
    const lb = F[i] === far ? Infinity : Math.max(0, boxDist(F[i].b, c) - r);
    if (lb > up + 2 * kmax) { lo.push(Infinity); continue; }
    const v = F[i](c[0], c[1], c[2]), e = STEEP * r + (F[i].slack || 0);
    lo.push(Math.max(lb, v - e));
    if (v + e < up) up = v + e;
  }
  return F.map((f, i) => (lo[i] <= up + K[i] + kmax ? localise(f, c, r) : null));
}

/* --------------------------------------------------------------------------------------- primitives */

export function sphere(c, r) {
  const [cx, cy, cz] = c;
  return withBounds((x, y, z) => Math.hypot(x - cx, y - cy, z - cz) - r, [cx - r, cy - r, cz - r, cx + r, cy + r, cz + r]);
}

/** Ellipsoid with radii r along the axes of rotation R (default world axes). A good first-order distance. */
export function ellipsoid(c, r, R = null) {
  const [cx, cy, cz] = c, [rx, ry, rz] = r;
  const ix = 1 / rx, iy = 1 / ry, iz = 1 / rz, ix2 = ix * ix, iy2 = iy * iy, iz2 = iz * iz;
  const rmin = Math.min(rx, ry, rz);
  let m = R, ext;
  if (!m) ext = [rx, ry, rz];
  else ext = [0, 1, 2].map((i) => Math.hypot(m[i * 3] * rx, m[i * 3 + 1] * ry, m[i * 3 + 2] * rz));
  const b = [cx - ext[0], cy - ext[1], cz - ext[2], cx + ext[0], cy + ext[1], cz + ext[2]];
  if (!m) {
    return withBounds((x, y, z) => {
      const px = x - cx, py = y - cy, pz = z - cz;
      const k0 = Math.sqrt(px * px * ix2 + py * py * iy2 + pz * pz * iz2);
      if (k0 < 1e-9) return -rmin;
      const k1 = Math.sqrt(px * px * ix2 * ix2 + py * py * iy2 * iy2 + pz * pz * iz2 * iz2);
      return k0 * (k0 - 1) / k1;
    }, b);
  }
  const [a0, a1, a2, a3, a4, a5, a6, a7, a8] = m;
  return withBounds((x, y, z) => {
    const qx = x - cx, qy = y - cy, qz = z - cz;
    const px = a0 * qx + a3 * qy + a6 * qz, py = a1 * qx + a4 * qy + a7 * qz, pz = a2 * qx + a5 * qy + a8 * qz;
    const k0 = Math.sqrt(px * px * ix2 + py * py * iy2 + pz * pz * iz2);
    if (k0 < 1e-9) return -rmin;
    const k1 = Math.sqrt(px * px * ix2 * ix2 + py * py * iy2 * iy2 + pz * pz * iz2 * iz2);
    return k0 * (k0 - 1) / k1;
  }, b);
}

/** Capsule or rounded cone from a (radius ra) to b (radius rb). */
export function cone(a, b, ra, rb = ra) {
  const [ax, ay, az] = a;
  const bx = b[0] - ax, by = b[1] - ay, bz = b[2] - az;
  const l2 = bx * bx + by * by + bz * bz, l = Math.sqrt(l2);
  const R = Math.max(ra, rb);
  const bb = [Math.min(ax, b[0]) - R, Math.min(ay, b[1]) - R, Math.min(az, b[2]) - R, Math.max(ax, b[0]) + R, Math.max(ay, b[1]) + R, Math.max(az, b[2]) + R];
  if (Math.abs(ra - rb) < 1e-9 || l < 1e-9) {
    return withBounds((x, y, z) => {
      const px = x - ax, py = y - ay, pz = z - az;
      let t = l2 > 0 ? (px * bx + py * by + pz * bz) / l2 : 0;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      return Math.hypot(px - bx * t, py - by * t, pz - bz * t) - ra;
    }, bb);
  }
  // exact round cone (after Inigo Quilez)
  const rr = ra - rb, a2 = l2 - rr * rr, il2 = 1 / l2;
  if (a2 <= 0) return sphere(ra > rb ? a : b, R);
  return withBounds((x, y, z) => {
    const px = x - ax, py = y - ay, pz = z - az;
    const yy = px * bx + py * by + pz * bz, zz = yy - l2;
    const qx = px * l2 - bx * yy, qy = py * l2 - by * yy, qz = pz * l2 - bz * yy;
    const x2 = qx * qx + qy * qy + qz * qz;
    const y2 = yy * yy * l2, z2 = zz * zz * l2;
    const k = Math.sign(rr) * rr * rr * x2;
    if (Math.sign(zz) * a2 * z2 > k) return Math.sqrt(x2 + z2) * il2 - rb;
    if (Math.sign(yy) * a2 * y2 < k) return Math.sqrt(x2 + y2) * il2 - ra;
    return (Math.sqrt(x2 * a2 * il2) + yy * rr) * il2 - ra;
  }, bb);
}

/** Torus of major radius R and tube radius r about the local y axis of rotation `rot`. */
export function torus(c, R, r, rot = null) {
  const [cx, cy, cz] = c;
  const m = rot || M3.ident();
  const [a0, a1, a2, a3, a4, a5, a6, a7, a8] = m;
  const e = R + r;
  return withBounds((x, y, z) => {
    const qx = x - cx, qy = y - cy, qz = z - cz;
    const px = a0 * qx + a3 * qy + a6 * qz, py = a1 * qx + a4 * qy + a7 * qz, pz = a2 * qx + a5 * qy + a8 * qz;
    return Math.hypot(Math.hypot(px, pz) - R, py) - r;
  }, [cx - e, cy - e, cz - e, cx + e, cy + e, cz + e]);
}

/** Box of half sizes h with rounded edges of radius `round`, optionally rotated. */
export function box(c, h, round = 0, rot = null) {
  const [cx, cy, cz] = c;
  const hx = h[0] - round, hy = h[1] - round, hz = h[2] - round;
  const m = rot || M3.ident();
  const [a0, a1, a2, a3, a4, a5, a6, a7, a8] = m;
  const e = rot ? Math.hypot(h[0], h[1], h[2]) : 0;
  const bb = rot ? [cx - e, cy - e, cz - e, cx + e, cy + e, cz + e] : [cx - h[0], cy - h[1], cz - h[2], cx + h[0], cy + h[1], cz + h[2]];
  return withBounds((x, y, z) => {
    const qx = x - cx, qy = y - cy, qz = z - cz;
    const dx = Math.abs(a0 * qx + a3 * qy + a6 * qz) - hx, dy = Math.abs(a1 * qx + a4 * qy + a7 * qz) - hy, dz = Math.abs(a2 * qx + a5 * qy + a8 * qz) - hz;
    const ox = dx > 0 ? dx : 0, oy = dy > 0 ? dy : 0, oz = dz > 0 ? dz : 0;
    return Math.hypot(ox, oy, oz) + Math.min(Math.max(dx, dy, dz), 0) - round;
  }, bb);
}

/** Catmull-Rom through control points [x, y, z, extra...]; returns `n` + 1 samples (all components interpolated). */
export function spline(pts, n) {
  const out = [], m = pts.length, w = pts[0].length;
  for (let i = 0; i <= n; i++) {
    const u = i / n * (m - 1), s = Math.min(m - 2, Math.floor(u)), t = u - s;
    const p0 = pts[Math.max(0, s - 1)], p1 = pts[s], p2 = pts[s + 1], p3 = pts[Math.min(m - 1, s + 2)];
    const q = new Array(w);
    for (let c = 0; c < w; c++) {
      q[c] = 0.5 * (2 * p1[c] + (p2[c] - p0[c]) * t + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * t * t + (3 * p1[c] - p0[c] - 3 * p2[c] + p3[c]) * t * t * t);
    }
    out.push(q);
  }
  return out;
}

/**
 * A tube along a polyline with a radius at every point (linear between points): the clay roll.
 * @param {number[][]} pts [x, y, z, r] per point
 * @param {{flat?: number, up?: number[]}} [o] `flat` < 1 squashes the section along `up` (a ribbon)
 */
export function tube(pts, o = {}) {
  const n = pts.length - 1;
  const A = new Float64Array(n * 9);    // ax ay az  dx dy dz  ra rb 1/len2
  const bb = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[i + 1];
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
    A.set([a[0], a[1], a[2], dx, dy, dz, a[3], b[3], 1 / Math.max(1e-12, dx * dx + dy * dy + dz * dz)], i * 9);
  }
  for (const p of pts) for (let c = 0; c < 3; c++) { bb[c] = Math.min(bb[c], p[c] - p[3]); bb[c + 3] = Math.max(bb[c + 3], p[c] + p[3]); }
  const flat = o.flat || 1;
  if (flat === 1) {
    let rmax = 0;
    for (const p of pts) if (p[3] > rmax) rmax = p[3];
    const f = withBounds((x, y, z, lim = 1e9) => {
      let best = lim, near = best + rmax, near2 = near > 0 ? near * near : 0;
      for (let o9 = 0; o9 < A.length; o9 += 9) {
        const px = x - A[o9], py = y - A[o9 + 1], pz = z - A[o9 + 2];
        const dx = A[o9 + 3], dy = A[o9 + 4], dz = A[o9 + 5];
        let t = (px * dx + py * dy + pz * dz) * A[o9 + 8];
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        const ex = px - dx * t, ey = py - dy * t, ez = pz - dz * t;
        const e2 = ex * ex + ey * ey + ez * ez;
        if (e2 >= near2) continue;
        const d = Math.sqrt(e2) - (A[o9 + 6] + (A[o9 + 7] - A[o9 + 6]) * t);
        if (d < best) { best = d; near = best + rmax; near2 = near > 0 ? near * near : 0; }
      }
      return best;
    }, bb);
    // the pieces near a small ball: the nearest of all is among them
    f.local = n < 5 ? null : (c, r) => {
      const lim = f(c[0], c[1], c[2]) + 2.2 * r, keep = [];
      let any = false;
      for (let i = 0; i < n; i++) {
        const a = pts[i], b = pts[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
        const t = Math.min(1, Math.max(0, ((c[0] - a[0]) * dx + (c[1] - a[1]) * dy + (c[2] - a[2]) * dz) / Math.max(1e-12, dx * dx + dy * dy + dz * dz)));
        const d = Math.hypot(c[0] - a[0] - dx * t, c[1] - a[1] - dy * t, c[2] - a[2] - dz * t) - (a[3] + (b[3] - a[3]) * t);
        if (d <= lim) keep.push(i); else any = true;
      }
      if (!any || !keep.length) return f;
      const part = tube(pts.slice(keep[0], keep[keep.length - 1] + 2));
      return part;
    };
    return f;
  }
  // ribbon: distances along `up` count 1 / flat times more, so the section is an ellipse flat along `up`
  const [ux, uy, uz] = V.norm(o.up || [0, 0, 1]);
  const s = 1 / flat - 1;
  return withBounds((x, y, z) => {
    let best = Infinity;
    for (let o9 = 0; o9 < A.length; o9 += 9) {
      const px = x - A[o9], py = y - A[o9 + 1], pz = z - A[o9 + 2];
      const dx = A[o9 + 3], dy = A[o9 + 4], dz = A[o9 + 5];
      let t = (px * dx + py * dy + pz * dz) * A[o9 + 8];
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      let ex = px - dx * t, ey = py - dy * t, ez = pz - dz * t;
      const h = (ex * ux + ey * uy + ez * uz) * s;
      ex += ux * h; ey += uy * h; ez += uz * h;
      const d = (Math.sqrt(ex * ex + ey * ey + ez * ez) - (A[o9 + 6] + (A[o9 + 7] - A[o9 + 6]) * t)) * flat;
      if (d < best) best = d;
    }
    return best;
  }, bb);
}

/** Half space below the plane through `p` with outward normal `n`. Bounds are infinite: use it to cut. */
export function plane(p, n) {
  const [nx, ny, nz] = V.norm(n);
  const d0 = nx * p[0] + ny * p[1] + nz * p[2];
  return withBounds((x, y, z) => nx * x + ny * y + nz * z - d0, [-Infinity, -Infinity, -Infinity, Infinity, Infinity, Infinity]);
}

/* -------------------------------------------------------------------------------------- combinators */

/**
 * Smooth union of fields with one join radius. Children are skipped when their box is too far to matter,
 * so a union of many small parts costs little away from them.
 */
export function union(k, ...kids) {
  kids = kids.flat().filter(Boolean);
  const n = kids.length;
  if (n === 1 && k === 0) return kids[0];
  const B = new Float64Array(n * 6);
  kids.forEach((f, i) => B.set(f.b, i * 6));
  const f = (x, y, z, lim = 1e9) => {
    let d = 1e9;
    for (let i = 0; i < n; i++) {
      const top = (d < lim ? d : lim) + k;
      const o = i * 6, m = top > 0 ? top : 0;          // a child cannot matter further than this from its box
      if (B[o] - x > m || x - B[o + 3] > m || B[o + 1] - y > m || y - B[o + 4] > m || B[o + 2] - z > m || z - B[o + 5] > m) continue;
      const di = kids[i](x, y, z, top);
      if (k > 0) {
        const h = k - Math.abs(d - di);
        d = h <= 0 ? (d < di ? d : di) : (d < di ? d : di) - h * h / (4 * k);
      } else if (di < d) d = di;
    }
    return d;
  };
  f.slack = Math.max(0, ...kids.map((q) => q.slack || 0));
  f.local = (c, r) => {
    const keep = near(kids, kids.map(() => k), c, r).filter(Boolean);
    return keep.length === 1 ? keep[0] : keep.length ? union(k, ...keep) : f;
  };
  return withBounds(f, grow(boxUnion(kids.map((q) => q.b)), k * 0.3));
}

/** Add parts to a base, each with its own join radius: `[[field, k], ...]`, joined in order. */
export function add(base, parts) {
  parts = parts.filter((p) => p && p[0]);
  const n = parts.length, B = new Float64Array(n * 6), K = new Float64Array(n), F = parts.map((p) => p[0]);
  const kmax = Math.max(0, ...parts.map((p) => p[1]));
  parts.forEach((p, i) => { B.set(p[0].b, i * 6); K[i] = p[1]; });
  const f = (x, y, z, lim = 1e9) => {
    let d = base(x, y, z, lim + kmax);
    for (let i = 0; i < n; i++) {
      const k = K[i], top = (d < lim + kmax ? d : lim + kmax) + k, o = i * 6, m = top > 0 ? top : 0;
      if (B[o] - x > m || x - B[o + 3] > m || B[o + 1] - y > m || y - B[o + 4] > m || B[o + 2] - z > m || z - B[o + 5] > m) continue;
      const di = F[i](x, y, z, top);
      if (k > 0) {
        const h = k - Math.abs(d - di);
        d = h <= 0 ? (d < di ? d : di) : (d < di ? d : di) - h * h / (4 * k);
      } else if (di < d) d = di;
    }
    return d;
  };
  f.slack = Math.max(base.slack || 0, ...F.map((q) => q.slack || 0));
  f.local = (c, r) => {
    const keep = near([base, ...F], [0, ...K], c, r), rest = [];
    for (let i = 0; i < n; i++) if (keep[i + 1]) rest.push([keep[i + 1], K[i]]);
    if (!rest.length) return keep[0] || f;
    return !keep[0] && rest.length === 1 ? rest[0][0] : add(keep[0] || far, rest);
  };
  return withBounds(f, grow(boxUnion([base.b, ...F.map((q) => q.b)]), Math.max(0, ...K) * 0.3));
}

/** Carve cutters out of a base: `[[field, k], ...]`; k rounds the rim of the cut. */
export function carve(base, cuts) {
  cuts = cuts.filter((p) => p && p[0]);
  const n = cuts.length, B = new Float64Array(n * 6), K = new Float64Array(n), F = cuts.map((p) => p[0]);
  cuts.forEach((p, i) => { B.set(p[0].b, i * 6); K[i] = p[1]; });
  const f = (x, y, z, lim = 1e9) => {
    let d = base(x, y, z, lim);
    if (d >= lim) return d;
    for (let i = 0; i < n; i++) {
      const o = i * 6, k = K[i], m = k - d > 0 ? k - d : 0;
      // the cutter matters only where it is nearer than the depth of the point inside the base (plus the rim)
      if (B[o] - x > m || x - B[o + 3] > m || B[o + 1] - y > m || y - B[o + 4] > m || B[o + 2] - z > m || z - B[o + 5] > m) continue;
      const c = -F[i](x, y, z, m + 1e-9);
      if (k > 0) {
        const h = k - Math.abs(d - c);
        d = h <= 0 ? (d > c ? d : c) : (d > c ? d : c) + h * h / (4 * k);
      } else if (c > d) d = c;
    }
    return d;
  };
  f.slack = Math.max(base.slack || 0, ...F.map((q) => q.slack || 0));
  f.local = (c, r) => {
    const d = base(c[0], c[1], c[2]) - STEEP * r - (base.slack || 0), rest = [], b = localise(base, c, r);
    for (let i = 0; i < n; i++) {
      if (K[i] - d <= 0 && boxDist(F[i].b, c) - r > 0) continue;
      if (-F[i](c[0], c[1], c[2]) + STEEP * r + (F[i].slack || 0) + K[i] < d) continue;
      rest.push([localise(F[i], c, r), K[i]]);
    }
    return rest.length ? carve(b, rest) : b;
  };
  return withBounds(f, base.b);
}

/** Keep the part of `a` inside `b`. */
export function intersect(a, b, k = 0) {
  const f = (x, y, z) => {
    const da = a(x, y, z), db = b(x, y, z);
    if (k <= 0) return da > db ? da : db;
    const h = k - Math.abs(da - db);
    return h <= 0 ? (da > db ? da : db) : (da > db ? da : db) + h * h / (4 * k);
  };
  f.slack = Math.max(a.slack || 0, b.slack || 0);
  f.local = (c, r) => intersect(localise(a, c, r), localise(b, c, r), k);
  const bb = [0, 1, 2].map((i) => Math.max(a.b[i], b.b[i])).concat([3, 4, 5].map((i) => Math.min(a.b[i], b.b[i])));
  return withBounds(f, bb);
}

/** The field moved by rotation R about `pivot` and then by `t`. */
export function move(field, R = null, t = [0, 0, 0], pivot = [0, 0, 0]) {
  const m = R || M3.ident();
  const [a0, a1, a2, a3, a4, a5, a6, a7, a8] = m;
  const [px, py, pz] = pivot, ox = px + t[0], oy = py + t[1], oz = pz + t[2];
  const b = field.b, lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let c = 0; c < 8; c++) {
    const q = [b[c & 1 ? 3 : 0] - px, b[c & 2 ? 4 : 1] - py, b[c & 4 ? 5 : 2] - pz];
    const w = M3.apply(m, q);
    for (let i = 0; i < 3; i++) { const v = w[i] + [ox, oy, oz][i]; lo[i] = Math.min(lo[i], v); hi[i] = Math.max(hi[i], v); }
  }
  const f = (x, y, z, lim) => {
    const qx = x - ox, qy = y - oy, qz = z - oz;
    return field(a0 * qx + a3 * qy + a6 * qz + px, a1 * qx + a4 * qy + a7 * qz + py, a2 * qx + a5 * qy + a8 * qz + pz, lim);
  };
  f.slack = field.slack || 0;
  f.local = field.local ? (c, r) => move(field.local([a0 * (c[0] - ox) + a3 * (c[1] - oy) + a6 * (c[2] - oz) + px, a1 * (c[0] - ox) + a4 * (c[1] - oy) + a7 * (c[2] - oz) + py, a2 * (c[0] - ox) + a5 * (c[1] - oy) + a8 * (c[2] - oz) + pz], r), R, t, pivot) : null;
  return withBounds(f, [...lo, ...hi]);
}

/** Uniform scale about a point (keeps distances true). */
export function scale(field, s, about = [0, 0, 0]) {
  const [ax, ay, az] = about, inv = 1 / s, b = field.b;
  const f = (x, y, z) => field(ax + (x - ax) * inv, ay + (y - ay) * inv, az + (z - az) * inv) * s;
  f.slack = (field.slack || 0) * s;
  f.local = field.local ? (c, r) => scale(field.local(c.map((v, i) => about[i] + (v - about[i]) * inv), r * inv), s, about) : null;
  return withBounds(f, [ax + (b[0] - ax) * s, ay + (b[1] - ay) * s, az + (b[2] - az) * s, ax + (b[3] - ax) * s, ay + (b[4] - ay) * s, az + (b[5] - az) * s]);
}

/** Offset the surface outwards by r (inwards when negative). */
export function offset(field, r) {
  const f = (x, y, z) => field(x, y, z) - r;
  f.slack = field.slack || 0;
  f.local = field.local ? (c, q) => offset(field.local(c, q), r) : null;
  return withBounds(f, grow(field.b, Math.max(r, 0)));
}

/**
 * Add a bounded displacement `h(x, y, z)` (|h| <= amp, positive raises the surface). The displacement fades
 * out away from the surface over `fade` so the field stays a distance further off.
 */
export function displace(field, h, amp, fade = 0.02) {
  const f = (x, y, z, lim = 1e9) => {
    const d = field(x, y, z, lim + amp);
    if (d > fade || d < -fade) return d;
    const w = 1 - Math.abs(d) / fade;
    return d - h(x, y, z) * (w > 0.5 ? 1 : w * 2);
  };
  f.slack = (field.slack || 0) + amp;
  f.local = field.local ? (c, r) => displace(field.local(c, r), h, amp, fade) : null;
  return withBounds(f, grow(field.b, amp));
}

/** Give a field a tighter or hand-set box. */
export function bounded(field, b) {
  const f = (x, y, z) => field(x, y, z);
  f.slack = field.slack || 0;
  f.local = field.local ? (c, r) => bounded(field.local(c, r), b) : null;
  return withBounds(f, b);
}

/** Find the surface along a ray: returns t (distance from o) or -1. `dir` is unit length. */
export function castRay(field, o, dir, tMax = 3, eps = 2e-4) {
  let t = 0;
  for (let i = 0; i < 200 && t < tMax; i++) {
    const d = field(o[0] + dir[0] * t, o[1] + dir[1] * t, o[2] + dir[2] * t);
    if (d < eps) return t;
    t += Math.max(d * 0.8, eps);
  }
  return -1;
}

/** Deterministic hash noise in [0, 1). */
export function hash(i, j = 0, k = 0) {
  let h = (i * 374761393 + j * 668265263 + k * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/** Smooth value noise in [-1, 1], period-free, for breaking the regularity of carved surfaces. */
export function noise3(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const xf = x - xi, yf = y - yi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf);
  const c = (a, b, d) => hash(xi + a, yi + b, zi + d);
  const x00 = c(0, 0, 0) + (c(1, 0, 0) - c(0, 0, 0)) * u, x10 = c(0, 1, 0) + (c(1, 1, 0) - c(0, 1, 0)) * u;
  const x01 = c(0, 0, 1) + (c(1, 0, 1) - c(0, 0, 1)) * u, x11 = c(0, 1, 1) + (c(1, 1, 1) - c(0, 1, 1)) * u;
  const y0 = x00 + (x10 - x00) * v, y1 = x01 + (x11 - x01) * v;
  return (y0 + (y1 - y0) * w) * 2 - 1;
}

export const smoothstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
