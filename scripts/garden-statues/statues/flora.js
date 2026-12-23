/**
 * Флора (ЛС-57, Г. Мейеринг, position 49 of the Summer Garden) as one implicit sculpt.
 *
 * Frame: metres, y up, the slab stands on y = 0 and is centred on the axis, she faces +z, her left is +x. Shaped by eye
 * against photographs of the original in the Russian Museum and of the copy in the garden; nothing is computed from them.
 * How to look at it and how to bake it: scripts/garden-statues/sculpt.mjs.
 */
import { V, M3, sphere, ellipsoid, cone, box, union, add, carve, intersect, move, scale, plane, bounded, offset, displace, noise3, hash } from '../../horse-tamers/lib/sdf.js';
import { sweep } from '../lib/sweep.js';
import { foot, hand, limb } from '../lib/anatomy.js';
import { face, ear } from '../lib/face.js';
import { waveLock } from '../lib/hair.js';
import { rose, floret, leaf } from '../lib/flowers.js';
import { drawFrom, drawRound, roll, column, under, all, lineThrough } from '../lib/cloth.js';

/** From the throat up the cells are half as wide (lib/cast.js). */
export const FINE = 1.655;
export const BOUNDS = [-0.36, -0.01, -0.3, 0.42, 2.03, 0.3];
const SLAB = 0.12;
const MUSEUM = -16;      // the azimuth of the museum photograph, the main record of the drapery: (u, y) below are its axes

/* The pose, read off the museum photograph (camera 16 degrees to her right) and the frontal garden view. */
const J = {
  kneeR: [-0.045, 0.605, 0.06], ankleR: [-0.132, 0.205, 0.035], hipR: [-0.05, 1.05, 0.0],
  kneeL: [0.08, 0.62, 0.05], ankleL: [0.028, 0.205, 0.008], hipL: [0.125, 1.07, -0.01],
  shR: [-0.141, 1.533, 0.0], elbowR: [-0.172, 1.315, -0.058], wristR: [-0.138, 1.186, 0.106],
  shL: [0.158, 1.562, -0.028], elbowL: [0.244, 1.35, -0.08], wristL: [0.296, 1.425, 0.1],
  head: [0.012, 1.811, 0.004],
};
const HEAD_S = 1.13;                                          // her head is large for the figure, on a full neck
const HEAD_R = M3.mul(M3.euler(36, -7, 0), M3.rotZ(-6));      // turned to her left, lifted a little, tipped to her left
const headAt = (p) => V.add(J.head, M3.apply(HEAD_R, V.mul(p, HEAD_S)));

const LETTERS = {
  F: [[[0, 0], [0, 1]], [[0, 1], [0.8, 1]], [[0, 0.52], [0.6, 0.52]]],
  L: [[[0, 1], [0, 0], [0.75, 0]]],
  O: [Array.from({ length: 15 }, (_, i) => [0.45 + 0.45 * Math.cos(i / 14 * 2 * Math.PI), 0.5 + 0.5 * Math.sin(i / 14 * 2 * Math.PI)])],
  R: [[[0, 0], [0, 1], [0.5, 1], [0.72, 0.93], [0.8, 0.75], [0.72, 0.57], [0.5, 0.5], [0, 0.5]], [[0.4, 0.5], [0.85, 0]]],
  A: [[[0, 0], [0.45, 1], [0.9, 0]], [[0.17, 0.36], [0.73, 0.36]]],
};

/** A name cut into a vertical face at z: strokes of a simple capital alphabet, `h` high, centred on x = cx. */
function inscription(text, cx, y0, z, h, depth = 0.0035) {
  const w = h * 0.72, step = h * 1.05;
  const x0 = cx - (step * (text.length - 1) + w) / 2;
  const cuts = [];
  [...text].forEach((ch, i) => {
    for (const stroke of LETTERS[ch]) {
      for (let k = 0; k + 1 < stroke.length; k++) {
        const a = stroke[k], b = stroke[k + 1];
        cuts.push(cone([x0 + i * step + a[0] * w, y0 + a[1] * h, z], [x0 + i * step + b[0] * w, y0 + b[1] * h, z], depth, depth));
      }
    }
  });
  return union(0, ...cuts);
}

function slab() {
  const half = 0.235;
  const block = box([0, SLAB / 2, 0], [half, SLAB / 2, half], 0.005);
  // worn: the faces are not quite true, the edges are chipped
  const chips = [];
  for (let i = 0; i < 26; i++) {
    const side = i % 4, t = (hash(i, 101) * 2 - 1) * half, top = hash(i, 102) > 0.45, r = 0.006 + 0.013 * hash(i, 103), p = side === 0 ? [t, 0, half] : side === 1 ? [half, 0, t] : side === 2 ? [t, 0, -half] : [-half, 0, t];
    chips.push([ellipsoid([p[0] * 1.012, top ? SLAB + r * 0.35 : -r * 0.2, p[2] * 1.012], [r * (0.8 + hash(i, 104)), r * 0.75, r * (0.8 + hash(i, 105))]), 0.002]);
  }
  const worn = displace(block, (x, y, z) => 0.0009 * noise3(x * 14, y * 14, z * 14) + 0.00025 * noise3(x * 90, y * 90, z * 90), 0.0018, 0.012);
  return carve(worn, [...chips, [inscription('FLORA', 0.0, 0.038, half, 0.046), 0.0008]]);
}

/* ------------------------------------------------------------------------------------------------ the nude */

/** Chest, shoulders, neck and arms: broad soft forms that run into each other. */
function bust() {
  const chest = column([[1.2, 0.03, 0.0, 0.12, 0.09], [1.32, 0.025, 0.0, 0.125, 0.098], [1.42, 0.015, 0.0, 0.135, 0.102], [1.5, 0.008, -0.006, 0.143, 0.098], [1.56, 0.004, -0.014, 0.134, 0.083], [1.6, 0.002, -0.02, 0.1, 0.066], [1.635, 0.0, -0.022, 0.04, 0.036]], { cap: 0.03 });
  const nape = limb([[0.0, 1.58, -0.03, 0.066], [0.008, 1.66, -0.024, 0.0625], [0.013, 1.72, -0.012, 0.0595], [...headAt([0, -0.045, -0.02]), 0.058]]);
  const slope = (sh, s) => limb([[0.03 * s, 1.6, -0.03, 0.044], [0.085 * s, 1.589, -0.024, 0.046], [sh[0] * 0.98, sh[1] + 0.006, sh[2], 0.053]]);
  const breast = (s, y, z) => [union(0.03, ellipsoid([0.07 * s + 0.004, y + 0.016, z - 0.022], [0.06, 0.068, 0.044], M3.rotY(14 * s)), ellipsoid([0.07 * s + 0.004, y - 0.004, z - 0.001], [0.05, 0.048, 0.04], M3.rotY(14 * s))), 0.032];
  // the bare breast: small and soft, high on the ribs, turned a little out; the nipple hardly there
  const bare = () => { const R0 = M3.rotY(-10); return [union(0.03, ellipsoid([-0.046, 1.503, 0.062], [0.056, 0.062, 0.04], R0), ellipsoid([-0.044, 1.482, 0.084], [0.047, 0.045, 0.036], R0)), 0.03]; };
  const torso = add(chest, [[nape, 0.04], [slope(J.shR, -1), 0.045], [slope(J.shL, 1), 0.04], bare(), breast(1, 1.5, 0.064),
    // the collar bones, just felt, and the muscles that turn the head
    [limb([[-0.012, 1.612, 0.036, 0.008], [-0.06, 1.617, 0.034, 0.0075], [-0.115, 1.6, 0.014, 0.01]]), 0.026],
    [limb([[0.022, 1.614, 0.034, 0.008], [0.07, 1.62, 0.026, 0.0075], [0.12, 1.608, 0.004, 0.01]]), 0.026],
    [limb([[...headAt([-0.05, -0.05, -0.014]), 0.012], [-0.012, 1.69, 0.024, 0.013], [0.002, 1.625, 0.032, 0.01]]), 0.022]]);
  const armR = limb([[...V.add(J.shR, [0.012, 0.002, 0]), 0.053], [...V.add(V.lerp(J.shR, J.elbowR, 0.35), [0, 0, 0.006]), 0.053], [...V.lerp(J.shR, J.elbowR, 0.7), 0.049], [...V.add(J.elbowR, [0, 0, -0.002]), 0.047], [...V.lerp(J.elbowR, J.wristR, 0.3), 0.0485], [...V.lerp(J.elbowR, J.wristR, 0.68), 0.0395], [...J.wristR, 0.031], [...inHandR([0, 0.045, -0.002]), 0.021]]);
  const armL = limb([[...V.add(J.shL, [-0.012, 0.002, 0]), 0.056], [...V.add(V.lerp(J.shL, J.elbowL, 0.4), [0, 0, 0.004]), 0.0525], [...V.lerp(J.shL, J.elbowL, 0.75), 0.0485], [...J.elbowL, 0.046], [...V.lerp(J.elbowL, J.wristL, 0.3), 0.0475], [...V.lerp(J.elbowL, J.wristL, 0.7), 0.039], [...J.wristL, 0.0305], [...inHandL([0, 0.035, -0.002]), 0.021]]);
  const nude = add(torso, [[armR, 0.045], [armL, 0.045]]);
  // the fold of the armpit parts the arm from the breast
  const on = drawFrom(nude, 0, MUSEUM), fold = [[-0.088, 1.562, 0.002], [-0.096, 1.535, 0.006], [-0.1, 1.5, 0.0085], [-0.101, 1.465, 0.0095], [-0.099, 1.42, 0.0095]].map(([u, y, r]) => { const q = on(u, y); return [q[0], q[1], q[2] + 0.004, r]; });
  const tip = on(-0.0125, 1.488);
  return add(carve(nude, [[limb(fold), 0.02]]), [[ellipsoid(V.add(tip, [0, 0, -0.0012]), [0.0085, 0.0085, 0.0022]), 0.004], [sphere(V.add(tip, [0, 0, -0.0016]), 0.0034), 0.004]]);
}

