/**
 * The Sytny Market, the oldest of the city (on this place since 1711); the covered hall of 1912–1913 by M. S. Lyalevich. Dossier:
 * docs/style/landmarks.md §4.2 (row `sytny-market`). A long low hall with a glazed raised roof: in every bay between broad piers five
 * narrow lights high under the eaves, in the middle a small gate tower with a deep arched door up a flight of steps and a loft window.
 *
 * Measured on the frontal photograph PastVu 155514 (1979): the gate tower (5.4 m on the map) gives the scale, 46.8 pixels to the
 * metre on the front; the depth of the camera is guessed at 55 m, so the raised roof is good to about half a metre. Colours from
 * the same picture and 155512; no photograph of the present day was found, so they are those of 1979 [E]. The back and the ends
 * repeat the front without the gate [E].
 *
 * Local frame: +z = north-east, onto Sytninskaya Square; y = 0 the pavement.
 */
import { onRun } from '../../../world/landmark/ext/south-west/common.js';
import { upTri } from '../../../world/landmark/ext/nevsky/roof.js';

export const meta = {
  id: 'sytny-market',
  name: 'Сытный рынок',
  replaces: [40016292],
  at: { e: -353.01, n: 1994.75 },
  facing: 63.51,
  ground: 'curb',
  radius: 62,
  height: 17,
  midTo: 600,
  flood: { color: '#FFE2BC', strength: 0.15 },
  glass: { use: 'hall', look: [70, 20, 20, 20] },
  studio: { detail: [9, 7, 32, 22, 14, 10] },
};

/** Heights over the pavement. */
export const Y = { base: 0.6, sill: 4.45, head: 6.15, band: 6.75, eave: 7.4, clear: 9.4, glass: 12.5, ridge: 14.2, landing: 1.92, spring: 4.87, crown: 6.05, tower: 10.35, cap: 11.6, annex: 4.6 };
/** The gate tower: middle, width of its foot and of its upper stage. */
export const GATE = { x: 1.9, foot: 6.1, top: 5.4, door: 2.35 };
const Z = 14, X0 = -49.66, X1 = 49.65, ZB = -16.45;
/** The raised hall. */
const HALL = [[-40.7, 7.0], [43.3, 7.0], [43.3, -8.0], [-40.7, -8.0]];

function materials(k) {
  const K = k.KIND, T = k.PATTERN;
  return {
    wall: k.mat(K.plaster, '#D6B9A2'),
    pier: k.mat(K.plaster, '#A98370', { pattern: T.ashlar, param: 42 }),
    band: k.mat(K.plaster, '#A37C6A'),
    light: k.mat(K.plaster, '#CDB19C'),
    base: k.mat(K.stone, '#8D867D', { pattern: T.ashlar, param: 45 }),
    step: k.mat(K.stone, '#8F8A83'),
    dark: k.mat(K.plaster, '#5C4A41', { ao: 0.3, flood: 0.2 }),
    door: k.mat(K.wood, '#3F3028'),
    frame: k.mat(K.wood, '#6B5B50'),
    bar: k.mat(K.flat, '#5B4642'),
    roof: k.mat(K.roof, '#6E4742', { pattern: T.seams, param: 60, flood: 0 }),
    rib: k.mat(K.roof, '#6A4540', { flood: 0 }),
    pipe: k.mat(K.flat, '#9DA3A5'),
    sign: k.mat(K.flat, '#E9C489', { flood: 1.4 }),
    rail: k.mat(K.flat, '#E4E2DC'),
  };
}

