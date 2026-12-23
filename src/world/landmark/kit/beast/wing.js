/**
 * A wing in rows of feathers, for the winged lions and the eagles: the arm (a rounded leading edge that curls
 * back at the tip), the long flight feathers fanning from it, and one or two rows of coverts lying over their
 * roots on both faces. Every feather is a blade with a midrib (`plate`), so a wing reads as carved feathers from
 * either side and not as a board.
 *
 * The wing lives in its own plane: `arm` = the direction of the leading edge at the shoulder, `fan` = the
 * direction the first feathers point (square to the arm), and the face of the wing looks along `arm` x `fan`
 * and against it. Feathers turn from `fan` at the shoulder towards `arm` at the tip.
 */
import { add, mul, madd, norm, cross, perp, mix, smooth, chainAt, tube, plate, cuboid } from './mesh.js';

/**
 * Rows of a wing per detail step: `[first t, last t, count, length, width, angle at the root, angle at the tip,
 * segments]`, lengths in wing lengths, angles from `fan` towards `arm` in degrees. The first row is the flight
 * feathers.
 */
const ROWS = [
  [[0.06, 1.0, 5, 0.62, 0.42, -8, 62, 1]],
  [[0.05, 1.0, 8, 0.62, 0.3, -10, 70, 2]],
  [[0.04, 1.0, 11, 0.64, 0.2, -12, 74, 2], [0.06, 0.86, 8, 0.36, 0.17, -4, 52, 2]],
  [[0.04, 1.0, 14, 0.64, 0.155, -12, 76, 3], [0.05, 0.9, 11, 0.4, 0.135, -6, 56, 2], [0.07, 0.74, 9, 0.22, 0.115, 0, 40, 2]],
];

/** Named shapes of the leading edge, in (along the arm, along the fan) wing lengths. */
export const WING_SHAPES = Object.freeze({
  /** Raised high: steep from the shoulder to the wrist, then leaning back to a pointed tip (the winged lions of
   * Bank Bridge). */
  raised: [[0, 0], [0.28, -0.13], [0.52, -0.17], [0.78, -0.09], [1.0, 0.07]],
  /** Spread: the arm goes out and bends down a little at the wrist (an eagle displayed). */
  spread: [[0, 0], [0.3, -0.06], [0.58, -0.07], [0.85, 0.0], [1.0, 0.12]],
  /** Half folded against the body. */
  folded: [[0, 0], [0.3, -0.1], [0.5, -0.02], [0.62, 0.2], [0.66, 0.46]],
  /** Half open: arched up to the wrist and down again, the feathers hanging (`turn` near 0): the eagle of the Rumyantsev obelisk. */
  hung: [[0, 0], [0.35, -0.24], [0.72, -0.2], [0.98, 0.06], [1.04, 0.42]],
});

/**
 * One wing. `o`: `root` (the shoulder), `len` (the reach of the wing, from the shoulder to the tips of the last
 * flight feathers; the arm takes 0.62 of it), `arm`, `fan` (directions, see
 * above), `shape` (a name from `WING_SHAPES` or its points), `r` (the detail step 0..3, or -1 for the far
 * silhouette), `curl` (how far the tip bends off the plane, in wing lengths, towards the face `arm` x `fan`),
 * `long` (a factor on the flight feathers), `rootLen` (the length of the first flight feathers, of the last:
 * 0.66), `droop` (degrees the feathers at the root hang further from the arm), `feathers` (a factor on their
 * number), `turn` (how far the feathers turn towards `arm` at the tip, 1), `rows` (rows of its own, in the form of `ROWS`), `wide` (a factor on their width: broad feathers that overlap make the heavy wing of a cast griffin).
 * Returns `{ tip, top }`.
 * @param {import('../geo.js').Geo} g
 * @param {import('./mesh.js').Finish} F
 * @param {Object} o
 */
