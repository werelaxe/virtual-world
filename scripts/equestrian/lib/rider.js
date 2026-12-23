/**
 * The rider of an equestrian monument in clay: a body seated on a sculpted horse (horse.js), its limbs, clothes
 * and drapery as masses of the same clay (one surface, one play of folds), its head, hair and hands from the
 * figure kit (kit/figure: the carved portrait head, the fingers).
 *
 * `seatRider(C, K, o)` puts a skeleton into the saddle and lets the legs find the horse's sides; `torsoOf`, `armOf`,
 * `legOf`, `footOf` model the body, `wrinkles` folds its sleeves (cloth, fur and straps: dress.js); `drawHead`, `drawHand` finish it.
 * Points of the body are given in figure heights on the upright figure: `B.p(x, y, z)`.
 */
import { skeleton, resTable, neck as kitNeck, hand as kitHand, headdress } from '../../../src/world/landmark/kit/figure/body.js';
import { carvedHead, faceParams } from '../../../src/world/landmark/kit/figure/head.js';
import { carvedHair, hairSpec, beardSpec, hidesEars } from '../../../src/world/landmark/kit/figure/hair.js';
import { Finish, mv } from '../../../src/world/landmark/kit/figure/mesh.js';
import { lockMesh } from './dress.js';
import { part } from './soup.js';
import { cone, ell, loft, tube, frameTo, add, sub, mul, madd, dot, cross, len, norm, clamp, smooth, mix, prng } from './clay.js';

const TAU = Math.PI * 2, DEG = Math.PI / 180;

/**
 * Seat a rider on the horse `K` modelled in `C`.
 * @param {{H: number, pose?: Object, build?: any, up?: number, fwd?: number, handR?: string, handL?: string,
 *   legR?: Object, legL?: Object}} o `pose` = arms, look, bow, tilt, lean, twist of the figure kit; `up`, `fwd`: the
 *   seat above and before the seat point (figure heights); `legR` / `legL`: `{ a, b, toe, out, fat, gap }`: the thigh
 *   and the shin from the vertical (degrees, + = forward), the fall of the toe, how far the toe turns out, the
 *   thickness of the limb and what lies between it and the horse (figure heights); `long`: a longer leg; `spread`: how far the thighs stand
 *   apart at least (8 degrees); `slope` (figure heights): how much lower the shoulders hang (a head that stands free of them)
 */
export function seatRider(C, K, o) {
  const H = o.H;
  const P = { armR: [35, 20, 60], armL: [35, 20, 60], legR: [55, 70, 24], legL: [55, 70, 24], astride: true, ...o.pose };
  const S = skeleton(H, P, { build: o.build, handR: o.handR, handL: o.handL });
  const off = [K.seat[0], K.seat[1] - (0.462 - (o.up || 0)) * H, K.seat[2] + (o.fwd || 0) * H];
  const at = (p) => add(p, off);
  const B = {
    S, H, off, at, P, o,
    p: (x, y, z) => at(S.spine([S.pivot[0] + x * H, y * H, z * H])),
    d: (v, y = 0.8) => mv(S.rotAt(y * H), v),
    arm: {}, leg: {},
  };
  for (const s of [-1, 1]) {
    const a = S.arms[s];
    B.arm[s] = { sh: o.slope ? add(at(a.sh), B.d([-s * 0.4 * o.slope * H, -o.slope * H, 0])) : at(a.sh), el: at(a.el), wr: at(a.wr), hand: at(a.hand), fo: a.fo, up: a.up, pn: a.pn };
    const l = { a: 58, b: -12, toe: 12, out: 18, fat: 1, gap: 0.004, ...(s < 0 ? o.legR : o.legL) };
    const hip = B.p(s * 0.07, 0.495, 0);
    const L1 = 0.245 * H * (l.long || 1), L2 = 0.232 * H * (l.long || 1);
    const seek = (from, L, ang, o0, r0, r1) => {
      const c = Math.cos(ang * DEG), sn = Math.sin(ang * DEG);
      let q = null;
      for (let t = o0; t <= 70; t += 1.5) {
        const e = t * DEG;
        q = madd(from, [s * Math.sin(e), -c * Math.cos(e), sn * Math.cos(e)], L);
        const m = [mix(from[0], q[0], 0.6), mix(from[1], q[1], 0.6), mix(from[2], q[2], 0.6)];
        if (C.at(...q) >= r1 * H && C.at(...m) >= r0 * H * 0.75) break;
      }
      return q;
    };
    const knee = seek(hip, L1, l.a, l.spread || 8, 0.045 * l.fat + l.gap, 0.032 * l.fat + l.gap);
    const ankle = seek(knee, L2, l.b, l.in === undefined ? -28 : l.in, 0.026 + l.gap, 0.018 + l.gap);
    const f = norm([s * Math.sin(l.out * DEG), -Math.sin(l.toe * DEG), Math.cos(l.toe * DEG) * Math.cos(l.out * DEG)]);
    B.leg[s] = { ...l, hip, knee, ankle, toe: f };
  }
  return B;
}

