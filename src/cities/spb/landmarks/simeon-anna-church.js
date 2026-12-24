/**
 * Церковь Симеона и Анны, the corner of Belinsky and Mokhovaya Streets (1731–1734, M. G. Zemtsov): one of the oldest stone
 * churches of the city, Baroque on the border between Peter's time and Anna's. Dossier: docs/style/landmarks.md.
 *
 * Measured from five photographs solved together (PastVu 1912, 1949, 1962, 1973, 1977; KartaView 2018) with the mapped outline;
 * heights agree between them to about 0.3 m:
 *  - a tall block with quoins (cornice 13.9 m) whose cornice lifts into an arch in the middle of each side (15.4 m); on the
 *    street and, repeated, on the yard a porch of four Corinthian columns with a balcony, a tall arched window, a dark shield;
 *  - an octagonal drum with folded Corinthian pilasters (22.3 m), a faceted dome of diamond tiles (29 m), a lantern with
 *    consoles on its corners (32.7 m), the cross 39.5 m;
 *  - the refectory: one low storey of six bays under a mansard roof with round dormers (ridge 12.7 m), the same shape one bay
 *    long in the east with a round apse;
 *  - the bell tower at the western end: a base, two open tiers (pediments at 13.5 m on the lower), two octagonal ones, a spire
 *    with a flared foot, the ball at 40.9 m, the cross 43.4 m.
 * The little domed chapel on the corner before it is `simeon-anna-church/chapel.js`.
 * No photograph shows the northern side: it repeats the southern one [E]. The published height of the bell tower, 47 m, does not
 * fit the mapped width of its base; the measured one is kept.
 * Colours of today [S: KartaView 2018–2026]: ochre walls, white order, dark green roofs.
 *
 * Local frame: +z = west (azimuth 264.7°, Mokhovaya Street), +x = south, Belinsky Street; y = 0 the pavement.
 */
import { ngon, cutRect, at, skirt, apron, cornerPilasters, flatPilaster, archTrim, bell, onRun, sheet, order, gable, farCross } from '../../../world/landmark/ext/small-churches/common.js';
import { chapel, collision as chapelWalls, OSM_ID as CHAPEL_ID } from './simeon-anna-church/chapel.js';

const DEG = Math.PI / 180;
export const OSM_ID = 96148838;
/** Heights over the pavement. */
export const Y = { plinth: 0.95, order: 4.8, eave: 6.5, curb: 9.95, ridge: 12.7, cornice: 13.1, block: 13.9, arch: 15.4, drum: 22.3, dome: 29.0, lantern: 32.65, cross: 39.5, bells: 13.5, bells2: 20.95, ball: 40.85, tower: 43.4 };
/** Axes of the dome and of the bell tower. */
export const DOME = [0.05, -3.12];
export const TOWER = [0.8, 24.0];

// the block, the refectory, the eastern part, the apse
const XN = -11.95, XS = 12.15, ZW = 3.3, ZE = -9.6;
const RN = -9.35, RS = 9.95, RZ = 22.5, TN = -2.45, TS = 4.05, TZ = 27.2;
const EZ = -13.9;
export const APSE = [0.3, -13.3];
const R_APSE = 4.15;
const FACETS = [81.7, 54, 18, -18, -54, -81.7].map((a) => [APSE[0] + R_APSE * Math.sin(a * DEG), APSE[1] - R_APSE * Math.cos(a * DEG)]);
const BLOCK = [[XN, ZW], [XS, ZW], [XS, ZE], [XN, ZE]];
const WEST = [[RN, ZW], [RN, RZ], [TN, RZ], [TN, TZ], [TS, TZ], [TS, RZ], [RS, RZ], [RS, ZW]];
const EAST = [[RS, ZE], [RS, EZ], ...FACETS, [RN, EZ], [RN, ZE]];
/** The porches reach out of the block: half their width and how far the platform goes. */
const PORCH = { hw: 4.0, south: 2.7, north: 3.15 };

export const meta = {
  id: 'simeon-anna-church',
  name: 'Церковь Симеона и Анны',
  replaces: [OSM_ID, CHAPEL_ID],
  at: { e: 1679.9, n: -48.9 },
  facing: 264.7,
  ground: 'curb',
  radius: 45,
  height: 43.4,
  midTo: 600,
  glass: { use: 'church', look: [31, 37, 24, 8] },
  flood: { color: '#FFE2B8', strength: 0.62 },
  studio: { detail: [34, 5, 14, 9, 8, -2] },
};

export function palette(k) {
  const { KIND: K, PATTERN: P } = k;
  return {
    wall: k.mat(K.plaster, '#E3BF84'),
    quoin: k.mat(K.plaster, '#E6C48F', { pattern: P.rustic, param: 52 }),
    rustic: k.mat(K.plaster, '#E6C48F', { pattern: P.rustic, param: 40 }),
    mix: k.mat(K.plaster, '#E8D1A9'), // wall and white order together, for the far level
    white: k.mat(K.plaster, '#EFEADD'),
    shade: k.mat(K.plaster, '#D8D0BE'),
    plinth: k.mat(K.stone, '#BDB5A6'),
    roof: k.mat(K.roof, '#54645E', { pattern: P.seams, param: 62 }),
    zinc: k.mat(K.roof, '#596A63', { pattern: P.none }),
    tiles: k.mat(K.roof, '#4F6059', { pattern: P.scales, param: 78 }),
    metal: k.mat(K.roof, '#47564F', { pattern: P.none }),
    gold: k.M.gold,
    iron: k.M.iron,
    bronze: k.mat(K.bronze, '#463E32'),
    door: k.mat(K.wood, '#5E3D29', { pattern: P.none }),
    dark: k.mat(K.plaster, '#5A4732'),
    pipe: k.mat(K.roof, '#8A857A', { pattern: P.none }),
    frame: k.M.flat('#EDE8DC'),
    glass: k.M.glass,
  };
}

const square = (h) => [[-h, h], [h, h], [h, -h], [-h, -h]];
const turn = (g, fn, n = 4) => { for (let i = 0; i < n; i++) { g.push().rotY(i * (360 / n)); fn(i); g.pop(); } };

/* ------------------------------------------------------------------------------------------ the tall block */

