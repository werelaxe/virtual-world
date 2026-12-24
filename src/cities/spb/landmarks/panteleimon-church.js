/**
 * Пантелеимоновская церковь, the corner of Pestelya Street and Solyanoy Lane (1735–1739, I. K. Korobov): the church of the
 * naval victories at Gangut and Grengam, one of the few left of Anna Ioannovna's Baroque. Dossier: docs/style/landmarks.md.
 *
 * Measured from six photographs solved together (PastVu 1865 and 1975; KartaView 2018) with the mapped outline; heights agree
 * between them to about 0.3 m:
 *  - one storey of wide Tuscan pilasters (order 5.95 m, cornice 7.4 m) and a panelled parapet (8.6 m) round everything; on the
 *    street the arms of the transept rise over it as an attic storey with a pediment (12 m);
 *  - the bell tower stands over the western part: a square tier with a blind arch and a round window, the belfry (cornice
 *    21.5 m), a bell-shaped dome, a lantern, a dark onion drawn into a needle, the cross 36.8 m;
 *  - the main dome on two octagons whose sides on the axes are longer than the diagonal ones: a low tier (14 m), the drum with
 *    pedimented windows and folded pilasters (20.6 m), a tall faceted dome, a lantern (30.6 m), the onion, the cross 37.4 m;
 *  - the apse carries a tall Baroque gable with volutes; a low two-storey wing stands on the side of Solyanoy Lane.
 * The stopgap volumes of the baked data had the bell tower 7 m further west: three photographs from three sides put it at z = 17.3.
 * Colours of today [S: KartaView 2018]: brick-red walls, a pinker drum, white order, pale domes, blackish onions, gilt crosses.
 *
 * Local frame: +z = west (azimuth 264.3°), +x = south, Pestelya Street; the apse at −z; y = 0 the pavement.
 */
import { ngon, at, skirt, apron, cornerPilasters, flatPilaster, archTrim, facetOnion, bell, onRun, sheet, order, gable, farCross } from '../../../world/landmark/ext/small-churches/common.js';
import { cartouche } from '../../../world/landmark/ext/south-west/common.js';

const DEG = Math.PI / 180;
export const OSM_ID = 96827444;
/** Heights over the pavement. */
export const Y = { base: 0.35, order: 5.95, eave: 7.4, attic: 8.62, arm: 12.0, low: 13.95, drum: 20.6, dome: 27.3, lantern: 30.6, cross: 37.4, belfry: 21.5, tower: 36.8 };
/** Axes of the main dome and of the bell tower. */
export const DOME = [1.08, -4.1];
export const TOWER = [1.3, 17.3];

export const meta = {
  id: 'panteleimon-church',
  name: 'Пантелеимоновская церковь',
  replaces: [OSM_ID],
  at: { e: 1413.5, n: 389.6 },
  facing: 264.3,
  ground: 'curb',
  radius: 34,
  height: 37.4,
  midTo: 600,
  glass: { use: 'church', look: [4, 20, 26, 12] },
  flood: { color: '#FFE4BC', strength: 0.7 },
  studio: { detail: [30, 4, 26, 3, 7, 8] },
};

export function palette(k) {
  const { KIND: K, PATTERN: P } = k;
  return {
    wall: k.mat(K.plaster, '#B7634C'),
    mix: k.mat(K.plaster, '#CF8A74'), // wall and white order together, for the far level
    drum: k.mat(K.plaster, '#C8746C'),
    drumMix: k.mat(K.plaster, '#D49C95'),
    white: k.mat(K.plaster, '#EDEBE4'),
    shade: k.mat(K.plaster, '#D9D6CD'),
    sunk: k.mat(K.plaster, '#B4B0A6'),
    plinth: k.mat(K.stone, '#CFCBC2'),
    marble: k.mat(K.stone, '#DAD8D2'),
    roof: k.mat(K.roof, '#8E999D', { pattern: P.seams, param: 62 }),
    zinc: k.mat(K.roof, '#9AA5A8', { pattern: P.none }),
    dome: k.mat(K.roof, '#CBDBDC', { pattern: P.none }),
    onion: k.mat(K.roof, '#36423F', { pattern: P.none }),
    gold: k.M.gold,
    iron: k.M.iron,
    bronze: k.mat(K.bronze, '#4A4334'),
    door: k.mat(K.wood, '#A34A2E', { pattern: P.none }),
    wood: k.mat(K.wood, '#54362A', { pattern: P.none }),
    dark: k.mat(K.plaster, '#4B3530'),
    pipe: k.mat(K.roof, '#A9493A', { pattern: P.none }),
    frame: k.M.flat('#4B3228'),
    light: k.M.flat('#E6E2D8'),
    glass: k.M.glass,
  };
}

/* ------------------------------------------------------------------------------------------ the body */

/** The southern wall at `z`: it runs half a degree off the axis. */
const S = (z) => [9.83 - (0.31 * (23.16 - z)) / 35.93, z];
const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
export const APSE = [1.1, -10.85];
const R_APSE = 5, APSE_AT = [67, 48, 29, 10, -10, -29, -48, -67];
const EAST = APSE_AT.map((a) => [APSE[0] + R_APSE * Math.sin(a * DEG), APSE[1] - R_APSE * Math.cos(a * DEG)]);
/** The church itself: the gate by the western corner, the street, the apse, the bay beside the wing; `[point, kind of its run]`. */
const MAIN = [
  [[7.14, 23.17], 'gate'], [[9.0, 23.16], 'blank'], [S(23.16), 'door'], [S(19.44), 'window'], [S(15.16), 'window'], [S(11.84), 'triple'], [S(4.56), 'plaque'], [S(1.34), 'blank'],
  [S(0.75), 'window'], [S(-2.45), 'window'], [S(-5.75), 'plaque'], [S(-9.05), 'window'], [S(-12.77), 'blank'], [[9.2, -12.77], 'relief'], [EAST[0], 'window'],
  ...EAST.slice(1, 7).map((p, i) => [p, ['blank', 'blank', 'niche', 'blank', 'blank', 'window'][i]]), [EAST[7], 'relief'], [[-6.3, -12.85], 'blank'], [[-7.38, -12.86], 'window'], [[-7.56, -9.29], ''],
];
// the windows of the apse lie in its second and sixth facets
MAIN[14][1] = 'blank'; MAIN[15][1] = 'window'; MAIN[16][1] = 'blank'; MAIN[17][1] = 'niche'; MAIN[18][1] = 'blank'; MAIN[19][1] = 'window'; MAIN[20][1] = 'blank';
const W0 = [-7.56, -9.29], W1 = [-15.08, -9.53];
const wing = (x) => lerp(W0, W1, (W0[0] - x) / (W0[0] - W1[0]));
/** The wing on Solyanoy Lane, the sides to the yard and to the neighbour, the two bays beside the gate. */
const WING = [W0, wing(-8.35), wing(-10.19), wing(-12.06), W1, [-15.16, -4.49], [-11.37, -4.51]];
const YARD = [[-11.37, -4.51], [-11.4, 18.17], [-15.52, 18.14], [-15.69, 28.54], [7.28, 27.79]];
const BESIDE = [[7.28, 27.79], [7.14, 23.17]];
export const RING = [...MAIN.slice(0, -1).map((p) => p[0]), ...WING.slice(0, -1), ...YARD.slice(0, -1), BESIDE[0]];

const WIN = { w: 1.2, h: 2.65, sill: 1.42, head: 'segment', rise: 0.2, reveal: 0.3, bars: [2, 3], lit: 0.4 };
const NARROW = { ...WIN, w: 1.1 };
/** Pilasters of the southern wall, their middles in z; the pair at both ends of the transept. */
const PIL_S = [22.72, 19.62, 15.35, 11.76, 4.68, 1.28, 0.42, -2.1, -6.1, -8.65, -9.45, -12.32];

