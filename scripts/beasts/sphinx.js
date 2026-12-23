/**
 * The sphinxes pressed in clay: the body of a lying lion (body.js), the face of human.js, and what each wears.
 *
 * - `empire*`: the four of Egyptian Bridge (P. Sokolov, 1826): a woman's bust, a plain hood that falls to the
 *   shoulders like a cape, and, gilded, a diadem with drops, a ribbed plume over the brow, two striped lappets.
 * - `pharaoh*`: the pair of Amenhotep III: the pleated nemes, the uraeus, the double crown, the stump of the beard.
 *
 * Measured on photographs, in units of `u` (the length from the rump to the paws is 1.87 u).
 */
import { TRUNK, LEGS, TAIL, CROWN } from '../../src/world/landmark/kit/beast/cat.js';
import { TAU, DEG, add, sub, madd, mv, norm, cross, mix, smooth, noise3 } from '../../src/world/landmark/kit/beast/mesh.js';

TRUNK.lieEmpire = {
  st: [
    [0.2, -0.8, 0.04, 0.04, 0.04], [0.23, -0.74, 0.15, 0.12, 0.14], [0.27, -0.6, 0.215, 0.16, 0.21], [0.285, -0.34, 0.195, 0.135, 0.21],
    [0.295, -0.08, 0.205, 0.14, 0.23], [0.325, 0.14, 0.222, 0.155, 0.26], [0.385, 0.3, 0.22, 0.16, 0.27], [0.475, 0.37, 0.195, 0.145, 0.2],
    [0.58, 0.37, 0.125, 0.12, 0.11], [0.7, 0.35, 0.086, 0.095, 0.085], [0.86, 0.33, 0.084, 0.095, 0.083],
  ],
  head: [0.5, 0.87], pitch: 0,
};
LEGS.lieEmpire = LEGS.lie;
TAIL.lieEmpire = TAIL.lie;
CROWN.lieEmpire = 1.05;

// The pair of Amenhotep III, measured: two photographs of the quay were fitted together through the corners of the slab
// (5.24 m long, 4.5 m to the top of the crown) and points that stand on both sides of the figure; the points agree within 3 px.
// The eyes stand at 0.71 u, the chin at 0.56, the corners of the head-cloth at (0.28, 0.54, 0.275), the ends of the
// lappets at (0.09 to 0.19, 0.28, 0.42), the hips at 0.41, the edge of the slab at 0.29.
TRUNK.liePharaoh = {
  st: [
    [0.2, -0.86, 0.04, 0.04, 0.04], [0.215, -0.8, 0.14, 0.1, 0.14], [0.235, -0.64, 0.165, 0.12, 0.2], [0.255, -0.35, 0.18, 0.14, 0.2],
    [0.275, -0.1, 0.195, 0.145, 0.22], [0.285, 0.06, 0.225, 0.17, 0.24], [0.325, 0.14, 0.235, 0.165, 0.23], [0.42, 0.19, 0.22, 0.14, 0.145],
    [0.5, 0.23, 0.15, 0.12, 0.115], [0.57, 0.25, 0.105, 0.1, 0.1], [0.7, 0.28, 0.11, 0.1, 0.1],
  ],
  head: [0.5, 0.87], pitch: 0,
};
LEGS.liePharaoh = {
  F: [[0.13, 0.38, 0.16], [0.18, 0.3, 0.34], [0.18, 0.115, 0.22], [0.17, 0.085, 0.56], [0.17, 0.08, 0.66]],
  H: [[0.145, 0.25, -0.65], [0.175, 0.18, -0.56], [0.195, 0.08, -0.74], [0.2, 0.065, -0.56]],
};
// (from behind round the corner of the slab and up over the left thigh to the hip)
TAIL.liePharaoh = [[0, 0.18, -0.82], [0.07, 0.08, -0.875], [0.17, 0.045, -0.885], [0.255, 0.05, -0.825], [0.29, 0.095, -0.74], [0.288, 0.175, -0.645], [0.255, 0.27, -0.565], [0.2, 0.34, -0.51], [0.165, 0.36, -0.485]];
CROWN.liePharaoh = 1.05;

