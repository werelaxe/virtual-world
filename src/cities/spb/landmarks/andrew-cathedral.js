/**
 * Андреевский собор, the corner of the 6th Line and Bolshoy Prospekt of Vasilievsky Island (A. Whist, 1764–1780), and
 * beside it the small Church of the Three Saints (`andrew-cathedral/three-saints.js`). Dossier: docs/style/landmarks.md.
 *
 * Measured from six photographs (PastVu 1911, 1913, 1970, 1976, 1989) solved together with the mapped outline; heights
 * agree between the photographs to about 0.3 m:
 *  - one tall storey under a full entablature (order 6.7 m, eave 8.75 m), three arched windows with grilles on each long
 *    side, a front with a triangular pediment on each side of the bell tower, round arms on the north, south and east,
 *    the first two with a Baroque gable and a big round window;
 *  - the bell tower stands before the western front: diagonal piers with paired pilasters, the walls between them
 *    hollow in plan; an arched doorway on three sides, over it the belfry (cornice 18.3 m), a bell-shaped metal roof
 *    with four ribs, a small third tier with volutes (28.7 m), an octagonal needle, the ball 40.2 m, the cross 43.4 m;
 *  - in the middle an octagonal drum (cornice 24.4 m, attic 25.9 m) under a faceted dome with an octagonal lantern, the
 *    onion 42.8 m, the ball 46.2 m, the cross 49.5 m; round it four slender turrets of two tiers, crosses 35.2 m.
 * Colours of today [S: KartaView 2019]: salmon-pink walls, white order, domes and roofs of grey zinc, gilded balls and crosses.
 *
 * Local frame: +z = the western front to the 6th Line (azimuth 238.7°), +x = towards Bolshoy Prospekt; y = 0 the pavement.
 */
import { ngon, cutRect, arc, at, shrink, skirt, apron, cornerPilasters, flatPilaster, archTrim, blindWall, grille, facetOnion, bell, onRun, sheet, order, farCross, gable as frontGable } from '../../../world/landmark/ext/small-churches/common.js';
import { cartouche } from '../../../world/landmark/ext/south-west/common.js';
import { threeSaints, RING as THREE_SAINTS } from './andrew-cathedral/three-saints.js';

export const OSM_ID = 84046074;
/** Heights over the pavement. */
export const Y = { order: 6.7, eave: 8.75, base: 14.7, drum: 24.4, attic: 25.9, dome: 32.2, lantern: 37.3, cross: 49.5, turret: 35.2, tower: 43.4 };
/** Axis of the central dome and of the four turrets round it, of the bell tower. */
export const DOME = [-0.05, -4.77];
export const TURRETS = [[-6.24, 1.67], [6.14, 1.67], [6.14, -11.21], [-6.24, -11.21]];
export const TOWER = [-0.12, 25.4];

export const meta = {
  id: 'andrew-cathedral',
  name: 'Андреевский собор',
  replaces: [OSM_ID, 84046107],
  at: { e: -1808.0, n: 86.6 },
  facing: 238.7,
  ground: 'curb',
  radius: 50,
  height: 49.5,
  midTo: 620,
  glass: { use: 'church', look: [28, 77, 8, 30] },
  flood: { color: '#FFE4BC', strength: 0.75 },
  studio: { detail: [-20, 5, 44, -4, 7, 20] },
};

export function palette(k) {
  const { KIND: K, PATTERN: P } = k;
  return {
    wall: k.mat(K.plaster, '#E4ABA0'),
    shade: k.mat(K.plaster, '#D69C90'),
    mix: k.mat(K.plaster, '#E9C4BA'), // wall and white pilasters together, for the far level
    white: k.mat(K.plaster, '#F0EAE0'),
    plinth: k.mat(K.stone, '#A79F95', { pattern: P.ashlar, param: 32 }),
    step: k.mat(K.stone, '#A29B92'),
    roof: k.mat(K.roof, '#8F9A9E', { pattern: P.seams, param: 62 }),
    dome: k.mat(K.roof, '#B2BCC0', { pattern: P.seams, param: 80 }),
    zinc: k.mat(K.roof, '#B6BFC3', { pattern: P.none }),
    gold: k.M.gold,
    iron: k.M.iron,
    bronze: k.mat(K.bronze, '#4A4334'),
    door: k.mat(K.wood, '#6E4A33', { pattern: P.none }),
    dark: k.mat(K.plaster, '#5D4A45'),
    pipe: k.mat(K.roof, '#9AA3A6', { pattern: P.none }),
    frame: k.M.flat('#EDE8DE'),
    glass: k.M.glass,
  };
}

/* ------------------------------------------------------------------------------------------ the body */

const S_ARM = [7.6, -4.7], N_ARM = [-7.6, -4.7], APSE = [-0.1, -9.9], R_ARM = 5.8, R_APSE = 6.4;
const ARM_ANGLES = [31, 46.5, 72.5, 88, 114, 129.5, 155.5, 171];
const APSE_ANGLES = [114, 127.5, 153.5, 167, 193, 206.5, 232.5, 246];
const ARM_S = arc(S_ARM, R_ARM, ARM_ANGLES), ARM_N = arc(N_ARM, R_ARM, ARM_ANGLES.map((a) => -a)).reverse(), EAST = arc(APSE, R_APSE, APSE_ANGLES);
/** The outline of the body from the north-western corner on, and what every run is. */
const PLAN = [
  [[-13.15, 21.1], 'front'], [[-5.5, 21.1], 'blank'], [[5.9, 21.1], 'front'], [[13.6, 21.1], 'corner'], [[13.72, 17.7], 'long'], [[13.95, 2.95], 'blank'],
  ...ARM_S.map((p, i) => [p, i === 7 ? 'blank' : i % 2 ? 'window' : 'pier']), [[9.0, -10.45], 'blank'], [[7.4, -13.0], 'blank'],
  ...EAST.map((p, i) => [p, i === 7 ? 'blank' : i % 2 ? 'window' : 'pier']), [[-7.4, -13.0], 'blank'], [[-9.0, -10.45], 'blank'],
  ...ARM_N.map((p, i) => [p, i === 7 ? 'blank' : i % 2 ? 'window' : 'pier']), [[-13.1, 2.95], 'long'], [[-13.14, 17.7], 'corner'],
];
export const RING = PLAN.map((p) => p[0]);
const KIND = PLAN.map((p) => p[1]);
/** The same outline from far away: the round arms in three facets, the small steps left out; `[index, kind]`. */
const FAR = [[0, 'blank'], [3, 'long'], [5, 'blank'], [6, 'window'], [8, 'window'], [10, 'window'], [12, 'blank'], [15, 'blank'], [17, 'window'], [19, 'window'],
  [20, 'window'], [22, 'blank'], [24, 'blank'], [27, 'window'], [29, 'window'], [31, 'window'], [33, 'blank'], [34, 'long']];
const FAR_RING = FAR.map((p) => RING[p[0]]);
const WIN = { w: 1.95, h: 4.85, sill: 0.35, head: 'round', reveal: 0.34, bars: [3, 5], lit: 0.4 };
const WIN_ARM = { w: 1.55, h: 4.5, sill: 0.6, head: 'round', reveal: 0.3, bars: [2, 5], lit: 0.4 };

