/** The camera a photograph of a bust was taken with, from a few measured points of its square socle: a museum shows a bust from one side only, so there is no second picture to match (match.mjs). */
import { photo } from '../photo.js';

const RAD = Math.PI / 180;
/**
 * @param {{ size: number[], points: Array<[number[], number[]]>, yaw?: number, pitch?: number, roll?: number, dist?: number, soft?: object }} o `size` of the photograph; `points` `[[x, y, z] in metres of the
 *   bust, [px, py]]` (null for a coordinate that is not known: the top of the head gives a height, no place); where the photographer stood as far as the eye tells: `yaw` 0 = in front, + at the figure's left,
 *   `pitch` + from above, `dist` metres; `soft` how far each may be from that (degrees, metres)
 * @returns {object} photo() with `off`: pixels every point is missed by, and `text`: the line to write down
 */
export function lookout({ size, points, yaw = 0, pitch = 3, roll = 0, dist = 2.6, soft = {}, hold = 2 }) {
  const S = { yaw: 6, pitch: 5, roll: 1.5, dist: 0.5, ...soft }, mid = points.reduce((a, [p]) => a.map((v, i) => v + p[i] / points.length), [0, 0, 0]);
  const cam = (q) => { const a = q[0] * RAD, p = q[1] * RAD, d = [Math.sin(a) * Math.cos(p), Math.sin(p), Math.cos(a) * Math.cos(p)], r = [Math.cos(a), 0, -Math.sin(a)]; const eye = [mid[0] + d[0] * q[3] + r[0] * q[5], mid[1] + d[1] * q[3] + q[6], mid[2] + d[2] * q[3] + r[2] * q[5]]; return photo({ eye, yaw: q[0], pitch: q[1], roll: q[2], focal: q[4] * size[1], size }); };
  const rest = (q) => { const c = cam(q), r = []; for (const [p, m] of points) { const s = c.project(p); for (const i of [0, 1]) if (m[i] !== null && m[i] !== undefined) r.push(s[i] - m[i]); } r.push((q[0] - yaw) / S.yaw * hold, (q[1] - pitch) / S.pitch * hold, (q[2] - roll) / S.roll * hold, (q[3] - dist) / S.dist * hold); return r; };
  let q = [yaw, pitch, roll, dist, 2.2, 0, 0.2]; const h = [0.05, 0.05, 0.05, 0.005, 0.005, 0.002, 0.002], n = 7;
  for (let it = 0, mu = 1; it < 60; it++) {
    const r = rest(q), J = h.map((e, i) => rest(q.map((v, j) => (j === i ? v + e : v))).map((v, k) => (v - r[k]) / e)), A = J.map((a, i) => J.map((b, j) => a.reduce((s, v, k) => s + v * b[k], 0) * (i === j ? 1 + mu : 1))), b = J.map((a) => -a.reduce((s, v, k) => s + v * r[k], 0));
    for (let i = 0; i < n; i++) { let m = i; for (let k = i + 1; k < n; k++) if (Math.abs(A[k][i]) > Math.abs(A[m][i])) m = k; [A[i], A[m]] = [A[m], A[i]]; [b[i], b[m]] = [b[m], b[i]]; for (let k = i + 1; k < n; k++) { const g = A[k][i] / A[i][i]; for (let c = i; c < n; c++) A[k][c] -= g * A[i][c]; b[k] -= g * b[i]; } }
    for (let i = n - 1; i >= 0; i--) { for (let c = i + 1; c < n; c++) b[i] -= A[i][c] * b[c]; b[i] /= A[i][i]; }
    const next = q.map((v, i) => v + b[i]), sum = (x) => rest(x).reduce((s, v) => s + v * v, 0); if (sum(next) < sum(q)) { q = next; mu *= 0.3; } else mu *= 5; if (mu > 1e9) break;
  }
  const c = cam(q), r1 = (v, k = 1000) => Math.round(v * k) / k;
  return Object.assign(c, { off: points.map(([p, m]) => { const s = c.project(p); return Math.hypot(m[0] === null ? 0 : s[0] - m[0], m[1] === null ? 0 : s[1] - m[1]); }), text: `photo({ eye: [${c.eye.map((v) => r1(v)).join(', ')}], yaw: ${r1(c.yaw, 100)}, pitch: ${r1(c.pitch, 100)}, roll: ${r1(c.roll, 100)}, focal: ${r1(c.focal, 10)}, size: [${size}] })` });
}

/**
 * The same when the size of the socle is not known (it never is): a grid over half the width of its lowest slab, the height of the slab and the height of the socle, the best first (scripts/garden-statues/camera.mjs is the command).
 * @param {{ size, corners: Record<'fl'|'fr'|'bl'|'br'|'FL'|'FR'|'BL'|'BR', number[]>, foot: number, top?: number, height: number, yaw?: number, pitch?: number, dist?: number, soft?: object, half?: number[], slab?: number[], socle?: number[] }} o
 * @returns {Array<{ miss: number, half: number, slab: number, socle: number, cam: object }>}
 */
export function search({ size, corners, foot, top = null, height, yaw = 0, pitch = 5.5, dist = 2.85, soft = {}, half = [0.1, 0.145], slab = [0.04, 0.07], socle = [0.19, 0.3] }) {
  const steps = ([a, b], d) => Array.from({ length: Math.round((b - a) / d) + 1 }, (_, i) => a + i * d), one = (a, hp, S) => {
    const points = Object.entries(corners).map(([k, m]) => [[/l/i.test(k[1]) ? -a : a, k[0] < 'a' ? hp : 0, /f/i.test(k[0]) ? a : -a], m]); points.push([[0, S, 0.02], [null, foot]]); if (top !== null) points.push([[0, S + height, 0], [null, top]]);
    const cam = lookout({ size, points, yaw, pitch, dist, hold: 9, soft: { yaw: 6, pitch: 2, roll: 1, dist: 0.3, ...soft } }); return { miss: Math.sqrt(cam.off.reduce((s, v) => s + v * v, 0) / cam.off.length), half: a, slab: hp, socle: S, cam };
  };
  const best = (l) => l.sort((a, b) => a.miss - b.miss), rough = best(steps(half, 0.009).flatMap((a) => steps(slab, 0.01).flatMap((h) => steps(socle, 0.0275).map((S) => one(a, h, S))))), b = rough[0];
  return best([b, ...[-0.004, 0, 0.004].flatMap((i) => [-0.005, 0, 0.005].flatMap((j) => [-0.014, -0.007, 0, 0.007, 0.014].map((k) => one(b.half + i, b.slab + j, b.socle + k)))), ...rough.slice(1, 4)]);
}
