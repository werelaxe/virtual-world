/**
 * The two kinds of prow on the shaft of a Rostral Column, green copper beaten over a frame, 1805-1810 (the copper of 1957). Six to a column:
 *
 * - `boar` (tiers 2 and 4, over the rivers): a hull round as a pot, sheathed in square plates; a rail with one merlon at the shaft; a forecastle that climbs into a
 *   broad strap rolled back over the deck in a volute; under the volute a beast with bared teeth and laid back ears; a ram that ends in three points like
 *   the hand of a crocodile; on either cheek a sea horse with a double coiled tail and above it a dolphin.
 * - `mask` (tier 3, over the river and the Exchange): a slimmer ship with strakes that run together under the stem; on the stem the head of an old sea god,
 *   whose beard goes down to the water line; two merlons and a taller, thinner volute.
 *
 * Photographs of Wikimedia Commons: u15 (both kinds, from below), n10 and u12's neighbours (the boar in profile). Measured from the shaft (3.8 m at tier 2).
 * One module, one part to a cast: scripts/monuments/cast.sh rostrum <recipe> <cell> --parts=boar.
 *
 * Frame: z = 0 the face of the shaft, +z out of it, x = 0 the stem, y = 0 the band under the rail. One unit of clay is 2.2 metres. The back is cut to a shaft
 * of 1.67 m radius, the narrowest it stands at.
 */
import { V, M3, sphere, ellipsoid, tube, spline, union, add, carve, elder } from './lib/river.js';
import { posed } from '../horse-tamers/lib/man.js';
import { waveLock } from '../garden-statues/lib/hair.js';

export const BOUNDS = [-0.72, -1.17, -0.5, 0.72, 0.92, 1.32];
export const CLOSED = true;
export const FINE = 1.0;
const cam = (yaw, pitch, y = -0.12, span = 2.2, z = 0.4) => ({ yaw, pitch, dist: 12, target: [0, y, z], span, aspect: 0.9 });
export const VIEWS = { front: cam(0, -30), side: cam(-72, -30), low: cam(42, -34), left: cam(90, 0), head: { yaw: 40, pitch: -20, dist: 6, target: [0, 0.2, 0.85], span: 0.75, aspect: 1 } };

const table = (rows) => (y) => { let i = 0; while (i < rows.length - 2 && y > rows[i + 1][0]) i++; const [a, b] = [rows[i], rows[i + 1]], t = Math.max(0, Math.min(1, (y - a[0]) / (b[0] - a[0]))), p = rows[Math.max(0, i - 1)], q = rows[Math.min(rows.length - 1, i + 2)], h = b[0] - a[0], ma = (b[1] - p[1]) / (b[0] - p[0] || 1) * h, mb = (q[1] - a[1]) / (q[0] - a[0] || 1) * h, u = t * t, w = u * t; return (2 * w - 3 * u + 1) * a[1] + (w - 2 * u + t) * ma + (3 * u - 2 * w) * b[1] + (w - u) * mb; };
const SHAFT = 0.76, DECK = 0.02;