function body(g, k, M) {
  const segments = {}, path = g.far ? FAR_RING : RING, kind = g.far ? FAR.map((p) => p[1]) : KIND;
  kind.forEach((q, i) => {
    segments[i] = q === 'long' ? { bays: 3, margin: 0 } : q === 'window' || q === 'front' ? { bays: 1, margin: 0 } : { blank: true };
  });
  const f = g.facade({
    path,
    closed: true,
    segments,
    plinth: { h: 0.55, proj: 0.1, mat: M.plinth },
    storeys: [{ h: Y.order - 0.55, mat: M.wall, window: { ...WIN, frameMat: M.frame, frame: 0.07 } }],
    trimMat: M.white,
    each: ({ seg }) => {
      if (kind[seg] === 'front') return { door: { w: 1.45, h: 3.75, head: 'round', reveal: 0.4, leaves: 2, panels: [1, 3], transom: 0, mat: M.door } };
      return kind[seg] === 'window' ? { ...WIN_ARM, frameMat: M.frame, frame: 0.07 } : undefined;
    },
  });
  order(g.mat(M.white), { path, closed: true, y: Y.order, h: Y.eave - Y.order, order: 'tuscan', proj: 0.55, friezeMat: M.wall });
  const pil = g.part((p) => flatPilaster(p.mat(M.white), { y: 0.55, h: Y.order - 0.55, w: 0.86 }));
  const thin = g.part((p) => flatPilaster(p.mat(M.white), { y: 0.55, h: Y.order - 0.55, w: 0.72, proj: 0.1 }));
  const dress = (W, bars) => g.part((p) => {
    const y = 0.55 + W.sill;
    archTrim(p.mat(M.white), { y, w: W.w, h: W.h, t: 0.27, d: 0.11 });
    // the keystone runs up to the architrave as in all these windows
    if (p.near) p.box({ w: 0.42, h: Y.order - y - W.h - 0.1, d: 0.2, y: y + W.h + 0.08, z: 0.1, open: 'kb' });
    if (!p.far) p.box({ w: W.w + 0.8, h: 0.16, d: 0.26, y: y - 0.16, z: 0.13, open: 'k' });
    p.push().at(0, y, -0.08);
    grille(p, { w: W.w, h: W.h, z: 0, nx: bars, ny: 6, mat: M.iron });
    p.pop();
  });
  const big = dress(WIN, 9), small = dress(WIN_ARM, 7);
  f.segments.forEach((s, i) => s.frame(() => {
    const q = kind[i];
    if (g.far) {
      if (q === 'long') for (const x of [0.1, s.bw, 2 * s.bw, s.len - 0.4]) g.put(pil, x, 0, 0);
      return;
    }
    if (q === 'long') {
      for (const x of s.centres) g.put(big, x, 0, 0);
      const back = i > 10; // the northern side runs the other way
      for (const x of back ? [0.5, s.bw, 2 * s.bw, s.len] : [0, s.bw, 2 * s.bw, s.len - 0.5]) g.put(pil, x, 0, 0);
      if (g.near) for (const x of s.centres) sunk(g, M, x, s.bw - 1.5, Y.order - 0.62);
    } else if (q === 'window') g.put(small, s.len / 2, 0, 0);
    else if (q === 'pier') g.put(thin, s.len / 2, 0, 0);
    else if (q === 'corner') {
      const x = i === 3 ? 0.55 : s.len - 0.55;
      g.put(pil, x, 0, 0);
      medallion(g, M, s.len / 2 + (i === 3 ? 0.35 : -0.35), 5.55);
    } else if (q === 'front') sideDoor(g, M, s.len);
  }));
  annexes(g, M);
  if (g.near) {
    g.mat(M.pipe);
    for (const [x, z, ox, oz] of [[-13.15, 21.1, -0.18, -0.35], [13.6, 21.1, 0.18, -0.35], [-13.1, 2.95, -0.2, 0.3], [13.95, 2.95, 0.2, 0.3], [9.0, -10.45, 0.16, 0.14], [7.4, -13.0, 0.05, -0.2], [-5.0, 21.1, 0, 0.18], [5.4, 21.1, 0, 0.18]]) {
      g.tube({ path: [[x + ox * 3, Y.eave - 0.25, z + oz * 2.2], [x + ox, Y.order - 0.5, z + oz], [x + ox, 0.35, z + oz], [x + ox * 2, 0.15, z + oz * 1.8]], r: 0.075, segments: 6 });
    }
  }
}

/** The low sacristy in the north-eastern corner and the porch with its barrel roof on the north. */
export const SACRISTY = [[-5.2, -14.2], [-5.2, -16.55], [-11.95, -16.88], [-11.95, -11.4], [-8.6, -9.9]];
export const PORCH = { x0: -14.4, x1: -12.6, z0: -6.1, z1: -2.5, h: 3.3 };
function annexes(g, M) {
  const h = 4.3;
  g.facade({
    path: SACRISTY, segments: { 0: { blank: true }, 1: { bays: 2, margin: 0.5 }, 2: { bays: 2, margin: 0.3 }, 3: { blank: true } },
    plinth: { h: 0.45, proj: 0.08, mat: M.plinth },
    storeys: [{ h: h - 0.85, mat: M.wall, window: { w: 1.0, h: 1.7, sill: 0.9, bars: [2, 3], reveal: 0.22, frameMat: M.frame, frame: 0.06, surround: { type: 'band', w: 0.16 } } }],
    trimMat: M.white, cornice: { h: 0.4, proj: 0.3 },
  });
  const up = [[-5.2, h + 0.02, -13.9], [-5.2, h + 0.02, -16.9], [-12.3, h + 0.02, -17.2], [-12.3, h + 0.02, -11.2], [-8.4, h + 0.02, -9.6]], top = [-7.6, 5.9, -11.6];
  g.mat(M.roof);
  for (let i = 0; i < 4; i++) g.face([up[i], up[i + 1], top]);
  const P = PORCH, d = P.x1 - P.x0, w = P.z1 - P.z0;
  g.push().at(P.x1, 0, (P.z0 + P.z1) / 2).rotY(-90);
  g.mat(M.wall).box({ w, h: P.h, d, z: d / 2, open: 'kbt' });
  g.mat(M.plinth).box({ w: w + 0.12, h: 0.45, d: d + 0.08, z: d / 2, open: 'kb' });
  const n = g.seg(10, 5, 3), a = w / 2 + 0.15, pts = [];
  for (let i = 0; i <= n; i++) pts.push([a * Math.cos((i / n) * Math.PI), P.h + 1.25 * Math.sin((i / n) * Math.PI)]);
  g.mat(M.roof).extrude({ pts, z0: 0, z1: d + 0.3, front: false, back: false });
  g.mat(M.white).face(pts.map((p) => [p[0], p[1], d + 0.12]));
  if (!g.far) {
    g.sweepV({ path: pts.slice().reverse(), z: d + 0.1, profile: [[0, -0.2], [0.14, -0.18], [0.2, 0.02], [0, 0.04]] });
    g.mat(M.white).box({ w: 1.8, h: 2.75, d: 0.1, y: 0.2, z: d + 0.05, open: 'kb' });
    g.mat(M.door).box({ w: 1.35, h: 2.45, d: 0.04, y: 0.2, z: d + 0.12, open: 'kb' });
    g.mat(M.step).box({ w: 2.2, h: 0.2, d: 0.7, z: d + 0.35, open: 'kb' });
  }
  g.pop();
}

/** A thin level moulding over the head of a window (the sunk field of the wall ends under the architrave). */
function sunk(g, M, x, w, y) {
  g.mat(M.white).box({ w, h: 0.07, d: 0.05, x, y, z: 0.025, open: 'k' });
}

