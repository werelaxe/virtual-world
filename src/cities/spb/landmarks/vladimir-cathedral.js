/**
 * Собор Владимирской иконы Божией Матери, Vladimirskaya Square (1761–1769, ascribed to P. Trezzini or the circle of Rastrelli; the
 * western porch A. Melnikov, 1830–1831). Dossier: docs/style/landmarks.md §4.6. Its bell tower and the two chapels in
 * the corners of the churchyard are models of their own: `vladimir-bell-tower`, `vladimir-chapels`.
 *
 * Measured from photographs (KartaView 2017–2026, PastVu 1940, 1975–1996) against the mapped outline; the heights are
 * good to about a metre, the crosses to two:
 *  - an equal-armed cross in the middle: the body 25 × 23 m with cut corners, two arms with a segmental pediment and a
 *    lower porch each, a bevelled apse; from its western side a link of three bays leads to a block with a temple front;
 *  - a ground storey to 5.2 m with small windows under little hoods; a tall upper storey, every bay with an arched
 *    window and a round one over it, both under curved Baroque hoods, white pilasters between the bays; the main
 *    entablature 13.7–15.5 m;
 *  - four round corner towers 6 m thick to 27 m, their windows on the diagonals, with gilded onions, crosses ≈ 37 m;
 *  - the central drum 8 m thick to 31.6 m, a gilded helmet dome with four lucarnes, a lantern, a small onion, ≈ 48 m;
 *  - the western front: four pairs of Corinthian columns on a ledge over the rusticated ground storey, a yellow
 *    frieze with a gilded inscription (`FRIEZE`, read off a KartaView picture of 19 May 2026), a pediment with a relief.
 *
 * Local frame: origin = the axis of the central drum; +z = azimuth 272.7° (the western front, towards the square),
 * +x = south.
 */
import { circle, farCross, ironRail } from '../../../world/landmark/ext/south-west/common.js';

export const OSM_ID = 38611014;

/** Heights over the pavement: ground storey, foot and top of the giant order, top of the main cornice. */
export const Y = { ground: 5.2, foot: 5.95, order: 13.7, eave: 15.5, tower: 27.2, drum: 31.6, dome: 37.4, lantern: 41.6 };
/** Axis, radius and the direction of the first window of the four corner towers. */
export const TOWERS = [[-7.9, 7.2], [7.9, 7.2], [7.9, -7.2], [-7.9, -7.2]];
/** The western front: x of the four pairs of columns (the front is not on the axis of the drum). */
export const FRONT = { x0: -10.35, x1: 9.41, z: 30.15, mid: -0.47, pairs: [-8.75, -3.0, 3.0, 8.75] };
/** The gilded words on the frieze of that front («O Sovereign Lady, receive the prayers of Thy servants»). */
export const FRIEZE = 'ВЛАДЫЧИЦА ПРИИМИ МОЛИТВЫ РАБОВ ТВОИХ';

export const meta = {
  id: 'vladimir-cathedral',
  name: 'Собор Владимирской иконы Божией Матери',
  replaces: [OSM_ID],
  at: { e: 1820.1, n: -1205.8 },
  facing: 272.7,
  ground: 'curb',
  radius: 34,
  height: 47.8,
  glass: { use: 'church', look: [34, 25, 20, 32] },
  flood: { color: '#FFE2B4', strength: 0.8 },
  studio: { detail: [0, 9, 30, 24, 25, 5] },
};

/** Colours of the ensemble [S: photos of 2017–2026]. */
export function palette(k) {
  const { KIND: K, PATTERN: P } = k;
  const wall = '#E4B982', white = '#EFEAE0';
  return {
    wall: k.mat(K.plaster, wall),
    white: k.mat(K.plaster, white),
    rustic: k.mat(K.plaster, white, { pattern: P.rustic, param: 44 }),
    rusticWall: k.mat(K.plaster, wall, { pattern: P.rustic, param: 48 }),
    panel: k.mat(K.plaster, '#E8C394'),
    plinth: k.mat(K.stone, '#97908A', { pattern: P.ashlar, param: 34 }),
    step: k.mat(K.stone, '#9C958C'),
    roof: k.M.roof('#85594C'),
    chapelRoof: k.M.roof('#4F5A57'),
    gold: k.M.gold,
    letters: k.mat(K.flat, '#FFE9A0'), // gilding seen from below: lighter than the yellow wall behind it
    lettersShade: k.mat(K.flat, '#6E4A22'),
    goldRibs: k.M.goldRibs(24),
    iron: k.M.iron,
    door: k.mat(K.wood, '#6B3A2B', { pattern: P.none }),
    pipe: k.M.roof('#8A5A48'),
    frame: k.M.flat('#6E6A62'),
    glass: k.M.glass,
  };
}

/* ------------------------------------------------------------------------------------------ small ornament */

/** A curved Baroque hood: two level shoulders and an arched middle. `w` wide, the arch `h` high over the shoulders. */
export function hood(g, w, h, o = {}) {
  const t = o.t || 0.2, d = o.d || 0.24, n = g.seg(8, 3, 2);
  const a = w * 0.3;
  const up = [[-w / 2, 0], [-a, 0]], lo = [];
  for (let i = 1; i < n; i++) {
    const u = -Math.cos((i / n) * Math.PI);
    up.push([a * u, h * Math.sin((i / n) * Math.PI)]);
  }
  up.push([a, 0], [w / 2, 0]);
  for (const p of up) lo.push([p[0], p[1] - t]);
  g.extrude({ pts: [...lo, ...up.slice().reverse()], z0: 0, z1: d });
  if (g.near) g.extrude({ pts: [...lo.map((p) => [p[0] * 1.05, p[1] + t * 0.62]), ...up.slice().reverse().map((p) => [p[0] * 1.05, p[1] + 0.03])], z0: 0, z1: d + 0.09 });
}

