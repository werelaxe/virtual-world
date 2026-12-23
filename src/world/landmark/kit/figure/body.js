/**
 * The body of the sculpted figure: skeleton and pose (contrapposto, arm angles or a hand target), the torso as a
 * loft of anatomical cross-sections, limbs as tubes smoothed through the joints, hands with grouped fingers,
 * feet with toes or sandals, an oval head with a face, hair as carved masses, beards and headdresses.
 *
 * Units: `H` = figure height in metres; every table below is in figure heights (an 8-head canon: chin 0.875,
 * nipples 0.74, navel 0.615, crotch 0.47, knees 0.27). Frame: origin between the feet, +y up, +z front, +x the
 * figure's left (side -1 = right, side +1 = left).
 */
import {
  DEG, TAU, add, sub, mul, madd, dot, cross, len, norm, perp, clamp, smooth, mix, rotX, rotY, rotZ, mm, mv, rotAxis,
  grid, tube, blob, prng,
} from './mesh.js';
import { carvedHead, faceParams, headDims } from './head.js';

export { headDims };

/* ---------------------------------------------------------------------------------- resolution */

/**
 * Resolution per detail step: 0 = the mid level (and statues built at `withLod('mid')`), 1 = low (the default:
 * roof and attic statues), 2 = medium, 3 = high (statues people walk up to).
 */
const RES = [
  { torsoY: [0.47, 0.56, 0.66, 0.76, 0.81, 0.85], tU: 8, headU: 6, headV: 5, limbU: 5, armSt: 0, legSt: 0, hand: 0, foot: 0, hair: 0, skirtU: 10, skirtV: 3, face: 0 },
  { torsoY: [0.47, 0.53, 0.6, 0.68, 0.75, 0.8, 0.845], tU: 10, headU: 9, headV: 7, limbU: 6, armSt: 1, legSt: 1, hand: 1, foot: 1, hair: 1, skirtU: 16, skirtV: 5, face: 1 },
  { torsoY: [0.465, 0.48, 0.51, 0.55, 0.6, 0.64, 0.68, 0.71, 0.74, 0.77, 0.79, 0.81, 0.83, 0.85], tU: 16, headU: 24, headV: 20, limbU: 9, armSt: 2, legSt: 2, hand: 2, foot: 2, hair: 2, skirtU: 40, skirtV: 12, face: 2 },
  { torsoY: [0.462, 0.47, 0.485, 0.505, 0.53, 0.56, 0.59, 0.62, 0.645, 0.67, 0.69, 0.71, 0.725, 0.74, 0.755, 0.77, 0.785, 0.8, 0.813, 0.826, 0.838, 0.85], tU: 24, headU: 44, headV: 40, limbU: 12, armSt: 3, legSt: 3, hand: 3, foot: 3, hair: 3, skirtU: 72, skirtV: 19, face: 3 },
];

/** Detail step for a level of the Geo: `detail` 'low' (default) | 'medium' | 'high' ('full'). -1 = far. */
export function resOf(g, detail) {
  if (g.far) return -1;
  const d = detail === 'high' || detail === 'full' ? 3 : detail === 'medium' ? 2 : 1;
  if (g.near) return d;
  return d >= 3 ? 1 : 0;
}

/** Counts of a detail step, scaled by the quality setting at the near level. */
export function resTable(g, r) {
  const t = RES[r];
  const q = g.near ? g.quality : 1;
  const k = (n) => Math.max(3, Math.round(n * q));
  return { ...t, r, q, k };
}

/* ---------------------------------------------------------------------------------------- the pose */

/** Rotate direction `d` by `deg` towards `b0` (made perpendicular to `d`). */
function bend(d, b0, deg) {
  const b = perp(b0, d, [0, 0, 1]);
  const c = Math.cos(deg * DEG), s = Math.sin(deg * DEG);
  return norm([d[0] * c + b[0] * s, d[1] * c + b[1] * s, d[2] * c + b[2] * s]);
}

/** Torso cross-sections, figure heights: heights, half width, front and back depth, centre shift forward. */
const TORSO = {
  y: [0.46, 0.48, 0.51, 0.55, 0.6, 0.64, 0.68, 0.72, 0.76, 0.79, 0.81, 0.83, 0.85, 0.87],
  m: {
    a: [0.03, 0.082, 0.095, 0.092, 0.082, 0.077, 0.084, 0.095, 0.102, 0.106, 0.106, 0.099, 0.066, 0.037],
    f: [0.03, 0.05, 0.06, 0.066, 0.066, 0.062, 0.064, 0.07, 0.071, 0.063, 0.052, 0.042, 0.035, 0.033],
    b: [0.03, 0.055, 0.068, 0.07, 0.06, 0.054, 0.057, 0.062, 0.066, 0.064, 0.058, 0.048, 0.036, 0.033],
  },
  w: {
    a: [0.03, 0.085, 0.1, 0.098, 0.082, 0.069, 0.072, 0.082, 0.089, 0.094, 0.095, 0.088, 0.058, 0.032],
    f: [0.03, 0.05, 0.058, 0.062, 0.06, 0.054, 0.055, 0.058, 0.056, 0.05, 0.045, 0.037, 0.031, 0.029],
    b: [0.03, 0.06, 0.076, 0.075, 0.058, 0.05, 0.052, 0.055, 0.057, 0.055, 0.049, 0.041, 0.031, 0.029],
  },
  cz: [0, 0, 0, 0.004, 0.007, 0.005, 0.002, 0.001, 0, -0.004, -0.008, -0.01, -0.006, -0.002],
};

function interp(ys, vs, y) {
  if (y <= ys[0]) return vs[0];
  for (let i = 1; i < ys.length; i++) {
    if (y <= ys[i]) {
      const t = (y - ys[i - 1]) / (ys[i] - ys[i - 1]);
      return vs[i - 1] + (vs[i] - vs[i - 1]) * t;
    }
  }
  return vs[vs.length - 1];
}

/**
 * The builds of a body: `brawn` (chest, back and shoulders), `limb` (thickness of arms and legs), `waist`
 * (its width), `belly` (0 flat .. 1 a paunch), `sh` (width of the shoulders), `soft` (0 = muscles cut clear,
 * 1 = smooth flesh). `build` of a figure is one of these names or such a record.
 */
export const BUILDS = Object.freeze({
  normal: { brawn: 1, limb: 1, waist: 1, belly: 0, sh: 1, soft: 0.3 },
  /** Hercules, the Dioscuri, an atlas. */
  heroic: { brawn: 1.15, limb: 1.17, waist: 1.06, belly: 0, sh: 1.04, soft: 0 },
  /** A slim body: Mercury, a nymph. */
  slender: { brawn: 0.94, limb: 0.92, waist: 0.95, belly: 0, sh: 0.97, soft: 0.4 },
  /** A boy or a girl nearly grown: narrow shoulders, thin limbs. */
  youth: { brawn: 0.92, limb: 0.9, waist: 0.95, belly: 0, sh: 0.94, soft: 0.6 },
  /** Soft and fleshy: Bacchus, a baroque goddess, a matron. */
  full: { brawn: 1.02, limb: 1.08, waist: 1.12, belly: 0.45, sh: 1, soft: 0.9 },
  /** A heavy man. */
  stout: { brawn: 1.06, limb: 1.12, waist: 1.3, belly: 1, sh: 1.02, soft: 1 },
  /** An old body: thin limbs, a slack belly, the ribs and collar bones showing. */
  old: { brawn: 0.95, limb: 0.87, waist: 1.04, belly: 0.25, sh: 0.96, soft: 0.1 },
});

/** The build record of a figure option (`'heroic'`, `{ belly: 0.6 }`, undefined). */
export function buildOf(b) {
  if (!b) return BUILDS.normal;
  if (typeof b === 'string') return BUILDS[b] || BUILDS.normal;
  return { ...(BUILDS[b.type] || BUILDS.normal), ...b };
}

/**
 * The skeleton of a pose. `P` = the merged pose (`armR`, `armL`, `legR`, `legL`, `lean`, `twist`, `bow`, `look`,
 * `contra`, `hips`, `shoulders`, `weight`), `o` = the figure options. Returns joints in the figure frame and the
 * spine transform that bends upright torso points into the pose.
 */