function body(g, k, M) {
  const path = MAIN.map((p) => p[0]), kind = MAIN.map((p) => p[1]);
  const frame = { frameMat: M.frame, frame: 0.08 };
  const oneBay = { window: 1, door: 1, gate: 1, niche: 1 };
  const f = g.facade({
    path,
    segments: Object.fromEntries(kind.slice(0, -1).map((q, i) => [i, q === 'triple' ? { bays: 3, margin: 1.12 } : oneBay[q] ? { bays: 1, margin: 0 } : { blank: true }])),
    plinth: { h: Y.base, proj: 0.09, mat: M.plinth },
    storeys: [{ h: Y.order - Y.base, mat: g.far ? M.mix : M.wall, window: { ...WIN, ...frame } }],
    trimMat: M.white,
    each: ({ seg, bay }) => {
      const q = kind[seg];
      if (q === 'door') return { door: { w: 1.55, h: 3.75, head: 'segment', rise: 0.3, reveal: 0.35, leaves: 2, panels: [1, 3], transom: 0.95, lit: 0.6, mat: M.wood } };
      if (q === 'gate') return g.far ? null : { door: { w: 1.4, h: 3.45, head: 'segment', rise: 0.3, reveal: 0.25, leaves: 2, panels: [1, 4], transom: 0, mat: M.door } };
      if (q === 'niche') return g.far ? null : { hole: { w: 1.1, h: 3.05, y: 1.5, head: 'round' } };
      if (q === 'triple') return bay === 1 && !g.far ? null : { ...WIN, w: 1.35, ...frame };
      return seg > 12 ? { ...NARROW, ...frame } : undefined;
    },
  });
  order(g.mat(M.white), { path, y: Y.order, h: Y.eave - Y.order, order: 'tuscan', proj: 0.45, friezeMat: M.wall });
  const pil = g.part((p) => {
    flatPilaster(p.mat(M.white), { y: Y.base, h: Y.order - Y.base, w: 0.76, proj: 0.14, cap: 0.42, base: 0.3 });
    // the strip runs on through the frieze
    if (!p.far) p.box({ w: 0.72, h: 0.42, d: 0.1, y: 6.38, z: 0.05, open: p.near ? 'kbt' : 'kbtlr' });
  });
  const win = g.part((p) => windowDress(p, M, WIN.w)), slim = g.part((p) => windowDress(p, M, NARROW.w));
  const plaque = g.part((p) => blindField(p, M, 'plaque')), arms = g.part((p) => blindField(p, M, 'arms'));
  f.segments.forEach((s, i) => s.frame(() => {
    const q = kind[i], x = s.len / 2;
    if (g.far) return;
    if (q === 'window') g.put(i > 12 ? slim : win, x, 0, 0);
    else if (q === 'plaque') g.put(plaque, x, 0, 0);
    else if (q === 'relief') g.put(arms, x, 0, 0);
    else if (q === 'triple') triple(g, M, x);
    else if (q === 'door') doorDress(g, M, x, 1.55, 3.75, true);
    else if (q === 'gate') doorDress(g, M, x, 1.4, 3.45, false);
    else if (q === 'niche') {
      const y = Y.base + 1.5;
      g.mat(M.white).niche({ w: 1.1, h: 3.05, x, y, depth: 0.42 });
      archTrim(g, { x, y, w: 1.1, h: 3.05, t: 0.24, d: 0.1 });
      apronOf(g, M, x, 1.1, y);
      g.mat(M.white).box({ w: 1.15, h: 0.45, d: 0.05, x, y: 5.32, z: 0.025, open: 'k' });
    }
  }));
  if (!g.far) {
    onRun(g, S(23.16), S(-12.77), () => { for (const z of PIL_S) g.put(pil, 23.16 - z, 0, 0); });
    onRun(g, MAIN[0][0], MAIN[2][0], (len) => g.put(pil, len - 0.44, 0, 0));
    onRun(g, S(-12.77), EAST[0], (len) => { g.put(pil, 0.4, 0, 0); g.put(pil, len - 0.36, 0, 0); });
    onRun(g, EAST[7], [-7.38, -12.86], (len) => { g.put(pil, len - 0.42, 0, 0); g.put(pil, 0.36, 0, 0); });
    onRun(g, [-7.38, -12.86], W0, (len) => { g.put(pil, 0.42, 0, 0); g.put(pil, len - 0.36, 0, 0); });
    // the pilasters of the apse: at 22° from its axis and folded into the corners with the walls
    for (const [i, at] of [[2, 0.36], [4, 0.64], [0, 0.18], [6, 0.82]]) onRun(g, EAST[i], EAST[i + 1], (len) => g.put(pil, len * at, 0, 0));
  }
  wingBlock(g, M, pil, frame);
  yard(g, M, frame);
  parapet(g, M);
  if (g.near) {
    g.mat(M.pipe);
    for (const z of [14.55, 0.85]) pipe(g, S(z), [1, 0]);
    pipe(g, [EAST[0][0] + 0.1, -12.8], [0.1, -1]);
    pipe(g, [EAST[7][0] - 0.1, -12.8], [-0.1, -1]);
    pipe(g, [-12.0, -9.45], [0, -1]);
    pipe(g, [7.2, 23.25], [0.3, 0.6]);
  }
}

/** A red drainpipe with its funnel at the parapet, `n` the way out of the wall. */
function pipe(g, [x, z], n) {
  const P = (o) => [x + n[0] * o, z + n[1] * o], a = P(0.2), b = P(0.66), c = P(0.4);
  g.tube({ path: [[b[0], Y.eave + 0.75, b[1]], [b[0], 6.75, b[1]], [a[0], 5.4, a[1]], [a[0], 0.4, a[1]], [c[0], 0.12, c[1]]], r: 0.075, segments: 6 });
  g.lathe({ x: b[0], z: b[1], sides: 4, profile: [[0.09, Y.eave + 0.6], [0.24, Y.eave + 0.82], [0.24, Y.eave + 1.0]] });
}

/** The white pedestal under a window with its sunk red field, the sill at `y`. */
function apronOf(g, M, x, w, y) {
  g.mat(M.white).box({ w: w + 0.72, h: 0.17, d: 0.2, x, y: y - 0.17, z: 0.1, open: 'k' });
  g.box({ w: w + 0.58, h: y - 0.17 - Y.base, d: 0.07, x, y: Y.base, z: 0.035, open: 'kb' });
  g.mat(M.wall).box({ w: w - 0.1, h: 0.58, d: 0.02, x, y: 0.72, z: 0.075, open: 'k' });
}

/** What frames the windows: a white band with ears and a lifted head, a keystone, a panel over it, the pedestal. */
function windowDress(g, M, w) {
  const y = Y.base + WIN.sill, h = WIN.h;
  apronOf(g, M, 0, w, y);
  if (g.near) segmentBand(g.mat(M.white), { y, w, h, rise: 0.2, t: 0.3, d: 0.11 });
  g.mat(M.white).box({ w: 0.26, h: 0.44, d: 0.17, y: y + h - 0.04, z: 0.085, open: 'kb' });
  g.box({ w: 1.3, h: 0.48, d: 0.05, y: 4.9, z: 0.025, open: 'k' });
}

/** The band round an opening with a segmental head; `ears`: it steps out beside the head. */
function segmentBand(g, { x = 0, y, z = 0, w, h, rise, t, d, ears = 0.12 }) {
  const n = 8, a = w / 2, s = y + h - rise, pts = [[x - a, y], [x - a, s]];
  for (let i = 1; i < n; i++) { const u = -1 + (2 * i) / n; pts.push([x + a * u, s + rise * (1 - u * u)]); }
  pts.push([x + a, s], [x + a, y]);
  g.sweepV({ path: pts, z, profile: [[0, 0], [d * 0.7, 0], [d * 0.7, t * 0.55], [d, t * 0.62], [d, t], [0, t]] });
  if (ears) for (const k of [-1, 1]) g.box({ w: ears, h: 0.55, d: d * 0.95, x: x + k * (a + t + ears / 2), y: s - 0.5, z: z + d * 0.475, open: 'k' });
}

/** A blind window: the marble tablet of a regiment, or a trophy of arms in relief. */
function blindField(g, M, what) {
  const w = 1.25, y = Y.base + WIN.sill, h = WIN.h;
  apronOf(g, M, 0, w, y);
  g.mat(M.marble).box({ w, h: h - 0.12, d: 0.02, y, z: 0.012, open: 'k' });
  if (!g.near) {
    g.mat(M.white);
    for (const s of [-1, 1]) g.box({ w: 0.3, h: h, d: 0.08, x: s * (w / 2 + 0.15), y, z: 0.04, open: 'kb' });
    g.box({ w: w + 0.6, h: 0.34, d: 0.08, y: y + h - 0.1, z: 0.04, open: 'k' });
  } else {
    segmentBand(g.mat(M.white), { y, w, h, rise: 0.2, t: 0.3, d: 0.11 });
    if (what === 'arms') {
      armsRelief(g, M, y + 0.12, 1.95);
    } else {
      g.mat(M.white).box({ w: 0.98, h: 1.62, d: 0.03, y: y + 0.2, z: 0.03, open: 'k' });
      g.push().at(0, y + 2.14, 0.03).scale(1, 1, 0.5);
      g.wreath({ r: 0.2, thick: 0.05 });
      g.pop();
      g.mat(M.dark);
      for (let i = 0; i < 9; i++) g.box({ w: [0.5, 0.74, 0.8, 0.7, 0.8, 0.76, 0.62, 0.78, 0.4][i], h: 0.045, d: 0.006, y: y + 1.62 - i * 0.155, z: 0.047, open: 'k' });
    }
  }
  g.mat(M.white).box({ w: 0.26, h: 0.44, d: 0.17, y: y + h - 0.04, z: 0.085, open: 'kb' });
  g.box({ w: 1.3, h: 0.48, d: 0.05, y: 4.9, z: 0.025, open: 'k' });
}

