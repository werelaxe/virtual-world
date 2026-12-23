/**
 * A draped woman in clay for sheet copper: Glory, Victory, the geniuses of an attic, a Muse in a niche. The nude is put together from
 * the parts of the garden statues (scripts/garden-statues/lib), the dress is built in layers: a bodice that lies on the breast with
 * folds running out from the shoulder pins, the skirt and what falls over the girdle as pleated tubes through which the leg presses.
 *
 * Frame: metres of a figure 1.87 m tall, y = 0 under the soles, +z the way she faces, +x her left.
 */
import { mark } from './keep.js';
import { V, M3, sphere, ellipsoid as egg, cone, torus, box, union, add, carve, move, scale, intersect, offset, spline, hash, noise3, smoothstep } from '../../horse-tamers/lib/sdf.js';
import { foot, hand, limb } from '../../garden-statues/lib/anatomy.js';
import { trunk, leg, arm, frame, shoulders, breast, wide } from '../../garden-statues/lib/body.js';
import { face, ear } from '../../garden-statues/lib/face.js';
import { waveLock, comb } from '../../garden-statues/lib/hair.js';

/** An ellipsoid that never claims to be deeper than it is thick: a thin blade is not lost between coarse samples. */
export function ellipsoid(c, r, R = null) {
  const e = egg(c, r, R), m = -Math.min(r[0], r[1], r[2]), g = (x, y, z) => { const v = e(x, y, z); return v < m ? m : v; };
  g.b = e.b; g.slack = 0;
  return g;
}
const D = Math.PI / 180, both = (fn) => [fn(1), fn(-1)];
export const TALL = 1.87;

/* --------------------------------------------------------------------------------------------- cloth */

/**
 * Pleats of a hanging cloth as a height over it, for `skirt`: `n` folds round the figure, `amp` metres high at the hem and `from` of
 * that at the top, no two alike; their crests are round, the creases between them keen. `drift(theta, v)` turns them (radians).
 */
export function pleats({ n = 20, amp = 0.03, from = 0.35, seed = 1, warp = 0.3, crest = 1.7, drift = null, split = 0.3, mask = null, wander = 0.12 } = {}) {
  const f = (th, v) => {
    const a = th + (drift ? drift(th, v) : 0), q = (a / 6.2832 + 1.5) * n + warp * Math.sin(a * 3 + seed) + wander * Math.sin(v * 5 + seed * 1.7 + a * 2);
    const i = Math.floor(q), u = q - i, k = 0.55 + 0.6 * hash(seed, ((i % n) + n) % n, 3), w = Math.abs(2 * u - 1);
    let h = 1 - Math.pow(w, crest);
    // a fold in three is split in two towards the hem
    if (hash(seed, ((i % n) + n) % n, 7) < split) { const w2 = Math.abs(2 * (u * 2 - Math.floor(u * 2)) - 1); h += (0.8 * (1 - w2 ** crest) + 0.2 - h) * smoothstep(0.25, 0.75, v); }
    return amp * k * h * (from + (1 - from) * smoothstep(0, 0.7, v)) * (mask ? mask(th, v) : 1);
  };
  f.top = amp * 1.15;
  return f;
}

/**
 * A pleated tube of cloth: ellipses `[y, cx, cz, rx, rz]`, `fold(theta, v)` over them (theta = 0 in front, + to her left; v = 0 at the
 * top, 1 at the hem), `hem(theta)` lifts the edge, `hollow` metres it is open from below.
 */
