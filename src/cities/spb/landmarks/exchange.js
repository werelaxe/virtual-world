/**
 * Биржа (J.-F. Thomas de Thomon, 1805–1810), the Exchange on the Strelka of Vasilievsky Island: a Greek Doric
 * temple on a granite podium. Dossier docs/style/landmarks.md §3.11; night: life.md §10.2 (3 000 K).
 *
 * Local frame: origin at the centre of the OSM outline of relation 3084726; +z = azimuth 59° (the east front,
 * towards the tip of the island and the Rostral Columns), +x = 329° (the Malaya Neva side).
 *
 * From the OSM parts (442 of them): the podium 109 x 84.6 m to 3 m, with a flight of steps 40 m wide on each end
 * and two carriage ramps cut into each long side (they climb from the corners to the middle); the peristyle of 44
 * unfluted Greek Doric columns without bases, 11.35 m, standing on the podium (10 on each end, 14 on each side,
 * the centres read from the parts), its entablature with triglyphs to 17.7 m and the attic over it to 19.6 m;
 * under it the walls of the cella in bays of rusticated stone between flat pilasters, each with a window in a blind arch and a small square one over it (`bayPart`);
 * the cella 44.4 x 68.8 m rising above it to the cornice at 24.8 m, the low green gable roof to 31.9 m with the
 * skylight of the hall; on each end the huge semicircular window (12.8 m, in a ring of wedge stones 20 m across) in a broad arch of
 * voussoirs, and in front of it on the attic a sculpture group: east, Neptune with two pairs of sea horses between
 * two rivers; west, Navigation with Mercury and two rivers.
 */

import { drawSculpt, sculptFiles } from '../../../world/landmark/sculpt.js';
import neptune from './exchange/sculpts/exchange-neptune.far.js';
import navigation from './exchange/sculpts/exchange-navigation.far.js';

const FAR = { neptune, navigation };
const ID = -3084726;
const PODIUM = 3.0, COL_H = 11.35, COL_D = 2.0, ENT_Y = 14.35, ENT_TOP = 17.7, ATTIC = 19.6;
const CX = 22.2, CZ = 34.4; // half sizes of the cella
const PX = 28.1, PZ = 40.3; // half sizes of the peristyle (outer face of the entablature)
const EAVE = 24.8, RIDGE = 31.9;

export const meta = {
  id: 'exchange',
  name: 'Биржа',
  replaces: [ID],
  at: { e: -622.86, n: 496.48 },
  facing: 59,
  ground: 'curb',
  radius: 72,
  height: 32,
  flood: { color: '#FFE2B8', strength: 0.72 },
  studio: { detail: [0, 22, 40, 34, 20, 8] },
};

function palette(k) {
  const { KIND, PATTERN } = k;
  return {
    granite: k.mat(KIND.stone, '#A8938B', { pattern: PATTERN.ashlar, param: 50 }),
    granitePlain: k.mat(KIND.stone, '#A8938B'),
    steps: k.mat(KIND.stone, '#9C8A83'),
    wall: k.mat(KIND.plaster, '#D8D5CB'),
    field: k.mat(KIND.plaster, '#C6C8BF', { pattern: PATTERN.ashlar, param: 24 }), // the fine masonry of the gable between the white wedge stones, a grey with a breath of green
    bay: k.M.rustic('#C2C5BA', 0.48), // the coursed wall under the colonnade
    bayPlain: k.mat(KIND.plaster, '#C2C5BA'),
    oak: k.M.wood('#5A3322'),
    column: k.mat(KIND.plaster, '#E4E1D8'),
    roof: k.M.roof('#6B8076'),
    glass: k.M.glass,
    frame: k.mat(KIND.flat, '#E9E6DE'),
    statue: k.mat(KIND.porous, '#B9B0A2'), // Pudost stone, stained
    dark: k.M.flat('#2A2B2C'),
  };
}

/** Column centres from the OSM parts (the shafts: 44 parts from 3 to 13.4 m); a regular grid if they are missing. */
function columnsOf(env) {
  const o = env.outline(ID);
  const out = [];
  if (o) {
    for (const p of o.parts) {
      if (!(Math.abs(p.mh - 3) < 0.05 && Math.abs(p.h - 13.4) < 0.05)) continue;
      let x = 0, z = 0;
      for (const q of p.ring) {
        x += q[0];
        z += q[1];
      }
      out.push([x / p.ring.length, z / p.ring.length]);
    }
  }
  if (out.length >= 40) return out;
  const res = [];
  for (let i = 0; i < 10; i++) for (const z of [-39.45, 39.45]) res.push([-27.2 + i * 6.04, z]);
  for (let i = 1; i < 13; i++) for (const x of [-27.2, 27.2]) res.push([x, -39.45 + i * 6.07]);
  return res;
}

