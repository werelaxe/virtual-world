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
import { chainAt } from '../../../src/world/landmark/kit/figure/mesh.js';
import { tube, loft, cone, ell, add, sub, mul, madd, cross, norm, smooth, mix } from '../lib/clay.js';
import { sculptHorse, horseEyes, maneOf, forelockOf, tailCore, tailOf } from '../lib/horse.js';
import { seatRider, torsoOf, armOf, legOf, footOf, wrinkles, drawHead, handOf, curlsOf, gripOf } from '../lib/rider.js';
import { cloth, strap, lockMesh, finishOf } from '../lib/dress.js';
import { bridleOf, tassel, boss } from '../lib/tack.js';

/** Withers of the horse, height of the standing rider (metres). */
export const HORSE = 2.72, PETER = 3.55;
/** The long back of the baroque stallion: the whole group is drawn out along the horse. */
const LONG = 1.07;
const TAU = Math.PI * 2;
const mix3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

export const cast = { cell: 0.0075, edge: 0.011, stretch: [1, 1, LONG] };

/** The clay; y = 0 the top of the bronze plinth, +z the way the horse walks. */
export function model(C) {
  const h = HORSE, H = PETER, S = (v) => v * H;
  // the outline of the original, read off the side photograph: the croup slopes, the breast is full, the neck stands up out of it
  // plumb and thick as a tree, its crest high above the ribs (h; `v` 0 = top line, 1 = under line)
  const TOP = [[0, -0.065, 0.035], [3, -0.06, 0.01], [6, -0.02, 0], [13, 0.01, 0], [15, 0.075, -0.01], [16, 0.115, 0], [17, 0.105, 0.02], [18, 0.08, 0.05], [19, 0.05, 0.03]];
  const LOW = [[0, -0.03, 0.035], [3, 0, 0], [10, 0, 0], [12, -0.018, 0.02], [13, -0.03, 0.038], [14, 0.015, 0.02], [15, 0.026, -0.034], [16, 0.024, -0.075], [17, 0.02, -0.1], [18, 0.01, -0.09], [19, 0, -0.07]];
  const read = (T, u) => { let i = 0; while (i < T.length - 2 && T[i + 1][0] < u) i++; const t = smooth(T[i][0], T[i + 1][0], u); return [mix(T[i][1], T[i + 1][1], t), mix(T[i][2], T[i + 1][2], t)]; };
  const K = sculptHorse(C, {
    h, fine: 1, meshEyes: true, mouth: 0.35, ears: -0.72, earLen: 1.25, flare: 0.9, ribs: 0, veins: true, stallion: true, cable: false,
    build: { base: 'parade', neckThick: 1.34, crest: 0.06, neckLen: 1.09, barrel: 1.1, belly: 0.012, chest: 1.12, quarters: 1.1, muscle: 1.25, bone: 1.06, head: 0.9, feather: 0.1 },
    pose: { base: 'walk', neck: 20, arch: 7, turn: -4, head: 18, FL: { z: 0.435 }, FR: [84, 5, -40], HR: { z: -0.5 }, HL: { z: -0.1, tilt: 50, toe: 6 } },
    slide: { FL: 0.14, FR: 0.125 }, long: { FR: 1.12 }, pastern: { HR: 18, FL: 14 },
    warp(u, v) { const a = read(TOP, u), b = read(LOW, u); return [mix(a[0], b[0], v), mix(a[1], b[1], v)]; },
  });

  /* the tail: a thick rope falling close behind the thighs to the ground */
  const T0 = K.surface(1.6, 0, -0.03), T1 = K.surface(0.7, 0, 0.0);
  const line = [T0, T1, [0, 2.36, -1.4], [0.01, 2.05, -1.53], [0.03, 1.62, -1.58], [0.02, 1.15, -1.65], [0, 0.6, -1.75], [0.02, 0.1, -1.78]], tail = [];
  for (let i = 0; i <= 24; i++) { const e = i / 24, p = chainAt(line, e * (line.length - 1)).p, w = smooth(0.18, 0.4, e); tail.push(add(p, [0.045 * w * Math.sin(e * 21 + 1), 0, 0.045 * w * Math.sin(e * 24)])); } // it falls in waves
  const tw = (t) => 0.05 + 0.028 * smooth(0.02, 0.35, t) - 0.012 * smooth(0.85, 1, t);
  tailCore(C, K, tail, { w: tw, flat: 0.95, up: [1, 0, 0], core: 0.85, taper: 0.5 });

  const B = seatRider(C, K, {
    H, build: { type: 'heroic', brawn: 1.1, sh: 1 }, up: -0.018, fwd: -0.096, slope: 0.017,
    pose: { armR: { to: [-0.12, 0.675, 0.215], pole: [-0.95, -0.5, -0.5] }, armL: { to: [0.07, 0.63, 0.16], pole: [0.95, -0.4, -0.4] }, look: -7, bow: -3, lean: -2, twist: -3 },
    handR: 'hold', handL: 'fist',
    legR: { a: 62, b: 6, toe: 12, out: 30, gap: 0.012, spread: 24, in: -12 }, legL: { a: 60, b: 4, toe: 14, out: 30, gap: 0.012, spread: 24, in: -12 },
  });
  {
    // the saddle and the cloth in the clay, so that all that lies on it is lifted
    const a = K.surface(9.9, 0, 0.0), b = K.surface(8.4, 0, 0.0), c = K.surface(6.6, 0, 0.0);
    C.add(tube([a, b, c], [[0.11 * h, 0.03 * h], [0.115 * h, 0.018 * h], [0.11 * h, 0.034 * h]], { up: [0, 1, 0.2] }), 0.02 * h);
  }

  /* the body in the chased cuirass */
  torsoOf(C, B, { t: 0.006, traps: 0.3 });
  torsoOf(C, B, { t: (y) => 0.015 - 0.005 * smooth(0.77, 0.83, y), from: 0.575, to: 0.822, k: 0.001, w: 1.05 });
  {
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
    for (const [d, r, w] of [[0.121, 0.039, 0.0085], [0.138, 0.0385, 0.007]]) {
      const ring = [];
      for (let i = 0; i <= 14; i++) { const a = (i / 14) * TAU, X = norm(cross(sh, fr)); ring.push(add(madd(L.knee, sh, S(d + 0.005 * Math.sin(a * 4 + d * 300))), add(mul(X, Math.sin(a) * S(r)), mul(fr, Math.cos(a) * S(r * 1.12))))); }
      C.add(tube(ring, S(w), { sub: 1 }), S(0.004));
    }
    const mk = madd(madd(L.knee, sh, S(0.13)), fr, S(0.043));
    C.bump(mk, [S(0.019), S(0.024), S(0.02)], S(0.012));
    wrinkles(C, madd(A.sh, norm(sub(A.el, A.sh)), S(0.09)), madd(A.el, A.fo, -S(0.005)), () => S(0.038), 4, S(0.004), { seed: 13 + s, slant: 0.7 });
    wrinkles(C, madd(L.ankle, sh, -S(0.075)), madd(L.ankle, sh, -S(0.004)), () => S(0.029), 5, S(0.005), { seed: 3 + s, slant: 0.4 });
  }

  // what fills the bunch of the mantle behind the left shoulder
  C.add(ell(B.p(0.09, 0.77, -0.1), [S(0.035), S(0.045), S(0.035)]), S(0.02));

  // the right hand lies round the baton, held level toward the horse's head; the left has the rein
  const batonDir = norm(B.d([0.12, 0.05, 1])), R = handOf(C, B, -1, { bar: { axis: batonDir, r: S(0.0115) } }), L = handOf(C, B, 1, { bar: { axis: B.d([0.1, 1, 0.2]), r: S(0.006) } });
  return { K, B, C, tail, tw, R, batonDir, fine: [{ c: K.headPoint(0.45, -0.02, 0), r: K.headLen * 0.72 }, R.ball, L.ball, { c: B.p(0, 0.945, 0.01), r: S(0.1) }] };
}

