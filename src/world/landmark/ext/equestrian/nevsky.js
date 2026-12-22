/**
 * Alexander Nevsky on his square (V. Kozenyuk and A. Palmin, 2002) in clay.
 *
 * What makes it unlike any other, from the photographs of all four sides: the prince does not charge, he rides out
 * at a stately walk and holds his hand over the city. The horse is a heavy long-backed charger, the off foreleg lifted high (the forearm
 * level, the cannon plumb), the near hind stepping under, the neck bowed, the face plumb, a short roached mane that breaks
 * into waves, a full tail carried in an arch off the dock and cut off blunt above the hocks. The rider sits as
 * medieval men did, straight-legged in his stirrups: a pointed helmet with a half mask and a curtain of mail, a short
 * beard, a mail shirt to the thigh with two belts, soft boots. The right arm is stretched out and down, the palm over the ground;
 * the left holds a very long spear plumb before it, its butt beside the foot; an almond shield hangs behind the
 * left shoulder, the sword lies aslant from the belt to the flank; the cloak is gathered in a roll at the neck and falls from the
 * right shoulder to the crupper. A studded breast strap, a studded saddle cloth with rounded corners.
 */
import { Clay, tube, loft, frameTo, add, sub, mul, madd, cross, norm, smooth, mix } from './clay.js';
import { sculptHorse, horseEyes, maneOf, forelockOf, tailCore, tailOf } from './horse.js';
import { seatRider, torsoOf, armOf, legOf, footOf, wrinkles, drawHead, drawHand, handOf } from './rider.js';
import { cloth, strap, lockMesh, finishOf } from './dress.js';
import { bridleOf, stirrupOf, shellOf, boss } from './tack.js';
import { grid } from '../../kit/figure/mesh.js';

/** Withers of the horse, height of the standing rider (metres): 4.2 m to the point of the helmet; the monument draws it 1.12 times larger. */
export const HORSE = 2.62, PRINCE = 3.08;
const TAU = Math.PI * 2;
const mix3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