/** Half of the arch of the cornice: distance from its middle, height over the level run. */
const LIFT = [[3.75, 0], [3.5, 0.05], [3.25, 0.2], [2.95, 0.46], [2.55, 0.74], [2.05, 1.0], [1.45, 1.23], [0.75, 1.39], [0, 1.45]];
const lift = (g) => {
  const half = g.near ? LIFT : g.mid ? LIFT.filter((_, i) => i !== 1 && i !== 6) : [LIFT[0], LIFT[3], LIFT[5], LIFT[8]];
  return [...half.map(([u, h]) => [-u, h]), ...half.slice(0, -1).reverse()];
};
/** The line moved square to itself by `d`, the way the mouldings lie on it (level at both ends). */
const raise = (line, d) => line.map(([u, h], i) => {
  const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)], end = i === 0 || i === line.length - 1;
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]), half = Math.hypot(b[0] - u, b[1] - h) || l, x = (b[0] - a[0]) / l, y = (b[1] - a[1]) / l;
  const k = end ? d : d / Math.max(0.8, (x * (b[0] - u) + y * (b[1] - h)) / half);
  return end ? [u, h + d] : [u - y * k, h + x * k];
});
const ZC = (ZW + ZE) / 2;
/** The four sides: middle of the arch in plan, its turn, distances to both corners (left, right). */
const SIDES = [
  { c: [0.33, ZW], ry: 0, l: 0.33 - XN, r: XS - 0.33 },
  { c: [XS, ZC], ry: 90, l: ZW - ZC, r: ZC - ZE, porch: PORCH.south },
  { c: [0.33, ZE], ry: 180, l: XS - 0.33, r: 0.33 - XN },
  { c: [XN, ZC], ry: 270, l: ZC - ZE, r: ZW - ZC, porch: PORCH.north },
];

function block(g, M) {
  const W = { w: 2.26, h: 3.74, sill: 0.18, head: 'round', reveal: 0.35, bars: [4, 6], lit: 0.5, frameMat: M.frame, frame: 0.09 };
  const wide = { bays: 1, margin: g.far ? 4.4 : 0 };
  const wall = M.wall;
  g.facade({
    path: BLOCK, closed: true, plinth: { h: 0.45, proj: 0.08, mat: M.plinth },
    segments: { 0: { blank: true }, 1: wide, 2: { blank: true }, 3: wide },
    storeys: [{ h: 7.4, mat: wall }, { h: Y.cornice - 7.85, mat: wall, window: W }], trimMat: M.white,
    each: ({ seg, storey }) => (storey ? undefined : seg % 2 && !g.far ? { door: { w: 2.28, h: 3.75, head: 'round', reveal: 0.35, leaves: 2, panels: [1, 3], transom: 1.14, lit: 0.6, mat: M.door } } : null),
  });
  const line = lift(g);
  const CN = g.near ? [[0.05, 0], [0.09, 0.14], [0.14, 0.28], [0.34, 0.34], [0.58, 0.38], [0.6, 0.56], [0.72, 0.62], [0.76, 0.78], [0, 0.82]] : [[0.02, 0], [0.12, 0.28], [0.74, 0.4], [0.76, 0.78], [0, 0.82]];
  if (!g.far) {
    // the quoins, wider than a pilaster; under them the plinth
    BLOCK.forEach((p, i) => {
      const a = BLOCK[(i + 3) % 4], b = BLOCK[(i + 1) % 4], to = (q, d) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]); return [p[0] + ((q[0] - p[0]) * d) / l, p[1] + ((q[1] - p[1]) * d) / l]; };
      const o = 0.08, path = [to(a, 1.5), p, to(b, 1.5)];
      g.mat(M.quoin).sweep({ path, y: 0.45, profile: [[o, 0], [o, Y.cornice - 0.45 + 0.02]], caps: true });
    });
  }
  const n = line.length, feet = [];
  for (const s of SIDES) {
    g.push().at(s.c[0], 0, s.c[1]).rotY(s.ry);
    // the field under the arch
    g.mat(wall);
    for (let i = 0; i + 1 < n; i++) {
      const a = line[i], b = line[i + 1], p = [[a[0], Y.cornice, 0], [b[0], Y.cornice, 0], [b[0], Y.cornice + b[1], 0], [a[0], Y.cornice + a[1], 0]];
      if (a[1] < 0.001) g.face([p[0], p[1], p[2]]); else if (b[1] < 0.001) g.face([p[0], p[1], p[3]]); else g.quad(...p);
    }
    g.mat(M.white).sweepV({ path: line.map(([u, h]) => [u, Y.cornice + h]), z: 0, profile: CN });
    if (g.near) g.sweepV({ path: line.map(([u, h]) => [u, Y.cornice - 0.42 + h]), z: 0, profile: [[0, 0], [0.05, 0.02], [0.05, 0.14], [0, 0.16]] });
    // the barrel of the roof behind the arch
    const deep = s.ry % 180 ? 6.9 : 1.6, e = 0.8;
    const back = (z, d = 0.87) => raise(line, d).map(([u, h]) => [u, Y.cornice + h, z]);
    g.mat(M.zinc);
    sheet(g, [back(e), back(-deep)], { smooth: true });
    if (!g.far) sheet(g, [back(e, 0.74), back(e)], { smooth: false });
    g.pop();
  }
  // the level runs of the cornice round the corners, from arch to arch
  const world = (s, u) => { const t = s.ry * DEG; return [s.c[0] + u * Math.cos(t), s.c[1] - u * Math.sin(t)]; };
  SIDES.forEach((s, i) => { const q = SIDES[(i + 1) % 4]; feet.push([world(s, LIFT[0][0]), BLOCK[(i + 1) % 4], world(q, -LIFT[0][0])]); });
  for (const path of feet) {
    g.mat(M.white).sweep({ path, y: Y.cornice, profile: CN, caps: false });
    if (g.near) g.sweep({ path, y: Y.cornice - 0.42, profile: [[0, 0], [0.05, 0.02], [0.05, 0.14], [0, 0.16]], caps: false });
    if (g.near) g.mat(M.zinc).sweep({ path, y: Y.block - 0.08, profile: [[0.8, 0], [0.8, 0.15]], caps: false });
  }
  // the low slopes from the cornice to the drum
  g.mat(M.zinc);
  // the low slopes from the cornice to the drum: open under the barrels, where only the wall line is reached
  const o = 0.8, q = 5.0, y0 = Y.cornice + 0.87, y1 = Y.block + 0.55;
  const top = [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([a, b]) => [DOME[0] + a * q, y1, DOME[1] + b * q]);
  const P3 = (s, u, d) => { const t = s.ry * DEG, [x, z] = world(s, u); return [x + d * Math.sin(t), y0, z + d * Math.cos(t)]; };
  g.face([top[3], top[0], top[1], top[2]]);
  SIDES.forEach((s, i) => {
    const n1 = SIDES[(i + 1) % 4], u = LIFT[0][0], [cx, cz] = BLOCK[(i + 1) % 4], tip = [cx + Math.sign(cx) * o, y0, cz + (i === 0 || i === 3 ? o : -o)];
    const a = P3(s, u, o), b = P3(n1, -u, o), ai = P3(s, u, -0.3), bi = P3(n1, -u, -0.3), t = top[i];
    g.face([a, tip, t]).face([tip, b, t]).face([ai, a, t]).face([b, bi, t]);
    g.quad(P3(s, -u, -0.3), ai, t, top[(i + 3) % 4]);
  });
  for (const s of SIDES) if (s.porch) {
    g.push().at(s.c[0], 0, s.c[1]).rotY(s.ry);
    porch(g, M, s.porch);
    g.pop();
  }
  if (g.near) {
    g.mat(M.pipe);
    for (const [x, z, nx, nz] of [[XS - 1.85, ZW, 0, 1], [XS - 1.85, ZE, 0, -1], [XN + 1.75, ZW, 0, 1], [XN + 1.75, ZE, 0, -1]]) pipe(g, [x, z], [nx, nz], Y.block - 0.35, 0.6);
  }
}