/** One upper bay: what goes round the arched window and the round one above it (x = 0 is the axis, z = 0 the wall). */
function bayTrim(p, M, W, y0) {
  const top = y0 + W.sill + W.h;
  p.mat(M.white);
  if (p.near) {
    // shoulders of the surround, the hood with a shell, a swag under the sill
    for (const s of [-1, 1]) p.box({ w: 0.22, h: 0.7, d: 0.09, x: s * (W.w / 2 + 0.36), y: top - W.w / 2 - 0.55, z: 0.045, open: 'k' });
    p.push().at(0, top + 0.62, 0);
    hood(p, W.w + 1.35, 0.42);
    p.pop();
    p.push().at(0, top + 0.42, 0.1).scale(1, 1.05, 0.45).ball({ r: 0.24, segments: 8, rings: 5 }).pop();
    p.garland([-W.w / 2, y0 + W.sill - 0.22, 0.06], [W.w / 2, y0 + W.sill - 0.22, 0.06], 0.42, 0.12);
    p.box({ w: W.w + 0.7, h: 0.14, d: 0.2, y: y0 + W.sill - 0.14, z: 0.1, open: 'k' });
  } else p.box({ w: W.w + 1.3, h: 0.3, d: 0.2, y: top + 0.45, z: 0.1, open: 'kb' });
  p.oculus({ r: 0.52, y: 12.28, ring: 0.2, proj: 0.1, lit: 0.2, trimMat: M.white });
  if (p.near) {
    p.push().at(0, 13.05, 0).mat(M.white);
    hood(p, 1.75, 0.3, { t: 0.14, d: 0.16 });
    p.pop();
  }
}

/** A column: the real order near, a plain shaft between two slabs at mid, foot at (x, y, z). */
export function shaft(g, { order, h, d, x = 0, y = 0, z = 0 }) {
  if (g.near) {
    g.column({ order, h, d, x, y, z });
    return;
  }
  const cap = order === 'corinthian' ? d * 1.1 : d * 0.5;
  g.box({ w: d * 1.35, d: d * 1.35, h: d * 0.3, x, y, z, open: 'b' });
  g.lathe({ profile: [[d * 0.5, y + d * 0.3], [d * 0.43, y + h - cap], [d * 0.62, y + h - d * 0.12]], segments: 8, x, z });
  g.box({ w: d * 1.3, d: d * 1.3, h: d * 0.14, x, y: y + h - d * 0.14, z, open: 't' });
}

/** A pilaster of the giant order on its rusticated pier; at far one strip. */
function pier(p, M, w = 0.74) {
  p.mat(M.rustic).box({ w: w + 0.2, h: Y.ground - 0.55, d: 0.14, y: 0.55, z: 0.07, open: 'kb' });
  p.mat(M.white).box({ w: w + 0.16, h: Y.foot - Y.ground, d: 0.2, y: Y.ground, z: 0.1, open: 'kb' });
  p.pilaster({ order: 'corinthian', h: Y.order - Y.foot, w, proj: 0.16, y: Y.foot });
}

/** An onion on its neck, with a gilded ball and an Orthodox cross. Returns the top. */
export function onion(g, M, { r, neck, y, h, spike, cross, ribs = M.goldRibs }) {
  g.flood(1.5).mat(ribs);
  const prof = [];
  const n = g.seg(14, 7, 4);
  // the bulb: out from the neck, widest at a third, drawn in to a slender tip
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const bulb = u < 0.3 ? neck + (r - neck) * Math.sin((u / 0.3) * Math.PI / 2) : r * Math.pow(Math.max(0, Math.cos(((u - 0.3) / 0.7) * Math.PI / 2)), 0.86);
    prof.push([Math.max(bulb, 0.34 * r * Math.pow(1 - u, 0.6) + 0.1), y + h * u]);
  }
  if (!g.far) prof.push([0.1, y + h + spike * 0.35]);
  prof.push([0.06, y + h + spike]);
  g.lathe({ profile: prof, segments: g.seg(28, 14, 7), crease: 60 });
  g.mat(M.gold);
  const top = y + h + spike;
  if (g.far) g.push().at(0, top - 0.1, 0), farCross(g, cross), g.pop();
  else g.push().at(0, top - 0.08, 0), g.cross({ h: cross, type: 'orthodox', ball: cross * 0.085 }), g.pop();
  g.flood(1);
  return top + cross;
}

/* ------------------------------------------------------------------------------------------ the plan */

/** The main outline (left to right seen from outside, from the western front on) and the kind of every run. */
const PLAN = [
  [FRONT.x0, FRONT.z - 0.62, 'front'], [FRONT.x1, FRONT.z - 0.62, 'side'], [FRONT.x1, 21.1, 'ret'], [8.2, 21.1, 'link'], [8.2, 11.36, 'cut'],
  [11.5, 10.1, 'cut'], [12.45, 4.8, 'armside'], [19.1, 4.8, 'arm'], [19.1, -6.2, 'armside'], [12.45, -6.2, 'cut'], [11.5, -10.2, 'cut'],
  [7.5, -11.3, 'apse'], [7.5, -14.9, 'apse'], [4.5, -17.0, 'apse'], [-3.6, -17.0, 'apse'], [-6.6, -14.9, 'apse'], [-6.6, -11.3, 'cut'],
  [-11.5, -10.1, 'cut'], [-12.5, -5.67, 'armside'], [-18.75, -5.67, 'arm'], [-18.75, 5.66, 'armside'], [-12.5, 5.66, 'cut'], [-11.5, 10.1, 'cut'],
  [-8.44, 11.36, 'link'], [-8.44, 21.9, 'ret'], [-10.35, 21.9, 'side'],
];
const BAYS = { side: 1, link: 3, cut: 1, apse: 1, arm: 0, front: 3, armside: 1, ret: 0 };
/** The two side porches: outline of the lower part in front of an arm, and the arm it stands against. */
const PORCHES = [
  { x: 26.85, wall: 19.1, z0: -3.6, z1: 2.3, s: 1, arm: [-6.2, 4.8] },
  { x: -24.7, wall: -18.75, z0: -2.9, z1: 3.1, s: -1, arm: [-5.67, 5.66] },
];

