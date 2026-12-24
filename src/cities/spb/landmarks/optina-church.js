/**
 * Dormition church of the Optina podvorye (until 1917 of the Kiev-Pechersk Lavra), Lieutenant Schmidt Embankment 27
 * at the 15th Line: V. A. Kosyakov with B. K. Pravdzik, 1895-1897. Russian style in shaped yellow brick: a cube 24 m
 * square with a great keel gable on each side, a drum of sixteen windows under a lobed onion, four small domes, a tall
 * middle apse between two low ones, the two-storey wing with the porch along the river.
 *
 * Measured from eight photographs solved together with the mapped footprint (docs/style/landmarks.md): local 0,0 is
 * the axis of the great dome, +z looks at the Neva (azimuth 150), +x downstream of the apses (azimuth 60). The river
 * front, the apses and the south side of the wing are photographed; the north and the west follow them [E].
 */
import { rot } from '../../../world/landmark/ext/south-west/common.js';
import { ngon, skirt, sheet, at } from '../../../world/landmark/ext/small-churches/common.js';
import { palette, stepArch, gablet, beaded, square, squareRow, toothed, belt, pane, wall, crossOn, keelPath, radiusAt } from './optina-church/parts.js';
import { wings, wingCollision } from './optina-church/wings.js';

const OSM_ID = -4164970;

export const meta = {
  id: 'optina-church',
  name: 'Церковь Успения Пресвятой Богородицы',
  replaces: [OSM_ID],
  at: { e: -2242.357, n: -616.462 },
  facing: 150,
  ground: 'curb',
  radius: 62,
  height: 46,
  midTo: 800,
  glass: { use: 'church', look: [31, 37, 24, 8] },
  flood: { color: '#FFE4BC', strength: 0.42 },
  studio: { detail: [4, 3, 30, 1, 11, 11] },
};

/** Heights, metres above the pavement [the photographs, ±0.3]. */
export const Y = { socle: 2.1, base: 2.9, sill: 5.7, win: 6.65, pil: 14.4, corn: 15.2, cube: 16.3, gable: 21.9, drum: 23.2, bulb: 32.4, ball: 41.25, cross: 45.9, small: 24.3, smallBall: 30.0, smallCross: 33.05 };
export const SMALL = [[-7.95, 8.4, 'copper'], [7.95, 8.4, 'copper'], [7.95, -8.4, 'gold'], [-7.95, -8.4, 'gold']];
export const APSES = [[13.7, 0], [14.24, 8.35], [14.24, -8.35]];

const P = 11.96, W = 11.74, C = 9.9; // the face of the pilasters, of the wall; where the cut corners begin
const PIL = [6.05, 3.95]; // the inner pilasters

/** The great bulb: `[radius, height]`. */
const BULB = [[4.9, 32.35], [5.2, 32.9], [5.3, 33.5], [5.22, 34.1], [4.96, 34.7], [4.5, 35.35], [3.92, 35.98], [3.2, 36.62], [2.42, 37.2], [1.75, 37.65], [1.25, 38.05], [0.9, 38.45], [0.66, 38.95], [0.48, 39.7], [0.36, 40.95]];
const LITTLE = [[1.72, 24.3], [2.1, 24.6], [2.35, 25.0], [2.42, 25.45], [2.36, 26.0], [2.08, 26.6], [1.62, 27.12], [1.06, 27.55], [0.58, 27.95], [0.32, 28.45], [0.17, 29.75]];
/** The keel gable: outer line, the band of the inscription, the mosaic. */
const GABLE = [[6.1, 16.3], [6.08, 16.9], [5.83, 17.8], [5.3, 18.65], [4.25, 19.6], [3.2, 20.45], [2.16, 21.1], [1.12, 21.6], [0, 21.95]];
const TYMP = [[4.3, 16.5], [4.22, 17.0], [3.8, 17.55], [2.74, 18.6], [1.43, 19.5], [0, 20.05]];
const mirror = (l) => l.map((p) => [-p[0], p[1]]).concat(l.slice(0, -1).reverse()); // left foot, tip, right foot

/** The cube's plan line at the cornice: the inner pilasters stand forward, the corners are cut. */
const quarter = (p = 0) => [[-C, W], [-PIL[0], W], [-PIL[0], P], [-PIL[1], P], [-PIL[1], W], [PIL[1], W], [PIL[1], P], [PIL[0], P], [PIL[0], W], [C, W]].map(([x, z]) => [x, z + p]);
const around = (line) => [0, 90, 180, 270].flatMap((a) => line.map((p) => rot(p, a)));
const RING = around(quarter());
const PLAIN = around([[-C, W], [C, W]]);

/* ------------------------------------------------------------------------------------------- the fronts */

/** One side bay of a front between its pilasters, its middle at x = 0, the wall in the plane z = 0. */
function sideBay(g, k, M, low) {
  const hw = 2.12, win = { x: 0, y: Y.win, w: 1.15, h: 3.8 };
  if (low) {
    // the basement light and the panel under the belt
    if (!g.far) g.mat(M.dark).quad([-0.55, 0.35, 0.4], [0.55, 0.35, 0.4], [0.55, 1.2, 0.4], [-0.55, 1.2, 0.4]);
    if (g.near) {
      g.mat(M.trim).extrude({ pts: [[-1.7, 3.05], [1.7, 3.05], [1.7, 5.3], [-1.7, 5.3]], holes: [[[-1.4, 3.35], [1.4, 3.35], [1.4, 5.0], [-1.4, 5.0]]], z0: 0, z1: 0.12, back: false });
      g.mat(M.dent).quad([-1.45, 5.02, 0.13], [1.45, 5.02, 0.13], [1.45, 5.26, 0.13], [-1.45, 5.26, 0.13]);
      g.mat(M.trim).extrude({ pts: [[-1.15, 3.6], [1.15, 3.6], [1.15, 4.75], [-1.15, 4.75]], holes: [[[-1.03, 3.72], [1.03, 3.72], [1.03, 4.63], [-1.03, 4.63]]], z0: 0, z1: 0.07, back: false });
    }
    g.mat(M.brick);
    wall(g, { x0: -hw, x1: hw, y0: Y.base, y1: Y.pil, holes: [win] });
    pane(g, M, win);
  }
  if (g.far) return;
  if (low) {
    const col = g.part((p) => { p.mat(M.trim); beaded(p, 3.9, 0.16, 8); });
    for (const s of [-1, 1]) {
      g.put(col, s * 1.13, Y.win, 0.24);
      g.mat(M.trim).box({ w: 0.62, h: 0.8, d: 0.42, x: s * 1.13, y: 10.55, z: 0.21, open: 'k' });
      if (g.near) g.box({ w: 0.78, h: 0.2, d: 0.52, x: s * 1.13, y: 11.35, z: 0.26, open: 'k' });
    }
    stepArch(g, k, M, { x: 0, y: 9.9, r: 0.98, d: 0.16, tile: M.glass });
    for (const s of [-1, 1]) stepArch(g, k, M, { x: s * 0.72, y: 11.55, r: 0.8, d: 0.34 });
    gablet(g, M, { y: 11.95, w: 1.0, h: 1.15, d: 0.42 });
  }
}

