/**
 * The form of the horse as one solid: the masses of the animal (ribs, haunches, shoulder blades, muscles, tendons,
 * the bones of the head) as ellipsoids and round cones melted together, a signed distance `d(x, y, z)` in the
 * modelling frame of horse.js (metres at withers 1.65; x to the left, y up, z to the nose; both halves alike).
 *
 * horse.js draws the skin by casting rays from the axis of each part to this one surface, so neighbouring parts
 * (barrel, neck, legs) meet without a seam whatever net each has, and lays the harness, the mane and the rug ON it
 * (`lay`): a strap cannot float or sink. Plain numbers, no three.js; runs once in the worker.
 */
import { RIG } from './horserig.js';

/** Parts of the solid that a cast looks at. */
export const MASS = Object.freeze({ TRUNK: 1, NECK: 2, HEAD: 4, FORE: 8, HIND: 16, DOCK: 32, ALL: 63 });

const ELL = 0;
const CONE = 1;
/** `[mass, kind, blend k (negative: cut out), ...numbers]` in body space; those of the head in its own frame (t, f, x). */
const M = [];
/** An ellipsoid: middle and radii. */
const ell = (mass, k, x, y, z, rx, ry, rz) => M.push([mass, ELL, k, x, y, z, rx, ry, rz]);
/** A round cone from a to b; `sx` its breadth against its depth. */
const cone = (mass, k, a, b, ra, rb, sx = 1) => M.push([mass, CONE, k, a[0], a[1], a[2], b[0] - a[0], b[1] - a[1], b[2] - a[2], ra, rb, sx]);

