/**
 * The Mining Institute (Горный институт), Lieutenant Schmidt Embankment 45: A. N. Voronikhin, 1806-1811. A Doric portico
 * of twelve fluted columns without bases after the temples of Paestum, on a broad flight of steps between two stone
 * podiums with groups; a yellow front behind it, a relief frieze on the two blocks beside it, low wings along the river.
 *
 * Measured on four photographs solved together with the mapped outline (docs/style/landmarks.md): local 0,0 is the middle
 * of the mapped front of the portico, +z looks at the river (azimuth 126.5), +x downstream to the harbour. The front and
 * the first windows of the wings are photographed; the rest of the wings repeats them, the yards are plain [E].
 */
import { onRun } from '../../../world/landmark/ext/south-west/common.js';
import { hipBand, upTri } from '../../../world/landmark/ext/nevsky/roof.js';
import { hercules, proserpina } from './mining-institute/groups.js';

const OSM_ID = -2902646;

export const meta = {
  id: 'mining-institute',
  name: 'Горный институт',
  replaces: [OSM_ID],
  at: { e: -2574.375, n: -1093.83 },
  facing: 126.46,
  ground: 'curb',
  radius: 132,
  height: 22,
  midTo: 700,
  clear: [{ x: -18.8, z: 2.5, r: 2.4, props: true }, { x: 18.9, z: 2.2, r: 2.4, props: true }], // the mapped figures: the model has the groups
  glass: { use: 'office', look: [44, 58, 92, 14] },
  flood: { color: '#FFE2B4', strength: 0.42 },
  studio: { detail: [-34, 4, 26, -14, 6, 0] },
};

/** Heights above the pavement [the photographs, ±0.2]. */
export const Y = { floor: 1.63, cap: 10.51, taenia: 11.32, frieze: 12.35, corona: 12.78, tip: 13.9, apex: 20.52, attic: 13.9, wing: 11.8 };
/** The portico: pitch of the twelve columns, their axis, the front of the architrave and half its length, the wall, the podiums. */
export const P = { n: 12, pitch: 3.8, axis: 0.07, front: 0.78, half: 21.53, wall: -3.44, out: 1.09, stand: 4.63, steps: 15.75 };
export const COLS = Array.from({ length: P.n }, (_, i) => (i - 5.5) * P.pitch);

/** The mapped outline, left to right seen from outside. */
const RING = [[-51.2, -77.6], [-74.6, -23.66], [-60.99, -18.11], [-34.25, -8.86], [-34.16, -6.17], [-21.89, -6.46], [-21.53, P.wall], [21.53, P.wall], [21.75, -4.46], [32.33, -4.83], [32.23, -7.61], [71.88, -24.9], [81.64, -47.88], [83.5, -47.26], [90.58, -63.58], [88.8, -64.3], [97.4, -83.24], [95.46, -84.09], [97.52, -88.75], [90.89, -91.69], [88.86, -87.09], [79.46, -91.27], [73.06, -76.64], [70.92, -72.19], [67.03, -73.89], [49.63, -35.35], [29.33, -44.8], [22.3, -29.27], [33.78, -25.18], [13.06, -24.36], [16.03, -30.82], [12.34, -32.46], [18.99, -47.37], [-31.08, -68.77]];
const YARD = [[-52.72, -34.09], [-30.54, -24.22], [-25.88, -35.48], [-4.26, -26.68], [0.07, -37.51], [-43.09, -55.98]];
const FRONT = 19; // edges 0..18 of the ring look at the streets

function palette(k) {
  const { KIND: K, PATTERN: T } = k;
  const white = '#E9E2D0', yellow = '#E6CB86';
  return {
    white: k.mat(K.plaster, white),
    shaft: k.mat(K.stone, '#E4DCC8'),
    shaftFar: k.mat(K.stone, '#E4DCC8', { pattern: T.flutes, param: 20 }),
    yellow: k.mat(K.plaster, yellow),
    deep: k.mat(K.plaster, '#DDB765'), // the wall under the portico
    rustic: k.mat(K.plaster, '#E8D398', { pattern: T.rustic, param: 47 }),
    yard: k.mat(K.plaster, '#DCC48C'),
    plinth: k.mat(K.stone, '#A9A294', { pattern: T.ashlar, param: 60 }),
    podium: k.mat(K.stone, '#B9AE93', { pattern: T.ashlar, param: 24 }),
    slab: k.mat(K.stone, '#A79C88'),
    step: k.mat(K.stone, '#8F8B84'),
    figure: k.mat(K.stone, '#C6B594'),
    relief: k.mat(K.plaster, '#D9D0BA'),
    ground: k.mat(K.plaster, '#B9AB8B'), // behind the figures of the frieze
    dark: k.mat(K.stone, '#4A443B'),
    sheet: k.mat(K.roof, '#6B4038'), // the attics of the blocks, clad like the roof
    oak: k.mat(K.wood, '#5A3E2B'),
    roof: k.mat(K.roof, '#6E4138', { pattern: T.seams, param: 64 }),
    lion: k.mat(K.stone, '#D8CFBB'),
    glass: k.M.glass,
    pipe: k.mat(K.roof, '#D8D2C2'),
  };
}