/** The oval medallion with a cross in the bay next to the corner. */
function medallion(g, M, x, y) {
  g.push().at(x, y, 0).mat(M.white);
  const n = g.seg(20, 10);
  const pts = [];
  for (let i = 0; i < n; i++) pts.push([-0.52 * Math.cos((i / n) * 2 * Math.PI), 0.92 * Math.sin((i / n) * 2 * Math.PI)]);
  g.sweepV({ path: pts, closed: true, z: 0, profile: [[0, 0], [0.1, 0.02], [0.1, 0.13], [0, 0.17]] });
  if (g.near) {
    g.box({ w: 0.13, h: 1.25, d: 0.07, y: -0.62, z: 0.035, open: 'k' }).box({ w: 0.62, h: 0.13, d: 0.07, y: 0.12, z: 0.035, open: 'k' });
    for (const [a, b] of [[0, 0.62], [0, -0.62], [0.32, 0.185], [-0.32, 0.185]]) g.push().at(a, b, 0.03).scale(1, 1, 0.5).ball({ r: 0.12, segments: 8, rings: 4 }).pop();
    g.box({ w: 1.15, h: 0.12, d: 0.1, y: -1.62, z: 0.05, open: 'k' }).box({ w: 0.95, h: 0.16, d: 0.06, y: -1.5, z: 0.03, open: 'k' });
  }
  g.pop();
}

/** The front beside the tower: pilasters at both ends, an arched door in an aedicule with a segmental pediment. */
function sideDoor(g, M, len) {
  const x = len / 2;
  const p0 = 0.55;
  for (const c of [0.5, len - 0.5]) flatPilaster(g.mat(M.white), { x: c, y: p0, h: Y.order - p0, w: 0.98 });
  if (g.near) {
    // the thin frame of the sunk field between the pilasters
    g.mat(M.white).box({ w: len - 2.7, h: 0.07, d: 0.05, x, y: 6.05, z: 0.025, open: 'k' });
    for (const c of [1.35, len - 1.35]) g.box({ w: 0.07, h: 5.4, d: 0.05, x: c, y: 0.65, z: 0.025, open: 'kb' });
  }
  archTrim(g.mat(M.white), { x, y: 0.55, w: 1.45, h: 3.75, t: 0.2, d: 0.1 });
  for (const c of [-1.32, 1.32]) flatPilaster(g, { x: x + c, y: 0.52, h: 4.08, w: 0.42, proj: 0.2, cap: 0.42 });
  g.box({ w: 3.5, h: 0.2, d: 0.42, x, y: 4.6, z: 0.21, open: 'k' });
  g.pediment({ type: 'segment', w: 3.3, x, y: 4.8, z: 0.22, rise: 0.62, recess: 0.12, depth: 0, cornice: { h: 0.2, proj: 0.24 }, mat: M.white, tympanumMat: M.wall });
  g.mat(M.step);
  for (let i = 0; i < 4; i++) g.box({ w: 5.9 - i * 0.7, h: 0.135, d: 2.05 - i * 0.4, x, y: i * 0.135, z: (2.05 - i * 0.4) / 2, open: 'kb' });
}

/* ------------------------------------------------------------------------------------------ the roofs */

function roofs(g, k, M) {
  const y = Y.eave + 0.015, y1 = 11.05, y2 = 12.75;
  g.mat(M.roof).flood(0.35);
  if (!g.far) g.prism({ pts: RING, y0: y - 0.1, y1: y - 0.06, sides: false, bottom: false });
  // over the western block: steeper by the eaves, flatter towards the ridge; the pediments run back into it
  const xa = -13.74, xb = 14.4, zf = 20.95, zb = 1.4, in1 = 5.15;
  g.quad([xa, y, zb], [xa, y, zf], [xa + in1, y1, zf - in1], [xa + in1, y1, zb]);
  g.quad([xb, y, zf], [xb, y, zb], [xb - in1, y1, zb], [xb - in1, y1, zf - in1]);
  g.quad([xa, y, zf], [xb, y, zf], [xb - in1, y1, zf - in1], [xa + in1, y1, zf - in1]);
  const xm = (xa + xb) / 2;
  g.quad([xa + in1, y1, zb], [xa + in1, y1, zf - in1], [xm, y2, zf - in1 - 3], [xm, y2, zb]);
  g.quad([xb - in1, y1, zf - in1], [xb - in1, y1, zb], [xm, y2, zb], [xm, y2, zf - in1 - 3]);
  g.face([[xa + in1, y1, zf - in1], [xb - in1, y1, zf - in1], [xm, y2, zf - in1 - 3]]);
  g.face([[xb, y, zb], [xa, y, zb], [xa + in1, y1, zb], [xm, y2, zb], [xb - in1, y1, zb]]);
  for (const [x, w] of [[-9.33, 7.65], [9.75, 7.7]]) {
    frontGable(g, { w, x, y: Y.eave, z: 21.1, rise: 1.75, recess: 0.1, depth: 5.2, cornice: { h: 0.42, proj: 0.55 }, mat: g.far ? M.mix : M.white, tympanumMat: M.wall, roofMat: M.roof });
  }
  // the crossing: a low slope from the corners up to the square base of the drum
  g.mat(M.roof);
  const sq = cutRect(18.6, 17.4, 3.6, DOME[0], DOME[1]);
  apron(g, sq, y, cutRect(12.6, 12.9, 0.8, DOME[0], DOME[1]), 11.2);
  // the arms: a bell-shaped half dome over each, on the two sides with a gable and its round window
  const steps = g.near ? [[0.86, 0.5], [0.84, 1.2], [0.77, 2.25], [0.64, 3.35], [0.45, 4.3], [0.22, 4.95], [0.02, 5.2]] : g.mid ? [[0.86, 0.5], [0.77, 2.25], [0.46, 4.25], [0.02, 5.2]] : [[0.88, 0.4], [0.7, 3.0], [0.02, 5.2]];
  const cap = (ring, c, out) => {
    const eaves = ring.map((p) => [p[0] + ((p[0] - c[0]) / R_ARM) * 0.62, p[1] + ((p[1] - c[1]) / R_ARM) * 0.62]);
    g.mat(M.roof);
    sheet(g, [at(eaves, y), at(shrink(eaves, out, steps[0][0]), y + steps[0][1])], { smooth: false });
    sheet(g, steps.map(([s, h]) => at(shrink(eaves, out, s), y + h)), { smooth: !g.far });
  };
  cap(g.far ? [0, 2, 4, 6].map((i) => ARM_S[i]) : ARM_S, S_ARM, [5.6, -4.7]);
  cap(g.far ? [1, 3, 5, 7].map((i) => ARM_N[i]) : ARM_N, N_ARM, [-5.6, -4.7]);
  cap(g.far ? [1, 3, 4, 6].map((i) => EAST[i]) : EAST, APSE, [-0.1, -9.6]);
  g.flood(1);
  for (const s of [-1, 1]) {
    g.push().at(s * 12.75, 0, -4.7).rotY(s * 90);
    gable(g, M);
    g.pop();
  }
  if (g.far) return;
  // chimneys, the round vents by the eaves
  for (const [x, z, h] of [[-5.6, 18.2, 2.1], [5.8, 18.0, 2.1], [-4.0, 13.0, 2.0], [4.4, 11.0, 1.9]]) {
    g.mat(M.shade).box({ w: 0.95, h, d: 0.6, x, y: 10.6, z, open: 'b' });
    g.mat(M.zinc).box({ w: 1.12, h: 0.12, d: 0.78, x, y: 10.6 + h, z });
  }
  if (g.near) for (const [x, s] of [[-11.6, -1], [12.2, 1]]) for (const z of [15.2, 6.2]) {
    g.push().at(x, 9.55, z).rotY(s * 90);
    g.mat(M.roof);
    const n = 6, pts = [[-0.36, -0.25]];
    for (let i = 0; i <= n; i++) pts.push([-0.36 * Math.cos((i / n) * Math.PI), 0.36 * Math.sin((i / n) * Math.PI)]);
    pts.push([0.36, -0.25]);
    g.extrude({ pts, z0: -1.6, z1: 0.5, front: false });
    g.mat(M.dark).face([...pts].reverse().map((p) => [p[0] * 0.9, p[1] * 0.9, 0.3]).reverse());
    g.pop();
  }
}

