/**
 * Гостиница «Англетер» (the Shmidt house of the 1840s–1850s, a hotel since 1876; pulled down in 1987 and rebuilt after the old
 * front by 1991), Malaya Morskaya 24 on St Isaac's Square, wall to wall with the Astoria. Dossier: docs/style/landmarks.md §4.4
 * (row `angleterre`).
 *
 * Four storeys on the baked outline: 69.5 m and twenty-five axes to the square, 16.3 m and five axes to Voznesensky, a yard wing
 * behind. Brown rusticated ground floor with wide shop windows in stone-coloured cases, terracotta walls above, straight
 * cornices over the second storey, round heads on the fourth, quoined strips at the corners and on both sides of the two
 * door bays with their iron balconies, a heavy cornice on brackets.
 *
 * Heights were measured on the picture of 1996 from the colonnade of the cathedral (camera solved on the Astoria beside it), the
 * axes on a picture of the whole front of 1990; the colours, the canopy, the awnings and the letters on the roof are of 2018.
 * The place of the Yesenin plaque on the front and the words of the roof letters are guesses [E], so is the yard wing.
 *
 * Local frame: +z = out of the front onto the square, +x = south along it, towards the Astoria.
 */
import { onRun } from '../../../world/landmark/ext/south-west/common.js';
import { upTri } from '../../../world/landmark/ext/nevsky/roof.js';
import { TRANSOM } from '../../../world/landmark/glazing.js';
import { panel } from './hotel-astoria/ornament.js';

/** Days of the year between which the boxes of the balconies are in flower; for the rest only the green stands in them. */
const PLANTED = [135, 288];

export const meta = {
  id: 'angleterre',
  name: 'Гостиница «Англетер»',
  replaces: [49861780],
  at: { e: -384, n: -600 },
  facing: 271,
  ground: 'curb',
  radius: 60,
  height: 21,
  seasons: PLANTED,
  midTo: 500, // among houses of its height: a silhouette from here on
  flood: { color: '#FFDDB0', strength: 0.6 },
  glass: { use: 'room', look: [70, 4, 10, 28] },
  studio: { detail: [-14, 5.5, 14, 16, -20, 4] },
};

const RAD = Math.PI / 180, SF = Math.sin(meta.facing * RAD), CF = Math.cos(meta.facing * RAD);
const local = (e, n) => {
  const de = e - meta.at.e, dn = n - meta.at.n;
  return [-de * CF + dn * SF, de * SF + dn * CF];
};
/** Q = the joint on Voznesensky, P = the corner, N = the joint with the Astoria; then the yard side from N back to Q. */
const Q = local(-383.88, -556.41), P = local(-397.07, -565.98), N = local(-398.3, -635.49);
const YARD = [[-387.75, -631.24], [-382.28, -630.21], [-373.78, -625.87], [-341.13, -602.32], [-313.11, -581.86], [-318.98, -572.75], [-329, -580.3], [-337.86, -586.9], [-383.55, -620.21], [-382.57, -605.83], [-384.59, -606.13], [-383.74, -573.84], [-375.72, -568.02]].map((p) => local(...p));

const len = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const span = (x0, n, step) => Array.from({ length: n }, (_, i) => x0 + i * step);

/** Heights above the pavement. */
export const Y = { socle: 0.75, shop: 0.8, shopTop: 3.78, string: 5.7, belt1: 6.4, belt2: 9.95, belt3: 12.8, frieze: 16.25, corona: 17.0, eave: 17.32, ridge: 20.35 };
/** The square front: axes 1–6, the first door bay, axes 8–20, the second door bay, axes 22–25. */
export const SQUARE = {
  len: len(P, N),
  axes: [...span(1.95, 6, 2.46), 18.3, ...span(22.45, 13, 2.48), 56.15, ...span(59.9, 4, 2.49)],
  doors: [18.3, 56.15],
  shops: [3.2, 8.1, 13.0, 23.7, 28.65, 33.6, 38.55, 46.0, 50.95, 61.15, 66.13],
  entrance: 42.29,
  quoins: [0.5, 16.4, 20.2, 54.25, 58.05, 68.83],
  pipes: [10.6, 26.2, 35.95, 48.5, 64.3],
  signs: [3.2, 8.1],
};
/** The short front to Voznesensky. */
export const SHORT = { len: len(Q, P), axes: span(2.45, 5, 2.87), doors: [], shops: [3.85, 12.4], shopW: 4.2, entrance: null, quoins: [0.5, len(Q, P) - 0.5], pipes: [9.6], signs: [3.85, 12.4] };

