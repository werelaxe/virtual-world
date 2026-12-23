/**
 * The big cat pressed in clay (clay.js): the carved step of the kit's lions, winged lions and sphinx bodies. It
 * stands on the same skeleton as the lofted steps (cat.js `skeleton`), so the silhouette stays when a walker comes
 * near and the lofts give way to the carving; what is new is anatomy: the shoulder blade and the triceps over the
 * elbow, the corded forearm, ribs and the drawn-in flank, the haunch with its two great muscles, the knee cap, the
 * heel and its tendon, paws with knuckled toes and claws in their sheaths.
 *
 * `pressBody(C, S, o)` presses trunk, legs, paws and tail on the clay `C`; the head is in face.js and the mane in
 * locks.js. `bodyRegions` gives the boxes the skin is taken in. All lengths are in units of `u = S.u`.
 */
import { add, sub, madd, norm, cross, dot, smooth, mix, DEG, prng } from '../../src/world/landmark/kit/beast/mesh.js';
import { LEG_R, trunkRelief } from '../../src/world/landmark/kit/beast/cat.js';

const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/** The trunk from the rump to the base of the skull, with ribs, flanks, the furrow of the spine, the chest. */
function trunk(C, S, o) {
  const u = S.u;
  const st = S.st;
  const lean = o.lean === undefined ? 0.6 : o.lean;
  C.chain(st.map((q) => q.p), st.map((q, i) => [i, q.w, q.up, q.lo]), { x: st.map((q) => q.x || [1, 0, 0]), n: 14, disp: trunkRelief(u, 0), flow: o.flow });
  const T = S.trunk;
  // the ribs: furrows round the cage, deepest low on the flank (pressed one by one: as a relief of the trunk they broke
  // where its sections cross on the inside of the bend)
  if (lean > 0) for (const s of [-1, 1]) for (let i = 0; i < 5; i++) {
    const q = 4.05 + i * 0.36, r = [0.02 * u, 0.02 * u, 0.02 * u];
    const a = T.at(q + 0.12, s * 1.25), b = T.at(q, s * 1.75), c = T.at(q - 0.02, s * 2.2);
    C.dent(a, r, -0.006 * u * lean, { to: b });
    C.dent(b, r, -0.011 * u * lean, { to: c });
  }
  // the hip bones: the back is square at the croup
  for (const s of [-1, 1]) {
    C.ell(T.at(2.25, s * 0.75, -0.035 * u), 0.055 * u, { k: 0.08 * u });
    // the breast: two masses with a furrow between them, over the forelegs
    if (o.breast !== false) C.muscle(T.at(8.1, Math.PI - s * 0.55, -0.05 * u), T.at(6.2, Math.PI - s * 0.75, -0.05 * u), 0.085 * u, 0.07 * u, T.normal(7, Math.PI - s * 0.6), { k: 0.06 * u });
    // the fold of skin from the flank to the knee
    const knee = S.legs.H[s][1];
    const fl = T.at(3.7, s * 2.25, -0.02 * u);
    if (S.pose === 'stand') C.muscle(fl, lerp(fl, knee, 0.8), 0.03 * u, 0.045 * u, [0, 0, 1], { k: 0.07 * u });
  }
  if (o.breast !== false) C.dent(T.at(8, Math.PI), [0.03 * u, 0.06 * u, 0.04 * u], -0.018 * u, { to: T.at(6, Math.PI) });
}

