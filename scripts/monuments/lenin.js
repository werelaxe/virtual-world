/**
 * Lenin on the armoured car at the Finland Station, by Sergei Evseev (1926): the figure. In clay, from photographs of the monument from all sides.
 *
 * What makes it this Lenin and no other: he stands square on the round turret with his feet apart, the right one before; the whole right arm is thrown out
 * forwards and to his right, level, the hand open on edge with the thumb straight up; the left elbow is out, the fist holds the edge of the coat by the arm-hole
 * of the waistcoat; the heavy overcoat hangs open from the shoulders like a bell, drawn forward on the right by the arm, so that waistcoat, jacket and trousers
 * stand in a dark niche; a crushed cap sticks out of the right pocket. The big bare skull, the moustache, the short beard, the eyes narrowed against the light.
 *
 * Frame: metres of a man 1.8 high, y = 0 on the turret, +z the way the front slab of the car looks, +x his left; the breast is turned 20 degrees to his left,
 * the head 22 to his right. Cameras: lenin.marks.json, lib/fit.mjs (the same marks give the blocks of the pedestal in finlyandsky-lenin.js).
 */
import { V, M3, sphere, cone, torus, box, union, add, carve, intersect, offset, displace, move, scale, hash, noise3, smoothstep } from '../horse-tamers/lib/sdf.js';
import { photo } from '../garden-statues/lib/photo.js';
import { trunk, frame } from '../garden-statues/lib/body.js';
import { limb, hold, hand } from '../garden-statues/lib/anatomy.js';
import { visage } from '../garden-statues/lib/visage.js';
import { waveLock } from '../garden-statues/lib/hair.js';
import { sheet } from '../horse-tamers/lib/drape.js';
import { RAD, E, region, onto, curveOf, boot, cut, pleat, ribs, net } from './lib/general.js';

const L04 = photo({ eye: [5.69, -1.543, 6.811], yaw: 39.32, pitch: -8.08, roll: -1.32, focal: 2566.3, size: [960, 1441] });
const L03 = photo({ eye: [2.956, -1.689, 5.39], yaw: 28.97, pitch: -12.5, roll: -1.33, focal: 1156.2, size: [960, 1238] });
const L09 = photo({ eye: [-1.848, -1.269, 9.844], yaw: -12.01, pitch: -4.88, roll: -1.2, focal: 2504, size: [960, 1440] });
const L08 = photo({ eye: [-4.281, -1.62, 8.761], yaw: -26.83, pitch: -9.06, roll: -0.94, focal: 2657.4, size: [960, 1344] });
const L10 = photo({ eye: [-3.41, -1.417, 7.848], yaw: -13.24, pitch: -10.79, roll: -0.75, focal: 1416.3, size: [960, 638] });
const L01 = photo({ eye: [-13.763, -1.453, 3.37], yaw: -77.09, pitch: -7.43, roll: 1.77, focal: 3153.1, size: [960, 720] });
const L05 = photo({ eye: [-7.324, -1.592, -5.435], yaw: -125.36, pitch: -9.31, roll: 1.83, focal: 2252.5, size: [960, 1440] });
const L02 = photo({ eye: [-9.315, -1.35, 21.266], yaw: -23.7, pitch: -7.28, roll: -2.04, focal: 17797.5, size: [960, 720] });
export const VIEWS = {
  p09: cut(L09, 300, 130, 560, 630), p04: cut(L04, 165, 120, 615, 645), p08: cut(L08, 320, 100, 580, 670), p01: cut(L01, 320, 30, 620, 460), p05: cut(L05, 400, 265, 790, 700), p03: cut(L03, 300, 215, 600, 570), p10: cut(L10, 660, 10, 810, 345),
  h02: cut(L02, 220, 150, 840, 680), h04: cut(L04, 390, 130, 490, 235), h03: cut(L03, 440, 245, 510, 310), h01: cut(L01, 400, 40, 500, 120), hand: cut(L04, 170, 140, 270, 250), left: { yaw: 110, pitch: -8, roll: 0, dist: 11, target: [0.05, 0.93, 0], span: 2.1, aspect: 0.7 },
};
export const BOUNDS = [-0.68, -0.01, -0.5, 0.66, 1.88, 0.96];
export const CLOSED = true, FINE = 1.5;

