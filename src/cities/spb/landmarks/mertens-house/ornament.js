/**
 * The carved and forged pieces of the Mertens House front (mertens-house.js): relief panels with garlands, the scroll
 * consoles with a figure over the arches, the leafy capitals of the piers, the portals of the shops. Pure, worker-safe.
 */

const TAU = Math.PI * 2;

/**
 * A curved skin over rows of points `rows[i][j] = [x, y, z]` with smooth normals; `flip` turns the outside round.
 * The outside is where `d/dj x d/di` points.
 */
export function skin(g, rows, flip = false) {
  const n = rows.length, m = rows[0].length, id = [];
  const P = (i, j) => rows[Math.max(0, Math.min(n - 1, i))][Math.max(0, Math.min(m - 1, j))];
  let u = 0;
  for (let i = 0; i < n; i++) {
    id.push([]);
    if (i) u += Math.hypot(...[0, 1, 2].map((k) => rows[i][0][k] - rows[i - 1][0][k]));
    let v = 0;
    for (let j = 0; j < m; j++) {
      const a = P(i + 1, j), b = P(i - 1, j), c = P(i, j + 1), d = P(i, j - 1), p = rows[i][j];
      const s = [a[0] - b[0], a[1] - b[1], a[2] - b[2]], t = [c[0] - d[0], c[1] - d[1], c[2] - d[2]];
      let N = [t[1] * s[2] - t[2] * s[1], t[2] * s[0] - t[0] * s[2], t[0] * s[1] - t[1] * s[0]];
      const l = (flip ? -1 : 1) * (Math.hypot(...N) || 1);
      N = N.map((q) => q / l);
      if (j) v += Math.hypot(p[0] - rows[i][j - 1][0], p[1] - rows[i][j - 1][1], p[2] - rows[i][j - 1][2]);
      id[i].push(g.vert(p[0], p[1], p[2], N[0], N[1], N[2], u, v));
    }
  }
  for (let i = 0; i + 1 < n; i++) {
    for (let j = 0; j + 1 < m; j++) {
      const a = id[i][j], b = id[i + 1][j], c = id[i + 1][j + 1], d = id[i][j + 1];
      if (flip) { g.tri(a, b, c); g.tri(a, c, d); } else { g.tri(a, c, b); g.tri(a, d, c); }
    }
  }
}

/** An egg `a` x `b` x `c` (half axes) about a point, turned by `rot` degrees in the plane of the wall. */
function egg(g, x, y, z, a, b, c, rot = 0, n = 6) {
  g.push().at(x, y, z).rotZ(rot).scale(a, b, c);
  g.ball({ r: 1, segments: n, rings: 4 });
  g.pop();
}

/** A spiral of acanthus: a stem that rolls up and leaves that spring from its back. `s` = 1 or -1 mirrors it. */
function scroll(g, { x, y, r, from, turn, s = 1, z = 0, k = 1 }) {
  const path = [], radii = [], n = 16;
  for (let i = 0; i <= n; i++) {
    const t = i / n, a = ((from + turn * t) * Math.PI) / 180, q = r * (1 - 0.82 * t ** 0.8);
    path.push([x + s * q * Math.cos(a), y + q * Math.sin(a), z + 0.05 + 0.06 * t]);
    radii.push(0.07 * k * (1 - 0.35 * t));
  }
  g.tube({ path, radii, segments: 5 });
  egg(g, path[n][0], path[n][1], z + 0.12, 0.1 * k, 0.1 * k, 0.08);
  for (const t of [0.02, 0.12, 0.23, 0.35, 0.48]) {
    const a = ((from + turn * t) * Math.PI) / 180, q = r * (1 - 0.82 * t ** 0.8), out = 0.1 * k;
    const px = x + s * (q + out) * Math.cos(a), py = y + (q + out) * Math.sin(a);
    const lean = (a * 180) / Math.PI + (turn > 0 ? -38 : 38);
    egg(g, px, py, z + 0.05, 0.17 * k, 0.07 * k, 0.085, s > 0 ? lean : 180 - lean, 5);
  }
}

