/**
 * ТЦ «Невский центр», Nevsky 114–116 at the corner of ulitsa Vosstaniya (2010): a shopping centre behind the fronts of
 * the tenement houses that stood here, rebuilt in stone colours, with a seamed iron mansard and a glass storey over
 * them. Without a model it stands on Vosstaniya Square as an 18 m grey slab (OSM: `contemporary`, six levels, no parts
 * worth the name). Dossier: docs/style/landmarks.md §3.24, "Vosstaniya Square".
 *
 * What two street photographs of the square show [S for the parts, E for the metres]:
 * - the **corner house**: brick-pink walls between pale pilasters and surrounds, a cut corner, a heavy cornice on
 *   brackets, a parapet, a glazed terrace on the roof;
 * - on Vosstaniya a **narrow pale yellow** house beside it, then a **long beige-grey** one with small sandriks, a
 *   balustrade on the cornice and a pediment over its middle;
 * - over all of them the grey iron mansard with dormers, set back above it a storey of leaning dark glass, and a dark
 *   glass block at the north end.
 * The Nevsky front west of the corner house is not in the photographs: a plain house in the same manner [E].
 *
 * Local frame: origin = the middle of the long front on ulitsa Vosstaniya on the building line, facing 91.9 (+z = out
 * onto the street, east; +x = north, away from Nevsky; −x = the corner of Nevsky).
 */
import { offsetPath } from '../../../world/landmark/kit/facade.js';

export const meta = {
  id: 'nevsky-centre',
  name: 'ТЦ «Невский центр»',
  replaces: [-1784115],
  at: { e: 2457.35, n: -758.4 },
  facing: 91.9,
  ground: 'curb',
  radius: 105,
  height: 32,
  flood: { color: '#FFE6C8', strength: 0.75 },
  glass: { use: 'room', look: [24, 18, 14, 42] },
  studio: { detail: [-88, 9, 0, -112, 6, 30] },
};

/** The street line, left to right seen from outside: Nevsky from the west, the cut corner, Vosstaniya northwards. */
const NEVSKY = [-72.75, -84.94], SEAM_N = [-81.5, -44.88], CORNER = [[-90.91, -1.83], [-88.44, 0.68]];
const SEAM_A = [-50.4, 0.24], SEAM_B = [-30.4, 0], MID = [6, 20], END = [57.5, -0.18];
/** The yard sides, from the north end of the street front back to Nevsky. */
const YARD = [END, [57.02, -20.67], [58.28, -30.46], [60.46, -42.48], [62.77, -51.12], NEVSKY];
/** The corner as if it were not cut: lines set back further than the cut is long start from it. */
const UNCUT = [-91.46, 0.7];
const INNER = [NEVSKY, UNCUT, ...YARD.slice(0, -1)];
const SHOP = 5.2; // height of the ground floor
const EAVE = 20.2; // where the mansard starts
const MANSARD = 5.4, GLASS_Y = EAVE + MANSARD, TOP = GLASS_Y + 3.3;

function materials(k) {
  const K = k.KIND, P = k.PATTERN;
  return {
    pink: k.mat(K.plaster, '#C49C84'),
    pinkBase: k.mat(K.stone, '#B0957F', { pattern: P.rustic, param: 48 }),
    pale: k.mat(K.plaster, '#D9C3AE'),
    yellow: k.mat(K.plaster, '#CBBF9A'),
    yellowTrim: k.mat(K.plaster, '#E6DDC2'),
    beige: k.mat(K.plaster, '#B5A68E'),
    beigeBase: k.mat(K.stone, '#A3957F', { pattern: P.rustic, param: 45 }),
    beigeTrim: k.mat(K.plaster, '#CFC4AE'),
    sand: k.mat(K.plaster, '#C6B693'),
    granite: k.mat(K.stone, '#6F6A68', { pattern: P.ashlar, param: 40 }),
    party: k.mat(K.plaster, '#B3AC9E', { pattern: P.windows, param: 6 * 16 + 7 }),
    roof: k.mat(K.roof, '#8B9095', { pattern: P.seams, param: 55 }),
    flat: k.mat(K.roof, '#6A6F72'),
    glass: k.mat(K.glass, '#22323A'),
    storey: k.mat(K.glass, '#7E959C'), // the glazed storey: pale blinds behind it
    block: k.mat(K.glass, '#3A5052'),
    mullion: k.mat(K.iron, '#8E979B'),
    frame: k.mat(K.flat, '#4A4038'),
    door: k.mat(K.wood, '#3A2C22'),
    letters: k.mat(K.lamp, '#EDEBE4', { flood: 0.3 }),
  };
}