const TURN = 20, C20 = Math.cos(TURN * RAD), S20 = Math.sin(TURN * RAD), R20 = M3.rotY(TURN), AX = [0.0, -0.005];
/** From the frame of the breast (x his left, z before him) to the frame of the monument. */
const W = (x, y, z) => [AX[0] + x * C20 + z * S20, y, AX[1] - x * S20 + z * C20], D = (x, y, z) => [x * C20 + z * S20, y, -x * S20 + z * C20];
const HEAD = [0.012, 1.667, 0.026], HS = 1.16, HR = M3.mul(M3.rotY(-22), M3.mul(M3.rotX(4), M3.rotZ(0)));
export const FACE = { at: HEAD, R: HR, s: HS, high: { eye: 0.006, mouth: -0.063, chin: -0.112, brow: 0.024 }, gap: 0.0345 };
const crest = (q) => 1 - Math.abs(2 * (q - Math.floor(q)) - 1);

/* ------------------------------------------------------------------------------------------------ waistcoat, shirt, trousers, shoes */
function suit() {
  const T = trunk([[0, 0.85, 0.0, 0.15, 0.11, 0.12, 0], [0, 0.9, 0.0, 0.176, 0.14, 0.14, 0], [0, 1.0, 0.002, 0.172, 0.15, 0.128, 0], [0, 1.08, 0.002, 0.168, 0.155, 0.122, 0], [0, 1.18, 0.0, 0.172, 0.15, 0.124, 0], [0, 1.3, -0.004, 0.182, 0.138, 0.128, 0], [0, 1.4, -0.008, 0.168, 0.112, 0.114, 0], [0, 1.46, -0.008, 0.11, 0.082, 0.09, 0], [0.0, 1.5, 0.006, 0.074, 0.074, 0.072, 0], [0.002, 1.57, 0.014, 0.068, 0.068, 0.066, 0]].map(([x, y, z, w, f, b]) => { const p = W(x, y, z); return [p[0], y, p[2], w, f, b, TURN]; }));
  const parts = [], front = (x, y, lift = 0) => V.add(onto(T, W(x, y, 0.5), D(0, 0, 1)), D(0, 0, lift));
  const loc = (x, y, z) => { const a = x - AX[0], b = z - AX[1]; return [a * C20 - b * S20, y, a * S20 + b * C20]; };
  // the waistcoat: a skin over the trunk with two points below, strained into creases that run to the buttons
  const hem = curveOf([[-0.17, 1.0], [-0.1, 0.985], [-0.045, 0.974], [0.0, 1.024], [0.05, 0.972], [0.11, 0.99], [0.17, 1.005]]), vee = curveOf([[-0.16, 1.5], [-0.05, 1.462], [0, 1.392], [0.05, 1.462], [0.16, 1.5]]);
  const strained = displace(offset(T, 0.009), (x, y, z) => { const [a, , b] = loc(x, y, z); if (b < 0.02 || y < 0.96) return 0; const s = Math.abs(a - 0.004), q = y * 13 + s * (a > 0 ? 3.4 : -2.2) + 2.1 * noise3(a * 8 + 2, y * 7, 4.5), k = smoothstep(0.17, 0.11, s) * smoothstep(0.0, 0.035, s) * smoothstep(1.4, 1.3, y) * smoothstep(0.0, 0.06, b); return k * (0.0075 * crest(q) ** 1.6 - 0.0022) * (0.4 + 0.9 * noise3(a * 12, y * 13, 2.2) ** 2 + 0.5 * smoothstep(1.2, 1.05, y)); }, 0.012, 0.012);
  const vest = intersect(strained, region((x, y, z) => { const [a, , b] = loc(x, y, z); return b < 0 ? 0.02 - b * 0.3 : Math.max(hem(a) - y, y - vee(a)) * 0.7; }), 0.003);
  let f = add(T, [[vest, 0.002]]);
  parts.push([limb([1.36, 1.28, 1.2, 1.12, 1.05, 1.02].map((y) => [...front(-0.007, y, 0.0085), 0.0034])), 0.003]);
  for (let i = 0; i < 6; i++) parts.push([E(front(0.006, 1.348 - i * 0.0565, 0.012), [0.0125, 0.0125, 0.008], R20), 0.0015]);
  // the lapels of the waistcoat, the welt of the pocket, the edge below
  for (const s of [-1, 1]) parts.push([limb([[0.004, 1.392], [0.022, 1.42], [0.045, 1.456], [0.06, 1.476]].map(([x, y]) => [...front(s * x, y, 0.01), 0.0052])), 0.003], [limb([-0.002, 0.045, 0.1, 0.15].map((x) => [...front(s * (0.003 + x), hem(s * (0.003 + x)) + 0.003, 0.0095), 0.0036])), 0.003]);
  parts.push([limb([0.055, 0.08, 0.108].map((x) => [...front(x, 1.158 + 0.06 * (x - 0.05), 0.011), 0.0066])), 0.003]);
  // the soft turned-down collar and the knot of the tie
  parts.push([limb([[-0.0705, 1.548, 0.012, 0.0175], [-0.062, 1.53, 0.055, 0.0175], [-0.031, 1.505, 0.09, 0.0145], [-0.013, 1.48, 0.1, 0.009]].map(([x, y, z, r]) => [...W(x, y, z), r])), 0.008], [limb([[0.0705, 1.548, 0.012, 0.0175], [0.062, 1.53, 0.055, 0.0175], [0.031, 1.505, 0.09, 0.0145], [0.015, 1.48, 0.1, 0.009]].map(([x, y, z, r]) => [...W(x, y, z), r])), 0.008], [limb([[-0.0715, 1.55, 0.0, 0.018], [-0.03, 1.555, -0.066, 0.018], [0.03, 1.555, -0.066, 0.018], [0.0715, 1.55, 0.0, 0.018]].map(([x, y, z, r]) => [...W(x, y, z), r])), 0.01]);
  parts.push([E(W(0.001, 1.474, 0.1), [0.0175, 0.018, 0.015], R20), 0.003], [limb([[...W(0.001, 1.46, 0.096), 0.011], [...V.add(front(0.003, 1.425), [0.004, 0, 0.012]), 0.0185], [...front(0.005, 1.38, 0.004), 0.019], [...front(0.005, 1.35, 0.0), 0.012]]), 0.004]);
  // the trousers: straight tubes, broken over the shoes, creased from the crotch
  const leg = (hip, knee, shin, end, seed) => { const tube = limb([[...V.lerp(hip, [0, 1.02, 0], 0.5), 0.11], hip, knee, shin, end]); return displace(tube, (x, y, z) => { const t = y, i = t > knee[1] ? (t - knee[1]) / (hip[1] - knee[1]) : 0, j = t < knee[1] ? (knee[1] - t) / (knee[1] - end[1]) : 0, c = i ? V.lerp(knee, hip, Math.min(1, i)) : V.lerp(knee, end, Math.min(1, j)), a = Math.atan2(x - c[0], z - c[2]), q = t * (t < 0.2 ? 19 : 8.5) + 0.42 * Math.sin(a + seed) + 0.9 * noise3(a * 0.9 + seed, t * 5, seed), w = (0.2 + 0.55 * smoothstep(0.2, 0.09, t) + 0.8 * Math.exp(-(((t - 0.5) / 0.11) ** 2)) + 1.1 * smoothstep(0.7, 0.86, t)) * (0.3 + 1.2 * noise3(x * 6 + seed, y * 6, z * 6)); return w * (0.0085 * crest(q) - 0.004) + 0.0045 * Math.exp(-((((a - 0.35) + (a < -2.8 ? 6.28 : 0)) / 0.16) ** 2)) * smoothstep(0.86, 0.6, t); }, 0.012, 0.012); };
  const legR = leg([-0.062, 0.86, 0.022, 0.108], [-0.115, 0.5, 0.036, 0.089], [-0.148, 0.24, 0.008, 0.0815], [-0.154, 0.05, 0.0, 0.0845], 2), legL = leg([0.125, 0.86, -0.045, 0.112], [0.18, 0.52, -0.088, 0.092], [0.172, 0.24, -0.158, 0.0825], [0.17, 0.05, -0.18, 0.086], 5);
  const flat = region((x, y) => 0.04 + 0.01 * Math.sin(x * 40 + 1) - y);
  f = add(f, [[intersect(union(0.03, legR, legL), flat, 0.006), 0.05]]);
  parts.push([limb([[0.004, 0.975], [0.006, 0.92], [0.002, 0.87], [-0.004, 0.82]].map(([x, y]) => [...onto(union(0.03, T, legR, legL), W(x, y, 0.5), D(0, 0, 1)), 0.0055])), 0.006]);
  for (const [a, k, toe, seed] of [[[-0.152, 0.085, -0.02], [-0.15, 0.32, -0.01], [0.32, 0, 0.95], 3], [[0.17, 0.085, -0.19], [0.17, 0.32, -0.18], [0.42, 0, 0.9], 6]]) parts.push([boot({ knee: k, ankle: a, toe, s: 1.1, seed, top: null }), 0.004]);
  return { T, f: add(f, parts), front, loc };
}