/** A drainpipe with its funnel under the eave at `y`, the cornice `o` metres deep, `n` the way out of the wall. */
function pipe(g, [x, z], n, y, o) {
  const P = (d) => [x + n[0] * d, z + n[1] * d], a = P(0.18), b = P(o + 0.12), c = P(0.38);
  g.tube({ path: [[b[0], y, b[1]], [b[0], y - 0.35, b[1]], [a[0], y - 1.3, a[1]], [a[0], 0.35, a[1]], [c[0], 0.12, c[1]]], r: 0.075, segments: 6 });
  g.lathe({ x: b[0], z: b[1], sides: 4, profile: [[0.09, y - 0.1], [0.22, y + 0.12], [0.22, y + 0.26]] });
}

/** What stands before the arm: the platform, four columns, the balcony, the arched door and window, the shield. */
function porch(g, M, d) {
  const hw = PORCH.hw, dc = d - 0.4, y0 = 0.45, y1 = 4.7, y2 = 6.4, U = [3.32, 2.38];
  g.mat(M.plinth).box({ w: 2 * hw, h: y0, d, z: d / 2, open: 'kb' });
  if (g.near) for (let i = 1; i < 3; i++) g.box({ w: 2 * hw - 0.02 * i, h: y0 - 0.15 * i, d: 0.32, z: d + 0.32 * i - 0.16, open: 'kb' });
  for (const u of U) for (const s of [-1, 1]) {
    if (g.far) { g.mat(M.white).lathe({ x: s * u, z: dc, sides: 4, profile: [[0.27, y0], [0.25, y1]] }); continue; }
    g.mat(M.white).column({ order: 'corinthian', x: s * u, y: y0, z: dc, h: y1 - y0, d: 0.47 });
    flatPilaster(g, { x: s * u, y: y0, h: y1 - y0, w: 0.46, proj: 0.12, cap: 0.5, base: 0.2 });
  }
  const e = 3.62, f = dc + 0.25, path = [[-e, 0], [-e, f], [e, f], [e, 0]];
  order(g.mat(M.white), { path, y: y1, h: y2 - y1, order: 'corinthian', proj: 0.5, friezeMat: g.far ? undefined : M.wall, caps: false });
  g.mat(M.shade).quad([-e, y1, 0], [e, y1, 0], [e, y1, f], [-e, y1, f]);
  const p = e + 0.5, r = f + 0.5;
  g.mat(M.zinc).quad([-p, y2 + 0.03, r], [p, y2 + 0.03, r], [p, y2 + 0.03, 0], [-p, y2 + 0.03, 0]);
  // the balcony: solid pedestals at the corners, balusters between them
  const h = 1.1, z = f - 0.02;
  g.mat(M.white);
  if (g.far) { g.box({ w: 2 * e, h, d: 0.3, y: y2, z, open: 'b' }); return; }
  for (const s of [-1, 1]) {
    g.mat(M.wall).box({ w: 1.55, h: h - 0.1, d: 0.34, x: s * (e - 0.775), y: y2, z: z - 0.17, open: 'b' }).mat(M.white).box({ w: 1.67, h: 0.12, d: 0.46, x: s * (e - 0.775), y: y2 + h - 0.1, z: z - 0.17 });
    g.mat(M.wall).box({ w: 0.34, h: h - 0.1, d: 0.5, x: s * (e - 0.17), y: y2, z: z - 0.59, open: 'bf' }).mat(M.white).box({ w: 0.46, h: 0.12, d: 0.5, x: s * (e - 0.17), y: y2 + h - 0.1, z: z - 0.61, open: 'f' });
    const side = [[s * (e - 0.17), 0.02], [s * (e - 0.17), z - 0.84]];
    g.balustrade({ path: s < 0 ? side : side.reverse(), y: y2, h, spacing: 0.3, thick: 0.22, pedestals: 0 });
  }
  g.balustrade({ path: [[-e + 1.55, z - 0.17], [e - 1.55, z - 0.17]], y: y2, h, spacing: 0.3, thick: 0.22, pedestals: 0 });
  g.mat(M.white);
  archTrim(g, { y: y0, w: 2.28, h: 3.75, t: 0.55, d: 0.13, impost: true, key: true });
  archTrim(g, { y: 8.03, w: 2.26, h: 3.74, t: 0.55, d: 0.14, impost: true, key: false });
  shield(g.mat(M.bronze));
}

/** The dark shield over the great window: an outline of scrolls round an oval, a crown with two wings, a drop at the foot. */
const SHIELD = [[0, -1.32], [0.16, -1.2], [0.2, -0.95], [0.42, -0.86], [0.52, -0.6], [0.62, -0.38], [0.88, -0.2], [0.8, 0.02], [0.98, 0.2], [1.0, 0.5], [0.82, 0.68], [0.6, 0.6], [0.52, 0.42], [0.42, 0.6], [0.36, 0.78], [0.62, 0.86], [0.66, 1.12], [0.4, 1.1], [0.26, 1.28], [0, 1.36]];
function shield(g) {
  const y = 13.34, half = g.near ? SHIELD : SHIELD.filter((_, i) => i % 3 === 0 || i === 19 || i === 9);
  const pts = [...half, ...half.slice(1, -1).reverse().map(([u, v]) => [-u, v])].map(([u, v]) => [u, y + v]);
  g.extrude({ pts, z0: 0, z1: 0.2, back: false });
  if (!g.near) return;
  g.push().at(0, y - 0.12, 0.18).scale(1, 1.25, 0.42).ball({ r: 0.44, segments: 12, rings: 6 }).pop();
  g.push().at(0, y + 0.86, 0.2).scale(1, 1, 0.7).ball({ r: 0.24, segments: 8, rings: 5 }).pop();
  for (const s of [-1, 1]) {
    g.tube({ path: [[s * 0.3, y - 0.9, 0.2], [s * 0.55, y - 0.45, 0.26], [s * 0.62, y + 0.05, 0.26], [s * 0.86, y + 0.3, 0.24], [s * 0.8, y + 0.54, 0.24], [s * 0.6, y + 0.44, 0.24]], r: 0.08, segments: 5 });
    g.tube({ path: [[s * 0.1, y + 1.0, 0.22], [s * 0.4, y + 0.94, 0.24], [s * 0.6, y + 1.1, 0.2]], r: 0.07, segments: 4 });
  }
}

/* ------------------------------------------------------------------------------------------ the low parts */

const WIN = { w: 1.22, h: 1.95, sill: 0.4, reveal: 0.28, bars: [3, 4], lit: 0.4 };