/** The face of a mask on the wall, `h` high: brow, eyes, nose, beard or mane in lobes round it. */
function mask(g, x, y, z, h, mane = 9) {
  egg(g, x, y, z, h * 0.33, h * 0.45, h * 0.3, 0, 8);
  egg(g, x, y - h * 0.02, z + h * 0.3, h * 0.07, h * 0.16, h * 0.09, 0, 5);
  egg(g, x, y - h * 0.24, z + h * 0.24, h * 0.13, h * 0.05, h * 0.07, 0, 5);
  for (const s of [-1, 1]) egg(g, x + s * h * 0.15, y + h * 0.14, z + h * 0.24, h * 0.12, h * 0.045, h * 0.06, s * 12, 5);
  for (let i = 0; i < mane; i++) {
    const a = (-60 + (300 * i) / (mane - 1)) * (Math.PI / 180);
    egg(g, x + Math.cos(a) * h * 0.38, y + Math.sin(a) * h * 0.46, z + h * 0.04, h * 0.2, h * 0.1, h * 0.12, (a * 180) / Math.PI + 25, 5);
  }
}

/**
 * The carved field between two windows of the top storey, origin = the middle of its sill on the wall: a framed panel
 * with a string of pearls, a mask between two rolling acanthus stems, and over it a garland hung from a small mask.
 */
export function panel(g, { w, h, top, m }) {
  const e = 0.07;
  g.mat(m.carved);
  if (!g.near) {
    g.ao(0.74);
    g.box({ w: w - 2 * e, h: h - 2 * e, d: 0.03, y: e, z: 0.015, open: 'kb' });
    g.ao(0.9);
    g.box({ w: w * 0.62, h: h * 0.42, d: 0.1, y: h * 0.3, z: 0.05, open: 'k' });
    g.box({ w: w * 0.8, h: 0.16, d: 0.09, y: top - 0.5, z: 0.045, open: 'k' });
    g.ao(1);
    return;
  }
  // the frame, and the field sunk in it
  g.mat(m.stone);
  g.sweepV({ path: [[-w / 2 + e, e], [-w / 2 + e, h - e], [w / 2 - e, h - e], [w / 2 - e, e]], closed: true, profile: [[0, 0], [0.04, 0.02], [0.12, 0.05], [0.12, 0.12], [0, 0.12]], z: 0 });
  g.mat(m.carved);
  g.ao(0.45);
  g.quad([-w / 2 + e, e, 0.012], [w / 2 - e, e, 0.012], [w / 2 - e, h - e, 0.012], [-w / 2 + e, h - e, 0.012]);
  g.ao(0.92);
  const pearl = g.part((p) => p.ball({ r: 0.036, segments: 5, rings: 3 }));
  const iw = w - 2 * e - 0.1, ih = h - 2 * e - 0.1, nx = Math.round(iw / 0.095), ny = Math.round(ih / 0.095);
  for (let i = 0; i <= nx; i++) for (const y of [e + 0.05, h - e - 0.05]) g.put(pearl, -iw / 2 + (iw * i) / nx, y, 0.025);
  for (let i = 1; i < ny; i++) for (const s of [-1, 1]) g.put(pearl, (s * iw) / 2, e + 0.05 + (ih * i) / ny, 0.025);
  const cy = h * 0.5;
  mask(g, 0, cy - 0.02, 0.08, 0.56);
  for (const s of [-1, 1]) {
    scroll(g, { x: s * 0.56, y: cy + 0.12, r: 0.3, from: 195, turn: -480, s });
    scroll(g, { x: s * 0.72, y: cy - 0.33, r: 0.17, from: 60, turn: 420, s, k: 0.75 });
    scroll(g, { x: s * 0.33, y: cy - 0.38, r: 0.15, from: 20, turn: 400, s, k: 0.7 });
    egg(g, s * 0.24, cy + 0.4, 0.06, 0.2, 0.08, 0.08, s * 28, 5);
    egg(g, s * 0.86, cy + 0.42, 0.06, 0.15, 0.07, 0.07, s * -35, 5);
  }
  // the garland under the cornice
  const y1 = top - 0.12;
  mask(g, 0, y1 - 0.22, 0.08, 0.36, 7);
  for (const s of [-1, 1]) {
    g.garland([s * 0.12, y1 - 0.12, 0.09], [s * (w / 2 - 0.16), y1, 0.09], 0.24, 0.11);
    egg(g, s * (w / 2 - 0.15), y1 - 0.17, 0.05, 0.05, 0.2, 0.05);
    egg(g, s * (w / 2 - 0.15), y1 + 0.02, 0.06, 0.08, 0.08, 0.05);
  }
}