/** A foreleg (kind 'F') on the side `s`. */
function foreleg(C, S, s, o) {
  const u = S.u, k = o.brawn || 1;
  const A = S.legs.F[s];
  const X = [s, 0, 0];
  const J = A;
  const d = sub(J[2], J[0]);
  const foot = madd(J[0], d, dot(sub(J[1], J[0]), d) / (dot(d, d) || 1e-9));
  const off = sub(J[1], foot);
  const swell = Math.hypot(off[1], off[2]) * 0.62;
  const mid = [J[1][0], foot[1] + off[1] * 0.3, foot[2] + off[2] * 0.3];
  const pts = [J[0], mid, J[2], J[3], J[4]];
  const g2 = (v) => Math.exp(-(((v - 1) / 0.55) ** 2));
  const st = LEG_R.F.map((r) => [r[0], r[1] * u * k * 0.94, (r[2] * u + swell / k * g2(r[0])) * k * 0.94, r[3] * u * k * 0.92]);
  C.chain(pts, st, { k: (o.melt || 0.06) * u, n: o.melt ? 8 : 4 });
  const [sh, ps, el, wr, pr] = A;
  // the beasts of the East have pillars for legs, without the anatomy
  if (o.plain) {
    C.ell(wr, [0.09 * u * k, 0.06 * u * k, 0.075 * u * k], { k: 0.04 * u });
    return;
  }
  // the direction "back" of the upper arm and of the forearm, in the plane of the leg
  const arm = norm(sub(el, ps)), fore = norm(sub(wr, el));
  const backA = norm(cross(X, arm));
  const bA = backA[2] < 0 ? backA : [-backA[0], -backA[1], -backA[2]];
  const backF = norm(cross(X, fore));
  const bF = backF[2] < 0 ? backF : [-backF[0], -backF[1], -backF[2]];
  const out = 0.052 * u * k;
  // the shoulder blade's ridge with a muscle before and behind it
  const blade = lerp(sh, ps, 0.5);
  C.muscle(madd(lerp(sh, ps, 0.02), X, out * 0.9), madd(madd(ps, X, out * 0.75), bA, 0.01 * u), 0.05 * u * k, 0.045 * u * k, X, { k: 0.035 * u });
  C.muscle(add(madd(lerp(sh, el, 0.3), X, out), [0, 0, -0.05 * u]), madd(madd(el, X, out * 0.55), bA, 0.02 * u), 0.068 * u * k, 0.05 * u * k, X, { k: 0.03 * u });
  C.dent(add(madd(blade, X, out * 1.9), [0, 0, -0.035 * u]), [0.03 * u, 0.028 * u, 0.028 * u], -0.013 * u, { to: madd(madd(lerp(ps, el, 0.75), X, out * 1.6), bA, 0.0) });
  // the elbow
  C.ell(madd(madd(el, bA, 0.03 * u), X, 0.015 * u), 0.05 * u * k, { k: 0.035 * u });
  // the forearm: the extensors in front and outside, the flexors behind, the tendons down to the wrist
  C.muscle(madd(madd(el, X, 0.035 * u * k), bF, -0.02 * u), madd(madd(lerp(el, wr, 0.78), X, 0.018 * u), bF, -0.024 * u), 0.05 * u * k, 0.042 * u * k, X, { k: 0.025 * u });
  C.muscle(madd(madd(el, X, 0.012 * u * k), bF, 0.03 * u), madd(lerp(el, wr, 0.85), bF, 0.04 * u), 0.04 * u * k, 0.045 * u * k, bF, { k: 0.03 * u });
  C.dent(madd(madd(lerp(el, wr, 0.12), X, 0.085 * u * k), bF, 0.018 * u), [0.036 * u, 0.036 * u, 0.036 * u], -0.005 * u, { to: madd(madd(lerp(el, wr, 0.88), X, 0.075 * u * k), bF, 0.02 * u) });
  C.dent(madd(madd(lerp(el, wr, 0.3), X, 0.05 * u * k), bF, -0.07 * u * k), [0.018 * u, 0.018 * u, 0.018 * u], -0.008 * u, { to: madd(madd(lerp(el, wr, 0.9), X, 0.03 * u * k), bF, -0.07 * u * k) });
  // the wrist and the pad behind it
  C.ell(madd(wr, bF, -0.018 * u), [0.076 * u * k, 0.05 * u * k, 0.062 * u * k], { k: 0.03 * u });
  C.ell(madd(lerp(el, wr, 0.93), bF, 0.07 * u * k), 0.024 * u * k, { k: 0.03 * u });
  void pr;
}