const W_LOW = { w: 1.25, h: 1.95, sill: 1.35, bars: [2, 3], lit: 0.3, surround: { type: 'band', w: 0.2, proj: 0.07 } };
const W_MAIN = { w: 1.5, h: 4.0, sill: 1.15, head: 'round', bars: [2, 5], lit: 0.45, surround: { type: 'architrave', w: 0.26, proj: 0.09 } };

export function build(k, env) {
  const g = k.geo(env);
  const M = palette(k);
  g.flood(1);
  walls(g, k, M);
  for (const p of PORCHES) arm(g, k, M, p);
  westFront(g, k, M);
  roofs(g, k, M);
  for (const [x, z] of TOWERS) cornerTower(g, k, M, x, z);
  centre(g, k, M);
  return g;
}

function walls(g, k, M) {
  const kinds = PLAN.map((p) => p[2]);
  const segments = {};
  kinds.forEach((kind, i) => {
    segments[i] = BAYS[kind] ? { bays: BAYS[kind], margin: kind === 'side' ? 1.2 : kind === 'front' ? 1.07 : 0.35 } : { blank: true };
  });
  const frame = { frameMat: M.frame, frame: 0.08 };
  const f = g.facade({
    path: PLAN.map((p) => [p[0], p[1]]),
    closed: true,
    segments,
    plinth: { h: 0.55, proj: 0.12, mat: M.plinth },
    storeys: [
      { h: Y.ground - 0.55, mat: M.wall, window: { ...W_LOW, sill: W_LOW.sill - 0.1, ...frame }, belt: g.far ? undefined : { h: 0.38, proj: 0.16 } },
      { h: Y.order - Y.ground, mat: M.wall, window: { ...W_MAIN, ...frame } },
    ],
    trimMat: M.white,
    each: ({ seg, storey, bay }) => {
      const kind = kinds[seg];
      if (kind === 'front') return storey === 0 ? null : { ...W_MAIN, w: bay === 1 ? 1.8 : 1.6, h: bay === 1 ? 5.0 : 4.25, sill: bay === 1 ? 0.45 : 1.0, ...frame };
      return undefined;
    },
    cornice: { h: Y.eave - Y.order, proj: 0.75, entablature: !g.far, order: 'corinthian', dentils: g.near ? 'flat' : false },
  });
  if (g.far) {
    // the piers that carry the outline, as flat strips
    const strip = g.part((p) => p.mat(M.white).box({ w: 0.9, h: Y.order - Y.ground, d: 0.16, y: Y.ground, z: 0.08, open: 'kbt' }));
    f.segments.forEach((s, i) => {
      if (kinds[i] !== 'link' && kinds[i] !== 'arm') return;
      s.frame(() => { for (const x of [0.5, s.len - 0.5]) g.put(strip, x, 0, 0); });
    });
    return;
  }
  const trimMain = g.part((p) => bayTrim(p, M, W_MAIN, Y.ground));
  const trimLow = g.part((p) => {
    p.mat(M.white);
    if (p.near) {
      p.pediment({ type: 'triangle', w: 1.75, y: 4.02, z: 0.02, rise: 0.42, cornice: { h: 0.12, proj: 0.2 }, recess: 0, depth: 0.03 });
      p.box({ w: 1.75, h: 0.12, d: 0.2, y: 3.92, z: 0.1, open: 'k' });
    } else p.box({ w: 1.75, h: 0.16, d: 0.16, y: 3.92, z: 0.08, open: 'kb' });
  });
  const strip = g.part((p) => pier(p, M));
  f.segments.forEach((s, i) => {
    const kind = kinds[i];
    if (!s.bays || kind === 'front') return;
    s.frame(() => {
      for (const x of s.centres) {
        g.put(trimMain, x, 0, 0);
        g.put(trimLow, x, 0, 0);
      }
      if (kind === 'side') return;
      // pilasters at the ends of the run and between its bays
      const ends = [0.47, s.len - 0.47];
      if (kind === 'link') for (let b = 1; b < s.bays; b++) ends.push((s.centres[b - 1] + s.centres[b]) / 2);
      if (kind !== 'armside') for (const x of ends) g.put(strip, x, 0, 0);
    });
  });
  if (!g.near) return;
  // drainpipes in the re-entrant corners
  g.mat(M.pipe);
  for (const [x, z, ox, oz] of [[8.2, 21.1, 0.3, -0.25], [8.2, 11.36, 0.3, 0.3], [-8.44, 21.9, -0.3, -0.25], [-8.44, 11.36, -0.3, 0.3], [12.45, 4.8, 0.3, 0.3], [-12.5, 5.66, -0.3, 0.3], [12.45, -6.2, 0.3, -0.3], [-12.5, -5.67, -0.3, -0.3]]) {
    g.tube({ path: [[x + ox * 3, Y.eave - 0.2, z + oz * 3], [x + ox, Y.order - 0.6, z + oz], [x + ox, 0.4, z + oz], [x + ox * 2, 0.2, z + oz * 2]], r: 0.075, segments: 6 });
  }
}

