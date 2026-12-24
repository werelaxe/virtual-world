/**
 * Saint Alexander Nevsky in his niche by the north portico of the Kazan Cathedral, by Stepan Pimenov (bronze, 1807-1811). In clay, from the close photograph taken
 * from below [Shakko, Wikimedia Commons, "Alexandr Nevsky in Kazan Cathedral 01"]: `N1` is its camera, so a pixel and a depth are a point; depths are an estimate.
 *
 * What makes him this saint and no other: he has laid down his arms and looks up to heaven. The head thrown back, thick curls, a short curled beard; the right hand
 * on the heart, the left held away, open; a Roman cuirass with a round belly over a tunic with a border of scrolls, palmette lappets, shoulder plates; the
 * cloak knotted on the breast, its fringed edge running down to the left wrist and from there on to the great oval shield with a rayed cross that leans at his
 * knee; behind it the helmet and the sword of the Swedes on the ground.
 *
 * Frame: metres of a man 1.8 high, y = 0 on the bronze plinth, +z out of the niche, +x his left.
 */
import { V, M3, sphere, cone, torus, box, union, add, carve, intersect, offset, displace, move, scale, smoothstep, noise3 } from '../horse-tamers/lib/sdf.js';
import { photo } from '../garden-statues/lib/photo.js';
import { trunk, leg, arm, shoulders, frame } from '../garden-statues/lib/body.js';
import { limb, digit } from '../garden-statues/lib/anatomy.js';
import { portrait } from '../garden-statues/lib/portrait.js';
import { wrap, mantle, net } from '../garden-statues/lib/mantle.js';
import { region, onto, cut, roundOf } from './lib/general.js';
import { E, beard, brows, lockHair, scrolls, wool, plinth } from './lib/bronze.js';

const N1 = photo({ eye: [0.014, -0.762, 5.102], yaw: 0, pitch: -18.7, roll: 0, focal: 4500, size: [1280, 1707] }), P = (x, y, z = 0) => N1.atZ(x, y, z), D = Math.PI / 180;
export const VIEWS = { n1: cut(N1, 430, 200, 1140, 1707), head: cut(N1, 560, 215, 800, 445), breast: cut(N1, 440, 390, 900, 740), waist: cut(N1, 430, 640, 1140, 1220), feet: cut(N1, 430, 1050, 1050, 1707), left: { yaw: 50, pitch: -8, roll: 0, dist: 9, target: [0.1, 0.9, 0], span: 2.1, aspect: 0.6 }, right: { yaw: -50, pitch: -8, roll: 0, dist: 9, target: [0.1, 0.9, 0], span: 2.1, aspect: 0.6 } };
export const BOUNDS = [-0.36, -0.1, -0.36, 0.66, 1.88, 0.44];
export const CLOSED = true, FINE = 1.46;

const sh = { R: P(562, 496, 0.0), L: P(808, 522, -0.035) }, el = { R: P(600, 564, 0.262), L: P(893, 745, 0.0) }, wr = { R: P(764, 566, 0.215), L: P(990, 918, 0.1) };
const hip = { R: P(598, 905, 0), L: P(772, 905, 0) }, knee = { R: P(538, 1240, 0.16), L: P(752, 1216, 0.07) }, ankle = { R: P(596, 1505, -0.03), L: P(713, 1524, 0.02) };
const C = frame([0.062, 1.432, 0.068], [0, 1, 0.04], [0, 0, 1]);
export const FACE = { at: [0.061, 1.628, 0.046], R: M3.euler(-23, -19, 11), s: 0.915, high: { eye: 0.0032, mouth: -0.0665, chin: -0.1185, brow: 0.0215 }, gap: 0.0318 };

function body() {
  const T = trunk([[0.066, 0.8, 0, 0.165, 0.12, 0.125, -6], [0.068, 0.9, 0, 0.172, 0.13, 0.13, -6], [0.07, 1.0, 0, 0.166, 0.135, 0.12, -4], [0.072, 1.12, 0, 0.166, 0.134, 0.118, 0], [0.07, 1.24, 0, 0.18, 0.142, 0.13, 2], [0.067, 1.335, 0, 0.182, 0.13, 0.124, 2], [0.064, 1.4, -0.004, 0.135, 0.095, 0.1, 0], [0.063, 1.445, 0.004, 0.08, 0.06, 0.07, 0], [0.063, 1.5, 0.01, 0.02, 0.02, 0.02, 0]]);
  const A = { R: arm({ sh: sh.R, el: el.R, wr: wr.R, front: [0.3, 1, 0], s: 1.17, male: 0.7, sharp: true }), L: arm({ sh: sh.L, el: el.L, wr: wr.L, front: [0, 0.5, 1], s: 1.12, male: 0.6 }) };
  const f = add(shoulders(T, { C, head: FACE.at, skull: (p) => M3.apply(FACE.R, p), sh, el, s: 1.02, male: 1, neck: 0.056, turn: -1 }), [[A.R.field, 0.03], [A.L.field, 0.03], [E(P(671, 408, 0.098), [0.011, 0.016, 0.012]), 0.022]]);
  return { f, T, A };
}

