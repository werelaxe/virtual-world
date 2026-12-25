/**
 * The three-aisled archways of the Tolstoy House (tolstoy-house.js): the limestone front that stands eight times (at both ends
 * of four passages) and the passage behind it, a great barrel vault between two low aisles behind open arcades. Pure, worker-safe.
 */
import { arcPts, arched, capital, console as scroll, lantern, lionCartouche, obelisk, ornamentStrip, ovalWindow } from './parts.js';

/**
 * The archway in metres, read off PastVu 2157597 (parallel to the wall, 45.4 pixels to the metre against the mapped width) [P]:
 * half width of the great arch, width of a pier, half width and springing of a small arch, foot of the great vault, half width.
 */
export const ARCH = { a: 2.6, pier: 1.25, b: 0.975, ys: 5.9, spring: 8.9, half: 7.05, depth: 0.7 };
/** Middle of a small arch from the axis; crown of the great one. */
export const SIDE = ARCH.a + ARCH.pier + ARCH.b, CROWN = ARCH.spring + ARCH.a;
const PIERS = [ARCH.a + ARCH.pier / 2, ARCH.half - ARCH.pier / 2];

/** The front of an archway: x = 0 its axis, z = 0 the wall. `date`: the year in the panel over the great arch. */
export function portal(g, m, { cartouche, date }) {
  const { a, pier, b, ys, spring, half } = ARCH, n = g.seg(8, 4), z1 = 0.3;
  for (const s of [-1, 1]) {
    // the wall of slabs with the small arch
    const arc = arcPts(SIDE, ys, b, b, 180, 0, n);
    const pts = [[a, 0], [SIDE - b, 0], ...arc, [SIDE + b, 0], [half, 0], [half, spring], [a, spring]].map((p) => [s * p[0], p[1]]);
    g.mat(m.slab);
    g.extrude({ pts, z0: 0, z1, back: false });
    for (const p of PIERS) {
      g.push().at(s * p, 0, z1);
      g.mat(m.slab);
      g.box({ w: pier - 0.06, h: 6.0, d: 0.12, y: 1.5, z: 0.06, open: 'kb' });
      g.mat(m.stone);
      g.box({ w: pier + 0.04, h: 1.42, d: 0.22, z: 0.11, open: 'kb' });
      g.box({ w: pier + 0.12, h: 0.14, d: 0.27, y: 1.42, z: 0.135, open: 'k' });
      g.push().at(0, 7.42, 0);
      capital(g, { w: pier - 0.06, d: 0.12 });
      g.pop();
      g.pop();
      // attic: a pedestal and the obelisk on it
      g.box({ w: pier, h: 0.62, d: 0.5, x: s * p, y: spring, z: 0.25, open: 'kb' });
      obelisk(g, s * p, spring + 0.62, 0.36);
    }
    // the moulding at the foot of the small arch
    if (g.near) for (const e of [-1, 1]) g.box({ w: 0.1, h: 0.2, d: z1 + 0.04, x: s * SIDE + e * (b + 0.02), y: ys - 0.2, z: (z1 + 0.04) / 2, open: 'k' });
    g.box({ w: half - a - 2 * pier + 0.1, h: 0.44, d: 0.3, x: s * SIDE, y: spring, z: 0.15, open: 'kb' });
    if (g.near) g.box({ w: 1.2, h: 0.2, d: 0.04, x: s * SIDE, y: spring + 0.12, z: 0.31, open: 'k' });
    // the cornice, breaking forward over the pilasters and turning into the archway
    const f = z1 + 0.12;
    const path = [[a, -ARCH.depth], [a, f], [a + pier, f], [a + pier, z1], [half - pier, z1], [half - pier, f], [half, f], [half, 0]];
    const prof = g.near ? [[0, 0], [0.05, 0], [0.05, 0.12], [0.16, 0.14], [0.16, 0.3], [0.36, 0.36], [0.36, 0.52], [0.42, 0.62], [0, 0.72]] : [[0, 0], [0.16, 0.2], [0.4, 0.4], [0.4, 0.6], [0, 0.7]];
    g.sweep({ path: s > 0 ? path : path.map((p) => [-p[0], p[1]]).reverse(), y: spring - 0.72, profile: prof, caps: false });
    if (g.near) for (let i = 0; i < 13; i++) g.box({ w: 0.12, h: 0.13, d: 0.12, x: s * (a + pier + 0.07 + i * 0.151), y: spring - 0.56, z: z1 + 0.2, open: 'k' });
    g.mat(m.trim);
    if (g.near) g.put(cartouche, s * SIDE, ys + b + 0.05, z1);
    else g.extrude({ pts: [[-0.8, 0], [0.8, 0], [0.5, 0.95], [-0.5, 0.95]].map((p) => [s * SIDE + p[0], ys + b + 0.2 + p[1]]), z0: z1, z1: z1 + 0.08, back: false });
    ovalWindow(g, { x: s * SIDE, y: 11.0, m });
  }
  // the great arch: its edge, the console, the panel with the year
  if (g.near) {
    g.mat(m.wall);
    const o = [...arcPts(0, spring, a + 0.16, a + 0.16, 0, 180, 16), ...arcPts(0, spring, a, a, 180, 0, 16)];
    for (let i = 0; i < 16; i++) g.extrude({ pts: [o[i], o[i + 1], o[33 - i - 1], o[33 - i]], z0: 0, z1: 0.05, back: false });
  }
  g.mat(m.trim);
  g.push().at(0, CROWN - 0.12, 0);
  scroll(g);
  g.pop();
  g.box({ w: 1.7, h: 0.5, d: 0.07, y: CROWN + 0.95, z: 0.035, open: 'k' });
  for (const s of [-1, 1]) {
    g.box({ w: 0.3, h: 0.62, d: 0.1, x: s * 1.0, y: CROWN + 0.87, z: 0.05, open: 'k' });
    g.extrude({ pts: [[1.15, 0.95], [1.95, 1.25], [1.95, 1.5], [1.15, 1.5]].map((p) => [s * p[0], CROWN + p[1]]), z0: 0, z1: 0.05, back: false });
  }
  g.box({ w: 4.1, h: 0.13, d: 0.16, y: CROWN + 1.52, z: 0.08, open: 'k' });
  if (date) g.text({ text: date, x: 0, y: CROWN + 1.06, z: 0.08, h: 0.28, w: 1.0, mat: m.ink });
  for (const s of [-1, 1]) ornamentStrip(g, { x: s * 1.45, y: CROWN + 1.7, h: 2.75, w: 0.62, m });
}

