/**
 * The Imperial Stables Department on Konyushennaya Square (V. P. Stasov, 1817–1823, over walls of 1720–1723) with the church of the
 * Holy Face, where Pushkin's funeral was held on 1 February 1837. Dossier: docs/style/landmarks.md §4.3 (row `imperial-stables`).
 * The church block stands in the middle of two low ranges: a smooth ground floor with the gate, over it four Ionic columns before
 * a sunk wall, a coffered niche and a relief on either side, a heavy cornice on blocks and a broad low dome.
 *
 * Measured on the frontal photograph PastVu 603157 (1986): the width of the block (29.12 m on the map) and the convergence of its
 * sides give the camera (31.7 m off, tilted 12.4 degrees), and that the heights; checked with 603158, 439000 and 1616584. Colours
 * from 1616584 (1980s) and 833821 (1997). The ranges on the Moika, the round west end and the court are copies of the two
 * photographed wings [E].
 *
 * Local frame: +z = south, onto the square; +x = east; y = 0 the pavement.
 */
import { hipBand, upTri } from '../../../world/landmark/ext/nevsky/roof.js';
import { onRun } from '../../../world/landmark/ext/south-west/common.js';

export const meta = {
  id: 'imperial-stables',
  name: 'Конюшенное ведомство и церковь Спаса Нерукотворного Образа',
  replaces: [-7033683],
  at: { e: 593.87, n: 283.87 },
  facing: 192.33,
  ground: 'curb',
  radius: 150,
  height: 30,
  midTo: 500,
  flood: { color: '#FFE2BC', strength: 0.4 },
  glass: { use: 'state', look: [70, 25, 25, 25] },
  studio: { detail: [8, 8, 30, 24, 14, 12] },
};

/** Heights over the pavement. */
export const Y = {
  gate: 3.5, belt: 4.2, floor: 5.0, capital: 14.65, arch: 15.3, frieze: 17.0, eave: 18.3, attic: 18.95, drum: 20.9, dome: 25.5, // the church
  wall: 8.35, wingEave: 9.3, ridge: 11.6, court: 8.6, // the ranges
};
const FRONT = 30, HALF = 14.56, SUNK = 1.0, HOLE = 7.75, BACK = 8.65, DOME = [0.74, 19.16, 7.7];
/** The four columns and the five bays between them, from the axis. */
export const COLUMNS = [-4.87, -1.62, 1.62, 4.87], BAYS = [-6.5, -3.25, 0, 3.25, 6.5];

function materials(k) {
  const K = k.KIND, T = k.PATTERN, wall = '#D8A58A', white = '#ECE5D8';
  return {
    wall: k.mat(K.plaster, wall),
    sunk: k.mat(K.plaster, wall, { ao: 0.8 }),
    smooth: k.mat(K.plaster, '#DCAD94'),
    brick: k.mat(K.plaster, '#C98B72'),
    joint: k.mat(K.plaster, '#EBD9C8'),
    yard: k.mat(K.plaster, '#D3A287', { flood: 0 }),
    white: k.mat(K.plaster, white),
    conch: k.mat(K.plaster, white, { ao: 0.8 }),
    relief: k.mat(K.plaster, '#EFE9DC'),
    plinth: k.mat(K.stone, '#9A958C', { pattern: T.ashlar, param: 45 }),
    roof: k.mat(K.roof, '#5D7F70', { pattern: T.seams, param: 60, flood: 0 }),
    dome: k.mat(K.roof, '#9FB3A6', { pattern: T.seams, param: 90 }),
    metal: k.mat(K.roof, '#6E8478'),
    frame: k.mat(K.wood, '#4A3A30'),
    door: k.mat(K.wood, '#4E3A2C'),
    pipe: k.mat(K.flat, '#A9705A'),
    cross: k.mat(K.gold, '#D9B24C'),
  };
}

const arched = (M) => ({ w: 1.4, h: 2.5, sill: 0.45, head: 'round', bars: [2, 3], frameMat: M.frame, reveal: 0.32, lit: 0.3 });
const upper = (M) => ({ w: 1.25, h: 2.15, sill: 0.2, bars: [2, 3], frameMat: M.frame, reveal: 0.26, lit: 0.3 });

