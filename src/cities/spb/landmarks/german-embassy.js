/**
 * The former German Embassy, St Isaac's Square 11 (Peter Behrens, 1911–1913; on the site Ludwig Mies watched over the works).
 * Dossier: docs/style/landmarks.md §4.4 (row `german-embassy`).
 *
 * Three storeys of rough Finnish granite under one flat entablature: to the square a front of 48.6 m with fourteen
 * columns the full height of the house between two corner piers, three doors in the middle under three stone balconies;
 * three plain bays with pilasters lead to the corner, sixteen more follow along Bolshaya Morskaya, the last one a gate.
 * No dormers, no shops, no ornament. The Dioscuri of the attic were thrown down in August 1914: only their block is left.
 *
 * Measured on a picture of 1996 (camera solved on the mapped corners, rms 3 px on 8600), the bays of the side on one of 1912, the
 * colour on slides of 1981 and frames of 2018. The mapped plan bends the square front 2.2 m too late: the bend stands here where
 * the picture has it. The yard, the back walls and what stands on the flat roof are guesses [E].
 *
 * Local frame: +z = out of the colonnade onto the square, +x = right along it (north-west).
 */
import { onRun } from '../../../world/landmark/ext/south-west/common.js';
import { TRANSOM } from '../../../world/landmark/glazing.js';

export const meta = {
  id: 'german-embassy',
  name: 'Бывшее посольство Германии',
  replaces: [-1101399],
  at: { e: -505, n: -722 },
  facing: 52.4,
  ground: 'curb',
  radius: 52,
  height: 18.5,
  midTo: 600, // among houses of its height: a silhouette from here on
  flood: { color: '#FFE2BE', strength: 0.3 },
  glass: { use: 'room', look: [90, 20, 12, 25] },
  studio: { detail: [0, 6, 0, 17, -28, 3] },
};

const RAD = Math.PI / 180, SF = Math.sin(meta.facing * RAD), CF = Math.cos(meta.facing * RAD);
const local = (e, n) => {
  const de = e - meta.at.e, dn = n - meta.at.n;
  return [-de * CF + dn * SF, de * SF + dn * CF];
};
const len = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const cross = (p, u, q, v) => {
  const d = u[0] * v[1] - u[1] * v[0], t = ((q[0] - p[0]) * v[1] - (q[1] - p[1]) * v[0]) / d;
  return [p[0] + u[0] * t, p[1] + u[1] * t];
};

/** B = the far end on Bolshaya Morskaya, C = the street corner, I and O = the bend before the colonnade, E = its far end. */
const B = local(-531.45, -769.69), C = local(-485.24, -748.51), C1 = local(-489.87, -737.67), O = local(-488.23, -739.15), E = local(-517.87, -700.6);
const oe = [E[0] - O[0], E[1] - O[1]];
const I = cross(O, [-oe[1], oe[0]], C, [C1[0] - C[0], C1[1] - C[1]]);
export const STREET = [B, C, I, O, E];
const BACK = [[-518.18, -700.85], [-539.05, -711.57], [-534.48, -717.09], [-547.61, -732.87], [-534.15, -751.31], [-536.05, -752.23], [-534.79, -754.79], [-539.07, -756.89]].map((p) => local(...p));
export const RING = [...STREET, ...BACK];
export const COURT = [[-538.45, -734.92], [-528.87, -724.75], [-526.74, -727.64], [-528.55, -729.16], [-519.57, -740.85], [-518.17, -739.93], [-515.66, -742.76], [-528.65, -748.16]].map((p) => local(...p));

