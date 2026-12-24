/**
 * The dark stone dressings of the House with Towers (house-with-towers.js): rough wedge rings of round and pointed arches,
 * quoins, window surrounds, dentilled strings, balusters, the bay window, the corbelled windows of the towers. Every piece is
 * drawn in the plane of a wall: x along it, y up, +z out. Pure, worker-safe.
 */

/** Radius of the two arcs of a pointed head: half width `a`, rise `h` (`h = a`: a half circle). */
const radius = (a, h) => (h * h + a * a) / (2 * a);

/** `n + 1` points of the right arc of a pointed head from its foot to the point; the left one is its mirror. `o` = moved out. */
function arc(x, ys, a, h, n, o = 0) {
  const R = radius(a, h), cx = x + a - R, end = Math.acos(Math.max(-1, Math.min(1, (x - cx) / (R + o))));
  return Array.from({ length: n + 1 }, (_, i) => [cx + (R + o) * Math.cos((end * i) / n), ys + (R + o) * Math.sin((end * i) / n)]);
}

/** Outline of an opening with a pointed or round head: foot `y0`, springing `ys`, half width `a`, rise `h`; counter-clockwise. */
export function pointed(x, y0, ys, a, h, n = 8) {
  const r = arc(x, ys, a, h, n);
  return [[x - a, y0], [x + a, y0], ...r, ...r.slice(0, -1).reverse().map((p) => [2 * x - p[0], p[1]])];
}

/** The reveal of an opening cut to `d` behind the wall: `pts` its outline. */
export function reveal(g, pts, d, z = 0, skipFoot = true) {
  const ao = g.near ? 0.7 : 0.8;
  g.ao(ao);
  for (let i = skipFoot ? 1 : 0; i < pts.length; i++) {
    const p = pts[i], q = pts[(i + 1) % pts.length];
    if (Math.hypot(p[0] - q[0], p[1] - q[1]) < 1e-3) continue;
    g.quad([p[0], p[1], z - d], [p[0], p[1], z], [q[0], q[1], z], [q[0], q[1], z - d]);
  }
  g.ao(1);
}

/**
 * The rough ring round an arch: `k` wedges a side of width `w`, every second one longer and prouder; below the springing jamb
 * blocks to `y0`; `key`: a raised keystone.
 */
export function ring(g, { x, y0, ys, a, h, w = 0.5, k = 6, z = 0, proj = 0.12, key = true, jamb = true }) {
  if (!g.near) {
    const i = arc(x, ys, a, h, 4), o = arc(x, ys, a, h, 4, w);
    for (const s of [-1, 1]) {
      const m = (p) => [x + s * (p[0] - x), p[1]];
      g.extrude({ pts: [...(jamb ? [[x + a, y0]] : []), ...i, ...o.slice().reverse(), ...(jamb ? [[x + a + w, y0]] : [])].map(m), z0: z, z1: z + proj, back: false });
    }
    return;
  }
  const n = k * 2, i = arc(x, ys, a, h, n), rows = [arc(x, ys, a, h, n, w), arc(x, ys, a, h, n, w * 1.28)];
  for (const s of [-1, 1]) {
    const m = (p) => [x + s * (p[0] - x), p[1]];
    for (let j = 0; j < k; j++) {
      const long = j % 2, o = rows[long], t = 0.05;
      const f = (r, u) => { const q = Math.min(n - 1, Math.floor(u)), v = u - q; return [r[q][0] + (r[q + 1][0] - r[q][0]) * v, r[q][1] + (r[q + 1][1] - r[q][1]) * v]; };
      const u0 = j * 2 + t, u1 = j * 2 + 2 - t;
      g.extrude({ pts: [f(i, u0), f(i, j * 2 + 1), f(i, u1), f(o, u1), f(o, j * 2 + 1), f(o, u0)].map(m), z0: z, z1: z + proj * (long ? 1.35 : 1), back: false });
    }
    if (jamb) jambs(g, { x: x + s * a, s, y0, y1: ys, w, z, proj });
  }
  if (key) {
    const top = ys + h;
    g.extrude({ pts: [[x - 0.16, top - 0.06], [x + 0.16, top - 0.06], [x + 0.3, top + w * 1.55], [x, top + w * 1.9], [x - 0.3, top + w * 1.55]], z0: z, z1: z + proj * 1.7, back: false });
  }
}