{
  const { TRUNK, NECK, HEAD, FORE, HIND, DOCK } = MASS;
  // ---- the trunk: ribs, belly, loin, withers, croup, breast
  ell(TRUNK, 0, 0, 1.165, 0.1, 0.3, 0.352, 0.6);
  ell(TRUNK, 0.1, 0, 1.135, -0.26, 0.292, 0.285, 0.46);
  ell(TRUNK, 0.12, 0, 1.36, -0.26, 0.19, 0.205, 0.5);
  ell(TRUNK, 0.12, 0, 1.485, 0.42, 0.07, 0.165, 0.3);
  ell(TRUNK, 0.1, 0, 1.36, -0.62, 0.22, 0.265, 0.33);
  ell(TRUNK, 0.12, 0, 1.17, 0.6, 0.2, 0.26, 0.24);
  // the two bellies of the breast muscle with the furrow between
  ell(TRUNK, 0.045, 0.085, 1.12, 0.77, 0.082, 0.13, 0.095);
  // ---- the neck: crest, the mass of it, windpipe; the muscle that runs from the jaw to the breast
  cone(NECK, 0.14, [0, 1.56, 0.46], [0, 2.035, 0.95], 0.085, 0.052);
  cone(NECK, 0.1, [0, 1.42, 0.58], [0, 1.95, 0.99], 0.165, 0.092);
  cone(NECK, 0.09, [0, 1.24, 0.76], [0, 1.83, 1.07], 0.105, 0.066);
  cone(NECK, 0.035, [0.06, 1.2, 0.8], [0.062, 1.84, 1.04], 0.05, 0.03);
  // ---- fore: shoulder blade, arm, the triceps behind it, forearm, knee, cannon with its tendons, fetlock, pastern
  cone(FORE, 0.09, [0.12, 1.53, 0.42], [0.185, 1.2, 0.72], 0.075, 0.092);
  ell(FORE, 0.05, 0.205, 1.17, 0.72, 0.066, 0.088, 0.085);
  ell(FORE, 0.06, 0.198, 1.12, 0.53, 0.092, 0.175, 0.145);
  cone(FORE, 0.06, [0.185, 1.12, 0.68], [0.178, 0.955, 0.545], 0.088, 0.08);
  cone(FORE, 0.05, [0.172, 0.97, 0.54], [0.165, 0.56, 0.542], 0.07, 0.044, 0.92);
  ell(FORE, 0.045, 0.182, 0.84, 0.572, 0.056, 0.135, 0.058);
  ell(FORE, 0.045, 0.168, 0.86, 0.492, 0.045, 0.13, 0.046);
  ell(FORE, 0.03, 0.165, 0.507, 0.55, 0.0455, 0.062, 0.046);
  ell(FORE, 0.022, 0.166, 0.525, 0.499, 0.017, 0.028, 0.02);
  cone(FORE, 0.03, [0.165, 0.5, 0.545], [0.165, 0.185, 0.545], 0.032, 0.029, 1.04);
  cone(FORE, 0.014, [0.165, 0.49, 0.507], [0.165, 0.2, 0.505], 0.0175, 0.0175, 1.1);
  ell(FORE, 0.022, 0.165, 0.182, 0.536, 0.0415, 0.042, 0.043);
  ell(FORE, 0.02, 0.165, 0.176, 0.502, 0.032, 0.028, 0.022);
  cone(FORE, 0.024, [0.165, 0.165, 0.548], [0.165, 0.075, 0.606], 0.033, 0.043, 1.08);
  // ---- hind: the great muscles of the haunch, buttock, thigh, stifle, gaskin, the string and point of the hock, cannon
  ell(HIND, 0.07, 0.135, 1.31, -0.58, 0.15, 0.265, 0.29);
  cone(HIND, 0.07, [0.1, 1.43, -0.82], [0.145, 0.99, -0.765], 0.085, 0.085);
  cone(HIND, 0.07, [0.155, 1.24, -0.6], [0.182, 1.0, -0.5], 0.175, 0.125, 0.86);
  ell(HIND, 0.05, 0.198, 0.962, -0.41, 0.07, 0.09, 0.075);
  cone(HIND, 0.06, [0.178, 0.98, -0.54], [0.17, 0.64, -0.688], 0.12, 0.043, 0.76);
  ell(HIND, 0.045, 0.192, 0.85, -0.555, 0.052, 0.13, 0.072);
  cone(HIND, 0.03, [0.17, 0.86, -0.69], [0.17, 0.635, -0.762], 0.03, 0.023, 0.8);
  ell(HIND, 0.026, 0.17, 0.572, -0.706, 0.045, 0.074, 0.053);
  ell(HIND, 0.016, 0.17, 0.632, -0.76, 0.02, 0.024, 0.02);
  cone(HIND, 0.03, [0.17, 0.56, -0.695], [0.17, 0.185, -0.686], 0.035, 0.0305, 1);
  cone(HIND, 0.014, [0.17, 0.6, -0.752], [0.17, 0.2, -0.728], 0.0185, 0.0175, 1.1);
  ell(HIND, 0.022, 0.17, 0.182, -0.694, 0.043, 0.043, 0.044);
  ell(HIND, 0.02, 0.17, 0.176, -0.728, 0.032, 0.028, 0.022);
  cone(HIND, 0.024, [0.17, 0.165, -0.682], [0.17, 0.075, -0.624], 0.034, 0.043, 1.08);
  // ---- the dock of the tail
  cone(DOCK, 0.05, [0, 1.52, -0.86], [0, 1.47, -0.99], 0.055, 0.036);
  // ---- the head, in its frame: t along from the poll to the lips, f towards the face, x to the side (written x, t, f)
  ell(HEAD, 0.05, 0, 0.09, 0.02, 0.083, 0.125, 0.08);
  cone(HEAD, 0.04, [0, 0.12, 0.045], [0, 0.53, 0.026], 0.052, 0.034, 1.25);
  cone(HEAD, 0.035, [0.03, 0.26, 0.0], [0.026, 0.55, -0.006], 0.052, 0.036);
  cone(HEAD, 0.02, [0, 0.1, -0.05], [0, 0.46, -0.014], 0.06, 0.036); // (between the jaws)
  ell(HEAD, 0.03, 0.055, 0.155, -0.075, 0.042, 0.118, 0.098); // the round plate of the jaw
  cone(HEAD, 0.028, [0.036, 0.22, -0.1], [0.012, 0.53, -0.04], 0.034, 0.02);
  cone(HEAD, 0.014, [0.078, 0.215, 0.0], [0.064, 0.36, -0.012], 0.013, 0.009); // the ridge under the eye
  ell(HEAD, 0.02, 0.074, 0.165, 0.045, 0.02, 0.042, 0.02); // the brow
  ell(HEAD, 0.022, 0.066, 0.2, 0.022, 0.024, 0.034, 0.03); // the lids
  ell(HEAD, 0.03, 0, 0.555, 0.002, 0.055, 0.062, 0.05); // the muzzle
  ell(HEAD, 0.022, 0, 0.6, 0.008, 0.046, 0.03, 0.036); // the upper lip
  ell(HEAD, 0.018, 0, 0.575, -0.045, 0.031, 0.036, 0.021); // the chin
  ell(HEAD, 0.014, 0.043, 0.55, 0.032, 0.017, 0.03, 0.017); // the wing of the nostril
  ell(HEAD, -0.012, 0.053, 0.562, 0.026, 0.011, 0.02, 0.0095);
  cone(HEAD, -0.008, [0.062, 0.53, -0.03], [0.03, 0.612, -0.028], 0.0035, 0.0035); // the slit of the mouth
}

const [HZ, HY] = RIG.headDir;
const [PZ, PY] = RIG.poll;

