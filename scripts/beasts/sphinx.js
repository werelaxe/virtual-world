/**
 * The sphinxes pressed in clay: the body of a lying lion (body.js), the face of human.js, and what each wears.
 *
 * - `empire*`: the four of Egyptian Bridge (P. Sokolov, 1826): a woman's bust, a plain hood that hangs close behind
 *   the face and ends in a queue on the back, an iron diadem with gilded buds and drops; gilded are its border, the crest
 *   of feathers and the bars of the two lappets.
 * - `pharaoh*`: the pair of Amenhotep III: the pleated nemes, the uraeus, the double crown, the stump of the beard.
 * - `dacha*`: the small granite sphinxes: the pair in the court of the Stroganov Palace (late 18th century) and the four of
 *   the pier of the Kushelev-Bezborodko dacha, cut after it in 1959-1960: short and stout, a big head in a cloth like a hood.
 *
 * Measured on photographs, in units of `u` (the length from the rump to the paws is 1.87 u).
 */
import { TRUNK, LEGS, TAIL, CROWN } from '../../src/world/landmark/kit/beast/cat.js';
import { TAU, DEG, add, sub, madd, mv, norm, cross, mix, smooth, noise3 } from '../../src/world/landmark/kit/beast/mesh.js';

// The four of the Egyptian Bridge, measured on one photograph from the side: its camera was fitted to the corners of the
// iron plate (2.9 x 1.09 m); points seen on both sides of the figure then agree within 2 mm. From the heel to the toes it
// is 1.7 u; the eyes stand at 0.91 u, the chin at 0.7, the tip of the crest at 1.45, the back at 0.455.
TRUNK.lieEmpire = {
  st: [
    [0.2, -0.87, 0.04, 0.04, 0.04], [0.215, -0.81, 0.14, 0.13, 0.17], [0.225, -0.65, 0.185, 0.19, 0.205], [0.235, -0.4, 0.195, 0.215, 0.215],
    [0.245, -0.16, 0.21, 0.23, 0.225], [0.275, 0.03, 0.225, 0.25, 0.25], [0.33, 0.17, 0.225, 0.22, 0.235], [0.43, 0.24, 0.19, 0.15, 0.15],
    [0.55, 0.255, 0.125, 0.105, 0.11], [0.66, 0.262, 0.1, 0.105, 0.105], [0.8, 0.27, 0.1, 0.1, 0.1],
  ],
  head: [0.5, 0.87], pitch: 0,
};
LEGS.lieEmpire = {
  F: [[0.13, 0.42, 0.2], [0.18, 0.33, 0.3], [0.205, 0.1, 0.2], [0.215, 0.075, 0.55], [0.22, 0.07, 0.635]],
  H: [[0.16, 0.27, -0.68], [0.215, 0.3, -0.54], [0.22, 0.085, -0.82], [0.225, 0.06, -0.61]],
};
TAIL.lieEmpire = [[0, 0.2, -0.82], [0.1, 0.08, -0.885], [0.24, 0.05, -0.89], [0.325, 0.048, -0.8], [0.338, 0.048, -0.62], [0.335, 0.05, -0.44], [0.325, 0.055, -0.3]];
CROWN.lieEmpire = 1.05;

// The pair of Amenhotep III, measured: two photographs of the quay were fitted together through the corners of the slab
// (5.24 m long, 4.5 m to the top of the crown) and points that stand on both sides of the figure; the points agree within 3 px.
// The eyes stand at 0.71 u, the chin at 0.56, the corners of the head-cloth at (0.28, 0.54, 0.275), the ends of the
// lappets at (0.09 to 0.19, 0.28, 0.42), the hips at 0.41, the edge of the slab at 0.29.
TRUNK.liePharaoh = {
  st: [
    [0.2, -0.86, 0.04, 0.04, 0.04], [0.215, -0.8, 0.14, 0.1, 0.14], [0.235, -0.64, 0.165, 0.12, 0.2], [0.255, -0.35, 0.18, 0.14, 0.2],
    [0.275, -0.1, 0.195, 0.145, 0.22], [0.285, 0.06, 0.225, 0.17, 0.24], [0.325, 0.14, 0.235, 0.165, 0.23], [0.42, 0.19, 0.22, 0.14, 0.145],
    [0.5, 0.23, 0.15, 0.12, 0.115], [0.57, 0.25, 0.105, 0.1, 0.1], [0.7, 0.28, 0.11, 0.1, 0.1],
  ],
  head: [0.5, 0.87], pitch: 0,
};
LEGS.liePharaoh = {
  F: [[0.13, 0.38, 0.16], [0.18, 0.3, 0.34], [0.18, 0.115, 0.22], [0.17, 0.085, 0.56], [0.17, 0.08, 0.66]],
  H: [[0.145, 0.25, -0.65], [0.175, 0.18, -0.56], [0.195, 0.08, -0.74], [0.2, 0.065, -0.56]],
};
// (from behind round the corner of the slab and up over the left thigh to the hip)
TAIL.liePharaoh = [[0, 0.18, -0.82], [0.07, 0.08, -0.875], [0.17, 0.045, -0.885], [0.255, 0.05, -0.825], [0.29, 0.095, -0.74], [0.288, 0.175, -0.645], [0.255, 0.27, -0.565], [0.2, 0.34, -0.51], [0.165, 0.36, -0.485]];
CROWN.liePharaoh = 1.05;

