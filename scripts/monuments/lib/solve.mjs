#!/usr/bin/env node
/**
 * The cameras of photographs of a statue on a high pedestal, taken from the street: far away, from below, and with no slab in sight.
 *
 *   node scripts/monuments/lib/solve.mjs <marks>.json
 *
 * `{ "unit": "metres of a man 1.8 m tall",
 *    "eye": -1.76,                              height of the photographer's eye below the feet of the statue (pedestal over his eyes)
 *    "drum": 0.505,                             radius of the round plinth the figure stands on; its axis is x = z = 0, its top y = 0
 *    "photos": { "front": { "size": [960, 1280], "yaw": 12, "edges": [324, 535, 575] }, ... },     yaw a first guess; edges: left and right end of the plinth, their y
 *    ("dist": how far away the camera stood, roughly, in the units of the statue: from so far the pictures alone cannot tell depth from turn)
 *    "fixed": { "plume": [null, 1.9, null] },   known coordinates (null = free)
 *    "points": { "nose": { "front": [366, 200], "side": [328, 186] }, ... } }
 *
 * `match.mjs` of the garden needs four corners of a slab in every picture; here the frame comes from the round plinth and from the height
 * of the eye. The first photograph fixes the direction: its yaw stays as given. Prints the lines for `photo()` and the points.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { camera } from '../../horse-tamers/lib/camera.js';

const m = JSON.parse(readFileSync(resolve(process.argv[2]), 'utf8')), names = Object.keys(m.photos), pts = Object.keys(m.points).filter((k) => Object.keys(m.points[k]).length > 1 || m.fixed?.[k]), R = m.drum;
const D = Math.PI / 180, K = 7;
// a camera: yaw, pitch (degrees), roll, ln distance, ln (pixels per metre at the statue), and where the axis of the statue meets the picture
const cam = (q, i) => {
  const p = m.photos[names[i]], [yaw, pitch, roll, ld, ls, ax, ay] = q.slice(i * K, i * K + K), dist = Math.exp(ld), focal = Math.exp(ls) * dist, [w, h] = p.size, base = { yaw: i ? yaw : p.yaw, pitch, roll, focal, cx: w / 2, cy: h / 2 };
  const c0 = camera({ ...base, eye: [0, 0, 0] });
  // the eye that sees the middle of the plinth at (ax, ay)
  const u = (ax - w / 2) / focal, v = -(ay - h / 2) / focal, d = [0, 1, 2].map((k) => c0.right[k] * u + c0.up[k] * v - c0.dir[k]), l = Math.hypot(...d);
  return { ...camera({ ...base, eye: d.map((x) => -x / l * dist) }), base };
};
const N0 = names.length * K, place = (q, k) => { const i = N0 + 3 * pts.indexOf(k), f = m.fixed?.[k] || []; return [0, 1, 2].map((c) => f[c] ?? q[i + c]); };
const rest = (q) => {
  const out = [];
  names.forEach((n, i) => {
    const p = m.photos[n], c = cam(q, i), w = 1000 / p.size[1];
    for (const k of pts) { const t = m.points[k][n]; if (!t) continue; const s = c.project(place(q, k)); out.push((s[0] - t[0]) * w * (t[2] ?? 1), (s[1] - t[1]) * w * (t[2] ?? 1)); }
    const [xl, xr, y] = p.edges, e = c.eye, d = Math.hypot(e[0], e[2]), a = Math.atan2(e[0], e[2]), b = Math.acos(R / d);
    for (const [s, x] of [[-1, xl], [1, xr]]) { const t = c.project([R * Math.sin(a + s * b), 0, R * Math.cos(a + s * b)]); out.push((t[0] - x) * w * 0.8, (t[1] - y) * w * 0.8); }
    out.push((c.eye[1] - m.eye) * (m.sure ?? 40), q[i * K + 2] * 1.2, (q[i * K + 3] - Math.log(p.dist || 18)) * 6);
  });
  return out;
};
const start = names.flatMap((n) => { const p = m.photos[n], [xl, xr, y] = p.edges, dist = p.dist || 18; return [p.yaw, Math.asin(-m.eye / dist) / D, 0, Math.log(dist), Math.log((xr - xl) / 2 / R), (xl + xr) / 2, y]; });
let q = [...start, ...pts.flatMap((k) => {
  // first guess: on the axis of the statue, as high and as far aside as the first picture says
  const n = names.find((v) => m.points[k][v]), i = names.indexOf(n), c = cam(start, i), t = m.points[k][n], s = Math.exp(start[i * K + 4]), u = (t[0] - start[i * K + 5]) / s; return [c.right[0] * u, -(t[1] - start[i * K + 6]) / s, c.right[2] * u];
})];
const step = q.map((_, i) => (i < N0 ? [0.05, 0.05, 0.05, 0.002, 0.0005, 0.1, 0.1][i % K] : 0.0005));
let e = rest(q), cost = e.reduce((a, x) => a + x * x, 0), lambda = 1;
for (let it = 0; it < 220; it++) {
  const J = step.map((h, k) => { const v = q.slice(); v[k] += h; const r = rest(v); return r.map((x, i) => x - e[i]); }), n = q.length;
  const A = J.map((a, i) => J.map((b, j) => { let s = 0; for (let k = 0; k < a.length; k++) s += a[k] * b[k]; return s; })), g = J.map((a) => -a.reduce((s, x, k) => s + x * e[k], 0));
  for (let i = 0; i < n; i++) A[i][i] += lambda * (A[i][i] * 0.01 + 1e-6);
  for (let i = 0; i < n; i++) { let b = i; for (let r = i + 1; r < n; r++) if (Math.abs(A[r][i]) > Math.abs(A[b][i])) b = r; [A[i], A[b]] = [A[b], A[i]]; [g[i], g[b]] = [g[b], g[i]]; for (let r = i + 1; r < n; r++) { const f = A[r][i] / A[i][i]; if (!f) continue; for (let c = i; c < n; c++) A[r][c] -= f * A[i][c]; g[r] -= f * g[i]; } }
  const d = new Array(n); for (let i = n - 1; i >= 0; i--) { d[i] = g[i]; for (let c = i + 1; c < n; c++) d[i] -= A[i][c] * d[c]; d[i] /= A[i][i]; }
  const v = q.map((x, k) => x + d[k] * step[k]), r = rest(v), c = r.reduce((a, x) => a + x * x, 0);
  if (c < cost) { if (cost - c < 1e-7 * cost) { q = v; e = r; break; } q = v; e = r; cost = c; lambda = Math.max(1e-4, lambda * 0.3); } else lambda *= 6;
  if (lambda > 1e12) break;
}
const f3 = (x) => x.toFixed(3);
names.forEach((n, i) => { const c = cam(q, i); console.log(`export const ${n.toUpperCase()} = photo({ eye: [${c.eye.map(f3).join(', ')}], yaw: ${c.base.yaw.toFixed(2)}, pitch: ${c.base.pitch.toFixed(2)}, roll: ${c.base.roll.toFixed(2)}, focal: ${c.base.focal.toFixed(1)}, size: [${m.photos[n].size}] });   // ${Math.hypot(...c.eye).toFixed(1)} m away`); });
for (const k of pts) { const P = place(q, k); console.log(`  ${k}: [${P.map(f3).join(', ')}]`, names.filter((n) => m.points[k][n]).map((n) => { const s = cam(q, names.indexOf(n)).project(P), t = m.points[k][n]; return `${n} ${(s[0] - t[0]).toFixed(1)},${(s[1] - t[1]).toFixed(1)}`; }).join('  ')); }
console.log(`mean error ${Math.sqrt(cost / e.length).toFixed(2)} (per mille of the height of the picture)`);
