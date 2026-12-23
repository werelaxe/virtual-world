/**
 * Александринский театр (Carlo Rossi, Empire, opened 1832), the theatre behind the Catherine garden on Nevsky.
 * Dossier: docs/style/landmarks.md §4.3 (P1).
 *
 * The OSM outline (`28893849`, 76.9 x 42.7 m, h 20.9) is the main block with a shallow projection 32.2 m long
 * in the middle of each side. The model follows it [M]. The main front (facing 13° across the garden to Nevsky) is
 * measured on a photograph taken with a shift lens (`chariots/layout.js` tells how): a smooth rusticated ground floor
 * 5.95 m high on a course of limestone, with five plain doors under lions' masks and poster cases between them; over it
 * a **loggia of six Corinthian columns** 27.5 m wide and 5.5 m deep, its back wall with arched windows, pilasters and a
 * frieze of garlands; at each side of it a flat section with **a statue in a niche** and three theatre masks in garlands
 * under the entablature; a cornice on modillions; over the loggia a low gable with a flat middle, on it a wreath with a
 * lyre between two flying Glories, and behind it, on a plinth, **Apollo's chariot** (S. Pimenov). The block of the
 * auditorium rises over the group with a cornice on consoles and a balustrade, 34 m above the pavement. The sides have
 * eight-column loggias [K]; their upper storeys are estimates [E]. Wall `#ECD27C`, columns, trim and statues white.
 *
 * The sculpture is baked and stands in a model of its own, `alexandrinsky-apollo.js`.
 *
 * Local frame: origin = the middle of the main block on the pavement, facing 13.4: +z = out of the main front
 * towards Nevsky, +x = west (towards Sadovaya St), −x = east (towards the Anichkov garden).
 */
import { ALEX_ATTIC, ALEX_NICHE } from './chariots/layout.js';
import { lionMask, theatreMask } from './chariots/ornament.js';

export const meta = {
  id: 'alexandrinsky-theatre',
  name: 'Александринский театр',
  replaces: [28893849],
  at: { e: 1138.11, n: -805.64 },
  facing: 13.4,
  ground: 'curb',
  radius: 46,
  height: 35,
  flood: { color: '#FFE6C4', strength: 0.75 },
  studio: { detail: [0, 17, 36, 34, 25, 8] },
};

/** Half width and half depth of the main block, the side projections [M]. */
const W = 21.33, D = 38.45, P = 28.08, PZ0 = -15.68, PZ1 = 16.52;
/** Heights, measured on the front: the top of the belt over the ground floor, the columns, the entablature. */
const G = 5.95, BELT = 0.7, ENT_Y = 17.6, ENT_H = 2.98, EAVES = ENT_Y + ENT_H; // the sheet on the cornice ends at 20.9, the OSM height
const COL_D = 1.26;
/** Front loggia: half width, how far its wall lies behind the side sections, recess, column axis, pitch of the columns. */
const LOG = { half: 13.76, step: 0.3, recess: 5.5, axis: 0.85, pitch: 4.15 };
/** The loggias of the sides: recess and column axis. */
const SIDE = { recess: 3.4, axis: 0.7 };
/** Twenty-four columns: at the middle level six-sided (the shading rounds them) and without the bases behind the balustrades. */
const slim = (g) => (g.mid ? { segments: 6, base: false } : {});
/** The frieze of masks and garlands under the entablature. */
const FRIEZE = { y: 16.05, h: 1.45 };

/** The whole outline, kit order (left to right seen from outside), from the front left corner. */
const RING = [
  [-W, D], [-LOG.half, D], [-LOG.half, D - LOG.step], [LOG.half, D - LOG.step], [LOG.half, D], [W, D],
  [W, PZ1], [P, PZ1], [P, PZ0], [W, PZ0], [W, -D], [-W, -D], [-W, PZ0], [-P, PZ0], [-P, PZ1], [-W, PZ1],
];

function materials(k) {
  const K = k.KIND;
  return {
    wall: k.mat(K.plaster, '#ECD27C'),
    rustic: k.mat(K.plaster, '#E8CC72', { pattern: k.PATTERN.rustic, param: 54 }),
    trim: k.mat(K.plaster, '#F4F1E8'),
    col: k.mat(K.plaster, '#F2EFE6'),
    stucco: k.mat(K.stone, '#EEEBE3'),
    ceiling: k.mat(K.plaster, '#E9E3D0', { pattern: k.PATTERN.coffers, param: 12 }),
    floor: k.mat(K.stone, '#9A958F', { pattern: k.PATTERN.ashlar, param: 60 }),
    lime: k.mat(K.stone, '#B4AA9A', { pattern: k.PATTERN.ashlar, param: 62 }),
    granite: k.mat(K.stone, '#8E8780', { pattern: k.PATTERN.ashlar, param: 45 }),
    roof: k.mat(K.roof, '#5F6B66', { pattern: k.PATTERN.seams, param: 55 }),
    sheet: k.mat(K.roof, '#3C413F'),
    door: k.mat(K.wood, '#8A5A2C', { pattern: k.PATTERN.planks, param: 14 }),
    case: k.mat(K.wood, '#7A4A24'),
    paper: k.mat(K.flat, '#E9E6DC'),
    void: k.mat(K.flat, '#1C1A18'),
    hollow: k.mat(K.stone, '#7D766B'), // eyes and mouth of a stucco mask: shaded plaster, black would stare from across the square
  };
}