// The small granite sphinxes, read off three photographs (from the front, from the front corner, from the side): 1.76 times as
// long as high; the head with its cloth is two fifths of the height, the breast a ball under it.
TRUNK.lieDacha = {
  st: [
    [0.2, -0.86, 0.05, 0.05, 0.05], [0.22, -0.8, 0.15, 0.13, 0.17], [0.24, -0.63, 0.2, 0.17, 0.2], [0.27, -0.36, 0.205, 0.19, 0.22],
    [0.3, -0.12, 0.215, 0.21, 0.235], [0.33, 0.05, 0.235, 0.22, 0.26], [0.38, 0.17, 0.235, 0.2, 0.25], [0.47, 0.23, 0.205, 0.15, 0.17],
    [0.57, 0.255, 0.155, 0.12, 0.13], [0.66, 0.265, 0.13, 0.105, 0.115], [0.8, 0.28, 0.12, 0.1, 0.105],
  ],
  head: [0.5, 0.87], pitch: 0,
};
LEGS.lieDacha = {
  F: [[0.15, 0.4, 0.17], [0.2, 0.31, 0.32], [0.2, 0.12, 0.22], [0.185, 0.09, 0.56], [0.18, 0.085, 0.66]],
  H: [[0.16, 0.26, -0.64], [0.21, 0.24, -0.52], [0.22, 0.085, -0.78], [0.225, 0.065, -0.56]],
};
TAIL.lieDacha = [[0, 0.2, -0.82], [0.1, 0.09, -0.885], [0.22, 0.05, -0.89], [0.3, 0.05, -0.8], [0.32, 0.05, -0.64], [0.32, 0.05, -0.5]];
CROWN.lieDacha = 1.07;

const smooth01 = (t) => Math.max(0, Math.min(1, t));
const mixv = (a, b, t) => [0, 1, 2].map((i) => mix(a[i], b[i], t));

const back1 = [-1, 0, 0];
const P = (u) => (x, y, z) => [x * u, y * u, z * u];
const headAt = (H) => (x, y, z) => add(H.C, mv(H.R, [x * H.hs, y * H.hs, z * H.hs]));
/**
 * A flat ribbon laid on the skin: `pts` near the surface, `st` sections, `lift` metres off it. `more.bars`: that many
 * furrows across it, `more.barDeep` deep, so that raised stripes stay between them.
 */
function ribbon(C, pts, st, lift, more, u, on = C) {
  const q = pts.map((p) => on.onto(p, u));
  // even out what the small forms below do to the direction of the ribbon
  for (let k = 0; k < 2; k++) {
    const c = q.map((a) => ({ ...a }));
    for (let i = 1; i < q.length - 1; i++) {
      q[i] = { p: [0, 1, 2].map((e) => c[i].p[e] * 0.6 + (c[i - 1].p[e] + c[i + 1].p[e]) * 0.2), n: norm([0, 1, 2].map((e) => c[i].n[e] * 0.4 + (c[i - 1].n[e] + c[i + 1].n[e]) * 0.3)) };
    }
  }
  const X = q.map((a, i) => norm(cross(a.n, sub(q[Math.min(q.length - 1, i + 1)].p, q[Math.max(0, i - 1)].p))));
  return () => {
    C.chain(q.map((a) => madd(a.p, a.n, lift)), st, { x: X, n: 6, ...more });
    if (!more.bars) return;
    const len = [0];
    for (let i = 1; i < q.length; i++) len.push(len[i - 1] + Math.hypot(...sub(q[i].p, q[i - 1].p)));
    const all = len[len.length - 1], step = all / more.bars;
    for (let b = 0.5; b < more.bars; b++) {
      const d = b * step;
      let i = 0;
      while (i < q.length - 2 && len[i + 1] < d) i++;
      const t = (d - len[i]) / (len[i + 1] - len[i]);
      const p = mixv(q[i].p, q[i + 1].p, t), n = norm(mixv(q[i].n, q[i + 1].n, t)), x = norm(mixv(X[i], X[i + 1], t));
      let k = 0;
      while (k < st.length - 2 && st[k + 1][0] <= i + t) k++;
      const f = Math.max(0, Math.min(1, (i + t - st[k][0]) / (st[k + 1][0] - st[k][0])));
      const w = mix(st[k][1], st[k + 1][1], f) * 0.8, h = mix(st[k][2] ?? st[k][1], st[k + 1][2] ?? st[k + 1][1], f);
      const c = madd(p, n, lift + h * 0.7);
      C.dent(madd(c, x, -w), [w * 0.12, step * 0.2, 0.03 * u], -more.barDeep, { to: madd(c, x, w), ax: [x, norm(cross(n, x)), n] });
    }
  };
}

/** The hind quarters of the four of the Egyptian Bridge: a thigh like an egg, its knee drawn up to the flank. */
export function empireHaunch(C, S) {
  const u = S.u, p = P(u);
  for (const s of [-1, 1]) {
    // the thigh: from the rump up to the knee, with its own edge against the flank
    C.muscle(p(s * 0.19, 0.17, -0.79), p(s * 0.2, 0.39, -0.52), 0.13 * u, 0.1 * u, [s, 0, 0], { k: 0.03 * u });
    C.ell(p(s * 0.17, 0.29, -0.645), [0.12 * u, 0.135 * u, 0.17 * u], { k: 0.07 * u });
    // what fills the back between the thigh and the heel
    C.ell(p(s * 0.17, 0.12, -0.77), [0.09 * u, 0.1 * u, 0.085 * u], { k: 0.04 * u });
    // the shank under the thigh, the heel, and the tendon that parts them
    C.muscle(p(s * 0.225, 0.045, -0.88), p(s * 0.23, 0.13, -0.6), 0.05 * u, 0.055 * u, [s, 0, 0], { k: 0.022 * u });
    C.dent(p(s * 0.3, 0.135, -0.79), [0.03 * u, 0.018 * u, 0.03 * u], -0.022 * u, { to: p(s * 0.3, 0.205, -0.62) });
    C.dent(p(s * 0.3, 0.12, -0.83), [0.03 * u, 0.014 * u, 0.014 * u], -0.012 * u, { to: p(s * 0.3, 0.17, -0.76) });
  }
}

