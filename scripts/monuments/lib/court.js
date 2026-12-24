/**
 * A gentleman of the time of Catherine II in clay: breeches and stockings, buckled shoes or soft boots, a long waistcoat, a coat with
 * braided edges, wide cuffs and lace, a jabot, stars, the ribbon of an order, a wig or his own hair. The skeleton comes from marks on
 * photographs (`J`, see catherine/poses.js), everything he wears is laid over it.
 *
 * Frame: metres of a man 1.8 m tall. For the nine of the Catherine monument z runs from the axis of the monument out through the man,
 * y = 0 is the top of the bronze ring, +x is his left. Built on the clay of scripts/horse-tamers/lib.
 */
import { V, M3, sphere, ellipsoid as egg, cone, torus, box, spline, tube, union, add, carve, intersect, offset, hash, noise3, smoothstep } from '../../horse-tamers/lib/sdf.js';
import { man, hand as handClay, posed } from '../../horse-tamers/lib/man.js'; // `hand` turns the thumb outwards: ask it for the other side
import { portrait } from '../../garden-statues/lib/portrait.js';
import { sheet, strapOn } from '../../horse-tamers/lib/drape.js';
import { normalAt, snap } from '../../horse-tamers/lib/clay.js';
import { visage } from '../../garden-statues/lib/visage.js';
import { comb, combed, waveLock, snail } from '../../garden-statues/lib/hair.js';

export const D = Math.PI / 180, both = (fn) => [fn(1), fn(-1)];
/** An ellipsoid that never claims to be deeper than it is thick. */
export function ellipsoid(c, r, R = null) { const e = egg(c, r, R), m = -Math.min(...r), g = (x, y, z) => { const v = e(x, y, z); return v < m ? m : v; }; g.b = e.b; g.slack = 0; return g; }
export const limb = (pts, n = 0) => tube(spline(pts, n || (pts.length - 1) * 5));
export const orth = (v, y) => V.norm(V.mad(v, y, -V.dot(v, y)));
/** Two bones from `a` to `c`, the joint on the side of `hint`. */
export function joint(a, c, l1, l2, hint) {
  const d = V.sub(c, a), L = Math.min(V.len(d), l1 + l2 - 1e-4), u = V.norm(d), x = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  return V.mad(V.mad(a, u, x), V.norm(V.mad(hint, u, -V.dot(hint, u))), h);
}
/** A test function as a field that only cuts: endless box, no slack. */
export const cutter = (fn) => { fn.b = [-9, -9, -9, 9, 9, 9]; fn.slack = 0; return fn; };
const grown = (f, fn, m) => { const th = Math.max(0.06, m * 1.05), g = (x, y, z, lim = 1e9) => { const v = f(x, y, z, lim + m + 0.002); return v > th || v < -th ? v - (v > 0 ? m : 0) : v - fn(x, y, z); }; g.b = f.b.map((v, i) => v + (i < 3 ? -m : m)); g.slack = m; return g; };
/** A ridge of cloth: round back, keen valley; `q` in turns. */
export const fold = (q, keen = 1.6) => 1 - Math.abs(2 * (q - Math.floor(q)) - 1) ** keen;

/* ------------------------------------------------------------------------------------------------ the skeleton */

/**
 * Cleans a skeleton read from photographs: bones get their lengths, the elbows and knees stay on their side.
 * @param {Object<string, number[]>} J N, H, P, SL, SR, EL, ER, WL, WR, KL, KR, AL, AR, TL, TR
 * @param {{seat?: number, move?: Object<string, number[]>}} [o] `seat`: height of the pelvis; `move`: corrections by eye, metres
 */
export function rig(J, o = {}) {
  const q = (n) => (o.set?.[n] ? o.set[n].slice() : V.add(J[n], o.move?.[n] || [0, 0, 0]));
  const P = q('P'); if (o.seat) P[1] = o.seat;
  const N0 = q('N'), up = V.norm(V.sub(N0, P)), N = V.mad(P, up, Math.min(0.55, Math.max(0.5, V.dist(N0, P))));
  const Sx = orth(V.sub(q('SL'), q('SR')), up), hipX = V.norm(V.lerp(orth(V.sub(q('HL'), q('HR')), [0, 1, 0]), orth(V.sub(q('KL'), q('KR')), [0, 1, 0]), 0.35)), hx = o.hips ? [Math.cos(o.hips * D), 0, -Math.sin(o.hips * D)] : V.norm([hipX[0], hipX[1] * 0.3, hipX[2]]);
  const Cz = V.cross(Sx, up), Pz = V.norm(V.cross(hx, [0, 1, 0]));
  const sh = {}, el = {}, wr = {}, hip = {}, knee = {}, ankle = {}, toe = {}, kf = {};
  for (const [s, d] of [['L', 1], ['R', -1]]) {
    const raw = V.sub(q('S' + s), N), want = V.add(V.mul(Sx, (o.wide ?? 0.18) * d), V.mul(up, -0.08)), e = V.sub(raw, want), l = Math.min(1, (o.loose ?? 0.05) / Math.max(1e-6, V.len(e)));
    sh[s] = V.add(N, V.add(want, V.mul(e, l * 0.8)));
    wr[s] = q('W' + s); const far = V.sub(wr[s], sh[s]); if (V.len(far) > 0.54) wr[s] = V.mad(sh[s], V.norm(far), 0.54);
    el[s] = joint(sh[s], wr[s], 0.29, 0.255, V.sub(q('E' + s), V.lerp(sh[s], wr[s], 0.53)));
    hip[s] = V.add(P, V.add(V.mul(hx, 0.092 * d), [0, -0.03, 0])); ankle[s] = q('A' + s);
    const fl = V.sub(ankle[s], hip[s]); if (V.len(fl) > 0.84) ankle[s] = V.mad(hip[s], V.norm(fl), 0.84);
    kf[s] = V.sub(q('K' + s), V.lerp(hip[s], ankle[s], 0.5)); knee[s] = joint(hip[s], ankle[s], 0.425, 0.42, kf[s]);
    toe[s] = V.norm(V.sub(q('T' + s), q('A' + s)).map((v, i) => (i === 1 ? v + (o.level?.[s] ?? 0.05) : v)));
  }
  return { P, N, up, Sx, Cz, Px: hx, Pz, sh, el, wr, hip, knee, ankle, toe, kf };
}

