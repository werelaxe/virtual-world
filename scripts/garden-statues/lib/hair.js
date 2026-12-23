/**
 * Hair carved as masses: thick wavy locks laid over a cap, each cut into a few strands by grooves.
 */
import { V, M3, union, spline, ellipsoid, hash, smoothstep } from '../../horse-tamers/lib/sdf.js';
import { sweep, sweepTable } from './sweep.js';

/**
 * A lock along a path of [x, y, z, r] points lying on a head. `out(p)` gives the outward direction. The lock is
 * `strands` rolls side by side that wind slowly about each other, so it reads as one mass scored by grooves.
 */
export function waveLock(path, out, { strands = 3, wind = 0.9, wave = 0, waves = 2, phase = 0, steps = 14, k = 0.0016, flat = 0.75, thin = 0.56 } = {}) {
  const pts = spline(path, steps), n = pts.length, rolls = [];
  const frames = pts.map((p, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
    const t = V.norm(V.sub(b, a)), o = out(p), nn = V.norm(V.sub(o, V.mul(t, V.dot(o, t))));
    return { t, n: nn, b: V.cross(t, nn) };
  });
  for (let s = 0; s < strands; s++) {
    const off = strands === 1 ? 0 : (s / (strands - 1) - 0.5) * 2;
    rolls.push(sweep(pts.map((p, i) => {
      const u = i / (n - 1), a = wind * Math.sin(u * 3.1 + phase) * 0.9, f = frames[i], r = p[3];
      const w = off * r * 0.92, side = w * Math.cos(a) + wave * r * Math.sin(u * waves * 6.283 + phase), up = w * Math.sin(a) * flat;
      return [p[0] + f.b[0] * side + f.n[0] * up, p[1] + f.b[1] * side + f.n[1] * up, p[2] + f.b[2] * side + f.n[2] * up, r * (strands === 1 ? 1 : thin + 0.18 * thin * Math.cos(s * 2.4 + phase))];
    })));
  }
  return union(k, ...rolls);
}

/**
 * A head of hair to comb: `on(azimuth, elevation, lift)` is a point over the cap in the frame of the head (azimuth from the
 * face, + to the left of the figure), `lay` puts a lock through knots [azimuth, elevation, lift, width factor] on it.
 */
export function comb(c = [0, 0.038, -0.018], r = [0.0875, 0.1, 0.108]) {
  const out = (p) => V.norm([(p[0] - c[0]) / r[0] ** 2, (p[1] - c[1]) / r[1] ** 2, (p[2] - c[2]) / r[2] ** 2]);
  const on = (az, el, lift = 0) => {
    const a = az * Math.PI / 180, e = el * Math.PI / 180, p = [c[0] + Math.sin(a) * Math.cos(e) * r[0], c[1] + Math.sin(e) * r[1], c[2] + Math.cos(a) * Math.cos(e) * r[2]];
    return V.mad(p, out(p), lift);
  };
  const locks = [];
  const lay = (knots, w, o = {}) => locks.push(waveLock(knots.map(([az, el, lift, k]) => [...on(az, el, lift), w * k]), out, o));
  return { c, r, out, on, lay, locks };
}

/**
 * A curl seen from above: a strand wound into a snail, highest in the middle. `out` is the direction it faces, `r` its
 * radius, `thick` the radius of the strand, `turns` how often it goes round, `hand` +1/-1 the sense, `at` degrees where it starts.
 */
export function snail(c, out, r, { thick = 0.3, turns = 1.6, hand = 1, at = 0, rise = 0.35, k = 0.0012 } = {}) {
  const n = V.norm(out), a = V.norm(Math.abs(n[1]) < 0.9 ? V.cross([0, 1, 0], n) : V.cross([1, 0, 0], n)), b = V.cross(n, a), N = Math.ceil(turns * 14), p = [];
  for (let i = 0; i <= N; i++) { const u = i / N, q = at * Math.PI / 180 + hand * u * turns * 2 * Math.PI, R = r * (1 - thick) * (1 - 0.86 * u ** 1.15), w = thick * r * (0.8 + 0.2 * Math.sin(Math.PI * u) - 0.25 * u); p.push([...V.add(V.add(c, V.mul(n, rise * r * u)), V.add(V.mul(a, Math.cos(q) * R), V.mul(b, Math.sin(q) * R))), w]); }
  return union(k, sweep(p), ellipsoid(V.mad(c, n, -0.25 * r), [r * 0.72, r * 0.72, r * 0.72]));
}