/** The legs: the right one bent, bare from above the knee, the left one bearing the weight. */
function legs() {
  const one = (hip, knee, ankle, s, fx) => {
    const T = (t, x, z, r) => [...V.add(V.lerp(hip, knee, t), [x * s, 0, z]), r], K = (t, x, z, r) => [...V.add(V.lerp(knee, ankle, t), [x * s, 0, z]), r];
    return union(0.03,
      limb([T(0, 0, 0, 0.088), T(0.35, 0.006, 0.008, 0.086), T(0.75, 0.002, 0.004, 0.068), K(0.0, 0, -0.004, 0.0575), K(0.12, 0, -0.01, 0.053), K(0.32, 0.004, -0.018, 0.056), K(0.58, 0.001, -0.012, 0.045), K(0.82, -0.001, -0.003, 0.0345), K(1.0, 0, 0, 0.0335), K(1.12, 0, 0.014, 0.034)]),
      ellipsoid(V.add(V.lerp(knee, ankle, -0.01), [fx * 0.026, 0, 0.0365]), [0.027, 0.033, 0.021]),          // the knee cap in its fat
      ellipsoid(V.add(V.lerp(knee, ankle, 0.3), [-0.018 * s, 0, -0.018]), [0.036, 0.085, 0.04]),              // the inner head of the calf
      limb([K(0.13, -0.002, 0.03, 0.013), K(0.5, -0.004, 0.02, 0.016), K(0.92, 0, 0.012, 0.018)]));            // the shin
  };
  return union(0, one(J.hipR, J.kneeR, J.ankleR, -1, -0.35), one(J.hipL, J.kneeL, J.ankleL, 1, 0.1));
}

function feet() {
  return union(0, foot(J.ankleR, [-0.42, 0, 1], -1, SLAB), foot(J.ankleL, [0.24, 0, 1], 1, SLAB));
}

/* ------------------------------------------------------------------------------------------------ hands */

const orth = (v, y) => V.norm(V.sub(v, V.mul(y, V.dot(v, y))));
// right hand: its back to the viewer, bent down from the wrist, the fingers over the gathered cloth, the thumb behind it
const HAND_R = (() => { const y = V.norm([0.33, -0.86, 0.38]), z = orth([-0.24, 0.3, 0.92], y); return M3.fromAxes(V.mul(V.cross(y, z), -1), y, z); })();
// left hand: the palm to the viewer, the fingers coming round the stems from behind, thumb uppermost
const HAND_L = (() => { const x = V.norm([-0.32, 0.93, 0.12]), y = orth([0.86, 0.36, 0.34], x); return M3.fromAxes(x, y, V.cross(x, y)); })();
const inHandL = (p) => V.add(J.wristL, M3.apply(HAND_L, p));
const inHandR = (p) => V.add(J.wristR, M3.apply(HAND_R, p));

function hands() {
  const right = hand(J.wristR, HAND_R, {
    curl: [[24, 26, 12], [22, 24, 14], [24, 24, 16], [32, 30, 20]], spread: [15, 6, -5, -14],
    thumb: [[0.55, 0.55, -0.62], [0.25, 0.75, -0.6], [0.05, 0.85, -0.5]],
    knuckle: 0.5,
  }, 0.97, 1.2);
  const left = hand(J.wristL, HAND_L, {
    curl: [[64, 84, 56], [70, 88, 56], [74, 88, 56], [78, 86, 54]], spread: [2, 0, -1, -3],
    thumb: [[0.7, 0.5, -0.5], [0.72, 0.52, -0.45], [0.55, 0.8, -0.2]],
  }, 1, 1.18);
  return union(0, right, left);
}

/** The posy in her left hand: a tight bunch of small roses over the fist, the cut stems below it. */
function posy() {
  const up = M3.apply(HAND_L, [1, 0, 0]);
  const c = inHandL([0.0, 0.085, -0.03]);                      // where the stems pass through the fist
  const stem = intersect(cone(V.mad(c, up, -0.075), V.mad(c, up, 0.05), 0.013, 0.011), plane(V.mad(c, up, -0.074), V.mul(up, -1)), 0.002);
  const top = V.mad(c, up, 0.082);
  const side = M3.apply(HAND_L, [0, 1, 0]), fwd = M3.apply(HAND_L, [0, 0, -1]);
  const list = [[0, 0, 0.03, 0.03], [0.034, 0.004, 0.0, 0.026], [-0.033, 0.006, 0.002, 0.026], [0.002, 0.036, -0.002, 0.025], [0.004, -0.034, 0.0, 0.025], [0.026, 0.03, 0.018, 0.02], [-0.026, -0.026, 0.018, 0.02], [0.028, -0.028, 0.012, 0.019], [-0.029, 0.03, 0.012, 0.019]];
  const fl = list.map(([a, b, h, R], i) => {
    const p = V.add(top, V.add(V.add(V.mul(side, a), V.mul(fwd, b)), V.mul(up, h)));
    return rose(p, V.norm(V.add(V.mul(up, 0.75), V.add(V.mul(side, a * 28), V.mul(fwd, b * 28)))), R, 90 + i);
  });
  // the ends of the stems are scored
  const grooves = [];
  for (let k = -2; k <= 2; k++) grooves.push([cone(V.add(V.mad(c, up, -0.073), V.mul(side, k * 0.0052 - 0.02)), V.add(V.mad(c, up, -0.045), V.mul(side, k * 0.0052 + 0.02)), 0.0012), 0.001]);
  return add(carve(stem, grooves), [[sphere(top, 0.03), 0.006], ...fl.map((f) => [f, 0.002])]);
}

/* ------------------------------------------------------------------------------------------------ cloth */

const A = MUSEUM * Math.PI / 180;
const viewU = (x, z) => Math.cos(A) * x - Math.sin(A) * z;
/** The surface as the chisel left it: a slight unevenness that keeps large planes from looking moulded. */
const handmade = (f, amp = 0.0008) => displace(f, (x, y, z) => amp * (noise3(x * 31, y * 24, z * 31) + 0.45 * noise3(x * 83 + 7, y * 70, z * 83)), amp * 1.45, 0.007);
/** rolls joined to a mass, each with the join radius that its size asks for */
const drape = (mass, list, kk = 0.45) => add(mass, list.filter(Boolean).map(([f, k]) => [f, k * kk]));
const R = (draw, knots, o) => { const f = roll(draw, knots, o); return f && [f, Math.max(...knots.map((q) => q[2]))]; };

const BELL_R = [[1.105, -0.19, -0.07, 0.05, 0.055], [1.14, -0.186, -0.066, 0.07, 0.082], [1.2, -0.183, -0.056, 0.08, 0.1], [1.28, -0.18, -0.042, 0.08, 0.102], [1.36, -0.178, -0.026, 0.077, 0.092], [1.44, -0.166, -0.01, 0.068, 0.079], [1.5, -0.156, -0.002, 0.063, 0.07], [1.56, -0.148, 0.0, 0.06, 0.064]];
const BELL_L = [[1.19, 0.262, -0.088, 0.032, 0.045], [1.22, 0.259, -0.084, 0.05, 0.068], [1.28, 0.252, -0.074, 0.066, 0.088], [1.35, 0.24, -0.06, 0.073, 0.095], [1.42, 0.22, -0.046, 0.072, 0.087], [1.49, 0.192, -0.034, 0.068, 0.076], [1.55, 0.166, -0.028, 0.063, 0.066], [1.59, 0.15, -0.026, 0.05, 0.05]];