/* ------------------------------------------------------------------------------------------------ small things he wears */

/** A shoe with a square toe, a heel and a buckle. `an` the ankle, `f` where the toes point, `n` up. */
export function shoe(an, f, n, { buckle = true, high = 0.088, wide = 1 } = {}) {
  f = V.norm(f); n = orth(n, f); const r = V.cross(n, f), R = M3.fromAxes(r, n, f), P = (fw, out, h) => V.add(an, V.add(V.mul(f, fw), V.add(V.mul(r, out), V.mul(n, h - high))));
  const w = wide, u = union(0.022, ellipsoid(P(0.05, 0, 0.043), [0.041 * w, 0.034, 0.092], M3.mul(R, M3.rotX(9))), box(P(0.122, 0, 0.03), [0.0365 * w, 0.0185, 0.048], 0.018, M3.mul(R, M3.rotX(5))), ellipsoid(P(-0.034, 0, 0.044), [0.033 * w, 0.042, 0.036], R), cone(P(0, 0, 0.05), P(0.004, 0, 0.1), 0.034, 0.034));
  const parts = [[intersect(cone(P(-0.034, 0, 0.0115), P(0.137, 0, 0.0115), 0.033 * w, 0.0395 * w), cutter((x, y, z) => Math.abs((x - an[0]) * n[0] + (y - an[1]) * n[1] + (z - an[2]) * n[2] + high - 0.0115) - 0.0058), 0.003), 0.003], [box(P(-0.046, 0, 0.006), [0.031 * w, 0.0135, 0.026], 0.006, R), 0.003]];
  if (buckle) { const B = M3.mul(R, M3.rotX(24)), c = P(0.052, 0, 0.0805); parts.push([union(0.002, ...both((s) => box(V.add(c, M3.apply(B, [0.024 * s, 0, 0])), [0.0042, 0.006, 0.022], 0.003, B)), ...both((s) => box(V.add(c, M3.apply(B, [0, 0, 0.0185 * s])), [0.026, 0.006, 0.0042], 0.003, B)), box(c, [0.003, 0.005, 0.018], 0.002, B)), 0.002]); parts.push([limb([[...P(0.044, -0.045, 0.05), 0.006], [...P(0.05, 0, 0.077), 0.0075], [...P(0.044, 0.045, 0.05), 0.006]]), 0.006]); }
  return add(u, parts);
}
/** Rays and a round: the star of an order, lying on `body` at `p` (found along `z`). `form` 0 rays, 1 four-pointed diamond, 2 round with a cross. */
export function star(body, p, z, y, size = 0.05, form = 0, lift = 0.0055) {
  let c = p; for (let i = 0; i < 30; i++) { const v = body(...c); if (Math.abs(v) < 5e-4) break; c = V.mad(c, z, -v * 0.8); }
  const n = V.norm(V.lerp(V.norm(z), normalAt(body, c, 0.012), 0.7)), u = orth(y, n), x = V.cross(u, n), R = M3.fromAxes(x, u, n), Q = (a, b, d) => V.add(c, M3.apply(R, [a * size, b * size, d * size + lift])), L = [];
  const N = form === 1 ? 12 : 16; for (let i = 0; i < N; i++) { const a = i / N * 2 * Math.PI, l = form === 1 ? 0.62 + 0.38 * Math.abs(Math.cos(2 * a)) ** 2 : i % 2 ? 0.84 : 1; const tip = V.mad(snap(body, Q(Math.sin(a) * l, Math.cos(a) * l, 0)), n, 0.0022); L.push(cone(Q(Math.sin(a) * 0.3, Math.cos(a) * 0.3, 0.05), tip, 0.125 * size, 0.08 * size)); }
  return union(0.0012, ...L, ellipsoid(Q(0, 0, 0), [size * 0.6, size * 0.6, size * 0.14], R), torus(Q(0, 0, 0.12), size * 0.4, size * 0.085, M3.mul(R, M3.rotX(90))), ellipsoid(Q(0, 0, 0.1), [size * 0.2, size * 0.2, size * 0.12], R));
}
/** A frill: a band of cloth in loops across `w`, its rows one over another down the line `pts` ([x, y, z, half width]). */
export function jabot(pts, out, side, { rows = 6, lobes = 3, seed = 1, deep = 0.016 } = {}) {
  const L = spline(pts, 20), S = [0]; for (let i = 1; i < L.length; i++) S.push(S[i - 1] + V.dist(L[i], L[i - 1]));
  const len = S[S.length - 1], z0 = V.norm(out), base = union(0.012, ...L.filter((_, i) => i % 2 === 0).map((p, i) => { const q = L[Math.min(L.length - 1, i * 2 + 1)], o = L[Math.max(0, i * 2 - 1)], d = V.norm(V.sub(q, o)), z = orth(z0, d); return ellipsoid(V.mad(p, z, deep * 0.25), [p[3], 0.016, deep * 0.8], M3.fromAxes(orth(side, z), V.mul(d, -1), z)); }));
  return grown(base, (x, y, z) => {
    let b = 9, at = 0, u = 0; for (let i = 0; i < L.length - 1; i++) { const p = L[i], e = V.sub(L[i + 1], p), q = [x - p[0], y - p[1], z - p[2]], t = Math.max(0, Math.min(1, V.dot(q, e) / V.dot(e, e))), r = V.len(V.mad(q, e, -t)); if (r < b) { b = r; at = S[i] + t * (S[i + 1] - S[i]); u = V.dot(q, side) / (p[3] + 1e-3); } }
    const c = u * lobes * 1.57 + 2.2 * noise3(u * 2 + seed, at * 30, 1), row = at / len * rows + 0.17 * Math.sin(c * 2) + 0.12 * u * u, k = row - Math.floor(row), odd = Math.floor(row) % 2 ? Math.PI / 2 : 0;
    // every row hangs over the next one: a slow rise, a keen under-cut edge, scallops along it
    return deep * (0.9 * k ** 1.2 * smoothstep(1, 0.74, k) * (0.66 + 0.34 * Math.cos(2 * c + odd * 2)) * smoothstep(1.25, 0.7, Math.abs(u)) - 0.1); }, deep);
}
/** Lace round a wrist: a short bell with a waved edge. `a` where it starts, `d` its direction. */
export function lace(a, d, { r = 0.036, out = 0.026, len = 0.045, n = 7, seed = 1, fwd = [0, 0, 1] } = {}) {
  d = V.norm(d); const R = M3.alongY(d, fwd), X = M3.apply(R, [1, 0, 0]), Z = M3.apply(R, [0, 0, 1]), e = V.mad(a, d, len);
  const f = (x, y, z) => { const p = [x - a[0], y - a[1], z - a[2]], t = V.dot(p, d) / len, u = V.dot(p, X), v = V.dot(p, Z), th = Math.atan2(u, v), q = Math.max(0, Math.min(1, t)), w = Math.cos(th * n + 0.8 * Math.sin(th * 2 + seed) + 0.5 * q);
    return Math.max(Math.hypot(u, v) - r - out * q ** 1.2 - 0.0075 * q * w, -p[0] * d[0] - p[1] * d[1] - p[2] * d[2], (t - 1 - 0.07 * w) * len) * 0.7; };
  f.b = [0, 1, 2].map((i) => Math.min(a[i], e[i]) - r - out - 0.02).concat([0, 1, 2].map((i) => Math.max(a[i], e[i]) + r + out + 0.02)); f.slack = 0; return f;
}
/** Buttons along a line that lies on a body. */
export const buttons = (body, pts, n, r = 0.0085) => spline(pts, n - 1).map((p) => { const q = snap(body, p), o = normalAt(body, q, 0.008); return [ellipsoid(V.mad(q, o, 0.002), [r, r * 0.62, r], M3.alongY(o)), 0.0015]; });
/** A sheet of paper or a roll of paper. */
export function roll(a, b, r = 0.022, { turns = 2.4 } = {}) {
  const u = V.norm(V.sub(b, a)), R = M3.alongY(u), cut = []; for (const [p, s] of [[a, -1], [b, 1]]) cut.push([tube(Array.from({ length: 40 }, (_, i) => { const t = i / 39, q = t * turns * 2 * Math.PI, k = r * (0.22 + 0.66 * t); return [...V.add(V.mad(p, u, s * 0.001), M3.apply(R, [Math.sin(q) * k, 0, Math.cos(q) * k])), r * 0.075]; })), 0.001]);
  const c = cone(a, b, r), g = cutter((x, y, z) => { const t = V.dot(V.sub([x, y, z], a), u); return Math.max(-t, t - V.dist(a, b)); });
  return carve(intersect(c, g, 0.002), cut);
}

