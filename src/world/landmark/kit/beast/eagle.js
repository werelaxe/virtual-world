/**
 * The eagle of the monuments, in two kinds.
 *
 * One head: a bird of prey in the round, standing upright with broad shoulders, a deep breast in rows of
 * feathers, feathered thighs over strong feet, a short thick neck in hackles, a flat head with a brow and a big
 * hooked beak, a fan of a tail hanging behind, and the wings spread (wing.js): the eagles of the obelisks.
 *
 * Two or three heads: the imperial eagle displayed, as a herald draws it: the body a shield narrowing to the
 * tail, the wings raised with the long feathers hanging beside the body, the thighs thrown out to the sides with
 * the sceptre and the orb in the talons, the tail a fan between them, the necks parting to heads in profile
 * under their crowns and the great crown with its ribbons over them. Flattened by `relief` it is the eagle of a
 * gable or a fence.
 *
 * Detail steps: 3 high and 2 medium = small round feathers in low relief over the breast, the necks and the thighs, heads
 * with brow, eye and open beak, broad wings in three clear rows of blunt feathers (`ROWS`), toes with claws; 1 low = the same masses in about a thousand triangles; 0 tiny
 * (the mid level, and every eagle under 0.45 m: the 136 of the Alexander Column railing) = a solid silhouette of
 * under two hundred; far = one slab.
 */
import { Finish, Loft, TAU, add, mul, madd, norm, cross, perp, mix, grid, tube, blob, plate, turned, cuboid } from './mesh.js';
import { resOf } from './cat.js';
import { wing } from './wing.js';

const DEG = Math.PI / 180;

/** The feathers of an eagle's wing at the steps 2 and 3 (wing.js `ROWS`): the long quills, two rows of coverts over them. */
const ROWS = {
  2: [[0.04, 1.0, 11, 0.64, 0.2, -12, 72, 2], [0.05, 0.94, 11, 0.42, 0.155, -8, 60, 2], [0.06, 0.88, 11, 0.22, 0.13, -4, 48, 2]],
  small: [[0.04, 1.0, 10, 0.64, 0.22, -12, 72, 2], [0.05, 0.94, 9, 0.42, 0.18, -8, 60, 1], [0.06, 0.88, 9, 0.22, 0.15, -4, 48, 1]],
  3: [[0.03, 1.0, 13, 0.64, 0.175, -12, 74, 3], [0.04, 0.95, 13, 0.43, 0.14, -9, 62, 2], [0.05, 0.9, 12, 0.27, 0.125, -6, 52, 2], [0.06, 0.84, 11, 0.135, 0.105, -2, 40, 2]],
};

/**
 * The head of an eagle at `c`, looking along `dir`, of radius `s`: the flat skull, the brows, the hooked upper
 * beak over the lower one (a little open), a few hackles at the nape. `nape`: where the tips of the hackles end, along
 * `dir` and up in radii: on the back of the neck, or they stand off it like thorns.
 */