/** The middle of a front: the panel, the triple window, six archivolts with three gablets over it. */
function middle(g, k, M) {
  const xs = [-2.2, 0.02, 2.25], holes = xs.map((x) => ({ x, y: 6.9, w: 1.26, h: 4.9 }));
  g.mat(M.brick);
  wall(g, { x0: -PIL[1], x1: PIL[1], y0: Y.base, y1: Y.corn, holes });
  for (const h of holes) pane(g, M, { ...h, bars: [2, 6], lit: 0.4 });
  if (!g.far) for (const s of [-2.3, 0, 2.3]) g.mat(M.dark).quad([s - 0.5, 0.35, 0.4], [s + 0.5, 0.35, 0.4], [s + 0.5, 1.2, 0.4], [s - 0.5, 1.2, 0.4]);
  if (g.far) return;
  if (g.near) {
    g.mat(M.trim).extrude({ pts: [[-3.5, 3.05], [3.6, 3.05], [3.6, 5.3], [-3.5, 5.3]], holes: [[[-3.15, 3.35], [3.25, 3.35], [3.25, 5.0], [-3.15, 5.0]]], z0: 0, z1: 0.12, back: false });
    // five hexagons on the panel
    for (let i = 0; i < 5; i++) {
      const hex = (r) => [0, 60, 120, 180, 240, 300].map((a) => [-2.45 + i * 1.25 + r * Math.cos((a * Math.PI) / 180), 4.18 + r * Math.sin((a * Math.PI) / 180)]);
      g.mat(M.trim).extrude({ pts: hex(0.6), holes: [hex(0.36)], z0: 0, z1: 0.08, back: false });
      g.mat(M.deep).face(hex(0.36).map((p) => [p[0], p[1], 0.02]));
    }
  }
  const col = g.part((p) => { p.mat(M.trim); beaded(p, 4.5, 0.17, 9); });
  for (const x of [-3.3, -1.09, 1.14, 3.36]) {
    g.put(col, x, 6.75, 0.24);
    g.mat(M.trim).box({ w: 0.6, h: 0.75, d: 0.44, x, y: 11.25, z: 0.22, open: 'k' });
    if (g.near) { g.box({ w: 0.76, h: 0.2, d: 0.54, x, y: 12.0, z: 0.27, open: 'k' }); g.box({ w: 0.5, h: 0.55, d: 0.4, x, y: 12.2, z: 0.2, open: 'k' }); }
  }
  for (const x of xs) stepArch(g, k, M, { x, y: 11.17, r: 0.95, d: 0.15, tile: M.glass });
  belt(g, M, { path: [[-3.8, 0], [3.8, 0]], y: 12.62, h: 0.3, p: 0.34 });
  for (let i = 0; i < 6; i++) stepArch(g, k, M, { x: -3.125 + i * 1.25, y: 12.92, r: 0.82, d: 0.32 });
  for (const x of [-2.5, 0, 2.5]) gablet(g, M, { x, y: 13.25, w: 0.95, h: 1.15, d: 0.42 });
}

/** A pilaster `w` wide in tiers, foot at the base moulding, middle at x = 0, face at z = 0: slabs with a square tile, a lip over each. */
function tiers(g, M, w, y1) {
  if (g.far) return;
  const T = [[3.0, 4.15], [4.35, 5.5], [6.75, 8.35], [8.65, 10.25], [10.55, 12.15], [12.45, y1 > 14 ? 14.0 : 13.7]];
  for (const [a, b] of T) {
    const h = b - a;
    if (g.near) {
      g.mat(M.brick).box({ w: w - 0.16, h: h - 0.3, d: 0.09, y: a, z: 0.045, open: 'kt' });
      g.mat(M.trim).sweep({ path: [[-w / 2 + 0.08, 0], [w / 2 - 0.08, 0]], y: b - 0.32, profile: [[0, 0], [0.1, 0.02], [0.13, 0.12], [0.24, 0.2], [0.24, 0.3], [0, 0.34]] });
    } else if (h > 1.4) g.mat(M.trim).sweep({ path: [[-w / 2, 0], [w / 2, 0]], y: b - 0.3, caps: false, profile: [[0, 0], [0.2, 0.3], [0, 0.32]] });
    square(g, M, { y: a + (h - 0.3) / 2, z: g.near ? 0.09 : 0, s: Math.min(1.0, h - 0.42) });
  }
}

/** One side of the cube below the cornice; `bays`: which side bays go down to the ground, `mid` the middle one. */
function front(g, k, M, bays, mid) {
  const all = bays.length === 2 && mid;
  g.push().at(0, 0, W);
  for (const s of [-1, 1]) {
    g.push().at(s * 7.95, 0, 0);
    if (bays.includes(s)) sideBay(g, k, M, true);
    else g.mat(M.brick).quad([-2.12, 6, 0], [2.12, 6, 0], [2.12, Y.pil, 0], [-2.12, Y.pil, 0]);
    g.pop();
  }
  if (mid) middle(g, k, M);
  else g.mat(M.brick).quad([-PIL[1], 11, 0], [PIL[1], 11, 0], [PIL[1], Y.corn, 0], [-PIL[1], Y.corn, 0]);
  g.pop();
  const y0 = mid ? Y.base : 6;
  for (const s of [-1, 1]) {
    const x = s * 5, w = PIL[0] - PIL[1];
    if (!mid && !bays.includes(s)) continue;
    g.mat(M.brick).box({ w, h: Y.corn - y0, d: P - W, x, y: y0, z: (P + W) / 2, open: 'kbt' });
    g.push().at(x, 0, P);
    tiers(g, M, w, Y.corn);
    g.pop();
  }
  if (all) belt(g, M, { path: [[-10, W], [-PIL[0], W], [-PIL[0], P], [-PIL[1], P], [-PIL[1], W], [PIL[1], W], [PIL[1], P], [PIL[0], P], [PIL[0], W], [10, W]], y: Y.sill, h: 0.85, p: 0.22 });
}

