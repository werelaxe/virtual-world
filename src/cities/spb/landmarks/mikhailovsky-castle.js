/**
 * Михайловский (Инженерный) замок (1797–1801, Vincenzo Brenna after Bazhenov and Paul I). Dossier:
 * docs/style/landmarks.md §3.14; night: life.md §10.2. The Peter I monument in front of it is its own model
 * (`peter-castle-monument`).
 *
 * Local frame: origin = the centre of the mapped outline of relation 238571, +z = azimuth 161° (the main,
 * "south" front towards the Peter I monument), +x = 71° (the Fontanka side), −z = the garden ("north") front
 * towards the Moika and the Summer Garden, −x = the church ("west") front.
 *
 * The plan follows the OSM outline [M]: a square body 106.7 x 107 m with rounded corners round an octagonal
 * court 63 m across; on the south a marble frontispiece 29 m wide; on the north two risalits flanking the
 * terrace and its staircase; on the west the church apse (18.6 m out, with the gilded spire behind it); on the
 * east a round bay with a turret and a flagpole.
 *
 * Heights [E] (tuned from the dossier's table so that the north terrace sits on the main floor): granite plinth
 * 0–1.2; rusticated grey ground floor to 6.3; main floor to 14.3 (tall windows under sandriks); upper floor to
 * 20.5; entablature to 23; hipped roof to 26.2; the spire 64 m [S:W].
 */
import { path, ringRoof, deck, obelisk, pedestal, flight, statues } from '../../../world/landmark/ext/east-gardens/common.js';

const X0 = -46.2, X1 = 60.5, Z0 = -51.1, Z1 = 55.95, RC = 7.5;
const XC = (X0 + X1) / 2; // 7.15: the axis of the square body
const PL = 1.2, G1 = 6.3, F1 = 14.3, F2 = 20.5, ENT = 2.5, TOP = F2 + ENT; // 23
const ROOF = 3.2;
// the south frontispiece
const FX0 = -7.76, FX1 = 21.37, FZ = 58.3, FXC = (FX0 + FX1) / 2;
// the north terrace between the risalits
const NX0 = -3.6, NX1 = 19.06, NZR = -57.7, NXC = (NX0 + NX1) / 2, TZ = -60.5, T = G1;
const STAIR = { w: 15, n: 39, rise: T / 39, run: 0.38 };
// the church spire (the mapped dome part) and the apse
const SP = { x: -38.0, z: 1.72 };
const AP = { x: -58.8, z: 1.75, r: 6.47 };
const BUMP = { z: 2.0, r: 6.1 };
// the court (the mapped octagon without its two small notches), kit order seen from the court
const COURT = [[-24.1, -8.25], [-5.31, -29.06], [20.12, -28.11], [38.43, -8.91], [38.64, 16.85], [20.09, 38.49], [-4.95, 38.79], [-24.56, 17.54]];

export const meta = {
  id: 'mikhailovsky-castle',
  name: 'Михайловский замок',
  replaces: [-238571],
  at: { lat: 59.94038, lon: 30.3376 },
  facing: 161,
  ground: 'curb',
  radius: 92,
  height: 64,
  midTo: 1000, // by the house, not by its spire
  clear: [
    // the north staircase and its statues stand on the garden path
    { x: NXC, z: TZ - 9, r: 11, props: true, barriers: true },
  ],
  // life.md §10.2: warm floodlight; the gilded spire is the brightest thing
  flood: { color: '#FFE2B8', strength: 1.0 },
  studio: { detail: [FXC, 12, 62, 34, 20, 8] },
};

/** The outer wall ring in kit order (south first, west to east), its runs tagged. `nc` segments per corner. */
function outerRing(nc = 6, na = 6) {
  const p = path();
  p.to(X0 + RC, Z1).tag('south').to(X1 - RC, Z1);
  p.tag('corner').arc(X1 - RC, Z1 - RC, RC, 0, 90, nc);
  p.tag('east').to(X1, BUMP.z + BUMP.r).tag('bump').arc(X1, BUMP.z, BUMP.r, 0, 180, na).tag('east').to(X1, Z0 + RC);
  p.tag('corner').arc(X1 - RC, Z0 + RC, RC, 90, 180, nc);
  p.tag('north').to(32.95, Z0).tag('return').to(32.95, NZR).tag('risalit').to(NX1, NZR).tag('return').to(NX1, Z0);
  p.tag('terrace').to(NX0, Z0).tag('return').to(NX0, NZR).tag('risalit').to(-18.75, NZR).tag('return').to(-18.75, Z0).tag('north').to(X0 + RC, Z0);
  p.tag('corner').arc(X0 + RC, Z0 + RC, RC, 180, 270, nc);
  p.tag('west').to(X0, AP.z - AP.r).tag('neck').to(AP.x, AP.z - AP.r).tag('apse').arc(AP.x, AP.z, AP.r, 180, 360, na).tag('neck').to(X0, AP.z + AP.r).tag('west').to(X0, Z1 - RC);
  p.tag('corner').arc(X0 + RC, Z1 - RC, RC, 270, 360, nc);
  return p.close();
}