/** The rim of the diadem: a round that is flat over the brow. `t`: degrees from the front, `d`: metres in units outwards. */
const RIM = { z: 0.24, rx: 0.172, rz: 0.228 };
const rim = (t, y, d = 0) => {
  const a = t * DEG, sn = Math.abs(Math.sin(a)), cs = Math.abs(Math.cos(a));
  const r = ((sn / (RIM.rx + d)) ** 3 + (cs / (RIM.rz + d)) ** 3) ** (-1 / 3);
  return [Math.sin(a) * r, y, RIM.z + Math.cos(a) * r];
};
const along = (rows, t) => {
  const a = Math.abs(t);
  let i = 0;
  while (i < rows.length - 2 && rows[i + 1][0] < a) i++;
  const f = smooth01((a - rows[i][0]) / (rows[i + 1][0] - rows[i][0]));
  return mix(rows[i][1], rows[i + 1][1], f);
};
/** The upper and the lower edge of the diadem over the angle: flat over the brow between two corners, then falling to the ears. */
const EDGE = { up: [[0, 1.074], [17, 1.07], [30, 1.024], [42, 0.99], [54, 0.967], [75, 0.946], [100, 0.928]], low: [[0, 0.967], [42, 0.947], [54, 0.935], [75, 0.922], [100, 0.912]] };
/** The middle of a lappet: from the diadem behind the ear down the hood on to the breast. */
const LAPPET = [[0.166, 1.02, 0.272], [0.172, 0.94, 0.264], [0.176, 0.85, 0.272], [0.177, 0.75, 0.277], [0.167, 0.66, 0.288], [0.158, 0.57, 0.338], [0.153, 0.48, 0.41], [0.156, 0.4, 0.462], [0.16, 0.325, 0.49]];
const LAPPET_W = [[0, 0.019], [1, 0.018], [3, 0.022], [5, 0.028], [8, 0.036]];
/** From here on it hangs free of the neck, over the hollow between the shoulder and the breast, turned out by 36 degrees. */
const LAPPET_X = [0.809, 0, -0.588];

/** The iron part of the head-dress of Egyptian Bridge, and the breast. Called before the face is seen as a whole. */
export function empireDress(C, S, H) {
  const u = S.u, p = P(u);
  const back = [-1, 0, 0];
  // the shoulders: a round boss of its own; the breast of a woman between them
  for (const s of [-1, 1]) {
    C.ell(p(s * 0.178, 0.35, 0.265), [0.102 * u, 0.185 * u, 0.185 * u], { k: 0.045 * u });
    C.muscle(p(s * 0.19, 0.46, 0.27), p(s * 0.215, 0.04, 0.2), 0.125 * u, 0.085 * u, [s, 0, 0], { k: 0.06 * u });
    C.ell(p(s * 0.095, 0.31, 0.39), [0.088 * u, 0.09 * u, 0.093 * u], { k: 0.05 * u });
    C.muscle(p(s * 0.03, 0.555, 0.31), p(s * 0.17, 0.5, 0.29), 0.035 * u, 0.03 * u, [0, 1, 0.4], { k: 0.06 * u });
  }
  C.ell(p(0, 0.42, 0.33), [0.13 * u, 0.13 * u, 0.1 * u], { k: 0.05 * u });
  // what the lappets lie on
  for (const s of [-1, 1]) C.chain([5, 6, 7, 8].map((i) => madd(p(s * LAPPET[i][0], LAPPET[i][1] + (i === 8 ? 0.02 : 0), LAPPET[i][2]), [s * LAPPET_X[2] * -1, 0, LAPPET_X[0]], (i === 8 ? -0.036 : -0.027) * u)), [[0, 0.02 * u, 0.02 * u], [3, 0.024 * u, 0.02 * u]], { x: [s * LAPPET_X[0], 0, LAPPET_X[2]], n: 4, k: 0.06 * u, cap: 0.8 });
  C.ell(p(0, 0.17, 0.27), [0.17 * u, 0.16 * u, 0.13 * u], { k: 0.05 * u });
  C.dent(p(0, 0.46, 0.45), [0.02 * u, 0.03 * u, 0.035 * u], -0.012 * u, { to: p(0, 0.27, 0.46) });
  // the hood: the cap on the skull; behind the ears it falls straight down, close to the neck, and runs out along the
  // spine in a queue
  C.ell(p(0, 0.945, 0.302), [0.166 * u, 0.19 * u, 0.16 * u], { k: 0.012 * u }).ell(p(0, 0.93, 0.235), [0.164 * u, 0.185 * u, 0.095 * u], { k: 0.05 * u });
  C.chain([p(0, 0.95, 0.218), p(0, 0.86, 0.206), p(0, 0.75, 0.19), p(0, 0.65, 0.13), p(0, 0.54, 0.01), p(0, 0.41, -0.15), p(0, 0.33, -0.3)], [[0, 0.152 * u, 0.068 * u], [1, 0.16 * u, 0.07 * u], [2, 0.17 * u, 0.078 * u], [3, 0.19 * u, 0.095 * u], [4, 0.19 * u, 0.105 * u], [5, 0.14 * u, 0.095 * u], [6, 0.08 * u, 0.09 * u]], { x: back, n: 7, k: 0.05 * u, cap: 0.6 });
  // (between it and the shoulder blade there is flesh, no gap)
  for (const s of [-1, 1]) C.ell(p(s * 0.15, 0.4, 0.05), [0.09 * u, 0.12 * u, 0.15 * u], { k: 0.09 * u }).ell(p(s * 0.15, 0.49, 0.15), [0.07 * u, 0.07 * u, 0.1 * u], { k: 0.06 * u });
  for (const s of [-1, 1]) C.chain([p(s * 0.12, 0.95, 0.22), p(s * 0.13, 0.86, 0.206), p(s * 0.136, 0.74, 0.205), p(s * 0.145, 0.63, 0.215), p(s * 0.15, 0.54, 0.22)], [[0, 0.036 * u, 0.05 * u], [2, 0.044 * u, 0.056 * u], [4, 0.06 * u, 0.07 * u]], { x: back, n: 5, k: 0.03 * u, cap: 0.5 });
  // its hem: from the lappets over the top of the shoulders to the queue
  C.cloth(p(-0.4, 0.38, -0.36), p(0.4, 1.4, 0.4), 0.011 * u, (x, y, z) => {
    const X = Math.abs(x) / u, Y = y / u, Z = z / u;
    const w = mix(0.04, 0.32, smooth(-0.24, 0.2, Z));
    const front = mix(0.262, 0.3, smooth(0.75, 0.6, Y));
    return smooth(-0.013, 0.013, w - X) * smooth(-0.27, -0.245, Z) * smooth(0.013, -0.013, Z - front) * smooth(0.535, 0.56, Y + 0.6 * Math.max(0, 0.12 - Z)) * smooth(1.13, 1.09, Y);
  });
  // the edge of the shoulder blade: a half-moon round the back of the shoulder that ends in a tongue
  C.cloth(p(-0.45, 0.2, -0.05), p(0.45, 0.6, 0.36), 0.012 * u, (x, y, z) => {
    const X = Math.abs(x) / u, Y = y / u, Z = z / u;
    const q = Math.hypot((Y - 0.375) / 0.165, (Z - 0.25) / 0.245);
    return smooth(1.035, 0.965, q) * smooth(0.262, 0.288, Y) * smooth(0.1, 0.14, X) * smooth(0.05, -0.05, Z - mix(0.09, 0.28, smooth(0.42, 0.53, Y)));
  });
  // the iron band of the diadem
  const T = Array.from({ length: 41 }, (_, i) => mix(-92, 92, i / 40));
  C.chain(T.map((t) => p(...rim(t, (along(EDGE.up, t) + along(EDGE.low, t)) / 2, 0.002))), T.map((t, i) => [i, ((along(EDGE.up, t) - along(EDGE.low, t)) / 2) * u, 0.013 * u]), { x: [0, 1, 0], n: 1, k: 0.003 * u, cap: 0.4 });
  void H;
}

