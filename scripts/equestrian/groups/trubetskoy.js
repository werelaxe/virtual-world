/**
 * Alexander III (P. Trubetskoy, 1909; in the court of the Marble Palace since 1994) in clay.
 *
 * What makes it unlike any other, from the photographs: nothing moves. A draught horse, short-legged, as broad as a
 * chest of drawers, stands on four posts, the bull neck bowed so hard that the crest is the highest point and the face
 * hangs behind the plumb line, the mane hogged into ragged tufts, the tail docked to a stump. The emperor sits deep and
 * dead straight, wide as a door, in a round lambskin cap and a full beard, a shapeless field tunic with a sash and a
 * shoulder strap, trousers bagging over high creased boots, the right arm akimbo with the fist on the thigh, the left
 * hand holding all four reins at the belt; a shaggy sheepskin lies under him. The bronze keeps the marks of the thumb
 * everywhere, and runs with green.
 */
import { tube, loft, cone, ell, frameTo, add, sub, mul, madd, dot, cross, norm, smooth, mix, noise3, prng } from '../lib/clay.js';
import { sculptHorse, horseEyes } from '../lib/horse.js';
import { seatRider, torsoOf, armOf, legOf, footOf, wrinkles, drawHead } from '../lib/rider.js';
import { body, furMesh, lockMesh, strap, finishOf } from '../lib/dress.js';

/** Withers of the horse, height of the standing rider (metres). */
export const HORSE = 2.2, EMPEROR = 2.95;

/** The slab of earth under the hooves is `D` thick: y = 0 of the clay is its upper side, of the cast the top of the pedestal. */
const D = 0.15;
export const cast = { cell: 0.0066, edge: 0.0098, lift: D, safety: 3.5 };

