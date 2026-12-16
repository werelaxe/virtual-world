/**
 * Башня Городской думы (G. Ferrari, 1799–1804; the top tier and the metal mast added in the 1830s for the optical
 * telegraph to Warsaw). Dossier: docs/style/landmarks.md §4.3 (row `duma-tower`), the vertical accent of
 * mid-Nevsky. 47 m [S:O].
 *
 * The model replaces only the tower part of the Duma building (OSM part `256711798`, a near-regular pentagon with
 * sides of 6.6 to 7.4 m); the rest of the Duma stays generic.
 *
 * Local frame: origin = the centroid of the pentagon on the pavement, facing 30.5: +z = out of the face that
 * looks onto Nevsky Prospekt (the pentagon's faces look 30.5°, 105°, 176°, 246.5°, 318°).
 *
 * Four diminishing tiers [E for the levels]: a base of two floors as high as the Duma (rusticated ground floor,
 * the entrance with an open granite double staircase on the Nevsky face); a tier with tall arched windows; the
 * clock tier with a round dial ≈ 2 m on each face; an open arcaded belvedere under a low pyramid, and the
 * telegraph mast. Wall `#B3564A`, cornices, pilasters and surrounds white.
 */
import { kitOrder } from '../../../world/landmark/ext/nevsky/common.js';

export const meta = {
  id: 'duma-tower',
  name: 'Башня Городской думы',
  replaces: [256711798],
  at: { e: 770.755, n: -481.391 },
  facing: 30.5,
  ground: 'curb',
  radius: 12,
  height: 47,
  clear: [{ x: 0, z: 6.5, r: 5.5, props: true }],
  flood: { color: '#FFE9CF', strength: 1.0 },
  studio: { detail: [0, 30, 4.4, 14, 20, 8] },
};

const DEG = Math.PI / 180;
/** Circumradius (centre to corner) of each tier; the tiers. */
const TIERS = [
  { r: 6.0, y0: 0, y1: 17.6 },
  { r: 5.1, y0: 17.6, y1: 26.6 },
  { r: 4.4, y0: 26.6, y1: 33.6 },
  { r: 3.5, y0: 33.6, y1: 40.0 },
];
const MAST = { y0: 41.7, top: 47 };

/** Pentagon of circumradius r, kit order, a face normal on +z. */
function pent(r) {
  const pts = [];
  for (let i = 0; i < 5; i++) {
    const a = (36 + 72 * i) * DEG;
    pts.push([r * Math.sin(a), r * Math.cos(a)]);
  }
  return kitOrder(pts);
}

/**
 * Run `fn(len, i)` on each face of the pentagon of circumradius r, in a frame where the face runs from x = 0 to
 * x = len in the plane z = 0 and looks +z; i = 0 is the Nevsky face.
 */
function faces(g, r, fn) {
  const P = pent(r);
  for (let i = 0; i < 5; i++) {
    const a = P[i], b = P[(i + 1) % 5];
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const len = Math.hypot(dx, dz);
    // which face this is: its outward normal (−dz, dx) at angle 0 = Nevsky
    const ang = Math.atan2(-dz, dx); // direction angle; normal = rotate by +90 in plan
    const nx = -dz / len, nz = dx / len;
    const idx = ((Math.round(Math.atan2(nx, nz) / (72 * DEG)) % 5) + 5) % 5;
    g.push().at(a[0], 0, a[1]).rotY(ang / DEG);
    fn(len, idx);
    g.pop();
  }
}

function materials(k) {
  const K = k.KIND;
  return {
    wall: k.mat(K.plaster, '#B3564A'),
    rustic: k.mat(K.plaster, '#A84F44', { pattern: k.PATTERN.rustic, param: 60 }),
    trim: k.mat(K.plaster, '#F0EDE4'),
    granite: k.mat(K.stone, '#A0968D', { pattern: k.PATTERN.ashlar, param: 40 }),
    roof: k.mat(K.roof, '#55606A', { pattern: k.PATTERN.seams, param: 50 }),
    iron: k.mat(K.iron, '#2E3436'),
    gold: k.M.gold,
    glass: k.M.glass,
    dark: k.mat(K.flat, '#2A2522'),
    door: k.mat(K.wood, '#4A3426', { pattern: k.PATTERN.planks, param: 20 }),
  };
}