/** Where a point of a passage lies: `s` across (right seen from the end A), `t` 0..1 along. */
export function track(p) {
  return (s, t) => [p.A[0] + p.ua[0] * s + (p.B[0] - p.A[0] - (p.ub[0] + p.ua[0]) * s) * t, p.A[1] + p.ua[1] * s + (p.B[1] - p.A[1] - (p.ub[1] + p.ua[1]) * s) * t];
}

/** The piers of the arcades: `[t0, t1]` of every opening between the aisles. */
export function openings(p) {
  const D = Math.hypot(p.B[0] - p.A[0], p.B[1] - p.A[1]), w = ARCH.pier, n = Math.max(1, Math.round((D - w) / (w + 2.25))), o = (D - w * (n + 1)) / n;
  return Array.from({ length: n }, (_, i) => [(w + i * (w + o)) / D, (w + i * (w + o) + o) / D]);
}

/** The passage between two fronts: `p` = { A, ua, B, ub } middles and directions (left to right from outside) of its ends. */
export function tunnel(g, m, p) {
  const at = track(p), { a, pier, b, spring, half, depth } = ARCH, D = Math.hypot(p.B[0] - p.A[0], p.B[1] - p.A[1]);
  const low = 7.1, foot = -0.3, n = g.seg(14, 8), holes = openings(p), n2 = g.seg(6, 3);
  const P = (s, t, y) => { const q = at(s, t); return [q[0], y, q[1]]; };
  /** A quad whose face looks towards the point `to`. */
  const toward = (q, to) => {
    const u = q[1].map((v, i) => v - q[0][i]), v = q[2].map((c, i) => c - q[0][i]), w = to.map((c, i) => c - q[0][i]);
    const d = (u[1] * v[2] - u[2] * v[1]) * w[0] + (u[2] * v[0] - u[0] * v[2]) * w[1] + (u[0] * v[1] - u[1] * v[0]) * w[2];
    if (d >= 0) g.quad(...q);
    else g.quad(q[3], q[2], q[1], q[0]);
  };
  const face = (pts, hole, s, to) => {
    // pts and holes in (t, y) on the plane s; turned so that it looks to the side `to` of s
    const f = (r) => r.map((q) => P(s, q[0], q[1]));
    const flip = to < s;
    g.face(f(flip ? pts.slice().reverse() : pts), { concave: true, holes: hole.map((h) => f(flip ? h.slice().reverse() : h)) });
  };
  // the arch of an opening in (t, y)
  const arch = ([t0, t1], ys = 5.55) => {
    const c = (t0 + t1) / 2, r = (t1 - t0) / 2, h = r * D;
    return [[t0, foot], [t1, foot], ...arcPts(0, 0, 1, 1, 0, 180, n2).map((q) => [c + r * q[0], ys + h * q[1]])];
  };
  const outline = (hs, top) => {
    // a wall with openings down to the ground: one ring
    const r = [[0, foot]];
    for (const h of hs) r.push(...[h[0], ...h.slice(2).reverse(), h[1]]);
    r.push([1, foot], [1, top], [0, top]);
    return r;
  };
  const arcs = holes.map((h) => arch(h));
  g.flood(0.35);
  for (const s of [-1, 1]) {
    const inner = s * a, back = s * (a + pier), wall = s * half;
    g.mat(m.slab);
    g.ao(0.8);
    face(outline(arcs, spring), [], inner, 0);
    g.ao(0.62);
    face(outline(arcs, low), [], back, s * 9);
    for (const h of arcs) {
      const r = [h[0], ...h.slice(2).reverse(), h[1]], c = [(h[0][0] + h[1][0]) / 2, 3];
      for (let i = 0; i + 1 < r.length; i++) toward([P(inner, ...r[i]), P(back, ...r[i]), P(back, ...r[i + 1]), P(inner, ...r[i + 1])], P((inner + back) / 2, ...c));
    }
    // the aisle: brick over a stone foot, windows of the porter, a flat ceiling, the inside of both end arches
    const w = wall - s * pier; // the aisle ends where the outer pier of the front begins
    g.mat(m.stone);
    toward([P(w, 0, foot), P(w, 1, foot), P(w, 1, 1.5), P(w, 0, 1.5)], P(0, 0.5, 1));
    g.mat(m.brick);
    toward([P(w, 0, 1.5), P(w, 1, 1.5), P(w, 1, low), P(w, 0, low)], P(0, 0.5, 4));
    g.mat(m.vault);
    g.ao(0.5);
    toward([P(back, 0, low), P(w, 0, low), P(w, 1, low), P(back, 1, low)], P(s * SIDE, 0.5, 0));
    g.ao(0.7);
    g.mat(m.slab);
    for (const [t, e] of [[0, 1], [1, -1]]) {
      const t1 = t + (e * depth) / D, lo = s * SIDE - b, hi = s * SIDE + b, A = arcPts(s * SIDE, ARCH.ys, b, b, 180, 0, n2);
      const ring = [[lo, foot], ...A, [hi, foot]];
      for (let i = 0; i + 1 < ring.length; i++) toward([P(ring[i][0], t, ring[i][1]), P(ring[i + 1][0], t, ring[i + 1][1]), P(ring[i + 1][0], t1, ring[i + 1][1]), P(ring[i][0], t1, ring[i][1])], P(s * SIDE, t, 4));
      for (let i = 1; i + 2 < ring.length; i++) toward([P(ring[i][0], t1, ring[i][1]), P(ring[i + 1][0], t1, ring[i + 1][1]), P(ring[i + 1][0], t1, low), P(ring[i][0], t1, low)], P(s * SIDE, 0.5, 4));
    }
    // pilasters of the arcade, the cornice under the vault
    const dir = [p.B[0] - p.A[0], p.B[1] - p.A[1]], turn = (Math.atan2(-dir[1], dir[0]) * 180) / Math.PI;
    const stations = [0, ...holes.map((h, i) => (i + 1 < holes.length ? (h[1] + holes[i + 1][0]) / 2 : 1))];
    g.ao(0.85);
    for (const [i, t] of stations.entries()) {
      const end = i === 0 || i === stations.length - 1;
      const q = at(inner, end ? (i ? 1 - pier / 2 / D : pier / 2 / D) : t);
      g.push().at(q[0], 0, q[1]).rotY(s > 0 ? turn - 180 : turn);
      g.mat(m.slab);
      g.box({ w: 0.86, h: 7.42, d: 0.1, z: 0.05, open: 'kb' });
      g.mat(m.stone);
      g.box({ w: 1.0, h: 1.5, d: 0.17, z: 0.085, open: 'kb' });
      g.push().at(0, 7.42, 0);
      if (g.near) capital(g, { w: 0.86, d: 0.1 });
      else g.box({ w: 1, h: 0.72, d: 0.2, z: 0.1, open: 'k' });
      g.pop();
      g.pop();
    }
    const q0 = at(inner, 0), q1 = at(inner, 1), path = s > 0 ? [q1, q0] : [q0, q1];
    g.mat(m.stone);
    g.sweep({ path, y: spring - 0.62, profile: [[0, 0], [0.1, 0.1], [0.1, 0.24], [0.28, 0.34], [0.28, 0.56], [0, 0.62]], caps: false });
  }
  // the vault and its ribs
  const ring = arcPts(0, spring, a, a, 0, 180, n);
  g.mat(m.vault);
  g.ao(0.62);
  for (let i = 0; i < n; i++) toward([P(ring[i][0], 0, ring[i][1]), P(ring[i + 1][0], 0, ring[i + 1][1]), P(ring[i + 1][0], 1, ring[i + 1][1]), P(ring[i][0], 1, ring[i][1])], P(0, 0.5, spring));
  if (!g.near) return g.ao(1).flood(1);
  g.mat(m.wall);
  g.ao(0.72);
  const rib = arcPts(0, spring, a - 0.13, a - 0.13, 0, 180, n), mids = holes.slice(1).map((h, i) => (holes[i][1] + h[0]) / 2);
  for (const t of [0.42 / D, ...mids, 1 - 0.42 / D]) {
    const t0 = t - 0.4 / D, t1 = t + 0.4 / D;
    for (let i = 0; i < n; i++) {
      toward([P(rib[i][0], t0, rib[i][1]), P(rib[i + 1][0], t0, rib[i + 1][1]), P(rib[i + 1][0], t1, rib[i + 1][1]), P(rib[i][0], t1, rib[i][1])], P(0, t, spring));
      for (const [e, f] of [[t0, -1], [t1, 1]]) toward([P(rib[i][0], e, rib[i][1]), P(rib[i + 1][0], e, rib[i + 1][1]), P(ring[i + 1][0], e, ring[i + 1][1]), P(ring[i][0], e, ring[i][1])], P(0, e + f, spring));
    }
  }
  g.ao(1).flood(1);
}

