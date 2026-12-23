/**
 * The horse of a great equestrian monument, modelled in clay (clay.js): the skeleton, the proportions and the pose
 * are those of the kit horse (kit/horse: `restOf`, `solvePose`, the section tables), the flesh is modelled on the
 * posed bones, muscle by muscle, so a thigh folded under a rearing horse bulges and creases as flesh does instead
 * of stretching like a skin.
 *
 * `sculptHorse(C, o)` adds the horse to the clay `C` (metres, standing on the origin, facing +z) and returns the key
 * points of the kit horse (`seat`, `bit`, `withers`, `surface(u, a, off)`, `headPoint(l, d, x)`, ...) plus
 * `seg(leg, depth, p)`: a point of the standing horse (h) carried with one bone of a leg.
 * `maneOf`, `forelockOf`, `tailOf` grow the hair on the finished clay (meshes of locks, dress.js).
 */
import { Geo } from '../../../src/world/landmark/kit/geo.js';
import { drawHorse, poseOf } from '../../../src/world/landmark/kit/horse/index.js';
import { restOf, PART } from '../../../src/world/landmark/kit/horse/anatomy.js';
import { solvePose, skinPoint, rx } from '../../../src/world/landmark/kit/horse/rig.js';
import { chainAt } from '../../../src/world/landmark/kit/figure/mesh.js';
import { lockMesh, body } from './dress.js';
import { cone, ell, loft, tube, frameTo, add, sub, mul, madd, dot, cross, len, norm, clamp, smooth, mix, prng } from './clay.js';

/** Sections of the head: kit/horse/head.js HEAD (`[lt, dt, lb, db, w, m, eu, el]`, head lengths), a little drier. */
const HEAD = [
  [-0.07, -0.02, 0.2, -0.27, 0.13, 0.5, 2.0, 2.0],
  [-0.04, 0.09, 0.24, -0.3, 0.135, 0.42, 2.1, 1.9],
  [0.0, 0.16, 0.28, -0.318, 0.132, 0.36, 2.2, 1.9],
  [0.07, 0.188, 0.33, -0.325, 0.142, 0.32, 2.5, 1.9],
  [0.16, 0.2, 0.38, -0.32, 0.155, 0.3, 2.8, 1.9],
  [0.26, 0.207, 0.43, -0.305, 0.162, 0.28, 3.0, 1.9],
  [0.36, 0.208, 0.48, -0.272, 0.15, 0.3, 2.8, 1.9],
  [0.46, 0.205, 0.54, -0.225, 0.126, 0.36, 2.6, 1.9],
  [0.56, 0.2, 0.61, -0.18, 0.106, 0.42, 2.5, 1.9],
  [0.66, 0.194, 0.68, -0.142, 0.094, 0.44, 2.4, 1.9],
  [0.75, 0.186, 0.76, -0.114, 0.089, 0.46, 2.3, 2.0],
  [0.83, 0.174, 0.835, -0.095, 0.09, 0.48, 2.3, 2.1],
  [0.89, 0.16, 0.89, -0.095, 0.095, 0.5, 2.3, 2.2],
  [0.93, 0.142, 0.93, -0.1, 0.096, 0.48, 2.2, 2.2],
  [0.965, 0.108, 0.962, -0.09, 0.08, 0.5, 2.1, 2.1],
  [0.985, 0.06, 0.98, -0.07, 0.054, 0.5, 2, 2],
];
const mouthLine = (l) => (l >= 0.85 ? mix(-0.048, -0.036, (l - 0.85) / 0.15) : mix(0.0, -0.048, clamp((l - 0.2) / 0.65, 0, 1)));
const TMJ = [0.2, 0.0];

/** The key points of the kit horse in the same pose, without drawing it. */
export function horsePoints(o) {
  const g = new Geo({ lod: 'far', quality: 1, seed: 1 });
  return drawHorse(g, { ...o, mane: false, tail: false, tack: null });
}

/**
 * Model a horse into the clay.
 * @param {import('./clay.js').Clay} C
 * @param {{h: number, build: Object, pose: Object, mouth?: number, ears?: number, earL?: number, earR?: number,
 *   flare?: number, fine?: number, ribs?: number, veins?: number, stallion?: boolean, crease?: boolean, fold?: Object, meshEyes?: boolean}} o `crease` false: no furrow in the hamstrings,
 *   `fold: { HL: 1, HR: 1 }`: a hind leg folded deep under a rearing horse, its thigh and gaskin two masses with a crease between them, `fine` 1 = every muscle and
 *   the features of the head (the near level), 0 = the masses only; `pastern: { HL: 20 }` lets the pastern of a standing
 *   leg lie that many degrees flatter; `cable` false: a neck too fleshy to show its muscles; `slide: { FL, FR }` (h): a foreleg rooted that much further forward, the shoulder with it,
 *   `long: { FR: 1.1 }` how much longer its forearm is;
 *   `warp(u, v)` moves the outline of the trunk and the neck: `[dy, dz]` (h) at the station `u` (that of `K.surface`), `v` 0 at the top
 *   line, 1 at the under line
 */
