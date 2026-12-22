/**
 * The Bronze Horseman (E. M. Falconet, 1768-1782; the head by M.-A. Collot, the serpent by F. Gordeev) in clay.
 *
 * What makes it unlike any other, from the photographs: the horse rears on the slope of the rock with its hind legs
 * folded deep under it, the body at about 35 degrees, the neck arched and thick, the muzzle thrust out with an open
 * mouth, the mane blown back in ragged flames; the near foreleg folds tight, the off one reaches further; the tail
 * falls in heavy wet strands and touches the back of the serpent, which winds from under the off hind hoof over the
 * ramp. Peter sits without stirrups on a bearskin whose paws hang down the horse's flanks: a loose tunic to the
 * elbows and over the thighs, a cloak across the breast and down the back over the croup, bare shins in sandals, a
 * short sword at the left hip, curls to the nape under a laurel wreath; the left hand holds the reins at the waist,
 * the right arm is stretched out level over the river with an open palm.
 */
import { Clay, tube, loft, cone, ell, frameTo, add, sub, mul, madd, dot, cross, norm, clamp, smooth, mix, prng } from './clay.js';
import { sculptHorse, maneOf, forelockOf, tailCore, tailOf } from './horse.js';
import { seatRider, torsoOf, armOf, legOf, footOf, wrinkles, drawHead, drawHand, curlsOf } from './rider.js';
import { cloth, furMesh, strap, lockMesh, finishOf } from './dress.js';

/** The horse and the rider's proportions (metres): withers of the standing horse, height of the standing rider. */
export const HORSE = 3.5, PETER = 4.2;

const POSE = {
  base: 'pesade', pitch: 34, drop: 0.24, turn: 9, neck: -14, arch: 27, head: 30, tilt: 0, twist: 0,
  FL: [100, 6, -34], FR: [86, 38, -4], HL: { z: -0.17, tilt: 46 }, HR: { z: 0.0, tilt: 60 },
};

/**
 * Draw the group. The hind hooves stand round the origin of the frame; `ground(z)` is the height of the rock there.
 * @param {import('../../kit/geo.js').Geo} g
 * @param {{ground: (z: number) => number}} o
 */
