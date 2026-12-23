/**
 * Saint Vladimir in his niche by the north portico of the Kazan Cathedral, by Stepan Pimenov (bronze, about 1807). In clay, from the frontal photograph of the
 * article on the cathedral [ru.wikipedia, photograph by Shakko, Wikimedia Commons]: what lies in the picture plane is measured, depths and the back are an estimate.
 *
 * What makes him this saint and no other: a bearded prince in a crown of leaves over thick curls, in a short tunic and a mantle knotted on the right shoulder that
 * crosses the breast in deep slack folds; the right hand high on a cross of two rough logs, bound with a rope, which leans on a heathen altar tipped over beside
 * his feet; the sheathed sword upright in the left hand, the mantle falling from that forearm to the calves; the head bent to his left.
 *
 * Frame: metres of a man 1.8 high, y = 0 on the bronze plinth, +z out of the niche, +x his left.
 */
import { V, M3, sphere, ellipsoid as ball, cone, torus, box, union, add, carve, intersect, offset, displace, move, scale, hash, noise3, smoothstep } from '../horse-tamers/lib/sdf.js';
import { photo } from '../garden-statues/lib/photo.js';
import { trunk, leg, arm, shoulders, frame, wide } from '../garden-statues/lib/body.js';
import { limb, hold } from '../garden-statues/lib/anatomy.js';
import { visage } from '../garden-statues/lib/visage.js';
import { snail } from '../garden-statues/lib/hair.js';
import { sheet } from '../horse-tamers/lib/drape.js';
import { E, region, onto, cut, net } from './lib/general.js';

const S = 533, N1 = photo({ eye: [-0.013, 1.349, 14], yaw: 0, pitch: 0, roll: 0, focal: S * 14, size: [960, 1602] });
/** The point `z` before the axis that the photograph shows at a pixel. */
const P = (px, py, z = 0, ...r) => [(px - 487) / S, (1520 - py) / S, z, ...r];
export const VIEWS = { n1: cut(N1, 60, 290, 720, 1580), head: cut(N1, 410, 540, 600, 760), breast: cut(N1, 280, 640, 720, 1100), arm: cut(N1, 60, 290, 380, 830), feet: cut(N1, 220, 1180, 720, 1580), side: { yaw: 40, pitch: 0, roll: 0, dist: 9, target: [-0.1, 1.08, 0], span: 2.5, aspect: 0.6 }, left: { yaw: -45, pitch: 0, roll: 0, dist: 9, target: [-0.1, 1.08, 0], span: 2.5, aspect: 0.6 } };
export const BOUNDS = [-0.82, -0.09, -0.4, 0.5, 2.34, 0.46];
export const CLOSED = true, FINE = 1.42;

/* ------------------------------------------------------------------------------------------------ the stand */
const sh = { R: P(345, 742, -0.01), L: P(588, 756, 0.0) }, el = { R: P(196, 762, 0.06), L: P(652, 874, 0.03) }, wr = { R: P(203, 590, 0.17), L: P(634, 862, 0.19) };
const hip = { R: P(410, 1005, 0), L: P(520, 1015, 0) }, knee = { R: P(425, 1228, 0.1), L: P(530, 1245, 0.15) }, ankle = { R: P(463, 1452, 0.02), L: P(556, 1440, 0.03) };
const LOG = { foot: P(346, 1322, 0.0), top: P(204, 306, 0.13) }, BAR = { a: P(84, 504, 0.3), b: P(350, 352, 0.0) };
const PIT = P(502, 742, 0.075), CH = frame(PIT, [0.02, 1, -0.05], [0, 0, 1]);
const HEAD = P(502, 648, 0.045), HS = 1.07, HR = M3.mul(M3.rotY(36), M3.mul(M3.rotX(22), M3.rotZ(-4)));
export const FACE = { at: HEAD, R: HR, s: HS, high: { eye: 0.004, mouth: -0.066, chin: -0.118, brow: 0.0245 }, gap: 0.0315 };

