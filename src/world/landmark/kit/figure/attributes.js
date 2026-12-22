/**
 * Attributes of the sculpted figure: what a statue holds, carries or leans on. Every item is drawn in the frame
 * of the figure (origin between the feet, +y up, +z front, +x the figure's left) from the frame of the hand that
 * holds it (`handFrame`): `grip` (the centre of the closed fingers, or the palm), `D` (along the fingers), `N`
 * (out of the palm), `T` (towards the thumb). Cheap at resolution 1 and 0 (roof and attic statues), a few
 * hundred triangles each at 2 and 3.
 *
 * Types: cross, staff, spear, banner, trident, sword, shield, club, torch, trumpet, wreath, flowers, garland,
 * cornucopia, branch, palm, scroll, book, mirror, scales, sceptre, globe, lyre, mask, vessel (urn, jug,
 * amphora), serpent, sickle, sheaf, lionskin, owl, eagle, putto (a child at the figure's side).
 */
import { TAU, add, sub, mul, madd, dot, cross, len, norm, perp, clamp, mix, smooth, lerp3, grid, tube, blob, prng } from './mesh.js';

/** Default hand shape for an item (the hand closes round a pole, lies open under a globe, ...). */
export function itemHand(item, arm) {
  if (!item) return null;
  const t = typeof item === 'string' ? item : item.type;
  if (t === 'globe' || t === 'owl' || t === 'eagle' || (t === 'book' && item.open)) return 'up';
  if (t === 'shield') return 'fist';
  if (t === 'lionskin' || t === 'serpent' || t === 'putto') return 'open';
  if (t === 'vessel' || t === 'urn' || t === 'jug' || t === 'amphora') return arm && Array.isArray(arm) && arm[0] > 100 ? 'up' : 'hold';
  return 'hold';
}

/** The frame of hand `side` (see the file header). */
export function handFrame(S, side, shape) {
  const H = S.H;
  const A = S.arms[side];
  const D = A.fo, N = A.pn;
  const T = norm(mul(cross(N, D), side));
  const closed = shape === 'hold' || shape === 'fist' || shape === 'point';
  const grip = closed ? madd(madd(A.wr, D, H * 0.044), N, H * 0.013) : madd(madd(A.wr, D, H * 0.032), N, H * 0.014);
  return { side, H, D, N, T, grip, wr: A.wr, el: A.el, sh: A.sh, out: [side, 0, 0] };
}

/* --------------------------------------------------------------------------------------- primitives */

/** A rod from `a` to `b` (radii `r0`, `r1`), closed at both ends. */
export function rod(g, F, a, b, r0, r1, seg, o = {}) {
  if (len(sub(b, a)) < 1e-6) return;
  tube(g, F, [a, b], [[0, r0, (o.flat || 1) * r0], [1, r1, (o.flat || 1) * r1]], {
    seg,
    ref: o.ref || [0, 0, 1],
    startCap: o.start === undefined ? 'pole' : o.start,
    endCap: o.end === undefined ? 'pole' : o.end,
    capRings: 1,
    cav: o.cav,
  });
}

/** A solid of revolution about the line from `base` along the unit `axis`: `prof` = `[[radius, height], ...]`
 *  listed from the bottom up along the outside (a radius of 0 closes it). `sq` flattens it towards `ref`. */
export function lathe(g, F, base, axis, prof, seg, o = {}) {
  // a third element `true` marks a sharp edge (a rim): the surface is cut there into separate bands, so the
  // normals do not smooth across it (a doubled ring would leave a band of zero-area triangles)
  const chain = [base, madd(base, axis, 1)];
  const opt = { seg, ref: o.ref || perp([0, 0, 1], axis), cav: o.cav };
  let st = [];
  prof.forEach(([r, y, edge], i) => {
    st.push([y, r, r * (o.sq || 1)]);
    if (edge && i > 0 && i < prof.length - 1) {
      if (st.length >= 2) tube(g, F, chain, st, opt);
      st = [[y, r, r * (o.sq || 1)]];
    }
  });
  if (st.length >= 2) tube(g, F, chain, st, opt);
}

/** A box centred on `c` with half sizes along the frame `X`, `Y`, `Z`. */
export function cuboid(g, F, c, X, Y, Z, hx, hy, hz, cav = 0) {
  const rh = dot(cross(X, Y), Z) > 0;
  const faces = [
    [X, hx, Y, hy, Z, hz], [mul(X, -1), hx, Z, hz, Y, hy],
    [Y, hy, Z, hz, X, hx], [mul(Y, -1), hy, X, hx, Z, hz],
    [Z, hz, X, hx, Y, hy], [mul(Z, -1), hz, Y, hy, X, hx],
  ];
  for (const [n, hn, u0, hu, v0, hv] of faces) {
    const u = rh ? u0 : v0, v = rh ? v0 : u0, su = rh ? hu : hv, sv = rh ? hv : hu;
    const o = madd(c, n, hn);
    const i0 = g.nv;
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) F.vert(madd(madd(o, u, a * su), v, b * sv), n, cav);
    g.tri(i0, i0 + 1, i0 + 2);
    g.tri(i0, i0 + 2, i0 + 3);
  }
}

/**
 * A rough block of stone standing on the ground at `c` ([x, z] of its middle): half sizes `hw`, `hd`, height `h`;
 * broken faces (flat facets), broad at the foot, a worn top to sit or to stand on. `n` facets round (10).
 */
export function rockMass(g, F, c, hw, h, hd, n = 10, seed = 31) {
  const rnd = prng(seed);
  const prof = [[0, 1.14], [0.16, 1.17], [0.5, 1.02], [0.82, 0.96], [0.97, 0.8], [1, 0.62]];
  const face = [];
  for (let j = 0; j < n; j++) face.push(0.86 + 0.3 * rnd());
  const rows = prof.map(([v, k], i) => {
    const row = [];
    for (let j = 0; j < n; j++) {
      const a = ((j + 0.35 * Math.sin(i * 1.7 + j)) / n) * TAU;
      const f = face[j] * k * (0.95 + 0.1 * rnd());
      // a squarish plan: a block, not a ball
      const sq = 1 / Math.pow(Math.pow(Math.abs(Math.sin(a)), 4) + Math.pow(Math.abs(Math.cos(a)), 4), 0.25);
      row.push([c[0] + Math.sin(a) * hw * f * sq, v * h * (i === prof.length - 1 ? 1 : 0.97 + 0.06 * rnd()), c[1] + Math.cos(a) * hd * f * sq]);
    }
    return row;
  });
  const quad = (p, q, r, t, cav) => {
    const nn = norm(cross(sub(q, p), sub(t, p)), [0, 1, 0]);
    const i0 = g.nv;
    for (const v of [p, q, r, t]) F.vert(v, nn, cav);
    g.tri(i0, i0 + 1, i0 + 2);
    g.tri(i0, i0 + 2, i0 + 3);
  };
  for (let i = 0; i + 1 < rows.length; i++) {
    for (let j = 0; j < n; j++) {
      const j1 = (j + 1) % n;
      quad(rows[i][j], rows[i][j1], rows[i + 1][j1], rows[i + 1][j], i === 0 ? 0.3 : 0.1);
    }
  }
  // the top
  const top = rows[rows.length - 1];
  const i0 = g.nv;
  F.vert([c[0], h, c[1]], [0, 1, 0], 0.05);
  for (const p of top) F.vert(p, [0, 1, 0], 0.05);
  for (let j = 0; j < n; j++) g.tri(i0, i0 + 1 + j, i0 + 1 + ((j + 1) % n));
}

/** A thin sheet with thickness `t`: `rows` of points; both faces are drawn (and the edges at resolution 2+). */
function sheet(g, F, rows, t, cav, edges = true) {
  const R = rows.length, C = rows[0].length;
  const nrm = rows.map((row, i) => row.map((p, j) => {
    const du = sub(row[Math.min(C - 1, j + 1)], row[Math.max(0, j - 1)]);
    const dv = sub(rows[Math.min(R - 1, i + 1)][j], rows[Math.max(0, i - 1)][j]);
    return norm(cross(du, dv), [0, 0, 1]);
  }));
  const A = rows.map((row, i) => row.map((p, j) => madd(p, nrm[i][j], t / 2)));
  const B = rows.map((row, i) => row.map((p, j) => madd(p, nrm[i][j], -t / 2)));
  grid(g, F, A, { closed: false, cav });
  grid(g, F, B, { closed: false, flip: true, cav });
  if (edges) {
    // the rims: strips joining the two faces along the four borders
    const rim = (pa, pb) => grid(g, F, [pa, pb], { closed: false });
    rim(A[0], B[0]);
    rim(B[R - 1], A[R - 1]);
    rim(B.map((r) => r[0]), A.map((r) => r[0]));
    rim(A.map((r) => r[C - 1]), B.map((r) => r[C - 1]));
  }
}

/* ------------------------------------------------------------------------------- carved clusters */

/**
 * A carved flower head at `c` facing `d`, radius `r` (metres): a round heart in a ring of five or six cupped
 * petals with dark cuts between them (a ball on a stick does not read as a flower at 3 m).
 */
