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
import { tube, loft, cone, ell, frameTo, add, sub, mul, madd, dot, cross, len, norm, clamp, smooth, mix, prng } from '../lib/clay.js';
import { sculptHorse, horseEyes, maneOf, forelockOf, tailCore, tailOf } from '../lib/horse.js';
import { seatRider, torsoOf, armOf, legOf, footOf, wrinkles, drawHead, drawHand, handOf, curlsOf } from '../lib/rider.js';
import { cloth, border, body, strap, lockMesh, finishOf } from '../lib/dress.js';
import { bridleOf } from '../lib/tack.js';
import { topAt } from '../../../src/world/landmark/ext/equestrian/rock.js';

/** The horse and the rider's proportions (metres): withers of the standing horse, height of the standing rider. */
export const HORSE = 3.7, PETER = 4.2;
export const cast = { cell: 0.011, edge: 0.016, safety: 3.5 };

/** The group stands on the crest of the Thunder Stone, its hind hooves `GROUP` metres before the middle of the rock. */
export const GROUP = 0.55;
const ground = (z) => topAt(z + GROUP) - topAt(GROUP);

const POSE = {
  base: 'pesade', pitch: 28.5, drop: 0.29, turn: 5, neck: 7, arch: 34, head: 27, tilt: 0, twist: 0,
  FL: [99, 14, -36], FR: [100, 52, -6], HL: { z: -0.17, tilt: 57 }, HR: { z: -0.095, tilt: 60 },
};

/**
 * The clay of the group. The hind hooves stand round the origin of the frame; `ground(z)` is the height of the rock there. What
 * `trim` needs to dress it comes back.
 */
