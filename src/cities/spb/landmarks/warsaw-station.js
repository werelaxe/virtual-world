/**
 * The Warsaw Station on the Obvodny Canal, opposite the end of Izmailovsky Avenue (K. A. Skarzhinsky, 1851–1853; P. O. Salmonovich, 1857–1860;
 * trains until 2001, then a shopping centre, since 2022 the food hall «Vokzal 1853»). Dossier: docs/style/landmarks.md §4.4 (row
 * `warsaw-station`).
 *
 * The front is one long low screen: a **portal** 11.6 m wide that steps 4.2 m forward, with a great arch and a **clock turret** on its
 * gable; a wing of four arches on either side; at each end a square **pavilion** with one window under a high parapet. (There is one turret, in the
 * middle; there never were towers at the sides.)
 *
 * Measured [E, ± 0.2 m]: the mapped corners of the front gave the cameras of two photographs (PastVu 610570, 1987, and 987000, 1991, fitted
 * together: eaves of the wings 14.3, parapet of the pavilions 15.3); every other height and axis of the front was then read off the first. The
 * turret above 20 m after PastVu 1388605 (1986, taken from the roof), carving after 1996131 and 1996128 (1994), the flank after 134070
 * (2000). Today's state after KartaView (2019, 2023): coloured glass in the arch, a mast on the turret, leaves on the corner blocks, dark metal
 * windows, no letters on the eaves. The coloured glass: warsaw-station/glass.js. Everything behind the front: warsaw-station/hall.js.
 *
 * Local frame: +z = north, to the canal; +x = west; z = 0 the wall of the wings, x = 0 the axis of the portal; y = 0 the pavement.
 */
import { onRun } from '../../../world/landmark/ext/south-west/common.js';
import { portalGlass } from './warsaw-station/glass.js';
import { HALL, halls, hallCollision } from './warsaw-station/hall.js';

export const meta = {
  id: 'warsaw-station',
  name: 'Варшавский вокзал',
  replaces: [31018309],
  at: { e: -467.86, n: -3425.97 },
  facing: 0.81,
  ground: 'curb',
  radius: 292,
  height: 32.2,
  midTo: 1100,
  flood: { color: '#FFDCA8', strength: 0.55, rows: [0, 16.9], from: 4, sides: 0.35 },
  glass: { use: 'hall', look: [75, 35, 60, 28] },
  studio: { detail: [0, 11, 3, 25, 12, 8] },
};

/** Heights over the pavement. */
export const Y = {
  plinth: 0.7, sill: 2.95, spring: 8.07, crown: 9.38, course: 11.06, attic: 11.3, eave: 14.35, // the wings
  pavEave: 13.99, parapet: 15.34, // the pavilions
  gate: 10.0, gateCrown: 13.17, cornice: 15.95, shoulder: 16.9, apex: 18.3, block: 18.6, // the portal
  skirt: 19.75, shaft: 20.7, clock: 22.16, head: 23.95, attic2: 24.4, cap: 25.2, tip: 25.75, mast: 32, // the turret
};
/** Axes and widths of the front (x is measured from the axis, the same on both sides). */
export const FRONT = { gate: 5.78, gateZ: 4.22, arch: 3.17, wing: [7.2, 10.83, 14.45, 18.07], open: 1.31, pav: [20.65, 26.97], pavZ: 0.22, pavBack: -6.3, window: 23.83, turret: 1.6 };

function materials(k) {
  const K = k.KIND, T = k.PATTERN, wall = '#DDD3BE', trim = '#CEC2AA';
  return {
    wall: k.mat(K.plaster, wall),
    trim: k.mat(K.plaster, trim),
    deep: k.mat(K.plaster, '#ADA088', { ao: 0.7 }),
    plain: k.mat(K.plaster, '#CFC5B0', { flood: 0.15 }),
    fluted: k.mat(K.plaster, wall, { pattern: T.planks, param: 13 }),
    teeth: k.mat(K.plaster, trim, { pattern: T.dentils, param: 42 }),
    base: k.mat(K.porous, '#A8A08E', { pattern: T.ashlar, param: 242 }),
    stone: k.mat(K.porous, '#B8B1A0'),
    plinth: k.mat(K.stone, '#7C776E', { pattern: T.ashlar, param: 45 }),
    frame: k.mat(K.flat, '#33383A'),
    bar: k.mat(K.iron, '#2C3133'),
    roof: k.mat(K.roof, '#5B6C73', { pattern: T.seams, param: 60, flood: 0 }),
    sheet: k.mat(K.roof, '#7E8889', { flood: 0.2 }),
    hedge: k.mat(K.porous, '#4A5B3B', { flood: 0.15 }),
  };
}

/** The floodlights stand before the front: the long sides only catch some of it. */
const SIDE = { aux: 38 }; // a flood weight of 0.3

let KIT = null, FINE = true; // the kit and whether the near level is built

/** The table of small arches under every cornice of the front: teeth in the colour of the wall before a darker ground, from 0 to `l` along x, foot at `y`. */
function corbels(g, M, l, y, o = {}) {
  const h = o.h || 0.5, pitch = o.pitch || 0.41, z = o.z || 0, x0 = o.x0 || 0;
  if (l < 0.3) return;
  if (!g.near) { if (!g.far) g.mat(M.teeth).quad([x0, y, z + 0.05], [x0 + l, y, z + 0.05], [x0 + l, y + h, z + 0.05], [x0, y + h, z + 0.05]); return; }
  const n = Math.max(1, Math.round(l / pitch)), p = l / n, w = p * 0.55, r = w / 2;
  g.mat(M.deep).quad([x0, y - 0.05, z + 0.015], [x0 + l, y - 0.05, z + 0.015], [x0 + l, y + h, z + 0.015], [x0, y + h, z + 0.015]);
  const part = g.part((q) => {
    const arc = KIT.archPoints(w, r, 4).map((a) => [a[0], h * 0.44 + a[1]]);
    q.mat(M.wall).extrude({ pts: [[-p / 2, 0], [-r, 0], ...arc, [r, 0], [p / 2, 0], [p / 2, h], [-p / 2, h]], z0: 0.02, z1: 0.13, back: false });
  });
  for (let i = 0; i < n; i++) g.put(part, x0 + (i + 0.5) * p, y, z, 0, 1);
}

