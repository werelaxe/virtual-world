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
import { Clay, tube, loft, cone, ell, frameTo, add, sub, mul, madd, dot, cross, norm, smooth, mix, noise3, prng } from './clay.js';
import { sculptHorse } from './horse.js';
import { seatRider, torsoOf, armOf, legOf, footOf, wrinkles, drawHead, drawHand } from './rider.js';
import { furMesh, strap, lockMesh, finishOf } from './dress.js';

/** Withers of the horse, height of the standing rider (metres). */
export const HORSE = 2.1, EMPEROR = 2.62;

/** Draw the group with its ground plate; y = 0 the top of the pedestal, +z the way the horse looks. */
export function trubetskoy(g) {
  const h = HORSE, H = EMPEROR, near = g.near, far = g.far, D = 0.1;
  const C = new Clay();
  g.push().at(0, D, 0);
  const K = sculptHorse(C, {
    h, fine: far ? 0 : 1, mouth: 0, ears: 0.55, earLen: 0.95, flare: 0.3, ribs: 0, stallion: true,
    build: { base: 'cob', neckThick: 1.5, crest: 0.05, barrel: 1.24, chest: 1.26, bone: 1.4, hoof: 1.3, legs: 0.9, feather: 0.2, head: 1.2, neckLen: 1.06, muscle: 1.3 },
    pose: { base: 'stand', neck: -64, arch: 58, turn: -6, head: -21, FL: { z: 0.3 }, FR: { z: 0.375 }, HL: { z: -0.42 }, HR: { z: -0.35 } },
  });
  // the docked tail: a short stump, pressed down
  const t0 = K.surface(1.2, 0, -0.03), t1 = K.surface(0.4, 0, 0.02);
  C.add(tube([t0, t1, add(t1, [0, -0.1, -0.06]), add(t1, [0, -0.26, -0.07])], [0.06, 0.075, 0.07, 0.035], {}), 0.04);

  if (!far) rug(C, K);
  const B = seatRider(C, K, {
    H, build: 'heroic', up: 0.018, fwd: 0.0,
    pose: { armR: { to: [-0.135, 0.535, 0.1], pole: [-1, 0.1, -0.55] }, armL: { to: [0.03, 0.6, 0.17], pole: [0.9, -0.35, -0.2] }, look: -8, bow: 2, lean: -1, twist: 0 },
    handR: 'fist', handL: 'fist',
    legR: { a: 42, b: 2, toe: 6, out: 13, gap: -0.02 }, legL: { a: 42, b: 2, toe: 6, out: 13, gap: -0.02 },
  });
  const S = (v) => v * H;
  /* the tunic: a barrel with a sash round it, its skirt over the thighs */
  torsoOf(C, B, { t: (y) => (0.02 + 0.012 * smooth(0.6, 0.72, y)) * (1 - 0.85 * smooth(0.8, 0.85, y)), belly: 1.25, w: 1.16, to: 0.87 });
  C.add(loft([[0.47, 0.118, 0.092], [0.52, 0.122, 0.098], [0.56, 0.115, 0.095]].map(([y, w, d]) => ({ c: B.p(0, y, 0.006), u: B.d([0, 0, 1]), s: [1, 0, 0], rs: S(w), ru: S(d), n: 2.4 })), { capA: S(0.02), capB: S(0.02) }), S(0.02));
  for (const s of [-1, 1]) {
    const A = B.arm[s], L = B.leg[s];
    // heavy sleeves, narrow at the cuff
    C.add(ell(madd(A.sh, [0, 1, 0], S(0.004)), [S(0.058), S(0.05), S(0.056)]), S(0.05));
    armOf(C, B, s, { t: 0.013, to: 2, fat: 0.98 });
    const fd = norm(sub(A.wr, A.el));
    C.add(cone(madd(A.wr, fd, -S(0.03)), madd(A.wr, fd, S(0.0)), S(0.036), S(0.037)), S(0.002));
    legOf(C, B, s, { t: [0.028, 0.024, 0.017, 0.016], fat: 1.12, hipIn: 0.0, k: 0.03 });
    // the trousers bag over the top of the boot
    const sh = norm(sub(L.ankle, L.knee)), th = norm(sub(L.knee, L.hip)), kn = L.knee;
    C.add(ell(add(madd(kn, sh, S(0.018)), [s * S(0.006), 0, S(0.004)]), [S(0.055), S(0.056), S(0.062)]), S(0.03));
    C.add(ell(madd(madd(kn, th, -S(0.07)), sh, S(0.02)), [S(0.052), S(0.05), S(0.08)]), S(0.03));
    C.add(cone(madd(kn, sh, S(0.075)), madd(kn, sh, S(0.085)), S(0.046), S(0.047)), S(0.006)); // the top of the boot
    footOf(C, B, s, { shoe: true, heel: true, fat: 1.18 });
    if (far) continue;
    wrinkles(C, madd(L.ankle, sh, -S(0.085)), madd(L.ankle, sh, -S(0.012)), (t) => S(mix(0.04, 0.031, t)), near ? 6 : 3, S(0.008), { seed: 3 + s, slant: 0.35 });
    if (!near) continue;
    wrinkles(C, madd(A.sh, norm(sub(A.el, A.sh)), S(0.03)), madd(A.el, norm(sub(A.el, A.sh)), S(0.01)), () => S(0.045), 8, S(0.012), { seed: 13 + s, slant: 1.0 });
    wrinkles(C, madd(A.el, fd, S(0.01)), madd(A.wr, fd, -S(0.03)), (t) => S(mix(0.046, 0.034, t)), 5, S(0.007), { seed: 17 + s, slant: 0.9 });
    wrinkles(C, madd(L.hip, th, S(0.05)), madd(kn, th, S(0.01)), () => S(0.074), 7, S(0.01), { seed: 23 + s, slant: 0.9, at: s > 0 ? 1.4 : -1.4 });
    wrinkles(C, madd(kn, sh, S(-0.02)), madd(kn, sh, S(0.075)), (t) => S(0.068), 5, S(0.009), { seed: 27 + s, slant: 0.7 });
  }
  if (!far) {
    // the sash, the fold where the tunic crosses, the strap from the right shoulder, the high collar
    const ring = (y, a, b, z = 0.004) => {
      const p = [];
      for (let i = 0; i <= 16; i++) {
        const t = (i / 16) * 6.2832;
        p.push(B.p(a * Math.sin(t), y, z + b * Math.cos(t)));
      }
      return p;
    };
    C.add(tube(ring(0.578, 0.112, 0.104, 0.008), [S(0.026), S(0.014)], { up: ring(0.578, 0.112, 0.104).map((q) => norm(sub(q, B.p(0, 0.578, 0)))), sub: 2 }), S(0.005));
    C.add(cone(B.p(0, 0.846, 0.0), B.p(0, 0.862, 0.003), S(0.046), S(0.044)), S(0.006));
    if (near) {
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
  /* the thumb of the sculptor: the whole surface is dabbed */
  if (near) {
    const b = C.bounds();
    C.relief((x, y, z) => 0.011 * (noise3(x * 11 + 3, y * 6, z * 11) - 0.5) + 0.007 * (noise3(x * 24, y * 15 + 7, z * 24) - 0.5), b, 0.012);
  }
  if (far) C.grow = 0.045;

  const cell = near ? 0.0245 : g.mid ? 0.065 : 0.2;
  const ball = near ? [{ c: K.headPoint(0.45, -0.02, 0), r: K.headLen * 0.72 }] : null;
  const st = [C.emit(g, { cell, H: 3.2, skip: ball, ao: near ? 0.13 : cell * 2 })];
  if (near) st.push(C.emit(g, { cell: cell * 0.55, H: 3.2, only: ball, ao: 0.08 }));
  if (!far) {
    const F = finishOf(g, 3.2);
    mane(g, F, C, K, near);
    if (near) {
      belts(g, F, C, B);
      rugFur(g, F, C, K);
      tack(g, F, C, K, B);
    }
    const hd = drawHead(g, B, {
      hair: 'short', flat: true, beard: { style: 'full', len: 0.42, T: 0.16, n: 24 }, moustache: true, seed: 29,
      face: { type: 'portrait', cheeks: 0.7, jawW: 1.15, noseProj: 0.95, noseW: 1.15, brow: 1.15, cheekbone: 1.0, eyeOpen: 0.85 },
    }, near ? 3 : 1);
    papakha(g, F, hd, near);
    drawHand(g, B, -1, 'fist', near ? 3 : 1);
    drawHand(g, B, 1, 'fist', near ? 3 : 1);
  } else {
    g.push().at(...B.p(0, 0.94, 0.005));
    g.box({ w: S(0.12), h: S(0.15), d: S(0.13), y: -S(0.07) });
    g.pop();
  }
  g.pop();
  plate(g, D);
  return { K, B, C, st };
}

/** The strap from the right shoulder, the two cords of the aiguillette, the seam of the tunic with its hooks. */
function belts(g, F, C, B) {
  const S = (v) => v * B.H, P = (L) => L.map((q) => B.p(...q));
  strap(g, F, C, P([[-0.06, 0.84, -0.045], [-0.066, 0.85, 0.0], [-0.066, 0.8, 0.085], [-0.045, 0.74, 0.118], [0.0, 0.68, 0.128], [0.05, 0.63, 0.122], [0.1, 0.59, 0.09]]), S(0.02), S(0.004), { n: 26 });
  for (const e of [0, 1]) strap(g, F, C, P([[-0.115, 0.83, 0.01], [-0.1, 0.785 - e * 0.02, 0.08], [-0.06, 0.755 - e * 0.028, 0.115], [-0.015, 0.76 - e * 0.022, 0.12], [0.03, 0.8 - e * 0.012, 0.1]]), S(0.009), S(0.006), { n: 20 });
  // the shoulder boards and the edge of the collar
  for (const s of [-1, 1]) strap(g, F, C, P([[s * 0.05, 0.87, -0.004], [s * 0.085, 0.86, -0.004], [s * 0.128, 0.835, -0.002]]), S(0.036), S(0.006), { n: 8 });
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
    const a = Math.abs(noise3(x * 17 + 3, y * 15, z * 17) - 0.5) * 2, b = noise3(x * 33, y * 27 + 7, z * 33) - 0.5;
    const roll = Math.exp(-Math.pow((lean - z1 + 0.05) / 0.045, 2)) * 0.03 + Math.exp(-Math.pow((z - z0 - 0.05) / 0.05, 2)) * 0.008;
    return m * h * (0.014 + roll + 0.022 * a + 0.012 * b);
  }, [-0.62 * h, y0 - 0.1, z0 - 0.1, 0.62 * h, h * 1.3, z1 + 0.25], 0.09 * h);
}
function rugFur(g, F, C, K) {
  const rnd = prng(41);
  for (const s of [-1, 1]) {
    const pts = [];
    for (let i = 0; i < 46; i++) {
      const u = mix(4.7, 10.5, rnd());
      pts.push(K.surface(u, s * mix(78, 85, rnd()), 0.05));
    }
    furMesh(g, F, C, pts, (p) => [Math.sign(p[0]) * 0.15, -1, 0.7 * Math.sin(p[2] * 13 + p[1] * 7)], 0.09, 0.02, 0.022, { seed: 3 + s, lift: 0.05, spread: 1.4 });
  }
}

