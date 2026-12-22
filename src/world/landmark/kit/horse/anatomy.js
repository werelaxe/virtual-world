/**
 * The anatomy of the sculpted horse as numbers: the silhouette of a standing horse in side view (top line and
 * under line of the trunk and the neck, front line and back line of each leg), its widths seen from the front,
 * the joints the rig turns, the muscle masses that sheathe the shoulder, the breast and the quarters, and the
 * builds (a light Arab, a heavy parade horse, a massive cob) as a few proportion numbers applied to those tables.
 *
 * Units: `h` = the height of the withers = 1. Frame: origin on the ground under the barrel, +z the way the horse
 * faces, +y up, +x the horse's left. A point of the side view is `(z, y)`.
 *
 * Proportions were taken from photographs of standing horses in profile (a thoroughbred, a Finnhorse, an
 * Andalusian) and from the anatomical plates of the skeleton: the body is about as long as it is tall (point of
 * shoulder to point of buttock = 1.04 h), the chest is 0.44 h deep at the girth, the elbow stands at 0.57 h, the
 * knee at 0.34 h, the hock at 0.40 h, the fore hooves stand 0.725 h in front of the hind hooves, the head is
 * 0.41 h long and hangs at 40 degrees from the vertical, the poll is carried at 1.23 h.
 */
import { clamp, smooth, mix, mono, crAt, DEG } from './mesh.js';

/** Parts of the skin (the rig weighs a vertex by its part and its place at rest). */
export const PART = Object.freeze({ trunk: 0, FL: 1, FR: 2, HL: 3, HR: 4, head: 5, earL: 6, earR: 7, rigid: 8 });

/**
 * Builds. Every number is a factor on the standard horse unless noted:
 * `legs` length of the legs below the elbow and the stifle (the trunk deepens to keep the withers at `h`);
 * `bone` thickness of the legs; `hoof` size of the hooves; `barrel` width of the ribs; `belly` how far the under
 * line hangs (h); `chest` width of the shoulders and the breast; `quarters` width of the croup and the thighs;
 * `neckLen`, `neckThick` the neck; `crest` the height of the crest of a stallion's neck (h); `head` size of the
 * head; `nose` the profile of the face (h; + a ram nose, - a dished Arab face); `muscle` relief of the muscles;
 * `feather` hair on the fetlocks (0..1); `arch` the natural arch of the neck (degrees); `tailSet` how high the
 * tail is carried (degrees).
 */
export const BUILDS = Object.freeze({
  /** A light, dry Arab or thoroughbred: Klodt's horses on the Anichkov Bridge. */
  light: { legs: 1.03, bone: 0.9, hoof: 0.94, barrel: 0.93, belly: -0.008, chest: 0.94, quarters: 0.96, neckLen: 1.06, neckThick: 0.9, crest: 0.004, head: 0.95, nose: -0.01, muscle: 1.25, feather: 0, arch: 6, tailSet: 22 },
  /** A heavy parade horse of the Baroque riding school: Falconet's, Rastrelli's, the chariot teams. */
  parade: { legs: 1.0, bone: 1.06, hoof: 1.04, barrel: 1.05, belly: 0.008, chest: 1.06, quarters: 1.06, neckLen: 1.0, neckThick: 1.14, crest: 0.024, head: 1.0, nose: 0.008, muscle: 1.45, feather: 0.2, arch: 14, tailSet: 10 },
  /** A massive short-legged draught cob: Trubetskoy's horse under Alexander III. */
  cob: { legs: 0.9, bone: 1.32, hoof: 1.28, barrel: 1.2, belly: 0.03, chest: 1.2, quarters: 1.17, neckLen: 0.88, neckThick: 1.34, crest: 0.03, head: 1.1, nose: 0.012, muscle: 1.45, feather: 0.7, arch: 8, tailSet: 0 },
});
/** `heavy` is the parade horse. */
export const BUILD_ALIASES = Object.freeze({ heavy: 'parade', arab: 'light', thoroughbred: 'light', draught: 'cob', draft: 'cob' });