/** The lanterns of a passage: a large one on a rod from the crown, a small one in the middle of each aisle. */
export function lanterns(g, m, p) {
  const at = track(p);
  for (const [s, y, top, size] of [[0, 9.9, CROWN, 1.35], [-SIDE, 6.0, 7.1, 0.8], [SIDE, 6.0, 7.1, 0.8]]) {
    const q = at(s, 0.5);
    g.push().at(q[0], y, q[1]);
    g.mat(m.iron);
    g.tube({ path: [[0, 0, 0], [0, top - y, 0]], r: 0.022, segments: 4 });
    lantern(g, m, size);
    g.pop();
  }
}

/** Two leaves of an iron gate, open, against the piers of the great arch at the end A of a passage. */
export function gates(g, m, p) {
  if (!g.near) return;
  const at = track(p), D = Math.hypot(p.B[0] - p.A[0], p.B[1] - p.A[1]);
  g.mat(m.iron);
  for (const s of [-1, 1]) {
    const q = (d, y, o = 0.2) => { const r = at(s * (ARCH.a - o - d * 0.05), (0.25 + d) / D); return [r[0], y, r[1]]; };
    for (const y of [0.18, 1.6, 2.5, 3.7]) g.tube({ path: [q(0, y), q(2.2, y)], r: 0.026, segments: 4 });
    for (let i = 0; i <= 11; i++) g.tube({ path: [q(i * 0.2, 0.12), q(i * 0.2, i % 11 ? 3.75 : 3.95)], r: i % 11 ? 0.014 : 0.032, segments: 4 });
    for (const [e, f] of [[0.4, 1.8], [1.8, 0.4]]) g.tube({ path: [q(e, 1.62), q(f, 2.48)], r: 0.014, segments: 3 });
  }
}

export { arched, lionCartouche };
