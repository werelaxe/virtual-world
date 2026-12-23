/**
 * The sphinxes pressed in clay: the body of a lying lion (body.js), the face of human.js, and what each wears.
 *
 * - `empire*`: the four of Egyptian Bridge (P. Sokolov, 1826) and the two of the Malaya Nevka: a woman's bust, a hood of one
 *   stiff cloth, half as wide again as the head, whose two flaps part over a tongue on the spine, an iron diadem with gilded
 *   buds and drops; gilded are its border, the crest of feathers and the bars of the two lappets.
 * - `pharaoh*`: the pair of Amenhotep III: the pleated nemes, the uraeus, the double crown, the stump of the beard.
 * - `dacha*`: the small granite sphinxes: the pair in the court of the Stroganov Palace (late 18th century) and the four of
 *   the pier of the Kushelev-Bezborodko dacha, cut after it in 1959-1960: short and stout, a big head in a cloth like a hood.
 *
 * Measured on photographs, in units of `u` (the length from the rump to the paws is 1.87 u).
 */
import { TRUNK, LEGS, TAIL, CROWN } from '../../src/world/landmark/kit/beast/cat.js';
import { TAU, DEG, add, sub, madd, mv, norm, cross, mix, smooth, noise3 } from '../../src/world/landmark/kit/beast/mesh.js';

// The four of the Egyptian Bridge and the two of the Malaya Nevka, cast in the same mould: five photographs (both sides, the
// back, two from the front) were fitted together through seventeen points of the figure; they agree within 2 to 5 px of 960,
// and the edges of the head-cloth followed from two sides meet within 1 mm. From the rump to the toes it is 2 u, the lips stand
// at 0.82 u, the diadem ends at 1.12, the back lies at 0.47, the tip of the crest at 1.46.
TRUNK.lieEmpire = {
  st: [
    [0.1, -1.085, 0.06, 0.03, 0.08], [0.17, -1.055, 0.115, 0.055, 0.13], [0.19, -0.98, 0.16, 0.15, 0.17], [0.205, -0.9, 0.19, 0.218, 0.2],
    [0.22, -0.75, 0.2, 0.252, 0.21], [0.225, -0.58, 0.2, 0.245, 0.21], [0.235, -0.4, 0.22, 0.235, 0.215], [0.245, -0.16, 0.245, 0.24, 0.225],
    [0.275, 0.03, 0.245, 0.25, 0.25], [0.33, 0.17, 0.225, 0.22, 0.235], [0.43, 0.23, 0.18, 0.14, 0.15], [0.55, 0.24, 0.118, 0.1, 0.11],
    [0.66, 0.245, 0.1, 0.1, 0.105], [0.8, 0.25, 0.1, 0.1, 0.1],
  ],
  head: [0.5, 0.87], pitch: 0,
};
LEGS.lieEmpire = {
  F: [[0.13, 0.42, 0.18], [0.185, 0.33, 0.27], [0.205, 0.1, 0.175], [0.2, 0.075, 0.55], [0.195, 0.07, 0.635]],
  H: [[0.15, 0.27, -0.76], [0.19, 0.3, -0.6], [0.215, 0.085, -0.86], [0.22, 0.06, -0.62]],
};
// (it falls down the rump and is tucked away under it)
TAIL.lieEmpire = [[0, 0.33, -0.98], [0, 0.22, -1.055], [0, 0.11, -1.1], [0, 0.035, -1.095]];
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

// The small granite sphinxes, read off five photographs (two of the pair of the Stroganov Palace from the side, one from above in
// front, the slabs as the scale; one of the dacha from the front and one from its front corner): 1.65 times as long as high. The chin stands at
// 0.68 u, the brow at 0.97, the top of the cloth at 1.13, the cloth is 0.57 wide, the breast stands out 0.1 before the nose, the forepaws lie
// 0.48 apart with the slab seen between them. The tail lies round one haunch only: the pair are twins in a mirror.
TRUNK.lieDacha = {
  st: [
    [0.19, -0.86, 0.05, 0.05, 0.05], [0.21, -0.8, 0.16, 0.14, 0.17], [0.23, -0.63, 0.22, 0.17, 0.2], [0.26, -0.36, 0.235, 0.165, 0.22],
    [0.29, -0.12, 0.25, 0.19, 0.235], [0.33, 0.05, 0.275, 0.235, 0.26], [0.38, 0.17, 0.275, 0.235, 0.27], [0.49, 0.22, 0.235, 0.17, 0.2],
    [0.6, 0.25, 0.165, 0.12, 0.145], [0.7, 0.265, 0.135, 0.105, 0.125], [0.88, 0.28, 0.12, 0.1, 0.105],
  ],
  head: [0.5, 0.87], pitch: 0,
};
LEGS.lieDacha = {
  F: [[0.17, 0.4, 0.17], [0.25, 0.31, 0.3], [0.265, 0.12, 0.2], [0.25, 0.09, 0.56], [0.24, 0.085, 0.66]],
  H: [[0.17, 0.26, -0.64], [0.22, 0.24, -0.52], [0.24, 0.085, -0.78], [0.25, 0.065, -0.52]],
};
TAIL.lieDacha = [[0, 0.2, -0.82], [0.12, 0.09, -0.9], [0.26, 0.05, -0.88], [0.335, 0.045, -0.76], [0.35, 0.045, -0.61], [0.335, 0.08, -0.47], [0.305, 0.17, -0.4], [0.262, 0.28, -0.385], [0.2, 0.36, -0.42], [0.12, 0.38, -0.5]];
CROWN.lieDacha = 1.13;