/** The low relief of these tablets: a warrior over a heap of shields and banners. */
function armsRelief(g, M, y, h) {
  g.mat(M.white).push().at(0, y, 0.03);
  g.push().at(0.06, h * 0.3, 0).scale(1, 1, 0.3);
  g.figure({ h: h * 0.68, pose: 'contrapposto', helmet: true, robe: 'short', detail: 'low', seed: 4 });
  g.pop();
  for (const [x, dy, r] of [[-0.28, 0.24, 0.24], [0.26, 0.2, 0.2], [0.02, 0.36, 0.17]]) g.push().at(x, dy, 0).scale(1, 1.2, 0.35).ball({ r, segments: 10, rings: 5 }).pop();
  for (const [a, b, t, u] of [[-0.42, 0.1, -0.5, 1.15], [0.4, 0.12, 0.52, 1.05], [-0.5, 0.42, 0.44, 0.5]]) g.tube({ path: [[a, b, 0.02], [t, u, 0.02]], r: 0.028, segments: 4 });
  g.face([[-0.5, 1.1, 0.03], [-0.2, 0.98, 0.03], [-0.22, 0.66, 0.03], [-0.46, 0.72, 0.03]].reverse());
  g.pop();
}

/** Two windows and a relief between them under one white hood of three waves. */
function triple(g, M, x) {
  const y = Y.base + WIN.sill, h = WIN.h, bw = 1.68, w = 1.35;
  g.push().at(x, 0, 0).mat(M.white);
  g.box({ w: 5.75, h: 0.17, d: 0.2, y: y - 0.17, z: 0.1, open: 'k' }).box({ w: 5.6, h: y - 0.17 - Y.base, d: 0.07, y: Y.base, z: 0.035, open: 'kb' });
  g.mat(M.wall);
  for (const s of [-1, 0, 1]) g.box({ w: 1.25, h: 0.58, d: 0.02, x: s * bw, y: 0.72, z: 0.075, open: 'k' });
  g.mat(M.white);
  for (const s of [-1.5, -0.5, 0.5, 1.5]) g.box({ w: bw - w, h: h - 0.18, d: 0.09, x: s * bw, y, z: 0.045, open: 'kb' });
  for (const s of [-1, 0, 1]) g.box({ w: 1.42, h: 0.46, d: 0.05, x: s * bw, y: 5.0 + (s ? 0 : 0.08), z: 0.025, open: 'k' });
  // the hood: three arcs, the middle one a hand higher
  const line = [], n = g.seg(6, 3), foot = y + h - 0.2;
  for (const s of [-1, 0, 1]) for (let i = line.length ? 1 : 0; i <= n; i++) {
    const u = -1 + (2 * i) / n;
    line.push([s * bw + (bw / 2) * u, foot + (s ? 0.2 : 0.3) * (1 - u * u)]);
  }
  line.unshift([-1.5 * bw - 0.16, y + 1.5], [-1.5 * bw - 0.16, foot]);
  line.push([1.5 * bw + 0.16, foot], [1.5 * bw + 0.16, y + 1.5]);
  g.sweepV({ path: line, z: 0, profile: g.near ? [[0, 0], [0.09, 0], [0.09, 0.2], [0.17, 0.25], [0.17, 0.34], [0, 0.36]] : [[0.1, 0], [0.1, 0.32]] });
  g.mat(M.marble).box({ w, h: h + 0.08, d: 0.02, y, z: 0.012, open: 'k' });
  if (g.near) {
    // the relief of the memorial tablets: arms and banners in low relief
    armsRelief(g, M, y + 0.12, 2.1);
  }
  g.pop();
}

/** The frame of the street door (an icon over it) and of the blind gate by the corner. */
function doorDress(g, M, x, w, h, street) {
  const y = Y.base;
  if (g.near) segmentBand(g.mat(M.white), { x, y, w, h, rise: 0.3, t: 0.3, d: 0.12 });
  else { g.mat(M.white); for (const s of [-1, 1]) g.box({ w: 0.3, h: h + 0.2, d: 0.1, x: x + s * (w / 2 + 0.15), y, z: 0.05, open: 'kb' }); }
  g.mat(M.white).box({ w: 0.3, h: 0.44, d: 0.18, x, y: y + h - 0.04, z: 0.09, open: 'kb' });
  g.box({ w: 1.3, h: street ? 0.5 : 0.7, d: 0.05, x, y: street ? 4.95 : 4.55, z: 0.025, open: 'k' });
  g.mat(M.plinth).box({ w: w + 1.1, h: 0.18, d: 0.75, x, z: 0.37, open: 'kb' }).box({ w: w + 0.7, h: 0.17, d: 0.42, x, y: 0.18, z: 0.21, open: 'kb' });
  if (street && g.near) {
    g.push().at(x, y + h - 0.52, -0.2).mat(M.gold);
    g.lathe({ segments: 16, profile: [[0.32, 0], [0.32, 0.01]] });
    g.push().rotX(90).cyl({ r: 0.33, h: 0.05, y: 0.02, segments: 16 }).pop();
    g.mat(M.drum).rotX(90).cyl({ r: 0.27, h: 0.02, y: 0.07, segments: 16 });
    g.pop();
    // two lanterns on brackets
    for (const s of [-1, 1]) {
      const a = x + s * 1.42;
      g.mat(M.iron).tube({ path: [[a, 3.2, 0.05], [a, 3.5, 0.3], [a, 3.35, 0.42]], r: 0.02, segments: 4 });
      g.mat(M.light).lathe({ x: a, z: 0.42, sides: 4, profile: [[0.07, 2.95], [0.13, 3.28], [0.02, 3.4]] });
    }
  }
}

/** The two-storey wing: an arched passage, a little porch, small windows over a string course; the bays by the gate. */
function wingBlock(g, M, pil, frame) {
  const low = 4.6;
  const small = { w: 0.95, h: 1.0, sill: 0.2, head: 'segment', rise: 0.1, reveal: 0.24, bars: [3, 2], lit: 0.25, surround: { type: 'eared', w: 0.2, proj: 0.07 }, keystone: true, ...frame };
  const cor = (path) => order(g.mat(M.white), { path, y: 6.72, h: Y.eave - 6.72, order: 'tuscan', proj: 0.42 });
  g.facade({
    path: WING, segments: { 0: { blank: true }, 1: { bays: 1, margin: 0 }, 2: { blank: true }, 3: { bays: 1, margin: 0 }, 4: { bays: 2, margin: 0.4 }, 5: { blank: true } },
    storeys: [{ h: low + 0.3, mat: g.far ? M.mix : M.wall }, { h: 6.72 - low - 0.3, mat: g.far ? M.mix : M.wall, window: small }], trimMat: M.white,
    each: ({ seg, storey }) => (storey ? (seg === 1 ? { ...small, w: 0.72 } : undefined) : seg === 3 ? { door: { w: 1.85, h: 2.95, head: 'round', reveal: 0.9, transom: 0, panels: [2, 4], mat: M.dark } } : null),
  });
  cor(WING);
  if (!g.far) {
    g.mat(M.white).sweep({ path: WING.slice(0, 5), y: low + 0.2, profile: [[0, 0], [0.09, 0.03], [0.12, 0.2], [0, 0.26]] });
    onRun(g, W0, W1, (len) => {
      const X = (x) => ((W0[0] - x) / (W0[0] - W1[0])) * len;
      g.put(pil, X(-11.55), 0, 0);
      g.put(pil, len - 0.42, 0, 0);
      // the narrow blind window beside the pair, the band round the passage
      g.mat(M.white).box({ w: 0.62, h: 1.3, d: 0.05, x: X(-10.5), y: 5.05, z: 0.025, open: 'k' });
      archTrim(g, { x: X(-13.57), y: 0, w: 1.85, h: 2.95, t: 0.26, d: 0.05, key: false });
      porch(g, M, X(-9.64));
    });
    onRun(g, W1, WING[5], () => g.put(pil, 0.42, 0, 0));
  }
  // beside the gate: two tall windows under two small ones
  const lower = { w: 0.85, h: 2.5, sill: 1.05, head: 'segment', rise: 0.12, reveal: 0.24, bars: [2, 3], lit: 0.3, surround: { type: 'architrave', w: 0.22, proj: 0.08 }, keystone: true, ...frame };
  g.facade({
    path: BESIDE, segments: { 0: { bays: 2, margin: 0.42 } }, plinth: { h: Y.base, proj: 0.09, mat: M.plinth },
    storeys: [{ h: 5.0 - Y.base, mat: M.wall, window: lower }, { h: 1.72, mat: M.wall, window: { ...small, w: 0.72, sill: 0.42, bars: [2, 2] } }], trimMat: M.white,
  });
  cor(BESIDE);
  onRun(g, BESIDE[0], BESIDE[1], (len) => {
    if (g.far) return;
    g.mat(M.white).box({ w: len, h: 0.3, d: 0.2, x: len / 2, y: 4.95, z: 0.1, open: 'k' });
    g.box({ w: 0.42, h: 6.4, d: 0.12, x: 0.24, y: Y.base, z: 0.06, open: 'kbt' });
    for (const x of [1.36, 3.24]) {
      g.mat(M.white).box({ w: 0.86, h: 0.42, d: 0.05, x, y: 4.36, z: 0.025, open: 'k' });
      g.mat(M.white).box({ w: 1.2, h: 0.75, d: 0.05, x, y: 0.5, z: 0.025, open: 'k' });
      g.mat(M.wall).box({ w: 0.72, h: 0.42, d: 0.02, x, y: 0.66, z: 0.055, open: 'k' });
    }
  });
}