export function skirt(sections, fold = null, { hem = null, hollow = 0.12, wall = 0.02, soft = 0.7, lid = 0.01 } = {}) {
  const s = sections.slice().sort((a, b) => a[0] - b[0]), m = s.length, y0 = s[0][0], y1 = s[m - 1][0], N = 240, T = new Float64Array((N + 2) * 4);
  for (let i = 0; i <= N + 1; i++) {
    const y = y0 + (y1 - y0) * Math.min(1, i / N);
    let k = 0;
    while (k < m - 2 && y > s[k + 1][0]) k++;
    const h = s[k + 1][0] - s[k][0], t = (y - s[k][0]) / h, t2 = t * t, t3 = t2 * t, sl = (j, c) => (j <= 0 ? (s[1][c] - s[0][c]) / (s[1][0] - s[0][0]) : j >= m - 1 ? (s[m - 1][c] - s[m - 2][c]) / (s[m - 1][0] - s[m - 2][0]) : (s[j + 1][c] - s[j - 1][c]) / (s[j + 1][0] - s[j - 1][0]));
    for (let c = 1; c < 5; c++) T[i * 4 + c - 1] = (2 * t3 - 3 * t2 + 1) * s[k][c] + (t3 - 2 * t2 + t) * h * sl(k, c) + (3 * t2 - 2 * t3) * s[k + 1][c] + (t3 - t2) * h * sl(k + 1, c);
  }
  const inv = N / (y1 - y0), A = fold ? fold.top : 0;
  let lift = 0, b = [Infinity, y0, Infinity, -Infinity, y1, -Infinity];
  if (hem) for (let a = -180; a < 180; a += 4) lift = Math.min(lift, hem(a * D));
  const f = (x, y, z) => {
    let u = (y - y0) * inv;
    u = u < 0 ? 0 : u > N ? N : u;
    const i = u | 0, t = u - i, o = i * 4, cx = T[o] + (T[o + 4] - T[o]) * t, cz = T[o + 1] + (T[o + 5] - T[o + 1]) * t, rx = T[o + 2] + (T[o + 6] - T[o + 2]) * t, rz = T[o + 3] + (T[o + 7] - T[o + 3]) * t;
    const px = (x - cx) / rx, pz = (z - cz) / rz, k0 = Math.sqrt(px * px + pz * pz), k1 = Math.sqrt(px * px / (rx * rx) + pz * pz / (rz * rz));
    let d = k0 < 1e-6 ? -Math.min(rx, rz) : Math.max(k0 * (k0 - 1) / k1, -Math.min(rx, rz));
    if (d > 3 * A + 0.02) d -= A;
    let low = y0;
    if (d < 0.2 && (fold || hem)) {
      const th = Math.atan2(px, pz);
      if (fold && d <= 3 * A + 0.02) d -= fold(th, 1 - u / N);
      if (hem) low += hem(th);
    } else if (hem) low += lift;
    const e = Math.max(y - y1, low - y), h = lid - Math.abs(d - e);
    let r = (d > e ? d : e) + (h > 0 ? h * h / (4 * lid) : 0);
    if (hollow > 0) { const g = Math.max(d + wall, y - low - hollow); if (-g > r) r = -g; }
    return r * soft;
  };
  for (let i = 0; i <= N; i++) { const [cx, cz, rx, rz] = T.subarray(i * 4, i * 4 + 4); b = [Math.min(b[0], cx - rx), y0, Math.min(b[2], cz - rz), Math.max(b[3], cx + rx), y1, Math.max(b[5], cz + rz)]; }
  f.b = [b[0] - A, y0 + lift, b[2] - A, b[3] + A, y1, b[5] + A];
  f.slack = 0;
  return f;
}

/* --------------------------------------------------------------------------------------------- the body */

/** [y, half width, front, back] of the trunk. */
const TRUNK = [[0.797, 0.05, 0.04, 0.05], [0.83, 0.134, 0.084, 0.1], [0.88, 0.176, 0.103, 0.12], [0.955, 0.182, 0.112, 0.12], [1.035, 0.17, 0.114, 0.102], [1.125, 0.15, 0.112, 0.092], [1.215, 0.143, 0.106, 0.09], [1.315, 0.154, 0.103, 0.097], [1.41, 0.16, 0.096, 0.097], [1.485, 0.142, 0.075, 0.084], [1.54, 0.092, 0.05, 0.062], [1.58, 0.047, 0.035, 0.041]];
const girth = (y) => {
  const T = TRUNK.slice(2), k = Math.max(0, Math.min(T.length - 2, T.findIndex((q) => q[0] > y) - 1)), a = T[k < 0 ? 0 : k], b = T[k + 1], t = Math.min(1, Math.max(0, (y - a[0]) / (b[0] - a[0])));
  return [1, 2, 3].map((i) => a[i] + (b[i] - a[i]) * t);
};

/** Two bones from `a` to `c`: where the joint between them goes, on the side of `hint`. */
export function joint(a, c, l1, l2, hint) {
  const d = V.sub(c, a), L = Math.min(V.len(d), l1 + l2 - 1e-4), u = V.norm(d), x = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  return V.mad(V.mad(a, u, x), V.norm(V.mad(hint, u, -V.dot(hint, u))), h);
}

const orth = (v, y) => V.norm(V.sub(v, V.mul(y, V.dot(v, y))));
/** What the fingers do. `grip` holds a staff that lies along the thumb side of the frame. */
export const HANDS = {
  grip: { curl: [[62, 82, 40], [66, 84, 40], [70, 84, 40], [74, 82, 38]], spread: [3, 0, -3, -7], thumb: [[0.62, 0.62, -0.5], [0.3, 0.7, -0.66], [0.02, 0.72, -0.7]] },
  hold: { curl: [[40, 50, 24], [46, 54, 26], [50, 56, 28], [54, 58, 28]], spread: [5, 0, -5, -10], thumb: [[0.66, 0.6, -0.46], [0.52, 0.66, -0.55], [0.4, 0.7, -0.6]] },
  open: { curl: [[8, 14, 8], [12, 18, 10], [16, 22, 12], [20, 26, 14]], spread: [8, 1, -6, -14], thumb: [[0.74, 0.62, -0.26], [0.6, 0.78, -0.2], [0.5, 0.86, -0.1]] },
};
/** Where the staff passes through a gripping hand, in its frame. */
const PALM = [0.002, 0.078, -0.03];

