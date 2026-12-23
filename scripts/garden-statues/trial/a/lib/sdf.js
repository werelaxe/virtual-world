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
/** How far from its box a part can still matter: fields that run low (`lip` < 1) are felt from further off. */
function reach(list) { return Float64Array.from(list, (f) => 1.3 / (f.lip || 1)); }
function grow(b, m) { return [b[0] - m, b[1] - m, b[2] - m, b[3] + m, b[4] + m, b[5] + m]; }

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
 */
export function tube(pts) {
  const n = pts.length - 1;
  const A = new Float64Array(n * 9);    // ax ay az  dx dy dz  ra rb 1/len2
  const bb = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[i + 1];
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
    A.set([a[0], a[1], a[2], dx, dy, dz, a[3], b[3], 1 / Math.max(1e-12, dx * dx + dy * dy + dz * dz)], i * 9);
  }
  for (const p of pts) for (let c = 0; c < 3; c++) { bb[c] = Math.min(bb[c], p[c] - p[3]); bb[c + 3] = Math.max(bb[c + 3], p[c] + p[3]); }
  return withBounds((x, y, z) => {
    let best = Infinity;
    for (let o9 = 0; o9 < A.length; o9 += 9) {
      const px = x - A[o9], py = y - A[o9 + 1], pz = z - A[o9 + 2];
      const dx = A[o9 + 3], dy = A[o9 + 4], dz = A[o9 + 5];
      let t = (px * dx + py * dy + pz * dz) * A[o9 + 8];
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const ex = px - dx * t, ey = py - dy * t, ez = pz - dz * t;
      const d = Math.sqrt(ex * ex + ey * ey + ez * ez) - (A[o9 + 6] + (A[o9 + 7] - A[o9 + 6]) * t);
      if (d < best) best = d;
    }
    return best;
  }, bb);
}

/**
 * The table of a smooth sweep: a curve through `P` (points) with mitred joints, evaluated as a cubic between them, so
 * a form swept along it has no facets and no rings. `nearest(x, y, z)` writes the closest section into `S.o`: distance
 * squared, segment, parameter and centre.
 */