export function falconet(g, o) {
  const h = HORSE, H = PETER, near = g.near, far = g.far;
  const C = new Clay();
  const G = o.ground;
  const pose = { ...POSE, HL: { ...POSE.HL, y: G(POSE.HL.z * h) / h }, HR: { ...POSE.HR, y: G(POSE.HR.z * h) / h } };
  const K = sculptHorse(C, {
    h, pose, fine: far ? 0 : 1, mouth: 2, earL: 0.9, earR: 0.6, flare: 1, ribs: 0.3, veins: near,
    build: { base: 'parade', neckThick: 1.26, crest: 0.05, neckLen: 0.98, barrel: 1.07, chest: 1.1, quarters: 1.1, muscle: 1.6, bone: 1.14, head: 0.96, feather: 0 },
  });

  /* the tail: up out of the croup, then down in one long sweep to the back of the serpent */
  const T0 = K.surface(1.4, 0, -0.03), T1 = K.surface(0.75, 0, 0.035);
  const tz = -0.53 * h, foot = [0.06, G(tz) + 0.36, tz];
  const tail = [T0, T1, add(T1, [0, -0.2, -0.2]), mix3(add(T1, [0, -0.2, -0.24]), foot, 0.3), mix3(add(T1, [0.03, -0.2, -0.22]), foot, 0.66), foot, add(foot, [0.02, -0.16, -0.3]), add(foot, [-0.02, -0.14, -0.62])];
  const tw = (t) => 0.034 + 0.034 * smooth(0.02, 0.35, t) + 0.016 * smooth(0.4, 0.75, t) - 0.02 * smooth(0.8, 1, t);
  tailCore(C, K, tail, { w: tw, flat: 0.85, up: [1, 0, 0], core: far ? 1 : 0.8 });

  /* the serpent, crushed: its head on the rock beside the off hind hoof, the body under the hoof, thrown up behind it
     in a coil, under the ends of the tail and down the ramp in two bends to a thin tip on the near side */
  const snake = [
    [-0.98, 0.15, 0.2], [-0.74, 0.13, 0.12], [-0.5, 0.1, 0.02], [-0.33, 0.09, -0.02], [-0.3, 0.16, -0.24], [-0.36, 0.33, -0.46], [-0.24, 0.42, -0.72], [0.02, 0.3, -0.94], [0.16, 0.14, -1.18], [0.1, 0.16, -1.46], [-0.02, 0.27, tz + 0.12],
    [0.05, 0.27, tz - 0.28], [0.14, 0.14, tz - 0.7], [0.2, 0.13, tz - 1.15], [0.1, 0.13, tz - 1.5], [-0.18, 0.2, tz - 1.42], [-0.46, 0.15, tz - 1.5], [-0.46, 0.12, tz - 1.82], [-0.12, 0.12, tz - 1.98], [0.26, 0.11, tz - 1.94], [0.56, 0.08, tz - 2.14], [0.9, 0.04, tz - 2.26],
  ].map(([x, y, z]) => [x, G(z) + y - Math.max(0, Math.abs(x) - 0.7) * 0.12, z]);
  const SN = snake.length;
  const sr = (i) => (i < 4 ? mix(0.085, 0.12, i / 4) : 0.125 * Math.pow(1 - clamp((i - 9) / (SN - 8.4), 0, 1), 0.62));
  if (!far) {
    C.add(tube(snake, snake.map((_, i) => sr(i)), { sub: 4 }), 0.008);
    // the flat head with the open jaws
    const e = snake[0], d = norm([-1, -0.12, 0.35]);
    const [X, U] = frameTo(d);
    const hp = (a, b, c = 0) => madd(madd(madd(e, d, a), U, b), X, c);
    const jaw = (rows, k) => C.add(loft(rows.map(([a, b, w, t]) => ({ c: hp(a, b), u: U, s: X, rs: w, ru: t })), {}), k);
    jaw([[-0.08, 0.0, 0.085, 0.085], [0.06, 0.02, 0.13, 0.075], [0.2, 0.05, 0.11, 0.05], [0.34, 0.075, 0.05, 0.028]], 0.03);
    jaw([[-0.02, -0.03, 0.085, 0.05], [0.1, -0.055, 0.1, 0.032], [0.26, -0.085, 0.045, 0.02]], 0.02);
    for (const s of [-1, 1]) C.add(ell(hp(0.1, 0.085, s * 0.075), [0.03, 0.026, 0.03]), 0.008);
  }

  /* the rider's body */
  const B = seatRider(C, K, {
    H, build: 'normal', up: 0.02, fwd: -0.004,
    pose: { armR: [88, 38, 6], armL: { to: [0.055, 0.655, 0.135], pole: [0.9, -0.5, -0.4] }, look: -16, bow: -4, lean: -1, twist: -8, tilt: 2 },
    handR: 'flat', handL: 'fist',
    legR: { a: 78, b: 20, toe: 12, out: 10, gap: 0.012 }, legL: { a: 80, b: 18, toe: 8, out: 10, gap: 0.012 },
  });
  if (!far) hide(C, K);
  torsoOf(C, B, { t: 0.01 });
  for (const s of [-1, 1]) {
    armOf(C, B, s, { t: 0.009, to: 1 });
    legOf(C, B, s, { fat: 1.06, hipIn: 0.02 });
    footOf(C, B, s, { sandal: true });
    // the thigh under the tunic
    const L = B.leg[s];
    C.add(cone(L.hip, madd(L.knee, norm(sub(L.knee, L.hip)), -0.02 * H), 0.074 * H, 0.05 * H), 0.02 * H);
    sleeve(C, B, s, near);
  }
  if (far) {
    // the cloak as one mass
    C.add(loft([[0.83, 0.1, -0.02], [0.68, 0.13, -0.07], [0.52, 0.16, -0.13], [0.42, 0.2, -0.22]].map(([y, w, z]) => ({ c: B.p(0, y, z), u: B.d([0, 0, 1]), s: [1, 0, 0], rs: w * H, ru: 0.05 * H })), {}), 0.05);
  } else sword(C, B);

  /* the skins of the clay: the body, and finer the horse's head */
  if (far) C.grow = 0.07;
  const cell = near ? 0.035 : g.mid ? 0.092 : 0.27;
  const ball = near ? [{ c: K.headPoint(0.45, -0.02, 0), r: K.headLen * 0.72 }] : null;
  const st = [C.emit(g, { cell, H: 5, skip: ball, ao: near ? 0.17 : cell * 2 })];
  if (near) st.push(C.emit(g, { cell: cell * 0.5, H: 5, only: ball, ao: 0.1 }));
  if (far) return { K, B, C, st };

  /* hair, fur, cloth and straps */
  const F = finishOf(g, 5);
  maneOf(g, F, C, K, {
    n: near ? 64 : 14, seed: 5, side: 0, w: near ? 0.021 : 0.05, th: 0.012, spread: 0.03, cling: 0.7,
    // flames lying along the back of the neck, layer over layer, their ends curling off it
    fall: (t, i, rnd) => {
      const l = (0.15 + 0.09 * rnd()) * (t > 0.86 ? 0.7 : 1), sd = 0.3 + 0.75 * rnd(), cu = (rnd() - 0.45) * 0.22;
      const up = (i % 5 === 0 && t < 0.85 ? 0.34 : 0.08) * rnd(), a = [];
      for (let q = 0; q <= 7; q++) {
        const e = q / 7;
        a.push([l * (sd * e * (1.35 - 0.6 * e) + cu * 0.5 * Math.sin(e * 5)), l * (0.1 * Math.sin(Math.PI * Math.min(1, e * 1.5)) - 0.25 * sd * e + up * e * e * e), -l * (0.1 * e + 0.85 * Math.pow(e, 1.15))]);
      }
      return a;
    },
  });
  forelockOf(g, F, C, K, { n: 4, len: 0.34, seed: 3, sweep: 0.05 });
  tailOf(g, F, C, K, tail, { seed: 4, w: tw, flat: 0.85, up: [1, 0, 0], n: near ? 44 : 10, lw: near ? 0.3 : 0.75, twist: 0.08, wave: 0.022, splay: 0.25, over: 0.03 });
  if (near) {
    scales(g, F, snake, sr);
    hideFur(g, F, C, K);
  }
  dress(g, F, C, K, B, near);
  if (near) bridle(g, F, C, K, B);
  const hd = drawHead(g, B, {
    hair: { style: 'curls', T: 0.15, G: 0.06, line: 'male', falls: 0 }, headdress: 'wreath',
    face: { type: 'portrait', cheeks: 0.55, noseProj: 0.92, noseHook: 0, noseDip: 0.4, noseTip: 1.15, brow: 1.25, chin: 1.05, jawW: 1.08, eyeW: 1.12, eyeOpen: 1.15, lips: 1.05, cheekbone: 1.1 },
    moustache: true, seed: 17,
  }, near ? 3 : 1);
  curlsOf(g, F, hd, { n: near ? 13 : 7, rows: near ? 3 : 1, len: 0.8, w: near ? 0.12 : 0.2, out: 0.16, y: -0.1, seed: 9 });
  drawHand(g, B, -1, 'flat', near ? 3 : 1);
  drawHand(g, B, 1, 'fist', near ? 3 : 1);
  return { K, B, C, st };
}