const F2 = { w: 1.05, y: 6.66, h: 2.3 }, F3 = { w: 1.05, y: 10.2, h: 1.9 }, F4 = { w: 1.05, y: 13.62, h: 2.03 };
const SHOP = { w: 3.0 }, DOOR = { w: 2.5, y: 0.02, h: 4.75 };

function materials(k) {
  const K = k.KIND, T = k.PATTERN;
  return {
    socle: k.mat(K.stone, '#857A70', { pattern: T.ashlar, param: 60 }),
    low: k.mat(K.plaster, '#8A6247', { pattern: T.rustic, param: 30 }),
    lowPlain: k.mat(K.plaster, '#8F6850'),
    wall: k.mat(K.plaster, '#9E6146', { pattern: T.ashlar, param: 30 }),
    plain: k.mat(K.plaster, '#9E6146'),
    trim: k.mat(K.plaster, '#AE8C68'),
    quoin: k.mat(K.plaster, '#C6A880', { pattern: T.rustic, param: 28 }),
    frame: k.mat(K.wood, '#5A4636'),
    shop: k.mat(K.wood, '#8A6038'),
    iron: k.mat(K.flat, '#1C1E1E'),
    pipe: k.mat(K.plaster, '#B0805F'),
    metal: k.mat(K.roof, '#A3A8AA'),
    roof: k.mat(K.roof, '#9DA3A6', { pattern: T.seams, param: 62, flood: 0.3 }),
    yard: k.mat(K.plaster, '#B49A78'),
    chimney: k.mat(K.brick, '#8E4F3C', { pattern: T.brick, param: 38 }),
    awning: k.mat(K.flat, '#A81A1E'),
    white: k.mat(K.flat, '#EFEDE6', { flood: 1.4 }),
    steel: k.mat(K.flat, '#C9CDCB'),
    flowers: k.mat(K.flat, '#B3222B'),
    leaves: k.mat(K.flat, '#3F5A33'),
  };
}

