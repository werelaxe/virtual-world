/**
 * The Nakhimov Naval School on Petrogradskaya embankment (A. Dmitriev, 1909–1911, built as the City School House "in memory of Peter the
 * Great"): Petrine revival, grey below, light blue above with white trim, opposite the Aurora.
 *
 * Measured from six street panoramas of the embankment (cameras solved from the baked corners of the front, 14.4 + 16.3 + 70.1 m; heights
 * +- 0.25 m, positions +- 0.15 m): the axes of every window of the embankment front, the mouldings, the gables, the clock and the bust.
 * The tower was triangulated from four of them: its axis 17 m right of the middle and 5.7 m behind the front, the top 55 m over the
 * pavement. The lantern itself (in scaffolding on the panoramas of 2018) follows two photographs from Petrovskaya embankment.
 * The south front is seen only at a sharp angle: its piers are measured, the rest is the order of the embankment front. The rear wings and
 * the courtyard side are estimates on the baked outline.
 *
 * Local frame: +z looks at the Aurora (azimuth 65.1), x runs along the embankment to the north-north-west, 0 = middle of the long part.
 */
import { onRun } from '../../../world/landmark/ext/south-west/common.js';

import { Y, axis, holesOf, moulding, pier, rect, relief } from './nakhimov-school/front.js';
import { arcGable, clockPiece, gableArc, mainPortal, peter, sidePortal, trophies, wallLamp } from './nakhimov-school/ornament.js';