function body() {
  const T = trunk([[-0.045, 0.8, 0, 0.165, 0.125, 0.125, 0], [-0.045, 0.92, 0, 0.176, 0.138, 0.13, 0], [-0.034, 1.04, 0, 0.166, 0.138, 0.12, 2], [-0.012, 1.16, 0, 0.17, 0.135, 0.12, 4], [0.008, 1.28, 0, 0.188, 0.142, 0.13, 5], [0.016, 1.37, 0, 0.19, 0.13, 0.124, 5], [0.022, 1.435, 0, 0.14, 0.098, 0.1, 5], [0.026, 1.48, 0.003, 0.078, 0.062, 0.07, 5]]);
  const A = { R: arm({ sh: sh.R, el: el.R, wr: wr.R, front: [0, 1, 0.3], s: 1.24, male: 0.8 }), L: arm({ sh: sh.L, el: el.L, wr: wr.L, front: [0, 0.4, 1], s: 1.12, sharp: true }) };
  const f = add(shoulders(T, { C: CH, head: HEAD, skull: (p) => V.mul(M3.apply(HR, p), HS), sh, el, s: 1.08, male: 0.8, neck: 0.062, turn: 1 }), [[A.R.field, 0.03], [A.L.field, 0.03]]);
  return { f, T, A };
}

/** A soft boot: a shoe with a sole and a tongue over the instep, a shaft with a band and a rolled top. */
function boot(q, toe, top) {
  const a = ankle[q], k = knee[q], f = V.norm([toe[0], 0, toe[1]]), s = [f[2], 0, -f[0]], R = M3.fromAxes(s, [0, 1, 0], f), Q = (z, y, x = 0) => [a[0] + f[0] * z + s[0] * x, y, a[2] + f[2] * z + s[2] * x], d = V.norm(V.sub(k, a)), up = (t, r) => [...V.mad(a, d, t), r];
  const shaft = displace(limb([[...a, 0.047], up(0.06, 0.048), up(0.16, 0.057), up(top - 0.02, 0.067)]), (x, y, z) => 0.0028 * Math.sin(y * 95 + 4 * Math.sin(x * 40 + z * 30)) * smoothstep(a[1] + 0.13, a[1] + 0.05, y), 0.003, 0.012), parts = [];
  parts.push([union(0.03, E(Q(-0.03, 0.04), [0.04, 0.046, 0.05], R), limb([[...a, 0.048], [...Q(0.045, 0.082), 0.047], [...Q(0.11, 0.058), 0.048], [...Q(0.165, 0.04), 0.043], [...Q(0.205, 0.032), 0.032]])), 0.02], [box(Q(0.08, 0.006), [0.052, 0.006, 0.125], 0.005, R), 0.008]);
  for (const [t, r, w] of [[top, 0.071, 0.0115], [top - 0.027, 0.0685, 0.008], [top - 0.1, 0.0635, 0.006], [top - 0.145, 0.0605, 0.006]]) parts.push([torus(V.mad(a, d, t), r, w, M3.alongY(d, [1, 0, 0])), 0.004]);
  for (let i = 0; i < 14; i++) { const w = i * Math.PI / 7; parts.push([sphere(V.add(V.mad(a, d, top - 0.122), [Math.sin(w) * 0.063, 0, Math.cos(w) * 0.063]), 0.0088), 0.002]); }                       // the studded band
  parts.push([limb([[...Q(0.02, 0.135), 0.018], [...Q(0.07, 0.1), 0.02], [...Q(0.115, 0.072), 0.016]]), 0.006], [limb([-60, -30, 0, 30, 60].map((g) => [...V.add(Q(0.125, 0.05), V.add(V.mul(s, 0.05 * Math.sin(g / 57.3)), [0, 0.032 * Math.cos(g / 57.3), 0])), 0.0065])), 0.003]);
  return add(shaft, parts);
}