export function skeleton(H, P, o) {
  const fem = !!o.female;
  const child = !!o.child;
  const bld = buildOf(o.build);
  const brawn = bld.brawn;
  const astride = P.astride || (P.legR[0] > 40 && P.legR[2] > 15);
  const hipW = H * (astride ? (fem ? 0.092 : 0.082) : fem ? 0.066 : 0.06);
  const shW = H * (fem ? 0.092 : 0.101) * (1 + (brawn - 1) * 0.6) * bld.sh;
  const footY = H * 0.035;
  let hipY = H * 0.5;
  const sitting = P.legR[0] > 50 && P.legL[0] > 50;
  const standing = !sitting && P.legR[0] < 50 && P.legL[0] < 50;
  // contrapposto: the straighter leg carries the weight; its hip rises, the shoulders answer the other way
  const kR = P.legR[1], kL = P.legL[1];
  let ws = P.weight === 'R' ? -1 : P.weight === 'L' ? 1 : kR < kL - 3 ? -1 : kL < kR - 3 ? 1 : 0;
  let contra = P.contra;
  if (contra === undefined) contra = standing && ws && Math.abs(P.legL[0] - P.legR[0]) < 25 ? clamp(Math.abs(kL - kR) / 22, 0, 1) : 0;
  const hipRoll = P.hips !== undefined ? P.hips : ws * 9.5 * contra;
  const shRoll = P.shoulders !== undefined ? P.shoulders : -hipRoll * 0.6;
  const shiftX = ws * H * 0.028 * contra;
  const Rp = rotZ(hipRoll);
  const legs = {};
  for (const side of [-1, 1]) {
    const L = side < 0 ? P.legR : P.legL;
    // the leg that carries the weight stands under the body, not splayed
    const out = ((L[2] || 0) - (side === ws ? 3.5 * contra : 0)) * DEG;
    const th = norm([side * Math.sin(out), -Math.cos(L[0] * DEG) * Math.cos(out), Math.sin(L[0] * DEG)]);
    const hip = add([shiftX, hipY, 0], mv(Rp, [side * hipW, 0, 0]));
    const knee = madd(hip, th, H * 0.235);
    // the knee folds back in the leg's own plane; a near-level thigh (sitting) is antiparallel to the fixed
    // backward hint, which would fold the shin up, so it takes the thigh turned 90° down about x instead
    let sh = bend(th, L[0] > 65 ? [0, -th[2], th[1]] : [0, 0.15, -1], L[1]);
    // a fourth number turns the shin about the thigh (degrees, + = the foot inwards): a rider's leg down a horse's side
    if (L[3]) sh = mv(rotAxis(th, -side * L[3]), sh);
    const ankle = madd(knee, sh, H * 0.225);
    legs[side] = { hip, knee, ankle, th, sh, L };
  }
  // standing: the lowest foot stands on the ground (a free leg may then rise onto its toes)
  let dy = 0;
  if (standing) {
    const lo = Math.min(legs[-1].ankle[1], legs[1].ankle[1]);
    dy = clamp(footY - lo, -H * 0.06, H * 0.06);
  }
  hipY += dy;
  for (const side of [-1, 1]) {
    const l = legs[side];
    for (const k of ['hip', 'knee', 'ankle']) l[k] = [l[k][0], l[k][1] + dy, l[k][2]];
    if (l.ankle[1] < footY) l.ankle[1] = footY;
    // a raised foot rests on its toes
    l.heel = standing ? clamp(Math.asin(clamp((l.ankle[1] - footY) / (H * 0.1), 0, 1)) / DEG, 0, 50) : 0;
    l.fwd = norm([Math.sin(side * (6 + (l.L[2] || 0)) * DEG), 0, Math.cos((6 + (l.L[2] || 0)) * DEG)]);
  }
  const pivot = [shiftX, hipY, 0];
  const lean = P.lean || 0, twist = P.twist || 0;
  /** Rotation at an upright height y (figure frame). */
  const rotAt = (y) => {
    const w = smooth(H * 0.55, H * 0.79, y);
    const roll = hipRoll + (shRoll - hipRoll) * w;
    return mm(mm(rotX(lean * w), rotY(twist * w)), rotZ(roll));
  };
  /** Bend an upright point (figure frame, as if standing straight) into the pose. */
  const spine = (p) => add(pivot, mv(rotAt(p[1]), sub(p, pivot)));
  const Rc = rotAt(H * 2);
  const neck = spine([pivot[0], H * 0.845, 0]);
  // the head: turned (`look`), bowed (`bow`) and inclined to a shoulder (`tilt`, towards the figure's left)
  const Rh = mm(mm(mm(Rc, rotY(P.look || 0)), rotX(P.bow || 0)), rotZ(-(P.tilt || 0)));
  const headC = add(neck, mv(Rh, [0, H * 0.092, H * 0.008]));
  // arms
  const arms = {};
  for (const side of [-1, 1]) {
    const A = side < 0 ? P.armR : P.armL;
    const sh = spine([pivot[0] + side * shW, H * 0.805, 0]);
    const L1 = H * 0.17, L2 = H * 0.15;
    let el, wr, fo, up;
    if (A && !Array.isArray(A) && A.to) {
      // a hand target (upright figure heights), reached by two-bone IK with the elbow towards `pole`
      const T = spine([pivot[0] + A.to[0] * H, A.to[1] * H, A.to[2] * H]);
      const fo0 = norm(sub(T, sh));
      const d = Math.min(len(sub(T, sh)), (L1 + L2 + H * 0.03) * 0.995);
      const L2e = L2 + H * 0.03;
      const a = (L1 * L1 - L2e * L2e + d * d) / (2 * d);
      const hgt = Math.sqrt(Math.max(0, L1 * L1 - a * a));
      const pole = perp(mv(Rc, A.pole || [side * 0.6, -0.6, -0.5]), fo0, [0, -1, 0]);
      el = add(madd(sh, fo0, a), mul(pole, hgt));
      up = norm(sub(el, sh));
      const hand = madd(sh, fo0, d);
      fo = norm(sub(hand, el));
      wr = madd(hand, fo, -H * 0.03);
    } else {
      const th = A[0] * DEG, ph = A[1] * DEG;
      up = mv(Rc, norm([side * Math.sin(th) * Math.sin(ph) + side * 0.04, -Math.cos(th), Math.sin(th) * Math.cos(ph)]));
      el = madd(sh, up, L1);
      const upL = norm([side * Math.sin(th) * Math.sin(ph) + side * 0.04, -Math.cos(th), Math.sin(th) * Math.cos(ph)]);
      fo = mv(Rc, bend(upL, [-side * 0.35, 0.55, 0.8], A[2]));
      wr = madd(el, fo, L2);
    }
    const hand = madd(wr, fo, H * 0.03);
    // the palm faces the body (a hanging arm: the thigh), or the chest for a hand laid on it
    const shape = (side < 0 ? o.handR : o.handL) || (A && A.hand) || null;
    let pn;
    if (shape === 'breast' || shape === 'flat') pn = perp(mv(Rc, [0, 0, -1]), fo, mv(Rc, [-side, 0, 0]));
    else if (shape === 'up') pn = perp([0, 1, 0], fo, mv(Rc, [-side, 0, 0]));
    else if (shape === 'down') pn = perp([0, -1, 0], fo, mv(Rc, [-side, 0, 0]));
    else pn = perp(mv(Rc, [-side, -0.15, 0.25]), fo, mv(Rc, [0, 0, -1]));
    arms[side] = { sh, el, wr, hand, up, fo, pn, A };
  }
  return {
    H, fem, child, brawn, bld, limb: bld.limb, astride, hipW, shW, footY, hipY, pivot, sitting, standing, ws, contra, hipRoll, shRoll,
    lean, twist, rotAt, spine, Rc, Rh, neck, headC, legs, arms, P,
  };
}

/* ------------------------------------------------------------------------------------------ torso */

/**
 * Bumps of the torso surface: [x, y, side ('f' front | 'b' back), sigma x, sigma y above, below, amplitude];
 * `b` scales the pectorals and the shoulder blades (the build).
 */
function torsoBumps(fem, clothed, r, b = 1, cut = 1) {
  const B = [];
  if (fem) {
    // bare: two round forms apart from each other, each with its own lower edge (one swelling across the chest is a shelf)
    if (!clothed && r >= 3) for (const s of [-1, 1]) B.push([s * 0.0465, 0.732, 'f', 0.0285, 0.041, 0.0235, 0.037]);
    else for (const s of [-1, 1]) B.push([s * 0.047, 0.737, 'f', 0.036, 0.05, 0.03, clothed ? 0.026 : 0.031]);
    B.push([0, 0.585, 'f', 0.06, 0.04, 0.05, 0.008]);
    for (const s of [-1, 1]) B.push([s * 0.046, 0.515, 'b', 0.045, 0.05, 0.03, 0.03]);
  } else {
    // the pectorals: a full shelf with a firm lower edge
    for (const s of [-1, 1]) B.push([s * 0.05, 0.748, 'f', 0.045, 0.04, clothed ? 0.022 : 0.015, (clothed ? 0.006 : 0.016 + 0.004 * cut) * b]);
    if (!clothed) B.push([0, 0.6, 'f', 0.04, 0.06, 0.05, 0.007]);
    for (const s of [-1, 1]) B.push([s * 0.045, 0.515, 'b', 0.042, 0.05, 0.03, 0.024]);
  }
  if (r >= 2) {
    for (const s of [-1, 1]) B.push([s * 0.055, 0.77, 'b', 0.035, 0.035, 0.035, 0.006 * b]);
    if (!clothed) B.push([0, 0.615, 'f', 0.007, 0.007, 0.007, -0.004]);
    if (!clothed && !fem) {
      // the obliques swelling over the hip bones
      for (const s of [-1, 1]) B.push([s * 0.074, 0.565, 'f', 0.022, 0.03, 0.018, (0.005 + 0.003 * cut) * b]);
      // the rectus: three pairs of pads over the navel, one long pad under it
      for (const s of [-1, 1]) {
        for (const y of [0.692, 0.662, 0.632]) B.push([s * 0.022, y, 'f', 0.016, 0.012, 0.012, 0.0042 * cut * b]);
        B.push([s * 0.02, 0.575, 'f', 0.018, 0.026, 0.03, 0.003 * cut * b]);
        // the edge of the ribs, and the flank muscle under the arm
        B.push([s * 0.066, 0.672, 'f', 0.02, 0.022, 0.02, 0.003 * cut * b]);
      }
    }
    if (!clothed && fem) {
      // a soft belly round the navel
      B.push([0, 0.572, 'f', 0.045, 0.035, 0.035, 0.006]);
    }
  }
  return B;
}

/**
 * Carved grooves of a bare torso (high detail): [x0, y0, x1, y1, width, depth (negative), side]. The groove of
 * the groin running from the hip bone to the pubis (the "belt" of classical statues), the lower edge of the
 * pectorals, the arch of the ribs, the line down the middle of the belly, the furrow of the spine.
 */
function torsoLines(fem, b = 1) {
  const L = [];
  for (const s of [-1, 1]) {
    L.push([s * 0.09, 0.552, s * 0.02, 0.478, 0.008, -0.0035 * b, 'f']);
    // the collar bone, and the hollow over it
    L.push([s * 0.01, 0.817, s * 0.092, 0.832, 0.0055, 0.0045, 'f']);
    L.push([s * 0.03, 0.836, s * 0.075, 0.845, 0.008, -0.003, 'f']);
    if (!fem) {
      L.push([s * 0.012, 0.708, s * 0.088, 0.738, 0.007, -0.006 * b, 'f']);
      L.push([s * 0.012, 0.69, s * 0.072, 0.632, 0.008, -0.0028 * b, 'f']);
    }
  }
  if (!fem) {
    // the middle line of the belly and of the breast bone, the cuts across the rectus
    L.push([0, 0.56, 0, 0.71, 0.005, -0.0032 * b, 'f']);
    L.push([0, 0.715, 0, 0.8, 0.008, -0.003 * b, 'f']);
    L.push([-0.04, 0.677, 0.04, 0.677, 0.0045, -0.0022 * b, 'f']);
    L.push([-0.04, 0.647, 0.04, 0.647, 0.0045, -0.0022 * b, 'f']);
  } else {
    L.push([0, 0.6, 0, 0.7, 0.007, -0.0015, 'f']);
    // the breast bone between the breasts, and the fold under each
    L.push([0, 0.69, 0, 0.79, 0.009, -0.005, 'f']);
    for (const s of [-1, 1]) L.push([s * 0.018, 0.703, s * 0.074, 0.712, 0.006, -0.0032, 'f']);
  }
  L.push([0, 0.53, 0, 0.8, 0.008, -0.005, 'b']);
  // the cleft of the buttocks and the fold under each
  L.push([0, 0.468, 0, 0.555, 0.007, -0.011, 'b']);
  for (const s of [-1, 1]) L.push([s * 0.012, 0.487, s * 0.075, 0.492, 0.007, -0.004, 'b']);
  return L;
}

/**
 * Upright torso point at angle `a` (0 = front, towards +x) and height `y` (figure heights), relative to the
 * spine axis, before the bumps: `[x, z]`.
 */
export function torsoShape(fem, a, y, b = 1) {
  const T = fem ? TORSO.w : TORSO.m;
  const bn = typeof b === 'number' ? b : b.brawn;
  // a heroic build broadens the chest and the back, not the waist and the hips
  const bw = 1 + (bn - 1) * smooth(0.6, 0.74, y) * (1 - smooth(0.82, 0.86, y));
  let A = interp(TORSO.y, T.a, y) * bw, F = interp(TORSO.y, T.f, y) * (1 + (bw - 1) * 0.5), Bk = interp(TORSO.y, T.b, y) * (1 + (bw - 1) * 0.6);
  if (typeof b !== 'number') {
    // the build: a thicker waist, a belly
    const wz = Math.exp(-(((y - 0.63) / 0.09) ** 2));
    A *= 1 + (b.waist - 1) * wz;
    Bk *= 1 + (b.waist - 1) * 0.5 * wz;
    F *= 1 + (b.waist - 1) * 0.6 * wz;
    F += 0.03 * b.belly * Math.exp(-(((y - 0.6) / (y > 0.6 ? 0.085 : 0.06)) ** 2));
  }
  const cz = interp(TORSO.y, TORSO.cz, y);
  const s = Math.sin(a), c = Math.cos(a);
  // a superellipse: squarer chest and shoulders than an ellipse
  const p = y > 0.66 && y < 0.82 ? 0.82 : 0.92;
  const se = (v) => Math.sign(v) * Math.pow(Math.abs(v), p);
  return [A * se(s), cz + (c >= 0 ? F : Bk) * se(c)];
}