/** Draw the group; y = 0 the top of the bronze plinth, +z the way the horse walks. */
export function nevsky(g) {
  const h = HORSE, H = PRINCE, near = g.near, far = g.far, S = (v) => v * H;
  const C = new Clay();
  g.push();
  const K = sculptHorse(C, {
    h, fine: far ? 0 : 1, meshEyes: near, mouth: 0.3, ears: 0.95, flare: 0.75, ribs: 0.1, veins: near, stallion: true,
    build: { base: 'parade', neckThick: 1.16, crest: 0.035, neckLen: 1.08, barrel: 1.04, belly: 0.004, chest: 1.08, quarters: 1.06, muscle: 1.3, bone: 1.08, head: 1.05, feather: 0.06 },
    pose: { base: 'walk', neck: 10, arch: 34, turn: 3, head: 6, FL: { z: 0.32 }, FR: [80, 0, -42], HL: { z: -0.08, tilt: 14 }, HR: { z: -0.55, tilt: 4 } },
  });

  /* the tail: out of the dock in an arch, then plumb, cut off blunt */
  const T0 = K.surface(1.4, 0, -0.03), T1 = K.surface(0.8, 0, 0.03);
  const tail = [T0, T1, add(T1, [0, 0.03, -0.2]), add(T1, [0, -0.1, -0.4]), add(T1, [0, -0.38, -0.51]), add(T1, [0.0, -0.78, -0.54]), add(T1, [0, -1.18, -0.5]), add(T1, [0, -1.5, -0.45])];
  const tw = (t) => 0.036 + 0.034 * smooth(0.04, 0.4, t) - 0.03 * smooth(0.86, 1, t);
  tailCore(C, K, tail, { w: tw, flat: 0.95, up: [1, 0, 0], core: far ? 1 : 0.82 });

  const B = seatRider(C, K, {
    H, build: 'heroic', up: 0.045, fwd: -0.02,
    pose: { armR: { to: [-0.355, 0.7, -0.14], pole: [-0.2, -0.5, -1] }, armL: { to: [0.185, 0.69, 0.115], pole: [0.75, -0.7, -0.6] }, look: 4, bow: 1, lean: -2, twist: 2 },
    handR: 'flat', handL: 'hold',
    legR: { a: 17, b: -6, toe: 8, out: 14, gap: 0.014, spread: 21, in: 3 }, legL: { a: 17, b: -6, toe: 8, out: 14, gap: 0.014, spread: 21, in: 3 },
  });
  if (!far) saddle(C, K);
  {
    // the palm looks at the ground, the hand is lifted a little at the wrist
    const A = B.arm[-1], fo = norm(add(A.fo, [0, 0.22, 0]));
    A.fo = fo;
    A.pn = norm(madd([0.12, -1, 0.1], fo, 1 * (fo[1] - 0.12 * fo[0] - 0.1 * fo[2])));
  }

  /* the mail shirt: a trunk without a waist seam, short sleeves; under it the sleeves of a tunic, boots */
  torsoOf(C, B, { t: (y) => 0.014 - 0.005 * smooth(0.76, 0.83, y), w: 1.05 });
  for (const s of [-1, 1]) {
    const A = B.arm[s], L = B.leg[s], ad = norm(sub(A.el, A.sh)), fd = norm(sub(A.wr, A.el)), sh = norm(sub(L.ankle, L.knee)), th = norm(sub(L.knee, L.hip));
    armOf(C, B, s, { t: 0.007, to: 2, fat: 1.04 });
    // the sleeve of mail ends above the elbow; a bracer lies round the forearm
    C.add(loft([[0.02, 0.054], [0.07, 0.0505], [0.12, 0.0475]].map(([a, r]) => ({ c: madd(A.sh, ad, S(a)), u: A.pn, s: norm(cross(ad, A.pn)), rs: S(r), ru: S(r) })), { sub: 2, capA: S(0.02), capB: S(0.004) }), S(0.006));
    C.add(loft([[-0.075, 0.034], [-0.04, 0.031], [-0.004, 0.0245]].map(([a, r]) => ({ c: madd(A.wr, fd, S(a)), u: A.pn, s: norm(cross(fd, A.pn)), rs: S(r), ru: S(r) })), { sub: 2, capA: S(0.003), capB: S(0.003) }), S(0.0015));
    legOf(C, B, s, { t: [0.008, 0.006, 0.006, 0.006], fat: 1.03 });
    footOf(C, B, s, { shoe: true });
    // the skirt of the shirt over the thigh, split before and behind
    C.add(loft([[0.0, 0.085, 0.09], [0.07, 0.081, 0.083], [0.145, 0.077, 0.077]].map(([a, r, q]) => ({ c: madd(madd(L.hip, th, S(a)), [s, 0, 0], S(-0.002)), u: norm(madd([0, 0, 1], th, -th[2])), s: norm(cross(th, [0, 0, 1])), rs: S(r), ru: S(q) })), { sub: 2, capA: S(0.02), capB: S(0.005) }), S(0.012));
    // the boot to the knee, its turned edge
    C.add(loft([[-0.004, 0.0465], [0.03, 0.045], [0.09, 0.0435], [0.16, 0.034]].map(([a, r]) => ({ c: madd(L.knee, sh, S(a)), u: L.toe, s: norm(cross(sh, L.toe)), rs: S(r), ru: S(r) * 1.05 })), { sub: 2, capA: S(0.004), capB: S(0.012) }), S(0.004));
    if (!near) continue;
    wrinkles(C, madd(A.sh, ad, S(0.125)), madd(A.el, fd, S(0.055)), () => S(0.036), 5, S(0.005), { seed: 13 + s, slant: 0.9 });
    wrinkles(C, madd(L.ankle, sh, -S(0.075)), madd(L.ankle, sh, -S(0.004)), () => S(0.03), 5, S(0.0048), { seed: 3 + s, slant: 0.4 });
    wrinkles(C, madd(L.hip, th, S(0.15)), madd(L.knee, th, -S(0.005)), () => S(0.052), 4, S(0.005), { seed: 23 + s, slant: 0.7 });
  }
  // the mass of the cloak at the neck and down the back: what the cloth lies on
  C.add(tube([B.p(0.1, 0.835, -0.02), B.p(0.05, 0.85, -0.055), B.p(-0.05, 0.85, -0.055), B.p(-0.1, 0.835, -0.02)], S(0.024), {}), S(0.02));
  if (far) C.add(loft([[0.83, 0.13, -0.05], [0.68, 0.14, -0.09], [0.5, 0.15, -0.14], [0.42, 0.15, -0.2]].map(([y, w, z]) => ({ c: B.p(-0.02, y, z), u: B.d([0, 0, 1]), s: [1, 0, 0], rs: S(w), ru: S(0.05) })), {}), 0.05);
  // the scabbard: aslant from the left hip to the flank of the horse
  const hilt = B.p(0.142, 0.585, 0.06), sd = norm([0.1, -0.78, -0.62]);
  {
    const [X, U] = frameTo(sd, [1, 0, 0]);
    if (!far) C.add(loft([[0.05, 0.026], [0.12, 0.0265], [0.35, 0.0225], [0.56, 0.0175], [0.585, 0.011]].map(([a, w]) => ({ c: madd(hilt, sd, S(a)), u: U, s: X, rs: S(w), ru: S(0.0105), n: 2.4 })), { sub: 2 }), S(0.002));
  }

  // the spear stands plumb in the left fist, the right hand is spread over the ground
  const sp = norm([0.004, 1, 0.022]), rS = near ? 0.036 : 0.045;
  const R = near ? handOf(C, B, -1, { curl: [4, 7, 6], spread: 7, thumb: 0.75, cascade: 0.6 }) : null, L = near ? handOf(C, B, 1, { bar: { axis: sp, r: rS } }) : null;
  if (far) C.grow = 0.07;
  const cell = near ? 0.0335 : g.mid ? 0.098 : 0.23;
  const ball = near ? [{ c: K.headPoint(0.45, -0.02, 0), r: K.headLen * 0.72 }] : null;
  const st = [C.emit(g, { cell, H: 4, skip: near ? [...ball, R.ball, L.ball] : null, ao: near ? 0.14 : cell * 2 })];
  if (near) st.push(C.emit(g, { cell: cell * 0.6, H: 4, only: ball, ao: 0.08 }), C.emit(g, { cell: 0.0042 * H, H: 4, only: [R.ball, L.ball], ao: 0.05 }));

  const F = finishOf(g, 4);
  if (near) horseEyes(g, F, K);
  const grip = L ? L.c : madd(madd(B.arm[1].wr, B.arm[1].fo, S(0.044)), B.arm[1].pn, S(0.013));
  spear(g, F, grip, sp, rS, B, near);
  shield(g, F, B, near, far);
  if (far) {
    g.push().at(...B.p(0, 0.95, 0.0));
    g.lathe({ profile: [[S(0.05), -S(0.09)], [S(0.066), -S(0.02)], [S(0.06), S(0.05)], [S(0.03), S(0.09)], [0, S(0.13)]], sides: 5 });
    g.pop();
    g.pop();
    return { K, B, C, st };
  }

  /* the roached mane: short locks that rise off the crest and roll over in waves, most of them to the off side */
  const waves = (o) => maneOf(g, F, C, K, {
    t0: 0.12, t1: 0.86, th: 0.012, cling: 0.7, tip: 0.2, full: 0.45, rows: 8, ridges: 3, ...o,
    fall: (t, i, rnd) => {
      // locks of one wave lie alike: the crest seems to roll
      const l = o.l * (0.8 + 0.35 * rnd()) * (0.75 + 0.4 * smooth(0, 0.3, t) - 0.25 * smooth(0.85, 1, t)), a = [], ph = Math.sin(t * 30 + (o.seed || 1)), b = 0.5 + 0.2 * rnd() + 0.2 * ph;
      for (let q = 0; q <= 8; q++) {
        const e = q / 8;
        a.push([l * 0.62 * Math.sin(e * 1.7) * o.k, l * (0.24 * Math.sin(e * 3) - 0.42 * e * e), -l * (b * e + 0.1 * Math.sin(e * 6.3 + ph))]);
      }
      return a;
    },
  });
  waves({ n: near ? 46 : 9, seed: 11, side: -1, l: 0.13, k: 1, w: near ? 0.021 : 0.06, spread: 0.014 });
  waves({ n: near ? 42 : 7, seed: 31, side: 1, l: 0.085, k: 1, w: near ? 0.02 : 0.06, spread: 0.014 });
  if (near) waves({ n: 34, seed: 5, side: -1, l: 0.075, k: 0.35, w: 0.02, spread: 0.002 });
  forelockOf(g, F, C, K, { n: near ? 5 : 3, len: 0.26, seed: 3, sweep: -0.02, lift: 0.02 });
  tailOf(g, F, C, K, tail, { seed: 4, w: tw, flat: 0.95, up: [1, 0, 0], n: near ? 36 : 10, lw: near ? 0.4 : 0.75, twist: 0.03, wave: 0.018, sync: 0.55, freq: 21, splay: 0.05, over: 0.02 });

  harness(g, F, C, K, B, near);
  mail(g, F, C, B, near);
  cloak(g, F, C, K, B, near);
  sword(g, F, C, B, hilt, sd, near);
  head(g, F, B, near);
  if (!near) for (const s of [-1, 1]) drawHand(g, B, s, s < 0 ? 'flat' : 'fist', 1);
  g.pop();
  return { K, B, C, st };
}

