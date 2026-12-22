/**
 * Peter I before the Mikhailovsky Castle (B. C. Rastrelli the elder, modelled 1716-1724, cast 1747) in clay.
 *
 * What makes it unlike any other, from the photographs: a baroque parade at a walk, not a leap. A round heavy stallion
 * with a neck as thick as a tree, bowed so that the face hangs plumb; the off foreleg lifted, the forearm level and the
 * cannon plumb under it, the near hind stepping on its toe; a mane in fat curls, a rope of a tail down to the ground. The emperor
 * is big for his horse and sits like a Caesar: a chased cuirass, two rows of long lappets over a tunic, lappets on the
 * arms, buskins, a short mantle that lies on the shoulders like a collar and billows behind the left one; the wig falls
 * on his breast in long curls under a wreath whose leaves stand up like a crown; the right hand holds the marshal's
 * baton level before him. The horse is hung with fringes and tassels: a deep breast strap, a saddle cloth with a swagged hem.
 */
import { Clay, tube, loft, cone, ell, add, sub, mul, madd, cross, norm, smooth, mix } from './clay.js';
import { sculptHorse, maneOf, forelockOf, tailCore, tailOf } from './horse.js';
import { seatRider, torsoOf, armOf, legOf, footOf, wrinkles, drawHead, drawHand, curlsOf, gripOf } from './rider.js';
import { cloth, strap, lockMesh, finishOf } from './dress.js';
import { bridleOf, tassel, boss } from './tack.js';

/** Withers of the horse, height of the standing rider (metres). */
export const HORSE = 2.72, PETER = 3.55;
const TAU = Math.PI * 2;
const mix3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