export function flowerHead(g, F, c, d, r, R, rnd) {
  const X = perp([1, 0, 0], d), Z = norm(cross(X, d));
  const n = R.r >= 3 ? 6 : 5;
  const ph = rnd() * TAU;
  for (let i = 0; i < n; i++) {
    const a = ph + (i / n) * TAU;
    const o = add(mul(X, Math.cos(a)), mul(Z, Math.sin(a)));
    const pd = norm(madd(o, d, 0.45));
    const t = norm(cross(d, o));
    blob(g, F, madd(madd(c, o, r * 0.5), d, -r * 0.08), [r * 0.36, r * 0.5, r * 0.15], { seg: 5, rings: 3, axes: [t, pd, norm(cross(t, pd))], cav: 0.28 });
  }
  blob(g, F, madd(c, d, r * 0.12), [r * 0.38, r * 0.28, r * 0.38], { seg: 6, rings: 3, axes: [X, d, Z], cav: 0.45 });
}

/** A bunch of grapes hanging from `top` along `down`, `l` long (metres): rows of berries narrowing to a point. */
export function grapeBunch(g, F, top, down, l, R, rnd) {
  const X = perp([1, 0, 0], down), Z = norm(cross(X, down));
  const br = l * 0.1;
  const rows = R.r >= 3 ? [6, 6, 5, 4, 3, 1] : [5, 4, 3, 1];
  const nr = rows.length;
  for (let k = 0; k < nr; k++) {
    const t = (k + 0.5) / nr;
    const ring = l * 0.2 * (1 - 0.75 * t) + (rows[k] === 1 ? -l * 0.2 : 0);
    const ph = k * 0.6 + rnd();
    for (let i = 0; i < rows[k]; i++) {
      const a = ph + (i / rows[k]) * TAU;
      const p = madd(madd(madd(top, down, l * (0.08 + 0.86 * t)), X, Math.cos(a) * Math.max(0, ring)), Z, Math.sin(a) * Math.max(0, ring));
      blob(g, F, p, [br, br * 1.08, br], { seg: 6, rings: 3, axes: [X, down, Z], cav: 0.3 + 0.25 * rnd() });
    }
  }
}

/**
 * An ear of wheat from `base` along `d`, `l` long: a thin stalk, the head of grains set alternately in two rows
 * over its upper third, and the awns.
 */
export function wheatEar(g, F, base, d, l, R, rnd) {
  const H = l;
  const X = perp([1, 0, 0], d);
  const hs = madd(base, d, l * 0.6);
  rod(g, F, base, hs, H * 0.012, H * 0.01, 3);
  const n = R.r >= 3 ? 7 : 4;
  for (let i = 0; i < n; i++) {
    const s = i % 2 ? 1 : -1;
    const u = l * (0.6 + (0.36 * i) / n);
    const gd = norm(madd(d, X, s * 0.45));
    blob(g, F, madd(madd(base, d, u), X, s * l * 0.018), [l * 0.022, l * 0.045, l * 0.02], { seg: 4, rings: 2, axes: [X, gd, norm(cross(X, gd))], cav: 0.2 });
  }
  if (R.r >= 3) {
    const tip = madd(base, d, l * 0.96);
    for (const s of [-1, 1]) rod(g, F, tip, madd(madd(tip, d, l * 0.22), X, s * l * 0.05 * (0.6 + rnd() * 0.6)), H * 0.004, H * 0.003, 3);
  }
}

/** A leaf (flattened tube) from `a` along `d`, length `l`, width `w`, facing `n`. */
export function leaf(g, F, a, d, n, l, w, seg = 4) {
  const m = madd(madd(a, d, l * 0.5), n, l * 0.06);
  const e = madd(madd(a, d, l), n, -l * 0.04);
  tube(g, F, [a, m, e], [[0, w * 0.15, w * 0.05], [1, w * 0.5, w * 0.08], [2, w * 0.05, w * 0.02]], { seg, ref: n, startCap: 'pole', endCap: 'pole' });
}

const UP = [0, 1, 0];

function segN(R, hi, lo) {
  return R.r >= 3 ? hi : R.r === 2 ? Math.max(lo, Math.round(hi * 0.7)) : lo;
}

/* ------------------------------------------------------------------------------------- the items */

/** Long items standing on the ground through the hand: cross, staff, spear, banner, trident. */
function pole(g, F, S, R, hf, it) {
  const H = S.H, s = hf.side;
  const grip = hf.grip;
  const base = [grip[0] + s * H * 0.02, 0, grip[2] + H * 0.02];
  const dir = norm(sub(grip, base), UP);
  const topY = Math.max((it.h || 1.5) * H, grip[1] + 0.15 * H);
  const top = madd(base, dir, topY / Math.max(0.2, dir[1]));
  const pr = H * 0.011;
  const sg = segN(R, 8, R.r === 1 ? 5 : 4);
  const Z = perp([0, 0, 1], dir), X = norm(cross(dir, Z));
  const type = it.type;
  rod(g, F, base, top, pr * 1.3, pr * 1.1, sg);
  if (type === 'cross') {
    const cw = (it.w || 0.3) * H, t = pr * 1.3;
    cuboid(g, F, madd(top, dir, -cw * 0.42 + t), X, dir, Z, cw / 2, t, t);
    cuboid(g, F, madd(top, dir, -cw * 0.3), X, dir, Z, t, cw * 0.3, t);
    if (R.r >= 2) for (const p of [madd(madd(top, dir, -cw * 0.42 + t), X, cw / 2), madd(madd(top, dir, -cw * 0.42 + t), X, -cw / 2), top]) blob(g, F, p, [t * 1.6, t * 1.6, t * 1.6], { seg: 6, rings: 3 });
  } else if (type === 'spear') {
    // a leaf-shaped blade with a socket
    const blade = R.r <= 0 ? [[0, pr * 3, pr * 0.9], [1, 0, 0]] : [[0, pr * 1.4, pr * 1.4], [0.15, pr * 3.2, pr * 0.9], [0.45, pr * 2.6, pr * 0.7], [1, 0, 0]];
    tube(g, F, [top, madd(top, dir, H * 0.14)], blade, { seg: R.r >= 2 ? 6 : 4, ref: Z, startCap: 'pole' });
  } else if (type === 'trident') {
    const w = H * 0.065;
    rod(g, F, madd(top, X, -w), madd(top, X, w), pr * 1.1, pr * 1.1, R.r >= 2 ? 6 : 4, { ref: dir, start: true, end: true });
    for (const k of [-1, 0, 1]) {
      const a = madd(top, X, k * w);
      const b = madd(madd(a, dir, H * (k ? 0.09 : 0.12)), X, k * w * 0.15);
      rod(g, F, a, b, pr * 0.9, pr * 0.5, R.r >= 2 ? 5 : 3);
      tube(g, F, [b, madd(b, dir, H * 0.03)], [[0, pr * 1.8, pr * 0.7], [1, 0, 0]], { seg: 4, ref: Z, startCap: 'pole' });
    }
  } else if (type === 'banner') {
    // the cloth from the top of the pole, hanging out to the side in a few waves
    const bw = (it.w || 0.4) * H, bh = H * 0.3;
    const U = R.r >= 2 ? 10 : 3, V = R.r >= 2 ? 6 : 1;
    const rows = [];
    for (let i = 0; i <= V; i++) {
      const v = i / V;
      const row = [];
      for (let j = 0; j <= U; j++) {
        const u = j / U;
        const wave = Math.sin(u * 7 + v * 1.5) * H * 0.02 * u;
        row.push(madd(madd(madd(top, dir, -bh * v - bh * 0.1 * u * u), X, s * bw * u), Z, wave - bw * 0.2 * u));
      }
      rows.push(row);
    }
    sheet(g, F, rows, H * 0.006, null, R.r >= 2);
  } else if (type === 'staff' && it.top !== false && R.r >= 2) {
    blob(g, F, top, [pr * 2, pr * 2, pr * 2], { seg: 6, rings: 4 });
  }
  return { base, top };
}

function sword(g, F, S, R, hf, it) {
  const H = S.H;
  const dir = norm(it.dir || (it.up ? [0, 1, 0.1] : [0.05 * hf.side, -1, 0.15]));
  const X = perp(hf.T, dir, [1, 0, 0]);
  const Z = norm(cross(X, dir));
  const g0 = hf.grip;
  const sg = R.r >= 2 ? 6 : 4;
  if (R.r >= 1) rod(g, F, madd(g0, dir, -H * 0.035), madd(g0, dir, H * 0.04), H * 0.008, H * 0.008, sg);
  const guard = madd(g0, dir, H * 0.045);
  cuboid(g, F, guard, X, dir, Z, H * 0.05, H * 0.006, H * 0.008);
  // a lowered sword rests its point on the ground: it does not go through the plinth
  let L = (it.h || 0.5) * H;
  if (dir[1] < -0.2 && !it.h) L = Math.min(L, Math.max(0.2 * H, (guard[1] - 0.004 * H) / -dir[1]));
  tube(g, F, [guard, madd(guard, dir, L)], [[0, H * 0.016, H * 0.004], [0.8, H * 0.013, H * 0.0035], [1, 0, 0]], { seg: 4, ref: Z, startCap: 'pole' });
  if (R.r >= 2) blob(g, F, madd(g0, dir, -H * 0.042), [H * 0.012, H * 0.012, H * 0.012], { seg: 6, rings: 4 });
}