/** The low ranges round the court. */
function ranges(g, M, k, ring, hole) {
  // from the east side of the church round the whole block to its west side
  const i0 = ring.findIndex((p) => Math.abs(p[0] - 14.56) < 0.2 && Math.abs(p[1] - 28.9) < 0.3), n = ring.length, path = [];
  for (let i = 0; i < n - 2; i++) path.push(ring[(i0 + i) % n]);
  const len = (i) => Math.hypot(path[i + 1][0] - path[i][0], path[i + 1][1] - path[i][1]), segments = {};
  for (let i = 0; i < path.length - 1; i++) if (len(i) < 2.6) segments[i] = { blank: true };
  const plain = upper(M), hood = { ...plain, pediment: { type: 'cornice', h: 0.26, proj: 0.24, gap: 0.24, brackets: true } };
  const f = g.facade({
    path, bay: 3.75, margin: 0.5, segments, trimMat: M.white,
    plinth: { h: 0.55, proj: 0.08, mat: M.plinth },
    storeys: [
      { h: 4.2 - 0.55, mat: M.brick, window: arched(M), belt: { h: 0.62, proj: 0.12 } },
      { h: Y.wall - 4.2, mat: M.wall, window: plain },
    ],
    cornice: { h: Y.wingEave - Y.wall, proj: 0.6 },
    each: ({ seg, bay, bays, storey }) => {
      if (storey === 1) return bay % 6 === 2 ? null : bay % 2 ? hood : plain;
      return undefined;
    },
  });
  if (g.near) for (const s of f.segments) {
    if (!s.centres.length || s.len < 2.6) continue;
    const y0 = 0.62, y1 = 3.62, row = 0.5, r = 0.7, crown = 3.5, spring = crown - r, out = r + 0.42;
    const stones = g.part((p) => {
      p.mat(M.joint);
      const t = 0.022, z = 0.012, a = s.bw / 2;
      for (let y = y0, j = 0; y < y1 + 0.01; y += row, j++) {
        const dy = y - spring, in0 = y <= spring ? r : Math.sqrt(Math.max(0, out * out - dy * dy));
        if (in0 < a) for (const q of [-1, 1]) {
          const x0 = q < 0 ? -a : in0, x1 = q < 0 ? -in0 : a;
          p.quad([x0, y - t, z], [x1, y - t, z], [x1, y + t, z], [x0, y + t, z]);
          const v = q * (j % 2 ? 1.22 : 1.62);
          if (y + row < y1 + 0.02) p.quad([v - t, y, z], [v + t, y, z], [v + t, y + row, z], [v - t, y + row, z]);
        }
      }
      // the wedge stones of the arch
      for (let i = 0; i <= 8; i++) {
        const b = (Math.PI * i) / 8, c = Math.cos(b), d = Math.sin(b), nx = -d * t, ny = c * t;
        p.quad([r * c - nx, spring + r * d - ny, z + 0.004], [out * c - nx, spring + out * d - ny, z + 0.004], [out * c + nx, spring + out * d + ny, z + 0.004], [r * c + nx, spring + r * d + ny, z + 0.004]);
      }
    });
    // every sixth window of the upper floor is a blind one
    const blind = g.part((p) => { p.mat(M.sunk).box({ w: 1.25, h: 2.1, d: 0.02, y: 4.4, z: 0.01, open: 'k' }); p.mat(M.wall); for (const q of [-1, 1]) p.box({ w: 0.1, h: 2.1, d: 0.06, x: q * 0.675, y: 4.4, z: 0.03, open: 'k' }); p.box({ w: 1.45, h: 0.1, d: 0.06, y: 6.5, z: 0.03, open: 'k' }).box({ w: 1.6, h: 0.12, d: 0.14, y: 4.28, z: 0.07, open: 'k' }); });
    s.frame(() => { s.centres.forEach((x, i) => { g.put(stones, x, 0, 0); if (i % 6 === 2) g.put(blind, x, 0, 0); }); });
  }
  if (g.near) {
    const pipe = g.part((p) => p.mat(M.pipe).tube({ path: [[0, Y.wingEave - 0.1, 0.55], [0, Y.wingEave - 0.5, 0.5], [0, Y.wall - 0.5, 0.14], [0, 0.4, 0.14], [0, 0.25, 0.4]], r: 0.075, segments: 6 }));
    for (const s of f.segments) if (s.len > 30) s.frame(() => { for (let i = 0; i <= s.bays; i += 4) g.put(pipe, Math.min(s.len - 0.3, s.margin + i * s.bw + 0.05), 0, 0); });
  }
  // the court
  const near = (p) => Math.abs(p[0]) < 15.4 && p[1] > 5, church = hole.map((p, i) => near(p) && near(hole[(i + 1) % hole.length]));
  const walls = Object.fromEntries(church.flatMap((c, i) => (c ? [[i, { blank: true }]] : [])));
  g.withLod('far', () => g.facade({ path: hole, closed: true, segments: walls, bay: 3.75, margin: 0.4, storeys: [{ h: 4.6, mat: M.yard, window: { w: 1.4, h: 2.5, sill: 1.0 } }, { h: Y.court - 4.6, mat: M.yard, window: { w: 1.2, h: 2.0, sill: 0.6 } }], trimMat: M.yard }));
  // one roof on a ridge half way between the street and the court
  const under = ring.map((p) => (Math.abs(p[0]) < 14.7 && p[1] > 29.5 ? [p[0], 25] : p)); // it ends inside the church
  const eave = k.offsetPath(under, true, 0.6), inner = k.offsetPath(hole, true, 0.4);
  const away = k.offsetPath(hole, true, -1);
  const ridge = hole.map((p, i) => {
    const dx = away[i][0] - p[0], dz = away[i][1] - p[1], l = Math.hypot(dx, dz), ux = dx / l, uz = dz / l;
    let t = 40;
    ring.forEach((a, j) => {
      const b = ring[(j + 1) % n], ex = b[0] - a[0], ez = b[1] - a[1], det = ex * uz - ez * ux;
      if (Math.abs(det) < 1e-9) return;
      const w = (ex * (a[1] - p[1]) - ez * (a[0] - p[0])) / det, v = (ux * (a[1] - p[1]) - uz * (a[0] - p[0])) / det;
      if (w > 0 && v >= 0 && v <= 1 && w < t) t = w;
    });
    return [p[0] + (ux * t) / 2, p[1] + (uz * t) / 2];
  });
  g.mat(M.roof);
  hipBand(g, eave, ridge, Y.wingEave, Y.ridge);
  const at = (p, y) => [p[0], y, p[1]];
  inner.forEach((a, i) => { if (church[i]) return; const j = (i + 1) % inner.length; upTri(g, at(a, Y.court), at(inner[j], Y.court), at(ridge[j], Y.ridge)); upTri(g, at(a, Y.court), at(ridge[j], Y.ridge), at(ridge[i], Y.ridge)); });
  // the taller block in the middle of the range on the Moika
  const mid = [[-11.5, -32.6], [5.3, -32.5], [5.5, -36.9], [10.2, -54.4], [5.2, -57], [-10.1, -57.6], [-15.8, -54], [-11.4, -36.1]];
  g.facade({ path: mid, closed: true, y: Y.wall - 0.2, bay: 3.75, margin: 0.4, storeys: [{ h: 4.2, mat: M.wall, window: g.far ? { w: 1.2, h: 1.8, sill: 1.4 } : { w: 1.2, h: 1.8, sill: 1.4, bars: [2, 2], frameMat: M.frame, reveal: 0.2 } }], cornice: { h: 0.75, proj: 0.6 }, trimMat: M.white });
  g.mat(M.roof);
  k.offsetPath(mid, true, 0.6).forEach((a, i, r) => upTri(g, at(a, 13.1), at(r[(i + 1) % r.length], 13.1), [-3.2, 15.2, -45]));
  if (g.far) return;
  const stack = g.part((p) => { p.mat(M.joint).box({ w: 1.1, h: 1.9, d: 0.7, open: 'b' }); p.mat(M.metal).box({ w: 1.3, h: 0.1, d: 0.9, y: 1.9 }); });
  for (const s of f.segments) if (s.len > 40) onRun(g, s.a, s.b, (l) => { for (let x = 9; x < l - 4; x += 16) g.put(stack, x, Y.ridge - 1.5, -4.2); });
}