/** One street front in its own frame. */
function front(g, k, M, spec) {
  const { axes, len: L } = spec, near = g.near;
  const shopW = spec.shopW || SHOP.w, isDoor = (x) => spec.doors.includes(x);
  // ground floor: a strip per opening
  const low = [...spec.shops.map((x) => ({ x, w: shopW, y: Y.shop, h: Y.shopTop - Y.shop })), ...spec.doors.map((x) => ({ x, w: DOOR.w, y: DOOR.y, h: DOOR.h, head: 'round' }))];
  if (spec.entrance) low.push({ x: spec.entrance, w: 2.3, y: 0.02, h: 3.3 });
  low.sort((a, b) => a.x - b.x);
  const strips = (list, y0, y1) => list.forEach((o, i) => {
    const a = i ? (list[i - 1][0].x + o[0].x) / 2 : 0, b = i + 1 < list.length ? (list[i + 1][0].x + o[0].x) / 2 : L;
    g.wallOpenings({ x0: a, y0, w: b - a, h: y1 - y0, holes: o });
  });
  const sheet = (y0, y1) => g.quad([0, y0, 0], [L, y0, 0], [L, y1, 0], [0, y1, 0]);
  g.mat(M.low);
  if (near) strips(low.map((o) => [o]), 0, Y.string);
  else sheet(0, Y.string);
  g.mat(M.lowPlain);
  sheet(Y.string, Y.belt1 + 0.1);
  g.mat(M.wall);
  if (near) {
    strips(axes.map((x) => [{ x, y: F2.y, w: F2.w, h: F2.h }, { x, y: F3.y, w: F3.w, h: F3.h }]), Y.belt1 + 0.1, Y.belt3 + 0.05);
    strips(axes.map((x) => [{ x, y: F4.y, w: F4.w, h: F4.h, head: 'round' }]), Y.belt3 + 0.05, Y.corona);
  } else sheet(Y.belt1 + 0.1, Y.corona);
  // windows
  const win = (f, head) => g.part((p) => {
    p.mat(M.plain).window({ w: f.w, h: f.h, head, reveal: 0.2, frame: 0.075, bars: [2, p.mid ? TRANSOM : 1], frameMat: M.frame, lit: 0.4, sill: { h: 0.08, proj: 0.08 }, trimMat: M.trim, surround: { type: 'band', w: 0.24, proj: 0.05 } });
    if (p.near) p.mat(M.frame).box({ w: f.w, h: 0.09, d: 0.06, y: head === 'round' ? f.h - f.w / 2 - 0.05 : f.h * 0.68, z: -0.14, open: 'klr' });
  });
  const shelf = g.part((p) => {
    p.mat(M.trim).sweep({ path: [[-0.92, 0], [-0.92, 0.02], [0.92, 0.02], [0.92, 0]], y: 9.36, profile: [[0, 0], [0.06, 0.03], [0.16, 0.08], [0.2, 0.12], [0.2, 0.18], [0, 0.22]], caps: false });
    if (p.near) panel(p, 0, 9.2, 1.55, 0.18, 0.05);
  });
  const w2 = win(F2), w3 = win(F3), w4 = win(F4, 'round');
  const apron = near ? g.part((p) => { p.mat(M.trim); panel(p, 0, 12.98, 1.53, 0.56, 0.05); panel(p, 0, 13.1, 1.0, 0.3, 0.075); }) : null;
  for (const x of axes) {
    g.put(w2, x, F2.y, 0);
    g.put(w3, x, F3.y, 0);
    g.put(w4, x, F4.y, 0);
    g.put(shelf, x, 0, 0);
    if (apron) g.put(apron, x, 0, 0);
  }
  const shop = g.part((p) => shopWindow(p, k, M, shopW, 'shop')), cafe = g.part((p) => shopWindow(p, k, M, shopW, 'hall'));
  for (const x of spec.shops) g.put(spec.signs.includes(x) ? cafe : shop, x, 0, 0);
  for (const x of spec.doors) g.with(() => doorBay(g.at(x, 0, 0), k, M));
  if (spec.entrance) g.with(() => entrance(g.at(spec.entrance, 0, 0), k, M));
  // the quoined strips
  for (const x of spec.quoins) {
    if (!isDoor(x)) for (const [y0, y1] of [[Y.socle, Y.string], [Y.string + 0.1, Y.belt1], [Y.belt1 + 0.2, Y.belt2], [Y.belt2 + 0.2, Y.belt3], [Y.belt3 + 0.15, Y.frieze]]) quoin(g, M, x, y0, y1);
  }
  if (near) for (const x of spec.signs) g.text({ text: 'СЧАСТЬЕ', h: 0.3, w: 1.9, x, y: 3.98, z: 0.1, font: 'sans', bold: true, mat: M.white });
  // pipes
  g.mat(M.pipe);
  for (const x of spec.pipes) {
    g.tube({ path: [[x, 17.1, 0.62], [x, 16.75, 0.6], [x, 16.1, 0.17], [x, 6.8, 0.17], [x, 6.55, 0.27], [x, 6.1, 0.17], [x, 0.4, 0.17], [x, 0.18, 0.38]], r: 0.085, segments: g.seg(8, 4) });
    if (near) for (const y of [15.6, 13.4, 11, 8.6, 5, 3, 1]) g.box({ w: 0.23, h: 0.06, d: 0.27, x, y, z: 0.135, open: 'k' });
  }
}

/** A quoined strip 0.58 m wide: blocks with open joints (near), a plain strip with drawn joints beyond. */
function quoin(g, M, x, y0, y1) {
  if (!g.near) {
    g.mat(M.quoin).box({ w: 0.58, h: y1 - y0, d: 0.07, x, y: y0, z: 0.035, open: 'kb' });
    return;
  }
  const n = Math.round((y1 - y0) / 0.29), h = (y1 - y0) / n;
  g.push().mat(M.quoin);
  g.mat({ pattern: 0 });
  g.box({ w: 0.58, h: y1 - y0, d: 0.045, x, y: y0, z: 0.0225, open: 'kb' });
  for (let i = 0; i < n; i++) g.box({ w: 0.58, h: h - 0.045, d: 0.05, x, y: y0 + i * h + 0.02, z: 0.07, open: 'k' });
  g.pop();
}

