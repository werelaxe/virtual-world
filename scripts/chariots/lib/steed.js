/**
 * A chariot horse in clay: the pose is given in the words of the kit horse (src/world/landmark/kit/horse: `pitch`, `FL`,
 * `HL`, `neck`, `arch`, `head`, `turn` ...), its rig carries the points of a standing horse into that pose, and the
 * stallion of the horse tamers (scripts/horse-tamers/lib/horse.js) is modelled on those points. The teams on the roofs are
 * seen from the front and from below on every photograph, so there are no side views to read the joints from; a
 * pose in angles is tried until the front view agrees.
 *
 * Frame: metres, +z the way the horse goes, +x its left, y = 0 under the standing hooves.
 */
import { limb } from '../../garden-statues/lib/anatomy.js';
import { V, M3, union, add, move, ellipsoid, sphere, cone, hash, spline, plane, intersect, offset } from '../../horse-tamers/lib/sdf.js';
import { horse, hooves, skin, throatFolds, lock, tress, snap } from '../../horse-tamers/lib/horse.js';
import { poseOf } from '../../../src/world/landmark/kit/horse/index.js';
import { restOf, PART } from '../../../src/world/landmark/kit/horse/anatomy.js';
import { solvePose, skinPoint, rx } from '../../../src/world/landmark/kit/horse/rig.js';
import { createKit } from '../../../src/world/landmark/kit/index.js';
import { mark } from './keep.js';
import { horsePoints } from '../../equestrian/lib/horse.js';

createKit(); // the key points of the kit horse are found by drawing it

/**
 * The joints and sections of `horse(o)` for a kit pose.
 * @param {{h: number, build?: *, pose: Object, muscle?: number, ribs?: number, open?: number, flare?: number, ears?: Object, roll?: number, thin?: number, heft?: Object}} o `heft` { fore, hind, quarter, hoof }: how stout the legs and the haunches are, see `horse`
 */