/** Draw the group; y = 0 the top of the bronze plinth, +z the way the horse walks. */
export function rastrelliPeter(g) {
  const h = HORSE, H = PETER, near = g.near, far = g.far, S = (v) => v * H;
  const C = new Clay();
  const K = sculptHorse(C, {
    h, fine: far ? 0 : 1, mouth: 0.35, ears: 0.9, flare: 0.9, ribs: 0, veins: near, stallion: true,
    build: { base: 'parade', neckThick: 1.34, crest: 0.06, neckLen: 1.13, barrel: 1.1, belly: 0.012, chest: 1.12, quarters: 1.1, muscle: 1.25, bone: 1.06, head: 0.98, feather: 0.1 },
    pose: { base: 'walk', neck: 17, arch: 36, turn: -4, head: 12, FL: { z: 0.3 }, FR: [68, 4, -40], HR: { z: -0.52 }, HL: { z: -0.17, tilt: 34 } },
  });

  /* the tail: a thick rope falling close behind the thighs to the ground */
  const T0 = K.surface(1.4, 0, -0.03), T1 = K.surface(0.7, 0, 0.02);
  const tail = [T0, T1, add(T1, [0, -0.06, -0.18]), add(T1, [0.01, -0.45, -0.33]), add(T1, [0.03, -1.0, -0.4]), add(T1, [0, -1.6, -0.5]), [0.02, 0.16, T1[2] - 0.56]];
  const tw = (t) => 0.05 + 0.05 * smooth(0.02, 0.35, t) - 0.03 * smooth(0.8, 1, t);
  tailCore(C, K, tail, { w: tw, flat: 0.7, up: [1, 0, 0], core: far ? 1 : 0.75 });

  const B = seatRider(C, K, {
    H, build: 'heroic', up: 0.012, fwd: -0.03,
    pose: { armR: { to: [-0.12, 0.665, 0.19], pole: [-0.95, -0.5, -0.5] }, armL: { to: [0.07, 0.655, 0.15], pole: [0.95, -0.4, -0.4] }, look: -6, bow: -2, lean: -1, twist: -3 },
    handR: 'hold', handL: 'fist',
    legR: { a: 50, b: 3, toe: 14, out: 14, gap: 0.014 }, legL: { a: 48, b: 0, toe: 16, out: 14, gap: 0.014 },
  });
  if (!far) {
    // the saddle and the cloth in the clay, so that all that lies on it is lifted
    const a = K.surface(9.9, 0, 0.0), b = K.surface(8.4, 0, 0.0), c = K.surface(6.6, 0, 0.0);
    C.add(tube([a, b, c], [[0.11 * h, 0.03 * h], [0.115 * h, 0.018 * h], [0.11 * h, 0.034 * h]], { up: [0, 1, 0.2] }), 0.02 * h);
  }

  /* the body in the chased cuirass */
  torsoOf(C, B, { t: 0.008 });
  torsoOf(C, B, { t: (y) => 0.015 - 0.005 * smooth(0.77, 0.83, y), from: 0.575, to: 0.822, k: 0.001, w: 1.05 });
  if (!far) {
    const dent = (p, r, a) => C.bump(p, r.map(S), S(a));
    for (const s of [-1, 1]) {
      dent(B.p(s * 0.045, 0.755, 0.088), [0.036, 0.026, 0.02], 0.007);
      dent(B.p(s * 0.028, 0.69, 0.088), [0.017, 0.014, 0.02], 0.0045);
      dent(B.p(s * 0.03, 0.66, 0.088), [0.017, 0.014, 0.02], 0.004);
    }
    dent(B.p(0, 0.75, 0.095), [0.007, 0.03, 0.02], -0.004);
  }
  for (const s of [-1, 1]) {
    armOf(C, B, s, { t: 0.007, to: 1, fat: 1.03 });
    legOf(C, B, s, { fat: 1.08 });
    footOf(C, B, s, { shoe: true });
    const L = B.leg[s], A = B.arm[s], sh = norm(sub(L.ankle, L.knee)), fr = L.toe;
    // the thigh under the tunic
    C.add(cone(L.hip, madd(L.knee, norm(sub(L.knee, L.hip)), -S(0.01)), S(0.074), S(0.054)), S(0.02));
    // the buskin: soft boots to the calf with a rolled top and a mask on the shin
    C.add(loft([[0.085, 0.0415], [0.115, 0.04], [0.16, 0.0335], [0.2, 0.027], [0.23, 0.027]].map(([a, r]) => ({ c: madd(L.knee, sh, S(a)), u: fr, s: norm(cross(sh, fr)), rs: S(r), ru: S(r) * 1.08 })), { sub: 2, capA: S(0.004), capB: S(0.01) }), S(0.002));
    if (far) continue;
    const ring = [];
    for (let i = 0; i <= 12; i++) { const a = (i / 12) * TAU, X = norm(cross(sh, fr)); ring.push(add(madd(L.knee, sh, S(0.09)), add(mul(X, Math.sin(a) * S(0.043)), mul(fr, Math.cos(a) * S(0.046))))); }
    C.add(tube(ring, S(0.008), { sub: 1 }), S(0.004));
    C.bump(madd(madd(L.knee, sh, S(0.115)), fr, S(0.044)), [S(0.02), S(0.022), S(0.02)], S(0.012));
    if (!near) continue;
    wrinkles(C, madd(A.sh, norm(sub(A.el, A.sh)), S(0.09)), madd(A.el, A.fo, -S(0.005)), () => S(0.038), 6, S(0.007), { seed: 13 + s, slant: 0.9 });
    wrinkles(C, madd(L.ankle, sh, -S(0.075)), madd(L.ankle, sh, -S(0.004)), () => S(0.029), 5, S(0.005), { seed: 3 + s, slant: 0.4 });
  }
  if (far) C.add(loft([[0.83, 0.12, -0.03], [0.68, 0.14, -0.06], [0.5, 0.17, -0.1]].map(([y, w, z]) => ({ c: B.p(0, y, z), u: B.d([0, 0, 1]), s: [1, 0, 0], rs: S(w), ru: S(0.06) })), {}), 0.05);

  if (far) C.grow = 0.05;
  const cell = near ? 0.0305 : g.mid ? 0.078 : 0.2;
  const ball = near ? [{ c: K.headPoint(0.45, -0.02, 0), r: K.headLen * 0.72 }] : null;
  const st = [C.emit(g, { cell, H: 4, skip: ball, ao: near ? 0.14 : cell * 2 })];
  if (near) st.push(C.emit(g, { cell: cell * 0.55, H: 4, only: ball, ao: 0.08 }));
  if (far) {
    g.push().at(...B.p(0, 0.95, 0.0));
    g.box({ w: S(0.13), h: S(0.2), d: S(0.13), y: -S(0.08) });
    g.pop();
    return { K, B, C, st };
  }

  const F = finishOf(g, 4);
  /* the mane: fat curls rolling down the off side, the tail, the forelock */
  // on the off side three storeys of rolling curls, on the near side one that hugs the crest
  const curls = (o) => maneOf(g, F, C, K, {
    t0: 0.2, t1: 0.9, th: 0.02, cling: 0.9, ...o,
    fall: (t, i, rnd) => {
      const l = o.l * (0.8 + 0.4 * rnd()) * (1 - 0.3 * smooth(0.8, 1, t)) * (0.75 + 0.25 * smooth(0.1, 0.45, t)), a = [], ph = rnd() * 6.28, cu = 0.16 + 0.08 * rnd();
      for (let q = 0; q <= 8; q++) {
        const e = q / 8;
        a.push([o.o0 + l * (0.4 * Math.sin(Math.min(1, e * 2) * 1.57) + 0.12 * Math.cos(ph + e * 7) * e), l * (0.16 * Math.sin(Math.min(1, e * 2.5) * 3.14) - e * (0.35 + 0.5 * e)), l * (cu * Math.sin(ph + e * 7) * smooth(0, 0.3, e) - 0.12 * e)]);
      }
      return a;
    },
  });
  curls({ n: near ? 17 : 6, seed: 11, side: -1, l: 0.3, o0: 0.01, w: near ? 0.036 : 0.07, drop: 0.5, spread: 0.04 });
  if (near) curls({ n: 17, seed: 23, side: -1, l: 0.2, o0: 0.0, w: 0.036, drop: 0.35, spread: 0.02 });
  curls({ n: near ? 16 : 5, seed: 31, side: -1, l: 0.12, o0: 0.0, w: near ? 0.034 : 0.07, drop: 0.2, spread: 0.005 });
  if (near) curls({ n: 17, seed: 5, side: 1, l: 0.13, o0: 0.0, w: 0.034, drop: 0.2, spread: 0.012 });
  forelockOf(g, F, C, K, { n: 5, len: 0.36, seed: 3, sweep: 0.02, lift: 0.05 });
  tailOf(g, F, C, K, tail, { seed: 4, w: tw, flat: 0.75, up: [1, 0, 0], n: near ? 40 : 10, lw: near ? 0.42 : 0.75, twist: 0.06, wave: 0.055, splay: 0.05, over: 0.02 });

  housings(g, F, C, K, B, near);
  dress(g, F, C, K, B, near);
  if (near) bridleOf(g, F, C, K, madd(B.arm[1].hand, [0, 1, 0], 0.02), { curb: true, nose: true, stud: true, sag: 0.05, w: 0.044 });

  /* the head: the wig of long curls, the wreath of standing leaves */
  const hd = drawHead(g, B, {
    hair: { style: 'curls', T: 0.16, G: 0.06, line: 'male', falls: 0 }, moustache: true, seed: 17,
    face: { type: 'portrait', cheeks: 0.7, noseProj: 0.95, noseDip: 0.3, noseTip: 1.1, brow: 1.2, chin: 1.0, jawW: 1.12, eyeW: 1.1, eyeOpen: 1.1, lips: 1.05, cheekbone: 1.0 },
  }, near ? 3 : 1);
  curlsOf(g, F, hd, { n: near ? 14 : 7, rows: near ? 3 : 1, from: 62, len: 1.45, w: near ? 0.15 : 0.26, out: 0.24, y: 0.2, curl: 0.13, seed: 9 });
  // two long tresses on the breast
  for (const s of [-1, 1]) for (let i = 0; i < (near ? 4 : 1); i++) {
    const p = [];
    for (let q = 0; q <= 8; q++) { const e = q / 8; p.push(add(mix3(hd.at(s * (0.72 - 0.08 * i), -0.1, 0.35 - 0.12 * i), B.p(s * (0.062 + 0.012 * i), 0.755 - 0.01 * i, 0.098 - 0.012 * i), e), mul(B.d([1, 0, 0]), S(0.007) * Math.sin(e * 9 + i * 2)))); }
    lockMesh(g, F, p, S(0.0115), S(0.009), { up: B.d([0, 0.1, 1]), rows: near ? 12 : 5, seg: near ? 8 : 4, ridges: 3, cut: 0.5, root: 0.7, full: 0.6, tip: 0.3 });
  }
  wreath(g, F, hd, near);
  drawHand(g, B, -1, 'hold', near ? 3 : 1);
  drawHand(g, B, 1, 'fist', near ? 3 : 1);
  // the baton: level, across the palm, its end toward the horse's head
  const c = gripOf(B, -1), d = norm(B.d([0.12, 0.05, 1]));
  strap(g, F, null, [madd(c, d, -S(0.1)), c, madd(c, d, S(0.17))], S(0.022), S(0.0105), { free: true, up: [0, 1, 0], n: 3 });
  for (const e of [-0.1, 0.165]) boss(g, F, { snap: (q) => q, normal: () => mul(d, e < 0 ? -1 : 1) }, madd(c, d, S(e)), S(0.0145));
  return { K, B, C, st };
}