/** A shop window in its stone-coloured case with a shelf cornice. */
function shopWindow(g, k, M, w, glass) {
  const h = Y.shopTop - Y.shop;
  g.mat(M.lowPlain);
  if (g.mid) {
    g.window({ w, h, y: Y.shop, bars: [Math.round(w / 0.75), 2], frameMat: M.shop, lit: 0.9, glass, sill: false, surround: { type: 'band', w: 0.4 }, trimMat: M.trim });
    g.mat(M.trim).box({ w: w + 1.25, h: 0.3, d: 0.3, y: 4.4, z: 0.15, open: 'k' });
    return;
  }
  g.window({ w, h, y: Y.shop, reveal: 0.3, frame: 0.1, bars: [1, 1], frameMat: M.shop, lit: 0.9, glass, sill: false });
  const n = Math.round(w / 0.75), z = -0.24;
  g.push().mat(M.shop);
  const bar = (x, y, bw, bh, d = 0.06) => g.box({ w: bw, h: bh, d, x, y, z, open: 'k' });
  bar(0, 2.84, w, 0.13, 0.1);
  for (let i = 1; i < n; i++) bar(-w / 2 + (w * i) / n, 2.95, 0.06, Y.shopTop - 2.95);
  for (let i = 1; i < n; i += 1) if (i % 2 === 0 || n < 4) bar(-w / 2 + (w * i) / n, Y.shop, 0.08, 2.05);
  g.mat(M.trim);
  // the case: two posts, the head, the shelf
  for (const s of [-1, 1]) g.box({ w: 0.42, h: 3.6, d: 0.08, x: s * (w / 2 + 0.21), y: 0.75, z: 0.04, open: 'kb' });
  g.box({ w: w + 0.84, h: 0.62, d: 0.08, y: Y.shopTop, z: 0.04, open: 'k' });
  g.box({ w: w + 0.84, h: 0.1, d: 0.12, y: Y.shop - 0.1, z: 0.06, open: 'k' });
  const a = w / 2 + 0.5;
  g.sweep({ path: [[-a, 0], [-a, 0.05], [a, 0.05], [a, 0]], y: 4.38, profile: [[0, 0], [0.07, 0.05], [0.2, 0.12], [0.28, 0.18], [0.28, 0.27], [0, 0.34]], caps: false });
  g.pop();
}

/** A door bay: a tall arched door with a fan, over it an iron balcony with flowers on two consoles. */
function doorBay(g, k, M) {
  const r = DOOR.w / 2, ys = DOOR.y + DOOR.h - r;
  if (g.near) {
    g.mat(M.lowPlain).door({ w: DOOR.w, h: DOOR.h, y: DOOR.y, head: 'round', reveal: 0.35, mat: M.shop, frameMat: M.shop, transom: DOOR.h - 0.35, lit: 0.9, surround: { type: 'band', w: 0.2, proj: 0.06, mat: M.trim } });
    g.push().at(0, 0, -0.29).mat(M.shop);
    for (const x of [-0.62, 0, 0.62]) g.box({ w: x ? 0.07 : 0.12, h: ys, d: 0.06, x, y: 0.02, z: 0, open: 'k' });
    for (const y of [0.35, 1.6, 2.75, ys - 0.07]) g.box({ w: DOOR.w, h: y > 3 ? 0.14 : 0.08, d: 0.07, x: 0, y, z: 0, open: 'k' });
    for (const a of [45, 90, 135]) g.push().at(0, ys, 0).rotZ(a - 90).box({ w: 0.06, h: r - 0.02, d: 0.05, y: 0, z: 0, open: 'k' }).pop();
    g.pop();
  } else g.window({ w: DOOR.w, h: DOOR.h, y: DOOR.y, head: 'round', bars: [4, 4], frameMat: M.shop, lit: 0.9, glass: 'hall', sill: false, trimMat: M.low });
  // the balcony
  const w = 3.3, d = 1.05, y = 6.42;
  g.mat(M.trim).box({ w, h: 0.2, d, y, z: d / 2, open: 'k' });
  for (const s of [-1, 1]) {
    g.push().at(s * 1.25, 0, 0).rotY(-90);
    g.extrude({ pts: [[0, 5.5], [0.16, 5.52], [0.24, 5.8], [0.5, 6.1], [0.9, 6.24], [0.92, 6.42], [0, 6.42]], z0: -0.12, z1: 0.12 });
    g.pop();
  }
  g.push().mat(M.iron);
  const top = y + 1.15, path = [[-w / 2 + 0.04, 0], [-w / 2 + 0.04, d - 0.05], [w / 2 - 0.04, d - 0.05], [w / 2 - 0.04, 0]];
  for (let i = 0; i < 3; i++) onRun(g, path[i], path[i + 1], (l) => {
    for (const yy of [y + 0.26, top - 0.05]) g.box({ w: l, h: 0.045, d: 0.045, x: l / 2, y: yy, z: 0 });
    const n = Math.round(l / (g.near ? 0.13 : 0.6));
    for (let j = 0; j <= n; j++) g.box({ w: 0.022, h: 0.95, d: 0.022, x: (l * j) / n, y: y + 0.2, z: 0, open: 'tb' });
  });
  g.mat(M.leaves).box({ w: w - 0.1, h: 0.26, d: 0.24, y: top - 0.24, z: d + 0.08 });
  if (M.planted) {
    g.mat(M.flowers);
    if (g.near) for (let i = 0; i < 22; i++) g.ball({ r: 0.12, x: -w / 2 + 0.14 + (i * (w - 0.28)) / 21, y: top + 0.03 + ((i * 5) % 3) * 0.05, z: d + 0.03 + ((i * 7) % 4) * 0.045, segments: 5, rings: 3 });
    else g.box({ w: w - 0.1, h: 0.2, d: 0.26, y: top + 0.02, z: d + 0.08, open: 'b' });
  }
  g.pop();
}

