/**
 * A horse in clay, built from what a photograph shows: the outline of the trunk and the neck, the joints of the legs,
 * the line of the face. Anatomy (muscles, tendons, veins, folds of skin) hangs on those points, so four horses in four
 * poses differ the way the originals do and not by a set of angles.
 *
 * Sizes in the code are metres of a real stallion 1.6 m at the withers, multiplied by `s`.
 */
import { V, M3, sphere, ellipsoid, cone, tube, union, add, carve, intersect, plane, spline, displace, box, torus, move } from './sdf.js';
import { loft, station, vein, wrinkles, bone, snap, lock, tress, fan, strap, furrow } from './clay.js';

/** The front side of a limb bone that swings in the plane of the horse: (0, -1, 0) -> (0, 0, 1). */
export const dorsal = (a, b) => { const d = V.norm(V.sub(b, a)); return V.norm([0, d[2], -d[1]]); };

const cord = (pts, n = 10) => tube(spline(pts, n));

/* ------------------------------------------------------------------------------------------------ hoof */

/**
 * @param {number[]} F centre of the fetlock @param {number[]} P centre of the coronet
 * @param {{ground?: boolean, shod?: boolean, turn?: number}} o on the ground the sole is level at y = 0
 */
export function hoof(F, P, s, o = {}) {
  const d = V.norm(V.sub(P, F));
  let toe, n; // n: out of the sole
  if (o.ground) {
    toe = V.norm([d[0], 0, d[2]]);
    if (o.toe) toe = V.norm(o.toe);
    n = [0, -1, 0];
  } else {
    const dd = dorsal(F, P);
    toe = V.norm(V.add(V.mul(d, 0.643), V.mul(dd, 0.766)));
    if (o.tilt) toe = V.norm(V.mad(toe, d, o.tilt));
    n = V.norm(V.mad(d, toe, -V.dot(d, toe)));
  }
  const side = V.cross(toe, n);
  const depth = o.ground ? P[1] : 0.074 * s;
  const W = (x, y, z) => V.add(P, V.add(V.mul(side, x * s), V.add(V.mul(n, y * s), V.mul(toe, z * s))));
  const at = (t) => V.add(P, V.add(V.mul(n, depth * t), V.mul(toe, 0.034 * s * t)));
  const wall = loft([
    { c: at(-0.25), u: toe, rt: 0.043 * s, rb: 0.043 * s, w: 0.045 * s },
    { c: at(0.02), u: toe, rt: 0.052 * s, rb: 0.05 * s, w: 0.054 * s },
    { c: at(0.5), u: toe, rt: 0.057 * s, rb: 0.053 * s, w: 0.06 * s },
    { c: at(1.0), u: toe, rt: 0.063 * s, rb: 0.055 * s, w: 0.067 * s },
    { c: at(1.5), u: toe, rt: 0.069 * s, rb: 0.057 * s, w: 0.074 * s },
  ], { n: 10 });
  const sole = V.mad(P, n, depth);
  let f = intersect(wall, plane(sole, n), 0.006 * s);
  const R = M3.fromAxes(side, V.mul(n, -1), toe);
  f = add(f, [
    [ellipsoid(at(0.0), [0.057 * s, 0.013 * s, 0.056 * s], R), 0.008 * s],                                      // coronet band
    [ellipsoid(W(0.024, 0.03, -0.048), [0.025 * s, 0.03 * s, 0.024 * s], R), 0.012 * s],                         // bulbs of the heel
    [ellipsoid(W(-0.024, 0.03, -0.048), [0.025 * s, 0.03 * s, 0.024 * s], R), 0.012 * s],
  ]);
  if (!o.ground) {
    const mid = V.mad(sole, toe, 0.036 * s);
    f = carve(f, [[ellipsoid(V.mad(mid, n, 0.012 * s), [0.05 * s, 0.022 * s, 0.05 * s], R), 0.006 * s]]);
    f = add(f, [[cone(V.mad(V.mad(mid, toe, -0.05 * s), n, -0.002 * s), V.mad(V.mad(mid, toe, 0.022 * s), n, -0.006 * s), 0.014 * s, 0.006 * s), 0.004 * s]]); // the frog
  }
  if (o.shod) {
    const pts = [];
    const c = V.mad(sole, toe, 0.034 * s);
    for (let i = 0; i <= 14; i++) {
      const a = (i / 14 * 290 - 145) * Math.PI / 180;
      pts.push([...V.add(c, V.add(V.mul(side, Math.sin(a) * 0.057 * s), V.add(V.mul(toe, Math.cos(a) * 0.056 * s), V.mul(n, (o.ground ? -0.006 : 0.003) * s)))), 0.0125 * s]);
    }
    f = add(f, [[tube(pts, { flat: 0.55, up: n }), 0.001]]);
    // the turned-down heels of the shoe (calkins), and the clenched nails in a row round the wall
    if (!o.ground) for (const p of [pts[0], pts[14]]) f = add(f, [[cone(V.mad(p, n, -0.004 * s), V.mad(p, n, 0.02 * s), 0.0125 * s, 0.0105 * s), 0.003 * s]]);
    const nails = [];
    for (let i = 0; i < 7; i++) {
      const a = (i / 6 * 150 - 75) * Math.PI / 180, dir = V.add(V.mul(side, Math.sin(a)), V.mul(toe, Math.cos(a)));
      let p = V.mad(V.mad(sole, n, -0.024 * s), dir, 0.1 * s);
      p = V.mad(p, toe, 0.012 * s);
      for (let k = 0; k < 5; k++) p = V.mad(p, dir, -wall(p[0], p[1], p[2]));
      nails.push([sphere(p, 0.0052 * s), 0.002 * s]);
    }
    f = add(f, nails);
  }
  return { field: f, toe, n, sole: V.mad(sole, toe, 0.034 * s), tip: V.mad(sole, toe, 0.097 * s) };
}

/* ------------------------------------------------------------------------------------------------ legs */

/**
 * How stout a limb is against the size of the horse: every section of it grows about the bones, the joints and the hooves stay.
 * Klodt's stallions and the horses of the triumphal chariots are heavy, their hind legs most (measured on photographs against the head).
 */
export const HEFT = { fore: 1.24, hind: 1.34, quarter: 1.12, hoof: 1.1, shank: 1 };
/** A horse without `heft` is built as it always was (the riders' monuments are measured each on its own photographs). */
const LEAN = { fore: 1, hind: 1, quarter: 1, hoof: 1 };

