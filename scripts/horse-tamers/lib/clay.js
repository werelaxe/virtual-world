/**
 * Shapes the horse and the youth are made of, on top of the fields of sdf.js: a loft through elliptic sections, locks
 * of hair, veins laid on a surface, fine wrinkles.
 */
import { V, M3, tube, union, spline, hash, noise3, smoothstep } from './sdf.js';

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
    const before = prev <= 0 && i0 === 0;
    if (before) best = (x - T[0]) ** 2 + (y - T[1]) ** 2 + (z - T[2]) ** 2; // before the first section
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
    if (i1 < n) { /* the end is far from here */ } else if (prev >= 0) {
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
    const lim = best * 3 + 4 * r;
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
 * `flat` presses the lock along `up`; `full` is how thick the strands are (1.25 loose, 1.8 a solid mass with grooves).
 */
export function lock(path, { n = 5, seed = 1, wave = 0.5, waves = 2, flat = 0.5, up = null, tip = 0.25, steps = 16, k = 0.004, spread = 1, full = 1.25, apart = 1, phase = 0, core = 0 } = {}) {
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
      const w = p[3], ph = phase + apart * h3 * 6.28 + t * waves * 6.28;
      const rr = w * (0.62 + 0.35 * spread * t);
      const ox = Math.cos(a0) * rr + Math.sin(ph) * w * wave * (0.2 + 0.8 * t);
      const oy = (Math.sin(a0) * rr + Math.cos(ph * 0.8 + 1) * w * wave * 0.5 * t) * flat;
      const q = V.add(p.slice(0, 3), V.add(V.mul(sd, ox), V.mul(u, oy)));
      const e = i / end;
      const r = w * (full / Math.sqrt(n)) * (0.85 + 0.3 * h4) * (e < 0.6 ? 1 : 1 - (1 - tip) * ((e - 0.6) / 0.4) ** 1.4);
      pts.push([...q, Math.max(0.0115, r)]);
    }
    strands.push(tube(pts));
  }
  if (core) strands.push(tube(line.slice(0, Math.ceil(m * 0.86)).map((p, i) => [...p.slice(0, 3), Math.max(0.012, p[3] * core * (1 - 0.45 * (i / m) ** 2))])));   // the hair inside, so that no light shows through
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

/**
 * A heavy tress of a tail: one mass along `path` (`[x, y, z, half width]`), combed into `grooves` strands that swing together
 * from side to side and part towards the end (`blunt` 1: cut square, 0: drawn out). `flat`: depth over width; `sway`: how far it
 * swings, in half widths.
 */