/** The plain rounded square the hipped roof covers. */
function roofRing(nc = 4) {
  const p = path();
  p.to(X0 + RC, Z1).to(X1 - RC, Z1).arc(X1 - RC, Z1 - RC, RC, 0, 90, nc).to(X1, Z0 + RC).arc(X1 - RC, Z0 + RC, RC, 90, 180, nc);
  p.to(X0 + RC, Z0).arc(X0 + RC, Z0 + RC, RC, 180, 270, nc).to(X0, Z1 - RC).arc(X0 + RC, Z1 - RC, RC, 270, 360, nc);
  return p.close().pts;
}

function mats(k) {
  const K = k.KIND;
  return {
    wall: k.M.plaster('#D98A62'),
    rustic: k.mat(K.plaster, '#BDB5A6', { pattern: 'rustic', param: 55 }),
    grey: k.mat(K.plaster, '#BDB5A6'),
    granite: k.mat(K.stone, '#8E8782', { pattern: 'ashlar', param: 60 }),
    pinkMarble: k.mat(K.marble, '#B7766A'),
    pinkAshlar: k.mat(K.marble, '#B7766A', { pattern: 'ashlar', param: 70 }),
    greyMarble: k.mat(K.marble, '#8E8782'),
    greyRustic: k.mat(K.marble, '#8E8782', { pattern: 'rustic', param: 60 }),
    capital: k.mat(K.marble, '#CFC9BE'),
    obelisk: k.mat(K.marble, '#A39E98'),
    statue: k.M.marbleOf('#E4E0D6'),
    roof: k.M.roof('#6E7478'),
    metal: k.M.metal('#6E7478'),
    gold: k.M.gold,
    bronze: k.M.bronze,
    iron: k.M.iron,
    steps: k.mat(K.stone, '#8E8782'),
  };
}