export function model(C) {
  const h = HORSE, H = PETER, G = ground;
  const pose = { ...POSE, HL: { ...POSE.HL, y: G(POSE.HL.z * h) / h }, HR: { ...POSE.HR, y: G(POSE.HR.z * h) / h } };
  const K = sculptHorse(C, {
    h, pose, fine: 1, meshEyes: true, mouth: 1.6, earL: 0.9, earR: 0.6, flare: 1, ribs: 0.3, crease: false, fold: { HL: 1, HR: 1 },
    build: { base: 'parade', legs: 0.93, tailSet: -8, neckThick: 1.3, crest: 0.05, neckLen: 0.98, barrel: 1.07, chest: 1.06, quarters: 1.12, muscle: 1.6, bone: 1.22, head: 0.96, feather: 0 },
  });

  /* the tail: up out of the croup, then down in one long sweep to the back of the serpent */
  const hz = -0.35 * h, hy = G(hz), rz = POSE.HR.z * h;
  const tail = [K.surface(0.9, 0, -0.09), K.surface(0.25, 0, 0.03), [0.03, hy + 1.72, hz - 1.02], [0.07, hy + 1.4, hz - 1.2], [0.14, hy + 0.86, hz - 1.33], [0.26, hy + 0.3, hz - 1.5], [0.38, hy - 0.08, hz - 1.78], [0.45, hy - 0.3, hz - 2.08], [0.46, hy - 0.36, hz - 2.3]];
  const tw = (t) => 0.044 + 0.017 * smooth(0.05, 0.3, t) + 0.007 * smooth(0.4, 0.75, t) - 0.012 * smooth(0.85, 1, t);
  tailCore(C, K, tail.slice(0, -1), { w: (t) => tw(t) * (1 - 0.35 * smooth(0.6, 1, t)), flat: 0.85, up: [1, 0, 0], core: 0.74 });

  /* the serpent, crushed: its head on the rock beside the off hind hoof, the body under the hoof, thrown up behind it
     in a coil, under the ends of the tail and down the ramp in two bends to a thin tip on the near side */
  const snake = [
    [-1.2, 0.17, 0.3], [-0.95, 0.14, 0.2], [-0.68, 0.1, 0.06], [-0.4, 0.1, -0.02], [-0.27, 0.19, -0.26], [-0.2, 0.33, -0.52], [-0.06, 0.34, -0.8], [0.06, 0.2, -1.06], [0.14, 0.12, -1.32], [0.18, 0.19, -1.58], [0.26, 0.46, -1.8],
    [0.36, 0.56, -2.04], [0.44, 0.34, -2.32], [0.44, 0.13, -2.64], [0.4, 0.12, -3.0], [0.33, 0.12, -3.4], [0.16, 0.13, -3.72], [0.02, 0.13, -3.96], [0.12, 0.12, -4.2], [0.44, 0.1, -4.3], [0.78, 0.08, -4.42], [1.05, 0.06, -4.66],
  ].map(([x, y, z]) => [x, G(z + rz) + y - Math.max(0, Math.abs(x) - 0.7) * 0.12, z + rz]);
  const SN = snake.length;
  const sr = (i) => (i < 4 ? mix(0.085, 0.12, i / 4) : 0.125 * Math.pow(1 - clamp((i - 11) / (SN - 10.4), 0, 1), 0.62));
  {
    C.add(tube(snake, snake.map((_, i) => sr(i)), { sub: 4 }), 0.008);
    // the flat head with the open jaws
    const e = snake[0], d = norm([-1, 0.12, 0.4]);
    const [X, U] = frameTo(d);
    const hp = (a, b, c = 0) => madd(madd(madd(e, d, a), U, b), X, c);
    const jaw = (rows, k) => C.add(loft(rows.map(([a, b, w, t]) => ({ c: hp(a, b), u: U, s: X, rs: w, ru: t })), {}), k);
    jaw([[-0.08, 0.0, 0.085, 0.085], [0.06, 0.02, 0.13, 0.075], [0.2, 0.05, 0.11, 0.05], [0.34, 0.075, 0.05, 0.028]], 0.03);
    jaw([[-0.02, -0.03, 0.085, 0.05], [0.1, -0.055, 0.1, 0.032], [0.26, -0.085, 0.045, 0.02]], 0.02);
    for (const s of [-1, 1]) C.add(ell(hp(0.1, 0.085, s * 0.075), [0.03, 0.026, 0.03]), 0.008);
  }

  /* the rider's body */
  const B = seatRider(C, K, {
    H, build: 'normal', up: 0.0, fwd: -0.105, slope: 0.017,
    pose: { armR: [88, 38, 6], armL: { to: [0.055, 0.655, 0.135], pole: [0.9, -0.5, -0.4] }, look: -14, bow: -8, lean: -1, twist: -8, tilt: 2 },
    handR: 'flat', handL: 'fist',
    legR: { a: 86, b: 18, toe: 12, out: 8, gap: -0.004, spread: 6 }, legL: { a: 88, b: 18, toe: 4, out: 8, gap: -0.004, spread: 6 },
  });
  hide(C, K);
  torsoOf(C, B, { t: 0.01, traps: 0.3, to: 0.851 });
  for (const s of [-1, 1]) {
    armOf(C, B, s, { t: 0.0095, to: 2 });
    legOf(C, B, s, { fat: 1.06, hipIn: 0.02 });
    footOf(C, B, s, { sandal: true });
    // the thigh under the tunic
    const L = B.leg[s];
    C.add(cone(L.hip, madd(L.knee, norm(sub(L.knee, L.hip)), -0.02 * H), 0.074 * H, 0.05 * H), 0.02 * H);
    sleeve(C, B, s);
  }
  const blade = sword(C, B, K);

  {
    // the palm looks down, the fingers dip a little over the river
    const A = B.arm[-1], fo = norm(add(A.fo, [0, -0.1, 0.06]));
    A.fo = fo;
    A.pn = norm(madd([-0.1, -1, 0.1], fo, -(-0.1 * fo[0] - fo[1] + 0.1 * fo[2])));
  }
  /* the hands: the open one over the river, the palm down, and the fist with the reins at the belt */
  const hands = [handOf(C, B, -1, { curl: [3, 9, 7], spread: 6, thumb: 0.7, cascade: 0.7 }), handOf(C, B, 1, { bar: { axis: B.d([0.1, 1, 0.25]), r: 0.007 * H } })];

  return { K, B, C, snake, sr, tail, tw, blade, fine: [{ c: K.headPoint(0.45, -0.02, 0), r: K.headLen * 0.72 }, ...hands.map((q) => q.ball), blade.ball, { c: B.p(0, 0.95, 0), r: 0.1 * H }] };
}

