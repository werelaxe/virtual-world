/**
 * Музей Штиглица (M. Messmacher, 1885–1896), Solyanoy Lane 15: a Renaissance palace of grey sandstone built for the drawing school
 * of Baron Stieglitz. Dossier: docs/style/landmarks.md §4.6.
 *
 * The plan is the OSM outline (`-1394028`) with its two courtyards [M]. The front was measured on «Art and Industry Academy SPB 02»
 * (Wikimedia Commons), a frontal picture turned upright: the 15.3 m of the middle, the 23 m of middle and shoulders and the wings give
 * the scale of three planes and with it the camera; heights are good to about 0.3 m [P]. The rest follows Commons «Stieglitz Museum
 * IMG 3326 01», PastVu 1583603, 1591241, 1035936 [P]; the roofs PastVu 1591732, 1588956, 1592231, 120365 [P], their heights [E].
 *
 * - a middle of three deep arches between Corinthian columns under a pediment full of figures; shoulders one step back with a small
 *   window under a bull's eye; wings of three pairs of arched windows; ends with a statue in a niche under a round pediment;
 * - one cornice for all, under it a frieze of portraits on red and names of artists on blue;
 * - rusticated ground floor with barred windows in yellow sandstone, a plinth of brown granite, a bronze door;
 * - behind the pediment a green copper dome on a long rectangle, further back the great glass vault of the exhibition hall.
 *
 * Local frame: origin = the middle of the front, facing 87.2: +z = out onto Solyanoy Lane, +x = north (No. 13), −x = south (the church).
 */
import { tympanum } from '../../../world/landmark/ext/isaac-admiralty/index.js';
import { deck } from '../../../world/landmark/ext/east-gardens/common.js';
import { archTrim } from '../../../world/landmark/ext/small-churches/common.js';
import { candelabrum, console_, ironwork, mask, medallion, namePlate, scroll, swag } from './stieglitz-museum/ornament.js';

const OSM_ID = -1394028;
/** Levels [P]. */
export const Y = { granite: 1.9, dado: 3.15, sill: 3.3, rust: 7.65, name: 7.95, belt: 8.25, floor: 8.95, ped: 10.2, cap: 15.7, cornice: 18.0, attic: 19.9, apex: 21.6, dome: 28.4, ridge: 30.6 };
/** The stretches of the front from south to north: kind, from, to, plane of the ground floor. */
export const PARTS = [
  { k: 'end', x0: -32.62, x1: -26.48, z: -1.26 }, { k: 'wing', x0: -26.48, x1: -11.52, z: -2.61 }, { k: 'shoulder', x0: -11.52, x1: -7.64, z: -1.27 },
  { k: 'middle', x0: -7.64, x1: 7.64, z: 0 },
  { k: 'shoulder', x0: 7.64, x1: 11.22, z: -1.27 }, { k: 'wing', x0: 11.22, x1: 26.06, z: -2.84 }, { k: 'end', x0: 26.06, x1: 31.5, z: -2.06 },
];
/** How far the wall of the upper floor stands back behind the ground floor. */
const BACK = { end: 0.28, wing: 0.32, shoulder: 0.28, middle: 0.62 };
/** Names on the frieze and over the ground floor, as far as the photographs let them be read. */
const NAMES = { middle: ['ЭЙЗЕНГОЙТЪ', 'ПИНТУРИККIО', 'ГИРШФОГЕЛЬ'], shoulder: ['ЖАНЪ КУРТОА', 'ЛЕ-ГАСКОНЪ'], end: ['АНДРЕОЛИ', ''], wing: [['', '', 'БРУСТОЛОНЕ'], ['ДАНIИЛЪ МАРО', '', '']] };
const BELOW = { middle: ['СЕМЕНЪ УШАКОВЪ', 'ИВАНЪ МОТОРИНЪ'], shoulder: ['ПЬЕРИНО ДЕЛЬ ВАГА', 'ДЖОВАННИ ДА УДИНЕ'] };
/** Columns and arches of the middle. */
const COLS = [-5.95, -1.98, 1.98, 5.95], ARCH = [-3.97, 0, 3.97];
/** The green dome over the entrance hall, the glass vault over the exhibition hall: middle, half length, half depth. */
const DOME = { x: 0, z: -8.7, a: 11.2, b: 6.5 }, HALL = { x: -1.5, z: -45, a: 16.5, b: 11.5 };
const LAMPS = [[-9.74, 3.47], [12.16, 2.74]];
/** The gateway between the museum and the wing of the church. */
const GATE = { x0: -36.62, x1: -32.62, z: -1.6, w: 2.7, h: 5.4 };

export const meta = {
  id: 'stieglitz-museum',
  name: 'Музей Штиглица',
  replaces: [OSM_ID],
  at: { e: 1420.865, n: 442.18 },
  facing: 87.19,
  ground: 'curb',
  radius: 72,
  height: 31.6,
  midTo: 900,
  clear: [{ x: LAMPS[0][0], z: LAMPS[0][1], r: 1.4, props: true }, { x: LAMPS[1][0], z: LAMPS[1][1], r: 1.4, props: true }, { x: -34.6, z: -1.2, r: 2.1, barriers: true, props: true }],
  flood: { color: '#FFE4BF', strength: 0.4, rows: [0, 8.95, 18.0] },
  lamps: LAMPS.map(([x, z]) => ({ x, y: 4.2, z, I: 130, R: 20 })),
  glass: { use: 'hall', look: [32, 9, 40, 12] },
  studio: { detail: [0, 13, 0, 0, 12, 17] },
};

function materials(k) {
  const K = k.KIND, P = k.PATTERN;
  return {
    stone: k.mat(K.stone, '#A5A096'),
    pale: k.mat(K.stone, '#B7B2A7'),
    wall: k.mat(K.stone, '#97928A', { pattern: P.ashlar, param: 48 }),
    courses: k.mat(K.stone, '#9D988E', { pattern: P.ashlar, param: 252 }),
    block: k.mat(K.porous, '#98938A'),
    yellow: k.mat(K.stone, '#B39C70'),
    fig: k.mat(K.stone, '#ABA69C'),
    granite: k.mat(K.stone, '#80706A'),
    rough: k.mat(K.porous, '#75635C'),
    red: k.mat(K.stone, '#8E4A42'),
    blue: k.M.flat('#50719C'),
    navy: k.M.flat('#33548C'),
    letters: k.M.flat('#E8E4D8'),
    bronze: k.mat(K.bronze, '#3A3D38'),
    door: k.mat(K.bronze, '#41473F'),
    iron: k.mat(K.iron, '#25282A'),
    frame: k.mat(K.wood, '#4A3A2E'),
    glass: k.M.glass,
    light: k.M.lamp,
    flank: k.mat(K.plaster, '#C79B67', { pattern: P.ashlar, param: 50, flood: 0 }),
    yard: k.mat(K.plaster, '#C9AB7C', { flood: 0 }),
    stack: k.mat(K.plaster, '#B7AE9C', { flood: 0 }),
    copper: k.mat(K.patina, '#719A83', { pattern: P.scales, param: 45, flood: 0.35 }),
    rib: k.mat(K.patina, '#82AA93', { flood: 0.35 }),
    roof: k.mat(K.roof, '#8FA0A6', { pattern: P.seams, param: 60 }),
    rust: k.mat(K.roof, '#8A6257', { pattern: P.seams, param: 60 }),
    vault: k.mat(K.polished, '#7E939B', { pattern: P.seams, param: 46, flood: 0 }),
  };
}