/** The short tunic: belted, bloused over the belt on his right, hanging in deep tubes to the knees, hollow below. */
function tunic(F) {
  const legs = ['R', 'L'].map((q) => leg({ hip: hip[q], knee: knee[q], ankle: ankle[q], front: [q === 'L' ? 0.35 : -0.1, 0, 1], side: q === 'L' ? 1 : -1, s: 1.14, male: 0.7 }).field);
  const hang = trunk([[-0.055, 0.48, 0.03, 0.238, 0.178, 0.16, 0], [-0.055, 0.62, 0.03, 0.234, 0.176, 0.158, 0], [-0.052, 0.8, 0.02, 0.212, 0.168, 0.15, 0], [-0.046, 0.94, 0.008, 0.188, 0.152, 0.142, 0], [-0.035, 1.04, 0, 0.17, 0.138, 0.124, 2], [-0.03, 1.1, 0, 0.158, 0.12, 0.11, 2]]), C = [-0.055, 0.02];
  const az = (x, z) => Math.atan2(x - C[0], z - C[1]) * 57.3;                                 // tubes: [azimuth, half width in degrees, height, drift to the hem]
  const T = [[-84, 9, 0.02, -4], [-64, 6, 0.012, -5], [-13, 4, 0.016, 2], [-3, 6, 0.027, 3], [9, 5, 0.02, 5], [22, 6, 0.026, 7], [35, 4, 0.012, 6], [47, 8, 0.022, 4], [66, 8, 0.017, 4], [86, 10, 0.02, 3], [-108, 11, 0.017, 0], [-136, 12, 0.018, 0], [-162, 12, 0.016, 0], [112, 11, 0.017, 0], [140, 12, 0.018, 0], [168, 12, 0.016, 0]];
  const tubes = (x, y, z) => { const a = az(x, z), low = smoothstep(1.02, 0.66, y); let h = 0; for (const [c, w, t, g] of T) { let d = a - c - g * low; d -= 360 * Math.round(d / 360); d /= w * (0.72 + 0.4 * low) * (d > 0 ? 1.25 : 0.8); h = Math.max(h, t * Math.exp(-(Math.abs(d) ** 1.7))); } return (h - 0.006) * (0.25 + 0.95 * low); };
  const hem = (x, z) => 0.6 - 0.035 * smoothstep(-0.05, 0.1, x) + 0.032 * Math.exp(-(((x + 0.055) / 0.05) ** 2)) + 0.008 * Math.sin(az(x, z) / 9);
  let q = displace(union(0.05, hang, offset(legs[0], 0.016), offset(legs[1], 0.016)), tubes, 0.024, 0.05);
  q = intersect(q, region((x, y, z) => Math.max(hem(x, z) - y, y - 1.09)), 0.01);
  const inner = union(0.04, offset(hang, -0.016), offset(legs[0], 0.004), offset(legs[1], 0.004));
  q = carve(q, [[intersect(inner, region((x, y) => y - hem(x, 0.1) - 0.1), 0.02), 0.004]]);
  // the bodice, creased towards the belt, and the cloth bloused over it
  const T2 = displace(offset(F.T, 0.017), (x, y, z) => { const a = az(x, z); return 0.008 * Math.sin(a / 5.2 + 7 * (y - 1.1) + 2 * Math.sin(a / 13)) * smoothstep(1.42, 1.2, y) + 0.004 * Math.sin(a / 2.7 + 9 * y); }, 0.012, 0.03);
  const over = displace(trunk([[-0.034, 1.085, 0.004, 0.176, 0.15, 0.13, 2], [-0.03, 1.105, 0.004, 0.194, 0.166, 0.144, 2], [-0.026, 1.135, 0.003, 0.196, 0.166, 0.144, 2], [-0.02, 1.18, 0.002, 0.184, 0.152, 0.134, 3], [-0.012, 1.23, 0, 0.176, 0.14, 0.126, 4]]), (x, y, z) => { const a = az(x, z); return 0.0085 * Math.sin(a / 6 + 12 * (y - 1.1) + 1.7 * Math.sin(a / 17)) + 0.003 * Math.sin(a / 2.3); }, 0.012, 0.03);
  q = add(q, [[intersect(T2, region((x, y, z) => Math.max(1.08 - y, y - 1.44)), 0.01), 0.006], [over, 0.006]]);
  q = add(q, legs.map((l) => [l, 0.003]));
  return { q, legs };
}