/** The base of stone under a run of wall along x. */
function base(g, M, x0, x1, z = 0, to = 2.83) {
  const w = x1 - x0, x = (x0 + x1) / 2;
  g.mat(M.plinth).box({ w: w + 0.02, h: Y.plinth, d: 0.24, x, y: -0.3, z: z + 0.12, open: 'kb' }).box({ w: w + 0.02, h: 0.3, d: 0.24, x, y: Y.plinth - 0.3, z: z + 0.12, open: 'kb' });
  g.mat(M.base).box({ w, h: to - Y.plinth, d: 0.08, x, y: Y.plinth, z: z + 0.04, open: 'ktb' });
  g.mat(M.stone).box({ w, h: 0.14, d: 0.16, x, y: to, z: z + 0.08, open: 'kb' });
}

/** A frame of a flat moulding round a sunk panel. */
function panel(g, M, x, y, w, h, z = 0, t = 0.13) {
  if (g.far) return;
  g.mat(M.trim);
  if (!g.near) { g.quad([x - w / 2, y, z + 0.03], [x + w / 2, y, z + 0.03], [x + w / 2, y + h, z + 0.03], [x - w / 2, y + h, z + 0.03]); g.mat(M.wall).quad([x - w / 2 + t, y + t, z + 0.045], [x + w / 2 - t, y + t, z + 0.045], [x + w / 2 - t, y + h - t, z + 0.045], [x - w / 2 + t, y + h - t, z + 0.045]); return; }
  g.sweepV({ path: [[x - w / 2 + t, y + t], [x - w / 2 + t, y + h - t], [x + w / 2 - t, y + h - t], [x + w / 2 - t, y + t]], profile: [[0, 0], [0.05, 0.02], [0.07, t * 0.7], [0.03, t], [0, t]], closed: true, z });
}

const CORNICE = (h, p) => !FINE ? BAND(h, p) : [[0, 0], [p * 0.2, 0.02], [p * 0.28, h * 0.22], [p * 0.62, h * 0.4], [p * 0.66, h * 0.62], [p, h * 0.74], [p, h * 0.94], [p * 0.9, h], [0, h]];
const BAND = (h, p) => [[0, 0], [p * 0.45, h * 0.25], [p, h * 0.55], [p, h * 0.9], [0, h]];

