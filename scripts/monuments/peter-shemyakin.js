/**
 * Peter I by Mikhail Shemyakin (cast in 1991 by Tallix) in the Peter and Paul Fortress: the seated figure. In clay, from three photographs from two sides.
 *
 * What makes it this Peter and no other: a body one and a half times too large under a head of life size, bald, from the mask of 1719; shoulders that slope away
 * like a bottle; long sleeves that swell into huge round cuffs, and out of a ruff of lace at each wrist a skeleton of a hand laid over the end of the arm-rest; seven
 * turns of a neck-cloth and a long pleated jabot; an open coat whose skirts hang out over both sides of the chair; big bare knees, straight calves, square-toed shoes.
 *
 * Frame: metres of the bronze (1.89 high), y = 0 on its slab, +z the way he looks, +x his left. The chair is no clay: it stands in peter-shemyakin.js. The two hands
 * are a cast of their own, peter-hands.js (HANDS here), because they are rubbed to gold. Cameras: peter-shemyakin.marks.json, lib/fit.mjs.
 */
import { V, M3, sphere, cone, torus, box, union, add, carve, intersect, offset, displace, move, noise3, smoothstep } from '../horse-tamers/lib/sdf.js';
import { photo } from '../garden-statues/lib/photo.js';
import { trunk } from '../garden-statues/lib/body.js';
import { limb } from '../garden-statues/lib/anatomy.js';
import { sheet } from '../horse-tamers/lib/drape.js';
import { E, region, curveOf, cut, ribs, net } from './lib/general.js';
import { peterHead, HIGH } from './lib/peter-head.js';

const H02 = photo({ eye: [-1.119, 0.988, 3.945], yaw: -17.06, pitch: -3.47, roll: 2.36, focal: 2670.9, size: [960, 1280] });
const H05 = photo({ eye: [2.167, 1.06, 4.167], yaw: 29.78, pitch: 5.72, roll: 0.63, focal: 1650.5, size: [960, 1280] });
const H06 = photo({ eye: [2.338, 0.947, 5.582], yaw: 22.8, pitch: 1.93, roll: 1.91, focal: 3012, size: [960, 1275] });
export const VIEWS = {
  s05: cut(H05, 330, 830, 560, 940), s06: cut(H06, 180, 900, 480, 1100), sh: { yaw: 60, pitch: 14, roll: 0, dist: 6, target: [0.12, 0.08, 0.5], span: 0.34, aspect: 1.6 }, p02: cut(H02, 60, 210, 890, 1275), p05: cut(H05, 310, 170, 750, 930), p06: cut(H06, 170, 60, 750, 1085), h02: cut(H02, 365, 222, 495, 400), h06: cut(H06, 470, 62, 585, 212), b02: cut(H02, 270, 340, 640, 800), b06: cut(H06, 370, 160, 740, 640),
  r02: cut(H02, 120, 740, 330, 960), l02: cut(H02, 660, 730, 880, 950), l06: cut(H06, 560, 450, 740, 640), r06: cut(H06, 180, 450, 360, 640), left: { yaw: 90, pitch: 2, roll: 0, dist: 6, target: [0, 0.95, 0.15], span: 2.05, aspect: 0.75 }, back: { yaw: 200, pitch: 4, roll: 0, dist: 6, target: [0, 0.95, 0.1], span: 2.05, aspect: 0.75 },
};
export const BOUNDS = [-0.62, -0.01, -0.42, 0.68, 1.94, 0.84];
export const CLOSED = true, FINE = 1.28;

const AX = 0.03, HEAD = [0.017, 1.79, -0.1], HR = M3.mul(M3.rotY(-9), M3.rotX(4));
export const FACE = { at: HEAD, R: HR, s: 1, high: HIGH, gap: 0.0355 };
/** `onto` of general.js for a body of many sheets: the field is asked only for what is within 4 cm. */
function onto(f, o, d, far = 0.8) { let t = 0; for (let i = 0; i < 200; i++) { const v = f(o[0] - d[0] * t, o[1] - d[1] * t, o[2] - d[2] * t, 0.04); if (v < 5e-4 || t > far) break; t += Math.min(v, 0.04) * 0.85; } return V.mad(o, d, -t); }
const close = (f) => { const g = (x, y, z) => f(x, y, z, 0.05); g.b = f.b; g.slack = f.slack; return g; };
const Z = [0, 0, 1];
const at = (f, x, y, lift = 0, d = Z) => V.mad(onto(f, V.mad([x, y, 0], d, 0.8), d, 1.4), d, lift);

/* ------------------------------------------------------------------------------------------------ waistcoat, breeches, stockings, shoes */
const LEG = {
  R: { thigh: [[-0.085, 0.725, -0.05, 0.125], [-0.105, 0.748, 0.2, 0.108], [-0.119, 0.752, 0.42, 0.1035], [-0.112, 0.715, 0.462, 0.0905], [-0.098, 0.648, 0.468, 0.0785]], calf: [[-0.096, 0.655, 0.467, 0.0715], [-0.09, 0.53, 0.452, 0.0745], [-0.088, 0.38, 0.45, 0.0625], [-0.09, 0.24, 0.46, 0.047], [-0.091, 0.12, 0.464, 0.0425]], heel: [-0.054, 0.372], toe: [-0.2, 0.73] },
  L: { thigh: [[0.135, 0.725, -0.05, 0.125], [0.17, 0.748, 0.22, 0.111], [0.19, 0.75, 0.45, 0.1045], [0.194, 0.712, 0.492, 0.0915], [0.2, 0.645, 0.492, 0.0815]], calf: [[0.2, 0.652, 0.491, 0.0745], [0.194, 0.53, 0.474, 0.0765], [0.18, 0.38, 0.456, 0.0645], [0.152, 0.24, 0.44, 0.048], [0.136, 0.12, 0.43, 0.043]], heel: [0.106, 0.312], toe: [0.226, 0.7] },
};
/**
 * A closed shoe of about 1720 [H05, H06]: a long vamp whose flat top narrows from the instep to a toe cut off square, quarters that close round the ankle up to a
 * turned rim, a strap flush with the leather under a small oblong buckle, the edge of the sole all round, a high heel that flares backwards.
 * `z` runs along the foot from the back of the heel, `u` across it.
 */
