/**
 * Prince Michael Barclay de Tolly before the Kazan Cathedral, by Boris Orlovsky (1829-1832, set up 1837). In clay, from photographs of the monument from all sides.
 *
 * What makes it this monument and no other: a tall lean man who stands and thinks: the bald high head turned to his right, the hair of the sides combed forward
 * over the ears into curled whiskers; the closed uniform creased over the breast, sashed, with stars and an order at the neck; the mantle on the right shoulder
 * only, its collar standing up, its short cape over the arm and the back, the long cloth drawn round the hips in a thick roll that ends as a knot under the
 * right hand; the left arm hanging, the baton held low and level before him; the right boot steps out from under the hem.
 *
 * Frame: metres of a man 1.8 high, y = 0 on the bronze slab, +z the way the breast faces, +x his left. Cameras: barclay.marks.json, lib/fit.mjs.
 */
import { V, M3, sphere, cone, torus, box, union, add, intersect, offset, displace, move, scale, hash, noise3, smoothstep } from '../horse-tamers/lib/sdf.js';
import { photo } from '../garden-statues/lib/photo.js';
import { trunk, arm, frame } from '../garden-statues/lib/body.js';
import { limb, hold } from '../garden-statues/lib/anatomy.js';
import { visage } from '../garden-statues/lib/visage.js';
import { waveLock } from '../garden-statues/lib/hair.js';
import { column, relief, drawRound, hollowed } from '../garden-statues/lib/cloth.js';
import { sheet } from '../horse-tamers/lib/drape.js';
import { RAD, E, region, onto, azimuth, curveOf, collar, epaulette, star, crossOf, boot, baton, staff, heap, cut, under, pleat, ribs, net } from './lib/general.js';

const B12 = photo({ eye: [-0.656, -1.531, 8.318], yaw: -1.38, pitch: -11.03, roll: 2.49, focal: 2049.5, size: [960, 800] });
const B09 = photo({ eye: [4.263, -1.503, 7.139], yaw: 29.62, pitch: -13.8, roll: 1.68, focal: 4410.8, size: [960, 1439] });
const B01 = photo({ eye: [-9.112, -1.438, 8.339], yaw: -47.36, pitch: -6.83, roll: -0.14, focal: 1804.8, size: [960, 635] });
const B05 = photo({ eye: [-0.968, -1.455, -12.842], yaw: 182.82, pitch: -7.58, roll: 2.85, focal: 3248.1, size: [960, 1280] });
const B02 = photo({ eye: [-1.831, -1.416, 13.466], yaw: -8.02, pitch: -11.25, roll: -0.61, focal: 7945.8, size: [960, 720] });
export const VIEWS = {
  p12: cut(B12, 480, 0, 760, 420), p09: cut(B09, 180, 80, 660, 1020), p01: cut(B01, 430, 60, 580, 330), p05: cut(B05, 260, 230, 560, 740), p02: cut(B02, 220, 20, 840, 720), h12: cut(B12, 570, 0, 635, 85), h09: cut(B09, 320, 85, 450, 260), h02: cut(B02, 370, 40, 530, 260), left: { yaw: 95, pitch: -10, roll: 0, dist: 11, target: [0, 0.93, 0], span: 2.15, aspect: 0.7 },
};
export const BOUNDS = [-0.62, -0.24, -0.5, 0.74, 1.86, 0.62];
export const CLOSED = true, FINE = 1.5;

