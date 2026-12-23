/**
 * Drapery for implicit sculpts, built the way a modeller lays it: masses first (`column`, lofted from the silhouettes),
 * then folds drawn on them as half-buried rolls (`roll`) that meet in creases, then the cloth cut to its edges (`under`)
 * and hollowed behind them. Folds are drawn either from the viewpoint of a photograph (`drawFrom`: metres to the right
 * of the axis and height) or round the figure (`drawRound`: azimuth and height).
 */
import { V, castRay, add, displace, noise3 } from '../../horse-tamers/lib/sdf.js';
import { sweepTable } from './sweep.js';

/**
 * A way of drawing on the cloth from a viewpoint: `at(u, y)` returns the point of the level set seen at
 * horizontal offset u (metres to the right of the statue axis, as seen) and height y from azimuth `yaw`
 * (degrees, 0 = front, positive towards her left), like marking the block from a photograph position.
 */
export function drawFrom(field, level, yaw) {
  const a = yaw * Math.PI / 180;
  const dir = [Math.sin(a), 0, Math.cos(a)], right = [Math.cos(a), 0, -Math.sin(a)];
  const shifted = (x, y, z) => field(x, y, z) - level;
  const at = (u, y) => {
    const o = [right[0] * u + dir[0] * 1.2, y, right[2] * u + dir[2] * 1.2];
    const t = castRay(shifted, o, [-dir[0], 0, -dir[2]], 2.4);
    if (t < 0) return null;
    return [o[0] - dir[0] * t, y, o[2] - dir[2] * t];
  };
  at.field = field;
  return at;
}

/** Points on the level set by azimuth round a vertical axis: `at(thetaDeg, y)`; 0 = front, 90 = her left. */
export function drawRound(field, level, ax, az) {
  const shifted = (x, y, z) => field(x, y, z) - level;
  const at = (theta, y) => {
    const a = theta * Math.PI / 180, d = [Math.sin(a), 0, Math.cos(a)];
    const o = [ax + d[0] * 1.0, y, az + d[2] * 1.0];
    const t = castRay(shifted, o, [-d[0], 0, -d[2]], 1.0);
    if (t < 0) return null;
    return [o[0] - d[0] * t, y, o[2] - d[2] * t];
  };
  at.field = field;
  return at;
}

/** A smooth line y = L(u) through knots [u, y]: hems, rims and edges are written this way. */
export function lineThrough(knots) {
  const k = knots.slice().sort((a, b) => a[0] - b[0]);
  return (t) => {
    if (t <= k[0][0]) return k[0][1];
    if (t >= k[k.length - 1][0]) return k[k.length - 1][1];
    let i = 0;
    while (t > k[i + 1][0]) i++;
    const s = (t - k[i][0]) / (k[i + 1][0] - k[i][0]);
    // Catmull-Rom on the values keeps the line smooth through the knots
    const p0 = k[Math.max(0, i - 1)][1], p1 = k[i][1], p2 = k[i + 1][1], p3 = k[Math.min(k.length - 1, i + 2)][1];
    return 0.5 * (2 * p1 + (p2 - p0) * s + (2 * p0 - 5 * p1 + 4 * p2 - p3) * s * s + (3 * p1 - p0 - 3 * p2 + p3) * s * s * s);
  };
}

/** A fold drawn with `draw(a, b)` (from drawFrom or drawRound) through knots [a, b, halfWidth, height]. */
export function drawFold(draw, knots, n = 0) {
  const m = n || Math.max(6, (knots.length - 1) * 5);
  const pts = [];
  const k = knots.map((q) => q.slice());
  for (let i = 0; i <= m; i++) {
    const u = i / m * (k.length - 1), s0 = Math.min(k.length - 2, Math.floor(u)), t = u - s0;
    const p0 = k[Math.max(0, s0 - 1)], p1 = k[s0], p2 = k[s0 + 1], p3 = k[Math.min(k.length - 1, s0 + 2)];
    const q = [0, 1, 2, 3].map((c) => 0.5 * (2 * p1[c] + (p2[c] - p0[c]) * t + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * t * t + (3 * p1[c] - p0[c] - 3 * p2[c] + p3[c]) * t * t * t));
    const w = draw(q[0], q[1]);
    if (!w) continue;
    const f = draw.field, e = 2e-3;
    const g = V.norm([f(w[0] + e, w[1], w[2]) - f(w[0] - e, w[1], w[2]), f(w[0], w[1] + e, w[2]) - f(w[0], w[1] - e, w[2]), f(w[0], w[1], w[2] + e) - f(w[0], w[1], w[2] - e)]);
    pts.push([w[0], w[1], w[2], Math.max(0.002, q[2]), q[3], g[0], g[1], g[2]]);
  }
  return pts;
}