/** The dress of the low windows: a white band, a pediment on consoles, a sill on brackets. */
function dress(g, M) {
  const y = Y.plinth + WIN.sill, w = WIN.w, t = y + WIN.h;
  g.mat(M.white);
  if (g.near) {
    g.sweepV({ path: [[-w / 2, y], [-w / 2, t], [w / 2, t], [w / 2, y]], z: 0, profile: [[0, 0], [0.07, 0], [0.07, 0.17], [0.11, 0.2], [0.11, 0.27], [0, 0.27]] });
    for (const s of [-1, 1]) g.box({ w: 0.17, h: 0.34, d: 0.2, x: s * (w / 2 + 0.16), y: t - 0.04, z: 0.1, open: 'kt' }).box({ w: 0.15, h: 0.3, d: 0.16, x: s * (w / 2 + 0.12), y: y - 0.44, z: 0.08, open: 'kt' });
    g.pediment({ type: 'triangle', w: 1.72, y: t + 0.28, z: 0.1, rise: 0.5, recess: 0.06, depth: 0, cornice: { h: 0.15, proj: 0.2 }, mat: M.white, tympanumMat: M.wall });
    g.mat(M.white).box({ w: 1.72, h: 0.1, d: 0.1, y: t + 0.24, z: 0.05, open: 'k' });
  } else {
    for (const s of [-1, 1]) g.box({ w: 0.25, h: WIN.h, d: 0.08, x: s * (w / 2 + 0.125), y, z: 0.04, open: 'kbt' });
    g.box({ w: w + 0.5, h: 0.34, d: 0.08, y: t, z: 0.04, open: 'kbt' });
    g.face([[-1.05, t + 0.32, 0.2], [1.05, t + 0.32, 0.2], [0, t + 1.0, 0.2]]);
    g.quad([-1.05, t + 0.32, 0], [1.05, t + 0.32, 0], [1.05, t + 0.32, 0.2], [-1.05, t + 0.32, 0.2]);
  }
  g.box({ w: w + 0.7, h: 0.13, d: 0.22, y: y - 0.13, z: 0.11, open: 'k' });
}

/** Steep curve of the mansard from the eave: how far in, how high. */
const CURVE = [[0, Y.eave - 0.01], [0.5, 6.72], [0.95, 7.25], [1.35, 8.0], [1.72, 8.95], [2.05, Y.curb]];

function low(g, M) {
  const wall = g.far ? M.mix : M.wall, frame = { frameMat: M.frame, frame: 0.07 };
  const storeys = [{ h: Y.order - Y.plinth, mat: wall, window: { ...WIN, ...frame } }];
  const plinth = { h: Y.plinth, proj: 0.1, mat: M.plinth };
  const west = g.facade({
    path: WEST, plinth, storeys, trimMat: M.white,
    segments: { 0: { bays: 6, margin: 0 }, 1: { bays: 1, margin: 0 }, 2: { blank: true }, 3: { bays: 1, margin: 0 }, 4: { blank: true }, 5: { bays: 1, margin: 0 }, 6: { bays: 6, margin: 0 } },
    each: ({ seg }) => (seg === 3 ? { door: { w: 1.78, h: 3.45, head: 'round', reveal: 0.4, leaves: 2, panels: [1, 3], transom: 0.89, lit: 0.6, mat: M.door } } : undefined),
  });
  const round = { w: 1.2, h: 2.6, sill: 0.35, head: 'round', reveal: 0.26, bars: [3, 5], lit: 0.4, ...frame };
  const kinds = ['side', 'blind', '', 'round', '', 'round', '', 'blind', 'side']; // on the sides arched windows again since the restoration
  const east = g.facade({
    path: EAST, plinth, storeys, trimMat: M.white,
    segments: Object.fromEntries(kinds.map((q, i) => [i, q ? { bays: 1, margin: 0 } : { blank: true }])),
    each: ({ seg }) => (kinds[seg] === 'round' || kinds[seg] === 'side' ? round : kinds[seg] === 'blind' ? (g.far ? null : { hole: { w: 1.45, h: 2.6, y: 0.35, head: 'round' } }) : undefined),
  });
  const ent = { y: Y.order, h: Y.eave - Y.order, order: 'doric', proj: 0.5, friezeMat: g.near ? M.wall : M.mix, triglyphs: true, caps: false }; // from the middle distance the triglyphs melt into the frieze
  order(g.mat(M.white), { path: WEST, ...ent });
  order(g.mat(M.white), { path: EAST, ...ent });
  roofs(g, M);
  if (g.far) return;
  const win = g.part((p) => dress(p, M));
  const pil = g.part((p) => flatPilaster(p.mat(M.white), { y: Y.plinth, h: Y.order - Y.plinth, w: 0.62, proj: 0.13, cap: 0.36, base: 0.26 }));
  west.segments.forEach((s, i) => s.frame(() => {
    if (i === 3) {
      // the foot of the tower: a rusticated field round the arch between two pilasters
      const c = s.len / 2, y = Y.plinth, h = 3.45;
      g.mat(M.rustic).wallOpenings({ x0: c - 2.2, y0: y, w: 4.4, h: Y.order - y, holes: [{ x: c, y, w: 1.78, h, head: 'round' }], depth: 0.06, z: 0.06 });
      archTrim(g.mat(M.white), { x: c, y, z: 0.06, w: 1.78, h, t: 0.3, d: 0.08, key: true });
      for (const x of [0.5, s.len - 0.5]) flatPilaster(g.mat(M.white), { x, y: Y.plinth, h: Y.order - Y.plinth, w: 0.8, proj: 0.16, cap: 0.36, base: 0.26 });
      g.mat(M.plinth);
      for (let j = 0; j < (g.near ? 5 : 1); j++) g.box({ w: 3.2, h: Y.plinth - 0.19 * j, d: 0.31, x: c, z: 0.1 + 0.155 + 0.31 * j, open: 'kb' });
      return;
    }
    for (const x of s.centres || []) if (s.bw) g.put(win, x, 0, 0);
    if (i === 0 || i === 6) for (let j = 1; j < 6; j++) g.put(pil, j * s.bw, 0, 0);
    if (i === 2 || i === 4) g.mat(M.rustic).box({ w: s.len - 0.7, h: Y.order - Y.plinth, d: 0.05, x: s.len / 2, y: Y.plinth, z: 0.025, open: 'kbt' });
    if (i !== 2 && i !== 4) { g.put(pil, 0.36, 0, 0); g.put(pil, s.len - 0.36, 0, 0); }
    if (g.near && (i === 0 || i === 6)) for (const x of s.centres) g.mat(M.dark).box({ w: 0.5, h: 0.42, d: 0.02, x, y: 0.3, z: 0.105, open: 'kb' });
  }));
  east.segments.forEach((s, i) => s.frame(() => {
    const x = s.len / 2, y = Y.plinth + 0.35;
    if (kinds[i] === 'side') { archTrim(g.mat(M.white), { x, y, w: 1.2, h: 2.6, t: 0.26, d: 0.09, key: false }); g.mat(M.white).box({ w: 1.9, h: 0.13, d: 0.2, x, y: y - 0.13, z: 0.1, open: 'k' }); g.put(pil, 0.36, 0, 0); g.put(pil, s.len - 0.36, 0, 0); }
    else if (kinds[i] === 'blind') {
      g.mat(M.wall).face(arched(x, y, 1.45, 2.6, -0.14, g.seg(8, 4)));
      archTrim(g.mat(M.white), { x, y, w: 1.45, h: 2.6, t: 0.2, d: 0.07, impost: true, key: false });
      g.put(pil, 0.36, 0, 0); g.put(pil, s.len - 0.36, 0, 0);
    } else if (kinds[i] === 'round') archTrim(g.mat(M.white), { x, y, w: 1.2, h: 2.6, t: 0.2, d: 0.08, key: true });
  }));
  // the pilasters of the apse at the corners of its facets
  cornerPilasters(g.mat(M.white), FACETS, { y: Y.plinth, h: Y.order - Y.plinth, w: 0.34, proj: 0.13, cap: 0.36, base: 0.26, corners: [1, 2, 3, 4], closed: false });
  if (g.near) {
    g.mat(M.pipe);
    for (const z of [19.3, 9.7]) { pipe(g, [RS, z - 0.42], [1, 0], Y.eave - 0.3, 0.5); pipe(g, [RN, z - 0.42], [-1, 0], Y.eave - 0.3, 0.5); }
    pipe(g, [RS - 0.85, EZ], [0, -1], Y.eave - 0.3, 0.5);
    pipe(g, [RN + 0.85, EZ], [0, -1], Y.eave - 0.3, 0.5);
    pipe(g, [RS - 0.85, RZ], [0, 1], Y.eave - 0.3, 0.5);
    pipe(g, [RN + 0.85, RZ], [0, 1], Y.eave - 0.3, 0.5);
  }
}

