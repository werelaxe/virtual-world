/**
 * Дом Мертенса, the trading house of the furrier F. L. Mertens (M. Lyalevich, 1911–1912), Nevsky 21: three giant
 * arches of glass in a front of grey stone. Dossier: docs/style/landmarks.md §4.3.
 *
 * The plan is the OSM outline (`-1268114`: a front of 30.75 m, 50 m deep, one courtyard) [M]. The front was measured in two street
 * panoramas of 2018 (KartaView) whose cameras were solved against the 30.75 m of the front and turned into a flat view of the
 * wall [P]; the details follow the plates of 1915 and pictures of 1978, 1987 and 1989 [P]. Heights are good to about 0.3 m.
 *
 * - everything stands on one module of 4.78 m: the half-columns between the bays, the flat pilasters at the ends, the six
 *   windows of the top storey (odd halves of it), the middles of the arches;
 * - each bay: glass from pier to pier on three floors between dark metal beams, a flat stone lintel, over it the lunette in a
 *   round arch whose soffit is one hollow curve; at the crown a scroll console with a figure;
 * - a column carries its own piece of entablature: architrave, block, a far-standing cornice on which the arches rest;
 * - top storey: six plain windows, between them panels with acanthus and garlands; a flat cornice, a high blind attic of
 *   ashlar with paired strips and the old inscription;
 * - at the foot shop windows with oak portals; the left half of the western bay is the gateway to the courtyard.
 *
 * Local frame: origin = the middle of the front on the building line, facing 13.4: +z = out onto Nevsky, +x = west (No. 19),
 * −x = east (No. 23).
 */
import { hipBand } from '../../../world/landmark/ext/nevsky/roof.js';
import { offsetPath } from '../../../world/landmark/kit/facade.js';
import { keyConsole, panel, pierCapital, portal, skin } from './mertens-house/ornament.js';

const OSM_ID = -1268114;
/** The module; half the front; half of the wall between the narrow set-back strips at the neighbours. */
const MOD = 4.78, HALF = 15.375, WALL = 14.93;
/** Middles of the bays, half the glass of a bay; radius of an arch at the wall and at the glass. */
const BAYS = [-2 * MOD, 0, 2 * MOD], GLASS = 3.68, R1 = 4.25, R2 = 3.62;
/** Levels [P]. */
const Y = {
  ped: 0.9, shop: 4.02, beam: 5.2, f2: 6.28, f2top: 9.4, f3: 10.12, lintel: 13.02, spring: 14.35, cap: 12.2, block: 12.66, cornice: 13.36,
  sill: 19.55, win: 19.86, winTop: 21.76, main: 22.16, attic: 22.88, cope: 25.5, top: 26.02,
};
/** Planes: front of the piers, metal frames and glass of the bays, stone lintel. */
const Z = { pier: -0.12, frame: -0.78, glass: -0.86, lintel: -0.36, col: 0.02 };
const COL = 1.2;
/** The gateway: from, to (local x), height. */
const GATE = { x0: 2 * MOD - GLASS + 0.12, x1: 2 * MOD - 0.98, h: 3.95 };

export const meta = {
  id: 'mertens-house',
  name: 'Дом Мертенса',
  replaces: [OSM_ID],
  at: { e: 352.97, n: -368.5 },
  facing: 13.35,
  ground: 'curb',
  radius: 40,
  height: 26,
  midTo: 700,
  flood: { color: '#FFE9CC', strength: 0.34 },
  // the light of the shop windows on the pavement
  lamps: BAYS.map((x) => ({ x, y: 3.6, z: 0.9, I: 26, R: 9 })),
  glass: { use: 'shop', look: [48, 4, 20, 4], trade: 2 },
  studio: { detail: [0, 17, 0, 17, 6, 8] },
};

function materials(k) {
  const K = k.KIND, P = k.PATTERN;
  return {
    wall: k.mat(K.stone, '#9D9C94', { pattern: P.ashlar, param: 46 }),
    stone: k.mat(K.stone, '#9D9C94'),
    ring: ['#A1A098', '#99978E', '#9E9D95', '#96958D'].map((c) => k.mat(K.stone, c)),
    lintel: k.mat(K.stone, '#8F8D84'),
    joint: [k.mat(K.stone, '#918F86'), k.mat(K.stone, '#8C8A82')],
    shaft: k.mat(K.porous, '#8D8980'),
    carved: k.mat(K.stone, '#928F85'),
    metal: k.mat(K.flat, '#434A49'),
    oak: k.mat(K.wood, '#454B46'),
    bronze: k.mat(K.patina, '#5C6257'),
    brass: k.mat(K.bronze, '#B49450'),
    letters: k.mat(K.flat, '#6E6552'),
    sign: k.M.flat('#E9E6DC'),
    glass: k.M.glass,
    dark: k.mat(K.polished, '#3C403F'),
    party: k.mat(K.plaster, '#B5A98F', { flood: 0 }),
    yard: k.mat(K.plaster, '#CDBB97', { flood: 0 }),
    roof: k.mat(K.roof, '#6C7276', { pattern: P.seams, param: 60 }),
    iron: k.mat(K.iron, '#26292A'),
  };
}

