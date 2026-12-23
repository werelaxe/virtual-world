/**
 * The arms of the trophies, worked on the board (board.js): shields with their reliefs, helmets, cuirasses, quivers, swords,
 * axes, branches. Every piece is drawn round its own middle, upright, in metres; `B.place` puts it where it lies in the heap.
 */
import { box, inside, loop, hash, smoothstep } from './board.js';

const D = Math.PI / 180, T2 = Math.PI * 2;

/* ------------------------------------------------------------------------------------------ ornament */

/** A row of beads along a line `[x, y]`, `step` apart. */
export function beads(B, P, r = 0.008, step = 0.028, h = 0.7) {
  let left = 0;
  for (let i = 1; i < P.length; i++) {
    const [ax, ay] = P[i - 1], [bx, by] = P[i], l = Math.hypot(bx - ax, by - ay);
    for (let s = left; s < l; s += step) {
      const x = ax + ((bx - ax) * s) / l, y = ay + ((by - ay) * s) / l;
      B.lay([x - r, y - r, x + r, y + r], (u, v) => { const q = r * r - (u - x) ** 2 - (v - y) ** 2; return q > 0 ? Math.sqrt(q) * h : NaN; }, 'add');
    }
    left = (left - l) % step; if (left < 0) left += step;
  }
}
/** A rosette of `n` petals. */
export function rosette(B, x, y, r, n = 8, h = 0.25) {
  return B.place({ x, y }, () => B.lay([-r, -r, r, r], (u, v) => {
    const q = Math.hypot(u, v) / r, a = Math.atan2(u, v);
    if (q > 1) return NaN;
    const edge = 0.82 + 0.18 * Math.cos(a * n);
    if (q < 0.3) return r * h * (0.5 + Math.sqrt(1 - (q / 0.3) ** 2));
    return q < edge ? r * h * (0.35 + 0.65 * Math.abs(Math.cos((a * n) / 2)) * Math.sin(Math.PI * Math.min(1, (q - 0.3) / (edge - 0.3)))) : NaN;
  }, 'add'));
}
/** Rings round a middle: `[[radius, half width, height], ...]`. */
export function rings(B, x, y, list, ratio = 1) {
  const R = Math.max(...list.map((l) => l[0] + l[1])) * 1.01;
  return B.lay([x - R, y - R * ratio, x + R, y + R * ratio], (u, v) => {
    const q = Math.hypot(u - x, (v - y) / ratio);
    let h = 0;
    for (const [r, w, a] of list) { const t = (q - r) / w; if (t > -1 && t < 1) h += a * Math.sqrt(1 - t * t); }
    return h || NaN;
  }, 'add');
}
/** A tendril: a stem that curls in at its end, with leaves, from `(x, y)`; `turn` its direction in degrees, `hand` 1 or -1. */
export function tendril(B, x, y, r, turn = 0, hand = 1, w = 0.0085, a = 0.011, mask = null) {
  const P = [], c = Math.cos(turn * D), s = Math.sin(turn * D), put = (u, v) => [x + u * c - v * hand * s, y + u * s + v * hand * c];
  P.push([...put(-r * 1.25, -r * 0.5), w * 0.8, a * 0.8], [...put(-r * 0.6, -r * 0.8), w, a]);
  for (let i = 0; i <= 12; i++) { const t = i / 12, q = r * (1 - 0.74 * t), g = -1.35 + t * 1.12 * T2; P.push([...put(Math.cos(g) * q, Math.sin(g) * q), w * (1 - 0.35 * t), a]); }
  B.fold(P, { mask, ends: 0.05, crease: 0.15 });
  B.egg(...put(r * 0.05, -r * 0.05), w * 1.7, w * 1.7, a * 1.1, { op: 'add' });
  for (const i of [1, 3, 5, 7, 9]) { const p = P[i], n = P[i + 1], dx = n[0] - p[0], dy = n[1] - p[1], l = Math.hypot(dx, dy) || 1, e = r * 0.46, ox = (dy / l) * hand, oy = (-dx / l) * hand; B.fold([[p[0], p[1], w * 1.1, a], [p[0] + (ox * 0.75 + dx / l * 0.3) * e, p[1] + (oy * 0.75 + dy / l * 0.3) * e, w * 1.9, a * 0.95], [p[0] + (ox + dx / l * 0.9) * e, p[1] + (oy + dy / l * 0.9) * e, w * 0.7, a * 0.6]], { mask, ends: 0.2, crease: 0.1 }); }
}
/** Arabesques over a mask, inside the box `b`: tendrils on a jittered grid. */
export function arabesque(B, b, r, mask, seed = 1, a = 0.011) {
  let n = 0;
  for (let y = b[1] + r; y < b[3]; y += r * 1.95) for (let x = b[0] + r * (n % 2 ? 1.9 : 0.95); x < b[2]; x += r * 1.95, n++)
    tendril(B, x + (hash(seed, n, 1) - 0.5) * r * 0.4 + r * 0.7, y + (hash(seed, n, 2) - 0.5) * r * 0.4, r * (0.85 + 0.25 * hash(seed, n, 3)), hash(seed, n, 4) * 360, hash(seed, n, 5) < 0.5 ? 1 : -1, r * 0.11, a, mask);
}
/** Scales over a mask: rows of tongues. */
export function scales(B, b, w, mask, h = 0.012, ratio = 1.15) {
  const H = w * ratio;
  B.lay(b, (u, v, i) => {
    if (mask && !mask[i]) return NaN;
    let best = 0;
    const row = Math.floor((v - b[1]) / (H * 0.62));
    for (let r = row + 1; r >= row - 1; r--) {
      const cy = b[1] + (r + 1) * H * 0.62, x = (u - b[0]) / w + (r & 1) * 0.5, cx = (Math.floor(x) + 0.5 - (r & 1) * 0.5) * w + b[0], du = (u - cx) / (w * 0.5), dv = (cy - v) / H;
      if (dv < 0 || dv > 1) continue;
      if (Math.abs(du) < Math.sqrt(Math.max(0, 1 - (Math.max(0, dv - 0.45) / 0.55) ** 2))) { best = h * (0.25 + 0.75 * dv) * (1 - 0.25 * du * du); break; }
    }
    return best;
  }, 'add');
}
/** The rings of mail. */
export function mail(B, b, w, mask, h = 0.007) {
  B.lay(b, (u, v, i) => {
    if (mask && !mask[i]) return NaN;
    const r = Math.floor((v - b[1]) / (w * 0.8)), x = (u - b[0]) / w + (r & 1) * 0.5, du = (x - Math.floor(x) - 0.5) * 2, dv = ((v - b[1]) / (w * 0.8) - r - 0.5) * 2;
    return h * (1 - Math.min(1, du * du + dv * dv));
  }, 'add');
}