/** A deep war saddle: a high bow before the rider and behind him. */
function saddle(C, K) {
  const h = K.h, a = K.surface(9.8, 0, 0.0), b = K.surface(8.3, 0, 0.0), c = K.surface(6.7, 0, 0.0);
  C.add(tube([a, b, c], [[0.105 * h, 0.026 * h], [0.11 * h, 0.016 * h], [0.105 * h, 0.03 * h]], { up: [0, 1, 0.2] }), 0.02 * h);
  for (const [u, l, w] of [[9.85, 0.075, 0.105], [6.55, 0.08, 0.125]]) {
    const p = K.surface(u, 0, 0.0), arc = [];
    for (let i = 0; i <= 10; i++) { const t = mix(-1.15, 1.15, i / 10); arc.push(add(p, [Math.sin(t) * w * h, (Math.cos(t) * (l + 0.06) - 0.06) * h, u > 8 ? 0.02 * h * Math.cos(t) : -0.025 * h * Math.cos(t)])); }
    C.add(tube(arc, 0.019 * h, { sub: 1 }), 0.012 * h);
  }
}

/** The long spear: a round shaft, a narrow blade, a cap at the butt. */
function spear(g, F, c, d, r, B, near) {
  const foot = B.leg[1].ankle[1] - 0.075 * B.H, a0 = foot - c[1], a1 = a0 + 4.75;
  const at = (a) => madd(c, d, a), sec = (P, n) => {
    const X = [1, 0, 0], Z = norm(cross(X, d)), Y = norm(cross(d, Z)), rows = [], cav = [];
    for (const [a, rx, rz] of P) {
      const o = at(a);
      rows.push(Array.from({ length: n }, (_, i) => { const t = (i / n) * TAU; return add(o, add(mul(Y, Math.cos(t) * rx), mul(Z, Math.sin(t) * rz))); }));
      cav.push(new Array(n).fill(0));
    }
    grid(g, F, rows, { closed: true, cav, flip: true });
  };
  const n = near ? 10 : g.mid ? 6 : 4;
  sec([[a0, 0.002, 0.002], [a0 + 0.05, r * 0.7, r * 0.7], [a0 + 0.16, r * 1.15, r * 1.15], [a0 + 0.17, r, r], [a1, r * 0.8, r * 0.8]], n);
  // the socket, the leaf of the blade
  sec([[a1 - 0.02, r * 0.8, r * 0.8], [a1 - 0.01, r * 1.35, r * 1.35], [a1 + 0.03, r * 1.35, r * 1.35], [a1 + 0.04, r * 0.95, r * 0.95], [a1 + 0.14, r * 0.62, r * 0.62], [a1 + 0.2, r * 1.5, r * 0.5], [a1 + 0.3, r * 1.75, r * 0.45], [a1 + 0.5, r * 1.0, r * 0.35], [a1 + 0.68, 0.002, 0.002]], n);
}