/** A loop of hair, stood up like a petal: from `foot` in the direction `up`, open towards `out`; `r` half its width, `long` its height. */
export function loop(foot, up, out, r, { long = 2.6, thick = 0.34, k = 0.0016, fill = 0.5 } = {}) {
  const u = V.norm(up), n = V.norm(V.sub(out, V.mul(u, V.dot(out, u)))), a = V.cross(u, n), H = long * r, p = [];
  for (let i = 0; i <= 22; i++) {
    const q = i / 22 * Math.PI, t = Math.sin(q), R = r * (1 - thick);
    p.push([...V.add(foot, V.add(V.mul(a, -Math.cos(q) * R * (0.55 + 0.45 * t)), V.add(V.mul(u, (H - r * thick) * t ** 0.8), V.mul(n, 0.35 * r * t)))), r * thick * (0.75 + 0.35 * t)]);
  }
  // the loop lies on its own inner strand
  const core = [0, 0.3, 0.6, 0.82].map((t, i) => [...V.add(foot, V.add(V.mul(u, (H - r) * t), V.mul(n, (0.12 + 0.2 * Math.sin(t * 3)) * r))), r * fill * (i === 3 ? 0.8 : 1)]);
  return union(k, sweep(p), sweep(core), ellipsoid(V.add(foot, V.add(V.mul(u, H * 0.42), V.mul(n, -0.3 * r))), [r * 0.7, H * 0.45, r * 0.5], M3.fromAxes(a, u, n)));
}

/** A corkscrew ringlet that hangs along a path of [x, y, z, r]: one thick strand wound round it, `turns` times. */
export function ringlet(path, { turns = 4, thick = 0.56, hand = 1, phase = 0, steps = 10, k = 0.0014 } = {}) {
  const pts = spline(path, steps), n = pts.length, wound = [];
  let a = null;
  for (let i = 0; i < n; i++) {
    const t = V.norm(V.sub(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)])), q = phase + hand * i / (n - 1) * turns * 2 * Math.PI, r = pts[i][3];
    a = V.norm(V.sub(a || (Math.abs(t[0]) < 0.8 ? [1, 0, 0] : [0, 0, 1]), V.mul(t, V.dot(a || (Math.abs(t[0]) < 0.8 ? [1, 0, 0] : [0, 0, 1]), t))));
    const b = V.cross(t, a), R = r * (1 - thick);
    wound.push([...V.add(pts[i], V.add(V.mul(a, Math.cos(q) * R), V.mul(b, Math.sin(q) * R))), r * thick]);
  }
  return union(k, sweep(wound), sweep(pts.map((p) => [p[0], p[1], p[2], p[3] * 0.62])));
}

/** A plait of three strands along a path of [x, y, z, r], flat against what lies under it (`out` as in waveLock); `turns` how often a strand crosses over and back, by itself one for every six widths. */
export function plait(path, out, { turns = 0, thick = 0.5, steps = 16, k = 0.0012 } = {}) {
  const pts = spline(path, steps), n = pts.length;
  if (!turns) turns = pts.reduce((l, p, i) => (i ? l + V.dist(p, pts[i - 1]) / (3 * (p[3] + pts[i - 1][3])) : 0), 0);
  const f = pts.map((p, i) => { const t = V.norm(V.sub(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)])), o = out(p), m = V.norm(V.sub(o, V.mul(t, V.dot(o, t)))); return { m, b: V.cross(t, m) }; });
  return union(k, ...[0, 1, 2].map((s) => sweep(pts.map((p, i) => { const q = i / (n - 1) * turns * 2 * Math.PI + s * 2 * Math.PI / 3, side = Math.sin(q) * p[3] * 0.72, up = Math.sin(2 * q) * p[3] * 0.34; return [...V.add(p, V.add(V.mul(f[i].b, side), V.mul(f[i].m, up))), p[3] * thick]; }))));
}

/**
 * Hair combed towards a knot: unequal strands cut into a cap round the axis `up` through `pole`. Returns the field with grooves
 * `deep` metres deep, about `n` strands round the head; `turn` lets them wind on their way (radians per metre from the pole).
 */
export function combed(f, { pole, up = [0, 1, 0], front = [0, 0, 1], n = 40, deep = 0.0016, turn = 0, seed = 1 }) {
  const y = V.norm(up), z = V.norm(V.sub(front, V.mul(y, V.dot(front, y)))), x = V.cross(y, z), s1 = hash(seed, 1, 7) * 6.283, s2 = hash(seed, 2, 7) * 6.283;
  const g = (px, py, pz) => {
    const d = f(px, py, pz); if (d > 0.012 || d < -0.012) return d;
    const q = [px - pole[0], py - pole[1], pz - pole[2]], u = V.dot(q, x), v = V.dot(q, z), r = Math.hypot(u, v), a = Math.atan2(u, v) + turn * r, c = a + 0.055 * Math.sin(5 * a + s1) + 0.03 * Math.sin(11 * a + s2), w = Math.hypot(Math.sin(c * n / 2), 0.14) / 1.01, m = Math.hypot(Math.sin(c * n * 1.37 / 2 + s2), 0.2) / 1.02;
    // narrow valleys, round backs
    return d + deep * smoothstep(0.012, 0.035, r) * (0.62 * (1 - Math.abs(w)) ** 2 + 0.38 * (1 - Math.abs(m)) ** 2);
  };
  g.b = f.b; g.slack = (f.slack || 0) + deep; return g;
}