/** Leaves standing up round the head like a crown, two rows, a knot behind. */
function wreath(g, F, hd, near) {
  const n = near ? 15 : 8;
  for (let r = 0; r < (near ? 2 : 1); r++) for (let i = 0; i < n; i++) {
    const a = ((i + 0.5 * r) / n) * TAU, x = Math.sin(a), z = Math.cos(a), t = (i * 7) % 3;
    const l = (0.62 - 0.16 * r) * (0.88 + 0.1 * t), at = (k, y) => hd.at(x * 0.76 * k, y, z * 0.92 * k - 0.06);
    lockMesh(g, F, [at(1.04, 0.52), at(1.2 + 0.05 * r, 0.52 + l * 0.35), at(1.16 + 0.1 * r, 0.52 + l * 0.72), at(1.12 + 0.18 * r, 0.52 + l)], 0.16 * hd.hu, 0.05 * hd.hu, { up: hd.dir([x, 0.1, z]), ridges: 2, rows: 6, seg: 6, root: 0.5, full: 0.45, tip: 0.05 });
  }
  const p = [];
  for (let i = 0; i <= 16; i++) { const a = (i / 16) * TAU; p.push(hd.at(Math.sin(a) * 0.84, 0.54, Math.cos(a) * 1.0 - 0.06)); }
  strap(g, F, null, p, 0.12 * hd.hu, 0.06 * hd.hu, { free: true, up: hd.dir([0, 1, 0]), n: near ? 28 : 10 });
}

