/**
 * The shape of the Thunder Stone, the pedestal of the Bronze Horseman, as lines measured on the photographs: what the model of
 * the monument needs to set the letters and the group on it, and a plain rock of flat facets for the time the sculpted one
 * (scripts/equestrian/groups/thunder-stone.js, baked) is not here yet.
 *
 * Frame: +z the nose, +x the Senate side (Latin inscription), y = 0 the pavement; metres.
 */
const mix = (a, b, t) => a + (b - a) * t;

/** The top of the rock along its axis. */
const TOP = [[-9.2, -0.4], [-8.5, 0.35], [-7.4, 1.15], [-6.2, 1.95], [-5.2, 2.6], [-3.9, 3.35], [-2.8, 4.02], [-1.6, 4.6], [-0.5, 4.97], [0.4, 5.1], [1.6, 5.12], [3.0, 5.04], [4.8, 4.92]];
/** The line `pts` at `z`, its column `k`. */
export const along = (pts, z, k) => {
  if (z <= pts[0][0]) return pts[0][k];
  for (let i = 1; i < pts.length; i++) if (z <= pts[i][0]) return mix(pts[i - 1][k], pts[i][k], (z - pts[i - 1][0]) / (pts[i][0] - pts[i - 1][0]));
  return pts[pts.length - 1][k];
};
export const topAt = (z) => along(TOP, z, 1);
// the plane of the inscriptions on both flanks: |x| = FX - FS * y
const FX = 3.08, FS = 0.4;
/** Where the letters stand: middle along the axis, height of the middle line, and the lean of the plane. */
export const INSCR = { z: 1.2, y: 3.93, x: (y) => FX - FS * y, lean: Math.atan(FS) };

/**
 * The flanks as facets: long ridges from the back to the nose, each a line of [z, y, |x|]; between two of them the stone
 * is flat. The first ridge is the edge of the crest, whose height is the top of the rock.
 */
const PL = (z, y) => [z, y, FX - FS * y];
export const SENATE = [
  [[-9.2, 0, 0.5], [-7.4, 0, 0.8], [-5.2, 0, 0.92], [-2.8, 0, 1.0], [-0.5, 0, 1.08], [3.2, 0, 1.04], [4.8, 0, 0.84]],
  // the lower edge of the plane of the letters, running down to the back as a rounded shoulder
  [[-9.2, -0.4, 0.8], [-7.6, 0.72, 1.3], [-5.6, 1.62, 1.6], [-3.7, 2.55, 1.72], [-2.2, 3.12, 1.78], PL(-0.7, 3.3), PL(0.7, 3.28), PL(2.5, 3.16), PL(3.7, 3.42), [4.8, 3.72, 0.96]],
  // under it a ledge steps back behind the triangle
  [[-9.2, -0.6, 0.85], [-7.4, 0.45, 1.4], [-5.4, 1.2, 1.72], [-3.4, 1.98, 1.72], [-1.8, 2.6, 1.72], [-0.6, 2.7, 2.0], [0.8, 2.95, 2.04], [2.4, 3.02, 1.94], [3.3, 3.0, 1.6], [4.8, 3.0, 1.0]],
  // the ridge of the triangle and the shoulder behind it
  [[-9.2, -0.8, 0.9], [-7.2, 0.26, 1.62], [-5.2, 0.8, 2.12], [-3.2, 1.34, 2.2], [-1.5, 1.75, 2.2], [-0.35, 1.8, 2.76], [0.8, 1.74, 2.6], [2.2, 1.7, 2.36], [3.2, 1.6, 1.85], [4.8, 1.6, 1.4]],
  [[-9.2, -1, 0.9], [-8.6, 0, 1.0], [-6.8, 0, 2.05], [-4.8, 0, 2.6], [-2.6, 0, 2.78], [-1.5, 0, 2.85], [-0.45, 0, 3.24], [1.2, 0, 3.05], [2.4, 0, 2.7], [4.8, 0, 2.0]],
];
export const ADMIRALTY = [
  [[-9.2, 0, 0.5], [-7.4, 0, 0.8], [-5.2, 0, 0.92], [-2.8, 0, 1.0], [-0.5, 0, 1.08], [3.2, 0, 1.04], [4.8, 0, 0.84]],
  // the back edge of that plane: a ridge from the crest down to the slab behind
  [[-9.2, -0.4, 0.8], [-7.6, 0.8, 1.35], [-5.6, 1.86, 1.62], [-4.6, 2.3, 1.72], PL(-3.0, 3.0), PL(-0.7, 3.6), PL(3.1, 3.6), [4.8, 3.72, 0.98]],
  [[-9.2, -0.8, 0.9], [-7.4, 0.4, 1.7], [-5.4, 1.1, 2.3], [-4.0, 1.3, 2.52], PL(-2.6, 1.6), PL(-0.8, 1.6), PL(3.1, 1.9), [4.8, 1.9, 1.5]],
  [[-9.2, -1, 0.9], [-8.6, 0, 1.0], [-6.8, 0, 2.3], [-4.6, 0, 2.95], PL(-2.6, 0), PL(3.1, 0), [4.8, 0, 2.2]],
];