/** A hind leg on the side `s`: two masses that lie on each other where the leg is folded. */
function hindleg(C, S, s, o) {
  const u = S.u, k = o.brawn || 1;
  const B = S.legs.H[s];
  const X = [s, 0, 0];
  const folded = S.pose !== 'stand';
  const rows = (a, b) => LEG_R.H.filter((r) => r[0] >= a - 1e-6 && r[0] <= b + 1e-6).map((r) => [r[0] - a, r[1] * u * k * 0.95, r[2] * u * k * 0.93, r[3] * u * k * 0.93]);
  if (folded) {
    C.chain([B[0], B[1]], rows(0, 1), { k: 0.08 * u, n: 5 });
    C.chain([B[1], B[2]], rows(1, 2), { k: 0.022 * u, n: 5 });
    C.chain([B[2], B[3]], rows(2, 3), { k: 0.03 * u, n: 4 });
  } else C.chain(B, rows(0, 3), { k: 0.08 * u, n: 5 });
  if (o.plain) return;
  const [hip, kn, hk, pr] = B;
  const th = norm(sub(kn, hip)), sh = norm(sub(hk, kn));
  const fw = (dir) => {
    const v = norm(cross(X, dir));
    return v;
  };
  // "front" of the thigh: away from the shank
  let fT = fw(th);
  if (dot(fT, sub(hk, kn)) > 0) fT = [-fT[0], -fT[1], -fT[2]];
  let bS = fw(sh);
  if (dot(bS, sub(hip, kn)) < 0) bS = [-bS[0], -bS[1], -bS[2]];
  const out = 0.07 * u * k;
  // the great muscle in front of the thigh, the one behind it, the furrow between them
  C.muscle(madd(madd(lerp(hip, kn, 0.05), X, out * 0.7), fT, 0.07 * u), madd(madd(kn, X, out * 0.35), fT, 0.03 * u), 0.085 * u * k, 0.06 * u * k, X, { k: 0.035 * u });
  C.muscle(madd(madd(hip, X, out * 0.8), fT, -0.07 * u), madd(madd(lerp(kn, hk, 0.3), X, out * 0.6), bS, 0.01 * u), 0.085 * u * k, 0.055 * u * k, X, { k: 0.035 * u });
  C.dent(madd(madd(lerp(hip, kn, 0.1), X, out * 1.75), fT, 0.005 * u), [0.03 * u, 0.03 * u, 0.03 * u], -0.015 * u, { to: madd(madd(lerp(hip, kn, 0.88), X, out * 1.35), fT, 0.0) });
  // the seat bone and the muscle over the hip
  C.ell(madd(hip, X, 0.03 * u), [0.09 * u * k, 0.12 * u * k, 0.12 * u * k], { k: 0.08 * u });
  // the knee cap and the hollow behind it
  C.ell(madd(madd(kn, th, 0.045 * u), X, 0.004 * u), [0.052 * u * k, 0.06 * u * k, 0.06 * u * k], { k: 0.03 * u });
  // the calf, the heel and its tendon, the furrow in front of the tendon
  C.muscle(madd(lerp(kn, hk, 0.06), X, 0.03 * u), madd(madd(lerp(kn, hk, 0.68), X, 0.012 * u), bS, 0.012 * u), 0.058 * u * k, 0.06 * u * k, X, { k: 0.028 * u });
  const heel = madd(madd(hk, sh, 0.035 * u), bS, 0.03 * u);
  C.ell(heel, 0.047 * u * k, { k: 0.03 * u });
  C.chain([madd(lerp(kn, hk, 0.5), bS, 0.055 * u * k), madd(heel, bS, 0.008 * u)], [[0, 0.03 * u * k], [1, 0.032 * u * k]], { k: 0.025 * u });
  C.dent(madd(madd(lerp(kn, hk, 0.62), X, 0.07 * u * k), bS, 0.02 * u), [0.02 * u, 0.02 * u, 0.02 * u], -0.012 * u, { to: madd(madd(lerp(kn, hk, 0.95), X, 0.06 * u * k), bS, 0.014 * u) });
  // the tendons over the long bones of the foot
  C.dent(madd(madd(lerp(hk, pr, 0.25), X, 0.07 * u * k), [0, 1, 0], 0.01 * u), [0.016 * u, 0.016 * u, 0.016 * u], -0.008 * u, { to: madd(madd(lerp(hk, pr, 0.95), X, 0.07 * u * k), [0, 1, 0], 0.01 * u) });
}

/**
 * The frame of a paw: `P(x, y, z)` (across, up from the ground, forward), its half width, length and height. Same
 * placing as the lofted paw of cat.js. `o.high`: its height, 1; `o.long`: its length, 1.
 */