/* ------------------------------------------------------------------------------------------ the columns */

/** One column without a base: twenty sharp flutes, a spreading echinus, a square slab. Its foot at the origin. */
function column(g, M) {
  const R = 0.735, r = 0.6, h = Y.cap - Y.floor, neck = h - 0.86, ech = h - 0.33, aw = 1.7;
  const at = (t) => R - (R - r) * (0.75 * t + 0.25 * t * t);
  if (g.far) {
    g.mat(M.shaft).lathe({ profile: [[R, 0], [r, neck], [aw / 2 - 0.05, ech]], sides: 5 });
    g.box({ w: aw, d: aw, y: ech, h: h - ech });
    return;
  }
  if (g.mid) g.mat(M.shaftFar).lathe({ profile: [[R, 0], [at(0.5), neck / 2], [r, neck]], segments: 12 });
  else {
    const rows = 5, n = 20;
    g.mat(M.shaft);
    const pt = (i, j, y, rr) => { const a = ((i + j / 3) / n) * Math.PI * 2, q = rr * (j % 3 ? 0.945 : 1); return [Math.sin(a) * q, y, Math.cos(a) * q]; };
    for (let s = 0; s < rows; s++) for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) {
      const y0 = (neck * s) / rows, y1 = (neck * (s + 1)) / rows, a = at(s / rows), b = at((s + 1) / rows);
      g.quad(pt(i, j, y0, a), pt(i, j + 1, y0, a), pt(i, j + 1, y1, b), pt(i, j, y1, b));
    }
  }
  g.mat(M.white).lathe({ profile: g.near ? [[r + 0.01, neck], [r + 0.035, neck + 0.03], [r + 0.035, neck + 0.07], [r + 0.01, neck + 0.1], [r + 0.05, neck + 0.2], [r + 0.14, neck + 0.34], [aw / 2 - 0.03, neck + 0.46], [aw / 2, ech]] : [[r, neck], [r + 0.12, neck + 0.32], [aw / 2, ech]], segments: g.near ? 30 : 12 });
  g.box({ w: aw, d: aw, y: ech, h: h - ech });
}

/** A triglyph with its regula and guttae below; its middle at x = 0 on the plane of the frieze z = 0. */
function triglyph(g, M) {
  const w = 0.84, y0 = Y.taenia, y1 = Y.frieze;
  g.mat(M.white);
  if (g.far) return void g.quad([-w / 2, y0, 0.05], [w / 2, y0, 0.05], [w / 2, y1, 0.05], [-w / 2, y1, 0.05]);
  if (g.near) for (const x of [-0.28, 0, 0.28]) g.box({ w: 0.2, d: 0.1, x, z: 0.05, y: y0, h: y1 - y0 - 0.1, open: 'bt' });
  g.box({ w, d: g.near ? 0.05 : 0.1, z: g.near ? 0.025 : 0.05, y: y0, h: y1 - y0, open: 'bt' });
  if (g.near) {
    g.box({ w: w + 0.04, d: 0.13, z: 0.065, y: y1 - 0.12, h: 0.12, open: 't' });
    g.box({ w, d: 0.12, z: 0.06, y: y0 - 0.2, h: 0.08 });
    for (let i = 0; i < 6; i++) g.box({ w: 0.08, d: 0.09, x: -0.35 + i * 0.14, z: 0.055, y: y0 - 0.27, h: 0.07, open: 't' });
  }
}

/** A mutule under the corona, hung with three rows of drops. */
function mutule(g, M) {
  g.mat(M.white).box({ w: 0.9, d: 0.72, z: P.out - 0.5, y: Y.corona - 0.02, h: 0.12, open: 't' });
  if (g.near) for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) g.box({ w: 0.07, d: 0.09, x: -0.35 + i * 0.14, z: P.out - 0.74 + j * 0.23, y: Y.corona - 0.07, h: 0.05, open: 't' });
}