/** A stack of blocks at the side of an opening, `s` = the side they grow to; short and long in turn. */
export function jambs(g, { x, s, y0, y1, w, z = 0, proj = 0.1, long = 1.3 }) {
  const n = Math.max(1, Math.round((y1 - y0) / 0.44)), h = (y1 - y0) / n;
  if (!g.near) {
    g.box({ w: w * 1.1, h: y1 - y0, d: proj, x: x + (s * w * 1.1) / 2, y: y0, z: z + proj / 2, open: 'ktb' });
    return;
  }
  for (let i = 0; i < n; i++) {
    const l = w * (i % 2 ? long : 1);
    g.box({ w: l, h: h - 0.03, d: proj * (i % 2 ? 1.2 : 1), x: x + (s * l) / 2, y: y0 + i * h + 0.015, z: z + (proj * (i % 2 ? 1.2 : 1)) / 2, open: 'k' });
  }
}

/** A window of the first floor in a frame of blocks with a flat arch of wedges and a keystone. */
export function rustic(g, { x, y, w, h }) {
  for (const s of [-1, 1]) jambs(g, { x: x + (s * w) / 2, s, y0: y, y1: y + h, w: 0.36, proj: 0.1 });
  const top = y + h, W = w / 2 + 0.47;
  if (!g.near) {
    g.box({ w: 2 * W, h: 0.54, d: 0.1, x, y: top, z: 0.05, open: 'kb' });
    return;
  }
  g.box({ w: W - 0.2, h: 0.5, d: 0.1, x: x - (W + 0.2) / 2 - 0.005, y: top + 0.01, z: 0.05, open: 'k' });
  g.box({ w: W - 0.2, h: 0.5, d: 0.1, x: x + (W + 0.2) / 2 + 0.005, y: top + 0.01, z: 0.05, open: 'k' });
  g.box({ w: 2 * W + 0.1, h: 0.1, d: 0.15, x, y: top + 0.51, z: 0.075, open: 'k' });
  keystone(g, x, top - 0.05, 0.82);
}

/** A wedge over a window. */
export function keystone(g, x, y, h) {
  g.extrude({ pts: [[x - 0.17, y], [x + 0.17, y], [x + 0.29, y + h], [x - 0.29, y + h]], z0: 0, z1: 0.17, back: false });
}

/** A sill on small brackets. */
export function sill(g, x, y, w) {
  g.box({ w: w + 0.36, h: 0.15, d: 0.2, x, y: y - 0.15, z: 0.1, open: 'k' });
  if (g.near) for (const t of [-0.75, -0.25, 0.25, 0.75]) g.box({ w: 0.14, h: 0.14, d: 0.13, x: x + (t * w) / 2 * 1.1, y: y - 0.29, z: 0.065, open: 'kt' });
}

/** A string course on teeth along a plan path of the frame, its top at `y`. */
export function string(g, path, y, { closed = false, out = 0.26, h = 0.5 } = {}) {
  g.sweep({ path, closed, y: y - h, caps: true, profile: g.near ? [[0, 0], [0.07, 0], [0.07, h - 0.26], [out, h - 0.2], [out, h - 0.07], [out - 0.05, h - 0.03], [0, h]] : [[0, 0], [out, h - 0.2], [out, h - 0.05], [0, h]] });
  if (!g.near) return;
  const tooth = g.part((p) => p.box({ w: 0.2, h: h - 0.24, d: out - 0.05, z: (out - 0.05) / 2, open: 'kt' }));
  each(path, closed, (a, b, l, ry) => {
    const n = Math.max(1, Math.round(l / 0.44));
    for (let i = 0; i < n; i++) g.put(tooth, a[0] + ((b[0] - a[0]) * (i + 0.5)) / n, y - h, a[1] + ((b[1] - a[1]) * (i + 0.5)) / n, ry);
  });
}