export function sculptHorse(C, o) {
  const h = o.h;
  const R = restOf(o.build), B = R.B;
  const pose = poseOf(o.pose, R), slide = o.slide || {};
  for (const name of Object.keys(slide)) if (!Array.isArray(pose[name])) pose[name] = { ...pose[name], z: (pose[name].z === undefined ? 0.348 : pose[name].z) - slide[name] };
  let S = solvePose(R, pose);
  if (o.pastern) {
    // a fetlock that sinks under the weight: the pastern lies flatter, the hoof stays flat where it was
    const flat = {}, P = { ...pose };
    for (const name of Object.keys(o.pastern)) {
      const L = S.rest[name], up = (a) => rx(L.cof, L.fet, a)[1], a = Math.sign(up(5) - up(-5)) * o.pastern[name], q = rx(L.cof, L.fet, a);
      flat[name] = a;
      P[name] = { ...pose[name], z: pose[name].z - (q[2] - L.cof[2]), y: -(q[1] - L.cof[1]) };
    }
    S = solvePose(R, P);
    for (const name of Object.keys(flat)) {
      S.legs[name].th[3] += flat[name];
      S.legs[name].th[4] -= flat[name];
    }
  }
  for (const name of Object.keys(slide)) { const d = S.legs[name].delta; S.legs[name].delta = [d[0], d[1], d[2] + slide[name]]; }
  const K = horsePoints(o), warp = o.warp ? (u, v, p) => { const [y, z] = o.warp(u, v); return [p[0], p[1] + y * h, p[2] + z * h]; } : (u, v, p) => p;
  if (o.warp) { const skin = K.surface; K.surface = (u, a, off) => warp(u, (1 - Math.cos((a * Math.PI) / 180)) / 2, skin(u, a, off)); }
  const fine = o.fine === undefined ? 1 : o.fine;
  const mus = B.muscle / 1.3; // relief of the muscles
  const sy = R.sy;
  const cx = mix(1, B.chest, 0.8), qx = mix(1, B.quarters, 0.8), bx = mix(1, B.barrel, 0.8);
  const M = (p) => [p[0] * h, p[1] * h, p[2] * h];
  const at = (p, part = PART.trunk) => M(skinPoint(S, p, part, 1, 0));
  /** A point fixed to the trunk (standing horse, h; `y` on the standard horse). */
  const T = (x, y, z) => at([x, sy(y), z], PART.rigid);
  /** A point carried by the bone `depth` of a leg (0 forearm / thigh, 1 cannon / gaskin, 2 pastern / cannon, ...). */
  const seg = (name, depth, q) => {
    const L = S.rest[name], st = S.legs[name], th = st.th;
    let p = [q[0] * L.side, sy(q[1]), q[2]];
    const J = L.front ? [L.root, st.knee || L.knee, st.fet || L.fet, L.cof] : [L.root, L.stifle, st.hock || L.hock, st.fet || L.fet, L.cof];
    for (let d = Math.min(depth, J.length - 1); d >= 0; d--) p = rx(p, J[d], th[d]);
    if (st.delta && (st.delta[1] || st.delta[2])) p = [p[0], p[1] + st.delta[1], p[2] + st.delta[2]];
    return stretch(name, depth ? 0 : sy(q[1]), at(p, PART.rigid));
  };
  /** A longer forearm: all that lies below the elbow goes down the bone, the more the nearer to the knee. */
  const bones = {}, stretch = (name, y, p) => {
    const f = o.long && o.long[name];
    if (!f || bones[name] === 0) return p;
    if (!bones[name]) { bones[name] = 0; const L = S.rest[name], a = seg(name, 0, [L.root[0] * L.side, 0.6, L.root[2]]), b = seg(name, 0, [L.knee[0] * L.side, 0.335, L.knee[2]]); bones[name] = mul(sub(b, a), f - 1); }
    return madd(p, bones[name], clamp((sy(0.6) - y) / (sy(0.6) - sy(0.335)), 0, 1));
  };
  const r = (v) => v * h;

  const later = [];
  /** A furrow along `pts`, `dep` deep whatever the flesh does there (cut when all the masses are in place). */
  const groove = (pts, rad, dep) => later.push([pts, r(rad), r(dep)]);

  /* the trunk and the neck: the sections of the kit horse, posed */
  const st = [];
  const n = R.trunk.length;
  for (let i = 0; i < n; i++) {
    const [zt, yt, zb, yb, w, m, eu, el] = R.trunk[i];
    const top = warp(i, 0, at([0, yt, zt])), bot = warp(i, 1, at([0, yb, zb]));
    const v = 1 - m;
    let s = [1, 0, 0];
    if (i >= 12) {
      const zm = mix(zb, zt, 0.6), ym = mix(yb, yt, 0.6);
      s = norm(sub(at([0.03, ym, zm]), at([-0.03, ym, zm])));
    }
    const c = [mix(bot[0], top[0], v), mix(bot[1], top[1], v), mix(bot[2], top[2], v)];
    st.push({ c, u: norm(sub(top, bot)), s, rs: r(w), ru: len(sub(top, c)), rd: len(sub(c, bot)), n: eu, nd: el });
  }
  C.add(loft(st, { sub: 2, capA: r(0.03), capB: r(0.07) }));
  {
    // the crest runs out of the withers in one line, also when the neck stands up steeply
    const a = K.surface(9.2, 0, -0.05), b = K.surface(15.2, 0, -0.045), c = K.surface(12, 0, -0.03);
    const p = [];
    for (let i = 0; i <= 6; i++) {
      const t = i / 6;
      p.push(add(add(mul(a, (1 - t) * (1 - t)), mul(c, 2 * t * (1 - t))), mul(b, t * t)));
    }
    C.add(tube(p, p.map((_, i) => r(mix(0.052, 0.04, i / 6))), { sub: 1 }), r(0.05));
  }

  /* the legs */
  const foldOf = (name) => (o.fold && o.fold[name]) || 0;
  for (const name of ['FL', 'FR', 'HL', 'HR']) {
    const side = name[1] === 'L' ? 1 : -1, front = name[0] === 'F';
    const part = PART[name];
    const table = front ? R.fore : R.hind;
    const rows = [];
    for (let i = front ? 1 : 3; i < table.length; i++) {
      const [y, zc, dep, xc, rxx, e] = table[i], rz = dep * (front ? 1 : mix(1, i === 3 ? 0.7 : i === 4 ? 0.88 : 1, foldOf(name)));
      const on = (q) => stretch(name, y, at(q, part)), c = on([side * xc, y, zc]), f = on([side * xc, y, zc + rz]), b = on([side * xc, y, zc - rz]), sd = on([side * (xc + rxx), y, zc]);
      const mid = mul(add(f, b), 0.5);
      void c;
      rows.push({ c: mid, u: norm(sub(f, b)), s: norm(sub(sd, c)), rs: r(rxx), ru: len(sub(f, b)) / 2, n: e });
    }
    const hoofTop = rows.length - 3;
    // the limb down to the coronet, then the hoof with its edge and its flat sole
    C.add(loft(rows.slice(0, hoofTop + 1), { sub: 2, capA: r(0.02), capB: r(0.012) }), r(0.05));
    const hf = rows.slice(hoofTop).map((q, i) => ({ ...q, rs: q.rs * (i === 0 ? 1.02 : 1), ru: q.ru * (i === 0 ? 1.02 : 1), n: 2.2 }));
    const last = hf[hf.length - 1], prev = hf[hf.length - 2];
    const down = norm(sub(last.c, prev.c));
    C.add(loft(hf, { sub: 2, capA: r(0.01), capB: r(0.009) }), r(0.006));
    if (fine) {
      // the coronet, a soft ring over the hoof
      C.bump(hf[0].c, [r(0.06), r(0.012), r(0.06)], r(0.003), frameTo(cross(hf[0].s, down), down));
    }
    // the hollow sole of a lifted hoof
    if (fine && !S.legs[name].planted) C.cut(ell(madd(last.c, down, r(0.006)), [last.rs * 0.62, r(0.013), last.ru * 0.62], [last.s, down, last.u]), r(0.012));
    if (front) foreMuscles(name, side);
    else hindMuscles(name, side);
  }

  function foreMuscles(name, s) {
    const a = seg.bind(null, name);
    const X = (v) => v * cx * s, sl = (slide[name] || 0) * 0.65;
    // the shoulder: the blade with a muscle on either side of its spine
    C.add(cone(T(X(0.085), 0.9, 0.25), T(X(0.118), 0.7, 0.42 + sl * 0.7), r(0.052), r(0.058)), r(0.085));
    if (fine) C.add(cone(T(X(0.066), 0.91, 0.305), T(X(0.12), 0.695, 0.478 + sl * 0.7), r(0.026), r(0.04)), r(0.05));
    // the triceps from the blade to the point of the elbow, in two heads
    C.add(cone(T(X(0.112), 0.79, 0.235 + sl * 0.5), a(0, [0.112 * cx, 0.62, 0.262]), r(0.066), r(0.047)), r(0.06));
    if (fine) C.add(cone(T(X(0.12), 0.73, 0.175 + sl * 0.6), a(0, [0.116 * cx, 0.605, 0.238]), r(0.036), r(0.026)), r(0.025));
    // the upper arm from the point of the shoulder back to the elbow, the biceps in front of it
    C.add(cone(T(X(0.112), 0.68, 0.45 + sl * 0.7), a(0, [0.105 * cx, 0.615, 0.31]), r(0.058), r(0.052)), r(0.05));
    C.add(ell(T(X(0.118), 0.685, 0.482 + sl * 0.7), [r(0.04), r(0.048), r(0.038)]), r(0.055));
    // the breast
    C.add(cone(T(X(0.045), 0.7, 0.5 + sl * 0.5), a(0, [0.078 * cx, 0.59, 0.36]), r(0.052), r(0.046)), r(0.055));
    // forearm: the extensors in front and outside, the flexors behind
    C.add(cone(a(0, [0.108 * cx, 0.585, 0.326]), a(0, [0.092, 0.43, 0.322]), r(0.046 * mix(1, B.bone, 0.5)), r(0.024)), r(0.02));
    C.add(cone(a(0, [0.092 * cx, 0.59, 0.27]), a(0, [0.088, 0.41, 0.283]), r(0.042 * mix(1, B.bone, 0.5)), r(0.018)), r(0.02));
    if (fine) {
      // the furrow between them, the knee cap with its flat sides, the tendons behind the cannon, the ergot
      groove([a(0, [0.156 * cx, 0.57, 0.297]), a(0, [0.142, 0.5, 0.299]), a(0, [0.128, 0.43, 0.302])], 0.013, 0.007);
      C.add(ell(a(0, [0.086, 0.342, 0.324]), [r(0.026), r(0.026), r(0.014)]), r(0.012));
      C.add(cone(a(1, [0.086, 0.318, 0.274]), a(1, [0.086, 0.165, 0.277]), r(0.0125 * B.bone), r(0.012 * B.bone)), r(0.006));
      for (const q of [-1, 1]) groove([a(1, [0.086 + q * 0.03 * B.bone, 0.29, 0.287]), a(1, [0.086 + q * 0.028 * B.bone, 0.18, 0.286])], 0.008, 0.005);
      for (const q of [-1, 1]) C.add(ell(a(1, [0.086 + q * 0.02 * B.bone, 0.138, 0.285]), [r(0.014), r(0.02), r(0.018)]), r(0.012));
      C.add(ell(a(0, [0.1, 0.355, 0.286]), [r(0.014), r(0.018), r(0.012)]), r(0.012));
    }
    if (B.feather > 0.4) for (let i = 0; i < 7; i++) {
      const q = (i / 6 - 0.5) * 2;
      C.add(tube([a(1, [0.086 + q * 0.02, 0.16, 0.262]), a(2, [0.086 + q * 0.03, 0.11, 0.245 + Math.abs(q) * 0.02]), a(2, [0.086 + q * 0.034, 0.055, 0.25 + Math.abs(q) * 0.03])], [r(0.012), r(0.014), r(0.005)]), r(0.008));
    }
  }

  function hindMuscles(name, s) {
    const a = seg.bind(null, name);
    // a leg folded deep under the horse: the flesh of the thigh and of the gaskin stay two masses (`fold` 0..1), else the wide seams between them fill the angle
    const fold = foldOf(name), kf = mix(1, 0.3, fold);
    const X = (v) => v * qx * s, Q = (v) => v * qx;
    const hip = T(X(0.095), 0.79, -0.31);
    const stifle = a(0, [Q(0.108), 0.605, -0.165]);
    // the round of the croup, the thigh from the hip to the stifle
    C.add(ell(T(X(0.085), 0.885, -0.305), [r(0.1 * qx), r(0.086), r(0.15)]), r(0.08));
    C.add(cone(hip, a(0, [Q(0.1), 0.625, -0.19]), r(0.128), r(0.074)), r(0.07));
    // the muscles in front of the thigh from the point of the hip to the knee cap
    C.add(cone(T(X(0.125), 0.86, -0.215), a(0, [Q(0.108), 0.64, -0.165]), r(0.056), r(0.056)), r(0.1));
    // the hamstrings: the broad one over the side of the thigh, the round one down the back of it
    C.add(cone(T(X(0.1), 0.8, -0.385), a(1, [Q(0.118), mix(0.53, 0.55, fold), mix(-0.275, -0.29, fold)]), r(0.09), r(mix(0.052, 0.036, fold))), r(0.1 * kf));
    C.add(cone(T(X(0.062), 0.79, -0.428), a(1, [Q(0.09), mix(0.485, 0.53, fold), mix(-0.39, -0.37, fold)]), r(0.066), r(mix(0.034, 0.026, fold))), r(0.08 * kf));
    // the gaskin and its tendon to the point of the hock
    C.add(cone(a(1, [Q(0.104), 0.565, -0.245]), a(1, [0.098, 0.45, -0.392]), r(0.066), r(0.038)), r(0.04));
    if (fine) {
      C.add(cone(a(1, [0.098, 0.515, -0.4]), a(1, [0.098, 0.43, -0.466]), r(0.018), r(0.0145 * B.bone)), r(0.012));
      C.add(ell(stifle, [r(0.034), r(0.036), r(0.034)]), r(0.03));
      C.add(cone(a(1, [Q(0.112), 0.575, -0.215]), a(1, [0.106, 0.47, -0.345]), r(0.036), r(0.024)), r(0.024));
      // the furrow between the thigh and the hamstrings
      if (o.crease !== false) groove([T(X(0.2), 0.84, -0.33), T(X(0.2), 0.74, -0.32), a(1, [Q(0.19), 0.57, -0.265])], 0.032, 0.0075);
      if (o.crease !== false) groove([T(X(0.16), 0.82, -0.44), T(X(0.18), 0.7, -0.42), a(1, [Q(0.156), 0.52, -0.35])], 0.026, 0.005);
      // the hock: its point, the hollow before the tendon, the seat of the joint
      C.bump(a(1, [0.098 + 0.03, 0.455, -0.43]), [r(0.014), r(0.028), r(0.014)], -r(0.007));
      C.bump(a(1, [0.098 - 0.03, 0.455, -0.43]), [r(0.014), r(0.028), r(0.014)], -r(0.007));
      C.add(ell(a(2, [0.098, 0.385, -0.402]), [r(0.034 * B.bone), r(0.024), r(0.026)]), r(0.014));
      C.add(cone(a(2, [0.098, 0.355, -0.444]), a(2, [0.098, 0.165, -0.434]), r(0.013 * B.bone), r(0.0125 * B.bone)), r(0.006));
      for (const q of [-1, 1]) groove([a(2, [0.098 + q * 0.031 * B.bone, 0.32, -0.424]), a(2, [0.098 + q * 0.029 * B.bone, 0.18, -0.42])], 0.008, 0.005);
      for (const q of [-1, 1]) C.add(ell(a(2, [0.098 + q * 0.02 * B.bone, 0.14, -0.424]), [r(0.014), r(0.02), r(0.018)]), r(0.012));
    }
    // the fold of the flank from the stifle into the belly
    C.add(cone(T(X(0.125), 0.655, -0.07), a(0, [Q(0.108), 0.625, -0.155]), r(0.026), r(0.036)), r(mix(0.08, 0.045, fold)));
    if (fine && fold) {
      // where the thigh lies on the gaskin, the sinew of the gaskin, the cap of the stifle before the belly
      groove([a(1, [Q(0.16), 0.475, -0.42]), a(1, [Q(0.19), 0.52, -0.385]), a(1, [Q(0.2), 0.555, -0.33]), a(1, [Q(0.2), 0.585, -0.26]), a(1, [Q(0.19), 0.605, -0.2])], 0.016, 0.009 * fold);
      groove([a(1, [Q(0.19), 0.55, -0.235]), a(1, [Q(0.17), 0.49, -0.315]), a(1, [0.15, 0.44, -0.39])], 0.014, 0.007 * fold);
      groove([T(X(0.2), 0.82, -0.135), T(X(0.2), 0.72, -0.11), T(X(0.17), 0.63, -0.075)], 0.03, 0.008 * fold);
      C.add(ell(a(0, [Q(0.118), 0.612, -0.142]), [r(0.036), r(0.044), r(0.036)]), r(0.02));
    }
    // the point of the hip
    C.bump(T(X(0.15), 0.915, -0.205), [r(0.04), r(0.04), r(0.045)], r(0.012 * mus));
    C.bump(T(X(0.165), 0.82, -0.12), [r(0.06), r(0.075), r(0.05)], -r(0.012 * mus));
    if (B.feather > 0.4) for (let i = 0; i < 7; i++) {
      const q = (i / 6 - 0.5) * 2;
      C.add(tube([a(2, [0.098 + q * 0.02, 0.165, -0.45]), a(3, [0.098 + q * 0.03, 0.11, -0.465 + Math.abs(q) * 0.02]), a(3, [0.098 + q * 0.034, 0.055, -0.46 + Math.abs(q) * 0.03])], [r(0.012), r(0.014), r(0.005)]), r(0.008));
    }
  }

  // the furrow of the breast, the furrow down the croup and the back, the dock
  const Z = (y, z) => T(0, y, z);
  if (fine) groove([Z(0.8, 0.6), Z(0.72, 0.6), Z(0.64, 0.56), Z(0.57, 0.5)], 0.026, 0.02);
  C.cut(cone(Z(1.0, -0.2), Z(0.965, -0.39), r(0.006), r(0.01)), r(0.03));
  if (fine) {
    // the ribs behind the elbow, faint; the groove behind the shoulder
    const ribs = o.ribs === undefined ? 0.35 : o.ribs;
    for (const s of [-1, 1]) {
      for (let i = 0; i < 6 && ribs > 0; i++) {
        const z = 0.1 - i * 0.045;
        groove([T(s * 0.176 * bx, 0.8, z + 0.03), T(s * 0.188 * bx, 0.72, z + 0.01), T(s * 0.168 * bx, 0.63, z)], 0.011, 0.006 * ribs);
      }
      groove([T(s * 0.2 * bx, 0.86, 0.13), T(s * 0.2 * bx, 0.75, 0.15), T(s * 0.2 * bx, 0.63, 0.175)], 0.026, 0.01);
      // the neck runs into the shoulder in one slope
      C.add(cone(K.surface(15.4, s * 66, -0.05), T(s * 0.075 * cx, 0.86, 0.29), r(0.05), r(0.055)), r(0.09));
      C.add(cone(K.surface(15, s * 40, -0.045), T(s * 0.05 * cx, 0.95, 0.2), r(0.045), r(0.04)), r(0.09));
      if (o.cable === false) continue;
      // the cable of the neck from the jaw to the shoulder and the furrow under it
      const nk = [];
      for (let u = 13.2; u <= 17.6; u += 0.55) nk.push(K.surface(u, s * mix(116, 108, (u - 13.2) / 4.4), -0.034));
      C.add(tube(nk, nk.map((_, i) => r(mix(0.05, 0.036, i / (nk.length - 1)))), { sub: 2 }), r(0.045));
      const gv = [];
      for (let u = 13.6; u <= 17.4; u += 0.6) gv.push(K.surface(u, s * mix(143, 137, (u - 13.6) / 3.8), 0.008 + 0.05 * Math.max(0, 14.6 - u) ** 2));
      C.cut(tube(gv, r(0.009), { sub: 2 }), r(0.035));
    }
    for (const [pts, rad, dep] of later) {
      const m = 3 * (pts.length - 1), last = pts.length - 1;
      const way = [];
      for (let i = 0; i <= m; i++) way.push(chainAt(pts, (i / m) * last));
      const step = len(sub(way[1].p, way[0].p));
      way.forEach((e, i) => {
        const q = C.snap(e.p, 0, 4);
        C.bump(q, [rad, rad * 1.5, step], -dep * Math.sin(((i + 0.6) / (m + 1.2)) * Math.PI), frameTo(e.t, C.normal(q, 0.04)));
      });
    }
    if (o.stallion !== false) {
      C.add(cone(T(0, 0.555, -0.06), T(0, 0.565, 0.02), r(0.036), r(0.026)), r(0.03));
      C.add(ell(T(0, 0.6, -0.225), [r(0.05), r(0.05), r(0.04)]), r(0.02));
    }
  }

  sculptHead(C, K, { ...o, h, fine, mouth: pose.mouth || o.mouth || 0, nose: (B.nose || 0) / 0.41 });
  return Object.assign(K, { seg, T, S, R, rest: at });
}