function shield(g, F, S, R, hf, it) {
  const H = S.H;
  const fn = norm(it.dir || mul(hf.N, -1));
  const c = madd(lerp3(hf.el, hf.wr, 0.6), fn, H * 0.03);
  const rr = (it.r || 0.14) * H;
  const sg = segN(R, 24, R.r === 1 ? 10 : 8);
  if (R.r <= 0) {
    lathe(g, F, c, fn, [[0, -H * 0.004], [rr, -H * 0.002, true], [rr * 0.85, H * 0.014], [0, H * 0.03]], 7);
    return;
  }
  lathe(g, F, c, fn, [[0, -H * 0.006], [rr * 0.95, -H * 0.006, true], [rr, 0], [rr * 0.96, H * 0.008, true], [rr * 0.6, H * 0.024], [0, H * 0.032]], sg);
  if (R.r >= 2) {
    const ring = [];
    for (let i = 0; i <= sg; i++) {
      const a = (i / sg) * TAU;
      const Y = perp(UP, fn), X = cross(Y, fn);
      ring.push(madd(madd(madd(c, fn, H * 0.004), X, Math.cos(a) * rr * 0.97), Y, Math.sin(a) * rr * 0.97));
    }
    tube(g, F, ring, ring.map((_, i) => [i, H * 0.007, H * 0.007]), { seg: 4, ref: fn });
    blob(g, F, madd(c, fn, H * 0.03), [H * 0.022, H * 0.022, H * 0.022], { seg: 8, rings: 4, axes: [perp([1, 0, 0], fn), perp(UP, fn), fn] });
  }
}

function club(g, F, S, R, hf, it) {
  const H = S.H, s = hf.side;
  // a knotty olive club, the thick end resting on the ground by the foot, the hand on its thin end
  const top = madd(hf.grip, UP, H * 0.035);
  const base = [hf.grip[0] + s * H * 0.035, 0, hf.grip[2] + H * 0.035];
  const n = R.r >= 3 ? 10 : R.r === 2 ? 7 : 2;
  const st = [];
  const rnd = prng(17);
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const r = H * mix(0.03, 0.012, Math.pow(u, 0.7));
    st.push([u, r, r, 0, R.r >= 2 && i > 0 && i < n ? [rnd() * 360, r * 0.45, 40] : null]);
  }
  tube(g, F, [base, top], st, { seg: segN(R, 9, 5), ref: [0, 0, 1], startCap: true, endCap: true, capRings: 1, cav: () => 0.15 });
}

function torch(g, F, S, R, hf, it) {
  const H = S.H, s = hf.side;
  const dir = norm(it.dir || (it.down ? [s * 0.1, -1, 0.1] : [s * 0.15, 1, 0.1]));
  const L = (it.h || 0.3) * H;
  const a = madd(hf.grip, dir, -L * 0.3);
  const sg = segN(R, 8, R.r === 1 ? 5 : 4);
  if (R.r <= 1) {
    lathe(g, F, a, dir, [[0, 0], [H * 0.011, 0], [H * 0.026, L], [H * 0.018, L * 1.05], [0, L * 1.4]], sg);
    return;
  }
  lathe(g, F, a, dir, [[0, 0], [H * 0.009, 0, true], [H * 0.012, L * 0.6], [H * 0.016, L * 0.85], [H * 0.03, L * 0.95], [H * 0.03, L, true], [0, L]], sg, { cav: (u) => (u > L * 0.9 ? 0.3 : 0) });
  // the flame: lobes twisting upwards
  const f0 = madd(a, dir, L);
  const st = [];
  for (let i = 0; i <= 6; i++) {
    const u = i / 6;
    const r = H * 0.03 * Math.sin(Math.PI * Math.min(1, u * 0.95 + 0.12)) * (1 - u * 0.4);
    st.push([u, r, r, 0, null, { n: 5, a: 0.25, ph: u * 3 }]);
  }
  tube(g, F, [f0, madd(f0, dir, L * 0.45)], st, { seg: 10, ref: [0, 0, 1], endCap: 'pole', cav: () => 0.1 });
}

function trumpet(g, F, S, R, hf, it, ctx) {
  const H = S.H;
  const L = (it.h || 0.45) * H;
  const mouth = ctx.mouth;
  const toHand = sub(hf.grip, mouth);
  let a, dir;
  if (len(toHand) < 0.2 * H && len(toHand) > 0.02 * H) {
    a = mouth;
    dir = norm(toHand);
  } else {
    dir = norm(it.dir || [0, 0.3, 1]);
    a = madd(hf.grip, dir, -L * 0.25);
  }
  const sg = segN(R, 10, R.r === 1 ? 6 : 4);
  lathe(g, F, a, dir, [[0, 0], [H * 0.006, 0, true], [H * 0.006, L * 0.7], [H * 0.012, L * 0.88], [H * 0.045, L, true], [H * 0.035, L * 0.99], [0, L * 0.93]], sg, { cav: (u) => (u > L * 0.95 ? 0.8 : 0) });
}

function wreathItem(g, F, S, R, hf, it) {
  const H = S.H;
  const rr = (it.r || 0.075) * H;
  const tilt = ((it.tilt === undefined ? 20 : it.tilt) * Math.PI) / 180;
  const Y = [0, Math.cos(tilt), -Math.sin(tilt)];
  wreathRing(g, F, R, madd(madd(hf.grip, [0, 0, 1], 0.02 * H), Y, rr * 0.8), [1, 0, 0], Y, rr, H);
}

function wreathRing(g, F, R, c, X, Y, rr, H) {
  const n = R.r >= 3 ? 32 : R.r === 2 ? 22 : R.r === 1 ? 8 : 6;
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * TAU;
    pts.push(madd(madd(c, X, Math.cos(a) * rr), Y, Math.sin(a) * rr));
  }
  const th = rr * 0.2;
  tube(g, F, pts, pts.map((_, i) => [i, th * (R.r >= 2 ? (i % 2 ? 1.15 : 0.75) : 1), th * (R.r >= 2 ? (i % 2 ? 0.9 : 0.6) : 0.8), 0, null, R.r >= 2 ? { n: 3, a: 0.2, ph: i * 1.3 } : null]), { seg: R.r >= 2 ? 6 : 4, ref: cross(X, Y), cav: () => 0.2 });
}

function flowers(g, F, S, R, hf, it) {
  const H = S.H;
  // the bouquet leans outwards and forwards, clear of the face
  const dir = norm(add(UP, add(mul(hf.out, 0.6), [0, 0, 0.45])));
  const a = madd(hf.grip, dir, -H * 0.06), b = madd(hf.grip, dir, H * 0.07);
  rod(g, F, a, b, H * 0.008, H * 0.012, R.r >= 2 ? 6 : 4);
  if (R.r <= 1) {
    blob(g, F, madd(b, dir, H * 0.025), [H * 0.04, H * 0.03, H * 0.04], { seg: 5, rings: 3, axes: [perp([1, 0, 0], dir), dir, perp([0, 0, 1], dir)] });
    return;
  }
  const rnd = prng((it.seed | 0) + 31);
  // a bunch: flowers on their own stems fanning out of the fist, at different heights, leaves between them
  const n = R.r >= 3 ? 7 : 4;
  const X = perp([1, 0, 0], dir), Z = cross(X, dir);
  for (let i = 0; i < n; i++) {
    const az = i * 2.4 + rnd() * 0.5, el = i === 0 ? 0.05 : 0.35 + 0.35 * rnd();
    const d = norm(add(dir, add(mul(X, Math.sin(az) * el), mul(Z, Math.cos(az) * el))));
    const p = madd(b, d, H * (0.025 + 0.025 * rnd()));
    if (R.r >= 3) rod(g, F, madd(b, dir, -H * 0.01), p, H * 0.0035, H * 0.003, 3);
    flowerHead(g, F, p, d, H * (0.016 + 0.006 * rnd()), R, rnd);
  }
  for (let i = 0; i < (R.r >= 3 ? 5 : 3); i++) {
    const d = norm(add(dir, mul(perp([Math.sin(i * 2.1 + 0.4), 0, Math.cos(i * 2.1 + 0.4)], dir), 1.1)));
    leaf(g, F, madd(b, dir, -H * 0.015), d, perp([0, 0, 1], d), H * 0.055, H * 0.022);
  }
}

function garland(g, F, S, R, hf, it) {
  const H = S.H, s = hf.side;
  const end = it.to ? it.to.map((v) => v * H) : S.spine([S.pivot[0] + s * 0.1 * H, 0.47 * H, 0.1 * H]);
  const a = hf.grip;
  const mid = add(lerp3(a, end, 0.5), [0, -0.12 * H, 0.05 * H]);
  const n = R.r >= 3 ? 16 : R.r === 2 ? 10 : 4;
  const pts = [a, mid, end];
  const st = [];
  for (let i = 0; i <= n; i++) {
    const u = (2 * i) / n;
    const r = H * 0.022 * (0.7 + 0.3 * Math.sin(Math.PI * (i / n)));
    st.push([u, r, r, 0, null, R.r >= 2 ? { n: 5, a: 0.28, ph: i * 2.1 } : null]);
  }
  tube(g, F, pts, st, { seg: R.r >= 3 ? 9 : R.r === 2 ? 7 : 4, ref: [0, 0, 1], startCap: true, endCap: true, capRings: 1, cav: () => 0.25 });
}

/** The horn of plenty in the crook of the arm: point down by the hip, mouth by the shoulder, full of fruit. */
/**
 * The horn of plenty: a horn curled at its tip, fluted in a spiral and bound with two rings, its mouth open
 * beside the arm with a rolled lip, and the harvest heaped in it and spilling over: apples and a pear, a bunch
 * of grapes hanging over the lip, flowers, ears of wheat and vine leaves (a smooth horn with a ball in it does
 * not read as abundance at 5 m).
 */