/**
 * One arm: `at` = the wrist, or with `grip` the point of the staff it holds; `dir` where the fingers point, `back` where the back of
 * the hand looks; `hint` where the elbow goes. For a grip give `thumb` (along the staff) and `back`.
 */
export function reach(q, sh, o, S = {}) {
  const sd = q === 'L' ? 1 : -1, s = S.s ?? 1, l1 = (S.l1 ?? 0.285) * s, l2 = (S.l2 ?? 0.24) * s;
  let y, z = V.norm(o.back);
  if (o.thumb) { const x = orth(o.thumb, z); y = V.mul(V.cross(z, x), sd); } else { y = V.norm(o.dir); z = orth(z, y); }
  const x = V.mul(V.cross(y, z), sd), R = M3.fromAxes(x, y, z), hs = s * (S.hand ?? 1);
  const wr = o.grip ? V.sub(o.at, M3.apply(R, V.mul(PALM, hs))) : o.at, far = V.dist(sh, wr) / (l1 + l2);
  if (far > 1.001 && !S.quiet) console.warn(`  arm ${q}: the hand is ${far.toFixed(2)} of its reach away`);
  const el = o.el || joint(sh, wr, l1, l2, o.hint || [sd * 0.5, -0.7, -0.4]);
  return { sh, el, wr, R, field: hand(wr, R, HANDS[o.pose || (o.grip ? 'grip' : 'open')], hs, S.fat ?? 1.25), W: (p) => V.add(wr, M3.apply(R, V.mul(p, hs))), into: V.add(wr, M3.apply(R, [0, 0.045 * hs, -0.002])) };
}

/* ---------------------------------------------------------------------------------------------- head */

/** A laurel wreath round a head (frame of the head): two rows of leaves, thickest over the brow. */
export function laurel({ y = 0.066, tilt = 14, r = [0.092, 0.104], z = -0.012, n = 13, size = 1 } = {}) {
  const list = [], R = M3.rotX(-tilt), P = (a, k, h) => V.add([0, y, z], M3.apply(R, [Math.sin(a) * r[0] * k, h, Math.cos(a) * r[1] * k]));
  list.push(limb(Array.from({ length: 25 }, (_, i) => [...P(i * 15 * D, 1, 0), 0.009])));
  for (const d of [1, -1]) for (let i = 0; i < n; i++) for (const row of [1, -1]) {
    const a = d * (172 - i * 170 / (n - 1)) * D, k = size * (0.8 + 0.35 * i / n), fw = V.norm(V.sub(P(a - d * 0.1, 1, 0), P(a, 1, 0))), out = V.norm(V.sub(P(a, 1.3, 0), P(a, 1, 0)));
    const dir = V.norm(V.add(V.add(V.mul(fw, 0.75), V.mul(out, 0.35 + 0.2 * hash(i, row + 1, 5))), M3.apply(R, [0, row * 0.55 + 0.1, 0]))), c = V.mad(P(a, 1.02, row * 0.006), dir, 0.021 * k);
    list.push(ellipsoid(c, [0.0095 * k, 0.026 * k, 0.0042], M3.alongY(dir, out)));
  }
  return union(0.0015, ...list);
}

