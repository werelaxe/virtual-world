/**
 * The Kremlin wall: a brick curtain with "swallow tail" merlons (dossier: docs/style-msk/landmarks-kremlin.md §2.1; shape of
 * the merlon from photographs: a straight-sided tooth 2.5 m high whose top falls from both edges in two rounds to a notch in
 * the middle, white stone on it, every second one with a loophole). Used for the curtain itself and for the merlons of towers.
 */

/** Outline of a merlon `w` wide and `h` high from the right foot counter-clockwise, `n` steps in each round of the tail. */
function tail(w, h, notch, n) {
  const top = [];
  const r = w / 2;
  for (let i = 0; i <= n; i++) {
    const a = (Math.PI / 2) * (i / n);
    top.push([r - r * Math.sin(a) * 0.98, h - notch + notch * Math.cos(a)]);
  }
  // from the right edge (high) down to the notch, then up to the left edge
  const left = top.slice(0, -1).reverse().map((p) => [-p[0], p[1]]);
  return top.concat(left);
}

/**
 * One merlon as a part: foot at the origin, the outer face at z = 0, `t` thick to the back.
 * @param {import('../../kit/geo.js').Geo} g
 */
export function merlon(g, P, o = {}) {
  const { w = 1.45, h = 2.5, t = 0.72, slot = false, cap = P.white } = o;
  const notch = o.notch || Math.min(0.42, w * 0.3), n = g.near ? 4 : 1;
  const c = tail(w, h, notch, n);
  const front = [[-w / 2, 0], [w / 2, 0], ...c];
  g.mat(o.mat || P.brick);
  g.face(front.map((p) => [p[0], p[1], 0]), { concave: true });
  g.face(front.slice().reverse().map((p) => [p[0], p[1], -t]), { concave: true });
  g.quad([w / 2, 0, 0], [w / 2, 0, -t], [w / 2, h, -t], [w / 2, h, 0]);
  g.quad([-w / 2, 0, -t], [-w / 2, 0, 0], [-w / 2, h, 0], [-w / 2, h, -t]);
  g.mat(cap);
  const e = g.near ? 0.07 : 0.02, th = 0.1;
  for (let i = 0; i + 1 < c.length; i++) {
    const a = c[i], b = c[i + 1];
    g.quad([a[0], a[1] + (g.near ? th : 0), e], [a[0], a[1] + (g.near ? th : 0), -t - e], [b[0], b[1] + (g.near ? th : 0), -t - e], [b[0], b[1] + (g.near ? th : 0), e]);
    if (g.near) {
      g.quad([b[0], b[1], e], [a[0], a[1], e], [a[0], a[1] + th, e], [b[0], b[1] + th, e]);
      g.quad([a[0], a[1], -t - e], [b[0], b[1], -t - e], [b[0], b[1] + th, -t - e], [a[0], a[1] + th, -t - e]);
    }
  }
  if (slot && g.near) {
    g.mat(P.dark).quad([-0.07, h * 0.36, 0.015], [0.07, h * 0.36, 0.015], [0.07, h * 0.68, 0.015], [-0.07, h * 0.68, 0.015]);
    g.quad([0.07, h * 0.36, -t - 0.015], [-0.07, h * 0.36, -t - 0.015], [-0.07, h * 0.68, -t - 0.015], [0.07, h * 0.68, -t - 0.015]);
  }
}

/**
 * Merlons along a straight run from `a` to `b` (`[x, z]`, left to right seen from outside), their outer faces on the run, feet
 * at `y`. Between them a low sill with a white coping. At the far level a band with dark slots.
 */
