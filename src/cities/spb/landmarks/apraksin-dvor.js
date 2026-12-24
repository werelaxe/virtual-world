/**
 * Апраксин двор, the three-storey fronts on Sadovaya St 28–30 and Lomonosov St (G. Corsini and A. Krakau, 1860s, after the fire of 1862).
 * Dossier: docs/style/landmarks.md §4.3 (row `apraksin-dvor`). One long range and two short ones, a tall open walk behind the arches
 * all along, built from two bays: the northern part of rough brown stones with pairs of square windows and two pavilions (giant arch,
 * Tuscan columns, curved pediment, mansard), the southern part smooth, with pairs of arched windows under one arch.
 *
 * Plan and heights: apraksin-dvor/plan.js; the bays: bays.js; the pavilions: pavilion.js. The yard side is plain.
 */
import { offsetPath } from '../../../world/landmark/kit/facade.js';
import { onRun } from '../../../world/landmark/ext/south-west/common.js';
import { archHole, courses, makeBays, reveals } from './apraksin-dvor/bays.js';
import { STRIPS, pavilion, pavilionRoof } from './apraksin-dvor/pavilion.js';
import { B, BLOCKS, FRONTS, P, R, WALK, Y, at, cornerLine, facing } from './apraksin-dvor/plan.js';

export const meta = {
  id: 'apraksin-dvor',
  name: 'Апраксин двор',
  replaces: [-5895956],
  at,
  facing,
  ground: 'curb',
  radius: 232,
  height: 22,
  midTo: 700,
  flood: { color: '#FFE0B4', strength: 0.6 },
  glass: { use: 'room', look: [26, 14, 30, 16], trade: 'shop' },
  studio: { detail: [-46.5, 6, 0, -40, 1.7, 22] },
};

const DEG = 180 / Math.PI;
const [MAIN, LOMO] = FRONTS;
/** The arch of the walk at the end of a block. */
const END = { s: 2.75, w: 2.6, crown: 4.2, panel: 5 };
/** The two ways through the long block: the mouths in the yard walls, clear width, crown. */
const WAYS = [
  { f: MAIN, w: 2.8, crown: 4.2, a: [9.5, -21.935], b: [5.5, -21.95] },
  { f: LOMO, w: R.w, crown: R.crown, a: [-122.78, -23.8], b: [-123.34, -28.45] },
];
/** Yard walls and ends of the blocks: `[from, to]`, `end`: an arch of the walk next to the front (`1` at the start of the line, `-1` at its end). */
const PLAIN = [
  { a: [135.25, 0], b: [135.11, -21.68], end: 1 }, { a: [135.11, -21.68], b: WAYS[0].a }, { a: WAYS[0].b, b: [-21.26, -22.1] },
  { a: [-21.26, -22.1], b: [-122.38, -20.42] }, { a: [-122.38, -20.42], b: WAYS[1].a }, { a: WAYS[1].b, b: [-124.99, -42.23] }, { a: [-124.99, -42.23], b: [-138.49, -41.21] },
  { a: BLOCKS[1][1], b: BLOCKS[1][2], end: 1 }, { a: BLOCKS[1][2], b: BLOCKS[1][3] }, { a: BLOCKS[1][3], b: BLOCKS[1][0], end: -1 },
  { a: BLOCKS[2][1], b: BLOCKS[2][2], end: 1 }, { a: BLOCKS[2][2], b: BLOCKS[2][3] }, { a: BLOCKS[2][3], b: BLOCKS[2][4] }, { a: BLOCKS[2][4], b: BLOCKS[2][5] },
  { a: BLOCKS[2][5], b: BLOCKS[2][6] }, { a: BLOCKS[2][6], b: BLOCKS[2][7] }, { a: BLOCKS[2][7], b: BLOCKS[2][0], end: -1 },
];
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const mid = (a, b) => mix(a, b, 0.5);