/* ------------------------------------------------------------------------------------------- shields */

/** Points moved towards their middle by `d` metres (a convex outline). */
export function inset(P, d) {
  const n = P.length, E = P.map((p, i) => { const q = P[(i + 1) % n], l = Math.hypot(q[0] - p[0], q[1] - p[1]), nx = -(q[1] - p[1]) / l, ny = (q[0] - p[0]) / l; return [nx, ny, nx * p[0] + ny * p[1]]; });
  const cx = P.reduce((s, p) => s + p[0], 0) / n, cy = P.reduce((s, p) => s + p[1], 0) / n;
  for (const e of E) if (e[0] * cx + e[1] * cy - e[2] < 0) { e[0] *= -1; e[1] *= -1; e[2] *= -1; }
  return P.map((_, i) => { const a = E[(i + n - 1) % n], b = E[i], det = a[0] * b[1] - a[1] * b[0], c = a[2] + d, e = b[2] + d; return [(c * b[1] - a[1] * e) / det, (a[0] * e - c * b[0]) / det]; });
}
/** The octagonal shield, long: corners `P` anticlockwise. `field`: 'rays' (slanting reeds), 'arms' (swords, shields), 'vine'. */
export function longShield(B, P, { h = 0.055, field = 'rays', seed = 1, boss = 0.1, at = null } = {}) {
  const c = at || [P.reduce((s, p) => s + p[0], 0) / P.length, P.reduce((s, p) => s + p[1], 0) / P.length], close = (Q) => [...Q, Q[0]];
  B.slab(P, { h, round: 0.012 });
  for (const [d, w, a] of [[0.012, 0.01, 0.012], [0.03, 0.006, -0.008], [0.105, 0.006, -0.01], [0.118, 0.008, 0.012]]) {
    const Q = close(inset(P, d));
    if (a > 0) for (let i = 0; i < Q.length - 1; i++) B.fold([[...Q[i], w, a], [...Q[i + 1], w, a]], { ends: 0.001, crease: 0 });
    else for (let i = 0; i < Q.length - 1; i++) B.groove([Q[i], Q[i + 1]], w, -a, { n: 1 });
  }
  beads(B, close(inset(P, 0.066)), 0.015, 0.05, 0.6);
  const In = inset(P, 0.135), M = B.mask(In), b = box(In);
  if (field === 'rays') for (let i = -14; i <= 14; i++) { const o = i * 0.034; B.fold([[c[0] - 0.4 + o, c[1] - 0.75, 0.011, 0.012], [c[0] + 0.4 + o, c[1] + 0.75, 0.011, 0.012]], { mask: M, ends: 0.001, crease: 0.35 }); }
  else if (field === 'arms') {
    B.place({ x: c[0], y: c[1] + (b[3] - c[1]) * 0.55 }, () => { rosette(B, 0, 0.05, 0.05, 6, 0.4); for (const s of [-1, 1]) B.fold([[0, 0.12, 0.012, 0.012], [0.07 * s, 0.02, 0.018, 0.014], [0.03 * s, -0.08, 0.012, 0.012]], {}); });
    B.place({ x: c[0], y: c[1] - (c[1] - b[1]) * 0.55 }, () => { for (const s of [-1, 1]) { B.fold([[-0.08 * s, 0.1, 0.012, 0.012], [0.08 * s, -0.1, 0.012, 0.012]], { ends: 0.05 }); } rosette(B, 0, 0, 0.045, 5, 0.4); beads(B, [[-0.1, -0.12], [0.1, -0.12]], 0.01, 0.03); });
    arabesque(B, b, 0.055, M, seed, 0.006);
  } else arabesque(B, b, 0.075, M, seed, 0.012);
  B.egg(c[0], c[1], boss * 1.02, boss * 1.02, 0.028, { z: h - 0.004, p: 4 });
  rings(B, c[0], c[1], [[boss * 0.95, 0.012, 0.012], [boss * 0.62, 0.014, 0.016], [boss * 0.3, 0.012, 0.012], [0, boss * 0.2, 0.024]]);
}
/** A round or oval shield, domed. `field`: 'vine', 'scales', 'plain'. */
export function roundShield(B, rx, ry, { h = 0.05, dome = 0.05, field = 'vine', seed = 1, rim = 0.05, boss = 0.09, spike = 0, r = 0.075, a = 0.011 } = {}) {
  const P = Array.from({ length: 40 }, (_, i) => [Math.cos((i / 40) * T2) * rx, Math.sin((i / 40) * T2) * ry]), ring = (d, n = 80) => Array.from({ length: n + 1 }, (_, i) => [Math.cos((i / n) * T2) * (rx - d), Math.sin((i / n) * T2) * (ry - d)]);
  B.lay([-rx, -ry, rx, ry], (u, v) => { const q = Math.hypot(u / rx, v / ry); return q < 1 ? h * Math.min(1, (1 - q) * rx * 40) ** 0.5 + dome * Math.sqrt(1 - q * q) : NaN; });
  const line = (d, w, amp) => (amp > 0 ? B.fold(ring(d).map((p) => [...p, w, amp]), { ends: 0.001, crease: 0 }) : B.groove(ring(d), w, -amp, { n: 1 }));
  line(0.01, 0.009, 0.012); line(rim, 0.007, 0.012); line(rim + 0.014, 0.006, -0.008);
  beads(B, ring(rim * 0.55), Math.min(0.012, rim * 0.2), Math.max(0.03, rim * 0.62));
  const In = ring(rim + 0.03).slice(0, -1), M = B.mask(In), b = box(In);
  if (field === 'vine') arabesque(B, b, r, M, seed, a);
  else if (field === 'scales') scales(B, b, 0.06, M, 0.014);
  if (boss) {
    B.egg(0, 0, boss, boss, boss * 0.42, { z: h + dome - 0.006 });
    rings(B, 0, 0, [[boss, 0.012, 0.012], [boss * 0.6, 0.008, 0.01]]);
    if (spike) B.lay([-spike, -spike, spike, spike], (u, v) => { const q = Math.hypot(u, v) / spike; return q < 1 ? h + dome + boss * 0.35 + spike * 1.5 * (1 - q) : NaN; });
  }
  void P;
}