/** Projecting rough blocks in courses over `x0..x1`, `y0..y1`, leaving out the openings `cut: [x0, x1, top]`. */
function rustic(g, m, { x0, x1, y0, y1, z, cut = [], course = 0.52, proud = 0.07, mat }) {
  if (!g.near) return;
  g.mat(mat || m.block);
  const n = Math.max(1, Math.round((y1 - y0) / course)), h = (y1 - y0) / n;
  for (let i = 0; i < n; i++) {
    let runs = [[x0, x1]];
    for (const [a, b, top] of cut) {
      if (y0 + i * h >= top) continue;
      runs = runs.flatMap(([p, q]) => [[p, Math.min(q, a)], [Math.max(p, b), q]].filter(([u, v]) => v - u > 0.12));
    }
    for (const [a, b] of runs) {
      const c = Math.max(1, Math.round((b - a) / 0.95 + (i % 2 ? 0.15 : -0.15))), w = (b - a) / c;
      for (let j = 0; j < c; j++) g.box({ w: w - 0.07, h: h - 0.12, d: proud, x: a + w * (j + 0.5), y: y0 + i * h + 0.06, z: z + proud / 2, open: 'k' });
    }
  }
}

/** A window of the ground floor with its yellow jambs, archivolt, keystone and ironwork; the hole is the caller's. */
function lowWindow(g, m, { x, z, w, h, head }) {
  if (g.far) return farPane(g, m, x, Y.sill, z + 0.04, w, h, 0.5);
  g.mat(m.stone);
  g.window({ x, y: Y.sill, z, w, h, head: 'round', reveal: 0.45, bars: [2, 3], frameMat: m.frame, sill: false, surround: false, lit: 0.5 });
  if (g.near) {
    const n = 7, s = h - w / 2;
    for (const t of [-1, 1]) for (let i = 0; i < n; i++) {
      g.mat(i % 2 ? m.yellow : m.stone);
      g.box({ w: i % 2 ? 0.34 : 0.24, h: s / n - 0.02, d: 0.09, x: x + t * (w / 2 + (i % 2 ? 0.17 : 0.12)), y: Y.sill + (s * i) / n, z: z + 0.045, open: 'k' });
    }
    g.push().at(x, Y.sill, z - 0.12);
    ironwork(g, { w, h, m });
    g.pop();
  }
  g.mat(m.yellow);
  archTrim(g, { x, y: Y.sill, z, w, h, t: 0.3, d: 0.11, key: false, jambs: false });
  g.push().at(x, Y.sill + h - 0.04, z + 0.05);
  if (head && g.near) mask(g, { h: 0.68, m, seed: Math.round(x) });
  else g.mat(m.stone).box({ w: 0.36, h: 0.6, d: 0.2, z: 0.1, open: 'k' });
  g.pop();
}

/** The band under the window sills: garlands between brackets. */
function dado(g, m, x, z, w, kind) {
  if (!g.near) return;
  g.mat(m.stone);
  g.box({ w: w + 0.6, h: 0.14, d: 0.22, x, y: Y.sill - 0.14, z: z + 0.11, open: 'k' });
  const xs = kind === 'wing' ? [-0.5, -0.17, 0.17, 0.5] : [-0.5, 0.5];
  for (const t of xs) {
    g.push().at(x + t * (w + 0.2), Y.sill - 0.94, z);
    console_(g, { h: 0.8, w: 0.19, d: 0.24 });
    g.pop();
  }
  if (kind !== 'wing') {
    g.push().at(x, Y.sill - 0.55, z);
    swag(g, { w: w * 0.62, h: 0.3 });
    g.pop();
  }
}

/** Two rolls and a face over a window of the upper floor. */
const keyScroll = (g, m, x, y, z, h = 0.62) => {
  g.mat(m.stone);
  if (g.near) {
    g.push().at(x, y, z);
    console_(g, { h, w: 0.26, d: 0.34 });
    g.pop();
  } else g.box({ w: 0.26, h, d: 0.26, x, y, z: z + 0.13, open: 'k' });
};

function groundWall(g, m, p, holes) {
  g.mat(g.near ? m.stone : m.courses);
  const w = p.x1 - p.x0;
  if (g.near) g.wallOpenings({ x0: p.x0, y0: Y.granite - 0.1, w, h: Y.belt - Y.granite + 0.2, z: p.z, depth: 0, holes });
  else g.quad([p.x0, Y.granite - 0.1, p.z], [p.x1, Y.granite - 0.1, p.z], [p.x1, Y.belt + 0.1, p.z], [p.x0, Y.belt + 0.1, p.z]);
}

function upperWall(g, m, p, holes) {
  const z = p.z - BACK[p.k];
  g.mat(m.wall);
  if (g.near) g.wallOpenings({ x0: p.x0, y0: Y.floor - 0.1, w: p.x1 - p.x0, h: Y.cap - Y.floor + 0.2, z, depth: 0, holes });
  else g.quad([p.x0, Y.floor - 0.1, z], [p.x1, Y.floor - 0.1, z], [p.x1, Y.cap + 0.1, z], [p.x0, Y.cap + 0.1, z]);
  return z;
}

/** A pilaster with its pedestal; `z` the wall behind it, `d` how far it stands out. */
function pil(g, m, x, z, d, w = 0.66) {
  g.mat(m.stone);
  g.box({ w: w + 0.24, h: Y.ped - Y.floor, d: d + 0.1, x, y: Y.floor, z: z + (d + 0.1) / 2, open: 'kb' });
  if (g.far) return void g.box({ w, h: Y.cap - Y.ped, d, x, y: Y.ped, z: z + d / 2, open: 'kbt' });
  g.pilaster({ order: 'corinthian', x, y: Y.ped, z, w, proj: d, h: Y.cap - Y.ped, capMat: m.pale });
}

/* ------------------------------------------------------------------------------------------------ the parts */