/** The hogged mane: short ragged tufts standing up and flopping to the right, a clump between the ears. */
function mane(g, F, C, K, near) {
  const rnd = prng(17), h = K.h, n = near ? 150 : 14;
  const C0 = [];
  for (let u = 11.6; u <= 17.4; u += 0.58) C0.push(K.surface(u, 0, 0.004));
  C0.push(K.headPoint(-0.06, 0.13, 0), K.headPoint(0.0, 0.17, 0));
  // it lies on the neck in matted wisps, most of them to the near side of the crest, a few stand
  for (let i = 0; i < n; i++) {
    const t = ((i + rnd() * 0.8) / n) * (C0.length - 1), k = Math.min(C0.length - 2, Math.floor(t));
    const p = C.snap(add(mul(C0[k], 1 - t + k), mul(C0[k + 1], t - k)), -0.012, 4);
    const ax = norm(sub(C0[k + 1], C0[k])), side = i % 4 === 0 ? 1 : -1, up = i % 9 === 4 ? 0.3 : 0.07;
    const l = (0.07 + 0.06 * rnd()) * h * (t > 9.6 ? 0.7 : 1), al = (rnd() - 0.75) * 0.9;
    const pts = [p];
    let q = p, N = C.normal(p, 0.05);
    const N0 = N;
    for (let e = 1; e <= 4; e++) {
      const dn = norm(madd([side, -0.25, 0], N, -dot([side, -0.25, 0], N)));
      q = add(q, mul(norm(add(add(dn, mul(ax, al)), mul(N, up))), l / 4));
      const d = C.at(q[0], q[1], q[2]);
      if (d < 0.012 * h || up < 0.2) q = madd(q, N, (0.006 + 0.004 * e) * h - d);
      N = C.normal(q, 0.05);
      pts.push(q);
    }
    lockMesh(g, F, pts, (0.007 + 0.007 * rnd()) * h, 0.009 * h, { up: N0, rows: near ? 4 : 3, seg: near ? 5 : 4, ridges: 0, tip: 0.2, full: 0.4, root: 0.8, ph: rnd() * 2 });
  }
}