const smooth01 = (t) => Math.max(0, Math.min(1, t));
/** A smooth line through the points `[t, v]` of a table (`t` rising or falling) that never swings past them. */
const line = (tab) => {
  const r = tab[0][0] > tab[tab.length - 1][0] ? [...tab].reverse() : tab, n = r.length - 1;
  const s = r.slice(1).map((q, i) => (q[1] - r[i][1]) / (q[0] - r[i][0]));
  const m = r.map((q, i) => (i === 0 ? s[0] : i === n ? s[n - 1] : s[i - 1] * s[i] <= 0 ? 0 : (2 * s[i - 1] * s[i]) / (s[i - 1] + s[i])));
  return (t) => {
    if (t <= r[0][0]) return r[0][1];
    if (t >= r[n][0]) return r[n][1];
    let i = 0;
    while (t > r[i + 1][0]) i++;
    const h = r[i + 1][0] - r[i][0], f = (t - r[i][0]) / h, f2 = f * f, f3 = f2 * f;
    return r[i][1] * (2 * f3 - 3 * f2 + 1) + m[i] * h * (f3 - 2 * f2 + f) + r[i + 1][1] * (3 * f2 - 2 * f3) + m[i + 1] * h * (f3 - f2);
  };
};
/** The solid `g(x, y, z) < 0` as a distance: `g` over the length of its slope, taken over a step of `e`. */
const solid = (g, e) => (x, y, z) => {
  const v = g(x, y, z);
  return v / Math.max(0.2, Math.hypot(g(x + e, y, z) - g(x - e, y, z), g(x, y + e, z) - g(x, y - e, z), g(x, y, z + e) - g(x, y, z - e)) / (2 * e));
};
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

/** The hind quarters of the four of the Egyptian Bridge: a thigh like an egg with a sharp edge before the flank, the rump behind it. */
export function empireHaunch(C, S) {
  const u = S.u, p = P(u);
  for (const s of [-1, 1]) {
    // the hip runs out into the rump; the thigh lies on it, its edge sharp in front and gone behind
    C.ell(p(s * 0.12, 0.27, -0.84), [0.115 * u, 0.17 * u, 0.2 * u], { k: 0.06 * u });
    C.chain([p(s * 0.165, 0.27, -0.6), p(s * 0.165, 0.29, -0.7), p(s * 0.15, 0.27, -0.84), p(s * 0.12, 0.23, -0.96)], [[0, 0.076 * u, 0.112 * u, 0.105 * u], [1, 0.083 * u, 0.17 * u, 0.165 * u], [2, 0.082 * u, 0.175 * u, 0.17 * u], [3, 0.06 * u, 0.12 * u, 0.12 * u]], { x: [1, 0, 0], n: 5, k: 0.01 * u, cap: 1 });
    C.crease([p(s * 0.13, 0.482, -0.76), p(s * 0.145, 0.478, -0.67), p(s * 0.165, 0.462, -0.595), p(s * 0.19, 0.42, -0.55), p(s * 0.215, 0.33, -0.508), p(s * 0.225, 0.223, -0.538), p(s * 0.235, 0.16, -0.605)], 0.013 * u, -0.011 * u);
    // what fills the back between the thigh and the heel
    C.ell(p(s * 0.17, 0.11, -0.84), [0.075 * u, 0.09 * u, 0.09 * u], { k: 0.04 * u });
    // the shank under the thigh, the heel, and the tendon that parts them
    C.muscle(p(s * 0.215, 0.045, -0.95), p(s * 0.222, 0.115, -0.6), 0.056 * u, 0.053 * u, [s, 0, 0], { k: 0.018 * u });
    C.ell(p(s * 0.222, 0.055, -0.915), [0.036 * u, 0.055 * u, 0.05 * u], { k: 0.02 * u });
    C.dent(p(s * 0.275, 0.115, -0.84), [0.03 * u, 0.014 * u, 0.03 * u], -0.007 * u, { to: p(s * 0.275, 0.15, -0.68) });
    C.ell(p(s * 0.165, 0.1, -0.54), [0.07 * u, 0.1 * u, 0.1 * u], { k: 0.03 * u });
    // the fold of skin from the flank to the knee
    C.muscle(p(s * 0.185, 0.27, -0.5), p(s * 0.2, 0.08, -0.44), 0.03 * u, 0.02 * u, [s, 0, 0], { k: 0.04 * u });
  }
}

