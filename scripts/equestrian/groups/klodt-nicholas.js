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
import { tube, loft, cone, ell, frameTo, add, sub, mul, madd, dot, cross, norm, smooth, mix } from '../lib/clay.js';
import { sculptHorse, horseEyes, maneOf, forelockOf, tailCore, tailOf } from '../lib/horse.js';
import { seatRider, torsoOf, armOf, legOf, footOf, wrinkles, drawHead, drawHand } from '../lib/rider.js';
import { body, cloth, strap, lockMesh, finishOf } from '../lib/dress.js';
import { part } from '../lib/soup.js';
import { bridleOf, stirrupOf, shellOf, tassel, boss } from '../lib/tack.js';

/** Withers of the horse, height of the standing rider (metres): 6 m from the plate to the eagle. */
export const HORSE = 3.77, NICHOLAS = 4.26;

/** How far the outline of a dry thoroughbred lies from that of the kit horse (h): `station: [dy, dz]`, the top and the under line. */
const TOP = { 0: [-0.03, 0], 1: [-0.05, 0], 3: [-0.042, 0], 5: [-0.04, 0], 7: [-0.012, 0], 9: [0, 0], 11: [0, 0], 13: [0.002, -0.016], 15: [0.004, -0.032], 16.6: [0.014, -0.034], 18: [0.022, -0.01] };
const LOW = { 2: [0, 0], 4: [0.012, 0], 5: [0.03, 0], 7: [0.042, 0], 9: [0.03, 0], 10: [0.016, 0], 12: [0, 0] };
const warpOf = (T) => {
  const k = Object.keys(T).map(Number).sort((a, b) => a - b);
  return (u) => {
    if (u <= k[0]) return T[k[0]];
    for (let i = 1; i < k.length; i++) if (u <= k[i]) { const t = smooth(0, 1, (u - k[i - 1]) / (k[i] - k[i - 1])); return [0, 1].map((q) => mix(T[k[i - 1]][q], T[k[i]][q], t)); }
    return T[k[k.length - 1]];
  };
};
const top = warpOf(TOP), low = warpOf(LOW);

const mix3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

/** The group stands on a bronze plate `D` thick: y = 0 of the clay is its upper side, of the cast the top of the pedestal. */
const D = 0.14;
export const cast = { cell: 0.0095, edge: 0.014, lift: D, safety: 3.5 };

