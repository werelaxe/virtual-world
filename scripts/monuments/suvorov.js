/**
 * Alexander Suvorov as Mars, by Mikhail Kozlovsky (1801), Suvorov Square. In clay, from photographs (cameras: suvorov.marks.json,
 * lib/solve.mjs). Three casts from this module: the god with sword, shield and cloak (`--parts=mars`), the altar with the crowns and the
 * scabbard before it (`--parts=altar`), and the gilded relief of the pedestal (suvorov-genii.js).
 *
 * What makes it this monument and no other: a beardless young Roman who looks away over his right shoulder while the sword crosses in front
 * of him to the left; a helmet with a peak and a rolled plume whose tongues fall to the shoulder blades; thighs and sleeves in lames, the
 * greaves plain; the monogram of Paul on the breast under a cloak pinned on the right shoulder; the oval shield with the double eagle that
 * covers a three-sided altar with the tiara and the crowns of Sardinia and Naples.
 *
 * Frame: metres of a figure whose plume ends at 1.9, y = 0 on the round bronze plinth, +z the way the breast faces, +x his left.
 */
import { V, M3, sphere, ellipsoid as ball, cone, torus, box, union, add, carve, intersect, offset, displace, move, scale, hash, noise3, smoothstep } from '../horse-tamers/lib/sdf.js';
import { photo, meetAll } from '../garden-statues/lib/photo.js';
import { trunk, leg, arm, shoulders, frame, wide } from '../garden-statues/lib/body.js';
import { limb, hold } from '../garden-statues/lib/anatomy.js';
import { visage } from '../garden-statues/lib/visage.js';
import { waveLock } from '../garden-statues/lib/hair.js';
import { snap, strap } from '../horse-tamers/lib/clay.js';
import { sheet } from '../horse-tamers/lib/drape.js';

const P02 = photo({ eye: [10.121, -1.790, 46.519], yaw: 12.00, pitch: -1.77, roll: -1.15, focal: 10729.8, size: [960, 1280] });
const P01 = photo({ eye: [16.813, -1.794, 36.932], yaw: 24.63, pitch: -2.08, roll: -2.08, focal: 10635.6, size: [960, 1280] });
const S04 = photo({ eye: [11.507, -1.780, 31.244], yaw: 19.98, pitch: -4.47, roll: 0.21, focal: 9279.1, size: [960, 720] });
const S06 = photo({ eye: [12.348, -1.784, 8.334], yaw: 56.10, pitch: -9.80, roll: -0.29, focal: 8328.4, size: [960, 1263] });
const P05 = photo({ eye: [-11.690, -1.796, 19.065], yaw: -29.64, pitch: -6.51, roll: -1.57, focal: 7644.9, size: [960, 1280] });
const about = (yaw, o = {}) => ({ yaw, pitch: o.pitch ?? -6, roll: 0, dist: 9, target: o.at || [0.02, 0.94, 0], span: o.span || 2.1, aspect: o.aspect || 0.62 });
/** The view of a photograph cut to a rectangle of its pixels. */
const cut = (P, x0, y0, x1, y1, dist) => { const { o, d } = P.ray((x0 + x1) / 2, (y0 + y1) / 2); return { yaw: Math.atan2(-d[0], -d[2]) * 180 / Math.PI, pitch: Math.asin(-d[1]) * 180 / Math.PI, roll: P.roll0 || 0, dist, target: V.mad(o, d, dist), span: (y1 - y0) * dist / P.focal, aspect: (x1 - x0) / (y1 - y0) }; };
export const VIEWS = { c02: cut(P02, 320, 140, 540, 575, 47.6), c01: cut(P01, 370, 70, 640, 570, 40.6), c06: cut(S06, 100, 30, 780, 1090, 15), c05: cut(P05, 560, 220, 920, 900, 22.4), c04: cut(S04, 300, 70, 590, 600, 33.3), h04: cut(S04, 310, 80, 530, 260, 33.3), h06: cut(S06, 190, 20, 700, 560, 15), p02: P02.view(47.6), p01: P01.view(40.6), s04: S04.view(33.3), s06: S06.view(15), p05: P05.view(22.4), front: about(15), left: about(75), right: about(-75), back: about(180), back2: about(140), headl: about(20, { at: [-0.08, 1.62, 0.1], span: 0.72, aspect: 1, pitch: -10 }), headf: about(-40, { at: [-0.1, 1.62, 0.1], span: 0.72, aspect: 1, pitch: -10 }), shield: about(48, { at: [0.24, 1.05, 0.1], span: 0.75, aspect: 0.8, pitch: -4 }), chest: about(15, { at: [-0.05, 1.2, 0.2], span: 0.75, aspect: 1, pitch: -8 }), altar: about(45, { at: [0.2, 0.42, 0.05], span: 0.95, aspect: 0.7, pitch: -8 }), altarb: about(170, { at: [0.2, 0.42, 0.05], span: 0.95, aspect: 0.7, pitch: -8 }), hand: about(20, { at: [-0.09, 1.25, 0.7], span: 0.36, aspect: 1, pitch: -10 }), handb: about(-60, { at: [-0.09, 1.25, 0.7], span: 0.36, aspect: 1, pitch: -10 }), legs: about(12, { at: [-0.08, 0.45, 0.05], span: 1.0, aspect: 0.7, pitch: -4 }) };
export const BOUNDS = [-0.62, -0.03, -0.56, 0.62, 1.96, 0.92];
export const CLOSED = true, FINE = 1.5;
/** Boxes of the face in the frame of the figure, for the recipe and the close cast. */
export const FACE = () => { const b = (pts, m) => { const q = pts.map((p) => toHead(p)); return [0, 1, 2].map((i) => +(Math.min(...q.map((v) => v[i])) - m).toFixed(4)).concat([0, 1, 2].map((i) => +(Math.max(...q.map((v) => v[i])) + m).toFixed(4))); }; return { leftEye: b([[0.014, 0.004, 0.08], [0.05, 0.004, 0.074]], 0.0105), rightEye: b([[-0.014, 0.004, 0.08], [-0.05, 0.004, 0.074]], 0.0105), lips: b([[-0.023, -0.066, 0.086], [0.023, -0.066, 0.086], [0, -0.066, 0.098]], 0.011), face: b([[-0.055, 0.036, 0.06], [0.055, 0.036, 0.06], [0, -0.122, 0.09], [0, -0.03, 0.12]], 0.006) }; };

const RAD = Math.PI / 180, E = (c, r, R) => wide(ball(c, r, R), 0.02), region = (g, b) => { g.b = b; g.slack = 0; return g; }, ALL = [-1, -0.2, -1, 1, 2.2, 1.2];

/* ------------------------------------------------------------------------------------------------ the stand */
const hip = { L: [0.004, 0.90, 0.12], R: [-0.196, 0.885, 0.1] }, knee = { L: [-0.018, 0.478, 0.15], R: [-0.232, 0.475, -0.045] }, ankle = { L: [-0.042, 0.088, 0.185], R: [-0.215, 0.095, -0.235] };
const look = { L: [-0.2, 0, 1], R: [-0.86, 0, 0.5] }, sh = { L: [0.062, 1.358, 0.06], R: [-0.288, 1.4, 0.125] }, el = { L: [0.115, 1.1, -0.06], R: [-0.262, 1.243, 0.375] }, wr = { L: [0.205, 1.02, 0.04], R: [-0.158, 1.236, 0.62] };
const SWORD = { root: [-0.023, 1.324, 0.694], tip: [0.386, 1.793, 0.357], end: [-0.128, 1.198, 0.775] }, blade = V.norm(V.sub(SWORD.tip, SWORD.end));
const PIT = [-0.088, 1.462, 0.185], CH = frame(PIT, [0, 1, -0.06], [0.06, 0, 1]);
const HEAD = [-0.126, 1.643, 0.15], HS = 0.97, HR = M3.mul(M3.rotY(-42), M3.mul(M3.rotX(-3), M3.rotZ(2)));
const toHead = (p) => V.add(HEAD, V.mul(M3.apply(HR, p), HS)), dirHead = (d) => M3.apply(HR, d);

/**
 * Lames: thin plates close to the limb [photo s06]. A broad plate and a narrow one by turns, each a hair wider at its lower edge, where it ends in a step of
 * two or three millimetres with a fine line above it; the edges sag a little to the front and no two lie quite level. `t` in metres from `a` towards `b`.
 */
