/**
 * Nicholas I (P. Klodt, 1856-1859) in clay.
 *
 * What makes it unlike any other, from the photographs (the print of 1859 shows the left side): the whole group rests on
 * the two hind hooves, set far under the body, with nothing else under it: the tail flies free, raised out of the dock
 * and falling behind in one long wavy ribbon. The trunk climbs only at some twenty degrees: a collected canter,
 * not a rearing; the near foreleg is folded, the off one reaches forward. The neck stands up and arches, the face hangs
 * nearly plumb under a double bridle, the short mane lies combed on the off side. The horse is dressed for a parade: a
 * breast strap, holsters under a cloth before the saddle, a shabrack with stars in its corners. The emperor sits like a
 * measuring rod, his legs almost straight, the toes lowered into the stirrups: the cuirass of the Horse Guards, collar,
 * epaulettes, gauntlets, a sash whose tassels hang at the left hip, a straight broadsword down along the horse, high
 * boots with spurs, a helmet with a neck guard and on it an eagle with raised wings; a moustache, a hard straight look.
 */
import { Clay, tube, loft, cone, ell, frameTo, add, sub, mul, madd, dot, cross, norm, smooth, mix } from './clay.js';
import { sculptHorse, horseEyes, maneOf, forelockOf, tailCore, tailOf } from './horse.js';
import { seatRider, torsoOf, armOf, legOf, footOf, wrinkles, drawHead, drawHand } from './rider.js';
import { cloth, strap, lockMesh, finishOf } from './dress.js';
import { bridleOf, stirrupOf, shellOf, tassel, boss } from './tack.js';

/** Withers of the horse, height of the standing rider (metres): 6 m from the plate to the eagle. */
export const HORSE = 3.6, NICHOLAS = 3.86;

const mix3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