export function points(o) {
  const h = o.h, R = restOf(o.build), B = R.B, sy = R.sy, S = solvePose(R, poseOf(o.pose, R)), s = h / 1.6;
  const M = (p) => [p[0] * h, p[1] * h, p[2] * h];
  const at = (p, part = PART.trunk) => M(skinPoint(S, p, part, 1, 0));
  const T = (x, y, z) => at([x, sy(y), z], PART.rigid);
  const seg = (name, depth, q) => {
    const L = S.rest[name], st = S.legs[name], th = st.th;
    let p = [q[0] * L.side, sy(q[1]), q[2]];
    const J = L.front ? [L.root, st.knee || L.knee, st.fet || L.fet, L.cof] : [L.root, L.stifle, st.hock || L.hock, st.fet || L.fet, L.cof];
    for (let d = Math.min(depth, J.length - 1); d >= 0; d--) p = rx(p, J[d], th[d]);
    if (st.delta && (st.delta[1] || st.delta[2])) p = [p[0], p[1] + st.delta[1], p[2] + st.delta[2]];
    return at(p, PART.rigid);
  };
  const cx = 1 + (B.chest - 1) * 0.8, qx = 1 + (B.quarters - 1) * 0.8;
  const row = (i) => { const [zt, yt, zb, yb, w] = R.trunk[i]; return { top: at([0, yt, zt]), bot: at([0, yb, zb]), w: w * 1.6 * (i > 2 && i < 12 ? o.fat ?? 1 : 1) }; };
  const mixr = (a, b, t) => ({ top: V.lerp(a.top, b.top, t), bot: V.lerp(a.bot, b.bot, t), w: a.w + (b.w - a.w) * t });
  const g = row(10), br = row(12);
  const trunk = [
    { top: T(0, 0.8, 0.515), bot: T(0, 0.605, 0.525), w: 0.19 * cx },
    { top: at([0, sy(0.995), 0.262]), bot: T(0, 0.565, 0.43), w: 0.235 * cx },
    { ...mixr(row(9), g, 0.2), w: g.w * 0.98 },
    { ...row(7), mid: 0.5 },
    { ...row(5), mid: 0.45 },
    { ...row(3), mid: 0.38 },
    { ...row(1), w: 0.19 * qx },
  ];
  const nk = [15, 16, 17, 18].map((i) => { const q = row(i); return { ...q, w: q.w * (o.thin ?? 1) }; });
  const K = horsePoints({ h, build: o.build, pose: o.pose });
  // `look`: the head alone turned further to the horse's left, degrees (the rig shares its `turn` out along the neck, which then leans)
  const atlas = K.headPoint(0, 0, 0), RL = M3.rotY(o.look || 0), hp = (...q) => V.add(atlas, M3.apply(RL, V.sub(K.headPoint(...q), atlas)));
  // the last section belongs to the head: from behind the ears to the throat, however far the head is thrown up or tucked in
  const across = V.norm(V.add(V.mul(V.norm(V.sub(hp(0.17, -0.3, 0), hp(-0.05, 0.085, 0))), 0.75), V.norm(V.sub(nk[3].bot, nk[3].top)))), half = 0.225 * K.headLen, core = hp(0.06, -0.09, 0);
  const end = { top: V.lerp(V.mad(core, across, -half), hp(-0.045, 0.1, 0), 0.7), bot: V.mad(core, across, half), w: nk[3].w * 0.94 };
  nk[3] = { ...end, mid: 0.5 };
  nk[2] = { top: V.lerp(nk[2].top, V.lerp(nk[1].top, end.top, 0.55), 0.5), bot: V.lerp(nk[2].bot, V.lerp(nk[1].bot, end.bot, 0.55), 0.5), w: nk[2].w };
  const neck = [{ top: at([0, sy(0.99), 0.27]), bot: V.lerp(T(0, 0.74, 0.535), br.bot, 0.15), w: 0.21 * cx }, ...nk];
  const fore = {}, hind = {};
  for (const q of ['L', 'R']) {
    const f = S.legs['F' + q], hd = S.legs['H' + q], sd = q === 'L' ? 1 : -1;
    const Fp = seg('F' + q, 2, [0.086, 0.052, 0.327]), Hp = seg('H' + q, 3, [0.098, 0.052, -0.387]);
    if (f.planted) Fp[1] = 0.082 * s;
    if (hd.planted) Hp[1] = 0.082 * s;
    const lift = (o.pose[`F${q}`] || {}).y || 0, liftH = (o.pose[`H${q}`] || {}).y || 0;
    fore[q] = { S: T(0.102 * cx * sd, 0.68, 0.468), E: seg('F' + q, 0, [0.112 * cx, 0.572, 0.282]), K: seg('F' + q, 0, [0.086, 0.335, 0.302]), F: seg('F' + q, 1, [0.086, 0.135, 0.295]), P: Fp, hoof: { ground: f.planted && !lift } };
    hind[q] = { H: T(0.1 * qx * sd, 0.79, -0.31), T: seg('H' + q, 0, [0.118 * qx, 0.612, -0.185]), C: seg('H' + q, 1, [0.098, 0.4, -0.424]), F: seg('H' + q, 2, [0.098, 0.135, -0.415]), P: Hp, hoof: { ground: hd.planted && !liftH } };
  }
  for (const [q, sd] of [['L', 1], ['R', -1]]) {   // legs set apart: `wide` metres outwards at the hoof (fore, hind)
    const [wf, wh] = o.wide || [0, 0], f = fore[q], b = hind[q];
    for (const [p, k] of [[f.K, 0.45], [f.F, 0.9], [f.P, 1]]) p[0] += sd * wf * k;
    for (const [p, k] of [[b.T, 0.3], [b.C, 0.62], [b.F, 0.93], [b.P, 1]]) p[0] += sd * wh * k;
  }
  for (const [q, sd] of [['L', 1], ['R', -1]]) {   // `splay`: a raised foreleg turned outwards from the elbow, its cannon swung outwards from the knee, degrees
    const [yaw, roll] = (o.splay || {})[q] || [0, 0], f = fore[q]; if (!yaw && !roll) continue;
    const Y = M3.rotY(yaw * sd), Z = M3.rotZ(roll * sd), turn = (p) => V.add(f.E, M3.apply(Y, V.sub(p, f.E))), K0 = turn(f.K);
    for (const k of ['F', 'P']) f[k] = V.add(K0, M3.apply(Z, V.sub(turn(f[k]), K0)));
    f.K = K0;
  }
  const poll = hp(0.02, 0.165, 0), muzzle = hp(1.0, 0.135, 0);
  const pose = {
    s, muscle: o.muscle ?? 1, ribs: o.ribs ?? 0, blade: 1.15, trunk, neck,
    head: { poll, muzzle, face: M3.apply(RL, K.headUp), open: o.open ?? 5, flare: o.flare ?? 1.12, roll: o.roll || 0, ears: { L: [0.16, 1, -0.12], R: [-0.16, 1, -0.12], faceL: [0.55, 0, 1], faceR: [-0.55, 0, 1], len: 0.155, ...(o.ears || {}) } },
    fore, hind, breast: o.breast, heft: o.heft, soft: o.soft,
  };
  return { pose, K, s };
}