/** The almond shield behind the left shoulder, a rampant lion on it. */
function shield(g, F, B, near, far) {
  const H = B.H, ax = norm([0.03, -0.955, -0.3]), N = norm(cross(cross(ax, [0.84, 0, -0.54]), ax)), X = norm(cross(N, ax)), o = B.p(0.205, 0.905, -0.075);
  const L = 0.52 * H, W = 0.113 * H, m = near ? 16 : far ? 4 : 8, n = near ? 14 : far ? 4 : 8;
  // half the width at `t` from the round top to the point
  const half = (t) => W * Math.sqrt(Math.max(0, t < 0.3 ? 1 - ((0.3 - t) / 0.3) ** 2 : 1)) * (t > 0.3 ? Math.cos(((t - 0.3) / 0.7) * Math.PI * 0.5) ** 0.72 : 1);
  const P = (u, t, k = 0) => add(madd(madd(o, ax, t * L), X, u * half(t)), mul(N, (0.03 * H) * (1 - u * u * 0.95) * (1 - 0.5 * (2 * t - 0.8) ** 2) + k));
  const face = (k, flip, c) => {
    const rows = [], cav = [];
    for (let i = 0; i <= m; i++) { const t = mix(0.002, 0.998, i / m); rows.push(Array.from({ length: n + 1 }, (_, j) => P((j / n) * 2 - 1, t, k))); cav.push(new Array(n + 1).fill(c)); }
    grid(g, F, rows, { closed: false, flip, cav });
  };
  face(0, true, 0.05);
  face(-0.012 * H, false, 0.6);
  if (far) return;
  const rim = [];
  const R = near ? 40 : 16;
  for (let i = 0; i <= R; i++) { const a = i / R, t = a < 0.5 ? 2 * a : 2 - 2 * a, e = Math.min(0.996, Math.max(0.004, t < 0.5 ? 2 * t * t : t)); rim.push(P(a < 0.5 ? 1 : -1, e, -0.004 * H)); }
  strap(g, F, null, rim, 0.014 * H, 0.0085 * H, { free: true, up: N, n: R });
  if (!near) return;
  // studs round the rim, the lion rising on his hind legs
  for (let i = 1; i < 20; i++) { const a = i / 20, t = a < 0.5 ? 2 * a : 2 - 2 * a, p = P((a < 0.5 ? 1 : -1) * 0.86, Math.min(0.96, Math.max(0.05, t))); boss(g, F, { snap: (q) => q, normal: () => N }, p, 0.0055 * H); }
  const lion = (pts, w, o2 = {}) => { const q = pts.map(([u, t]) => P(u, t, 0.004 * H)); lockMesh(g, F, q, w * H, 0.0085 * H, { up: N, ridges: 0, rows: 8, seg: 7, root: 0.7, full: 0.4, tip: 0.5, ...o2 }); };
  lion([[-0.3, 0.56], [-0.12, 0.46], [0.04, 0.36], [0.02, 0.25]], 0.024);
  lion([[-0.06, 0.27], [0.12, 0.21], [0.3, 0.22]], 0.021, { tip: 0.35 });
  for (const [a, b, c] of [[[0.02, 0.33], [0.32, 0.31], [0.44, 0.26]], [[0.06, 0.39], [0.34, 0.41], [0.5, 0.37]], [[-0.24, 0.52], [0.1, 0.56], [0.06, 0.65]], [[-0.3, 0.54], [-0.34, 0.63], [-0.2, 0.71]]]) lion([a, b, c], 0.011, { root: 1, tip: 0.5, rows: 6 });
  lion([[-0.3, 0.54], [-0.62, 0.48], [-0.56, 0.36], [-0.72, 0.3]], 0.007, { root: 0.7, tip: 1, rows: 9 });
  for (const [u, t] of [[-0.2, 0.2], [-0.22, 0.26], [-0.16, 0.32]]) lion([[0.02, t + 0.03], [u * 0.6, t], [u * 1.2, t + 0.03]], 0.009, { rows: 5, tip: 0.1 });
}