/** Heights above the pavement. */
export const Y = { socle: 0.66, head: 13.78, line: 14.36, soffit: 15.5, corona: 15.78, block: 16.32, roof: 16.78, attic: 17.02, plinth: 17.48, slab: 17.9 };
const F1 = { y: 1.57, h: 2.33 }, F2 = { y: 5.62, h: 3.63 }, F3 = { y: 10.9, h: 2.02 }, W = 1.3;
/** The colonnade: fourteen axes, fifteen bays between the two piers, the doors in the middle three. */
export const PORTICO = { len: len(O, E), pier: 1.72, last: 1.5, step: 3.117, n: 14, deep: 0.72, r: 0.58 };
const FIRST = 4.2;
export const COLUMNS = Array.from({ length: PORTICO.n }, (_, i) => FIRST + i * PORTICO.step);
export const BAYS = Array.from({ length: PORTICO.n + 1 }, (_, i) => (i === 0 ? (PORTICO.pier + FIRST - 0.675) / 2 : i === PORTICO.n ? (COLUMNS[PORTICO.n - 1] + 0.675 + PORTICO.len - PORTICO.last) / 2 : (COLUMNS[i - 1] + COLUMNS[i]) / 2));
const DOORS = [6, 7, 8];
/** The plain fronts: the axes of their windows; the zone of an axis is `zone` wide, pilasters stand between the zones. */
const SIDE_LEN = len(B, C);
export const SIDE = { len: SIDE_LEN, zone: 1.94, axes: [6.95, ...Array.from({ length: 14 }, (_, i) => SIDE_LEN - 2.05 - (13 - i) * 2.95)], door: 6.95, gate: 3.3 };
export const CORNER = { len: len(C, I), zone: 1.75, axes: [2.15, 4.9, 7.57] };

function materials(k) {
  const K = k.KIND, T = k.PATTERN;
  return {
    // 200 + course: rough blocks with open joints, the first thing one sees of this house. 27 courses of 0.48 m to a
    // column, five blocks round it (PastVu photograph of 1996)
    face: k.mat(K.stone, '#95827B', { pattern: T.ashlar, param: 248 }),
    shaft: k.mat(K.stone, '#9A8780', { pattern: T.ashlar, param: 248 }),
    rough: k.mat(K.stone, '#7E6B65', { pattern: T.ashlar, param: 248 }),
    socle: k.mat(K.stone, '#867671', { pattern: T.ashlar, param: 233 }),
    plain: k.mat(K.stone, '#95827B'),
    key: k.mat(K.stone, '#8F7C75'),
    frame: k.mat(K.wood, '#3B3632'),
    iron: k.mat(K.flat, '#232424'),
    door: k.mat(K.wood, '#33261F'),
    dark: k.mat(K.flat, '#2A2523'),
    metal: k.mat(K.roof, '#8D9396', { flood: 0.3 }),
    roof: k.mat(K.roof, '#7F8588', { pattern: T.seams, param: 60, flood: 0.15 }),
    yard: k.mat(K.plaster, '#A8987F'),
    pipe: k.mat(K.flat, '#7D7470'),
    plate: k.mat(K.flat, '#E9E9E4'),
    blue: k.mat(K.flat, '#23406B'),
  };
}