/**
 * The eyes as meshes, finer than any clay: a ball with the pupil sunk, a heavy upper lid and a thin lower one; for a
 * horse sculpted with `meshEyes` (near level only).
 */
export function horseEyes(g, F, K) {
  const L = K.headLen, P = (l, d, x) => K.headPoint(l, d, x);
  for (const s of [-1, 1]) {
    const c = P(0.314, 0.093, s * 0.133), X = mul(K.headSide, s), rows = [];
    for (const b of [0.06, 0.16, 0.3, 0.4, 0.46, 0.6, 0.75, 0.92, 1.1, 1.3, 1.5]) {
      const row = [];
      for (let i = 0; i < 28; i++) {
        const a = (i / 28) * Math.PI * 2, q = Math.sin(b);
        row.push(add(c, add(mul(X, L * 0.05 * Math.cos(b) * (b < 0.3 ? 0.93 : 1)), add(mul(K.headDir, L * 0.05 * q * Math.cos(a)), mul(K.headUp, L * 0.042 * q * Math.sin(a))))));
      }
      rows.push(row);
    }
    body(g, F, rows, { flip: s > 0, k: 0.001 });
    const lid = (pts, w, th, o) => lockMesh(g, F, pts.map(([l, d, x]) => P(l, d, s * x)), w * L, th * L, { up: X, ridges: 0, root: 0.45, tip: 0.35, full: 0.45, ...o });
    lid([[0.244, 0.07, 0.15], [0.268, 0.112, 0.168], [0.312, 0.129, 0.176], [0.356, 0.112, 0.167], [0.384, 0.078, 0.148]], 0.0135, 0.0115);
    lid([[0.246, 0.07, 0.15], [0.284, 0.058, 0.166], [0.33, 0.057, 0.166], [0.382, 0.078, 0.148]], 0.0085, 0.009);
    // the fold over the upper lid
    lid([[0.236, 0.092, 0.15], [0.266, 0.135, 0.163], [0.316, 0.152, 0.169], [0.366, 0.13, 0.158]], 0.009, 0.008);
  }
}

