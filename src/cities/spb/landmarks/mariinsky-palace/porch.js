/**
 * Mariinsky Palace: the porch of five arches with its balcony and six urns, the steps between two granite blocks with
 * cast-iron lanterns, the two carriage ramps that climb to the side arches.
 */
import { panel, rail } from './front.js';
import { AXES, BAY, PORCH, Y } from './plan.js';

const OPEN = 2.34, CROWN = 6.83, DEEP = 0.95, FRONT = 5.5, TOP = 7.75;
const PIERS = AXES;
export const STEPS = { half: 5.25, n: 7, run: 0.3 };
/** The granite blocks beside the steps and the lanterns on them. */
export const BLOCK = { x0: 5.25, x1: 10.8, z0: FRONT, z1: 7.65, top: 1.28 };
export const LANTERN = { x: 7.9, z: 6.75, h: 4.35 };

/** Edges of a carriage ramp after the mapped drive (x of the right one; the left is its mirror): `[xIn, zIn, xOut, zOut, y]`. */
export const RAMP = [
  [PORCH, 0.75, PORCH, 4.75, Y.floor], [12.6, 0.8, 12.6, 4.8, Y.floor], [14.5, 1.1, 13.9, 5.05, 0.99], [16.1, 1.6, 15.1, 5.45, 0.68],
  [17.6, 2.1, 16.3, 6.1, 0.36], [19.4, 2.8, 17.6, 6.95, 0.04], [20.9, 3.4, 18.6, 7.6, -0.17],
];

/** Top of the parapets of a ramp at the porch and at the foot: level with the floor above, a low wall below. */
const KERB = [1.31, 0.93];

