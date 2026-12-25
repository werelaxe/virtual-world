/**
 * The carved and forged parts of the Tolstoy House (tolstoy-house.js): panels with baskets and garlands, lunettes, vases in
 * niches, obelisks, oval windows, capitals, the lion's mask over the small arches, balconies, doors, lanterns, the band of
 * waves. Every piece is drawn in the plane of a wall: x along it, y up, +z out. Pure, worker-safe.
 */

const TAU = Math.PI * 2;

/** Points of an arc (degrees, 0 = +x, 90 = up) round (x, y). */
export function arcPts(x, y, rx, ry, a0, a1, n) {
  return Array.from({ length: n + 1 }, (_, i) => {
    const a = ((a0 + ((a1 - a0) * i) / n) * Math.PI) / 180;
    return [x + rx * Math.cos(a), y + ry * Math.sin(a)];
  });
}

/** Outline of a round-headed opening from the ground: half width `a`, springing `ys`; counter-clockwise. */
export function arched(x, y0, ys, a, n = 8) {
  return [[x - a, y0], [x + a, y0], ...arcPts(x, ys, a, a, 0, 180, n)];
}

/** A flattened ball: `r` = [x, y, z] radii, turned by `rot` degrees in the plane of the wall. */
export function blob(g, x, y, z, rx, ry, rz, rot = 0, n = 6) {
  g.push().at(x, y, z);
  if (rot) g.rotZ(rot);
  g.scale(rx, ry, rz);
  g.ball({ r: 1, segments: n, rings: Math.max(3, n - 2) });
  g.pop();
}

/** A flat frame of width `t` round a rectangle, `proj` proud of the wall. */
export function frame(g, x, y, w, h, t, proj = 0.03) {
  for (const s of [-1, 1]) g.box({ w: t, h, d: proj, x: x + (s * (w - t)) / 2, y, z: proj / 2, open: 'ktb' });
  for (const yy of [y, y + h - t]) g.box({ w: w - 2 * t, h: t, d: proj, x, y: yy, z: proj / 2, open: 'klr' });
}

/** The panel between the two lower windows of an axis: a smooth field with a basket of flowers and bead strips. */
export function basketPanel(g, { x, y, w = 1.36, h = 1.08, m }) {
  g.mat(m.trim);
  frame(g, x, y, w, h, 0.07, 0.045);
  if (!g.near) return;
  const c = y + h * 0.42;
  g.extrude({ pts: [[x - 0.13, c - 0.2], [x + 0.13, c - 0.2], [x + 0.25, c + 0.06], [x - 0.25, c + 0.06]], z0: 0, z1: 0.07, back: false });
  g.box({ w: 0.56, h: 0.05, d: 0.09, x, y: c + 0.05, z: 0.045, open: 'k' });
  for (const [dx, dy, r] of [[-0.2, 0.17, 0.09], [0, 0.23, 0.12], [0.2, 0.17, 0.09]]) blob(g, x + dx, c + dy, 0.03, r, r, 0.06, 0, 5);
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) g.box({ w: 0.07, h: 0.12, d: 0.05, x: x + s * 0.53, y: y + 0.16 + i * 0.2, z: 0.025, open: 'k' });
}

/** The small panel under an upper window: a bowl between two swags. */
export function garlandPanel(g, { x, y, w = 1.36, h = 0.72, m }) {
  g.mat(m.trim);
  frame(g, x, y, w, h, 0.06, 0.04);
  if (!g.near) return;
  const c = y + h / 2;
  g.extrude({ pts: [[x - 0.06, c - 0.2], [x + 0.06, c - 0.2], [x + 0.2, c + 0.1], [x - 0.2, c + 0.1]], z0: 0, z1: 0.06, back: false });
  for (const s of [-1, 1]) {
    const p = [[0.22, 0.12], [0.34, -0.02], [0.47, 0.03], [0.56, 0.18]];
    for (let i = 0; i < 3; i++) {
      const [a, b] = p[i], [e, f] = p[i + 1];
      g.extrude({ pts: [[x + s * a, c + b - 0.05], [x + s * e, c + f - 0.05], [x + s * e, c + f + 0.05], [x + s * a, c + b + 0.05]], z0: 0, z1: 0.045, back: false });
    }
  }
}