export function tress(path, { seed = 1, grooves = 9, waves = 2, sway = 0.35, flat = 0.75, amp = 0.2, blunt = 0, up = [1, 0, 0], steps = 22 } = {}) {
  const raw = spline(path, steps), m = raw.length - 1, H = (i) => hash(seed, i, 91), W = 11, A = new Float64Array((m + 1) * W);   // c, side, up, w, t
  const bb = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity], ph = H(1) * 6.28, rows = [];
  let wmax = 0;
  for (let i = 0; i <= m; i++) {
    const ax = V.norm(V.sub(raw[Math.min(m, i + 1)], raw[Math.max(0, i - 1)]).slice(0, 3)), u = V.norm(V.mad(up, ax, -V.dot(up, ax))), sd = V.cross(u, ax), t = i / m, g = smoothstep(0.12, 0.5, t);
    const w = raw[i][3] * (1 - (0.55 - 0.45 * blunt) * smoothstep(0.86, 1, t)), k = raw[i][3] * sway * g, a = 6.28 * waves * t + ph;
    const c = V.add(raw[i].slice(0, 3), V.add(V.mul(sd, k * Math.sin(a)), V.mul(u, 0.6 * k * Math.cos(a * 0.8))));
    A.set([...c, ...sd, ...u, w, t], i * W);
    rows.push(c);
    wmax = Math.max(wmax, w);
    for (let q = 0; q < 3; q++) { bb[q] = Math.min(bb[q], c[q] - w * 1.2); bb[q + 3] = Math.max(bb[q + 3], c[q] + w * 1.2); }
  }
  const out = new Float64Array(W), ends = Array.from({ length: grooves }, (_, i) => 1 - 0.2 * H(10 + i));
  const make = (i0, i1) => {
    const f = (x, y, z) => {
      let best = Infinity, bi = i0, bt = 0;
      for (let i = i0; i < i1; i++) {
        const a = i * W, b = a + W, dx = A[b] - A[a], dy = A[b + 1] - A[a + 1], dz = A[b + 2] - A[a + 2], px = x - A[a], py = y - A[a + 1], pz = z - A[a + 2];
        let t = (px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz || 1);
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        const e = (px - dx * t) ** 2 + (py - dy * t) ** 2 + (pz - dz * t) ** 2, d = Math.sqrt(e) - (A[a + 9] + (A[b + 9] - A[a + 9]) * t);
        if (d < best) { best = d; bi = i; bt = t; }
      }
      const a = bi * W;
      for (let k = 0; k < W; k++) out[k] = A[a + k] + (A[a + W + k] - A[a + k]) * bt;
      const ex = x - out[0], ey = y - out[1], ez = z - out[2], w = out[9], t = out[10];
      const s = ex * out[3] + ey * out[4] + ez * out[5], v = (ex * out[6] + ey * out[7] + ez * out[8]) / flat, along = Math.sqrt(Math.max(0, ex * ex + ey * ey + ez * ez - s * s - (v * flat) ** 2));
      const an = Math.atan2(v, s), q = grooves * an / 6.283185 + 0.3 * Math.sin(an * 2 + ph) + 0.55 * Math.sin(6.28 * waves * 0.8 * t + ph) * Math.min(1, t * 3);
      const r1 = Math.abs(Math.sin(Math.PI * q)), r2 = Math.abs(Math.sin(Math.PI * (q * 2 + 0.6 * Math.sin(5 * t + an)))), part = smoothstep(0.62, 1, t), j = ((Math.floor(q) % grooves) + grooves) % grooves;
      const h = Math.min(1, t * 5 + 0.25) * (amp + 0.32 * part), tip = 1 - (1 - 0.45 * part) * smoothstep(ends[j] - 0.12, ends[j] + 0.02, t);
      const R = w * (1.06 - h + h * Math.pow(r1, 0.75) + 0.05 * r2 * (1 - part)) * (0.55 + 0.45 * tip);
      return (Math.sqrt(s * s + v * v + along * along) - R) * (flat < 1 ? flat : 1);
    };
    return f;
  };
  const f = make(0, m);
  f.b = bb;
  f.slack = wmax * 0.22;
  f.local = (c, r) => {
    const d = new Float64Array(m);
    let best = Infinity;
    for (let i = 0; i < m; i++) { const a = rows[i], b = rows[i + 1], D = V.sub(b, a), t = Math.min(1, Math.max(0, V.dot(V.sub(c, a), D) / (V.dot(D, D) || 1))); d[i] = V.dist(c, V.mad(a, D, t)); best = Math.min(best, d[i]); }
    let i0 = 0, i1 = m;
    while (i0 < m - 1 && d[i0] > best + 2.4 * r + wmax * 2) i0++;
    while (i1 > i0 + 1 && d[i1 - 1] > best + 2.4 * r + wmax * 2) i1--;
    const g = make(i0, i1);
    g.b = bb;
    g.slack = f.slack;
    return g;
  };
  return f;
}

/**
 * A tail that streams out as a flat fan: `guides` are the lines the hair follows, from the outer edge to the inner one
 * (`[x, y, z]` from the dock to the tip, all in the same number of steps or not). Locks lie side by side on both faces,
 * swing together a little out of step, and run out in tufts of `group` to one wavy point each.
 */