/* ------------------------------------------------------------------------------------------------ the stand */
const knee = { R: [-0.205, 0.49, 0.165], L: [0.09, 0.5, 0.03] }, ankle = { R: [-0.2, 0.095, 0.135], L: [0.1, 0.09, -0.02] };
const sh = { L: [0.192, 1.43, -0.002], R: [-0.192, 1.425, -0.005] }, el = { L: [0.302, 1.155, -0.03], R: [-0.278, 1.15, -0.05] }, wr = { L: [0.402, 0.965, 0.13], R: [-0.258, 0.925, 0.08] };
const AX = [0.0, -0.01];
const HEAD = [-0.012, 1.66, 0.03], HS = 1.075, HR = M3.mul(M3.rotY(-22), M3.mul(M3.rotX(2), M3.rotZ(1)));
export const FACE = { at: HEAD, R: HR, s: HS, high: { eye: 0.008, mouth: -0.0665, chin: -0.119, brow: 0.028 }, gap: 0.032 };

function coat() {
  const T = trunk([[0, 0.8, 0.0, 0.172, 0.13, 0.13, 0], [0, 0.92, 0.0, 0.18, 0.142, 0.135, 0], [0, 1.02, 0.002, 0.172, 0.142, 0.122, 0], [0, 1.12, 0.004, 0.166, 0.138, 0.112, 0], [0, 1.22, 0.002, 0.178, 0.14, 0.118, 0], [0, 1.33, 0.0, 0.19, 0.138, 0.124, 0], [0, 1.41, -0.004, 0.17, 0.115, 0.113, 0], [-0.002, 1.47, -0.008, 0.115, 0.084, 0.09, 0], [-0.004, 1.52, 0.0, 0.066, 0.066, 0.066, 0], [-0.004, 1.56, 0.006, 0.06, 0.06, 0.06, 0]]);
  const sleeve = (q, front, s) => arm({ sh: sh[q], el: el[q], wr: wr[q], front, s, r: 1.1 }).field;
  const crease = (f, a, b, amp, n, seed) => { const d = V.norm(V.sub(b, a)), L = V.dist(a, b); return displace(f, (x, y, z) => { const t = ((x - a[0]) * d[0] + (y - a[1]) * d[1] + (z - a[2]) * d[2]) / L, g = Math.exp(-(((t - 1) / 0.3) ** 2)) + 0.5 * Math.exp(-(((t - 0.05) / 0.18) ** 2)); return amp * g * Math.sin(t * n * 6.283 + 2.6 * noise3(x * 11 + seed, y * 9, z * 11)); }, amp * 1.4, 0.014); };
  const A = { R: sleeve('R', [0.3, 0.2, 1], 1.04), L: crease(sleeve('L', [-0.3, 0.2, 1], 1.04), sh.L, el.L, 0.0036, 4, 8) };
  let f = add(T, [[union(0.05, cone([-0.05, 1.45, -0.01], sh.R, 0.062, 0.062), cone([0.05, 1.45, -0.01], sh.L, 0.062, 0.062)), 0.045], [E([0, 1.33, 0.068], [0.155, 0.11, 0.066]), 0.06], [A.R, 0.03], [A.L, 0.03]]);
  // the cloth of the coat is drawn into creases over the ribs, all of them running to the buttons
  f = displace(f, (x, y, z) => { if (z < 0 || Math.abs(x) > 0.2) return 0; const a = Math.abs(x + 0.004), g = smoothstep(1.13, 1.2, y) * smoothstep(1.42, 1.32, y) * smoothstep(0.0, 0.05, z) * smoothstep(0.2, 0.15, a) * smoothstep(0.004, 0.03, a), q = y * 21 - a * 1.6 + 1.1 * noise3(x * 8 + 3, y * 7, 1.5) + (x > 0 ? 0.4 : 0), r = Math.abs(2 * (q - Math.floor(q)) - 1); return g * (0.0066 * (1 - r ** 1.1) - 0.003) * (0.3 + 1.0 * hash(Math.floor(q), x > 0 ? 1 : 2)); }, 0.008, 0.02);
  return { f, T, A };
}

