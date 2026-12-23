/**
 * A naked athlete in clay, posed by the places of his joints (read from photographs), all muscles working.
 * Sizes are metres of a man 1.8 m tall, multiplied by `s`.
 */
import { V, M3, offset, sphere, ellipsoid, cone, tube, union, add, carve, spline, hash, displace, noise3 } from './sdf.js';
import { bone, strap, furrow, vein, snap } from './clay.js';
import { head as headClay } from './head.js';
import { locks } from './hair.js';
import { visage } from '../../garden-statues/lib/visage.js';

const cord = (pts, n = 10) => tube(spline(pts, n));

/** A frame of a body part: origin, up, front; `at(x, y, z)`: x to his left, y up, z to the front, metres times s. */
function frame(o, up, front, s) {
  const y = V.norm(up), z = V.norm(V.mad(front, y, -V.dot(front, y))), x = V.cross(y, z), R = M3.fromAxes(x, y, z);
  return { o, x, y, z, R, at: (a, b, c) => V.add(o, M3.apply(R, [a * s, b * s, c * s])), dir: (v) => M3.apply(R, v) };
}

/* ------------------------------------------------------------------------------------------------ hand */

const GRIP = { curl: [[72, 88, 48], [76, 92, 50], [78, 92, 52], [80, 88, 50]], thumb: [[0.5, 0.5, -0.75], [-0.15, 0.75, -0.65], [-0.75, 0.45, -0.3]] };
const REST = { curl: [[14, 18, 10], [18, 22, 12], [22, 26, 14], [26, 28, 16]], thumb: [[0.75, 0.62, -0.2], [0.5, 0.85, -0.15], [0.3, 0.95, -0.1]] };
const FLAT = { curl: [[-14, 6, 4], [-14, 6, 4], [-14, 8, 5], [-12, 10, 6]], thumb: [[0.85, 0.5, -0.15], [0.7, 0.7, -0.1], [0.6, 0.8, -0.05]], spread: [9, 2, -4, -10] };

/**
 * A hand: frame at the wrist, x towards the thumb, y towards the fingers, z out of the back of the hand.
 * @param {'L'|'R'} side which hand it is (the thumb lies on the other side of the palm)
 */
export function hand(wrist, dir, back, side, kind, s) {
  const y = V.norm(dir), z = V.norm(V.mad(back, y, -V.dot(back, y)));
  const m = side === 'L' ? -1 : 1;             // right hand, back towards the viewer, fingers up: thumb to the left of the viewer
  const x = V.mul(V.cross(y, z), m);
  const W = (p) => V.add(wrist, V.add(V.mul(x, p[0] * s), V.add(V.mul(y, p[1] * s), V.mul(z, p[2] * s))));
  const R = M3.fromAxes(V.mul(x, m), y, z);
  const pose = typeof kind === 'object' ? kind : kind === 'rest' ? REST : kind === 'flat' ? FLAT : GRIP;
  const mcp = [[0.031, 0.098, 0.0], [0.0105, 0.103, 0.002], [-0.0105, 0.098, 0.001], [-0.029, 0.088, -0.003]];
  const seg = [[0.047, 0.028, 0.024], [0.052, 0.032, 0.025], [0.048, 0.03, 0.024], [0.037, 0.022, 0.021]];
  const rad = [0.0104, 0.0108, 0.0102, 0.0088];
  const fingers = [], knuckles = [];
  let hold = [0, 0, 0];
  for (let i = 0; i < 4; i++) {
    const sp = (pose.spread?.[i] ?? 0) * Math.PI / 180;
    let p = mcp[i], ang = 0;
    const parts = [];
    for (let j = 0; j < 3; j++) {
      ang += pose.curl[i][j] * Math.PI / 180;
      const d = [Math.sin(sp) * Math.cos(ang), Math.cos(sp) * Math.cos(ang), -Math.sin(ang)], q = V.mad(p, d, seg[i][j]);
      const r0 = rad[i] * (1 - 0.08 * j), r1 = rad[i] * (1 - 0.08 * (j + 1)) * (j === 2 ? 0.92 : 1);
      parts.push(cone(W(p), W(q), r0 * s, r1 * s));
      if (j > 0) parts.push(sphere(W(V.mad(p, [0, 0, 1], 0.001)), r0 * s * 1.08));
      if (j === 1) hold = V.add(hold, V.mul(V.lerp(mcp[i], q, 0.5), 0.25));
      p = q;
    }
    fingers.push(union(0.0025 * s, ...parts));
    knuckles.push(sphere(W(V.add(mcp[i], [0, -0.004, 0.005])), rad[i] * s * 1.2));
    knuckles.push(cord([[...W(V.add(mcp[i], [0, -0.01, 0.007])), 0.0045 * s], [...W([mcp[i][0] * 0.6, 0.05, 0.011]), 0.004 * s], [...W([mcp[i][0] * 0.3, 0.015, 0.016]), 0.0045 * s]], 5)); // tendons of the back
  }
  let p = [0.03, 0.022, -0.008];
  const tl = [0.046, 0.036, 0.03], tr = [0.0145, 0.0122, 0.0112, 0.0095], thumb = [];
  for (let j = 0; j < 3; j++) { const q = V.mad(p, V.norm(pose.thumb[j]), tl[j]); thumb.push(cone(W(p), W(q), tr[j] * s, tr[j + 1] * s)); p = q; }
  const palm = union(0.012 * s,
    ellipsoid(W([0.0, 0.055, -0.004]), [0.042 * s, 0.05 * s, 0.017 * s], R),
    ellipsoid(W([0.002, 0.09, -0.002]), [0.043 * s, 0.018 * s, 0.014 * s], R),
    ellipsoid(W([0.022, 0.035, -0.014]), [0.022 * s, 0.035 * s, 0.018 * s], R),
    ellipsoid(W([-0.025, 0.04, -0.01]), [0.016 * s, 0.04 * s, 0.015 * s], R),
    ellipsoid(W([0.0, 0.005, 0.0]), [0.031 * s, 0.026 * s, 0.022 * s], R),
    ...knuckles);
  return { field: add(palm, [[union(0.004 * s, ...thumb), 0.008 * s], ...fingers.map((f) => [f, 0.005 * s])]), hold: W(hold), W, x };
}

/* ------------------------------------------------------------------------------------------------ limbs */