export function sweepTable(P) {
  const n = P.length, m = n - 1, W = 20, A = new Float64Array(m * W), T = [];
  for (let i = 0; i < n; i++) T.push(V.norm(V.sub(P[Math.min(n - 1, i + 1)], P[Math.max(0, i - 1)])));
  for (let i = 0; i < m; i++) {
    const L = V.dist(P[i], P[i + 1]);
    A.set([P[i][0], P[i][1], P[i][2], P[i + 1][0], P[i + 1][1], P[i + 1][2], ...T[i], ...T[i + 1], L], i * W);
    // a ball round the piece of curve, to pass over pieces that cannot be the nearest
    const c = V.lerp(P[i], P[i + 1], 0.5);
    let r = L / 2;
    for (let j = 1; j < 8; j++) {
      const t = j / 8, t2 = t * t, t3 = t2 * t, h = [2 * t3 - 3 * t2 + 1, (t3 - 2 * t2 + t) * L, 3 * t2 - 2 * t3, (t3 - t2) * L];
      r = Math.max(r, Math.hypot(...[0, 1, 2].map((q) => h[0] * P[i][q] + h[1] * T[i][q] + h[2] * P[i + 1][q] + h[3] * T[i + 1][q] - c[q])));
    }
    A.set([...c, r * 1.02 + 1e-6], i * W + 13);
  }
  const o = { d2: 0, i: 0, t: 0, x: 0, y: 0, z: 0 };
  const nearest = (x, y, z) => {
    let best = Infinity, reachB = Infinity;
    for (let i = 0; i < m; i++) {
      const k = i * W, qx = x - A[k + 13], qy = y - A[k + 14], qz = z - A[k + 15], rb = reachB + A[k + 16];
      if (qx * qx + qy * qy + qz * qz > rb * rb) continue;
      const ax = A[k], ay = A[k + 1], az = A[k + 2], bx = A[k + 3], by = A[k + 4], bz = A[k + 5];
      const ux = A[k + 6], uy = A[k + 7], uz = A[k + 8], vx = A[k + 9], vy = A[k + 10], vz = A[k + 11], L = A[k + 12];
      let a = (x - ax) * ux + (y - ay) * uy + (z - az) * uz, b = (bx - x) * vx + (by - y) * vy + (bz - z) * vz;
      if (a < 0) { if (i > 0 && b > 0) { const q = (x - ax) ** 2 + (y - ay) ** 2 + (z - az) ** 2; if (q < best) { best = q; reachB = Math.sqrt(q); o.i = i; o.t = 0; o.x = ax; o.y = ay; o.z = az; } continue; } a = 0; }
      if (b < 0) { if (i < m - 1 && a > 0) { const q = (x - bx) ** 2 + (y - by) ** 2 + (z - bz) ** 2; if (q < best) { best = q; reachB = Math.sqrt(q); o.i = i; o.t = 1; o.x = bx; o.y = by; o.z = bz; } continue; } b = 0; }
      const t = a + b > 1e-12 ? a / (a + b) : 0, t2 = t * t, t3 = t2 * t;
      const h0 = 2 * t3 - 3 * t2 + 1, h1 = (t3 - 2 * t2 + t) * L, h2 = 3 * t2 - 2 * t3, h3 = (t3 - t2) * L;
      const cx = h0 * ax + h1 * ux + h2 * bx + h3 * vx, cy = h0 * ay + h1 * uy + h2 * by + h3 * vy, cz = h0 * az + h1 * uz + h2 * bz + h3 * vz;
      const q = (x - cx) ** 2 + (y - cy) ** 2 + (z - cz) ** 2;
      if (q < best) { best = q; reachB = Math.sqrt(q); o.i = i; o.t = t; o.x = cx; o.y = cy; o.z = cz; }
    }
    o.d2 = best;
    return o;
  };
  return { nearest, o, T };
}

/**
 * A round form swept smoothly through [x, y, z, r] points (cubic between them, mitred like sweepTable): limbs, locks, rolled
 * hems. The nearest section is the one whose surface is nearest, not whose centre is, so that a sharp bend or a quick taper
 * leaves no step in the skin.
 */