function dress(F) {
  const C = frame([-0.004, 1.49, 0.055], [0, 1, -0.1], [0.0, 0.1, 1]), parts = [], on = (x, y, r) => [...onto(F.f, C.at(x, y, 0.3), C.z), r];
  parts.push(...collar({ at: [-0.006, 1.478, 0.004], up: [0, 1, 0.08], front: [-0.1, 0, 1], r0: 0.08, r1: 0.077, h: 0.108, gap: 22 }), [cone([-0.006, 1.46, 0.012], [-0.012, 1.57, 0.022], 0.0645, 0.0625), 0.006]);
  parts.push(...epaulette({ at: V.add(sh.L, [0.012, 0.062, 0]), out: [1, -0.34, -0.03], up: [0, 1, 0], s: 0.96, drop: -0.016 }));
  parts.push([limb([-0.035, -0.12, -0.2, -0.29].map((y) => on(-0.013, y, 0.0036))), 0.003]);
  for (let i = 0; i < 8; i++) { const p = on(0.001, -0.052 - i * 0.0355, 0); parts.push([E(p.slice(0, 3), [0.0095, 0.0095, 0.0062]), 0.0015]); }
  parts.push(...crossOf(F.f, on(-0.002, -0.016, 0).slice(0, 3), 0.024), ...star(F.f, on(0.046, -0.066, 0).slice(0, 3), 0.029, 8), ...star(F.f, on(0.082, -0.112, 0).slice(0, 3), 0.032), ...crossOf(F.f, on(0.092, -0.066, 0).slice(0, 3), 0.018));
  // the sash round the waist: two bands, a buckle; the front of the trousers under it
  const ring = (y, r, dy = 0) => { const W = Array.from({ length: 36 }, (_, i) => { const a = i * 10 * RAD, d = [Math.sin(a), 0, Math.cos(a)]; return [...onto(F.T, [d[0] * 0.4, y + dy * Math.cos(a), d[2] * 0.4], d), r]; }); return limb([...W, W[0]]); };
  parts.push([ring(1.153, 0.0112), 0.004], [ring(1.136, 0.0104), 0.004], [ring(1.119, 0.0112), 0.004], [ring(1.1, 0.0062), 0.003]);
  for (const s of [-1, 1]) parts.push([limb([1.095, 1.05, 1.0].map((y) => [...onto(F.T, [0.062 * s, y, 0.4], [0, 0, 1]), 0.0038])), 0.003]);
  // the hilt of the sword before the left hip, with its knot
  parts.push([limb([[0.176, 1.215, 0.118, 0.013], [0.186, 1.165, 0.122, 0.0135], [0.194, 1.115, 0.12, 0.0125], [0.202, 1.06, 0.11, 0.015]]), 0.003], [sphere([0.173, 1.232, 0.117], 0.017), 0.003], [limb([[0.172, 1.228, 0.126, 0.005], [0.166, 1.18, 0.155, 0.0055], [0.18, 1.12, 0.152, 0.0055], [0.196, 1.09, 0.125, 0.006]]), 0.003]);
  for (const q of [-1, 0, 1]) parts.push([limb([[0.165 + q * 0.012, 1.09, 0.15, 0.0055], [0.163 + q * 0.02, 1.05, 0.16, 0.0075]]), 0.003]);
  { const d = V.norm(V.sub(wr.L, el.L)), p = V.lerp(el.L, wr.L, 0.88), g = cone(V.mad(p, d, -0.045), V.mad(p, d, 0.03), 0.046, 0.037); parts.push([g, 0.003], [torus(V.mad(p, d, -0.046), 0.045, 0.0052, M3.alongY(d, [0.3, 0.2, 0.9])), 0.003]); }
  return parts;
}

