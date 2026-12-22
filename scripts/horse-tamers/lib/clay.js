/**
 * Shapes the horse and the youth are made of, on top of the fields of sdf.js: a loft through elliptic sections, locks
 * of hair, veins laid on a surface, fine wrinkles.
 */
import { V, M3, tube, union, spline, hash, noise3 } from './sdf.js';

/** Move `p` onto the level set `field = level` along the gradient. */
export function snap(field, p, level = 0, iters = 12) {
  let [x, y, z] = p;
  const e = 1e-3;
  for (let i = 0; i < iters; i++) {
    const d = field(x, y, z) - level;
    const gx = field(x + e, y, z) - field(x - e, y, z), gy = field(x, y + e, z) - field(x, y - e, z), gz = field(x, y, z + e) - field(x, y, z - e);
    const gl = Math.hypot(gx, gy, gz) || 1;
    x -= d * gx / gl; y -= d * gy / gl; z -= d * gz / gl;
    if (Math.abs(d) < 2e-5) break;
  }
  return [x, y, z];
}

/** Unit normal of a field at p. */
export function normalAt(field, p, e = 2e-3) {
  const [x, y, z] = p;
  return V.norm([field(x + e, y, z) - field(x - e, y, z), field(x, y + e, z) - field(x, y - e, z), field(x, y, z + e) - field(x, y, z - e)]);
}

/**
 * A body through elliptic sections: every station has a centre `c`, the direction `u` of its top, the radii up
 * (`rt`), down (`rb`) and sideways (`w`). The curve is smooth (Catmull-Rom), the ends are rounded.
 * `at(t, angle, out)` gives a point of the surface: t in stations, angle from the top (0) over the left side (90)
 * to the bottom (180).
 */
