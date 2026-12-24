/**
 * The chisel: strokes laid on the skin after the bend. A stroke is drawn in the pixels of a photograph (it falls on the skin through the camera) or in
 * millimetres of the head, and moves the skin in or out along its normal. Nothing is read out of a picture: every stroke is drawn by hand.
 */
import { normals } from './net.js';
import { spline } from '../../../horse-tamers/lib/sdf.js';

/** Which triangle shows at every pixel of a photograph. */
export function shown(mesh, cam, W = 1500, H = 1800) {
  const { pos, idx } = mesh, n = pos.length / 3, P = new Float32Array(n * 3), q = [0, 0, 0], zb = new Float32Array(W * H).fill(1e9), hit = new Int32Array(W * H).fill(-1);
  for (let i = 0; i < n; i++) { cam.project(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2], q); P[i * 3] = q[0]; P[i * 3 + 1] = q[1]; P[i * 3 + 2] = q[2]; }
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3, ax = P[a], ay = P[a + 1], bx = P[b], by = P[b + 1], cx = P[c], cy = P[c + 1], A = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax); if (!(A < 0)) continue;
    const x0 = Math.max(0, Math.ceil(Math.min(ax, bx, cx))), x1 = Math.min(W - 1, Math.floor(Math.max(ax, bx, cx))), y0 = Math.max(0, Math.ceil(Math.min(ay, by, cy))), y1 = Math.min(H - 1, Math.floor(Math.max(ay, by, cy)));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const u = ((x - ax) * (cy - ay) - (y - ay) * (cx - ax)) / A, v = ((bx - ax) * (y - ay) - (by - ay) * (x - ax)) / A; if (u < 0 || v < 0 || u + v > 1) continue; const z = P[a + 2] + u * (P[b + 2] - P[a + 2]) + v * (P[c + 2] - P[a + 2]), k = y * W + x; if (z < zb[k]) { zb[k] = z; hit[k] = t; } }
  }
  return (x, y) => {
    let best = null; for (let r = 0; r < 12 && !best; r++) for (let j = -r; j <= r && !best; j++) for (let i = -r; i <= r; i++) { if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue; const X = Math.round(x) + i, Y = Math.round(y) + j; if (X < 0 || Y < 0 || X >= W || Y >= H) continue; const t = hit[Y * W + X]; if (t >= 0) { best = [t, X, Y]; break; } }
    if (!best) return null;
    const [t] = best, a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3; return [0, 1, 2].map((k) => (pos[a + k] + pos[b + k] + pos[c + k]) / 3);
  };
}

const bell = (x) => (x > 2.6 || x < -2.6 ? 0 : Math.exp(-x * x)), ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/**
 * @param {object} skin `{ pos, idx, nrm }`, changed in place
 * @param {object[]} strokes in order; each `{ on: [[x, y, k?], ...] }` pixels of `photo` (0), or `{ head: [[x, y, z, k?], ...] }` millimetres (laid on the nearest skin); `k` strength along the line, and
 *   - `h` mm out (+) or in (-) with a bell of half width `w` mm (also `[w0, w1]`: right hand side of the line, left hand side)
 *   - `lip` mm that the skin on one side swells over the line (`over`: +1 the left hand side of the line as drawn on the picture, -1 the right, 0 both), `lipw` how far from the line and how wide
 *   - `ends` [share of the length over which it grows, dies], `both` mirror it, `fold` groups: strokes with one name are measured on the same skin
 * @param {object[]} cams the cameras of the photographs, `size` [w, h] their pixels
 */