/** Hair parted over the brow, in waves over the ears to a knot; `knot` [up, back, size], `curl` how deep the waves are. */
export function coiffure({ knot = [0, 1, 1], curl = 1, part = true, top = 1 } = {}) {
  const { c, r, lay, locks } = comb([0, 0.042, -0.012], [0.083, 0.106, 0.097]);
  const cap = intersect(ellipsoid(c, r), (() => { const g = (x, y, z) => { const ax = Math.abs(x); return z * 0.8 - (y - 0.055 + ax * 0.35) * 0.62 - 0.044; }; g.b = [-1, -1, -1, 1, 1, 1]; return g; })(), 0.006);
  const K = [0, 0.02 + 0.05 * knot[0], -0.118 - 0.008 * knot[1]], ke = Math.atan2(K[1] - 0.042, 0.1) / D, o = (phase, wave = 0.42) => ({ strands: 4, thin: 0.46, phase, wave: wave * curl, waves: 2.4, steps: 22 });
  for (const s of [1, -1]) {
    const rows = part ? [[2, 46, 14, 50], [8, 38, 28, 42], [20, 30, 45, 31], [36, 22, 60, 20], [52, 12, 72, 8]] : [[4, 37, 20, 40], [15, 31, 32, 34], [32, 25, 49, 24], [46, 15, 60, 12], [58, 5, 74, 1]];
    rows.forEach(([a0, e0, a1, e1], i) => lay([[a0 * s, e0, 0.002, 0.6], [a1 * s, e1, 0.011, 1.05], [(58 + i * 9) * s, e1 * 0.92 + 3, 0.016, 1.2], [(94 + i * 5) * s, e1 * 0.75 + 4 - i, 0.019, 1.2], [136 * s, e1 * 0.45 + ke * 0.5 - i * 2, 0.018, 1.05], [164 * s, ke + 14 - i * 9, 0.015, 0.8]], 0.0165, o(i * 1.3 + 0.4)));
    lay([[92 * s, -14, 0.004, 0.6], [110 * s, -20, 0.015, 1.1], [134 * s, -24, 0.018, 1.15], [166 * s, ke - 34, 0.014, 0.85]], 0.0155, o(2.6, 0.2));
  }
  for (const [a, b] of [[20, 172], [50, 174], [84, 176], [120, 178], [-20, -172], [-50, -174], [-84, -176], [-120, -178]]) {
    const p = [0, 0.25, 0.5, 0.75, 1].map((t, i) => { const g = (a + (b - a) * t) * D, e = (62 + 22 * Math.sin(Math.PI * t)) * (1 - t) + ke * t + 10 * t * (1 - t), q = Math.cos(e * D); return [c[0] + Math.sin(g) * q * (r[0] + 0.007), c[1] + Math.sin(e * D) * (r[1] + 0.007), c[2] + Math.cos(g) * q * (r[2] + 0.007), 0.0175 * (i === 0 ? 0.7 : 1) * top]; });
    locks.push(waveLock(p, (v) => V.norm(V.sub(v, c)), { strands: 3, thin: 0.5, phase: a * 0.07, wave: 0.3 * curl, waves: 1.8, steps: 20 }));
  }
  const ring = [], q0 = knot[2];
  for (let i = 0; i <= 12; i++) { const a = (200 - i * 48) * D, q = (0.036 - 0.0017 * i) * q0; ring.push([K[0] + q * Math.cos(a), K[1] + q * Math.sin(a), K[2] - 0.0012 * i, (0.021 - 0.0006 * i) * q0]); }
  locks.push(waveLock(ring, (p) => V.norm([(p[0] - K[0]) * 0.6, (p[1] - K[1]) * 0.6, -0.02]), { strands: 3, wind: 0.8, k: 0.0016, thin: 0.55, steps: 36 }), ellipsoid(V.add(K, [0, 0, 0.012]), [0.042 * q0, 0.042 * q0, 0.032]));
  return add(cap, locks.map((l) => [l, 0.005]));
}

/** A head in its own frame (origin between the ears): the calm face of an antique goddess, hair and what is worn in it. */
export function bust({ hair = {}, wear = null, features = {} } = {}) {
  const f = add(face({ width: 1.02, jaw: 0.98, cheek: 0.005, bone: 0.7, smile: 0.001, mouth: 0.0212, lips: 1, open: 1, eyes: 1.2, socket: 1.15, chin: 0.008, brow: 1.15, nose: 1.1, ...features }), [[ear(1, [0.0735, -0.016, -0.03], 1.02), 0.005], [ear(-1, [0.0735, -0.016, -0.03], 1.02), 0.005],
    ...both((s) => [wide(ellipsoid([0.034 * s, -0.06, 0.016], [0.0225, 0.038, 0.043], M3.rotX(-24)), 0.03), 0.03])]);
  return add(f, [[coiffure(hair), 0.004], ...(wear || []).map((w) => [w, 0.003])]);
}

/* --------------------------------------------------------------------------------------------- the figure */

/**
 * @param {Object} o
 * @param {{x: number, lean: number, turn: number}} [o.hip] the pelvis moved to her left, its lean, the turn of the chest (degrees)
 * @param {{L: Object, R: Object}} o.arms see `reach`
 * @param {{L: Object, R: Object}} [o.legs] `{ knee, ankle, front, toe }`
 * @param {{yaw: number, pitch: number, roll: number, size: number}} [o.head] @param {Object} [o.bust] options of `bust`
 * @param {Object} o.dress `{ neck, belt, layers: [{ y0, y1, ease, flare, pleats, hem, shift }], fold }`
 */
