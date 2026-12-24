/**
 * The lowest prow of a Rostral Column with its figurehead: a siren with the wings of a bat, dark green copper, 1805-1810. Four of them, two to a column, out of
 * the sides of the granite pedestal that have no river before them.
 *
 * What makes her: she leans out over the stem with straight arms and lays her hands on the rail behind her; long wet hair to the breasts, a calm half smile; a
 * sash round the hips, and below it two scaled tails that wind about each other down the stem and end in a tassel of fins. The hull is clinker built, its rail
 * cut like a battlement by round bites. The wings go back and up, three fingers to each, the skin between them slack.
 *
 * Photographs of Wikimedia Commons: from the front (s4), from the side (n10, u11). Measures from the corners of the pedestal.
 *
 * Frame: z = 0 the face of the pedestal, +z out of it, x = 0 the stem, y = 0 the slab under the pedestal. One unit of clay is 2.2 metres.
 */
import { V, M3, sphere, ellipsoid, tube, spline, union, add, carve, displace, move, face as visage } from './lib/river.js';
import { posed } from '../horse-tamers/lib/man.js';
import { waveLock } from '../garden-statues/lib/hair.js';

export const BOUNDS = [-0.52, 0.44, -0.012, 0.52, 2.0, 1.08];
export const CLOSED = true;
export const FINE = 0.95;
const cam = (yaw, pitch, y = 1.22, span = 1.75, z = 0.5) => ({ yaw, pitch, dist: 9, target: [0, y, z], span, aspect: 0.8 });
export const VIEWS = { front: cam(4, -14), side: cam(-68, -14), left: cam(90, 0), below: cam(-35, -30), face: { yaw: 12, pitch: 0, dist: 5, target: [0, 1.82, 0.85], span: 0.5, aspect: 0.9 } };

const table = (rows) => (y) => { let i = 0; while (i < rows.length - 2 && y > rows[i + 1][0]) i++; const [a, b] = [rows[i], rows[i + 1]], t = Math.max(0, Math.min(1, (y - a[0]) / (b[0] - a[0]))), p = rows[Math.max(0, i - 1)], q = rows[Math.min(rows.length - 1, i + 2)], h = b[0] - a[0], ma = (b[1] - p[1]) / (b[0] - p[0] || 1) * h, mb = (q[1] - a[1]) / (q[0] - a[0] || 1) * h, u = t * t, w = u * t; return (2 * w - 3 * u + 1) * a[1] + (w - 2 * u + t) * ma + (3 * u - 2 * w) * b[1] + (w - u) * mb; };
/** How far the stem stands out, and half the beam at the pedestal, by height. */
const STEM = table([[0.46, 0.03], [0.5, 0.17], [0.56, 0.33], [0.66, 0.5], [0.8, 0.65], [0.95, 0.745], [1.1, 0.79], [1.3, 0.81], [1.6, 0.81]]);
const BEAM = table([[0.46, 0.03], [0.5, 0.12], [0.56, 0.2], [0.66, 0.29], [0.8, 0.372], [0.95, 0.43], [1.1, 0.462], [1.3, 0.475], [1.6, 0.475]]);
const POW = 1.55;

function hull() {
  const g = (x, y, z) => { const a = Math.abs(x) / Math.max(0.012, BEAM(y)), b = Math.max(0, z) / Math.max(0.012, STEM(y)); return Math.pow(Math.pow(a, POW) + Math.pow(b, POW) + 1e-9, 1 / POW) - 1; };
  const skin = (x, y, z) => { const e = 2e-3, d = g(x, y, z), l = Math.hypot(g(x + e, y, z) - d, g(x, y + e, z) - d, g(x, y, z + e) - d) / e; return d / Math.max(1.2, l); };
  // nine strakes that lap over one another and drop towards the stem
  const lap = (y, z) => { const s = (y - 0.2 * z * z + 0.02) / 0.088, u = s - Math.floor(s); return y > 1.26 ? 0 : 0.0085 * (u < 0.1 ? 1 - u / 0.1 : (u - 0.1) / 0.9) - 0.004; };
  const RAIL = 1.29, top = (z) => 1.47 + 0.11 * Math.max(0, Math.min(1, (z - 0.62) / 0.16));
  const f = (x, y, z) => {
    const d = skin(x, y, z), back = -z - 0.01, body = Math.max(d - lap(y, z), y - RAIL + 0.03, 0.46 - y);
    let wall = Math.max(Math.abs(d + 0.013) - 0.013, y - top(z), RAIL - 0.06 - y);
    for (const [c, h, r] of [[0.235, 1.475, 0.078], [0.575, 1.49, 0.1]]) wall = Math.max(wall, r - Math.hypot(z - c, y - h));
    const rail = Math.hypot(Math.max(0, Math.abs(d - 0.004) - 0.011), Math.max(0, Math.abs(y - RAIL) - 0.02)) - 0.004, line = Math.hypot(d, y - top(z) + 0.022) - 0.004;
    return Math.max(Math.min(body, wall, rail, Math.max(line, ...[[0.235, 1.475, 0.078], [0.575, 1.49, 0.1]].map(([c, h, r]) => r + 0.012 - Math.hypot(z - c, y - h)))), back);
  };
  f.b = [-0.51, 0.45, -0.012, 0.51, 1.62, 0.84];
  // the ribs that run together under the tassel
  return add(f, [-2, -1, 0, 1, 2].map((i) => [tube(spline([0.8, 0.72, 0.64, 0.57, 0.52].map((y, j) => { const a = i * (0.1 + 0.11 * j), b = STEM(y), w = BEAM(y), x = Math.sin(a) * w, z = b * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(x) / w, POW)), 1 / POW); return [x, y, z, 0.007]; }), 10)), 0.006]));
}