/* ------------------------------------------------------------------------------------------------ hair */

/** A hogged mane, cut to a brush that stands along the crest up to the ears (the horses of ancient reliefs). `t0` where it starts on the neck, `high` metres at 1.6 m. */
export function brush(h, { t0 = 0.35, high = 0.085, thick = 0.03, seed = 1, n = 58 } = {}) {
  const s = h.s, N = h.N, W = h.head.W, list = [];
  const root = [t0, 1, 1.7, 2.4, 3, 3.5].map((t) => N(t, 0, -0.012)), axis = [t0, 1, 1.7, 2.4, 3, 3.5].map((t) => N(t, 180, -0.02));
  root.push(W([0, -0.012, -0.075]), W([0, 0.018, -0.02]));
  axis.push(W([0, -0.2, 0.02]), W([0, -0.2, 0.02]));
  const A = spline(root, 8), B = spline(axis, 8), at = (L, u) => { const x = u * (L.length - 1), i = Math.min(L.length - 2, Math.floor(x)); return V.lerp(L[i], L[i + 1], x - i); };
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n, H = (k) => hash(seed, i, k), p = at(A, u), up = V.norm(V.sub(p, at(B, u))), along = V.norm(V.sub(at(A, Math.min(1, u + 0.03)), at(A, Math.max(0, u - 0.03)))), side = V.norm(V.cross(up, along));
    const hh = high * (0.55 + 0.45 * Math.sin(Math.PI * Math.min(1, (u + 0.06) * 0.93)) ** 0.6) * (0.96 + 0.08 * H(1)) * s, lean = V.mul(along, -0.02 * s);
    for (const sd of [1, -1]) {
      const a = V.mad(p, side, 0.016 * sd * s), b = V.add(V.mad(V.mad(p, side, 0.0125 * sd * s), up, hh * 0.55), V.mul(lean, 0.4)), c = V.add(V.mad(V.mad(p, side, 0.007 * sd * s), up, hh), lean);
      list.push(cone(a, b, thick * s * 0.6, thick * s * 0.52), cone(b, c, thick * s * 0.52, thick * s * 0.3));
    }
  }
  return union(0.006 * s, ...list);
}