const KINDS = {
  boar: {
    stem: table([[-1.14, 0.02], [-1.08, 0.2], [-0.95, 0.4], [-0.75, 0.58], [-0.5, 0.7], [-0.25, 0.755], [0, 0.765], [0.3, 0.75], [0.6, 0.72], [0.9, 0.7]]),
    beam: table([[-1.14, 0.03], [-1.08, 0.23], [-0.95, 0.415], [-0.75, 0.555], [-0.5, 0.64], [-0.25, 0.672], [0, 0.67], [0.2, 0.62], [0.35, 0.5], [0.6, 0.4], [0.9, 0.36]]), pow: 1.8,
    // the top of the wall along the ship: [z, height]
    top: table([[-0.5, 0.17], [0.03, 0.17], [0.0301, 0.05], [0.15, 0.05], [0.1501, 0.17], [0.4, 0.2], [0.5, 0.26], [0.58, 0.37], [0.64, 0.52], [0.8, 0.6]]),
    roll: [[0.775, -0.06], [0.79, 0.14], [0.77, 0.32], [0.735, 0.47], [0.72, 0.6], [0.67, 0.72], [0.575, 0.765], [0.485, 0.725], [0.45, 0.64], [0.49, 0.565], [0.565, 0.555], [0.605, 0.615], [0.575, 0.67], [0.53, 0.655]], disc: [0.555, 0.655, 0.105], half: 0.165, waist: 0.04,
  },
  mask: {
    stem: table([[-1.04, 0.03], [-0.98, 0.16], [-0.85, 0.32], [-0.6, 0.52], [-0.3, 0.68], [0, 0.765], [0.25, 0.79], [0.6, 0.79], [0.9, 0.78]]),
    beam: table([[-1.04, 0.03], [-0.98, 0.17], [-0.85, 0.32], [-0.6, 0.48], [-0.3, 0.585], [0, 0.62], [0.2, 0.6], [0.35, 0.47], [0.6, 0.36], [0.9, 0.3]]), pow: 1.5,
    top: table([[-0.5, 0.13], [-0.02, 0.13], [-0.0199, 0.04], [0.1, 0.04], [0.1001, 0.15], [0.26, 0.17], [0.2601, 0.06], [0.4, 0.07], [0.52, 0.15], [0.62, 0.32], [0.69, 0.52], [0.8, 0.6]]),
    roll: [[0.8, 0.1], [0.8, 0.3], [0.775, 0.48], [0.765, 0.62], [0.735, 0.735], [0.66, 0.785], [0.585, 0.745], [0.565, 0.67], [0.61, 0.615], [0.67, 0.64], [0.665, 0.69], [0.635, 0.69]], disc: [0.65, 0.69, 0.082], half: 0.135, waist: 0.045,
  },
};

/** The hull with its hollow forecastle. `plates` draws the sheathing. */
function hull(K, kind) {
  const { stem, beam, pow, top } = K;
  const g = (x, y, z) => { const a = Math.abs(x) / Math.max(0.012, beam(y)), b = Math.max(0, z) / Math.max(0.012, stem(y)); return Math.pow(Math.pow(a, pow) + Math.pow(b, pow) + 1e-9, 1 / pow) - 1; };
  const skin = (x, y, z) => { const e = 2e-3, d = g(x, y, z), l = Math.hypot(g(x + e, y, z) - d, g(x, y + e, z) - d, g(x, y, z + e) - d) / e; return d / Math.max(1.15, l); };
  const ridge = (d, w, h) => h * Math.max(0, 1 - (d / w) * (d / w));
  // a seam is a raised lap, the plates between them are a little hollow; the slim ship has eight strakes that run together at the stem
  const boar = (x, y, z) => { const u = Math.max(0, z) / Math.max(0.05, stem(y)); let h = 0; for (const s of [-0.34, -0.68, -0.93]) h = Math.max(h, ridge(y - s - 0.05 * u, 0.008, 0.006)); for (const s of [0.02, 0.4, 0.74]) h = Math.max(h, ridge((u - s) * stem(y), 0.007, 0.005)); return Math.max(h, y > 0.02 ? ridge(u - 0.32, 0.012, 0.006) : 0, ridge(x, 0.03, 0.02)); };
  const mask = (x, y, z) => { const s = (y - 0.02 - 0.4 * Math.max(0, z) ** 1.5) / (0.108 - 0.04 * Math.max(0, z)), f = s - Math.floor(s); return y > -0.02 ? 0 : Math.max(0.010 * (f < 0.1 ? 1 - f / 0.1 : (f - 0.1) / 0.9) - 0.004, ridge(x, 0.02, 0.022)); };
  const LOW = kind === 'boar' ? -1.105 : -1.0, raw = kind === 'boar' ? boar : mask, lap = (x, y, z) => raw(x, y, z) * Math.max(0, Math.min(1, (y - LOW - 0.03) / 0.09)), sheer = (z) => 0.06 * Math.max(0, z);
  const f = (x, y, z) => {
    const d = skin(x, y, z), r = Math.hypot(x, z + SHAFT), back = SHAFT - r, body = Math.max(d - lap(x, y, z), y - DECK), low = LOW - y;
    const wall = Math.max(Math.abs(d + 0.014) - 0.014, y - top(z), -0.03 - y);
    const rail = Math.hypot(Math.max(0, Math.abs(d - 0.004) - 0.012), Math.max(0, Math.abs(y - sheer(z)) - 0.022)) - 0.004, line = Math.max(Math.hypot(d, y - top(z) + 0.026) - 0.005, -0.03 - y);
    return Math.max(Math.min(body, wall, rail, line), back, low, -z - 0.48);
  };
  f.b = [-0.7, LOW - 0.01, -0.48, 0.7, 0.62, 0.82];
  return f;
}

