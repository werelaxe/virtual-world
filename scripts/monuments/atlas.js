/**
 * The Atlas of the New Hermitage (A. I. Terebenev, grey Serdobol granite, 1844-1849): one figure, repeated ten times in the porch on Millionnaya Street
 * (src/cities/spb/landmarks/atlantes.js). Clay over photographs; the cameras and joints were solved together from five views of the ten (monuments/lib/fit.mjs).
 *
 * What makes him unlike any other atlas: no bent giant under a rock but a young man at his full height, his back arched against the pier like a drawn bow. Both
 * elbows point forward at the height of the brow, the forearms go back over the shoulders and the open hands lie on both sides of the beam. The load is on his
 * nape: the head is pressed down on the breast, a broad young face with drawn brows and parted lips that looks at whoever stands before him. On the wild hair a
 * wreath of short sheaves: ears of wheat tied with cord, their straw cut straight, between the rosettes of thick stalks. The ribs stand out like fingers. Round the
 * hips a hide, the smooth inner side rolled outwards over the belly, below it the rolled edge of the fur and a skirt of flaming tufts that is longest at his left
 * thigh; at the left hip a flap of it hangs free beside the long smooth strip of a leg. The legs are straight, the feet close together.
 *
 * Metres of a man 1.8 m tall (the statue is 2.72 times that), y up from the slab, +z the way he faces, +x his left.
 *
 *   node scripts/garden-statues/sculpt.mjs scripts/monuments/atlas.js --preview=<file>.png --views=a3,a4r
 */
import { V, M3, sphere, ellipsoid, cone, torus, box, union, add, carve, intersect, plane, tube, spline, castRay, hash, smoothstep, offset } from '../horse-tamers/lib/sdf.js';
import { posed, hand } from '../horse-tamers/lib/man.js';
import { shell } from '../horse-tamers/lib/drape.js';
import { snap, normalAt, furrow } from '../horse-tamers/lib/clay.js';
import { photo } from '../garden-statues/lib/photo.js';
import { visage } from '../garden-statues/lib/visage.js';
import { waveLock } from '../garden-statues/lib/hair.js';
import { trunk, leg, arm } from '../garden-statues/lib/body.js';
import { limb, digit } from '../garden-statues/lib/anatomy.js';
import { sweep } from '../garden-statues/lib/sweep.js';
import { wrap } from '../garden-statues/lib/mantle.js';

export const A3 = photo({ eye: [-1.121, -0.004, 3.14], yaw: -15.25, pitch: -11.47, roll: 1.15, focal: 2622.8, size: [1280, 1707] });
const A4R = photo({ eye: [-2.475, -0.119, 0.926], yaw: -68.02, pitch: -31.69, roll: 2.24, focal: 2638.9, size: [1280, 960] });
const A4L = photo({ eye: [0.838, 0.025, 2.192], yaw: 12.96, pitch: -31.24, roll: 1.48, focal: 2571.5, size: [1280, 960] });
export const SCALE = 5.0 / 1.835;

export const CLOSED = true;
export const BOUNDS = [-0.36, -0.012, -0.24, 0.36, 1.9, 0.46];
export const FINE = 1.46;
export const VIEWS = {
  a3: A3.view(3.3), a4r: A4R.view(2.6), a4l: A4L.view(2.2),
  front: { yaw: 0, pitch: 0, dist: 7, target: [0, 0.94, 0.05], span: 2, aspect: 0.5 }, left: { yaw: 90, pitch: 0, dist: 7, target: [0, 0.94, 0.08], span: 2, aspect: 0.5 },
  right: { yaw: -90, pitch: 0, dist: 7, target: [0, 0.94, 0.08], span: 2, aspect: 0.5 }, back: { yaw: 180, pitch: 0, dist: 7, target: [0, 0.94, 0.05], span: 2, aspect: 0.5 },
  leftfront: { yaw: 50, pitch: -8, dist: 7, target: [0, 0.94, 0.08], span: 2, aspect: 0.5 },
  face: { yaw: -7, pitch: -40, dist: 2.2, target: [0, 1.62, 0.17], span: 0.42, aspect: 0.95 }, hips: { yaw: -10, pitch: -8, dist: 3, target: [0, 0.9, 0.05], span: 0.62, aspect: 1 }, hipsL: { yaw: 75, pitch: -8, dist: 3, target: [0, 0.85, 0.05], span: 0.7, aspect: 0.9 },
  hand: { yaw: 70, pitch: -20, dist: 2, target: [0.17, 1.74, 0.02], span: 0.34, aspect: 1 }, foot: { yaw: -25, pitch: 25, dist: 2, target: [-0.02, 0.05, 0.1], span: 0.4, aspect: 1.3 },
};

/* ------------------------------------------------------------------------------------------------- the head */

/** In the frame of the head (metres of a head 0.24 m high, +z out of the face, +x his left). Pixels are those of the close photograph from below. */
const U = (x) => (x - 605) / 3920, W = (y) => 0.0012 - (y - 582) / 3920;