function middle(g, k, m, p) {
  const low = [-3.97, 3.97], lw = 1.35, lh = 3.3;
  groundWall(g, m, p, [...low.map((x) => ({ x, y: Y.sill, w: lw, h: lh, head: 'round' })), { x: 0, y: Y.granite - 0.09, w: 2.2, h: 4.45 - Y.granite, head: 'flat' }]);
  rustic(g, m, { x0: p.x0, x1: p.x1, y0: Y.sill, y1: Y.rust, z: p.z, cut: [...low.map((x) => [x - lw / 2 - 0.36, x + lw / 2 + 0.36, Y.sill + lh + 0.3]), [-2.4, 2.4, 9]] });
  low.forEach((x, i) => {
    lowWindow(g, m, { x, z: p.z, w: lw, h: lh, head: true });
    dado(g, m, x, p.z, lw, 'middle');
    bluePlate(g, m, x, p.z, 2.7, BELOW.middle[i]);
  });
  portal(g, m);
  const holes = ARCH.map((x) => ({ x, y: Y.ped, w: 2.3, h: 4.75, head: 'round' })), z = upperWall(g, m, p, holes);
  // the deep arches with the windows at their back
  for (const x of ARCH) {
    const deep = 0.95, ww = 1.75, y0 = Y.ped - 0.1;
    if (g.near) {
      g.mat(m.stone).ao(0.78);
      const o = k.openingOutline({ x, y: y0 + 0.1, w: 2.3, h: 4.75, head: 'round' }, 12);
      for (let i = 0; i < o.length; i++) {
        const a = o[i], b = o[(i + 1) % o.length];
        g.quad([a[0], a[1], z], [b[0], b[1], z], [b[0], b[1], z - deep], [a[0], a[1], z - deep]);
      }
      g.wallOpenings({ x0: x - 1.2, y0, w: 2.4, h: 5, z: z - deep, holes: [{ x, y: Y.ped + 0.1, w: ww, h: 4.3, head: 'round' }] });
      g.ao(1);
      g.window({ x, y: Y.ped + 0.1, z: z - deep, w: ww, h: 4.3, head: 'round', reveal: 0.18, frame: 0.09, bars: [2, 3], frameMat: m.frame, sill: false, surround: false, lit: 0.8 });
      // coffers with roses on the soffit
      for (let i = 1; i < 8; i++) {
        const a = (Math.PI * i) / 8;
        g.push().at(x + Math.cos(a) * 1.13, Y.ped + 3.6 + Math.sin(a) * 1.13, z - deep / 2).rotZ((a * 180) / Math.PI - 90 + 180);
        g.box({ w: 0.26, h: 0.05, d: 0.5, open: 'b' });
        g.pop();
      }
    } else if (g.mid) g.window({ x, y: Y.ped + 0.1, z, w: ww, h: 4.4, head: 'round', bars: [2, 3], frameMat: m.frame, sill: false, surround: false, lit: 0.8 });
    else farPane(g, m, x, Y.ped, z + 0.04, 1.9, 4.5, 0.8);
    if (g.far) continue;
    g.mat(m.pale);
    archTrim(g, { x, y: Y.ped, z, w: 2.3, h: 4.75, t: 0.36, d: 0.16, key: false, jambs: false });
    keyScroll(g, m, x, Y.ped + 4.72, z + 0.08, 0.72);
    for (const s of [-1, 1]) {
      const xc = x + s * 1.38;
      g.mat(m.stone).column({ order: 'corinthian', x: xc, y: Y.ped, z: z + 0.2, d: 0.34, h: 3.15, capMat: m.pale });
      g.mat(m.stone).box({ w: 0.62, h: 0.34, d: 0.52, x: xc + s * 0.04, y: Y.ped + 3.15, z: z + 0.22, open: 'k' });
      if (!g.near) continue;
      // a winged boy leans on every arch
      g.mat(m.pale).push().at(x + s * 1.24, Y.ped + 3.78, z + 0.2).scale(1, 1, 0.7).rotY(s * 38).rotZ(s * 10);
      g.figure({ h: 1.38, child: true, wings: true, detail: 'low', pose: { base: 'stand', armR: s > 0 ? [120, 30, 30] : [40, 20, 60], armL: s > 0 ? [40, 20, 60] : [120, 30, 30], tilt: s * 10 }, seed: x * 3 + s });
      g.pop();
    }
  }
  // columns on their pedestals, the corner piers, balusters between
  const zc = -0.3;
  for (const x of COLS) {
    g.mat(m.stone).box({ w: 0.98, h: Y.ped - Y.floor, d: 0.92, x, y: Y.floor, z: zc, open: 'kb' });
    if (g.far) g.box({ w: 0.62, h: Y.cap - Y.ped, d: 0.6, x, y: Y.ped, z: zc, open: 'tb' });
    else g.column({ order: 'corinthian', x, y: Y.ped, z: zc, d: 0.7, h: Y.cap - Y.ped, capMat: m.pale });
  }
  for (const s of [-1, 1]) {
    g.mat(m.stone).box({ w: 0.86, h: Y.cap - Y.floor, d: 0.5, x: s * 7.14, y: Y.floor, z: -0.33, open: 'kt' });
    pil(g, m, s * 7.12, -0.12, 0.12, 0.72);
    if (g.near) {
      // hangings of fruit between the pier and the first column
      g.mat(m.pale);
      for (let i = 0; i < 9; i++) g.ball({ rx: 0.13 + 0.03 * (i % 2), ry: 0.2, rz: 0.1, x: s * 6.5, y: Y.ped + 0.7 + i * 0.5, z: z + 0.05, segments: 6, rings: 3 });
    }
  }
  if (!g.far) for (let i = 0; i < 3; i++) g.balustrade({ path: [[COLS[i] + 0.49, -0.06], [COLS[i + 1] - 0.49, -0.06]], y: Y.floor, h: 1.1, spacing: 0.27, pedestals: 0, mat: m.stone });
  frieze(g, m, p, 0.02, [[-5.95, 'h'], [-3.97, NAMES.middle[0]], [-1.98, 'h'], [0, NAMES.middle[1]], [1.98, 'h'], [3.97, NAMES.middle[2]], [5.95, 'h']], [-7.05, 7.05]);
}

function shoulder(g, k, m, p, i) {
  const c = p.x0 < 0 ? (p.x0 + p.x1) / 2 + 0.15 : (p.x0 + p.x1) / 2 - 0.15, out = Math.sign(c), lw = 1.25, lh = 3.2;
  groundWall(g, m, p, [{ x: c, y: Y.sill, w: lw, h: lh, head: 'round' }]);
  rustic(g, m, { x0: p.x0, x1: p.x1, y0: Y.sill, y1: Y.rust, z: p.z, cut: [[c - lw / 2 - 0.36, c + lw / 2 + 0.36, Y.sill + lh + 0.3]] });
  lowWindow(g, m, { x: c, z: p.z, w: lw, h: lh, head: true });
  dado(g, m, c, p.z, lw, 'shoulder');
  bluePlate(g, m, c, p.z, 2.4, BELOW.shoulder[i]);
  const w = 1.1, h = 2.45, y = Y.ped + 0.1, z = upperWall(g, m, p, [{ x: c, y, w, h }]);
  pil(g, m, (out > 0 ? p.x1 : p.x0) - out * 0.45, z, BACK.shoulder);
  if (g.far) farPane(g, m, c, y, z + 0.04, w, h, 0.4);
  else {
    g.mat(m.stone).window({ x: c, y, z, w, h, reveal: 0.3, bars: [2, 2], frameMat: m.frame, sill: false, surround: false, lit: 0.4 });
    for (const s of [-1, 1]) {
      g.mat(m.stone).box({ w: 0.4, h: 1.05, d: 0.4, x: c + s * 0.82, y: Y.floor + 0.1, z: z + 0.2, open: 'k' });
      g.column({ order: 'corinthian', x: c + s * 0.82, y, z: z + 0.2, d: 0.3, h: 2.6, capMat: m.pale });
    }
    g.mat(m.stone).box({ w: 2.15, h: 0.42, d: 0.42, x: c, y: y + 2.6, z: z + 0.21, open: 'k' }).box({ w: 2.4, h: 0.14, d: 0.6, x: c, y: y + 3.02, z: z + 0.3, open: 'k' });
    // the bull's eye in its cartouche
    const oy = 14.3;
    g.mat(m.pale).oculus({ x: c, y: oy, z: z + 0.06, r: 0.34, ring: 0.2, proj: 0.16, lit: 0.4, trimMat: m.pale });
    if (g.near) {
      g.box({ w: 1.5, h: 0.2, d: 0.2, x: c, y: oy - 0.86, z: z + 0.1, open: 'k' });
      for (const s of [-1, 1]) for (const t of [-1, 1]) {
        g.push().at(c + s * 0.28, oy + t * 0.42, z).scale(s, t, 1);
        scroll(g, { w: 0.55, h: 0.36, r: 0.045 });
        g.pop();
      }
      g.push().at(c, Y.floor + 0.68, z + 0.1);
      swag(g, { w: 1.1, h: 0.5 });
      g.pop();
    }
  }
  frieze(g, m, p, p.z, [[c, NAMES.shoulder[i]]], [(out > 0 ? p.x1 : p.x0) - out * 0.45]);
  // the attic block that carries the dome
  g.mat(m.stone);
  const ax = out > 0 ? [7.4, p.x1] : [p.x0, -7.4];
  g.box({ w: ax[1] - ax[0], h: 2.0, d: 4, x: (ax[0] + ax[1]) / 2, y: Y.cornice, z: p.z - 2.1, open: 'kb' });
  g.box({ w: ax[1] - ax[0] + 0.24, h: 0.24, d: 4.2, x: (ax[0] + ax[1]) / 2, y: Y.cornice + 2.0, z: p.z - 2.06, open: 'kb' });
  if (g.near) {
    g.mat(m.pale);
    for (const s of [-1, 1]) {
      g.push().at(c, Y.cornice + 1.15, p.z - 0.1).scale(s, 1, 1);
      scroll(g, { w: 1, h: 0.62 });
      g.pop();
    }
  }
}

