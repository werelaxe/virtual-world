/**
 * Working from photographs: the camera a picture was taken with, points marked on it brought into the space of the statue,
 * and the same camera handed to the software renderer, so that clay and photograph can be laid over each other.
 *
 * `scripts/garden-statues/match.mjs` finds the cameras: mark the same dozen points on two or three photographs (the
 * corners of the slab, the tip of the nose, a toe ...), it solves for the cameras and the points together
 * (example: statues/justice.marks.json).
 */
import { camera } from '../../horse-tamers/lib/camera.js';
import { castRay } from '../../horse-tamers/lib/sdf.js';

/**
 * @param {{eye: number[], yaw: number, pitch: number, roll?: number, focal: number, size: number[]}} o `size` of the
 *   photograph in pixels, its middle is the middle of the lens; the rest as in horse-tamers/lib/camera.js
 */
export function photo(o) {
  const cam = camera({ ...o, cx: o.cx ?? o.size[0] / 2, cy: o.cy ?? o.size[1] / 2 });
  /** The line of sight through a pixel: a point and a unit direction away from the camera. */
  const ray = (px, py) => {
    const u = (px - cam.cx) / cam.focal, v = -(py - cam.cy) / cam.focal, r = [0, 1, 2].map((i) => cam.right[i] * u + cam.up[i] * v - cam.dir[i]), l = Math.hypot(...r);
    return { o: cam.eye, d: r.map((x) => x / l) };
  };
  return {
    ...cam,
    ray,
    /** The point of a field (at `lift` above its surface) seen at a pixel, or null. */
    onto(field, px, py, lift = 0, tMax = 9) {
      const { o: a, d } = ray(px, py), t = castRay((x, y, z) => field(x, y, z) - lift, a, d, tMax);
      return t < 0 ? null : [a[0] + d[0] * t, a[1] + d[1] * t, a[2] + d[2] * t];
    },
    /** The point seen at a pixel in the plane z = `z` of the statue. */
    atZ: cam.atZ,
    /** The camera for `renderView` of the study renderer (its picture has the proportions of the photograph). */
    view(dist = 3) { return { yaw: o.yaw, pitch: o.pitch, roll: o.roll || 0, dist, target: cam.eye.map((v, i) => v - cam.dir[i] * dist), span: o.size[1] * dist / o.focal, aspect: o.size[0] / o.size[1] }; },
  };
}

/** The point nearest to several lines of sight: `sight` = [[photo, [px, py]], ...], one marked point on two or three pictures. */
export function meetAll(sight) {
  const A = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], b = [0, 0, 0];
  for (const [cam, p] of sight) {
    const { o, d } = cam.ray(...p), w = cam.focal ** 2;
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { const m = w * ((i === j ? 1 : 0) - d[i] * d[j]); A[i][j] += m; b[i] += m * o[j]; }
  }
  const det = (m) => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]), D = det(A);
  return [0, 1, 2].map((k) => det(A.map((r, i) => r.map((x, j) => (j === k ? b[i] : x)))) / D);
}

/** Where the marks lie on a head of the library's proportions, in the frame of the face (metres, her left = +x). */
const MARKS = { eyeL: [0.0318, 0.0034, 0.081], eyeR: [-0.0318, 0.0034, 0.081], nose: [0, -0.0385, 0.1155], mouthL: [0.0225, -0.0645, 0.083], mouthR: [-0.0225, -0.0645, 0.083], mouth: [0, -0.066, 0.0945], chin: [0, -0.118, 0.078], earL: [0.0745, -0.006, 0], earR: [-0.0745, -0.006, 0], browL: [0.032, 0.0235, 0.088], browR: [-0.032, 0.0235, 0.088], base: [0, -0.05, 0.0965] };

/**
 * The stand of a head and the measures of its face, from marks on one to three photographs. The seven numbers of the stand
 * (place, turn, size) are fitted to all marks together, then every mark is read back in the frame of the face: how far apart
 * the eyes, how low the mouth, how wide. Those are the numbers `visage({ high, eye: { gap }, mouth: { w } })` asks for (lib/visage.js).
 * @param {[object, Object<string, number[]>][]} sights `[[photo, { eyeL: [px, py], eyeR, nose, mouthL, mouthR, chin, ... }], ...]`, names as in MARKS,
 *   the first photograph the most frontal one
 * @returns {{ at: number[], R: number[], s: number, turn: number[], error: number, local: Object<string, number[]>, high: object, gap: number, mouth: number }}
 *   `turn` the yaw, pitch and roll in degrees, `error` in pixels of the first photograph
 */