/** The rim of the diadem: a round about the head. `t`: degrees from the front, `d`: metres in units outwards. */
const RIM = { z: 0.238, rx: 0.178, rz: 0.228 };
const rim = (t, y, d = 0) => {
  const a = t * DEG, sn = Math.abs(Math.sin(a)), cs = Math.abs(Math.cos(a));
  const r = ((sn / (RIM.rx + d)) ** 2.1 + (cs / (RIM.rz + d)) ** 2.1) ** (-1 / 2.1);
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
const EDGE = { up: [[0, 1.122], [17, 1.116], [30, 1.072], [42, 1.044], [54, 1.027], [75, 1.005], [100, 0.988]], low: [[0, 1.018], [42, 0.998], [54, 0.988], [75, 0.971], [100, 0.96]] };
/**
 * The head-cloth, measured. It is a wide, stiff hood, twice as wide as the neck, open in front: `back` = where its middle line
 * runs behind the head and down on the spine, `half` its half width, `front` the plane of its front edge, `p` how round
 * (2) or how sharp (1) it is behind, all over the height.
 */
const HOOD = {
  // (above 1.1 it runs on inside the dome of the skull and ends there)
  back: line([[1.2, 0.222], [1.16, 0.19], [1.12, 0.145], [1.1, 0.116], [1.069, 0.083], [1.037, 0.066], [0.96, 0.05], [0.87, 0.041], [0.784, 0.024], [0.721, 0.002], [0.672, -0.034], [0.618, -0.09], [0.565, -0.156], [0.53, -0.212], [0.507, -0.243], [0.49, -0.254], [0.46, -0.256]]),
  half: line([[1.2, 0.025], [1.16, 0.05], [1.12, 0.09], [1.1, 0.126], [1.08, 0.163], [1.06, 0.198], [1.04, 0.222], [1.0, 0.241], [0.94, 0.249], [0.87, 0.25], [0.765, 0.25], [0.73, 0.224], [0.7, 0.198], [0.67, 0.18], [0.644, 0.169], [0.6, 0.163], [0.55, 0.16], [0.49, 0.15]]),
  front: line([[1.1, 0.232], [0.99, 0.232], [0.86, 0.22], [0.75, 0.226], [0.68, 0.236], [0.6, 0.24]]),
  p: line([[1.05, 2.2], [1.0, 1.95], [0.94, 1.5], [0.89, 1.27], [0.81, 1.16], [0.726, 1.13], [0.69, 1.25], [0.655, 1.65], [0.6, 2.1], [0.56, 1.8], [0.5, 1.7]]),
};
/** From a point on the back of the head two flaps part over the tongue that lies on the spine: how far out the edge of a flap runs, over the height. */
const FLAP = line([[1.066, 0], [1.02, 0.018], [0.981, 0.029], [0.889, 0.058], [0.811, 0.098], [0.726, 0.14], [0.644, 0.17], [0.595, 0.206], [0.545, 0.24]]);
const FLAP_END = { back: line([[0.8, 0.034], [0.75, 0.014], [0.7, 0.008], [0.65, 0.01], [0.595, 0.022]]), half: line([[0.8, 0.243], [0.76, 0.25], [0.5, 0.25]]), front: line([[0.8, 0.222], [0.75, 0.226], [0.68, 0.238], [0.644, 0.248], [0.595, 0.264], [0.545, 0.286]]), p: line([[0.8, 1.15], [0.726, 1.12], [0.5, 1.12]]) };
/** Half the width of the tongue over z: from under the flaps it narrows to a cut end on the spine. */
const HEM = line([[0.2, 0.175], [0.173, 0.17], [0.058, 0.142], [0.026, 0.135], [-0.034, 0.113], [-0.116, 0.079], [-0.226, 0.045], [-0.26, 0.04]]);
/** The shoulder blade: the line of its back edge and the line of the shoulder on it, z over the height. They end in one tip. */
const BLADE = { out: line([[0.6, -0.03], [0.585, -0.036], [0.54, -0.064], [0.5, -0.08], [0.45, -0.083], [0.41, -0.073], [0.353, -0.05], [0.316, -0.025], [0.287, 0.012]]), in: line([[0.57, 0.21], [0.558, 0.135], [0.535, 0.085], [0.503, 0.053], [0.456, 0.03], [0.4, 0.02], [0.335, 0.022], [0.287, 0.014]]) };
/** A lappet, from the diadem down the front edge of the hood and on to the breast: the middle of it, half its width, and by how many degrees it is turned out. */
const LAPPET = [[0.193, 1.052, 0.246, 0.022, -4], [0.203, 1.0, 0.24, 0.034, -4], [0.196, 0.93, 0.236, 0.046, -5], [0.186, 0.85, 0.231, 0.055, -5], [0.183, 0.75, 0.24, 0.061, -4], [0.185, 0.67, 0.254, 0.063, -1], [0.186, 0.6, 0.284, 0.064, 7], [0.187, 0.54, 0.325, 0.065, 15], [0.188, 0.47, 0.375, 0.064, 20], [0.184, 0.4, 0.411, 0.06, 20], [0.165, 0.325, 0.44, 0.052, 19]];
/** Points along the lappet of the side `s`: place, half width, and its frame across, along (down), out. */
function lappet(u, s, n) {
  const f = [0, 1, 2, 3, 4].map((q) => line(LAPPET.map((r, i) => [i, r[q]])));
  const at = (t) => [s * f[0](t) * u, f[1](t) * u, f[2](t) * u], last = LAPPET.length - 1;
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = (i / n) * last, a = f[4](t) * DEG, T = norm(sub(at(Math.min(last, t + 0.05)), at(Math.max(0, t - 0.05))));
    const X0 = [s * Math.cos(a), 0, -Math.sin(a)], N = norm(cross(X0, T)).map((e) => e * -s), X = norm(cross(T, N));
    return { p: at(t), w: f[3](t) * u, X, T, N };
  });
}
/** A flat strip along such points, one smooth piece: `up` and `lo` metres thick before and behind them, its edges rounded by `o.round`. */
function strip(C, q, up, lo, grow, o) {
  const n = q.length - 1, r = o.round, low = [Infinity, Infinity, Infinity], top = [-Infinity, -Infinity, -Infinity];
  const D = q.slice(1).map((b, i) => sub(b.p, q[i].p)), L = D.map((d) => Math.hypot(...d));
  for (const a of q) for (let e = 0; e < 3; e++) {
    const m = a.w + grow + up + lo;
    low[e] = Math.min(low[e], a.p[e] - m);
    top[e] = Math.max(top[e], a.p[e] + m);
  }
  C.field(low, top, (x, y, z) => {
    let best = 1e9, i = 0, t = 0, end = -1;
    for (let j = 0; j < n; j++) {
      const a = q[j].p, d = D[j], px = x - a[0], py = y - a[1], pz = z - a[2];
      const raw = (px * d[0] + py * d[1] + pz * d[2]) / (L[j] * L[j]), f = Math.max(0, Math.min(1, raw));
      const v = (px - d[0] * f) ** 2 + (py - d[1] * f) ** 2 + (pz - d[2] * f) ** 2;
      if (v < best) { best = v; i = j; t = f; end = j === 0 ? -raw * L[j] : j === n - 1 ? (raw - 1) * L[j] : -1; }
    }
    const a = q[i], b = q[i + 1], m = (e) => a.p[e] + D[i][e] * t, v = [x - m(0), y - m(1), z - m(2)], A = (k) => v[0] * mix(a[k][0], b[k][0], t) + v[1] * mix(a[k][1], b[k][1], t) + v[2] * mix(a[k][2], b[k][2], t);
    const c = Math.abs(A('X')) - (mix(a.w, b.w, t) + grow) + r, h = Math.abs(A('N') - (up - lo) / 2) - (up + lo) / 2 + r, l = end + r;
    return Math.hypot(Math.max(0, c), Math.max(0, h), Math.max(0, l)) + Math.min(0, Math.max(c, h, l)) - r;
  }, o);
}