/* ------------------------------------------------------------------------------------------------ hair, in the frame of the head */

/** One of the rolls over the ear of a wig: a cylinder lying from front to back whose ends show the winding. `s` side. */
export function curlRoll(s, y, z, { r = 0.0165, len = 0.05, x = 0.083, drop = 0.006, lean = 0 } = {}) {
  const a = [x * s, y - drop, z - len / 2], b = [(x - 0.003 + lean) * s, y, z + len / 2], out = V.norm([0.35 * s, 0.05, 1]);
  return union(0.0015, cone(a, b, r * 0.92, r), snail(V.mad(b, out, r * 0.35), out, r * 1.02, { turns: 1.5, hand: -s, at: 90, thick: 0.27, rise: 0.28 }), ...[-0.55, 0.15, 0.7].map((t) => torus(V.lerp(a, b, (t + 1) / 2), r * 0.93, r * 0.14, M3.alongY(V.norm(V.sub(b, a))))));
}
/** The queue: hair drawn together at the nape by a bow of ribbon, falling on the back. */
export function queue({ at = [0, -0.05, -0.112], len = 0.2, r = 0.015, bow = 1, sway = 0 } = {}) {
  const L = [[...at, r * 1.15]]; for (let i = 1; i <= 4; i++) L.push([at[0] + sway * (i / 4) ** 2, at[1] - len * i / 4, at[2] - 0.02 * Math.sin(i / 4 * 2.2), r * (1.05 - 0.17 * i)]);
  const out = [0, 0, -1], g = [waveLock(L, () => out, { strands: 3, wind: 1.6, thin: 0.6 })];
  if (bow) g.push(torus(at, r * 0.95, 0.005, M3.rotX(8)), ...both((s) => ellipsoid([at[0] + 0.026 * s, at[1] + 0.004, at[2] - 0.012], [0.024, 0.012, 0.007], M3.euler(-12 * s, 0, 16 * s))), ...both((s) => limb([[at[0] + 0.006 * s, at[1], at[2] - 0.014, 0.006], [at[0] + 0.024 * s, at[1] - 0.05, at[2] - 0.022, 0.0075], [at[0] + 0.03 * s, at[1] - 0.085, at[2] - 0.02, 0.004]])));
  return union(0.003, ...g);
}
/**
 * Hair drawn back from the face to the nape: a cap with grooves, higher over the brow, with a hairline.
 * `top` how much it rises over the brow, `side` its width at the temples, `line` height of the hairline, `back` depth of the back of the head.
 */
export function drawn({ top = 0.012, side = 0, line = 0.078, back = 0, n = 40, deep = 0.0032, seed = 1, puff = 0.02, rise = 0, temple = 0.05 } = {}) {
  let f = union(puff, ellipsoid([0, 0.038, -0.024 - back * 0.4], [0.089 + side, 0.1, 0.1 + back]), ellipsoid([0, 0.098 + rise, 0.026], [0.06 + side * 0.6, 0.032 + top, 0.054 + top * 0.4]), ...both((s) => ellipsoid([(0.068 + side * 0.8) * s, 0.036, 0.008], [0.0235, 0.056, 0.046])));
  f = intersect(f, cutter((x, y, z) => { const a = Math.abs(x), l = line - 0.006 - temple * smoothstep(0.028, 0.066, a) - 0.9 * Math.max(0, a - 0.066) - 1.6 * Math.max(0, 0.05 - Math.max(z, 0.012)); return z > 0.012 ? (l - y) * 0.62 : -0.056 - y + 0.4 * z; }), 0.008);
  return combed(f, { pole: [0, -0.03, -0.1], up: [0, 0.55, -1], front: [0, 1, 0], n, deep, seed });
}
/** Rolls over the ears on both sides: `list` of [height, depth, radius, length]. */
export const rolls = (list) => both((s) => union(0.002, ...list.map(([y, z, r = 0.0165, len = 0.05, x = 0.086]) => curlRoll(s, y, z, { r, len, x }))));
/** Loose locks laid on the head: `list` of [knots [azimuth, elevation, lift, width factor], width, options]. */
export function strands(list, { c, r } = {}) { const h = comb(c, r); for (const [k, w, o] of list) h.lay(k, w, o); return union(0.0025, ...h.locks); }