export function porch(g, k, M) {
  const floor = Y.floor, h = TOP - floor;
  // the front
  const arch = { h, openH: CROWN - floor, depth: DEEP, through: g.near, y: floor, mat: M.porch, archivolt: { w: 0.27, proj: 0.09 } };
  g.arcade({ ...arch, w: 5 * BAY, n: 5, open: OPEN, z: FRONT });
  g.mat(M.porch);
  for (const s of [-1, 1]) {
    g.box({ w: PORCH - 2.5 * BAY, h, d: DEEP, x: (s * (PORCH + 2.5 * BAY)) / 2, y: floor, z: FRONT - DEEP / 2, open: 'kbtlr' });
    // one wide arch on each side, for the carriages
    g.push().at(s * PORCH, 0, (FRONT - 0.02) / 2).rotY(s * 90);
    g.arcade({ ...arch, w: FRONT, n: 1, open: 3.3, openH: CROWN - floor, depth: 0.8, z: 0 });
    if (!g.far) piers(g, M, [s * 0.1 - 2.18, s * 0.1 + 2.18], 0.78);
    g.pop();
  }
  if (!g.far) { g.push().at(0, 0, FRONT); piers(g, M, PIERS, 1.36); g.pop(); }
  // granite foot of the piers, floor, ceiling
  g.mat(M.granite);
  for (const x of PIERS) g.box({ w: x * x > 90 ? 1.66 : 1.82, h: 0.55, d: DEEP + 0.26, x: x + (x * x > 90 ? Math.sign(x) * 0.02 : 0), y: floor - 0.02, z: FRONT - DEEP / 2 + 0.02, open: 'b' });
  for (const s of [-1, 1]) for (const [z, d] of [[0.55, 1.1], [4.95, 1.14]]) g.box({ w: 1.06, h: 0.55, d, x: s * (PORCH - 0.4), y: floor - 0.02, z, open: 'b' });
  g.box({ w: 2 * PORCH + 0.1, h: floor + 0.4 - 0.02, d: FRONT + 0.1, y: -0.4, z: FRONT / 2 + 0.03, open: 'kbt' });
  g.mat(M.paving).quad([-PORCH, floor, FRONT + 0.08], [PORCH, floor, FRONT + 0.08], [PORCH, floor, 0], [-PORCH, floor, 0]);
  if (!g.far) {
    g.mat(M.porchDark).quad([-PORCH, 7.3, 0], [PORCH, 7.3, 0], [PORCH, 7.3, FRONT - DEEP], [-PORCH, 7.3, FRONT - DEEP]);
    for (const x of PIERS.slice(1, 5)) g.box({ w: 0.7, h: 0.5, d: FRONT - DEEP, x, y: 6.8, z: (FRONT - DEEP) / 2, open: 'kft' });
  }
  if (g.near) for (const x of [-4, 0, 4]) { // lanterns under the vaults
    g.mat(M.iron).box({ w: 0.03, h: 1.2, d: 0.03, x, y: 6.1, z: 2.3, open: 'tb' });
    g.push().at(x, 5.45, 2.3).scale(0.62); lampHead(g, k, M); g.pop();
  }
  // entablature, balcony, balustrade with urns
  const path = [[-PORCH, 0], [-PORCH, FRONT], [PORCH, FRONT], [PORCH, 0]], b = Y.balcony;
  g.mat(M.porch).sweep({ path, y: TOP - 0.55, caps: false, profile: g.far ? [[0, 0.5], [0.4, 0.9], [0.4, 1.25], [0, 1.25]] : [[0, 0], [0.06, 0.02], [0.06, 0.2], [0.02, 0.24], [0.02, 0.55], [0.1, 0.62], [0.16, 0.76], [0.38, 0.84], [0.38, 1.06], [0.47, 1.15], [0.47, 1.25], [0, 1.25]] });
  if (g.near) { // little dentils under the corona
    const one = g.part((p) => p.mat(M.porch).box({ w: 0.12, h: 0.13, d: 0.12, z: 0.18, open: 'kt' }));
    for (let i = 0; i < 84; i++) g.put(one, -PORCH + ((i + 0.5) * 2 * PORCH) / 84, TOP + 0.09, FRONT);
    for (const s of [-1, 1]) { g.push().at(s * PORCH, TOP + 0.09, FRONT / 2).rotY(s * 90); for (let i = 0; i < 21; i++) g.put(one, (i - 10) * 0.25, 0, 0); g.pop(); }
  }
  g.mat(M.paving).quad([-PORCH, b - 0.02, FRONT], [PORCH, b - 0.02, FRONT], [PORCH, b - 0.02, 0], [-PORCH, b - 0.02, 0]);
  const R = { y: b, h: 1.28, thick: 0.28, spacing: 0.33, pedestalW: 0.82 };
  g.mat(M.porch);
  rail(g, { ...R, path: [[AXES[0], FRONT + 0.1], [AXES[5], FRONT + 0.1]], pedestals: BAY });
  for (const s of [-1, 1]) rail(g, { ...R, path: s < 0 ? [[-PORCH + 0.02, 0.35], [-PORCH + 0.02, FRONT - 0.45]] : [[PORCH - 0.02, FRONT - 0.45], [PORCH - 0.02, 0.35]], pedestals: 0, pedestalW: 0.3 });
  if (!g.far) {
    const one = g.part((p) => urn(p, M));
    for (const x of PIERS) g.put(one, x, b + R.h * 1.04, FRONT - 0.04);
  }
  steps(g, k, M);
  for (const s of [-1, 1]) ramp(g, M, s);
}

/** Flat pilasters with sunk panels on the piers, their imposts at the springing of the arches. */
function piers(g, M, xs, w) {
  const y0 = Y.floor + 0.5, H = TOP - 0.56 - y0;
  g.mat(M.porch);
  for (const x of xs) {
    g.box({ w, h: H, d: 0.12, x, y: y0, z: 0.06, open: 'kb' });
    if (!g.near) continue;
    g.box({ w: w + 0.12, h: 0.2, d: 0.18, x, y: y0, z: 0.09, open: 'kb' });
    g.box({ w: w + 0.1, h: 0.18, d: 0.19, x, y: y0 + H - 0.2, z: 0.095, open: 'k' });
    if (w > 1) panel(g, x, y0 + 0.5, w - 0.42, H - 1.0, 0.12, 0.08, 0.045);
  }
}

