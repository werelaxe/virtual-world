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

TRUNK.liePharaoh = {
  st: [
    [0.2, -0.8, 0.04, 0.04, 0.04], [0.23, -0.74, 0.16, 0.13, 0.15], [0.27, -0.58, 0.23, 0.17, 0.22], [0.28, -0.33, 0.2, 0.135, 0.21],
    [0.285, -0.08, 0.21, 0.14, 0.23], [0.3, 0.12, 0.235, 0.17, 0.26], [0.34, 0.24, 0.255, 0.18, 0.24], [0.43, 0.285, 0.24, 0.16, 0.185],
    [0.51, 0.295, 0.16, 0.13, 0.135], [0.59, 0.295, 0.11, 0.11, 0.1], [0.75, 0.3, 0.112, 0.11, 0.1],
  ],
  head: [0.5, 0.87], pitch: 0,
};
LEGS.liePharaoh = {
  F: [[0.13, 0.42, 0.2], [0.21, 0.32, 0.42], [0.215, 0.12, 0.28], [0.195, 0.1, 0.64], [0.19, 0.1, 0.76]],
  H: LEGS.lie.H,
};
TAIL.liePharaoh = TAIL.lie;
CROWN.liePharaoh = 1.05;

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

/** The nemes, the crowns, the uraeus and the broken beard of Amenhotep III. */
export function pharaohDress(C, S, H) {
  const u = S.u, p = P(u), h = headAt(H), hs = H.hs, ax = [mv(H.R, [1, 0, 0]), mv(H.R, [0, 1, 0]), mv(H.R, [0, 0, 1])];
  const back = [-1, 0, 0];
  // the shoulders stand high, up to the corners of the head-cloth
  for (const s of [-1, 1]) C.ell(p(s * 0.165, 0.41, 0.18), [0.115 * u, 0.14 * u, 0.17 * u], { k: 0.07 * u });
  // the smooth cap with its band over the brow
  C.ell(h(0, 0.42, -0.24), [1.06 * hs, 0.98 * hs, 1.24 * hs], { ax, k: 0.003 * u });
  // the wings: from the temples out to the shoulders, pleated across, their lower corners standing free
  C.chain([p(0, 0.99, 0.245), p(0, 0.89, 0.22), p(0, 0.79, 0.205), p(0, 0.69, 0.2), p(0, 0.59, 0.205), p(0, 0.51, 0.21)], [[0, 0.155 * u, 0.12 * u, 0.055 * u], [1, 0.19 * u, 0.12 * u, 0.045 * u], [2, 0.222 * u, 0.12 * u, 0.045 * u], [3, 0.254 * u, 0.12 * u, 0.045 * u], [4, 0.288 * u, 0.11 * u, 0.045 * u], [4.12, 0.28 * u, 0.1 * u, 0.045 * u], [5, 0.17 * u, 0.06 * u, 0.04 * u]], { x: back, n: 8, k: 0.004 * u, cap: 0.12 });
  // their front: a flat sheet on either side of the face, from the temple behind the ear out to the corner
  const front = (t) => ({ x: mix(0.158, 0.218, t), w: mix(0.034, 0.08, t ** 0.85), z: 0.262 + 0.05 * t * t, y: mix(1.0, 0.59, t) });
  for (const s of [-1, 1]) {
    const at = [0, 0.25, 0.5, 0.75, 1].map(front);
    C.chain(at.map((q) => p(s * q.x, q.y, q.z)), at.map((q, i) => [i, q.w * u, (0.05 + 0.03 * (i / 4)) * u, 0.03 * u]), { x: back, n: 4, k: 0.02 * u, cap: 0.12 });
  }
  // the pleats: furrows across the wings, in front and behind
  const rows = 19;
  for (let i = 0; i < rows; i++) {
    const t = i / (rows - 1), y = mix(0.97, 0.605, t), w = mix(0.164, 0.284, t), zc = mix(0.242, 0.2, Math.min(1, t * 1.75));
    for (const s of [-1, 1]) {
      const f = front((1 - y) / 0.41);
      const a = [...[-0.75, 0, 0.6, 0.86, 1].map((q) => [f.x + f.w * q, f.z + 0.026 * Math.sqrt(1 - q * q)]), [f.x + f.w * 0.94, f.z - 0.025]];
      const b = [0, w * 0.4, w * 0.75, w * 0.93, w].map((x) => [x, zc - 0.118 * Math.sqrt(Math.max(0.02, 1 - (x / w) ** 2))]);
      for (const line of [a, b]) C.crease(line.map((q) => p(s * q[0], y, q[1])), [0.02 * u, 0.0052 * u, 0.02 * u], -0.0036 * u);
    }
  }
  C.table = null;
  const run = [];
  for (const s of [-1, 1]) {
    // broad and smooth, narrowing from the corner of the wing to a square end
    const pts = [[0.192, 0.615, 0.35], [0.184, 0.55, 0.4], [0.168, 0.47, 0.46], [0.152, 0.38, 0.49], [0.143, 0.285, 0.51]].map((q) => p(s * q[0], q[1], q[2]));
    run.push(ribbon(C, pts, [[0, 0.07 * u, 0.012 * u], [1, 0.077 * u, 0.015 * u], [2, 0.074 * u, 0.015 * u], [4, 0.06 * u, 0.014 * u]], 0.004 * u, { cap: 0.1, n: 8 }, u));
  }
  // the band over the brow, from one ear to the other
  const N = 20;
  run.push(ribbon(C, Array.from({ length: N + 1 }, (_, i) => {
    const a = mix(-84, 84, i / N) * DEG;
    return h(Math.sin(a) * 1.2, 0.5 + 0.08 * Math.cos(a), -0.15 + Math.cos(a) * 1.4);
  }), [[0, 0.085 * hs, 0.05 * hs], [N, 0.085 * hs, 0.05 * hs]], 0.002 * u, { n: 2 }, u));
  // the plaited queue down the back
  run.push(ribbon(C, [p(0, 0.6, 0.0), p(0, 0.5, 0.0), p(0, 0.46, -0.08), p(0, 0.44, -0.2)], [[0, 0.06 * u, 0.02 * u], [3, 0.045 * u, 0.018 * u]], 0.004 * u, { n: 6, cap: 0.2, bars: 9, barDeep: 0.006 * u }, u));
  for (const fn of run) fn();
  // the uraeus: the coil to either side, the raised body with its hood (the head is broken off)
  const b = C.onto(h(0, 0.62, 1.2), u);
  C.table = null;
  C.chain([add(b.p, [0, -0.02 * u, 0]), add(madd(b.p, b.n, 0.016 * u), [0, 0.02 * u, 0]), add(madd(b.p, b.n, 0.02 * u), [0, 0.05 * u, 0]), add(madd(b.p, b.n, 0.014 * u), [0, 0.072 * u, 0])], [[0, 0.01 * u, 0.012 * u], [1, 0.024 * u, 0.013 * u], [2, 0.029 * u, 0.012 * u], [3, 0.018 * u, 0.011 * u]], { k: 0.008 * u, n: 4 });
  for (const s of [-1, 1]) {
    const c = [[0.0, 0.62, 1.12], [0.16, 0.74, 1.08], [0.3, 0.68, 1.04], [0.26, 0.55, 1.08], [0.12, 0.58, 1.12]].map((q) => h(s * q[0], q[1], q[2]));
    const q = c.map((v) => C.onto(v, u));
    C.table = null;
    C.chain(q.map((v) => madd(v.p, v.n, 0.002 * u)), [[0, 0.011 * u], [4, 0.008 * u]], { k: 0.005 * u, n: 4 });
  }
  // the beard: only its stump under the chin and the rough scar on the breast are left
  const rough = (t, a) => 0.009 * u * noise3(t * 2.6, 1.6 * Math.sin(a) + 3.2, 1.6 * Math.cos(a) + 1.7);
  C.chain([h(0, -1.5, 0.92), p(0, 0.52, 0.445), p(0, 0.43, 0.47), p(0, 0.35, 0.49)], [[0, 0.04 * u, 0.03 * u], [1, 0.044 * u, 0.022 * u], [2, 0.042 * u, 0.014 * u], [3, 0.03 * u, 0.007 * u]], { k: 0.014 * u, n: 8, disp: rough });
  // the red crown: a drum that widens upwards, a stub of its tall back; the white one inside it, with its knob
  C.chain([p(0, 0.95, 0.27), p(0, 1.235, 0.25)], [[0, 0.162 * u, 0.17 * u], [1, 0.206 * u, 0.212 * u]], { x: back, n: 1, cap: 0.05, k: 0.004 * u, disp: (t) => -0.011 * u * Math.sin(Math.PI * t) });
  // its rim is a round lip
  const rim = Array.from({ length: 33 }, (_, i) => p(0.197 * Math.sin((i / 32) * TAU), 1.234, 0.25 + 0.203 * Math.cos((i / 32) * TAU)));
  C.chain(rim, [[0, 0.013 * u], [32, 0.013 * u]], { x: [0, 1, 0], n: 1, k: 0.006 * u });
  C.chain([p(0, 0.955, 0.27), p(0, 0.99, 0.268)], [[0, 0.169 * u, 0.177 * u], [1, 0.171 * u, 0.179 * u]], { x: back, n: 1, cap: 0.05, k: 0.004 * u });
  C.chain([p(0, 1.2, 0.253), p(0, 1.28, 0.25), p(0, 1.36, 0.246), p(0, 1.425, 0.242), p(0, 1.47, 0.24), p(0, 1.52, 0.238), p(0, 1.55, 0.237)], [[0, 0.168 * u], [1, 0.152 * u], [2, 0.116 * u], [3, 0.064 * u], [4, 0.044 * u], [5, 0.045 * u], [6, 0.032 * u]], { x: back, n: 6, cap: 0.8, k: 0.004 * u });
  C.box(p(0, 1.45, 0.172), [0.032 * u, 0.098 * u, 0.018 * u], { k: 0.012 * u, round: 0.012 * u });
  // the lines the carver cut round the shoulder and the ribs
  C.table = null;
  const cuts = [];
  for (const s of [-1, 1]) {
    cuts.push(ribbon(C, [[0.25, 0.42, 0.1], [0.26, 0.33, 0.02], [0.26, 0.22, 0.0], [0.26, 0.13, 0.06]].map((q) => p(s * q[0], q[1], q[2])), [[0, 0.004 * u], [1, 0.009 * u], [3, 0.004 * u]], 0, { cut: true, k: 0.02 * u }, u));
  }
  for (const fn of cuts) fn();
}