export function chisel(skin, strokes, cams, { size = [1500, 1800] } = {}) {
  const { pos, idx } = skin, n = pos.length / 3, CELL = 6, key = (x, y, z) => (Math.floor(x / CELL) + 64) * 65536 + (Math.floor(y / CELL) + 128) * 256 + Math.floor(z / CELL) + 64; let grid = null, eyes = {};
  const fresh = () => { skin.nrm = normals(pos, idx); grid = new Map(); for (let i = 0; i < n; i++) { const k = key(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(i); } eyes = {}; };
  const near = (p, r, fn) => { const a = p.slice(0, 3).map((v) => Math.floor((v - r) / CELL)), b = p.slice(0, 3).map((v) => Math.floor((v + r) / CELL)); for (let x = a[0]; x <= b[0]; x++) for (let y = a[1]; y <= b[1]; y++) for (let z = a[2]; z <= b[2]; z++) { const l = grid.get((x + 64) * 65536 + (y + 128) * 256 + z + 64); if (l) for (const i of l) fn(i); } };
  const snap = (p) => { for (const r of [6, 14, 30]) { let best = 1e9, w = -1; near(p, r, (i) => { const d = Math.hypot(pos[i * 3] - p[0], pos[i * 3 + 1] - p[1], pos[i * 3 + 2] - p[2]); if (d < best) { best = d; w = i; } }); if (w >= 0) return w; } return -1; };
  fresh();
  let group = null, todo = new Float32Array(n * 3);
  const flush = () => { for (let i = 0; i < pos.length; i++) pos[i] += todo[i]; todo.fill(0); fresh(); };
  for (const s of strokes) {
    if (!s.fold || s.fold !== group) { if (group !== null || s !== strokes[0]) flush(); group = s.fold || Symbol('one'); }
    const k = s.photo || 0, line = s.on ? (s.on.length > 1 ? spline(s.on.map((p) => [p[0], p[1], p[2] ?? 1]), Math.max(8, s.on.length * 6)) : [[s.on[0][0], s.on[0][1], s.on[0][2] ?? 1]]) : null;
    let pts;
    if (line) { eyes[k] ||= shown(skin, cams[k], ...size); pts = line.map((p) => { const q = eyes[k](p[0], p[1]); return q && [...q, p[2]]; }).filter(Boolean); } else pts = (s.head.length > 1 ? spline(s.head.map((p) => [p[0], p[1], p[2], p[3] ?? 1]), Math.max(8, s.head.length * 6)) : [[...s.head[0].slice(0, 3), s.head[0][3] ?? 1]]).map((p) => { const i = snap(p); return i < 0 ? null : [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2], p[3]]; }).filter(Boolean);
    if (!pts.length) { console.warn('a stroke misses the head', JSON.stringify(s.on || s.head).slice(0, 80)); continue; }
    for (const side of s.both ? [1, -1] : [1]) {
      const L = side > 0 ? pts : pts.map((p) => { const i = snap([-p[0], p[1], p[2]]); return [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2], p[3]]; }), m = L.length;
      // even it out: pixels fall on facets
      for (let it = 0; it < 3; it++) for (let j = 1; j < m - 1; j++) for (let c = 0; c < 3; c++) L[j][c] = 0.5 * L[j][c] + 0.25 * (L[j - 1][c] + L[j + 1][c]);
      const len = [0]; for (let j = 1; j < m; j++) len.push(len[j - 1] + Math.hypot(L[j][0] - L[j - 1][0], L[j][1] - L[j - 1][1], L[j][2] - L[j - 1][2])); const total = len[m - 1] || 1, ends = s.ends || (Math.max(...[s.w].flat()) > 4.5 || m < 4 ? [0, 0] : [0.3, 0.3]);
      const [wr, wl] = Array.isArray(s.w) ? s.w : [s.w, s.w], over = (s.over || 0) * side, lw = s.lipw || [2.1 * Math.max(wr, wl), 2.4 * Math.max(wr, wl)], reach = Math.max(2.6 * wr, 2.6 * wl, s.lip ? lw[0] + 2.6 * lw[1] : 0), seen = new Set();
      for (let j = 0; j < m; j++) near(L[j], reach, (i) => seen.add(i));
      for (const i of seen) {
        const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2], N = [skin.nrm[i * 3], skin.nrm[i * 3 + 1], skin.nrm[i * 3 + 2]]; let best = 1e18, bt = 0, bj = 0;
        if (m === 1) best = (x - L[0][0]) ** 2 + (y - L[0][1]) ** 2 + (z - L[0][2]) ** 2;
        for (let j = 0; j + 1 < m; j++) { const a = L[j], b = L[j + 1], ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], l = ux * ux + uy * uy + uz * uz || 1e-9, t = Math.min(1, Math.max(0, ((x - a[0]) * ux + (y - a[1]) * uy + (z - a[2]) * uz) / l)), d = (x - a[0] - ux * t) ** 2 + (y - a[1] - uy * t) ** 2 + (z - a[2] - uz * t) ** 2; if (d < best) { best = d; bt = t; bj = j; } }
        const d = Math.sqrt(best); if (d > reach) continue;
        let sgn = 1, f = L[0][3];
        if (m > 1) { const a = L[bj], b = L[bj + 1], T = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], D = [x - a[0], y - a[1], z - a[2]], C = [T[1] * D[2] - T[2] * D[1], T[2] * D[0] - T[0] * D[2], T[0] * D[1] - T[1] * D[0]]; sgn = C[0] * N[0] + C[1] * N[1] + C[2] * N[2] > 0 ? 1 : -1; const u = (len[bj] + bt * (len[bj + 1] - len[bj])) / total; f = (a[3] + (b[3] - a[3]) * bt) * ss(0, ends[0] || 1e-6, u + 1e-6) * ss(0, ends[1] || 1e-6, 1 - u + 1e-6); }
        let h = (s.h || 0) * bell(d / (sgn * side > 0 ? wl : wr)); if (s.lip) { const e = over === 0 ? 1 : sgn === over ? 1 : 0; h += s.lip * e * (d < lw[0] ? ss(0, 1, d / lw[0]) : bell((d - lw[0]) / lw[1])); }
        // the inside of the mouth and the backs of folds stay
        h *= f; for (let c = 0; c < 3; c++) todo[i * 3 + c] += h * N[c];
      }
    }
  }
  flush();
}