/** From the elbow to the hoof. `j`: E elbow, K knee, F fetlock, P coronet; `sd` +1 = left; `s0` size of the horse, `o.heft.fore` stoutness. */
export function foreleg(j, sd, s0, o = {}) {
  const s = s0 * ((o.heft || LEAN).fore ?? 1);
  const fo = bone(j.E, j.K, dorsal(j.E, j.K)), ca = bone(j.K, j.F, dorsal(j.K, j.F)), pa = bone(j.F, j.P, dorsal(j.F, j.P));
  const out = -sd; // the local x of a bone that runs down points to the horse's right
  const L = fo.len;
  const m = o.muscle ?? 1;
  const e = (t, x, z, r) => ellipsoid(fo.at(t, x * out * s, z * s), [r[0] * s * m, r[1] * L, r[2] * s * m], fo.R);
  const arm = union(0.012 * s,
    cone(fo.at(0.0), fo.at(1.0), 0.06 * s, 0.039 * s),
    e(0.25, 0.006, 0.034, [0.043, 0.33, 0.044]),        // extensor of the cannon: the swell at the front
    e(0.3, 0.036, 0.004, [0.026, 0.36, 0.034]),         // extensors at the outer side
    e(0.22, 0.012, -0.04, [0.046, 0.32, 0.042]),        // flexors behind
    e(0.24, -0.03, -0.014, [0.032, 0.32, 0.046]),
    e(0.12, 0.0, -0.05, [0.04, 0.2, 0.034]),
  );
  const tendons = [
    cord([[...fo.at(0.45, 0.01 * out * s, 0.042 * s), 0.014 * s], [...fo.at(0.75, 0.004 * out * s, 0.034 * s), 0.011 * s], [...fo.at(1.0, 0, 0.042 * s), 0.01 * s]]),
    cord([[...fo.at(0.45, 0.034 * out * s, 0.008 * s), 0.012 * s], [...fo.at(0.8, 0.033 * out * s, 0.006 * s), 0.009 * s], [...fo.at(1.0, 0.04 * out * s, 0.004 * s), 0.01 * s]]),
    cord([[...fo.at(0.5, 0.012 * out * s, -0.044 * s), 0.013 * s], [...fo.at(0.8, 0.012 * out * s, -0.036 * s), 0.01 * s], [...fo.at(0.98, 0.01 * out * s, -0.05 * s), 0.012 * s]]),
    cord([[...fo.at(0.3, -0.05 * out * s, 0.004 * s), 0.012 * s], [...fo.at(0.65, -0.034 * out * s, 0.004 * s), 0.013 * s], [...fo.at(1.0, -0.036 * out * s, 0.006 * s), 0.013 * s]]),
  ];
  // the knee: a square joint with the pisiform bone behind it
  const kn = (x, y, z) => V.add(j.K, V.add(ca.dir([x * out * s, y * s, z * s]), [0, 0, 0]));
  const knee = union(0.014 * s,
    ellipsoid(kn(0, -0.012, 0.008), [0.045 * s, 0.056 * s, 0.043 * s], fo.R),
    ellipsoid(kn(0, 0.03, 0.005), [0.042 * s, 0.046 * s, 0.04 * s], ca.R),
    box(kn(0, 0.006, 0.03), [0.034 * s, 0.03 * s, 0.018 * s], 0.012 * s, ca.R),
    ellipsoid(kn(0.004, 0.0, -0.05), [0.017 * s, 0.03 * s, 0.024 * s], ca.R),
    sphere(kn(0.042, -0.02, 0.0), 0.017 * s), sphere(kn(-0.042, -0.02, 0.0), 0.018 * s),
    sphere(kn(0.038, 0.034, 0.004), 0.015 * s), sphere(kn(-0.038, 0.034, 0.004), 0.016 * s),
  );
  return { fo, ca, pa, field: add(arm, [...tendons.map((t) => [t, 0.012 * s]), [knee, 0.02 * s], [cannonAndFoot(j, ca, pa, out, s, 1), 0.018 * s]]) };
}

/** Cannon bone, tendons, fetlock and pastern; `g` = girth (the hind cannon is a little stouter). */
function cannonAndFoot(j, ca, pa, out, s, g) {
  const c = (t, x = 0, z = 0) => ca.at(t, x * out * s, z * s);
  const cannon = union(0.006 * s,
    cone(c(0.0, 0, 0.004), c(1.0, 0, 0.002), 0.037 * s * g, 0.034 * s * g),
    cord([[...c(0.02, 0, -0.042), 0.02 * s], [...c(0.45, 0, -0.041), 0.0165 * s], [...c(0.95, 0, -0.04), 0.02 * s]]),                 // flexor tendons
    cord([[...c(0.08, 0.012, -0.022), 0.011 * s], [...c(0.5, 0.013, -0.02), 0.009 * s], [...c(0.9, 0.022, -0.026), 0.012 * s]]),     // suspensory
    cord([[...c(0.08, -0.012, -0.022), 0.011 * s], [...c(0.5, -0.013, -0.02), 0.009 * s], [...c(0.9, -0.022, -0.026), 0.012 * s]]),
    cord([[...c(0.0, 0.004, 0.034), 0.009 * s], [...c(0.5, 0.004, 0.028), 0.008 * s], [...c(1.0, 0, 0.034), 0.011 * s]]),               // extensor tendon
  );
  const F = (x, y, z) => V.add(j.F, ca.dir([x * out * s, y * s, z * s]));
  const fet = union(0.012 * s,
    ellipsoid(F(0, 0, 0.003), [0.041 * s, 0.05 * s, 0.041 * s], ca.R),
    sphere(F(0.021, 0.004, -0.032), 0.023 * s), sphere(F(-0.021, 0.004, -0.032), 0.023 * s),
    ellipsoid(F(0, 0.024, -0.05), [0.014 * s, 0.024 * s, 0.014 * s], ca.R),                                                         // the tuft of the ergot
  );
  const p = (t, x = 0, z = 0) => pa.at(t, x * out * s, z * s);
  const pastern = union(0.01 * s,
    cone(p(0.05), p(1.0), 0.033 * s, 0.038 * s),
    cord([[...p(0.1, 0, -0.026), 0.015 * s], [...p(0.9, 0, -0.024), 0.018 * s]], 4),
    cord([[...p(0.1, 0.022, -0.006), 0.012 * s], [...p(0.8, 0.026, 0.002), 0.012 * s]], 4),
    cord([[...p(0.1, -0.022, -0.006), 0.012 * s], [...p(0.8, -0.026, 0.002), 0.012 * s]], 4),
  );
  return add(cannon, [[fet, 0.02 * s], [pastern, 0.014 * s]]);
}