/** The clay; +z the way the horse looks. */
export function model(C) {
  const h = HORSE, H = EMPEROR;
  const K = sculptHorse(C, {
    h, fine: 1, meshEyes: true, mouth: 0, ears: -1.7, earLen: 1.3, flare: 0.3, ribs: 0, stallion: true,
    build: { base: 'cob', neckThick: 1.5, crest: 0.05, barrel: 1.18, chest: 1.2, bone: 1.4, hoof: 1.3, legs: 0.95, feather: 0.2, head: 1.1, neckLen: 1.24, muscle: 1.3 },
    pose: { base: 'stand', neck: -73, arch: 29, turn: -6, head: -35, FL: { z: 0.42 }, FR: { z: 0.44 }, HL: { z: -0.4 }, HR: { z: -0.45 } },
  });
  // the docked tail: a short stump, pressed down
  const t0 = K.surface(1.2, 0, -0.03), t1 = K.surface(0.4, 0, 0.02);
  C.add(tube([t0, t1, add(t1, [0, -0.1, -0.06]), add(t1, [0, -0.26, -0.07])], [0.06, 0.075, 0.07, 0.035], {}), 0.04);

  ridge(C, K);
  rug(C, K);
  const B = seatRider(C, K, {
    H, build: 'heroic', up: -0.02, fwd: -0.07,
    pose: { armR: { to: [-0.19, 0.522, 0.115], pole: [-1, 0.15, -0.75] }, armL: { to: [0.03, 0.6, 0.17], pole: [0.9, -0.35, -0.2] }, look: -8, bow: 2, lean: -1, twist: 0 },
    handR: 'fist', handL: 'fist',
    legR: { a: 50, b: 0, toe: 2, out: 10, gap: -0.02, in: -6 }, legL: { a: 50, b: 0, toe: 2, out: 10, gap: -0.02, in: -6 },
  });
  const S = (v) => v * H;
  /* the tunic: a barrel with a sash round it, its skirt over the thighs */
  torsoOf(C, B, { t: (y) => (0.02 + 0.012 * smooth(0.6, 0.72, y)) * (1 - 0.85 * smooth(0.8, 0.85, y)), belly: 0.9, w: 1.16, to: 0.87 });
  C.add(loft([[0.5, 0.172, 0.15], [0.535, 0.163, 0.146], [0.572, 0.15, 0.134]].map(([y, w, d]) => ({ c: B.p(0, y, 0.0), u: B.d([0, 0, 1]), s: [1, 0, 0], rs: S(w), ru: S(d), rd: S(d * 0.78), n: 2.3 })), { capA: S(0.022), capB: S(0.02) }), S(0.012));
  for (const s of [-1, 1]) {
    const A = B.arm[s], L = B.leg[s];
    // heavy sleeves, narrow at the cuff
    C.add(ell(madd(A.sh, [-s * 0.4, 1, 0], -S(0.012)), [S(0.054), S(0.05), S(0.056)]), S(0.055));
    // the shoulders run out from the neck almost level under their boards
    C.add(loft([[0.035, 0.85, 0.04, 0.03], [0.085, 0.842, 0.045, 0.026], [0.128, 0.827, 0.046, 0.022], [0.152, 0.812, 0.04, 0.016]].map(([x, y, w, t]) => ({ c: B.p(s * x, y, -0.006), u: [0, 1, 0], s: [0, 0, 1], rs: S(w), ru: S(t), rd: S(0.05), n: 2.6 })), { capB: S(0.014) }), S(0.02));
    armOf(C, B, s, { t: 0.013, to: 2, fat: 0.98 });
    fullSleeve(C, B, s);
    const fd = norm(sub(A.wr, A.el));
    C.add(cone(madd(A.wr, fd, -S(0.066)), madd(A.wr, fd, -S(0.004)), S(0.0455), S(0.042)), S(0.0025)); // a broad stiff cuff
    legOf(C, B, s, { t: [0.028, 0.02, 0.012, 0.016], fat: 1.08, hipIn: 0.0, k: 0.03 });
    // the trousers bag over the top of the boot
    const sh = norm(sub(L.ankle, L.knee)), th = norm(sub(L.knee, L.hip)), kn = L.knee;
    C.add(ell(add(madd(kn, sh, S(0.018)), [s * S(0.006), 0, S(0.004)]), [S(0.049), S(0.048), S(0.056)]), S(0.02));
    C.add(ell(madd(madd(kn, th, -S(0.07)), sh, S(0.02)), [S(0.05), S(0.05), S(0.085)]), S(0.04));
    C.add(cone(madd(kn, sh, S(0.055)), madd(kn, sh, S(0.062)), S(0.054), S(0.05)), S(0.012)); // the hem hangs over the boot
    C.add(cone(madd(kn, sh, S(0.05)), madd(kn, sh, S(0.15)), S(0.0405), S(0.036)), S(0.004)); // its stiff shaft
    footOf(C, B, s, { shoe: true, heel: true, fat: 1.18 });
    wrinkles(C, madd(L.ankle, sh, -S(0.085)), madd(L.ankle, sh, -S(0.012)), (t) => S(mix(0.04, 0.031, t)), 6, S(0.008), { seed: 3 + s, slant: 0.35 });
    sleeveFolds(C, B, s);
    wrinkles(C, madd(L.hip, th, S(0.05)), madd(kn, th, S(0.01)), () => S(0.076), 8, S(0.0105), { seed: 23 + s, slant: 1.4, at: s > 0 ? 1.4 : -1.4 });
    // the cloth of the knee is gathered into the boot: hard folds from the thigh to the rim, no two alike
    const rnd = prng(61 + s), [X, Y] = frameTo(sh, th);
    for (let j = 0; j < 9; j++) {
      const an = ((j + 0.3 + 0.4 * rnd()) / 9) * 6.2832, tw = (rnd() - 0.5) * 1.3, e = add(mul(X, Math.sin(an)), mul(Y, Math.cos(an))), e1 = add(mul(X, Math.sin(an + tw)), mul(Y, Math.cos(an + tw)));
      const way = [madd(madd(kn, th, -S(0.05 + 0.05 * rnd())), e, S(0.06)), madd(madd(kn, sh, -S(0.01)), e, S(0.062)), madd(madd(kn, sh, S(0.035)), e1, S(0.06)), madd(madd(kn, sh, S(0.066)), e1, S(0.047))].map((q) => C.snap(q, -S(0.002), 4));
      const w = S(0.007 + 0.006 * rnd());
      C.add(tube(way, [w * 0.3, w, w * 1.1, w * 0.7], { sub: 3 }), S(0.008));
    }
  }
  {
    // the sash, the fold where the tunic crosses, the strap from the right shoulder, the high collar
    const ring = (y, a, b, z = 0.004) => {
      const p = [];
      for (let i = 0; i <= 16; i++) {
        const t = (i / 16) * 6.2832;
        p.push(B.p(a * Math.sin(t), y, z + b * Math.cos(t)));
      }
      return p;
    };
    const sash = ring(0.584, 0.16, 0.14, 0.01).map((q) => C.snap(q, S(0.002), 5)), mid = B.p(0, 0.584, 0);
    C.add(tube(sash, [S(0.021), S(0.008)], { up: sash.map((q) => norm(sub(q, mid))), sub: 2 }), S(0.003));
    C.add(cone(B.p(0, 0.846, 0.0), B.p(0, 0.872, 0.003), S(0.05), S(0.045)), S(0.012));
    C.add(cone(B.p(0, 0.86, -0.006), B.p(0, 0.91, 0.0), S(0.043), S(0.041)), S(0.01)); // a bull neck
    {
      // the skirt of the tunic breaks over the thighs; dents and folds of the breast
      for (const [a, b, r0, d] of [[[0.03, 0.8, 0.09], [0.075, 0.66, 0.1], 0.012, 0.01], [[-0.02, 0.77, 0.1], [0.03, 0.62, 0.115], 0.011, 0.008], [[-0.09, 0.76, 0.05], [-0.075, 0.62, 0.09], 0.012, 0.01], [[0.09, 0.74, -0.05], [0.07, 0.6, -0.08], 0.013, 0.01], [[-0.08, 0.76, -0.06], [-0.06, 0.6, -0.085], 0.013, 0.01], [[0, 0.8, -0.075], [0.01, 0.6, -0.085], 0.012, 0.008]]) {
        const p = C.snap(B.p(...a), 0, 4), q = C.snap(B.p(...b), 0, 4), m = C.snap(mul(add(p, q), 0.5), 0, 4);
        C.add(tube([p, m, q], [S(r0 * 0.4), S(r0), S(r0 * 0.5)], { sub: 3 }), S(d * 1.6));
      }
    }
    // the sabre on the left, its tip behind the leg
    const sb = B.p(0.135, 0.5, -0.03), sd = norm([0.12, -0.9, -0.36]);
    const [X, U] = frameTo(sd, [1, 0, 0]);
    C.add(loft([[0, 0.02], [0.3, 0.02], [0.62, 0.018], [0.86, 0.015]].map(([a, w]) => ({ c: madd(madd(sb, sd, a), U, -0.05 * a * a), u: U, s: X, rs: w, ru: 0.011 })), {}), 0.004);
  }
  for (const s of [-1, 1]) fist(C, B, s);
  /* the skirt of the tunic breaks into folds over the thighs */
  {
    const c = B.p(0, 0.535, 0);
    C.relief((x, y, z) => {
      const dx = x - c[0], dz = z - c[2], e = (y - c[1]) / H, m = smooth(-0.055, -0.01, e) * smooth(0.036, 0.01, e) * Math.min(...[-1, 1].map((q) => smooth(0.06, 0.1, Math.hypot(...sub([x, y, z], B.arm[q].hand)) / H)));
      if (m <= 0) return 0;
      const a = Math.atan2(dx, dz), q = a * 5.2 + 2.6 * noise3(dx * 3, y * 5, dz * 3);
      return m * S(0.0135) * (1 - 1.5 * Math.sin(q) ** 2);
    }, [c[0] - S(0.21), c[1] - S(0.08), c[2] - S(0.2), c[0] + S(0.21), c[1] + S(0.04), c[2] + S(0.2)], S(0.012));
  }
  neckFolds(C, K);
  /* the thumb of the sculptor: the whole surface is built of pellets of clay pressed on one over the other, drawn out down the form */
  {
    const b = C.bounds(), n0 = K.surface(11.5, 90, 0), nd = norm(sub(K.surface(16.5, 90, 0), n0)), nz = n0[2], face = K.headPoint(0.4, 0, 0), chest = B.p(0, 0.72, 0);
    C.relief((x, y, z) => {
      const fa = Math.hypot(x - face[0], y - face[1], z - face[2]), calm = 0.4 + 0.6 * smooth(0.28 * h, 0.42 * h, fa); // (the bones of the head stay clean)
      const nk = smooth(nz - 0.12, nz + 0.12, z) * smooth(0.9 * h, 1.02 * h, y); // the neck: drawn out along it
      const q = (y - chest[1]) * 0.62, body = nk < 1 ? dab(x * 9.5 + 3, y * 5.2, z * 9.5) : 0;
      let v = body * (1 - nk);
      if (nk > 0) {
        const a = (x - n0[0]) * nd[0] + (y - n0[1]) * nd[1] + (z - n0[2]) * nd[2], px = x, py = y - nd[1] * a, pz = z - nd[2] * a;
        v += nk * dab(px * 10.5 + 7, py * 10.5 + a * 1.6, pz * 10.5 + a * 4.6);
      }
      const small = dab(x * 24 + 11, y * 15 + q, z * 24);
      return calm * (0.0175 * v + 0.0055 * small + 0.005 * (noise3(x * 34, y * 7 + 7, z * 34) - 0.5)) + 0.004 * (noise3(x * 44, y * 34 + 7, z * 44) - 0.5) + 0.012 * (noise3(x * 5 + 3, y * 3.6, z * 5) - 0.5);
    }, b, 0.024);
  }

  return { K, B, C, fine: [{ c: K.headPoint(0.45, -0.02, 0), r: K.headLen * 0.72 }, ...[-1, 1].map((s) => ({ c: madd(B.arm[s].wr, norm(sub(B.arm[s].wr, B.arm[s].el)), S(0.036)), r: S(0.056) })), { c: B.p(0, 0.95, 0.01), r: S(0.105) }] };
}