/** Arm from the shoulder joint to the wrist. `out` points out of the body at the shoulder, `flex` 0..1 how hard the biceps pulls. */
function arm(sh, el, wr, out, s, flex = 0.6) {
  const up = V.norm(V.sub(el, sh)), lo = V.norm(V.sub(wr, el));
  // the inner side of the elbow faces the half-angle; a straight arm takes `out`
  let inn = V.sub(lo, V.mul(up, V.dot(lo, up)));
  if (V.len(inn) < 0.12) inn = V.sub(out.front || [0, 1, 0], V.mul(up, V.dot(out.front || [0, 1, 0], up)));
  inn = V.norm(inn);
  const u = bone(sh, el, inn);                                   // z = the biceps side
  const inn2 = V.norm(V.mad(inn, lo, -V.dot(inn, lo)));
  const f = bone(el, wr, V.len(V.sub(inn, V.mul(lo, V.dot(inn, lo)))) < 0.2 ? V.mul(up, -1) : inn2);
  const Lu = u.len, Lf = f.len, o = V.dot(u.dir([1, 0, 0]), out) > 0 ? 1 : -1, of = V.dot(f.dir([1, 0, 0]), u.dir([o, 0, 0])) > 0 ? 1 : -1;
  const U = (t, x, z) => u.at(t, x * o * s, z * s), F = (t, x, z) => f.at(t, x * of * s, z * s);
  const b = 1 + 0.2 * flex;
  const base = union(0.016 * s,
    cone(U(0, 0, 0), U(1, 0, 0), 0.047 * s, 0.036 * s),
    ellipsoid(U(0.5 + 0.04 * flex, 0, 0.018), [0.036 * s * b, Lu * 0.3, 0.036 * s * b], u.R),                // biceps
    ellipsoid(U(0.42, 0.022, -0.024), [0.031 * s, Lu * 0.32, 0.036 * s], u.R),                             // triceps, outer head
    ellipsoid(U(0.48, -0.022, -0.022), [0.032 * s, Lu * 0.36, 0.036 * s], u.R),                            // triceps, long head
    ellipsoid(U(0.72, 0.026, 0.006), [0.022 * s, Lu * 0.2, 0.026 * s], u.R),                               // brachialis
    sphere(U(1, 0, 0), 0.037 * s),
    sphere(U(0.99, 0, -0.026), 0.02 * s),                                                                  // point of the elbow
    cone(F(0, 0, 0), F(1, 0, 0), 0.037 * s, 0.025 * s),
    ellipsoid(F(0.2, 0.022, 0.012), [0.029 * s, Lf * 0.33, 0.032 * s], f.R),                               // brachioradialis
    ellipsoid(F(0.27, -0.018, 0.004), [0.031 * s, Lf * 0.34, 0.034 * s], f.R),                             // flexors
    ellipsoid(F(0.3, 0.008, -0.018), [0.03 * s, Lf * 0.34, 0.026 * s], f.R),                               // extensors
    ellipsoid(F(0.97, 0, 0), [0.03 * s, 0.03 * s, 0.023 * s], f.R),
  );
  let a = add(base, [
    [cord([[...U(0.93, 0, -0.03), 0.01 * s], [...F(0.3, -0.006, -0.036), 0.007 * s], [...F(0.95, -0.02, -0.02), 0.009 * s]]), 0.012 * s],   // the ulna, bare from elbow to wrist
    [cord([[...F(0.55, 0.004, 0.022), 0.007 * s], [...F(0.95, 0.002, 0.022), 0.006 * s]], 6), 0.008 * s],
    [cord([[...F(0.55, -0.01, 0.022), 0.006 * s], [...F(0.95, -0.007, 0.021), 0.005 * s]], 6), 0.008 * s],
  ]);
  a = carve(a, [
    furrow(a, [U(0.3, 0.05, 0.008), U(0.55, 0.05, 0.006), U(0.8, 0.045, -0.006)], 0.006 * s, 0.018 * s, 0.3),
    furrow(a, [U(0.3, -0.05, 0.004), U(0.6, -0.05, 0.004), U(0.88, -0.04, 0.0)], 0.006 * s, 0.018 * s, 0.3),
    furrow(a, [F(0.05, 0.004, 0.05), F(0.3, 0.004, 0.05), F(0.5, 0.004, 0.04)], 0.006 * s, 0.018 * s, 0.3),
  ]);
  a = add(a, [
    [vein(a, [U(0.35, 0.03, 0.05), U(0.65, 0.02, 0.05), U(0.95, 0.012, 0.045), F(0.25, 0.02, 0.05), F(0.6, 0.02, 0.04), F(0.9, 0.02, 0.03)], 0.0034 * s, 0.25), 0.004 * s],
    [vein(a, [U(0.95, 0.012, 0.045), F(0.2, -0.02, 0.045), F(0.5, -0.03, 0.03), F(0.8, -0.028, 0.02)], 0.003 * s, 0.25), 0.004 * s],
  ]);
  return { field: a, u, f, U, F, o, of };
}