/** The mantle: knotted on the right shoulder, slack across the breast, wound over the left forearm, open behind. */
function mantle(F, D) {
  const under = union(0.03, F.f, D.q), parts = [];
  // [v at the knot, in the middle, at the left shoulder, half width, height, from u, to u]: single folds with a keen crest, steeper below
  const LINES = [[0.03, 0.05, 0.05, 0.03, 0.012], [0.05, 0.215, 0.17, 0.036, 0.022], [0.1, 0.345, 0.26, 0.032, 0.019], [0.12, 0.27, 0.22, 0.016, 0.008, 0.15, 0.6], [0.36, 0.42, 0.345, 0.024, 0.012, 0.42, 1], [0.17, 0.5, 0.44, 0.036, 0.024], [0.3, 0.585, 0.52, 0.022, 0.011, 0.25, 0.85], [0.27, 0.665, 0.63, 0.034, 0.023], [0.5, 0.75, 0.7, 0.02, 0.01, 0.3, 0.9], [0.42, 0.82, 0.79, 0.03, 0.018], [0.33, 0.44, 0.4, 0.018, 0.009, 0.05, 0.45]];
  const swag = (u, v) => { let h = 0; const m = 4 * u * (1 - u); for (const [a, b, c, w, t, u0 = -1, u1 = 2] of LINES) { const vc = (a + (c - a) * u) + (b - (a + c) / 2) * m + 0.008 * Math.sin(u * 13 + a * 40), d = (v - vc) / (w * (v > vc ? 0.75 : 1.3)), k = Math.min(smoothstep(u0, u0 + 0.14, u), smoothstep(u1, u1 - 0.14, u)); h = Math.max(h, t * k * Math.exp(-(Math.abs(d) ** 1.75))); } return (h - 0.004) * (0.55 + 0.45 * smoothstep(0, 0.2, u)) * (1 - 0.72 * smoothstep(0.62, 0.92, u)) + 0.0016 * Math.sin(u * 31 + v * 23); };
  // the breast: every row hangs from the knot to the left shoulder like a chain
  const front = sheet(net([
    [P(392, 702, 0.1), P(425, 728, 0.125), P(470, 750, 0.135), P(520, 748, 0.13), P(566, 724, 0.1), P(584, 716, 0.01), P(580, 716, -0.09)],
    [P(384, 722, 0.115), P(425, 775, 0.17), P(480, 808, 0.185), P(535, 800, 0.18), P(578, 768, 0.14), P(606, 760, 0.03), P(604, 756, -0.09)],
    [P(376, 745, 0.115), P(415, 830, 0.185), P(480, 878, 0.205), P(545, 868, 0.2), P(592, 822, 0.16), P(624, 806, 0.05), P(622, 806, -0.08)],
    [P(370, 775, 0.11), P(412, 885, 0.17), P(480, 950, 0.2), P(545, 945, 0.205), P(592, 890, 0.16), P(634, 850, 0.05), P(636, 850, -0.07)],
    [P(366, 805, 0.105), P(420, 918, 0.16), P(482, 1012, 0.19), P(548, 1040, 0.205), P(588, 985, 0.165), P(620, 910, 0.07), P(634, 900, -0.05)],
    [P(364, 835, 0.1), P(432, 938, 0.155), P(486, 1040, 0.185), P(548, 1072, 0.2), P(592, 1062, 0.18), P(612, 990, 0.12), P(630, 960, -0.02)]], 14), { nu: 100, nv: 110, thick: 0.013, body: under, gap: 0.01, hold: (u, v) => 0.35 + 0.3 * v, side: -1, hem: 1.2, fold: swag });
  parts.push([front, 0.003]);
  for (const [v, r] of [[0.985, 0.0085], [0.905, 0.0045]]) parts.push([limb(Array.from({ length: 30 }, (_, i) => [...V.add(front.at(0.02 + 0.03 * i, v), [0, 0, 0.004]), r])), 0.003]);         // the braid along its edge
  for (let i = 0; i < 26; i++) parts.push([sphere(V.add(front.at(0.04 + 0.034 * i, 0.945), [0, 0, 0.006]), 0.0062), 0.0015]);
  parts.push([limb(Array.from({ length: 24 }, (_, i) => [...V.add(front.at(0.03 + 0.036 * i, 0.012), [0, 0.003, 0.002]), 0.0105])), 0.006]);
  // the knot, the end that falls from it over the arm-pit
  const K = P(382, 703, 0.105); parts.push([E(K, [0.027, 0.018, 0.022], M3.rotZ(-20)), 0.008], [torus(V.add(K, [0.004, -0.004, 0.006]), 0.015, 0.0075, M3.alongY(V.norm([0.5, 0.2, 0.8]))), 0.004]);
  for (const [a, b, c, d, r] of [[P(372, 712, 0.1), P(352, 706, 0.06), P(336, 700, 0.0), P(330, 712, -0.08), 0.015], [P(376, 700, 0.09), P(362, 692, 0.04), P(350, 692, -0.03), P(350, 705, -0.09), 0.013]]) parts.push([limb([[...a, r], [...b, r], [...c, r], [...d, r * 0.8]]), 0.012]);
  const tail = sheet(net([[P(360, 712, 0.09), P(371, 714, 0.12), P(384, 714, 0.13)], [P(352, 770, 0.08), P(368, 772, 0.13), P(386, 770, 0.13)], [P(350, 828, 0.09), P(366, 838, 0.135), P(386, 850, 0.145)]], 8), { nu: 40, nv: 40, thick: 0.012, body: under, gap: 0.012, side: -1, fold: (u, v) => (0.004 + 0.005 * v) * Math.sin(u * 19 + 2.2 * Math.sin(v * 7)) });
  parts.push([tail, 0.003]);
  // the end over the forearm: it hangs in pipes, its edge in steps
  const fall = sheet(net([
    [P(638, 892, 0.2), P(650, 868, 0.18), P(664, 862, 0.12), P(684, 884, 0.05), P(672, 890, -0.04)],
    [P(618, 960, 0.2), P(640, 945, 0.23), P(664, 940, 0.19), P(694, 950, 0.08), P(684, 950, -0.05)],
    [P(604, 1060, 0.2), P(626, 1050, 0.24), P(660, 1045, 0.23), P(698, 1050, 0.1), P(690, 1050, -0.06)],
    [P(588, 1150, 0.2), P(616, 1150, 0.25), P(655, 1130, 0.21), P(695, 1088, 0.1), P(690, 1110, -0.06)],
    [P(586, 1236, 0.17), P(610, 1228, 0.22), P(648, 1190, 0.19), P(692, 1106, 0.1), P(690, 1150, -0.06)]], 14), { nu: 90, nv: 90, thick: 0.013, side: -1, hem: 1.2, fold: (u, v) => (0.008 + 0.017 * smoothstep(0, 0.4, v)) * Math.sin(u * 25 + 1.2 * Math.sin(v * 5) + 0.6) + 0.005 * Math.sin(u * 61 + v * 9) });
  parts.push([fall, 0.004]);
  parts.push([limb([P(640, 880, 0.205), P(652, 853, 0.17), P(668, 850, 0.09), P(674, 868, 0.0)].map((p) => [...p, 0.014])), 0.012]);
  // the back: from both shoulders to the calves
  const back = sheet(net([
    [P(612, 712, -0.06), P(560, 722, -0.13), P(490, 726, -0.14), P(410, 712, -0.13), P(345, 706, -0.06)],
    [P(655, 880, -0.06), P(580, 880, -0.17), P(490, 880, -0.18), P(400, 880, -0.17), P(322, 830, -0.07)],
    [P(690, 1050, -0.06), P(610, 1050, -0.19), P(500, 1050, -0.21), P(400, 1050, -0.19), P(318, 960, -0.08)],
    [P(672, 1190, -0.05), P(610, 1190, -0.19), P(505, 1190, -0.21), P(410, 1170, -0.2), P(335, 1080, -0.1)],
    [P(610, 1310, -0.05), P(570, 1330, -0.16), P(500, 1335, -0.19), P(430, 1300, -0.19), P(362, 1210, -0.12)]], 14), { nu: 90, nv: 90, thick: 0.014, body: under, gap: 0.012, side: -1, hem: 1.2, fold: (u, v) => (0.004 + 0.018 * smoothstep(0.05, 0.5, v)) * Math.sin(u * 27 + 1.3 * Math.sin(v * 4)) });
  parts.push([back, 0.004]);
  return parts;
}