/* ------------------------------------------------------------------------------------------------ the armour */
/** The lower edge of the cuirass, drawn on the photograph: dips under the belly, rises over the hips. */
const EDGE = [[528, 806], [548, 797], [580, 797], [600, 810], [620, 836], [645, 856], [680, 868], [714, 866], [742, 852], [760, 828], [772, 800], [800, 795]];
function cuirass(F) {
  const shell = union(0.045, offset(F.T, 0.014), E(P(684, 784, 0.1), [0.094, 0.092, 0.08]), E(P(682, 760, 0.08), [0.12, 0.13, 0.075]), E(P(612, 560, 0.075), [0.075, 0.065, 0.06]), E(P(752, 560, 0.075), [0.075, 0.065, 0.06])), parts = [];
  const lim = EDGE.map(([x, y]) => P(x, y, 0.12)), edge = (x) => { for (let i = 0; i < lim.length - 1; i++) if (x < lim[i + 1][0]) { const t = Math.max(0, (x - lim[i][0]) / (lim[i + 1][0] - lim[i][0])); return lim[i][1] + (lim[i + 1][1] - lim[i][1]) * t; } return lim[lim.length - 1][1]; };
  const f = intersect(shell, region((x, y, z) => Math.max(z > 0 ? edge(x) - y : 0.985 - y, y - 1.4)), 0.004);
  const on = (x, y, l = 0) => { const q = N1.onto(shell, x, y, l); return q || P(x, y, 0.13); };
  for (const [l, r] of [[0.002, 0.0062], [0.0005, 0.0035]]) parts.push([limb(EDGE.map(([x, y]) => [...on(x, y - (r < 0.005 ? 13 : 2), l), r])), 0.002]);
  // the belt of two straps, the hinge at his right with its rivets
  for (const y of [664, 672, 704, 712]) parts.push([limb([528, 545, 570, 600, 630, 660, 700].map((x) => [...on(x, y - (x - 528) * 0.03, 0), 0.0052])), 0.003]);
  for (const x of [545, 560]) parts.push([limb([720, 745, 770, 792].map((y) => [...on(x, y, 0), 0.0034])), 0.001]);
  for (const y of [735, 756, 777]) for (const x of [545, 560]) parts.push([sphere(on(x, y, 0.002), 0.0052), 0.001]);
  // the collar with its little key pattern
  parts.push([limb([[600, 432], [628, 452], [655, 468], [682, 478], [712, 477], [740, 478], [762, 470]].map(([x, y]) => [...P(x, y, x < 640 || x > 735 ? 0.105 : 0.12), 0.011])), 0.004]);
  for (let i = 0; i < 11; i++) { const x = 655 + i * 9.5; if (Math.abs(x - 684) > 12) parts.push([box(P(x, 474 + 2 * (i % 2), 0.134), [0.0036, 0.0042, 0.003], 0.001), 0.001]); }
  return add(f, parts);
}

/** The lappets under the rim, each with a rosette and a palmette, laid on what is behind them. */
function lappets(on) {
  const parts = [];
  for (const [x, y, a, w] of [[576, 842, 30, 0.025], [634, 890, 12, 0.026], [741, 886, -14, 0.025], [800, 846, -30, 0.022]]) {
    const o = N1.onto(on, x, y, 0.006), R = M3.mul(M3.rotY((x - 690) * 0.26), M3.rotZ(-a)), Q = (u, v, h = 0) => V.add(o, M3.apply(R, [u, v, h]));
    const plate = union(0.002, box(Q(0, 0.012), [w, 0.032, 0.005], 0.003, R), E(Q(0, -0.02), [w, 0.026, 0.0065], R));
    parts.push([plate, 0.002], [limb([Q(-w, 0.04), Q(-w, -0.02), Q(-w * 0.7, -0.038), Q(0, -0.046), Q(w * 0.7, -0.038), Q(w, -0.02), Q(w, 0.04)].map((p) => [...V.mad(p, M3.apply(R, [0, 0, 1]), 0.004), 0.0032])), 0.001], [limb([[...Q(-w, 0.0, 0.004), 0.0026], [...Q(w, 0.0, 0.004), 0.0026]]), 0.001]);
    for (const [u, v] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) parts.push([E(Q(u * w * 0.36, 0.021 + v * w * 0.32, 0.005), [w * 0.32, w * 0.3, 0.004], R), 0.001]);
    parts.push([sphere(Q(0, 0.021, 0.006), 0.0045), 0.001]);
    for (let i = -2; i <= 2; i++) parts.push([limb([[...Q(0, -0.036, 0.004), 0.002], [...Q(i * w * 0.3, -0.018 - Math.abs(i) * 0.001, 0.005), 0.0034], [...Q(i * w * 0.36, -0.006 - Math.abs(i) * 0.005, 0.005), 0.0022]]), 0.001]);
  }
  return parts;
}

/** The plates over the right shoulder, one under the other, and the rolled sleeve that comes out of them. */
function shoulder() {
  const a = sh.R, d = V.norm([-0.12, -0.72, 0.68]), core = union(0.02, limb([[...V.add(a, [0.045, 0.035, 0.0]), 0.056], [...V.add(a, [-0.008, 0.012, 0.01]), 0.067], [...V.mad(a, d, 0.07), 0.067], [...V.mad(a, d, 0.15), 0.064]]));
  const T = (x, y, z) => (x - a[0]) * d[0] + (y - a[1]) * d[1] + (z - a[2]) * d[2], L = 0.034;
  const plates = intersect(displace(offset(core, 0.006), (x, y, z) => { const q = (T(x, y, z) + 0.075) / L, k = q - Math.floor(q); return 0.0085 * k ** 1.4 * smoothstep(1, 0.93, k); }, 0.009, 0.02), region((x, y, z) => T(x, y, z) - 0.083), 0.003), parts = [];
  for (let j = 0; j < 4; j++) for (const s of [-60, 40]) { const t = -0.075 + L * (j + 0.45), o = V.mad(a, d, t), u = V.norm(V.cross(d, [1, 0, 0])), w = V.cross(u, d), g = s * D, q = V.add(V.mul(u, -Math.cos(g)), V.mul(w, Math.sin(g))); parts.push([sphere(onto(plates, V.mad(o, q, 0.2), q, 0.3), 0.0044), 0.001]); }
  // shirt: creases, then the thick roll before the elbow
  const cloth = displace(limb([[...V.mad(a, d, 0.06), 0.065], [...V.mad(a, d, 0.13), 0.066], [...V.lerp(a, el.R, 0.7), 0.064]]), (x, y, z) => 0.0055 * Math.sin(T(x, y, z) * 150 + 3 * Math.sin((x - a[0]) * 26) + 2 * z * 20), 0.006, 0.02), e = V.norm(V.sub(el.R, a));
  for (const [t, r, w, g] of [[0.68, 0.056, 0.0145, 0], [0.76, 0.0555, 0.0135, 9], [0.83, 0.053, 0.0105, -6]]) parts.push([torus(V.lerp(a, el.R, t), r, w, M3.alongY(V.norm(V.add(e, [0.1 * Math.sin(g), 0.02 * g * 0.6, 0])), [1, 0, 0])), 0.006]);
  return [[plates, 0.004], [cloth, 0.006], ...parts];
}