/** The head, in head lengths through `K.headPoint(l, d, x)`. */
function sculptHead(C, K, o) {
  const L = K.headLen;
  const P = (l, d, x) => K.headPoint(l, d, x);
  const X = K.headSide, D = K.headUp, N = K.headDir;
  const v = (a) => a * L;
  const fine = o.fine;
  const open = o.mouth || 0;
  const nose = (l) => o.nose * Math.exp(-((l - 0.62) * (l - 0.62)) / 0.05);
  const stOf = (lt, dt, lb, db, w, m, eu, el, pt) => {
    const top = pt(lt, dt), bot = pt(lb, db);
    const c = add(bot, mul(sub(top, bot), 1 - m));
    return { c, u: norm(sub(top, bot)), s: X, rs: v(w), ru: len(sub(top, c)), rd: len(sub(c, bot)), n: eu, nd: el };
  };
  // the skull with the upper jaw; the lower jaw turns about its joint when the mouth opens
  const upper = HEAD.map(([lt, dt, lb, db, w, m, eu, el]) => {
    const f = smooth(0.52, 0.74, lb);
    const b = mix(db, mouthLine(lb) + 0.004, f);
    return stOf(lt, dt + nose(lt), lb, b, w, mix(m, Math.min(0.62, (m * (dt - db)) / (dt - b)), f), eu, mix(el, 2.6, f), (l, d) => P(l, d, 0));
  });
  C.add(loft(upper, { sub: 2, capA: v(0.09), capB: v(0.05) }), v(0.11));
  const ca = Math.cos((open * Math.PI) / 180), sa = Math.sin((open * Math.PI) / 180);
  const J = (l, d, x) => {
    const a = l - TMJ[0], b = d - TMJ[1];
    return P(TMJ[0] + a * ca + b * sa, TMJ[1] + b * ca - a * sa, x);
  };
  const lower = [];
  for (const [l, w, m] of [[0.36, 0.1, 0.5], [0.46, 0.088, 0.5], [0.56, 0.074, 0.5], [0.66, 0.064, 0.5], [0.76, 0.061, 0.48], [0.84, 0.068, 0.45], [0.9, 0.074, 0.45], [0.95, 0.07, 0.45], [0.985, 0.052, 0.5]]) {
    let i = 0;
    while (i < HEAD.length - 2 && HEAD[i + 1][2] < l) i++;
    const t = clamp((l - HEAD[i][2]) / (HEAD[i + 1][2] - HEAD[i][2]), 0, 1);
    const bot = mix(HEAD[i][3], HEAD[i + 1][3], t) + (l > 0.93 ? 0.012 : 0), top = mouthLine(l) - 0.006 - 0.03 * (1 - smooth(0.6, 0.85, l));
    lower.push(stOf(l, top, l, bot, w, m, 2.4, 2.1, (a, b) => J(a, b, 0)));
  }
  C.add(loft(lower, { sub: 2, capA: v(0.04), capB: v(0.022) }), v(0.016));
  C.add(ell(J(0.935, -0.092, 0), [v(0.042), v(0.025), v(0.045)], [X, D, N]), v(0.034)); // the chin
  // the tongue shows in an open mouth
  if (fine && open > 5) C.add(loft([[0.7, 0.04], [0.8, 0.042], [0.9, 0.04], [0.96, 0.03]].map(([l, w]) => stOf(l, mouthLine(l) + 0.004, l, mouthLine(l) - 0.03, w, 0.5, 2, 2, (a, b) => J(a, b, 0))), { sub: 2 }), v(0.01));

  // an open mouth ends at the bit: behind it the cheeks close the gap between the jaws
  if (fine && open > 5) for (const s of [-1, 1]) {
    const q = mul(add(P(0.73, mouthLine(0.73), s * 0.062), J(0.73, mouthLine(0.73), s * 0.05)), 0.5);
    C.add(cone(mul(add(P(0.5, -0.05, s * 0.055), J(0.5, -0.05, s * 0.055)), 0.5), q, v(0.05), v(0.026)), v(0.04));
  }

  for (const s of [-1, 1]) {
    // the cheek: a flat round plate with a clear edge; the crest of the face running into it
    C.add(ell(P(0.3, -0.14, s * 0.104), [v(0.052), v(0.185), v(0.155)], frameTo(add(mul(N, 0.93), mul(D, -0.36)), D)), v(0.03));
    C.add(cone(P(0.36, 0.03, s * 0.135), P(0.6, 0.0, s * 0.082), v(0.02), v(0.014)), v(0.04));
    if (!fine) continue;
    // the arch over the eye, the hollow behind it, the ball of the eye between its lids
    C.add(tube([P(0.235, 0.12, s * 0.147), P(0.27, 0.152, s * 0.158), P(0.325, 0.155, s * 0.156), P(0.375, 0.125, s * 0.146)], [v(0.018), v(0.027), v(0.026), v(0.015)]), v(0.03));
    C.cut(ell(P(0.2, 0.16, s * 0.152), [v(0.03), v(0.035), v(0.045)], [X, D, N]), v(0.04));
    C.cut(ell(P(0.313, 0.095, s * 0.185), [v(0.03), v(0.036), v(0.052)], [X, D, N]), v(0.02));
    C.add(ell(P(0.313, 0.094, s * 0.139), [v(0.042), v(0.04), v(0.048)], [X, D, N]), v(0.003));
    if (!o.meshEyes) C.add(tube([P(0.252, 0.082, s * 0.158), P(0.278, 0.122, s * 0.172), P(0.325, 0.133, s * 0.173), P(0.372, 0.09, s * 0.155)], [v(0.008), v(0.0105), v(0.0105), v(0.007)]), v(0.015));
    if (!o.meshEyes) C.add(tube([P(0.252, 0.082, s * 0.158), P(0.288, 0.056, s * 0.168), P(0.338, 0.057, s * 0.166), P(0.374, 0.088, s * 0.155)], [v(0.007), v(0.0085), v(0.0085), v(0.006)]), v(0.015));
    // the hollow of the cheek between the crest, the jaw and the muzzle
    C.cut(ell(P(0.63, -0.055, s * 0.128), [v(0.03), v(0.06), v(0.12)], [X, D, N]), v(0.04));
    // the edge of the nose bone
    C.add(cone(P(0.46, 0.16, s * 0.082), P(0.8, 0.15, s * 0.05), v(0.026), v(0.018)), v(0.03));
    C.cut(cone(P(0.5, 0.095, s * 0.145), P(0.8, 0.09, s * 0.118), v(0.018), v(0.016)), v(0.04));
    // the nostril: a wide wing round a deep opening
    const fl = 1 + 0.35 * (o.flare === undefined ? 0.4 : o.flare);
    const c = [0.925, 0.082];
    const ring = [];
    for (let i = 0; i <= 9; i++) {
      const a = -0.6 + (i / 9) * 5.2;
      ring.push(P(c[0] + Math.cos(a) * 0.036 * fl + Math.sin(a) * 0.008, c[1] + Math.sin(a) * 0.037 * fl, s * (0.094 - 0.018 * Math.cos(a) + (i > 6 ? -0.008 : 0))));
    }
    C.add(ell(P(0.915, 0.082, s * 0.07), [v(0.034), v(0.052 * fl), v(0.058 * fl)], [X, D, N]), v(0.02));
    C.add(tube(ring, ring.map((_, i) => v(0.013 * (i > 7 ? 0.7 : 1)))), v(0.012));
    C.cut(ell(P(c[0] + 0.004, c[1], s * 0.112), [v(0.055), v(0.025 * fl), v(0.027 * fl)], [X, D, N]), v(0.006));
    // the corner of the mouth, the lips
    C.cut(cone(P(0.845, -0.045, s * 0.098), P(0.99, -0.036, s * 0.075), v(0.0065), v(0.006)), v(0.012));
    C.add(cone(P(0.86, -0.022, s * 0.078), P(0.985, -0.018, s * 0.045), v(0.019), v(0.02)), v(0.02));
    // the furrow between the cheek and the neck
    const fur = [[0.05, 0.02], [0.065, -0.08], [0.105, -0.18], [0.17, -0.265]].map(([l, d], i) => C.snap(P(l, d, s * mix(0.17, 0.12, i / 3)), v(0.006), 5));
    C.cut(tube(fur, [v(0.006), v(0.013), v(0.014), v(0.006)]), v(0.04));
    // veins on the face
    if (o.veins) C.add(tube([P(0.42, -0.01, s * 0.139), P(0.52, 0.03, s * 0.118), P(0.62, 0.05, s * 0.104), P(0.72, 0.045, s * 0.096)], v(0.0065)), v(0.008));
  }

  // the ears: pointed leaves, hollow in front
  for (const s of [-1, 1]) {
    const e = (s > 0 ? o.earL : o.earR) === undefined ? (o.ears === undefined ? 0.6 : o.ears) : s > 0 ? o.earL : o.earR;
    // pricked: up and forward; laid back: along the neck
    const fw = e >= 0 ? mix(0.05, 0.42, e) : mix(0.05, -0.95, -e);
    const dir = norm([s * mix(0.3, 0.16, Math.max(0, e)) * 1, 1, fw]);
    const d3 = (q) => add(add(mul(X, q[0]), mul(D, q[1])), mul(N, q[2]));
    const A = d3(dir);
    // the opening looks forward and out
    const face = norm(d3([s * (e >= 0 ? 0.45 : 0.9), 0, 1]));
    const [, F] = frameTo(A, face);
    const root = P(0.035, 0.15, s * 0.088);
    const E = 0.215 * (o.earLen || 1);
    const prof = [[0, 0.03, 0.028], [0.18, 0.036, 0.03], [0.4, 0.041, 0.027], [0.62, 0.036, 0.021], [0.82, 0.023, 0.014], [1, 0.005, 0.005]];
    const mk = (kk, off) => prof.map(([t, w, dd]) => {
      const c = madd(madd(root, A, v(E * t)), F, v(off + 0.012 * Math.sin(t * Math.PI)));
      return { c, u: F, s: cross(A, F), rs: v(w * kk), ru: v(dd * kk * 0.8), rd: v(dd * kk) };
    });
    C.add(loft(mk(1, 0), { sub: 2, capA: v(0.02), capB: v(0.004) }), v(0.012));
    if (fine) C.cut(loft(mk(0.66, 0.024).slice(1, 5), { sub: 2, capA: v(0.03), capB: v(0.02) }), v(0.006));
  }
}

