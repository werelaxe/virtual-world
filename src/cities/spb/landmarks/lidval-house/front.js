/**
 * Lidval House: one stretch of wall between two corners of the plan, with its windows, stucco and stone. All fronts of the house are
 * composed of the same few pieces, laid out by numbers in ../lidval-house.js.
 *
 * Frame of a front: x = 0 its middle, the wall in the plane z = 0, +z out, y from the pavement.
 */

/** Height of the granite foot and top of the rubble above it. */
export const FOOT = 1.08, RUBBLE = 2.65;

/** Work in the frame of the edge `a` -> `b` (left to right from outside). `fn(w)` gets its length. */
export function onEdge(g, a, b, fn) {
  const dx = b[0] - a[0], dz = b[1] - a[1];
  g.push().at((a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2).rotY((Math.atan2(-dz, dx) * 180) / Math.PI);
  fn(Math.hypot(dx, dz));
  g.pop();
}

/** A flat field `x0..x1`, `y0..y1`, `d` proud, that leaves the openings free. */
export function field(g, { x0, x1, y0, y1, d = 0.05, holes = [], mat }) {
  if (mat) g.mat(mat);
  // further off only the doorways are left free, the panes lie on top
  const hit = holes.filter((h) => (g.near || h.y < 0) && h.y < y1 - 1e-3 && h.y + h.h > y0 + 1e-3 && h.x + h.w / 2 > x0 && h.x - h.w / 2 < x1);
  const ys = [y0, y1];
  for (const h of hit) for (const y of [h.y, h.y + h.h]) if (y > y0 + 0.02 && y < y1 - 0.02) ys.push(y);
  ys.sort((p, q) => p - q);
  for (let i = 0; i + 1 < ys.length; i++) {
    const lo = ys[i], hi = ys[i + 1], c = (lo + hi) / 2;
    if (hi - lo < 0.01) continue;
    let runs = [[x0, x1]];
    for (const h of hit) if (h.y < c && h.y + h.h > c) runs = runs.flatMap(([p, q]) => [[p, Math.min(q, h.x - h.w / 2)], [Math.max(p, h.x + h.w / 2), q]].filter(([u, v]) => v - u > 0.03));
    for (const [p, q] of runs) if (!g.near) g.quad([p, lo, d], [q, lo, d], [q, hi, d], [p, hi, d]);
    else g.box({ w: q - p, h: hi - lo, d, x: (p + q) / 2, y: lo, z: d / 2, open: 'k' });
  }
}

/** The smooth frame with cut shoulders round a window. */
function shoulder(g, k, m, h, down = 0.12) {
  const e = h.edge ?? 0.2, x0 = h.x - h.w / 2 - e, x1 = h.x + h.w / 2 + e, y0 = h.y - down, y1 = h.y + h.h + e + 0.08, c = 0.24;
  g.mat(m.cream);
  if (!g.near) return void g.quad([x0, y0, 0.07], [x1, y0, 0.07], [x1, y1, 0.07], [x0, y1, 0.07]);
  g.extrude({ pts: [[x0, y0], [x1, y0], [x1, y1 - c], [x1 - c, y1], [x0 + c, y1], [x0, y1 - c]], holes: [k.openingOutline(h, 8)], z0: 0, z1: 0.07, back: false });
}

/** One window: `n` lights under a transom, small panes over it. `h` = { x, y, w, h, head, rise, n, sur, lit } */
export function light(g, k, m, h, z = 0) {
  const n = h.n ?? 2, lit = h.lit ?? 0.55;
  if (g.far) {
    if (h.w < 0.7) return;
    g.mat({ ...m.glass, aux: g.litAux(lit) });
    return void g.quad([h.x - h.w / 2, h.y, z + 0.1], [h.x + h.w / 2, h.y, z + 0.1], [h.x + h.w / 2, h.y + h.h, z + 0.1], [h.x - h.w / 2, h.y + h.h, z + 0.1]);
  }
  if (h.sur !== false) shoulder(g, k, m, h);
  g.mat(m.cream);
  g.window({ x: h.x, y: h.y, z: g.near ? z : z + 0.09, w: h.w, h: h.h, head: h.head || 'flat', rise: h.rise, reveal: 0.24, frame: 0.075, frameMat: h.frame || m.frame, bars: [n, 1], sill: false, surround: false, lit });
  if (!g.near) return;
  const zz = z - 0.17, t = h.y + h.h * (h.transom ?? 0.66), top = h.head && h.head !== 'flat' ? h.y + h.h - (h.rise ?? h.w / 6) : h.y + h.h, u = Math.max(2, Math.round(h.w / 0.24));
  g.mat(h.frame || m.frame).box({ w: h.w - 0.1, h: 0.09, d: 0.08, x: h.x, y: t, z: zz, open: 'lrk' });
  for (let i = 1; i < u; i++) if (u % n || i % (u / n)) g.box({ w: 0.028, h: top - t, d: 0.04, x: h.x - h.w / 2 + (h.w * i) / u, y: t, z: zz, open: 'kbt' });
  if (h.h > 1.6 && !h.head) g.box({ w: h.w - 0.1, h: 0.028, d: 0.04, x: h.x, y: (t + top) / 2, z: zz, open: 'lrk' });
  g.mat(m.sill).box({ w: h.w + 0.12, h: 0.05, d: 0.14, x: h.x, y: h.y - 0.05, z: z + 0.07, open: 'k' });
}

/** Points of a segment head from the right springing to the left one, rise `r`, over `w`, the springing at `y`. */
export function headPoints(x, y, w, r, n = 8) {
  const a = w / 2, R = (a * a + r * r) / (2 * r), out = [], t0 = Math.asin(Math.min(1, a / R));
  for (let i = 0; i <= n; i++) {
    const t = t0 - (2 * t0 * i) / n;
    out.push([x + R * Math.sin(t), y + r - R + R * Math.cos(t)]);
  }
  return out;
}

/**
 * The wall with its foot, rubble and windows.
 * `s` = { w, top, mat, wins, gates: [{ x, w, h, r }], rubble, foot, bands: [{ y0, y1, x0, x1, mat }], blank }
 */
export function wall(g, k, m, s) {
  const { w, top, mat = m.cast, wins = [], gates = [], bands = [] } = s;
  const holes = [...wins, ...gates.map((q) => ({ x: q.x, y: -1, w: q.w, h: q.h + 1 }))];
  g.mat(mat);
  // rectangles of wall: beside and over the gates
  let gt = gates.length ? Math.max(...gates.map((q) => q.h)) : 0;
  // no window may lie across the line between the two rows of rectangles
  for (const h of wins) if (h.y < gt && h.y + h.h > gt - 0.05) gt = h.y + h.h + 0.1;
  const rects = [];
  let x = -w / 2;
  if (gates.length) {
    for (const q of gates.slice().sort((p, r) => p.x - r.x)) {
      rects.push([x, q.x - q.w / 2, 0, gt]);
      if (q.h < gt) rects.push([q.x - q.w / 2, q.x + q.w / 2, q.h, gt]);
      x = q.x + q.w / 2;
    }
    rects.push([x, w / 2, 0, gt]);
  }
  rects.push([-w / 2, w / 2, gt, top]);
  for (const [x0, x1, y0, y1] of rects) {
    if (x1 - x0 < 0.01 || y1 - y0 < 0.01) continue;
    if (!g.near) {
      g.quad([x0, y0, 0], [x1, y0, 0], [x1, y1, 0], [x0, y1, 0]);
      continue;
    }
    const inn = wins.filter((h) => h.x > x0 && h.x < x1 && h.y >= y0 && h.y + h.h <= y1);
    g.wallOpenings({ x0, y0, w: x1 - x0, h: y1 - y0, z: 0, depth: 0, holes: inn });
  }
  for (const q of gates) if (q.r) {
    const p = headPoints(q.x, q.h - q.r, q.w, q.r, g.seg(8, 4));
    g.mat(mat).face([...p.slice().reverse().map(([a, b]) => [a, b, 0]), [q.x + q.w / 2, q.h, 0], [q.x - q.w / 2, q.h, 0]], { concave: true });
  }
  if (s.foot !== false) {
    if (g.far) {
      // beside the gates, down into the ground: no separate footing
      let v = -w / 2;
      for (const q of [...gates.slice().sort((p, r) => p.x - r.x), { x: w / 2 + 1, w: 2 }]) {
        if (q.x - q.w / 2 - v > 0.05) field(g, { x0: v, x1: q.x - q.w / 2, y0: -0.6, y1: s.rubble ?? RUBBLE, d: 0.06, mat: m.rubble });
        v = q.x + q.w / 2;
      }
      for (const h of wins) light(g, k, m, h);
      return;
    }
    field(g, { x0: -w / 2, x1: w / 2, y0: 0, y1: FOOT, d: 0.13, holes, mat: m.granite });
    field(g, { x0: -w / 2, x1: w / 2, y0: FOOT, y1: s.rubble ?? RUBBLE, d: 0.06, holes, mat: m.rubble });
    g.mat(m.granite);
    let u = -w / 2;
    for (const q of [...gates.slice().sort((p, r) => p.x - r.x), { x: w / 2 + 1, w: 2 }]) {
      if (q.x - q.w / 2 - u > 0.05) g.box({ w: q.x - q.w / 2 - u, h: 0.6, d: 0.3, x: (u + q.x - q.w / 2) / 2, y: -0.6, open: 'kt' });
      u = q.x + q.w / 2;
    }
    if (g.near && s.vents !== false) {
      g.mat(m.dark);
      for (const h of wins) if (h.y < 3) g.box({ w: 0.7, h: 0.28, d: 0.02, x: h.x, y: 0.35, z: 0.135, open: 'k' });
    }
  }
  if (!g.far) for (const b of bands) field(g, { x0: b.x0 ?? -w / 2, x1: b.x1 ?? w / 2, y0: b.y0, y1: b.y1, d: b.d ?? 0.035, holes, mat: b.mat });
  for (const h of wins) light(g, k, m, h);
}

/** A rainwater pipe with its funnel. */
export function pipe(g, m, x, top) {
  if (g.far) return;
  g.mat(m.tin).cyl({ r: 0.085, x, y: 0.35, z: 0.17, h: top - 0.75, segments: g.seg(7, 4) });
  if (g.near) g.lathe({ x, y: top - 0.55, z: 0.17, segments: 7, profile: [[0.085, 0], [0.11, 0.1], [0.2, 0.34], [0.2, 0.5]] });
}

/** Rough voussoirs over a segment window of the ground floor and the lintels of the slits beside it. */
export function rubbleArch(g, m, { x, y, w, h, rise = w / 4, slits }) {
  if (!g.near) return void field(g, { x0: x - w / 2 - 0.3, x1: x + w / 2 + 0.3, y0: y + h, y1: y + h + 0.4, d: 0.08, mat: m.soap });
  g.mat(m.soap);
  const a = w / 2, R = (a * a + rise * rise) / (2 * rise), t0 = Math.asin(a / R), n = 11, cy = y + h - R;
  for (let i = 0; i < n; i++) {
    const t = t0 * (-1 + (2 * (i + 0.5)) / n) * 1.12, l = 0.42 + 0.07 * ((i * 7) % 3), d = 0.12 + 0.05 * ((i * 5) % 3);
    g.push().at(x + R * Math.sin(t), cy + R * Math.cos(t), 0).rotZ((-t * 180) / Math.PI);
    g.box({ w: (2 * R * t0 * 1.12) / n - 0.025, h: l, d, z: d / 2, open: 'k' });
    g.pop();
  }
  if (!slits) return;
  for (const s of [-1, 1]) {
    g.box({ w: 0.95, h: 0.32, d: 0.2, x: x + s * slits, y: y + 1.4, z: 0.1, open: 'k' });
    g.box({ w: 0.24, h: 1.4, d: 0.12, x: x + s * (w / 2 + 0.14), y, z: 0.06, open: 'k' });
  }
  g.box({ w: slits * 2 + 0.9, h: 0.14, d: 0.2, x, y: y - 0.14, z: 0.1, open: 'k' });
}

/** Walls round a polygonal bay on the wall plane: `pts` in the plan `[x, z]`, left to right. */
export function around(g, pts, fn) {
  for (let i = 0; i + 1 < pts.length; i++) onEdge(g, pts[i], pts[i + 1], (w) => fn(w, i));
}

/** The underside or roof of such a bay: from `pts` at `y0` to the same line scaled by `s` (in depth and width) at `y1`. */
export function taper(g, pts, y0, y1, s, sx = s) {
  const c = (pts[0][0] + pts[pts.length - 1][0]) / 2, q = pts.map(([x, z]) => [c + (x - c) * sx, z * s]);
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[i], b = pts[i + 1], u = q[i], v = q[i + 1];
    if (y1 > y0) g.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [v[0], y1, v[1]], [u[0], y1, u[1]]);
    else g.quad([u[0], y1, u[1]], [v[0], y1, v[1]], [b[0], y0, b[1]], [a[0], y0, a[1]]);
  }
  if (y1 > y0) g.face(q.map(([x, z]) => [x, y1, z]));
  else g.face(q.slice().reverse().map(([x, z]) => [x, y1, z]));
}