export function fan(guides, { seed = 1, n = 18, group = 3, waves = 3, sway = 0.03, depth = 0.07, face = [1, 0, 0], steps = 34, dock = 0.05, width = 0.62, k = 0.005 } = {}) {
  const S = 60, H = (i, j = 0) => hash(seed, i, 171 + j), ph = H(0) * 6.28;
  const lines = guides.map((g) => { // by length
    const r = spline(g, 24), L = [0];
    for (let i = 1; i < r.length; i++) L.push(L[i - 1] + V.dist(r[i], r[i - 1]));
    let a = 0;
    return Array.from({ length: S + 1 }, (_, i) => { const l = L[L.length - 1] * i / S; while (a < r.length - 2 && L[a + 1] < l) a++; return V.lerp(r[a], r[a + 1], Math.min(1, (l - L[a]) / (L[a + 1] - L[a] || 1))); });
  });
  const on = (g, t) => { const x = Math.min(S - 1e-6, Math.max(0, t * S)), i = Math.floor(x); return V.lerp(g[i], g[i + 1], x - i); };
  const Q = lines.length - 1, at = (u, t) => { // across the guides: smooth
    const x = Math.min(Q - 1e-6, Math.max(0, u * Q)), i = Math.floor(x), q = x - i, a = on(lines[Math.max(0, i - 1)], t), b = on(lines[i], t), c = on(lines[i + 1], t), d = on(lines[Math.min(Q, i + 2)], t);
    return [0, 1, 2].map((e) => b[e] + 0.5 * q * (c[e] - a[e] + q * (2 * a[e] - 5 * b[e] + 4 * c[e] - d[e] + q * (3 * (b[e] - c[e]) + d[e] - a[e]))));
  };
  const list = [];
  for (const l of [1, -1, 0]) for (let j = 0; j < n; j++) {
    const G = Math.floor((j + (l < 0 ? 1 : 0)) / group), u = (j + 0.5 + 0.2 * l) / n, uG = Math.min(1, Math.max(0, ((G + 0.5) * group - (l < 0 ? 1 : 0)) / n)), T = 10 + G * 3 + l;
    const end = l ? 0.9 + 0.12 * H(T) - 0.05 * Math.abs(u - uG) * n * H(j, l + 5) : 0.72, late = 1.6 * u + 0.9 * (H(T, 2) - 0.5) + 0.5 * (H(j, l + 9) - 0.5), m = steps, L = [];
    for (let i = 0; i <= m; i++) {
      const x = i / m, t = x * end, v = u + (uG - u) * 0.8 * smoothstep(0.6, 1, x) * (l ? 1 : 0), c = at(v, t), tan = V.norm(V.sub(at(v, Math.min(1, t + 0.02)), at(v, Math.max(0, t - 0.02)))), sd = V.norm(V.cross(face, tan));
      const gap = V.dist(at(Math.min(1, v + 0.5 / n), t), at(Math.max(0, v - 0.5 / n), t)), D = depth * smoothstep(0, 0.25, t) * (1 - 0.45 * smoothstep(0.5, 1, t)) * Math.sqrt(1 - 0.75 * (2 * u - 1) ** 2);
      const w = (l ? 1 - 0.78 * smoothstep(0.58, 1.02, x) : 1 - 0.6 * smoothstep(0.6, 1, x)) * Math.min(0.036, Math.max(0.011, gap * width * (l ? 1 : 1.15))), y = sway * smoothstep(0.12, 0.6, t) * Math.sin(6.2832 * waves * t + ph + late);
      const out = l * (D + 0.35 * sway * smoothstep(0.3, 0.9, t) * Math.sin(4.7 * waves * t + 6.28 * H(T, 3)));
      L.push([...V.add(c, V.add(V.mul(sd, y), V.mul(face, out))), Math.max(0.0068, w, dock * (1 - smoothstep(0, 0.16, t)))]);
    }
    list.push(tube(L));
  }
  return union(k, ...list);
}