/** The gilded parts: `B.C` is the clay of the iron. */
export function empireGold(C, B) {
  const u = B.u, on = B.C, p = P(u);
  on.table = null;
  const run = [];
  const T = Array.from({ length: 49 }, (_, i) => mix(-88, 88, i / 48));
  // the upper border of the diadem
  run.push(() => C.chain(T.map((t) => p(...rim(t, along(EDGE.up, t) - 0.004, 0.01))), [[0, 0.0105 * u, 0.012 * u], [24, 0.0125 * u, 0.013 * u], [48, 0.0105 * u, 0.012 * u]], { x: [0, 1, 0], n: 1, cap: 0.4 }));
  // on the iron band: lotus buds over the brow, half round drops to the ears
  const place = (t, f) => {
    const y = mix(along(EDGE.low, t), along(EDGE.up, t), f), q = on.onto(p(...rim(t, y, 0.014)), u);
    const X = norm(cross([0, 1, 0], q.n)), Y = cross(q.n, X);
    return { c: madd(q.p, q.n, 0.001 * u), ax: [X, Y, q.n], n: q.n };
  };
  const drop = (t, f, r) => run.push(() => {
    const q = place(t, f);
    C.ell(madd(q.c, q.n, 0.002 * u), [r * u, r * 0.95 * u, 0.01 * u], { ax: q.ax, k: 0.001 * u });
    C.box(madd(q.c, q.ax[1], -r * 0.95 * u), [r * 1.3 * u, r * 0.6 * u, 0.03 * u], { ax: q.ax, k: 0.001 * u, cut: true });
  });
  for (const s of [-1, 1]) {
    for (const t of [40, 50, 61, 73, 85]) drop(s * t, 0.55, 0.0125);
    drop(s * 30, 0.5, 0.0125);
  }
  drop(0, 0.72, 0.0125);
  for (const t of [-16, 16]) {
    drop(t, 0.72, 0.0175);
    run.push(() => {
      const q = place(t, 0.72), at = (x, y) => on.onto(madd(madd(q.c, q.ax[0], x * u), q.ax[1], y * u), u).p;
      for (const s of [-1, 1]) C.chain([at(s * 0.008, -0.006), at(s * 0.015, -0.034), at(s * 0.027, -0.053)], [[0, 0.0045 * u], [2, 0.006 * u]], { n: 2, k: 0.001 * u });
      C.chain([at(-0.015, -0.034), at(0.015, -0.034)], [[0, 0.0042 * u], [1, 0.0042 * u]], { n: 1, k: 0.001 * u });
    });
  }
  // the lappets: from the diadem behind the ears down the hood and on to the breast; the gilding lies in bars across
  for (const s of [-1, 1]) {
    const q = LAPPET.map((v) => on.onto(p(s * v[0], v[1], v[2]), u));
    for (let k = 0; k < 2; k++) {
      const c = q.map((a) => ({ ...a }));
      for (let i = 1; i < q.length - 1; i++) q[i] = { p: [0, 1, 2].map((e) => c[i].p[e] * 0.6 + (c[i - 1].p[e] + c[i + 1].p[e]) * 0.2), n: norm([0, 1, 2].map((e) => c[i].n[e] * 0.4 + (c[i - 1].n[e] + c[i + 1].n[e]) * 0.3)) };
    }
    // (its lower half hangs free: there the points and the turn are given)
    const free = (i) => smooth(4, 6, i), hung = LAPPET.map((v) => p(s * v[0], v[1], v[2]));
    const along1 = (i) => sub(q[Math.min(q.length - 1, i + 1)].p, q[Math.max(0, i - 1)].p);
    q.forEach((a, i) => (a.p = mixv(a.p, hung[i], free(i))));
    const X = q.map((a, i) => {
      const x = norm(cross(a.n, along1(i))), to = [s * LAPPET_X[0], 0, LAPPET_X[2]];
      return norm(mixv(x[0] * to[0] + x[2] * to[2] < 0 ? x.map((e) => -e) : x, to, free(i)));
    });
    q.forEach((a, i) => {
      const n = norm(cross(along1(i), X[i]));
      a.n = n[0] * s + n[2] < 0 ? n.map((e) => -e) : n;
    });
    run.push(() => {
      C.chain(q.map((a) => madd(a.p, a.n, 0.003 * u)), LAPPET_W.map((r) => [r[0], r[1] * u, 0.011 * u]), { x: X, n: 6, cap: 0.15 });
      const len = [0];
      for (let i = 1; i < q.length; i++) len.push(len[i - 1] + Math.hypot(...sub(q[i].p, q[i - 1].p)));
      const all = len[len.length - 1], bars = 25, step = all / bars;
      for (let b = 0.5; b < bars - 0.3; b++) {
        const d = b * step;
        let i = 0;
        while (i < q.length - 2 && len[i + 1] < d) i++;
        const t = (d - len[i]) / (len[i + 1] - len[i]);
        const c = mixv(q[i].p, q[i + 1].p, t), n = norm(mixv(q[i].n, q[i + 1].n, t)), x = norm(mixv(X[i], X[i + 1], t));
        let k = 0;
        while (k < LAPPET_W.length - 2 && LAPPET_W[k + 1][0] <= i + t) k++;
        const w = mix(LAPPET_W[k][1], LAPPET_W[k + 1][1], smooth01((i + t - LAPPET_W[k][0]) / (LAPPET_W[k + 1][0] - LAPPET_W[k][0])));
        // (a slit right through the gold: the iron of the hood shows in it)
        C.box(c, [w * 0.74 * u, step * 0.2, 0.04 * u], { ax: [x, cross(n, x), n], round: 0.002 * u, k: 0.0015 * u, cut: true });
      }
    });
  }
  // the crest: over the border a row of shells that grows, towards the middle, into the feathers of a tall plume. The plume
  // is folded like a leaf: its spine stands forward and bends back at the tip, the feathers sweep out and back from it
  for (const s of [-1, 1]) [[79, 0.017, 0.017], [68, 0.018, 0.02], [57.5, 0.0185, 0.023], [47.5, 0.019, 0.027], [38.5, 0.02, 0.031]].forEach(([t, w, h]) => run.push(() => {
    const y = along(EDGE.up, s * t) + h * 0.75, c = rim(s * t, y, -0.004), e = rim(s * t + 1, y, -0.004), X = norm(sub(e, c));
    C.ell(p(...c), [w * u, h * u, 0.015 * u], { ax: [X, [0, 1, 0], cross(X, [0, 1, 0])], k: 0.002 * u });
  }));
  const spine = [[0, 1.055, 0.446], [0, 1.175, 0.449], [0, 1.25, 0.446], [0, 1.32, 0.43], [0, 1.39, 0.402], [0, 1.44, 0.38]];
  run.push(() => {
    // what is behind the feathers
    C.chain(spine.map((q, i) => p(q[0], q[1], q[2] - [0.02, 0.018, 0.014, 0.01, 0.006, 0][i])), [[0, 0.075 * u, 0.02 * u], [1, 0.042 * u, 0.02 * u], [2, 0.028 * u, 0.018 * u], [3, 0.02 * u, 0.016 * u], [4, 0.016 * u, 0.014 * u], [5, 0.011 * u, 0.011 * u]], { x: back1, n: 5, k: 0.002 * u, cap: 0.8 });
    for (const s of [-1, 1]) {
      // from the outer feathers to the inner ones: each lies on the one before. Foot x y z, tip x y z, half width
[[0.1, 1.04, 0.44, 0.108, 1.105, 0.392, 0.021], [0.078, 1.05, 0.448, 0.084, 1.135, 0.4, 0.022], [0.056, 1.06, 0.453, 0.062, 1.17, 0.41, 0.023], [0.036, 1.07, 0.456, 0.045, 1.215, 0.413, 0.022], [0.022, 1.1, 0.458, 0.034, 1.265, 0.414, 0.019], [0.012, 1.17, 0.456, 0.024, 1.32, 0.404, 0.016], [0.008, 1.25, 0.446, 0.016, 1.38, 0.383, 0.013]].forEach(([x0, y0, z0, x1, y1, z1, w]) => {
        const side = norm([s * 0.7, 0, -0.7]);
        const m = (a, b, c) => p(s * mix(x0, x1, a), mix(y0, y1, b), mix(z0, z1, c));
        C.chain([m(0, 0, 0), m(0.7, 0.4, 0.12), m(1, 0.8, 0.55), m(1, 1, 1)], [[0, w * 0.7 * u, 0.012 * u], [1, w * u, 0.0135 * u], [2, w * u, 0.0125 * u], [3, w * 0.5 * u, 0.009 * u]], { x: side, n: 4, k: 0.002 * u, cap: 0.9 });
      });
    }
    C.chain(spine.map((q) => p(q[0], q[1], q[2] + 0.004)), [[0, 0.013 * u, 0.017 * u], [3, 0.011 * u, 0.013 * u], [5, 0.007 * u, 0.007 * u]], { x: back1, n: 5, k: 0.003 * u });
  });
  for (const fn of run) fn();
  return { u };
}