/** A wing: four arches on short half columns over a stone base, the string course on brackets, the panelled attic. Drawn for x > 0. */
function wing(g, M) {
  const x0 = FRONT.gate, x1 = FRONT.pav[0], w = x1 - x0, C = FRONT.wing, r = FRONT.open, mids = [9.015, 12.64, 16.26];
  base(g, M, x0 - 0.04, x1 + 0.04, 0, Y.sill - 0.14); // the walls run a little into their neighbours: no hairline at the seams
  if (g.far) {
    g.mat(M.wall).quad([x0 - 0.04, Y.sill, 0], [x1 + 0.04, Y.sill, 0], [x1 + 0.04, Y.eave, 0], [x0 - 0.04, Y.eave, 0]);
    for (const c of C) { g.mat({ ...KIT.M.glass, aux: g.litAux(0.9) }).face([[c - r, Y.sill, 0.04], [c + r, Y.sill, 0.04], [c + r, Y.spring, 0.04], [c + r * 0.7, Y.spring + r * 0.72, 0.04], [c, Y.crown, 0.04], [c - r * 0.7, Y.spring + r * 0.72, 0.04], [c - r, Y.spring, 0.04]]); }
    g.mat(M.trim).box({ w, h: 0.55, d: 0.5, x: (x0 + x1) / 2, y: Y.eave - 0.55, z: 0.25, open: 'k' }).box({ w, h: 0.24, d: 0.25, x: (x0 + x1) / 2, y: Y.course, z: 0.12, open: 'k' });
    return;
  }
  const holes = C.map((c) => ({ x: c, y: Y.sill, w: 2 * r, h: Y.crown - Y.sill, head: 'round' }));
  g.mat(M.wall);
  KIT.wallOpenings(g, { x0: x0 - 0.04, y0: Y.sill, w: w + 0.08, h: Y.eave - 0.4 - Y.sill, holes, depth: 0.55, z: 0 });
  for (const h of holes) g.window({ ...h, bars: [4, 8], frameMat: M.frame, reveal: 0.5, z: 0, lit: 0.9, sill: false, surround: false });
  // archivolts from capital to capital
  for (const c of C) {
    const path = KIT.archPoints(2 * r, r, g.seg(20, 10)).map((p) => [c + p[0], Y.spring + p[1]]);
    g.mat(M.wall).sweepV({ path, profile: [[0, 0], [0.07, 0], [0.07, 0.3], [0, 0.3]], z: 0, caps: true });
    g.mat(M.trim).sweepV({ path: path.map((p) => [c + ((p[0] - c) * (r + 0.29)) / r, Y.spring + ((p[1] - Y.spring) * (r + 0.29)) / r]), profile: [[0, 0], [0.13, 0.02], [0.17, 0.1], [0.12, 0.19], [0, 0.2]], z: 0, caps: true });
  }
  // the piers: a half column with a heavy capital on a pedestal
  const pier = g.part((q) => {
    q.mat(M.stone).box({ w: 1.0, h: Y.sill - Y.plinth, d: 0.3, y: Y.plinth, z: 0.15, open: 'kb' });
    q.box({ w: 0.86, h: 0.22, d: 0.42, y: Y.sill, z: 0.21, open: 'kb' });
    q.mat(M.wall).lathe({ profile: q.near ? [[0.36, 0], [0.36, 0.1], [0.3, 0.2], [0.29, 0.3], [0.27, 3.25], [0.33, 3.3], [0.33, 3.4], [0.27, 3.45]] : [[0.31, 0], [0.28, 3.45]], segments: q.seg(16, 7), y: Y.sill + 0.2, z: 0.12 });
    const cap = Y.sill + 3.62;
    q.mat(M.trim).lathe({ profile: [[0.3 * Math.SQRT2, 0], [0.31 * Math.SQRT2, 0.5], [0.46 * Math.SQRT2, 0.82], [0.46 * Math.SQRT2, 0.95]], sides: 4, segments: 4, y: cap, z: 0.12 });
    if (q.near) for (const s of [-1, 1]) q.ball({ r: 0.13, x: s * 0.3, y: cap + 0.6, z: 0.46, segments: 8, rings: 5 });
    q.mat(M.wall).box({ w: 1.02, h: Y.spring - cap - 0.95 - 0.16, d: 0.44, y: cap + 0.95, z: 0.22, open: 'k' });
    q.mat(M.trim).box({ w: 1.12, h: 0.16, d: 0.52, y: Y.spring - 0.16, z: 0.26, open: 'k' });
  });
  for (const x of mids) g.put(pier, x, 0, 0);
  // sills with a sunk panel below
  for (const c of C) { g.mat(M.stone).box({ w: 2 * r, h: 0.14, d: 0.3, x: c, y: Y.sill - 0.02, z: 0.1, open: 'k' }); if (g.near) g.sweepV({ path: [[c - 1.05, 1.05], [c - 1.05, 2.35], [c + 1.05, 2.35], [c + 1.05, 1.05]], profile: [[0, 0], [0.05, 0], [0.05, 0.1], [0, 0.12]], closed: true, z: 0.08 }); }
  // the string course on brackets
  const line = [[x0, 0], [x1, 0]];
  g.mat(M.trim).sweep({ path: line, y: Y.course, profile: BAND(Y.attic - Y.course, 0.3), caps: false });
  if (g.near) g.sweep({ path: line, y: Y.crown + 0.62, profile: BAND(0.12, 0.08), caps: false });
  const strips = [6.15, ...mids, 19.55];
  for (const x of strips) {
    if (g.near) g.mat(M.trim).extrude({ pts: [[x - 0.24, Y.course], [x - 0.24, Y.course - 0.5], [x - 0.13, Y.course - 0.78], [x + 0.13, Y.course - 0.78], [x + 0.24, Y.course - 0.5], [x + 0.24, Y.course]], z0: 0, z1: 0.24, back: false });
    g.mat(M.wall).box({ w: 0.68, h: Y.eave - 0.5 - Y.attic, d: 0.12, x, y: Y.attic, z: 0.06, open: 'ktb' });
  }
  for (let i = 0; i < 4; i++) {
    const a = strips[i] + 0.34, b = strips[i + 1] - 0.34;
    panel(g, M, (a + b) / 2, 11.62, b - a - 0.24, 1.38);
    corbels(g, M, b - a, 13.24, { x0: a, h: 0.62 });
    if (g.near) { g.mat(M.trim); for (let j = 0; j < 4; j++) g.push().at(a + ((b - a) * (j + 0.5)) / 4, 13.73, 0.13).rotX(90).cyl({ r: 0.075, h: 0.04, segments: 8 }).pop(); }
  }
  g.mat(M.trim).sweep({ path: line, y: Y.eave - 0.52, profile: CORNICE(0.52, 0.46), caps: false });
}