/** Bays on one run of wall in its own frame (x from the left end): piers, panels, five narrow lights in each. */
function bays(g, M, k, from, to, n, gap = -1) {
  const w = (to - from) / n, pw = 1.0, pane = 0.58, step = 0.94;
  const bay = g.part((p) => {
    const a = w - pw, xs = gap >= 0 ? [] : [-2, -1, 0, 1, 2].map((i) => i * Math.min(step, (a - 0.8) / 4.6)), holes = xs.map((x) => ({ x, y: Y.sill, w: pane, h: Y.head - Y.sill }));
    p.mat(M.wall);
    k.wallOpenings(p, { x0: -a / 2, y0: Y.base, w: a, h: Y.band - Y.base, holes: p.near ? holes : [], depth: p.near ? 0.24 : 0, z: -0.14 });
    if (p.near) {
      for (const q of holes) { p.mat(M.frame).window({ ...q, bars: [1, 4], frameMat: M.frame, reveal: 0.18, z: -0.14, lit: 0.7, sill: false }); }
      p.mat(M.light).box({ w: 4.6, h: 0.1, d: 0.12, y: Y.sill - 0.1, z: -0.09, open: 'k' });
    } else { p.mat({ ...k.M.glass, aux: p.litAux(0.7) }); for (const q of holes) p.quad([q.x - pane / 2, q.y, -0.12], [q.x + pane / 2, q.y, -0.12], [q.x + pane / 2, Y.head, -0.12], [q.x - pane / 2, Y.head, -0.12]); }
  });
  for (let i = 0; i < n; i++) g.put(bay, from + (i + 0.5) * w, 0, 0);
  for (let i = 0; i <= n; i++) {
    const x = i === 0 ? from + pw / 4 : i === n ? to - pw / 4 : from + i * w, ww = i === 0 || i === n ? pw / 2 : pw;
    g.mat(M.pier).box({ w: ww, h: Y.band - Y.base, d: 0.16, x, y: Y.base, z: -0.06, open: 'kbt' });
    if (g.near && i % 2 === 1) g.mat(M.pipe).tube({ path: [[x, Y.eave - 0.05, 0.42], [x, Y.band - 0.05, 0.4], [x, Y.band - 0.5, 0.14], [x, 0.4, 0.14], [x, 0.22, 0.36]], r: 0.085, segments: 6 });
  }
  g.mat(M.base).box({ w: to - from, h: Y.base, d: 0.2, x: (from + to) / 2, z: -0.04, open: 'kb' });
  g.mat(M.band).box({ w: to - from, h: Y.eave - Y.band, d: 0.2, x: (from + to) / 2, y: Y.band, z: -0.06, open: 'kt' });
}

/** The gate tower with its steps. */
function gate(g, M, k) {
  const h = GATE.foot / 2, t = GATE.top / 2, w = GATE.door, z = 0.24;
  g.push().at(GATE.x, 0, Z);
  const door = { x: 0, y: 0, w, h: Y.crown, head: 'round' };
  g.mat(M.pier);
  k.wallOpenings(g, { x0: -h, y0: 0, w: 2 * h, h: Y.eave, holes: [door], depth: 0.5, z });
  for (const s of [-1, 1]) { const q = [[s * h, 0, z], [s * h, 0, -0.3], [s * h, Y.eave, -0.3], [s * h, Y.eave, z]]; if (s > 0) g.quad(...q); else g.quad(q[1], q[0], q[3], q[2]); }
  g.mat(M.band).box({ w: 2 * h + 0.16, h: 0.5, d: 0.2, y: Y.eave - 0.5, z: z + 0.02, open: 'k' });
  // the passage: steps up to a pair of doors
  g.mat(M.dark);
  if (!g.far) {
    const zi = -4.4, hw = w / 2;
    g.quad([-hw, 0, z - 0.5], [-hw, 0, zi], [-hw, Y.crown, zi], [-hw, Y.crown, z - 0.5]);
    g.quad([hw, 0, zi], [hw, 0, z - 0.5], [hw, Y.crown, z - 0.5], [hw, Y.crown, zi]);
    g.vault({ w, rise: hw, y: Y.crown - hw, z0: z - 0.5, z1: zi });
    g.quad([-hw, 0, zi], [hw, 0, zi], [hw, Y.crown, zi], [-hw, Y.crown, zi]);
    g.push().at(0, Y.landing, zi).mat(M.door).door({ w: 1.7, h: 2.6, leaves: 2, transom: 0.5, mat: M.door, reveal: -0.05, lit: 1 }).pop();
    const n = 12, run = 0.28, front = 0.55;
    g.mat(M.step).stairs({ w: w - 0.02, n, rise: Y.landing / n, run, z: front, sides: false });
    g.quad([-hw, Y.landing, front - n * run], [hw, Y.landing, front - n * run], [hw, Y.landing, zi], [-hw, Y.landing, zi]);
  } else g.quad([-w / 2, 0, z - 0.2], [w / 2, 0, z - 0.2], [w / 2, Y.crown, z - 0.2], [-w / 2, Y.crown, z - 0.2]);
  if (g.near) {
    // light wedge stones and the keystone
    const r0 = w / 2, r1 = w / 2 + 0.85;
    for (let i = 0; i < 9; i++) {
      const a0 = Math.PI * (i / 9) + 0.015, a1 = Math.PI * ((i + 1) / 9) - 0.015, y0 = Y.crown - r0, R = i === 4 ? r1 + 0.15 : r1 - (i % 2 ? 0.12 : 0);
      g.mat(i === 4 ? M.pier : M.light).extrude({ pts: [[r0 * Math.cos(a0), y0 + r0 * Math.sin(a0)], [R * Math.cos(a0), y0 + R * Math.sin(a0)], [R * Math.cos(a1), y0 + R * Math.sin(a1)], [r0 * Math.cos(a1), y0 + r0 * Math.sin(a1)]], z0: z, z1: z + (i === 4 ? 0.16 : 0.05) });
    }
    g.mat(M.light);
    for (const s of [-1, 1]) g.box({ w: 0.5, h: 0.2, d: 0.14, x: s * (w / 2 + 0.2), y: Y.spring - 0.1, z: z + 0.05, open: 'k' });
    for (const s of [-1, 1]) g.mat(M.bar).box({ w: 0.12, h: 0.55, d: 0.25, x: s * 2.1, y: 3.6, z: z + 0.12 });
  }
  // the upper stage with the loft window
  const d = 5, y0 = Y.eave, ring = [[-t, z - 0.1], [t, z - 0.1], [t, z - d], [-t, z - d]];
  g.mat(M.pier).wall({ path: ring, closed: true, y: y0, h: Y.tower - y0 });
  if (!g.far) {
    const zf = z - 0.1;
    g.mat(M.light);
    for (const s of [-1, 1]) g.box({ w: 0.75, h: 1.95, d: 0.06, x: s * 1.25, y: 7.8, z: zf + 0.03, open: 'k' });
    for (const s of [-1, 1]) g.mat(M.pier).box({ w: 0.95, h: 0.14, d: 0.12, x: s * 2.2, y: 9.45, z: zf + 0.06, open: 'k' });
    g.mat(M.frame).window({ w: 1.2, h: 1.85, y: 7.8, bars: [2, 3], frameMat: M.frame, reveal: -0.03, z: zf + 0.02, lit: 0.4 });
    if (g.near) for (const x of [-0.75, 0, 0.75]) g.push().at(x, 10.0, zf + 0.12).rotX(90).mat(M.rail).lathe({ profile: [[0.05, 0], [0.09, 0.12], [0.22, 0.3], [0.2, 0.31], [0.03, 0.1]], segments: 12 }).pop();
  }
  g.mat(M.band).sweep({ path: ring, closed: true, y: Y.tower - 0.3, profile: [[0, 0], [0.12, 0.08], [0.42, 0.24], [0.44, 0.36], [0, 0.36]] });
  const e = k.offsetPath(ring, true, 0.42), zc = z - 0.1 - d / 2;
  g.mat(M.roof);
  e.forEach((a, i) => { const b = e[(i + 1) % 4]; upTri(g, [a[0], Y.tower + 0.06, a[1]], [b[0], Y.tower + 0.06, b[1]], [0, Y.cap, zc]); });
  g.pop();
}

