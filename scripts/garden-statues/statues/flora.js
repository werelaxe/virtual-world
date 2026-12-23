/**
 * Флора (ЛС-57, Г. Мейеринг, position 49 of the Summer Garden) as one implicit sculpt.
 *
 * Frame: metres, y up, the slab stands on y = 0 and is centred on the axis, she faces +z, her left is +x. Shaped by eye
 * against photographs of the original in the Russian Museum and of the copy in the garden; nothing is computed from them.
 * How to look at it and how to bake it: scripts/garden-statues/sculpt.mjs.
 */
import { V, M3, tube, sphere, ellipsoid, cone, box, union, add, carve, intersect, move, scale, plane, bounded, offset, displace, noise3, hash, castRay, smoothstep } from '../../horse-tamers/lib/sdf.js';
import { foot, limb, digit } from '../lib/anatomy.js';
import { ear } from '../lib/face.js';
import { wrap, net, mantle, fall } from '../lib/mantle.js';
import { photo } from '../lib/photo.js';
import { portrait } from '../lib/portrait.js';
import { waveLock, waved } from '../lib/hair.js';
import { rose, floret, leaf, ringFlower, bud, anemone } from '../lib/flowers.js';
import { drawFrom, drawRound, roll, column, under, all, lineThrough, relief, hollowed } from '../lib/cloth.js';

/** From the throat up the cells are half as wide (lib/cast.js). */
export const CLOSED = true;
export const FINE = 1.615;
/** Both eyes, the lips, the tip of the nose, her right hand, the breast, the band of the neckline and the fist with its posy are cast finer (lib/cast.js `closer`). */
export const CLOSE = [{ box: [0.006, 1.774, 0.05, 0.113, 1.816, 0.25], rounds: 2 }, { box: [0.043, 1.704, 0.05, 0.099, 1.7395, 0.25], rounds: 2 }, { box: [0.038, 1.735, 0.05, 0.116, 1.768, 0.25] },
  { box: [-0.19, 1.0, 0.06, -0.04, 1.13, 0.2] }, { box: [-0.1, 1.41, 0.05, -0.04, 1.48, 0.2] }, { box: [-0.22, 1.34, 0.02, 0.13, 1.45, 0.2] }, { box: [0.27, 1.38, 0.06, 0.42, 1.555, 0.23] }];
export const BOUNDS = [-0.36, -0.01, -0.31, 0.42, 2.03, 0.29];
const CLOSE_GAP = 0.0065;    // about twice the cell of the cast: narrower grooves get a round floor instead of teeth
const SLAB = 0.12;
const MUSEUM = -16;      // the azimuth of the museum photograph, the main record of the drapery: (u, y) below are its axes
const CAMERA = photo({ eye: [-1.86, 1.103, 6.748], yaw: MUSEUM, pitch: 1, focal: 7 / 0.00182, size: [799, 1200] });

/* The pose, read off the museum photograph (camera 16 degrees to her right) and the frontal garden view. */
const J = {
  kneeR: [-0.045, 0.605, 0.06], ankleR: [-0.132, 0.205, 0.035], hipR: [-0.05, 1.05, 0.0],
  kneeL: [0.08, 0.62, 0.05], ankleL: [0.028, 0.205, 0.008], hipL: [0.125, 1.07, -0.01],
  shR: [-0.148, 1.55, 0.0], elbowR: [-0.172, 1.315, -0.058], wristR: [-0.138, 1.186, 0.106],
  shL: [0.158, 1.562, -0.028], elbowL: [0.244, 1.35, -0.08], wristL: [0.296, 1.425, 0.1],
  head: [0.0095, 1.814, -0.002],
};
const HEAD_S = 1.02;                                          // the stand of the head from headFrom() of photo.js: 8 marks of the museum photograph, 2 px
const HEAD_R = M3.mul(M3.euler(39, -5, 0), M3.rotZ(4));      // turned to her left, almost in profile for the museum photograph, lifted a little
const headAt = (p) => V.add(J.head, M3.apply(HEAD_R, V.mul(p, HEAD_S)));

/** A point given as the museum photograph shows it: u metres to the right of the axis, height y, w metres towards the camera. */
const mus = (u, y, w) => { const a = MUSEUM * Math.PI / 180, c = Math.cos(a), n = Math.sin(a); return [c * u + n * w, y, c * w - n * u]; };

/* Thin Roman capitals: every stroke is [x0, y0, x1, y1, width at its start, width at its end] in heights of the letter. */
const STEM = 0.052, HAIR = 0.03, serif = (x, y) => [x - 0.13, y, x + 0.13, y, HAIR * 0.8, HAIR * 0.8];
const bow = (cx, cy, rx, ry, a0, a1, n) => Array.from({ length: n }, (_, i) => {
  const p = (t) => { const a = (a0 + (a1 - a0) * t) * Math.PI / 180; return [cx + rx * Math.cos(a), cy + ry * Math.sin(a), HAIR + (STEM - HAIR) * Math.abs(Math.cos(a + 0.35)) ** 1.5]; };
  const [x0, y0, w0] = p(i / n), [x1, y1, w1] = p((i + 1) / n);
  return [x0, y0, x1, y1, w0, w1];
});
const LETTERS = {
  F: [[0.13, 0, 0.13, 1, STEM, STEM], serif(0.13, 0), [0, 1, 0.74, 1, HAIR, HAIR], [0.74, 1.01, 0.7, 0.84, HAIR, HAIR * 0.7], [0.13, 0.52, 0.54, 0.52, HAIR, HAIR], [0.54, 0.61, 0.54, 0.43, HAIR * 0.7, HAIR * 0.7]],
  L: [[0.13, 0, 0.13, 1, STEM, STEM], serif(0.13, 1), [0, 0, 0.7, 0, HAIR, HAIR], [0.7, -0.01, 0.76, 0.18, HAIR, HAIR * 0.7]],
  O: bow(0.49, 0.5, 0.49, 0.5, 0, 360, 26),
  R: [[0.13, 0, 0.13, 1, STEM, STEM], serif(0.13, 0), [0, 1, 0.36, 1, HAIR, HAIR], ...bow(0.36, 0.745, 0.27, 0.255, 90, -90, 12), [0.36, 0.49, 0.13, 0.49, HAIR, HAIR], [0.36, 0.49, 0.8, 0, STEM * 0.9, STEM], [0.8, 0, 0.92, 0.0, HAIR, HAIR * 0.6]],
  A: [[0.45, 1.03, 0.08, 0, HAIR, HAIR], [0.43, 1.03, 0.84, 0, STEM * 0.9, STEM], serif(0.08, 0), serif(0.84, 0), [0.2, 0.34, 0.7, 0.34, HAIR, HAIR]],
};

/** A word cut with a chisel into a vertical face at z: grooves of V section, `starts` = where every letter begins (heights). */
function inscription(text, starts, cx, y0, z, h) {
  const D = 0.0034, S = [], end = starts[starts.length - 1] + 0.95, x0 = cx - end * h / 2;
  [...text].forEach((ch, i) => { for (const q of LETTERS[ch]) S.push([x0 + (starts[i] + q[0]) * h, y0 + q[1] * h, x0 + (starts[i] + q[2]) * h, y0 + q[3] * h, q[4] * h, q[5] * h]); });
  const f = (x, y, zz) => {
    const q = z - zz;                                                              // depth under the face
    let best = Infinity;
    for (const [ax, ay, bx, by, w0, w1] of S) {
      const dx = bx - ax, dy = by - ay;
      let t = ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy);
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const w = w0 + (w1 - w0) * t, d = (Math.hypot(x - ax - t * dx, y - ay - t * dy) / w + q / D - 1) / Math.hypot(1 / w, 1 / D);
      if (d < best) best = d;
    }
    return best;
  };
  f.b = [x0 - 0.01, y0 - 0.008, z - D - 0.002, x0 + end * h + 0.01, y0 + h * 1.1 + 0.006, z + 0.03];
  f.slack = 0;
  return f;
}

/** The slab: a low square of marble, wider in front of the toes than behind the skirt. */
const SLAB_LOW = 0.038, SLAB_Z = 0.014;
function slab() {
  const half = 0.235, front = SLAB_Z + half;
  const block = box([0, (SLAB + SLAB_LOW) / 2, SLAB_Z], [half, (SLAB - SLAB_LOW) / 2, half], 0.005);
  // worn: the faces are not quite true, the edges are chipped
  const chips = [];
  for (let i = 0; i < 26; i++) {
    const side = i % 4, t = (hash(i, 101) * 2 - 1) * half, top = hash(i, 102) > 0.45, r = 0.004 + 0.009 * hash(i, 103) ** 2, p = side === 0 ? [t, 0, half] : side === 1 ? [half, 0, t] : side === 2 ? [t, 0, -half] : [-half, 0, t];
    chips.push([ellipsoid([p[0] * 1.012, top ? SLAB + r * 0.35 : SLAB_LOW - r * 0.2, SLAB_Z + p[2] * 1.012], [r * (0.8 + hash(i, 104)), r * 0.75, r * (0.8 + hash(i, 105))]), 0.002]);
  }
  const worn = displace(block, (x, y, z) => 0.0009 * noise3(x * 14, y * 14, z * 14) + 0.00025 * noise3(x * 90, y * 90, z * 90), 0.0018, 0.012);
  return carve(worn, [...chips, [inscription('FLORA', [0, 1.42, 2.5, 3.83, 5.0], 0.0, SLAB_LOW + 0.02, front + 0.0004, 0.0445), 0.0005]]);
}

/* ------------------------------------------------------------------------------------------------ the nude */