/** The baked outline, left to right seen from outside. */
export const RING = [
  [36.59, -41.39], [9.53, -41.42], [9.14, -20.73], [1.13, -20.53], [1.22, -15.15], [-29.54, -14.86], [-30.12, -16.15], [-31.07, -17.06],
  [-32.56, -17.53], [-33.97, -17.11], [-34.72, -16.15], [-35.14, -14.8], [-50.52, -14.66], [-50.41, -31.14], [-45.58, -31.22],
  [-43.83, -32.4], [-43.28, -34.07], [-43.91, -35.85], [-45.44, -37.11], [-47.44, -37.23], [-47.39, -42.35], [-65.07, -42.31],
  [-65.65, 0.54], [-51.27, 0.23], [-51.3, -3.84], [-35.04, -3.97], [-35.06, 0], [35.06, 0], [35.37, -13.88], [32.55, -13.92],
  [32.44, -19.78], [24.36, -19.83], [24.52, -36.27], [28.37, -35.89], [28.17, -31.8], [37.49, -31.95],
];
const P = (i) => RING[i];
/** The three high parts: the south wing, the long house, the low rear wing; between the first two the recessed link. */
const WING = [21, 22, 23, 24, 12, 13, 14, 15, 16, 17, 18, 19, 20].map(P);
const HOUSE = [26, 27, 28, 29, 30, 31, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(P);
const BACK = [31, 32, 33, 34, 35, 0, 1, 2].map(P);
const LINK = [24, 25, 11, 12].map(P);
/** The cornice of the link and of the rear wing, the top of the mansard over the link. */
const LINK_Y = 17.6, LINK_TOP = 18.5, LINK_ROOF = 22.0;

/** Piers of the embankment front, x and kind [M]. */
export const PIERS = [[-34.25, 'col'], [-23.25, 'col'], [-13.45, 'flat'], [-3.65, 'flat'], [6.15, 'col'], [11.2, 'col'], [23.05, 'col'], [28.5, 'col']];
/** The tower: its axis, the heights of its parts [M]. */
export const TOWER = { x: 17.0, z: -5.65, roof: 29.6, base: 30.6, deck: 33.1, lantern: 36.9, dome: 39.2, ball: 39.8, rod: 48.5, top: 55.2 };
const GABLE = 17.12;

/** Window axes of the embankment front [M]. */
export const AXES = [];
for (const x of [-32.55, -30.0, -27.45, -24.9]) AXES.push({ x, w: 1.07, b: 'arch', p: 'disc', u: 'strip', hood: 'curve', swag: true });
for (const x of [-32.1, -28.72, -25.35]) AXES.push({ x, w: 1.35, g: 'arch', e: 'square', groundOnly: true });
[-18.35, -8.55, 1.25].forEach((c, i) => {
  for (const s of [-1, 0, 1]) AXES.push({ x: c + s * 2.55, w: 1.45, gw: 0.86, g: i === 1 ? (s ? 'arch' : null) : 'flat', b: 'arch', p: i === 1 && !s ? null : 'bar', u: 'strip', hood: s ? null : 'crest', e: 'oval' });
});
for (const x of [7.75, 9.6, 24.85, 26.7]) AXES.push({ x, w: 0.95, b: 'flat', u: 'strip', hood: 'curve', e: 'high' });
for (const s of [-1, 0, 1]) AXES.push({ x: GABLE + s * 3.57, w: 1.95, gw: 1.92, g: 'big', b: 'arch', rise: 0.5, p: 'relief', u: 'thin', no3: !s, hood: 'drop', e: s ? 'high' : null });
for (const x of [30.2, 32.1]) AXES.push({ x, w: 0.95, b: 'flat', p: 'bar', u: 'strip' });
AXES.push({ x: 31.15, w: 1.9, g: 'arch', e: 'oval', groundOnly: true });

/** The face of the south wing on the embankment, x from its middle [M]. */
const EAST = [-3.55, 0, 3.55].map((x) => ({ x, w: 1.6, g: 'slits', b: 'arch', p: 'disc', u: 'frame', hood: 'curve', e: 'rect', ew: 0.95 }));
/** The south front, x from its middle: two axes, five between the piers, two. */
const SOUTH = [
  ...[-16.6, -13.35, 13.35, 16.6].map((x) => ({ x, w: 1.45, gw: 0.86, g: 'flat', b: 'arch', p: 'disc', u: 'frame', hood: 'curve', e: 'rect', ew: 0.95 })),
  ...[-6.7, -3.35, 0, 3.35, 6.7].map((x) => ({ x, w: 1.45, gw: 0.95, g: Math.abs(x) === 3.35 ? 'arch' : null, b: 'arch', p: x ? 'bar' : null, u: 'strip', hood: 'curve', e: 'high', ew: 1.2 })),
];

export const meta = {
  id: 'nakhimov-school',
  name: 'Нахимовское училище',
  replaces: [28712204],
  at: { e: 1139.34, n: 1866.585 },
  facing: 65.08,
  ground: 'curb',
  radius: 80,
  clear: [{ x: -44.8, z: -1.7, r: 4, props: ['memorial'] }], // the mapped bust: the model draws the standing admiral of the photographs
  midTo: 1000, // by the house, not by its needle
  height: 55.4,
  flood: { color: '#FFE6C2', strength: 0.7 },
  glass: { use: 'state', look: [40, 40, 40, 40] },
  studio: { detail: [-2, 5, 34, 14, 12, 0] },
  lamps: [{ x: 8.67, y: 5, z: 1.4, I: 0.5, R: 6 }, { x: 25.78, y: 5, z: 1.4, I: 0.5, R: 6 }, { x: -8.55, y: 5, z: 1.4, I: 0.5, R: 6 }],
};

export function collision(c) {
  c.ring(WING, -0.4, Y.top);
  c.ring(HOUSE, -0.4, Y.top);
  c.ring(BACK, -0.4, LINK_TOP);
  c.ring(LINK, -0.4, LINK_ROOF);
  c.floor(WING, Y.top);
  c.floor(HOUSE, Y.top + 2.4);
  c.floor(BACK, LINK_TOP);
  c.floor(LINK, LINK_ROOF);
  c.box({ x: TOWER.x, z: TOWER.z, w: 9.4, d: 9.4, y0: Y.top, y1: TOWER.roof, top: true });
  c.cylinder({ x: TOWER.x, z: TOWER.z, r: 1.9, y0: TOWER.roof, y1: TOWER.dome });
  for (const [x] of PIERS) c.box({ x, z: 0.22, w: 1.5, d: 0.5, y0: -0.4, y1: Y.belt });
  for (const x of [8.67, 25.78]) c.box({ x, z: 0.3, w: 4.1, d: 0.55, y0: -0.4, y1: 5 });
  c.box({ x: -8.55, z: 0.3, w: 3.0, d: 0.55, y0: -0.4, y1: 4.4 });
  for (const x of MINES) c.cylinder({ x, z: 1.35, r: 0.5, y0: -0.4, y1: 1.3 });
  c.box({ x: GARDEN.x, z: GARDEN.z, w: 1.3, d: 1.3, y0: -0.4, y1: 4.6 });
  c.wall([GARDEN.x0, GARDEN.front], [GARDEN.x1, GARDEN.front], 0, 0.9);
}

/** Two sea mines on their sinkers stand at the north pavilion, a monument to Nakhimov in the small garden before the link. */
const MINES = [21.2, 30.0];
const GARDEN = { x: -45.6, z: -1.5, x0: -51.2, x1: -39.4, front: 0.05 };

function mats(k) {
  const K = k.KIND, W = '#E9EBE6';
  return {
    white: k.mat(K.plaster, W),
    cut: k.mat(K.plaster, W, { pattern: 'rustic', param: 70 }),
    grey: k.mat(K.plaster, '#ADAEA9'),
    greyCut: k.mat(K.plaster, '#ADAEA9', { pattern: 'rustic', param: 63 }),
    greyField: k.mat(K.plaster, '#ADAEA9'),
    blue: k.mat(K.plaster, '#98CBDC'),
    blueLight: k.mat(K.plaster, '#B4D5E0'),
    // blue and the white bands on it, as they mix from afar
    blueFar: k.mat(K.plaster, BLUE),
    niche: k.mat(K.plaster, '#7FB2C9'),
    granite: k.mat(K.stone, '#C1BFB8', { pattern: 'ashlar', param: 52 }),
    tin: k.M.roof('#6B3F33'),
    roof: k.mat(K.roof, '#85604F', { pattern: 'seams', param: 55 }),
    copper: k.mat(K.roof, '#9A5A3E'),
    frame: k.mat(K.flat, '#2F2622'),
    pane: k.mat(K.glass, '#2F3A40'),
    oak: k.mat(K.wood, '#8E5C2E'),
    plate: k.mat(K.flat, '#5B4A3A'),
    bronze: k.mat(K.bronze, '#5C5C52'),
    iron: k.M.iron,
    lamp: k.M.lamp,
    dark: k.mat(K.flat, '#23272A'),
    red: k.mat(K.glazed, '#B02A2C'),
    paint: k.mat(K.glazed, '#ECECE8'),
    stoneDark: k.mat(K.polished, '#6B4A44'),
    hedge: k.mat(K.porous, '#4C6A3C'),
  };
}

/* ------------------------------------------------------------------------------------------------------ walls */

/** A grey and blue wall from `x0` to `x1` with the holes of its axes, up to `top`; the plinth in front of it. */
function wall(g, m, x0, x1, axes, top, o = {}) {
  const grey = [], blue = [];
  if (g.near) for (const a of axes) { const h = holesOf(a); grey.push(...h.grey); blue.push(...h.blue); }
  if (o.gate && g.near) grey.push(o.gate);
  const w = x1 - x0;
  g.mat(o.cut && !g.far ? m.greyCut : m.grey).wallOpenings({ x0, y0: 0, w, h: Y.belt, holes: grey });
  g.mat(g.far ? m.blueFar : m.blue).wallOpenings({ x0, y0: Y.belt, w, h: top - Y.belt, holes: blue });
  if (g.far) return;
  const gaps = (o.gaps || []).concat(o.gate ? [[o.gate.x - o.gate.w / 2, o.gate.x + o.gate.w / 2]] : []).sort((a, b) => a[0] - b[0]);
  const cuts = [x0, ...gaps.flat(), x1];
  for (let i = 0; i < cuts.length; i += 2) if (cuts[i + 1] - cuts[i] > 0.05) {
    g.mat(m.granite).sweep({ path: [[cuts[i], 0], [cuts[i + 1], 0]], y: 0, profile: [[0.1, 0], [0.1, Y.plinth - 0.12]], caps: true });
    g.mat(m.white).sweep({ path: [[cuts[i], 0], [cuts[i + 1], 0]], y: Y.plinth - 0.12, profile: [[0.1, 0], [0.1, 0.1], [0, 0.18]], caps: true });
  }
}

/** Windows of a wall for the far level: bands of the shader pattern between `cuts` (x of the piers), `n` axes in each. */
function farWindows(g, k, x0, x1, n, w, bands) {
  const pitch = (x1 - x0) / n;
  for (const [a, b, hex, ww] of bands) {
    const H = (b - a) * 1.5, mid = (a + b) / 2;
    g.mat(k.mat(k.KIND.plaster, hex, { pattern: 'windows', param: Math.min(15, Math.max(1, Math.round(((ww || w) / pitch) * 15))) * 16 + 10 }));
    g.quad([x0, mid - H / 2, 0.03], [x1, mid - H / 2, 0.03], [x1, mid + H / 2, 0.03], [x0, mid + H / 2, 0.03], [[0, 0.02], [n, 0.02], [n, 0.98], [0, 0.98]]);
  }
}
const GREY = '#ADAEA9', BLUE = '#ACD1DD';
const FAR = { ground: [2.6, 4.8, GREY], second: [6.6, 8.8, GREY], third: [Y.c0, Y.c1, BLUE], fourth: [Y.d0, Y.d1, BLUE], attic: [19.8, 21.2, BLUE] };

/** Puts the axes of a wall in place; equal ones are drawn once. */
function windows(g, m, axes) {
  if (g.far) return;
  const seen = new Map();
  for (const a of axes) {
    const { x, groundOnly, ...rest } = a;
    const key = JSON.stringify(rest);
    if (!seen.has(key)) seen.set(key, g.part((p) => axis(p, m, rest)));
    g.put(seen.get(key), x, 0, 0);
  }
}

/** Small windows of the basement in the plinth. */
function basement(g, m, xs, w = 0.85) {
  if (!g.near) return;
  for (const x of xs) {
    g.mat(m.dark);
    rect(g, x - w / 2, x + w / 2, 0.55, 1.15, 0.115);
    g.mat(m.iron);
    for (let i = 1; i < 5; i++) g.box({ w: 0.025, h: 0.6, d: 0.02, x: x - w / 2 + (w * i) / 5, y: 0.55, z: 0.125, open: 'ktb' });
  }
}

/** A copper drainpipe from the cornice to the pavement at `x`. */
function pipe(g, m, x, top, z = 0.2) {
  if (!g.near) return;
  g.mat(m.copper);
  g.tube({ path: [[x, top - 0.1, z + 0.35], [x, top - 0.7, z], [x, 0.5, z], [x, 0.25, z + 0.14]], r: 0.075, segments: 6 });
  g.lathe({ profile: [[0.08, 0], [0.2, 0.28], [0.2, 0.34]], segments: 7, x, y: top - 0.25, z: z + 0.32 });
}

/* ------------------------------------------------------------------------------------------- the long house */

function embankment(g, k, m) {
  const x0 = -35.06, x1 = 35.06, zs = [8.67, 25.78];
  wall(g, m, x0, x1, AXES, Y.top, { gaps: [[-10.05, -7.05], ...zs.map((x) => [x - 2.05, x + 2.05])] });
  windows(g, m, AXES);
  for (const [x, kind] of PIERS) g.push().at(x, 0, 0) && (pier(g, m, kind), g.pop());
  g.push().at(x1, 0, 0);
  pier(g, m, 'corner', 1);
  g.pop();
  if (g.far) {
    const b = FAR;
    farWindows(g, k, -33.5, -24.0, 4, 1.07, [b.second, b.third, b.fourth]);
    farWindows(g, k, -33.5, -24.0, 3, 1.05, [b.ground, b.attic]);
    for (const c of [-18.35, -8.55, 1.25]) farWindows(g, k, c - 4.1, c + 4.1, 3, 1.45, [[...b.ground, 0.86], b.second, b.third, b.fourth, [...b.attic, 0.8]]);
    for (const x of zs) farWindows(g, k, x - 1.9, x + 1.9, 2, 0.95, [b.second, b.third, b.fourth, [19, 21.4, BLUE]]);
    farWindows(g, k, GABLE - 5.35, GABLE + 5.35, 3, 1.95, [[1.8, 4.8, GREY], b.second, b.third, b.fourth, [19, 21.4, BLUE]]);
    farWindows(g, k, 29.3, 33.2, 2, 0.95, [b.second, b.third, b.fourth]);
  }
  basement(g, m, [-32.1, -28.7, -25.3, -20.9, -18.35, -15.8, -1.3, 1.25, 3.8, 13.5, 17.12, 20.7, 31.15]);

  // the pavilion in the middle of the north part: white grooved strips between the lower windows
  if (!g.far) for (const s of [-1, 1]) {
    const x = GABLE + s * 1.785;
    g.mat(g.near ? m.cut : m.white).box({ w: 1.04, h: Y.belt - Y.plinth, d: 0.12, x, y: Y.plinth, z: 0.06, open: 'kbt' });
    if (g.near) g.mat(m.white).box({ w: 1.16, h: 0.16, d: 0.2, x, y: Y.string, z: 0.1, open: 'k' });
  }
  // the bust, the clock, the gable
  g.push().at(GABLE, 0, 0);
  peter(g, m, 9.95);
  clockPiece(g, m, 20.35, 23.0, 1.42);
  g.pop();
  g.push().at(GABLE, 0, 0);
  arcGable(g, m, { half: 6.45, y0: Y.top - 0.05, y1: 27.05, z: 0.12, depth: 3.2, band: 0.98 });
  g.push().at(0, Y.top, 0.14).scale(0.98, 0.95, 1);
  trophies(g, m, 0.08, 0, 0.93);
  g.pop();
  g.pop();

  // the gable of the left risalit: a wall with volutes, two narrow windows and a round pediment
  g.push().at(-28.75, 0, 0);
  risalitGable(g, k, m);
  g.pop();

  g.push().at(-8.55, 0, 0);
  mainPortal(g, m);
  g.pop();
  const side = g.part((p) => sidePortal(p, m));
  for (const x of zs) g.put(side, x, 0, 0);

  if (g.far) return;
  for (const x of [-30.4, -27.05, -19.6, -17.1, -12.25, -4.85, 0, 2.5]) wallLamp(g, m, x, 4.4);
  g.push().at(0, 0, 0.42);
  for (const x of [11.2, 23.05, 28.5]) wallLamp(g, m, x, 4.35);
  g.pop();
  for (const x of [-22.35, -14.3, -2.75, 29.4]) pipe(g, m, x, Y.att);
  if (g.near) g.plaque({ text: 'ПЕТРОГРАДСКАЯ НАБ.\n2-4', w: 0.8, h: 0.5, x: -34.25, y: 3.35, z: 0.43, mat: k.mat(k.KIND.glazed, '#1E3E8C'), textMat: k.mat(k.KIND.flat, '#F4F4F0') });
}

/** The gable of the left risalit, x from its middle, its foot at the top of the attic. */
function risalitGable(g, k, m) {
  const y0 = Y.top - 0.05, z = 0.1, d = 0.55;
  const R = [[3.75, y0], [3.75, y0 + 0.55], [3.45, y0 + 0.95], [3.0, y0 + 1.0], [2.55, y0 + 1.25], [2.25, y0 + 1.75], [2.12, y0 + 2.35]];
  const arc = gableArc(2.12, y0 + 2.35, y0 + 3.75, g.seg(12, 6, 4));
  const pts = [...R.map((p) => [-p[0], p[1]]), ...arc.slice(1, -1), ...R.slice().reverse()].reverse();
  g.mat(m.blueLight).extrude({ pts, z0: z - d, z1: z });
  if (g.far) return;
  g.mat(m.white);
  const wide = gableArc(2.3, y0 + 2.4, y0 + 3.8, g.seg(12, 6));
  g.face([[-2.12, y0 + 2.35, z + 0.03], [2.12, y0 + 2.35, z + 0.03], ...arc.slice(1, -1).reverse().map((p) => [p[0], p[1], z + 0.03])], { concave: true });
  g.sweepV({ path: [[-2.55, y0 + 2.4], ...wide, [2.55, y0 + 2.4]], z, profile: g.near ? [[0, -0.34], [0.12, -0.3], [0.16, -0.16], [0.36, -0.06], [0.36, 0.06], [0, 0.08]] : [[0, -0.3], [0.34, -0.06], [0.34, 0.06], [0, 0.08]], caps: true });
  g.mat(m.tin);
  for (let i = 0; i + 1 < wide.length; i++) g.quad([wide[i][0], wide[i][1] + 0.07, z + 0.35], [wide[i + 1][0], wide[i + 1][1] + 0.07, z + 0.35], [wide[i + 1][0], wide[i + 1][1] + 0.1, z - d], [wide[i][0], wide[i][1] + 0.1, z - d]);
  for (const s of [-1, 1]) {
    g.mat(m.blueLight);
    g.window({ x: s * 0.78, y: y0 + 0.2, z: z + 0.05, w: 0.6, h: 1.85, reveal: 0.03, bars: [2, 5], frame: 0.05, frameMat: m.frame, glassMat: m.pane, lit: 0.2, sill: false });
    g.mat(m.white);
    if (!g.near) continue;
    g.push().at(0, 0, z);
    if (s < 0) g.mirrorX();
    // the scroll at the shoulder and the white edge that runs up from it
    g.push().at(3.28, y0 + 0.48, 0).rotX(90);
    g.torus({ R: 0.3, r: 0.07, segments: 14, tube: 5 });
    g.lathe({ profile: [[0.12, 0], [0.1, 0.08], [0, 0.09]], segments: 8 });
    g.pop();
    g.sweepV({ path: [[3.35, y0 + 0.92], [3.0, y0 + 0.98], [2.55, y0 + 1.23], [2.25, y0 + 1.72], [2.12, y0 + 2.3]].reverse(), z: 0, profile: [[0, -0.12], [0.12, -0.1], [0.12, 0.04], [0, 0.05]], caps: true });
    g.pop();
  }
  g.mat(m.white);
  for (const x of [-1.6, 0, 1.6]) {
    g.box({ w: 0.52, h: 2.1, d: 0.12, x, y: y0 + 0.12, z: z + 0.06, open: 'kb' });
    g.box({ w: 0.66, h: 0.16, d: 0.2, x, y: y0 + 2.18, z: z + 0.1, open: 'k' });
  }
}

/* ----------------------------------------------------------------------------------------------- south wing */

/** The low curled gable with a round eye over the middle of a front; its foot at the top of the attic. */
function eyeGable(g, m, k = 1) {
  const R = [[1.85, 0], [1.8, 0.42], [1.42, 0.62], [1.02, 0.82], [0.92, 1.12], [1.12, 1.35], [0.98, 1.62], [0.5, 1.84], [0, 1.92]];
  const y0 = Y.top - 0.02;
  g.push().scale(k, 1, 1).mat(m.white);
  g.extrude({ pts: [...R.slice(0, -1).map((p) => [-p[0], y0 + p[1]]), ...R.slice().reverse().map((p) => [p[0], y0 + p[1]])], z0: -0.3, z1: 0.12 });
  if (!g.far) {
    g.oculus({ r: 0.34, x: 0, y: y0 + 1.02, z: 0.12, lit: 0, trimMat: m.white });
    if (g.near) for (const s of [-1, 1]) {
      g.push().at(s * 1.42, y0 + 0.32, 0.12).rotX(90);
      g.torus({ R: 0.17, r: 0.05, segments: 10, tube: 4 });
      g.pop();
    }
  }
  g.pop();
}

function southWing(g, k, m) {
  // the face on the embankment
  onRun(g, P(22), P(23), (len) => {
    g.push().at(len / 2, 0, 0);
    const h = len / 2;
    wall(g, m, -h, h, EAST, Y.top);
    windows(g, m, EAST);
    for (const s of [-1, 1]) g.push().at(s * h, 0, 0) && (pier(g, m, 'corner', s), g.pop());
    eyeGable(g, m);
    if (g.far) farWindows(g, k, -5.3, 5.3, 3, 1.6, [[...FAR.ground, 1.0], FAR.second, FAR.third, FAR.fourth, [...FAR.attic, 0.95]]);
    if (g.near) {
      // sunk fields between the windows of the attic
      g.mat(m.white);
      for (const s of [-1, 1]) for (const x of [-0.5, 0.5]) g.box({ w: 0.05, h: 2.0, d: 0.03, x: s * 1.78 + x, y: 19.6, z: 0.015, open: 'k' });
      for (const s of [-1, 1]) wallLamp(g, m, s * 1.78, 4.4);
    }
    basement(g, m, [-4.11, -2.99, -0.56, 0.56, 2.99, 4.11], 0.42);
    pipe(g, m, h + 0.02, Y.att, 0.42);
    g.pop();
  });
  // the south front
  onRun(g, P(21), P(22), (len) => {
    g.push().at(len / 2, 0, 0);
    const h = len / 2, q = 9.75;
    wall(g, m, -h, h, SOUTH, Y.top, { gaps: [[-1.5, 1.5], [-8.35, -5.05], [5.05, 8.35]] });
    windows(g, m, SOUTH);
    for (const s of [-1, 1]) {
      g.push().at(s * h, 0, 0);
      pier(g, m, 'corner', s);
      g.pop();
      g.push().at(s * q, 0, 0);
      pier(g, m, 'flat');
      g.pop();
      g.push().at(s * 6.7, 0, 0).scale(0.8, 0.96, 1);
      sidePortal(g, m);
      g.pop();
      pipe(g, m, s * (q + 0.95), Y.att);
    }
    mainPortal(g, m);
    arcGable(g, m, { half: 5.6, y0: Y.top - 0.05, y1: 26.1, z: 0.12, depth: 5.0, band: 0.6, field: m.blueLight, back: true });
    g.push().at(0, Y.top, 0.14).scale(0.9, 0.8, 1);
    trophies(g, m, 0.1, 0, 0.9);
    g.pop();
    if (g.far) {
      for (const s of [-1, 1]) farWindows(g, k, s * 14.97 - 3.4, s * 14.97 + 3.4, 2, 1.45, [[...FAR.ground, 0.9], FAR.second, FAR.third, FAR.fourth, [...FAR.attic, 0.95]]);
      farWindows(g, k, -8.4, 8.4, 5, 1.45, [FAR.second, FAR.third, FAR.fourth, [19, 21.4, BLUE]]);
    }
    basement(g, m, [-16.6, -13.35, 13.35, 16.6]);
    g.pop();
  });
}

/* ------------------------------------------------------------------------------------------ link and garden */

const LINK_AXES = [2.95, 5.98, 9.0, 12.03, 15.05];

function link(g, k, m) {
  onRun(g, P(24), P(25), (len) => {
    const gate = { x: 13.95, y: 0, w: 3.15, h: 4.1, head: 'segment', rise: 0.95 };
    const near = g.near;
    const grey = [{ x: 1.1, y: 0.3, w: 0.95, h: 2.65, head: 'round' }], blue = [];
    for (const x of [4.3, 6.55, 8.85, 11.1]) grey.push({ x, y: 2.4, w: 0.86, h: 2.2 });
    for (const x of LINK_AXES) {
      grey.push({ x, y: 6.6, w: 1.55, h: 2.05 });
      blue.push({ x, y: 10.8, w: 1.55, h: 2.05 }, { x, y: 14.75, w: 1.55, h: 2.05 });
    }
    // the wall: the gate is a passage, its opening goes down to the pavement
    g.mat(near ? m.greyCut : m.grey).wallOpenings({ x0: 0, y0: Y.string, w: len, h: Y.belt - Y.string, holes: near ? grey.filter((h) => h.y > 5) : [] });
    if (g.far) g.mat(m.grey).wallOpenings({ x0: 0, y0: 0, w: len, h: Y.string });
    else {
      // the ground floor as one outline with the gate cut out of its foot
      const o = k.openingOutline(gate, g.seg(12, 6)).slice(1).reverse();
      const low = near ? grey.filter((h) => h.y < 5) : [];
      g.mat(m.grey).face([[0, 0, 0], ...o.slice(0, 0), [gate.x - gate.w / 2, 0, 0], ...o.slice(0, -1).map((p) => [p[0], p[1], 0]), [gate.x + gate.w / 2, 0, 0], [len, 0, 0], [len, Y.string, 0], [0, Y.string, 0]], { concave: true, holes: low.map((h) => k.openingOutline(h, 8).map((p) => [p[0], p[1], 0])) });
      gateway(g, k, m, gate);
    }
    g.mat(g.far ? m.blueFar : m.blue).wallOpenings({ x0: 0, y0: Y.belt, w: len, h: LINK_TOP - Y.belt, holes: near ? blue : [] });
    if (g.far) {
      farWindows(g, k, 1.4, 16.2, 5, 1.55, [FAR.second, FAR.third, [14.75, 16.8, BLUE]]);
      g.mat(m.dark);
      rect(g, 12.4, 15.5, 0, 3.8, 0.04);
    }
    moulding(g, m, 'string', [[0, 0], [len, 0]]);
    moulding(g, m, 'belt', [[0, 0], [len, 0]]);
    if (!g.far) {
      for (const [a, b] of [[0, 0.55], [1.65, gate.x - gate.w / 2 - 0.05], [gate.x + gate.w / 2 + 0.05, len]]) {
        g.mat(m.granite).sweep({ path: [[a, 0], [b, 0]], y: 0, profile: [[0.08, 0], [0.08, Y.plinth - 0.12]], caps: true });
        g.mat(m.white).sweep({ path: [[a, 0], [b, 0]], y: Y.plinth - 0.12, profile: [[0.08, 0], [0.08, 0.1], [0, 0.16]], caps: true });
      }
      const pane = (p, o) => p.window({ reveal: 0.24, frame: 0.075, frameMat: m.frame, glassMat: m.pane, lit: 0.4, sill: false, trimMat: m.white, ...o });
      const bay = g.part((p) => {
        p.mat(m.greyCut);
        pane(p, { x: 0, y: 6.6, w: 1.55, h: 2.05, bars: [4, 4], sill: { h: 0.08, proj: 0.1 } });
        // the panel under it, the white band with a blue disc over the belt
        p.mat(m.white);
        if (near) {
          p.wallOpenings({ x0: -0.92, y0: 5.55, w: 1.84, h: 0.72, z: 0.05, depth: 0.05, holes: [{ x: 0, y: 5.72, w: 1.2, h: 0.38 }] });
          for (const s of [-1, 1]) p.quad(...(s < 0 ? [[-0.92, 5.55, 0], [-0.92, 5.55, 0.05], [-0.92, 6.27, 0.05], [-0.92, 6.27, 0]] : [[0.92, 5.55, 0.05], [0.92, 5.55, 0], [0.92, 6.27, 0], [0.92, 6.27, 0.05]]));
        } else rect(p, -0.92, 0.92, 5.55, 6.27, 0.04);
        rect(p, -1.513, 1.513, Y.beltTop - 0.05, 10.66, 0.03);
        p.mat(m.blue);
        if (near) {
          p.push().at(0, 10.12, 0.03).rotX(90);
          p.lathe({ profile: [[0.22, 0], [0.2, 0.02], [0, 0.03]], segments: 12 });
          p.pop();
        }
        const s1 = { type: 'band', w: 0.2, proj: 0.06 };
        pane(p, { x: 0, y: 10.8, w: 1.55, h: 2.05, bars: [4, 4], surround: s1 });
        pane(p, { x: 0, y: 14.75, w: 1.55, h: 2.05, bars: [4, 4], surround: s1 });
        if (near) {
          // the loops between the storeys
          p.mat(m.white);
          const arcPts = (y, r, s) => Array.from({ length: 9 }, (_, i) => [-r * Math.cos((Math.PI * i) / 8), y + s * r * Math.sin((Math.PI * i) / 8)]);
          p.sweepV({ path: arcPts(14.5, 0.46, -1).reverse(), profile: [[0, 0], [0.05, 0], [0.05, 0.14], [0, 0.14]], caps: true });
          p.sweepV({ path: [[-0.62, 13.08], [-0.4, 13.14], [-0.22, 13.56], [0.22, 13.56], [0.4, 13.14], [0.62, 13.08]], profile: [[0, 0], [0.05, 0], [0.05, 0.13], [0, 0.13]], caps: true });
          p.mat(m.blueLight);
          rect(p, -0.85, 0.85, 17.12, 17.24, 0.05);
        }
      });
      for (const x of LINK_AXES) g.put(bay, x, 0, 0);
      const low = g.part((p) => { p.mat(m.grey); pane(p, { y: 2.4, w: 0.86, h: 2.2, bars: [2, 4], sill: { h: 0.07, proj: 0.08 } }); });
      for (const x of [4.3, 6.55, 8.85, 11.1]) g.put(low, x, 0, 0);
      g.mat(m.grey).oculus({ r: 0.3, x: 1.1, y: 4.1, lit: 0.2, trimMat: m.grey });
      g.mat(m.grey).door({ x: 1.1, y: 0.3, w: 0.95, h: 2.65, head: 'round', reveal: 0.35, leaves: 1, panels: [1, 3], mat: m.oak });
      g.mat(m.granite).box({ w: 1.2, h: 0.3, d: 0.5, x: 1.1, z: 0.25, open: 'kb' });
      pipe(g, m, 0.25, LINK_Y, 0.12);
    }
    // the cornice over a white frieze
    g.mat(m.white).sweep({ path: [[0, 0], [len, 0]], y: 16.98, profile: [[0, 0], [0.04, 0], [0.04, LINK_Y - 16.98]], caps: false });
    g.sweep({ path: [[0, 0], [len, 0]], y: LINK_Y, profile: near ? [[0, 0], [0.08, 0.02], [0.08, 0.14], [0.24, 0.28], [0.42, 0.34], [0.42, 0.52], [0.5, 0.66], [0.5, 0.76], [0, 0.8]] : [[0, 0], [0.24, 0.28], [0.5, 0.4], [0.5, 0.76], [0, 0.8]], caps: false });
    // the copper mansard with five arched dormers
    g.mat(m.copper).tube({ path: [[0, LINK_TOP - 0.05, 0.52], [len, LINK_TOP - 0.05, 0.52]], r: 0.1, segments: g.seg(6, 4, 3) });
    const S = [[0.5, LINK_TOP - 0.1], [0.12, LINK_TOP + 0.5], [-0.28, LINK_TOP + 1.3], [-0.72, LINK_ROOF - 0.1], [-0.78, LINK_ROOF + 0.05], [-1.1, LINK_ROOF + 0.1]];
    g.mat(m.roof);
    for (let i = 0; i + 1 < S.length; i++) g.quad([0, S[i][1], S[i][0]], [len, S[i][1], S[i][0]], [len, S[i + 1][1], S[i + 1][0]], [0, S[i + 1][1], S[i + 1][0]]);
    const dormer = g.part((p) => {
      const y = LINK_TOP + 0.25, w = 1.08, h = 2.0, z = 0.28;
      if (p.far) {
        p.mat(m.copper).box({ w: 1.5, h: 2.5, d: 1.2, y, z: z - 0.6, open: 'kb' });
        p.mat(m.pane);
        rect(p, -0.5, 0.5, y + 0.1, y + 1.9, z + 0.03);
        return;
      }
      p.mat(m.copper);
      const arc = gableArc(0.75, y + h + 0.02, y + h + 0.34, p.seg(8, 4));
      p.extrude({ pts: [[0.75, y], ...arc.slice().reverse(), [-0.75, y]].reverse(), holes: near ? [k.openingOutline({ x: 0, y: y + 0.1, w, h: h - 0.1, head: 'segment', rise: 0.3 }, 8)] : [], z0: z - 0.12, z1: z });
      for (const s of [-1, 1]) p.quad(...(s < 0 ? [[-0.75, y, z - 1.2], [-0.75, y, z - 0.12], [-0.75, y + h, z - 0.12], [-0.75, y + h, z - 1.2]] : [[0.75, y, z - 0.12], [0.75, y, z - 1.2], [0.75, y + h, z - 1.2], [0.75, y + h, z - 0.12]]));
const lid = [...arc.map((q) => [q[0] * 1.08, q[1] + 0.07]), ...arc.slice().reverse().map((q) => [q[0] * 1.08, q[1] - 0.04])].reverse();
      p.extrude({ pts: lid, z0: z - 1.3, z1: z + 0.1 });
      p.mat({ ...m.pane, aux: p.litAux(0.35) });
      p.pane({ x: 0, y: y + 0.1, w, h: h - 0.1, z: near ? z - 0.1 : z + 0.04, head: 'segment', bars: [3, 5], frame: m.frame.rgb, drawn: 1 });
    });
    for (const x of LINK_AXES) g.put(dormer, x, 0, 0);
  });
}

/** The passage into the court: its vault, side walls and iron leaves, standing in the arch of the link. */
function gateway(g, k, m, o) {
  const D = 1.2, pts = k.openingOutline(o, g.seg(12, 6));
  g.push().mat(m.grey).ao(0.7);
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    g.quad([a[0], a[1], 0], [b[0], b[1], 0], [b[0], b[1], -D], [a[0], a[1], -D]);
  }
  g.pop();
  g.mat(m.dark).face(pts.map((p) => [p[0], p[1], -D]));
  g.mat(m.iron);
  if (g.near) {
    const n = 16;
    for (let i = 0; i <= n; i++) g.box({ w: i % 8 ? 0.028 : 0.08, h: 2.3 + 0.25 * Math.abs(Math.sin((i / n) * 2 * Math.PI)), d: 0.03, x: o.x - o.w / 2 + 0.05 + ((o.w - 0.1) * i) / n, y: 0.06, z: -0.5 });
    for (const y of [0.12, 0.95, 2.15]) g.box({ w: o.w, h: 0.05, d: 0.04, x: o.x, y, z: -0.5, open: 'lr' });
  }
}