export function loft(stations, { n = 36, cap = 0.6 } = {}) {
  const rows = spline(stations.map((s) => [...s.c, ...V.norm(s.u), s.rt, s.rb, s.w]), n);
  const W = 9, T = new Float64Array((n + 1) * W);
  rows.forEach((r, i) => T.set(r, i * W));
  const q = new Float64Array(W), dq = new Float64Array(3);
  const evalAt = (g) => {
    const i = Math.min(n - 1, Math.max(0, Math.floor(g))), t = g - i;
    const a = Math.max(0, i - 1) * W, b = i * W, c = (i + 1) * W, d = Math.min(n, i + 2) * W;
    const t2 = t * t, t3 = t2 * t;
    for (let k = 0; k < W; k++) {
      const p0 = T[a + k], p1 = T[b + k], p2 = T[c + k], p3 = T[d + k];
      q[k] = 0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (3 * p1 - p0 - 3 * p2 + p3) * t3);
      if (k < 3) dq[k] = 0.5 * ((p2 - p0) + 2 * (2 * p0 - 5 * p1 + 4 * p2 - p3) * t + 3 * (3 * p1 - p0 - 3 * p2 + p3) * t2);
    }
  };
  // the planes of the sections: they hold `u`, and lie across the curve otherwise. A point belongs to the section
  // whose plane it lies in, so the outline is exactly the drawn one and there is no seam inside a bend.
  const P = new Float64Array((n + 1) * 4);
  for (let i = 0; i <= n; i++) {
    evalAt(i);
    const u = V.norm([q[3], q[4], q[5]]), t = [dq[0], dq[1], dq[2]];
    const a = V.norm(V.mad(t, u, -V.dot(t, u)));
    P.set([...a, V.dot(a, q)], i * 4);
  }
  const plane = (i, x, y, z) => P[i * 4] * x + P[i * 4 + 1] * y + P[i * 4 + 2] * z - P[i * 4 + 3];
  let ax = 0, ay = 0, az = 1;
  const across = (g) => {
    const i = Math.min(n - 1, Math.floor(g)), t = g - i, a = i * 4;
    ax = P[a] + (P[a + 4] - P[a]) * t; ay = P[a + 1] + (P[a + 5] - P[a + 1]) * t; az = P[a + 2] + (P[a + 6] - P[a + 2]) * t;
    const l = Math.sqrt(ax * ax + ay * ay + az * az) || 1;
    ax /= l; ay /= l; az /= l;
  };
  const make = (i0, i1) => (x, y, z) => {
    let best = Infinity, g = 0, prev = plane(i0, x, y, z);
    if (prev <= 0 && i0 === 0) best = 1e6; // before the first section
    for (let i = i0; i < i1; i++) {
      const next = plane(i + 1, x, y, z);
      if (prev >= 0 && next < 0) {
        const t = prev / (prev - next), a = i * W, b = a + W;
        const ex = x - T[a] - (T[b] - T[a]) * t, ey = y - T[a + 1] - (T[b + 1] - T[a + 1]) * t, ez = z - T[a + 2] - (T[b + 2] - T[a + 2]) * t;
        const d = ex * ex + ey * ey + ez * ez;
        if (d < best) { best = d; g = i + t; }
      }
      prev = next;
    }
    if (best === Infinity && (i0 > 0 || i1 < n)) return field(x, y, z);
    if (i1 < n) { /* the end is far from here */ } else if (prev >= 0 && best > 9e5) g = n;
    else if (prev >= 0) {
      const a = n * W, ex = x - T[a], ey = y - T[a + 1], ez = z - T[a + 2];
      if (ex * ex + ey * ey + ez * ez < best) g = n;
    }
    evalAt(g);
    across(g);
    if (g > 0 && g < n) {
      // settle on the smooth curve
      const m = dq[0] * ax + dq[1] * ay + dq[2] * az;
      let st = ((x - q[0]) * ax + (y - q[1]) * ay + (z - q[2]) * az) / (m || 1);
      st = st > 0.5 ? 0.5 : st < -0.5 ? -0.5 : st;
      g = Math.min(n, Math.max(0, g + st));
      evalAt(g);
      across(g);
    }
    let ux = q[3], uy = q[4], uz = q[5];
    const ut = ux * ax + uy * ay + uz * az;
    ux -= ut * ax; uy -= ut * ay; uz -= ut * az;
    const ul = Math.sqrt(ux * ux + uy * uy + uz * uz) || 1;
    ux /= ul; uy /= ul; uz /= ul;
    const sx = uy * az - uz * ay, sy = uz * ax - ux * az, sz = ux * ay - uy * ax;
    const ex = x - q[0], ey = y - q[1], ez = z - q[2];
    const a = ex * sx + ey * sy + ez * sz, b = ex * ux + ey * uy + ez * uz, c = g > 0 && g < n ? 0 : ex * ax + ey * ay + ez * az;
    const rv = b > 0 ? q[6] : q[7], rw = q[8], rc = cap * (rv < rw ? rv : rw);
    const a1 = a / rw, b1 = b / rv, c1 = c / rc;
    const k0 = Math.sqrt(a1 * a1 + b1 * b1 + c1 * c1);
    if (k0 < 1e-6) return -(rv < rw ? rv : rw);
    const a2 = a1 / rw, b2 = b1 / rv, c2 = c1 / rc;
    return k0 * (k0 - 1) / Math.sqrt(a2 * a2 + b2 * b2 + c2 * c2);
  };
  const field = make(0, n);
  field.local = (c, r) => {
    const d = new Float64Array(n);
    let best = Infinity;
    for (let i = 0; i < n; i++) {
      const a = i * W, b = a + W, dx = T[b] - T[a], dy = T[b + 1] - T[a + 1], dz = T[b + 2] - T[a + 2];
      const t = Math.min(1, Math.max(0, ((c[0] - T[a]) * dx + (c[1] - T[a + 1]) * dy + (c[2] - T[a + 2]) * dz) / Math.max(1e-12, dx * dx + dy * dy + dz * dz)));
      d[i] = Math.hypot(c[0] - T[a] - dx * t, c[1] - T[a + 1] - dy * t, c[2] - T[a + 2] - dz * t);
      if (d[i] < best) best = d[i];
    }
    // the section through a point is slanted, not square to the curve: look well past the nearest place
    const lim = best * 1.7 + 3 * r;
    let i0 = 0, i1 = n;
    while (i0 < n - 1 && d[i0] > lim) i0++;
    while (i1 > i0 + 1 && d[i1 - 1] > lim) i1--;
    if (i1 - i0 > n * 0.8) return field;
    const f = make(i0, i1);
    f.b = field.b;
    return f;
  };
  const bb = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  for (const r of rows) {
    const R = Math.max(r[6], r[7], r[8]);
    for (let k = 0; k < 3; k++) { bb[k] = Math.min(bb[k], r[k] - R); bb[k + 3] = Math.max(bb[k + 3], r[k] + R); }
  }
  field.b = bb;
  const m = stations.length - 1;
  /** The frame of a section: centre, axis, up, side and radii at `t` (in stations). */
  field.section = (t) => {
    const g = Math.max(0, Math.min(n, t / m * n));
    evalAt(g);
    across(g);
    const axis = [ax, ay, az];
    let up = [q[3], q[4], q[5]];
    up = V.norm(V.mad(up, axis, -V.dot(up, axis)));
    return { c: [q[0], q[1], q[2]], ax: axis, up, side: V.cross(up, axis), rt: q[6], rb: q[7], w: q[8] };
  };
  field.at = (t, deg, out = 0) => {
    const s = field.section(t), a = deg * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a);
    const rv = ca > 0 ? s.rt : s.rb;
    const n1 = V.norm(V.add(V.mul(s.up, ca / rv), V.mul(s.side, sa / s.w)));
    return V.mad(V.add(s.c, V.add(V.mul(s.up, ca * rv), V.mul(s.side, sa * s.w))), n1, out);
  };
  return field;
}