/** Sections of a clothed man, figure heights: height, half width, front, back, shift forward. */
const TRUNK = [
  [0.445, 0.07, 0.05, 0.055, 0.0], [0.48, 0.09, 0.062, 0.07, 0.0], [0.52, 0.099, 0.067, 0.075, 0.002], [0.565, 0.093, 0.066, 0.068, 0.004],
  [0.61, 0.083, 0.062, 0.058, 0.006], [0.66, 0.088, 0.065, 0.058, 0.003], [0.71, 0.1, 0.072, 0.066, 0.001], [0.75, 0.107, 0.074, 0.07, 0.0],
  [0.785, 0.107, 0.064, 0.067, -0.003], [0.815, 0.092, 0.05, 0.057, -0.007], [0.84, 0.056, 0.041, 0.045, -0.006], [0.862, 0.037, 0.035, 0.037, -0.003], [0.9, 0.034, 0.034, 0.035, 0.002],
];

/** The trunk: `o.t` thickness of the clothes (a number or a function of the height), `o.belly`, `o.w` (width), `o.traps` 0..1 how full the nape slopes into the shoulders (1). */
export function torsoOf(C, B, o = {}) {
  const H = B.H;
  const T = typeof o.t === 'function' ? o.t : () => o.t || 0.006;
  const rows = [];
  for (const [y, a, f, b, cz] of TRUNK) {
    if (y < (o.from || 0) || y > (o.to || 1)) continue;
    const t = T(y);
    const bl = (o.belly || 0) * Math.exp(-(((y - 0.57) / 0.07) ** 2));
    const u = B.d([0, 0, 1], y), s = B.d([1, 0, 0], y);
    rows.push({ c: B.p(0, y, cz), u, s, rs: (a * (o.w || 1) + t + bl * 0.03) * H, ru: (f + t + bl * 0.06) * H, rd: (b + t) * H, n: 2.3 });
  }
  C.add(loft(rows, { sub: 2, capA: 0.02 * H, capB: 0.01 * H }), (o.k === undefined ? 0.02 : o.k) * H);
  // the slope of the shoulders
  if (!(o.to < 0.85)) for (const s of [-1, 1]) {
    const q = o.traps === undefined ? 1 : o.traps;
    C.add(cone(B.p(s * 0.022, mix(0.822, 0.845, q), -0.012), add(B.arm[s].sh, B.d([0, 0.012 * H * q, 0])), (mix(0.022, 0.03, q) + T(0.83) * 0.7) * H, (0.036 + T(0.8) * 0.7) * H), 0.025 * H);
  }
}

