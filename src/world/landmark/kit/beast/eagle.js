/**
 * The eagle of the monuments: a bird in the round with its wings spread (wing.js), one head looking ahead, or
 * the two (three) heads of the imperial eagle in profile under their crowns, with sceptre and orb in the talons;
 * standing on a globe or a wreath when asked, flattened to a relief for a gable or a fence.
 *
 * Detail steps: 3 high and 2 medium = a lofted body with feathered breast and thighs, necks, heads with brow,
 * eye and hooked beak, wings in two or three rows of feathers, a tail fan, toes; 1 low = the same masses in a
 * few hundred triangles; 0 tiny (the mid level, and every eagle under 0.45 m: the 136 of the Alexander Column
 * railing) = about a hundred triangles; far = one slab.
 */
import { Finish, Loft, TAU, add, mul, madd, norm, cross, perp, mix, grid, tube, blob, plate, turned, cuboid } from './mesh.js';
import { resOf } from './cat.js';
import { wing } from './wing.js';

const DEG = Math.PI / 180;

/** The head of an eagle at `c`, looking along `dir`, of radius `s`. */
function head(g, F, c, dir, s, r) {
  const up = perp([0, 1, 0], dir, [0, 0, 1]);
  const side = cross(up, dir);
  const P = (a, b, d = 0) => [c[0] + dir[0] * a * s + up[0] * b * s + side[0] * d * s, c[1] + dir[1] * a * s + up[1] * b * s + side[1] * d * s, c[2] + dir[2] * a * s + up[2] * b * s + side[2] * d * s];
  const seg = r >= 3 ? 12 : r === 2 ? 8 : r === 1 ? 6 : 4;
  blob(g, F, P(0.15, 0), [s * 0.8, s * 0.84, s * 1.08], { seg, rings: r >= 2 ? seg / 2 + 1 : r === 1 ? 4 : 2, axes: [side, up, dir] });
  if (r <= 0) {
    // the beak: one blade
    plate(g, F, P(0.9, 0.1), P(1.9, -0.55), { w: s * 0.5, side, out: up, n: 1, rib: s * 0.2 });
    return;
  }
  // the hooked upper beak and the lower one under it
  const bs = r >= 2 ? 6 : 4;
  tube(g, F, [P(0.8, 0.08), P(1.5, -0.02), P(1.92, -0.42), P(1.82, -0.82)], [[0, 0.34 * s, 0.42 * s], [1, 0.24 * s, 0.32 * s], [2, 0.1 * s, 0.15 * s], [3, 0.012 * s, 0.02 * s]], { seg: bs, ref: up, endCap: 'pole', cav: () => 0.05 });
  tube(g, F, [P(0.75, -0.36), P(1.25, -0.46), P(1.6, -0.5)], [[0, 0.24 * s, 0.14 * s], [1, 0.17 * s, 0.1 * s], [2, 0.02 * s, 0.02 * s]], { seg: 4, ref: up, endCap: 'pole', cav: () => 0.4 });
  if (r >= 2) {
    for (const k of [-1, 1]) {
      // the brow over the eye, the eye in its shade
      blob(g, F, P(0.62, 0.42, k * 0.52), [s * 0.2, s * 0.13, s * 0.42], { seg: 5, rings: 3, axes: [side, up, norm(add(dir, mul(up, -0.25)))] });
      blob(g, F, P(0.6, 0.17, k * 0.7), [s * 0.1, s * 0.12, s * 0.13], { seg: 5, rings: 3, axes: [side, up, dir], cav: 0.9 });
    }
  }
}