function head() {
  let f = visage({
    high: { crown: 0.127, brow: 0.0188, eye: 0.0012, nose: -0.0475, mouth: -0.0656, chin: -0.114 }, width: 1.05, jaw: 1.13, taper: 1.62, cheek: 0.0068, bone: 0.001, chin: 0.0055, under: 0.005, male: 0.7,
    eye: { gap: 0.0335, w: 0.0174, open: 0.0152, tilt: -0.0006, lid: 0.0029, fold: 0.0014, deep: 1.25 }, brow: { edge: 0.9, arch: 0.001, deep: 0.0135, out: 0.0062 },
    nose: { root: 0.0142, tip: 0.0268, bridge: 0.0082, ball: 0.0112, wings: 0.0178, up: 0.04 }, mouth: { w: 0.0208, upper: 0.0104, lower: 0.0112, full: 0.0084, bow: 0.0022, smile: -0.0024, part: 0.0056 },
  });
  // the brows drawn together: two swellings over the inner corners, two short furrows between them, one long one across the forehead
  const on = (x, y, lift = 0) => { const p = snap(f, [x, y, 0.105]); return V.mad(p, normalAt(f, p), lift); };
  f = add(f, [1, -1].map((s) => [sweep(spline([[...on(s * 0.0075, 0.0165, -0.003), 0.0044], [...on(s * 0.0155, 0.0245, -0.0026), 0.0066], [...on(s * 0.0285, 0.0285, -0.0036), 0.0066], [...on(s * 0.043, 0.0245, -0.0045), 0.005]], 5)), 0.007]));
  f = carve(f, [...[1, -1].map((s) => [sweep(spline([[...on(s * 0.0038, 0.0085, 0.0008), 0.0006], [...on(s * 0.0046, 0.0175, 0.0004), 0.0018], [...on(s * 0.0066, 0.029, 0.0008), 0.0005]], 4)), 0.0035]),
    [sweep(spline([[...on(-0.032, 0.0435, 0.0014), 0.0008], [...on(-0.014, 0.0405, 0.0004), 0.002], [...on(0.004, 0.0395, 0.0004), 0.002], [...on(0.03, 0.045, 0.0014), 0.0008]], 4)), 0.007]]);
  // the hair: a mass that stands off the skull, and thick locks laid over it one by one
  const c = [0, 0.04, -0.018], r = [0.084, 0.102, 0.106], out = (p) => V.norm([(p[0] - c[0]) / r[0] ** 2, (p[1] - c[1]) / r[1] ** 2, (p[2] - c[2]) / r[2] ** 2]);
  const mass = carve(union(0.02, ellipsoid(c, r), ...[1, -1].map((s) => ellipsoid([s * 0.076, -0.03, -0.022], [0.018, 0.078, 0.036]))), [[ellipsoid([0, -0.036, 0.083], [0.0745, 0.108, 0.08]), 0.012]]), under = union(0.002, f, mass), L = [];
  /** Where a pixel lies on the head, `l` above it; beside the face at the depth `z`. */
  const at = (x, y, l, z) => { const u = U(x), v = W(y); if (z != null) return [u, v, z]; const t = castRay(under, [u, v, 0.2], [0, 0, -1], 0.2); return [u, v, (t < 0 ? 0.02 : 0.2 - t) + l]; };
  const lay = (pts, o = {}) => L.push(waveLock(pts.map(([x, y, w, z]) => [...at(x, y, w * 0.5, z), w]), out, { strands: 3, wind: 0.7, steps: 9, k: 0.0012, ...o }));
  // the great lock over the middle of the brow: down from the parting, over to his left and rolled in under itself
  lay([[556, 200, 0.0115], [530, 258, 0.0145], [572, 306, 0.0155], [632, 306, 0.0145], [684, 312, 0.0115], [672, 350, 0.0075], [642, 356, 0.004]], { strands: 5, wind: 0.35, thin: 0.36 });
  lay([[628, 196, 0.007], [680, 232, 0.0078], [706, 282, 0.0074], [694, 332, 0.0056], [668, 330, 0.0034]]);
  lay([[690, 200, 0.0082], [742, 240, 0.0094], [738, 300, 0.0092], [778, 346, 0.0086], [794, 384, 0.0068], [764, 394, 0.004]]);
  lay([[765, 222, 0.0078], [814, 280, 0.0092], [806, 330, 0.0084], [838, 384, 0.0078], [858, 428, 0.006], [834, 440, 0.0036]]);
  lay([[800, 210, 0.008], [858, 300, 0.0098], [868, 370, 0.0094], [898, 420, 0.0084], [888, 462, 0.0062], [862, 462, 0.0036]]);
  lay([[876, 440, 0.0078], [904, 500, 0.0098], [876, 556, 0.0098], [908, 612, 0.0086], [944, 606, 0.0056], [936, 584, 0.0034]]);
  lay([[904, 610, 0.0076, 0.034], [958, 680, 0.0096, 0.036], [902, 740, 0.0096, 0.046], [956, 790, 0.0096, 0.04], [968, 850, 0.0078, 0.036], [932, 866, 0.0048, 0.046], [926, 838, 0.003, 0.05]]);
  lay([[898, 800, 0.0076, 0.034], [916, 880, 0.0094, 0.036], [892, 940, 0.0094, 0.038], [926, 1000, 0.0086, 0.026], [890, 1060, 0.0068, 0.022], [916, 1090, 0.0042, 0.022]]);
  lay([[478, 210, 0.0074], [462, 268, 0.009], [408, 312, 0.0098], [356, 330, 0.0092], [344, 376, 0.0076], [382, 398, 0.0056], [410, 372, 0.0034]]);
  lay([[420, 214, 0.0076], [356, 290, 0.0094], [290, 344, 0.0096], [286, 402, 0.0088], [330, 440, 0.0072], [350, 474, 0.0044]]);
  lay([[352, 380, 0.007], [298, 430, 0.0088], [288, 498, 0.0094], [336, 548, 0.0086], [300, 602, 0.0066], [336, 640, 0.004]]);
  lay([[300, 560, 0.0078, 0.03], [250, 630, 0.0098, 0.032], [262, 706, 0.01, 0.04], [324, 706, 0.0076, 0.05], [330, 672, 0.0042, 0.054]]);
  lay([[322, 716, 0.0078, 0.044], [268, 778, 0.0102, 0.036], [256, 858, 0.0106, 0.038], [286, 928, 0.0094, 0.046], [336, 910, 0.0062, 0.052], [322, 868, 0.0036, 0.054]]);
  // over the ears, behind those
  for (const s of [1, -1]) for (let i = 0; i < 8; i++) {
    const H = (k) => hash(311 + s, i, k), col = i % 2, z = 0.018 - 0.034 * col - 0.01 * H(1), y = 0.04 - 0.035 * Math.floor(i / 2) + 0.01 * H(2), x = s * (0.083 + 0.004 * col), q = (dx, dy, dz, w) => [x + s * dx, y + dy, z + dz, w];
    L.push(waveLock([q(-0.004, 0.018, -0.004, 0.0082), q(0.0065, 0.002, 0.002, 0.0104), q(0.0025, -0.016, 0.007, 0.0104), q(0.0105, -0.033, 0.002, 0.0094), q(0.0045, -0.047, 0.0075, 0.0072), q(-0.004, -0.046, 0.0125, 0.0042)], out, { strands: 3, wind: 0.8, steps: 9, k: 0.0012, phase: 6 * H(3), wave: 0.12 }));
  }
  // behind: locks that fall from the wreath to the nape
  for (let i = 0; i < 13; i++) {
    const a = (0.62 + 0.76 * i / 12) * Math.PI, H = (k) => hash(97, i, k), q = (e, l, da, rr) => { const A = a + da, C = Math.cos(e), p = [c[0] + Math.sin(A) * C * r[0] * l, c[1] + Math.sin(e) * r[1] * l, c[2] + Math.cos(A) * C * r[2] * l]; return [...p, rr]; };
    L.push(waveLock([q(0.5, 1, 0, 0.01), q(0.15, 1.05, 0.08 * (H(1) - 0.5), 0.0125), q(-0.2, 1.06, 0.1, 0.0125), q(-0.55, 1.08, -0.05, 0.0112), q(-0.85 - 0.2 * H(2), 1.12, 0.1, 0.006)], out, { strands: 3, wind: 0.8, steps: 9, k: 0.0012, wave: 0.25, phase: i }));
  }
  return union(0.003, f, union(0.0025, mass, ...L), wreath());
}