/** The iron part of the head-dress of Egyptian Bridge, and the breast. Called before the face is seen as a whole. */
export function empireDress(C, S, H) {
  const u = S.u, p = P(u);
  // the back is broad and nearly flat between the shoulder blades
  for (const s of [-1, 1]) C.ell(p(s * 0.12, 0.365, -0.03), [0.118 * u, 0.2 * u, 0.26 * u], { k: 0.06 * u }).ell(p(s * 0.15, 0.465, 0.085), [0.092 * u, 0.147 * u, 0.17 * u], { k: 0.05 * u });
  // the shoulders: a round boss of its own; the breast of a woman between them
  for (const s of [-1, 1]) {
    C.ell(p(s * 0.182, 0.36, 0.19), [0.114 * u, 0.2 * u, 0.195 * u], { k: 0.045 * u });
    C.muscle(p(s * 0.19, 0.46, 0.23), p(s * 0.215, 0.03, 0.16), 0.13 * u, 0.088 * u, [s, 0, 0], { k: 0.06 * u });
    C.ell(p(s * 0.095, 0.305, 0.352), [0.092 * u, 0.096 * u, 0.1 * u], { k: 0.04 * u });
    C.muscle(p(s * 0.03, 0.565, 0.285), p(s * 0.17, 0.52, 0.27), 0.035 * u, 0.03 * u, [0, 1, 0.4], { k: 0.06 * u });
  }
  C.ell(p(0, 0.42, 0.295), [0.13 * u, 0.13 * u, 0.1 * u], { k: 0.05 * u });
  C.ell(p(0, 0.17, 0.25), [0.17 * u, 0.16 * u, 0.13 * u], { k: 0.05 * u });
  C.dent(p(0, 0.46, 0.415), [0.024 * u, 0.03 * u, 0.035 * u], -0.008 * u, { to: p(0, 0.27, 0.425) });
  // the edge of the shoulder blade, a half-moon that ends in a tongue, and on it the edge of the shoulder
  C.cloth(p(-0.45, 0.25, -0.12), p(0.45, 0.66, 0.42), u, (x, y, z) => {
    const X = Math.abs(x) / u, Y = y / u, Z = z / u, e = 0.007;
    const zi = BLADE.in(Y), side = smooth(0.09, 0.12, X) * smooth(0.42, 0.3, Z);
    return side * (0.011 * smooth(-e, e, Z - BLADE.out(Y)) * smooth(0.284, 0.292, Y) * smooth(e, -e, Z - zi) + 0.02 * smooth(-e, e, Z - zi) * smooth(0.25, 0.42, Y) * smooth(0.6, 0.56, Y));
  });
  // the hood: the cap on the skull, and from it down to the shoulders and along the spine one stiff cloth
  C.ell(p(0, 1.03, 0.262), [0.166 * u, 0.152 * u, 0.178 * u], { k: 0.012 * u }).ell(p(0, 0.985, 0.235), [0.166 * u, 0.2 * u, 0.166 * u], { k: 0.05 * u });
  const cloth = (h) => solid((x, y, z) => {
    const Y = y / u, F = h.front(Y), q = h.p(Y), D = F - h.back(Y), X = Math.abs(x) / u / h.half(Y), Z = Math.max(0, F - z / u) / D;
    // (rounded a little at the ridge and at the sides, where a power below two would leave a corner)
    const soft = (v) => Math.sqrt(v * v + 0.0025) - 0.00125;
    return ((soft(X) ** q + soft(Z) ** q) ** (1 / q) - 1) * 0.2 * u;
  }, 0.003 * u);
  const hood = cloth(HOOD), end = cloth(FLAP_END);
  C.field(p(-0.26, 0.45, -0.27), p(0.26, 1.14, 0.25), (x, y, z) => Math.max(hood(x, y, z), z - HOOD.front(y / u) * u, y - 1.19 * u, 0.45 * u - y), { k: 0.036 * u });
  // the tongue: between the flaps it lies lower than they do, and from under them it runs out over the shoulders and the spine
  C.cloth(p(-0.3, 0.44, -0.29), p(0.3, 1.08, 0.23), 0.013 * u, (x, y, z) => {
    const X = Math.abs(x) / u, Y = y / u, Z = z / u, over = smooth(0.69, 0.75, Y);
    return smooth(0.232, 0.2, Z) * ((1 - over) * Math.max(smooth(0.0045, -0.0045, X - HEM(Z)) * smooth(-0.259, -0.25, Z), smooth(0.645, 0.655, Y)) * smooth(0.46, 0.48, Y) - 0.85 * over * smooth(0.004, -0.004, X - FLAP(Y)) * smooth(1.07, 1.05, Y));
  });
  // the lower end of a flap hangs on over the shoulder, from its slanting edge to the lappet
  C.field(p(-0.26, 0.535, 0.02), p(0.26, 0.8, 0.3), (x, y, z) => Math.max(end(x, y, z), z - FLAP_END.front(y / u) * u, FLAP(y / u) * u - Math.abs(x), y - 0.8 * u, 0.535 * u - y), { k: 0.002 * u });
  // between the neck and the lappets there is a dark gap
  for (const s of [-1, 1]) C.chain([p(s * 0.112, 0.87, 0.225), p(s * 0.113, 0.76, 0.23), p(s * 0.112, 0.67, 0.25)], [[0, 0.008 * u, 0.03 * u], [1, 0.015 * u, 0.04 * u], [2, 0.008 * u, 0.03 * u]], { x: [1, 0, 0], n: 5, k: 0.008 * u, cut: true });
  // the lappets lie on the front edge of the hood and run on down to the breast
  for (const s of [-1, 1]) {
    strip(C, lappet(u, s, 44), 0.001 * u, 0.03 * u, 0.0015 * u, { round: 0.004 * u, k: 0.006 * u });
  }
  // the iron band of the diadem
  const T = Array.from({ length: 41 }, (_, i) => mix(-92, 92, i / 40));
  C.chain(T.map((t) => p(...rim(t, (along(EDGE.up, t) + along(EDGE.low, t)) / 2, 0.002))), T.map((t, i) => [i, ((along(EDGE.up, t) - along(EDGE.low, t)) / 2) * u, 0.013 * u]), { x: [0, 1, 0], n: 1, k: 0.003 * u, cap: 0.4 });
  // (what fills the gap between it and the skull)
  C.chain(T.map((t) => p(...rim(t, (along(EDGE.up, t) + along(EDGE.low, t)) / 2 - 0.004, -0.02))), T.map((t, i) => [i, ((along(EDGE.up, t) - along(EDGE.low, t)) / 2 - 0.004) * u, 0.022 * u]), { x: [0, 1, 0], n: 1, k: 0.01 * u, cap: 0.4 });
  void H;
}