/** The mane and the tail, the housings, the dress, the harness, the head. */
export function trim(g, { K, B, C, tail, tw, R, batonDir }) {
  const S = (v) => v * B.H;
  const F = finishOf(g, 4);
  horseEyes(g, F, K);
  /* the mane: thick strands that roll back along the crest towards the rider, wave behind wave, all in step, and stand up off it; on
     the off side three bunches break out of them and hang down in wriggling points */
  const roll = (o) => maneOf(g, F, C, K, {
    side: -1, th: 0.017, cling: 0.35, tip: 0.3, full: 0.45, root: 0.6, ridges: 3, cut: 0.55, follow: true, ...o,
    fall: (t, i, rnd) => {
      const l = o.l * (0.8 + 0.4 * rnd()), a = [], j = 0.9 * rnd(), am = 0.8 + 0.5 * rnd();
      for (let q = 0; q <= 30; q++) {
        const e = q / 30, s = t * 1.45 - l * e, w = am * smooth(0, 0.15, e), ph = s * 66 + j + o.ph; // (the wave belongs to the place on the crest)
        a.push([o.out * (0.4 + 0.6 * e) + 0.012 * w * Math.sin(ph + 1.2), o.up * smooth(0, 0.16, e) * (1 - 0.45 * e) + 0.0155 * w * Math.sin(ph), -l * e + 0.007 * w * Math.cos(ph)]);
      }
      return a;
    },
  });
  roll({ n: 13, seed: 11, t0: 0.5, t1: 0.93, l: 0.27, up: 0.008, out: 0.056, spread: 0.012, w: 0.019, ph: 1.6 });
  roll({ n: 14, seed: 17, t0: 0.5, t1: 0.93, l: 0.25, up: 0.03, out: 0.03, spread: 0.01, w: 0.021, ph: 0.9 });
  roll({ n: 14, seed: 31, t0: 0.48, t1: 0.92, l: 0.23, up: 0.046, out: 0.004, spread: 0.004, w: 0.022, ph: 0 });
  roll({ n: 14, seed: 5, side: 1, t0: 0.48, t1: 0.93, l: 0.24, up: 0.03, out: 0.026, spread: 0.01, w: 0.021, ph: 0.7 });
  roll({ n: 12, seed: 7, side: 1, t0: 0.5, t1: 0.93, l: 0.25, up: 0.008, out: 0.05, spread: 0.012, w: 0.018, ph: 1.4 });
  // the bunches: `[where, how many, how long]`
  for (const [t, n, l, s] of [[0.52, 7, 0.17, -1], [0.7, 9, 0.24, -1], [0.85, 6, 0.13, -1], [0.62, 6, 0.13, 1], [0.86, 6, 0.12, 1]]) maneOf(g, F, C, K, {
    side: s, n, seed: 40 + n, t0: t - 0.045, t1: t + 0.045, spread: 0.02, w: 0.0165, th: 0.0135, cling: 0.4, tip: 0.06, full: 0.35, root: 0.7, ridges: 2, cut: 0.5, len: l, shape: () => 1, drop: 1,
    fall: (tt, i, rnd, ln) => {
      const a = [], ph = rnd() * 0.7, fan = (tt - t) / 0.045;
      for (let q = 0; q <= 20; q++) { const e = q / 20, w = smooth(0.1, 0.4, e); a.push([0.045 * Math.sin(Math.min(1, e * 2.4) * 1.57) + 0.005 * Math.sin(e * 24 + ph), 0.035 * Math.sin(Math.min(1, e * 1.6) * Math.PI), 0.03 * fan * e + 0.013 * w * Math.sin(e * 24 + ph)]); }
      return a;
    },
  });
  forelockOf(g, F, C, K, { n: 7, len: 0.24, seed: 3, sweep: 0.03, lift: 0.05 });
  tailOf(g, F, C, K, tail, { seed: 4, w: tw, flat: 1, up: [1, 0, 0], n: 40, lw: 0.38, twist: 0.05, wave: 0.018, sync: 0.75, freq: 24, splay: 0.02, over: 0.01 });

  housings(g, F, C, K, B);
  dress(g, F, C, K, B);
  harness(g, F, C, K, madd(B.arm[1].hand, [0, 1, 0], 0.02));

  /* the head: the wig of long curls, the wreath of standing leaves */
  const hd = drawHead(g, B, {
    size: 0.94, hair: { style: 'curls', T: 0.07, G: 0.04, line: 'male', falls: 0 }, moustache: true, seed: 17,
    face: { type: 'portrait', cheeks: 1.25, noseProj: 0.85, noseDip: 0.2, noseTip: 1.15, brow: 1.1, chin: 0.9, jawW: 1.2, eyeW: 1.1, eyeOpen: 1.1, lips: 1.05, cheekbone: 1.0 },
  });
  curlsOf(g, F, hd, { n: 16, rows: 4, from: 52, len: 1.18, w: 0.15, out: 0.14, y: 0.1, curl: 0.17, seed: 9, tuck: 0.03, tip: 0.5 });
  wreath(g, F, hd);
  // the baton
  const c = R ? R.c : gripOf(B, -1), d = batonDir;
  strap(g, F, null, [madd(c, d, -S(0.1)), c, madd(c, d, S(0.17))], S(0.023), S(0.0115), { free: true, up: [0, 1, 0], n: 3 });
  for (const e of [-0.1, 0.165]) boss(g, F, { snap: (q) => q, normal: () => mul(d, e < 0 ? -1 : 1) }, madd(c, d, S(e)), S(0.0145));
}