/* The shift: a loose column of thin cloth from the neckline to the hips. */
const NECK = lineThrough([[-0.3, 1.6], [-0.213, 1.545], [-0.2, 1.51], [-0.174, 1.464], [-0.119, 1.428], [-0.055, 1.413], [0.008, 1.42], [0.054, 1.446], [0.081, 1.491], [0.095, 1.546], [0.104, 1.6], [0.12, 1.7], [0.3, 1.8]]);
const NAPE = lineThrough([[-0.3, 1.55], [-0.2, 1.53], [-0.1, 1.505], [0.0, 1.52], [0.08, 1.56], [0.13, 1.64], [0.17, 1.75], [0.3, 1.8]]);
const neckline = (x, z) => { let t = (z + 0.045) / 0.05; t = t < 0 ? 0 : t > 1 ? 1 : t; t = t * t * (3 - 2 * t); return NAPE(x) + (NECK(viewU(x, z)) - NAPE(x)) * t; };

function shift() {
  const mass = union(0.03, column([[0.84, 0.05, -0.034, 0.224, 0.156], [0.92, 0.05, -0.026, 0.222, 0.162], [1.0, 0.055, -0.018, 0.214, 0.163], [1.08, 0.062, -0.006, 0.2, 0.155], [1.16, 0.066, 0.008, 0.182, 0.14], [1.24, 0.058, 0.014, 0.163, 0.127], [1.32, 0.048, 0.013, 0.153, 0.121], [1.4, 0.038, 0.01, 0.15, 0.121], [1.46, 0.03, 0.006, 0.15, 0.116], [1.53, 0.02, -0.006, 0.15, 0.1], [1.59, 0.02, -0.018, 0.13, 0.078], [1.64, 0.03, -0.024, 0.09, 0.055]], { cap: 0.02 }),
    ellipsoid([0.075, 1.492, 0.066], [0.07, 0.075, 0.054], M3.rotY(14)),                                         // her left breast under the cloth
    limb([[0.07, 1.6, -0.026, 0.052], [0.115, 1.594, -0.028, 0.0575], [0.16, 1.57, -0.03, 0.062]]),                                     // her left shoulder
    ellipsoid([0.09, 1.13, 0.062], [0.12, 0.1, 0.082]));                                                       // the belly and the hip she stands on
  const d = drawFrom(mass, 0, MUSEUM), b = drawRound(mass, 0, 0.04, 0);
  const f = [];
  // the fine pleats under the band, close and straight on her right, running out as the cloth widens
  for (let i = 0; i < 13; i++) {
    const u = -0.112 + i * 0.0118 + (hash(i, 1) - 0.5) * 0.004, y0 = NECK(u) - 0.004, len = 0.13 + 0.19 * hash(i, 2) + (i < 5 ? 0.08 : 0), drift = (u + 0.04) * 0.14 + (hash(i, 3) - 0.5) * 0.01;
    const h = 0.45 + 0.75 * hash(i, 4);
    f.push(R(d, [[u, y0, 0.005, 0.0032], [u + drift * 0.25, y0 - len * 0.3, 0.0064, 0.0052 * h], [u + drift * 0.6, y0 - len * 0.65, 0.007, 0.0042 * h], [u + drift, y0 - len, 0.006, -0.002]]));
  }
  // the fan from the clasp over her left breast, bending round the belly to the hip: a few long shallow folds of unequal weight
  [[0.099, 1.56, 0.087, 1.44, 0.086, 1.33, 0.092, 1.23, 0.5], [0.106, 1.565, 0.107, 1.45, 0.104, 1.3, 0.128, 1.12, 1], [0.113, 1.57, 0.126, 1.47, 0.123, 1.36, 0.136, 1.25, 0.55], [0.12, 1.57, 0.147, 1.46, 0.145, 1.3, 0.186, 1.13, 1.15], [0.13, 1.575, 0.17, 1.48, 0.166, 1.37, 0.186, 1.25, 0.5], [0.137, 1.58, 0.184, 1.47, 0.182, 1.34, 0.232, 1.15, 0.9]].forEach((q) => {
    f.push(R(d, [[q[0], q[1], 0.005, 0.003], [q[2], q[3], 0.01, 0.0048 * q[8]], [q[4] + 0.006, q[5], 0.0145, 0.0068 * q[8]], [(q[4] + q[6]) / 2 + 0.006, (q[5] + q[7]) / 2, 0.016, 0.0056 * q[8]], [q[6], q[7], 0.014, -0.003]], { life: 0.05 }));
  });
  // soft folds of the front that gather towards the roses
  [[-0.094, 1.3, -0.092, 1.19, -0.1, 1.08, 1], [-0.05, 1.24, -0.046, 1.16, -0.05, 1.08, 0.7], [0.0, 1.2, 0.012, 1.13, 0.014, 1.07, 0.8], [0.06, 1.18, 0.075, 1.12, 0.08, 1.08, 0.6]].forEach((q) => f.push(R(d, [[q[0], q[1] + 0.05, 0.01, -0.005], [(q[0] + q[2]) / 2, (q[1] + q[3]) / 2, 0.013, 0.0015 * q[6]], [q[2], q[3], 0.016, 0.005 * q[6]], [q[4], q[5], 0.017, 0.007 * q[6]]])));
  // the back: folds hanging from the band and drawn across to the hip that bears the weight
  for (let i = 0; i < 13; i++) {
    const th = 78 + i * 15.5 + (hash(i, 11) - 0.5) * 7, p = b(th, 1.5), y0 = p ? Math.min(1.57, neckline(p[0], p[2]) - 0.004) : 1.5;
    const pull = (12 + 10 * hash(i, 12)) * (th > 180 ? -1 : -0.4), w = 0.011 + 0.007 * hash(i, 13), a = 0.006 + 0.006 * hash(i, 14);
    f.push(R(b, [[th, y0, w * 0.55, a * 0.5], [th + pull * 0.15, y0 - 0.12, w, a * 0.8], [th + pull * 0.5, 1.27, w * 1.2, a * 1.1], [th + pull, 1.12, w * 1.35, a * 1.2], [th + pull * 1.15, 1.0, w * 1.5, a * 1.6], [th + pull * 1.2, 0.87, w * 1.7, a * 1.9]]));
  }
  // it ends behind in a loose overfold with a wandering hem, hollow underneath
  const hemAt = (x, z) => { const t = Math.atan2(x - 0.05, z) * 2, r = Math.min(1, Math.max(0, (z + 0.11) / 0.07)) * Math.min(1, Math.max(0, (x - 0.17) / 0.06)); const q = Math.min(1, Math.max(0, (z - 0.02) / 0.05)); return 0.18 * r * r + 0.09 * q * q * (1 - r) + 0.925 + 0.014 * Math.sin(t * 3 + 1) + 0.009 * Math.sin(t * 5.3) - 0.05 * (x - 0.05); };
  const body = intersect(drape(mass, f, 0.55), under(hemAt, { above: true, steep: 0.6 }), 0.005);
  const hollow = intersect(offset(mass, -0.007), under((x, z) => hemAt(x, z) + 0.045, { steep: 0.6 }), 0.01);
  const cloth = intersect(add(carve(body, [[hollow, 0.004]]), [[sleeves(), 0.014]]), under(neckline, { steep: 1.4 }), 0.004);
  // the band of the neckline: a smooth turned edge from the clasp under the bare breast, over the arm and round the back
  const whole = union(0.014, mass, column(BELL_R, { cap: 0.03 }), column(BELL_L, { cap: 0.03 }));
  const dw = drawFrom(whole, 0.001, MUSEUM), bw = drawRound(whole, 0.001, -0.02, -0.02);
  const band = [];
  for (let u = 0.104; u > -0.205; u -= 0.011) { const p = dw(u, NECK(u)); if (p && p[2] > -0.04) band.push([p[0], p[1], p[2], 0.0066]); }
  for (let th = 262; th > 168; th -= 8) {
    let y = 1.53, p = null;
    for (let i = 0; i < 8; i++) { p = bw(th, y); if (!p) break; y = Math.min(1.6, neckline(p[0], p[2])); }
    if (p && (band.length === 0 || V.dist(p, band[band.length - 1]) > 0.012)) band.push([p[0], p[1], p[2], 0.0066]);
  }
  const bd = drawFrom(whole, 0.001, 180);
  for (let x = 0.012; x < 0.15; x += 0.011) { const p = bd(-x, NAPE(x) - 0.002); if (p && p[2] < 0.02) band.push([p[0], p[1], p[2], 0.0066]); }
  return add(cloth, [[sweep(band), 0.004]]);
}