/** The cap of lambskin: a low drum of small curls. */
function papakha(g, F, hd, near) {
  const n = near ? 40 : 10, rows = near ? [[-0.02, 0.9, 0], [0.06, 1.0, 0.2], [0.22, 1.02, 0.25], [0.38, 1.0, 0.1], [0.54, 1.03, 0.25], [0.7, 1.01, 0.1], [0.86, 1.03, 0.15], [0.97, 0.96, 0], [1.0, 0.6, 0.4], [0.98, 0.0, 0]] : [[-0.02, 0.9, 0], [0.1, 1.0, 0.2], [0.88, 1.03, 0.15], [1.0, 0.8, 0], [0.98, 0.0, 0]];
  const v0 = g.nv, m = rows.length;
  for (const [y, r, c] of rows) for (let i = 0; i <= n; i++) {
    const a = (i / n) * 6.2832;
    const w = near && y < 0.99 ? 0.13 * (noise3(Math.sin(a) * 7 + 9, y * 6, Math.cos(a) * 7) - 0.5) : 0;
    const q = r + w;
    const nn = hd.dir(y > 0.95 ? [Math.sin(a) * 0.25, 1, Math.cos(a) * 0.25] : [Math.sin(a), 0.05, Math.cos(a)]);
    F.vert(hd.at(0.9 * q * Math.sin(a), 0.4 + y * 0.86 - 0.1 * Math.cos(a) * (1 - y), 1.02 * q * Math.cos(a) - 0.04), norm(nn), c);
  }
  for (let j = 0; j < m - 1; j++) for (let i = 0; i < n; i++) {
    const a = v0 + j * (n + 1) + i, b = a + 1, c = a + n + 1, d = c + 1;
    g.tri(a, b, d);
    g.tri(a, d, c);
  }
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
    for (const [l, d, off] of [[0.85, -0.05, 0], [0.93, -0.2, 1]]) {
      const ring = P(l, d, s * 0.12), rr = [];
      for (let i = 0; i <= 10; i++) rr.push(add(ring, add(mul(K.headDir, Math.cos((i / 10) * 6.2832) * 0.04 * L), mul(K.headUp, Math.sin((i / 10) * 6.2832) * 0.04 * L))));
      strap(g, F, null, rr, 0.016 * L, 0.012 * L, { free: true, up: K.headSide, n: 14 });
      const rein = [];
      for (let i = 0; i <= 12; i++) {
        let p = [0, 1, 2].map((k) => mix(ring[k], hand[k], i / 12));
        p = madd(p, [0, -1, 0], (0.05 + 0.05 * off) * Math.sin((i / 12) * Math.PI));
        if (i < 12) for (let it = 0; it < 40 && C.at(p[0], p[1], p[2]) < 0.014; it++) p = add(p, [s * 0.018, 0.002, 0]);
        rein.push(p);
      }
      for (let it = 0; it < 4; it++) for (let i = 1; i < 12; i++) if (Math.abs(rein[i][0]) < Math.abs((rein[i - 1][0] + rein[i + 1][0]) / 2)) rein[i][0] = (rein[i - 1][0] + rein[i + 1][0]) / 2;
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
    const topS = madd(f, [0, 1, 0], 0.07 * H), hang = add(A.knee, [s * 0.075 * H, -0.02 * H, -0.02 * H]);
    strap(g, F, null, [topS, [0, 1, 2].map((k) => mix(topS[k], hang[k], 0.5)), hang], 0.014 * H, 0.004 * H, { free: true, up: [s, 0, 0], n: 6 });
  }
}