/** The head: the face under a crown of leaves, thick curls round it, the beard in snails. */
function head() {
  let f = visage({ high: FACE.high, width: 1.02, jaw: 1.0, cheek: 0.003, bone: 0.0035, chin: 0.006, male: 1, age: 0.6, eye: { gap: 0.0315, w: 0.0155, open: 0.0092, lid: 0.0026, fold: 0.003, deep: 1.3 }, brow: { edge: 0.9, arch: 0.004, deep: 0.0135, out: 0.0058 }, nose: { root: 0.0135, tip: 0.027, hump: 0.0014, bridge: 0.0072, ball: 0.0094, wings: 0.0165 }, mouth: { w: 0.0225, upper: 0.0062, lower: 0.0082, full: 0.004, smile: -0.0014, part: 0.002 } });
  f = add(f, [[E([0, 0.02, -0.018], [0.079, 0.094, 0.098]), 0.02]]);
  const parts = [], skin = (x, y, l = 0) => V.add(onto(f, [x, y, 0.3], [0, 0, 1], 0.45), [0, 0, l]);
  // the beard: a mass from ear to ear, long at the chin
  const mass = union(0.03, limb([[-0.073, -0.02, 0.018, 0.018], [-0.066, -0.07, 0.044, 0.026], [-0.036, -0.108, 0.074, 0.03], [0, -0.124, 0.084, 0.034], [0.036, -0.108, 0.074, 0.03], [0.066, -0.07, 0.044, 0.026], [0.073, -0.02, 0.018, 0.018]]), E([0, -0.152, 0.066], [0.05, 0.05, 0.042]));
  parts.push([mass, 0.012]);
  const out = (p, c) => V.norm(V.sub(p, c)), lay = (g, p, c, r, i, { up = 0.15, ...o } = {}) => { const d = out(p, c), q = onto(g, V.mad(c, d, 0.3), d, 0.4); parts.push([snail(V.mad(q, d, r * up), d, r, { thick: 0.33, turns: 1.5, hand: i % 2 ? 1 : -1, at: 70 * i, rise: 0.4, ...o }), 0.002]); };
  let i = 0;
  // its curls: small ones, set as close as scales from ear to ear, larger towards the point
  const jaw = union(0.012, f, mass);
  for (let row = 0; row < 11; row++) { const y = 0.004 - 0.0188 * row, open = row < 6 ? 62 - 9 * row + (row === 5 ? -4 : 0) : 0, wide = row < 3 ? 100 : 96 - 6.5 * (row - 3), r = 0.0135 + 0.0004 * row; for (const s of [-1, 1]) for (let a = Math.max(open, 5) + (row % 2 ? 4 : 0); a <= wide; a += 13.5) { const g = s * (a + 3 * Math.sin(i * 1.9)) / 57.3; lay(jaw, [Math.sin(g) * 0.12, y + 0.004 * Math.sin(i * 2.1), 0.02 + Math.cos(g) * 0.12], [0, y * 0.9, 0.02], r * (0.86 + 0.28 * hash(i, 5)), i++, { up: 0.3 }); } }
  // the moustache over the corners of the mouth
  for (const s of [-1, 1]) parts.push([limb([[...skin(s * 0.004, -0.0525, 0.001), 0.0062], [...skin(s * 0.016, -0.0565, 0.002), 0.0074], [...skin(s * 0.03, -0.069, 0.002), 0.0066], [...skin(s * 0.036, -0.088, 0.004), 0.004]]), 0.003]);
  // brows, the crease between them
  for (const s of [-1, 1]) parts.push([limb([[...skin(s * 0.01, 0.018, -0.001), 0.004], [...skin(s * 0.024, 0.0255, -0.001), 0.0055], [...skin(s * 0.042, 0.026, -0.001), 0.0048], [...skin(s * 0.056, 0.016, -0.001), 0.003]]), 0.005]);
  // the hair: snails in three rings under the crown
  const skull = E([0, 0.03, -0.02], [0.088, 0.102, 0.108]);
  for (const [y, r, from, n, up = 0.15] of [[0.145, 0.021, 0, 4], [0.122, 0.021, 0, 9], [0.059, 0.0265, 0, 14, 0.42], [0.036, 0.0225, 46, 13], [0.006, 0.0225, 80, 9], [-0.028, 0.0225, 100, 8], [-0.06, 0.0215, 110, 7]]) for (let j = 0; j < n; j++) { const a = (from ? from + (360 - 2 * from) * j / (n - 1) : 360 * (j + 0.5) / n) / 57.3, w = y > 0.1 ? (y > 0.13 ? 0.035 : 0.07) : 0.1; lay(skull, [Math.sin(a) * w, y + 0.006 * Math.sin(j * 2.7), -0.02 + Math.cos(a) * w * 1.1], [0, y * 0.6, -0.02], r * (0.88 + 0.26 * hash(j, y * 99)), i++, { up }); }
  // the crown: a hoop with leaves standing on it
  const hoop = (y, k) => Array.from({ length: 25 }, (_, j) => { const a = j * Math.PI / 12; return [Math.sin(a) * 0.084 * k, y - 0.006 * Math.cos(a), -0.018 + Math.cos(a) * 0.102 * k]; });
  parts.push([limb(hoop(0.087, 1.06).map((p) => [...p, 0.0075])), 0.003], [limb(hoop(0.098, 1.04).map((p) => [...p, 0.004])), 0.002]);
  for (let j = 0; j < 12; j++) { const a = (j + 0.5) * Math.PI / 6, o = [Math.sin(a), 0, Math.cos(a)], p = [o[0] * 0.09, 0.097, -0.018 + o[2] * 0.108], big = j % 2 ? 0.9 : 0.62, R = M3.fromAxes([o[2], 0, -o[0]], [0, 1, 0], o); for (const [dx, dy, rx, ry] of [[0, 0.02 * big, 0.0125, 0.022 * big], [-0.011, 0.012 * big, 0.008, 0.013 * big], [0.011, 0.012 * big, 0.008, 0.013 * big]]) parts.push([E(V.add(p, V.add(M3.apply(R, [dx, dy, 0]), V.mul(o, 0.003 + dy * 0.12))), [rx, ry, 0.0062], R), 0.002]); }
  return add(f, parts);
}