const shop = (o) => ({ w: 2.4, h: 3.5, sill: 0.35, bars: [2, 1], reveal: 0.35, lit: 1, glass: 'shop', ...o });
const wins = (M, tm) => {
  const base = { frameMat: M.frame, trimMat: tm, bars: [2, 2], lit: 0.45 };
  return {
    tri: { ...base, w: 1.4, h: 2.6, sill: 0.95, surround: { type: 'architrave', w: 0.22, proj: 0.08 }, pediment: { type: 'triangle', h: 0.15, proj: 0.22, gap: 0.16 } },
    flat: { ...base, w: 1.4, h: 2.5, sill: 0.95, surround: { type: 'architrave', w: 0.22, proj: 0.08 }, pediment: { type: 'cornice', h: 0.14, proj: 0.2, gap: 0.14, brackets: false } },
    band: { ...base, w: 1.4, h: 2.2, sill: 0.9, surround: { type: 'band', w: 0.2, proj: 0.06 } },
  };
};

/** The corner house on Nevsky and Vosstaniya. */
function cornerHouse(g, k, M) {
  const W = wins(M, M.pale);
  g.mat(M.pink);
  g.facade({
    path: [SEAM_N, ...CORNER, SEAM_A],
    bay: 3.5,
    margin: 0.5,
    segments: { 1: { bays: 1, margin: 0.3 } },
    plinth: { h: 0.5, proj: 0.1, mat: M.granite },
    storeys: [
      { h: SHOP - 0.5, mat: M.pinkBase, window: shop({ head: 'round', h: 3.9, frameMat: M.frame }), belt: { h: 0.6, proj: 0.28, entablature: !g.far } },
      { h: 4.6, mat: M.pink, window: W.tri, belt: { h: 0.3, proj: 0.14 } },
      { h: 4.4, mat: M.pink, window: W.flat, belt: { h: 0.45, proj: 0.2 } },
      { h: 4.3, mat: M.pink, window: W.band },
    ],
    trimMat: M.pale,
    orders: g.far ? [] : [{ order: 'ionic', from: 3, to: 3, type: 'pilaster', d: 0.62 }, { order: 'tuscan', from: 1, to: 2, type: 'pilaster', d: 0.62 }],
    cornice: { h: 1.2, proj: 0.8, entablature: true, modillions: g.near },
    parapet: { type: 'solid', h: 1.1, thick: 0.35 },
    each: ({ seg, bay, storey }) => (storey === 0 && seg === 1 && bay === 0 ? { door: { w: 1.9, h: 3.6, transom: 0.9, mat: M.door, lit: 1 } } : undefined),
  });
  // the glazed terrace on its roof
  const p = offsetPath([SEAM_N, UNCUT, SEAM_A], false, -2.4);
  glassWall(g, M, p, EAVE + 0.6, 2.7, 0);
}

/** A band of glass along `path` with mullions; `lean` metres inwards at the top. */
function glassWall(g, M, path, y, h, lean, glass = M.glass) {
  const top = lean ? offsetPath(path, false, -lean) : path;
  for (let i = 0; i + 1 < path.length; i++) {
    const a = path[i], b = path[i + 1], c = top[i + 1], d = top[i];
    g.mat({ ...glass, aux: glass === M.glass ? g.litAux(1) : 0 }); // the terrace is a restaurant, the glass above it stays dark
    g.quad([a[0], y, a[1]], [b[0], y, b[1]], [c[0], y + h, c[1]], [d[0], y + h, d[1]]);
    if (g.far) continue;
    g.mat(M.mullion);
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(len / (g.near ? 2.2 : 6.6)));
    for (let j = 0; j <= n; j++) {
      const t = j / n, q = (u, v) => [u[0] + (v[0] - u[0]) * t, u[1] + (v[1] - u[1]) * t];
      const l = q(a, b), m = q(d, c);
      g.capsule([l[0], y, l[1]], [m[0], y + h, m[1]], 0.07, 0.07, { segments: 4, caps: false });
    }
  }
  g.mat(M.mullion);
  g.sweep({ path: top, y: y + h, profile: [[0, 0], [0.12, 0], [0.12, 0.2], [0, 0.2]] });
}