/** An arm; `o.t`: the thickness of the sleeve, `o.to`: 1 = to the elbow, 2 = to the wrist (what is sleeved). */
export function armOf(C, B, s, o = {}) {
  const H = B.H, A = B.arm[s], f = (o.fat || 1) * H, t = (o.t || 0) * H;
  const k = 0.016 * H;
  const d = norm(sub(A.el, A.sh));
  const back = norm(sub(mul(d, dot(A.fo, d)), A.fo), B.d([0, 0, -1])); // the outside of the bend of the elbow
  const to = o.to || 0;
  const t1 = to >= 1 ? t : 0, t2 = to >= 2 ? t : 0;
  C.add(ell(madd(A.sh, d, 0.012 * H), [0.043 * f + t1, 0.05 * f + t1, 0.045 * f + t1], frameTo(B.d([0, 0, 1]), mul(d, -1))), 0.02 * H);
  C.add(cone(A.sh, A.el, 0.036 * f + t1, 0.027 * f + t1), k);
  if (t1 < 0.006 * H) {
    C.add(cone(madd(madd(A.sh, d, 0.05 * H), back, -0.014 * f), madd(madd(A.sh, d, 0.135 * H), back, -0.01 * f), 0.026 * f, 0.02 * f), 0.012 * H);
    C.add(cone(madd(madd(A.sh, d, 0.04 * H), back, 0.014 * f), madd(madd(A.sh, d, 0.14 * H), back, 0.008 * f), 0.027 * f, 0.019 * f), 0.014 * H);
  }
  const fl = len(sub(A.wr, A.el));
  C.add(cone(A.el, madd(A.el, A.fo, fl * 0.35), 0.027 * f + t2, 0.028 * f + t2), k);
  C.add(cone(madd(A.el, A.fo, fl * 0.3), A.wr, 0.0275 * f + t2, 0.0165 * f + t2), k);
  C.add(cone(madd(A.wr, A.fo, -0.01 * H), madd(A.wr, A.fo, 0.012 * H), 0.0165 * f + t2 * 0.6, 0.0155 * f), 0.006 * H);
}

/** A leg; `o.t`: the thickness of breeches or a boot over it (figure heights: `[thigh, knee, calf, ankle]`). */
export function legOf(C, B, s, o = {}) {
  const H = B.H, L = B.leg[s], f = (o.fat || 1) * H;
  const t = Array.isArray(o.t) ? o.t : [o.t || 0, o.t || 0, o.t || 0, o.t || 0];
  const k = (o.k || 0.02) * H;
  const th = norm(sub(L.knee, L.hip)), sh = norm(sub(L.ankle, L.knee));
  const fr = norm(sub(th, mul(sh, dot(th, sh))), [0, 0, 1]); // the front of the shin
  const hip = o.hipIn ? madd(L.hip, th, o.hipIn * H) : L.hip;
  C.add(cone(hip, L.knee, 0.058 * f + t[0] * H, 0.035 * f + t[1] * H), k);
  C.add(cone(madd(madd(L.hip, th, 0.05 * H), fr, 0.012 * H), madd(madd(L.hip, th, 0.18 * H), fr, 0.008 * H), 0.05 * f + t[0] * H, 0.036 * f + t[0] * H), k);
  C.add(ell(madd(L.knee, fr, 0.008 * H), [0.03 * f + t[1] * H, 0.034 * f + t[1] * H, 0.03 * f + t[1] * H]), 0.012 * H);
  const l2 = len(sub(L.ankle, L.knee));
  C.add(cone(L.knee, madd(L.knee, sh, l2 * 0.4), 0.033 * f + t[1] * H, 0.031 * f + t[2] * H), k * 0.7);
  C.add(cone(madd(L.knee, sh, l2 * 0.35), L.ankle, 0.031 * f + t[2] * H, 0.0185 * f + t[3] * H), k * 0.7);
  // the calf, in two bellies
  const sd = cross(sh, fr);
  C.add(cone(madd(madd(madd(L.knee, sh, l2 * 0.12), fr, -0.016 * f), sd, 0.008 * H), madd(madd(L.knee, sh, l2 * 0.5), fr, -0.008 * f), 0.026 * f + t[2] * H, 0.016 * f + t[2] * H), 0.012 * H);
  if (!t[2]) {
    C.add(cone(madd(L.knee, fr, 0.02 * f), madd(madd(L.knee, sh, l2 * 0.75), fr, 0.012 * f), 0.013 * f, 0.009 * f), 0.012 * H); // the shin bone
    for (const q of [-1, 1]) C.add(ell(madd(L.ankle, sd, q * 0.016 * H), [0.009 * H, 0.011 * H, 0.009 * H]), 0.006 * H);
  }
}