/** Belts, the fur of the rug, the harness, the head and the plate. */
export function trim(g, { K, B, C }) {
  const F = finishOf(g, 3.2);
  {
    horseEyes(g, F, K);
    belts(g, F, C, B);
    rugFur(g, F, C, K);
    tack(g, F, C, K, B);
    const hd = drawHead(g, B, {
      hair: 'short', flat: true, beard: { style: 'full', len: 0.32, T: 0.22, n: 34 }, moustache: true, seed: 29,
      face: { type: 'portrait', cheeks: 0.7, jawW: 1.15, noseProj: 0.95, noseW: 1.15, brow: 1.15, cheekbone: 1.0, eyeOpen: 0.85 },
    });
    fullBeard(g, F, hd);
    papakha(g, F, hd);
  }
  plate(g, F);
}

/** Pellets of clay pressed flat one over another: 0 on average, sharp creases where two meet (one pellet to a unit of space). */
const JIT = (() => { const r = prng(97), a = new Float32Array(4096); for (let i = 0; i < 4096; i++) a[i] = r(); return a; })();
function dab(x, y, z) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z);
  let best = -9;
  for (let i = X - 1; i <= X + 1; i++) for (let j = Y - 1; j <= Y + 1; j++) for (let k = Z - 1; k <= Z + 1; k++) {
    const q = ((Math.imul(i, 73856093) ^ Math.imul(j, 19349663) ^ Math.imul(k, 83492791)) & 1023) * 4;
    const dx = x - i - JIT[q], dy = y - j - JIT[q + 1], dz = z - k - JIT[q + 2], v = 0.55 * JIT[q + 3] - dx * dx - dy * dy - dz * dz;
    if (v > best) best = v;
  }
  const v = best + 0.02;
  return v < -0.7 ? -0.8 : v < 0 ? 1.15 * v : 0.4 * v; // (the thumb leaves them flat)
}