/** Leg from the hip joint to the ankle; `front` = where the knee cap looks. */
function leg(hip, kn, an, side, front, s, brawn = 1) {
  const th = bone(hip, kn, front);
  const sh = bone(kn, an, front);
  const o = side === 'L' ? 1 : -1;
  // local x of a bone that runs down points to his right when z is the front
  const T = (t, x, z) => th.at(t, -x * o * s, z * s), C = (t, x, z) => sh.at(t, -x * o * s, z * s);   // x > 0 = outer side
  const Lt = th.len, Lc = sh.len, e = (F, B, t, x, z, r, L) => ellipsoid(F(t, x * brawn, z * brawn), [r[0] * s * brawn, L * r[1], r[2] * s * brawn], B.R);
  let f = union(0.018 * s,
    cone(T(0, 0, 0), T(1, 0, 0), 0.084 * s, 0.052 * s),
    e(T, th, 0.42, 0.006, 0.038, [0.05, 0.4, 0.044], Lt),                 // rectus femoris
    e(T, th, 0.5, 0.044, 0.016, [0.042, 0.4, 0.054], Lt),                 // vastus lateralis
    e(T, th, 0.76, -0.036, 0.02, [0.034, 0.17, 0.036], Lt),               // vastus medialis: the drop above the knee
    e(T, th, 0.26, -0.046, -0.004, [0.05, 0.32, 0.062], Lt),              // adductors
    e(T, th, 0.5, 0.022, -0.044, [0.038, 0.42, 0.042], Lt),               // biceps femoris
    e(T, th, 0.5, -0.022, -0.046, [0.038, 0.42, 0.042], Lt),
    sphere(T(1, 0, -0.004), 0.047 * s),
    cone(C(0, 0, 0), C(1, 0, 0), 0.046 * s, 0.028 * s),
    e(C, sh, 0.26, -0.022, -0.03, [0.034, 0.24, 0.042], Lc),              // calf, inner head
    e(C, sh, 0.23, 0.02, -0.03, [0.031, 0.21, 0.038], Lc),                // calf, outer head
    e(C, sh, 0.5, 0.0, -0.022, [0.036, 0.26, 0.026], Lc),                 // soleus
    e(C, sh, 0.32, 0.02, 0.02, [0.022, 0.28, 0.024], Lc),                 // the muscle beside the shin
  );
  f = add(f, [
    [ellipsoid(T(0.985, 0, 0.046), [0.028 * s, 0.032 * s, 0.018 * s], th.R), 0.01 * s],                                   // knee cap
    [cord([[...T(0.86, 0.004, 0.05), 0.016 * s], [...T(0.95, 0, 0.056), 0.014 * s]], 3), 0.014 * s],
    [cord([[...C(0.05, 0, 0.044), 0.011 * s], [...C(0.13, 0, 0.042), 0.013 * s]], 3), 0.01 * s],                         // its tendon
    [cord([[...C(0.12, -0.004, 0.04), 0.012 * s], [...C(0.5, -0.012, 0.028), 0.012 * s], [...C(0.95, -0.006, 0.014), 0.013 * s]]), 0.012 * s],   // the edge of the shin
    [cord([[...C(0.55, 0, -0.044), 0.014 * s], [...C(0.8, 0, -0.04), 0.01 * s], [...C(1.0, 0, -0.044), 0.012 * s]]), 0.014 * s],                  // Achilles
    [cord([[...T(0.8, 0.034, -0.042), 0.01 * s], [...C(0.06, 0.036, -0.022), 0.011 * s]], 5), 0.012 * s],                                            // the strings of the ham
    [cord([[...T(0.8, -0.034, -0.044), 0.01 * s], [...C(0.08, -0.036, -0.014), 0.011 * s]], 5), 0.012 * s],
  ]);
  f = carve(f, [
    furrow(f, [T(0.18, 0.08, -0.02), T(0.5, 0.09, -0.02), T(0.85, 0.06, -0.012)], 0.007 * s, 0.024 * s, 0.3),
    furrow(f, [T(0.12, -0.02, 0.09), T(0.4, -0.05, 0.07), T(0.72, -0.075, 0.03)], 0.007 * s, 0.024 * s, 0.35),   // sartorius
    furrow(f, [T(0.55, 0.034, 0.08), T(0.75, 0.024, 0.075), T(0.88, 0.022, 0.07)], 0.005 * s, 0.018 * s, 0.35),
    furrow(f, [C(0.15, 0.05, 0.004), C(0.35, 0.05, 0.0), C(0.6, 0.042, -0.006)], 0.006 * s, 0.018 * s, 0.3),
    furrow(f, [C(0.2, 0, -0.08), C(0.42, 0, -0.07), C(0.55, 0, -0.06)], 0.006 * s, 0.018 * s, 0.3),
  ]);
  return { field: f, T, C, th, sh };
}

/** A bare foot. `toe` points along it, `up` out of the instep; `bend` lifts the heel over the toes (degrees). */
function foot(an, toe, up, side, s, bend = 0) {
  const f = V.norm(toe), n = V.norm(V.mad(up, f, -V.dot(up, f)));
  const o = side === 'L' ? 1 : -1, r = V.mul(V.cross(n, f), o);        // to the outer side
  // the sole lies 0.075 under the ankle; the toes may be bent up against it
  const H = 0.075, bx = 0.105, cb = Math.cos(bend * Math.PI / 180), sb = Math.sin(bend * Math.PI / 180);
  const P = (fw, out, h) => {
    let a = fw, b = h;
    if (fw > bx && bend) { const d = fw - bx, g = h - 0.012; a = bx + d * cb - g * sb; b = 0.012 + d * sb + g * cb; }
    return V.add(an, V.add(V.mul(f, a * s), V.add(V.mul(r, out * s), V.mul(n, (b - H) * s))));
  };
  const R = M3.fromAxes(V.mul(r, o), n, f);
  const parts = [
    ellipsoid(P(-0.03, 0, 0.032), [0.032 * s, 0.033 * s, 0.04 * s], R),
    cone(V.mad(an, n, 0.02 * s), P(-0.005, 0, 0.055), 0.031 * s, 0.036 * s),
    sphere(V.mad(V.mad(an, r, 0.028 * s), n, -0.012 * s), 0.0145 * s),
    sphere(V.mad(an, r, -0.029 * s), 0.0155 * s),
    ellipsoid(P(0.055, -0.004, 0.044), [0.038 * s, 0.03 * s, 0.07 * s], M3.mul(R, M3.rotX(16))),
    ellipsoid(P(0.115, -0.014, 0.024), [0.036 * s, 0.023 * s, 0.042 * s], R),
    ellipsoid(P(0.1, 0.022, 0.019), [0.03 * s, 0.019 * s, 0.05 * s], R),
    cone(P(-0.02, 0.014, 0.014), P(0.09, 0.03, 0.014), 0.014 * s, 0.014 * s),
  ];
  const cords = [[-0.026, 0.012], [-0.006, 0.013], [0.01, 0.012], [0.024, 0.01]].map(([x, h]) => [cord([[...P(0.03, 0.004, 0.066), 0.0055 * s], [...P(0.08, x * 0.7, 0.048 + h * 0.3), 0.0048 * s], [...P(0.135, x, 0.026 + h * 0.5), 0.0045 * s]], 6), 0.007 * s]);
  const toes = [[-0.03, 0.142, 0.058, 0.0165], [-0.006, 0.146, 0.052, 0.0115], [0.0125, 0.14, 0.045, 0.0108], [0.028, 0.13, 0.038, 0.01], [0.042, 0.115, 0.032, 0.0098]].map(([out, st, len, ra]) => {
    const a = P(st, out, ra * 1.3), m = P(st + len * 0.55, out * 1.04, ra * 1.25), b = P(st + len, out * 1.06, ra * 0.95);
    return union(0.003 * s, cone(a, m, ra * s * 1.0, ra * s * 0.97), cone(m, b, ra * s * 0.97, ra * s * 0.92), sphere(m, ra * s * 1.04));
  });
  return add(union(0.018 * s, ...parts), [...cords, ...toes.map((t) => [t, 0.007 * s])]);
}