/** The mail: rings in rows round the trunk, the arms and the skirts of the shirt, hems and two belts. */
function mail(g, F, C, B, near) {
  const H = B.H, S = (v) => v * H, tr = [];
  const ring = (at, n, w, th, o = {}) => {
    const p = [];
    for (let i = 0; i <= n; i++) p.push(at((i / n) * TAU, i));
    strap(g, F, C, p, w, th, { n: o.n || n * 2, off: o.off || 0, groove: o.groove });
    return p;
  };
  const trunk = (y, rx, rz) => (a) => B.p(rx * Math.sin(a), y, rz * Math.cos(a));
  if (near) {
    // each row a chain of links: a thin wavy cord
    const links = (at, n) => {
      const p = [];
      for (let i = 0; i < n; i++) p.push(at(((i + 0.5) / n) * TAU));
      const q = p.map((e) => C.snap(e, S(0.0008), 3)), nr = q.map((e) => C.normal(e, 0.04)), rows = [[], [], []], cav = [[], [], []];
      for (let i = 0; i < n; i++) {
        const a = q[i], b = q[(i + 1) % n], t = norm(sub(b, a)), N = nr[i], u = cross(N, t), k = i % 2 ? 1 : -1;
        rows[0].push(madd(madd(a, u, -S(0.0062)), N, -S(0.0035)));
        rows[1].push(madd(madd(a, u, k * S(0.002)), N, S(0.0034)));
        rows[2].push(madd(madd(a, u, S(0.0062)), N, -S(0.0035)));
        cav[0].push(0.85); cav[1].push(0.0); cav[2].push(0.85);
      }
      grid(g, F, rows, { closed: true, flip: true, cav });
    };
    for (let y = 0.605; y < 0.795; y += 0.0118) links(trunk(y, 0.13, 0.11), 46);
    for (let y = 0.5; y < 0.556; y += 0.0118) links(trunk(y, 0.16, 0.13), 50);
    for (const s of [-1, 1]) {
      const A = B.arm[s], ad = norm(sub(A.el, A.sh)), [X, U] = frameTo(ad, [0, 1, 0]);
      for (let a = 0.03; a < 0.118; a += 0.0118) links((t) => madd(madd(madd(A.sh, ad, S(a)), X, Math.sin(-t) * S(0.06)), U, Math.cos(-t) * S(0.06)), 24);
      const L = B.leg[s], th = norm(sub(L.knee, L.hip)), [X2, U2] = frameTo(th, [0, 0, 1]);
      for (let a = 0.05; a < 0.145; a += 0.0118) links((t) => madd(madd(madd(L.hip, th, S(a)), X2, Math.sin(-t) * S(0.085)), U2, Math.cos(-t) * S(0.085)), 34);
    }
  }
  // hems: a border at the end of the sleeves and of the skirts
  for (const s of [-1, 1]) {
    const A = B.arm[s], ad = norm(sub(A.el, A.sh)), [X, U] = frameTo(ad, [0, 1, 0]), L = B.leg[s], th = norm(sub(L.knee, L.hip)), [X2, U2] = frameTo(th, [0, 0, 1]);
    ring((t) => madd(madd(madd(A.sh, ad, S(0.121)), X, Math.sin(t) * S(0.055)), U, Math.cos(t) * S(0.055)), near ? 14 : 6, S(0.013), S(0.004), { groove: near });
    ring((t) => madd(madd(madd(L.hip, th, S(0.148)), X2, Math.sin(t) * S(0.083)), U2, Math.cos(t) * S(0.083)), near ? 16 : 7, S(0.016), S(0.0045), { groove: near });
    if (near) {
      // the bracers and the straps of the boots
      const fd = norm(sub(A.wr, A.el)), [X3, U3] = frameTo(fd, [0, 1, 0]), sh = norm(sub(L.ankle, L.knee)), [X4, U4] = frameTo(sh, [0, 0, 1]);
      for (const [a, r] of [[-0.071, 0.036], [-0.008, 0.028]]) ring((t) => madd(madd(madd(A.wr, fd, S(a)), X3, Math.sin(t) * S(r)), U3, Math.cos(t) * S(r)), 12, S(0.007), S(0.003));
      for (const [a, r] of [[0.006, 0.05], [0.018, 0.05], [0.15, 0.04]]) ring((t) => madd(madd(madd(L.knee, sh, S(a)), X4, Math.sin(t) * S(r)), U4, Math.cos(t) * S(r)), 12, S(0.008), S(0.003));
      for (let i = -2; i <= 2; i++) boss(g, F, C, madd(madd(madd(L.knee, sh, S(0.075)), X4, S(0.05) * Math.sin(i * 0.3)), U4, S(0.05) * Math.cos(i * 0.3)), S(0.004));
    }
  }
  // the waist belt with plates, and the sword belt drooping to the left hip
  ring(trunk(0.598, 0.125, 0.105), near ? 22 : 9, S(0.021), S(0.006), { groove: false });
  ring((a) => { const s = Math.sin(a); return B.p(0.128 * s, 0.572 - 0.014 * s - 0.006 * Math.cos(a), 0.108 * Math.cos(a)); }, near ? 22 : 9, S(0.0155), S(0.0055), { groove: near });
  if (near) for (let i = 0; i < 22; i++) { const a = (i / 22) * TAU; boss(g, F, C, C.snap(B.p(0.125 * Math.sin(a), 0.598, 0.105 * Math.cos(a)), S(0.004), 3), S(i ? 0.0062 : 0.011)); }
  return tr;
}