/** A pavilion: one window under a hood, the course, the attic with its arches, a solid parapet. Drawn for x > 0. */
function pavilion(g, M) {
  const [x0, x1] = FRONT.pav, z1 = FRONT.pavZ, z0 = FRONT.pavBack, w = x1 - x0, ring = [[x0, z1], [x1, z1], [x1, z0], [x0, z0]], xw = FRONT.window;
  const win = { x: xw, y: 4.6, w: 1.9, h: 4.35, head: 'round' };
  onRun(g, [x0, z1], [x1, z1], () => base(g, M, 0, w));
  onRun(g, [x1, z1], [x1, z0], (l) => { g.mat(M.plinth).box({ w: l, h: 1.0, d: 0.14, x: l / 2, y: -0.3, z: 0.07, open: 'k' }); });
  if (g.far) {
    g.mat(M.wall).wall({ path: ring, closed: true, y: 0.4, h: Y.pavEave - 0.4 });
    g.mat({ ...KIT.M.glass, aux: g.litAux(0.8) }).quad([xw - 0.95, 4.6, z1 + 0.04], [xw + 0.95, 4.6, z1 + 0.04], [xw + 0.95, 8.7, z1 + 0.04], [xw - 0.95, 8.7, z1 + 0.04]);
    g.mat(M.trim).box({ w: w + 0.8, h: 0.4, d: z1 - z0 + 0.8, x: (x0 + x1) / 2, y: Y.pavEave - 0.4, z: (z0 + z1) / 2 });
    g.box({ w: w + 0.4, h: 0.24, d: z1 - z0 + 0.4, x: (x0 + x1) / 2, y: Y.course, z: (z0 + z1) / 2 });
    g.mat(M.wall).box({ w: w - 0.2, h: Y.parapet - Y.pavEave, d: z1 - z0 - 0.2, x: (x0 + x1) / 2, y: Y.pavEave, z: (z0 + z1) / 2 });
    return;
  }
  g.mat(M.wall);
  KIT.wallOpenings(g, { x0, y0: 2.83, w, h: Y.pavEave - 0.3 - 2.83, holes: [win], depth: 0.45, z: z1 });
  g.window({ ...win, bars: [4, 6], frameMat: M.frame, reveal: 0.4, z: z1, lit: 0.8, sill: false, surround: false });
  g.mat(M.wall).wall({ path: ring.slice(1), y: 0, h: Y.pavEave - 0.3 });
  g.wall({ path: [ring[3], ring[0]], y: 0, h: Y.pavEave - 0.3 });
  // the hood over the window, its shoulders on small brackets
  const R = 1.32, sy = 8.0, hood = [[xw - R, sy], ...KIT.archPoints(2 * R, R, g.seg(20, 10)).map((p) => [xw + p[0], sy + p[1]]).slice(1, -1), [xw + R, sy]];
  g.mat(M.wall).sweepV({ path: hood.map(([x, y]) => [xw + ((x - xw) * 0.97) / R, sy + ((y - sy) * 0.97) / R]), profile: [[0, 0], [0.09, 0], [0.09, 0.32], [0, 0.32]], z: z1, caps: true });
  g.mat(M.trim).sweepV({ path: hood, profile: [[0, 0], [0.2, 0.04], [0.27, 0.16], [0.24, 0.3], [0, 0.34]], z: z1, caps: true });
  for (const s of [-1, 1]) {
    g.box({ w: 0.62, h: 0.2, d: 0.26, x: xw + s * (R + 0.2), y: sy - 0.18, z: z1 + 0.13, open: 'k' });
    g.mat(M.wall).box({ w: 0.4, h: sy - 0.18 - 4.55, d: 0.09, x: xw + s * (R - 0.14), y: 4.55, z: z1 + 0.045, open: 'k' }).mat(M.trim);
  }
  g.mat(M.stone).box({ w: 3.1, h: 0.2, d: 0.36, x: xw, y: 4.4, z: z1 + 0.18, open: 'k' });
  for (const s of [-1, 1]) panel(g, M, xw + s * 0.78, 3.2, 1.35, 0.86, z1);
  // course, long panel, small arches, cornice, parapet: round all four sides
  g.mat(M.trim).sweep({ path: ring, closed: true, y: Y.course, profile: BAND(0.26, 0.3) });
  ring.forEach((a, i) => onRun(g, a, ring[(i + 1) % 4], (l) => {
    if (i === 2) return;
    g.mat(M.wall);
    for (const x of [0.3, l - 0.3]) g.box({ w: 0.6, h: 2.25, d: 0.1, x, y: Y.course + 0.26, z: 0.05, open: 'ktb' });
    if (i < 2) { panel(g, M, l / 2, 11.75, l - 1.5, 1.2); corbels(g, M, l - 1.2, 13.08, { x0: 0.6, h: 0.56 }); }
  }));
  g.mat(M.trim).sweep({ path: ring, closed: true, y: Y.pavEave - 0.42, profile: CORNICE(0.42, 0.42) });
  const inner = KIT.offsetPath(ring, true, -0.08), top = Y.parapet - 0.32;
  g.mat(M.wall).wall({ path: inner, closed: true, y: Y.pavEave - 0.02, h: top - Y.pavEave + 0.02 });
  g.mat(M.trim).sweep({ path: inner, closed: true, y: top, profile: CORNICE(0.32, 0.24) });
  g.mat(M.sheet).face(inner.map((p) => [p[0], Y.parapet - 0.01, p[1]]));
  g.mat(M.trim).extrude({ pts: [[xw - 0.55, Y.parapet], [xw + 0.55, Y.parapet], ...KIT.archPoints(0.76, 0.38, 8).map((p) => [xw + p[0], Y.parapet + 0.04 + p[1]]).reverse()], z0: z1 - 0.3, z1: z1 + 0.12 });
  // the flank: a small light under the course, a window below
  onRun(g, [x1, z1], [x1, z0], (l) => {
    const m = { frameMat: M.frame, reveal: -0.02, z: 0.01, lit: 0.4, surround: { type: 'band', w: 0.16, proj: 0.06 }, trimMat: M.trim };
    g.window({ w: 0.8, h: 1.5, x: l / 2 + 0.4, y: 9.2, bars: [2, 3], ...m });
    // the door on its steps and a small window beside it (PastVu 134070, 2000)
    g.window({ w: 1.0, h: 1.4, x: l / 2 - 0.35, y: 1.85, bars: [2, 2], ...m });
    g.mat(M.bar).box({ w: 1.25, h: 2.4, d: 0.08, x: l / 2 + 1.1, y: 0.6, z: 0.04, open: 'k' });
    if (g.near) for (const [x, y] of [[-0.3, 0.75], [0.3, 0.75], [-0.3, 1.85], [0.3, 1.85]]) g.box({ w: 0.42, h: 0.9, d: 0.05, x: l / 2 + 1.1 + x, y, z: 0.1, open: 'k' });
    for (let i = 0; i < 4; i++) g.mat(M.stone).box({ w: 1.7 + 0.6 * i, h: 0.15, d: 0.7 + 0.3 * i, x: l / 2 + 1.1, y: 0.45 - 0.15 * i, z: (0.7 + 0.3 * i) / 2, open: 'kb' });
  });
}

/** The strip between wing and pavilion with its block on the cornice. Drawn for x > 0. */
function strip(g, M) {
  const x = 20.18, w = 1.04;
  if (!g.far) {
    g.mat(M.wall).box({ w, h: Y.eave - 0.5 - 2.9, d: 0.2, x, y: 2.9, z: 0.1, open: 'ktb' });
    g.mat(M.trim).box({ w: w + 0.1, h: 0.26, d: 0.5, x, y: Y.course, z: 0.25, open: 'k' });
  }
  g.mat(M.wall).box({ w: 0.8, h: 1.05, d: 0.8, x: 19.65, y: Y.eave - 0.02, z: -0.1, open: 'b' });
  g.mat(M.trim).box({ w: 0.98, h: 0.16, d: 0.98, x: 19.65, y: Y.eave + 1.03, z: -0.1 });
  if (!g.far) g.mat(M.sheet).lathe({ profile: [[0.46 * Math.SQRT2, 0], [0.12, 0.2]], sides: 4, segments: 4, x: 19.65, y: Y.eave + 1.19, z: -0.1, capTop: true });
}

