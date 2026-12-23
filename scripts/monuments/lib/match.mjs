#!/usr/bin/env node
/**
 * The cameras of photographs of a monument that stands high above the photographer (the solver of the garden, `garden-statues/match.mjs`,
 * looks for cameras at the height of the statue and loses itself here): first guesses are given, and the figure stands on boxes
 * of which only the upper edges are seen.
 *
 *   node scripts/monuments/lib/match.mjs <marks>.json
 *
 * `{ "height": 1.9, "top": "hair",
 *    "photos": { "front": { "size": [1920, 2995], "yaw": 0, "dist": 6, "low": -1 }, ... },   `low`: height of the camera over y = 0
 *    "boxes": { "g": { "y": 0, "size": [0.75, 0.75] }, "p": { "y": null, "size": [0.7, 0.7] } },  the first box has its middle at x = z = 0; y null: to be found
 *    "points": { "gFR": { "front": [x, y] }, ..., "nose": { ... } } }`
 * A mark named `<box>FL|FR|BL|BR` is that corner of the box (+z front, +x the left hand of the figure). It prints lines for `photo()`.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { camera } from '../../horse-tamers/lib/camera.js';

function linear(A, b) {
  const n = b.length;
  for (let i = 0; i < n; i++) {
    let m = i;
    for (let r = i + 1; r < n; r++) if (Math.abs(A[r][i]) > Math.abs(A[m][i])) m = r;
    [A[i], A[m]] = [A[m], A[i]]; [b[i], b[m]] = [b[m], b[i]];
    for (let r = i + 1; r < n; r++) { const g = A[r][i] / A[i][i]; if (g) { for (let c = i; c < n; c++) A[r][c] -= g * A[i][c]; b[r] -= g * b[i]; } }
  }
  for (let i = n - 1; i >= 0; i--) { for (let c = i + 1; c < n; c++) b[i] -= A[i][c] * b[c]; b[i] /= A[i][i]; }
  return b;
}

export function match({ height, top, photos, boxes = {}, points }) {
  const cams = Object.keys(photos), kinds = Object.keys(boxes), corner = {}, free = [];
  for (const k of Object.keys(points)) { const m = /^(.*)([FB])([LR])$/.exec(k); if (m && boxes[m[1]]) corner[k] = [kinds.indexOf(m[1]), m[3] === 'L' ? 1 : -1, m[2] === 'F' ? 1 : -1]; else if (Object.keys(points[k]).length > 1) free.push(k); }
  const o = cams.length * 7, b0 = o + kinds.length * 5;
  // camera: where it aims (x, y), distance, yaw, pitch, roll, focal / height of the picture
  const at = (q, i) => { const [x, y, dist, yaw, pitch, roll, f] = q.slice(i * 7, i * 7 + 7), { size } = photos[cams[i]], a = yaw * Math.PI / 180, p = pitch * Math.PI / 180; return camera({ eye: [x + Math.sin(a) * dist, y, Math.cos(a) * dist], yaw, pitch, roll, focal: f * size[1], cx: size[0] / 2, cy: size[1] / 2 }); };
  const place = (q, k) => { const c = corner[k]; if (!c) { const n = b0 + 3 * free.indexOf(k); return q.slice(n, n + 3); } const [w, d, y, x, z] = q.slice(o + c[0] * 5, o + c[0] * 5 + 5); return [x + c[1] * w / 2, y, z + c[2] * d / 2]; };
  const all = [...Object.keys(corner), ...free];
  const rest = (q) => {
    const r = [];
    cams.forEach((n, i) => { const c = at(q, i), w = 2000 / photos[n].size[1]; for (const k of all) if (points[k][n]) { const p = c.project(place(q, k)), s = w * (photos[n].weight || 1); r.push((p[0] - points[k][n][0]) * s, (p[1] - points[k][n][1]) * s); } r.push(q[i * 7 + 5] * 0.4); });
    kinds.forEach((k, j) => { const [, , y, x, z] = q.slice(o + j * 5, o + j * 5 + 5); if (boxes[k].y != null) r.push((y - boxes[k].y) * 3000); r.push(x * (j ? 100 : 3000), z * (j ? 100 : 3000)); if (boxes[k].square) r.push((q[o + j * 5] - q[o + j * 5 + 1]) * 300 * boxes[k].square); });
    r.push((place(q, top)[1] - height) * 3000);
    return r;
  };
  let q = cams.flatMap((n) => { const p = photos[n], mid = height / 2 - p.low; return [0, p.low, p.dist, p.yaw, -Math.atan2(mid, p.dist) * 180 / Math.PI, 0, p.focal || 0.8 * p.dist / height]; });
  for (const k of kinds) q.push(...boxes[k].size, boxes[k].y ?? 0.07, 0, 0);
  for (const k of free) q.push(0, (points[k].y0 ?? 0.55) * height, 0.05);
  const step = q.map((_, i) => (i < o && i % 7 > 2 && i % 7 < 6 ? 1e-3 : 1e-5));
  let r = rest(q), cost = r.reduce((s, v) => s + v * v, 0), lambda = 1;
  for (let it = 0; it < 600; it++) {
    const J = q.map((_, k) => { const v = q.slice(); v[k] += step[k]; return rest(v).map((x, i) => (x - r[i]) / step[k]); });
    const A = J.map((a) => J.map((b) => a.reduce((s, x, i) => s + x * b[i], 0))), g = J.map((a) => -a.reduce((s, x, i) => s + x * r[i], 0));
    let gain = 0;
    for (let t = 0; t < 14 && !gain; t++) {
      const d = linear(A.map((row, i) => row.map((v, j) => (i === j ? v + lambda * (v + 1e-6) : v))), g.slice()), v = q.map((x, i) => x + d[i]), e = rest(v), c = e.reduce((s, x) => s + x * x, 0);
      if (c < cost) { gain = cost - c; q = v; r = e; cost = c; lambda = Math.max(1e-9, lambda / 4); } else lambda *= 4;
    }
    if (gain < 1e-7 * cost) break;
  }
  const off = {}, far = [];
  cams.forEach((n, i) => { const c = at(q, i); off[n] = {}; for (const k of all) if (points[k][n]) { const p = c.project(place(q, k)); off[n][k] = [p[0] - points[k][n][0], p[1] - points[k][n][1]]; far.push(Math.hypot(...off[n][k])); } });
  return { photos: cams.map((n, i) => { const c = at(q, i); return [n, { eye: c.eye, yaw: c.yaw, pitch: c.pitch, roll: c.roll, focal: c.focal, size: photos[n].size }]; }), boxes: Object.fromEntries(kinds.map((k, j) => [k, q.slice(o + j * 5, o + j * 5 + 5)])), points: all.map((k) => [k, place(q, k)]), off, error: far.reduce((a, b) => a + b, 0) / far.length };
}

const got = match(JSON.parse(readFileSync(resolve(process.argv[2]), 'utf8'))), n = (v, d = 3) => v.map((x) => x.toFixed(d)).join(', ');
for (const [name, c] of got.photos) console.log(`export const ${name.toUpperCase()} = photo({ eye: [${n(c.eye)}], yaw: ${c.yaw.toFixed(2)}, pitch: ${c.pitch.toFixed(2)}, roll: ${c.roll.toFixed(2)}, focal: ${c.focal.toFixed(1)}, size: [${c.size}] });`);
for (const [k, b] of Object.entries(got.boxes)) console.log(`box ${k}: width ${b[0].toFixed(3)}, depth ${b[1].toFixed(3)}, top at ${b[2].toFixed(3)}, middle ${n(b.slice(3))}`);
console.log(`mean error ${got.error.toFixed(1)} px`);
for (const [k, p] of got.points) console.log(`${k.padEnd(10)} [${n(p)}]   ${Object.entries(got.off).filter(([, m]) => m[k]).map(([c, m]) => `${c} ${n(m[k], 1)}`).join('   ')}`);