/**
 * The wreath: short sheaves of wheat stood side by side round the head like a crown. Over the brow two of them lie end to end, the cut straw in the middle; the
 * others lean outwards, the cut end up, tied low with a cord, the ears hanging out below; the ends of some are a rosette of seven thick stalks.
 */
function wreath() {
  const c = [0, 0.03, -0.018], parts = [];
  /** A sheaf from the ears at `a` to the cut end at `b`, `r` its radius there; `out` its upper side. */
  const sheaf = (a, b, r, out, seed, { tie = 0.24, squash = 0.8, buds = false } = {}) => {
    const y = V.norm(V.sub(b, a)), z = V.norm(V.mad(out, y, -V.dot(out, y))), x = V.cross(y, z), l = V.dist(a, b), n = 17, list = [], q = (u, v, t) => V.add(V.lerp(a, b, t), V.add(V.mul(x, u), V.mul(z, v)));
    const wide = (t) => (t < tie ? 0.56 + 0.1 * (tie - t) / tie : 0.56 + 0.44 * Math.pow((t - tie) / (1 - tie), 0.7));
    for (let i = 0; i < n; i++) {
      const A = i / n * 2 * Math.PI + 0.25 * hash(seed, i, 1), k = 0.86 + 0.08 * hash(seed, i, 2);
      list.push(sweep([tie - 0.04, tie + 0.25, 0.75, 1.2].map((t) => [...q(Math.cos(A) * r * k * wide(t), Math.sin(A) * r * k * squash * wide(t), t), r * 0.17 * (0.7 + 0.3 * wide(t))])));
    }
    list.push(cone(q(0, 0, tie), q(0, 0, 1.15), r * 0.46, r * 0.82));
    let s = intersect(union(0.001, ...list), plane(b, y), 0.0012);
    const top = [];
    for (let i = 0; i < 4; i++) {                                                                                   // ears: two rows of grains, a groove between them
      const A = (0.1 + 0.8 * i / 3) * Math.PI, m = 8;
      for (let j = 0; j < m; j++) { const t = -0.16 + (0.86 - 0.12 * (i % 2)) * j / m, k = wide(Math.max(0, t)) * 1.01, e = j % 2 ? 1 : -1, B = A + e * 0.115 / k, tilt = M3.mul(M3.fromAxes(x, y, z), M3.rotZ(-e * 22)); top.push(ellipsoid(q(Math.cos(B) * r * k, Math.sin(B) * r * squash * k, t), [r * 0.13, l * 0.082, r * 0.15], tilt)); }
    }
    if (buds) for (let i = 0; i < 7; i++) { const A = i / 6 * 2 * Math.PI, k = i === 6 ? 0 : 0.62 * r; top.push(ellipsoid(q(Math.cos(A) * k, Math.sin(A) * k * squash, 1.0), [r * 0.36, r * 0.3, r * 0.36], M3.fromAxes(x, y, z))); }
    const ring = []; for (let i = 0; i <= 18; i++) { const A = i / 18 * 2 * Math.PI, k = r * 0.64; ring.push([...q(Math.cos(A) * k, Math.sin(A) * k * squash, tie), r * 0.11]); }
    return union(0.0009, s, ...top, sweep(ring), sweep(ring.map((p) => [...V.mad(p, y, r * 0.19), p[3]])));
  };
  const at = (az, y, l) => { const a = az * Math.PI / 180; return [c[0] + Math.sin(a) * (0.084 + l), y, c[2] + Math.cos(a) * (0.106 + l)]; }, dir = (az, e = 0) => { const a = az * Math.PI / 180, k = e * Math.PI / 180; return [Math.sin(a) * Math.cos(k), Math.sin(k), Math.cos(a) * Math.cos(k)]; };
  parts.push(torus([0, 0.104, -0.018], 0.066, 0.02));
  parts.push(sheaf([-0.058, 0.1, 0.06], [-0.0014, 0.126, 0.07], 0.0265, [0, 0.45, 1], 3, { tie: 0.03, squash: 0.9 }), sheaf([0.058, 0.1, 0.06], [0.0014, 0.126, 0.07], 0.0265, [0, 0.45, 1], 5, { tie: 0.03, squash: 0.9 }));
  for (const [az, y0, y1, l, seed, r, buds] of [[-62, 0.058, 0.124, 0.018, 11, 0.0255, 0], [64, 0.058, 0.126, 0.018, 13, 0.0255, 0], [92, 0.048, 0.104, 0.034, 15, 0.022, 1], [-96, 0.05, 0.108, 0.022, 19, 0.024, 0], [122, 0.056, 0.115, 0.014, 21, 0.0245, 0], [-126, 0.056, 0.115, 0.012, 23, 0.0245, 0], [151, 0.056, 0.118, 0.01, 29, 0.0245, 0], [180, 0.056, 0.12, 0.008, 31, 0.0245, 0], [-153, 0.056, 0.118, 0.01, 37, 0.0245, 0]])
    parts.push(sheaf(at(az, y0, l - 0.004), at(az, y1, l + 0.012), r, dir(az, -14), seed, { buds }));
  parts.push(sheaf([-0.052, 0.112, 0.036], [-0.044, 0.15, 0.036], 0.0175, [-0.3, 0.2, 1], 41), sheaf([0.052, 0.112, 0.036], [0.048, 0.152, 0.036], 0.0175, [0.3, 0.2, 1], 43));
  parts.push(sheaf(at(80, -0.026, 0.014), at(76, 0.026, 0.038), 0.0225, dir(78, -20), 47, { buds: true }), sheaf(at(-82, -0.018, 0.012), at(-78, 0.032, 0.03), 0.021, dir(-80, -20), 53, { buds: true }));
  return union(0.0018, ...parts);
}

/* ------------------------------------------------------------------------------------------------- the body */