/* ------------------------------------------------------------------------------------------------- hair */

/**
 * Curly hair on the skull of `W` (the head frame): short locks that spring from the scalp, `wind` blows them
 * (head frame), `len` metres. Built in the frame of the head for a head of natural size.
 */
export function curls({ n = 150, len = 0.055, wind = [0, 0, -0.4], seed = 1, line = 0.05, r = 0.0085, spring = 1 } = {}) {
  const groups = [[], [], [], [], [], [], [], []];
  for (let i = 0; i < n; i++) {
    const y = 1 - (i + 0.5) / n * 1.75, a = i * 2.39996, q = Math.sqrt(Math.max(0, 1 - y * y));
    const d = [Math.cos(a) * q, y, Math.sin(a) * q];
    // the face, the ears and the neck stay free
    const face = d[2] > 0.3 && d[1] < 0.24 + line - 0.25 * Math.abs(d[0]);
    if (face || d[1] < -0.62 || (Math.abs(d[0]) > 0.75 && d[1] < -0.15 && d[2] > -0.35)) continue;
    const c = [0, 0.035, -0.012], R = [0.077, 0.091, d[2] > 0 ? 0.095 + 0.016 * Math.min(1, d[2] * 1.6) : 0.095];
    const p = [c[0] + d[0] * R[0], c[1] + d[1] * R[1], c[2] + d[2] * R[2]];
    const nr = V.norm([d[0] / R[0], d[1] / R[1], d[2] / R[2]]);
    const h1 = hash(seed, i, 1), h2 = hash(seed, i, 2), h3 = hash(seed, i, 3);
    // the way the lock lies: down from the crown, blown by the wind, a random turn
    let t = V.add(V.add([0, -0.6, 0], wind), [(h1 - 0.5) * 1.1, (h2 - 0.5) * 0.8, (h3 - 0.5) * 1.1]);
    if (d[2] > 0.2) t = V.add(t, [d[0] * 0.9, 0.35, 0.2]);
    t = V.norm(V.mad(t, nr, -V.dot(t, nr)));
    const b = V.cross(nr, t), L = len * (0.75 + 0.6 * h2), turn = (h3 > 0.5 ? 1 : -1) * (2.4 + 1.8 * h1) * spring;
    for (let k = 0; k < 2; k++) {
      const pts = [];
      const off = (k - 0.5) * r * 1.15;
      for (let j = 0; j <= 8; j++) {
        const u = j / 8, an = turn * u * u;
        const dir = V.add(V.mul(t, Math.cos(an)), V.mul(b, Math.sin(an)));
        const prev = pts.length ? pts[pts.length - 1] : [...V.add(V.mad(p, nr, -0.002), V.mul(b, off)), 0];
        const lift = 0.35 * Math.sin(u * Math.PI) + 0.18;
        const q1 = V.add(prev.slice(0, 3), V.mul(V.add(dir, V.mul(nr, lift - 0.45 * u)), L / 8));
        pts.push([...(j ? q1 : prev.slice(0, 3)), r * (1.05 - 0.55 * u * u)]);
      }
      groups[(d[0] > 0 ? 1 : 0) + (d[1] > 0.1 ? 2 : 0) + (d[2] > 0 ? 4 : 0)].push(tube(pts));
    }
  }
  const cap = ellipsoid([0, 0.04, -0.014], [0.08, 0.092, 0.097]);
  const cut = carve(cap, [[ellipsoid([0, -0.03, 0.075], [0.075, 0.086, 0.07]), 0.01]]);
  return union(0.003, cut, ...groups.filter((g) => g.length).map((g) => union(0.0022, ...g)));
}

/**
 * Longer wavy hair that streams along `wind` (head frame) over the skull and hangs free where the skull ends.
 * @param {object} o n locks, `len` metres, `r` half width of a strand, `wave` how far a lock swings
 */
export function flowing({ n = 90, len = 0.13, wind = [0, -0.45, -1], seed = 1, line = 0.05, r = 0.0075, wave = 0.5, puff = 0.012 } = {}) {
  const groups = Array.from({ length: 8 }, () => []), c = [0, 0.036, -0.014], R0 = [0.081, 0.095, 0.103];
  for (let i = 0; i < n; i++) {
    const y = 1 - (i + 0.5) / n * 1.6, a = i * 2.39996 + 0.7, q = Math.sqrt(Math.max(0, 1 - y * y)), d = [Math.cos(a) * q, y, Math.sin(a) * q];
    if (d[2] > 0.3 && d[1] < 0.26 + line - 0.25 * Math.abs(d[0])) continue;
    if (d[1] < -0.5 || (Math.abs(d[0]) > 0.72 && d[1] < -0.02 && d[2] > -0.3)) continue;
    const H = (k) => hash(seed, i, k), L = len * (0.75 + 0.5 * H(1)), steps = 12, ph = H(2) * 6.28, front = Math.max(0, d[2]);
    let p = [c[0] + d[0] * R0[0], c[1] + d[1] * R0[1], c[2] + d[2] * R0[2] * (1 + 0.1 * front)];
    let dir = V.norm(V.add(wind, [(H(3) - 0.5) * 0.5 + d[0] * 0.5 * front, 0.9 * front + (H(4) - 0.5) * 0.3, 0]));
    const line2 = [p];
    for (let k = 1; k <= steps; k++) {
      const u = k / steps, e = V.norm([(p[0] - c[0]) / R0[0] ** 2, (p[1] - c[1]) / R0[1] ** 2, (p[2] - c[2]) / R0[2] ** 2]);
      let t = V.norm(V.mad(dir, e, -0.9 * V.dot(dir, e)));
      t = V.norm(V.mad(t, V.cross(e, t), wave * Math.cos(ph + u * 7.5)));
      p = V.mad(p, t, L / steps);
      const g = [(p[0] - c[0]) / R0[0], (p[1] - c[1]) / R0[1], (p[2] - c[2]) / R0[2]], l = V.len(g), want = 1 + (0.02 + puff * Math.sin(Math.PI * Math.min(1, u * 1.2)) + 0.05 * H(5) * u) / 0.09;
      if (l < want) p = [0, 1, 2].map((j) => c[j] + g[j] / l * want * R0[j]);
      dir = V.norm(V.lerp(dir, wind, 0.25));
      line2.push(p);
    }
    for (let k = 0; k < 3; k++) {
      const pts = line2.map((v, j) => {
        const u = j / steps, tt = V.norm(V.sub(line2[Math.min(steps, j + 1)], line2[Math.max(0, j - 1)])), e = V.norm(V.sub(v, c)), sd = V.cross(e, tt), w = r * (0.9 - 0.2 * u);
        return [...V.add(v, V.add(V.mul(sd, (k - 1) * w * 1.25), V.mul(e, k === 1 ? w * 0.35 : 0))), r * (1.1 - 0.62 * u * u) * (k === 1 ? 1.08 : 0.92)];
      });
      groups[(d[0] > 0 ? 1 : 0) + (d[1] > 0.1 ? 2 : 0) + (d[2] > 0 ? 4 : 0)].push(tube(pts));
    }
  }
  const cap = ellipsoid([0, 0.04, -0.014], [0.08, 0.092, 0.097]);
  const cut = carve(cap, [[ellipsoid([0, -0.03, 0.075], [0.075, 0.086, 0.07]), 0.01]]);
  return union(0.003, cut, ...groups.filter((g) => g.length).map((g) => union(0.0022, ...g)));
}