/** An arm: coupled columns on tall pedestals, a segmental pediment; before it the lower two-storey porch. */
function arm(g, k, M, p) {
  g.push().at(p.wall, 0, (p.arm[0] + p.arm[1]) / 2).rotY(p.s * 90);
  const w = p.arm[1] - p.arm[0];
  g.mat(M.white);
  const foot = Y.ground;
  for (const sx of [-1, 1]) {
    // the pier of the pair: the pedestal, two columns, the entablature breaking forward
    const x = sx * (w / 2 - 1.15);
    g.mat(M.rustic).box({ w: 2.3, h: foot, d: 0.75, x, z: 0.37, open: 'kb' });
    g.mat(M.white).box({ w: 2.2, h: Y.foot - foot + 0.35, d: 0.8, x, y: foot, z: 0.4, open: 'kb' });
    if (g.far) g.box({ w: 1.9, h: Y.order - Y.foot, d: 0.6, x, y: Y.foot, z: 0.3, open: 'kbt' });
    else for (const dx of [-0.55, 0.55]) shaft(g, { order: 'corinthian', h: Y.order - Y.foot - 0.35, d: 0.74, x: x + dx, y: Y.foot + 0.35, z: 0.42 });
    g.box({ w: 2.3, h: Y.eave - Y.order - 0.3, d: 0.85, x, y: Y.order, z: 0.42, open: 'k' });
    if (!g.far) g.box({ w: 2.7, h: 0.3, d: 1.5, x, y: Y.eave - 0.3, z: 0.75, open: 'k' });
  }
  // the pediment: an outer segment over the whole arm, a smaller one inside it, stucco clouds between
  g.pediment({ type: 'segment', w: w + 0.5, y: Y.eave, z: 0.85, rise: 2.5, recess: 0.55, depth: 7.5, cornice: { h: 0.45, proj: 0.5 }, mat: M.white, tympanumMat: M.wall, roofMat: M.roof });
  if (g.near) {
    g.pediment({ type: 'segment', w: 5.0, y: Y.eave, z: 0.42, rise: 1.25, recess: 0.2, depth: 0.05, cornice: { h: 0.26, proj: 0.3 }, mat: M.white, tympanumMat: M.panel });
    for (const [dx, dy, s] of [[-1.5, 0.35, 0.3], [-0.8, 0.45, 0.36], [0, 0.55, 0.45], [0.8, 0.45, 0.36], [1.5, 0.35, 0.3]]) g.push().at(dx, Y.eave + dy, 0.3).scale(1.3, 0.8, 0.5).ball({ r: s, segments: 8, rings: 5 }).pop();
  }
  // turrets on the shoulders of the pediment: chimneys dressed as little domed towers
  for (const sx of [-1, 1]) turret(g, M, sx * (w / 2 - 1.2), Y.eave + 0.35, -0.6, 1.5);
  turret(g, M, 0, Y.eave + 2.2, -3.6, 1.7);

  /* the porch */
  const pw = p.z1 - p.z0, len = Math.abs(p.x - p.wall), top = 12.0;
  const off = -p.s * ((p.z0 + p.z1) / 2 - (p.arm[0] + p.arm[1]) / 2);
  g.at(off, 0, 0);
  const path = [[-pw / 2, 0], [-pw / 2, len], [pw / 2, len], [pw / 2, 0]];
  const frame = { frameMat: M.frame, frame: 0.08 };
  const wf = { ...W_MAIN, w: 1.45, h: 3.7, sill: 0.95 };
  const f = g.facade({
    path,
    segments: { 0: { bays: 1, margin: 0.6 }, 1: { bays: 1, margin: 0.9 }, 2: { bays: 1, margin: 0.6 } },
    plinth: { h: 0.55, proj: 0.12, mat: M.plinth },
    storeys: [
      { h: Y.ground - 0.55, mat: M.rusticWall, window: { ...W_LOW, ...frame }, belt: g.far ? undefined : { h: 0.38, proj: 0.16 } },
      { h: top - 0.9 - Y.ground, mat: M.wall, window: { ...wf, ...frame } },
    ],
    trimMat: M.white,
    each: ({ seg, storey }) => (storey === 0 && seg === 1 ? { door: { w: 1.7, h: 2.9, y: 0.02, mat: M.door, panels: [1, 3], transom: 0.6, surround: { type: 'architrave', w: 0.24 } } } : undefined),
    cornice: { h: 0.9, proj: 0.5, entablature: !g.far, order: 'corinthian' },
  });
  g.mat(M.roof).roof({ path: [[-pw / 2, -0.4], ...path.slice(1, 3), [pw / 2, -0.4]], y: top, h: 1.5, run: pw / 2 });
  g.mat(M.white);
  g.push().at(0, 0, len);
  g.pediment({ type: 'segment', w: 3.4, y: top - 0.05, z: 0.05, rise: 0.75, recess: 0.1, depth: 0.6, cornice: { h: 0.2, proj: 0.3 }, mat: M.white, tympanumMat: M.panel, roofMat: M.roof });
  g.mat(M.step).box({ w: 3.0, h: 0.18, d: 0.9, z: 0.45, open: 'kb' }).box({ w: 2.4, h: 0.18, d: 0.5, y: 0.18, z: 0.25, open: 'kb' });
  g.pop();
  if (!g.far) {
    const pil = g.part((q) => {
      q.mat(M.white).box({ w: 0.8, h: Y.foot - Y.ground, d: 0.2, y: Y.ground, z: 0.1, open: 'kb' });
      q.pilaster({ order: 'corinthian', h: top - 0.9 - Y.foot, w: 0.6, proj: 0.15, y: Y.foot });
    });
    f.segments.forEach((s, i) => s.frame(() => {
      for (const x of i === 1 ? [0.36, 1.35, s.len - 1.35, s.len - 0.36] : [0.36, s.len - 0.36]) g.put(pil, x, 0, 0);
      g.push().at(s.len / 2, Y.ground + wf.sill + wf.h + 0.5, 0).mat(M.white);
      hood(g, 2.5, 0.36, { t: 0.16 });
      g.pop();
    }));
  }
  g.pop();
}

/** A chimney dressed as a turret: a panelled shaft, a cornice, a small green-grey cap and a gilded spike. */
function turret(g, M, x, y, z, h) {
  if (g.far) return;
  g.push().at(x, y, z);
  g.mat(M.wall).box({ w: 0.95, d: 0.95, h, open: 'b' });
  g.mat(M.white).box({ w: 1.25, d: 1.25, h: 0.2, y: h, open: '' });
  if (g.near) g.box({ w: 1.12, d: 1.12, h: 0.22, y: h * 0.2, open: 'bt' });
  g.mat(M.roof).lathe({ profile: [[0.62, h + 0.2], [0.5, h + 0.5], [0.24, h + 0.72], [0.1, h + 0.95], [0.05, h + 1.15]], segments: g.seg(8, 4) });
  g.pop();
}