/** The strap of the stem and its volute: a drawing in the plane of the keel, given a width; the edges stand up. */
function strap(K) {
  const P = spline(K.roll.map((p) => [p[0], p[1], 0]), 60), [cz, cy, cr] = K.disc, n = P.length;
  const f = (x, y, z) => {
    let best = 1e9, at = 0; for (let i = 0; i < n - 1; i++) { const a = P[i], b = P[i + 1], dz = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((z - a[0]) * dz + (y - a[1]) * dy) / (dz * dz + dy * dy || 1))), d = Math.hypot(z - a[0] - dz * t, y - a[1] - dy * t); if (d < best) { best = d; at = (i + t) / (n - 1); } }
    const w = K.half - K.waist * Math.sin(Math.min(1, at / 0.42) * Math.PI), q = Math.abs(x), edge = Math.max(0, 1 - Math.abs(q - w + 0.014) / 0.014);
    const band = Math.max(best - 0.019 - 0.009 * Math.sqrt(edge), q - w), disc = Math.max(Math.hypot(z - cz, y - cy) - cr, q - (K.half - 0.016));
    // the web that closes the side between the wall and the strap
    return Math.min(band, disc);
  };
  f.b = [-K.half - 0.01, -0.12, 0.4, K.half + 0.01, 0.84, 0.86];
  return f;
}

/** A place on the cheek of the hull: `u` along it (0 = the shaft, 1 = the stem), `y` its height. */
function cheek(K, q, out = 0) {
  return (u, y) => { const c = u * Math.PI / 2, s = K.stem(y), b = K.beam(y), p = 2 / K.pow, x = b * Math.pow(Math.max(0, Math.cos(c)), p), z = u < 0 ? u * s : s * Math.pow(Math.max(0, Math.sin(c)), p), n = V.norm([Math.pow(x / b, K.pow - 1) / b, 0.02, Math.pow(Math.max(0, z) / s, K.pow - 1) / s]); return [q * (x + n[0] * out), y, z + n[2] * out]; };
}