/** Resolve the option `build` (a name, or numbers over a `base` name) into the full set of numbers. */
export function buildOf(b) {
  const named = (n) => BUILDS[BUILD_ALIASES[n] || n] || BUILDS.parade;
  if (!b) return BUILDS.parade;
  if (typeof b === 'string') return named(b);
  return { ...named(b.base), ...b };
}

/* ---------------------------------------------------------------------------------- the standard horse */

/**
 * Sections of the trunk and the neck from the buttocks to the throat: `[zt, yt, zb, yb, w, m, eu, el]`: the point
 * of the top line and of the under line the section runs between, its half width, how far down from the top it
 * is widest (0..1) and the roundness of its upper and lower half (2 = an ellipse, less = a ridge, more = a box).
 * From the girth forward the sections fan round the withers along the shoulder blade and then stand across the
 * neck, so the under line runs belly, brisket, breast, throat.
 */
const TRUNK = [
  [-0.462, 0.855, -0.478, 0.7, 0.075, 0.5, 2, 2],
  [-0.43, 0.905, -0.465, 0.645, 0.125, 0.5, 2.2, 2], // the dock
  [-0.38, 0.943, -0.415, 0.62, 0.16, 0.5, 2.3, 2.1],
  [-0.305, 0.973, -0.32, 0.615, 0.176, 0.45, 2.4, 2.1], // croup
  [-0.22, 0.985, -0.225, 0.605, 0.18, 0.4, 2.5, 2.0], // point of hip
  [-0.145, 0.972, -0.135, 0.575, 0.172, 0.48, 2.3, 2.0], // loins, flank
  [-0.06, 0.95, -0.05, 0.545, 0.178, 0.52, 2.2, 2.0],
  [0.04, 0.945, 0.06, 0.53, 0.182, 0.55, 2.2, 2.0], // the dip of the back, the barrel
  [0.13, 0.955, 0.16, 0.54, 0.178, 0.57, 2.0, 2.0],
  [0.2, 0.98, 0.24, 0.555, 0.17, 0.6, 1.7, 1.9], // girth
  [0.235, 0.995, 0.32, 0.562, 0.165, 0.62, 1.5, 1.8], // withers over the elbow
  [0.255, 1.0, 0.4, 0.57, 0.16, 0.64, 1.4, 1.8],
  [0.275, 1.0, 0.47, 0.6, 0.152, 0.68, 1.4, 1.9],
  [0.3, 1.006, 0.515, 0.66, 0.14, 0.74, 1.4, 2.2], // through the point of the shoulder
  [0.34, 1.02, 0.535, 0.73, 0.11, 0.72, 1.45, 2.2], // base of the neck
  [0.4, 1.05, 0.575, 0.8, 0.085, 0.64, 1.5, 2.1],
  [0.47, 1.085, 0.625, 0.885, 0.072, 0.58, 1.6, 2.0],
  [0.54, 1.125, 0.67, 0.96, 0.064, 0.55, 1.7, 2.0],
  [0.6, 1.155, 0.71, 1.035, 0.058, 0.5, 1.8, 2.0], // nape to throat latch: the head joins here
];
const REAR_POLE = [-0.482, 0.775];

/** The line where the neck leaves the shoulders (withers to breast) and the direction of the neck at rest. */
const NECK_O = [0.27, 1.0];
const NECK_AX = [0.734, 0.679]; // (z, y), 42.8 degrees above the horizontal

/**
 * A foreleg from the front and the side: `[y, zc, rz, xc, rx, e]`: height, the middle and the half depth of the
 * leg in side view, its middle and half width in front view, the squareness of the section. Top row is inside
 * the trunk (the forearm rises into the elbow and the shoulder).
 */