/**
 * Torso point with its bumps and drapery folds, upright, in figure heights relative to the pivot (x) and the
 * ground (y): `[x, y, z]`. `folds(a, y)` adds cloth.
 */
function torsoPoint(fem, bumps, a, y, extra, lines, bw = 1) {
  const [x0, z0] = torsoShape(fem, a, y, bw);
  const c = Math.cos(a);
  let d = 0, gr = 0;
  for (const b of bumps) {
    const fw = b[2] === 'f' ? c : -c;
    if (fw <= 0) continue;
    const sy = y > b[1] ? b[4] : b[5];
    const e = ((x0 - b[0]) / b[3]) ** 2 + ((y - b[1]) / sy) ** 2;
    if (e < 9) d += b[6] * Math.exp(-e) * Math.sqrt(fw);
  }
  if (lines) {
    for (const l of lines) {
      const fw = l[6] === 'f' ? c : -c;
      if (fw <= 0.2) continue;
      // distance to the segment in the (x, y) plane of the front (or the back)
      const ex = l[2] - l[0], ey = l[3] - l[1];
      const t = clamp(((x0 - l[0]) * ex + (y - l[1]) * ey) / (ex * ex + ey * ey || 1e-9), 0, 1);
      const q = Math.hypot(x0 - l[0] - ex * t, y - l[1] - ey * t) / l[4];
      // the groove fades out towards both of its ends
      const endF = smooth(0, 0.15, t) * smooth(1, 0.85, t);
      if (q < 3) {
        const dd = l[5] * Math.exp(-q * q) * smooth(0.2, 0.6, fw) * (0.3 + 0.7 * endF);
        d += dd;
        if (dd < 0) gr -= dd;
      }
    }
  }
  d += extra;
  // push along the outward direction of the section
  void bw;
  const l = Math.hypot(x0, z0 - interp(TORSO.y, TORSO.cz, y)) || 1;
  const nx = x0 / l, nz = (z0 - interp(TORSO.y, TORSO.cz, y)) / l;
  return [x0 + nx * d, y, z0 + nz * d, gr];
}

/**
 * The torso from `y0` up to the base of the neck. `cloth(a, y)` returns `[radial offset, cavity]` in figure
 * heights for the bodice (ease and folds), or null for bare skin.
 */
export function torso(g, F, S, R, o) {
  const H = S.H;
  const clothed = !!o.cloth;
  const bw = S.bld || S.brawn || 1;
  const bn = S.brawn || 1;
  const cut = 1.15 - 0.75 * (S.bld ? S.bld.soft : 0.3);
  const bumps = o.coat ? [] : torsoBumps(S.fem, clothed, R.r, bn, cut);
  // a bare torso at high detail is sampled finer, and carved with grooves
  const bare = !clothed && !o.coat && R.r >= 3;
  // a muscle cuirass is the body again in bronze: `shell` (figure heights) outside it, the muscles cut sharper
  const shell = o.shell || 0;
  const lines = bare ? torsoLines(S.fem, bn * (shell ? 1.5 : cut * 1.25)) : null;
  const y0 = o.y0 || 0.46;
  let ys = R.torsoY;
  if (bare) {
    ys = ys.filter((y) => y < 0.475 || y > 0.8);
    for (let y = 0.48; y < 0.8; y += 0.0125) ys.push(y);
    ys.sort((p, q) => p - q);
  }
  ys = ys.filter((y) => y >= y0 - 1e-6);
  if (ys[0] > y0 + 1e-6) ys.unshift(y0);
  // a gown's bodice is carved with folds at the levels people walk up to: it needs the columns for them
  const gown = clothed && !o.coat;
  const U = R.k(bare ? 32 : gown && R.r >= 3 ? 40 : gown && R.r === 2 ? 20 : R.tU);
  // the folds of a bodice run towards the girdle: its columns follow them (see `bodiceCloth`)
  const flow = gown && o.cloth.flow ? o.cloth.flow : null;
  const rows = [], cav = [];
  if (y0 < 0.47) {
    // the crotch closes in a point
    const p = S.spine([S.pivot[0], H * 0.455, 0]);
    rows.push(new Array(U).fill(p));
    cav.push(new Array(U).fill(0.5));
  } else if (o.capBottom) {
    // a bust: the cut under the chest is closed flat
    rows.push(new Array(U).fill(S.spine([S.pivot[0], ys[0] * H, interp(TORSO.y, TORSO.cz, ys[0]) * H])));
    cav.push(new Array(U).fill(0.3));
  }
  for (const y of ys) {
    const row = [], cr = [];
    for (let j = 0; j < U; j++) {
      // (a bare woman has more to show in front: her columns stand closer there)
      const a = flow ? flow((j / U) * TAU, y) : bare && S.fem ? (j / U) * TAU - 0.28 * Math.sin((j / U) * TAU) : (j / U) * TAU;
      const cl = o.cloth ? o.cloth(a, y) : null;
      const p = torsoPoint(S.fem, bumps, a, y, cl ? cl[0] : shell ? (shell + 0.004 * smooth(0.62, 0.58, y)) * smooth(0.85, 0.835, y) : 0, lines, bw);
      // between the arms and the flanks, and under the breasts, less light reaches
      const side = Math.abs(Math.sin(a));
      let cv = (cl ? cl[1] : 0) + (y > 0.68 && y < 0.79 ? 0.25 * smooth(0.8, 1, side) : 0);
      if (S.fem && !bare && y > 0.685 && y < 0.72 && Math.cos(a) > 0.5) cv += 0.25;
      if (p[3]) cv += 0.3 * clamp(p[3] / 0.004, 0, 1);
      row.push(S.spine([S.pivot[0] + p[0] * H, p[1] * H, p[2] * H]));
      cr.push(cv);
    }
    rows.push(row);
    cav.push(cr);
  }
  // the top closes under the neck
  rows.push(new Array(U).fill(S.spine([S.pivot[0], H * 0.862, -H * 0.002])));
  cav.push(new Array(U).fill(0));
  grid(g, F, rows, { closed: true, cav });
}

/** Outer radius of the bare torso along angle `a` at height `y` (figure heights, from the spine axis). */
export function torsoRadius(fem, a, y, b = 1) {
  const [x, z] = torsoShape(fem, a, y, b);
  return Math.hypot(x, z);
}

/* ------------------------------------------------------------------------------------------- limbs */

/** Neck from the shoulders into the head. */
export function neck(g, F, S, R, o) {
  const H = S.H;
  const r = H * (S.fem ? 0.029 : 0.0335) * (1 + ((S.limb || 1) - 1) * 0.6) * (o.coat ? 1.08 : 1);
  const a = S.spine([S.pivot[0], H * 0.82, -H * 0.004]);
  const b = add(S.neck, mv(S.Rh, [0, H * 0.04, H * 0.004]));
  const c = add(S.neck, mv(S.Rh, [0, H * 0.075, -H * 0.004]));
  // (rings close together at the root: fuse.js runs the neck into the shoulders there)
  const st = R.r >= 2 ? [[0, r * 1.12, r * 1.05], ...(R.r >= 3 ? [[0.15, r * 1.095, r * 1.045], [0.3, r * 1.06, r * 1.04], [0.45, r * 1.03, r * 1.03]] : [[0.3, r * 1.06, r * 1.04]]), [R.r >= 3 ? 0.65 : 0.6, r, r * 1.02], [1.2, r * 0.97, r], [2, r * 0.9, r * 0.9]] : [[0, r * 1.1, r], [2, r * 0.95, r * 0.95]];
  tube(g, F, [a, b, c], st, { seg: R.k(R.limbU + (R.r >= 2 ? 2 : 0)), ref: mv(S.Rh, [0, 0, 1]), startCap: 'pole', endCap: 'pole' });
}