/** The plume: on the Egyptian Bridge its tip bends back, on the Malaya Nevka forward: z of its middle line and of the tips of the feathers. */
const PLUME = {
  back: { spine: [0.452, 0.45, 0.438, 0.418, 0.388, 0.355], tip: [0.386, 0.388, 0.392, 0.386, 0.362, 0.334] },
  fore: { spine: [0.452, 0.454, 0.458, 0.462, 0.475, 0.498], tip: [0.386, 0.39, 0.4, 0.412, 0.432, 0.466] },
};

/** The gilded parts: `B.C` is the clay of the iron, `lean` which way the plume bends. */
export function empireGold(C, B, lean = 'back') {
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
  // the lappets: down the front edge of the hood and on to the breast; the gilding lies in bars across
  for (const s of [-1, 1]) run.push(() => {
    const q = lappet(u, s, 160);
    strip(C, lappet(u, s, 44), 0.0105 * u, 0.003 * u, 0, { round: 0.003 * u });
    const len = [0];
    for (let i = 1; i < q.length; i++) len.push(len[i - 1] + Math.hypot(...sub(q[i].p, q[i - 1].p)));
    const bars = 31, step = (len[len.length - 1] - 0.008 * u) / bars;
    for (let b = 0, i = 0; b < bars; b++) {
      while (len[i] < (b + 0.55) * step) i++;
      // (a slit right through the gold: the iron of the hood shows in it)
      C.box(madd(q[i].p, q[i].N, 0.004 * u), [q[i].w * 0.8, step * 0.27, 0.03 * u], { ax: [q[i].X, q[i].T, q[i].N], round: step * 0.2, k: 0.0015 * u, cut: true });
    }
  });
  // the crest: over the border a row of shells that grows, towards the middle, into the feathers of a tall plume. The plume
  // is folded like a leaf: its spine stands forward and bends back at the tip, the feathers sweep out and back from it
  for (const s of [-1, 1]) [[79, 0.017, 0.017], [68, 0.018, 0.02], [57.5, 0.0185, 0.023], [47.5, 0.019, 0.027], [38.5, 0.02, 0.031]].forEach(([t, w, h]) => run.push(() => {
    const y = along(EDGE.up, s * t) + h * 0.75, c = rim(s * t, y, -0.004), e = rim(s * t + 1, y, -0.004), X = norm(sub(e, c));
    C.ell(p(...c), [w * u, h * u, 0.015 * u], { ax: [X, [0, 1, 0], cross(X, [0, 1, 0])], k: 0.002 * u });
  }));
  const Z = PLUME[lean], spine = [1.1, 1.18, 1.25, 1.32, 1.39, 1.447].map((y, i) => [0, y, Z.spine[i]]);
  run.push(() => {
    // what is behind the feathers
    C.chain(spine.map((q, i) => p(q[0], q[1], q[2] - [0.022, 0.022, 0.02, 0.016, 0.01, 0.004][i])), [[0, 0.085 * u, 0.02 * u], [1, 0.062 * u, 0.02 * u], [2, 0.048 * u, 0.018 * u], [3, 0.036 * u, 0.016 * u], [4, 0.026 * u, 0.013 * u], [5, 0.016 * u, 0.01 * u]], { x: back1, n: 5, k: 0.002 * u, cap: 0.8 });
    for (const s of [-1, 1]) {
      // from the outer feathers to the inner ones: each lies on the one before. Foot x y z, tip x y, half width
      [[0.105, 1.082, 0.43, 0.104, 1.15, 0.021], [0.08, 1.092, 0.44, 0.084, 1.193, 0.022], [0.058, 1.1, 0.446, 0.062, 1.247, 0.022], [0.04, 1.11, 0.45, 0.047, 1.313, 0.02], [0.024, 1.15, 0.452, 0.033, 1.388, 0.018], [0.012, 1.22, 0.449, 0.018, 1.446, 0.0145]].forEach(([x0, y0, z0, x1, y1, w], i) => {
        const side = norm([s * 0.75, 0, -0.66]);
        const m = (a, b, c) => p(s * mix(x0, x1, a), mix(y0, y1, b), mix(z0, Z.tip[i], c));
        C.chain([m(0, 0, 0), m(0.7, 0.4, 0.2), m(1, 0.8, 0.62), m(1, 1, 1)], [[0, w * 0.7 * u, 0.012 * u], [1, w * u, 0.0135 * u], [2, w * u, 0.0125 * u], [3, w * 0.5 * u, 0.009 * u]], { x: side, n: 4, k: 0.002 * u, cap: 0.9 });
      });
    }
    C.chain(spine.map((q) => p(q[0], q[1], q[2] + 0.004)), [[0, 0.013 * u, 0.017 * u], [3, 0.011 * u, 0.013 * u], [5, 0.0095 * u, 0.008 * u]], { x: back1, n: 5, k: 0.003 * u });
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
  // the pleats: weathered to a breath of fine furrows straight across the sheet, in front and behind
  const rows = 24;
  for (let i = 0; i < rows; i++) {
    const y = mix(0.862, 0.552, i / (rows - 1)), w = edge(y);
    for (const s of [-1, 1]) {
      const front = [0.52, 0.68, 0.84, 0.97].map((q) => p(s * w * q, y, 0.25 + 0.034 * Math.sqrt(1 - q * q)));
      const behind = [0.3, 0.55, 0.8, 0.97].map((q) => p(s * w * q, y, 0.25 - 0.05 * Math.sqrt(1 - q * q) - 0.09 * Math.max(0, 0.75 - q)));
      for (const line of [front, behind]) C.crease(line, [0.02 * u, 0.005 * u, 0.02 * u], -0.0008 * u);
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
  for (const l of temple) C.crease(l, [0.012 * u, 0.02 * u, 0.0042 * u], -0.001 * u);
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
  // the double crown, `t` its height over the brow, on the photographs half as high again as the head and its rim wider than
  // the head with the cloth. The red crown: a drum that widens upwards to a plain edge; the white one stands inside it, a tall cone with its knob
  // that leans back, and behind it the stub of the red crown's tall back
  const t = (y) => 0.9 + (y - 0.9) * 1.13;
  C.chain([p(0, 0.9, 0.288), p(0, t(1.03), 0.289), p(0, t(1.14), 0.29)], [[0, 0.152 * u, 0.153 * u], [1, 0.169 * u, 0.17 * u], [2, 0.204 * u, 0.204 * u]], { x: back, n: 1, smoothPts: false, cap: 0.03, k: 0.003 * u });
  C.crease(Array.from({ length: 33 }, (_, i) => p(0.172 * Math.sin((i / 32) * TAU), t(1.03), 0.289 + 0.173 * Math.cos((i / 32) * TAU))), [0.018 * u, 0.0065 * u, 0.018 * u], -0.004 * u);
  C.chain([p(0, t(1.12), 0.287), p(0, t(1.18), 0.285), p(0, t(1.248), 0.273), p(0, t(1.313), 0.255), p(0, t(1.362), 0.235), p(0, t(1.4), 0.22), p(0, t(1.435), 0.21), p(0, t(1.468), 0.205)], [[0, 0.158 * u], [1, 0.146 * u], [2, 0.122 * u], [3, 0.09 * u], [4, 0.06 * u], [5, 0.043 * u], [6, 0.042 * u], [7, 0.034 * u]], { x: back, n: 6, cap: 0.6, k: 0.003 * u });
  // behind the cone what is left of the back of the red crown
  C.box(p(0, t(1.24), 0.176), [0.038 * u, 0.14 * u, 0.044 * u], { k: 0.008 * u, round: 0.008 * u });
  C.box(p(0, t(1.4), 0.15), [0.033 * u, 0.07 * u, 0.018 * u], { k: 0.004 * u, round: 0.007 * u });
  // the lines the carver cut round the shoulder and the ribs
  C.table = null;
  const cuts = [];
  for (const s of [-1, 1]) {
    cuts.push(ribbon(C, [[0.25, 0.4, 0.06], [0.26, 0.31, 0.0], [0.26, 0.21, -0.02], [0.26, 0.12, 0.04]].map((q) => p(s * q[0], q[1], q[2])), [[0, 0.004 * u], [1, 0.008 * u], [3, 0.004 * u]], 0, { cut: true, k: 0.02 * u }, u));
  }
  for (const fn of cuts) fn();
}

/**
 * The haunch of the small granite sphinxes: one smooth egg set off by a sharp line, the round of the thigh over a folded shank, and on the
 * side without the tail a fold of the flank that runs from the knee down to the slab.
 */
export function dachaHaunch(C, S) {
  const u = S.u, p = P(u);
  for (const s of [-1, 1]) {
    C.ell(p(s * 0.2, 0.225, -0.64), [0.125 * u, 0.185 * u, 0.235 * u], { k: 0.022 * u });
    C.ell(p(s * 0.19, 0.1, -0.74), [0.12 * u, 0.1 * u, 0.13 * u], { k: 0.04 * u });
  }
  // the flank was not freed from the block: it falls straight to the slab
  C.box(p(0, 0.11, -0.2), [0.225 * u, 0.12 * u, 0.42 * u], { k: 0.07 * u, round: 0.05 * u });
  C.chain([p(-0.245, 0.26, -0.42), p(-0.25, 0.17, -0.34), p(-0.245, 0.09, -0.26), p(-0.235, 0.0, -0.18)], [[0, 0.018 * u], [1, 0.024 * u], [3, 0.026 * u]], { k: 0.026 * u, n: 5 });
}

/**
 * The head-cloth of the small granite sphinxes: a cap of cloth, broad and low, with a thick edge over the brow; behind the ears the cloth
 * hangs down in two broad sheets that are seen from the front on either side of the neck, goes over into two lappets on the
 * breast, cut across by a few furrows, and behind ends in a step on the back; a plain band from the one lappet to the other. The arm is a lobe with
 * a line cut round it, from the shoulder to the elbow.
 * `o.stripes` (Stroganov Palace): the cap is pleated from the edge to the nape and its edge runs straight over the brow; the lappets are long, a ladder of
 * sunk fields. Without it (the four of the dacha) the edge is one arch from shoulder to shoulder, over a second band on the forehead.
 */
/**
 * The pleated cap of the Stroganov sphinxes, pressed before the face (`hollow` of the recipe), so that it can be cut off straight below: the edge stands out
 * over the forehead, and the pleats run from it over the crown to the nape.
 */
export function pleatedCap(C, S) {
  const u = S.u, p = P(u), c = [0, 1.0, 0.295], r = [0.281, 0.15, 0.198];
  C.ell(p(...c), r.map((v) => v * u), { k: 0.004 * u });
  C.box(p(0, 0.904, 0.3), [0.4 * u, 0.068 * u, 0.3 * u], { cut: true, k: 0.018 * u });
  for (let i = 0; i < 38; i++) {
    const a = ((i + 0.5) / 38) * TAU;
    C.crease(Array.from({ length: 15 }, (_, j) => {
      const t = mix(-12, 80, j / 14) * DEG;
      return p(r[0] * Math.sin(a) * Math.cos(t), c[1] + r[1] * Math.sin(t), c[2] + r[2] * Math.cos(a) * Math.cos(t));
    }), 0.0062 * u, -0.0065 * u);
  }
}

/** The middle of a lappet of the Stroganov sphinxes: down the board from the ear, over the shoulder, on the breast. */
const LADDER = [[0.212, 0.98, 0.3], [0.21, 0.865, 0.3], [0.208, 0.76, 0.3], [0.205, 0.67, 0.315], [0.2, 0.6, 0.36], [0.195, 0.53, 0.43], [0.189, 0.45, 0.5], [0.185, 0.365, 0.56]];

export function dachaDress(C, S, H, o = {}) {
  const u = S.u, p = P(u), pl = !!o.stripes;
  // the breast: a ball that stands out before the face, between round shoulders
  C.ell(p(0, 0.34, 0.33), [0.275 * u, 0.21 * u, 0.265 * u], { k: 0.09 * u });
  C.ell(p(0, 0.16, 0.3), [0.23 * u, 0.2 * u, 0.24 * u], { k: 0.12 * u });
  C.ell(p(0, 0.5, 0.23), [0.24 * u, 0.13 * u, 0.17 * u], { k: 0.07 * u });
  for (const s of [-1, 1]) {
    // the arm: a lobe on the shoulder, its edge a clean step
    C.chain([p(s * 0.235, 0.49, 0.1), p(s * 0.275, 0.38, 0.15), p(s * 0.285, 0.24, 0.18), p(s * 0.265, 0.12, 0.2)], [[0, 0.1 * u, 0.1 * u], [1, 0.105 * u, 0.135 * u], [2, 0.1 * u, 0.13 * u], [3, 0.09 * u, 0.12 * u]], { x: back1, k: 0.012 * u, n: 6 });
    C.ell(p(s * 0.262, 0.13, 0.36), [0.095 * u, 0.11 * u, 0.2 * u], { k: 0.04 * u });
    // the instep reaches far over the short toes
    C.ell(p(s * 0.25, 0.1, 0.55), [0.09 * u, 0.085 * u, 0.17 * u], { k: 0.04 * u });
    C.ell(p(s * 0.24, 0.05, 0.7), [0.095 * u, 0.07 * u, 0.13 * u], { k: 0.03 * u });
  }
  if (!pl) {
    // the cap: a low dome that goes over into the sheets
    C.ell(p(0, 0.99, 0.27), [0.238 * u, 0.125 * u, 0.175 * u], { k: 0.03 * u });
  }
  // the nape, and the step in which the cloth ends on the back
  C.chain([p(0, 1.0, 0.2), p(0, 0.86, 0.175), p(0, 0.72, 0.165), p(0, 0.62, 0.14), p(0, 0.545, 0.05), p(0, 0.5, -0.05)],
    [[0, 0.18 * u, 0.06 * u, 0.09 * u], [1, 0.258 * u, 0.085 * u, 0.09 * u], [2, 0.265 * u, 0.09 * u, 0.09 * u], [3, 0.26 * u, 0.09 * u, 0.09 * u], [4, 0.215 * u, 0.07 * u, 0.08 * u], [5, 0.17 * u, 0.05 * u, 0.06 * u]], { x: back1, k: 0.012 * u, n: 5, cap: 0.2 });
  // the two sheets behind the ears
  for (const s of [-1, 1]) {
    // (flat boards in the one, soft cloth in the other)
    if (pl) C.box(p(s * 0.212, 0.82, 0.245), [0.069 * u, 0.175 * u, 0.055 * u], { k: 0.03 * u, round: 0.016 * u });
    else C.chain([p(s * 0.19, 0.99, 0.26), p(s * 0.21, 0.92, 0.225), p(s * 0.211, 0.8, 0.21), p(s * 0.206, 0.7, 0.215), p(s * 0.2, 0.61, 0.23)],
      [[0, 0.04 * u, 0.05 * u], [1, 0.072 * u, 0.08 * u], [3, 0.075 * u, 0.075 * u], [4, 0.08 * u, 0.075 * u]], { x: back1, k: 0.05 * u, n: 6, cap: 0.4 });
    C.ell(p(s * 0.2, 0.58, 0.22), [0.085 * u, 0.07 * u, 0.1 * u], { k: 0.045 * u });
  }
  // the ears: they lie flat against the sheets and are seen whole from the front, a shell with its rim, a hollow and a lobe
  for (const s of [-1, 1]) {
    const N = norm([s * 0.38, 0, 0.92]), U = norm(sub([s * 0.1, 1, -0.08], N.map((v) => v * (N[0] * s * 0.1 - N[2] * 0.08)))), X = cross(U, N);
    const q = (a, b, c) => [s * 0.186 * u + (X[0] * a * s + U[0] * b + N[0] * c) * u, 0.915 * u + (X[1] * a * s + U[1] * b + N[1] * c) * u, 0.335 * u + (X[2] * a * s + U[2] * b + N[2] * c) * u], ax = [X, U, N];
    C.ell(q(0.004, 0.012, 0), [0.041 * u, 0.066 * u, 0.026 * u], { ax, k: 0.012 * u });
    C.ell(q(-0.012, -0.052, 0.002), [0.021 * u, 0.028 * u, 0.02 * u], { ax, k: 0.02 * u });
    C.ell(q(0.0, 0.014, 0.024), [0.026 * u, 0.045 * u, 0.02 * u], { ax, k: 0.008 * u, cut: true });
    C.ell(q(-0.03, 0.0, 0.016), [0.012 * u, 0.018 * u, 0.014 * u], { ax, k: 0.012 * u });
    C.ell(q(0.006, 0.02, 0.008), [0.012 * u, 0.03 * u, 0.012 * u], { ax, k: 0.012 * u });
  }
  if (!pl) {
    // one roll along the whole edge, and the narrow band of the forehead under it
    const arch = [[0.238, 0.6, 0.31], [0.252, 0.7, 0.285], [0.258, 0.8, 0.29], [0.25, 0.89, 0.32], [0.215, 0.962, 0.375], [0.15, 1.01, 0.43], [0.075, 1.032, 0.458]];
    const roll = [...arch.map((q) => p(-q[0], q[1], q[2])), p(0, 1.038, 0.466), ...arch.slice().reverse().map((q) => p(q[0], q[1], q[2]))];
    C.chain(roll, [[0, 0.02 * u, 0.024 * u], [4, 0.024 * u, 0.024 * u], [7, 0.026 * u, 0.02 * u], [10, 0.024 * u, 0.024 * u], [14, 0.02 * u, 0.024 * u]], { x: [0, 0, 1], k: 0.03 * u, n: 4 });
  }
  C.table = null;
  const run = [];
  const M = 12;
  if (!pl) run.push(ribbon(C, Array.from({ length: M + 1 }, (_, i) => {
    const a = mix(-68, 68, i / M) * DEG;
    return p(0.17 * Math.sin(a), 0.92 + 0.075 * Math.cos(a), 0.33 + 0.17 * Math.cos(a));
  }), [[0, 0.012 * u, 0.008 * u], [M, 0.012 * u, 0.008 * u]], 0.002 * u, { n: 2, k: 0.004 * u }, u));
  // the band across the breast, then the lappets over its ends
  const yb = pl ? 0.44 : 0.475;
  run.push(ribbon(C, Array.from({ length: M + 1 }, (_, i) => {
    const x = mix(-0.15, 0.15, i / M);
    return p(x, yb + 0.03 - 0.03 * Math.cos((x / 0.15) * 1.3), 0.56);
  }), [[0, 0.018 * u, 0.01 * u], [M, 0.018 * u, 0.01 * u]], 0.002 * u, { n: 2, k: 0.004 * u }, u));
  for (const s of [-1, 1]) {
    const path = pl ? LADDER : [[0.2, 0.67, 0.31], [0.204, 0.61, 0.35], [0.204, 0.55, 0.41], [0.202, 0.49, 0.47], [0.2, 0.43, 0.51]], e = path.length - 1;
    run.push(ribbon(C, path.map((q) => p(s * q[0], q[1], q[2])), [[0, 0.074 * u, 0.022 * u], [e, 0.074 * u, 0.022 * u]], (pl ? 0.006 : 0.014) * u, { n: 1, smoothPts: false, cap: 0.06, k: 0.005 * u, bars: 0 }, u));
  }
  for (const fn of run) fn();
  C.table = null;
  // what is cut across the lappets: from the ear to the end one ladder of sunk fields in a plain frame; or a few furrows
  for (const s of [-1, 1]) {
    if (pl) {
      const len = [0];
      for (let i = 1; i < LADDER.length; i++) len.push(len[i - 1] + Math.hypot(...sub(LADDER[i], LADDER[i - 1])));
      const all = len[len.length - 1], at = (d, x) => {
        let i = 0;
        while (i < len.length - 2 && len[i + 1] < d) i++;
        const t = (d - len[i]) / (len[i + 1] - len[i]), q = [0, 1, 2].map((e) => mix(LADDER[i][e], LADDER[i + 1][e], t));
        return C.onto(p(s * (q[0] + x), q[1], q[2] + 0.02), u).p;
      };
      const d0 = 0.135, d1 = all - 0.026, n = 11;
      const lines = [-0.044, 0.044].map((x) => Array.from({ length: 31 }, (_, i) => at(mix(d0, d1, i / 30), x)));
      for (let i = 0; i <= n; i++) lines.push([-0.044, -0.022, 0, 0.022, 0.044].map((x) => at(mix(d0, d1, i / n), x)));
      lines.forEach((l, i) => C.crease(l, (i < 2 ? 0.006 : 0.0085) * u, (i < 2 ? -0.006 : -0.011) * u));
      continue;
    }
    for (let i = 0; i < 5; i++) {
      const y = mix(0.62, 0.455, i / 4), z = mix(0.36, 0.52, i / 4);
      C.crease([-0.062, -0.02, 0.02, 0.062].map((x) => C.onto(p(s * (0.202 + x), y, z), u).p), [0.014 * u, 0.006 * u, 0.02 * u], -0.007 * u);
    }
  }
  // the line round the arm: up from the elbow behind it, over the shoulder, and down before it to the foreleg
  for (const s of [-1, 1]) {
    const back = [[0.35, 0.1, 0.08], [0.37, 0.24, 0.04], [0.35, 0.38, 0.0], [0.29, 0.5, 0.0], [0.2, 0.56, 0.05]];
    const front = [[0.24, 0.52, 0.2], [0.3, 0.45, 0.27], [0.33, 0.34, 0.31], [0.32, 0.25, 0.37], [0.27, 0.2, 0.46]];
    for (const l of [back, front]) {
      const q = [];
      for (let i = 0; i + 1 < l.length; i++) for (let j = 0; j < 6; j++) q.push(C.onto(p(s * mix(l[i][0], l[i + 1][0], j / 6), mix(l[i][1], l[i + 1][1], j / 6), mix(l[i][2], l[i + 1][2], j / 6)), u).p);
      C.crease(q, [0.02 * u, 0.02 * u, 0.02 * u], (l === front ? -0.019 : -0.014) * u);
    }
  }
}