const mix3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

/** The bearskin in clay: a thick pad over the back, a paw behind each leg and a shorter one before it. */
const PAWS = [[5.7, 60, 4.7, 108, 1], [9.7, 66, 10.0, 100, 0.8]];
const pawOf = (K, s, [u0, a0, u1, a1]) => [0, 1, 2, 3, 4, 5].map((q) => K.surface(mix(u0, u1, q / 5), s * mix(a0, a1, q / 5), 0.012));
function hide(C, K) {
  const rows = [];
  for (let i = 0; i <= 7; i++) {
    const u = mix(5.2, 10.2, i / 7), sec = [];
    for (let j = 0; j <= 10; j++) sec.push(K.surface(u, mix(-84, 84, j / 10) * (0.88 + 0.12 * Math.sin(i * 2.1) * (Math.abs(j - 5) / 5)), 0.003));
    rows.push(sec);
  }
  for (let j = 0; j < 10; j++) {
    const p = rows.map((r) => mul(add(r[j], r[j + 1]), 0.5));
    C.add(tube(p, [0.21, 0.045], { up: p.map((q) => C.normal(q, 0.05)), sub: 1 }), 0.03);
  }
  for (const s of [-1, 1]) for (const w of PAWS) {
    const pw = pawOf(K, s, w), L = w[4];
    C.add(tube(pw, [0.13, 0.12, 0.1, 0.095, 0.105, 0.075].map((r) => [r * L, 0.06]), { up: pw.map((p) => C.normal(p, 0.03)), sub: 2 }), 0.02);
    const e = pw[5], d = norm(sub(pw[5], pw[4])), N = C.normal(e, 0.03), X = cross(d, N);
    for (let c = -1.5; c <= 1.5; c++) C.add(cone(madd(madd(e, d, 0.03), X, c * 0.045 * L), madd(madd(madd(e, d, 0.14), X, c * 0.055 * L), N, 0.012), 0.028 * L, 0.012), 0.008);
  }
}