const FORE = [
  [0.62, 0.335, 0.08, 0.095, 0.052, 2.1],
  [0.56, 0.325, 0.068, 0.092, 0.048, 2.1],
  [0.5, 0.318, 0.054, 0.09, 0.042, 2.1], // the belly of the forearm
  [0.44, 0.31, 0.042, 0.088, 0.036, 2.1],
  [0.385, 0.304, 0.034, 0.087, 0.031, 2.2],
  [0.355, 0.302, 0.035, 0.086, 0.034, 2.6],
  [0.335, 0.302, 0.036, 0.086, 0.035, 2.8], // knee: broad and flat in front
  [0.31, 0.3, 0.031, 0.086, 0.03, 2.6],
  [0.285, 0.299, 0.026, 0.086, 0.024, 2.4], // cannon: flat sides, the tendons behind
  [0.22, 0.298, 0.025, 0.086, 0.0215, 2.4],
  [0.17, 0.297, 0.027, 0.086, 0.023, 2.3],
  [0.135, 0.295, 0.034, 0.086, 0.029, 2.1], // fetlock
  [0.105, 0.305, 0.026, 0.086, 0.024, 2.1], // pastern
  [0.075, 0.318, 0.033, 0.086, 0.033, 2.1], // coronet
  [0.04, 0.334, 0.042, 0.086, 0.039, 2.2],
  [0.0, 0.348, 0.05, 0.086, 0.043, 2.2], // the hoof on the ground: toe 0.398, heel 0.298
];
/** A hind leg, the same columns. Top row is inside the quarter (the thigh). */
const HIND = [
  [0.66, -0.325, 0.16, 0.1, 0.08, 2.1],
  [0.6, -0.3225, 0.1575, 0.1, 0.072, 2.1], // stifle in front, the hamstrings behind
  [0.55, -0.334, 0.133, 0.1, 0.064, 2.1],
  [0.5, -0.355, 0.099, 0.1, 0.055, 2.1], // gaskin
  [0.45, -0.386, 0.064, 0.099, 0.043, 2.1], // the tendon above the hock
  [0.425, -0.4235, 0.0585, 0.098, 0.034, 2.2], // point of the hock
  [0.4, -0.4265, 0.0485, 0.098, 0.035, 2.5], // hock
  [0.37, -0.424, 0.036, 0.098, 0.032, 2.5],
  [0.32, -0.4185, 0.0285, 0.098, 0.025, 2.4],
  [0.24, -0.415, 0.027, 0.098, 0.023, 2.4],
  [0.17, -0.413, 0.028, 0.098, 0.024, 2.3],
  [0.135, -0.415, 0.035, 0.098, 0.03, 2.1], // fetlock
  [0.105, -0.403, 0.027, 0.098, 0.024, 2.1],
  [0.075, -0.39, 0.033, 0.098, 0.032, 2.1],
  [0.04, -0.383, 0.041, 0.098, 0.037, 2.2],
  [0.0, -0.378, 0.047, 0.098, 0.04, 2.2], // toe -0.331, heel -0.425
];

/**
 * Muscles and bony points as bumps on the skin: `[z, y, x, rz, ry, rx, amp, turn]`: centre (side view and how far
 * out), radii, height (h; negative = a groove), and the turn of the long axis in the side view (degrees from the
 * vertical towards the front). Mirrored on both sides; `x` = 0 with a wide `rx` runs across the midline.
 */
const MUSCLES = [
  // shoulder: the blade from the withers to the point of the shoulder, the point itself, the triceps over the elbow
  [0.375, 0.82, 0.13, 0.06, 0.16, 0.09, 0.013, -36],
  [0.495, 0.665, 0.115, 0.045, 0.05, 0.06, 0.014, 0],
  [0.265, 0.69, 0.15, 0.062, 0.085, 0.08, 0.016, -10],
  [0.248, 0.6, 0.13, 0.03, 0.035, 0.05, 0.01, 0],
  [0.19, 0.7, 0.16, 0.026, 0.1, 0.08, -0.006, 0], // the girth groove behind the elbow
  // breast: two pectoral masses and the furrow between them
  [0.5, 0.635, 0.06, 0.05, 0.06, 0.045, 0.016, 0],
  [0.515, 0.64, 0, 0.04, 0.075, 0.018, -0.01, 0],
  // neck: the groove of the jugular along the lower third
  [0.6, 0.9, 0.06, 0.03, 0.16, 0.05, -0.005, 40],
  // barrel: the hollow of the flank in front of the hip, the point of the hip
  [-0.14, 0.83, 0.16, 0.055, 0.07, 0.08, -0.008, 0],
  [-0.19, 0.91, 0.15, 0.038, 0.035, 0.06, 0.013, 0],
  // quarters: the gluteal mass, the hamstrings down the back of the thigh, the furrow in front of them, the
  // quadriceps over the stifle, the stifle, the fold of the flank
  [-0.3, 0.87, 0.13, 0.1, 0.075, 0.09, 0.012, 0],
  [-0.435, 0.7, 0.1, 0.045, 0.13, 0.08, 0.012, -4],
  [-0.38, 0.69, 0.17, 0.016, 0.11, 0.06, -0.005, -8],
  [-0.235, 0.7, 0.15, 0.065, 0.085, 0.07, 0.01, -25],
  [-0.172, 0.605, 0.12, 0.04, 0.04, 0.05, 0.012, 0],
  [-0.125, 0.635, 0.14, 0.028, 0.05, 0.06, -0.008, 25],
  // gaskin and forearm
  [-0.362, 0.52, 0.14, 0.05, 0.06, 0.04, 0.007, 45],
  [0.33, 0.5, 0.115, 0.03, 0.065, 0.03, 0.006, 4],
];

