#!/usr/bin/env node
/**
 * Флора (ЛС-57, Г. Мейеринг, Summer Garden): the statue as one implicit sculpt.
 *
 *   node scripts/sculpt/flora.mjs --bake --master=.shots/sculpt-a/master/flora-master.sclp
 *        the full run at 1.5 mm cells: the dense master (about 4.8 M triangles, not for the repository) and the baked
 *        levels near / near-80k / mid / far in src/cities/spb/landmarks/summer-garden/flora/ (two threads; 7 to 10
 *        minutes by the clock on a machine shared by a dozen jobs)
 *   node scripts/sculpt/flora.mjs --cell=4 --preview=.shots/sculpt-a/p.png [--views=museum,front,left,back,right]
 *        a quick look at the whole figure;  --parts=head,bust  and  --box=x0,y0,z0,x1,y1,z1  narrow it down
 *   node scripts/sculpt/flora.mjs --from=<master.sclp> --preview=p.png --views=hf,bust,apron     draw a saved master
 *   node scripts/sculpt/flora.mjs --from=<master.sclp> --bake=<dir>                             bake it again
 *   options: --threads=2  --focus=10 (how much more the face counts in the lower levels)
 *            --safety=1.25 (octree margin)  --floor=0.1 --gamma=1.8 --gain=1.02 (the baked shading)
 *
 * Frame: metres, y up, the slab stands on y = 0 and is centred on the axis, she faces +z, her left is +x.
 * Everything here was shaped by eye against the museum photographs (.shots/w3h-refs/summer-garden/ls57-flora);
 * nothing is computed from them.
 */
import { fileURLToPath } from 'node:url';
import { isMainThread } from 'node:worker_threads';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { V, M3, sphere, ellipsoid, cone, sweep, box, union, add, carve, intersect, move, scale, plane, bounded, offset, displace, noise3, hash, castRay } from './lib/sdf.js';
import { foot, hand, limb } from './lib/anatomy.js';
import { face, ear } from './lib/face.js';
import { waveLock } from './lib/hair.js';
import { rose, floret, leaf, ringFlower, bud } from './lib/flowers.js';
import { drawFrom, drawRound, roll, column, under, all, lineThrough, relief, hollowed } from './lib/cloth.js';
import { sculpt, shade, bakeLevel, lockExtremes, keepLargest, parseArgs } from './lib/build.js';
import { writeMaster, readAny } from './lib/pack.js';

export const BOUNDS = [-0.36, -0.01, -0.3, 0.42, 2.07, 0.3];
const SLAB = 0.12;
const MUSEUM = -16;      // the azimuth of the museum photograph, the main record of the drapery: (u, y) below are its axes

/* The pose, read off the museum photograph (camera 16 degrees to her right) and the frontal garden view. */
const J = {
  kneeR: [-0.045, 0.605, 0.06], ankleR: [-0.132, 0.205, 0.035], hipR: [-0.05, 1.05, 0.0],
  kneeL: [0.08, 0.62, 0.05], ankleL: [0.028, 0.205, 0.008], hipL: [0.125, 1.07, -0.01],
  shR: [-0.148, 1.55, 0.0], elbowR: [-0.172, 1.315, -0.058], wristR: [-0.138, 1.186, 0.106],
  shL: [0.158, 1.562, -0.028], elbowL: [0.244, 1.35, -0.08], wristL: [0.296, 1.425, 0.1],
  head: [0.012, 1.819, 0.004],
};
const HEAD_S = 1.185;                                          // her head is large for the figure, on a full neck
const HEAD_R = M3.mul(M3.euler(36, -0.5, 0), M3.rotZ(-6));      // turned to her left, the chin level, tipped to her left
export const headAt = (p) => V.add(J.head, M3.apply(HEAD_R, V.mul(p, HEAD_S)));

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

/** Set the finished figure on its base: the slab on y = 0 and over the middle of the die, two metres high in all. */
function settle(mesh) {
  let top = 0;
  for (let i = 1; i < mesh.pos.length; i += 3) top = Math.max(top, mesh.pos[i]);
  let low = Infinity;
  for (let i = 1; i < mesh.pos.length; i += 3) low = Math.min(low, mesh.pos[i]);
  const s = 1.999 / (top - low);                                                   // the level format ends just short of 2 m
  for (let i = 0; i < mesh.pos.length; i += 3) { mesh.pos[i] *= s; mesh.pos[i + 1] = (mesh.pos[i + 1] - low) * s; mesh.pos[i + 2] = (mesh.pos[i + 2] - SLAB_Z) * s; }
  return { s, low };
}

/* ------------------------------------------------------------------------------------------------ the nude */

/** Chest, shoulders, neck and arms: broad soft forms that run into each other. */
function bust() {
  const chest = column([[1.2, 0.03, 0.0, 0.12, 0.09], [1.32, 0.025, 0.0, 0.125, 0.098], [1.42, 0.015, 0.0, 0.135, 0.102], [1.5, 0.008, -0.006, 0.143, 0.098], [1.56, 0.004, -0.014, 0.134, 0.083], [1.6, 0.002, -0.02, 0.1, 0.066], [1.635, 0.0, -0.022, 0.04, 0.036]], { cap: 0.03 });
  const nape = limb([[0.0, 1.58, -0.03, 0.066], [0.008, 1.66, -0.024, 0.0625], [0.013, 1.72, -0.012, 0.0595], [...headAt([0, -0.045, -0.02]), 0.058]]);
  const slope = (sh, s) => limb([[0.03 * s, 1.6, -0.03, 0.044], [0.085 * s, 1.589, -0.024, 0.046], [sh[0] * 0.98, sh[1] + 0.006, sh[2], 0.053]]);
  // the breast is broad and low: a flattened dome that rests on the band, with a clear fold towards the arm
  const breastR = union(0.035, ellipsoid(mus(-0.0395, 1.483, 0.088), [0.059, 0.054, 0.046], M3.rotY(MUSEUM - 8)), ellipsoid(mus(-0.034, 1.53, 0.062), [0.054, 0.058, 0.032], M3.rotY(MUSEUM)));
  const breastL = union(0.03, ellipsoid([0.074, 1.516, 0.042], [0.06, 0.068, 0.044], M3.rotY(14)), ellipsoid([0.074, 1.496, 0.063], [0.05, 0.048, 0.04], M3.rotY(14)));
  const torso = add(chest, [[nape, 0.04], [slope(J.shR, -1), 0.04], [slope(J.shL, 1), 0.04], [breastR, 0.034], [breastL, 0.032],
    // the collar bones, just felt, and the muscles that turn the head
    [limb([[-0.012, 1.612, 0.036, 0.008], [-0.06, 1.617, 0.034, 0.0075], [-0.115, 1.6, 0.014, 0.01]]), 0.026],
    [limb([[0.022, 1.614, 0.034, 0.008], [0.07, 1.62, 0.026, 0.0075], [0.12, 1.608, 0.004, 0.01]]), 0.026],
    [limb([[...headAt([-0.05, -0.05, -0.014]), 0.012], [-0.012, 1.69, 0.024, 0.013], [0.002, 1.625, 0.032, 0.01]]), 0.022]]);
  const armR = limb([[...V.add(J.shR, [0.012, 0.002, 0]), 0.056], [...V.add(V.lerp(J.shR, J.elbowR, 0.35), [0, 0, 0.006]), 0.0535], [...V.lerp(J.shR, J.elbowR, 0.7), 0.049], [...V.add(J.elbowR, [0, 0, -0.002]), 0.047], [...V.lerp(J.elbowR, J.wristR, 0.3), 0.0485], [...V.lerp(J.elbowR, J.wristR, 0.68), 0.0395], [...J.wristR, 0.031], [...mus(-0.095, 1.165, 0.136), 0.022]]);
  const armL = limb([[...V.add(J.shL, [-0.012, 0.002, 0]), 0.056], [...V.add(V.lerp(J.shL, J.elbowL, 0.4), [0, 0, 0.004]), 0.0525], [...V.lerp(J.shL, J.elbowL, 0.75), 0.0485], [...J.elbowL, 0.046], [...V.lerp(J.elbowL, J.wristL, 0.3), 0.0475], [...V.lerp(J.elbowL, J.wristL, 0.7), 0.039], [...J.wristL, 0.0305], [...inHandL([0, 0.035, -0.002]), 0.021]]);
  const body = add(torso, [[armR, 0.045], [armL, 0.045]]), d = drawFrom(body, 0, MUSEUM);
  return relief(body, [
    { draw: d, sharp: 0.45, life: 0, knots: [[-0.112, 1.565, 0.012, 0.014, -0.001], [-0.107, 1.525, 0.013, 0.018, -0.004], [-0.104, 1.48, 0.013, 0.018, -0.006], [-0.102, 1.43, 0.012, 0.015, -0.007]] },          // between breast and arm
    { draw: d, sharp: 0, life: 0, knots: [[0.022, 1.55, 0.024, 0.022, -0.0005], [0.029, 1.5, 0.026, 0.022, -0.0035], [0.028, 1.45, 0.024, 0.02, -0.004]] },
    { draw: d, sharp: 0.1, life: 0, knots: [[-0.047, 1.4815, 0.0095, 0.0095, 0.0013], [-0.0465, 1.482, 0.0095, 0.0095, 0.0013]] }]);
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
  const finger = (list, tip) => {
    const p = list.map((q) => m(...q)), e = p[p.length - 1], a = p[p.length - 2], dir = V.norm(V.sub(e, a));
    const out = V.norm([-0.35, 0.15, 1]), n = V.norm(V.sub(out, V.mul(dir, V.dot(out, dir))));
    return add(limb(p, (p.length - 1) * 4), [
      ...list.slice(1, -1).map((q) => [sphere(V.mad(mus(q[0], q[1], q[2]), n, 0.001), q[3] * 0.92), 0.008]),                       // the joints, just felt
      ...(tip ? [[ellipsoid(V.add(V.mad(e, dir, 0.0005), V.mul(n, e[3] * 0.62)), [e[3] * 0.72, e[3] * 1.05, e[3] * 0.36], M3.alongY(dir, n)), 0.0012]] : [])]);   // the nail
  };
  const back = union(0.02,
    limb([[...J.wristR, 0.031], m(-0.096, 1.163, 0.138, 0.0265)]),
    ellipsoid(mus(-0.092, 1.16, 0.139), [0.042, 0.032, 0.022], M3.mul(M3.rotY(MUSEUM), M3.mul(M3.rotZ(14), M3.rotX(24)))),
    limb([m(-0.127, 1.17, 0.124, 0.02), m(-0.128, 1.15, 0.132, 0.015)]),
    limb([m(-0.075, 1.188, 0.13, 0.018), m(-0.056, 1.165, 0.14, 0.014)]));
  return add(back, [
    [finger([[-0.126, 1.158, 0.132, 0.012], [-0.1315, 1.122, 0.142, 0.0098], [-0.1265, 1.096, 0.142, 0.0085], [-0.12, 1.077, 0.136, 0.007]], true), 0.009],            // the little finger
    [finger([[-0.1, 1.158, 0.145, 0.013], [-0.1045, 1.11, 0.1655, 0.0107], [-0.1025, 1.072, 0.1675, 0.0093], [-0.098, 1.047, 0.162, 0.0074]], true), 0.009],            // the ring finger
    [finger([[-0.078, 1.166, 0.147, 0.013], [-0.06, 1.123, 0.1685, 0.0108], [-0.053, 1.092, 0.1705, 0.0095], [-0.0495, 1.072, 0.166, 0.0077]], true), 0.009],            // the middle one
    [finger([[-0.06, 1.177, 0.143, 0.013], [-0.0385, 1.144, 0.158, 0.011], [-0.028, 1.12, 0.154, 0.0098], [-0.026, 1.104, 0.142, 0.0085]], false), 0.009],              // the first goes under the fold
    [limb([[...mus(-0.07, 1.19, 0.118), 0.016], [...mus(-0.045, 1.155, 0.118), 0.0135], [...mus(-0.03, 1.12, 0.122), 0.0115], [...mus(-0.026, 1.095, 0.126), 0.009]]), 0.01],   // the thumb behind the cloth
    // the tendons of the back of the hand
    [limb([m(-0.1, 1.186, 0.157, 0.003), m(-0.0985, 1.165, 0.1615, 0.0035)]), 0.012],
    [limb([m(-0.086, 1.188, 0.157, 0.003), m(-0.08, 1.17, 0.1615, 0.0035)]), 0.012],
  ]);
}