const HEAD = { at: [0, 1.862, 0.868], R: M3.mul(M3.rotX(7), M3.rotY(0)), s: 0.93 };

function head() {
  const { at, R, s } = HEAD, put = (f) => posed(f, R, at, s), D = (p) => V.add(at, M3.apply(R, V.mul(p, s)));
  const face = put(visage('maiden', { high: { crown: 0.12, brow: 0.0225, eye: 0.004, nose: -0.041, mouth: -0.0605, chin: -0.102 }, wide: { temple: 0.067, bone: 0.0655, jaw: 0.055, chin: 0.041 }, square: 2.15, cheek: 0.004,
    eye: { gap: 0.0325, w: 0.0172, open: 0.0148, lid: 0.0052, fold: 0.0042, ball: 0.0024, deep: 1.1 }, brow: { edge: 1.0, arch: 0.0058, deep: 0.0142, out: 0.0032 }, nose: { root: 0.0158, tip: 0.0222, bridge: 0.0058, ball: 0.0084, wings: 0.0158 }, mouth: { w: 0.0222, upper: 0.0055, lower: 0.0085, full: 0.0024, bow: 0.0012, smile: 0.003, part: 0.0022 } }));
  const cap = put(add(ellipsoid([0, 0.04, -0.022], [0.079, 0.094, 0.1]), [[ellipsoid([0, -0.05, -0.062], [0.066, 0.1, 0.05]), 0.03]])), locks = [];
  const L = (q, r, o) => locks.push(waveLock(q.map((p, i) => [...D(p), r * s * [0.6, 1, 1.12, 1.05, 0.9, 0.45][Math.round(i * 5 / (q.length - 1))]]), (p) => V.norm(V.sub(p, D([0, 0.0, -0.05]))), { strands: 3, wave: 0.45, waves: 2.2, wind: 0.5, k: 0.004, thin: 0.6, ...o }));
  for (const q of [1, -1]) {
    // parted in the middle, over the temples, down before the shoulders to the breasts
    L([[q * 0.004, 0.128, 0.03], [q * 0.034, 0.106, 0.058], [q * 0.062, 0.062, 0.056], [q * 0.074, 0.012, 0.036], [q * 0.079, -0.05, 0.022], [q * 0.082, -0.11, 0.024], [q * 0.079, -0.16, 0.05], [q * 0.07, -0.2, 0.058]], 0.0155, { phase: q });
    L([[q * 0.004, 0.132, 0.008], [q * 0.044, 0.11, 0.03], [q * 0.074, 0.062, 0.03], [q * 0.086, 0.004, 0.01], [q * 0.092, -0.06, -0.004], [q * 0.1, -0.12, 0.0], [q * 0.1, -0.17, 0.026], [q * 0.092, -0.21, 0.036]], 0.0165, { phase: 2 + q });
    L([[q * 0.006, 0.133, -0.02], [q * 0.052, 0.108, -0.004], [q * 0.082, 0.056, -0.004], [q * 0.095, -0.006, -0.022], [q * 0.104, -0.07, -0.034], [q * 0.114, -0.13, -0.034], [q * 0.118, -0.175, -0.014]], 0.0175, { phase: 4 - q });
    for (let i = 0; i < 3; i++) L([[q * 0.006, 0.13 - 0.012 * i, -0.05 - 0.03 * i], [q * (0.052 - 0.008 * i), 0.1 - 0.012 * i, -0.044 - 0.028 * i], [q * (0.084 - 0.02 * i), 0.04, -0.046 - 0.026 * i], [q * (0.092 - 0.028 * i), -0.03, -0.062 - 0.022 * i], [q * (0.098 - 0.03 * i), -0.1, -0.07 - 0.02 * i], [q * (0.1 - 0.03 * i), -0.17, -0.07 - 0.02 * i]], 0.019, { phase: i * 2.1 + q });
  }
  return add(face, [[cap, 0.004], ...locks.map((l) => [l, 0.004])]);
}