/** The half round field over a window. */
export function lunette(g, { x, y, w = 1.5, m }) {
  const h = 0.42;
  g.mat(m.trim);
  g.extrude({ pts: [[x - w / 2, y], [x + w / 2, y], ...arcPts(x, y, w / 2, h, 20, 160, g.near ? 7 : 4)], z0: 0, z1: 0.05, back: false });
  if (!g.near) return;
  for (let i = 0; i < 5; i++) {
    const a = ((30 + i * 30) * Math.PI) / 180;
    g.push().at(x + 0.33 * Math.cos(a), y + 0.05 + 0.2 * Math.sin(a), 0.05).rotZ((a * 180) / Math.PI - 90);
    g.box({ w: 0.07, h: 0.15, d: 0.03, y: -0.05, z: 0.015, open: 'k' });
    g.pop();
  }
}

/** The smooth eight-cornered field between two windows of the street fronts. */
export function field(g, { x, y, m, w = 1.0, h = 0.66 }) {
  g.mat(m.trim);
  const a = w / 2, b = h / 2;
  g.extrude({ pts: [[-a, -b * 0.45], [-a * 0.72, -b * 0.55], [-a * 0.62, -b], [a * 0.62, -b], [a * 0.72, -b * 0.55], [a, -b * 0.45], [a, b * 0.45], [a * 0.72, b * 0.55], [a * 0.62, b], [-a * 0.62, b], [-a * 0.72, b * 0.55], [-a, b * 0.45]].map((p) => [x + p[0], y + p[1]]), z0: 0, z1: 0.04, back: false });
}

/** Size of the hole that `vaseNiche` needs. */
export const NICHE = { w: 0.78, h: 1.72 };

/** A vase in a round-headed niche (the wall is cut near by); `y` = its floor. */
export function vaseNiche(g, { x, y, m }) {
  if (g.near) {
    g.mat(m.wall);
    g.niche({ x, y, w: NICHE.w, h: NICHE.h, depth: 0.34, segments: 8 });
  }
  g.mat(m.trim);
  g.box({ w: 0.9, h: 0.1, d: 0.2, x, y: y - 0.1, z: 0.1, open: 'k' });
  g.push().at(x, y, g.near ? -0.05 : 0.05);
  const p = [[0.13, 0], [0.15, 0.06], [0.07, 0.14], [0.07, 0.2], [0.2, 0.42], [0.25, 0.66], [0.25, 0.78], [0.16, 0.92], [0.13, 1.0], [0.22, 1.12], [0.2, 1.16]];
  g.lathe({ profile: g.near ? p : [p[0], p[2], p[6], p[8], p[9]], segments: g.near ? 9 : 5, capTop: true });
  if (g.near) for (const s of [-1, 1]) blob(g, s * 0.25, 0.78, 0.02, 0.05, 0.15, 0.05, 0, 5);
  g.pop();
}

/** A stone obelisk on its double base; `y` = the top of the attic. */
export function obelisk(g, x, y, z) {
  g.box({ w: 1.12, h: 0.24, d: 0.72, x, y, z, open: 'b' });
  g.push().at(x, y + 0.24, z).rotY(45);
  g.lathe({ profile: [[0.6, 0], [0.27, 2.14], [0.02, 2.24]], sides: 4, segments: 4 });
  g.pop();
}