/** Draw the group with its bronze plate; y = 0 the top of the pedestal, +z the way the horse looks. */
export function klodtNicholas(g) {
  const h = HORSE, H = NICHOLAS, near = g.near, far = g.far, D = 0.14;
  const C = new Clay();
  g.push().at(0, D, 0);
  const K = sculptHorse(C, {
    h, fine: far ? 0 : 1, meshEyes: near, mouth: 0.4, ears: 0.85, flare: 0.7, ribs: 0.2, veins: near, stallion: true,
    build: { base: 'light', neckThick: 1.0, crest: 0.03, neckLen: 1.02, barrel: 0.94, chest: 0.98, quarters: 1.06, muscle: 1.5, bone: 1.06, head: 0.99, feather: 0 },
    pose: { base: 'pesade', pitch: 23, drop: 0.2, neck: 5, arch: 44, turn: 3, head: 2, FL: [52, -34, -44], FR: [82, 34, 52], HL: { z: -0.12, tilt: 38 }, HR: { z: 0.1, tilt: 46 } },
  });

  /* the tail: lifted out of the dock, streaming back and down, free of the ground */
  const T0 = K.surface(1.4, 0, -0.03), T1 = K.surface(0.7, 0, 0.03);
  const tail = [T0, T1, add(T1, [0, 0.12, -0.3]), add(T1, [0, 0.0, -0.68]), add(T1, [0.02, -0.42, -0.98]), add(T1, [0.03, -0.98, -1.16]), add(T1, [0.0, -1.55, -1.3])];
  const tw = (t) => 0.028 + 0.066 * smooth(0.05, 0.5, t) - 0.045 * smooth(0.68, 1, t);
  tailCore(C, K, tail, { w: tw, flat: 0.5, up: [1, 0, 0], core: far ? 1 : 0.75 });

  const S = (v) => v * H;
  const B = seatRider(C, K, {
    H, build: 'slim', up: 0.03, fwd: -0.042,
    pose: { armR: { to: [-0.05, 0.6, 0.135], pole: [-0.9, -0.4, -0.35] }, armL: { to: [0.035, 0.63, 0.15], pole: [0.9, -0.4, -0.4] }, look: 3, bow: 0, lean: -2, twist: 0 },
    handR: 'fist', handL: 'fist',
    legR: { a: 43, b: -1, toe: 16, out: 12, gap: 0.012 }, legL: { a: 43, b: -1, toe: 16, out: 12, gap: 0.012 },
  });
  if (!far) saddle(C, K);

  /* the uniform: the tunic, the cuirass over it with its sharp rims, tight breeches in boots above the knee */
  torsoOf(C, B, { t: 0.006 });
  torsoOf(C, B, { t: (y) => 0.013 - 0.004 * smooth(0.76, 0.83, y), from: 0.6, to: 0.822, k: 0.001, w: 1.02 });
  C.add(cone(B.p(0, 0.846, 0.0), B.p(0, 0.868, 0.004), S(0.041), S(0.04)), S(0.003)); // the stiff collar
  if (!far) {
    // the ridge of the breastplate, and its rolled edge at the waist
    C.add(tube([B.p(0, 0.8, 0.06), B.p(0, 0.74, 0.088), B.p(0, 0.67, 0.082), B.p(0, 0.615, 0.076)], [S(0.02), S(0.006)], { up: B.d([0, 0, 1]), sub: 3 }), S(0.016));
    C.add(tube(round(B, 0.606, 0.0925, 0.071, 0.005, 18), S(0.0052), { sub: 2 }), S(0.002));
  }
  for (const s of [-1, 1]) {
    const A = B.arm[s], L = B.leg[s], fd = norm(sub(A.wr, A.el)), sh = norm(sub(L.ankle, L.knee)), th = norm(sub(L.knee, L.hip));
    armOf(C, B, s, { t: 0.006, to: 2 });
    // the gauntlet flares to the elbow
    C.add(loft([[-0.055, 0.0335], [-0.03, 0.028], [0.004, 0.0215]].map(([a, r]) => ({ c: madd(A.wr, fd, S(a)), u: A.pn, s: norm(cross(fd, A.pn)), rs: S(r), ru: S(r) })), { sub: 3, capA: S(0.004), capB: S(0.004) }), S(0.0015));
    legOf(C, B, s, { t: [0.004, 0.006, 0.006, 0.006], fat: 1.02 });
    // the stiff boot, cut high before the knee
    C.add(loft([[-0.045, 0.054], [0.0, 0.0465], [0.05, 0.041], [0.1, 0.0385]].map(([a, r]) => ({ c: a < 0 ? madd(L.knee, th, S(a)) : madd(L.knee, sh, S(a)), u: L.toe, s: norm(cross(sh, L.toe)), rs: S(r), ru: S(r) * 1.04 })), { sub: 3, capA: S(0.012), capB: S(0.02) }), S(0.012));
    footOf(C, B, s, { shoe: true, heel: true });
    if (far) continue;
    const back = norm(sub(mul(L.toe, -1), mul(sh, dot(mul(L.toe, -1), sh))));
    C.add(tube([madd(L.ankle, back, S(0.022)), madd(madd(L.ankle, back, S(0.05)), [0, 1, 0], S(0.004)), madd(madd(L.ankle, back, S(0.068)), [0, 1, 0], S(0.012))], [S(0.0055), S(0.0045), S(0.0035)], {}), S(0.003));
    C.add(ell(madd(madd(L.ankle, back, S(0.074)), [0, 1, 0], S(0.013)), [S(0.003), S(0.013), S(0.013)]), S(0.001));
    if (!near) continue;
    wrinkles(C, madd(A.sh, norm(sub(A.el, A.sh)), S(0.06)), madd(A.el, fd, S(0.02)), () => S(0.035), 7, S(0.005), { seed: 13 + s, slant: 0.9 });
    wrinkles(C, madd(L.ankle, sh, -S(0.05)), madd(L.ankle, sh, -S(0.004)), () => S(0.026), 4, S(0.0045), { seed: 3 + s, slant: 0.3 });
    wrinkles(C, madd(L.hip, th, S(0.03)), madd(L.hip, th, S(0.17)), () => S(0.058), 5, S(0.005), { seed: 23 + s, slant: 0.9, at: s > 0 ? 1.4 : -1.4 });
  }
  if (!far) {
    // the broadsword: a straight scabbard from the left hip down beside the horse, a basket hilt
    const p = B.p(0.128, 0.56, -0.015), d = norm([0.14, -1, -0.1]), [X, U] = frameTo(d, [1, 0, 0]);
    C.add(loft([[0, 0.05], [0.4, 0.048], [1.0, 0.043], [1.5, 0.038], [1.56, 0.02]].map(([a, w]) => ({ c: madd(p, d, a), u: U, s: X, rs: w, ru: 0.022, n: 2.6 })), {}), 0.004);
    for (const a of [0.12, 0.5]) C.add(ell(madd(p, d, a), [0.06, 0.03, 0.035], [X, d, U]), 0.004);
    C.add(cone(p, madd(p, d, -0.3), 0.026, 0.024), 0.004);
    C.add(cone(madd(p, X, -0.1), madd(p, X, 0.1), 0.02, 0.02), 0.004);
    C.add(tube([madd(p, X, 0.09), madd(madd(p, X, 0.13), d, -0.14), madd(p, d, -0.31)], 0.015, {}), 0.004);
    C.add(ell(madd(p, d, -0.33), [0.036, 0.036, 0.036]), 0.004);
  }

  if (far) C.grow = 0.075;
  const cell = near ? 0.0545 : g.mid ? 0.135 : 0.3;
  const ball = near ? [{ c: K.headPoint(0.45, -0.02, 0), r: K.headLen * 0.7 }] : null;
  const st = [C.emit(g, { cell, H: 5, skip: ball, ao: near ? 0.17 : cell * 2 })];
  if (near) st.push(C.emit(g, { cell: cell * 0.56, H: 5, only: ball, ao: 0.1 }));

  if (!far) {
    const F = finishOf(g, 5);
    if (near) horseEyes(g, F, K);
    maneOf(g, F, C, K, {
      n: near ? 34 : 10, seed: 11, side: -1, t0: 0.17, t1: 0.93, len: 0.18, w: near ? 0.03 : 0.06, th: 0.011, spread: 0.02, cling: 0.85, shape: (t) => 0.75 + 0.35 * Math.sin(Math.PI * Math.min(1, t)) - 0.35 * smooth(0.8, 1, t),
    });
    // the short under side of the mane shows over the crest
    if (near) maneOf(g, F, C, K, {
      n: 26, seed: 5, side: 1, t0: 0.25, t1: 0.93, w: 0.026, th: 0.01, spread: 0.02, cling: 0.95,
      fall: (t, i, rnd) => {
        const l = (0.085 + 0.03 * rnd()) * (1 - 0.45 * smooth(0.8, 1, t)), a = [];
        for (let q = 0; q <= 5; q++) a.push([l * (q / 5) * (0.7 + 0.2 * rnd()), l * (0.06 * Math.sin((q / 5) * 3) - 0.45 * (q / 5) ** 2), -l * (0.5 + 0.3 * rnd()) * (q / 5)]);
        return a;
      },
    });
    forelockOf(g, F, C, K, { n: 4, len: 0.3, seed: 3, sweep: -0.03 });
    tailOf(g, F, C, K, tail, { seed: 4, w: tw, flat: 0.5, up: [1, 0, 0], n: near ? 28 : 9, lw: near ? 0.33 : 0.7, twist: 0.03, wave: 0.03, splay: 0.3, over: 0.06 });
    housings(g, F, C, K, B, near);
    if (near) {
      bridleOf(g, F, C, K, madd(B.arm[1].hand, [0, 1, 0], 0.02), { curb: true, nose: true, stud: true, sag: 0.07, w: 0.036 });
      for (const s of [-1, 1]) stirrupOf(g, F, B, s);
    }
    uniform(g, F, C, B, near);
    const hd = drawHead(g, B, {
      hair: 'short', flat: true, beard: null, moustache: true, seed: 41,
      face: { type: 'portrait', cheeks: 0.35, noseProj: 1.05, noseHook: 0.2, brow: 1.15, chin: 1.1, jawW: 1.05, cheekbone: 1.0, eyeOpen: 0.95 },
    }, near ? 3 : 1);
    helmet(g, F, hd, near);
    // the moustache and the whiskers that run into it
    for (const s of [-1, 1]) {
      lockMesh(g, F, [[0.02, -0.33, 1.02], [0.15, -0.36, 1.0], [0.3, -0.36, 0.9], [0.42, -0.28, 0.78]].map(([x, y, z]) => hd.at(s * x, y, z)), 0.075 * hd.hu, 0.07 * hd.hu, { up: hd.dir([s * 0.2, 0, 1]), root: 0.6, full: 0.4 });
      if (near) lockMesh(g, F, [[0.72, 0.1, 0.25], [0.72, -0.15, 0.35], [0.62, -0.34, 0.55], [0.46, -0.34, 0.74]].map(([x, y, z]) => hd.at(s * x, y, z)), 0.12 * hd.hu, 0.05 * hd.hu, { up: hd.dir([s, 0, 0.4]), root: 0.9, full: 0.4 });
    }
    for (const s of [-1, 1]) drawHand(g, B, s, 'fist', near ? 3 : 1);
  } else {
    g.push().at(...B.p(0, 0.93, 0.0));
    g.box({ w: S(0.1), h: S(0.24), d: S(0.12), y: -S(0.05) });
    g.pop();
  }
  g.pop();
  /* the plate cast with the hooves */
  if (far) g.box({ w: 1.3, h: D, d: 3.0, z: -0.1 });
  else {
    g.push().at(0, 0, -0.1).scale(0.46, 1, 1);
    g.lathe({ profile: [[1.62, 0], [1.62, D * 0.6], [1.56, D], [0, D]], segments: g.seg(32, 14) });
    g.pop();
  }
  return { K, B, C, st };
}