/** Lion's mask on the gutter over each column. */
function lion(g, M) {
  g.mat(M.lion).push().scale(1, 1.1, 0.4).ball({ r: 0.25, segments: 9 }).pop();
  g.ball({ r: 0.16, y: 0.02, z: 0.07, segments: 9 });
  g.capsule([0, -0.05, 0.1], [0, -0.08, 0.24], 0.09, 0.06);
  for (const x of [-1, 1]) g.ball({ r: 0.045, x: x * 0.13, y: 0.17, z: 0.1, segments: 5 });
}

/* ------------------------------------------------------------------------------------------- the windows */

/** The windows of a front `len` long: `[x, y, w, h, kind]` of each. */
const LOW = { y: 2.27, h: 2.86 }, HIGH = { y: 6.5, h: 2.84 };
function windowsOf(len, n, w = 1.36) {
  const p = len / n, out = [];
  for (let i = 0; i < n; i++) for (const f of [LOW, HIGH]) out.push({ x: p * (i + 0.5), y: f.y, w, h: f.h, low: f === LOW });
  return out;
}

function pane(g, M, h, o = {}) {
  const top = h.y + h.h, round = h.head === 'round';
  if (g.far) return void g.mat(M.glass).quad([h.x - h.w / 2, h.y, 0.04], [h.x + h.w / 2, h.y, 0.04], [h.x + h.w / 2, top - (round ? 0.2 : 0), 0.04], [h.x - h.w / 2, top - (round ? 0.2 : 0), 0.04]);
  g.mat(M.white).window({ x: h.x, y: h.y, z: 0, w: h.w, h: h.h, head: round ? 'round' : 'flat', reveal: 0.3, frame: 0.08, bars: [2, 3], lit: 0.4, surround: o.frame && g.near ? { type: 'band', w: 0.14, proj: 0.06 } : false, sill: g.near ? { h: 0.1, proj: 0.12 } : false, trimMat: M.white });
}

/** A straight cornice on two ends over a window. */
function hood(g, M, x, y, w) {
  g.mat(M.white).box({ w: w + 0.3, d: 0.14, x, z: 0.07, y, h: 0.16 });
  g.box({ w: w + 0.56, d: 0.36, x, z: 0.18, y: y + 0.16, h: 0.14 });
}

function wall(g, x0, x1, y0, y1, holes) {
  if (g.near && holes.length) g.wallOpenings({ x0, y0, w: x1 - x0, h: y1 - y0, z: 0, depth: 0, holes: holes.map((h) => ({ x: h.x, y: h.y, w: h.w, h: h.h, head: h.head || 'flat' })) });
  else g.quad([x0, y0, 0], [x1, y0, 0], [x1, y1, 0], [x0, y1, 0]);
}

/* -------------------------------------------------------------------------------------------- the portico */

