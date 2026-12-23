#!/usr/bin/env node
/**
 * The cameras of the photographs of a statue, from the same points marked on two or three of them.
 *
 *   node scripts/garden-statues/match.mjs <marks>.json
 *
 * `{ "height": 1.91,
 *    "photos": { "museum": [765, 1200], "garden": [411, 600] },                             pixels of each picture, the sharpest first
 *    "slab": { "FRB": { "museum": [463.7, 1180], "garden": [243, 588.6] }, ... },           corners of the slab: Front/Back, her Left/Right, Top/Bottom
 *    "top": "knot",                                                                         the mark that is `height` above the ground
 *    "points": { "knot": { "museum": [426, 46], "garden": [228, 31] }, "nose": { ... } } }  anything sharp that two pictures show
 *
 * The slab gives the frame (metres, +y up, +z the way the statue looks, +x her left, the middle of the slab at 0, 0, 0), `height`
 * the scale. Four corners of the slab and ten points or more on each picture bring the pixels to one to two; mark on an enlargement.
 *
 * A bust has no slab but a round socle. Mark its lowest rim instead: the ends of the ellipse left and right and the point nearest to the
 * camera, `"socle": { "left": { "museum": [310, 905] }, "right": { … }, "near": { … } }` (y = 0 is that rim). A round thing does not say which way it is
 * turned, so say where one photographer stood: `"yaw": { "museum": 12 }`, degrees to her left of the front (or marks of two pictures give the others).
 * Without a slab and without a socle nothing says how the camera was turned, and the tool refuses instead of printing a wrong one.
 * It prints the lines for `photo()` (lib/photo.js), the slab and the points in space. A mark that is off by more than 4 px is a wrong mark.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { camera } from '../horse-tamers/lib/camera.js';

/** Solve A x = b in place (Gauss with pivots). */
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

/**
 * @param {{height: number, photos: Object<string, number[]>, slab: object, points: object, top?: string}} marks see above
 * @returns {{photos: Object<string, object>, slab: number[], points: Object<string, number[]>, off: Object<string, Object<string, number[]>>, error: number}}
 *   `photos` ready for `photo()`, `slab` width, depth and height (`round`: a socle, its radius first), `off` how far every mark lies from its point, in pixels of its picture, `error` their mean
 */