/** A ring round the trunk at the height `y`: half width `a`, half depth `b`. */
function round(B, y, a, b, z, n) {
  const p = [];
  for (let i = 0; i <= n; i++) p.push(B.p(a * Math.sin((i / n) * 6.2832), y, z + b * Math.cos((i / n) * 6.2832)));
  return p;
}

/** The saddle under him and the holsters before it. */
function saddle(C, K) {
  const h = K.h, a = K.surface(9.7, 0, 0.012), b = K.surface(8.4, 0, 0.0), c = K.surface(6.9, 0, 0.012);
  C.add(tube([a, b, c], [[0.1 * h, 0.022 * h], [0.115 * h, 0.018 * h], [0.1 * h, 0.03 * h]], { up: [0, 1, 0.3] }), 0.02 * h);
  for (const s of [-1, 1]) {
    const p = K.surface(10.0, s * 32, 0.03), q = K.surface(10.0, s * 66, 0.035);
    C.add(cone(p, q, 0.036 * h, 0.028 * h), 0.02 * h);
  }
}

/** The cloth over the holsters, the shabrack with its braid and stars, the girth and the breast strap. */
function housings(g, F, C, K, B, near) {
  const h = K.h;
  const row = (a, us, off) => us.map((u) => K.surface(u, a, off));
  for (const s of [-1, 1]) {
    // the holster cloth: a square flap with a braided edge, pointing down and forward
    const G = [10.9, 10.2, 9.4].map((u, i) => [K.surface(u, s * 8, 0.03), K.surface(u, s * 32, 0.062), K.surface(u + 0.15, s * 56, 0.066), K.surface(u + 0.35 - 0.2 * i, s * (78 + (i === 1 ? 5 : 0)), 0.04)]);
    cloth(g, F, C, G, { n: near ? 3 : 2, depth: 0.012 * h, th: 0.005 * h, seed: 3 + s, top: 0.2, back: K.surface(10, 0, -0.2), rows: near ? 12 : 4, cols: near ? 6 : 3, roll: 1.8, born: 0.2, lean: 0.3, soft: 1.1 });
    // the shabrack behind the leg, its corner drawn out to the flank
    const us = [7.7, 6.6, 5.5, 4.4];
    const R = us.map((u, i) => [K.surface(u + 0.1, s * 5, 0.022), K.surface(u, s * 34, 0.018), K.surface(u - 0.05 * i, s * 60, 0.018), K.surface(u - 0.12 * i, s * (78 + 5 * i), 0.018)]);
    cloth(g, F, C, R, { n: near ? 4 : 2, depth: 0.007 * h, th: 0.0045 * h, seed: 13 + s, top: 0.2, back: K.surface(6, 0, -0.2), rows: near ? 14 : 4, cols: near ? 6 : 3, roll: 1.5, born: 0.5, lean: 0.2, soft: 1.2 });
    if (!near) continue;
    // two rows of braid along its hem and the star of the order in the corner
    for (const e of [0.93, 0.78]) {
      const p = us.map((u, i) => K.surface(u - 0.12 * i * e, s * mix(5, 78 + 5 * i, e), 0.03));
      const q = [K.surface(4.5, s * mix(5, 90, e * 0.75), 0.03), K.surface(4.62, s * 40 * e, 0.03), K.surface(4.7, s * 12, 0.03)];
      strapOver(g, F, C, [...p, ...q], 0.014 * h, 0.012 * h);
    }
    star(g, F, C, K.surface(5.35, s * 62, 0.02), 0.052 * h, 0.03);
    boss(g, F, C, K.surface(12.2, s * 96, 0.012), 0.02 * h);
  }
  const bp = [];
  for (const [u, a] of [[10.4, -62], [11.6, -84], [12.5, -108], [13.0, -140], [13.15, 180], [13.0, 140], [12.5, 108], [11.6, 84], [10.4, 62]]) bp.push(K.surface(u, a, 0.01));
  strap(g, F, C, bp, 0.021 * h, 0.006 * h, { groove: near, n: near ? 44 : 12 });
  const gi = [];
  for (let i = 0; i <= 12; i++) gi.push(K.surface(9.5, mix(62, 298, i / 12), 0.01));
  strap(g, F, C, gi, 0.026 * h, 0.005 * h, { groove: near, n: near ? 30 : 10 });
}
/** A braid that lies over the cloth, `off` above the clay. */
function strapOver(g, F, C, path, w, off) {
  strap(g, F, C, path, w, off * 0.22, { off: off, n: path.length * 5 });
}
/** The star of an order: eight points with a boss. */
function star(g, F, C, p, r, off) {
  const q = C.snap(p, off, 4), N = C.normal(q, 0.03), Y = norm(sub([0, 1, 0], mul(N, N[1]))), X = cross(Y, N);
  const v0 = g.nv;
  F.vert(madd(q, N, r * 0.3), N, 0);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2, k = i % 2 ? 0.52 : 1;
    F.vert(add(q, add(mul(X, Math.sin(a) * r * k), mul(Y, Math.cos(a) * r * k))), norm(add(N, add(mul(X, Math.sin(a) * 0.5), mul(Y, Math.cos(a) * 0.5)))), k < 1 ? 0.5 : 0.1);
  }
  for (let i = 0; i < 16; i++) g.tri(v0, v0 + 1 + ((i + 1) % 16), v0 + 1 + i);
  boss(g, F, { snap: (e) => e, normal: () => N }, madd(q, N, r * 0.2), r * 0.3);
}

