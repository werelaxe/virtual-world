/**
 * Hotel Astoria: the parapet, the mansard with its dormers, the upper roof, the walls behind and the letters on the roof.
 * Pure, worker-safe.
 */
import { onRun } from '../../../../world/landmark/ext/south-west/common.js';
import { upTri } from '../../../../world/landmark/ext/nevsky/roof.js';
import { TRANSOM } from '../../../../world/landmark/glazing.js';
import { N, W, E, S, Y, WEST, SOUTH, ROOF, BACK, COURT, rail, local } from './plan.js';
import { baluster } from './ornament.js';

const dist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);

/** The skin of the roof between two rails: seams run up the slope. */
function skin(g, [d0, y0], [d1, y1]) {
  const a = rail(d0), b = rail(d1);
  let u = 0;
  for (let i = 0; i < 3; i++) {
    const [p, q, r, s] = [a[i], a[i + 1], b[i + 1], b[i]];
    const l = dist(p, q);
    if (l < 0.02 && dist(r, s) < 0.02) continue;
    const ux = l > 0.02 ? (q[0] - p[0]) / l : 0, uz = l > 0.02 ? (q[1] - p[1]) / l : 0;
    const uv = (t) => [u + (t[0] - p[0]) * ux + (t[1] - p[1]) * uz, 0];
    const pts = [[p[0], y0, p[1]], [q[0], y0, q[1]], [r[0], y1, r[1]], [s[0], y1, s[1]]], uvs = [uv(p), uv(q), uv(r), uv(s)];
    // (the rails run left to right seen from the street, the slope goes up and back: counter-clockwise from outside)
    if (dist(r, s) < 0.02) g.face(pts.slice(0, 3), { uv: uvs.slice(0, 3) });
    else if (l < 0.02) g.face([pts[0], pts[2], pts[3]], { uv: [uvs[0], uvs[2], uvs[3]] });
    else g.quad(...pts, uvs);
    u += l;
  }
}

const run = (g, prof) => {
  for (let i = 0; i + 1 < prof.length; i++) skin(g, prof[i], prof[i + 1]);
};
/** The height of the roof `d` metres in from the front. */
export function roofY(d) {
  const all = [...ROOF.steep, ...ROOF.walk.slice(1), [3.96, 27.4], ...ROOF.upper.slice(1), ...ROOF.back.slice(1)];
  for (let i = 0; i + 1 < all.length; i++) if (d >= all[i][0] && d <= all[i + 1][0]) return all[i][1] + ((all[i + 1][1] - all[i][1]) * (d - all[i][0])) / (all[i + 1][0] - all[i][0] || 1);
  return d < all[0][0] ? all[0][1] : all[all.length - 1][1];
}

/** A dormer of the mansard: its front stands `0.95` in from the wall; origin on the wall plane at the axis. */
function dormer(g, M) {
  const z = -0.92, w = 1.42, y0 = 23.1, y1 = 25.5;
  if (g.near) {
    g.push().mat(M.metal).at(0, 0, z);
    g.wallOpenings({ x0: -w / 2, y0, w, h: y1 - y0, holes: [{ x: 0, y: 23.45, w: 1.0, h: 1.78 }] });
    g.window({ x: 0, y: 23.45, w: 1.0, h: 1.78, reveal: 0.12, frame: 0.07, bars: [2, 1], frameMat: M.frame, lit: 0.4, glass: 'room', sill: false, surround: { type: 'band', w: 0.13, proj: 0.04 } });
    g.mat(M.frame).box({ w: 1.0, h: 0.07, d: 0.05, x: 0, y: 24.68, z: -0.08, open: 'klr' });
    g.pop();
  } else {
    g.push().mat(M.metal).at(0, 0, z);
    g.quad([-w / 2, y0, 0], [w / 2, y0, 0], [w / 2, y1, 0], [-w / 2, y1, 0]);
    g.window({ x: 0, y: 23.45, w: 1.0, h: 1.78, bars: [2, TRANSOM], frameMat: M.frame, lit: 0.4, glass: 'room', sill: false });
    g.pop();
  }
  g.mat(M.metal);
  const back = -1.86, yb = 26.5;
  for (const s of [-1, 1]) {
    const x = (s * w) / 2, pts = [[x, y0, z], [x, y1, z], [x, yb, back], [x, y0, back]];
    g.face(s > 0 ? [pts[0], pts[3], pts[2], pts[1]] : pts);
  }
  const e = w / 2 + 0.09;
  g.box({ w: 2 * e, h: 0.14, d: 0.2, x: 0, y: y1 - 0.06, z: z + 0.06, open: 'k' });
  g.quad([-e, y1 + 0.08, z + 0.16], [e, y1 + 0.08, z + 0.16], [e, yb + 0.1, back], [-e, yb + 0.1, back]);
  for (const s of [-1, 1]) {
    const t = [[s * e, y1 + 0.08, z + 0.16], [s * e, yb + 0.1, back], [s * e, y1 - 0.02, z + 0.1]];
    g.face(s > 0 ? [t[0], t[2], t[1]] : [t[0], t[1], t[2]]);
  }
}