/** The Baroque gable over an arm, facing +z of the frame: a round window, volutes at the foot, a curved cap. */
function gable(g, M) {
  const y = Y.eave - 0.05, w = 1.75;
  const side = g.near ? [[2.75, 0], [2.72, 0.42], [2.35, 0.62], [2.06, 1.0], [1.95, 1.6], [w + 0.12, 2.5]] : [[2.75, 0], [2.1, 0.8], [w + 0.12, 2.5]];
  const top = [];
  const n = g.seg(8, 4, 2);
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * Math.PI;
    top.push([(w + 0.12) * Math.cos(t), 2.85 + 1.0 * Math.sin(t)]);
  }
  const pts = [...side.map((p) => [p[0], y + p[1]]), ...top.map((p) => [p[0], y + p[1]]), ...side.slice().reverse().map((p) => [-p[0], y + p[1]])];
  if (g.far) return void g.mat(M.mix).box({ w: 4.4, h: 3.5, d: 1.4, y, z: -0.95, open: 'b' });
  g.mat(M.wall).extrude({ pts, z0: -1.7, z1: -0.25 });
  g.mat(M.white);
  // the cornice over the round head, two short shoulders, the pilaster strips under them
  const line = top.slice().reverse().map((p) => [p[0], y + p[1]]);
  g.sweepV({ path: line, z: -0.25, profile: [[0, -0.32], [0.2, -0.26], [0.3, -0.1], [0.42, 0.04], [0.42, 0.14], [-0.2, 0.14]] });
  for (const s of [-1, 1]) {
    g.box({ w: 0.75, h: 0.34, d: 0.5, x: s * 1.9, y: y + 2.5, z: 0, open: 'k' });
    if (g.near) g.box({ w: 0.42, h: 2.3, d: 0.14, x: s * 1.66, y: y + 0.2, z: -0.18, open: 'kbt' });
  }
  g.push().at(0, y + 1.85, -0.25).scale(0.82, 1.12, 1);
  g.oculus({ r: 1.08, y: 0, z: 0.01, ring: 0.26, proj: 0.14, lit: 0.35, trimMat: M.white });
  g.pop();
}

/* ------------------------------------------------------------------------------------------ the domes */

function centre(g, k, M) {
  const [cx, cz] = DOME;
  g.push().at(cx, 0, cz);
  // the square base between the turrets, its cornice and the skirt roof up to the drum
  const sq = cutRect(12.0, 12.4, 0.7);
  g.mat(M.wall);
  skirt(g, sq, true, 9.0, g.far ? Y.base : Y.base - 0.6);
  if (!g.far) g.mat(M.white).sweep({ path: sq, closed: true, y: Y.base - 0.6, profile: g.near ? [[0, 0], [0.1, 0.02], [0.12, 0.2], [0.34, 0.3], [0.36, 0.52], [0.44, 0.6]] : [[0, 0], [0.12, 0.15], [0.44, 0.6]] });
  const a = 5.88, foot = 15.35;
  const oct = ngon(8, a);
  const skirtRing = ngon(8, a + 0.2);
  g.mat(M.roof).flood(0.4);
  const oc = [[-6.4, 6.6], [6.4, 6.6], [6.4, 6.6], [6.4, -6.6], [6.4, -6.6], [-6.4, -6.6], [-6.4, -6.6], [-6.4, 6.6]];
  g.loft({ rings: [at(oc, Y.base - 0.02), at(skirtRing, foot + 0.1)], closed: true, smooth: false });
  g.flood(1);
  // the drum
  const dw = { w: 1.6, h: 4.0, sill: 1.65, head: 'round', reveal: 0.3, bars: [2, 5], lit: 0.45, frameMat: M.frame, frame: 0.07 };
  const top = 22.9;
  const f = g.facade({
    path: oct, closed: true, y: foot, margin: 0, bay: 5,
    segments: Object.fromEntries([0, 1, 2, 3, 4, 5, 6, 7].map((i) => [i, { bays: 1, margin: g.far ? 1.0 : 0 }])),
    storeys: [{ h: top - foot, mat: M.wall, window: dw }],
    trimMat: M.white,
  });
  cornerPilasters(g.mat(M.white), oct, { y: foot, h: top - foot, w: 0.62, proj: 0.13, cap: 0.42, base: 0.35 });
  if (!g.far) {
    const trim = g.part((p) => {
      const y = foot + dw.sill;
      archTrim(p.mat(M.white), { y, w: dw.w, h: dw.h, t: 0.26, d: 0.12 });
      p.box({ w: 2.5, h: 0.16, d: 0.26, y: y - 0.16, z: 0.13, open: 'k' });
      if (p.near) {
        // a carved keystone, the apron under the sill with its row of drops
        p.push().at(0, y + dw.h + 0.45, 0.12).scale(1, 1.25, 0.5).ball({ r: 0.27, segments: 8, rings: 5 }).pop();
        p.box({ w: 2.1, h: 0.86, d: 0.07, y: y - 1.1, z: 0.035, open: 'k' });
        p.mat(M.shade).box({ w: 1.7, h: 0.5, d: 0.02, y: y - 0.9, z: 0.075, open: 'k' });
        p.mat(M.white);
        for (let i = 0; i < 8; i++) p.box({ w: 0.12, h: 0.14, d: 0.07, x: -0.9 + (i * 1.8) / 7, y: y - 1.25, z: 0.035, open: 'kt' });
        for (const s of [-1, 1]) p.box({ w: 0.12, h: dw.h - 0.9, d: 0.06, x: s * 1.2, y, z: 0.03, open: 'kb' });
      }
    });
    for (const s of f.segments) s.frame(() => g.put(trim, s.len / 2, 0, 0));
  }
  order(g.mat(M.white), { path: oct, closed: true, y: top, h: Y.drum - top, order: 'tuscan', proj: 0.55, friezeMat: M.wall });
  if (!g.far) apron(g.mat(M.roof), ngon(8, a + 0.5), Y.drum - 0.02, ngon(8, a - 0.2), Y.drum + 0.18);
  // the attic: sunk panels between blocks over the pilasters
  const att = ngon(8, a - 0.28);
  g.mat(M.wall);
  skirt(g, att, true, Y.drum, Y.attic - 0.22);
  if (!g.far) {
    cornerPilasters(g.mat(M.white), att, { y: Y.drum + 0.1, h: Y.attic - Y.drum - 0.3, w: 0.62, proj: 0.1, cap: 0.05, base: 0.05 });
    const panel = g.part((p) => {
      p.mat(M.white);
      p.box({ w: 2.5, h: 0.09, d: 0.07, y: Y.drum + 0.32, z: 0.035, open: 'k' }).box({ w: 2.5, h: 0.09, d: 0.07, y: Y.attic - 0.5, z: 0.035, open: 'k' });
      for (const s of [-1, 1]) p.box({ w: 0.09, h: Y.attic - Y.drum - 0.8, d: 0.07, x: s * 1.21, y: Y.drum + 0.4, z: 0.035, open: 'ktb' });
    });
    att.forEach((p, i) => onRun(g, p, att[(i + 1) % 8], (len) => { if (g.near) g.put(panel, len / 2, 0, 0); }));
  }
  g.mat(M.zinc).sweep({ path: att, closed: true, y: Y.attic - 0.24, profile: g.far ? [[0, 0], [0.26, 0.2], [-0.4, 0.32]] : [[0, 0], [0.16, 0.04], [0.26, 0.16], [0.26, 0.24], [-0.4, 0.32]] });
  // the faceted dome
  const rA = 5.12, H = Y.dome - Y.attic - 0.05, n = g.seg(12, 6, 3), prof = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, u = t * 0.955;
    prof.push([rA * 1.0824 * Math.max(0, Math.pow(1 - Math.pow(u, 1.9), 0.5)), Y.attic + 0.05 + H * t]);
  }
  prof[n][0] = 2.45;
  if (n > 5) prof[n - 1][0] = Math.max(prof[n - 1][0], 2.75);
  g.mat(M.dome).lathe({ sides: 8, profile: prof, crease: 50 });
  if (g.near) {
    // rolls on the edges of the facets
    g.mat(M.zinc);
    for (let i = 0; i < 8; i++) {
      const a0 = ((i + 0.5) * Math.PI) / 4;
      g.tube({ path: prof.map(([r, y]) => [r * Math.sin(a0), y, r * Math.cos(a0)]), r: 0.055, segments: 5 });
    }
  }
  lantern(g, M);
  g.pop();
}