/** Outline of a scroll console from the side: `[forward, up]`, the wall at 0, `h` high, `a` deep on top. */
function consoleSide(h, a, n) {
  const pts = [[0, 0], [a * 0.34, 0]];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    pts.push([a * (0.36 + 0.5 * t ** 1.7 + 0.1 * Math.sin(t * Math.PI * 2 + Math.PI)), h * (0.06 + 0.88 * t)]);
  }
  pts.push([a * 0.86, h], [0, h]);
  return pts;
}

/**
 * The keystone of an arch: a scroll console `w` wide, `h` high from the origin (its foot, on the wall) with a small
 * figure standing before it on a cloud, a lion cub at the knees.
 */
export function keyConsole(g, { w, h, m, seed = 1 }) {
  const a = 0.66, t = 0.17;
  g.mat(m.stone);
  if (g.far) {
    g.box({ w, h, d: a * 0.7, z: a * 0.35, open: 'k' });
    return;
  }
  // the body of the scroll, and the two bands with volutes that stand before it at the sides
  g.push().rotY(-90);
  g.extrude({ pts: consoleSide(h, a - 0.16, g.near ? 10 : 4), z0: -w / 2 + t, z1: w / 2 - t, smooth: true });
  for (const s of [-1, 1]) g.extrude({ pts: consoleSide(h, a, g.near ? 14 : 5), z0: s > 0 ? w / 2 - t : -w / 2, z1: s > 0 ? w / 2 : -w / 2 + t, smooth: true });
  g.pop();
  for (const s of [-1, 1]) {
    for (const [r, y, z] of [[0.3, h - 0.3, a * 0.72], [0.17, 0.2, a * 0.42]]) {
      g.push().at(s * (w / 2 - t / 2), y, z).rotZ(90);
      g.cyl({ r, h: t + 0.05, y: -t / 2 - 0.025, segments: g.seg(18, 8) });
      if (g.near) {
        for (const e of [-1, 1]) {
          g.torus({ R: r - 0.04, r: 0.035, y: e * (t / 2 + 0.03), segments: 18, sides: 5 });
          g.torus({ R: r * 0.45, r: 0.03, y: e * (t / 2 + 0.03), segments: 12, sides: 5 });
          g.ball({ r: r * 0.24, y: e * (t / 2 + 0.03), segments: 7, rings: 4 });
        }
      }
      g.pop();
    }
  }
  g.box({ w: w + 0.06, h: 0.1, d: a - 0.1, y: h - 0.02, z: (a - 0.1) / 2, open: 'k' });
  if (!g.near) {
    g.mat(m.carved);
    g.box({ w: w * 0.42, h: h * 0.72, d: 0.3, y: h * 0.08, z: a * 0.72, open: 'k' });
    g.ball({ r: 0.45, y: -0.02, z: a * 0.5, segments: 8, rings: 5 });
    return;
  }
  // the beads on the bands
  const bead = g.part((p) => p.ball({ r: 0.045, segments: 5, rings: 3 }));
  const side = consoleSide(h, a, 14);
  for (let i = 3; i < 14; i++) for (const s of [-1, 1]) g.put(bead, s * (w / 2 - t / 2), side[i][1], side[i][0]);
  g.mat(m.carved);
  for (const [x, y, r] of [[0, -0.06, 0.3], [-0.3, 0.02, 0.22], [0.3, 0.03, 0.23], [-0.15, -0.14, 0.2], [0.17, -0.12, 0.2], [-0.46, 0.06, 0.14], [0.46, 0.07, 0.14]]) egg(g, x, y, a * 0.6, r, r * 0.68, r * 1.05, 0, 8);
  g.push().at(0, 0.1, a * 0.72).rotY(seed % 2 ? 9 : -9);
  g.figure({
    h: 1.72, dress: 'hipMantle', build: 'strong', hair: 'curls', detail: 'low', seed,
    pose: { armR: { to: [-0.03, 0.85, 0.1], pole: [-0.8, -0.6, 0.1] }, armL: { to: [0.05, 0.8, 0.11], pole: [0.8, -0.6, 0.1] }, legR: [22, 34, 4], legL: [6, 12, 5], look: seed % 2 ? 14 : -14, bow: 16 },
  });
  g.pop();
  g.push().at(seed % 2 ? 0.1 : -0.1, 0.1, a * 0.72 + 0.26);
  cub(g, 0.52);
  g.pop();
}

