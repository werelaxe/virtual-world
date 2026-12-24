/**
 * The barracks of the Pavlovsky Guards Regiment on the Field of Mars (V. P. Stasov, 1817–1819; Lenenergo in the 20th century).
 * Dossier: docs/style/landmarks.md §4.2 (row `pavlovsky-barracks`).
 *
 * The front of 150 m closes the west side of the square: in the middle twelve Doric columns over an arcade of eleven arches with a
 * stepped attic full of arms, at each end six columns under a pediment, nine bays of windows between. Measured on the photographs of
 * 1880 (the middle, straight on; scale 0.029 m per pixel from the pitch of 3.9 m), 1937, 1964, 1996 and 1997; they agree to about
 * 0.3 m. The other three sides and the courts repeat the wings [E]. The inscription is the one of 1818, as on the photograph of 1880
 * and as Lenenergo's own name no longer stands there [E].
 *
 * Local frame: +z = out onto the Field of Mars (azimuth 69°), +x = north, towards Millionnaya Street; y = 0 the pavement.
 */
import { hipBand } from '../../../world/landmark/ext/nevsky/roof.js';
import { onRun } from '../../../world/landmark/ext/south-west/common.js';

export const meta = {
  id: 'pavlovsky-barracks',
  name: 'Казармы Павловского полка',
  replaces: [-7033586],
  at: { e: 657.19, n: 517.47 },
  facing: 69.21,
  ground: 'curb',
  radius: 104,
  height: 28,
  midTo: 650,
  flood: { color: '#FFE6BE', strength: 0.6 },
  glass: { use: 'state', look: [150, 22, 14, 40] },
  studio: { detail: [0, 10, 62, 34, 12, 8] },
};

const F = 60; // the plane of the front
/** Heights over the pavement. */
const Y = { plinth: 1.6, impost: 4.75, crown: 5.86, belt: 7.3, floor: 7.4, cols: 7.62, capital: 16.1, ent: 18.5, wall: 16.4, eave: 17.9, ridge: 20.3 };
/** The three porticoes: middle, number of bays, pitch, how far they stand before the wall. */
export const PORTICOES = [{ x: 0, n: 11, bw: 3.9, main: true }, { x: -64.3, n: 5, bw: 3.45 }, { x: 64.3, n: 5, bw: 3.45 }];
const COURT = Y.ridge - 0.9; // the eaves of the courts
const OUT = 2.0, WING = [23.25, 53.7], END = 74.87;
const half = (p) => (p.n * p.bw) / 2 + 0.88;

function materials(k) {
  const K = k.KIND, T = k.PATTERN, wall = '#E0BF78', white = '#F0ECE0';
  return {
    wall: k.mat(K.plaster, wall),
    stone: k.mat(K.plaster, wall, { pattern: T.ashlar, param: 58 }),
    niche: k.mat(K.plaster, wall, { ao: 0.75 }),
    yard: k.mat(K.plaster, '#D8BE85', { flood: 0 }),
    white: k.mat(K.plaster, white),
    shade: k.mat(K.plaster, white, { ao: 0.6 }),
    attic: k.mat(K.plaster, '#EADFC2'),
    arms: k.mat(K.plaster, '#F4F0E4'),
    base: k.mat(K.stone, '#4B5A50'),
    plinth: k.mat(K.stone, '#8C8A85', { pattern: T.ashlar, param: 80 }),
    step: k.mat(K.stone, '#94918B'),
    frame: k.mat(K.wood, '#4B4038'),
    door: k.mat(K.wood, '#4A3426'),
    pipe: k.mat(K.flat, '#D8B25F'),
    metal: k.mat(K.roof, '#8B9493'),
    roof: k.mat(K.roof, '#8A5A48', { pattern: T.seams, param: 60, flood: 0.1 }),
    stack: k.mat(K.plaster, '#C9A05A', { flood: 0 }),
    dark: k.mat(K.flat, '#2A2C2E'),
    letters: k.mat(K.flat, '#6B5536'),
    pole: k.mat(K.iron, '#55585A'),
  };
}