/** The portal: two piers, the arch with its glass, the raking frieze, the niche, four corner blocks. */
function portal(g, M) {
  const X = FRONT.gate, Z = FRONT.gateZ, zb = -1.05, r = FRONT.arch, sill = 2.6, rise = Y.apex - Y.shoulder, xf = 4.62, under = Y.cornice;
  const slope = (x) => Math.max(0, 1 - Math.abs(x) / xf) * rise, n = g.seg(32, 16, 8);
  // the wall with the arch in it
  const arc = KIT.archPoints(2 * r, r, n).map((p) => [p[0], Y.gate + p[1]]);
  g.push().at(0, 0, Z);
  g.mat(M.wall).face([[-X, 0], [X, 0], [X, under + 0.1], [xf, under + 0.1], [0, under + rise + 0.1], [-xf, under + 0.1], [-X, under + 0.1]].map((p) => [p[0], p[1], 0]), { concave: true, holes: [[[-r, sill], [r, sill], ...arc.slice().reverse()].map((p) => [p[0], p[1], 0])] });
  const deep = 0.95, out = [[-r, sill], ...arc, [r, sill]];
  g.mat({ ...M.wall, ao: 0.75 });
  for (let i = 0; i + 1 < out.length; i++) { const a = out[i], b = out[i + 1]; g.quad([b[0], b[1], 0], [a[0], a[1], 0], [a[0], a[1], -deep], [b[0], b[1], -deep]); }
  g.mat(M.stone).quad([-r, sill, 0], [r, sill, 0], [r, sill, -deep], [-r, sill, -deep]);
  g.push().at(0, 0, -deep + 0.03);
  portalGlass(g, KIT, { r, foot: sill, spring: Y.gate, bar: M.bar });
  g.pop();
  // archivolt: a flat ring and a brown moulding that stands on the impost
  const ringAt = (R, prof, m) => g.mat(m).sweepV({ path: KIT.archPoints(2 * R, R, n).map((p) => [p[0], Y.gate + 0.08 + p[1]]), profile: prof, z: 0, caps: true });
  ringAt(r + 0.02, [[0, 0], [0.06, 0], [0.06, 0.64], [0, 0.64]], M.wall);
  ringAt(r + 0.66, g.far ? [[0, 0], [0.2, 0], [0.2, 0.4], [0, 0.4]] : [[0, 0], [0.1, 0.02], [0.13, 0.14], [0.22, 0.2], [0.24, 0.36], [0.14, 0.42], [0, 0.42]], M.trim);
  // the wall under the arch
  base(g, M, -r, r, 0.0, sill - 0.14);
  for (const s of [-1, 1]) base(g, M, s > 0 ? r : -4.75, s > 0 ? 4.75 : -r, 0.04, 3.06);
  if (g.near) for (const x of [-2.1, 0, 2.1]) g.mat(M.stone).sweepV({ path: [[x - 0.85, 0.98], [x - 0.85, 2.1], [x + 0.85, 2.1], [x + 0.85, 0.98]], profile: [[0, 0], [0.05, 0], [0.05, 0.1], [0, 0.12]], closed: true, z: 0.08 });
  g.pop();

  // side walls and the back of what stands above the eaves
  for (const s of [-1, 1]) {
    const p = s > 0 ? [[X, Z], [X, zb]] : [[-X, zb], [-X, Z]];
    g.mat(M.wall).wall({ path: p, y: 0, h: under + 0.2 });
    onRun(g, p[0], p[1], (l) => base(g, M, s > 0 ? 0 : l - Z, s > 0 ? Z : l));
  }
  g.mat(M.plain).face([[X, 9, zb], [-X, 9, zb], [-X, Y.shoulder, zb], [-xf, Y.shoulder, zb], [0, Y.apex, zb], [xf, Y.shoulder, zb], [X, Y.shoulder, zb]], { concave: true });

  // the corner piers, wrapped round the corner
  const px = 1.08, pz = 1.1;
  const pier = (h0, h1, d, m) => { // a pilaster on the front and its return
    for (const s of [-1, 1]) g.mat(m).box({ w: px + d, h: h1 - h0, d: pz + d, x: s * (X - px / 2 + d / 2), y: h0, z: Z - pz / 2 + d / 2, open: 'tb' });
  };
  if (!g.far) {
    pier(-0.3, Y.plinth, 0.5, M.plinth); pier(Y.plinth, 1.6, 0.42, M.stone); pier(1.6, 3.2, 0.32, M.stone); pier(3.2, 3.5, 0.24, M.stone);
    pier(3.5, 8.35, 0.12, M.wall); pier(8.35, 12.45, 0.12, M.fluted); pier(12.45, 15.95, 0.14, M.wall);
    for (const s of [-1, 1]) {
      const c = [[s * (X - px / 2 + 0.07) - (px + 0.14) / 2, Z + 0.14], [s * (X - px / 2 + 0.07) + (px + 0.14) / 2, Z + 0.14]];
      const path = s > 0 ? [[c[0][0], Z], c[0], c[1], [c[1][0], Z - pz], [c[1][0] - 0.14, Z - pz]] : [[c[0][0] + 0.14, Z - pz], [c[0][0], Z - pz], c[0], c[1], [c[1][0], Z]];
      const mould = (y, h, p) => g.mat(M.trim).sweep({ path, y, profile: g.near ? CORNICE(h, p) : BAND(h, p), caps: true });
      mould(3.42, 0.16, 0.12); mould(8.28, 0.1, 0.06); mould(12.42, 0.24, 0.12); mould(13.78, 0.32, 0.26); mould(14.6, 0.48, 0.26);
      // three small arches in the capital, a rosette above
      const faces = [[c[0], c[1]], s > 0 ? [c[1], [c[1][0], Z - pz]] : [[c[0][0], Z - pz], c[0]]];
      for (const [a, b] of faces) onRun(g, a, b, (l) => {
        corbels(g, M, l - 0.2, 13.2, { x0: 0.1, h: 0.56, pitch: 0.36 });
        if (g.near) { g.mat(M.trim).push().at(l / 2, 15.5, 0).rotX(90).lathe({ profile: [[0, 0.1], [0.08, 0.09], [0.1, 0.04], [0.22, 0.05], [0.25, 0]], segments: 14, lobes: 12, lobeDepth: 0.12 }).pop(); }
      });
      g.mat(M.stone).sweep({ path, y: 3.2, profile: BAND(0.12, 0.26), caps: true });
    }
  }

  // the cornice: level round the corners and along the sides, raking over the front, stepping forward over the niche
  const H = Y.shoulder - under, prof = g.far ? [[0, 0], [0.6, H * 0.5], [0.6, H], [0, H]] : CORNICE(H, 0.62);
  g.mat(M.trim);
  g.sweep({ path: [[-X - 0.12, zb], [-X - 0.12, Z + 0.12], [-xf, Z + 0.12]], y: under, profile: prof, caps: true });
  g.sweep({ path: [[xf, Z + 0.12], [X + 0.12, Z + 0.12], [X + 0.12, zb]], y: under, profile: prof, caps: true });
  g.sweepV({ path: [[-xf, under], [0, under + rise], [xf, under]], profile: prof, z: Z + 0.12, caps: true });
  if (!g.far) {
    const e = 1.62, y = under + slope(e);
    g.sweepV({ path: [[-e, y], [0, under + rise], [e, y]], profile: CORNICE(H + 0.04, 0.62), z: Z + 0.32, caps: true });
    // a row of dentils along the front
    if (g.near) for (let i = 0; i < 46; i++) { const x = -4.5 + (9 * i) / 45; g.box({ w: 0.1, h: 0.13, d: 0.12, x, y: under + slope(x) - 0.1, z: Z + (Math.abs(x) < 1.6 ? 0.36 : 0.16), open: 'kt' }); }
    // the raking table of small arches and the moulding below it
    for (const s of [-1, 1]) {
      const a = 1.62, b = 4.55, l = Math.hypot(b - a, slope(a) - slope(b)), deg = (Math.atan2(slope(a) - slope(b), b - a) * 180) / Math.PI;
      g.push().at(s > 0 ? a : -b, under + (s > 0 ? slope(a) : slope(b)) - 0.92, Z).rotZ(s > 0 ? -deg : deg);
      corbels(g, M, l, 0.1, { h: 0.68, pitch: 0.46 });
      g.mat(M.trim).sweepV({ path: [[0, -0.04], [l, -0.04]], profile: [[0, 0], [0.05, 0], [0.07, 0.12], [0, 0.14]], z: 0, caps: false });
      g.sweepV({ path: [[0, -0.82], [l, -0.82]], profile: [[0, 0], [0.04, 0], [0.09, 0.16], [0, 0.2]], z: 0, caps: false });
      g.pop();
    }
    niche(g, M, Z);
  }

  // the roof of the portal
  const ze = Z + 0.6, ex = X + 0.72;
  g.mat(M.sheet);
  for (const s of [-1, 1]) {
    const q = [[s * xf, Y.shoulder, ze], [s * xf, Y.shoulder, zb], [0, Y.apex, zb], [0, Y.apex, ze]], f = [[s * ex, Y.shoulder, ze], [s * ex, Y.shoulder, zb], [s * xf, Y.shoulder, zb], [s * xf, Y.shoulder, ze]];
    for (const a of [q, f]) if (s > 0) g.quad(...a); else g.quad(a[1], a[0], a[3], a[2]);
  }
  // four blocks at the corners, leaves on their caps (KartaView 2023; their form is guessed)
  const block = g.part((q) => {
    const h = Y.block - Y.shoulder;
    q.mat(M.wall).box({ w: 1.06, h: h - 0.1, d: 1.06, open: 'b' });
    if (q.far) return;
    q.mat(M.trim).lathe({ profile: [[0.56 * Math.SQRT2, 0], [0.64 * Math.SQRT2, 0.12], [0.64 * Math.SQRT2, 0.24]], sides: 4, segments: 4, y: h - 0.24 });
    q.mat(M.sheet).lathe({ profile: [[0.64 * Math.SQRT2, 0], [0.16, 0.22]], sides: 4, segments: 4, y: h, capTop: true });
    q.mat(M.trim);
    if (q.near) for (let i = 0; i < 4; i++) q.push().rotY(i * 90).with(() => panel(q, M, 0, 0.24, 0.74, h - 0.72, 0.53, 0.1)).pop();
    if (q.near) for (let i = 0; i < 4; i++) q.push().rotY(45 + i * 90).at(0, h + 0.02, 0.74).rotX(18).extrude({ pts: [[-0.16, 0], [0.16, 0], [0.2, 0.24], [0.08, 0.36], [0, 0.56], [-0.08, 0.36], [-0.2, 0.24]], z0: -0.09, z1: 0.02 }).pop();
    q.lathe({ profile: [[0.17, 0], [0.1, 0.1], [0.2, 0.26], [0.16, 0.42], [0, 0.54]], segments: q.seg(10, 6), y: h + 0.18 });
  });
  for (const x of [-1, 1]) for (const z of [Z - 0.5, zb + 0.55]) g.put(block, x * 4.95, Y.shoulder, z);
}