export function headFrom(sights, start = { at: [0, 1.7, 0.1], turn: [0, 0, 0], s: 1 }) {
  let q = [...start.at, ...start.turn, start.s * 100];
  const RAD = Math.PI / 180, rot = (yaw, pitch, roll) => { const c = Math.cos, s = Math.sin, [a, b, g] = [yaw * RAD, pitch * RAD, roll * RAD], Y = [[c(a), 0, s(a)], [0, 1, 0], [-s(a), 0, c(a)]], X = [[1, 0, 0], [0, c(b), -s(b)], [0, s(b), c(b)]], Z = [[c(g), -s(g), 0], [s(g), c(g), 0], [0, 0, 1]], m = (A, B) => A.map((r) => [0, 1, 2].map((j) => r[0] * B[0][j] + r[1] * B[1][j] + r[2] * B[2][j])); return m(m(Y, X), Z).flat(); };
  const world = (v, p) => { const R = rot(v[3], v[4], v[5]), k = v[6] / 100; return [0, 1, 2].map((i) => v[i] + k * (R[i * 3] * p[0] + R[i * 3 + 1] * p[1] + R[i * 3 + 2] * p[2])); };
  const f0 = sights[0][0].focal, rest = (v) => { const out = []; for (const [cam, marks] of sights) for (const [name, p] of Object.entries(marks)) { const m = cam.project(world(v, MARKS[name])), w = f0 / cam.focal * (cam === sights[0][0] ? 1 : 0.5); out.push((m[0] - p[0]) * w, (m[1] - p[1]) * w); } return out; };
  let lambda = 1, e = rest(q), cost = e.reduce((a, b) => a + b * b, 0);
  const step = [0.002, 0.002, 0.002, 0.5, 0.5, 0.5, 0.5];
  for (let it = 0; it < 60; it++) {
    const J = step.map((h, k) => { const v = q.slice(); v[k] += h; const r = rest(v); return r.map((x, i) => (x - e[i])); });       // in units of a step
    const A = J.map((a, i) => J.map((b, j) => a.reduce((s, x, k) => s + x * b[k], 0) + (i === j ? lambda : 0))), b = J.map((a) => -a.reduce((s, x, k) => s + x * e[k], 0));
    for (let i = 0; i < 7; i++) { let m = i; for (let r = i + 1; r < 7; r++) if (Math.abs(A[r][i]) > Math.abs(A[m][i])) m = r; [A[i], A[m]] = [A[m], A[i]]; [b[i], b[m]] = [b[m], b[i]]; for (let r = i + 1; r < 7; r++) { const g = A[r][i] / A[i][i]; for (let c = i; c < 7; c++) A[r][c] -= g * A[i][c]; b[r] -= g * b[i]; } }
    const d = new Array(7); for (let i = 6; i >= 0; i--) { d[i] = b[i]; for (let c = i + 1; c < 7; c++) d[i] -= A[i][c] * d[c]; d[i] /= A[i][i]; }
    const v = q.map((x, k) => x + d[k] * step[k]), r = rest(v), c = r.reduce((a, x) => a + x * x, 0);
    if (c < cost) { q = v; e = r; cost = c; lambda = Math.max(0.01, lambda * 0.4); } else lambda *= 4;
  }
  const R = rot(q[3], q[4], q[5]), k = q[6] / 100, at = q.slice(0, 3), [cam, marks] = sights[0], local = {};
  // each mark back on the plane of its feature
  for (const [name, p] of Object.entries(marks)) {
    const { o, d } = cam.ray(...p), n = [R[2], R[5], R[8]], z = MARKS[name][2] * k, t = (z + [0, 1, 2].reduce((s, i) => s + n[i] * (at[i] - o[i]), 0)) / [0, 1, 2].reduce((s, i) => s + n[i] * d[i], 0), w = [0, 1, 2].map((i) => (o[i] + d[i] * t - at[i]) / k);
    local[name] = [0, 1].map((c) => +(R[c] * w[0] + R[3 + c] * w[1] + R[6 + c] * w[2]).toFixed(4));
  }
  const mean = (...n) => { const v = n.filter((x) => local[x]).map((x) => local[x]); return v.length ? v.reduce((a, b) => a + b[1], 0) / v.length : null; }, half = (a, b) => (local[a] && local[b] ? (local[a][0] - local[b][0]) / 2 : null);
  return { at, R, s: k, turn: q.slice(3, 6), error: Math.sqrt(cost / e.length), local, high: { brow: mean('browL', 'browR'), eye: mean('eyeL', 'eyeR'), nose: local.base ? local.base[1] : null, mouth: mean('mouthL', 'mouthR', 'mouth'), chin: local.chin ? local.chin[1] : null }, gap: half('eyeL', 'eyeR'), mouth: half('mouthL', 'mouthR') };
}