/** Windows, sills and keystones of one axis on the wall plane; origin at the foot of the wall. */
function axis(g, k, M, ground) {
  const one = (f, rows, lit, sill) => {
    g.mat(M.rough).window({ w: W, h: f.h, y: f.y, reveal: 0.3, frame: 0.1, bars: [2, g.mid ? TRANSOM : rows], frameMat: M.frame, lit, sill: false });
    if (g.near) {
      // the fine bars of the casements
      g.mat(M.frame);
      for (const s of [-1, 1]) g.box({ w: 0.025, h: f.h - 0.1, d: 0.03, x: s * W * 0.25, y: f.y + 0.05, z: -0.24, open: 'k' });
      for (let i = 0; i < rows; i++) g.box({ w: W - 0.1, h: 0.025, d: 0.03, y: f.y + (f.h * (i + 0.5)) / rows, z: -0.24, open: 'k' });
    }
    g.mat(M.plain).box({ w: sill, h: 0.18, d: 0.18, y: f.y - 0.18, z: 0.09, open: 'k' });
    if (g.near) {
      // the flat arch: a keystone between two rough blocks, and the drop stone under the sill
      const y0 = f.y + f.h, h = f === F3 ? Y.head - y0 : f === F2 ? 0.92 : 0.86;
      g.mat(M.key).extrude({ pts: [[-0.2, y0], [0.2, y0], [0.29, y0 + h], [-0.29, y0 + h]], z0: -0.02, z1: 0.055, back: false });
      for (const s of [-1, 1]) g.mat(M.rough).box({ w: 0.5, h: h - 0.03, d: 0.045, x: s * 0.56, y: y0, z: 0.0225, open: 'k' });
      if (f !== F1) g.mat(M.key).box({ w: 0.86, h: 0.24, d: 0.05, y: f.y - 0.42, z: 0.025, open: 'k' });
    }
  };
  if (ground) one(F1, 2, 0.3, 1.6);
  one(F2, 3, 0.35, 1.62);
  one(F3, 2, 0.35, 1.62);
  if (ground && g.near) {
    g.mat(M.iron);
    for (let i = 0; i <= 8; i++) g.box({ w: 0.03, h: F1.h - 0.02, d: 0.03, x: -W / 2 + 0.05 + (i * (W - 0.1)) / 8, y: F1.y + 0.01, z: -0.06 });
    for (const y of [0.12, 1.16, 2.2]) g.box({ w: W, h: 0.045, d: 0.045, y: F1.y + y, z: -0.06 });
  }
}

const holesOf = (x, ground) => [...(ground ? [{ x, y: F1.y, w: W, h: F1.h }] : []), { x, y: F2.y, w: W, h: F2.h }, { x, y: F3.y, w: W, h: F3.h }];

/** A plain front in its own frame: piers in the plane of the street, the window zones 0.2 m behind it. */
function plainFront(g, k, M, spec, end) {
  const back = 0.2, h0 = Y.socle, h1 = Y.head, z2 = spec.zone / 2;
  const edges = [0, ...spec.axes.flatMap((x) => [x - z2, x + z2]), spec.len];
  g.mat(M.face);
  for (let i = 0; i < edges.length; i += 2) {
    const a = edges[i], b = edges[i + 1];
    if (end && i === 0) gateWall(g, k, M, spec, b);
    else g.box({ w: b - a, h: h1 - h0, d: back, x: (a + b) / 2, y: h0, z: -back / 2, open: 'ktb' });
    g.mat(M.plain);
    // the flat capital
    if (!(end && i === 0)) g.box({ w: b - a + (i === 0 ? 0.07 : i === edges.length - 2 ? 0.07 : 0.14), h: 0.27, d: back + 0.07, x: (a + b) / 2 + (i === 0 ? 0.035 : i === edges.length - 2 ? -0.035 : 0), y: h1 - 0.33, z: (0.07 - back) / 2, open: 'k' });
    g.mat(M.face);
  }
  const part = g.part((p) => axis(p, k, M, true)), noGround = end ? g.part((p) => axis(p, k, M, false)) : null;
  for (const x of spec.axes) {
    const door = end && x === spec.door;
    g.mat(M.rough);
    if (g.near) g.wallOpenings({ x0: x - z2 - 0.02, y0: h0 - 0.02, w: spec.zone + 0.04, h: h1 - h0 + 0.02, holes: [...holesOf(x, !door), ...(door ? [{ x, y: h0, w: 1.15, h: 2.5 }, { x, y: 3.35, w: 1.0, h: 0.62 }] : [])], z: -back });
    else g.quad([x - z2, h0, -back], [x + z2, h0, -back], [x + z2, h1, -back], [x - z2, h1, -back]);
    g.mat(M.rough).box({ w: spec.zone + 0.04, h: 0.05, d: back, x, y: h1 - 0.05, z: -back / 2, open: 'ktlr' });
    g.put(door ? noGround : part, x, 0, -back);
    if (door) g.with(() => {
      g.at(x, 0, -back).mat(M.rough);
      if (g.near) g.door({ w: 1.15, h: 2.5, y: h0, reveal: 0.35, mat: M.door, frameMat: M.door });
      else g.mat(M.door).box({ w: 1.15, h: 2.5, d: 0.03, y: h0, z: 0.015, open: 'k' });
      g.mat(M.rough).window({ w: 1.0, h: 0.62, y: 3.35, reveal: 0.3, bars: [2, 1], frameMat: M.frame, sill: false });
    });
  }
}