/** The intersection of several regions (largest value wins). */
export function all(...regions) {
  const n = regions.length;
  const f = (x, y, z) => {
    let d = -Infinity;
    for (let i = 0; i < n; i++) { const v = regions[i](x, y, z); if (v > d) d = v; }
    return d;
  };
  f.b = [-Infinity, -Infinity, -Infinity, Infinity, Infinity, Infinity];
  return f;
}

/* ------------------------------------------------------------------------- masses, rolls and layers */

/**
 * A lofted mass round a vertical axis: ellipses `[y, cx, cz, rx, rz]` from bottom to top, smoothly joined. The
 * workhorse for a skirt, a torso, a sleeve: its silhouettes are read straight off the front and the side view.
 */
export function column(sections, { n = 2, cap = 0.004 } = {}) {
  const s = sections.slice().sort((a, b) => a[0] - b[0]), m = s.length, y0 = s[0][0], y1 = s[m - 1][0], N = 400;
  const T = new Float64Array((N + 2) * 4);
  for (let i = 0; i <= N + 1; i++) {
    const y = y0 + (y1 - y0) * Math.min(1, i / N);
    let k = 0;
    while (k < m - 2 && y > s[k + 1][0]) k++;
    const h = s[k + 1][0] - s[k][0], t = (y - s[k][0]) / h, t2 = t * t, t3 = t2 * t;
    for (let c = 0; c < 4; c++) {
      const sl = (j) => (j <= 0 ? (s[1][c + 1] - s[0][c + 1]) / (s[1][0] - s[0][0]) : j >= m - 1 ? (s[m - 1][c + 1] - s[m - 2][c + 1]) / (s[m - 1][0] - s[m - 2][0]) : (s[j + 1][c + 1] - s[j - 1][c + 1]) / (s[j + 1][0] - s[j - 1][0]));
      T[i * 4 + c] = (2 * t3 - 3 * t2 + 1) * s[k][c + 1] + (t3 - 2 * t2 + t) * h * sl(k) + (3 * t2 - 2 * t3) * s[k + 1][c + 1] + (t3 - t2) * h * sl(k + 1);
    }
  }
  const inv = N / (y1 - y0);
  const f = (x, y, z) => {
    let u = (y - y0) * inv;
    u = u < 0 ? 0 : u > N ? N : u;
    const i = u | 0, t = u - i, o = i * 4;
    const cx = T[o] + (T[o + 4] - T[o]) * t, cz = T[o + 1] + (T[o + 5] - T[o + 1]) * t, rx = T[o + 2] + (T[o + 6] - T[o + 2]) * t, rz = T[o + 3] + (T[o + 7] - T[o + 3]) * t;
    const px = (x - cx) / rx, pz = (z - cz) / rz;
    let d;
    if (n === 2) {
      const k0 = Math.sqrt(px * px + pz * pz), k1 = Math.sqrt(px * px / (rx * rx) + pz * pz / (rz * rz));
      d = k0 < 1e-6 ? -Math.min(rx, rz) : Math.max(k0 * (k0 - 1) / k1, -Math.min(rx, rz));
    } else d = (Math.pow(Math.pow(Math.abs(px), n) + Math.pow(Math.abs(pz), n), 1 / n) - 1) * Math.min(rx, rz);
    d *= 0.92;
    const e = Math.max(y - y1, y0 - y);
    const h = cap - Math.abs(d - e);
    return (d > e ? d : e) + (h > 0 ? h * h / (4 * cap) : 0);
  };
  let b = [Infinity, y0, Infinity, -Infinity, y1, -Infinity];
  for (let i = 0; i <= N; i++) {
    const [cx, cz, rx, rz] = T.subarray(i * 4, i * 4 + 4);
    b = [Math.min(b[0], cx - rx), y0, Math.min(b[2], cz - rz), Math.max(b[3], cx + rx), y1, Math.max(b[5], cz + rz)];
  }
  f.b = b;
  f.slack = 0;
  return f;
}