/** The small garden before the link: a stone kerb with a low railing, clipped yews, the monument to Admiral Nakhimov. */
function garden(g, m) {
  if (g.far) return;
  const G = GARDEN, w = G.x1 - G.x0, x = (G.x0 + G.x1) / 2, back = -3.75;
  g.mat(m.granite).box({ w, h: 0.42, d: 0.35, x, z: G.front - 0.17, open: 'b' });
  g.box({ w: 0.35, h: 0.42, d: G.front - 0.35 - back, x: G.x1 - 0.175, z: (back + G.front - 0.35) / 2, open: 'b' });
  g.mat(m.hedge);
  rectUp(g, G.x0, G.x1 - 0.35, back, G.front - 0.35, 0.3);
  if (g.near) {
    g.mat(m.iron);
    const n = Math.round(w / 0.16), n2 = Math.round((G.front - back) / 0.16);
    for (let i = 0; i <= n; i++) g.box({ w: 0.02, h: i % 10 ? 0.75 : 0.95, d: 0.02, x: G.x0 + (w * i) / n - (i === n ? 0.12 : 0), y: 0.42, z: G.front - 0.17, open: 'b' });
    for (let i = 1; i < n2; i++) g.box({ w: 0.02, h: i % 10 ? 0.75 : 0.95, d: 0.02, x: G.x1 - 0.175, y: 0.42, z: G.front - 0.17 - i * 0.16, open: 'b' });
    for (const y of [0.55, 1.05]) {
      g.box({ w: w - 0.1, h: 0.03, d: 0.035, x: x - 0.05, y, z: G.front - 0.17 });
      g.box({ w: 0.035, h: 0.03, d: G.front - back - 0.2, x: G.x1 - 0.175, y, z: (G.front + back) / 2 - 0.1 });
    }
  }
  g.mat(m.hedge);
  for (const [px, h] of [[-49.9, 1.5], [-49.0, 1.8], [-47.4, 1.7], [-43.9, 1.6], [-42.3, 1.75], [-40.5, 1.4]]) g.lathe({ profile: [[0.1, 0], [0.36, 0.15], [0.3, h * 0.45], [0.14, h * 0.8], [0, h]], segments: g.seg(9, 5), x: px, y: 0.3, z: -2.9 });
  // the monument
  g.push().at(G.x, 0.3, G.z);
  g.mat(m.stoneDark).box({ w: 1.3, h: 0.35, d: 1.3 });
  g.box({ w: 1.0, h: 1.45, d: 1.0, y: 0.35, open: 'b' });
  g.box({ w: 1.12, h: 0.12, d: 1.12, y: 1.8 });
  g.mat(m.bronze);
  g.push().at(0, 1.32, 0.5).rotX(90);
  g.cyl({ r: 0.29, h: 0.05, segments: g.seg(20, 8) }); // the medallion of the pedestal
  g.pop();
  g.push().at(0, 1.92, 0);
  g.figure({ h: 2.35, detail: 'medium', dress: 'frock', face: 'mature', hair: 'short', headdress: 'cap', pose: 'stand', seed: 7 });
  g.pop();
  g.pop();
}