/** `[x, y]` along an arch of radius `r` about `(x, Y.spring)`, left to right. */
function arc(x, r, n) {
  return Array.from({ length: n + 1 }, (_, i) => {
    const a = Math.PI * (1 - i / n);
    return [x + r * Math.cos(a), Y.spring + r * Math.sin(a)];
  });
}

/** The wall over the imposts: one stone skin with the three arches cut out of its lower edge, the voussoirs, the soffits. */
function archWall(g, m) {
  const n = g.seg(28, 14, 8), foot = Y.spring - 0.2;
  const pts = [[-WALL, foot]];
  for (const x of BAYS) pts.push([x - R1, foot], ...arc(x, R1, n), [x + R1, foot]);
  pts.push([WALL, foot], [WALL, Y.sill], [-WALL, Y.sill]);
  g.mat(m.wall);
  g.face(pts.map((p) => [p[0], p[1], 0]), { concave: true });
  // the hollow soffit: starts square behind the edge, ends in a fillet round the glass
  const prof = g.far ? [[0, 0], [0.42, 0.63]] : g.near ? [[0, 0], [0.16, 0.012], [0.33, 0.06], [0.49, 0.16], [0.62, 0.31], [0.7, 0.48], [0.72, 0.6]] : [[0, 0], [0.33, 0.06], [0.62, 0.31], [0.72, 0.6]];
  for (const x of BAYS) {
    g.mat(m.stone);
    g.ao(0.82);
    const rows = [];
    const at = (i) => (i < 0 ? [-1, 0, foot - Y.spring] : i > n ? [1, 0, foot - Y.spring] : [-Math.cos((Math.PI * i) / n), Math.sin((Math.PI * i) / n), 0]);
    for (let i = -1; i <= n + 1; i++) {
      const [c, s, dy] = at(i);
      rows.push(prof.map(([d, t]) => [x + (R1 - t) * c, Y.spring + (R1 - t) * s + dy, -d]));
    }
    skin(g, rows);
    if (g.far) continue;
    const e = [];
    for (let i = 0; i <= n; i++) {
      const [c, s] = at(i);
      e.push([[x + (R1 - 0.6) * c, Y.spring + (R1 - 0.6) * s, -0.72], [x + (R2 - 0.09) * c, Y.spring + (R2 - 0.09) * s, -0.72], [x + (R2 - 0.09) * c, Y.spring + (R2 - 0.09) * s, Z.glass - 0.02]]);
    }
    for (let i = 0; i < n; i++) for (const j of [0, 1]) g.quad(e[i][j + 1], e[i + 1][j + 1], e[i + 1][j], e[i][j]);
    g.ao(1);
    if (!g.near) continue;
    // the ring of voussoirs, flush with the wall but for a hair, every stone its own tone
    const v = 19, ro = R1 + 0.74;
    for (let j = 0; j < v; j++) {
      const a0 = (Math.PI * (j + 0.035)) / v, a1 = (Math.PI * (j + 0.965)) / v, q = [];
      for (let i = 0; i <= 3; i++) q.push([x - (R1 + 0.004) * Math.cos(a0 + ((a1 - a0) * i) / 3), Y.spring + (R1 + 0.004) * Math.sin(a0 + ((a1 - a0) * i) / 3), 0.02]);
      for (let i = 3; i >= 0; i--) q.push([x - ro * Math.cos(a0 + ((a1 - a0) * i) / 3), Y.spring + ro * Math.sin(a0 + ((a1 - a0) * i) / 3), 0.02]);
      // the stones of neighbouring arches meet over the columns: keep each to its own side
      const lim = (p) => [Math.max(x - MOD + 0.012, Math.min(x + MOD - 0.012, p[0])), p[1], p[2]];
      g.mat(m.ring[(j * 7 + Math.round(x)) & 3]);
      g.face(q.map(lim), { concave: true });
    }
  }
}

/** Glass of one floor of a bay from pier to pier: `cols` lights, thin bars at the heights `bars`. */
function glazing(g, m, { x, w, y0, y1, cols, bars = [], lit = 0.9, z = Z.glass, glass = 'shop' }) {
  const h = y1 - y0;
  const aux = g.litAux(lit);
  g.mat({ ...m.glass, aux });
  if (!g.near) {
    g.pane({ x, y: y0, w, h, z, bars: [cols, bars.length ? 2 : 1], frame: m.metal.rgb, glass, drawn: 1 });
    return;
  }
  g.pane({ x, y: y0, w, h, z, bars: [cols, 1], frame: m.metal.rgb, glass });
  g.mat(m.metal);
  for (let i = 0; i <= cols; i++) {
    const t = i === 0 || i === cols ? 0.12 : 0.085;
    g.box({ w: t, h, d: 0.13, x: x - w / 2 + (w * i) / cols + (i === 0 ? t / 2 : i === cols ? -t / 2 : 0), y: y0, z: z + 0.075, open: 'ktb' });
  }
  for (const b of bars) g.box({ w, h: 0.055, d: 0.09, x, y: b, z: z + 0.055, open: 'klr' });
  for (const [y, t] of [[y0, 0.09], [y1 - 0.09, 0.09]]) g.box({ w, h: t, d: 0.11, x, y, z: z + 0.06, open: 'klr' });
}