/** The sleeve as a mass: wide and heavy, its outline straight from the shoulder to the elbow and from there to the cuff. */
function fullSleeve(C, B, s) {
  const S = (v) => v * B.H, A = B.arm[s], d = norm(sub(A.el, A.sh)), f = norm(sub(A.wr, A.el));
  C.add(cone(madd(A.sh, d, S(0.02)), madd(A.el, d, -S(0.006)), S(0.056), S(0.05)), S(0.012));
  C.add(cone(madd(A.el, f, S(0.004)), madd(A.wr, f, -S(0.064)), S(0.05), S(0.0445)), S(0.014));
}

/** A crease along `p`: a sharp groove `r` deep with the cloth thrown up along one side of it. */
function crease(C, p, r, side = 1) {
  const q = p.map((v) => C.snap(v, 0, 5)), N = q.map((v) => C.normal(v, 0.03)), n = q.length - 1;
  const w = q.map((_, i) => 0.25 + 0.75 * Math.sin(Math.min(1, ((i + 0.35) / (n + 0.6)) * 1.15) * Math.PI) ** 0.6);
  const up = q.map((v, i) => { const t = norm(sub(q[Math.min(n, i + 1)], q[Math.max(0, i - 1)])); return madd(madd(v, cross(t, N[i]), side * 1.9 * r), N[i], -0.35 * r); });
  C.add(tube(up, w.map((e) => [1.7 * r * e, 1.35 * r * e]), { up: N, sub: 3 }), 0.9 * r);
  C.cut(tube(q.map((v, i) => madd(v, N[i], 0.35 * r)), w.map((e) => [0.7 * r * e, 1.25 * r * e]), { up: N, sub: 3 }), 0.5 * r);
}

/** The deep creases of the heavy sleeves: cloth dragged from the shoulder to the bent elbow and from its inner side round the forearm. */
function sleeveFolds(C, B, s) {
  const S = (v) => v * B.H, A = B.arm[s], d = norm(sub(A.el, A.sh)), f = norm(sub(A.wr, A.el)), X = norm(cross(d, f)), I = norm(cross(X, d)), J = norm(cross(X, f));
  // round the arm: `a` 0 = the inner side of the bend, +-90 the two sides, 180 the outside; `t` along the bone
  const on = (o, ax, e, l) => (t, a) => madd(madd(madd(o, ax, t * l), X, Math.sin((a * Math.PI) / 180) * S(0.05)), e, Math.cos((a * Math.PI) / 180) * S(0.05));
  const lu = Math.hypot(...sub(A.el, A.sh)), lf = Math.hypot(...sub(A.wr, A.el)), up = on(A.sh, d, I, lu), lo = on(A.el, f, J, lf), sg = dot(I, f) > 0 ? 0 : 180, sl = dot(J, d) < 0 ? 0 : 180;
  const U = (l, r, e) => crease(C, l.map(([t, a]) => up(t, a + sg)), S(r), e), L = (l, r, e) => crease(C, l.map(([t, a]) => lo(t, a + sl)), S(r), e);
  for (const m of [-1, 1]) {
    // from the armpit and the shoulder down to the elbow
    U([[0.3, m * 20], [0.5, m * 55], [0.68, m * 95], [0.84, m * 135]], 0.0075, m);
    U([[0.12, m * 55], [0.32, m * 85], [0.52, m * 115], [0.68, m * 150]], 0.006, m);
    U([[0.62, m * 12], [0.74, m * 45], [0.86, m * 80], [0.96, m * 118]], 0.0085, m);
    U([[0.86, m * 8], [0.92, m * 38], [0.99, m * 66]], 0.007, m);
    // from the inside of the bend round the forearm
    L([[0.04, m * 30], [0.1, m * 60], [0.12, m * 92], [0.09, m * 125]], 0.0075, -m);
    L([[0.12, m * 10], [0.24, m * 45], [0.33, m * 85], [0.36, m * 130]], 0.008, -m);
    L([[0.34, m * 5], [0.46, m * 50], [0.54, m * 100], [0.56, m * 150]], 0.0065, -m);
  }
  L([[0.52, -40], [0.6, 10], [0.63, 60]], 0.006, 1);
}

/** The bowed neck: the skin of the throat pushed into rolls behind the jaw, two long muscles from the ear to the shoulder. */
function neckFolds(C, K) {
  const h = K.h, on = (l) => l.map(([u, a]) => K.surface(u, a, -0.004 * h));
  for (const s of [-1, 1]) {
    for (const [l, r] of [[[[17.2, 62], [16.8, 92], [16.2, 122], [15.5, 152]], 0.02], [[[16.7, 80], [16.0, 104], [15.3, 130], [14.6, 158]], 0.017], [[[15.7, 96], [15.0, 118], [14.4, 140], [13.8, 166]], 0.014]]) {
      const p = on(l.map(([u, a]) => [u, s * a]));
      C.add(tube(p, [0.35, 1, 1.05, 0.5].map((e) => e * r * h), { sub: 3 }), 0.011 * h);
    }
    // under the crest the neck is hollow, then the long muscle
    const g = on([[16.6, s * 44], [15, s * 52], [13.4, s * 58], [12, s * 62]]);
    C.cut(tube(g.map((q) => madd(q, C.normal(q, 0.04), 0.022 * h)), [0.016, 0.028, 0.03, 0.014].map((e) => e * h), { sub: 3 }), 0.03 * h);
    const m = on([[16.8, s * 74], [15.2, s * 84], [13.5, s * 92], [11.8, s * 98]]);
    C.add(tube(m.map((q) => madd(q, C.normal(q, 0.04), -0.018 * h)), [0.022, 0.032, 0.034, 0.02].map((e) => e * h), { sub: 3 }), 0.03 * h);
  }
}