/** A horizontal rectangle that looks up. */
const rectUp = (g, x0, x1, z0, z1, y) => g.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]);

/** Two sea mines, red and white, on their sinkers before the north pavilion. */
function mines(g, m) {
  if (g.far) return;
  for (const x of MINES) {
    g.push().at(x, 0, 1.35);
    g.mat(m.iron).box({ w: 0.95, h: 0.16, d: 0.95, open: 'b' });
    g.lathe({ profile: [[0.36, 0.16], [0.36, 0.42], [0.26, 0.5]], segments: g.seg(12, 6) });
    const n = g.seg(12, 6);
    g.mat(m.paint).lathe({ profile: [[0.26, 0.48], [0.4, 0.62], [0.44, 0.82]], segments: n });
    for (let i = 0; i < 6; i++) g.mat(i & 1 ? m.red : m.paint).lathe({ profile: [[0.44, 0.82], [0.4, 1.02], [0.24, 1.2], [0, 1.27]], segments: Math.max(1, n / 6), start: i * 60, sweep: 60 });
    if (g.near) {
      g.mat(m.iron);
      for (let i = 0; i < 5; i++) {
        g.push().at(0, 0.85, 0).rotY(i * 72 + 20).rotX(50);
        g.cyl({ r: 0.035, h: 0.54, segments: 5 });
        g.pop();
      }
    }
    g.pop();
  }
}