/** Run `fn` in the frame of a wall from `a` to `b` (plan points, kit order): x along it, z out of it. */
function onWall(g, a, b, fn) {
  const dx = b[0] - a[0], dz = b[1] - a[1];
  g.push().at(a[0], 0, a[1]).rotY((Math.atan2(-dz, dx) * 180) / Math.PI);
  fn(Math.hypot(dx, dz));
  g.pop();
}

/** Upper storeys of a plain stretch of wall (sides, back, returns): two rows of windows. */
function upperWall(g, M, path, bay = 4.3) {
  g.mat(M.wall);
  g.facade({
    path,
    y: G,
    bay,
    margin: 0.6,
    storeys: [
      { h: 6.2, mat: M.wall, window: { w: 1.75, h: 3.5, sill: 1.1, surround: 'architrave', pediment: 'triangle', bars: [2, 3], lit: 0.35 } },
      { h: ENT_Y - G - 6.2, mat: M.wall, window: { w: 1.6, h: 2.2, sill: 1.0, surround: 'band', bars: [2, 2], lit: 0.3 } },
    ],
    trimMat: M.trim,
  });
}

/**
 * A loggia of the sides in the frame of its wall (wall plane z = 0 from x = 0 to `len`, facing +z): solid end piers, the
 * opening from `e0` to `e1` with a recessed wall of doors and windows, its floor and coffered ceiling, and a row of `n`
 * Corinthian columns on the outer plane.
 */
function loggia(g, k, M, len, e0, e1, n) {
  const r = SIDE.recess, top = ENT_Y;
  g.mat(M.wall);
  for (const [x0, x1] of [[0, e0], [e1, len]]) g.quad([x0, G, 0], [x1, G, 0], [x1, top, 0], [x0, top, 0]);
  g.quad([e0, G, 0], [e0, G, -r], [e0, top, -r], [e0, top, 0]);
  g.quad([e1, G, -r], [e1, G, 0], [e1, top, 0], [e1, top, -r]);
  // the recessed wall: tall arched doors onto the loggia, small windows above
  g.facade({
    path: [[e0, -r], [e1, -r]],
    y: G,
    bay: (e1 - e0) / Math.max(1, n - 1),
    margin: (e1 - e0) / Math.max(1, n - 1) / 2 - 0.01,
    segments: { 0: { bays: n - 1 } },
    storeys: [
      { h: 6.4, mat: M.wall, window: { w: 1.9, h: 4.4, sill: 0.15, head: 'round', surround: 'band', keystone: true, bars: [2, 4], lit: 0.45 } },
      { h: top - G - 6.4, mat: M.wall, window: { w: 1.7, h: 2.2, sill: 1.0, surround: 'band', bars: [2, 2], lit: 0.35 } },
    ],
    trimMat: M.trim,
  });
  g.mat(M.floor);
  g.quad([e0, G + 0.02, 0], [e1, G + 0.02, 0], [e1, G + 0.02, -r], [e0, G + 0.02, -r]);
  g.mat(M.ceiling);
  g.quad([e0, top, -r], [e1, top, -r], [e1, top, 0], [e0, top, 0]);
  const inset = (e1 - e0) / (2 * n);
  g.mat(M.col);
  g.colonnade({ path: [[e0 + inset, -SIDE.axis], [e1 - inset, -SIDE.axis]], n, inset: 0, order: 'corinthian', h: ENT_Y - G - 0.3, d: 1.1, y: G + 0.3, fluted: false, mat: M.col, entablature: false, ...slim(g) });
  g.mat(M.trim);
  g.box({ w: e1 - e0, h: 0.3, d: 1.5, x: (e0 + e1) / 2, y: G, z: -SIDE.axis });
}

/**
 * The frieze of garlands from x = 0 to `len` in `n` cells `h` high (its foot on y = 0, the wall on z = 0): in each a garland
 * bent into a half ring with a theatre mask over it, between candelabra. Mid: plain slabs. Far: nothing.
 */