function seaHorse(K, q) {
  const S = cheek(K, q), T = (l, n = 14, o = 0) => tube(spline(l.map(([u, y, r]) => { const p = cheek(K, q, o)(u, y); return [...p, r]; }), n)), out = [];
  // tail: from the belly up into a coil, under it and away to a fin
  const coil = (cu, cy, r0, r1, a0, a1, w0, w1, n) => Array.from({ length: n }, (_, i) => { const t = i / (n - 1), a = a0 + (a1 - a0) * t, r = r0 + (r1 - r0) * t; return [cu - Math.cos(a) * r * 0.92, cy + Math.sin(a) * r, w0 + (w1 - w0) * t]; });
  let f = T([[0.52, -0.16, 0.04], [0.535, -0.24, 0.056], [0.535, -0.33, 0.074], [0.52, -0.42, 0.08], [0.46, -0.5, 0.074], [0.38, -0.53, 0.064], [0.31, -0.5, 0.054], [0.275, -0.44, 0.045]], 26);
  f = add(f, [[T([[0.31, -0.5, 0.054], [0.24, -0.46, 0.05], [0.235, -0.36, 0.044], [0.3, -0.3, 0.038], [0.37, -0.33, 0.033], [0.375, -0.4, 0.028], [0.32, -0.425, 0.022], [0.295, -0.385, 0.014]], 30, 0.008), 0.004],
    [T([[0.245, -0.36, 0.036], [0.2, -0.3, 0.03], [0.17, -0.32, 0.027], [0.135, -0.3, 0.024], [0.125, -0.24, 0.02], [0.16, -0.22, 0.017], [0.175, -0.255, 0.011]], 26, 0.006), 0.005],
    ...[-1, -0.4, 0.2, 0.8].map((i) => [T([[0.13, -0.235, 0.014], [0.105 - i * 0.012, -0.185 + i * 0.012, 0.016], [0.07 - i * 0.03, -0.14 + i * 0.03, 0.007]], 8), 0.004]),
    // the head: cheek, muzzle, ear, the mane
    [T([[0.535, -0.13, 0.043], [0.6, -0.15, 0.036], [0.66, -0.185, 0.026], [0.69, -0.2, 0.0235]], 12, 0.004), 0.012], [sphere(S(0.545, -0.15), 0.046), 0.012], [T([[0.525, -0.09, 0.014], [0.52, -0.055, 0.011], [0.522, -0.03, 0.005]], 6, 0.012), 0.004], [T([[0.575, -0.09, 0.012], [0.577, -0.055, 0.004]], 5, 0.01), 0.004],
    ...[0, 1, 2, 3, 4].map((i) => [T([[0.51 - i * 0.004, -0.09 - i * 0.05, 0.014], [0.475 - i * 0.006, -0.1 - i * 0.05, 0.015], [0.45 - i * 0.004, -0.13 - i * 0.05, 0.006]], 8, 0.006), 0.005]),
    // forelegs with webbed hands
    [T([[0.57, -0.36, 0.044], [0.65, -0.335, 0.034], [0.72, -0.355, 0.025], [0.755, -0.35, 0.02]], 12, 0.006), 0.012],
    ...[-1.5, -0.5, 0.5, 1.5].map((i) => [T([[0.755, -0.35, 0.012], [0.79, -0.352 - i * 0.013, 0.011], [0.82, -0.36 - i * 0.025, 0.0055]], 6, 0.004), 0.003]),
    [T([[0.56, -0.43, 0.044], [0.63, -0.43, 0.032], [0.68, -0.46, 0.022]], 10), 0.012]]);
  return carve(f, [[sphere(V.mad(S(0.6, -0.125), [q, 0, 0.6], 0.036), 0.009), 0.003], [T([[0.63, -0.205, 0.004], [0.68, -0.222, 0.005]], 5, 0.026), 0.002]]);
}
function dolphin(K, q) {
  const T = (l, n = 14, o = 0.002) => tube(spline(l.map(([u, y, r]) => [...cheek(K, q, o)(u, y), r]), n));
  return union(0.005, T([[0.4, 0.1, 0.012], [0.43, 0.105, 0.024], [0.48, 0.11, 0.034], [0.545, 0.112, 0.034], [0.6, 0.135, 0.028], [0.63, 0.18, 0.02], [0.6, 0.215, 0.015], [0.565, 0.195, 0.011], [0.585, 0.17, 0.007]], 30), T([[0.39, 0.09, 0.012], [0.35, 0.088, 0.01], [0.33, 0.075, 0.006]], 8), T([[0.4, 0.112, 0.01], [0.36, 0.118, 0.009]], 5), T([[0.5, 0.14, 0.013], [0.48, 0.17, 0.006]], 5), ...[0, 1, 2].map((i) => T([[0.52 + i * 0.03, 0.09 + i * 0.006, 0.012], [0.53 + i * 0.03, 0.06 + i * 0.008, 0.007]], 5)));
}

