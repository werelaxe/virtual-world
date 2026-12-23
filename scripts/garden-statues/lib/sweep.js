/**
 * Smooth sweeps: forms carried along a curve without facets or rings. The rest of the clay (primitives, joins, cuts) is that
 * of the horse tamers, scripts/horse-tamers/lib/sdf.js.
 */
import { V } from '../../horse-tamers/lib/sdf.js';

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

/** A round form swept smoothly through [x, y, z, r] points (see sweepTable): limbs, locks, rolled hems. */
export function sweep(pts) {
  const { nearest } = sweepTable(pts), r = Float64Array.from(pts.map((p) => p[3])), n = pts.length;
  const sl = r.map((_, i) => (i === 0 ? r[1] - r[0] : i === n - 1 ? r[n - 1] - r[n - 2] : (r[i + 1] - r[i - 1]) / 2));
  const bb = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  for (const p of pts) for (let c = 0; c < 3; c++) { bb[c] = Math.min(bb[c], p[c] - p[3] * 1.05); bb[c + 3] = Math.max(bb[c + 3], p[c] + p[3] * 1.05); }
  const f = (x, y, z) => {
    const q = nearest(x, y, z), i = q.i, t = q.t, t2 = t * t, t3 = t2 * t;
    return Math.sqrt(q.d2) - ((2 * t3 - 3 * t2 + 1) * r[i] + (t3 - 2 * t2 + t) * sl[i] + (3 * t2 - 2 * t3) * r[i + 1] + (t3 - t2) * sl[i + 1]);
  };
  f.b = bb;
  return f;
}