const arcWin = (M) => ({ w: 1.28, h: 3.32, sill: 0.22, head: 'round', bars: [2, 4], frameMat: M.frame, reveal: 0.3, lit: 0.3 });
const midWin = (M) => ({ w: 1.25, h: 2.35, sill: 0.82, bars: [2, 3], frameMat: M.frame, reveal: 0.26, lit: 0.3 });
const topWin = (M) => ({ w: 1.2, h: 2.05, sill: 0.92, bars: [2, 3], frameMat: M.frame, reveal: 0.26, lit: 0.3 });
const pedimented = (M) => ({ ...midWin(M), surround: { type: 'architrave', w: 0.2, proj: 0.07 }, pediment: { type: 'triangle', h: 0.5, proj: 0.3, gap: 0.24, brackets: true }, sill: 0.82 });

/** The ring of the block with the ends of the porticoes marked on the front. */
function walls(ring) {
  const path = [], kinds = [];
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const front = Math.abs(a[1] - F) < 0.2 && Math.abs(b[1] - F) < 0.2 && len > 100;
    path.push(a);
    if (!front) { kinds.push({ kind: len > 5 ? 'side' : 'blank', len }); return; }
    for (const x of [-WING[1], -WING[0], WING[0], WING[1]]) path.push([x, F]);
    kinds.push({ kind: 'end', p: 1 }, { kind: 'wing' }, { kind: 'main', p: 0 }, { kind: 'wing' }, { kind: 'end', p: 2 });
  });
  return { path, kinds };
}