/** The laurel wreath: leaves that lie on the hair over the temples and, above them, points that stand up like a crown. */
function wreath(g, F, hd) {
  const n = 14;
  for (let r = 0; r < (3); r++) for (let i = 0; i < n; i++) {
    const a = ((i + 0.5 * (r % 2)) / n) * TAU, x = Math.sin(a), z = Math.cos(a), t = (i * 7 + r) % 3, fr = Math.max(0, z);
    const l = [0.52, 0.45, 0.42][r] * (0.8 + 0.16 * t + 0.12 * fr), y0 = [0.62, 0.5, 0.34][r], k0 = 1.02 + 0.03 * r;
    const lean = r === 2 ? 0.35 * Math.sign(x || 1) : 0; // the lowest leaves sweep back along the temples
    const at = (k, y, dz = 0) => hd.at(x * 0.76 * k, y, z * 0.92 * k - 0.06 - dz);
    lockMesh(g, F, [at(k0, y0), at(k0 + 0.13, y0 + l * 0.35, 0.06 * Math.abs(lean)), at(k0 + 0.1, y0 + l * 0.72, 0.2 * Math.abs(lean)), at(k0 + 0.1 + 0.06 * r, y0 + l, 0.42 * Math.abs(lean))], (0.11 + 0.02 * t) * hd.hu, 0.05 * hd.hu, { up: hd.dir([x, 0.1, z]), ridges: 2, root: 0.4, full: 0.4, tip: 0.03, pn: 3 });
  }
}