/** The beast under the volute: thick neck in a collar, bared teeth, nostrils like knobs, ears laid back. */
function beast() {
  const T = (l, n = 14) => tube(spline(l, n)), O = [0, 0.2, 0.85], R = M3.rotX(-6), big = 1.2, P = (x, y, z) => V.add(O, M3.apply(R, [x * big, y * big, z * big])), L = (l, n) => T(l.map(([x, y, z, r]) => [...P(x, y, z), r * big]), n), E = (p, r, m) => ellipsoid(P(...p), r.map((v) => v * big), m ? M3.mul(R, m) : R);
  let f = add(T([[0, -0.0, 0.64, 0.165], [0, 0.08, 0.75, 0.155], [0, 0.18, 0.84, 0.128]]), [[E([0, 0.022, 0.015], [0.086, 0.078, 0.1]), 0.03], [E([0, 0.03, 0.12], [0.056, 0.04, 0.12]), 0.024], [E([0, 0.036, 0.215], [0.046, 0.034, 0.036]), 0.014], [E([0, -0.055, 0.1], [0.05, 0.026, 0.115], M3.rotX(12)), 0.016],
    ...[1, -1].flatMap((q) => [[sphere(P(q * 0.026, 0.062, 0.228), 0.0186), 0.006], [L([[q * 0.03, 0.09, 0.09, 0.01], [q * 0.05, 0.092, 0.06, 0.017], [q * 0.074, 0.078, 0.03, 0.014]]), 0.006], [E([q * 0.055, 0.064, 0.066], [0.017, 0.015, 0.019]), 0.004], [L([[q * 0.072, 0.068, -0.01, 0.024], [q * 0.1, 0.1, -0.05, 0.022], [q * 0.112, 0.12, -0.1, 0.006]]), 0.008],
      [E([q * 0.062, -0.02, 0.0], [0.03, 0.05, 0.055]), 0.02], [L([[q * 0.02, 0.07, 0.2, 0.006], [q * 0.028, 0.072, 0.14, 0.008], [q * 0.03, 0.08, 0.1, 0.007]]), 0.006]]),
    // two rolls of the collar
    ...[0, 1].map((i) => [T(Array.from({ length: 15 }, (_, j) => { const a = (j / 14) * 2 * Math.PI, r = [0.166, 0.15][i]; return [Math.sin(a) * r, [0.055, 0.125][i] + Math.cos(a) * r * 0.86, [0.725, 0.79][i] - Math.cos(a) * r * 0.5, 0.018]; }), 40), 0.006])]);
  // the mouth is a gap between the jaws, with the corners drawn up
  f = carve(f, [[L([[0, -0.03, 0.075, 0.018], [0, -0.024, 0.14, 0.032], [0, -0.026, 0.21, 0.036], [0, -0.024, 0.28, 0.03]]), 0.006], ...[1, -1].map((q) => [L([[q * 0.03, -0.026, 0.09, 0.012], [q * 0.05, -0.022, 0.13, 0.021], [q * 0.05, -0.024, 0.24, 0.026]]), 0.006]), ...[1, -1].map((q) => [sphere(P(q * 0.03, 0.062, 0.244), 0.0084), 0.003])]);
  const teeth = []; for (const q of [1, -1]) for (let i = 0; i < 6; i++) { const z = 0.105 + i * 0.023, x = q * (0.045 - 0.0012 * i * i * 0.5), k = i === 5 ? 1.7 : 1; teeth.push(L([[x, 0.012, z, 0.0095], [x, -0.003, z, 0.0085], [x * 0.98, 0.012 - 0.03 * k, z + 0.002, 0.0025]], 6)); teeth.push(L([[x * 0.96, -0.062 + 0.012 * (i / 5), z + 0.01, 0.0095], [x * 0.96, -0.047 + 0.012 * (i / 5), z + 0.01, 0.0085], [x * 0.95, -0.036 + 0.016 * k + 0.008 * (i / 5), z + 0.012, 0.0025]], 6)); }
  teeth.push(...[-0.018, 0, 0.018].flatMap((x) => [L([[x, 0.012, 0.236, 0.0085], [x, -0.012, 0.238, 0.003]], 4), L([[x, -0.046, 0.204, 0.0085], [x, -0.024, 0.207, 0.003]], 4)]));
  return add(f, teeth.map((t) => [t, 0.002]));
}