/**
 * Combed wavy hair that lies on the head as one mass: ridges that run back from the brow over the ears, swinging from side
 * to side, a heavy roll at the nape, and loose ends that curl along the hairline. `loose` locks tumble over the mass, falling
 * from the crown and blown along `wind` (head frame): the hair of a man in a fight. `thick` is the depth of the mass, `r` a lock.
 */
export function waved({ seed = 1, pitch = 0.0215, amp = 0.0052, wave = 0.0115, thick = 2.6, loose = 0, wind = [0, -0.3, -0.5], len = 0.075, r = 0.0105 } = {}) {
  const mass = union(0.022, ellipsoid([0, 0.04, -0.017], [0.0835 + 0.004 * thick, 0.0965 + 0.004 * thick, 0.1035 + 0.004 * thick]), ellipsoid([0, -0.034, -0.084], [0.066, 0.04, 0.038]));
  let f = carve(mass, [[ellipsoid([0, -0.022, 0.088], [0.074, 0.098, 0.08]), 0.012], [ellipsoid([0.075, -0.045, 0.012], [0.03, 0.05, 0.05]), 0.012], [ellipsoid([-0.075, -0.045, 0.012], [0.03, 0.05, 0.05]), 0.012]]);
  f = displace(f, (x, y, z) => {
    const v = Math.atan2(y - 0.03, z + 0.01), u = v < -1.6 ? v + Math.PI * 2 : v, n = noise3(x * 22 + seed, y * 22, z * 22);                 // along the comb, from the brow (0.6) over the crown to the nape (3.6)
    const t = (x * (1 + 0.5 * Math.abs(Math.sin(u))) + wave * Math.sin(u * 5.2 + 2.2 * n + seed)) / pitch + 0.8 * n, r = Math.abs(Math.sin(Math.PI * t));
    return amp * (1.5 * Math.pow(r, 0.85) - 0.9) + 0.005 * n;
  }, amp + 0.005, 0.02);
  const c = [0, 0.036, -0.014], R0 = [0.0796 + 0.004 * thick, 0.0926 + 0.004 * thick, 0.1006 + 0.004 * thick], list = [];
  const lay = (d, dir, L, r, i, fine = loose > 0) => {
    const pts = [];
    let p = [0, 1, 2].map((k) => c[k] + V.norm(d)[k] * R0[k]), t0 = V.norm(dir);
    const bend = (hash(seed, i, 7) > 0.5 ? 1 : -1) * (2.2 + 1.4 * hash(seed, i, 8));
    for (let k = 0; k <= 9; k++) {
      const u = k / 9, e = V.norm([(p[0] - c[0]) / R0[0] ** 2, (p[1] - c[1]) / R0[1] ** 2, (p[2] - c[2]) / R0[2] ** 2]), a = 0.7 * Math.sin(u * 5 + i) + bend * u * u * u;
      const t1 = V.norm(V.mad(t0, e, -0.95 * V.dot(t0, e))), tt = V.add(V.mul(t1, Math.cos(a)), V.mul(V.cross(e, t1), Math.sin(a)));
      pts.push([V.mad(p, e, 0.004 * Math.sin(u * 3)), V.cross(e, tt), e, r * (1.1 - 0.55 * u * u)]);
      p = V.mad(p, tt, L / 9);
    }
    if (!fine) { list.push(tube(pts.map(([q, , , w]) => [...q, w]))); return; }
    for (let k = -1; k <= 1; k++) list.push(tube(pts.map(([q, sd, e, w], j) => [...V.add(q, V.add(V.mul(sd, k * w * (0.85 - 0.5 * (j / 9) ** 2)), V.mul(e, k ? 0 : w * 0.45))), w * (0.68 - 0.3 * (j / 9) ** 3)])));
  };
  for (let i = 0; i < 26; i++) { const a = (-1 + 2 * i / 25) * 1.42, s = Math.sin(a), h = hash(seed, i, 1); lay([s * 0.95, 0.5 - 0.62 * Math.abs(s) ** 2.2, Math.cos(a)], [s * 0.6, 0.75 - 1.1 * Math.abs(s), -0.7], 0.058 + 0.03 * h, 0.0098, i); }                   // off the brow and the temples
  for (let i = 0; i < 24; i++) { const a = Math.PI * (0.56 + 0.88 * i / 23), h = hash(seed, i, 2), low = i % 2; lay([Math.sin(a), -0.32 - 0.2 * low - 0.12 * Math.abs(Math.cos(a)), Math.cos(a)], [0.5 * (h - 0.5), -0.8, 0.1], 0.055 + 0.025 * h, 0.0108, 40 + i); }     // the curled ends at the nape
  const tumble = [[], [], [], []];
  for (let i = 0; i < loose; i++) {
    const y = 1 - (i + 0.5) / loose * 1.5, a = i * 2.39996 + 0.4, q = Math.sqrt(Math.max(0, 1 - y * y)), d = [Math.cos(a) * q, y, Math.sin(a) * q], H = (k) => hash(seed, i, 20 + k);
    if ((d[2] > 0.3 && d[1] < 0.3 - 0.25 * Math.abs(d[0])) || (Math.abs(d[0]) > 0.72 && d[1] < -0.1 && d[2] > -0.3)) continue;
    const n0 = list.length;
    lay(d, [wind[0] + (H(1) - 0.5) * 1.3 + d[0] * 0.5, wind[1] - 0.35 + (d[2] > 0.3 ? 1.5 : 0) + (H(2) - 0.5) * 0.7, wind[2] + (H(3) - 0.5) * 1.1], len * (0.7 + 0.6 * H(4)), r * (0.95 + 0.4 * H(5)), 80 + i);
    tumble[(d[0] > 0 ? 1 : 0) + (d[1] > 0.3 ? 2 : 0)].push(...list.splice(n0));
  }
  return union(0.003, f, ...list, ...tumble.filter((g) => g.length).map((g) => union(0.0035, ...g)));
}