/** The joints of the standard horse, side +1: `[x, y, z]`. */
const JOINTS = {
  // foreleg: the pivot of the whole leg (between the elbow and the shoulder joint), knee, fetlock, coffin joint,
  // the middle of the sole
  fRoot: [0.092, 0.6, 0.3],
  fKnee: [0.086, 0.335, 0.2985],
  fFet: [0.086, 0.135, 0.297],
  fCof: [0.086, 0.07, 0.325],
  fSole: [0.086, 0, 0.345],
  // hind leg: hip joint, stifle, hock, fetlock, coffin joint, sole
  hHip: [0.1, 0.8, -0.3],
  hStifle: [0.1, 0.6, -0.17],
  hHock: [0.098, 0.4, -0.42],
  hFet: [0.098, 0.135, -0.412],
  hCof: [0.098, 0.07, -0.388],
  hSole: [0.098, 0, -0.38],
};

/* ----------------------------------------------------------------------------------------- one build */

/**
 * The horse of a build at rest: the tables above with the build's numbers applied, and what the rig needs.
 * Cached per build object.
 */
const CACHE = new Map();
export function restOf(build) {
  const B = buildOf(build);
  const key = JSON.stringify(B);
  let R = CACHE.get(key);
  if (R) return R;
  R = makeRest(B);
  if (CACHE.size > 24) CACHE.clear();
  CACHE.set(key, R);
  return R;
}