/* ------------------------------------------------------------------------------------------- helmets */

/** A helmet seen from in front, `r` half its width: a pointed or round crown, a rolled brim, the empty opening, cheek pieces. */
export function helmFront(B, r = 0.2, { peak = 1.9, deep = 0.17, orn = 1, spike = false, visor = 0.34, mask = null } = {}) {
  // the crown is a tall bullet, the opening under the brim a narrow dark arch between two broad cheek pieces
  const all = loop([[-r * 0.98, -r * 0.1], [-r * 0.96, r * 0.6], [-r * 0.82, r * 1.25], [-r * 0.45, r * peak * 0.9], [0, r * peak], [r * 0.45, r * peak * 0.9], [r * 0.82, r * 1.25], [r * 0.96, r * 0.6], [r * 0.98, -r * 0.1], [r * 0.8, -r * 0.8], [r * 0.52, -r * 1.2], [-r * 0.52, -r * 1.2], [-r * 0.8, -r * 0.8]]), M = B.mask(all);
  const hole = loop([[-r * 0.46, r * 0.2], [-r * 0.24, r * 0.42], [0, r * 0.48], [r * 0.24, r * 0.42], [r * 0.46, r * 0.2], [r * 0.44, -r * 0.5], [r * 0.26, -r * 1.0], [-r * 0.26, -r * 1.0], [-r * 0.44, -r * 0.5]]);
  B.lay(box(all), (u, v) => { const d = inside(all, u, v); if (d < 0) return NaN; const q = Math.sqrt(Math.max(0, 1 - (u / (r * 1.04)) ** 2)), t = Math.min(1, Math.max(0, (r * peak - v) / (r * 1.2))); return deep * (0.25 + 0.75 * q) * (0.3 + 0.7 * Math.sqrt(1 - (1 - t) ** 2)); });
  if (orn) { for (const s of [-1, 1]) { tendril(B, s * r * 0.55, r * 1.3, r * 0.26, s > 0 ? 200 : -20, s, 0.009, 0.014, M); tendril(B, s * r * 0.5, r * 0.98, r * 0.2, s > 0 ? 120 : 60, -s, 0.008, 0.012, M); } B.fold([[0, r * 1.0, 0.014, 0.016], [0, r * peak * 0.97, 0.008, 0.012]], { ends: 0.1 }); rosette(B, 0, r * 1.25, r * 0.17, 6, 0.4); for (const y of [0.72, 0.8]) B.fold([[-r * 0.98, r * (y - 0.06), 0.01, 0.012], [0, r * (y + 0.06), 0.01, 0.012], [r * 0.98, r * (y - 0.06), 0.01, 0.012]], { ends: 0.02, mask: M }); beads(B, Array.from({ length: 11 }, (_, i) => { const x = i / 5 - 1; return [x * r * 0.95, r * (0.97 - 0.1 * x * x)]; }), 0.01, 0.03); }
  B.lay(box(hole), (u, v) => (inside(hole, u, v) > 0 ? 0.004 : NaN), 'over');
  if (mask) mask(B);
  for (const s of [-1, 1]) { rosette(B, s * r * 0.7, -r * 0.05, r * 0.15, 6, 0.35); B.rod([[s * r * 0.5, r * 0.16, 0.013, deep * 0.72], [s * r * 0.49, -r * 0.5, 0.013, deep * 0.72], [s * r * 0.28, -r * 1.06, 0.013, deep * 0.7]]); B.rod([[s * r * 0.94, r * 0.1, 0.012, deep * 0.4], [s * r * 0.82, -r * 0.72, 0.012, deep * 0.45], [s * r * 0.54, -r * 1.16, 0.012, deep * 0.5]]); B.fold([[s * r * 0.7, -r * 0.24, 0.012, 0.012], [s * r * 0.62, -r * 0.6, 0.016, 0.014], [s * r * 0.44, -r * 0.98, 0.01, 0.01]], {}); }
  // the brim stands out over the opening
  const L = Array.from({ length: 15 }, (_, i) => { const x = i / 7 - 1; return [x * r * 1.08, r * (visor + 0.24 * (1 - x * x)), 0.024, deep * (1.02 - 0.52 * x * x)]; });
  B.rod(L, { n: 1 }); B.rod(L.map((p) => [p[0], p[1] - 0.026, 0.012, p[3] + 0.012]), { n: 1 });
  if (spike) B.rod([[0, r * peak * 0.97, 0.022, deep * 0.5], [0, r * peak * 1.06, 0.03, deep * 0.5], [0, r * peak * 1.4, 0.008, deep * 0.4]]);
}
/**
 * A helmet from the side, looking to +x, `r` the half width of its crown: a visor, a neck guard, a cheek piece; `crest`: 'fan' (a
 * brush over the crown), 'plume' (hair falling behind), 'point' (the pointed Russian helmet with its mail), null.
 */