/** Its fur: tufts over the flanks of the hide, ragged at its lower edge, and down the paws. */
function hideFur(g, F, C, K) {
  const rnd = prng(11);
  const down = norm(sub(K.surface(7, 95, 0), K.surface(7.6, 60, 0)));
  for (const s of [-1, 1]) {
    const pts = [];
    for (let i = 0; i < 150; i++) pts.push(K.surface(mix(5.0, 10.3, rnd()), s * mix(56, 92, Math.pow((i + rnd()) / 150, 0.7)), 0.02));
    furMesh(g, F, C, pts, (p) => [Math.sign(p[0]) * 0.1, down[1], down[2]], 0.36, 0.034, 0.024, { seed: 21 + s, lift: 0.1, spread: 0.8 });
    for (const w of PAWS) {
      const pw = pawOf(K, s, w), q = [];
      for (let i = 0; i < 22; i++) {
        const t = ((i + rnd()) / 22) * 0.86 * 5, a = Math.min(4, Math.floor(t));
        const p = mix3(pw[a], pw[a + 1], t - a), d = norm(sub(pw[a + 1], pw[a]));
        q.push(madd(p, cross(d, C.normal(p, 0.03)), (rnd() - 0.5) * 0.2 * w[4]));
      }
      furMesh(g, F, C, q, () => norm(sub(pw[5], pw[0])), 0.2, 0.04, 0.022, { seed: 5 + w[1] + s, lift: 0.06 });
    }
  }
}

/** The wide sleeve of the tunic to the elbow. */
function sleeve(C, B, s, near) {
  const H = B.H, S = (v) => v * H;
  const A = B.arm[s], d = norm(sub(A.el, A.sh));
  const el = madd(A.el, d, -S(0.012));
  const [X, U] = frameTo(d, [0, 1, 0]);
  C.add(loft([[0.0, 0.044], [0.4, 0.049], [0.8, 0.05], [1, 0.053]].map(([t, r]) => ({ c: madd(mix3(A.sh, el, t), [0, -1, 0], S(0.007) * t), u: U, s: X, rs: S(r) * 0.92, ru: S(r) * 0.88, rd: S(r) * 1.15 })), { capB: S(0.008) }), S(0.012));
  if (near) wrinkles(C, madd(A.sh, d, S(0.02)), madd(el, [0, -1, 0], S(0.004)), () => S(0.047), 8, S(0.009), { seed: 9 + s, slant: 1.2 });
}

/** The short sword at the left hip. */
function sword(C, B) {
  const p = B.p(0.1, 0.55, 0.0), d = norm(B.d([0.12, -0.62, -0.78], 0.5));
  const [X, U] = frameTo(d, [1, 0, 0]);
  C.add(loft([[-0.02, 0.055], [0.25, 0.055], [0.62, 0.05], [0.86, 0.045], [0.93, 0.02]].map(([a, w]) => ({ c: madd(p, d, a), u: U, s: X, rs: w, ru: 0.026, n: 2.4 })), {}), 0.004);
  C.add(cone(madd(p, d, -0.02), madd(p, d, -0.24), 0.027, 0.027), 0.004);
  C.add(cone(madd(madd(p, d, -0.035), X, -0.11), madd(madd(p, d, -0.035), X, 0.11), 0.023, 0.023), 0.006);
  C.add(ell(madd(p, d, -0.28), [0.046, 0.046, 0.046]), 0.006);
}