/** A sitting lion cub `h` high facing +z. */
function cub(g, h) {
  egg(g, 0, h * 0.4, -h * 0.08, h * 0.24, h * 0.34, h * 0.26, 0, 8);
  egg(g, 0, h * 0.74, h * 0.1, h * 0.27, h * 0.26, h * 0.2, 0, 8);
  egg(g, 0, h * 0.74, h * 0.2, h * 0.18, h * 0.19, h * 0.17, 0, 8);
  egg(g, 0, h * 0.66, h * 0.34, h * 0.1, h * 0.08, h * 0.09, 0, 6);
  for (const s of [-1, 1]) {
    egg(g, s * h * 0.17, h * 0.95, h * 0.08, h * 0.07, h * 0.07, h * 0.04, 0, 5);
    egg(g, s * h * 0.13, h * 0.24, h * 0.18, h * 0.08, h * 0.25, h * 0.09, 0, 6);
    egg(g, s * h * 0.14, h * 0.05, h * 0.27, h * 0.09, h * 0.06, h * 0.13, 0, 6);
  }
}

/** The narrow leaf capital of a pier behind a column: `w` wide on the plane z = 0, `d` deep, `h` high from y = 0. */
export function pierCapital(g, { w, d, h, m }) {
  const path = [[-w / 2, -d], [-w / 2, 0], [w / 2, 0], [w / 2, -d]];
  g.mat(m.shaft);
  g.sweep({ path, profile: g.near ? [[0, 0], [0.05, 0.02], [0.05, 0.12], [0.09, 0.14], [0.09, 0.24], [0.02, 0.3], [0, 0.3]] : [[0, 0], [0.09, 0.05], [0.09, 0.24], [0, 0.3]], caps: false });
  if (!g.near) return;
  g.mat(m.carved);
  for (const s of [-1, 1]) {
    // a leaf that rolls over the corner, and the volute above it
    const x = s * (w / 2 - 0.17);
    for (const dx of [-0.12, 0, 0.12]) egg(g, x + dx, h * 0.56, 0.03, 0.06, 0.24, 0.06, -dx * 90, 5);
    g.push().at(s * (w / 2 - 0.02), h * 0.82, -0.02).rotX(90);
    g.torus({ R: 0.09, r: 0.035, y: 0.04, segments: 10, sides: 5 });
    g.pop();
    g.push().at((s * w) / 2, h * 0.55, -d * 0.45).scale(0.05, 0.26, 0.16);
    g.ball({ r: 1, segments: 6, rings: 4 });
    g.pop();
  }
}

/**
 * The portal of a shop: dark painted oak standing out of the glass, a studded frame, a wreath with two winged figures
 * over the door, a hollow cornice. Origin = middle of its foot on the plane of the glass, `w` wide, `h` high.
 */