/** The cross of two logs with stubs of branches, a rope where they meet, and the altar it leans on. */
function cross() {
  const bark = (f) => displace(f, (x, y, z) => 0.0028 * noise3(x * 45, y * 16, z * 45) + 0.0016 * noise3(x * 120, y * 40, z * 120), 0.004, 0.01), at = (a, b, t) => V.lerp(a, b, t), d = V.norm(V.sub(LOG.top, LOG.foot)), e = V.norm(V.sub(BAR.b, BAR.a)), parts = [];
  const shaft = bark(limb([[...LOG.foot, 0.0385], [...at(LOG.foot, LOG.top, 0.3), 0.036], [...at(LOG.foot, LOG.top, 0.62), 0.0355], [...at(LOG.foot, LOG.top, 0.85), 0.031], [...LOG.top, 0.03]])), bar = bark(limb([[...BAR.a, 0.0275], [...at(BAR.a, BAR.b, 0.5), 0.0275], [...BAR.b, 0.027]]));
  const ends = region((x, y, z) => Math.max((x - LOG.top[0]) * d[0] + (y - LOG.top[1]) * d[1] + (z - LOG.top[2]) * d[2], -100)), ends2 = region((x, y, z) => { const t = (x - BAR.a[0]) * e[0] + (y - BAR.a[1]) * e[1] + (z - BAR.a[2]) * e[2]; return Math.max(-t, t - V.dist(BAR.a, BAR.b)); });
  const f = union(0.004, intersect(shaft, ends, 0.004), intersect(bar, ends2, 0.004));
  for (const [t, a, l] of [[0.17, 80, 1], [0.36, -70, 0.8], [0.46, 40, 1.1], [0.55, 100, 0.9], [0.66, -30, 0.8]]) { const p = at(LOG.foot, LOG.top, t), o = V.norm([Math.sin(a / 57.3), 0.35, Math.cos(a / 57.3)]); parts.push([cone(V.mad(p, o, 0.02), V.mad(p, o, 0.02 + 0.026 * l), 0.017, 0.012), 0.008]); }
  // the rope: two bands crossing
  const M = P(216, 428, 0.13), z = [0, 0, 1];
  for (const [g, r, k] of [[35, 0.05, 0], [-35, 0.05, 0.004], [22, 0.049, -0.012], [-22, 0.049, 0.012]]) { const y = V.norm(V.add(V.mul(d, Math.cos(g / 57.3)), V.mul(e, Math.sin(g / 57.3)))); parts.push([torus(V.mad(M, d, k), r, 0.0068, M3.alongY(y, z)), 0.002]); }
  // the altar, tipped towards the cross and out of the niche
  const R = M3.mul(M3.rotZ(15), M3.mul(M3.rotX(15), M3.rotY(-16))), O = P(342, 1432, 0.0), Q = (x, y, w) => V.add(O, M3.apply(R, [x, y, w])), B = (x, y, w, h, r) => box(Q(x, y, w), h, r, R);
  parts.push([B(0, 0, 0, [0.108, 0.13, 0.09], 0.004), 0.002], [B(0, 0.142, 0, [0.117, 0.01, 0.099], 0.004), 0.004], [B(0, 0.163, 0, [0.135, 0.014, 0.117], 0.005), 0.002], [B(0, -0.118, 0, [0.12, 0.013, 0.102], 0.005), 0.003], [B(0, -0.144, 0, [0.133, 0.016, 0.115], 0.004), 0.002]);
  for (const s of [0, 1]) { const c = (t) => (s ? Q(0.111, 0.075 - 0.075 * Math.sin(Math.PI * t), -0.07 + 0.14 * t) : Q(-0.088 + 0.176 * t, 0.075 - 0.075 * Math.sin(Math.PI * t), 0.093)); for (let j = 0; j <= 12; j++) parts.push([sphere(c(j / 12), 0.0105 + 0.005 * Math.sin(Math.PI * j / 12)), 0.003]); for (const j of [0, 1]) parts.push([E(c(j), [0.017, 0.022, 0.017]), 0.003]); }
  return add(f, parts);
}

