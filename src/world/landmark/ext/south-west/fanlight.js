/**
 * What the kit's round-headed windows and doors leave out: the glazing bars of a fanlight, and flat bands along an arch.
 * All in the plane of the wall, facing +z. Pure, worker-safe.
 */

/** Half a flat ring above the origin from radius `r0` to `r1` in the plane `z`, `n` steps. */
export function arcBand(g, r0, r1, z, n) {
  for (let i = 0; i < n; i++) {
    const a = (i * Math.PI) / n, b = ((i + 1) * Math.PI) / n, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
    g.quad([ca * r0, sa * r0, z], [ca * r1, sa * r1, z], [cb * r1, sb * r1, z], [cb * r0, sb * r0, z]);
  }
}

/** The bars in a round head of width `w` (the glass, without the frame): `spokes` and a half ring; the origin is the middle of its springing. */
export function fan(g, mat, w, spokes = 5) {
  g.mat(mat);
  const R = w / 2, r = R * 0.3, t = 0.024;
  for (let i = 1; i <= spokes; i++) {
    const a = (i * Math.PI) / (spokes + 1), c = Math.cos(a), s = Math.sin(a), nx = -s * t, ny = c * t;
    g.quad([c * r - nx, s * r - ny, 0], [c * R - nx, s * R - ny, 0], [c * R + nx, s * R + ny, 0], [c * r + nx, s * r + ny, 0]);
  }
  arcBand(g, r - 0.025, r + 0.025, 0, 8);
  arcBand(g, R - 0.02, R + 0.11, 0.005, 12);
}

/** A curve through the points `[x, y, z]` (Catmull–Rom), `n` steps to a span: the path of a wrought scroll for `g.tube`. */
export function smoothPath(p, n) {
  const out = [p[0]];
  for (let i = 0; i + 1 < p.length; i++) {
    const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)];
    for (let j = 1; j <= n; j++) {
      const t = j / n;
      out.push(b.map((v, k) => 0.5 * (2 * v + (c[k] - a[k]) * t + (2 * a[k] - 5 * v + 4 * c[k] - d[k]) * t * t + (3 * v - a[k] - 3 * c[k] + d[k]) * t * t * t)));
    }
  }
  return out;
}

/**
 * A wall `w` wide and `h` high round the origin that one walks through: its openings start at the ground, so nothing is drawn on their
 * threshold (a sheet there would fight with the pavement). Front at z = 0, back at z = -`depth`, the back and the soffits a little darker.
 */
export function archway(g, { w, h, holes, depth }) {
  const outs = g.wallOpenings({ x0: -w / 2, y0: 0, w, h, holes, depth: 0, z: 0 });
  g.push().ao(0.82);
  for (const r of outs) for (let i = 0; i < r.length; i++) {
    const a = r[i], b = r[(i + 1) % r.length];
    if (a[1] > 1e-3 || b[1] > 1e-3) g.quad([a[0], a[1], 0], [b[0], b[1], 0], [b[0], b[1], -depth], [a[0], a[1], -depth]);
  }
  g.at(0, 0, -depth).rotY(180);
  g.wallOpenings({ x0: -w / 2, y0: 0, w, h, holes: holes.map((q) => ({ ...q, x: -q.x })), depth: 0, z: 0 });
  g.pop();
}