/**
 * The hind quarters of the pharaoh's lion, before the paws are laid down: on either side an upright thigh that leans
 * forward, its hip a boss of its own over the line of the back; in front of it the flank ends in a sharp edge that
 * falls from the hip to the paw, and under the edge there is a hollow.
 */
export function pharaohHaunch(C, S) {
  const u = S.u, p = P(u);
  for (const s of [-1, 1]) {
    C.chain([p(s * 0.195, 0.05, -0.735), p(s * 0.195, 0.17, -0.69), p(s * 0.165, 0.29, -0.635), p(s * 0.148, 0.335, -0.62)], [[0, 0.075 * u, 0.125 * u], [1, 0.082 * u, 0.14 * u], [2, 0.07 * u, 0.105 * u], [3, 0.055 * u, 0.075 * u]], { x: [1, 0, 0], k: 0.03 * u, n: 4, cap: 0.7 });
    // between the thigh and the tail there is stone, no gap
    C.ell(p(s * 0.09, 0.08, -0.79), [0.11 * u, 0.09 * u, 0.075 * u], { k: 0.03 * u });
    const a = -41 * DEG, ax = [[1, 0, 0], [0, Math.cos(a), -Math.sin(a)], [0, Math.sin(a), Math.cos(a)]];
    // the corner of this box is the hollow: its upper side the edge of the flank, its back the front of the thigh
    const h = [0.12 * u, 0.065 * u, 0.12 * u], tip = p(s * 0.24, 0.225, -0.445);
    C.box([0, 1, 2].map((i) => tip[i] - ax[1][i] * h[1] + ax[2][i] * h[2]), h, { ax, k: 0.012 * u, round: 0.006 * u, cut: true });
  }
}

/**
 * The nemes, the crowns, the uraeus and the broken beard of Amenhotep III. The head-cloth is what makes the outline: a
 * high smooth cap from the brow into the crown; behind the ears a flat sheet that widens in one straight line from the
 * crown to two corners, cut across by fine pleats; from the corners the cloth sweeps in and falls on the breast in two
 * broad lappets.
 */