export function build(k, env) {
  const g = k.geo(env);
  const Q = palette(k);
  g.flood(1);
  podium(g, k, Q);
  const cols = columnsOf(env);

  /* ------------------------------------------------------------------ the peristyle */
  g.mat(Q.column);
  for (const [x, z] of cols) {
    if (!g.near) g.cyl({ r: COL_D / 2, r2: COL_D * 0.42, h: COL_H, y: PODIUM, x, z, segments: g.far ? 6 : 8, caps: false });
    else g.column({ order: 'greekDoric', fluted: false, base: false, h: COL_H, d: COL_D, x, y: PODIUM, z });
  }
  // entablature with triglyphs round the peristyle, the ceiling of the walk behind it, the attic and its roof
  g.mat(Q.wall);
  const ring = k.rectPath(2 * PX, 2 * PZ);
  if (!g.near) g.prism({ pts: ring, holes: [k.rectPath(2 * CX, 2 * CZ)], y0: ENT_Y, y1: ATTIC, bottom: true });
  else {
    g.entablature({ path: ring, closed: true, y: ENT_Y, h: ENT_TOP - ENT_Y, order: 'greekDoric', triglyphs: true, proj: 1.15, depth: 0 });
    // the flat blocks under the cornice, one over each triglyph and one between
    for (let i = 0; i < 4; i++) {
      const half = i % 2 ? PZ : PX, z = i % 2 ? PX : PZ, n = Math.round((2 * half) / 2.02);
      g.push().rotY(i * 90);
      for (let j = 0; j <= n; j++) g.box({ w: 0.95, h: 0.2, d: 0.85, x: -half + (2 * half * j) / n, y: ENT_TOP - 1.06, z: z + 0.5, open: 'kt' });
      g.pop();
    }
    g.prism({ pts: k.rectPath(2 * PX - 0.2, 2 * PZ - 0.2), holes: [k.rectPath(2 * CX, 2 * CZ)], y0: ENT_Y, y1: ENT_TOP, sides: false, top: false });
    g.prism({ pts: k.rectPath(2 * PX - 0.6, 2 * PZ - 0.6), holes: [k.rectPath(2 * CX, 2 * CZ)], y0: ENT_TOP, y1: ATTIC, bottom: false });
  }

  /* ------------------------------------------------------------------ the cella */
  cella(g, k, Q, cols);
  for (const s of [1, -1]) endWall(g, k, Q, s);
  roof(g, k, Q);
  for (const s of [1, -1]) group(g, k, Q, env, s);
  return g;
}

/** The granite podium, the steps on both ends and the carriage ramps along the sides. */
function podium(g, k, Q) {
  const H = PODIUM;
  g.mat(Q.granite);
  // the main body and the side strips between the ramps
  g.box({ w: 71.0, h: H, d: 95.4, y: 0, open: 'b' });
  for (const s of [-1, 1]) {
    g.box({ w: 7.7, h: H, d: 22, x: s * 38.85, y: 0, open: 'b' });
    // parapets on the outer side of the ramps
    for (const t of [-1, 1]) g.box({ w: 1.2, h: H + 0.15, d: 23.0, x: s * 42.1, y: 0, z: t * 22.5, open: 'b' });
    // the cheeks of the steps
    for (const t of [-1, 1]) g.box({ w: 9.3, h: H, d: 6.8, x: s * 24.65, y: 0, z: t * 51.1, open: 'b' });
  }
  // ramps: from the podium top at |z| = 11 down to the ground at |z| = 33.2, between x 35.5 and 41.5
  g.mat(Q.granitePlain);
  for (const s of [-1, 1]) {
    for (const t of [-1, 1]) {
      const x0 = s > 0 ? 35.5 : -41.5, x1 = s > 0 ? 41.5 : -35.5;
      const zh = t * 11, zl = t * 33.2;
      const pts = t > 0 ? [[x0, H, zh], [x0, 0.02, zl], [x1, 0.02, zl], [x1, H, zh]] : [[x1, H, zh], [x1, 0.02, zl], [x0, 0.02, zl], [x0, H, zh]];
      g.face(pts);
      // the inner retaining wall of the ramp (the face of the main body towards it is drawn by the box)
    }
  }
  // flights of steps on both ends (40 m wide, 6 m deep)
  g.mat(Q.steps);
  const n = g.near ? 14 : g.mid ? 5 : 1;
  for (const t of [-1, 1]) {
    g.push().rotY(t > 0 ? 0 : 180);
    if (g.far) g.wedge({ w: 40, h: H, d: 6.8, y: 0, z: 51.1, apex: 1, open: 'b' });
    else g.stairs({ w: 40, n, rise: H / n, run: 6.8 / n, y: 0, z: 54.5 });
    g.pop();
  }
}