/** Arms (upper arm, elbow, forearm); `sleeve` inflates them for a coat or a chiton sleeve. */
export function arm(g, F, S, R, side, o) {
  const H = S.H;
  const A = S.arms[side];
  const k = (S.fem ? 0.88 : 1) * (S.child ? 1.15 : 1) * (S.limb || 1);
  const sl = o.sleeve || 0; // extra radius of a sleeve, figure heights
  const slEnd = o.sleeveTo === undefined ? 3 : o.sleeveTo;
  // (a sleeve grows out of the bodice at the shoulder seam: no ease on top of the shoulder, or it is a pauldron)
  const r = (u, v) => (v * k + (u <= slEnd ? sl * (o.coat ? 1 : smooth(0.84, 1.12, u)) : 0)) * H;
  // the chain starts a whole upper arm above the shoulder joint, in line with it: the smoothed chain is then
  // straight and evenly paced through the joint (a short first link bunches the rings and folds them). The first
  // rings are the top of the deltoid: a dome that comes out of the slope of the shoulder, `d` figure heights
  // above the joint
  const Lu = Math.hypot(A.el[0] - A.sh[0], A.el[1] - A.sh[1], A.el[2] - A.sh[2]) || H * 0.17;
  // ... and leans in towards the neck, so that the dome carries on the slope of the shoulder instead of standing
  // on it as a ball
  const inw = perp(mv(S.Rc, [-side, 0, 0]), A.up, [0, 1, 0]);
  const s0 = madd(madd(A.sh, A.up, -Lu * 0.87), inw, Lu * 0.5);
  const pts = [s0, A.sh, A.el, A.wr];
  // the dome is the deltoid: flat against the shoulder inside, swelling outside
  const dome = (d, f) => {
    const u = 1 - (d * H) / Lu;
    return [u, r(u, 0.031 * f), r(u, 0.037 * f), 0, sl ? null : [[-side * 90, 0.0075 * f * H * k, 85]]];
  };
  // stations: [u, across, front-back, shift, bulge, lobes]
  // a short sleeve (a chiton, a tunic) ends in an open edge standing off the arm; a long one in a cuff
  const short = sl > 0 && slEnd < 2.8 && R.r >= 3;
  const lob = o.sleeveFolds ? (short ? { n: 3, a: 0.075 } : { n: 5, a: 0.12 }) : null;
  const m = sl ? 0 : H * k; // muscles show on a bare arm only
  let st;
  // the muscles of a bare arm: the deltoid outside, biceps in front and triceps behind, the point of the elbow,
  // the mass of the forearm below it on the outside
  const lat = -side * 90;
  const B = (...l) => (m ? l.map((x) => [x[0], x[1] * m, x[2]]) : null);
  if (R.r >= 2) {
    st = [
      dome(0.0235, 0.2),
      dome(0.0205, 0.5),
      dome(0.014, 0.8),
      dome(0.005, 0.97),
      [1.0, r(1, 0.031), r(1, 0.037), 0, B([lat, 0.0085, 85]), lob],
      [1.14, r(1.14, 0.0305), r(1.14, 0.037), 0, B([lat, 0.0105, 80], [0, 0.002, 60]), lob],
      [1.34, r(1.34, 0.029), r(1.34, 0.0345), 0, B([lat, 0.0045, 70], [0, 0.0035, 60], [180, 0.003, 70]), lob],
      [1.58, r(1.58, 0.0275), r(1.58, 0.0322), 0.001 * H, B([0, 0.0058, 62], [180, 0.0045, 70]), lob],
      [1.82, r(1.82, 0.0245), r(1.82, 0.0275), 0, B([0, 0.0025, 60]), lob],
      [2.0, r(2, 0.0245), r(2, 0.0245), 0, B([180, 0.0045, 38], [lat, 0.002, 50]), o.coat ? lob : null],
      [2.2, r(2.2, 0.0275), r(2.2, 0.0262), 0, B([lat + side * 35, 0.0045, 65])],
      [2.55, r(2.55, 0.0232), r(2.55, 0.0202), 0, B([lat + side * 35, 0.0015, 60])],
      [2.9, r(2.9, 0.0185), r(2.9, 0.0135)],
      [3.0, r(3, 0.018), r(3, 0.013)],
    ];
    if (R.r === 2) st = st.filter((x, i) => i !== 1 && i !== 3 && x[0] !== 1.82);
    if (short) {
      // the bare arm at the edge, from the stations on both sides of it
      let i1 = st.findIndex((x) => x[0] > slEnd);
      if (i1 < 1) i1 = st.length - 1;
      const p0 = st[i1 - 1], p1 = st[i1];
      const f = clamp((slEnd - p0[0]) / Math.max(1e-6, p1[0] - p0[0]), 0, 1);
      const off = (x) => (x[0] <= slEnd ? sl * H : 0);
      const bx = mix(p0[1] - off(p0), p1[1] - off(p1), f), bz = mix(p0[2] - off(p0), p1[2] - off(p1), f);
      const fl = 0.0018 * H;
      st = st.filter((x) => x[0] < slEnd - 0.13 || x[0] > slEnd + 0.1);
      st.push([slEnd - 0.12, bx + sl * H + 0.4 * fl, bz + sl * H + 0.4 * fl, 0, null, lob], [slEnd, bx + sl * H + fl, bz + sl * H + fl, 0, null, lob], [slEnd + 0.014, bx, bz]);
      st.sort((a, b) => a[0] - b[0]);
    }
    if (o.cuff) st.splice(st.length - 2, 0, [2.86, (0.0185 * k + sl + o.cuff) * H, (0.0145 * k + sl + o.cuff) * H]);
  } else if (R.r === 1) {
    st = [dome(0.021, 0.42), dome(0.011, 0.86), [1.0, r(1, 0.034), r(1, 0.037)], [1.6, r(1.6, 0.03), r(1.6, 0.033)], [2.0, r(2, 0.026), r(2, 0.026)], [2.3, r(2.3, 0.027), r(2.3, 0.025)], [3.0, r(3, 0.018), r(3, 0.014)]];
  } else {
    st = [dome(0.018, 0.58), [1.0, r(1, 0.034), r(1, 0.037)], [2.1, r(2.1, 0.027), r(2.1, 0.026)], [3.0, r(3, 0.018), r(3, 0.015)]];
  }
  // the front of the upper arm turns into the palm side of the forearm gradually: a sudden change of the ring's
  // reference would twist the tube at the elbow
  // a sharply bent elbow folds rings that sit close to it on the inside of the bend: at low resolution keep only
  // the ring at the joint itself
  if (R.r <= 1 && dot(A.up, A.fo) < 0.5) {
    st = st.filter((x) => Math.abs(x[0] - 2) > 0.45);
    st.push([2.0, r(2, 0.027), r(2, 0.027)]);
    st.sort((a, b) => a[0] - b[0]);
  }
  const front = mv(S.Rc, [0, 0, 1]);
  const ref1 = perp(front, A.up, A.pn);
  const ref2 = dot(ref1, A.pn) < 0 ? mul(A.pn, -1) : A.pn;
  const refAt = (u) => norm(add(mul(ref1, 1 - smooth(1.5, 2.4, u)), mul(ref2, smooth(1.5, 2.4, u))), ref2);
  tube(g, F, pts, st, {
    seg: R.k(R.limbU),
    refAt,
    startCap: 'pole',
    capRings: 0,
    endCap: R.r <= 0 ? true : 'pole',
    cav: (u, a) => (u < 1.3 ? 0.3 * smooth(0.3, 1, -Math.sin(a) * side) : 0) + (Math.abs(u - 2) < 0.15 ? 0.2 : 0) + (m && u > 1.25 && u < 1.45 ? 0.22 * smooth(0.2, 0.9, Math.sin(a) * side) : 0) + (short && u > slEnd + 0.005 && u < slEnd + 0.12 ? 0.85 : 0) + (short && lob && u >= 1 && u <= slEnd ? 0.45 * Math.max(0, -Math.cos(3 * a)) : 0),
  });
}

/** Legs: thigh, knee, calf; `trousers` (radius) makes them straight cloth tubes. */
export function leg(g, F, S, R, side, o) {
  const H = S.H;
  const l = S.legs[side];
  const k = (S.child ? 1.2 : 1) * (1 + ((S.limb || 1) - 1) * 0.8);
  const fem = S.fem;
  const tr = o.trousers || 0;
  const from = o.from === undefined ? 0 : o.from; // start station (a tunic hides the top of the thigh)
  // the chain starts well above the hip joint, inside the flank: the top of the thigh then leaves the belly along
  // the line of the groin, from the hip bone down to the pubis, not along a level cut
  const pts = [madd(l.hip, l.th, -H * 0.05), l.knee, l.ankle];
  const front = norm(add([0, 0, 0.6], sub(l.th, l.sh)));
  let st;
  // `trTo`: the cloth ends there (breeches to the knee: 1.08); `boot`: extra radius below the knee
  const trTo = o.trTo || 9, boot = o.boot || 0;
  const T = (u, rx, rz, off, bulge) => {
    const t = (u <= trTo ? tr : 0) + (u > 1.05 ? boot : 0);
    return [u, (rx * k + t) * H, (rz * k + t) * H, (off || 0) * H * (t ? 0.3 : 1), t ? null : bulge];
  };
  if (R.r >= 2) {
    // the muscles of a bare leg: the thighs meet at the top, the quadriceps in front with its two heads over
    // the knee, the kneecap and the shin under it, the two bellies of the calf, the ankle bones
    const med = side * 90, lat = -side * 90;
    const q = fem ? 0.6 : 1;
    const B = (...l) => l.map((x) => [x[0], x[1] * H * k * (x[3] ? 1 : q), x[2]]);
    st = fem
      ? [T(0, 0.034, 0.034), T(0.105, 0.048, 0.049), T(0.21, 0.054, 0.056, 0, B([med, 0.004, 70, 1])), T(0.33, 0.0555, 0.0585, 0, B([med, 0.005, 70, 1])), T(0.6, 0.048, 0.051, 0.002, B([0, 0.003, 80])), T(0.85, 0.036, 0.039, 0.001, B([med - side * 40, 0.004, 45])), T(1.0, 0.031, 0.034, 0.001, B([0, 0.0045, 46, 1])), T(1.13, 0.029, 0.031, -0.003, B([0, 0.002, 30])), T(1.37, 0.031, 0.036, -0.009, B([med + side * 35, 0.004, 60], [lat - side * 35, 0.002, 55])), T(1.62, 0.025, 0.027, -0.005), T(1.86, 0.018, 0.021, -0.001), T(1.94, 0.0175, 0.02, 0, B([med, 0.003, 40, 1], [lat, 0.0025, 40, 1])), T(2.0, 0.0175, 0.02)]
      : [T(0, 0.034, 0.035), T(0.105, 0.045, 0.048), T(0.21, 0.051, 0.055, 0, B([med, 0.004, 70, 1])), T(0.33, 0.0525, 0.057, 0, B([med, 0.0055, 70, 1], [0, 0.002, 70])), T(0.6, 0.047, 0.052, 0.003, B([0, 0.0045, 75], [lat, 0.003, 60])), T(0.85, 0.0355, 0.04, 0.001, B([med - side * 40, 0.0055, 45], [lat + side * 35, 0.003, 45])), T(1.0, 0.031, 0.035, 0.001, B([0, 0.0055, 44, 1])), T(1.13, 0.0295, 0.032, -0.003, B([0, 0.003, 30])), T(1.37, 0.0335, 0.039, -0.011, B([med + side * 35, 0.0055, 60], [lat - side * 35, 0.0035, 55])), T(1.62, 0.027, 0.03, -0.006, B([0, 0.0015, 30])), T(1.86, 0.02, 0.023, -0.001), T(1.94, 0.0195, 0.0225, 0, B([med, 0.0035, 40, 1], [lat, 0.003, 40, 1])), T(2.0, 0.019, 0.0225)];
    if (R.r === 2) st = st.filter((x) => x[0] !== 0.105 && x[0] !== 1.94);
  } else if (R.r === 1) {
    st = [T(0, 0.034, 0.034), T(0.2, 0.051, 0.054), T(0.55, 0.047, 0.051), T(1.0, 0.032, 0.035), T(1.35, 0.033, 0.038, -0.01), T(1.75, 0.022, 0.025), T(2.0, 0.019, 0.022)];
  } else {
    st = [T(0, 0.042, 0.043), T(1.0, 0.033, 0.035), T(1.4, 0.033, 0.037, -0.008), T(2.0, 0.02, 0.022)];
  }
  st = st.filter((s) => s[0] >= from - 1e-6);
  tube(g, F, pts, st, {
    seg: R.k(R.limbU + (R.r >= 3 ? 2 : 0)),
    ref: front,
    startCap: 'pole',
    endCap: 'pole',
    cav: (u, a) => (u < 0.3 ? 0.35 * smooth(0.2, 1, -Math.sin(a) * side) : 0) + (u > 0.9 && u < 1.2 ? 0.25 * smooth(0.3, 1, -Math.cos(a)) : 0),
  });
}

/* ------------------------------------------------------------------------------------------- hands */

/** Finger curls per hand shape (degrees at the three joints) and spread. */
const CURL = {
  open: [14, 16, 10],
  hold: [62, 80, 45],
  fist: [85, 100, 70],
  breast: [6, 8, 6],
  flat: [4, 6, 4],
  up: [10, 14, 10],
  down: [10, 14, 10],
  point: [85, 100, 70],
};

/**
 * A hand at the wrist `w`, fingers along `d`, palm facing `n`. `shape`: 'open' | 'hold' | 'fist' | 'point' |
 * 'breast' | 'flat'. Resolution 3: palm, four fingers and the thumb; 2: two finger groups; 1: a mitten.
 */