/** Hair, fur, cloth and straps on it. */
export function trim(g, { K, B, C, snake, sr, tail, tw, blade }) {
  const F = finishOf(g, 5);
  horseEyes(g, F, K);
  // the mane streams back from the poll: one layer lies on either side of the neck, the last blows free over the crest
  const stream = (o) => maneOf(g, F, C, K, {
    t0: 0.03, t1: 0.88, th: 0.012, cling: 0.75, full: 0.4, tip: 0.1, ...o,
    fall: (t, i, rnd) => {
      const l = o.l * (0.75 + 0.5 * rnd()) * (1.1 - 0.3 * smooth(0.6, 0.9, t)) * (0.3 + 0.7 * smooth(0.06, 0.34, t)), // short before the saddle
        ph = 26 * t + 1.2 * rnd() + (o.seed || 0), a = [];
      for (let q = 0; q <= 8; q++) {
        const e = q / 8, wv = 0.075 * Math.sin(e * 7 + ph) * smooth(0, 0.35, e);
        a.push([l * (o.out * Math.sin(e * 1.7) + wv * 0.6), l * (0.12 * Math.sin(e * 3) - o.down * e * (0.4 + 0.6 * e) + o.free * e * e + wv), -l * (0.12 * e + 0.8 * Math.pow(e, 1.2))]);
      }
      return a;
    },
  });
  stream({ n: 40, seed: 5, side: 1, w: 0.024, spread: 0.03, l: 0.24, out: 0.4, down: 0.55, free: 0 });
  stream({ n: 34, seed: 9, side: -1, w: 0.024, spread: 0.03, l: 0.22, out: 0.4, down: 0.5, free: 0 });
  stream({ n: 34, seed: 3, side: 0, w: 0.02, spread: 0.012, l: 0.2, out: 0.12, down: 0.05, free: 0.22 });
  forelockOf(g, F, C, K, { n: 4, len: 0.34, seed: 3, sweep: 0.05 });
  tailOf(g, F, C, K, tail, { seed: 4, w: tw, flat: 0.85, up: [1, 0, 0], n: 58, lw: 0.25, twist: 0.04, wave: 0.017, sync: 0.35, freq: 21, splay: 0.35, over: 0.05 });
  scales(g, F, snake, sr);
  hideFur(g, F, C, K);
  dress(g, F, C, K, B);
  blade.draw(g, F);
  bridle(g, F, C, K, B);
  const hd = drawHead(g, B, {
    hair: { style: 'curls', T: 0.15, G: 0.06, line: 'male', falls: 0 }, headdress: 'wreath', wreath: { front: 0.7, back: 0.16, off: 0.19, n: 8, leaf: 1.55 }, neck: 0.7, size: 0.92,
    face: { type: 'portrait', cheeks: 0.55, noseProj: 0.92, noseHook: 0, noseDip: 0.4, noseTip: 1.15, brow: 1.25, chin: 1.05, jawW: 1.08, eyeW: 1.12, eyeOpen: 1.15, lips: 1.05, cheekbone: 1.1 },
    moustache: true, seed: 17,
  });
  curlsOf(g, F, hd, { n: 14, rows: 3, len: 0.5, w: 0.115, out: 0.14, y: -0.12, curl: 0.13, tuck: 0.08, seed: 9 });
}

const mix3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