export function helmSide(B, r = 0.2, { crest = null, deep = 0.17, visor = true, neck = true, seed = 1, orn = 'vine', peak = 1 } = {}) {
  if (crest === 'fan') {
    const P = loop([[-r * 1.15, -r * 0.2, 0], [-r * 1.45, r * 0.55], [-r * 0.9, r * 1.45], [0, r * 1.75], [r * 0.85, r * 1.45], [r * 1.25, r * 0.7, 0], [r * 0.7, r * 0.75], [0, r * 1.0], [-r * 0.75, r * 0.65]]), M = B.mask(P);
    B.slab(P, { h: deep * 0.55, round: 0.015 });
    for (let i = 0; i <= 34; i++) { const a = (200 - i * 5.6) * D; B.fold([[Math.cos(a) * r * 0.9, Math.sin(a) * r * 0.92, 0.012, 0.012], [Math.cos(a) * r * 1.8, Math.sin(a) * r * 1.85, 0.018, 0.016]], { mask: M, ends: 0.02, crease: 0.4 }); }
  } else if (crest === 'plume') {
    for (let i = 0; i < 7; i++) { const o = (i - 3) / 3, q = hash(seed, i, 2); B.rod([[r * 0.1, r * (1.15 - 0.03 * i), 0.03, deep * 0.6], [-r * (0.7 + 0.12 * o), r * (1.3 + 0.12 * o), 0.045, deep * 0.62], [-r * (1.35 + 0.2 * o), r * (0.7 + 0.1 * q), 0.05, deep * 0.55], [-r * (1.45 + 0.25 * o), -r * (0.3 + 0.2 * q), 0.045, deep * 0.45], [-r * (1.2 + 0.3 * o), -r * (1.2 + 0.4 * q), 0.03, deep * 0.35], [-r * (1.45 + 0.3 * o), -r * (1.7 + 0.5 * q), 0.012, deep * 0.3]]); }
    for (let i = 0; i < 9; i++) { const o = i / 8; B.groove([[-r * 0.1, r * (1.15 + 0.2 * o)], [-r * (0.9 + 0.35 * o), r * (0.95 + 0.4 * o)], [-r * (1.2 + 0.5 * o), 0], [-r * (0.95 + 0.55 * o), -r * 1.2]], 0.008, 0.02); }
  }
  const crown = loop(crest === 'point' ? [[-r, -r * 0.35, 0], [-r * 1.0, r * 0.35], [-r * 0.62, r * 1.05], [-r * 0.12, r * 1.75 * peak], [0, r * 2.1 * peak, 0], [r * 0.12, r * 1.75 * peak], [r * 0.62, r * 1.05], [r * 1.0, r * 0.35], [r, -r * 0.35, 0]] : [[-r * 1.02, -r * 0.3, 0], [-r * 1.03, r * 0.35], [-r * 0.6, r * 0.93], [0, r * 1.07 * peak], [r * 0.62, r * 0.9], [r * 1.0, r * 0.3], [r * 0.98, -r * 0.18, 0]]);
  const R = B.mask(crown);
  B.lay(box(crown), (u, v) => { const d = inside(crown, u, v); if (d < 0) return NaN; const t = Math.min(1, d / (r * 0.95)); return deep * Math.sqrt(1 - (1 - t) ** 2) * 0.96 + 0.02; });
  if (orn === 'vine') { tendril(B, r * 0.35, r * 0.35, r * 0.42, 20, 1, 0.012, 0.014, R); tendril(B, -r * 0.55, r * 0.3, r * 0.36, 160, -1, 0.012, 0.014, R); }
  else if (orn === 'scales') scales(B, box(crown), r * 0.3, R, 0.014);
  else if (orn === 'ribs') for (let i = -4; i <= 4; i++) B.fold([[(i / 4) * r * 0.98, -r * 0.2, 0.02, 0.016], [(i / 4) * r * 0.55, r * 0.9, 0.014, 0.014], [0, r * 1.7, 0.006, 0.01]], { mask: R, ends: 0.03 });
  // the band over the brow and, before it, the visor
  B.rod([[-r * 1.03, -r * 0.24, 0.018, deep * 0.35], [-r * 0.5, -r * 0.3, 0.022, deep * 0.78], [r * 0.2, -r * 0.27, 0.022, deep * 0.92], [r * 0.8, -r * 0.18, 0.02, deep * 0.6], [r * 1.02, -r * 0.1, 0.016, deep * 0.3]]);
  if (crest === 'point') {
    const P = loop([[-r * 0.95, -r * 0.3, 0], [r * 0.75, -r * 0.3, 0], [r * 0.55, -r * 1.1], [r * 0.1, -r * 1.5], [-r * 0.8, -r * 1.45], [-r * 1.25, -r * 1.0]]), M = B.mask(P);
    B.slab(P, { h: deep * 0.6, round: 0.02, swell: deep * 0.2 }); mail(B, box(P), 0.026, M);
    B.rod([[0, r * 2.05 * peak, 0.02, deep * 0.3], [0, r * 2.25 * peak, 0.03, deep * 0.3], [0, r * 2.6 * peak, 0.006, deep * 0.25]]);
  } else {
    if (neck) B.slab(loop([[-r * 1.02, -r * 0.28, 0], [-r * 0.35, -r * 0.32, 0], [-r * 0.5, -r * 0.75], [-r * 0.95, -r * 1.08], [-r * 1.45, -r * 1.12, 0], [-r * 1.3, -r * 0.75]]), { h: deep * 0.5, round: 0.02, swell: deep * 0.16 });
    B.slab(loop([[-r * 0.3, -r * 0.25, 0], [r * 0.42, -r * 0.25, 0], [r * 0.5, -r * 0.75], [r * 0.32, -r * 1.25], [-r * 0.02, -r * 1.2], [-r * 0.12, -r * 0.7]]), { h: deep * 0.82, round: 0.02, swell: 0.02 });
    rosette(B, r * 0.05, -r * 0.42, r * 0.16, 7, 0.35);
  }
  if (visor) { const P = loop([[r * 0.3, r * 0.02, 0], [r * 0.95, r * 0.1], [r * 1.42, -r * 0.3, 0], [r * 1.0, -r * 0.2], [r * 0.3, -r * 0.2, 0]]); B.slab(P, { h: deep * 0.62, round: 0.018, swell: 0.02 }); B.rod([[r * 0.25, r * 0.03, 0.012, deep * 0.9], [r * 0.9, r * 0.11, 0.013, deep * 0.62], [r * 1.42, -r * 0.29, 0.008, deep * 0.45]]); }
}