/** Epaulettes, shoulder scales of the cuirass, the ribbon and the sash with its tassels. */
function uniform(g, F, C, B, near) {
  const S = (v) => v * B.H, P = (L) => L.map((q) => B.p(...q));
  for (const s of [-1, 1]) {
    const c = B.p(s * 0.132, 0.842, -0.006), X = B.d([s, 0, 0]), Y = B.d([0, 1, 0]), Z = B.d([0, 0, 1]);
    strap(g, F, null, P([[s * 0.045, 0.866, -0.004], [s * 0.085, 0.858, -0.005], [s * 0.122, 0.846, -0.006]]), S(0.036), S(0.005), { free: true, up: Y, n: near ? 6 : 2 });
    // the crescent and the fringe
    const n = near ? 14 : 6;
    for (let i = 0; i < n; i++) {
      const a = mix(-1.75, 1.75, i / (n - 1)), d = add(mul(X, Math.cos(a)), mul(Z, Math.sin(a)));
      const r = add(c, mul(d, S(0.028)));
      strap(g, F, null, [madd(r, Y, S(0.002)), madd(madd(r, d, S(0.012)), Y, -S(0.006)), madd(madd(r, d, S(0.013)), Y, -S(0.04))], S(near ? 0.0085 : 0.02), S(0.0035), { free: true, up: d, n: near ? 4 : 2 });
    }
    const v0 = g.nv, m = near ? 16 : 8;
    F.vert(madd(c, Y, S(0.011)), Y, 0);
    for (let i = 0; i <= m; i++) {
      const a = (i / m) * Math.PI * 2;
      F.vert(add(c, add(mul(X, Math.cos(a) * S(0.041)), mul(Z, Math.sin(a) * S(0.041)))), norm(add(Y, add(mul(X, Math.cos(a) * 0.8), mul(Z, Math.sin(a) * 0.8)))), 0.1);
    }
    for (let i = 0; i < m; i++) s > 0 ? g.tri(v0, v0 + 2 + i, v0 + 1 + i) : g.tri(v0, v0 + 1 + i, v0 + 2 + i);
    // the scaled strap that holds breast and back plate together
    if (near) strap(g, F, C, P([[s * 0.075, 0.845, -0.05], [s * 0.078, 0.87, -0.005], [s * 0.072, 0.815, 0.055], [s * 0.066, 0.775, 0.09]]), S(0.02), S(0.005), { n: 16, groove: true });
  }
  // the sash round the waist, its knot at the left hip with two long tassels
  strap(g, F, C, round(B, 0.586, 0.106, 0.084, 0.003, 14), S(0.028), S(0.006), { groove: near, n: near ? 40 : 14, off: S(0.003) });
  if (!near) return;
  for (const [dx, l, z] of [[0, 0.15, 0.02], [0.014, 0.18, -0.004]]) {
    const a = B.p(0.118 + dx, 0.582, z), b = add(a, [S(0.03), -S(l * 0.5), -S(0.01)]), c = add(a, [S(0.035), -S(l), -S(0.012)]);
    strap(g, F, null, [a, b, c], S(0.014), S(0.004), { free: true, up: [1, 0, 0], n: 8 });
    tassel(g, F, c, S(0.05), S(0.013));
  }
}