export function hand(g, F, S, R, side, shape) {
  const H = S.H;
  const A = S.arms[side];
  const D = A.fo, N = A.pn;
  const T = mul(cross(N, D), side); // towards the thumb
  const k = (S.fem ? 0.9 : 1) * (S.child ? 1.2 : 1);
  const w = A.wr;
  if (R.r <= 0) {
    blob(g, F, madd(w, D, H * 0.03), [H * 0.02 * k, H * 0.03 * k, H * 0.012 * k], { seg: 4, rings: 2, axes: [T, D, N] });
    return;
  }
  const curl = CURL[shape] || CURL.open;
  const palmL = H * 0.048 * k;
  if (R.r === 1) {
    // a mitten: the palm running into the curled fingers
    const c1 = bend(D, N, curl[0] * 0.8);
    const tip = madd(madd(w, D, palmL), c1, palmL * 0.75);
    tube(g, F, [w, madd(w, D, palmL), tip], [[0, H * 0.019 * k, H * 0.009 * k], [1, H * 0.022 * k, H * 0.009 * k], [2, H * 0.016 * k, H * 0.007 * k]], { seg: 5, ref: N, startCap: 'pole', endCap: true, capRings: 1 });
    return;
  }
  // palm
  tube(g, F, [w, madd(w, D, palmL)], [[0, H * 0.019 * k, H * 0.009 * k], [0.45, H * 0.023 * k, H * 0.011 * k], [1, H * 0.023 * k, H * 0.0085 * k]], { seg: R.r >= 3 ? 8 : 6, ref: N, startCap: 'pole', endCap: 'pole' });
  const knuck = madd(w, D, palmL * 0.96);
  const fingers = R.r >= 3 ? [[1.5, 0.94, 0.0055], [0.5, 1.03, 0.0058], [-0.5, 0.97, 0.0055], [-1.5, 0.78, 0.0048]] : [[1, 0.98, 0.01], [-1, 0.9, 0.0095]];
  const gap = R.r >= 3 ? 0.0118 : 0.0118 * 2;
  fingers.forEach(([off, lk, rr], i) => {
    const c = shape === 'point' && i === 0 ? [4, 4, 2] : curl;
    const spread = shape === 'open' || shape === 'breast' || shape === 'flat' ? off * 4 : off * 1.5;
    const base = madd(knuck, T, off * gap * H * k);
    let d = norm(madd(D, T, Math.tan(spread * DEG)));
    const pts = [madd(base, D, -H * 0.004)];
    let p = base;
    const ls = [0.024, 0.016, 0.012];
    for (let j = 0; j < 3; j++) {
      d = bend(d, N, c[j]);
      p = madd(p, d, ls[j] * H * k * lk);
      pts.push(p);
    }
    const r0 = rr * H * k;
    tube(g, F, pts, [[0, r0 * 1.05, r0 * (R.r >= 3 ? 0.95 : 0.6)], [1, r0, r0 * (R.r >= 3 ? 0.92 : 0.6)], [2, r0 * 0.92, r0 * (R.r >= 3 ? 0.85 : 0.55)], [3, r0 * 0.78, r0 * (R.r >= 3 ? 0.75 : 0.5)]], {
      seg: R.r >= 3 ? 5 : 5,
      ref: N,
      startCap: 'pole',
      endCap: true,
      capRings: 1,
      cav: () => 0.15,
    });
  });
  // the thumb: from the heel of the palm, across towards the fingers when holding
  const tb = madd(madd(w, D, palmL * 0.25), T, H * 0.017 * k);
  let td = norm(add(add(mul(D, 0.75), mul(T, 0.55)), mul(N, 0.35)));
  const tc = shape === 'hold' || shape === 'fist' || shape === 'point' ? [25, 35, 25] : [8, 12, 8];
  const tp = [madd(tb, td, -H * 0.006)];
  let q = tb;
  for (const [j, l] of [[0, 0.02], [1, 0.016], [2, 0.012]]) {
    td = bend(td, add(N, mul(T, -0.6)), tc[j]);
    q = madd(q, td, l * H * k);
    tp.push(q);
  }
  const tr = H * 0.0068 * k;
  tube(g, F, tp, [[0, tr * 1.25, tr], [1, tr * 1.1, tr * 0.95], [2, tr, tr * 0.9], [3, tr * 0.85, tr * 0.8]], { seg: 5, ref: N, startCap: 'pole', endCap: true, capRings: 1 });
}

/* -------------------------------------------------------------------------------------------- feet */

/** Foot sections along its length (figure heights from the ankle): [x, half width, height]. */
/**
 * Sections of a foot from the heel to the toes, figure heights: [forward of the ankle, half width on the inner
 * side, half width on the outer side, height]. The inner edge runs straight to the big toe, the outer edge
 * swells at the little toe's joint and falls back: a foot is not a paddle.
 */
const FOOT = [[-0.034, 0.012, 0.012, 0.028], [-0.026, 0.018, 0.019, 0.044], [0.0, 0.02, 0.021, 0.052], [0.03, 0.02, 0.025, 0.04], [0.06, 0.024, 0.028, 0.028], [0.085, 0.027, 0.029, 0.02], [0.1, 0.026, 0.022, 0.014], [0.112, 0.02, 0.009, 0.01]];
/** A shoe: the same last, closed over the toes and a little longer. */
const SHOE = [[-0.036, 0.013, 0.013, 0.03], [-0.027, 0.019, 0.02, 0.046], [0.0, 0.021, 0.022, 0.054], [0.03, 0.022, 0.025, 0.042], [0.06, 0.025, 0.028, 0.031], [0.09, 0.027, 0.028, 0.024], [0.11, 0.023, 0.021, 0.02], [0.124, 0.014, 0.012, 0.014]];

/**
 * A foot on the ground at `S.legs[side]`: bare (five toes at the high level), in a sandal (`sandal: true`: a
 * sole, a strap over the instep, one between the toes and one round the ankle) or in a shoe (`shoe: true`: a
 * closed last with a heel; `buckle: true` the square buckle of the 18th century).
 */
export function foot(g, F, S, R, side, o = {}) {
  const H = S.H;
  const l = S.legs[side];
  const k = S.child ? 1.1 : S.fem ? 0.92 : 1;
  const f = l.fwd;
  const sideV = [f[2], 0, -f[0]]; // to the figure's left of the foot
  const ank = l.ankle;
  const base = [ank[0], 0, ank[2]];
  const lift = ank[1] - S.footY; // a raised ankle (seated on a rock, or on the toes)
  const pitch = Math.tan(l.heel * DEG);
  const shoe = !!o.shoe;
  const toed = R.r >= 3 && !shoe;
  const U = R.r >= 3 ? 10 : R.r === 2 ? 8 : R.r === 1 ? 6 : 4;
  const T = shoe ? SHOE : FOOT;
  let secs = R.r >= 2 ? T : R.r === 1 ? [T[0], T[2], T[4], T[6], T[7]] : [T[1], T[3], T[6]];
  // with carved toes the foot itself ends at their roots
  if (toed) secs = [...T.slice(0, 6), [0.094, 0.025, 0.024, 0.016]];
  const rows = [];
  // `m` across the foot, positive towards the inner side (the big toe)
  const at = (x, m, h) => {
    // heel raised about the ball of the foot
    const rise = x < 0.085 ? (0.085 - x) * H * k * pitch : 0;
    const y = h + rise + Math.max(0, lift - (l.heel > 0 ? lift : 0));
    return add(add(base, mul(f, x * H * k)), add(mul(sideV, -side * m), [0, y, 0]));
  };
  const se = (v, p) => Math.sign(v) * Math.pow(Math.abs(v), p);
  for (const [x, hi, ho, ht] of secs) {
    const row = [];
    for (let j = 0; j < U; j++) {
      const a = (j / U) * TAU;
      // a rounded box section with a flat sole; the arch lifts the inner edge of the sole
      const sn = -side * Math.sin(a), c = Math.cos(a);
      const w = (sn > 0 ? hi : ho) * H * k * se(sn, 0.7);
      const arch = sn > 0 && c < 0 ? 0.007 * H * k * Math.exp(-(((x - 0.035) / 0.03) ** 2)) * sn * -c : 0;
      const h = Math.max(0.0015 * H, ht * H * k * (0.5 + 0.5 * se(c, 0.7))) + arch;
      row.push(at(x, w, h));
    }
    rows.push(row);
  }
  // close both ends
  const first = secs[0], last = secs[secs.length - 1];
  rows.unshift(new Array(U).fill(at(first[0] - 0.006, 0, first[3] * H * k * 0.45)));
  rows.push(new Array(U).fill(at(last[0] + (toed ? 0.002 : 0.006), (last[1] - last[2]) * 0.5 * H * k, last[3] * H * k * 0.45)));
  // rows run forward, round each section from the top towards the figure's left: (dP/dcol) x (dP/drow) points in
  grid(g, F, rows, { closed: true, flip: true, cav: rows.map((r) => r.map((p) => (p[1] < H * 0.006 ? 0.5 : 0))) });
  if (toed) {
    // five toes: [across (towards the inner side), radius, length, where it starts], the big toe apart and
    // longest, the row falling back to the little toe
    const toes = [[0.0165, 0.0074, 0.03, 0.09], [0.0035, 0.0054, 0.03, 0.091], [-0.0062, 0.005, 0.026, 0.088], [-0.0148, 0.0046, 0.021, 0.084], [-0.0222, 0.0042, 0.016, 0.079]];
    for (const [m, r, L, x0] of toes) {
      const rr = r * H * k;
      const p0 = at(x0 - 0.006, m * H * k, rr * 1.05);
      const p1 = at(x0 + L * 0.55, m * H * k * 1.03, rr * 0.9);
      const p2 = at(x0 + L, m * H * k * 1.05, rr * 0.62);
      tube(g, F, [p0, p1, p2], [[0, rr, rr * 0.85], [0.9, rr * 0.9, rr * 0.72], [1.55, rr * 1.02, rr * 0.7], [2, rr * 0.8, rr * 0.55]], { seg: 6, ref: [0, 1, 0], startCap: 'pole', endCap: true, capRings: 1, cav: (u, a) => 0.18 + (Math.abs(Math.sin(a)) > 0.8 ? 0.25 : 0) });
    }
  }
  if (o.sandal && R.r >= 2) {
    // a sole under the foot, a strap over the instep, one from between the toes, one round the ankle
    const sole = [];
    for (const [x, hi, ho] of [[-0.04, 0.02, 0.02], [0.0, 0.025, 0.026], [0.06, 0.028, 0.032], [0.1, 0.03, 0.028], [0.124, 0.024, 0.012]]) {
      sole.push([at(x, -ho * H * k, 0), at(x, hi * H * k, 0)]);
    }
    const t = H * 0.006;
    const P = sole.map(([a, b]) => (side < 0 ? [a, [a[0], a[1] + t, a[2]], [b[0], b[1] + t, b[2]], b] : [b, [b[0], b[1] + t, b[2]], [a[0], a[1] + t, a[2]], a]));
    grid(g, F, P, { closed: true, flip: true });
    const band = (x, hw, ht, r) => {
      const strap = [];
      for (let j = 0; j <= 6; j++) {
        const a = (j / 6) * Math.PI;
        strap.push(at(x, Math.cos(a) * hw * H * k, Math.sin(a) * ht * H * k + 0.004 * H));
      }
      tube(g, F, strap, strap.map((_, i) => [i, H * r, H * 0.003]), { seg: 4, ref: f });
    };
    band(0.045, 0.029, 0.034, 0.0045);
    if (R.r >= 3) {
      band(0.074, 0.03, 0.025, 0.0035);
      // the thong between the big toe and the next, up to the instep strap
      const th = [at(0.092, 0.0095 * H * k, 0.006 * H), at(0.075, 0.006 * H * k, 0.026 * H * k), at(0.05, 0.002 * H * k, 0.037 * H * k)];
      tube(g, F, th, th.map((_, i) => [i, H * 0.003, H * 0.0028]), { seg: 4, ref: sideV });
      // round the ankle
      const ring = [];
      for (let j = 0; j <= 8; j++) {
        const a = (j / 8) * TAU;
        ring.push(add(at(-0.004 + Math.cos(a) * 0.024, Math.sin(a) * 0.0225 * H * k, 0), [0, 0.058 * H * k, 0]));
      }
      tube(g, F, ring, ring.map((_, i) => [i, H * 0.004, H * 0.003]), { seg: 4, ref: [0, 1, 0] });
    }
  }
  if (shoe && R.r >= 2) {
    // the heel of the shoe
    const P = [];
    for (const y of [0, H * 0.014]) {
      const row = [];
      for (let j = 0; j < 6; j++) {
        const a = (j / 6) * TAU;
        row.push(add(at(-0.018 + Math.cos(a) * 0.016, Math.sin(a) * 0.017 * H * k, 0), [0, y, 0]));
      }
      P.push(row);
    }
    grid(g, F, P, { closed: true, flip: side > 0 });
    if (o.buckle) {
      // the tongue standing over the instep and the square buckle on it
      const c = at(0.036, 0, 0.043 * H * k);
      const up = norm(add([0, 1, 0], mul(f, 0.55)));
      const ax = [sideV, up, norm(cross(sideV, up))];
      blob(g, F, madd(c, up, -0.004 * H), [0.02 * H * k, 0.012 * H * k, 0.009 * H * k], { seg: 6, rings: 3, axes: ax, cav: 0.1 });
      if (R.r >= 3) {
        const q = [];
        for (let j = 0; j <= 4; j++) {
          const a = (j / 4) * TAU + Math.PI / 4;
          q.push(madd(madd(madd(c, up, 0.004 * H), sideV, Math.cos(a) * 0.017 * H * k), ax[2], Math.sin(a) * 0.012 * H * k));
        }
        tube(g, F, q, q.map((_, i) => [i, H * 0.0032, H * 0.0032]), { seg: 4, ref: up });
      } else blob(g, F, madd(c, up, 0.004 * H), [0.015 * H * k, 0.004 * H, 0.011 * H * k], { seg: 4, rings: 2, axes: ax });
    }
  }
}