/** Chest, shoulders, neck and arms: broad soft forms that run into each other. */
function bust() {
  const chest = column([[1.2, 0.03, 0.0, 0.12, 0.09], [1.32, 0.025, 0.0, 0.125, 0.098], [1.42, 0.015, 0.0, 0.135, 0.102], [1.5, 0.008, -0.006, 0.143, 0.098], [1.56, 0.004, -0.014, 0.134, 0.083], [1.6, 0.002, -0.02, 0.1, 0.066], [1.635, 0.0, -0.022, 0.04, 0.036]], { cap: 0.03 });
  const nape = limb([[0.0, 1.58, -0.03, 0.066], [0.008, 1.66, -0.024, 0.0625], [0.013, 1.72, -0.012, 0.0595], [...headAt([0, -0.045, -0.02]), 0.058]]);
  const slope = (sh, s) => limb([[0.03 * s, 1.6 + (s < 0 ? 0.006 : 0), -0.03, 0.044], [0.085 * s, 1.589 + (s < 0 ? 0.007 : 0), -0.024, 0.046], [sh[0] * 0.98, sh[1] + (s < 0 ? -0.007 : 0.006), sh[2], 0.0525]]);           // the bare shoulder falls away from the neck
  // the breast is broad and low: a flattened dome that rests on the band, with a clear fold towards the arm
  const breastR = union(0.035, ellipsoid(mus(-0.022, 1.482, 0.09), [0.06, 0.055, 0.047], M3.rotY(MUSEUM - 5)), ellipsoid(mus(-0.018, 1.535, 0.062), [0.062, 0.06, 0.033], M3.rotY(MUSEUM)));
  const breastL = union(0.03, ellipsoid([0.074, 1.516, 0.042], [0.06, 0.068, 0.044], M3.rotY(14)), ellipsoid([0.074, 1.496, 0.063], [0.05, 0.048, 0.04], M3.rotY(14)));
  const torso = add(chest, [[nape, 0.04], [slope(J.shR, -1), 0.04], [slope(J.shL, 1), 0.04], [breastR, 0.034], [breastL, 0.032],
    // the collar bones, just felt, and the muscles that turn the head
    [limb([[-0.012, 1.612, 0.036, 0.008], [-0.06, 1.617, 0.034, 0.0075], [-0.115, 1.6, 0.014, 0.01]]), 0.026],
    [limb([[0.022, 1.614, 0.034, 0.008], [0.07, 1.62, 0.026, 0.0075], [0.12, 1.608, 0.004, 0.01]]), 0.026],
    [limb([[...headAt([-0.05, -0.05, -0.014]), 0.012], [-0.012, 1.69, 0.024, 0.013], [0.002, 1.625, 0.032, 0.01]]), 0.022]]);
  const armR = limb([[...V.add(J.shR, [0.014, -0.008, 0]), 0.0545], [...V.add(V.lerp(J.shR, J.elbowR, 0.35), [0, 0, 0.006]), 0.0535], [...V.lerp(J.shR, J.elbowR, 0.7), 0.049], [...V.add(J.elbowR, [0, 0, -0.002]), 0.047], [...V.lerp(J.elbowR, J.wristR, 0.3), 0.0485], [...V.lerp(J.elbowR, J.wristR, 0.68), 0.0395], [...J.wristR, 0.031], [...mus(-0.095, 1.172, 0.13), 0.012]]);
  const armL = limb([[...V.add(J.shL, [-0.012, 0.002, 0]), 0.056], [...V.add(V.lerp(J.shL, J.elbowL, 0.4), [0, 0, 0.004]), 0.0525], [...V.lerp(J.shL, J.elbowL, 0.75), 0.0485], [...J.elbowL, 0.046], [...V.lerp(J.elbowL, J.wristL, 0.3), 0.0475], [...V.lerp(J.elbowL, J.wristL, 0.7), 0.039], [...J.wristL, 0.0305], [...inHandL([0, 0.035, -0.002]), 0.021]]);
  const body = add(torso, [[armR, 0.045], [armL, 0.045]]), d = drawFrom(body, 0, MUSEUM);
  return relief(body, [
    { draw: d, sharp: 0.1, life: 0, knots: [[-0.11, 1.565, 0.014, 0.018, -0.001], [-0.104, 1.525, 0.014, 0.022, -0.004], [-0.1, 1.48, 0.013, 0.022, -0.006], [-0.098, 1.43, 0.013, 0.02, -0.006]] },          // between breast and arm
    { draw: d, sharp: 0, life: 0, knots: [[0.034, 1.55, 0.026, 0.024, -0.0002], [0.042, 1.5, 0.028, 0.024, -0.0012], [0.042, 1.45, 0.026, 0.022, -0.0016]] },
    // the nipple, worn by the weather: a low disc and a bud on it
    { draw: d, sharp: 0.1, life: 0, knots: [[-0.036, 1.4805, 0.0135, 0.0135, 0.0009], [-0.0355, 1.481, 0.0135, 0.0135, 0.0009]] }, { draw: d, sharp: 0.3, life: 0, knots: [[-0.036, 1.4805, 0.0068, 0.0068, 0.0019], [-0.0355, 1.481, 0.0068, 0.0068, 0.0019]] }]);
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
// left hand: the palm to the viewer, the fingers coming round the stems from behind, thumb uppermost
const HAND_L = (() => { const x = V.norm([-0.32, 0.93, 0.12]), y = orth([0.86, 0.36, 0.34], x); return M3.fromAxes(x, y, V.cross(x, y)); })();
const inHandL = (p) => V.add(J.wristL, M3.apply(HAND_L, p));

/** The right hand, drawn from the photograph: the wrist bent, long fingers hanging over the cloth that is pinched between them. */
function handRight() {
  const m = (u, y, w, r) => [...mus(u, y, w), r];
  const finger = (list, tip) => digit(list.map(([u, y, w]) => mus(u, y, w)), list.map((q) => q[3]), { out: V.norm([-0.35, 0.15, 1]), nail: tip, bony: 0.15 });
  const back = union(0.02,
    limb([[...J.wristR, 0.031], m(-0.096, 1.163, 0.138, 0.0265)]),
    ellipsoid(mus(-0.092, 1.16, 0.139), [0.042, 0.032, 0.022], M3.mul(M3.rotY(MUSEUM), M3.mul(M3.rotZ(14), M3.rotX(24)))),
    limb([m(-0.127, 1.17, 0.124, 0.02), m(-0.128, 1.15, 0.132, 0.015)]),
    limb([m(-0.075, 1.188, 0.13, 0.018), m(-0.056, 1.165, 0.14, 0.014)]));
  return add(back, [
    [finger([[-0.135, 1.155, 0.131, 0.0108], [-0.137, 1.127, 0.146, 0.0088], [-0.133, 1.105, 0.148, 0.0078], [-0.128, 1.091, 0.144, 0.0066]], true), 0.007],         // the little finger
    [finger([[-0.118, 1.155, 0.142, 0.0118], [-0.1205, 1.116, 0.161, 0.0098], [-0.1175, 1.091, 0.163, 0.0086], [-0.1135, 1.074, 0.158, 0.0071]], true), 0.007],         // the ring finger, half hidden by it
    [finger([[-0.0975, 1.157, 0.15, 0.0128], [-0.0985, 1.108, 0.1755, 0.0109], [-0.098, 1.074, 0.18, 0.0095], [-0.0975, 1.052, 0.177, 0.0075]], true), 0.008],          // the middle one
    [finger([[-0.0765, 1.162, 0.15, 0.0128], [-0.0625, 1.121, 0.1755, 0.0108], [-0.055, 1.094, 0.18, 0.0096], [-0.0515, 1.077, 0.177, 0.0079]], true), 0.008],          // the first
    [limb([[...mus(-0.07, 1.19, 0.118), 0.016], [...mus(-0.045, 1.155, 0.118), 0.0135], [...mus(-0.03, 1.12, 0.122), 0.0115], [...mus(-0.026, 1.095, 0.126), 0.009]]), 0.01],   // the thumb behind the cloth
    // the tendons of the back of the hand
    [limb([m(-0.1, 1.186, 0.157, 0.003), m(-0.0985, 1.165, 0.1615, 0.0035)]), 0.012],
    [limb([m(-0.086, 1.188, 0.157, 0.003), m(-0.08, 1.17, 0.1615, 0.0035)]), 0.012],
  ]);
}

const HELD = inHandL([0.0, 0.085, -0.03]);                    // the middle of the stems in the left fist
/** A point of the left hand and its posy: the pixel of the museum photograph, and the metres it lies in front of the stems. */
const held = (x, y, e) => { const { o, d } = CAMERA.ray(x, y), t = V.dot(V.sub(HELD, o), CAMERA.dir) / V.dot(d, CAMERA.dir); return V.mad(V.mad(o, d, t), CAMERA.dir, e); };

/** The left hand round the stems, drawn through the photograph: we look into the palm, the fingers come round from behind and end on it, the thumb goes up under the roses. */
function handLeft() {
  const l = (...list) => limb(list.map(([x, y, e, r]) => [...held(x, y, e), r]));
  const finger = (...list) => digit(list.map(([x, y, e]) => held(x, y, e)), list.map((q) => q[3]), { out: V.mul(CAMERA.dir, -1), bony: 0.3 });
  const palm = union(0.018,
    l([531, 357, 0.0, 0.0285], [539, 350, 0.0, 0.028], [548, 341, -0.006, 0.026]),
    l([537, 346, 0.004, 0.022], [543, 335, 0.009, 0.0205], [547, 325, 0.008, 0.016]),                 // the ball of the thumb
    l([539, 359, 0.002, 0.021], [551, 354, 0.005, 0.021], [562, 348, 0.002, 0.0165]),                 // the heel
    l([548, 338, -0.02, 0.018], [565, 312, -0.033, 0.0115]), l([548, 341, -0.02, 0.018], [569, 323, -0.034, 0.012]), l([549, 345, -0.02, 0.018], [571, 335, -0.033, 0.0115]), l([550, 350, -0.018, 0.017], [571, 346, -0.03, 0.0105]));   // the back of the hand, to the four knuckles
  return add(palm, [
    [finger([565, 312, -0.033, 0.0112], [577, 314, 0.001, 0.0104], [567, 320, 0.0225, 0.0098], [557, 326.5, 0.022, 0.0086]), 0.002],
    [finger([569, 323, -0.034, 0.0116], [582.5, 326, 0.002, 0.011], [573.5, 331, 0.0235, 0.0104], [564, 335, 0.021, 0.009]), 0.002],
    [finger([571, 335, -0.033, 0.0112], [585.5, 338, 0.001, 0.0106], [577.5, 341.5, 0.0215, 0.0102], [569.5, 343.5, 0.02, 0.009]), 0.002],
    [finger([571, 346, -0.03, 0.0098], [582.5, 347, -0.004, 0.0088], [575, 347.5, 0.0115, 0.0079], [568.5, 347.5, 0.008, 0.0066]), 0.002],
    [digit([held(541, 331, 0.004), held(548, 318.5, 0.016), held(558, 312.5, 0.023), held(566, 309.5, 0.025)], [0.0135, 0.0112, 0.0104, 0.0082], { out: held(541, 300, 0.05).map((v, k) => v - held(552, 318, 0.0)[k]), bony: 0.3 }), 0.006],
  ]);
}

function hands() {
  return union(0, handRight(), handLeft());
}

/** The posy in her left hand: a tight bunch of small roses over the fist, the cut stems below it. */
function posy() {
  const top = held(561, 303, -0.002), foot = held(587.5, 362, 0.003), up = V.norm(V.sub(top, foot)), side = V.norm(V.cross(up, CAMERA.dir));
  const stem = intersect(cone(foot, top, 0.0122, 0.0112), plane(V.mad(foot, up, 0.001), V.mul(up, -1)), 0.002);
  // the roses: the pixel of the eye, the depth, the radius, the way it looks (right, up, to the camera), the drilled heart; one is wide open to the viewer
  const list = [[550, 292.5, 0.024, 0.0265, [-0.12, 0.0, 1], 0.12], [565.5, 283.5, 0.016, 0.0285, [0.35, 0.55, 0.75], 0.1], [547, 280, 0.0, 0.024, [-0.4, 0.75, 0.5], 0.12], [569.5, 294.5, 0.023, 0.0205, [0.2, -0.05, 1], 0.1], [579, 287, 0.0, 0.0215, [0.85, 0.3, 0.45], 0.14], [574.5, 302, 0.011, 0.019, [0.55, -0.35, 0.8], 0.1],
    [556, 281, -0.026, 0.027, [-0.3, 0.6, -0.8], 0.14], [572, 290, -0.028, 0.026, [0.5, 0.3, -0.9], 0.12], [555, 297, -0.024, 0.024, [-0.6, -0.1, -0.8], 0.12]];
  const rose3 = list.map(([x, y, e, R, [a, b, c], hole], i) => rose(held(x, y, e), V.norm(V.add(V.mul(V.norm([CAMERA.dir[2], 0, -CAMERA.dir[0]]), a), V.add([0, b, 0], V.mul(CAMERA.dir, c)))), R, 90 + i, { deep: 0.17, step: 0.62, hole }));
  const sepal = leaf(held(538.5, 305, 0.012), V.sub(held(537.5, 311, 0.012), held(541, 298, 0.012)), V.norm(V.sub(held(536, 303, 0.05), held(541, 305, 0.0))), 0.026, 0.013);      // one leaf hangs out beside the thumb
  // the ends of the stems are scored
  const grooves = [];
  for (let k = -2; k <= 2; k++) grooves.push([cone(V.add(foot, V.add(V.mul(side, k * 0.0048), V.mul(CAMERA.dir, 0.0125))), V.add(V.mad(foot, up, 0.02), V.add(V.mul(side, k * 0.0048), V.mul(CAMERA.dir, 0.0125))), 0.0012), 0.001]);
  return add(carve(stem, grooves), [[sphere(held(561, 292, -0.004), 0.031), 0.006], [sepal, 0.002], ...rose3.map((f) => [f, 0.002])]);
}

/* ------------------------------------------------------------------------------------------------ cloth */

const A = MUSEUM * Math.PI / 180;
const viewU = (x, z) => Math.cos(A) * x - Math.sin(A) * z;
/** The surface as the chisel left it: a slight unevenness that keeps large planes from looking moulded. */
const handmade = (f, amp = 1) => displace(f, (x, y, z) => amp * (0.0009 * noise3(x * 13, y * 9, z * 13) + 0.00022 * noise3(x * 47 + 7, y * 40, z * 47)), amp * 0.0012, 0.009);
/** rolls joined to a mass, each with the join radius that its size asks for */
const drape = (mass, list, kk = 0.45) => add(mass, list.filter(Boolean).map(([f, k]) => [f, k * kk]));
const R = (draw, knots, o) => { const f = roll(draw, knots, o); return f && [f, Math.max(...knots.map((q) => q[2]))]; };

const BELL_R = [[1.105, -0.19, -0.07, 0.05, 0.055], [1.14, -0.186, -0.066, 0.07, 0.082], [1.2, -0.183, -0.056, 0.08, 0.1], [1.28, -0.18, -0.042, 0.08, 0.102], [1.36, -0.178, -0.026, 0.077, 0.092], [1.44, -0.166, -0.01, 0.066, 0.077], [1.5, -0.156, -0.002, 0.0585, 0.065], [1.56, -0.148, 0.0, 0.055, 0.058]];
const BELL_L = [[1.19, 0.262, -0.088, 0.032, 0.045], [1.22, 0.259, -0.084, 0.05, 0.068], [1.28, 0.252, -0.074, 0.066, 0.088], [1.35, 0.24, -0.06, 0.073, 0.095], [1.42, 0.22, -0.046, 0.072, 0.087], [1.49, 0.192, -0.034, 0.068, 0.076], [1.55, 0.166, -0.028, 0.063, 0.066], [1.59, 0.15, -0.026, 0.05, 0.05]];

/* The shift: a loose column of thin cloth from the neckline to the hips. */
const NECK = lineThrough([[-0.3, 1.6], [-0.213, 1.545], [-0.2, 1.51], [-0.174, 1.464], [-0.119, 1.428], [-0.055, 1.413], [0.008, 1.42], [0.054, 1.446], [0.081, 1.491], [0.095, 1.546], [0.104, 1.6], [0.12, 1.7], [0.3, 1.8]]);
const NAPE = lineThrough([[-0.3, 1.55], [-0.2, 1.53], [-0.1, 1.505], [0.0, 1.52], [0.08, 1.56], [0.13, 1.64], [0.17, 1.75], [0.3, 1.8]]);
const neckline = (x, z) => { let t = (z + 0.045) / 0.05; t = t < 0 ? 0 : t > 1 ? 1 : t; t = t * t * (3 - 2 * t); return NAPE(x) + (NECK(viewU(x, z)) - NAPE(x)) * t; };

/** The hull of a sheet behind her: it stands off the clay by half the deepest fold (a lap goes as far in as out), and comes back to it at the sides. */
const behind = (mass, out, z0, z1) => { const f = (x, y, z) => { let t = (z0 - z) / (z0 - z1); t = t < 0 ? 0 : t > 1 ? 1 : t; return mass(x, y, z) - out * t * t * (3 - 2 * t); }; f.b = mass.b.map((v, i) => v + (i < 3 ? -out : out)); return f; };

/** A line on a sheet that goes round the back: `[degrees, height]` from the top down, 180 = the middle of the back. */
const T = (...points) => points.map(([t, y]) => ({ t, y }));
/** A soft roll on one of the broad planes between two laps, so that no plane is a board. */
const roll2 = (points, h, w) => ({ ridge: T(...points), h: h.map((v) => v * 0.001), w: w * 0.001, ends: [0.02, 0.02] });
const lapped = (points, h, up, o = {}) => ({ lap: T(...points), h: h.map((v) => v * 0.001), up, ends: [0, 0], ...o });

/** A line on a sheet drawn in pixels of the museum photograph (CAMERA): heights in millimetres, `up` the side of the upper layer in the picture. */
const px = (points, h, up, o = {}) => ({ lap: points, h: h.map((v) => v * 0.001), up, ends: [0.012, 0.012], ...o });
const cleft = (points, h, w, o = {}) => ({ dart: points, h: h.map((v) => v * 0.001), w: w * 0.001, ends: [0.004, 0.02], ...o });
const swell = (points, h, w, o = {}) => ({ ridge: points, h: h.map((v) => v * 0.001), w: w * 0.001, ends: [0.02, 0.02], ...o });

/* What the shift hangs on. */
const SHIFT = union(0.03, column([[0.84, 0.06, -0.034, 0.224, 0.156], [0.92, 0.065, -0.026, 0.222, 0.162], [1.0, 0.075, -0.014, 0.214, 0.163], [1.08, 0.09, 0.0, 0.196, 0.158], [1.16, 0.09, 0.01, 0.178, 0.148], [1.24, 0.072, 0.014, 0.158, 0.133], [1.32, 0.052, 0.011, 0.144, 0.12], [1.4, 0.038, 0.008, 0.144, 0.117], [1.46, 0.03, 0.006, 0.148, 0.114], [1.53, 0.02, -0.006, 0.15, 0.1], [1.59, 0.02, -0.018, 0.13, 0.078], [1.64, 0.03, -0.024, 0.09, 0.055]], { cap: 0.02 }),
    ellipsoid([0.078, 1.485, 0.062], [0.066, 0.075, 0.052], M3.rotY(14)),                                         // her left breast under the cloth
    limb([[0.07, 1.6, -0.026, 0.052], [0.115, 1.594, -0.028, 0.0575], [0.16, 1.57, -0.03, 0.062]]),                                     // her left shoulder
    ellipsoid([0.1, 1.15, 0.066], [0.12, 0.11, 0.09]));                                                       // the belly and the hip she stands on

/**
 * The shift: one sheet all round her, from the band under the bare breast to the loose hem behind. In front it is read from the museum
 * photograph: three pipes beside her right arm, fine short pleats under the band, a belly that is nearly bare of folds, and the long folds
 * that leave the clasp, part over the breast and close up again on the hip. No photograph shows the back; there the folds follow the weight:
 * they leave the band and the shoulder blades, are drawn across to the hip that bears her and stand open at the hem.
 */
function shiftSheet() {
  const R1 = [1, 0], L1 = [-1, 0], pleats = [];
  // the fine pleats under the band, each with its own length; they die out on the belly
  [[338, 58], [344, 34], [350, 74], [356, 46], [362, 30], [367, 52], [373, 26], [379, 40], [384, 22], [390, 30], [396, 18]].forEach(([x, len], i) => {
    const y = 362 - Math.max(0, x - 352) * 0.42, lean = (hash(i, 21) - 0.4) * 5;
    pleats.push(cleft([[x, y], [x + lean * 0.3, y + len * 0.35], [x + lean * 0.7, y + len * 0.7], [x + lean, y + len]], [4 + hash(i, 22), 4.4, 3, 0], 5.6 + 2 * hash(i, 23), { ends: [0, 0.03] }));
  });
  return mantle(wrap(behind(offset(SHIFT, 0.004), 0.011, 0.03, -0.04), { axis: [[0.035, 1.6, 0.0], [0.05, 1.3, 0.005], [0.06, 0.84, -0.03]], reach: 0.4, cell: 0.006, soft: 5 }), {
    name: 'shift', photo: CAMERA, against: offset(SHIFT, -0.012), clear: 0.001, step: 0.0023, rounds: 1, sleek: 8, spread: 0.06, belly: 0.16, close: 0.005,
    top: [[298, 357], [320, 360], [345, 360], [370, 353], [390, 342], [402, 325], [408, 300], [412, 276], [420, 262], ...T([62, 1.6], [80, 1.585], [100, 1.57], [120, 1.545], [150, 1.525], [180, 1.505], [212, 1.495], [240, 1.47], [270, 1.44], [295, 1.42])],
    bottom: T([0, 0.985], [40, 0.985], [74, 0.955], [88, 0.925], [101, 0.905], [109, 0.925], [124, 0.9], [131, 0.878], [140, 0.905], [156, 0.893], [163, 0.868], [172, 0.898], [190, 0.905], [203, 0.888], [212, 0.912], [230, 0.925], [242, 0.955], [254, 1.005], [266, 1.045], [284, 1.06], [320, 1.04], [342, 1.0]),
    lines: [
      // the pipes beside her right arm, drawn down to the hand
      px([[331, 361], [332, 400], [333, 440], [332, 475], [326, 505]], [5, 9, 11, 10, 6], L1, { ends: [0, 0.02] }), px([[321, 362], [323, 400], [323, 440], [320, 480]], [4, 6, 7, 5], L1, { ends: [0, 0.03], over: 0.004 }),
      px([[312, 361], [313, 400], [312, 440], [309, 478]], [4, 8, 8, 6], R1, { ends: [0, 0.03], over: 0.005 }), px([[303, 362], [306, 400], [306, 440], [302, 470]], [3, 9, 9, 5], R1, { ends: [0, 0.03], over: 0.005 }),
      ...pleats,
      // from the clasp over her left breast and round the belly to the hip
      px([[402, 330], [404, 358], [410, 384], [419, 406], [432, 428], [446, 452], [454, 480]], [3, 5, 5, 4.5, 4, 3, 0], [1, -0.4], { ends: [0, 0.03], over: 0.003 }),
      px([[416, 278], [416, 318], [417, 355], [422, 385], [431, 408], [444, 432], [457, 458], [465, 490], [469, 525]], [2, 5, 6, 5, 5, 5, 6, 6, 5], L1, { ends: [0, 0], over: 0.003 }),
      px([[428, 280], [434, 318], [436, 355], [439, 385], [448, 412], [462, 436], [474, 462], [480, 492], [482, 528]], [2, 4, 5, 5, 4, 4, 6, 7, 6], R1, { ends: [0, 0], over: 0.003 }),
      px([[440, 290], [447, 330], [447, 365], [451, 393], [462, 417], [476, 441], [487, 469], [492, 500], [494, 530]], [2, 5, 6, 5, 4, 5, 6, 7, 6], L1, { ends: [0, 0], over: 0.003 }),
      px([[462, 402], [476, 426], [490, 452], [499, 485], [504, 522]], [0, 5, 6, 6, 5], R1, { ends: [0, 0], over: 0.003 }),
      swell([[425, 290], [426, 330], [428, 365], [434, 395]], [2, 4, 4, 0], 16), swell([[371, 455], [376, 485], [386, 515]], [0, 2.4, 3], 24), swell([[412, 470], [420, 500], [428, 530]], [0, 2.5, 3], 22), cleft([[396, 470], [401, 496], [408, 522]], [0, 2, 3], 14, { ends: [0.02, 0] }), cleft([[350, 470], [354, 495], [360, 520]], [0, 3, 4], 12, { ends: [0.02, 0] }),
      // her left side, under the raised arm, and the back
      lapped([[77, 1.5], [76, 1.38], [70, 1.25], [66, 1.1], [68, 1.0]], [0, 6, 8, 9, 9], R1, { over: 0.003 }), lapped([[96, 1.46], [96, 1.34], [89, 1.2], [83, 1.05], [82, 0.94]], [0, 7, 11, 13, 13], L1, { over: 0.004 }),
      lapped([[206, 1.405], [201, 1.33], [189, 1.2], [173, 1.05], [161, 0.86]], [0, 9, 19, 28, 28], R1, { over: 0.011 }),
      lapped([[147, 1.42], [148, 1.34], [145, 1.23], [137, 1.07], [129, 0.86]], [0, 7, 15, 24, 25], R1, { over: 0.01 }),
      lapped([[234, 1.37], [231, 1.29], [222, 1.15], [211, 1.01], [205, 0.86]], [0, 11, 22, 26, 22], L1),
      // the gathers under the band, and the rolls on the planes
      roll2([[163, 1.52], [165, 1.45], [168, 1.37]], [5, 6, 0], 15), roll2([[179, 1.5], [180, 1.41], [178, 1.3]], [5, 8, 0], 17), roll2([[194, 1.5], [195, 1.44], [193, 1.38]], [4, 5, 0], 13), roll2([[219, 1.48], [218, 1.4], [213, 1.3]], [4, 7, 0], 16),
      roll2([[181, 1.2], [168, 1.06], [152, 0.9]], [0, 9, 10], 26), roll2([[212, 1.24], [198, 1.08], [184, 0.9]], [0, 10, 11], 24), roll2([[134, 1.25], [124, 1.08], [117, 0.9]], [0, 9, 10], 24),
      lapped([[182, 1.36], [173, 1.24], [160, 1.11], [149, 0.99]], [0, 11, 12, 0], L1),
      lapped([[252, 1.33], [247, 1.18], [240, 1.04], [235, 0.88]], [0, 13, 17, 15], R1),
      lapped([[116, 1.45], [115, 1.3], [110, 1.13], [104, 0.9]], [0, 11, 18, 20], L1),
      lapped([[214, 1.45], [212, 1.35], [207, 1.25]], [2, 9, 0], L1), lapped([[128, 1.5], [129, 1.41], [128, 1.31]], [2, 8, 0], R1),
      lapped([[236, 1.2], [226, 1.155], [214, 1.14]], [0, 9, 0], [0, -1]), lapped([[196, 1.17], [184, 1.135], [172, 1.13]], [0, 8, 0], [0, -1]),          // the small of the back: the cloth sits on the hips there
    ],
    hem: { bottom: { r: 0.005, out: false, turn: 60 }, top: { r: 0.002, out: false, turn: 40 } },
  });
}

function shift() {
  // it ends behind in a loose overfold with a wandering hem, hollow underneath
  const hemAt = (x, z) => { const q = Math.min(1, Math.max(0, (z - 0.02) / 0.05)); return 0.985 + 0.05 * q; };
  const mass = (x, y, z) => SHIFT(x, y, z) + 0.009 - 0.009 * smoothstep(0.045, 0.012, neckline(x, z) - y);           // deep in the folds, full right under the band, where the cloth lies on her
  mass.b = SHIFT.b; mass.slack = 0.01;
  const body = intersect(mass, under(hemAt, { above: true, steep: 0.6 }), 0.005);
  const cloth = intersect(add(add(body, [[shiftSheet().field, 0.002]]), [[sleeves(), 0.006]]), under(neckline, { steep: 1.4 }), 0.004);
  // the band of the neckline: a flat turned edge from the clasp under the bare breast, over the arm and round the back
  const whole = union(0.014, offset(SHIFT, 0.006), offset(column(BELL_R, { cap: 0.03 }), 0.0055), offset(column(BELL_L, { cap: 0.03 }), 0.0055));
  const dw = drawFrom(whole, 0.0015, MUSEUM), bw = drawRound(whole, 0.0015, -0.02, -0.02), bd = drawFrom(whole, 0.0015, 180), path = [];
  for (let u = 0.104; u > -0.205; u -= 0.011) { const p = dw(u, NECK(u)); if (p && p[2] > -0.04) path.push(p); }
  for (let th = 262; th > 168; th -= 8) {
    let y = 1.53, p = null;
    for (let i = 0; i < 8; i++) { p = bw(th, y); if (!p) break; y = Math.min(1.6, neckline(p[0], p[2])); }
    if (p && (path.length === 0 || V.dist(p, path[path.length - 1]) > 0.012)) path.push(p);
  }
  for (let x = 0.012; x < 0.15; x += 0.011) { const p = bd(-x, NAPE(x) - 0.002); if (p && p[2] < 0.02) path.push(p); }
  return add(cloth, [[band(path, whole, 0.0078, 0.0036), 0.004]]);
}

/** A flat turned border: a strip `wide` to either side of a path on the surface `on`, that stands `high` above it with clean edges. */
function band(path, on, wide, high) {
  const line = tube(path.map((p) => [...p, wide]), path.length * 3);
  const f = (x, y, z) => {
    const d = line(x, y, z) + wide; if (d > 0.05) return d - wide;             // metres from the path
    const n = on(x, y, z), a = Math.sqrt(Math.max(0, d * d - n * n)), q = a - wide + 0.0014, h = (n > 0 ? n - high : -n - 0.014) + 0.0014;      // solid down to the core: no slit under its edge
    return (Math.min(Math.max(q, h), 0) + Math.hypot(Math.max(q, 0), Math.max(h, 0)) - 0.0014) * 0.8;
  };
  f.b = line.b.map((v, i) => v + (i < 3 ? -0.004 : 0.004)); f.slack = 0.01;
  return f;
}

/**
 * The sleeves: wide bells of cloth that stand off the arms. The right one hangs from the band, its edge is turned back over the forearm in a
 * double roll, and its low corner is a bag behind the elbow; the left one falls from the clasp and opens over the raised forearm.
 */
function sleeveRight() {
  const R1 = [1, 0], L1 = [-1, 0];
  return mantle(wrap(offset(column(BELL_R, { cap: 0.03 }), 0.003), { axis: [[-0.146, 1.585, 0.0], [-0.166, 1.44, -0.008], [-0.18, 1.28, -0.042], [-0.19, 1.09, -0.07]], reach: 0.3, cell: 0.006, soft: 4, radius: 0.08 }), {
    name: 'sleeveR', photo: CAMERA, step: 0.0024, rounds: 2, sleek: 8, spread: 0.05, belly: 0.2, close: 0.005,
    top: [[243, 300], [247, 316], [256, 330], [268, 344], [280, 354], [292, 357], [301, 359], ...T([80, 1.395], [105, 1.405], [130, 1.435], [180, 1.475], [230, 1.505], [262, 1.51])],
    bottom: [[221, 446], [226, 430], [235, 417], [247, 408], [264, 404], [281, 408], [289, 419], [291, 438], ...T([84, 1.175], [105, 1.13], [140, 1.1], [180, 1.08], [220, 1.075], [250, 1.105], [272, 1.175])],
    lines: [
      // the edge turned back over the forearm: a broad band with a second roll at its lip
      px([[218, 418], [228, 399], [241, 389], [260, 385], [280, 391], [293, 404], [297, 426], [296, 446]], [0, 6, 8, 8, 8, 7, 5, 0], [0, 1], { ends: [0, 0], over: 0.003 }),
      px([[221, 434], [229, 416], [241, 404], [258, 397], [277, 400], [289, 411], [293, 430]], [0, 4, 5, 4, 5, 4, 0], [0, 1], { ends: [0, 0], over: 0.001, lip: 0.4 }),
      // from the band the cloth falls over the arm
      px([[247, 322], [244, 342], [244, 360], [250, 378]], [3, 6, 7, 0], R1, { ends: [0, 0], over: 0.003 }), swell([[239, 316], [234, 340], [235, 364], [243, 383]], [2, 5, 5, 0], 9, { ends: [0, 0.01] }), cleft([[231, 340], [229, 366], [232, 390]], [0, 5, 4], 10),
      cleft([[284, 368], [291, 377], [299, 390]], [2, 8, 8], 7, { ends: [0.008, 0.004] }), swell([[262, 345], [265, 360], [270, 374]], [0, 2.5, 0], 16),
      // the side and the back: the folds swing from the shoulder across to the low corner, and the bag sags in one swag
      lapped([[268, 1.46], [252, 1.36], [226, 1.26], [196, 1.17], [176, 1.09]], [0, 8, 12, 11, 7], L1), lapped([[232, 1.47], [214, 1.38], [190, 1.3], [166, 1.24]], [0, 8, 9, 0], L1), lapped([[286, 1.43], [281, 1.33], [270, 1.22], [262, 1.11]], [0, 7, 9, 8], L1, { over: 0.004 }),
      lapped([[252, 1.19], [230, 1.15], [202, 1.145], [172, 1.185]], [0, 8, 8, 0], [0, -1], { over: 0.004 }), lapped([[140, 1.405], [136, 1.3], [126, 1.2]], [0, 9, 0], R1),
    ],
    hem: { bottom: { r: 0.007, out: false, turn: 165 }, top: { r: 0.002, out: false, turn: 40 } },
  });
}

function sleeveLeft() {
  const R1 = [1, 0], L1 = [-1, 0];
  return mantle(wrap(offset(column(BELL_L, { cap: 0.03 }), 0.003), { axis: [[0.152, 1.6, -0.026], [0.205, 1.46, -0.04], [0.242, 1.34, -0.062], [0.262, 1.175, -0.09]], reach: 0.3, cell: 0.006, soft: 4, radius: 0.08 }), {
    name: 'sleeveL', photo: CAMERA, step: 0.0024, rounds: 2, sleek: 8, spread: 0.05, belly: 0.2, close: 0.005,
    bottom: [...T([-34, 1.075], [-14, 1.09]), [488, 446], [483, 422], [481, 400], [482, 382], [486, 367], [494, 356], [504, 351], ...T([58, 1.29], [68, 1.235], [78, 1.17], [92, 1.105], [116, 1.07], [180, 1.06], [230, 1.062], [290, 1.068])],
    lines: [
      px([[463, 396], [459, 378], [466, 366], [477, 355], [489, 347], [500, 343], [511, 346]], [0, 7, 9, 9, 8, 5, 0], [0.6, 1], { ends: [0, 0], over: 0.003 }),
      px([[471, 412], [471, 392], [476, 374], [485, 360], [495, 350]], [0, 5, 6, 5, 0], [1, 0.4], { ends: [0, 0], over: 0.001, lip: 0.4 }),
      swell([[467, 300], [468, 320], [470, 342]], [1, 4, 2], 13), cleft([[474, 288], [479, 310], [485, 332]], [0, 4, 0], 11),
      lapped([[68, 1.43], [86, 1.36], [114, 1.27], [146, 1.18], [166, 1.08]], [0, 8, 12, 11, 7], R1), lapped([[112, 1.44], [132, 1.36], [156, 1.28], [182, 1.22]], [0, 8, 9, 0], R1),
      lapped([[98, 1.19], [124, 1.145], [154, 1.14], [186, 1.18]], [0, 8, 8, 0], [0, -1], { over: 0.004 }), lapped([[214, 1.4], [214, 1.26], [208, 1.12]], [0, 8, 8], L1), lapped([[84, 1.3], [94, 1.22], [102, 1.13]], [0, 7, 6], R1, { over: 0.004 }),
    ],
    hem: { bottom: { r: 0.007, out: false, turn: 165 } },
  });
}

function sleeves() {
  // above the elbow the bells are full: only their mouths are hollow
  const full = (sec, y, n) => intersect(offset(column(sec, { cap: 0.03 }), -0.005), plane([0, y, 0], n), 0.01);
  return union(0.002, sleeveRight().field, sleeveLeft().field, full(BELL_R, 1.43, [-0.2, -1, 0]), full(BELL_L, 1.5, [0.2, -1, 0]));
}

/* The skirt that falls behind the legs to the slab, open in front. */
const FALL = [[0.112, -0.008, -0.07, 0.203, 0.122], [0.17, -0.012, -0.068, 0.202, 0.119], [0.25, -0.01, -0.06, 0.194, 0.114], [0.33, -0.012, -0.055, 0.2, 0.112], [0.41, -0.018, -0.052, 0.214, 0.114], [0.49, -0.008, -0.048, 0.199, 0.117], [0.57, -0.008, -0.044, 0.207, 0.122], [0.68, 0.018, -0.04, 0.24, 0.134], [0.8, 0.038, -0.034, 0.234, 0.146], [0.9, 0.048, -0.028, 0.216, 0.152], [1.0, 0.054, -0.016, 0.2, 0.142], [1.08, 0.06, -0.006, 0.16, 0.115]];

/** The back of the skirt: a sheet from the hips to the slab in five deep folds of unequal width; two of them split, two die out on the way, all swing from the bearing hip across to the other heel. */
function train(mass) {
  const R1 = [1, 0], L1 = [-1, 0];
  return mantle(wrap(behind(mass, 0.018, 0.02, -0.06), { axis: [[0.055, 1.06, -0.012], [0.02, 0.7, -0.04], [-0.01, 0.05, -0.066]], from: 84, to: 262, reach: 0.4, cell: 0.008, soft: 8 }), {
    name: 'train', against: offset(mass, -0.004), clear: 0.001, spread: 0.08, belly: 0.2, close: CLOSE_GAP, top: T([84, 0.98], [180, 1.02], [262, 0.98]), bottom: T([84, SLAB - 0.004], [180, SLAB - 0.004], [262, SLAB - 0.004]),
    // the cloth is caught on the hip that bears her: from there the folds fan out across the back to the ground, wide and narrow, and buckle on it
    lines: [
      ...fall({ t: [98, 246], y: [1.0, SLAB - 0.004], n: 4, seed: 3, h: 0.034, r: 0.19, hold: 128, spread: 2.6 }),
      lapped([[242, 0.9], [246, 0.7], [250, 0.5], [246, 0.3], [243, 0.11]], [0, 13, 20, 22, 18], L1),
    ],
  });
}

function skirtBack() {
  const mass = column(FALL, { cap: 0.012 }), at = drawRound(mass, 0, 0.0, -0.05), d = drawFrom(mass, 0, MUSEUM);
  const r = (sharp, ...knots) => ({ draw: at, knots, sharp }), s = (sharp, ...knots) => ({ draw: d, knots, sharp });
  const f = [];
  // her right side as the photograph shows it: from the hip a heavy fold swings out and in again, a deep hollow and a second fold inside it
  const upper = [
    s(0.2, [-0.158, 1.03, 0.018, 0.018, 0.004], [-0.17, 0.93, 0.026, 0.026, 0.01], [-0.186, 0.82, 0.032, 0.03, 0.014], [-0.2, 0.7, 0.034, 0.03, 0.016], [-0.2, 0.58, 0.03, 0.028, 0.015], [-0.198, 0.44, 0.028, 0.026, 0.014]),
    s(0.15, [-0.13, 1.0, 0.014, 0.014, -0.002], [-0.14, 0.88, 0.018, 0.018, -0.009], [-0.156, 0.75, 0.02, 0.02, -0.012], [-0.166, 0.62, 0.02, 0.019, -0.012], [-0.17, 0.46, 0.018, 0.018, -0.01]),
    s(0.3, [-0.112, 0.96, 0.012, 0.014, 0.003], [-0.118, 0.84, 0.016, 0.018, 0.008], [-0.132, 0.7, 0.018, 0.02, 0.011], [-0.142, 0.56, 0.018, 0.02, 0.011], [-0.145, 0.46, 0.017, 0.018, 0.008]),
    r(0.3, [-92, 1.0, 0.014, 0.014, 0.002], [-97, 0.86, 0.02, 0.022, 0.01], [-101, 0.7, 0.024, 0.024, 0.014], [-100, 0.56, 0.024, 0.024, 0.013], [-97, 0.42, 0.022, 0.022, 0.012])];
  const lower = [
    s(0.35, [-0.15, 0.52, 0.014, 0.014, 0.006], [-0.162, 0.42, 0.018, 0.018, 0.011], [-0.176, 0.32, 0.021, 0.021, 0.014], [-0.193, 0.22, 0.024, 0.023, 0.016], [-0.2, 0.12, 0.028, 0.026, 0.017]),
    s(0.15, [-0.18, 0.46, 0.012, 0.012, -0.004], [-0.19, 0.36, 0.014, 0.014, -0.009], [-0.202, 0.25, 0.014, 0.014, -0.01], [-0.215, 0.12, 0.014, 0.014, -0.008]),
    s(0.35, [-0.206, 0.47, 0.014, 0.014, 0.006], [-0.21, 0.37, 0.016, 0.016, 0.011], [-0.214, 0.27, 0.018, 0.018, 0.013], [-0.219, 0.18, 0.02, 0.02, 0.013], [-0.222, 0.11, 0.022, 0.022, 0.011]),
    s(0.1, [-0.13, 0.44, 0.012, 0.012, -0.002], [-0.138, 0.32, 0.015, 0.015, -0.009], [-0.15, 0.2, 0.017, 0.017, -0.011], [-0.158, 0.11, 0.017, 0.017, -0.009]),
    // behind her left leg
    s(0.3, [0.158, 0.76, 0.018, 0.018, 0.004], [0.16, 0.62, 0.02, 0.02, 0.01], [0.17, 0.5, 0.022, 0.022, 0.014], [0.174, 0.38, 0.022, 0.022, 0.015], [0.165, 0.26, 0.022, 0.022, 0.015], [0.158, 0.12, 0.026, 0.026, 0.016]),
    s(0.1, [0.136, 0.66, 0.012, 0.012, -0.002], [0.14, 0.52, 0.015, 0.015, -0.009], [0.147, 0.38, 0.016, 0.016, -0.012], [0.142, 0.25, 0.015, 0.015, -0.011], [0.136, 0.12, 0.015, 0.015, -0.008]),
    s(0.3, [0.112, 0.64, 0.014, 0.014, 0.002], [0.118, 0.5, 0.017, 0.017, 0.009], [0.124, 0.36, 0.019, 0.019, 0.013], [0.12, 0.24, 0.019, 0.019, 0.013], [0.112, 0.12, 0.021, 0.021, 0.013])];
  const under0 = relief(mass, [...f, ...lower]), over = relief(mass, [...f, ...upper]);
  // the upper layer on her right side ends in a slanting hem and stands over the lower one
  const LAP = lineThrough([[-0.3, 0.405], [-0.245, 0.418], [-0.215, 0.436], [-0.185, 0.462], [-0.16, 0.482], [-0.13, 0.502], [-0.1, 0.53], [0.1, 0.57]]);
  const lapAt = (x, z) => LAP(viewU(x, z)) + 0.3 * Math.max(0, -0.1 - z) + 0.007 * Math.sin(z * 55);
  const lap = intersect(intersect(hollowed(offset(over, 0.009), 0.013, under((x, z) => lapAt(x, z) + 0.05, { steep: 0.7 })), under(lapAt, { above: true, steep: 0.7 }), 0.005), plane([-0.09, 0, 0], [1, 0, 0.4]), 0.02);
  // the hollow in front where the legs stand
  const legsRoom = column([[0.09, -0.04, 0.09, 0.165, 0.115], [0.3, -0.02, 0.085, 0.165, 0.11], [0.5, 0.005, 0.085, 0.165, 0.11], [0.62, 0.02, 0.095, 0.16, 0.105], [0.72, 0.03, 0.14, 0.12, 0.09]], { cap: 0.03 });
  const cloth = carve(add(under0, [[train(mass).field, 0.006], [lap, 0.003]]), [[legsRoom, 0.03]]);
  // folds of the cloth seen between the legs, and its end turned up on the slab beside her left heel
  const g = drawFrom(cloth, 0, MUSEUM), t = (sharp, ...knots) => ({ draw: g, knots, sharp });
  return add(intersect(relief(cloth, [t(0.3, [-0.03, 0.54, 0.014, 0.014, 0.003], [-0.026, 0.38, 0.018, 0.018, 0.011], [-0.04, 0.25, 0.02, 0.02, 0.013], [-0.05, 0.11, 0.024, 0.024, 0.014]), t(0.3, [0.002, 0.52, 0.012, 0.012, 0.003], [0.008, 0.38, 0.015, 0.015, 0.009], [-0.004, 0.26, 0.017, 0.017, 0.011], [-0.012, 0.11, 0.02, 0.02, 0.012]),
    t(0.3, [-0.062, 0.42, 0.01, 0.01, 0.002], [-0.072, 0.3, 0.014, 0.014, 0.008], [-0.088, 0.2, 0.016, 0.016, 0.01], [-0.1, 0.11, 0.018, 0.018, 0.01])], { fade: 0.03 }), plane([0, SLAB - 0.004, 0], [0, -1, 0]), 0.001),
  [[ellipsoid(mus(0.124, 0.178, -0.034), [0.05, 0.12, 0.043], M3.rotY(MUSEUM + 8)), 0.05],      // the cloth swells over the turned hem
    [limb([[...mus(0.07, 0.126, 0.004), 0.016], [...mus(0.105, 0.13, 0.021), 0.021], [...mus(0.14, 0.131, 0.021), 0.023], [...mus(0.165, 0.133, -0.006), 0.021], [...mus(0.17, 0.131, -0.05), 0.017]]), 0.006]]);
}

/** The cloth over her right hip: her hand draws it up from the side and the back, and the folds fan out from the fingers. */
function hipSwag() {
  const mass = union(0.05, ellipsoid([-0.086, 0.985, -0.012], [0.086, 0.115, 0.125], M3.rotZ(8)), limb([[...mus(-0.09, 1.09, 0.118), 0.03], [...mus(-0.125, 1.045, 0.075), 0.045], [...mus(-0.142, 1.0, 0.03), 0.052]]),
    ellipsoid([-0.1, 0.84, -0.03], [0.082, 0.14, 0.12]));
  const at = drawRound(mass, 0, -0.06, 0.0), r = (sharp, ...knots) => ({ draw: at, knots, sharp });
  return relief(mass, [
    // the topmost fold runs from under the wrist straight back over the hip and stands out as a knot of cloth
    r(0.25, [-40, 1.1, 0.012, 0.014, 0.004], [-58, 1.065, 0.016, 0.02, 0.011], [-80, 1.035, 0.02, 0.024, 0.015], [-104, 1.01, 0.02, 0.024, 0.014], [-128, 0.985, 0.018, 0.02, 0.007]),
    r(0.15, [-46, 1.07, 0.01, 0.01, -0.003], [-62, 1.03, 0.013, 0.014, -0.009], [-84, 0.985, 0.016, 0.016, -0.012], [-106, 0.95, 0.016, 0.016, -0.011], [-128, 0.92, 0.014, 0.014, -0.005]),
    r(0.3, [-42, 1.05, 0.012, 0.012, 0.004], [-56, 1.0, 0.017, 0.018, 0.011], [-74, 0.945, 0.021, 0.022, 0.015], [-94, 0.89, 0.022, 0.024, 0.015], [-114, 0.82, 0.02, 0.022, 0.009], [-126, 0.76, 0.016, 0.018, 0.002]),
    r(0.15, [-40, 1.0, 0.012, 0.012, -0.004], [-54, 0.935, 0.016, 0.016, -0.01], [-70, 0.87, 0.018, 0.018, -0.012], [-86, 0.79, 0.018, 0.018, -0.008], [-96, 0.72, 0.016, 0.016, -0.002]),
    r(0.3, [-36, 0.98, 0.013, 0.013, 0.004], [-46, 0.9, 0.018, 0.019, 0.01], [-58, 0.82, 0.021, 0.022, 0.012], [-70, 0.74, 0.02, 0.022, 0.007]),
  ], { fade: 0.04 });
}

/* The front of the skirt, lifted by her right hand: the panel under the hand and, over it, the sling full of roses.
   All knots are [u, y] of the museum photograph (metres), then the reach to the left and to the right and the height. */
const FRONT = union(0.05,
  ellipsoid([0.045, 1.04, 0.0], [0.19, 0.13, 0.142]),
  limb([[...J.hipR, 0.094], [...V.lerp(J.hipR, J.kneeR, 0.5), 0.09], [...V.lerp(J.hipR, J.kneeR, 0.88), 0.077], [...V.lerp(J.hipR, J.kneeR, 1.1), 0.072]]),
  limb([[-0.08, 1.0, 0.04, 0.06], [-0.105, 0.84, 0.052, 0.062], [-0.13, 0.68, 0.058, 0.06]]),                                        // the panel flares to her right
  limb([[...mus(-0.085, 1.1, 0.118), 0.034], [...mus(-0.09, 1.02, 0.118), 0.05], [...mus(-0.088, 0.92, 0.1), 0.058], [...mus(-0.1, 0.8, 0.084), 0.058], [...mus(-0.108, 0.68, 0.072), 0.055]]),                // and hangs from the hand
  limb([[...mus(-0.035, 1.05, 0.105), 0.036], [...mus(0.005, 0.975, 0.1), 0.045], [...mus(0.048, 0.89, 0.09), 0.05], [...mus(0.072, 0.8, 0.08), 0.045]]),            // it is stretched up under the sling
  limb([[...J.hipL, 0.096], [...V.lerp(J.hipL, J.kneeL, 0.5), 0.092], [...V.lerp(J.hipL, J.kneeL, 0.95), 0.075], [...V.lerp(J.hipL, J.kneeL, 1.35), 0.066]]));
const HEM = lineThrough([[-0.3, 0.8], [-0.2, 0.75], [-0.15, 0.729], [-0.135, 0.707], [-0.106, 0.689], [-0.0735, 0.69], [-0.041, 0.674], [-0.0155, 0.668], [0.0167, 0.672], [0.034, 0.655], [0.044, 0.625], [0.056, 0.57], [0.072, 0.541], [0.1, 0.535], [0.126, 0.522], [0.14, 0.495], [0.15, 0.475], [0.163, 0.5], [0.185, 0.6], [0.215, 0.69], [0.3, 0.8]]);

/** The panel under her hand and the tail beside it: rows of points across the photograph laid on FRONT, folds that hang from the fingers. */
function panelSheet() {
  const rows = [[[296, 538], [315, 528], [335, 545], [352, 565], [374, 595], [397, 630], [422, 668], [449, 700], [476, 728]],
    [[299, 600], [318, 596], [338, 603], [357, 619], [378, 642], [400, 672], [424, 702], [448, 732], [475, 758]],
    [[296, 662], [315, 664], [337, 669], [358, 677], [379, 694], [401, 719], [425, 747], [447, 772], [473, 790]],
    [[287, 712], [308, 718], [332, 722], [356, 728], [379, 742], [402, 768], [427, 798], [447, 824], [470, 814]],
    [[276, 748], [302, 765], [336, 770], [366, 775], [386, 800], [402, 850], [429, 862], [445, 888], [466, 832]],
    [[266, 785], [300, 800], [336, 806], [368, 812], [388, 850], [402, 885], [429, 897], [447, 925], [468, 870]]].map((row) => row.map(([x, y]) => { for (let i = 0; i < 30; i++) { const q = x + (x < 360 ? i : -i) * 2, p = CAMERA.onto(FRONT, q, y, 0.009); if (p) return i ? CAMERA.atZ(x, y, p[2] - i * 0.006) : p; } throw new Error(`the panel misses at ${x},${y}`); }));       // past the outline of the thigh the cloth goes back
  const S = { photo: CAMERA };
  return mantle(net(rows, { cell: 0.008 }), {
    name: 'panel', sleek: 10, ...S, against: offset(FRONT, -0.004), clear: 0.001, step: 0.0028, spread: 0.07, belly: 0.2, close: CLOSE_GAP,
    bottom: [[270, 740], [278, 745], [290, 757], [303, 762], [320, 760], [333, 766], [346, 770], [358, 770], [369, 771], [380, 783], [387, 802], [392, 826], [400, 848], [414, 851], [430, 857], [438, 870], [443, 884], [449, 868], [456, 838], [464, 813], [474, 800]],
    lines: [
      // from between the fingers: the big cone with its two valleys
      px([[330, 545], [332, 580], [338, 615], [347, 650], [357, 688], [368, 728], [377, 775]], [11, 15, 14, 11, 9, 7, 5], [-1, 0], { ends: [0, 0], over: 0.005 }),
      px([[337, 575], [345, 610], [356, 645], [367, 680], [377, 715], [384, 755]], [6, 9, 9, 8, 6, 0], [1, -0.3], { ends: [0, 0.05], over: 0.004 }),
      px([[309, 565], [306, 610], [303, 655], [300, 700], [293, 760]], [3, 7, 8, 8, 7], [1, 0], { ends: [0, 0], over: 0.003 }),
      swell([[320, 555], [321, 610], [322, 670], [324, 730], [326, 770]], [3, 6, 7, 7, 6], 26, { ends: [0, 0] }), swell([[352, 600], [364, 645], [374, 690], [378, 730]], [0, 5, 6, 4], 20),
      cleft([[316, 650], [313, 690], [309, 730], [306, 765]], [0, 3, 4.5, 4.5], 13, { ends: [0.03, 0] }), cleft([[340, 700], [345, 735], [348, 772]], [0, 3.5, 4.5], 13, { ends: [0.03, 0] }),
      // the narrow pleat between the panel and the tail
      px([[391, 640], [394, 675], [394, 710], [393, 750], [392, 790], [393, 818]], [4, 10, 14, 15, 13, 6], [1, 0], { ends: [0, 0.015], over: 0.006 }),
      px([[401, 645], [405, 680], [407, 715], [411, 755], [416, 800], [421, 855]], [4, 11, 15, 15, 13, 10], [-1, 0], { ends: [0, 0], over: 0.007 }),
      // the tail over her left thigh: a dale that runs to its point, and the turn at the side
      cleft([[428, 700], [433, 745], [438, 790], [441, 830], [443, 875]], [0, 4, 7, 9, 9], 27, { ends: [0.02, 0] }),
    ],
    hem: { bottom: { r: 0.0045, out: false, turn: 110 } },
  });
}

function panel() {
  // the marble behind the sheet: full above, hollow at the hem, so that the edge stands clear of the thigh
  const core = intersect(intersect(offset(FRONT, -0.006), under((x, z) => HEM(viewU(x, z)) + 0.05, { above: true, steep: 3 }), 0.01), plane([0, 0, -0.02], [0, 0, -1]), 0.01);
  const side = lineThrough([[0.6, -0.15], [0.7, -0.138], [0.74, -0.132], [0.9, -0.108], [1.05, -0.09], [1.12, -0.085], [1.3, -0.085]]), free = (x, y, z) => (side(y) - viewU(x, z)) * 0.95;
  free.b = core.b;
  return add(intersect(core, free, 0.009), [[panelSheet().field, 0.003]]);
}

const EDGE = lineThrough([[-0.2, 1.3], [-0.1, 1.15], [-0.056, 1.08], [-0.028, 1.034], [0.0065, 0.978], [0.0425, 0.93], [0.0875, 0.866], [0.139, 0.8], [0.168, 0.752], [0.187, 0.708], [0.203, 0.664], [0.216, 0.648], [0.23, 0.655], [0.246, 0.682], [0.265, 0.722], [0.285, 0.78], [0.3, 0.9]]);
/** the lower edge of the sling: seen from the front it is EDGE; round her left hip it climbs to where the cloth is caught */
const edgeAt = (x, z) => { const u = viewU(x, z); let t = (0.135 - z) / 0.225; t = u < 0.12 ? 0 : t < 0 ? 0 : t > 1 ? 1 : t; t = t * (0.55 + t * (0.95 - 0.5 * t)); t *= Math.min(1, (u - 0.12) / 0.06); return EDGE(Math.min(u, 0.262)) * (1 - t) + 0.95 * t; };
const RIM = lineThrough([[-0.2, 1.16], [-0.09, 1.14], [-0.05, 1.115], [-0.01, 1.085], [0.036, 1.061], [0.068, 1.048], [0.113, 1.041], [0.171, 1.02], [0.229, 1.004], [0.261, 0.988], [0.285, 0.96], [0.31, 0.93], [0.36, 0.88]]);
const rimAt = (x, z) => { const u = viewU(x, z); let t = (0.06 - z) / 0.12; t = u < 0.15 ? 0 : t < 0 ? 0 : t > 1 ? 1 : t; t *= Math.min(1, (u - 0.15) / 0.08); return Math.max(RIM(u), 1.0) * t + RIM(u) * (1 - t) + 0.035 * t; };
const POUCH = union(0.034,
  column([[0.58, 0.168, 0.0, 0.03, 0.05], [0.63, 0.164, 0.006, 0.066, 0.086], [0.68, 0.158, 0.014, 0.093, 0.107], [0.74, 0.147, 0.022, 0.122, 0.124], [0.81, 0.138, 0.028, 0.14, 0.137], [0.88, 0.131, 0.032, 0.149, 0.146], [0.95, 0.126, 0.034, 0.152, 0.15], [1.02, 0.12, 0.033, 0.152, 0.149], [1.08, 0.112, 0.027, 0.15, 0.143], [1.14, 0.1, 0.018, 0.146, 0.135]], { cap: 0.02 }),
  // the roll of cloth that runs from the hand across the thighs
  limb([[...mus(-0.066, 1.125, 0.142), 0.017], [...mus(-0.034, 1.075, 0.14), 0.025], [...mus(0.012, 1.01, 0.132), 0.034], [...mus(0.066, 0.935, 0.12), 0.042], [...mus(0.12, 0.865, 0.112), 0.046], [...mus(0.165, 0.795, 0.1), 0.045], [...mus(0.197, 0.725, 0.084), 0.038], [...mus(0.206, 0.67, 0.066), 0.03]]));

/** The sling: a bag drawn from her right hand to her left hip. The swags hang between the two, and the edge from the hand turns under. */
function pouchSheet() {
  return mantle(wrap(POUCH, { axis: [[0.105, 1.18, 0.0], [0.13, 0.9, 0.01], [0.165, 0.56, 0.0]], from: -88, to: 140, reach: 0.4, cell: 0.007, soft: 5 }), {
    name: 'pouch', sleek: 8, photo: CAMERA, against: offset(POUCH, -0.02), clear: 0.001, step: 0.0028, spread: 0.07, belly: 0.22, close: CLOSE_GAP,
    top: [[300, 526], [318, 524], [331, 518], [345, 519], [360, 530], [374, 542], [387, 552], [402, 560], [422, 568], [455, 579], [480, 586], [500, 594], ...T([62, 0.99], [80, 1.0], [100, 1.015], [120, 1.02], [140, 1.02])],
    bottom: [[296, 534], [318, 538], [331, 550], [344, 573], [361, 602], [383, 629], [398, 652], [406, 667], [416, 684], [431, 701], [447, 719], [460, 738], [469, 753], [475, 772], [481, 785], [489, 778], [497, 765], ...T([60, 0.735], [72, 0.79], [86, 0.86], [100, 0.915], [118, 0.955], [140, 0.97])],
    lines: [
      // the edge roll leaves the hand and dies out over the thigh; the bag comes out from behind it
      px([[354, 545], [363, 564], [371, 585], [380, 607], [388, 628], [396, 648], [406, 667]], [2, 7, 11, 11, 9, 6, 0], [1, -0.5], { ends: [0.02, 0.03], over: 0.005 }),
      // under the flowers the bag is full and smooth; then one deep swag and two shallow ones, which run together at the hip
      px([[404, 606], [421, 622], [441, 634], [465, 640], [488, 638], [507, 630], { t: 76, y: 0.965 }, { t: 96, y: 0.99 }], [0, 5, 10, 14, 14, 11, 7, 0], [0, -1], { ends: [0.02, 0], over: 0.003, lip: 0.4 }),
      px([[424, 645], [449, 656], [473, 660], [494, 653], [509, 642], { t: 78, y: 0.93 }, { t: 98, y: 0.97 }], [0, 5, 8, 9, 8, 6, 0], [0, -1], { ends: [0.02, 0], over: 0.002, lip: 0.45 }),
      px([[440, 675], [456, 687], [472, 694], [487, 693], [499, 682], [509, 664], { t: 78, y: 0.9 }, { t: 94, y: 0.94 }], [0, 4, 8, 10, 10, 8, 6, 0], [0, -1], { ends: [0.02, 0], over: 0.003, lip: 0.4 }),
      swell([[402, 590], [430, 606], [462, 614], [490, 612]], [0, 5, 6, 0], 46),
      // the fold at the corner of the bag: the front plane ends and the cloth goes back to the hip
      px([[508, 655], [503, 676], [499, 700], [497, 724], [494, 748]], [0, 8, 11, 10, 6], [-1, 0], { ends: [0, 0], over: 0.005 }),
      swell([[404, 655], [424, 681], [447, 704], [467, 730], [480, 758]], [2, 5, 6, 6, 4], 22),
      // round the hip, out of the photograph
      lapped([[66, 0.79], [80, 0.86], [96, 0.925], [116, 0.975]], [0, 11, 11, 0], [0, 1]), lapped([[70, 0.87], [84, 0.905], [100, 0.95]], [0, 9, 0], [0, 1]),
    ],
    hem: { bottom: { r: 0.005, out: false, turn: 130 }, top: { r: 0.0035, out: false, turn: 90 } },
  });
}

function pouch() {
  const region = all(under((x, z) => edgeAt(x, z) + 0.03, { above: true, steep: 2 }), under((x, z) => rimAt(x, z) - 0.012, { steep: 0.9 }), plane([0, 0, -0.1], [0, 0, -1]));
  return add(intersect(offset(POUCH, -0.013), region, 0.009), [[pouchSheet().field, 0.003]]);
}

/** The sheets alone, for a quick look without casting (build() puts the slab on y = 0). */
const SHEETS = { shift: shiftSheet, sleeveR: sleeveRight, sleeveL: sleeveLeft, panel: panelSheet, pouch: pouchSheet, train: () => train(column(FALL, { cap: 0.012 })) };
export const sheets = (names) => Object.fromEntries(Object.entries(SHEETS).filter(([n]) => !names || names.includes(n)).map(([n, f]) => { const s = f(), pos = s.mesh.pos.map((v, i) => v - (i % 3 === 1 ? SLAB_LOW : i % 3 === 2 ? SLAB_Z : 0)); return [n, { ...s, mesh: { ...s.mesh, pos } }]; }));

/** The cloth gathered in her right hand: it is drawn up between the fingers and falls from them in pinched folds. */
function grip() {
  const m = (u, y, w, r) => [...mus(u, y, w), r];
  return union(0.007,
    limb([m(-0.082, 1.15, 0.143, 0.006), m(-0.08, 1.128, 0.153, 0.0095), m(-0.079, 1.095, 0.157, 0.0125), m(-0.082, 1.05, 0.151, 0.018), m(-0.088, 0.99, 0.14, 0.024)]),                                        // between the first finger and the middle one
    limb([m(-0.108, 1.1, 0.141, 0.007), m(-0.109, 1.06, 0.142, 0.012), m(-0.112, 1.0, 0.134, 0.017)]),
    limb([m(-0.047, 1.15, 0.136, 0.009), m(-0.035, 1.112, 0.144, 0.0145), m(-0.0215, 1.075, 0.143, 0.0175), m(-0.004, 1.038, 0.135, 0.015), m(0.018, 1.0, 0.12, 0.009)]),                                       // over the thumb
    limb([m(-0.056, 1.12, 0.142, 0.01), m(-0.05, 1.075, 0.144, 0.0135), m(-0.046, 1.03, 0.138, 0.012)]),
    limb([m(-0.052, 1.156, 0.136, 0.0105), m(-0.036, 1.12, 0.14, 0.0125), m(-0.008, 1.09, 0.136, 0.0115), m(0.022, 1.0665, 0.126, 0.009), m(0.046, 1.0535, 0.116, 0.006)]),      // the edge of the cloth over the thumb, running to the flowers
    ellipsoid(mus(-0.078, 1.1, 0.122), [0.05, 0.05, 0.022], M3.rotY(MUSEUM)));
}

/** The roses heaped in the sling and the clasp of flowers on her left shoulder. */
const HEAP = union(0.03, ellipsoid([0.15, 1.04, 0.056], [0.145, 0.058, 0.112]), ellipsoid([0.2, 1.038, 0.03], [0.095, 0.062, 0.1]), ellipsoid([0.075, 1.065, 0.125], [0.075, 0.03, 0.045], M3.rotZ(-14)));
const PX = (cx, cy) => [-0.2731 + 0.000644 * cx, 1.3086 - 0.000644 * cy];          // the enlargement of the apron in which the roses were read
const normalOf = (f, p, e = 3e-3) => V.norm([f(p[0] + e, p[1], p[2]) - f(p[0] - e, p[1], p[2]), f(p[0], p[1] + e, p[2]) - f(p[0], p[1] - e, p[2]), f(p[0], p[1], p[2] + e) - f(p[0], p[1], p[2] - e)]);

function heap() {
  const at = drawFrom(HEAP, 0, MUSEUM), view = mus(0, 0, 1), list = [], taken = [];
  const put = (kind, p, n, r, seed) => {
    if (kind === 'ball') return rose(V.mad(p, n, r * 0.35), V.norm(V.add(n, [0.3 * (hash(seed, 51) - 0.5), 0.5, 0])), r, seed, { hole: 0.1, deep: 0.13, flat: 1.0 });
    if (kind === 'open') return rose(V.mad(p, n, r * 0.3), n, r, seed, { hole: 0.27, deep: 0.14, flat: 0.74, step: 0.52 });
    if (kind === 'ring') return ringFlower(V.mad(p, n, r * 0.3), n, r, seed);
    if (kind === 'bud') return bud(V.mad(p, n, r * 0.4), V.norm(V.add(n, [0.35, -0.5, 0])), r, seed);
    return floret(V.mad(p, n, r * 0.45), n, r, seed);
  };
  [['bud', 497, 372, 21], ['ball', 565, 345, 36], ['open', 628, 376, 29], ['ball', 700, 344, 39], ['floret', 655, 408, 21], ['floret', 598, 404, 17], ['open', 738, 434, 39], ['floret', 752, 386, 18], ['floret', 790, 378, 25], ['open', 800, 326, 25], ['ring', 832, 348, 21],
    ['ball', 818, 436, 28], ['open', 872, 330, 34], ['ring', 866, 396, 21], ['floret', 690, 428, 15], ['floret', 790, 420, 14], ['ring', 640, 326, 20], ['floret', 745, 312, 18], ['floret', 850, 292, 17], ['ring', 600, 318, 15], ['floret', 838, 398, 13], ['floret', 905, 372, 15]].forEach(([kind, cx, cy, r], i) => {
    const p = at(...PX(cx, cy));
    if (!p) return;
    const R = r * 0.000644, n = V.norm(V.add(V.mul(normalOf(HEAP, p), 0.6), V.add(V.mul(view, 0.55), [0.12 * (hash(i, 52) - 0.5), 0.12, 0])));
    taken.push([...p, R]);
    list.push(put(kind, p, n, R, 200 + i));
  });
  // the rest are packed into the gaps, round to the side that is seen from her left
  const side = drawRound(HEAP, 0, 0.13, 0.03);
  for (let i = 0; i < 2600; i++) {
    const th = -70 + 215 * ((i * 0.618034) % 1), y = 1.0 + 0.1 * ((i * 0.754878) % 1), r = (i < 500 ? 0.0195 : i < 1300 ? 0.0152 : 0.011) * (0.85 + 0.3 * hash(i, 95)), p = side(th, y);
    if (!p || viewU(p[0], p[2]) < 0.05 + r || (p[2] > 0.06 && y < rimAt(p[0], p[2]) + 0.5 * r) || taken.some((t) => Math.hypot(t[0] - p[0], t[1] - p[1], t[2] - p[2]) < (t[3] + r) * 0.74)) continue;
    taken.push([...p, r]);
    const n = V.norm(V.add(normalOf(HEAP, p), [0.4 * (hash(i, 92) - 0.5), 0.15 + 0.3 * hash(i, 93), 0.4 * (hash(i, 94) - 0.5)])), q = hash(i, 96);
    list.push(put(r < 0.0125 ? (q < 0.5 ? 'floret' : q < 0.78 ? 'ring' : 'ball') : q < 0.3 ? 'ball' : q < 0.6 ? 'open' : q < 0.8 ? 'ring' : 'floret', p, n, r, 300 + i));
  }
  // the ones that spill over the rim at her hip, the last a heavy bud
  const over = drawFrom(POUCH, 0, MUSEUM);
  [['ring', 884, 462, 21], ['open', 856, 500, 26], ['floret', 838, 470, 15], ['floret', 880, 505, 13], ['bud', 894, 548, 34]].forEach(([kind, cx, cy, r], i) => {
    const [u, y] = PX(cx, cy), p = over(Math.min(u, 0.281), y);
    if (!p) return;
    const n = V.norm(V.add(normalOf(POUCH, p), V.mul(view, 0.5))), R = r * 0.000644;
    list.push(kind === 'bud' ? bud(V.mad(p, n, R * 0.45), V.norm([0.5, -0.62, 0.45]), R, 231) : put(kind, V.mad(p, n, 0.004), n, R, 232 + i));
  });
  // between them the drill has gone deep
  const holes = [];
  for (let i = 0; i < 900 && holes.length < 46; i++) {
    const th = -60 + 190 * ((i * 0.569840) % 1), y = 1.0 + 0.105 * ((i * 0.438447) % 1), p = side(th, y);
    if (!p || taken.some((t) => Math.hypot(t[0] - p[0], t[1] - p[1], t[2] - p[2]) < t[3] * 0.92 + 0.002) || holes.some((t) => V.dist(t, p) < 0.012)) continue;
    holes.push(p);
  }
  const body = add(offset(HEAP, -0.003), list.map((r) => [r, 0.003]));
  return bounded(carve(body, holes.map((p) => { const n = normalOf(HEAP, p); return [cone(V.mad(p, n, 0.02), V.mad(p, n, -0.014), 0.0042, 0.0034), 0.002]; })), [-0.03, 0.88, -0.12, 0.37, 1.16, 0.24]);
}

/** The clasp on her left shoulder: roses and leaves that lie on the cloth, the last buds hanging from it. */
function clasp() {
  const base = union(0.014, limb([[0.05, 1.605, -0.02, 0.05], [0.115, 1.594, -0.028, 0.0585], [0.16, 1.57, -0.03, 0.063], [0.2, 1.5, -0.045, 0.066]]), ellipsoid([0.078, 1.5, 0.05], [0.07, 0.09, 0.052], M3.rotY(14)));
  const at = drawFrom(base, 0, MUSEUM), view = mus(0, 0, 1), list = [], heart = [];
  // read off the enlargement of the bust: [kind, column, row, radius]
  [['ring', 666, 168, 38], ['open', 714, 95, 40], ['leaf', 700, 44, 40], ['leaf', 738, 52, 34], ['ball', 788, 165, 27], ['bud', 775, 238, 33], ['floret', 748, 142, 24], ['leaf', 720, 178, 34], ['leaf', 752, 196, 30]].forEach(([kind, cx, cy, r], i) => {
    const u = -0.2913 + 0.000607 * cx, y = 1.6908 - 0.000607 * cy, R = r * 0.000607, p = at(u, Math.min(y, 1.648));
    if (!p) return;
    p[1] = Math.min(y, p[1] + 0.012);
    const n = V.norm(V.add(normalOf(base, p), V.mul(view, 0.7)));
    p.splice(0, 3, ...V.mad(p, n, 0.008));                                        // over the folds of the shift
    heart.push([...V.mad(p, n, -0.002), R * 0.7]);
    if (kind === 'leaf') list.push(leaf(V.mad(p, n, 0.005), M3.apply(M3.rotZ(-150 + i * 47), [0, 1, 0]), n, R, R * 0.5));
    else if (kind === 'bud') list.push(bud(V.mad(p, n, R * 0.45), [0.1, -1, 0.15], R, 320 + i));
    else if (kind === 'ring') list.push(ringFlower(V.mad(p, n, R * 0.35), n, R, 320 + i));
    else if (kind === 'floret') list.push(floret(V.mad(p, n, R * 0.45), n, R, 320 + i));
    else list.push(rose(V.mad(p, n, R * 0.45), kind === 'ball' ? V.norm(V.add(n, [0.2, 0.6, 0])) : n, R, 320 + i, kind === 'ball' ? { hole: 0.1, flat: 1, deep: 0.13, step: 0.6 } : { hole: 0.26, flat: 0.72, deep: 0.13, step: 0.55 }));
  });
  // a pad of leaves under them ties the bunch to the cloth
  return add(union(0.012, ...heart.map(([x, y, z, r]) => sphere([x, y, z], r))), list.map((f) => [f, 0.003]));
}

/** The museum photograph as a camera (in the frame of the clay, before it is set on y = 0), and one of its pixels as a point of the head at depth z. */
const inHead = (v) => V.mul(M3.apply(M3.transpose(HEAD_R), v), 1 / HEAD_S);
const seen = (field, x, y) => { const { o, d } = CAMERA.ray(280 + x / 5, 30 + y / 5), a = inHead(V.sub(o, J.head)), b = V.norm(inHead(d)), t0 = -V.dot(a, b) - 0.3, t = castRay(field, V.mad(a, b, t0), b, 0.6); return t < 0 ? null : V.mad(a, b, t0 + t); };

/** Head, hair and the wreath of roses in the frame of the head. The face is a girl's, round and full: the forehead goes on into a short nose
    almost without a dent, a small soft mouth, a round chin that stands back over a full throat. */
export function headAndHairLocal() {
  const f = add(portrait('maiden', {
    high: { brow: 0.0235, eye: 0.0055, nose: -0.044, mouth: -0.0632, chin: -0.1105, crown: 0.126 }, eye: { gap: 0.0325, w: 0.0155 },
    nose: { root: 0.0146, tip: 0.0186, up: 0.0014, hump: -0.0004 }, mouth: { w: 0.0222, full: 0.0031, lower: 0.0086 }, chin: { under: 0.007 } }),
    [[ear(1, [0.0735, -0.012, -0.004], 0.98), 0.005], [ear(-1, [0.0735, -0.012, -0.004], 0.98), 0.005]]);
  const capC = [0, 0.038, -0.018], capR = [0.0875, 0.1, 0.108];
  const out = (p) => V.norm([(p[0] - capC[0]) / capR[0] ** 2, (p[1] - capC[1]) / capR[1] ** 2, (p[2] - capC[2]) / capR[2] ** 2]);
  /** a point on the hair: azimuth from the face (degrees, + to her left), elevation, height over the cap */
  const on = (az, el, lift = 0) => {
    const a = az * Math.PI / 180, e = el * Math.PI / 180;
    const p = [capC[0] + Math.sin(a) * Math.cos(e) * capR[0], capC[1] + Math.sin(e) * capR[1], capC[2] + Math.cos(a) * Math.cos(e) * capR[2]];
    return V.mad(p, out(p), lift);
  };
  // the hair is one mass, fuller over the temples, that leaves the face free along a slanting line; it is combed back from the parting in soft waves to the nape
  const full = union(0.024, ellipsoid(capC, capR), ...[1, -1].map((s) => ellipsoid([0.072 * s, 0.03, -0.012], [0.031, 0.05, 0.05], M3.rotZ(-8 * s)))), P0 = [0, 0.125, 0.035], N0 = [0, -0.052, -0.112], ax = V.norm(V.sub(N0, P0)), e2 = V.cross([1, 0, 0], ax);
  const mass = intersect(full, plane([0, 0.05, 0.062], [0, -0.62, 1]), 0.012), flow = (x, y, z) => {
    const q = V.sub([x, y, z], P0), u = V.dot(q, ax), a = Math.atan2(q[0], -V.dot(q, e2)), r = Math.hypot(q[0], V.dot(q, e2));
    return [a * 4.2 + 0.3 * Math.sin(u / 0.062 * 6.283 + 1.6 * Math.abs(a)) + 0.2 * Math.sin(5 * a), u, smoothstep(0.012, 0.035, r)];
  };
  const cap = waved(mass, { flow, deep: 0.0078, fine: 0.2, teeth: 3, swell: 0.0016, every: 0.062, seed: 12 });
  const locks = [];
  // short curls that have come loose in front of the ears and on the nape
  for (const s of [1, -1]) for (const [az, el, d, r, h, i] of [[62, 4, -13, 0.0078, 1, 0], [67, -7, -15, 0.0084, -1, 1], [74, -17, -14, 0.0074, 1, 2], [57, 15, -10, 0.0068, -1, 3], [122, -34, -13, 0.0088, 1, 4], [138, -40, -12, 0.0088, -1, 5]])
    locks.push(waveLock([[az + 13, el + 4, 0.002, 0.7], [az + 5, el + 1, 0.0045, 1], [az - 3, el + d * 0.35, 0.005, 1], [az - 6, el + d * 0.8, 0.004, 0.8], [az - 2 * h, el + d * 1.05, 0.003, 0.42]].map(([a, e, l, k]) => [...on(a * s, e, l), r * k]), out, { strands: 3, wind: 0.5, phase: i }));
  // the knot of hair low on the nape (the locks that fall from it on the shoulders are tresses())
  const knot = [];
  for (let i = 0; i < 5; i++) {
    const a = i * 72 * Math.PI / 180, c = [Math.cos(a) * 0.017, -0.034 + Math.sin(a) * 0.014, -0.113];
    knot.push(ellipsoid(c, [0.019, 0.013, 0.02], M3.rotZ(i * 72 + 60)));
  }
  locks.push(union(0.003, ...knot));

  // the wreath: heavy blooms of several kinds round the head, close over the brow, looser behind; buds hang over the ears
  const pad = union(0.02, ellipsoid(capC, capR), ...[0, 1, 2, 3, 4, 5, 6, 7].map((k) => ellipsoid(on(k * 45, 36, 0.0), [0.026, 0.014, 0.026]))), cover = add(pad, locks.map((l) => [l, 0.005])), fl = [], used = [], e = 2e-3;
  const land = (p) => { const n = normal(p), q = V.mad(p, n, 0.06), t = castRay(cover, q, V.mul(n, -1), 0.09); return t < 0 ? p : V.mad(q, n, -t); };       // down on the hair
  const normal = (p) => V.norm([pad(p[0] + e, p[1], p[2]) - pad(p[0] - e, p[1], p[2]), pad(p[0], p[1] + e, p[2]) - pad(p[0], p[1] - e, p[2]), pad(p[0], p[1], p[2] + e) - pad(p[0], p[1], p[2] - e)]);
  const set = (kind, p, R, i, c = null) => {
    if (!p) return;
    const n = normal(p); c = c || V.mad(p, n, R * 0.36); used.push([...c, R]);
    fl.push(kind === 'ring' ? ringFlower(c, n, R, 40 + i) : kind === 'bud' ? bud(c, V.norm(V.add(n, [0, -0.5, 0])), R, 40 + i) : kind === 'cup' ? anemone(c, n, R, 40 + i) : kind === 'ball' ? rose(c, V.norm(V.add(n, [0, 0.3, 0])), R, 40 + i, { hole: 0.1, flat: 0.96, deep: 0.13, step: 0.62 })
      : kind === 'floret' ? floret(c, n, R, 40 + i) : kind === 'leaf' ? leaf(V.mad(p, n, R * 0.2), V.add(V.cross(n, [0, 1, 0]), [0, 0.7 * Math.sin(i * 2.4), 0]), n, R, R * 0.5) : rose(c, n, R, 40 + i, { hole: 0.24, step: 0.56, deep: 0.13, flat: 0.8 }));
  };
  // what the photograph shows: [kind, column, row of the enlargement, radius]
  [['rose', 635, 240, 0.0265], ['ring', 355, 225, 0.0235], ['ball', 215, 395, 0.0235], ['ball', 150, 605, 0.019], ['cup', 540, 95, 0.0195], ['bud', 475, 200, 0.0165], ['ball', 688, 165, 0.0175], ['floret', 705, 215, 0.013], ['leaf', 590, 170, 0.021], ['cup', 610, 135, 0.0175], ['ring', 420, 130, 0.0185], ['ball', 290, 150, 0.021], ['floret', 555, 185, 0.0125], ['leaf', 425, 285, 0.02], ['ring', 245, 270, 0.0165], ['leaf', 610, 100, 0.021]]
    .forEach(([kind, x, y, R], i) => { const c = seen(offset(cover, R * (kind === 'leaf' ? 0.2 : kind === 'rose' ? 0.12 : 0.3)), x, y); set(kind, c, R, i, c); });
  // her left side and the back
  [['rose', 34, 26, 0.0205], ['cup', 60, 33, 0.022], ['ball', 84, 22, 0.021], ['ring', 104, 36, 0.0205], ['rose', 128, 32, 0.0225], ['cup', 156, 40, 0.0205], ['rose', 184, 36, 0.0225], ['ring', 211, 40, 0.0195], ['ball', 236, 33, 0.0205], ['bud', 90, -4, 0.0175], ['ball', 98, -26, 0.018], ['leaf', 72, 10, 0.022],
    ['ring', 50, 56, 0.018], ['ball', 88, 58, 0.018], ['cup', 128, 57, 0.018], ['ball', 168, 62, 0.018], ['rose', 206, 60, 0.018], ['ball', 246, 58, 0.018], ['rose', 20, 80, 0.018], ['ring', 200, 82, 0.0165]].forEach(([kind, az, el, R], i) => set(kind, land(on(az, el)), R, 20 + i));
  // small ones and leaves in the gaps
  for (let i = 0; i < 160; i++) {
    const az = 360 * ((i * 0.618034) % 1), el = 28 + 46 * ((i * 0.754878) % 1), R = 0.0125 + 0.004 * hash(i, 81), p = land(on(az, el));
    if (Math.abs(((az + 180) % 360) - 180) < 42 && el < 44) continue;                    // the forehead stays clear
    if (used.some((t) => Math.hypot(t[0] - p[0], t[1] - p[1], t[2] - p[2]) < (t[3] + R) * 0.74)) continue;
    set(['leaf', 'floret', 'leaf', 'ball'][i % 4], p, R, 60 + i);
  }
  const hair = add(cap, [...locks.map((l) => [l, 0.005]), ...fl.map((r) => [r, 0.002])]);
  return add(f, [[hair, 0.004]]);
}

/** Two long locks that fall from the knot: one behind her right shoulder, one behind the clasp on her left. */
function tresses() {
  const out = (p) => V.norm([(p[0] - 0.01) * 0.6, 0.35, p[2] + 0.02]);
  const root = headAt([0, -0.045, -0.108]);
  return union(0.002,
    waveLock([[...root, 0.016], [-0.056, 1.708, -0.092, 0.02], [-0.07, 1.658, -0.082, 0.0235], [-0.094, 1.61, -0.084, 0.024], [-0.106, 1.555, -0.099, 0.021], [-0.092, 1.5, -0.112, 0.015], [-0.076, 1.46, -0.115, 0.004]], out, { strands: 5, wind: 0.9, waves: 2.4, wave: 0.5, steps: 30 }),
    waveLock([[...headAt([-0.006, -0.05, -0.108]), 0.012], [-0.018, 1.69, -0.103, 0.015], [-0.034, 1.635, -0.1, 0.017], [-0.05, 1.585, -0.108, 0.016], [-0.05, 1.54, -0.119, 0.012], [-0.036, 1.503, -0.121, 0.005]], out, { strands: 3, wind: 1.2, waves: 2.1, wave: 0.5, phase: 2.3, steps: 24 }),
    waveLock([[...headAt([0.03, -0.052, -0.1]), 0.015], [0.022, 1.715, -0.094, 0.018], [0.052, 1.678, -0.072, 0.02], [0.07, 1.65, -0.062, 0.021], [0.082, 1.622, -0.072, 0.021], [0.09, 1.575, -0.1, 0.018], [0.074, 1.51, -0.115, 0.004]], out, { strands: 4, wind: 1.1, waves: 2.2, wave: 0.5, phase: 1.1, steps: 28 }));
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
  if (want('panel')) parts.push([handmade(panel()), 0.003]);
  if (want('shift')) parts.push([handmade(shift()), 0.006]);
  const flesh = [...(want('bust') ? [bust()] : []), ...(want('hands') ? [hands()] : [])];             // the hand grows out of the arm in a soft curve, and stands off the cloth sharply
  if (want('head')) parts.push([headAndHair(), 0.02], [tresses(), 0.004]);
  if (want('pouch')) parts.push([handmade(pouch()), 0.003]);
  if (want('hands')) parts.push([grip(), 0.007]);
  if (flesh.length) parts.push([flesh[1] ? add(flesh[0], [[flesh[1], 0.012]]) : flesh[0], 0.003]);
  if (want('flowers')) parts.push([move(heap(), M3.ident(), mus(-0.002, 0.002, 0.009)), 0.003], [clasp(), 0.003], [posy(), 0.003]);
  const [first, ...rest] = parts;
  return move(add(first[0], rest), M3.ident(), [0, -SLAB_LOW, -SLAB_Z]);      // the slab on y = 0, over the middle of the die
}

/** What `sculpt.mjs --views=` can show. */
export const VIEWS = {
  // the museum photograph: 799 x 1200, 1.82 mm per pixel, the statue axis at pixel column 360
  museum: { yaw: -16, pitch: 1, target: [0.069, 0.943, 0.006], span: 2.184, dist: 7, aspect: 799 / 1200 },
  front: { yaw: 0, target: [0.02, 1.0, 0], span: 2.15, dist: 7, aspect: 0.5 },
  left: { yaw: 90, target: [0.02, 1.0, 0], span: 2.15, dist: 7, aspect: 0.5 },
  right: { yaw: -90, target: [0.02, 1.0, 0], span: 2.15, dist: 7, aspect: 0.5 },
  back: { yaw: 180, target: [0.02, 1.0, 0], span: 2.15, dist: 7, aspect: 0.5 },
  backL: { yaw: 145, target: [0.02, 1.0, 0], span: 2.15, dist: 7, aspect: 0.5 },
  backR: { yaw: -145, target: [0.02, 1.0, 0], span: 2.15, dist: 7, aspect: 0.5 },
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