/** The low roof round the hall, the sloping glass over it, the top roof and the letters. */
function roofs(g, M, k) {
  const wall = [[X0, Z], [X1, Z], [X1, ZB], [X0, ZB]], eave = k.offsetPath(wall, true, 0.45), at = (p, y) => [p[0], y, p[1]];
  const upper = k.offsetPath(HALL, true, -1.0), over = k.offsetPath(HALL, true, -0.7), foot = k.offsetPath(HALL, true, -0.06);
  g.mat(M.roof);
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; g.quad(at(eave[i], Y.eave), at(eave[j], Y.eave), at(foot[j], Y.clear), at(foot[i], Y.clear)); }
  g.mat(M.band).wall({ path: eave, closed: true, y: Y.eave - 0.14, h: 0.14 });
  // the underside of the eaves
  g.mat(M.band);
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; g.quad(at(wall[i], Y.eave - 0.14), at(wall[j], Y.eave - 0.14), at(eave[j], Y.eave - 0.14), at(eave[i], Y.eave - 0.14)); }
  for (let i = 0; i < 4; i++) {
    const a = HALL[i], b = HALL[(i + 1) % 4], c = upper[i], d = upper[(i + 1) % 4], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    onRun(g, a, b, () => {
      const y0 = Y.clear, y1 = Y.glass, dz = -1.0, n = Math.round(l / 5.25), w = l / n;
      const P = (x, t, out) => [x, y0 + (y1 - y0) * t + out * 0.3, dz * t + out];
      const inset = Math.abs(Math.hypot(d[0] - c[0], d[1] - c[1]) - l) / 2;
      g.mat(M.rib).quad([0, y0, 0], [l, y0, 0], [l - inset, y1, dz], [inset, y1, dz]);
      if (l < 20 && g.far) return;
      for (let j = 0; j < n; j++) {
        const x0 = Math.max(j * w + 0.32, inset + 0.3), x1 = Math.min((j + 1) * w - 0.32, l - inset - 0.3), ta = 0.13, tb = 0.88;
        g.mat({ ...k.M.glass, aux: g.litAux(0.8) }).quad(P(x0, ta, 0.04), P(x1, ta, 0.04), P(x1, tb, 0.04), P(x0, tb, 0.04));
        if (!g.near) continue;
        g.mat(M.bar);
        const m = 12;
        for (let q = 0; q <= m; q++) { const x = x0 + ((x1 - x0) * q) / m, s = q % 4 ? 0.022 : 0.045; g.quad(P(x - s, ta, 0.07), P(x + s, ta, 0.07), P(x + s, tb, 0.07), P(x - s, tb, 0.07)); }
        for (const q of [ta, 0.38, 0.63, tb]) g.quad(P(x0, q - 0.012, 0.075), P(x1, q - 0.012, 0.075), P(x1, q + 0.012, 0.075), P(x0, q + 0.012, 0.075));
      }
    });
  }
  const zm = (HALL[0][1] + HALL[2][1]) / 2, e = over, r0 = [e[0][0] + 6.5, zm], r1 = [e[1][0] - 6.5, zm];
  g.mat(M.roof);
  const T = Y.glass + 0.05;
  g.quad(at(e[0], T), at(e[1], T), at(r1, Y.ridge), at(r0, Y.ridge));
  g.quad(at(e[2], T), at(e[3], T), at(r0, Y.ridge), at(r1, Y.ridge));
  g.face([at(e[1], T), at(e[2], T), at(r1, Y.ridge)]);
  g.face([at(e[3], T), at(e[0], T), at(r0, Y.ridge)]);
  g.mat(M.band).wall({ path: e, closed: true, y: Y.glass - 0.16, h: 0.22 });
  // the chimney of the boiler house
  g.mat(M.bar).cyl({ r: 0.28, h: 3.0, x: -6.0, y: 13.4, z: 0, segments: g.seg(10, 7, 5) });
  if (g.far) return;
  // the letters on their frame
  const zs = 4.6, ys = 13.35;
  g.mat(M.rail).box({ w: 25, h: 0.16, d: 0.2, x: 0.4, y: ys - 0.3, z: zs });
  if (g.near) { g.mat(M.bar); for (let i = 0; i <= 12; i++) g.box({ w: 0.07, h: 1.9, d: 0.07, x: 0.4 - 12 + i * 2, y: ys - 0.75, z: zs - 0.1 }); }
  g.text({ text: 'СЫТНЫЙ РЫНОК', h: 1.12, w: 21.8, x: 0.4, y: ys, z: zs + 0.04, mat: M.sign, font: 'serif', bold: true, spacing: 0.3 });
  // ventilators
  const vent = g.part((p) => { p.mat(M.rib).box({ w: 1.0, h: 0.9, d: 1.0, open: 'b' }); p.lathe({ profile: [[0.6, 0.9], [0.85, 0.95], [0.01, 1.5]], sides: 4 }); });
  for (const x of [-28, -14, 16, 30]) g.put(vent, x, Y.ridge - 0.35, zm);
}