/**
 * A wide sleeve that stands off the arm: a lofted bell cut open by a slanting plane, hollow inside, its edge turned
 * back into a soft roll. `sec` are the sections of the bell, `cut` = [point, normal] of the mouth (the normal looks out of it).
 */
function sleeve(sec, cut, folds_, { thick = 0.013, rim = 0.0125, face = 0, top }) {
  const bell = column(sec, { cap: 0.03 });
  const c = sec[Math.floor(sec.length / 2)];
  const at = drawRound(bell, 0, c[1], c[2]);
  const mouth = plane(cut[0], cut[1]);
  const solid = intersect(drape(bell, folds_.map((k) => R(at, k)), 0.5), mouth, 0.004);
  const inner = intersect(offset(bell, -thick), under(() => top, { steep: 0.01 }), 0.02);
  const cup = carve(solid, [[inner, 0.004]]);
  const edge = [];
  for (let th = 0; th <= 360; th += 9) {
    // find the height where the wall of the bell meets the plane of the mouth
    let lo = sec[0][0] + 0.004, hi = sec[sec.length - 1][0] - 0.01, p = null;
    for (let i = 0; i < 26; i++) {
      const y = (lo + hi) / 2;
      p = at(th, y);
      if (!p) { lo = y; continue; }
      if (mouth(...p) > 0) lo = y; else hi = y;
    }
    if (p) { const w = rim * (0.8 + 0.3 * Math.cos((th - face) * Math.PI / 180) + 0.12 * Math.sin(th * 0.0523 + 1) + 0.08 * Math.sin(th * 0.122)); edge.push([p[0], p[1] + rim * 0.35, p[2], w]); }
  }
  return add(cup, edge.length > 3 ? [[sweep(edge), 0.007]] : []);
}

function sleeves() {
  const right = sleeve(BELL_R,
    [[-0.19, 1.335, 0.055], [0.1, -0.68, 0.73]], [
      [[56, 1.47, 0.012, -0.002], [80, 1.38, 0.016, 0.009], [105, 1.3, 0.018, 0.01], [140, 1.2, 0.016, 0.008]],
      [[-95, 1.5, 0.01, 0.003], [-88, 1.42, 0.014, 0.008], [-82, 1.33, 0.017, 0.011], [-90, 1.24, 0.018, 0.011], [-105, 1.15, 0.016, 0.008]],
      [[-62, 1.51, 0.012, -0.002], [-48, 1.43, 0.014, 0.006], [-36, 1.36, 0.016, 0.009], [-30, 1.29, 0.016, 0.009]],
      [[-24, 1.48, 0.011, -0.002], [-8, 1.42, 0.013, 0.005], [8, 1.36, 0.015, 0.008], [16, 1.29, 0.015, 0.008]],
      [[-135, 1.5, 0.012, 0.004], [-128, 1.38, 0.018, 0.01], [-130, 1.26, 0.02, 0.012], [-140, 1.15, 0.018, 0.009]],
      [[178, 1.5, 0.012, 0.004], [186, 1.36, 0.018, 0.009], [190, 1.24, 0.02, 0.012], [184, 1.15, 0.017, 0.009]]], { top: 1.41, rim: 0.0145, face: 20 });
  const left = sleeve(BELL_L,
    [[0.25, 1.425, 0.03], [0.22, -0.55, 0.81]], [
      [[68, 1.54, 0.012, -0.002], [84, 1.45, 0.014, 0.008], [96, 1.36, 0.017, 0.011], [110, 1.27, 0.015, 0.008]],
      [[36, 1.55, 0.011, -0.002], [50, 1.49, 0.014, 0.005], [60, 1.43, 0.015, 0.008], [66, 1.36, 0.015, 0.008]],
      [[130, 1.52, 0.012, 0.004], [136, 1.42, 0.017, 0.01], [140, 1.32, 0.018, 0.012], [150, 1.24, 0.015, 0.008]],
      [[185, 1.5, 0.012, 0.004], [180, 1.4, 0.018, 0.01], [178, 1.3, 0.018, 0.011], [172, 1.24, 0.014, 0.007]],
      [[-110, 1.5, 0.011, 0.004], [-120, 1.4, 0.016, 0.008], [-130, 1.3, 0.016, 0.009]]], { top: 1.5, rim: 0.0115 });
  return union(0, right, left);
}

/* The skirt that falls behind the legs to the slab, open in front. */
const FALL = [[0.118, -0.012, -0.075, 0.218, 0.134], [0.17, -0.014, -0.07, 0.208, 0.124], [0.25, -0.01, -0.06, 0.194, 0.114], [0.33, -0.012, -0.055, 0.2, 0.112], [0.41, -0.018, -0.052, 0.214, 0.114], [0.49, -0.008, -0.048, 0.199, 0.117], [0.57, -0.008, -0.044, 0.207, 0.122], [0.68, 0.018, -0.04, 0.24, 0.134], [0.8, 0.038, -0.034, 0.234, 0.146], [0.9, 0.048, -0.028, 0.216, 0.152], [1.0, 0.054, -0.016, 0.2, 0.142], [1.08, 0.06, -0.006, 0.16, 0.115]];

function skirtBack() {
  const mass = column(FALL, { cap: 0.012 });
  const at = drawRound(mass, 0, 0.0, -0.05);
  const f = [];
  // long folds of the back: they gather towards the hips, swing across and break on the slab
  const defs = [
    [98, 1.0, 0.018, 0.012, 2, 1.0, 0.8], [117, 1.0, 0.026, 0.026, 8, 1.1, 1], [138, 0.98, 0.016, 0.01, 14, 1.0, 0.7], [156, 0.98, 0.028, 0.029, 20, 1.15, 1],
    [181, 0.97, 0.017, 0.011, 21, 1.0, 0.75], [196, 0.98, 0.027, 0.028, 19, 1.1, 1], [218, 0.99, 0.018, 0.013, 14, 1.0, 0.85], [236, 1.0, 0.025, 0.024, 9, 1.1, 1], [255, 1.02, 0.017, 0.011, 2, 1.0, 0.8]];
  defs.forEach(([th, y, w, a0, sw, g, end], i) => {
    const a = a0 * 1.2;
    const q = (hash(i, 31) - 0.5) * 8, k = 0.85 + 0.3 * hash(i, 32), y1 = 0.12 + (1 - end) * 0.7;
    const Y = (t) => y + (y1 - y) * t;
    f.push(R(at, [[th, y, w * 0.5, a * 0.35], [th + sw * 0.1 + q * 0.4, Y(0.16), w * 0.8, a * 0.8], [th + sw * 0.45 + q, Y(0.4), w, a * 1.05 * k], [th + sw * 0.85 - q * 0.5, Y(0.62), w * 1.1 * g, a * 1.15], [th + sw * 1.05, Y(0.82), w * 1.15 * g, a * 1.2 * k], [th + sw * 0.95 + q * 1.4, y1, w * (end === 1 ? 1.3 : 0.8), end === 1 ? a * 1.1 : -0.003]]));
  });
  // short folds that start in the hollows and join the long ones
  [[108, 0.72, 0.4, 5], [139, 0.66, 0.2, 4], [168, 0.6, 0.18, -5], [198, 0.7, 0.24, 5], [229, 0.62, 0.2, -4]].forEach(([th, y0, y1, d], i) => f.push(R(at, [[th + 10, y0, 0.009, 0.003], [th + 11 + d * 0.4, (y0 * 2 + y1) / 3, 0.014, 0.011], [th + 11 + d, (y0 + y1 * 2) / 3, 0.015, 0.012], [th + 11 + d * 1.3, y1, 0.012, -0.003]])));
  // her right side as the photograph shows it: a heavy fold from the hip to the slab, its layers breaking one over the other
  const d = drawFrom(mass, 0, MUSEUM);
  const ff = [
    R(d, [[-0.15, 1.06, 0.014, 0.006], [-0.165, 0.94, 0.02, 0.012], [-0.186, 0.82, 0.024, 0.016], [-0.206, 0.7, 0.024, 0.018], [-0.2, 0.58, 0.02, 0.014], [-0.192, 0.5, 0.016, 0.008]]),
    R(d, [[-0.125, 1.0, 0.012, 0.005], [-0.135, 0.86, 0.016, 0.01], [-0.15, 0.74, 0.017, 0.012], [-0.155, 0.62, 0.016, 0.012], [-0.15, 0.5, 0.013, 0.006]]),
    R(d, [[-0.158, 0.5, 0.012, 0.006], [-0.17, 0.42, 0.014, 0.01], [-0.18, 0.34, 0.016, 0.013], [-0.196, 0.25, 0.018, 0.014], [-0.2, 0.15, 0.02, 0.014]]),
    R(d, [[-0.206, 0.48, 0.012, 0.006], [-0.21, 0.39, 0.013, 0.01], [-0.212, 0.29, 0.015, 0.012], [-0.225, 0.2, 0.016, 0.014], [-0.236, 0.13, 0.018, 0.012]]),
    // behind her left leg, turned up where it meets the slab
    R(d, [[0.15, 0.74, 0.014, 0.004], [0.155, 0.62, 0.014, 0.009], [0.168, 0.5, 0.016, 0.012], [0.172, 0.38, 0.016, 0.013], [0.16, 0.26, 0.015, 0.012], [0.15, 0.19, 0.014, 0.01]]),
    R(d, [[0.115, 0.64, 0.012, -0.002], [0.12, 0.5, 0.013, 0.008], [0.128, 0.38, 0.014, 0.011], [0.128, 0.26, 0.014, 0.011], [0.12, 0.17, 0.014, 0.01]]),
    R(d, [[0.092, 0.166, 0.012, 0.002], [0.125, 0.152, 0.015, 0.01], [0.16, 0.156, 0.016, 0.014], [0.185, 0.178, 0.013, 0.006]], { lift: 0.15 }),
  ];
  // the upper layer on her right side ends in a slanting hem and stands over the lower one
  const LAP = lineThrough([[-0.3, 0.41], [-0.24, 0.43], [-0.2, 0.452], [-0.165, 0.47], [-0.14, 0.488], [-0.1, 0.52], [0.1, 0.56]]);
  const lap = intersect(intersect(offset(mass, 0.0135), under((x, z) => LAP(viewU(x, z)) + 0.008 * Math.sin(z * 60), { above: true, steep: 0.7 }), 0.005), plane([-0.105, 0, 0], [1, 0, 0.4]), 0.012);
  // the hollow in front where the legs stand
  const legsRoom = column([[0.09, -0.04, 0.09, 0.165, 0.115], [0.3, -0.02, 0.085, 0.165, 0.11], [0.5, 0.005, 0.085, 0.165, 0.11], [0.62, 0.02, 0.095, 0.16, 0.105], [0.72, 0.03, 0.14, 0.12, 0.09]], { cap: 0.03 });
  const cloth = carve(drape(add(mass, [[lap, 0.003]]), [...f, ...ff], 0.3), [[legsRoom, 0.03]]);
  // folds of the cloth seen between the legs
  const g = drawFrom(cloth, 0, MUSEUM);
  return drape(cloth, [R(g, [[-0.03, 0.52, 0.012, 0.004], [-0.026, 0.38, 0.016, 0.012], [-0.04, 0.25, 0.018, 0.014], [-0.05, 0.13, 0.02, 0.013]]), R(g, [[0.0, 0.5, 0.01, 0.004], [0.006, 0.38, 0.013, 0.01], [-0.006, 0.26, 0.014, 0.012], [-0.012, 0.13, 0.016, 0.012]]),
    R(g, [[-0.062, 0.4, 0.008, 0.002], [-0.072, 0.3, 0.012, 0.009], [-0.088, 0.2, 0.013, 0.01], [-0.1, 0.13, 0.013, 0.008]])], 0.5);
}