/** A heavy gloved fist in clay: the back of the hand, four bent fingers, the thumb across them. */
function fist(C, B, s) {
  const S = (v) => v * B.H, A = B.arm[s], D = norm(sub(A.wr, A.el));
  // the back of the hand looks out and up
  const [X, N] = frameTo(D, norm([s * 0.75, 0.55, 0.35]));
  const at = (d, n, x) => madd(madd(madd(A.wr, D, S(d)), N, S(n)), X, S(x));
  C.add(loft([[-0.01, 0.02, 0.019], [0.02, 0.027, 0.02], [0.044, 0.03, 0.02], [0.056, 0.027, 0.017]].map(([d, w, t]) => ({ c: at(d, -0.002, 0), u: N, s: X, rs: S(w), ru: S(t), n: 2.6 })), { capA: S(0.004), capB: S(0.008) }), S(0.006));
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * 0.0145, r = S(i === 0 || i === 3 ? 0.0075 : 0.0082);
    C.add(tube([at(0.046, 0.01, x), at(0.062, 0.006, x), at(0.064, -0.012, x * 0.96), at(0.046, -0.021, x * 0.92)], [r, r * 1.08, r, r * 0.9], { sub: 2 }), S(0.0025));
  }
  for (const q of [-1, 1]) if (q === s) C.add(tube([at(0.014, -0.006, q * -0.026), at(0.034, -0.02, q * -0.03), at(0.052, -0.025, q * -0.014)], [S(0.0095), S(0.009), S(0.0075)], { sub: 2 }), S(0.003));
}

/** A plaited cord laid on the clay: knot after knot, `r` thick. */
function cord(g, F, C, B, pts, r) {
  const w = pts.map((p) => B.p(...p)), m = 36;
  let way = Array.from({ length: m + 1 }, (_, i) => { const e = (i / m) * (w.length - 1), k = Math.min(w.length - 2, Math.floor(e)); return C.snap([0, 1, 2].map((c) => mix(w[k][c], w[k + 1][c], e - k)), r * 0.5, 5); });
  // it hangs taut over the dents of the cloth
  for (let it = 0; it < 14; it++) way = way.map((p, i) => (i && i < m ? [0, 1, 2].map((c) => p[c] * 0.4 + (way[i - 1][c] + way[i + 1][c]) * 0.3) : p)).map((p) => { const v = C.at(...p); return v < r * 0.3 ? madd(p, C.normal(p, 0.03), r * 0.3 - v) : p; });
  const q = way;
  strap(g, F, null, way, 1.3 * r, 0.9 * r, { free: true, up: C.normal(way[m >> 1], 0.05), n: 40 });
  let l = 0;
  for (let i = 1; i < q.length; i++) {
    const a = q[i - 1], b = q[i], d = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), t = norm(sub(b, a)), N = C.normal(a, 0.03), X = cross(t, N);
    for (; l < d; l += r * 1.6) {
      const c = madd(madd(a, t, l), N, r * 0.55), e = norm(madd(t, X, 0.8));
      body(g, F, [-1, -0.7, 0, 0.7, 1].map((v) => Array.from({ length: 10 }, (_, k) => { const w = (k / 10) * 6.2832, f = r * 0.78 * Math.sqrt(Math.max(0.06, 1 - v * v * 0.94)), Y = norm(cross(e, N)); return madd(madd(madd(c, e, v * r * 1.35), Y, Math.cos(w) * f), N, Math.sin(w) * f); })), { k: 0.001 });
    }
    l -= d;
  }
}

/** The aiguillette: two loops from the right shoulder to the button of the breast, a third cord from there round under the arm; the seam. */
function belts(g, F, C, B) {
  const S = (v) => v * B.H, P = (L) => L.map((q) => B.p(...q));
  cord(g, F, C, B, [[-0.1, 0.845, -0.005], [-0.103, 0.8, 0.07], [-0.08, 0.745, 0.108], [-0.04, 0.725, 0.125], [0.0, 0.745, 0.125], [0.03, 0.785, 0.108]], S(0.0068));
  cord(g, F, C, B, [[-0.088, 0.85, -0.005], [-0.088, 0.808, 0.07], [-0.064, 0.765, 0.105], [-0.03, 0.75, 0.12], [0.004, 0.764, 0.12], [0.03, 0.79, 0.108]], S(0.006));
  cord(g, F, C, B, [[0.03, 0.788, 0.108], [-0.005, 0.735, 0.126], [-0.05, 0.69, 0.128], [-0.1, 0.65, 0.1], [-0.145, 0.622, 0.03], [-0.15, 0.61, -0.04]], S(0.0078));
  // the button they hang on and the two loose ends with their tags
  for (const [x, l] of [[0.024, 0.055], [0.038, 0.07]]) cord(g, F, C, B, [[0.03, 0.785, 0.11], [x, 0.785 - l * 0.55, 0.118], [x + 0.003, 0.785 - l, 0.124]], S(0.0048));
  strap(g, F, C, P([[0.018, 0.79, 0.11], [0.042, 0.79, 0.105]]), S(0.022), S(0.011), { n: 4 });
  // the shoulder boards and the edge of the collar
  for (const s of [-1, 1]) strap(g, F, C, P([[s * 0.056, 0.885, -0.004], [s * 0.09, 0.872, -0.004], [s * 0.128, 0.858, -0.004], [s * 0.158, 0.838, -0.004]]), S(0.038), S(0.007), { n: 10, sink: 0.1 });
  const ring = [];
  for (let i = 0; i <= 14; i++) ring.push(B.p(0.047 * Math.sin((i / 14) * 6.2832), 0.858 + 0.008 * Math.cos((i / 14) * 6.2832), 0.002 + 0.047 * Math.cos((i / 14) * 6.2832)));
  strap(g, F, C, ring, S(0.012), S(0.004), { n: 26 });
  strap(g, F, C, P([[0.012, 0.835, 0.05], [0.018, 0.76, 0.1], [0.022, 0.68, 0.125], [0.022, 0.6, 0.125]]), S(0.007), S(0.002), { n: 14 });
}