/** The brick porch of the wing with its tin roof and the canopy over the door. */
function porch(g, M, x) {
  const w = 2.25, d = 2.2, h = 3.72;
  g.push().at(x, 0, 0);
  g.mat(M.wall).box({ w, h, d, z: d / 2, open: 'kbt' });
  g.mat(M.white);
  for (const s of [-1, 1]) g.box({ w: 0.34, h, d: 0.06, x: s * (w / 2 - 0.17), z: d + 0.03, open: 'kb' }).box({ w: 0.06, h, d: 0.34, x: s * (w / 2 + 0.03), z: d - 0.17, open: 'b' });
  g.box({ w: w + 0.2, h: 0.16, d: d + 0.1, y: h - 0.2, z: d / 2 + 0.05, open: 'k' });
  g.mat(M.wood).box({ w: 0.92, h: 2.45, d: 0.05, y: 0.15, z: d + 0.03, open: 'kb' });
  g.mat(M.plinth).box({ w: 1.5, h: 0.15, d: 0.6, z: d + 0.3, open: 'kb' });
  const a = w / 2 + 0.2, b = d + 0.2, t = [0, 4.5, 0.6];
  g.mat(M.roof).face([[-a, h, b], [a, h, b], t]);
  g.face([[a, h, b], [a, h, 0], [0, 4.5, 0], t]).face([[-a, h, 0], [-a, h, b], t, [0, 4.5, 0]]);
  if (g.near) {
    for (const s of [-1, 1]) g.quad(...(s > 0 ? [[0, 3.12, d + 0.95], [0.85, 2.8, d + 0.95], [0.85, 2.8, d], [0, 3.12, d]] : [[-0.85, 2.8, d + 0.95], [0, 3.12, d + 0.95], [0, 3.12, d], [-0.85, 2.8, d]]));
    g.mat(M.iron).face([[-0.85, 2.78, d + 0.95], [0.85, 2.78, d + 0.95], [0, 3.1, d + 0.95]]);
    g.quad([-0.85, 2.77, d], [0.85, 2.77, d], [0.85, 2.77, d + 0.95], [-0.85, 2.77, d + 0.95]);
    for (const s of [-1, 1]) g.tube({ path: [[s * 0.78, 2.78, d + 0.9], [s * 0.7, 2.2, d + 0.35], [s * 0.7, 2.05, d]], r: 0.025, segments: 4 });
  }
  g.pop();
}

/** The sides nobody sees from the streets: plain walls with a row of windows to the yard, a blank one to the neighbour. */
function yard(g, M, frame) {
  g.facade({
    path: YARD, segments: { 0: { bays: 6, margin: 1.2 }, 1: { blank: true }, 2: { blank: true }, 3: { blank: true } },
    storeys: [{ h: 6.72, mat: M.wall, window: { ...WIN, sill: 1.75, surround: { type: 'band', w: 0.22 }, ...frame } }], trimMat: M.white,
  });
  if (!g.far) g.mat(M.white).sweep({ path: YARD, y: 6.72, profile: [[0, 0], [0.1, 0.1], [0.42, 0.45], [0.42, Y.eave - 6.72], [0, Y.eave - 6.72]] });
}

/** The parapet: white piers over the pilasters, white panels in red fields between them. The transept breaks it. */
function parapet(g, M) {
  const y0 = Y.eave, y1 = Y.attic - 0.2, th = 0.28;
  const cop = (path, closed) => g.mat(g.far ? M.white : M.zinc).sweep({ path, closed, y: y1, caps: true, profile: g.far ? [[0, 0], [0.05, 0.2], [-th, 0.2], [-th, -0.5]] : [[0, 0], [0.09, 0.05], [0.09, 0.15], [-0.1, 0.2], [-th, 0.15], [-th, -0.5]] });
  const panel = (len, stops) => {
    g.mat(g.far ? M.mix : M.wall).quad([0, y0, 0], [len, y0, 0], [len, y1, 0], [0, y1, 0]);
    if (g.far) return;
    g.mat(M.white);
    for (const [x, w] of stops) g.box({ w, h: y1 - y0 + 0.02, d: 0.09, x, y: y0, z: 0.045, open: g.near ? 'kbt' : 'kbtlr' });
    for (let i = 0; i + 1 < stops.length; i++) {
      const a = stops[i][0] + stops[i][1] / 2 + 0.16, b = stops[i + 1][0] - stops[i + 1][1] / 2 - 0.16;
      if (b - a > 0.4) g.box({ w: b - a, h: 0.58, d: 0.045, x: (a + b) / 2, y: y0 + 0.24, z: 0.022, open: g.near ? 'k' : 'kbtlr' });
    }
  };
  const arm0 = 0.75, arm1 = -8.95;
  const south = PIL_S.map((z) => 23.16 - z);
  onRun(g, S(23.16), S(-12.77), (len) => {
    const cut = (a, b) => { g.push().at(a, 0, 0); panel(b - a, south.filter((x) => x > a && x < b).map((x) => [x - a, 0.76])); g.pop(); };
    cut(0, 23.16 - arm0);
    cut(23.16 - arm1, len);
  });
  const runs = [[MAIN[0][0], MAIN[2][0], (l) => [[0.2, 0.4], [l - 0.44, 0.76]]], [S(-12.77), EAST[0], (l) => [[0.4, 0.76], [l - 0.36, 0.7]]],
    [EAST[7], [-7.38, -12.86], (l) => [[0.36, 0.7], [l - 0.42, 0.76]]], [[-7.38, -12.86], W0, (l) => [[0.42, 0.76], [l - 0.36, 0.7]]],
    [W0, W1, (l) => [[0.3, 0.5], [4.0, 0.76], [l - 0.42, 0.76]]], [W1, WING[5], (l) => [[0.42, 0.76], [l - 0.4, 0.76]]],
    [BESIDE[0], BESIDE[1], (l) => [[0.24, 0.45], [l - 0.24, 0.45]]]];
  for (const [a, b, st] of runs) onRun(g, a, b, (len) => panel(len, st(len)));
  for (let i = 0; i < 7; i++) onRun(g, EAST[i], EAST[i + 1], (len) => {
    const st = { 0: [[0.2, 0.4], [len + 0.3, 0.4]], 1: [[-0.3, 0.4], [len + 0.3, 0.4]], 2: [[-0.3, 0.4], [len * 0.36, 0.76], [len + 0.3, 0.4]], 3: [[-0.3, 0.4], [len + 0.3, 0.4]], 4: [[-0.3, 0.4], [len * 0.64, 0.76], [len + 0.3, 0.4]], 5: [[-0.3, 0.4], [len + 0.3, 0.4]], 6: [[-0.3, 0.4], [len - 0.2, 0.4]] }[i];
    g.mat(g.far ? M.mix : M.wall).quad([0, y0, 0], [len, y0, 0], [len, y1, 0], [0, y1, 0]);
    if (g.far) return;
    g.mat(M.white);
    // the panels run on round the apse: only the piers stop them
    for (const [x, w] of st) if (x > 0 && x < len) g.box({ w, h: y1 - y0 + 0.02, d: 0.1, x, y: y0, z: 0.05, open: g.near ? 'kbt' : 'kbtlr' });
    for (let j = 0; j + 1 < st.length; j++) {
      const a = st[j][0] < 0 ? 0 : st[j][0] + st[j][1] / 2 + 0.12, b = st[j + 1][0] > len ? len : st[j + 1][0] - st[j + 1][1] / 2 - 0.12;
      g.box({ w: b - a, h: 0.58, d: 0.045, x: (a + b) / 2, y: y0 + 0.24, z: 0.022, open: g.near ? 'k' : 'kbtlr' });
    }
  });
  g.mat(g.far ? M.mix : M.wall);
  skirt(g, YARD, false, y0, y1);
  // the coping in two runs: from the arm round the apse and the wing to the gate, and back along the street
  cop([S(arm1), S(-12.77), ...EAST, [-7.38, -12.86], ...WING.filter((_, i) => i === 0 || i > 3), ...YARD.slice(1), BESIDE[1], S(23.16), S(arm0)], false);
  thermal(g, M);
}

