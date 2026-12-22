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
import { sculptHorse, horseEyes, maneOf, forelockOf, tailCore, tailOf } from './horse.js';
import { seatRider, torsoOf, armOf, legOf, footOf, wrinkles, drawHead, drawHand, handOf, curlsOf, gripOf } from './rider.js';
import { cloth, strap, lockMesh, finishOf } from './dress.js';
import { bridleOf, tassel, boss } from './tack.js';

/** Withers of the horse, height of the standing rider (metres). */
export const HORSE = 2.72, PETER = 3.55;
/** The long back of the baroque stallion: the whole group is drawn out along the horse. */
const LONG = 1.07;
const TAU = Math.PI * 2;
const mix3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

/** Draw the group; y = 0 the top of the bronze plinth, +z the way the horse walks. */
export function rastrelliPeter(g) {
  const h = HORSE, H = PETER, near = g.near, far = g.far, S = (v) => v * H;
  const C = new Clay();
  g.push().scale(1, 1, LONG);
  const K = sculptHorse(C, {
    h, fine: far ? 0 : 1, meshEyes: near, mouth: 0.35, ears: 0.9, flare: 0.9, ribs: 0, veins: near, stallion: true,
    build: { base: 'parade', neckThick: 1.34, crest: 0.06, neckLen: 1.13, barrel: 1.1, belly: 0.012, chest: 1.12, quarters: 1.1, muscle: 1.25, bone: 1.06, head: 0.98, feather: 0.1 },
    pose: { base: 'walk', neck: 4, arch: 26, turn: -4, head: 16, FL: { z: 0.3 }, FR: [68, 4, -40], HR: { z: -0.52 }, HL: { z: -0.17, tilt: 34 } },
  });

  /* the tail: a thick rope falling close behind the thighs to the ground */
  const T0 = K.surface(1.4, 0, -0.03), T1 = K.surface(0.7, 0, 0.02);
  const tail = [T0, T1, add(T1, [0, -0.06, -0.18]), add(T1, [0.01, -0.45, -0.33]), add(T1, [0.03, -1.0, -0.4]), add(T1, [0, -1.6, -0.5]), [0.02, 0.16, T1[2] - 0.56]];
  const tw = (t) => 0.045 + 0.035 * smooth(0.02, 0.35, t) - 0.03 * smooth(0.8, 1, t);
  tailCore(C, K, tail, { w: tw, flat: 0.95, up: [1, 0, 0], core: far ? 1 : 0.85 });

  const B = seatRider(C, K, {
    H, build: 'heroic', up: -0.025, fwd: -0.03,
    pose: { armR: { to: [-0.12, 0.665, 0.19], pole: [-0.95, -0.5, -0.5] }, armL: { to: [0.07, 0.655, 0.15], pole: [0.95, -0.4, -0.4] }, look: -6, bow: -2, lean: -1, twist: -3 },
    handR: 'hold', handL: 'fist',
    legR: { a: 64, b: 5, toe: 9, out: 44, gap: 0.016, spread: 34, in: -12 }, legL: { a: 62, b: 3, toe: 10, out: 42, gap: 0.016, spread: 34, in: -12 },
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
    legOf(C, B, s, { fat: 0.98 });
    footOf(C, B, s, { shoe: true });
    const L = B.leg[s], A = B.arm[s], sh = norm(sub(L.ankle, L.knee)), fr = L.toe;
    // the thigh under the tunic
    C.add(cone(L.hip, madd(L.knee, norm(sub(L.knee, L.hip)), -S(0.01)), S(0.07), S(0.047)), S(0.02));
    // the buskin: a soft boot to the middle of the shin, its top turned down in folds under a lion's mask
    C.add(loft([[0.125, 0.0345], [0.14, 0.0335], [0.165, 0.0315], [0.2, 0.027], [0.232, 0.027]].map(([a, r]) => ({ c: madd(L.knee, sh, S(a)), u: fr, s: norm(cross(sh, fr)), rs: S(r), ru: S(r) * 1.1 })), { sub: 2, capA: S(0.004), capB: S(0.01) }), S(0.002));
    if (far) continue;
    for (const [d, r, w] of [[0.121, 0.039, 0.0085], [0.138, 0.0385, 0.007]]) {
      const ring = [];
      for (let i = 0; i <= 14; i++) { const a = (i / 14) * TAU, X = norm(cross(sh, fr)); ring.push(add(madd(L.knee, sh, S(d + 0.005 * Math.sin(a * 4 + d * 300))), add(mul(X, Math.sin(a) * S(r)), mul(fr, Math.cos(a) * S(r * 1.12))))); }
      C.add(tube(ring, S(w), { sub: 1 }), S(0.004));
    }
    const mk = madd(madd(L.knee, sh, S(0.13)), fr, S(0.043));
    C.bump(mk, [S(0.019), S(0.024), S(0.02)], S(0.012));
    if (!near) continue;
    wrinkles(C, madd(A.sh, norm(sub(A.el, A.sh)), S(0.09)), madd(A.el, A.fo, -S(0.005)), () => S(0.038), 4, S(0.004), { seed: 13 + s, slant: 0.7 });
    wrinkles(C, madd(L.ankle, sh, -S(0.075)), madd(L.ankle, sh, -S(0.004)), () => S(0.029), 5, S(0.005), { seed: 3 + s, slant: 0.4 });
  }
  if (far) C.add(loft([[0.83, 0.12, -0.03], [0.68, 0.14, -0.06], [0.5, 0.17, -0.1]].map(([y, w, z]) => ({ c: B.p(0, y, z), u: B.d([0, 0, 1]), s: [1, 0, 0], rs: S(w), ru: S(0.06) })), {}), 0.05);

  // the right hand lies round the baton, held level toward the horse's head; the left has the rein
  const batonDir = norm(B.d([0.12, 0.05, 1])), R = near ? handOf(C, B, -1, { bar: { axis: batonDir, r: S(0.0115) } }) : null, L = near ? handOf(C, B, 1, { bar: { axis: B.d([0.1, 1, 0.2]), r: S(0.006) } }) : null;
  if (far) C.grow = 0.075;
  const cell = near ? 0.0345 : g.mid ? 0.078 : 0.225;
  const ball = near ? [{ c: K.headPoint(0.45, -0.02, 0), r: K.headLen * 0.72 }] : null;
  const st = [C.emit(g, { cell, H: 4, skip: near ? [...ball, R.ball, L.ball] : null, ao: near ? 0.14 : cell * 2 })];
  if (near) st.push(C.emit(g, { cell: cell * 0.6, H: 4, only: ball, ao: 0.08 }), C.emit(g, { cell: 0.0042 * H, H: 4, only: [R.ball, L.ball], ao: 0.05 }));
  if (far) {
    g.push().at(...B.p(0, 0.95, 0.0));
    g.box({ w: S(0.105), h: S(0.165), d: S(0.11), y: -S(0.08) });
    g.pop();
    g.pop();
    return { K, B, C, st };
  }

  const F = finishOf(g, 4);
  if (near) horseEyes(g, F, K);
  /* the mane: fat curls rolling down the off side, the tail, the forelock */
  // the mane is combed over to the off side: thin strands that run together in waves and roll up at their ends
  const curls = (o) => maneOf(g, F, C, K, {
    t0: 0.42, t1: 0.93, th: 0.014, cling: 0.85, tip: 0.2, full: 0.35, rows: 11, ridges: 2, ...o,
    fall: (t, i, rnd) => {
      const gr = Math.floor(t * 9), gs = Math.sin(gr * 12.9 + (o.seed || 1)) * 43758.5, u = gs - Math.floor(gs); // strands of one bunch roll alike
      const l = o.l * (0.8 + 0.35 * u + 0.15 * rnd()) * (0.75 + 0.25 * smooth(0.3, 0.6, t)), sg = u < 0.6 ? 1 : -1, a = [];
      let x = 0, y = 0;
      const t0 = -1.75 - 0.5 * (u - 0.5) + (rnd() - 0.5) * 0.25, wa = 0.85 + 0.3 * u, roll = (1.0 + 0.9 * u) * (0.8 + 0.4 * rnd());
      for (let q = 0; q <= 12; q++) {
        const e = q / 12;
        a.push([o.o0 + l * 0.3 * Math.sin(Math.min(1, e * 2.2) * 1.57) + 0.014 * Math.sin(e * 8 + u * 6) + 0.012 * rnd(), y + 0.026 * Math.sin(Math.min(1, e * 2.6) * 3.14), x]);
        const th = t0 + sg * (wa * Math.sin(e * 6.6) + roll * smooth(0.6, 1, e));
        x += (Math.cos(th) * l) / 12;
        y += (Math.sin(th) * l) / 12;
      }
      return a;
    },
  });
  curls({ n: near ? 34 : 7, seed: 11, side: -1, l: 0.24, o0: 0.0, w: near ? 0.0185 : 0.06, spread: 0.045 });
  if (near) curls({ n: 32, seed: 23, side: -1, l: 0.18, o0: 0.004, w: 0.018, spread: 0.03 });
  curls({ n: near ? 30 : 6, seed: 31, side: -1, l: 0.13, o0: 0.002, w: near ? 0.0175 : 0.06, spread: 0.004 });
  if (near) curls({ n: 26, seed: 5, side: 1, l: 0.1, o0: 0.0, w: 0.018, spread: 0.012 });
  forelockOf(g, F, C, K, { n: near ? 8 : 4, len: 0.3, seed: 3, sweep: 0.03, lift: 0.06 });
  tailOf(g, F, C, K, tail, { seed: 4, w: tw, flat: 1, up: [1, 0, 0], n: near ? 40 : 10, lw: near ? 0.42 : 0.75, twist: 0.05, wave: 0.02, sync: 0.6, freq: 19, splay: 0.02, over: 0.01 });

  housings(g, F, C, K, B, near);
  dress(g, F, C, K, B, near);
  if (near) harness(g, F, C, K, madd(B.arm[1].hand, [0, 1, 0], 0.02));

  /* the head: the wig of long curls, the wreath of standing leaves */
  const hd = drawHead(g, B, {
    hair: { style: 'curls', T: 0.16, G: 0.06, line: 'male', falls: 0 }, moustache: true, seed: 17,
    face: { type: 'portrait', cheeks: 1.0, noseProj: 0.9, noseDip: 0.3, noseTip: 1.1, brow: 1.2, chin: 1.0, jawW: 1.12, eyeW: 1.1, eyeOpen: 1.1, lips: 1.05, cheekbone: 1.0 },
  }, near ? 3 : 1);
  curlsOf(g, F, hd, { n: near ? 15 : 7, rows: near ? 4 : 1, from: 58, len: 0.8, w: near ? 0.125 : 0.26, out: 0.2, y: 0.02, curl: 0.15, seed: 9 });
  wreath(g, F, hd, near);
  if (!near) for (const s of [-1, 1]) drawHand(g, B, s, 'fist', 1);
  // the baton
  const c = R ? R.c : gripOf(B, -1), d = batonDir;
  strap(g, F, null, [madd(c, d, -S(0.1)), c, madd(c, d, S(0.17))], S(0.023), S(0.0115), { free: true, up: [0, 1, 0], n: 3 });
  for (const e of [-0.1, 0.165]) boss(g, F, { snap: (q) => q, normal: () => mul(d, e < 0 ? -1 : 1) }, madd(c, d, S(e)), S(0.0145));
  g.pop();
  return { K, B, C, st };
}

/** The laurel wreath: leaves that lie on the hair over the temples and, above them, points that stand up like a crown. */
function wreath(g, F, hd, near) {
  const n = near ? 14 : 8;
  for (let r = 0; r < (near ? 3 : 1); r++) for (let i = 0; i < n; i++) {
    const a = ((i + 0.5 * (r % 2)) / n) * TAU, x = Math.sin(a), z = Math.cos(a), t = (i * 7 + r) % 3, fr = Math.max(0, z);
    const l = [0.72, 0.6, 0.46][near ? r : 0] * (0.8 + 0.16 * t + 0.12 * fr), y0 = [0.62, 0.5, 0.34][r], k0 = 1.02 + 0.03 * r;
    const lean = near && r === 2 ? 0.35 * Math.sign(x || 1) : 0; // the lowest leaves sweep back along the temples
    const at = (k, y, dz = 0) => hd.at(x * 0.76 * k, y, z * 0.92 * k - 0.06 - dz);
    lockMesh(g, F, [at(k0, y0), at(k0 + 0.13, y0 + l * 0.35, 0.06 * Math.abs(lean)), at(k0 + 0.1, y0 + l * 0.72, 0.2 * Math.abs(lean)), at(k0 + 0.1 + 0.06 * r, y0 + l, 0.42 * Math.abs(lean))], (0.13 + 0.02 * t) * hd.hu, 0.05 * hd.hu, { up: hd.dir([x, 0.1, z]), ridges: 2, rows: 6, seg: 6, root: 0.4, full: 0.4, tip: 0.03 });
  }
}

/**
 * A row of lappets hanging from the points `T` (outer sides `N`), `l` long, `w` wide: they fall plumb and slide over what
 * lies under them, `o.lift` above it; `o.rings` crescents chased on each, `o.boss` a boss, `o.fringe` threads at the end, `o.dir` instead of plumb.
 */
function lappets(g, F, C, T, N, l, w, near, o = {}) {
  T.forEach((p, i) => {
    const m = 8, lift = o.lift || 0.01, d0 = o.dir ? o.dir[i] : [0, -1, 0];
    const pts = [p];
    let c = p;
    for (let q = 1; q <= m; q++) {
      const prev = c;
      c = madd(c, norm(madd(d0, N[i], 0.12)), l / m);
      for (let it = 0; it < 3; it++) {
        const v = C.at(c[0], c[1], c[2]);
        if (v < lift) c = madd(c, C.normal(c, 0.05), lift - v);
      }
      c = madd(prev, norm(sub(c, prev)), l / m);
      pts.push(c);
    }
    const nor = pts.map((q) => norm(add(C.normal(q, 0.05), mul(N[i], 0.5))));
    lockMesh(g, F, pts, w * 0.5, w * 0.12, { up: (e) => nor[Math.round(e * m)], ridges: 0, rows: near ? 6 : 3, seg: near ? 8 : 4, root: 0.92, full: 0.7, tip: 0.72 });
    if (!near) return;
    const fr = (q) => { const k = Math.min(m - 1, Math.floor(q * m)), e = q * m - k, t = norm(sub(pts[k + 1], pts[k])), B = nor[k]; return { p: madd(mix3(pts[k], pts[k + 1], e), B, w * 0.1), t, B, A: norm(cross(t, B)) }; };
    for (let k = 0; k < (o.rings || 0); k++) {
      const f = fr(0.34 + (0.56 * k) / Math.max(1, o.rings - 1)), arc = [];
      for (let j = 0; j <= 5; j++) { const a = (j / 5) * Math.PI; arc.push(madd(madd(f.p, f.A, Math.cos(a) * w * 0.34), f.t, (Math.sin(a) * 0.36 - 0.2) * w)); }
      strap(g, F, null, arc, w * 0.12, w * 0.09, { free: true, up: f.B, n: 5 });
    }
    if (o.boss) { const f = fr(0.72); boss(g, F, { snap: (e) => e, normal: () => f.B }, f.p, w * 0.26); }
    if (o.fringe) {
      const f = fr(0.98), n = 3, len = o.fringe * w;
      // twisted bullion at the end of the lappet and one longer strand beside it
      for (let k = 0; k <= n; k++) {
        const side = k === n, e = side ? madd(fr(0.6).p, f.A, w * 0.62) : madd(madd(f.p, f.A, (k - 1) * w * 0.28), f.B, -w * 0.08), ln = side ? len * 1.1 + l * 0.38 : len, path = [];
        for (let q = 0; q <= 4; q++) { let c = madd(e, f.t, (ln * q) / 4); const v = C.at(...c); if (v < lift * 0.7) c = madd(c, C.normal(c, 0.05), lift * 0.7 - v); path.push(c); }
        lockMesh(g, F, path, w * 0.13, w * 0.12, { up: f.B, rows: side ? 7 : 5, seg: 5, ridges: 0, root: 0.8, full: 0.8, tip: 0.9 });
      }
    }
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
      [B.p(s * 0.02, 0.585, 0.08), at(L.hip, 0.11, 0.08, -0.03), at(L.knee, -0.08, 0.06, -0.04), at(L.knee, -0.02, 0.048, -0.045)],
      [B.p(s * 0.08, 0.585, 0.05), at(L.hip, 0.1, 0.07, 0.03), at(L.knee, -0.09, 0.056, 0.02), at(L.knee, -0.012, 0.042, 0.022)],
      [B.p(s * 0.105, 0.578, 0.0), at(L.hip, 0.08, 0.02, 0.078), at(L.knee, -0.09, 0.01, 0.06), at(L.knee, -0.018, -0.02, 0.05)],
      [B.p(s * 0.108, 0.565, -0.04), at(L.hip, 0.05, -0.05, 0.095), at(L.knee, -0.1, -0.05, 0.074), at(L.knee, -0.035, -0.08, 0.06)],
      [B.p(s * 0.1, 0.55, -0.08), at(L.hip, -0.01, -0.13, 0.1), at(L.knee, -0.13, -0.12, 0.085), at(L.knee, -0.11, -0.14, 0.075)],
    ];
    cloth(g, F, C, G, { n: near ? 13 : 5, depth: S(0.009), th: S(0.005), back: mix3(L.hip, L.knee, 0.55), seed: 7 + s, top: 0.6, wander: 0.5, born: 0.2, rows: near ? 14 : 5, cols: near ? 5 : 3, roll: 1.8, soft: 0.8, lean: 0.4, single: true });
    // the long lappets over it, spreading from the belt to the hem as the thigh spreads them
    const hem = [at(L.knee, -0.02, 0.05, -0.05), at(L.knee, -0.02, 0.04, 0.03), at(L.knee, -0.03, -0.03, 0.06), at(L.knee, -0.075, -0.09, 0.065), at(L.knee, -0.13, -0.16, 0.06), B.p(s * 0.13, 0.41, -0.12), B.p(s * 0.06, 0.46, -0.14)];
    const nl = near ? 9 : 5, T = [], N = [], D = [];
    for (let i = 0; i < nl; i++) {
      const e = (i + 0.5) / nl, a = mix(0.05, 2.8, e), q = e * (hem.length - 1), k = Math.min(hem.length - 2, Math.floor(q));
      T.push(B.p(s * 0.112 * Math.sin(a), 0.583 - 0.008 * e, 0.1 * Math.cos(a) - 0.004));
      N.push(norm([s * Math.sin(a), 0.2, Math.cos(a)]));
      D.push(norm(sub(mix3(hem[k], hem[k + 1], q - k), T[i])));
    }
    lappets(g, F, C, T, N, S(near ? 0.175 : 0.2), S(near ? 0.038 : 0.055), near, { lift: S(0.031), dir: D, rings: 5, fringe: 1.2 });
    // the lappets of the arms under the mantle
    const A = B.arm[s], ad = norm(sub(A.el, A.sh)), O = norm(cross(ad, [0, 0, s])), n2 = near ? 8 : 4, Ta = [], Da = [], Na = [];
    for (let i = 0; i < n2; i++) {
      const a = mix(-2.2, 2.2, i / (n2 - 1)), d = norm(add(mul(O, Math.cos(a)), mul(norm(cross(O, ad)), Math.sin(a))));
      Ta.push(madd(madd(A.sh, ad, S(0.025)), d, S(0.05)));
      Da.push(ad);
      Na.push(d);
    }
    lappets(g, F, C, Ta, Na, S(0.1), S(near ? 0.033 : 0.06), near, { lift: S(0.008), dir: Da, rings: 4, fringe: 0.9 });
  }
  /* the belt: a wreathed sash with knots like roses */
  const belt = [], rose = (p, r) => {
    const N = C.normal(p, 0.04), X = norm(cross([0, 1, 0], N)), Y = cross(N, X), flat = { snap: (e) => e, normal: () => N };
    boss(g, F, flat, madd(p, N, r * 0.35), r * 0.5);
    for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU; boss(g, F, flat, madd(madd(p, X, Math.cos(a) * r * 0.72), Y, Math.sin(a) * r * 0.72), r * 0.42); }
  };
  for (let i = 0; i <= 18; i++) { const a = (i / 18) * TAU; belt.push(C.snap(B.p(0.112 * Math.sin(a), 0.59 + 0.004 * Math.sin(a * 5), 0.094 * Math.cos(a)), S(0.004), 3)); }
  lockMesh(g, F, belt, S(0.0165), S(0.011), { up: (e) => C.normal(belt[Math.round(e * 18)], 0.05), ridges: 4, cut: 0.5, root: 1, full: 0.5, tip: 1, rows: near ? 40 : 12, seg: near ? 8 : 4 });
  if (near) {
    for (const a of [-2.3, -1.55, -0.85, 0, 0.85, 1.55, 2.3]) rose(C.snap(B.p(0.112 * Math.sin(a), 0.588, 0.096 * Math.cos(a)), S(0.009), 3), S(0.018));
    /* the breast chased with scales, hung with lappets of its own */
    for (let r = 0; r < 4; r++) for (let i = 0; i < 7 - (r % 2); i++) {
      const x = (i - (6 - (r % 2)) / 2) * 0.0235, y = 0.752 - r * 0.0225, arc = [];
      for (let j = 0; j <= 6; j++) { const a = (j / 6) * Math.PI; arc.push(B.p(x + Math.cos(a) * 0.0118, y - Math.sin(a) * 0.0135, 0.1)); }
      strap(g, F, C, arc, S(0.0042), S(0.0035), { n: 7, off: S(0.0005) });
    }
    for (const s of [-1, 1]) strap(g, F, C, P([[s * 0.075, 0.82, 0.05], [s * 0.093, 0.77, 0.06], [s * 0.106, 0.715, 0.045], [s * 0.11, 0.67, 0.0]]), S(0.013), S(0.006), { n: 14, groove: true });
    // the twisted chain round the neck
    for (let i = 0; i < 26; i++) { const a = (i / 26) * TAU, p = B.p(0.052 * Math.sin(a), 0.862 - 0.016 * Math.cos(a), 0.052 * Math.cos(a) - 0.004); boss(g, F, { snap: (e) => e, normal: () => norm(sub(p, B.p(0, 0.85, 0))) }, p, S(0.0085)); }
  }
  /* the mantle: a cape of folds from the clasp on the breast round both shoulders ... */
  const at = (x, y, z) => B.p(x, y, z), col = [], m = near ? 15 : 7;
  for (let i = 0; i < m; i++) {
    const a = mix(0.12, TAU - 0.12, i / (m - 1)), x = Math.sin(a), z = Math.cos(a), f = smooth(0.35, 1, z), sd = Math.abs(x);
    const rx = mix(0.166, 0.05, f), hem = mix(0.762 - 0.02 * sd, 0.772, f);
    col.push([
      at(0.05 * x, 0.86 - 0.02 * z, 0.05 * z - 0.006),
      at(mix(0.105, 0.075, f) * x, 0.84 - 0.03 * z + 0.006 * sd, 0.08 * z - 0.006),
      at(mix(0.148, 0.07, f) * x, 0.812 - 0.018 * z, 0.103 * z - 0.01),
      at(rx * x, hem, mix(0.118, 0.106, f) * z - 0.014),
    ]);
  }
  cloth(g, F, C, col, { n: near ? 12 : 6, depth: S(0.009), th: S(0.006), back: B.p(0, 0.76, 0), seed: 13, top: 0.5, wander: 0.8, born: 0.3, rows: near ? 11 : 4, cols: near ? 5 : 3, lean: 0.8, roll: 1.9, zig: 0.05, out: S(0.006) });
  // ... rolled in thick folds that run together at the clasp
  for (const s of [-1, 1]) for (const [y0, x1, y1, z1, w, ph] of near ? [[0.799, 0.082, 0.858, 0.055, 0.011, 0], [0.793, 0.118, 0.846, 0.058, 0.0125, 1], [0.786, 0.146, 0.822, 0.056, 0.013, 2], [0.78, 0.162, 0.79, 0.046, 0.0125, 3], [0.774, 0.168, 0.762, 0.04, 0.009, 4]] : [[0.79, 0.146, 0.83, 0.055, 0.024, 0]]) {
    const p = [[0.006, y0, 0.114], [0.4 * x1, mix(y0, y1, 0.3), 0.118], [0.76 * x1, mix(y0, y1, 0.8), z1 + 0.036], [x1, y1, 0.012], [0.92 * x1, y1 + 0.002, -0.05], [0.6 * x1, y1 + 0.008, -0.092], [0.25 * x1, y1 + 0.012, -0.1]].map(([a, b, c]) => C.snap(at(s * a, b, c), S(0.0165), 3));
    lockMesh(g, F, p, S(w), S(0.0115), { up: (e) => C.normal(p[Math.round(e * 6)], 0.07), ridges: 1, cut: 0.2, root: 0.5, full: 0.5, tip: 0.5, ph, rows: near ? 20 : 6, seg: near ? 9 : 4 });
  }
  if (near) {
    const q = at(0, 0.787, 0.116);
    rose(q, S(0.021));
    for (const [x, l] of [[-0.012, 0.03], [0, 0.042], [0.012, 0.03]]) tassel(g, F, add(q, B.d([S(x), -S(0.012), S(0.004)])), S(l), S(0.0065));
  }
  // down the back to the saddle; behind the left shoulder the wind has gathered it into a swelling bunch
  const G = [
    [at(0.13, 0.83, -0.015), at(0.142, 0.75, -0.045), at(0.138, 0.67, -0.055), at(0.135, 0.59, -0.065), K.surface(6.9, 48, 0.05), K.surface(6.5, 60, 0.04)],
    [at(0.085, 0.85, -0.06), at(0.105, 0.765, -0.125), at(0.105, 0.67, -0.16), at(0.11, 0.58, -0.15), K.surface(6.0, 28, 0.06), K.surface(5.3, 38, 0.05)],
    [at(0.025, 0.86, -0.066), at(0.03, 0.775, -0.135), at(0.03, 0.67, -0.17), at(0.03, 0.58, -0.165), K.surface(5.6, 6, 0.06), K.surface(4.8, 6, 0.05)],
    [at(-0.05, 0.856, -0.066), at(-0.07, 0.77, -0.13), at(-0.075, 0.67, -0.16), at(-0.08, 0.58, -0.155), K.surface(5.8, -20, 0.06), K.surface(5.1, -26, 0.05)],
    [at(-0.11, 0.84, -0.045), at(-0.135, 0.76, -0.095), at(-0.14, 0.665, -0.12), at(-0.135, 0.58, -0.115), K.surface(6.3, -42, 0.06), K.surface(5.8, -54, 0.05)],
    [at(-0.135, 0.83, -0.015), at(-0.145, 0.745, -0.04), at(-0.14, 0.66, -0.045), at(-0.135, 0.59, -0.055), K.surface(7.1, -52, 0.05), K.surface(6.8, -64, 0.04)],
  ];
  cloth(g, F, C, G, { n: near ? 15 : 6, depth: S(0.026), th: S(0.006), back: B.p(0, 0.62, 0.05), seed: 23, top: 0.4, wander: 1.4, born: 0.3, rows: near ? 24 : 7, cols: near ? 6 : 3, lean: 0.9, soft: 0.7, roll: 1.6, zig: 0.05 });
  for (const [dx, dz, k, w, ph] of near ? [[0.01, -0.03, 1, 0.046, 0.3], [0.05, -0.015, 0.8, 0.036, 1.4], [-0.035, -0.02, 0.84, 0.038, 2.3]] : [[0.01, -0.03, 1, 0.06, 0]]) {
    const p = [[0.085, 0.8, -0.08], [0.09, 0.8 + 0.022 * k, -0.08 - 0.07 * k], [0.09, 0.8 + 0.005 * k, -0.08 - 0.13 * k], [0.08, 0.735, -0.08 - 0.115 * k], [0.065, 0.665, -0.145], [0.055, 0.6, -0.16]].map(([a, b, c]) => at(a + dx, b, c + dz));
    lockMesh(g, F, p, S(w), S(0.034), { up: (e) => B.d(e < 0.25 ? [0.2, 1, 0] : [0.2, 0.3, -1]), ridges: 4, cut: 0.6, root: 0.5, full: 0.4, tip: 0.35, ph, rows: near ? 18 : 6, seg: near ? 14 : 6 });
  }
}