function shoe({ calf, heel, toe }) {
  const d = [toe[0] - heel[0], toe[1] - heel[1]], L = Math.hypot(...d), f = [d[0] / L, 0, d[1] / L], c = [f[2], 0, -f[0]], R = M3.fromAxes(c, [0, 1, 0], f), P = (z, y, x = 0) => [heel[0] + f[0] * z + c[0] * x, y, heel[1] + f[2] * z + c[2] * x], an = calf[4], parts = [];
  const local = (what) => region((x, y, z) => { const a = x - heel[0], b = z - heel[1]; return what(a * c[0] + b * c[2], y, a * f[0] + b * f[2]); }), e = L - 0.4;
  const wide = curveOf([[-0.02, 0.026], [0.02, 0.0385], [0.07, 0.044], [0.13, 0.0455], [0.2, 0.0475 ], [0.27, 0.0515], [0.32, 0.05], [0.37, 0.0455], [0.4, 0.042]].map(([a, b]) => [a + e * smoothstep(0.1, 0.3, a), b]));
  const top = curveOf([[0.05, 0.142], [0.1, 0.14], [0.13, 0.124], [0.16, 0.1], [0.2, 0.077], [0.25, 0.06], [0.3, 0.0495], [0.35, 0.041], [0.4, 0.033]].map(([a, b]) => [a + e * smoothstep(0.1, 0.3, a), b])), sole = curveOf([[0, 0.078], [0.055, 0.072], [0.1, 0.057], [0.15, 0.033], [0.2, 0.011], [0.24, 0.003], [0.3, 0.001], [0.4, 0.003]]);
  // section: sides that lean in, a flat top with an edge along each side, sharper towards the toe
  const vamp = local((u, y, z) => { const w = wide(z), t = top(z), b = sole(z), h = Math.max(0, Math.min(1, (y - b) / (t - b))), k = 0.5 - 0.2 * smoothstep(0.18, 0.36, z), side = (Math.abs(u) - w * (1 - k * h ** 2.2)) * 0.86, up = (y - t + 0.006 * (u / w) ** 2) * 0.8, r = 0.011, m = Math.max(side + r, 0), n = Math.max(up + r, 0); return Math.max(Math.min(Math.max(side, up), 0), 0) + Math.max(Math.hypot(m, n) - r, (b - y) * 0.85, z - L + 0.003 * h * h, 0.03 - z, Math.min(-r, Math.max(side, up))); });
  const quarter = union(0.02, limb([[an[0], 0.176, an[2] - 0.002, 0.0485], [an[0], 0.145, an[2] - 0.003, 0.0475], [...P(0.092, 0.115), 0.045]]), limb([[...P(0.085, 0.135), 0.0445], [...P(0.066, 0.105), 0.0425], [...P(0.052, 0.082), 0.0405]]));
  const up = union(0.018, vamp, intersect(quarter, local((_u, y, z) => Math.max(0.071 - 0.1 * Math.max(0, z - 0.06) - y, y - 0.176 - 0.09 * (z - 0.1))), 0.006));
  // the edge of the sole stands out a little below the vamp
  parts.push([local((u, y, z) => { const w = wide(z) + 0.0016, b = sole(z), q = Math.max(Math.abs(u) - w, z - L - 0.0016, 0.045 - z), v = Math.max(y - b - 0.0085, b - y); return Math.max(q, v * 0.85); }), 0.0015]);
  // the heel, hollowed before, flared behind
  parts.push([local((u, y, z) => { const h = Math.max(0, Math.min(1, y / 0.08)), zc = 0.036 + 0.02 * h, a = 0.036 + 0.004 * h - 0.004 * Math.sin(Math.PI * h), b = 0.0385 - 0.005 * Math.sin(Math.PI * Math.min(1, h * 1.1)), r = 0.022, m = Math.max(0, Math.abs(u) - b + r), n = Math.max(0, Math.abs(z - zc) - a + r); return Math.max((Math.hypot(m, n) - r) * 0.94, -y + 0.0006, y - 0.084, -0.02 + Math.max(Math.abs(u) - b, Math.abs(z - zc) - a) * 0.9); }), 0.003]);
  parts.push([local((u, y, z) => { const h = Math.max(0, Math.min(1, y / 0.08)), zc = 0.036 + 0.02 * h; return Math.max(Math.hypot(Math.max(0, Math.abs(u) - 0.0185), Math.max(0, Math.abs(z - zc) - 0.0185)) - 0.0215, y - 0.0085, -y + 0.0006); }), 0.0015]);
  // the turned rim round the ankle, the seam down the back
  parts.push([limb(Array.from({ length: 17 }, (_, i) => { const a = i * Math.PI / 8; return [an[0] + Math.sin(a) * 0.0475, 0.1735 + 0.004 * Math.cos(a), an[2] - 0.002 + Math.cos(a) * 0.0478, 0.0046]; })), 0.002]);
  const back = (y) => { const o = P(0.09, y), q = V.mul(f, -1); return onto(up, V.mad(o, q, 0.16), q, 0.2); };
  parts.push([limb([0.168, 0.14, 0.11, 0.088].map((y) => [...V.mad(back(y), f, 0.0012), 0.0032])), 0.002]);
  // the strap: a band of leather over the instep from quarter to quarter, and its buckle
  const n = V.norm(V.add(V.mul(f, 0.93), [0, 0.37, 0])), y2 = V.norm(V.cross(c, n)), m = V.mad(onto(up, V.mad(P(0.112, 0.138), n, 0.16), n, 0.25), n, 0.0035), B = M3.fromAxes(c, y2, n);
  const strap = intersect(offset(up, 0.0032), region((x, y, z) => { const q = V.sub([x, y, z], m), s = q[1] - 0.16 * V.dot(q, f); return Math.abs(s) - 0.0145; }), 0.002);
  parts.push([strap, 0.0012]);
  parts.push([carve(box(m, [0.0265, 0.0155, 0.0052], 0.0045, B), [[box(V.mad(m, n, 0.005), [0.0205, 0.0098, 0.0035], 0.003, B), 0.001]]), 0.0012]);
  return add(up, parts);
}
function body() {
  const T = trunk([[AX, 0.66, -0.06, 0.2, 0.2, 0.18, 0], [AX, 0.74, -0.06, 0.212, 0.24, 0.2, 0], [AX, 0.84, -0.06, 0.208, 0.246, 0.205, 0], [AX, 0.95, -0.065, 0.2, 0.232, 0.2, 0], [AX, 1.08, -0.07, 0.198, 0.206, 0.198, 0], [AX, 1.2, -0.075, 0.196, 0.166, 0.18, 0], [AX, 1.35, -0.085, 0.19, 0.132, 0.158, 0], [AX, 1.46, -0.095, 0.16, 0.112, 0.126, 0], [0.026, 1.54, -0.098, 0.112, 0.1, 0.095, 0], [0.022, 1.6, -0.1, 0.075, 0.078, 0.076, 0], [0.02, 1.68, -0.108, 0.07, 0.072, 0.07, 0]]);
  // (two limbs in one: along a single sharp bend the sweep would jump from one side of the knee to the other)
  const thigh = (q) => displace(union(0.02, limb(q.thigh.slice(0, 3)), limb([[...V.add(q.thigh[3].slice(0, 3), [0, 0.016, -0.004]), q.thigh[3][3] + 0.004], q.thigh[4]])), (x, y, z) => 0.0035 * Math.sin(z * 34 + 26 * (y - 0.75) + 9 * (x - q.thigh[2][0])) * smoothstep(0.36, 0.2, z) + 0.0024 * Math.sin((y + 0.25 * Math.abs(x - q.thigh[2][0])) * 150) * smoothstep(0.735, 0.7, y) * smoothstep(0.35, 0.5, z), 0.006, 0.06);
  const tr = thigh(LEG.R), tl = thigh(LEG.L), lap = union(0.045, T, tr, tl);
  let f = lap; const parts = [];
  for (const q of [LEG.R, LEG.L]) {
    parts.push([limb(q.calf), 0.004]);
    // the knee-band of the breeches with its edge and a button at the side
    const [x, , z] = q.calf[0]; for (const [y, r, w] of [[0.642, 0.0765, 0.0065], [0.628, 0.0745, 0.0075]]) parts.push([torus([x, y, z], r + (q === LEG.L ? 0.003 : 0), w, M3.rotX(4)), 0.003]);
    // the bone of the knee
    parts.push([limb([[...V.add(q.thigh[2].slice(0, 3), [-0.016, 0.034, 0.05]), 0.05], [...V.add(q.thigh[2].slice(0, 3), [0.016, 0.034, 0.05]), 0.05]]), 0.045]);
  }
  // the waistcoat: a skin with a middle seam of twenty ball buttons; from the waist down it opens into two flaps that lie on the thighs
  const mid = (y) => AX + 0.008 + 0.02 * smoothstep(1.2, 0.9, y), cx = (y) => mid(y);
  const cloth = (rows, fold) => sheet(net(rows, 14), { nu: 110, nv: 120, thick: 0.013, body: lap, gap: 0.0085, hold: () => 0.9, side: -1, hem: 1.15, fold });
  const flapR = cloth([[[-0.17, 1.07, 0.02], [-0.11, 1.075, 0.09], [-0.03, 1.08, 0.13], [0.044, 1.082, 0.135]], [[-0.2, 0.94, 0.1], [-0.12, 0.94, 0.16], [-0.03, 0.94, 0.175], [0.047, 0.94, 0.175]], [[-0.22, 0.86, 0.17], [-0.125, 0.885, 0.21], [-0.03, 0.85, 0.215], [0.045, 0.83, 0.205]], [[-0.225, 0.845, 0.27], [-0.125, 0.872, 0.3], [-0.04, 0.83, 0.3], [0.03, 0.765, 0.275]], [[-0.21, 0.835, 0.335], [-0.125, 0.87, 0.362], [-0.04, 0.82, 0.362], [0.02, 0.725, 0.325]]], (u, v) => 0.006 * smoothstep(0, 0.4, v) * Math.sin(u * 9 + v * 4 + 1));
  const flapL = cloth([[[0.046, 1.082, 0.135], [0.1, 1.085, 0.125], [0.17, 1.09, 0.09], [0.23, 1.09, 0.02]], [[0.049, 0.94, 0.175], [0.12, 0.94, 0.17], [0.2, 0.93, 0.15], [0.28, 0.92, 0.09]], [[0.052, 0.83, 0.205], [0.12, 0.85, 0.215], [0.21, 0.875, 0.21], [0.305, 0.85, 0.16]], [[0.05, 0.765, 0.28], [0.105, 0.8, 0.305], [0.2, 0.868, 0.3], [0.305, 0.835, 0.26]], [[0.056, 0.715, 0.33], [0.1, 0.745, 0.368], [0.195, 0.862, 0.372], [0.295, 0.825, 0.325]]], (u, v) => 0.006 * smoothstep(0, 0.4, v) * Math.sin(u * 8 - v * 4 + 2));
  parts.push([flapR, 0.004], [flapL, 0.004]);
  for (const q of [flapR, flapL]) parts.push([limb(Array.from({ length: 17 }, (_, i) => { const p = q.at(i / 16, 0.955); return [p[0], p[1] + 0.006, p[2] + 0.002, 0.0036]; })), 0.002]);
  for (let i = 0; i < 6; i++) { const u = 0.5 + 0.075 * i, A = flapR.at(u, 0.84), B = flapR.at(u + 0.01, 0.93); parts.push([limb([[A[0], A[1] + 0.0065, A[2] + 0.002, 0.0036], [B[0], B[1] + 0.0065, B[2] + 0.002, 0.0036]]), 0.001]); }
  parts.push([limb([1.36, 1.25, 1.15, 1.1].map((y) => [...at(lap, mid(y) - 0.01, y, 0.0015), 0.0045])), 0.004]);
  for (let i = 0; i < 20; i++) { const y = 1.226 - i * 0.0192; if (y < 1.112 && y > 1.054) continue; parts.push([sphere(y > 1.08 ? at(lap, cx(y), y, 0.0055) : V.add(flapR.at(0.965, Math.min(1, (1.082 - y) / 0.36)), [0, 0.001, 0.009]), 0.0072), 0.001]); }
  // the broad belt, its rounded tongue on his left
  { const belt = intersect(offset(lap, 0.0215), region((x, y, z) => { const v = Math.abs(y - (1.084 + 0.05 * (x - AX))) - 0.0235, t = x - 0.047; return Math.max(-z, t > 0 ? Math.hypot(t, Math.max(0, Math.abs(y - 1.085))) - 0.0235 : v); }), 0.003), under = intersect(offset(lap, 0.0175), region((x, y, z) => Math.max(-z, Math.abs(y - (1.084 + 0.05 * (x - AX))) - 0.021)), 0.003); parts.push([under, 0.002], [belt, 0.002], [sphere(at(lap, 0.044, 1.085, 0.022), 0.0055), 0.001]); }
  f = add(f, parts);
  // creases that run from the crotch over the lap
  const extra = [], skin = close(f), on = (x, z, l) => { const q = onto(skin, [x, 1.2, z], [0, 1, 0], 0.55); return q[1] < 0.72 ? null : [q[0], q[1] + l, q[2]]; };
  for (const l of [[[0.03, 0.2], [-0.04, 0.18], [-0.12, 0.13]], [[0.025, 0.235], [-0.05, 0.25], [-0.13, 0.22]], [[0.06, 0.205], [0.12, 0.18], [0.19, 0.12]], [[0.07, 0.24], [0.14, 0.24], [0.22, 0.2]]]) { const q = l.map(([x, z], i) => { const w = on(x, z, -0.003); return w && [...w, [0.0065, 0.008, 0.004][i]]; }); if (q.every(Boolean)) extra.push([limb(q), 0.01]); }
  extra.push([shoe(LEG.R), 0.003], [shoe(LEG.L), 0.003]);
  return { f: add(f, extra), lap };
}