function lames(f, a, b, { from, to, step, h = 0.0026, narrow = 0.3, sag = 0.006, front = [0, 0, 1], seed = 1 }) {
  const d = V.norm(V.sub(b, a)), u = V.norm(V.mad(front, d, -V.dot(front, d))), w = V.cross(d, u), edges = [from]; let n = 0;
  while (edges[edges.length - 1] < to - 0.3 * step) edges.push(Math.min(to, edges[edges.length - 1] + step * (n++ % 2 ? narrow : 1) * (0.93 + 0.14 * hash(seed, n))));
  const g = (x, y, z) => {
    const p = [x - a[0], y - a[1], z - a[2]], pu = V.dot(p, u), pw = V.dot(p, w), r = Math.hypot(pu, pw) || 1, c = pu / r, e = pw / r;
    let t = V.dot(p, d) - sag * c; if (t < from - 0.004 || t > to + 0.004) return 0;
    for (let i = 0; i + 1 < edges.length; i++) {
      const lo = edges[i], hi = edges[i + 1] + 0.0022 * (hash(seed, i, 3) - 0.5) * e; if (t > hi && i + 2 < edges.length) continue;
      const q = Math.max(0, Math.min(1, (t - lo) / (hi - lo))), broad = hi - lo > step * 0.6;
      return h * (0.12 + 0.88 * q ** 1.5) * (1 - smoothstep(hi - 0.0026, hi + 0.0012, t)) - (broad ? 0.0011 * Math.exp(-(((hi - t - 0.0095) / 0.0022) ** 2)) : 0);
    }
    return 0;
  };
  return displace(f, g, h * 1.3, 0.004);
}
/** Points round the body at angles (degrees from the front to his left) and heights, laid on the skin of `f`. */
const round = (f, c, list, out = 0.35) => list.map(([deg, y, r]) => { const d = [Math.sin(deg * RAD), 0, Math.cos(deg * RAD)], o = [c[0] + d[0] * out, y, c[2] + d[2] * out]; let t = 0; for (let i = 0; i < 60; i++) { const v = f(o[0] - d[0] * t, y, o[2] - d[2] * t); if (v < 5e-4 || t > out) break; t += v * 0.8; } return [o[0] - d[0] * t, y, o[2] - d[2] * t, r]; });

/** A shoe of soft leather: sole, instep, a band round the ankle. */
function shoe(a, toe) {
  const f = V.norm([toe[0], 0, toe[2]]), s = [f[2], 0, -f[0]], P = (z, y, x = 0) => [a[0] + f[0] * z + s[0] * x, y, a[2] + f[2] * z + s[2] * x], R = M3.fromAxes(s, [0, 1, 0], f);
  return add(union(0.03, E(P(-0.022, 0.035), [0.034, 0.04, 0.044], R), limb([[...a, 0.044], [...P(0.03, 0.064), 0.043], [...P(0.088, 0.04), 0.041], [...P(0.142, 0.027), 0.033], [...P(0.175, 0.02), 0.02]]), E(P(0.09, 0.02, 0.012), [0.05, 0.024, 0.08], R)), [
    [box(P(0.062, 0.004), [0.046, 0.005, 0.095], 0.004, R), 0.012],
    [limb(Array.from({ length: 13 }, (_, i) => { const t = i * 30 * RAD; return [...P(0.022 + Math.cos(t) * 0.056, 0.082 - 0.02 * Math.cos(t), Math.sin(t) * 0.047), 0.0055]; })), 0.004]]);
}

/* ------------------------------------------------------------------------------------------------ the god */
function figure() {
  const T = trunk([[-0.095, 0.80, 0.115, 0.15, 0.1, 0.115, 0], [-0.095, 0.88, 0.115, 0.174, 0.13, 0.128, 0], [-0.095, 0.96, 0.116, 0.172, 0.136, 0.127, 0], [-0.093, 1.08, 0.116, 0.167, 0.14, 0.117, 2], [-0.092, 1.2, 0.118, 0.177, 0.15, 0.12, 4], [-0.092, 1.31, 0.116, 0.19, 0.155, 0.126, 5], [-0.092, 1.385, 0.112, 0.183, 0.128, 0.118, 5], [-0.092, 1.435, 0.11, 0.135, 0.094, 0.098, 5], [-0.092, 1.475, 0.11, 0.078, 0.06, 0.066, 5]]);
  const legs = { L: leg({ hip: hip.L, knee: knee.L, ankle: ankle.L, front: look.L, side: 1, s: 1.14, thigh: 1.16, male: 0.8 }), R: leg({ hip: hip.R, knee: knee.R, ankle: ankle.R, front: look.R, side: -1, s: 1.14, thigh: 1.16, male: 0.8 }) };
  const armR = arm({ sh: sh.R, el: el.R, wr: wr.R, front: [0.2, 1, 0.2], s: 1.2, male: 0.8 }), armL = arm({ sh: sh.L, el: el.L, wr: wr.L, front: [0, 0.3, 1], s: 1.05, sharp: true });
  let body = shoulders(T, { C: CH, head: HEAD, skull: (p) => V.mul(M3.apply(HR, p), HS), sh, el, s: 1.08, male: 1, neck: 0.063, turn: -1 });
  body = add(body, [[E(CH.at(0.073, -0.125, 0.012), [0.09, 0.072, 0.05], CH.R), 0.05], [E(CH.at(-0.078, -0.125, 0.014), [0.09, 0.072, 0.05], CH.R), 0.05]]);
  const parts = [];

  // legs: lames down to the knee, plain greaves with a narrow band, shoes
  for (const q of ['L', 'R']) {
    const L = lames(legs[q].field, hip[q], knee[q], { from: 0.02, to: 0.405, step: 0.046, h: 0.0032, front: look[q], seed: q === 'L' ? 3 : 8 }), a = knee[q], d = V.norm(V.sub(ankle[q], a));
    parts.push([L, 0.03], [shoe(ankle[q], q === 'L' ? [-0.12, 0, 1] : [-0.97, 0, 0.1]), 0.022]);
    void d;
    const s = q === 'L' ? 1 : -1, out = V.norm(V.cross([0, 1, 0], V.norm(look[q])));      // the hinges at the outer side of every lame
    for (let i = 1; i < 9; i++) { const c = V.lerp(hip[q], knee[q], 0.06 + i * 0.1), p = snap(L, V.mad(c, out, 0.09 * s)); parts.push([sphere(p, 0.0062), 0.002]); }
  }
  // the right sleeve in lames to the elbow and over the forearm, a rolled edge at the wrist
  let A = lames(armR.field, sh.R, el.R, { from: -0.03, to: 0.3, step: 0.035, h: 0.003, front: [0.2, 1, 0.2], seed: 4 });
  A = lames(A, el.R, wr.R, { from: 0.03, to: 0.225, step: 0.038, h: 0.0028, front: [0.2, 1, 0.2], seed: 6 });
  parts.push([A, 0.012], [torus(V.lerp(el.R, wr.R, 0.9), 0.0325, 0.0065, M3.alongY(V.norm(V.sub(wr.R, el.R)), [0.1, 0.9, 0.2])), 0.004], [armL.field, 0.03]);

  // the cuirass: smooth, a raised frame round the monogram that runs out under the breast to both sides, rivets along it
  const hollow = region((x, y, z) => { const p = V.sub([x, y, z], sh.R), d = V.norm(V.sub(el.R, sh.R)); return 0.074 - Math.hypot(...V.mad(p, V.mad([1, 0, 0], d, -d[0]), -V.dot(p, V.mad([1, 0, 0], d, -d[0])) * 0.55)); }, ALL);
  const cuir = intersect(offset(union(0.03, T, E(CH.at(0.075, -0.13, 0.018), [0.095, 0.078, 0.05], CH.R), E(CH.at(-0.079, -0.13, 0.02), [0.095, 0.078, 0.05], CH.R)), 0.013), region((x, y, z) => Math.max(y - 1.445, 0.95 - y, hollow(x, y, z)), ALL), 0.005);
  parts.push([cuir, 0.004]);
  const on = (x, y, r) => { const p = CH.at(x, y, 0.25); let t = 0; for (let i = 0; i < 60; i++) { const v = cuir(...V.mad(p, CH.z, -t)); if (v < 5e-4 || t > 0.3) break; t += v * 0.8; } return [...V.mad(p, CH.z, -t), r]; };
  const seam = [-0.165, -0.14, -0.115, -0.085, -0.06, -0.043, -0.035, -0.022, 0, 0.022, 0.035, 0.043, 0.06, 0.085, 0.115, 0.14], drop = (x) => { const a = Math.abs(x); return a < 0.036 ? -0.226 + 0.03 * (a / 0.036) ** 2 : -0.176 - 0.028 * Math.sin(Math.min(1, (a - 0.036) / 0.09) * 1.57); };
  parts.push([limb(seam.map((x) => on(x, drop(x), 0.0042))), 0.003], [limb([on(-0.036, -0.188, 0.004), on(-0.04, -0.15, 0.004), on(-0.036, -0.11, 0.004)]), 0.003], [limb([on(0.036, -0.188, 0.004), on(0.04, -0.15, 0.004), on(0.036, -0.11, 0.004)]), 0.003]);
  for (const x of [-0.15, -0.13, -0.11, -0.09, -0.07, 0.07, 0.09, 0.11, 0.13]) parts.push([sphere(on(x, drop(x) + 0.011, 0).slice(0, 3), 0.0042), 0.0015]);
  // П under a small crown: Paul's initial
  for (const l of [[[-0.018, -0.138], [-0.017, -0.12], [-0.0145, -0.103]], [[0.012, -0.103], [0.0125, -0.122], [0.0155, -0.135], [0.021, -0.137]], [[-0.023, -0.106], [-0.012, -0.1015], [0.008, -0.1025], [0.02, -0.0985]]]) parts.push([limb(l.map(([x, y]) => on(x * 1.1, y * 1.12 - 0.041, 0.0042))), 0.0015]);
  parts.push([limb([on(-0.014, -0.138, 0.003), on(0, -0.14, 0.003), on(0.014, -0.138, 0.003)]), 0.002], ...[-0.012, -0.004, 0.004, 0.012].map((x) => [limb([on(x, -0.136, 0.0026), on(x * 1.3, -0.126, 0.0022), on(x * 0.4, -0.117, 0.0018)]), 0.0015]));

  let f = add(body, parts);

  // under the sash the edge of a short skirt in scallops over the thighs, a tongue in the middle
  const under = union(0.03, T, legs.L.field, legs.R.field), C0 = [-0.092, 0, 0.1], ang = (x, z) => Math.atan2(x - C0[0], z - C0[2]) / RAD;
  const hemY = (a) => { const u = ((a + 720 + 9) % 26) / 26; return 0.885 + 0.02 * Math.abs(Math.sin(a * RAD)) - 0.034 * Math.sin(u * Math.PI) ** 0.6 - 0.022 * Math.exp(-((a / 13) ** 2)); };
  f = add(f, [[intersect(offset(under, 0.016), region((x, y, z) => Math.max(hemY(ang(x, z)) - y, y - 1.02), ALL), 0.004), 0.003]]);
  f = add(f, [[limb(round(offset(under, 0.011), C0, Array.from({ length: 85 }, (_, i) => { const a = -168 + i * 4; return [a, hemY(a) + 0.002, 0.0066]; })), 168), 0.003]]);
  return { f, T, body, legs, armR, armL };
}