/** The hilt and the fittings of the scabbard. */
function sword(g, F, C, B, p, d, near) {
  const H = B.H, S = (v) => v * H, [X, U] = frameTo(d, [1, 0, 0]);
  strap(g, F, null, [madd(p, d, -S(0.045)), madd(p, d, S(0.05))], S(0.017), S(0.0085), { free: true, up: U, n: 3 });
  // the guard droops a little to the blade; a flat round pommel
  strap(g, F, null, [madd(madd(p, d, S(0.055)), X, -S(0.047)), madd(p, d, S(0.047)), madd(madd(p, d, S(0.055)), X, S(0.047))], S(0.015), S(0.009), { free: true, up: U, n: 6 });
  const c = madd(p, d, -S(0.058));
  lockMesh(g, F, [madd(c, d, S(0.018)), c, madd(c, d, -S(0.018))], S(0.0215), S(0.012), { up: U, ridges: 0, rows: 5, seg: 8, root: 0.5, full: 0.5, tip: 0.5 });
  if (!near) return;
  const N = U[0] > 0 ? U : mul(U, -1), at = (a) => madd(p, d, S(a));
  for (const [a, w] of [[0.07, 0.062], [0.2, 0.058], [0.36, 0.052], [0.545, 0.045]]) {
    const q = [-1, -0.6, 0, 0.6, 1].map((e) => madd(madd(at(a), X, e * S(w) * 0.47), N, S(0.0125) * Math.sqrt(1 - 0.75 * e * e)));
    strap(g, F, null, q, S(0.014), S(0.003), { free: true, up: N, n: 8 });
  }
  strap(g, F, null, [madd(at(0.08), N, S(0.011)), madd(at(0.3), N, S(0.0115)), madd(at(0.54), N, S(0.0095))], S(0.007), S(0.003), { free: true, up: N, n: 12 });
  // two slings from the belt
  for (const a of [0.075, 0.24]) strap(g, F, null, [madd(at(a), N, S(0.012)), B.p(0.146 + 0.012 * (a > 0.1), 0.56 - a * 0.25, 0.045 - a * 0.42), B.p(0.126, 0.566, 0.03 - a * 0.36)], S(0.011), S(0.003), { free: true, up: N, n: 8 });
}

/** The cloak: a roll of folds at the neck, over both shoulders, down the back and over the crupper on the off side. */
function cloak(g, F, C, K, B, near) {
  const H = B.H, S = (v) => v * H, at = (x, y, z) => B.p(x, y, z), A = B.arm[-1];
  // a cape over each shoulder, closed at the throat
  const col = [], m = near ? 15 : 7;
  for (let i = 0; i < m; i++) {
    const a = mix(-0.12, TAU + 0.12, i / (m - 1)), over = i === 0 ? 0.012 : 0, x = Math.sin(a), z = Math.cos(a), f = smooth(0.2, 1, z), sd = Math.abs(x);
    const hem = mix(0.768 + 0.01 * sd, 0.79, f);
    col.push([
      at(0.048 * x, 0.868 - 0.022 * z, 0.05 * z - 0.004 + over),
      at(mix(0.1, 0.07, f) * x, 0.848 - 0.028 * z + 0.004 * sd, 0.08 * z - 0.006),
      at(mix(0.142, 0.09, f) * x, 0.82 - 0.018 * z, 0.1 * z - 0.01),
      at(mix(0.17, 0.095, f) * x, hem, mix(0.112, 0.108, f) * z - 0.014 + over),
    ]);
  }
  cloth(g, F, C, col, { n: near ? 11 : 5, depth: S(0.009), th: S(0.006), back: at(0, 0.76, 0), seed: 17, top: 0.5, wander: 0.8, born: 0.3, rows: near ? 11 : 4, cols: near ? 5 : 3, lean: 0.8, roll: 1.9, zig: 0.04, out: S(0.006) });
  // the roll at the neck: three thick folds that sag on the breast
  for (const [y0, x1, y1, z0, w, ph] of near ? [[0.822, 0.075, 0.862, 0.09, 0.012, 0], [0.81, 0.1, 0.85, 0.1, 0.0135, 1.2], [0.797, 0.13, 0.832, 0.106, 0.0125, 2.1]] : [[0.81, 0.1, 0.85, 0.1, 0.026, 0]]) {
    const p = [];
    for (let i = 0; i <= 14; i++) { const a = mix(-2.5, 2.5, i / 14), c = Math.cos(a), f = smooth(-0.4, 1, c); p.push(C.snap(at(x1 * Math.sin(a) * mix(1, 0.92, f), mix(y1, y0, f), mix(0.06, z0, f) * c - 0.004), S(0.019), 3)); }
    lockMesh(g, F, p, S(w), S(0.0125), { up: (e) => C.normal(p[Math.round(e * 14)], 0.07), ridges: 2, cut: 0.35, root: 0.6, full: 0.5, tip: 0.6, ph, rows: near ? 26 : 8, seg: near ? 9 : 4 });
  }
  if (near) for (const [y, r0] of [[0.856, 0.046], [0.867, 0.0435], [0.877, 0.0415]]) {
    const p = [];
    for (let i = 0; i <= 16; i++) { const a = (i / 16) * TAU; p.push(at(r0 * Math.sin(a), y - 0.006 * Math.cos(a), (r0 + 0.004) * Math.cos(a) + 0.003)); }
    lockMesh(g, F, p, S(0.0085), S(0.008), { up: (e) => { const a = e * TAU; return B.d([Math.sin(a), 0.2, Math.cos(a)]); }, ridges: 0, root: 1, full: 0.5, tip: 1, rows: 24, seg: 7 });
  }
  // the fall: from the shoulders, wide over the back; its off edge hangs free behind the stretched arm
  const G = [
    [add(A.sh, B.d([S(-0.02), S(0.045), S(-0.01)])), add(A.sh, B.d([S(-0.075), S(-0.03), S(-0.06)])), at(-0.2, 0.66, -0.095), at(-0.19, 0.55, -0.12), K.surface(6.3, -58, 0.09), K.surface(5.7, -76, 0.09)],
    [at(-0.115, 0.842, -0.045), at(-0.15, 0.76, -0.125), at(-0.15, 0.66, -0.16), at(-0.15, 0.54, -0.18), K.surface(5.4, -44, 0.07), K.surface(4.6, -62, 0.06)],
    [at(-0.05, 0.86, -0.066), at(-0.075, 0.77, -0.145), at(-0.08, 0.66, -0.18), at(-0.085, 0.54, -0.2), K.surface(5.0, -20, 0.06), K.surface(4.0, -30, 0.05)],
    [at(0.03, 0.862, -0.066), at(0.025, 0.77, -0.145), at(0.02, 0.66, -0.18), at(0.01, 0.54, -0.2), K.surface(4.9, 4, 0.06), K.surface(3.9, 4, 0.05)],
    [at(0.09, 0.85, -0.058), at(0.105, 0.765, -0.125), at(0.105, 0.66, -0.16), at(0.1, 0.54, -0.18), K.surface(5.2, 28, 0.06), K.surface(4.3, 36, 0.05)],
    [at(0.13, 0.835, -0.02), at(0.142, 0.75, -0.06), at(0.138, 0.66, -0.085), at(0.14, 0.55, -0.12), K.surface(5.9, 48, 0.06), K.surface(5.2, 60, 0.05)],
  ];
  cloth(g, F, C, G, { n: near ? 15 : 6, depth: S(0.026), th: S(0.006), back: at(0, 0.62, 0.05), seed: 29, top: 0.45, wander: 1.2, born: 0.3, rows: near ? 26 : 8, cols: near ? 6 : 3, lean: 0.9, soft: 0.75, roll: 1.6, zig: 0.06 });
}