/**
 * The sheepskin: a square of shaggy hide raised on the back of the horse, its fore edge rolled up along the withers.
 * Call it while there is only the horse in the clay.
 */
const RUG = [[4.6, 62], [5.4, 68], [7, 72], [8.6, 74], [10.6, 70]];
function rug(C, K) {
  const h = K.h, z0 = K.surface(4.6, 0, 0)[2], z1 = K.surface(10.8, 0, 0)[2], y0 = K.surface(7, 86, 0)[1];
  C.relief((x, y, z) => {
    const w = 0.03 * (noise3(y * 9, 3, z * 9) - 0.5) * 2;
    const lean = z + 0.16 * (y - y0) - 0.02; // the fore edge follows the slope of the shoulder
    const m = smooth(z0 + w, z0 + 0.035 + w, z) * smooth(z1 + w, z1 - 0.035 + w, lean) * smooth(y0 + w, y0 + 0.045 + w, y);
    if (m <= 0) return 0;
    const a = Math.abs(noise3(x * 30 + 3, y * 26, z * 30) - 0.5) * 2, b = noise3(x * 52, y * 46 + 7, z * 52) - 0.5;
    const roll = Math.exp(-Math.pow((lean - z1 + 0.05) / 0.045, 2)) * 0.03 + Math.exp(-Math.pow((z - z0 - 0.05) / 0.05, 2)) * 0.008;
    return m * h * (0.02 + roll + 0.009 * a + 0.007 * b);
  }, [-0.62 * h, y0 - 0.1, z0 - 0.1, 0.62 * h, h * 1.3, z1 + 0.25], 0.09 * h);
  // the fore edge is rolled over: a thick shaggy roll from the withers down in front of either thigh
  for (const s of [-1, 1]) {
    const way = [[11.1, 0], [11.0, 22], [10.85, 42], [10.6, 58], [10.25, 72], [9.85, 84]].map(([u, a]) => K.surface(u, s * a, 0.016 * h));
    C.add(tube(way, [0.03, 0.034, 0.038, 0.04, 0.04, 0.03].map((v) => v * h), { sub: 3 }), 0.02 * h);
    shag(C, way, 0.07 * h, 0.014 * h, 0.011 * h, 1.9);
  }
}
function rugFur(g, F, C, K) {
  const rnd = prng(41);
  for (const s of [-1, 1]) {
    const pts = [];
    for (let i = 0; i < 64; i++) {
      const u = mix(4.7, 9.2, rnd());
      pts.push(K.surface(u, s * mix(76, 84, rnd()), 0.035));
    }
    furMesh(g, F, C, pts, (p) => [Math.sign(p[0]) * 0.15, -1, 0.7 * Math.sin(p[2] * 13 + p[1] * 7)], 0.055, 0.017, 0.016, { seed: 3 + s, lift: 0.02, spread: 1.4 });
  }
}

/** What is left of the hogged mane: a ragged ridge on the crest, torn into lumps. */
function ridge(C, K) {
  const h = K.h, way = [];
  for (let u = 11.8; u <= 17.4; u += 0.7) way.push(K.surface(u, 0, -0.008 * h));
  way.push(K.headPoint(-0.05, 0.12, 0), K.headPoint(0.05, 0.17, 0));
  C.add(tube(way, way.map((_, i) => h * mix(0.02, 0.028, smooth(0, 3, i))), { sub: 3 }), 0.02 * h);
  shag(C, way, 0.062 * h, 0.04 * h, 0.022 * h);
}

/** Tear the clay along a line into lumps and wisps: `R` how far from it, `a` and `b` the coarse and the fine noise (m). */
function shag(C, way, R, a, b, f0 = 1) {
  const pts = [], m = 6;
  for (let i = 0; i < way.length - 1; i++) for (let e = 0; e < m; e++) pts.push(add(mul(way[i], 1 - e / m), mul(way[i + 1], e / m)));
  const lo = [0, 1, 2].map((k) => Math.min(...pts.map((p) => p[k])) - 1.5 * R), hi = [0, 1, 2].map((k) => Math.max(...pts.map((p) => p[k])) + 1.5 * R);
  const Q = new Float64Array(pts.flat()), n3 = Q.length;
  C.relief((x, y, z) => {
    let d = R * R;
    for (let i = 0; i < n3; i += 3) {
      const dy = y - Q[i + 1], dz = z - Q[i + 2], e = dy * dy + dz * dz;
      if (e >= d) continue;
      const dx = (x - Q[i]) * 0.8, f = dx * dx + e;
      if (f < d) d = f;
    }
    const k = smooth(R, R * 0.5, Math.sqrt(d));
    return k > 0 ? k * (a * (noise3(x * 22 * f0 + 3, y * 13 * f0, z * 13 * f0) - 0.42) + b * (noise3(x * 40 * f0, y * 30 * f0 + 7, z * 30 * f0) - 0.5)) : 0;
  }, [...lo, ...hi], a);
}