/** The sash: thick folds that sweep from the right hip up to the left side, where they are gathered and hang down. */
function sash(F) {
  const base = offset(union(0.03, F.T, F.legs.L.field, F.legs.R.field), 0.017), C0 = [-0.092, 0, 0.105], list = [];
  const top = (a) => 1.075 + 0.045 * Math.sin((a + 10) * RAD), low = (a) => 0.915 + 0.075 * Math.sin((a + 5) * RAD), ang = (x, z) => Math.atan2(x - C0[0], z - C0[2]) / RAD;
  list.push([intersect(base, region((x, y, z) => { const a = ang(x, z); return Math.max(y - top(a), low(a) - y) * 0.9; }, ALL), 0.01), 0.004]);
  const lines = [[0.02, 0.012, 1], [0.17, 0.0175, 0], [0.31, 0.0135, 2], [0.45, 0.019, 1], [0.6, 0.0145, 3], [0.74, 0.018, 2], [0.88, 0.013, 0], [1.0, 0.011, 1]];
  for (const [v, r, s] of lines) list.push([limb(round(base, C0, Array.from({ length: 37 }, (_, i) => { const a = -178 + i * 9.9, w = v + 0.05 * Math.sin(a * RAD * 1.5 + s * 1.9) + 0.022 * Math.sin(a * RAD * 4 + s); return [a, top(a) + (low(a) - top(a)) * w, r * (0.72 + 0.4 * Math.sin(a * RAD * 1.3 + s * 2.2) ** 2)]; })), 108), 0.009]);
  // the gathered end at his left side
  const k = round(base, C0, [[62, 1.105, 0]])[0].slice(0, 3);
  list.push([E(k, [0.034, 0.03, 0.028]), 0.014]);
  for (let i = 0; i < 6; i++) { const a = 48 + i * 9, p = round(base, C0, [[a - 4, 1.07, 0.013], [a, 0.99, 0.015], [a + 3, 0.9, 0.0165], [a + 3, 0.835 - 0.02 * (i % 2), 0.0125]], 0.42); list.push([limb([[...k, 0.013], ...p]), 0.008]); }
  return list;
}

/** The cloak: pinned on the right shoulder, laid across the breast in folds that run out over the left shoulder and arm; behind, it falls to the knees. */
function cloak(F) {
  const hull = union(0.06, offset(F.T, 0.018), E(CH.at(0.07, -0.13, 0.02), [0.1, 0.085, 0.055], CH.R), cone([-0.09, 1.44, 0.09], sh.L, 0.076, 0.07), cone([-0.09, 1.44, 0.09], sh.R, 0.075, 0.055), cone(sh.L, [0.1, 1.18, -0.035], 0.07, 0.082), cone([0.1, 1.2, -0.03], [0.13, 1.03, -0.03], 0.082, 0.08)), PIN = snap(hull, [-0.25, 1.49, 0.17]);
  const list = [], n = V.norm(V.cross(V.sub([-0.05, 1.362, 0.28], PIN), V.sub([0.12, 1.255, 0.22], PIN))), up = n[1] > 0 ? n : V.mul(n, -1);
  // free of the neck, with a rolled edge; below it ends in the lip of the last fold
  const neck = (x, y, z) => 0.082 - Math.hypot(x + 0.094, z - 0.165 - (y - 1.47) * 0.15) - 0.9 * Math.max(0, 1.44 - y) - (z < 0.1 ? 0.0 : 0);
  const cut = region((x, y, z) => { const p = V.sub([x, y, z], PIN); const sag = 0.02 * Math.sin(Math.min(1, Math.max(0, (x + 0.232) / 0.4)) * Math.PI); const front = -V.dot(p, up) - sag, behind = 1.345 - 0.12 * Math.max(0, x) - y, t = smoothstep(0.1, 0.02, z); return Math.max(front * (1 - t) + behind * t, neck(x, y, z) * 0.8, 1.03 - y, -0.262 - 0.045 * t - x); }, ALL);
  list.push([intersect(offset(hull, 0.006), cut, 0.012), 0.004]);
  const lay = (pts, r, lift = 0) => { const L = pts.map((p) => snap(offset(hull, 0.006 + lift), p)); const m = L.length - 1; return limb(L.map((p, i) => [...p, r * (0.45 + 0.55 * Math.sin(Math.PI * Math.min(1, Math.max(0, (i + 0.35) / (m + 0.5)))) ** 0.7)])); };
  const rows = [ // from the pin to the left shoulder and arm: [through the breast, end on the arm, radius]
    [[-0.2, 1.496, 0.225], [-0.14, 1.478, 0.26], [-0.075, 1.476, 0.255], [-0.02, 1.494, 0.2], [0.005, 1.512, 0.12], [-0.01, 1.52, 0.03], 0.0205, 0.004],
    [[-0.19, 1.47, 0.25], [-0.12, 1.44, 0.28], [-0.05, 1.436, 0.28], [0.015, 1.45, 0.23], [0.055, 1.468, 0.16], 0.0145, 0],
    [[-0.185, 1.455, 0.26], [-0.1, 1.415, 0.3], [-0.01, 1.402, 0.29], [0.06, 1.41, 0.24], 0.011, 0],
    [[-0.18, 1.445, 0.26], [-0.09, 1.396, 0.3], [0.02, 1.356, 0.3], [0.1, 1.33, 0.24], [0.165, 1.325, 0.13], 0.0185, 0],
    [[0.0, 1.352, 0.3], [0.05, 1.318, 0.29], [0.11, 1.29, 0.24], [0.17, 1.285, 0.12], 0.0125, 0],
    [[-0.172, 1.43, 0.26], [-0.075, 1.372, 0.3], [0.01, 1.328, 0.3], [0.085, 1.272, 0.27], [0.15, 1.235, 0.18], [0.18, 1.22, 0.08], 0.0215, 0.003]];
  rows.forEach((q, i) => { const lift = q[q.length - 1], rad = q[q.length - 2], pts = q.slice(0, -2); list.push([lay(i === 4 ? pts : [V.add(PIN, [0.012, 0, 0.004]), ...pts], rad, lift), 0.011]); });
  // round the left arm down behind the shield
  for (let i = 0; i < 4; i++) { const t = i / 3.6, x = 0.09 + 0.17 * Math.sin(t * 2.4 + 0.3), z = 0.13 - 0.3 * t; list.push([lay([[0.09 + 0.06 * t, 1.46, 0.12 - 0.12 * t], [x, 1.38, z], [x + 0.03, 1.26, z], [x + 0.035, 1.12, z]], 0.014 + 0.004 * (i % 2)), 0.022]); }
  // the pin: a round clasp, the ends of the cloth stand up behind it
  list.push([torus(V.add(PIN, [-0.004, 0.004, 0.012]), 0.019, 0.0062, M3.alongY(V.norm([-0.35, 0.7, 0.6]), [1, 0, 0])), 0.003], [sphere(V.add(PIN, [-0.004, 0.007, 0.014]), 0.0125), 0.003], [limb([[...V.add(PIN, [0.004, 0.006, -0.008]), 0.013], [...V.add(PIN, [0.0, 0.018, -0.035]), 0.012], [...V.add(PIN, [0.01, 0.01, -0.07]), 0.009]]), 0.008]);
  // the fall behind: free of the back below the waist, rests on the right calf, a corner hangs lower
  const rowsB = [
    [[-0.3, 1.43, 0.12], [-0.31, 1.42, 0.05], [-0.25, 1.415, -0.02], [-0.14, 1.42, -0.04], [-0.03, 1.415, -0.045], [0.05, 1.39, -0.045], [0.115, 1.33, -0.04], [0.17, 1.24, -0.035]],
    [[-0.365, 1.08, 0.02], [-0.385, 1.06, -0.06], [-0.315, 1.05, -0.13], [-0.19, 1.05, -0.155], [-0.05, 1.05, -0.16], [0.08, 1.05, -0.15], [0.16, 1.03, -0.12], [0.215, 1.03, -0.06]],
    [[-0.3, 0.76, -0.045], [-0.315, 0.75, -0.13], [-0.26, 0.74, -0.215], [-0.16, 0.73, -0.24], [-0.05, 0.73, -0.235], [0.05, 0.74, -0.215], [0.12, 0.76, -0.18], [0.175, 0.78, -0.13]],
    [[-0.2, 0.5, -0.17], [-0.225, 0.485, -0.235], [-0.2, 0.44, -0.31], [-0.13, 0.33, -0.325], [-0.05, 0.27, -0.29], [0.0, 0.33, -0.24], [0.04, 0.45, -0.215], [0.07, 0.53, -0.19]]];
  const m = 9, net = Array.from({ length: m + 1 }, (_, j) => { const q = j / m * 3, a = Math.min(2, Math.floor(q)), t = q - a, R = (k) => rowsB[Math.max(0, Math.min(3, k))]; return rowsB[0].map((_p, i) => [0, 1, 2].map((c) => { const [A, B, C, D] = [R(a - 1)[i][c], R(a)[i][c], R(a + 1)[i][c], R(a + 2)[i][c]]; return 0.5 * (2 * B + (C - A) * t + (2 * A - 5 * B + 4 * C - D) * t * t + (3 * B - A - 3 * C + D) * t * t * t); })); });
  const ridge = (q) => 1 - Math.abs(2 * (q - Math.floor(q)) - 1) ** 1.7, guard = union(0.02, offset(F.T, 0.03), F.legs.R.field, F.legs.L.field, cone(sh.R, V.lerp(sh.R, el.R, 0.5), 0.066, 0.06), cone(sh.L, el.L, 0.066, 0.06));
  const back = sheet(net, { nu: 110, nv: 110, thick: 0.013, body: guard, gap: 0.008, side: -1, hem: 1.25, taper: null, fold: (u, v) => { const q = u * 6.2 + 0.3 * Math.sin(v * 2.6 + 1) * (1 - u) + 0.35 * Math.sin(u * 8 + 2) + 0.12 * Math.sin(v * 7 + u * 9), n = Math.floor(q), w = q - n, A = 0.6 + 0.75 * hash(7, n), grow = 0.35 + 0.65 * smoothstep(0, 0.5, v); return grow * (0.052 * A * ridge(q) * (0.8 + 0.2 * Math.sin(v * 4 + n * 2)) - 0.03 + 0.011 * ridge(w * 2 + 0.3) * hash(3, n) * smoothstep(0.15, 0.5, v) * Math.sin(Math.PI * w)); } });
  list.push([limb(rowsB[0].map((p, i) => [p[0], p[1] - 0.004, p[2] + 0.012, i && i < 7 ? 0.027 : 0.018])), 0.035], [limb([[-0.27, 1.45, 0.08, 0.02], [-0.19, 1.468, 0.01, 0.024], [-0.09, 1.478, -0.012, 0.026], [0.01, 1.462, -0.005, 0.024], [0.075, 1.415, 0.0, 0.02]]), 0.035], [back, 0.02]);
  return list;
}