/* ------------------------------------------------------------------------------------------- the plain sides */

/** The two walls that look at each other across the garden: grooved grey, over it a blank field in a white frame, a pier at the corner. */
function endWall(g, m) {
  onRun(g, P(25), P(26), (len) => {
    wall(g, m, 0, len, [], Y.top, { cut: true });
    g.push().at(len, 0, 0);
    pier(g, m, 'corner', 1);
    g.pop();
    if (!g.near) return;
    g.mat(m.white).sweepV({ path: [[0.35, 10.6], [0.35, 17.2], [1.95, 17.2], [1.95, 10.6]], closed: true, profile: [[0, 0], [0.05, 0.02], [0.05, 0.12], [0, 0.14]] });
    g.sweepV({ path: [[0.35, 19.4], [0.35, 21.0], [0.75, 21.5], [1.55, 21.5], [1.95, 21.0], [1.95, 19.4]], closed: true, profile: [[0, 0], [0.05, 0.02], [0.05, 0.12], [0, 0.14]] });
  });
  onRun(g, P(23), P(24), (len) => {
    wall(g, m, 0, len, [], Y.top, { cut: true });
    g.push();
    pier(g, m, 'corner', -1);
    g.pop();
    if (!g.near) return;
    g.mat(m.white).sweepV({ path: [[2.1, 10.6], [2.1, 17.2], [3.7, 17.2], [3.7, 10.6]], closed: true, profile: [[0, 0], [0.05, 0.02], [0.05, 0.12], [0, 0.14]] });
    g.sweepV({ path: [[2.1, 19.4], [2.1, 21.0], [2.5, 21.5], [3.3, 21.5], [3.7, 21.0], [3.7, 19.4]], closed: true, profile: [[0, 0], [0.05, 0.02], [0.05, 0.12], [0, 0.14]] });
  });
  // over the roof of the link both neighbours go on as plain walls
  for (const [a, b] of [[P(11), P(25)], [P(24), P(12)]]) onRun(g, a, b, (len) => { g.mat(m.blue); rect(g, 0, len, LINK_Y, Y.top, 0); });
  onRun(g, P(31), P(2), (len) => { g.mat(m.blue); rect(g, 0, len, LINK_Y, Y.top, 0); });
}