/* ------------------------------------------------------------------------------------------------- body */

/**
 * @param {object} o
 * @param {number} o.s
 * @param {number} [o.girth] fullness of the whole body @param {number} [o.brawn] swell of the muscles of the thighs and calves (1 = lean) @param {number} [o.lax] 0..1 softer passages between the muscles of the trunk
 * @param {number[]} o.pelvis middle between the hip joints @param {number[]} o.pelvisFront @param {number[]} [o.pelvisUp]
 * @param {number[]} o.neck pit of the neck (between the collar bones, inside) @param {number[]} o.chestFront
 * @param {{L: number[], R: number[]}} o.hip @param o.knee @param o.ankle @param o.sh @param o.el @param o.wr
 * @param {{L: object, R: object}} o.foot { toe, up, bend } @param {{L: number[], R: number[]}} o.kneeFront
 * @param {{L: object, R: object}} o.hand { dir, back, kind }
 * @param {{at: number[], look: number[], up: number[], hair?: object}} o.head at = middle of the skull
 */
export function man(o) {
  const s = o.s;
  const spineUp = V.norm(V.sub(o.neck, o.pelvis));
  const P = frame(o.pelvis, o.pelvisUp || spineUp, o.pelvisFront, s);
  const len = V.dist(o.neck, o.pelvis);
  const C0 = V.lerp(o.pelvis, o.neck, 0.64);
  const C = frame(V.add(C0, V.mul(V.norm(o.chestFront), -0.0 * s)), o.chestUp || V.lerp(spineUp, V.norm(V.sub(o.neck, C0)), 0.5), o.chestFront, s);
  void len;
  const e = (F, x, y, z, r, rot) => ellipsoid(F.at(x, y, z), r.map((v) => v * s * (1 + 0.045 * ((o.girth ?? 1) - 1))), rot ? M3.mul(F.R, rot) : F.R);
  const both = (fn) => [fn(1), fn(-1)];
  const mid = V.lerp(C.at(0, -0.12, 0), P.at(0, 0.1, 0), 0.5);
  const Mf = frame(mid, V.sub(C.o, P.o), V.lerp(C.z, P.z, 0.5), s);
  // ---- the bulk; `girth` 1 = a runner, 2.5 = a wrestler
  let f = union(0.04 * s,
    e(C, 0, 0, -0.004, [0.142, 0.175, 0.108]),
    e(C, 0, 0.1, -0.02, [0.155, 0.085, 0.082]),
    e(C, 0, 0.15, -0.03, [0.13, 0.05, 0.055]),
    e(Mf, 0, 0, 0.004, [0.135, 0.145, 0.099]),
    e(P, 0, 0.02, 0.0, [0.148, 0.1, 0.092]),
    e(P, 0, -0.03, 0.02, [0.1, 0.075, 0.075]),
    ...both((d) => e(P, 0.074 * d, -0.045, -0.045, [0.08, 0.09, 0.075])),
  );
  const hipL = leg(o.hip.L, o.knee.L, o.ankle.L, 'L', o.kneeFront.L, s, o.brawn), hipR = leg(o.hip.R, o.knee.R, o.ankle.R, 'R', o.kneeFront.R, s, o.brawn);
  for (const l of [hipL, hipR]) l.field = offset(l.field, 0.0055 * s * (o.girth ?? 1));
  const legs = { L: hipL, R: hipR }, arms = {};
  // shoulders: caps over the joints, the trapezius to the neck
  const nape = V.add(o.neck, V.add(V.mul(C.z, -0.05 * s), V.mul(C.y, 0.035 * s)));
  for (const q of ['L', 'R']) {
    const d = q === 'L' ? 1 : -1;
    const out = V.mul(C.x, d); out.front = C.z;
    const a = arm(o.sh[q], o.el[q], o.wr[q], out, s, o.flex?.[q] ?? 0.6);
    a.field = offset(a.field, 0.004 * s * (o.girth ?? 1));
    arms[q] = a;
    const S = o.sh[q], ad = V.norm(V.sub(o.el[q], S));
    const D = (z, w, l) => { // a head of the deltoid: from over the joint to the middle of the upper arm
      const from = V.add(S, V.add(V.mul(C.y, 0.034 * s), V.mul(C.z, z * s))), side = V.norm(V.add(V.mul(out, 0.9), V.add(V.mul(C.z, z * 14), V.mul(C.y, 0.55))));
      const sd = V.norm(V.mad(side, ad, -V.dot(side, ad)));
      const to = V.add(V.lerp(S, o.el[q], 0.48), V.mul(sd, 0.03 * s));
      const m = V.add(V.lerp(from, to, 0.45), V.mul(sd, 0.028 * s));
      return tube(spline([[...from, w * 0.7 * s], [...m, w * s], [...to, w * 0.5 * s]], l || 8));
    };
    f = add(f, [
      [union(0.014 * s, D(0.03, 0.033), D(0.0, 0.036), D(-0.032, 0.032)), 0.024 * s],
      [a.field, 0.024 * s],
      [cone(V.mad(nape, C.y, 0.03 * s), V.add(S, V.add(V.mul(C.y, 0.03 * s), V.mul(C.z, -0.012 * s))), 0.045 * s, 0.034 * s), 0.035 * s],
      [cone(V.mad(o.neck, C.x, 0.04 * d * s), V.add(S, V.add(V.mul(C.y, 0.008 * s), V.mul(C.z, -0.006 * s))), 0.042 * s, 0.04 * s), 0.035 * s],
      [cone(C.at(0.07 * d, 0.02, -0.06), V.mad(S, C.z, -0.02 * s), 0.05 * s, 0.04 * s), 0.04 * s],                     // behind the shoulder
      [cone(C.at(0.06 * d, 0.05, 0.045), V.mad(S, C.z, 0.01 * s), 0.045 * s, 0.036 * s), 0.035 * s],                   // chest into the arm
    ]);
  }
  f = add(f, [[hipL.field, 0.04 * s], [hipR.field, 0.04 * s]]);
  // ---- muscles of the trunk
  const lax = o.lax ?? 0;
  const line = (t) => V.lerp(C.at(0, -0.09, 0.115), P.at(0, -0.06, 0.09), t);        // down the front from the breastbone to the pubis
  const lx = (t, x) => V.add(line(t), V.mul(Mf.x, x * s));
  const parts = [];
  for (const d of [1, -1]) {
    const S = d > 0 ? o.sh.L : o.sh.R, el = d > 0 ? o.el.L : o.el.R;
    parts.push(
      [strap(f, [[...C.at(0.03 * d, 0.05, 0.13), 0.036 * s], [...C.at(0.085 * d, 0.045, 0.12), 0.05 * s], [...V.lerp(C.at(0.13 * d, 0.07, 0.09), V.mad(V.lerp(S, el, 0.12), C.z, 0.03 * s), 0.5), 0.036 * s], [...V.mad(V.lerp(S, el, 0.22), C.z, 0.03 * s), 0.022 * s]], 0.45), 0.02 * s],  // breast muscle
      [strap(f, [[...C.at(0.03 * d, 0.09, 0.11), 0.03 * s], [...C.at(0.08 * d, 0.095, 0.1), 0.036 * s], [...V.mad(S, C.z, 0.035 * s), 0.026 * s]], 0.6), 0.024 * s],
      [strap(f, [[...V.mad(V.lerp(S, el, 0.12), C.z, -0.03 * s), 0.028 * s], [...C.at(0.14 * d, 0.0, -0.05), 0.045 * s], [...C.at(0.115 * d, -0.09, -0.06), 0.04 * s], [...C.at(0.07 * d, -0.19, -0.075), 0.022 * s]], 0.5), 0.028 * s],  // latissimus
      [strap(f, [[...C.at(0.045 * d, 0.075, -0.11), 0.028 * s], [...C.at(0.085 * d, 0.05, -0.11), 0.044 * s], [...C.at(0.1 * d, -0.03, -0.1), 0.026 * s]], 0.5), 0.022 * s],   // shoulder blade
      [strap(f, [[...C.at(0.05 * d, 0.07, -0.115), 0.016 * s], [...V.mad(V.mad(S, C.z, -0.03 * s), C.y, 0.02 * s), 0.018 * s]], 0.45), 0.014 * s],
      [strap(f, [[...C.at(0.026 * d, 0.0, -0.12), 0.022 * s], [...V.lerp(C.at(0.028 * d, -0.16, -0.1), P.at(0.032 * d, 0.13, -0.09), 0.5), 0.032 * s], [...P.at(0.03 * d, 0.05, -0.1), 0.022 * s]], 0.45), 0.02 * s],  // the ropes beside the spine
      [strap(f, [[...C.at(0.128 * d, -0.13, 0.04), 0.022 * s], [...V.lerp(C.at(0.13 * d, -0.17, 0.02), P.at(0.13 * d, 0.12, 0.02), 0.6), 0.038 * s], [...P.at(0.128 * d, 0.062, 0.04), 0.026 * s]], 0.5), 0.022 * s],  // the flank above the hip
      [strap(f, [[...P.at(0.05 * d, 0.03, -0.09), 0.036 * s], [...P.at(0.085 * d, -0.03, -0.11), 0.052 * s], [...P.at(0.1 * d, -0.08, -0.09), 0.04 * s]], 0.62), 0.03 * s],   // buttock
      ...[0, 1, 2, 3].map((i) => [strap(f, [[...C.at((0.105 + i * 0.004) * d, 0.0 - i * 0.034, 0.085 - i * 0.004), 0.008 * s], [...C.at((0.128 + i * 0.002) * d, -0.012 - i * 0.034, 0.05), 0.017 * s], [...C.at(0.142 * d, 0.004 - i * 0.034, 0.004), 0.012 * s]], 0.26 + 0.3 * lax, 9), (0.01 + 0.012 * lax) * s]),   // the saw of the serratus
      ...[0.06, 0.235, 0.41, 0.66].map((t, i) => [ellipsoid(snap(f, lx(t, 0.031 * d), -(0.0065 + 0.0022 * lax) * s), [0.031 * s, (i === 3 ? 0.07 : 0.034) * s, 0.0165 * s], Mf.R), (0.016 + 0.008 * lax) * s]),
      [strap(f, [[...V.mad(o.neck, C.x, 0.012 * d * s).map((v, i) => v + C.z[i] * 0.03 * s), 0.01 * s], [...C.at(0.075 * d, 0.128, 0.075), 0.0085 * s], [...V.add(S, V.add(V.mul(C.y, 0.03 * s), V.mul(C.z, 0.012 * s))), 0.011 * s]], 0.2, 9), 0.014 * s],  // collar bone
    );
  }
  f = add(f, parts);
  // ---- furrows: breastbone, white line, the arch of the ribs, spine, hips
  const cut = (pts, r, k, l = 0.2) => furrow(f, pts, r * s, k * (1 + 0.4 * lax) * s, l + 0.22 * lax);
  f = carve(f, [
    cut([C.at(0, 0.1, 0.14), C.at(0, 0.02, 0.16), C.at(0, -0.07, 0.15)], 0.007, 0.024),
    cut([line(0.02), line(0.3), line(0.56)].map((p) => V.mad(p, Mf.z, 0.03 * s)), 0.005, 0.018),
    cut([C.at(0, 0.08, -0.16), C.at(0, -0.05, -0.16), V.lerp(C.at(0, -0.2, -0.13), P.at(0, 0.12, -0.13), 0.5), P.at(0, 0.03, -0.14)], 0.009, 0.03, 0.1),
    ...both((d) => cut([C.at(0.02 * d, -0.085, 0.15), C.at(0.07 * d, -0.115, 0.13), C.at(0.115 * d, -0.165, 0.08)], 0.0048, 0.024)),          // under the ribs
    ...both((d) => cut([P.at(0.14 * d, 0.045, 0.05), P.at(0.1 * d, -0.005, 0.1), P.at(0.045 * d, -0.06, 0.12)], 0.007, 0.024, 0.1)),          // the line of the groin
    ...both((d) => cut([lx(0.05, 0.066 * d), lx(0.35, 0.068 * d), lx(0.62, 0.066 * d)].map((p) => V.mad(p, Mf.z, 0.02 * s)), 0.006, 0.024, 0.3)),
    cut([P.at(0, 0.0, -0.17), P.at(0, -0.05, -0.18), P.at(0, -0.1, -0.12)], 0.01, 0.02, -0.1),
    [sphere(snap(f, line(0.53)), 0.0075 * s), 0.01 * s],                                                                       // navel
  ]);
  f = add(f, both((d) => [sphere(snap(f, C.at(0.098 * d, 0.012, 0.13)), 0.0055 * s), 0.004 * s]));
  // ---- hands and feet
  const hands = {};
  for (const q of ['L', 'R']) {
    const h = o.hand[q], hd = hand(o.wr[q], h.dir, h.back, q, h.kind, s);
    hands[q] = hd;
    const ft = o.foot[q];
    f = add(f, [[hd.field, 0.012 * s], [foot(o.ankle[q], ft.toe, ft.up || [0, 1, 0], q, s, ft.bend || 0), 0.014 * s]]);
  }
  // ---- neck and head
  const hz = V.norm(o.head.look), hy = V.norm(V.mad(o.head.up, hz, -V.dot(o.head.up, hz))), hx = V.cross(hy, hz), HR = M3.fromAxes(hx, hy, hz);
  const hs = s * (o.head.size ?? 0.97);
  const Hd = (p) => V.add(o.head.at, M3.apply(HR, V.mul(p, hs)));
  const pit = V.mad(o.neck, C.z, 0.034 * s);
  f = add(f, [
    [cone(V.mad(o.neck, C.z, -0.018 * s), Hd([0, -0.03, -0.02]), 0.06 * s, 0.054 * s), 0.03 * s],
    [cone(nape, Hd([0, -0.02, -0.06]), 0.04 * s, 0.036 * s), 0.03 * s],
    ...both((d) => [cord([[...Hd([0.062 * d, -0.045, -0.02]), 0.0135 * s], [...V.lerp(Hd([0.05 * d, -0.09, 0.01]), pit, 0.45), 0.015 * s], [...V.mad(pit, C.x, 0.014 * d * s), 0.009 * s]]), 0.012 * s]),
    [sphere(V.lerp(Hd([0, -0.11, 0.03]), pit, 0.4), 0.017 * s), 0.014 * s],
  ]);
  const face = o.head.face || (o.head.visage ? youthFace(o.head.visage) : null) || headClay({ cheek: 0.55, jaw: 0.94, mouth: 1.2, pout: 0.001, smile: -0.0012, lidU: 24, lidL: 14, brow: 1, open: 0.6, ...(o.head.features || {}) });
  const hair = o.head.hairField || (o.head.hair?.locks ? locks(o.head.hair.locks) : o.head.hair?.flow ? flowing(o.head.hair) : o.head.hair?.waved ? waved(o.head.hair) : curls(o.head.hair || {}));
  const local = union(0.004, face, hair);
  f = add(f, [[posed(local, HR, o.head.at, hs), 0.014 * s]]);
  return { field: f, C, P, M: Mf, arms, legs, hands, Hd, s };
}