function maskFrieze(g, M, len, n, h) {
  const c = len / n;
  g.mat(M.trim);
  if (g.far) return;
  g.box({ w: len, h, d: 0.08, x: len / 2, z: 0.04, open: 'k' });
  for (const y of [0, h - 0.1]) g.box({ w: len + 0.1, h: 0.1, d: 0.18, x: len / 2, y, z: 0.09, open: 'k' });
  if (!g.near) {
    g.mat(M.stucco);
    for (let i = 0; i < n; i++) g.ball({ rx: h * 0.26, ry: h * 0.3, rz: 0.16, x: (i + 0.5) * c, y: h * 0.52, z: 0.1, segments: 4, rings: 2 });
    return;
  }
  const cell = g.part((q) => {
    q.mat(M.stucco);
    // the garland: leaves and fruit on a half ring hung from the uprights
    const path = [], radii = [];
    for (let i = 0; i <= 16; i++) {
      const a = Math.PI + (Math.PI * i) / 16, w = Math.sin((Math.PI * i) / 16);
      path.push([Math.cos(a) * c * 0.4, h * 0.82 + Math.sin(a) * h * 0.66, 0.1]);
      radii.push((0.05 + 0.07 * w) * (i % 2 ? 1.18 : 0.9));
    }
    q.tube({ path, radii, segments: 6 });
    for (const s of [-1, 1]) {
      // ends of ribbon beside it, a rosette where it hangs
      q.tube({ path: [[s * c * 0.4, h * 0.82, 0.1], [s * c * 0.45, h * 0.6, 0.09], [s * c * 0.4, h * 0.36, 0.09], [s * c * 0.44, h * 0.14, 0.08]], radii: [0.06, 0.05, 0.045, 0.02], segments: 4 });
      q.ball({ rx: 0.11, ry: 0.11, rz: 0.06, x: s * c * 0.4, y: h * 0.84, z: 0.12, segments: 7, rings: 4 });
    }
    q.push().at(0, h * 0.52, 0.12);
    theatreMask(q, M.hollow, h * 0.52);
    q.pop();
  });
  const candle = g.part((q) => {
    q.mat(M.stucco);
    q.lathe({ profile: [[0.1, 0], [0.1, 0.06], [0.045, 0.14], [0.06, 0.45 * h], [0.035, 0.7 * h], [0.09, 0.8 * h], [0.05, 0.86 * h], [0.02, 0.95 * h]], segments: 6 });
  });
  for (let i = 0; i < n; i++) g.put(cell, (i + 0.5) * c, 0, 0);
  for (let i = 0; i <= n; i++) g.put(candle, Math.min(len - 0.12, Math.max(0.12, i * c)), 0.06, 0.1);
}

/** A lion's mask on the keystone of a door, `h` high. */
function lionKey(g, M, h) {
  g.mat(M.trim);
  g.extrude({ pts: [[-h * 0.33, 0], [h * 0.33, 0], [h * 0.42, h], [-h * 0.42, h]], z0: 0, z1: 0.14 });
  if (!g.near) return;
  g.mat(M.stucco).push().at(0, h * 0.5, 0.12);
  lionMask(g, h * 0.86);
  g.pop();
}

/** The ground floor of the front from `x0` to `x1` with doors (their middles) and poster cases. */
function groundFront(g, M, x0, x1, doors, cases) {
  const dw = 1.68, dh = 3.82, ph = 1.27, len = x1 - x0;
  g.mat(M.rustic);
  g.wallOpenings({ x0, y0: 0, w: len, h: G - BELT, holes: g.far ? [] : doors.map((x) => ({ x, y: 0, w: dw, h: dh })), depth: 0 });
  // the course of limestone between the doors
  g.mat(M.lime);
  const cut = [x0, ...doors.flatMap((x) => [x - dw / 2 - 0.3, x + dw / 2 + 0.3]), x1];
  for (let i = 0; i < cut.length; i += 2) g.box({ w: cut[i + 1] - cut[i], h: ph, d: 0.07, x: (cut[i] + cut[i + 1]) / 2, z: 0.035, open: 'kb' });
  for (const x of doors) {
    if (g.far) continue;
    g.mat(M.rustic);
    g.door({ x, y: 0, w: dw, h: dh, reveal: 0.35, mat: M.door, panels: [1, 3], transom: 1.02, lit: 0.6, surround: { type: 'eared', w: 0.27, proj: 0.07 }, trimMat: M.trim });
    if (g.near) {
      // the wooden lattice of the light over the leaves
      g.mat(M.door);
      const y0 = dh - 1.0, y1 = dh - 0.04, z = -0.3;
      for (const s of [-1, 1]) for (let i = 0; i < 7; i++) {
        const u = -dw / 2 + (i * dw) / 6, v = u + s * 0.55, cx = (t) => Math.max(-dw / 2 + 0.03, Math.min(dw / 2 - 0.03, t));
        g.capsule([x + cx(u), y0, z], [x + cx(v), y1, z], 0.018, 0.018, { segments: 3 });
      }
      g.box({ w: 0.09, h: 1.0, d: 0.06, x, y: y0, z, open: 'k' });
    }
    g.push().at(x, dh + 0.05, 0.02);
    lionKey(g, M, 0.86);
    g.pop();
  }
  if (!g.near) return;
  for (const x of cases) {
    // a glazed case with two posters and a carved top
    g.mat(M.case);
    g.box({ w: 1.42, h: 1.32, d: 0.16, x, y: 1.28, z: 0.1, open: 'k' });
    g.extrude({ pts: [[x - 0.76, 2.6], [x + 0.76, 2.6], [x + 0.7, 2.7], [x + 0.2, 2.76], [x, 2.84], [x - 0.2, 2.76], [x - 0.7, 2.7]], z0: 0.02, z1: 0.24 });
    g.mat(M.paper);
    for (const s of [-1, 1]) g.box({ w: 0.54, h: 0.98, d: 0.02, x: x + s * 0.32, y: 1.46, z: 0.185, open: 'k' });
    for (const s of [-1, 1]) g.text({ text: s < 0 ? 'РЕПЕРТУАР' : 'АФИША', x: x + s * 0.32, y: 2.28, z: 0.2, h: 0.08, w: 0.46, mat: M.void });
  }
}