function materials(k) {
  const K = k.KIND, T = k.PATTERN;
  return {
    wall: k.mat(K.plaster, '#DBA468'),
    trim: k.mat(K.plaster, '#D3CBB8'),
    pale: k.mat(K.plaster, '#B79C79'), // rough stones and their pale joints from afar
    afar: k.mat(K.plaster, '#D8B07C'), // the wall and its pale frames from afar
    rough: k.mat(K.porous, '#A3835F'),
    stones: ['#A3835F', '#98795A', '#AD8E6B'].map((c) => k.mat(K.porous, c)),
    stone: k.mat(K.stone, '#CCC5B5'),
    base: k.mat(K.stone, '#8F8A82', { pattern: T.ashlar, param: 38 }),
    inner: k.mat(K.plaster, '#DDA86C', { ao: 0.8, flood: 0.5 }),
    ceiling: k.mat(K.plaster, '#DDD6C8', { ao: 0.72, flood: 0.5 }),
    coffer: k.mat(K.plaster, '#D6CFC0', { ao: 0.6, flood: 0.5, pattern: T.coffers, param: 9 }),
    paving: k.mat(K.stone, '#9B958C', { ao: 0.75, flood: 0.3, pattern: T.ashlar, param: 60 }),
    step: k.mat(K.stone, '#A09A90', { flood: 0.4 }),
    frame: k.mat(K.wood, '#54483A'),
    white: k.mat(K.flat, '#D8D2C4'),
    shop: k.mat(K.wood, '#2F2722'),
    shopGlass: k.mat(K.glazed, '#2A2F33'),
    glassDark: k.mat(K.glass, '#22282C'),
    pipe: k.mat(K.flat, '#D8D0BE'),
    iron: k.mat(K.iron, '#262626'),
    roofRed: k.mat(K.roof, '#74423A', { pattern: T.seams, param: 62 }),
    roofGrey: k.mat(K.roof, '#6E7270', { pattern: T.seams, param: 62 }),
    dormer: k.mat(K.flat, '#8E8A80'),
    yard: k.mat(K.plaster, '#D3A468', { flood: 0 }),
    brick: k.mat(K.brick, '#96604A', { pattern: T.brick, param: 38, flood: 0 }),
    board: k.mat(K.flat, '#17181B'),
    gilt: k.mat(K.flat, '#D9B44A'),
  };
}

/** Frame of a front: x along it from its left end, z out into the street. */
const inFront = (g, f, fn) => onRun(g, f.from, f.to, fn);
/** Length along a front and distance out of it of a plan point. */
const toS = (f, p) => [(p[0] - f.from[0]) * f.t[0] + (p[1] - f.from[1]) * f.t[1], -(p[0] - f.from[0]) * f.t[1] + (p[1] - f.from[1]) * f.t[0]];

/** From where to where the walk runs behind a front: at its ceiling's outer and inner edge. */
function walkSpan(f) {
  const o = cornerLine(WALK.wall)[1], i = cornerLine(WALK.back)[1];
  const end = f.len - WALK.wall;
  if (f === MAIN) return { s0: toS(f, o)[0], b0: toS(f, i)[0], s1: end, b1: end };
  if (f === LOMO) return { s0: WALK.wall, b0: WALK.wall, s1: toS(f, o)[0], b1: toS(f, i)[0] };
  return { s0: WALK.wall, b0: WALK.wall, s1: end, b1: end };
}

/** The arches of the ground storey of a front, left to right: `[from, to]`. */
function openings(f) {
  const out = [];
  for (const s of f.r) out.push([s - R.w / 2, s + R.w / 2]);
  for (const s of f.b) out.push([s - B.w / 2, s + B.w / 2]);
  for (const { s } of f.p) out.push([s - P.open / 2, s + P.open / 2], [s - P.side - P.sideW / 2, s - P.side + P.sideW / 2], [s + P.side - P.sideW / 2, s + P.side + P.sideW / 2]);
  return out.sort((a, b) => a[0] - b[0]);
}
/** What of a front is no bay and no pavilion: blank wall. */
function blanks(f) {
  const cov = [...f.r.map((s) => [s - R.bay / 2, s + R.bay / 2]), ...f.b.map((s) => [s - B.bay / 2, s + B.bay / 2]), ...f.p.map(({ s }) => [s - P.w / 2, s + P.w / 2])].sort((a, b) => a[0] - b[0]);
  return gaps(cov, 0, f.len);
}
function gaps(cov, from, to) {
  const out = [];
  let x = from;
  for (const [a, b] of cov) {
    if (a - x > 0.004) out.push([x, a]);
    x = Math.max(x, b);
  }
  if (to - x > 0.004) out.push([x, to]);
  return out;
}
const isPass = (f, s) => f.pass !== undefined && Math.abs(s - f.pass) < 0.1;

/* ---------------------------------------------------------------------------------------------- the fronts */