function lantern(g, M) {
  const a = 2.03, y0 = Y.dome - 0.1, y1 = 33.2, yo = 36.35, e = Y.lantern;
  const oct = ngon(8, a), base = ngon(8, a + 0.18);
  g.mat(M.zinc);
  skirt(g, base, true, y0, y1);
  if (!g.far) g.sweep({ path: base, closed: true, y: y1 - 0.12, profile: [[0, 0], [0.18, 0.05], [0.18, 0.16], [-0.18, 0.24]] });
  const lw = { w: 0.78, h: 2.35, sill: 0.5, head: 'round', reveal: 0.16, bars: [2, 5], lit: 0.5, frameMat: M.frame, frame: 0.05 };
  g.facade({
    path: oct, closed: true, y: y1,
    segments: Object.fromEntries([0, 1, 2, 3, 4, 5, 6, 7].map((i) => [i, { bays: 1, margin: 0 }])),
    storeys: [{ h: yo - y1, mat: M.wall, window: lw }],
    trimMat: M.white,
  });
  cornerPilasters(g.mat(M.white), oct, { y: y1, h: yo - y1, w: 0.26, proj: 0.08, cap: 0.24, base: 0.16 });
  if (!g.far) {
    const t = g.part((p) => archTrim(p.mat(M.white), { y: y1 + lw.sill, w: lw.w, h: lw.h, t: 0.13, d: 0.06 }));
    oct.forEach((p, i) => onRun(g, p, oct[(i + 1) % 8], (len) => g.put(t, len / 2, 0, 0)));
  }
  order(g.mat(M.white), { path: oct, closed: true, y: yo, h: e - yo, order: 'tuscan', proj: 0.36 });
  g.mat(M.zinc);
  const cap = ngon(8, a + 0.05);
  if (!g.far) apron(g, ngon(8, a + 0.34), e - 0.02, cap, e + 0.12);
  skirt(g, cap, true, e, 38.0);
  const all = [[2.22, 38.0], [2.12, 38.35], [1.92, 38.75], [1.62, 39.2], [1.26, 39.6], [0.9, 39.95], [0.66, 40.3]];
  const prof = g.near ? all : g.mid ? all.filter((_, i) => i % 2 === 0) : [all[0], all[6]];
  g.mat(M.dome).lathe({ sides: 8, profile: prof, crease: 50 });
  if (!g.far) {
    // the iron rail at the foot of the lantern
    const R = ngon(8, a + 0.95);
    g.mat(M.iron);
    for (const y of g.near ? [33.3, 33.8, 34.3] : [34.3]) g.tube({ path: R.map((p) => [p[0], y, p[1]]), r: 0.025, segments: 4, closed: true });
    for (const p of R) {
      g.box({ w: 0.05, h: 1.1, d: 0.05, x: p[0], y: 33.25, z: p[1], open: 'b' });
      g.tube({ path: [[p[0], 33.3, p[1]], [p[0] * 0.72, 32.5, p[1] * 0.72]], r: 0.025, segments: 4 });
    }
    if (g.near) R.forEach((p, i) => { const q = R[(i + 1) % 8]; for (let j = 1; j < 7; j++) g.box({ w: 0.02, h: 1.0, d: 0.02, x: p[0] + ((q[0] - p[0]) * j) / 7, y: 33.3, z: p[1] + ((q[1] - p[1]) * j) / 7, open: 'tb' }); });
  }
  facetOnion(g, { neck: 0.56, y0: 40.2, y1: 41.65, r: 1.1, yw: 42.75, ball: 46.15, br: 0.34, top: Y.cross, metal: M.zinc, gold: M.gold });
}