/** The temple front on the square. */
function westFront(g, k, M) {
  const { x0, x1, z, mid } = FRONT;
  const w = x1 - x0, zw = z - 0.62, zc = z - 0.12;
  g.push().at(mid, 0, 0);
  // the ground storey stands a step before the wall above: rusticated piers, a portal, two side doors
  const frame = { frameMat: M.frame, frame: 0.08 };
  g.facade({
    path: [[-w / 2, zw], [-w / 2, z], [w / 2, z], [w / 2, zw]],
    segments: { 0: { blank: true }, 1: { bays: 3, margin: 1.07 }, 2: { blank: true } },
    storeys: [{ h: Y.ground, mat: M.wall, window: W_LOW }],
    trimMat: M.white,
    each: ({ bay }) => (bay === 1
      ? { door: { w: 2.3, h: 4.25, y: 0.16, head: 'round', mat: M.door, panels: [1, 4], transom: 1.15, reveal: 0.5, ...frame } }
      : { door: { w: 1.6, h: 2.95, y: 0.16, mat: M.door, panels: [1, 4], reveal: 0.3, surround: { type: 'architrave', w: 0.28 } } }),
  });
  g.mat(M.plinth);
  for (const [a, b] of [[-w / 2 - 0.1, -6.8], [-4.9, -1.35], [1.35, 4.9], [6.8, w / 2 + 0.1]]) g.box({ w: b - a, h: 0.45, d: 0.86, x: (a + b) / 2, z: z - 0.32, open: 'kb' });
  g.mat(M.white);
  g.box({ w: w + 0.5, h: 0.42, d: 1.0, y: Y.ground - 0.12, z: z - 0.25, open: 'k' }); // the ledge
  g.box({ w: w + 0.16, h: Y.foot - Y.ground - 0.3, d: 0.75, y: Y.ground + 0.3, z: z - 0.3, open: 'kb' }); // the dado of the pedestals
  g.mat(M.rustic);
  for (const x of [-w / 2 + 1.0, w / 2 - 1.0]) g.box({ w: 2.1, h: Y.ground - 0.55, d: 0.86, x, y: 0.45, z: z - 0.32, open: 'kb' });
  if (!g.far) {
    // the arched rusticated surround of the portal
    for (const s of [-1, 1]) g.box({ w: 0.75, h: 2.8, d: 0.16, x: s * 1.55, y: 0.45, z: z + 0.08, open: 'kb' });
    g.push().at(0, 3.24, z);
    g.arch({ w: 2.35, rise: 1.18, thick: 0.72, depth: 0.16, z: 0.16, faces: 'fse' });
    g.pop();
    g.mat(M.white);
    for (const s of [-1, 1]) g.box({ w: 2.5, h: 0.16, d: 0.3, x: s * 5.87, y: 3.35, z: z + 0.15, open: 'k' });
    g.mat(M.step);
    for (const [x, sw] of [[0, 3.4], [-5.87, 2.4], [5.87, 2.4]]) g.box({ w: sw, h: 0.16, d: 0.75, x, z: z + 0.33, open: 'kb' });
  }
  // the four pairs of columns
  const h = Y.order - Y.foot;
  if (g.far) {
    g.mat(M.white);
    for (const x of FRONT.pairs) g.box({ w: 1.9, h, d: 0.62, x, y: Y.foot, z: zc - 0.1, open: 'kbt' });
  } else {
    const col = g.part((p) => shaft(p.mat(M.white), { order: 'corinthian', h, d: 0.8 }));
    for (const x of FRONT.pairs) for (const dx of [-0.56, 0.56]) g.put(col, x + dx, Y.foot, zc);
    const trim = g.part((p) => bayTrim(p, M, { ...W_MAIN, w: 1.6, h: 4.25, sill: 1.0 }, Y.ground));
    for (const x of [-5.87, 5.87]) g.put(trim, x, 0, zw); // the axes of the facade: 19.76 m less two margins, in three
    g.push().at(0, 11.35, zw).mat(M.white);
    hood(g, 3.2, 0.5);
    g.pop();
    g.oculus({ r: 0.52, y: 12.55, z: zw, ring: 0.2, proj: 0.1, lit: 0.2, trimMat: M.white });
    // the balcony of the middle bay with a wrought-iron rail
    g.mat(M.white).box({ w: 3.7, h: 0.2, d: 0.9, y: Y.ground + 0.3, z: z + 0.3, open: 'k' });
    ironRail(g, { x0: -1.8, x1: 1.8, y: Y.ground + 0.5, z: z + 0.68, h: 1.0, mat: M.iron });
  }
  // the entablature steps forward over the columns; the gilded inscription; the pediment
  const ent = [[-w / 2, zw - 0.2], [-w / 2, z + 0.26], [w / 2, z + 0.26], [w / 2, zw - 0.2]];
  g.mat(M.white);
  g.entablature({ path: ent, y: Y.order, h: Y.eave - Y.order, order: 'corinthian', proj: 0.72, depth: 0.7, modillions: g.near, friezeMat: M.wall });
  // raised gilded letters: the shadow each throws on the yellow frieze is what makes them readable from the pavement
  const words = { text: FRIEZE, h: 0.42, w: 15.4, bold: true, spacing: 0.24 };
  g.text({ ...words, x: -0.065, y: Y.order + 0.635, z: z + 0.27, mat: M.lettersShade });
  g.text({ ...words, x: -0.1, y: Y.order + 0.67, z: z + 0.285, mat: M.letters });
  g.pediment({ type: 'triangle', w: w + 0.55, y: Y.eave, z: z + 0.26, rise: 4.0, recess: 0.35, depth: 1.0, cornice: { h: 0.55, proj: 0.75 }, mat: M.white, tympanumMat: M.white, roofMat: M.roof });
  // a wall behind the raking cornice up to the sheet of the roof: from the pavement one looks up through the recess
  const hw = (w + 0.55) / 2 + 0.75, zb = z + 0.26 - 0.37;
  g.mat(M.white).face([[-hw, Y.eave, zb], [hw, Y.eave, zb], [hw, Y.eave + 0.56, zb], [0, Y.eave + 4.58, zb], [-hw, Y.eave + 0.56, zb]]);
  if (!g.far) {
    // the relief: a glory of rays with a cross in the middle, two angels turned to it, clouds along the foot
    const zt = z - 0.08, yg = Y.eave + 1.95;
    g.mat(M.white);
    if (g.near) {
      for (let i = 0; i < 28; i++) {
        const a = (i / 28) * Math.PI * 2, r1 = i % 2 ? 1.05 : 1.5;
        g.face([[0.3 * Math.cos(a - 0.1), yg + 0.3 * Math.sin(a - 0.1), zt + 0.02], [r1 * Math.cos(a), yg + r1 * Math.sin(a) * 0.95, zt + 0.05], [0.3 * Math.cos(a + 0.1), yg + 0.3 * Math.sin(a + 0.1), zt + 0.14]]);
      }
      g.box({ w: 0.16, h: 1.5, d: 0.12, y: yg - 0.75, z: zt + 0.12, open: 'k' }).box({ w: 0.9, h: 0.16, d: 0.12, y: yg + 0.12, z: zt + 0.12, open: 'k' });
      for (const s of [-1, 1]) {
        g.push().at(s * 2.5, Y.eave + 0.95, zt + 0.12);
        if (s > 0) g.mirrorX();
        g.scale(1.25, 1, 0.5).rotY(55);
        g.figure({ h: 2.15, female: true, detail: 'low', robe: 'long', mantle: 'L', pose: { base: 'seated', armR: [85, 25, 10], bow: 14 }, seat: false, wings: { span: 0.9, raise: 20, sweep: 40 }, seed: 9 });
        g.pop();
        // clouds under and before the seat of the angel
        for (const [dx, dy, r] of [[1.95, 0.5, 0.36], [2.45, 0.62, 0.42], [2.95, 0.5, 0.38], [2.2, 0.95, 0.3], [2.75, 0.98, 0.3]]) g.push().at(s * dx, Y.eave + 0.55 + dy, zt + 0.42).scale(1.25, 0.9, 0.5).ball({ r, segments: 9, rings: 6 }).pop();
        for (const [dx, dy, r] of [[1.2, 0.2, 0.32], [2.0, 0.28, 0.42], [2.8, 0.3, 0.46], [3.6, 0.24, 0.4], [4.4, 0.2, 0.34], [5.2, 0.14, 0.28], [6.0, 0.1, 0.22]]) g.push().at(s * dx, Y.eave + 0.55 + dy, zt).scale(1.5, 0.85, 0.45).ball({ r, segments: 8, rings: 5 }).pop();
      }
    } else g.push().at(0, yg, zt).scale(1, 1, 0.12).ball({ r: 1.3, segments: 8, rings: 4 }).pop();
  }
  g.pop();
}

