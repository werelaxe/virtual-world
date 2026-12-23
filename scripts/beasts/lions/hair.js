/**
 * Hair for the clay lions (fields of scripts/horse-tamers/lib/sdf.js): the combed lock and the mane laid of them.
 *
 * `lock` is one strand of hair as a sculptor cuts it: a flat roll that follows a path on the body, pointed at both ends, with the
 * grooves of the comb running along it. `lay` covers a body with them: roots thrown over its surface no nearer to one another
 * than the size of a lock there, every lock running along `flow` on the skin in a wave of its own, its tip curling in; the rows nearer to the
 * face lie over those behind them.
 */
import { V, castRay, hash, noise3 } from '../../horse-tamers/lib/sdf.js';

/**
 * @param {number[][]} pts `[x, y, z, w, nx, ny, nz]`: the middle line, half the width there and the normal of the skin
 * @param {{high?: number, strands?: number, cut?: number, phase?: number}} [o] `high`: thickness against the width (0.62); `strands`: ridges across
 *   (5), `cut`: depth of the grooves against the half width (0.16); `phase`: how unequal the ridges are
 */
export function lock(pts, o = {}) {
  const { high = 0.62, strands = 5, cut = 0.16, phase = 0 } = o, n = pts.length - 1, S = [], b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
  let wm = 0;
  for (const p of pts) { wm = Math.max(wm, p[3]); for (let c = 0; c < 3; c++) { b[c] = Math.min(b[c], p[c] - p[3] * 1.1); b[c + 3] = Math.max(b[c + 3], p[c] + p[3] * 1.1); } }
  // the frame at every point: the way of the lock and the normal square to it, both smooth from end to end
  const Fr = pts.map((p, i) => { const t = V.norm(V.sub(pts[Math.min(n, i + 1)], pts[Math.max(0, i - 1)])), m = [p[4], p[5], p[6]]; return [t, V.norm(V.mad(m, t, -V.dot(m, t)))]; });
  for (let i = 0; i < n; i++) {
    const p = pts[i], q = pts[i + 1], d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], l2 = Math.max(1e-12, V.dot(d, d)), [t0, n0] = Fr[i], [t1, n1] = Fr[i + 1], s0 = V.cross(t0, n0), s1 = V.cross(t1, n1);
    S.push([p[0], p[1], p[2], d[0], d[1], d[2], 1 / l2, p[3], q[3] - p[3], ...n0, ...V.sub(n1, n0), ...s0, ...V.sub(s1, s0)]);
  }
  const w = Math.PI * strands, k = 1 / high;
  const f = (x, y, z) => {
    let best = 1e18, B = S[0], T = 0;
    for (const s of S) {
      const px = x - s[0], py = y - s[1], pz = z - s[2];
      let t = (px * s[3] + py * s[4] + pz * s[5]) * s[6]; t = t < 0 ? 0 : t > 1 ? 1 : t;
      const ex = px - s[3] * t, ey = py - s[4] * t, ez = pz - s[5] * t, e2 = ex * ex + ey * ey + ez * ez;
      if (e2 < best) { best = e2; B = s; T = t; }
    }
    const r = B[7] + B[8] * T, ex = x - B[0] - B[3] * T, ey = y - B[1] - B[4] * T, ez = z - B[2] - B[5] * T;
    const h = ex * (B[9] + B[12] * T) + ey * (B[10] + B[13] * T) + ez * (B[11] + B[14] * T), s = ex * (B[15] + B[18] * T) + ey * (B[16] + B[19] * T) + ez * (B[17] + B[20] * T), a2 = Math.max(0, best - h * h - s * s);
    const q = Math.sqrt(s * s + a2 + h * h * k * k);
    let d = q < 1e-9 ? -r * high : (q * (q - r)) / Math.sqrt(s * s + a2 + h * h * k * k * k * k);
    if (d < wm) { const m = s / r, g = h > 0 ? 1 : Math.max(0, 1 + (3 * h) / r); if (m > -1.4 && m < 1.4) { const v = 0.5 - 0.5 * Math.cos(w * (m + 1 + 0.13 * Math.sin(3.1 * m + phase))); d += cut * r * g * v * v; } }
    return d;
  };
  f.b = b; f.slack = cut * wm; f.local = n < 4 ? null : (c, r) => {
    const d = S.map((s) => { let t = ((c[0] - s[0]) * s[3] + (c[1] - s[1]) * s[4] + (c[2] - s[2]) * s[5]) * s[6]; t = t < 0 ? 0 : t > 1 ? 1 : t; return Math.hypot(c[0] - s[0] - s[3] * t, c[1] - s[1] - s[4] * t, c[2] - s[2] - s[5] * t); }), lim = Math.min(...d) + 2.2 * r;
    let i0 = n, i1 = -1; d.forEach((v, i) => { if (v <= lim) { i0 = Math.min(i0, i); i1 = i; } });
    return i0 === 0 && i1 === n - 1 ? f : lock(pts.slice(i0, i1 + 2), o);
  };
  return f;
}