function cornucopia(g, F, S, R, hf, it) {
  const H = S.H, s = hf.side;
  const out = [s, 0, 0];
  const fwd = [0, 0, 1];
  const g0 = hf.grip;
  const k = it.size || 1;
  const q = H * k;
  // the curled tip under the hand, the horn rising along the outside of the arm, the mouth open beside the
  // shoulder (outwards and a little forwards, never in front of the face); held in the crook of a bent arm the
  // hand is already near the shoulder and the horn is short
  const sh = hf.sh;
  // `rise`: how far the mouth may stand above the hand (0.3 = up to the shoulder; 0.18 = a horn cradled low,
  // its harvest at the breast); `lean`: how far it leans outwards from the shoulder
  const mouth0 = add(madd(madd(sh, out, (it.lean === undefined ? 0.07 : it.lean) * q), fwd, 0.1 * q), [0, -0.04 * q, 0]);
  const rise = clamp(mouth0[1] - g0[1], 0.1 * q, (it.rise || 0.3) * q);
  const m = [mouth0[0], g0[1] + rise, mouth0[2]];
  const tip = add(madd(madd(g0, UP, -0.1 * q), out, -0.03 * q), [0, 0, 0.03 * q]);
  const pts = [
    // the tail hooks back up
    add(tip, [-s * 0.03 * q, 0.028 * q, 0.012 * q]),
    tip,
    add(madd(g0, UP, -0.035 * q), [0, 0, 0.012 * q]),
    // it rises beside the arm and turns its mouth forward, so that the harvest shows from the front
    add(madd(lerp3(g0, m, 0.55), out, 0.035 * q), [0, 0, -0.035 * q]),
    m,
  ];
  const n = R.r >= 3 ? 16 : R.r === 2 ? 10 : 4;
  const st = [];
  const rad = (u) => q * mix(0.004, 0.047, Math.pow(clamp((u - 0.2) / 3.8, 0, 1), 1.45));
  for (let i = 0; i <= n; i++) {
    const u = R.r >= 2 ? (4 * i) / n : 1 + (3 * i) / n;
    let r = rad(u);
    // two bands round the horn
    if (R.r >= 3 && (i === Math.round(n * 0.55) || i === Math.round(n * 0.8))) r *= 1.13;
    st.push([u, r, r, 0, null, R.r >= 2 ? { n: 9, a: 0.085, ph: u * 1.7 } : null]);
  }
  // a rolled lip round the mouth
  if (R.r >= 2) st.push([4.03, q * 0.053, q * 0.053], [4.07, q * 0.048, q * 0.048]);
  tube(g, F, pts, st, { seg: segN(R, 14, R.r === 1 ? 6 : 5), ref: mul(out, -1), startCap: 'pole', endCap: true, capRings: R.r >= 2 ? 1 : 1, cav: (u, a) => (R.r >= 2 ? 0.1 + 0.3 * Math.max(0, -Math.cos(9 * a + u * 1.7)) : 0.1) });
  // the harvest heaped in the mouth
  const mouth = pts[4];
  const md = norm(sub(pts[4], pts[3]));
  const rnd = prng(it.seed || 23);
  if (R.r <= 1) {
    blob(g, F, madd(mouth, md, 0.03 * q), [0.05 * q, 0.04 * q, 0.05 * q], { seg: 5, rings: 3 });
    return;
  }
  const hi = R.r >= 3;
  const X = perp(out, md), Z = cross(X, md);
  // angles round the mouth are counted from its lowest front point, where the harvest spills over the lip
  const spill = norm(add(fwd, [0, -0.7, 0]));
  const aF = Math.atan2(dot(Z, spill), dot(X, spill));
  const P = (a, rr, up) => madd(madd(madd(mouth, X, Math.cos(aF + a) * rr * q), Z, Math.sin(aF + a) * rr * q), md, up * q);
  const D = (a, tilt) => norm(add(md, mul(add(mul(X, Math.cos(aF + a)), mul(Z, Math.sin(aF + a))), tilt)));
  // apples (a dimple at the stalk) heaped in the middle, a pear lying across
  const apples = hi ? [[0.9, 0.016, 0.034, 0.027], [-1.0, 0.022, 0.03, 0.025], [2.6, 0.022, 0.042, 0.024], [-2.3, 0.02, 0.05, 0.022], [0.1, 0.004, 0.066, 0.023]] : [[0.8, 0.018, 0.034, 0.028], [-1.1, 0.02, 0.036, 0.026], [2.9, 0.012, 0.05, 0.025]];
  for (const [a, rr, up, r] of apples) {
    const c = P(a + (rnd() - 0.5) * 0.3, rr, up);
    const d = D(a, 0.5);
    const ax = [perp(X, d), d, cross(perp(X, d), d)];
    blob(g, F, c, [r * q, r * q * 0.9, r * q], { seg: hi ? 8 : 6, rings: hi ? 5 : 4, axes: ax, cav: 0.08 });
    if (hi) blob(g, F, madd(c, d, r * q * 0.86), [r * q * 0.28, r * q * 0.12, r * q * 0.28], { seg: 5, rings: 2, axes: ax, cav: 0.9 });
  }
  {
    const d = D(1.9, 1.1);
    const c = P(1.9, 0.026, 0.03);
    tube(g, F, [c, madd(c, d, 0.062 * q)], [[0, 0.022 * q, 0.022 * q], [0.45, 0.023 * q, 0.023 * q], [0.75, 0.013 * q, 0.013 * q], [1, 0.009 * q, 0.009 * q]], { seg: hi ? 8 : 6, ref: X, startCap: true, endCap: true, capRings: 1, cav: () => 0.08 });
  }
  // a bunch of grapes hanging over the lip in front
  {
    const top = P(0, 0.047, 0.014);
    const down = norm(add([0, -1, 0], mul(spill, 0.35)));
    const gx = perp(X, down), gz = norm(cross(gx, down));
    const rowsG = hi ? [3, 4, 4, 3, 2, 1] : [3, 3, 2, 1];
    const l = 0.095 * q, br = l * 0.12;
    rowsG.forEach((cnt, kk) => {
      const t = (kk + 0.5) / rowsG.length;
      const ring = cnt === 1 ? 0 : l * 0.2 * (1 - 0.6 * t);
      const ph = kk * 0.9 + rnd();
      for (let i = 0; i < cnt; i++) {
        const an = ph + (i / cnt) * TAU;
        const c = madd(madd(madd(top, down, l * (0.05 + 0.9 * t)), gx, Math.cos(an) * ring), gz, Math.sin(an) * ring);
        blob(g, F, c, [br, br * 1.08, br], { seg: 5, rings: 3, axes: [gx, down, gz], cav: 0.25 + 0.3 * rnd() });
      }
    });
  }
  // flowers turned outwards on both sides of the grapes, ears of wheat rising behind, vine leaves drooping
  // over the lip (leaves standing straight out make a star, not a harvest)
  const fl = hi ? [[1.15, 0.04, 0.02], [-1.2, 0.04, 0.022], [-2.6, 0.03, 0.045]] : [[1.15, 0.04, 0.02], [-1.2, 0.04, 0.022]];
  for (const [a, rr, up] of fl) flowerHead(g, F, P(a, rr, up), D(a, 1.4), 0.026 * q, R, rnd);
  const ears = hi ? [[2.6, 0.3], [3.3, 0.15], [-2.7, 0.45]] : [[3.0, 0.25]];
  for (const [a, tilt] of ears) wheatEar(g, F, P(a, 0.014, 0.03), D(a, tilt), 0.13 * q * (0.85 + 0.3 * rnd()), R, rnd);
  for (const a of hi ? [0.55, -0.6, 1.9, -1.9] : [0.6, -0.65]) {
    const d = norm(add(D(a, 2.4), [0, -0.9, 0]));
    leaf(g, F, P(a, 0.04, 0.0), d, perp(md, d), q * 0.058, q * 0.036, hi ? 5 : 4);
  }
  if (hi && it.trail !== false) {
    // the harvest trails down the front of the horn below the lip: two flowers and a leaf lying on it
    const f0 = add(fwd, mul(out, 0.6));
    const side = norm(sub(f0, mul(md, dot(f0, md))), fwd);
    const across = cross(md, side);
    for (const [t, da, r] of [[0.8, 0.55, 0.021], [0.62, -0.4, 0.018]]) {
      const nn = norm(madd(side, across, da));
      flowerHead(g, F, madd(lerp3(pts[3], pts[4], t), nn, rad(3 + t) * 0.95), nn, r * q, R, rnd);
    }
    const nl = norm(madd(side, across, -0.5));
    const a0 = madd(lerp3(pts[3], pts[4], 0.9), nl, rad(3.9) * 1.02);
    leaf(g, F, a0, norm(madd(mul(md, -1), nl, 0.25)), nl, q * 0.062, q * 0.034, 5);
  }
}