/** The entrance of the hotel under its metal canopy with two flags. */
function entrance(g, k, M) {
  if (g.near) {
    g.mat(M.lowPlain).door({ w: 2.3, h: 3.3, y: 0.02, reveal: 0.35, mat: M.shop, frameMat: M.shop, transom: 2.95, lit: 1, surround: { type: 'band', w: 0.35, proj: 0.08, mat: M.trim } });
    g.push().at(0, 0, -0.29).mat(M.shop);
    for (const x of [-0.75, 0, 0.75]) g.box({ w: 0.1, h: 3.3, d: 0.06, x, y: 0.02, open: 'k' });
    g.box({ w: 2.3, h: 0.12, d: 0.07, y: 2.4, open: 'k' });
    g.pop();
  } else g.window({ w: 2.3, h: 3.3, y: 0.02, bars: [3, 3], frameMat: M.shop, lit: 1, glass: 'hall', sill: false });
  g.push().mat(M.steel);
  g.box({ w: 5.4, h: 0.3, d: 2.5, y: 3.75, z: 1.25, open: 'k' });
  g.box({ w: 5.5, h: 0.07, d: 2.6, y: 4.05, z: 1.3, open: 'k' });
  if (g.near) {
    for (const s of [-1, 1]) g.capsule([s * 2.4, 4.1, 2.3], [s * 2.4, 5.45, 0.02], 0.03, 0.03, { segments: 5 });
    g.text({ text: 'ANGLETERRE', h: 0.2, w: 2.6, x: 0, y: 3.8, z: 2.5, bold: true, mat: M.iron });
    // the flags of the city and of the hotel on slanting poles
    for (const [s, m] of [[-1, M.flowers], [1, M.white]]) {
      g.mat(M.steel).capsule([s * 1.1, 4.6, 0.02], [s * 1.1, 6.1, 1.25], 0.025, 0.02, { segments: 5 });
      g.mat(m);
      const a = [s * 1.1, 6.05, 1.2], b = [s * 1.1, 5.2, 0.5], c = [s * 1.1 + 0.12, 4.75, 0.75], d = [s * 1.1 + 0.1, 5.15, 1.35];
      g.quad(a, b, c, d);
      g.quad(d, c, b, a);
    }
  }
  g.pop();
}

/** The awnings over the windows to Voznesensky. */
function awnings(g, M) {
  onRun(g, Q, P, (L) => {
    g.push().mat(M.awning);
    for (const [a, b] of [[0.95, L / 2 - 0.1], [L / 2 + 0.1, L - 0.95]]) {
      const y0 = 3.72, y1 = 2.85, d = 2.1, p = [[a, y0, 0.1], [b, y0, 0.1], [b, y1, d], [a, y1, d]];
      g.quad(p[3], p[2], p[1], p[0]);
      const keep = g.cur[7];
      g.cur[7] = Math.round(keep * 0.5);
      g.quad(p[0], p[1], p[2], p[3]);
      g.cur[7] = keep;
      const v = [[a, y1 - 0.24, d + 0.02], [b, y1 - 0.24, d + 0.02], [b, y1, d + 0.02], [a, y1, d + 0.02]];
      g.quad(...v);
      g.quad(v[3], v[2], v[1], v[0]);
      if (g.near) {
        g.mat(M.white).box({ w: b - a, h: 0.05, d: 0.05, x: (a + b) / 2, y: y1 - 0.02, z: d + 0.03 });
        for (const x of [a + 0.5, b - 0.5]) g.capsule([x, 2.7, 0.1], [x, y1 + 0.03, d - 0.05], 0.025, 0.025, { segments: 4 });
        g.mat(M.awning);
      }
    }
    g.pop();
  });
}