/** A row of lappets hanging from the points `T` in the directions `D`: `l` long, `w` wide, rounded, with a fringe under each. */
function lappets(g, F, C, T, D, N, l, w, near, o = {}) {
  T.forEach((p, i) => {
    const d = D[i], m = 5, X = norm(cross(d, N[i]));
    const pts = [];
    for (let q = 0; q <= m; q++) {
      let c = madd(p, d, (l * q) / m);
      if (C) { const v = C.at(c[0], c[1], c[2]), lift = o.lift || 0.01; c = madd(c, C.normal(c, 0.03), v < lift ? lift - v : -Math.min(v - lift, (o.fall || 0) * l * (q / m))); }
      pts.push(c);
    }
    strap(g, F, null, pts, w, w * 0.13, { free: true, up: N[i], n: near ? 5 : 2 });
    if (!near) return;
    // a boss on the tongue and the fringe below it
    if (o.boss !== false) boss(g, F, { snap: (e) => e, normal: () => N[i] }, madd(pts[m - 1], N[i], w * 0.12), w * 0.27);
    const e = pts[m], dd = norm(sub(pts[m], pts[m - 1]));
    for (let k = -1; k <= 1; k++) lockMesh(g, F, [madd(e, X, k * w * 0.3), madd(madd(e, X, k * w * 0.32), dd, w * 0.75)], w * 0.17, w * 0.09, { up: N[i], rows: 2, seg: 4, ridges: 0, root: 1, full: 0.8, tip: 0.8 });
  });
}