/** The head: the pointed helmet with its brow band and half mask, a curtain of mail to the shoulders, a short beard. */
function head(g, F, B, near) {
  const hd = drawHead(g, B, {
    hair: 'short', flat: true, beard: 'short', moustache: true, seed: 33,
    face: { type: 'portrait', cheeks: 0.35, noseProj: 1.05, brow: 1.2, chin: 1.0, cheekbone: 1.15, eyeOpen: 0.9, jawW: 1.02 },
  }, near ? 3 : 1);
  const u = hd.hu;
  shellOf(g, F, hd, [[0.33, 0.76, 0.98, 0.98, 0.6], [0.34, 0.82, 1.06, 1.03, 0.1], [0.54, 0.83, 1.065, 1.04, 0], [0.56, 0.79, 1.02, 1.0, 0.4], [0.84, 0.755, 0.96, 0.95], [1.12, 0.64, 0.8, 0.79], [1.4, 0.45, 0.55, 0.55], [1.66, 0.25, 0.3, 0.3], [1.86, 0.115, 0.13, 0.13], [1.96, 0.075, 0.08, 0.08], [2.12, 0.012, 0.012, 0.012]], { tilt: 0.05, n: near ? 36 : 12 });
  // the curtain of mail from the back of the band to the shoulders
  if (near) {
    const n = 34, P = [], cav = [];
    for (let r = 0; r <= 13; r++) {
      const e = r / 13, row = [], cr = [];
      for (let i = 0; i <= n; i++) {
        const a = mix(68, 292, i / n) * (Math.PI / 180), k = 1 + 0.06 * Math.sin(e * 2.2) + 0.16 * e * e + 0.035 * Math.sin(i * 1.1) * e, z = ((i + r) % 2 ? 0.022 : 0);
        row.push(hd.at(Math.sin(a) * (0.83 * k + z), 0.42 - 1.42 * e - 0.1 * Math.cos(a) * e, Math.cos(a) * (1.02 * k + z) - 0.03 - 0.08 * e));
        cr.push((i + r) % 2 ? 0 : 0.8);
      }
      P.push(row);
      cav.push(cr);
    }
    grid(g, F, P, { closed: false, flip: false, cav });
    grid(g, F, P.map((r) => r.map((p) => madd(p, hd.dir([0, 0, 1]), 0.0))), { closed: false, flip: true, cav: P.map((r) => r.map(() => 0.9)) });
  } else shellOf(g, F, hd, [[-0.95, 1.0, 1.1, 1.2, 0.5], [-0.4, 0.88, 1.08, 1.08, 0.2], [0.42, 0.84, 1.04, 1.04, 0]], { a0: 68, a1: 292 });
  // the half mask: arched brows and rings round the eyes, a nasal
  const at = (x, y, z) => hd.at(x, y, z), fwd = hd.dir([0, 0.05, 1]);
  lockMesh(g, F, [at(0, 0.5, 1.05), at(0, 0.24, 1.0), at(0, 0.06, 1.06), at(0, -0.09, 1.16)], 0.08 * u, 0.045 * u, { up: fwd, ridges: 0, rows: 7, seg: 8, root: 0.9, full: 0.4, tip: 0.75 });
  if (!near) return;
  for (const s of [-1, 1]) lockMesh(g, F, [at(s * 0.04, 0.3, 1.1), at(s * 0.26, 0.4, 1.07), at(s * 0.52, 0.32, 0.93), at(s * 0.68, 0.12, 0.72)], 0.06 * u, 0.045 * u, { up: hd.dir([s * 0.3, 0, 1]), ridges: 0, rows: 8, seg: 7, root: 0.8, full: 0.4, tip: 0.5 });
  // ridges of the helmet run up to the point, a band of studs
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) / 8) * TAU, x = Math.sin(a), z = Math.cos(a), zz = (f, b) => z * (z > 0 ? f : b) - 0.03;
    strap(g, F, null, [at(0.8 * x, 0.57, zz(1.03, 1.01)), at(0.762 * x, 0.84, zz(0.97, 0.96)), at(0.648 * x, 1.12, zz(0.81, 0.8)), at(0.458 * x, 1.4, zz(0.56, 0.56)), at(0.258 * x, 1.66, zz(0.31, 0.31)), at(0.12 * x, 1.86, zz(0.135, 0.135))], 0.045 * u, 0.02 * u, { free: true, up: hd.dir([x, 0.4, z]), n: 9 });
  }
  for (let i = 0; i < 22; i++) { const a = (i / 22) * TAU, x = Math.sin(a), z = Math.cos(a); boss(g, F, { snap: (q) => q, normal: () => hd.dir([x, 0, z]) }, at(0.825 * x, 0.44 + 0.05 * z, z * (z > 0 ? 1.063 : 1.035) - 0.03), 0.032 * u); }
}