export function build(k, env) {
  const g = k.geo(env);
  const m = mats(k);
  const ring = g.far ? outerRing(2, 3) : g.mid ? outerRing(4, 6) : outerRing();
  const outer = ring.pts;

  /* ------------------------------------------------------------------ the four outer fronts, one ring */
  const kinds = [];
  const segments = {};
  for (let i = 0; i < outer.length; i++) {
    const kind = ring.kind(i);
    kinds.push(kind);
    if (kind === 'apse' || kind === 'bump') segments[i] = { bays: 1, margin: 0.2 };
    else if (kind === 'terrace') segments[i] = { bays: 5, margin: 1.0 };
    else if (kind === 'risalit') segments[i] = { bays: 3, margin: 1.4 };
    else if (kind === 'neck') segments[i] = { bays: 3, margin: 1.2 };
    else if (kind === 'return' || kind === 'corner') segments[i] = { blank: true };
  }
  const BAY = 3.9, MARGIN = 1.6;
  const win0 = { w: 1.45, h: 2.35, sill: 1.35, head: 'round', keystone: true, surround: false, bars: [2, 3], lit: 0.25 };
  const win1 = { w: 1.6, h: 3.5, sill: 1.1, surround: { type: 'architrave', w: 0.2, proj: 0.08 }, pediment: 'cornice', bars: [2, 4], lit: 0.35 };
  const win2 = { w: 1.5, h: 2.25, sill: 1.5, surround: { type: 'band', w: 0.16, proj: 0.06 }, bars: [2, 3], lit: 0.3 };
  const storeys = [
    { h: G1 - PL, mat: m.rustic, window: win0, belt: { h: 0.45, proj: 0.22, mat: m.grey } },
    { h: F1 - G1, mat: m.wall, window: win1, belt: { h: 0.22, proj: 0.08, mat: m.grey } },
    { h: F2 - F1, mat: m.wall, window: win2 },
  ];
  const centreX = (si, bay, bays) => {
    const a = outer[si], b = outer[(si + 1) % outer.length];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const mg = segments[si] && segments[si].margin !== undefined ? segments[si].margin : MARGIN;
    const t = (mg + ((bay + 0.5) * (len - 2 * mg)) / bays) / len;
    return a[0] + (b[0] - a[0]) * t;
  };
  g.flood(1);
  g.facade({
    path: outer,
    closed: true,
    y: 0,
    bay: BAY,
    margin: MARGIN,
    segments,
    plinth: { h: PL, proj: 0.18, mat: m.granite },
    storeys,
    trimMat: m.grey,
    cornice: { h: ENT, proj: 1.05, entablature: true, dentils: true, mat: m.grey, friezeMat: m.wall },
    each: ({ seg, bay, bays, storey }) => {
      const kind = kinds[seg];
      if (kind === 'south') {
        const x = centreX(seg, bay, bays);
        if (x > FX0 - 1.2 && x < FX1 + 1.2) return null; // behind the frontispiece
        if (storey === 1) return { ...win1, pediment: bay % 2 ? 'segment' : 'triangle' };
      }
      if (kind === 'terrace') {
        if (storey === 0) return null; // the loggia under the terrace hides it
        if (storey === 1) return bay === 0 || bay === 4 ? { ...win1, pediment: 'triangle' } : { door: { w: 1.9, h: 4.4, head: 'round', transom: 1.2, panels: [1, 3] } };
      }
      if (kind === 'apse') {
        // the third and fourth facets hold Faith and Hope in niches; the others round-headed windows
        if (storey === 1) return { w: 1.5, h: 3.9, sill: 1.1, head: 'round', surround: { type: 'architrave', w: 0.18 }, keystone: true, bars: [2, 4], lit: 0.5 };
        if (storey === 2) return { w: 1.4, h: 1.5, sill: 1.6, head: 'round', surround: { type: 'band', w: 0.14 }, bars: [2, 2], lit: 0.4 };
      }
      if (kind === 'neck' && storey === 1 && bay === 1) return null;
      if (kind === 'bump' && storey === 1) return { ...win1, h: 3.9, head: 'round', pediment: false, keystone: true };
      if (kind === 'risalit' && storey === 1 && bay === 1) return { ...win1, w: 1.8, h: 3.9, head: 'round', pediment: false, keystone: true };
      return undefined;
    },
  });

  /* ------------------------------------------------------------------ the court: plainer fronts */
  const courtStoreys = [
    { h: G1 - PL, mat: m.rustic, window: { ...win0, keystone: false }, belt: { h: 0.35, proj: 0.15, mat: m.grey } },
    { h: F1 - G1, mat: m.wall, window: { ...win1, pediment: false, surround: { type: 'band', w: 0.16 } } },
    { h: F2 - F1, mat: m.wall, window: { ...win2 } },
  ];
  g.facade({
    path: COURT,
    closed: true,
    y: 0,
    bay: 3.8,
    margin: 1.2,
    plinth: { h: PL, proj: 0.12, mat: m.granite },
    storeys: g.far ? courtStoreys : courtStoreys,
    trimMat: m.grey,
    cornice: { h: ENT * 0.8, proj: 0.8, mat: m.grey },
    each: ({ seg, bay, bays, storey }) => {
      // the gate passages from the south and the north
      if (storey === 0 && (seg === 1 || seg === 5) && bay === (bays - 1) / 2) return { door: { w: 3.6, h: 4.6, head: 'round', mat: m.iron } };
      return undefined;
    },
  });

  /* ------------------------------------------------------------------ roof */
  g.mat(m.roof).flood(0.25);
  const courtRoof = COURT;
  deck(g, outer, [courtRoof], TOP - 0.02);
  ringRoof(k, g, { outer: roofRing(g.far ? 2 : 4), courts: [courtRoof], y: TOP, h: ROOF, run: 7.2, mat: m.roof });
  g.flood(1);

  frontispiece(k, g, m);
  northTerrace(k, g, m);
  churchApse(k, g, m);
  spire(k, g, m);
  eastTurret(k, g, m);
  courtMonument(k, g, m);
  return g;
}

/* ---------------------------------------------------------------------------------------------------------- */