function head(g, F, c, dir, s, r, nape) {
  const up = perp([0, 1, 0], dir, [0, 0, 1]);
  const side = cross(up, dir);
  const P = (a, b, d = 0) => [c[0] + dir[0] * a * s + up[0] * b * s + side[0] * d * s, c[1] + dir[1] * a * s + up[1] * b * s + side[1] * d * s, c[2] + dir[2] * a * s + up[2] * b * s + side[2] * d * s];
  const seg = r >= 3 ? 12 : r === 2 ? 8 : r === 1 ? 6 : 4;
  blob(g, F, P(0.1, 0), [s * 0.84, s * 0.8, s * 1.12], { seg, rings: r >= 2 ? seg / 2 + 1 : r === 1 ? 4 : 2, axes: [side, up, dir] });
  if (r <= 0) {
    // the beak: one hooked cone
    tube(g, F, [P(0.7, 0.05), P(1.5, -0.05), P(1.95, -0.7)], [[0, 0.36 * s, 0.4 * s], [1, 0.22 * s, 0.28 * s], [2, 0.02 * s, 0.02 * s]], { seg: 3, ref: up });
    return;
  }
  // the hooked upper beak and the lower one under it
  const bs = r >= 2 ? 6 : 4;
  tube(g, F, [P(0.78, 0.1), P(1.5, 0.02), P(2.0, -0.4), P(1.92, -0.92)], [[0, 0.4 * s, 0.46 * s], [1, 0.3 * s, 0.38 * s], [2, 0.14 * s, 0.2 * s], [3, 0.012 * s, 0.02 * s]], { seg: bs, ref: up, endCap: 'pole', cav: () => 0.05 });
  tube(g, F, [P(0.7, -0.4), P(1.25, -0.56), P(1.66, -0.68)], [[0, 0.3 * s, 0.16 * s], [1, 0.2 * s, 0.11 * s], [2, 0.02 * s, 0.02 * s]], { seg: 4, ref: up, endCap: 'pole', cav: () => 0.4 });
  if (r >= 2) {
    for (const k of [-1, 1]) {
      // the brow over the eye, the eye in its shade
      blob(g, F, P(0.62, 0.42, k * 0.54), [s * 0.22, s * 0.14, s * 0.46], { seg: 5, rings: 3, axes: [side, up, norm(add(dir, mul(up, -0.25)))] });
      blob(g, F, P(0.6, 0.16, k * 0.72), [s * 0.1, s * 0.12, s * 0.13], { seg: 5, rings: 3, axes: [side, up, dir], cav: 0.9 });
    }
    // hackles lying on the nape
    const nh = r >= 3 ? 5 : 3;
    for (let i = 0; i < nh; i++) {
      const k = nh === 1 ? 0 : mix(-1, 1, i / (nh - 1));
      plate(g, F, P(-0.55, 0.35 - 0.2 * Math.abs(k), k * 0.5), P(nape[0] + 0.4 * Math.abs(k), nape[1], k * 0.75), { w: s * 0.5, side, out: add(mul(up, 0.4), mul(dir, -1)), n: 2, rib: s * 0.07, bow: s * 0.08, back: true });
    }
  }
}

/** An imperial crown of radius `s` standing on `base` along `ax`. */
function crown(g, F, base, ax, s, r) {
  if (r <= 0) {
    turned(g, F, base, ax, [[0.6 * s, 0, 0.2], [0.8 * s, 0.7 * s, 0.1], [0.001, 1.3 * s, 0]], 4);
    return;
  }
  const seg = r >= 3 ? 10 : r === 2 ? 8 : 5;
  turned(g, F, base, ax, [[0.56 * s, 0, 0.3], [0.6 * s, 0.24 * s, 0.05], [0.5 * s, 0.3 * s, 0.4], [0.8 * s, 0.68 * s, 0.05], [0.62 * s, 0.98 * s, 0.05], [0.2 * s, 1.1 * s, 0.4], [0.2 * s, 1.3 * s, 0.05], [0.001, 1.42 * s, 0]], seg, r >= 2 ? { lobes: { n: 4, a: 0.07 } } : {});
  if (r >= 2) {
    // the cross
    const A = norm(ax), X = perp([1, 0, 0], A, [0, 0, 1]), Z = cross(X, A);
    cuboid(g, F, madd(base, A, 1.7 * s), X, A, Z, 0.05 * s, 0.3 * s, 0.05 * s);
    cuboid(g, F, madd(base, A, 1.78 * s), X, A, Z, 0.2 * s, 0.05 * s, 0.05 * s);
  }
}

