/**
 * Clay for the cast-iron figures of a railing, drawn in the pixels of the photograph they are read from. A figure is a high
 * relief: only z >= 0 is modelled, the back is its mirror. `K` metres of clay a pixel (a woman of the railing is then
 * about life size, so that head.js and horse.js can be used as they are); the packer brings it to the size of the iron.
 */
import { V, tube, spline, ellipsoid, union, add, cone, sphere } from './sdf.js';

export const K = 0.008;
/** A point of the photograph: pixels right and down, `z` pixels towards the viewer. The sill of the window is y = 206, its middle x = 251. */
export const at = (x, y, z = 0) => [(x - 251) * K, (206 - y) * K, z * K];
/** A roll through [x, y, r, z] pixels. */
export const roll = (pts, n = 0) => tube(spline(pts.map(([x, y, r, z = 0]) => [...at(x, y, z), r * K]), n || (pts.length - 1) * 12));
/** An ellipsoid: centre and radii in pixels. */
export const egg = (x, y, z, rx, ry, rz, R = null) => ellipsoid(at(x, y, z), [rx * K, ry * K, rz * K], R);

/**
 * A fish tail through [x, y, r, z] pixels, deep `flat` of its radius. The clay is smooth; its scales are laid on later as
 * small shells (`scales`), so that thinning the clay does not touch them: `tail.lay` = `{ P, row, across, amp, flat }`.
 * @param {{pitch?: number, across?: number, amp?: number, flat?: number, n?: number}} o `pitch`: length of a row over the radius there;
 *   `across`: scales side by side on the half that is seen; `amp`: pixels a scale stands out at its free edge
 */
export function tail(pts, { pitch = 0.62, across = 4.5, amp = 1.2, flat = 0.75, n = 120 } = {}) {
  const P = spline(pts.map(([x, y, r, z = 0]) => [...at(x, y, z), r * K]), n), row = [0];
  for (let i = 1; i <= n; i++) row.push(row[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]) / (pitch * (P[i][3] + P[i - 1][3]) / 2));
  const round = tube(P.map((p) => [p[0], p[1], p[2] / flat, p[3]])), f = (x, y, z) => round(x, y, z / flat) * flat;
  f.b = round.b;
  f.lay = { P, row, across, amp: amp * K, flat };
  return f;
}

/**
 * The scales of a tail as triangles: every one a shell from under the row before it to a round free edge that stands out,
 * and the rim of that edge. What another part of the figure (`whole`) covers is left out. Only z >= 0.
 */