/** The cella: plain walls with pilasters behind the columns and tall windows between them, cornice at 24.8 m. */
function cella(g, k, Q, cols) {
  g.mat(Q.wall);
  // the body to the attic; above it only the long walls (the end walls with the windows are `endWall`)
  g.box({ w: 2 * CX, h: ATTIC - PODIUM, d: 2 * CZ, y: PODIUM, open: 'b' });
  for (const s of [-1, 1]) g.box({ w: 1.2, h: EAVE - 1.0 - ATTIC, d: 2 * CZ - 1.2, x: s * (CX - 0.6), y: ATTIC });
  if (g.far) return;
  // cornice of the cella
  // along the sides and a step round the corners: nothing crosses the great window
  const turn = CX - 1.1;
  for (const s of [1, -1]) g.sweep({ path: [[s * turn, s * CZ], [s * CX, s * CZ], [s * CX, -s * CZ], [s * turn, -s * CZ]], y: EAVE - 1.0, profile: [[0, 0], [0.15, 0.1], [0.2, 0.35], [0.45, 0.5], [0.75, 0.8], [0.75, 1.0], [0, 1.0]] });
  // the walls under the colonnade: a bay between each two columns, a flat pilaster behind each column
  const window = bayPart(g, k, Q, false), door = bayPart(g, k, Q, true), pil = g.near ? g.part((p) => p.mat(Q.column).pilaster({ order: 'tuscan', h: PIL, w: 1.5, y: PODIUM, proj: 0.16 })) : null;
  for (let i = 0; i < 4; i++) {
    const end = i % 2 === 0, z = end ? CZ : CX, half = end ? CX : CZ;
    const at = [...new Set(cols.filter(([x, w]) => (end ? Math.abs(Math.abs(w) - 39.45) < 1.5 : Math.abs(Math.abs(x) - 27.2) < 1.5)).map(([x, w]) => Math.round((end ? x : w) * 10) / 10))].sort((a, b) => a - b).filter((u, n, l) => Math.abs(u) < half - 0.4 && (n === 0 || u - l[n - 1] > 1));
    g.push().rotY(i * 90);
    if (pil) for (const u of at) g.put(pil, u, 0, z);
    for (let n = 0; n + 1 < at.length; n++) {
      const u = (at[n] + at[n + 1]) / 2;
      if (at[n + 1] - at[n] < 7) g.put(end && Math.abs(u) < 2 ? door : window, u, PODIUM, z);
    }
    g.mat(Q.column);
    if (g.near) g.box({ w: 2 * half, h: ENT_Y - PODIUM - PIL, d: 0.34, y: PODIUM + PIL, z: z + 0.1, open: 'kt' });
    g.pop();
  }
}

/** Height of the pilasters behind the columns. */
const PIL = 9.9;
/**
 * One bay of the wall under the colonnade, 4.5 m of coursed stone; measured on a frontal photograph of the east side (one metre = 27.7 pixels there): a window of
 * 1.55 x 3.4 m under a fan of five white wedge stones, round it a blind arch 3.5 m wide with a keystone, over it a window 1.35 m square. In the
 * middle of the ends an oak door stands in place of the window. Origin: the middle of the bay on the podium, the wall at z = 0.
 */