/* ------------------------------------------------------------------------------------------------ tunic and legs */
const lap = (points, h, up, o = {}) => ({ lap: points, h, up, ends: [0, 0], ...o });
export const legsOf = () => ['R', 'L'].map((q) => leg({ hip: hip[q], knee: knee[q], ankle: ankle[q], front: [q === 'L' ? 0.08 : -0.3, 0, 1], side: q === 'L' ? 1 : -1, s: q === 'L' ? 1.13 : 1.04, male: 0.2, dimples: 0 }).field);
function skirt(legs) {
  const hull = union(0.05, offset(legs[0], 0.01), offset(legs[1], 0.016), cone([0.068, 1.0, -0.005], [0.068, 0.9, -0.005], 0.1, 0.13), cone([0.068, 0.9, -0.02], [0.062, 0.52, -0.02], 0.14, 0.155), cone(V.add(hip.R, [0.03, 0, 0.01]), V.add(knee.R, [0.016, 0.05, -0.03]), 0.088, 0.062));
  return mantle(wrap(hull, { axis: [[0.068, 1.02, 0], [0.055, 0.45, 0.02]], reach: 0.45, cell: 0.008, soft: 6 }), {
    photo: N1, against: union(0.02, ...legs), belly: 0.12, close: 0.0075,
    top: [0, 45, 90, 135, 180, 225, 270, 315].map((t) => ({ t, y: 0.975 })), hem: { bottom: { r: 0.0065, turn: 60 } },
    bottom: [[498, 1208], [530, 1211], [575, 1206], [615, 1192], [650, 1168], [690, 1148], [718, 1138], [740, 1170], [780, 1178], [818, 1186], [836, 1176], [856, 1174], [868, 1186], { t: 95, y: 0.52 }, { t: 135, y: 0.5 }, { t: 180, y: 0.49 }, { t: 225, y: 0.48 }, { t: 262, y: 0.47 }],
    lines: [
      lap([[622, 868], [585, 905], [545, 945], [512, 965]], [0, 0.01, 0.014, 0.01], [0, -1]),
      lap([[633, 879], [600, 925], [556, 975], [512, 1010]], [0, 0.013, 0.02, 0.014], [0, -1]),
      lap([[641, 886], [612, 950], [566, 1020], [508, 1080]], [0, 0.014, 0.024, 0.017], [0, -1]),
      lap([[652, 892], [632, 960], [592, 1040], [536, 1118]], [0, 0.013, 0.022, 0.0], [-1, -1]),
      { dart: [[560, 1000], [556, 1020], [540, 1040]], h: 0.005, w: 0.012 }, { dart: [[590, 1090], [570, 1125], [540, 1160]], h: 0.006, w: 0.016 },
      lap([[664, 892], [652, 960], [630, 1050], [600, 1130], [578, 1205]], [0, 0.016, 0.026, 0.028, 0.018], [-1, 0]),
      lap([[690, 885], [680, 960], [662, 1040], [642, 1110], [628, 1175]], [0, 0.016, 0.024, 0.026, 0.016], [-1, 0]),
      lap([[703, 885], [698, 960], [688, 1050], [680, 1145]], [0, 0.014, 0.02, 0.016], [-1, 0]),
      lap([[722, 890], [728, 960], [728, 1050], [724, 1138]], [0, 0.026, 0.036, 0.03], [-1, 0]),
      { ridge: [[792, 900], [796, 1000], [790, 1100]], h: 0.006, w: 0.03, ends: [0.05, 0.05] },
      lap([[842, 900], [845, 1000], [843, 1090], [836, 1178]], [0, 0.018, 0.024, 0.02], [-1, 0]),
      lap([[866, 900], [868, 1000], [866, 1090], [862, 1178]], [0, 0.02, 0.028, 0.022], [-1, 0]),
      { dart: [[560, 1062], [566, 1085], [590, 1100]], h: 0.006, w: 0.014 },
    ],
  }).field;
}
/** Its border: two lines and running scrolls. */
function border(q) {
  const HEM = [[498, 1208], [530, 1211], [575, 1206], [615, 1192], [650, 1168], [690, 1148], [714, 1140]], HEM2 = [[738, 1171], [780, 1178], [818, 1184], [850, 1176]], parts = [];
  for (const H of [HEM, HEM2]) {
    for (const [up, r] of [[62, 0.0032], [70, 0.0018], [7, 0.0028]]) { const p = []; for (let i = 0; i < H.length - 1; i++) for (let j = 0; j < 5; j++) { const t = j / 5, x = H[i][0] + (H[i + 1][0] - H[i][0]) * t, y = H[i][1] + (H[i + 1][1] - H[i][1]) * t - up, w = N1.onto(q, x, y, 0.0005); if (w) p.push([...w, r]); } if (p.length > 3) parts.push([limb(p), 0.001]); }
    const line = []; let L = 0, last = null;
    for (let i = 0; i < H.length - 1; i++) for (let j = 0; j < 12; j++) { const t = j / 12, x = H[i][0] + (H[i + 1][0] - H[i][0]) * t, y = H[i][1] + (H[i + 1][1] - H[i][1]) * t - 35, w = N1.onto(q, x, y, 0.0008); if (!w) continue; if (last) L += V.dist(w, last); else L = 0.02; const u = last ? V.norm(V.sub(w, last)) : [1, 0, 0]; last = w; if (L > 0.047) { L = 0; line.push({ p: w, u, v: [0, 1, 0] }); } }
    parts.push(...scrolls(line, 0.0195, { w: 0.0032 }));
  }
  return parts;
}
/** Smooth greaves with a plate over the knee, a shoe with a strap. */
function shoes(legs) {
  const parts = [];
  for (const [q, i, toe, up] of [['R', 0, [-0.62, 0.78], 1], ['L', 1, [0.02, 1], 0]]) {
    const k = knee[q], a = ankle[q], f = V.norm([toe[0], 0, toe[1]]), s = [f[2], 0, -f[0]], pit = up ? -0.42 : 0, g = up ? 0.014 : 0.006, G = (z, y, x = 0) => [a[0] + f[0] * z + s[0] * x, g + y + Math.max(0, 0.13 - z) * -pit * 0.75, a[2] + f[2] * z + s[2] * x], R = M3.mul(M3.fromAxes(s, [0, 1, 0], f), M3.rotX(up ? 14 : 0));
    // the knee plate with its rivets
    parts.push([intersect(offset(E(V.add(k, V.mul(f, 0.012)), [0.058, 0.066, 0.06]), 0), region((x, y, z) => -((x - k[0]) * f[0] + (z - k[2]) * f[2]) - 0.02), 0.004), 0.004]);
    parts.push([torus(V.add(k, [0, -0.045, 0.006]), 0.05, 0.0036, M3.rotX(8)), 0.002], [torus(V.add(k, [0, 0.03, 0.002]), 0.054, 0.0036, M3.rotX(-6)), 0.002]);
    for (const o of [-45, -15, 15, 45]) parts.push([sphere(V.add(k, [Math.sin(o * D) * 0.058, 0.022, Math.cos(o * D) * 0.058 + 0.012]), 0.004), 0.001]);
    // the foot
    const foot = union(0.03, E(G(-0.025, 0.045), [0.036, 0.042, 0.045], R), limb([[...a, 0.047], [...G(0.045, 0.074), 0.046], [...G(0.105, 0.05), 0.046], [...G(0.155, 0.034), 0.042], [...G(0.2, 0.026), 0.03]]), E(G(0.13, 0.026, 0.004), [0.049, 0.026, 0.085], R));
    parts.push([displace(foot, (x, y, z) => 0.003 * Math.sin(((x - a[0]) * f[0] + (z - a[2]) * f[2]) * 120 + 4 * y * 10) * smoothstep(0.02, 0.06, (x - a[0]) * f[0] + (z - a[2]) * f[2]) * smoothstep(0.17, 0.12, (x - a[0]) * f[0] + (z - a[2]) * f[2]), 0.003, 0.01), 0.012]);
    parts.push([torus(V.add(a, [f[0] * 0.006, 0.022, f[2] * 0.006]), 0.045, 0.0065, M3.rotX(12)), 0.003], [limb([[...V.add(a, V.add(V.mul(s, 0.042), [0, 0.02, 0])), 0.007], [...G(0.055, 0.1), 0.007], [...V.add(a, V.add(V.mul(s, -0.042), [0, 0.02, 0])), 0.007]]), 0.003], [cone(G(-0.03, 0.0), G(-0.03, 0.02), 0.032, 0.034), 0.006]);
  }
  return parts;
}