function portico(g, k, M) {
  const { half: X, front: Z, out: O, wall: W } = P;
  const col = g.part((p) => column(p, M)), tri = g.part((p) => triglyph(p, M));
  for (const x of COLS) g.put(col, x, Y.floor, P.axis);
  // the engaged columns at the ends of the wall, seen from the side
  for (const s of [-1, 1]) if (!g.far) g.put(col, s * COLS[11], Y.floor, -2.79);

  // the wall under the portico: pilasters behind the columns, two tiers of windows, the door in the middle
  g.push().at(0, 0, W);
  const holes = [];
  for (let i = -5; i <= 5; i++) {
    const x = i * P.pitch;
    if (i) holes.push({ x, y: LOW.y, w: 1.36, h: LOW.h }, { x, y: HIGH.y, w: 1.36, h: 3.28, head: 'round' });
    else holes.push({ x, y: Y.floor, w: 1.8, h: 3.3, door: true });
  }
  g.mat(M.deep);
  wall(g, -X, X, Y.floor, Y.taenia, holes);
  for (const h of holes) {
    if (h.door) {
      if (!g.far) g.mat(M.oak).door({ x: 0, y: h.y, z: 0, w: h.w, h: h.h, head: 'flat', leaves: 2, panels: [1, 3], transom: 0.7 });
      else g.mat(M.dark).quad([-0.9, h.y, 0.04], [0.9, h.y, 0.04], [0.9, h.y + h.h, 0.04], [-0.9, h.y + h.h, 0.04]);
      if (g.near) g.mat(M.yellow).extrude({ pts: [[-0.7, 6.5], [0.7, 6.5], [0.7, 9.78], [-0.7, 9.78]], z0: 0, z1: 0.05, back: false });
    } else pane(g, M, h, { frame: h.head !== 'round' });
    if (!g.far && h.head !== 'round') hood(g, M, h.x, 5.56, h.w + 0.1);
  }
  if (!g.far) for (const x of COLS.slice(1, 11)) {
    g.mat(M.white).box({ w: 1.24, d: 0.22, x, z: 0.11, y: Y.floor, h: 8.5, open: 'b' });
    g.box({ w: 1.42, d: 0.34, x, z: 0.17, y: Y.floor + 8.5, h: 0.36 });
  }
  g.pop();

  // the ceiling and the beams from the columns to the wall
  g.mat(M.yellow).quad([-X, 11.05, W], [X, 11.05, W], [X, 11.05, Z - 1.3], [-X, 11.05, Z - 1.3]);
  if (!g.far) for (const x of COLS.slice(1, 11)) g.mat(M.white).box({ w: 0.95, d: Z - 1.35 - W, x, z: (Z - 1.35 + W) / 2, y: 10.51, h: 0.54, open: 't' });

  // architrave, frieze and cornice return along both sides to the wall
  const path = [[-X, W], [-X, Z], [X, Z], [X, W]];
  const inner = [[X - 1.35, W], [X - 1.35, Z - 1.35], [-X + 1.35, Z - 1.35], [-X + 1.35, W]];
  g.mat(M.yellow).sweep({ path, y: Y.cap, profile: [[0, 0], [0, 0.69]] });
  g.sweep({ path: inner, y: Y.cap, profile: [[0, 0], [0, 0.54]] });
  const under = (a, b, c, d) => g.quad([a[0], Y.cap, a[1]], [b[0], Y.cap, b[1]], [c[0], Y.cap, c[1]], [d[0], Y.cap, d[1]]);
  under([-X, Z - 1.35], [X, Z - 1.35], [X, Z], [-X, Z]);
  under([-X, W], [-X + 1.35, W], [-X + 1.35, Z - 1.35], [-X, Z - 1.35]);
  under([X - 1.35, W], [X, W], [X, Z - 1.35], [X - 1.35, Z - 1.35]);
  g.mat(M.white).sweep({ path, y: Y.cap, profile: [[0, 0.69], [0.09, 0.69], [0.09, 0.81], [0, 0.81]] });
  g.mat(M.yellow).sweep({ path, y: Y.taenia, profile: [[0, 0], [0, Y.frieze - Y.taenia]] });
  // the cornice goes on over the plain piers to the blocks beside the portico
  const long = [[-X, -6.35], [-X, Z], [X, Z], [X, -4.6]];
  g.mat(M.white).sweep({ path: long, y: Y.frieze, profile: g.far ? [[0, 0], [O - 0.05, 0.4], [O, 1.1], [O, Y.tip - Y.frieze]] : [[0, 0], [0.1, 0], [0.1, 0.14], [0.2, 0.32], [0.2, 0.42], [O - 0.06, 0.38], [O - 0.06, 0.78], [O - 0.02, 0.8], [O + 0.04, 0.92], [O - 0.02, 0.96], [O - 0.02, 1.2], [O + 0.08, 1.42], [O + 0.08, Y.tip - Y.frieze], [0, Y.tip - Y.frieze]] });
  for (let i = 0; i < 23; i++) g.put(tri, (i - 11) * (P.pitch / 2) + (i === 0 ? -0.2 : i === 22 ? 0.2 : 0), 0, Z);
  if (!g.far) {
    const mut = g.part((p) => mutule(p, M));
    for (let i = 0; i < 23; i++) g.put(mut, (i - 11) * (P.pitch / 2), 0, Z);
    for (const s of [-1, 1]) for (let i = 0; i < 5; i += 2) {
      g.put(tri, s * X, 0, Z - 0.45 - i * 0.875, s * 90);
      g.put(mut, s * X, 0, Z - 0.45 - i * 0.875, s * 90);
    }
  }
  if (g.near) {
    const li = g.part((p) => lion(p, M));
    for (const x of COLS) g.put(li, x, Y.tip - 0.28, Z + O + 0.03);
    for (const s of [-1, 1]) for (const z of [Z - 0.9, Z - 3.2]) g.put(li, s * (X + O + 0.03), Y.tip - 0.28, z, s * 90);
  }

  // the gable: a yellow field behind the raking cornice, the roof runs back to the block behind
  const hw = X + O, rise = Y.apex - Y.tip, back = -16.6, t = 1.0;
  g.mat(M.yellow).face([[-hw, Y.tip, Z - 0.1], [hw, Y.tip, Z - 0.1], [0, Y.apex - 0.2, Z - 0.1]]);
  const foot = Y.tip + 0.05 - t * 1.04, slope = (Y.apex - Y.tip) / hw, line = [[-hw + 0.3, foot + 0.3 * slope], [0, Y.apex - t * 1.04], [hw - 0.3, foot + 0.3 * slope]];
  g.mat(M.white).sweepV({ path: line, z: Z, caps: true, profile: g.far ? [[-0.1, 0], [O - 0.1, 0.3], [O + 0.02, t]] : [[-0.1, 0], [0.12, 0.02], [0.2, 0.14], [0.2, 0.22], [O - 0.12, 0.2], [O - 0.12, 0.55], [O - 0.02, 0.62], [O - 0.02, 0.82], [O + 0.04, t], [-0.1, t]] });
  if (!g.far) {
    const a = Math.atan2(rise, hw) * (180 / Math.PI), n = 11;
    for (const s of [-1, 1]) for (let i = 0; i < n; i++) if (g.near || i % 2) {
      const u = 0.2 + (0.78 * i) / n;
      g.push().at(s * hw * (1 - u), foot + hw * slope * u, Z + O - 0.55).rotZ(-s * a);
      g.mat(M.white).box({ w: 0.72, d: 0.6, y: 0.07, h: 0.14, open: 't' });
      g.pop();
    }
    trophy(g, k, M, Z - 0.1);
  }
  const zf = Z + O + 0.05, e = 0.06;
  g.mat(M.roof);
  for (const s of [-1, 1]) {
    const eave = [[s * (hw + 0.1), Y.tip + 0.02, zf], [s * (hw + 0.1), Y.tip + 0.02, -6]], ridge = [[0, Y.apex + e, zf], [0, Y.apex + e, back]];
    const pts = [eave[0], ridge[0], ridge[1], [s * 11, 15.2, -19.5], [s * (hw + 0.1), Y.tip + 0.02, -11]];
    g.face(s > 0 ? [pts[0], pts[4], pts[3], pts[2], pts[1]] : pts, { concave: true });
  }
  g.face([[11, 15.2, -19.5], [-11, 15.2, -19.5], [0, Y.apex + e, back]]);
  // a thin sheet edge closes the roof against the cornice
  for (const s of [-1, 1]) { const q = [[s * (hw + 0.1), Y.tip - 0.12, zf], [0, Y.apex - 0.1, zf], [0, Y.apex + e, zf], [s * (hw + 0.1), Y.tip + 0.02, zf]]; g.face(s < 0 ? q : q.reverse()); }
}