/** Rows of small feathers lying on a lofted surface between `phi0` and `phi1`, pointing towards lower `s`. */
function scales(g, F, loft, o) {
  for (let j = 0; j < o.rows; j++) {
    const s = mix(o.s1, o.s0, j / Math.max(1, o.rows - 1));
    const n = o.count - (j % 2);
    for (let i = 0; i < n; i++) {
      const phi = mix(o.phi0, o.phi1, (i + 0.5 + (j % 2) * 0.5) / o.count);
      const a = loft.at(s, phi, o.lift), b = loft.at(s - o.len, phi, o.lift * 2);
      plate(g, F, a, b, { w: o.w, side: cross(loft.normal(s, phi), norm([b[0] - a[0], b[1] - a[1], b[2] - a[2]])), out: loft.normal(s, phi), n: 2, rib: o.w * 0.07, tip: 0.76, blunt: true, cav: 0.2 });
    }
  }
}

/**
 * An eagle `h` metres high (talons to the top of the head) standing on the origin, facing +z. `heads`: 1 (a bird
 * in the round), 2 or 3 (the imperial eagle displayed). `crown`: crowns on the heads (and the great crown over a
 * double eagle). `spread`: the length of a wing in 0.9 h (0.78; 0 = no wings), `raise`: degrees the wings rise
 * above the horizontal (28; 36 for the eagle displayed). `wings: 'half'`: half open, arched up and hanging down beside
 * the body (`raise` 0 then). `sweep`: degrees the wings lean back from the shoulders (3). `on`: `'globe'` | `'wreath'` (the eagle stands on it; the
 * origin is then under the support). `relief`: a depth factor (0.35) to flatten it for a gable or a fence.
 * `regalia: false` leaves the sceptre and the orb out. `look`: `'left'` | `'right'` turns the single head.
 * `detail`: `'tiny'` | `'low'` | `'medium'` | `'high'` (by size when not given: tiny under 0.45 m, medium from
 * 1.4 m, else low). Returns `{ top, head, span, tips }` in the current frame.
 * @param {import('../geo.js').Geo} g
 * @param {Object} [o]
 */