/** The back of a strand and the valley beside it: 0 in the valley at every whole `t`, 1 at most on the back between; no two alike. */
export function strandAt(t, seed = 1) {
  const i = Math.floor(t), f = t - i, a = 0.5 + 0.16 * (hash(i, seed, 11) - 0.5), g = f < a ? f / a * 0.5 : 0.5 + (f - a) / (1 - a) * 0.5;      // the ridge does not lie in the middle
  return (Math.sqrt(4 * g * (1 - g) + 0.03) - 0.173) * 1.18 * (0.62 + 0.38 * hash(i, seed, 5));
}

/**
 * Hair as one mass with its waves cut into it: what stands on a carved head of the baroque. First build the mass (a cap joined softly to
 * the swellings at the sides, so that it grows out of the crown), then say how the hair runs over it:
 * `flow(x, y, z)` returns `[v, u, amount]`: `v` counts the strands across (one whole number a strand), `u` metres along them, `amount` 0..1
 * how deep they are cut here. Strands follow the lines where `v` stays the same: bend them by adding a sine of `u` to `v`.
 * @param {object} o `deep` metres from the back of a strand to its valley, `fine` share of a second comb, `teeth` its strands to one of the first, `swell` metres the whole mass rises and falls every `every` metres
 */
export function waved(f, { flow, deep = 0.0035, fine = 0.35, teeth = 3, swell = 0, every = 0.04, seed = 1 }) {
  const reach = deep + swell, g = (x, y, z, lim) => {
    const d = f(x, y, z, lim); if (d > 0.016 || d < -0.016) return d;
    const [v, u, w] = flow(x, y, z); if (!(w > 0)) return d;
    const far = 1 - smoothstep(0.008, 0.016, Math.abs(d)), h = deep * ((1 - fine) * strandAt(v, seed) + fine * strandAt(v * teeth + 0.37, seed + 7) - 0.75);
    return d - far * w * (h + swell * Math.sin(u / every * 2 * Math.PI + 0.35 * Math.sin(v)));
  };
  g.b = f.b; g.slack = (f.slack || 0) + reach; return g;
}

/**
 * A loose tress that lies flat, like a ribbon with a few strands combed into it: along a path of [x, y, z, half width] points, `out(p)` where its flat
 * side looks, `flat` its thickness to its width, `wave` how far it swings to the side (in half widths) and `twist` how far it turns over (degrees), both `waves` times.
 */
export function tress(path, out, { flat = 0.42, strands = 4, deep = 0.0028, wave = 0.3, waves = 2, twist = 18, phase = 0, drift = 0.7, steps = 10, seed = 1 } = {}) {
  let pts = spline(path, steps); const n = pts.length, frame = (P) => P.map((p, i) => { const t = V.norm(V.sub(P[Math.min(n - 1, i + 1)], P[Math.max(0, i - 1)])), o = out(p), m = V.norm(V.sub(o, V.mul(t, V.dot(o, t)))); return { m, b: V.cross(t, m) }; });
  const F0 = frame(pts); pts = pts.map((p, i) => [...V.mad(p, F0[i].b, wave * p[3] * Math.sin(i / (n - 1) * waves * 6.283 + phase)), p[3]]);
  const F = frame(pts).map((f, i) => { const a = twist * Math.PI / 180 * Math.sin(i / (n - 1) * waves * 6.283 + phase + 1.2), c = Math.cos(a), s = Math.sin(a); return { m: V.add(V.mul(f.m, c), V.mul(f.b, s)), b: V.sub(V.mul(f.b, c), V.mul(f.m, s)) }; }), { nearest } = sweepTable(pts);
  const g = (x, y, z) => {
    const q = nearest(x, y, z), a = F[q.i], b = F[q.i + 1], t = q.t, dx = x - q.x, dy = y - q.y, dz = z - q.z, r = pts[q.i][3] + (pts[q.i + 1][3] - pts[q.i][3]) * t;
    const side = dx * (a.b[0] + (b.b[0] - a.b[0]) * t) + dy * (a.b[1] + (b.b[1] - a.b[1]) * t) + dz * (a.b[2] + (b.b[2] - a.b[2]) * t), up = Math.sqrt(Math.max(0, q.d2 - side * side)), e = Math.max(1e-3, Math.hypot(side / r, up / (r * flat))), d = Math.sqrt(q.d2) * (1 - 1 / e);
    if (d > 0.01) return d * 0.9;
    const u = (q.i + t) / (n - 1), v = Math.asin(Math.max(-1, Math.min(1, side / r))) / Math.PI * strands + 0.5 * strands + drift * Math.sin(u * waves * 4.1 + phase), ends = Math.min(1, r / 0.009);
    return (d - deep * ends * (strandAt(v, seed) - 0.75)) * 0.82;
  };
  const w = Math.max(...pts.map((p) => p[3])) * 1.1 + deep; g.b = [0, 1, 2].map((c) => Math.min(...pts.map((p) => p[c])) - w).concat([0, 1, 2].map((c) => Math.max(...pts.map((p) => p[c])) + w)); g.slack = deep; return g;
}