/** Over the three windows the parapet rises: a wide low window under an arch between two white panels. */
function thermal(g, M) {
  onRun(g, S(12.3), S(3.95), (len) => {
    const y = Y.eave, h = 9.05 - y, zf = 0.06, x = len / 2;
    if (g.far) return void g.mat(M.mix).box({ w: len, h, d: 0.4, x, y, z: -0.14, open: 'b' });
    g.mat(M.wall).box({ w: len, h: h - 0.14, d: 0.4, x, y, z: zf - 0.2, open: 'bt' });
    g.mat(M.white);
    for (const s of [0.36, len - 0.36]) g.box({ w: 0.72, h: h - 0.14, d: 0.09, x: s, y, z: zf + 0.045, open: 'kbt' });
    // the head of the window and what is left of the panels beside it
    const w = 3.9, rise = 1.0, s0 = y + 0.05, n = g.seg(12, 6), a = w / 2;
    const arcY = (u) => s0 + rise * Math.sqrt(Math.max(0, 1 - u * u * 0.92)) - rise * 0.28;
    const pts = [];
    for (let i = 0; i <= n; i++) { const u = -1 + (2 * i) / n; pts.push([x + a * u, arcY(u)]); }
    for (const s of [-1, 1]) {
      const X = (d) => x + s * d, p = [[X(len / 2 - 0.85), y + 0.2, zf + 0.03], [X(a + 0.32), y + 0.2, zf + 0.03], [X(a * 0.82), 8.72, zf + 0.03], [X(len / 2 - 0.85), 8.72, zf + 0.03]];
      g.mat(M.white).face(s > 0 ? [p[1], p[0], p[3], p[2]] : p);
    }
    g.mat({ ...M.glass, aux: g.litAux(0.3) }).face([[x - a, s0, zf + 0.02], [x + a, s0, zf + 0.02], ...pts.slice().reverse().map((p) => [p[0], p[1], zf + 0.02])]);
    g.mat(M.frame);
    for (const u of [-0.5, 0, 0.5]) g.box({ w: 0.07, h: arcY(u) - s0, d: 0.04, x: x + a * u, y: s0, z: zf + 0.03, open: 'kbt' });
    g.mat(M.white).sweepV({ path: pts, z: zf, profile: g.near ? [[0, 0], [0.09, 0], [0.09, 0.1], [0, 0.14]] : [[0.05, 0], [0.05, 0.12]] });
    g.mat(M.zinc).box({ w: len + 0.2, h: 0.14, d: 0.56, x, y: y + h - 0.14, z: zf - 0.2 });
  });
}

/* ------------------------------------------------------------------------------------------ the roofs, the arms, the gable */

function roofs(g, M) {
  const y = 7.86, y1 = 10.6, xr = 1.2, za = 20.4, zb = -8.6;
  g.mat(M.roof).flood(0.35);
  const inner = [[7.0, 27.5], [7.0, 23.0], [9.5, 23.0], [9.2, -12.5], [5.4, -12.5], [-3.2, -12.5], [-7.2, -12.6], [-7.4, -9.2], [-14.9, -9.35], [-14.95, -4.7], [-11.2, -4.7], [-11.25, 18.35], [-15.35, 18.4], [-15.5, 28.2]];
  if (!g.far) g.prism({ pts: inner, y0: y - 0.1, y1: y - 0.03, sides: false, bottom: false });
  const S1 = (x) => y + ((9.4 - x) / (9.4 - xr)) * (y1 - y);
  const xs = 9.4, xn = -11.2, z1 = 27.6;
  // the slope to the street with the step of the plan at the gate, the slope to the yard, the hip over the western wall
  const xk = 7.1, tk = (xs - xk) / (xs - xr), zk = z1 - (z1 - za) * tk;
  g.face([[xs, y, 23.0], [xs, y, zb], [xr, y1, zb], [xr, y1, za], [xk, S1(xk), zk], [xk, S1(xk), 23.0]]);
  g.quad([xk, y - 0.05, zk], [xk, y - 0.05, 23.0], [xk, S1(xk), 23.0], [xk, S1(xk), zk]);
  g.quad([xn, y, zb], [xn, y, z1], [xr, y1, za], [xr, y1, zb]);
  g.face([[xn, y, z1], [xk, y, z1], [xk, S1(xk), zk], [xr, y1, za]]);
  // round the foot of the drum to the east: up from the walls to the low octagon, a half cone over the apse
  g.quad([xs, y, -12.5], [xn + 4, y, -12.5], [-2.6, y1 + 0.2, -9.0], [4.8, y1 + 0.2, -9.0]);
  g.face([[xs, y, zb], [xs, y, -12.5], [4.8, y1 + 0.2, -9.0], [xr, y1, zb]]);
  g.face([[xn + 4, y, -12.5], [xn + 4, y, zb], [xr, y1, zb], [-2.6, y1 + 0.2, -9.0]]);
  const ring = APSE_AT.map((a) => [APSE[0] + 4.7 * Math.sin(a * DEG), y + 0.25, APSE[1] - 4.7 * Math.cos(a * DEG)]);
  for (let i = 0; i < 7; i++) g.face([ring[i], ring[i + 1], [APSE[0], y1 + 0.5, -9.0]]);
  g.flood(1);
  for (const s of [-1, 1]) {
    g.push().at(DOME[0], 0, DOME[1]).rotY(s * 90);
    arm(g, M, s > 0 ? S(DOME[1])[0] - DOME[0] + 0.02 : 8.42);
    g.pop();
  }
  apseGable(g, M);
  // the little gabled houses on the diagonals at the foot of the drum
  for (const t of [45, 135, 225, 315]) {
    g.push().at(DOME[0], 0, DOME[1]).rotY(t);
    const w = 2.2, z = 6.7, e = 11.15, a = w / 2 + 0.22, top = 11.8;
    g.mat(g.far ? M.drumMix : M.drum).box({ w, h: e - 8.2, d: 2.0, y: 8.2, z: z - 1.0, open: 'kbt' });
    g.mat(M.white).face([[-w / 2 - 0.1, e, z + 0.01], [w / 2 + 0.1, e, z + 0.01], [0, top - 0.06, z + 0.01]]);
    if (g.near) { g.box({ w: w + 0.3, h: 0.16, d: 0.16, y: e - 0.12, z: z + 0.08, open: 'k' }); }
    g.mat(M.roof).quad([a, e - 0.12, z + 0.2], [a, e - 0.12, 4.6], [0, top, 4.6], [0, top, z + 0.2]);
    g.quad([-a, e - 0.12, 4.6], [-a, e - 0.12, z + 0.2], [0, top, z + 0.2], [0, top, 4.6]);
    g.pop();
  }
  if (g.far) return;
  // chimneys and the hatch behind the parapet of the street
  for (const [x, z, h] of [[-4.6, 22.5, 1.6], [-6.2, 6.0, 1.7], [4.9, 12.6, 1.2]]) {
    g.mat(M.white).box({ w: 0.9, h, d: 0.6, x, y: 9.0, z, open: 'b' });
    g.mat(M.zinc).box({ w: 1.06, h: 0.1, d: 0.76, x, y: 9.0 + h, z });
  }
}