/** A station from the outline: the point on the top line, the one below it, the half width; `mid` = height of the widest level. */
export function station(top, bot, w, mid = 0.45) {
  const d = V.sub(top, bot), h = V.len(d);
  return { c: V.mad(top, d, -mid), u: d, rt: h * mid, rb: h * (1 - mid), w };
}

/** A polyline laid on the surface: where a point fell through to another side of the body the longest unbroken piece is kept. */
export function follow(field, line, level = 0) {
  const q = line.map((p) => snap(field, p, level)), n = q.length;
  let best = [0, 0], a = 0;
  for (let i = 1; i <= n; i++) {
    if (i < n && V.dist(q[i], q[i - 1]) < 0.02 + 2.5 * V.dist(line[i].slice(0, 3), line[i - 1].slice(0, 3))) continue;
    if (i - a > best[1] - best[0]) best = [a, i];
    a = i;
  }
  return q.slice(best[0], Math.max(best[1], best[0] + 2));
}

/** A vein or a tendon: a cord laid on the surface of `field` through points near it. */
export function vein(field, pts, r, sink = 0.35, n = 0) {
  const line = spline(pts.map((p) => p.slice(0, 3)), n || (pts.length - 1) * 7);
  const laid = follow(field, line, -r * sink), m = laid.length - 1;
  return tube(laid.map((q, i) => {
    const e = Math.min(1, Math.min(i, m - i) / 3 + 0.35);
    return [...q, r * e];
  }));
}

/**
 * A muscle lying on the body: a roll along points near the surface of `field`, its radius swelling and thinning.
 * `sink` is how much of the radius lies under the surface (1 = nothing shows).
 */
export function strap(field, pts, sink = 0.55, n = 0) {
  const line = spline(pts, n || (pts.length - 1) * 7), m = line.length - 1;
  const q = smoothLine(line.map((p) => snap(field, p)), 3);
  return tube(q.map((c, i) => {
    const e = Math.min(1, Math.min(i, m - i) / (m * 0.22)), s = 1.12 + (sink - 1.12) * e * e * (3 - 2 * e); // the ends dive under
    return [...V.mad(c, normalAt(field, c, 6e-3), -line[i][3] * s), line[i][3]];
  }));
}

/** Even out a polyline (the ends stay). */
export function smoothLine(line, times = 2) {
  let q = line;
  for (let t = 0; t < times; t++) q = q.map((p, i) => (i === 0 || i === q.length - 1 ? p : V.lerp(V.lerp(q[i - 1], q[i + 1], 0.5), p, 0.5)));
  return q;
}

/**
 * A furrow between two muscles: a cord to carve, its middle `lift` above the surface of `field`, thinning out at both ends.
 * @returns {[Function, number]} the cutter and the rounding of its rim, for `carve`
 */