const inward = (a, b, d) => {
  const l = len(a, b);
  return [((b[1] - a[1]) / l) * d, (-(b[0] - a[0]) / l) * d];
};
const cross = (p, u, q, v) => {
  const d = u[0] * v[1] - u[1] * v[0], t = ((q[0] - p[0]) * v[1] - (q[1] - p[1]) * v[0]) / d;
  return [p[0] + u[0] * t, p[1] + u[1] * t];
};
/** The street line moved in by `d`: its end on Voznesensky, the corner, the end on the party wall of the Astoria. */
function rail(d) {
  const i = inward(Q, P, d), j = inward(P, N, d), u = [P[0] - Q[0], P[1] - Q[1]], v = [N[0] - P[0], N[1] - P[1]];
  const a = [Q[0] + i[0], Q[1] + i[1]], b = [P[0] + j[0], P[1] + j[1]];
  return [cross(a, u, Q, [YARD[12][0] - Q[0], YARD[12][1] - Q[1]]), cross(a, u, b, v), cross(b, v, N, [YARD[0][0] - N[0], YARD[0][1] - N[1]])];
}

function roof(g, k, M) {
  const D = 7.0, B = 13.9;
  const skin = (d0, y0, d1, y1) => {
    const a = rail(d0), b = rail(d1);
    let u = 0;
    for (let i = 0; i < 2; i++) {
      const l = len(a[i], a[i + 1]), ux = (a[i + 1][0] - a[i][0]) / l, uz = (a[i + 1][1] - a[i][1]) / l;
      const uv = (p) => [u + (p[0] - a[i][0]) * ux + (p[1] - a[i][1]) * uz, 0], V = (p, y) => [p[0], y, p[1]];
      g.quad(V(a[i], y0), V(a[i + 1], y0), V(b[i + 1], y1), V(b[i], y1), [uv(a[i]), uv(a[i + 1]), uv(b[i + 1]), uv(b[i])]);
      u += l;
    }
  };
  g.mat(M.roof);
  skin(-0.72, Y.eave, D, Y.ridge);
  skin(D, Y.ridge, B, Y.eave + 0.1);
  // the party gable over the neighbour on Voznesensky
  const [e0, e1, e2] = [rail(0)[0], rail(D)[0], rail(B)[0]];
  g.mat(M.yard).face([[YARD[12][0], 0, YARD[12][1]], [e0[0], 0, e0[1]], [e0[0], Y.eave + 0.25, e0[1]], [e1[0], Y.ridge, e1[1]], [e2[0], Y.eave + 0.1, e2[1]], [YARD[12][0], 17.1, YARD[12][1]]], { concave: true });
  // the yard wing: two slopes and a gable
  const eave = 17.1, top = 19.7, S0 = [YARD[1], YARD[2], YARD[3], YARD[4]], S1 = [YARD[8], YARD[7], YARD[6], YARD[5]];
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], R = [mid(YARD[1], YARD[8]), mid(YARD[3], YARD[7]), mid(YARD[4], YARD[5])];
  const V = (p, y) => [p[0], y, p[1]];
  g.mat(M.roof);
  for (const c of [[S0[0], S0[2], S0[3]], [S1[0], S1[1], S1[3]]]) for (let i = 0; i < 2; i++) {
    upTri(g, V(c[i], eave), V(c[i + 1], eave), V(R[i + 1], top));
    upTri(g, V(c[i], eave), V(R[i + 1], top), V(R[i], top));
  }
  upTri(g, V(S0[0], eave), V(S0[1], eave), V(S0[2], eave));
  upTri(g, V(YARD[7], eave), V(YARD[6], eave), V(YARD[5], eave));
  upTri(g, V(YARD[8], eave), V(YARD[0], eave), V(R[0], top));
  upTri(g, V(YARD[0], eave), V(YARD[1], eave), V(R[0], top));
  g.mat(M.yard).face([V(YARD[4], eave), V(YARD[5], eave), V(R[2], top)]);
  // the ceiling under all of it closes the corners the slopes leave open
  g.face([Q, P, N, ...YARD].map((p) => V(p, 17.09)), { concave: true });
  g.mat(M.yard).withLod('far', () => {
    const st = (h) => ({ h, mat: M.yard, window: { w: 1.2, h: h * 0.56, sill: h * 0.24 } });
    g.facade({ path: YARD, y: 0, bay: 3.4, storeys: [st(4.6), st(4.6), st(3.8), st(4.1)], trimMat: M.yard });
  });
  if (g.far) return;
  // brick chimneys, lucarnes, the low railing, the letters
  for (const [x, w, d] of [[5.5, 1.6, 7.6], [13.6, 1.4, 7.4], [28, 1.5, 7.6], [38, 1.2, 7.4], [44.5, 1.8, 7.8], [56, 1.4, 7.5]]) onRun(g, P, N, () => {
    g.mat(M.chimney).box({ w, h: 2.3, d: 0.75, x, y: 19.4, z: -d, open: 'b' });
    g.box({ w: w + 0.18, h: 0.16, d: 0.93, x, y: 21.7, z: -d });
  });
  const slope = (d) => Y.eave + ((d + 0.72) * (Y.ridge - Y.eave)) / (D + 0.72);
  const luc = g.part((p) => {
    p.mat(M.metal).extrude({ pts: [[-0.42, -0.1], [0.42, -0.1], [0.42, 0.25], [0.28, 0.52], [0, 0.62], [-0.28, 0.52], [-0.42, 0.25]], z0: -1.7, z1: 0, back: false });
    p.mat(M.iron).face([[-0.28, 0.02, 0.012], [0.28, 0.02, 0.012], [0.28, 0.24, 0.012], [0, 0.46, 0.012], [-0.28, 0.24, 0.012]]);
  });
  const rail1 = (l, a, b) => {
    g.mat(M.metal);
    const z = 0.35, y = slope(-z) + 0.62;
    g.box({ w: b - a, h: 0.03, d: 0.03, x: (a + b) / 2, y, z });
    if (g.near) for (let i = 0, n = Math.round((b - a) / 1.8); i <= n; i++) g.box({ w: 0.03, h: 0.62, d: 0.03, x: a + ((b - a) * i) / n, y: y - 0.62, z, open: 'b' });
  };
  onRun(g, P, N, (l) => {
    for (const x of [9.4, 17.4, 25.6, 34.2, 44.2, 53, 62]) g.put(luc, x, slope(2.0) - 0.03, -2.0);
    rail1(l, 0.2, l - 0.4);
    for (const [x, w, words] of [[19.3, 8.6, 'ANGLETERRE'], [37.4, 7.4, 'АНГЛЕТЕР']]) {
      g.mat(M.metal);
      for (const t of [0.1, 0.95]) g.box({ w, h: 0.05, d: 0.05, x, y: 18.35 + t, z: -0.6 });
      if (g.near) for (let i = 0; i <= 6; i++) g.box({ w: 0.05, h: 1.65, d: 0.05, x: x - w / 2 + (w * i) / 6, y: 17.75, z: -0.6, open: 'b' });
      g.text({ text: words, h: 1.05, w, x, y: 18.35, z: -0.52, bold: true, spacing: 0.1, mat: M.white });
    }
  });
  onRun(g, Q, P, (l) => rail1(l, 0.2, l - 0.2));
}