/** The niche in the gable between two short fluted pilasters on brackets: a wreath round a plain disc. */
function niche(g, M, Z) {
  const w = 0.82, y0 = 14.36, top = 17.0, spring = top - w, z = Z + 0.2, n = g.seg(16, 8);
  g.push().at(0, 0, z);
  const arc = KIT.archPoints(2 * w, w, n).map((p) => [p[0], spring + p[1]]), hole = [[-w, y0], [w, y0], ...arc.slice().reverse()];
  g.mat(M.wall).extrude({ pts: [[-1.5, y0], [1.5, y0], [1.5, 17.0], [0, 17.42], [-1.5, 17.0]], holes: [hole], z0: -0.2, z1: 0, back: false });
  g.mat({ ...M.deep, ao: 0.55 }).face([[-w, y0, -0.18], [w, y0, -0.18], ...arc.slice().reverse().map((p) => [p[0], p[1], -0.18])]);
  if (g.near) {
    const cy = 15.42;
    g.mat(M.trim).push().at(0, cy, -0.12).rotX(90).lathe({ profile: [[0, 0.2], [0.24, 0.17], [0.42, 0.04], [0.42, 0]], segments: 20 }).pop();
    for (let i = 0; i < 18; i++) { const a = (i / 18) * 2 * Math.PI; g.push().at(0.58 * Math.cos(a), cy + 0.62 * Math.sin(a), -0.06).rotZ((a * 180) / Math.PI + 24).ball({ rx: 0.09, ry: 0.17, rz: 0.1, segments: 6, rings: 4 }).pop(); }
    g.ball({ rx: 0.15, ry: 0.15, rz: 0.1, y: cy + 0.86, z: -0.02, segments: 5, rings: 3 });
    // a garland over the head
    for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const a = Math.PI / 2 - s * (0.28 + i * 0.2); g.ball({ r: 0.1 - i * 0.006, x: 0.98 * Math.cos(a), y: spring + 0.98 * Math.sin(a), z: 0.03, segments: 6, rings: 4 }); }
  }
  for (const s of [-1, 1]) {
    const x = s * 1.16;
    g.mat(M.fluted).box({ w: 0.5, h: 1.0, d: 0.16, x, y: 14.98, z: 0.08, open: 'k' });
    g.mat(M.trim).box({ w: 0.62, h: 0.14, d: 0.24, x, y: 15.98, z: 0.12, open: 'k' }).box({ w: 0.62, h: 0.14, d: 0.24, x, y: 14.86, z: 0.12, open: 'k' });
    g.extrude({ pts: [[x - 0.27, 14.86], [x - 0.27, 14.5], [x - 0.14, 14.12], [x + 0.14, 14.12], [x + 0.27, 14.5], [x + 0.27, 14.86]], z0: -0.2, z1: 0.14, back: false });
  }
  g.pop();
}