export function pharaohDress(C, S, H) {
  const u = S.u, p = P(u), h = headAt(H), hs = H.hs;
  const back = [-1, 0, 0];
  // the shoulders: round, high and close under the corners of the cloth; the breast before them
  for (const s of [-1, 1]) C.ell(p(s * 0.165, 0.365, 0.19), [0.112 * u, 0.14 * u, 0.175 * u], { k: 0.06 * u });
  C.ell(p(0, 0.255, 0.23), [0.2 * u, 0.16 * u, 0.2 * u], { k: 0.06 * u });
  C.ell(p(0, 0.14, 0.29), [0.185 * u, 0.2 * u, 0.17 * u], { k: 0.07 * u });
  // the cap
  C.ell(p(0, 0.812, 0.278), [0.15 * u, 0.16 * u, 0.196 * u], { k: 0.04 * u });
  // the sheet behind the ears. `edge(y)`: its half width; its front stands in the plane z = 0.285
  const edge = (y) => mix(0.283, 0.16, smooth01((y - 0.538) / (0.885 - 0.538)));
  C.chain([p(0, 0.885, 0.25), p(0, 0.538, 0.25)], [[0, edge(0.885) * u, 0.05 * u, 0.034 * u], [1, edge(0.538) * u, 0.05 * u, 0.034 * u]], { x: back, n: 1, k: 0.004 * u, cap: 0.05 });
  // the cloth behind it, gathered to the queue
  C.chain([p(0, 0.89, 0.245), p(0, 0.81, 0.215), p(0, 0.68, 0.2), p(0, 0.56, 0.17), p(0, 0.47, 0.1)], [[0, 0.136 * u, 0.105 * u, 0.09 * u], [1, 0.152 * u, 0.125 * u, 0.07 * u], [2, 0.158 * u, 0.115 * u, 0.06 * u], [3, 0.14 * u, 0.085 * u, 0.06 * u], [4, 0.09 * u, 0.05 * u, 0.05 * u]], { x: back, n: 6, k: 0.02 * u, cap: 0.2 });
  // the pleats: fine furrows straight across the sheet, in front and behind
  const rows = 24;
  for (let i = 0; i < rows; i++) {
    const y = mix(0.862, 0.552, i / (rows - 1)), w = edge(y);
    for (const s of [-1, 1]) {
      const front = [0.52, 0.68, 0.84, 0.97].map((q) => p(s * w * q, y, 0.25 + 0.034 * Math.sqrt(1 - q * q)));
      const behind = [0.3, 0.55, 0.8, 0.97].map((q) => p(s * w * q, y, 0.25 - 0.05 * Math.sqrt(1 - q * q) - 0.09 * Math.max(0, 0.75 - q)));
      for (const line of [front, behind]) C.crease(line, [0.02 * u, 0.0044 * u, 0.02 * u], -0.0026 * u);
    }
  }
  C.table = null;
  const run = [];
  for (const s of [-1, 1]) {
    // under the last pleat the same cloth goes on smooth: as wide as the sheet at the corners, then the edge sweeps in and
    // the lappet falls on the breast to a square end
    // (few and long pieces: a wide flat strip cut short swells at every joint)
    const lay = [[0.158, 0.455, 0.37], [0.143, 0.35, 0.43], [0.139, 0.283, 0.46]].map((q) => {
      const a = C.onto(p(s * q[0], q[1], q[2]), u);
      return { p: madd(a.p, a.n, 0.005 * u), n: a.n };
    });
    const q = [{ p: p(s * 0.189, 0.556, 0.265), n: norm([s * 0.1, 0.3, 0.95]) }, ...lay];
    const X = q.map((a, i) => norm(cross(a.n, sub(q[Math.min(q.length - 1, i + 1)].p, q[Math.max(0, i - 1)].p))));
    run.push(() => C.chain(q.map((a) => a.p), [[0, 0.093 * u, 0.019 * u, 0.02 * u], [1, 0.059 * u, 0.017 * u, 0.03 * u], [2, 0.052 * u, 0.015 * u, 0.03 * u], [3, 0.05 * u, 0.014 * u, 0.03 * u]], { x: X, n: 1, smoothPts: false, k: 0.003 * u, cap: 0.05 }));
  }
  // the line of the band low on the brow, from one ear to the other: hardly raised
  const N = 20;
  run.push(ribbon(C, Array.from({ length: N + 1 }, (_, i) => {
    const a = mix(-80, 80, i / N) * DEG;
    return p(Math.sin(a) * 0.17, 0.762 + 0.034 * Math.cos(a), 0.28 + Math.cos(a) * 0.23);
  }), [[0, 0.006 * u, 0.003 * u], [N / 2, 0.005 * u, 0.0014 * u], [N, 0.006 * u, 0.003 * u]], -0.0004 * u, { n: 2 }, u));
  // the plaited queue down the back
  run.push(ribbon(C, [p(0, 0.56, 0.02), p(0, 0.48, 0.0), p(0, 0.45, -0.1), p(0, 0.43, -0.22)], [[0, 0.06 * u, 0.02 * u], [3, 0.045 * u, 0.018 * u]], 0.004 * u, { n: 6, cap: 0.2, bars: 9, barDeep: 0.006 * u }, u));
  for (const fn of run) fn();
  // the fine pleats of the cap where it turns back over the temples
  C.table = null;
  const temple = [];
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) {
    const a = (62 + i * 5.2) * DEG, b = (74 + i * 2.6) * DEG;
    temple.push([[a, 0.884, 0.152], [mix(a, b, 0.45), 0.85, 0.16], [b, 0.8, 0.165]].map(([t, y, w]) => C.onto(p(s * w * Math.sin(t), y, 0.278 + Math.cos(t) * 0.2), u).p));
  }
  for (const l of temple) C.crease(l, [0.012 * u, 0.02 * u, 0.0042 * u], -0.0022 * u);
  // the uraeus: the coil to either side, the raised body, flat and broad with its hood (the head is broken off)
  C.table = null;
  const cap = (x, y) => p(x, y, 0.29 + 0.196 * Math.sqrt(Math.max(0.05, 1 - (x / 0.15) ** 2 - ((y - 0.812) / 0.16) ** 2)));
  const body = [0.785, 0.812, 0.85, 0.89].map((y) => C.onto(cap(0, y), u));
  C.table = null;
  C.chain(body.map((q, i) => madd(q.p, q.n, [0.001, 0.003, 0.004, 0.002][i] * u)), [[0, 0.014 * u, 0.01 * u], [1, 0.021 * u, 0.011 * u], [2, 0.023 * u, 0.011 * u], [3, 0.017 * u, 0.01 * u]], { k: 0.004 * u, n: 4, x: [1, 0, 0], cap: 0.3 });
  for (const s of [-1, 1]) {
    const c = [[0.012, 0.862], [0.034, 0.882], [0.066, 0.878], [0.078, 0.86], [0.06, 0.846], [0.036, 0.85]].map((q) => C.onto(cap(s * q[0], q[1]), u));
    C.table = null;
    C.chain(c.map((v) => madd(v.p, v.n, 0.0005 * u)), [[0, 0.0085 * u], [5, 0.0055 * u]], { k: 0.004 * u, n: 4 });
  }
  // the beard: broken away and the chin with it. What is left is one straight band of coarse broken stone, square to the
  // front, from under the lower lip down the throat, that runs out on the breast
  // (the noise is as wide across as it is along: drawn out along the band it reads as hair)
  const rough = (t, a) => 0.0085 * u * Math.abs(Math.sin(2 * a)) ** 1.5 * (t < 5 ? 1 : 0.4)
    + 0.0042 * u * noise3(t * 3.1, 2.4 * Math.sin(a) + 3.2, 2.4 * Math.cos(a) + 1.7) + 0.0034 * u * noise3(t * 6.7 + 5, 5.2 * Math.sin(a), 5.2 * Math.cos(a));
  C.ell(p(0, 0.553, 0.476), [0.05 * u, 0.026 * u, 0.022 * u], { k: 0.004 * u, cut: true });
  C.chain([p(0, 0.597, 0.432), p(0, 0.56, 0.413), p(0, 0.515, 0.385), p(0, 0.455, 0.362), p(0, 0.39, 0.358), p(0, 0.33, 0.37), p(0, 0.27, 0.39)],
    [[0, 0.034 * u, 0.028 * u, 0.03 * u], [1, 0.036 * u, 0.033 * u, 0.03 * u], [2, 0.03 * u, 0.045 * u, 0.03 * u], [3, 0.0265 * u, 0.052 * u, 0.03 * u], [4, 0.0265 * u, 0.05 * u, 0.03 * u], [5, 0.027 * u, 0.041 * u, 0.03 * u], [6, 0.027 * u, 0.026 * u, 0.03 * u]],
    { x: back, k: 0.006 * u, n: 8, cap: 0.3, disp: rough });
  // the red crown: a drum that widens upwards to a plain edge; the white one stands inside it, a tall cone with its knob
  // that leans back, and behind it the stub of the red crown's tall back
  C.chain([p(0, 0.9, 0.288), p(0, 1.03, 0.289), p(0, 1.14, 0.29)], [[0, 0.148 * u, 0.15 * u], [1, 0.161 * u, 0.163 * u], [2, 0.182 * u, 0.184 * u]], { x: back, n: 1, smoothPts: false, cap: 0.03, k: 0.003 * u });
  C.crease(Array.from({ length: 33 }, (_, i) => p(0.164 * Math.sin((i / 32) * TAU), 1.03, 0.289 + 0.166 * Math.cos((i / 32) * TAU))), [0.018 * u, 0.0065 * u, 0.018 * u], -0.004 * u);
  C.chain([p(0, 1.12, 0.287), p(0, 1.18, 0.285), p(0, 1.248, 0.273), p(0, 1.313, 0.255), p(0, 1.362, 0.235), p(0, 1.4, 0.22), p(0, 1.435, 0.21), p(0, 1.468, 0.205)], [[0, 0.14 * u], [1, 0.13 * u], [2, 0.108 * u], [3, 0.079 * u], [4, 0.053 * u], [5, 0.039 * u], [6, 0.038 * u], [7, 0.03 * u]], { x: back, n: 6, cap: 0.6, k: 0.003 * u });
  // behind the cone what is left of the back of the red crown
  C.box(p(0, 1.24, 0.186), [0.036 * u, 0.125 * u, 0.042 * u], { k: 0.008 * u, round: 0.008 * u });
  C.box(p(0, 1.4, 0.158), [0.031 * u, 0.062 * u, 0.017 * u], { k: 0.004 * u, round: 0.007 * u });
  // the lines the carver cut round the shoulder and the ribs
  C.table = null;
  const cuts = [];
  for (const s of [-1, 1]) {
    cuts.push(ribbon(C, [[0.25, 0.4, 0.06], [0.26, 0.31, 0.0], [0.26, 0.21, -0.02], [0.26, 0.12, 0.04]].map((q) => p(s * q[0], q[1], q[2])), [[0, 0.004 * u], [1, 0.008 * u], [3, 0.004 * u]], 0, { cut: true, k: 0.02 * u }, u));
  }
  for (const fn of cuts) fn();
}