/* -------------------------------------------------------------------------------------------- head */

/** Monotone row mapping: more rows across the face. */
function phiOf(t, face = 0) {
  // with a carved face, the rows crowd between the chin and the eyes (lips, nostrils, the sockets)
  // (two thirds of the rows between the chin and the brow: a row every 5 mm of a 2 m figure at the high detail)
  const ks = face >= 2 ? [[0, -Math.PI / 2], [0.07, -1.2], [0.14, -1.0], [0.72, 0.3], [0.84, 0.7], [1, Math.PI / 2]] : [[0, -Math.PI / 2], [0.12, -1.12], [0.72, 0.4], [1, Math.PI / 2]];
  for (let i = 1; i < ks.length; i++) if (t <= ks[i][0]) return ks[i - 1][1] + ((t - ks[i - 1][0]) / (ks[i][0] - ks[i - 1][0])) * (ks[i][1] - ks[i - 1][1]);
  return Math.PI / 2;
}

/** Hair masks and heights: thickness (relative to the head radius) of the hair at (theta, Y). */
function hairAt(style, th, Y, X, Zf, curl) {
  if (!style || style === 'none' || style === 'bald') return 0;
  const at = Math.abs(th);
  // the hairline: over the forehead, down to the temples, over the ears, down to the nape
  let line;
  const longSides = style === 'locks' || style === 'long';
  if (at < 0.95) line = mix(0.4, 0.06, smooth(0.15, 0.95, at));
  else if (at < 2.1) line = mix(0.06, longSides ? -0.6 : -0.12, smooth(0.95, 1.6, at));
  else line = longSides ? -0.65 : style === 'short' || style === 'curls' ? -0.45 : -0.5;
  const m = smooth(line - 0.02, line + 0.08, Y);
  if (m <= 0) return -0.05;
  let t;
  if (style === 'curls' || style === 'short') {
    const base = style === 'curls' ? 0.13 : 0.075;
    const c = curl ? 0.5 + 0.25 * Math.sin(th * 11 + Y * 3) * Math.sin(Y * 13 + th * 2) + 0.25 * Math.sin(th * 17 - Y * 9) : 0.5;
    t = base * (0.75 + 0.5 * c);
  } else {
    // swept from a middle parting: strands fan out from the top, with a few waves across them
    const psi = Math.atan2(Math.abs(X), Y + 0.2);
    const strands = curl ? 0.5 + 0.5 * Math.cos(psi * 26 + Math.sin(Y * 5) * 0.6) : 0.5;
    const waves = curl ? 0.5 + 0.5 * Math.sin(Y * 9 + at * 1.5) : 0.5;
    const part = Zf > 0 && Math.abs(X) < 0.06 && Y > 0.3 ? -0.03 : 0;
    t = 0.1 + 0.035 * strands + 0.04 * waves + part + (Zf < 0 ? 0.02 : 0);
  }
  return mix(-0.05, t, m);
}

/** Beard thickness at (theta, Y) (face coordinates), 0 where there is none. */
function beardAt(th, Y, curl) {
  const at = Math.abs(th);
  if (at > 1.9) return 0;
  const below = smooth(-0.05, -0.3, Y) * smooth(1.9, 1.3, at); // cheeks and jaw
  // the lips stay free in a small soft window (a deep square hole reads as a shouting mouth); the moustache
  // covers the upper lip
  const lips = smooth(0.22, 0.1, at) * smooth(-0.7, -0.64, Y) * smooth(-0.48, -0.53, Y);
  // the beard thins round the mouth, so the opening has no deep walls
  const near = smooth(0.45, 0.2, at) * smooth(-0.82, -0.66, Y) * smooth(-0.42, -0.5, Y);
  const mous = at < 0.36 && Y > -0.5 && Y < -0.36 ? 0.06 * smooth(0.36, 0.2, at) + 0.02 : 0;
  if (below <= 0 && !mous) return 0;
  const c = curl ? 0.5 + 0.5 * Math.sin(th * 13 + Y * 7) * Math.sin(Y * 17) : 0.5;
  return Math.max(below * (1 - lips) * (1 - 0.85 * near) * (0.09 + 0.05 * c), mous);
}

const gs = (dx, sx, dy, sy) => Math.exp(-((dx / sx) ** 2 + (dy / sy) ** 2));

/**
 * The carved face (medium and high detail): displacement `d` (figure heights, along the skull normal) and cavity
 * `cv` at (`th` angle from the front, `at` = |th|, `Y` -1 chin .. 1 crown). A classical face: the brow ridge
 * arching over sockets cut deep at their inner upper corner, an eyeball with the upper lid as a ridge and its
 * crease, a straight Greek nose from the brow without a dip, its wings and nostrils, a short upper lip with a
 * cupid's bow, the mouth line, a full lower lip over a groove, a firm round chin, cheekbones with a soft hollow
 * under them. `cv` above 1 darkens the stone itself (the sockets, the nostrils, the mouth line): carved marble
 * keeps these in shade even in the sun, which is what makes a face read at 8 m.
 */
function carvedFace(th, at, Y) {
  // the brow: an arch over each eye, lower over the root of the nose, fading at the temples
  const browY = 0.15 + 0.045 * smooth(0.05, 0.34, at) - 0.07 * smooth(0.42, 0.75, at);
  const brow = 0.0052 * Math.exp(-(((Y - browY) / 0.065) ** 2)) * smooth(0.78, 0.42, at) * (0.75 + 0.25 * smooth(0.04, 0.2, at));
  // the socket under it: deepest at the inner upper corner, by the root of the nose
  const sock = -0.0078 * gs(at - 0.31, 0.15, Y - 0.04, 0.1) - 0.0032 * gs(at - 0.19, 0.06, Y - 0.08, 0.06);
  // the eyeball, the upper lid over it as a ridge, the crease above the lid, the lower lid soft
  const ball = 0.0042 * gs(at - 0.32, 0.085, Y - 0.025, 0.055);
  const lidU = 0.0011 * gs(at - 0.32, 0.1, Y - 0.06, 0.022);
  const crease = -0.001 * gs(at - 0.32, 0.11, Y - 0.095, 0.02);
  const lidL = 0.0005 * gs(at - 0.32, 0.09, Y + 0.025, 0.02);
  // the nose: straight from the brow (no dip at the root), the ridge narrow, the tip rounder, the underside cut back
  // to the lip; the wings and the nostrils under them
  const ridge = Y > 0.14 ? 0 : Y > -0.31 ? mix(0.36, 1, (0.14 - Y) / 0.45) : Y > -0.4 ? Math.cos(((Y + 0.31) / -0.09) * Math.PI * 0.5) : 0;
  const nose = 0.0118 * ridge * Math.exp(-((th / mix(0.06, 0.105, smooth(0.0, -0.33, Y))) ** 2));
  const wings = 0.0042 * gs(at - 0.115, 0.05, Y + 0.345, 0.045);
  const nostril = -0.0016 * gs(at - 0.07, 0.03, Y + 0.39, 0.02);
  // the furrow from the wing of the nose to the corner of the mouth
  const furrow = -0.0012 * gs(at - mix(0.17, 0.25, clamp((-0.38 - Y) / 0.18, 0, 1)), 0.035, Y + 0.47, 0.09);
  // the lips: a short upper lip with a cupid's bow, the mouth line, a full lower lip, the groove under it
  const bow = 1 - 0.35 * Math.exp(-((th / 0.045) ** 2));
  const lipU = 0.0032 * gs(th, 0.2, Y + 0.505, 0.045) * bow;
  const mouth = -0.0018 * gs(th, 0.19, Y + 0.552, 0.018);
  const corner = -0.0014 * gs(at - 0.2, 0.035, Y + 0.55, 0.035);
  const lipL = 0.0036 * gs(th, 0.16, Y + 0.605, 0.045);
  const groove = -0.0016 * gs(th, 0.2, Y + 0.685, 0.035);
  const chin = 0.0058 * gs(th, 0.22, Y + 0.8, 0.1);
  // cheekbones high and outward, the cheek soft under them
  const cheek = 0.0034 * gs(at - 0.6, 0.18, Y + 0.1, 0.13) - 0.0012 * gs(at - 0.55, 0.15, Y + 0.42, 0.12);
  const temple = -0.002 * gs(at - 0.95, 0.2, Y - 0.2, 0.2);
  const d = brow + sock + ball + lidU + crease + lidL + nose + wings + nostril + furrow + lipU + mouth + corner + lipL + groove + chin + cheek + temple;
  // the shade: in the socket round the eyeball (not on it), in the crease, the nostrils, the mouth line, the
  // corners of the mouth and under the lower lip
  const shade = clamp(-sock / 0.0078, 0, 1) * (1 - 0.65 * clamp(ball / 0.003, 0, 1));
  const cv = 1.55 * shade
    + 0.9 * clamp(-crease / 0.001, 0, 1)
    + 1.5 * clamp(-nostril / 0.0016, 0, 1)
    + 1.45 * clamp(-mouth / 0.0018, 0, 1)
    + 0.7 * clamp(-corner / 0.0014, 0, 1)
    + 0.5 * clamp(-groove / 0.0016, 0, 1)
    + 0.35 * clamp(-furrow / 0.0012, 0, 1);
  return { d, cv };
}

/**
 * The head: an oval with a face (brow, eye sockets and eyeballs, nose, cheekbones, lips, chin), ears, and at low
 * resolution the hair on the same surface. Returns the hair style it drew (or null).
 */