export function portal(g, { w, h, d, m, glass = 'shop' }) {
  const y1 = h - 0.42, fr = 0.24, dw = w - 2 * fr - 0.02, dh = 2.55, zf = d;
  g.mat(m.oak);
  if (!g.near) {
    g.box({ w, h: h - 0.2, d, z: d / 2, open: 'kb' });
    g.box({ w: w + 0.4, h: 0.2, d: d + 0.2, y: h - 0.2, z: (d + 0.2) / 2, open: 'k' });
    g.mat(m.glass).pane({ x: 0, y: 0.35, w: dw * 0.8, h: dh - 0.5, z: zf + 0.02, bars: [1, 1], frame: m.oak.rgb, glass, drawn: 1 });
    return;
  }
  for (const s of [-1, 1]) {
    g.box({ w: fr, h: y1, d, x: s * (w / 2 - fr / 2), z: d / 2, open: 'k' });
    g.box({ w: fr + 0.06, h: 0.4, d: d + 0.05, x: s * (w / 2 - fr / 2), z: (d + 0.05) / 2, open: 'k' });
  }
  // the panel over the door
  const py = dh + 0.12;
  g.box({ w: w - 2 * fr, h: y1 - py + 0.02, d: d - 0.1, y: py, z: (d - 0.1) / 2, open: 'k' });
  g.box({ w: w - 2 * fr, h: 0.12, d: d - 0.02, y: dh, z: (d - 0.02) / 2, open: 'k' });
  g.sweep({ path: [[-w / 2, 0], [-w / 2, zf], [w / 2, zf], [w / 2, 0]], y: y1, profile: [[0, 0], [0.03, 0.03], [0.05, 0.16], [0.14, 0.28], [0.27, 0.34], [0.27, 0.42], [0, 0.42]], caps: false });
  g.face([[-w / 2 - 0.27, h, zf + 0.27], [w / 2 + 0.27, h, zf + 0.27], [w / 2 + 0.27, h, 0], [-w / 2 - 0.27, h, 0]]);
  const stud = g.part((p) => p.box({ w: 0.075, h: 0.075, d: 0.03, z: 0.015, y: -0.037, open: 'k' }));
  for (const s of [-1, 1]) for (let y = 0.55; y < y1 - 0.08; y += 0.13) g.put(stud, s * (w / 2 - fr / 2), y, zf);
  for (let x = -dw / 2 + 0.07; x < dw / 2; x += 0.13) g.put(stud, x, dh + 0.06, zf - 0.02);
  g.mat(m.bronze);
  const cy = (py + y1) / 2;
  g.push().at(0, cy, d - 0.08).rotX(90);
  g.torus({ R: 0.36, r: 0.05, y: 0, segments: 18, sides: 6 });
  g.torus({ R: 0.28, r: 0.02, y: 0, segments: 16, sides: 4 });
  g.pop();
  for (const s of [-1, 1]) {
    egg(g, s * 0.47, cy + 0.02, d - 0.09, 0.07, 0.24, 0.05, s * 10);
    egg(g, s * 0.43, cy + 0.34, d - 0.08, 0.06, 0.07, 0.05);
    egg(g, s * 0.5, cy + 0.24, d - 0.09, 0.05, 0.18, 0.03, s * -35);
    egg(g, s * 0.36, cy - 0.36, d - 0.09, 0.2, 0.05, 0.04, s * 24);
  }
  g.ball({ r: 0.07, x: 0, y: cy + 0.43, z: d - 0.06, segments: 7, rings: 4 });
  // the door: two glazed leaves behind the frame
  g.mat(m.oak);
  const zd = d - 0.22;
  for (const s of [-1, 1]) g.box({ w: 0.1, h: dh, d: 0.06, x: s * (dw / 2 - 0.05), z: zd, open: 'k' });
  g.box({ w: 0.1, h: dh, d: 0.06, z: zd, open: 'k' });
  g.box({ w: dw, h: 0.34, d: 0.06, z: zd, open: 'k' });
  g.box({ w: dw, h: 0.12, d: 0.06, y: dh - 0.12, z: zd, open: 'k' });
  g.mat(m.brass);
  for (const s of [-1, 1]) g.box({ w: 0.03, h: 0.5, d: 0.04, x: s * 0.1, y: 0.95, z: zd + 0.07 });
  g.mat(m.glass).pane({ x: 0, y: 0.3, w: dw - 0.12, h: dh - 0.4, z: zd - 0.02, bars: [2, 1], frame: m.oak.rgb, glass });
}

export { egg, TAU };