function front(g, k, M, Q, f) {
  const W = walkSpan(f);
  inFront(g, f, () => {
    for (const s of f.r) for (const n of ['wallR', 'stones', 'upR']) g.put(Q[n], s, 0, 0);
    for (const s of f.b) for (const n of ['wallB', 'archB', 'upB']) g.put(Q[n], s, 0, 0);
    for (const q of f.p) g.put(q.oval ? Q.pavOval : Q.pav, q.s, 0, 0);
    const solid = (a, b, y0, y1, z, back) => (back ? g.quad([b, y0, z], [a, y0, z], [a, y1, z], [b, y1, z]) : g.quad([a, y0, z], [b, y0, z], [b, y1, z], [a, y1, z]));
    for (const [a, b] of blanks(f)) {
      g.mat(M.wall);
      solid(a, b, -0.6, Y.eave, 0);
      g.mat(M.inner);
      solid(a, b, -0.6, WALK.ceil, -WALK.wall, true);
      g.mat(M.base).box({ w: b - a, h: Y.plinth + 0.3, d: 0.07, x: (a + b) / 2, y: -0.3, z: 0.035, open: 'kblr' });
    }
    // strips, piers, pipes
    for (const s of f.strips) g.put(Q.strip, s, 0, 0);
    for (const { s } of f.p) for (const d of STRIPS) g.put(Q.stripLow, s + d, 0, 0);
    for (const s of f.pils) {
      g.put(Q.pilB, Math.max(0.3, s), 0, 0);
      const lo = s < 1.2 ? 0.76 : s > f.len - 0.8 ? f.len - 0.76 : s;
      g.put(Q.pierB, lo, 0, 0);
    }
    for (const s of f.pipes) g.put(Q.pipe, s, 0, 0);
    if (f.balcony) g.put(Q.balcony, f.balcony, 0, 0);
    // mouldings that run along one part only
    if (f.b.length) {
      const a = f.joint === undefined ? 0 : f.joint + 0.47, b = f.len;
      g.mat(M.trim);
      const run = [[a, 0], [b, 0]];
      if (g.near) {
        g.sweep({ path: run, y: 6.28, profile: [[0, 0], [0.1, 0.03], [0.16, 0.1], [0.16, 0.18], [0, 0.18]], caps: true });
        g.sweep({ path: run, y: 9.34, profile: [[0, 0], [0.08, 0.02], [0.2, 0.12], [0.2, 0.2], [0, 0.2]], caps: true });
      } else for (const y of [6.3, 9.36]) g.box({ w: b - a, h: 0.16, d: 0.17, x: (a + b) / 2, y, z: 0.085, open: 'kblr' });
      g.mat(M.dentil);
      const v = (x, y) => [x, y, 0.13];
      g.quad(v(a, 12.78), v(b, 12.78), v(b, 13.02), v(a, 13.02), [[0, 0], [b - a, 0], [b - a, 0.24], [0, 0.24]]);
    }
    walk(g, k, M, Q, f, W);
  });
}

/** The walk behind the arches: ceiling, floor, the shop fronts at the back. In the frame of the front. */
function walk(g, k, M, Q, f, W) {
  const zb = -WALK.back, zo = -WALK.wall, c = WALK.ceil;
  g.mat(M.ceiling);
  const cuts = f.p.map(({ s }) => [s - P.open / 2, s + P.open / 2]);
  const ceil = gaps(cuts, W.s0, W.s1);
  ceil.forEach(([a, b], i) => {
    const a1 = i === 0 ? W.b0 : a, b1 = i === ceil.length - 1 ? W.b1 : b;
    g.quad([a, c, zo], [a1, c, zb], [b1, c, zb], [b, c, zo]);
    if (g.near && f.r.length) for (let s = Math.ceil(a / R.bay) * R.bay; s < b; s += R.bay) if (s > a + 1 && s < b - 1 && s > W.b0 && s < W.b1) g.box({ w: 0.5, h: 0.24, d: WALK.back - WALK.wall, x: s, y: c - 0.24, z: (zo + zb) / 2, open: 'tfk' });
  });
  // the back wall, bay by bay
  const units = [...f.r.map((s) => ['R', s, R.bay]), ...f.b.map((s) => ['B', s, B.bay])];
  const done = [...f.p.map(({ s }) => [s - P.open / 2, s + P.open / 2])];
  units.forEach(([q, s, w], i) => {
    if (s - w / 2 < W.b0 - 0.01 || s + w / 2 > W.b1 + 0.01) return;
    done.push([s - w / 2, s + w / 2]);
    const y = f.up !== undefined && s > f.up ? WALK.up : 0;
    if (isPass(f, s)) {
      const way = WAYS.find((v) => v.f === f), hole = archHole(s, way.w, way.crown);
      g.mat(M.inner).push().at(0, 0, zb).wallOpenings({ x0: s - w / 2, y0: -0.6, w, h: c + 0.6, holes: [hole], depth: 0 });
      g.pop();
      return;
    }
    const kind = (i * 7 + (f.b.length > 5 ? 1 : 0)) % 3 === 1 ? 'd' : 'w';
    g.put(Q[`back${q}${kind}`], s, y, zb);
    g.put(kind === 'd' ? Q.shopDoor : Q.shopWindow, s, y, zb);
  });
  g.mat(M.inner);
  done.sort((a, b) => a[0] - b[0]);
  for (const [a, b] of gaps(done, W.b0, W.b1)) g.quad([a, -0.3, zb], [b, -0.3, zb], [b, c, zb], [a, c, zb]);
  // the floor: at the pavement in the northern part, three steps up in the southern one
  g.mat(M.paving);
  const up = f.up === undefined ? W.s1 : f.up;
  if (up > W.s0) g.quad([Math.max(0, W.s0), 0.03, 0], [up, 0.03, 0], [up, 0.03, zb], [W.b0, 0.03, zb]);
  if (f.up !== undefined) {
    const a = Math.max(up, WALK.wall);
    g.quad([a, WALK.up, zo], [W.s1, WALK.up, zo], [W.s1, WALK.up, zb], [a, WALK.up, zb]);
    if (up > 1) for (let i = 0; i < 3; i++) g.mat(M.step).box({ w: 0.9 - i * 0.3, h: 0.15 * (i + 1) - (i === 2 ? 0.01 : 0), d: WALK.back - WALK.wall, x: up + 0.03 - (0.9 - i * 0.3) / 2, z: (zo + zb) / 2, open: 'fkrb' });
    for (const s of f.b) if (s > up) g.put(Q.stepsB, s, 0, 0);
  }
  if (!g.near) return;
  // boards hung in the arches
  if (f === MAIN) {
    for (const [i, t] of [[1, 'СУМКИ'], [7, 'АВИАКАССЫ'], [9, 'ОБУВЬ'], [13, 'КАФЕ'], [15, 'ТКАНИ']]) board(g, M, f.r[i], t);
    for (const [i, t] of [[0, 'КАФЕ 24 ЧАСА'], [6, 'ОДЕЖДА'], [11, 'ЧАСЫ'], [17, 'ПОСУДА'], [23, 'ПОДАРКИ'], [27, 'ОПТИКА']]) board(g, M, f.b[i], t);
  }
}