/** A half-round lucarne of the upper slope, its sill at the origin. */
function lucarne(g, M) {
  g.push().mat(M.metal);
  const w = 0.5, pts = [[-w, 0], [w, 0], [w, 0.4], [w * 0.6, 0.72], [-w * 0.6, 0.72], [-w, 0.4]];
  g.extrude({ pts, z0: -2.0, z1: 0, back: false });
  g.mat(M.iron).face([[-0.36, 0.1, 0.012], [0.36, 0.1, 0.012], [0.36, 0.38, 0.012], [0.2, 0.6, 0.012], [-0.2, 0.6, 0.012], [-0.36, 0.38, 0.012]]);
  g.pop();
}

/** The parapet: balusters between piers; `solid`: the stretches (from, to) of the run that are blocks. */
function parapet(g, M, len, posts, w, at = null) {
  const y = Y.cornice2 + 0.05, h = Y.parapet - y, z = -0.2;
  at = at || [[-0.1, 0.45], ...posts.map((x) => [x - w / 2, x + w / 2]), [len - 0.45, len + 0.1]];
  g.mat(M.wall);
  for (const [a, b] of at) {
    g.box({ w: b - a, h, d: 0.36, x: (a + b) / 2, y, z, open: 'b' });
    g.box({ w: b - a + 0.06, h: 0.1, d: 0.44, x: (a + b) / 2, y: y + h - 0.08, z });
  }
  const part = g.near ? g.part((p) => baluster(p, h - 0.26, 0.08)) : null;
  for (let i = 0; i + 1 < at.length; i++) {
    const a = at[i][1], b = at[i + 1][0], l = b - a;
    if (l < 0.1) continue;
    g.mat(M.wall);
    g.box({ w: l, h: 0.12, d: 0.26, x: (a + b) / 2, y, z, open: 'blr' });
    g.box({ w: l, h: 0.14, d: 0.32, x: (a + b) / 2, y: y + h - 0.14, z, open: 'lr' });
    if (part) {
      const n = Math.round(l / 0.27);
      for (let j = 0; j < n; j++) g.put(part, a + ((j + 0.5) * l) / n, y + 0.12, z);
    } else g.box({ w: l, h: h - 0.2, d: 0.05, x: (a + b) / 2, y: y + 0.08, z, open: 'tblr' });
  }
}

const midpoints = (axes, list) => list.map((i) => (axes[i - 1] + axes[i]) / 2);

export function roof(g, k, M) {
  g.mat(M.roof);
  if (g.far) {
    run(g, [[0.4, 23.0], [1.9, 26.65], [8.8, 29.7], [18.0, 25.4]]);
    // the dormers as they read across the river: a dark opening under a pale hood
    for (const [a, b, axes] of [[N, W, WEST.axes], [E, S, SOUTH.axes]]) onRun(g, a, b, () => {
      for (const x of axes) {
        g.mat(M.metal).box({ w: 1.42, h: 1.8, d: 1.0, x, y: 23.8, z: -1.35, open: 'kb' });
        g.mat({ ...k.M.glass, aux: g.litAux(0.4) }).quad([x - 0.5, 23.85, -0.82], [x + 0.5, 23.85, -0.82], [x + 0.5, 25.25, -0.82], [x - 0.5, 25.25, -0.82]);
      }
    });
  } else {
    run(g, ROOF.steep);
    run(g, ROOF.walk);
    run(g, [...ROOF.upper, ...ROOF.back.slice(1)]);
    g.mat(M.gap);
    // the shadow gap under the upper eave
    skin(g, [3.95, 26.94], [3.96, 27.42]);
    const a = WEST.axes, b = SOUTH.axes, d = g.part((p) => dormer(p, M)), l = g.part((p) => lucarne(p, M));
    const len = dist(W, E);
    onRun(g, N, W, (L) => {
      for (const x of a) g.put(d, x, 0, 0);
      parapet(g, M, L, midpoints(a, [1, 2, 3, 4, 5, 6, 12, 13]), 1.35);
      for (const i of [1.5, 3.5, 6, 8, 10, 12]) g.put(l, a[0] + (a[13] - a[0]) * (i / 13), roofY(5.2) - 0.02, -5.2);
      for (const x of [22.4, 43.2]) firewall(g, M, x);
      if (g.near) walkRail(g, M, L, 0, 1.4);
    });
    onRun(g, E, S, (L) => {
      for (const x of b) g.put(d, x, 0, 0);
      parapet(g, M, L, midpoints(b, [1, 2, 3, 4, 6, 7, 8, 9, 11, 12, 13]), 1.35);
      for (const i of [1.5, 3.5, 5.5, 8, 10, 12]) g.put(l, b[0] + (b[13] - b[0]) * (i / 13), roofY(5.2) - 0.02, -5.2);
      for (const x of [18.6, 40.2]) firewall(g, M, x);
      if (g.near) walkRail(g, M, L, 1.6, 0);
    });
    onRun(g, W, E, () => {
      for (const s of [-1, 1]) g.put(d, len / 2 + s * 2.05, 0, 0);
      parapet(g, M, len, null, 0, [[-0.1, 1.12], [3.08, len - 3.08], [len - 1.12, len + 0.1]]);
      if (g.near) walkRail(g, M, len, 2.1, 2.3);
    });
    chimneys(g, M);
  }
  signs(g, k, M);
  behind(g, k, M);
}