/** The relief in the gable: an oval shield in a laurel wreath between lowered banners, a ribbon under it. */
function trophy(g, k, M, z) {
  g.push().at(0, 16.55, z).mat(M.white);
  g.push().scale(0.86, 1.22, 0.3).ball({ r: 0.72, segments: g.near ? 20 : 8 }).pop();
  const leaves = g.near ? 26 : 10;
  for (let i = 0; i < leaves; i++) {
    const a = (i / leaves) * Math.PI * 2, x = Math.cos(a) * 1.0, y = Math.sin(a) * 1.36;
    g.push().at(x, y, 0.08).rotZ((a * 180) / Math.PI + 60).scale(1, 2.4, 0.7).ball({ r: 0.15, segments: g.near ? 8 : 5 }).pop();
  }
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
    // banners: staffs that fan out with a gathered cloth each
    const a = s * (38 + i * 17), L = 3.6 - i * 0.35;
    g.push().at(s * 0.7, -0.9 + i * 0.2, 0.05).rotZ(-a);
    g.capsule([0, 0, 0], [0, L, 0], 0.05, 0.04);
    g.push().at(s * -0.22, L * 0.62, 0.02).scale(1, 1, 0.35).capsule([0, -0.75, 0], [0, 0.65, 0], 0.26, 0.16);
    g.pop();
    if (g.near) g.push().at(s * -0.42, L * 0.55, 0.02).scale(1, 1, 0.35).capsule([0, -0.6, 0], [0, 0.4, 0], 0.18, 0.1).pop();
    g.pop();
  }
  for (const s of [-1, 1]) for (let i = 0; i < (g.near ? 9 : 4); i++) {
    const u = (i + 0.5) / (g.near ? 9 : 4);
    g.push().at(s * (0.5 + 3.9 * u), -1.55 - 0.45 * u + Math.sin(u * 9) * 0.09, 0.05).rotZ(s * (68 + 18 * Math.sin(u * 7))).scale(1, 2.2, 0.6).ball({ r: 0.17, segments: 6 }).pop();
  }
  g.pop();
}