/** The ram: a blade with three ribs that spread to three points. */
function ram() {
  const poly = spline([[0.6, -0.02], [0.78, -0.055], [0.92, -0.035], [1.04, 0.035], [1.13, 0.14]].map((p) => [...p, 0]), 14).concat(spline([[1.13, 0.14], [1.165, 0.04], [1.262, -0.045]].map((p) => [...p, 0]), 7).slice(1), spline([[1.262, -0.045], [1.2, -0.16], [1.212, -0.305]].map((p) => [...p, 0]), 7).slice(1), spline([[1.212, -0.305], [1.05, -0.3], [0.9, -0.38], [0.76, -0.54], [0.6, -0.72]].map((p) => [...p, 0]), 14).slice(1)), n = poly.length;
  const ribs = [[[0.6, -0.06], [0.8, -0.085], [0.95, -0.055], [1.05, 0.01], [1.13, 0.135]], [[0.6, -0.26], [0.8, -0.2], [1.0, -0.12], [1.255, -0.045]], [[0.6, -0.62], [0.76, -0.47], [0.9, -0.34], [1.05, -0.275], [1.205, -0.3]]].map((r) => spline(r.map((p) => [...p, 0]), 18));
  const seg = (a, b, z, y) => { const dz = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((z - a[0]) * dz + (y - a[1]) * dy) / (dz * dz + dy * dy || 1))); return Math.hypot(z - a[0] - dz * t, y - a[1] - dy * t); };
  const f = (x, y, z) => {
    let d = 1e9, inside = false; for (let i = 0, j = n - 1; i < n; j = i++) { const a = poly[i], b = poly[j]; d = Math.min(d, seg(a, b, z, y)); if ((a[1] > y) !== (b[1] > y) && z < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) inside = !inside; }
    let r = 1e9; for (const l of ribs) for (let i = 0; i < l.length - 1; i++) r = Math.min(r, seg(l[i], l[i + 1], z, y));
    const t = Math.max(0, Math.min(1, (z - 0.72) / 0.5)), tip = Math.min(1, Math.min(Math.hypot(z - 1.13, y - 0.14), Math.hypot(z - 1.262, y + 0.045), Math.hypot(z - 1.212, y + 0.305)) / 0.16 + 0.12) ** 0.8, w = (0.03 + (0.085 - 0.03 * t) * Math.max(0, 1 - r / (0.085 + 0.02 * t)) ** 0.8) * tip;
    return Math.max(inside ? -d : d, (Math.abs(x) - w) * 0.6);
  };
  f.b = [-0.13, -0.73, 0.59, 0.13, 0.15, 1.28];
  return f;
}