export function sweep(P) {
  const n = P.length, m = n - 1, W = 22, A = new Float64Array(m * W), r = P.map((p) => p[3]);
  const T = P.map((_, i) => V.norm(V.sub(P[Math.min(n - 1, i + 1)], P[Math.max(0, i - 1)])));
  const sl = r.map((_, i) => (i === 0 ? r[1] - r[0] : i === n - 1 ? r[n - 1] - r[n - 2] : (r[i + 1] - r[i - 1]) / 2));
  for (let i = 0; i < m; i++) {
    const L = V.dist(P[i], P[i + 1]), c = V.lerp(P[i], P[i + 1], 0.5);
    let e = 0;
    for (let j = 0; j <= 8; j++) {
      const t = j / 8, t2 = t * t, t3 = t2 * t, h = [2 * t3 - 3 * t2 + 1, (t3 - 2 * t2 + t) * L, 3 * t2 - 2 * t3, (t3 - t2) * L];
      e = Math.max(e, Math.hypot(...[0, 1, 2].map((q) => h[0] * P[i][q] + h[1] * T[i][q] + h[2] * P[i + 1][q] + h[3] * T[i + 1][q] - c[q])) + Math.max(r[i], r[i + 1]) * 1.02);
    }
    A.set([P[i][0], P[i][1], P[i][2], P[i + 1][0], P[i + 1][1], P[i + 1][2], ...T[i], ...T[i + 1], L, r[i], sl[i], r[i + 1], sl[i + 1], ...c, e], i * W);
  }
  const bb = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  for (const p of P) for (let c = 0; c < 3; c++) { bb[c] = Math.min(bb[c], p[c] - p[3] * 1.05); bb[c + 3] = Math.max(bb[c + 3], p[c] + p[3] * 1.05); }
  return withBounds((x, y, z) => {
    let best = Infinity;
    for (let i = 0; i < m; i++) {
      const k = i * W, qx = x - A[k + 17], qy = y - A[k + 18], qz = z - A[k + 19], reachB = best + A[k + 20];
      if (reachB <= 0 || qx * qx + qy * qy + qz * qz > reachB * reachB) continue;
      const ax = A[k], ay = A[k + 1], az = A[k + 2], bx = A[k + 3], by = A[k + 4], bz = A[k + 5];
      const ux = A[k + 6], uy = A[k + 7], uz = A[k + 8], vx = A[k + 9], vy = A[k + 10], vz = A[k + 11], L = A[k + 12];
      let a = (x - ax) * ux + (y - ay) * uy + (z - az) * uz, b = (bx - x) * vx + (by - y) * vy + (bz - z) * vz;
      if (a < 0) { if (i > 0 && b > 0) continue; a = 0; }
      if (b < 0) { if (i < m - 1 && a > 0) continue; b = 0; }
      const t = a + b > 1e-12 ? a / (a + b) : 0, t2 = t * t, t3 = t2 * t;
      const h0 = 2 * t3 - 3 * t2 + 1, h1 = t3 - 2 * t2 + t, h2 = 3 * t2 - 2 * t3, h3 = t3 - t2, g1 = h1 * L, g3 = h3 * L;
      const cx = h0 * ax + g1 * ux + h2 * bx + g3 * vx, cy = h0 * ay + g1 * uy + h2 * by + g3 * vy, cz = h0 * az + g1 * uz + h2 * bz + g3 * vz;
      const q = Math.sqrt((x - cx) ** 2 + (y - cy) ** 2 + (z - cz) ** 2) - (h0 * A[k + 13] + h1 * A[k + 14] + h2 * A[k + 15] + h3 * A[k + 16]);
      if (q < best) best = q;
    }
    // inside a sharp bend no section may claim the point: the balls at the knots do
    if (best === Infinity) for (let i = 0; i < n; i++) best = Math.min(best, Math.sqrt((x - P[i][0]) ** 2 + (y - P[i][1]) ** 2 + (z - P[i][2]) ** 2) - r[i]);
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
  const B = new Float64Array(n * 6), M = reach(kids);
  kids.forEach((f, i) => B.set(f.b, i * 6));
  const f = (x, y, z) => {
    let d = 1e9;
    for (let i = 0; i < n; i++) {
      const o = i * 6, m = d + k > 0 ? (d + k) * M[i] : 0;      // a child cannot matter further than this from its box
      if (B[o] - x > m || x - B[o + 3] > m || B[o + 1] - y > m || y - B[o + 4] > m || B[o + 2] - z > m || z - B[o + 5] > m) continue;
      const di = kids[i](x, y, z);
      if (k > 0) {
        const h = k - Math.abs(d - di);
        d = h <= 0 ? (d < di ? d : di) : (d < di ? d : di) - h * h / (4 * k);
      } else if (di < d) d = di;
    }
    return d;
  };
  f.slack = Math.max(0, ...kids.map((q) => q.slack || 0));
  return withBounds(f, grow(boxUnion(kids.map((q) => q.b)), k * 0.3));
}

/** Add parts to a base, each with its own join radius: `[[field, k], ...]`, joined in order. */
export function add(base, parts) {
  parts = parts.filter((p) => p && p[0]);
  const n = parts.length, B = new Float64Array(n * 6), K = new Float64Array(n), F = parts.map((p) => p[0]);
  const M = reach(F);
  parts.forEach((p, i) => { B.set(p[0].b, i * 6); K[i] = p[1]; });
  const f = (x, y, z) => {
    let d = base(x, y, z);
    for (let i = 0; i < n; i++) {
      const o = i * 6, k = K[i], m = d + k > 0 ? (d + k) * M[i] : 0;
      if (B[o] - x > m || x - B[o + 3] > m || B[o + 1] - y > m || y - B[o + 4] > m || B[o + 2] - z > m || z - B[o + 5] > m) continue;
      const di = F[i](x, y, z);
      if (k > 0) {
        const h = k - Math.abs(d - di);
        d = h <= 0 ? (d < di ? d : di) : (d < di ? d : di) - h * h / (4 * k);
      } else if (di < d) d = di;
    }
    return d;
  };
  f.slack = Math.max(base.slack || 0, ...F.map((q) => q.slack || 0));
  return withBounds(f, grow(boxUnion([base.b, ...F.map((q) => q.b)]), Math.max(0, ...K) * 0.3));
}

/** Carve cutters out of a base: `[[field, k], ...]`; k rounds the rim of the cut. */
export function carve(base, cuts) {
  cuts = cuts.filter((p) => p && p[0]);
  const n = cuts.length, B = new Float64Array(n * 6), K = new Float64Array(n), F = cuts.map((p) => p[0]);
  const M = reach(F);
  cuts.forEach((p, i) => { B.set(p[0].b, i * 6); K[i] = p[1]; });
  const f = (x, y, z) => {
    let d = base(x, y, z);
    for (let i = 0; i < n; i++) {
      const o = i * 6, k = K[i], m = k - d > 0 ? (k - d) * M[i] : 0;
      // the cutter matters only where it is nearer than the depth of the point inside the base (plus the rim)
      if (B[o] - x > m || x - B[o + 3] > m || B[o + 1] - y > m || y - B[o + 4] > m || B[o + 2] - z > m || z - B[o + 5] > m) continue;
      const c = -F[i](x, y, z);
      if (k > 0) {
        const h = k - Math.abs(d - c);
        d = h <= 0 ? (d > c ? d : c) : (d > c ? d : c) + h * h / (4 * k);
      } else if (c > d) d = c;
    }
    return d;
  };
  f.slack = Math.max(base.slack || 0, ...F.map((q) => q.slack || 0));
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
  const f = (x, y, z) => {
    const qx = x - ox, qy = y - oy, qz = z - oz;
    return field(a0 * qx + a3 * qy + a6 * qz + px, a1 * qx + a4 * qy + a7 * qz + py, a2 * qx + a5 * qy + a8 * qz + pz);
  };
  f.slack = field.slack || 0;
  return withBounds(f, [...lo, ...hi]);
}

/** Uniform scale about a point (keeps distances true). */
export function scale(field, s, about = [0, 0, 0]) {
  const [ax, ay, az] = about, inv = 1 / s, b = field.b;
  const f = (x, y, z) => field(ax + (x - ax) * inv, ay + (y - ay) * inv, az + (z - az) * inv) * s;
  f.slack = (field.slack || 0) * s;
  return withBounds(f, [ax + (b[0] - ax) * s, ay + (b[1] - ay) * s, az + (b[2] - az) * s, ax + (b[3] - ax) * s, ay + (b[4] - ay) * s, az + (b[5] - az) * s]);
}

/** Offset the surface outwards by r (inwards when negative). */
export function offset(field, r) {
  const f = (x, y, z) => field(x, y, z) - r;
  f.slack = field.slack || 0;
  return withBounds(f, grow(field.b, Math.max(r, 0)));
}

/**
 * Add a bounded displacement `h(x, y, z)` (|h| <= amp, positive raises the surface). The displacement fades
 * out away from the surface over `fade` so the field stays a distance further off.
 */
export function displace(field, h, amp, fade = 0.02) {
  const f = (x, y, z) => {
    const d = field(x, y, z);
    if (d > fade || d < -fade) return d;
    const w = 1 - Math.abs(d) / fade;
    return d - h(x, y, z) * (w > 0.5 ? 1 : w * 2);
  };
  f.slack = (field.slack || 0) + amp;
  return withBounds(f, grow(field.b, amp));
}

/** Give a field a tighter or hand-set box. */
export function bounded(field, b) {
  const f = (x, y, z) => field(x, y, z);
  f.slack = field.slack || 0;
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