export function build(k, env) {
  const g = k.geo(env), M = materials(k);
  onRun(g, [X0, Z], [X1, Z], (l) => { bays(g, M, k, 0, GATE.x - GATE.foot / 2 - X0, 9); bays(g, M, k, GATE.x + GATE.foot / 2 - X0, l, 8); });
  onRun(g, [X1, ZB], [X0, ZB], (l) => bays(g, M, k, 0, l, 17));
  onRun(g, [X0, ZB], [X0, Z], (l) => bays(g, M, k, 0, l, 5));
  onRun(g, [X1, Z], [X1, ZB], (l) => bays(g, M, k, 0, l, 5));
  gate(g, M, k);
  roofs(g, M, k);
  // the low annexe at the north-west end
  const annex = [[X1, 13.06], [53.64, 13.14], [53.78, 7.1], [55.61, 7.13], [55.99, -9.56], [52.79, -9.63], [52.9, -14.27], [X1, -14.3]];
  g.facade({ path: annex, closed: false, bay: 3.2, trimMat: M.light, plinth: { h: Y.base, proj: 0.06, mat: M.base }, storeys: [{ h: Y.annex - Y.base - 0.4, mat: M.wall, window: { w: 1.1, h: 1.5, sill: 1.2, bars: [2, 2], frameMat: M.frame, reveal: 0.2 } }], cornice: { h: 0.4, proj: 0.3 } });
  g.mat(M.roof).face(k.offsetPath(annex, false, 0.3).map((p) => [p[0], Y.annex + 0.02, p[1]]), { concave: true });
  return g;
}

export function collision(c) {
  c.osm();
}