function wing(g, k, m, p, i) {
  const n = 3, P = (p.x1 - p.x0) / n, cs = Array.from({ length: n }, (_, j) => p.x0 + P * (j + 0.5)), lw = 2.2, lh = 3.35;
  groundWall(g, m, p, cs.map((x) => ({ x, y: Y.sill, w: lw, h: lh, head: 'round' })));
  const z = upperWall(g, m, p, cs.flatMap((x) => [-1.17, 1.17].map((d) => ({ x: x + d, y: Y.ped, w: 1.5, h: 4.4, head: 'round' }))));
  cs.forEach((x, j) => {
    lowWindow(g, m, { x, z: p.z, w: lw, h: lh });
    dado(g, m, x, p.z, lw, 'wing');
    for (const d of [-1.17, 1.17]) {
      if (g.far) farPane(g, m, x + d, Y.ped, z + 0.04, 1.5, 4.3, 0.6);
      else {
        g.mat(m.stone).window({ x: x + d, y: Y.ped, z, w: 1.5, h: 4.4, head: 'round', reveal: 0.4, bars: [3, 4], frameMat: m.frame, sill: false, surround: false, lit: 0.6 });
        g.mat(m.pale);
        archTrim(g, { x: x + d, y: Y.ped, z, w: 1.5, h: 4.4, t: 0.3, d: 0.13, key: false, jambs: false });
        keyScroll(g, m, x + d, Y.ped + 4.4, z + 0.06, 0.66);
      }
    }
    if (g.far) return;
    // the slender column between the two, narrow pilasters at the sides, under it a cartouche between round bosses
    g.mat(m.stone).column({ order: 'corinthian', x, y: Y.ped, z: z + 0.14, d: 0.42, h: 3.45, capMat: m.pale });
    g.mat(m.stone).box({ w: 0.62, h: 0.2, d: 0.46, x, y: Y.ped + 3.45, z: z + 0.16, open: 'k' });
    for (const s of [-1, 1]) {
      g.pilaster({ order: 'corinthian', x: x + s * (P / 2 - 0.46), y: Y.ped, z, w: 0.26, proj: 0.12, h: 3.45, capMat: m.pale });
      g.mat(m.stone).box({ w: 0.36, h: 0.2, d: 0.2, x: x + s * (P / 2 - 0.46), y: Y.ped + 3.45, z: z + 0.1, open: 'k' });
    }
    g.box({ w: P - 0.8, h: 0.16, d: 0.42, x, y: Y.ped - 0.16, z: z + 0.21, open: 'k' });
    if (!g.near) return;
    g.push().at(x, Y.floor + 0.2, z);
    console_(g, { h: 0.86, w: 0.5, d: 0.4 });
    g.pop();
    g.mat(m.yellow);
    for (const s of [-1, 1]) {
      g.push().at(x + s * 0.95, Y.floor + 0.62, z).rotX(90);
      g.lathe({ segments: 12, profile: [[0.3, 0], [0.3, 0.1], [0.22, 0.14], [0.2, 0.09], [0, 0.12]] });
      g.pop();
    }
    // brackets under the belt with a small red name plate
    g.mat(m.stone);
    for (let q = -5; q <= 5; q++) if (Math.abs(q) > 1) g.box({ w: 0.13, h: 0.42, d: 0.26, x: x + q * 0.3, y: Y.belt - 0.44, z: p.z + 0.13, open: 'kt' });
    g.mat(m.red).box({ w: 0.86, h: 0.26, d: 0.2, x, y: Y.belt - 0.38, z: p.z + 0.1, open: 'k' });
  });
  for (let j = 0; j <= n; j++) {
    const x = p.x0 + P * j, half = 0.62, a = Math.max(p.x0, x - half), b = Math.min(p.x1, x + half);
    // the rusticated piers of the ground floor, the pilasters over them
    if (!g.far) {
      g.mat(m.stone).box({ w: b - a, h: Y.rust - Y.granite, d: 0.24, x: (a + b) / 2, y: Y.granite, z: p.z + 0.12, open: 'kb' });
      g.box({ w: b - a + 0.1, h: 0.34, d: 0.36, x: (a + b) / 2, y: Y.rust - 0.02, z: p.z + 0.18, open: 'kb' });
      rustic(g, m, { x0: a, x1: b, y0: Y.sill, y1: Y.rust - 0.1, z: p.z + 0.24, course: 0.52 });
    }
    if (j > 0 && j < n) pil(g, m, x, z, BACK.wing, 0.62);
    else pil(g, m, x + (j ? -0.3 : 0.3), z, BACK.wing, 0.5);
  }
  const items = [];
  cs.forEach((x, j) => {
    items.push([x, NAMES.wing[i][j]]);
    if (j) items.push([x - P / 2, 'h']);
  });
  frieze(g, m, p, p.z, items, []);
  // the balustrade over the cornice
  const z1 = p.z - 0.1;
  if (g.far) g.mat(m.stone).box({ w: p.x1 - p.x0, h: Y.attic - Y.cornice - 0.2, d: 0.3, x: (p.x0 + p.x1) / 2, y: Y.cornice, z: z1 });
  else {
    g.mat(m.stone).box({ w: p.x1 - p.x0, h: 0.4, d: 0.5, x: (p.x0 + p.x1) / 2, y: Y.cornice, z: z1, open: 'lrb' });
    g.balustrade({ path: [[p.x0, z1], [p.x1, z1]], y: Y.cornice + 0.4, h: 1.3, spacing: 0.3, pedestals: P / 2, pedestalW: 0.52, thick: 0.3, mat: m.stone });
  }
}

function end(g, k, m, p, i) {
  const c = (p.x0 + p.x1) / 2, w = p.x1 - p.x0;
  groundWall(g, m, p, []);
  rustic(g, m, { x0: p.x0 + 0.12, x1: p.x1 - 0.12, y0: Y.sill, y1: Y.rust, z: p.z });
  bluePlate(g, m, c, p.z, w - 0.9, '');
  const nh = 4.7, z = upperWall(g, m, p, [{ x: c, y: Y.ped, w: 1.7, h: nh, head: 'round' }]);
  for (const s of [-1, 1]) pil(g, m, c + s * (w / 2 - 0.5), z, BACK.end, 0.72);
  if (!g.far) {
    if (g.near) g.mat(m.stone).niche({ x: c, y: Y.ped, z, w: 1.7, h: nh, depth: 0.9 });
    else g.mat(m.stone).ao(0.55).quad([c - 0.85, Y.ped, z + 0.04], [c + 0.85, Y.ped, z + 0.04], [c + 0.85, Y.ped + nh - 0.3, z + 0.04], [c - 0.85, Y.ped + nh - 0.3, z + 0.04]).ao(1);
    g.mat(m.pale);
    archTrim(g, { x: c, y: Y.ped, z, w: 1.7, h: nh, t: 0.3, d: 0.14, key: false });
    keyScroll(g, m, c, Y.ped + nh, z + 0.06, 0.7);
    // the lady of the arts with a child at her knee
    g.mat(m.stone).box({ w: 1.2, h: 0.45, d: 0.7, x: c, y: Y.ped, z: z - 0.25 });
    g.mat(m.fig).push().at(c, Y.ped + 0.45, g.near ? z - 0.25 : z + 0.2);
    g.figure({ h: 2.5, female: true, detail: g.near ? 'medium' : 'low', pose: i ? 'handOnBreast' : 'contrapposto', hair: 'knot', headdress: 'diadem', robe: { kind: 'long', cling: 0.7, deep: 1.2 }, mantle: { wrap: 'hips' }, holdL: i ? 'scroll' : 'vessel', seed: 5 + i });
    g.at(0.42, 0, 0.18).figure({ h: 0.95, child: true, detail: 'low', pose: 'raiseArm', seed: 9 + i });
    g.pop();
    if (g.near) {
      g.mat(m.pale);
      for (const s of [-1, 1]) for (let q = 0; q < 7; q++) g.ball({ rx: 0.1, ry: 0.19, rz: 0.08, x: c + s * 1.27, y: Y.ped + 0.4 + q * 0.42, z: z + 0.04, segments: 6, rings: 3 });
      g.push().at(c, Y.floor + 0.65, z + 0.05);
      swag(g, { w: 1.4, h: 0.55 });
      g.pop();
    }
  }
  frieze(g, m, p, p.z, [[c, NAMES.end[i]]], [c - w / 2 + 0.55, c + w / 2 - 0.55]);
  // the round pediment, the block behind it, on which the balustrade ends
  g.mat(m.stone).pediment({ type: 'segment', w: w - 1.2, rise: 1.5, x: c, y: Y.cornice, z: p.z + 0.1, recess: 0.15, cornice: { h: 0.36, proj: 0.5 }, depth: 1.0, roofMat: m.rust });
  g.mat(m.stone).box({ w: w - 0.4, h: 2.35, d: 1.5, x: c, y: Y.cornice, z: p.z - 1.6, open: 'b' }).box({ w: w - 0.1, h: 0.25, d: 1.8, x: c, y: Y.cornice + 2.35, z: p.z - 1.6 });
}