/**
 * A row of lappets hanging from the points `T` (outer sides `N`), `l0` long (one length or one for each), `w` wide: they fall plumb and slide over what
 * lies under them, `o.lift` above it; `o.rings` crescents chased on each, `o.boss` a boss, `o.fringe` threads at the end, `o.dir` instead of plumb, `o.fall` how they bend down again at the end.
 */
function lappets(g, F, C, T, N, l0, w, o = {}) {
  T.forEach((p, i) => {
    const l = Array.isArray(l0) ? l0[i] : l0, m = 8, lift = o.lift || 0.01, d0 = o.dir ? o.dir[i] : [0, -1, 0];
    const pts = [p];
    let c = p;
    for (let q = 1; q <= m; q++) {
      const prev = c;
      c = madd(c, norm(madd(madd(d0, N[i], o.out === undefined ? 0.12 : o.out), [0, -1, 0], (o.fall || 0) * (q / m))), l / m);
      for (let it = 0; it < 3; it++) {
        const v = C.at(c[0], c[1], c[2]);
        if (v < lift) c = madd(c, C.normal(c, 0.05), lift - v);
      }
      c = madd(prev, norm(sub(c, prev)), l / m);
      pts.push(c);
    }
    const nor = pts.map((q) => norm(add(C.normal(q, 0.05), mul(N[i], 0.5))));
    lockMesh(g, F, pts, w * 0.5, w * 0.12, { up: (e) => nor[Math.round(e * m)], ridges: 0, root: 0.92, full: 0.7, tip: 0.72 });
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
        lockMesh(g, F, path, w * 0.13, w * 0.12, { up: f.B, rows: side ? 7 : 5, ridges: 0, root: 0.8, full: 0.8, tip: 0.9 });
      }
    }
  });
}