/** A foot at the ankle: `o.shoe` closes the toes, `o.heel` adds a heel; `o.sandal`: a sole. */
export function footOf(C, B, s, o = {}) {
  const H = B.H, L = B.leg[s], f = (o.fat || 1) * H, e = o.shoe ? 0.004 * H : 0;
  const D = L.toe;
  const [X, U] = frameTo(D, [0, 1, 0]);
  const at = (z, y, x = 0) => madd(madd(madd(L.ankle, D, z * H), U, y * H), X, x * H);
  const sec = [[-0.036, -0.018, 0.013, 0.014, 0.016], [-0.02, -0.012, 0.0185, 0.022, 0.024], [0.005, -0.012, 0.0195, 0.03, 0.024], [0.035, -0.018, 0.0215, 0.022, 0.018], [0.065, -0.024, 0.0255, 0.013, 0.012], [0.09, -0.0275, 0.027, 0.0085, 0.0085], [0.108, -0.029, 0.023, 0.0068, 0.007]];
  const rows = sec.map(([z, y, w, u, d]) => ({ c: at(z * (o.shoe ? 1.08 : 1), y, s * (z > 0.05 ? 0.002 : 0)), u: U, s: X, rs: w * f + e, ru: u * f + e, rd: d * f + e, n: 2.3 }));
  C.add(loft(rows, { sub: 2, capA: 0.012 * H, capB: (o.shoe ? 0.022 : 0.006) * H }), 0.012 * H);
  if (!o.shoe) {
    // the toes
    for (let i = 0; i < 5; i++) {
      const x = s * (-0.0185 + i * 0.0098) , z = 0.118 - i * 0.0052 - (i === 0 ? 0.001 : 0), r = i === 0 ? 0.0078 : 0.0056;
      C.add(cone(at(0.098 - i * 0.004, -0.029, x), at(z, -0.0312, x), r * H, r * 0.92 * H), 0.0025 * H);
    }
  }
  if (o.sandal || o.shoe) {
    // the sole, and the heel of a boot
    const sl = [[-0.04, 0.012], [-0.02, 0.021], [0.02, 0.021], [0.06, 0.027], [0.095, 0.028], [0.12, 0.018]].map(([z, w]) => ({ c: at(z * (o.shoe ? 1.08 : 1), -0.038 - (o.shoe ? 0.002 : 0)), u: U, s: X, rs: w * f + e, ru: (o.shoe ? 0.0075 : 0.0055) * H, n: 2.4 }));
    C.add(loft(sl, { sub: 2, capA: 0.012 * H, capB: 0.012 * H }), 0.004 * H);
  }
  if (o.heel) C.add(loft([[-0.02], [0.012]].map(([z]) => ({ c: at(z, -0.05), u: U, s: X, rs: 0.019 * f + e, ru: 0.012 * H, n: 3 })), { sub: 1, capA: 0.008 * H, capB: 0.004 * H }), 0.001 * H);
  if (o.sandal) {
    const strap = (pts) => C.add(tube(pts.map(([z, y, x]) => at(z, y, x * s)), [0.0062 * H, 0.0045 * H], { up: U, sub: 3 }), 0.002 * H);
    strap([[0.066, -0.038, -0.028], [0.06, -0.012, -0.016], [0.055, -0.006, 0.0], [0.06, -0.013, 0.018], [0.066, -0.038, 0.029]]);
    strap([[0.02, -0.036, -0.023], [0.026, -0.006, -0.018], [0.03, 0.008, 0], [0.026, -0.006, 0.019], [0.02, -0.036, 0.024]]);
    strap([[0.085, -0.02, -0.008], [0.058, -0.004, 0], [0.03, 0.009, 0]]);
  }
  return { at, D, U, X };
}