/** A metal beam across a bay between two floors, with a moulding at its top and foot. */
function beam(g, m, x, y0, y1) {
  g.mat(m.metal);
  const p = [[x - GLASS, Z.frame], [x + GLASS, Z.frame]], h = y1 - y0;
  g.sweep({
    path: p, y: y0, caps: false,
    profile: g.near ? [[-0.1, 0], [0.12, 0], [0.12, 0.07], [0.05, 0.12], [0.05, h - 0.18], [0.1, h - 0.13], [0.2, h - 0.08], [0.2, h], [-0.1, h]] : [[-0.1, 0], [0.12, 0], [0.12, h - 0.1], [0.2, h - 0.08], [0.2, h], [-0.1, h]],
  });
}

/** The lunette of an arch. */
function lunette(g, m, x) {
  const y0 = Y.spring - 0.15, r = R2 - 0.02;
  const pts = [[x - r, y0], [x + r, y0], ...arc(x, r, g.seg(24, 12, 8)).reverse()];
  g.mat({ ...m.glass, aux: g.litAux(0.9) });
  g.pane({ x, y: y0, w: 2 * r, h: r + 0.15, z: g.far ? Z.lintel : Z.glass, head: 'round', pts, bars: [5, 2], frame: m.metal.rgb, glass: 'church', drawn: g.near ? 0 : 1 });
  if (!g.near) return;
  g.mat(m.metal);
  const w = 2 * GLASS;
  for (const i of [1, 2, 3, 4]) {
    const dx = -w / 2 + (w * i) / 5;
    g.box({ w: 0.085, h: Math.sqrt(r * r - dx * dx) + 0.15, d: 0.13, x: x + dx, y: y0, z: Z.glass + 0.075, open: 'ktb' });
  }
  for (const y of [y0, Y.spring + 0.4, Y.spring + 2.35]) {
    const q = Math.sqrt(Math.max(0, r * r - Math.max(0, y - Y.spring) ** 2));
    g.box({ w: 2 * q, h: 0.06, d: 0.1, x, y, z: Z.glass + 0.06, open: 'klr' });
  }
}

/** The stone lintel between the third floor and the lunette: a flat arch, its ends a little deeper, a thin cornice on top. */
function lintel(g, m, x) {
  const y1 = Y.spring - 0.32, e = 0.42, z = Z.lintel;
  g.mat(m.lintel);
  g.ao(0.94);
  const n = g.near ? 9 : 1, w = 2 * GLASS;
  for (let i = 0; i < n; i++) {
    const a = x - w / 2 + (w * i) / n + 0, b = x - w / 2 + (w * (i + 1)) / n;
    if (g.near) g.mat(m.joint[i & 1]);
    g.quad([a, Y.lintel, z], [b, Y.lintel, z], [b, y1 + 0.03, z], [a, y1 + 0.03, z]);
    g.ao(0.6);
    g.quad([a, Y.lintel, Z.glass - 0.05], [b, Y.lintel, Z.glass - 0.05], [b, Y.lintel, z], [a, Y.lintel, z]);
    g.ao(0.94);
  }
  g.mat(m.lintel);
  for (const s of [-1, 1]) g.box({ w: e, h: 0.12, d: z - Z.glass, x: x + s * (w / 2 - e / 2), y: Y.lintel - 0.12, z: (z + Z.glass) / 2, open: 'kt' });
  g.ao(1);
  g.sweep({ path: [[x - w / 2, z], [x + w / 2, z]], y: y1, profile: [[0, 0], [0.05, 0.03], [0.12, 0.09], [0.12, 0.17], [0, 0.17]], caps: false });
  g.quad([x - w / 2, y1 + 0.17, z + 0.12], [x + w / 2, y1 + 0.17, z + 0.12], [x + w / 2, y1 + 0.17, Z.glass], [x - w / 2, y1 + 0.17, Z.glass]);
}