/** The tunic, the lappets of the cuirass and of the arms, the belt, the ornament of the breast, the mantle. */
function dress(g, F, C, K, B) {
  const H = B.H, S = (v) => v * H, P = (L) => L.map((q) => B.p(...q));
  for (const s of [-1, 1]) {
    const L = B.leg[s], th = norm(sub(L.knee, L.hip)), side = [s, 0, 0], up = norm(cross(cross(th, [0, 1, 0]), th));
    const at = (o0, a, b, c) => madd(madd(madd(o0, th, S(a)), up, S(b)), side, S(c));
    // the tunic to the knee in small pleats
    // the hem lies level with the knee, from before it to a hand behind the thigh
    const W = (x, y, z) => add(L.knee, [S(s * x), S(y), S(z)]);
    const G = [
      [B.p(s * 0.02, 0.585, 0.08), at(L.hip, 0.11, 0.082, -0.03), at(L.knee, -0.06, 0.058, -0.045), W(-0.045, 0.052, 0.012), W(-0.045, 0.02, 0.036)],
      [B.p(s * 0.08, 0.585, 0.05), at(L.hip, 0.1, 0.072, 0.03), at(L.knee, -0.07, 0.056, 0.02), W(0.012, 0.046, 0.02), W(0.014, 0.004, 0.046)],
      [B.p(s * 0.105, 0.578, 0.0), at(L.hip, 0.08, 0.025, 0.078), at(L.knee, -0.09, 0.02, 0.064), W(0.045, 0.02, -0.012), W(0.046, -0.022, 0.006)],
      [B.p(s * 0.108, 0.565, -0.04), at(L.hip, 0.05, -0.04, 0.095), at(L.knee, -0.1, -0.03, 0.07), W(0.044, -0.014, -0.075), W(0.038, -0.056, -0.07)],
      [B.p(s * 0.1, 0.55, -0.08), at(L.hip, -0.01, -0.12, 0.1), at(L.knee, -0.16, -0.1, 0.07), W(0.036, -0.012, -0.17), W(0.028, -0.058, -0.172)],
    ];
    cloth(g, F, C, G, { n: 15, depth: S(0.0095), th: S(0.005), back: mix3(L.hip, L.knee, 0.55), seed: 7 + s, top: 0.6, wander: 0.4, born: 0.2, roll: 1.8, soft: 0.8, lean: 0.4 });
    // the long lappets over it, spreading from the belt to the hem as the thigh spreads them
    const hem = [W(-0.055, 0.075, 0.01), W(-0.005, 0.07, 0.02), W(0.045, 0.04, -0.005), W(0.06, 0.01, -0.06), W(0.06, 0, -0.125), W(0.05, 0.0, -0.19)];
    const nl = 8, T = [], N = [], D = [], lg = [];
    for (let i = 0; i < nl; i++) {
      const e = (i + 0.5) / nl, a = mix(0.05, 2.5, e), q = e * (hem.length - 1), k = Math.min(hem.length - 2, Math.floor(q));
      T.push(B.p(s * 0.112 * Math.sin(a), 0.583 - 0.008 * e, 0.1 * Math.cos(a) - 0.004));
      N.push(norm([s * Math.sin(a), 0.2, Math.cos(a)]));
      const down = sub(mix3(hem[k], hem[k + 1], q - k), T[i]);
      D.push(norm(down));
      lg.push(Math.hypot(...down) * 0.93);
    }
    lappets(g, F, C, T, N, lg, S(0.036), { lift: S(0.03), dir: D, rings: 6, fringe: 0.9, out: 0.05, fall: 0.2 });
    // the lappets of the arms under the mantle
    const A = B.arm[s], ad = norm(sub(A.el, A.sh)), O = norm(cross(ad, [0, 0, s])), n2 = 8, Ta = [], Da = [], Na = [];
    for (let i = 0; i < n2; i++) {
      const a = mix(-2.2, 2.2, i / (n2 - 1)), d = norm(add(mul(O, Math.cos(a)), mul(norm(cross(O, ad)), Math.sin(a))));
      Ta.push(madd(madd(A.sh, ad, S(0.025)), d, S(0.05)));
      Da.push(ad);
      Na.push(d);
    }
    lappets(g, F, C, Ta, Na, S(0.1), S(0.033), { lift: S(0.008), dir: Da, rings: 4, fringe: 0.9 });
  }
  /* the belt: a wreathed sash with knots like roses */
  const belt = [], rose = (p, r) => {
    const N = C.normal(p, 0.04), X = norm(cross([0, 1, 0], N)), Y = cross(N, X), flat = { snap: (e) => e, normal: () => N };
    boss(g, F, flat, madd(p, N, r * 0.35), r * 0.5);
    for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU; boss(g, F, flat, madd(madd(p, X, Math.cos(a) * r * 0.72), Y, Math.sin(a) * r * 0.72), r * 0.42); }
  };
  for (let i = 0; i <= 18; i++) { const a = (i / 18) * TAU; belt.push(C.snap(B.p(0.112 * Math.sin(a), 0.59 + 0.004 * Math.sin(a * 5), 0.094 * Math.cos(a)), S(0.004), 3)); }
  lockMesh(g, F, belt, S(0.0165), S(0.011), { up: (e) => C.normal(belt[Math.round(e * 18)], 0.05), ridges: 4, cut: 0.5, root: 1, full: 0.5, tip: 1 });
  {
    for (const a of [-2.3, -1.55, -0.85, 0, 0.85, 1.55, 2.3]) rose(C.snap(B.p(0.112 * Math.sin(a), 0.588, 0.096 * Math.cos(a)), S(0.009), 3), S(0.018));
    /* the breast chased with scales, hung with lappets of its own */
    for (let r = 0; r < 4; r++) for (let i = 0; i < 7 - (r % 2); i++) {
      const x = (i - (6 - (r % 2)) / 2) * 0.0235, y = 0.752 - r * 0.0225, arc = [];
      for (let j = 0; j <= 6; j++) { const a = (j / 6) * Math.PI; arc.push(B.p(x + Math.cos(a) * 0.0118, y - Math.sin(a) * 0.0135, 0.1)); }
      strap(g, F, C, arc, S(0.0042), S(0.0035), { n: 7, off: S(0.0005) });
    }
    for (const s of [-1, 1]) strap(g, F, C, P([[s * 0.075, 0.82, 0.05], [s * 0.093, 0.77, 0.06], [s * 0.106, 0.715, 0.045], [s * 0.11, 0.67, 0.0]]), S(0.013), S(0.006), { n: 14, groove: true });
    // the twisted chain round the neck
    for (let i = 0; i < 26; i++) { const a = (i / 26) * TAU, p = B.p(0.047 * Math.sin(a), 0.853 - 0.016 * Math.cos(a), 0.047 * Math.cos(a) - 0.006); boss(g, F, { snap: (e) => e, normal: () => norm(sub(p, B.p(0, 0.84, 0))) }, p, S(0.0075)); }
  }
  /* the mantle: a short cape whose folds run from the clasp on the breast round either shoulder, flat on them, the neck free above it ... */
  const at = (x, y, z) => B.p(x, y, z);
  for (const s of [-1, 1]) {
    const col = [
      [[0.004, 0.806, 0.096], [0.036, 0.83, 0.064], [0.06, 0.845, 0.008], [0.046, 0.85, -0.04], [0.006, 0.852, -0.056]],
      [[0.004, 0.8, 0.102], [0.056, 0.817, 0.078], [0.098, 0.829, 0.012], [0.078, 0.828, -0.058], [0.006, 0.83, -0.08]],
      [[0.004, 0.795, 0.106], [0.076, 0.797, 0.09], [0.137, 0.806, 0.014], [0.112, 0.8, -0.072], [0.006, 0.805, -0.1]],
      [[0.004, 0.79, 0.108], [0.09, 0.775, 0.098], [0.16, 0.774, 0.016], [0.132, 0.768, -0.08], [0.006, 0.78, -0.11]],
      [[0.004, 0.784, 0.108], [0.096, 0.754, 0.1], [0.166, 0.746, 0.016], [0.142, 0.738, -0.082], [0.006, 0.755, -0.115]],
    ].map((l) => l.map(([x, y, z]) => at(s * x, y, z)));
    cloth(g, F, C, col, { n: 9, depth: S(0.0135), th: S(0.0045), back: B.p(0, 0.74, 0), seed: 13 + s, top: 0.8, wander: 0.9, born: 0.25, lean: 1.1, soft: 0.8, roll: 1.5, out: S(0.002), keep: (v) => 0.5 * smooth(0.75, 1, v) });
  }
  {
    const q = at(0, 0.79, 0.114);
    rose(q, S(0.021));
    for (const [x, l] of [[-0.012, 0.03], [0, 0.042], [0.012, 0.03]]) tassel(g, F, add(q, B.d([S(x), -S(0.012), S(0.004)])), S(l), S(0.0065));
  }
  // down the back to the saddle; behind the left shoulder the wind has gathered it into a swelling bunch
  const G = [
    [at(0.1, 0.785, -0.02), at(0.135, 0.735, -0.045), at(0.138, 0.67, -0.055), at(0.135, 0.59, -0.065), K.surface(6.9, 48, 0.05), K.surface(6.5, 60, 0.04)],
    [at(0.085, 0.81, -0.055), at(0.105, 0.765, -0.1), at(0.105, 0.67, -0.115), at(0.11, 0.58, -0.115), K.surface(6.0, 28, 0.06), K.surface(5.3, 38, 0.05)],
    [at(0.025, 0.82, -0.058), at(0.03, 0.775, -0.105), at(0.03, 0.67, -0.12), at(0.03, 0.58, -0.125), K.surface(5.6, 6, 0.06), K.surface(4.8, 6, 0.05)],
    [at(-0.045, 0.815, -0.055), at(-0.07, 0.77, -0.102), at(-0.075, 0.67, -0.115), at(-0.08, 0.58, -0.12), K.surface(5.8, -20, 0.06), K.surface(5.1, -26, 0.05)],
    [at(-0.08, 0.8, -0.045), at(-0.122, 0.742, -0.07), at(-0.135, 0.665, -0.09), at(-0.13, 0.58, -0.095), K.surface(6.3, -42, 0.06), K.surface(5.8, -54, 0.05)],
    [at(-0.1, 0.785, -0.02), at(-0.13, 0.73, -0.035), at(-0.14, 0.66, -0.045), at(-0.135, 0.59, -0.055), K.surface(7.1, -52, 0.05), K.surface(6.8, -64, 0.04)],
  ];
  cloth(g, F, C, G, { n: 15, depth: S(0.026), th: S(0.006), back: B.p(0, 0.62, 0.05), seed: 23, top: 0.4, wander: 1.4, born: 0.3, lean: 0.9, soft: 0.7, roll: 1.6, zig: 0.05 });
  // the bunch: a sail that stands up from the shoulder, breaks over in a peak and is drawn in again above the saddle
  const V = [
    [[0.148, 0.815, -0.03], [0.155, 0.812, -0.06], [0.158, 0.765, -0.085], [0.148, 0.7, -0.085], [0.13, 0.63, -0.08], [0.11, 0.56, -0.085]],
    [[0.122, 0.828, -0.04], [0.13, 0.842, -0.095], [0.138, 0.775, -0.145], [0.122, 0.7, -0.135], [0.1, 0.625, -0.11], [0.09, 0.55, -0.105]],
    [[0.09, 0.832, -0.05], [0.096, 0.86, -0.125], [0.1, 0.775, -0.195], [0.09, 0.695, -0.172], [0.074, 0.62, -0.125], [0.066, 0.55, -0.115]],
    [[0.058, 0.834, -0.06], [0.058, 0.842, -0.105], [0.06, 0.77, -0.155], [0.056, 0.695, -0.15], [0.048, 0.62, -0.122], [0.042, 0.55, -0.118]],
    [[0.025, 0.83, -0.068], [0.022, 0.815, -0.09], [0.022, 0.765, -0.11], [0.022, 0.695, -0.118], [0.02, 0.62, -0.12], [0.018, 0.55, -0.12]],
  ].map((l) => l.map(([x, y, z]) => at(x, y, z)));
  cloth(g, F, C, V, { n: 6, depth: S(0.017), th: S(0.006), back: B.p(0.07, 0.72, 0.02), seed: 31, top: 0.9, wander: 1.8, born: 0.2, lean: 1, soft: 1.5, roll: 1.4, span: 0 });
}