/** An arm of the transept over the cornice, its front at `zf`: a window between two oval niches under a pediment. */
function arm(g, M, zf) {
  const a = 4.85, y0 = Y.eave, y1 = 9.92, y2 = 10.32, zb = 4.6;
  const f = g.facade({
    path: [[-a, zb], [-a, zf], [a, zf], [a, zb]], y: y0,
    segments: { 0: { blank: true }, 1: { bays: 1, margin: g.far ? 3.4 : 0 }, 2: { blank: true } },
    storeys: [{ h: y1 - y0, mat: g.far ? M.mix : M.wall, window: { w: 1.45, h: 1.32, sill: 0.05, head: 'segment', rise: 0.22, bars: [2, 2], reveal: 0.25, frameMat: M.light, frame: 0.07, lit: 0.3 } }], trimMat: M.white,
  });
  const path = [[-a, zb], [-a, zf], [a, zf], [a, zb]];
  g.mat(M.white).sweep({ path, y: y1, profile: g.near ? [[0.03, 0], [0.06, 0.1], [0.2, 0.18], [0.34, 0.24], [0.36, 0.36], [0, y2 - y1]] : [[0, 0], [0.36, 0.24], [0.36, y2 - y1], [0, y2 - y1]] });
  gable(g, { w: 2 * a, x: 0, y: y2, z: zf, rise: 1.36, recess: 0.08, depth: zf - 3.6, cornice: { h: 0.32, proj: 0.36 }, mat: M.white, tympanumMat: g.far ? M.mix : M.wall, roofMat: M.roof });
  if (g.far) return;
  f.segments[1].frame(() => {
    const c = a;
    g.mat(M.white);
    for (const x of [-4.5, -2.25, 2.25, 4.5]) {
      g.mat(M.white).box({ w: 0.62, h: y1 - y0, d: 0.1, x: c + x, y: y0, z: 0.05, open: 'kbt' });
      if (g.near) g.mat(M.wall).box({ w: 0.2, h: 1.5, d: 0.02, x: c + x, y: y0 + 0.42, z: 0.105, open: 'k' });
    }
    g.mat(M.white);
    if (g.near) segmentBand(g, { x: c, y: y0 + 0.05, w: 1.45, h: 1.32, rise: 0.22, t: 0.34, d: 0.13, ears: 0.18 });
    g.box({ w: 0.36, h: 0.4, d: 0.2, x: c, y: y0 + 1.42, z: 0.1, open: 'kb' });
    for (const x of [-3.38, 3.38]) {
      // an octagon of white with a sunk oval
      const w = 0.78, h = 0.98, q = 0.3, y = 8.5, o = [[-w + q, -h], [w - q, -h], [w, -h + q], [w, h - q], [w - q, h], [-w + q, h], [-w, h - q], [-w, -h + q]].map((p) => [c + x + p[0], y + p[1]]);
      if (g.near) g.extrude({ pts: o, z0: 0, z1: 0.09, back: false });
      else g.face(o.map((p) => [p[0], p[1], 0.08]));
      const n = g.seg(16, 8), e = [];
      for (let i = 0; i < n; i++) { const t = (i / n) * 2 * Math.PI; e.push([c + x + 0.48 * Math.cos(t), y + 0.68 * Math.sin(t)]); }
      g.mat(M.sunk).face(e.map((p) => [p[0], p[1], 0.1]));
      if (g.near) g.mat(M.shade).face(e.map((p) => [(p[0] - c - x) * 0.78 + c + x + 0.07, (p[1] - y) * 0.78 + y - 0.08, 0.105]));
      g.mat(M.white);
      if (g.near) g.sweepV({ path: e.slice().reverse(), closed: true, z: 0.09, profile: [[0, 0], [0.07, 0.03], [0.07, 0.1], [0, 0.13]] });
    }
  });
  // the panels on the returns of the arm
  for (const i of [0, 2]) f.segments[i].frame(() => g.mat(M.white).box({ w: 2.4, h: 1.05, d: 0.05, x: f.segments[i].len / 2, y: 8.75, z: 0.025, open: 'k' }));
}

/** The Baroque gable of the apse, following its curve: a tall field between two volutes. Angles from the axis, +x. */
const GABLE = [[66, 8.56], [58, 8.74], [52, 9.12], [46, 9.78], [41, 10.14], [36.5, 10.1], [33, 9.74], [30.5, 9.32], [25.5, 9.04], [21, 9.12], [17.8, 9.5], [16.4, 10.15], [16.2, 10.72], [15.6, 11.05], [12, 11.3], [6.5, 11.5], [0, 11.57]];
function apseGable(g, M) {
  const R = R_APSE - 0.12, y0 = Y.attic - 0.12;
  const P = (a, y, r = R) => [APSE[0] + r * Math.sin(a * DEG), y, APSE[1] - r * Math.cos(a * DEG)];
  const pick = g.near ? GABLE : g.mid ? GABLE.filter((_, i) => [0, 2, 4, 6, 8, 10, 12, 13, 15, 16].includes(i)) : [GABLE[0], GABLE[4], GABLE[8], GABLE[13], GABLE[16]];
  const line = [...pick, ...pick.slice(0, -1).reverse().map(([a, y]) => [-a, y])];
  const ring = (r, f) => line.map(([a, y]) => P(a, f(y), r));
  g.mat(g.far ? M.mix : M.wall);
  sheet(g, [ring(R, () => y0), ring(R, (y) => y)], { smooth: true });
  sheet(g, [ring(R - 0.42, () => 8.0).reverse(), ring(R - 0.42, (y) => y).reverse()], { smooth: true });
  // the moulding along the top: out from the field and back over the thickness
  g.mat(M.white);
  const edge = g.near ? [[0, -0.3], [0.12, -0.26], [0.14, -0.1], [0.26, 0.0], [0.26, 0.1], [-0.5, 0.12]] : [[0.05, -0.26], [0.24, 0.05], [-0.46, 0.1]];
  const n = line.length;
  // the moulding stands square to the line of the top, so that it keeps its width down the flanks
  const nor = line.map((_, i) => {
    const a = line[Math.max(0, i - 1)], b = line[Math.min(n - 1, i + 1)], dx = (a[0] - b[0]) * DEG * R, dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
    return [(dy / l) / (DEG * R), dx / l]; // out of the field: degrees, metres
  });
  sheet(g, edge.map(([o, h]) => line.map(([a, y], i) => P(a + nor[i][0] * h, y + nor[i][1] * h, R + o))), { smooth: false });
  if (g.far) return;
  for (const s of [-1, 1]) {
    // the eye of the volute
    const c = P(s * 36, 9.52, R);
    g.push().at(c[0], c[1], c[2]).rotY(180 - s * 36);
    if (g.near) {
      const spiral = [];
      for (let i = 0; i <= 14; i++) { const t = (i / 14) * 1.6 * 2 * Math.PI, r = 0.5 - 0.029 * i; spiral.push([s * r * Math.cos(t + 1.2), r * Math.sin(t + 1.2)]); }
      g.sweepV({ path: s > 0 ? spiral : spiral.reverse(), z: 0, profile: s > 0 ? [[0, -0.08], [0.2, -0.06], [0.2, 0.06], [0, 0.08]] : [[0, -0.08], [0.2, -0.06], [0.2, 0.06], [0, 0.08]] });
      g.push().scale(1, 1, 0.8).ball({ r: 0.15, segments: 8, rings: 5 }).pop();
    } else g.box({ w: 0.8, h: 0.8, d: 0.18, y: -0.4, z: 0.09, open: 'k' });
    g.pop();
  }
}

/* ------------------------------------------------------------------------------------------ the main dome */

/** An octagon with its sides on the axes longer than the diagonal ones: apothem `a`, half of a long side `f`; the front first. */
const oct = (a, f) => [[-f, a], [f, a], [a, f], [a, -f], [f, -a], [-f, -a], [-a, -f], [-a, f]];

/** A strip on both sides of every corner of a ring, a hand of wall left between them. */
function paired(g, M, ring, o) {
  const strip = g.part((p) => {
    p.mat(M.white);
    if (p.near) flatPilaster(p, o);
    else p.box({ w: o.w, h: o.h, d: o.proj, y: o.y, z: o.proj / 2, open: 'kbt' });
  });
  ring.forEach((a, i) => onRun(g, a, ring[(i + 1) % ring.length], (len) => { g.put(strip, 0.4, 0, 0); g.put(strip, len - 0.4, 0, 0); }));
}

