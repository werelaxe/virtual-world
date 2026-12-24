/**
 * Fountain House: everything over the eaves: the hipped roofs, the attic storey ("mezzanine") with the round pediment and
 * the arms of the counts Sheremetev, the pediments of the side parts and of the wings, lucarnes, chimneys, the mast. Pure, worker-safe.
 */
import { onRun } from '../../../../world/landmark/ext/south-west/common.js';
import { upTri } from '../../../../world/landmark/ext/nevsky/roof.js';
import { gable } from '../../../../world/landmark/ext/small-churches/common.js';
import { casement } from './fronts.js';
import { FRONTS, BODIES, Y, STEP, PITCH } from './plan.js';
import { arms, gableRelief, shield, leaf } from './ornament.js';

const OVER = 0.5; // how far the metal comes out over the walls
export const upQuad = (g, a, b, c, d) => {
  upTri(g, a, b, c);
  upTri(g, a, c, d);
};
/** Push the corners of a ring out from its middle by `d` along both sides. */
export function grow(k, ring, d) {
  return k.offsetPath(ring, true, d);
}

/** A hipped roof over four corners (front left, front right, back right, back left); the ridge lies `hip` in from both ends. */
export function hip4(g, k, ring, y, ridge, hip, over = OVER) {
  const [a, b, c, d] = grow(k, ring, over), m = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
  const l = m(a, d), r = m(b, c), L = Math.hypot(r[0] - l[0], r[1] - l[1]), t = Math.min(0.499, (hip + over) / L);
  const at = (s) => [l[0] + (r[0] - l[0]) * s, ridge, l[1] + (r[1] - l[1]) * s], p = at(t), q = at(1 - t), e = ([x, z]) => [x, y, z];
  upQuad(g, e(a), e(b), q, p);
  upQuad(g, e(c), e(d), p, q);
  upTri(g, e(b), e(c), q);
  upTri(g, e(d), e(a), p);
  if (g.near) {
    g.push();
    for (const [s, f] of [[p, q], [p, e(a)], [p, e(d)], [q, e(b)], [q, e(c)]]) g.capsule(s, f, 0.06, 0.06, { segments: 4, rings: 1 });
    g.pop();
  }
  return { l: p, r: q };
}

const arcPts = (half, rise, n) => {
  const R = (half * half + rise * rise) / (2 * rise), t = Math.asin(Math.min(1, half / R)), T = rise > half ? Math.PI - t : t;
  return Array.from({ length: n + 1 }, (_, i, a = -T + (2 * T * i) / n) => [R * Math.sin(a), R * Math.cos(a) - (R - rise)]);
};

/** A round pediment on the plane z = 0, foot at y = 0: field, moulding, the vault of metal running `depth` back. */
export function arcPediment(g, M, { half, rise, depth, proj = 0.42, m = 0.34, relief }) {
  const pts = arcPts(half, rise, g.seg(18, 8, 4)), n = pts.length;
  g.mat(M.wall).face([...pts.map(([x, y]) => [x, y, 0])].reverse());
  if (g.far) {
    g.mat(M.trim);
    for (let i = 0; i + 1 < n; i++) g.quad([pts[i][0], pts[i][1] - 0.1, 0.3], [pts[i + 1][0], pts[i + 1][1] - 0.1, 0.3], [pts[i + 1][0], pts[i + 1][1] + m, 0.3], [pts[i][0], pts[i][1] + m, 0.3]);
  } else {
    g.mat(M.trim).sweepV({
      path: pts, z: 0,
      profile: g.near ? [[0, -0.12], [0.08, -0.1], [0.12, 0], [proj * 0.6, 0.06], [proj * 0.7, m * 0.45], [proj * 0.95, m * 0.62], [proj, m], [0, m + 0.02]] : [[0, -0.1], [proj * 0.7, 0.05], [proj, m], [0, m]],
    });
  }
  g.mat(M.metal);
  const out = arcPts(half + m * 0.7, rise + m, n - 1).map(([x, y]) => [x, y + 0.03]);
  for (let i = 0; i + 1 < n; i++) upQuad(g, [...out[i], proj + 0.03], [...out[i + 1], proj + 0.03], [...out[i + 1], -depth], [...out[i], -depth]);
  if (relief && !g.far) {
    g.mat(M.stucco).push().at(0, 0, 0.01);
    relief(g);
    g.pop();
  }
}