export function wing(g, F, o) {
  const L = o.len * 0.62;
  const A = norm(o.arm);
  const Fd = perp(o.fan, A, [0, 0, -1]);
  const N = cross(A, Fd);
  const shape = typeof o.shape === 'string' ? WING_SHAPES[o.shape] : o.shape || WING_SHAPES.raised;
  const curl = o.curl || 0;
  const P = (a, f, n = 0) => {
    const c = curl * L * a * a;
    return [o.root[0] + A[0] * a * L + Fd[0] * f * L + N[0] * (n + c), o.root[1] + A[1] * a * L + Fd[1] * f * L + N[1] * (n + c), o.root[2] + A[2] * a * L + Fd[2] * f * L + N[2] * (n + c)];
  };
  const edge = shape.map(([a, f]) => P(a, f));
  const tip = edge[edge.length - 1];
  const r = o.r === undefined ? 2 : o.r;
  if (r < 0) {
    // far: one slab
    const c = P(0.5, 0.2);
    cuboid(g, F, c, A, Fd, N, L * 0.5, L * 0.3, L * 0.03);
    return { tip, top: P(1, 0) };
  }
  const n = edge.length - 1;
  const at = (t) => chainAt(edge, t * n);
  const th = Math.max(0.006, L * 0.016);
  // the arm
  if (r >= 1) {
    const k = r >= 3 ? 9 : r === 2 ? 6 : 4;
    const pts = [], st = [];
    for (let i = 0; i <= k; i++) {
      const t = i / k;
      pts.push(at(t).p);
      const rr = L * mix(0.052, 0.014, t ** 0.8);
      st.push([i, rr * 0.8, rr]);
    }
    tube(g, F, pts, st, { seg: r >= 3 ? 8 : r === 2 ? 6 : 4, ref: N, startCap: 'pole', endCap: 'pole', cav: () => 0.08 });
  }
  const rows = o.rows || ROWS[r];
  const wide = o.wide || 1;
  rows.forEach(([t0, t1, cnt, len, wd, a0, a1, seg], row) => {
    const count = Math.max(3, Math.round(cnt * (o.feathers || 1)));
    // coverts lie on both faces; the flight feathers are one blade seen from both
    const faces = row === 0 ? [0] : [1, -1];
    for (const face of faces) {
      for (let i = 0; i < count; i++) {
        const t = mix(t0, t1, i / (count - 1));
        const e = at(t).p;
        const ang = (mix(a0 - (o.droop || 0), a1 * (o.turn === undefined ? 1 : o.turn), t ** 0.9) * Math.PI) / 180;
        const dir = add(mul(Fd, Math.cos(ang)), mul(A, Math.sin(ang)));
        // flight feathers grow towards the tip
        const fl = L * len * (row === 0 ? mix(o.rootLen || 0.66, 1, smooth(0, 0.8, t)) * (o.long || 1) : 1);
        const off = face * th * (0.7 + 0.55 * row) + (row === 0 ? (i % 2 ? 0.25 : -0.25) * th : 0);
        const a = madd(e, N, off), b = madd(madd(e, dir, fl), N, off * 0.4 + curl * L * 0.25 * (row === 0 ? t : 0));
        const side = cross(N, dir);
        plate(g, F, a, b, { w: L * wd * wide, side, out: face < 0 ? mul(N, -1) : N, n: seg, rib: L * wd * wide * (row === 0 ? 0.1 : 0.14), bow: face * L * 0.012 * (row ? 1 : 0), back: row === 0, tip: o.rows ? 0.8 : row === 0 ? 0.7 : 0.55, blunt: row > 0 || !!o.rows, cav: 0.1 + 0.08 * row, root: row === 0 && r <= 1 ? 1 : o.rows ? 0.75 : undefined });
      }
    }
  });
  return { tip, top: P(1, 0) };
}

/**
 * The pair of wings of a seated winged lion, raised from the shoulders: `at` = the withers, `half` = half the
 * width between the roots, `len`, `r`; `splay` (degrees the wings open outwards from the vertical), `sweep`
 * (degrees they lean back). Returns `{ tips: [left, right] }`.
 */
export function raisedWings(g, F, o) {
  const splay = ((o.splay === undefined ? 9 : o.splay) * Math.PI) / 180;
  const sweep = ((o.sweep === undefined ? 22 : o.sweep) * Math.PI) / 180;
  const tips = [];
  for (const s of [-1, 1]) {
    const arm = norm([s * Math.sin(splay), Math.cos(splay) * Math.cos(sweep), -Math.sin(sweep)]);
    // the face of both wings (arm x fan) looks towards -x: the tips curl outwards
    const w = wing(g, F, { root: add(o.at, [s * o.half, 0, 0]), len: o.len, arm, fan: [s * 0.1, -0.5, -1], shape: 'raised', r: o.r, curl: -s * (o.curl === undefined ? 0.035 : o.curl), long: o.long, wide: o.wide, droop: 16, rootLen: 0.86 });
    tips.push(w.tip);
  }
  return { tips };
}