/** The mantle: a mass behind and round the legs, and on it the cape, the roll about the hips, the long cloth before the thighs. */
function mantle(F) {
  const skirt = column([[-0.02, 0.01, -0.05, 0.225, 0.17], [0.25, 0.005, -0.045, 0.235, 0.185], [0.55, -0.002, -0.025, 0.25, 0.205], [0.8, 0.0, -0.01, 0.245, 0.205], [0.95, 0.0, -0.005, 0.225, 0.185], [1.03, 0.0, -0.005, 0.205, 0.16]]);
  const hull = union(0.05, skirt, cone([-0.1, 0.9, 0.04], [-0.2, 0.5, 0.14], 0.125, 0.092), cone([-0.2, 0.5, 0.14], [-0.205, 0.34, 0.135], 0.092, 0.1), cone([0.1, 0.9, 0.03], V.add(knee.L, [0, 0.02, 0.03]), 0.125, 0.1));
  const r = drawRound(hull, 0, AX[0], AX[1]), at = azimuth(AX), strokes = [];
  for (let i = 0; i < 15; i++) { // the long folds behind and on his right side
    const a = 74 + i * 15 + 4 * (hash(i, 1) - 0.5) * 2, w = 0.032 + 0.014 * hash(i, 3), h = 0.03 + 0.024 * hash(i, 4), b = a + (hash(i, 5) - 0.5) * 9;
    strokes.push({ draw: r, sharp: 0.45, knots: [[a, 0.95, w * 0.8, w * 0.8, h * 0.5], [a, 0.72, w, w, h * 0.8], [b, 0.4, w, w, h], [b + 2, 0.02, w * 1.1, w * 1.1, h * 1.15]] });
  }
  const hem = curveOf([[-180, 0.02], [-75, 0.03], [-66, 0.2], [-58, 0.4], [-40, 0.42], [-24, 0.38], [-10, 0.22], [6, 0.1], [40, 0.03], [180, 0.02]]);
  let m = intersect(relief(hull, strokes), region((x, y, z) => Math.max((hem(at(x, z)) - y) * 0.55, (y - 1.02) * 0.9)), 0.008);
  m = hollowed(m, 0.022, region((x, y, z) => (y - 0.05 - Math.max(0.6, hem(at(x, z)))) * 0.8), 0.006);
  const list = [], q2 = (pts, lift = 0.004) => pts.map(([x, y]) => under(B02, body, x, y, lift)), body = union(0.02, F.T, hull), all = union(0.015, body, offset(F.A.R, 0.012));
  // round the hips: thick folds from under the left arm to the right hand, where they are gripped
  list.push([sheet(net([
    [[0.17, 1.13, -0.12], [0.195, 1.06, -0.12], [0.21, 0.98, -0.12], [0.215, 0.9, -0.12]], [[0.215, 1.12, 0.02], [0.24, 1.05, 0.03], [0.25, 0.97, 0.03], [0.245, 0.88, 0.03]],
    q2([[558, 452], [566, 490], [562, 525], [550, 562]]), q2([[505, 484], [500, 520], [493, 555], [482, 590]]), q2([[445, 503], [438, 532], [428, 565], [416, 596]]), q2([[388, 522], [380, 546], [366, 572], [352, 590]]),
    [[-0.225, 0.94, 0.17], [-0.235, 0.92, 0.165], [-0.245, 0.9, 0.155], [-0.25, 0.88, 0.145]]], 18),
  { nu: 80, nv: 130, thick: 0.014, body, gap: 0.012, hold: () => 0.85, side: -1, hem: 1.5, fold: ribs([[0.14, 0.02, 0.2, 0.052, -1, 1.3], [0.4, 0.1, 0.07, 0.026, 0.1, 1.3], [0.62, -0.1, 0.09, 0.034, -1, 0.95], [0.8, -0.02, 0.05, 0.02, 0.25, 1.3], [0.96, 0.0, 0.08, 0.034]], 0.8) }), 0.008]);
  // the knot: the end turned up over the roll, a bag of cloth with a dark mouth
  { const k = [-0.128, 1.0, 0.205]; list.push([add(E(k, [0.062, 0.052, 0.05], M3.rotZ(-14)), [[limb([[-0.185, 0.985, 0.17, 0.024], [-0.165, 1.045, 0.19, 0.022], [-0.118, 1.064, 0.2, 0.021], [-0.075, 1.04, 0.21, 0.02], [-0.062, 0.99, 0.225, 0.02]]), 0.008], [limb([[-0.175, 0.95, 0.2, 0.02], [-0.12, 0.945, 0.238, 0.022], [-0.062, 0.965, 0.235, 0.018]]), 0.008], [limb([[-0.165, 1.0, 0.236, 0.014], [-0.12, 0.99, 0.258, 0.016], [-0.075, 1.0, 0.25, 0.013]]), 0.009]]), 0.01]); }
  // before the thighs: it hangs smooth over the right one to below the knee, falls in swags from the left hip, and reaches the ground at his left
  list.push([sheet(net([
    [[-0.262, 0.89, 0.1], [-0.18, 0.92, 0.2], [-0.07, 0.94, 0.225], [0.06, 0.96, 0.225], [0.17, 0.99, 0.16], [0.25, 1.0, 0.03]],
    [[-0.285, 0.66, 0.1], [-0.205, 0.68, 0.225], [-0.085, 0.7, 0.255], [0.06, 0.7, 0.245], [0.19, 0.7, 0.165], [0.27, 0.7, 0.02]],
    [[-0.3, 0.46, 0.11], [-0.215, 0.44, 0.26], [-0.1, 0.38, 0.27], [0.03, 0.34, 0.24], [0.18, 0.36, 0.16], [0.265, 0.36, 0.0]],
    [[-0.3, 0.37, 0.11], [-0.215, 0.35, 0.265], [-0.115, 0.2, 0.27], [0.01, 0.06, 0.235], [0.17, 0.03, 0.155], [0.255, 0.03, -0.01]]], 16),
  { nu: 150, nv: 130, thick: 0.013, body: hull, gap: 0.003, hold: (u, v) => 0.9 * smoothstep(0.7, 0.45, v), side: -1, hem: 1.5, fold: ribs([[0.03, 0.03, 0.05, 0.022], [0.17, 0.12, 0.03, 0.014, 0.05, 1.2], [0.25, 0.14, 0.04, 0.03, -1, 1.3], [0.33, 0.13, 0.03, 0.03, 0.15, 1.3], [0.5, -0.1, 0.03, 0.02, 0.3, 1.3], [0.66, -0.15, 0.03, 0.014, -1, 1.3], [0.86, -0.05, 0.035, 0.03, -1, 1.3], [0.97, 0.0, 0.05, 0.026]]) }), 0.007]);
  // swags from the left hip: a deep loop under the roll, then long ones that sink towards the right knee
  for (const [p, h] of [[[[494, 566], [492, 640], [474, 684], [446, 690], [428, 655], [420, 604]], 0.02], [[[503, 620], [490, 700], [450, 742], [400, 722], [352, 640]], 0.023], [[[506, 680], [494, 780], [450, 826], [392, 806], [338, 730]], 0.024], [[[508, 750], [496, 850], [452, 900], [400, 890], [352, 838]], 0.022]])
    list.push([limb(p.map(([x, y], i) => [...under(B09, hull, x, y, 0.012), h * [0.8, 1.35, 1.45, 1.3, 0.8, 0.5][i]])), 0.011]);
  // the cape on the right shoulder: it hides the arm to the wrist, swings out behind, and hangs across the back to under the left arm
  list.push([sheet(net([
    [[-0.07, 1.475, 0.085], [-0.13, 1.5, 0.05], [-0.175, 1.51, -0.01], [-0.12, 1.49, -0.085], [-0.03, 1.38, -0.15], [0.07, 1.25, -0.15], [0.15, 1.13, -0.12]],
    [[-0.13, 1.27, 0.145], [-0.245, 1.29, 0.085], [-0.315, 1.29, -0.02], [-0.28, 1.27, -0.13], [-0.15, 1.18, -0.205], [0.0, 1.08, -0.21], [0.14, 0.97, -0.17]],
    [[-0.175, 1.06, 0.16], [-0.3, 1.06, 0.08], [-0.375, 1.05, -0.05], [-0.34, 1.01, -0.175], [-0.2, 0.92, -0.25], [-0.03, 0.82, -0.25], [0.13, 0.76, -0.2]],
    [[-0.215, 0.955, 0.13], [-0.325, 0.95, 0.06], [-0.405, 0.93, -0.08], [-0.37, 0.84, -0.21], [-0.225, 0.72, -0.285], [-0.06, 0.6, -0.275], [0.12, 0.58, -0.215]]], 14),
  { nu: 150, nv: 110, thick: 0.013, body: all, gap: 0.006, side: 1, hem: 1.4, fold: pleat(7.2, 0.062, 17, -0.5) }), 0.006]);
  // its collar: it stands up behind the ear, a broad flap turned out before and a pointed one on the back
  list.push([sheet(net([
    [[-0.064, 1.53, 0.075], [-0.1, 1.562, 0.04], [-0.135, 1.575, -0.01], [-0.12, 1.57, -0.065], [-0.07, 1.56, -0.1]],
    [[-0.07, 1.47, 0.105], [-0.128, 1.525, 0.066], [-0.172, 1.555, -0.01], [-0.145, 1.53, -0.095], [-0.075, 1.48, -0.13]],
    [[-0.088, 1.37, 0.14], [-0.15, 1.43, 0.115], [-0.198, 1.53, -0.005], [-0.13, 1.44, -0.15], [-0.03, 1.36, -0.175]],
    [[-0.11, 1.24, 0.162], [-0.17, 1.29, 0.145], [-0.215, 1.505, 0.0], [-0.08, 1.33, -0.195], [0.05, 1.25, -0.185]]], 12),
    { nu: 90, nv: 70, thick: 0.012, body: all, gap: 0.014, side: 1, hem: 1.5, fold: (u, v) => 0.012 * smoothstep(0, 0.4, v) * Math.sin(u * 17 + 1) }), 0.005]);
  return { m, list };
}