/** The outline of an arched field on a wall, its foot at `y`. */
function arched(x, y, w, h, z, n) {
  const s = y + h - w / 2, pts = [[x - w / 2, y, z], [x + w / 2, y, z]];
  for (let i = 0; i <= n; i++) { const t = (i / n) * Math.PI; pts.push([x + (w / 2) * Math.cos(t), s + (w / 2) * Math.sin(t), z]); }
  return pts;
}

function roofs(g, M) {
  const o = 0.52, rows = g.near ? CURVE : g.mid ? [CURVE[0], CURVE[1], CURVE[3], CURVE[5]] : [CURVE[0], CURVE[2], CURVE[5]];
  const n = RN - o, s = RS + o, w = RZ + o, e = EZ - o, q = CURVE[5][0], xr = (RN + RS) / 2, c = Y.curb, zr = 13.0;
  g.mat(M.roof);
  const face = (f) => sheet(g, rows.map(([d, y]) => f(d).map((p) => [p[0], y, p[1]])), { smooth: true });
  face((d) => [[n + d, ZW], [n + d, w - d]]);
  face((d) => [[n + d, w - d], [s - d, w - d]]);
  face((d) => [[s - d, w - d], [s - d, ZW]]);
  face((d) => [[s - d, ZE], [s - d, e + d]]);
  face((d) => [[s - d, e + d], [n + d, e + d]]);
  face((d) => [[n + d, e + d], [n + d, ZE]]);
  // the flat upper slopes with their edge
  const k = (Y.ridge - c) / (s - q - xr), up = 0.12;
  const A = [n + q, w - q], B = [s - q, w - q];
  g.quad([A[0], c + up, ZW], [A[0], c + up, A[1]], [xr, Y.ridge, zr], [xr, Y.ridge, ZW]);
  g.quad([B[0], c + up, B[1]], [B[0], c + up, ZW], [xr, Y.ridge, ZW], [xr, Y.ridge, zr]);
  g.face([[A[0], c + up, A[1]], [B[0], c + up, B[1]], [xr, Y.ridge, zr]]);
  const ez = e + q, dz = ZE - ez, y1 = c + up + k * dz;
  g.quad([B[0], c + up, ez], [A[0], c + up, ez], [A[0] + dz, y1, ZE], [B[0] - dz, y1, ZE]);
  g.face([[B[0], c + up, ZE], [B[0], c + up, ez], [B[0] - dz, y1, ZE]]);
  g.face([[A[0], c + up, ez], [A[0], c + up, ZE], [A[0] + dz, y1, ZE]]);
  const edge = [[0, -0.1], [0.12, -0.06], [0.12, 0.08], [0, up]];
  g.mat(M.zinc);
  if (!g.far) {
    g.sweep({ path: [[A[0], ZW], A, B, [B[0], ZW]], y: c, profile: edge, caps: false });
    g.sweep({ path: [[B[0], ZE], [B[0], ez], [A[0], ez], [A[0], ZE]], y: c, profile: edge, caps: false });
  } else {
    g.sweep({ path: [[A[0], ZW], A, B, [B[0], ZW]], y: c, profile: [[0, 0], [0, up]], caps: false });
    g.sweep({ path: [[B[0], ZE], [B[0], ez], [A[0], ez], [A[0], ZE]], y: c, profile: [[0, 0], [0, up]], caps: false });
  }
  // the half dome over the apse runs into the eastern slope
  const top = [APSE[0], -12.35], prof = g.near ? [[1.115, 6.49], [1.03, 6.95], [0.95, 7.55], [0.82, 8.2], [0.62, 8.8], [0.38, 9.2], [0.02, 9.4]] : g.mid ? [[1.115, 6.49], [0.95, 7.5], [0.62, 8.75], [0.02, 9.4]] : [[1.115, 6.49], [0.8, 8.2], [0.02, 9.4]];
  g.mat(M.roof);
  const line = [[FACETS[0][0], top[1]], ...FACETS, [FACETS[5][0], top[1]]];
  const rings = prof.map(([t, y]) => line.map((p) => [top[0] + (p[0] - APSE[0]) * t, y, top[1] + (p[1] - top[1]) * t]));
  for (let i = 0; i + 1 < line.length; i++) sheet(g, rings.map((r) => [r[i], r[i + 1]]), { smooth: true });
  if (g.far) return;
  // the round dormers of the refectory
  const dormer = g.part((p) => {
    p.mat(M.zinc).push().rotX(90);
    p.lathe({ segments: p.seg(16, 8), profile: [[0.46, -0.9], [0.46, 0.18], [0.36, 0.2]] });
    p.pop();
    p.mat(M.white).oculus({ r: 0.33, y: 0, z: 0.16, ring: 0.09, proj: 0.05, lit: 0.1, trimMat: M.white });
    if (p.near) p.mat(M.zinc).sweepV({ path: [[-0.72, 0.1], [-0.5, 0.3], [-0.25, 0.5], [0, 0.6], [0.25, 0.5], [0.5, 0.3], [0.72, 0.1]], z: -0.6, profile: [[0, 0], [0.88, 0], [0.88, 0.05], [0, 0.05]] });
  });
  for (const z of [18.0, 8.05]) {
    g.push().at(s - 1.75, 9.2, z).rotY(90); g.stamp(dormer); g.pop();
    g.push().at(n + 1.75, 9.2, z).rotY(-90); g.stamp(dormer); g.pop();
  }
}