/** The tunic, the lappets of the cuirass and of the arms, the belt, the ornament of the breast, the mantle. */
function dress(g, F, C, K, B, near) {
  const H = B.H, S = (v) => v * H, P = (L) => L.map((q) => B.p(...q));
  for (const s of [-1, 1]) {
    const L = B.leg[s], th = norm(sub(L.knee, L.hip)), side = [s, 0, 0], up = norm(cross(cross(th, [0, 1, 0]), th));
    const at = (o0, a, b, c) => madd(madd(madd(o0, th, S(a)), up, S(b)), side, S(c));
    // the tunic to the knee in small pleats
    const G = [
      [B.p(s * 0.02, 0.585, 0.08), at(L.hip, 0.11, 0.08, -0.03), at(L.knee, -0.05, 0.056, -0.035), at(L.knee, 0.02, 0.0, -0.035)],
      [B.p(s * 0.08, 0.585, 0.05), at(L.hip, 0.1, 0.07, 0.03), at(L.knee, -0.055, 0.054, 0.016), at(L.knee, 0.03, -0.01, 0.012)],
      [B.p(s * 0.105, 0.578, 0.0), at(L.hip, 0.08, 0.02, 0.078), at(L.knee, -0.06, 0.012, 0.054), at(L.knee, 0.02, -0.045, 0.042)],
      [B.p(s * 0.108, 0.565, -0.04), at(L.hip, 0.05, -0.05, 0.095), at(L.knee, -0.075, -0.06, 0.07), at(L.knee, -0.02, -0.09, 0.055)],
      [B.p(s * 0.1, 0.55, -0.08), at(L.hip, -0.01, -0.13, 0.1), at(L.knee, -0.11, -0.155, 0.085), at(L.knee, -0.07, -0.16, 0.065)],
    ];
    cloth(g, F, C, G, { n: near ? 13 : 5, depth: S(0.015), th: S(0.005), back: mix3(L.hip, L.knee, 0.55), seed: 7 + s, top: 0.6, wander: 0.5, born: 0.2, rows: near ? 14 : 5, cols: near ? 5 : 3, roll: 1.8, soft: 0.8, lean: 0.4, single: true });
    // two rows of lappets over it, fanning from the belt over the thigh
    const n = near ? 9 : 5;
    for (const [r, l, y0, lift] of near ? [[0, 0.215, 0.0, 0.026], [1, 0.115, 0.0, 0.04]] : [[0, 0.21, 0, 0.03]]) {
      const T = [], D = [], N = [];
      for (let i = 0; i < n; i++) {
        const e = (i + 0.5 * r) / (n - 1), a = mix(0.15, 2.1, e);
        const p = B.p(s * 0.106 * Math.sin(a), 0.585 - 0.012 * e + y0, 0.088 * Math.cos(a));
        const t = [mix3(at(L.hip, 0.17, 0.09, -0.03), at(L.hip, 0.2, 0.06, 0.05), Math.min(1, e * 2.2)), at(L.hip, 0.1, -0.13, 0.12)], q = mix3(t[0], t[1], smooth(0.35, 1, e));
        T.push(p);
        D.push(norm(sub(q, p)));
        N.push(norm([s * Math.sin(a), 0.55 - 0.4 * e, Math.cos(a) * 0.7]));
      }
      lappets(g, F, C, T, D, N, S(l), S(near ? 0.031 : 0.045), near, { lift: S(lift) });
    }
    // the lappets of the arms under the mantle
    const A = B.arm[s], ad = norm(sub(A.el, A.sh)), O = norm(cross(ad, [0, 0, s])), n2 = near ? 9 : 4, T = [], D = [], N = [];
    for (let i = 0; i < n2; i++) {
      const a = mix(-1.9, 1.9, i / (n2 - 1)), d = norm(add(mul(O, Math.cos(a)), mul(norm(cross(O, ad)), Math.sin(a))));
      T.push(madd(madd(A.sh, ad, S(0.03)), d, S(0.052)));
      D.push(norm(madd(ad, d, 0.12)));
      N.push(d);
    }
    lappets(g, F, C, T, D, N, S(0.072), S(near ? 0.024 : 0.05), near, { lift: S(0.012), boss: false });
  }
  /* the belt and the ornament of the breast: scrolls, a mask, a chain of the order */
  const belt = [];
  for (let i = 0; i <= 14; i++) belt.push(B.p(0.106 * Math.sin((i / 14) * TAU), 0.592, 0.088 * Math.cos((i / 14) * TAU)));
  strap(g, F, C, belt, S(0.026), S(0.007), { off: S(0.003), n: near ? 40 : 12, groove: near });
  if (near) {
    for (const s of [-1, 1]) {
      // two rolling tendrils and a rim along the arm hole
      for (const [cx, cy, r, q] of [[0.052, 0.752, 0.024, 1], [0.045, 0.67, 0.022, -1], [0.03, 0.632, 0.016, 1]]) {
        const p = [];
        for (let i = 0; i <= 14; i++) { const a = q * (i / 14) * 7.5 + 1, k = r * (1 - 0.055 * i); p.push(B.p(s * (cx + Math.cos(a) * k), cy + Math.sin(a) * k, 0.095)); }
        strap(g, F, C, p, S(0.0085), S(0.0055), { n: 26, off: S(0.001) });
      }
      strap(g, F, C, P([[s * 0.06, 0.836, 0.03], [s * 0.083, 0.79, 0.07], [s * 0.102, 0.73, 0.055], [s * 0.108, 0.68, 0.0]]), S(0.013), S(0.006), { n: 14, groove: true });
    }
    boss(g, F, C, B.p(0, 0.775, 0.1), S(0.017));
    boss(g, F, C, B.p(0, 0.7, 0.1), S(0.013));
    boss(g, F, C, B.p(0, 0.594, 0.095), S(0.017));
    // the ribbon from the right shoulder to the left hip
    strap(g, F, C, P([[-0.07, 0.835, 0.03], [-0.035, 0.775, 0.09], [0.02, 0.705, 0.095], [0.07, 0.64, 0.08], [0.1, 0.605, 0.03]]), S(0.024), S(0.0045), { n: 24, off: S(0.004) });
  }
  /* the mantle: a collar of folds on the shoulders, clasped on the right one */
  const at = (x, y, z) => B.p(x, y, z), col = [], m = near ? 9 : 5;
  for (let i = 0; i < m; i++) {
    const a = mix(-1.3, TAU - 1.95, i / (m - 1)), x = Math.sin(a), z = Math.cos(a);
    const low = 0.735 + 0.035 * Math.max(0, z);
    col.push([at(0.05 * x, 0.868 - 0.012 * z, 0.045 * z - 0.006), at(0.118 * x, 0.832 - 0.014 * z, 0.08 * z - 0.006), at(0.158 * x, 0.785 - 0.01 * z, 0.105 * z - 0.01), at(0.168 * x, low, 0.115 * z - 0.014)]);
  }
  cloth(g, F, C, col, { n: near ? 19 : 9, depth: S(0.017), th: S(0.005), back: B.p(0, 0.76, 0), seed: 13, top: 0.35, wander: 0.4, born: 0.4, rows: near ? 11 : 4, cols: near ? 5 : 3, lean: 0.7, roll: 1.7, zig: 0.06, out: S(0.012) });
  if (near) boss(g, F, C, B.p(-0.075, 0.845, 0.055), S(0.02));
  // down the back to the saddle, one swelling fold thrown out behind the left shoulder
  const G = [
    [at(0.12, 0.83, -0.005), at(0.175, 0.79, -0.08), at(0.2, 0.7, -0.15), at(0.17, 0.6, -0.15), K.surface(6.6, 48, 0.06), K.surface(6.2, 62, 0.05)],
    [at(0.095, 0.855, -0.04), at(0.15, 0.83, -0.16), at(0.16, 0.74, -0.24), at(0.13, 0.62, -0.2), K.surface(6.0, 30, 0.06), K.surface(5.5, 40, 0.05)],
    [at(0.04, 0.865, -0.05), at(0.06, 0.81, -0.14), at(0.07, 0.72, -0.2), at(0.06, 0.6, -0.17), K.surface(5.7, 8, 0.06), K.surface(5.1, 8, 0.05)],
    [at(-0.03, 0.865, -0.05), at(-0.05, 0.77, -0.1), at(-0.06, 0.67, -0.12), at(-0.07, 0.57, -0.14), K.surface(5.9, -18, 0.06), K.surface(5.3, -22, 0.05)],
    [at(-0.1, 0.84, -0.03), at(-0.125, 0.75, -0.07), at(-0.13, 0.66, -0.09), at(-0.13, 0.57, -0.11), K.surface(6.5, -44, 0.06), K.surface(6.1, -56, 0.05)],
  ];
  cloth(g, F, C, G, { n: near ? 13 : 6, depth: S(0.026), th: S(0.006), back: B.p(0, 0.62, 0.05), seed: 23, top: 0.4, wander: 1.4, born: 0.3, rows: near ? 24 : 7, cols: near ? 6 : 3, lean: 0.9, soft: 0.7, roll: 1.6, zig: 0.05 });
}

