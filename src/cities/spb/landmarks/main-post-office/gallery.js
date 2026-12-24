/**
 * The gallery over Pochtamtskaya Street (Albert Cavos, 1859): a wide basket arch for the carriages between two passages for people on
 * foot, over it five arched windows between coupled Corinthian pilasters, the world clock in the middle one, on the attic «ПОЧТАМТЪ».
 *
 * Frame of `side`: x along a long side from left to right (0 at the house opposite), z out of it. The western side is its mirror image.
 */
import { onRun } from '../../../../world/landmark/ext/south-west/common.js';
import { TRANSOM } from '../../../../world/landmark/glazing.js';
import { GALLERY, len } from './plan.js';

export const G = {
  len: len(GALLERY.K, GALLERY.J), deep: len(GALLERY.J, GALLERY.J2), a: 2.35, b: 15.35, c: 8.85,
  arch: { r: 4.55, spring: 2.45, crown: 4.75 }, walks: [[0.5, 1.95], [15.62, 17.5]], walkH: 3.35,
  string: 5.8, floor: 6.12, sill: 6.65, spring: 9.42, r: 0.675, axes: [4.55, 6.7, 8.85, 11, 13.15], cap: 10.65, top: 11.9, roof: 12.2, sign: { w: 6.1, h: 1.25 },
};
const WING = 0.12;
const WINGS = [{ x: 1.18, w: 1.12 }, { x: 16.72, w: 1.3 }];

/** The basket arch grown by `d`, from the left springing over the crown. */
function basket(d, n) {
  const { r, spring, crown } = G.arch, out = [];
  for (let i = 0; i <= n; i++) {
    const t = Math.PI - (Math.PI * i) / n;
    out.push([G.c + (r + d) * Math.cos(t), spring + (crown - spring + d) * Math.sin(t)]);
  }
  return out;
}

function lower(g, M) {
  const n = g.seg(26, 14, 8), { a, b } = G, arc = basket(0, n), l = arc[0][0], r = arc[n][0];
  g.mat(M.wall);
  g.face([[a, 0, 0], [l, 0, 0], ...arc.map((p) => [p[0], p[1], 0]), [r, 0, 0], [b, 0, 0], [b, G.floor, 0], [a, G.floor, 0]], { concave: true });
  [[0, a], [b, G.len]].forEach(([x0, x1], i) => {
    const [p, q] = G.walks[i], h = G.walkH, z = -WING;
    g.face([[x0, 0, z], [p, 0, z], [p, h, z], [q, h, z], [q, 0, z], [x1, 0, z], [x1, G.floor, z], [x0, G.floor, z]], { concave: true });
  });
  g.quad([b, 0, 0], [b, 0, -WING], [b, G.cap, -WING], [b, G.cap, 0]);
  g.quad([a, 0, -WING], [a, 0, 0], [a, G.cap, 0], [a, G.cap, -WING]);
}

/** The inner faces of the three passages from side to side. */
function tunnels(g, M) {
  const n = g.seg(26, 14, 8), z0 = 0, z1 = -G.deep, arc = basket(0, n), way = [[arc[0][0], -0.3], ...arc, [arc[n][0], -0.3]];
  g.mat(M.wall);
  const run = (pts, a, b) => { for (let i = 0; i + 1 < pts.length; i++) { const p = pts[i], q = pts[i + 1]; g.quad([p[0], p[1], b], [q[0], q[1], b], [q[0], q[1], a], [p[0], p[1], a]); } };
  run(way.slice().reverse(), z1, z0);
  for (const [p, q] of G.walks) run([[q, -0.3], [q, G.walkH], [p, G.walkH], [p, -0.3]], z1 + WING, z0 - WING);
  for (const [x, s] of [[0, -1], [G.len, 1]]) {
    const p = [x, 0, -WING], q = [x, 0, z1 + WING], r = [x, G.top, z1 + WING], t = [x, G.top, -WING];
    if (s < 0) g.quad(q, p, t, r);
    else g.quad(p, q, r, t);
  }
  // granite at the foot of the piers
  g.mat(M.base);
  const feet = [[0, G.walks[0][0]], [G.walks[0][1], arc[0][0]], [arc[n][0], G.walks[1][0]], [G.walks[1][1], G.len]];
  for (const [p, q] of feet) {
    const wing = p === 0 || q === G.len, o = p === 0 ? 0 : 0.05, e = q === G.len ? 0 : 0.05, d = G.deep + (wing ? -2 * WING : 0) + 0.12;
    g.box({ w: q - p + o + e, h: 0.85, d, x: (p - o + q + e) / 2, y: -0.3, z: -G.deep / 2, open: 'b' });
  }
}