/* ------------------------------------------------------------------------------------------ the dome */

function centre(g, M) {
  g.push().at(DOME[0], 0, DOME[1]);
  const a = 5.22, ring = ngon(8, a), foot = 16.3, top = 21.1, wall = g.far ? M.mix : M.wall;
  const plus = (d) => ngon(8, a + d);
  // the foot of the drum over the roofs
  g.mat(wall);
  skirt(g, plus(0.18), true, 13.9, foot - 0.25);
  g.mat(M.white).sweep({ path: plus(0.18), closed: true, y: foot - 0.25, profile: g.near ? [[0, 0], [0.12, 0.06], [0.14, 0.18], [0, 0.25]] : [[0, 0], [0.14, 0.12], [0, 0.25]] });
  g.mat(M.zinc);
  apron(g, plus(0.19), foot - 0.005, ring, foot + 0.03);
  const W = { w: 1.32, h: 2.45, sill: 0.6, head: 'round', reveal: 0.28, bars: [4, 5], lit: 0.5, frameMat: M.frame, frame: 0.07 };
  const f = g.facade({
    path: ring, closed: true, y: foot, trimMat: M.white, storeys: [{ h: top - foot, mat: wall, window: W }],
    segments: Object.fromEntries(ring.map((_, i) => [i, { bays: 1, margin: g.far ? 0.9 : 0 }])),
  });
  cornerPilasters(g.mat(M.white), ring, { y: foot, h: top - foot, w: 0.6, proj: 0.14, cap: 0.8, base: 0.34 });
  if (!g.far) {
    const over = g.part((p) => {
      archTrim(p.mat(M.white), { y: foot + W.sill, w: W.w, h: W.h, t: 0.2, d: 0.09, key: false });
      p.box({ w: W.w + 0.5, h: 0.12, d: 0.16, y: foot + W.sill - 0.12, z: 0.08, open: 'k' });
      p.box({ w: 2.1, h: 0.86, d: 0.05, y: 19.85, z: 0.025, open: 'k' });
    });
    for (const s of f.segments) s.frame(() => g.put(over, s.len / 2, 0, 0));
  }
  if (g.near) {
    // carved capitals: two rows of leaves under small volutes
    const leaf = g.part((p) => {
      p.mat(M.white);
      for (const [y, d] of [[0, 0.1], [0.24, 0.16]]) for (const x of [-0.2, 0, 0.2]) p.box({ w: 0.15, h: 0.24, d, x, y, z: 0.14 + d / 2 - 0.02, open: 'k' });
    });
    ring.forEach((p, i) => onRun(g, p, ring[(i + 1) % 8], (len) => { for (const x of [0.3, len - 0.3]) g.put(leaf, x, top - 0.78, 0); }));
  }
  order(g.mat(M.white), { path: ring, closed: true, y: top, h: Y.drum - top, order: 'corinthian', proj: 0.72, dentils: g.near });
  // the dark attic, the faceted dome
  g.mat(M.metal);
  apron(g, plus(0.74), Y.drum - 0.005, plus(0.2), Y.drum + 0.12);
  skirt(g, plus(0.2), true, Y.drum + 0.1, 23.45);
  g.sweep({ path: plus(0.2), closed: true, y: 23.42, profile: g.near ? [[0, 0], [0.1, 0.06], [0.14, 0.2], [0.02, 0.28]] : [[0, 0], [0.14, 0.18], [0, 0.28]] });
  const all = [[23.68, 5.3], [24.3, 5.22], [25.0, 5.02], [25.7, 4.76], [26.4, 4.4], [27.1, 3.98], [27.75, 3.5], [28.3, 2.96], [28.7, 2.4], [29.0, 1.7]];
  const rows = g.near ? all : g.mid ? all.filter((_, i) => i % 3 === 0) : [all[0], all[3], all[6], all[9]];
  const rings = rows.map(([y, r]) => at(ngon(8, r), y));
  g.mat(M.tiles);
  for (let i = 0; i < 8; i++) sheet(g, rings.map((r) => [r[i], r[(i + 1) % 8]]), { smooth: true });
  if (g.near) { g.mat(M.metal); for (let i = 0; i < 8; i++) g.tube({ path: rings.map((r) => r[i]), r: 0.05, segments: 5 }); }
  lantern(g, M);
  g.pop();
}

function lantern(g, M) {
  const a = 1.78, y0 = 28.7, y1 = 31.9, y2 = Y.lantern, ring = ngon(8, a), s = 2 * a * Math.tan(Math.PI / 8);
  const W = { w: 0.86, h: 2.0, sill: 0.8, reveal: 0.12, bars: [4, 6], lit: 0.4, frameMat: M.frame, frame: 0.05 };
  if (g.far) {
    skirt(g.mat(M.mix), ring, true, y0, y1);
  } else {
    g.facade({ path: ring, closed: true, y: y0, segments: Object.fromEntries(ring.map((_, i) => [i, { bays: 1, margin: 0 }])), storeys: [{ h: y1 - y0, mat: M.wall, window: W }], trimMat: M.white });
    const t = g.part((p) => {
      p.mat(M.white);
      if (p.near) p.sweepV({ path: [[-W.w / 2, y0 + W.sill], [-W.w / 2, y0 + W.sill + W.h], [W.w / 2, y0 + W.sill + W.h], [W.w / 2, y0 + W.sill]], z: 0, closed: true, profile: [[0, 0], [0.05, 0], [0.05, 0.1], [0, 0.1]] });
    });
    if (g.near) ring.forEach((p, i) => onRun(g, p, ring[(i + 1) % 8], () => g.put(t, s / 2, 0, 0)));
    // the consoles on the corners: a pedestal, a scroll that rolls out, a tail up to the cornice, the cornice broken out over it
    const v = g.part((p) => {
      p.mat(M.white).push().rotY(-90);
      const pts = p.near ? [[-0.12, 0], [0.38, 0], [0.38, 0.62], [0.58, 0.7], [0.72, 0.9], [0.67, 1.14], [0.46, 1.3], [0.28, 1.55], [0.19, 2.1], [0.22, 2.5], [0.36, 2.72], [0.34, 3.0], [-0.12, 3.2]] : [[-0.12, 0], [0.38, 0], [0.7, 0.88], [0.24, 1.55], [0.35, 3.0], [-0.12, 3.2]];
      p.extrude({ pts, z0: -0.12, z1: 0.12 });
      p.pop();
      // the cornice broken out over the console: two fasciae and the dark tin on them
      if (p.near) p.box({ w: 0.4, h: 0.3, d: 0.3, y: y1 - y0 + 0.06, z: 0.33, open: 'kt' });
      p.box({ w: 0.54, h: 0.3, d: 0.36, y: y2 - y0 - 0.36, z: 0.58, open: 'kt' });
      p.mat(M.metal).box({ w: 0.66, h: 0.07, d: 0.46, y: y2 - y0 - 0.06, z: 0.58, open: 'k' });
    });
    const R = a / Math.cos(Math.PI / 8);
    for (let i = 0; i < 8; i++) { g.push().rotY(22.5 + i * 45).at(0, y0, R); g.stamp(v); g.pop(); }
  }
  order(g.mat(M.white), { path: ring, closed: true, y: y1, h: y2 - y1, order: 'tuscan', proj: 0.55 });
  // the little roof in two steps, the turnip, the cross
  g.mat(M.metal);
  const roof = [[(a + 0.55) * 1.0824, y2 - 0.01], [2.0, 32.95], [1.7, 33.35], [1.56, 33.85], [1.72, 33.95], [1.72, 34.05], [1.55, 34.15], [1.42, 34.6], [1.18, 35.1], [0.86, 35.6], [0.62, 35.95]];
  g.lathe({ sides: 8, crease: 25, profile: g.near ? roof : roof.filter((_, i) => [0, 2, 4, 7, 9, 10].includes(i)) });
  g.lathe({ segments: g.seg(14, 8, 5), crease: 40, profile: g.near ? [[0.66, 35.93], [0.66, 36.05], [0.46, 36.15], [0.42, 36.4], [0.7, 36.65], [0.84, 37.0], [0.8, 37.25], [0.55, 37.5], [0.24, 37.68], [0.12, 37.85]] : [[0.6, 35.95], [0.42, 36.35], [0.84, 37.0], [0.5, 37.5], [0.1, 37.85]] });
  crown(g, M, 38.05, 0.24, Y.cross);
}