function bayPart(g, k, Q, door) {
  return g.part((p) => {
    const glass = { ...Q.glass, aux: p.litAux(0.2) }, W = 4.54 / 2, spring = 4.65, R = 1.75;
    const pane = (x0, y0, x1, y1, z) => p.quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]);
    if (!p.near) {
      p.mat(Q.bay); pane(-W, 0.3, W, PIL, 0.03);
      p.mat(door ? Q.oak : glass); pane(-0.8, 0.3, 0.8, 3.7, 0.06);
      p.mat(glass); pane(-0.68, 7.65, 0.68, 8.95, 0.06);
      p.mat(Q.column); p.extrude({ pts: [[-0.55, 3.75], [0.55, 3.75], [1.05, 5.1], [-1.05, 5.1]], z0: 0, z1: 0.08, back: false });
      return;
    }
    p.mat(Q.bay); pane(-W, 0, W, PIL, 0.05);
    // the niche of the arch: a smooth field, its frame, the keystone; the jambs of the arch are blocks, long and short
    const arc = Array.from({ length: 11 }, (_, i) => { const a = Math.PI * (1 - i / 10); return [Math.cos(a) * 1.4, spring + Math.sin(a) * 1.4]; });
    p.mat(Q.bayPlain); p.face([[-1.4, 0.05, 0.06], [1.4, 0.05, 0.06], ...arc.reverse().map(([x, y]) => [x, y, 0.06])]);
    p.mat(Q.column); p.arch({ w: 2.8, rise: 1.4, thick: R - 1.4, depth: 0.12, y: spring, z: 0.17, faces: 'fe', segments: 10 });
    p.extrude({ pts: [[-0.3, 6.0], [0.3, 6.0], [0.44, 7.25], [-0.44, 7.25]], z0: 0.05, z1: 0.24, back: false });
    p.mat(Q.bayPlain);
    for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { const w = i % 2 ? 0.62 : 0.42; p.box({ w, h: 0.46, d: 0.1, x: s * (1.4 + w / 2), y: 0.25 + i * 0.49, z: 0.1, open: 'k' }); }
    // the window or the door, over it the fan
    const half = door ? 1.15 : 0.775;
    p.mat(Q.frame);
    for (const [w, h, x, y] of [[0.16, 3.4, -half - 0.08, 0.3], [0.16, 3.4, half + 0.08, 0.3], [2 * half + 0.7, 0.18, 0, 0.12]]) p.box({ w, h, d: 0.12, x, y, z: 0.12, open: 'k' });
    if (door) {
      p.mat(Q.oak); pane(-half, 0.05, half, 3.7, 0.08);
      for (const x of [-0.57, 0.57]) { p.box({ w: 1.06, h: 0.95, d: 0.06, x, y: 0.2, z: 0.1, open: 'k' }); p.box({ w: 1.06, h: 0.14, d: 0.06, x, y: 2.85, z: 0.1, open: 'k' }); p.mat(glass); pane(x - 0.33, 1.3, x + 0.33, 2.75, 0.12); p.mat(Q.oak); }
      p.box({ w: 2.7, h: 0.28, d: 0.42, y: 3.0, z: 0.25, open: 'k' });
      p.mat(glass); pane(-half + 0.1, 3.3, half - 0.1, 3.66, 0.1);
    } else {
      p.mat(glass); pane(-half, 0.3, half, 3.7, 0.08);
      p.mat(Q.frame);
      p.box({ w: 0.09, h: 3.4, d: 0.05, y: 0.3, z: 0.1, open: 'kbt' });
      for (const y of [1.1, 1.95, 2.8]) p.box({ w: 2 * half, h: 0.07, d: 0.05, y, z: 0.1, open: 'klr' });
    }
    p.mat(Q.column);
    for (let i = -2; i <= 2; i++) { const a = half * 2 / 5 * 1.02, b = 0.45 + (door ? 0.08 : 0), y1 = 5.2 - 0.18 * (Math.abs(i) % 2); p.extrude({ pts: [[(i - 0.48) * a, 3.72], [(i + 0.48) * a, 3.72], [(i + 0.48) * b, y1], [(i - 0.48) * b, y1]], z0: 0.05, z1: i ? 0.17 : 0.22, back: false }); }
    // the small one above
    p.mat(glass); pane(-0.68, 7.65, 0.68, 8.95, 0.08);
    p.mat(Q.frame); p.box({ w: 0.08, h: 1.3, d: 0.05, y: 7.65, z: 0.1, open: 'kbt' }); p.box({ w: 1.36, h: 0.07, d: 0.05, y: 8.25, z: 0.1, open: 'klr' });
    p.mat(Q.column); p.box({ w: 1.8, h: 0.14, d: 0.16, y: 7.48, z: 0.12, open: 'k' });
  });
}

/**
 * The end wall above the peristyle: the semicircular window in its arch of voussoirs, and the gable. Its measures come from two photographs of
 * the east side taken square on: with `r` the radius of the glass, a plain band reaches to 1.22 r, the wedge stones to 1.45 and 1.56 r in turn, the
 * ridge stands 1.9 r above the springing; two piers of plaster divide the glass at 0.39-0.58 r, the bars make a plain grid.
 */