export function merlons(g, P, a, b, y, o = {}) {
  const { h = 2.5, pitch = 2.14, w = 1.45, t = 0.72, sill = 0.45 } = o;
  const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz);
  if (L < 0.8) return 0;
  const deg = (Math.atan2(-dz, dx) * 180) / Math.PI;
  const n = Math.max(1, Math.round((L + (o.open ? pitch - w : 0)) / pitch)), p = L / (n - (o.open ? 1 - w / pitch : 0)), mw = (w * p) / pitch;
  g.push().at(a[0], y, a[1]).rotY(deg);
  if (g.far) {
    g.mat({ ...(o.mat || P.brick), pattern: 10, param: Math.min(255, p * 100) });
    g.quad([0, 0, 0], [L, 0, 0], [L, h * 0.92, 0], [0, h * 0.92, 0]);
    g.quad([L, 0, -t], [0, 0, -t], [0, h * 0.92, -t], [L, h * 0.92, -t]);
    g.mat(P.white).quad([0, h * 0.92, 0], [L, h * 0.92, 0], [L, h * 0.92, -t], [0, h * 0.92, -t]);
    g.pop();
    return n;
  }
  const parts = [0, 1].map((k) => g.part((q) => merlon(q, P, { ...o, w: mw, h, t, slot: k === 0 })));
  const x0 = o.open ? mw / 2 : p / 2;
  for (let i = 0; i < n; i++) g.put(parts[i & 1], x0 + i * p, 0, 0);
  // the sill between the merlons, one box behind their faces
  if (sill) {
    g.mat(o.mat || P.brick).box({ w: L, h: sill, d: t - 0.06, x: L / 2, z: -t / 2, open: 'b' });
    if (g.near) {
      const c = g.part((q) => q.mat(P.white).box({ w: p - mw, h: 0.09, d: t + 0.08, z: -t / 2, open: 'b' }));
      for (let i = o.open ? 0 : -1; i < (o.open ? n - 1 : n); i++) {
        const x = x0 + (i + 0.5) * p;
        if (x > 0.2 && x < L - 0.2) g.put(c, x, sill, 0);
      }
    }
  }
  g.pop();
  return n;
}

/** Outward normal (to the viewer's side of the wall) of the direction `a` -> `b`, points `[x, z]`, left to right seen from outside. */
const outward = (a, b) => {
  const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
  return [-dz / l, dx / l];
};

/** The line `pts` moved `t` metres to the inside, with mitred corners. */
export function inside(pts, t) {
  return pts.map((p, i) => {
    const m = i > 0 ? outward(pts[i - 1], p) : null, n = i + 1 < pts.length ? outward(p, pts[i + 1]) : null;
    if (!m || !n) {
      const q = m || n;
      return [p[0] - q[0] * t, p[1] - q[1] * t];
    }
    const x = m[0] + n[0], z = m[1] + n[1], k = Math.max(0.5, (x * x + z * z) / 2);
    return [p[0] - (x * t) / k, p[1] - (z * t) / k];
  });
}

/**
 * A curtain between two towers: outer and inner face from `foot`, the walk behind the merlons, a thin inner parapet, blind arches
 * on the inner face, a step where the height changes.
 * @param {import('../../kit/geo.js').Geo} g
 * @param {{pts: number[][], h: number[], t: number, foot?: number, line?: number, canopy?: boolean}} o `pts` = the outer edge
 *   `[x, z]` left to right seen from outside, `h` = height of the walk per piece, `t` thickness, `line` = height of a white
 *   string on the outer face, `canopy` = a low roof over the walk
 */