/* ------------------------------------------------------------------------------------------ cuirasses */

/** A row of leather straps hanging from a line, `[x, y]` ends top and `len`; `n` of them, rounded below. */
export function straps(B, a, b, len, n, { h = 0.05, spread = 0.15, tip = true, curve = 0, wide = 1 } = {}) {
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n, x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t - curve * 4 * t * (1 - t), w = (Math.hypot(b[0] - a[0], b[1] - a[1]) / n) * 0.47 * wide, o = (t - 0.5) * spread, z = h * (0.8 + 0.4 * Math.sin(Math.PI * t));
    const P = [[x - w, y, 0], [x + w, y, 0], [x + w * 1.1 + o, y - len * 0.86, 0], [x + o, y - len], [x - w * 1.1 + o, y - len * 0.86, 0]];
    B.slab(tip ? loop(P, 4) : [P[0], P[1], [x + w * 1.05 + o, y - len], [x - w * 1.05 + o, y - len]].map((p) => p.slice(0, 2)), { h: z, round: 0.01 });
    B.groove([[x, y - 0.01], [x + o, y - len * 0.8]], 0.006, 0.008, { n: 2 });
    if (tip) rosette(B, x + o * 0.86, y - len * 0.84, w * 0.62, 5, 0.4);
  }
}
/**
 * A cuirass from in front: `w` half the breadth of the shoulders, `h` from the collar to the belt; muscles, `kind` 'muscle',
 * 'scales' or 'mail'; sleeves of straps, two rows of them below the belt.
 */
export function cuirass(B, w = 0.36, h = 0.72, { kind = 'muscle', deep = 0.2, sleeves = 1, skirt = 0.42, belt = true, seed = 1, open = true } = {}) {
  const P = loop([[-w * 0.42, 0.02, 0], [-w * 0.92, -h * 0.06], [-w * 1.0, -h * 0.24], [-w * 0.8, -h * 0.48], [-w * 0.72, -h * 0.8], [-w * 0.82, -h, 0], [w * 0.82, -h, 0], [w * 0.72, -h * 0.8], [w * 0.8, -h * 0.48], [w * 1.0, -h * 0.24], [w * 0.92, -h * 0.06], [w * 0.42, 0.02, 0]]), M = B.mask(P);
  if (skirt) { straps(B, [-w * 0.92, -h * 0.98], [w * 0.92, -h * 0.98], skirt * 1.32, 11, { h: deep * 0.4, spread: 0.13, tip: false }); straps(B, [-w * 0.92, -h * 0.98], [w * 0.92, -h * 0.98], skirt * 0.84, 9, { h: deep * 0.62, spread: 0.12 }); straps(B, [-w * 0.86, -h * 0.98], [w * 0.86, -h * 0.98], skirt * 0.46, 8, { h: deep * 0.84, spread: 0.1 }); }
  if (sleeves) for (const s of [-1, 1]) {
    B.place({ x: s * w * 1.02, y: -h * 0.1, rot: s * 14 }, () => { straps(B, [-w * 0.24, -0.1], [w * 0.24, -0.1], h * 0.3, 4, { h: deep * 0.55, spread: 0.05 }); B.egg(0, -0.06, w * 0.32, h * 0.15, deep * 0.72); B.rod([[-w * 0.27, -0.12, 0.016, deep * 0.42], [0, -0.15, 0.018, deep * 0.6], [w * 0.27, -0.12, 0.016, deep * 0.42]]); });
  }
  B.lay(box(P), (u, v) => { const d = inside(P, u, v); if (d < 0) return NaN; const t = Math.min(1, d / (w * 0.72)); return deep * (0.18 + 0.82 * Math.sqrt(1 - (1 - t) ** 2)); });
  const E = (x, y, rx, ry, a, rot = 0) => B.place({ x, y, rot }, () => B.lay([-rx, -ry, rx, ry], (u, v, i) => { const q = 1 - (u / rx) ** 2 - (v / ry) ** 2; return q > 0 && M[i] ? a * q * q : NaN; }, 'add'));
  if (kind === 'muscle') {
    for (const s of [-1, 1]) { E(s * w * 0.42, -h * 0.26, w * 0.5, h * 0.2, 0.028, s * 8); E(s * w * 0.4, -h * 0.29, 0.016, 0.016, 0.012); for (let i = 0; i < 3; i++) E(s * w * 0.2, -h * (0.5 + 0.13 * i), w * 0.19, h * 0.08, 0.022); for (let i = 0; i < 3; i++) E(s * w * (0.6 - 0.02 * i), -h * (0.5 + 0.1 * i), w * 0.17, h * 0.05, 0.014, s * 24); }
    B.groove([[0, -h * 0.14], [0, -h * 0.86]], 0.014, 0.018, { mask: M, n: 4 });
    B.groove([[-w * 0.85, -h * 0.34], [-w * 0.42, -h * 0.45], [0, -h * 0.38], [w * 0.42, -h * 0.45], [w * 0.85, -h * 0.34]], 0.014, 0.018, { mask: M });
    for (const s of [-1, 1]) { tendril(B, s * w * 0.5, -h * 0.2, w * 0.18, s > 0 ? 170 : 10, s, 0.009, 0.012, M); tendril(B, s * w * 0.42, -h * 0.56, w * 0.17, s > 0 ? 60 : 120, s, 0.009, 0.012, M); }
    beads(B, Array.from({ length: 9 }, (_, i) => { const x = i / 4 - 1; return [x * w * 0.8, -h * (0.4 - 0.05 * Math.cos(x * 6))]; }), 0.009, 0.026);
  } else if (kind === 'scales') { scales(B, box(P), 0.062, M, 0.016); } else mail(B, box(P), 0.028, M, 0.009);
  if (belt) {
    const L = (y, dip) => Array.from({ length: 13 }, (_, i) => { const t = i / 6 - 1; return [t * w * 0.8, y - dip * (1 - t * t), 0.017, deep * (0.86 - 0.5 * t * t)]; });
    B.rod(L(-h * 0.94, h * 0.05), { n: 1 }); B.rod(L(-h * 0.8, h * 0.05), { n: 1 });
    B.place({ x: 0, y: -h * 0.92, z: deep * 0.82 }, () => { rosette(B, 0, 0, 0.055, 8, 0.45); }); for (const s of [-1, 1]) for (let i = 1; i < 4; i++) rosette(B, s * w * 0.21 * i, -h * (0.905 - 0.012 * i), 0.026, 5, 0.5);
  }
  if (open) { B.rod([[-w * 0.4, 0.0, 0.02, deep * 0.5], [-w * 0.2, -h * 0.07, 0.022, deep * 0.66], [w * 0.2, -h * 0.07, 0.022, deep * 0.66], [w * 0.4, 0.0, 0.02, deep * 0.5]]); }
  void seed;
}