/** A plain wall to the side street or the court: four storeys of windows at equal steps, a fifth in the attic of the high parts. */
function court(g, k, m, a, b, high, piers) {
  onRun(g, a, b, (len) => {
    const n = len < 2.6 ? 0 : Math.max(1, Math.round((len - 1) / 3.4)), axes = [];
    const e = piers ? 2.2 : 0.5, step = (len - 2 * e) / Math.max(1, n);
    for (let i = 0; i < n; i++) axes.push({ x: e + step * (i + 0.5), w: 1.35, gw: 1.1, g: 'flat', b: 'flat', u: 'plain', e: high ? 'rect' : null, plain: true });
    const top = high ? Y.top : LINK_TOP;
    wall(g, m, 0, len, axes, top);
    if (g.far) {
      if (n) farWindows(g, k, e, len - e, n, 1.35, [FAR.ground, FAR.second, FAR.third, FAR.fourth]);
      return;
    }
    windows(g, m, axes);
  });
}

function sides(g, k, m) {
  // the end on the north side, between two corner piers
  onRun(g, P(27), P(28), (len) => {
    const axes = [-3.4, 0, 3.4].map((x) => ({ x: len / 2 + x, w: 1.35, gw: 1.1, g: 'flat', b: 'arch', p: 'bar', u: 'strip', e: 'oval' }));
    wall(g, m, 0, len, axes, Y.top);
    windows(g, m, axes);
    if (g.far) farWindows(g, k, len / 2 - 5.1, len / 2 + 5.1, 3, 1.35, [FAR.ground, FAR.second, FAR.third, FAR.fourth, [...FAR.attic, 0.8]]);
    for (const [x, s] of [[0, -1], [len, 1]]) {
      g.push().at(x, 0, 0);
      pier(g, m, 'corner', s);
      g.pop();
    }
  });
  const runs = [[28, 29, 1], [29, 30, 1], [30, 31, 1], [2, 3, 1], [3, 4, 1], [4, 5, 1], [11, 12, 0], [12, 13, 1], [13, 14, 1], [19, 20, 1], [20, 21, 1], [31, 32, 0], [32, 33, 0], [33, 34, 0], [34, 35, 0], [35, 0, 0], [0, 1, 0], [1, 2, 0]];
  for (const [i, j, high] of runs) court(g, k, m, P(i), P(j), high);
  // the round stairs
  for (const s of [[5, 11], [14, 19]]) for (let i = s[0]; i < s[1]; i++) onRun(g, P(i), P(i + 1), (len) => {
    g.mat(m.grey);
    rect(g, 0, len, 0, Y.belt, 0);
    g.mat(m.blue);
    rect(g, 0, len, Y.belt, Y.top, 0);
    if (g.near && i % 2 === 0) for (const y of [3.4, 7.6, 11.8, 16]) g.window({ x: len / 2, y, z: 0.05, w: 0.8, h: 1.9, reveal: 0.03, bars: [2, 4], frameMat: m.frame, glassMat: m.pane, lit: 0.3, sill: false });
  });
}