/** A sheet of glass on the wall at the far level. */
function farPane(g, m, x, y, z, w, h, lit) {
  g.mat({ ...m.glass, aux: g.litAux(lit) });
  const r = w / 2, t = y + h - r;
  g.face([[x - r, y, z], [x + r, y, z], [x + r, t, z], [x + r * 0.7, t + r * 0.7, z], [x, t + r, z], [x - r * 0.7, t + r * 0.7, z], [x - r, t, z]]);
}

/** White letters on a dark blue strip over the ground floor. */
function bluePlate(g, m, x, z, w, text) {
  if (g.far) return;
  g.mat(m.navy).box({ w, h: 0.3, d: 0.04, x, y: Y.name - 0.15, z: z + 0.02, open: 'k' });
  if (text) g.text({ text, x, y: Y.name - 0.09, z: z + 0.045, h: 0.19, w: w * 0.84, bold: true, mat: m.letters });
}

/** The frieze over a part: `items` are heads (`'h'`) and names; small figures carry the cornice at `boys`. */
function frieze(g, m, p, z, items, boys) {
  if (g.far) return;
  const y = 16.62;
  items.forEach(([x, what], i) => {
    g.push().at(x, y, z);
    if (what === 'h') medallion(g, { r: 0.42, s: x > 0 ? -1 : 1, seed: Math.abs(Math.round(x * 3)) + i, m });
    else {
      const w = p.k === 'middle' ? 1.8 : 1.7;
      namePlate(g, { w, h: 0.4, text: what, m });
      if (p.k === 'wing' || p.k === 'end') {
        g.mat(m.pale);
        for (const s of [-1, 1]) {
          g.push().at(s * (w / 2 + 0.22), 0, 0).scale(s, 1, 1);
          scroll(g, { w: p.k === 'wing' ? 0.9 : 0.5, h: 0.62, r: 0.055 });
          g.pop();
        }
      }
    }
    g.pop();
  });
  if (!g.near) return;
  for (const x of boys) {
    g.mat(m.pale).push().at(x, y - 0.52, z + 0.05).scale(1, 1, 0.7);
    g.figure({ h: 1.1, child: true, detail: 'low', pose: 'atlant', seed: Math.round(x * 7) });
    g.pop();
  }
}

/** The bronze door in its stone porch with the red granite field and the round pediment. */
function portal(g, m) {
  const H = 4.45, z0 = 0;
  if (g.far) {
    g.mat(m.door).quad([-1.1, 0, 0.05], [1.1, 0, 0.05], [1.1, H, 0.05], [-1.1, H, 0.05]);
    g.mat(m.stone).box({ w: 4.4, h: 0.4, d: 0.8, y: 5.4, z: 0.4, open: 'k' }).box({ w: 3.2, h: 1.9, d: 0.4, y: 5.8, z: 0.2, open: 'k' });
    return;
  }
  g.mat(m.stone).box({ w: 5.0, h: 0.16, d: 1.6, z: 0.8, open: 'kb' });
  for (const s of [-1, 1]) {
    // jamb, the hanging of leaves, the fluted outer pilaster
    g.mat(m.stone).box({ w: 0.42, h: H, d: 0.36, x: s * 1.31, y: 0.16, z: z0 + 0.18, open: 'kb' });
    g.box({ w: 0.42, h: H + 0.75, d: 0.56, x: s * 1.75, y: 0.16, z: z0 + 0.28, open: 'kb' });
    g.pilaster({ order: 'doric', x: s * 2.2, y: 0.16, z: z0, w: 0.48, proj: 0.44, h: H + 0.75, fluted: true });
    g.push().at(s * 1.75, H + 0.05, z0 + 0.56);
    console_(g, { h: 0.86, w: 0.34, d: 0.34 });
    g.pop();
    if (g.near) {
      g.mat(m.pale);
      for (let i = 0; i < 12; i++) g.ball({ rx: 0.1, ry: 0.15, rz: 0.05, x: s * 1.75, y: 0.95 + i * 0.29, z: z0 + 0.57, segments: 6, rings: 3 });
    }
  }
  g.mat(m.stone).box({ w: 2.24, h: 0.46, d: 0.36, y: H, z: z0 + 0.18, open: 'k' });
  g.box({ w: 4.9, h: 0.24, d: 0.62, y: H + 0.9, z: z0 + 0.31, open: 'k' });
  g.sweep({ path: [[-2.4, z0], [-2.4, z0 + 0.6], [2.4, z0 + 0.6], [2.4, z0]], y: H + 1.14, profile: [[0, 0], [0.08, 0.03], [0.12, 0.1], [0.34, 0.13], [0.36, 0.24], [0, 0.32]], caps: false });
  g.mat(m.navy).face([[-2.76, H + 1.44, z0 + 0.96], [2.76, H + 1.44, z0 + 0.96], [2.76, H + 1.5, z0], [-2.76, H + 1.5, z0]]);
  if (g.near) {
    g.push().at(0, H - 0.02, z0 + 0.36);
    mask(g, { h: 0.95, helmet: true, m });
    g.pop();
  }
  // the lunette
  const y = H + 1.45;
  g.mat(m.stone).box({ w: 3.3, h: 1.35, d: 0.36, y, z: z0 + 0.18, open: 'k' });
  for (const s of [-1, 1]) {
    g.box({ w: 0.34, h: 1.3, d: 0.5, x: s * 1.46, y, z: z0 + 0.25, open: 'k' });
    if (g.near) {
      g.push().at(s * 1.68, y + 0.36, z0 + 0.1).scale(s, 1, 1);
      scroll(g, { w: 0.62, h: 0.62, r: 0.07 });
      g.pop();
    }
  }
  g.mat(m.red).box({ w: 2.5, h: 1.2, d: 0.03, y: y + 0.05, z: z0 + 0.375, open: 'k' });
  const n = g.seg(14, 7), a = [[-2.05, y + 1.35], [-1.35, y + 1.35]];
  for (let i = 0; i <= n; i++) {
    const t = Math.PI * (1 - i / n);
    a.push([1.3 * Math.cos(t), y + 1.37 + 0.72 * Math.sin(t)]);
  }
  a.push([1.35, y + 1.35], [2.05, y + 1.35]);
  g.mat(m.red).face([[1.3, y + 1.2, z0 + 0.37], ...a.slice(2, -2).reverse().map((q) => [q[0], q[1], z0 + 0.37]), [-1.3, y + 1.2, z0 + 0.37]], { concave: true });
  g.mat(m.stone).sweepV({ path: a, z: z0, profile: [[0.36, 0], [0.42, 0.03], [0.44, 0.1], [0.66, 0.14], [0.68, 0.28], [0, 0.34]] });
  // the leaves: panels in rows of nails, lion's heads with rings
  g.mat(m.door).quad([-1.1, 0.16, z0 - 0.25], [1.1, 0.16, z0 - 0.25], [1.1, H, z0 - 0.25], [-1.1, H, z0 - 0.25]);
  if (g.near) g.mat(m.stone).box({ w: 2.2, h: 1, d: 0.3, y: H, z: z0 - 0.12, open: 'fkt' });
  if (!g.near) return;
  g.mat(m.stone).ao(0.6);
  for (const s of [-1, 1]) g.quad(...(s < 0 ? [[-1.1, 0, z0 + 0.36], [-1.1, 0, z0 - 0.25], [-1.1, H, z0 - 0.25], [-1.1, H, z0 + 0.36]] : [[1.1, 0, z0 - 0.25], [1.1, 0, z0 + 0.36], [1.1, H, z0 + 0.36], [1.1, H, z0 - 0.25]]));
  g.ao(1).mat(m.door);
  for (const s of [-1, 1]) {
    const x = s * 0.55;
    for (const [y0, h] of [[0.42, 0.95], [1.55, 0.36], [2.1, 2.1]]) {
      g.box({ w: 0.72, h, d: 0.05, x, y: y0, z: z0 - 0.225, open: 'k' });
      g.box({ w: 0.56, h: h - 0.16, d: 0.05, x, y: y0 + 0.08, z: z0 - 0.19, open: 'k' });
    }
    const nail = g.part((q) => q.ball({ r: 0.028, segments: 5, rings: 2 }));
    for (let i = 0; i < 18; i++) for (const d of [-0.46, 0.46]) g.put(nail, x + d, 0.32 + i * 0.23, z0 - 0.24);
    g.ball({ r: 0.13, x, y: 1.75, z: z0 - 0.14, segments: 8, rings: 5 });
    g.push().at(x, 1.6, z0 - 0.06).rotX(90);
    g.torus({ R: 0.1, r: 0.02, segments: 10, sides: 4 });
    g.pop();
  }
  g.box({ w: 0.08, h: H - 0.2, d: 0.06, y: 0.18, z: z0 - 0.22, open: 'k' });
}