function board(g, M, s, text) {
  const w = Math.min(2.7, 0.5 + text.length * 0.27);
  g.mat(M.iron);
  for (const d of [-1, 1]) g.box({ w: 0.03, h: 0.9, d: 0.03, x: s + d * (w / 2 - 0.2), y: 3.4, z: -0.5, open: 'tb' });
  g.box({ w, h: 0.5, d: 0.08, x: s, y: 2.95, z: -0.54 });
  g.plaque({ w, h: 0.5, x: s, y: 2.95, z: -0.5, depth: 0.02, mat: M.board, border: 0.03, text, textH: 0.27, textMat: M.gilt });
}

/** The parts only this file needs. */
function smallParts(g, k, M) {
  const Q = {};
  Q.pav = g.part((p) => pavilion(p, k, M, false));
  Q.pavOval = g.part((p) => pavilion(p, k, M, true));
  Q.pavRoof = g.part((p) => pavilionRoof(p, k, M));
  // a downpipe with its funnel under the cornice
  Q.pipe = g.part((p) => {
    p.mat(M.pipe);
    if (p.mid) {
      p.tube({ path: [[0, 13.0, 0.6], [0, 12.3, 0.24], [0, 5.7, 0.24], [0, 0.3, 0.24]], r: 0.09, segments: 3 });
      return;
    }
    p.lathe({ y: 12.9, z: 0.62, segments: 8, profile: [[0.09, 0], [0.12, 0.08], [0.19, 0.24], [0.2, 0.34], [0.17, 0.34]] });
    p.tube({ path: [[0, 12.95, 0.62], [0, 12.75, 0.58], [0, 12.3, 0.24], [0, 5.7, 0.24], [0, 5.3, 0.31], [0, 4.9, 0.24], [0, 0.5, 0.24], [0, 0.28, 0.42]], r: 0.08, segments: 7 });
    for (const y of [2.2, 7.9, 10.9]) p.box({ w: 0.22, h: 0.05, d: 0.26, y, z: 0.13, open: 'k' });
  });
  // the canopy over the way in: a slab on two rough piers in front of the wall
  Q.balcony = g.part((p) => {
    const x = R.bay / 2, d = 0.62;
    for (const s of [-1, 1]) {
      p.mat(M.trim).box({ w: 1.0, h: 4.96, d, x: s * x, y: -0.3, z: d / 2, open: 'kb' });
      if (p.near) {
        p.push().at(0, 0, d);
        courses(p, M, s * x - 0.54, s * x + 0.54, Y.plinth, 4.6, 0.46, 0.08);
        p.pop();
      }
      p.mat(M.base).box({ w: 1.16, h: Y.plinth + 0.3, d: d + 0.14, x: s * x, y: -0.3, z: (d + 0.14) / 2, open: 'k' });
    }
    p.mat(M.trim);
    p.sweep({ path: [[-x - 0.62, 0], [-x - 0.62, d + 0.1], [x + 0.62, d + 0.1], [x + 0.62, 0]], y: 4.62, profile: [[0, 0], [0.06, 0.1], [0.3, 0.26], [0.38, 0.34], [0.38, 0.62], [0, 0.62]] });
    p.box({ w: 2 * x + 1.24, h: 0.6, d: d + 0.1, y: 4.62, z: (d + 0.1) / 2, open: 'k' });
  });
  const flight = (w) => g.part((p) => {
    p.mat(M.step);
    for (let i = 0; i < 3; i++) p.box({ w, h: 0.15 * (i + 1), d: WALK.wall - 0.3 * i, z: -(0.3 * i + WALK.wall) / 2, open: 'kblr' });
  });
  Q.stepsB = flight(B.w);
  Q.stepsEnd = flight(END.w);
  return Q;
}