/** A raised cream frame round a panel. */
function frame(g, x0, x1, y0, y1, t = 0.1, d = 0.045, z = 0) {
  const box = (w, h, x, y) => g.box({ w, h, d, x, y, z: z + d / 2, open: 'k' });
  box(x1 - x0, t, (x0 + x1) / 2, y0);
  box(x1 - x0, t, (x0 + x1) / 2, y1 - t);
  for (const x of [x0 + t / 2, x1 - t / 2]) box(t, y1 - y0 - 2 * t, x, y0 + t);
}

function dressing(g, M) {
  const n = g.seg(26, 12, 8), { a, b, c } = G;
  g.mat(M.trim);
  // the archivolt with its jambs, the scrolled keystone, the framed panels of the piers
  const o = basket(0.42, n), i = basket(0, n);
  g.extrude({ pts: [[o[0][0], 0.6], ...o, [o[n][0], 0.6], [i[n][0], 0.6], ...i.slice().reverse(), [i[0][0], 0.6]], z0: 0, z1: 0.07, back: false });
  if (g.near) {
    const o2 = basket(0.5, n), i2 = basket(0.36, n);
    g.extrude({ pts: [[o2[0][0], 0.6], ...o2, [o2[n][0], 0.6], [i2[n][0], 0.6], ...i2.slice().reverse(), [i2[0][0], 0.6]], z0: 0.05, z1: 0.12, back: false });
  }
  g.extrude({ pts: [[c - 0.42, 4.745], [c + 0.42, 4.745], [c + 0.6, G.string], [c - 0.6, G.string]], z0: 0, z1: 0.2, back: false });
  if (!g.near) return;
  for (const x of [-0.3, 0, 0.3]) g.box({ w: 0.15, h: 0.95, d: 0.1, x: c + x, y: 4.78, z: 0.22, open: 'k' });
  g.push().at(c, 5.56, 0.24).rotZ(90).cyl({ r: 0.17, h: 1.16, y: -0.58, segments: 12 }).pop();
  for (const [p, q] of [[a + 0.16, 3.72], [13.98, b - 0.16]]) frame(g, p, q, 0.95, 5.1);
  // the spandrels
  for (const s of [-1, 1]) {
    const x0 = c + s * 5.0, x1 = c + s * 1.15, y = 5.42;
    g.box({ w: Math.abs(x1 - x0), h: 0.08, d: 0.04, x: (x0 + x1) / 2, y, z: 0.02, open: 'k' });
    g.box({ w: 0.08, h: 1.2, d: 0.04, x: x0, y: y - 1.12, z: 0.02, open: 'k' });
  }
  // the lintels of the footways
  G.walks.forEach(([p, q]) => {
    const z = -WING;
    g.box({ w: q - p + 0.4, h: 0.16, d: 0.14, x: (p + q) / 2, y: G.walkH + 0.32, z: z + 0.07, open: 'k' });
    g.box({ w: q - p + 0.3, h: 0.3, d: 0.05, x: (p + q) / 2, y: G.walkH + 0.02, z: z + 0.025, open: 'k' });
    for (const x of [p - 0.08, q + 0.08]) g.box({ w: 0.16, h: G.walkH - 0.55, d: 0.05, x, y: 0.57, z: z + 0.025, open: 'k' });
    frame(g, p + 0.1, q - 0.1, 4.25, 5.3, 0.08, 0.04, z);
  });
}