/* ------------------------------------------------------------------------------------------ mouldings and roofs */

function mouldings(g, m) {
  for (const ring of [WING, HOUSE]) for (const kind of ['string', 'belt']) moulding(g, m, kind, ring, true);
  // the cornice of the attic makes room for the stucco of the clock
  moulding(g, m, 'att', WING, true);
  moulding(g, m, 'att', [[GABLE + 2.0, 0], ...HOUSE.slice(1), HOUSE[0], [GABLE - 2.0, 0]]);
  // the main cornice breaks off in the middle of the north pavilion, between the two columns
  moulding(g, m, 'corn', WING, true);
  moulding(g, m, 'corn', [[23.6, 0], ...HOUSE.slice(1), HOUSE[0], [10.65, 0]]);
  for (const kind of ['string', 'belt']) moulding(g, m, kind, BACK);
  g.mat(m.white).sweep({ path: BACK, y: LINK_Y, profile: [[0, 0], [0.2, 0.28], [0.45, 0.4], [0.45, 0.76], [-0.2, 0.86]], caps: false });
  g.sweep({ path: [P(11), P(12)], y: LINK_Y, profile: [[0, 0], [0.2, 0.28], [0.45, 0.4], [0.45, 0.76], [-0.2, 0.86]], caps: false });
}


/** A mansard block: a rectangle in plan with curved sides from `y0` to `y1`, `inset` drawn in at the top. */
function mansard(g, m, x0, x1, z0, z1, y0, y1, inset) {
  const S = g.far ? [[0, 0], [0.7, 0.5], [1, 1]] : [[0, 0], [0.34, 0.16], [0.6, 0.36], [0.8, 0.62], [1, 1]];
  const ring = (t, q) => [[x0 + t * inset, z1 - t * inset], [x1 - t * inset, z1 - t * inset], [x1 - t * inset, z0 + t * inset], [x0 + t * inset, z0 + t * inset]].map((p) => [p[0], y0 + (y1 - y0) * q, p[1]]);
  g.mat(m.roof);
  for (let i = 0; i + 1 < S.length; i++) {
    const a = ring(...S[i]), b = ring(...S[i + 1]);
    for (let j = 0; j < 4; j++) g.quad(a[j], a[(j + 1) % 4], b[(j + 1) % 4], b[j]);
  }
  g.face(ring(1, 1));
  if (!g.far) g.mat(m.tin).sweep({ path: ring(1, 1).map((p) => [p[0], p[2]]), closed: true, y: y1 - 0.1, profile: [[0, 0], [0.12, 0.04], [0.12, 0.14], [-0.1, 0.18]] });
}

/** A round dormer with a moulded ring, facing +z. */
function eye(g, m, x, y, z, r, mat) {
  if (g.far) return;
  g.push().at(x, y, z).rotX(90).mat(mat);
  const n = g.seg(14, 8);
  g.lathe({ profile: g.near ? [[r * 1.5, -1.0], [r * 1.5, 0], [r * 1.38, 0.08], [r * 1.05, 0.08], [r, 0]] : [[r * 1.5, -1.0], [r * 1.5, 0.04], [r, 0.04]], segments: n });
  g.mat({ ...m.pane, aux: g.litAux(0.2) }).lathe({ profile: [[r, 0], [0, 0]], segments: n });
  g.pop();
}

/** A chimney in the colours of the house: white corners, blue fields. */
function chimney(g, m, x, z, w, d, y0, y1) {
  g.push().at(x, 0, z).mat(m.white);
  g.box({ w, h: y1 - y0, d, y: y0, open: 'b' });
  if (g.far) return g.pop();
  g.box({ w: w + 0.36, h: 0.2, d: d + 0.36, y: y1 });
  g.mat(m.tin).box({ w: w + 0.36, h: 0.06, d: d + 0.36, y: y1 + 0.2, open: 'b' });
  if (g.near) {
    g.mat(m.blue);
    for (const s of [0, 180]) g.push().rotY(s) && (rect(g, -w / 2 + 0.22, w / 2 - 0.22, y0 + 1, y1 - 0.4, d / 2 + 0.012), g.pop());
    for (const s of [90, -90]) g.push().rotY(s) && (rect(g, -d / 2 + 0.22, d / 2 - 0.22, y0 + 1, y1 - 0.4, w / 2 + 0.012), g.pop());
  }
  return g.pop();
}

function roofs(g, k, m) {
  const T = Y.top + 0.08;
  const house = [[-35.06, 0], [35.06, 0], [35.37, -13.88], [32.55, -13.92], [32.44, -19.78], [1.13, -20.53], [1.22, -15.15], [-35.14, -14.8]];
  const wing = [[-65.07, -42.31], [-65.65, 0.54], [-51.27, 0.23], [-50.41, -31.14], [-47.39, -42.35]];
  const inset = (ring, d) => k.offsetPath(ring, true, -d);
  const slope = (ring, y, h, run, h2, run2) => {
    g.mat(m.roof).roof({ path: ring, y, h, run });
    if (!g.far) g.roof({ path: inset(ring, run + 0.01), y: y + h - 0.01, h: h2, run: run2 });
  };
  slope(inset(house, -0.25), T, 2.3, 2.0, 0.9, 4.2);
  slope(inset(wing, -0.25), T, 1.3, 2.4, 0.8, 4.2);
  slope([[24.36, -19.83], [24.52, -36.27], [24.6, -31.8], [37.49, -31.95], [36.59, -41.39], [9.53, -41.42], [9.14, -20.73]].filter((_, i) => i !== 1), LINK_TOP + 0.05, 1.6, 2.4, 0.5, 2.0);
  // the link: flat behind its mansard, down to a cornice on the court
  const L = LINK_ROOF + 0.1;
  g.mat(m.roof).quad([-51.3, L, -4.95], [-35.04, L, -5.05], [-35.1, LINK_Y + 0.84, -14.9], [-50.52, LINK_Y + 0.84, -14.76]);
  // the lids of the round stairs
  for (const s of [[5, 11], [13, 20]]) g.face(RING.slice(s[0], s[1] + 1).map((p) => [p[0], T, p[1]]), { concave: true });

  // over the risalit and over the north pavilion: mansard blocks, the second carries the tower
  mansard(g, m, -34.8, -23.0, -14.2, -0.4, T, 28.3, 2.3);
  mansard(g, m, TOWER.x - 6.5, TOWER.x + 6.5, -12.4, -0.35, T, TOWER.roof, 1.75);
  const h = 4.86, y = TOWER.roof + 0.06, z = (-12.4 - 0.35) / 2;
  g.mat(m.roof);
  for (let j = 0; j < 4; j++) {
    const c = [[-h, h], [h, h], [h, -h], [-h, -h]], a = c[j], b = c[(j + 1) % 4], q = 0.4;
    g.quad([TOWER.x + a[0], y, z + a[1] * 0.87], [TOWER.x + b[0], y, z + b[1] * 0.87], [TOWER.x + b[0] * q, TOWER.base + 0.3, z + b[1] * q], [TOWER.x + a[0] * q, TOWER.base + 0.3, z + a[1] * q]);
  }
  // round dormers: stone ones beside the big gable, copper ones over the middle bays
  for (const s of [-1, 1]) eye(g, m, GABLE + s * 7.75, 24.35, -0.35, 0.42, m.white);
  for (const x of [-18.35, -8.55, 1.25]) eye(g, m, x, 24.7, -1.0, 0.3, m.copper);
  chimney(g, m, -22.3, -5.4, 1.5, 1.2, 24, 30.9);
  chimney(g, m, 8.2, -5.4, 1.4, 1.2, 24, 30.3);
  for (const x of [-53.9, -56.1]) chimney(g, m, x, -9.2, 1.1, 1.1, 23.4, 27.6);
}