function hands() {
  const left = hand(J.wristL, HAND_L, {
    curl: [[64, 84, 56], [70, 88, 56], [74, 88, 56], [78, 86, 54]], spread: [2, 0, -1, -3],
    thumb: [[0.7, 0.5, -0.5], [0.72, 0.52, -0.45], [0.55, 0.8, -0.2]],
  }, 1, 1.18);
  return union(0, handRight(), left);
}

/** The posy in her left hand: a tight bunch of small roses over the fist, the cut stems below it. */
function posy() {
  const up = M3.apply(HAND_L, [1, 0, 0]);
  const c = inHandL([0.0, 0.085, -0.03]);                      // where the stems pass through the fist
  const stem = intersect(cone(V.mad(c, up, -0.075), V.mad(c, up, 0.05), 0.013, 0.011), plane(V.mad(c, up, -0.074), V.mul(up, -1)), 0.002);
  const top = V.mad(c, up, 0.064);
  const side = M3.apply(HAND_L, [0, 1, 0]), fwd = M3.apply(HAND_L, [0, 0, -1]);
  const list = [[0, 0, 0.03, 0.03], [0.034, 0.004, 0.0, 0.026], [-0.033, 0.006, 0.002, 0.026], [0.002, 0.036, -0.002, 0.025], [0.004, -0.034, 0.0, 0.025], [0.026, 0.03, 0.018, 0.02], [-0.026, -0.026, 0.018, 0.02], [0.028, -0.028, 0.012, 0.019], [-0.029, 0.03, 0.012, 0.019]];
  const fl = list.map(([a, b, h, R], i) => {
    const p = V.add(top, V.add(V.add(V.mul(side, a), V.mul(fwd, b)), V.mul(up, h)));
    return rose(p, V.norm(V.add(V.mul(up, 0.75), V.add(V.mul(side, a * 28), V.mul(fwd, b * 28)))), R, 90 + i, { deep: 0.15, step: 0.58 });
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
const handmade = (f, amp = 1) => displace(f, (x, y, z) => amp * (0.0009 * noise3(x * 13, y * 9, z * 13) + 0.00022 * noise3(x * 47 + 7, y * 40, z * 47)), amp * 0.0012, 0.009);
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
  const mass = union(0.03, column([[0.84, 0.06, -0.034, 0.224, 0.156], [0.92, 0.065, -0.026, 0.222, 0.162], [1.0, 0.075, -0.014, 0.214, 0.163], [1.08, 0.09, 0.0, 0.196, 0.158], [1.16, 0.09, 0.01, 0.178, 0.148], [1.24, 0.072, 0.014, 0.158, 0.133], [1.32, 0.052, 0.011, 0.144, 0.12], [1.4, 0.038, 0.008, 0.144, 0.117], [1.46, 0.03, 0.006, 0.148, 0.114], [1.53, 0.02, -0.006, 0.15, 0.1], [1.59, 0.02, -0.018, 0.13, 0.078], [1.64, 0.03, -0.024, 0.09, 0.055]], { cap: 0.02 }),
    ellipsoid([0.078, 1.485, 0.062], [0.066, 0.075, 0.052], M3.rotY(14)),                                         // her left breast under the cloth
    limb([[0.07, 1.6, -0.026, 0.052], [0.115, 1.594, -0.028, 0.0575], [0.16, 1.57, -0.03, 0.062]]),                                     // her left shoulder
    ellipsoid([0.1, 1.15, 0.066], [0.12, 0.11, 0.09]));                                                       // the belly and the hip she stands on
  const d = drawFrom(mass, 0, MUSEUM), b = drawRound(mass, 0, 0.04, 0);
  const s = (sharp, ...knots) => ({ draw: d, knots, sharp }), r = (sharp, ...knots) => ({ draw: b, knots, sharp });
  const f = [
    // the deep pleats beside her right arm, drawn down to the hand
    s(0.3, [-0.099, 1.41, 0.007, 0.007, -0.004], [-0.093, 1.34, 0.009, 0.009, -0.009], [-0.082, 1.25, 0.011, 0.01, -0.01], [-0.066, 1.165, 0.012, 0.01, -0.009], [-0.056, 1.1, 0.012, 0.01, -0.006]),
    s(0.4, [-0.085, 1.408, 0.006, 0.006, 0.004], [-0.08, 1.33, 0.008, 0.008, 0.007], [-0.069, 1.245, 0.009, 0.009, 0.008], [-0.055, 1.17, 0.01, 0.01, 0.006], [-0.046, 1.11, 0.01, 0.01, 0.002]),
    s(0.3, [-0.071, 1.405, 0.005, 0.005, -0.003], [-0.067, 1.32, 0.007, 0.007, -0.006], [-0.056, 1.23, 0.008, 0.009, -0.006], [-0.042, 1.15, 0.008, 0.01, -0.003]),
    s(0.35, [-0.059, 1.404, 0.006, 0.006, 0.003], [-0.0565, 1.32, 0.008, 0.01, 0.006], [-0.046, 1.22, 0.01, 0.014, 0.006], [-0.03, 1.13, 0.012, 0.018, 0.002]),
  ];
  // the fine pleats under the band: close, unequal, each with its own length, some running far down over the belly
  for (let i = 0; i < 13; i++) {
    const u = -0.045 + i * 0.0098 + (hash(i, 1) - 0.5) * 0.004, y0 = NECK(u) - 0.003, long = hash(i, 2), len = 0.08 + 0.17 * long * long + (i % 4 === 1 ? 0.08 : 0), drift = (u + 0.05) * (0.12 + 0.5 * len) + (hash(i, 3) - 0.5) * 0.008;
    const h = 0.45 + 0.55 * hash(i, 4), w = 0.0056 + 0.0026 * hash(i, 5);
    f.push(s(0.45, [u, y0, w * 0.8, w * 0.8, 0.0032 * h], [u + drift * 0.2, y0 - len * 0.3, w, w * 1.1, 0.0038 * h], [u + drift * 0.55, y0 - len * 0.65, w * 1.3, w * 1.5, 0.0026 * h], [u + drift, y0 - len, w * 1.5, w * 1.8, 0.0002]));
  }
  // the long folds from the clasp: down over her left breast, round the belly to the hip and the flowers
  [[0.096, 1.55, 0.09, 1.44, 0.093, 1.34, 0.118, 1.22, 0.142, 1.1, 0.4, 0.011], [0.105, 1.56, 0.105, 1.45, 0.112, 1.35, 0.15, 1.225, 0.176, 1.1, 1, 0.013], [0.114, 1.565, 0.123, 1.46, 0.13, 1.37, 0.172, 1.25, 0.202, 1.1, 0.5, 0.012], [0.122, 1.57, 0.141, 1.47, 0.146, 1.38, 0.192, 1.26, 0.226, 1.1, 1.1, 0.012], [0.132, 1.575, 0.161, 1.47, 0.163, 1.38, 0.208, 1.27, 0.246, 1.12, 0.6, 0.011]].forEach((q) => {
    const h = 0.0048 * q[10], w = q[11];
    f.push(s(0.35, [q[0], q[1], w * 0.45, w * 0.45, h * 0.5], [q[2], q[3], w * 0.8, w * 0.9, h * 0.8], [q[4], q[5], w, w * 1.15, h * 0.85], [q[6], q[7], w * 1.4, w * 1.9, h * 0.55], [q[8], q[9], w * 1.4, w * 1.7, h * 0.55], [q[8] + 0.012, q[9] - 0.08, w * 1.2, w * 1.3, h * 0.7]));
  });
  [[0.098, 1.5, 0.1, 1.37, 0.13, 1.23, 0.158, 1.1, 1], [0.132, 1.47, 0.137, 1.36, 0.18, 1.24, 0.214, 1.1, 1]].forEach((q) => f.push(s(0.15, [q[0], q[1], 0.008, 0.008, -0.002], [q[2], q[3], 0.011, 0.011, -0.0042], [q[4], q[5], 0.016, 0.016, -0.0028], [q[6], q[7], 0.014, 0.014, -0.0022])));
  f.push(s(0.3, [0.142, 1.6, 0.006, 0.007, 0.002], [0.158, 1.55, 0.009, 0.011, 0.005], [0.166, 1.49, 0.011, 0.013, 0.005], [0.17, 1.43, 0.011, 0.012, 0.002]), s(0.3, [0.155, 1.605, 0.006, 0.008, 0.002], [0.178, 1.56, 0.01, 0.012, 0.006], [0.196, 1.5, 0.012, 0.013, 0.004]));
  // the front of the belly is nearly smooth: broad shallow planes that turn into short folds where the flowers press on the cloth
  f.push(s(0.05, [-0.01, 1.3, 0.024, 0.026, 0.001], [0.0, 1.2, 0.028, 0.03, 0.004], [0.02, 1.1, 0.024, 0.026, 0.004]), s(0.05, [0.04, 1.33, 0.022, 0.024, -0.001], [0.056, 1.22, 0.028, 0.03, -0.004], [0.082, 1.11, 0.026, 0.028, -0.004]),
    s(0.3, [0.05, 1.16, 0.008, 0.01, 0.0], [0.058, 1.12, 0.01, 0.012, 0.004], [0.066, 1.07, 0.011, 0.013, 0.005]), s(0.3, [0.108, 1.18, 0.009, 0.011, 0.0], [0.116, 1.13, 0.011, 0.012, 0.005], [0.122, 1.08, 0.011, 0.012, 0.006]));
  // the back: the cloth hangs from the band in long folds that are drawn across to the hip bearing the weight
  [[104, 1.52, 1.2, 0, 14], [124, 1.52, 0.65, 1, 18], [147, 1.54, 1.45, 0, 14], [163, 1.54, 0.6, 1, 12], [188, 1.52, 1.35, 1, 4], [211, 1.5, 0.7, 0, -5], [228, 1.49, 1.3, 1, -10], [252, 1.46, 0.9, 0, -14]].forEach(([th, y, g, soft, sw], i) => {
    const q = (hash(i, 11) - 0.5) * 11, w = 0.012 + 0.009 * g, h = 0.0085 * g;
    f.push(r(0.35, [th, y, w * 0.4, w * 0.4, h * 0.4], [th + sw * 0.25 + q * 0.4, 1.42, w * 0.8, w * 0.8, h * 0.8], [th + sw * 0.6 + q, 1.3, w, w * 1.2, h], [th + sw * 0.95 - q * 0.3, 1.17, w * 1.3, w * 1.2, h * 1.25], [th + sw * 1.1 + q * 0.5, 1.04, w * 1.5, w * 1.4, h * 1.5], [th + sw * 1.15, 0.88, w * 1.6, w * 1.6, h * 1.7]));
    if (soft) f.push(r(0.1, [th + 9, 1.4, w * 0.6, w * 0.6, -h * 0.2], [th + 9 + sw * 0.7, 1.25, w, w, -h * 0.8], [th + 9 + sw, 1.1, w * 1.2, w * 1.2, -h * 1.1], [th + 9 + sw, 0.9, w * 1.3, w * 1.3, -h * 1.2]));
  });
  // her left side, under the raised arm: folds that fall from the armpit and swing forward over the hip
  [[57, 1.42, 0.8, 8], [71, 1.44, -0.9, 8], [84, 1.45, 1.3, 5]].forEach(([th, y, g, sw]) => { const w = 0.017, h = 0.0085 * g;
    f.push(r(0.25, [th, y, w * 0.5, w * 0.5, h * 0.2], [th + 1, y - 0.1, w * 0.8, w * 0.8, h * 0.8], [th - sw * 0.4, y - 0.21, w, w * 1.1, h], [th - sw * 0.8, y - 0.32, w * 1.2, w * 1.3, h * 1.1], [th - sw * 0.6, y - 0.43, w * 1.3, w * 1.4, h * 1.3], [th - sw * 0.2, y - 0.53, w * 1.3, w * 1.3, h * 1.4])); });
  // it ends behind in a loose overfold with a wandering hem, hollow underneath
  const hemAt = (x, z) => { const t = Math.atan2(x - 0.05, z) * 2, r = Math.min(1, Math.max(0, (z + 0.11) / 0.07)) * Math.min(1, Math.max(0, (x - 0.17) / 0.06)); const q = Math.min(1, Math.max(0, (z - 0.02) / 0.05)); return 0.1 * r * r + 0.09 * q * q * (1 - r) + 0.925 + 0.014 * Math.sin(t * 3 + 1) + 0.009 * Math.sin(t * 5.3) - 0.05 * (x - 0.05); };
  const folded = relief(mass, f), lift = under((x, z) => hemAt(x, z) + 0.05, { steep: 0.6 }), behind = (x, y, z) => Math.max(lift(x, y, z), z + 0.012);
  behind.b = lift.b;
  const body = intersect(hollowed(folded, 0.012, behind), under(hemAt, { above: true, steep: 0.6 }), 0.005);
  const cloth = intersect(add(body, [[sleeves(), 0.012]]), under(neckline, { steep: 1.4 }), 0.004);
  // the band of the neckline: a flat turned edge from the clasp under the bare breast, over the arm and round the back
  const whole = union(0.014, mass, column(BELL_R, { cap: 0.03 }), column(BELL_L, { cap: 0.03 }));
  const dw = drawFrom(whole, 0.0015, MUSEUM), bw = drawRound(whole, 0.0015, -0.02, -0.02), bd = drawFrom(whole, 0.0015, 180), path = [];
  for (let u = 0.104; u > -0.205; u -= 0.011) { const p = dw(u, NECK(u)); if (p && p[2] > -0.04) path.push(p); }
  for (let th = 262; th > 168; th -= 8) {
    let y = 1.53, p = null;
    for (let i = 0; i < 8; i++) { p = bw(th, y); if (!p) break; y = Math.min(1.6, neckline(p[0], p[2])); }
    if (p && (path.length === 0 || V.dist(p, path[path.length - 1]) > 0.012)) path.push(p);
  }
  for (let x = 0.012; x < 0.15; x += 0.011) { const p = bd(-x, NAPE(x) - 0.002); if (p && p[2] < 0.02) path.push(p); }
  const along = (i) => path[Math.max(0, Math.min(path.length - 1, Math.round(i)))];
  along.field = whole;
  return add(cloth, [[roll(along, path.map((_, i) => [i, 0, 0.0085, 0.0034]), { n: path.length - 1, crest: 2.2, life: 0.05 }), 0.003]]);
}

/**
 * A wide sleeve that stands off the arm: a lofted bell cut open by a slanting plane, hollow inside, its edge turned
 * back into a soft cuff. `sec` are the sections of the bell, `cut` = [point, normal] of the mouth (the normal looks out of it).
 */
function sleeve(sec, cut, folds_, { thick = 0.013, rim = 0.0125, face = 0, top }) {
  const bell = column(sec, { cap: 0.03 });
  const c = sec[Math.floor(sec.length / 2)];
  const at = drawRound(bell, 0, c[1], c[2]);
  const mouth = plane(cut[0], cut[1]);
  // every fold runs out over the edge of the mouth, so that the edge itself waves
  const cloth = relief(bell, folds_.map(([sharp, ...knots]) => {
    const k = knots.map((q) => q.slice());
    for (let i = 0; i < 9; i++) {
      const a = k[k.length - 1], b = k[k.length - 2], p = at(a[0], a[1]);
      if (!p || mouth(...p) > 0.03 || a[1] < sec[0][0] + 0.02) break;
      k.push([a[0] + (a[0] - b[0]) * 0.5, a[1] - 0.05, a[2], a[3], a[4]]);
    }
    return { draw: at, sharp, knots: k };
  }));
  const on = drawRound(cloth, 0, c[1], c[2]);
  const cup = intersect(hollowed(cloth, thick, under(() => top, { steep: 0.01 }), 0.012), mouth, 0.004);
  const edge = [];
  for (let th = 0; th <= 360; th += 9) {
    // find the height where the wall of the bell meets the plane of the mouth
    let lo = sec[0][0] + 0.004, hi = sec[sec.length - 1][0] - 0.01, p = null;
    for (let i = 0; i < 26; i++) {
      const y = (lo + hi) / 2;
      p = on(th, y);
      if (!p) { lo = y; continue; }
      if (mouth(...p) > 0) lo = y; else hi = y;
    }
    if (p) { const w = rim * (0.8 + 0.3 * Math.cos((th - face) * Math.PI / 180) + 0.12 * Math.sin(th * 0.0523 + 1) + 0.08 * Math.sin(th * 0.122)); edge.push([p[0], p[1] + rim * 0.35, p[2], w]); }
  }
  return add(cup, edge.length > 3 ? [[sweep(edge), 0.009]] : []);
}

function sleeves() {
  const right = sleeve(BELL_R,
    [[-0.19, 1.335, 0.055], [0.1, -0.68, 0.73]], [
      // from the band the cloth falls over the arm in soft folds, crossed by the drag of the cuff
      [0.3, [-20, 1.5, 0.007, 0.008, 0.002], [-14, 1.44, 0.011, 0.013, 0.006], [-10, 1.38, 0.014, 0.014, 0.006], [-8, 1.33, 0.014, 0.014, 0.003]],
      [0.3, [-52, 1.52, 0.007, 0.008, 0.002], [-44, 1.45, 0.012, 0.014, 0.007], [-38, 1.38, 0.015, 0.016, 0.008], [-34, 1.32, 0.015, 0.016, 0.004]],
      [0.15, [-32, 1.48, 0.008, 0.008, -0.001], [-26, 1.41, 0.012, 0.012, -0.005], [-22, 1.34, 0.013, 0.013, -0.004]],
      [0.2, [26, 1.46, 0.008, 0.01, -0.003], [34, 1.41, 0.012, 0.014, -0.008], [48, 1.36, 0.012, 0.014, -0.006]],
      // the side and the back: folds that swing from the shoulder to the low corner of the bag
      [0.3, [-84, 1.54, 0.008, 0.01, 0.003], [-80, 1.45, 0.014, 0.018, 0.009], [-84, 1.35, 0.018, 0.022, 0.012], [-96, 1.25, 0.02, 0.022, 0.013], [-112, 1.16, 0.018, 0.018, 0.009]],
      [0.15, [-104, 1.52, 0.008, 0.01, -0.002], [-104, 1.42, 0.016, 0.018, -0.008], [-110, 1.32, 0.018, 0.02, -0.01], [-120, 1.22, 0.018, 0.018, -0.008]],
      [0.3, [-128, 1.53, 0.008, 0.01, 0.003], [-128, 1.43, 0.016, 0.02, 0.01], [-134, 1.32, 0.02, 0.022, 0.013], [-142, 1.22, 0.02, 0.02, 0.011], [-150, 1.14, 0.016, 0.016, 0.006]],
      [0.15, [-150, 1.5, 0.01, 0.01, -0.002], [-152, 1.4, 0.016, 0.018, -0.008], [-158, 1.29, 0.018, 0.018, -0.01], [-164, 1.18, 0.016, 0.016, -0.006]],
      [0.3, [-174, 1.52, 0.008, 0.01, 0.003], [-176, 1.42, 0.015, 0.018, 0.009], [-182, 1.31, 0.018, 0.02, 0.012], [-186, 1.2, 0.018, 0.018, 0.01]],
      [0.25, [146, 1.5, 0.01, 0.01, 0.002], [140, 1.4, 0.015, 0.016, 0.008], [134, 1.3, 0.016, 0.018, 0.01], [130, 1.2, 0.016, 0.016, 0.007]],
      [0.2, [100, 1.42, 0.01, 0.01, 0.002], [98, 1.34, 0.014, 0.014, 0.007], [96, 1.26, 0.014, 0.014, 0.006]]], { top: 1.41, rim: 0.0118, face: 20 });
  const left = sleeve(BELL_L,
    [[0.25, 1.425, 0.03], [0.22, -0.55, 0.81]], [
      [0.3, [40, 1.56, 0.007, 0.008, 0.002], [52, 1.5, 0.012, 0.013, 0.006], [62, 1.44, 0.014, 0.014, 0.006], [68, 1.38, 0.014, 0.014, 0.003]],
      [0.3, [66, 1.56, 0.008, 0.01, 0.003], [80, 1.47, 0.014, 0.017, 0.01], [94, 1.38, 0.018, 0.02, 0.013], [108, 1.29, 0.017, 0.017, 0.01]],
      [0.15, [92, 1.55, 0.008, 0.01, -0.002], [104, 1.45, 0.015, 0.016, -0.009], [116, 1.35, 0.017, 0.017, -0.01], [126, 1.27, 0.014, 0.014, -0.006]],
      [0.3, [116, 1.55, 0.008, 0.01, 0.003], [128, 1.45, 0.016, 0.018, 0.01], [138, 1.35, 0.018, 0.02, 0.013], [146, 1.25, 0.016, 0.016, 0.008]],
      [0.15, [144, 1.54, 0.01, 0.01, -0.002], [150, 1.43, 0.015, 0.016, -0.008], [158, 1.33, 0.016, 0.016, -0.009], [162, 1.25, 0.014, 0.014, -0.005]],
      [0.3, [172, 1.54, 0.008, 0.01, 0.003], [174, 1.43, 0.015, 0.017, 0.009], [178, 1.33, 0.017, 0.018, 0.011], [180, 1.24, 0.014, 0.014, 0.006]],
      [0.25, [-150, 1.52, 0.01, 0.01, 0.002], [-148, 1.42, 0.015, 0.016, 0.008], [-146, 1.32, 0.016, 0.016, 0.009], [-146, 1.24, 0.013, 0.013, 0.005]]], { top: 1.5, rim: 0.0098 });
  return union(0, right, left);
}

/* The skirt that falls behind the legs to the slab, open in front. */
const FALL = [[0.112, -0.008, -0.07, 0.203, 0.122], [0.17, -0.012, -0.068, 0.202, 0.119], [0.25, -0.01, -0.06, 0.194, 0.114], [0.33, -0.012, -0.055, 0.2, 0.112], [0.41, -0.018, -0.052, 0.214, 0.114], [0.49, -0.008, -0.048, 0.199, 0.117], [0.57, -0.008, -0.044, 0.207, 0.122], [0.68, 0.018, -0.04, 0.24, 0.134], [0.8, 0.038, -0.034, 0.234, 0.146], [0.9, 0.048, -0.028, 0.216, 0.152], [1.0, 0.054, -0.016, 0.2, 0.142], [1.08, 0.06, -0.006, 0.16, 0.115]];

function skirtBack() {
  const mass = column(FALL, { cap: 0.012 }), at = drawRound(mass, 0, 0.0, -0.05), d = drawFrom(mass, 0, MUSEUM);
  const r = (sharp, ...knots) => ({ draw: at, knots, sharp }), s = (sharp, ...knots) => ({ draw: d, knots, sharp });
  // the back: long unequal folds that leave the hips, swing across and break on the slab; hollows of their own width between them
  const f = [];
  [[97, 1.02, 0.013, 0.024, 4], [119, 1.0, 0.023, 0.035, 11], [137, 0.99, 0.01, 0.02, 20], [165, 0.98, 0.026, 0.04, 26], [186, 0.97, 0.011, 0.022, 28], [213, 0.99, 0.023, 0.036, 18], [243, 1.0, 0.017, 0.03, 6]].forEach(([th, y, h, w, sw], i) => {
    const q = (hash(i, 31) - 0.5) * 14, k = 0.65 + 0.7 * hash(i, 32), Y = (t) => y + (0.11 - y) * t;
    f.push(r(0.35, [th, y, w * 0.5, w * 0.5, h * 0.3], [th + sw * 0.12 + q * 0.4, Y(0.16), w * 0.8, w * 0.75, h * 0.75], [th + sw * 0.45 + q, Y(0.38), w, w * 0.9, h * k], [th + sw * 0.85 - q * 0.5, Y(0.6), w * 1.1, w, h * 1.1], [th + sw * 1.05, Y(0.8), w * 1.2, w * 1.1, h * 1.15 * k], [th + sw * 0.95 + q * 1.2, 0.11, w * 1.35, w * 1.35, h * 1.25]));
    const g = 11 + 5 * hash(i, 33);
    f.push(r(0.1, [th + g, y - 0.06, w * 0.5, w * 0.5, 0], [th + g + sw * 0.3, Y(0.3), w * 0.75, w * 0.75, -h * 0.35], [th + g + sw * 0.8, Y(0.58), w * 0.85, w * 0.85, -h * 0.6], [th + g + sw, Y(0.82), w * 0.8, w * 0.8, -h * 0.65], [th + g + sw * 0.9, 0.11, w * 0.8, w * 0.8, -h * 0.55]));
  });
  // short folds that join the long ones on the way
  [[106, 0.74, 0.44, 9], [142, 0.68, 0.26, 8], [170, 0.52, 0.12, -7], [205, 0.7, 0.3, 9], [224, 0.56, 0.12, -6]].forEach(([th, y0, y1, dr]) => f.push(r(0.3, [th + 10, y0, 0.01, 0.01, 0], [th + 11 + dr * 0.4, (y0 * 2 + y1) / 3, 0.014, 0.014, 0.008], [th + 11 + dr, (y0 + y1 * 2) / 3, 0.015, 0.015, 0.009], [th + 11 + dr * 1.3, y1, 0.013, 0.013, 0.001])));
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
  const cloth = carve(add(under0, [[lap, 0.003]]), [[legsRoom, 0.03]]);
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

function panel() {
  const mass = offset(FRONT, 0.007), d = drawFrom(mass, 0, MUSEUM);
  const s = (sharp, ...knots) => ({ draw: d, knots, sharp });
  const cloth = relief(mass, [
    // the broad fold that hangs from between the fingers, pinched there and opening to the hem
    s(0.2, [-0.082, 1.125, 0.012, 0.014, 0.01], [-0.0895, 1.03, 0.022, 0.028, 0.013], [-0.1, 0.92, 0.034, 0.042, 0.012], [-0.112, 0.8, 0.038, 0.054, 0.01], [-0.118, 0.69, 0.038, 0.06, 0.008]),
    // the hollow under the fingertip, running out down the panel
    s(0.2, [-0.054, 1.075, 0.011, 0.012, -0.005], [-0.052, 1.0, 0.018, 0.02, -0.01], [-0.043, 0.91, 0.026, 0.03, -0.007], [-0.024, 0.8, 0.032, 0.034, -0.003], [-0.01, 0.7, 0.026, 0.026, -0.001]),
    s(0.15, [-0.03, 1.02, 0.014, 0.016, 0.003], [-0.008, 0.94, 0.022, 0.034, 0.007], [0.014, 0.85, 0.032, 0.036, 0.009], [0.03, 0.76, 0.038, 0.03, 0.01], [0.034, 0.665, 0.036, 0.022, 0.009]),
    // the turn of the panel, and the plane of the lower tail beside it
    s(0.1, [0.084, 0.87, 0.02, 0.02, -0.002], [0.0765, 0.8, 0.022, 0.022, -0.005], [0.067, 0.72, 0.024, 0.022, -0.007], [0.058, 0.64, 0.024, 0.02, -0.008], [0.048, 0.53, 0.022, 0.02, -0.008]),
    s(0.2, [0.1, 0.86, 0.018, 0.024, 0.002], [0.096, 0.77, 0.02, 0.034, 0.006], [0.091, 0.67, 0.022, 0.038, 0.009], [0.088, 0.52, 0.022, 0.04, 0.01]),
    // the cloth over the left thigh: a soft hollow that runs to the point of the hem
    s(0.15, [0.122, 0.8, 0.02, 0.022, -0.002], [0.126, 0.71, 0.026, 0.026, -0.006], [0.129, 0.61, 0.022, 0.022, -0.007], [0.13, 0.5, 0.018, 0.016, -0.005]),
    s(0.25, [0.176, 0.7, 0.018, 0.014, 0.003], [0.16, 0.6, 0.018, 0.014, 0.007], [0.15, 0.53, 0.014, 0.012, 0.008], [0.147, 0.46, 0.012, 0.01, 0.006]),
    s(0.2, [-0.135, 0.98, 0.012, 0.018, 0.004], [-0.142, 0.86, 0.012, 0.022, 0.007], [-0.152, 0.74, 0.012, 0.024, 0.008], [-0.156, 0.7, 0.012, 0.024, 0.008]),
  ]);
  const hemAt = (x, z) => HEM(viewU(x, z));
  const hem = under(hemAt, { above: true, steep: 3 });
  // it ends on her right in a free edge, behind which the back of the skirt is seen
  const side = lineThrough([[0.6, -0.17], [0.7, -0.158], [0.74, -0.152], [0.9, -0.128], [1.05, -0.108], [1.12, -0.1], [1.3, -0.1]]);
  const free = (x, y, z) => (side(y) - viewU(x, z)) * 0.95;
  free.b = hem.b;
  const rise = under((x, z) => hemAt(x, z) + 0.055, { steep: 3 }), where = (x, y, z) => Math.max(rise(x, y, z), side(y) + 0.026 - viewU(x, z));
  where.b = rise.b;
  return intersect(intersect(intersect(hollowed(cloth, 0.013, where), hem, 0.005), free, 0.009), plane([0, 0, -0.02], [0, 0, -1]), 0.01);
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

function pouch() {
  const d = drawFrom(POUCH, 0, MUSEUM), h = drawRound(POUCH, 0, 0.13, 0.02);
  const s = (sharp, ...knots) => ({ draw: d, knots, sharp });
  /** a stroke that starts in the photograph and goes on round her hip: [u, y, ...] then [azimuth, y, ...] */
  const swag = (sharp, front, hip) => ({ draw: null, sharp, knots: [...front.map(([u, y, ...q]) => [...d(u, y), ...q]), ...hip.map(([a, y, ...q]) => [...h(a, y), ...q])] });
  const cloth = relief(POUCH, [
    // the edge roll and the fold beside it leave the hand together and part over the thigh
    swag(0.15, [[-0.05, 1.105, 0.014, 0.012, 0.006], [-0.022, 1.045, 0.018, 0.016, 0.009], [0.02, 0.975, 0.022, 0.022, 0.01], [0.07, 0.905, 0.026, 0.03, 0.01], [0.125, 0.838, 0.028, 0.036, 0.011], [0.178, 0.776, 0.03, 0.036, 0.012]], [[14, 0.744, 0.03, 0.034, 0.011], [27, 0.731, 0.029, 0.032, 0.01], [40, 0.737, 0.028, 0.03, 0.009], [54, 0.759, 0.026, 0.028, 0.008], [68, 0.791, 0.023, 0.025, 0.008], [82, 0.83, 0.019, 0.021, 0.008], [96, 0.874, 0.015, 0.017, 0.007], [110, 0.921, 0.012, 0.013, 0.005], [122, 0.965, 0.009, 0.01, 0.002]]),
    s(0.1, [0.014, 1.03, 0.013, 0.016, -0.001], [0.05, 0.972, 0.018, 0.022, -0.005], [0.092, 0.912, 0.02, 0.024, -0.004], [0.13, 0.872, 0.018, 0.02, -0.001]),
    s(0.1, [-0.015, 1.1, 0.014, 0.018, 0.006], [0.025, 1.045, 0.022, 0.03, 0.011], [0.06, 0.998, 0.026, 0.038, 0.009], [0.1, 0.95, 0.026, 0.038, 0.004]),
    // under the round of the roses the cloth is smooth; then two long hollows that turn up at the hip and run together there
    swag(0.1, [[0.09, 0.985, 0.024, 0.02, -0.001], [0.125, 0.945, 0.03, 0.024, -0.004], [0.17, 0.92, 0.034, 0.028, -0.005]], [[14, 0.912, 0.033, 0.028, -0.005], [30, 0.911, 0.031, 0.027, -0.005], [46, 0.918, 0.027, 0.024, -0.005], [62, 0.932, 0.022, 0.02, -0.005], [78, 0.95, 0.017, 0.016, -0.005], [94, 0.97, 0.013, 0.012, -0.003], [110, 0.99, 0.01, 0.009, -0.001]]),
    // the folds between the hollows are drawn to the hip and sharpen on the way
    swag(0.2, [[0.16, 0.884, 0.022, 0.02, 0.0]], [[14, 0.868, 0.024, 0.02, 0.001], [28, 0.863, 0.024, 0.02, 0.002], [44, 0.868, 0.022, 0.02, 0.003], [60, 0.884, 0.02, 0.018, 0.004], [76, 0.908, 0.016, 0.015, 0.005], [92, 0.936, 0.013, 0.013, 0.005], [108, 0.966, 0.01, 0.01, 0.003], [120, 0.99, 0.008, 0.008, 0.001]]),
    swag(0.15, [[0.07, 0.965, 0.022, 0.018, -0.001], [0.105, 0.91, 0.032, 0.024, -0.007], [0.15, 0.858, 0.036, 0.028, -0.012]], [[5, 0.826, 0.038, 0.031, -0.012], [18, 0.811, 0.037, 0.032, -0.012], [32, 0.807, 0.035, 0.03, -0.011], [46, 0.815, 0.031, 0.028, -0.01], [60, 0.835, 0.027, 0.025, -0.01], [76, 0.867, 0.022, 0.02, -0.009], [92, 0.906, 0.016, 0.015, -0.007], [108, 0.95, 0.011, 0.011, -0.005], [120, 0.984, 0.009, 0.009, -0.002]]),
    // the rim, stretched from the hand to the hip under the flowers
    s(0.1, [-0.02, 1.08, 0.02, 0.009, 0.002], [0.04, 1.046, 0.022, 0.01, 0.0035], [0.11, 1.024, 0.022, 0.01, 0.0035], [0.18, 1.001, 0.022, 0.01, 0.0035], [0.25, 0.976, 0.02, 0.01, 0.003]),
  ]);
  const region = all(under(edgeAt, { above: true, steep: 2 }), under(rimAt, { steep: 0.9 }), plane([0, 0, -0.1], [0, 0, -1]));
  // at its low corner the cloth is folded on itself and thick
  const thick = hollowed(cloth, 0.013, under((x, z) => { const u = viewU(x, z), t = Math.max(0, Math.min(1, (u - 0.13) / 0.05)) * Math.max(0, Math.min(1, (0.26 - u) / 0.03)); return edgeAt(x, z) + 0.035 - 0.06 * t; }, { steep: 2 }));
  return intersect(thick, region, 0.009);
}

/** The cloth gathered in her right hand: it is drawn up between the fingers and falls from them in pinched folds. */
function grip() {
  const m = (u, y, w, r) => [...mus(u, y, w), r];
  return union(0.012,
    limb([m(-0.083, 1.155, 0.148, 0.007), m(-0.08, 1.135, 0.16, 0.011), m(-0.08, 1.1, 0.165, 0.015), m(-0.084, 1.05, 0.158, 0.021), m(-0.09, 0.99, 0.143, 0.026)]),
    limb([m(-0.05, 1.158, 0.142, 0.01), m(-0.032, 1.122, 0.149, 0.0165), m(-0.01, 1.077, 0.145, 0.024), m(0.018, 1.025, 0.132, 0.03), m(0.045, 0.98, 0.116, 0.034)]),
    limb([m(-0.036, 1.135, 0.138, 0.01), m(-0.004, 1.098, 0.136, 0.016), m(0.03, 1.056, 0.126, 0.022), m(0.066, 1.02, 0.112, 0.024)]),
    limb([m(-0.058, 1.12, 0.144, 0.012), m(-0.042, 1.07, 0.15, 0.017), m(-0.016, 1.015, 0.146, 0.022), m(0.016, 0.965, 0.134, 0.026)]),
    ellipsoid(mus(-0.07, 1.11, 0.128), [0.05, 0.05, 0.026], M3.rotY(MUSEUM)));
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
    ['ball', 818, 436, 28], ['open', 872, 330, 34], ['ring', 866, 396, 21], ['floret', 690, 428, 15], ['floret', 790, 420, 14], ['ring', 640, 326, 20], ['floret', 745, 312, 18], ['floret', 850, 292, 17], ['ring', 600, 318, 15], ['floret', 530, 392, 14], ['floret', 838, 398, 13], ['floret', 905, 372, 15]].forEach(([kind, cx, cy, r], i) => {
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
    if (!p || viewU(p[0], p[2]) < 0.05 + r || taken.some((t) => Math.hypot(t[0] - p[0], t[1] - p[1], t[2] - p[2]) < (t[3] + r) * 0.74)) continue;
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

/** Head, hair and the wreath of roses in the frame of the head (see lib/face.js). */
export const FACE = {};
export function headAndHairLocal() {
  const skin = add(face(FACE), [[ear(1, [0.0715, -0.008, -0.002], 0.92), 0.005], [ear(-1, [0.0715, -0.008, -0.002], 0.92), 0.005]]);
  // the mass of the hair: a full cap that swells over the ears, is gathered low on the nape and carries the pad of the wreath
  const C = [0, 0.034, -0.016], ring = [];
  for (let k = 0; k <= 16; k++) { const a = k / 16 * 2 * Math.PI, q = 0.5 + 0.5 * Math.cos(a); ring.push([0.073 * Math.sin(a), 0.09 + 0.006 * q, -0.014 + (Math.cos(a) > 0 ? 0.078 : 0.064) * Math.cos(a), 0.017]); }
  const mass = union(0.026, ellipsoid(C, [0.086, 0.097, 0.106]), ellipsoid([0, 0.056, -0.018], [0.066, 0.092, 0.08]), sweep(ring), ellipsoid([0.07, 0.01, -0.004], [0.03, 0.05, 0.047], M3.rotZ(-8)), ellipsoid([-0.07, 0.01, -0.004], [0.03, 0.05, 0.047], M3.rotZ(8)),
    ellipsoid([0.056, -0.024, -0.036], [0.03, 0.034, 0.042]), ellipsoid([-0.056, -0.024, -0.036], [0.03, 0.034, 0.042]), ellipsoid([0, -0.028, -0.088], [0.034, 0.033, 0.036]));
  /** the point of the hair at an azimuth from the face (degrees, + to her left) and an elevation */
  const at = (az, el) => {
    const a = az * Math.PI / 180, e = el * Math.PI / 180, dir = [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)], o = V.mad(C, dir, 0.3), t = castRay(mass, o, V.mul(dir, -1), 0.3);
    return t < 0 ? null : V.mad(o, dir, -t);
  };
  at.field = mass;
  const strokes = [], S = (sharp, ...knots) => strokes.push({ draw: at, sharp, life: 0.2, knots });
  for (const q of [1, -1]) {
    // heavy locks lie one under the other: from the parting they sweep back over the temple and the ear
    [[[3, 40], [22, 39], [46, 37], [74, 36], [104, 35], [132, 34]], [[5, 31], [26, 28], [50, 23], [77, 20], [106, 18], [136, 16]], [[19, 25], [38, 15], [58, 9], [82, 7], [108, 4], [138, -1]], [[33, 11], [47, 1], [64, -5], [86, -6], [110, -10], [140, -18]],
      [[46, -6], [56, -16], [70, -21], [90, -22], [112, -26], [142, -34]], [[58, -23], [66, -32], [80, -37], [98, -38], [118, -42], [146, -46]]].forEach((lock, i) => {
      const wob = (k, a) => a * Math.sin(k * 1.9 + i * 2.3 + q);
      S(0.1, ...lock.map(([az, el], k) => [az * q, el + wob(k, 3), 0.0145, 0.0145, [0.0025, 0.0062, 0.0076, 0.008, 0.0075, 0.005][k]]));
      // each scored by two or three finer grooves that wander along it
      for (const g of [-3.8, 0.8, 4.6]) S(0.2, ...lock.slice(1).map(([az, el], k) => [az * q, el + g + wob(k + 1, 3) + 1.4 * Math.sin(k * 2.6 + g + i), 0.0044, 0.0044, -[0.0003, 0.001, 0.0014, 0.0013, 0.0006][k]]));
    });
  }
  // the crown and the back: waves from the top down to the knot
  for (let i = 0; i < 18; i++) {
    const back = i < 11, turn = back ? 95 + i * 17 : -80 + (i - 11) * 27, az = (turn > 180 ? turn - 360 : turn) + 5 * (hash(i, 71) - 0.5);
    // behind, the locks fall in a slack curve and run together at the knot on the nape
    const to = (t, e, w1, h) => [(az > 0 ? 180 - (180 - az) * t : -180 + (180 + az) * t) + (i % 2 ? 3 : -3) * Math.sin(e * 0.075), e, w1, w1, h * (0.8 + 0.4 * hash(i, 73))];
    if (back) S(0.15, to(1, 80, 0.007, 0.002), to(1, 60, 0.012, 0.005), to(1.02, 40, 0.0135, 0.007), to(0.96, 20, 0.0135, 0.008), to(0.8, 2, 0.013, 0.0085), to(0.55, -14, 0.012, 0.0085), to(0.32, -28, 0.01, 0.006), to(0.2, -38, 0.008, 0.002));
    else S(0.15, [az, 84, 0.007, 0.007, 0.002], [az + 4, 70, 0.011, 0.011, 0.007], [az - 4, 55, 0.011, 0.011, 0.006], [az, 46, 0.008, 0.008, 0.002]);
  }
  const waves = relief(mass, strokes, { fade: 0.03 });
  // the hair springs from the face along a full low arch: thin at its edge, swelling away from it
  const cut = (x, y, z) => {
    const u = Math.abs(x) / 0.0665, v = y > 0 ? y / 0.0635 : -y / 0.15, g = Math.pow(Math.pow(u, 2.4) + Math.pow(v, 2.4), 1 / 2.4), side = (g - 1) * 0.062, front = (0.012 - z) * 0.8, out = Math.max(side, front);
    const a = waves(x, y, z) + (out < 0.05 ? 0.0145 * Math.exp(-Math.max(0, out) / 0.0125) : 0), b = -out * 0.6, k = 0.008, h = k - Math.abs(a - b);
    return (a > b ? a : b) + (h > 0 ? h * h / (4 * k) : 0);
  };
  cut.b = waves.b; cut.slack = 0; cut.lip = Math.min(waves.lip, 0.5);

  // the wreath: roses of every size half sunk in the hair, the great one over the brow, others lower by the ears; leaves and small flowers between
  const fl = [], used = [];
  const put = (kind, c, R, i = 0, sit = 0.45) => {
    const n0 = normalOf(mass, c), d = mass(...c), lim = R * (kind === 'leaf' || kind === 'floret' ? 0.3 : sit), seed = 400 + fl.length;
    c = V.mad(c, n0, Math.min(lim, Math.max(-R * 0.1, d)) - d);
    const n = V.norm(V.add(n0, [0, 0.12, 0]));
    used.push([...c, R]);
    if (kind === 'rose') fl.push(rose(c, n, R, seed, { hole: 0.21, step: 0.5, deep: 0.1, flat: 0.86 }));
    else if (kind === 'ball') fl.push(rose(c, V.norm(V.add(n, [0.4 * (hash(seed, 1) - 0.5), 0.45, 0.2])), R, seed, { hole: 0.12, step: 0.62, deep: 0.1, flat: 1 }));
    else if (kind === 'ring') fl.push(ringFlower(c, n, R, seed));
    else if (kind === 'bud') fl.push(bud(c, V.norm(V.add(n, [0, -0.6, 0])), R, seed));
    else if (kind === 'leaf') { const t = V.norm(V.cross(n, [0, 1, 0])), a = i * 2.4; fl.push(leaf(c, V.add(V.mul(t, Math.cos(a)), [0, Math.sin(a) * 0.7, 0]), n, R, R * 0.55)); }
    else fl.push(floret(c, n, R, seed));
  };
  [['rose', -0.012, 0.083, 0.099, 0.0285], ['floret', 0.044, 0.105, 0.072, 0.0165], ['leaf', 0.028, 0.09, 0.088, 0.021], ['leaf', 0.058, 0.08, 0.078, 0.021], ['rose', 0.094, 0.066, 0.076, 0.0195], ['ball', 0.088, 0.1, 0.045, 0.018], ['ring', 0.122, 0.003, 0.036, 0.022], ['ball', 0.11, -0.036, 0.004, 0.0175],
    ['rose', -0.098, 0.088, 0.056, 0.0195], ['ball', -0.058, 0.103, 0.075, 0.0165], ['ball', -0.1155, 0.034, 0.012, 0.022], ['ball', -0.092, -0.034, -0.042, 0.0175], ['ball', -0.02, 0.136, 0.048, 0.0185], ['ring', 0.03, 0.132, 0.053, 0.0145], ['ball', 0.062, 0.125, 0.026, 0.0155], ['ball', -0.062, 0.121, 0.018, 0.0185],
    ['ring', -0.105, 0.066, -0.028, 0.0175], ['rose', -0.084, 0.093, -0.045, 0.0205], ['ball', -0.048, 0.098, -0.08, 0.018], ['rose', 0.006, 0.097, -0.094, 0.0215], ['ring', 0.054, 0.098, -0.078, 0.0175], ['rose', 0.09, 0.093, -0.04, 0.0205], ['ball', 0.112, 0.058, -0.012, 0.0165], ['bud', 0.108, 0.02, -0.03, 0.0135], ['bud', -0.112, 0.004, -0.03, 0.013]]
    .forEach(([kind, x, y, z, R], i) => put(kind, [x, y, z], R, i));
  const holes = [];
  for (let i = 0; i < 420; i++) {
    const az = 360 * ((i * 0.618034) % 1), el = 33 + 37 * ((i * 0.754878) % 1), R = 0.0115 + 0.0045 * hash(i, 81), p = at(az, el);
    if (!p || p[1] < 0.07) continue;
    if (used.some((t) => Math.hypot(t[0] - p[0], t[1] - p[1], t[2] - p[2]) < (t[3] + R) * 0.7)) {
      // where the chisel could not reach, the drill went in and left dark holes
      if (holes.length < 26 && !used.some((t) => Math.hypot(t[0] - p[0], t[1] - p[1], t[2] - p[2]) < t[3] * 0.98) && !holes.some((h) => V.dist(h, p) < 0.02)) holes.push(p);
      continue;
    }
    put(hash(i, 82) < 0.4 ? 'leaf' : hash(i, 83) < 0.45 ? 'floret' : 'ball', p, R, i, 0.3);
  }
  const hair = carve(add(cut, fl.map((r) => [r, 0.003])), holes.map((p) => { const n = normalOf(mass, p); return [cone(V.mad(p, n, 0.012), V.mad(p, n, -0.012), 0.0034, 0.0022), 0.0015]; }));
  return add(skin, [[hair, 0.006]]);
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
export function buildField(params = {}) {
  const want = (name) => !params.parts || params.parts.includes(name);
  const parts = [];
  if (want('slab')) parts.push([slab(), 0.004]);
  if (want('back')) parts.push([handmade(skirtBack()), 0.004]);
  if (want('swag')) parts.push([hipSwag(), 0.008]);
  if (want('legs')) parts.push([add(legs(), [[feet(), 0.026]]), 0.005]);
  if (want('panel')) parts.push([handmade(panel()), 0.003]);
  if (want('shift')) parts.push([handmade(shift()), 0.006]);
  if (want('bust')) parts.push([bust(), 0.003]);
  if (want('head')) parts.push([headAndHair(), 0.02], [tresses(), 0.004]);
  if (want('pouch')) parts.push([handmade(pouch()), 0.003]);
  if (want('hands')) parts.push([hands(), 0.012], [grip(), 0.007]);
  if (want('flowers')) parts.push([heap(), 0.003], [clasp(), 0.003], [posy(), 0.003]);
  const [first, ...rest] = parts;
  return add(first[0], rest);
}

/* ------------------------------------------------------------------------------------------- command line */

const VIEWS = {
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
  bust3: { yaw: 30, pitch: -18, target: [0.05, 1.55, 0.02], span: 0.85, dist: 3, aspect: 0.75 },
  sling: { yaw: 60, pitch: 0, target: [0.14, 0.84, 0.03], span: 0.5, dist: 4, aspect: 0.8 },
  slingL: { yaw: 90, pitch: 0, target: [0.14, 0.84, 0.03], span: 0.5, dist: 4, aspect: 0.8 },
  slingF: { yaw: -16, pitch: 0, target: [0.14, 0.84, 0.03], span: 0.5, dist: 4, aspect: 0.8 },
  slingT: { yaw: 25, pitch: 0, target: [0.14, 0.84, 0.03], span: 0.5, dist: 4, aspect: 0.8 },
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

/** `m:x0:y0:x1:y1`: the window of the museum photograph between these pixels, for a comparison side by side. */
function photoCrop(name) {
  const [, x0, y0, x1, y1] = name.split(':').map(Number), k = 2.184 / 1200, u = ((x0 + x1) / 2 - 399.5) * k, t = VIEWS.museum.target;
  return { ...VIEWS.museum, target: [t[0] + u * Math.cos(A), t[1] - ((y0 + y1) / 2 - 600) * k, t[2] - u * Math.sin(A)], span: (y1 - y0) * k, aspect: (x1 - x0) / (y1 - y0) };
}

/** Where the baked shading is kept mild: the front of the face. */
const FACE_AT = headAt([0, -0.015, 0.075]);
export const onFace = (x, y, z) => { const t = (0.105 - Math.hypot(x - FACE_AT[0], y - FACE_AT[1], z - FACE_AT[2])) / 0.035; return t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t); };

async function main() {
  const opt = parseArgs(process.argv.slice(2));
  const t0 = Date.now();
  const cell = Number(opt.cell || 1.5) / 1000;
  const bounds = opt.box ? opt.box.split(',').map(Number) : BOUNDS;
  const params = { parts: opt.parts ? opt.parts.split(',') : null };
  const module = pathToModule();
  // --from=<master or level> skips the sculpting and only draws previews of a mesh made earlier
  const mesh = opt.from ? { ...readAny(opt.from), evals: 0, dropped: 0 }
    : await sculpt(module, 'buildField', params, { bounds, cell, threads: Number(opt.threads || 2), safety: Number(opt.safety || 1.25) });
  // the tone is that of the Ceres of the pull request (g/r 0.963, b/r 0.908); the curve is set so that the colour of what
  // is seen from the front, without any light on it, spreads as hers does (red 122, 163, 186, 203, 223 at 5..95 percent)
  if (!opt.from && !opt.box) { const gone = keepLargest(mesh); console.log(`removed ${gone.pieces} loose or sealed pieces, ${gone.triangles} triangles`); }
  if (!opt.from) shade(mesh, { tone: [246, 237, 223], floor: Number(opt.floor ?? 0.1), gamma: Number(opt.gamma ?? 1.8), gain: Number(opt.gain ?? 1.02), soft: onFace });
  const secs = ((Date.now() - t0) / 1000).toFixed(1);
  console.log(`cell ${cell * 1000} mm: ${mesh.pos.length / 3} vertices, ${mesh.idx.length / 3} triangles, ${mesh.evals} samples, dropped ${mesh.dropped}, ${secs} s`);
  if (opt.preview) {
    const h = Number(opt.height || 760);
    const views = (opt.views || 'museum,front,left,back,right').split(',').map((n) => VIEWS[n] || photoCrop(n));
    mkdirSync(path.dirname(opt.preview), { recursive: true });
    // one sheet, every view at its own width
    const { renderView } = await import('./lib/raster.js');
    const { writePNG } = await import('./lib/png.js');
    const imgs = views.map((v) => { const w = Math.round(h * v.aspect); return { w, img: renderView(mesh, { ...v, width: w, height: h }) }; });
    const W = imgs.reduce((s, q) => s + q.w + 4, -4);
    const sheetPx = new Uint8Array(W * h * 3).fill(20);
    let ox = 0;
    for (const q of imgs) {
      for (let y = 0; y < h; y++) sheetPx.set(q.img.subarray(y * q.w * 3, (y + 1) * q.w * 3), (y * W + ox) * 3);
      ox += q.w + 4;
    }
    writePNG(opt.preview, W, h, sheetPx);
    console.log('wrote', opt.preview);
  }
  if (opt.master) { writeMaster(opt.master, mesh); console.log('wrote', opt.master); }
  if (opt.bake) {
    const dir = typeof opt.bake === 'string' ? opt.bake : fileURLToPath(new URL('../../src/cities/spb/landmarks/summer-garden/flora/', import.meta.url));
    mkdirSync(dir, { recursive: true });
    const set = settle(mesh), portraitAt = headAt([0, -0.012, 0.062]);
    const box = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    for (let i = 0; i < mesh.pos.length; i += 3) for (let c = 0; c < 3; c++) { box[c] = Math.min(box[c], mesh.pos[i + c]); box[c + 3] = Math.max(box[c + 3], mesh.pos[i + c]); }
    console.log('bounds', box.map((v) => v.toFixed(3)).join(' '));
    const lock = lockExtremes(mesh), near = lock.slice(), focus = new Float32Array(lock.length).fill(1), fc = [portraitAt[0] * set.s, (portraitAt[1] - set.low) * set.s, (portraitAt[2] - SLAB_Z) * set.s];
    // at the near level the portrait and the neckline keep the vertices of the master; everywhere the shape of the face, the inscription and the flowers counts for more
    const rich = [[headAt([0, 0.06, -0.01]), 0.19], [inHandL([0, 0.085, -0.03]), 0.12], [mus(0.09, 1.55, 0.1), 0.09], ...[0.04, 0.12, 0.2].map((q) => [mus(q, 1.05, 0.11), 0.1]), [mus(0.2, 1.05, 0.0), 0.12]]
      .map(([p, R]) => [p[0] * set.s, (p[1] - set.low) * set.s, (p[2] - SLAB_Z) * set.s, R]);            // where the flowers are
    let kept = 0;
    for (let v = 0; v < lock.length; v++) {
      const x = mesh.pos[v * 3], y = mesh.pos[v * 3 + 1], z = mesh.pos[v * 3 + 2], face = Math.hypot(x - fc[0], y - fc[1], z - fc[2]) / (0.07 * HEAD_S);
      const Z = z / set.s + SLAB_Z, u = viewU(x / set.s, Z);
      const word = z > 0.2265 && Math.abs(x) < 0.142 && y > 0.01 && y < 0.074, neck = Z > 0.03 && u > -0.115 && u < 0.09 && Math.abs(y / set.s + set.low - NECK(u)) < 0.013;
      if (neck || face < 1) { near[v] = 1; kept++; }
      if (word) focus[v] = 6; else if (face < 1) focus[v] = (opt.focus ? +opt.focus : 10); else if (rich.some((q) => Math.hypot(x - q[0], y - q[1], z - q[2]) < q[3])) focus[v] = opt.rich ? +opt.rich : 2.5;
    }
    console.log('kept vertices of the portrait and the neckline', kept);
    for (const [name, target, weight, locks] of [['near', 290000, 0.05, near], ['near-80k', 80000, 0.05, lock], ['mid', 17000, 0.03, lock], ['far', 1900, 0.03, lock]]) {
      const r = await bakeLevel(path.join(dir, `${name}.bin`), mesh, target, { lock: locks, weight, focus });
      console.log(`${name}: ${r.verts} vertices, ${r.tris} triangles, ${r.bytes} bytes; ${r.folds.turned} folded triangles laid flat (${r.folds.left} left), triangles with a normal the wrong way ${r.normals.before} -> ${r.normals.after}, ${r.normals.split} vertices split at creases`);
    }
    console.log(`total ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  }
}

function pathToModule() { return new URL(import.meta.url).href; }

if (isMainThread && process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) await main();