/* ------------------------------------------------------------------------------------------------ the cloak */
const cloth = (rows, o) => mantle(net(rows, { cell: 0.009 }), { photo: N1, half: 0.0065, belly: 0.12, close: 0.0075, ...o }).field;
/** Rows run the other way, so that the outer side looks out. */
const flip = (rows) => rows.map((r) => r.slice().reverse());
function cloak(on) {
  const parts = [];
  // 1. from the knot down across the breast to the left wrist
  const front = cloth([
    [P(692, 484, 0.142), P(742, 505, 0.162), P(800, 560, 0.165), P(838, 660, 0.15), P(872, 770, 0.125), P(925, 850, 0.125), P(985, 868, 0.12)],
    [P(686, 490, 0.148), P(722, 555, 0.178), P(768, 640, 0.186), P(808, 735, 0.176), P(852, 822, 0.158), P(918, 878, 0.158), P(992, 880, 0.152)],
    [P(680, 490, 0.148), P(700, 585, 0.18), P(730, 680, 0.19), P(772, 765, 0.182), P(826, 842, 0.17), P(894, 900, 0.17), P(982, 897, 0.166)],
    [P(674, 488, 0.142), P(676, 600, 0.17), P(690, 728, 0.176), P(764, 795, 0.172), P(808, 862, 0.166), P(872, 914, 0.166), P(962, 912, 0.16)]],
  { against: on, hem: { bottom: { r: 0.008, turn: 90 } }, lines: [
    lap([[698, 505], [735, 590], [775, 690], [822, 790], [876, 858], [940, 880]], [0.004, 0.018, 0.026, 0.026, 0.022, 0.012], [1, -1]),
    lap([[704, 500], [752, 580], [796, 665], [836, 755], [880, 830]], [0.004, 0.016, 0.022, 0.02, 0], [1, -1]),
    lap([[690, 505], [716, 600], [748, 695], [792, 785], [850, 860], [905, 893]], [0.004, 0.016, 0.022, 0.024, 0.02, 0.01], [1, -1]),
    lap([[684, 510], [694, 610], [716, 700], [757, 772]], [0.004, 0.012, 0.016, 0], [1, -1]),
    lap([[715, 500], [775, 555], [808, 610]], [0.004, 0.012, 0], [1, -1]),
  ] });
  parts.push([front, 0.004]);
  // its edge of wool
  const E1 = [[640, 712], [668, 720], [692, 740], [728, 752], [762, 790], [782, 826], [806, 858], [840, 890], [876, 912], [920, 916], [958, 908]].map(([x, y]) => N1.onto(front, x + 4, y - 9, -0.002)).filter(Boolean);
  parts.push([wool(E1, 0.0115), 0.003]);
  // the knot and the end that hangs under the forearm in steps
  const K = P(683, 487, 0.158); parts.push([E(K, [0.021, 0.0145, 0.016]), 0.006], [box(P(684, 474, 0.142), [0.03, 0.0085, 0.006], 0.002, M3.rotZ(4)), 0.002]);
  for (const [a, b, c, r] of [[[672, 492], [656, 512], [652, 545], 0.013], [[678, 494], [668, 520], [668, 550], 0.011]]) parts.push([limb([[...P(...a, 0.15), r], [...P(...b, 0.155), r * 1.1], [...P(...c, 0.15), r * 0.9]]), 0.008]);
  const tail = cloth(flip([[P(690, 560, 0.165), P(672, 562, 0.178), P(652, 560, 0.168)], [P(691, 640, 0.172), P(670, 640, 0.188), P(648, 636, 0.176)], [P(690, 694, 0.172), P(668, 686, 0.188), P(646, 676, 0.176)]]), { lines: [lap([[676, 560], [676, 620], [678, 690]], [0.006, 0.01, 0.01], [1, 0]), lap([[660, 560], [659, 620], [658, 682]], [0.006, 0.008, 0.008], [1, 0])] });
  const tail2 = cloth(flip([[P(652, 640, 0.168), P(638, 645, 0.172), P(626, 650, 0.158)], [P(658, 690, 0.166), P(640, 690, 0.172), P(626, 690, 0.156)], [P(664, 722, 0.164), P(644, 720, 0.17), P(627, 716, 0.154)]]), { lines: [lap([[642, 645], [642, 715]], [0.006, 0.008], [1, 0])] });
  parts.push([tail, 0.004], [tail2, 0.004]);
  // 2. over the left shoulder: long pipes down the upper arm, hooked back at the elbow
  const left = cloth([
    [P(748, 446, 0.04), P(780, 450, 0.06), P(808, 470, 0.065), P(826, 494, 0.02), P(828, 510, -0.06), P(790, 520, -0.12)],
    [P(762, 520, 0.125), P(792, 536, 0.12), P(820, 552, 0.09), P(850, 580, 0.03), P(852, 600, -0.06), P(800, 620, -0.15)],
    [P(785, 620, 0.13), P(812, 634, 0.12), P(840, 650, 0.095), P(872, 670, 0.035), P(878, 690, -0.06), P(810, 700, -0.17)],
    [P(815, 720, 0.13), P(838, 736, 0.12), P(862, 742, 0.095), P(900, 722, 0.05), P(906, 740, -0.05), P(830, 800, -0.18)],
    [P(840, 790, 0.125), P(860, 800, 0.115), P(880, 780, 0.08), P(905, 750, 0.045), P(925, 800, -0.05), P(850, 900, -0.19)]],
  { against: on, lines: [
    lap([[800, 480], [826, 570], [846, 670], [862, 770]], [0.004, 0.018, 0.022, 0.012], [1, 0]), lap([[822, 490], [848, 580], [866, 660], [874, 740]], [0.004, 0.016, 0.022, 0.01], [1, 0]),
    lap([[838, 500], [862, 590], [880, 670], [888, 712]], [0.004, 0.014, 0.018, 0.0], [1, 0]), lap([[776, 480], [800, 560], [826, 660], [845, 750]], [0.0, 0.012, 0.016, 0.0], [1, 0]), lap([[850, 760], [872, 735], [896, 716], [910, 716]], [0.0, 0.016, 0.02, 0.012], [0, -1]),
    lap([[852, 640], [866, 690], [884, 722], [902, 728]], [0.0, 0.012, 0.014, 0.008], [0, -1]), lap([[788, 470], [812, 550], [832, 640]], [0.0, 0.012, 0.0], [1, 0])] });
  parts.push([left, 0.004]);
  parts.push([limb([[704, 478, 0.146, 0.011], [742, 458, 0.12, 0.0135], [768, 452, 0.075, 0.0145], [788, 462, 0.01, 0.015], [796, 480, -0.07, 0.015]].map(([x, y, z, r]) => [...P(x, y, z), r])), 0.012], [E(P(800, 490, -0.01), [0.06, 0.05, 0.075], M3.rotZ(-28)), 0.02]);
  // the rolls of cloth on the wrist
  for (const [a, r] of [[[[872, 850, 0.12], [912, 876, 0.14], [955, 872, 0.15], [988, 858, 0.13], [996, 862, 0.06]], 0.0125], [[[880, 872, 0.14], [925, 893, 0.155], [965, 888, 0.16], [1000, 874, 0.13], [1004, 884, 0.06]], 0.0125], [[[886, 898, 0.15], [925, 908, 0.158], [965, 902, 0.155], [994, 892, 0.12]], 0.0105]]) parts.push([limb(a.map((p) => [...P(...p), r])), 0.008]);
  // 3. from the wrist to the rim of the shield
  const hang = cloth([
    [P(858, 900, 0.1), P(880, 905, 0.13), P(910, 908, 0.14), P(945, 906, 0.135), P(980, 900, 0.09)],
    [P(866, 970, 0.1), P(890, 985, 0.14), P(922, 990, 0.155), P(955, 985, 0.14), P(985, 960, 0.08)],
    [P(872, 1050, 0.11), P(892, 1070, 0.15), P(922, 1070, 0.17), P(950, 1045, 0.15), P(976, 1012, 0.09)],
    [P(884, 1082, 0.11), P(904, 1112, 0.145), P(930, 1112, 0.165), P(955, 1092, 0.155), P(985, 1050, 0.11)]],
  { lines: [lap([[880, 905], [892, 985], [905, 1060], [912, 1112]], [0.004, 0.02, 0.024, 0.014], [1, 0]), lap([[925, 905], [905, 985], [890, 1060]], [0.004, 0.016, 0], [1, 0]), lap([[960, 905], [936, 985], [916, 1060], [914, 1100]], [0.004, 0.02, 0.024, 0.0], [-1, 0]), lap([[980, 940], [962, 1000], [945, 1050], [942, 1100]], [0.0, 0.016, 0.02, 0.012], [-1, 0])] });
  parts.push([hang, 0.004]);
  for (const [a, r] of [[[[945, 1092, 0.15], [960, 1055, 0.14], [985, 1042, 0.11], [1004, 1062, 0.06], [1010, 1100, 0.0]], 0.0135], [[[958, 1070, 0.14], [975, 1034, 0.12], [995, 1040, 0.08], [1010, 1070, 0.03]], 0.011], [[[966, 1030, 0.12], [982, 1022, 0.09], [998, 1036, 0.03], [1000, 1060, -0.03]], 0.0115]]) parts.push([limb(a.map((p) => [...P(...p), r])), 0.01]);
  // 4. the roll over the right shoulder, and what falls behind that arm with its fringed edge
  parts.push([limb([[668, 480, 0.135], [636, 456, 0.128], [604, 430, 0.105], [572, 414, 0.07], [545, 416, 0.02], [530, 430, -0.05]].map((p, i) => [...P(...p), [0.0105, 0.0125, 0.014, 0.015, 0.016, 0.018][i]])), 0.008], [limb([[660, 470, 0.13], [628, 442, 0.11], [600, 418, 0.08], [570, 404, 0.03], [560, 408, -0.05]].map((p) => [...P(...p), 0.0105])), 0.008]);
  const right = cloth(flip([
    [P(520, 428, 0.07), P(505, 430, 0.03), P(508, 432, -0.04), P(560, 430, -0.11), P(650, 440, -0.13)],
    [P(478, 500, 0.075), P(462, 505, 0.02), P(470, 510, -0.06), P(550, 520, -0.15), P(650, 520, -0.16)],
    [P(472, 580, 0.06), P(455, 590, 0.01), P(470, 595, -0.07), P(550, 600, -0.17), P(650, 600, -0.17)],
    [P(466, 690, 0.045), P(450, 695, 0.0), P(480, 710, -0.08), P(560, 710, -0.17), P(660, 710, -0.18)],
    [P(452, 772, 0.045), P(456, 800, 0.0), P(486, 830, -0.08), P(560, 830, -0.17), P(660, 830, -0.18)],
    [P(478, 812, 0.02), P(476, 868, -0.02), P(494, 900, -0.09), P(560, 920, -0.17), P(660, 920, -0.18)]]),
  { against: on, lines: [lap([[505, 440], [494, 540], [490, 650], [486, 760]], [0.004, 0.016, 0.02, 0.014], [-1, 0]), lap([[522, 560], [512, 660], [508, 780]], [0, 0.016, 0.018], [-1, 0]), lap([[482, 470], [474, 560], [470, 660], [466, 760]], [0, 0.01, 0.014, 0.01], [-1, 0])] });
  parts.push([right, 0.004]);
  parts.push([wool([590, 640, 690, 740, 776].map((y, i) => P(457 - i, y, 0.052 - 0.002 * i)), 0.011), 0.004], [wool([[452, 776, 0.05], [462, 800, 0.035], [470, 818, 0.02], [476, 860, -0.01]].map((p) => P(...p)), 0.009), 0.004]);
  const back = cloth([
    [P(500, 860, -0.1), P(560, 860, -0.16), P(680, 860, -0.19), P(800, 860, -0.18), P(870, 860, -0.12)],
    [P(486, 1000, -0.1), P(550, 1000, -0.18), P(680, 1010, -0.21), P(800, 1010, -0.2), P(880, 1000, -0.12)],
    [P(490, 1200, -0.11), P(560, 1220, -0.18), P(680, 1240, -0.2), P(790, 1240, -0.2), P(870, 1200, -0.14)],
    [P(520, 1330, -0.15), P(590, 1400, -0.17), P(660, 1420, -0.18), P(740, 1420, -0.2), P(850, 1330, -0.17)]],
  { against: on, lines: [lap([[498, 900], [494, 1000], [496, 1150]], [0, 0.02, 0.02], [-1, 0]), lap([[618, 1150], [632, 1240], [644, 1330], [642, 1415]], [0, 0.03, 0.042, 0.035], [-1, 0]), lap([[655, 1150], [664, 1230], [684, 1300], [682, 1400]], [0, 0.026, 0.036, 0.03], [-1, 0]), lap([[600, 1150], [610, 1240], [618, 1330], [614, 1395]], [0, 0.02, 0.03, 0.026], [-1, 0])] });
  parts.push([back, 0.004]);
  return parts;
}