/** The south frontispiece: marble block, gate, obelisks, paired Ionic columns, inscription, pediment. */
function frontispiece(k, g, m) {
  const W = FX1 - FX0;
  const fpath = [[FX0, Z1], [FX0, FZ], [FX1, FZ], [FX1, Z1]];
  const bays = 5, bw = W / bays;
  g.flood(1.15);
  g.facade({
    path: fpath,
    y: 0,
    bay: bw,
    segments: { 0: { blank: true }, 1: { bays, margin: 0 }, 2: { blank: true } },
    plinth: { h: PL, proj: 0.2, mat: m.granite },
    storeys: [
      { h: G1 - PL, mat: m.greyRustic, window: { ...{ w: 1.3, h: 2.3, sill: 1.4, head: 'round', keystone: true, bars: [2, 3], lit: 0.25 } } },
      { h: F1 - G1, mat: m.pinkAshlar, window: { w: 1.6, h: 3.6, sill: 1.1, surround: { type: 'architrave', w: 0.2 }, pediment: 'triangle', bars: [2, 4], lit: 0.4 } },
      { h: F2 - F1, mat: m.pinkAshlar, window: { w: 1.5, h: 2.2, sill: 1.5, surround: { type: 'band', w: 0.16 }, bars: [2, 3], lit: 0.3 } },
    ],
    trimMat: m.greyMarble,
    cornice: { h: ENT, proj: 0.9, mat: m.greyMarble },
    each: ({ seg, bay, storey }) => {
      if (seg !== 1) return undefined;
      if (storey === 0 && bay === 2) return { door: { w: 3.8, h: 4.85, head: 'round', mat: m.iron, panels: [2, 4] } };
      if (storey === 0 && (bay === 1 || bay === 3)) return null; // the obelisks stand here
      if (storey === 1 && bay === 2) return { w: 2.2, h: 4.4, sill: 0.6, head: 'round', surround: { type: 'architrave', w: 0.24 }, keystone: true, bars: [3, 5], lit: 0.5 };
      return undefined;
    },
  });
  const xs = (j) => FX0 + j * bw;
  // the ledge the columns stand on (the top of the rusticated ground floor)
  g.mat(m.greyMarble);
  g.box({ w: W + 0.6, h: 0.55, d: 2.7, x: FXC, y: G1 - 0.55, z: FZ + 1.35 });
  if (!g.far) g.box({ w: W + 0.8, h: 0.12, d: 2.85, x: FXC, y: G1 - 0.12, z: FZ + 1.42 });
  // four pairs of Ionic columns in pink marble over two floors
  const colH = F2 - G1, D = 1.45, stand = 1.4;
  for (let j = 1; j <= 4; j++) {
    if (g.far) {
      g.mat(m.pinkMarble);
      g.box({ w: D * 2.4, h: colH, d: D, x: xs(j), y: G1, z: FZ + stand });
      continue;
    }
    for (const s of [-1, 1]) {
      g.column({ order: 'ionic', h: colH, d: D, x: xs(j) + s * D * 0.68, y: G1, z: FZ + stand, mat: m.pinkMarble, capMat: m.capital, baseMat: m.capital });
    }
  }
  // the entablature over the columns, breaking forward of the wall, with the inscription on its frieze
  const ez = FZ + stand + D * 0.42;
  g.mat(m.greyMarble);
  const ent = g.entablature({ w: W + 0.2, x: FXC, y: F2, z: ez, h: ENT, order: 'ionic', depth: ez - FZ + 0.2, dentils: true, proj: 0.85, mat: m.greyMarble, friezeMat: m.pinkMarble });
  if (!g.far) {
    g.text({ text: 'ДОМУ ТВОЕМУ ПОДОБАЕТЪ СВЯТЫНЯ ГОСПОДНЯ ВЪ ДОЛГОТУ ДНЕЙ', h: 0.42, w: W - 3, x: FXC, y: ent.friezeY + (ent.friezeH - 0.42) / 2, z: ez + 0.03, mat: m.gold, font: 'serif', spacing: 0.08 });
  }
  // the pediment with the relief "History recording the glory of Russia"
  g.mat(m.greyMarble);
  const ped = g.pediment({ w: W + 0.2, x: FXC, y: F2 + ENT, z: ez, rise: 3.5, recess: 0.25, depth: ez - Z1 + 1, roofMat: m.metal, tympanumMat: m.pinkMarble });
  if (g.near) {
    g.push().mat(m.statue).at(FXC, F2 + ENT + 0.05, ez - 0.18).scale(1, 1, 0.3);
    // History, seated, writing on a tablet held up by a genius; trophies and reclining figures in the corners
    g.figure({ h: 2.6, female: true, robe: 'long', pose: { base: 'sit', armR: [70, 30, 80], armL: [40, 40, 60] } });
    g.push().at(1.3, 0.6, 0).rotY(-20);
    g.box({ w: 1.2, h: 1.5, d: 0.12 });
    g.pop();
    g.push().at(-2.8, 0, 0).rotY(25);
    g.figure({ h: 2.0, wings: { span: 0.4, raise: 20, sweep: 10 }, robe: 'short', pose: 'victory', holdR: 'wreath' });
    g.pop();
    for (const s of [-1, 1]) {
      g.push().at(s * 6.5, 0, 0);
      g.trophy({ h: 1.4 });
      g.pop();
      g.push().at(s * 10.0, 0, 0).rotZ(s * 72);
      g.figure({ h: 1.6, robe: 'long', pose: 'stand' });
      g.pop();
    }
    g.pop();
  }
  // above the apex: two Glories holding the imperial arms
  g.push().at(FXC, ped.apex - 0.4, ez - 1.0);
  g.mat(m.greyMarble);
  g.box({ w: 3.2, h: 0.8, d: 1.6 });
  g.mat(m.bronze).flood(1.2);
  if (g.far) g.box({ w: 2.4, h: 2.2, d: 0.4, y: 0.8 });
  else {
    g.push().at(0, 0.8, 0.2);
    g.eagle({ h: 1.6, heads: 2, crown: true, spread: 1 });
    g.pop();
    statues(g, () => {
      for (const s of [-1, 1]) {
        g.push().at(s * 1.6, 0.8, 0).rotY(-s * 35);
        g.figure({ h: 2.4, female: true, robe: 'long', wings: { span: 0.5, raise: 35, sweep: 10 }, pose: s < 0 ? { base: 'stand', armL: [110, 30, 20] } : { base: 'stand', armR: [110, 30, 20] } });
        g.pop();
      }
    });
  }
  g.pop();
  g.flood(1);
  // the two obelisks flanking the gate, hung with trophies and Paul's monogram
  for (const j of [1, 3]) {
    const x = xs(j) + bw / 2;
    g.push().at(x, 0, FZ + 1.15);
    const bh = obelisk(g, { h: 13, w: 1.6, baseH: 3.2, baseMat: m.granite, mat: m.obelisk });
    if (!g.far) {
      g.mat(m.bronze).flood(1.1);
      g.mat(m.gold).flood(1.3);
      g.push().at(0, bh + 1.2, 0.82).scale(1.05, 1.05, 0.35);
      g.trophy({ h: 3.0 });
      g.pop();
      g.push().at(0, bh + 5.6, 0.68);
      g.wreath({ r: 0.46, thick: 0.08 });
      g.pop();
      g.text({ text: 'П', h: 0.5, x: 0, y: bh + 5.35, z: 0.72, mat: m.gold, font: 'serif', bold: true });
      g.garland([-0.62, bh + 7.4, 0.7], [0.62, bh + 7.4, 0.7], 0.5, 0.07);
    }
    g.pop();
  }
  g.flood(1);
}