function branch(g, F, S, R, hf, it, palm) {
  const H = S.H, s = hf.side;
  const L = (it.h || 0.45) * H;
  const a = madd(hf.grip, UP, -L * 0.2);
  const pts = palm
    ? [a, madd(hf.grip, UP, L * 0.25), add(madd(hf.grip, UP, L * 0.6), [s * L * 0.15, 0, L * 0.08]), add(madd(hf.grip, UP, L * 0.75), [s * L * 0.4, 0, L * 0.12])]
    : [a, add(hf.grip, [s * L * 0.1, L * 0.4, L * 0.1]), add(hf.grip, [s * L * 0.3, L * 0.8, L * 0.15])];
  const nU = pts.length - 1;
  if (R.r >= 1) tube(g, F, pts, pts.map((_, i) => [i, H * mix(0.008, 0.003, i / nU), H * mix(0.008, 0.003, i / nU)]), { seg: R.r >= 2 ? 5 : 4, ref: [0, 0, 1], startCap: 'pole', endCap: 'pole' });
  if (R.r <= 1) {
    // a frond or a bunch of leaves as one flattened mass along the upper half
    const m = palm ? pts.slice(1) : pts.slice(1);
    tube(g, F, m, [[0, H * 0.01, H * 0.004], [m.length - 1.5, palm ? H * 0.05 : H * 0.03, H * 0.008], [m.length - 1, 0, 0]], { seg: 4, ref: [0, 0, 1], startCap: 'pole' });
    return;
  }
  const n = palm ? (R.r >= 3 ? 14 : 8) : R.r >= 3 ? 10 : 6;
  for (let i = 0; i < n; i++) {
    const u = (palm ? 0.35 : 0.3) * nU + ((nU * 0.95 - (palm ? 0.35 : 0.3) * nU) * i) / Math.max(1, n - 1);
    const k = Math.min(nU - 1, Math.floor(u)), t = u - k;
    const p = lerp3(pts[k], pts[k + 1], t);
    const tg = norm(sub(pts[k + 1], pts[k]));
    const side = perp([1, 0, 0], tg);
    for (const sd of palm ? [-1, 1] : [i % 2 ? -1 : 1]) {
      const d = norm(add(mul(tg, palm ? 0.55 : 0.7), mul(side, sd)));
      const dd = palm ? norm(add(d, [0, -0.35, 0])) : d;
      const nl = perp([0, 0, 1], dd);
      leaf(g, F, p, dd, nl, palm ? H * mix(0.07, 0.035, i / n) : H * 0.035, palm ? H * 0.01 : H * 0.016, 4);
    }
  }
}

function scroll(g, F, S, R, hf, it) {
  const H = S.H;
  const ax = hf.T;
  const c = hf.grip;
  const sg = R.r >= 2 ? 8 : 5;
  rod(g, F, madd(c, ax, -0.065 * H), madd(c, ax, 0.065 * H), 0.014 * H, 0.014 * H, sg, { ref: hf.N, start: true, end: true });
  if (R.r >= 2 && it.open !== false) {
    // a sheet unrolled from it, hanging down to a second roll
    const dn = perp([0, -1, 0], ax, mul(hf.D, -1));
    const out = norm(cross(ax, dn));
    const rows = [];
    for (let i = 0; i <= 4; i++) {
      const v = i / 4;
      const row = [];
      for (const u of [-1, 0, 1]) row.push(madd(madd(madd(c, ax, u * 0.058 * H), dn, 0.014 * H + v * 0.1 * H), out, 0.012 * H + 0.006 * H * Math.sin(v * 3)));
      rows.push(row);
    }
    sheet(g, F, rows, 0.002 * H, null, false);
    const e = rows[4][1];
    rod(g, F, madd(e, ax, -0.065 * H), madd(e, ax, 0.065 * H), 0.01 * H, 0.01 * H, sg, { ref: out, start: true, end: true });
  }
}

function book(g, F, S, R, hf, it) {
  const H = S.H;
  const w = 0.085 * H, h = 0.12 * H, t = 0.028 * H;
  if (it.open) {
    // lies open on the palm, clear of the fingers: two boards rising from the spine, a block of leaves on each
    const c = madd(hf.grip, hf.N, 0.026 * H);
    const wl = 0.072 * H, a = R.r >= 2 ? 0.27 : 0.2;
    for (const sd of [-1, 1]) {
      const out = norm(add(mul(hf.T, sd * Math.cos(a)), mul(hf.N, Math.sin(a))));
      const up = norm(add(mul(hf.N, Math.cos(a)), mul(hf.T, -sd * Math.sin(a))));
      cuboid(g, F, madd(c, out, wl * 0.5), out, hf.D, up, wl * 0.5, h * 0.5, 0.004 * H);
      if (R.r >= 2) cuboid(g, F, madd(madd(c, out, wl * 0.5), up, 0.011 * H), out, hf.D, up, wl * 0.46, h * 0.46, 0.008 * H, 0.1);
    }
    if (R.r >= 2) rod(g, F, madd(c, hf.D, -h * 0.5), madd(c, hf.D, h * 0.5), 0.008 * H, 0.008 * H, 6, { ref: hf.N, start: true, end: true });
    return;
  }
  const c = madd(madd(hf.wr, hf.D, 0.07 * H), hf.N, 0.012 * H + t / 2);
  cuboid(g, F, c, hf.T, hf.D, hf.N, w / 2, h / 2, t / 2);
  if (R.r >= 2) rod(g, F, madd(madd(c, hf.T, -w / 2), hf.D, -h / 2), madd(madd(c, hf.T, -w / 2), hf.D, h / 2), t * 0.55, t * 0.55, 6, { ref: hf.N, start: true, end: true });
}

function mirror(g, F, S, R, hf, it) {
  const H = S.H;
  const dir = norm(add(UP, mul(hf.T, 0.4)));
  const top = madd(hf.grip, dir, 0.06 * H);
  rod(g, F, madd(hf.grip, dir, -0.04 * H), top, 0.007 * H, 0.008 * H, R.r >= 2 ? 6 : 4);
  const c = madd(top, dir, 0.05 * H);
  const fn = norm(sub(S.headC, c), [0, 0, 1]);
  const rr = 0.05 * H, t = 0.005 * H;
  lathe(g, F, madd(c, fn, -t), fn, [[0, 0], [rr * 0.95, 0, true], [rr, t], [rr * 0.96, t * 2, true], [rr * 0.85, t * 1.6, true], [0, t * 1.4]], segN(R, 16, 8));
}

function scales(g, F, S, R, hf, it) {
  const H = S.H;
  const top = madd(hf.grip, UP, -0.012 * H);
  const by = madd(top, UP, -0.06 * H);
  const X = [1, 0, 0];
  const bw = 0.13 * H;
  const sg = R.r >= 2 ? 5 : 3;
  rod(g, F, top, by, 0.003 * H, 0.003 * H, 3);
  rod(g, F, madd(by, X, -bw), madd(by, X, bw), 0.004 * H, 0.004 * H, sg, { start: true, end: true });
  for (const sd of [-1, 1]) {
    const e = madd(by, X, sd * bw);
    const pc = madd(e, UP, -0.11 * H);
    const cords = R.r >= 2 ? 3 : 1;
    for (let i = 0; i < cords; i++) {
      const a = (i / cords) * TAU;
      const q = cords > 1 ? add(pc, [Math.cos(a) * 0.035 * H, 0, Math.sin(a) * 0.035 * H]) : pc;
      rod(g, F, e, q, 0.0018 * H, 0.0018 * H, 3);
    }
    lathe(g, F, madd(pc, UP, -0.015 * H), UP, [[0, 0], [0.03 * H, 0.004 * H], [0.045 * H, 0.015 * H, true], [0.04 * H, 0.016 * H, true], [0, 0.006 * H]], segN(R, 12, 6));
  }
}

function sceptre(g, F, S, R, hf, it) {
  const H = S.H, s = hf.side;
  const dir = norm(it.dir || [s * 0.2, 1, 0.25]);
  const L = (it.h || 0.4) * H;
  const a = madd(hf.grip, dir, -0.08 * H), b = madd(hf.grip, dir, L * 0.8);
  const sg = R.r >= 2 ? 6 : 4;
  rod(g, F, a, b, 0.008 * H, 0.008 * H, sg);
  blob(g, F, madd(b, dir, 0.018 * H), [0.018 * H, 0.018 * H, 0.018 * H], { seg: R.r >= 2 ? 8 : 5, rings: R.r >= 2 ? 5 : 3 });
  if (R.r >= 2) {
    for (const u of [0.25, 0.6]) blob(g, F, lerp3(a, b, u), [0.012 * H, 0.006 * H, 0.012 * H], { seg: 6, rings: 3, axes: [perp([1, 0, 0], dir), dir, perp([0, 0, 1], dir)] });
    rod(g, F, madd(b, dir, 0.034 * H), madd(b, dir, 0.06 * H), 0.004 * H, 0.001 * H, 4);
  }
}

function globe(g, F, S, R, hf, it) {
  const H = S.H, s = hf.side;
  const rr = (it.r || 0.07) * H;
  const c = it.ground ? [s * 0.16 * H, rr, 0.1 * H] : madd(hf.grip, norm(add(hf.N, [0, 0.3, 0])), rr + 0.004 * H);
  blob(g, F, c, [rr, rr, rr], { seg: segN(R, 18, 8), rings: segN(R, 10, 5) });
  if (R.r >= 2) {
    const tilt = 0.4;
    const A = [Math.cos(tilt), Math.sin(tilt), 0], B = [0, 0, 1], C = norm(cross(A, B));
    for (const [X, Y] of [[A, B], [C, B]]) {
      const pts = [];
      for (let i = 0; i <= 20; i++) {
        const a = (i / 20) * TAU;
        pts.push(madd(madd(c, X, Math.cos(a) * rr * 1.01), Y, Math.sin(a) * rr * 1.01));
      }
      tube(g, F, pts, pts.map((_, i) => [i, 0.004 * H, 0.004 * H]), { seg: 4, ref: cross(X, Y) });
    }
  }
}