/* ------------------------------------------------------------------------------------ yard walls, ends, ways through */

const YARD_STOREYS = (M, near) => [
  { h: 5.3, mat: M.yard, window: { w: 1.5, h: 2.5, sill: 1.3, surround: near ? { type: 'band', w: 0.18 } : undefined } },
  { h: 4.1, mat: M.yard, window: { w: 1.25, h: 2.0, sill: 1.1, surround: near ? { type: 'band', w: 0.16 } : undefined } },
  { h: Y.eave - 9.3, mat: M.yard, window: { w: 1.25, h: 1.65, sill: 0.75, surround: near ? { type: 'band', w: 0.16 } : undefined } },
];

function plainWalls(g, k, M, Q) {
  for (const w of PLAIN) {
    const L = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]);
    let a = w.a, b = w.b;
    if (w.end && !g.far) {
      const t = END.panel / L;
      if (w.end > 0) a = mix(w.a, w.b, t);
      else b = mix(w.b, w.a, t);
      onRun(g, w.a, w.b, () => {
        const x0 = w.end > 0 ? 0 : L - END.panel, s = w.end > 0 ? END.s : L - END.s, hole = archHole(s, END.w, END.crown);
        const side = END.panel / 2 + x0;
        g.mat(M.wall).wallOpenings({ x0, y0: -0.6, w: END.panel, h: Y.eave + 0.6, holes: [hole], depth: 0 });
        g.mat(M.inner);
        g.k = k;
        reveals(g, hole, WALK.wall);
        g.push().at(L, 0, -WALK.wall).rotY(180);
        g.wallOpenings({ x0: L - x0 - END.panel, y0: -0.6, w: END.panel, h: WALK.ceil + 0.6, holes: [{ ...hole, x: L - s }], depth: 0 });
        g.pop();
        g.mat(M.trim);
        if (g.near) g.push().at(s, 0, 0).arch({ w: END.w, thick: 0.24, y: END.crown - END.w / 2, z: 0.06, depth: 0.06, faces: 'fe' }).pop();
        for (const [y, h] of [[Y.sill2, 2], [Y.sill3, 1.65]]) g.withLod('mid', () => g.mat(M.wall).window({ x: side, y, w: 1.25, h, bars: [2, 3], lit: 0.4, surround: { type: 'band', w: 0.18 }, trimMat: M.trim }));
        if (w.a[0] > 100 || w.b[0] > 100) g.put(Q.stepsEnd, s, 0, 0);
      });
    }
    g.withLod(g.near ? 'mid' : 'far', () => g.facade({ path: [a, b], y: -0.1, bay: 3.7, storeys: YARD_STOREYS(M, g.near), trimMat: M.trim }));
  }
  if (g.far) {
    for (const w of WAYS) onRun(g, w.a, w.b, (L) => g.mat(M.yard).quad([0, 0, 0], [L, 0, 0], [L, Y.eave, 0], [0, Y.eave, 0]));
    return;
  }
  for (const w of WAYS) {
    onRun(g, w.a, w.b, (L) => g.mat(M.yard).wallOpenings({ x0: 0, y0: -0.6, w: L, h: Y.eave + 0.6, holes: [archHole(L / 2, w.w, w.crown)], depth: 0 }));
    // from the walk to the yard
    const p = w.f.point(w.f.pass, -WALK.back), q = mid(w.a, w.b);
    const len = Math.hypot(q[0] - p[0], q[1] - p[1]), r = w.w / 2, sp = w.crown - r;
    g.push().at(p[0], 0, p[1]).rotY(Math.atan2(p[0] - q[0], p[1] - q[1]) * DEG);
    g.mat(M.inner);
    for (const s of [-1, 1]) {
      const v = [[s * r, -0.35, 0], [s * r, -0.35, -len], [s * r, sp, -len], [s * r, sp, 0]];
      g.quad(...(s < 0 ? v : v.reverse()));
    }
    g.mat(M.ceiling).vault({ w: w.w, z0: 0, z1: -len, y: sp, segments: g.seg(12, 6) });
    g.mat(M.paving).quad([-r, 0.03, 0], [r, 0.03, 0], [r, 0.03, -len], [-r, 0.03, -len]);
    g.pop();
  }
}