/** A side section of the front from `x0` to `x1`: the niche of the statue (its middle on `x`), the masks under the entablature. */
function section(g, M, x0, x1, x) {
  const N = ALEX_NICHE;
  g.mat(M.wall);
  g.wallOpenings({ x0, y0: G, w: x1 - x0, h: ENT_Y - G, holes: [{ x, y: N.y, w: N.w, h: N.h, head: 'round' }], depth: 0 });
  g.push().mat(M.trim).niche({ w: N.w, h: N.h, x, y: N.y, z: 0, segments: g.seg(14, 8, 4) });
  g.quad([x - N.w / 2, N.y + 0.01, 0], [x + N.w / 2, N.y + 0.01, 0], [x + N.w / 2, N.y + 0.01, -N.w / 2], [x - N.w / 2, N.y + 0.01, -N.w / 2]);
  if (!g.far) g.box({ w: x1 - x0 + 0.1, h: 0.17, d: 0.14, x: (x0 + x1) / 2, y: N.y - 0.18, z: 0.07, open: 'k' });
  g.pop();
  g.push().at(x0 + 0.12, FRIEZE.y, 0);
  maskFrieze(g, M, x1 - x0 - 0.24, 3, FRIEZE.h);
  g.pop();
}

/** The loggia of the front in the frame of its wall plane (x from the axis, z = 0 the outer face). */
function frontLoggia(g, M) {
  const L = LOG, r = L.recess, h = L.half, yc = ENT_Y + 1.35;
  // the back wall: arched windows under blind arches, square ones over them, pilasters behind the columns, the frieze
  g.push().at(0, 0, -r);
  g.mat(M.wall);
  const bays = [-3, -2, -1, 0, 1, 2, 3].map((i) => i * L.pitch).filter((x) => Math.abs(x) + 0.9 < h);
  const low = { w: 1.46, h: 4.95, y: G + 0.1 }, up = { w: 1.18, h: 1.66, y: 13.55 };
  if (g.far) g.quad([-h, G, 0], [h, G, 0], [h, yc, 0], [-h, yc, 0]);
  else {
    g.wallOpenings({ x0: -h, y0: G, w: 2 * h, h: yc - G, holes: bays.flatMap((x) => [{ x, y: low.y, w: low.w, h: low.h, head: g.near ? 'round' : 'flat' }, { x, y: up.y, w: up.w, h: up.h }]), depth: 0 });
    for (const x of bays) {
      g.mat(M.wall).window({ x, ...low, head: 'round', surround: { type: 'band', w: 0.14 }, sill: false, bars: [2, 5], lit: 0.5, trimMat: M.trim });
      g.mat(M.wall).window({ x, ...up, surround: { type: 'eared', w: 0.27 }, bars: [2, 3], lit: 0.35, trimMat: M.trim });
      g.mat(M.trim).arch({ w: 2.2, rise: 1.1, thick: 0.22, depth: 0.1, x, y: 10.55, z: 0.05 });
      if (g.near) for (const s of [-1, 1]) g.box({ w: 0.42, h: 0.2, d: 0.14, x: x + s * 1.22, y: 10.36, z: 0.07, open: 'k' });
    }
    g.mat(M.trim);
    for (const i of [-2.5, -1.5, -0.5, 0.5, 1.5, 2.5]) g.pilaster({ order: 'corinthian', x: i * L.pitch, y: G, z: 0, h: FRIEZE.y - G, w: 1.15, proj: 0.16, fluted: false, mat: M.trim });
    g.push().at(-h, FRIEZE.y, 0);
    maskFrieze(g, M, 2 * h, 14, FRIEZE.h);
    g.pop();
  }
  g.pop();
  // the ends of the recess with a door and a window, the floor, the ceiling behind the beam
  for (const s of [-1, 1]) {
    g.push().at(s * h, 0, -r / 2).rotY(-s * 90);
    g.mat(M.wall).quad([-r / 2, G, 0], [r / 2, G, 0], [r / 2, yc, 0], [-r / 2, yc, 0]);
    if (g.near) {
      g.mat(M.door).box({ w: 1.3, h: 3.4, d: 0.06, y: G, z: 0.03, open: 'k' });
      g.mat(M.trim);
      for (const e of [-1, 1]) g.box({ w: 0.24, h: 3.6, d: 0.1, x: e * 0.77, y: G, z: 0.05, open: 'k' });
      g.box({ w: 1.95, h: 0.26, d: 0.12, y: G + 3.4, z: 0.06, open: 'k' });
      g.box({ w: 2.3, h: 0.2, d: 0.3, y: G + 3.95, z: 0.15, open: 'k' });
      g.box({ w: 1.7, h: 2.1, d: 0.08, y: up.y - 0.22, z: 0.04, open: 'k' });
      g.mat(M.void).box({ w: 1.16, h: 1.64, d: 0.02, y: up.y, z: 0.09, open: 'k' });
    }
    g.pop();
  }
  g.mat(M.floor).quad([-h, G + 0.02, 0], [h, G + 0.02, 0], [h, G + 0.02, -r], [-h, G + 0.02, -r]);
  g.mat(M.ceiling).quad([-h, yc, -r], [h, yc, -r], [h, yc, -1.6], [-h, yc, -1.6]);
  g.mat(M.trim);
  g.quad([-h, ENT_Y, -1.6], [h, ENT_Y, -1.6], [h, ENT_Y, 0], [-h, ENT_Y, 0]);
  g.quad([h, ENT_Y, -1.6], [-h, ENT_Y, -1.6], [-h, yc, -1.6], [h, yc, -1.6]);
  if (g.near) for (const i of [-2.5, -1.5, -0.5, 0.5, 1.5, 2.5]) g.box({ w: 0.9, h: 0.45, d: r - 1.6, x: i * L.pitch, y: yc - 0.45, z: -(r + 1.6) / 2, open: 'kt' });
  // six columns, two more half sunk into the ends, the balustrade between them
  const at = [-2.5, -1.5, -0.5, 0.5, 1.5, 2.5].map((i) => i * L.pitch), ends = [-h - 0.12, h + 0.12];
  g.mat(M.col);
  for (const x of [...at, ...(g.far ? [] : ends)]) g.column({ order: 'corinthian', x, y: G, z: -L.axis, h: ENT_Y - G, d: COL_D, fluted: false, ...slim(g) });
  if (g.far) return;
  const all = [ends[0], ...at, ends[1]];
  for (let i = 0; i + 1 < all.length; i++) {
    const a = all[i] + COL_D * 0.68, b = all[i + 1] - COL_D * 0.68;
    g.mat(M.wall);
    for (const [x, w] of [[a + 0.14, 0.28], [b - 0.14, 0.28]]) g.box({ w, h: 0.76, d: 0.3, x, y: G, z: -L.axis + 0.1, open: 'b' });
    g.mat(M.trim).balustrade({ path: [[a + 0.28, -L.axis + 0.1], [b - 0.28, -L.axis + 0.1]], y: G, h: 0.86, spacing: 0.25, pedestals: 0, pedestalW: 0.04, thick: 0.24 });
  }
}