/** A garden urn on its foot: gadrooned body, wide lip, two masks as handles. */
function urn(g, M) {
  g.mat(M.urn);
  if (!g.near) return g.lathe({ profile: [[0.3, 0], [0.14, 0.36], [0.5, 0.86], [0.42, 1.26], [0.63, 1.54], [0, 1.44]], segments: 6 });
  g.box({ w: 0.66, d: 0.66, h: 0.14 });
  const r = [[0.29, 0.14], [0.31, 0.21], [0.16, 0.29], [0.13, 0.4], [0.3, 0.54], [0.46, 0.74], [0.5, 0.9], [0.45, 1.04], [0.42, 1.26], [0.52, 1.42], [0.63, 1.5], [0.63, 1.58], [0.46, 1.58], [0, 1.4]];
  g.lathe({ profile: g.near ? r : r.filter((_, i) => i % 2 === 0 || i > 11), segments: g.seg(16, 7), crease: 40 });
  if (g.near) for (const s of [-1, 1]) g.tube({ path: [[s * 0.47, 0.8, 0], [s * 0.66, 0.86, 0], [s * 0.7, 1.08, 0], [s * 0.53, 1.2, 0], [s * 0.43, 1.12, 0]], r: 0.05, segments: 5 });
}

function steps(g, k, M) {
  const { half, n, run } = STEPS, rise = Y.floor / n;
  if (g.far) g.mat(M.granite).box({ w: 2 * half, h: 0.6, d: 2, z: FRONT + 1, open: 'kb' });
  else g.mat(M.granite).stairs({ w: 2 * half, n, rise, run, z: FRONT + n * run, sides: false });
  const B = BLOCK;
  for (const s of [-1, 1]) {
    const x = (s * (B.x0 + B.x1)) / 2, w = B.x1 - B.x0, d = B.z1 - B.z0, z = (B.z0 + B.z1) / 2;
    g.mat(M.redGranite);
    g.box({ w, h: B.top - 0.16 + 0.4, d, x, y: -0.4, z, open: 'b' });
    g.box({ w: w + 0.12, h: 0.16, d: d + 0.12, x, y: B.top - 0.16, z, open: '' });
    if (g.far) continue;
    if (g.near) g.box({ w: w + 0.1, h: 0.6, d: d + 0.1, x, y: -0.4, z, open: 'kb' });
    g.push().at(s * LANTERN.x, B.top, LANTERN.z);
    lantern(g, k, M);
    g.pop();
  }
}

/** Head of a lantern, foot at 0: six panes that widen upwards under a crown of leaves. */
function lampHead(g, k, M) {
  g.mat(M.lantern).lathe({ profile: [[0.06, -0.12], [0.16, -0.05], [0.2, 0], [0.2, 0.05], [0, 0.05]], segments: g.seg(8, 5) });
  g.mat({ ...k.M.lamp, aux: g.litAux(1) }).lathe({ profile: [[0.17, 0.05], [0.27, 0.62]], sides: 6 });
  g.mat(M.lantern).lathe({ profile: [[0.33, 0.62], [0.33, 0.7], [0.24, 0.82], [0.1, 0.92], [0.07, 1.02], [0.1, 1.07], [0, 1.18]], sides: 6 });
  if (!g.near) return;
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3, [s, c] = [Math.sin(a), Math.cos(a)];
    g.tube({ path: [[s * 0.2, 0.03, c * 0.2], [s * 0.315, 0.64, c * 0.315]], r: 0.016, segments: 4 });
    g.box({ w: 0.09, h: 0.15, d: 0.05, x: s * 0.31, y: 0.68, z: c * 0.31 });
  }
}