/* ------------------------------------------------------------------------------------------------ the head: long and lean, bald over the brow */
function headClay() {
  let f = visage({ high: { crown: 0.108, brow: 0.028, eye: 0.008, nose: -0.0425, mouth: -0.0665, chin: -0.119 }, width: 0.975, jaw: 1.0, taper: 1.06, cheek: 0.0046, bone: 0.0038, chin: 0.0088, under: 0.004, male: 1, age: 0.75, eye: { gap: 0.032, w: 0.0187, open: 0.0138, lid: 0.0036, fold: 0.0028, deep: 1.7, pupil: 0.0038, tilt: -0.0006 }, brow: { edge: 0.85, arch: 0.0052, deep: 0.015, out: 0.0068 }, nose: { root: 0.0145, tip: 0.0318, hump: 0.0042, bridge: 0.0078, ball: 0.0118, wings: 0.0192 }, mouth: { w: 0.0256, upper: 0.0078, lower: 0.0098, full: 0.0062, smile: 0.0014, part: 0.0023 } });
  // the bare skull: high and round
  f = add(f, [[E([0, 0.03, -0.02], [0.0785, 0.103, 0.104]), 0.022], [limb([[0, -0.05, -0.03, 0.06], [0, -0.11, -0.028, 0.057], [0, -0.17, -0.03, 0.058]]), 0.03]]);
  const parts = [];
  for (const s of [-1, 1]) { const at = (y, z, r, o = 0) => [s * (0.0845 + o), -0.008 + y - 0.2 * z, -0.012 + z + 0.2 * y, r]; parts.push([E([0.077 * s, -0.012, -0.012], [0.0075, 0.028, 0.017], M3.rotX(-11)), 0.005], [limb([at(-0.003, 0.012, 0.0036, -0.004), at(0.014, 0.013, 0.0046), at(0.026, 0.003, 0.005, 0.001), at(0.022, -0.013, 0.005, 0.004), at(0.006, -0.0185, 0.0048, 0.005), at(-0.012, -0.013, 0.0046, 0.003), at(-0.026, -0.002, 0.0062, -0.001)]), 0.0025], [limb([at(0.013, 0.001, 0.0032, -0.001), at(0.006, -0.0085, 0.0036, 0.001), at(-0.008, -0.006, 0.0036, 0), at(-0.012, 0.004, 0.0036, -0.002)]), 0.0025], [limb([at(-0.002, 0.012, 0.0045, -0.003), at(-0.009, 0.0115, 0.004, -0.003)]), 0.003]); }
  const K = [0, 0.028, -0.022], R = [0.0825, 0.1, 0.105], skin = (a, e, o = 0) => { const d = [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)]; return [K[0] + d[0] * (R[0] + o), K[1] + d[1] * (R[1] + o), K[2] + d[2] * (R[2] + o)]; };
  let n = 0;
  const lock = (a, e, da, de, r, up = 0, wave = 0.24) => { const seed = n++, p = [0, 0.3, 0.65, 1].map((t) => [...skin((a + da * t) * RAD, (e + de * t) * RAD, up * t + 0.002 + 0.006 * Math.sin(t * 2.6)), r * [0.7, 1, 0.92, 0.4][Math.round(t * 3)]]); parts.push([waveLock(p, () => { const m = p[2]; return V.norm([m[0] / R[0], (m[1] - K[1]) / R[1], (m[2] - K[2]) / R[2]]); }, { strands: 4, wave, waves: 1.5, phase: seed * 1.9, flat: 0.55 }), 0.003]); };
  // the back and the top behind the crown: short locks down to the nape
  for (let row = 0; row < 5; row++) for (let i = 0; i < 8; i++) lock(118 + i * 18 + 9 * (row % 2), 66 - row * 21, 5 * Math.sin(i * 2 + row), -26, 0.0132);
  for (const s of [-1, 1]) {
    // from the back of the head forward over the ear: waves that end in a tuft on the temple
    for (let row = 0; row < 8; row++) for (let i = 0; i < 3; i++) { const e = 66 - row * 9.4; if (e < 4 && i > 1) continue; lock(s * (136 - i * 25 - 3 * (row % 2)), e, -s * (32 + 3 * hash(i, row)), -7 - 6 * hash(row, i), 0.0126, 0.001, 0.32); }
    lock(s * 74, 52, -s * 15, -9, 0.0098, 0.003, 0.3); lock(s * 74, 41, -s * 15, -11, 0.0096, 0.003, 0.3); lock(s * 78, 30, -s * 14, -13, 0.0092, 0.003, 0.3); lock(s * 86, 19, -s * 13, -14, 0.0092, 0.002, 0.3); lock(s * 92, 8, -s * 12, -14, 0.009, 0.002, 0.3);
    // the whiskers: small curls down to the corner of the jaw
    for (let i = 0; i < 6; i++) { const y = 0.002 - i * 0.0132, x = 0.0715 - 0.0008 * i * i, z = 0.022 + 0.0022 * i; for (const q of [0, 1]) parts.push([torus([s * (x + 0.002), y - 0.006 * q, z - 0.0145 * q + 0.003 * Math.sin(i * 2.3)], 0.0068, 0.0042, M3.mul(M3.rotY(s * 8), M3.rotZ(90))), 0.0025]); }
  }
  return add(f, parts);
}

