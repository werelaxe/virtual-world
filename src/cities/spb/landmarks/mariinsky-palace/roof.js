/**
 * Mariinsky Palace: green sheet-iron roofs over the ranges round the two yards, rendered chimneys with green lids, the
 * raised hall behind the attic with its great glass pyramid, the glass lantern on the west pavilion. Seen from the
 * colonnade of St Isaac's; the parts behind the hall are read off the outline.
 */
import { hipBand } from '../../../../world/landmark/ext/nevsky/roof.js';
import { Y } from './plan.js';

const E = Y.gutter - 0.02, SLOPE = 0.37;

/** A hipped roof over the rectangle; ridge along its longer side. */
function hip(g, x0, x1, z0, z1) {
  const w = x1 - x0, d = z1 - z0, r = Math.min(w, d) / 2, h = E + r * SLOPE;
  const a = w > d ? [x0 + r, (z0 + z1) / 2] : [(x0 + x1) / 2, z1 - r], b = w > d ? [x1 - r, (z0 + z1) / 2] : [(x0 + x1) / 2, z0 + r];
  const P = [[x0, z1], [x1, z1], [x1, z0], [x0, z0]].map((p) => [p[0], E, p[1]]), A = [a[0], h, a[1]], B = [b[0], h, b[1]];
  if (w > d) { g.quad(P[0], P[1], B, A); g.face([P[1], P[2], B]); g.quad(P[2], P[3], A, B); g.face([P[3], P[0], A]); }
  else { g.face([P[0], P[1], A]); g.quad(P[1], P[2], B, A); g.face([P[2], P[3], B]); g.quad(P[3], P[0], A, B); }
}

/** Chimneys: `[x, z, width, depth, top]`. */
export const CHIMNEYS = [
  [-35.3, -12.5, 1.1, 0.9, 24.6], [-33.4, -12.5, 1.1, 0.9, 24.6], [-31.2, -12.5, 1.1, 1.3, 24.8], [-16.2, -12.5, 1.0, 1.0, 24.5], // on the slope
  [-26.9, -19, 1.9, 1.0, 26.1], [-20.3, -19, 1.4, 1.0, 26.1], [-15.6, -19, 1.5, 1.0, 26.1], [18, -19, 2.4, 1.0, 26.3], [23.3, -19, 2.8, 1.0, 26.3], [28.9, -19, 3.6, 1.0, 26.3], [36.5, -19, 2.3, 1.0, 26.2], // on the ridge
  [-51, -12.5, 1.1, 2.2, 24.6], [-39.2, -10, 1.1, 2.0, 24.8], [-46.8, -15.5, 2.4, 1.1, 26.4], [-50.9, -24, 1.1, 2.6, 25.2], [-41, -22, 1.8, 1.0, 26.2],
  [38.8, -10, 1.1, 2.2, 24.8], [49.8, -11, 1.1, 2.2, 24.8], [52.8, -16.4, 1.6, 1.1, 26.0], [57.4, -21.5, 1.1, 2.0, 25.2], [46, -23.5, 2.2, 1.0, 25.9], [36, -24, 1.7, 1.0, 25.9], [24, -24.5, 1.7, 1.0, 25.6], [-22, -24.5, 1.7, 1.0, 25.6],
  [-50.6, -36, 1.1, 2.0, 25.2], [-39.4, -44, 1.1, 2.0, 25.4], [-50.6, -56, 1.1, 2.4, 25.3], [-39.6, -66, 1.1, 2.0, 25.4], [-50.4, -75, 1.1, 2.0, 25.2], [-27, -50, 2.0, 1.0, 25.4], [21, -52, 2.0, 1.0, 25.4], [20, -76, 2.0, 1.0, 25.6], [-14, -76, 1.8, 1.0, 25.6], [-5, -103, 1.8, 1.0, 25.0],
];
/** The hall behind the attic and its pyramid: the block, then foot and top of the glass. */
export const HALL = { x0: -12, x1: 14.4, z0: -56, z1: -34, top: 27.6, glass: { x0: -8.4, x1: 11.4, z0: -53.4, z1: -36.4, y: 29.6, tx0: -2.4, tx1: 5.2, tz0: -48, tz1: -42, ty: 37.4 } };