function windows(g, k, M, clock) {
  const { a, b, len: L, floor, cap, r, spring, sill } = G, h = spring + r - sill;
  g.mat(M.wall);
  const cut = [a, ...G.axes.slice(1).map((x, i) => (x + G.axes[i]) / 2), b];
  if (g.near) G.axes.forEach((x, i) => g.wallOpenings({ x0: cut[i], y0: floor, w: cut[i + 1] - cut[i], h: cap - floor, holes: [{ x, y: sill, w: 2 * r, h, head: 'round' }] }));
  else g.quad([a, floor, 0], [b, floor, 0], [b, cap, 0], [a, cap, 0]);
  [[0, a], [b, L]].forEach(([x0, x1], i) => {
    const w = WINGS[i], y1 = sill + 2.6;
    if (g.near) g.wallOpenings({ x0, y0: floor, w: x1 - x0, h: cap - floor, z: -WING, holes: [{ x: w.x, y: sill, w: w.w, h: 2.6 }] });
    else g.quad([x0, floor, -WING], [x1, floor, -WING], [x1, cap, -WING], [x0, cap, -WING]);
    g.push().at(w.x, 0, -WING).mat(M.wall).window({ w: w.w, h: 2.6, y: sill, reveal: 0.25, frame: 0.08, bars: [2, g.mid ? TRANSOM : 3], frameMat: M.frame, lit: 0.5, trimMat: M.trim, sill: { h: 0.12, proj: 0.12 }, surround: { type: 'band', w: 0.2, proj: 0.06 } });
    const hw = w.w / 2 + 0.32;
    g.mat(M.trim).box({ w: 2 * hw - 0.1, h: 0.26, d: 0.08, y: y1 + 0.24, z: 0.04, open: 'k' });
    if (!g.far) g.pediment({ w: 2 * hw - 0.2, rise: 0.4, y: y1 + 0.6, z: 0.03, cornice: { h: 0.11, proj: 0.13 }, recess: 0.02, depth: 0.03 });
    g.box({ w: 2 * hw + 0.06, h: 0.1, d: 0.19, y: y1 + 0.5, z: 0.095, open: 'k' });
    g.pop();
  });
  const win = g.part((p) => p.mat(M.trim).window({ w: 2 * r, h, head: 'round', reveal: 0.28, frame: 0.08, bars: [2, p.mid ? TRANSOM : 4], frameMat: M.frame, lit: 0.7, glass: 'hall', sill: { h: 0.12, proj: 0.12 }, surround: { type: 'band', w: 0.22, proj: 0.07 } }));
  G.axes.forEach((x, i) => { if (!(clock && i === 2)) g.put(win, x, sill, 0); });
  // the piers of the arches with their little capitals, the coupled pilasters at the ends
  g.mat(M.trim);
  for (const x of [...cut.slice(1, -1), G.axes[0] - r - 0.4, G.axes[4] + r + 0.4]) {
    g.box({ w: 0.42, h: spring - floor - 0.26, d: 0.1, x, y: floor + 0.1, z: 0.05, open: 'kt' });
    g.box({ w: 0.6, h: 0.2, d: 0.16, x, y: spring - 0.17, z: 0.08, open: 'k' });
    if (g.near) g.box({ w: 0.5, h: 0.07, d: 0.13, x, y: spring - 0.3, z: 0.065, open: 'k' });
  }
  for (const x of [a + 0.27, a + 0.82, b - 0.82, b - 0.27]) g.pilaster({ x, y: floor, z: 0, w: 0.4, h: cap - floor, proj: 0.15, order: 'corinthian', mat: M.trim, capMat: M.trim, baseMat: M.trim });
}

/** The clock of the world: the hands over a small dial show local time, the outer ring names cities round the globe. */
function worldClock(g, k, M) {
  const { c, r, spring, sill } = G, y = spring - 0.55, z = 0.02;
  g.mat(M.trim).window({ x: c, w: 2 * r, h: spring + r - sill, y: sill, head: 'round', reveal: 0.28, frame: 0.08, bars: [2, g.mid ? TRANSOM : 4], frameMat: M.frame, lit: 0.7, glass: 'hall', sill: { h: 0.12, proj: 0.12 }, surround: { type: 'band', w: 0.22, proj: 0.07 } });
  g.mat(M.frame).box({ w: 2 * r - 0.06, h: 0.62, d: 0.3, x: c, y: y - 1.28, z: -0.08, open: 'k' });
  g.push().at(c, y, z).rotX(90).mat(M.frame).lathe({ profile: [[0.74, -0.2], [0.76, 0], [0.74, 0.08], [0.69, 0.1], [0.66, 0.05], [0.4, 0.05]], segments: g.seg(40, 16) }).pop();
  if (g.near) {
    g.push().at(c, y, z).rotX(90).mat(M.dial).lathe({ profile: [[0.655, 0.05], [0.655, 0.06], [0.42, 0.06]], segments: 40 }).pop();
    const names = ['МОСКВА', 'БАГДАД', 'БАКУ', 'ОМСК', 'ДЕЛИ', 'ПЕКИН', 'ТОКИО', 'СИДНЕЙ', 'ГОНОЛУЛУ', 'НЬЮ-ЙОРК', 'РИО', 'ЛОНДОН'];
    names.forEach((t, i) => g.push().at(c, y, z + 0.065).rotZ(-i * 30).text({ text: t, h: 0.052, w: 0.25, y: 0.53, font: 'sans', bold: true, mat: M.ink }).pop());
  }
  g.clock({ r: 0.42, x: c, y, z: z + 0.04, face: '#F3F1EA', ink: '#1E1C1A', numerals: 'arabic', rimMat: M.gilt });
}