/* ------------------------------------------------------------------------------------------------ hands and head */
function hands() {
  const side = [], q = (p, r, o) => [digit(p, r, o), 0.003];
  // the right one lies on the breast: seen on its back, the fingers together, the thumb up along the strap
  const M = [P(796, 552, 0.222), P(799, 573, 0.216), P(797, 594, 0.21), P(790, 612, 0.204)], F = [[818, 549], [823, 578], [821, 600], [812, 620]];
  const palm = union(0.014, ...M.map((m) => cone(V.lerp(wr.R, m, 0.12), m, 0.0215, 0.0145)), sphere(V.lerp(wr.R, M[1], 0.5), 0.028), sphere(wr.R, 0.027), sphere(P(776, 540, 0.2), 0.02));
  side.push([palm, 0.012]);
  M.forEach((m, i) => { const t = P(...F[i], 0.158 - 0.002 * i), a = V.add(V.lerp(m, t, 0.45), [0.012, 0.001, 0.016]), b = V.add(V.lerp(m, t, 0.8), [0.008, 0, 0.006]); side.push(q([m, a, b, t], [0.0142, 0.0128, 0.0116, 0.0098], { out: [0.3, 0, 1] })); });
  side.push(q([P(772, 548, 0.215), P(770, 527, 0.218), P(769, 512, 0.207), P(768, 500, 0.196)], [0.0165, 0.0135, 0.0125, 0.0105], { out: [-0.2, 0.1, 1] }));
  side.push([box(P(798, 516, 0.158), [0.016, 0.019, 0.016], 0.005, M3.mul(M3.rotZ(12), M3.rotY(20))), 0.004]);                       // the buckle of the strap under it
  // the left one, open, palm down and forward
  const K = [P(1050, 902, 0.128), P(1052, 921, 0.14), P(1048, 938, 0.142), P(1038, 950, 0.136)], T = [[[1072, 901], [1092, 905], [1111, 909], 0.15], [[1076, 926], [1098, 936], [1118, 942], 0.168], [[1069, 942], [1086, 951], [1100, 958], 0.17], [[1054, 958], [1066, 966], [1074, 976], 0.158]];
  side.push([union(0.013, ...K.map((m) => cone(V.lerp(wr.L, m, 0.1), m, 0.0215, 0.014)), sphere(V.lerp(wr.L, K[1], 0.45), 0.027), sphere(wr.L, 0.025)), 0.012]);
  K.forEach((m, i) => { const [a, b, c, z] = T[i]; side.push(q([m, P(...a, (m[2] + z) / 2 + 0.006), P(...b, z + 0.002), P(...c, z)], [0.0148, 0.0132, 0.012, 0.01], { out: [0.2, 0.9, 0.5] })); });
  side.push(q([P(1012, 912, 0.13), P(1030, 926, 0.158), P(1046, 934, 0.176), P(1060, 938, 0.186)], [0.0165, 0.0135, 0.012, 0.01], { out: [0, 0.8, 0.6] }));
  return side;
}
function head() {
  const f = portrait('man', { high: { nose: -0.0475, mouth: -0.0695 }, wide: { temple: 0.0685, bone: 0.0665, jaw: 0.0575, chin: 0.042 }, age: 0.12, square: 2.3, cheek: 0.0042, hollow: 0.001, eye: { gap: 0.0318, w: 0.0168, open: 0.0116, lid: 0.0038, ball: 0.0135, bag: 0.0004 }, brow: { edge: 0.9, arch: 0.0026, deep: 0.0142, out: 0.0044, frown: 0.25 }, nose: { root: 0.0145, tip: 0.0212, up: 0, hump: 0.0006, bridge: 0.0062, wings: 0.0176, ball: 0.0084 }, mouth: { w: 0.0225, upper: 0.007, lower: 0.0095, full: 0.0046, part: 0.0044 } });
  const parts = [...brows(f, { gap: 0.0318, y: 0.0225, r: 0.0046, arch: 0.0022 }), ...beard(f, { long: 0.036, wide: 0.05, r: 0.0142, curl: 0.5, seed: 11, droop: 0.016, moustache: 0.0058, high: 0.0, lip: -0.0665, chin: -0.1185, open: 0.027 })];
  // short thick locks thrown back from the forehead, long ones that roll down beside the neck
  const L = [];
  for (let i = 0; i < 13; i++) { const a = -78 + i * 13, e = 0.56 - 0.0052 * Math.abs(a) + 0.05 * Math.sin(i * 2.3), s = Math.sin(i * 1.7); L.push([[a * 0.86, e, -0.004, 0.55], [a + 4 * s, e + 0.17, 0.016, 1.15], [a * 1.12 - 6 * s, e + 0.12, 0.02, 1.1], [a * 1.3 + 5, e - 0.05, 0.012, 0.75], [a * 1.36, e - 0.12, 0.01, 0.35]]); }
  for (let i = 0; i < 9; i++) { const a = i * 40 + 12, s = i % 2 ? 1 : -1; L.push([[a, 0.98, -0.002, 0.6], [a + 14 * s, 0.86, 0.008, 1.2], [a - 6 * s, 0.68, 0.012, 1.15], [a + 12 * s, 0.5, 0.012, 0.7]]); }
  for (let r = 0; r < 4; r++) for (let i = 0; i < 11; i++) { const a = 82 + i * 19.6 + (r % 2) * 9, e = 0.42 - r * 0.42, s = (i + r) % 2 ? 1 : -1, g = r * 0.004; L.push([[a, e + 0.18, 0.002, 0.6], [a + 9 * s, e, 0.013 + g, 1.2], [a - 7 * s, e - 0.24, 0.016 + g, 1.25], [a + 8 * s, e - 0.44, 0.014 + g, 0.85], [a + 15 * s, e - 0.4, 0.02 + g, 0.4]]); }
  parts.push(...lockHair(L, { r: 0.0145, seed: 4, wave: 0.4, waves: 1.3, flat: 0.72, deep: 0.0044, strands: 4 }));
  return add(f, parts);
}