const HEAD = { at: [0.004, 1.6165, 0.1165], look: [-0.0934, -0.6783, 0.7288], up: [-0.1297, 0.734, 0.6666], size: 0.95 };
const J = {
  hip: { L: [0.072, 0.915, 0.022], R: [-0.07, 0.908, 0.024] }, knee: { L: [0.058, 0.503, 0.042], R: [-0.08, 0.489, 0.052] }, ankle: { L: [0.058, 0.078, -0.004], R: [-0.062, 0.078, -0.004] },
  front: { L: [0.02, 0.05, 1], R: [-0.12, 0.05, 1] }, toe: { L: [0.02, 0, 1], R: [-0.2, 0, 1] },
  sh: { L: [0.172, 1.44, 0.024], R: [-0.166, 1.43, 0.026] }, el: { L: [0.186, 1.582, 0.292], R: [-0.196, 1.552, 0.294] }, wr: { L: [0.18, 1.702, 0.052], R: [-0.186, 1.7, 0.062] },
  hand: { L: { dir: [-0.12, 0.86, -0.5], back: [0.93, 0.02, 0.25] }, R: { dir: [0.12, 0.86, -0.5], back: [-0.93, 0.02, 0.25] } },
};
const PALM = { curl: [[2, 10, 6], [4, 12, 7], [7, 16, 9], [12, 20, 12]], thumb: [[0.8, 0.52, -0.25], [0.55, 0.8, -0.2], [0.4, 0.9, -0.12]], spread: [8, 2, -4, -11] };

/**
 * A foot as people meet it, at the height of their eyes: long separate toes with joints and nails, tendons that fan over the instep, a vein across them, sharp
 * ankle bones. The big toe is rubbed bright by everybody who makes a wish.
 */
function foot(k) {
  const side = k === 'L' ? 1 : -1, an = J.ankle[k], f = V.norm(J.toe[k]), r = [f[2] * side, 0, -f[0] * side], P = (fw, out, h) => [an[0] + f[0] * fw + r[0] * out, h, an[2] + f[2] * fw + r[2] * out], Q = M3.fromAxes(V.mul(r, side), [0, 1, 0], f);
  const base = union(0.018, ellipsoid(P(-0.034, 0, 0.034), [0.031, 0.036, 0.038], Q), cone(P(0, 0, 0.115), P(-0.004, 0, 0.055), 0.031, 0.036), limb([[...P(-0.045, 0, 0.105), 0.011], [...P(-0.05, 0, 0.075), 0.0115], [...P(-0.052, 0, 0.045), 0.017]]),
    ellipsoid(P(0.055, -0.006, 0.05), [0.036, 0.031, 0.068], M3.mul(Q, M3.rotX(19))), ellipsoid(P(0.112, -0.022, 0.026), [0.03, 0.025, 0.036], Q), ellipsoid(P(0.095, 0.02, 0.022), [0.033, 0.021, 0.046], Q), cone(P(-0.03, 0.014, 0.014), P(0.075, 0.036, 0.013), 0.015, 0.0145));
  const T = [
    [[0.112, -0.027, 0.03, 0.0175], [0.152, -0.031, 0.0325, 0.0178], [0.182, -0.032, 0.0235, 0.0188], [0.198, -0.0315, 0.018, 0.0168]], [[0.108, -0.004, 0.036, 0.0118], [0.153, -0.0025, 0.04, 0.0122], [0.183, 0.0, 0.0245, 0.0122], [0.196, 0.0005, 0.0145, 0.0118]],
    [[0.1, 0.0155, 0.034, 0.0112], [0.143, 0.02, 0.0375, 0.0115], [0.171, 0.0235, 0.0225, 0.0115], [0.183, 0.025, 0.014, 0.0111]], [[0.09, 0.0315, 0.03, 0.0106], [0.13, 0.039, 0.033, 0.011], [0.156, 0.0435, 0.02, 0.0109], [0.167, 0.0455, 0.0128, 0.0105]],
    [[0.076, 0.045, 0.024, 0.0112], [0.11, 0.055, 0.0265, 0.0112], [0.132, 0.06, 0.0165, 0.0108], [0.142, 0.0625, 0.0125, 0.0102]]];
  let g = add(base, T.map((t) => [digit(t.map(([x, y, z]) => P(x, y, z)), t.map((q) => q[3]), { out: [0, 1, 0], bony: 0.9, nail: false }), 0.0045]));
  g = add(g, [[sphere(P(-0.006, 0.029, 0.069), 0.0125), 0.01], [sphere(P(0.002, -0.029, 0.082), 0.0145), 0.01], ...T.map(([q], i) => [sunk(g, [[...P(0.03, 0.004 * (i - 1), 0.08), 0.005], [...P(0.066, q[1] * 0.6, 0.068), 0.0052], [...P(q[0] - 0.006, q[1], q[2] + 0.014), 0.0046]], 0.25), 0.006]),
    [sunk(g, [[...P(0.01, -0.03, 0.075), 0.0032], [...P(0.05, -0.026, 0.07), 0.0036], [...P(0.082, -0.004, 0.06), 0.0036], [...P(0.088, 0.018, 0.05), 0.003]], 0.1), 0.004]]);
  // the nails: broad plates, each in its bed
  const nails = T.map((t) => {
    const [a, b] = [t[2], t[3]].map(([x, y, z]) => P(x, y, z)), rt = t[3][3], d = V.norm(V.sub(b, a)), o = V.norm(V.sub([0, 1, 0], V.mul(d, d[1]))), N = M3.fromAxes(V.cross(o, d), o, d), c = V.mad(V.mad(b, d, rt * 0.16), o, rt * 0.74);
    return [ellipsoid(V.mad(c, o, rt * 0.2), [rt * 0.84, rt * 0.38, rt * 1.04], N), ellipsoid(V.mad(c, d, rt * -0.02), [rt * 0.74, rt * 0.31, rt * 1.03], N)];
  });
  g = add(carve(g, nails.map(([bed]) => [bed, 0.0016])), nails.map(([, plate]) => [plate, 0.0006]));
  return intersect(g, plane([0, 0.0005, 0], [0, -1, 0]), 0.004);
}

/** A muscle on the body: a smooth roll through `[x, y, z, r]` points of its skin, its middle `sink` radii under it (1: nothing shows), the ends dive. */
const sunk = (f, pts, sink, tight = false) => { const m = pts.length - 1; return (tight ? tube : sweep)(spline(pts.map(([x, y, z, r], i) => { const p = snap(f, [x, y, z]), k = i === 0 || i === m ? 1.15 : sink; return [...V.mad(p, normalAt(f, p, 6e-3), -k * r), r]; }), tight ? 10 : 6)); };