/**
 * A hand modelled in the clay (the hands that carry a gesture; `drawHand` gives the plain hand of the figure kit): either
 * closed round a bar, `o.bar = { axis, r }` (metres; the axis points to the side of the thumb), or open, `o.curl = [a, b, c]`
 * degrees at the three joints and `o.spread` between the fingers; `o.fat`. Returns `{ c, ball }`: where the bar lies and
 * the ball (metres) to be emitted with a cell of 0.004 figure heights.
 */
export function handOf(C, B, s, o = {}) {
  const H = B.H, A = B.arm[s], D = A.fo, N = A.pn, T = mul(cross(N, D), s), W = A.wr, f = (o.fat || 1) * H;
  const ball = { c: madd(W, D, 0.048 * H), r: 0.078 * H };
  const LEN = [0.95, 1.04, 0.98, 0.8], RAD = [0.006, 0.0063, 0.006, 0.0053];
  if (o.bar) {
    const r = o.bar.r;
    let ax = norm(o.bar.axis);
    if (dot(ax, T) < 0) ax = mul(ax, -1);
    const Dp = norm(madd(D, ax, -dot(D, ax))), Np = norm(sub(madd(N, ax, -dot(N, ax)), mul(Dp, dot(N, Dp))));
    const c = madd(madd(W, D, 0.05 * H), N, r + 0.007 * H);
    const on = (x, deg, rr) => add(madd(c, ax, x * H), add(mul(Np, -Math.cos(deg * DEG) * (r + rr * H)), mul(Dp, Math.sin(deg * DEG) * (r + rr * H))));
    const kn = on(0, 8, 0.0085);
    C.add(loft([
      { c: madd(W, D, -0.012 * H), u: N, s: T, rs: 0.0165 * f, ru: 0.0125 * f },
      { c: madd(W, D, 0.012 * H), u: N, s: norm(add(T, mul(ax, 0.3))), rs: 0.02 * f, ru: 0.0125 * f },
      { c: [0, 1, 2].map((k) => mix(W[k], kn[k], 0.72)), u: norm(add(N, Np)), s: norm(add(T, ax)), rs: 0.0245 * f, ru: 0.0115 * f },
      { c: kn, u: Np, s: ax, rs: 0.0245 * f, ru: 0.0085 * f },
    ], { sub: 3, capA: 0.004 * H, capB: 0.006 * H }), 0.004 * H);
    for (let i = 0; i < 4; i++) {
      const x = (1.5 - i) * 0.0127, rr = RAD[i], k = LEN[i];
      C.add(ell(on(x, 10, 0.0085), [0.0072 * f, 0.0072 * f, 0.0072 * f]), 0.003 * H);
      C.add(tube([on(x, 10, rr + 0.001), on(x * 1.02, 48 * k, rr + 0.0015), on(x * 1.02, 95 * k, rr), on(x, 142 * k, rr + 0.0005), on(x * 0.97, 188 * k, rr)], rr * f, { sub: 3 }), 0.0012 * H);
    }
    C.add(ell(madd(madd(madd(W, D, 0.02 * H), T, 0.0125 * H), N, 0.006 * H), [0.0125 * f, 0.0125 * f, 0.0125 * f]), 0.008 * H);
    C.add(tube([madd(madd(W, D, 0.016 * H), T, 0.016 * H), on(0.027, -58, 0.009), on(0.0285, -108, 0.0072), on(0.022, -158, 0.0068), on(0.016, -190, 0.0066)], 0.0072 * f, { sub: 3 }), 0.004 * H);
    return { c, ball };
  }
  const curl = o.curl || [8, 10, 8], spread = o.spread === undefined ? 4 : o.spread;
  const turn = (d, to, deg) => { const b = norm(madd(to, d, -dot(to, d))); return norm(add(mul(d, Math.cos(deg * DEG)), mul(b, Math.sin(deg * DEG)))); };
  C.add(loft([[-0.012, 0.0165, 0.0125], [0.012, 0.0195, 0.012], [0.032, 0.024, 0.0105], [0.049, 0.0245, 0.0082]].map(([z, a, b]) => ({ c: madd(W, D, z * H), u: N, s: T, rs: a * f, ru: b * f })), { sub: 3, capA: 0.004 * H, capB: 0.006 * H }), 0.004 * H);
  for (let i = 0; i < 4; i++) {
    const x = (1.5 - i) * 0.0125, p = [madd(madd(madd(W, D, (0.045 - (i === 3 ? 0.004 : 0)) * H), T, x * H), N, -0.001 * H)];
    let d = turn(D, x > 0 ? T : mul(T, -1), Math.abs(1.5 - i) * spread);
    [0.027, 0.0175, 0.013].forEach((l, j) => {
      d = turn(d, N, curl[j] * (1 + 0.12 * i * (o.cascade || 0)));
      p.push(madd(p[p.length - 1], d, l * LEN[i] * H));
    });
    C.add(ell(p[0], [0.007 * f, 0.007 * f, 0.007 * f]), 0.003 * H);
    C.add(tube(p, RAD[i] * f, { sub: 3 }), 0.0014 * H);
  }
  C.add(ell(madd(madd(madd(W, D, 0.018 * H), T, 0.0135 * H), N, 0.005 * H), [0.0125 * f, 0.0125 * f, 0.0125 * f]), 0.008 * H);
  const q = [madd(madd(W, D, 0.014 * H), T, 0.016 * H)];
  let d = norm(add(add(mul(D, 0.75), mul(T, o.thumb === undefined ? 0.7 : o.thumb)), mul(N, 0.4)));
  for (const l of [0.02, 0.017, 0.013]) { q.push(madd(q[q.length - 1], d, l * H)); d = turn(d, D, 12); }
  C.add(tube(q, 0.007 * f, { sub: 3 }), 0.003 * H);
  return { c: madd(madd(W, D, 0.05 * H), N, 0.015 * H), ball };
}