/* ------------------------------------------------------------------------------------------------ the man, dressed */

/**
 * @param {Object} o
 * @param {Object} o.R the skeleton (`rig`)
 * @param {{yaw: number, pitch: number, roll?: number, shift?: number[], size?: number, face: Object, hair: Function}} o.head
 * @param {{L: Object, R: Object}} o.hands `{ kind, dir?, back }` @param {number} [o.fat] 0..1
 * @param {{open?: number[], braid?: number, collar?: number, lapel?: number, cuff?: number}} [o.coat] half width of the opening at waist, breast and neck, metres
 * @param {{low?: number, buttons?: number, flap?: number}} [o.vest] @param {'shoes'|'boots'} [o.feet]
 * @param {Array} [o.stars] `[a, b, size, form]` on the left breast: metres to his left, height over the pelvis @param {{from: 'L'|'R', w: number, knot: boolean}} [o.sash]
 */
export function courtier(o) {
  const S = o.R, { P, N, up, Sx, Cz, Px, Pz, sh, el, wr, hip, knee, ankle, toe, kf } = S, fat = o.fat ?? 0.2, seed = o.seed || 1;
  const Cx = Sx, H = V.dist(N, P), Mz = V.norm(V.lerp(Pz, Cz, 0.5)), Mx = V.norm(V.lerp(Px, Cx, 0.5));
  const CR = M3.fromAxes(Cx, up, Cz), PR = M3.fromAxes(Px, V.cross(Pz, Px), Pz), MR = M3.fromAxes(orth(Mx, up), up, V.cross(orth(Mx, up), up));
  const at = (F, base) => (a, b, c) => V.add(base, V.add(V.mul(F[0], a), V.add(V.mul(F[1], b), V.mul(F[2], c)))), C = at([Cx, up, Cz], V.lerp(P, N, 0.66)), B = at([MR ? [MR[0], MR[3], MR[6]] : Mx, up, [MR[2], MR[5], MR[8]]], V.lerp(P, N, 0.33)), Q = at([Px, [0, 1, 0], Pz], P);
  // where a point lies on the trunk: a to his left of the spine, b metres over the pelvis, c in front of it
  const loc = (x, y, z) => { const d = [x - P[0], y - P[1], z - P[2]], b = d[0] * up[0] + d[1] * up[1] + d[2] * up[2], k = smoothstep(0, 1, b / H), ax = [0, 1, 2].map((i) => Px[i] + (Cx[i] - Px[i]) * k), az = [0, 1, 2].map((i) => Pz[i] + (Cz[i] - Pz[i]) * k), e = [d[0] - up[0] * b, d[1] - up[1] * b, d[2] - up[2] * b]; return [e[0] * ax[0] + e[1] * ax[1] + e[2] * ax[2], b, e[0] * az[0] + e[1] * az[1] + e[2] * az[2]]; };
  const on = (a, b, c) => { const k = smoothstep(0, 1, b / H), ax = V.norm(V.lerp(Px, Cx, k)), az = V.norm(V.lerp(Pz, Cz, k)); return V.add(V.mad(P, up, b), V.add(V.mul(ax, a), V.mul(az, c))); };

  const flat = { L: { dir: [0, 0, 1], back: [0, 1, 0], kind: 'rest' }, R: { dir: [0, 0, 1], back: [0, 1, 0], kind: 'rest' } };
  const hands = {}, fs = {}; for (const q of ['L', 'R']) { const h = { ...flat[q], ...(o.hands?.[q] || {}) }; hands[q] = { ...h, dir: h.dir || V.sub(wr[q], el[q]) }; fs[q] = { toe: toe[q], up: [0, 1, 0] }; }
  const m = man({ s: 1, girth: 1.2, pelvis: P, pelvisFront: Pz, neck: N, chestFront: Cz, hip, knee, ankle, kneeFront: kf, sh, el, wr, foot: fs, hand: hands, head: { at: V.add(N, [0, 0.2, 0]), look: Cz, up: [0, 1, 0], face: sphere([0, 0, 0], 0.05), hairField: sphere([0, 0, 0], 0.02) } });

  /* ---- the trunk under the clothes */
  const trunk = union(0.055,
    ellipsoid(C(0, 0.0, 0.004), [0.15 + 0.012 * fat, 0.165, 0.108 + 0.014 * fat], CR), ellipsoid(C(0, 0.09, -0.018), [0.14, 0.075, 0.08], CR),
    ellipsoid(B(0, 0.01, 0.006 + 0.03 * fat), [0.134 + 0.03 * fat, 0.15, 0.1 + 0.042 * fat], MR), ellipsoid(Q(0, 0.02, 0.0), [0.152 + 0.014 * fat, 0.105, 0.112 + 0.014 * fat], PR),
    ...both((d) => ellipsoid(Q(0.075 * d, -0.03, -0.035), [0.085, 0.085, 0.09], PR)),
    ...['L', 'R'].map((q) => cone(V.add(V.mad(N, up, 0.012), V.mul(Cz, -0.022)), V.mad(sh[q], up, 0.004), 0.044, 0.045)), cone(V.mad(sh.L, Cz, -0.02), V.mad(sh.R, Cz, -0.02), 0.046));
  const wear = [];

  /* ---- breeches to under the knee, stockings, shoes */
  let legsAll = [];
  for (const q of ['L', 'R']) {
    const h = hip[q], k = knee[q], a = ankle[q], d = q === 'L' ? 1 : -1, dt = V.norm(V.sub(k, h)), ds = V.norm(V.sub(a, k)), front = orth(kf[q], dt), side = V.mul(V.cross(dt, front), d), bend = V.dot(dt, ds);
    const th = union(0.034, cone(h, k, 0.09 + 0.012 * fat, 0.059 + 0.004 * fat), ellipsoid(V.mad(V.lerp(h, k, 0.46), front, 0.013), [0.083 + 0.012 * fat, 0.225, 0.086 + 0.012 * fat], M3.alongY(dt, front)), cone(k, V.mad(k, ds, 0.085), 0.059 + 0.004 * fat, 0.059 + 0.003 * fat), ellipsoid(V.mad(V.mad(k, V.norm(V.sub(dt, ds)), 0.017), ds, 0.008), [0.046, 0.054, 0.034], M3.alongY(V.norm(V.add(dt, ds)), V.norm(V.sub(dt, ds)))));
    const wr1 = (x, y, z) => { const p = [x - k[0], y - k[1], z - k[2]], t = V.dot(p, dt), u = V.dot(p, ds), f = V.dot(p, front), s = V.dot(p, side), an = Math.atan2(s, f), n = noise3(x * 14 + seed, y * 14, z * 14);
      // creases that run round the hollow of the knee and die on its front; long ones out of the groin; a pull over the thigh
      const back = 0.5 + 0.5 * smoothstep(0.4, -0.7, f / 0.07), near = Math.exp(-(((t + 0.05) / 0.09) ** 2)) + 0.7 * Math.exp(-(((u - 0.045) / 0.04) ** 2)), big = noise3(x * 6 + seed * 2, y * 6 + d, z * 6);
      return 0.0075 * near * back * (1 - bend * 0.25) * fold((t - u * 0.5) * 17 + 0.45 * n + 0.5 * big + 0.42 * Math.abs(an), 1.4) + 0.0105 * smoothstep(-0.1, -0.33, t) * fold(an * 0.95 * d + t * 6 + 0.4 * n + (seed + d) * 0.37, 1.35) + 0.0055 * smoothstep(-0.05, -0.13, t) * smoothstep(-0.38, -0.22, t) * fold(t * 6 + an * 0.62 * d + 0.3 * n + 1.1 * big + seed * 0.2, 1.4) + 0.0032 * smoothstep(0.045, 0.075, u) * fold(an * 3.6 + 0.4 * n, 1.2); };
    const br = intersect(grown(th, wr1, 0.034), cutter((x, y, z) => V.dot(V.sub([x, y, z], k), ds) - 0.088), 0.006);
    const calf = offset(m.legs[q].field, 0.002 + 0.006 * Math.max(0, fat)); legsAll.push(union(0.02, th, calf));
    if (o.feet === 'boots') {
      const top = V.mad(k, ds, 0.075), sleeve = union(0.02, offset(m.legs[q].field, 0.011), cone(top, V.lerp(k, a, 0.92), 0.06, 0.05), cone(V.lerp(k, a, 0.8), a, 0.05, 0.043)), g = grown(sleeve, (x, y, z) => { const t = V.dot(V.sub([x, y, z], a), ds), n = noise3(x * 12, y * 12, z * 12); return 0.011 * Math.exp(-(((t + 0.045) / 0.05) ** 2)) * fold(t * 24 + n * 1.1 + 0.35 * Math.sin(3 * Math.atan2(x - a[0], z - a[2]))) + 0.004 * fold(t * 7 + n) * smoothstep(-0.1, -0.2, t); }, 0.016);
      const bt = intersect(g, cutter((x, y, z) => -V.dot(V.sub([x, y, z], top), ds)), 0.004);
      wear.push([br, 0.004], [bt, 0.003], [torus(V.mad(top, ds, 0.006), 0.06, 0.008, M3.alongY(ds)), 0.005], [shoe(a, toe[q], o.footUp?.[q] || [0, 1, 0], { buckle: false, wide: 1.06 }), 0.02]);
    } else {
      const band = V.mad(k, ds, 0.084); wear.push([calf, 0.003], [br, 0.003], [torus(band, 0.0565, 0.0095, M3.alongY(ds)), 0.003]);
      const bs = (t) => V.add(V.mad(k, ds, t), V.mul(side, 0.062)); wear.push(...buttons(br, [bs(0.066), bs(0.03), bs(-0.01), V.mad(bs(-0.01), dt, -0.035)], 4, 0.0075));
      wear.push([shoe(a, toe[q], o.footUp?.[q] || [0, 1, 0]), 0.006]);
    }
  }
  const legs = union(0.02, ...legsAll);

  /* ---- waistcoat, with its two flaps over the lap */
  const lowV = o.vest?.low ?? 0.005, flap = o.vest?.flap ?? 0.05, core = union(0.05, trunk, cone(C(0, 0.02, 0.012), Q(0, 0.07, 0.012 + 0.016 * fat), 0.112, 0.112 + 0.016 * fat), ...['L', 'R'].map((q) => cone(hip[q], V.lerp(hip[q], knee[q], 0.4), 0.094, 0.086)));
  const vest = intersect(grown(offset(core, 0.012 + 0.004 * fat), (x, y, z) => { const [a, b, c] = loc(x, y, z), n = noise3(x * 11 + 3, y * 11, z * 11); return c > 0 ? 0.0088 * smoothstep(0.36, 0.12, b) * smoothstep(-0.05, 0.06, b) * fold(b * 15 + 1.6 * Math.abs(a) + n * 0.9) + 0.004 * smoothstep(0.012, 0.004, Math.abs(a)) + 0.031 * smoothstep(0.12, 0.0, b) : 0; }, 0.04),
    cutter((x, y, z) => { const [a, b, c] = loc(x, y, z); return Math.max((lowV - flap * smoothstep(0.0, 0.1, Math.abs(a)) - b) * 0.9, b - H - 0.02, -c - 0.03); }), 0.005);
  wear.push([vest, 0.003], ...buttons(vest, [on(0.004, lowV + 0.05, 0.2), on(0.004, 0.24, 0.24), on(0.004, 0.38, 0.22)], o.vest?.buttons ?? 8, 0.0078));

  /* ---- the coat */
  const [w0, w1, w2] = o.coat?.open || [0.1, 0.07, 0.05], half = (b) => (b < 0.24 ? w0 + (w1 - w0) * smoothstep(-0.1, 0.24, b) : w1 + (w2 - w1) * smoothstep(0.24, 0.5, b)), braid = o.coat?.braid ?? 1, shift = o.coat?.shift || 0;
  const slv = {}, arms = {};
  for (const q of ['L', 'R']) {
    const a = sh[q], e = el[q], w = wr[q], du = V.norm(V.sub(e, a)), df = V.norm(V.sub(w, e)), inn = V.len(V.sub(df, V.mul(du, V.dot(du, df)))) > 0.15 ? orth(df, du) : orth(Cz, du), inF = orth(V.mul(du, -1), df), sx = V.cross(du, inn), bend = Math.max(0, 1 - V.dot(du, df));
    const elbow = sphere(V.mad(e, V.norm(V.sub(du, df)), 0.007), 0.0445), fatA = 1 + 0.1 * fat, upper = union(0.03, ellipsoid(V.mad(a, up, -0.008), [0.047 * fatA, 0.054, 0.05 * fatA], CR), cone(a, e, 0.0525 * fatA, 0.0475 * fatA), elbow), fore = union(0.026, elbow, cone(e, V.lerp(e, w, 0.9), 0.047 * fatA, 0.041));
    const cloth = (low) => (x, y, z) => { const p = [x - e[0], y - e[1], z - e[2]], t = V.dot(p, du), u = V.dot(p, df), v = Math.atan2(V.dot(p, sx), V.dot(p, inn)), n = noise3(x * 13 + seed * 3, y * 13, z * 13), big = noise3(x * 6 + seed * 5, y * 6 + 2, z * 6), i = 0.4 + 0.6 * smoothstep(-0.4, 0.7, low ? V.dot(p, inF) / 0.05 : Math.cos(v));
      if (!low) return 0.019 * i * Math.exp(-((t / 0.085) ** 2)) * (0.45 + 0.75 * bend) * fold(t * 25 + 0.35 * v + n * 0.9) + smoothstep(-0.03, -0.12, t) * (0.0105 * fold(t * 10.5 + 0.42 * Math.abs(v) + big * 1.7 + 0.31 * seed + (q === 'L' ? 0.4 : 0), 1.3) + 0.004 * fold(t * 23 - 0.5 * v + n * 1.4, 1.3));
      return 0.0165 * i * Math.exp(-(((u - 0.02) / 0.07) ** 2)) * (0.45 + 0.75 * bend) * fold(u * 24 - 0.35 * v + n) + 0.0075 * smoothstep(0.04, 0.12, u) * fold(u * 15 + 0.7 * Math.sin(v + seed) + big * 1.6, 1.3); };
    slv[q] = grown(upper, cloth(false), 0.02); arms[q] = grown(fore, cloth(true), 0.02);
  }
  const bodice = grown(offset(union(0.03, trunk, ...['L', 'R'].map((q) => cone(sh[q], V.lerp(sh[q], el[q], 0.22), 0.036, 0.032))), 0.028 + 0.004 * fat), (x, y, z) => {
    const [a, b, c] = loc(x, y, z), n = noise3(x * 9 + seed, y * 9, z * 9), A = Math.abs(a - shift);
    let h = 0.008 * smoothstep(0.1, 0.17, Math.abs(a)) * smoothstep(0.42, 0.3, b) * fold(b * 11 + 2.2 * Math.abs(a) + n * 1.2) + (c < 0 ? 0.006 * smoothstep(0.4, 0.1, b) * fold(a * 9 + b * 3 + n) : 0);
    if (c < 0) h -= 0.0045 * Math.exp(-((a / 0.004) ** 2)) + 0.0035 * Math.exp(-(((Math.abs(a) - 0.045 - 0.22 * Math.max(0, b - 0.1)) / 0.0035) ** 2)) * smoothstep(0.5, 0.42, b);
    // the braid along both edges: a cord, then leaves in two rows as in a herring's bones
    if (braid && c > 0 && b > -0.12) { const e = A - half(b); if (e > -0.01 && e < 0.09) h += 0.006 * smoothstep(0.09, 0.0, e); if (e > 0 && e < 0.07) { const j = e / 0.029, r = Math.floor(j), f = j - r; h += 0.0098 * braid * (e < 0.006 ? 0.8 : r < 2 ? fold((b + (r ? -1 : 1) * 0.029 * (f - 0.5) * 1.15) / 0.0235, 2.0) * smoothstep(0, 0.14, f) * smoothstep(1, 0.86, f) : 0.6 * smoothstep(0.07, 0.064, e)); } }
    return h; }, 0.016);
  const lowC = o.coat?.low ?? -0.02, gap = cutter((x, y, z) => { const [a, b, c] = loc(x, y, z), g = c > 0.0 ? half(b) - Math.abs(a - shift) : -0.06 - c; return Math.max(Math.min(g, 0.2), (lowC - b) * 0.9, b - H - 0.035); });
  // the cut touches only the bodice: a sleeve that lies before the breast stays whole
  const coat = union(0.012, intersect(union(0.03, bodice, slv.L, slv.R), gap, 0.004), arms.L, arms.R);
  wear.push([coat, 0.002]);
  for (const q of ['L', 'R']) {
    const e = el[q], w = wr[q], d = V.norm(V.sub(w, e)), L = V.dist(e, w), out = orth(V.mul(V.sub(V.lerp(sh[q], w, 0.5), e), -1), d), A = V.mad(e, d, L * 0.56), Z = V.mad(e, d, L * 0.93), cf = o.coat?.cuff ?? 1;
    const c0 = union(0.004, cone(V.mad(A, d, 0.055), V.mad(Z, d, -0.055), 0.0585 * cf, 0.058 * cf)), c1 = grown(c0, (x, y, z) => { const t = V.dot(V.sub([x, y, z], A), d); return braid ? 0.0082 * braid * (t < 0.008 ? 0.8 : t < 0.046 ? smoothstep(0.046, 0.04, t) * fold((Math.atan2(V.dot(V.sub([x, y, z], A), out), V.dot(V.sub([x, y, z], A), V.cross(d, out))) * 6.5 + t * 16), 1.8) : 0) : 0; }, 0.009), len = V.dist(A, Z);
    wear.push([intersect(offset(c1, 0.0), cutter((x, y, z) => { const t = V.dot(V.sub([x, y, z], A), d); return Math.max(-t, t - len); }), 0.004), 0.002]);
    wear.push(...buttons(c1, [-34, 0, 34].map((g) => V.add(V.mad(A, d, len * 0.62), V.add(V.mul(out, 0.08 * Math.cos(g * D)), V.mul(V.cross(d, out), 0.08 * Math.sin(g * D))))), 3, 0.0095));
    if (o.lace !== 0) wear.push([lace(V.mad(Z, d, -0.014), d, { r: 0.032, out: 0.022, len: 0.046 * (o.lace || 1), seed: seed + (q === 'L' ? 1 : 2) }), 0.003]);
    wear.push([cone(V.mad(Z, d, -0.03), w, 0.03, 0.027), 0.006], [handClay(wr[q], V.norm(hands[q].dir), hands[q].back, q === 'L' ? 'R' : 'L', hands[q].kind, 1).field, 0.008]);
  }
  // the standing collar, open in front
  const cl = o.coat?.collar ?? 0.042, nb = V.mad(N, up, 0.006), row = (h, r, dz) => Array.from({ length: 13 }, (_, i) => { const a = (38 + (i / 12) * 284) * D; return V.add(V.mad(nb, up, h - 0.03 * Math.max(0, Math.cos(a))), V.add(V.mul(Cx, Math.sin(a) * r), V.mul(Cz, Math.cos(a) * r * 1.06 - 0.012 + dz))); });
  const collar = o.coat?.fall ? sheet([row(0.0, 0.074, 0), row(cl, 0.075, 0), row(cl + 0.008, 0.084, 0), row(cl * 0.5, 0.1, 0), row(-0.012, 0.116, 0.004)], { nu: 60, nv: 24, thick: 0.0105, side: -1 }) : sheet([row(-0.012, 0.079, 0), row(cl * 0.5, 0.075, 0), row(cl, 0.079, 0)], { nu: 60, nv: 12, thick: 0.013, side: -1 });
  wear.push([collar, 0.004]);

  /* ---- the ribbon of an order, stars */
  const soFar = add(trunk, wear.slice()), skin = union(0.004, offset(union(0.03, trunk, ...['L', 'R'].map((q) => cone(sh[q], V.lerp(sh[q], el[q], 0.22), 0.036, 0.032))), 0.037 + 0.004 * fat));
  if (o.sash) {
    const s = o.sash.from === 'L' ? 1 : -1, w = o.sash.w ?? 0.095, e = o.sash.end ?? 0.09, p = (a, b, c) => on(a * s, b, c), front = o.sash.front ? o.sash.front.map((q) => on(...q)) : [p(0.12, H - 0.0, -0.02), p(0.105, H - 0.035, 0.08), p(0.065, 0.395, 0.17), p(-0.005, 0.3, 0.2), p(-0.085, 0.21, 0.18), p(-0.15, 0.145, 0.09), p(-0.175, e, 0.0)], bk = [p(0.12, H - 0.0, -0.02), p(0.1, 0.44, -0.12), p(0.02, 0.3, -0.17), p(-0.09, 0.14, -0.15), p(-0.175, e, 0.0)];
    for (const L of o.sash.back === false ? [front] : [front, bk]) { const st = strapOn(L, { w, t: 0.013, body: skin, n: 44 }); const line = st.line; wear.push([grown(st, (x, y, z) => { let b = 9, v = 0; for (let i = 0; i < line.length - 1; i += 2) { const r = V.dist(line[i], [x, y, z]); if (r < b) { b = r; const t = V.norm(V.sub(line[i + 1], line[i])); v = V.dot(V.sub([x, y, z], line[i]), V.norm(V.cross(t, normalAt(skin, line[i], 0.01)))); } } return (o.sash.deep ?? 0.0055) * fold(v / (w / (o.sash.folds ?? 1.6)) + 0.3 + 0.7 * noise3(x * 4 + seed, y * 4, z * 4), 1.35) + 0.003 * smoothstep(w * 0.4, w * 0.46, Math.abs(v)); }, 0.007), 0.002]); }
  }
  const face3 = soFar; for (const [a, b, size, form, tilt = 0] of o.stars || []) wear.push([star(face3, on(a, b, 0.24), V.norm(V.lerp(Pz, Cz, 0.7)), V.norm(V.add(up, V.mul(Cx, tilt))), size, form), 0.0015]);

  /* ---- neck and head */
  const h = o.head, yaw = h.yaw * D , pt = h.pitch * D, look = [Math.sin(yaw) * Math.cos(pt), Math.sin(pt), Math.cos(yaw) * Math.cos(pt)], side = V.norm(V.cross([0, 1, 0], look)), hy = V.norm(V.mad(V.cross(look, side), side, Math.sin((h.roll || 0) * D))), hx = V.cross(hy, look), HR = M3.fromAxes(hx, V.cross(look, hx), look), hs = h.size ?? 1;
  const Hc = h.at || V.add(V.mad(N, V.norm(V.add(V.mul(up, 1), V.mul(look, 0.14))), 0.172), h.shift || [0, 0, 0]), Hd = (p) => V.add(Hc, M3.apply(HR, V.mul(p, hs)));
  const fc = h.portrait ? portrait('man', h.portrait) : visage({ male: 1, ...h.face }), ear = both((s) => [ellipsoid([0.0745 * s * (h.face.width || 1), -0.006, -0.006], [0.0075, 0.031, 0.018], M3.euler(-20 * s, 0, 8 * s)), 0.004]), hd = h.ears === false ? fc : carve(add(fc, ear), both((s) => [ellipsoid([0.082 * s * (h.face.width || 1), -0.003, -0.002], [0.005, 0.019, 0.0095], M3.euler(-20 * s, 0, 8 * s)), 0.004]));
  const nk = V.mad(N, Cz, -0.012), stock = cone(V.mad(N, up, 0.012), V.lerp(N, Hd([0, -0.06, -0.012]), 0.62), 0.063 + 0.006 * fat, 0.06 + 0.006 * fat);
  wear.push([cone(nk, Hd([0, -0.03, -0.022]), 0.06 + 0.008 * fat, 0.055 + 0.006 * fat), 0.02], [grown(stock, (x, y, z) => 0.0035 * fold(V.dot(V.sub([x, y, z], N), up) * 44 + 0.6 * Math.sin(Math.atan2(x - N[0], z - N[2]) * 2)), 0.005), 0.004]);
  if (o.jabot !== 0) { const jl = o.jabot?.len ?? 0.16, jw = o.jabot?.w ?? 0.034, pj = (b, w) => [...V.mad(snap(vest, on(shift * 0.5, b, 0.18)), Cz, 0.004), w]; wear.push([jabot([[...V.mad(V.mad(N, up, 0.03), Cz, 0.062), jw * 0.7], pj(H - 0.045, jw), pj(H - 0.045 - jl * 0.5, jw * 0.9), pj(H - 0.045 - jl, jw * 0.5)], Cz, Cx, { seed, rows: o.jabot?.rows ?? 5, deep: o.jabot?.deep ?? 0.02 }), 0.004]); }
  const headF = posed(union(0.004, hd, ...[h.hair].flat()), HR, Hc, hs); wear.push([headF, 0.006]);

  const field = add(trunk, wear), body = union(0.01, bodice, slv.L, slv.R, arms.L, arms.R, legs);
  return { field, body, bodice, trunk, legs, vest, skin, coat, m, at: Hc, HR, Hd, S, on, loc, hands: m.hands, look, H, Cx, Cz, Px, Pz, up, N, P };
}