function centre(g, M) {
  g.push().at(DOME[0], 0, DOME[1]);
  const low = oct(4.95, 2.62), drum = oct(4.75, 2.54), top = 18.87, foot = 14.2;
  const wall = g.far ? M.drumMix : M.drum;
  g.mat(wall);
  skirt(g, low, true, 8.0, Y.low - 0.45);
  paired(g, M, low, { y: 10.0, h: Y.low - 0.45 - 10.0, w: 0.46, proj: 0.1, cap: 0.26, base: 0.02 });
  g.mat(M.white).sweep({ path: low, closed: true, y: Y.low - 0.45, profile: g.near ? [[0.02, 0], [0.12, 0.08], [0.14, 0.2], [0.38, 0.28], [0.42, 0.45]] : [[0, 0], [0.42, 0.28], [0.42, 0.45]] });
  g.mat(M.zinc);
  apron(g, oct(5.37, 2.82), Y.low, oct(4.75, 2.54), foot + 0.05);
  // the drum
  const W = { w: 1.12, h: 2.5, sill: 0.62, reveal: 0.26, bars: [3, 5], lit: 0.45, frameMat: M.light, frame: 0.07 };
  const f = g.facade({
    path: drum, closed: true, y: foot,
    segments: Object.fromEntries([0, 1, 2, 3, 4, 5, 6, 7].map((i) => [i, { bays: 1, margin: g.far ? (i % 2 ? 0.9 : 1.9) : 0 }])),
    storeys: [{ h: top - foot, mat: wall, window: W }], trimMat: M.white,
  });
  paired(g, M, drum, { y: foot, h: top - foot, w: 0.48, proj: 0.13, cap: 0.62, base: 0.34 });
  if (!g.far) {
    const dress = g.part((p) => {
      const y = foot + W.sill;
      if (p.near) {
        p.mat(M.white).sweepV({ path: [[-W.w / 2, y], [-W.w / 2, y + W.h], [W.w / 2, y + W.h], [W.w / 2, y]], z: 0, profile: [[0, 0], [0.08, 0], [0.08, 0.16], [0.12, 0.2], [0.12, 0.28], [0, 0.28]] });
        for (const s of [-1, 1]) p.box({ w: 0.12, h: 0.5, d: 0.1, x: s * 0.9, y: y + W.h - 0.3, z: 0.05, open: 'k' });
      }
      p.mat(M.white).box({ w: 1.86, h: 0.16, d: 0.2, y: y - 0.16, z: 0.1, open: 'k' });
      p.box({ w: 1.3, h: 0.32, d: 0.07, y: y + W.h + 0.26, z: 0.035, open: 'k' });
      if (p.near) p.pediment({ type: 'triangle', w: 1.7, x: 0, y: 17.92, z: 0.08, rise: 0.5, recess: 0.05, depth: 0, cornice: { h: 0.14, proj: 0.2 }, mat: M.white, tympanumMat: M.white });
      else p.face([[-1.0, 17.9, 0.12], [1.0, 17.9, 0.12], [0, 18.62, 0.12]]);
    });
    for (const s of f.segments) s.frame(() => g.put(dress, s.len / 2, 0, 0));
    if (g.near) {
      // carved capitals: leaves in two rows under a small volute
      const leaf = g.part((p) => {
        p.mat(M.white);
        for (const [y, d] of [[0, 0.12], [0.2, 0.17]]) for (const x of [-0.17, 0, 0.17]) p.box({ w: 0.13, h: 0.2, d, x, y, z: 0.13 + d / 2 - 0.02, open: 'k' });
      });
      drum.forEach((p, i) => onRun(g, p, drum[(i + 1) % 8], (len) => { for (const x of [0.4, len - 0.4]) g.put(leaf, x, top - 0.6, 0); }));
      // the iron rail on the lower cornice
      const R = oct(5.27, 2.77);
      g.mat(M.iron);
      for (const y of [14.45, 14.95]) g.tube({ path: R.map((p) => [p[0], y, p[1]]), r: 0.02, segments: 4, closed: true });
      R.forEach((p, i) => { const q = R[(i + 1) % 8], n = i % 2 ? 3 : 5; for (let j = 0; j < n; j++) g.box({ w: 0.03, h: 1.0, d: 0.03, x: p[0] + ((q[0] - p[0]) * j) / n, y: Y.low, z: p[1] + ((q[1] - p[1]) * j) / n, open: 'b' }); });
    }
  }
  order(g.mat(M.white), { path: drum, closed: true, y: top, h: Y.drum - top, order: 'tuscan', proj: 0.46, friezeMat: wall });
  g.mat(M.dome);
  if (!g.far) apron(g, oct(5.2, 2.78), Y.drum - 0.01, oct(4.72, 2.52), Y.drum + 0.12);
  // the faceted dome: towards the lantern the octagon grows regular
  const all = [[20.6, 4.7], [21.2, 4.68], [22.0, 4.56], [22.8, 4.36], [23.6, 4.08], [24.4, 3.76], [25.1, 3.42], [25.8, 2.98], [26.35, 2.5], [26.85, 1.94], [27.25, 1.25]];
  const rows = g.near ? all : g.mid ? all.filter((_, i) => i % 2 === 0) : [all[0], all[3], all[6], all[10]];
  const rings = rows.map(([y, a]) => [y, a, a * (0.415 + 0.12 * Math.min(1, Math.max(0, (a - 1.3) / 2.6)))]);
  for (let i = 0; i < 8; i++) sheet(g, rings.map(([y, a, q]) => { const o = oct(a, q); return [[o[i][0], y, o[i][1]], [o[(i + 1) % 8][0], y, o[(i + 1) % 8][1]]]; }), { smooth: true });
  if (g.near) for (let i = 0; i < 8; i++) g.tube({ path: rings.map(([y, a, q]) => [oct(a, q)[i][0], y, oct(a, q)[i][1]]), r: 0.055, segments: 5 });
  lantern(g, M, { a: 1.22, y0: 27.1, y1: 29.95, y2: Y.lantern, w: 0.62, h: 1.5, sill: 0.75, wall, foot: 0.5 });
  facetOnion(g, { neck: 0.76, y0: 30.85, y1: 31.1, r: 1.22, yw: 32.05, ball: 34.55, br: 0.3, top: Y.cross, sides: 8, metal: M.onion, gold: M.gold, ring: false, up: [[0.08, 0.97], [0.17, 0.87], [0.26, 0.7], [0.35, 0.48], [0.44, 0.31], [0.55, 0.2], [0.75, 0.13], [1, 0.1]] });
  if (g.near) rays(g, M, 36.45, 0.62);
  g.pop();
}

/** The gilded rays in the crossing of the cross. */
function rays(g, M, y, r) {
  g.mat(M.gold).flood(1.5);
  for (const t of [30, 60, 120, 150, 210, 240, 300, 330]) g.tube({ path: [[0, y, 0], [r * Math.cos(t * DEG), y + r * Math.sin(t * DEG), 0]], r: 0.018, segments: 4 });
  g.flood(1);
}

/** An octagonal lantern with a window in every side and a small volute at every corner. */
function lantern(g, M, { a, y0, y1, y2, w, h, sill, wall, foot }) {
  const ring = ngon(8, a), s = 2 * a * Math.tan(Math.PI / 8);
  if (g.far) {
    g.mat(M.drumMix);
    skirt(g, ring, true, y0, y1);
  } else {
    g.facade({ path: ring, closed: true, y: y0, segments: Object.fromEntries(ring.map((_, i) => [i, { bays: 1, margin: 0 }])), storeys: [{ h: y1 - y0, mat: wall, window: { w, h, sill, reveal: 0.12, bars: [2, 3], frameMat: M.light, frame: 0.05, lit: 0.4 } }], trimMat: M.white });
    if (g.near) {
      const t = g.part((p) => p.mat(M.white).sweepV({ path: [[-w / 2, y0 + sill], [-w / 2, y0 + sill + h], [w / 2, y0 + sill + h], [w / 2, y0 + sill]], z: 0, closed: true, profile: [[0, 0], [0.05, 0], [0.05, 0.09], [0, 0.09]] }));
      ring.forEach((p, i) => onRun(g, p, ring[(i + 1) % 8], () => g.put(t, s / 2, 0, 0)));
    }
    cornerPilasters(g.mat(M.white), ring, { y: y0, h: y1 - y0, w: s * 0.13, proj: 0.06, cap: 0.16, base: 0.04 });
    const v = g.near && g.part((p) => {
      const q = foot, top = (y1 - y0) * 0.52;
      p.mat(M.white).push().rotY(-90).extrude({ pts: [[-0.1, -0.35], [q * 0.62, -0.5], [q * 0.68, 0.1], [q * 0.5, 0.42], [q * 0.3, 0.6], [q * 0.2, top], [-0.1, top + 0.12]], z0: -0.1, z1: 0.1 });
      p.pop();
    });
    if (v) for (let i = 0; i < 8; i++) { const t = 22.5 + i * 45, r = a / Math.cos(Math.PI / 8); g.push().rotY(t).at(0, y0, r); g.stamp(v); g.pop(); }
  }
  order(g.mat(M.white), { path: ring, closed: true, y: y1, h: y2 - y1, order: 'tuscan', proj: 0.38 });
  g.mat(M.onion).lathe({ sides: 8, profile: [[(a + 0.38) * 1.0824, y2 - 0.01], [a * 0.86, y2 + 0.14], [a * 0.62, y2 + 0.32]], crease: 20 });
}

/* ------------------------------------------------------------------------------------------ the bell tower */

const square = (h) => [[-h, h], [h, h], [h, -h], [-h, -h]];