/** The beard: a broad square mass from the ears down over the collar, combed in flat strands laid close. */
function fullBeard(g, F, hd) {
  const rnd = prng(53);
  for (let r = 0; r < 3; r++) for (let i = 0; i < 17; i++) {
    const a = mix(-1.5, 1.5, (i + 0.5 * (r % 2) + 0.25 * rnd()) / 16.5), side = Math.abs(a) / 1.5, y0 = mix(-0.74, 0.02, smooth(0.12, 0.95, side)) - 0.14 * r, y1 = mix(-1.27, -1.0, side ** 2) + 0.16 * (rnd() - 0.5) - 0.02 * r, k = 1.05 - 0.05 * r;
    const P = [0, 0.3, 0.65, 1].map((t) => { const b = 0.13 * Math.sin(Math.min(1, t * 1.4) * Math.PI * 0.5) - 0.04 * t * t; return hd.at((0.7 * k + b) * Math.sin(a), mix(y0, y1, t), (0.8 * k + b * 1.2) * Math.cos(a) + 0.02 + 0.1 * t * (1 - side)); });
    lockMesh(g, F, P, (0.115 + 0.03 * rnd()) * hd.hu, 0.06 * hd.hu, { up: hd.dir([Math.sin(a), -0.1, Math.cos(a)]), ridges: 3, cut: 0.45, root: 0.6, full: 0.5, tip: 0.35, ph: rnd() * 2 });
  }
}

/** The cap of lambskin: a drum that widens upwards, cropped close, with a turned-up band round the brow. */
function papakha(g, F, hd) {
  const n = 180, R = [[-0.02, 0.84], [0.0, 0.95], [0.05, 0.99], [0.2, 1.0], [0.33, 1.01], [0.38, 0.965], [0.55, 1.0], [0.75, 1.04], [0.9, 1.055], [0.98, 1.0], [1.02, 0.84], [1.02, 0.5], [1.0, 0.12]], rows = [];
  for (let j = 0; j <= 56; j++) {
    const q = (j / 56) * (R.length - 1), k = Math.min(R.length - 2, Math.floor(q)), y0 = mix(R[k][0], R[k + 1][0], q - k), r0 = mix(R[k][1], R[k + 1][1], q - k), row = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.2832, x = Math.sin(a) * r0, z = Math.cos(a) * r0;
      // cropped curls: low knobs, close together
      const c = Math.abs(noise3(x * 9.5 + 9, y0 * 9.5 + 2, z * 9.5) - 0.5) * 2, f = noise3(x * 17 + 3, y0 * 17, z * 17 + 5) - 0.5, w = 0.026 * Math.min(1, c * 2.2) - 0.013 + 0.02 * f + 0.02 * Math.sin(a * 7 + 3 * noise3(x * 2, y0 * 1.5, z * 2) * 3), top = smooth(0.8, 1, y0);
      const q2 = r0 + w * (1 - top), y = y0 + w * top;
      row.push(hd.at((0.87 - 0.03 * y0) * q2 * Math.sin(a), 0.4 + y * 0.9 - 0.1 * Math.cos(a) * (1 - y), (0.99 - 0.03 * y0) * q2 * Math.cos(a) - 0.04));
    }
    rows.push(row);
  }
  body(g, F, rows, { k: 0.002 });
}