const smooth01 = (t) => Math.max(0, Math.min(1, t));
const mixv = (a, b, t) => [0, 1, 2].map((i) => mix(a[i], b[i], t));

const P = (u) => (x, y, z) => [x * u, y * u, z * u];
const headAt = (H) => (x, y, z) => add(H.C, mv(H.R, [x * H.hs, y * H.hs, z * H.hs]));
/**
 * A flat ribbon laid on the skin: `pts` near the surface, `st` sections, `lift` metres off it. `more.bars`: that many
 * furrows across it, `more.barDeep` deep, so that raised stripes stay between them.
 */
function ribbon(C, pts, st, lift, more, u, on = C) {
  const q = pts.map((p) => on.onto(p, u));
  // even out what the small forms below do to the direction of the ribbon
  for (let k = 0; k < 2; k++) {
    const c = q.map((a) => ({ ...a }));
    for (let i = 1; i < q.length - 1; i++) {
      q[i] = { p: [0, 1, 2].map((e) => c[i].p[e] * 0.6 + (c[i - 1].p[e] + c[i + 1].p[e]) * 0.2), n: norm([0, 1, 2].map((e) => c[i].n[e] * 0.4 + (c[i - 1].n[e] + c[i + 1].n[e]) * 0.3)) };
    }
  }
  const X = q.map((a, i) => norm(cross(a.n, sub(q[Math.min(q.length - 1, i + 1)].p, q[Math.max(0, i - 1)].p))));
  return () => {
    C.chain(q.map((a) => madd(a.p, a.n, lift)), st, { x: X, n: 6, ...more });
    if (!more.bars) return;
    const len = [0];
    for (let i = 1; i < q.length; i++) len.push(len[i - 1] + Math.hypot(...sub(q[i].p, q[i - 1].p)));
    const all = len[len.length - 1], step = all / more.bars;
    for (let b = 0.5; b < more.bars; b++) {
      const d = b * step;
      let i = 0;
      while (i < q.length - 2 && len[i + 1] < d) i++;
      const t = (d - len[i]) / (len[i + 1] - len[i]);
      const p = mixv(q[i].p, q[i + 1].p, t), n = norm(mixv(q[i].n, q[i + 1].n, t)), x = norm(mixv(X[i], X[i + 1], t));
      let k = 0;
      while (k < st.length - 2 && st[k + 1][0] <= i + t) k++;
      const f = Math.max(0, Math.min(1, (i + t - st[k][0]) / (st[k + 1][0] - st[k][0])));
      const w = mix(st[k][1], st[k + 1][1], f) * 0.8, h = mix(st[k][2] ?? st[k][1], st[k + 1][2] ?? st[k + 1][1], f);
      const c = madd(p, n, lift + h * 0.7);
      C.dent(madd(c, x, -w), [w * 0.12, step * 0.2, 0.03 * u], -more.barDeep, { to: madd(c, x, w), ax: [x, norm(cross(n, x)), n] });
    }
  };
}