/* ------------------------------------------------------------------------------------------------ shield, helmet, sword */
function shield() {
  const top = P(937, 1046, -0.11), low = P(766, 1622, 0.02), o = V.lerp(top, low, 0.5), y = V.norm(V.sub(top, low)), z = V.norm(V.mad([-0.42, 0.1, 1], y, -V.dot([-0.42, 0.1, 1], y))), x = V.cross(y, z), R = M3.fromAxes(x, y, z), ry = V.dist(top, low) / 2, rx = 0.222, B = 0.048;
  const dome = (a, b) => 0.035 * (1 - (a / rx) ** 2 - (b / ry) ** 2), W = (a, b, h = 0) => V.add(o, M3.apply(R, [a, b, dome(a, b) + h])), I = M3.transpose ? M3.transpose(R) : [R[0], R[3], R[6], R[1], R[4], R[7], R[2], R[5], R[8]];
  const plate = region((px, py, pz) => { const q = M3.apply(I, [px - o[0], py - o[1], pz - o[2]]), e = Math.hypot(q[0] / rx, q[1] / ry), edge = (e - 1) * rx * 0.9, r = (1 - e) * rx; const th = 0.007 + 0.0045 * smoothstep(B + 0.002, B - 0.002, r) + 0.004 * smoothstep(0.011, 0.008, r); return Math.max(Math.abs(q[2] - dome(q[0], q[1])) - th, edge) * 0.8; }, [...V.sub(o, [0.34, 0.42, 0.2]), ...V.add(o, [0.34, 0.42, 0.2])]);
  const parts = [], ring = (k, r) => limb(Array.from({ length: 49 }, (_, i) => { const a = i * 7.5 * D; return [...W(Math.sin(a) * (rx - k), Math.cos(a) * (ry - k), 0.011), r]; }));
  parts.push([ring(0.005, 0.0085), 0.002], [ring(B, 0.0045), 0.0015]);
  const line = []; for (let i = 0; i < 40; i++) { const a = i * 9 * D, w = 0.5 * B + 0.004, c = Math.cos(a), s = Math.sin(a); line.push({ p: W(s * (rx - w), c * (ry - w), 0.0125), u: M3.apply(R, V.norm([c * rx, -s * ry, 0])), v: M3.apply(R, V.norm([s, c, 0])) }); if (i % 4 === 0) parts.push([sphere(W(s * (rx - 0.012), c * (ry - 0.012), 0.013), 0.0055), 0.001]); }
  parts.push(...scrolls(line, 0.0165, { w: 0.0034 }));
  // the cross: arms that end in three lobes, rays between them
  const c0 = [0.0, 0.055], bar = (a, b, w) => limb([[...W(...a, 0.006), w], [...W(...V.lerp([...a, 0], [...b, 0], 0.5).slice(0, 2), 0.006), w], [...W(...b, 0.006), w]]), flat = (f) => f;
  for (const [dx, dy, l, w] of [[0, 1, 0.09, 0.017], [1, 0, 0.082, 0.017], [-1, 0, 0.082, 0.017], [0, -1, 0.2, 0.017]]) {
    const e = [c0[0] + dx * l, c0[1] + dy * l]; for (const k of [-0.6, 0, 0.6]) parts.push([bar([c0[0] + dy * k * 0.022, c0[1] + dx * k * 0.022], [e[0] + dy * k * 0.022, e[1] + dx * k * 0.022], 0.0085), 0.002]);
    if (dy !== -1) for (const [u, v] of [[0.022, 0], [0, 0.022], [0, -0.022]]) parts.push([E(W(e[0] + dx * u + dy * v, e[1] + dy * u + dx * v, 0.004), [0.0215, 0.0215, 0.012], R), 0.003]);
  }
  for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) for (let i = 0; i < 5; i++) { const a = (18 + i * 13.5) * D, l = 0.1 - 0.012 * Math.abs(i - 2); parts.push([limb([[...W(c0[0] + sx * 0.024, c0[1] + sy * 0.024, 0.008), 0.0036], [...W(c0[0] + sx * (0.02 + Math.sin(a) * l), c0[1] + sy * (0.02 + Math.cos(a) * l), 0.008), 0.0022]]), 0.001]); }
  void flat;
  return add(plate, parts);
}
function spoils() {
  const parts = [], H = P(958, 1562, 0.02), R = M3.mul(M3.rotZ(-24), M3.rotX(-12)), q = (x, y, z) => V.add(H, M3.apply(R, [x, y, z]));
  const cap = add(E(H, [0.085, 0.084, 0.1], R), [[torus(q(0, -0.04, 0), 0.081, 0.0085, R), 0.003], [torus(q(0, -0.012, 0), 0.087, 0.0048, R), 0.002], [limb(Array.from({ length: 9 }, (_, i) => { const a = (i * 22.5 - 90) * D; return [...q(0, Math.cos(a) * 0.09, Math.sin(a) * 0.105), 0.0075]; })), 0.004]]);
  parts.push([cap, 0.004]);
  for (let i = 0; i < 5; i++) parts.push([limb([[...q(-0.06 + 0.012 * i, 0.03, 0.095), 0.003], [...q(-0.03 + 0.02 * i, 0.055 - 0.004 * i, 0.09), 0.006], [...q(0.0 + 0.022 * i, 0.06 - 0.012 * i, 0.082), 0.003]]), 0.002]);
  // the sword: grip, ball, guard, the blade under the shield
  const a = P(850, 1628, 0.2), b = P(966, 1632, 0.245); parts.push([limb([[...a, 0.0135], [...V.lerp(a, b, 0.5), 0.0155], [...b, 0.0135]]), 0.002], [sphere(P(976, 1632, 0.25), 0.0255), 0.003]);
  for (let i = 0; i < 9; i++) parts.push([torus(V.lerp(a, b, 0.08 + 0.1 * i), 0.0148, 0.0028, M3.alongY(V.norm(V.sub(b, a)))), 0.001]);
  for (let i = 0; i < 9; i++) { const g = i * 40 * D; parts.push([sphere(V.add(P(976, 1632, 0.25), [Math.sin(g) * 0.012, Math.cos(g) * 0.019, 0.014]), 0.0058), 0.002]); }
  parts.push([limb([[990, 1640, 0.24, 0.0105], [1004, 1640, 0.22, 0.0095], [1010, 1656, 0.21, 0.0085], [1006, 1690, 0.21, 0.007]].map(([x, y, z, r]) => [...P(x, y, z), r])), 0.004]);
  return parts;
}