/** The low gable over the loggia with its flat middle, the wreath with the lyre, the side blocks, the plinth of the group. */
function gable(g, k, M) {
  const A = ALEX_ATTIC, h = A.half, f = A.flat, z = D - LOG.step - 0.15, c = 0.46, back = A.block.front - 0.1;
  g.push().at(0, 0, z);
  g.mat(M.wall);
  const y0 = EAVES - 0.05, face = [[-h, y0], [h, y0], [h, A.low - c], [f, A.high - c], [f, A.top - c], [-f, A.top - c], [-f, A.high - c], [-h, A.low - c]];
  g.face(face.map(([x, y]) => [x, y, 0]), { concave: true });
  // the cornice along its broken line, dark sheet on top of it, the roof behind
  g.mat(M.trim);
  const prof = g.near ? [[0, 0], [0.08, 0.04], [0.1, 0.13], [0.3, 0.19], [0.34, 0.32], [0.44, 0.37], [0.44, c], [0, c]] : [[0, 0], [0.1, 0.13], [0.44, 0.22], [0.44, c], [0, c]];
  const runs = [[[-h, A.low - c], [-f, A.high - c]], [[-f - 0.1, A.top - c], [f + 0.1, A.top - c]], [[f, A.high - c], [h, A.low - c]]];
  for (const path of runs) g.sweepV({ path, profile: prof, z: 0, caps: true });
  g.mat(M.sheet);
  for (const [[xa, ya], [xb, yb]] of runs) {
    const t = c + 0.03;
    g.quad([xa, ya + t, 0.48], [xb, yb + t, 0.48], [xb, yb + t + 0.12, back + 6], [xa, ya + t + 0.12, back + 6]);
    g.quad([xa, ya + t - 0.08, 0.48], [xb, yb + t - 0.08, 0.48], [xb, yb + t, 0.48], [xa, ya + t, 0.48]);
  }
  g.mat(M.wall);
  for (const s of [-1, 1]) { const q = [[s * (f + 0.1), A.high - 0.1, 0.4], [s * (f + 0.1), A.high - 0.1, -2], [s * (f + 0.1), A.top, -2], [s * (f + 0.1), A.top, 0.4]]; g.face(s > 0 ? q : q.reverse()); }
  g.mat(M.roof);
  g.quad([-h, A.low + 0.05, -0.4], [h, A.low + 0.05, -0.4], [h, A.top - 0.2, back], [-h, A.top - 0.2, back]);
  // the plinth of the group
  const p = A.ped;
  g.mat(M.wall).box({ w: 2 * p.half, h: p.y - A.low, d: p.front - p.back, y: A.low, z: (p.front + p.back) / 2 + 0.15, open: 'b' });
  g.mat(M.sheet).box({ w: 2 * p.half + 0.16, h: 0.06, d: p.front - p.back + 0.16, y: p.y - 0.06, z: (p.front + p.back) / 2 + 0.15, open: 'b' });
  if (!g.far) {
    // the wreath with the lyre of Apollo in the middle
    g.push().mat(M.stucco).at(0, 22.12, 0.02);
    const n = g.near ? 36 : 14, path = [], radii = [];
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; path.push([Math.sin(a) * 0.98, Math.cos(a) * 0.98, 0.13]); radii.push(i % 2 ? 0.2 : 0.15); }
    g.tube({ path, radii, closed: true, segments: g.near ? 7 : 5 });
    lyre(g, 1.34);
    g.pop();
  }
  g.pop();
  // the attics of the side sections, each with a hatch and a railing on its roof
  for (const s of [-1, 1]) {
    const x0 = Math.min(s * h, s * (W - 0.25)), x1 = Math.max(s * h, s * (W - 0.25)), w = x1 - x0, x = (x0 + x1) / 2, d = 6.6, zc = D - 0.25 - d / 2;
    g.mat(M.wall).box({ w, h: 1.62, d, x, y: EAVES - 0.05, z: zc, open: 'b' });
    g.mat(M.trim).sweep({ path: [[x0, zc - d / 2], [x0, zc + d / 2], [x1, zc + d / 2], [x1, zc - d / 2]], y: 22.3, profile: g.near ? [[0, 0], [0.08, 0.04], [0.1, 0.16], [0.28, 0.24], [0.4, 0.42], [0.4, 0.5], [0, 0.5]] : [[0, 0], [0.4, 0.3], [0.4, 0.5], [0, 0.5]], caps: true });
    g.mat(M.wall).box({ w: w + 0.1, h: 0.36, d: d + 0.05, x, y: 22.78, z: zc, open: 'b' });
    g.mat(M.sheet).box({ w: w + 0.26, h: 0.05, d: d + 0.2, x, y: 23.12, z: zc, open: 'b' });
    if (!g.near) continue;
    g.mat(k.mat(k.KIND.roof, '#3D5B3A')).box({ w: 4.0, h: 1.42, d: 3.4, x, y: 23.16, z: zc + 0.6, open: 'b' });
    g.mat(M.void);
    const X = [x - 1.75, x, x + 1.75], ys = [24.6, 24.9, 25.2, 25.48];
    for (const v of X) g.capsule([v, 24.56, zc + 2.1], [v, 25.5, zc + 2.1], 0.022, 0.022, { segments: 4 });
    for (const y of ys.slice(1)) g.capsule([X[0], y, zc + 2.1], [X[2], y, zc + 2.1], 0.018, 0.018, { segments: 4 });
  }
}