/** The square piers of the cube's corners, with their own little roofs under the cut corners. */
function cornerPier(g, M) {
  const a = 10.05, line = [[a, W], [a, P], [P, P], [P, a], [W, a]];
  g.mat(M.brick);
  skirt(g, line, false, Y.socle - 0.2, Y.pil - 0.2);
  for (const side of [0, 1]) {
    g.push();
    if (side) g.at(P, 0, (a + P) / 2).rotY(90);
    else g.at((a + P) / 2, 0, P);
    tiers(g, M, P - a, Y.pil - 0.2);
    g.pop();
  }
  toothed(g, M, { path: [[a, P], [P, P], [P, a]], y: Y.pil - 0.45, h: 0.5, p: 0.28, caps: false });
  const o = P + 0.28;
  g.mat(M.roof);
  sheet(g, [[[a, Y.pil + 0.05, o], [o, Y.pil + 0.05, o], [o, Y.pil + 0.05, a]], [[C, 15.1, W], [(C + W) / 2, 15.1, (C + W) / 2], [W, 15.1, C]]], { smooth: false });
  // its two open ends
  const y = Y.pil + 0.05;
  g.face([[a, y, W - 0.1], [a, y, o], [a, 15.12, W - 0.1]]);
  g.face([[o, y, a], [W - 0.1, y, a], [W - 0.1, 15.12, a]]);
}

/** The great keel gable of one side. */
function gable(g, k, M) {
  const keep = g.cur.slice(), z = P - 0.12, out = mirror(GABLE), tym = mirror(TYMP);
  if (g.far) {
    g.mat(M.trim).face(out.slice().reverse().map((p) => [p[0], p[1], z + 0.35]), { concave: true });
    g.mat(M.mosaicFar).face(tym.slice().reverse().map((p) => [p[0], p[1], z + 0.4]), { concave: true });
  } else {
    const rim = 0.62; // the moulded edge
    const inner = out.map(([x, y]) => [x * 0.885, 16.3 + (y - 16.3) * 0.885]);
    // the band of the inscription
    g.mat(M.band).face(inner.slice().reverse().map((p) => [p[0], p[1], z]), { concave: true, holes: [tym.slice().reverse().map((p) => [p[0], p[1], z])] });
    if (g.near) {
      g.mat(M.trim).sweepV({ path: inner, z, profile: [[0, 0], [0.12, 0], [0.12, rim * 0.3]] });
      g.mat(M.dentBig).sweepV({ path: inner, z, profile: [[0.14, rim * 0.28], [0.22, rim * 0.55]] });
      g.mat(M.trim).sweepV({ path: inner, z, profile: [[0.26, rim * 0.55], [0.36, rim * 0.6], [0.36, rim * 0.8], [0.52, rim * 0.95], [0.52, rim * 1.12], [-0.3, rim * 1.12]] });
      // the roll round the mosaic
      g.sweepV({ path: tym, z, profile: [[-0.14, -0.02], [0.02, -0.02], [0.1, 0.06], [0.1, 0.16], [0.03, 0.22], [0.03, 0.34], [0, 0.36]] });
    } else {
      g.mat(M.trim).sweepV({ path: inner, z, profile: [[0, 0], [0.45, rim * 0.6], [0.45, rim * 1.1], [-0.3, rim * 1.1]] });
      g.sweepV({ path: tym, z, profile: [[0.06, -0.02], [0.06, 0.3]] });
    }
    g.mat(g.near ? M.mosaic : M.mosaicFar).face(tym.slice().reverse().map((p) => [p[0], p[1], z - 0.13]), { concave: true });
    scrolls(g, M, z - 0.12);
  }
  // the barrel of sheet metal behind it, to the drum
  const pts = out.map(([x, y]) => [x * 0.985, y - 0.02]);
  g.mat(M.roof).extrude({ pts: g.far ? pts.filter((_, i) => i % 2 === 0) : pts, z0: 4.2, z1: z + 0.1, front: false, back: false });
  g.cur = keep;
}

/** The scrolls of the mosaic: gold spirals with red flowers, the medallion under the tip. */
function scrolls(g, M, z) {
  if (!g.near) return;
  const spiral = (cx, cy, r, s) => {
    const n = 13, a = [], b = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n, q = s * (0.6 + t * 8.2), rr = r * (1 - 0.72 * t), w = 0.07 * (1 - 0.4 * t);
      a.push([cx + (rr + w) * Math.cos(q), cy + (rr + w) * Math.sin(q)]);
      b.push([cx + (rr - w) * Math.cos(q), cy + (rr - w) * Math.sin(q)]);
    }
    g.mat(M.scroll);
    for (let i = 0; i < n; i++) {
      const f = [[...a[i], z], [...a[i + 1], z], [...b[i + 1], z], [...b[i], z]];
      g.quad(...(s > 0 ? f : f.reverse()));
    }
    g.mat(M.flower);
    g.face([0, 72, 144, 216, 288].map((d) => [cx + r * 0.2 * Math.cos((d * Math.PI) / 180), cy + r * 0.2 * Math.sin((d * Math.PI) / 180), z + 0.004]));
  };
  for (const s of [-1, 1]) {
    for (const [x, y, r] of [[3.65, 16.95, 0.36], [3.0, 17.45, 0.42], [2.75, 16.8, 0.24], [2.15, 17.0, 0.42], [2.2, 17.95, 0.4], [1.72, 17.55, 0.22], [1.45, 18.5, 0.42], [0.72, 18.95, 0.36]]) spiral(s * x, y, r, s);
  }
  // the border: a chain of small discs along the lower edge and the medallion
  g.mat(M.scroll);
  const dot = (x, y, r, dz = 0.002) => g.face([0, 1, 2, 3, 4, 5, 6, 7].map((i) => [x + r * Math.cos((i * Math.PI) / 4), y + r * Math.sin((i * Math.PI) / 4), z + dz]));
  for (let i = 0; i < 11; i++) for (const s of [-1, 1]) dot(s * (1.75 + i * 0.235), 16.6, 0.05);
  dot(0, 19.42, 0.42);
  g.mat(M.tile);
  dot(0, 19.42, 0.34, 0.006);
  g.mat(M.flower);
  dot(0, 19.42, 0.15, 0.01);
}