/** The garden front: terrace on paired Tuscan columns, the granite staircase, Hercules and Flora, the attic. */
function northTerrace(k, g, m) {
  const W = NX1 - NX0;
  // the terrace slab and its Tuscan loggia (columns in pink marble)
  const entH = 0.75, colH = T - entH - 0.35;
  g.mat(m.greyMarble);
  g.box({ w: W, h: 0.35, d: NZR - TZ, x: NXC, y: T - 0.35, z: (NZR + TZ) / 2 });
  // the deck between the risalits behind the colonnade line
  g.box({ w: W, h: 0.35, d: Z0 - NZR, x: NXC, y: T - 0.35, z: (Z0 + NZR) / 2, open: 'k' });
  const cz = TZ + 0.7;
  const pairs = [NX0 + 1.0, NX0 + 4.6, NXC - 4.2, NXC + 4.2, NX1 - 4.6, NX1 - 1.0];
  g.mat(m.pinkMarble);
  if (g.far) g.box({ w: W - 0.4, h: T - 0.35, d: NZR - TZ - 0.4, x: NXC, z: (NZR + TZ) / 2 });
  for (const px of g.far ? [] : pairs) {
    for (const s of [-1, 1]) g.column({ order: 'tuscan', h: colH, d: 0.78, x: px + s * 0.55, y: 0, z: cz, mat: m.pinkMarble, capMat: m.greyMarble, baseMat: m.greyMarble });
  }
  // the returns towards the risalits
  for (const x of g.far ? [] : [NX0 + 1.0, NX1 - 1.0]) g.column({ order: 'tuscan', h: colH, d: 0.78, x, y: 0, z: NZR - 0.9, mat: m.pinkMarble, capMat: m.greyMarble, baseMat: m.greyMarble });
  g.mat(m.greyMarble);
  g.entablature({ path: [[NX0, NZR], [NX0, TZ], [NX1, TZ], [NX1, NZR]], y: colH, h: entH, order: 'tuscan', depth: 0.9, proj: 0.25 });
  // balustrade round the terrace, open where the staircase arrives
  const sx0 = NXC - STAIR.w / 2, sx1 = NXC + STAIR.w / 2;
  g.mat(m.greyMarble);
  g.balustrade({ path: [[NX0 + 0.15, NZR], [NX0 + 0.15, TZ + 0.15], [sx0, TZ + 0.15]], y: T, h: 1.05, pedestals: 3.2 });
  g.balustrade({ path: [[sx1, TZ + 0.15], [NX1 - 0.15, TZ + 0.15], [NX1 - 0.15, NZR]], y: T, h: 1.05, pedestals: 3.2 });
  // the granite staircase down to the garden, with cheek walls and pedestals for the statues
  const z0 = TZ - STAIR.n * STAIR.run;
  g.mat(m.steps).flood(0.8);
  flight(g, { x: NXC, z0, dir: 1, y: 0, w: STAIR.w, n: STAIR.n, rise: STAIR.rise, run: STAIR.run, cheek: 1.1, cheekH: 0.9, cheekMat: m.granite, mat: m.steps });
  // the space under the flight is solid
  g.flood(1);
  for (const s of [-1, 1]) {
    const x = NXC + s * (STAIR.w / 2 + 0.55);
    g.push().at(x, 0, z0 - 0.4);
    pedestal(g, { w: 2.0, h: 2.6, mat: m.granite });
    g.mat(m.bronze).flood(1.2);
    g.push().at(0, 2.6, 0).rotY(s * 15);
    if (!g.near) g.withLod('far', () => g.figure({ h: 3.1, robe: s < 0 ? 'none' : 'long' }));
    else if (s < 0) {
      // the Farnese Hercules: a heavy nude leaning on his club, weight on the right leg
      g.figure({ h: 3.1, robe: 'none', pose: { base: 'contrapposto', armL: [30, 30, 80], armR: [10, 25, 40], bow: 12 }, holdL: { type: 'staff', h: 0.7 } });
    } else {
      // the Farnese Flora: a draped woman stepping forward, holding her robe
      g.figure({ h: 3.0, female: true, robe: 'long', pose: { base: 'stride', armR: [30, 40, 60], armL: [20, 20, 50] }, holdR: 'branch' });
    }
    g.pop();
    g.pop();
  }
  // the tall attic over the middle of the garden front, with a relief and four statues
  const az = Z0 + 0.1;
  g.mat(m.wall);
  g.box({ w: W, h: 3.6, d: 3.2, x: NXC, y: TOP, z: az - 1.6, open: 'b' });
  g.mat(m.grey);
  g.box({ w: W + 0.5, h: 0.45, d: 3.6, x: NXC, y: TOP + 3.6, z: az - 1.6 });
  g.box({ w: W + 0.3, h: 0.35, d: 3.5, x: NXC, y: TOP, z: az - 1.6 });
  g.mat(m.statue);
  if (!g.far) g.relief({ w: 11, h: 2.2, x: NXC, y: TOP + 0.75, z: az + 0.01, seed: 7, frame: 0.18 });
  statues(g, () => {
    g.mat(m.statue);
    for (const x of [NX0 + 1.2, NX0 + 6.2, NX1 - 6.2, NX1 - 1.2]) {
      g.push().at(x, TOP + 4.05, az - 0.8);
      g.figure({ h: 2.5, female: x > NXC, robe: 'long', pose: x < NXC ? 'contrapposto' : 'blessing', holdR: x < NXC ? 'spear' : 'wreath' });
      g.pop();
    }
  });
}