/** The end of the front on Bolshaya Morskaya: a gate, over it three narrow windows close together on each floor. */
function gateWall(g, k, M, spec, w) {
  const x = spec.gate, slits = [-0.72, 0, 0.72], f2 = { y: 6.1, h: 3.0 }, f3 = { y: 11.0, h: 1.8 };
  const holes = [{ x, y: Y.socle, w: 2.5, h: 3.5 }, ...slits.flatMap((s) => [{ x: x + s, y: f2.y, w: 0.46, h: f2.h }, { x: x + s, y: f3.y, w: 0.46, h: f3.h }])];
  g.mat(M.face);
  if (g.near) g.wallOpenings({ x0: 0, y0: Y.socle, w, h: Y.head - Y.socle, holes, z: 0 });
  else g.quad([0, Y.socle, 0], [w, Y.socle, 0], [w, Y.head, 0], [0, Y.head, 0]);
  g.box({ w: 0.2, h: Y.head - Y.socle, d: 0.2, x: w - 0.1, y: Y.socle, z: -0.1, open: 'fkltb' });
  for (const s of slits) for (const f of [f2, f3]) g.with(() => g.at(x + s, f.y, 0).mat(M.face).window({ w: 0.46, h: f.h, reveal: 0.4, bars: [1, 3], frameMat: M.frame, sill: false, lit: 0.3 }));
  if (g.near) g.with(() => g.at(x, 0, 0).mat(M.face).door({ w: 2.5, h: 3.5, y: Y.socle, reveal: 0.6, mat: M.door, frameMat: M.door }));
  else g.mat(M.door).box({ w: 2.5, h: 3.5, d: 0.03, x, y: Y.socle, z: 0.015, open: 'k' });
  g.mat(M.plain).box({ w: 2.9, h: 0.16, d: 0.14, x, y: f2.y - 0.16, z: 0.07, open: 'k' });
  g.box({ w: 2.9, h: 0.16, d: 0.14, x, y: f3.y - 0.16, z: 0.07, open: 'k' });
}

/** A column of rough courses (drawn by the material) standing on the socle without a base; origin on its axis. */
function column(g, M) {
  const h0 = Y.socle, h1 = Y.head - 0.32, R = PORTICO.r, r = (t) => R * (1 - 0.1 * t ** 1.4);
  const rows = (g.near ? [0, 0.25, 0.5, 0.75, 1] : [0, 0.5, 1]).map((t) => [r(t), h0 + t * (h1 - h0)]);
  g.push();
  g.mat(M.shaft);
  g.lathe({ profile: rows, segments: g.seg(32, 10, 5), crease: 40 });
  g.lathe({ profile: [[r(1) - 0.01, h1], [r(1) + 0.03, h1 + 0.03], [r(1) + 0.12, h1 + 0.13], [r(1) + 0.13, h1 + 0.15]], segments: g.seg(32, 8, 5) });
  g.mat(M.plain).box({ w: 1.35, h: 0.17, d: 1.35, y: Y.head - 0.17, z: 0, open: 't' });
  g.pop();
}