export function roofs(g, k, M) {
  g.mat(M.roof);
  // the front range: its ridge runs along the square, the west end follows the bent wall
  const eave = [[-52.9, -6.9], [55.8, -6.9], [62.8, -21.6], [61.7, -25.1], [60, -26.8], [57.2, -27.7], [53.9, -26.9], [46.4, -30.5], [-53.5, -30.5]];
  const ridge = [[-41.2, -18.4], [50.5, -18.4], [50.5, -18.9], [-41.2, -18.9]], yr = E + 11.7 * SLOPE;
  hipBand(g, eave, ridge, E, yr);
  g.quad(...[ridge[0], ridge[1], ridge[2], ridge[3]].map((p) => [p[0], yr, p[1]]));
  // flat leads beside the gables, the ranges round the yards
  for (const [x0, x1] of [[-52.8, -35.95], [35.95, 55.7]]) g.face([[x0, E, 0.05], [Math.min(x1, 52.5), E, 0.05], [x1, E, -7.2], [x0, E, -7.2]]);
  hip(g, -54.6, -35.1, -84.4, -20);
  hip(g, -40, 25.8, -59.2, -42.2);
  hip(g, -24.8, 25.8, -83.9, -52);
  hip(g, -40, -10, -84.6, -78.4);
  hip(g, -12.3, 1.9, -117, -70);
  hall(g, k, M);
  // chimneys
  const n = g.far ? 0 : CHIMNEYS.length;
  for (let i = 0; i < n; i++) {
    const [x, z, w, d, top] = CHIMNEYS[i];
    g.mat(M.chimney).box({ w, d, h: top - 21.4, x, y: 21.4, z, open: 'bt' });
    if (g.near) g.box({ w: w + 0.2, d: d + 0.2, h: 0.2, x, y: top - 0.2, z });
    g.mat(M.green);
    const [a, b, t] = [w / 2 + 0.2, d / 2 + 0.2, top + 0.3];
    if (g.mid) { g.box({ w: 2 * a, d: 2 * b, h: 0.24, x, y: top, z, open: 'b' }); continue; }
    g.box({ w: 2 * a, d: 2 * b, h: 0.08, x, y: top, z, open: 't' });
    const q = (s) => g.quad([x - a, top + 0.08, z + s * b], [x + a, top + 0.08, z + s * b], [x + a * 0.6, t, z], [x - a * 0.6, t, z]);
    q(1); g.push().at(2 * x, 0, 2 * z).rotY(180); q(1); g.pop();
    g.face([[x + a, top + 0.08, z + b], [x + a, top + 0.08, z - b], [x + a * 0.6, t, z]]);
    g.face([[x - a, top + 0.08, z - b], [x - a, top + 0.08, z + b], [x - a * 0.6, t, z]]);
  }
  if (g.far) { g.mat(M.chimney); for (const i of [2, 4, 5, 7, 8, 9, 10]) { const [x, z, w, d, top] = CHIMNEYS[i]; g.box({ w, d, h: top - 21.8, x, y: 21.8, z, open: 'b' }); } return; }
  // the lantern of the west pavilion
  g.push().at(42.6, 22.6, -15).scale(1.7, 1, 1);
  g.mat(M.chimney).lathe({ profile: [[2.2, 0], [2.2, 1.7], [2.35, 1.75], [2.35, 1.9]], segments: g.seg(18, 10) });
  g.mat(M.glass).lathe({ profile: [[2.25, 1.9], [1.2, 3.1], [0.5, 3.3], [0, 3.35]], segments: g.seg(18, 10) });
  g.pop();
}

/** The hall: plain walls over the roofs, a green skirt, the glass on its iron ribs. */
function hall(g, k, M) {
  const { x0, x1, z0, z1, top, glass: q } = HALL;
  g.mat(M.chimney).box({ w: x1 - x0, d: z1 - z0, h: top - E, x: (x0 + x1) / 2, y: E, z: (z0 + z1) / 2, open: 'bt' });
  const ring = (a, b, c, d, y) => [[a, y, d], [b, y, d], [b, y, c], [a, y, c]];
  const band = (A, B) => { for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; g.quad(A[i], A[j], B[j], B[i]); } };
  const e0 = ring(x0 - 0.3, x1 + 0.3, z0 - 0.3, z1 + 0.3, top), e1 = ring(q.x0 - 0.3, q.x1 + 0.3, q.z0 - 0.3, q.z1 + 0.3, q.y - 0.5), c0 = ring(q.x0, q.x1, q.z0, q.z1, q.y), c1 = ring(q.tx0, q.tx1, q.tz0, q.tz1, q.ty);
  g.mat(M.roof); band(e0, e1);
  g.mat(M.green); band(e1, ring(q.x0 - 0.3, q.x1 + 0.3, q.z0 - 0.3, q.z1 + 0.3, q.y)); band(ring(q.x0 - 0.3, q.x1 + 0.3, q.z0 - 0.3, q.z1 + 0.3, q.y), c0);
  g.mat(M.glass); band(c0, c1);
  g.quad(...c1);
  if (g.far) return;
  g.mat(M.metal);
  const T = (a, b, r) => g.tube({ path: [a, b], r, segments: 4 });
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4, n = g.near ? (i % 2 ? 9 : 11) : 3, L = (a, b, t) => a.map((v, m) => v + (b[m] - v) * t);
    T(c0[i], c1[i], 0.12);
    T(c1[i], c1[j], 0.12);
    for (let m = 1; m < n; m++) T(L(c0[i], c0[j], m / n), L(c1[i], c1[j], m / n), 0.05);
    if (g.near) for (const t of [0.25, 0.5, 0.75]) T(L(c0[i], c1[i], t), L(c0[j], c1[j], t), 0.05);
  }
}