/** The gilt ball at `y` and the cross over it. */
function crown(g, M, y, r, top) {
  g.mat(M.gold).flood(1.5);
  g.ball({ r, y, segments: g.seg(14, 8, 5), rings: g.seg(8, 5, 3) });
  g.push().at(0, y + r * 0.9, 0);
  const h = top - y - r * 0.9;
  if (g.far) farCross(g, h);
  else g.cross({ h, type: 'orthodox', ball: 0, w: h * 0.42, thick: h * 0.032 });
  g.pop();
  g.flood(1);
}

/* ------------------------------------------------------------------------------------------ the bell tower */

/** An open tier: four arched walls, `h` half its width, from `y0` to `y1`; the opening `w` from `f` to `c`. */
function tier(g, M, { h, y0, y1, w, f, c, strip, rail }) {
  const t = 0.55, q = h - t, sp = c - w / 2;
  const side = g.part((p) => {
    p.mat(M.wall).wallOpenings({ x0: -h, y0, w: 2 * h, h: y1 - y0, holes: [{ x: 0, y: f, w, h: c - f, head: 'round' }], depth: t, z: h });
    p.mat(M.white);
    for (const s of [-1, 1]) {
      flatPilaster(p, { x: s * (h - 0.4), y: f, z: h, h: y1 - f, w: 0.6, proj: 0.13, cap: 0.5, base: 0.24 });
      const i = w / 2, o = h - 0.72;
      if (p.near) p.box({ w: o - i, h: 0.17, d: 0.09, x: s * ((o + i) / 2), y: sp - 0.17, z: h + 0.045, open: 'k' });
      if (strip && p.near) p.mat(M.wall).box({ w: 0.42, h: sp - 0.5 - f, d: 0.05, x: s * ((o + i) / 2), y: f + 0.2, z: h + 0.025, open: 'k' }).mat(M.white);
      if (p.near) for (const [y, d] of [[y1 - 0.5, 0.1], [y1 - 0.32, 0.15]]) for (const u of [-0.19, 0, 0.19]) p.box({ w: 0.14, h: 0.18, d, x: s * (h - 0.4) + u, y, z: h + 0.12 + d / 2, open: 'k' });
    }
    archTrim(p, { y: f, z: h, w, h: c - f, t: 0.22, d: 0.08, key: true, jambs: false });
    if (rail) p.balustrade({ path: [[-w / 2, h - 0.25], [w / 2, h - 0.25]], y: f, h: 0.95, spacing: 0.25, thick: 0.18, pedestals: 0 });
    else p.mat(M.door).box({ w, h: 0.13, d: 0.13, y: sp, z: h - 0.32, open: 'lr' });
  });
  turn(g, () => g.stamp(side));
  g.mat(M.dark);
  g.quad([-q, f - 0.02, q], [q, f - 0.02, q], [q, f - 0.02, -q], [-q, f - 0.02, -q]);
  g.quad([-q, y1, -q], [q, y1, -q], [q, y1, q], [-q, y1, q]);
  g.mat(M.shade);
  turn(g, () => { g.push().rotY(180); g.wallOpenings({ x0: -q, y0: f, w: 2 * q, h: y1 - f, holes: [{ x: 0, y: f, w, h: c - f, head: 'round' }], depth: 0, z: -q }); g.pop(); });
}

/** Strips on both sides of every corner of an octagonal tier. */
const strips = (g, M, ring, y0, y1, w) => cornerPilasters(g.mat(M.white), ring, { y: y0, h: y1 - y0, w, proj: 0.07, cap: 0.2, base: 0.12 });