/** The bearskin in clay: a thick pad over the back, a paw behind each leg and a shorter one before it. */
const PAWS = [[4.9, 62, 4.5, 116, 1], [8.0, 70, 8.4, 104, 0.8], [10.2, 34, 12.2, 72, 0.72]];
const pawOf = (K, s, [u0, a0, u1, a1]) => [0, 1, 2, 3, 4, 5].map((q) => K.surface(mix(u0, u1, q / 5), s * mix(a0, a1, q / 5), 0.012));
function hide(C, K) {
  const rows = [];
  for (let i = 0; i <= 7; i++) {
    const u = i ? mix(4.2, 9.8, (i - 1) / 6) : 3.5, sec = [];
    // (its rear edge runs out on the croup)
    for (let j = 0; j <= 10; j++) sec.push(K.surface(u, mix(-84, 84, j / 10) * (0.88 + 0.12 * Math.sin(i * 2.1) * (Math.abs(j - 5) / 5)), i ? 0.003 : -0.05));
    rows.push(sec);
  }
  for (let j = 0; j < 10; j++) {
    const p = rows.map((r) => mul(add(r[j], r[j + 1]), 0.5));
    C.add(tube(p, [0.21, 0.045], { up: p.map((q) => C.normal(q, 0.05)) }), 0.05);
  }
  for (const s of [-1, 1]) for (const w of PAWS) {
    const pw = pawOf(K, s, w), L = w[4];
    C.add(tube(pw, [0.13, 0.12, 0.1, 0.095, 0.105, 0.075].map((r) => [r * L, 0.06]), { up: pw.map((p) => C.normal(p, 0.03)), sub: 2 }), 0.02);
    const e = pw[5], d = norm(sub(pw[5], pw[4])), N = C.normal(e, 0.03), X = cross(d, N);
    if (w[0] < 10) for (let c = -1.5; c <= 1.5; c++) { // (the fore paws are lost in their fur)
      // a toe and the claw bent down out of it
      const a = madd(madd(e, d, 0.02), X, c * 0.05 * L), b = madd(madd(madd(e, d, 0.085 * L), X, c * 0.056 * L), N, 0.012);
      C.add(cone(a, b, 0.032 * L, 0.024 * L), 0.012);
      C.add(tube([b, madd(madd(b, d, 0.04 * L), N, 0.012), madd(madd(b, d, 0.075 * L), N, -0.004)], [0.014, 0.012, 0.007], {}), 0.004);
    }
  }
}

/** Its fur: tufts over the flanks of the hide, ragged at its lower edge, and down the paws. */
function hideFur(g, F, C, K) {
  const rnd = prng(11);
  const down = norm(sub(K.surface(7, 95, 0), K.surface(7.6, 60, 0)));
  for (const s of [-1, 1]) {
    const pts = [];
    // broad locks like shingles, the lowest row longest and ragged
    for (let q = 0; q < 7; q++) for (let i = 0; i < 17; i++) pts.push([K.surface(3.9 + ((i + 0.5 * (q % 2) + 0.4 * rnd()) / 17) * 6.0, s * (88 - q * 11 - 5 * rnd()), 0.02), 1 - 0.07 * q]);
    shag(g, F, C, pts, (p) => [Math.sign(p[0]) * 0.1, down[1], down[2]], 0.44, 0.072, 0.034, 21 + s);
    for (const w of PAWS) {
      const pw = pawOf(K, s, w), q = [];
      for (let i = 0; i < 26; i++) {
        const t = ((i + rnd()) / 26) * 0.84 * 5, a = Math.min(4, Math.floor(t));
        const p = mix3(pw[a], pw[a + 1], t - a), d = norm(sub(pw[a + 1], pw[a]));
        q.push([madd(p, cross(d, C.normal(p, 0.03)), (rnd() - 0.5) * 0.2 * w[4]), 1]);
      }
      shag(g, F, C, q, () => norm(sub(pw[5], pw[0])), 0.22 * w[4], 0.046, 0.022, 5 + w[1] + s);
    }
  }
}

/** Locks of shaggy fur: broad where they grow, split into strands, their ends waved; `P` = `[point, share of the length]`. */
function shag(g, F, C, P, dir, l, w, th, seed) {
  const rnd = prng(seed * 53 + 3);
  for (const [p0, k] of P) {
    const p = C.snap(p0, 0, 3), N = C.normal(p, 0.04), d0 = dir(p), d = norm(madd(d0, N, -dot(d0, N))), s = cross(N, d);
    const ll = l * k * (0.75 + 0.5 * rnd()), a = (rnd() - 0.5) * 0.42, b = (rnd() - 0.5) * 0.24, pts = [];
    for (let i = 0; i <= 5; i++) {
      const t = i / 5;
      let c = madd(madd(p, d, ll * (t - 0.15)), s, ll * (a * t + b * Math.sin(t * 5)));
      const e = C.at(...c);
      c = madd(c, C.normal(c, 0.04), e < 0 ? -e : -0.8 * Math.max(0, e - 0.02)); // it lies on what is under it
      pts.push(madd(c, N, i === 0 ? -th * 1.6 : th * (0.3 + 0.5 * Math.sin(t * 3)) + 0.02 * t * t));
    }
    lockMesh(g, F, pts, w * (0.8 + 0.45 * rnd()), th, { up: N, ridges: 4, cut: 0.55, root: 1, full: 0.2, tip: 0.2, ph: rnd() * 2, k: 0.008 });
  }
}