function hands() {
  const d = V.norm(V.sub(LOG.top, LOG.foot)), at = V.lerp(LOG.foot, LOG.top, 0.778), R = hold({ carved: true, wrist: wr.R, at, dir: d, r: 0.034, side: -1, back: [-0.62, 0.1, 0.78], s: 1.3, fat: 1.05, tight: [0.1, 0.55, 0.9, 1], fan: [0.026, 0.012, 0.002, -0.004] });
  const L = hold({ carved: true, wrist: wr.L, at: P(597, 862, 0.222), dir: [0.02, 1, 0.04], r: 0.0215, side: 1, back: [0.3, 0.1, 1], s: 1.22, fat: 1.05, thumb: null }), up = V.norm([0.3, 0.1, 1]);
  // the sinews over the back of the left hand
  const sinews = [0, 1, 2, 3].map((i) => { const k = L.fingers[i][0], a = V.lerp(wr.L, k, 0.25); return [limb([[...V.mad(a, up, 0.016), 0.006], [...V.mad(V.lerp(a, k, 0.55), up, 0.0145), 0.007], [...V.mad(k, up, 0.006), 0.0105]]), 0.007]; });
  // the grip is slack: long fingers cross the hilt and go round it
  const long = [0, 1, 2, 3].map((i) => { const k = L.fingers[i][0], l = [1, 1.08, 1.04, 0.86][i], q = (x, y, z) => [k[0] - x * l, k[1] - y, 0.225 + z]; return [limb([[...V.mad(k, up, 0.001), 0.0125], [...q(0.022, 0.002, 0.034), 0.0118], [...q(0.043, 0.006, 0.022), 0.0112], [...q(0.05, 0.01, -0.002), 0.0105], [...q(0.036, 0.012, -0.02), 0.0095]]), 0.003]; });
  return [[R.field, 0.012], [add(L.field, [...sinews, ...long]), 0.006]];
}
/** The sword in its sheath, upright. */
function sword() {
  const a = P(577, 800, 0.225), b = P(606, 1212, 0.13), d = V.norm(V.sub(b, a)), R = M3.fromAxes(V.norm(V.cross(d, [0, 0, 1])), d, V.norm(V.cross(V.norm(V.cross(d, [0, 0, 1])), d))), at = (t) => V.lerp(a, b, t);
  return union(0.002, cone(at(0.02), at(0.27), 0.017, 0.016), sphere(at(0.01), 0.027), E(at(0.0), [0.031, 0.014, 0.025], R), box(at(0.275), [0.046, 0.013, 0.024], 0.005, R), box(at(0.64), [0.0235, V.dist(a, b) * 0.36, 0.0115], 0.009, R), box(at(0.32), [0.027, 0.018, 0.015], 0.005, R), box(at(0.975), [0.027, 0.014, 0.015], 0.006, R));
}