/** Bridle and reins, the broad studded breast strap, the saddle cloth with rounded corners, girth and stirrups. */
function harness(g, F, C, K, B, near) {
  const h = K.h;
  for (const s of [-1, 1]) {
    // the cloth: rounded before and behind, a studded border
    const us = [10.4, 9.7, 8.8, 7.9, 7.0, 6.3, 5.7], low = [66, 84, 92, 94, 92, 84, 66];
    const G = us.map((u, i) => [K.surface(u, s * 10, 0.016), K.surface(u, s * low[i] * 0.45, 0.018), K.surface(u, s * low[i] * 0.75, 0.018), K.surface(u, s * low[i], 0.018)]);
    cloth(g, F, C, G, { n: near ? 7 : 4, depth: 0.007 * h, th: 0.006 * h, seed: 13 + s, top: 0.2, back: K.surface(8, 0, -0.3), rows: near ? 12 : 5, cols: near ? 5 : 3, roll: 1.9, born: 0.6, lean: 0.2, soft: 1.0, single: true });
    const edge = (k) => us.map((u, i) => K.surface(mix(u, 8.05, k * 0.5), s * low[i] * (1 - k), 0.024));
    strap(g, F, C, edge(0.015), 0.02 * h, 0.0075 * h, { n: near ? 26 : 9, off: 0.012 * h });
    if (near) {
      strap(g, F, C, edge(0.13), 0.009 * h, 0.006 * h, { n: 26, off: 0.012 * h });
      const e = edge(0.07);
      for (let i = 0; i <= 18; i++) { const q = (i / 18) * (e.length - 1), k = Math.min(e.length - 2, Math.floor(q)); boss(g, F, C, C.snap(mix3(e[k], e[k + 1], q - k), 0.015 * h, 3), 0.0085 * h); }
    }
  }
  const bp = [];
  for (const [u, a] of [[10.4, -58], [11.5, -84], [12.4, -110], [12.9, -142], [13.05, 180], [12.9, 142], [12.4, 110], [11.5, 84], [10.4, 58]]) bp.push(K.surface(u, a, 0.012));
  const pts = strap(g, F, C, bp, 0.05 * h, 0.009 * h, { groove: false, n: near ? 54 : 14 });
  if (near) {
    pts.forEach((p, i) => { if (i > 1 && i < pts.length - 2 && i % 2 === 0) boss(g, F, C, C.snap(p, 0.009 * h, 3), 0.0115 * h); });
    const M = pts[27], N = C.normal(M, 0.04);
    for (const [r, k] of [[0.036, 0.004], [0.02, 0.022]]) boss(g, F, { snap: (e) => e, normal: () => N }, madd(M, N, k * h), r * h);
    // the crupper: a strap from the saddle to the dock and one round the quarters
    for (const s of [-1, 1]) strap(g, F, C, [K.surface(5.6, s * 46, 0.012), K.surface(4.0, s * 62, 0.012), K.surface(2.2, s * 78, 0.012), K.surface(1.0, s * 92, 0.012)], 0.026 * h, 0.007 * h, { n: 22, groove: true });
  }
  const gi = [];
  for (let i = 0; i <= 10; i++) gi.push(K.surface(9.3, mix(86, 274, i / 10), 0.01));
  strap(g, F, C, gi, 0.034 * h, 0.007 * h, { groove: near, n: near ? 24 : 8 });
  if (!near) return;
  bridleOf(g, F, C, K, K.surface(10.3, 0, 0.055), { nose: true, stud: true, sag: 0.26, w: 0.038, rein: 0.042, smooth: false });
  for (const s of [-1, 1]) stirrupOf(g, F, B, s);
}