/** Where the skirt is caught up at her right hip: a bunch of cloth, and two folds pulled from it across the back. */
function hipSwag() {
  const mass = column(FALL, { cap: 0.012 }), at = drawRound(mass, 0.006, 0.05, -0.01);
  return union(0.012, ellipsoid([-0.15, 0.985, -0.03], [0.036, 0.05, 0.05], M3.rotZ(20)), ellipsoid([-0.142, 1.035, -0.015], [0.03, 0.032, 0.042]), ellipsoid([-0.13, 1.045, 0.045], [0.032, 0.05, 0.045], M3.rotZ(12)),
    roll(at, [[-74, 0.985, 0.02, 0.02], [-96, 0.94, 0.022, 0.018], [-118, 0.88, 0.02, 0.014], [-140, 0.83, 0.012, 0.004]]), roll(at, [[-70, 0.955, 0.016, 0.018], [-88, 0.9, 0.018, 0.015], [-104, 0.83, 0.016, 0.012], [-118, 0.75, 0.01, 0.003]]));
}

/* The front of the skirt, lifted by her right hand: the panel under the hand and, over it, the pouch full of roses. */
const FRONT = union(0.05,
  ellipsoid([0.04, 1.04, 0.0], [0.19, 0.13, 0.142]),
  limb([[...J.hipR, 0.094], [...V.lerp(J.hipR, J.kneeR, 0.5), 0.09], [...V.lerp(J.hipR, J.kneeR, 0.88), 0.077], [...V.lerp(J.hipR, J.kneeR, 1.1), 0.072]]),
  limb([[-0.08, 1.0, 0.04, 0.06], [-0.105, 0.84, 0.052, 0.062], [-0.13, 0.68, 0.058, 0.06]]),                                        // the panel flares to her right
  limb([[...J.hipL, 0.096], [...V.lerp(J.hipL, J.kneeL, 0.5), 0.092], [...V.lerp(J.hipL, J.kneeL, 0.95), 0.075], [...V.lerp(J.hipL, J.kneeL, 1.35), 0.066]]));
const HEM = lineThrough([[-0.3, 0.8], [-0.2, 0.74], [-0.155, 0.715], [-0.125, 0.697], [-0.092, 0.686], [-0.06, 0.692], [-0.03, 0.676], [0.0, 0.67], [0.018, 0.672], [0.032, 0.66], [0.044, 0.625], [0.058, 0.57], [0.072, 0.541], [0.1, 0.533], [0.126, 0.52], [0.14, 0.495], [0.15, 0.475], [0.163, 0.5], [0.185, 0.6], [0.215, 0.69], [0.3, 0.8]]);

function panel() {
  const mass = offset(FRONT, 0.008), d = drawFrom(mass, 0, MUSEUM);
  const f = [
    // the fan from the grip: a turned edge, two broad planes with a soft ridge between them, the deep edge over the knee
    R(d, [[-0.102, 1.09, 0.011, 0.009], [-0.113, 0.96, 0.016, 0.014], [-0.128, 0.84, 0.019, 0.016], [-0.147, 0.71, 0.021, 0.016]], { lift: 0.2 }),
    R(d, [[-0.09, 1.09, 0.012, 0.007], [-0.084, 0.95, 0.024, 0.008], [-0.088, 0.82, 0.034, 0.007], [-0.094, 0.69, 0.04, 0.008]]),
    R(d, [[-0.074, 1.08, 0.01, 0.008], [-0.046, 0.95, 0.022, 0.012], [-0.026, 0.82, 0.03, 0.013], [-0.018, 0.67, 0.034, 0.011]]),
    R(d, [[-0.058, 1.075, 0.008, 0.004], [0.02, 0.94, 0.013, 0.014], [0.038, 0.84, 0.015, 0.017], [0.043, 0.72, 0.014, 0.018], [0.045, 0.62, 0.012, 0.015]], { lift: 0.25 }),
    // the lower tail between the knees and over the left one
    R(d, [[0.058, 0.98, 0.01, 0.004], [0.069, 0.87, 0.012, 0.012], [0.074, 0.76, 0.014, 0.018], [0.07, 0.65, 0.015, 0.021], [0.066, 0.53, 0.015, 0.02]], { lift: 0.25 }),
    R(d, [[0.108, 0.84, 0.012, -0.003], [0.116, 0.74, 0.018, 0.005], [0.12, 0.63, 0.02, 0.008], [0.116, 0.5, 0.02, 0.008]]),
    R(d, [[0.176, 0.8, 0.01, 0.001], [0.171, 0.71, 0.012, 0.005], [0.165, 0.63, 0.013, 0.008], [0.155, 0.55, 0.013, 0.01], [0.149, 0.46, 0.011, 0.008]]),
  ];
  const hem = under((x, z) => HEM(viewU(x, z)), { above: true, steep: 4 });
  const solid = intersect(intersect(drape(mass, f, 0.3), hem, 0.003), plane([0, 0, -0.02], [0, 0, -1]), 0.01);
  // hollow under the hem, so the edge has a thickness and a shadow
  const hollow = intersect(offset(mass, -0.007), under((x, z) => HEM(viewU(x, z)) + 0.05, { steep: 4 }), 0.01);
  return carve(solid, [[hollow, 0.004]]);
}