/* ------------------------------------------------------------------------------------------------ hair */

/**
 * The mane, lock by lock, as meshes: `o.fall(t, i, rnd, l)` gives a lock whose root is at `t` (0 = the withers, 1 = the
 * poll) as offsets `[out, up, along]` in h (out = to its side, up = off the crest, along = towards the poll); without it
 * the locks fall down one side of the neck. `o.n` locks, `o.side` (1 = the horse's left, 0 = both), `o.len`, `o.w`,
 * `o.th` (h), `o.spread` (h) how far to its side a lock is rooted, `o.t0`, `o.t1` where the mane begins and ends, `o.cling`, `o.drop`,
 * `o.root`, `o.full`, `o.tip`, `o.rows` as for `lockMesh`. With `o.follow` a lock that runs along the crest bends with it.
 */
export function maneOf(g, F, C, K, o = {}) {
  const h = K.h, rnd = prng((o.seed || 7) * 131 + 3);
  const n = o.n || 18, side = o.side === undefined ? 1 : o.side;
  // the crest from the withers over the nape to the poll, on the clay
  const crest = [], deep = [];
  for (const u of [11.4, 12.4, 13.4, 14.4, 15.4, 16.4, 17.4]) {
    crest.push(K.surface(u, 0, 0.01));
    deep.push(K.surface(u, 180, 0));
  }
  crest.push(K.headPoint(-0.08, 0.1, 0), K.headPoint(-0.0, 0.17, 0));
  deep.push(K.headPoint(0.2, -0.3, 0), K.headPoint(0.3, -0.33, 0));
  const top = crest.length - 1, t0 = o.t0 || 0, long = crest.reduce((a, p, i) => a + (i ? Math.hypot(...sub(p, crest[i - 1])) : 0), 0);
  for (let i = 0; i < n; i++) {
    const t = clamp(t0 + ((i + 0.5 + (rnd() - 0.5) * 0.6) / n) * ((o.t1 || 1) - t0), 0, 1);
    const s = side || (i % 2 ? 1 : -1);
    const e0 = chainAt(crest, t * top), cen = chainAt(deep, t * top).p;
    const ax = e0.t; // along the crest towards the poll
    let O = norm(cross(ax, norm(sub(e0.p, cen))));
    if (O[0] * s < 0) O = mul(O, -1);
    let U = norm(cross(O, ax));
    if (dot(U, sub(e0.p, cen)) < 0) U = mul(U, -1);
    const sp = (o.spread === undefined ? 0.012 : o.spread) * h * (0.3 + rnd());
    const p0 = C.snap(madd(madd(e0.p, O, sp), U, 0.02 * h), -0.004 * h, 4);
    const ln = (o.len || 0.2) * (0.8 + 0.4 * rnd()) * (o.shape ? o.shape(t) : 0.7 + 0.4 * Math.sin(Math.PI * Math.min(1, t * 1.05)));
    const w = (o.w || 0.026) * (0.8 + 0.4 * rnd());
    let off;
    if (o.fall) off = o.fall(t, i, rnd, ln);
    else {
      const sw = 0.1 + 0.4 * rnd(), cu = (rnd() - 0.5) * 0.3;
      off = [];
      for (let q = 0; q <= 6; q++) {
        const e = q / 6;
        off.push([0.016 * Math.sin(Math.min(1, e * 2.5) * Math.PI * 0.5) + 0.05 * smooth(0, 0.45, e), 0.02 * Math.sin(Math.min(1, e * 3) * Math.PI) - ln * (0.3 * e + 0.7 * e * e), -sw * ln * e + cu * ln * Math.sin(e * 4)]);
      }
    }
    const th = (o.th || 0.013) * h;
    const path = off.map(([a, b, c], q) => {
      let p = madd(madd(madd(p0, O, a * h), U, b * h), ax, c * h);
      if (o.follow) {
        // the root carried along the crest, with the frame it finds there
        const e1 = chainAt(crest, clamp(t + (c * h) / long, 0, 1) * top), U1 = norm(sub(e1.p, chainAt(deep, clamp(t + (c * h) / long, 0, 1) * top).p)), O1 = mul(norm(cross(e1.t, U1)), dot(cross(e1.t, U1), O) < 0 ? -1 : 1);
        p = madd(madd(e1.p, O1, sp + a * h), norm(cross(O1, e1.t), U1), (dot(cross(O1, e1.t), U1) < 0 ? -1 : 1) * b * h);
      }
      if (o.drop) p = madd(p, [0, -1, 0], o.drop * h * ln * (q / (off.length - 1)) ** 2);
      if (q > 0) {
        const d = C.at(p[0], p[1], p[2]), want = th * 0.55;
        if (d < want) p = madd(p, C.normal(p, 0.03), want - d);
        else if (o.cling) p = madd(p, C.normal(p, 0.05), -(d - want) * o.cling * (1 - smooth(0.55, 1, q / (off.length - 1))));
      }
      return p;
    });
    const last = path.length - 1, ups = path.map((p, q) => norm(add(C.normal(p, 0.05), mul(U, q === 0 ? 0.5 : 0.2))));
    lockMesh(g, F, path, w * h, th, { up: (e) => ups[Math.min(last, Math.round(e * last))], ph: rnd() * 1.5, ridges: o.ridges || 3, root: o.root || 0.6, full: o.full || 0.3, tip: o.tip || 0.05 });
  }
}