function lyre(g, F, S, R, hf, it) {
  const H = S.H, s = hf.side;
  const c = madd(hf.grip, UP, 0.02 * H);
  const fw = [0, 0, 1], X = [1, 0, 0];
  const P = (x, y, z = 0) => add(add(madd(c, X, x * H), [0, y * H, 0]), mul(fw, z * H));
  blob(g, F, P(0, 0.02, 0.01), [0.06 * H, 0.035 * H, 0.022 * H], { seg: segN(R, 12, 6), rings: segN(R, 6, 3), cav: 0.1 });
  const sg = R.r >= 2 ? 6 : 4;
  for (const sd of [-1, 1]) {
    const pts = [P(sd * 0.04, 0.04), P(sd * 0.075, 0.1), P(sd * 0.065, 0.16), P(sd * 0.05, 0.2), P(sd * 0.07, 0.235)];
    tube(g, F, pts, [[0, 0.011 * H, 0.008 * H], [1, 0.0105 * H, 0.0075 * H], [2, 0.009 * H, 0.007 * H], [3, 0.0065 * H, 0.0055 * H], [4, 0.0045 * H, 0.0045 * H]], { seg: sg, ref: fw, startCap: 'pole', endCap: true, capRings: 1 });
  }
  rod(g, F, P(-0.055, 0.195), P(0.055, 0.195), 0.006 * H, 0.006 * H, sg, { start: true, end: true });
  if (R.r >= 3) for (let i = 0; i < 5; i++) rod(g, F, P(-0.024 + i * 0.012, 0.045, 0.015), P(-0.024 + i * 0.012, 0.19, 0.004), 0.0014 * H, 0.0014 * H, 3);
  void s;
}

function mask(g, F, S, R, hf, it) {
  const H = S.H;
  const fn = norm(it.dir || [hf.side * 0.3, 0, 1]);
  const c = madd(madd(hf.grip, UP, 0.065 * H), fn, 0.01 * H);
  const X = perp([1, 0, 0], fn), Y = perp(UP, fn);
  const sg = segN(R, 14, 6);
  blob(g, F, c, [0.05 * H, 0.065 * H, 0.03 * H], { seg: sg, rings: segN(R, 8, 4), axes: [X, Y, fn] });
  if (R.r >= 2) {
    // brows, nose, gaping eyes and mouth (dark)
    blob(g, F, madd(madd(c, fn, 0.03 * H), Y, -0.005 * H), [0.008 * H, 0.02 * H, 0.01 * H], { seg: 6, rings: 3, axes: [X, Y, fn] });
    for (const sd of [-1, 1]) {
      blob(g, F, madd(madd(madd(c, fn, 0.022 * H), Y, 0.015 * H), X, sd * 0.02 * H), [0.011 * H, 0.008 * H, 0.008 * H], { seg: 6, rings: 3, axes: [X, Y, fn], cav: 1 });
      blob(g, F, madd(madd(madd(c, fn, 0.024 * H), Y, 0.03 * H), X, sd * 0.02 * H), [0.016 * H, 0.005 * H, 0.008 * H], { seg: 6, rings: 3, axes: [X, Y, fn] });
    }
    blob(g, F, madd(madd(c, fn, 0.022 * H), Y, -0.032 * H), [0.018 * H, 0.009 * H, 0.008 * H], { seg: 6, rings: 3, axes: [X, Y, fn], cav: 1 });
  }
}

function vessel(g, F, S, R, hf, it) {
  const H = S.H;
  const k = it.size || 1;
  const h = 0.17 * H * k;
  const raised = dot(hf.D, UP) > 0.3 || it.carry;
  const base = raised ? madd(hf.grip, UP, 0.01 * H) : madd(hf.grip, UP, -h - 0.005 * H);
  const shape = it.shape || it.type;
  const prof = shape === 'jug'
    ? [[0, 0], [0.32, 0, true], [0.38, 0.06], [0.42, 0.35], [0.34, 0.62], [0.2, 0.78], [0.22, 0.92], [0.26, 1, true], [0, 0.97]]
    : [[0, 0], [0.18, 0, true], [0.2, 0.06], [0.36, 0.3], [0.38, 0.45], [0.3, 0.66], [0.16, 0.8], [0.13, 0.9], [0.2, 0.97], [0.18, 1, true], [0, 0.98]];
  const sg = segN(R, 16, R.r === 1 ? 7 : 5);
  lathe(g, F, base, UP, prof.map(([r, y, e]) => [r * h * 0.55, y * h, e]), sg, { cav: (u) => (u > h * 0.95 ? 0.4 : 0) });
  if (R.r >= 2) {
    for (const sd of shape === 'jug' ? [hf.side] : [-1, 1]) {
      const pts = [madd(add(base, [0, 0.82 * h, 0]), [sd, 0, 0], 0.09 * h), madd(add(base, [0, 0.9 * h, 0]), [sd, 0, 0], 0.25 * h), madd(add(base, [0, 0.62 * h, 0]), [sd, 0, 0], 0.24 * h), madd(add(base, [0, 0.55 * h, 0]), [sd, 0, 0], 0.18 * h)];
      tube(g, F, pts, pts.map((_, i) => [i, 0.012 * H * k, 0.008 * H * k]), { seg: 5, ref: [0, 0, 1] });
    }
  }
}

function serpent(g, F, S, R, hf, it) {
  const H = S.H;
  let a0, a1;
  if (it.on === 'staff') {
    const p = pole(g, F, S, R, hf, { type: 'staff', h: it.h || 1.1, top: false });
    a0 = lerp3(p.base, p.top, 0.25);
    a1 = lerp3(p.base, p.top, 0.85);
  } else {
    a0 = lerp3(hf.el, hf.wr, 0.1);
    a1 = hf.wr;
  }
  const ax = norm(sub(a1, a0));
  const X = perp(UP, ax, [1, 0, 0]), Y = cross(ax, X);
  const turns = R.r >= 2 ? 2.5 : 1.5;
  const n = R.r >= 3 ? 30 : R.r === 2 ? 18 : 9;
  const rr = (it.on === 'staff' ? 0.027 : 0.04) * H;
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const a = t * turns * TAU;
    pts.push(madd(madd(lerp3(a0, a1, t), X, Math.cos(a) * rr), Y, Math.sin(a) * rr));
  }
  // the head rises past the hand
  const last = pts[pts.length - 1];
  pts.push(madd(madd(last, ax, 0.04 * H), UP, 0.02 * H), madd(madd(last, ax, 0.07 * H), UP, 0.05 * H));
  const m = pts.length - 1;
  // one ring at every point of the coil (the tube draws a ring only where a station is): the tail thin, the body
  // swelling, the neck slimmer, the head broad and flat
  const st = pts.map((_, i) => {
    const t = i / m;
    const r = H * mix(0.003, 0.0115, smooth(0, 0.3, t)) * (1 - 0.2 * smooth(0.86, 0.95, t));
    return i === m ? [i, 0.0135 * H, 0.0075 * H] : [i, r, r];
  });
  tube(g, F, pts, st, { seg: R.r >= 2 ? 6 : 4, ref: UP, startCap: 'pole', endCap: true, capRings: 1, cav: (u) => 0.12 + 0.1 * Math.cos(u * 2.2) });
}

function sickle(g, F, S, R, hf, it) {
  const H = S.H;
  // held upright in the fist, the crescent of the blade curving outwards beside the arm in a plane that faces
  // the front (edge on it is a stick)
  const T = norm(add(UP, mul(hf.T, 0.3)));
  const a = madd(hf.grip, T, -0.04 * H), b = madd(hf.grip, T, 0.045 * H);
  rod(g, F, a, b, 0.0075 * H, 0.0065 * H, R.r >= 2 ? 6 : 4, { end: true });
  if (R.r >= 2) blob(g, F, a, [0.0095 * H, 0.007 * H, 0.0095 * H], { seg: 6, rings: 3 });
  const Q = perp([hf.side, 0, 0], T, [0, 0, 1]);
  const rr = 0.07 * H;
  const c = madd(b, Q, rr);
  const pts = [];
  const n = R.r >= 3 ? 14 : R.r === 2 ? 9 : 6;
  for (let i = 0; i <= n; i++) {
    const ang = -Math.PI / 2 + (i / n) * Math.PI * 1.25;
    pts.push(madd(madd(c, Q, Math.sin(ang) * rr), T, Math.cos(ang) * rr * 1.2));
  }
  // the blade: narrow at the tang, broadest in the middle of the curve, a point at the end; thin
  const nB = norm(cross(Q, T));
  tube(g, F, pts, pts.map((_, i) => {
    const t = i / n;
    return [i, H * (0.004 + 0.0125 * Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.05)), 0.7)) * (i === n ? 0.1 : 1), H * mix(0.004, 0.002, t)];
  }), { seg: 4, refAt: () => nB, endCap: 'pole', cav: (u, an) => 0.25 * Math.max(0, Math.sin(an)) });
}