/** From the stifle to the coronet. `j`: T stifle, C hock, F fetlock, P coronet; `o.heft.hind` stoutness. */
export function hindleg(j, sd, s0, o = {}) {
  const s = s0 * ((o.heft || LEAN).hind ?? 1);
  const ga = bone(j.T, j.C, dorsal(j.T, j.C)), ca = bone(j.C, j.F, dorsal(j.C, j.F)), pa = bone(j.F, j.P, dorsal(j.F, j.P));
  const out = -sd, L = ga.len, m = o.muscle ?? 1;
  // the point of the hock stands back along the cannon
  const back = V.mul(ca.dir([0, 0, 1]), -1), up = V.mul(ca.dir([0, 1, 0]), -1);
  const PH = V.add(j.C, V.add(V.mul(back, 0.062 * s), V.mul(up, 0.058 * s)));
  const e = (t, x, z, r) => ellipsoid(ga.at(t, x * out * s, z * s), [r[0] * s * m, r[1] * L, r[2] * s * m], ga.R);
  const gaskin = union(0.014 * s,
    cone(ga.at(0.0), ga.at(1.0), 0.08 * s, 0.04 * s),
    e(0.28, 0.012, 0.036, [0.042, 0.34, 0.036]),           // the extensors in front
    e(0.3, 0.036, 0.006, [0.03, 0.34, 0.036]),
    e(0.18, 0.014, -0.054, [0.05, 0.36, 0.056]),             // gastrocnemius
    e(0.18, -0.024, -0.044, [0.044, 0.36, 0.056]),
    ...(o.heft ? [
      e(0.06, 0.006, -0.02, [0.074, 0.36, 0.084]),            // the full top of the gaskin, one with the thigh
      e(0.24, 0.03, -0.03, [0.046, 0.4, 0.05]),                // its outer and inner sides: from behind a gaskin is as wide as it is deep
      e(0.22, -0.026, -0.016, [0.042, 0.4, 0.046]),
    ] : []),
    ...(o.heft && o.heft.shank ? [e(0.62, 0.002, -0.022, [0.046, 0.38, 0.066].map((v) => v * o.heft.shank))] : []),   // it stays deep down to the hock: as deep as the youth's calf is wide
  );
  const achilles = cord([[...ga.at(0.3, 0.002 * out * s, -0.07 * s), 0.024 * s], [...ga.at(0.62, 0, -0.068 * s), 0.0125 * s], [...V.lerp(ga.at(0.85, 0, -0.07 * s), PH, 0.4), 0.0125 * s], [...PH, 0.018 * s]], 12);
  const C = (x, y, z) => V.add(j.C, ca.dir([x * out * s, y * s, z * s]));
  const hock = union(0.014 * s,
    ellipsoid(C(0, 0, 0.004), [0.046 * s, 0.056 * s, 0.05 * s], ca.R),
    cone(C(0, 0.01, -0.02), PH, 0.03 * s, 0.023 * s),
    sphere(PH, 0.026 * s),
    ellipsoid(C(-0.026, -0.022, 0.012), [0.026 * s, 0.03 * s, 0.03 * s], ca.R),       // inner ankle
    ellipsoid(C(0.028, -0.024, 0.006), [0.022 * s, 0.026 * s, 0.026 * s], ca.R),
    ellipsoid(C(0, 0.045, -0.004), [0.04 * s, 0.035 * s, 0.042 * s], ca.R),
    cord([[...PH, 0.016 * s], [...C(0, 0.05, -0.045), 0.017 * s], [...C(0, 0.1, -0.04), 0.015 * s]], 6),
  );
  let f = add(gaskin, [
    [achilles, 0.016 * s],
    [ellipsoid(V.lerp(ga.at(0.62, 0, -0.03 * s), PH, 0.2), [(o.heft ? 0.021 : 0.011) * s, L * 0.36, 0.034 * s], ga.R), (o.heft ? 0.024 : 0.02) * s],   // the web of skin between shin and tendon
    [cord([[...ga.at(0.5, 0.012 * out * s, 0.036 * s), 0.013 * s], [...ga.at(0.85, 0.004 * out * s, 0.036 * s), 0.011 * s], [...C(0, 0.0, 0.045), 0.011 * s], [...C(0, 0.08, 0.034), 0.009 * s]]), 0.014 * s],
    [cord([[...ga.at(0.35, 0.05 * out * s, -0.004 * s), 0.013 * s], [...ga.at(0.75, 0.036 * out * s, -0.004 * s), 0.01 * s], [...C(0.036, -0.02, 0.0), 0.012 * s]]), 0.016 * s],
    [cord([[...ga.at(0.2, -0.046 * out * s, 0.012 * s), 0.018 * s], [...ga.at(0.6, -0.034 * out * s, 0.01 * s), 0.02 * s], [...C(-0.034, -0.03, 0.012), 0.018 * s]]), 0.016 * s],  // the bare inner side of the shin bone
    [hock, 0.02 * s],
    [cannonAndFoot(j, ca, pa, out, s, 1.08), 0.018 * s],
  ]);
  // the hollow between the shin and the tendon
  f = carve(f, [1, -1].map((q) => [ellipsoid(ga.at(0.78, 0.042 * q * s, -0.036 * s), o.heft ? [0.011 * s, 0.16 * L, 0.017 * s] : [0.016 * s, 0.17 * L, 0.02 * s], ga.R), (o.heft ? 0.022 : 0.016) * s]));
  return { ga, ca, pa, PH, field: f };
}

/* ------------------------------------------------------------------------------------------------ head */

/**
 * The head, posed. Local frame: origin at the poll, z down the face, y out of the forehead, x to the horse's left;
 * metres of a head 0.6 m long.
 * @param {{poll: number[], muzzle: number[], roll?: number, face?: number[], open?: number, ears?: {L: number[], R: number[]}, flare?: number}} o
 */