/**
 * The calm face of a classical youth: whole lips, the upper lid drawn clearly over a blank eye, a straight nose out of the forehead.
 * `o` are the measures of `visage` (scripts/garden-statues/lib/visage.js) that make one youth different from another.
 */
export function youthFace(o = {}) {
  const f = visage({
    male: 0.55, width: 1.0, jaw: 1.03, taper: 1.05, cheek: 0.0035, chin: 0.0065, bone: 0.0022, ...o,
    eye: { open: 0.0112, lid: 0.0024, fold: 0.002, w: 0.0172, ...o.eye }, brow: { edge: 0.85, deep: 0.0125, out: 0.0038, ...o.brow },
    nose: { root: 0.0135, tip: 0.0268, bridge: 0.0072, wings: 0.0168, ...o.nose }, mouth: { w: 0.0215, upper: 0.0078, lower: 0.0094, full: 0.0056, part: 0.0026, smile: -0.0004, ...o.mouth },
  });
  // ears, half under the hair
  const g = add(f, [1, -1].map((s) => [ellipsoid([0.0735 * s, -0.004, -0.004], [0.0075, 0.03, 0.017], M3.euler(-18 * s, 0, 8 * s)), 0.004]));
  return carve(g, [1, -1].map((s) => [ellipsoid([0.0805 * s, -0.002, 0.0], [0.005, 0.018, 0.009], M3.euler(-18 * s, 0, 8 * s)), 0.004]));
}