const EDGE = lineThrough([[-0.2, 1.3], [-0.1, 1.15], [-0.055, 1.078], [-0.02, 1.018], [0.02, 0.962], [0.055, 0.908], [0.08, 0.862], [0.1, 0.826], [0.14, 0.772], [0.172, 0.726], [0.186, 0.66], [0.2, 0.622], [0.235, 0.655], [0.265, 0.71], [0.285, 0.77], [0.3, 0.9]]);
/** the lower edge of the pouch: seen from the front it is EDGE; round her left hip it climbs to the swag behind */
const edgeAt = (x, z) => { const u = viewU(x, z); let t = (0.07 - z) / 0.19; t = u < 0.12 ? 0 : t < 0 ? 0 : t > 1 ? 1 : t; t *= Math.min(1, (u - 0.12) / 0.06); return EDGE(Math.min(u, 0.2)) * (1 - t) + 0.9 * t; };
const RIM = lineThrough([[-0.2, 1.16], [-0.09, 1.135], [-0.03, 1.1], [0.03, 1.062], [0.1, 1.036], [0.18, 1.016], [0.25, 0.99], [0.285, 0.955], [0.31, 0.92], [0.36, 0.86]]);
const rimAt = (x, z) => { const u = viewU(x, z); let t = (0.06 - z) / 0.12; t = u < 0.15 ? 0 : t < 0 ? 0 : t > 1 ? 1 : t; t *= Math.min(1, (u - 0.15) / 0.08); return Math.max(RIM(u), 1.0) * t + RIM(u) * (1 - t) + 0.045 * t; };
const POUCH = union(0.04, offset(FRONT, 0.012),
  ellipsoid([0.145, 0.955, 0.075], [0.133, 0.125, 0.105]),
  ellipsoid([0.168, 0.8, 0.047], [0.066, 0.16, 0.092]),
  ellipsoid([0.2, 0.975, -0.012], [0.08, 0.115, 0.11]),
  ellipsoid([0.05, 0.99, 0.1], [0.11, 0.09, 0.07], M3.rotZ(-32)));

function pouch() {
  const d = drawFrom(POUCH, 0, MUSEUM);
  const f = [
    // the turned rim, and the long edge that falls from the grip across the thighs
    R(d, [[-0.085, 1.12, 0.012, 0.01], [-0.03, 1.09, 0.012, 0.009], [0.03, 1.054, 0.01, 0.006], [0.1, 1.029, 0.009, 0.005], [0.18, 1.009, 0.009, 0.005], [0.245, 0.983, 0.009, 0.006], [0.28, 0.947, 0.009, 0.005]], { lift: 0.3 }),
    [roll(d, [[-0.07, 1.118, 0.013, 0.012], [-0.026, 1.066, 0.018, 0.015], [0.018, 1.008, 0.021, 0.016], [0.06, 0.95, 0.021, 0.016], [0.1, 0.886, 0.02, 0.016], [0.142, 0.826, 0.019, 0.015], [0.18, 0.77, 0.018, 0.014], [0.206, 0.712, 0.016, 0.012], [0.21, 0.655, 0.013, 0.009]], { lift: 0.12 }), 0.07],
  ];
  // the belly of the pouch is full and smooth; the weight of the roses draws a few soft swags in it. They start under the
  // hand, sag across the front and climb to her left hip, where the cloth is drawn up to the back: [u, y] of the photograph,
  // then [azimuth, y]
  const h = drawRound(POUCH, 0, 0.12, 0.0);
  const swag = (front, hip, seen = d, round = h, rise = 0) => roll(round, [...front.map(([u, y, w, a]) => { const p = seen(u, y); return [Math.atan2(p[0] - 0.12, p[2]) * 180 / Math.PI, y, w, a]; }), ...hip], { n: 26, rise });
  f.push(
    [swag([[0.0, 1.035, 0.01, -0.003], [0.03, 0.975, 0.015, 0.007], [0.075, 0.922, 0.018, 0.013], [0.132, 0.888, 0.02, 0.015]], [[72, 0.892, 0.021, 0.014], [90, 0.93, 0.02, 0.011], [106, 0.985, 0.017, 0.006], [120, 1.035, 0.012, -0.002]]), 0.09],
    [swag([[0.012, 0.99, 0.009, -0.003], [0.052, 0.915, 0.014, 0.008], [0.102, 0.855, 0.017, 0.014], [0.165, 0.822, 0.018, 0.015]], [[74, 0.83, 0.018, 0.013], [91, 0.876, 0.018, 0.008], [106, 0.94, 0.014, 0.006], [119, 1.0, 0.01, -0.002]]), 0.07],
    [swag([[0.03, 0.935, 0.008, -0.003], [0.07, 0.868, 0.012, 0.008], [0.115, 0.806, 0.015, 0.013], [0.168, 0.765, 0.016, 0.013]], [[73, 0.77, 0.017, 0.007], [89, 0.828, 0.015, 0.005], [104, 0.9, 0.012, 0.003], [117, 0.965, 0.009, -0.002]]), 0.06],
    R(h, [[62, 1.005, 0.012, 0.004], [80, 1.02, 0.014, 0.007], [96, 1.038, 0.015, 0.009], [112, 1.058, 0.014, 0.008], [126, 1.07, 0.012, 0.004]], { lift: 0.3 }));
  // one valley between them is cut into the finished relief and left crisp
  const relief = drape(POUCH, f, 0.36), dr = drawFrom(relief, 0, MUSEUM), hr = drawRound(relief, 0, 0.12, 0.0);
  const cuts = [
    swag([[0.03, 0.952, 0.003, 0.0022], [0.064, 0.895, 0.004, 0.0035], [0.11, 0.843, 0.005, 0.005], [0.166, 0.808, 0.0055, 0.006]], [[74, 0.816, 0.0055, 0.006], [91, 0.862, 0.005, 0.005], [105, 0.925, 0.004, 0.004], [116, 0.98, 0.003, 0.0022]], dr, hr, 0.014)];
  const region = all(under(edgeAt, { above: true, steep: 2 }), under(rimAt, { steep: 0.9 }), plane([0, 0, -0.09], [0, 0, -1]));
  const solid = intersect(carve(relief, cuts.map((c) => [c, 0.014])), region, 0.004);
  // undercut below the long edge
  const hollow = intersect(offset(POUCH, -0.008), under((x, z) => edgeAt(x, z) + 0.02, { steep: 2 }), 0.008);
  // the bunch of cloth in her fist
  const g = inHandR([0.004, 0.075, -0.03]);
  const knot = union(0.012, sphere(g, 0.024), cone(g, V.add(g, [0.03, -0.075, -0.015]), 0.02, 0.013), cone(g, V.add(g, [-0.012, -0.09, -0.018]), 0.018, 0.012));
  return add(carve(solid, [[hollow, 0.004]]), [[knot, 0.012]]);
}