function endWall(g, k, Q, t) {
  g.push().rotY(t > 0 ? 0 : 180);
  const r = 6.4, spring = 19.8, zf = CZ;
  const n = g.far ? 10 : g.seg(28, 14, 6);
  const arc = (q, m = n) => Array.from({ length: m + 1 }, (_, i) => { const a = Math.PI * (1 - i / m); return [Math.cos(a) * q, spring + Math.sin(a) * q]; });
  const hole = arc(r);
  // the gable outline: the wall from the attic to the eaves, then the triangle to the ridge
  const outline = [[-CX, ATTIC], [CX, ATTIC], [CX, EAVE], [0, RIDGE], [-CX, EAVE]];
  g.mat(g.near ? Q.field : Q.wall);
  if (g.far) {
    g.extrude({ pts: outline, z0: zf - 0.5, z1: zf, back: false });
    g.mat(Q.dark);
    g.extrude({ pts: hole, z0: zf, z1: zf + 0.02, back: false, sides: false });
    g.pop();
    return;
  }
  g.extrude({ pts: outline, holes: [hole], z0: zf - 0.6, z1: zf, back: false });
  // raking cornices on flat brackets, a plain band under them
  g.mat(Q.column);
  const len = Math.hypot(CX + 0.8, RIDGE - EAVE), ang = (Math.atan2(RIDGE - EAVE, CX) * 180) / Math.PI;
  for (const s of [-1, 1]) {
    g.push().at(s * (CX + 0.8) / 2, (EAVE + RIDGE) / 2 + 0.15, zf + 0.35).rotZ(s * -ang);
    g.box({ w: len + 0.6, h: 0.42, d: 0.9, y: -0.07, z: 0.1 });
    g.box({ w: len + 0.2, h: 1.22, d: 0.2, y: -1.25, z: -0.27 });
    if (g.near) for (let i = 0; i < 12; i++) g.box({ w: 0.75, h: 0.24, d: 0.62, x: -len / 2 + ((i + 0.6) * len) / 12, y: -0.31, z: 0.08, open: 't' });
    g.pop();
  }
  // the plain band round the window and the wedge stones, long and short in turn
  g.arch({ w: 2 * r + 0.05, rise: r, thick: 0.22 * r, depth: 0.3, y: spring, z: zf + 0.16, faces: 'fe', segments: n });
  const m = g.near ? 45 : 23, gap = g.near ? 0.001 : 0;
  for (let i = 0; i < m; i++) {
    const a0 = Math.PI * (i / m + gap), a1 = Math.PI * ((i + 1) / m - gap), q0 = 1.215 * r, q1 = (i % 2 ? 1.45 : 1.56) * r, p = (q, a) => [Math.cos(a) * q, spring + Math.sin(a) * q];
    g.extrude({ pts: [p(q0, a0), p(q1, a0), p(q1, a1), p(q0, a1)], z0: zf - 0.05, z1: zf + 0.09, back: false });
  }
  // the glass, the two piers, the grid of bars
  g.push().mat({ ...Q.glass, aux: g.litAux(0.6) });
  g.extrude({ pts: hole, z0: zf - 0.5, z1: zf - 0.45, back: false, sides: false });
  g.pop();
  const top = (x) => spring + Math.sqrt(Math.max(0, r * r - x * x));
  for (const s of [-1, 1]) { const x0 = 0.39 * r, x1 = 0.585 * r; g.box({ w: x1 - x0, h: top(x0) - spring, d: 0.3, x: (s * (x0 + x1)) / 2, y: spring, z: zf - 0.32, open: 'tb' }); }
  g.mat(Q.frame);
  const bar = g.near ? 0.09 : 0.16, z = zf - 0.42;
  for (let i = g.near ? -9 : -3; i <= (g.near ? 9 : 3); i++) {
    const x = i * (g.near ? 0.098 : 0.3) * r;
    if (Math.abs(x) < 0.39 * r || Math.abs(x) > 0.585 * r) g.box({ w: bar, h: top(x) - spring, d: 0.08, x, y: spring, z, open: 'tb' });
  }
  for (let j = 1; j < (g.near ? 8 : 3); j++) {
    const y = j * (g.near ? 0.125 : 0.35) * r, w = 2 * Math.sqrt(r * r - y * y), heavy = j === 3 && g.near;
    g.box({ w, h: heavy ? 0.22 : bar, d: heavy ? 0.14 : 0.08, y: spring + y - 0.05, z, open: 'lr' });
  }
  g.pop();
}