function sheaf(g, F, S, R, hf, it) {
  const H = S.H;
  const dir = norm(add(UP, mul(hf.T, 0.35)));
  const a = madd(hf.grip, dir, -0.14 * H), b = madd(hf.grip, dir, 0.1 * H);
  const lob = R.r >= 2 ? { n: 11, a: 0.1 } : null;
  tube(g, F, [a, b], [[0, 0.03 * H, 0.03 * H, 0, null, lob], [0.45, 0.024 * H, 0.024 * H, 0, null, lob], [1, 0.03 * H, 0.03 * H, 0, null, lob]], { seg: segN(R, 14, 6), ref: [0, 0, 1], startCap: true, endCap: false, capRings: 1, cav: () => 0.2 });
  const top = madd(b, dir, 0.01 * H);
  const ax = [perp([1, 0, 0], dir), dir, perp([0, 0, 1], dir)];
  if (R.r >= 2) {
    // the ears fan out of the tied stalks, each its own head of grains with awns
    const rnd = prng(41);
    const n = R.r >= 3 ? 14 : 8;
    for (let i = 0; i < n; i++) {
      const az = i * 2.4, el = 0.15 + 0.45 * Math.sqrt((i + 0.5) / n);
      const d = norm(add(dir, add(mul(ax[0], Math.cos(az) * el), mul(ax[2], Math.sin(az) * el))));
      wheatEar(g, F, madd(madd(top, ax[0], Math.cos(az) * 0.012 * H), ax[2], Math.sin(az) * 0.012 * H), d, (0.1 + 0.03 * rnd()) * H, R, rnd);
    }
  } else blob(g, F, madd(top, dir, 0.03 * H), [0.045 * H, 0.055 * H, 0.045 * H], { seg: 6, rings: 3, axes: ax, cav: 0.2 });
  if (R.r >= 2) {
    const ring = [];
    const mid = lerp3(a, b, 0.45);
    for (let i = 0; i <= 12; i++) {
      const ang = (i / 12) * TAU;
      ring.push(madd(madd(mid, ax[0], Math.cos(ang) * 0.026 * H), ax[2], Math.sin(ang) * 0.026 * H));
    }
    tube(g, F, ring, ring.map((_, i) => [i, 0.004 * H, 0.003 * H]), { seg: 4, ref: dir });
  }
}

function lionskin(g, F, S, R, hf, it) {
  const H = S.H, s = hf.side;
  // the pelt slung over the forearm like a cloak over a rail: a heavy mass that wraps the arm and falls in deep
  // folds, broad along the arm, the legs hanging from its corners with their paws, the lion's mask with its mane
  // at the foot of it on the face a viewer sees, the tail behind
  const top = madd(lerp3(hf.el, hf.wr, 0.45), UP, 0.012 * H);
  const fa = norm([hf.wr[0] - hf.el[0], 0, hf.wr[2] - hf.el[2]], [0, 0, 1]);
  // the face of the pelt that shows: towards the front, or outwards when the forearm points at the viewer
  let c = norm(cross(fa, UP), [1, 0, 0]);
  if (c[2] + 0.35 * s * c[0] < 0) c = mul(c, -1);
  const pts = [madd(top, UP, 0.02 * H), madd(madd(top, UP, -0.1 * H), c, 0.008 * H), madd(madd(madd(top, UP, -0.25 * H), c, 0.016 * H), fa, 0.012 * H)];
  const lob = (a, ph) => (R.r >= 2 ? { n: R.r >= 3 ? 7 : 5, a, ph } : null);
  tube(g, F, pts, [
    [0, 0.046 * H, 0.03 * H, 0, null, lob(0.06, 0)],
    [0.45, 0.064 * H, 0.034 * H, 0, null, lob(0.2, 0.4)],
    [1.2, 0.07 * H, 0.03 * H, 0, null, lob(0.3, 1.1)],
    [1.7, 0.062 * H, 0.024 * H, 0, null, lob(0.36, 1.7)],
    [2, 0.044 * H, 0.014 * H, 0, null, lob(0.34, 2)],
  ], { seg: segN(R, 18, 6), ref: c, startCap: true, endCap: true, capRings: 1, cav: (u, a) => 0.2 + 0.22 * Math.max(0, Math.sin(a * (R.r >= 3 ? 7 : 5) + u)) });
  // the head at the foot of the pelt: the mane, the muzzle
  const ax = [cross(UP, c), UP, c];
  const hd = madd(madd(pts[2], c, 0.034 * H), UP, 0.012 * H);
  blob(g, F, hd, [0.05 * H, 0.046 * H, 0.034 * H], { seg: segN(R, 10, 6), rings: segN(R, 6, 3), cav: 0.2, axes: ax });
  if (R.r >= 2) {
    // the muzzle with the nose, the lower jaw hanging open under it
    blob(g, F, madd(madd(hd, c, 0.032 * H), UP, -0.012 * H), [0.024 * H, 0.018 * H, 0.022 * H], { seg: 7, rings: 4, axes: ax });
    blob(g, F, madd(madd(hd, c, 0.05 * H), UP, -0.004 * H), [0.009 * H, 0.006 * H, 0.006 * H], { seg: 5, rings: 2, axes: ax, cav: 0.5 });
    blob(g, F, madd(madd(hd, c, 0.026 * H), UP, -0.036 * H), [0.016 * H, 0.008 * H, 0.014 * H], { seg: 6, rings: 3, axes: ax, cav: 0.45 });
    // the legs hanging from the four corners of the pelt, each ending in its paw
    const legs = [[pts[1], -1, 0.17, 0.07], [pts[1], 1, 0.17, 0.07], [pts[2], -1, 0.13, 0.05], [pts[2], 1, 0.13, 0.05]];
    for (const [at, d, l, off] of legs) {
      const p0 = madd(madd(at, fa, d * off * H), c, -0.008 * H);
      const p1 = madd(madd(p0, UP, -l * H), fa, d * 0.014 * H);
      rod(g, F, p0, p1, 0.013 * H, 0.015 * H, 5, { end: true, flat: 0.6, ref: c });
      // the pad of the paw with its toes
      blob(g, F, madd(p1, UP, -0.008 * H), [0.021 * H, 0.014 * H, 0.016 * H], { seg: 6, rings: 3, cav: 0.15 });
      if (R.r >= 3) for (const t of [-1, 0, 1]) blob(g, F, madd(madd(madd(p1, UP, -0.018 * H), fa, t * 0.012 * H), c, 0.008 * H), [0.006 * H, 0.007 * H, 0.007 * H], { seg: 4, rings: 2, cav: 0.3 });
    }
    // the mane: a ruff of locks round the head, the ears standing out of it
    const ring = [];
    for (let i = 0; i <= 10; i++) {
      const an = (i / 10) * TAU;
      ring.push(madd(madd(madd(hd, ax[0], Math.cos(an) * 0.046 * H), UP, Math.sin(an) * 0.042 * H), c, -0.006 * H));
    }
    tube(g, F, ring, ring.map((_, i) => [i, 0.015 * H, 0.017 * H, 0, null, { n: 4, a: 0.3, ph: i * 1.3 }]), { seg: R.r >= 3 ? 8 : 6, ref: c, cav: (u, an) => 0.25 + 0.4 * Math.max(0, -Math.cos(4 * an + u * 1.3)) });
    for (const d of [-1, 1]) blob(g, F, madd(madd(madd(hd, ax[0], d * 0.032 * H), UP, 0.038 * H), c, 0.014 * H), [0.013 * H, 0.015 * H, 0.008 * H], { seg: 5, rings: 3, axes: ax, cav: 0.3 });
    // the brow and the eyes: two hollows over the muzzle
    for (const d of [-1, 1]) blob(g, F, madd(madd(madd(hd, ax[0], d * 0.018 * H), UP, 0.012 * H), c, 0.03 * H), [0.009 * H, 0.0055 * H, 0.005 * H], { seg: 5, rings: 2, axes: ax, cav: 1.2 });
    // the tail down the back of the pelt, a tuft at its end
    const t0 = madd(madd(pts[1], c, -0.035 * H), fa, -0.02 * H);
    const t1 = madd(madd(t0, UP, -0.24 * H), fa, -0.03 * H);
    tube(g, F, [t0, madd(lerp3(t0, t1, 0.5), c, -0.012 * H), t1], [[0, 0.007 * H, 0.007 * H], [1, 0.0065 * H, 0.0065 * H], [1.7, 0.006 * H, 0.006 * H], [1.85, 0.012 * H, 0.012 * H], [2, 0.004 * H, 0.004 * H]], { seg: 5, ref: c, startCap: 'pole', endCap: 'pole' });
  }
}

function owl(g, F, S, R, hf, it) {
  const H = S.H, k = it.size || 1;
  const base = it.ground ? [hf.side * 0.16 * H, 0, 0.1 * H] : madd(hf.grip, hf.N, 0.005 * H);
  const q = (v) => v * H * k;
  const sg = segN(R, 10, 5), rg = segN(R, 6, 3);
  blob(g, F, add(base, [0, q(0.045), 0]), [q(0.032), q(0.045), q(0.03)], { seg: sg, rings: rg });
  const hc = add(base, [0, q(0.1), q(0.004)]);
  blob(g, F, hc, [q(0.03), q(0.026), q(0.027)], { seg: sg, rings: rg });
  if (R.r >= 2) {
    for (const sd of [-1, 1]) {
      blob(g, F, add(hc, [sd * q(0.012), q(0.002), q(0.022)]), [q(0.01), q(0.01), q(0.004)], { seg: 6, rings: 3, cav: 0.6 });
      rod(g, F, add(hc, [sd * q(0.02), q(0.018), 0]), add(hc, [sd * q(0.028), q(0.04), -q(0.004)]), q(0.006), q(0.001), 4);
      blob(g, F, add(base, [sd * q(0.028), q(0.045), -q(0.004)]), [q(0.008), q(0.035), q(0.025)], { seg: 6, rings: 3, cav: 0.2 });
    }
    rod(g, F, add(hc, [0, -q(0.004), q(0.024)]), add(hc, [0, -q(0.014), q(0.03)]), q(0.004), q(0.001), 4);
  }
}