/* ------------------------------------------------------------------------------------------------ the head, in its own frame */
function headClay() {
  let f = visage({ high: { crown: 0.106, brow: 0.0235, eye: 0.004, nose: -0.0455, mouth: -0.0655, chin: -0.117 }, width: 0.985, jaw: 1.12, taper: 1.2, cheek: 0.0012, bone: 0.0036, chin: 0.0092, under: 0.001, male: 1, age: 0.22, eye: { gap: 0.0315, w: 0.0172, open: 0.0116, lid: 0.0031, fold: 0.002, deep: 1.25, pupil: 0.0028 }, brow: { edge: 0.95, arch: 0.0016, deep: 0.0125, out: 0.0058 }, nose: { root: 0.0145, tip: 0.027, hump: 0.0022, bridge: 0.0074, ball: 0.0094, wings: 0.0168 }, mouth: { w: 0.0218, upper: 0.0058, lower: 0.0082, full: 0.0046, smile: -0.0016, bow: 0.0012, part: 0.0015 } });
  // the brim of the helmet: from the peak over the brow down past the ear to the nape
  const brim = (s) => [[0, 0.043, 0.1265, 0.0052], [0.034 * s, 0.043, 0.1165, 0.0052], [0.063 * s, 0.038, 0.085, 0.0055], [0.082 * s, 0.018, 0.043, 0.006], [0.089 * s, -0.014, 0.003, 0.0065], [0.085 * s, -0.045, -0.042, 0.007], [0.062 * s, -0.07, -0.09, 0.007], [0, -0.078, -0.116, 0.007]];
  const cap = intersect(E([0, 0.018, -0.012], [0.0915, 0.101, 0.1145]), region((x, y, z) => { const t = z > 0.085 ? 0.038 : z > 0.043 ? 0.018 + (z - 0.043) * 0.476 : z > 0.003 ? -0.014 + (z - 0.003) * 0.8 : z > -0.042 ? -0.014 + (z - 0.003) * 0.69 : -0.045 + (z + 0.042) * 0.52; return (t - y) * 0.7; }, [-0.2, -0.2, -0.2, 0.2, 0.3, 0.2]), 0.003);
  const peak = intersect(E([0, 0.032, 0.04], [0.078, 0.052, 0.09], M3.rotX(4)), region((x, y, z) => Math.max(0.0405 + 0.004 * (z - 0.12) * 5 - y, 0.03 - z), [-0.2, 0, -0.2, 0.2, 0.3, 0.2]), 0.003);
  const parts = [[cap, 0.002], [peak, 0.012]];
  for (const s of [1, -1]) {
    parts.push([limb(brim(s)), 0.003], [limb(brim(s).slice(0, 7).map(([x, y, z, r]) => [x * 0.99, y + 0.016, z - (z > 0.09 ? 0.02 : 0.004), r * 0.55])), 0.003]);
    // scrolls on the side of the cap
    const side = (z, y) => { let x = 0.13; for (let i = 0; i < 40; i++) { const v = cap(x * s, y, z); if (v < 4e-4) break; x -= v * 0.8; } return [x * s, y, z]; }, curl = [];
    for (let i = 0; i <= 16; i++) { const a = i / 16 * 7.6, r = 0.026 * (1 - i / 21); curl.push([...side(-0.02 + r * Math.cos(a + 2.2), 0.05 + r * Math.sin(a + 2.2)), 0.0036]); }
    parts.push([limb(curl), 0.003], [limb([[...side(-0.044, 0.03), 0.0034], [...side(-0.03, 0.013), 0.0036], [...side(0.0, 0.016), 0.0034], [...side(0.03, 0.043), 0.0028]]), 0.003], [limb([[...side(-0.005, 0.075), 0.003], [...side(0.02, 0.072), 0.0034], [...side(0.045, 0.06), 0.0026]]), 0.003], [limb([[...side(-0.052, 0.055), 0.0034], [...side(-0.066, 0.03), 0.0034], [...side(-0.068, -0.005), 0.0026]]), 0.003]);
    // the hair under the brim: waves swept back over the ear, ends loose on the neck
    for (let i = 0; i < 7; i++) {
      const t = i / 6, a = [0.074 * s, 0.014 - 0.046 * t, 0.044 - 0.014 * t], end = [(0.079 - 0.012 * t) * s, -0.05 - 0.045 * t, -0.052 + 0.012 * t];
      parts.push([waveLock([[...a, 0.0075], [0.084 * s, a[1] - 0.012, 0.02 - 0.008 * t, 0.0125], [0.0885 * s, a[1] - 0.026 - 0.004 * t, -0.006, 0.0125], [0.086 * s, (a[1] + end[1]) / 2 - 0.018, -0.032, 0.011], [...end, 0.004]], () => [s, 0, 0], { strands: 3, wave: 0.5, waves: 2.2, phase: i * 1.7 }), 0.003]);
    }
    for (let i = 0; i < 5; i++) parts.push([waveLock([[(0.078 - 0.012 * i) * s, -0.05 - 0.004 * i, -0.055 - 0.012 * i, 0.012], [(0.082 - 0.013 * i) * s, -0.085, -0.066 - 0.01 * i, 0.0125], [(0.072 - 0.013 * i) * s, -0.118 - 0.006 * (i % 2), -0.06 - 0.012 * i, 0.01], [(0.078 - 0.013 * i) * s, -0.15 - 0.01 * (i % 3), -0.066 - 0.012 * i, 0.0035]], () => V.norm([s * 0.8, 0, -0.6]), { strands: 3, wave: 0.6, waves: 2, phase: i * 2.1 }), 0.003]);
  }
  // a small mask over the peak
  parts.push([move(union(0.003, E([0, 0.073, 0.105], [0.02, 0.02, 0.012], M3.rotX(-28)), sphere([0, 0.07, 0.117], 0.0055), ...[1, -1].flatMap((s) => [E([0.0085 * s, 0.08, 0.112], [0.0065, 0.0045, 0.0045]), E([0.009 * s, 0.064, 0.112], [0.007, 0.006, 0.006]), E([0.022 * s, 0.077, 0.098], [0.01, 0.013, 0.008]), limb([[0.018 * s, 0.068, 0.102, 0.006], [0.034 * s, 0.07, 0.096, 0.0055], [0.05 * s, 0.063, 0.09, 0.0035]])])), null, [0, -0.002, -0.011]), 0.003]);
  // the stem and the plume: a roll in front, long tongues behind
  parts.push([limb([[0, 0.075, -0.026, 0.066], [0, 0.108, -0.034, 0.045], [0, 0.135, -0.038, 0.031], [0, 0.155, -0.036, 0.028], [0, 0.172, -0.03, 0.031], [0, 0.182, -0.026, 0.032]]), 0.025]);
  for (const s of [-1, 1]) parts.push([limb([[0.022 * s, 0.176, 0.0, 0.004], [0.031 * s, 0.17, -0.03, 0.0042], [0.022 * s, 0.168, -0.062, 0.004]]), 0.003]);
  for (let i = 0; i < 9; i++) {  // strands of the roll, side by side
    const x = (i - 4) * 0.0112, k = 1 - 0.34 * (i / 4 - 1) ** 2, c = [x, 0.2075, -0.018], r = 0.0385 * k, pts = [];
    for (let j = 0; j <= 11; j++) { const a = (-85 + j * 25) * RAD; pts.push([x * (1 + 0.05 * Math.sin(j)), c[1] - Math.sin(-a) * -r * 0.92 * -1 * -1, c[2] + Math.cos(a) * r * 1.12, 0.0092]); }
    parts.push([limb(pts), 0.0022]);
  }
  parts.push([E([0, 0.206, -0.024], [0.044, 0.036, 0.042]), 0.004]);
  const tongues = [ // [x at the root, x at the end, points (y, z)...]: the upper ones flick out, the lower ones reach the shoulder blades
    [-0.022, -0.05, [0.236, -0.02], [0.226, -0.075], [0.186, -0.112], [0.162, -0.15], [0.126, -0.19]], [0.022, 0.05, [0.236, -0.02], [0.229, -0.07], [0.195, -0.108], [0.176, -0.15], [0.142, -0.186]],
    [0.0, 0.004, [0.228, -0.04], [0.18, -0.1], [0.122, -0.132], [0.082, -0.165], [0.046, -0.203]], [-0.034, -0.066, [0.21, -0.045], [0.15, -0.094], [0.07, -0.124], [0.0, -0.15], [-0.05, -0.19]], [0.034, 0.07, [0.21, -0.045], [0.155, -0.09], [0.08, -0.12], [0.014, -0.148], [-0.028, -0.188]],
    [-0.013, -0.03, [0.19, -0.05], [0.1, -0.106], [0.005, -0.134], [-0.082, -0.158], [-0.124, -0.198]], [0.013, 0.036, [0.19, -0.05], [0.1, -0.104], [0.0, -0.132], [-0.095, -0.16], [-0.146, -0.2]],
    [-0.03, -0.062, [0.17, -0.055], [0.06, -0.11], [-0.05, -0.134], [-0.12, -0.16], [-0.165, -0.168], [-0.205, -0.195]], [0.03, 0.058, [0.17, -0.055], [0.06, -0.108], [-0.05, -0.132], [-0.13, -0.158], [-0.18, -0.17], [-0.218, -0.2]],
    [0.0, 0.0, [0.16, -0.06], [0.05, -0.116], [-0.06, -0.14], [-0.14, -0.165], [-0.19, -0.176], [-0.226, -0.206]]];
  tongues.forEach(([x0, x1, ...p], i) => { const n = p.length - 1; parts.push([waveLock(p.map(([y, z], j) => { const t = j / n; return [x0 + (x1 - x0) * t + 0.01 * Math.sin(j * 2.1 + i), y, z * (1 + 0.17 * t), (j === n ? 0.004 : 0.0168 + 0.011 * Math.sin(Math.PI * Math.min(1, t * 1.12))) ]; }), () => V.norm([(x0 + x1) * 6, 0.25, -1]), { strands: 4, wave: 0.55, waves: 2 + n * 0.4, phase: i * 1.3, steps: 12 }), 0.003]); });
  parts.push([limb([[0, 0.17, -0.05, 0.026], [0, 0.08, -0.1, 0.034], [0, -0.03, -0.12, 0.032], [0, -0.13, -0.138, 0.026]]), 0.01]);
  return add(f, parts);
}