export function horseHead(o, s0) {
  const z = V.norm(V.sub(o.muzzle, o.poll)), s = V.dist(o.poll, o.muzzle) / 0.6;
  let y = o.face ? V.norm(V.mad(o.face, z, -V.dot(o.face, z))) : null;
  let x = y ? V.cross(y, z) : V.norm([z[2], 0, -z[0]]);
  if (!y) y = V.cross(z, x);
  if (o.roll) {
    const a = o.roll * Math.PI / 180, x1 = V.add(V.mul(x, Math.cos(a)), V.mul(y, Math.sin(a)));
    y = V.cross(z, x1); x = x1;
  }
  const R = M3.fromAxes(x, y, z);
  const W = (p) => V.add(o.poll, M3.apply(R, V.mul(p, s)));
  const flare = o.flare ?? 1, open = (o.open ?? 12) * Math.PI / 180;
  const both = (fn) => [fn(1), fn(-1)];
  const q = (pz, top, bot, w, mid = 0.42) => station([0, top, pz], [0, bot, pz], w, mid);
  // skull and upper jaw
  let f = loft([
    q(-0.03, 0.012, -0.12, 0.05), q(0.05, 0.03, -0.17, 0.074), q(0.13, 0.034, -0.175, 0.084), q(0.21, 0.024, -0.15, 0.083),
    q(0.3, 0.008, -0.142, 0.066), q(0.4, -0.004, -0.136, 0.056), q(0.49, -0.009, -0.13, 0.054), q(0.55, -0.013, -0.131, 0.057), q(0.585, -0.026, -0.128, 0.051), q(0.602, -0.046, -0.118, 0.038),
  ], { n: 32, cap: 0.5 });
  // a cord laid on the bone under it: its ends sink into the surface, so nothing sticks out
  const on = (base, pts, sink = 0.45, n = 12) => cord(pts.map(([x, y, z, r], i) => { const e = i === 0 || i === pts.length - 1; return [...snap(base, [x, y, z], -(e ? 0.95 : sink) * r), r]; }), n);
  const skull = f;
  f = add(f, [
    [cord([[0, 0.012, 0.16, 0.024], [0, 0.0, 0.28, 0.021], [0, -0.012, 0.42, 0.017], [0, -0.022, 0.52, 0.012]]), 0.016],                        // nasal bones
    ...both((d) => [cord([[0.03 * d, 0.008, 0.25, 0.012], [0.028 * d, -0.008, 0.38, 0.01], [0.022 * d, -0.02, 0.48, 0.008]]), 0.016]),
    ...both((d) => [on(skull, [[0.026 * d, 0.03, 0.05, 0.014], [0.05 * d, 0.03, 0.12, 0.012], [0.074 * d, 0.012, 0.19, 0.014]], 0.5), 0.024]),           // the frontal crest
    ...both((d) => [ellipsoid([0.045 * d, -0.105, 0.12], [0.034, 0.088, 0.1], M3.rotZ(4 * d)), 0.03]),                                         // masseter
    ...both((d) => [cord([[0.082 * d, -0.06, 0.2, 0.013], [0.075 * d, -0.074, 0.27, 0.012], [0.062 * d, -0.076, 0.34, 0.009], [0.052 * d, -0.078, 0.39, 0.006]]), 0.018]), // facial crest
    ...both((d) => [on(skull, [[0.078 * d, -0.03, 0.08, 0.012], [0.087 * d, -0.034, 0.145, 0.013], [0.086 * d, -0.024, 0.21, 0.013]], 0.3), 0.02]),      // the arch behind the eye
    ...both((d) => [sphere([0.066 * d, -0.06, 0.065], 0.03), 0.03]),                                                                          // joint of the jaw
  ]);
  f = carve(f, [
    ...both((d) => [ellipsoid([0.074 * d, 0.01, 0.155], [0.019, 0.018, 0.028]), 0.022]),                                                       // the hollow over the eye
    ...both((d) => [ellipsoid([0.083 * d, -0.03, 0.24], [0.018, 0.022, 0.03]), 0.014]),                                                     // socket
    ...both((d) => [ellipsoid([0.066 * d, -0.045, 0.32], [0.014, 0.02, 0.055]), 0.026]),                                                       // the plane between nose and crest
    ...both((d) => [ellipsoid([0.062 * d, -0.108, 0.3], [0.016, 0.016, 0.06]), 0.026]),                                                        // under the crest
  ]);
  // eyes: ball, lids, the raised brow and the wrinkle over it
  const orbit = f;
  for (const d of [1, -1]) {
    const E = [0.0725 * d, -0.03, 0.24];
    const lid = (sg, h, r) => intersect(sphere(E, r), plane(V.mad(E, [0, sg, 0], h), V.norm([0.3 * d, -sg, 0])));
    f = add(f, [
      [sphere(E, 0.0265), 0.003],
      [lid(1, 0.0095, 0.0308), 0.006],
      [lid(-1, 0.0125, 0.0298), 0.006],
      [on(orbit, [[0.076 * d, -0.022, 0.186, 0.008], [0.082 * d, -0.002, 0.212, 0.0095], [0.08 * d, 0.001, 0.24, 0.0095], [0.07 * d, -0.01, 0.272, 0.008], [0.066 * d, -0.026, 0.295, 0.006]], 0.1, 10), 0.012],
      [on(orbit, [[0.07 * d, 0.004, 0.19, 0.005], [0.074 * d, 0.014, 0.215, 0.006], [0.068 * d, 0.014, 0.245, 0.006], [0.06 * d, 0.004, 0.275, 0.005]], 0.3, 10), 0.01],
      [on(orbit, [[0.08 * d, -0.05, 0.2, 0.005], [0.083 * d, -0.063, 0.232, 0.006], [0.074 * d, -0.06, 0.27, 0.0055], [0.066 * d, -0.046, 0.3, 0.004]], 0.15, 10), 0.01],
    ]);
  }
  // upper lip and nostrils
  f = add(f, [
    [ellipsoid([0, -0.092, 0.566], [0.05, 0.049, 0.05]), 0.03],
    [ellipsoid([0, -0.13, 0.572], [0.042, 0.013, 0.034]), 0.008],
    ...both((d) => [ellipsoid([0.039 * d, -0.055, 0.548], [0.028 * flare, 0.038, 0.042]), 0.018]),
  ]);
  // the nostril: a wide comma, open to the front and the side, its point above and near the middle, with a raised rim
  const nost = (d) => {
    const n = V.norm([0.62 * d, 0.22, 0.75]), v = V.norm(V.mad([-0.3 * d, 0.92, -0.3], n, -V.dot([-0.3 * d, 0.92, -0.3], n))), u = V.mul(V.cross(v, n), d), c = [0.043 * d, -0.052, 0.579];
    const at = (a, r, h) => { const cs = Math.cos(a), sn = Math.sin(a), w = 0.027 - 0.006 * cs; return V.add(c, V.add(V.mul(v, (0.03 * cs + 0.001) * r * flare), V.add(V.mul(u, (w * sn - 0.004 * cs) * r * flare), V.mul(n, h)))); };
    const ring = Array.from({ length: 13 }, (_, i) => { const a = i / 12 * Math.PI * 2; return [...at(a, 1, 0.002 * Math.cos(a) - 0.001), 0.0058 + 0.0014 * Math.sin(a) * d]; });
    const X = M3.fromAxes(V.cross(v, n), v, n), pit = union(0.012, ellipsoid(V.mad(V.mad(c, n, 0.004), v, -0.007 * flare), [0.027 * flare, 0.023 * flare, 0.038], X), ellipsoid(V.mad(V.mad(c, n, 0.004), v, 0.012 * flare), [0.016 * flare, 0.019 * flare, 0.032], X));
    return { ring, pit };
  };
  f = carve(f, both((d) => [nost(d).pit, 0.005]));
  f = add(f, both((d) => [cord(nost(d).ring, 14), 0.007]));
  const muzzle = f;
  f = add(f, [
    ...both((d) => [on(muzzle, [[0.026 * d, -0.012, 0.505, 0.0055], [0.042 * d, -0.024, 0.5, 0.0065], [0.055 * d, -0.052, 0.506, 0.007], [0.056 * d, -0.082, 0.512, 0.006], [0.054 * d, -0.1, 0.53, 0.004]], 0.2, 10), 0.01]),       // folds of skin behind the nostril
    ...both((d) => [on(muzzle, [[0.032 * d, -0.01, 0.47, 0.005], [0.046 * d, -0.03, 0.466, 0.0062], [0.055 * d, -0.058, 0.473, 0.0065], [0.055 * d, -0.085, 0.484, 0.005]], 0.25, 10), 0.01]),
    ...both((d) => [on(muzzle, [[0.05 * d, -0.1, 0.545, 0.004], [0.056 * d, -0.098, 0.5, 0.006], [0.056 * d, -0.1, 0.45, 0.0065], [0.06 * d, -0.092, 0.4, 0.005]], 0.25, 10), 0.012]),
  ]);
  // lower jaw, turned about its joint
  const J = [0, -0.055, 0.07];
  const RJ = M3.rotX(open * 180 / Math.PI);
  const jaw = (p) => V.add(J, M3.apply(RJ, V.sub(p, J)));
  const jr = (pts) => pts.map((p) => [...jaw(p), p[3]]);
  const half = M3.rotX(open * 90 / Math.PI), jh = (p) => V.add(J, M3.apply(half, V.sub(p, J)));
  f = add(f, [
    // the cheek plates: a round edge at the throat, flat outside
    ...both((d) => [ellipsoid(jaw([0.036 * d, -0.13, 0.12]), [0.033, 0.1, 0.1], M3.mul(RJ, M3.rotZ(5 * d))), 0.026]),
    ...both((d) => [cord(jr([[0.044 * d, -0.13, 0.036, 0.014], [0.046 * d, -0.195, 0.08, 0.015], [0.045 * d, -0.222, 0.15, 0.016], [0.04 * d, -0.206, 0.235, 0.019], [0.033 * d, -0.176, 0.33, 0.021], [0.024 * d, -0.15, 0.43, 0.022], [0.013 * d, -0.132, 0.545, 0.022]]), 18), 0.018]),
    [ellipsoid(jh([0, -0.142, 0.33]), [0.05, 0.045 + open * 0.13, 0.115], half), 0.03],
    [ellipsoid(jh([0, -0.155, 0.225]), [0.05, 0.05, 0.075], half), 0.03],                       // the cheeks, behind the corner of the mouth
    [cord(jr([[0, -0.16, 0.3, 0.02], [0, -0.14, 0.42, 0.021], [0, -0.124, 0.53, 0.022]])), 0.02],
    [ellipsoid(jaw([0, -0.14, 0.555]), [0.034, 0.027, 0.038], RJ), 0.012],                                      // chin
    [ellipsoid(jaw([0, -0.114, 0.59]), [0.034, 0.016, 0.028], RJ), 0.008],                                      // lower lip
    ...both((d) => [cord([[0.036 * d, -0.123, 0.55, 0.01], [0.045 * d, -0.122, 0.49, 0.0105], [...jh([0.046 * d, -0.132, 0.43]), 0.014], [...jaw([0.043 * d, -0.128, 0.5]), 0.011], [...jaw([0.03 * d, -0.114, 0.58]), 0.01]], 16), 0.018]),
  ]);
  if (open > 0.05) {
    const tg = M3.rotX(open * 180 / Math.PI * 0.86), tj = (p) => V.add(J, M3.apply(tg, V.sub(p, J)));
    f = add(f, [
      [cord([[...tj([0, -0.116, 0.36]), 0.022], [...tj([0, -0.12, 0.47]), 0.022], [...tj([0.004, -0.121, 0.55]), 0.02], [...tj([0.008, -0.13, 0.588 + (o.tongue ?? 0)]), 0.013]], 10), 0.003],
      ...[-2, -1, 0, 1, 2].map((i) => [box([i * 0.0105, -0.13, 0.59 - Math.abs(i) * 0.005], [0.0052, 0.012, 0.004], 0.002, M3.rotX(20)), 0.001]),
      ...[-2, -1, 0, 1, 2].map((i) => [box(jaw([i * 0.01, -0.098, 0.6 - Math.abs(i) * 0.005]), [0.005, 0.012, 0.004], 0.002, M3.mul(RJ, M3.rotX(-20))), 0.001]),
    ]);
  }
  // veins of the face
  const base = f;
  f = add(f, both((d) => [vein(base, [[0.05 * d, -0.18, 0.2], [0.062 * d, -0.13, 0.27], [0.06 * d, -0.09, 0.325], [0.05 * d, -0.04, 0.36], [0.036 * d, -0.02, 0.4]], 0.0042), 0.004]));
  f = add(f, both((d) => [vein(base, [[0.06 * d, -0.09, 0.325], [0.055 * d, -0.075, 0.4], [0.05 * d, -0.06, 0.46]], 0.0034), 0.004]));
  f = add(f, both((d) => [vein(base, [[0.084 * d, -0.07, 0.24], [0.066 * d, -0.09, 0.3]], 0.0034), 0.004]));
  // ears: a cupped leaf on a round root
  const ears = both((d) => {
    const own = (v) => (o.ears?.world ? [V.dot(v, x), V.dot(v, y), V.dot(v, z)] : v);     // directions given in the frame of the whole group
    const dir = V.norm(own(d > 0 ? o.ears?.L || [0.12, 1, 0.25] : o.ears?.R || [-0.12, 1, 0.25]));
    const face = V.norm(own(d > 0 ? o.ears?.faceL || [0.5, 0, 1] : o.ears?.faceR || [-0.5, 0, 1]));
    const B = [0.055 * d, 0.012, 0.036], RE = M3.alongY(dir, face), L = o.ears?.len ?? 0.145;
    const E = (p) => V.add(B, M3.apply(RE, p));
    const U = M3.apply(RE, [0, 0, 1]), e = (x, h, z, rt, rb, w) => ({ c: E([x * d, L * h, z]), u: U, rt, rb, w });
    const leaf = loft([e(0, 0, 0, 0.021, 0.023, 0.022), e(0.002, 0.25, -0.002, 0.022, 0.025, 0.029), e(0.007, 0.5, -0.002, 0.02, 0.022, 0.032), e(0.007, 0.72, 0.002, 0.015, 0.016, 0.024), e(0.0, 0.89, 0.008, 0.01, 0.01, 0.012), e(-0.012, 1.0, 0.014, 0.0055, 0.0055, 0.0055)], { n: 16 });
    const cup = loft([e(0, 0.12, 0.024, 0.016, 0.01, 0.009), e(0.002, 0.3, 0.021, 0.02, 0.026, 0.021), e(0.007, 0.52, 0.02, 0.02, 0.026, 0.0245), e(0.006, 0.74, 0.02, 0.016, 0.018, 0.016), e(-0.001, 0.92, 0.02, 0.01, 0.008, 0.004)], { n: 14 });
    return [carve(leaf, [[cup, 0.005]]), 0.024];
  });
  f = add(f, ears);
  // out of the local frame
  const field0 = f;
  const place = (field0) => {
  const inv = 1 / s;
  const [a0, a1, a2, a3, a4, a5, a6, a7, a8] = R;
  const [ox, oy, oz] = o.poll;
  const field = (px, py, pz, lim = 1e9) => {
    const qx = (px - ox) * inv, qy = (py - oy) * inv, qz = (pz - oz) * inv;
    return field0(a0 * qx + a3 * qy + a6 * qz, a1 * qx + a4 * qy + a7 * qz, a2 * qx + a5 * qy + a8 * qz, lim * inv) * s;
  };
  const b = field0.b, lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let c = 0; c < 8; c++) {
    const w = W([b[c & 1 ? 3 : 0], b[c & 2 ? 4 : 1], b[c & 4 ? 5 : 2]]);
    for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], w[i]); hi[i] = Math.max(hi[i], w[i]); }
  }
  field.b = [...lo, ...hi];
  field.slack = (field0.slack || 0) * s;
  field.local = field0.local ? (c, r) => { const q = [c[0] - ox, c[1] - oy, c[2] - oz]; return place(field0.local([a0 * q[0] + a3 * q[1] + a6 * q[2], a1 * q[0] + a4 * q[1] + a7 * q[2], a2 * q[0] + a5 * q[1] + a8 * q[2]].map((v) => v * inv), r * inv)); } : null;
  return field;
  };
  const field = place(field0);
  void s0;
  return { field, W, R, s, jaw: (p) => W(jaw(p)), local: field0 };
}