/** The oval window between two obelisks with its hanging garlands; `y` = its middle. */
export function ovalWindow(g, { x, y, m, lit = 0.45 }) {
  const rx = 0.58, ry = 0.98, n = g.near ? 16 : 10, pts = arcPts(x, y, rx, ry, 0, 360, n).slice(0, -1);
  const z = g.near ? -0.24 : 0.04;
  if (g.near) {
    g.mat(m.trim);
    g.ao(0.7);
    for (let i = 0; i < n; i++) {
      const p = pts[i], q = pts[(i + 1) % n];
      g.quad([p[0], p[1], 0], [q[0], q[1], 0], [q[0], q[1], z], [p[0], p[1], z]);
    }
    g.ao(1);
  }
  g.mat({ ...m.glass, aux: g.litAux(lit) });
  g.pane({ x, y: y - ry, w: 2 * rx, h: 2 * ry, z, pts, bars: [2, 3], frame: m.frame.rgb, glass: 'none' });
  g.mat(m.trim);
  const o = arcPts(x, y, rx + 0.12, ry + 0.12, 0, 360, n).slice(0, -1);
  if (!g.near) {
    g.face(o.map((p) => [p[0], p[1], 0.02]));
    return;
  }
  g.extrude({ pts: o, holes: [pts], z0: 0, z1: 0.07, back: false });
  g.mat(m.frame);
  g.box({ w: 0.07, h: 2 * ry, d: 0.05, x, y: y - ry, z: z + 0.03, open: 'ktb' });
  for (const s of [-1, 1]) g.box({ w: 0.035, h: 1.62 * ry, d: 0.04, x: x + s * 0.29, y: y - 0.81 * ry, z: z + 0.03, open: 'ktb' });
  for (const t of [-0.5, 0, 0.5]) g.box({ w: 2 * rx * Math.sqrt(1 - t * t), h: 0.04, d: 0.04, x, y: y + t * ry, z: z + 0.03, open: 'klr' });
  g.mat(m.trim);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const t = -0.75 + i * 0.3, xx = x + s * (0.86 - 0.1 * t * t);
      blob(g, xx, y + t * ry, 0.03, 0.13, 0.12, 0.09, s * 20, 5);
    }
  }
}

/** The capital of a pilaster: a fluted neck between two scrolls under a moulded slab. Foot at `y`, 0.72 high. */
export function capital(g, { w, d }) {
  g.box({ w: w + 0.02, h: 0.52, d: d + 0.03, z: (d + 0.03) / 2, open: 'kb' });
  g.box({ w: w + 0.16, h: 0.2, d: d + 0.12, y: 0.52, z: (d + 0.12) / 2, open: 'k' });
  if (!g.near) return;
  for (let i = -2; i <= 2; i++) g.box({ w: 0.075, h: 0.34, d: 0.05, x: i * 0.14, y: 0.05, z: d + 0.05, open: 'k' });
  for (const s of [-1, 1]) {
    g.push().at(s * (w / 2 - 0.07), 0.36, d + 0.03).rotX(90);
    g.cyl({ r: 0.17, h: 0.09, segments: 10 });
    g.cyl({ r: 0.07, h: 0.12, segments: 6 });
    g.pop();
    for (let i = 0; i < 3; i++) blob(g, s * (w / 2 - 0.07), 0.1 - i * 0.14, d + 0.03, 0.07, 0.08, 0.05, 0, 5);
  }
}

/** The relief over a small arch: a cartouche between scrolls with a lion's mask on top; the middle of the arch's crown is (0, 0). */
export function lionCartouche(g) {
  blob(g, 0, 0.42, 0.02, 0.42, 0.34, 0.14, 0, 10); // the shield
  blob(g, 0, 0.8, 0.08, 0.17, 0.19, 0.16, 0, 8); // the mask
  blob(g, 0, 0.72, 0.18, 0.08, 0.08, 0.1, 0, 6);
  for (const s of [-1, 1]) {
    blob(g, s * 0.13, 0.92, 0.05, 0.09, 0.08, 0.09, 0, 5);
    g.push().at(s * 0.46, 0.62, 0).rotX(90);
    g.torus({ R: 0.12, r: 0.045, y: 0.05, segments: 10, sides: 5 });
    g.pop();
    for (const [x, y, rx, ry, a] of [[0.42, 0.2, 0.3, 0.09, 28], [0.62, 0.02, 0.26, 0.09, -18], [0.82, -0.2, 0.16, 0.12, -45], [0.3, 0.86, 0.13, 0.07, -8], [0.52, 0.86, 0.12, 0.07, 6], [0.72, 0.78, 0.09, 0.09, 0], [0.74, 0.55, 0.07, 0.12, 0]]) blob(g, s * x, y, 0.03, rx, ry, 0.08, s * a, 6);
  }
}