/** Where a line of sight that passes the clay comes nearest to it. */
function beside(f, x, y) { const { o, d } = A3.ray(x, y); let best = null, low = 1e9; for (let t = 2.4; t < 4.2; t += 0.004) { const p = V.mad(o, d, t), v = f(...p); if (v < low) { low = v; best = p; } } return snap(f, best); }

/**
 * The trunk is not the library's: Terebenev cut a few broad planes and long quiet lines where nature has many small ones. Limbs and shoulders come from the
 * athlete, the chest and the belly are drawn on the photographs.
 */
export function flesh() {
  const both = (fn) => [fn(1), fn(-1)], hull = union(0.05,
    trunk([[0.002, 0.76, 0.02, 0.125, 0.1, 0.1], [0.002, 0.85, 0.024, 0.142, 0.118, 0.11], [0.002, 0.94, 0.038, 0.147, 0.128, 0.105], [0.002, 1.03, 0.06, 0.148, 0.11, 0.09], [0.002, 1.105, 0.066, 0.149, 0.1, 0.094], [0.003, 1.18, 0.05, 0.155, 0.107, 0.1], [0.004, 1.26, 0.03, 0.168, 0.12, 0.122], [0.005, 1.33, 0.014, 0.174, 0.128, 0.13], [0.006, 1.395, 0.004, 0.166, 0.112, 0.118], [0.006, 1.445, 0.0, 0.12, 0.085, 0.085], [0.006, 1.48, 0.0, 0.07, 0.05, 0.05]]),
    ...both((d) => ellipsoid([0.002 + 0.064 * d, 0.872, -0.03], [0.074, 0.092, 0.08])));
  const legs = [1, -1].map((side) => {
    const k = side > 0 ? 'L' : 'R', L = leg({ hip: J.hip[k], knee: J.knee[k], ankle: J.ankle[k], front: J.front[k], side, male: 1, s: 1.08, thigh: 0.9 }), { T, C } = L;
    // the calves swell out on both sides, the outer head higher; over the knee the two drops of the thigh
    const f = add(L.field, [[limb([[...C(0.06, 0.02, -0.02), 0.03], [...C(0.25, 0.03, -0.026), 0.041], [...C(0.48, 0.017, -0.022), 0.028]]), 0.024], [limb([[...C(0.1, -0.02, -0.022), 0.03], [...C(0.32, -0.028, -0.028), 0.04], [...C(0.54, -0.012, -0.022), 0.026]]), 0.024],
      [ellipsoid(T(0.84, -0.034, 0.034), [0.025, 0.05, 0.026]), 0.016], [ellipsoid(T(0.79, 0.032, 0.034), [0.023, 0.055, 0.024]), 0.016]]);
    return carve(f, [furrow(f, [C(0.1, 0.03, 0.04), C(0.3, 0.034, 0.03), C(0.62, 0.026, 0.022)], 0.005, 0.016, 0.3), furrow(f, [C(0.12, -0.03, 0.034), C(0.35, -0.034, 0.02), C(0.7, -0.026, 0.012)], 0.005, 0.016, 0.3)]);
  });
  let f = union(0.045, hull, union(0.006, ...legs.map((g, i) => union(0.016, intersect(g, plane([0, 0.075, 0], [0, -1, 0]), 0.012), foot(i ? 'R' : 'L')))));
  // the arms: heavy, bent to the utmost, the biceps a ball; the caps of the shoulders pushed up against the neck
  const NECK = [0.005, 1.45, 0.028];
  for (const side of [1, -1]) {
    const k = side > 0 ? 'L' : 'R', sh = J.sh[k], el = J.el[k], wr = J.wr[k], h = J.hand[k], up = V.norm(V.sub(el, sh));
    const inn = V.norm(V.sub(V.sub(wr, el), V.mul(up, V.dot(V.sub(wr, el), up)))), A = arm({ sh, el, wr, root: V.lerp(sh, [0.02 * side, 1.38, 0.0], 0.42), into: V.mad(wr, V.norm(h.dir), 0.04), front: inn, side, male: 1, s: 1.08, r: 1.12, sharp: true }), tip = V.mad(el, V.norm(V.sub(el, V.lerp(sh, wr, 0.5))), 0.036);
    const cap = (z, y, r, t) => { const o = [side, 0, 0]; return limb([[...V.add(sh, [-side * 0.03, y, z]), r * 0.85], [...V.add(V.lerp(sh, el, 0.2), V.add(V.mul(o, 0.022), [0, 0.012, z * 0.8])), r], [...V.add(V.lerp(sh, el, t), V.add(V.mul(o, 0.022), [0, 0, z * 0.4])), r * 0.5]]); };
    f = add(f, [
      [A.field, 0.03], [ellipsoid(tip, [0.02, 0.02, 0.02]), 0.03], [union(0.016, cap(0.02, 0.022, 0.034, 0.5), cap(-0.01, 0.026, 0.038, 0.55), cap(-0.036, 0.014, 0.036, 0.5)), 0.026],
      [cone(V.add(NECK, [0.02 * side, 0.03, -0.05]), V.add(sh, [-0.012 * side, 0.03, -0.02]), 0.05, 0.04), 0.035],                          // the muscle that hangs the shoulder on the neck
      [cone([0.045 * side, 1.43, 0.03], V.add(sh, [-0.01 * side, 0.0, 0.03]), 0.036, 0.04), 0.035],
      [hand(wr, h.dir, h.back, k, PALM, 1.06).field, 0.014],
    ]);
  }
  // the neck, bent forward under the load, its two cords, the collar bones
  const on = (p) => V.add(HEAD.at, p), pit = [0.012, 1.452, 0.078];
  f = add(f, [[cone([0.004, 1.42, -0.006], on([0, 0.01, -0.045]), 0.066, 0.06), 0.035], [cone([0.006, 1.45, 0.006], on([0, 0.0, -0.02]), 0.057, 0.052), 0.024],
    ...both((d) => [limb([[...on([0.066 * d, 0.0, -0.035]), 0.015], [0.048 * d, 1.51, 0.055, 0.0165], [...V.add(pit, [0.013 * d, 0.0, -0.008]), 0.0095]]), 0.014]),
    ...both((d) => [sunk(f, [[...V.add(pit, [0.016 * d, -0.002, 0.0]), 0.0105], [0.075 * d, 1.45, 0.082, 0.0095], [0.13 * d, 1.464, 0.05, 0.011]], 0.62), 0.02])]);
  const P = (x, y, lift = 0) => { const q = A3.onto(f, x, y) || beside(f, x, y); return V.mad(q, normalAt(f, q), lift); };                                         // on the skin, at a pixel of the frontal photograph
  const roll = (k, sink, ...pts) => sunk(f, pts.map(([x, y, r]) => [...P(x, y), r]), sink), shield = (k, sink, ...pts) => sunk(f, pts.map(([x, y, r]) => [...P(x, y), r]), sink, true), line = (r, k, lift, ...pts) => furrow(f, pts.map(([x, y]) => P(x, y)), r, k, lift);
  // breast muscles: one broad shield each, from the breastbone to the armpit, its lower edge a clean step
  f = add(f, [
    [shield(0, 0.72, [866, 292, 0.03], [840, 322, 0.052], [806, 330, 0.058], [780, 304, 0.046]), 0.034], [shield(0, 0.72, [892, 294, 0.03], [914, 326, 0.052], [942, 334, 0.056], [968, 312, 0.044]), 0.034],
    [roll(0, 0.6, [872, 356, 0.02], [838, 350, 0.026], [808, 354, 0.026], [784, 358, 0.02]), 0.018], [roll(0, 0.6, [896, 362, 0.02], [925, 358, 0.026], [950, 361, 0.026], [968, 367, 0.018]), 0.018],
  ]);
  // the two long columns of the belly, the plate under them, the flanks that swell outside
  f = add(f, [
    [roll(0, 0.62, [872, 398, 0.022], [856, 425, 0.031], [850, 465, 0.034], [852, 510, 0.032], [858, 550, 0.026]), 0.022], [roll(0, 0.62, [905, 402, 0.022], [923, 430, 0.031], [929, 468, 0.034], [923, 510, 0.032], [918, 552, 0.026]), 0.022],
    [ellipsoid(P(884, 590, -0.03), [0.076, 0.095, 0.041]), 0.024],
    [roll(0, 0.6, [806, 400, 0.02], [792, 440, 0.03], [784, 490, 0.03], [786, 540, 0.034], [800, 580, 0.026]), 0.024], [roll(0, 0.6, [958, 402, 0.014], [972, 440, 0.022], [972, 490, 0.024], [968, 545, 0.03], [958, 590, 0.022]), 0.022],
  ]);
  f = carve(f, [
    line(0.0062, 0.02, 0.1, [868, 272], [879, 300], [882, 335], [886, 372]), line(0.0058, 0.018, 0.1, [889, 388], [892, 430], [890, 475], [887, 520]),       // breastbone, white line
    line(0.005, 0.012, 0.22, [765, 384], [795, 378], [830, 372], [858, 373], [886, 386]), line(0.005, 0.012, 0.22, [888, 386], [905, 380], [930, 378], [955, 382], [978, 392]),      // the lower edge of the breast
    line(0.0056, 0.02, 0.3, [882, 393], [850, 403], [828, 422], [816, 458], [812, 505], [814, 555], [818, 610]), line(0.0056, 0.02, 0.3, [893, 393], [925, 400], [950, 418], [963, 455], [961, 505], [954, 555], [948, 605]),    // the arch of the ribs and the outer side of the columns
    line(0.0038, 0.014, 0.6, [822, 521], [855, 524], [886, 520]), line(0.0038, 0.014, 0.6, [890, 521], [918, 525], [950, 519]),      // the crease over the navel
    [ellipsoid(P(888, 548, 0.001), [0.0072, 0.0085, 0.013]), 0.006],
  ]);
  f = add(f, [[ellipsoid(P(887, 540, -0.002), [0.013, 0.006, 0.006]), 0.008]]);
  // the drop of the breastbone's end, and the nipples in their rings
  f = add(f, [[ellipsoid(P(888, 384, -0.004), [0.011, 0.009, 0.008]), 0.008], ...[[805, 328], [963, 343]].flatMap(([x, y]) => { const q = P(x, y), n = normalAt(f, q), R = M3.alongY(n, [0, 1, 0]); return [[torus(V.mad(q, n, -0.0006), 0.0098, 0.0014, R), 0.0025], [sphere(V.mad(q, n, 0.0002), 0.0034), 0.003]]; })]);
  // the fingers of the serratus, between the great muscle of the back and the ribs: four short rolls, one under the other
  f = add(f, both((d) => [0, 1, 2, 3].map((i) => { const y = 1.305 - 0.036 * i, q = (a, dy, r) => { const e = a * Math.PI / 180, c = [0.004, y + dy, 0.02]; return [...snap(f, V.add(c, [d * Math.cos(e) * 0.17, 0, Math.sin(e) * 0.13])), r]; }; return [sunk(f, [q(-4, 0.026, 0.009), q(12, 0.012, 0.0165), q(27, -0.004, 0.0175), q(42, -0.022, 0.009)], 0.62), 0.009]; })).flat());
  // the great muscle of the back: a wing from the armpit to the loins
  f = add(f, both((d) => [sunk(f, [[d * 0.165, 1.4, -0.03, 0.03], [d * 0.168, 1.3, -0.045, 0.042], [d * 0.145, 1.2, -0.035, 0.034], [d * 0.105, 1.1, -0.01, 0.018]], 0.55), 0.026]));
  // the back: blades drawn together, the ropes beside the furrow of the spine, the cleft
  f = add(f, both((d) => [sunk(f, [[d * 0.05, 1.385, -0.12, 0.024], [d * 0.095, 1.35, -0.125, 0.04], [d * 0.1, 1.27, -0.12, 0.024]], 0.55), 0.024]));
  f = add(f, both((d) => [sunk(f, [[d * 0.034, 1.25, -0.11, 0.02], [d * 0.036, 1.1, -0.04, 0.03], [d * 0.032, 0.99, -0.07, 0.02]], 0.5), 0.02]));
  f = carve(f, [furrow(f, [[0.005, 1.4, -0.13], [0.004, 1.25, -0.11], [0.002, 1.1, -0.04], [0, 0.98, -0.08]], 0.008, 0.026, 0.1), furrow(f, [[-0.004, 0.94, -0.09], [-0.004, 0.87, -0.12], [-0.004, 0.8, -0.09]], 0.009, 0.018, -0.1)]);
  return f;
}