/** The iron part of the head-dress of Egyptian Bridge, and the breast. Called before the face is seen as a whole. */
export function empireDress(C, S, H) {
  const u = S.u, p = P(u), h = headAt(H);
  // the breast and the shoulders of a woman melt into the lion's chest
  for (const s of [-1, 1]) {
    C.ell(p(s * 0.1, 0.4, 0.535), [0.09 * u, 0.092 * u, 0.1 * u], { k: 0.03 * u });
    C.muscle(p(s * 0.03, 0.62, 0.45), p(s * 0.18, 0.57, 0.36), 0.03 * u, 0.03 * u, [0, 1, 0.4], { k: 0.05 * u });
  }
  C.dent(p(0, 0.57, 0.5), [0.022 * u, 0.03 * u, 0.04 * u], -0.018 * u, { to: p(0, 0.42, 0.56) });
  // the hood: the cap on the skull, then down behind the ears and out over the shoulders, its front edge standing off
  C.ell(h(0, 0.5, -0.32), [1.09 * H.hs, 1.1 * H.hs, 1.26 * H.hs], { ax: [mv(H.R, [1, 0, 0]), mv(H.R, [0, 1, 0]), mv(H.R, [0, 0, 1])], k: 0.004 * u });
  const back = [-1, 0, 0];
  // (flat in front beside the neck, which stands out of it; below, it melts into the shoulders)
  C.chain([p(0, 1.07, 0.26), p(0, 0.94, 0.24), p(0, 0.83, 0.235), p(0, 0.72, 0.24)], [[0, 0.156 * u, 0.13 * u, 0.06 * u], [1, 0.154 * u, 0.125 * u, 0.03 * u], [2, 0.162 * u, 0.135 * u, 0.035 * u], [3, 0.188 * u, 0.155 * u, 0.05 * u]], { x: back, n: 9, k: 0.03 * u, cap: 0.6 });
  C.chain([p(0, 0.78, 0.23), p(0, 0.68, 0.225), p(0, 0.55, 0.13), p(0, 0.4, -0.12)], [[0, 0.165 * u, 0.13 * u, 0.04 * u], [1, 0.2 * u, 0.15 * u, 0.09 * u], [2, 0.22 * u, 0.14 * u, 0.125 * u], [3, 0.15 * u, 0.04 * u, 0.07 * u]], { x: back, n: 9, k: 0.075 * u, cap: 0.6 });
  for (const s of [-1, 1]) C.ell(p(s * 0.17, 0.6, 0.29), [0.06 * u, 0.07 * u, 0.08 * u], { k: 0.07 * u });
  // the cloth of the hood: over the skull above the diadem, down behind the ears, out over the shoulders like a cape. It
  // lies on whatever is there; its front edge runs under the lappets, its hem over the upper arm
  const edge = [[0.4, 0.62], [0.54, 0.505], [0.64, 0.405], [0.74, 0.32], [0.83, 0.268], [0.92, 0.245], [1.0, 0.238], [1.2, 0.238]];
  const line = (Y) => {
    let i = 0;
    while (i < edge.length - 2 && edge[i + 1][0] < Y) i++;
    const [y0, z0] = edge[i], [y1, z1] = edge[i + 1];
    return z0 + (z1 - z0) * Math.max(0, Math.min(1, (Y - y0) / (y1 - y0)));
  };
  C.cloth(p(-0.5, 0.2, -0.3), p(0.5, 1.4, 0.75), 0.012 * u, (x, y, z) => {
    const Y = y / u, Z = z / u;
    const low = 0.31 + 1.5 * Math.max(0, Z - 0.2) ** 2 + 18 * Math.max(0, -0.03 - Z) ** 2;
    // (round edges, wider than the triangles of the baked levels: a sharp one comes out torn)
    const behind = smooth(-0.013, 0.013, line(Y) - Z), above = smooth(1.1, 1.13, Y - 0.09 * (Z - 0.24));
    return Math.max(behind, above) * smooth(-0.014, 0.012, Y - low) * smooth(-0.15, -0.115, Z);
  });
}