function body() {
  const E = (p, r, k = 0.03, m) => [ellipsoid(p, r, m), k], T = (l, n = 12) => tube(spline(l, n)), out = [];
  let f = add(ellipsoid([0, 1.63, 0.812], [0.112, 0.1, 0.075]), [E([0, 1.71, 0.79], [0.135, 0.045, 0.055], 0.05), E([0, 1.52, 0.815], [0.092, 0.1, 0.064], 0.06), E([0, 1.4, 0.81], [0.118, 0.095, 0.082], 0.06), [T([[0, 1.69, 0.8, 0.055], [0, 1.76, 0.826, 0.045], [0, 1.82, 0.846, 0.047]]), 0.03],
    ...[1, -1].flatMap((q) => [[ellipsoid([q * 0.052, 1.647, 0.873], [0.041, 0.042, 0.042]), 0.014], [sphere([q * 0.056, 1.65, 0.9155], 0.0075), 0.006], [T([[q * 0.012, 1.735, 0.853, 0.006], [q * 0.07, 1.735, 0.848, 0.007], [q * 0.13, 1.74, 0.81, 0.008]]), 0.016]]) ]);
  f = carve(f, [[T([[0, 1.6, 0.89, 0.006], [0, 1.53, 0.883, 0.006], [0, 1.47, 0.892, 0.004]]), 0.02], [sphere([0, 1.46, 0.899], 0.007), 0.006]]);
  // the arms go straight down and back, the hands lie on the rail
  for (const q of [1, -1]) {
    const a = [[q * 0.136, 1.718, 0.79, 0.047], [q * 0.158, 1.66, 0.776, 0.045], [q * 0.176, 1.58, 0.756, 0.038], [q * 0.19, 1.52, 0.738, 0.0345], [q * 0.206, 1.45, 0.712, 0.036], [q * 0.224, 1.37, 0.68, 0.025], [q * 0.23, 1.35, 0.672, 0.024]];
    out.push([T(a, 22), 0.02], [ellipsoid([q * 0.146, 1.7, 0.785], [0.048, 0.056, 0.05]), 0.02], [ellipsoid([q * 0.24, 1.325, 0.662], [0.02, 0.036, 0.033], M3.euler(22, 0, 14 * q)), 0.014]);
    [0, 1, 2, 3].forEach((i) => { const z = 0.692 - i * 0.0205, l = [0.9, 1, 0.98, 0.8][i]; out.push([T([[q * 0.25, 1.315, z, 0.0115], [q * 0.268, 1.315 - 0.026 * l, z - 0.004, 0.0108], [q * 0.277, 1.315 - 0.055 * l, z - 0.01, 0.0098], [q * 0.279, 1.315 - 0.078 * l, z - 0.013, 0.0076]]), 0.004]); });
    out.push([T([[q * 0.226, 1.34, 0.69, 0.013], [q * 0.236, 1.318, 0.716, 0.0115], [q * 0.25, 1.296, 0.726, 0.0085]]), 0.007]);
  }
  // the hips go over into two tails wound about each other
  const fish = [E([0, 1.33, 0.815], [0.112, 0.1, 0.085], 0.04)], N = 30, tail = (e) => T(Array.from({ length: N }, (_, i) => { const t = i / (N - 1), y = 1.31 - 0.45 * t, a = e * Math.PI + 1.0 + t * 2.25 * 2 * Math.PI, w = 0.05 * (1 - 0.5 * t) * Math.min(1, t * 5 + 0.5), n = STEM(y) + 0.03 - 0.008 * t; return [Math.sin(a) * w, y, n + Math.cos(a) * w * 0.55, 0.062 * (1 - 0.6 * t)]; }), 60);
  let scaled = union(0.008, fish[0][0], tail(0), tail(1));
  scaled = displace(scaled, (x, y, z) => { const u = Math.atan2(x, z - STEM(Math.max(0.6, y)) + 0.09) * 5.2 + y * 6, v = (y - 0.35 * x * Math.sin(y * 31)) / 0.0235, r = Math.floor(v), fu = u + (r & 1) * 0.5, c = fu - Math.floor(fu) - 0.5, d = v - r; return 0.0065 * (Math.hypot(c * 1.5, d) - 0.62); }, 0.0065, 0.024);
  out.push([scaled, 0.012]);
  // the tassel of fins
  const tz = STEM(0.85) + 0.025; for (let i = -3; i <= 3; i++) out.push([T([[i * 0.006, 0.862, tz, 0.012], [i * 0.017, 0.838, tz + 0.012, 0.013], [i * 0.023, 0.812, tz - 0.002, 0.01], [i * 0.022, 0.8, tz - 0.022, 0.005]]), 0.003]);
  // the sash
  for (const [y0, y1, d, r] of [[1.445, 1.385, 0.02, 0.013], [1.43, 1.36, 0.032, 0.0145], [1.41, 1.335, 0.043, 0.014], [1.39, 1.312, 0.052, 0.0135], [1.368, 1.29, 0.055, 0.0115]]) out.push([T([[-0.1, y1 + 0.075, 0.71, r * 0.7], [-0.13, y1 + 0.055, 0.785, r * 0.9], [-0.1, y1 + 0.03, 0.87, r], [-0.03, y1 - d * 0.55, 0.905, r * 1.1], [0.05, (y0 + y1) / 2 - d * 0.3, 0.9, r], [0.108, y0, 0.858, r * 0.9], [0.13, y0 + 0.015, 0.78, r * 0.85], [0.1, y0 + 0.02, 0.71, r * 0.7]], 26), 0.007]);
  return add(f, out);
}