/** Runs over the edges of a plan path: `fn(a, b, length, turn in degrees)`; the outside is on the viewer's side, left to right. */
export function each(path, closed, fn) {
  for (let i = 0; i + (closed ? 0 : 1) < path.length; i++) {
    const a = path[i], b = path[(i + 1) % path.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (l > 1e-3) fn(a, b, l, (Math.atan2(-(b[1] - a[1]), b[0] - a[0]) * 180) / Math.PI, i);
  }
}

/**
 * A parapet of turned balusters between square posts along a plan path: foot at `y`, `h` high, `bays` between posts per edge
 * (a number or a function of the length); `ball`: balls on the posts.
 */
export function balusters(g, path, { y, h, closed = false, post = 0.42, bays = 1, pitch = 0.42, ball = 0, base = 0.3, rail = 0.3, thick = 0.36 }) {
  const hb = h - base - rail;
  if (g.far) {
    each(path, closed, (a, b, l, ry) => {
      g.push().at((a[0] + b[0]) / 2, y, (a[1] + b[1]) / 2).rotY(ry);
      g.box({ w: l, h, d: thick, open: 'b' });
      g.pop();
    });
    return;
  }
  const one = g.part((p) => {
    if (!g.near) p.box({ w: 0.17, h: hb, d: 0.17, open: 'tb' });
    else p.lathe({ profile: [[0.09, 0], [0.09, hb * 0.07], [0.055, hb * 0.1], [0.115, hb * 0.27], [0.055, hb * 0.47], [0.075, hb * 0.5], [0.055, hb * 0.53], [0.115, hb * 0.73], [0.055, hb * 0.9], [0.09, hb * 0.93], [0.09, hb]], segments: 6 });
  });
  each(path, closed, (a, b, l, ry) => {
    g.push().at((a[0] + b[0]) / 2, y, (a[1] + b[1]) / 2).rotY(ry);
    g.box({ w: l, h: base, d: thick, open: 'b' });
    g.box({ w: l, h: rail, d: thick + 0.1, y: h - rail });
    const m = typeof bays === 'function' ? bays(l) : bays, bl = l / m;
    for (let i = 0; i <= m; i++) {
      const x = -l / 2 + i * bl;
      if (i === m && closed) break;
      g.box({ w: post, h: h + 0.06, d: thick + 0.14, x, open: 'b' });
      if (ball && g.near) g.ball({ r: ball, x, y: h + 0.06 + ball * 0.8, segments: 8, rings: 6 });
      else if (ball) g.box({ w: ball * 1.6, h: ball * 1.8, d: ball * 1.6, x, y: h + 0.06, open: 'b' });
      if (i === m) break;
      const n = Math.max(1, Math.floor((bl - post) / pitch));
      for (let j = 0; j < n; j++) g.put(one, x + post / 2 + ((bl - post) * (j + 0.5)) / n, base, 0);
    }
    g.pop();
  });
}

/** A small stone balcony: floor at `y`, `w` wide, `d` deep, on two brackets. */
export function balcony(g, { x, y, w, d, h = 1.05, bracket = 1.0, box = false }) {
  g.box({ w: w + 0.12, h: 0.18, d: d + 0.06, x, y: y - 0.18, z: (d + 0.06) / 2, open: 'k' });
  for (const s of [-1, 1]) {
    const bx = x + s * (w / 2 - 0.2);
    g.push().at(bx, y - 0.18, 0).rotY(-90);
    g.extrude({ pts: g.near ? [[0, 0], [d * 0.85, 0], [d * 0.85, -0.2], [d * 0.62, -0.32], [d * 0.55, -0.55], [d * 0.24, -0.72], [d * 0.18, -bracket], [0, -bracket]] : [[0, 0], [d * 0.85, 0], [0, -bracket]], z0: -0.13, z1: 0.13, smooth: false });
    g.pop();
  }
  if (box) {
    // a closed breast with panels, as on the flanks
    g.box({ w, h: h * 0.85, d, x, y, z: d / 2, open: 'kb' });
    g.box({ w: w + 0.1, h: 0.1, d: d + 0.06, x, y: y + h * 0.85, z: (d + 0.06) / 2, open: 'k' });
    return;
  }
  g.push().at(x, y, 0);
  const e = 0.12;
  balusters(g, [[-w / 2 + e, 0.05], [-w / 2 + e, d - e], [w / 2 - e, d - e], [w / 2 - e, 0.05]], { y: 0, h, post: 0.22, thick: 0.2, base: 0.1, rail: 0.14, pitch: 0.3, bays: 1 });
  g.pop();
}

/**
 * The coupled window high in a tower: two lights under pointed arches with a shield in a pointed stone frame with crockets, on a
 * corbelled sill with leaves. `m`: materials; `y` = foot of the lights, `w` = both lights, `single`: the narrow one of the sides.
 */
export function towerWindow(g, { x, y, w, h, rise, m, lit = 0.35 }) {
  const a = w / 2 + 0.06, ys = y + h, one = w < 1.4;
  g.mat(m.stone);
  ring(g, { x, y0: y, ys, a, h: rise, w: 0.34, k: 5, proj: 0.16 });
  const pts = pointed(x, ys, ys, a, rise, 6).slice(0, -1);
  if (g.near) {
    // crockets
    for (const s of [-1, 1]) for (const t of [0.12, 0.3, 0.48, 0.66, 0.84]) {
      const p = arc(x, ys, a, rise, 20, 0.42)[Math.round(t * 20)];
      g.box({ w: 0.17, h: 0.2, d: 0.15, x: x + s * (p[0] - x), y: p[1] - 0.08, z: 0.09, open: 'k' });
    }
    g.ball({ r: 0.2, x, y: ys + rise + 0.72, z: 0.12, segments: 7, rings: 5 });
  }
  g.mat(m.wall);
  g.ao(0.85);
  g.face(pts.map((p) => [p[0], p[1], 0.02]), { concave: true });
  g.ao(1);
  if (g.near) {
    g.mat(m.stone);
    g.box({ w: 2 * a, h: 0.12, d: 0.12, x, y: ys, z: 0.06, open: 'k' });
    for (const s of one ? [0] : [-1, 1]) {
      const c = x + (s * w) / 4, b = one ? a * 0.72 : w / 4 - 0.03;
      ring(g, { x: c, y0: ys, ys: ys + 0.12, a: b - 0.09, h: b * 1.25, w: 0.1, k: 2, z: 0.02, proj: 0.07, key: false, jamb: false });
    }
    if (!one) g.extrude({ pts: [[x - 0.2, ys + rise * 0.72], [x - 0.2, ys + rise * 0.54], [x, ys + rise * 0.42], [x + 0.2, ys + rise * 0.54], [x + 0.2, ys + rise * 0.72]], z0: 0.02, z1: 0.1, back: false });
    if (!one) g.cyl({ r: 0.085, h, x, y, z: 0.02, segments: 8 });
  }
  if (!g.near) g.mat(m.stone);
  // the corbelled sill
  const sw = 2 * a + 0.9;
  g.box({ w: sw, h: 0.2, d: 0.5, x, y: y - 0.2, z: 0.25, open: 'k' });
  g.box({ w: sw - 0.24, h: 0.24, d: 0.38, x, y: y - 0.44, z: 0.19, open: 'kt' });
  if (g.near) {
    for (let i = -3; i <= 3; i++) g.box({ w: 0.15, h: 0.16, d: 0.1, x: x + (i * (sw - 0.3)) / 6.6, y: y - 0.42, z: 0.42, open: 'k' });
    for (const [dx, dy, r] of [[0, -1.05, 0.3], [-0.42, -0.78, 0.3], [0.42, -0.78, 0.3], [-0.78, -0.62, 0.22], [0.78, -0.62, 0.22], [0, -0.68, 0.3], [-0.2, -1.0, 0.22], [0.2, -1.0, 0.22]]) {
      if (Math.abs(dx) > sw / 2 - 0.3) continue;
      g.push().at(x + dx, y + dy, 0.06).scale(r, r * 0.9, 0.2);
      g.ball({ r: 1, segments: 7, rings: 5 });
      g.pop();
    }
  } else g.extrude({ pts: [[x - sw / 2 + 0.2, y - 0.44], [x, y - 1.35], [x + sw / 2 - 0.2, y - 0.44]], z0: 0, z1: 0.22, back: false });
  g.mat(m.wall);
  g.window({ x, y, w, h, reveal: 0.35, bars: one ? [1, 2] : [2, 2], frameMat: m.frame, sill: false, surround: false, lit });
}

/** The bay window of a flank: two floors from `y0` with a cartouche between them, shields under it, a balcony on top. */
export function bay(g, { x, m, w = 3.3, d = 1.15 }) {
  const y0 = 5.5, y1 = 14.55, mid = 10.4, lights = [[6.75, 2.0], [11.95, 1.9]];
  const path = [[x - w / 2, 0], [x - w / 2, d], [x + w / 2, d], [x + w / 2, 0]];
  g.mat(m.bay);
  g.wall({ path, y: y0, h: y1 - y0 });
  g.face([[x - w / 2, y0, 0], [x + w / 2, y0, 0], [x + w / 2, y0, d], [x - w / 2, y0, d]]);
  const lip = (y, h, o) => g.sweep({ path, y, profile: [[0, 0], [o, h * 0.4], [o, h], [0, h]], caps: false });
  lip(y0, 0.3, 0.12);
  lip(6.45, 0.18, 0.1);
  lip(9.35, 0.34, 0.16);
  lip(y1 - 0.4, 0.4, 0.28);
  for (const [y, h] of lights) {
    g.push().at(x, 0, d);
    if (g.near) {
      g.mat(m.bay);
      for (const s of [-1, 1]) for (const t of [0.72, 1.35]) g.box({ w: 0.24, h: h + 0.5, d: 0.09, x: s * (t + 0.05), y: y - 0.2, z: 0.045, open: 'k' });
      g.box({ w: 3.1, h: 0.16, d: 0.13, y: y + h + 0.3, z: 0.065, open: 'k' });
    }
    g.window({ x: 0, y, w: 1.2, h, z: 0.02, reveal: 0, bars: [2, 3], frameMat: m.frame, sill: false, surround: false, lit: 0.4 });
    g.pop();
    for (const s of [-1, 1]) {
      g.push().at(x + (s * w) / 2, 0, d / 2).rotY(s * 90);
      g.window({ x: 0, y, w: 0.6, h, z: 0.02, reveal: 0, bars: [1, 3], frameMat: m.frame, sill: false, surround: false, lit: 0.4 });
      g.pop();
    }
  }
  g.mat(m.stone);
  // the arch with a coat of arms between the floors
  g.push().at(x, 0, d);
  ring(g, { x: 0, y0: mid - 0.5, ys: mid - 0.5, a: 0.85, h: 0.85, w: 0.34, k: 3, proj: 0.14, jamb: false });
  if (g.near) {
    g.push().at(0, mid - 0.1, 0.05).scale(0.42, 0.48, 0.12);
    g.ball({ r: 1, segments: 8, rings: 5 });
    g.pop();
    for (const s of [-1, 1]) for (const [dx, dy, a] of [[0.45, 0.2, 35], [0.5, -0.12, -20], [0.28, 0.42, 60]]) {
      g.push().at(s * dx, mid - 0.1 + dy, 0.04).rotZ(s * a).scale(0.24, 0.09, 0.09);
      g.ball({ r: 1, segments: 6, rings: 4 });
      g.pop();
    }
    for (let i = -2; i <= 2; i++) g.extrude({ pts: [[i * 0.58 - 0.15, 6.32], [i * 0.58 - 0.15, 6.08], [i * 0.58, 5.94], [i * 0.58 + 0.15, 6.08], [i * 0.58 + 0.15, 6.32]], z0: 0, z1: 0.07, back: false });
  }
  g.pop();
  // the brackets it hangs on
  for (const s of [-1, 1]) {
    g.push().at(x + s * 1.05, y0, 0).rotY(-90);
    g.extrude({ pts: g.near ? [[0, 0], [d - 0.05, 0], [d - 0.05, -0.3], [d - 0.3, -0.5], [d - 0.28, -0.85], [d - 0.55, -1.05], [d - 0.75, -1.5], [0.3, -1.62], [0.25, -1.9], [0, -1.95]] : [[0, 0], [d - 0.05, 0], [0, -1.9]], z0: -0.2, z1: 0.2 });
    g.pop();
  }
  // the balcony on top, the side balconies on quarter arches
  g.mat(m.bay);
  g.face([[x - w / 2, y1, d], [x + w / 2, y1, d], [x + w / 2, y1, 0], [x - w / 2, y1, 0]]);
  g.mat(m.stone);
  balusters(g, [[x - w / 2 - 0.05, 0.1], [x - w / 2 - 0.05, d], [x + w / 2 + 0.05, d], [x + w / 2 + 0.05, 0.1]], { y: y1, h: 1.15, post: 0.3, thick: 0.24, base: 0.12, rail: 0.18, pitch: 0.32, ball: g.near ? 0.16 : 0, bays: 1 });
  g.mat(m.bay);
  for (const s of [-1, 1]) {
    const c = x + s * (w / 2 + 0.55);
    g.box({ w: 1.1, h: 1.25, d: 0.85, x: c, y: mid - 0.1, z: 0.425, open: 'kb' });
    g.push().at(c, mid - 0.1, 0).rotY(-90);
    g.extrude({ pts: [[0, 0], [0.85, 0], ...(g.near ? [[0.8, -0.35], [0.62, -0.62], [0.35, -0.8]] : [[0.62, -0.62]]), [0, -0.85]], z0: -0.55, z1: 0.55 });
    g.pop();
  }
}

export { arc };