/** The green gable roof with the skylight of the hall. */
function roof(g, k, Q) {
  g.mat(Q.roof).flood(0.5);
  g.push().rotY(90);
  g.wedge({ w: 2 * CZ + 0.4, h: RIDGE - EAVE, d: 2 * CX + 1.6, y: EAVE, open: 'lrb' });
  g.pop();
  if (g.far) return;
  g.push().mat({ ...Q.glass, aux: g.litAux(0.5) });
  g.box({ w: 11.7, h: 1.0, d: 13.9, y: RIDGE - 1.2 });
  g.pop();
  g.mat(Q.roof);
  g.box({ w: 12.1, h: 0.2, d: 14.3, y: RIDGE - 0.2 });
}

/**
 * Sculpture over the colonnade at the end `t` (+1 east, −1 west), Pudost stone on a stepped plinth of the attic: Neptune with the trident
 * and two rivers, Navigation with Mercury and two rivers. Sculpted by scripts/monuments/roof/exchange.js; on the photographs
 * the group is as wide as 1.8 radii of the window behind it: 11.8 m, the god 3.4 m from his feet to his crown, the trident 6.3 m high over the plinth (`GROUP` brings the clay to that).
 */
const GROUP = 0.7;
function group(g, k, Q, env, t) {
  const name = t > 0 ? 'neptune' : 'navigation', z = 38.35, y = ATTIC;
  g.push().rotY(t > 0 ? 0 : 180);
  if (!g.far) {
    g.mat(Q.wall);
    g.box({ w: 12.4, h: 0.8, d: 2.6, y, z, open: 'b' });
    g.box({ w: 6.9, h: 0.3, d: 2.4, y: y + 0.8, z, open: 'b' });
  }
  // stained by rain and soot: a grey-brown darker than the walls
  g.mat(Q.statue).flood(1.1).at(0, y + (g.far ? 0 : 0.78), z + 0.4).scale(GROUP);
  if (!drawSculpt(g, env, `exchange-${name}`, { far: FAR[name], height: 8 }) && !g.far) {
    // until the sculpture has come: a seated figure with a staff between two lying ones
    g.withLod('mid', () => {
      g.push().at(0, 0.6, 0);
      g.figure({ h: 5.6, pose: { base: 'sit', armR: [90, 60, 10], armL: [150, 20, 10] }, robe: 'short', holdL: 'staff' });
      g.pop();
      for (const s of [-1, 1]) {
        g.push().at(s * 4.8, 0.3 - 2.4, 0).rotY(s * 90);
        g.figure({ h: 5.4, female: s < 0, pose: { base: 'sit', lean: -20, legR: [80, 20, 6], legL: [70, 40, 8] }, robe: 'long' });
        g.pop();
      }
    });
  }
  g.pop();
}

export const sculpts = (q) => sculptFiles(['exchange-neptune', 'exchange-navigation'], q, (name) => new URL(`./exchange/sculpts/${name}.vws`, import.meta.url));

export function collision(c, env) {
  c.box({ w: 71, d: 95.4, y0: 0, y1: PODIUM });
  for (const s of [-1, 1]) {
    c.box({ x: s * 38.85, w: 7.7, d: 22, y0: 0, y1: PODIUM });
    for (const t of [-1, 1]) {
      c.box({ x: s * 42.1, z: t * 22.5, w: 1.2, d: 23, y0: 0, y1: PODIUM + 0.15 });
      c.box({ x: s * 24.65, z: t * 51.1, w: 9.3, d: 6.8, y0: 0, y1: PODIUM });
      const x0 = s > 0 ? 35.5 : -41.5, x1 = s > 0 ? 41.5 : -35.5;
      c.ramp([x0, PODIUM, t * 11], [x1, PODIUM, t * 11], [x1, 0, t * 33.2], [x0, 0, t * 33.2]);
    }
  }
  for (const t of [-1, 1]) c.ramp([-20, PODIUM, t * 47.7], [20, PODIUM, t * 47.7], [20, 0, t * 54.5], [-20, 0, t * 54.5]);
  c.box({ w: 2 * CX, d: 2 * CZ, y0: PODIUM, y1: EAVE });
  for (const [x, z] of columnsOf(env)) c.cylinder({ x, z, r: COL_D / 2, n: 8, y0: PODIUM, y1: ENT_Y });
}