/** The cornice round a tier: the kit's entablature near, two plain bands further away. */
function cornice(g, M, r, y, h, dentils) {
  if (g.near) {
    g.entablature({ path: pent(r), closed: true, y, h, order: 'tuscan', mat: M.trim, dentils });
    return;
  }
  g.mat(M.trim);
  g.prism({ pts: pent(r + 0.06), y0: y, y1: y + h * 0.55, bottom: false });
  g.prism({ pts: pent(r + h * 0.4), y0: y + h * 0.55, y1: y + h, bottom: !g.far });
}

/**
 * The walls of a tier from y0 to y1: near, each face a panel with the holes `holesOf(len, i)` cut for its
 * windows (their glass sits in the reveals behind the wall plane) and a cap on top; further away a plain prism
 * (the windows lie flat on it there).
 */
function shell(g, r, y0, y1, holesOf, cap = true) {
  if (!g.near) {
    g.prism({ pts: pent(r), y0, y1, bottom: false, top: cap });
    return;
  }
  faces(g, r, (len, i) => g.wallOpenings({ x0: 0, y0, w: len, h: y1 - y0, holes: holesOf(len, i), depth: 0 }));
  if (cap) g.prism({ pts: pent(r), y0: y1 - 0.02, y1, sides: false, bottom: false });
}

/** White corner pilasters on both ends of a face, from y0 to y1. */
function corners(g, len, y0, y1, w = 0.55) {
  for (const x of [w / 2 + 0.05, len - w / 2 - 0.05]) g.box({ w, h: y1 - y0, d: 0.14, x, y: y0, z: 0.07 });
}

function base(g, k, M) {
  const T = TIERS[0];
  g.mat(M.granite);
  g.prism({ pts: pent(T.r + 0.12), y0: 0, y1: 0.6 });
  g.mat(M.rustic);
  shell(g, T.r + 0.04, 0.6, 5.2, (len, i) => [i === 0 ? { x: len / 2, y: 1.6, w: 2.2, h: 3.4, head: 'round' } : { x: len / 2, y: 1.6, w: 1.2, h: 2.4, head: 'round' }], false);
  g.mat(M.wall);
  shell(g, T.r, 5.2, T.y1, (len) => [{ x: len / 2, y: 6.6, w: 1.45, h: 3.1, head: 'round' }, { x: len / 2, y: 11.6, w: 1.35, h: 2.9, head: 'round' }]);
  g.mat(M.trim);
  g.prism({ pts: pent(T.r + 0.12), y0: 5.2, y1: 5.55, bottom: false });
  faces(g, T.r, (len, i) => {
    const mid = len / 2;
    g.mat(M.trim);
    corners(g, len, 5.55, 16.4);
    if (g.near) {
      // rusticated quoins of the ground floor, long and short blocks in turn
      for (let q = 0; q < 8; q++) {
        const bw = q % 2 ? 0.5 : 0.8, y = 0.6 + q * 0.575;
        for (const x of [bw / 2 + 0.04, len - bw / 2 - 0.04]) g.box({ w: bw, h: 0.5, d: 0.08, x, y, z: 0.04 + 0.04 });
      }
    }
    // windows of the two upper floors
    for (const [y, h, w] of [[6.6, 3.1, 1.45], [11.6, 2.9, 1.35]]) {
      g.window({ w, h, x: mid, y, z: 0, head: 'round', bars: [2, 3], glassMat: M.glass, frameMat: M.trim, trimMat: M.trim, surround: 'architrave', sill: true, keystone: true, lit: 0.3 });
    }
    if (i === 0) {
      // the entrance, raised to the landing of the double staircase
      g.door({ w: 2.2, h: 3.4, x: mid, y: 1.6, z: 0.032, head: 'round', mat: M.door, trimMat: M.trim, surround: 'architrave' });
    } else {
      g.window({ w: 1.2, h: 2.4, x: mid, y: 1.6, z: 0.032, head: 'round', bars: [2, 2], glassMat: M.glass, frameMat: M.trim, trimMat: M.trim, surround: false, sill: true, lit: 0.2 });
    }
  });
  cornice(g, M, T.r, 16.4, 1.2, true);
}