function portico(g, k, M) {
  const { len: L, deep, pier, last } = PORTICO, z = -deep, h0 = Y.socle, h1 = Y.head;
  // the wall behind the columns
  const cut = [pier, ...COLUMNS, L - last];
  const part = g.part((p) => axis(p, k, M, true)), upper = g.part((p) => axis(p, k, M, false));
  BAYS.forEach((x, i) => {
    const a = cut[i], b = cut[i + 1], door = DOORS.includes(i);
    g.mat(M.rough).ao(0.7); // little sky between the columns
    if (g.near) g.wallOpenings({ x0: a, y0: h0, w: b - a, h: h1 - h0, holes: [...holesOf(x, !door), ...(door ? [{ x, y: h0, w: 1.8, h: 3.75 }] : [])], z });
    else g.quad([a, h0, z], [b, h0, z], [b, h1, z], [a, h1, z]);
    g.ao(1);
    g.put(door ? upper : part, x, 0, z);
    if (door) g.with(() => doorway(g.at(x, 0, z), k, M));
  });
  const col = g.part((p) => column(p, M));
  // turned by quarters, so that neighbours do not show the same stones
  COLUMNS.forEach((x, i) => g.put(col, x, 0, -0.07 - PORTICO.r, 90 * ((i * 3) % 4)));
  // the two piers of rough blocks and the ceiling
  g.mat(M.face);
  for (const [x, w, open] of [[pier / 2, pier, 'kltb'], [L - last / 2, last, 'krtb']]) {
    g.box({ w, h: h1 - h0, d: deep, x, y: h0, z: z / 2, open });
    if (g.near) blocks(g, M, x, w, h0, h1);
  }
  g.mat(M.plain).quad([pier, h1, z], [L - last, h1, z], [L - last, h1, 0], [pier, h1, 0]);
}

/** Split faces of the corner blocks: long and short stones standing proud of the pier. */
function blocks(g, M, x, w, h0, h1) {
  const n = Math.round((h1 - h0) / 0.355), c = (h1 - h0) / n;
  g.push().mat(M.plain);
  for (let i = 0; i < n; i++) {
    const cut = (i % 2 ? 0.42 : 0.6) * w, p = 0.022 + ((i * 5) % 4) * 0.008, q = 0.022 + ((i * 3) % 4) * 0.008;
    g.ao(0.84 + (((i * 7) % 5) / 4) * 0.16);
    g.box({ w: cut - 0.02, h: c - 0.02, d: p, x: x - w / 2 + cut / 2, y: h0 + i * c + 0.01, z: p / 2, open: 'k' });
    g.ao(0.84 + (((i * 4 + 2) % 5) / 4) * 0.16);
    g.box({ w: w - cut - 0.02, h: c - 0.02, d: q, x: x + cut / 2, y: h0 + i * c + 0.01, z: q / 2, open: 'k' });
  }
  g.pop();
}

/** One of the three doors: a deep dark recess with a two-leaf door, the balcony box above it. */
function doorway(g, k, M) {
  const h = 3.75, w = 1.8;
  if (g.near) {
    g.mat(M.face).door({ w, h, y: Y.socle, reveal: 0.95, mat: M.door, frameMat: M.door, transom: 0.85, lit: 0.8 });
  } else g.mat(M.dark).box({ w, h, d: 0.04, y: Y.socle, z: 0.02, open: 'k' });
  // the balcony: a stone box between the columns with slots in its face
  const W2 = 1.9, d = PORTICO.deep + 0.36, y0 = 4.55, y1 = 5.62;
  g.mat(M.plain).box({ w: W2, h: 0.2, d, y: y0, z: d / 2, open: 'k' });
  const slots = g.near ? [-0.42, -0.14, 0.14, 0.42].map((x) => ({ x, y: y0 + 0.36, w: 0.12, h: 0.5 })) : [];
  g.wallOpenings({ x0: -W2 / 2, y0: y0 + 0.2, w: W2, h: y1 - y0 - 0.2, holes: slots, depth: 0.14, z: d - 0.02 });
  for (const s of [-1, 1]) g.box({ w: 0.14, h: y1 - y0 - 0.2, d: d - 0.02, x: s * (W2 / 2 - 0.07), y: y0 + 0.2, z: (d - 0.02) / 2, open: 'kbf' });
  g.box({ w: W2 + 0.04, h: 0.09, d: 0.2, y: y1 - 0.04, z: d - 0.1 });
  if (!g.far) g.mat(M.dark).quad([-W2 / 2 + 0.1, y0 + 0.2, d - 0.17], [W2 / 2 - 0.1, y0 + 0.2, d - 0.17], [W2 / 2 - 0.1, y1, d - 0.17], [-W2 / 2 + 0.1, y1, d - 0.17]);
}