/* --------------------------------------------------------------------------------------- steps and podiums */

function podiums(g, k, M) {
  const { stand, steps: S, half: X, wall: W } = P, n = 11, top = 0.95, bed = -0.12;
  g.mat(M.step);
  g.quad([-S, Y.floor, top], [S, Y.floor, top], [S, Y.floor, W], [-S, Y.floor, W]);
  const run = (stand - 0.1 - top) / n, h = (Y.floor - 0) / n;
  if (g.far) g.quad([-S, 0, stand], [S, 0, stand], [S, Y.floor, top], [-S, Y.floor, top]);
  else for (let i = 0; i < n; i++) {
    const z = top + run * (i + 1), y1 = Y.floor - h * i, y0 = i === n - 1 ? bed : y1 - h;
    g.quad([-S, y0, z - run], [S, y0, z - run], [S, y1, z - run], [-S, y1, z - run]);
    if (i < n - 1) g.quad([-S, y1 - h, z], [S, y1 - h, z], [S, y1 - h, z - run], [-S, y1 - h, z - run]);
  }
  for (const s of [-1, 1]) {
    const xm = (s * (S + X)) / 2, w = X - S;
    g.push();
    g.mat(M.podium).box({ w, d: stand - W, x: xm, z: (stand + W) / 2, y: bed, h: Y.floor - bed - 0.16, open: 'bt' });
    g.mat(M.slab).box({ w: w + 0.12, d: stand + 0.06 - W, x: xm, z: (stand + 0.06 + W) / 2, y: Y.floor - 0.16, h: 0.16 });
    g.pop();
  }
  const detail = 'high';
  g.push().at(-18.35, Y.floor, 2.95);
  if (g.far) far(g, M); else proserpina(g, M, detail);
  g.pop().push().at(18.35, Y.floor, 2.95);
  if (g.far) far(g, M); else hercules(g, M, detail);
  g.pop();
}
const far = (g, M) => { g.mat(M.slab).box({ w: 2, d: 1.75, h: 0.65, open: 'b' }); g.mat(M.figure).lathe({ profile: [[0.7, 0.65], [0.62, 2.6], [0.3, 4.2]], sides: 4 }); };

/* ---------------------------------------------------------------------------------------- walls and wings */

/** How each edge of the ring is dressed: `n` windows, `block` = the rusticated fronts beside the portico. */
const RUNS = { 0: 15, 1: 4, 2: 8, 3: 0, 4: 'block', 5: 'pier', 6: 'portico', 7: 'pier', 8: 'block', 9: 0, 10: 11, 11: 6, 12: 0, 13: 4, 14: 0, 15: 5, 16: 0, 17: 1, 18: 1, 21: 4, 24: 10, 25: 5, 26: 4, 32: 4, 33: 14 };