/** A console with a scroll that carries the panel over the great arch: foot at 0, 0.95 high. */
export function console(g, w = 0.44) {
  g.push().rotY(-90);
  g.extrude({ pts: [[0, 0], [0.12, 0], [0.2, 0.14], [0.17, 0.42], [0.34, 0.72], [0.38, 0.95], [0, 0.95]], z0: -w / 2, z1: w / 2 });
  g.pop();
  g.box({ w: w + 0.14, h: 0.1, d: 0.46, y: 0.95, z: 0.23, open: 'k' });
}

/** A strip of ornament up a wall: ovals, leaves and rosettes in a frame. */
export function ornamentStrip(g, { x, y, h, w = 0.5, m }) {
  g.mat(m.trim);
  frame(g, x, y, w, h, 0.05, 0.05);
  if (!g.near) {
    g.box({ w: w - 0.24, h: h - 0.3, d: 0.03, x, y: y + 0.15, z: 0.015, open: 'ktb' });
    return;
  }
  const n = Math.max(2, Math.round(h / 0.62));
  for (let i = 0; i < n; i++) {
    const yy = y + ((i + 0.5) * h) / n, k = i % 3;
    if (k === 0) blob(g, x, yy, 0, 0.11, 0.2, 0.07, 0, 6);
    else if (k === 1) for (const s of [-1, 1]) blob(g, x + s * 0.08, yy, 0, 0.06, 0.2, 0.05, s * -26, 5);
    else {
      blob(g, x, yy, 0, 0.13, 0.13, 0.06, 0, 6);
      blob(g, x, yy - 0.2, 0, 0.05, 0.08, 0.05, 0, 5);
    }
  }
}

/** An iron balcony: a slab on two brackets, bars with crosses; `w` wide, `d` deep, floor at `y`. */
export function balcony(g, { x, y, w, d = 0.95, m }) {
  g.mat(m.trim);
  g.box({ w, h: 0.16, d, x, y: y - 0.16, z: d / 2, open: 'k' });
  for (const s of [-1, 1]) {
    g.push().at(x + s * (w / 2 - 0.3), y - 0.16, 0).rotY(-90);
    g.extrude({ pts: [[0, 0], [d * 0.8, 0], [d * 0.7, -0.16], [d * 0.3, -0.26], [0, -0.55]], z0: -0.11, z1: 0.11 });
    g.pop();
  }
  g.mat(m.iron);
  const run = [[x - w / 2 + 0.05, 0.02], [x - w / 2 + 0.05, d - 0.05], [x + w / 2 - 0.05, d - 0.05], [x + w / 2 - 0.05, 0.02]];
  for (const [yy, r] of [[0.1, 0.018], [0.98, 0.026]]) {
    for (let i = 0; i < 3; i++) g.tube({ path: [[run[i][0], y + yy, run[i][1]], [run[i + 1][0], y + yy, run[i + 1][1]]], r, segments: 4 });
  }
  if (!g.near) return;
  const n = Math.round(w / 0.17);
  for (let i = 0; i <= n; i++) g.box({ w: 0.018, h: 0.88, d: 0.018, x: x - w / 2 + 0.05 + ((w - 0.1) * i) / n, y: y + 0.1, z: d - 0.05, open: 'tb' });
  for (const s of [-1, 1]) for (let i = 1; i < 5; i++) g.box({ w: 0.018, h: 0.88, d: 0.018, x: x + s * (w / 2 - 0.05), y: y + 0.1, z: (d * i) / 5, open: 'tb' });
  for (const s of [-1, 1]) for (const e of [-1, 1]) g.tube({ path: [[x + s * w * 0.36 - e * 0.22, y + 0.14, d - 0.03], [x + s * w * 0.36 + e * 0.22, y + 0.94, d - 0.03]], r: 0.014, segments: 3 });
}