function shell(g, M, ring, holes) {
  const { path, kinds } = walls(ring), segments = {};
  kinds.forEach((s, i) => {
    if (s.kind === 'blank') segments[i] = { blank: true };
    else if (s.kind === 'wing') segments[i] = { bays: 9 };
    else if (s.p === undefined) segments[i] = { bay: 3.4, margin: 0.6 };
    else {
      const p = PORTICOES[s.p], w = p.n * p.bw, len = Math.abs(path[(i + 1) % path.length][0] - path[i][0]);
      segments[i] = { bays: p.n, margin: (len - w) / 2 };
    }
  });
  const arched = arcWin(M), plain = midWin(M), rich = pedimented(M), door = { w: 1.9, h: 3.7, head: 'round', mat: M.door, reveal: 0.3, y: 0 };
  const f = g.facade({
    path, closed: true, bay: 3.4, segments, trimMat: M.white,
    plinth: { h: Y.plinth, proj: 0.1, mat: M.plinth },
    storeys: [
      { h: Y.belt - Y.plinth, mat: M.stone, window: arched, belt: { h: 0.42, proj: 0.14 } },
      { h: 4.7, mat: M.wall, window: rich },
      { h: Y.wall - Y.belt - 4.7, mat: M.wall, window: topWin(M) },
    ],
    cornice: { h: Y.eave - Y.wall, proj: 0.85, modillions: g.near, entablature: true, order: 'doric', triglyphs: true },
    each: ({ seg, bay, storey }) => {
      const p = kinds[seg].p === undefined ? null : PORTICOES[kinds[seg].p];
      if (storey === 0 && p && bay === (p.n - 1) / 2) return { door };
      if (storey === 1 && (p || kinds[seg].kind === 'side')) return kinds[seg].kind === 'side' ? { ...rich, pediment: { type: 'cornice', h: 0.22, proj: 0.24, gap: 0.2 } } : plain;
      return undefined;
    },
  });
  // the courts, seen from the air only
  const st = (h, wh) => ({ h, mat: M.yard, window: { w: 1.2, h: wh, sill: (h - wh) * 0.5 } });
  g.withLod('far', () => holes.forEach((h) => g.facade({ path: h, closed: true, bay: 3.4, storeys: [st(6.4, 2.6), st(5.4, 2.2), st(COURT - 11.8, 2.0)], trimMat: M.yard })));
  if (g.far) return;
  /* what the photographs show of a bay: the white arch with its fan of three stones, the band between the arches, the cellar light */
  const stones = g.part((p) => fan(p, M, 1.28 / 2 + 0.5, 5.12 - Y.plinth + 0.36, Y.belt - 0.42 - Y.plinth));
  const arch = g.part((p) => {
    if (p.near) {
      const r = 0.64 + 0.5, spring = 3.54 - 0.64, pts = [];
      for (let i = 0; i <= 10; i++) { const a = Math.PI - (Math.PI * i) / 10; pts.push([Math.cos(a) * r, spring + Math.sin(a) * r]); }
      p.mat(M.white).sweepV({ path: pts, profile: [[0, 0], [0.07, 0], [0.07, 0.16], [0, 0.2]], z: 0, caps: true });
    }
    p.mat(M.dark).quad([-0.62, 0.28 - Y.plinth, 0.115], [0.62, 0.28 - Y.plinth, 0.115], [0.62, 0.92 - Y.plinth, 0.115], [-0.62, 0.92 - Y.plinth, 0.115]);
  });
  for (const s of f.segments) {
    const kind = kinds[s.index].kind;
    if (kind === 'blank') continue;
    if (kind === 'side') { if (g.near) s.frame(() => { for (const x of s.centres) g.put(arch, x, Y.plinth, 0); }); continue; }
    s.frame(() => {
      if (kind !== 'wing') return;
      for (const x of s.centres) { g.put(arch, x, Y.plinth, 0); g.put(stones, x, Y.plinth, 0); }
      const e = [0, ...s.centres.flatMap((x) => [x - 1.32, x + 1.32]), s.len];
      if (g.near) for (let i = 0; i < e.length; i += 2) if (e[i + 1] - e[i] > 0.1) g.mat(M.white).box({ w: e[i + 1] - e[i], h: 0.18, d: 0.08, x: (e[i] + e[i + 1]) / 2, y: Y.impost - 0.15, z: 0.04, open: 'k' });
    });
  }
  if (!g.near) return;
  const pipe = g.part((p) => {
    p.mat(M.pipe).tube({ path: [[0, Y.eave - 0.25, 0.75], [0, Y.eave - 0.7, 0.66], [0, Y.wall - 0.5, 0.15], [0, 1.0, 0.15], [0, 0.35, 0.24], [0, 0.25, 0.42]], r: 0.085, segments: 7 });
    for (const y of [3, 6, 9, 12, 15]) p.cyl({ r: 0.11, h: 0.08, y, z: 0.15, segments: 7 });
  });
  for (const s of f.segments) if (kinds[s.index].kind === 'wing') s.frame(() => { for (const i of [0, 3, 6, 9]) g.put(pipe, s.margin + i * s.bw + (i === 0 ? 0.35 : i === 9 ? -0.35 : 0), 0, 0); });
}

/** The three white stones over the crown of an arch: `r` = half its width with the moulding, `y0` its crown, `y1` the belt. */
function fan(g, M, r, y0, y1) {
  if (!g.near) { g.mat(M.white).quad([-0.24, y0 - 0.2, 0.05], [0.24, y0 - 0.2, 0.05], [0.36, y1, 0.05], [-0.36, y1, 0.05]); return; }
  g.mat(M.white);
  for (const [a, b, d] of [[-0.17, 0.17, 0.13], [-0.52, -0.2, 0.08], [0.2, 0.52, 0.08]]) {
    const lift = Math.abs(a + b) > 0.1 ? -0.1 : 0, k = 1.55, m = (a + b) / 2;
    g.extrude({ pts: [[m + (a - m) * 0.8, y0 - 0.22 + lift], [m + (b - m) * 0.8, y0 - 0.22 + lift], [b * k, y1], [a * k, y1]], z0: 0, z1: d });
  }
}