/** The thigh of a small granite sphinx: an egg with a doubled edge against the flank. */
export function dachaHaunch(C, S) {
  const u = S.u, p = P(u);
  for (const s of [-1, 1]) {
    C.ell(p(s * 0.175, 0.23, -0.63), [0.115 * u, 0.185 * u, 0.215 * u], { k: 0.03 * u });
    C.ell(p(s * 0.17, 0.1, -0.74), [0.11 * u, 0.1 * u, 0.11 * u], { k: 0.04 * u });
    // the second line: a roll of the flank laid round the front of the thigh
    C.chain([p(s * 0.2, 0.38, -0.5), p(s * 0.215, 0.3, -0.41), p(s * 0.22, 0.2, -0.385), p(s * 0.215, 0.1, -0.41)], [[0, 0.02 * u, 0.03 * u], [1, 0.03 * u, 0.034 * u], [3, 0.03 * u, 0.03 * u]], { k: 0.02 * u, n: 6 });
  }
}

/**
 * The head-cloth of the small granite sphinxes: a hood with a thick rolled edge from ear to ear over the brow; behind
 * the ears it hangs straight down in one mass that goes over into the back; before the shoulders two short broad lappets
 * with square ends, cut across by a few furrows, and a plain band from the one to the other. `o.lappet`: 1 = the longer ones of the Stroganov Palace. `o.stripes`: the cloth is
 * pleated from the brow to the nape (Stroganov Palace).
 */