/** The socle along the street; before the doors it opens for three steps between blocks. */
function socle(g, M) {
  const out = 0.09, h = Y.socle;
  g.mat(M.socle);
  const strip = (a, b, d = out) => g.box({ w: b - a, h: h + 0.3, d: d + 0.24, x: (a + b) / 2, y: -0.3, z: (d - 0.24) / 2, open: 'kb' });
  onRun(g, B, C, (l) => {
    strip(0, SIDE.gate - 1.25);
    strip(SIDE.gate + 1.25, SIDE.door - 0.58);
    strip(SIDE.door + 0.58, l + out);
    g.mat(M.dark);
    for (const x of SIDE.axes) if (x !== SIDE.door) g.box({ w: 0.75, h: 0.24, d: 0.012, x, y: 0.05, z: out + 0.006, open: 'k' });
    // the sills of the gate and of the door: low granite ramps
    g.mat(M.socle).box({ w: 2.5, h: 0.4, d: 0.75, x: SIDE.gate, y: -0.3, z: -0.29, open: 'kb' });
    g.box({ w: 1.16, h: 0.65, d: 0.6, x: SIDE.door, y: -0.3, z: -0.2, open: 'kb' });
  });
  g.mat(M.socle);
  onRun(g, C, I, (l) => strip(-out, l));
  onRun(g, I, O, (l) => strip(0, l + out));
  onRun(g, O, E, (l) => {
    const x0 = COLUMNS[5], x1 = COLUMNS[8];
    strip(-out, x0 - 0.62);
    strip(x1 + 0.62, l);
    // the top of the socle under the columns
    g.box({ w: l - 1, h: 0.4, d: PORTICO.deep + 0.02, x: l / 2, y: h - 0.4, z: -PORTICO.deep / 2 + 0.01, open: 'kblr' });
    for (const i of DOORS) g.box({ w: 1.9, h: 0.4, d: 1.2, x: BAYS[i], y: h - 0.4, z: -PORTICO.deep - 0.55, open: 'kblrf' });
    for (let i = 5; i <= 8; i++) g.box({ w: 1.24, h: h + 0.3, d: 0.86, x: COLUMNS[i], y: -0.3, z: 0.42, open: 'kb' });
    for (let i = 5; i < 8; i++) for (let s = 0; s < 3; s++) g.box({ w: PORTICO.step - 1.24, h: (h * (s + 1)) / 4 + 0.3, d: 0.3, x: BAYS[i + 1], y: -0.3, z: 0.75 - s * 0.29, open: 'kb' });
  });
}

const inset = (d) => {
  const at = (a, b) => { const l = len(a, b); return [[a[0] + ((b[1] - a[1]) / l) * d, a[1] - ((b[0] - a[0]) / l) * d], [b[0] - a[0], b[1] - a[1]]]; };
  const [a, b, c, e] = [at(B, C), at(C, I), at(I, O), at(O, E)], end = BACK[0], up = [end[0] - E[0], end[1] - E[1]];
  return [cross(a[0], a[1], B, [BACK[7][0] - B[0], BACK[7][1] - B[1]]), cross(a[0], a[1], b[0], b[1]), cross(b[0], b[1], c[0], c[1]), cross(c[0], c[1], e[0], e[1]), cross(e[0], e[1], E, up)];
};