function roofs(g, k, M) {
  const y = Y.eave;
  g.mat(M.roof).flood(0.35);
  // over the western block and the link: a ridge along the axis behind the pediment
  const zf = FRONT.z - 0.6, zb = 9.0, r = 3.7;
  const gable = (xa, xb, z0, z1, h) => {
    const m = (xa + xb) / 2;
    g.quad([xa, y - 0.02, z0], [xa, y - 0.02, z1], [m, y + h, z1], [m, y + h, z0]);
    g.quad([xb, y - 0.02, z1], [xb, y - 0.02, z0], [m, y + h, z0], [m, y + h, z1]);
    g.face([[xb, y - 0.02, z0], [xa, y - 0.02, z0], [m, y + h, z0]]);
    g.face([[xa, y - 0.02, z1], [xb, y - 0.02, z1], [m, y + h, z1]]);
  };
  gable(FRONT.x0 - 0.5, FRONT.x1 + 0.5, 20.9, zf, r);
  gable(-8.9, 8.7, zb, 21.2, 3.2);
  // the body: hipped up to the pedestal of the drum
  const body = PLAN.slice(4).map((p) => [p[0], p[1]]);
  const at = (i) => body[i];
  const hip = [at(0), at(1), at(2), at(5), at(6), at(7), at(12), at(13), at(14), at(17), at(18), at(19)];
  g.prism({ pts: PLAN.map((p) => [p[0], p[1]]), y0: y - 0.06, y1: y - 0.04, sides: false, bottom: false });
  g.roof({ path: hip, y, h: 2.6, run: 6.5 });
  // the apse: a bell-shaped half dome over the bevelled end
  const ap = [[7.9, -9.5], [7.9, -15.1], [4.7, -17.4], [-3.8, -17.4], [-7.0, -15.1], [-7.0, -9.5]];
  const c = [0.45, -9.5];
  const steps = g.far ? [[1, 0], [0.55, 2.7], [0.05, 3.2]] : [[1, 0], [0.97, 0.7], [0.86, 1.6], [0.62, 2.5], [0.32, 3.0], [0.05, 3.2]];
  g.loft({ rings: steps.map(([s, h]) => ap.map((p) => [c[0] + (p[0] - c[0]) * s, y + h, c[1] + (p[1] - c[1]) * s])), closed: true, smooth: false });
  g.flood(1);
  // the small gilded onion over the link, the pair of chimneys with spikes behind the pediment
  if (!g.far) {
    g.push().at(-0.2, y + 2.7, 16.6);
    g.mat(M.white).cyl({ r: 0.75, h: 0.9, segments: g.seg(12, 8), caps: false });
    onion(g, M, { r: 1.25, neck: 0.75, y: 0.9, h: 1.9, spike: 0.7, cross: 1.0 });
    g.pop();
    for (const x of [-3.0, -0.3, 2.4]) turret(g, M, x, y + 2.3, 23.6, 2.2);
  }
}