/** The bridle: beads along the cheek straps, roses at the brow, volutes for cheeks of the bit, one broad rein. */
function harness(g, F, C, K, hand) {
  const L = K.headLen, P = (l, d, x) => K.headPoint(l, d, x);
  bridleOf(g, F, C, K, hand, { nose: true, stud: false, sag: 0.02, w: 0.034, rein: 0.06, smooth: true });
  for (const s of [-1, 1]) {
    const run = (pts, n, r) => { for (let i = 0; i <= n; i++) { const q = (i / n) * (pts.length - 1), k = Math.min(pts.length - 2, Math.floor(q)); boss(g, F, C, mix3(pts[k], pts[k + 1], q - k), (r + 0.006 * (i % 2)) * L); } };
    run([P(0.06, 0.1, s * 0.17), P(0.25, 0.03, s * 0.18), P(0.5, 0.0, s * 0.15), P(0.72, -0.02, s * 0.115), P(0.82, -0.04, s * 0.115)], 15, 0.019);
    run([P(0.09, 0.02, s * 0.175), P(0.13, -0.1, s * 0.18), P(0.2, -0.28, s * 0.12)], 7, 0.018);
    boss(g, F, C, P(0.08, 0.09, s * 0.175), 0.05 * L);
    // the S of the bit
    const c = P(0.86, -0.05, s * 0.135), v = [];
    for (let i = 0; i <= 18; i++) {
      const e = i / 18, a = 2.2 + e * 7.4, r0 = 0.075 * (1 - 0.72 * e);
      v.push(add(madd(madd(c, K.headDir, (0.05 + Math.cos(a) * r0) * L), K.headUp, (-0.13 + Math.sin(a) * r0) * L), [0, 0, 0]));
    }
    strap(g, F, null, [madd(c, K.headUp, 0.05 * L), c, ...v], 0.026 * L, 0.018 * L, { free: true, up: K.headSide, n: 30 });
  }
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
      if (near || i % 2 === 0) tassel(g, F, add(p, [s * 0.02, 0, 0]), (big ? 0.13 : 0.115) * h, (big ? 0.026 : 0.022) * h);
      if (near) boss(g, F, C, p, 0.019 * h);
      if (near && i + 1 < us.length) {
        const q = K.surface(us[i + 1], s * (low(i + 1) - 2), 0.04), m = K.surface((us[i] + us[i + 1]) / 2, s * (Math.max(low(i), low(i + 1)) + 6), 0.03);
        lockMesh(g, F, [p, mix3(p, m, 0.7), m, mix3(q, m, 0.7), q], 0.022 * h, 0.013 * h, { up: [s, 0, 0], ridges: 3, root: 0.5, full: 0.5, tip: 0.5, rows: 8 });
      }
    }
    // the corners of the cloth: a cord of three tassels
    if (near) for (const [u, k] of [[10.5, 0], [5.2, 1]]) for (let j = 0; j < 3; j++) {
      const p = K.surface(u + (k ? -0.12 : 0.12), s * (48 + 17 * j), 0.05);
      boss(g, F, C, p, 0.02 * h);
      tassel(g, F, p, 0.1 * h, 0.02 * h);
    }
  }
  // the breast strap: a chain of beads hung with little leaves, a lion's mask in the middle
  const bp = [], ang = [[10.6, -70], [11.6, -90], [12.5, -112], [13.0, -142], [13.15, 180], [13.0, 142], [12.5, 112], [11.6, 90], [10.6, 70]];
  for (const [u, a] of ang) bp.push(K.surface(u, a, 0.012));
  const pts = strap(g, F, C, bp, 0.034 * h, 0.009 * h, { groove: near, n: near ? 54 : 14 });
  if (near) {
    const last = pts.length - 1, mid = last / 2;
    pts.forEach((p, i) => {
      if (i < 1 || i > last - 1) return;
      const N = C.normal(p, 0.03);
      if (i % 2) boss(g, F, C, p, 0.0125 * h);
      if (i % 3 === 0 && Math.abs(i - mid) > 2) {
        const q = C.snap(add(p, [0, -0.02 * h, 0]), 0.008 * h, 3), l = (i % 6 === 0 ? 0.06 : 0.04) * h;
        lockMesh(g, F, [q, C.snap(add(q, [0, -l * 0.5, 0]), 0.01 * h, 3), C.snap(add(q, [0, -l, 0]), 0.012 * h, 3)], 0.0125 * h, 0.007 * h, { up: N, ridges: 2, rows: 5, seg: 6, root: 0.3, full: 0.55, tip: 0.1 });
        boss(g, F, C, C.snap(add(q, [0, -l * 1.12, 0]), 0.004 * h, 3), 0.008 * h);
      }
    });
    const M = C.snap(pts[Math.round(mid)], 0.008 * h, 3), N = C.normal(M, 0.04), flat = { snap: (e) => e, normal: () => N }, X = norm(cross([0, 1, 0], N)), Y = cross(N, X);
    boss(g, F, flat, M, 0.04 * h);
    for (let k = 0; k < 12; k++) { const a = (k / 12) * TAU; boss(g, F, flat, add(M, add(mul(X, Math.cos(a) * 0.045 * h), mul(Y, Math.sin(a) * 0.056 * h))), (k % 3 ? 0.011 : 0.016) * h); }
    for (const x of [-1, 1]) boss(g, F, flat, madd(madd(madd(M, X, x * 0.014 * h), Y, 0.012 * h), N, 0.034 * h), 0.0075 * h);
    boss(g, F, flat, madd(madd(M, Y, -0.012 * h), N, 0.036 * h), 0.012 * h);
  }
  const gi = [];
  for (let i = 0; i <= 10; i++) gi.push(K.surface(9.2, mix(84, 276, i / 10), 0.01));
  strap(g, F, C, gi, 0.03 * h, 0.006 * h, { groove: near, n: near ? 24 : 8 });
}
export { ell };