/** What runs round both street fronts: socle, belts, the cornice on its brackets. */
function mouldings(g, M) {
  const path = [Q, P, N];
  g.mat(M.trim);
  if (!g.far) {
    g.sweep({ path, y: Y.string, profile: [[0, 0], [0.07, 0.02], [0.07, 0.1], [0, 0.12]], caps: false });
    g.sweep({ path, y: Y.belt1, profile: [[0, 0], [0.07, 0.04], [0.16, 0.08], [0.16, 0.16], [0, 0.22]], caps: false });
    g.sweep({ path, y: Y.belt2, profile: [[0, 0], [0.06, 0.03], [0.13, 0.08], [0.13, 0.16], [0, 0.2]], caps: false });
    g.sweep({ path, y: Y.belt3, profile: [[0, 0], [0.05, 0.03], [0.12, 0.07], [0.12, 0.14], [0, 0.17]], caps: false });
    g.sweep({ path, y: Y.frieze, profile: [[0, 0], [0.06, 0.02], [0.09, 0.1], [0.03, 0.15], [0.03, 0.55], [0.12, 0.62], [0.16, 0.76]] });
  }
  g.sweep({ path, y: Y.corona - 0.02, profile: [[0.1, 0], [0.62, 0], [0.62, 0.16], [0.7, 0.22], [0.74, 0.32]] });
  g.mat(M.metal).sweep({ path, y: Y.eave, profile: [[0.74, -0.03], [0.74, 0.03], [0.5, 0.12]], caps: false });
  if (g.far) return;
  // the brackets under the corona, one every 0.61 m
  g.mat(M.trim);
  const b = g.part((p) => {
    p.box({ w: 0.24, h: 0.2, d: 0.5, y: Y.corona - 0.22, z: 0.3, open: 'kt' });
    if (p.near) {
      p.box({ w: 0.18, h: 0.2, d: 0.22, y: Y.corona - 0.42, z: 0.14, open: 'kt' });
      p.box({ w: 0.26, h: 0.12, d: 0.05, y: 16.52, z: 0.055, open: 'k' });
    }
  });
  for (const [a, c] of [[Q, P], [P, N]]) onRun(g, a, c, (l) => {
    const n = Math.round((l - 0.5) / (g.near ? 0.61 : 1.22));
    for (let i = 0; i <= n; i++) g.put(b, 0.25 + ((l - 0.5) * i) / n, 0, 0);
  });
}