/* ------------------------------------------------------------------------------------------------ what he holds and stands on */
function hands() {
  const parts = [];
  // the left hand lies over the baton
  const a = [0.247, 0.909, 0.282], b = [0.607, 0.867, 0.088], d = V.norm(V.sub(b, a)), g = V.lerp(a, b, 0.5);
  parts.push([hold({ wrist: wr.L, at: g, dir: V.mul(d, -1), r: 0.0205, side: 1, back: [0.12, 0.9, 0.25], s: 1.05, fat: 1.1 }).field, 0.006], [baton(a, b, 0.0205), 0.003]);
  // the right one, gloved, grips the cloth under the cape
  parts.push([hold({ wrist: wr.R, at: [-0.247, 0.845, 0.112], dir: V.norm([0.3, 0.12, 0.93]), r: 0.017, side: -1, back: [-0.93, 0.15, 0.3], s: 1.04, fat: 1.12 }).field, 0.008]);
  parts.push([cone([-0.262, 0.95, 0.07], [-0.255, 0.9, 0.095], 0.05, 0.043), 0.004]);
  return parts;
}

function trophies() {
  const Y = 0.012, parts = [[staff([-0.46, 0.02, 0.2], [0.2, 0.02, -0.28]), 0.003], [staff([-0.1, 0.02, -0.3], [0.56, 0.035, 0.12]), 0.003]];
  parts.push([heap([[[0.12, Y, 0.1, 0.03], [0.22, Y + 0.01, 0.17, 0.036], [0.32, Y + 0.014, 0.2, 0.034], [0.42, Y + 0.01, 0.17, 0.03]], [[0.0, Y, 0.17, 0.02], [0.1, Y + 0.004, 0.22, 0.026], [0.2, Y, 0.27, 0.024]], [[0.2, Y, 0.02, 0.028], [0.32, Y + 0.01, 0.05, 0.034], [0.42, Y, 0.03, 0.028]], [[-0.42, Y, 0.1, 0.026], [-0.34, Y + 0.008, 0.16, 0.032], [-0.26, Y, 0.27, 0.022]]], 0.02), 0.012]);
  const lie = box([0.02, -0.12, -0.01], [0.47, 0.125, 0.37], 0.01);
  parts.push([sheet([[[0.12, 0.03, 0.3], [0.12, 0.035, 0.2], [0.13, 0.03, 0.1], [0.14, 0.03, 0.0]], [[0.27, 0.035, 0.33], [0.27, 0.045, 0.22], [0.27, 0.04, 0.1], [0.28, 0.035, -0.02]], [[0.4, 0.035, 0.35], [0.42, 0.045, 0.24], [0.43, 0.04, 0.1], [0.43, 0.035, -0.04]], [[0.49, 0.0, 0.37], [0.51, 0.0, 0.25], [0.515, 0.0, 0.11], [0.51, 0.0, -0.02]], [[0.51, -0.09, 0.36], [0.52, -0.12, 0.24], [0.52, -0.12, 0.1], [0.51, -0.06, 0.0]], [[0.51, -0.17, 0.34], [0.525, -0.2, 0.22], [0.52, -0.17, 0.1], [0.51, -0.1, 0.02]]],
    { nu: 90, nv: 90, thick: 0.011, body: lie, gap: 0.008, side: -1, hem: 1.4, fold: (u, v) => 0.03 * Math.sin(u * 21 + 2.6 * Math.sin(v * 5.4 + u * 2.6)) * (0.6 + 0.4 * v) + 0.016 * Math.sin(v * 19 + u * 13) }), 0.004]);
  parts.push([box([0.02, -0.02, -0.01], [0.46, 0.024, 0.36], 0.004), 0.006]);
  return parts;
}

export function build() {
  const head = move(scale(headClay(), HS), HR, HEAD), F = coat(), M = mantle(F);
  let f = add(F.f, dress(F));
  f = add(f, [[head, 0.006], [M.m, 0.006], ...M.list, ...hands()]);
  return add(f, [[boot({ knee: knee.R, ankle: ankle.R, toe: [-0.12, 0, 1], s: 1.02, seed: 2, ground: 0.0 }), 0.01], [boot({ knee: knee.L, ankle: ankle.L, toe: [0.35, 0, 1], s: 1.02, seed: 5 }), 0.01], ...trophies()]);
}