/** The scales of the serpent: rows of small shields along the back. */
function scales(g, F, path, r) {
  const n = path.length;
  for (let u = 0.3; u < n - 1.3; u += 0.13) {
    const e = chain(path, u), R = r(u);
    const [X, U] = frameTo(e.t);
    for (let j = -3; j <= 3; j++) {
      const a = (j + (Math.round(u / 0.13) % 2) * 0.5) * 0.42;
      const nn = add(mul(X, Math.sin(a)), mul(U, Math.cos(a)));
      const c = madd(e.p, nn, R * 0.985), s = cross(e.t, nn);
      const v0 = g.nv, w = R * 0.2, l = R * 0.24;
      const pt = [madd(c, e.t, -l), madd(c, s, w), madd(c, e.t, l), madd(c, s, -w), madd(c, nn, R * 0.07)];
      pt.forEach((q, i) => F.vert(q, i < 4 ? norm(add(nn, mul(i % 2 ? s : e.t, (i === 0 || i === 3 ? -1 : 1) * 0.9))) : nn, i < 4 ? 0.55 : 0));
      for (let i = 0; i < 4; i++) g.tri(v0 + i, v0 + ((i + 1) % 4), v0 + 4);
    }
  }
}
const chain = (p, u) => {
  const i = Math.min(p.length - 2, Math.floor(u)), t = u - i;
  const q = (k) => p[clamp(k, 0, p.length - 1)];
  const a = q(i - 1), b = q(i), c = q(i + 1), d = q(i + 2);
  const f = (t2) => [0, 1, 2].map((k) => 0.5 * (2 * b[k] + (-a[k] + c[k]) * t2 + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t2 * t2 + (-a[k] + 3 * b[k] - 3 * c[k] + d[k]) * t2 * t2 * t2));
  return { p: f(t), t: norm(sub(f(Math.min(1, t + 0.05)), f(Math.max(0, t - 0.05)))) };
};

/** The bridle (cheek pieces, brow band, throat latch), the bit, the reins to the left hand, the breast strap. */
function bridle(g, F, C, K, B) {
  const L = K.headLen;
  const P = (l, d, x) => K.headPoint(l, d, x);
  const st = (pts, w = 0.034) => strap(g, F, C, pts, w * L, 0.01 * L, { off: 0.001 });
  const hand = madd(B.arm[1].hand, [0, 1, 0], 0.02);
  for (const s of [-1, 1]) {
    st([P(0.02, 0.2, 0), P(0.03, 0.17, s * 0.1), P(0.08, 0.08, s * 0.17), P(0.25, 0.03, s * 0.18), P(0.5, 0.0, s * 0.15), P(0.72, -0.02, s * 0.11), P(0.84, -0.04, s * 0.11)]);
    st([P(0.13, 0.22, 0), P(0.12, 0.17, s * 0.1), P(0.1, 0.08, s * 0.17)]);
    st([P(0.07, 0.08, s * 0.17), P(0.13, -0.1, s * 0.18), P(0.2, -0.28, s * 0.12), P(0.23, -0.34, 0)], 0.028);
    const ring = P(0.86, -0.05, s * 0.118);
    const rr = [];
    for (let i = 0; i <= 10; i++) rr.push(add(ring, add(mul(K.headDir, Math.cos((i / 10) * 6.2832) * 0.045 * L), mul(K.headUp, Math.sin((i / 10) * 6.2832) * 0.045 * L))));
    strap(g, F, null, rr, 0.014 * L, 0.01 * L, { free: true, up: K.headSide, n: 14 });
    const rein = [];
    for (let i = 0; i <= 12; i++) {
      let p = mix3(ring, hand, i / 12);
      p = madd(p, [0, -1, 0], 0.1 * Math.sin((i / 12) * Math.PI));
      if (i < 12) for (let it = 0; it < 14 && C.at(p[0], p[1], p[2]) < 0.03; it++) p = add(p, [s * 0.03, 0, 0]);
      rein.push(p);
    }
    for (let it = 0; it < 3; it++) for (let i = 1; i < 12; i++) if (Math.abs(rein[i][0]) < Math.abs((rein[i - 1][0] + rein[i + 1][0]) / 2)) rein[i][0] = (rein[i - 1][0] + rein[i + 1][0]) / 2;
    strap(g, F, null, rein, 0.05, 0.012, { free: true, up: [s, 0.35, 0], n: 30 });
  }
  const bp = [];
  for (const [u, a] of [[10.4, -58], [11.5, -84], [12.5, -110], [13.0, -140], [13.15, 180], [13.0, 140], [12.5, 110], [11.5, 84], [10.4, 58]]) bp.push(K.surface(u, a, 0.01));
  strap(g, F, C, bp, 0.085, 0.022, { groove: true, n: 44 });
}