function pawFrame(S, kind, s, o = {}) {
  const u = S.u;
  const pts = S.legs[kind][s];
  const root = pts[pts.length - 1];
  const up = norm(o.up || [0, 1, 0]);
  let fwd = o.fwd || [0, 0, 1];
  fwd = norm(madd(fwd, up, -dot(fwd, up)), [0, 0, 1]);
  const X = cross(up, fwd);
  const k = (kind === 'F' ? 1 : 0.9) * (o.size || 1);
  const drop = o.ground === undefined ? root[1] : o.ground;
  const base = madd(root, up, -drop);
  return { X, up, fwd, W: 0.225 * u * k, L: 0.235 * u * k * (o.long || 1), H: 0.14 * u * k * (o.high || 1), base, P: (x, y, z) => madd(madd(madd(base, X, x), up, y), fwd, z), size: k };
}

/**
 * A paw: the instep, four toes with a high knuckle and a rounded last joint, claws in their sheaths, the thumb.
 * `o.cleft` (0 .. 1, below 1: shallow furrows between the toes, as in granite, in place of the deep clefts).
 * `o.web`: a closed paw, its toes side by side without a gap.
 * `o.cut: 'egypt'`: the long straight-toed paw of the pharaohs' lions.
 */
export function paw(C, S, kind, s, o) {
  const u = S.u;
  const f = pawFrame(S, kind, s, o);
  const { P, W, L, H, X, up, fwd } = f;
  const ax = [X, up, fwd];
  const k = 0.024 * u * f.size;
  if (o.cut === 'egypt') {
    // the paw of an Egyptian lion: a long low block, four straight toes side by side, parted by saw-cut grooves, blunt in
    // front with a flat nail each
    const w = W * 0.117;
    C.chain([P(0, H * 0.52, -L * 0.35), P(0, H * 0.5, L * 0.3), P(0, H * 0.42, L * 0.62)], [[0, W * 0.42, H * 0.5], [1, W * 0.47, H * 0.46], [2, W * 0.46, H * 0.36]], { x: X, n: 4, k: 0.03 * u, cap: 0.3 });
    for (const [tx, tl] of [[-0.36, 0.93], [-0.12, 1], [0.12, 1], [0.36, 0.93]]) {
      const q = (z, y) => P(tx * W * (0.94 + 0.06 * (z / L)), y, z * tl);
      C.chain([q(L * 0.25, H * 0.56), q(L * 0.62, H * 0.6), q(L * 0.9, H * 0.52), q(L * 1.0, H * 0.4)], [[0, w * 0.95, H * 0.36], [1, w * 1.03, H * 0.38], [2, w * 1.05, H * 0.42], [3, w * 0.98, H * 0.34]], { k: 0.007 * u, n: 4, x: X, cap: 0.35 });
      C.box(q(L * 1.035, H * 0.6), [w * 0.62, H * 0.17, 0.006 * u], { ax, k: 0.006 * u, round: 0.005 * u });
    }
    for (const c of [-0.24, 0, 0.24]) C.crease([P(c * W * 0.94, H * 0.98, L * 0.3), P(c * W * 0.97, H * 0.96, L * 0.6), P(c * W, H * 0.8, L * 0.9), P(c * W, H * 0.35, L * 1.0)], [0.012 * u, 0.03 * u, 0.02 * u], -0.012 * u);
    return;
  }
  // the instep: a wedge that falls from the leg to the roots of the toes
  C.ell(P(0, H * 0.62, L * 0.16), [W * 0.44, H * 0.66, L * 0.42], { ax, k: 0.045 * u });
  C.ell(P(0, H * 0.5, L * 0.42), [W * 0.48, H * 0.52, L * 0.36], { ax, k: 0.03 * u });
  // four toes, short and thick: the high knuckle, the last joint falling steeply, the ball it stands on
  const fan = o.web ? 0.3 : 1, toes = [[-0.35, -13 * fan, 0.88], [-0.12, -4 * fan, 1.0], [0.12, 4 * fan, 1.0], [0.35, 13 * fan, 0.88]];
  if (o.web) C.ell(P(0, H * 0.36, L * 0.68), [W * 0.5, H * 0.4, L * 0.3], { ax, k: 0.02 * u });
  for (const [tx, fan, tl] of toes) {
    const ca = Math.cos(fan * DEG), sa = Math.sin(fan * DEG);
    const q = (z, y) => P(tx * W + sa * (z - L * 0.4), y, L * 0.4 + ca * (z - L * 0.4));
    const r = W * 0.155;
    C.chain([q(L * 0.42, H * 0.7), q(L * 0.68 * tl, H * 0.74), q(L * 0.9 * tl, H * 0.42), q(L * 0.95 * tl, H * 0.3)], [[0, r * 0.8, r * 0.9], [1, r * 1.05, r * 1.12], [2, r * 1.06, r * 1.0], [3, r * 0.95, r * 0.9]], { k, n: 3, x: X });
    C.ell(q(L * 0.92 * tl, H * 0.34), [r * 1.1, H * 0.34, r * 1.15], { ax, k: k * 0.8 });
    if (o.claws === false) continue;
    // the skin of the sheath over the claw, and the claw
    C.ell(q(L * 1.02 * tl, H * 0.4), [r * 0.52, r * 0.55, r * 0.6], { ax, k: k * 0.8 });
    C.chain([q(L * 1.05 * tl, H * 0.36), q(L * 1.13 * tl, H * 0.22), q(L * 1.14 * tl, H * 0.07)], [[0, r * 0.3, r * 0.34], [1, r * 0.22, r * 0.26], [2, r * 0.09, r * 0.1]], { k: k * 0.25, n: 2, x: X });
  }
  // the clefts between the toes; in granite the last joint is a knob of its own under the knuckle
  if (o.cleft < 1) for (const [tx, fan, tl] of toes) {
    const sa = Math.sin(fan * DEG), x = tx * W + sa * L * 0.55;
    C.ell(P(x, H * 0.27, L * 0.97 * tl), [W * 0.125, H * 0.27, L * 0.13], { ax, k: k * 0.4 });
    C.dent(P(x - W * 0.1, H * 0.56, L * 1.03 * tl), 0.016 * u, -0.012 * u, { to: P(x + W * 0.1, H * 0.56, L * 1.03 * tl) });
  }
  const cf = o.cleft === undefined ? 1 : o.cleft;
  for (const c of [-0.25, 0, 0.25]) {
    const w = 0.0055 * u * f.size;
    if (cf < 1) {
      C.crease([P(c * W * 0.92, H * 1.0, L * mix(0.7, 0.56, cf)), P(c * W, H * 0.85, L * 0.82), P(c * W * 1.06, H * 0.45, L * 0.97), P(c * W * 1.1, H * 0.05, L * 1.0)], [0.016 * u, 0.03 * u, 0.02 * u], -0.03 * u * mix(0.4, 1, cf));
      continue;
    }
    C.chain([P(c * W * 0.92, H * 1.06, L * 0.56), P(c * W, H * 0.9, L * 0.78), P(c * W * 1.08, H * 0.45, L * 0.98), P(c * W * 1.12, H * 0.0, L * 1.02)], [[0, w * 0.5, w], [1, w, H * 0.12], [2, w, H * 0.24], [3, w, H * 0.26]], { k: 0.016 * u, cut: true, n: 3, x: X });
  }
  if (kind === 'F') {
    // the thumb, high on the inner side
    C.ell(P(-s * W * 0.43, H * 0.9, L * 0.16), [W * 0.1, H * 0.22, L * 0.17], { ax, k: 0.035 * u });
  }
}

