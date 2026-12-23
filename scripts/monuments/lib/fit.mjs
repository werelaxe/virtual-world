#!/usr/bin/env node
/**
 * The cameras of photographs of a statue that is already roughed out in clay: the marks are points of the first model (their places a guess,
 * give or take `sigma`), so no plinth and no slab is needed in the pictures.
 *
 *   node scripts/monuments/lib/fit.mjs <marks>.json
 *
 * `{ "eye": -1.5,                                    height of the photographer's eye over the feet of the statue
 *    "photos": { "front": { "size": [960, 1280], "yaw": 12, "dist": 9 } },     first guesses
 *    "points": { "nose": { "at": [0, 1.66, 0.2], "sigma": 0.03, "front": [366, 200], "side": [328, 186] }, ... } }`
 *
 * Prints the lines for `photo()`, the error of every mark, and where the marks turned out to be.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { camera } from '../../horse-tamers/lib/camera.js';

const m = JSON.parse(readFileSync(resolve(process.argv[2]), 'utf8')), names = Object.keys(m.photos), pts = Object.keys(m.points), K = 7;
const cam = (q, i) => { const [yaw, pitch, roll, ld, lf, tx, ty] = q.slice(i * K, i * K + K), dist = Math.exp(ld), focal = Math.exp(lf) * 1000, [w, h] = m.photos[names[i]].size, base = { yaw, pitch, roll, focal, cx: w / 2, cy: h / 2 }, c0 = camera({ ...base, eye: [0, 0, 0] }); return camera({ ...base, eye: [0, 1, 2].map((k) => [0, 0.9, 0][k] + c0.dir[k] * dist + c0.right[k] * tx + c0.up[k] * ty) }); };
const N0 = names.length * K, P3 = (q, j) => [q[N0 + 3 * j], q[N0 + 3 * j + 1], q[N0 + 3 * j + 2]];
const residuals = (q) => {
  const out = [];
  names.forEach((n, i) => { const c = cam(q, i), k = 1000 / m.photos[n].size[1], d = m.photos[n].dist || 9; pts.forEach((p, j) => { const t = m.points[p][n]; if (!t) return; const s = c.project(P3(q, j)); for (const a of [0, 1]) out.push((s[a] - t[a]) * k * (t[2] ?? 1) * (m.photos[n].weight ?? 1) / 3); }); out.push((c.eye[1] - (m.photos[n].eye ?? m.eye)) * 6, q[i * K + 2] / 2, (q[i * K + 3] - Math.log(d)) * 4); });
  pts.forEach((p, j) => { const v = P3(q, j), s = m.points[p].sigma ?? 0.035; for (let a = 0; a < 3; a++) out.push((v[a] - m.points[p].at[a]) / s); });
  return out;
};
let q = [...names.flatMap((n) => { const p = m.photos[n], d = p.dist || 9, seen = pts.filter((k) => m.points[k][n]), ys = seen.map((k) => m.points[k][n][1]), hs = seen.map((k) => m.points[k].at[1]), px = (Math.max(...ys) - Math.min(...ys)) / (Math.max(...hs) - Math.min(...hs)); return [p.yaw, p.pitch ?? -Math.atan2(0.9 - (p.eye ?? m.eye), d) * 57.3, 0, Math.log(d), Math.log(px * d / 1000), 0, 0]; }), ...pts.flatMap((p) => m.points[p].at)];
const cost = (r) => r.reduce((s, v) => s + Math.min(v * v, 6 * Math.abs(v)), 0);
let lam = 1e-2, r = residuals(q), c = cost(r);
for (let it = 0; it < 120; it++) {
  const n = q.length, J = [], A = Array.from({ length: n }, () => new Float64Array(n + 1));
  for (let i = 0; i < n; i++) { const e = i < N0 ? 1e-4 : 1e-5, t = q.slice(); t[i] += e; const s = residuals(t); J.push(s.map((v, k) => (v - r[k]) / e)); }
  const w = r.map((v) => (Math.abs(v) > 3 ? 3 / Math.abs(v) : 1));
  for (let i = 0; i < n; i++) { for (let j = i; j < n; j++) { let s = 0; const a = J[i], b = J[j]; for (let k = 0; k < r.length; k++) s += a[k] * b[k] * w[k]; A[i][j] = s; A[j][i] = s; } let s = 0; for (let k = 0; k < r.length; k++) s += J[i][k] * r[k] * w[k]; A[i][n] = -s; }
  for (let tries = 0; tries < 8; tries++) {
    const B = A.map((x) => Float64Array.from(x)); for (let i = 0; i < n; i++) B[i][i] *= 1 + lam;
    for (let i = 0; i < n; i++) { let p = i; for (let k = i + 1; k < n; k++) if (Math.abs(B[k][i]) > Math.abs(B[p][i])) p = k; [B[i], B[p]] = [B[p], B[i]]; for (let k = i + 1; k < n; k++) { const f = B[k][i] / B[i][i]; if (f) for (let l = i; l <= n; l++) B[k][l] -= f * B[i][l]; } }
    const x = new Float64Array(n); for (let i = n - 1; i >= 0; i--) { let s = B[i][n]; for (let k = i + 1; k < n; k++) s -= B[i][k] * x[k]; x[i] = s / B[i][i]; }
    const t = q.map((v, i) => v + x[i]), rt = residuals(t), ct = cost(rt);
    if (ct < c) { q = t; r = rt; c = ct; lam = Math.max(1e-7, lam / 4); break; } lam *= 5;
  }
}
const R = (v, k = 3) => +v.toFixed(k);
names.forEach((n, i) => { const [yaw, pitch, roll] = q.slice(i * K), a = cam(q, i), size = m.photos[n].size; console.log(`const ${n.toUpperCase()} = photo({ eye: [${a.eye.map((v) => R(v)).join(', ')}], yaw: ${R(yaw, 2)}, pitch: ${R(pitch, 2)}, roll: ${R(roll, 2)}, focal: ${R(Math.exp(q[i * K + 4]) * 1000, 1)}, size: [${size.join(', ')}] });`); console.log('   ', pts.filter((p) => m.points[p][n]).map((p) => { const s = a.project(P3(q, pts.indexOf(p))), t = m.points[p][n]; return `${p} ${Math.round(s[0] - t[0])},${Math.round(s[1] - t[1])}`; }).join('  ')); });
pts.forEach((p, j) => console.log(`${p.padEnd(9)} [${P3(q, j).map((v) => R(v)).join(', ')}]   moved ${P3(q, j).map((v, a) => R(v - m.points[p].at[a])).join(' ')}`));