/** A six-sided lantern, 1.1 m high at size 1: its top hook is the origin. */
export function lantern(g, m, s = 1) {
  g.push().scale(s, s, s);
  g.mat(m.iron);
  const hex = (r, y) => Array.from({ length: 6 }, (_, i) => [r * Math.cos((TAU * i) / 6), y, r * Math.sin((TAU * i) / 6)]);
  g.cyl({ r: 0.02, h: 0.14, y: -0.14, segments: 4 });
  g.lathe({ profile: [[0.3, -0.36], [0.3, -0.32], [0.1, -0.2], [0.05, -0.13], [0.01, -0.12]], segments: 6, sides: 6 });
  g.lathe({ profile: [[0.02, -1.12], [0.07, -1.06], [0.2, -0.98], [0.22, -0.94]], segments: 6, sides: 6 });
  if (g.near) {
    const a = hex(0.29, -0.34), b = hex(0.215, -0.96);
    for (let i = 0; i < 6; i++) g.tube({ path: [a[i], b[i]], r: 0.016, segments: 4 });
  }
  g.mat(m.lamp);
  g.lathe({ profile: [[0.2, -0.95], [0.27, -0.36]], segments: 6, sides: 6 });
  g.pop();
}

/** A lantern on an arm that stands out of the wall; the arm at `y`. */
export function wallLantern(g, m, x, y) {
  g.mat(m.iron);
  g.tube({ path: [[x, y, 0], [x, y, 0.95]], r: 0.024, segments: 4 });
  if (g.near) {
    g.tube({ path: [[x, y - 0.55, 0.02], [x, y - 0.3, 0.3], [x, y, 0.52]], r: 0.016, segments: 4 });
    g.tube({ path: [[x, y + 0.34, 0.02], [x, y + 0.2, 0.4], [x, y, 0.92]], r: 0.014, segments: 4 });
  }
  g.push().at(x, y, 0.88);
  lantern(g, m, 0.72);
  g.pop();
}

/** The front door of a staircase: fluted limestone jambs with an oval badge, a slab on teeth with a console, urn posts. */
export function doorway(g, { x, y = 0.15, m, w = 1.7, h = 3.1 }) {
  const jw = 0.5, W = w + 2 * jw, top = y + h;
  g.mat(m.stone);
  for (const s of [-1, 1]) {
    const c = x + (s * (w + jw)) / 2;
    g.box({ w: jw, h: h + 0.5, d: 0.18, x: c, y, z: 0.09, open: 'kb' });
    if (g.near) {
      g.box({ w: jw + 0.06, h: 0.95, d: 0.22, x: c, y: 0, z: 0.11, open: 'kb' });
      for (const t of [-0.15, 0, 0.15]) g.box({ w: 0.07, h: h - 1.75, d: 0.03, x: c + t, y: y + 1.1, z: 0.195, open: 'k' });
      blob(g, c, top + 0.05, 0.17, 0.14, 0.26, 0.05, 0, 7);
    }
  }
  g.box({ w, h: 0.5, d: 0.14, x, y: top, z: 0.07, open: 'k' });
  g.box({ w: W + 0.6, h: 0.22, d: 0.62, x, y: top + 0.62, z: 0.31, open: 'k' });
  g.box({ w: W + 0.2, h: 0.14, d: 0.36, x, y: top + 0.48, z: 0.18, open: 'k' });
  g.box({ w: W - 0.6, h: 0.46, d: 0.2, x, y: top + 0.84, z: 0.14, open: 'kb' });
  for (const s of [-1, 1]) g.box({ w: 0.42, h: 0.62, d: 0.34, x: x + (s * (W - 0.2)) / 2, y: top + 0.84, z: 0.2, open: 'kb' });
  if (g.near) {
    g.push().at(x, top - 0.12, 0.1);
    console(g, 0.34);
    g.pop();
    const n = 15;
    for (let i = 0; i < n; i++) g.box({ w: 0.1, h: 0.3, d: 0.05, x: x - (W - 1.0) / 2 + ((W - 1.0) * i) / (n - 1), y: top + 0.92, z: 0.26, open: 'k' });
    for (const s of [-1, 1]) blob(g, x + (s * (W - 0.2)) / 2, top + 1.5, 0.2, 0.26, 0.1, 0.18, 0, 6);
  }
  // the leaves in their recess, glass in their upper halves
  const z = g.near ? -0.35 : 0.03;
  if (g.near) {
    g.ao(0.7);
    g.quad([x - w / 2, y, 0], [x - w / 2, y, z], [x - w / 2, top, z], [x - w / 2, top, 0]);
    g.quad([x + w / 2, y, z], [x + w / 2, y, 0], [x + w / 2, top, 0], [x + w / 2, top, z]);
    g.quad([x - w / 2, top, z], [x + w / 2, top, z], [x + w / 2, top, 0], [x - w / 2, top, 0]);
    g.ao(1);
    g.box({ w: w + 0.3, h: 0.15, d: 1.0, x, y: 0, z: 0.1, open: 'b' });
  }
  g.mat(m.wood);
  g.quad([x - w / 2, y, z], [x + w / 2, y, z], [x + w / 2, top, z], [x - w / 2, top, z]);
  if (g.near) {
    for (const s of [-1, 1]) {
      frame(g.push().at(0, 0, z), x + (s * w) / 4, y + 0.02, w / 2 - 0.02, 2.4, 0.13, 0.05);
      g.box({ w: w / 2 - 0.34, h: 0.62, d: 0.04, x: x + (s * w) / 4, y: y + 0.2, z: 0.02, open: 'k' });
      g.pop();
    }
    g.box({ w, h: 0.12, d: 0.1, x, y: y + 2.42, z: z + 0.05, open: 'klr' });
  }
  g.mat({ ...m.glass, aux: g.litAux(0.9) });
  for (const s of [-1, 1]) g.pane({ x: x + (s * w) / 4, y: y + 1.0, w: w / 2 - 0.3, h: 1.28, z: z + 0.03, bars: [1, 2], frame: m.wood.rgb, glass: 'none', drawn: 1 });
  g.pane({ x, y: y + 2.56, w: w - 0.16, h: h - 2.64, z: z + 0.03, bars: [3, 1], frame: m.wood.rgb, glass: 'none', drawn: 1 });
}