export function head(g, F, S, R, o) {
  const H = S.H;
  const [rx, ry, rz] = headDims(S);
  const C = S.headC;
  const M = S.Rh;
  const U = R.k(R.headU), V = R.k(R.headV);
  const hairS = o.hair;
  if (R.r >= 2) {
    // medium and high detail: the carved head of head.js
    const long = hairS === 'locks' || hairS === 'long';
    carvedHead(g, F, S, R, { face: o.face || faceParams({}, S), covered: !!o.covered, ears: !(long || o.headdress === 'helmet' || o.headdress === 'veil') && o.ears !== false });
    return hairS;
  }
  const merged = R.r <= 1; // hair on the head surface itself
  const beard = o.beard;
  const face = R.face;
  const rows = [], cav = [];
  for (let i = 0; i <= V; i++) {
    const ph = phiOf(i / V, face);
    const cp = Math.cos(ph), Y = Math.sin(ph);
    const row = [], cr = [];
    for (let j = 0; j < U; j++) {
      const u = j / U;
      // more columns across the face
      let th = TAU * u - (face >= 3 ? 0.76 : face >= 2 ? 0.68 : 0.4) * Math.sin(TAU * u);
      if (th > Math.PI) th -= TAU;
      const X = Math.sin(th) * cp, Zf = Math.cos(th) * cp;
      // base: jaw narrows, chin forward, the back of the skull fuller
      const jaw = 1 - 0.27 * smooth(0.0, -0.9, Y);
      let x = rx * X * jaw, y = ry * Y, z = rz * Zf * (Zf < 0 ? 1.08 : 1) + rz * 0.16 * smooth(-0.35, -1, Y) * (Zf > -0.2 ? 1 : 0.4);
      if (Zf > 0) z *= 1 - 0.06 * smooth(0.3, 1, Zf) * smooth(-0.2, 0.4, Y); // a flatter face
      const nl = norm([x / (rx * rx), y / (ry * ry), z / (rz * rz)]);
      let d = 0, cv = 0;
      const fw = smooth(0.15, 0.6, Math.cos(th)) * (cp > 0.05 ? 1 : 0);
      if (face >= 1 && fw > 0) {
        const at = Math.abs(th);
        const ex = (a, s) => Math.exp(-(a * a) / (s * s));
        if (face >= 2) {
          const f = carvedFace(th, at, Y);
          d += f.d;
          cv += f.cv;
        } else {
          // nose: from the bridge to the tip, cut off under the tip
          const ramp = Y > 0.16 ? 0 : Y > -0.32 ? mix(0.28, 1, (0.16 - Y) / 0.48) : Y > -0.42 ? ((Y + 0.42) / 0.1) * 0.9 : 0;
          d += 0.0105 * ramp * ex(th, mix(0.085, 0.14, smooth(-0.1, -0.36, Y)));
          d += 0.0025 * ex(Y + 0.78, 0.14) * ex(th, 0.25) - 0.002 * Math.exp(-(((at - 0.33) / 0.18) ** 2 + ((Y - 0.03) / 0.14) ** 2));
        }
        d *= fw;
      }
      // hair and beard on the surface (low resolution only; else they are shells of their own)
      if (merged && hairS) {
        const t = hairAt(hairS, th, Y, X, Zf, false);
        if (t > 0) {
          d += t * ry * 0.85;
          cv += 0.1;
        }
      }
      if (merged && beard) {
        const b = beardAt(th, Y, false);
        if (b > 0) d += b * ry * 0.6;
      }
      // d and the base are both in figure heights
      row.push(add(C, mv(M, [x * H + nl[0] * d * H, y * H + nl[1] * d * H, z * H + nl[2] * d * H])));
      cr.push(cv + (Y < -0.75 && Zf < 0.3 ? 0.3 : 0));
    }
    if (i === 0 || i === V) for (let j = 1; j < U; j++) row[j] = row[0];
    rows.push(row);
    cav.push(cr);
  }
  // rows climb (+y), columns turn from the front (+z) towards +x: (dP/dcol) x (dP/drow) points out
  grid(g, F, rows, { closed: true, cav });
  // ears
  if (R.r >= 2 && !(hairS === 'locks' || hairS === 'long' || o.headdress === 'helmet' || o.headdress === 'veil')) {
    for (const s of [-1, 1]) {
      const c = add(C, mv(M, [s * rx * 0.97 * H, -ry * 0.08 * H, -rz * 0.12 * H]));
      const ax = [mv(M, norm([s * 0.3, 0, -1])), mv(M, [0, 1, 0]), mv(M, norm([s, 0, 0.3]))];
      blob(g, F, c, [H * 0.007, H * 0.016, H * 0.0045], { seg: 6, rings: 4, axes: [ax[0], ax[1], ax[2]].map((v, i) => (i === 0 ? mul(v, s) : v)) });
    }
  }
  return merged ? null : hairS;
}

/**
 * Hair as a carved mass over the skull (resolution 2 and 3): `style` 'parted' | 'bun' | 'curls' | 'short' |
 * 'locks' | 'long'; beards 'short' | 'long' (true = 'short').
 */
export function hair(g, F, S, R, o) {
  const H = S.H;
  const [rx, ry, rz] = headDims(S);
  const C = S.headC, M = S.Rh;
  const style = o.hair;
  const U = R.k(R.r >= 3 ? 24 : 14), V = R.k(R.r >= 3 ? 14 : 9);
  const shell = (fn, vFrom, vTo) => {
    const rows = [], cav = [];
    for (let i = 0; i <= V; i++) {
      const ph = vFrom + ((vTo - vFrom) * i) / V;
      const cp = Math.cos(ph), Y = Math.sin(ph);
      const row = [], cr = [];
      for (let j = 0; j < U; j++) {
        let th = TAU * (j / U) - 0.3 * Math.sin(TAU * (j / U));
        if (th > Math.PI) th -= TAU;
        const X = Math.sin(th) * cp, Zf = Math.cos(th) * cp;
        const jaw = 1 - 0.27 * smooth(0.0, -0.9, Y);
        const x = rx * X * jaw, y = ry * Y, z = rz * Zf * (Zf < 0 ? 1.08 : 1) + rz * 0.16 * smooth(-0.35, -1, Y) * (Zf > -0.2 ? 1 : 0.4);
        const nl = norm([x / (rx * rx), y / (ry * ry), z / (rz * rz)]);
        const t = fn(th, Y, X, Zf);
        // where there is no hair the shell sinks under the skin: lying on the bare ellipsoid it would fill the
        // eye sockets and cover the lips with a dark film
        const d = (t > 0.005 ? t : -0.13) * ry;
        row.push(add(C, mv(M, [(x + nl[0] * d) * H, (y + nl[1] * d) * H, (z + nl[2] * d) * H])));
        cr.push(t > 0.02 ? 0.35 * clamp(1 - (t - 0.06) / 0.1, 0, 1) : 0.35);
      }
      if (Math.abs(Math.abs(ph) - Math.PI / 2) < 1e-6) for (let j = 1; j < U; j++) row[j] = row[0];
      rows.push(row);
      cav.push(cr);
    }
    grid(g, F, rows, { closed: true, cav });
  };
  if (style && style !== 'none' && style !== 'bald') {
    shell((th, Y, X, Zf) => hairAt(style, th, Y, X, Zf, true), -1.2, Math.PI / 2);
    if (style === 'bun') {
      // a chignon at the back, wound round
      const c = add(C, mv(M, [0, ry * 0.45 * H, -rz * 1.12 * H]));
      const ax = [mv(M, [1, 0, 0]), mv(M, norm([0, 0.5, -1])), mv(M, norm([0, 1, 0.5]))];
      blob(g, F, c, [H * 0.026, H * 0.018, H * 0.024], { seg: R.r >= 3 ? 12 : 8, rings: R.r >= 3 ? 6 : 4, axes: ax, cav: 0.15 });
      if (R.r >= 3) {
        const ring = [];
        for (let i = 0; i <= 10; i++) {
          const a = (i / 10) * TAU * 0.9;
          ring.push(add(c, add(mul(ax[0], Math.cos(a) * H * 0.022), add(mul(ax[2], Math.sin(a) * H * 0.02), mul(ax[1], H * 0.012)))));
        }
        tube(g, F, ring, ring.map((_, i) => [i, H * 0.006, H * 0.006]), { seg: 5, ref: ax[1], startCap: 'pole', endCap: 'pole', cav: () => 0.2 });
      }
    }
    if (style === 'locks' || style === 'long' || (style === 'bun' && S.fem && o.locks !== false)) {
      // locks falling from behind the ears onto the shoulders
      for (const s of [-1, 1]) {
        const n = style === 'bun' ? 1 : 2;
        for (let i = 0; i < n; i++) {
          const top = add(C, mv(M, [s * rx * 0.85 * H, -ry * 0.3 * H, -rz * (0.35 + 0.3 * i) * H]));
          const sh = S.spine([S.pivot[0] + s * (0.05 + 0.012 * i) * H, H * (0.8 - 0.02 * i), H * (0.03 - 0.035 * i)]);
          const mid = add(lerpP(top, sh, 0.5), [s * H * 0.006, 0, H * 0.008]);
          const end = add(sh, [s * H * 0.004, -H * (style === 'bun' ? 0.03 : 0.05), H * 0.012]);
          // a twisted ringlet (a smooth tube reads as a rope): a two-lobed section turning along the lock
          const r0 = H * 0.0075;
          const st = [];
          const nS = R.r >= 3 ? 12 : 4;
          for (let q = 0; q <= nS; q++) {
            const u = (3 * q) / nS;
            const taper = q === nS ? 0.45 : 1 - 0.25 * (u / 3);
            st.push([u, r0 * taper * 1.1, r0 * taper * 0.85, 0, null, R.r >= 3 ? { n: 2, a: 0.3, ph: u * 2.4 + i } : { n: 4, a: 0.15 }]);
          }
          tube(g, F, [top, mid, sh, end], st, { seg: 6, ref: mv(M, [0, 0, 1]), startCap: 'pole', endCap: true, capRings: 1, cav: () => 0.25 });
        }
      }
    }
  }
  if (o.beard) {
    // the beard: curls on the cheeks and jaw, and for 'long' a mass hanging from the chin
    shell((th, Y) => {
      const b = beardAt(th, Y, true);
      return b > 0 ? b : -0.06;
    }, -Math.PI / 2, 0.25);
    if (o.beard === 'long') {
      const chin = add(C, mv(M, [0, -ry * 1.02 * H, rz * 0.62 * H]));
      const p1 = add(chin, mv(M, [0, -H * 0.03, H * 0.006]));
      const p2 = add(chin, mv(M, [0, -H * 0.065, -H * 0.004]));
      const r0 = H * 0.032;
      tube(g, F, [add(chin, mv(M, [0, H * 0.02, -H * 0.02])), chin, p1, p2], [[0, r0 * 0.9, r0 * 0.5], [1, r0, r0 * 0.55, 0, null, { n: 7, a: 0.12 }], [2, r0 * 0.8, r0 * 0.45, 0, null, { n: 7, a: 0.14 }], [3, r0 * 0.3, r0 * 0.2]], { seg: R.r >= 3 ? 12 : 8, ref: mv(M, [0, 0, 1]), startCap: 'pole', endCap: 'pole', cav: () => 0.25 });
    }
  }
}