/** The gilded parts: `B.C` is the clay of the iron. */
export function empireGold(C, B) {
  const u = B.u, H = B.H, hs = H.hs, h = headAt(H), on = B.C, p = P(u);
  on.table = null;
  const run = [];
  // the diadem: from ear to ear over the forehead, higher in front
  const ring = (y, up, a1 = 104, n = 24) => Array.from({ length: n + 1 }, (_, i) => {
    const a = mix(-a1, a1, i / n) * DEG;
    return h(Math.sin(a) * 1.3, y + up * Math.max(0, Math.cos(a)) ** 3, -0.2 + Math.cos(a) * 1.5);
  });
  const N = 24;
  run.push(ribbon(C, ring(0.6, 0.27), [[0, 0.13 * hs, 0.07 * hs], [N * 0.3, 0.15 * hs, 0.075 * hs], [N / 2, 0.3 * hs, 0.09 * hs], [N * 0.7, 0.15 * hs, 0.075 * hs], [N, 0.13 * hs, 0.07 * hs]], 0.004 * u, { n: 2 }, u, on));
  run.push(ribbon(C, ring(0.47, 0.14), [[0, 0.035 * hs], [N, 0.035 * hs]], 0.01 * u, { n: 2 }, u, on));
  run.push(ribbon(C, ring(0.73, 0.42), [[0, 0.03 * hs], [N, 0.03 * hs]], 0.01 * u, { n: 2 }, u, on));
  for (let i = 0; i <= 18; i++) {
    const a = mix(-98, 98, i / 18) * DEG, c = Math.max(0, Math.cos(a));
    const at0 = (y, up) => on.onto(h(Math.sin(a) * 1.3, y + up * c ** 3, -0.2 + Math.cos(a) * 1.5), u);
    const q = at0(0.61, 0.23), d = at0(0.38, 0.13);
    run.push(() => {
      C.ell(madd(q.p, q.n, 0.012 * u), 0.07 * hs, { k: 0.002 * u });
      // the drops under the band
      C.ell(madd(d.p, d.n, 0.006 * u), [0.06 * hs, 0.1 * hs, 0.05 * hs], { k: 0.002 * u });
    });
  }
  // the lappets: from behind the ears down the neck on to the breast, ribbed across
  for (const s of [-1, 1]) {
    const pts = [[0.155, 1.085, 0.242], [0.156, 1.0, 0.244], [0.156, 0.92, 0.254], [0.15, 0.83, 0.275], [0.145, 0.74, 0.325], [0.135, 0.64, 0.41], [0.125, 0.54, 0.51], [0.12, 0.44, 0.6]].map((q) => p(s * q[0], q[1], q[2]));
    run.push(ribbon(C, pts, [[0, 0.024 * u, 0.011 * u], [1, 0.03 * u, 0.012 * u], [4, 0.042 * u, 0.012 * u], [7, 0.056 * u, 0.013 * u]], 0.006 * u, { cap: 0.2, n: 8, bars: 21, barDeep: 0.0055 * u }, u, on));
  }
  for (const fn of run) fn();
  // the plume: a ribbed horn that rises from the band and curls back at its tip
  C.chain([h(0, 0.7, 1.06), h(0, 1.08, 1.05), h(0, 1.5, 0.92), h(0, 1.95, 0.62), h(0, 2.38, 0.36), h(0, 2.72, 0.24)], [[0, 0.36 * hs, 0.09 * hs], [1, 0.36 * hs, 0.17 * hs], [2, 0.27 * hs, 0.19 * hs], [3, 0.17 * hs, 0.14 * hs], [4, 0.1 * hs, 0.085 * hs], [5, 0.03 * hs, 0.03 * hs]], {
    k: 0.006 * u, n: 10, disp: (t, a) => 0.022 * hs * Math.cos((t * 2.4 + Math.abs(Math.sin(a)) * 0.35) * TAU) * smooth(0.6, 1, t) * smooth(5, 4.2, t) * smooth(0.99, 0.85, Math.abs(Math.sin(a))),
  });
  return { u };
}

/**
 * The hind quarters of the pharaoh's lion, before the paws are laid down: on either side an upright thigh that leans
 * forward, its hip a boss of its own over the line of the back; in front of it the flank ends in a sharp edge that
 * falls from the hip to the paw, and under the edge there is a hollow.
 */
export function pharaohHaunch(C, S) {
  const u = S.u, p = P(u);
  for (const s of [-1, 1]) {
    C.chain([p(s * 0.195, 0.05, -0.735), p(s * 0.195, 0.17, -0.69), p(s * 0.165, 0.29, -0.635), p(s * 0.148, 0.335, -0.62)], [[0, 0.075 * u, 0.125 * u], [1, 0.082 * u, 0.14 * u], [2, 0.07 * u, 0.105 * u], [3, 0.055 * u, 0.075 * u]], { x: [1, 0, 0], k: 0.03 * u, n: 4, cap: 0.7 });
    // between the thigh and the tail there is stone, no gap
    C.ell(p(s * 0.09, 0.08, -0.79), [0.11 * u, 0.09 * u, 0.075 * u], { k: 0.03 * u });
    const a = -41 * DEG, ax = [[1, 0, 0], [0, Math.cos(a), -Math.sin(a)], [0, Math.sin(a), Math.cos(a)]];
    // the corner of this box is the hollow: its upper side the edge of the flank, its back the front of the thigh
    const h = [0.12 * u, 0.065 * u, 0.12 * u], tip = p(s * 0.24, 0.225, -0.445);
    C.box([0, 1, 2].map((i) => tip[i] - ax[1][i] * h[1] + ax[2][i] * h[2]), h, { ax, k: 0.012 * u, round: 0.006 * u, cut: true });
  }
}