/** The muscle from behind the ear to the pit of the throat, the pit, the larynx, the collar bones: strokes for a neck. (Nothing may be cut deep below y = -196: the skin ends there, folds, and a fold tears a slit into the breast.) `k` strength on the left, `r` on the right. */
export const neckStrokes = ({ k = 1, r = 1, pit = 1, apple = 1, clav = 1 } = {}) => [
  { head: [[60, -52, -20], [54, -90, -2], [42, -130, 24], [24, -172, 40], [10, -200, 50]], h: 3.4 * k, w: [8, 9], ends: [0.3, 0.12], fold: 'neck' }, { head: [[-60, -52, -20], [-54, -90, -2], [-42, -130, 24], [-24, -172, 40], [-10, -200, 50]], h: 3.4 * r, w: [9, 8], ends: [0.3, 0.12], fold: 'neck' },
  { head: [[34, -118, 36], [24, -146, 44], [13, -180, 48]], h: -2 * k, w: 6, fold: 'neck' }, { head: [[-34, -118, 36], [-24, -146, 44], [-13, -180, 48]], h: -2 * r, w: 6, fold: 'neck' },
  { head: [[0, -192, 47]], h: -3 * pit, w: 9, fold: 'neck' }, { head: [[0, -132, 44], [0, -147, 45], [0, -160, 45]], h: 3 * apple, w: 7, ends: [0, 0], fold: 'neck' },
  { head: [[12, -212, 54], [40, -209, 50], [66, -205, 34], [86, -202, 12]], h: 2.4 * clav, w: 6, ends: [0.15, 0.3], both: true, fold: 'neck' }, { head: [[34, -196, 48], [56, -190, 30]], h: -2.4 * clav, w: 9, both: true, fold: 'neck' },
];