/** Wall over the windows, the entablature, the attic, the flat roof. */
function top(g, k, M) {
  g.mat(M.face);
  for (let i = 0; i < 4; i++) {
    const [a, b] = [STREET[i], STREET[i + 1]], y0 = i === 2 ? Y.socle : Y.head;
    onRun(g, a, b, (l) => { g.quad([0, y0, 0], [l, y0, 0], [l, Y.soffit, 0], [0, Y.soffit, 0]); if (i === 2 && g.near) blocks(g, M, l / 2, l, Y.socle, Y.head); });
  }
  g.mat(M.plain);
  if (!g.far) g.sweep({ path: STREET, y: Y.line, profile: [[0, 0], [0.045, 0.01], [0.045, 0.06], [0, 0.07]], caps: false });
  g.sweep({ path: STREET, y: 0, profile: [[0, Y.soffit - 0.02], [0.5, Y.soffit], [0.56, Y.corona], [0.42, Y.corona + 0.03], [0.32, Y.block], [-0.5, Y.block + 0.02]] });
  g.mat(M.metal);
  const foot = inset(0.35);
  for (let i = 0; i < 2; i++) {
    const [a, b] = [foot[i], foot[i + 1]], q = inset(0.6);
    const V = (p, y) => [p[0], y, p[1]];
    g.quad(V(a, Y.block), V(b, Y.block), V(q[i + 1], Y.roof - 0.02), V(q[i], Y.roof - 0.02));
  }
  // the flat roof with the yard cut out of it
  g.mat(M.roof).prism({ pts: [...inset(0.55), ...BACK], holes: [COURT], y0: Y.block - 0.4, y1: Y.roof, top: true, bottom: false, sides: false });
  g.mat(M.yard);
  const wallRing = (pts, y1) => { for (let i = 0; i + 1 < pts.length; i++) onRun(g, pts[i], pts[i + 1], (l) => g.quad([0, -0.2, 0], [l, -0.2, 0], [l, y1, 0], [0, y1, 0])); };
  wallRing([E, ...BACK, B], Y.roof);
  const court = COURT.slice().reverse();
  g.withLod('far', () => {
    const st = (h, w) => ({ h, mat: M.yard, window: { w: 1.2, h: w, sill: (h - w) * 0.42 } });
    g.facade({ path: signed(court) > 0 ? court : COURT, closed: true, y: -0.1, bay: 2.9, storeys: [st(5.2, 2.2), st(5.2, 3.0), st(6.48, 2.0)], trimMat: M.yard });
  });
  // the attic over the colonnade: two low steps, in the middle the block that carried the bronze group
  onRun(g, O, E, (l) => {
    const c = l / 2, box = (w, y0, y1, z, d, m = M.plain) => g.mat(m).box({ w, h: y1 - y0, d, x: c, y: y0, z: z - d / 2, open: 'b' });
    box(l - 0.7, Y.block, Y.block + 0.36, -0.12, 3.2, M.face);
    box(l - 1.3, Y.block + 0.36, Y.attic, -0.34, 3.0, M.face);
    box(10.6, Y.block, Y.plinth, 0.02, 4.4, M.face);
    box(9.9, Y.plinth, Y.slab, -0.45, 3.6, M.face);
    if (g.far) return;
    // a rail for whoever sweeps the snow, two stacks, the flagpole
    g.mat(M.iron);
    for (const [a, b] of [[c - 4.8, c + 4.8]]) {
      g.box({ w: b - a, h: 0.035, d: 0.035, x: c, y: Y.slab + 0.42, z: -0.7 });
      if (g.near) for (let i = 0; i <= 6; i++) g.box({ w: 0.03, h: 0.42, d: 0.03, x: a + ((b - a) * i) / 6, y: Y.slab, z: -0.7, open: 'b' });
    }
    g.mat(M.metal).capsule([7.6, Y.roof - 0.1, -3.4], [7.6, 21.9, -3.4], 0.06, 0.035, { segments: g.seg(8, 5) });
    g.capsule([35, Y.roof - 0.1, -3.4], [35, 22.2, -3.4], 0.06, 0.035, { segments: g.seg(8, 5) });
    for (const [x, w] of [[7.5, 1.5], [15.2, 1.1], [34.8, 1.2], [41.5, 1.6]]) stack(g, M, x, -8.4, w);
  });
  if (g.far) return;
  onRun(g, B, C, (l) => {
    g.mat(M.metal).capsule([l - 21, Y.roof - 0.1, -3], [l - 21, 21.8, -3], 0.055, 0.035, { segments: g.seg(8, 5) });
    for (const [x, w] of [[9, 1.4], [19.5, 1.1], [30, 1.7], [41, 1.2]]) stack(g, M, x, -8.2, w);
  });
}