/** The helmet of the Horse Guards: a high skull, a peak, a long neck guard, scaled chin straps, a star, the eagle. */
function helmet(g, F, hd, near) {
  const rows = [[0.18, 0.82, 1.0, 1.04, 0.5], [0.2, 0.86, 1.05, 1.09, 0.1], [0.3, 0.87, 1.06, 1.1, 0], [0.33, 0.83, 1.02, 1.07, 0.4], [0.6, 0.81, 0.99, 1.04, 0], [0.88, 0.71, 0.86, 0.9, 0], [1.1, 0.5, 0.6, 0.62, 0], [1.22, 0.22, 0.26, 0.26, 0], [1.26, 0.0, 0.0, 0.0, 0]];
  shellOf(g, F, hd, rows, { tilt: 0.05 });
  // the peak and the neck guard: a leaf with an upper and an under side
  const leaf = (a0, a1, r) => {
    shellOf(g, F, hd, r, { a0, a1, n: near ? 16 : 6, tilt: 0.05 });
    shellOf(g, F, hd, r.map(([y, a, b, c]) => [y - 0.03, a, b, c, 0.7]), { a0, a1, n: near ? 16 : 6, tilt: 0.05, flip: true });
  };
  leaf(-66, 66, [[0.06, 0.98, 1.42, 1.3, 0.1], [0.13, 0.95, 1.28, 1.2, 0], [0.24, 0.86, 1.04, 1.08, 0.3]]);
  leaf(104, 256, [[-0.36, 0.95, 1.3, 1.42, 0.1], [-0.18, 0.9, 1.2, 1.24, 0], [0.02, 0.87, 1.1, 1.12, 0], [0.22, 0.85, 1.05, 1.07, 0.3]]);
  if (near) {
    for (const s of [-1, 1]) strap(g, F, null, [[0.88, 0.22, 0.1], [0.84, -0.15, 0.2], [0.72, -0.5, 0.42], [0.42, -0.82, 0.68], [0.0, -0.96, 0.78]].map(([x, y, z]) => hd.at(s * x, y, z)), 0.15 * hd.hu, 0.03 * hd.hu, { free: true, up: hd.dir([s, -0.2, 0.3]), n: 14 });
    // the star on the front plate
    const q = hd.at(0, 0.62, 1.0), N = hd.dir([0, 0.25, 1]);
    star(g, F, { snap: (e) => e, normal: () => N }, q, 0.36 * hd.hu, 0);
  }
  const top = hd.at(0, 1.2, -0.03);
  g.push().at(top[0], top[1], top[2]);
  g.lathe({ profile: [[0.09, 0], [0.12, 0.05], [0.08, 0.09], [0, 0.1]], segments: g.seg(10, 6) });
  g.push().at(0, 0.08, 0);
  g.eagle({ h: 0.56, heads: 1, detail: near ? 'medium' : 'low' });
  g.pop();
  g.pop();
}