function walls(g, k, M) {
  const n = RING.length;
  const edge = (a, b, what, street) => onRun(g, a, b, (len) => {
    if (what === 'portico') return;
    const block = what === 'block', pier = what === 'pier', count = typeof what === 'number' ? what : 0;
    const top = pier || (a[1] > -9 && b[1] > -9 && !count) ? Y.attic : Y.wing;
    const holes = block ? [LOW, HIGH].map((f) => ({ x: len / 2, y: f.y, w: 1.3, h: f.h, low: f === LOW })) : count ? windowsOf(len, count) : [];
    g.mat(block ? M.rustic : pier ? M.white : street ? M.yellow : M.yard);
    wall(g, 0, len, Y.floor, block ? 10.47 : top, holes);
    for (const h of holes) {
      pane(g, M, h);
      if (!block && street && h.low && !g.far) hood(g, M, h.x, 5.55, h.w);
    }
    if (pier && !g.far) {
      g.mat(M.white).box({ w: len, d: 0.09, x: len / 2, z: 0.045, y: Y.taenia - 0.12, h: 0.12 });
      g.box({ w: len, d: 0.12, x: len / 2, z: 0.06, y: Y.cap - 0.3, h: 0.3 });
    }
    // the plinth with its lights
    g.mat(M.plinth).quad([0, -0.12, 0.07], [len, -0.12, 0.07], [len, Y.floor - 0.12, 0.07], [0, Y.floor - 0.12, 0.07]);
    if (pier) g.box({ w: len, d: 0.07, x: len / 2, z: 0.035, y: Y.floor - 0.14, h: 0.14, open: 'b' });
    if (!g.far && len > 2) for (const h of holes) if (h.low) g.mat(M.dark).quad([h.x - 0.5, 0.35, 0.085], [h.x + 0.5, 0.35, 0.085], [h.x + 0.5, 1.15, 0.085], [h.x - 0.5, 1.15, 0.085]);
    if (block) {
      // the plaster frieze and the attic; the cornice runs round the corner below
      const y0 = 10.47, h = 0.98;
      g.mat(M.ground).quad([0, y0, 0], [len, y0, 0], [len, y0 + h, 0], [0, y0 + h, 0]);
      g.mat(M.white).quad([0, y0 + h, 0], [len, y0 + h, 0], [len, Y.attic, 0], [0, Y.attic, 0]);
      if (g.near) { for (let i = 0; i < 2; i++) g.mat(M.relief).relief({ w: len / 2 - 0.1, h: h - 0.06, x: len * (0.25 + i * 0.5), y: y0 + 0.03, z: 0.01, figures: 17, seed: 41 + i + (a[0] > 0 ? 7 : 0), frame: 0, depth: 0.13 }); }
      else if (g.mid) g.mat(M.relief).quad([0.1, y0 + 0.12, 0.03], [len - 0.1, y0 + 0.12, 0.03], [len - 0.1, y0 + h - 0.12, 0.03], [0.1, y0 + h - 0.12, 0.03]);
      g.mat(M.white).box({ w: len, d: 0.09, x: len / 2, z: 0.045, y: y0 - 0.1, h: 0.12 });
    }
  });
  for (let i = 0; i < n; i++) edge(RING[i], RING[(i + 1) % n], RUNS[i] ?? 0, i < FRONT);
  const yard = YARD.slice().reverse();
  if (!g.far) for (let i = 0; i < yard.length; i++) { const a = yard[i], b = yard[(i + 1) % yard.length]; edge(a, b, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 3.9), false); }
  else for (let i = 0; i < yard.length; i++) edge(yard[i], yard[(i + 1) % yard.length], 0, false);

  // string course over the plinth, eaves
  const west = RING.slice(0, 5).concat([RING[5]]), east = RING.slice(8, 20), corn = (p, h) => [[0, 0], [0.1, 0.02], [0.16, 0.2], [p - 0.1, h * 0.45], [p - 0.06, h * 0.75], [p, h * 0.85], [p, h], [0, h]];
  for (const path of [west, east]) {
    if (!g.far) g.mat(M.white).sweep({ path, y: Y.floor - 0.14, profile: [[0.07, 0], [0.13, 0.02], [0.13, 0.12], [0, 0.17]] });
    const wing = path === west ? path.slice(0, 4) : path.slice(2);
    g.mat(M.white).sweep({ path: wing, y: 11.0, profile: g.far ? [[0, 0], [0.75, 0.6], [0.75, 0.84], [0, 0.84]] : corn(0.75, 0.84) });
    if (g.near) g.sweep({ path: wing, y: 10.3, profile: [[0, 0], [0.06, 0.02], [0.06, 0.1], [0, 0.12]] });
    const block = path === west ? [[-34.25, -8.86], [-34.16, -6.17], [-21.7, -6.46]] : [[21.7, -4.46], [32.33, -4.83], [32.23, -7.61]];
    g.sweep({ path: block, y: 11.45, profile: g.far ? [[0, 0], [1, 0.7], [1, 1.0], [0, 1.05]] : [[0, 0], [0.1, 0.03], [0.18, 0.28], [0.9, 0.42], [0.92, 0.74], [1.0, 0.82], [1.0, 0.98], [0, 1.12]] });
    g.mat(M.sheet).sweep({ path: block, y: 12.55, profile: [[0.42, 0], [0.12, 1.02], [0.2, 1.08], [0.2, 1.36], [0, 1.4]] });
  }
  // the sides of the higher middle part above the wings and its back
  const box = [[-34.25, -24.6], [-34.25, -8.86]], right = [[32.23, -7.61], [32.23, -24.9]];
  g.mat(M.sheet);
  for (const [a, b] of [box, right, [[32.23, -24.9], [-34.25, -24.6]]]) g.quad([a[0], 11.2, a[1]], [b[0], 11.2, b[1]], [b[0], Y.attic, b[1]], [a[0], Y.attic, a[1]]);
}