/* ------------------------------------------------------------------------------------------- wrinkles */

/**
 * Folds round a limb from `a` to `b` (a sleeve, a boot, a trouser leg): `n` slanting ridges, each half way round,
 * `r(t)` the radius of what they lie on, `amp` how high they stand (metres).
 */
export function wrinkles(C, a, b, r, n, amp, o = {}) {
  const rnd = prng((o.seed || 1) * 97 + 7);
  const ax = norm(sub(b, a)), L = len(sub(b, a));
  const [X, Y] = frameTo(ax, o.ref || [0, 0, 1]);
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5 + (rnd() - 0.5) * 0.7) / n;
    const a0 = o.at === undefined ? rnd() * 6.28 : o.at + (rnd() - 0.5) * 1.6;
    const span = 1.1 + 1.0 * rnd(), sl = (o.slant === undefined ? 0.5 : o.slant) * (rnd() < 0.5 ? -1 : 1) * (0.5 + rnd());
    const pts = [], rr = [];
    const am = amp * (0.7 + 0.6 * rnd());
    for (let q = 0; q <= 8; q++) {
      const w = q / 8, e = (w - 0.5) * 2;
      const an = a0 + e * span;
      const tt = clamp(t + (sl * e * r(t)) / L + ((0.35 * r(t)) / L) * e * e, 0.0, 1);
      pts.push(madd(madd(madd(a, ax, tt * L), X, Math.sin(an) * r(tt)), Y, Math.cos(an) * r(tt)));
      const f = Math.sqrt(Math.max(0, 1 - e * e * 0.92));
      rr.push([am * 1.5 * (0.35 + 0.65 * f), am * (0.15 + 0.85 * f)]);
    }
    const mid = madd(a, ax, t * L);
    C.add(tube(pts, rr, { up: pts.map((p) => norm(sub(p, mid))), sub: 1 }), am * 1.1);
  }
}

