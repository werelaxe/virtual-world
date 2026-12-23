/**
 * Hair carved as masses: thick wavy locks laid over a cap, each cut into a few strands by grooves.
 */
import { V, union, spline } from '../../horse-tamers/lib/sdf.js';
import { sweep } from './sweep.js';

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