/** The roses heaped in the pouch and the clasp of flowers on her left shoulder. */
function flowers() {
  const heapField = union(0.03, ellipsoid([0.145, 1.055, 0.062], [0.145, 0.052, 0.1]), ellipsoid([0.215, 1.04, 0.042], [0.076, 0.078, 0.092]));
  const at = drawFrom(heapField, 0, MUSEUM), e = 3e-3;
  const spot = (u, y) => {
    const p = at(u, y);
    if (!p) return null;
    const h = heapField, n = V.norm([h(p[0] + e, p[1], p[2]) - h(p[0] - e, p[1], p[2]), h(p[0], p[1] + e, p[2]) - h(p[0], p[1] - e, p[2]), h(p[0], p[1], p[2] + e) - h(p[0], p[1], p[2] - e)]);
    return { p, n };
  };
  const list = [];
  // [u, y, radius, drilled]: read off the photograph from left to right, then the ones that hang at her hip
  const big = [[0.045, 1.09, 0.017, 1], [0.082, 1.086, 0.023, 1], [0.128, 1.066, 0.02, 1], [0.118, 1.108, 0.018, 1], [0.19, 1.098, 0.029, 0], [0.198, 1.042, 0.024, 1], [0.155, 1.098, 0.018, 1], [0.236, 1.108, 0.021, 1], [0.243, 1.062, 0.022, 1], [0.282, 1.098, 0.027, 1],
    [0.29, 1.045, 0.02, 1], [0.285, 1.005, 0.022, 1], [0.29, 0.968, 0.018, 1], [0.16, 1.045, 0.017, 1]];
  big.forEach(([u, y, r, open], i) => { const q = spot(u, y); if (q) list.push(rose(V.mad(q.p, q.n, r * 0.4), q.n, r, 200 + i, open ? {} : { hole: 0.09, deep: 0.14, flat: 1 })); });
  // the rest are packed between these, big ones first, round to the side that is seen from her left
  const taken = big.map(([u, y, r]) => { const q = spot(u, y); return q && [...q.p, r]; }).filter(Boolean);
  const side = drawRound(heapField, 0, 0.15, 0.04);
  for (let i = 0; i < 700; i++) {
    const th = -75 + 235 * ((i * 0.618034) % 1), y = 1.0 + 0.12 * ((i * 0.754878) % 1), r = 0.0225 - 0.01 * Math.min(1, i / 420) + 0.002 * hash(i, 95), p = side(th, y);
    if (!p || taken.some((t) => Math.hypot(t[0] - p[0], t[1] - p[1], t[2] - p[2]) < (t[3] + r) * 0.76)) continue;
    taken.push([...p, r]);
    const n = V.norm([p[0] - 0.15 + (hash(i, 92) - 0.5) * 0.05, (p[1] - 1.02) * 1.3 + 0.02 + 0.06 * hash(i, 93), p[2] - 0.04]);
    list.push(hash(i, 96) < 0.2 ? floret(V.mad(p, n, r * 0.4), n, r * 0.95, 300 + i) : rose(V.mad(p, n, r * 0.35), n, r, 300 + i, hash(i, 97) < 0.35 ? { hole: 0.08, deep: 0.15, flat: 1.05 } : {}));
  }
  // the ones that spill over the edge at her hip and hang down the cloth, the last one a bud
  const over = drawFrom(POUCH, 0, MUSEUM);
  [[0.252, 1.006, 0.022, 1], [0.274, 0.978, 0.019, 1], [0.256, 0.966, 0.017, 1], [0.276, 0.944, 0.021, 0]].forEach(([u, y, r, open], i) => {
    const p = over(u, y);
    if (!p) return;
    const n = V.norm([p[0] - 0.13, 0.03 - 0.03 * i, p[2] - 0.0]);
    list.push(rose(V.mad(p, n, r * 0.45 + 0.012), open ? n : V.norm([n[0], -0.8, n[2]]), r, 231 + i, open ? {} : { hole: 0, deep: 0.12, flat: 1.3 }));
  });
  const heap = add(offset(heapField, -0.007), list.map((r) => [r, 0.002]));
  const cl = [[[0.09, 1.586, 0.078], [-0.1, 0.35, 0.95], 0.021], [[0.124, 1.622, 0.05], [0.15, 0.75, 0.65], 0.024], [[0.176, 1.6, 0.03], [0.6, 0.5, 0.62], 0.019], [[0.146, 1.583, 0.062], [0.35, 0.2, 0.9], 0.016], [[0.152, 1.545, 0.07], [0.3, -0.45, 0.85], 0.0155]];
  const clasp = union(0.002, ...cl.map(([c, n, r], i) => rose(c, V.norm(n), r, 320 + i, i === 4 ? { hole: 0, flat: 1.45, deep: 0.13 } : {})),
    leaf([0.108, 1.553, 0.078], [0.2, -1, 0.1], [0, 0.1, 1], 0.02, 0.009), leaf([0.172, 1.572, 0.048], [0.7, -0.7, 0.1], [0.3, 0.2, 1], 0.02, 0.009));
  return union(0, bounded(heap, [-0.03, 0.88, -0.08, 0.37, 1.18, 0.24]), clasp);
}

/** Head, hair and the wreath of roses in the frame of the head (see lib/face.js). */
export function headAndHairLocal() {
  const f = add(face({ width: 0.965, jaw: 1.06, cheek: 0.0075, smile: 0.002, mouth: 0.0215, lips: 0.72, open: 1, eyes: 1.14, socket: 0.95, chin: 0.0065, brow: 0.9, nose: 0.94 }), [[ear(1), 0.005], [ear(-1), 0.005]]);
  const capC = [0, 0.038, -0.018], capR = [0.0875, 0.1, 0.108];
  const out = (p) => V.norm([(p[0] - capC[0]) / capR[0] ** 2, (p[1] - capC[1]) / capR[1] ** 2, (p[2] - capC[2]) / capR[2] ** 2]);
  /** a point on the hair: azimuth from the face (degrees, + to her left), elevation, height over the cap */
  const on = (az, el, lift = 0) => {
    const a = az * Math.PI / 180, e = el * Math.PI / 180;
    const p = [capC[0] + Math.sin(a) * Math.cos(e) * capR[0], capC[1] + Math.sin(e) * capR[1], capC[2] + Math.cos(a) * Math.cos(e) * capR[2]];
    return V.mad(p, out(p), lift);
  };
  // the cap leaves the face free: a slanting cut over the forehead and in front of the ears
  const cap = intersect(ellipsoid(capC, capR), plane([0, 0.05, 0.062], [0, -0.62, 1]), 0.006);
  const locks = [];
  const L = (knots, r, o = {}) => locks.push(waveLock(knots.map(([az, el, lift, k]) => [...on(az, el, lift), r * k]), out, o));
  for (const s of [1, -1]) {
    // the front hair, combed back from the face in heavy waves over the ears to the nape
    L([[2 * s, 44, -0.002, 0.5], [16 * s, 41, 0.004, 0.95], [40 * s, 39, 0.007, 1], [70 * s, 38, 0.006, 1], [100 * s, 38, 0.002, 0.9]], 0.0135, { phase: 0.4, wave: 0.12 });
    L([[6 * s, 34, -0.003, 0.45], [23 * s, 30, 0.006, 1], [47 * s, 25, 0.011, 1.15], [76 * s, 20, 0.012, 1.15], [106 * s, 14, 0.004, 1], [136 * s, 2, 0.0, 0.8]], 0.0145, { phase: 1.3, wave: 0.2 });
    L([[20 * s, 25, -0.004, 0.45], [36 * s, 18, 0.004, 1], [57 * s, 10, 0.013, 1.2], [83 * s, 3, 0.016, 1.25], [110 * s, -6, 0.008, 1.1], [140 * s, -18, 0.0, 0.8]], 0.0145, { phase: 2.1, wave: 0.24 });
    L([[35 * s, 14, -0.006, 0.45], [49 * s, 5, 0.003, 1], [67 * s, -3, 0.014, 1.2], [90 * s, -10, 0.019, 1.25], [116 * s, -20, 0.01, 1.1], [144 * s, -32, 0.0, 0.8]], 0.0138, { phase: 0.2, wave: 0.26 });
    L([[100 * s, -22, -0.004, 0.6], [112 * s, -34, 0.002, 1.0], [130 * s, -42, 0.002, 1.0], [150 * s, -46, 0.0, 0.8]], 0.0125, { phase: 1.8, wave: 0.2 });     // behind the ear
  }
  // the crown and the back: waves running from the parting down to the knot on the nape
  for (let i = 0; i < 9; i++) {
    const az = 100 + i * 20, d = (180 - az) / 80, w = (hash(i, 71) - 0.5) * 8;
    L([[az * 0.55 + 81, 86, 0.0, 0.5], [180 - d * 95 + w, 62, 0.003, 0.95], [180 - d * 84 - w, 36, 0.004, 1.05], [180 - d * 66 + w, 8, 0.004, 1.05], [180 - d * 44, -20, 0.004, 1], [180 - d * 24, -40, 0.002, 0.8]], 0.0135, { phase: i * 1.7, wave: 0.2 });
  }
  for (let i = 0; i < 7; i++) {
    const az = -78 + i * 26;
    L([[az * 0.4, 88, 0.0, 0.5], [az * 0.8, 74, 0.002, 0.95], [az, 60, 0.002, 1], [az * 1.05, 48, 0.0, 0.7]], 0.0125, { phase: i, wave: 0.15 });
  }
  // the knot of hair low on the nape (the locks that fall from it on the shoulders are tresses())
  const knot = [];
  for (let i = 0; i < 5; i++) {
    const a = i * 72 * Math.PI / 180, c = [Math.cos(a) * 0.017, -0.034 + Math.sin(a) * 0.014, -0.113];
    knot.push(ellipsoid(c, [0.019, 0.013, 0.02], M3.rotZ(i * 72 + 60)));
  }
  locks.push(union(0.003, ...knot));

  // the wreath: big drilled roses round the head like a crown, closed ones hanging over the ears, florets and leaves between
  const fl = [];
  const big = [[5, 32, 0.035], [37, 32, 0.029], [67, 29, 0.033], [99, 34, 0.027], [131, 38, 0.029], [163, 40, 0.026], [-163, 40, 0.028], [-131, 38, 0.027], [-98, 34, 0.03], [-62, 30, 0.032], [-29, 34, 0.029]];
  big.forEach(([az, el, R], i) => { const c = on(az, el, R * 0.62), n = V.norm(V.add(out(c), [0, -0.1, 0])); fl.push(rose(c, n, R, 40 + i)); });
  [[88, 8, 0.028], [-84, 9, 0.031], [-96, -21, 0.029], [102, -20, 0.025], [22, 56, 0.022], [-46, 58, 0.022], [-12, 58, 0.021], [58, 55, 0.02], [84, 60, 0.02], [-104, 62, 0.019], [150, 63, 0.02], [-160, 62, 0.021], [20, 84, 0.019], [-150, 82, 0.018]].forEach(([az, el, R], i) => {
    const c = on(az, el, R * 0.6 + (el < 15 ? 0.012 : 0)); fl.push(rose(c, out(c), R, 60 + i, { hole: 0.13, flat: 0.95, deep: 0.15 }));
  });
  for (let i = 0; i < 22; i++) {
    const az = i * 360 / 22 + 8 * hash(i, 81), low = i % 2, c = on(az, low ? 31 + 4 * hash(i, 82) : 50 + 6 * hash(i, 82), 0.007);
    if (low && Math.abs(((az + 180) % 360) - 180) < 40) continue;                       // the forehead stays clear
    if (hash(i, 83) < 0.55) fl.push(floret(c, out(c), 0.0125, 90 + i));
    else { const t = V.norm(V.cross(out(c), [0, 1, 0])); fl.push(leaf(c, V.add(V.mul(t, hash(i, 84) > 0.5 ? 1 : -1), [0, low ? -0.5 : 0.5, 0]), out(c), 0.022, 0.0105)); }
  }
  const hair = add(cap, [...locks.map((l) => [l, 0.005]), ...fl.map((r) => [r, 0.002])]);
  return add(f, [[hair, 0.004]]);
}