function bellTower(g, M) {
  g.push().at(TOWER[0], 0, TOWER[1]);
  const a = 2.88, b = 2.5, p0 = 8.6, p1 = 12.25, r0 = 15.35, r1 = 19.2, wall = g.far ? M.mix : M.wall;
  // the pedestal over the roof of the refectory
  g.mat(wall);
  skirt(g, square(3.05), true, Y.eave - 0.1, p0 - 0.3);
  g.mat(M.white).sweep({ path: square(3.05), closed: true, y: p0 - 0.3, profile: g.near ? [[0, 0], [0.12, 0.06], [0.16, 0.2], [0, 0.3]] : [[0, 0], [0.15, 0.2], [-0.15, 0.3]] });
  if (!g.far) {
    apron(g.mat(M.zinc), square(3.06), p0 - 0.01, square(a), p0 + 0.01);
    turn(g, () => {
      g.mat(M.white).box({ w: 1.9, h: 1.3, d: 0.05, y: 6.85, z: 3.075, open: 'k' });
      for (const s of [-1, 1]) g.box({ w: 0.72, h: 1.75, d: 0.08, x: s * 2.62, y: 6.55, z: 3.09, open: 'kbt' });
    });
  }
  if (g.far) {
    skirt(g.mat(M.mix), square(a), true, p0 - 0.1, p1);
    skirt(g, square(b), true, 15.2, r1);
    // from far away the arches are dark fields on the walls
    turn(g, () => {
      for (const [h, f, c] of [[a, p0, 11.96], [b, r0, 19.0]]) g.mat(M.dark).face([[-0.9, f, h + 0.05], [0.9, f, h + 0.05], [0.9, c - 0.9, h + 0.05], [0, c, h + 0.05], [-0.9, c - 0.9, h + 0.05]]);
    });
  } else {
    tier(g, M, { h: a, y0: p0 - 0.05, y1: p1, w: 1.84, f: p0, c: 11.96, strip: true });
    tier(g, M, { h: b, y0: 15.25, y1: r1, w: 1.77, f: r0, c: 19.0, rail: true });
    g.mat(M.bronze);
    bell(g, { y: 11.2, d: 1.35 });
    if (g.near) for (const [x, z, d] of [[0.1, a - 0.32, 0.95], [a - 0.32, 0, 0.8], [0, 0.32 - a, 0.7], [0.32 - a, 0, 0.62]]) bell(g, { x, y: 11.0, z, d });
  }
  order(g.mat(M.white), { path: square(a), closed: true, y: p1, h: Y.bells - p1, order: 'tuscan', proj: 0.46, friezeMat: wall });
  // the pediments on the four sides and the block behind them
  g.mat(wall);
  skirt(g, square(a), true, Y.bells - 0.02, 15.1);
  g.mat(M.white).sweep({ path: square(a), closed: true, y: 15.08, profile: g.near ? [[0, 0], [0.12, 0.06], [0.16, 0.18], [0, 0.26]] : [[0, 0], [0.15, 0.18], [0, 0.26]] });
  apron(g.mat(M.zinc), square(a + 0.01), 15.335, square(b), 15.345);
  turn(g, () => gable(g, { w: 2 * a, y: Y.bells, z: a, rise: 1.36, recess: 0.08, depth: 0.05, cornice: { h: 0.26, proj: 0.44 }, mat: M.white, tympanumMat: wall, roofMat: M.zinc }));
  order(g.mat(M.white), { path: square(b), closed: true, y: r1, h: Y.bells2 - r1, order: 'corinthian', proj: 0.46, friezeMat: wall });
  // the step over the second tier and its slope to the octagons
  g.mat(wall);
  skirt(g, square(2.42), true, Y.bells2 - 0.02, 21.62);
  apron(g.mat(M.zinc), square(b + 0.46), Y.bells2 - 0.005, square(2.41), Y.bells2 + 0.1);
  const c1 = cutRect(4.2, 4.2, 0.92), c1t = cutRect(3.9, 3.9, 0.88), c2 = cutRect(3.7, 3.7, 0.8), grow = (r, s) => r.map((p) => [p[0] * s, p[1] * s]);
  g.mat(M.zinc).sweep({ path: square(2.42), closed: true, y: 21.6, profile: [[0, 0], [0.14, 0.05], [0.14, 0.13], [0, 0.16]] });
  const sq = square(2.43);
  g.loft({ rings: [at([sq[0], sq[1], sq[1], sq[2], sq[2], sq[3], sq[3], sq[0]], 21.75), at(c1, 22.6)], closed: true, smooth: false });
  // the tier of the clock, a little battered, and the tier of the panels
  const cor = (path, y, h, proj) => g.mat(M.white).sweep({ path, closed: true, y, profile: g.near ? [[0.02, 0], [0.08, h * 0.2], [0.1, h * 0.4], [proj * 0.7, h * 0.55], [proj, h * 0.66], [proj, h], [0, h + 0.02]] : [[0, 0], [proj, h * 0.6], [proj, h], [0, h]] });
  g.mat(wall).loft({ rings: [at(c1, 22.55), at(c1t, 24.5)], closed: true, smooth: false });
  cor(c1t, 24.48, 0.52, 0.42);
  apron(g.mat(M.zinc), grow(c1t, 1.18), 24.995, c2, 25.3);
  g.mat(wall);
  skirt(g, c2, true, 25.2, 27.85);
  cor(c2, 27.83, 0.5, 0.44);
  if (!g.far) {
    strips(g, M, c1, 22.6, 24.5, 0.16);
    strips(g, M, c2, 25.3, 27.85, 0.2);
    const clock = g.part((p) => {
      p.push().at(0, 23.55, 2.02).rotX(-2.4);
      p.mat(M.white).push().rotX(90).cyl({ r: 0.6, h: 0.1, y: 0, segments: p.seg(18, 10) }).pop();
      p.mat(M.dark).push().rotX(90).cyl({ r: 0.48, h: 0.04, y: 0.09, segments: p.seg(18, 10) }).pop();
      if (p.near) p.mat(M.white).push().at(0, -0.02, 0.06).scale(1, 1, 0.5).wreath({ r: 0.72, thick: 0.13 }).pop();
      p.pop();
    });
    const panel = g.part((p) => {
      const z = 1.85, w = 1.2, y = 25.75, h = 1.7;
      p.mat(M.white).box({ w: w + 0.3, h: h + 0.3, d: 0.05, y: y - 0.15, z: z + 0.025, open: 'k' });
      p.mat(M.wall).box({ w, h, d: 0.03, y, z: z + 0.06, open: 'k' });
    });
    turn(g, () => { g.stamp(clock); g.stamp(panel); });
    // plain panels on the cut corners
    const u = (3.7 / 2 - 0.4) * Math.SQRT2;
    for (let i = 0; i < 4; i++) { g.push().rotY(45 + i * 90); g.mat(M.white).box({ w: 0.6, h: 1.9, d: 0.04, y: 25.65, z: u + 0.02, open: 'k' }); g.pop(); }
  }
  // the roof, the flared foot of the spire, the spire
  g.mat(M.metal);
  const k = 1.0824, roof = [[2.4, 28.32], [1.95, 28.75], [1.76, 29.25], [1.6, 29.65], [1.62, 29.75], [1.35, 29.95], [1.22, 30.3], [1.22, 30.45], [1.4, 30.62], [1.41, 30.85], [1.24, 31.3], [0.97, 32.0], [0.7, 33.1], [0.49, 34.4], [0.33, 36.1], [0.2, 38.2], [0.09, 40.6]];
  g.loft({ rings: [at(grow(c2, 1.235), 28.325), at(ngon(8, 1.95), 28.75)], closed: true, smooth: false });
  const line = g.near ? roof.slice(1) : roof.filter((_, i) => (g.mid ? [1, 3, 6, 8, 9, 11, 13, 16] : [1, 6, 8, 11, 16]).includes(i));
  g.lathe({ sides: g.far ? 6 : 8, crease: 25, profile: line.map(([r, y]) => [r * k, y]) });
  crown(g, M, Y.ball, 0.28, Y.tower);
  g.pop();
}

export function build(k, env) {
  const g = k.geo(env);
  const M = palette(k);
  g.flood(1);
  block(g, M);
  low(g, M);
  centre(g, M);
  bellTower(g, M);
  chapel(g, M);
  return g;
}

export function collision(c) {
  c.ring(BLOCK, 0, Y.block);
  c.ring(WEST, 0, Y.eave);
  c.ring(EAST, 0, Y.eave);
  c.ring(ngon(8, 5.4).map((p) => [p[0] + DOME[0], p[1] + DOME[1]]), 0, Y.drum);
  c.ring(square(2.9).map((p) => [p[0] + TOWER[0], p[1] + TOWER[1]]), 0, Y.bells2);
  chapelWalls(c);
}