/** The tall cast-iron lantern of the entrance. */
function lantern(g, k, M) {
  const top = LANTERN.h - 1.35;
  g.mat(M.lantern);
  if (!g.near) {
    g.lathe({ profile: [[0.42, 0], [0.32, 0.45], [0.12, 0.85], [0.08, top]], sides: 4 });
    g.mat({ ...k.M.lamp, aux: g.litAux(1) }).lathe({ profile: [[0.2, top + 0.1], [0.3, top + 0.74]], sides: 4 });
    g.mat(M.lantern).lathe({ profile: [[0.36, top + 0.74], [0.1, top + 1.05], [0, top + 1.35]], sides: 4 });
    return;
  }
  g.lathe({ profile: [[0.42, 0], [0.42, 0.1], [0.32, 0.16], [0.3, 0.42], [0.34, 0.48], [0.2, 0.62], [0.12, 0.8], [0.16, 0.92], [0.1, 1.05]], segments: g.seg(10, 6), crease: 40 });
  g.lathe({ profile: [[0.1, 1.05], [0.075, top - 0.45], [0.13, top - 0.4], [0.13, top - 0.33], [0.07, top - 0.26], [0.06, top]], segments: g.seg(9, 5) });
  if (g.near) for (let i = 0; i < 4; i++) { g.push().rotY(45 + i * 90); g.tube({ path: [[0, 0.5, 0.26], [0, 0.72, 0.34], [0, 0.95, 0.2], [0, 1.1, 0.11]], r: 0.032, segments: 4 }); g.pop(); }
  g.push().at(0, top + 0.05, 0).scale(1.12); lampHead(g, k, M); g.pop();
}

/** One carriage ramp (`s` = side): paved strip, the granite parapets along both edges with their round ends. */
function ramp(g, M, s) {
  const flip = (a, b, c, d) => (s > 0 ? g.quad(a, b, c, d) : g.quad(d, c, b, a));
  g.mat(M.paving);
  const m = g.far ? [RAMP[0], RAMP[2], RAMP[6]] : RAMP;
  for (let i = 0; i + 1 < m.length; i++) {
    const [a, b] = [m[i], m[i + 1]];
    flip([s * a[2], a[4], a[3]], [s * b[2], b[4], b[3]], [s * b[0], b[4], b[1]], [s * a[0], a[4], a[1]]);
  }
  g.mat(M.redGranite);
  for (const [out, from, to] of [[true, 0, 4], [false, 0, 6]]) {
    // the parapet stands just outside the edge; its top follows the slope half a metre above it
    const pts = RAMP.slice(from, to + 1).map((r) => (out ? [r[2], r[3], r[4]] : [r[0], r[1], r[4]]));
    const n = pts.length, dir = out ? 1 : -1, t = 0.56;
    const off = pts.map((p, i) => {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      return [p[0] - ((b[1] - a[1]) / l) * dir * t, p[1] + ((b[0] - a[0]) / l) * dir * t];
    });
    const up = (i) => KERB[0] + ((KERB[1] - KERB[0]) * i) / (n - 1);
    for (let i = 0; i + 1 < n; i++) {
      const A = [s * pts[i][0], pts[i][1]], B = [s * pts[i + 1][0], pts[i + 1][1]], C = [s * off[i + 1][0], off[i + 1][1]], D = [s * off[i][0], off[i][1]];
      const [y0, y1] = [up(i), up(i + 1)], f = (a, b, c, d) => (dir * s > 0 ? g.quad(a, b, c, d) : g.quad(d, c, b, a));
      f([D[0], -0.4, D[1]], [C[0], -0.4, C[1]], [C[0], y1, C[1]], [D[0], y0, D[1]]); // outside
      f([B[0], -0.4, B[1]], [A[0], -0.4, A[1]], [A[0], y0, A[1]], [B[0], y1, B[1]]); // towards the drive
      f([D[0], y0, D[1]], [C[0], y1, C[1]], [B[0], y1, B[1]], [A[0], y0, A[1]]);
    }
    const e = [(pts[n - 1][0] + off[n - 1][0]) / 2, (pts[n - 1][1] + off[n - 1][1]) / 2];
    if (g.mid) g.lathe({ profile: [[0.5, -0.4], [0.5, 0.88], [0, 1.06]], segments: 6, x: s * e[0], z: e[1], crease: 40 });
    else g.lathe({ profile: [[0.5, -0.4], [0.5, 0.84], [0.44, 0.97], [0.26, 1.04], [0, 1.06]], segments: g.seg(14, 7, 5), x: s * e[0], z: e[1], crease: 40 });
  }
}