/** One portico: an arcade with a passage behind it, the columns on it, the entablature round three sides. */
function portico(g, M, p) {
  const h = half(p), z = F + OUT, axis = z - 0.98, w = p.n * p.bw, main = p.main, open = main ? 2.4 : 2.1, crown = main ? Y.crown : Y.crown - 0.1;
  const round = [[-h, F], [-h, z], [h, z], [h, F]];
  g.push().at(p.x, 0, 0);
  // the arcade: end piers wider than the others
  const pier = p.bw - open;
  g.mat(M.stone).arcade({ w, h: Y.belt - Y.plinth, n: p.n, pier, openH: crown - Y.plinth, depth: 0.9, y: Y.plinth, z, archivolt: { w: 0.24, proj: 0.07, mat: M.white } });
  const e = h - w / 2, side = Y.belt - Y.plinth;
  for (const s of [-1, 1]) {
    g.mat(M.stone).box({ w: e, h: side, d: OUT, x: s * (w / 2 + e / 2), y: Y.plinth, z: z - OUT / 2, open: 'tbk' });
    const zs = s > 0 ? [F, z - 0.9] : [z - 0.9, F];
    if (!g.far) g.mat(M.niche).quad([s * (w / 2), Y.plinth, zs[0]], [s * (w / 2), Y.plinth, zs[1]], [s * (w / 2), Y.belt, zs[1]], [s * (w / 2), Y.belt, zs[0]]);
  }
  // the plinth, cut by three flights of steps in the middle portico and one in the others
  const flights = main ? [-1, 0, 1] : [0], cut = [-h];
  for (const i of flights) cut.push(i * p.bw - open / 2, i * p.bw + open / 2);
  cut.push(h);
  for (let i = 0; i < cut.length; i += 2) {
    const a = cut[i], b = cut[i + 1];
    g.mat(M.plinth).box({ w: b - a + (i === 0 || i === cut.length - 2 ? 0.1 : 0), h: Y.plinth, d: OUT + 0.1, x: (a + b) / 2 + (i === 0 ? -0.05 : i === cut.length - 2 ? 0.05 : 0), z: F + OUT / 2 + 0.05, open: 'bk' });
  }
  for (const i of flights) {
    if (!g.far) g.mat(M.step).stairs({ w: open, n: 9, rise: Y.plinth / 9, run: 0.225, x: i * p.bw, z: z + 0.08, sides: false });
    else g.mat(M.step).quad([i * p.bw - open / 2, 0, z], [i * p.bw + open / 2, 0, z], [i * p.bw + open / 2, Y.plinth, F], [i * p.bw - open / 2, Y.plinth, F]);
  }
  if (!g.far) {
    const lights = g.part((q) => q.mat(M.dark).quad([-0.6, 0.28, 0], [0.6, 0.28, 0], [0.6, 0.92, 0], [-0.6, 0.92, 0]));
    const stones = g.part((q) => fan(q, M, open / 2, crown, Y.belt - 0.42));
    for (let i = 0; i < p.n; i++) {
      const x = (i + 0.5) * p.bw - w / 2;
      g.put(stones, x, 0, z);
      if (!flights.includes(i - (p.n - 1) / 2)) g.put(lights, x, 0, z + 0.115);
    }
    // the ceiling of the passage
    g.mat(M.niche).quad([-w / 2, Y.belt - 0.35, z - 0.9], [w / 2, Y.belt - 0.35, z - 0.9], [w / 2, Y.belt - 0.35, F], [-w / 2, Y.belt - 0.35, F]);
  }
  if (g.near) {
    g.mat(M.white);
    for (let i = 0; i <= p.n; i++) {
      const c = i * p.bw - w / 2, a = i === 0 ? -h : c - pier / 2, b = i === p.n ? h : c + pier / 2;
      g.box({ w: b - a + 0.1, h: 0.18, d: 0.09, x: (a + b) / 2, y: Y.impost - 0.15, z: z + 0.045, open: 'k' });
      if (i && i < p.n) g.box({ w: pier + 0.1, h: 0.18, d: 0.86, x: c, y: Y.impost - 0.15, z: z - 0.45, open: 'fk' });
    }
  }
  g.mat(M.white).sweep({ path: round, y: Y.belt - 0.42, profile: g.far ? [[0.14, 0], [0.14, 0.52], [0, 0.52]] : [[0, 0], [0.1, 0.05], [0.12, 0.2], [0.22, 0.3], [0.22, 0.52], [0, 0.52]], caps: false });
  g.mat(M.step).quad([-h - 0.2, Y.floor, z + 0.2], [h + 0.2, Y.floor, z + 0.2], [h + 0.2, Y.floor, F], [-h - 0.2, Y.floor, F]);
  // the columns; their bases are of dark stone
  const d = main ? 1.3 : 1.2, ch = Y.capital - Y.cols;
  const col = g.part((q) => {
    if (q.far) { q.mat(M.white).cyl({ r: d * 0.46, h: ch, segments: 5, caps: false }); return; }
    q.mat(M.white).column({ order: 'doric', h: ch, d, baseMat: M.base });
    q.mat(M.base).box({ w: d * 1.36, h: Y.cols - Y.floor + 0.02, d: d * 1.36, y: Y.floor - Y.cols, open: 'tb' });
  });
  for (let i = 0; i <= p.n; i++) g.put(col, i * p.bw - w / 2, Y.cols, axis);
  if (!g.far) {
    for (let i = 0; i < p.n; i++) g.mat(M.white).balustrade({ w: p.bw - d * 1.3, x: (i + 0.5) * p.bw - w / 2, z: axis + 0.1, y: Y.floor, h: 0.82, spacing: 0.24, thick: 0.18, pedestals: 0 });
    for (const s of [-1, 1]) g.mat(M.white).balustrade({ path: s < 0 ? [[-w / 2, F], [-w / 2, axis - d * 0.7]] : [[w / 2, axis - d * 0.7], [w / 2, F]], y: Y.floor, h: 0.82, spacing: 0.24, thick: 0.18, pedestals: 0 });
  }
  const eh = main ? Y.ent - Y.capital : 2.0, front = z - 0.2, hw = h - 0.2;
  const beam = [[-hw, F], [-hw, front], [hw, front], [hw, F]];
  g.mat(M.white).entablature({ path: beam, y: Y.capital, h: eh, proj: 0.95, order: 'doric', triglyphs: true, triglyphPitch: p.bw / 3, modillions: true, corniceMat: M.white, friezeMat: M.attic, parts: [0.28, 0.36, 0.36], caps: false });
  g.mat(M.shade).quad([-hw, Y.capital, F], [hw, Y.capital, F], [hw, Y.capital, front], [-hw, Y.capital, front]);
  if (main) attic(g, M, hw, front);
  else {
    // the low gable; its roof runs back into the slope of the block
    const top = Y.capital + eh, back = 9;
    g.mat(M.white).pediment({ w: 2 * hw, rise: 2.7, y: top, z: front, depth: OUT + back, roofMat: M.roof, recess: 0.3, tympanumMat: M.attic, cornice: { h: 0.7, proj: 0.8 } });
    g.mat(M.metal).box({ w: 0.62, h: 0.1, d: OUT + back + 0.7, y: top + 2.7 + 0.62, z: front + 0.75 - (OUT + back + 0.7) / 2, open: 'b' }); // the ridge
    if (!g.far) g.mat(M.dark).quad([-0.5, top + 0.75, front - 0.28], [0.5, top + 0.75, front - 0.28], [0.5, top + 1.5, front - 0.28], [-0.5, top + 1.5, front - 0.28]);
  }
  g.pop();
}