/** The far level of a round tower: the foot, the shaft with four or eight dark windows, the entablature. */
function farRound(g, M, r, y0, y1, yc, e, seg, n = 4) {
  g.mat(M.wall).lathe({ profile: [[r + 0.3, y0], [r + 0.3, y1], [r, y1 + 0.05], [r, yc]], segments: seg });
  g.mat(M.white).lathe({ profile: [[r + 0.15, yc], [r + 0.15, e - 0.7], [r + 0.5, e - 0.2], [r, e]], segments: seg });
  g.mat(M.glass);
  const h = (yc - y1) * 0.5, w = 0.6, z = r + 0.05;
  for (let i = 0; i < n; i++) {
    g.push().rotY((i * 360) / n);
    g.quad([-w, y1 + h * 0.3, z], [w, y1 + h * 0.3, z], [w, y1 + h * 1.3, z], [-w, y1 + h * 1.3, z]);
    g.pop();
  }
}

/** A corner tower: a panelled foot, a round tower with four windows on the diagonals, the gilded onion. */
function cornerTower(g, k, M, x, z) {
  const r = 3.0, y0 = Y.eave - 0.1, y1 = 19.2, yc = 25.2;
  const seg = g.seg(32, 16, 8);
  g.push().at(x, 0, z).rotY(45);
  if (g.far) {
    farRound(g, M, r, y0, y1, yc, Y.tower, seg);
    g.mat(M.goldRibs).flood(1.4).lathe({ profile: [[r + 0.3, Y.tower - 0.1], [1.8, Y.tower + 1.5]], segments: seg });
    onion(g, M, { r: 2.72, neck: 1.8, y: Y.tower + 1.45, h: 4.0, spike: 1.6, cross: 2.6 });
    g.pop();
    return;
  }
  g.mat(M.wall).lathe({ profile: [[r + 0.25, y0], [r + 0.25, y1 - 0.3]], segments: seg });
  g.mat(M.white).lathe({ profile: g.far ? [[r + 0.25, y1 - 0.3], [r + 0.4, y1], [r, y1 + 0.02]] : [[r + 0.25, y1 - 0.45], [r + 0.42, y1 - 0.2], [r + 0.42, y1 - 0.08], [r, y1 + 0.04]], segments: seg });
  g.drum({
    r, h: yc - y1, n: 4, y: y1, mat: M.wall, trimMat: M.white,
    window: { w: 1.1, h: 2.95, sill: 0.45, head: 'round', bars: [2, 4], frame: 0.07, frameMat: M.frame, surround: { type: 'architrave', w: 0.2, proj: 0.08 }, lit: 0.2 },
    cornice: { h: 0.02, proj: 0 },
  });
  if (!g.far) {
    const dress = g.part((p) => {
      p.mat(M.white);
      // the round window and the arched moulding that joins it to the window below
      p.oculus({ r: 0.4, y: 4.55, z: r - 0.03, ring: 0.17, proj: 0.12, lit: 0.1, trimMat: M.white });
      if (p.near) {
        p.push().at(0, 5.05, r - 0.14);
        hood(p, 2.2, 0.42, { t: 0.15, d: 0.26 });
        p.pop();
        p.push().at(0, 3.72, r - 0.12);
        hood(p, 1.7, 0.12, { t: 0.12, d: 0.24 });
        p.pop();
      }
      // a sunk panel in the foot of the tower
      if (p.near) p.box({ w: 2.0, h: 0.1, d: 0.1, y: -1.0, z: r + 0.2, open: 'k' }).box({ w: 2.0, h: 0.1, d: 0.1, y: -2.6, z: r + 0.2, open: 'k' });
      for (const a of p.near ? [-31, 31, -45] : [-31, 31]) {
        p.push().rotY(a);
        if (a > -40) p.pilaster({ order: 'tuscan', h: yc - y1, w: 0.62, proj: 0.16, z: r - 0.03 });
        else {
          p.box({ w: 0.7, h: 0.1, d: 0.06, y: 0.5, z: r, open: 'k' }).box({ w: 0.7, h: 0.1, d: 0.06, y: yc - y1 - 0.8, z: r, open: 'k' });
          for (const s of [-1, 1]) p.box({ w: 0.1, h: yc - y1 - 1.3, d: 0.06, x: s * 0.3, y: 0.55, z: r, open: 'kbt' });
        }
        p.pop();
      }
    });
    for (let i = 0; i < 4; i++) {
      g.push().rotY(i * 90);
      g.put(dress, 0, y1, 0);
      g.pop();
    }
  }
  // the entablature: white bands with a yellow frieze, then the flared gilded skirt
  const e = Y.tower;
  g.mat(M.white).lathe({ profile: [[r, yc - 0.02], [r + 0.2, yc], [r + 0.2, yc + 0.42], [r + 0.08, yc + 0.46]], segments: seg, crease: 30 });
  g.mat(M.wall).lathe({ profile: [[r + 0.08, yc + 0.46], [r + 0.08, yc + 1.05]], segments: seg });
  g.mat(M.white).lathe({ profile: g.far ? [[r + 0.08, yc + 1.05], [r + 0.5, e - 0.4], [r + 0.5, e - 0.15], [r, e]] : [[r + 0.08, yc + 1.05], [r + 0.2, yc + 1.12], [r + 0.22, yc + 1.35], [r + 0.48, yc + 1.5], [r + 0.5, e - 0.22], [r + 0.02, e]], segments: seg, crease: 30 });
  g.mat(M.goldRibs).flood(1.4).lathe({ profile: [[r + 0.34, e - 0.1], [r - 0.25, e + 0.16], [2.15, e + 0.62], [1.85, e + 1.2], [1.8, e + 1.5]], segments: seg });
  onion(g, M, { r: 2.72, neck: 1.8, y: e + 1.45, h: 4.0, spike: 1.6, cross: 2.6 });
  g.pop();
}