/* ------------------------------------------------------------------------------------------------ the coat */
const ARM = {
  R: [[-0.09, 1.49, -0.09, 0.066], [-0.158, 1.462, -0.09, 0.074], [-0.215, 1.385, -0.106, 0.085], [-0.268, 1.26, -0.104, 0.089], [-0.318, 1.13, -0.09, 0.096], [-0.356, 1.035, -0.045, 0.107], [-0.383, 0.995, 0.045, 0.108], [-0.398, 0.986, 0.12, 0.094], [-0.405, 0.985, 0.185, 0.075], [-0.408, 0.986, 0.238, 0.054]],
  L: [[0.18, 1.485, -0.09, 0.066], [0.252, 1.465, -0.095, 0.077], [0.296, 1.385, -0.112, 0.09], [0.34, 1.26, -0.09, 0.093], [0.375, 1.14, -0.05, 0.099], [0.404, 1.05, -0.02, 0.109], [0.43, 1.0, 0.06, 0.11], [0.443, 0.99, 0.14, 0.096], [0.452, 0.993, 0.215, 0.076], [0.455, 0.996, 0.28, 0.054]],
};
function coat({ f: under, lap }) {
  const list = [];
  const rows = [
    [[-0.052, 1.53, 0.02], [-0.085, 1.565, -0.02], [-0.115, 1.585, -0.09], [-0.08, 1.595, -0.17], [0.024, 1.6, -0.192], [0.13, 1.595, -0.17], [0.165, 1.585, -0.09], [0.135, 1.565, -0.02], [0.105, 1.53, 0.02]],
    [[-0.05, 1.34, 0.062], [-0.125, 1.34, 0.048], [-0.212, 1.34, -0.05], [-0.16, 1.34, -0.215], [0.025, 1.34, -0.25], [0.21, 1.34, -0.215], [0.268, 1.34, -0.05], [0.18, 1.34, 0.048], [0.078, 1.34, 0.062]],
    [[-0.055, 1.2, 0.108], [-0.14, 1.2, 0.094], [-0.232, 1.2, -0.03], [-0.18, 1.2, -0.23], [0.025, 1.2, -0.265], [0.235, 1.2, -0.23], [0.285, 1.2, -0.03], [0.19, 1.2, 0.095], [0.078, 1.2, 0.109]],
    [[-0.085, 1.075, 0.15], [-0.165, 1.075, 0.135], [-0.25, 1.075, 0.0], [-0.2, 1.075, -0.23], [0.025, 1.075, -0.265], [0.255, 1.075, -0.23], [0.302, 1.075, 0.0], [0.215, 1.075, 0.135], [0.126, 1.075, 0.152]],
    [[-0.15, 0.91, 0.19], [-0.215, 0.915, 0.18], [-0.278, 0.915, 0.04], [-0.24, 0.915, -0.2], [0.025, 0.915, -0.26], [0.29, 0.915, -0.2], [0.33, 0.915, 0.05], [0.27, 0.915, 0.17], [0.205, 0.91, 0.185]],
    [[-0.232, 0.812, 0.215], [-0.29, 0.812, 0.2], [-0.335, 0.8, 0.05], [-0.29, 0.79, -0.18], [0.025, 0.78, -0.25], [0.345, 0.79, -0.18], [0.385, 0.8, 0.06], [0.34, 0.815, 0.17], [0.285, 0.835, 0.19]]];
  const soft = ribs([[0.13, 0.05, 0.03, 0.009, 0.15], [0.2, 0.02, 0.03, 0.012, 0.3], [0.8, -0.03, 0.03, 0.011, 0.25], [0.87, -0.05, 0.03, 0.009, 0.35], [0.33, 0.02, 0.04, 0.012, 0.2], [0.66, -0.02, 0.04, 0.012, 0.2], [0.5, 0, 0.03, 0.01, 0.3]], 0.2);
  const main = sheet(net(rows, 20), { nu: 320, nv: 210, thick: 0.017, body: lap, gap: 0.02, side: 1, hem: 1.0, fold: soft });
  list.push([main, 0.004]);
  // the skirts: on his right one smooth fall over the edge of the seat, outside the chair to under his knees
  const skirtR = sheet(net([
    [[-0.17, 0.89, 0.2], [-0.235, 0.89, 0.17], [-0.27, 0.89, 0.06], [-0.27, 0.89, -0.06], [-0.25, 0.89, -0.16]],
    [[-0.3, 0.768, 0.255], [-0.335, 0.79, 0.2], [-0.35, 0.8, 0.07], [-0.345, 0.8, -0.06], [-0.32, 0.79, -0.18]],
    [[-0.378, 0.722, 0.3], [-0.405, 0.735, 0.23], [-0.42, 0.742, 0.09], [-0.415, 0.74, -0.06], [-0.39, 0.735, -0.19]],
    [[-0.436, 0.665, 0.245], [-0.452, 0.66, 0.18], [-0.46, 0.655, 0.06], [-0.458, 0.655, -0.08], [-0.44, 0.655, -0.19]],
    [[-0.438, 0.5, 0.165], [-0.456, 0.495, 0.12], [-0.465, 0.49, 0.03], [-0.463, 0.49, -0.07], [-0.446, 0.49, -0.155]],
    [[-0.436, 0.335, 0.125], [-0.456, 0.325, 0.095], [-0.468, 0.318, 0.015], [-0.464, 0.32, -0.065], [-0.446, 0.325, -0.13]]], 18), { nu: 110, nv: 200, thick: 0.016, side: 1, hem: 1.05, body: lap, gap: 0.016, fold: ribs([[0.16, 0.06, 0.07, 0.012, 0.1], [0.4, 0.04, 0.09, 0.02, 0.25], [0.66, 0.0, 0.08, 0.017, 0.3], [0.88, -0.02, 0.06, 0.014, 0.3]], 0.1) });
  // on his left the skirt is a fan of deep pleats that starts at the hip and flares back
  const skirtL = sheet(net([
    [[0.24, 0.9, 0.185], [0.3, 0.9, 0.14], [0.325, 0.9, 0.05], [0.325, 0.9, -0.05], [0.305, 0.9, -0.15]],
    [[0.325, 0.808, 0.22], [0.38, 0.812, 0.18], [0.405, 0.82, 0.07], [0.4, 0.82, -0.05], [0.375, 0.81, -0.17]],
    [[0.405, 0.735, 0.285], [0.445, 0.738, 0.215], [0.462, 0.735, 0.07], [0.456, 0.735, -0.07], [0.43, 0.735, -0.19]],
    [[0.462, 0.64, 0.245], [0.487, 0.635, 0.175], [0.5, 0.63, 0.04], [0.495, 0.63, -0.08], [0.47, 0.63, -0.19]],
    [[0.468, 0.51, 0.18], [0.502, 0.5, 0.13], [0.52, 0.5, 0.01], [0.512, 0.5, -0.09], [0.482, 0.5, -0.185]],
    [[0.472, 0.395, 0.15], [0.512, 0.38, 0.11], [0.532, 0.372, 0.0], [0.522, 0.372, -0.09], [0.49, 0.38, -0.18]]], 18), { nu: 130, nv: 200, thick: 0.016, side: -1, hem: 1.05, body: lap, gap: 0.016, fold: ribs([[0.1, 0.02, 0.06, 0.022, 0.15], [0.3, 0.02, 0.065, 0.034, 0.25], [0.52, 0.0, 0.07, 0.036, 0.3], [0.74, 0.0, 0.065, 0.032, 0.3], [0.93, -0.02, 0.05, 0.024, 0.3]], 0.04) });
  list.push([skirtR, 0.012], [skirtL, 0.012]);
  // the sleeves: smooth, a little cloth pushed together over the elbow
  const sleeve = (q, s) => displace(limb(q), (x, y, z) => { const k = smoothstep(1.35, 1.2, y) * smoothstep(1.02, 1.1, y); return k * 0.002 * Math.sin(y * 60 + s * x * 30 + 22 * z + 1.4 * noise3(x * 9, y * 9, z * 9)) + 0.003 * noise3(x * 7 + s, y * 6, z * 7); }, 0.008, 0.012);
  const sl = { R: sleeve(ARM.R, -1), L: sleeve(ARM.L, 1) };
  list.push([sl.R, 0.02], [sl.L, 0.02]);
  list.push([union(0.05, limb([[AX, 1.5, -0.1, 0.07], [-0.09, 1.478, -0.09, 0.068], [-0.18, 1.46, -0.09, 0.07]]), limb([[AX, 1.5, -0.1, 0.07], [0.15, 1.478, -0.09, 0.068], [0.245, 1.462, -0.095, 0.072]])), 0.03]);
  let f = add(under, list);
  const parts = [], body = f;
  // both edges are bound with a cord; ball buttons down the right one, button-holes on the left one
  const RE = curveOf([[0.755, -0.312], [0.8, -0.24], [0.86, -0.182], [0.92, -0.142], [1.0, -0.108], [1.075, -0.083], [1.15, -0.063], [1.24, -0.05]]), LE = curveOf([[0.8, 0.31], [0.85, 0.265], [0.91, 0.208], [1.0, 0.158], [1.075, 0.127], [1.15, 0.099], [1.24, 0.078]]);
  const e = (c, y, o, l) => at(body, c(y) + o, y, l);
  parts.push([limb([0.76, 0.8, 0.85, 0.9, 0.96, 1.02, 1.08, 1.14, 1.2, 1.24].map((y) => [...e(RE, y, -0.004, 0.0005), 0.0055])), 0.004], [limb([0.81, 0.85, 0.9, 0.96, 1.02, 1.08, 1.14, 1.2, 1.24].map((y) => [...e(LE, y, 0.004, 0.0005), 0.0055])), 0.004]);
  for (let i = 0; i < 13; i++) { const y = 1.196 - i * 0.0335 - (i > 9 ? 0 : 0), p = e(RE, y, -0.022 - 0.006 * (i / 12), 0.006); parts.push([sphere(p, 0.0088), 0.0012], [sphere(V.add(p, [0, 0, 0.007]), 0.0042), 0.001]); }
  for (let i = 0; i < 12; i++) { const y = 1.19 - i * 0.031; parts.push([limb([[...e(LE, y, 0.014, 0.0008), 0.0034], [...e(LE, y - 0.003, 0.034, 0.0008), 0.0034]]), 0.001]); }
  // the seam of the armholes and a seam that runs down from the collar
  for (const [s, c] of [[-1, -0.18], [1, 0.262]]) parts.push([limb([[c + s * 0.002, 1.5], [c - s * 0.012, 1.44], [c - s * 0.02, 1.36], [c - s * 0.02, 1.27], [c - s * 0.008, 1.18]].map(([x, y]) => [...at(body, x, y, -0.0018), 0.0032])), 0.002]);
  // cuffs: a cord round the upper edge, ball buttons over its upper side, a seam round the wrist
  for (const [q, s] of [[ARM.R, -1], [ARM.L, 1]]) {
    const a = q[5], b = q[6], d = V.norm(V.sub([q[7][0], q[7][1], q[7][2]], [a[0], a[1], a[2]])), x = V.norm(V.cross([0, 1, 0], d)), y = V.cross(d, x), ring = (o, k) => (t) => { const n = V.add(V.mul(x, Math.sin(t)), V.mul(y, Math.cos(t))), c = V.mad(b.slice(0, 3), d, o); return V.mad(onto(s < 0 ? sl.R : sl.L, V.mad(c, n, 0.2), n, 0.3), n, k); };
    const edge = ring(-0.028, 0.001); parts.push([limb(Array.from({ length: 25 }, (_, i) => [...edge(i * Math.PI / 12), 0.005])), 0.004]);
    const bt = ring(-0.045, 0.006); for (let i = 0; i < 7; i++) { const p = bt((-78 + 26 * i) * Math.PI / 180); parts.push([sphere(p, 0.0084), 0.0012]); }
  }
  f = add(f, parts);
  // the broad flat collar with its two long points, sewn double along the edge
  const shoulders = close(f), col = net([
    [[-0.05, 1.515, 0.052], [-0.058, 1.57, 0.012], [-0.066, 1.632, -0.062], [-0.048, 1.66, -0.158], [0.02, 1.668, -0.192], [0.09, 1.66, -0.158], [0.112, 1.632, -0.062], [0.106, 1.57, 0.012], [0.1, 1.515, 0.052]],
    [[-0.088, 1.475, 0.052], [-0.102, 1.54, 0.02], [-0.117, 1.588, -0.068], [-0.085, 1.605, -0.19], [0.023, 1.605, -0.226], [0.132, 1.605, -0.19], [0.166, 1.588, -0.068], [0.155, 1.54, 0.02], [0.143, 1.475, 0.052]],
    [[-0.132, 1.432, 0.052], [-0.148, 1.495, 0.022], [-0.163, 1.545, -0.075], [-0.12, 1.545, -0.21], [0.025, 1.535, -0.248], [0.172, 1.545, -0.21], [0.216, 1.545, -0.075], [0.204, 1.495, 0.022], [0.192, 1.432, 0.052]]], 10);
  const collar = sheet(col, { nu: 240, nv: 60, thick: 0.013, body: shoulders, gap: 0.0125, hold: (u, v) => 0.85 * smoothstep(0.1, 0.5, v), side: 1, hem: 1.1 });
  const g = [[collar, 0.003]];
  for (const v of [0.97, 0.84]) g.push([limb(Array.from({ length: 41 }, (_, i) => { const p = collar.at(0.015 + 0.97 * i / 40, v), n = V.norm([p[0] - AX, 0.12, p[2] + 0.16]); return [...V.mad(p, n, 0.0065), 0.0034]; })), 0.002]);
  for (const u of [0.02, 0.98]) g.push([limb([0.1, 0.3, 0.5, 0.7, 0.9, 0.97].map((v) => { const p = collar.at(u, v); return [p[0], p[1] + 0.001, p[2] + 0.0065, 0.0034]; })), 0.002]);
  return add(f, g);
}