/** A lyre in relief round the origin, `h` high, facing +z. */
function lyre(g, h) {
  for (const s of [-1, 1]) g.tube({ path: [[s * 0.1 * h, -0.3 * h, 0.1], [s * 0.3 * h, -0.12 * h, 0.12], [s * 0.2 * h, 0.16 * h, 0.12], [s * 0.3 * h, 0.4 * h, 0.12], [s * 0.4 * h, 0.36 * h, 0.12]], radii: [0.06 * h, 0.06 * h, 0.045 * h, 0.045 * h, 0.03 * h], segments: 6 });
  g.capsule([-0.27 * h, 0.27 * h, 0.13], [0.27 * h, 0.27 * h, 0.13], 0.035 * h, 0.035 * h, { segments: 5 });
  g.ball({ rx: 0.24 * h, ry: 0.15 * h, rz: 0.1, y: -0.3 * h, z: 0.06, segments: 9, rings: 5 });
  if (g.near) for (let i = -2; i <= 2; i++) g.capsule([i * 0.05 * h, -0.22 * h, 0.13], [i * 0.06 * h, 0.27 * h, 0.13], 0.012 * h, 0.012 * h, { segments: 4 });
}

/** The high block over the auditorium and the stage: a rusticated wall with small arched windows, consoles, a balustrade. */
function highBlock(g, M) {
  const B = ALEX_ATTIC.block, z0 = D + B.front, z1 = -30.5, ring = [[-B.half, z0], [B.half, z0], [B.half, z1], [-B.half, z1]], yb = 21.4;
  const up = [B.eaves + 1.1, B.top];
  g.mat(M.rustic);
  if (g.near) {
    // small arched windows under the cornice: a close row on the front, only behind the chariot; wide apart on the sides
    g.facade({ path: ring, closed: true, y: 26.25, bay: 4.1, segments: { 0: { bay: 1.25, margin: 9.2 } }, storeys: [{ h: B.cornice - 26.25, mat: M.rustic, window: { w: 0.78, h: 1.75, sill: 0.5, head: 'round', surround: 'band', bars: [2, 2], lit: 0.12 } }], trimMat: M.trim });
    g.wall({ path: ring, closed: true, y: yb, h: 26.25 - yb, mat: M.rustic });
  } else g.wall({ path: ring, closed: true, y: yb, h: B.cornice - yb, mat: M.rustic });
  const e = g.entablature({ path: ring, closed: true, y: B.cornice, h: B.eaves - B.cornice, proj: 1.15, parts: [0.29, 0.4, 0.31], order: 'corinthian', modillions: true, mat: M.trim, friezeMat: M.wall });
  if (g.near) {
    // the consoles standing on the frieze under the corona
    const bracket = (rich) => g.part((q) => {
      const h = e.friezeH, w = 0.24;
      q.mat(M.stucco);
      if (!rich) { q.box({ w, h: h * 0.7, d: 0.14, z: 0.07, open: 'kbt' }); q.box({ w, h: h * 0.3, d: 0.38, y: h * 0.7, z: 0.19, open: 'kt' }); return; }
      q.push().rotY(-90).extrude({ pts: [[0, 0], [0.1, 0], [0.16, h * 0.35], [0.14, h * 0.62], [0.34, h * 0.8], [0.4, h], [0, h]], z0: -w / 2, z1: w / 2 }).pop();
      q.capsule([-w * 0.42, h * 0.9, 0.36], [w * 0.42, h * 0.9, 0.36], 0.09, 0.09, { segments: 6 });
    });
    const front = bracket(true), side = bracket(false);
    for (let i = 0; i < 4; i++) {
      const a = ring[i], b = ring[(i + 1) % 4];
      onWall(g, a, b, (len) => { const n = Math.round(len / 1.06); for (let j = 0; j < n; j++) g.put(i ? side : front, ((j + 0.5) * len) / n, e.friezeY, 0); });
    }
  }
  // the sloping sheet from the edge of the cornice to the foot of the balustrade, the balustrade, the roof inside it
  const out = [[-B.half - 1.1, z0 + 1.1], [B.half + 1.1, z0 + 1.1], [B.half + 1.1, z1 - 1.1], [-B.half - 1.1, z1 - 1.1]];
  g.mat(M.sheet);
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; g.quad([out[i][0], B.eaves, out[i][1]], [out[j][0], B.eaves, out[j][1]], [ring[j][0], up[0], ring[j][1]], [ring[i][0], up[0], ring[i][1]]); }
  if (g.far) g.mat(M.trim).wall({ path: ring, closed: true, y: up[0], h: up[1] - up[0] });
  else {
    const fence = (lod, x0, x1) => g.withLod(lod, () => g.mat(M.trim).balustrade({ path: [[x0, -0.15], [x1, -0.15]], y: up[0], h: up[1] - up[0] - 0.08, spacing: 0.34, pedestals: 0, pedestalW: 0.05 }));
    for (let i = 0; i < 4; i++) onWall(g, ring[i], ring[(i + 1) % 4], (len) => {
      // broad piers at the corners, narrow ones between the fields; the balusters of the front are turned, the others slats
      const end = 1.95, n = Math.round((len - 2 * end + 0.8) / 4.16), p = (len - 2 * end + 0.8) / n, H = up[1] - up[0];
      for (let j = 0; j <= n; j++) {
        const x = j === 0 ? end / 2 : j === n ? len - end / 2 : end + j * p - 0.4;
        g.mat(M.wall).box({ w: j % n ? 0.8 : end, h: H, d: 0.42, x, y: up[0], z: -0.15, open: g.near ? 'b' : 'bklr' });
        if (j < n && g.near) fence(i === 0 ? 'near' : 'mid', end + j * p, end + (j + 1) * p - 0.8);
      }
      if (g.mid) fence('mid', end, len - end); // one slotted panel through the narrow piers
      g.mat(M.sheet).box({ w: len, h: 0.07, d: 0.6, x: len / 2, y: up[1] - 0.05, z: -0.15 });
    });
  }
  g.roof({ path: ring, y: up[0] - 0.05, h: 2.2, run: 9, inset: 0.4, mat: M.roof });
}