/** The central drum, the gilded helmet dome with its lucarnes, the lantern and the small onion. */
function centre(g, k, M) {
  const r = 4.0, foot = Y.eave + 1.2, y0 = 21.6, yc = 29.4, e = Y.drum;
  const seg = g.seg(40, 20, 10);
  if (g.far) {
    farRound(g, M, r, foot, y0, yc, e, seg, 8);
    g.mat(M.goldRibs).flood(1.5).lathe({ profile: [[r + 0.4, e - 0.1], [r, e + 2.2], [r * 0.8, e + 4.4], [2.05, Y.dome]], segments: seg });
    g.mat(M.wall).flood(1.1).lathe({ profile: [[1.8, Y.dome - 0.1], [1.8, Y.lantern - 0.6], [2.2, Y.lantern - 0.3], [1.4, Y.lantern]], segments: 8 });
    onion(g, M, { r: 2.15, neck: 1.35, y: Y.lantern - 0.02, h: 2.7, spike: 1.1, cross: 47.9 - Y.lantern - 3.8 });
    return;
  }
  g.mat(M.wall).lathe({ profile: [[r + 0.35, foot], [r + 0.35, y0 - 0.35]], segments: seg });
  g.mat(M.white).lathe({ profile: [[r + 0.35, y0 - 0.5], [r + 0.55, y0 - 0.22], [r + 0.55, y0 - 0.08], [r, y0 + 0.05]], segments: seg, crease: 30 });
  g.drum({
    r, h: yc - y0, n: 8, y: y0, mat: M.wall, trimMat: M.white,
    window: { w: 1.15, h: 4.1, sill: 1.0, head: 'round', bars: [2, 5], frame: 0.07, frameMat: M.frame, surround: { type: 'architrave', w: 0.2, proj: 0.08 }, lit: 0.3 },
    cornice: { h: 0.02, proj: 0 },
  });
  if (!g.far) {
    const bay = g.part((p) => {
      p.mat(M.white);
      p.pediment({ type: 'triangle', w: 1.7, y: 5.75, z: r + 0.0, rise: 0.62, recess: 0.0, depth: 0.05, cornice: { h: 0.14, proj: 0.24 } });
      p.box({ w: 1.9, h: 0.14, d: 0.3, y: 5.62, z: r + 0.06, open: 'k' });
      p.push().rotY(22.5);
      p.pilaster({ order: 'corinthian', h: yc - y0, w: 0.72, proj: 0.2, z: r - 0.03 });
      p.pop();
      if (p.near) p.box({ w: 1.5, h: 0.9, d: 0.08, y: -3.1, z: r + 0.34, open: 'k' });
    });
    for (let i = 0; i < 8; i++) g.push().rotY(i * 45), g.put(bay, 0, y0, 0), g.pop();
  }
  g.mat(M.white).lathe({ profile: [[r, yc - 0.02], [r + 0.24, yc], [r + 0.24, yc + 0.5], [r + 0.1, yc + 0.55]], segments: seg, crease: 30 });
  g.mat(M.wall).lathe({ profile: [[r + 0.1, yc + 0.55], [r + 0.1, yc + 1.25]], segments: seg });
  g.mat(M.white).lathe({ profile: g.far ? [[r + 0.1, yc + 1.25], [r + 0.55, e - 0.5], [r + 0.55, e - 0.2], [r, e]] : [[r + 0.1, yc + 1.25], [r + 0.24, yc + 1.32], [r + 0.26, yc + 1.6], [r + 0.54, yc + 1.75], [r + 0.56, e - 0.22], [r + 0.05, e]], segments: seg, crease: 30 });
  // the helmet dome
  g.mat(M.goldRibs).flood(1.5);
  const H = Y.dome - e;
  const prof = [[r + 0.42, e - 0.12], [r + 0.02, e + 0.2]];
  const n = g.seg(12, 7, 4);
  for (let i = 1; i <= n; i++) {
    const u = i / n;
    prof.push([Math.max(2.05, (r + 0.1) * Math.pow(Math.max(0, 1 - Math.pow(u * 0.955, 2.7)), 0.55)), e + 0.2 + (H - 0.2) * u]);
  }
  g.lathe({ profile: prof, segments: seg, crease: 50 });
  if (!g.far) {
    const luc = g.part((p) => {
      p.mat(M.gold).flood(1.2);
      p.push().at(0, 0, 0).rotX(0);
      p.cyl({ r: 0.1, h: 0.01, segments: 3 });
      p.pop();
      p.mat(M.wall).flood(1).box({ w: 1.7, h: 1.75, d: 1.5, y: -0.85, z: -0.75, open: 'kb' });
      p.oculus({ r: 0.5, y: 0.05, z: 0.01, ring: 0.24, proj: 0.14, lit: 0.1, trimMat: M.white });
      p.mat(M.white).push().at(0, 0.95, -0.12);
      hood(p, 2.1, 0.42, { t: 0.18, d: 0.5 });
      p.pop();
      p.mat(M.white).box({ w: 1.9, h: 0.16, d: 0.4, y: -0.95, z: -0.05, open: 'k' });
    });
    for (let i = 0; i < 4; i++) g.push().rotY(i * 90), g.put(luc, 0, e + 2.6, r - 0.05), g.pop();
  }
  // the lantern: a small eight-windowed drum, white and yellow
  g.flood(1.1);
  const d = g.drum({
    r: 1.8, h: Y.lantern - Y.dome - 0.55, n: 8, y: Y.dome - 0.1, mat: M.wall, trimMat: M.white,
    window: { w: 0.6, h: 2.1, sill: 0.9, head: 'round', bars: [1, 3], frame: 0.06, frameMat: M.frame, surround: { type: 'band', w: 0.1, proj: 0.05 }, lit: 0.6 },
    pilasters: { order: 'tuscan', w: 0.34 },
    base: { h: 0.6, proj: 0.25 },
    cornice: { h: 0.6, proj: 0.4 },
  });
  onion(g, M, { r: 2.15, neck: 1.35, y: d.top - 0.02, h: 2.7, spike: 1.1, cross: 47.9 - d.top - 3.8 });
}

export function collision(c) {
  c.ring(PLAN.map((p) => [p[0], p[1]]), 0, Y.eave);
  for (const p of PORCHES) c.box({ x: (p.x + p.wall) / 2, z: (p.z0 + p.z1) / 2, w: Math.abs(p.x - p.wall), d: p.z1 - p.z0, y0: 0, y1: 12 });
  void circle;
}