/** The wings: an arm with a knob at its end, three fingers from the shoulder and the slack skin between them. */
function wing(q) {
  const S0 = [q * 0.085, 1.735, 0.74], TIP = [q * 0.435, 1.862, 0.33], T = (l, n = 14) => tube(spline(l, n)), rib = (l) => T(l.map(([x, y, z, r]) => [q * x, y, z, r]));
  const edge = [[0.435, 1.862, 0.33], [0.4, 1.79, 0.36], [0.345, 1.7, 0.42], [0.275, 1.625, 0.5], [0.19, 1.58, 0.585], [0.1, 1.6, 0.68]].map(([x, y, z]) => [q * x, y, z]);
  // skin: triangles from the shoulder to the edge, scalloped between the fingers, drawn as a thin sheet that sags
  const P = (u, v) => { const n = edge.length - 1, s = Math.min(n - 1e-6, u * n), i = Math.floor(s), t = s - i, e = V.lerp(edge[i], edge[i + 1], t), bite = 0.16 * Math.sin(Math.PI * t), p = V.lerp(S0, e, v * (1 - bite * v)); return V.mad(p, [q * 0.35, -0.2, -0.75], -0.018 * Math.sin(Math.PI * t) * v); }, bits = [];
  const nu = 40, nv = 14; for (let i = 0; i < nu; i++) { const l = []; for (let j = 0; j <= nv; j++) l.push([...P((i + 0.5) / nu, j / nv), 0.0085]); bits.push(tube(l)); }
  return add(union(0.004, ...bits), [[rib([[0.085, 1.735, 0.75, 0.022], [0.2, 1.8, 0.62, 0.018], [0.32, 1.845, 0.47, 0.014], [0.435, 1.864, 0.33, 0.011]]), 0.006], [ellipsoid(V.add(TIP, [0, 0.004, -0.008]), [0.016, 0.018, 0.016]), 0.006],
    ...[[0.4, 1.79, 0.36], [0.345, 1.7, 0.42], [0.275, 1.625, 0.5], [0.19, 1.58, 0.585]].map(([x, y, z]) => [rib([[0.09, 1.732, 0.742, 0.013], [0.09 + (x - 0.09) * 0.5, 1.732 + (y - 1.732) * 0.5 + 0.012, 0.742 + (z - 0.742) * 0.5, 0.0105], [x, y, z, 0.007]]), 0.004]),
    // the stay from the rail
    [rib([[0.3, 1.735, 0.47, 0.006], [0.29, 1.3, 0.47, 0.006]]), 0.002]]);
}

export function build(params = {}) {
  const has = (p) => !params.parts || params.parts.includes(p) || params.parts.includes('all'), list = [];
  if (has('hull')) list.push([hull(), 0]);
  if (has('body')) list.push([body(), 0.006]);
  if (has('head')) list.push([head(), 0.008]);
  if (has('wings')) list.push([wing(1), 0.006], [wing(-1), 0.006]);
  return add(list[0][0], list.slice(1));
}