/** Two long locks that fall from the knot: one behind her right shoulder, one behind the clasp on her left. */
function tresses() {
  const out = (p) => V.norm([(p[0] - 0.01) * 0.6, 0.35, p[2] + 0.02]);
  const root = headAt([0, -0.045, -0.108]);
  return union(0.002,
    waveLock([[...root, 0.016], [-0.056, 1.708, -0.092, 0.02], [-0.07, 1.658, -0.082, 0.0235], [-0.094, 1.61, -0.084, 0.024], [-0.106, 1.555, -0.099, 0.021], [-0.092, 1.5, -0.112, 0.015], [-0.076, 1.46, -0.113, 0.007]], out, { strands: 4, wind: 1.1, waves: 1.6, wave: 0.35, steps: 22 }),
    waveLock([[...headAt([0.03, -0.052, -0.1]), 0.015], [0.022, 1.715, -0.094, 0.018], [0.052, 1.678, -0.072, 0.02], [0.07, 1.65, -0.062, 0.021], [0.082, 1.622, -0.072, 0.021], [0.09, 1.575, -0.1, 0.018], [0.078, 1.52, -0.113, 0.008]], out, { strands: 3, wind: 1.3, waves: 1.4, wave: 0.35, phase: 1.1, steps: 20 }));
}

function headAndHair() { return move(scale(headAndHairLocal(), HEAD_S), HEAD_R, J.head); }

/** The whole figure. `params.parts` limits it to some parts while one of them is being worked on. */
export function build(params = {}) {
  const want = (name) => !params.parts || params.parts.includes(name);
  const parts = [];
  if (want('slab')) parts.push([slab(), 0.004]);
  if (want('back')) parts.push([handmade(skirtBack()), 0.004]);
  if (want('swag')) parts.push([hipSwag(), 0.008]);
  if (want('legs')) parts.push([add(legs(), [[feet(), 0.026]]), 0.005]);
  if (want('panel')) parts.push([handmade(panel(), 0.0006), 0.003]);
  if (want('shift')) parts.push([handmade(shift(), 0.0006), 0.006]);
  if (want('bust')) parts.push([bust(), 0.003]);
  if (want('head')) parts.push([headAndHair(), 0.02], [tresses(), 0.004]);
  if (want('pouch')) parts.push([handmade(pouch(), 0.0007), 0.003]);
  if (want('hands')) parts.push([hands(), 0.012]);
  if (want('flowers')) parts.push([flowers(), 0.003], [posy(), 0.003]);
  const [first, ...rest] = parts;
  return add(first[0], rest);
}

/** What `sculpt.mjs --views=` can show. */
export const VIEWS = {
  // the museum photograph: 799 x 1200, 1.82 mm per pixel, the statue axis at pixel column 360
  museum: { yaw: -16, pitch: 1, target: [0.069, 0.981, 0.02], span: 2.184, dist: 7, aspect: 799 / 1200 },
  front: { yaw: 0, target: [0.02, 1.0, 0], span: 2.15, dist: 7, aspect: 0.5 },
  left: { yaw: 90, target: [0.02, 1.0, 0], span: 2.15, dist: 7, aspect: 0.5 },
  right: { yaw: -90, target: [0.02, 1.0, 0], span: 2.15, dist: 7, aspect: 0.5 },
  back: { yaw: 180, target: [0.02, 1.0, 0], span: 2.15, dist: 7, aspect: 0.5 },
  threeL: { yaw: 40, target: [0.02, 1.0, 0], span: 2.15, dist: 7, aspect: 0.5 },
  garden: { yaw: 0, pitch: -9, target: [0.02, 1.02, 0], span: 2.2, dist: 5.5, aspect: 0.5 },
  head: { yaw: 32, pitch: -3, target: [0.02, 1.81, 0.02], span: 0.46, dist: 3, aspect: 1 },
  hf: { yaw: 32, pitch: 4, target: [0.03, 1.8, 0.03], span: 0.34, dist: 3, aspect: 0.85 },
  h3: { yaw: -8, pitch: 2, target: [0.03, 1.8, 0.03], span: 0.34, dist: 3, aspect: 0.85 },
  hp: { yaw: 122, pitch: 2, target: [0.03, 1.8, 0.03], span: 0.34, dist: 3, aspect: 0.85 },
  h3b: { yaw: 75, pitch: 2, target: [0.03, 1.8, 0.03], span: 0.34, dist: 3, aspect: 0.85 },
  headM: { yaw: -16, pitch: 0, target: [0.02, 1.81, 0.02], span: 0.46, dist: 3, aspect: 1 },
  headF: { yaw: 0, pitch: -3, target: [0.02, 1.81, 0.02], span: 0.46, dist: 3, aspect: 1 },
  headP: { yaw: 122, pitch: 0, target: [0.02, 1.81, 0.02], span: 0.46, dist: 3, aspect: 1 },
  headB: { yaw: -58, pitch: 0, target: [0.02, 1.81, 0.02], span: 0.46, dist: 3, aspect: 1 },
  bust: { yaw: -16, pitch: 0, target: [0.03, 1.6, 0.02], span: 0.75, dist: 4, aspect: 0.9 },
  torso: { yaw: -16, pitch: 0, target: [0.03, 1.35, 0.03], span: 1.2, dist: 5, aspect: 0.75 },
  bust3: { yaw: 30, pitch: -18, target: [0.05, 1.55, 0.02], span: 0.85, dist: 3, aspect: 0.75 },
  apron: { yaw: -16, pitch: 0, target: [0.06, 1.05, 0.05], span: 0.6, dist: 4, aspect: 1.2 },
  legs: { yaw: -16, pitch: 4, target: [0.02, 0.5, 0.05], span: 1.05, dist: 5, aspect: 0.75 },
  feet: { yaw: -16, pitch: 8, target: [0.0, 0.2, 0.05], span: 0.5, dist: 4, aspect: 1.4 },
  handR: { yaw: -16, pitch: 0, target: [-0.12, 1.12, 0.12], span: 0.3, dist: 3, aspect: 1 },
  handR2: { yaw: -65, pitch: 0, target: [-0.12, 1.12, 0.12], span: 0.3, dist: 3, aspect: 1 },
  handL: { yaw: -16, pitch: 0, target: [0.33, 1.49, 0.14], span: 0.3, dist: 3, aspect: 1 },
  handL2: { yaw: 40, pitch: -10, target: [0.33, 1.49, 0.14], span: 0.3, dist: 3, aspect: 1 },
  heap: { yaw: -16, pitch: 0, target: [0.15, 1.05, 0.1], span: 0.34, dist: 3, aspect: 1.2 },
  heapL: { yaw: 60, pitch: -5, target: [0.17, 1.05, 0.05], span: 0.34, dist: 3, aspect: 1.2 },
  hipR: { yaw: -85, pitch: 0, target: [-0.05, 0.95, 0.0], span: 0.6, dist: 4, aspect: 1 },
  hipL: { yaw: 70, pitch: 0, target: [0.1, 0.95, 0.0], span: 0.6, dist: 4, aspect: 1 },
  feetF: { yaw: 8, pitch: 4, target: [-0.03, 0.22, 0.08], span: 0.36, dist: 4, aspect: 1.4 },
};