/** Plan line of the front moved out by `d`, from the south flank to the north end. */
function line(d = 0, zOf = (p) => p.z) {
  const out = [];
  for (const p of PARTS) out.push([p.x0, zOf(p) + d], [p.x1, zOf(p) + d]);
  // equal x at the joints: the step itself is the wall between two planes
  for (let i = 1; i < PARTS.length; i++) {
    const a = PARTS[i - 1], b = PARTS[i], x = b.x0 + (a.z > b.z ? d : -d);
    out[2 * i - 1][0] = x;
    out[2 * i][0] = x;
  }
  out[0][0] -= d;
  out[out.length - 1][0] += d;
  return out;
}

function courses(g, m) {
  const all = [[PARTS[0].x0 - 0.08, -12.9], ...line(), [31.5, -8]], up = line(0, (p) => p.z), top = [[PARTS[0].x0 - 0.08, -12.9], ...up, [31.5, -8]];
  // granite foot: smooth course, rough stones, moulded top
  g.mat(m.granite);
  const mid = PARTS.findIndex((p) => p.k === 'middle'), cutAt = 2 + 2 * mid;
  // left and right of the porch
  const halves = [[...all.slice(0, cutAt), [-2.42, 0]], [[2.42, 0], ...all.slice(cutAt)]];
  for (const path of halves) g.sweep({ path, y: -0.6, profile: [[0.24, 0], [0.24, 0.95], [0.14, 1.0], [0.14, Y.granite + 0.3], [0.26, Y.granite + 0.34], [0.26, Y.granite + 0.5], [0, Y.granite + 0.66]], caps: false });
  if (g.near) for (const p of PARTS) {
    const cut = p.k === 'middle' ? [[-2.5, 2.5, 9]] : [];
    rustic(g, m, { x0: p.x0 - 0.1, x1: p.x1 + 0.1, y0: 0.38, y1: Y.granite - 0.28, z: p.z + 0.14, course: 1.3, mat: m.rough, cut });
  }
  if (!g.far) {
    g.mat(m.stone);
    for (const path of halves) g.sweep({ path, y: Y.granite + 0.06, profile: [[0, 0], [0.2, 0.02], [0.2, 0.18], [0.06, 0.3], [0, 0.34]], caps: false });
    for (const path of halves) g.sweep({ path, y: Y.sill - 0.12, profile: [[0, 0], [0.1, 0.02], [0.1, 0.13], [0, 0.17]], caps: false });
  }
  g.mat(m.stone);
  const h = Y.floor - Y.belt;
  g.sweep({ path: all, y: Y.belt, profile: g.near ? [[0, 0], [0.07, 0.03], [0.07, 0.24], [0.13, 0.27], [0.34, 0.33], [0.36, 0.42], [0.42, h - 0.12], [0.42, h], [-0.9, h]] : [[0, 0], [0.1, 0.1], [0.36, 0.36], [0.42, h], [-0.9, h]], caps: false });
  // the frieze and the great cornice
  if (g.near) {
    // running wave on the belt
    const wave = g.part((q) => q.tube({ path: [[-0.17, -0.05, 0], [-0.05, 0.06, 0.012], [0.05, 0.05, 0.012], [0.05, -0.02, 0.012], [0, -0.01, 0.012]], r: 0.017, segments: 3 }));
    for (const p of PARTS) {
      const n = Math.floor((p.x1 - p.x0) / 0.36);
      for (let i = 0; i < n; i++) g.put(wave, p.x0 + ((p.x1 - p.x0) * (i + 0.5)) / n, Y.belt + 0.14, p.z + 0.08);
    }
  }
  g.entablature({ path: top, y: Y.cap, h: Y.cornice - Y.cap, order: 'corinthian', parts: [0.2, 0.42, 0.38], proj: 0.78, modillions: true, dentils: true, mat: m.stone, caps: false });
  // the ledge under the frieze of the upper wall, seen from below
  if (!g.far) {
    g.mat(m.stone).ao(0.6);
    for (const p of PARTS) g.quad([p.x0, Y.cap, p.z - 1.0], [p.x1, Y.cap, p.z - 1.0], [p.x1, Y.cap, p.z], [p.x0, Y.cap, p.z]);
    g.ao(1);
  }
  // the short walls between the planes
  for (let i = 1; i < PARTS.length; i++) {
    const a = PARTS[i - 1], b = PARTS[i], x = b.x0;
    for (const [y0, y1, d] of [[Y.granite, Y.belt + 0.1, 0], [Y.floor - 0.1, Y.cap + 0.1, 1]]) {
      const za = a.z - (d ? BACK[a.k] : 0), zb = b.z - (d ? BACK[b.k] : 0);
      g.mat(m.wall);
      if (za > zb) g.quad([x, y0, za], [x, y0, zb], [x, y1, zb], [x, y1, za]);
      else g.quad([x, y0, za], [x, y0, zb], [x, y1, zb], [x, y1, za]);
    }
  }
}

/** The pediment with the group, on its top a winged genius. */
function gable(g, k, m) {
  const w = 15.28, rise = 3.15;
  g.mat(m.stone).pediment({ w, rise, y: Y.cornice, z: 0.02, recess: 0.12, cornice: { h: 0.5, proj: 0.78 }, depth: 3.2, roofMat: m.rust });
  if (g.near) {
    // blocks under the raking cornice
    g.mat(m.stone);
    const a = (Math.atan2(rise, w / 2 + 0.78) * 180) / Math.PI, n = 21;
    for (const s of [-1, 1]) for (let i = 1; i < n; i++) {
      const t = i / n;
      g.push().at(s * (w / 2 + 0.78) * (1 - t), Y.cornice + rise * t - 0.02, 0.36).rotZ(-s * a);
      g.box({ w: 0.17, h: 0.15, d: 0.56, y: -0.1 });
      g.pop();
    }
    tympanum(g, k, { w: 14, rise: 3.15, y: Y.cornice + 0.02, z: 0.02, figures: 15, depth: 0.75, mat: m.fig, seed: 11, centre: { h: 0.86, robe: 'short', pose: 'command', holdL: 'staff', cloak: true, seed: 3 } });
  }
  g.mat(m.stone).box({ w: 1.3, h: 0.55, d: 1, y: Y.apex, z: 0.2 });
  g.mat(m.bronze).push().at(0, Y.apex + 0.55, 0.2);
  if (g.far) g.box({ w: 0.7, h: 1.4, d: 0.4 }).box({ w: 1.6, h: 0.6, d: 0.1, y: 0.8, z: -0.2 });
  else {
    g.at(0, -0.3, 0).figure({ h: 1.9, detail: g.near ? 'medium' : 'low', robe: { kind: 'short' }, wings: true, hair: 'curls', pose: { base: 'stand', legR: [80, 95, 6], legL: [-12, 100, 6], armR: [60, 25, 60], armL: [40, 30, 70], bow: 8 }, holdR: 'torch', seed: 2 });
  }
  g.pop();
}