/** An imperial crown of radius `s` standing on `base` along `ax`. */
function crown(g, F, base, ax, s, r) {
  if (r <= 0) {
    turned(g, F, base, ax, [[0.7 * s, 0, 0.2], [0.001, 1.25 * s, 0]], 4);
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

/**
 * An eagle `h` metres high (talons to the top of the head) standing on the origin, facing +z. `heads`: 1, 2 or
 * 3. `crown`: crowns on the heads (and the great crown over a double eagle). `spread`: the length of a wing in
 * 0.9 h (0.78; 0 = no wings), `raise`: degrees the wings rise above the horizontal (28; 50 for the heraldic
 * eagle displayed). `on`: `'globe'` | `'wreath'` (the eagle stands on it; the origin is then under the support).
 * `relief`: a depth factor (0.35) to flatten it for a gable or a fence. `regalia: false` leaves the sceptre and the
 * orb out. `detail`: `'tiny'` | `'low'` | `'medium'` | `'high'` (by size when not given: tiny under 0.45 m,
 * medium from 2 m, else low). Returns `{ top, head,
 * span, tips }` in the current frame.
 * @param {import('../geo.js').Geo} g
 * @param {Object} [o]
 */
export function eagle(g, o = {}) {
  const h = o.h || 1;
  const heads = o.heads || 1;
  const spread = o.spread === undefined ? 0.78 : o.spread;
  const raise = (o.raise === undefined ? 28 : o.raise) * DEG;
  const len = 0.9 * h * spread;
  const lift = o.on === 'globe' ? 0.5 * h : o.on === 'wreath' ? 0.07 * h : 0;
  const out = { top: [0, lift + h * (o.crown ? 1.12 : 0.92), 0], head: [0, lift + h * 0.86, 0], span: 2 * (len * Math.cos(raise) + 0.11 * h), tips: [] };
  // by size when the caller names no detail: most eagles sit on a gable, a spire or a gate, far from the eye
  let r = o.detail === 'tiny' ? 0 : resOf(g, o.detail || (h >= 2 ? 'medium' : 'low'));
  if (!o.detail && h < 0.45 && r > 0) r = 0;
  g.push();
  if (o.relief) g.scale(1, 1, o.relief === true ? 0.35 : o.relief);
  if (r < 0) {
    g.box({ w: spread ? out.span * 0.8 : h * 0.3, h: h * 0.9, d: h * 0.12, y: lift });
    if (lift) g.box({ w: h * 0.5, h: lift, d: h * 0.5 });
    g.pop();
    return out;
  }
  const F = new Finish(g, h * 1.4, o.finish !== false && r >= 1);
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
  // the bird sits low over its feet: heights of the old upright scheme, the legs shortened
  const Y = (v) => lift + (v - 0.085) * 1.093 * h;
  // ---------------------------------------------------------------------------------------- the body
  // stations from the root of the tail to the base of the neck: `up` is the back, `lo` the breast
  const single = heads === 1;
  const st = [
    [0.26, -0.03, 0.02, 0.02, 0.02], [0.3, -0.01, 0.1, 0.07, 0.085], [0.4, 0.0, 0.148, 0.09, 0.135], [0.5, 0.01, 0.155, 0.09, 0.155],
    [0.6, 0.005, single ? 0.12 : 0.135, 0.08, 0.115], [0.67, 0, single ? 0.075 : 0.1, 0.06, 0.07],
  ];
  if (single) st.push([0.76, 0.0, 0.056, 0.05, 0.056], [0.84, 0.012, 0.05, 0.046, 0.05]);
  else st.push([0.7, 0, 0.04, 0.03, 0.03]);
  const body = new Loft(st.map(([y, z, w, up, lo]) => ({ p: [0, Y(y), z * h], w: w * h, up: up * h, lo: lo * h, x: [1, 0, 0] })), { axis: [0, 1, 0] });
  const nphi = r >= 3 ? 20 : r === 2 ? 14 : r === 1 ? 8 : 5;
  const rows = body.rows({
    s0: 0, s1: st.length - 1, ns: r >= 3 ? 22 : r === 2 ? 14 : r === 1 ? 7 : 3, nphi,
    // breast feathers: rows of scales, at the high step
    disp: r >= 3 ? (s, phi) => (Math.cos(phi) < 0.2 ? 0.006 * h * (((s * 3.2 + (Math.round((phi / TAU) * 14) % 2) * 0.5) % 1) - 0.5) : 0) : null,
    capStart: 0.01 * h, capEnd: 0.01 * h,
  });
  grid(g, F, rows.rows, { closed: true, flip: true });
  // ------------------------------------------------------------------------------------ the tail fan
  const nt = r >= 3 ? 7 : r === 2 ? 5 : r === 1 ? 3 : 1;
  for (let i = 0; i < nt; i++) {
    const a = nt === 1 ? 0 : mix(-34, 34, i / (nt - 1)) * DEG;
    const p = [Math.sin(a) * 0.03 * h, Y(0.32), -0.045 * h], q = [Math.sin(a) * 0.27 * h, Y(0.32 - 0.21 * Math.cos(a)), -0.12 * h];
    plate(g, F, p, q, { w: (nt === 1 ? 0.3 : 0.1) * h, side: [Math.cos(a), Math.sin(a), 0], out: [0, 0, 1], n: r >= 2 ? 2 : 1, rib: 0.012 * h, back: true, blunt: true, tip: 0.6 });
  }
  // --------------------------------------------------------------------------------------- the legs
  for (const s of [-1, 1]) {
    if (r >= 1) blob(g, F, [s * 0.095 * h, Y(0.3), 0.02 * h], [0.062 * h, 0.115 * h, 0.075 * h], { seg: r >= 2 ? 8 : 5, rings: r >= 2 ? 5 : 3 });
    const foot = [s * 0.125 * h, Y(0.12), 0.05 * h];
    if (r >= 1) tube(g, F, [[s * 0.1 * h, Y(0.24), 0.03 * h], foot], [[0, 0.042 * h, 0.042 * h], [1, 0.028 * h, 0.028 * h]], { seg: r >= 2 ? 6 : 4, ref: [0, 0, 1] });
    if (r >= 2) {
      for (const [dx, dz] of [[-0.6, 0.8], [0, 1], [0.6, 0.8], [0, -0.8]]) {
        const d = norm([dx, 0, dz]);
        tube(g, F, [foot, [foot[0] + d[0] * 0.05 * h, Y(0.115), foot[2] + d[2] * 0.05 * h], [foot[0] + d[0] * 0.085 * h, Y(0.088), foot[2] + d[2] * 0.085 * h]], [[0, 0.02 * h, 0.02 * h], [1, 0.015 * h, 0.016 * h], [2, 0.002 * h, 0.003 * h]], { seg: 4, ref: [0, 1, 0], endCap: 'pole' });
      }
    } else if (r === 1) blob(g, F, [foot[0], Y(0.105), foot[2] + 0.02 * h], [0.04 * h, 0.02 * h, 0.06 * h], { seg: 5, rings: 3 });
    if (!single && r >= 2 && o.regalia !== false) {
      // the sceptre in the right talons, the orb in the left
      if (s < 0) {
        tube(g, F, [[foot[0] + 0.02 * h, Y(0.088), foot[2]], [foot[0] - 0.1 * h, Y(0.4), foot[2] + 0.01 * h]], [[0, 0.012 * h, 0.012 * h], [1, 0.012 * h, 0.012 * h]], { seg: 5, ref: [0, 0, 1], startCap: true, endCap: true });
        blob(g, F, [foot[0] - 0.108 * h, Y(0.425), foot[2] + 0.01 * h], [0.028 * h, 0.035 * h, 0.028 * h], { seg: 6, rings: 4 });
      } else {
        blob(g, F, [foot[0] + 0.02 * h, Y(0.14), foot[2] + 0.01 * h], [0.05 * h, 0.05 * h, 0.05 * h], { seg: 8, rings: 5 });
        cuboid(g, F, [foot[0] + 0.02 * h, Y(0.21), foot[2] + 0.01 * h], [1, 0, 0], [0, 1, 0], [0, 0, 1], 0.008 * h, 0.03 * h, 0.008 * h);
        cuboid(g, F, [foot[0] + 0.02 * h, Y(0.215), foot[2] + 0.01 * h], [1, 0, 0], [0, 1, 0], [0, 0, 1], 0.022 * h, 0.008 * h, 0.008 * h);
      }
    }
  }
  // ----------------------------------------------------------------------------------- necks and heads
  const hs = (single ? 0.074 : 0.066) * h;
  if (single) {
    const c = [0, Y(0.86), 0.02 * h];
    const look = o.look === 'left' ? 55 : o.look === 'right' ? -55 : 0;
    head(g, F, c, norm([Math.sin(look * DEG), -0.12, Math.cos(look * DEG)]), hs, r);
    if (o.crown) crown(g, F, [c[0], c[1] + hs * 0.8, c[2]], [0, 1, 0], hs * 0.85, r);
    out.head = c;
  } else {
    const list = heads === 2 ? [-1, 1] : [-1, 0, 1];
    for (const s of list) {
      const c = [s * 0.185 * h, Y(s ? 0.85 : 0.9), s ? 0 : 0.03 * h];
      const path = [[s * 0.045 * h, Y(0.62), 0], [s * 0.1 * h, Y(0.73), 0], [s * 0.155 * h, Y(0.82), s ? 0 : 0.02 * h]];
      if (r >= 1) tube(g, F, path, [[0, 0.075 * h, 0.075 * h], [1, 0.062 * h, 0.064 * h, 0, null, r >= 2 ? { n: 6, a: 0.1 } : null], [2, 0.052 * h, 0.056 * h]], { seg: r >= 3 ? 12 : r === 2 ? 8 : 5, ref: [0, 0, 1] });
      else tube(g, F, [path[0], path[2]], [[0, 0.065 * h, 0.065 * h], [1, 0.05 * h, 0.05 * h]], { seg: 3, ref: [0, 0, 1] });
      head(g, F, c, s ? norm([s, -0.1, 0.12]) : norm([0, -0.1, 1]), hs, r);
      if (o.crown) crown(g, F, [c[0], c[1] + hs * 0.78, c[2]], [s * 0.12, 1, 0], hs * 0.8, r);
    }
    // the great crown over the heads
    if (o.crown) crown(g, F, [0, Y(heads === 3 ? 1.06 : 0.98), 0], [0, 1, 0], hs * 1.25, r);
  }
  // --------------------------------------------------------------------------------------- the wings
  if (spread > 0) {
    for (const s of [-1, 1]) {
      const arm = norm([s * Math.cos(raise), Math.sin(raise), -0.06]);
      const w = wing(g, F, { root: [s * 0.105 * h, Y(0.6), -0.03 * h], len, arm, fan: [s * Math.sin(raise) * 0.6, -1, 0], shape: 'spread', r, curl: 0, long: 1.0 });
      out.tips.push(w.tip);
    }
  }
  g.pop();
  return out;
}