export function lady(o) {
  const hip = { x: 0, lean: 0, turn: 0, back: 0, ...(o.hip || {}) }, ln = (y) => [hip.x * (1 - smoothstep(0.85, 1.5, y)) + (o.chest || 0) * smoothstep(1.0, 1.4, y), 0, (y < 1.2 ? 0.03 : 0.03) + hip.lean * (y - 0.9)];
  const zc = (y) => 0.01 - 0.028 * smoothstep(0.95, 1.3, y) + 0.016 * smoothstep(1.4, 1.58, y);
  let f = trunk(TRUNK.map(([y, w, a, b]) => { const c = ln(y); return [c[0], y, c[2] + zc(y), w, a, b, hip.turn * smoothstep(0.95, 1.35, y)]; }));
  const top = ln(1.553), RT = M3.rotY(hip.turn), C = frame([top[0], 1.553, top[2] + 0.018], [0, 1, hip.lean], M3.apply(RT, [0, 0, 1]));
  const sh = { L: V.add([top[0], 1.49, top[2] - 0.02], M3.apply(RT, [0.168, 0, 0])), R: V.add([top[0], 1.49, top[2] - 0.02], M3.apply(RT, [-0.168, 0, 0])) };
  for (const q of ['L', 'R']) if (o.arms[q].lift) sh[q] = V.add(sh[q], [0, o.arms[q].lift, 0]);
  const A = { L: reach('L', sh.L, o.arms.L), R: reach('R', sh.R, o.arms.R) };
  const hd = { yaw: 0, pitch: 0, roll: 0, size: 0.98, ...(o.head || {}) }, HR = M3.euler(hd.yaw, hd.pitch, hd.roll), at = V.add([top[0], 1.742, top[2] + 0.052], hd.shift || [0, 0, 0]), skull = (p) => M3.apply(HR, V.mul(p, hd.size));
  f = shoulders(f, { C, head: at, skull, sh, el: { L: A.L.el, R: A.R.el }, neck: 0.057, turn: hd.yaw > 0 ? 1 : -1, pit: 0.5 });
  const chest = (x, y, z) => { const c = ln(y); return V.add([c[0], y, c[2]], M3.apply(RT, [x, 0, z])); };
  const bL = breast(chest(0.072, 1.376, 0.052), M3.mul(RT, M3.rotY(14)), 0.064, 1.15), bR = breast(chest(-0.072, 1.376, 0.052), M3.mul(RT, M3.rotY(-14)), 0.064, 1.15);
  f = add(f, [[bR.field, 0.034], [bL.field, 0.034]]);
  // the legs, under the dress
  const c0 = ln(0.87), Lg = {}, dl = { L: { knee: [0.1, 0.55, 0.05], ankle: [0.09, 0.08, -0.01], front: [0.1, 0, 1], toe: [0.25, 0, 1] }, R: { knee: [-0.1, 0.55, 0.05], ankle: [-0.09, 0.08, -0.01], front: [-0.1, 0, 1], toe: [-0.25, 0, 1] } };
  for (const q of ['L', 'R']) { const d = { ...dl[q], ...((o.legs || {})[q] || {}) }, sd = q === 'L' ? 1 : -1; Lg[q] = { ...d, hip: [c0[0] + 0.092 * sd, 0.87, c0[2] + 0.02], ...leg({ hip: [c0[0] + 0.092 * sd, 0.87, c0[2] + 0.02], knee: d.knee, ankle: d.ankle, front: d.front, side: sd, s: 1.05, thigh: 1.06, dimples: 0 }) }; }
  const torso = f, parts = [];
  for (const q of ['L', 'R']) { const a = arm({ sh: sh[q], el: A[q].el, wr: A[q].wr, into: A[q].into, front: o.arms[q].front || [0, 0.4, 1], s: 1.06, r: 1.08, sharp: V.dot(V.norm(V.sub(sh[q], A[q].el)), V.norm(V.sub(A[q].wr, A[q].el))) > 0.2 }); parts.push([a.field, 0.034], [A[q].field, 0.012]); }
  const headF = o.head?.field || bust(o.bust || {});
  let skin = add(torso, parts);
  // ---- the dress
  const d = o.dress, belt = d.belt ?? 1.16, W = d.fold ?? 0.008;
  const neck = d.neck || ((ax, z) => (z > 0 ? 1.4 + 1.0 * ax : 1.49 + 0.35 * ax));
  const inv = M3.rotY(-hip.turn), region = (x, y, z) => { const c = ln(y), p = M3.apply(inv, [x - c[0], 0, z - c[2]]), ax = Math.abs(p[0]), t = smoothstep(-0.05, 0.05, p[2]), N = neck(ax, 1) * t + neck(ax, -1) * (1 - t); return Math.max((y - N) * 0.72, (ax - (d.arm ?? 0.163)) * 0.9, belt - 0.05 - y); };
  region.b = [-1, belt - 0.05, -1, 1, 1.62, 1];
  // folds of the bodice run out from the pins on the shoulders and gather at the girdle
  const pin = d.pin || [0.125, 1.53], bod = offset(torso, d.over ?? 0.012), folded = (x, y, z) => {
    const v = bod(x, y, z);
    if (v > 0.05 || v < -0.05) return v - (v > 0 ? W : 0);
    const c = ln(y), p = M3.apply(inv, [x - c[0], 0, z - c[2]]), one = d.pin1 ? (p[0] - pin[0]) : Math.abs(p[0]) - pin[0], a = Math.atan2(one, pin[1] - y + 0.02), r = Math.hypot(one, y - pin[1]), q = a * (d.rays ?? 5.4) + 0.35 * noise3(p[0] * 7, y * 5, d.seed || 1) + (p[2] < 0 ? 0.4 : 0), u = q - Math.floor(q);
    return v - W * (1 - Math.abs(2 * u - 1) ** 1.6) * smoothstep(0.02, 0.09, r) * (0.7 + 0.5 * hash(d.seed || 1, Math.floor(q), 2)) * smoothstep(belt - 0.04, belt + 0.03, y);
  };
  folded.b = bod.b.map((v, i) => v + (i < 3 ? -W : W)); folded.slack = 0;
  const cloth = [intersect(folded, region, 0.006)];
  if (!d.noGirdle) { const g = girth(belt), c = ln(belt), ring = Array.from({ length: 25 }, (_, i) => { const a = i * 15 * D, e = (d.over ?? 0.012) + 0.007; return [c[0] + Math.sin(a + hip.turn * D * 0.5) * (g[0] + e), belt, c[2] + zc(belt) + (Math.cos(a) > 0 ? g[1] : g[2]) * Math.cos(a) + Math.cos(a) * e, 0.012]; }); cloth.push(limb(ring, 72)); }
  const layers = [];
  for (const l of d.layers) {
    const n = 7, S = [], [e0, e1] = l.ease || [0.012, 0.05], [fx, fz] = l.flare || [0, 0], [sx, sz] = l.shift || [0, 0];
    for (let i = 0; i <= n; i++) {
      const v = i / n, y = l.y1 + (l.y0 - l.y1) * v, g = girth(Math.max(0.93, y)), c = ln(Math.max(0.86, y)), e = e0 + (e1 - e0) * v ** 0.8, k = v ** (l.power || 1.4), dz = (g[1] - g[2]) / 2;
      S.push([y, c[0] + sx * k, c[2] + zc(y) + dz + sz * k, g[0] + e + fx * k, (g[1] + g[2]) / 2 + e + fz * k]);
    }
    let t = skirt(S, l.pleats ? pleats(l.pleats) : null, { hem: l.hem, hollow: l.hollow ?? 0.12, wall: l.wall ?? 0.02 });
    if (l.legs !== false) {
      // where a leg comes forward the cloth is stretched over it
      const press = []; for (const q of ['L', 'R']) if (Lg[q].press !== 0) { const low = l.cut ?? l.y0 + 0.02, cut = (x, y, z) => low - y; cut.b = [-2, low - 0.02, -2, 2, 2, 2]; press.push([intersect(offset(Lg[q].field, l.cling ?? 0.02), cut, 0.02), l.soft ?? 0.05]); }
      t = add(t, press);
    }
    layers.push(t);
  }
  const dress = union(0.005, ...cloth, ...layers);
  const feet = both((s) => { const q = s > 0 ? 'L' : 'R', g = Lg[q]; return [union(0.02, foot(g.ankle, g.toe, s, g.ground || 0, 1), cone(g.ankle, V.lerp(g.ankle, g.knee, 0.5), 0.036, 0.055)), 0.006]; });
  // of the skin under the dress only what the neckline shows is kept
  const whole = add(skin, [[dress, 0.003], [move(scale(headF, hd.size), HR, at), 0.013], ...feet, ...(o.extra || []).map((e) => [e, 0.003])]);
  mark('head', V.add(at, [0, 0.01, 0]), 0.17); for (const q of ['L', 'R']) mark('hand' + q, V.lerp(A[q].el, A[q].W ? A[q].W([0, 0.09, 0]) : A[q].wr, 1), 0.105);
  return { field: whole, A, Lg, sh, at, skull, chest, ln, C, girth };
}