/* ----------------------------------------------------------------------------------- head and hands */

/**
 * The head from the figure kit in its place, as one part: `o` = the head options of `figure` (`face`, `hair`, `beard`,
 * `moustache`, `headdress`). With `o.flat` the hair lies flat (under a helmet or a cap); `o.size`: a larger or smaller head
 * (1), scaled about the chin, so that it stays on its neck.
 */
export function drawHead(g, B, o) {
  const S = B.S, R = resTable(g, 3), F = new Finish(g, B.H, false);
  g.push().at(B.off[0], B.off[1], B.off[2]);
  const hs0 = hairSpec(o, S), bs = beardSpec(o);
  const hs = o.flat && hs0 ? { ...hs0, st: { ...hs0.st, T: 0.03, G: 0.012, curl: null, puff: 0, roll: 0 } } : hs0;
  const wreath = o.headdress === 'wreath', slim = o.neck ? { ...S, limb: 1 + (o.neck - 1) / 0.6 } : S; // (the kit thickens a neck by 0.6 of the limbs)
  part(g, 0.012 * B.H, () => kitNeck(g, F, slim, R, {}), { pn: 3 });
  const size = o.size || 1, chin = add(S.headC, mv(S.Rh, [0, -0.063 * B.H, 0])), hc = add(chin, mul(sub(S.headC, chin), size));
  if (size !== 1) g.push().at(...chin).scale(size, size, size).at(-chin[0], -chin[1], -chin[2]);
  // (a soft seam to the neck; over the hair, the lids and the lips the head is one mesh and stays sharp)
  part(g, 0.006 * B.H, () => {
    const hf = carvedHead(g, F, S, R, { face: faceParams(o, S), covered: !!hs, ears: !hidesEars(hs) });
    carvedHair(g, F, S, R, hf, hs, bs, { moustache: o.moustache, seed: o.seed || 1 });
    if (o.headdress && !wreath) headdress(g, F, S, R, o.headdress, { hair: hs ? hs.low : 'bald' });
  }, { pn: 3 });
  if (size !== 1) g.pop();
  g.pop();
  // a point of the head (head half heights: +x left, +y up, +z front) in the frame of the monument
  const hu = 0.063 * B.H * size;
  const hd = { hu, at: (x, y, z) => add(B.off, add(hc, mv(S.Rh, [x * hu, y * hu, z * hu]))), dir: (v) => mv(S.Rh, v) };
  if (wreath) wreathOf(g, F, hd, o.wreath);
  return hd;
}

/**
 * A wreath of thick leaves on the hair: two branches from the nape to the brow, the leaves in pairs that point forward, the last
 * ones rising to a peak. `o.front`, `o.back`: its height there, `o.off`: how thick the hair is (half heights of the head),
 * `o.leaf`: how large the leaves are and how far they stand off (1).
 */
function wreathOf(g, F, hd, o = {}) {
  const hu = hd.hu, front = o.front === undefined ? 0.56 : o.front, back = o.back === undefined ? 0.2 : o.back, off = o.off || 0.14, n = o.n || 10, lf = o.leaf || 1;
  const at = (a, out = 0, up = 0) => {
    const y = mix(back, front, (Math.cos(a) + 1) / 2) + up, k = Math.sqrt(Math.max(0.1, 1 - ((y - 0.05) / 1.03) ** 2)) + off + out;
    return hd.at(0.746 * k * Math.sin(a), y, 0.889 * k * Math.cos(a) - 0.02);
  };
  const N = (a) => hd.dir([Math.sin(a), 0.25, Math.cos(a)]), ring = Array.from({ length: 33 }, (_, i) => at((i / 32) * TAU));
  lockMesh(g, F, ring, 0.045 * hu, 0.045 * hu, { up: (e) => N(e * TAU), ridges: 0, root: 1, full: 0.5, tip: 1 });
  for (const s of [-1, 1]) for (let k = 0; k < n; k++) for (const v of [-1, 1]) {
    const e = (k + (v > 0 ? 0.55 : 0.2)) / n, a = s * mix(Math.PI - 0.05, 0.1, e), last = smooth(0.75, 1, e), l = 0.5 * (0.85 + 0.15 * ((k * 5) % 3)) * (1 - 0.25 * last), rise = v * (0.24 - 0.02 * (k % 3)) * (0.6 + 0.4 * lf) + 0.16 * last * lf;
    const p = [0, 0.33, 0.66, 1].map((t) => at(a - s * l * t * (0.95 - 0.25 * last), 0.015 + 0.06 * Math.sin(t * 2.2) * lf + 0.05 * t * t * lf, rise * l * t * 1.7));
    lockMesh(g, F, p, 0.105 * lf * hu, 0.034 * lf * hu, { up: (t) => N(a - s * l * t), ridges: 1, cut: 0.35, root: 0.25, full: 0.45, tip: 0.06, pn: 2 });
  }
}