function roofs(g, k, M) {
  g.mat(M.roof);
  const ye = Y.wing + 0.04, w = 0.75;
  // the wing round the court
  const out = k.offsetPath([RING[0], RING[1], RING[2], RING[3], [-10, -9.4], [13.06, -24.36], RING[30], RING[31], RING[32], RING[33]], true, 0.6);
  const ridge = [[-47.2, -66.8], [-63.3, -28.9], [-33, -16.6], [-12, -17], [4.5, -25.6], [9.4, -42.4]];
  hipBand(g, out, ridge, ye, 15.2);
  // the slopes to the court, corner to corner
  const foot = [5, 0, 1, 2, 3, 4].map((i) => YARD[i]);
  for (let i = 0; i < 6; i++) {
    const j = (i + 1) % 6, a = [foot[i][0], Y.wing, foot[i][1]], b = [foot[j][0], Y.wing, foot[j][1]], c = [ridge[j][0], 15.2, ridge[j][1]], d = [ridge[i][0], 15.2, ridge[i][1]];
    upTri(g, a, b, c);
    upTri(g, a, c, d);
  }
  // the wing along the harbour side
  const o2 = k.offsetPath([RING[10], RING[11], RING[12], RING[13], RING[14], RING[15], RING[16], RING[17], RING[18], RING[19], RING[20], RING[21], RING[22], RING[23], RING[24], RING[25], RING[26], RING[27], [22, -12]], true, 0.6);
  const r2 = [[27, -24], [28, -23], [61.4, -30], [86.4, -84.4], [85.6, -84.8], [60.6, -31]], top = r2.map((p) => [p[0], 15.4, p[1]]);
  hipBand(g, o2, r2, ye, 15.4);
  for (const [a, b, c] of [[0, 1, 2], [0, 2, 5], [5, 2, 3], [5, 3, 4]]) upTri(g, top[a], top[b], top[c]);
  // the middle block: a hipped roof behind its attic
  const x0 = -34.35, x1 = 32.4, z0 = -25, zl = -6.2, zr = -4.7;
  const e = Y.attic + 0.02, hy = 16.9, a = [x0, e, zl], b = [x1, e, zr], c = [x1, e, z0], d = [x0, e, z0], r0 = [x0 + 9.5, hy, -15.4], r1 = [x1 - 9.5, hy, -15];
  g.quad(a, b, r1, r0); g.quad(c, d, r0, r1); g.face([d, a, r0]); g.face([b, c, r1]);
  if (g.far) return;
  const stack = g.part((p) => { p.mat(M.yard).box({ w: 1.5, d: 0.9, h: 2.4, open: 'b' }); p.mat(M.white).box({ w: 1.74, d: 1.14, y: 2.1, h: 0.22 }); });
  for (const [x, y, z, r] of [[-26.5, 15.6, -13, 0], [25, 15.6, -12.4, 0], [29, 14.3, -18, 90], [18, 16, -20, 0], [-18, 16, -21, 0], [44, 13.9, -21, -24], [57, 13.9, -26.6, -24], [66.5, 13.9, -42, 67], [77, 13.9, -65, 67], [-48, 13.6, -21.5, 20], [-61, 13.8, -35, 67], [-54, 13.8, -51, 67], [-30, 13.8, -60, 23], [-8, 13.8, -50.5, 23]]) g.put(stack, x, y, z, r);
}

export function build(k, env) {
  const g = k.geo(env);
  const M = palette(k);
  walls(g, k, M);
  portico(g, k, M);
  podiums(g, k, M);
  roofs(g, k, M);
  if (g.near) for (const [x, z, top] of [[-22.1, -6.25, 12.2], [22.0, -4.25, 12.2], [32.6, -7.5, 11.6], [71.3, -24.4, 11.5], [-34.6, -8.7, 11.6]]) g.mat(M.pipe).tube({ path: [[x, 0.3, z + 0.12], [x, top - 0.5, z + 0.12], [x, top, z + 0.5]], r: 0.075, segments: 8 });
  return g;
}

/** Walls as mapped, the podiums with their groups, the columns; the steps can be climbed. */
export function collision(c) {
  const { stand, steps: S, half: X, wall: W } = P, top = 0.95;
  c.ring(RING, 0, Y.wing);
  c.ring(YARD, 0, Y.wing);
  c.floor([[-X, W], [X, W], [X, top], [-X, top]], Y.floor);
  c.ramp([-S, 0, stand], [S, 0, stand], [S, Y.floor, top], [-S, Y.floor, top]);
  for (const s of [-1, 1]) {
    c.box({ x: (s * (S + X)) / 2, z: (stand + W) / 2, w: X - S, d: stand - W, y0: 0, y1: Y.floor, top: true });
    c.box({ x: s * 18.35, z: 2.95, w: 2, d: 1.75, y0: Y.floor, y1: Y.floor + 3.6 });
  }
  for (const x of COLS) c.cylinder({ x, z: P.axis, r: 0.72, n: 8, y0: Y.floor, y1: Y.cap });
}