export function eagle(g, o = {}) {
  const h = o.h || 1;
  const heads = o.heads || 1;
  const single = heads === 1;
  const spread = o.spread === undefined ? 0.78 : o.spread;
  const hung = o.wings === 'half';
  const raise = (o.raise === undefined ? (hung ? 0 : single ? 28 : 36) : o.raise) * DEG;
  const len = 0.9 * h * spread;
  const lift = o.on === 'globe' ? 0.5 * h : o.on === 'wreath' ? 0.07 * h : 0;
  const topAt = single ? (o.crown ? 1.12 : 1.0) : o.crown ? (heads === 3 ? 1.3 : 1.2) : 1.0;
  const out = { top: [0, lift + h * topAt, 0], head: [0, lift + h * 0.9, 0], span: 2 * (len * Math.cos(raise) + 0.13 * h), tips: [] };
  // by size when the caller names no detail: most eagles sit on a gable, a spire or a gate, far from the eye
  let r = o.detail === 'tiny' ? (g.far ? -1 : 0) : resOf(g, o.detail || (h >= 1.4 ? 'medium' : 'low'));
  if (!o.detail && h < 0.45 && r > 0) r = 0;
  const small = r === 2 && h < 0.6; // the birds on the cannons of a fence: fewer feathers, each as big as the eye can tell apart
  g.push();
  if (o.relief) g.scale(1, 1, o.relief === true ? 0.35 : o.relief);
  if (r < 0) {
    g.box({ w: spread ? out.span * 0.8 : h * 0.3, h: h * 0.9, d: h * 0.12, y: lift });
    if (lift) g.box({ w: h * 0.5, h: lift, d: h * 0.5 });
    g.pop();
    return out;
  }
  const F = new Finish(g, h * 1.4, o.finish !== false && r >= 1);
  const V = (x, y, z) => [x * h, lift + y * h, z * h];
  // ------------------------------------------------------------------------------------- the support
  if (o.on === 'globe') {
    blob(g, F, [0, 0.27 * h, 0], [0.27 * h, 0.27 * h, 0.27 * h], { seg: r >= 3 ? 20 : r === 2 ? 14 : r === 1 ? 10 : 6, rings: r >= 3 ? 12 : r === 2 ? 9 : r === 1 ? 6 : 4 });
  } else if (o.on === 'wreath') {
    const n = r >= 3 ? 20 : r === 2 ? 14 : r === 1 ? 8 : 5;
    const R0 = 0.3 * h;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU, b = ((i + 1.5) / n) * TAU;
      const p = [Math.sin(a) * R0, 0.035 * h, Math.cos(a) * R0], q = [Math.sin(b) * R0 * 1.06, 0.06 * h, Math.cos(b) * R0 * 1.06];
      plate(g, F, p, q, { w: 0.11 * h, side: [Math.sin(a), 0.4, Math.cos(a)], out: [0, 1, 0], n: r >= 2 ? 2 : 1, rib: 0.012 * h, back: true });
      if (r >= 2) plate(g, F, p, [Math.sin(b) * R0 * 0.82, 0.07 * h, Math.cos(b) * R0 * 0.82], { w: 0.09 * h, side: [Math.sin(a), 0.4, Math.cos(a)], out: [0, 1, 0], n: 1, rib: 0.01 * h, back: true });
    }
  }
  // ---------------------------------------------------------------------------------------- the body
  // stations from the root of the tail to the base of the neck `[y, z, w, back, breast]` in heights
  const st = single
    ? [[0.17, -0.13, 0.04, 0.025, 0.035], [0.24, -0.1, 0.12, 0.065, 0.09], [0.36, -0.055, 0.162, 0.09, 0.135], [0.49, -0.015, 0.175, 0.094, 0.16], [0.6, 0.015, 0.168, 0.088, 0.146],
      [0.69, 0.04, 0.132, 0.08, 0.112], [0.77, 0.065, 0.098, 0.07, 0.088], [0.84, 0.085, 0.08, 0.064, 0.074], [0.89, 0.1, 0.07, 0.058, 0.064]]
    : [[0.2, -0.02, 0.03, 0.02, 0.02], [0.27, -0.01, 0.085, 0.05, 0.07], [0.38, 0, 0.122, 0.066, 0.108], [0.5, 0.005, 0.15, 0.072, 0.124], [0.6, 0.005, 0.166, 0.068, 0.11],
      [0.67, 0, 0.152, 0.058, 0.08], [0.72, 0, 0.1, 0.04, 0.05]];
  const body = new Loft(st.map(([y, z, w, up, lo]) => ({ p: V(0, y, z), w: w * h, up: up * h, lo: lo * h, x: [1, 0, 0] })), { axis: [0, 1, 0] });
  const nphi = r >= 2 ? 14 : r === 1 ? 8 : 5;
  const rows = body.rows({ s0: 0, s1: st.length - 1, ns: r >= 2 ? 14 : r === 1 ? 7 : 3, nphi, capStart: 0.01 * h, capEnd: 0.012 * h });
  grid(g, F, rows.rows, { closed: true, flip: true });
  // the breast in rows of feathers (the breast is the side of phi = PI), every row over the roots of the one below it, round to the wings
  if (r >= 2) {
    const s1 = single ? 7.9 : 5.2, n = r >= 3 ? (single ? 13 : 9) : small ? 6 : single ? 11 : 8;
    scales(g, F, body, { rows: n, count: r >= 3 ? 13 : small ? 9 : 11, s0: 1.3, s1, phi0: Math.PI - 2.1, phi1: Math.PI + 2.1, len: ((s1 - 1.3) / (n - 1)) * 1.45, w: (r >= 3 ? 0.06 : small ? 0.085 : 0.07) * h, lift: 0.003 * h });
  }
  // ------------------------------------------------------------------------------------ the tail fan
  const nt = r >= 3 ? 7 : r === 2 ? 5 : r === 1 ? 3 : 1;
  for (let i = 0; i < nt; i++) {
    const a = nt === 1 ? 0 : mix(-30, 30, i / (nt - 1)) * DEG;
    // the eagle displayed spreads it between the legs; a bird in the round lets it hang behind
    const p = V(Math.sin(a) * 0.03, single ? 0.24 : 0.27, single ? -0.13 : -0.03);
    const q = single ? V(Math.sin(a) * 0.22, 0.24 - 0.2 * Math.cos(a), -0.33) : V(Math.sin(a) * 0.3, 0.27 - 0.27 * Math.cos(a), -0.05);
    plate(g, F, p, q, { w: (nt === 1 ? 0.3 : nt === 3 ? 0.16 : 0.11) * h, side: [Math.cos(a), Math.sin(a), 0], out: [0, 0, 1], n: r >= 2 ? 2 : 1, rib: 0.012 * h, back: true, blunt: true, tip: 0.62, root: r <= 1 ? 0.8 : undefined });
  }
  // --------------------------------------------------------------------------------------- the legs
  // a bird in the round stands on its feet under the body; the eagle displayed throws the thighs out
  const legOut = single ? 0 : 1;
  for (const s of [-1, 1]) {
    const hip = V(s * (0.1 + 0.015 * legOut), 0.245 + 0.015 * legOut, single ? -0.03 : 0.015);
    const knee = V(s * (0.11 + 0.06 * legOut), 0.14 + 0.05 * legOut, single ? 0.005 : 0.035);
    const foot = V(s * (0.12 + 0.09 * legOut), 0.035 + 0.045 * legOut, single ? 0.02 : 0.05);
    const tilt = norm([s * 0.35 * legOut + s * 0.05, -1, 0.1]);
    if (r >= 1) {
      // the feathered thigh
      const ax = [perp([1, 0, 0], tilt, [0, 0, 1]), tilt, cross(perp([1, 0, 0], tilt, [0, 0, 1]), tilt)];
      const wx = (single ? 0.074 : 0.066) * h, wz = (single ? 0.09 : 0.08) * h;
      if (r >= 2) {
        // from the knee up, its feathers lying down over each other
        const leg = new Loft([[0.125, 0.45], [0.09, 0.72], [0.03, 0.97], [-0.04, 0.98], [-0.09, 0.72], [-0.12, 0.3]].map(([d, k]) => ({ p: madd(hip, tilt, d * h), w: wx * k, up: wz * k, lo: wz * k, x: ax[0] })), { axis: mul(tilt, -1) });
        const lr = leg.rows({ s0: 0, s1: 5, ns: 6, nphi: 10, capStart: 0.004 * h, capEnd: 0.01 * h });
        grid(g, F, lr.rows, { closed: true, flip: true });
        scales(g, F, leg, { rows: r >= 3 ? 5 : small ? 3 : 4, count: r >= 3 ? 8 : small ? 6 : 7, s0: 0.75, s1: 4.2, phi0: 0, phi1: TAU, len: r >= 3 ? 1.1 : small ? 1.6 : 1.25, w: (r >= 3 ? 0.06 : small ? 0.077 : 0.066) * h, lift: 0.003 * h });
      } else blob(g, F, hip, [wx, 0.125 * h, wz], { seg: 5, rings: 3, axes: ax });
      tube(g, F, [knee, foot], [[0, 0.04 * h, 0.04 * h], [1, 0.028 * h, 0.03 * h]], { seg: r >= 2 ? 6 : 4, ref: [0, 0, 1] });
    } else {
      tube(g, F, [hip, foot], [[0, 0.06 * h, 0.06 * h], [1, 0.022 * h, 0.022 * h]], { seg: 3, ref: [0, 0, 1] });
    }
    if (r >= 2) {
      // three toes forward and one back, each ending in a claw
      for (const [dx, dz] of [[-0.6, 0.8], [0, 1], [0.6, 0.8], [0, -0.8]]) {
        const d = norm([dx, 0, dz]);
        tube(g, F, [foot, [foot[0] + d[0] * 0.055 * h, foot[1] - 0.006 * h, foot[2] + d[2] * 0.055 * h], [foot[0] + d[0] * 0.095 * h, foot[1] - 0.034 * h, foot[2] + d[2] * 0.095 * h]], [[0, 0.022 * h, 0.022 * h], [1, 0.016 * h, 0.018 * h], [2, 0.002 * h, 0.003 * h]], { seg: 4, ref: [0, 1, 0], endCap: 'pole' });
      }
    } else if (r === 1) blob(g, F, [foot[0], foot[1] - 0.012 * h, foot[2] + 0.02 * h], [0.045 * h, 0.022 * h, 0.065 * h], { seg: 5, rings: 3 });
    if (!single && r >= 1 && o.regalia !== false) {
      // the sceptre in the right talons, the orb in the left
      if (s < 0) {
        const a = [foot[0] + 0.03 * h, foot[1] - 0.06 * h, foot[2] + 0.01 * h], b = [foot[0] - 0.09 * h, foot[1] + 0.3 * h, foot[2] + 0.02 * h];
        tube(g, F, [a, b], [[0, 0.012 * h, 0.012 * h], [1, 0.012 * h, 0.012 * h]], { seg: r >= 2 ? 5 : 3, ref: [0, 0, 1], startCap: true, endCap: true });
        blob(g, F, madd(b, norm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]), 0.03 * h), [0.028 * h, 0.036 * h, 0.028 * h], { seg: r >= 2 ? 6 : 4, rings: r >= 2 ? 4 : 2 });
      } else {
        const c = [foot[0] + 0.02 * h, foot[1] - 0.045 * h, foot[2] + 0.012 * h];
        blob(g, F, c, [0.05 * h, 0.05 * h, 0.05 * h], { seg: r >= 2 ? 8 : 5, rings: r >= 2 ? 5 : 3 });
        if (r >= 2) {
          cuboid(g, F, [c[0], c[1] + 0.075 * h, c[2]], [1, 0, 0], [0, 1, 0], [0, 0, 1], 0.008 * h, 0.03 * h, 0.008 * h);
          cuboid(g, F, [c[0], c[1] + 0.08 * h, c[2]], [1, 0, 0], [0, 1, 0], [0, 0, 1], 0.022 * h, 0.008 * h, 0.008 * h);
        }
      }
    }
  }
  // ----------------------------------------------------------------------------------- necks and heads
  const hs = (single ? (r >= 2 ? 0.08 : 0.092) : r >= 2 ? 0.068 : 0.078) * h;
  if (single) {
    const look = o.look === 'left' ? 55 : o.look === 'right' ? -55 : 0;
    const c = V(Math.sin(look * DEG) * 0.02, 0.922, 0.115);
    head(g, F, c, norm([Math.sin(look * DEG), -0.2, Math.cos(look * DEG)]), hs, r, [-1.0, -1.55]);
    if (o.crown) crown(g, F, [c[0], c[1] + hs * 0.74, c[2]], [0, 1, 0], hs * 0.85, r);
    out.head = c;
  } else {
    const list = heads === 2 ? [-1, 1] : [-1, 0, 1];
    for (const s of list) {
      const c = s ? V(s * 0.17, 0.9, 0.005) : V(0, 0.97, 0.03);
      const path = s ? [V(s * 0.06, 0.66, 0), V(s * 0.1, 0.76, 0), V(s * 0.145, 0.855, 0)] : [V(0, 0.68, 0.005), V(0, 0.8, 0.012), V(0, 0.92, 0.02)];
      if (r >= 2) {
        // the neck in rows of hackles, longer towards the breast
        const P2 = [...path, madd(path[2], norm([path[2][0] - path[1][0], path[2][1] - path[1][1], path[2][2] - path[1][2]]), 0.05 * h)];
        const neck = new Loft(P2.map((p, i) => ({ p, w: [0.09, 0.07, 0.057, 0.048][i] * h, up: [0.07, 0.064, 0.056, 0.048][i] * h, lo: [0.074, 0.066, 0.058, 0.05][i] * h, x: [1, 0, 0] })));
        const nr = neck.rows({ s0: 0, s1: 3, ns: 6, nphi: 10, capStart: 0.004 * h, capEnd: 0.01 * h });
        grid(g, F, nr.rows, { closed: true, flip: true });
        scales(g, F, neck, { rows: r >= 3 ? 6 : small ? 4 : 5, count: r >= 3 ? 8 : small ? 6 : 7, s0: 0.5, s1: 2.85, phi0: 0, phi1: TAU, len: r >= 3 ? 0.72 : small ? 1.0 : 0.8, w: (r >= 3 ? 0.05 : small ? 0.066 : 0.056) * h, lift: 0.003 * h });
      } else if (r >= 1) tube(g, F, path, [[0, 0.086 * h, 0.07 * h], [1, 0.068 * h, 0.064 * h], [2, 0.056 * h, 0.058 * h]], { seg: 5, ref: [0, 0, 1] });
      else tube(g, F, [path[0], path[2]], [[0, 0.07 * h, 0.06 * h], [1, 0.05 * h, 0.05 * h]], { seg: 3, ref: [0, 0, 1] });
      head(g, F, c, s ? norm([s, -0.12, 0.1]) : norm([0, -0.12, 1]), hs, r, s ? [-1.4, -1.0] : [-1.0, -1.55]);
      if (o.crown) crown(g, F, [c[0] - s * 0.008 * h, c[1] + hs * 0.72, c[2]], [s * 0.1, 1, 0], hs * 0.82, r);
    }
    if (o.crown) {
      // the great crown over the heads, its two ribbons flying down to them (without them it hangs in the air)
      const base = V(0, heads === 3 ? 1.14 : 1.03, 0);
      crown(g, F, base, [0, 1, 0], hs * 1.3, r);
      if (r >= 1) {
        for (const s of [-1, 1]) {
          const y0 = heads === 3 ? 1.14 : 1.03;
          const pts = [V(s * 0.03, y0 + 0.01, -0.005), V(s * 0.09, y0 - 0.015, -0.01), V(s * 0.15, y0 + 0.005, -0.012), V(s * 0.21, y0 - 0.05, -0.015)];
          tube(g, F, pts, [[0, 0.02 * h, 0.006 * h], [1, 0.022 * h, 0.006 * h], [2, 0.024 * h, 0.006 * h], [3, 0.03 * h, 0.006 * h]], { seg: 4, ref: [0, 0, 1], endCap: 'pole' });
        }
      }
    }
    out.head = V(0, 0.9, 0);
  }
  // --------------------------------------------------------------------------------------- the wings
  if (spread > 0) {
    for (const s of [-1, 1]) {
      const arm = o.sweep ? norm([s * Math.cos(raise) * Math.cos(o.sweep * DEG), Math.sin(raise), -Math.cos(raise) * Math.sin(o.sweep * DEG)]) : norm([s * Math.cos(raise), Math.sin(raise), -0.06]);
      const root = V(s * (single ? 0.125 : 0.13), single ? 0.64 : 0.62, single ? -0.03 : -0.025);
      const w = wing(g, F, { root, len, arm, fan: [s * Math.sin(raise) * 0.6, -1, 0], shape: hung ? 'hung' : 'spread', turn: hung ? 0.12 : 1, r, curl: 0, long: single ? 1.28 : 1.12, rootLen: single ? 0.9 : 0.95, droop: single ? 0 : 8, wide: r >= 2 ? 1.45 : 1.15, rows: ROWS[small ? 'small' : r] });
      out.tips.push(w.tip);
    }
  }
  g.pop();
  return out;
}