/** A fire wall across the roof, a third of a metre above the slope. */
function firewall(g, M, x) {
  const w = 0.42, up = 0.36;
  const prof = [[1.75, 26.3], [1.75, 26.65 + up], [3.9, 27.05 + up], [8.8, 29.7 + up], [17.4, 25.7 + up], [17.4, 25.2]];
  g.push().mat(M.metal).at(x, 0, 0).rotY(90);
  g.extrude({ pts: prof.slice().reverse(), z0: -w / 2, z1: w / 2 });
  g.pop();
}

/** The thin railing of the walk behind the mansard. */
function walkRail(g, M, len, cut0, cut1) {
  const z = -3.75, y = 26.93, h = 0.95, a = cut0 + (cut0 ? 0 : 0.3), b = len - cut1 - (cut1 ? 0 : 0.3), n = Math.round((b - a) / 2);
  g.push().mat(M.metal);
  for (const t of [h, h * 0.5]) g.box({ w: b - a, h: 0.03, d: 0.03, x: (a + b) / 2, y: y + t, z });
  for (let i = 0; i <= n; i++) g.box({ w: 0.035, h, d: 0.035, x: a + ((b - a) * i) / n, y, z, open: 'b' });
  g.pop();
}

function chimneys(g, M) {
  g.mat(M.court);
  for (const [a, b, x, d, w] of [[N, W, 12, 10.4, 2.2], [N, W, 33, 10.2, 1.6], [N, W, 47, 10.6, 2.4], [E, S, 16, 10.4, 2.2], [E, S, 38, 10.4, 1.8], [E, S, 49, 10.2, 1.4]]) {
    onRun(g, a, b, () => {
      g.box({ w, h: 2.6, d: 0.8, x, y: 28, z: -d, open: 'b' });
      g.box({ w: w + 0.16, h: 0.12, d: 0.96, x, y: 30.55, z: -d });
    });
  }
}

/** The white letters on their frames above the walk: «АСТОРИЯ» to both streets, «ГОСТИНИЦА» over the corner. */
function signs(g, k, M) {
  if (g.far) return;
  const put = (a, b, x, z, y, w, h, words) => onRun(g, a, b, () => {
    g.push().mat(M.metal);
    for (const t of [0.12, 0.88]) g.box({ w, h: 0.05, d: 0.05, x, y: y + h * t, z: z - 0.08 });
    if (g.near) {
      const n = Math.round(w / 1.4);
      for (let i = 0; i <= n; i++) {
        const px = x - w / 2 + (w * i) / n;
        g.box({ w: 0.05, h: y + h * 0.9 - roofY(-z) + 0.1, d: 0.05, x: px, y: roofY(-z) - 0.1, z: z - 0.08 });
        g.capsule([px, y + h * 0.8, z - 0.1], [px, roofY(-z + 1.3), z - 1.35], 0.022, 0.022, { segments: 4 });
      }
    }
    g.pop();
    g.text({ text: words, h, w, x, y, z, font: 'serif', bold: true, spacing: 0.12, mat: M.white });
  });
  const c = dist(W, E) / 2;
  put(N, W, WEST.len - 8.2, -4.3, 28.05, 10.4, 1.55, 'АСТОРИЯ');
  put(E, S, 8.4, -4.3, 28.05, 10.4, 1.55, 'АСТОРИЯ');
  put(W, E, c, -6.0, 29.15, 5.9, 0.82, 'ГОСТИНИЦА');
}