function makeRest(B) {
  // legs longer or shorter below the elbow line; the trunk takes up the difference
  const yE = 0.56;
  const kL = B.legs, kT = (1 - yE * kL) / (1 - yE);
  const sy = (y) => (y <= yE ? y * kL : yE * kL + (y - yE) * kT);
  const bell = (x, c, r) => Math.exp(-((x - c) * (x - c)) / (r * r));
  const neckD = (z, y) => (z - NECK_O[0]) * NECK_AX[0] + (y - NECK_O[1]) * NECK_AX[1];
  const dorsal = [-NECK_AX[1], NECK_AX[0]]; // (z, y): up and back, across the neck

  // the neck of this build: longer or shorter along its axis, thicker about its middle, a crest on top
  const neckPt = (z, y) => {
    const d = neckD(z, y);
    if (d <= 0) return [z, y];
    const k = d * (B.neckLen - 1);
    return [z + NECK_AX[0] * k, y + NECK_AX[1] * k];
  };
  const trunk = TRUNK.map((s) => {
    let [zt, yt, zb, yb, w, m, eu, el] = s;
    const zm = (zt + zb) / 2;
    const dMid = neckD((zt + zb) / 2, (yt + yb) / 2);
    const isNeck = smooth(-0.03, 0.1, dMid);
    // widths
    w *= mix(1, B.quarters, bell(zm, -0.32, 0.16));
    w *= mix(1, B.barrel, bell(zm, 0.02, 0.2));
    w *= mix(1, B.chest, bell(zm, 0.36, 0.13) * (1 - isNeck * 0.5));
    yb -= B.belly * bell(zm, 0.0, 0.2) * (1 - isNeck);
    if (isNeck > 0) {
      const tk = mix(1, B.neckThick, isNeck);
      const cz = (zt + zb) / 2, cy = (yt + yb) / 2;
      zt = cz + (zt - cz) * tk;
      yt = cy + (yt - cy) * tk;
      zb = cz + (zb - cz) * mix(1, tk, 0.7);
      yb = cy + (yb - cy) * mix(1, tk, 0.7);
      w *= mix(1, tk, 0.8);
      const cr = B.crest * bell(dMid, 0.2, 0.16);
      zt += dorsal[0] * cr;
      yt += dorsal[1] * cr;
      [zt, yt] = neckPt(zt, yt);
      [zb, yb] = neckPt(zb, yb);
    }
    return [zt, sy(yt), zb, sy(yb), w, m, eu, el];
  });

  const bone = (y) => mix(1 + (B.bone - 1) * 0.45, B.bone, 1 - smooth(0.4, 0.58, y));
  const hoofK = (y) => mix(1, B.hoof / B.bone, 1 - smooth(0.05, 0.1, y));
  const feather = (y) => 1 + 0.35 * B.feather * bell(y, 0.12, 0.05);
  const legTable = (T, front) =>
    T.map(([y, zc, rz, xc, rx, e]) => {
      const k = bone(y) * hoofK(y);
      const f = feather(y);
      const xk = mix(1, front ? B.chest : B.quarters, 0.6);
      // feather hangs behind the fetlock: the back line moves, the front line stays
      const rz2 = rz * k * (1 + (f - 1) * 0.5);
      return [sy(y), zc - (rz2 - rz * k), rz2, xc * xk, rx * k * (1 + (f - 1) * 0.3), e];
    });
  const fore = legTable(FORE, true), hind = legTable(HIND, false);

  const J = {};
  for (const k in JOINTS) {
    const [x, y, z] = JOINTS[k];
    J[k] = [x * mix(1, k[0] === 'f' ? B.chest : B.quarters, 0.6), sy(y), z];
  }
  // the neck: joints along its axis from the shoulder line, the poll joint in the head
  const last = trunk[trunk.length - 1];
  const mid = [(last[0] + last[2]) / 2, (last[1] + last[3]) / 2];
  const hs = B.head;
  const u = [last[0] - last[2], last[1] - last[3]];
  const ul = Math.hypot(u[0], u[1]);
  u[0] /= ul;
  u[1] /= ul;
  const nAx = [u[1], -u[0]]; // across the last section, towards the head
  const headL = 0.41 * hs;
  // the origin of the head (the atlas, under the poll): a little beyond the last section of the neck
  const headO = [mid[0] + nAx[0] * 0.114 * hs + u[0] * 0.028, mid[1] + nAx[1] * 0.114 * hs + u[1] * 0.028];
  const neckO = [NECK_O[0], sy(NECK_O[1])];
  const nd = (z, y) => (z - neckO[0]) * NECK_AX[0] + (y - neckO[1]) * NECK_AX[1];
  const dPoll = nd(headO[0], headO[1]);
  const nb = [0.4, sy(0.86)]; // the middle of the base of the neck
  const neckJ = [0, 1, 2].map((i) => {
    const t = (i / 3) * (dPoll - nd(nb[0], nb[1]));
    return [0, nb[1] + NECK_AX[1] * t, nb[0] + NECK_AX[0] * t];
  });
  const head0 = 40; // the face hangs 40 degrees from the vertical
  const R = {
    B,
    sy,
    trunk,
    rearPole: [REAR_POLE[0], sy(REAR_POLE[1])],
    fore,
    hind,
    J,
    pivot: [0, 0.66, -0.36],
    neck: {
      o: neckO,
      ax: NECK_AX,
      dorsal,
      d: nd,
      joints: neckJ,
      dj: neckJ.map((p) => nd(p[2], p[1])),
      dPoll,
      rest: Math.atan2(NECK_AX[1], NECK_AX[0]) / DEG,
    },
    head: {
      o: [0, headO[1], headO[0]],
      L: headL,
      angle: head0,
      // unit vectors of the head at rest: along the nose, towards the forehead
      dl: [0, -Math.cos(head0 * DEG), Math.sin(head0 * DEG)],
      dd: [0, Math.sin(head0 * DEG), Math.cos(head0 * DEG)],
    },
    muscles: MUSCLES.map((m) => {
      const c = m.slice();
      c[1] = sy(m[1]);
      c[2] = m[2] * mix(1, m[0] > 0.1 ? B.chest : m[0] < -0.1 ? B.quarters : B.barrel, 0.8);
      c[6] = m[6] * B.muscle;
      return c;
    }),
  };
  return R;
}