/* ------------------------------------------------------------------------------------------------- the hide */

/** The curve of an edge round the hips: `[degrees from the front towards his left, height]` knots, closed. */
const edge = (k) => { const K = k.slice().sort((a, b) => a[0] - b[0]), n = K.length; return (a) => { let x = ((a - K[0][0]) % 360 + 360) % 360 + K[0][0], i = 0; while (i + 1 < n && K[i + 1][0] <= x) i++; const p = (j) => { const q = ((j % n) + n) % n, w = Math.floor(j / n); return [K[q][0] + 360 * w, K[q][1]]; }, [x1, y1] = p(i), [x2, y2] = p(i + 1), [x0, y0] = p(i - 1), [x3, y3] = p(i + 2), t = (x - x1) / (x2 - x1), h = x2 - x1, m1 = (y2 - y0) / (x2 - x0) * h, m2 = (y3 - y1) / (x3 - x1) * h, t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * y1 + (t3 - 2 * t2 + t) * m1 + (3 * t2 - 2 * t3) * y2 + (t3 - t2) * m2; }; };

export const EDGES = {        // the front half read off the frontal photograph with .onto(), the rest from the views of the porch
  top: edge([[-110, 1.075], [-72, 1.02], [-50, 0.976], [-31, 0.942], [-2, 0.929], [12, 0.927], [24, 0.938], [36, 0.963], [55, 1.01], [75, 1.055], [95, 1.08], [135, 1.085], [180, 1.09], [210, 1.09]]),
  roll: edge([[-120, 1.05], [-92, 1.02], [-68, 0.982], [-46, 0.922], [-28, 0.883], [-3, 0.854], [22, 0.844], [41, 0.854], [56, 0.902], [75, 0.97], [95, 1.02], [135, 1.05], [180, 1.06], [215, 1.06]]),
  skirt: edge([[-125, 1.0], [-92, 0.94], [-66, 0.895], [-54, 0.856], [-41, 0.83], [-20, 0.811], [15, 0.806], [45, 0.824], [62, 0.872], [78, 0.935], [95, 0.975], [135, 1.015], [180, 1.03], [215, 1.02]]),
  low: edge([[-135, 0.975], [-92, 0.888], [-67, 0.823], [-55, 0.808], [-45, 0.77], [-32, 0.734], [-12, 0.702], [7, 0.7], [28, 0.71], [40, 0.714], [48, 0.688], [62, 0.684], [73, 0.7], [88, 0.8], [105, 0.89], [135, 0.97], [180, 0.995], [205, 0.99]]),
};