export const sheets = () => { const l = legsOf(); return { skirt: skirt(l) }; };
export function build({ parts: only = null } = {}) {
  const want = (n) => !only || only.includes(n), F = body(), L = legsOf(), parts = [];
  const cu = cuirass(F), on = union(0.012, F.f, cu);
  parts.push(...L.map((l) => [l, 0.012]));
  if (want('armour')) parts.push([cu, 0.003], ...shoulder(), ...shoes(L));
  if (want('skirt')) { const q = skirt(L); parts.push([q, 0.003], ...border(q), ...lappets(union(0.004, q, cu))); }
  // the sleeve of the left forearm
  if (want('cloak')) parts.push([displace(limb([[...V.lerp(sh.L, el.L, 0.5), 0.066], [...el.L, 0.064], [...V.lerp(el.L, wr.L, 0.5), 0.056], [...V.lerp(el.L, wr.L, 0.85), 0.046]]), (x, y, z) => 0.0045 * Math.sin((x * 0.7 + y) * 90 + 4 * Math.sin(z * 24)) + 0.003 * noise3(x * 30, y * 30, z * 30), 0.007, 0.02), 0.008], ...cloak(on));
  if (want('hands')) parts.push(...hands());
  if (want('head')) parts.push([move(scale(head(), FACE.s), FACE.R, FACE.at), 0.012]);
  if (want('shield')) parts.push([shield(), 0.003], ...spoils());
  parts.push([plinth(-0.176, 0.418, -0.3, 0.205), 0.003]);
  return add(F.f, parts);
}
void carve; void roundOf;