/** The front of the church. */
function front(g, M, k) {
  const z = FRONT;
  g.push().at(0, 0, z);
  // ground floor: gate, two windows, two doors
  const gate = { x: 0, y: 0, w: 2.9, h: Y.gate }, lights = [-6.7, 6.7].map((x) => ({ x, y: 0.8, w: 1.3, h: 2.7 })), doors = [-11.2, 11.2].map((x) => ({ x, y: 0.35, w: 1.6, h: 3.1 }));
  g.mat(M.smooth);
  k.wallOpenings(g, { x0: -HALF, y0: 0, w: 2 * HALF, h: Y.belt, holes: g.far ? [gate] : [gate, ...lights, ...doors], depth: g.far ? 0 : 0.35 });
  g.mat(M.door).quad([-1.45, 0, -0.9], [1.45, 0, -0.9], [1.45, Y.gate, -0.9], [-1.45, Y.gate, -0.9]);
  if (g.near) {
    g.mat(M.sunk);
    for (const s of [-1, 1]) g.box({ w: 0.1, h: Y.gate, d: 0.6, x: s * 1.42, z: -0.62 });
    g.mat(M.door);
    for (const s of [-1, 1]) for (const [y, h] of [[0.2, 1.3], [1.65, 1.6]]) g.box({ w: 1.1, h, d: 0.07, x: s * 0.72, y, z: -0.88, open: 'k' });
    g.mat(M.white).box({ w: 0.6, h: 1.0, d: 0.06, x: 3.7, y: 1.7, z: 0.03, open: 'k' }); // the tablet
  }
  if (!g.far) {
    for (const q of lights) g.mat(M.white).window({ ...q, bars: [2, 4], frameMat: M.frame, reveal: 0.2, z: 0 });
    for (const q of doors) { g.mat(M.white).door({ ...q, transom: 0.7, leaves: 2, mat: M.door, reveal: 0.22, z: 0 }); g.mat(M.plinth).box({ w: 2.3, h: 0.34, d: 0.9, x: q.x, z: 0.45, open: 'kb' }); }
  }
  g.mat(M.plinth);
  for (const [a, b] of [[-HALF - 0.05, -1.45], [1.45, HALF + 0.05]]) g.box({ w: b - a, h: 0.34, d: 0.06, x: (a + b) / 2, z: 0.03, open: 'k' });

  // upper storeys: the two ends with niche and relief, the wall between them a metre back
  const niche = { w: 3.4, h: 5.85, y: Y.floor }, top = Y.arch - 0.6;
  for (const s of [-1, 1]) {
    const x0 = s < 0 ? -HALF : HOLE, x = s * 11.2;
    g.mat(M.wall);
    k.wallOpenings(g, { x0, y0: Y.floor, w: HALF - HOLE, h: top - Y.floor, holes: [{ x, y: niche.y, w: niche.w, h: niche.h, head: 'round' }], depth: g.far ? 0 : 0.35 });
    g.mat(M.wall);
    g.niche({ x, y: niche.y, w: niche.w, h: niche.h, z: g.far ? 0 : -0.35, depth: 1.25, floor: true });
    if (g.near) { // the coffers of the conch
      const r = 1.69, ys = niche.y + niche.h - r, dz = 1.25 / 1.7;
      g.mat(M.conch);
      const P = (a, b) => [x + r * Math.cos(b) * Math.cos(a), ys + r * Math.sin(b), -0.36 - r * Math.cos(b) * Math.sin(a) * dz];
      const D = Math.PI / 180;
      for (let i = 0; i <= 7; i++) { const a = (180 / 7) * i; g.tube({ path: Array.from({ length: 6 }, (_, j) => P(a * D, (j * 15 + 4) * D)), r: 0.07, segments: 4 }); }
      for (const b of [3, 24, 45, 64]) g.tube({ path: Array.from({ length: 11 }, (_, j) => P((180 / 10) * j * D, b * D)), r: 0.06, segments: 4 });
      for (const q of [-1, 1]) g.box({ w: 0.3, h: 0.22, d: 0.5, x: x + q * 1.62, y: ys - 0.2, z: -0.45, open: 'k' });
    } else if (!g.far) { g.mat(M.conch); }
    if (!g.far) {
      // the window with its own little order in the niche
      g.push().at(x, 0, -0.95).mat(M.white);
      g.box({ w: 2.5, h: 0.62, d: 0.5, y: 8.5, z: -0.05, open: 'k' });
      if (g.near) { g.sweep({ path: [[-1.3, -0.3], [-1.3, 0.22], [1.3, 0.22], [1.3, -0.3]], y: 8.98, profile: [[0, 0], [0.16, 0.12], [0.2, 0.26], [0, 0.3]], caps: true }); for (const q of [-1, 1]) g.box({ w: 0.26, h: 3.5, d: 0.3, x: q * 1.08, y: Y.floor, z: 0, open: 'k' }); }
      g.mat(M.wall).box({ w: 1.95, h: 3.5, d: 0.12, y: Y.floor, z: -0.04, open: 'k' });
      g.mat(M.white).window({ w: 1.45, h: 2.55, y: 5.55, bars: [2, 3], frameMat: M.frame, reveal: -0.04, z: 0.03, sill: { h: 0.12, proj: 0.12 } });
      g.pop();
      g.mat(M.relief).relief({ w: 4.0, h: 1.65, x, y: 12.15, z: 0.02, figures: 7, seed: s + 3, frame: 0.1, depth: 0.16 });
    } else { g.mat(M.white).quad([x - 2, 12.15, 0.03], [x + 2, 12.15, 0.03], [x + 2, 13.8, 0.03], [x - 2, 13.8, 0.03]); }
    // the cheek of the sunk wall
    const xc = s * HOLE, q = s > 0 ? [[xc, 0], [xc, -SUNK]] : [[xc, -SUNK], [xc, 0]];
    g.mat(M.wall).quad([xc, Y.floor, q[1][1]], [xc, Y.floor, q[0][1]], [xc, top, q[0][1]], [xc, top, q[1][1]]);
  }
  const big = BAYS.map((x) => ({ x, y: 5.35, w: 1.4, h: 3.55, head: 'round' })), small = BAYS.map((x) => ({ x, y: 11.65, w: 1.12, h: 1.72 }));
  g.mat(M.sunk);
  k.wallOpenings(g, { x0: -HOLE, y0: Y.floor, w: 2 * HOLE, h: top - Y.floor, holes: g.far ? [] : [...big, ...small], depth: 0, z: -SUNK });
  g.mat(M.white).quad([-HOLE, Y.floor, 0], [HOLE, Y.floor, 0], [HOLE, Y.floor, -SUNK], [-HOLE, Y.floor, -SUNK]);
  g.quad([-HOLE, top, -SUNK], [HOLE, top, -SUNK], [HOLE, top, 0], [-HOLE, top, 0]);
  if (g.far) { g.mat(k.M.glass); for (const q of [...big, ...small]) g.quad([q.x - q.w / 2, q.y, 0.03 - SUNK], [q.x + q.w / 2, q.y, 0.03 - SUNK], [q.x + q.w / 2, q.y + q.h, 0.03 - SUNK], [q.x - q.w / 2, q.y + q.h, 0.03 - SUNK]); }
  else {
    for (const q of big) g.mat(M.white).window({ ...q, bars: [3, 4], frameMat: M.frame, reveal: 0.2, z: -SUNK, surround: { type: 'band', w: 0.3, proj: 0.08 }, imposts: true });
    for (const q of small) g.mat(M.white).window({ ...q, bars: [2, 2], frameMat: M.frame, reveal: 0.16, z: -SUNK, surround: { type: 'band', w: 0.28, proj: 0.07 }, sill: { h: 0.1, proj: 0.1 } });
  }
  const col = g.part((p) => p.mat(M.white).column({ order: 'ionic', h: Y.capital - Y.floor, d: 1.12, plinth: false }));
  for (const x of COLUMNS) g.put(col, x, Y.floor, -0.42);
  g.pop();
}