/** Smallest distance over the masses in `mask`, melted together. */
export function dist(x, y, z, mask = MASS.ALL) {
  const ax = Math.abs(x);
  const zz = z - PZ;
  const yy = y - PY;
  const t = HZ * zz + HY * yy;
  const f = -HY * zz + HZ * yy;
  let d = 1;
  for (let i = 0; i < M.length; i++) {
    const m = M[i];
    if (!(m[0] & mask)) continue;
    let px = ax - m[3];
    let py;
    let pz;
    if (m[0] === MASS.HEAD) {
      py = t - m[4];
      pz = f - m[5];
    } else {
      py = y - m[4];
      pz = z - m[5];
    }
    let e;
    if (m[1] === ELL) {
      const a = px / m[6];
      const b = py / m[7];
      const c = pz / m[8];
      const k0 = Math.sqrt(a * a + b * b + c * c);
      const a2 = a / m[6];
      const b2 = b / m[7];
      const c2 = c / m[8];
      const k1 = Math.sqrt(a2 * a2 + b2 * b2 + c2 * c2);
      e = k1 > 1e-6 ? (k0 * (k0 - 1)) / k1 : -Math.min(m[6], m[7], m[8]);
    } else {
      const sx = m[11];
      const bx = m[6];
      const by = m[7];
      const bz = m[8];
      px /= sx;
      const vx = bx / sx;
      let h = (px * vx + py * by + pz * bz) / (vx * vx + by * by + bz * bz);
      h = h < 0 ? 0 : h > 1 ? 1 : h;
      const qx = px - vx * h;
      const qy = py - by * h;
      const qz = pz - bz * h;
      e = Math.sqrt(qx * qx + qy * qy + qz * qz) - (m[9] + (m[10] - m[9]) * h);
    }
    const k = m[2];
    if (k < 0) {
      // cut out
      const w = Math.max(-k - Math.abs(d + e), 0) / -k;
      d = Math.max(d, -e) - w * w * k * 0.25;
    } else if (k === 0) d = Math.min(d, e);
    else {
      const w = Math.max(k - Math.abs(d - e), 0) / k;
      d = Math.min(d, e) - w * w * k * 0.25;
    }
  }
  return d;
}

/** The outward normal of the solid at a point, unit length, into `out`. */
export function normalAt(x, y, z, mask = MASS.ALL, out = [0, 0, 0], h = 0.004) {
  out[0] = dist(x + h, y, z, mask) - dist(x - h, y, z, mask);
  out[1] = dist(x, y + h, z, mask) - dist(x, y - h, z, mask);
  out[2] = dist(x, y, z + h, mask) - dist(x, y, z - h, mask);
  const l = Math.sqrt(out[0] * out[0] + out[1] * out[1] + out[2] * out[2]);
  if (l > 1e-9) {
    out[0] /= l;
    out[1] /= l;
    out[2] /= l;
  } else {
    out[0] = 0;
    out[1] = 1;
    out[2] = 0;
  }
  return out;
}

/**
 * Out from a point inside along a unit direction: how far the skin is, at most `far` (then the point stays inside).
 * @returns {number} metres
 */
export function cast(x, y, z, dx, dy, dz, far, mask = MASS.ALL) {
  let t = 0;
  let a = 0;
  for (let i = 0; i < 80 && t < far; i++) {
    const d = dist(x + dx * t, y + dy * t, z + dz * t, mask);
    if (d >= 0) {
      let b = t;
      for (let k = 0; k < 12; k++) {
        const m = (a + b) / 2;
        if (dist(x + dx * m, y + dy * m, z + dz * m, mask) < 0) a = m;
        else b = m;
      }
      return (a + b) / 2;
    }
    a = t;
    t += Math.max(0.003, -d * 0.75);
  }
  return Math.min(t, far);
}

/** Bring a point to `lift` metres over the skin along its normal. Changes `p`, returns the normal there. */
export function lay(p, lift, mask = MASS.ALL, n = [0, 0, 0]) {
  for (let i = 0; i < 6; i++) {
    const d = dist(p[0], p[1], p[2], mask) - lift;
    normalAt(p[0], p[1], p[2], mask, n);
    p[0] -= n[0] * d;
    p[1] -= n[1] * d;
    p[2] -= n[2] * d;
    if (Math.abs(d) < 0.0007) break;
  }
  return n;
}

/** Shade of a place by its own body: 1 open, darker in the armpit, the groin, between the jaws. */
export function shadeAt(p, n, reach = 0.09, mask = MASS.ALL) {
  let s = 0;
  for (const r of [reach * 0.4, reach]) s += Math.min(1, Math.max(0, dist(p[0] + n[0] * r, p[1] + n[1] * r, p[2] + n[2] * r, mask) / r));
  return 0.35 + 0.65 * (s / 2);
}