/** The fluted band on the top of a brick pier: `w` wide, foot at `y`, `h` high. */
export function flutes(g, x, y, w, h, m) {
  g.mat(m.trim);
  g.box({ w, h, d: 0.05, x, y, z: 0.025, open: 'k' });
  if (!g.near) return;
  const n = Math.max(2, Math.round(w / 0.24));
  for (let i = 0; i < n; i++) g.box({ w: 0.12, h: h - 0.12, d: 0.05, x: x - w / 2 + (w * (i + 0.5)) / n, y: y + 0.02, z: 0.075, open: 'kb' });
}

/** One crest of the running wave under the top floor, 0.9 m long. */
export function wave(g) {
  const o = [[-0.45, -0.2], [-0.2, -0.14], [0.02, 0.05], [0.14, 0.2], [0.3, 0.2], [0.36, 0.08], [0.27, -0.01], [0.18, 0.06], [0.25, 0.1]];
  for (let i = 0; i + 1 < o.length; i++) {
    const [a, b] = o[i], [c, d] = o[i + 1], l = Math.hypot(c - a, d - b), t = 0.045 - i * 0.003, nx = (-(d - b) / l) * t, ny = ((c - a) / l) * t;
    g.quad([a - nx, b - ny, 0.03], [c - nx, d - ny, 0.03], [c + nx, d + ny, 0.03], [a + nx, b + ny, 0.03]);
  }
}

/** A drainpipe with its sleeves, from `y1` to the pavement. */
export function pipe(g, m, x, y1) {
  g.mat(m.pipe);
  if (!g.near) {
    g.box({ w: 0.18, h: y1 - 0.2, d: 0.18, x, y: 0.2, z: 0.16, open: 'ktb' });
    return;
  }
  g.tube({ path: [[x, y1, 0.42], [x, y1 - 0.35, 0.2], [x, 0.35, 0.2], [x, 0.16, 0.42]], r: 0.095, segments: 7 });
  g.lathe({ profile: [[0.1, 0], [0.2, 0.28], [0.21, 0.42]], x, y: y1 - 0.1, z: 0.4, segments: 7 });
  for (let y = 1.9; y < y1 - 1; y += 2.05) g.cyl({ r: 0.118, h: 0.09, x, y, z: 0.2, segments: 7 });
}