export function scales({ P, row, across, amp, flat }, whole, arc = 5) {
  const out = { pos: [], nrm: [], idx: [] }, n = P.length - 1, end = row[n];
  // the frame at row `a`, `v` scales round from one side: the point `h` above the tail, along the tail, round it, out of it
  const on = (a, v, h) => {
    a = Math.min(end - 1e-6, Math.max(0, a));
    let i = 0;
    while (i < n - 1 && row[i + 1] < a) i++;
    const t = (a - row[i]) / (row[i + 1] - row[i]), p = V.lerp(P[i], P[i + 1], t), r = P[i][3] + (P[i + 1][3] - P[i][3]) * t;
    const T = V.norm([P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1], 0]), S = [-T[1], T[0], 0], w = Math.min(Math.PI, Math.max(0, (v / across) * Math.PI)), c = Math.cos(w), s = Math.sin(w);
    const N = V.norm([S[0] * c * flat, S[1] * c * flat, s]), B = V.norm([-S[0] * s, -S[1] * s, c * flat]);
    return { p: [p[0] + S[0] * c * r + N[0] * h, p[1] + S[1] * c * r + N[1] * h, p[2] + s * r * flat + N[2] * h], T, B, N };
  };
  const vert = (p, m) => { out.pos.push(p[0], p[1], Math.max(0, p[2])); out.nrm.push(...V.norm(m)); return out.pos.length / 3 - 1; };
  const tri = (a, b, c) => {
    const q = (k) => [out.pos[k * 3], out.pos[k * 3 + 1], out.pos[k * 3 + 2]], g = V.cross(V.sub(q(b), q(a)), V.sub(q(c), q(a)));
    if (V.len(g) < 1e-9) return;
    const m = [0, 1, 2].map((k) => out.nrm[a * 3 + k] + out.nrm[b * 3 + k] + out.nrm[c * 3 + k]);
    if (V.dot(g, m) >= 0) out.idx.push(a, b, c); else out.idx.push(a, c, b);
  };
  for (let i = 0; i < Math.floor(end); i++) {
    for (let vc = i & 1 ? 0 : 0.5; vc <= across + 0.01; vc += 1) {
      const mid = on(i, vc, amp * 0.6), [x, y, z] = mid.p;
      if (z < 0.004 || whole(x, y, z) < -0.7 * amp) continue;
      const root = on(i - 1, vc, amp * 0.12), top = [], low = [], apex = vert(root.p, V.mad(root.N, root.T, 0.1));
      const heart = vert(mid.p, V.mad(mid.N, mid.T, -0.22));
      for (let q = 0; q <= arc; q++) {
        const u = (q / arc) * 2 - 1, v = Math.min(across, Math.max(0, vc + 0.5 * u)), a = i + 0.78 * (1 - u * u) - 0.04, e = on(a, v, amp), f = on(a + 0.03, v, -amp * 0.35);
        const outw = V.norm(V.add(V.mul(e.T, 1.15 - Math.abs(u) * 0.75), V.mul(e.B, u * 0.95)));
        top.push(vert(e.p, V.add(e.N, V.mul(outw, 0.34))));
        low.push([vert(e.p, V.add(V.mul(e.N, 0.45), outw)), vert(f.p, V.add(V.mul(e.N, 0.1), outw))]);
      }
      tri(apex, heart, top[0]);
      tri(apex, heart, top[arc]);
      for (let q = 0; q < arc; q++) { tri(heart, top[q], top[q + 1]); tri(low[q][0], low[q + 1][0], low[q + 1][1]); tri(low[q][0], low[q + 1][1], low[q][1]); }
    }
  }
  return out;
}

/**
 * A leafy fin: blades running from one root to many tips, close together at the root, a finer one laid between every two.
 * Every rib is `[[x, y, z], ..., tip]`; a blade is `r0` pixels thick at the root, swells to `r1` and runs out in a point;
 * `curl: [dx, dy]` on a rib rolls its tip over towards the viewer.
 */
export function leaf(ribs, { r0 = 2.2, r1 = 3.4, k = 1.3, end = 1.2, fill = true } = {}) {
  const parts = [], blade = (rib, s) => {
    const m = rib.length, P = spline(rib.map(([x, y, z = 0]) => [x, y, z]), (m - 1) * 8), n = P.length - 1;
    parts.push(tube(P.map(([x, y, z], i) => { const u = i / n, w = Math.sin(Math.PI * Math.pow(u, 0.75)); return [...at(x, y, z), (r0 + (end - r0) * u + (r1 - (r0 + end) / 2) * w) * s * K]; })));
    if (!rib.curl) return;
    const [x, y, z = 0] = rib[m - 1], [dx, dy] = rib.curl;
    parts.push(roll([[x, y, 1.9, z], [x + dx * 0.5, y + dy * 0.5, 2.7, z + 2.4], [x + dx, y + dy, 2.5, z + 3.6], [x + dx * 0.9 - dy * 0.25, y + dy * 0.9 + dx * 0.25, 1.5, z + 5.4]], 20));
  };
  ribs.forEach((rib, i) => {
    blade(rib, 1);
    const next = ribs[i + 1];
    if (fill && next && next.length === rib.length) blade(rib.map((p, c) => p.map((v, a) => (v + (next[c][a] ?? 0)) / 2 - (a === 2 ? 1 : 0))), 0.8);
  });
  return union(k * K, ...parts);
}

/** A group of the railing: its clay, with the tails whose scales are still to be laid. */
export const withTails = (field, tails) => Object.assign(field, { tails: tails.map((t) => t.lay) });

export { V, tube, spline, ellipsoid, union, add, cone, sphere };