/** The niche that breaks through the cornice into the mosaic: a cusped arch of grey stone on two stout balusters. */
function niche(g, k, M) {
  if (g.far) return;
  const z = P + 0.1, y0 = 14.55, s = 17.0;
  const cusp = [];
  // a trefoil line round the opening, left to right
  for (const [cx, cy, r, a0, a1] of [[-0.62, 16.75, 0.42, 200, 80], [0, 17.25, 0.52, 165, 15], [0.62, 16.75, 0.42, 100, -20]]) for (let i = 0; i <= (g.near ? 5 : 2); i++) {
    const a = ((a0 + ((a1 - a0) * i) / (g.near ? 5 : 2)) * Math.PI) / 180;
    cusp.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
  }
  const open = [[-0.8, y0], ...cusp.map(([x, y]) => [x * 0.82, y - 0.05]), [0.8, y0]];
  g.mat(M.plaster).face(open.slice().reverse().map((p) => [p[0], p[1], z - 0.06]), { concave: true });
  const line = [[-1.02, 16.5], ...cusp, [1.02, 16.5]];
  g.mat(M.grey);
  if (g.near) g.sweepV({ path: line, z: z - 0.1, profile: [[0.0, -0.14], [0.2, -0.14], [0.2, 0.02], [0.3, 0.08], [0.3, 0.2], [0.44, 0.26], [0.44, 0.42], [0, 0.5]] });
  else g.sweepV({ path: line, z: z - 0.1, profile: [[0.3, -0.12], [0.44, 0.42], [0, 0.44]] });
  // the pointed tip
  g.extrude({ pts: [[-0.55, 17.95], [0.55, 17.95], [0.12, 18.32], [0, 18.6], [-0.12, 18.32]], z0: z - 0.1, z1: z + 0.32, back: false });
  for (const t of [-1, 1]) {
    g.lathe({ x: t * 1.16, z: z + 0.08, segments: g.seg(8, 4), crease: 50, profile: g.near ? [[0.28, 14.45], [0.28, 14.6], [0.14, 14.68], [0.24, 14.95], [0.24, 15.1], [0.13, 15.3], [0.13, 15.75], [0.2, 15.85], [0.13, 15.95], [0.26, 16.15], [0.3, 16.2], [0.3, 16.5]] : [[0.22, 14.45], [0.22, 16.5]] });
    g.box({ w: 0.66, h: 0.22, d: 0.66, x: t * 1.16, y: 16.38, z: z + 0.08, open: 'k' });
  }
  void s;
}