/** What stands on a column or pilaster: architrave, block, dentils, the cornice the arches rest on. `x0..x1` its sides. */
function impost(g, m, x0, x1, zf, clip = 0) {
  const path = (d = 0) => [[x0 - d, Z.pier], [x0 - d, zf + d], [x1 + d, zf + d], [x1 + d, Z.pier]];
  const cx = (x0 + x1) / 2, w = x1 - x0;
  g.mat(m.shaft);
  g.box({ w: w - 0.08, h: Y.cornice - Y.block, d: zf - 0.04 - Z.pier, x: cx, y: Y.block, z: (zf - 0.04 + Z.pier) / 2, open: 'ktb' });
  g.sweep({ path: path(), y: Y.cap, profile: g.near ? [[0, 0], [0, 0.13], [0.03, 0.135], [0.03, 0.27], [0.07, 0.3], [0.11, 0.38], [0.11, 0.46], [-0.06, 0.46]] : [[0, 0], [0, 0.27], [0.11, 0.38], [0.11, 0.46], [-0.06, 0.46]], caps: false });
  g.quad([x0, Y.cap, zf], [x0, Y.cap, Z.pier], [x1, Y.cap, Z.pier], [x1, Y.cap, zf]);
  // the cornice; at the ends of the front it is drawn in on the neighbour's side
  const a = clip < 0 ? x0 + 0.33 : x0, b = clip > 0 ? x1 - 0.33 : x1;
  const cp = [[a, Z.pier], [a, zf], [b, zf], [b, Z.pier]], h = Y.spring - 0.06 - Y.cornice;
  g.sweep({ path: cp, y: Y.cornice, profile: g.near ? [[-0.05, 0], [0.04, 0], [0.04, 0.07], [0.07, 0.08], [0.07, 0.24], [0.13, 0.25], [0.16, 0.33], [0.58, 0.36], [0.58, h - 0.34], [0.62, h - 0.32], [0.66, h - 0.16], [0.74, h - 0.07], [0.74, h], [0, h]] : [[-0.05, 0], [0.07, 0.02], [0.13, 0.25], [0.58, 0.36], [0.62, h - 0.32], [0.74, h - 0.07], [0.74, h], [0, h]], caps: false });
  g.face([[a, Y.cornice + h, zf], [b, Y.cornice + h, zf], [b, Y.cornice + h, Z.pier], [a, Y.cornice + h, Z.pier]]);
  if (clip) g.box({ w: 0.4, h, d: zf - Z.pier, x: clip > 0 ? b + 0.2 : a - 0.2, y: Y.cornice, z: (zf + Z.pier) / 2, open: 'kb' });
  if (!g.near) return;
  const den = g.part((p) => p.box({ w: 0.075, h: 0.13, d: 0.05, z: 0.025, open: 'k' }));
  const mod = g.part((p) => { p.box({ w: 0.17, h: 0.13, d: 0.36, z: 0.18, open: 'kt' }); p.ball({ r: 0.07, y: 0.02, z: 0.3, segments: 6, rings: 3 }); });
  const sides = [[(a + b) / 2, zf, 0, b - a], [a, (zf + Z.pier) / 2, -90, zf - Z.pier], [b, (zf + Z.pier) / 2, 90, zf - Z.pier]];
  for (const [x, z, ry, l] of sides) {
    g.push().at(x, Y.cornice, z).rotY(ry);
    const nd = Math.max(2, Math.floor(l / 0.14));
    for (let i = 0; i < nd; i++) g.put(den, -l / 2 + (l * (i + 0.5)) / nd, 0.1, 0.07);
    const nm = Math.max(1, Math.round(l / 0.42));
    for (let i = 0; i < nm; i++) g.put(mod, -l / 2 + (l * (i + 0.5)) / nm, 0.235, 0.15);
    g.pop();
  }
}

/** The piers with their half-columns and, at the ends, the flat pilasters on a strip of wall set back at the neighbour. */
function piers(g, m) {
  const zb = Z.glass - 0.05, base = Y.spring - 0.06;
  for (const x of [-MOD, MOD]) {
    const w = 2 * (MOD - GLASS);
    g.mat(m.shaft);
    g.box({ w, h: base, d: Z.pier - zb, x, z: (Z.pier + zb) / 2, open: 'kb' });
    if (g.far) {
      g.box({ w: COL, h: Y.cap, d: 0.6, x, z: 0.2, open: 'ktb' });
      g.box({ w: COL + 1.3, h: 0.7, d: 1.4, x, y: base - 0.7, z: 0.5, open: 'k' });
      continue;
    }
    g.box({ w: COL + 0.42, h: Y.ped, d: 0.86 - Z.pier, x, z: (0.86 + Z.pier) / 2, open: 'kb' });
    g.column({ order: 'composite', x, y: Y.ped, z: Z.col, d: COL, h: Y.cap - Y.ped, taper: 0.84, capMat: m.carved, segments: g.seg(22, 10) });
    impost(g, m, x - COL * 0.44, x + COL * 0.44, Z.col + COL * 0.44);
    g.push().at(x, 12.55, Z.pier);
    pierCapital(g, { w, d: Z.pier - zb, h: 0.95, m });
    g.pop();
  }
  for (const s of [-1, 1]) {
    const c = s * 3 * MOD, xi = s * (2 * MOD + GLASS), xo = s * HALF;
    g.mat(m.wall);
    const [a, b] = s > 0 ? [xi, xo] : [xo, xi];
    // the pier below, the narrow strip beside the wall above
    g.quad([a, 0, Z.pier], [b, 0, Z.pier], [b, Y.spring, Z.pier], [a, Y.spring, Z.pier]);
    const [p, q] = s > 0 ? [WALL, HALF] : [-HALF, -WALL];
    g.quad([p, Y.spring, Z.pier], [q, Y.spring, Z.pier], [q, Y.main, Z.pier], [p, Y.main, Z.pier]);
    const side = (x, z0, z1, y0, y1, out) => (out > 0 ? g.quad([x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0]) : g.quad([x, y0, z1], [x, y0, z0], [x, y1, z0], [x, y1, z1]));
    side(s * WALL, 0, Z.pier, Y.spring - 0.2, Y.main, s);
    g.mat(m.shaft);
    side(xi, Z.pier, zb, 0, Y.spring, -s);
    if (g.far) {
      g.box({ w: 1.1, h: Y.cap, d: 0.4, x: c, z: 0.05, open: 'kb' });
      g.box({ w: 1.7, h: 0.7, d: 1.0, x: c - s * 0.1, y: base - 0.7, z: 0.3, open: 'k' });
      continue;
    }
    g.box({ w: 1.42, h: Y.ped, d: 0.66 - Z.pier, x: c - s * 0.08, z: (0.66 + Z.pier) / 2, open: 'kb' });
    g.pilaster({ order: 'composite', x: c, y: Y.ped, z: Z.pier, w: 1.06, proj: 0.5, h: Y.cap - Y.ped, capMat: m.carved });
    if (g.near) {
      // the big volutes at the corners of the flat capital
      g.mat(m.carved);
      for (const t of [-1, 1]) {
        g.push().at(c + t * 0.56, Y.cap - 0.36, Z.pier + 0.5).rotX(90);
        g.torus({ R: 0.15, r: 0.06, y: 0.03, segments: 12, sides: 5 });
        g.cyl({ r: 0.07, h: 0.12, segments: 8 });
        g.pop();
      }
    }
    impost(g, m, c - 0.51, c + 0.51, Z.pier + 0.5, s);
  }
}