/* ------------------------------------------------------------------------------------------------ the overcoat over the jacket */
const ARM = { sh: [-0.165, 1.425, 0.045], el: [-0.33, 1.455, 0.345], wr: [-0.472, 1.592, 0.62] };
const LEFT = { sh: [0.195, 1.41, -0.065], el: [0.485, 1.29, -0.135], wr: [0.383, 1.262, 0.058] };
function coat(F) {
  const list = [];
  const rows = [
    [[-0.095, 1.49, 0.115], [-0.135, 1.51, 0.1], [-0.18, 1.5, 0.03], [-0.15, 1.5, -0.07], [-0.055, 1.51, -0.105], [0.05, 1.505, -0.115], [0.145, 1.48, -0.1], [0.19, 1.46, -0.055], [0.165, 1.45, 0.02]],
    [[-0.135, 1.3, 0.3], [-0.19, 1.3, 0.268], [-0.24, 1.29, 0.12], [-0.222, 1.28, -0.08], [-0.09, 1.28, -0.172], [0.1, 1.28, -0.21], [0.26, 1.27, -0.18], [0.33, 1.28, -0.105], [0.285, 1.29, -0.03]],
    [[-0.12, 1.0, 0.338], [-0.21, 1.0, 0.29], [-0.283, 1.0, 0.1], [-0.262, 1.0, -0.1], [-0.105, 1.0, -0.195], [0.1, 1.0, -0.24], [0.29, 1.0, -0.19], [0.375, 1.0, -0.09], [0.288, 1.0, -0.038]],
    [[-0.127, 0.7, 0.356], [-0.255, 0.7, 0.312], [-0.35, 0.69, 0.13], [-0.32, 0.68, -0.13], [-0.115, 0.67, -0.265], [0.13, 0.67, -0.312], [0.33, 0.68, -0.21], [0.39, 0.7, -0.09], [0.29, 0.7, -0.035]],
    [[-0.135, 0.385, 0.36], [-0.29, 0.365, 0.34], [-0.432, 0.35, 0.2], [-0.375, 0.34, -0.14], [-0.14, 0.325, -0.33], [0.13, 0.325, -0.395], [0.33, 0.33, -0.27], [0.415, 0.34, -0.11], [0.293, 0.345, -0.026]]];
  list.push([sheet(net(rows, 18), { nu: 300, nv: 190, thick: 0.017, body: F.T, gap: 0.03, hold: (u, v) => 0.6 * smoothstep(0.3, 0.05, v), side: 1, hem: 1.0, fold: (u, v) => ribs([[0.03, 0.0, 0.016, 0.018], [0.085, 0.02, 0.018, 0.022, 0.1], [0.145, 0.03, 0.022, 0.03], [0.21, 0.01, 0.02, 0.026, 0.25], [0.33, 0.03, 0.03, 0.044, 0.1], [0.415, 0.02, 0.022, 0.034, 0.3], [0.5, 0.0, 0.026, 0.042, 0.05], [0.585, 0.0, 0.024, 0.034, 0.2], [0.67, -0.02, 0.028, 0.046], [0.755, -0.01, 0.022, 0.034, 0.25], [0.835, 0.0, 0.02, 0.036], [0.9, 0.0, 0.018, 0.026, 0.1], [0.965, 0.0, 0.018, 0.018]], 0.3)(u, v) - 0.012 + 0.0036 * noise3(u * 30, v * 17, 3) + 0.0014 * noise3(u * 120, v * 70, 7) + smoothstep(0.4, 0.5, v) * (0.03 * smoothstep(0.235, 0.284, u) * smoothstep(0.293, 0.287, u) - 0.02 * smoothstep(0.288, 0.298, u) * smoothstep(0.42, 0.33, u)) }), 0.012]);
  // sleeves: thick cloth pushed into rings behind the cuff and in the crook of the elbow
  const sleeve = (pts, rings, seed) => { const L = pts.reduce((s, p, i) => s + (i ? V.dist(p, pts[i - 1]) : 0), 0), at = (p) => { let best = 1e9, t = 0, s = 0, c = pts[0]; for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], d = V.sub(b, a), l = V.len(d), q = Math.max(0, Math.min(1, V.dot(V.sub(p, a), d) / (l * l))), m = V.mad(a, d, q), e = V.dist(p, m); if (e < best) { best = e; t = s + q * l; c = m; } s += l; } return [t / L, c]; };
    return displace(limb(pts), (x, y, z) => { const [t, c] = at([x, y, z]), a = Math.atan2(y - c[1], x - c[0] + z - c[2]), q = t * rings + 0.3 * Math.sin(a * 1 + seed) + 0.8 * noise3(a * 0.8 + seed, t * 6, seed); return (0.0125 * crest(q) ** 1.3 - 0.005) * (0.12 + 0.5 * noise3(x * 7 + seed, y * 7, z * 7) + 0.95 * smoothstep(0.8, 0.94, t) + 0.45 * Math.exp(-(((t - 0.52) / 0.1) ** 2))); }, 0.016, 0.014); };
  const armR = sleeve([[-0.08, 1.4, -0.02, 0.1], [...ARM.sh, 0.112], [...V.lerp(ARM.sh, ARM.el, 0.55), 0.105], [...ARM.el, 0.096], [...V.lerp(ARM.el, ARM.wr, 0.5), 0.088], [...V.lerp(ARM.el, ARM.wr, 0.88), 0.086]], 11, 1), armL = sleeve([[0.1, 1.38, -0.05, 0.09], [...LEFT.sh, 0.1], [...V.lerp(LEFT.sh, LEFT.el, 0.5), 0.09], [...LEFT.el, 0.08], [...V.lerp(LEFT.el, LEFT.wr, 0.55), 0.08], [...V.lerp(LEFT.el, LEFT.wr, 0.98), 0.082]], 10, 4);
  const mouth = (f, el, wr, k, r) => { const d = V.norm(V.sub(wr, el)), c = V.lerp(el, wr, k), open = cone(V.mad(c, d, -0.05), V.mad(c, d, 0.06), r - 0.016, r - 0.01); return intersect(carve(f, [[open, 0.006]]), region((x, y, z) => (x - c[0]) * d[0] + (y - c[1]) * d[1] + (z - c[2]) * d[2]), 0.006); };
  list.push([mouth(armR, ARM.el, ARM.wr, 0.92, 0.082), 0.05], [mouth(armL, LEFT.el, LEFT.wr, 1.0, 0.078), 0.045]);
  // the cuffs of jacket and shirt inside
  for (const [q, k, r] of [[ARM, 0.93, 0.064], [LEFT, 1.0, 0.064]]) { const d = V.norm(V.sub(q.wr, q.el)), c = V.lerp(q.el, q.wr, k); const tube = (r1, e, w) => intersect(carve(cone(V.mad(c, d, -0.09), V.mad(c, d, e + 0.05), r1, r1), [[cone(V.mad(c, d, e - 0.02), V.mad(c, d, e + 0.08), r1 - w, r1 - w), 0.003]]), region((x, y, z) => (x - c[0]) * d[0] + (y - c[1]) * d[1] + (z - c[2]) * d[2] - e), 0.004); list.push([tube(r + 0.004, 0.016, 0.008), 0.003], [tube(r - 0.008, 0.03, 0.007), 0.003]); }
  // the tab with its button on the left cuff
  { const d = V.norm(V.sub(LEFT.wr, LEFT.el)), q = V.mad(LEFT.wr, d, -0.045), o = V.norm([0.35, 0.55, 0.75]), P = onto(armL, V.mad(q, o, 0.3), o); list.push([E(V.mad(P, o, 0.004), [0.014, 0.014, 0.014]), 0.002], [limb([[...onto(armL, V.mad(V.add(q, [0, 0.06, -0.02]), o, 0.3), o), 0.011], [...P, 0.0125], [...onto(armL, V.mad(V.add(q, [0.01, -0.03, 0.01]), o, 0.3), o), 0.011]]), 0.004]); }
  // the shoulders under the cloth
  list.push([union(0.05, cone(W(-0.06, 1.455, -0.02), ARM.sh, 0.072, 0.085), cone(W(0.06, 1.455, -0.02), LEFT.sh, 0.07, 0.078)), 0.04]);
  const body = union(0.02, F.T, armR, armL, list[0][0]);
  // the broad collar lies open: it stands behind the neck, falls over the shoulder and runs down both edges
  list.push([sheet(net([
    [[-0.12, 1.0, 0.338], [-0.1, 1.31, 0.235], [-0.085, 1.44, 0.135], [-0.075, 1.525, 0.055], [-0.055, 1.565, -0.035], [0.0, 1.57, -0.075], [0.06, 1.555, -0.075], [0.105, 1.51, -0.035], [0.15, 1.43, 0.03], [0.2, 1.35, 0.07]],
    [[-0.121, 1.0, 0.342], [-0.112, 1.3, 0.29], [-0.105, 1.45, 0.17], [-0.11, 1.56, 0.065], [-0.082, 1.602, -0.055], [-0.005, 1.6, -0.107], [0.075, 1.578, -0.105], [0.13, 1.535, -0.05], [0.18, 1.45, 0.03], [0.225, 1.36, 0.06]],
    [[-0.123, 1.0, 0.345], [-0.14, 1.29, 0.32], [-0.145, 1.45, 0.205], [-0.155, 1.56, 0.075], [-0.112, 1.575, -0.085], [-0.008, 1.56, -0.137], [0.09, 1.54, -0.138], [0.165, 1.52, -0.068], [0.215, 1.44, 0.02], [0.25, 1.36, 0.04]],
    [[-0.126, 1.0, 0.346], [-0.165, 1.27, 0.32], [-0.18, 1.43, 0.225], [-0.19, 1.535, 0.08], [-0.13, 1.53, -0.105], [-0.012, 1.505, -0.158], [0.105, 1.49, -0.165], [0.19, 1.49, -0.085], [0.245, 1.43, 0.005], [0.275, 1.35, 0.02]]], 12),
    { nu: 190, nv: 70, thick: 0.015, body, gap: 0.012, side: 1, hem: 1.0, fold: (u, v) => 0.012 * smoothstep(0, 0.4, v) * Math.sin(u * 23 + 1) * (0.6 + 0.6 * noise3(u * 6, v * 2, 1)) }), 0.006]);
  // the jacket: its right front swings forward out of the coat, the left one hangs from under the fist
  list.push([sheet(net([[[-0.125, 1.44, 0.09], [-0.085, 1.45, 0.1], [-0.05, 1.46, 0.092]], [[-0.185, 1.2, 0.2], [-0.135, 1.2, 0.225], [-0.085, 1.2, 0.205]], [[-0.17, 1.0, 0.255], [-0.1, 1.0, 0.29], [-0.035, 1.0, 0.262]], [[-0.135, 0.77, 0.27], [-0.065, 0.765, 0.315], [0.006, 0.76, 0.3]]], 14), { nu: 60, nv: 130, thick: 0.013, body: F.T, gap: 0.008, side: -1, hem: 1.0, fold: ribs([[0.25, 0.1, 0.12, 0.014], [0.62, 0.08, 0.1, 0.018], [0.95, 0, 0.08, 0.006]], 0.4) }), 0.005]);
  list.push([sheet(net([[[-0.05, 1.46, 0.094], [-0.072, 1.47, 0.115], [-0.105, 1.46, 0.112]], [[-0.075, 1.32, 0.17], [-0.105, 1.33, 0.2], [-0.14, 1.34, 0.19]], [[-0.085, 1.18, 0.212], [-0.1, 1.18, 0.235], [-0.12, 1.18, 0.238]]], 10), { nu: 30, nv: 60, thick: 0.011, body: F.T, gap: 0.012, side: 1, hem: 1.0 }), 0.004]);
  list.push([sheet(net([[[0.12, 1.45, 0.065], [0.16, 1.45, 0.045], [0.2, 1.44, 0.01]], [[0.232, 1.27, 0.092], [0.27, 1.27, 0.055], [0.295, 1.27, 0.0]], [[0.248, 1.05, 0.098], [0.295, 1.05, 0.055], [0.32, 1.05, -0.02]], [[0.248, 0.815, 0.105], [0.3, 0.82, 0.06], [0.33, 0.825, -0.02]]], 14), { nu: 60, nv: 130, thick: 0.013, body: F.T, gap: 0.008, side: -1, hem: 1.0, fold: ribs([[0.2, 0.0, 0.1, 0.014], [0.5, 0.05, 0.12, 0.022], [0.85, 0, 0.1, 0.014]], 0.4) }), 0.005]);
  // the pocket on the right hip, pulled open by the crushed cap
  const R8 = M3.mul(M3.rotY(-4), M3.rotZ(4)), sag = displace(E([-0.3, 0.925, -0.05], [0.05, 0.11, 0.098], R8), (x, y, z) => 0.0075 * Math.sin(z * 58 + 9 * (y - 0.93) + 1) * smoothstep(1.02, 0.95, y) * smoothstep(0.82, 0.88, y), 0.008, 0.014);
  list.push([sag, 0.016], [limb([[-0.295, 1.032, 0.055, 0.009], [-0.342, 1.016, 0.02, 0.011], [-0.352, 1.008, -0.05, 0.0115], [-0.32, 1.014, -0.13, 0.01]]), 0.006]);
  list.push([displace(union(0.02, E([-0.318, 1.06, -0.04], [0.042, 0.058, 0.066], R8), E([-0.35, 1.092, -0.03], [0.034, 0.03, 0.05], M3.rotZ(24))), (x, y, z) => 0.006 * Math.sin(z * 70 + 2.4 * Math.sin(y * 45)) * smoothstep(0.98, 1.03, y), 0.007, 0.012), 0.004], [limb([[-0.35, 1.105, 0.03, 0.008], [-0.392, 1.092, 0.0, 0.0105], [-0.398, 1.075, -0.05, 0.0105], [-0.362, 1.07, -0.095, 0.008]]), 0.014]);
  return list;
}