function crown(g, M) {
  const { a, b, c, len: L, cap, top, roof, sign } = G;
  const path = [[0, -WING], [a, -WING], [a, 0], [b, 0], [b, -WING], [L, -WING]];
  if (g.far) g.mat(M.trim).sweep({ path, y: 0, profile: [[0, cap], [0.1, 11.4], [0.5, 11.55], [0.5, top], [-0.2, top]], caps: false });
  else g.mat(M.trim).entablature({ path, y: cap, h: top - cap, order: 'corinthian', proj: 0.5, dentils: g.near ? true : 'flat', mat: M.trim, friezeMat: M.wall });
  g.mat(M.trim).sweep({ path, y: 0, profile: [[-0.02, G.string], [0.06, G.string + 0.02], [0.1, G.string + 0.12], [0.26, G.string + 0.18], [0.26, G.string + 0.28], [0, G.floor + 0.02]], caps: false });
  // the low parapet on the lead of the cornice, the board with the word
  g.mat(M.metal);
  for (const [x0, x1, z] of [[0, a, 0.04 - WING], [a, b, 0.04], [b, L, 0.04 - WING]]) g.quad([x0, top - 0.015, z], [x1, top - 0.015, z], [x1, top - 0.015, -0.3], [x0, top - 0.015, -0.3]);
  g.mat(M.wall).box({ w: L, h: roof - top + 0.05, d: 0.3, x: L / 2, y: top - 0.02, z: -0.42, open: 'bk' });
  g.mat(M.metal).box({ w: L, h: 0.05, d: 0.4, x: L / 2, y: roof, z: -0.42 });
  g.mat(M.wall).box({ w: sign.w, h: sign.h - 0.14, d: 0.34, x: c, y: top - 0.02, z: -0.09 });
  g.mat(M.trim).box({ w: sign.w + 0.24, h: 0.13, d: 0.5, x: c, y: top + sign.h - 0.16, z: -0.09 });
  g.box({ w: sign.w + 0.12, h: 0.1, d: 0.4, x: c, y: top - 0.02, z: -0.09, open: 'b' });
  if (g.far) return;
  const y = top + 0.33;
  if (g.near) for (const [dx, dy] of [[-0.028, -0.028], [0.028, -0.028], [-0.028, 0.028], [0.028, 0.028]]) g.text({ text: 'ПОЧТАМТЪ', h: 0.6, w: 5.5, x: c + dx, y: y + dy, z: 0.09, bold: true, mat: M.white });
  g.text({ text: 'ПОЧТАМТЪ', h: 0.6, w: 5.5, x: c, y, z: 0.1, bold: true, mat: M.blue });
}

export function gallery(g, k, M) {
  const { K, J, J2, K2 } = GALLERY, L = G.len;
  const side = (clock) => {
    lower(g, M);
    if (!g.far) dressing(g, M);
    windows(g, k, M, clock);
    crown(g, M);
    if (clock && !g.far) worldClock(g, k, M);
  };
  onRun(g, K, J, () => { side(true); tunnels(g, M); g.mat(M.metal).quad([0, G.roof - 0.1, -0.4], [L, G.roof - 0.1, -0.4], [L, G.roof - 0.1, -G.deep + 0.4], [0, G.roof - 0.1, -G.deep + 0.4]); });
  // the mirror image to the west: x runs from the other end
  onRun(g, J2, K2, (l) => { g.push().at(l, 0, 0).scale(-1, 1, 1); west(g, () => side(false)); g.pop(); });
}

/** Letters must not be mirrored: on the western side they are written in a frame turned back. */
function west(g, fn) {
  const text = g.text;
  g.text = (o) => { g.push().at(2 * (o.x || 0), 0, 0).scale(-1, 1, 1); text.call(g, o); g.pop(); return g; };
  try { fn(); } finally { delete g.text; }
}