/* ------------------------------------------------------------------------------------------------ mouldings, roofs */

function mouldings(g, k, M) {
  g.mat(M.trim);
  const cn = g.near
    ? [[0, 13.0], [0.12, 13.04], [0.2, 13.16], [0.22, 13.22], [0.62, 13.26], [0.62, 13.46], [0.68, 13.5], [0.76, 13.7], [0.76, Y.eave], [0, Y.eave]]
    : [[0, 13.0], [0.2, 13.2], [0.66, 13.28], [0.76, Y.eave], [0, Y.eave]];
  for (const b of BLOCKS) {
    g.sweep({ path: b, closed: true, y: 0, profile: cn });
    g.sweep({ path: b, closed: true, y: 12.3, profile: g.near ? [[0, 0], [0.08, 0.02], [0.1, 0.1], [0.04, 0.12], [0.04, 0.2], [0, 0.2]] : [[0, 0], [0.1, 0], [0.1, 0.18], [0, 0.18]] });
  }
  const belt = g.near
    ? [[0, 4.98], [0.06, 5.0], [0.06, 5.12], [0.12, 5.16], [0.24, 5.26], [0.24, 5.36], [0.2, 5.44], [0, 5.46]]
    : [[0, 5.0], [0.24, 5.24], [0.24, 5.44], [0, 5.46]];
  const m = (s) => MAIN.point(s), [p2, p1] = MAIN.p, d = P.col + 0.52;
  const end = (w) => mix(w.a, w.b, 0.999);
  const runs = [[LOMO.from, LOMO.to, m(p2.s - d)], [m(p2.s + d), m(p1.s - d)], [m(p1.s + d), MAIN.to, end(PLAIN[0])], [BLOCKS[1][3], BLOCKS[1][0], BLOCKS[1][1], BLOCKS[1][2]], [BLOCKS[2][7], BLOCKS[2][0], BLOCKS[2][1], BLOCKS[2][2]]];
  for (const path of runs) g.sweep({ path, y: 0, profile: belt, caps: true });
}

function roofs(g, k, M, Q) {
  const joint = MAIN.point(MAIN.joint);
  BLOCKS.forEach((ring, i) => {
    const e = offsetPath(ring, true, 0.7), narrow = i === 1;
    const inner = offsetPath(ring, true, -3.2), top = offsetPath(ring, true, narrow ? -5 : -6.2);
    const yt = narrow ? 17.4 : Y.ridge;
    const cut = (r, y) => r.map((p) => [p[0], y, p[1]]);
    const cap = (mat) => g.mat(mat).face(cut(top, yt), { concave: true });
    const steep = (mat, from, to) => {
      g.mat(mat);
      for (let j = 0; j < ring.length; j++) {
        const n = (j + 1) % ring.length;
        for (const [a, b, ya, yb] of [[e, inner, Y.eave - 0.02, Y.brk], [inner, top, Y.brk, yt]]) {
          const c = (t, r) => mix(r[j], r[n], t);
          const [t0, t1] = [from(j), to(j)];
          if (t1 - t0 < 1e-6) continue;
          const A = c(t0, a), B1 = c(t1, a), C = c(t1, b), D = c(t0, b);
          g.quad([A[0], ya, A[1]], [B1[0], ya, B1[1]], [C[0], yb, C[1]], [D[0], yb, D[1]]);
        }
      }
    };
    if (i > 0) {
      steep(M.roofGrey, () => 0, () => 1);
      cap(M.roofGrey);
      return;
    }
    // the long block: red over the northern part, grey over the southern one, changing at the joint
    const tf = (joint[0] - ring[0][0]) / (ring[1][0] - ring[0][0]), tb = (ring[3][0] - joint[0]) / (ring[3][0] - ring[4][0]);
    const south = (j) => (j === 0 ? [tf, 1] : j < 3 ? [0, 1] : j === 3 ? [0, tb] : [0, 0]);
    const north = (j) => (j === 0 ? [0, tf] : j < 3 ? [0, 0] : j === 3 ? [tb, 1] : [0, 1]);
    steep(M.roofGrey, (j) => south(j)[0], (j) => south(j)[1]);
    steep(M.roofRed, (j) => north(j)[0], (j) => north(j)[1]);
    const J = mix(top[0], top[1], tf), K = mix(top[3], top[4], tb);
    g.mat(M.roofGrey).face(cut([J, top[1], top[2], top[3], K], yt), { concave: true });
    g.mat(M.roofRed).face(cut([top[0], J, K, ...top.slice(4)], yt), { concave: true });
  });
  for (const f of FRONTS) {
    inFront(g, f, () => {
      for (const { s } of f.p) g.put(Q.pavRoof, s, 0, 0);
      if (g.far) return;
      for (const s of f.r) g.put(Q.dormerR, s, Y.eave + 1.0, -0.72);
      for (const s of f.b) g.put(Q.dormerB, s, Y.eave + 1.0, -0.72);
      g.mat(M.brick);
      const every = f === MAIN ? 24 : 18;
      for (let s = 12; s < f.len - 5; s += every) if (!f.p.some((q) => Math.abs(q.s - s) < 9)) g.box({ w: 1.3, h: 3.2, d: 0.65, x: s, y: 16.4, z: -9.4, open: 'b' });
    });
  }
}