/** The clay; +z the way the horse looks. */
export function model(C) {
  const h = HORSE, H = NICHOLAS;
  const K = sculptHorse(C, {
    h, fine: 1, meshEyes: true, mouth: 0.4, ears: -0.35, earLen: 1.1, flare: 0.7, ribs: 0.55, veins: true, stallion: true,
    build: { base: 'light', neckThick: 1.1, crest: 0.03, neckLen: 0.95, barrel: 0.86, chest: 0.93, quarters: 1.0, muscle: 1.75, bone: 0.98, head: 0.84, legs: 0.952, feather: 0 },
    pastern: { HL: 22, HR: 22 }, slide: { FL: 0.05, FR: 0.1 }, long: { FL: 1.13, FR: 1.18 },
    warp: (u, v) => { const a = top(u), b = low(u); return [0, 1].map((q) => mix(a[q], b[q], v)); },
    pose: { base: 'pesade', pitch: 14.4, drop: 0.116, neck: -23.6, arch: 42, turn: 3, head: 1, FL: [68, -27, -43], FR: [81.5, 43, 45], HL: { z: -0.146, tilt: 45.5 }, HR: { z: 0.126, tilt: 53 } },
  });

  /* the tail: lifted out of the dock, streaming back and down, free of the ground */
  const T0 = K.surface(1.4, 0, -0.03), T1 = K.surface(0.7, 0, 0.03);
  const tail = [T0, T1, add(T1, [0, -0.08, -0.28]), add(T1, [0, -0.34, -0.6]), add(T1, [0.02, -0.76, -0.86]), add(T1, [0.03, -1.18, -1.04]), add(T1, [0.0, -1.6, -1.28])];
  const tw = (t) => 0.034 + 0.086 * smooth(0.06, 0.4, t) - 0.095 * smooth(0.62, 1, t);
  tailCore(C, K, tail, { w: tw, flat: 0.5, up: [1, 0, 0], core: 0.95 });

  const S = (v) => v * H;
  const B = seatRider(C, K, {
    H, build: { type: 'heroic', brawn: 1.0, sh: 1.04 }, up: -0.036, fwd: -0.078, slope: 0.008,
    pose: { armR: { to: [-0.05, 0.585, 0.15], pole: [-0.9, -0.4, -0.35] }, armL: { to: [0.035, 0.6, 0.165], pole: [0.9, -0.4, -0.4] }, look: 3, bow: 0, lean: -1, twist: 0 },
    handR: 'fist', handL: 'fist',
    legR: { a: 69, b: -5, toe: -5, out: 14, gap: 0.004, in: -9, long: 1.12 }, legL: { a: 69, b: -5, toe: -5, out: 14, gap: 0.004, in: -9, long: 1.12 },
  });
  saddle(C, K);

  /* the uniform: the tunic, the cuirass over it with its sharp rims, tight breeches in boots above the knee */
  torsoOf(C, B, { t: 0.006, traps: 0.5, w: 1.04, to: 0.851 });
  // the breast swells above a waist that is drawn in, not pinched
  torsoOf(C, B, { t: (y) => 0.015 + 0.006 * Math.exp(-(((y - 0.72) / 0.06) ** 2)) - 0.004 * smooth(0.76, 0.83, y), from: 0.6, to: 0.822, k: 0.004, w: 1.07 });
  C.add(cone(B.p(0, 0.84, -0.004), B.p(0, 0.9, 0.006), S(0.034), S(0.029)), S(0.012));
  C.add(loft([[0.838, 0.0405], [0.85, 0.0375], [0.872, 0.0355], [0.878, 0.035]].map(([y, r]) => ({ c: B.p(0, y, 0.002 + (y - 0.84) * 0.12), u: B.d([0, 0.1, 1]), s: B.d([1, 0, 0]), rs: S(r * 0.97), ru: S(r) })), { sub: 3, capA: S(0.002), capB: S(0.002) }), S(0.003)); // the stiff collar
  // the rolled rims of the cuirass round the neck and the armholes
  const rim = (pts) => C.add(tube(pts.map((p) => C.snap(B.p(...p), 0.001, 5)), S(0.0034), { sub: 2 }), S(0.0015));
  rim(Array.from({ length: 21 }, (_, i) => { const a = (i / 20) * 6.2832; return [0.055 * Math.sin(a), 0.834 - 0.02 * Math.max(0, Math.cos(a)), 0.045 * Math.cos(a)]; }));
  for (const s of [-1, 1]) rim(Array.from({ length: 19 }, (_, i) => { const a = (i / 18) * 6.2832; return [s * (0.093 - 0.008 * Math.cos(a)), 0.766 + 0.066 * Math.cos(a), 0.062 * Math.sin(a)]; }));
  // the ridge of the breastplate, and its rolled edge at the waist
  C.add(tube([B.p(0, 0.8, 0.06), B.p(0, 0.74, 0.088), B.p(0, 0.67, 0.082), B.p(0, 0.615, 0.076)], [S(0.02), S(0.006)], { up: B.d([0, 0, 1]), sub: 3 }), S(0.016));
  C.add(tube(round(B, 0.606, 0.1005, 0.077, 0.005, 18), S(0.0056), { sub: 2 }), S(0.002));
  for (const s of [-1, 1]) {
    const A = B.arm[s], L = B.leg[s], fd = norm(sub(A.wr, A.el)), sh = norm(sub(L.ankle, L.knee)), th = norm(sub(L.knee, L.hip));
    armOf(C, B, s, { t: 0.006, to: 2 });
    // the gauntlet flares to the elbow
    C.add(loft([[-0.055, 0.0335], [-0.03, 0.028], [0.004, 0.0215]].map(([a, r]) => ({ c: madd(A.wr, fd, S(a)), u: A.pn, s: norm(cross(fd, A.pn)), rs: S(r), ru: S(r) })), { sub: 3, capA: S(0.004), capB: S(0.004) }), S(0.0015));
    legOf(C, B, s, { t: [0.004, 0.006, 0.006, 0.006], fat: 1.02 });
    // the stiff boot of the cuirassier, a straight pipe cut square above the knee, open behind it
    C.add(loft([[-0.06, 0.049, 0.056], [-0.02, 0.0475, 0.054], [0.05, 0.043, 0.048], [0.13, 0.0385, 0.042], [0.19, 0.0335, 0.036]].map(([a, r, q]) => ({ c: madd(madd(L.knee, sh, S(a)), L.toe, S(0.004)), u: L.toe, s: norm(cross(sh, L.toe)), rs: S(r), ru: S(q), n: 2.3 })), { sub: 3, capA: S(0.004), capB: S(0.02) }), S(0.006));
    C.cut(cone(madd(L.knee, sh, -S(0.09)), madd(L.knee, sh, -S(0.03)), S(0.0425), S(0.041)), S(0.003));
    C.add(cone(madd(L.knee, th, -S(0.09)), madd(L.knee, sh, S(0.004)), S(0.045), S(0.036)), S(0.003));
    footOf(C, B, s, { shoe: true, heel: true });
    const back = norm(sub(mul(L.toe, -1), mul(sh, dot(mul(L.toe, -1), sh))));
    C.add(tube([madd(L.ankle, back, S(0.022)), madd(madd(L.ankle, back, S(0.05)), [0, 1, 0], S(0.004)), madd(madd(L.ankle, back, S(0.068)), [0, 1, 0], S(0.012))], [S(0.0055), S(0.0045), S(0.0035)], {}), S(0.003));
    C.add(ell(madd(madd(L.ankle, back, S(0.074)), [0, 1, 0], S(0.013)), [S(0.003), S(0.013), S(0.013)]), S(0.001));
    wrinkles(C, madd(A.sh, norm(sub(A.el, A.sh)), S(0.06)), madd(A.el, fd, S(0.02)), () => S(0.035), 7, S(0.005), { seed: 13 + s, slant: 0.9 });
    wrinkles(C, madd(L.ankle, sh, -S(0.05)), madd(L.ankle, sh, -S(0.004)), () => S(0.026), 4, S(0.0045), { seed: 3 + s, slant: 0.3 });
    wrinkles(C, madd(L.hip, th, S(0.03)), madd(L.hip, th, S(0.17)), () => S(0.058), 5, S(0.0032), { seed: 23 + s, slant: 0.9, at: s > 0 ? 1.4 : -1.4 });
  }
  {
    // the broadsword: a straight scabbard from the left hip down beside the horse, a basket hilt
    const p = B.p(0.142, 0.528, 0.012), d = norm([0.05, -1, -0.08]), [X, U] = frameTo(d, [1, 0, 0]);
    C.add(loft([[0, 0.052], [0.4, 0.05], [1.2, 0.045], [1.9, 0.04], [1.97, 0.02]].map(([a, w]) => ({ c: madd(p, d, a), u: U, s: X, rs: w, ru: 0.023, n: 2.6 })), {}), 0.004);
    for (const a of [0.1, 0.62, 1.9]) C.add(ell(madd(p, d, a), [0.06, 0.03, 0.035], [X, d, U]), 0.004);
    C.add(cone(p, madd(p, d, -0.3), 0.026, 0.024), 0.004);
    C.add(cone(madd(p, X, -0.1), madd(p, X, 0.1), 0.02, 0.02), 0.004);
    C.add(tube([madd(p, X, 0.09), madd(madd(p, X, 0.13), d, -0.14), madd(p, d, -0.31)], 0.015, {}), 0.004);
    C.add(ell(madd(p, d, -0.33), [0.036, 0.036, 0.036]), 0.004);
  }

  // the furrow of the breast is no deeper than the skin lets it be
  C.add(ell(K.surface(13.6, 180, -0.085), [0.07 * h, 0.12 * h, 0.075 * h]), 0.05 * h);
  // the skin gathers in upright creases behind the elbow, and across the fold of the stifle
  for (const s of [-1, 1]) {
    for (let i = 0; i < 8; i++) {
      const u = 9.35 - i * 0.2, a0 = 66 + 5 * (i % 3), a1 = 122 - 6 * ((i + 1) % 3), q = [0, 1, 2, 3, 4].map((k) => K.surface(u + 0.05 * Math.sin(k * 1.7 + i), s * mix(a0, a1, k / 4), 0.012));
      C.cut(tube(q, [0.006, 0.017, 0.02, 0.017, 0.006], { sub: 2 }), 0.03);
    }
  }

  return { K, B, C, tail, tw, fine: [{ c: K.headPoint(0.45, -0.02, 0), r: K.headLen * 0.7 }, { c: B.p(0, 0.955, 0.01), r: S(0.105) }, { c: B.p(0, 0.7, 0.14), r: S(0.09) }] };
}