/** The narrow yellow house and the long beige one on Vosstaniya, and the plain house on Nevsky. */
function otherFronts(g, k, M) {
  const Y = wins(M, M.yellowTrim), B = wins(M, M.beigeTrim);
  g.mat(M.yellow);
  g.facade({
    path: [SEAM_A, SEAM_B],
    bay: 3.3,
    plinth: { h: 0.5, proj: 0.1, mat: M.granite },
    storeys: [
      { h: SHOP - 0.5, mat: M.yellow, window: shop({ frameMat: M.frame }), belt: { h: 0.35, proj: 0.18 } },
      { h: 4.6, mat: M.yellow, window: Y.flat },
      { h: 4.4, mat: M.yellow, window: Y.band, belt: { h: 0.25, proj: 0.12 } },
      { h: 4.0, mat: M.yellow, window: Y.band },
    ],
    trimMat: M.yellowTrim,
    cornice: { h: 0.8, proj: 0.55 },
    parapet: { type: 'solid', h: 0.6, thick: 0.3 },
  });
  const long = {
    bay: 3.55,
    margin: 0.2,
    plinth: { h: 0.5, proj: 0.1, mat: M.granite },
    trimMat: M.beigeTrim,
    cornice: { h: 1.0, proj: 0.6, entablature: !g.far, dentils: 'flat' },
  };
  const storeys = (w1) => [
    { h: SHOP - 0.5, mat: M.beigeBase, window: shop({ frameMat: M.frame }), belt: { h: 0.5, proj: 0.22 } },
    { h: 4.6, mat: M.beige, window: w1, belt: { h: 0.25, proj: 0.12 } },
    { h: 4.4, mat: M.beige, window: B.flat, belt: { h: 0.25, proj: 0.12 } },
    { h: 4.2, mat: M.beige, window: B.band },
  ];
  g.mat(M.beige);
  const P = 0.45;
  g.facade({
    ...long,
    path: [SEAM_B, [MID[0], 0], [MID[0], P], [MID[1], P], [MID[1], 0], END],
    storeys: storeys(B.tri),
    orders: g.far ? [] : [{ order: 'corinthian', from: 1, to: 3, type: 'pilaster', d: 0.7, where: (j, nb, seg) => seg === 2 }],
    parapet: g.near ? { type: 'balustrade', h: 1.0, spacing: 0.5 } : { type: 'solid', h: 0.9, thick: 0.3 },
    each: ({ seg, storey }) => (seg === 2 && storey === 0 ? { door: { w: 2.2, h: 3.7, transom: 0.8, mat: M.door, lit: 1 } } : undefined),
  });
  // the pediment over the middle
  const top = SHOP + 4.6 + 4.4 + 4.2 + 1.0;
  g.mat(M.beigeTrim);
  if (!g.far) g.box({ w: 9.2, h: 1.5, d: 0.6, x: (MID[0] + MID[1]) / 2, y: top, z: P - 0.2 });
  g.pediment({ w: 9.2, x: (MID[0] + MID[1]) / 2, y: top + (g.far ? 0 : 1.5), z: P + 0.1, rise: 1.7, type: 'triangle', cornice: { h: 0.3, proj: 0.3 }, depth: 0.6 });
  g.text({ text: 'НЕВСКИЙ ЦЕНТР', h: 0.55, w: 8, x: (MID[0] + MID[1]) / 2, y: SHOP - 0.42, z: P + 0.3, mat: M.letters, font: 'sans', bold: true, spacing: 0.08 });
  // the house on Nevsky
  const S = wins(M, M.pale);
  g.mat(M.sand);
  g.facade({
    path: [NEVSKY, SEAM_N],
    bay: 3.4,
    margin: 0.4,
    plinth: { h: 0.5, proj: 0.1, mat: M.granite },
    storeys: [
      { h: SHOP - 0.5, mat: M.sand, window: shop({ frameMat: M.frame, head: 'round', h: 3.8 }), belt: { h: 0.5, proj: 0.22 } },
      { h: 4.6, mat: M.sand, window: S.flat, belt: { h: 0.25, proj: 0.12 } },
      { h: 4.4, mat: M.sand, window: S.flat },
      { h: 4.2, mat: M.sand, window: S.band },
    ],
    trimMat: M.pale,
    cornice: { h: 1.0, proj: 0.6, entablature: !g.far },
    parapet: { type: 'solid', h: 0.8, thick: 0.3 },
  });
}