/** The top storey: windows in flat frames, carved panels between them, sill course, cornice. */
function topStorey(g, m) {
  const xs = [-5, -3, -1, 1, 3, 5].map((i) => (i * MOD) / 2), w = 1.52, h = Y.winTop - Y.win, H = Y.main - Y.sill;
  g.mat(m.wall);
  if (g.far) {
    g.quad([-WALL, Y.sill, 0], [WALL, Y.sill, 0], [WALL, Y.main, 0], [-WALL, Y.main, 0]);
    for (const x of xs) {
      g.mat({ ...m.glass, aux: g.litAux(0.5) });
      g.quad([x - w / 2, Y.win, 0.03], [x + w / 2, Y.win, 0.03], [x + w / 2, Y.winTop, 0.03], [x - w / 2, Y.winTop, 0.03]);
    }
    return;
  }
  if (g.near) g.wallOpenings({ x0: -WALL, y0: Y.sill, w: 2 * WALL, h: H + 0.02, z: 0, depth: 0, holes: xs.map((x) => ({ x, y: Y.win, w, h })) });
  else g.quad([-WALL, Y.sill, 0], [WALL, Y.sill, 0], [WALL, Y.main, 0], [-WALL, Y.main, 0]);
  for (const x of xs) {
    g.mat(m.stone);
    if (g.near) {
      g.window({ x, y: Y.win, w, h, reveal: 0.42, bars: [1, 2], frame: 0.09, frameMat: m.metal, sill: false, surround: false, glass: 'room', lit: 0.45 });
      for (const s of [-1, 1]) g.box({ w: 0.42, h: Y.main - Y.sill - 0.2, d: 0.07, x: x + s * (w / 2 + 0.21), y: Y.sill + 0.2, z: 0.035, open: 'ktb' });
      g.box({ w: w + 0.001, h: Y.main - Y.winTop, d: 0.07, x, y: Y.winTop, z: 0.035, open: 'ktlr' });
    } else {
      g.box({ w: w + 0.84, h: Y.main - Y.sill - 0.2, d: 0.05, x, y: Y.sill + 0.2, z: 0.025, open: 'ktb' });
      g.window({ x, y: Y.win, w, h, z: 0.05, bars: [1, 2], frameMat: m.metal, sill: false, glass: 'room', lit: 0.45 });
    }
  }
  const field = g.part((p) => panel(p, { w: MOD - w - 0.84, h: 1.5, top: Y.main - Y.sill - 0.2, m }));
  for (const i of [-2, -1, 0, 1, 2]) g.put(field, i * MOD, Y.sill + 0.2, 0);
}

/** A course along the whole front that returns round the ends of the main wall onto the set-back strips. */
const along = (d = 0) => [[-HALF, Z.pier + d], [-WALL, Z.pier + d], [-WALL, d], [WALL, d], [WALL, Z.pier + d], [HALF, Z.pier + d]];

function courses(g, m) {
  g.mat(m.stone);
  g.sweep({ path: along(), y: Y.sill, profile: g.near ? [[0, 0], [0.05, 0.02], [0.05, 0.08], [0.12, 0.12], [0.12, 0.2], [0, 0.2]] : [[0, 0], [0.12, 0.08], [0.12, 0.2], [0, 0.2]] });
  const h = Y.attic - Y.main;
  g.sweep({
    path: along(), y: Y.main,
    profile: g.near ? [[0, 0], [0.06, 0.02], [0.08, 0.14], [0.14, 0.2], [0.52, 0.24], [0.52, 0.4], [0.56, 0.42], [0.62, h - 0.12], [0.62, h - 0.04], [0, h]] : [[0, 0], [0.14, 0.2], [0.52, 0.24], [0.62, h - 0.12], [0.62, h - 0.04], [0, h]],
  });
}

/** Strips of the attic (local x from, to): a pair at each end and over each column. */
const STRIPS = [-3, -1, 1, 3].flatMap((i) => {
  const c = i * MOD, a = Math.max(-WALL, c - 1.07), b = Math.min(WALL, c + 1.07), q = (a + b) / 2;
  return [[a, q - 0.02], [q + 0.02, b]];
});