/** A field built in a local frame, set into the world by rotation R, origin and scale. */
export function posed(field, R, at, s) {
  const inv = 1 / s, [a0, a1, a2, a3, a4, a5, a6, a7, a8] = R, [ox, oy, oz] = at;
  const f = (x, y, z, lim = 1e9) => { const qx = (x - ox) * inv, qy = (y - oy) * inv, qz = (z - oz) * inv; return field(a0 * qx + a3 * qy + a6 * qz, a1 * qx + a4 * qy + a7 * qz, a2 * qx + a5 * qy + a8 * qz, lim * inv) * s; };
  const b = field.b, lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let c = 0; c < 8; c++) {
    const w = V.add(at, M3.apply(R, [b[c & 1 ? 3 : 0] * s, b[c & 2 ? 4 : 1] * s, b[c & 4 ? 5 : 2] * s]));
    for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], w[i]); hi[i] = Math.max(hi[i], w[i]); }
  }
  f.b = [...lo, ...hi];
  f.slack = (field.slack || 0) * s;
  f.local = field.local ? (c, r) => { const q = [c[0] - ox, c[1] - oy, c[2] - oz]; return posed(field.local([a0 * q[0] + a3 * q[1] + a6 * q[2], a1 * q[0] + a4 * q[1] + a7 * q[2], a2 * q[0] + a5 * q[1] + a8 * q[2]].map((v) => v * inv), r * inv), R, at, s); } : null;
  return f;
}