function bellTower(g, M) {
  const turn = (fn) => [0, 1, 2, 3].forEach((i) => { g.push().rotY(i * 90); fn(i); g.pop(); });
  g.push().at(TOWER[0], 0, TOWER[1]);
  const a = 2.62, b = 2.4, c0 = 13.14, c1 = 13.8, p0 = 14.9, p1 = 20.35;
  if (g.far) {
    g.mat(M.mix);
    skirt(g, square(a), true, 8.2, c0);
    skirt(g, square(b), true, c1 - 0.1, p1);
    // from far away the arches are dark fields on the walls
    turn(() => {
      g.mat(M.dark).face([[-0.95, p0, b + 0.05], [0.95, p0, b + 0.05], [0.95, 18.4, b + 0.05], [0, 19.34, b + 0.05], [-0.95, 18.4, b + 0.05]]);
      g.mat(M.white).quad([-1.4, 10.3, a + 0.05], [1.4, 10.3, a + 0.05], [1.0, 12.9, a + 0.05], [-1.0, 12.9, a + 0.05]);
    });
  } else {
    // the lower tier: a blind arch in a wide white band, in it a round window in a white field
    const lowSide = g.part((p) => {
      const w = 1.8, h = 2.35, y = 10.0;
      p.mat(M.wall).wallOpenings({ x0: -a, y0: 8.2, w: 2 * a, h: c0 - 8.2, holes: [{ x: 0, y, w, h, head: 'round' }], depth: 0.16, z: a });
      p.face([[-w / 2, y, a - 0.16], [w / 2, y, a - 0.16], [w / 2, y + h - w / 2, a - 0.16], [w * 0.35, y + h - 0.26, a - 0.16], [0, y + h, a - 0.16], [-w * 0.35, y + h - 0.26, a - 0.16], [-w / 2, y + h - w / 2, a - 0.16]]);
      archTrim(p.mat(M.white), { y, z: a, w, h, t: 0.5, d: 0.12, key: false });
      p.push().at(0, 0, a - 0.16);
      const q = 0.62, pts = [[-q, y], [q, y], [q, 11.25]];
      for (let i = 1; i < 6; i++) pts.push([q * Math.cos((i / 6) * Math.PI), 11.25 + q * Math.sin((i / 6) * Math.PI)]);
      pts.push([-q, 11.25]);
      if (p.near) p.extrude({ pts, z0: 0, z1: 0.08, back: false }); else p.face(pts.map((t) => [t[0], t[1], 0.06]));
      p.oculus({ r: 0.38, y: 11.22, z: 0.08, ring: 0.1, proj: 0.05, lit: 0.2, trimMat: M.white });
      p.pop();
      for (const s of [-1, 1]) flatPilaster(p.mat(M.white), { x: s * (a - 0.36), y: 9.6, z: a, h: c0 - 9.6, w: 0.66, proj: 0.1, cap: 0.05, base: 0.02 });
    });
    turn(() => g.stamp(lowSide));
    // the belfry
    const B = { w: 1.9, h: 19.34 - p0 };
    const side = g.part((p) => {
      p.mat(M.wall).wallOpenings({ x0: -b, y0: c1 - 0.05, w: 2 * b, h: p1 - c1 + 0.05, holes: [{ x: 0, y: p0, w: B.w, h: B.h, head: 'round' }], depth: 0.62, z: b });
      p.mat(M.white);
      // the pedestal with its panel, the mouldings at the foot and at the spring of the arch
      p.box({ w: 1.95, h: 0.72, d: 0.05, y: 13.95, z: b + 0.025, open: 'k' });
      p.box({ w: 2 * b + 0.16, h: 0.15, d: 0.13, y: p0 - 0.15, z: b + 0.065, open: 'k' });
      for (const s of [-1, 1]) {
        const x = s * (b - 0.4), i = B.w / 2, o = b - 0.68;
        flatPilaster(p, { x, y: p0, z: b, h: p1 - p0, w: 0.54, proj: 0.13, cap: 0.5, base: 0.26 });
        p.box({ w: 0.62, h: 1.0, d: 0.1, x, y: c1, z: b + 0.05, open: 'kbt' });
        p.box({ w: o - i, h: 0.2, d: 0.09, x: s * ((o + i) / 2), y: 18.1, z: b + 0.045, open: 'k' });
        if (p.near) for (const [y, d] of [[p1 - 0.5, 0.1], [p1 - 0.32, 0.15]]) for (const t of [-0.17, 0, 0.17]) p.box({ w: 0.12, h: 0.18, d, x: x + t, y, z: b + 0.12 + d / 2, open: 'k' });
      }
      if (p.near) p.box({ w: 0.36, h: p1 - 19.34 + 0.05, d: 0.16, y: 19.3, z: b + 0.08, open: 'kb' });
      p.mat(M.iron);
      if (p.near) p.box({ w: B.w, h: 0.05, d: 0.04, y: p0 + 0.95, z: b - 0.3, open: 'lr' }).box({ w: B.w, h: 0.05, d: 0.04, y: p0 + 0.5, z: b - 0.3, open: 'lr' });
      p.mat(M.wood).box({ w: B.w, h: 0.14, d: 0.14, y: 18.1, z: b - 0.35, open: 'lr' });
    });
    turn(() => g.stamp(side));
    const q = b - 0.62;
    g.mat(M.dark);
    g.quad([-q, p0 - 0.02, q], [q, p0 - 0.02, q], [q, p0 - 0.02, -q], [-q, p0 - 0.02, -q]);
    g.quad([-q, p1, -q], [q, p1, -q], [q, p1, q], [-q, p1, q]);
    turn(() => {
      g.push().rotY(180).mat(M.dark);
      g.wallOpenings({ x0: -q, y0: p0, w: 2 * q, h: p1 - p0, holes: [{ x: 0, y: p0, w: B.w, h: B.h, head: 'round' }], depth: 0, z: -q });
      g.pop();
    });
    g.mat(M.bronze);
    bell(g, { y: 18.2, d: 1.25 });
    if (g.near) for (const [x, z, d] of [[0, 1.95, 0.72], [1.95, 0, 0.66], [0, -1.95, 0.6], [-1.95, 0, 0.55], [0.6, 1.95, 0.36], [1.95, -0.62, 0.36]]) bell(g, { x, y: 18.1, z, d });
  }
  g.mat(M.white).sweep({ path: square(a), closed: true, y: c0, profile: g.near ? [[0.02, 0], [0.1, 0.1], [0.12, 0.24], [0.3, 0.36], [0.34, 0.56], [0, c1 - c0]] : [[0, 0], [0.34, 0.4], [0.34, 0.56], [0, c1 - c0]] });
  if (!g.far) g.mat(M.zinc).quad([-a, c1 - 0.02, a], [a, c1 - 0.02, a], [a, c1 - 0.02, -a], [-a, c1 - 0.02, -a]);
  order(g.mat(M.white), { path: square(b), closed: true, y: p1, h: Y.belfry - p1, order: 'tuscan', proj: 0.56, friezeMat: g.far ? M.mix : M.wall });
  // the ledge, the bell-shaped dome of eight sides, the lantern, the needle
  const e = Y.belfry, k8 = 1.0824;
  g.mat(M.zinc);
  const sq = square(b + 0.56), o8 = [[-1.1, 2.62], [1.1, 2.62], [2.62, 1.1], [2.62, -1.1], [1.1, -2.62], [-1.1, -2.62], [-2.62, -1.1], [-2.62, 1.1]];
  g.loft({ rings: [at([sq[0], sq[1], sq[1], sq[2], sq[2], sq[3], sq[3], sq[0]], e - 0.01), at(o8, e + 0.22)], closed: true, smooth: false });
  const all = [[2.56, e + 0.15], [2.52, 22.3], [2.4, 22.9], [2.18, 23.45], [1.98, 23.95], [1.72, 24.4], [1.42, 24.8], [1.05, 25.15]];
  const prof = (g.near ? all : g.mid ? all.filter((_, i) => i % 2 === 1 || i === 0) : [all[0], all[3], all[7]]).map(([r, y]) => [r * k8, y]);
  g.mat(M.dome).lathe({ sides: 8, profile: prof, crease: 50 });
  if (g.near) for (let i = 0; i < 8; i++) { const t = (i + 0.5) * 45 * DEG; g.tube({ path: prof.map(([r, y]) => [r * Math.sin(t), y, r * Math.cos(t)]), r: 0.045, segments: 4 }); }
  lantern(g, M, { a: 0.98, y0: 25.05, y1: 27.35, y2: 27.9, w: 0.5, h: 1.2, sill: 0.62, wall: M.wall, foot: 0.45 });
  facetOnion(g, { neck: 0.52, y0: 28.1, y1: 28.45, r: 0.88, yw: 29.35, ball: 34.1, br: 0.25, top: Y.tower, sides: 8, metal: M.onion, gold: M.gold, ring: false, up: [[0.05, 0.97], [0.1, 0.86], [0.15, 0.66], [0.2, 0.44], [0.27, 0.31], [0.4, 0.23], [0.7, 0.15], [1, 0.08]] });
  if (g.near) rays(g, M, 35.85, 0.55);
  g.pop();
}

export function build(k, env) {
  const g = k.geo(env);
  const M = palette(k);
  g.flood(1);
  body(g, k, M);
  roofs(g, M);
  centre(g, M);
  bellTower(g, M);
  return g;
}

export function collision(c) {
  c.ring(RING, 0, Y.attic);
  c.ring(oct(5.0, 2.65).map((p) => [p[0] + DOME[0], p[1] + DOME[1]]), 0, Y.drum);
  c.ring(square(2.62).map((p) => [p[0] + TOWER[0], p[1] + TOWER[1]]), 0, Y.belfry);
}