/** A turret: a square tier with cut corners and blind arches, over it an octagonal one, a faceted cap, an onion. */
function turret(g, M, x, z) {
  g.push().at(x, 0, z);
  if (g.far) {
    farTurret(g, M);
    g.pop();
    return;
  }
  const sq = cutRect(3.3, 3.3, 0.42), footRing = cutRect(3.46, 3.46, 0.44);
  const y0 = 8.9, y1 = 12.55, yo = 18.95, e = 20.3;
  g.mat(M.wall);
  skirt(g, footRing, true, y0, y1);
  g.mat(M.white).sweep({ path: footRing, closed: true, y: y1 - 0.32, profile: g.far ? [[0, 0], [0.2, 0.2], [0, 0.32]] : [[0, 0], [0.1, 0.03], [0.12, 0.12], [0.2, 0.18], [0.2, 0.28], [-0.1, 0.34]] });
  if (g.near) cornerPilasters(g, footRing, { y: y0, h: y1 - 0.32 - y0, w: 0.4, proj: 0.08, cap: 0.05, base: 0.05 });
  sq.forEach((p, i) => onRun(g, p, sq[(i + 1) % 8], (len) => {
    if (i % 2 || g.far) {
      g.mat(M.wall).quad([0, y1, 0], [len, y1, 0], [len, yo, 0], [0, yo, 0]);
      return;
    }
    blindWall(g, { len, y: y1, h: yo - y1, mat: M.wall, back: M.shade, w: 0.86, nh: 4.35, sill: 0.62 });
    archTrim(g.mat(M.white), { x: len / 2, y: y1 + 0.62, w: 0.86, h: 4.35, t: 0.15, d: 0.07, jambs: false, impost: true });
  }));
  cornerPilasters(g.mat(M.white), sq, { y: y1, h: yo - y1, w: 0.46, proj: 0.09, cap: 0.34, base: 0.28 });
  order(g.mat(M.white), { path: sq, closed: true, y: yo, h: e - yo, order: 'tuscan', proj: 0.42, friezeMat: M.wall });
  const o0 = ngon(8, 1.42), y2 = 20.65, y3 = 23.75, e2 = 24.5;
  g.mat(M.zinc);
  const outer = cutRect(4.1, 4.1, 0.6);
  g.loft({ rings: [at([outer[0], outer[1], outer[2], outer[3], outer[4], outer[5], outer[6], outer[7]], e - 0.02), at(o0, y2)], closed: true, smooth: false });
  o0.forEach((p, i) => onRun(g, p, o0[(i + 1) % 8], (len) => {
    if (g.far) return void g.mat(M.wall).quad([0, y2, 0], [len, y2, 0], [len, y3, 0], [0, y3, 0]);
    blindWall(g, { len, y: y2, h: y3 - y2, mat: M.wall, back: M.shade, w: 0.66, nh: 2.35, sill: 0.45, depth: 0.08 });
    if (g.near) g.mat(M.white).box({ w: 0.8, h: 0.1, d: 0.08, x: len / 2, y: y2 + 0.35, z: 0.04, open: 'k' });
  }));
  if (!g.far) cornerPilasters(g.mat(M.white), o0, { y: y2, h: y3 - y2, w: 0.17, proj: 0.06, cap: 0.2, base: 0.14 });
  order(g.mat(M.white), { path: o0, closed: true, y: y3, h: e2 - y3, order: 'tuscan', proj: 0.28 });
  g.mat(M.zinc);
  const c = ngon(8, 1.42);
  if (!g.far) apron(g, ngon(8, 1.68), e2 - 0.02, c, e2 + 0.06);
  skirt(g, c, true, e2, 25.3);
  const cap = g.near ? [[1.54, 25.3], [1.44, 25.75], [1.24, 26.25], [0.96, 26.72], [0.7, 27.1], [0.52, 27.4]] : g.mid ? [[1.54, 25.3], [1.24, 26.25], [0.52, 27.4]] : [[1.54, 25.3], [0.52, 27.4]];
  g.mat(M.dome).lathe({ sides: 8, profile: cap, crease: 50 });
  facetOnion(g, { neck: 0.41, y0: 27.3, y1: 29.5, r: 0.8, yw: 30.4, ball: 33.05, br: 0.24, top: Y.turret, metal: M.zinc, gold: M.gold, foot: 1.35 });
  g.pop();
}

/** From far away: a square shaft, a six-sided tier, one cornice each; cap, onion, ball and cross in one outline. */
function farTurret(g, M) {
  const q = Math.SQRT1_2 * 2;
  g.mat(M.mix).lathe({ sides: 4, profile: [[1.66 * q, 10.5], [1.66 * q, 18.9]] });
  g.mat(M.white).lathe({ sides: 4, profile: [[1.66 * q, 18.9], [1.92 * q, 19.9], [1.92 * q, 20.3], [1.4, 20.65]] });
  g.mat(M.mix).lathe({ sides: 6, profile: [[1.52, 20.6], [1.52, 23.7]] });
  g.mat(M.white).lathe({ sides: 6, profile: [[1.52, 23.7], [1.82, 24.2], [1.82, 24.5]] });
  g.mat(M.dome).lathe({ sides: 6, profile: [[1.62, 24.5], [0.5, 27.3], [0.42, 29.5], [0.84, 30.4], [0.13, 33.0]] });
  g.push().mat(M.gold).flood(1.5).at(0, 32.9, 0);
  farCross(g, Y.turret - 32.9);
  g.pop();
  g.flood(1);
}

/* ------------------------------------------------------------------------------------------ the bell tower */

/** The plan of a tier: diagonal piers between (±b, a) and (±a, b), the walls between them hollow by `d`, flat over ±m. */
function hollow(a, b, m, d) {
  const side = [[-b, a], [-(b + m) / 2 - 0.02, a - d * 0.62], [-m, a - d], [m, a - d], [(b + m) / 2 + 0.02, a - d * 0.62], [b, a]];
  const out = [];
  for (let i = 0; i < 4; i++) for (const [x, z] of side) out.push([[x, z], [z, -x], [-x, -z], [-z, x]][i]);
  return out;
}
const T1 = hollow(4.35, 2.15, 1.42, 0.62), T2 = hollow(4.02, 2.0, 1.36, 0.6);

/** One side of a tier: the flat wall with its arch, the two splays, the pier on the right with its two pilasters. */
function towerSide(p, M, ring, { y0, y1, w, h, sill, pil, reveal, open, blank }) {
  const s = ring.slice(0, 7), z = s[2][1], m = s[3][0];
  p.mat(M.wall);
  for (const i of [0, 1, 3, 4, 5]) p.quad([s[i][0], y0, s[i][1]], [s[i + 1][0], y0, s[i + 1][1]], [s[i + 1][0], y1, s[i + 1][1]], [s[i][0], y1, s[i][1]]);
  if (blank || p.far) p.quad([-m, y0, z], [m, y0, z], [m, y1, z], [-m, y1, z]);
  else p.wallOpenings({ x0: -m, y0, w: 2 * m, h: y1 - y0, holes: [{ x: 0, y: y0 + sill, w, h, head: 'round' }], depth: open ? reveal : 0, z });
  if (!blank && !p.far) archTrim(p.mat(M.white), { y: y0 + sill, z, w, h, t: 0.27, d: 0.13, impost: true, jambs: true });
  onRun(p, s[5], s[6], (len) => {
    for (const x of [pil / 2 + 0.03, len - pil / 2 - 0.03]) flatPilaster(p.mat(M.white), { x, y: y0, h: y1 - y0, w: pil, proj: 0.15, cap: 0.42, base: 0.36 });
    if (p.near) p.mat(M.white).box({ w: len - 2 * pil - 0.5, h: 0.07, d: 0.05, x: len / 2, y: y1 - 0.62, z: 0.025, open: 'k' });
  });
}