/** The section of the trunk at the fractional station `u` (0 .. stations - 1): `[zt, yt, zb, yb, w, m, eu, el]`. */
export function trunkAt(R, u) {
  const T = R.trunk;
  if (!R.trunkCols) {
    R.trunkCols = [];
    for (let k = 0; k < 8; k++) R.trunkCols.push(T.map((row) => row[k]));
  }
  const out = new Array(8);
  const uu = clamp(u, 0, T.length - 1);
  for (let k = 0; k < 8; k++) out[k] = crAt(R.trunkCols[k], uu);
  return out;
}

/**
 * The place on the side of the trunk or the neck that is seen at `(z, y)` in the side view: the station `u` of the
 * section through it and the angle `a` round that section (0 = the top line, pi = the under line), for
 * `trunkPoint`. Points above the top line or below the under line are brought onto them.
 */
export function trunkUA(R, z, y, u0 = 0, u1 = R.trunk.length - 1) {
  let lo = u0, hi = u1, s = null;
  for (let it = 0; it < 22; it++) {
    const mid = (lo + hi) / 2;
    s = trunkAt(R, mid);
    // which side of the section line (from the under line to the top line) the point lies on
    const c = (s[0] - s[2]) * (y - s[3]) - (s[1] - s[3]) * (z - s[2]);
    if (c < 0) lo = mid;
    else hi = mid;
  }
  const u = (lo + hi) / 2;
  s = trunkAt(R, u);
  const dz = s[0] - s[2], dy = s[1] - s[3];
  const v = clamp(((z - s[2]) * dz + (y - s[3]) * dy) / (dz * dz + dy * dy), 0, 1);
  const m = s[5];
  let a;
  if (v >= 1 - m) a = Math.acos(clamp(Math.pow((v - (1 - m)) / m, s[6] / 2), 0, 1));
  else a = Math.PI - Math.acos(clamp(Math.pow(1 - v / (1 - m), s[7] / 2), 0, 1));
  return { u, a, v };
}

/** A row of a leg table at the fractional row `u`: `[y, zc, rz, xc, rx, e]`. */
export function legAt(table, u) {
  const n = table.length;
  const uu = clamp(u, 0, n - 1);
  const i = Math.min(n - 2, Math.floor(uu)), t = uu - i;
  const xs = [];
  for (let k = 0; k < n; k++) xs.push(k);
  const out = new Array(6);
  for (let k = 0; k < 6; k++) {
    const col = table.map((r) => r[k]);
    out[k] = k === 0 ? mix(table[i][0], table[i + 1][0], t) : mono(xs, col, uu);
  }
  return out;
}

/** The row of a leg table at the height `y` (h): the fractional row index. */
export function legRowOf(table, y) {
  for (let i = 0; i + 1 < table.length; i++) {
    if (y <= table[i][0] && y >= table[i + 1][0]) return i + (table[i][0] - y) / (table[i][0] - table[i + 1][0] || 1e-9);
  }
  return y > table[0][0] ? 0 : table.length - 1;
}

/**
 * The standing body at the height `z` along the back (h): `{ y, hh, w }` = the middle, the half height and the
 * half width of the barrel there (for cloths and girths drawn by a model).
 */
export function sectionOf(R, z) {
  const T = R.trunk;
  // the trunk sections up to the withers stand nearly upright: find the one whose middle is at z
  let best = 0;
  for (let i = 0; i + 1 < 11; i++) {
    const za = (T[i][0] + T[i][2]) / 2, zb = (T[i + 1][0] + T[i + 1][2]) / 2;
    if (z >= za && z <= zb) {
      best = i + (z - za) / (zb - za || 1e-9);
      break;
    }
    if (z > zb) best = i + 1;
  }
  const s = trunkAt(R, best);
  return { y: (s[1] + s[3]) / 2, hh: (s[1] - s[3]) / 2, w: s[4], top: s[1], bottom: s[3], m: s[5], eu: s[6], el: s[7], u: best };
}