/** The options of the paw of the foreleg `s` (flat on the ground, or on the ball). */
function pawOptions(S, s, o) {
  const A = S.legs.F[s];
  if (S.ball && S.ballSide === s) {
    const top = S.ball.c[1] + S.ball.r;
    return { ...(o.pawF || {}), up: norm([0, 1, 0.25]), fwd: [0, -0.25, 1], ground: Math.max(0.04 * S.u, A[4][1] - top + 0.03 * S.u) };
  }
  const fwd = S.pose === 'lie' ? norm([A[4][0] - A[3][0], 0, A[4][2] - A[3][2]], [0, 0, 1]) : [0, 0, 1];
  return { fwd, ...(o.pawF || {}) };
}

/** The tail and its tuft: a bundle of locks. */
function tail(C, S, o) {
  const u = S.u;
  const pts = S.tail;
  const n = pts.length - 1;
  C.chain(pts, [[0, 0.056 * u], [n * 0.3, 0.043 * u], [n, 0.031 * u]], { k: 0.03 * u, n: 4 });
  if (o.tuft === false) return;
  const a = pts[n - 1], b = pts[n];
  const d = norm(sub(b, a));
  const side = norm(cross([0, 1, 0.2], d), [1, 0, 0]);
  const up = cross(d, side);
  const rnd = prng((o.seed | 0) + 911);
  C.chain([madd(b, d, -0.02 * u), madd(b, d, 0.06 * u), madd(b, d, 0.14 * u)], [[0, 0.036 * u], [1, 0.058 * u], [2, 0.02 * u]], { k: 0.02 * u });
  const m = 7;
  for (let i = 0; i < m; i++) {
    const ang = (i / m) * Math.PI * 2 + rnd() * 0.4;
    const o1 = add(madd([0, 0, 0], side, Math.cos(ang)), madd([0, 0, 0], up, Math.sin(ang)));
    const tw = norm(cross(d, o1));
    const L = (0.16 + 0.05 * rnd()) * u;
    const w = 0.026 * u;
    C.chain([madd(madd(b, d, -0.01 * u), o1, 0.02 * u), madd(madd(madd(b, d, L * 0.4), o1, 0.05 * u), tw, 0.012 * u), madd(madd(madd(b, d, L * 0.8), o1, 0.034 * u), tw, -0.008 * u), madd(madd(madd(b, d, L * 1.1), o1, 0.02 * u), tw, 0.018 * u)], [[0, w * 0.6, w * 0.5], [1, w, w * 0.8], [2, w * 0.8, w * 0.7], [3, w * 0.15, w * 0.15]], { k: 0.005 * u, n: 3, x: tw, strands: 2, sd: 0.006 * u });
  }
}