/* --------------------------------------------------------------------------------------------- wings and attributes */

/** One feather: a long thin blade with a quill, from `a` along `dir`, `len` x `w`, its face `n`. */
function feather(a, dir, n, len, w, t = 0.008, roll = 0) {
  let R = M3.alongY(dir, n);
  if (roll) R = M3.mul(R, M3.rotY(roll));
  const c = V.mad(a, dir, len * 0.5);
  return union(0.004, ellipsoid(c, [w * 0.5, len * 0.53, t], R), cone(V.mad(V.mad(a, dir, len * 0.05), n, t * 0.55), V.mad(V.mad(a, dir, len * 0.85), n, t * 0.35), 0.006, 0.003));
}

/**
 * A wing in its own plane: `bone` = [[u, v, r], ...] the leading edge from the shoulder to the last joint, u towards the trailing edge,
 * v up; rows of feathers grow from it. `row` = { n, t: [from, to] along the bone, dir: [first, last] degrees from +v towards +u, len, w,
 * lift: metres out of the plane on both faces, roll }. The face looks along +w.
 */
export function wing({ bone, rows, thick = 0.007, k = 0.004 }) {
  const line = spline(bone, 40), at = (t) => { const x = Math.min(39.999, Math.max(0, t * 40)), i = Math.floor(x); return V.lerp(line[i], line[i + 1], x - i).concat(); };
  const list = [limb(bone.map(([u, v, r]) => [u, v, 0, r]))];
  const L = (q, t) => (Array.isArray(q) ? q[0] + (q[1] - q[0]) * t : q);
  for (const r of rows) for (let i = 0; i < r.n; i++) {
    const t = r.n > 1 ? i / (r.n - 1) : 0, p = at(L(r.t, t)), a = L(r.dir, t) * D, dir = [Math.sin(a), Math.cos(a), 0], bow = r.len.length > 2 ? r.len[0] * (1 - t) * (1 - t) + 2 * r.len[1] * t * (1 - t) + r.len[2] * t * t : L(r.len, t), len = bow * (0.97 + 0.06 * hash(i, r.n, 3)), w = L(r.w, t);
    for (const s of r.lift ? [1, -1] : [0]) list.push(feather([p[0], p[1], s * (r.lift || 0)], dir, [0, 0, s || 1], len, w, thick, (s || 1) * (r.roll ?? 7)));
  }
  return union(k, ...list);
}
/** Set a wing on a back: `at` its shoulder, `up` where v goes, `trail` where u goes. */
export function pinned(w, at, up, trail, s = 1) {
  const y = V.norm(up), x = orth(trail, y), R = M3.fromAxes(x, y, V.cross(x, y));
  return move(s === 1 ? w : scale(w, s), R, at);
}
/** A wing folded down behind the back: the joint stands over the shoulder, the long feathers hang from it. `len` of the longest. */
export const folded = ({ len = 1.25, wide: wd = 0.3 } = {}) => wing({
  bone: [[wd, -0.12, 0.05], [wd * 0.72, 0.02, 0.055], [wd * 0.36, 0.1, 0.055], [0.06, 0.06, 0.05], [0.02, -0.08, 0.036], [0.015, -0.24, 0.024]],
  rows: [
    { n: 9, t: [0.98, 0.52], dir: [180, 178], len: [len * 0.86, len * 1.02, len * 0.94], w: 0.085 },
    { n: 6, t: [0.46, 0.06], dir: [178, 181], len: [len * 0.88, len * 0.7], w: 0.09 },
    { n: 11, t: [0.99, 0.05], dir: [180, 180], len: [len * 0.46, len * 0.5, len * 0.4], w: 0.075, lift: 0.014 },
    { n: 11, t: [0.97, 0.05], dir: [181, 179], len: [len * 0.26, len * 0.3, len * 0.24], w: 0.07, lift: 0.028 },
    { n: 11, t: [0.93, 0.04], dir: [182, 178], len: [len * 0.13, len * 0.17, len * 0.14], w: 0.062, lift: 0.042 },
  ],
});
/** A wing let down with its joint outwards: a round shoulder over the outer edge, the feathers hang straight from there. */
export const cloaked = ({ len = 1.3, wide: wd = 0.4 } = {}) => wing({
  bone: [[0.0, -0.02, 0.045], [wd * 0.3, 0.045, 0.052], [wd * 0.62, 0.105, 0.058], [wd * 0.86, 0.085, 0.056], [wd * 0.985, -0.03, 0.046], [wd, -0.18, 0.03]],
  rows: [
    { n: 9, t: [0.99, 0.5], dir: [181, 181], len: [len * 0.88, len * 1.06, len * 0.98], w: 0.09 },
    { n: 6, t: [0.44, 0.03], dir: [181, 179], len: [len * 0.9, len * 0.6], w: 0.1 },
    { n: 11, t: [0.99, 0.03], dir: [181, 179], len: [len * 0.5, len * 0.6, len * 0.36], w: 0.08, lift: 0.014 },
    { n: 11, t: [0.97, 0.03], dir: [182, 178], len: [len * 0.28, len * 0.38, len * 0.22], w: 0.072, lift: 0.028 },
    { n: 12, t: [0.94, 0.03], dir: [184, 177], len: [len * 0.14, len * 0.21, len * 0.12], w: 0.062, lift: 0.042 },
  ],
});
/** A wing thrown up: the bone climbs, the long feathers stand on from its end and fan back. */
export const raised = ({ len = 1.0, thick = 0.007 } = {}) => wing({
  thick,
  bone: [[0.02, 0, 0.055], [0.0, 0.16, 0.055], [0.03, 0.34, 0.048], [0.02, 0.52, 0.036], [0.03, 0.64, 0.024]],
  rows: [
    { n: 9, t: [1, 0.72], dir: [2, 40], len: [len * 0.78, len * 0.86, len * 0.66], w: 0.085 },
    { n: 9, t: [0.68, 0.06], dir: [47, 96], len: [len * 0.6, len * 0.42, len * 0.3], w: 0.09 },
    { n: 13, t: [0.98, 0.06], dir: [12, 88], len: [len * 0.34, len * 0.32, len * 0.22], w: 0.07, lift: 0.014 },
    { n: 13, t: [0.94, 0.05], dir: [22, 84], len: [len * 0.2, len * 0.2, len * 0.14], w: 0.064, lift: 0.028 },
    { n: 12, t: [0.88, 0.04], dir: [30, 80], len: [len * 0.12, len * 0.12, len * 0.09], w: 0.056, lift: 0.04 },
  ],
});