/** The smooth form under the hide and its lattice. */
export function hips(body) {
  const hull = union(0.05, ellipsoid([0.002, 0.99, 0.064], [0.142, 0.12, 0.108]), ellipsoid([0.002, 0.9, 0.022], [0.15, 0.12, 0.124]), cone([0.072, 0.9, 0.022], [0.066, 0.6, 0.05], 0.094, 0.078), cone([-0.072, 0.9, 0.022], [-0.08, 0.6, 0.05], 0.094, 0.078), cone([0, 0.9, 0.03], [0, 0.6, 0.05], 0.1, 0.09));
  const base = wrap(union(0.03, hull, offset(body, 0.002)), { axis: [[0, 1.14, 0.06], [0, 0.58, 0.035]], cell: 0.012, soft: 5, radius: 0.16 });
  return { hull, base };
}

/**
 * Carved fur as a relief: flames in rows that overlap like tiles, every one an S of three strands that rises from under the row above and ends in a hook.
 * `X` metres across, `D` metres up from the hem. Returns the height over the skin, metres.
 */
function fur(X, D, { pitch = 0.038, step = 0.04, len = 0.1, high = 0.0145, groove = 0.0066, seed = 1, sway = 0.0105 } = {}) {
  let best = 0;
  for (let r = Math.max(0, Math.floor((D - len * 1.15) / step)); r <= Math.floor(D / step) + 1; r++) {
    const x0 = (r % 2) * pitch * 0.5, i0 = Math.round((X - x0) / pitch);
    for (let i = i0 - 1; i <= i0 + 1; i++) {
      const H = (k) => hash(seed + r * 37, i, k), L = len * (0.8 + 0.4 * H(1)), d0 = r * step + (r ? 0.02 * (H(2) - 0.5) : 0), u = 1 - (D - d0) / L; if (u <= 0 || u >= 1) continue;
      const A = sway * (0.75 + 0.5 * H(3)), c = x0 + i * pitch + pitch * 0.45 * (H(4) - 0.5) + A * Math.sin(u * 8.2 + 0.3 + 1.1 * H(5)) + 0.008 * Math.max(0, u - 0.72) / 0.28, w = pitch * (0.62 + 0.16 * H(6)) * (0.5 + 0.5 * smoothstep(0, 0.35, u)) * (0.12 + 0.88 * Math.sqrt(1 - smoothstep(0.42, 1.02, u))), q = (X - c) / w; if (q <= -1 || q >= 1) continue;
      const round = Math.sqrt(1 - q * q), ridge = Math.pow(Math.abs(Math.cos(2 * Math.PI * q + 0.25 * Math.sin(5 * u))), 0.65), h = high * (0.3 + 0.7 * smoothstep(0, 0.7, u)) * (0.45 + 0.55 * round) * (1 - 0.35 * smoothstep(0.86, 1, u)) - groove * (1 - ridge) * smoothstep(0, 0.25, u);
      if (h > best) best = h;
    }
  }
  return best;
}
/** How far the hem draws back between two tips of the lowest row. */
const notch = (X, pitch = 0.038) => { const t = Math.abs(((X / pitch) % 1 + 1) % 1 - 0.5) * 2; return 0.016 * Math.pow(1 - t, 1.3); };