/** The attic over the twelve columns: two blocks with arms at the ends, the inscription between Victories, three steps with the trophies. */
function attic(g, M, hw, front) {
  const y = Y.ent, deep = 5;
  const block = (x0, x1, y0, y1, z, cap = 0.3, capMat = M.white) => {
    const w = x1 - x0, x = (x0 + x1) / 2, d = z - (F - deep);
    g.mat(M.attic).box({ w, h: y1 - y0 - cap, d, x, y: y0, z: z - d / 2, open: 'tb' });
    g.mat(capMat);
    if (g.far) { g.box({ w: w + 0.4, h: cap, d: d + 0.4, x, y: y1 - cap, z: z - d / 2 }); return; }
    const p = [[x0, z], [x1, z], [x1, z - d], [x0, z - d]], o = 0.3;
    g.sweep({ path: p, closed: true, y: y1 - cap, profile: [[0, 0], [o * 0.5, cap * 0.25], [o, cap * 0.55], [o, cap]] });
    g.mat(M.metal).quad([x0 - o, y1, z + o], [x1 + o, y1, z + o], [x1 + o, y1, z - d - o], [x0 - o, y1, z - d - o]);
  };
  g.mat(M.metal).quad([-hw - 0.9, y + 0.01, front + 0.9], [hw + 0.9, y + 0.01, front + 0.9], [hw + 0.9, y + 0.01, F - 1], [-hw - 0.9, y + 0.01, F - 1]);
  const z = front - 0.25, zm = z - 0.75, inner = hw - 8.9;
  for (const s of [-1, 1]) block(s < 0 ? -hw + 0.3 : inner, s < 0 ? -inner : hw - 0.3, y, 22.2, z, 0.5);
  block(-inner, inner, y, 21.25, zm, 0.42);
  for (const [w, t] of [[17.6, 22.05], [13.2, 22.7], [8.4, 23.4]]) block(-w / 2, w / 2, 21.25, t, zm - 0.12 - (17.6 - w) * 0.012, 0.16);
  g.mat(M.pole).cyl({ r: 0.05, r2: 0.03, h: 5, y: 23.4, z: zm - 1.6, segments: g.seg(6, 4, 3) });
  if (g.far) return;
  /* sculpture */
  const relief = (fn) => { g.push(); fn(); g.pop(); };
  const arms = (x, yy, h, zz, seed) => relief(() => {
    g.at(x, yy, zz).scale(1, 1, 0.42);
    if (!g.near) { g.mat(M.arms).face([[-h * 0.75, 0, 0.12], [h * 0.75, 0, 0.12], [h * 0.5, h * 0.8, 0.12], [0, h, 0.12], [-h * 0.5, h * 0.8, 0.12]]); return; }
    g.mat(M.arms).trophy({ h, detail: 'low' });
    for (const s of [-1, 1]) {
      g.push().at(s * h * 0.42, 0, 0).rotZ(-s * 24);
      g.trophy({ h: h * 0.82, detail: 'low', shields: seed % 2 === 0, spears: seed % 2 === 1 });
      g.pop();
    }
  });
  for (const s of [-1, 1]) {
    const c = s * (hw - 4.6);
    arms(c, y + 0.3, 3.0, z + 0.12, s < 0 ? 1 : 2);
    g.mat(M.arms);
    if (g.near) for (const q of [-3.65, 3.65]) relief(() => { g.at(c + q, y + 0.7, z + 0.04).scale(1, 1, 0.45); g.trophy({ h: 1.9, detail: 'low', banners: false, shields: false, spears: false }); });
    // a flying Victory points to the inscription
    relief(() => {
      const x = s * (inner - 2.9);
      if (!g.near) { g.mat(M.arms).face([[x - 1.7, y + 0.6, zm + 0.12], [x + 1.7, y + 0.6, zm + 0.12], [x + 1.4, y + 1.7, zm + 0.12], [x - 1.4, y + 1.7, zm + 0.12]]); return; }
      g.at(x + s * 0.75, y + 0.95, zm + 0.12).scale(1, 1, 0.45).rotZ(s * 68).rotY(s * 30);
      g.mat(M.arms).figure({ h: 2.3, female: true, pose: 'victory', robe: { kind: 'long', blow: { a: s < 0 ? 200 : 160, w: 60, amount: 0.3 } }, wings: true, holdR: 'trumpet', holdL: 'wreath', detail: 'low', seed: s < 0 ? 3 : 8 });
    });
  }
  // the great group of arms and banners on the steps
  arms(0, 21.32, 2.5, zm + 0.1, 1);
  for (const s of [-1, 1]) { arms(s * 2.5, 21.32, 1.95, zm + 0.1, 2); arms(s * 4.5, 21.32, 1.45, zm + 0.1, 3); if (g.near) arms(s * 6, 21.32, 0.95, zm + 0.1, 4); }
  g.text({ text: 'КАЗАРМЫ ЛЕЙБЪ-ГВАРДIИ ПАВЛОВСКАГО ПОЛКА', h: 0.46, w: 12.6, y: y + 1.4, z: zm + 0.03, mat: M.letters, bold: true });
  g.text({ text: '1818 ГОДА', h: 0.46, y: y + 0.65, z: zm + 0.03, mat: M.letters, bold: true });
}