/** The rough slab of earth cast with the horse. */
function plate(g, D) {
  const w = 0.62, l0 = -1.22, l1 = 1.24, nx = g.near ? 14 : g.mid ? 4 : 1, nz = g.near ? 30 : g.mid ? 8 : 2;
  const F = finishOf(g, 3.2), e = (v, n) => (v / n) * 2 - 1;
  const at = (i, j) => {
    const a = e(i, nx), b = e(j, nz);
    const ed = 1 + 0.07 * (noise3(a * 3 + 5, 2, b * 5) - 0.5);
    const y = D - 0.012 + 0.05 * (noise3(a * 2.6 + 3, 1, b * 5.2) - 0.45) * smooth(1, 0.8, Math.max(Math.abs(a), Math.abs(b))) - 0.03 * smooth(0.86, 1, Math.max(Math.abs(a), Math.abs(b)));
    return [a * w * ed, g.far ? D : y, mix(l0, l1, (b * ed + 1) / 2)];
  };
  const v0 = g.nv;
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const p = at(i, j), dx = sub(at(i + 0.5, j), at(i - 0.5, j)), dz = sub(at(i, j + 0.5), at(i, j - 0.5));
    F.vert(p, norm(cross(dz, dx), [0, 1, 0]), 0.35);
  }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const a = v0 + j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1;
    g.tri(a, c, d);
    g.tri(a, d, b);
  }
  // its rim
  const rim = [];
  for (let i = 0; i < nx; i++) rim.push(at(i, 0));
  for (let j = 0; j < nz; j++) rim.push(at(nx, j));
  for (let i = nx; i > 0; i--) rim.push(at(i, nz));
  for (let j = nz; j >= 0; j--) rim.push(at(0, j));
  const v1 = g.nv;
  rim.forEach((p) => {
    const n = norm([p[0] / w, 0.1, (p[2] - 0.01) / 1.23]);
    F.vert(p, n, 0.2);
    F.vert([p[0] * 1.015, 0, p[2] * 1.01], n, 0.5);
  });
  for (let i = 0; i < rim.length - 1; i++) {
    const a = v1 + i * 2;
    g.tri(a, a + 2, a + 3);
    g.tri(a, a + 3, a + 1);
  }
}