/** The narrow sleeves of the shirt, crumpled from the shoulder to the cuff at the wrist. */
function sleeve(C, B, s) {
  const H = B.H, S = (v) => v * H, A = B.arm[s];
  const d = norm(sub(A.el, A.sh)), wr = madd(A.wr, A.fo, -S(0.008));
  // the cloth hangs a little under the arm
  C.add(cone(add(madd(A.sh, d, S(0.05)), [0, -S(0.012), 0]), add(madd(A.el, d, -S(0.02)), [0, -S(0.014), 0]), S(0.036), S(0.03)), S(0.014));
  C.add(cone(add(madd(A.el, A.fo, S(0.02)), [0, -S(0.009), 0]), add(madd(A.el, A.fo, S(0.08)), [0, -S(0.006), 0]), S(0.032), S(0.028)), S(0.012));
  wrinkles(C, madd(A.sh, d, S(0.045)), madd(A.el, d, -S(0.005)), (t) => S(0.0455 - 0.007 * t), 6, S(0.0065), { seed: 9 + s, slant: 1.1 });
  wrinkles(C, madd(A.el, A.fo, S(0.004)), madd(wr, A.fo, -S(0.012)), (t) => S(0.037 - 0.0115 * t), 7, S(0.0058), { seed: 15 + s, slant: 0.9 });
  C.add(cone(madd(wr, A.fo, -S(0.013)), wr, S(0.0275), S(0.0265)), S(0.003));
}

/** The short sword at the near hip, outside the mantle: hilt before the belt, the scabbard slanting back over the flank. */
function sword(C, B, K) {
  const p = B.p(0.135, 0.615, 0.035), e = add(K.surface(4.0, 78, 0), [0.17, 0.1, 0]), L = len(sub(e, p)), d = norm(sub(e, p));
  const [X, U] = frameTo(d, [1, 0, 0]);
  const at = (a, x = 0, u = 0) => madd(madd(madd(p, d, a), X, x), U, u);
  C.add(tube([at(-0.09, -0.15, 0.01), at(-0.045, -0.07, 0), at(-0.04, 0, 0), at(-0.035, 0.07, 0), at(0.01, 0.15, 0.01)], [0.021, 0.024, 0.027, 0.024, 0.021], { sub: 3 }), 0.004); // the cross
  C.add(cone(at(-0.05), at(-0.27), 0.027, 0.023), 0.004);
  for (let i = 0; i < 5; i++) C.add(ell(at(-0.08 - i * 0.04), [0.03, 0.03, 0.014], [X, U, d]), 0.004);
  // the pommel: a beaked head
  C.add(ell(at(-0.32), [0.047, 0.04, 0.05], [X, U, d]), 0.008);
  C.add(cone(at(-0.335, 0.03), at(-0.3, 0.085), 0.026, 0.01), 0.01);
  return { ball: { c: at(-0.17), r: 0.24 }, draw(g, F) {
    const bar = (a, b, w, t, o) => lockMesh(g, F, [at(a), at((a + b) / 2), at(b)], w, t, { up: U, ridges: 0, root: 1, tip: 0.8, full: 0.5, ...o });
    bar(-0.03, L, 0.052, 0.027, { tip: 0.7 });
    for (const [a, b] of [[-0.03, 0.12], [0.44, 0.5], [L - 0.26, L - 0.02]]) bar(a, b, 0.058, 0.034, { tip: 1 });
    lockMesh(g, F, [at(L - 0.05), at(L + 0.02), at(L + 0.09)], 0.05, 0.034, { up: U, ridges: 0, root: 0.7, tip: 0.1, full: 0.4 });
  } };
}