function socle(g, M, spec) {
  // the granite socle between the openings that come down to the pavement
  g.mat(M.socle);
  const gaps = [...spec.doors.map((x) => [x - DOOR.w / 2 - 0.2, x + DOOR.w / 2 + 0.2]), ...(spec.entrance ? [[spec.entrance - 1.5, spec.entrance + 1.5]] : [])].sort((a, b) => a[0] - b[0]);
  let x = 0;
  for (const [a, b] of [...gaps, [spec.len, spec.len]]) {
    g.box({ w: a - x, h: Y.socle, d: 0.1, x: (a + x) / 2, y: 0, z: 0.05, open: 'kb' });
    x = b;
  }
}

function farFronts(g, M) {
  const st = (h, mat, window) => ({ h, mat, window });
  for (const [a, b, bays] of [[Q, P, 5], [P, N, 25]]) g.facade({
    path: [a, b], y: 0, bay: 2.7, segments: { 0: { bays, margin: 0.8 } }, trimMat: M.trim,
    storeys: [st(6.4, M.low, { w: 1.7, h: 3.0, sill: 0.8 }), st(3.55, M.plain, { w: 1.2, h: 2.4, sill: 0.25 }), st(2.85, M.plain, { w: 1.2, h: 2.0, sill: 0.25 }), st(4.2, M.plain, { w: 1.1, h: 2.0, sill: 0.8 })],
  });
}

export function build(k, env) {
  const g = k.geo(env), M = materials(k), day = env && Number.isFinite(env.dayOfYear) ? env.dayOfYear : 180;
  M.planted = day >= PLANTED[0] && day < PLANTED[1];
  if (g.far) farFronts(g, M);
  else for (const [a, b, spec] of [[Q, P, SHORT], [P, N, SQUARE]]) onRun(g, a, b, () => {
    front(g, k, M, spec);
    socle(g, M, spec);
    if (g.near && spec === SQUARE) plaque(g, M, k);
  });
  mouldings(g, M);
  roof(g, k, M);
  if (!g.far) awnings(g, M);
  // the walls go on below the pavement, so that no crack opens where the ground is lower
  g.mat(M.socle);
  [Q, P, N, ...YARD].forEach((a, i, ring) => {
    const b = ring[(i + 1) % ring.length];
    g.quad([a[0], -0.4, a[1]], [b[0], -0.4, b[1]], [b[0], 0.02, b[1]], [a[0], 0.02, a[1]]);
  });
  return g;
}

/** The plaque to Sergei Yesenin, who died in the old hotel on 28 December 1925. */
function plaque(g, M, k) {
  g.plaque({ w: 0.95, h: 0.95, x: 5.65, y: 1.75, z: 0.02, mat: k.M.marble, border: 0.03, textMat: M.iron, textH: 0.07, text: 'В бывшей гостинице\n«Англетер»\n28 декабря 1925 года\nтрагически оборвалась\nжизнь поэта\nСергея Есенина' });
}

export function collision(c) {
  const ring = [Q, P, N, ...YARD];
  c.ring(ring, 0, Y.eave);
  c.floor(ring, 18.2);
  // the balconies and the canopy stop whoever flies along the front, not whoever walks under them
}