/* ------------------------------------------------------------------------------------------------ arms */
function sword(withBlade) {
  const d = blade, view = V.norm([0.34, -0.1, 0.94]), n = V.norm(V.mad(view, d, -V.dot(view, d))), w = V.cross(d, n), L = V.dist(SWORD.root, SWORD.tip), at = (t, a = 0, b = 0) => V.add(V.mad(SWORD.root, d, t), V.add(V.mul(w, a), V.mul(n, b)));
  const steel = (x, y, z) => { const p = V.sub([x, y, z], SWORD.root), t = V.dot(p, d), a = Math.abs(V.dot(p, w)), b = Math.abs(V.dot(p, n)), W = 0.0105 * (1 - 0.24 * Math.min(1, Math.max(0, t / L))) * Math.min(1, Math.max(0, (L - t) / 0.055)); return Math.max((b * 2.3 + a - W) * 0.4 - 0.0012, t - L, -t); };
  const q = [at(0), at(L)]; steel.b = [0, 1, 2].map((i) => Math.min(q[0][i], q[1][i]) - 0.03).concat([0, 1, 2].map((i) => Math.max(q[0][i], q[1][i]) + 0.03)); steel.slack = 0;
  const R = M3.fromAxes(w, d, n), grip = V.lerp(SWORD.end, SWORD.root, 0.5);
  const guard = carve(ball(at(-0.004), [0.062, 0.013, 0.053], R), [[ball(at(-0.022), [0.055, 0.014, 0.046], R), 0.004]]);
  const hilt = union(0.003, guard, torus(at(-0.006), 0.0555, 0.0042, R), cone(SWORD.end, at(-0.006), 0.0125, 0.0135), box(V.mad(SWORD.end, d, -0.004), [0.0165, 0.012, 0.015], 0.004, R), box(V.mad(SWORD.end, d, -0.017), [0.021, 0.005, 0.019], 0.003, R), torus(V.mad(SWORD.end, d, 0.014), 0.0145, 0.0035, R), cone(at(0.0), at(0.016), 0.017, 0.012));
  const h = hold({ wrist: wr.R, at: V.mad(grip, d, 0.004), dir: d, r: 0.0135, side: -1, back: [-0.62, 0.69, 0.27], s: 1.12, fat: 1.1, knuckle: 30 });
  return [...(withBlade ? [[steel, 0.001]] : []), [hilt, 0.003], [h.field, 0.006]];
}