/** A roll runs up to a fifth lower than the true distance: its box is wider by this much, so that a join feels it in time. */
const LOW = 0.008;

/**
 * A fold as a half-buried roll of clay: an elliptic section `w` wide to each side and `a` high over the cloth, swept
 * along a curve drawn on it. Joined to the cloth and to its neighbours with a small radius it leaves rounded ridges
 * that meet in creases, the way folds are carved; a roll lifted off the cloth overhangs it.
 * `draw` is from drawFrom or drawRound, knots are [a, b, w, a]. `crest` 2 gives a round section, less a keener ridge;
 * `life` is how far the width and the height wander along the fold, so that no two folds are alike. `rise` lifts both
 * ends off the cloth by so much: a roll used to cut a groove then leaves the surface gradually, like a chisel.
 */
export function roll(draw, knots, { lift = 0, n = 0, crest = 1.7, life = 0.16, rise = 0 } = {}) {
  const pts = drawFold(draw, knots, n || Math.max(6, (knots.length - 1) * 4));
  const m = pts.length;
  if (m < 2) return null;
  const bb = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity], Q = new Float64Array(m * 5);
  const s1 = knots[0][0] * 37.7 + knots[0][1] * 91.3, s2 = s1 * 1.7 + 2;
  pts.forEach((p, i) => {
    p[3] *= 1 + life * 0.6 * Math.sin(i * 0.83 + s1);
    if (p[4] > 0) p[4] *= 1 + life * Math.sin(i * 0.61 + s2);
    // where a fold runs out it sinks under the cloth instead of ending in a lip
    // (a shallow fold is the cap of a rounder roll sunk deeper: a very flat section would spoil the distance)
    const h = p[4], a = Math.max(h, 0.45 * p[3]), l = lift * h - (a - h) - Math.max(0, 0.0024 - h) * 1.2 + rise * Math.max(0, 1 - 5 * Math.min(i, m - 1 - i) / (m - 1)) ** 2, e = Math.max(p[3], a) * 1.05;
    for (let c = 0; c < 3; c++) { p[c] += p[5 + c] * l; bb[c] = Math.min(bb[c], p[c] - e); bb[c + 3] = Math.max(bb[c + 3], p[c] + e); }
    Q.set([p[3], a, p[5], p[6], p[7]], i * 5);
  });
  const { nearest } = sweepTable(pts), c1 = crest - 1, inv = 1 / crest;
  const f = (x, y, z) => {
    const q = nearest(x, y, z), k = q.i * 5, t = q.t;
    const w = Q[k] + (Q[k + 5] - Q[k]) * t, a = Q[k + 1] + (Q[k + 6] - Q[k + 1]) * t;
    const nx = Q[k + 2] + (Q[k + 7] - Q[k + 2]) * t, ny = Q[k + 3] + (Q[k + 8] - Q[k + 3]) * t, nz = Q[k + 4] + (Q[k + 9] - Q[k + 4]) * t;
    const en = ((x - q.x) * nx + (y - q.y) * ny + (z - q.z) * nz) / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1);
    // a superellipse of exponent `crest` across the fold, divided by its slope
    const n2 = en * en, l = Math.sqrt(q.d2 > n2 ? q.d2 - n2 : 0) / w, h = Math.abs(en) / a, m = w < a ? w : a;
    if (l + h < 1e-3) return -m;
    const lp = Math.pow(l, c1), hp = Math.pow(h, c1), S = lp * l + hp * h, g = Math.pow(S, inv - 1);
    const gl = lp / w, gh = hp / a, v = (g * S - 1) / (g * Math.sqrt(gl * gl + gh * gh) + 1e-9);
    return v > -m ? v : -m;
  };
  f.b = bb.map((v, i) => v + (i < 3 ? -LOW : LOW));
  f.slack = 0;
  return f;
}