/**
 * The nemes, the crowns, the uraeus and the broken beard of Amenhotep III. The head-cloth is what makes the outline: a
 * high smooth cap from the brow into the crown; behind the ears a flat sheet that widens in one straight line from the
 * crown to two corners, cut across by fine pleats; from the corners the cloth sweeps in and falls on the breast in two
 * broad lappets.
 */
export function pharaohDress(C, S, H) {
  const u = S.u, p = P(u), h = headAt(H), hs = H.hs;
  const back = [-1, 0, 0];
  // the shoulders: round, high and close under the corners of the cloth; the breast before them
  for (const s of [-1, 1]) C.ell(p(s * 0.165, 0.365, 0.19), [0.112 * u, 0.14 * u, 0.175 * u], { k: 0.06 * u });
  C.ell(p(0, 0.255, 0.23), [0.2 * u, 0.16 * u, 0.2 * u], { k: 0.06 * u });
  C.ell(p(0, 0.14, 0.29), [0.185 * u, 0.2 * u, 0.17 * u], { k: 0.07 * u });
  // the cap
  C.ell(p(0, 0.812, 0.278), [0.15 * u, 0.16 * u, 0.196 * u], { k: 0.04 * u });
  // the sheet behind the ears. `edge(y)`: its half width; its front stands in the plane z = 0.285
  const edge = (y) => mix(0.283, 0.16, smooth01((y - 0.538) / (0.885 - 0.538)));
  C.chain([p(0, 0.885, 0.25), p(0, 0.538, 0.25)], [[0, edge(0.885) * u, 0.05 * u, 0.034 * u], [1, edge(0.538) * u, 0.05 * u, 0.034 * u]], { x: back, n: 1, k: 0.004 * u, cap: 0.05 });
  // the cloth behind it, gathered to the queue
  C.chain([p(0, 0.89, 0.245), p(0, 0.81, 0.215), p(0, 0.68, 0.2), p(0, 0.56, 0.17), p(0, 0.47, 0.1)], [[0, 0.136 * u, 0.105 * u, 0.09 * u], [1, 0.152 * u, 0.125 * u, 0.07 * u], [2, 0.158 * u, 0.115 * u, 0.06 * u], [3, 0.14 * u, 0.085 * u, 0.06 * u], [4, 0.09 * u, 0.05 * u, 0.05 * u]], { x: back, n: 6, k: 0.02 * u, cap: 0.2 });
  // the pleats: fine furrows straight across the sheet, in front and behind
  const rows = 24;
  for (let i = 0; i < rows; i++) {
    const y = mix(0.862, 0.552, i / (rows - 1)), w = edge(y);
    for (const s of [-1, 1]) {
      const front = [0.52, 0.68, 0.84, 0.97].map((q) => p(s * w * q, y, 0.25 + 0.034 * Math.sqrt(1 - q * q)));
      const behind = [0.3, 0.55, 0.8, 0.97].map((q) => p(s * w * q, y, 0.25 - 0.05 * Math.sqrt(1 - q * q) - 0.09 * Math.max(0, 0.75 - q)));
      for (const line of [front, behind]) C.crease(line, [0.02 * u, 0.0044 * u, 0.02 * u], -0.0026 * u);
    }
  }
  C.table = null;
  const run = [];
  for (const s of [-1, 1]) {
    // under the last pleat the same cloth goes on smooth: as wide as the sheet at the corners, then the edge sweeps in and
    // the lappet falls on the breast to a square end
    // (few and long pieces: a wide flat strip cut short swells at every joint)
    const lay = [[0.158, 0.455, 0.37], [0.143, 0.35, 0.43], [0.139, 0.283, 0.46]].map((q) => {
      const a = C.onto(p(s * q[0], q[1], q[2]), u);
      return { p: madd(a.p, a.n, 0.005 * u), n: a.n };
    });
    const q = [{ p: p(s * 0.189, 0.556, 0.265), n: norm([s * 0.1, 0.3, 0.95]) }, ...lay];
    const X = q.map((a, i) => norm(cross(a.n, sub(q[Math.min(q.length - 1, i + 1)].p, q[Math.max(0, i - 1)].p))));
    run.push(() => C.chain(q.map((a) => a.p), [[0, 0.093 * u, 0.019 * u, 0.02 * u], [1, 0.059 * u, 0.017 * u, 0.03 * u], [2, 0.052 * u, 0.015 * u, 0.03 * u], [3, 0.05 * u, 0.014 * u, 0.03 * u]], { x: X, n: 1, smoothPts: false, k: 0.003 * u, cap: 0.05 }));
  }
  // the line of the band low on the brow, from one ear to the other: hardly raised
  const N = 20;
  run.push(ribbon(C, Array.from({ length: N + 1 }, (_, i) => {
    const a = mix(-80, 80, i / N) * DEG;
    return p(Math.sin(a) * 0.17, 0.762 + 0.034 * Math.cos(a), 0.28 + Math.cos(a) * 0.23);
  }), [[0, 0.006 * u, 0.003 * u], [N / 2, 0.005 * u, 0.0014 * u], [N, 0.006 * u, 0.003 * u]], -0.0004 * u, { n: 2 }, u));
  // the plaited queue down the back
  run.push(ribbon(C, [p(0, 0.56, 0.02), p(0, 0.48, 0.0), p(0, 0.45, -0.1), p(0, 0.43, -0.22)], [[0, 0.06 * u, 0.02 * u], [3, 0.045 * u, 0.018 * u]], 0.004 * u, { n: 6, cap: 0.2, bars: 9, barDeep: 0.006 * u }, u));
  for (const fn of run) fn();
  // the fine pleats of the cap where it turns back over the temples
  C.table = null;
  const temple = [];
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) {
    const a = (62 + i * 5.2) * DEG, b = (74 + i * 2.6) * DEG;
    temple.push([[a, 0.884, 0.152], [mix(a, b, 0.45), 0.85, 0.16], [b, 0.8, 0.165]].map(([t, y, w]) => C.onto(p(s * w * Math.sin(t), y, 0.278 + Math.cos(t) * 0.2), u).p));
  }
  for (const l of temple) C.crease(l, [0.012 * u, 0.02 * u, 0.0042 * u], -0.0022 * u);
  // the uraeus: the coil to either side, the raised body, flat and broad with its hood (the head is broken off)
  C.table = null;
  const cap = (x, y) => p(x, y, 0.29 + 0.196 * Math.sqrt(Math.max(0.05, 1 - (x / 0.15) ** 2 - ((y - 0.812) / 0.16) ** 2)));
  const body = [0.785, 0.812, 0.85, 0.89].map((y) => C.onto(cap(0, y), u));
  C.table = null;
  C.chain(body.map((q, i) => madd(q.p, q.n, [0.001, 0.003, 0.004, 0.002][i] * u)), [[0, 0.014 * u, 0.01 * u], [1, 0.021 * u, 0.011 * u], [2, 0.023 * u, 0.011 * u], [3, 0.017 * u, 0.01 * u]], { k: 0.004 * u, n: 4, x: [1, 0, 0], cap: 0.3 });
  for (const s of [-1, 1]) {
    const c = [[0.012, 0.862], [0.034, 0.882], [0.066, 0.878], [0.078, 0.86], [0.06, 0.846], [0.036, 0.85]].map((q) => C.onto(cap(s * q[0], q[1]), u));
    C.table = null;
    C.chain(c.map((v) => madd(v.p, v.n, 0.0005 * u)), [[0, 0.0085 * u], [5, 0.0055 * u]], { k: 0.004 * u, n: 4 });
  }
  // the beard: broken away and the chin with it. What is left is one straight band of coarse broken stone, square to the
  // front, from under the lower lip down the throat, that runs out on the breast
  // (the noise is as wide across as it is along: drawn out along the band it reads as hair)
  const rough = (t, a) => 0.0085 * u * Math.abs(Math.sin(2 * a)) ** 1.5 * (t < 5 ? 1 : 0.4)
    + 0.0042 * u * noise3(t * 3.1, 2.4 * Math.sin(a) + 3.2, 2.4 * Math.cos(a) + 1.7) + 0.0034 * u * noise3(t * 6.7 + 5, 5.2 * Math.sin(a), 5.2 * Math.cos(a));
  C.ell(p(0, 0.553, 0.476), [0.05 * u, 0.026 * u, 0.022 * u], { k: 0.004 * u, cut: true });
  C.chain([p(0, 0.597, 0.432), p(0, 0.56, 0.413), p(0, 0.515, 0.385), p(0, 0.455, 0.362), p(0, 0.39, 0.358), p(0, 0.33, 0.37), p(0, 0.27, 0.39)],
    [[0, 0.034 * u, 0.028 * u, 0.03 * u], [1, 0.036 * u, 0.033 * u, 0.03 * u], [2, 0.03 * u, 0.045 * u, 0.03 * u], [3, 0.0265 * u, 0.052 * u, 0.03 * u], [4, 0.0265 * u, 0.05 * u, 0.03 * u], [5, 0.027 * u, 0.041 * u, 0.03 * u], [6, 0.027 * u, 0.026 * u, 0.03 * u]],
    { x: back, k: 0.006 * u, n: 8, cap: 0.3, disp: rough });
  // the red crown: a drum that widens upwards to a plain edge; the white one stands inside it, a tall cone with its knob
  // that leans back, and behind it the stub of the red crown's tall back
  C.chain([p(0, 0.9, 0.288), p(0, 1.03, 0.289), p(0, 1.14, 0.29)], [[0, 0.148 * u, 0.15 * u], [1, 0.161 * u, 0.163 * u], [2, 0.182 * u, 0.184 * u]], { x: back, n: 1, smoothPts: false, cap: 0.03, k: 0.003 * u });
  C.crease(Array.from({ length: 33 }, (_, i) => p(0.164 * Math.sin((i / 32) * TAU), 1.03, 0.289 + 0.166 * Math.cos((i / 32) * TAU))), [0.018 * u, 0.0065 * u, 0.018 * u], -0.004 * u);
  C.chain([p(0, 1.12, 0.287), p(0, 1.18, 0.285), p(0, 1.248, 0.273), p(0, 1.313, 0.255), p(0, 1.362, 0.235), p(0, 1.4, 0.22), p(0, 1.435, 0.21), p(0, 1.468, 0.205)], [[0, 0.14 * u], [1, 0.13 * u], [2, 0.108 * u], [3, 0.079 * u], [4, 0.053 * u], [5, 0.039 * u], [6, 0.038 * u], [7, 0.03 * u]], { x: back, n: 6, cap: 0.6, k: 0.003 * u });
  // behind the cone what is left of the back of the red crown
  C.box(p(0, 1.24, 0.186), [0.036 * u, 0.125 * u, 0.042 * u], { k: 0.008 * u, round: 0.008 * u });
  C.box(p(0, 1.4, 0.158), [0.031 * u, 0.062 * u, 0.017 * u], { k: 0.004 * u, round: 0.007 * u });
  // the lines the carver cut round the shoulder and the ribs
  C.table = null;
  const cuts = [];
  for (const s of [-1, 1]) {
    cuts.push(ribbon(C, [[0.25, 0.4, 0.06], [0.26, 0.31, 0.0], [0.26, 0.21, -0.02], [0.26, 0.12, 0.04]].map((q) => p(s * q[0], q[1], q[2])), [[0, 0.004 * u], [1, 0.008 * u], [3, 0.004 * u]], 0, { cut: true, k: 0.02 * u }, u));
  }
  for (const fn of cuts) fn();
}