/** A mane that falls to one side in heavy wavy locks (`side` 1 left, -1 right), or to both (`side` 0). */
export function fallen(h, { side = 1, t0 = 0.4, t1 = 3.9, len = 0.3, w = 0.03, seed = 1, n = 26, fly = 0, open = 1 } = {}) {
  const s = h.s, N = h.N, list = [];
  for (let i = 0; i < n; i++) for (const q of side ? [side] : [1, -1]) {
    const t = t0 + (t1 - t0) * i / (n - 1), H = (k) => hash(seed + (q > 0 ? 0 : 50), i, k), L = len * (0.75 + 0.5 * H(1)) * (t < 1 ? 0.7 + 0.3 * t : 1), r = w * (0.85 + 0.35 * H(2)) * s, back = 0.12 + 0.2 * H(3);
    const deg = L / 0.0033;    // of a neck about 0.19 m thick
    const at = (u, k, o) => N(Math.max(0.05, t - back * k * 0.7), q * (4 + deg * u), o);
    list.push(lock([[...N(t, -3 * q, -0.012), r * 0.8], [...at(0.18, 0.1, 0.022), r], [...at(0.45, 0.4, 0.026), r * 1.05], [...at(0.75, 0.9, 0.022 + 0.05 * fly), r * 0.9], [...at(1, 1.5, 0.014 + 0.09 * fly), r * 0.45]],
      { n: 4, seed: seed * 7 + i * 3 + q, wave: 0.45 * open, waves: 1.4, flat: 0.6, tip: 0.4, full: 1.5, up: [q, 0.3, 0], k: 0.006 * s, steps: 12, core: 0.55 }));
  }
  return union(0.006 * s, ...list);
}

/** The forelock: a few locks between the ears down the brow. */
export function forelock(h, { seed = 1, n = 6, len = 1, w = 0.018 } = {}) {
  const W = h.head.W, F = h.head.field, k = h.head.s, list = [], lay = (p, o) => snap(F, W(p), o * k);
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * 0.0125, H = (q) => hash(seed, i, q), dr = 0.02 * (H(1) - 0.5);
    list.push(lock([[...W([x * 0.7, 0.012, -0.05]), w * k], [...lay([x, 0.06, 0.0], 0.012), w * k], [...lay([x * 1.35 + dr, 0.06, 0.05 * len], 0.013), w * k], [...lay([x * 1.6 + dr * 1.4, 0.05, 0.1 * len], 0.01), w * 0.8 * k], [...lay([x * 1.9 + dr * 2, 0.05, (0.14 + 0.03 * H(2)) * len], 0.004), w * 0.5 * k]],
      { n: 3, seed: seed + 60 + i, wave: 0.5, waves: 1.5, flat: 0.6, tip: 0.5, full: 1.4, up: [0, 1, 0], k: 0.005 * k, steps: 10 }));
  }
  return union(0.005 * k, ...list);
}

/**
 * A full tail that arches out of the dock and falls straight, as thick as a man's body; `to` = height of its end (0: it stands on the
 * roof and helps to carry the horse). `swing` metres to the horse's left at the end.
 */
export function heavyTail(h, { to = 0, w = 0.115, out = 0.16, swing = 0, seed = 1, n = 5, sway = 0.12, blunt = 1 } = {}) {
  const s = h.s, D = h.T(6, 0, -0.03), A = h.T(5.8, 0, 0), dir = V.norm(V.sub(h.T(6, 0), h.T(5, 0))), list = [];
  void A;
  const P1 = V.add(V.mad(D, dir, 0.09 * s), [0, 0.015 * s, 0]), P2 = V.add(V.mad(D, dir, 0.15 * s), [0, -0.05 * s, -out * 0.3 * s]), y2 = P2[1], end = to;
  for (let i = 0; i < n; i++) {
    const a = i / n * 6.2832 + 0.4, H = (k) => hash(seed, i, k), ox = Math.cos(a) * w * 0.42 * s, oz = Math.sin(a) * w * 0.36 * s, r = w * (0.62 + 0.14 * H(1)) * s, e = end + (blunt ? 0 : 0.12 * H(2)) * s;
    const at = (t, k = 1) => [P2[0] + swing * t * t + ox * k, y2 + (e - y2) * t, P2[2] - out * 0.35 * s * Math.sin(Math.PI * Math.min(1, t * 1.3)) + oz * k];
    list.push(tress([[...V.mad(D, dir, -0.05 * s), 0.045 * s], [...P1, 0.06 * s], [...at(0.05, 0.4), r * 0.75], [...at(0.3), r], [...at(0.62), r * 0.98], [...at(1), r * (blunt ? 0.86 : 0.6)]], { seed: seed * 10 + i, grooves: 8, waves: 1.6, sway, flat: 0.95, blunt, up: [1, 0, 0] }));
  }
  return union(0.012 * s, ...list);
}