/** The whole tower from far away: squares with cut corners, the piers lighter for their pilasters. */
function farTower(g, M) {
  const cr = (a, b) => cutRect(2 * a, 2 * a, a - b);
  const tier = (a, b, y0, y1, w, h) => {
    const r = cr(a, b);
    skirt(g.mat(M.wall), r, true, y0, y1, (i) => i % 2);
    skirt(g.mat(M.mix), r, true, y0, y1, (i) => !(i % 2));
    if (w) for (let i = 0; i < 4; i++) {
      const c = a - 0.32; // the walls between the piers lie deeper: the openings are drawn on the plane between
      g.push().rotY(i * 90).mat(h > 5 ? M.dark : M.door).quad([-w / 2, y0 + 0.05, c + 0.36], [w / 2, y0 + 0.05, c + 0.36], [w / 2, y0 + h, c + 0.36], [-w / 2, y0 + h, c + 0.36]);
      g.pop();
    }
  };
  tier(4.35, 2.15, 0, Y.order, 2.1, 4.9);
  order(g.mat(M.white), { path: cr(4.35, 2.15), closed: true, y: Y.order, h: Y.eave + 0.08 - Y.order, proj: 0.62 });
  apron(g.mat(M.zinc), cr(4.95, 2.4), Y.eave + 0.07, cr(4.1, 2.05), Y.eave + 0.35);
  tier(4.05, 2.0, Y.eave + 0.3, 16.65);
  for (let i = 0; i < 4; i++) g.push().rotY(i * 90).mat(M.dark).quad([-1.1, 11.8, 4.1], [1.1, 11.8, 4.1], [1.1, 15.6, 4.1], [-1.1, 15.6, 4.1]).pop();
  order(g.mat(M.white), { path: cr(4.02, 2.0), closed: true, y: 16.65, h: 1.65, proj: 0.62 });
  g.mat(M.dome);
  const roof = [cr(4.62, 2.3), cr(3.66, 1.72), cr(3.36, 1.6), cr(2.6, 1.26)], ys = [18.29, 18.6, 21.2, 23.8];
  for (let i = 0; i < 3; i++) apron(g, roof[i], ys[i], roof[i + 1], ys[i + 1]);
  tier(2.1, 1.02, 23.6, 27.75);
  for (let i = 0; i < 4; i++) g.push().rotY(45 + i * 90).mat(M.white).box({ w: 0.8, h: 2.2, d: 0.55, y: 23.6, z: 2.45, open: 'kb' }).pop();
  order(g.mat(M.white), { path: cr(2.1, 1.02), closed: true, y: 27.75, h: 0.85, proj: 0.55 });
  g.mat(M.dome).lathe({ sides: 8, profile: [[2.55, 28.59], [1.45, 30.0], [0.36, 38.0], [0.5, 39.2], [0.2, 40]] });
  g.mat(M.gold).flood(1.5).ball({ r: 0.4, y: 40.2, segments: 5, rings: 3 });
  g.push().at(0, 40.5, 0);
  farCross(g, Y.tower - 40.5);
  g.pop();
  g.flood(1);
}

function bellTower(g, k, M) {
  g.push().at(TOWER[0], 0, TOWER[1]);
  if (g.far) {
    farTower(g, M);
    g.pop();
    return;
  }
  const turn = (fn, list = [0, 1, 2, 3]) => list.forEach((i) => { g.push().rotY(i * 90); fn(i); g.pop(); });
  // the ground tier: a doorway to the west, north and south
  const foot = 0.7;
  g.mat(M.plinth).sweep({ path: T1, closed: true, y: 0, profile: [[0.22, 0], [0.22, 0.5], [0.12, 0.6], [0, foot]] });
  const D = { w: 2.3, h: 4.85 };
  const side = g.part((p) => towerSide(p, M, T1, { y0: foot, y1: Y.order, w: D.w, h: D.h - 0.3, sill: 0.0, pil: 0.88 }));
  turn(() => g.stamp(side));
  const zf = T1[2][1];
  turn((i) => {
    g.mat(M.wall);
    // the threshold in the plinth, the leaves under a glazed fan
    g.door({ w: D.w, h: D.h - 0.3, y: foot, z: zf, head: 'round', reveal: 0.55, leaves: 2, panels: [1, 3], transom: 1.35, lit: 0.3, mat: M.door, frameMat: M.frame });
    g.mat(M.step);
    for (let j = 0; j < 5; j++) { const d = 0.95 + j * 0.36; g.box({ w: 2.9 + j * 0.6, h: 0.68 - j * 0.136, d, z: zf + d / 2 - 0.05, open: 'kb' }); }
    if (i === 0) {
      // over the western arch: a cartouche held by two putti
      g.mat(M.white);
      cartouche(g, { w: 1.05, h: 1.35, y: 6.0, z: zf + 0.2, fill: M.gold });
      if (g.near) for (const s of [-1, 1]) {
        g.push().at(s * 1.0, 4.95, zf + 0.28);
        if (s < 0) g.mirrorX();
        g.figure({ h: 1.35, child: true, detail: 'low', dress: 'nude', pose: { base: 'stand', armR: [70, 40, 20], lean: 8 }, wings: { span: 0.5, raise: 25, sweep: 30 }, seed: 5 });
        g.pop();
      }
    }
  }, [0, 1, 3]);
  const e1 = Y.eave + 0.08;
  order(g.mat(M.white), { path: T1, closed: true, y: Y.order, h: e1 - Y.order, order: 'tuscan', proj: 0.62, friezeMat: M.wall });
  // the belfry
  const p0 = 10.85, o2 = 16.65, e2 = 18.3;
  g.mat(M.zinc);
  apron(g, hollow(4.95, 2.4, 1.6, 0.62), e1 - 0.01, hollow(4.1, 2.05, 1.38, 0.6), e1 + 0.3);
  g.mat(M.wall);
  const ped = hollow(4.1, 2.05, 1.38, 0.6);
  skirt(g, ped, true, e1 + 0.25, p0 - 0.2, (i) => i % 6 === 2);
  const B = { w: 2.2, h: 4.95, sill: 0.85 };
  const belfry = g.part((p) => {
    towerSide(p, M, T2, { y0: p0, y1: o2, w: B.w, h: B.h, sill: B.sill * 0, pil: 0.8, reveal: 0.95, open: true });
    const z = ped[2][1];
    // the parapet of the arch: a panel, the mouldings of the pedestal run on over the piers only
    p.mat(M.wall).quad([-1.38, e1 + 0.25, z], [1.38, e1 + 0.25, z], [1.38, p0, z], [-1.38, p0, z]);
    p.mat(M.shade).box({ w: 1.75, h: 0.85, d: 0.03, y: 9.55, z: z + 0.012, open: 'k' });
    if (p.near) {
      p.mat(M.white);
      p.box({ w: 1.95, h: 0.08, d: 0.07, y: 9.45, z: z + 0.035, open: 'k' }).box({ w: 1.95, h: 0.08, d: 0.07, y: 10.42, z: z + 0.035, open: 'k' }).box({ w: 0.1, h: 0.9, d: 0.06, y: 9.52, z: z + 0.03, open: 'k' });
    }
    const run = [ped[3], ped[4], ped[5], ped[6], [ped[2][1] > 0 ? ped[7][0] : 0, ped[7][1]], ped[8]];
    p.mat(M.white).sweep({ path: run, y: p0 - 0.22, profile: [[0, 0], [0.14, 0.05], [0.14, 0.17], [0, 0.24]] });
    p.box({ w: 2 * 1.38, h: 0.2, d: 0.5, y: p0 - 0.2, z: z - 0.1, open: 'k' });
    p.balustrade({ path: [[-B.w / 2, z - 0.2], [B.w / 2, z - 0.2]], y: p0, h: 1.0, spacing: 0.27, pedestals: 0, thick: 0.18, mat: M.white });
  });
  turn(() => g.stamp(belfry));
  if (!g.far) {
    // inside: floor, ceiling, the walls round the four arches, the bells
    const q = T2[2][1] - 0.95;
    g.mat(M.dark);
    g.quad([-q, p0 - 0.02, q], [q, p0 - 0.02, q], [q, p0 - 0.02, -q], [-q, p0 - 0.02, -q]);
    g.quad([-q, o2, -q], [q, o2, -q], [q, o2, q], [-q, o2, q]);
    turn(() => {
      g.push().rotY(180).mat(M.shade);
      g.wallOpenings({ x0: -q, y0: p0, w: 2 * q, h: o2 - p0, holes: [{ x: 0, y: p0, w: B.w, h: B.h, head: 'round' }], depth: 0, z: -q });
      g.pop();
    });
    g.mat(M.dark);
    for (const s of [-1.2, 0, 1.2]) g.box({ w: 2 * q, h: 0.22, d: 0.2, y: 14.75, z: s, open: 'lr' });
    g.mat(M.bronze);
    bell(g, { y: 14.75, d: 1.5 });
    for (const [x, z, d] of [[-1.5, 1.2, 0.8], [0, 1.45, 0.75], [1.5, 1.2, 0.9], [-1.5, -1.2, 0.7], [1.5, -1.2, 0.75], [0, -1.45, 0.65], [-1.75, 0, 0.6], [1.75, 0, 0.6]].slice(0, g.near ? 8 : 0)) bell(g, { x, y: 14.7, z, d });
  }
  order(g.mat(M.white), { path: T2, closed: true, y: o2, h: e2 - o2, order: 'tuscan', proj: 0.62, friezeMat: M.wall, dentils: g.near ? 'flat' : false });
  spireTop(g, k, M, e2);
  g.pop();
}