/** Words set along the band of the gable, `list` = `[[word, share of the way from the left foot to the right]]`. */
function inscription(g, M, words) {
  if (!g.near) return;
  const line = mirror([[4.92, 16.75], [4.86, 17.35], [4.45, 18.05], [3.55, 18.95], [2.45, 19.85], [1.2, 20.55], [0, 21.0]]);
  const len = [0];
  for (let i = 1; i < line.length; i++) len.push(len[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
  const L = len[len.length - 1], total = words.reduce((s, w) => s + w.length + 1, 0);
  let c = 0.5;
  for (const w of words) {
    const m = ((c + w.length / 2) / total) * L;
    c += w.length + 1;
    let i = 0;
    while (i < len.length - 2 && len[i + 1] < m) i++;
    const t = (m - len[i]) / (len[i + 1] - len[i]), a = line[i], b = line[i + 1];
    g.push().at(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, P - 0.1).rotZ((Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI);
    g.text({ text: w, h: 0.52, w: (w.length / total) * L * 1.02, y: -0.26, z: 0, font: 'serif', bold: true, mat: M.letters });
    g.pop();
  }
}

const RIVER = ['ВОЗНОСИТЕ', 'ГДА', 'БГА', 'НАШЕГО', 'И', 'ПОКЛАНЯЙТЕСЯ', 'ПОДНОЖIЮ', 'НОГУ', 'ЕГО', 'ЯКО', 'СВЯТО', 'ЕСТЬ'];
const EAST = ['ДОМУ', 'ТВОЕМУ', 'ПОДОБАЕТЪ', 'СВЯТЫНЯ', 'ГОСПОДИ', 'ВЪ', 'ДОЛГОТУ', 'ДНIЙ'];

/** The crown of the cube: frieze of squares, cornice, archivolts over the bays and on the cut corners, the roofs. */
function crown(g, k, M) {
  g.mat(M.brick);
  skirt(g, RING, true, Y.pil, Y.corn + 0.2);
  belt(g, M, { path: RING, closed: true, y: 13.95, h: 0.42, p: 0.12 });
  toothed(g, M, { path: g.far ? PLAIN : RING, closed: true, y: Y.corn, h: Y.cube - Y.corn, p: 0.42 });
  for (let i = 0; i < 4; i++) {
    g.push().rotY(i * 90);
    // squares with tiles between the two belts
    g.push().at(0, 0, W);
    for (const s of [-1, 1]) {
      squareRow(g, M, { x0: s * 8 - 1.75, x1: s * 8 + 1.75, n: 5, y: 14.75, s: 0.5 });
      if (i !== 1) squareRow(g, M, { x0: s * 2.6 - 1.15, x1: s * 2.6 + 1.15, n: 4, y: 14.75, s: 0.46 });
    }
    g.pop();
    // a pair of archivolts over each side bay
    for (const s of [-1, 1]) for (const x of [7.1, 8.95]) stepArch(g, k, M, { x: s * x, y: Y.cube, z: W, r: 0.98, d: 0.3, back: 1.1 });
    gable(g, k, M);
    niche(g, k, M);
    g.pop();
    // the cut corner: one larger, keel-shaped
    g.push().rotY(45 + i * 90);
    stepArch(g, k, M, { y: Y.cube, z: (C + W) / Math.SQRT2, r: 1.25, d: 0.3, back: 1.6, keel: 60 });
    g.pop();
  }
  inscription(g, M, RIVER);
  g.push().rotY(90);
  inscription(g, M, EAST);
  g.pop();
  // the roof between the gables
  g.mat(M.roof);
  g.loft({ rings: [at(PLAIN, Y.cube), at(PLAIN.map((p) => [p[0] * 0.5, p[1] * 0.5]), 20.4)], closed: true, smooth: false });
}

/* -------------------------------------------------------------------------------------------- the domes */

function smallDomes(g, k, M) {
  const a = 2.0, hw = a * Math.tan(Math.PI / 8);
  const drum = g.part((p) => {
    // the foot on the roof, a ring of pointed archivolts with gablets
    p.mat(M.roof).loft({ rings: [at(ngon(8, 3.0), 16.4), at(ngon(8, 2.3), 18.55)], closed: true, smooth: false });
    p.mat(M.brick);
    if (p.far) p.lathe({ sides: 5, profile: [[a * 1.08, 18.4], [a * 1.08, 24.0]] });
    else skirt(p, ngon(8, 2.2), true, 18.4, 20.05);
    for (let i = 0; i < 8 && !p.far; i++) {
      p.push().rotY(i * 45);
      stepArch(p, k, M, { y: 18.5, z: 2.2, r: 0.84, d: 0.22, keel: 60 });
      if (i % 2 === 0) gablet(p, M, { y: 18.75, z: 2.4, w: 0.84, h: 1.05, d: 0.12 });
      p.push().at(0, 0, a);
      const hole = { x: 0, y: 20.65, w: 0.7, h: 2.2 };
      p.mat(M.brick);
      if (i % 2 === 0) {
        wall(p, { x0: -hw, x1: hw, y0: 20.0, y1: 23.7, holes: [hole] });
        pane(p, M, { ...hole, bars: [1, 5], reveal: 0.3, lit: 0.1 });
      } else {
        wall(p, { x0: -hw, x1: hw, y0: 20.0, y1: 23.7 });
        if (p.near) p.mat(M.trim).sweepV({ path: [[-0.33, 20.65], ...[0, 45, 90, 135, 180].map((d) => [-0.33 * Math.cos((d * Math.PI) / 180), 22.5 + 0.33 * Math.sin((d * Math.PI) / 180)]), [0.33, 20.65]], z: 0, profile: [[0, 0], [0.09, 0], [0.09, 0.14], [0, 0.14]] });
        p.mat(M.deep).face([[-0.32, 20.65, 0.02], [0.32, 20.65, 0.02], [0.32, 22.5, 0.02], [0, 22.8, 0.02], [-0.32, 22.5, 0.02]]);
      }
      p.pop();
      p.pop();
    }
    const o = ngon(8, a);
    belt(p, M, { path: ngon(8, 2.2), closed: true, y: 19.9, h: 0.36, p: 0.14 });
    if (p.near) belt(p, M, { path: o, closed: true, y: 21.85, h: 0.32, p: 0.12 });
    // the round head of the drum under the onion
    if (!p.far) p.mat(M.trim).lathe({ segments: p.seg(24, 12), crease: 25, profile: p.near ? [[1.98, 23.23], [2.24, 23.28], [2.24, 23.43], [2.1, 23.48], [2.1, 23.73], [2.3, 23.83], [2.3, 23.98], [2.06, 24.06], [2.06, 24.33], [1.7, 24.38]] : [[2.0, 23.23], [2.24, 23.38], [2.3, 23.98], [2.0, 24.33]] });
    if (p.near) p.mat(M.dent).lathe({ segments: 24, profile: [[2.115, 23.48], [2.115, 23.73]] });
  });
  const bulbs = {};
  for (const m of ['copper', 'gold']) bulbs[m] = g.part((p) => {
    p.mat(M[m]).flood(m === 'gold' ? 1.5 : 1.1);
    const prof = p.near ? LITTLE : p.mid ? LITTLE.filter((_, i) => [0, 2, 3, 5, 7, 8, 10].includes(i)) : [0, 3, 6, 8, 10].map((i) => LITTLE[i]);
    if (p.near) p.lathe({ segments: 64, lobes: 16, lobeDepth: 0.07, profile: prof });
    else p.lathe({ segments: p.seg(24, 14, 7), profile: prof });
    crossOn(p, M, { y: Y.smallBall, h: Y.smallCross - Y.smallBall, ball: 0.26 });
    p.flood(1);
  });
  for (const [x, z, m] of SMALL) { g.put(drum, x, 0, z); g.put(bulbs[m], x, 0, z); }
}

function greatDome(g, k, M) {
  const a = 5.22, hw = a * Math.tan(Math.PI / 16);
  // the foot: a ring of archivolts where the barrels run into it
  g.mat(M.brick).lathe({ sides: g.far ? 8 : 16, crease: 10, profile: [[5.45 * 1.02, 18.0], [5.45 * 1.02, 22.4]] });
  if (!g.far) {
    toothed(g, M, { path: ngon(16, 5.45), closed: true, y: 22.2, h: 0.75, p: 0.34 });
    const foot = g.part((p) => { stepArch(p, k, M, { y: 20.75, z: 5.45, r: 1.0, d: 0.26 }); gablet(p, M, { x: 1.08, y: 21.05, z: 5.45, w: 0.9, h: 1.1, d: 0.36 }); });
    for (let i = 0; i < 16; i++) g.put(foot, 0, 0, 0, i * 22.5);
  }
  // sixteen windows between beaded colonnettes, a pair of archivolts over each
  const face = g.part((p) => {
    p.push().at(0, 0, a);
    const hole = { x: 0, y: 23.25, w: 0.98, h: 4.3 };
    p.mat(M.brick);
    wall(p, { x0: -hw, x1: hw, y0: 22.8, y1: 29.7, holes: [hole] });
    pane(p, M, { ...hole, bars: [2, 6], lit: 0.35 });
    if (!p.far) {
      stepArch(p, k, M, { x: 0, y: 27.06, z: 0, r: 0.84, d: 0.18, tile: M.glass });
      for (const s of [-1, 1]) stepArch(p, k, M, { x: s * 0.53, y: 28.45, z: 0.08, r: 0.53, d: 0.42 });
      gablet(p, M, { x: 0, y: 28.65, z: 0.1, w: 0.62, h: 0.85, d: 0.5 });
    }
    p.pop();
  });
  for (let i = 0; i < 16; i++) g.put(face, 0, 0, 0, i * 22.5);
  if (!g.far) {
    const col = g.part((p) => { p.mat(M.trim); beaded(p, 4.45, 0.2, 9); });
    const cap = g.part((p) => { p.mat(M.trim).box({ w: 0.62, h: 0.5, d: 0.6, y: 27.35, z: 5.5, open: 'k' }); if (p.near) p.box({ w: 0.76, h: 0.18, d: 0.72, y: 27.85, z: 5.52, open: 'k' }); });
    for (let i = 0; i < 16; i++) {
      const t = ((i + 0.5) * 22.5 * Math.PI) / 180;
      g.put(col, 5.44 * Math.sin(t), 22.9, 5.44 * Math.cos(t), (i + 0.5) * 22.5);
      g.put(cap, 0, 0, 0, (i + 0.5) * 22.5);
    }
    belt(g, M, { path: ngon(16, a), closed: true, y: 28.02, h: 0.36, p: 0.42 });
  }
  // the rings of teeth and rolls under the bulb
  g.mat(M.trim);
  if (g.near) {
    const S = { segments: 48, crease: 25 };
    g.lathe({ ...S, profile: [[5.25, 29.3], [5.6, 29.36], [5.6, 29.56], [5.42, 29.62]] });
    g.mat(M.dentBig).lathe({ ...S, profile: [[5.42, 29.62], [5.42, 30.0]] });
    g.mat(M.trim).lathe({ ...S, profile: [[5.42, 30.0], [5.62, 30.06], [5.66, 30.2], [5.6, 30.34], [5.4, 30.4]] });
    g.mat(M.dent).lathe({ ...S, profile: [[5.4, 30.4], [5.44, 30.72]] });
    g.mat(M.trim).lathe({ ...S, profile: [[5.44, 30.72], [5.66, 30.8], [5.68, 30.98], [5.45, 31.08], [5.4, 31.3], [5.52, 31.42], [5.5, 31.6], [5.25, 31.75], [5.2, 32.1], [5.05, 32.25], [4.85, 32.4]] });
  } else g.lathe({ segments: g.seg(24, 16, 10), crease: 25, profile: g.mid ? [[5.25, 29.3], [5.6, 29.5], [5.42, 29.9], [5.64, 30.2], [5.45, 30.6], [5.66, 30.95], [5.25, 31.75], [4.85, 32.4]] : [[5.25, 29.3], [5.6, 30.6], [4.95, 32.4]] });
  const LACE = 34.75;
  // the bulb: stamped ornament to a line of sixteen keel points, green lobes above it
  g.flood(1.15);
  const keel = (u) => { const f = Math.abs(((u * 16) % 1) - 0.5) * 2; return LACE + 0.9 * Math.pow(1 - f, 1.4); }; // f = 0 in the middle of a point
  if (g.far) g.lathe({ segments: 12, profile: [0, 2, 4, 6, 9, 14].map((i) => BULB[i]), paint: (u, t, i, j) => (j < 2 ? M.relief : M.copper) });
  else {
    const prof = [];
    for (let i = 0; i + 1 < BULB.length; i++) {
      prof.push(BULB[i]);
      if (g.near && BULB[i][1] > 34 && BULB[i][1] < 36.5) prof.push([(BULB[i][0] + BULB[i + 1][0]) / 2 + 0.02, (BULB[i][1] + BULB[i + 1][1]) / 2]);
    }
    prof.push(BULB[BULB.length - 1]);
    const segs = g.near ? 96 : 32;
    g.mat(M.copper).lathe({ segments: segs, lobes: 32, lobeDepth: g.near ? 0.012 : 0, profile: g.near ? prof : BULB.filter((_, i) => i % 2 === 0 || i > 12), paint: (u, t, i, j) => {
      const list = g.near ? prof : BULB.filter((_, q) => q % 2 === 0 || q > 12);
      return (list[j][1] + list[j + 1][1]) / 2 < keel(u) ? M.relief : M.copper;
    } });
    if (g.near) {
      // the interlace: two sets of ribs crossing, and the edge of the keel points
      const at3 = (u, y, d) => { const r = radiusAt(BULB, y) + d, t = u * 2 * Math.PI; return [r * Math.sin(t), y, r * Math.cos(t)]; };
      const lace = g.part((p) => {
        p.mat(M.knot);
        for (const s of [-1, 1]) {
          p.tube({ path: [0, 1, 2, 3, 4, 5, 6, 7].map((i) => at3((s * Math.sin((i / 7) * Math.PI * 1.5)) / 42, 32.55 + (i / 7) * (LACE - 32.35), 0.03)), r: 0.065, segments: 4 });
          p.tube({ path: [0, 0.3, 0.6, 0.85, 1].map((f) => at3((s * f) / 32, LACE + 0.9 * Math.pow(1 - f, 1.4), 0.03)), r: 0.075, segments: 4 });
        }
        const c = at3(0, LACE - 0.05, 0.07);
        p.push().at(...c).rotX(-38);
        p.lathe({ segments: 8, crease: 30, profile: [[0.27, -0.03], [0.27, 0.03], [0.16, 0.08], [0, 0.1]] });
        p.pop();
      });
      for (let i = 0; i < 16; i++) g.put(lace, 0, 0, 0, i * 22.5);
      g.mat(M.knot).lathe({ segments: 48, crease: 30, profile: [[4.9, 32.36], [5.1, 32.42], [5.2, 32.55], [5.12, 32.68]] });
    }
  }
  g.flood(1);
  crossOn(g, M, { y: Y.ball, h: Y.cross - Y.ball, ball: 0.42, chain: [2.9, 36.9] });
}

/* -------------------------------------------------------------------------------------------- the apses */

/** The low tier round the apses, left to right seen from the east (south first). */
const BASE = 1.75;
const PODIUM = [[W, 11.64], [16.4, 11.64], [17.5, 10.5], [17.5, 5.85], [17.98, 5.85], [19.83, 4.0], [19.83, -4.0], [17.98, -5.85], [17.5, -5.85], [17.5, -10.5], [16.4, -11.64], [W, -11.64]];

/** One face of an apse, its middle at x = 0, `hw` half its width: window, colonnettes at the sides, archivolts. */
function apseFace(g, k, M, { hw, y0, w, sill, h, eave, keel }) {
  const hole = { x: 0, y: sill, w, h };
  g.mat(M.brick);
  wall(g, { x0: -hw, x1: hw, y0, y1: eave, holes: [hole] });
  pane(g, M, { ...hole, bars: [2, Math.round(h / 0.75)], lit: 0.3 });
  if (g.far) return;
  const crown = sill + h, r = w / 2 + 0.34, cx = w / 2 + 0.26;
  if (g.near) {
    const col = g.part((p) => { p.mat(M.trim); beaded(p, h - w / 2 - 0.1, 0.13, 7); });
    for (const s of [-1, 1]) {
      g.put(col, s * cx, sill, 0.2);
      g.mat(M.trim).box({ w: 0.42, h: 0.34, d: 0.36, x: s * cx, y: crown - w / 2 - 0.1, z: 0.18, open: 'k' });
    }
  }
  stepArch(g, k, M, { y: crown - w / 2 + 0.1, r: r + 0.12, d: 0.2, keel: keel ? 56 : 0, tile: M.glass });
}

function apses(g, k, M) {
  // the low tier: granite, stone, a ledge with squares, the pitched shoulders
  g.mat(M.granite).sweep({ path: PODIUM, y: 0, caps: false, profile: [[0.12, 0], [0.12, BASE - 0.12], [0, BASE]] });
  g.mat(M.brick);
  skirt(g, PODIUM, false, BASE - 0.05, 5.0);
  toothed(g, M, { path: PODIUM, y: 4.9, h: 0.6, p: 0.24, caps: false });
  g.mat(M.roof);
  const inner = PODIUM.map(([x, z]) => [W + (x - W) * 0.72, z * 0.86]);
  sheet(g, [PODIUM.map(([x, z]) => [x + 0.2, 5.5, z * 1.015]), inner.map((p) => [p[0], 6.15, p[1]])], { smooth: false });
  if (!g.far) {
    for (const [z, w, real] of [[0, 1.75, 1], [8.2, 1.6, 0], [-8.2, 1.6, 0]]) portal(g, k, M, { x: real ? 19.83 : 17.5, z, w, door: real });
    for (const s of [-1, 1]) {
      // the arched niche of the wall that turns back to the cube
      g.push().at(14.1, 0, s * 11.64).rotY(s > 0 ? 0 : 180);
      if (g.near) g.mat(M.trim).sweepV({ path: [[-0.6, 2.5], ...[0, 30, 60, 90, 120, 150, 180].map((d) => [-0.6 * Math.cos((d * Math.PI) / 180), 4.0 + 0.6 * Math.sin((d * Math.PI) / 180)]), [0.6, 2.5]], z: 0, profile: [[0, 0], [0.16, 0], [0.16, 0.2], [0.1, 0.26], [0.1, 0.42], [0, 0.42]] });
      g.mat(M.deep).face([[-0.6, 2.5, 0.02], [0.6, 2.5, 0.02], [0.6, 4.0, 0.02], [0.42, 4.42, 0.02], [0, 4.6, 0.02], [-0.42, 4.42, 0.02], [-0.6, 4.0, 0.02]]);
      g.pop();
      // the stone shoulders on the cut corners
      g.push().at(18.9, 0, s * 4.93).rotY(s > 0 ? 45 : 135);
      g.mat(M.stone).extrude({ pts: [[-1.0, 5.45], [1.0, 5.45], [0, 6.2]], z0: -0.9, z1: 0.1, back: false });
      g.mat(M.dark).quad([-0.35, 0.35, 0.14], [0.35, 0.35, 0.14], [0.35, 1.1, 0.14], [-0.35, 1.1, 0.14]);
      g.pop();
      // drainpipes in the re-entrant corners
      if (g.near) g.mat(M.iron).tube({ path: [[17.0, 12.0, s * 5.25], [17.62, 11.4, s * 5.72], [17.66, 5.6, s * 5.72], [17.66, 0.35, s * 5.72], [17.85, 0.2, s * 5.72]], r: 0.075, segments: 6 });
    }
    // crosses of tile and the barred lights of the cellar
    g.push().at(19.83, 0, 0).rotY(90);
    for (const s of [-1, 1]) {
      square(g, M, { x: s * 2.6, y: 4.3, s: 0.55 });
      g.mat(M.dark).quad([s * 3.1 - 0.5, 0.4, 0.14], [s * 3.1 + 0.5, 0.4, 0.14], [s * 3.1 + 0.5, 1.35, 0.14], [s * 3.1 - 0.5, 1.35, 0.14]);
    }
    g.pop();
  }
  // the tall middle apse and the two low ones
  const one = (cx, cz, a, o) => {
    const hw = a * Math.tan(Math.PI / 8), oct = ngon(8, a, cx, cz);
    for (const az of o.faces) {
      g.push().at(cx, 0, cz).rotY(az).at(0, 0, a);
      if (o.blank.includes(az)) g.mat(M.brick).quad([-hw, o.y0, 0], [hw, o.y0, 0], [hw, o.eave, 0], [-hw, o.eave, 0]);
      else apseFace(g, k, M, { hw, ...o });
      if (o.pairs) {
        if (!g.far) for (const s of [-1, 1]) stepArch(g, k, M, { x: s * hw * 0.5, y: 12.05, z: 0.06, r: hw * 0.5, d: 0.46 });
        if (g.near) gablet(g, M, { y: 12.75, z: 0.06, w: 1.1, h: 1.35, d: 0.54 });
      }
      if (!g.far) stepArch(g, k, M, { y: o.top, z: 0.05, r: o.pairs ? 0.95 : 0.72, d: 0.2, back: 0.9, keel: 56 });
      g.pop();
    }
    if (g.near) {
      const col = g.part((p) => { p.mat(M.trim); beaded(p, o.eave - o.sill - (o.pairs ? 1.2 : 0.3), 0.155, 10); });
      for (const p of oct) if (p[0] > W + 0.6) g.put(col, p[0], o.sill, p[1]);
      belt(g, M, { path: oct, closed: true, y: o.y0 + 0.1, h: 0.5, p: 0.2 });
    }
    toothed(g, M, { path: oct, closed: true, y: o.eave, h: o.top - o.eave, p: 0.34 });
    const [hr, ht] = o.head;
    g.mat(M.roof).loft({ rings: [at(ngon(8, a + 0.36, cx, cz), o.top), at(ngon(8, a * 0.55, cx, cz), o.top + (ht - o.top) * 0.55), at(ngon(8, hr, cx, cz), ht)], closed: true, smooth: false });
  };
  one(13.7, 0, 5.9, { faces: [0, 45, 90, 135, 180], blank: [0, 180], y0: 5.4, w: 1.3, sill: 6.3, h: 4.9, eave: 13.3, top: 14.2, pairs: true, head: [0.72, 16.9] });
  for (const s of [1, -1]) one(14.24, s * 8.35, 3.05, { faces: [0, 45, 90, 135, 180], blank: [s > 0 ? 180 : 0], y0: 5.4, w: 0.95, sill: 6.4, h: 3.7, eave: 11.55, top: 12.2, keel: true, head: [0.55, 14.1] });
  apseDome(g, M, 13.7, 0, { foot: 16.8, r0: 0.95, neck: 0.6, y1: 19.0, y2: 20.4, r: 1.15, yw: 20.95, ball: 23.6, top: 26.0, twist: 70, metal: M.copper });
  for (const s of [1, -1]) apseDome(g, M, 14.24, s * 8.35, { foot: 14.05, r0: 0.95, neck: 0.46, y1: 15.5, y2: 16.35, r: 0.94, yw: 17.05, ball: 18.9, top: 20.7, metal: M.relief });
}

function apseDome(g, M, x, z, o) {
  g.push().at(x, 0, z);
  const S = { segments: g.seg(20, 10, 5) };
  g.mat(M.trim).lathe({ ...S, crease: 25, profile: g.near ? [[o.r0, o.foot], [o.r0 * 1.05, o.foot + 0.45], [o.neck * 1.25, o.foot + 0.75], [o.neck, o.foot + 1.0], [o.neck, o.y1], [o.neck * 1.35, o.y1 + 0.1], [o.neck * 1.35, o.y2 - 0.3], [o.neck * 1.6, o.y2 - 0.12], [o.neck * 1.6, o.y2]] : [[o.r0, o.foot], [o.neck * 1.1, o.foot + 0.8], [o.neck * 1.3, o.y2]] });
  if (g.near) for (let i = 0; i < 8; i++) { g.push().rotY(i * 45); gablet(g, M, { y: o.foot + 0.42, z: o.r0 * 0.8, w: 0.62, h: 0.6, d: 0.14 }); g.pop(); }
  const H = o.ball - o.yw, bulb = [[o.neck * 1.3, o.y2], [o.r * 0.9, o.y2 + (o.yw - o.y2) * 0.4], [o.r, o.yw], [o.r * 0.94, o.yw + H * 0.14], [o.r * 0.74, o.yw + H * 0.3], [o.r * 0.42, o.yw + H * 0.47], [o.r * 0.22, o.yw + H * 0.65], [o.r * 0.1, o.yw + H * 0.95]];
  g.mat(o.metal);
  if (g.near) g.lathe({ segments: 40, lobes: o.twist ? 10 : 0, lobeDepth: o.twist ? 0.1 : 0, twist: o.twist || 0, profile: bulb });
  else g.lathe({ ...S, profile: g.far ? [bulb[0], bulb[2], bulb[4], bulb[7]] : bulb });
  crossOn(g, M, { y: o.ball, h: o.top - o.ball, ball: 0.17 });
  g.pop();
}

/** A portal of the low tier, facing east at `x, z`: a broad round archivolt on stout pillars, a gabled hood behind it. */
function portal(g, k, M, { x, z, w, door }) {
  g.push().at(x, 0, z).rotY(90);
  const spring = 2.5, r = w / 2, band = 1.02, R = r + band;
  const path = keelPath(0, spring, r, g.seg(12, 5), 66), foot = [[-r, 0.15], ...path, [r, 0.15]];
  g.mat(door ? M.oak : M.brick).face(foot.slice().reverse().map((p) => [p[0], p[1], 0.03]), { concave: true });
  if (g.near) {
    g.mat(M.trim).sweepV({ path, z: 0, profile: [[0, 0], [0.14, 0], [0.14, 0.14], [0.22, 0.2], [0.22, 0.34]] });
    g.mat(M.dent).sweepV({ path, z: 0, profile: [[0.2, 0.34], [0.3, 0.56]] });
    g.mat(M.trim).sweepV({ path, z: 0, profile: [[0.34, 0.56], [0.42, 0.62], [0.42, 0.82], [0.52, 0.88], [0.52, band], [0, band]] });
    const col = g.part((p) => { p.mat(M.trim); beaded(p, 1.5, 0.15, 3); });
    for (const s of [-1, 1]) for (const d of [0.12, 0.62]) g.put(col, s * (r + d + 0.1), 0.55, 0.32);
  } else g.mat(M.trim).sweepV({ path, z: 0, profile: [[0.12, 0], [0.5, 0.95], [0, band]] });
  for (const s of [-1, 1]) {
    g.mat(M.trim).box({ w: band - 0.06, h: 0.42, d: 0.55, x: s * (r + band / 2), y: spring - 0.42, z: 0.27, open: 'k' });
    g.box({ w: band - 0.12, h: spring - 0.4, d: 0.22, x: s * (r + band / 2), y: 0, z: 0.11, open: 'kbt' });
    g.mat(M.granite).box({ w: band, h: 0.55, d: 0.58, x: s * (r + band / 2), y: 0, z: 0.29, open: 'kb' });
  }
  // the hood: two slopes of sheet metal from the archivolt back into the wall
  const t = spring + R / Math.sin(1.152) + 0.04, e = R + 0.1;
  g.mat(M.roof).quad([-e, spring + 0.35, 0.56], [0, t, 0.56], [0, t, -0.6], [-e, spring + 0.35, -0.6]);
  g.quad([0, t, 0.56], [e, spring + 0.35, 0.56], [e, spring + 0.35, -0.6], [0, t, -0.6]);
  if (door) g.mat(M.granite).box({ w: 2 * r, h: 0.16, d: 0.7, y: 0, z: 0.35, open: 'kb' });
  g.pop();
}

/* ------------------------------------------------------------------------------------------------- build */

export function build(k, env) {
  const g = k.geo(env);
  const M = palette(k);
  g.flood(1);
  // the socle of the cube
  const box = around([[-P, P]]);
  g.mat(M.granite);
  if (g.near) g.sweep({ path: box, closed: true, y: 0, caps: false, profile: [[0.14, 0], [0.14, 0.4], [0.06, 0.45], [0.06, Y.socle - 0.1], [0, Y.socle]] });
  else skirt(g, box, true, 0, Y.socle);
  if (!g.far) g.mat(M.stone).sweep({ path: around(quarter()), closed: true, y: Y.socle, caps: false, profile: [[0.3, 0], [0.3, 0.35], [0.12, 0.5], [0.12, 0.7], [0, 0.82]] });
  for (let i = 0; i < 4; i++) {
    g.push().rotY(i * 90);
    // south and north whole; the east stands behind the apses, the west behind the wing up to its northern bay
    front(g, k, M, i === 0 || i === 2 ? [-1, 1] : i === 1 ? [] : [-1], i === 0 || i === 2);
    cornerPier(g, M);
    g.pop();
  }
  crown(g, k, M);
  smallDomes(g, k, M);
  greatDome(g, k, M);
  apses(g, k, M);
  g.flood(0.55);
  wings(g, k, M);
  g.flood(1);
  return g;
}

export function collision(c) {
  c.ring(around([[-P, P]]), 0, Y.cube);
  c.ring(PODIUM.concat([[W, -11.64]]).slice(0, 12), 0, 5.6);
  c.ring(ngon(8, 5.9, 13.7, 0), 5, 14.5);
  c.ring(ngon(16, 5.45), Y.cube, Y.bulb);
  wingCollision(c);
}