function hide(body) {
  const { base } = hips(body), o = [], R = 0.16;
  /** A point of the hull at an angle and a height, `lift` metres out of it. */
  const at = (a, y, lift = 0) => { base.eval(((a * Math.PI / 180) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) * R, 1.14 - y, o); return [o[0] + o[3] * lift, o[1] + o[4] * lift, o[2] + o[5] * lift]; };
  /** A band between two edges, its thickness and its lift as functions of the way down (0..1) and the angle; `N` points round, `rows` down. */
  const band = (A, B, rise, half, rows = 26, N = 260) => {
    const pos = [], idx = [], hf = [];
    for (let j = 0; j <= rows; j++) for (let i = 0; i < N; i++) { const a = i / N * 360, v = j / rows, t = A(a), y = t + (B(a) - t) * v; pos.push(...at(a, y, rise(v, a > 180 ? a - 360 : a))); hf.push(half); if (j < rows) { const p = i + N * j, q = (i + 1) % N + N * j; idx.push(p, p + N, q, q, p + N, q + N); } }
    return shell(Float64Array.from(pos), idx, Float64Array.from(hf));
  };
  const G = (x) => Math.exp(-x * x), { top, roll, skirt, low } = EDGES, across = (a) => a * Math.PI / 180 * R;
  // the smooth inner side, turned out: a thick lip above, a tuck that runs from the middle up to the left hip, a second fold sagging below
  const tuck = (a) => 0.5 - 0.2 * smoothstep(0, 80, a) - 0.16 * smoothstep(-10, -100, a);
  const fill = band((a) => top(a) - 0.008, (a) => roll(a) - 0.05, () => -0.014, 0.019, 20);
  const smooth = band((a) => top(a), (a) => roll(a) - 0.012, (v, a) => 0.0115 + 0.0085 * G((v - 0.1) / 0.14) + 0.0125 * G((v - tuck(a) - 0.2) / 0.2) - 0.004 * G((v - tuck(a)) / 0.12) * smoothstep(-80, 10, a) + 0.0035 * Math.sin(2.2 * v * Math.PI + 0.03 * a) * smoothstep(-100, -30, a), 0.006, 34);
  // the edge of the fur rolled over, and the skirt
  const F1 = { seed: 11, pitch: 0.034, step: 0.036, len: 0.08, high: 0.0125, groove: 0.0058, sway: 0.009 }, F2 = { seed: 71 };
  const rolled = band((a) => roll(a) + 0.004, (a) => skirt(a) - 0.002, (v, a) => { const h = roll(a) - skirt(a), D = (1 - v) * (h + 0.012); return 0.004 + 0.0145 * Math.sqrt(Math.max(0, 1 - (2 * v - 1) ** 2)) + fur(across(a) + 0.5 * D, D, F1); }, 0.0065, 60, 620);
  const under = band((a) => skirt(a) + 0.02, (a) => low(a) + notch(across(a > 180 ? a - 360 : a)), (v, a) => 0.0045 + 0.002 * v + fur(across(a) + 0.12 * (1 - v) * (skirt(a) - low(a)), (1 - v) * (skirt(a) + 0.02 - low(a)), F2), 0.0062, 90, 620);
  return union(0.004, fill, smooth, union(0.0015, rolled, under));
}

/** At the left hip: a flap of the fur that hangs free, and behind it the long smooth strip of a leg with its end turned up. */
function flaps() {
  const row = (y, z0, z1, x, dx = 0) => [0, 0.33, 0.67, 1].map((u) => [x + dx * (u - 0.5) + 0.008 * Math.sin(u * 3.1), y, z0 + (z1 - z0) * u]);
  const rows = [row(1.05, -0.03, 0.03, 0.166), row(0.985, -0.05, 0.05, 0.186, 0.004), row(0.9, -0.052, 0.066, 0.194, 0.004), row(0.81, -0.036, 0.066, 0.19, 0.002), row(0.735, -0.014, 0.058, 0.177), row(0.68, 0.0, 0.05, 0.167), row(0.64, 0.012, 0.036, 0.162)];
  const NU = 64, NV = 210, pos = [], idx = [], hf = [], sp = [0, 1, 2, 3].map((i) => spline(rows.map((r) => [...r[i], 0]), 8)), L = sp[0].length - 1, high = 0.44;
  const S = (u, v) => { const j = Math.min(L - 1, Math.floor(v * L)), t = v * L - j, q = sp.map((c) => V.lerp(c[j], c[j + 1], t)), k = Math.min(2, Math.floor(u * 3)), s = u * 3 - k; return V.lerp(q[k], q[k + 1], s); };
  for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) {
    const u = i / NU, v = j / NV, wag = 0.05 * Math.sin(v * 31) + 0.04 * Math.sin(v * 17 + 2), p = S(Math.max(0, Math.min(1, u + wag * (2 * u - 1) * smoothstep(0.12, 0.3, v) - 0.06 * (2 * u - 1))), v), w = 1 - (2 * u - 1) ** 4, X = p[2] + 0.1, h = fur(X, (1 - v) * high, { seed: 131, step: 0.043 });
    pos.push(p[0] + 0.004 * w + h * (0.35 + 0.65 * w), p[1] + (v > 0.97 ? notch(X) * (v - 0.97) / 0.03 : 0), p[2]); hf.push(0.0072); if (j < NV && i < NU) { const q = i + (NU + 1) * j; idx.push(q, q + 1, q + NU + 1, q + 1, q + NU + 2, q + NU + 1); }
  }
  const list = [shell(Float64Array.from(pos), idx, Float64Array.from(hf))];
  // the strip: smooth, a fold along it, a round tongue at its end
  const strip = [[0.176, 1.045, -0.024, 0.016], [0.204, 0.98, -0.026, 0.0195], [0.217, 0.9, -0.028, 0.019], [0.216, 0.81, -0.023, 0.0185], [0.203, 0.73, -0.014, 0.019], [0.19, 0.668, -0.006, 0.0225], [0.186, 0.642, -0.004, 0.02]];
  const line = strip.slice(1, 6).map(([x, y, z, r]) => [x + r * 0.75, y, z + 0.007, 0.003]);
  list.push(carve(tube(spline(strip, 8), { flat: 0.62, up: [1, 0, 0] }), [[sweep(spline(line, 5)), 0.006]]));
  // where they are gathered: the end of the hide drawn through under the lip
  list.push(union(0.006, sweep(spline([[0.146, 1.08, 0.036, 0.011], [0.168, 1.062, 0.016, 0.0165], [0.181, 1.03, 0.002, 0.019], [0.183, 0.985, -0.004, 0.015]], 6)), sweep(spline([[0.144, 1.078, -0.045, 0.011], [0.17, 1.05, -0.036, 0.0155], [0.18, 1.005, -0.034, 0.015]], 6))));
  return union(0.004, ...list);
}

/* ------------------------------------------------------------------------------------------------- the whole */

export function build({ parts = null } = {}) {
  const has = (n) => !parts || parts.includes(n), body = flesh(), list = [];
  const hz = V.norm(HEAD.look), hy = V.norm(V.mad(HEAD.up, hz, -V.dot(HEAD.up, hz))), R = M3.fromAxes(V.cross(hy, hz), hy, hz);
  if (has('body')) list.push(body);
  if (has('head')) list.push(posed(head(), R, HEAD.at, HEAD.size));
  if (has('hide')) list.push(hide(body), flaps());
  if (has('ground')) list.push(ground());
  return union(0.006, ...list);
}
/** The slab he stands on, a hand high, and the pier's stone between his heels. */
const ground = () => box([-0.01, -0.02, 0.06], [0.3, 0.02, 0.24], 0.004);