function lerpP(a, b, t) {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

/**
 * Headdress: 'diadem' | 'wreath' | 'feathers' | 'helmet' | 'crown' | 'veil' | 'cap'. Resolution 1 draws a cheap
 * silhouette (helmet, crown), 2 and 3 the carved one.
 */
export function headdress(g, F, S, R, type, o = {}) {
  const H = S.H;
  const [rx, ry, rz] = headDims(S);
  const C = S.headC, M = S.Rh;
  const P = (x, y, z) => add(C, mv(M, [x * H, y * H, z * H]));
  const lift = o.hair && o.hair !== 'short' && o.hair !== 'bald' ? 1.12 : 1.04;
  if (type === 'helmet') {
    // a classical helmet: a bowl over the skull, a brim at the brow, a crest from front to back
    const U = R.r >= 2 ? R.k(16) : R.r === 1 ? 7 : 6, V = R.r >= 2 ? 7 : R.r === 1 ? 3 : 2;
    const rows = [];
    for (let i = 0; i <= V; i++) {
      const ph = -0.32 + ((Math.PI / 2 + 0.32) * i) / V;
      const row = [];
      for (let j = 0; j < U; j++) {
        const a = (j / U) * TAU;
        const cp = Math.cos(ph);
        const low = Math.cos(a) > 0 ? 0.0 : -0.25;
        const yy = Math.max(Math.sin(ph), low);
        row.push(P(rx * 1.12 * cp * Math.sin(a), ry * 1.06 * yy + ry * 0.12, rz * 1.12 * cp * Math.cos(a) * (Math.cos(a) < 0 ? 1.08 : 1)));
      }
      if (i === V) for (let j = 1; j < U; j++) row[j] = row[0];
      rows.push(row);
    }
    grid(g, F, rows, { closed: true });
    // the crest (at the mid level the bowl alone)
    if (R.r <= 0) return;
    const crest = [];
    const n = R.r >= 2 ? 8 : R.r === 1 ? 4 : 3;
    for (let i = 0; i <= n; i++) {
      const a = -0.35 + (i / n) * (Math.PI + 0.5);
      crest.push(P(0, ry * 1.12 * Math.sin(Math.min(a, Math.PI - 0.2)) * 0.95 + ry * 0.35, rz * 1.15 * Math.cos(a)));
    }
    tube(g, F, crest, crest.map((_, i) => [i, H * 0.006, H * (0.018 - 0.006 * Math.abs(i / n - 0.4)), 0]), { seg: 5, ref: mv(M, [0, 1, 0]), startCap: true, endCap: true, capRings: R.r >= 1 ? 1 : 0 });
    return;
  }
  if (R.r <= 1) {
    if (type === 'crown') {
      const ring = [];
      for (let j = 0; j < 7; j++) {
        const a = (j / 7) * TAU;
        ring.push([P(rx * 1.05 * Math.sin(a), ry * 0.45, rz * 1.05 * Math.cos(a)), P(rx * 1.1 * Math.sin(a), ry * 0.85, rz * 1.1 * Math.cos(a))]);
      }
      grid(g, F, [ring.map((r) => r[0]), ring.map((r) => r[1])], { closed: true });
    }
    return;
  }
  if (type === 'diadem' || type === 'crown') {
    // a band round the hair, rising to a point (a crown: all round, with points)
    const n = R.r >= 3 ? 24 : 14;
    const pts = [];
    const crown = type === 'crown';
    for (let j = 0; j <= n; j++) {
      const a = crown ? (j / n) * TAU : -1.9 + (j / n) * 3.8;
      const peak = crown ? 0.5 + 0.5 * Math.cos(a * 6) : Math.exp(-((a / 0.4) ** 2));
      pts.push([a, peak]);
    }
    const ringAt = (h, out) => pts.map(([a, pk]) => P(rx * lift * out * Math.sin(a), ry * (0.38 + h * (crown ? 0.45 : 0.35) * (crown ? 0.4 + 0.6 * pk : 0.3 + 0.7 * pk)), rz * lift * out * Math.cos(a)));
    const rows = [ringAt(0, 1.0), ringAt(0.15, 1.03), ringAt(1, 1.02), ringAt(1, 0.97), ringAt(0, 0.97)];
    if (crown) {
      for (const r of rows) r.pop();
      grid(g, F, rows, { closed: true });
    } else grid(g, F, rows, { closed: false });
    return;
  }
  if (type === 'wreath') {
    // a laurel wreath: two branches from the nape that meet over the brow, their leaves in pairs pointing forward
    const hi = R.r >= 3;
    const at = (a, out = 1.03) => P(rx * lift * out * Math.sin(a), ry * (0.32 + 0.12 * Math.cos(a)), rz * lift * out * Math.cos(a));
    const n = hi ? 18 : 12;
    const ring = [];
    for (let j = 0; j <= n; j++) ring.push(at((j / n) * TAU, 1.015));
    tube(g, F, ring, ring.map((_, i) => [i, H * 0.0045, H * 0.0045]), { seg: 3, ref: mv(M, [0, 1, 0]), cav: () => 0.45 });
    const nL = hi ? 9 : 6;
    const up = mv(M, [0, 1, 0]);
    for (const sg of [-1, 1]) {
      for (let k = 0; k < nL; k++) {
        const a = sg * (Math.PI - 0.12 - ((k + 0.3) / nL) * (Math.PI - 0.2));
        const p0 = at(a), p1 = at(a - sg * 0.2);
        const t = norm(sub(p1, p0));
        const out = norm(cross(t, up));
        const nrm = dot(out, sub(p0, C)) < 0 ? mul(out, -1) : out;
        for (const v of hi ? [-1, 1] : [k % 2 ? 1 : -1]) {
          const d = norm(madd(t, up, v * 0.5));
          flatLeaf(g, F, madd(madd(p0, up, v * H * 0.002), nrm, H * 0.002), d, norm(cross(nrm, d)), nrm, H * (hi ? 0.036 : 0.042), H * (hi ? 0.015 : 0.018));
        }
      }
    }
    return;
  }
  if (type === 'feathers') {
    // ostrich plumes rising from a jewel over the brow: each a soft blade with a quill down its middle that curls
    // over outwards and droops at its tip (straight flat blades read as a crown of rays)
    const hi = R.r >= 3;
    const base = P(0, ry * 0.93, rz * 0.4);
    blob(g, F, base, [H * 0.008, H * 0.008, H * 0.006], { seg: 6, rings: 3, cav: 0.3 });
    const n = hi ? 5 : 3;
    const front = mv(M, [0, 0, 1]);
    for (let i = 0; i < n; i++) {
      const s = n > 1 ? i / (n - 1) - 0.5 : 0;
      const dir = norm(mv(M, [s * 0.75, 1, -0.1 + Math.abs(s) * 0.15]));
      const cd = norm(mv(M, [s * 1.6, 0.1, -0.75 + Math.abs(s) * 0.9]));
      const L = H * (0.085 - 0.022 * Math.abs(s) * 2) ;
      const p1 = madd(base, dir, L * 0.3);
      const p2 = madd(madd(p1, dir, L * 0.32), cd, L * 0.07);
      const p3 = madd(madd(p2, dir, L * 0.24), cd, L * 0.2);
      const p4 = madd(madd(p3, dir, L * 0.05), cd, L * 0.24);
      const p5 = madd(madd(p4, dir, -L * 0.16), cd, L * 0.12);
      const w = H * 0.0125;
      const lob = { n: 2, a: 0.22 };
      const st = hi
        ? [[0, w * 0.2, w * 0.16], [1, w * 0.85, w * 0.26, 0, null, lob], [2, w * 1.1, w * 0.3, 0, null, lob], [3, w * 1.05, w * 0.3, 0, null, lob], [4, w * 0.8, w * 0.28, 0, null, lob], [5, w * 0.3, w * 0.2]]
        : [[0, w * 0.2, w * 0.16], [1, w * 0.9, w * 0.28], [2, w * 1.1, w * 0.3], [3, w * 1.05, w * 0.3], [4, w * 0.8, w * 0.28], [5, w * 0.3, w * 0.2]];
      tube(g, F, [base, p1, p2, p3, p4, p5], st, { seg: hi ? 8 : 5, ref: perp(front, dir), endCap: 'pole', startCap: 'pole', cav: (u, an) => 0.12 + 0.5 * Math.pow(Math.abs(Math.cos(an)), 3) });
    }
    return;
  }
  if (type === 'veil' || type === 'cap') {
    // a veil drawn over the head: it covers the crown from the hairline back, frames the face and falls onto the
    // shoulders and the back in soft folds; a cap (a kerchief, a Phrygian cap) stops at the nape. A thin shell
    // with an inside, so that it shows from the front too
    const cap = type === 'cap';
    const hi = R.r >= 3;
    const U = hi ? 20 : 12, V = hi ? 10 : 6;
    const yEnd = -ry * 2.5;
    const th = 0.07;
    const t1 = cap ? 1 : 0.55;
    const phi1 = (cap ? 92 : 100) * DEG;
    const y1 = ry * 1.14 * Math.cos(phi1);
    const rows = [], cav = [];
    for (let i = 0; i <= V; i++) {
      const t = i / V;
      // down over the head as a dome, then away from it onto the shoulders
      const phi = Math.min(1, t / t1) * phi1;
      const hang = cap ? 0 : smooth(t1, 1, t);
      const y = t <= t1 ? ry * 1.14 * Math.cos(phi) : mix(y1, yEnd, (t - t1) / (1 - t1));
      const dome = Math.sin(phi);
      // the edge beside the face: closed over the brow, opening in front of the ears, wider on the shoulders
      // (a round arch over the brow: the opening widens fast at its top, or it is a pointed slit)
      const eA = clamp((phi / phi1 - 0.3) / 0.32, 0, 1);
      const aE = (cap ? 1.0 : 1.05) * Math.sqrt(eA) * (1.5 - 0.5 * eA) - 0.3 * hang * eA;
      const front = [], back = [], cf = [];
      for (let j = 0; j <= U; j++) {
        const a = aE + (j / U) * (TAU - 2 * aE);
        const wave = Math.sin(a * 7 + 1);
        const fold = 1 + (cap ? 0.015 : 0.08) * wave * smooth(0.4, 0.9, t);
        const out = (dome * 1.15 + hang * 0.72) * fold;
        const zb = -hang * rz * 0.5;
        const q = (k) => P(rx * out * k * Math.sin(a), y, rz * out * k * Math.cos(a) * (Math.cos(a) < 0 ? 1.06 : 1) + zb);
        front.push(q(1));
        back.push(q(1 - th));
        cf.push(0.12 + 0.35 * Math.max(0, -wave) * smooth(0.4, 0.9, t));
      }
      const row = front.slice(), cr = cf.slice();
      // (where the veil is closed over the crown its two faces meet in a seam on the brow: no shade there)
      const inShade = mix(0.12, 0.9, smooth(0, 0.35, eA));
      for (let j = U; j >= 0; j--) {
        row.push(back[j]);
        cr.push(inShade);
      }
      if (i === 0) for (let j = 1; j < row.length; j++) row[j] = row[0];
      rows.push(row);
      cav.push(cr);
    }
    grid(g, F, rows, { closed: true, cav, flip: true });
  }
}

/** A flat pointed leaf lying on a surface: from `a` along `d` (length `l`), `w` wide across `x`, raised along `n`. */
function flatLeaf(g, F, a, d, x, n, l, w, cv = 0.12) {
  const e = madd(a, d, l);
  const m = madd(madd(a, d, l * 0.45), n, w * 0.32);
  const L = madd(madd(a, d, l * 0.42), x, -w * 0.5), Rt = madd(madd(a, d, l * 0.42), x, w * 0.5);
  grid(g, F, [[a, a, a], [L, m, Rt], [e, e, e]], { closed: false, cav: [[0.5, 0.5, 0.5], [cv + 0.3, cv, cv + 0.3], [cv, cv, cv]], flip: dot(cross(x, d), n) < 0 });
}