/** The church front: the apse with half-columns, Faith and Hope, medallions, the attic with Peter and Paul. */
function churchApse(k, g, m) {
  const n = 6;
  // engaged Corinthian columns at the joints of the facets, over the two upper floors
  const R = AP.r + 0.5;
  g.mat(m.grey);
  for (let i = 0; i <= (g.far ? -1 : n); i++) {
    const a = 180 + (180 * i) / n;
    const x = AP.x + R * Math.sin((a * Math.PI) / 180), z = AP.z + R * Math.cos((a * Math.PI) / 180);
    g.column({ order: 'corinthian', h: F2 - G1, d: 0.9, x, y: G1, z, capMat: m.grey });
  }
  // four round marble medallions of the evangelists between the two upper floors
  if (!g.far) {
    for (let i = 1; i <= 4; i++) {
      const a = 180 + (180 * (i + 0.5)) / (n + 1);
      g.push().at(AP.x + (AP.r + 0.05) * Math.sin((a * Math.PI) / 180), F1 + 0.3, AP.z + (AP.r + 0.05) * Math.cos((a * Math.PI) / 180)).rotY(a);
      g.mat(m.capital);
      g.cyl({ r: 0.62, h: 0.12, y: 0, segments: g.seg(16, 8) });
      g.pop();
    }
  }
  // Faith and Hope in shallow arched niches on the neck walls of the apse, standing on consoles
  for (const s of [-1, 1]) {
    const z = AP.z + s * AP.r;
    g.push().at((X0 + AP.x) / 2, G1, z).rotY(s > 0 ? 0 : 180);
    g.mat(m.grey);
    if (!g.far) {
      const pts = [[-1.0, 0.4]];
      for (let i = 0; i <= 8; i++) {
        const t = Math.PI - (i / 8) * Math.PI;
        pts.push([Math.cos(t) * 1.0, 4.2 + Math.sin(t) * 1.0]);
      }
      pts.push([1.0, 0.4]);
      g.sweepV({ path: pts, profile: [[0, 0], [0.12, 0], [0.12, 0.2], [0, 0.2]], z: 0, caps: true });
    }
    g.box({ w: 1.3, h: 0.35, d: 0.6, y: 0.45, z: 0.3 });
    g.mat(m.statue);
    g.push().at(0, 0.8, 0.32);
    if (!g.far) g.figure({ h: 2.5, female: true, robe: 'long', pose: s < 0 ? 'blessing' : 'orant', holdL: s < 0 ? 'cross' : undefined });
    g.pop();
    g.pop();
  }
  // the attic round the apse and its half-dome roof; Peter and Paul stand on it
  g.mat(m.wall);
  const atticH = 2.0;
  const apath = [[X0, AP.z - AP.r], ...k.arcPath({ r: AP.r, n: 12, from: 180, to: 360, x: AP.x, z: AP.z }), [X0, AP.z + AP.r]];
  g.sweep({ path: apath, y: TOP, profile: [[0, 0], [0, atticH], [-0.6, atticH], [-0.6, 0]], caps: true });
  g.mat(m.grey);
  g.sweep({ path: apath, y: TOP + atticH, profile: [[-0.7, 0], [0.25, 0], [0.25, 0.3], [-0.7, 0.3]], caps: true });
  g.mat(m.metal).flood(0.3);
  g.lathe({ profile: [[AP.r - 0.5, TOP], [AP.r * 0.6, TOP + 2.0], [0.01, TOP + 2.8]], x: AP.x, z: AP.z, sweep: 180, start: 180, segments: g.seg(16, 8, 5) });
  g.flood(1);
  statues(g, () => {
    g.mat(m.statue);
    for (const a of [225, 315]) {
      const x = AP.x + AP.r * 0.8 * Math.sin((a * Math.PI) / 180), z = AP.z + AP.r * 0.8 * Math.cos((a * Math.PI) / 180);
      g.push().at(x, TOP + atticH + 0.3, z).rotY(a);
      g.figure({ h: 2.6, robe: 'long', cloak: true, pose: a < 270 ? 'blessing' : 'contrapposto', holdL: a < 270 ? { type: 'staff', h: 0.55 } : undefined, holdR: a < 270 ? undefined : 'sword' });
      g.pop();
    }
  });
}