/* ------------------------------------------------------------------------------------------------- the tower */

function tower(g, k, m) {
  const T = TOWER, n = 8;
  g.push().at(T.x, 0, T.z);
  const oct = (r) => Array.from({ length: n }, (_, i) => { const a = ((i + 0.5) / n) * 2 * Math.PI; return [r * Math.sin(a) / Math.cos(Math.PI / n), r * Math.cos(a) / Math.cos(Math.PI / n)]; }).reverse();
  if (g.far) {
    g.mat(m.white).lathe({ profile: [[2.9, T.base - 0.5], [2.8, T.deck], [2.0, T.deck], [2.0, T.lantern], [2.45, T.lantern + 0.3], [2.2, T.lantern + 0.55]], sides: 8 });
    g.mat(m.roof).lathe({ profile: [[2.3, T.lantern + 0.5], [1.7, T.lantern + 1.5], [0.6, T.dome], [0.45, T.ball], [0.4, T.ball + 0.6], [0.16, T.rod], [0.12, T.rod], [0.1, T.top]], sides: 6 });
    g.mat(m.dark);
    for (let i = 0; i < n; i++) g.push().rotY(i * 45) && (rect(g, -0.42, 0.42, T.deck + 0.5, T.lantern - 0.2, 1.87), g.pop());
    g.pop();
    return;
  }
  // the base and its deck
  g.mat(m.white).prism({ pts: oct(2.6), y0: T.base - 0.4, y1: T.deck - 0.2, top: false, bottom: false });
  if (g.near) {
    g.mat(m.blueLight);
    for (let i = 0; i < n; i++) g.push().rotY(i * 45) && (rect(g, -0.8, 0.8, T.base + 0.6, T.deck - 0.55, 2.615), g.pop());
  }
  g.mat(m.white).sweep({ path: oct(2.6).reverse(), closed: true, y: T.deck - 0.3, profile: [[0, 0], [0.1, 0.06], [0.24, 0.14], [0.24, 0.26], [0, 0.3]] });
  g.mat(m.tin).prism({ pts: oct(2.62), y0: T.deck - 0.05, y1: T.deck + 0.004, sides: false, bottom: false });
  if (g.near) {
    g.mat(m.iron);
    const rail = oct(2.66);
    for (const y of [0.15, 0.95]) g.tube({ path: rail.map((p) => [p[0], T.deck + y, p[1]]), r: 0.025, segments: 4, closed: true });
    for (let i = 0; i < n; i++) {
      const a = rail[i], b = rail[(i + 1) % n];
      for (let j = 0; j < 9; j++) g.box({ w: j ? 0.02 : 0.06, h: j ? 0.95 : 1.05, d: j ? 0.02 : 0.06, x: a[0] + ((b[0] - a[0]) * j) / 9, y: T.deck, z: a[1] + ((b[1] - a[1]) * j) / 9, open: 'b' });
    }
  }
  // the lantern: eight sides with tall arched windows between flat piers
  const R = 1.86, w = 2 * R * Math.tan(Math.PI / 8), H = T.lantern - T.deck;
  const face = g.part((p) => {
    const hole = { x: 0, y: 0.35, w: 0.94, h: 2.95, head: 'round' };
    p.mat(m.blue).wallOpenings({ x0: -w / 2, y0: 0, w, h: H, holes: p.near ? [hole] : [] });
    p.window({ ...hole, reveal: 0.16, bars: [2, 5], frame: 0.06, frameMat: m.frame, glassMat: m.pane, glass: 'none', lit: 0.15, sill: false, trimMat: m.white, surround: { type: 'band', w: 0.11, proj: 0.06 } });
    p.mat(m.white);
    for (const s of [-1, 1]) p.box({ w: 0.2, h: H, d: 0.08, x: s * (w / 2 - 0.08), z: 0.04, open: 'kbt' });
    // the cornice swings up over every window
    const c = [];
    for (let i = 0; i <= 8; i++) c.push([(w / 2 + 0.17) * ((i / 8) * 2 - 1), H - 0.16 + 0.3 * Math.max(0, Math.cos(((i / 8) * 2 - 1) * Math.PI * 0.62))]);
    p.face([[-w / 2, H - 0.3, 0.02], [w / 2, H - 0.3, 0.02], ...c.slice(1, -1).reverse().map((q) => [q[0], q[1], 0.02])], { concave: true });
    p.sweepV({ path: c, profile: [[0, -0.05], [0.1, 0], [0.34, 0.12], [0.4, 0.2], [0.4, 0.3], [-0.3, 0.42]], caps: true });
  });
  for (let i = 0; i < n; i++) {
    g.push().rotY(i * 45);
    g.put(face, 0, T.deck, R);
    g.pop();
  }
  // the bell of the dome with four round lights, the neck, the ball and the needle
  g.mat(m.roof).lathe({ profile: [[2.02, T.lantern + 0.22], [1.92, T.lantern + 0.45], [1.74, T.lantern + 0.95], [1.42, T.lantern + 1.45], [0.95, T.lantern + 1.85], [0.6, T.lantern + 2.05], [0.5, T.dome]], sides: 8 });
  for (let i = 0; i < 4; i++) {
    g.push().rotY(i * 90 + 45);
    eye(g, m, 0, T.lantern + 1.15, 1.62, 0.2, m.copper);
    g.pop();
  }
  g.mat(m.copper).lathe({ profile: [[0.5, T.dome - 0.05], [0.56, T.dome + 0.05], [0.4, T.dome + 0.2], [0.34, T.dome + 0.32], [0.5, T.ball - 0.1], [0.55, T.ball + 0.1], [0.5, T.ball + 0.32], [0.38, T.ball + 0.5], [0.42, T.ball + 0.62], [0.36, T.ball + 0.75]], segments: g.seg(14, 7) });
  g.lathe({ profile: [[0.36, T.ball + 0.75], [0.31, T.ball + 1.8], [0.26, T.ball + 3.6], [0.2, T.ball + 6.4], [0.15, T.rod], [0.05, T.rod + 0.02]], segments: g.seg(12, 6) });
  if (g.near) for (const y of [T.ball + 3.0, T.ball + 5.6]) g.lathe({ profile: [[0.27, y], [0.31, y + 0.05], [0.27, y + 0.1]], segments: 10 });
  g.mat(m.iron).lathe({ profile: [[0.055, T.rod], [0.04, T.top - 0.4], [0, T.top]], segments: g.seg(6, 4) });
  g.box({ w: 0.5, h: 0.05, d: 0.05, y: T.top - 0.62 });
  if (g.near) for (const y of [T.rod + 2.4, T.rod + 4.4]) g.ball({ r: 0.09, y, segments: 6, rings: 4 });
  g.pop();
}

export function build(k, env) {
  const g = k.geo(env), m = mats(k);
  embankment(g, k, m);
  southWing(g, k, m);
  link(g, k, m);
  endWall(g, m);
  sides(g, k, m);
  mouldings(g, m);
  roofs(g, k, m);
  tower(g, k, m);
  garden(g, m);
  mines(g, m);
  return g;
}