export function curtain(g, P, o) {
  const { pts, h, t, foot = -4 } = o, back = inside(pts, t);
  const n = pts.length - 1;
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[i + 1], c = back[i], d = back[i + 1], y = h[i];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    g.mat(P.brick);
    g.quad([a[0], foot, a[1]], [b[0], foot, b[1]], [b[0], y, b[1]], [a[0], y, a[1]]);
    g.quad([d[0], foot, d[1]], [c[0], foot, c[1]], [c[0], y + 1, c[1]], [d[0], y + 1, d[1]]);
    g.mat(P.floor).quad([a[0], y, a[1]], [b[0], y, b[1]], [d[0], y, d[1]], [c[0], y, c[1]]);
    // the ends and the steps
    g.mat(P.brick);
    const lo = i ? h[i - 1] : foot, hi = i + 1 < n ? h[i + 1] : foot;
    if (lo < y) g.quad([c[0], lo, c[1]], [a[0], lo, a[1]], [a[0], y, a[1]], [c[0], y, c[1]]);
    if (hi < y) g.quad([b[0], hi, b[1]], [d[0], hi, d[1]], [d[0], y, d[1]], [b[0], y, b[1]]);
    merlons(g, P, a, b, y, { sill: o.sill });
    if (g.far) continue;
    const e = inside([a, b], t - 0.4);
    // the inner parapet seen from the walk and from the air
    g.quad([e[0][0], y, e[0][1]], [e[1][0], y, e[1][1]], [e[1][0], y + 1, e[1][1]], [e[0][0], y + 1, e[0][1]]);
    g.mat(P.white).quad([e[0][0], y + 1, e[0][1]], [e[1][0], y + 1, e[1][1]], [d[0], y + 1, d[1]], [c[0], y + 1, c[1]]);
    const deg = (Math.atan2(-(b[1] - a[1]), b[0] - a[0]) * 180) / Math.PI;
    if (o.line) g.push().at(a[0], o.line, a[1]).rotY(deg).box({ w: L, h: 0.2, d: 0.12, x: L / 2, z: 0.05, open: 'kt' + (g.near ? '' : 'b') }).pop();
    if (g.near && L > 5) {
      // the blind arches of the inner face
      const m = Math.max(1, Math.round(L / 5.6)), p = L / m, w = p * 0.36, s = Math.min(y * 0.62, 6);
      const arch = g.part((q) => q.mat(P.sunk).face([[-w, 0.2, 0.03], [w, 0.2, 0.03], ...[0, 1, 2, 3, 4, 5, 6].map((j) => [w * Math.cos((j * Math.PI) / 6), s - w + w * Math.sin((j * Math.PI) / 6), 0.03])]));
      g.push().at(d[0], 0, d[1]).rotY(deg + 180);
      for (let j = 0; j < m; j++) g.put(arch, (j + 0.5) * p, 0, 0);
      g.pop();
    }
    if (o.canopy) canopy(g, P, a, b, y, t, L, deg);
  }
}

/** The dark sheet roof over the walk behind the merlons between the Spasskaya and the Nikolskaya, with its rail (photographs of 2026). */
function canopy(g, P, a, b, y, t, L, deg) {
  g.push().at(a[0], y, a[1]).rotY(deg);
  const z0 = -0.95, z1 = -t - 0.15;
  g.mat(P.iron);
  g.quad([0, 2.35, z0], [L, 2.35, z0], [L, 2.75, z1], [0, 2.75, z1]);
  g.quad([L, 2.29, z0], [0, 2.29, z0], [0, 2.69, z1], [L, 2.69, z1]);
  // the dark cloth under it: from the square the gaps between the merlons are black, not sky
  g.mat(P.cloth).quad([0, 0, z0 - 0.04], [L, 0, z0 - 0.04], [L, 2.3, z0 - 0.04], [0, 2.3, z0 - 0.04]);
  g.quad([L, 0, z0 - 0.08], [0, 0, z0 - 0.08], [0, 2.3, z0 - 0.08], [L, 2.3, z0 - 0.08]);
  g.mat(P.iron);
  if (g.near) {
    const post = g.part((q) => q.box({ w: 0.09, h: 2.7, d: 0.09, z: z1 + 0.25, open: 'tb' }).box({ w: 0.05, h: 0.55, d: 0.05, y: 2.74, z: z1 + 0.1, open: 'b' }));
    const n = Math.max(1, Math.round(L / 3));
    for (let i = 0; i <= n; i++) g.put(post, Math.min(L - 0.05, Math.max(0.05, (i * L) / n)), 0, 0);
    g.box({ w: L, h: 0.05, d: 0.05, x: L / 2, y: 3.28, z: z1 + 0.1 });
  }
  g.pop();
}

/** Walls, walk and merlons of a curtain for the player. */
export function curtainWalls(c, o) {
  const { pts, h, t, foot = -4 } = o, back = inside(pts, t), n = pts.length - 1;
  for (let i = 0; i < n; i++) {
    c.wall(pts[i], pts[i + 1], foot, h[i] + 1.4).wall(back[i + 1], back[i], foot, h[i] + 1);
    c.floor([pts[i], pts[i + 1], back[i + 1], back[i]], h[i]);
    if (i && h[i - 1] !== h[i]) c.wall(pts[i], back[i], Math.min(h[i], h[i - 1]), Math.max(h[i], h[i - 1]));
  }
  c.wall(back[0], pts[0], foot, h[0] + 1).wall(pts[n], back[n], foot, h[n - 1] + 1);
}