export function build() {
  const F = body(), D = tunic(F), parts = [];
  parts.push([D.q, 0.006], ...mantle(F, D));
  // the short sleeve on the raised arm
  const u = V.norm(V.sub(el.R, sh.R)), s = displace(limb([[...V.mad(sh.R, u, -0.02), 0.078], [...V.mad(sh.R, u, 0.05), 0.076], [...V.mad(sh.R, u, 0.105), 0.076]]), (x, y, z) => 0.007 * Math.sin((y * 0.8 + z) * 70 + 3 * Math.sin(x * 20)), 0.007, 0.02);
  parts.push([intersect(s, region((x, y, z) => (x - sh.R[0]) * u[0] + (y - sh.R[1]) * u[1] + (z - sh.R[2]) * u[2] - 0.095 - 0.008 * Math.sin(y * 60)), 0.005), 0.006]);
  parts.push([boot('R', [-0.12, 1], 0.33), 0.004], [boot('L', [0.62, 0.8], 0.27), 0.004], [move(scale(head(), HS), HR, HEAD), 0.012], ...hands(), [sword(), 0.003], [cross(), 0.003]);
  // the plinth, what is left of the idol under his foot
  parts.push([box([0, -0.04, -0.02], [0.36, 0.041, 0.3], 0.006), 0.004], [union(0.012, E(P(515, 1500, 0.16), [0.04, 0.03, 0.05]), E(P(540, 1508, 0.2), [0.045, 0.024, 0.036]), E(P(500, 1512, 0.22), [0.03, 0.02, 0.03])), 0.012]);
  return add(F.f, parts);
}