/** The forelock: a few locks from between the ears down the forehead. */
export function forelockOf(g, F, C, K, o = {}) {
  const L = K.headLen, rnd = prng((o.seed || 7) * 17 + 5);
  const n = o.n || 4;
  for (let i = 0; i < n; i++) {
    const c = n === 1 ? 0 : (i / (n - 1) - 0.5) * 2;
    const ln = (o.len || 0.34) * (0.8 + 0.35 * rnd());
    const path = [];
    for (let q = 0; q <= 5; q++) {
      const e = q / 5;
      let p = K.headPoint(-0.02 + ln * e, 0.2, c * 0.06 * (1 + 0.6 * e) + 0.02 * Math.sin(e * 5 + i) + (o.sweep || 0) * e * e);
      const d = C.at(p[0], p[1], p[2]);
      p = madd(p, C.normal(p, 0.03), 0.014 * L - d + (o.lift || 0.03) * L * Math.sin(e * 2.6));
      path.push(p);
    }
    lockMesh(g, F, path, 0.04 * L, 0.022 * L, { up: K.headUp, ph: rnd() });
  }
}

/**
 * The tail along `path` (metres, from the dock): a core of clay in `C` (all that the coarse level shows) and, with
 * `g`, long waving locks round it. `o.w(t)`: the half width in h, `o.flat` (thickness / width), `o.n` locks, `o.up`
 * the direction of its thickness, `o.splay` how the ends spread, `o.twist` (turns), `o.wave` (h), `o.over` how far the
 * ends run past the path, `o.lw` the width of a lock (a share of the width of the tail), `o.sync` 0..1: all locks wave together,
 * `o.freq` how often.
 */