/** Over the belfry: the bell-shaped roof with its ribs, the third tier with the volutes, the needle and the cross. */
function spireTop(g, k, M, e2) {
  const turn = (fn) => [0, 1, 2, 3].forEach((i) => { g.push().rotY(i * 90); fn(i); g.pop(); });
  g.mat(M.zinc);
  apron(g, hollow(4.62, 2.3, 1.6, 0.6), e2 - 0.01, hollow(3.7, 1.8, 1.25, 0.5), e2 + 0.3);
  // rings of the roof: [y, a, b, hollow]; the ribs run on over the piers, the fields lie a hand deeper
  const all = [[e2 + 0.25, 3.68, 1.72], [19.2, 3.62, 1.7], [20.2, 3.52, 1.66], [21.2, 3.36, 1.6], [22.2, 3.12, 1.5], [23.0, 2.86, 1.38], [23.7, 2.6, 1.26]];
  const rows = g.near ? all : all.filter((_, i) => i % 2 === 0);
  const rib = (a, b, y) => [[b, y, a], [a, y, b]];
  const half = [-0.98, -0.72, -0.4, 0, 0.4, 0.72, 0.98];
  turn(() => {
    sheet(g.mat(M.zinc), rows.map(([y, a, b]) => rib(a, b, y)));
    sheet(g.mat(M.dome), rows.map(([y, a, b]) => half.map((t) => [t * b, y, a - 0.2 - 0.42 * (1 - t * t)])));
    for (const s of [-1, 1]) {
      // the cheeks of the rib beside the field
      const cheek = rows.map(([y, a, b]) => { const pr = [[s * b, y, a], [s * b * 0.98, y, a - 0.22]]; return s > 0 ? pr.reverse() : pr; });
      sheet(g.mat(M.zinc), cheek, { smooth: false });
    }
  });
  // the third tier
  const y3 = 23.6, y4 = 27.75, e3 = 28.6, a = 2.1, b = 1.02;
  const T3 = hollow(a, b, 0.72, 0.36);
  g.mat(M.zinc);
  apron(g, hollow(2.72, 1.32, 0.9, 0.5), y3, hollow(2.25, 1.1, 0.75, 0.4), y3 + 0.25);
  if (g.near) {
    // the rolled edge where the fields of the roof die against the walls
    turn(() => g.tube({ path: hollow(2.3, 1.12, 0.76, 0.42).slice(0, 6).map((p, i) => [p[0], y3 + 0.26 + [0, 0.12, 0.2, 0.2, 0.12, 0][i], p[1]]), r: 0.07, segments: 5 }));
  }
  turn(() => {
    const s = T3.slice(0, 7), z = s[2][1];
    g.mat(M.wall);
    for (const i of [0, 1, 3, 4, 5]) g.quad([s[i][0], y3, s[i][1]], [s[i + 1][0], y3, s[i + 1][1]], [s[i + 1][0], y4, s[i + 1][1]], [s[i][0], y4, s[i][1]]);
    g.push().at(-0.72, 0, z);
    blindWall(g, { len: 1.44, y: y3, h: y4 - y3, mat: M.wall, back: M.shade, w: 0.86, nh: 2.75, sill: 0.55, depth: 0.16 });
    g.pop();
    archTrim(g.mat(M.white), { y: y3 + 0.55, z, w: 0.86, h: 2.75, t: 0.14, d: 0.08, impost: g.near });
    onRun(g, s[5], s[6], (len) => {
      const x = len / 2;
      flatPilaster(g.mat(M.white), { x, y: y3 + 3.2, h: y4 - y3 - 3.2, w: 0.86, proj: 0.24, cap: 0.3, base: 0.05 });
      // the volute: a strut that swells at the foot and rolls in under the capital
      const prof = g.near ? [[0, -0.4], [0.62, -0.4], [0.6, 0.36], [0.48, 0.44], [0.62, 0.62], [0.69, 0.9], [0.65, 1.22], [0.52, 1.54], [0.36, 1.84], [0.25, 2.2], [0.2, 2.6], [0.2, 3.1], [0.27, 3.4], [0, 3.4]] : [[0, -0.4], [0.62, -0.4], [0.68, 1.0], [0.33, 1.9], [0.2, 2.6], [0.2, 3.4], [0, 3.4]];
      g.push().at(x, y3, 0).rotY(-90);
      g.extrude({ pts: prof, z0: -0.4, z1: 0.4 });
      g.pop();
    });
  });
  order(g.mat(M.white), { path: T3, closed: true, y: y4, h: e3 - y4, order: 'tuscan', proj: 0.55, friezeMat: M.wall });
  g.mat(M.zinc);
  apron(g, hollow(2.62, 1.3, 0.9, 0.36), e3 - 0.01, hollow(1.9, 0.95, 0.7, 0.2), e3 + 0.35);
  g.lathe({ sides: 8, profile: [[2.15, e3 + 0.1], [1.95, e3 + 0.4], [1.62, e3 + 0.85], [1.62, e3 + 1.1], [1.5, e3 + 1.2], [1.42, e3 + 1.5]], crease: 20 });
  g.mat(M.dome).lathe({ sides: 8, profile: [[1.42, e3 + 1.5], [0.36, 38.0]] });
  if (!g.far) {
    g.mat(M.zinc);
    for (let i = 0; i < 8; i++) {
      const t = ((i + 0.5) * Math.PI) / 4;
      g.tube({ path: [[1.42 * Math.sin(t), e3 + 1.5, 1.42 * Math.cos(t)], [0.36 * Math.sin(t), 38.0, 0.36 * Math.cos(t)]], r: 0.045, segments: 4 });
    }
    g.lathe({ segments: g.seg(12, 8), profile: [[0.36, 37.95], [0.46, 38.05], [0.46, 38.18], [0.24, 38.3], [0.24, 38.5]] });
  }
  facetOnion(g, { neck: 0.24, y0: 38.4, y1: 38.5, r: 0.52, yw: 39.15, ball: 40.2, br: 0.4, top: Y.tower, sides: 0, metal: M.zinc, gold: M.gold, ring: false });
}

export function build(k, env) {
  const g = k.geo(env);
  const M = palette(k);
  g.flood(1);
  body(g, k, M);
  roofs(g, k, M);
  centre(g, k, M);
  for (const [x, z] of TURRETS) turret(g, M, x, z);
  bellTower(g, k, M);
  threeSaints(g, k, M);
  return g;
}

export function collision(c) {
  c.ring(RING, 0, Y.eave);
  c.ring(T1.map((p) => [p[0] + TOWER[0], p[1] + TOWER[1]]), 0, 18);
  c.ring(THREE_SAINTS, 0, 9);
}