/** The saddle cloth with a swagged and tasselled hem, the fringed breast strap. */
function housings(g, F, C, K, B, near) {
  const h = K.h;
  for (const s of [-1, 1]) {
    const us = [10.5, 9.6, 8.7, 7.8, 6.9, 6.0, 5.2];
    const low = (i) => 84 + (i === 0 || i === 6 ? 14 : 4 * Math.sin(i * 2.2));
    const G = us.map((u, i) => [K.surface(u, s * 8, 0.02), K.surface(u, s * 38, 0.024), K.surface(u, s * 64, 0.026), K.surface(u, s * low(i), 0.028)]);
    cloth(g, F, C, G, { n: near ? 9 : 4, depth: 0.012 * h, th: 0.006 * h, seed: 13 + s, top: 0.2, back: K.surface(8, 0, -0.3), rows: near ? 14 : 5, cols: near ? 5 : 3, roll: 1.9, born: 0.5, lean: 0.4, soft: 1.0, single: true });
    // swags under the hem and a tassel at every knot
    for (let i = 0; i < us.length; i++) {
      const p = K.surface(us[i], s * (low(i) - 2), 0.04), big = i === 0 || i === 6;
      if (near || i % 2 === 0) tassel(g, F, add(p, [s * 0.02, 0, 0]), (big ? 0.12 : 0.095) * h, (big ? 0.023 : 0.018) * h);
      if (near) boss(g, F, C, p, 0.019 * h);
      if (near && i + 1 < us.length) {
        const q = K.surface(us[i + 1], s * (low(i + 1) - 2), 0.04), m = K.surface((us[i] + us[i + 1]) / 2, s * (Math.max(low(i), low(i + 1)) + 6), 0.03);
        lockMesh(g, F, [p, mix3(p, m, 0.7), m, mix3(q, m, 0.7), q], 0.022 * h, 0.013 * h, { up: [s, 0, 0], ridges: 3, root: 0.5, full: 0.5, tip: 0.5, rows: 8 });
      }
    }
    // the corners of the cloth: a cord of three tassels
    if (near) for (const [u, k] of [[10.5, 0], [5.2, 1]]) for (let j = 0; j < 2; j++) tassel(g, F, K.surface(u + (k ? -0.12 : 0.12), s * (56 + 20 * j), 0.05), 0.085 * h, 0.017 * h);
  }
  // the breast strap: broad, with a fringe of tassels
  const bp = [], ang = [[10.6, -70], [11.6, -90], [12.5, -112], [13.0, -142], [13.15, 180], [13.0, 142], [12.5, 112], [11.6, 90], [10.6, 70]];
  for (const [u, a] of ang) bp.push(K.surface(u, a, 0.012));
  const pts = strap(g, F, C, bp, 0.04 * h, 0.01 * h, { groove: near, n: near ? 54 : 14 });
  if (near) pts.forEach((p, i) => {
    if (i < 2 || i > pts.length - 3) return;
    const N = C.normal(p, 0.03), q = C.snap(add(p, [0, -0.024 * h, 0]), 0.012 * h, 3);
    if (i % 3 === 0) tassel(g, F, q, (i % 9 === 0 ? 0.075 : 0.05) * h, 0.0125 * h, norm([N[0] * 0.05, -1, N[2] * 0.05]));
    if (i % 6 === 3) boss(g, F, C, p, 0.014 * h);
  });
  const gi = [];
  for (let i = 0; i <= 10; i++) gi.push(K.surface(9.2, mix(84, 276, i / 10), 0.01));
  strap(g, F, C, gi, 0.03 * h, 0.006 * h, { groove: near, n: near ? 24 : 8 });
}
export { ell };