/**
 * Press the body. `o` as `drawBody` of cat.js: `lean`, `brawn`, `pawF`, `pawH`, `tail: false`, `tuft: false`,
 * `forelegs: false`, `orb: false`, `seed`; `hollow(C, S)` works on the body before the paws are pressed on; `flow: true`:
 * the relief of the trunk without a step at its joints (clay.js; set it for a new beast).
 */
export function pressBody(C, S, o = {}) {
  trunk(C, S, o);
  for (const s of [-1, 1]) {
    if (o.forelegs !== false) foreleg(C, S, s, o);
    hindleg(C, S, s, o);
  }
  if (o.tail !== false) tail(C, S, o);
  // what is cut out of the body and the legs before the paws are laid on the ground (`o.hollow`)
  if (o.hollow) o.hollow(C, S);
  // the ball first, then the paw on it: the toes lie over its curve
  if (S.ball && o.orb !== false) C.ell(S.ball.c, S.ball.r, { k: 0.002 * S.u });
  for (const s of [-1, 1]) {
    if (o.forelegs !== false) paw(C, S, 'F', s, { claws: o.claws, ...pawOptions(S, s, o) });
    paw(C, S, 'H', s, { claws: o.claws, ...(o.pawH || {}) });
  }
}

/** The boxes the skin of the body is taken in: the paws finely, the rest coarsely. `q` scales the cells. */
export function bodyRegions(C, S, o = {}, q = 1) {
  const u = S.u;
  const list = [];
  for (const s of [-1, 1]) {
    for (const kind of ['F', 'H']) {
      if (kind === 'F' && o.forelegs === false) continue;
      const f = pawFrame(S, kind, s, kind === 'F' ? pawOptions(S, s, o) : o.pawH || {});
      list.push({ c: f.P(0, f.H * 0.42, f.L * 0.66), half: [f.W * 0.66, f.H * 0.66, f.L * 0.62], ax: [f.X, f.up, f.fwd], cell: 0.0125 * u * q });
    }
  }
  const b = C.bounds();
  const c = [0, 1, 2].map((i) => (b.lo[i] + b.hi[i]) / 2);
  list.push({ c, half: [0, 1, 2].map((i) => (b.hi[i] - b.lo[i]) / 2 + 0.05 * u), cell: 0.026 * u * q });
  return list;
}

export { lerp, smooth, mix };