/** The bridle: beads along the cheek straps, roses at the brow, volutes for cheeks of the bit, one broad rein. */
function harness(g, F, C, K, hand) {
  const L = K.headLen, P = (l, d, x) => K.headPoint(l, d, x);
  bridleOf(g, F, C, K, hand, { nose: true, stud: false, sag: 0.02, w: 0.034, rein: 0.085, smooth: true });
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
function housings(g, F, C, K, B) {
  const h = K.h;
  for (const s of [-1, 1]) {
    const us = [10.5, 9.6, 8.7, 7.8, 6.9, 6.0, 5.2];
    const low = (i) => 84 + (i === 0 || i === 6 ? 14 : 4 * Math.sin(i * 2.2));
    const G = us.map((u, i) => [K.surface(u, s * 8, 0.02), K.surface(u, s * 38, 0.024), K.surface(u, s * 64, 0.026), K.surface(u, s * low(i), 0.028)]);
    cloth(g, F, C, G, { n: 9, depth: 0.012 * h, th: 0.006 * h, seed: 13 + s, top: 0.2, back: K.surface(8, 0, -0.3), roll: 1.9, born: 0.5, lean: 0.4, soft: 1.0 });
    // swags under the hem and a tassel at every knot
    for (let i = 0; i < us.length; i++) {
      const p = K.surface(us[i], s * (low(i) - 2), 0.04), big = i === 0 || i === 6;
      tassel(g, F, add(p, [s * 0.02, 0, 0]), (big ? 0.13 : 0.115) * h, (big ? 0.026 : 0.022) * h);
      boss(g, F, C, p, 0.019 * h);
      if (i + 1 < us.length) {
        const q = K.surface(us[i + 1], s * (low(i + 1) - 2), 0.04), m = K.surface((us[i] + us[i + 1]) / 2, s * (Math.max(low(i), low(i + 1)) + 6), 0.03);
        lockMesh(g, F, [p, mix3(p, m, 0.7), m, mix3(q, m, 0.7), q], 0.022 * h, 0.013 * h, { up: [s, 0, 0], ridges: 3, root: 0.5, full: 0.5, tip: 0.5 });
      }
    }
    // the corners of the cloth: a cord of three tassels
    for (const [u, k] of [[10.5, 0], [5.2, 1]]) for (let j = 0; j < 3; j++) {
      const p = K.surface(u + (k ? -0.12 : 0.12), s * (48 + 17 * j), 0.05);
      boss(g, F, C, p, 0.02 * h);
      tassel(g, F, p, 0.1 * h, 0.02 * h);
    }
  }
  // the breast strap: a chain of beads hung with little leaves, a lion's mask in the middle
  const bp = [], ang = [[10.6, -70], [11.6, -90], [12.5, -112], [13.0, -142], [13.15, 180], [13.0, 142], [12.5, 112], [11.6, 90], [10.6, 70]];
  for (const [u, a] of ang) bp.push(K.surface(u, a, 0.012));
  const pts = strap(g, F, C, bp, 0.034 * h, 0.009 * h, { groove: true, n: 54 });
  {
    const last = pts.length - 1, mid = last / 2;
    pts.forEach((p, i) => {
      if (i < 1 || i > last - 1) return;
      const N = C.normal(p, 0.03);
      if (i % 2) boss(g, F, C, p, 0.0125 * h);
      if (i % 3 === 0 && Math.abs(i - mid) > 2) {
        const q = C.snap(add(p, [0, -0.02 * h, 0]), 0.008 * h, 3), l = (i % 6 === 0 ? 0.06 : 0.04) * h;
        lockMesh(g, F, [q, C.snap(add(q, [0, -l * 0.5, 0]), 0.01 * h, 3), C.snap(add(q, [0, -l, 0]), 0.012 * h, 3)], 0.0125 * h, 0.007 * h, { up: N, ridges: 2, root: 0.3, full: 0.55, tip: 0.1 });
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
  strap(g, F, C, gi, 0.03 * h, 0.006 * h, { groove: true, n: 24 });
}
export { ell };