/** The open granite double staircase on the Nevsky face: two flights to a landing before the door. */
function staircase(g, M) {
  const ap = TIERS[0].r * Math.cos(36 * DEG); // the face plane
  const rise = 0.16, n = 10, run = 0.3, top = n * rise;
  g.mat(M.granite);
  // the landing
  g.box({ w: 3.2, h: top, d: 1.5, x: 0, y: 0, z: ap + 0.75 });
  for (const s of [-1, 1]) {
    // a flight climbing along the face towards the middle
    g.push().at(s * (1.6 + n * run), 0, ap + 0.75).rotY(s * 90);
    g.stairs({ w: 1.5, n, rise, run });
    g.pop();
    // the granite cheek on the street side of the flight, a hand above the nosings, so the steps show over it
    const xo = s * (1.6 + n * run + 0.2);
    g.extrude({ pts: [[xo, 0], [s * 1.6, 0], [s * 1.6, top + CHEEK], [xo, CHEEK]], z0: ap + 1.5, z1: ap + 1.72 });
  }
  // and before the landing
  g.box({ w: 3.2, h: top + CHEEK, d: 0.22, x: 0, y: 0, z: ap + 1.5, open: 'b' });
  // the iron railing on the cheeks: balusters near, the handrail from mid on
  const zc = ap + 1.61, xo = 1.6 + n * run + 0.2, hr = 0.85;
  g.mat(M.iron);
  if (g.near) {
    for (const s of [-1, 1]) {
      for (let q = 0; q <= 2 * n; q++) {
        const x = xo - 0.1 - q * (xo - 1.7) / (2 * n);
        const y = CHEEK + top * (xo - x) / (xo - 1.6);
        g.box({ w: 0.035, h: hr, d: 0.035, x: s * x, y, z: zc });
      }
    }
    for (let q = 1; q < 16; q++) g.box({ w: 0.035, h: hr, d: 0.035, x: -1.6 + q * 0.2, y: top + CHEEK, z: zc });
  }
  g.tube({ path: [[-xo, CHEEK + hr, zc], [-1.6, top + CHEEK + hr, zc], [1.6, top + CHEEK + hr, zc], [xo, CHEEK + hr, zc]], r: 0.035, segments: g.seg(6, 4, 3) });
}
/** Height of the stair cheeks above the nosings. */
const CHEEK = 0.3;

function arches(g, k, M) {
  const T = TIERS[1];
  g.mat(M.wall);
  shell(g, T.r, T.y0, T.y1, (len) => [{ x: len / 2, y: 19.4, w: 1.9, h: 4.6, head: 'round' }]);
  g.mat(M.trim);
  g.prism({ pts: pent(T.r + 0.08), y0: T.y0, y1: T.y0 + 0.7, bottom: false });
  faces(g, T.r, (len) => {
    g.mat(M.trim);
    corners(g, len, T.y0 + 0.7, 25.6, 0.5);
    g.window({ w: 1.9, h: 4.6, x: len / 2, y: 19.4, z: 0, head: 'round', bars: [2, 4], glassMat: M.glass, frameMat: M.trim, trimMat: M.trim, surround: 'band', sill: true, keystone: true, lit: 0.15 });
  });
  cornice(g, M, T.r, 25.6, 1.0, true);
}

function clocks(g, k, M) {
  const T = TIERS[2];
  g.mat(M.wall);
  g.prism({ pts: pent(T.r), y0: T.y0, y1: T.y1, bottom: false });
  g.mat(M.trim);
  g.prism({ pts: pent(T.r + 0.08), y0: T.y0, y1: T.y0 + 0.6, bottom: false });
  faces(g, T.r, (len, i) => {
    g.mat(M.trim);
    corners(g, len, T.y0 + 0.6, 32.7, 0.45);
    g.clock({ r: 0.95, x: len / 2, y: 30.1, z: 0.02, face: '#F2EEDF', ink: '#1C1C1C', numerals: 'roman', rimMat: M.trim, offset: i });
  });
  cornice(g, M, T.r, 32.7, 0.9, true);
}