/** Hair, cloth, straps, the uniform and the plate. */
export function trim(g, { K, B, C, tail, tw }) {
  const F = finishOf(g, 5);
  {
    horseEyes(g, F, K);
    maneOf(g, F, C, K, {
      n: 34, seed: 11, side: -1, t0: 0.17, t1: 0.93, len: 0.18, w: 0.03, th: 0.011, spread: 0.02, cling: 0.85, shape: (t) => 0.75 + 0.35 * Math.sin(Math.PI * Math.min(1, t)) - 0.35 * smooth(0.8, 1, t),
    });
    // the short under side of the mane shows over the crest
    maneOf(g, F, C, K, {
      n: 30, seed: 5, side: 1, t0: 0.25, t1: 0.93, w: 0.021, th: 0.009, spread: 0.014, cling: 1, tip: 0.25,
      fall: (t, i, rnd) => {
        const l = (0.066 + 0.02 * rnd()) * (1 - 0.45 * smooth(0.8, 1, t)), a = [];
        for (let q = 0; q <= 5; q++) a.push([l * (q / 5) * (0.7 + 0.2 * rnd()), l * (0.06 * Math.sin((q / 5) * 3) - 0.45 * (q / 5) ** 2), -l * (0.5 + 0.3 * rnd()) * (q / 5)]);
        return a;
      },
    });
    forelockOf(g, F, C, K, { n: 4, len: 0.3, seed: 3, sweep: -0.03 });
    tailOf(g, F, C, K, tail, { seed: 4, w: tw, flat: 0.5, up: [1, 0, 0], n: 34, lw: 0.36, twist: 0.05, wave: 0.045, splay: 0.06, over: 0.02 });
    housings(g, F, C, K, B);
    {
      bridleOf(g, F, C, K, madd(B.arm[1].hand, [0, 1, 0], 0.02), { curb: true, nose: true, stud: true, sag: 0.07, w: 0.036 });
      for (const s of [-1, 1]) stirrupOf(g, F, C, B, s);
    }
    uniform(g, F, C, B);
    const hd = drawHead(g, B, {
      size: 0.88, hair: 'short', flat: true, beard: null, moustache: true, seed: 41,
      face: { type: 'portrait', cheeks: 0.35, noseProj: 1.05, noseHook: 0.2, brow: 1.15, chin: 1.1, jawW: 1.05, cheekbone: 1.0, eyeOpen: 0.95 },
    });
    helmet(g, F, hd);
    // the moustache and the whiskers that run into it
    for (const s of [-1, 1]) {
      lockMesh(g, F, [[0.02, -0.33, 1.03], [0.15, -0.37, 1.02], [0.31, -0.37, 0.93], [0.47, -0.27, 0.81]].map(([x, y, z]) => hd.at(s * x, y, z)), 0.1 * hd.hu, 0.09 * hd.hu, { up: hd.dir([s * 0.2, 0, 1]), root: 0.6, full: 0.4 });
      lockMesh(g, F, [[0.72, 0.1, 0.25], [0.72, -0.15, 0.35], [0.62, -0.34, 0.55], [0.46, -0.34, 0.74]].map(([x, y, z]) => hd.at(s * x, y, z)), 0.12 * hd.hu, 0.05 * hd.hu, { up: hd.dir([s, 0, 0.4]), root: 0.9, full: 0.4 });
    }
    for (const s of [-1, 1]) drawHand(g, B, s, 'fist');
  }
  /* the plate cast with the hooves */
  part(g, 0.004, () => {
    g.push().at(0, 0, -0.08).scale(0.46, 1, 1);
    g.lathe({ profile: [[0, -D], [1.62, -D], [1.62, -D * 0.4], [1.6, -D * 0.15], [1.56, 0], [0, 0]], segments: 96 });
    g.pop();
  });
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
function housings(g, F, C, K, B) {
  const h = K.h;
  const row = (a, us, off) => us.map((u) => K.surface(u, a, off));
  for (const s of [-1, 1]) {
    // the holster cloth: a square flap with a braided edge, pointing down and forward
    const G = [10.9, 10.2, 9.4].map((u, i) => [K.surface(u, s * 8, 0.03), K.surface(u, s * 32, 0.062), K.surface(u + 0.15, s * 56, 0.066), K.surface(u + 0.35 - 0.2 * i, s * (78 + (i === 1 ? 5 : 0)), 0.04)]);
    cloth(g, F, C, G, { n: 3, depth: 0.012 * h, th: 0.005 * h, seed: 3 + s, top: 0.2, back: K.surface(10, 0, -0.2), roll: 1.8, born: 0.2, lean: 0.3, soft: 1.1 });
    // the shabrack behind the leg, its corner drawn out to the flank
    const us = [7.7, 6.6, 5.5, 4.4];
    const R = us.map((u, i) => [K.surface(u + 0.1, s * 5, 0.022), K.surface(u, s * 34, 0.018), K.surface(u - 0.05 * i, s * 50, 0.018), K.surface(u - 0.14 * i, s * (60 + 5 * i), 0.018)]);
    cloth(g, F, C, R, { n: 4, depth: 0.007 * h, th: 0.0045 * h, seed: 13 + s, top: 0.2, back: K.surface(6, 0, -0.2), roll: 1.5, born: 0.5, lean: 0.2, soft: 1.2 });
    // two rows of braid along its hem and the star of the order in the corner
    for (const e of [0.93, 0.78]) {
      const p = us.map((u, i) => K.surface(u - 0.14 * i * e, s * mix(5, 60 + 5 * i, e), 0.03));
      const q = [K.surface(4.45, s * mix(5, 75, e * 0.72), 0.03), K.surface(4.62, s * 34 * e, 0.03), K.surface(4.7, s * 12, 0.03)];
      strapOver(g, F, C, [...p, ...q], 0.014 * h, 0.012 * h);
    }
    star(g, F, C, K.surface(5.3, s * 50, 0.02), 0.042 * h, 0.03);
    boss(g, F, C, K.surface(12.2, s * 96, 0.012), 0.02 * h);
  }
  const bp = [];
  for (const [u, a] of [[10.4, -62], [11.6, -84], [12.5, -108], [13.0, -140], [13.15, 180], [13.0, 140], [12.5, 108], [11.6, 84], [10.4, 62]]) bp.push(K.surface(u, a, 0.01));
  strap(g, F, C, bp, 0.021 * h, 0.006 * h, { groove: true, n: 44 });
  const gi = [];
  for (let i = 0; i <= 12; i++) gi.push(K.surface(9.5, mix(62, 298, i / 12), 0.01));
  strap(g, F, C, gi, 0.026 * h, 0.005 * h, { groove: true, n: 30 });
}
/** A braid that lies over the cloth, `off` above the clay. */
function strapOver(g, F, C, path, w, off) {
  strap(g, F, C, path, w, off * 0.22, { off: off, n: path.length * 5 });
}
/** The star of an order: eight points with a boss. */
function star(g, F, C, p, r, off) {
  const q = C.snap(p, off, 4), N = C.normal(q, 0.03), Y = norm(sub([0, 1, 0], mul(N, N[1]))), X = cross(Y, N);
  const ring = (k, z) => Array.from({ length: 16 }, (_, i) => { const a = (i / 16) * Math.PI * 2, e = k * (i % 2 ? 0.52 : 1); return add(madd(q, N, z * r), add(mul(X, Math.sin(a) * r * e), mul(Y, Math.cos(a) * r * e))); });
  body(g, F, [ring(1, -0.12), ring(1, 0.05), ring(0.03, 0.3)], { k: 0.001 });
  boss(g, F, { snap: (e) => e, normal: () => N }, madd(q, N, r * 0.2), r * 0.3);
}

/** Epaulettes, shoulder scales of the cuirass, the ribbon and the sash with its tassels. */
function uniform(g, F, C, B) {
  const S = (v) => v * B.H, P = (L) => L.map((q) => B.p(...q));
  for (const s of [-1, 1]) {
    const c = B.p(s * 0.132, 0.842, -0.006), X = B.d([s, 0, 0]), Y = B.d([0, 1, 0]), Z = B.d([0, 0, 1]);
    strap(g, F, C, P([[s * 0.05, 0.872, -0.004], [s * 0.085, 0.866, -0.005], [s * 0.118, 0.856, -0.006]]), S(0.034), S(0.005), { n: 10, off: S(0.002) });
    // the crescent and the fringe
    const n = 14;
    for (let i = 0; i < n; i++) {
      const a = mix(-1.75, 1.75, i / (n - 1)), d = add(mul(X, Math.cos(a)), mul(Z, Math.sin(a)));
      const r = add(c, mul(d, S(0.028)));
      strap(g, F, null, [madd(r, Y, S(0.002)), madd(madd(r, d, S(0.012)), Y, -S(0.006)), madd(madd(r, d, S(0.013)), Y, -S(0.04))], S(0.0085), S(0.0035), { free: true, up: d, n: 4 });
    }
    const disc = (r, y) => Array.from({ length: 28 }, (_, i) => { const a = (i / 28) * Math.PI * 2; return madd(add(c, add(mul(X, Math.cos(a) * S(r)), mul(Z, Math.sin(a) * S(r)))), Y, S(y)); });
    body(g, F, [disc(0.039, -0.004), disc(0.041, 0.0), disc(0.039, 0.004), disc(0.026, 0.0085), disc(0.01, 0.011)], { k: 0.002 });
    // the scaled strap that holds breast and back plate together
    strap(g, F, C, P([[s * 0.075, 0.845, -0.05], [s * 0.078, 0.87, -0.005], [s * 0.074, 0.815, 0.055], [s * 0.072, 0.785, 0.09]]), S(0.017), S(0.005), { n: 16, groove: true });
    boss(g, F, C, B.p(s * 0.072, 0.778, 0.09), S(0.0085));
  }
  // the sash round the waist, its knot at the left hip with two long tassels
  strap(g, F, C, round(B, 0.586, 0.106, 0.084, 0.003, 14), S(0.028), S(0.006), { groove: true, n: 40, off: S(0.003) });
  for (const [dx, l, z] of [[0, 0.255, -0.03], [0.016, 0.29, -0.052]]) {
    const a = B.p(0.108 + dx * 0.5, 0.584, z), P1 = [0.02, 0.1, 0.2, l].map((t, i) => add(a, [S(0.02 + dx + 0.008 * i + 0.006 * Math.sin(i * 2.2 + dx * 90)), -S(t), -S(0.012 + 0.018 * i)]));
    strap(g, F, null, [a, ...P1], S(0.034), S(0.0045), { free: true, up: [1, 0.1, 0.25], n: 14, groove: true });
    tassel(g, F, P1[3], S(0.056), S(0.016));
  }
  // the bow of the sash over them
  for (const q of [-1, 1]) strap(g, F, null, [B.p(0.112, 0.585, -0.036), B.p(0.13, 0.6, -0.036 + q * 0.03), B.p(0.134, 0.575, -0.036 + q * 0.045), B.p(0.114, 0.572, -0.036)], S(0.02), S(0.005), { free: true, up: B.d([1, 0, 0]), n: 12 });
  // two bands crossed on the breast: the ribbon of the order and the belt of the pouch
  for (const s of [-1, 1]) {
    const P1 = [[0.05, 0.862, -0.02], [0.06, 0.835, 0.04], [0.035, 0.76, 0.085], [-0.012, 0.69, 0.09], [-0.066, 0.63, 0.06], [-0.098, 0.605, 0.0], [-0.07, 0.62, -0.06], [0.0, 0.7, -0.08], [0.05, 0.8, -0.075], [0.055, 0.85, -0.04]].map(([x, y, z]) => B.p(s * x, y, z));
    strap(g, F, C, P1, S(s > 0 ? 0.017 : 0.024), S(0.004), { n: 46, groove: true, off: S(s > 0 ? 0.004 : 0.001) });
  }
  // the slings of the sword
  for (const [y, z, t] of [[0.584, 0.05, 0.12], [0.584, -0.02, 0.64]]) {
    const a = B.p(0.105, y, z), e = madd(B.p(0.142, 0.528, 0.012), norm([0.05, -1, -0.08]), t), m = add(mul(add(a, e), 0.5), [0.09, -0.03, 0.02]);
    strap(g, F, null, [a, m, e], S(0.009), S(0.003), { free: true, up: [1, 0, 0], n: 8 });
  }
}

/** The helmet of the Horse Guards: a high skull, a peak, a long neck guard, scaled chin straps, a star, the eagle. */
function helmet(g, F, hd) {
  const rows = [[0.18, 0.82, 1.0, 1.04, 0.5], [0.2, 0.86, 1.05, 1.09, 0.1], [0.3, 0.87, 1.06, 1.1, 0], [0.33, 0.83, 1.02, 1.07, 0.4], [0.6, 0.81, 0.99, 1.04, 0], [0.88, 0.71, 0.86, 0.9, 0], [1.1, 0.5, 0.6, 0.62, 0], [1.22, 0.22, 0.26, 0.26, 0], [1.26, 0.0, 0.0, 0.0, 0]];
  shellOf(g, F, hd, rows, { tilt: 0.05 });
  // the peak and the neck guard: a leaf with an upper and an under side
  const leaf = (a0, a1, r) => {
    shellOf(g, F, hd, r, { a0, a1, n: 16, tilt: 0.05 });
    shellOf(g, F, hd, r.map(([y, a, b, c]) => [y - 0.03, a, b, c, 0.7]), { a0, a1, n: 16, tilt: 0.05, flip: true });
  };
  leaf(-66, 66, [[0.06, 0.98, 1.42, 1.3, 0.1], [0.13, 0.95, 1.28, 1.2, 0], [0.24, 0.86, 1.04, 1.08, 0.3]]);
  leaf(104, 256, [[-0.36, 0.95, 1.3, 1.42, 0.1], [-0.18, 0.9, 1.2, 1.24, 0], [0.02, 0.87, 1.1, 1.12, 0], [0.22, 0.85, 1.05, 1.07, 0.3]]);
  {
    for (const s of [-1, 1]) strap(g, F, null, [[0.88, 0.22, 0.1], [0.84, -0.15, 0.2], [0.72, -0.5, 0.42], [0.42, -0.82, 0.68], [0.0, -0.96, 0.78]].map(([x, y, z]) => hd.at(s * x, y, z)), 0.15 * hd.hu, 0.03 * hd.hu, { free: true, up: hd.dir([s, -0.2, 0.3]), n: 14 });
    // the star on the front plate
    const q = hd.at(0, 0.62, 1.0), N = hd.dir([0, 0.25, 1]);
    star(g, F, { snap: (e) => e, normal: () => N }, q, 0.36 * hd.hu, 0);
  }
  const top = hd.at(0, 1.2, -0.03);
  g.push().at(top[0], top[1], top[2]);
  part(g, 0.003, () => g.lathe({ profile: [[0, -0.05], [0.09, -0.05], [0.09, 0], [0.12, 0.05], [0.08, 0.09], [0, 0.1]], segments: 40 }));
  g.pop();
  eagle(g, F, add(top, hd.dir([0, 0.09, 0])), hd);
}

/** The eagle that lights on the helmet: its breast thrown out, the wings raised and swept back, feather by feather. */
function eagle(g, F, o, hd) {
  const at = (x, y, z) => add(o, add(mul(hd.dir([1, 0, 0]), x), add(mul(hd.dir([0, 1, 0]), y), mul(hd.dir([0, 0, 1]), z))));
  const egg = (c, r) => part(g, 0.004, () => { g.push().at(...at(...c)); g.lathe({ profile: Array.from({ length: 9 }, (_, i) => { const a = -Math.PI / 2 + (i / 8) * Math.PI; return [Math.max(0, r[0] * Math.cos(a)), r[1] * Math.sin(a)]; }), segments: 18 }); g.pop(); });
  egg([0, 0.1, 0.0], [0.048, 0.1]);
  egg([0, 0.19, 0.022], [0.034, 0.045]);
  egg([0, 0.245, 0.034], [0.028, 0.032]);
  lockMesh(g, F, [at(0, 0.25, 0.045), at(0, 0.25, 0.075), at(0, 0.232, 0.092)], 0.014, 0.016, { up: hd.dir([0, 1, 0.3]), root: 0.9, full: 0.3, tip: 0.1 });
  for (const s of [-1, 1]) {
    lockMesh(g, F, [at(s * 0.02, 0.06, 0.005), at(s * 0.028, 0.0, 0.03), at(s * 0.03, -0.03, 0.045)], 0.02, 0.02, { up: hd.dir([0, 0, 1]), root: 0.9, full: 0.3, tip: 0.6 });
    for (let i = 0; i < 9; i++) {
      // the arm of the wing rises out and back, the quills hang from it, the longest at the tip
      const t = i / 8, r = at(s * mix(0.035, 0.15, t), mix(0.17, 0.3, Math.sin(t * 1.6)), mix(0.0, -0.09, t)), l = mix(0.12, 0.27, t), d = [s * mix(0.1, 0.45, t), mix(-0.8, -0.35, t), mix(-0.5, -0.85, t)];
      lockMesh(g, F, [0, 0.5, 1].map((q) => add(r, mul(hd.dir(norm(d)), l * q * (1 - 0.08 * q)))), 0.026, 0.011, { up: hd.dir(norm([s, 0.25, 0.3])), ridges: 1, cut: 0.4, root: 0.75, full: 0.5, tip: 0.3 });
      if (i < 8) lockMesh(g, F, [r, add(r, mul(hd.dir(norm(d)), l * 0.42))], 0.024, 0.016, { up: hd.dir(norm([s, 0.25, 0.3])), ridges: 1, root: 0.9, full: 0.4, tip: 0.4 });
    }
    lockMesh(g, F, [at(s * 0.035, 0.17, 0), at(s * 0.09, 0.27, -0.03), at(s * 0.15, 0.31, -0.09)], 0.022, 0.024, { up: hd.dir([s, 0, 0.6]), root: 0.9, full: 0.5, tip: 0.6 });
  }
  for (let i = 0; i < 5; i++) lockMesh(g, F, [at((i - 2) * 0.012, 0.05, -0.03), at((i - 2) * 0.026, -0.01, -0.09), at((i - 2) * 0.036, -0.05, -0.14)], 0.018, 0.01, { up: hd.dir([0, 1, -0.6]), ridges: 1, root: 0.7, full: 0.6, tip: 0.5 });
}