/* --------------------------------------------------------------------------------------------- harness */

/**
 * A strap where a flat cut goes round a body: the skin grown by `t`, between two planes `w` apart through `at` across `n`, inside the
 * ball `c`, `r` and in front of the planes `keep` ([point, outward normal]). It lies on every hollow and its edges stay straight.
 */
export function cinch(body, { at, n, w, t, c, r, keep = [] }) {
  const N = V.norm(n), d0 = V.dot(N, at), h = w / 2;
  const slab = (x, y, z) => Math.abs(N[0] * x + N[1] * y + N[2] * z - d0) - h;
  slab.b = [0, 1, 2].map((i) => c[i] - r - 0.05).concat([0, 1, 2].map((i) => c[i] + r + 0.05));
  slab.slack = 0;
  let reg = intersect(slab, sphere(c, r), 0.003);
  for (const [p, o] of keep) reg = intersect(reg, plane(p, V.norm(o)), 0.003);
  return intersect(reg, offset(body, t), 0.004);
}

/**
 * The antique harness of the Empire quadrigas: a collar round the root of the neck and a band round the breast that meet at
 * a boss, a girth behind the elbows, rings where the reins pass.
 * @returns {{field: Function, boss: number[], ring: {L: number[], R: number[]}}}
 */
export function yoke(h, F, { w = 0.05, t = 0.012, girth = true, boss = 0.042, collar = true, band = true, high = 0.32, low = 104, ring = true, chased = 0, apron = 0, edge = 0, vee = 0 } = {}) {
  const s = h.s, o = h.o, parts = [], X = [1, 0, 0], W = w * s, Q = t * s;
  const fwd = V.norm(V.sub(o.trunk[0].top, o.trunk[1].top)), mid = snap(F, V.mad(V.lerp(o.trunk[0].top, o.trunk[0].bot, high), fwd, 0.25 * s), 0.004 * s);
  const top = h.N(0.3, 0), belly = h.T(2.32, 180), back = h.T(2.32, 0), axis = V.norm(V.cross(X, V.sub(back, belly))), tail = V.dot(axis, V.sub(h.T(5, 0), back)) > 0 ? axis : V.mul(axis, -1);
  const G = h.T(2.32, low), g = [0, G[1], G[2]], R = {};
  if (vee && collar) { // the collar in two halves that rise from the boss, a raised cord along both edges
    const n0 = V.norm(V.cross(X, V.sub(top, mid))), c = V.lerp(top, mid, 0.5), r = V.dist(top, mid) * 0.5 + 0.12 * s;
    for (const d of [1, -1]) {
      const n = V.norm(V.mad(n0, X, -d * Math.sign(n0[1]) * Math.tan(vee * Math.PI / 180))), keep = [[mid, [-d, 0, 0]]];
      parts.push(cinch(F, { at: mid, n, w: W, t: Q, c, r, keep }));
      if (edge) for (const k of [1, -1]) parts.push(cinch(F, { at: V.mad(mid, n, (W / 2 - 0.004 * s) * k), n, w: 0.016 * s, t: Q + edge * s, c, r, keep }));
    }
  } else if (collar) parts.push(cinch(F, { at: mid, n: V.cross(X, V.sub(top, mid)), w: W, t: Q, c: V.lerp(top, mid, 0.5), r: V.dist(top, mid) * 0.5 + 0.1 * s }));
  if (band) parts.push(cinch(F, { at: mid, n: V.cross(X, V.sub(g, mid)), w: W, t: Q, c: V.lerp(g, mid, 0.55), r: V.dist(g, mid) * 0.5 + 0.12 * s, keep: [[V.mad(back, tail, 0.01 * s), tail]] }));
  if (girth) parts.push(cinch(F, { at: back, n: axis, w: W * 1.2, t: Q, c: V.lerp(back, belly, 0.5), r: V.dist(back, belly) * 0.5 + 0.1 * s }));
  if (apron) { // the collar widens in front to a crescent with a rosette between tendrils
    const n = V.norm(V.mad(fwd, X, -fwd[0])), dn = V.norm(V.sub(V.cross(X, n), [0, 0, 0])), low1 = dn[1] > 0 ? V.mul(dn, -1) : dn, c = V.mad(mid, low1, 0.02 * s), M = M3.fromAxes(X, V.mul(low1, -1), V.cross(X, V.mul(low1, -1)));
    const S = (rx, ry, o) => move(ellipsoid([0, 0, 0], [rx * s, ry * s, 0.2 * s]), M, V.mad(c, low1, o * s));
    parts.push(intersect(S(0.17, 0.085 * apron, 0), offset(F, Q * 1.7), 0.004));
    const on = (x, y) => { const p = snap(F, V.add(V.mad(c, low1, -y * s), [x * s, 0, 0]), -Q * 1.2), e = 0.004; const g = V.norm([F(p[0] + e, p[1], p[2]) - F(p[0] - e, p[1], p[2]), F(p[0], p[1] + e, p[2]) - F(p[0], p[1] - e, p[2]), F(p[0], p[1], p[2] + e) - F(p[0], p[1], p[2] - e)]); return [V.mad(p, g, Q * 2.2), M3.alongY(g, [0, 1, 0]), g]; };
    const [p0, M0, g0] = on(0, -0.005); parts.push(ellipsoid(p0, [0.014 * s, 0.012 * s, 0.014 * s], M0));
    for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3, u = V.norm(V.cross(g0, [Math.cos(a), Math.sin(a), 0.01])); parts.push(ellipsoid(V.mad(p0, u, 0.021 * s), [0.013 * s, 0.007 * s, 0.013 * s], M0)); }
    for (const d of [1, -1]) for (const [x, y, w] of [[0.055, 0.008, 0.018], [0.08, -0.012, 0.014], [0.085, 0.022, 0.013], [0.112, 0.006, 0.013], [0.135, 0.02, 0.01]]) { const [p, Mq] = on(x * d, y); parts.push(ellipsoid(p, [w * s, 0.007 * s, 0.009 * s], Mq)); }
  }
  if (chased) { // rosettes and tendrils along the middle of a wide strap, a raised edge on both sides
    const run = (at, n0, c, r, w, keep) => {
      const n = V.norm(n0), list = [], e = w / 2 - 0.012 * s, U = V.norm(V.cross(n, X)), m = Math.round(r * 26 / s);
      for (const k of [1, -1]) { const q = V.mad(at, n, e * k); list.push(cinch(F, { at: q, n, w: 0.014 * s, t: Q + 0.011 * s, c, r, keep })); }
      for (let i = 0; i < m; i++) {
        const a = i / m * 2 * Math.PI, dir = V.add(V.mul(X, Math.sin(a)), V.mul(U, Math.cos(a))), c0 = V.mad(c, n, V.dot(V.sub(at, c), n)); let d0 = r, p = null;
        for (let k = 0; k < 40; k++) { p = V.mad(c0, dir, d0); const v = F(...p); if (v < 0.003) break; d0 -= v * 0.8; if (d0 < 0.02) { p = null; break; } }
        if (!p || (keep || []).some(([kp, o]) => V.dot(V.sub(p, kp), V.norm(o)) > 0)) continue;
        const M = M3.alongY(n, dir), big = i % 2 === 0, pp = V.mad(p, dir, Q + 0.002);
        if (big) list.push(ellipsoid(pp, [0.026 * s * chased, 0.026 * s * chased, 0.014 * s], M), ...[0, 1, 2, 3].map((k) => { const b = k * Math.PI / 2 + 0.785, o = V.add(V.mul(n, Math.cos(b)), V.mul(V.norm(V.cross(n, dir)), Math.sin(b))); return ellipsoid(V.mad(pp, o, 0.032 * s * chased), [0.014 * s, 0.018 * s, 0.01 * s], M3.alongY(o, dir)); }));
        else list.push(ellipsoid(pp, [0.03 * s * chased, 0.009 * s, 0.012 * s], M));
      }
      return union(0.002 * s, ...list);
    };
    if (collar) parts.push(run(mid, V.cross(X, V.sub(top, mid)), V.lerp(top, mid, 0.5), V.dist(top, mid) * 0.5 + 0.1 * s, W));
    if (girth) parts.push(run(back, axis, V.lerp(back, belly, 0.5), V.dist(back, belly) * 0.5 + 0.1 * s, W * 1.2));
  }
  for (const [q, d] of [['L', 1], ['R', -1]]) {
    R[q] = snap(F, h.T(2.32, 50 * d, 0.05), 0.03 * s);
    if (ring) parts.push(ellipsoid(R[q], [0.026 * s, 0.03 * s, 0.03 * s]));
  }
  if (boss) {
    const n = V.norm(V.mad(fwd, X, -fwd[0])), Y = M3.alongY(n, [0, 1, 0]), at = V.mad(mid, n, Q);
    parts.push(ellipsoid(at, [boss * s, 0.018 * s, boss * s], Y), sphere(V.mad(at, n, 0.012 * s), boss * 0.42 * s));
  }
  return { field: union(0.003 * s, ...parts), boss: mid, ring: R };
}

