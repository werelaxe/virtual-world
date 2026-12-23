/**
 * Hair carved as masses: thick wavy locks laid over a cap, each cut into a few strands by grooves.
 */
import { V, sweep, union, spline } from './sdf.js';

/**
 * A lock along a path of [x, y, z, r] points lying on a head. `out(p)` gives the outward direction. The lock is
 * `strands` rolls side by side that wind slowly about each other, so it reads as one mass scored by grooves.
 */
export function waveLock(path, out, { strands = 3, wind = 0.9, wave = 0, waves = 2, phase = 0, steps = 14, k = 0.0016, flat = 0.75 } = {}) {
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
      return [p[0] + f.b[0] * side + f.n[0] * up, p[1] + f.b[1] * side + f.n[1] * up, p[2] + f.b[2] * side + f.n[2] * up, r * (strands === 1 ? 1 : 0.56 + 0.1 * Math.cos(s * 2.4 + phase))];
    })));
  }
  return union(k, ...rolls);
}