/** The rest of the church block: plain sides, belt, entablature, roof, dome, the round stair and the apse. */
function block(g, M, k) {
  const ring = [[-HALF, BACK], [-HALF, FRONT], [HALF, FRONT], [HALF, BACK]], sides = [[ring[0], ring[1]], [ring[2], ring[3]], [ring[3], ring[0]]];
  for (const [a, b] of sides) onRun(g, a, b, (l) => {
    const back = l > 25, y0 = 0;
    g.mat(back ? M.yard : M.wall).quad([0, y0, 0], [l, y0, 0], [l, Y.arch - 0.6, 0], [0, Y.arch - 0.6, 0]);
    if (g.far) return;
    const xs = back ? BAYS : [l * 0.3, l * 0.7];
    for (const x of xs) {
      const cx = back ? l / 2 + x : x;
      g.mat(M.white).window({ w: 1.12, h: 1.72, x: cx, y: 11.65, bars: [2, 2], frameMat: M.frame, reveal: -0.03, z: 0.02, surround: { type: 'band', w: 0.2, proj: 0.05 } });
      if (back) { g.window({ w: 1.4, h: 3.2, x: cx, y: 5.6, bars: [2, 4], frameMat: M.frame, reveal: -0.03, z: 0.02 }); g.window({ w: 1.4, h: 2.4, x: cx, y: 1.0, bars: [2, 3], frameMat: M.frame, reveal: -0.03, z: 0.02 }); }
    }
  });
  const front3 = [[-HALF, FRONT - 1.3], [-HALF, FRONT], [HALF, FRONT], [HALF, FRONT - 1.3]];
  g.mat(M.white).sweep({ path: front3, y: Y.belt, profile: g.far ? [[0, 0], [0.16, 0], [0.16, 0.8], [0, 0.8]] : [[0, 0], [0.07, 0.02], [0.07, 0.3], [0.16, 0.36], [0.2, 0.52], [0.1, 0.56], [0.1, 0.8], [0, 0.8]], caps: true });
  if (g.near) { const drop = g.part((p) => p.box({ w: 0.16, h: 0.2, d: 0.14, z: 0.07, open: 'k' })); for (let i = 0; i < 24; i++) g.put(drop, -HALF + 0.6 + i * 1.215, Y.belt + 0.06, FRONT); }
  // entablature: a white band, a frieze in the colour of the wall, a cornice on blocks
  g.mat(M.white).sweep({ path: ring, closed: true, y: Y.arch - 0.62, profile: [[0, 0], [0.1, 0], [0.1, 0.5], [0.2, 0.55], [0.2, 0.68], [0, 0.7]] });
  g.mat(M.wall).wall({ path: ring, closed: true, y: Y.arch + 0.08, h: Y.frieze - Y.arch - 0.08 });
  g.mat(M.white).sweep({ path: ring, closed: true, y: Y.frieze, profile: g.far ? [[0, 0], [1.1, 0.7], [1.15, 1.3], [0, 1.3]] : [[0, 0], [0.1, 0.03], [0.14, 0.62], [0.98, 0.66], [1.0, 0.98], [1.15, 1.14], [1.15, 1.3], [0, 1.3]] });
  if (!g.far) {
    const cube = g.part((p) => p.box({ w: 0.36, h: 0.36, d: 0.72, z: 0.46, open: 'kt' }));
    ring.forEach((a, i) => onRun(g, a, ring[(i + 1) % 4], (l) => { const c = Math.round(l / 1.16); for (let j = 0; j < c; j++) g.put(cube, ((j + 0.5) * l) / c, Y.frieze + 0.29, 0); }));
  }
  const eave = k.offsetPath(ring, true, 1.15), low = k.offsetPath(ring, true, -0.7);
  g.mat(M.metal);
  hipBand(g, eave, low, Y.eave, Y.eave + 0.12);
  g.mat(M.metal).wall({ path: low, closed: true, y: Y.eave + 0.1, h: Y.attic - Y.eave });
  // a flat hipped roof up to the foot of the dome
  const [cx, cz, r] = DOME, n = g.seg(40, 20, 12), circle = (q) => Array.from({ length: n }, (_, i) => { const a = (i / n) * 2 * Math.PI; return [cx + q * Math.sin(a), cz + q * Math.cos(a)]; });
  g.mat(M.dome);
  const foot = circle(r + 0.3), hw = HALF - 0.7, za = BACK + 0.7, zb = FRONT - 0.7;
  const edge = (p) => { const dx = p[0] - cx, dz = p[1] - cz, t = Math.min(Math.abs(dx) < 1e-6 ? 1e9 : (dx > 0 ? hw - cx : -hw - cx) / dx, Math.abs(dz) < 1e-6 ? 1e9 : (dz > 0 ? zb - cz : za - cz) / dz); return [cx + dx * t, cz + dz * t]; };
  const corners = [[-hw, za], [-hw, zb], [hw, za], [hw, zb]];
  foot.forEach((p, i) => {
    const q = foot[(i + 1) % n], P = edge(p), Q = edge(q), lowAt = (e) => [e[0], Y.attic + 0.08, e[1]], top = (e) => [e[0], Y.drum, e[1]];
    const turn = Math.abs(P[0] - Q[0]) > 1e-6 && Math.abs(P[1] - Q[1]) > 1e-6 ? corners.find((c) => (Math.abs(c[0] - P[0]) < 1e-6 && Math.abs(c[1] - Q[1]) < 1e-6) || (Math.abs(c[0] - Q[0]) < 1e-6 && Math.abs(c[1] - P[1]) < 1e-6)) : null;
    if (turn) { upTri(g, lowAt(P), lowAt(turn), top(p)); upTri(g, lowAt(turn), lowAt(Q), top(p)); }
    else upTri(g, lowAt(P), lowAt(Q), top(p));
    upTri(g, lowAt(Q), top(q), top(p));
  });
  g.push().at(cx, 0, cz);
  g.mat(M.dome).lathe({ profile: [[r + 0.3, Y.drum - 0.02], [r + 0.25, Y.drum + 0.35], [r, Y.drum + 0.42], [r, Y.drum + 0.5]], segments: n });
  g.dome({ type: 'hemisphere', r, h: Y.dome - Y.drum - 0.5, y: Y.drum + 0.5, ribs: g.near ? 24 : 0, ribW: 0.05, ribMat: M.metal, segments: n });
  g.mat(M.metal).cyl({ r: 0.35, h: 0.6, y: Y.dome - 0.1, segments: g.seg(12, 8, 6) });
  g.mat(M.cross).cross({ type: 'orthodox', h: 4.3, y: Y.dome + 0.4, ball: 0.32 });
  g.pop();
  if (!g.far) {
    const stack = g.part((p) => { p.mat(M.joint).box({ w: 1.5, h: 1.8, d: 0.9, open: 'b' }); p.mat(M.metal).box({ w: 1.7, h: 0.12, d: 1.1, y: 1.8 }); });
    for (const [x, z] of [[-6.6, FRONT - 3], [6.6, FRONT - 3], [-12, 20], [12.4, 22]]) g.put(stack, x, Y.attic - 0.3, z);
  }
  // the round stair behind the north-east corner
  g.push().at(10.06, 0, 10.9).mat(M.wall).drum({ r: 2.3, h: 3.9, y: 18.1, n: 8, window: g.near ? { w: 0.75, h: 1.7, sill: 1.1, bars: [1, 2], frameMat: M.frame } : false, cornice: { h: 0.35, proj: 0.5 }, trimMat: M.white });
  g.mat(M.metal).lathe({ profile: [[2.2, 21.95], [2.85, 22.0], [2.8, 22.08], [0.01, 22.85]], segments: g.seg(28, 16, 10) });
  g.pop();
  // the apse of the altar on the east side, over the roof of the range
  g.push().at(HALF, 0, 20.5);
  g.mat(M.wall).lathe({ profile: [[3.0, 8.4], [3.0, 11.0]], segments: g.seg(24, 14, 8), start: 0, sweep: 180 });
  g.mat(M.dome).lathe({ profile: [[3.25, 11.0], [3.2, 11.15], [2.95, 11.9], [2.3, 12.9], [1.3, 13.6], [0.01, 13.9]], segments: g.seg(24, 14, 8), start: 0, sweep: 180 });
  g.pop();
}

export function build(k, env) {
  const g = k.geo(env), M = materials(k), o = env.outline();
  ranges(g, M, k, o.ring, o.holes[0]);
  front(g, M, k);
  block(g, M, k);
  return g;
}

export function collision(c) {
  c.osm();
}