/** The clay of a whole horse: flesh, skin, hooves, hair and harness. `hair(h)` returns the fields of the mane and the tail. */
export function steed(o) {
  const { pose, K, s } = points(o);
  const h = horse(pose), hv = hooves(h, { shod: false }), k = s;
  // sheet copper cannot be as fine as bronze: the legs are stouter than a living horse's
  const limbs = ['L', 'R'].flatMap((q) => [[pose.fore[q].K, pose.fore[q].P], [pose.hind[q].C, pose.hind[q].P]]).map(([a, b]) => cone(a, b, 0.09 * s, 0.09 * s));
  if (o.stout ?? 0.01) h.flesh = union(0.012 * s, h.flesh, intersect(offset(h.flesh, (o.stout ?? 0.01) * s), union(0.01, ...limbs), 0.02 * s));
  const body = add(o.veins ? skin(h, { veins: o.veins, folds: o.folds ?? 0, w: o.throat ? throatFolds(h, { amp: o.throat }) : [] }) : h.flesh, Object.values(hv).map((v) => [v.field, 0.008 * k]));
  // the horses of the time are stallions: the old masters cast them whole
  const whole = o.entire === false ? body : add(body, [[limb([[...h.T(4.35, 180, -0.01), 0.05 * s], [...h.T(4.0, 180, 0.012), 0.046 * s], [...h.T(3.7, 180, 0.012), 0.036 * s]]), 0.03 * s], ...[1, -1].map((d) => [ellipsoid(V.add(h.T(5.05, 180, 0.03), [0.034 * d * s, 0, 0]), [0.036 * s, 0.056 * s, 0.05 * s]), 0.012 * s])]);
  mark('head', h.head.W([0, -0.05, 0.2]), 0.36 * h.head.s);
  for (const [q, d] of [['L', 1], ['R', -1]]) { mark('bit' + q, h.head.W([0.066 * d, -0.17, 0.44]), 0); mark('back' + q, snap(whole, h.T(2.32, 50 * d, 0.05), 0.03 * s), 0); }
  return { h, K, s, body: whole, hooves: hv };
}