/** Half the width of the rock on one flank at the height `y`; `T` = the height of the crest there. */
export function facets(rows, y, z, T) {
  let y0 = T, x0 = along(rows[0], z, 2);
  if (y >= y0) return x0 - 0.3 * (y - y0);
  for (let i = 1; i < rows.length; i++) {
    const y1 = Math.min(y0 - 0.02, along(rows[i], z, 1)), x1 = along(rows[i], z, 2);
    if (y >= y1) return mix(x1, x0, (y - y1) / (y0 - y1));
    y0 = y1;
    x0 = x1;
  }
  return x0;
}

/** The rock of flat facets into `g` (current material): `nz` sections, `ny` heights each. */
export function plainRock(g, nz = 22, ny = 9) {
  const R = [];
  for (let i = 0; i <= nz; i++) {
    const z = mix(-9.1, 4.75, i / nz), T = topAt(z), row = [];
    for (const s of [1, -1]) for (let j = 0; j <= ny; j++) {
      const y = s > 0 ? (T * j) / ny : T * (1 - j / ny), nose = Math.max(0, z - 3) * 0.1 * (5 - y) * 0.5;
      row.push([s * Math.max(0.2, facets(s > 0 ? SENATE : ADMIRALTY, y, z, T)), y, z - nose]);
    }
    R.push(row);
  }
  // the block in front, under the hollow of the nose
  const F = [];
  for (const [y, r] of [[0, 1], [1.1, 0.93], [2.2, 0.78], [2.35, 0.5]]) F.push(Array.from({ length: 17 }, (_, i) => { const a = (i / 16 - 0.5) * Math.PI; return [Math.sin(a) * 3.0 * r, y, 2.4 + Math.cos(a) * 3.75 * r]; }));
  for (const P of [R, F]) for (let i = 0; i + 1 < P.length; i++) for (let j = 0; j + 1 < P[0].length; j++) face(g, P[i][j], P[i][j + 1], P[i + 1][j + 1], P[i + 1][j]);
  const last = R[nz], m = last.length;
  for (let j = 1; j + 1 < m; j++) face(g, last[0], last[j], last[j + 1]);
}
function face(g, ...p) {
  const [a, b, c] = p, u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  const l = Math.hypot(...n), mid = p.reduce((q, e) => q.map((x, k) => x + e[k] / p.length), [0, 0, 0]);
  if (l < 1e-9) return;
  const out = n[0] * mid[0] + n[1] * (mid[1] - 1.5) + n[2] * (mid[2] - Math.max(-6, Math.min(2, mid[2]))) < 0 ? -1 : 1;
  n = n.map((x) => (x / l) * out);
  const id = p.map((e) => g.vert(e[0], e[1], e[2], n[0], n[1], n[2]));
  for (let i = 1; i + 1 < id.length; i++) out > 0 ? g.tri(id[0], id[i], id[i + 1]) : g.tri(id[0], id[i + 1], id[i]);
}