/** Where a gripping hand holds a rod: middle of the fist and the direction from the little finger to the thumb. */
export function grip(wrist, dir, back, side) { const y = V.norm(dir), z = orth(back, y), x = V.mul(V.cross(y, z), side === 'L' ? 1 : -1); return { c: V.add(wrist, V.add(V.mul(y, 0.078), V.add(V.mul(z, -0.022), V.mul(x, 0.004)))), x, y, z }; }

/**
 * The skirts of the coat as cloth: `top` and `low` lines of points (his front edge first, round the hip to the back), `mid` lines between.
 * `braid` draws the embroidery along the front edge and the hem.
 */
export function tails(rows, { body = null, side = 1, seed = 1, n = 4, amp = 0.02, thick = 0.014, braid = 1, gap = 0.012, nu = 64, nv = 64, start = 0.15, hold = null } = {}) {
  const f = sheet(rows, { nu, nv, thick, body, gap, side, hem: 1.25, hold, fold: (u, v) => {
    const q = u * n + 0.18 * Math.sin(v * 3.4 + seed) + 0.3 * seed, k = 0.6 + 0.7 * hash(seed, Math.floor(q)), h = amp * (2 * k * fold(q, 1.5) - 0.9) * (start + (1 - start) * smoothstep(0, 0.65, v)) * smoothstep(-0.02, 0.1, u) * smoothstep(1.02, 0.9, u);
    return h; } });
  if (!braid) return f;
  // two rows of leaves along the front edge, on the outer side: laid as small ridges
  const at = (u, v) => { u = Math.max(0, Math.min(1, u)) * nu; v = Math.max(0, Math.min(1, v)) * nv; const i = Math.min(nu - 1, Math.floor(u)), j = Math.min(nv - 1, Math.floor(v)), a = u - i, b = v - j, g = (p, q) => f.at(p / nu, q / nv); return V.lerp(V.lerp(g(i, j), g(i + 1, j), a), V.lerp(g(i, j + 1), g(i + 1, j + 1), a), b); };
  const list = [], W = 22, wide = (v) => 0.034 / Math.max(0.02, V.dist(at(0.02, v), at(0.14, v)) / 0.12); for (let i = 1; i < W; i++) { const v = i / W * 0.97, k = wide(v), e = 0.012, a = at(e + 0.1 * k, v), b = at(e + k, v + 0.022), c = at(e + 1.9 * k, v), o = V.mul(V.norm(V.cross(V.sub(c, a), V.sub(at(e + k, v + 0.05), at(e + k, v)))), side * thick * 0.5); for (const [p, q] of [[a, b], [c, b]]) list.push(cone(V.add(p, o), V.add(q, o), 0.0052, 0.0064)); }
  return add(f, [[union(0.001, ...list), 0.0015]]);
}
/** A three-cornered hat; `c` the middle of its brim, `R` its frame (y out of the crown, z towards the front corner). */
export function tricorne(c, R, s = 1) {
  const inv = [R[0], R[3], R[6], R[1], R[4], R[7], R[2], R[5], R[8]], f = (x, y, z) => {
    const p = M3.apply(inv, [(x - c[0]) / s, (y - c[1]) / s, (z - c[2]) / s]), a = Math.atan2(p[0], p[2]), q = Math.hypot(p[0], p[2]), corner = 0.5 + 0.5 * Math.cos(3 * a), rim = 0.112 + 0.075 * corner ** 1.6, up = 0.085 * (1 - 0.75 * corner);
    // the brim rises from the crown to its edge, less at the corners
    const t = Math.max(0, Math.min(1, (q - 0.075) / (rim - 0.075))), h = up * t ** 1.3, brim = Math.max(Math.abs(p[1] - h) * 0.72 - 0.0055 - 0.003 * smoothstep(0.86, 1, t), q - rim, 0.06 - q), e = Math.hypot(p[0], p[1] * 0.95 - 0.004, p[2]) - 0.088, crown = Math.max(Math.abs(e) - 0.006, -p[1] - 0.004);
    return Math.min(brim, crown) * s * 0.72; };
  f.b = [0, 1, 2].map((i) => c[i] - 0.21 * s).concat([0, 1, 2].map((i) => c[i] + 0.21 * s)); f.slack = 0; return f;
}
/** An open book: `c` the middle of its spine, `up` along the spine, `n` out of the pages; each leaf `w` x `h`, opened by `a` degrees from flat. */
export function book(c, up, n, w = 0.075, h = 0.1, a = 12, t = 0.011) {
  const y = V.norm(up), z = orth(n, y), x = V.cross(y, z), R = M3.fromAxes(x, y, z), L = [];
  for (const s of [1, -1]) { const Q = M3.mul(R, M3.rotY(a * s * -1)), m = V.add(c, M3.apply(Q, [w * 0.5 * s, 0, 0])); L.push(box(m, [w * 0.5, h * 0.5, t * 0.5], 0.003, Q), box(V.add(m, M3.apply(Q, [0.002 * s, 0, -t * 0.62])), [w * 0.5 + 0.005, h * 0.5 + 0.005, 0.0028], 0.002, Q)); for (let i = 0; i < 6; i++) L.push(box(V.add(m, M3.apply(Q, [0.004 * s, h * (0.34 - 0.13 * i), t * 0.52])), [w * 0.34, 0.0022, 0.0022], 0.001, Q)); }
  return union(0.002, ...L);
}
export { V, M3, sphere, cone, torus, box, spline, tube, union, add, carve, intersect, offset, hash, noise3, smoothstep, sheet, strapOn, posed, snap, normalAt, man, handClay, visage, waveLock, snail, comb, combed, grown };