/** The attic storey over the middle: five windows between hanging fruit, its own cornice, the round pediment with the arms. */
function attic(g, k, M) {
  const half = 6.62, z = STEP - 0.05, slope = (Y.ridge - Y.eave) / 10.1;
  const back = (y) => -(y - Y.eave) / slope + OVER - 0.25;
  const y0 = Y.eave - 0.05, zb = back(Y.atticTop);
  g.push().at(0, 0, z);
  g.mat(g.far ? M.plain : M.wall);
  const W = { w: 1.14, y: 12.3, h: 1.24, head: 'segment', rise: 0.09 };
  const xs = [-2, -1, 0, 1, 2].map((i) => i * PITCH);
  if (g.far) g.quad([-half, y0, 0], [half, y0, 0], [half, Y.atticTop, 0], [-half, Y.atticTop, 0], [[0, 0], [5, 0], [5, 1], [0, 1]]);
  else g.wallOpenings({ x0: -half, y0, w: 2 * half, h: Y.atticTop - y0, holes: g.near ? xs.map((x) => ({ ...W, x })) : [] });
  g.mat(M.wall);
  for (const s of [-1, 1]) {
    const x = s * half, p = [[x, y0, 0], [x, y0, back(y0) - z - 0.3], [x, Y.atticTop, zb - z - 0.3], [x, Y.atticTop, 0]];
    g.face(s > 0 ? p : p.reverse());
  }
  if (!g.far) {
    const win = g.part((p) => casement(p.mat(M.trim), { ...W, frameMat: M.frame, trimMat: M.trim, reveal: 0.2, frame: 0.07, sill: false, lit: 0.25, surround: { type: 'architrave', w: 0.16, proj: 0.08 } }));
    const drop = g.part((p) => {
      p.mat(M.trim).box({ w: 0.52, h: Y.attic - 12.12, d: 0.08, y: 12.12, z: 0.04, open: 'k' });
      if (!p.near) return;
      p.mat(M.stucco);
      for (let i = 0; i < 6; i++) p.push().at((i % 2 ? 0.05 : -0.05) * (i < 5 ? 1 : 0), 13.75 - i * 0.2, 0.1).scale(1, 1, 0.7).ball({ r: 0.13 - Math.abs(i - 2) * 0.012, segments: 6, rings: 4 }).pop();
      for (const a of [40, 90, 140]) leaf(p, 0, 13.85, 0.26, a, 0, 0.12, 0.12, 2);
    });
    for (const x of xs) g.put(win, x, 0, 0);
    for (let i = -3; i <= 3; i++) if (Math.abs(i) < 3) g.put(drop, (i + (i < 0 ? 0.5 : i > 0 ? -0.5 : 9)) * PITCH, 0, 0);
    for (const x of [-6.25, 6.25]) g.put(drop, x, 0, 0);
    g.mat(M.trim).sweep({ path: [[-half, 0], [half, 0]], y: 12.02, profile: [[0, 0], [0.1, 0.02], [0.1, 0.1], [0, 0.14]] });
  }
  const line = [[-half, zb - z], [-half, 0], [half, 0], [half, zb - z]];
  g.mat(M.trim).sweep({ path: line, y: Y.attic, caps: false, profile: g.near ? [[0, 0], [0.06, 0.03], [0.1, 0.14], [0.26, 0.2], [0.3, 0.32], [0.36, 0.4], [0.38, 0.5], [0, 0.52]] : [[0, 0], [0.12, 0.16], [0.38, 0.4], [0.38, 0.5], [0, 0.52]] });
  g.mat(M.metal);
  for (const s of [-1, 1]) upQuad(g, [s * 3.6, Y.atticTop + 0.16, 0.42], [s * (half + 0.4), Y.atticTop + 0.02, 0.42], [s * (half + 0.4), Y.atticTop + 0.02, zb - z - 0.4], [s * 3.6, Y.atticTop + 0.16, zb - z - 0.9]);
  g.at(0, Y.atticTop, 0);
  arcPediment(g, M, { half: 4.0, rise: 1.7, depth: 9.9, relief: (q) => arms(q, 3.6) });
  g.pop();
}

/** An arched lucarne; the origin is the foot of its front on the slope, the slope rises behind it at `s`. */
function lucarne(g, M, s) {
  const w = 1.0, h = 1.05, r = w / 2, back = (y) => -y / s;
  const n = g.seg(8, 4, 2), top = Array.from({ length: n + 1 }, (_, i, a = Math.PI * (1 - i / n)) => [r * Math.cos(a), h + r * Math.sin(a)]);
  g.mat(M.metal).face([[-r, -0.15, 0], [r, -0.15, 0], ...top.slice().reverse().map(([x, y]) => [x, y, 0])]);
  for (const q of [-1, 1]) {
    const p = [[q * r, -0.15, 0], [q * r, -0.15, back(-0.15)], [q * r, h, back(h) - 0.1], [q * r, h, 0]];
    g.face(q > 0 ? p : p.reverse());
  }
  const o = top.map(([x, y]) => [x * 1.14, h + (y - h) * 1.14]);
  for (let i = 0; i < n; i++) upQuad(g, [...o[i], 0.12], [...o[i + 1], 0.12], [...o[i + 1], back(o[i + 1][1]) - 0.1], [...o[i], back(o[i][1]) - 0.1]);
  if (g.far) return;
  g.mat(M.dark).pane({ x: 0, y: 0.12, w: 0.66, h: 1.2, z: 0.015, head: 'round', bars: [2, 2], frame: [0.8, 0.78, 0.7], drawn: 1 });
}