/**
 * Cloth as cloth hangs: narrow ridges with hollows between them, not rolls laid side by side. `relief` raises and sinks the
 * surface of a mass along strokes drawn on it, each stroke with its own slope to either side:
 *   { draw, knots: [[a, b, left, right, height], ...], sharp, life, p }
 * `draw` is from drawFrom or drawRound (or null: the knots are then [x, y, z, left, right, height] on the surface), `left`
 * and `right` are the reach of the fold to each side as one looks along it from outside, `height` is negative for a valley.
 * `sharp` 0 gives a round crest, 1 a pinched one with hollow flanks. Ridges that run together merge instead of piling up, so
 * a bundle can be gathered to a point. The field is returned at `lip` of its slope to stay a safe distance.
 */
export function relief(field, strokes, { fade = 0.045, lip = 0.6 } = {}) {
  const S = [];
  for (const s of strokes.filter(Boolean)) {
    const own = !s.draw, base = s.draw || { field };
    const n = s.n || Math.max(8, (s.knots.length - 1) * 5), pts = [], seed = s.seed ?? (s.knots[0][0] * 37.7 + s.knots[0][1] * 91.3), life = s.life ?? 0.12;
    const k = s.knots, w = k[0].length;
    for (let i = 0; i <= n; i++) {
      const u = i / n * (k.length - 1), j = Math.min(k.length - 2, Math.floor(u)), t = u - j;
      const p0 = k[Math.max(0, j - 1)], p1 = k[j], p2 = k[j + 1], p3 = k[Math.min(k.length - 1, j + 2)], q = new Array(w);
      for (let c = 0; c < w; c++) {
        // positions along a smooth curve, widths and heights without overshoot
        q[c] = c < w - 3 ? 0.5 * (2 * p1[c] + (p2[c] - p0[c]) * t + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * t * t + (3 * p1[c] - p0[c] - 3 * p2[c] + p3[c]) * t * t * t)
          : p1[c] + (p2[c] - p1[c]) * t * t * (3 - 2 * t);
      }
      const c = own ? q.slice(0, 3) : base(q[0], q[1]);
      if (!c) continue;
      const f = base.field, e = 3e-3;
      const g = V.norm([f(c[0] + e, c[1], c[2]) - f(c[0] - e, c[1], c[2]), f(c[0], c[1] + e, c[2]) - f(c[0], c[1] - e, c[2]), f(c[0], c[1], c[2] + e) - f(c[0], c[1], c[2] - e)]);
      pts.push([...c, Math.max(1e-3, q[w - 3] * (1 + life * 0.5 * Math.sin(i * 0.71 + seed))), Math.max(1e-3, q[w - 2] * (1 + life * 0.5 * Math.sin(i * 0.57 + seed * 1.3 + 1))), q[w - 1] * (1 + life * Math.sin(i * 0.47 + seed * 1.7 + 2)), ...g]);
    }
    const m = pts.length;
    if (m < 2) continue;
    const { nearest, T } = sweepTable(pts), Q = new Float64Array(m * 9), bb = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    pts.forEach((p, i) => {
      const nn = p.slice(6, 9), r = V.norm(V.cross(T[i], nn)), e = Math.max(p[3], p[4]) + fade;
      for (let c = 0; c < 3; c++) { bb[c] = Math.min(bb[c], p[c] - e); bb[c + 3] = Math.max(bb[c + 3], p[c] + e); }
      Q.set([p[3], p[4], p[5], ...nn, ...r], i * 9);
    });
    S.push({ nearest, Q, bb, sharp: s.sharp ?? 0.25 });
  }
  const B = new Float64Array(S.length * 6);
  S.forEach((s, i) => B.set(s.bb, i * 6));
  const E = 0.13;
  const f = (x, y, z) => {
    const d = field(x, y, z), a = d < 0 ? -d : d;
    if (a > fade) return d * lip;
    let up = 0, down = 0;
    for (let i = 0; i < S.length; i++) {
      const o = i * 6;
      if (x < B[o] || y < B[o + 1] || z < B[o + 2] || x > B[o + 3] || y > B[o + 4] || z > B[o + 5]) continue;
      const s = S[i], q = s.nearest(x, y, z), Q = s.Q, k = q.i * 9, t = q.t, v = 1 - t;
      const vx = x - q.x, vy = y - q.y, vz = z - q.z;
      const nx = Q[k + 3] * v + Q[k + 12] * t, ny = Q[k + 4] * v + Q[k + 13] * t, nz = Q[k + 5] * v + Q[k + 14] * t;
      const side = vx * (Q[k + 6] * v + Q[k + 15] * t) + vy * (Q[k + 7] * v + Q[k + 16] * t) + vz * (Q[k + 8] * v + Q[k + 17] * t);
      const n1 = (vx * nx + vy * ny + vz * nz), n2 = n1 * n1 / (nx * nx + ny * ny + nz * nz + 1e-12), lat = Math.sqrt(q.d2 > n2 ? q.d2 - n2 : 0);
      // the reach of its own side; round the end of the stroke one passes smoothly into the other
      let e = 0.5 + 0.55 * side / (lat + 1e-9);
      e = e < 0 ? 0 : e > 1 ? 1 : e * e * (3 - 2 * e);
      const l = lat / ((Q[k] * v + Q[k + 9] * t) * (1 - e) + (Q[k + 1] * v + Q[k + 10] * t) * e);
      if (l >= 1) continue;
      const h = Q[k + 2] * v + Q[k + 11] * t, r = 1 - l, soft = r * r * (1 + 2 * l);
      let pin = 1 + E * 0.5 - Math.sqrt(l * l + E * E * 0.25);
      pin = pin > 0 ? pin : 0;
      const g = h * (soft * (1 - s.sharp) + pin * pin * r * s.sharp);
      if (g > 0) up += g * g * g; else down += g * g;
    }
    if (up === 0 && down === 0) return d * lip;
    let win = (fade - a) / (fade * 0.45);
    if (win > 1) win = 1;
    return (d - (Math.cbrt(up) - Math.sqrt(down)) * win) * lip;
  };
  let mx = 0;
  for (const s of S) for (let i = 2; i < s.Q.length; i += 9) mx = Math.max(mx, s.Q[i]);
  // the field runs low by `lip`: its box is wider by what a soft join of 2 cm would otherwise miss
  const m = mx + 0.02;
  f.b = field.b.map((v, i) => v + (i < 3 ? -m : m));
  f.slack = Math.max(field.slack || 0, mx);
  return f;
}