/* ----------------------------------------------------------------------------------- weapons and gear */

/** A shaft from a to b, with a head: 'leaf', 'axe', 'ball', 'halberd', null. */
export function shaft(B, a, b, r = 0.018, { z = 0.03, head = 'leaf', len = 0.24, w = 0.05 } = {}) {
  B.rod([[...a, r, z], [...b, r, z]], { n: 1 });
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]), rot = Math.atan2(-(b[0] - a[0]), b[1] - a[1]) / D;
  if (!head) return;
  B.place({ x: b[0], y: b[1], rot }, () => {
    if (head === 'leaf') { const P = loop([[0, -0.02, 0], [w, len * 0.3], [w * 0.5, len * 0.7], [0, len, 0], [-w * 0.5, len * 0.7], [-w, len * 0.3]], 5); B.lay(box(P), (u, v) => { const d = inside(P, u, v); return d < 0 ? NaN : z + r * 0.4 + Math.min(d, w) * 0.55; }); B.rod([[0, -0.05, r * 1.5, z], [0, 0.01, r * 1.2, z]], { n: 1 }); }
    else if (head === 'ball') { B.egg(0, 0.03, 0.06, 0.06, 0.055, { z }); rosette(B, 0, 0.03, 0.05, 6, 0.3); }
    else { for (const s of head === 'halberd' ? [1] : [-1, 1]) { const P = loop([[s * r * 0.5, 0.06, 0], [s * 0.1, 0.05], [s * 0.2, 0.16, 0], [s * 0.235, 0], [s * 0.2, -0.16, 0], [s * 0.1, -0.06], [s * r * 0.5, -0.06, 0]], 5); B.lay(box(P), (u, v) => { const d = inside(P, u, v); return d < 0 ? NaN : z + 0.016 + Math.min(d, 0.05) * 0.4; }); B.groove([[s * 0.165, 0.12], [s * 0.19, 0], [s * 0.165, -0.12]], 0.007, 0.01); } B.rod([[0, 0.05, r * 1.4, z], [0, 0.18, 0.006, z]], { n: 1 }); }
  });
  void l;
}
/** A sword in its sheath, the hilt at `a`, the tip at `b`. */
export function sword(B, a, b, w = 0.05, { z = 0.05, hilt = 0.17, bare = false, guard = 1.9 } = {}) {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]), rot = Math.atan2(-(b[0] - a[0]), b[1] - a[1]) / D;
  B.place({ x: a[0], y: a[1], rot }, () => {
    const P = [[-w, hilt], [w, hilt], [w * 0.86, l - w * 1.6], [0, l], [-w * 0.86, l - w * 1.6]];
    B.lay(box(P), (u, v) => { const d = inside(P, u, v); return d < 0 ? NaN : z + (bare ? Math.min(d, w) * 0.6 : 0.03 * Math.sqrt(1 - (1 - Math.min(1, d / w)) ** 2) + 0.012); });
    if (!bare) { const M = B.mask(P); for (let y = hilt + 0.05; y < l - w * 2; y += w * 1.9) { B.groove([[-w, y], [w, y]], 0.006, 0.01, { n: 1, mask: M }); rosette(B, 0, y + w * 0.95, w * 0.62, 4, 0.22); } for (const s of [-1, 1]) B.groove([[s * w * 0.78, hilt], [s * w * 0.68, l - w * 1.6]], 0.006, 0.01, { n: 1, mask: M }); }
    B.rod([[0, 0, w * 0.42, z + 0.01], [0, hilt, w * 0.36, z + 0.01]], { n: 1 }); for (let y = 0.025; y < hilt - 0.03; y += 0.022) B.groove([[-w * 0.5, y], [w * 0.5, y + 0.012]], 0.007, 0.012, { n: 1 });
    B.egg(0, -w * 0.3, w * 0.75, w * 0.7, w * 0.6, { z: z + 0.012 });
    B.rod([[-w * guard, hilt - 0.012, w * 0.34, z], [0, hilt, w * 0.42, z + 0.012], [w * guard, hilt - 0.012, w * 0.34, z]]);
  });
}
/** A quiver from its foot at `a` to its mouth at `b`, `r` half its width, with the feathers of its arrows. */
export function quiver(B, a, b, r = 0.085, { z = 0.02, k = 0.8, arrows = 7, bands = 3, seed = 1 } = {}) {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]), rot = Math.atan2(-(b[0] - a[0]), b[1] - a[1]) / D;
  B.place({ x: a[0], y: a[1], rot }, () => {
    for (let i = 0; i < arrows; i++) { const t = arrows > 1 ? (i / (arrows - 1)) * 2 - 1 : 0, x = t * r * 0.75, e = 0.13 + 0.05 * hash(seed, i, 1); B.rod([[x, l - 0.03, 0.01, z + r * 0.4], [x * 1.25, l + e, 0.01, z + r * 0.4]], { n: 1 }); B.slab([[x * 1.1 - 0.022, l + e * 0.35], [x * 1.1 + 0.022, l + e * 0.35], [x * 1.3 + 0.022, l + e], [x * 1.3 - 0.022, l + e]], { h: z + r * 0.45, round: 0.008 }); B.groove([[x * 1.1, l + e * 0.35], [x * 1.3, l + e]], 0.005, 0.01, { n: 1 }); }
    B.lay([-r, 0, r, l], (u, v) => { const w = r * (0.82 + 0.18 * (v / l)), q = 1 - (u / w) ** 2; return q > 0 ? z + r * k * Math.sqrt(q) : NaN; });
    for (let i = 0; i <= bands; i++) { const y = Math.min(l - 0.015, 0.02 + (i / bands) * (l - 0.035)), w = r * (0.86 + 0.18 * (y / l)); B.rod(Array.from({ length: 9 }, (_, j) => { const t = j / 4 - 1; return [t * w, y, 0.016, z + r * k * Math.sqrt(Math.max(0, 1 - t * t * 0.97))]; }), { n: 1 }); }
    for (let i = 0; i < bands; i++) { const y = ((i + 0.5) / bands) * l; if (i % 2) { for (let q = -1; q <= 1; q++) rosette(B, q * r * 0.55, y, r * 0.22, 5, 0.3); } else for (let q = -4; q <= 4; q++) B.fold([[q * r * 0.24, y - l * 0.35 / bands, 0.007, 0.007], [q * r * 0.24, y + l * 0.35 / bands, 0.007, 0.007]], { ends: 0.05 }); }
  });
}
/** A bundle of rods bound with straps (fasces), from a to b. */
export function bundle(B, a, b, r = 0.08, { z = 0.02, n = 5, bands = 3 } = {}) {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]), rot = Math.atan2(-(b[0] - a[0]), b[1] - a[1]) / D;
  B.place({ x: a[0], y: a[1], rot }, () => {
    for (let i = 0; i < n; i++) { const t = ((i + 0.5) / n) * 2 - 1; B.rod([[t * r, 0, (r / n) * 1.02, z + r * 0.5 * Math.sqrt(1 - t * t)], [t * r, l, (r / n) * 1.02, z + r * 0.5 * Math.sqrt(1 - t * t)]], { n: 1 }); }
    for (let i = 0; i < bands; i++) { const y = ((i + 0.5) / bands) * l; B.rod(Array.from({ length: 9 }, (_, j) => { const t = j / 4 - 1; return [t * r * 1.03, y + t * 0.03, 0.018, z + r * 0.62 * Math.sqrt(Math.max(0, 1 - t * t * 0.95))]; }), { n: 1 }); }
  });
}
/** A horn or trumpet along `P` `[x, y, r]`, its bell open at the end. */
export function horn(B, P, { z = 0.03, rings: m = 4 } = {}) {
  B.rod(P.map((p) => [p[0], p[1], p[2], z]));
  const e = P[P.length - 1], q = P[P.length - 2], rot = Math.atan2(-(e[0] - q[0]), e[1] - q[1]) / D;
  B.place({ x: e[0], y: e[1], rot }, () => { B.egg(0, 0, e[2] * 1.25, e[2] * 0.55, e[2] * 0.7, { z }); B.lay([-e[2], -e[2] * 0.4, e[2], e[2] * 0.4], (u, v) => ((u / e[2]) ** 2 + (v / (e[2] * 0.38)) ** 2 < 1 ? 0.01 : NaN), 'over'); });
  for (let i = 1; i <= m; i++) { const t = (i / (m + 1)) * (P.length - 1), k = Math.min(P.length - 2, Math.floor(t)), f = t - k, a = P[k], b = P[k + 1], c = [0, 1, 2].map((j) => a[j] + (b[j] - a[j]) * f), l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l; B.rod(Array.from({ length: 7 }, (_, j) => { const s = j / 3 - 1; return [c[0] + nx * c[2] * s, c[1] + ny * c[2] * s, 0.012, z + c[2] * Math.sqrt(Math.max(0, 1 - s * s * 0.95))]; }), { n: 1 }); }
}