/** A wing thrown up and back, as long as the body, narrow: the arm rises, the long feathers go on from its joint, the short ones fan back. */
export const soaring = ({ len = 1.15, thick = 0.007 } = {}) => wing({
  thick,
  bone: [[0.04, 0, 0.055], [-0.02, 0.2, 0.058], [-0.05, 0.42, 0.05], [-0.03, 0.62, 0.04], [0.02, 0.74, 0.026]],
  rows: [
    { n: 8, t: [1, 0.74], dir: [6, 26], len: [len * 0.86, len * 0.92, len * 0.74], w: 0.088 },
    { n: 10, t: [0.7, 0.04], dir: [30, 104], len: [len * 0.64, len * 0.52, len * 0.34], w: 0.092 },
    { n: 14, t: [0.98, 0.04], dir: [12, 96], len: [len * 0.42, len * 0.34, len * 0.22], w: 0.072, lift: 0.014 },
    { n: 14, t: [0.95, 0.03], dir: [18, 92], len: [len * 0.25, len * 0.21, len * 0.14], w: 0.064, lift: 0.028 },
    { n: 13, t: [0.9, 0.02], dir: [24, 88], len: [len * 0.14, len * 0.13, len * 0.09], w: 0.056, lift: 0.04 },
  ],
});
/** A wreath of laurel: a ring of leaves laid like scales, `n` its axis. */
export function wreath(c, n, R = 0.09, r = 0.018, leaves = 18) {
  const M = M3.alongY(V.norm(n), Math.abs(n[1]) > 0.9 ? [0, 0, 1] : [0, 1, 0]), P = (a, k, h) => V.add(c, M3.apply(M, [Math.cos(a) * k, h, Math.sin(a) * k])), list = [torus(c, R, r * 0.55, M)];
  for (let i = 0; i < leaves; i++) for (const q of [0, 1, 2]) {
    const a = (i + q * 0.33) / leaves * 6.2832, b = q * 2.094 + 0.5, p = P(a, R + Math.cos(b) * r * 0.5, Math.sin(b) * r * 0.5), t = V.norm(V.sub(P(a + 0.1, R, 0), P(a, R, 0))), out = V.norm(V.sub(P(a, R + Math.cos(b), Math.sin(b)), P(a, R, 0))), dir = V.norm(V.mad(t, out, 0.42));
    list.push(ellipsoid(V.mad(p, dir, r * 0.8), [r * 0.46, r * 1.35, r * 0.22], M3.alongY(dir, out)));
  }
  return union(r * 0.08, ...list);
}