export function tailCore(C, K, path, o = {}) {
  const h = K.h, w = o.w, flat = o.flat || 0.7, up = o.up || [0, 0, -1];
  const n = 13, core = [], rad = [];
  for (let i = 0; i < n; i++) {
    const t = (i / (n - 1)) * 0.94;
    core.push(chainAt(path, t * (path.length - 1)).p);
    const c = (o.core || 0.8) * (1 - (o.taper || 0) * smooth(0.62, 0.9, t)); // `taper`: only the locks reach the end
    rad.push([w(t) * h * c, w(t) * h * flat * c]);
  }
  C.add(tube(core, rad, { up, capB: w(0.94) * h * 0.8 * (1 - (o.taper || 0)) }), 0.012 * h);
}
export function tailOf(g, F, C, K, path, o = {}) {
  const h = K.h, rnd = prng((o.seed || 7) * 37 + 11);
  const w = o.w, flat = o.flat || 0.7, up = o.up || [0, 0, -1];
  const N = o.n || 30, M = path.length - 1;
  for (let i = 0; i < N; i++) {
    const layer = i % 2; // the under layer runs longer
    const a = ((i + 0.7 * rnd()) / N) * Math.PI * 2 * 1.0;
    const t0 = i < N * 0.6 ? 0 : 0.1 + 0.4 * rnd(), t1 = 0.8 + 0.2 * rnd() + (o.over || 0) * (0.3 + rnd());
    const tw = (o.twist === undefined ? 0.15 : o.twist) * Math.PI * 2 * (0.6 + 0.8 * rnd());
    const sy = o.sync || 0, am = (o.wave === undefined ? 0.014 : o.wave) * h * mix(0.5 + rnd(), 1, sy), ph = rnd() * 6.28 * (1 - sy), fr = mix(4 + 5 * rnd(), o.freq || 9, sy);
    const pts = [], ups = [];
    const m = 12, sp0 = (o.splay || 0) * (0.3 + rnd());
    for (let q = 0; q <= m; q++) {
      const t = mix(t0, t1, q / m), tc = Math.min(t, 1);
      const e = chainAt(path, tc * M);
      const B0 = norm(madd(up, e.t, -dot(up, e.t)), [1, 0, 0]), A0 = cross(e.t, B0);
      // the ends gather into a few points
      const cl = (Math.PI * 2) / 5;
      const aa = mix(a + tw * t, Math.round((a + tw * t) / cl) * cl, 0.75 * smooth(0.62, 1, t));
      const wd = w(tc) * h * (1 + sp0 * smooth(0.55, 1, t)) * (layer ? 0.86 : 1);
      let p = madd(madd(e.p, A0, Math.cos(aa) * wd * 0.9), B0, Math.sin(aa) * wd * flat * 0.9);
      p = madd(p, A0, am * Math.sin(t * fr + ph) * smooth(0.05, 0.4, t));
      p = madd(p, B0, am * 0.6 * Math.cos(t * fr * 0.8 + ph) * smooth(0.05, 0.4, t));
      if (t > 1) p = madd(p, e.t, (t - 1) * h * 0.7);
      pts.push(p);
      ups.push(norm(add(mul(A0, Math.cos(aa)), mul(B0, Math.sin(aa) * flat))));
    }
    const lw = w(0.5) * h * (o.lw || 0.34) * (0.75 + 0.5 * rnd());
    lockMesh(g, F, pts, lw, lw * 0.5, { up: (e) => ups[Math.round(e * m)], ridges: 3, cut: 0.5, root: t0 ? 0.2 : 0.55, full: 0.6, tip: 0.12, ph: rnd() * 2 });
  }
}