function roof(g, k, M, ring, holes) {
  const run = 4, simple = (r) => r.filter((p, i) => { const q = r[(i + 1) % r.length]; return Math.hypot(q[0] - p[0], q[1] - p[1]) > 2.6; });
  const eave = k.offsetPath(ring, true, 0.8), ridge = k.offsetPath(simple(ring), true, -run - 0.8);
  g.mat(M.roof);
  hipBand(g, eave, ridge, Y.eave, Y.ridge);
  const tops = holes.map((h) => {
    const t = k.offsetPath(h, true, -1.6);
    h.forEach((a, i) => { const j = (i + 1) % h.length, b = h[j]; g.quad([a[0], COURT, a[1]], [b[0], COURT, b[1]], [t[j][0], Y.ridge, t[j][1]], [t[i][0], Y.ridge, t[i][1]]); });
    return t;
  });
  g.mat(M.roof);
  g.face(ridge.map((p) => [p[0], Y.ridge, p[1]]), { concave: true, holes: tops.map((h) => h.map((p) => [p[0], Y.ridge, p[1]])) });
  if (g.far) return;
  const stack = g.part((p) => { p.mat(M.stack).box({ w: 1.5, h: 2.3, d: 0.8, open: 'b' }); p.mat(M.metal).box({ w: 1.7, h: 0.12, d: 1, y: 2.3 }); });
  for (const x of [-48, -39, -30.5, -25, 25, 30.5, 39, 48]) g.put(stack, x, Y.ridge - 1.4, F - 4.6);
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length];
    if (a[1] === b[1] || Math.hypot(b[0] - a[0], b[1] - a[1]) < 13 || Math.abs(a[1] - b[1]) < 0.5) return;
    onRun(g, a, b, (l) => { for (let x = 8; x < l - 6; x += 17) g.put(stack, x, Y.ridge - 1.2, -5.2); });
  });
}

export function build(k, env) {
  const g = k.geo(env), M = materials(k), o = env.outline();
  shell(g, M, o.ring, o.holes);
  for (const p of PORTICOES) portico(g, M, p);
  roof(g, k, M, o.ring, o.holes);
  return g;
}

export function collision(c) {
  c.osm();
  for (const p of PORTICOES) c.box({ x: p.x, z: F + OUT / 2, w: 2 * half(p), d: OUT, y0: 0, y1: Y.floor, top: true });
}