export function furrow(field, pts, r, k, lift = 0.25) {
  const line = smoothLine(follow(field, spline(pts, (pts.length - 1) * 8)), 4), m = line.length - 1;
  // tapered by length, not by number: points that the surface pushed together must not drill a hole
  const run = [0];
  for (let i = 1; i <= m; i++) run.push(run[i - 1] + V.dist(line[i], line[i - 1]));
  const L = run[m];
  return [tube(line.map((q, i) => {
    const e = Math.sin(Math.PI * Math.min(1, Math.min(run[i], L - run[i]) / Math.max(L * 0.32, 4 * r)) / 2);
    const nr = normalAt(field, q, 6e-3);
    return [...V.mad(q, nr, r * lift + (1 - e) * (r + k * 0.4)), r];
  })), k];
}

/**
 * A lock of hair: `n` wavy strands round a path of [x, y, z, half width], close at the root, apart at the tip.
 * `flat` presses the lock along `up`.
 */
export function lock(path, { n = 5, seed = 1, wave = 0.5, waves = 2, flat = 0.5, up = null, tip = 0.25, steps = 16, k = 0.004, spread = 1 } = {}) {
  const line = spline(path, steps), m = line.length - 1;
  const strands = [];
  for (let s = 0; s < n; s++) {
    const h1 = hash(seed, s, 1), h2 = hash(seed, s, 2), h3 = hash(seed, s, 3), h4 = hash(seed, s, 4);
    const a0 = s / n * Math.PI * 2 + h1 * 0.6, end = m - Math.floor(h2 * steps * 0.22);
    const pts = [];
    for (let i = 0; i <= end; i++) {
      const p = line[i], t = i / m;
      const ax = V.norm(V.sub(line[Math.min(m, i + 1)], line[Math.max(0, i - 1)]).slice(0, 3));
      let u = up || [0, 0, 1];
      u = V.norm(V.mad(u, ax, -V.dot(u, ax)));
      const sd = V.cross(u, ax);
      const w = p[3], ph = h3 * 6.28 + t * waves * 6.28;
      const rr = w * (0.62 + 0.35 * spread * t);
      const ox = Math.cos(a0) * rr + Math.sin(ph) * w * wave * (0.2 + 0.8 * t);
      const oy = (Math.sin(a0) * rr + Math.cos(ph * 0.8 + 1) * w * wave * 0.5 * t) * flat;
      const q = V.add(p.slice(0, 3), V.add(V.mul(sd, ox), V.mul(u, oy)));
      const e = i / end;
      const r = w * (1.25 / Math.sqrt(n)) * (0.85 + 0.3 * h4) * (e < 0.6 ? 1 : 1 - (1 - tip) * ((e - 0.6) / 0.4) ** 1.4);
      pts.push([...q, Math.max(0.009, r)]);
    }
    strands.push(tube(pts));
  }
  return union(k, ...strands);
}

/** Parallel wrinkles as a displacement: ridges across `dir` every `pitch` metres inside a soft ball round `c`; with `ring` they run round that point instead. */
export function wrinkles(list) {
  const f = (x, y, z) => {
    let h = 0;
    for (const w of list) {
      const dx = x - w.c[0], dy = y - w.c[1], dz = z - w.c[2];
      const d2 = (dx * dx + dy * dy + dz * dz) / (w.r * w.r);
      if (d2 >= 1) continue;
      const m = (1 - d2) * (1 - d2);
      const bend = noise3(x * 9 + 3.1, y * 9, z * 9) * (w.wander ?? 0.35);
      const a = (w.ring ? Math.hypot(x - w.ring[0], y - w.ring[1], z - w.ring[2]) : dx * w.dir[0] + dy * w.dir[1] + dz * w.dir[2]) / w.pitch + bend;
      const s = Math.sin(a * 6.2831853);
      h += m * w.amp * (s > 0 ? 1 - (1 - s) * (1 - s) : s * 0.9);
    }
    return h;
  };
  f.amp = Math.max(0, ...list.map((w) => w.amp));
  return f;
}

/** The unit frame of a limb bone: y from a to b, z as near to `fwd` as possible; `at(t, x, z)`. */
export function bone(a, b, fwd = [0, 0, 1]) {
  const R = M3.alongY(V.sub(b, a), fwd), len = V.dist(a, b);
  return {
    a, b, R, len,
    at: (t, x = 0, z = 0) => V.add(V.lerp(a, b, t), M3.apply(R, [x, 0, z])),
    dir: (v) => M3.apply(R, v),
  };
}