export function build(k, env) {
  const g = k.geo(env);
  const M = materials(k);

  // the ground floor: plain with five doors on the front, arched windows round the other sides
  const sides = [...RING.slice(5), RING[0]];
  g.mat(M.rustic);
  g.facade({
    path: sides,
    y: 0,
    bay: 4.3,
    plinth: { h: 0.45, proj: 0.08, mat: M.granite },
    storeys: [{ h: G - BELT - 0.45, mat: M.rustic, window: { w: 1.9, h: 3.2, sill: 0.95, head: 'round', keystone: true, bars: [2, 3], lit: 0.4 } }],
    trimMat: M.trim,
  });
  g.push().at(0, 0, D);
  groundFront(g, M, -W, -LOG.half, [-17.7], []);
  groundFront(g, M, LOG.half, W, [17.7], []);
  g.push().at(0, 0, -LOG.step);
  groundFront(g, M, -LOG.half, LOG.half, [-8.15, 0, 8.15], [-12, -4.3, 11.8]);
  g.pop();
  g.pop();
  g.mat(M.trim).sweep({ path: RING, closed: true, y: G - BELT, profile: g.near ? [[0, 0], [0.06, 0.02], [0.06, 0.22], [0.16, 0.3], [0.2, 0.42], [0.26, 0.5], [0.26, BELT], [0, BELT]] : [[0, 0], [0.08, 0.25], [0.26, 0.5], [0.26, BELT], [0, BELT]] });
  g.quad([-LOG.half, G, D - LOG.step + 0.02], [LOG.half, G, D - LOG.step + 0.02], [LOG.half, G, D - LOG.step - 0.3], [-LOG.half, G, D - LOG.step - 0.3]);

  // the front above it: the sections with the statues, the loggia of six columns
  g.push().at(0, 0, D);
  section(g, M, -W, -LOG.half, -ALEX_NICHE.x);
  section(g, M, LOG.half, W, ALEX_NICHE.x);
  g.mat(M.wall);
  for (const s of [-1, 1]) { const q = [[s * LOG.half, G, 0], [s * LOG.half, G, -LOG.step], [s * LOG.half, ENT_Y, -LOG.step], [s * LOG.half, ENT_Y, 0]]; g.face(s < 0 ? q : q.reverse()); }
  g.at(0, 0, -LOG.step);
  frontLoggia(g, M);
  g.pop();

  // the side projections with eight-column loggias, and the plain stretches of the sides and back
  for (const [a, b] of [[[P, PZ1], [P, PZ0]], [[-P, PZ0], [-P, PZ1]]]) onWall(g, a, b, (len) => loggia(g, k, M, len, 1.6, len - 1.6, 8));
  upperWall(g, M, [[W, D], [W, PZ1], [P, PZ1]]);
  upperWall(g, M, [[P, PZ0], [W, PZ0], [W, -D], [-W, -D], [-W, PZ0], [-P, PZ0]]);
  upperWall(g, M, [[-P, PZ1], [-W, PZ1], [-W, D]]);

  // the entablature round the whole building: a plain yellow frieze, dentils and modillions under the corona, dark sheet on it
  g.mat(M.trim);
  g.entablature({ path: RING, closed: true, y: ENT_Y, h: ENT_H, proj: 1.5, parts: [0.19, 0.32, 0.49], order: 'corinthian', dentils: g.near ? 'flat' : false, modillions: true, mat: M.trim, friezeMat: M.wall });
  g.mat(M.sheet).sweep({ path: RING, closed: true, y: EAVES, profile: [[1.55, -0.07], [1.55, 0.02], [-0.8, 0.32]] });

  // two downpipes on the front beside the loggia
  if (g.near) {
    g.mat(k.mat(k.KIND.metal, '#DDBB66'));
    for (const s of [-1, 1]) g.tube({ path: [[s * 14.4, EAVES + 1.4, D - 0.1], [s * 14.3, EAVES + 0.2, D + 0.2], [s * 13.6, EAVES - 0.25, D + 1.0], [s * 13.95, ENT_Y + 0.6, D + 0.16], [s * 14.0, ENT_Y - 1.2, D + 0.14], [s * 14.0, G + 0.3, D + 0.14], [s * 14.0, G - 0.35, D + 0.36], [s * 14.0, G - 1.1, D + 0.14], [s * 14.0, 0.3, D + 0.14]], r: 0.085, segments: 6 });
    // and two down the high block to the gable
    const B = ALEX_ATTIC.block, zb = D + B.front;
    for (const s of [-1, 1]) g.tube({ path: [[s * 9.8, B.eaves + 0.15, zb + 1.3], [s * 9.8, B.eaves - 0.5, zb + 1.32], [s * 9.8, B.cornice - 0.1, zb + 0.24], [s * 9.75, B.cornice - 2.6, zb + 0.14], [s * 9.7, 23.0, zb + 0.14]], r: 0.1, segments: 6 });
  }

  // the roof slopes from the eaves up to the high block
  g.roof({ path: RING.filter((q) => Math.abs(q[0]) !== LOG.half), y: EAVES + 0.1, h: 1.5, run: 5.2, inset: 0.7, mat: M.roof });
  gable(g, k, M);
  highBlock(g, M);
  return g;
}