/** The double bridle, the reins gathered in the left fist, girth, breast strap none; stirrups on their leathers. */
function tack(g, F, C, K, B) {
  const L = K.headLen, H = B.H;
  const P = (l, d, x) => K.headPoint(l, d, x);
  const st = (pts, w = 0.036) => strap(g, F, C, pts, w * L, 0.012 * L, { off: 0.001 });
  const hand = madd(B.arm[1].hand, [0, 1, 0], 0.01);
  st([P(0.7, -0.17, 0), P(0.69, -0.1, 0.1), P(0.67, 0.04, 0.12), P(0.65, 0.2, 0.05), P(0.65, 0.22, 0), P(0.65, 0.2, -0.05), P(0.67, 0.04, -0.12), P(0.69, -0.1, -0.1), P(0.7, -0.17, 0)], 0.045);
  for (const s of [-1, 1]) {
    st([P(0.02, 0.2, 0), P(0.03, 0.17, s * 0.1), P(0.08, 0.08, s * 0.17), P(0.25, 0.03, s * 0.18), P(0.5, 0.0, s * 0.15), P(0.74, -0.02, s * 0.11), P(0.84, -0.04, s * 0.11)]);
    st([P(0.13, 0.22, 0), P(0.12, 0.17, s * 0.1), P(0.1, 0.08, s * 0.17)], 0.045);
    st([P(0.07, 0.08, s * 0.17), P(0.13, -0.1, s * 0.18), P(0.2, -0.28, s * 0.12), P(0.23, -0.34, 0)], 0.03);
    // the long cheek of the curb bit
    strap(g, F, null, [P(0.77, 0.01, s * 0.115), P(0.84, -0.055, s * 0.122), P(0.9, -0.14, s * 0.128), P(0.93, -0.2, s * 0.12)], 0.022 * L, 0.018 * L, { free: true, up: K.headSide, n: 8 });
    for (const [l, d, off] of [[0.85, -0.05, 0], [0.93, -0.2, 1]]) {
      const ring = P(l, d, s * 0.12), rr = [];
      for (let i = 0; i <= 10; i++) rr.push(add(ring, add(mul(K.headDir, Math.cos((i / 10) * 6.2832) * 0.04 * L), mul(K.headUp, Math.sin((i / 10) * 6.2832) * 0.04 * L))));
      strap(g, F, null, rr, 0.016 * L, 0.012 * L, { free: true, up: K.headSide, n: 14 });
      const rein = [];
      for (let i = 0; i <= 12; i++) {
        let p = [0, 1, 2].map((k) => mix(ring[k], hand[k], i / 12));
        p = madd(p, [0, -1, 0], (0.05 + 0.05 * off) * Math.sin((i / 12) * Math.PI));
        if (i < 12) for (let it = 0; it < 40 && C.at(p[0], p[1], p[2]) < 0.014; it++) p = add(p, i > 7 ? [s * 0.009, 0.016, 0.004] : [s * 0.018, 0.002, 0]); // round the neck, then over the sheepskin
        rein.push(p);
      }
      for (let it = 0; it < 8; it++) for (let i = 1; i < 12; i++) {
        // drawn taut over the hide
        rein[i] = [0, 1, 2].map((q) => rein[i][q] * 0.4 + (rein[i - 1][q] + rein[i + 1][q]) * 0.3);
        const v = C.at(rein[i][0], rein[i][1], rein[i][2]);
        if (v < 0.016) rein[i] = madd(rein[i], C.normal(rein[i], 0.05), 0.016 - v);
      }
      strap(g, F, null, rein, 0.026, 0.009, { free: true, up: [s, 0.35, 0], n: 30 });
    }
    // the stirrup under the boot and its leather
    const A = B.leg[s], f = madd(madd(A.ankle, A.toe, 0.052 * H), [0, -1, 0], 0.05 * H), X = norm(cross([0, 1, 0], A.toe));
    const arch = [];
    for (let i = 0; i <= 12; i++) {
      const a = (i / 12) * Math.PI;
      arch.push(madd(madd(f, X, Math.cos(a) * 0.036 * H), [0, 1, 0], Math.sin(a) * 0.07 * H));
    }
    strap(g, F, null, arch, 0.013 * H, 0.0035 * H, { free: true, up: A.toe, n: 16 });
    strap(g, F, null, [madd(f, X, -0.04 * H), madd(f, X, 0.04 * H)], 0.026 * H, 0.0045 * H, { free: true, up: [0, 1, 0], n: 2 });
    const topS = madd(f, [0, 1, 0], 0.07 * H), on = (t, x) => add([0, 1, 2].map((k) => mix(A.ankle[k], A.knee[k], t)), [-s * x * H, 0, 0.012 * H]);
    // up the inner side of the boot, under the thigh
    strap(g, F, C, [topS, on(0.3, 0.038), on(0.6, 0.044), on(0.95, 0.055)], 0.014 * H, 0.004 * H, { n: 14 });
  }
}

/** The rough slab of earth cast with the horse. */
function plate(g, F) {
  const w = 0.64, l0 = -1.26, l1 = 1.36, nx = 110, nz = 230, e = (v, n) => (v / n) * 2 - 1;
  const at = (i, j) => {
    const a = e(i, nx), b = e(j, nz), m = Math.max(Math.abs(a), Math.abs(b));
    const ed = 1 + 0.07 * (noise3(a * 3 + 5, 2, b * 5) - 0.5) + 0.02 * (noise3(a * 14 + 5, 2, b * 28) - 0.5);
    // trodden earth: level under the hoofs, ridges and clods along the middle, worn down at the rim
    const clods = 0.11 * smooth(0.42, 0.75, noise3(a * 2.1 + 3, 1, b * 4.4)) + 0.04 * (noise3(a * 6 + 3, 4, b * 12) - 0.5) + 0.026 * (Math.abs(noise3(a * 11, 9, b * 21) - 0.5) - 0.2) + 0.012 * (noise3(a * 26, 3, b * 52) - 0.5);
    const hoof = Math.exp(-Math.pow((Math.abs(b) - 0.36) / 0.13, 2)) * smooth(0.1, 0.3, Math.abs(a));
    const y = -0.015 + clods * (1 - 0.85 * hoof) * smooth(1, 0.75, m) - 0.06 * smooth(0.84, 1, m) * (0.5 + noise3(a * 5, 8, b * 9));
    return [a * w * ed, y, mix(l0, l1, (b * ed + 1) / 2)];
  };
  // each row runs over the top and back along the underside
  const rows = [];
  for (let j = 0; j <= nz; j++) {
    const top = Array.from({ length: nx + 1 }, (_, i) => at(i, j));
    rows.push([...top, ...top.map((p) => [p[0] * 1.015, -D, p[2] * 1.01]).reverse()]);
  }
  // the ends: a line at half height, so the slab is closed by an upright face
  const end = (row) => row.map((p, i) => [p[0], (p[1] + row[row.length - 1 - i][1]) / 2, p[2]]);
  body(g, F, [end(rows[0]), ...rows, end(rows[nz])], { k: 0.02 });
}