/**
 * Long hair round the back of a head drawn by `drawHead` (`hd`): curling locks from ear to ear, falling to the collar or
 * on the shoulders. Lengths in half heights of the head: `o.len`, `o.w`; `o.n` locks in a row, `o.rows` rows,
 * `o.from` (degrees from the face), `o.y` where they are rooted, `o.out` how far the mass stands off, `o.curl`, `o.tip` how blunt a lock ends.
 */
export function curlsOf(g, F, hd, o = {}) {
  const rnd = prng((o.seed || 3) * 71 + 5);
  const n = o.n || 13, rows = o.rows || 2, from = o.from || 72, y0 = o.y === undefined ? 0.05 : o.y;
  const hu = hd.hu, out = o.out || 0.12, L0 = o.len || 0.75, w = (o.w || 0.13) * hu, cu = o.curl === undefined ? 0.09 : o.curl;
  for (let r = 0; r < rows; r++) for (let i = 0; i < n; i++) {
    const a = mix(from, 360 - from, (i + 0.5 * (r % 2) + 0.35 * rnd()) / n) * DEG;
    const back = -Math.cos(a), ln = L0 * (0.8 + 0.4 * rnd()) * (1 - 0.18 * r), yr = y0 + 0.3 * r - 0.12 * back;
    const ph = rnd() * 6.28, sg = rnd() < 0.5 ? -1 : 1;
    const pts = [], ups = [];
    for (let q = 0; q <= 8; q++) {
      const e = q / 8, k = 1 + out * (0.55 + 0.45 * Math.sin(Math.min(1, e * 1.8) * Math.PI * 0.5)) + 0.05 * r - (o.tuck || 0) * e * e;
      const t = a + sg * cu * Math.sin(e * 6.5 + ph) * (0.4 + 0.6 * e), rr = k + cu * 0.7 * Math.cos(e * 6.5 + ph) * (0.3 + 0.7 * e);
      pts.push(hd.at(0.7 * rr * Math.sin(t), yr - ln * e, 0.84 * rr * Math.cos(t) - 0.03));
      ups.push(hd.dir([Math.sin(t), 0.1, Math.cos(t)]));
    }
    lockMesh(g, F, pts, w * (0.8 + 0.4 * rnd()), w * 0.62, { up: (e) => ups[Math.round(e * 8)], ridges: 3, cut: 0.5, root: 0.5, full: 0.55, tip: o.tip || 0.2, ph: rnd() * 2 });
  }
}

/** A hand of the figure kit (`shape`: see `figure`). */
export function drawHand(g, B, s, shape) {
  const F = new Finish(g, B.H, false);
  g.push().at(B.off[0], B.off[1], B.off[2]);
  part(g, 0.004, () => kitHand(g, F, B.S, resTable(g, 3), s, shape), { pn: 3 });
  g.pop();
}
/** Where a closed hand holds. */
export const gripOf = (B, s) => madd(madd(B.arm[s].wr, B.arm[s].fo, B.H * 0.044), B.arm[s].pn, B.H * 0.013);