/** Far level: shader windows on the street fronts, the pavilions as boxes with their columns. */
function farFronts(g, k, M) {
  for (const f of FRONTS) {
    const st = (w, h, sill, hh, mat, open) => ({ h: hh, mat, window: { w, h, sill, open } });
    const parts = f === MAIN ? [[0, f.p[0].s - 7, R.bay], [f.p[0].s + 7, f.p[1].s - 7, R.bay], [f.p[1].s + 7, f.joint, R.bay], [f.joint, f.len, B.bay]] : [[0, f.len, f.r.length ? R.bay : B.bay]];
    for (const [a, b, bay] of parts) {
      const rough = bay === R.bay;
      g.facade({ path: [f.point(a), f.point(b)], bay, storeys: [st(rough ? R.w : B.w, 4.3, 0, 5.2, rough ? M.pale : M.wall, true), st(2.9, 2.1, 1.25, 4.1, M.afar), st(2.7, 1.7, 0.75, Y.eave - 9.3, M.afar)], trimMat: M.trim });
    }
    g.wall({ path: [f.from, f.to], y: -0.5, h: 0.5, mat: f.r.length ? M.pale : M.wall }); // under the pavement line
    inFront(g, f, () => {
      g.mat(M.trim).box({ w: f.len, h: 0.35, d: 0.24, x: f.len / 2, y: 5.05, z: 0.12, open: 'kb' });
      for (const { s } of f.p) {
        g.mat(M.wall).quad([s - 7, 0, 0], [s + 7, 0, 0], [s + 7, Y.eave, 0], [s - 7, Y.eave, 0]);
        g.mat(M.wall).quad([s - 7, Y.eave - 0.4, -0.2], [s + 7, Y.eave - 0.4, -0.2], [s + 7, Y.attic, -0.2], [s - 7, Y.attic, -0.2]);
        g.mat(M.glassDark).face(k.openingOutline({ x: s, y: 0, w: P.open, h: P.crown, head: 'round' }, 4).map((q) => [q[0], q[1], 0.05]));
        for (const d of [-1, 1]) {
          for (const [x, y, w, h] of [[P.side, 0, P.sideW, P.sideCrown], [4.62, Y.sill2, 1.1, 2], [4.62, Y.sill3, 1.1, 1.65]]) g.quad([s + d * x - w / 2, y, 0.05], [s + d * x + w / 2, y, 0.05], [s + d * x + w / 2, y + h, 0.05], [s + d * x - w / 2, y + h, 0.05]);
          g.mat(M.stone).box({ w: 1.0, h: 7.95, d: 1.2, x: s + d * P.col, z: 0.6, open: 'kbt' });
          g.box({ w: 1.1, h: 3.9, d: 0.5, x: s + d * P.col, y: 9.6, z: 0.25, open: 'kbt' }).mat(M.glassDark);
        }
        g.mat(M.stone).box({ w: 7.8, h: 1.65, d: 1.1, x: s, y: 7.95, z: 0.55, open: 'k' });
        g.mat(M.trim).pediment({ type: 'segment', w: 7, rise: 1.95, x: s, y: 13.4, z: 0.5, cornice: { h: 0.6, proj: 0.4 }, depth: 0.8, tympanumMat: M.pale, roofMat: M.roofRed });
      }
    });
  }
}

/* ---------------------------------------------------------------------------------------------------------- build */

export function build(k, env) {
  const g = k.geo(env);
  const M = materials(k);
  M.dentil = k.mat(k.KIND.plaster, '#D3CBB8', { pattern: k.PATTERN.dentils, param: 34 });
  let Q;
  if (g.far) {
    Q = { pavRoof: g.part((p) => pavilionRoof(p, k, M)) };
    farFronts(g, k, M);
  } else {
    Q = { ...makeBays(g, k, M), ...smallParts(g, k, M) };
    for (const f of FRONTS) front(g, k, M, Q, f);
  }
  plainWalls(g, k, M, Q);
  mouldings(g, k, M);
  roofs(g, k, M, Q);
  return g;
}