function chimneys(g, k, M) {
  // read off the photograph across the river, brought back to the ridge they stand on
  const list = [
    [-17.4, -9.6, 0.9, 0.7, 17.7], [-16, -9.8, 1.1, 0.7, 17.7], [-14.2, -9.5, 0.9, 0.7, 17.7], [-12.1, -9.7, 0.9, 0.7, 17.7], [-7.6, -9.4, 1.1, 0.8, 18.0],
    [-4.2, -10.6, 0.7, 0.9, 18.6], [-2.5, -10.8, 0.9, 0.7, 18.7], [2.4, -10.8, 1.0, 0.7, 18.6], [3.7, -10.6, 0.7, 0.9, 19.4], [5, -10.4, 0.9, 0.7, 18.7],
    [10.2, -9.7, 0.7, 0.9, 18.0], [14.8, -9.7, 1.0, 0.8, 17.6], [18.6, -9.8, 0.9, 0.7, 16.6],
    [-37, -24.6, 1.1, 0.8, 17.7], [-32.6, -25, 0.7, 0.9, 17.2], [31, -23.6, 0.8, 0.8, 17.4], [35.2, -23.6, 1.1, 0.8, 17.6],
  ];
  for (const [x, z, w, d, top] of list) {
    const y = Y.ridge - 3.2;
    g.mat(M.chimney).box({ w, h: top - y, d, x, y, z, open: 'b' });
    if (g.far) continue;
    g.mat(M.trim).box({ w: w + 0.16, h: 0.14, d: d + 0.16, x, y: top - 0.32, z });
    if (!g.near) continue;
    g.mat(M.metal);
    const n = Math.max(2, Math.round(Math.max(w, d) / 0.45));
    for (let i = 0; i < n; i++) {
      const t = ((i + 0.5) / n - 0.5) * (Math.max(w, d) - 0.2);
      g.cyl({ r: 0.1, h: 0.32, x: x + (w > d ? t : 0), y: top - 0.02, z: z + (w > d ? 0 : t), segments: 6 });
    }
  }
}

export function crown(g, k, M) {
  for (const id of ['main', 'north', 'south']) {
    const b = BODIES[id];
    g.mat(M.roof);
    hip4(g, k, b.ring, Y.eave, Y.ridge, b.hip);
    if (!g.far) g.mat(M.dark).face(b.ring.map(([x, z]) => [x, Y.eave - 0.1, z]).reverse());
  }
  attic(g, k, M);
  for (const F of FRONTS) {
    onRun(g, F.a, F.b, () => {
      for (const [x, half] of F.gables || []) {
        gable(g, { w: 2 * half - 0.84, x, y: Y.eave, z: STEP, rise: 1.62, depth: 4.4, mat: M.trim, tympanumMat: M.wall, roofMat: M.metal, cornice: { h: 0.4, proj: 0.42 } });
        if (!g.far) {
          g.mat(M.stucco).push().at(x, Y.eave, STEP + 0.02);
          gableRelief(g, 0.92);
          g.pop();
        }
      }
      for (const [x, half] of F.arcs || []) {
        g.push().at(x, Y.eave, STEP);
        arcPediment(g, M, { half, rise: 1.2, depth: 3.6, m: 0.3, relief: (q) => {
          shield(q.push().at(0, 0.03, 0), 1.2, 1.05);
          q.pop();
          if (q.near) for (const s of [-1, 1]) for (let i = 0; i < 4; i++) leaf(q, s * (0.55 + i * 0.36), 0.12, 0.44 - i * 0.05, s < 0 ? 145 : 35, s * 40, 0.15, 0.09, 3);
        } });
        g.pop();
      }
    });
  }
  // lucarnes: two on the right half of the front, one on each wing
  const s = (Y.ridge - Y.eave) / 10.1;
  for (const [x, z0, up] of [[8.9, 0, 1.15], [12.4, 0, 1.15], [-8.9, 0, 1.15], [-37.2, -13.4, 1.5], [37.2, -13.4, 1.5]]) {
    g.push().at(x, Y.eave + up, z0 + OVER - up / s);
    lucarne(g, M, s);
    g.pop();
  }
  chimneys(g, k, M);
  // the mast on the ridge behind the arch
  g.mat(M.iron).cyl({ r: 0.05, r2: 0.03, h: 5.2, x: 0, y: Y.ridge - 0.2, z: -9.9, segments: g.seg(6, 4, 3) });
  if (g.near) {
    g.ball({ r: 0.1, x: 0, y: Y.ridge + 5.05, z: -9.9, segments: 8, rings: 5 });
    g.box({ w: 0.9, h: 0.22, d: 0.02, x: 0.45, y: Y.ridge + 4.3, z: -9.9 });
  }
}