function belvedere(g, k, M) {
  const T = TIERS[3];
  const t = 0.4;
  // the floor of the belvedere (the top of the clock tier shows through the arches)
  g.mat(M.wall);
  faces(g, T.r, (len) => {
    const holes = [{ x: len / 2, y: T.y0 + 0.5, w: 1.9, h: 3.4, head: 'round' }];
    g.mat(M.wall);
    g.wallOpenings({ x0: 0, y0: T.y0, w: len, h: 5.4, holes, depth: t, z: 0 });
    g.mat(M.trim);
    corners(g, len, T.y0, T.y0 + 5.4, 0.4);
    g.arch({ w: 1.9, rise: 0.95, thick: 0.18, depth: 0.06, x: len / 2, y: T.y0 + 0.5 + 3.4 - 0.95, z: 0.03 });
  });
  // the inner faces of the arcade
  const ri = T.r - t / Math.cos(36 * DEG);
  faces(g, ri, (len) => {
    g.push().at(len, 0, 0).rotY(180);
    const holes = [{ x: len / 2, y: T.y0 + 0.5, w: 1.9, h: 3.4, head: 'round' }];
    g.mat(M.wall);
    g.wallOpenings({ x0: 0, y0: T.y0, w: len, h: 5.4, holes, depth: 0, z: 0 });
    g.pop();
  });
  cornice(g, M, T.r, T.y0 + 5.4, 0.8, true);
  // ceiling of the belvedere
  g.mat(M.trim);
  g.prism({ pts: pent(ri), y0: T.y0 + 5.35, y1: T.y0 + 5.4, top: false });
  // the low pyramid and the telegraph mast
  g.mat(M.roof);
  const top = T.y0 + 6.2;
  const P = pent(T.r + 0.25);
  for (let i = 0; i < 5; i++) {
    const a = P[i], b = P[(i + 1) % 5];
    g.face([[a[0], top, a[1]], [b[0], top, b[1]], [0, MAST.y0, 0]]);
  }
  g.mat(M.iron);
  g.cyl({ r: 0.16, r2: 0.09, h: MAST.top - MAST.y0 - 0.25, y: MAST.y0 - 0.2, segments: g.seg(8, 5, 3) });
  if (!g.far) {
    // the iron collars of the old telegraph mast (its signal arms are long gone: a symmetric crossarm here read
    // as a cross from the street)
    for (const [y, r] of [[MAST.y0 + 0.5, 0.26], [44.2, 0.2], [45.6, 0.17]]) {
      g.torus({ R: r, r: 0.05, y, segments: g.seg(12, 8, 6), tube: 4 });
    }
  }
  g.mat(M.gold);
  g.ball({ r: 0.22, y: MAST.top - 0.22, segments: g.seg(10, 6, 4) });
}

export function build(k, env) {
  const g = k.geo(env);
  const M = materials(k);
  base(g, k, M);
  if (!g.far) staircase(g, M);
  arches(g, k, M);
  clocks(g, k, M);
  belvedere(g, k, M);
  return g;
}

export function collision(c) {
  const ap = TIERS[0].r * Math.cos(36 * DEG);
  c.ring(pent(TIERS[0].r + 0.12), 0, TIERS[0].y1);
  for (let i = 1; i < TIERS.length; i++) c.ring(pent(TIERS[i].r), TIERS[i].y0, TIERS[i].y1);
  c.floor(pent(TIERS[0].r), TIERS[0].y1);
  c.box({ x: 0, z: ap + 0.75, w: 3.2, d: 1.5, y0: 0, y1: 1.6 });
  // the two flights, one slab per step
  for (const s of [-1, 1]) {
    for (let k = 0; k < 10; k++) c.box({ x: s * (1.6 + 3.0 - (k + 0.5) * 0.3), z: ap + 0.75, w: 0.3, d: 1.5, y0: 0, y1: (k + 1) * 0.16 });
  }
}