/** The church dome and the thin gilded spire, 64 m. */
function spire(k, g, m) {
  g.push().at(SP.x, 0, SP.z);
  // the base on the roof ridge and an octagonal drum
  g.mat(m.wall);
  g.box({ w: 8.4, h: ROOF + 0.4, d: 8.4, y: TOP });
  g.mat(m.grey);
  g.box({ w: 8.8, h: 0.4, d: 8.8, y: TOP + ROOF + 0.4 });
  const d = g.drum({ r: 3.6, h: 3.4, n: 8, y: TOP + ROOF + 0.8, mat: m.wall, trimMat: m.grey, window: { w: 0.9, h: 1.7, sill: 0.8, head: 'round', bars: [1, 2], lit: 0.3 }, pilasters: { order: 'tuscan', w: 0.45 }, cornice: { h: 0.4, proj: 0.3 } });
  g.mat(m.metal).flood(0.6);
  const dm = g.dome({ type: 'hemisphere', r: 3.75, h: 3.0, y: d.top, top: 0.8 });
  g.mat(m.grey).flood(1);
  if (g.far) g.cyl({ r: 0.85, h: 2.2, y: dm.top - 0.1, segments: 4 });
  else g.lantern({ r: 0.85, h: 1.6, n: 6, y: dm.top - 0.1, mat: m.wall, domeMat: m.gold, finial: false });
  g.mat(m.gold).flood(2);
  const base = dm.top + 2.4;
  g.spire({ r: 0.95, h: 64 - base - 3.0, y: base, sides: 8, ball: 0.38, bands: [0.12, 0.45], finial: 'cross', finialH: 2.3, mat: m.gold, finialMat: m.gold });
  g.flood(1);
  g.pop();
}