/* ------------------------------------------------------------------------------------------------------- collision */

export function collision(c) {
  const top = 4.3;
  for (const f of FRONTS) {
    const box = (a, b, z0, z1, y0, y1, o) => {
      const p = f.point((a + b) / 2, (z0 + z1) / 2);
      c.box({ x: p[0], z: p[1], w: b - a, d: Math.abs(z1 - z0), deg: f.deg, y0, y1, ...o });
    };
    for (const [a, b] of gaps(openings(f), 0, f.len)) box(a, b, -WALK.wall, 0.06, 0, top, { top: false });
    for (const { s } of f.p) for (const d of [-1, 1]) {
      box(s + d * P.col - 0.7, s + d * P.col + 0.7, 0, 1.38, 0, 2.1);
      const p = f.point(s + d * P.col, 0.72);
      c.cylinder({ x: p[0], z: p[1], r: P.d / 2, y0: 2.1, y1: 7.95, n: 8 });
    }
    if (f.balcony) for (const d of [-1, 1]) box(f.balcony + (d * R.bay) / 2 - 0.55, f.balcony + (d * R.bay) / 2 + 0.55, 0, 0.72, 0, 4.6);
    const W = walkSpan(f), way = WAYS.find((v) => v.f === f), cut = way ? [[f.pass - way.w / 2, f.pass + way.w / 2]] : [];
    for (const [a, b] of gaps(cut, W.b0, W.b1)) c.wall(f.point(a, -WALK.back), f.point(b, -WALK.back), 0, WALK.ceil);
    if (f.up !== undefined) {
      const a = Math.max(f.up, 0), P4 = [f.point(a, -WALK.wall), f.point(f.len - WALK.wall, -WALK.wall), f.point(f.len - WALK.wall, -WALK.back), f.point(a, -WALK.back)];
      c.floor(P4, WALK.up);
      for (const s of f.b) if (s > f.up) for (let i = 0; i < 3; i++) box(s - B.w / 2, s + B.w / 2, -WALK.wall, -0.3 * i, 0, 0.15 * (i + 1));
      if (a > 1) for (let i = 0; i < 3; i++) box(a - 0.9 + 0.3 * i, a, -WALK.back, -WALK.wall, 0, 0.15 * (i + 1));
    }
  }
  for (const w of WAYS) {
    const p = w.f.point(w.f.pass, -WALK.back), q = mid(w.a, w.b), l = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const n = [((q[1] - p[1]) / l) * (w.w / 2), (-(q[0] - p[0]) / l) * (w.w / 2)];
    const A = [p[0] + n[0], p[1] + n[1]], A2 = [q[0] + n[0], q[1] + n[1]], C = [p[0] - n[0], p[1] - n[1]], C2 = [q[0] - n[0], q[1] - n[1]];
    c.wall(A, A2, 0, top);
    c.wall(C2, C, 0, top);
    const L = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]), t = (L - w.w) / 2 / L;
    c.wall(w.a, mix(w.a, w.b, t), 0, top);
    c.wall(mix(w.b, w.a, t), w.b, 0, top);
  }
  for (const w of PLAIN) {
    if (!w.end) {
      c.wall(w.a, w.b, 0, top);
      continue;
    }
    const L = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]), s = w.end > 0 ? END.s : L - END.s, d = [(w.b[0] - w.a[0]) / L, (w.b[1] - w.a[1]) / L];
    const box = (a, b, z0, z1, y1, o) => {
      const x = (a + b) / 2, z = (z0 + z1) / 2;
      c.box({ x: w.a[0] + d[0] * x - d[1] * z, z: w.a[1] + d[1] * x + d[0] * z, w: b - a, d: z1 - z0, deg: Math.atan2(-d[1], d[0]) * DEG, y0: 0, y1, ...o });
    };
    box(0, s - END.w / 2, -WALK.wall, 0, top, { top: false });
    box(s + END.w / 2, L, -WALK.wall, 0, top, { top: false });
    for (let i = 0; i < 3; i++) box(s - END.w / 2, s + END.w / 2, -WALK.wall, -0.3 * i, 0.15 * (i + 1));
  }
  for (const b of BLOCKS) {
    c.ring(b, top, Y.eave);
    c.floor(b, Y.eave);
  }
  for (const { s } of MAIN.p) c.box({ x: MAIN.point(s)[0], z: -6.6, w: P.w, d: 12.8, y0: Y.eave, y1: Y.attic });
}