/** The clock turret: a plinth in the gable, a skirt of sheet iron, the shaft with a clock on each side, an attic, the mast. */
function turret(g, M) {
  const z = FRONT.turret, S = Math.SQRT2, sq = (profile, m, y = 0) => g.mat(m).lathe({ profile: profile.map((p) => [p[0] * S, p[1]]), sides: 4, segments: 4, y });
  g.push().at(0, 0, z);
  sq([[1.85, 17], [1.85, 19.3]], M.wall);
  sq([[1.85, 19.3], [1.92, 19.42], [2.02, 19.5], [2.1, 19.62], [2.1, Y.skirt]], M.trim);
  sq([[2.1, Y.skirt], [1.62, 20.42]], M.sheet);
  sq([[1.62, 20.42], [1.66, 20.5], [1.66, 20.6], [1.47, Y.shaft]], M.trim);
  sq([[1.47, Y.shaft], [1.47, Y.head]], M.wall);
  sq([[1.47, Y.head], [1.6, Y.head + 0.14], [1.68, Y.head + 0.24], [1.76, Y.head + 0.32], [1.76, Y.attic2], [1.45, Y.attic2 + 0.04]], M.trim);
  sq([[1.45, Y.attic2], [1.45, Y.cap - 0.12]], M.wall);
  sq([[1.45, Y.cap - 0.14], [1.6, Y.cap], [1.6, Y.cap + 0.12]], M.trim);
  sq([[1.62, Y.cap + 0.12], [0.02, Y.tip]], M.sheet);
  g.mat(M.bar).cyl({ r: 0.05, r2: 0.03, h: Y.mast - Y.tip, segments: g.seg(8, 5, 3), y: Y.tip - 0.05 });
  if (!g.far) for (let i = 0; i < 4; i++) {
    const w = 1.47;
    g.push().rotY(i * 90).at(0, 0, w);
    for (const s of [-1, 1]) {
      g.mat(M.wall).box({ w: 0.5, h: Y.head - Y.shaft, d: 0.12, x: s * (w - 0.19), y: Y.shaft, z: 0.06, open: 'ktb' });
      if (g.near) g.mat(M.deep).quad([s * (w - 0.23) - 0.05, 21.0, 0.125], [s * (w - 0.23) + 0.05, 21.0, 0.125], [s * (w - 0.23) + 0.05, 23.6, 0.125], [s * (w - 0.23) - 0.05, 23.6, 0.125]);
    }
    corbels(g, M, 1.76, 23.36, { x0: -0.88, h: 0.52, pitch: 0.35 });
    panel(g, M, 0, 20.86, 1.72, 2.46, 0, 0.07);
    // the clock in its deep ring
    g.mat(M.trim).push().at(0, Y.clock, 0).rotX(90).lathe({ profile: [[0.5, 0.05], [0.54, 0.16], [0.66, 0.2], [0.72, 0.1], [0.82, 0.14], [0.86, 0]], segments: g.seg(28, 14) }).pop();
    g.clock({ r: 0.5, y: Y.clock, z: 0.05, face: '#D9D3BF', ink: '#2B2E33', numerals: 'arabic', rimMat: M.trim });
    if (g.near) { g.mat(M.trim); for (let j = 0; j < 5; j++) g.push().at(-0.72 + j * 0.36, Y.attic2 + 0.36, -0.02).rotX(90).cyl({ r: 0.1, h: 0.05, segments: 10 }).pop(); }
    g.pop();
  }
  g.pop();
}