/** The party walls, the walls of the court and the low roof of the back range. */
function behind(g, k, M) {
  // the gable over the Angleterre and the one over Bolshaya Morskaya 37: the section of the roof
  const section = (side, ds) => ds.map((d) => { const p = rail(d)[side]; return [p[0], roofY(d) + 0.02, p[1]]; });
  g.mat(M.court);
  const nPts = section(0, [0.46, 0.92, 1.9, 3.95, 3.96, 8.8, 10.54]);
  const n1 = BACK[5];
  g.face([[n1[0], 0, n1[1]], [N[0], 0, N[1]], [N[0], 23.0, N[1]], ...nPts, [n1[0], roofY(10.55), n1[1]]], { concave: true });
  const wall = (a, b, y0, ya, yb = ya) => g.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], yb, b[1]], [a[0], ya, a[1]]);
  const yN = roofY(10.55), yM = roofY(13.4), q0 = rail(8.8)[0], q1 = rail(12.25)[0], q2 = rail(18.0)[0];
  wall(BACK[4], BACK[5], 0, yM, yN);
  wall(BACK[3], BACK[4], 0, yM);
  wall(q2, BACK[3], 22.5, roofY(17.99), yM);
  // the letters painted on it for whoever comes from the Nikolaevsky monument
  if (g.near) onRun(g, n1, N, (l) => {
    for (const [words, h, w, y] of [['ГОСТИНИЦА', 0.62, 5.2, 24.9], ['АСТОРИЯ', 0.62, 3.9, 23.8], ['ASTORIA', 0.95, 5.0, 22.3]]) g.text({ text: words, h, w, x: l - 5.6, y, z: 0.02, bold: true, spacing: 0.1, mat: k.mat(k.KIND.flat, '#E4DBC8') });
  });
  const s1 = rail(18.0)[3], sPts = section(3, [18.0, 12.25, 8.8, 3.96, 3.95, 1.9, 0.92, 0.46]);
  g.mat(M.court);
  g.face([[S[0], 0, S[1]], [s1[0], 0, s1[1]], ...sPts, [S[0], 23.0, S[1]]], { concave: true });
  // the back range: walls to the yard with painted windows, a hipped roof
  const eave = 23.2, ridge = 26.2;
  const a = s1, b = BACK[1], c = BACK[2], d = BACK[3];
  wall(a, b, 0, eave);
  g.withLod('far', () => {
    const st = (h) => ({ h, mat: M.court, window: { w: 1.4, h: h * 0.55, sill: h * 0.24 } });
    g.facade({ path: [b, c, d], y: 0, bay: 4.0, storeys: [st(4.2), st(3.6), st(3.9), st(3.6), st(3.7), st(4.2)], trimMat: M.court });
    g.facade({ path: COURT, closed: true, y: 0, bay: 4.0, storeys: [st(4.2), st(3.6), st(3.9), st(3.6), st(3.7), st(4.2)], trimMat: M.court });
  });
  g.mat(M.court);
  // the upper strip of the two street wings to the court and over the roof of the back range
  for (const [i, j] of [[0, 1], [3, 4], [4, 0]]) wall(COURT[i], COURT[j], 23.1, 25.4);
  const w17 = rail(17.4);
  wall(COURT[1], w17[0], 22.5, 25.4);
  wall(w17[3], COURT[3], 22.5, 25.4);
  g.mat(M.roof);
  const top = (p, y) => [p[0], y, p[1]], fan = [top(q0, 29.7), top(BACK[5], yN), top(BACK[4], yM), top(BACK[3], yM), top(q2, 25.4)];
  for (let i = 0; i + 1 < fan.length; i++) upTri(g, top(q1, roofY(12.25)), fan[i], fan[i + 1]);
  const R = [local(-353.8, -669.4), local(-365.6, -645.4), local(-386.5, -651.2)];
  const P = (p, y) => [p[0], y, p[1]];
  const slope = (chain) => {
    for (let i = 0; i < 2; i++) {
      upTri(g, P(chain[i], eave), P(chain[i + 1], eave), P(R[i + 1], ridge));
      upTri(g, P(chain[i], eave), P(R[i + 1], ridge), P(R[i], ridge));
    }
  };
  slope([a, [(b[0] + c[0]) / 2 + (c[0] - b[0]) / 2, (b[1] + c[1]) / 2 + (c[1] - b[1]) / 2], d]);
  upTri(g, P(a, eave), P(b, eave), P(c, eave));
  slope([COURT[3], COURT[2], COURT[1]]);
}