/* ------------------------------------------------------------------------------------------------ the head: a huge bare skull over a broad face with narrow eyes */
function headClay() {
  let f = visage({ high: { crown: 0.098, brow: 0.022, eye: 0.006, nose: -0.04, mouth: -0.063, chin: -0.11 }, width: 1.03, jaw: 1.0, taper: 1.02, cheek: 0.004, bone: 0.0078, chin: 0.007, under: 0.004, male: 1, age: 0.62, eye: { gap: 0.0345, w: 0.018, open: 0.0105, lid: 0.0038, fold: 0.0034, deep: 1.7, pupil: 0.0038, tilt: 0.0014 }, brow: { edge: 1, arch: 0.0036, deep: 0.017, out: 0.009 }, nose: { root: 0.0125, tip: 0.0265, hump: 0.0012, bridge: 0.0098, ball: 0.0145, wings: 0.0232, up: 0.002 }, mouth: { w: 0.0262, upper: 0.006, lower: 0.0078, full: 0.0052, smile: -0.0004, part: 0.0024 } });
  f = add(f, [[union(0.03, E([0, 0.034, -0.018], [0.0825, 0.093, 0.1045]), ...[-1, 1].map((s) => E([0.026 * s, 0.044, -0.008], [0.055, 0.077, 0.094]))), 0.018], [limb([[0, -0.05, -0.028, 0.066], [0, -0.11, -0.022, 0.064], [0, -0.17, -0.02, 0.064]]), 0.03]]);
  const parts = [];
  for (const s of [-1, 1]) { const at = (y, z, r, o = 0) => [s * (0.087 + o), -0.01 + y - 0.2 * z, -0.012 + z + 0.2 * y, r]; parts.push([E([0.08 * s, -0.013, -0.012], [0.0075, 0.028, 0.017], M3.rotX(-11)), 0.005], [limb([at(-0.003, 0.012, 0.0036, -0.004), at(0.014, 0.013, 0.0046), at(0.026, 0.003, 0.005, 0.001), at(0.022, -0.013, 0.005, 0.004), at(0.006, -0.0185, 0.0048, 0.005), at(-0.012, -0.013, 0.0046, 0.003), at(-0.026, -0.002, 0.0062, -0.001)]), 0.0025], [limb([at(0.013, 0.001, 0.0032, -0.001), at(0.006, -0.0085, 0.0036, 0.001), at(-0.008, -0.006, 0.0036, 0), at(-0.012, 0.004, 0.0036, -0.002)]), 0.0025], [limb([at(-0.002, 0.012, 0.0045, -0.003), at(-0.009, 0.0115, 0.004, -0.003)]), 0.003]); }
  const skin = (x, y, lift) => V.add(onto(f, [x, y, 0.3], [0, 0, 1], 0.4), [0, 0, lift]);
  // the brows are drawn down to the nose over deep corners; the lids narrowed, pouches under them; the fold from the nose to the beard
  for (const s of [-1, 1]) {
    parts.push([limb([[0.0095, 0.0135, 0.0056], [0.019, 0.0165, 0.0068], [0.034, 0.0215, 0.0066], [0.049, 0.023, 0.0056], [0.06, 0.017, 0.004]].map(([x, y, q]) => [...skin(s * x, y, -0.0034), q])), 0.0085]);
    parts.push([limb([[0.017, 0.0045, 0.0022], [0.027, 0.0122, 0.0029], [0.038, 0.0132, 0.003], [0.049, 0.0088, 0.0028], [0.057, 0.0022, 0.002]].map(([x, y, q]) => [...skin(s * x, y, 0.0), q])), 0.003]);
    parts.push([limb([[0.019, -0.0035, 0.002], [0.033, -0.0082, 0.0026], [0.048, -0.006, 0.0022]].map(([x, y, q]) => [...skin(s * x, y, 0.0002), q])), 0.0026], [limb([[0.022, -0.013, 0.003], [0.036, -0.0175, 0.0036], [0.05, -0.0135, 0.0028]].map(([x, y, q]) => [...skin(s * x, y, -0.0032), q])), 0.009]);
    parts.push([limb([[0.026, -0.034, 0.005], [0.036, -0.046, 0.0058], [0.041, -0.06, 0.005]].map(([x, y, q]) => [...skin(s * x, y, -0.0042), q])), 0.012]);
  }
  // the moustache: a broad brush that parts under the nose and droops past the corners of the mouth; the beard, clipped to a wedge that grows out of the chin
  for (const s of [-1, 1]) for (let i = 0; i < 7; i++) { const t = i / 6, a = skin(s * (0.0015 + 0.0135 * t), -0.0465 - 0.0008 * t, 0.0016), b = skin(s * (0.009 + 0.0165 * t), -0.0532 + 0.0008 * t, 0.0034), c = skin(s * (0.016 + 0.0205 * t), -0.063 - 0.003 * t, 0.0018); parts.push([waveLock([[...a, 0.0046], [...b, 0.0062], [...c, 0.0036]], () => [s * 0.3, 0, 1], { strands: 3, wave: 0.1, waves: 1, phase: i, flat: 0.75 }), 0.0022]); }
  { const wedge = union(0.009, limb([[0, -0.082, 0.0895, 0.0085], [0, -0.097, 0.0905, 0.0125], [0, -0.112, 0.0865, 0.0095], [0, -0.122, 0.082, 0.0045]]), ...[-1, 1].flatMap((s) => [limb([[s * 0.03, -0.075, 0.072, 0.0045], [s * 0.025, -0.091, 0.0735, 0.0085], [s * 0.013, -0.106, 0.078, 0.0085], [s * 0.004, -0.117, 0.081, 0.005]])]));
    parts.push([displace(wedge, (x, y, z) => 0.0012 * Math.sin(Math.atan2(x, z - 0.04) * 28 + 1.1 * Math.sin(y * 170) + 6 * Math.abs(x)) + 0.0007 * Math.sin(y * 330 + x * 200), 0.002, 0.006), 0.009]); }
  // whiskers clipped short, the fringe of hair round the back of the skull
  const K = [0, 0.03, -0.02], R = [0.0868, 0.094, 0.1065], on = (a, e, o = 0) => { const d = [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)]; return [K[0] + d[0] * (R[0] + o), K[1] + d[1] * (R[1] + o), K[2] + d[2] * (R[2] + o)]; };
  const lock = (a, e, da, de, r, seed) => { const p = [0, 0.35, 0.7, 1].map((t) => [...on((a + da * t) * RAD, (e + de * t) * RAD, -0.0024 + 0.0022 * Math.sin(t * 2.6)), r * [0.75, 1, 0.9, 0.45][Math.round(t * 3)]]); parts.push([waveLock(p, () => { const m = p[2]; return V.norm([m[0] / R[0], (m[1] - K[1]) / R[1], (m[2] - K[2]) / R[2]]); }, { strands: 4, wave: 0.12, waves: 1.2, phase: seed * 1.9, flat: 0.5 }), 0.003]); };
  let n = 0;
  for (const s of [-1, 1]) { for (let row = 0; row < 4; row++) for (let i = 0; i < 6 - (row > 2 ? 1 : 0); i++) lock(s * (102 + i * 15.5 + 7 * (row % 2) + (row > 2 ? 10 : 0)), 24 - row * 17, s * 6, -24, 0.0084, n++); lock(s * 84, 6, s * 2, -24, 0.0078, n++); lock(s * 80, -14, s * 2, -16, 0.0062, n++); lock(s * 92, 24, s * 4, -20, 0.0084, n++); }
  return add(f, parts);
}

function hands() {
  const parts = [], y = V.norm([-0.26, -0.17, 0.95]), up0 = [0.02, 1, 0.16], x = V.norm(V.mad(up0, y, -V.dot(up0, y))), z = V.mul(V.cross(x, y), -1);
  parts.push([hand(V.add(ARM.wr, [0, 0, -0.012]), M3.fromAxes(x, y, z), { curl: [[2, 10, 6], [9, 14, 9], [15, 19, 12], [18, 24, 14]], spread: [4, 1, -1.5, -5], thumb: [[0.6, 0.78, -0.16], [0.8, 0.6, -0.06], [0.88, 0.46, 0.12]] }, 1.1, 1.34), 0.006]);
  parts.push([hold({ wrist: V.add(LEFT.wr, [-0.012, 0.0, 0.008]), at: [0.278, 1.292, 0.092], dir: V.norm([-0.12, 0.97, 0.2]), r: 0.0175, side: 1, back: [0.35, 0.25, 0.9], s: 1.22, fat: 1.22 }).field, 0.006]);
  return parts;
}

export function build() {
  const F = suit(), head = move(scale(headClay(), HS), HR, HEAD);
  return add(F.f, [...coat(F), [head, 0.006], ...hands()]);
}