/** The low hipped roof of sheet iron that rises behind the wings from pavilion to pavilion (KartaView 2023; its depth is a guess). */
function back(g, M) {
  const x = FRONT.pav[0], z0 = -0.55, z1 = HALL.zf, y = Y.eave - 0.1, top = 16.95, ridge = -4.6;
  for (const s of [-1, 1]) {
    const a = s > 0 ? FRONT.gate : -x, b = s > 0 ? x : -FRONT.gate;
    g.mat(M.sheet).quad([a, Y.eave, 0.4], [b, Y.eave, 0.4], [b, y, z0], [a, y, z0]);
  }
  g.mat(M.roof).face([[-x, y, z0], [x, y, z0], [0, top, ridge]]);
  g.face([[x, y, z0], [x, y, z1], [0, top, z1], [0, top, ridge]], { concave: true }).face([[-x, y, z1], [-x, y, z0], [0, top, ridge], [0, top, z1]], { concave: true });
  g.mat(M.plain).face([[x, 10, z1], [-x, 10, z1], [-x, y, z1], [0, top, z1], [x, y, z1]]);
  g.quad([x, 10, FRONT.pavBack], [x, 10, z1], [x, y, z1], [x, y, FRONT.pavBack]).quad([-x, 10, z1], [-x, 10, FRONT.pavBack], [-x, y, FRONT.pavBack], [-x, y, z1]);
}

/** The clipped hedge between the pavement and the wings (KartaView 2019). */
function hedge(g, M, winter) {
  if (g.far) return;
  const m = winter ? KIT.tint(M.hedge, '#5A5040') : M.hedge;
  for (const s of [-1, 1]) {
    // clipped by hand: the top and the face wander a little, the leaves are only the grain of the material
    const a = s > 0 ? 7.0 : -26.4, w = 19.4, n = g.near ? 40 : 6, z = 1.75, at = (i) => { const t = Math.sin(i * 1.7 + s) * 0.5 + Math.sin(i * 0.61) * 0.5; return [a + (w * i) / n, 1.05 + 0.05 * t, 0.5 + 0.03 * Math.sin(i * 2.3)]; };
    g.mat(m);
    for (let i = 0; i < n; i++) {
      const [x0, h0, d0] = at(i), [x1, h1, d1] = at(i + 1);
      g.quad([x0, 0, z + d0], [x1, 0, z + d1], [x1, h1 - 0.1, z + d1], [x0, h0 - 0.1, z + d0]).quad([x0, h0 - 0.1, z + d0], [x1, h1 - 0.1, z + d1], [x1, h1, z + d1 - 0.12], [x0, h0, z + d0 - 0.12]);
      g.quad([x0, h0, z + d0 - 0.12], [x1, h1, z + d1 - 0.12], [x1, h1, z - d1], [x0, h0, z - d0]).quad([x1, 0, z - d1], [x0, 0, z - d0], [x0, h0, z - d0], [x1, h1, z - d1]);
    }
    for (const e of [0, n]) { const [x, h, d] = at(e), q = [[x, 0, z + d], [x, 0, z - d], [x, h, z - d], [x, h, z + d]]; g.quad(...(e ? q : [q[1], q[0], q[3], q[2]])); }
  }
}

export function build(k, env) {
  const g = k.geo(env), M = materials(k), day = Number.isFinite(env.dayOfYear) ? env.dayOfYear : 180;
  KIT = k;
  FINE = g.near;
  for (const s of [-1, 1]) {
    g.push();
    if (s < 0) g.mirrorX();
    wing(g, M);
    strip(g, M);
    pavilion(g, M);
    g.pop();
  }
  portal(g, M);
  turret(g, M);
  back(g, M);
  hedge(g, M, day < 120 || day > 295);
  halls(g, k, { ...M, wall: { ...M.wall, ...SIDE }, trim: { ...M.trim, ...SIDE } });
  return g;
}

export function collision(c, env) {
  const o = env.outline(31018309), head = o && o.parts.find((p) => p.ring.length > 8);
  hallCollision(c, [o && o.ring, head && head.ring].filter(Boolean));
  const X = FRONT.gate, Z = FRONT.gateZ, [p0, p1] = FRONT.pav, zb = FRONT.pavBack, rect = (x0, x1, z0, z1) => [[x0, z1], [x1, z1], [x1, z0], [x0, z0]];
  // the front above the common 9 m, its roofs
  for (const s of [-1, 1]) {
    const a = s > 0 ? X : -p0, b = s > 0 ? p0 : -X;
    c.wall([a, 0], [b, 0], 8.9, Y.eave);
    c.floor(rect(a, b, -0.55, 0.4), Y.eave);
    c.floor(rect(a, b, zb, -0.55), Y.eave);
    const r = s > 0 ? rect(p0, p1, zb, FRONT.pavZ) : rect(-p1, -p0, zb, FRONT.pavZ);
    c.ring(r, 8.9, Y.parapet);
    c.floor(r, Y.parapet);
  }
  c.ring(rect(-X, X, -1.05, Z), 0, Y.shoulder);
  for (const s of [-1, 1]) c.ramp([s * X, Y.shoulder, Z], [0, Y.apex, Z], [0, Y.apex, -1.05], [s * X, Y.shoulder, -1.05]);
  c.box({ x: 0, z: FRONT.turret, w: 3.7, d: 3.7, y0: 17, y1: 19.7 });
  c.box({ x: 0, z: FRONT.turret, w: 3, d: 3, y0: 19.7, y1: Y.cap });
  for (const s of [-1, 1]) c.ramp([s * p0, Y.eave, zb], [0, 16.95, zb], [0, 16.95, HALL.zf], [s * p0, Y.eave, HALL.zf]);
  // the hedges
  for (const s of [-1, 1]) c.box({ x: s * 16.7, z: 1.75, w: 19.4, d: 1, y0: 0, y1: 1.05 });
}