export function match({ height, photos, slab = {}, socle = null, yaw = {}, points = {}, top = null }) {
  for (const n of Object.keys(photos)) {
    const corners = Object.values(slab).filter((m) => m[n]).length, rim = socle ? ['left', 'right', 'near'].filter((k) => socle[k]?.[n]).length : 0;
    if (corners < 3 && rim < 3) throw new Error(`"${n}" cannot be matched: mark three corners of the slab on it or more (it has ${corners}), or, for a bust, the rim of the round socle: left, right, near (it has ${rim})`);
  }
  if (socle && !Object.keys(slab).length && !Object.keys(yaw).length) throw new Error('a round socle looks the same from every side: give the azimuth of one picture, "yaw": { "<picture>": degrees }');
  const cams = Object.keys(photos), free = Object.keys(points).filter((k) => Object.keys(points[k]).length > 1), sharp = photos[cams[0]][1];
  const at = (q, i) => { const [x, y, z, yaw, pitch, roll, f] = q.slice(i * 7, i * 7 + 7), size = photos[cams[i]]; return camera({ eye: [x, y, z], yaw, pitch, roll, focal: f * size[1], cx: size[0] / 2, cy: size[1] / 2 }); };
  const o = cams.length * 7, corner = (q, k) => [(k[1] === 'L' ? 1 : -1) * q[o] / 2, k[2] === 'T' ? q[o + 2] : 0, (k[0] === 'F' ? 1 : -1) * q[o + 1] / 2];
  const place = (q, name) => (name in slab ? corner(q, name) : q.slice(o + 3 + 3 * free.indexOf(name), o + 6 + 3 * free.indexOf(name)));
  const all = [...Object.entries(slab), ...free.map((k) => [k, points[k]])];
  const rest = (q) => {
    const r = [];
    cams.forEach((n, i) => {
      const c = at(q, i), w = Math.min(1.6, sharp / photos[n][1]);
      for (const [name, m] of all) if (m[n]) { const p = c.project(place(q, name)); r.push((p[0] - m[n][0]) * w, (p[1] - m[n][1]) * w); }
      if (socle) {                                                       // the rim touched by the lines of sight at its two ends, and its nearest point
        const x = q[i * 7], z = q[i * 7 + 2], far = Math.hypot(x, z), R = q[o], a = Math.atan2(x, z), b = Math.acos(Math.max(-1, Math.min(1, R / far)));
        for (const [k, t] of [['left', a - b], ['right', a + b], ['near', a]]) { const m = socle[k]?.[n]; if (!m) continue; const p = c.project([Math.sin(t) * R, 0, Math.cos(t) * R]); r.push((p[0] - m[0]) * w, (p[1] - m[1]) * w); }
      }
      if (yaw[n] !== undefined) r.push((Math.atan2(q[i * 7], q[i * 7 + 2]) * 180 / Math.PI - yaw[n]) * 20);
      r.push(q[i * 7 + 5] * 0.35);                                     // a photographer holds the camera nearly level
    });
    if (top) r.push((place(q, top)[1] - height) * 3000);
    return r;
  };
  // which way each picture looks, roughly: from the front corners of the slab
  const turn = (n) => { if (yaw[n] !== undefined) return yaw[n]; const l = slab.FLB?.[n] || slab.FLT?.[n], r = slab.FRB?.[n] || slab.FRT?.[n]; return l && r ? Math.max(-45, Math.min(45, (r[1] - l[1]) / Math.max(20, Math.abs(l[0] - r[0])) * 120)) : 0; };
  let best = null;
  for (const dist of [3, 4.5, 6.5]) for (const way of Object.keys(yaw).length ? [1] : [1, -1]) {
    let q = cams.flatMap((n) => { const a = turn(n) * way * Math.PI / 180; return [Math.sin(a) * dist, 0.5 * height, Math.cos(a) * dist, turn(n) * way, 0, 0, 0.85 * dist / height]; });
    q.push(0.42, 0.4, 0.07, ...free.flatMap(() => [0, height / 2, 0.05]));
    const step = q.map((_, i) => (i < o && i % 7 > 2 && i % 7 < 6 ? 1e-3 : 1e-5));
    let r = rest(q), cost = r.reduce((s, v) => s + v * v, 0), lambda = 0.1;
    for (let it = 0; it < 300; it++) {
      const J = q.map((_, k) => { const v = q.slice(); v[k] += step[k]; return rest(v).map((x, i) => (x - r[i]) / step[k]); });
      const A = J.map((a) => J.map((b) => a.reduce((s, x, i) => s + x * b[i], 0))), g = J.map((a) => -a.reduce((s, x, i) => s + x * r[i], 0));
      let gain = 0;
      for (let t = 0; t < 12 && !gain; t++) {
        const d = linear(A.map((row, i) => row.map((v, j) => (i === j ? v + lambda * (v + 1e-6) : v))), g.slice()), v = q.map((x, i) => x + d[i]), e = rest(v), c = e.reduce((s, x) => s + x * x, 0);
        if (c < cost) { gain = cost - c; q = v; r = e; cost = c; lambda = Math.max(1e-9, lambda / 4); } else lambda *= 4;
      }
      if (gain < 1e-6 * cost) break;
    }
    if (Number.isFinite(cost) && (!best || cost < best.cost)) best = { q, cost };
  }
  const { q } = best, off = {}, far = [];
  cams.forEach((n, i) => { const c = at(q, i); off[n] = {}; for (const [name, m] of all) if (m[n]) { const p = c.project(place(q, name)); off[n][name] = [p[0] - m[n][0], p[1] - m[n][1]]; far.push(Math.hypot(...off[n][name])); } });
  return {
    photos: Object.fromEntries(cams.map((n, i) => { const [x, y, z, yaw, pitch, roll, f] = q.slice(i * 7, i * 7 + 7); return [n, { eye: [x, y, z], yaw, pitch, roll, focal: f * photos[n][1], size: photos[n] }]; })),
    slab: q.slice(o, o + 3), round: !!socle && !Object.keys(slab).length, points: Object.fromEntries(free.map((k) => [k, place(q, k)])), off, error: far.reduce((a, b) => a + b, 0) / far.length,
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  if (!process.argv[2]) { console.error('usage: node scripts/garden-statues/match.mjs <marks>.json'); process.exit(2); }
  const got = match(JSON.parse(readFileSync(resolve(process.argv[2]), 'utf8'))), n = (v, d = 3) => v.map((x) => x.toFixed(d)).join(', ');
  for (const [name, c] of Object.entries(got.photos)) console.log(`export const ${name.toUpperCase()} = photo({ eye: [${n(c.eye)}], yaw: ${c.yaw.toFixed(2)}, pitch: ${c.pitch.toFixed(2)}, roll: ${c.roll.toFixed(2)}, focal: ${c.focal.toFixed(1)}, size: [${c.size}] });`);
  console.log(`${got.round ? `socle of radius ${got.slab[0].toFixed(3)}` : `slab [${n(got.slab)}]`}   mean error ${got.error.toFixed(1)} px`);
  for (const [k, p] of Object.entries(got.points)) console.log(`${k.padEnd(10)} [${n(p)}]   ${Object.entries(got.off).filter(([, m]) => m[k]).map(([c, m]) => `${c} ${n(m[k], 1)}`).join('   ')}`);
}