/** A palm branch from `a` to `b` with leaflets in the plane across `n`. */
export function palm(a, b, n, { leaves = 13, len = 0.17, bow = 0.05, w = 0.011, from = 0.18 } = {}) {
  const ax = V.norm(V.sub(b, a)), side = V.norm(V.cross(n, ax)), L = V.dist(a, b), at = (t) => V.mad(V.mad(a, ax, L * t), V.norm(n), bow * 4 * t * (1 - t)), list = [limb([0, 0.25, 0.5, 0.75, 1].map((t) => [...at(t), w * (1 - 0.65 * t)]))];
  for (let i = 0; i < leaves; i++) for (const d of [1, -1]) {
    const t = from + (1 - from) * i / (leaves - 1) * 0.97, l = len * Math.sin(Math.PI * (0.22 + 0.7 * (i / (leaves - 1)) ** 0.9)) * (0.95 + 0.1 * hash(i, d + 1)), p = at(t), dir = V.norm(V.add(V.mul(ax, 0.85), V.mul(side, d)));
    list.push(ellipsoid(V.mad(p, dir, l * 0.5), [w * 0.95, l * 0.54, w * 0.5], M3.alongY(dir, n)));
  }
  return union(0.003, ...list);
}
export { V, M3, sphere, cone, torus, box, union, add, carve, move, scale, intersect, offset, limb, spline, hash, frame, foot, smoothstep, noise3, orth };