/** A vault over a rectangle: `prof` = `[[inset, y], ...]`, all four sides, mitred corners. */
function vault(g, { x, z, a, b }, prof, mat) {
  g.mat(mat);
  const at = ([i, y]) => [[x - a + i, y, z + b - i], [x + a - i, y, z + b - i], [x + a - i, y, z - b + i], [x - a + i, y, z - b + i]];
  for (let j = 0; j + 1 < prof.length; j++) {
    const p = at(prof[j]), q = at(prof[j + 1]);
    for (let i = 0; i < 4; i++) g.quad(p[i], p[(i + 1) % 4], q[(i + 1) % 4], q[i]);
  }
}

/** Ribs on such a vault, `step` metres apart; `r` thick. */
function ribs(g, { x, z, a, b }, prof, step, r, mat) {
  g.mat(mat);
  for (const [L, D, ry] of [[a, b, 0], [a, b, 180], [b, a, 90], [b, a, -90]]) {
    g.push().at(x, 0, z).rotY(ry);
    const top = prof[prof.length - 1][0], n = Math.max(2, Math.round((2 * L) / step));
    for (let i = 0; i <= n; i++) {
      const u = -L + (2 * L * i) / n, path = [];
      // a rib ends where it meets the hip
      for (const [q, y] of prof) if (Math.abs(u) <= L - q + 1e-6) path.push([u, y + r * 0.4, D - q + r * 0.4]);
      if (path.length > 1 && top >= 0) g.tube({ path, r, segments: 4 });
    }
    g.pop();
  }
  for (const [sx, sz] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) g.tube({ path: prof.map(([q, y]) => [x + sx * (a - q), y + r, z + sz * (b - q)]), r: r * 1.4, segments: 4 });
}

const quarter = (n, inset, y0, y1) => Array.from({ length: n + 1 }, (_, i) => {
  const t = (i / n) * (Math.PI / 2) * 0.86, s = Math.sin(Math.PI * 0.43);
  return [(inset * (1 - Math.cos(t))) / (1 - Math.cos(Math.PI * 0.43)), y0 + ((y1 - y0) * Math.sin(t)) / s];
});

function domes(g, m) {
  // the copper dome over the entrance hall
  const D = DOME, p = quarter(g.seg(8, 5, 3), 2.9, 20.1, 27.6);
  g.mat(m.stone).box({ w: 2 * D.a, h: 2.1, d: 2 * D.b, x: D.x, y: Y.cornice, z: D.z, open: 'tb' });
  vault(g, D, p, m.copper);
  const top = { ...D, a: D.a - 2.9, b: D.b - 2.9 };
  g.mat(m.rib).sweep({ path: [[-top.a, D.z + top.b], [top.a, D.z + top.b], [top.a, D.z - top.b], [-top.a, D.z - top.b]], closed: true, y: 27.6, profile: g.far ? [[0, 0], [0.5, 0.8]] : [[0, 0], [0.08, 0.05], [0.08, 0.3], [0.28, 0.36], [0.44, 0.44], [0.5, 0.62], [0.5, 0.8]] });
  g.mat(m.copper).wedge({ w: 2 * top.a + 1, d: 2 * top.b + 1, h: Y.ridge - Y.dome, y: Y.dome, z: D.z, hip: 3.4, open: 'b' });
  if (!g.far) {
    if (g.near) ribs(g, D, p, 1.4, 0.05, m.rib);
    // two bull's eyes on the front, two on the back
    for (const [z, ry] of [[D.z + D.b - 1.1, 0], [D.z - D.b + 1.1, 180]]) for (const x of [-4.6, 4.6]) {
      g.push().at(x, 24.9, z).rotY(ry);
      g.mat(m.rib).box({ w: 1.5, h: 1.5, d: 1.4, y: -0.75, z: -0.45, open: 'k' });
      g.oculus({ r: 0.52, z: 0.27, ring: 0.3, proj: 0.22, trimMat: m.rib, lit: 0 });
      if (g.near) g.mat(m.rib).ball({ rx: 0.4, ry: 0.3, rz: 0.16, y: 0.95, z: 0.3, segments: 8, rings: 4 });
      g.pop();
    }
    // the iron crest
    g.mat(m.iron);
    const l = top.a + 0.5 - 3.4, n = 26;
    g.box({ w: 2 * l, h: 0.05, d: 0.05, y: Y.ridge + 0.12, z: D.z }).box({ w: 2 * l, h: 0.04, d: 0.04, y: Y.ridge + 0.5, z: D.z });
    if (g.near) {
      const pt = g.part((q) => {
        q.cyl({ r: 0.018, h: 0.85, segments: 4 }).cyl({ r: 0.05, r2: 0, y: 0.8, h: 0.16, segments: 4 });
        q.push().at(0.09, 0.32, 0).rotX(90);
        q.torus({ R: 0.09, r: 0.014, segments: 7, sides: 3 });
        q.pop();
      });
      for (let i = 0; i <= n; i++) g.put(pt, -l + (2 * l * i) / n, Y.ridge, D.z);
    }
  }
  // the glass vault over the great hall
  const H = HALL, q = quarter(g.seg(8, 5, 3), 5.6, 21.2, 28.2);
  g.mat(m.yard).box({ w: 2 * H.a, h: 3.3, d: 2 * H.b, x: H.x, y: Y.cornice, z: H.z, open: 'tb' });
  vault(g, H, q, m.vault);
  if (g.near) ribs(g, H, q, 1.5, 0.045, m.iron);
  const ha = H.a - 5.6, hb = H.b - 5.6;
  g.mat(m.iron).sweep({ path: [[H.x - ha, H.z + hb], [H.x + ha, H.z + hb], [H.x + ha, H.z - hb], [H.x - ha, H.z - hb]], closed: true, y: 28.2, profile: [[0, 0], [0.12, 0.1], [0.12, 0.6], [0.5, 0.8]] });
  g.mat(m.rust).wedge({ w: 2 * ha + 1, d: 2 * hb + 1, h: 1.7, x: H.x, y: 29, z: H.z, hip: 5, open: 'b' });
}