/* ------------------------------------------------------------------------------------------------ whole */

/**
 * @param {object} o
 * @param {number} o.s size against a real horse of 1.6 m
 * @param {{fore?: number, hind?: number, quarter?: number, hoof?: number, shank?: number}} [o.heft] stoutness of the limbs, see HEFT (none: lean; `shank`: the lower half of the gaskin filled out)
 * @param {number} [o.soft] how gently one muscle passes into the next (1 = drawn hard, 1.5 with `heft`)
 * @param {{top: number[], bot: number[], w: number, mid?: number}[]} o.trunk seven sections from the breast to the
 *   buttocks: 0 breast, 1 withers and breastbone, 2 behind the elbow, 3 middle, 4 loins and flank, 5 croup, 6 root of the tail
 * @param {object[]} o.neck five sections from the breast up to the throat, same shape
 * @param {object} o.head see horseHead
 * @param {{L: object, R: object}} o.fore S point of the shoulder, E, K, F, P, ground?
 * @param {{L: object, R: object}} o.hind H hip, T stifle, C hock, F, P, ground?
 */
export function horse(o) {
  const s = o.s, st = (q) => station(q.top, q.bot, q.w * s, q.mid ?? 0.46);
  const trunk = loft(o.trunk.map(st), { n: 40, cap: 0.55 });
  const neck = loft(o.neck.map(st), { n: 32, cap: 0.4 });
  const head = horseHead(o.head, s);
  const legs = {}, bulk = [[neck, 0.1 * s]];
  const T = (t, a, d = 0) => trunk.at(t, -a, d * s), N = (t, a, d = 0) => neck.at(t, a, d * s);
  const chest = o.trunk[0], breast = V.lerp(chest.top, chest.bot, 0.6);
  // ---- the bulk of the limbs, on which the muscles are laid
  for (const side of ['L', 'R']) {
    const sd = side === 'L' ? 1 : -1, f = o.fore[side], h = o.hind[side];
    const fore = foreleg(f, sd, s, o), hind = hindleg(h, sd, s, o);
    const th = bone(h.H, h.T, dorsal(h.H, h.T)), Lt = th.len, ox = -sd;
    const Q = (t, x, z) => th.at(t, x * ox * s, z * s), hq = s * ((o.heft || LEAN).quarter ?? 1);
    const hip = T(4.35, 50 * sd, -0.02), seat = T(5.8, 74 * sd, -0.04);
    legs[side] = { fore, hind, th, Q, hip, seat, sd, out: [sd, 0, 0] };
    bulk.push(
      [sphere(f.S, 0.066 * s), 0.06 * s],
      [cone(f.S, f.E, 0.066 * s, 0.06 * s), 0.06 * s],
      [cone(V.lerp(breast, f.S, 0.25), V.lerp(f.E, f.K, 0.05), 0.06 * s, 0.05 * s), 0.06 * s],
      [ellipsoid(V.add(V.lerp(f.E, T((o.blade ?? 1.15) + 0.6, 40 * sd), 0.36), [0.012 * sd * s, 0, 0]), [0.085 * s, 0.23 * s, 0.125 * s], M3.alongY(V.sub(T((o.blade ?? 1.15) + 0.6, 40 * sd), f.E), [sd, 0, 0]).map((v, i, m) => [m[2], m[1], -m[0], m[5], m[4], -m[3], m[8], m[7], -m[6]][i])), 0.07 * s],   // the mass of the triceps
      [ellipsoid(fore.fo.at(0.1, 0, 0), [0.066 * s, 0.13 * s, 0.085 * s], fore.fo.R), 0.05 * s],
      [ellipsoid(Q(0.4, o.heft ? 0.008 : 0, 0.03), [0.085 * hq, Lt * 0.62, 0.12 * hq], th.R), 0.06 * s],
      [ellipsoid(Q(0.42, o.heft ? -0.004 : -0.012, -0.07), [(o.heft ? 0.085 : 0.08) * hq, Lt * (o.heft ? 0.62 : 0.6), 0.12 * hq], th.R), 0.06 * s],
      [cone(V.mad(seat, [0, 0, 1], 0.03 * s), hind.ga.at(0.12, 0, -0.025 * s), 0.1 * hq, (o.heft ? 0.066 : 0.055) * hq), 0.06 * s],
      [cone(V.lerp(seat, h.T, 0.45), hind.ga.at(0.42, 0, -0.045 * s), 0.1 * hq, (o.heft ? 0.056 : 0.05) * hq), 0.05 * s],                              // the breech down to the shin
      ...(o.heft ? [[ellipsoid(V.add(V.lerp(seat, hind.ga.at(0.12, 0, -0.025 * s), 0.42), V.mul(th.dir([0, 0, -1]), 0.03 * hq)), [0.088 * hq, 0.17 * hq, 0.092 * hq], th.R), 0.06 * s]] : []),   // the round of the ham
      [sphere(h.T, 0.062 * s), 0.03 * s],
    );
  }
  let base = add(trunk, bulk);
  // ---- muscles
  const soft = o.soft ?? (o.heft ? 1.5 : 1), on = (pts, sink, k) => [strap(base, pts, sink + (1 - sink) * 0.36 * (soft - 1)), k * s * soft];      // `soft`: how gently one muscle passes into the next (1 = drawn hard)
  const by = (a, b) => (o.heft ? b : a);
  const R = (p, r) => [...p, r * s];
  const mus = [], cuts = [];
  for (const side of ['L', 'R']) {
    const { fore, hind, Q, hip, seat, sd } = legs[side], f = o.fore[side], h = o.hind[side];
    const bl = o.blade ?? 1.15;
    const Wf = T(bl, 24 * sd), Wm = T(bl + 0.35, 30 * sd), Wr = T(bl + 0.75, 38 * sd);
    const side3 = [sd * 0.4 * s, 0, 0], O = (p, d = 0.3) => V.add(p, [sd * d * s, 0, 0]);    // outside the body, to be laid on it
    void side3;
    const sh = (t, w) => O(V.lerp(f.S, V.lerp(Wf, Wr, w), t), 0.12);
    mus.push(
      on([R(sh(0.02, 0.0), 0.03), R(sh(0.35, 0.0), 0.05), R(sh(0.65, 0.02), 0.052), R(sh(0.95, 0.05), 0.03)], 0.8, 0.05),       // supraspinatus
      on([R(sh(0.05, 0.4), 0.03), R(sh(0.35, 0.42), 0.055), R(sh(0.65, 0.42), 0.056), R(sh(0.95, 0.42), 0.03)], 0.8, 0.05),    // infraspinatus
      on([R(O(f.E, 0.12), 0.05), R(O(V.lerp(f.E, Wr, 0.35), 0.12), 0.088), R(O(V.lerp(f.E, Wr, 0.66), 0.12), 0.075), R(O(V.lerp(f.E, Wr, 0.95), 0.12), 0.035)], 0.76, 0.045),  // triceps, long head
      on([R(O(f.E, 0.12), 0.05), R(O(V.lerp(f.E, sh(0.3, 0.5), 0.5), 0.12), 0.07), R(sh(0.32, 0.5), 0.034)], 0.62, 0.036),       // triceps, outer head
      on([R(O(V.lerp(f.S, f.E, 0.05), 0.12), 0.045), R(O(V.lerp(f.S, f.E, 0.55), 0.12), 0.052), R(O(V.lerp(f.E, f.K, 0.08), 0.12), 0.042)], 0.6, 0.036),   // the arm
    );
    // breast: two rolls on each side of the breastbone
    const br = (t, y, r) => R(V.add(V.lerp(breast, f.S, t), [0, y * s, 0.12 * s]), r);
    mus.push(on([br(0.28, 0.1, 0.035), br(0.42, 0.01, 0.07), br(0.6, -0.1, 0.05)], 0.55, 0.026));
    // flank and ribs
    for (let i = 0; i < 5 && (o.ribs ?? 1) > 0; i++) mus.push(on([R(T(2.35 + i * 0.27, 66 * sd), 0.012), R(T(2.3 + i * 0.28, 88 * sd), 0.022), R(T(2.2 + i * 0.28, 112 * sd), 0.02), R(T(2.05 + i * 0.27, 132 * sd), 0.01)], 1.06 - 0.09 * (o.ribs ?? 1), 0.05));
    mus.push(on([R(T(2.6, 124 * sd), 0.03), R(T(3.3, 118 * sd), 0.05), R(T(4.0, 104 * sd), 0.045), R(O(Q(0.75, 0.05, 0.1), 0.1), 0.03)], 0.72, 0.03));    // the fold of the flank
    // quarter
    mus.push(
      on([R(T(3.9, 32 * sd), 0.04), R(T(4.6, 34 * sd), 0.095), R(T(5.2, 46 * sd), 0.09), R(O(V.lerp(Q(0.0, 0, 0), T(5.3, 74 * sd), 0.5), 0.12), 0.05)], 0.84, 0.05),     // gluteus
      on([R(hip, 0.036), R(O(Q(0.25, 0.06, 0.1), 0.12), 0.05), R(O(Q(0.62, 0.05, 0.085), 0.12), 0.05), R(O(Q(0.95, 0.03, 0.03), 0.12), 0.034)], by(0.7, 0.9), by(0.036, 0.05)),              // tensor
      on([R(O(Q(0.0, 0, -0.01), 0.12), 0.05), R(O(Q(0.4, 0, -0.012), 0.12), 0.08), R(O(Q(0.8, 0, -0.02), 0.12), 0.06), R(O(hind.ga.at(0.12, 0, 0.0), 0.12), 0.034)], by(0.72, 0.93), by(0.036, 0.05)), // biceps, front part
      on([R(O(T(5.35, 72 * sd), 0.05), 0.045), R(O(Q(0.42, 0, -0.105), 0.12), 0.07), R(O(Q(0.85, 0, -0.1), 0.12), 0.055), R(O(hind.ga.at(0.2, 0, -0.035 * s), 0.12), 0.032)], by(0.7, 0.88), by(0.036, 0.05)), // biceps, rear part
      on([R(seat, 0.045), R(V.add(Q(0.45, 0.02, -0.3), [0, 0, 0]), 0.064), R(V.add(Q(0.85, 0.01, -0.24), [0, 0, 0]), 0.05), R(hind.ga.at(0.34, 0, -0.14 * s), 0.028)], by(0.66, 0.78), by(0.034, 0.05)),   // semitendinosus
    );
    // neck
    mus.push(
      on([R(N(2.75, 88 * sd), 0.024), R(N(2.1, 96 * sd), 0.042), R(N(1.4, 104 * sd), 0.062), R(O(V.mad(f.S, [0, 1, 0], 0.03 * s), 0.12), 0.05)], by(0.76, 0.86), by(0.036, 0.04)),       // brachiocephalic
      on([R(N(2.5, 136 * sd), 0.018), R(N(1.9, 142 * sd), 0.03), R(N(1.2, 148 * sd), 0.04), R(V.add(V.lerp(breast, f.S, 0.36), [0, 0.08 * s, 0.1 * s]), 0.036)], by(0.72, 0.82), by(0.03, 0.036)),   // sternocephalic
      on([R(N(3.3, 40 * sd), 0.03), R(N(2.2, 46 * sd), 0.05), R(N(1.0, 50 * sd), 0.06)], 0.88, 0.05),
      on([R(N(2.4, 72 * sd), 0.03), R(N(1.4, 74 * sd), 0.05), R(N(0.5, 66 * sd), 0.05)], 0.88, 0.05),
    );
  }
  mus.push(on([R(N(2.05, 180), 0.014), R(N(1.6, 180), 0.032), R(N(0.9, 180), 0.042)], 0.7, 0.034));                                                          // windpipe
  let f = add(base, mus);
  f = add(f, Object.values(legs).flatMap((l) => [[l.fore.field, 0.03 * s], [l.hind.field, 0.03 * s]]));
  // ---- furrows
  const cut = (pts, r = 0.009, k = 0.022, lift = 0.1) => cuts.push(furrow(f, pts, r * s, k * s * soft, lift + 0.25 * (soft - 1)));
  for (const side of ['L', 'R']) {
    const { hind, Q, sd } = legs[side], fo = o.fore[side];
    const bl = o.blade ?? 1.15, Wf = T(bl, 24 * sd), Wr = T(bl + 0.75, 38 * sd), O = (p, d = 0.16) => V.add(p, [sd * d * s, 0, 0]);
    const sh = (t, w) => O(V.lerp(fo.S, V.lerp(Wf, Wr, w), t));
    cut([sh(0.3, 0.2), sh(0.55, 0.22), sh(0.8, 0.22)], 0.005, 0.04, 0.6);                                          // along the spine of the blade
    cut([sh(0.2, 0.7), sh(0.45, 0.72), sh(0.75, 0.74)], 0.008, 0.034, 0.4);                           // blade | triceps
    cut([O(V.lerp(fo.S, fo.E, 0.35)), O(V.lerp(V.lerp(fo.S, fo.E, 0.8), sh(0.3, 0.4), 0.25))], 0.008, 0.02);
    cut([O(V.lerp(fo.E, Wr, 0.05), 0.1).map((v, i) => v + [0, 0, -0.1 * s][i]), O(V.lerp(fo.E, Wr, 0.35), 0.16).map((v, i) => v + [0, 0, -0.13 * s][i]), O(V.lerp(fo.E, Wr, 0.7), 0.16).map((v, i) => v + [0, 0, -0.08 * s][i])], 0.008, 0.03); // triceps | ribs
    cut([O(Q(0.12, 0, 0.045)), O(Q(0.45, 0, 0.04)), O(Q(0.85, 0, 0.03))], by(0.008, 0.006), by(0.03, 0.036), by(0.5, 0.8));          // thigh | biceps
    cut([O(Q(0.15, 0, -0.06)), O(Q(0.5, 0, -0.065)), O(Q(0.9, 0, -0.062)), O(hind.ga.at(0.12, 0, -0.03 * s))], by(0.007, 0.006), by(0.028, 0.034), by(0.6, 0.85));
    cut([O(T(5.15, 72 * sd), 0.08), O(Q(0.4, 0, -0.175)), O(Q(0.8, 0, -0.16)), O(hind.ga.at(0.22, 0, -0.072 * s))], 0.009, 0.03, 0.4);
    cut([N(2.7, 118 * sd), N(2.0, 122 * sd), N(1.1, 128 * sd)], 0.008, 0.03, 0.4);                    // the jugular
  }
  const fwd = V.norm(V.sub(chest.top, o.trunk[1].top));
  if (o.breast !== 0) cut([V.mad(V.lerp(chest.top, chest.bot, 0.42), fwd, 0.2 * s), V.mad(V.lerp(chest.top, chest.bot, 0.7), fwd, 0.2 * s), V.mad(V.lerp(chest.bot, o.trunk[1].bot, 0.2), fwd, 0.1 * s)], 0.009, 0.05);
  f = carve(f, cuts);
  f = add(f, [[head.field, 0.018 * s]]);
  return { s, trunk, neck, head, legs, flesh: f, T, N, o, cuts, bulk, mus };
}