/** The old man of the sea on the stem of the slim ship: his beard runs down the stem in long waves, his hair back along the rail. */
function seaGod() {
  const at = [0, 0.1, 0.855], R = M3.rotX(9), s = 1.34, D = (p) => V.add(at, M3.apply(R, V.mul(p, s))), locks = [];
  const put = (f) => posed(f, R, at, s);
  const face = put(elder({ high: { crown: 0.122, brow: 0.0215, eye: 0.004, nose: -0.045, mouth: -0.069, chin: -0.112 }, brow: { edge: 1, arch: 0.004, deep: 0.017, out: 0.008 }, nose: { root: 0.017, tip: 0.03, bridge: 0.009, ball: 0.0115, wings: 0.0195 }, gape: 0.005,
    eye: { gap: 0.0315, w: 0.019, open: 0.0155, lid: 0.0066, fold: 0.0058, ball: 0.0032, deep: 1.5 } }));
  const L = (q, r, o) => locks.push(waveLock(q.map((p, i) => [...D(p), r * s * [0.7, 1, 1.15, 1.1, 0.9, 0.3][Math.round(i * 5 / (q.length - 1))]]), (p) => V.norm(V.sub(p, D([0, -0.02, -0.02]))), { strands: 3, wave: 0.75, waves: 2.4, wind: 0.45, k: 0.004, thin: 0.6, ...o }));
  for (const q of [1, -1]) {
    // the hair: thick waves off the brow, back over the temples
    [[0.012, 0.115, 0.066, 0.05, 0.12, 0.05], [0.03, 0.092, 0.076, 0.082, 0.085, 0.036], [0.05, 0.062, 0.072, 0.1, 0.045, 0.022], [0.064, 0.028, 0.06, 0.108, 0.004, 0.004]].forEach(([x, y, z, x1, y1, z1], i) => L([[q * x, y, z], [q * (x + x1) / 2, (y + y1) / 2 + 0.014, (z + z1) / 2 + 0.018], [q * x1, y1, z1], [q * (x1 + 0.014), y1 - 0.03, z1 - 0.03], [q * (x1 + 0.006), y1 - 0.055, z1 - 0.07]], 0.021, { phase: i * 1.7 + q }));
    // moustache and beard
    L([[q * 0.004, -0.056, 0.102], [q * 0.024, -0.064, 0.099], [q * 0.042, -0.082, 0.084], [q * 0.05, -0.106, 0.072], [q * 0.046, -0.13, 0.066]], 0.0125, { phase: q });
    [[0.066, -0.012, 0.05, 0.088, 0.13], [0.06, -0.045, 0.06, 0.076, 0.18], [0.046, -0.07, 0.07, 0.06, 0.225], [0.03, -0.09, 0.08, 0.04, 0.265], [0.012, -0.09, 0.088, 0.016, 0.3]].forEach(([x, y, z, x1, len], i) => L([0, 0.2, 0.45, 0.7, 0.88, 1].map((t) => { const yy = y - len * t; return [q * (x + (x1 - x) * Math.sin(t * Math.PI * 0.6) - 0.02 * t * t * (i < 3 ? 1.4 : 0.3)), yy, z + 0.018 * Math.sin(t * Math.PI) - 0.62 * Math.max(0, t - 0.2) * len - (i < 3 ? 0.05 * t : 0)]; }), 0.0205, { phase: i * 1.9 + q, waves: 2 + len * 5 }));
  }
  L([[0, -0.085, 0.092], [0.004, -0.14, 0.094], [-0.004, -0.2, 0.076], [0.004, -0.265, 0.04], [0, -0.325, -0.004], [0, -0.375, -0.042]], 0.021, { waves: 3.5 });
  const skull = put(ellipsoid([0, 0.03, -0.02], [0.092, 0.1, 0.09]));
  return add(face, [[skull, 0.01], ...locks.map((l) => [l, 0.005])]);
}

export function build(params = {}) {
  const P = params.parts || ['boar'], kind = P.includes('mask') ? 'mask' : 'boar', K = KINDS[kind], list = [[strap(K), 0.012]];
  if (kind === 'boar') { list.push([beast(), 0.012], [ram(), 0.012]); for (const q of [1, -1]) list.push([seaHorse(K, q), 0.004], [dolphin(K, q), 0.003]); }
  else list.push([seaGod(), 0.012]);
  return add(hull(K, kind), list);
}