const area = (r) => r.reduce((s, p, i) => { const q = r[(i + 1) % r.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;

export function plan(env) {
  const o = env.outline(OSM_ID), ring = o.ring;
  const near = (q) => ring.reduce((b, p, i) => (Math.hypot(p[0] - q[0], p[1] - q[1]) < Math.hypot(ring[b][0] - q[0], ring[b][1] - q[1]) ? i : b), 0);
  const a = near([-28.44, -13.01]), b = near([31.5, -2.05]), n = ring.length, rest = [];
  for (let i = b; ; i = (i + 1) % n) {
    rest.push(ring[i]);
    if (i === a) break;
  }
  const holes = o.holes.map((h) => (area(h) * area(ring) > 0 ? h.slice().reverse() : h));
  return { ring, rest, holes, flank: [ring[a], ring[(a + 1) % n], ring[(a + 2) % n]] };
}

function body(g, k, m, env) {
  const { ring, rest, holes, flank } = plan(env);
  const win = (h, sill, head) => ({ w: 1.5, h, sill, head, bars: [2, 3], surround: false, lit: 0.4, frameMat: m.frame });
  // the walls behind: two floors of the museum round the yards, the plain wings at the back
  for (const h of holes) {
    g.facade({ path: h, closed: true, bay: 3.4, trimMat: m.yard, storeys: [{ h: 8.95, mat: m.yard, window: win(3.2, 3.2, 'round'), belt: { h: 0.4, proj: 0.2, mat: m.yard } }, { h: 9.05, mat: m.yard, window: win(3.4, 1.9), belt: undefined }], cornice: { h: 0.5, proj: 0.35, mat: m.yard } });
  }
  g.facade({ path: rest, bay: 4.2, trimMat: m.yard, plinth: { h: 0.9, proj: 0.06, mat: m.granite }, storeys: [{ h: 8.95, mat: m.yard, window: win(3, 3.2, 'round') }, { h: 9.05, mat: m.yard, window: win(3.2, 1.9) }], cornice: { h: 0.45, proj: 0.3, mat: m.yard }, segments: { 0: { blank: true } } });
  // the south flank beside the gate, unfaced since the wing planned here was not built
  g.mat(m.flank).wall({ path: [flank[0], flank[1], [PARTS[0].x0, PARTS[0].z]], y: 0, h: Y.floor - 0.1 });
  g.wall({ path: [flank[0], flank[1], [PARTS[0].x0, PARTS[0].z - BACK.end]], y: Y.floor - 0.1, h: Y.cap - Y.floor + 0.2 });
  g.mat(m.stone);
  if (!g.far) {
    g.balustrade({ path: [[-32.5, -12.6], [-32.5, -3.9]], y: Y.cornice + 0.1, h: 1.7, pedestals: 2.9, pedestalW: 0.5, thick: 0.3, mat: m.stone });
    g.push().at(-32.66, 0, -2.36).rotY(-90);
    g.mat(m.stone).box({ w: 1.6, h: Y.cap - Y.floor, d: 0.12, y: Y.floor, z: 0.06, open: 'k' });
    rustic(g, m, { x0: -0.8, x1: 0.85, y0: Y.sill, y1: Y.rust, z: 0.02 });
    g.pop();
  }
  // roofs: a deck, ridges along the ranges
  g.mat(m.roof);
  deck(g, ring, holes, Y.cornice - 0.02);
  const r = (o) => g.mat(m.roof).wedge({ y: Y.cornice, open: 'b', ...o });
  r({ w: 20, d: 13.5, h: 2.5, x: -21.6, z: -10.6, hip: 5 });
  r({ w: 19, d: 13.5, h: 2.5, x: 21.4, z: -11, hip: 5 });
  r({ w: 13.4, d: 15.6, h: 2.6, x: -0.8, z: -23, hip: 0.1 });
  r({ w: 9.5, d: 20, h: 2.2, x: -23.2, z: -23.5, hip: 4.7 });
  r({ w: 12, d: 38, h: 2.4, x: 24.4, z: -40, hip: 5.9 });
  if (g.far) return;
  g.mat(m.stack);
  for (const [x, z] of [[-20, -8], [-15, -14], [17, -8], [24, -14], [-24, -26], [25, -30], [25, -48], [6, -22]]) {
    g.box({ w: 1.3, h: 3.3, d: 0.7, x, y: Y.cornice, z, open: 'b' }).box({ w: 1.5, h: 0.14, d: 0.9, x, y: Y.cornice + 3.3, z });
  }
}

/** The gate to the yard between the museum and the wing of the church: a rusticated arch with carved panels, its iron leaves open. */
function gateway(g, k, m) {
  const { x0, x1, z, w, h } = GATE, c = (x0 + x1) / 2, top = 8.1;
  g.mat(m.wall);
  if (g.far) return void g.box({ w: x1 - x0, h: 2.6, d: 1.4, x: c, y: h, z: z - 0.7 }).box({ w: 0.65, h, d: 1.4, x: x0 + 0.32, z: z - 0.7 }).box({ w: 0.65, h, d: 1.4, x: x1 - 0.32, z: z - 0.7 });
  for (const [zz, ry] of [[z, 0], [z - 1.4, 180]]) {
    g.push().at(c, 0, zz).rotY(ry);
    const a = (x1 - x0) / 2, arch = k.openingOutline({ x: 0, y: 0, w, h, head: 'segment', rise: 0.75 }, g.seg(10, 6)), over = arch.slice(2);
    g.mat(ry ? m.yard : m.stone).face([[-a, 0, 0], ...[arch[0], ...over.slice().reverse(), arch[1]].map((q) => [q[0], q[1], 0]), [a, 0, 0], [a, top, 0], [-a, top, 0]], { concave: true });
    if (!ry) {
      const o = [arch[1], ...over, arch[0]];
      g.ao(0.75);
      for (let i = 0; i + 1 < o.length; i++) g.quad([o[i][0], o[i][1], 0], [o[i + 1][0], o[i + 1][1], 0], [o[i + 1][0], o[i + 1][1], -1.4], [o[i][0], o[i][1], -1.4]);
      g.ao(1);
    }
    g.pop();
  }
  g.mat(m.stone).box({ w: x1 - x0, h: 0.02, d: 1.4, x: c, y: top - 0.02, z: z - 0.7, open: 'b' });
  g.sweep({ path: [[x0, z], [x1, z]], y: top - 0.55, profile: [[0, 0], [0.1, 0.04], [0.1, 0.2], [0.35, 0.28], [0.38, 0.5], [0, 0.6]], caps: true });
  g.mat(m.roof).wedge({ w: x1 - x0, d: 1.6, h: 0.5, x: c, y: top, z: z - 0.7, open: 'b' });
  if (!g.near) return;
  rustic(g, m, { x0, x1, y0: 0.6, y1: 5.6, z, cut: [[c - w / 2 - 0.04, c + w / 2 + 0.04, 5.6]] });
  g.mat(m.pale).relief({ w: 3.1, h: 1.05, x: c, y: 6.25, z, figures: 5, seed: 4, frame: 0.1, depth: 0.1 });
  g.mat(m.stone).box({ w: 0.5, h: 0.95, d: 0.3, x: c, y: h - 0.05, z: z + 0.15, open: 'k' });
  // the leaves stand open along the passage
  g.mat(m.iron);
  for (const s of [-1, 1]) for (let i = 0; i <= 9; i++) g.cyl({ r: 0.016, x: c + s * (w / 2 - 0.08), z: z - 0.15 - i * 0.13, y: 0.1, h: 3.9 + 0.5 * Math.sin((i / 9) * Math.PI * 0.5), segments: 4 });
  for (const s of [-1, 1]) for (const y of [0.15, 1.5, 3.8]) g.box({ w: 0.04, h: 0.05, d: 1.25, x: c + s * (w / 2 - 0.08), y, z: z - 0.74 });
}

export function build(k, env) {
  const g = k.geo(env), m = materials(k);
  const count = {};
  for (const p of PARTS) {
    const i = (count[p.k] = (count[p.k] ?? -1) + 1);
    if (p.k === 'middle') middle(g, k, m, p);
    else if (p.k === 'shoulder') shoulder(g, k, m, p, i);
    else if (p.k === 'wing') wing(g, k, m, p, i);
    else end(g, k, m, p, i);
  }
  courses(g, m);
  gable(g, k, m);
  domes(g, m);
  body(g, k, m, env);
  gateway(g, k, m);
  for (const [x, z] of LAMPS) {
    g.push().at(x, 0, z);
    candelabrum(g, { m });
    g.pop();
  }
  return g;
}

export function collision(c, env) {
  const { rest, holes, flank, ring } = plan(env), top = Y.cornice;
  for (let i = 0; i + 1 < rest.length; i++) c.wall(rest[i], rest[i + 1], 0, top);
  const front = [...flank.slice(0, 2)];
  for (const p of PARTS) front.push([p.x0, p.z + 0.2], [p.x1, p.z + 0.2]);
  front.push(rest[0]);
  for (let i = 0; i + 1 < front.length; i++) c.wall(front[i], front[i + 1], 0, top);
  for (const h of holes) for (let i = 0; i < h.length; i++) c.wall(h[i], h[(i + 1) % h.length], 0, top);
  for (const s of [-1, 1]) c.box({ x: s * 1.9, z: 0.35, w: 1, d: 0.7, y0: 0, y1: 5.6 });
  for (const [x, z] of LAMPS) c.box({ x, z, w: 1.7, d: 1.7, y0: 0, y1: 1.4 });
  const m = (GATE.x0 + GATE.x1) / 2, z = GATE.z - 0.7, w = (GATE.x1 - GATE.x0 - GATE.w) / 2;
  for (const s of [-1, 1]) c.box({ x: m + s * (GATE.w / 2 + w / 2), z, w, d: 1.4, y0: 0, y1: 8 });
  c.floor(ring, top, holes);
}