/** Under the vaults it is dark by day: the front looks north, and without the sun the arches would be as pale as the piers. */
export function porchShade(g) {
  for (let i = 0; i < g.nv; i++) {
    const x = g.pos[i * 3], y = g.pos[i * 3 + 1], z = g.pos[i * 3 + 2];
    if (y < Y.floor - 0.1 || y > TOP + 0.02 || z < -0.7 || z > FRONT - DEEP + 0.05 || Math.abs(x) > PORCH - 0.7) continue;
    g.col[i * 4 + 3] = Math.round(g.col[i * 4 + 3] * (0.36 + (0.3 * Math.max(0, z)) / (FRONT - DEEP)));
  }
}

/** Walls and floors of the porch for the walker. */
export function porchCollision(c) {
  const f = Y.floor, P = PORCH;
  c.floor([[-P, 0], [P, 0], [P, FRONT + 0.08], [-P, FRONT + 0.08]], f);
  c.floor([[-P, 0], [P, 0], [P, FRONT], [-P, FRONT]], Y.balcony);
  c.ring([[-P, 0], [P, 0], [P, FRONT], [-P, FRONT]], TOP - 0.4, Y.balcony + 1.3);
  for (const x of PIERS) { const e = Math.abs(x) > 9, w = BAY - OPEN; c.box({ x: e ? Math.sign(x) * (P - 0.77) : x, z: FRONT - DEEP / 2, w: e ? 1.54 : w, d: DEEP, y0: -0.4, y1: TOP, top: false }); }
  for (const s of [-1, 1]) {
    for (const [z, d] of [[0.55, 1.1], [4.95, 1.1]]) c.box({ x: s * (P - 0.4), z, w: 0.8, d, y0: -0.4, y1: TOP, top: false });
    const B = BLOCK, x = (s * (B.x0 + B.x1)) / 2;
    c.box({ x, z: (B.z0 + B.z1) / 2, w: B.x1 - B.x0, d: B.z1 - B.z0, y0: -0.4, y1: B.top });
    c.cylinder({ x: s * LANTERN.x, z: LANTERN.z, r: 0.42, n: 6, y0: B.top, y1: B.top + 4.4, top: false });
    // under the floor of the porch nobody walks in from the lawn
    c.wall(...(s < 0 ? [[-P, 0], [-P, 0.75]] : [[P, 0.75], [P, 0]]), -0.4, f);
    for (let i = 0; i + 1 < RAMP.length; i++) {
      const [a, b] = [RAMP[i], RAMP[i + 1]];
      c.ramp([s * a[2], a[4], a[3]], [s * b[2], b[4], b[3]], [s * b[0], b[4], b[1]], [s * a[0], a[4], a[1]]);
      // the parapets block from both sides
      for (const [u, v, last] of [[2, 3, 4], [0, 1, 6]]) if (i < last) {
        const p = [s * a[u], a[v]], q = [s * b[u], b[v]], top = KERB[0] + ((KERB[1] - KERB[0]) * i) / last;
        c.wall(p, q, -0.4, top).wall(q, p, -0.4, top);
      }
    }
  }
  const { half, n, run } = STEPS;
  for (let i = 1; i < n; i++) { const z = FRONT + (n - i) * run; c.floor([[-half, FRONT], [half, FRONT], [half, z], [-half, z]], (Y.floor * i) / n); }
}
export { FRONT as PORCH_FRONT };