function attic(g, m) {
  const z0 = -0.06, back = -1.3, up = 0.08;
  const path = [[-HALF, back], [-HALF, z0], [HALF, z0], [HALF, back]];
  g.mat(m.wall);
  g.wall({ path, y: Y.attic - 0.03, h: Y.cope - Y.attic + 0.08 });
  g.wall({ path: [[HALF, back], [-HALF, back]], y: 23.6, h: Y.top - 23.6 });
  if (!g.far) for (const [a, b] of STRIPS) g.box({ w: b - a, h: Y.cope - Y.attic + 0.05, d: up, x: (a + b) / 2, y: Y.attic - 0.03, z: z0 + up / 2, open: 'ktb' });
  // the coping breaks forward over the pairs
  const cp = [[-HALF, back], [-HALF, z0]];
  if (g.far) cp.push([HALF, z0]);
  else {
    for (let i = 0; i < STRIPS.length; i += 2) {
      const a = STRIPS[i][0] - 0.04, b = STRIPS[i + 1][1] + 0.04;
      cp.push([a, z0], [a, z0 + up], [b, z0 + up], [b, z0]);
    }
    cp.push([HALF, z0]);
  }
  cp.push([HALF, back]);
  g.mat(m.stone);
  const h = Y.top - Y.cope;
  g.sweep({ path: cp, y: Y.cope, profile: g.near ? [[0, 0], [0.05, 0.02], [0.07, 0.14], [0.16, 0.24], [0.16, 0.36], [0.21, 0.4], [0.21, h - 0.04], [0, h]] : [[0, 0], [0.16, 0.24], [0.21, h - 0.04], [0, h]], caps: false });
  g.mat(m.roof);
  g.face([[-HALF, Y.top, z0 + up], [HALF, Y.top, z0 + up], [HALF, Y.top, back], [-HALF, Y.top, back]]);
  g.text({ text: 'ДОМЪ', x: 0, y: 24.45, z: z0, h: 0.3, w: 1.25, bold: true, mat: m.letters });
  g.text({ text: 'МЕРТЕНСЪ', x: 0, y: 23.72, z: z0, h: 0.44, w: 3.3, bold: true, mat: m.letters });
}

/** The ground floor of a bay: shop windows on a polished plinth, a portal in the middle, lights over them. */
function shopfront(g, m, i) {
  const x = BAYS[i], gate = i === 2, pw = 1.9;
  const z = Z.glass, half = (GLASS * 2 - pw) / 2;
  for (const s of [-1, 1]) {
    if (gate && s < 0) continue;
    const c = x + s * (pw / 2 + half / 2);
    g.mat(m.dark);
    g.box({ w: half, h: 0.62, d: 0.2, x: c, z: z + 0.1, open: 'kb' });
    if (g.near) g.box({ w: half, h: 0.07, d: 0.3, x: c, y: 0.62, z: z + 0.15, open: 'k' });
    glazing(g, m, { x: c, w: half, y0: 0.66, y1: Y.shop, cols: 2, lit: 1, z });
  }
  glazing(g, m, { x, w: 2 * GLASS, y0: Y.shop + 0.12, y1: Y.beam, cols: 6, lit: 1 });
  g.mat(m.metal);
  g.box({ w: 2 * GLASS, h: 0.16, d: 0.26, x, y: Y.shop - 0.02, z: Z.glass + 0.13, open: 'klr' });
  g.push().at(x, 0, z);
  portal(g, { w: pw, h: 4.42, d: 0.62, m });
  g.pop();
  if (!gate) return;
  // the gateway: metal jambs, the leaves folded back against the walls
  g.mat(m.metal);
  for (const [a, b] of [[x - GLASS, GATE.x0], [GATE.x1 - 0.05, x - pw / 2 + 0.02]]) g.box({ w: b - a, h: Y.shop, d: 0.34, x: (a + b) / 2, z: Z.glass + 0.08, open: 'b' });
}

/** The gateway from the front to the courtyard (local frame), its mouth `to` on the courtyard wall. */
function gateway(g, m, to) {
  const { x0, x1, h } = GATE, w = x1 - x0, z0 = Z.glass, q = [to[0], to[1]];
  const L0 = [x0, z0], R0 = [x1, z0], L1 = [q[0] - w / 2, q[1]], R1_ = [q[0] + w / 2, q[1]];
  const P = (p, y) => [p[0], y, p[1]];
  g.mat(m.yard);
  g.ao(0.55);
  g.quad(P(L0, 0), P(L1, 0), P(L1, h), P(L0, h));
  g.quad(P(R1_, 0), P(R0, 0), P(R0, h), P(R1_, h));
  g.ao(0.42);
  g.quad(P(L1, h), P(R1_, h), P(R0, h), P(L0, h));
  g.ao(1);
  if (!g.near) return;
  g.mat(m.iron);
  // the leaves of the gate stand open along the walls: rails and bars
  for (const [p, r, s] of [[L0, L1, 1], [R0, R1_, -1]]) {
    const l = Math.hypot(r[0] - p[0], r[1] - p[1]), ux = (r[0] - p[0]) / l, uz = (r[1] - p[1]) / l, off = 0.07 * s;
    for (let i = 0; i <= 9; i++) g.cyl({ r: 0.014, x: p[0] + ux * (0.25 + i * 0.125) + off, z: p[1] + uz * (0.25 + i * 0.125), y: 0.08, h: 2.9, segments: 4 });
    for (const y of [0.15, 1.2, 2.85]) g.tube({ path: [[p[0] + ux * 0.25 + off, y, p[1] + uz * 0.25], [p[0] + ux * 1.38 + off, y, p[1] + uz * 1.38]], r: 0.022, segments: 4 });
  }
  g.mat(m.sign);
  g.ball({ r: 0.14, x: (x0 + q[0]) / 2 + w / 2, y: h - 0.2, z: (z0 + q[1]) / 2, segments: 8, rings: 5 });
}