/** The scales of the serpent: rows of shields along the back, each lying over the next. */
function scales(g, F, path, r) {
  const n = path.length;
  let row = 0;
  for (let u = 0.35; u < n - 1.6; row++) {
    const e = chain(path, u), R = r(u), [X, U] = frameTo(e.t), step = 0.5 * R + 0.012, seg = len(sub(chain(path, u + 0.05).p, e.p)) / 0.05;
    for (let j = -2; j <= 2; j++) {
      const a = (j + (row % 2) * 0.5 - 0.25) * 0.56, nn = add(mul(X, Math.sin(a)), mul(U, Math.cos(a))), c = madd(e.p, nn, R), s = cross(e.t, nn), w = R * 0.27, l = step * 0.78;
      const ring = (k, h) => Array.from({ length: 12 }, (_, i) => { const t = (i / 12) * Math.PI * 2, y = Math.cos(t); return madd(madd(madd(c, e.t, y * l * k), s, Math.sin(t) * w * k * (y < 0 ? 1 - 0.35 * y * y : 1)), nn, h * R + (y > 0 ? y * 0.05 * R : 0)); });
      body(g, F, [ring(1, -0.16), ring(1, 0.02), ring(0.85, 0.075), ring(0.4, 0.1)], { k: 0.002, flip: false });
    }
    u += (step * 1.1) / Math.max(seg, 0.05);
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
  bridleOf(g, F, C, K, madd(B.arm[1].hand, [0, 1, 0], 0.02), { w: 0.036, rein: 0.048, sag: 0.05, smooth: true, throat: false });
  const bp = [];
  for (const [u, a] of [[10.4, -58], [11.5, -84], [12.5, -110], [13.0, -140], [13.15, 180], [13.0, 140], [12.5, 110], [11.5, 84], [10.4, 58]]) bp.push(K.surface(u, a, 0.01));
  strap(g, F, C, bp, 0.085, 0.022, { groove: true, n: 44 });
}

/** The shirt on the breast and over the thighs, the mantle. */
function dress(g, F, C, K, B) {
  const H = B.H, S = (v) => v * H;
  const at = (x, y, z) => B.p(x, y, z), cr = (u, a, off) => K.surface(u, a, off);
  // the breast and the right side: folds from the shoulders into the belt
  const breast = [0.09, 0.106, 0.1, 0.07, 0.03, -0.015, -0.06, -0.095, -0.106, -0.09].map((x, i) => {
    const z = (f, b) => (i > 1 && i < 8 ? f * Math.sqrt(Math.max(0.05, 1 - (x / 0.115) ** 2)) : i === 1 || i === 8 ? 0 : -b);
    return [B.p(x * 0.8, 0.818 - Math.abs(x) * 0.2, z(0.034, 0.03)), B.p(x, 0.76, z(0.078, 0.06)), B.p(x * 0.92, 0.68, z(0.072, 0.055)), B.p(x * 0.82, 0.6, z(0.066, 0.05))];
  });
  cloth(g, F, C, breast, { n: 14, depth: S(0.018), th: S(0.004), back: B.p(0, 0.7, -0.02), seed: 31, top: 0.6, wander: 1.8, born: 0.4, soft: 1.1, lean: 0.9 });

  // the skirt of the shirt: one broad sheet over each thigh, its folds running from the hip to the knee, its long edge with the
  // border hanging level under the thigh
  for (const s of [-1, 1]) {
    const L = B.leg[s], th = norm(sub(L.knee, L.hip)), sh = norm(sub(L.ankle, L.knee));
    const X = mul(norm(cross([0, 1, 0], th)), s), U = mul(cross(X, th), -s);
    const at2 = (o, t, up, out, d = 0) => madd(madd(madd(madd(o, th, S(t)), U, S(up)), X, S(out)), sh, S(d));
    const W = (deg, y = 0.6) => B.p(s * 0.1 * Math.sin((deg * Math.PI) / 180), y, 0.086 * Math.cos((deg * Math.PI) / 180));
    const h = L.hip, k = L.knee;
    const G = [
      [W(8), at2(h, 0.09, 0.07, -0.035), at2(h, 0.18, 0.048, -0.032), at2(k, 0.0, 0.04, -0.028), at2(k, 0.037, 0.006, -0.022)],
      [W(45), at2(h, 0.08, 0.076, 0.016), at2(h, 0.18, 0.055, 0.01), at2(k, 0.012, 0.044, 0.0), at2(k, 0.043, 0.0, 0.002, 0.012)],
      [W(80), at2(h, 0.07, 0.04, 0.066), at2(h, 0.17, 0.022, 0.05), at2(k, -0.002, 0.012, 0.042), at2(k, 0.02, -0.014, 0.036, 0.022)],
      [W(112, 0.585), at2(h, 0.03, -0.028, 0.092), at2(h, 0.14, -0.03, 0.074), at2(k, -0.03, -0.036, 0.053), at2(k, -0.012, -0.05, 0.043, 0.012)],
      [W(138, 0.565), at2(h, -0.05, -0.09, 0.09), at2(h, 0.08, -0.09, 0.082), at2(k, -0.07, -0.09, 0.062), at2(k, -0.036, -0.098, 0.048, 0.008)],
    ];
    const q = cloth(g, F, C, G, { n: 9, depth: S(0.026), env: (v, u) => (0.8 + 0.3 * smooth(0.25, 0.9, v)) * (1 - 0.35 * smooth(0.75, 1, u)), out: S(0.004), th: S(0.005), back: mix3(L.hip, L.knee, 0.5), seed: 7 + s, top: 0.7, wander: 1.8, born: 0.45, roll: 1.5, soft: 1.15, lean: 0.9 });
    border(g, F, q, 0.005, 0.12, { side: true });
  }
  // the belt
  const belt = [];
  for (let i = 0; i <= 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    belt.push(B.p(0.1 * Math.sin(a), 0.603, 0.085 * Math.cos(a)));
  }
  strap(g, F, C, belt, S(0.02), S(0.0055), { off: S(0.008), n: 36 });

  /* the mantle */
  // held on the right shoulder: from there its folds run aslant over the back to the horse's near flank, few and sharp at the right
  // edge, a broad calm plane over the shoulder blades; the lower part sweeps round the seat and over the croup
  const back = [
    [at(0.115, 0.815, -0.02), at(0.135, 0.73, -0.06), at(0.137, 0.62, -0.07), at(0.137, 0.53, -0.085), cr(5.0, 66, 0.07), cr(4.3, 86, 0.06), cr(3.3, 104, 0.07)],
    [at(0.045, 0.835, -0.045), at(0.105, 0.735, -0.098), at(0.127, 0.635, -0.1), at(0.132, 0.53, -0.112), cr(4.8, 58, 0.06), cr(3.6, 80, 0.06), cr(2.2, 100, 0.08)],
    [at(-0.015, 0.834, -0.048), at(0.06, 0.74, -0.11), at(0.106, 0.64, -0.114), at(0.122, 0.535, -0.13), cr(4.6, 44, 0.06), cr(3.3, 66, 0.06), cr(1.7, 86, 0.08)],
    [at(-0.06, 0.832, -0.042), at(0.0, 0.742, -0.11), at(0.066, 0.645, -0.121), at(0.098, 0.54, -0.146), cr(4.5, 30, 0.06), cr(3.2, 50, 0.06), cr(1.6, 68, 0.08)],
    [at(-0.084, 0.829, -0.03), at(-0.055, 0.745, -0.102), at(0.01, 0.648, -0.124), at(0.058, 0.545, -0.156), cr(4.6, 15, 0.06), cr(3.5, 32, 0.06), cr(2.0, 48, 0.08)],
    [at(-0.098, 0.824, -0.014), at(-0.104, 0.745, -0.082), at(-0.055, 0.65, -0.12), at(-0.002, 0.553, -0.158), cr(4.8, -3, 0.06), cr(3.9, 10, 0.06), cr(2.7, 25, 0.08)],
    [at(-0.104, 0.82, 0.002), at(-0.136, 0.742, -0.052), at(-0.122, 0.652, -0.105), at(-0.086, 0.562, -0.155), at(-0.07, 0.51, -0.185), cr(4.4, -12, 0.06), cr(3.4, -2, 0.08)],
    [at(-0.106, 0.818, 0.012), at(-0.145, 0.738, -0.034), at(-0.15, 0.65, -0.082), at(-0.138, 0.57, -0.135), at(-0.13, 0.52, -0.168), at(-0.126, 0.485, -0.2), at(-0.12, 0.463, -0.235)],
  ];
  const Q = cloth(g, F, C, back, { n: 12, env: (v, u) => mix(0.3 + 0.75 * smooth(0.4, 0.9, v), 1.15, smooth(0.3, 0.7, u)), depth: S(0.027), th: S(0.006), back: B.p(0, 0.62, 0.05), seed: 13, top: 0.75, wander: 0.9, born: 0.3, lean: 0.9, soft: 1.3, roll: 1.5, swell: S(0.003), zig: 0.02 });
  border(g, F, Q, 0.025, 0.175);
  // the part on the breast: from the right shoulder under the chin and over the left upper arm like a sleeve
  {
    const A = B.arm[1], d = norm(sub(A.el, A.sh)), out = norm(sub(B.d([1, 0.35, 0]), mul(d, dot(B.d([1, 0.35, 0]), d)))), fr = norm(sub(sub(B.d([0, 0, 1]), mul(d, dot(B.d([0, 0, 1]), d))), mul(out, dot(B.d([0, 0, 1]), out))));
    const arm = (t, f, o) => madd(madd(mix3(A.sh, A.el, t), fr, S(f)), out, S(o));
    const cape = [
      [at(-0.088, 0.812, 0.03), at(-0.06, 0.788, 0.074), at(-0.035, 0.744, 0.09), at(-0.012, 0.7, 0.092)],
      [at(-0.024, 0.82, 0.046), at(0.01, 0.79, 0.08), at(0.03, 0.742, 0.094), at(0.045, 0.69, 0.094)],
      [at(0.03, 0.826, 0.044), at(0.064, 0.8, 0.074), at(0.088, 0.75, 0.088), arm(0.55, 0.07, -0.01)],
      [at(0.054, 0.832, 0.016), at(0.089, 0.822, 0.045), arm(0.3, 0.05, 0.03), arm(0.64, 0.05, 0.022)],
      [at(0.058, 0.834, -0.012), at(0.104, 0.83, -0.004), arm(0.32, 0.004, 0.056), arm(0.7, 0.002, 0.048)],
      [at(0.052, 0.833, -0.034), at(0.098, 0.818, -0.05), arm(0.32, -0.05, 0.034), arm(0.68, -0.048, 0.03)],
    ];
    const P = cloth(g, F, C, cape, { n: 9, depth: S(0.013), th: S(0.0055), back: B.p(0.02, 0.74, -0.01), seed: 23, top: 0.55, wander: 1.2, born: 0.4, lean: 0.7, soft: 1.3, roll: 2 });
    border(g, F, P, 0.012, 0.1);
  }
  {
    // the thick upper edge of the mantle round the base of the neck
    const nk = [[-0.108, 0.805, 0.012], [-0.088, 0.818, 0.036], [-0.048, 0.815, 0.056], [0, 0.812, 0.064], [0.04, 0.82, 0.05], [0.06, 0.832, 0.016], [0.058, 0.838, -0.02], [0.034, 0.838, -0.045], [0, 0.836, -0.055], [-0.044, 0.834, -0.05], [-0.082, 0.829, -0.03], [-0.107, 0.818, -0.005]].map((v) => at(...v));
    lockMesh(g, F, nk, S(0.0085), S(0.0075), { up: B.d([0, 0.8, 0.2]), ridges: 2, cut: 0.5, root: 0.8, tip: 0.7, full: 0.5 });
  }
  // its folded end thrown over the left shoulder: a narrow band down the back to the elbow with a broad border
  const end = [
    [at(0.132, 0.822, 0.03), at(0.153, 0.818, -0.02), at(0.164, 0.76, -0.07), at(0.168, 0.69, -0.088), at(0.17, 0.615, -0.095)],
    [at(0.1, 0.842, 0.025), at(0.116, 0.838, -0.03), at(0.126, 0.768, -0.105), at(0.13, 0.69, -0.125), at(0.132, 0.605, -0.13)],
    [at(0.07, 0.848, 0.015), at(0.081, 0.844, -0.04), at(0.09, 0.772, -0.122), at(0.093, 0.69, -0.142), at(0.095, 0.598, -0.148)],
  ];
  const E = cloth(g, F, C, end, { n: 4, depth: S(0.012), th: S(0.006), back: B.p(0.05, 0.7, -0.03), seed: 29, top: 0.7, wander: 0.2, born: 0.1, lean: 0.6, soft: 0.8, roll: 1.5 });
  border(g, F, E, 0.015, 0.125);
}