/** The outward normal of a field. */
export function normalOf(f, p, e = 0.02) {
  return V.norm([f(p[0] + e, p[1], p[2]) - f(p[0] - e, p[1], p[2]), f(p[0], p[1] + e, p[2]) - f(p[0], p[1] - e, p[2]), f(p[0], p[1], p[2] + e) - f(p[0], p[1], p[2] - e)]);
}

/**
 * Lay locks over `skin`.
 * @param {Object} o
 * @param {Function} o.skin the field they lie on
 * @param {number[][]} o.core points inside it, spread along the middle of the hair: the rays that find the roots end there
 * @param {(p: number[], n: number[]) => ?{dir: number[], w: number, len?: number, order?: number, wave?: number, curl?: number, lift?: number, strands?: number}} o.at what grows at a
 *   point: the way it is combed, half the width and the length (in `w`, 6) of a lock; the higher `order` lies on top; null for bare skin
 * @param {number} [o.gap] the least distance between roots in `w` (1.5)
 * @returns {Array} parts for `add`
 */
export function lay(o) {
  const { skin, core, at, gap = 1.5, reach = 8, tries = 5000, seed = 1, k = 0.025, steps = 13, high, cut } = o, roots = [], out = [];
  for (let i = 0; i < tries; i++) {
    const c = core[Math.floor(hash(i, seed, 1) * core.length)], a = hash(i, seed, 2) * 2 * Math.PI, y = hash(i, seed, 3) * 2 - 1, q = Math.sqrt(1 - y * y), d = [q * Math.cos(a), y, q * Math.sin(a)];
    const t = castRay(skin, V.mad(c, d, reach), V.mul(d, -1), reach, 1e-3);
    if (t < 0) continue;
    const p = V.mad(c, d, reach - t), n = normalOf(skin, p), g = at(p, n);
    if (!g || !(g.w > 0)) continue;
    if (roots.some((r) => V.dist(r.p, p) < gap * Math.min(r.g.w, g.w) + gap * 0.5 * Math.abs(r.g.w - g.w))) continue;
    roots.push({ p, n, g, i });
  }
  roots.sort((a, b) => (a.g.order || 0) - (b.g.order || 0));
  for (const { p: p0, n: n0, g, i } of roots) {
    const L = (g.len || 6) * g.w * (0.85 + 0.35 * hash(i, seed, 5)), ds = L / steps, wave = (g.wave ?? 0.7), ph = noise3(p0[0] * 0.45 + seed, p0[1] * 0.45, p0[2] * 0.45) * 5 + (hash(i, seed, 6) - 0.5) * 1.4, curl = (g.curl ?? 1.2) * Math.sign(-Math.cos(ph + 5.6) || 1) * -1, lift = g.lift ?? 0.4;
    let p = p0, n = n0, d = V.norm(V.mad(g.dir, n, -V.dot(g.dir, n)));
    const pts = [];
    for (let s = 0; s <= steps; s++) {
      const t = s / steps, w = g.w * (t < 0.3 ? 0.5 + 0.5 * Math.sin((t / 0.3) * Math.PI / 2) : Math.pow(Math.cos(((t - 0.3) / 0.7) * Math.PI / 2 * 0.94), 0.75)), up = g.w * (lift * Math.sin(Math.PI * Math.min(1, t * 1.15 + 0.02)) - 0.12 * (1 - t));
      const h = skin(p[0], p[1], p[2]); p = V.mad(p, n, up - h);
      pts.push([...p, Math.max(w, g.w * 0.12), ...n]);
      // the comb: the way of the coat here, turned in the plane of the skin by the wave and, at the tip, by the curl
      const fresh = at(p, n), base = fresh ? fresh.dir : d, a = wave * Math.cos(ph + t * 5.6) + curl * Math.pow(t, 2.6), m = V.norm(V.mad(base, n, -V.dot(base, n))), side = V.cross(n, m), go = V.add(V.mul(m, Math.cos(a)), V.mul(side, Math.sin(a)));
      d = V.norm(V.add(V.mul(d, 0.35), go));
      p = V.mad(p, d, ds); n = normalOf(skin, p);
    }
    out.push([lock(pts, { strands: g.strands || 5, high: g.high ?? high, cut: g.cut ?? cut, phase: hash(i, seed, 7) * 6 }), k]);
  }
  out.count = roots.length;
  return out;
}