/** Area with sign of a plan ring `[[x, z], ...]`. */
const area = (r) => r.reduce((s, p, i) => { const q = r[(i + 1) % r.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;

/** The outline and the courtyard, the latter in the order that turns its walls into the yard. */
function plan(env) {
  const o = env.outline(OSM_ID), hole = o.holes[0].map((p) => [p[0], p[1]]);
  if (area(hole) * area(o.ring) > 0) hole.reverse();
  // the wall of the yard nearest to the street, and the mouth of the gateway on it
  let best = null;
  for (let i = 0; i < hole.length; i++) {
    const a = hole[i], b = hole[(i + 1) % hole.length], mx = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    if (!best || mx[1] > best.mid[1]) best = { i, a, b, mid: mx };
  }
  const { a, b } = best, len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const gx = (GATE.x0 + GATE.x1) / 2, t = Math.max(0.12, Math.min(0.88, (gx - a[0]) / (b[0] - a[0])));
  return { ring: o.ring, hole, yard: best.i, len, t, mouth: [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t] };
}

/** Walls to the neighbours and to the yard, the roof behind the attic. */
function body(g, k, m, env) {
  const { ring, hole, yard } = plan(env), eave = 24.2, h = [4.4, 4.1, 4.0, 4.0, 3.9, 3.8];
  const front = ring.findIndex((p, i) => { const q = ring[(i + 1) % ring.length]; return Math.abs(p[1]) < 0.4 && Math.abs(q[1]) < 0.4; });
  const rest = Array.from({ length: ring.length }, (_, i) => ring[(front + 1 + i) % ring.length]);
  g.mat(m.party);
  g.wall({ path: rest, y: -0.6, h: eave + 0.6 });
  // the footing of the front and the threshold before the shops
  g.mat(m.stone);
  g.box({ w: 2 * HALF, h: 0.62, d: Z.pier - 0.03 - Z.glass, y: -0.6, z: (Z.pier - 0.03 + Z.glass) / 2, open: 'kb' });
  // the first metres of the flanks over the neighbours are dressed stone like the front
  g.mat(m.wall);
  for (const s of [-1, 1]) {
    const x = s * (HALF + 0.02), a = [x, Z.pier], b = [x, -1.3];
    g.wall({ path: s > 0 ? [a, b] : [b, a], y: 14, h: Y.attic - 14 });
  }
  const window = { w: 1.25, h: 2.0, sill: 0.9, bars: [2, 3], surround: false, lit: 0.35, glass: 'room' };
  const n = Math.max(1, Math.round(plan(env).len / 3.1)), bay = Math.min(n - 1, Math.max(0, Math.floor(plan(env).t * n)));
  g.glass('room');
  g.facade({
    path: hole, closed: true, y: 0, bay: 3.1, trimMat: m.yard, plinth: { h: 0.5, proj: 0.05, mat: m.dark },
    storeys: h.map((q) => ({ h: q, mat: m.yard, window })),
    segments: { [yard]: { bays: n } },
    each: ({ seg, bay: b, storey }) => (seg === yard && b === bay && storey === 0 && !g.far ? { hole: { w: 2.45, h: 3.9 } } : undefined),
    cornice: { h: 0.35, proj: 0.25, mat: m.yard },
  });
  g.glass();
  // the roof: from the walls up to a ridge half way to the yard
  const out = rest.slice();
  const outer = [[-HALF, -1.2], [HALF, -1.2], ...out.slice(1, -1)];
  const sgn = area(outer) > 0 ? 1 : -1, eaves = sgn * area(ring) > 0 ? outer : outer.slice().reverse();
  const inner = hole.slice().reverse(), ridge = offsetPath(inner, true, 4.2);
  g.mat(m.roof);
  hipBand(g, eaves, ridge, eave, 26.6);
  hipBand(g, offsetPath(inner, true, -0.2), ridge, eave + 0.3, 26.6);
  if (g.far) return;
  g.mat(m.party);
  const [cx, cz] = [ridge.reduce((s, p) => s + p[0], 0) / ridge.length, ridge.reduce((s, p) => s + p[1], 0) / ridge.length];
  for (let i = 0; i < ridge.length; i++) {
    const p = ridge[i], q = ridge[(i + 1) % ridge.length];
    if (Math.hypot(q[0] - p[0], q[1] - p[1]) < 6) continue;
    const x = (p[0] + q[0]) / 2 + (p[0] - cx) * 0.03, z = (p[1] + q[1]) / 2 + (p[1] - cz) * 0.03;
    g.box({ w: 1.5, d: 0.65, h: 2.1, x, y: 25.6, z, open: 'b' });
    g.box({ w: 1.7, d: 0.85, h: 0.14, x, y: 27.7, z });
  }
}

export function build(k, env) {
  const g = k.geo(env), m = materials(k);
  archWall(g, m);
  topStorey(g, m);
  piers(g, m);
  courses(g, m);
  attic(g, m);
  if (g.far) {
    // the three sheets of glass
    for (const x of BAYS) {
      for (const [y0, y1] of [[0.4, Y.beam], [Y.f2, Y.f2top], [Y.f3, Y.lintel]]) {
        g.mat({ ...m.glass, aux: g.litAux(0.9) });
        g.quad([x - GLASS, y0, Z.lintel], [x + GLASS, y0, Z.lintel], [x + GLASS, y1, Z.lintel], [x - GLASS, y1, Z.lintel]);
      }
      lunette(g, m, x);
      g.mat(m.metal);
      for (const [y0, y1] of [[0, 0.4], [Y.beam, Y.f2], [Y.f2top, Y.f3]]) g.quad([x - GLASS, y0, Z.lintel], [x + GLASS, y0, Z.lintel], [x + GLASS, y1, Z.lintel], [x - GLASS, y1, Z.lintel]);
      g.mat(m.stone);
      g.quad([x - R1, Y.lintel, Z.lintel], [x + R1, Y.lintel, Z.lintel], [x + R1, Y.spring - 0.1, Z.lintel], [x - R1, Y.spring - 0.1, Z.lintel]);
      g.push().at(x, 18.45, 0);
      keyConsole(g, { w: 0.98, h: 2.3, m });
      g.pop();
    }
    body(g, k, m, env);
    return g;
  }
  BAYS.forEach((x, i) => {
    shopfront(g, m, i);
    beam(g, m, x, Y.beam, Y.f2);
    glazing(g, m, { x, w: 2 * GLASS, y0: Y.f2, y1: Y.f2top, cols: 5, bars: [Y.f2 + 0.68] });
    beam(g, m, x, Y.f2top, Y.f3);
    glazing(g, m, { x, w: 2 * GLASS, y0: Y.f3, y1: Y.lintel + 0.02, cols: 5, bars: [Y.f3 + 0.68], glass: 'church' });
    lintel(g, m, x);
    lunette(g, m, x);
    g.push().at(x, 18.45, 0);
    keyConsole(g, { w: 0.98, h: 2.3, m, seed: i + 3 });
    g.pop();
  });
  for (const [i, text, w] of [[0, 'MAAG', 2.6], [1, 'MAAG', 2.6], [2, 'МАРЧЕЛЛИС', 3.6]]) g.text({ text, x: BAYS[i], y: Y.beam + 0.36, z: Z.frame + 0.06, h: 0.42, w, font: 'sans', bold: true, mat: m.sign });
  gateway(g, m, plan(env).mouth);
  body(g, k, m, env);
  return g;
}

/** Walls all round, the pedestals of the columns, the gateway open to the courtyard. */
export function collision(c, env) {
  const { ring, hole, yard, mouth } = plan(env), top = 24.2, w = GATE.x1 - GATE.x0, zf = Z.pier;
  const n = ring.length;
  for (let i = 0; i < n; i++) {
    const a = ring[i], b = ring[(i + 1) % n];
    if (Math.abs(a[1]) < 0.4 && Math.abs(b[1]) < 0.4) continue;
    c.wall(a, b, 0, top);
  }
  c.wall([-HALF, zf], [GATE.x0, zf], 0, top);
  c.wall([GATE.x1, zf], [HALF, zf], 0, top);
  c.wall([GATE.x0, zf], [GATE.x1, zf], GATE.h, top);
  const L1 = [mouth[0] - w / 2, mouth[1]], R = [mouth[0] + w / 2, mouth[1]];
  c.wall([GATE.x0, zf], L1, 0, GATE.h);
  c.wall(R, [GATE.x1, zf], 0, GATE.h);
  for (let i = 0; i < hole.length; i++) {
    const a = hole[i], b = hole[(i + 1) % hole.length];
    if (i !== yard) c.wall(a, b, 0, top);
    else {
      const [p, q] = a[0] < b[0] ? [L1, R] : [R, L1];
      c.wall(a, p, 0, top);
      c.wall(q, b, 0, top);
      c.wall(p, q, GATE.h, top);
    }
  }
  for (const x of [-MOD, MOD]) {
    c.box({ x, z: 0.37, w: COL + 0.42, d: 0.98, y0: 0, y1: Y.ped });
    c.cylinder({ x, z: Z.col, r: COL / 2, y0: Y.ped, y1: Y.spring, n: 8 });
  }
  for (const s of [-1, 1]) c.box({ x: s * (3 * MOD - 0.08), z: 0.27, w: 1.42, d: 0.78, y0: 0, y1: Y.cap });
  c.floor(ring, 24.4, [hole]);
}