function eagle(g, F, S, R, hf, it) {
  const H = S.H, k = it.size || 1;
  const base = it.ground ? [hf.side * 0.18 * H, 0, 0.08 * H] : madd(hf.grip, hf.N, 0.005 * H);
  const q = (v) => v * H * k;
  const sg = segN(R, 10, 5), rg = segN(R, 6, 3);
  // the bird stands upright, the breast forward: body, a thick neck feathered into it, the flat head with its
  // brow, the hooked beak
  const body = add(base, [0, q(0.058), 0]);
  blob(g, F, body, [q(0.036), q(0.06), q(0.042)], { seg: sg, rings: rg, axes: [[1, 0, 0], norm([0, 1, -0.25]), norm([0, 0.25, 1])] });
  const hd = add(body, [0, q(0.078), q(0.03)]);
  tube(g, F, [add(body, [0, q(0.02), q(0.008)]), add(body, [0, q(0.055), q(0.02)]), hd], [[0, q(0.03), q(0.032)], [1, q(0.022), q(0.024)], [2, q(0.017), q(0.019)]], { seg: R.r >= 2 ? 7 : 4, ref: [0, 0, 1], cav: () => 0.08 });
  blob(g, F, hd, [q(0.018), q(0.017), q(0.024)], { seg: sg, rings: rg });
  // the beak: strong at the root, hooked down at the tip
  const bk = add(hd, [0, -q(0.002), q(0.018)]);
  if (R.r >= 2) {
    tube(g, F, [bk, add(bk, [0, -q(0.002), q(0.02)]), add(bk, [0, -q(0.014), q(0.027)]), add(bk, [0, -q(0.024), q(0.022)])], [[0, q(0.0095), q(0.009)], [1, q(0.0075), q(0.008)], [2, q(0.005), q(0.0055)], [3, q(0.0008), q(0.0008)]], { seg: 5, ref: [0, 1, 0], startCap: 'pole', endCap: 'pole' });
    // the brow over the eye, the eye under it
    for (const sd of [-1, 1]) {
      rod(g, F, add(hd, [sd * q(0.014), q(0.008), q(0.016)]), add(hd, [sd * q(0.017), q(0.006), -q(0.004)]), q(0.004), q(0.003), 4);
      blob(g, F, add(hd, [sd * q(0.0155), q(0.001), q(0.009)]), [q(0.0035), q(0.004), q(0.005)], { seg: 5, rings: 2, cav: 1.1 });
    }
    // the legs feathered to the foot, the talons gripping
    for (const sd of [-1, 1]) {
      const l0 = add(body, [sd * q(0.018), -q(0.04), q(0.006)]), l1 = add(base, [sd * q(0.02), q(0.004), q(0.012)]);
      rod(g, F, l0, l1, q(0.014), q(0.008), 5, { end: true });
      for (const t of [-0.5, 0, 0.5]) rod(g, F, l1, add(l1, [q(0.016) * Math.sin(t), -q(0.003), q(0.016) * Math.cos(t)]), q(0.0045), q(0.002), 4);
    }
  } else rod(g, F, bk, add(bk, [0, -q(0.012), q(0.022)]), q(0.008), q(0.001), 4);
  const half = it.wings === 'open' || it.wings === undefined;
  for (const sd of [-1, 1]) {
    const root = add(body, [sd * q(0.03), q(0.032), -q(0.006)]);
    if (R.r >= 2) {
      // a wing half spread and raised (or folded against the body): the arm of the wing, the flight feathers
      // fanning from its wrist, the shorter feathers hanging from the arm in a row and lapping each other (a
      // flat board with two bends is a paper dart)
      const el = half ? add(root, [sd * q(0.05), q(0.05), -q(0.02)]) : add(root, [sd * q(0.012), q(0.012), -q(0.02)]);
      const wr = half ? add(root, [sd * q(0.105), q(0.08), -q(0.034)]) : add(root, [sd * q(0.016), -q(0.035), -q(0.03)]);
      tube(g, F, [root, el, wr], [[0, q(0.015), q(0.017)], [1, q(0.012), q(0.013)], [2, q(0.0075), q(0.0075)]], { seg: 5, ref: [0, 0, 1], startCap: 'pole', endCap: true, capRings: 1, cav: () => 0.1 });
      const nrm = norm([-sd * 0.25, 0.1, 1]);
      const hiR = R.r >= 3;
      const prim = half ? (hiR ? [44, 26, 8, -10, -28, -46, -64] : [36, 8, -20, -50]) : hiR ? [-78, -86, -94] : [-80, -92];
      prim.forEach((dg, i) => {
        const an = dg * (Math.PI / 180);
        const d = norm([sd * Math.cos(an), Math.sin(an), -0.16 - 0.02 * i]);
        leaf(g, F, madd(madd(wr, d, -q(0.012)), nrm, -q(0.0015) * i), d, nrm, q((half ? 0.112 : 0.085) - 0.006 * Math.abs(i - 2)), q(hiR ? 0.04 : 0.055), 4);
      });
      const sec = hiR ? [0.08, 0.26, 0.44, 0.62, 0.8, 0.95] : [0.15, 0.5, 0.85];
      sec.forEach((t, i) => {
        const p0 = t < 0.5 ? lerp3(root, el, t * 2) : lerp3(el, wr, t * 2 - 1);
        const d = norm([sd * (half ? 0.1 + 0.55 * t : 0.05), -1, -0.12]);
        leaf(g, F, madd(p0, nrm, -q(0.004) - q(0.0012) * i), d, nrm, q((half ? 0.078 : 0.06) + 0.026 * t), q(hiR ? 0.046 : 0.07), 4);
      });
    } else {
      const pts = half ? [root, add(root, [sd * q(0.07), q(0.05), -q(0.03)]), add(root, [sd * q(0.13), q(0.02), -q(0.06)])] : [root, add(root, [sd * q(0.01), -q(0.04), -q(0.03)]), add(root, [sd * q(0.005), -q(0.08), -q(0.04)])];
      tube(g, F, pts, [[0, q(0.01), q(0.03)], [1, q(0.008), q(0.04)], [2, q(0.003), q(0.02)]], { seg: 4, ref: [0, 1, 0], startCap: 'pole', endCap: 'pole', cav: () => 0.15 });
    }
  }
  // the tail: a fan of feathers
  if (R.r >= 2) {
    const t0 = add(body, [0, -q(0.03), -q(0.03)]);
    for (const dx of [-0.4, 0, 0.4]) leaf(g, F, t0, norm([dx, -0.75, -0.6]), norm([0, -0.6, 0.8]), q(0.08), q(0.036), 4);
  } else tube(g, F, [add(body, [0, -q(0.03), -q(0.03)]), add(body, [0, -q(0.06), -q(0.07)])], [[0, q(0.02), q(0.006)], [1, q(0.03), q(0.004)]], { seg: 4, ref: [0, 0, 1], startCap: 'pole', endCap: 'pole' });
}

/**
 * Draw the item held in hand `side` (`it`: a type name or `{ type, h, w, r, dir, up, down, open, on, ground,
 * size, shape, mat, ... }`; `h`, `w`, `r` in figure heights). `ctx`: `{ mouth, child(at, options) }`.
 */
export function holdItem(g, F, S, R, side, item, shape, ctx) {
  const it = typeof item === 'string' ? { type: item } : { ...item };
  const hf = handFrame(S, side, shape);
  g.push();
  if (it.mat) {
    g.mat(it.mat);
    F.sync();
  }
  const t = it.type;
  switch (t) {
    case 'cross': case 'staff': case 'spear': case 'banner': case 'trident': pole(g, F, S, R, hf, it); break;
    case 'sword': sword(g, F, S, R, hf, it); break;
    case 'shield': shield(g, F, S, R, hf, it); break;
    case 'club': club(g, F, S, R, hf, it); break;
    case 'torch': torch(g, F, S, R, hf, it); break;
    case 'trumpet': trumpet(g, F, S, R, hf, it, ctx); break;
    case 'wreath': wreathItem(g, F, S, R, hf, it); break;
    case 'flowers': flowers(g, F, S, R, hf, it); break;
    case 'garland': garland(g, F, S, R, hf, it); break;
    case 'cornucopia': cornucopia(g, F, S, R, hf, it); break;
    case 'branch': branch(g, F, S, R, hf, it, false); break;
    case 'palm': branch(g, F, S, R, hf, it, true); break;
    case 'scroll': scroll(g, F, S, R, hf, it); break;
    case 'book': book(g, F, S, R, hf, it); break;
    case 'mirror': mirror(g, F, S, R, hf, it); break;
    case 'scales': scales(g, F, S, R, hf, it); break;
    case 'sceptre': sceptre(g, F, S, R, hf, it); break;
    case 'globe': globe(g, F, S, R, hf, it); break;
    case 'lyre': lyre(g, F, S, R, hf, it); break;
    case 'mask': mask(g, F, S, R, hf, it); break;
    case 'vessel': case 'urn': case 'jug': case 'amphora': vessel(g, F, S, R, hf, it); break;
    case 'serpent': serpent(g, F, S, R, hf, it); break;
    case 'sickle': sickle(g, F, S, R, hf, it); break;
    case 'sheaf': sheaf(g, F, S, R, hf, it); break;
    case 'lionskin': lionskin(g, F, S, R, hf, it); break;
    case 'owl': owl(g, F, S, R, hf, it); break;
    case 'eagle': eagle(g, F, S, R, hf, it); break;
    case 'putto': if (ctx && ctx.child) ctx.child(hf, it); break;
    default: break;
  }
  g.pop();
  if (it.mat) F.sync();
  return hf;
}

/** Wreath on a ring (for headdress-free use by the figure: a wreath held up in both hands). */
export { wreathRing };