/* --------------------------------------------------------------------------------- leaves and feathers */

/** One leaf from `(x, y)`, `dir` degrees, `len` x `w` (half), with its rib; `lobes` > 0 makes it an oak leaf. */
export function leaf(B, x, y, dir, len, w, h = 0.02, { lobes = 0, z = null, tip = 0.7 } = {}) {
  B.place({ x, y, rot: dir - 90 }, () => {
    const z0 = z ?? Math.max(0, B.at(0, len * 0.4) * 0.92);
    B.lay([-w * 1.05, 0, w * 1.05, len], (u, v) => {
      const t = v / len, e = w * Math.sin(Math.PI * t ** tip) ** 0.8 * (lobes ? 0.72 + 0.28 * Math.cos(t * lobes * T2) : 1), q = Math.abs(u) / (e || 1e-9);
      return q < 1 ? z0 + h * (0.45 + 0.55 * (1 - q * q) * (0.6 + 0.4 * t)) + (Math.abs(u) < w * 0.1 ? h * 0.2 : 0) : NaN;
    });
  });
}
/** A branch along `P` `[x, y]` with pairs of leaves; `berry` puts fruit between them. */
export function branch(B, P, { n = 9, len = 0.13, w = 0.022, spread = 38, h = 0.022, z = 0.02, berry = 0, taper = 0.5, seed = 1, lobes = 0, single = false } = {}) {
  const L = P.length > 2 ? P : [P[0], [(P[0][0] + P[1][0]) / 2, (P[0][1] + P[1][1]) / 2], P[1]], m = L.length - 1, at = (t) => { const k = Math.min(m - 1, Math.floor(t * m)), f = t * m - k, a = L[k], b = L[k + 1]; return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, Math.atan2(b[1] - a[1], b[0] - a[0]) / D]; };
  B.rod(L.map((p) => [p[0], p[1], 0.009, z]));
  for (let i = 0; i <= n; i++) for (const s of i === n ? [0] : single ? [i % 2 ? 1 : -1] : [1, -1]) {
    const t = i / n, [x, y, a] = at(Math.min(0.999, t)), q = len * (1 - taper * t) * (0.85 + 0.3 * hash(seed, i, s + 2));
    leaf(B, x, y, a + s * spread * (1 + 0.25 * (hash(seed, i, s + 5) - 0.5)), q, w * (q / len), h, { z: z + 0.004 + 0.006 * hash(seed, i, s + 9), lobes });
    if (berry && s && hash(seed, i, s + 12) < berry) { const g = (a + s * 70) * D; B.egg(x + Math.cos(g) * 0.03, y + Math.sin(g) * 0.03, 0.012, 0.012, 0.02, { z: z + 0.01 }); }
  }
}
/** A palm branch: a bent rib, long narrow leaflets set close. */
export function palm(B, P, { n = 26, len = 0.2, spread = 34, z = 0.03, w = 0.013 } = {}) { branch(B, P, { n, len, w, spread, h: 0.022, z, taper: 0.45, seed: 3 }); B.rod(P.map((p) => [p[0], p[1], 0.014, z + 0.018])); }