/**
 * Cloth of a true thickness: the solid is hollowed `th` behind its own surface wherever `where` is negative (usually the
 * strip above a hem), so a hem waves with the folds that run into it and throws a shadow under its edge.
 */
export function hollowed(field, th, where, k = 0.004) {
  const f = (x, y, z) => {
    const d = field(x, y, z), i = d + th, w = where(x, y, z);
    let h = i > w ? i : w;                                       // the hollow
    const q = k - Math.abs(i - w);
    if (q > 0) h += q * q / (4 * k);
    const c = -h, r = k - Math.abs(d - c);
    return (d > c ? d : c) + (r > 0 ? r * r / (4 * k) : 0);
  };
  f.b = field.b;
  f.slack = field.slack || 0;
  return f;
}

/** A region cut by any height function: negative below y = H(x, z) (above it with `above`). */
export function under(H, { above = false, steep = 1.5 } = {}) {
  const lip = 1 / Math.hypot(1, steep);
  const f = (x, y, z) => { const d = (y - H(x, z)) * lip; return above ? -d : d; };
  f.b = [-Infinity, -Infinity, -Infinity, Infinity, Infinity, Infinity];
  return f;
}


/* ------------------------------------------------------------------------------------- the hand of the carver */

/** Marble worked by hand: the surface is never quite even. */
export const handmade = (f, amp = 0.0008) => displace(f, (x, y, z) => amp * (noise3(x * 31, y * 24, z * 31) + 0.45 * noise3(x * 83 + 7, y * 70, z * 83)), amp * 1.45, 0.007);

/** A fold ready to be laid: the roll and the radius its width asks for. */
export const laid = (draw, knots, o) => { const f = roll(draw, knots, o); return f && [f, Math.max(...knots.map((q) => q[2]))]; };

/** Folds joined to a mass, each softly at its foot; `k` is the share of its width that the join takes. */
export const drape = (mass, folds, k = 0.45) => add(mass, folds.filter(Boolean).map(([f, r]) => [f, r * k]));

/** The horizontal offset of a point as seen from azimuth `yaw`: the u of `drawFrom`. */
export const seenFrom = (yaw) => { const a = yaw * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return (x, z) => x * c - z * s; };