const SH = (() => { const a = V.norm([-0.066, 0.578, -0.156]), w0 = [0.298, 0.02, -0.285], n = V.norm(V.cross(w0, a)), w = V.cross(a, n); return { c: [0.236, 1.057, 0.112], R: M3.fromAxes(w, a, n) }; })();
/** The oval shield in its own frame: +x to the right of who looks at it, +y up, +z out. */
function shieldClay() {
  const W = 0.214, H = 0.302, D = 0.04, rise = (x, y) => D * (1 - Math.min(1.1, (x / W) ** 2 + (y / H) ** 2));
  const plate = region((x, y, z) => { const r = Math.hypot(x / W, y / H), b = rise(x, y); return Math.max((Math.abs(z - b) - 0.0075) * 0.9, (r - 1) * W * 0.95); }, [-0.23, -0.32, -0.05, 0.23, 0.32, 0.07]);
  const ring = (k, r, dz = 0.007) => limb(Array.from({ length: 49 }, (_, i) => { const t = i * 7.5 * RAD, x = Math.sin(t) * W * k, y = Math.cos(t) * H * k; return [x, y, rise(x, y) + dz, r]; }), 144);
  const P = (x, y, up = 0.008) => [x, y, rise(x, y) + up], blob = (x, y, rx, ry, rz = 0.009, turn = 0, up = 0.007) => E(P(x, y, up), [rx, ry, rz], M3.rotZ(turn)), line = (pts, up = 0.008) => limb(pts.map(([x, y, r]) => [...P(x, y, up), r]));
  const parts = [[ring(0.985, 0.0068), 0.003], [ring(0.87, 0.0034), 0.003]];
  for (let i = 0; i < 26; i++) { const t = (i + 0.5) / 26 * 2 * Math.PI, x = Math.sin(t) * W * 0.928, y = Math.cos(t) * H * 0.93; parts.push([sphere(P(x, y, 0.0075), 0.0058), 0.0015]); }
  const crown = (x, y, s) => { const l = [[blob(x, y - 0.36 * s, 0.4 * s, 0.1 * s, 0.13 * s), 0.002], [blob(x, y + 0.42 * s, 0.05 * s, 0.05 * s, 0.05 * s, 0, 0.012), 0.001], [line([[x, y + 0.46 * s, 0.025 * s], [x, y + 0.62 * s, 0.028 * s]]), 0.001], [line([[x - 0.07 * s, y + 0.55 * s, 0.024 * s], [x + 0.07 * s, y + 0.55 * s, 0.024 * s]]), 0.001]]; for (const u of [-0.42, -0.2, 0, 0.2, 0.42]) l.push([line([[x + u * 0.86 * s, y - 0.3 * s, 0.045 * s], [x + u * 1.28 * s, y + 0.05 * s, 0.062 * s], [x + u * 0.7 * s, y + 0.33 * s, 0.05 * s], [x, y + 0.4 * s, 0.03 * s]], 0.007 + 0.06 * s * (1 - Math.abs(u))), 0.0015]); l.push([blob(x, y, 0.4 * s, 0.3 * s, 0.12 * s), 0.003]); return l; };
  parts.push(...crown(0.012, 0.207, 0.085), ...crown(-0.062, 0.166, 0.042), ...crown(0.074, 0.164, 0.042));
  for (const s of [-1, 1]) {
    // neck, head and hooked beak; the wing: a bone, two rows of long feathers fanned upward and out, their tips round
    parts.push([line([[0.006 * s, 0.062, 0.021], [0.017 * s, 0.09, 0.018], [0.038 * s, 0.106, 0.0135], [0.052 * s, 0.122, 0.0125]], 0.009), 0.005], [blob(0.06 * s, 0.13, 0.0155, 0.0125, 0.013, 8 * s, 0.011), 0.003], [line([[0.07 * s, 0.13, 0.0072], [0.085 * s, 0.127, 0.0052], [0.092 * s, 0.118, 0.0025]], 0.012), 0.002]);
    parts.push([line([[0.03 * s, 0.04, 0.015], [0.066 * s, 0.058, 0.0145], [0.1 * s, 0.085, 0.0125], [0.122 * s, 0.128, 0.0085]], 0.011), 0.005]);
    for (let i = 0; i < 12; i++) { const t = i / 11, a = (84 - 150 * t) * RAD, L = 0.082 - 0.022 * t, x0 = 0.108 - 0.064 * t, y0 = 0.09 - 0.088 * t; parts.push([line([[x0 * s, y0, 0.007], [(x0 + Math.cos(a) * L * 0.5) * s, y0 + Math.sin(a) * L * 0.5, 0.0088], [(x0 + Math.cos(a + 0.12) * L) * s, y0 + Math.sin(a + 0.12) * L, 0.0062]], 0.0045 + 0.002 * (i % 2)), 0.0018]); }
    for (let i = 0; i < 9; i++) { const t = i / 8, a = (70 - 135 * t) * RAD, L = 0.042, x0 = 0.1 - 0.058 * t, y0 = 0.082 - 0.082 * t; parts.push([line([[x0 * s, y0, 0.0065], [(x0 + Math.cos(a) * L * 0.6) * s, y0 + Math.sin(a) * L * 0.6, 0.0082], [(x0 + Math.cos(a) * L) * s, y0 + Math.sin(a) * L, 0.0062]], 0.0105), 0.0018]); }
    // leg and claw
    parts.push([line([[0.02 * s, -0.095, 0.014], [0.042 * s, -0.112, 0.01], [0.062 * s, -0.121, 0.0065]], 0.009), 0.004], [line([[0.058 * s, -0.116, 0.0045], [0.078 * s, -0.106, 0.0035]], 0.013), 0.002], [line([[0.058 * s, -0.121, 0.0045], [0.078 * s, -0.13, 0.0035]], 0.013), 0.002]);
  }
  // body, the star-like cross of Malta, its crown, the shield of Moscow with the rider
  parts.push([blob(0, -0.03, 0.05, 0.085, 0.014), 0.006]);
  for (let i = 0; i < 4; i++) { const c = (12 + i * 90) * RAD, dir = (r, o) => [Math.sin(c + o) * r - 0.006, Math.cos(c + o) * r * 1.02 - 0.012]; const [a, b, n2, m] = [dir(0.108, -0.36), dir(0.108, 0.36), dir(0.088, 0), dir(0.03, 0)]; for (const q of [a, b, n2]) parts.push([line([[m[0], m[1], 0.01], [(m[0] + q[0]) / 2, (m[1] + q[1]) / 2, q === n2 ? 0.016 : 0.011], [q[0], q[1], q === n2 ? 0.008 : 0.002]], 0.012), 0.004]); }
  parts.push(...crown(0, 0.122, 0.052));
  const esc = region((x, y, z) => { const X = Math.abs(x + 0.012), Y = y + 0.012, w = 0.045 * (Y < -0.015 ? Math.sqrt(Math.max(0, 1 - ((Y + 0.015) / 0.047) ** 2)) : 1); return Math.max(Math.abs(z - rise(x, y) - 0.012) - 0.011, X - w, Y - 0.052, -0.064 - Y) * 0.8; }, [-0.09, -0.1, -0.02, 0.06, 0.06, 0.09]);
  parts.push([esc, 0.002], [limb([[-0.055, 0.038], [-0.057, 0.0], [-0.055, -0.035], [-0.036, -0.064], [-0.012, -0.075], [0.012, -0.064], [0.031, -0.035], [0.033, 0.0], [0.031, 0.038], [-0.012, 0.036], [-0.055, 0.038]].map(([x, y]) => [...P(x, y, 0.022), 0.003]), 80), 0.0015]);
  parts.push([union(0.004, blob(-0.014, -0.02, 0.022, 0.0105, 0.008, 12, 0.02), line([[0.004, -0.013, 0.0075], [0.013, 0.004, 0.006], [0.021, 0.0, 0.0045]], 0.022), line([[-0.013, -0.012, 0.007], [-0.011, 0.006, 0.0075], [-0.009, 0.018, 0.0055]], 0.024), line([[-0.03, -0.028, 0.006], [-0.037, -0.045, 0.004]], 0.02), line([[0.0, -0.026, 0.005], [0.012, -0.03, 0.004], [0.016, -0.04, 0.003]], 0.021), line([[-0.03, -0.055, 0.005], [-0.008, -0.058, 0.007], [0.014, -0.052, 0.004]], 0.019)), 0.003]);
  // tail, sceptre, orb
  for (let i = -3; i <= 3; i++) parts.push([line([[i * 0.006, -0.1, 0.006], [i * 0.0125, -0.155, 0.0085], [i * 0.0145, -0.205 - 0.012 * (1 - Math.abs(i) / 3), 0.006]], 0.008 + 0.0012 * ((i + 4) % 2)), 0.0016]);
  parts.push([line([[-0.1, -0.05, 0.0028], [-0.083, -0.12, 0.0034], [-0.068, -0.165, 0.004]], 0.012), 0.002], [blob(-0.103, -0.04, 0.008, 0.012, 0.008), 0.002], [blob(-0.0655, -0.172, 0.007, 0.012, 0.008), 0.002]);
  parts.push([E(P(0.082, -0.118, 0.012), [0.025, 0.026, 0.017]), 0.003], [line([[0.058, -0.116, 0.003], [0.082, -0.12, 0.0034], [0.106, -0.116, 0.003]], 0.029), 0.001], [line([[0.082, -0.093, 0.003], [0.082, -0.072, 0.003]], 0.013), 0.001], [line([[0.074, -0.08, 0.0028], [0.09, -0.08, 0.0028]], 0.013), 0.001]);
  return add(plate, parts);
}