/** The round bay on the Fontanka side: a low turret with a flagpole and the imperial standard. */
function eastTurret(k, g, m) {
  g.push().at(X1 + 0.6, TOP, BUMP.z);
  g.mat(m.wall);
  g.cyl({ r: 4.4, h: 2.8, segments: g.seg(24, 12, 6) });
  g.mat(m.grey);
  if (!g.far) g.lathe({ profile: [[4.4, 2.8], [4.75, 3.05], [4.75, 3.35], [4.3, 3.4]], segments: g.seg(24, 12, 6) });
  g.mat(m.metal).flood(0.4);
  g.dome({ type: 'hemisphere', r: 4.3, h: 1.6, y: g.far ? 2.8 : 3.4, top: 0.3, rings: g.far ? 2 : undefined, segments: g.far ? 6 : undefined });
  g.mat(m.iron).flood(0.5);
  g.cyl({ r: 0.09, r2: 0.05, h: 9.5, y: 4.8, segments: 6 });
  g.mat(m.gold);
  g.ball({ r: 0.16, y: 14.4, segments: 6, rings: 4 });
  // the standard: a yellow flag with the black eagle, hanging a little in the wind
  g.mat(k.mat(k.KIND.flat, '#E3B92F')).flood(0.3);
  g.push().at(0, 11.4, 0);
  g.quad([0.08, 0, 0], [3.4, 0.15, 0.35], [3.4, 2.35, 0.35], [0.08, 2.2, 0]);
  g.quad([3.4, 0.15, 0.35], [0.08, 0, 0], [0.08, 2.2, 0], [3.4, 2.35, 0.35]);
  g.pop();
  g.flood(1);
  g.pop();
}

/** The court: the monument to Paul I (2003) on its pedestal. */
function courtMonument(k, g, m) {
  if (g.far) return;
  g.push().at(-1.6, 0, -16.5);
  pedestal(g, { w: 1.5, h: 2.4, mat: k.M.graniteRed });
  g.mat(m.bronze).flood(1.1);
  g.push().at(0, 2.4, 0).rotY(180);
  g.figure({ h: 2.3, robe: 'short', cloak: true, pose: { base: 'stand', armR: [20, 30, 50] } });
  g.pop();
  g.pop();
}

export function collision(c, env) {
  c.osm();
  // the terrace, its loggia columns and the staircase down to the garden
  c.floor([[NX0, TZ], [NX1, TZ], [NX1, NZR], [NX0, NZR]], T);
  const z0 = TZ - STAIR.n * STAIR.run;
  c.ramp([NXC - STAIR.w / 2, 0, z0], [NXC + STAIR.w / 2, 0, z0], [NXC + STAIR.w / 2, T, TZ], [NXC - STAIR.w / 2, T, TZ]);
  for (const s of [-1, 1]) {
    const x = NXC + s * (STAIR.w / 2 + 0.55);
    c.wall(s < 0 ? [x - 0.55, TZ] : [x + 0.55, z0], s < 0 ? [x - 0.55, z0] : [x + 0.55, TZ], 0, T + 0.9);
    c.box({ x, z: z0 - 0.4, w: 2.2, d: 2.2, y0: 0, y1: 2.6 });
  }
  for (const x of [NX0 + 1.0, NX0 + 4.6, NX1 - 4.6, NX1 - 1.0]) c.cylinder({ x, z: TZ + 0.7, r: 1.0, n: 8, y0: 0, y1: T - 0.4 });
  // the obelisks in front of the gate
  const bw = (FX1 - FX0) / 5;
  for (const j of [1, 3]) c.box({ x: FX0 + j * bw + bw / 2, z: FZ + 1.15, w: 2.5, d: 2.5, y0: 0, y1: 13 });
  c.box({ x: -1.6, z: -16.5, w: 1.7, d: 1.7, y0: 0, y1: 2.4 });
}
