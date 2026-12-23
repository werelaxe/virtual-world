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
import { body, furMesh, strap, finishOf } from '../lib/dress.js';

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
    C.add(ell(madd(A.sh, [-s * 0.4, 1, 0], -S(0.012)), [S(0.054), S(0.05), S(0.056)]), S(0.055)); // round, sloping shoulders
    armOf(C, B, s, { t: 0.013, to: 2, fat: 0.98 });
    const fd = norm(sub(A.wr, A.el));
    C.add(cone(madd(A.wr, fd, -S(0.066)), madd(A.wr, fd, -S(0.004)), S(0.0425), S(0.0385)), S(0.003)); // a broad stiff cuff
    legOf(C, B, s, { t: [0.028, 0.02, 0.012, 0.016], fat: 1.08, hipIn: 0.0, k: 0.03 });
    // the trousers bag over the top of the boot
    const sh = norm(sub(L.ankle, L.knee)), th = norm(sub(L.knee, L.hip)), kn = L.knee;
    C.add(ell(add(madd(kn, sh, S(0.018)), [s * S(0.006), 0, S(0.004)]), [S(0.049), S(0.048), S(0.056)]), S(0.02));
    C.add(ell(madd(madd(kn, th, -S(0.07)), sh, S(0.02)), [S(0.05), S(0.05), S(0.085)]), S(0.04));
    C.add(cone(madd(kn, sh, S(0.055)), madd(kn, sh, S(0.062)), S(0.054), S(0.05)), S(0.012)); // the hem hangs over the boot
    C.add(cone(madd(kn, sh, S(0.05)), madd(kn, sh, S(0.15)), S(0.0405), S(0.036)), S(0.004)); // its stiff shaft
    footOf(C, B, s, { shoe: true, heel: true, fat: 1.18 });
    wrinkles(C, madd(L.ankle, sh, -S(0.085)), madd(L.ankle, sh, -S(0.012)), (t) => S(mix(0.04, 0.031, t)), 6, S(0.008), { seed: 3 + s, slant: 0.35 });
    wrinkles(C, madd(A.sh, norm(sub(A.el, A.sh)), S(0.03)), madd(A.el, norm(sub(A.el, A.sh)), S(0.01)), () => S(0.048), 5, S(0.0065), { seed: 13 + s, slant: 2.6 });
    wrinkles(C, madd(A.el, fd, S(0.005)), madd(A.wr, fd, -S(0.07)), (t) => S(mix(0.046, 0.041, t)), 3, S(0.005), { seed: 17 + s, slant: 2.2 });
    wrinkles(C, madd(L.hip, th, S(0.05)), madd(kn, th, S(0.01)), () => S(0.076), 7, S(0.008), { seed: 23 + s, slant: 1.2, at: s > 0 ? 1.4 : -1.4 });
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
    C.add(cone(B.p(0, 0.846, 0.0), B.p(0, 0.862, 0.003), S(0.046), S(0.044)), S(0.006));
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
      return m * S(0.0095) * (1 - 1.5 * Math.sin(q) ** 2);
    }, [c[0] - S(0.21), c[1] - S(0.08), c[2] - S(0.2), c[0] + S(0.21), c[1] + S(0.04), c[2] + S(0.2)], S(0.012));
  }
  /* the thumb of the sculptor: the whole surface is dabbed */
  {
    const b = C.bounds();
    // broad planes pressed with the thumb, a few long strokes down the form, the grain of the clay
    C.relief((x, y, z) => 0.022 * (Math.abs(noise3(x * 6 + 3, y * 4.5, z * 6) - 0.5) - 0.15) + 0.006 * (noise3(x * 22, y * 5 + 7, z * 22) - 0.5) + 0.007 * (noise3(x * 17 + y * 6, y * 13 + 7, z * 17 - y * 5) - 0.5) + 0.003 * (noise3(x * 38, y * 30 + 7, z * 38) - 0.5), b, 0.024);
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
      hair: 'short', flat: true, beard: { style: 'full', len: 0.25, T: 0.16, n: 30 }, moustache: true, seed: 29,
      face: { type: 'portrait', cheeks: 0.7, jawW: 1.15, noseProj: 0.95, noseW: 1.15, brow: 1.15, cheekbone: 1.0, eyeOpen: 0.85 },
    });
    papakha(g, F, hd);
  }
  plate(g, F);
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

/** The strap from the right shoulder, the two cords of the aiguillette, the seam of the tunic with its hooks. */
function belts(g, F, C, B) {
  const S = (v) => v * B.H, P = (L) => L.map((q) => B.p(...q));
  strap(g, F, C, P([[-0.06, 0.84, -0.045], [-0.066, 0.85, 0.0], [-0.066, 0.8, 0.085], [-0.045, 0.74, 0.118], [0.0, 0.68, 0.128], [0.05, 0.63, 0.122], [0.1, 0.59, 0.09]]), S(0.02), S(0.004), { n: 26 });
  for (const e of [0, 1]) strap(g, F, C, P([[-0.115, 0.83, 0.01], [-0.1, 0.785 - e * 0.02, 0.08], [-0.06, 0.755 - e * 0.028, 0.115], [-0.015, 0.76 - e * 0.022, 0.12], [0.03, 0.8 - e * 0.012, 0.1]]), S(0.014), S(0.011), { n: 24 });
  // the shoulder boards and the edge of the collar
  for (const s of [-1, 1]) strap(g, F, C, P([[s * 0.052, 0.87, 0.0], [s * 0.085, 0.86, 0.0], [s * 0.116, 0.84, 0.0]]), S(0.026), S(0.006), { n: 8, sink: 0.2 });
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

/** The cap of lambskin: a drum that widens upwards, cropped close, with a turned-up band round the brow. */
function papakha(g, F, hd) {
  const n = 180, R = [[-0.02, 0.84], [0.0, 0.95], [0.05, 0.99], [0.2, 1.0], [0.33, 1.01], [0.38, 0.965], [0.55, 1.0], [0.75, 1.04], [0.9, 1.055], [0.98, 1.0], [1.02, 0.84], [1.02, 0.5], [1.0, 0.12]], rows = [];
  for (let j = 0; j <= 56; j++) {
    const q = (j / 56) * (R.length - 1), k = Math.min(R.length - 2, Math.floor(q)), y0 = mix(R[k][0], R[k + 1][0], q - k), r0 = mix(R[k][1], R[k + 1][1], q - k), row = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.2832, x = Math.sin(a) * r0, z = Math.cos(a) * r0;
      // cropped curls: low knobs, close together
      const c = Math.abs(noise3(x * 9.5 + 9, y0 * 9.5 + 2, z * 9.5) - 0.5) * 2, f = noise3(x * 17 + 3, y0 * 17, z * 17 + 5) - 0.5, w = 0.05 * Math.min(1, c * 2.2) - 0.025 + 0.035 * f, top = smooth(0.8, 1, y0);
      const q2 = r0 + w * (1 - top), y = y0 + w * top;
      row.push(hd.at(0.9 * q2 * Math.sin(a), 0.4 + y * 0.86 - 0.1 * Math.cos(a) * (1 - y), 1.02 * q2 * Math.cos(a) - 0.04));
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