/** A ring of leaves laid like scales: a wreath in the plane of the panel. */
export function wreath(B, R, r = 0.05, { n = 26, z = 0.04, seed = 1, ratio = 1, lobes = 0 } = {}) {
  B.rod(Array.from({ length: 41 }, (_, i) => [Math.cos((i / 40) * T2) * R, Math.sin((i / 40) * T2) * R * ratio, r * 0.62, z]), { n: 1 });
  for (let i = 0; i < n; i++) for (const q of [0, 1, -1]) { const a = ((i + (q ? 0.5 : 0)) / n) * T2, k = R + q * r * 0.42; leaf(B, Math.cos(a) * k, Math.sin(a) * k * ratio, a / D + 90 - q * 26, r * 1.75, r * 0.4, r * 0.4, { z: z + r * (q ? 0.28 : 0.5) + 0.004 * hash(seed, i, q + 2), lobes }); }
}

/**
 * A wing: `line` `[x, y]` = its bone from the shoulder to the tip, rows of feathers `{ n, from, to (0..1 along the bone), dir: [first,
 * last] degrees, len: [first, last], w, h }` laid from the long ones up to the coverts.
 */
export function wing(B, line, rows, { r = 0.05, z = 0.04 } = {}) {
  const m = line.length - 1, at = (t) => { const k = Math.min(m - 1, Math.floor(t * m)), f = t * m - k; return [0, 1].map((q) => line[k][q] + (line[k + 1][q] - line[k][q]) * f); };
  rows.forEach((o, j) => {
    for (let i = 0; i < o.n; i++) {
      const t = o.n > 1 ? i / (o.n - 1) : 0, [x, y] = at(Math.min(0.9999, o.from + (o.to - o.from) * t)), dir = o.dir[0] + (o.dir[1] - o.dir[0]) * t, len = (o.len[0] + (o.len[1] - o.len[0]) * t) * (0.97 + 0.06 * hash(i, j, 4)), w = o.w, zz = z * (0.35 + 0.3 * j) + 0.0035 * (i % 2);
      B.place({ x, y, rot: dir - 90 }, () => {
        B.lay([-w, 0, w, len], (u, v) => {
          const s = v / len, e = w * (s < 0.12 ? 0.6 + 3.3 * s : 1) * Math.sqrt(Math.max(0, 1 - Math.max(0, (s - 0.86) / 0.14) ** 2)), q = u / (e || 1e-9);
          // one edge of a feather lies over its neighbour, the quill stands up along the middle, barbs run out from it
          return Math.abs(q) < 1 ? zz + 0.012 + 0.009 * q + 0.007 * s + (Math.abs(u) < 0.006 ? 0.007 : 0) - 0.0025 * Math.max(0, Math.cos((v + Math.abs(u) * 1.1) * 330)) : NaN;
        });
      });
    }
  });
  B.rod(line.map((p, i) => [...p, r * (1 - 0.4 * (i / m)), z * 0.55]));
}
export { D };