/**
 * The skin: veins and tendons that stand out, and folds where a limb bends. `w` are extra wrinkles
 * [{ c, dir, r, pitch, amp }] in world metres.
 */
export function skin(h, { veins = 1, w = [], folds = 1 } = {}) {
  const { s, T, N, legs, flesh, o } = h, R = [];
  const lay = (pts, r) => R.push([vein(flesh, pts, r * s * veins, 0.25), 0.007 * s]);
  for (const side of ['L', 'R']) {
    const { sd, Q, fore, hind } = legs[side], O = (p, d = 0.14) => V.add(p, [sd * d * s, 0, 0]);
    const f = o.fore[side];
    lay([T(1.75, 126 * sd), T(2.2, 120 * sd), T(2.7, 127 * sd), T(3.2, 121 * sd), T(3.75, 126 * sd)], 0.006);
    lay([T(2.2, 120 * sd), T(2.42, 106 * sd), T(2.7, 98 * sd), T(2.85, 84 * sd)], 0.0052);
    lay([T(2.7, 127 * sd), T(3.0, 112 * sd), T(3.35, 106 * sd)], 0.005);
    lay([T(3.2, 121 * sd), T(3.45, 104 * sd), T(3.6, 90 * sd), T(3.9, 80 * sd)], 0.0048);
    lay([N(2.7, 116 * sd), N(2.45, 108 * sd), N(2.2, 98 * sd), N(1.9, 94 * sd), N(1.6, 80 * sd)], 0.0034);
    lay([N(2.2, 98 * sd), N(1.95, 112 * sd), N(1.6, 116 * sd)], 0.003);
    lay([N(1.3, 108 * sd), N(1.05, 96 * sd), N(0.85, 92 * sd)], 0.0032);
    lay([O(V.lerp(f.S, f.E, 0.2)), O(V.lerp(f.S, f.E, 0.5).map((v, i) => v + [0, 0.03, -0.09][i] * s)), O(V.lerp(f.S, f.E, 0.6).map((v, i) => v + [0, 0.1, -0.16][i] * s))], 0.0055);
    const fo = (t, x, z) => fore.fo.at(t, -x * sd * s, z * s), ga = (t, x, z) => hind.ga.at(t, -x * sd * s, z * s);
    lay([fo(0.05, -0.08, 0.04), fo(0.35, -0.08, 0.05), fo(0.7, -0.05, 0.04), fo(0.95, -0.05, 0.02)], 0.0062);
    lay([fo(0.12, 0.08, 0.03), fo(0.4, 0.07, 0.03), fo(0.62, 0.05, -0.01), fo(0.9, 0.05, -0.02)], 0.005);
    lay([ga(-0.1, 0.09, 0.05), ga(0.2, 0.09, 0.02), ga(0.45, 0.07, -0.01), ga(0.7, 0.05, -0.02), ga(0.95, 0.05, 0.0)], 0.006);
    lay([ga(0.2, 0.09, 0.02), ga(0.32, 0.08, 0.05), ga(0.5, 0.06, 0.05)], 0.0046);
    lay([ga(-0.05, -0.09, 0.05), ga(0.25, -0.08, 0.02), ga(0.6, -0.06, 0.02), ga(0.95, -0.05, 0.02)], 0.0066);
    lay([O(Q(0.95, 0, 0.09)), O(Q(0.75, 0, 0.12)), O(Q(0.55, 0, 0.08)), O(Q(0.35, 0, 0.1))], 0.005);
    for (const b of [fore.ca, hind.ca]) for (const x of [1, -1]) lay([b.at(0.1, 0.04 * x * s, -0.022 * s), b.at(0.5, 0.04 * x * s, -0.018 * s), b.at(0.95, 0.045 * x * s, -0.016 * s)], 0.0042);
  }
  let f = add(flesh, R);
  const list = [...w];
  if (folds) {
    for (const side of ['L', 'R']) {
      const { sd, Q } = legs[side], fo = o.fore[side], O = (p, d) => V.add(p, [sd * d * s, 0, 0]);
      const axis = V.norm(V.sub(T(4, 90), T(2, 90)));
      list.push(
        { c: O(V.lerp(fo.E, fo.S, 0.15).map((v, i) => v + [0, 0.02, -0.11][i] * s), 0.08), dir: V.norm(V.sub(fo.E, fo.K)), r: 0.13 * s, pitch: 0.027 * s, amp: 0.0028 * s * folds },
        { c: T(3.95, 100 * sd), dir: axis, r: 0.17 * s, pitch: 0.034 * s, amp: 0.0024 * s * folds },
        { c: O(Q(0.9, 0, 0.05), 0.07), dir: V.norm(V.sub(o.hind[side].T, o.hind[side].H)), r: 0.12 * s, pitch: 0.027 * s, amp: 0.0024 * s * folds },
      );
    }
  }
  if (o.throat !== 0) for (const sd of [1, -1]) list.push({ c: h.head.jaw([0.08 * sd, ...(o.throatAt ?? [-0.23, 0.11])]), ring: h.head.jaw([0.05 * sd, -0.1, 0.24]), r: 0.12 * h.head.s, pitch: 0.0165 * h.head.s, amp: 0.0032 * s * (o.throat ?? 1), wander: 0.2 });
  const h0 = wrinkles(list);
  return displace(f, h0, h0.amp, 0.03 * s);
}

/** The many fine folds that run round the throat and down the side of a neck drawn in: for `skin(h, { w })`. */
export function throatFolds(h, { t = 2.5, deg = 105, r = 0.36, pitch = 0.03, amp = 0.0044 } = {}) {
  const s = h.s;
  return [1, -1].map((d) => ({ c: h.N(t, deg * d), ring: h.head.jaw([0.05 * d, -0.09, 0.2]), r: r * s, pitch: pitch * s, amp: amp * s, wander: 0.6 }));
}

/** Hooves of a posed horse, `shod` or not. */
export function hooves(h, { shod = false } = {}) {
  const out = {}, s = h.s * ((h.o.heft || LEAN).hoof ?? 1);
  for (const side of ['L', 'R']) {
    out['F' + side] = hoof(h.o.fore[side].F, h.o.fore[side].P, s, { shod, ...h.o.fore[side].hoof });
    out['H' + side] = hoof(h.o.hind[side].F, h.o.hind[side].P, s, { shod, ground: true, ...h.o.hind[side].hoof });
  }
  return out;
}

export { cord, lock, tress, fan, snap, wrinkles, displace, torus, move };