/** The tunic on the breast and over the thighs, the cloak. */
function dress(g, F, C, K, B, near) {
  const H = B.H, S = (v) => v * H;
  // the breast: folds from the shoulders into the belt
  const breast = [-0.095, -0.06, -0.015, 0.03, 0.07, 0.098].map((x) => {
    const z = (f) => f * Math.sqrt(Math.max(0.05, 1 - (x / 0.115) ** 2));
    return [B.p(x * 0.8, 0.838 - Math.abs(x) * 0.25, z(0.03)), B.p(x, 0.76, z(0.078)), B.p(x * 0.92, 0.68, z(0.072)), B.p(x * 0.8, 0.605, z(0.066))];
  });
  cloth(g, F, C, breast, { n: 9, depth: S(0.012), th: S(0.004), back: B.p(0, 0.7, -0.02), seed: 31, top: 0.6, wander: 0.9, rows: near ? 14 : 5, env: (v, u) => 1 - 0.5 * smooth(0.85, 1, u) });
  // the skirt over each thigh: long folds from the hip to the knee, its edge hanging in a bow under the leg
  for (const s of [-1, 1]) {
    const L = B.leg[s];
    const th = norm(sub(L.knee, L.hip)), side = [s, 0, 0], up = norm(cross(cross(th, [0, 1, 0]), th));
    const at = (o0, a, b, c) => madd(madd(madd(o0, th, S(a)), up, S(b)), side, S(c));
    const G = [
      [B.p(s * 0.02, 0.59, 0.075), at(L.hip, 0.11, 0.075, -0.03), at(L.knee, -0.05, 0.05, -0.035), at(L.knee, 0.036, -0.02, -0.035)],
      [B.p(s * 0.08, 0.59, 0.045), at(L.hip, 0.1, 0.066, 0.03), at(L.knee, -0.055, 0.046, 0.016), at(L.knee, 0.045, -0.03, 0.01)],
      [B.p(s * 0.1, 0.58, 0.0), at(L.hip, 0.08, 0.02, 0.072), at(L.knee, -0.06, 0.012, 0.045), at(L.knee, 0.036, -0.055, 0.034)],
      [B.p(s * 0.105, 0.565, -0.04), at(L.hip, 0.05, -0.05, 0.09), at(L.knee, -0.075, -0.06, 0.06), at(L.knee, -0.005, -0.075, 0.045)],
      [B.p(s * 0.1, 0.55, -0.08), at(L.hip, -0.01, -0.13, 0.1), at(L.knee, -0.11, -0.155, 0.075), at(L.knee, -0.05, -0.135, 0.055)],
    ];
    cloth(g, F, C, G, { n: near ? 9 : 5, env: (v) => mix(0.5, 1.25, v), depth: S(0.019), th: S(0.0055), back: mix3(L.hip, L.knee, 0.55), seed: 7 + s, top: 0.55, wander: 1.3, born: 0.35, rows: near ? 22 : 6, cols: near ? 7 : 3, roll: 1.6, soft: 0.7, lean: 0.8 });
  }
  // the belt
  const belt = [];
  for (let i = 0; i <= 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    belt.push(B.p(0.1 * Math.sin(a), 0.603, 0.085 * Math.cos(a)));
  }
  strap(g, F, C, belt, S(0.02), S(0.0055), { off: S(0.008), n: near ? 36 : 12 });

  // the cloak from the right hip across the breast to the left shoulder: a thick bundle of folds
  const at = (x, y, z) => B.p(x, y, z);
  const roll = [
    [at(-0.105, 0.605, 0.01), at(-0.075, 0.625, 0.08), at(-0.02, 0.655, 0.1), at(0.04, 0.71, 0.1), at(0.085, 0.77, 0.075), at(0.115, 0.815, 0.025), at(0.105, 0.83, -0.04)],
    [at(-0.11, 0.635, 0.01), at(-0.08, 0.66, 0.085), at(-0.025, 0.7, 0.105), at(0.03, 0.755, 0.102), at(0.07, 0.81, 0.07), at(0.09, 0.85, 0.015), at(0.085, 0.855, -0.04)],
    [at(-0.105, 0.665, 0.01), at(-0.085, 0.695, 0.078), at(-0.035, 0.735, 0.098), at(0.015, 0.785, 0.09), at(0.045, 0.83, 0.055), at(0.055, 0.865, 0.005), at(0.05, 0.865, -0.04)],
  ];
  cloth(g, F, C, roll, { n: near ? 5 : 3, depth: S(0.02), th: S(0.006), back: B.p(0, 0.7, -0.03), seed: 3, top: 0.75, wander: 0.5, born: 0.15, rows: near ? 22 : 7, out: S(0.004) });
  // down the back: from the left shoulder in long slanting folds, the right side blown wide of the hip, the left one
  // over the skin and the flank in a heavy bundle
  const cr = (u, a, off) => K.surface(u, a, off);
  const Gk = [
    [at(0.125, 0.82, 0.012), at(0.14, 0.74, -0.035), at(0.145, 0.65, -0.065), at(0.15, 0.55, -0.09), cr(6.2, 72, 0.05), cr(5.5, 92, 0.05), cr(5.2, 112, 0.06)],
    [at(0.105, 0.848, -0.03), at(0.12, 0.74, -0.085), at(0.125, 0.65, -0.105), at(0.13, 0.55, -0.135), cr(5.4, 62, 0.05), cr(4.7, 82, 0.055), cr(4.3, 102, 0.06)],
    [at(0.055, 0.862, -0.045), at(0.06, 0.74, -0.105), at(0.06, 0.65, -0.12), at(0.07, 0.55, -0.155), cr(5.0, 38, 0.045), cr(4.4, 52, 0.05), cr(3.9, 66, 0.06)],
    [at(0, 0.865, -0.045), at(-0.01, 0.74, -0.105), at(-0.025, 0.65, -0.122), at(-0.03, 0.55, -0.165), cr(4.9, 2, 0.05), cr(4.3, 8, 0.05), cr(3.8, 14, 0.06)],
    [at(-0.055, 0.86, -0.04), at(-0.085, 0.75, -0.1), at(-0.11, 0.66, -0.13), at(-0.12, 0.56, -0.17), cr(5.1, -24, 0.06), cr(4.5, -22, 0.06), cr(3.9, -18, 0.06)],
    [at(-0.105, 0.838, -0.015), at(-0.15, 0.75, -0.075), at(-0.185, 0.67, -0.12), at(-0.205, 0.58, -0.155), cr(5.5, -48, 0.13), cr(4.9, -46, 0.12), cr(4.3, -42, 0.1)],
    [at(-0.115, 0.805, 0.018), at(-0.165, 0.735, -0.02), at(-0.205, 0.665, -0.07), at(-0.24, 0.59, -0.1), add(cr(6.2, -66, 0.2), [-0.12, 0, 0]), add(cr(5.6, -66, 0.24), [-0.2, 0.02, 0]), add(cr(5.0, -64, 0.26), [-0.28, 0.08, 0])],
  ];
  cloth(g, F, C, Gk, { n: near ? 15 : 8, depth: S(0.032), th: S(0.006), back: B.p(0, 0.62, 0.05), seed: 13, top: 0.4, wander: 2.2, born: 0.3, rows: near ? 34 : 9, cols: near ? 7 : 3, lean: 0.95, soft: 0.7, roll: 1.5, swell: S(0.006), zig: 0.035 });
  // the end thrown over the left shoulder: a bundle of pipes with a stepped hem behind the arm
  const end = [
    [at(0.13, 0.83, 0.03), at(0.158, 0.78, 0.0), at(0.165, 0.71, -0.02), at(0.168, 0.64, -0.035), at(0.17, 0.58, -0.05)],
    [at(0.12, 0.856, -0.005), at(0.162, 0.78, -0.05), at(0.172, 0.71, -0.07), at(0.176, 0.64, -0.085), at(0.178, 0.575, -0.1)],
    [at(0.085, 0.868, -0.045), at(0.12, 0.78, -0.1), at(0.13, 0.71, -0.125), at(0.134, 0.64, -0.14), at(0.137, 0.575, -0.155)],
  ];
  cloth(g, F, C, end, { n: near ? 5 : 3, depth: S(0.03), th: S(0.006), back: B.p(0.05, 0.65, -0.03), seed: 23, top: 0.5, wander: 0.4, born: 0.1, rows: near ? 20 : 6, cols: near ? 7 : 3, lean: 1, soft: 0.65, roll: 1.6, zig: 0.22 });
}