/* ------------------------------------------------------------------------------------------------ linen: the neck-cloth, the jabot, the ruffles of the wrists */
function linen(body) {
  const parts = [];
  // seven turns, each a little askew, higher behind than before
  for (let i = 0; i < 13; i++) {
    const t = i / 12, y0 = 1.566 + 0.107 * t, r = 0.072 + 0.0105 * t, tw = Math.sin(i * 2.3), c = [0.021 - 0.003 * t, 0, -0.098 - 0.014 * t];
    parts.push([limb(Array.from({ length: 33 }, (_, k) => { const a = k * Math.PI / 16, z = Math.cos(a), x = Math.sin(a), w = 0.5 + 0.5 * Math.sin(a * 1.0 + i * 2.1); return [c[0] + x * r * 0.97, y0 - 0.019 * z + 0.004 * tw * x + 0.0025 * Math.sin(2 * a + i * 1.7), c[2] + z * r * 1.05, 0.0048 + 0.0032 * w]; }), 64), 0.0022]);
  }
  parts.push([intersect(limb([[0.021, 1.54, -0.094, 0.0725], [0.021, 1.6, -0.098, 0.077], [0.018, 1.67, -0.108, 0.0835]]), region((x, y, z) => y - 1.664 + 0.2 * (z + 0.1)), 0.004), 0.003]);
  // the jabot: ten deep pleats from under the cloth, widening downwards, its lower edge scalloped by them
  const half = (v) => 0.05 + 0.054 * v ** 0.8, n = 10, pl = (u) => u * n + 0.2 * Math.sin(u * 9) + 0.17 * Math.sin(u * 23 + 1), rows = Array.from({ length: 9 }, (_, j) => { const v = j / 8, y = 1.58 - 0.326 * v, c = 0.028 + 0.019 * v; return Array.from({ length: 11 }, (_x, i) => { const u = i / 10, x = c + (u - 0.5) * 2 * half(v) * 0.98; return [x, y - 0.012 * Math.sin(u * 3.1) * v, 0.022 + 0.098 * v ** 0.8 + 0.012 * Math.sin(v * 3.14) - 0.014 * (2 * u - 1) ** 2]; }); });
  const jab = sheet(rows, { nu: 280, nv: 170, thick: 0.0085, side: -1, hem: 1.25, fold: (u, v) => { const q = pl(u), w = Math.abs(2 * (q - Math.floor(q)) - 1), side = smoothstep(0.07, 0, Math.min(u, 1 - u)); return (0.0055 + 0.0085 * v) * (0.8 + 0.4 * Math.sin(u * 17 + 2)) * (1 - 2 * w ** 1.2) + side * 0.006 * Math.sin(v * 50 + u * 9); } });
  parts.push([jab, 0.002]);
  parts.push([union(0.02, E([0.03, 1.55, 0.02], [0.058, 0.035, 0.03]), limb([[0.032, 1.52, 0.012, 0.03], [0.04, 1.4, 0.045, 0.036], [0.047, 1.3, 0.066, 0.036]])), 0.004]);
  // a ruff of lace at each wrist
  for (const [q, seed] of [[ARM.R, 1], [ARM.L, 2]]) {
    const e = q[9], d = V.norm(V.sub(e.slice(0, 3), q[8].slice(0, 3))), x = V.norm(V.cross([0, 1, 0], d)), y = V.cross(d, x), N = 48;
    const ring = (r, o, a) => Array.from({ length: N + 1 }, (_, i) => { const t = i / N * 2 * Math.PI, w = Math.sin(t * 8 + 0.8 * Math.sin(t * 3 + seed)), k = r + 0.35 * a * Math.cos(t * 8 + seed); return V.add(e.slice(0, 3), V.add(V.mul(d, o + a * w), V.add(V.mul(x, Math.sin(t) * k), V.mul(y, Math.cos(t) * k)))); });
    parts.push([sheet([ring(0.034, -0.012, 0), ring(0.045, 0.01, 0.003), ring(0.06, 0.02, 0.009), ring(0.075, 0.024, 0.013)], { nu: 300, nv: 30, thick: 0.0075, hem: 1.3, side: 1 }), 0.003]);
    parts.push([cone(V.mad(e.slice(0, 3), d, -0.05), V.mad(e.slice(0, 3), d, 0.004), 0.05, 0.04), 0.006]);
  }
  return parts;
}