export function dachaDress(C, S, H, o = {}) {
  const u = S.u, p = P(u);
  // the breast: a ball between round shoulders
  C.ell(p(0, 0.32, 0.27), [0.225 * u, 0.2 * u, 0.21 * u], { k: 0.06 * u });
  C.ell(p(0, 0.16, 0.26), [0.2 * u, 0.2 * u, 0.2 * u], { k: 0.12 * u });
  for (const s of [-1, 1]) C.ell(p(s * 0.17, 0.36, 0.17), [0.12 * u, 0.15 * u, 0.18 * u], { k: 0.06 * u });
  // short round toes: the instep reaches far over them
  for (const s of [-1, 1]) C.ell(p(s * 0.18, 0.06, 0.68), [0.086 * u, 0.075 * u, 0.12 * u], { k: 0.02 * u }).ell(p(s * 0.225, 0.05, -0.5), [0.072 * u, 0.056 * u, 0.1 * u], { k: 0.02 * u });
  // the hood: over the skull, down the nape and out along the back
  C.ell(p(0, 0.9, 0.25), [0.176 * u, 0.176 * u, 0.19 * u], { k: 0.03 * u });
  C.ell(p(0, 0.94, 0.29), [0.17 * u, 0.115 * u, 0.135 * u], { k: 0.02 * u });
  C.chain([p(0, 0.92, 0.19), p(0, 0.8, 0.165), p(0, 0.68, 0.16), p(0, 0.57, 0.12), p(0, 0.49, 0.0), p(0, 0.44, -0.14)],
    [[0, 0.165 * u, 0.1 * u, 0.1 * u], [1, 0.18 * u, 0.09 * u, 0.09 * u], [2, 0.195 * u, 0.09 * u, 0.09 * u], [3, 0.205 * u, 0.1 * u, 0.09 * u], [4, 0.17 * u, 0.09 * u, 0.09 * u], [5, 0.1 * u, 0.07 * u, 0.07 * u]], { x: back1, k: 0.02 * u, cap: 0.3 });
  // its sides: broad sheets behind the ears that stand out past them, down on the shoulders
  for (const s of [-1, 1]) C.chain([p(s * 0.12, 1.0, 0.24), p(s * 0.165, 0.9, 0.22), p(s * 0.178, 0.78, 0.2), p(s * 0.18, 0.68, 0.205), p(s * 0.175, 0.59, 0.24)],
    [[0, 0.03 * u, 0.05 * u], [1, 0.034 * u, 0.05 * u], [2, 0.042 * u, 0.046 * u], [4, 0.05 * u, 0.056 * u]], { x: back1, k: 0.02 * u, n: 4 });
  // the thick roll of its edge: one arch from shoulder to shoulder, over the brow and outside the ears
  const arch = [[0.2, 0.6, 0.262], [0.208, 0.69, 0.236], [0.206, 0.78, 0.232], [0.194, 0.87, 0.258], [0.166, 0.94, 0.318], [0.112, 0.98, 0.385], [0.05, 0.998, 0.42]];
  const roll = [...arch.map((q) => p(-q[0], q[1], q[2])), p(0, 1.002, 0.428), ...arch.slice().reverse().map((q) => p(q[0], q[1], q[2]))];
  C.chain(roll, [[0, 0.02 * u, 0.02 * u], [4, 0.026 * u, 0.026 * u], [7, 0.028 * u, 0.028 * u], [10, 0.026 * u, 0.026 * u], [14, 0.02 * u, 0.02 * u]], { k: 0.01 * u, n: 4 });
  C.table = null;
  const run = [];
  // the band across the breast, then the lappets over its ends
  const M = 12;
  run.push(ribbon(C, Array.from({ length: M + 1 }, (_, i) => {
    const x = mix(-0.15, 0.15, i / M);
    return p(x, 0.505 - 0.02 * Math.cos((x / 0.15) * 1.4), 0.46);
  }), [[0, 0.016 * u, 0.009 * u], [M, 0.016 * u, 0.009 * u]], 0.001 * u, { n: 2 }, u));
  for (const s of [-1, 1]) {
    run.push(ribbon(C, [[0.17, 0.635, 0.3], [0.174, 0.58, 0.35], [0.168, 0.53, 0.4], [0.162, 0.475, 0.44], [0.16, 0.43 - 0.07 * (o.lappet || 0), 0.458 + 0.01 * (o.lappet || 0)]].map((q) => p(s * q[0], q[1], q[2])),
      [[0, 0.06 * u, 0.016 * u], [2, 0.066 * u, 0.016 * u], [4, 0.07 * u, 0.016 * u]], 0.004 * u, { n: 1, smoothPts: false, cap: 0.06, k: 0.003 * u, bars: 5 + 2 * (o.lappet || 0), barDeep: 0.006 * u }, u));
  }
  for (const fn of run) fn();
  if (o.stripes) {
    // the pleats of the cloth: from the edge back over the crown, and down behind the ears
    C.table = null;
    const lines = [];
    for (let i = -7; i <= 7; i++) {
      const a = (i / 7) * 80 * DEG;
      lines.push([0.56, 0.3, -0.05, -0.45, -0.85].map((q) => {
        const w = Math.sqrt(Math.max(0, 1 - q * q));
        return C.onto(p(Math.sin(a) * 0.172 * w, 0.9 + Math.cos(a) * 0.172 * w, 0.275 + q * 0.2), u).p;
      }));
    }
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) {
      const y = 0.83 - i * 0.045;
      lines.push([0.29, 0.24, 0.17, 0.1].map((z) => C.onto(p(s * 0.24, y - (0.29 - z) * 0.2, z), u).p));
    }
    for (const l of lines) C.crease(l, [0.018 * u, 0.0055 * u, 0.018 * u], -0.0045 * u);
  }
}