/** A low plastered chimney behind the attic, out of sight from the square. */
function stack(g, M, x, z, w) {
  g.mat(M.yard).box({ w, h: 1.1, d: 0.7, x, y: Y.roof - 0.05, z, open: 'b' });
  g.mat(M.metal).box({ w: w + 0.16, h: 0.1, d: 0.86, x, y: Y.roof + 1.05, z });
}

const signed = (r) => r.reduce((s, p, i) => { const q = r[(i + 1) % r.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0);

function farFronts(g, k, M) {
  const st = (h, w, sill) => ({ h, mat: M.rough, window: { w: 1.4, h: w, sill } });
  const storeys = [st(5.2, 2.3, 1.57), st(5.0, 3.6, 0.4), st(5.3, 2.0, 0.7)];
  g.facade({ path: [B, C], y: 0, bay: 2.95, segments: { 0: { bays: 16, margin: 1.2 } }, storeys, trimMat: M.plain });
  g.facade({ path: [C, I], y: 0, bay: 2.75, segments: { 0: { bays: 3, margin: 0.8 } }, storeys, trimMat: M.plain });
  onRun(g, O, E, (l) => {
    const z = -PORTICO.deep, h1 = Y.head;
    g.facade({ path: [[PORTICO.pier, z], [l - PORTICO.last, z]], y: 0, bay: 3.1, segments: { 0: { bays: 15, margin: 0 } }, storeys: [st(5.2, 2.6, 1.4), st(5.0, 3.6, 0.4), st(3.58, 2.0, 0.7)], trimMat: M.plain });
    g.mat(M.face);
    for (const x of COLUMNS) g.lathe({ profile: [[PORTICO.r * 1.05, 0.3], [PORTICO.r, h1]], segments: 5, x, z: -0.07 - PORTICO.r });
    for (const x of [PORTICO.pier / 2, l - PORTICO.last / 2]) g.box({ w: PORTICO.pier, h: h1, d: PORTICO.deep, x, y: 0, z: z / 2, open: 'ktb' });
    g.quad([PORTICO.pier, h1, z], [l - PORTICO.last, h1, z], [l - PORTICO.last, h1, 0], [PORTICO.pier, h1, 0]);
    g.mat(M.socle).box({ w: l, h: Y.socle, d: 0.8, x: l / 2, y: 0, z: -0.32, open: 'kb' });
  });
}

export function build(k, env) {
  const g = k.geo(env), M = materials(k);
  if (g.far) farFronts(g, k, M);
  else {
    onRun(g, B, C, () => plainFront(g, k, M, SIDE, true));
    onRun(g, C, I, () => {
      plainFront(g, k, M, CORNER, false);
      if (g.near) {
        g.plaque({ w: 0.95, h: 0.3, x: 0.56, y: 3.32, z: 0.02, mat: M.plate, border: 0.02, textMat: M.blue, textH: 0.1, text: 'Исаакиевская\nплощадь' });
        g.plaque({ w: 0.46, h: 0.36, x: 0.56, y: 3.68, z: 0.02, mat: M.plate, border: 0.02, textMat: M.blue, textH: 0.24, text: '11' });
      }
    });
    onRun(g, O, E, () => portico(g, k, M));
    socle(g, M);
    // the pipe in the bend
    onRun(g, C, I, (l) => g.mat(M.pipe).tube({ path: [[l - 0.16, 15.4, 0.14], [l - 0.16, 0.45, 0.14], [l - 0.16, 0.2, 0.34]], r: 0.075, segments: g.seg(8, 4) }));
  }
  top(g, k, M);
  return g;
}

export function collision(c) {
  c.ring(RING, 0, Y.block);
  c.ring(COURT, 0, Y.roof, { inside: true });
  c.floor(RING, Y.roof, [COURT]);
}