/* ------------------------------------------------------------------------------------------------ the altar */
const AL = { c: [0.194, 0.0445], long: [72.7, 192.7, 312.7], short: [12.7, 132.7, 252.7] };
const flat = (deg) => [Math.sin(deg * RAD), Math.cos(deg * RAD)], NL = AL.long.map(flat), NS = AL.short.map(flat);
/** A three-sided slab with cut corners between two heights; `d`, `c` the distance of its sides and corners from the middle, both may depend on y. */
function tri(y0, y1, d, c, soft = 0.003, hollow = 0) {
  const D = typeof d === 'function' ? d : () => d, C = typeof c === 'function' ? c : () => c, m = 0.5;
  return region((x, y, z) => { const X = x - AL.c[0], Z = z - AL.c[1], dd = D(y), cc = C(y); let v = -1; for (let i = 0; i < 3; i++) { const p = X * NL[i][0] + Z * NL[i][1], s = X * NL[i][1] - Z * NL[i][0]; v = Math.max(v, p - dd + hollow * Math.max(0, 1 - (s / 0.15) ** 2)); } for (let i = 0; i < 3; i++) v = Math.max(v, X * NS[i][0] + Z * NS[i][1] - cc); return Math.max(v * 0.9, y - y1, y0 - y) + 0 * m; }, [AL.c[0] - 0.34, y0 - soft, AL.c[1] - 0.34, AL.c[0] + 0.34, y1 + soft, AL.c[1] + 0.34]);
}
function altarClay() {
  const D = (y) => 0.117 + 0.03 * smoothstep(0.24, 0.08, y) + 0.004 * smoothstep(0.42, 0.56, y), C = (y) => 0.196 + 0.05 * smoothstep(0.26, 0.09, y);
  let f = union(0.003, tri(-0.02, 0.083, 0.192, 0.291), tri(0.08, 0.112, (y) => 0.176 + 0.008 * Math.sin((y - 0.08) / 0.032 * Math.PI), (y) => 0.274 + 0.008 * Math.sin((y - 0.08) / 0.032 * Math.PI)), tri(0.1, 0.59, D, C, 0.003, 0.012), tri(0.55, 0.586, (y) => 0.125 + 0.5 * Math.max(0, y - 0.553), (y) => 0.19 + 0.4 * Math.max(0, y - 0.553)), tri(0.583, 0.645, 0.1553, 0.2185));
  const parts = [], side = (i, s, y, out = 0) => { const n = NL[i], d = D(y) - 0.012 * Math.max(0, 1 - (s / 0.15) ** 2) + out; return [AL.c[0] + n[0] * d + n[1] * s, y, AL.c[1] + n[1] * d - n[0] * s]; };
  const corner = (i, s, y, out = 0) => { const n = NS[i], d = C(y) + out; return [AL.c[0] + n[0] * d + n[1] * s, y, AL.c[1] + n[1] * d - n[0] * s]; };
  for (let i = 0; i < 3; i++) {
    // leaves round the foot
    for (const [N, d, half, n] of [[NL[i], 0.183, 0.2, 16], [NS[i], 0.281, 0.05, 4]]) for (let j = 0; j < n; j++) { const s = -half + (j + 0.5) / n * 2 * half, p = (y, o) => [AL.c[0] + N[0] * (d + o) + N[1] * s, y, AL.c[1] + N[1] * (d + o) - N[0] * s]; const q = 0.35 * hash(i, j, 5), u = (y, o, k) => { const v = p(y, o); return [v[0] + N[1] * k, v[1], v[2] - N[0] * k]; }; parts.push([limb([[...p(0.11, -0.01), 0.008], [...u(0.1, -0.003, 0.006 + 0.006 * q), 0.0095], [...u(0.085, -0.001, 0.014 + 0.01 * q), 0.005]]), 0.004]); }
    // raised border of the relief, ornamental strip down the cut corner
    parts.push(...[-1, 1].map((q) => [limb([0.122, 0.14, 0.16, 0.18, 0.2, 0.225, 0.26, 0.35, 0.44, 0.5].map((y) => [...side(i, (0.099 - 0.02 * (y - 0.12)) * q, y, 0.0), 0.0055])), 0.003]));
    for (const s of [-0.034, 0.034]) parts.push([limb([0.122, 0.14, 0.16, 0.18, 0.2, 0.225, 0.26, 0.35, 0.44, 0.5].map((y) => [...corner(i, s, y, 0), 0.0045])), 0.002]);
    for (let j = 0; j < 17; j++) { const y = 0.14 + j * 0.0195; for (const s of [-1, 1]) parts.push([limb([[...corner(i, 0, y, -0.0015), 0.0035], [...corner(i, 0.009 * s, y + 0.009, 0.0), 0.0045], [...corner(i, 0.016 * s, y + 0.02, -0.0015), 0.003]]), 0.0015]); }
    // a winged cherub under the slab: a boy's head with curls, a bib of feathers, wings along both sides
    const n = NS[i], R = M3.mul(M3.rotY(AL.short[i]), M3.rotX(12)), at = [AL.c[0] + n[0] * 0.218, 0.547, AL.c[1] + n[1] * 0.218], s = 0.6, child = visage({ width: 1.06, jaw: 1.1, taper: 1.2, cheek: 0.011, chin: 0.004, high: { eye: -0.004, brow: 0.015, nose: -0.046, mouth: -0.063, chin: -0.105 }, eye: { gap: 0.032, w: 0.017, open: 0.012, lid: 0.003 }, nose: { root: 0.006, tip: 0.02, ball: 0.0098 } });
    const curls = []; for (let k = 0; k < 52; k++) { const a = hash(i + 3, k) * 6.28, e = -0.15 + 1.6 * Math.sqrt((k + 0.5) / 52) * 0.98, d = [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)]; if (d[2] > 0.55 && d[1] < 0.55) continue; const c = [d[0] * 0.083, 0.03 + d[1] * 0.098, -0.012 + d[2] * 0.098]; curls.push([sphere(c, 0.02 + 0.006 * hash(i, k, 2)), 0.004]); }
    const head = scale(move(add(child, curls), R, V.mul(at, 1 / s)), s); parts.push([head, 0.004]);
    const local = (x, y, z) => { const q = M3.apply(M3.rotY(AL.short[i]), [x, 0, z]); return [at[0] + q[0], at[1] + y, at[2] + q[2]]; };
    for (const w of [-1, 1]) {
      const N = NL[w > 0 ? i : (i + 2) % 3], along = w > 0 ? [N[1], -N[0]] : [-N[1], N[0]];        // along the side, away from this corner
      for (let k = 0; k < 7; k++) { const t = k / 6, p0 = local(0.03 * w, 0.012 - 0.03 * t, -0.012), a = (18 - 62 * t) * RAD, L = 0.15 - 0.06 * t, e = (q, o) => [p0[0] + along[0] * Math.cos(a) * L * q + N[0] * o, p0[1] + Math.sin(a) * L * q * 0.55 - 0.012 * q, p0[2] + along[1] * Math.cos(a) * L * q + N[1] * o]; parts.push([limb([[...e(0, 0.004), 0.014], [...e(0.5, 0.004), 0.0135], [...e(1, 0.0), 0.0055]]), 0.0022]); }
      for (let k = 0; k < 3; k++) parts.push([limb([[...local(0.008 * w + 0.004, -0.045, -0.004), 0.008], [...local((0.012 + 0.012 * k) * w, -0.075 - 0.012 * (2 - k), -0.008), 0.009], [...local((0.011 + 0.016 * k) * w, -0.105 - 0.014 * (2 - k), -0.014), 0.004]]), 0.002]);
    }
    // the relief: Faith with the cross, Hope with the anchor, Charity with the children: standing women in long folds
    const F = (x, y, o, r) => [...side(i, x, y, o - 0.001), r], RI = M3.fromAxes([NL[i][1], 0, -NL[i][0]], [0, 1, 0], [NL[i][0], 0, NL[i][1]]), G = (x, y, rx, ry, rz = 0.012, turn = 0, up = 0) => E(side(i, x, y, up), [rx, ry, rz], M3.mul(RI, M3.rotZ(turn)));
    const infant = (x, y, k, lean = 0) => [G(x + lean * 0.06, y + 0.052 * k, 0.0125, 0.014, 0.012, 0, 0.004), G(x, y + 0.02 * k, 0.0135, 0.022 * k, 0.011, lean), G(x - lean * 0.03, y - 0.014 * k, 0.0125, 0.02 * k, 0.01), limb([F(x - 0.006, y - 0.02 * k, 0.004, 0.007), F(x - 0.007, y - 0.052 * k, 0.003, 0.0055)]), limb([F(x + 0.006, y - 0.02 * k, 0.005, 0.007), F(x + 0.009, y - 0.052 * k, 0.003, 0.0055)])];
    // a woman in a long gown: head turned a little, weight on one hip, folds that run from the hip to the ground, a veil behind
    const woman = (x, d) => { const l = [G(x + 0.008 * d, 0.463, 0.0145, 0.0175, 0.014, -8 * d, 0.006), G(x + 0.003 * d, 0.47, 0.0185, 0.018, 0.009), limb([F(x + 0.006 * d, 0.446, 0.004, 0.0085), F(x + 0.003 * d, 0.43, 0.003, 0.01)]), G(x, 0.408, 0.029, 0.026, 0.0135, 6 * d), G(x - 0.004 * d, 0.372, 0.0225, 0.028, 0.013), G(x - 0.007 * d, 0.325, 0.034, 0.036, 0.0145), G(x - 0.004 * d, 0.255, 0.0365, 0.07, 0.013, 3 * d), G(x + 0.004 * d, 0.195, 0.042, 0.058, 0.012), G(x + 0.016 * d, 0.27, 0.017, 0.05, 0.019, -6 * d)];
      for (let k = 0; k < 7; k++) { const u = (k - 3) / 3; l.push(limb([F(x - 0.006 * d + u * 0.02, 0.33 - 0.014 * ((k * 2) % 3), 0.012, 0.0035), F(x + u * 0.028 + 0.005 * Math.sin(k * 2 + i), 0.24, 0.0125, 0.0052), F(x + 0.004 * d + u * 0.043, 0.155, 0.009, 0.0062)])); }
      for (let k = 0; k < 4; k++) l.push(limb([F(x - 0.026 * d, 0.345 - 0.012 * k, 0.01, 0.0045), F(x, 0.33 - 0.016 * k, 0.015, 0.005), F(x + 0.028 * d, 0.345 - 0.022 * k, 0.012, 0.004)])); return l; };
    const fig = [];
    if (i === 0) fig.push(...woman(0.0, -1), ...infant(0.03, 0.39, 0.85, -14), limb([F(-0.024, 0.418, 0.008, 0.0095), F(-0.033, 0.375, 0.012, 0.0085), F(0.006, 0.362, 0.018, 0.0075), F(0.034, 0.362, 0.016, 0.006)]), limb([F(0.026, 0.418, 0.008, 0.0095), F(0.05, 0.39, 0.01, 0.0085), F(0.046, 0.358, 0.015, 0.007)]), ...infant(-0.05, 0.215, 1.05, 10));
    if (i === 1) fig.push(...woman(0.012, -1), limb([F(-0.012, 0.418, 0.008, 0.0095), F(-0.034, 0.392, 0.012, 0.008), F(-0.05, 0.42, 0.012, 0.0065)]), limb([F(0.036, 0.416, 0.008, 0.0095), F(0.048, 0.37, 0.012, 0.0085), F(0.026, 0.35, 0.017, 0.007)]), limb([F(-0.053, 0.16, 0.006, 0.006), F(-0.053, 0.495, 0.006, 0.006)]), limb([F(-0.08, 0.455, 0.006, 0.006), F(-0.026, 0.455, 0.006, 0.006)]));
    if (i === 2) fig.push(...woman(-0.012, 1), limb([F(-0.036, 0.416, 0.008, 0.0095), F(-0.046, 0.37, 0.012, 0.0085), F(-0.02, 0.385, 0.017, 0.007)]), limb([F(0.012, 0.416, 0.008, 0.0095), F(0.038, 0.38, 0.012, 0.008), F(0.054, 0.345, 0.012, 0.0065)]), limb([F(0.055, 0.165, 0.007, 0.006), F(0.055, 0.35, 0.007, 0.006)]), limb([F(0.022, 0.205, 0.008, 0.0035), F(0.032, 0.17, 0.008, 0.006), F(0.055, 0.158, 0.008, 0.007), F(0.078, 0.17, 0.008, 0.006), F(0.088, 0.205, 0.008, 0.0035)]), limb([F(0.034, 0.326, 0.007, 0.005), F(0.076, 0.326, 0.007, 0.005)]));
    parts.push([union(0.003, ...fig), 0.004], [limb([F(-0.075, 0.148, 0.004, 0.008), F(0, 0.142, 0.006, 0.009), F(0.075, 0.148, 0.004, 0.008)]), 0.004]);
  }
  f = add(f, parts);

  // the tiara of the pope lies on its side, the cross to his left; the closed crown of Sardinia stands behind it
  const T0 = 0.645, tc = [0.222, T0 + 0.047, 0.2], tr = M3.fromAxes([0.2, 0.05, 0.98], V.norm([0.97, 0.14, -0.2]), V.norm(V.cross([0.2, 0.05, 0.98], [0.97, 0.14, -0.2])));
  const W = (x, y, z) => V.add(tc, M3.apply(tr, [x, y, z])), rr = (y) => 0.045 * Math.sqrt(Math.max(0.02, 1 - ((y + 0.012) / 0.077) ** 2)), wear = [];
  let tiara = union(0.004, E(W(0, -0.005, 0), [0.045, 0.068, 0.045], tr), cone(W(0, -0.06, 0), W(0, -0.04, 0), 0.036, 0.041));
  for (const y of [-0.052, -0.018, 0.018]) { wear.push([torus(W(0, y, 0), rr(y) + 0.001, 0.0056, tr), 0.002]); for (let k = 0; k < 10; k++) { const a = k * 36 * RAD, r = rr(y + 0.012) + 0.003; wear.push([limb([[...W(Math.sin(a) * r, y + 0.004, Math.cos(a) * r), 0.0042], [...W(Math.sin(a) * r * 1.0, y + 0.012, Math.cos(a) * r * 1.0), 0.005], [...W(Math.sin(a) * r, y + 0.021, Math.cos(a) * r), 0.003]]), 0.0015]); } }
  wear.push([sphere(W(0, 0.069, 0), 0.0115), 0.003], [limb([[...W(0, 0.075, 0), 0.0038], [...W(0, 0.112, 0), 0.0038]]), 0.001], [limb([[...W(-0.0165, 0.096, 0), 0.0036], [...W(0.0165, 0.096, 0), 0.0036]]), 0.001]);
  for (const s of [-1, 1]) wear.push([limb([[...W(0.02 * s, -0.062, -0.03), 0.009], [...V.add(W(0.05 * s, -0.075, -0.03), [0, -0.006, 0]), 0.0095], [...V.add(W(0.07 * s, -0.06, -0.03), [0, -0.008, 0]), 0.006]]), 0.004]);
  tiara = add(tiara, wear);
  const kc = [0.302, T0, -0.03], K = (deg, r, y) => [kc[0] + Math.sin(deg * RAD) * r, kc[1] + y, kc[2] + Math.cos(deg * RAD) * r], crown = [[torus([kc[0], T0 + 0.007, kc[2]], 0.062, 0.0085), 0.002], [torus([kc[0], T0 + 0.028, kc[2]], 0.063, 0.0052), 0.002], [region((x, y, z) => Math.max(Math.abs(Math.hypot(x - kc[0], z - kc[2]) - 0.061) - 0.005, y - T0 - 0.03, T0 - y), [kc[0] - 0.08, T0, kc[2] - 0.08, kc[0] + 0.08, T0 + 0.04, kc[2] + 0.08]), 0.001]];
  for (let k = 0; k < 8; k++) { const a = k * 45 + 10; crown.push([limb([[...K(a, 0.062, 0.03), 0.0065], [...K(a, 0.079, 0.06), 0.0068], [...K(a, 0.079, 0.088), 0.0066], [...K(a, 0.058, 0.108), 0.006], [...K(a, 0.03, 0.105), 0.0056], [...K(a, 0.008, 0.092), 0.005]]), 0.002]); for (let j = 0; j < 6; j++) { const t = j / 5; crown.push([sphere(K(a, 0.07 + 0.017 * Math.sin(t * 2.6), 0.045 + 0.06 * t), 0.0052), 0.001]); } for (const d of [-9, 0, 9]) crown.push([limb([[...K(a + 22.5 + d * 0.4, 0.064, 0.03), 0.0045], [...K(a + 22.5 + d, 0.068, 0.047 + (d ? 0 : 0.012)), 0.0055]]), 0.002]); }
  crown.push([sphere([kc[0], T0 + 0.108, kc[2]], 0.0145), 0.004], [cone([kc[0], T0 + 0.085, kc[2]], [kc[0], T0 + 0.1, kc[2]], 0.009, 0.007), 0.003], [limb([[kc[0], T0 + 0.12, kc[2], 0.0044], [kc[0], T0 + 0.152, kc[2], 0.0044]]), 0.001], [limb([[...K(75, 0.015, 0.138), 0.0042], [...K(255, 0.015, 0.138), 0.0042]]), 0.001]);
  f = add(f, [[tiara, 0.003], ...crown, [E([0.175, T0 + 0.012, 0.03], [0.06, 0.016, 0.08]), 0.01], [limb([[0.12, T0 + 0.012, 0.1, 0.016], [0.17, T0 + 0.02, 0.0, 0.02], [0.23, T0 + 0.012, -0.05, 0.015]]), 0.012]]);

  // the scabbard hangs from the sash before the altar: flat, with a rib, bands and a knob
  const top = [0.098, 0.93, 0.262], tip = [0.11, 0.098, 0.13], d = V.norm(V.sub(tip, top)), nn = V.norm(V.mad([0.35, 0, 0.94], d, -V.dot([0.35, 0, 0.94], d))), w = V.cross(d, nn), Q = M3.fromAxes(w, d, nn), len = V.dist(top, tip), S = (t, a = 0, b = 0) => V.add(V.mad(top, d, t), V.add(V.mul(w, a), V.mul(nn, b)));
  const sheath = [[box(S(len * 0.5), [0.0185, len * 0.5, 0.0065], 0.004, Q), 0.001], [limb([[...S(0.02, 0, 0.006), 0.005], [...S(len - 0.02, 0, 0.006), 0.005]]), 0.002], ...[-1, 1].map((s) => [limb([[...S(0.02, 0.0165 * s, 0.003), 0.0036], [...S(len - 0.02, 0.0165 * s, 0.003), 0.0036]]), 0.0015]), [E(S(len + 0.004), [0.026, 0.024, 0.012], Q), 0.004], [E(S(len + 0.002, 0, 0.008), [0.013, 0.013, 0.008], Q), 0.002]];
  for (const t of [0.36, 0.375, 0.71, 0.725]) sheath.push([box(S(t * 1.01), [0.0215, 0.0045, 0.0095], 0.003, Q), 0.0015]);
  // (the field of a cherub's face has a second, stray zero a hand's breadth before the altar: nothing of the stone reaches as far as that)
  f = intersect(f, region((x, y, z) => Math.hypot(x - AL.c[0], z - AL.c[1]) - 0.335, [AL.c[0] - 0.34, -0.05, AL.c[1] - 0.34, AL.c[0] + 0.34, 1.1, AL.c[1] + 0.34]), 0.001);
  return [[f, 0.001], ...sheath];
}

/** @param {{parts?: string[]}} o `mars`, `altar`; without them both */
export function build({ parts = null } = {}) {
  const on = (n) => !parts || parts.includes(n), list = [];
  if (!parts || on('mars') || on('nude') || on('cloth')) {
    const F = figure(); list.push([F.f, 0.001]);
    if (!on('nude') || !parts) {
      list.push(...sash(F), ...cloak(F));
      const h = headClay(); list.push([scale(move(h, HR, V.mul(HEAD, 1 / HS)), HS), 0.012]);
      list.push(...sword(!parts || on('blade')), [move(shieldClay(), SH.R, SH.c), 0.002]);
    }
  }
  if (parts && on('head')) { const h = headClay(); list.push([scale(move(h, HR, V.mul(HEAD, 1 / HS)), HS), 0.012]); }
  if (parts && on('shield')) list.push([move(shieldClay(), SH.R, SH.c), 0.002]);
  if (on('altar')) list.push(...altarClay());
  void meetAll; void cone; void noise3; void strap; void dirHead; void toHead;
  const [[f0], ...rest] = list;
  return rest.length ? add(f0, rest) : f0;
}