/* ------------------------------------------------------------------------------------------------ the hands: bones under a skin, laid over the volutes */
const FINGER = {
  L: { wrist: [0.455, 1.006, 0.285], thumb: [[0.42, 0.985, 0.32, 0.017], [0.392, 0.965, 0.352, 0.0135], [0.364, 0.95, 0.385, 0.0118], [0.334, 0.938, 0.412, 0.0088]],
    k: [[[0.409, 1.004, 0.392], [0.4115, 0.977, 0.442], [0.4155, 0.938, 0.457], [0.419, 0.898, 0.462]], [[0.434, 1.011, 0.394], [0.44, 0.977, 0.446], [0.447, 0.935, 0.467], [0.4515, 0.89, 0.474]], [[0.46, 1.01, 0.392], [0.472, 0.976, 0.44], [0.476, 0.937, 0.459], [0.479, 0.896, 0.467]], [[0.484, 0.999, 0.388], [0.507, 0.995, 0.42], [0.512, 0.965, 0.435], [0.509, 0.931, 0.436]]] },
  R: { wrist: [-0.41, 1.0, 0.245], thumb: [[-0.385, 0.98, 0.285, 0.017], [-0.36, 0.962, 0.32, 0.0135], [-0.343, 0.945, 0.358, 0.0118], [-0.327, 0.93, 0.394, 0.0088]],
    k: [[[-0.383, 1.0, 0.345], [-0.379, 1.01, 0.396], [-0.366, 0.975, 0.428], [-0.352, 0.944, 0.45]], [[-0.41, 0.992, 0.352], [-0.402, 0.966, 0.414], [-0.391, 0.922, 0.43], [-0.379, 0.878, 0.43]], [[-0.436, 0.98, 0.344], [-0.428, 0.954, 0.406], [-0.413, 0.918, 0.428], [-0.398, 0.879, 0.436]], [[-0.456, 0.962, 0.336], [-0.455, 0.944, 0.394], [-0.442, 0.915, 0.42], [-0.427, 0.885, 0.438]]] },
};
export function hands() {
  const all = [];
  for (const [q, s] of [[FINGER.L, 1], [FINGER.R, -1]]) {
    const W = q.wrist, K = q.k.map((c) => c[0]), parts = [], back = limb([[W[0], W[1], W[2] - 0.07, 0.022], [...V.add(W, [0, -0.003, 0]), 0.022], [...V.add(V.lerp(W, V.lerp(K[1], K[2], 0.5), 0.4), [0, -0.005, 0]), 0.0225]]);
    let f = add(back, q.k.map((c, i) => [limb([[...V.lerp(W, c[0], 0.12), 0.0155], [...V.add(V.lerp(W, c[0], 0.6), [0, -0.007, 0]), 0.0135], [...V.add(c[0], [0, -0.008, -0.004]), 0.0128]]), 0.02]));
    q.k.forEach((c, i) => {
      const r = [0.0086, 0.0089, 0.0085, 0.0075][i], m = (a, b, t) => V.lerp(c[a], c[b], t), d = V.norm(V.sub(c[3], c[2]));
      // thin shafts between knobs: every joint shows
      parts.push([limb([[...V.add(c[0], [0, -0.004, 0]), r * 1.3], [...m(0, 1, 0.4), r * 0.96], [...m(0, 1, 0.72), r * 0.94], [...c[1], r * 1.24], [...m(1, 2, 0.32), r * 0.94], [...m(1, 2, 0.68), r * 0.9], [...c[2], r * 1.08], [...m(2, 3, 0.45), r * 0.88], [...V.mad(c[3], d, -0.006), r * 0.8]], 48), 0.004]);
      parts.push([E(V.add(c[0], [0, 0.003, 0]), [r * 1.15, r * 1.05, r * 1.35]), 0.005]);
      // the cord of the sinew over the back of the hand
      parts.push([limb([[...V.add(V.lerp(W, c[0], 0.3), [0, 0.0175, 0]), 0.0032], [...V.add(V.lerp(W, c[0], 0.68), [0, 0.0095, 0]), 0.0036], [...V.add(c[0], [0, 0.005, -0.004]), 0.0036]]), 0.006]);
      // the nail
      const o = V.norm(V.sub([0.1 * s * 0, 0.12, 0.9], V.mul(d, V.dot([0, 0.12, 0.9], d)))); parts.push([E(V.mad(V.mad(c[3], d, -0.009), o, r * 0.72), [r * 0.62, 0.0018, 0.0078], M3.fromAxes(V.norm(V.cross(o, d)), o, d)), 0.0008]);
    });
    parts.push([limb(q.thumb.map((p) => p), 24), 0.012], [E(q.thumb[2].slice(0, 3), [0.0128, 0.0125, 0.013]), 0.006]);
    // the web between thumb and hand
    parts.push([limb([[...V.lerp(W, K[0], 0.35), 0.014], [...V.lerp(q.thumb[0], K[0], 0.35), 0.0115], [...V.lerp(q.thumb[1], K[0], 0.2), 0.0075]]), 0.012]);
    f = add(f, parts); all.push(f);
  }
  return all;
}

export function build() {
  const B = body(); const C = coat(B), head = move(peterHead(), HR, HEAD);
  const parts = [[head, 0.004], ...linen(C)];
  return add(C, parts);
}