/** Yard walls, the mansard with its dormers, the glass storey, the glass block. */
function back(g, k, M) {
  g.mat(M.party);
  for (let i = 0; i + 1 < YARD.length; i++) {
    const a = YARD[i], b = YARD[i + 1];
    const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz);
    g.push().at(a[0], 0, a[1]).rotY((Math.atan2(-dz, dx) * 180) / Math.PI);
    g.quad([0, 0, 0], [len, 0, 0], [len, EAVE, 0], [0, EAVE, 0], [[0, 0], [len / 4, 0], [len / 4, 5], [0, 5]]);
    g.pop();
  }
  g.roof({ path: INNER, y: EAVE - 0.4, h: MANSARD, run: 5.2, inset: 0.7, mat: M.roof });
  // Above it, over the corner house and the yellow one, the metal goes on up to the ridge; the glazed storey starts
  // behind the rotunda of the metro.
  const inner = offsetPath(INNER, true, -8.2), ridge = offsetPath(INNER, true, -12.6), cap = offsetPath(INNER, true, -8.9);
  const on = (ring) => { // where the glass begins on the Vosstaniya side of a ring
    const [a, b] = [ring[1], ring[2]], t = (-30 - a[0]) / (b[0] - a[0]);
    return [-30, a[1] + (b[1] - a[1]) * t];
  };
  const from = on(inner), up = on(ridge);
  glassWall(g, M, [from, ...inner.slice(2), inner[0]], GLASS_Y - 0.5, TOP - GLASS_Y + 0.5, 0.9, M.storey);
  const y0 = GLASS_Y - 0.45, low = [inner[0], inner[1], from], high = [ridge[0], ridge[1], up];
  g.mat(M.roof);
  for (let i = 0; i < 2; i++) {
    const a = low[i], b = low[i + 1], c = high[i + 1], d = high[i], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    g.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [c[0], TOP + 0.15, c[1]], [d[0], TOP + 0.15, d[1]], [[0, 0], [len, 0], [len, 5.6], [0, 5.6]]);
  }
  g.tri([from[0], y0, from[1]], [on(cap)[0], TOP + 0.15, on(cap)[1]], [up[0], TOP + 0.15, up[1]]);
  g.mat(M.flat);
  g.prism({ pts: [ridge[0], ridge[1], up, on(cap), ...cap.slice(2), cap[0]], y0: TOP - 0.1, y1: TOP + 0.15, bottom: false });
  // plant on the roof
  if (!g.far) for (const [x, z, w, d, h] of [[-40, -28, 9, 5, 2.2], [-8, -34, 6, 6, 1.8], [22, -26, 11, 4, 2.4]]) g.box({ w, h, d, x, y: TOP + 0.1, z });
  if (g.near) {
    g.cyl({ r: 0.55, h: 4.2, x: -52, y: TOP, z: -30, segments: 12 });
    g.cyl({ r: 0.9, h: 2.4, x: -48, y: TOP, z: -30, segments: 12 });
  }
  // the dark glass block at the north end
  const x0 = 45.5, x1 = 55.5, z0 = -16.5, z1 = -5.5;
  glassWall(g, M, [[x0, z1], [x1, z1], [x1, z0], [x0, z0], [x0, z1]], EAVE + 1.5, 10.8, 0, M.block);
  g.mat(M.flat);
  g.box({ w: x1 - x0, h: 0.25, d: z1 - z0, x: (x0 + x1) / 2, y: EAVE + 12.3, z: (z0 + z1) / 2 });
  // dormers of the mansard along both streets
  if (g.far) return;
  const dormer = g.part((p) => {
    p.mat(M.roof);
    p.box({ w: 1.7, h: 2.1, d: 2.6, z: -1.3, open: 'b' });
    p.prism({ pts: [[-1.0, 0.12], [1.0, 0.12], [1.0, -2.6], [-1.0, -2.6]], y0: 2.1, y1: 2.28 });
    p.mat(M.pale);
    p.box({ w: 1.3, h: 1.7, d: 0.08, y: 0.25, z: 0.04, open: 'k' });
    p.mat({ ...M.glass, aux: p.litAux(0.4) });
    p.quad([-0.48, 0.4, 0.09], [0.48, 0.4, 0.09], [0.48, 1.8, 0.09], [-0.48, 1.8, 0.09]);
  });
  const rows = [[NEVSKY, SEAM_N, 6], [SEAM_A, SEAM_B, 3], [SEAM_B, END, 12]];
  for (const [a, b, n] of rows) {
    const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz), deg = (Math.atan2(-dz, dx) * 180) / Math.PI;
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      g.put(dormer, a[0] + dx * t + (dz / len) * 2.1, EAVE + 0.75, a[1] + dz * t - (dx / len) * 2.1, deg);
    }
  }
}

export function build(k, env) {
  const g = k.geo(env);
  const M = materials(k);
  cornerHouse(g, k, M);
  otherFronts(g, k, M);
  back(g, k, M);
  return g;
}
