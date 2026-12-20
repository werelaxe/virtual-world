/**
 * Петропавловский собор (1712–1733, Domenico Trezzini; Petrine Baroque). Dossier: docs/style/landmarks.md §3.10;
 * night: life.md §10.2 (the spire a gold needle, walls 2 700 K).
 *
 * Local frame: origin on the long axis of the hall at the middle of the OSM plot of relation 2594681; +z = the
 * west front with the bell tower and the porch (azimuth 244°), −z = the altar end (64°), +x = the south side
 * towards the Neva (154°), −x = the north side (334°).
 *
 * Plan, fitted to the outline (±0.3 m): hall walls x = ±14.45 (plinth to ±14.6), west front z = 29.7, east wall
 * z = −25.4; the low altar annex x = ±10.5 to z = −33.3; the south porch x 14.45..19.8, z −5.5..−14.5; the west
 * porch x = ±4 to z = 33.9. The bell tower stands on the axis at z = 22.45 (the OSM parts of the tiers and the
 * spire are centred there); tier 1 is as wide as the hall and 14.5 m deep (z 15.2..29.7).
 *
 * Heights (totals sourced, levels the dossier's estimates): hall cornice 16, roof ridge 21.5; tower tier 1 to 17,
 * tier 2 (13.6 m square, big volutes) to 31, tier 3 (10.8 m, small volutes) to 44, the gilded eight-sided roof with
 * four clock dormers to 52, the gilded drum to 62, the crown and turret to 70, the needle (40 m, sourced) to 110,
 * the ball, the cross (6.5 m) and the flying angel (3.2 m) to 122.5 (sourced). The east drum over the altar with
 * its little dome and gilded lantern to 40 (OSM parts).
 */
import { volute, cherub, flyingAngel } from '../../../world/landmark/ext/neva-north/baroque.js';

export const meta = {
  id: 'peter-paul',
  name: 'Петропавловский собор',
  replaces: [-2594681],
  at: { e: 37.93, n: 1244.5 },
  facing: 244,
  ground: 'curb',
  radius: 50,
  height: 122.5,
  // life.md §10.2: walls washed 2 700 K; the spire (weight 2 below) the gold needle seen from every embankment
  flood: { color: '#FFD9A0', strength: 1.0 },
  studio: { detail: [0, 112, 22.45, 16, 30, 4] },
};

/* ------------------------------------------------------------------------------------------ plan */
const HX = 14.45; // hall walls
const ZW = 29.7; // west front
const ZT = 15.2; // back of tower tier 1 = west end of the hall
const ZE = -25.4; // east wall
const ZA = -33.3; // end of the altar annex
const AX = 10.5; // half width of the annex
const TZ = 22.45; // tower axis
const T2 = 6.8; // half side of tier 2
const T3 = 5.4; // half side of tier 3
const PLINTH = 0.6;
const CORNICE = 16; // top of the hall entablature
const RIDGE = 21.5;

function materials(k) {
  const M = k.M;
  return {
    wall: M.plaster('#ECD98F'),
    trim: M.trim,
    plinth: k.mat(k.KIND.stone, '#B8AD98'),
    roof: M.roof('#9FA8B4'),
    gold: M.gold,
    // The gilded copper of the tower. Pure gilding (metal 1) on near-vertical faces mirrors only the pale sky at
    // the horizon and reads olive (studio, December 2026); a burnished gold with some diffuse keeps the needle
    // the bright gold line of "must get right" 1, the same answer as the Admiralty spire.
    gilt: k.mat(k.KIND.bronze, '#F0C454', { flood: 1.6 }),
    goldSeams: k.mat(k.KIND.bronze, '#ECC052', { pattern: k.PATTERN.seams, param: 45, flood: 1.6 }),
    needle: k.mat(k.KIND.bronze, '#F2C658', { pattern: k.PATTERN.ribs, param: 8, flood: 1.6 }),
    dark: M.flat('#24221E'),
    steps: k.mat(k.KIND.stone, '#9C918A'),
    door: M.wood('#4A3426'),
    fresco: (hex) => k.mat(k.KIND.glazed, hex),
  };
}

/** Lower and upper rows of windows of the hall: round-headed, white band, keystone. */
function windowsSpec() {
  return {
    lower: { w: 2.0, h: 6.0, sill: 2.2, head: 'round', keystone: true, surround: { type: 'band', w: 0.28, proj: 0.08 }, bars: [3, 6], lit: 0.25 },
    upper: { w: 1.7, h: 2.7, sill: 0.9, head: 'round', keystone: true, surround: { type: 'band', w: 0.24, proj: 0.07 }, bars: [2, 3], lit: 0.25 },
  };
}

/** The hall: long sides and the east wall with pilasters, two rows of windows, a full entablature. */
function hall(g, k, Q) {
  const W = windowsSpec();
  g.mat(Q.wall);
  const path = [[HX, ZT], [HX, ZE], [-HX, ZE], [-HX, ZT]];
  // runs: 0 south (40.6 m, 8 bays), 1 east (28.9 m, 5 bays), 2 north (8 bays)
  const f = g.facade({
    path,
    y: 0,
    plinth: { h: PLINTH, proj: 0.15, mat: Q.plinth },
    storeys: [
      { h: 9.2, mat: Q.wall, window: W.lower },
      { h: 4.6, mat: Q.wall, window: W.upper },
    ],
    segments: { 0: { bays: 8, margin: 0 }, 1: { bays: 5, margin: 0.6 }, 2: { bays: 8, margin: 0 } },
    trimMat: Q.trim,
    order: !g.near ? undefined : { order: 'tuscan', from: 0, to: 1, type: 'pilaster', d: 0.85, pair: true, gap: 0.62, where: (j, n, seg) => !(seg === 0 && j === 5) },
    cornice: { h: 1.6, proj: 0.85, entablature: true, order: 'tuscan' },
    // the south porch covers bays 4 and 5 of the south side below; the annex the middle of the east wall
    each: ({ seg, bay, storey }) => {
      if (seg === 0 && storey === 0 && (bay === 4 || bay === 5)) return null;
      if (seg === 1 && storey === 0 && bay >= 1 && bay <= 3) return null;
      return undefined;
    },
  });
  // cherub heads on the keystones of the lower windows
  if (g.near) {
    const head = g.part((p) => {
      p.mat(Q.trim);
      cherub(p, { s: 0.42 });
    });
    for (const s of f.segments) {
      s.frame(() => {
        s.centres.forEach((cx, i) => {
          if (s.index === 0 && (i === 4 || i === 5)) return;
          if (s.index === 1 && i >= 1 && i <= 3) return;
          g.put(head, cx, PLINTH + 2.2 + 6.0 + 0.32, 0.22);
        });
      });
    }
  }
  return f;
}

/** The hall roof: hipped towards the east behind the gable, against tier 2 of the tower in the west. */
function hallRoof(g, Q) {
  g.mat(Q.roof).flood(0.3);
  // from tier 2 of the tower (z 15.65) to just behind the face of the east gable (z −24.6)
  const z0 = ZT + 0.45, z1 = ZE + 0.8;
  const len = z0 - z1;
  const zc = (z0 + z1) / 2;
  g.push().at(0, CORNICE, zc).rotY(90);
  // a broken roof: a steep lower slope and a gentle upper one
  g.wedge({ w: len, h: 2.6, d: 2 * HX + 0.9, apex: 0.5, hip: 0, open: 'b' });
  g.pop();
  g.push().at(0, CORNICE + 2.6, zc).rotY(90);
  g.wedge({ w: len, h: RIDGE - CORNICE - 2.6, d: 2 * HX * 0.62, apex: 0.5, hip: 0, open: 'b' });
  g.pop();
  // the lower slope's top deck
  g.box({ w: 2 * HX * 0.62 + 0.02, h: 0.02, d: len, y: CORNICE + 2.58, z: zc });
  g.flood(1);
}

/**
 * The Baroque gable over the east wall: a central field between pilasters carrying a segmental pediment, flanked
 * by two scroll consoles that come down to the corners, and the painted panel of Christ with Peter and Paul.
 */
function eastGable(g, k, Q) {
  g.push().rotY(180).at(0, CORNICE, -ZE);
  const cw = 4.9, fh = 6.2;
  g.mat(Q.wall);
  g.box({ w: 2 * cw, h: fh, d: 1.4, y: 0, z: -0.65 });
  for (const m of [1, -1]) {
    g.push();
    if (m < 0) g.mirrorX();
    g.at(cw, 0, -0.6);
    volute(g, { w: HX - cw - 0.2, h: 5.2, z0: -0.6, z1: 0.6, mat: Q.wall, rollMat: Q.trim });
    g.pop();
  }
  g.mat(Q.trim);
  g.entablature({ w: 2 * cw + 0.3, y: fh - 0.8, h: 0.8, z: 0.05, order: 'tuscan', proj: 0.4 });
  g.pediment({ w: 2 * cw + 0.3, rise: 1.9, y: fh, z: 0.05, type: 'segment', depth: 1.4, roofMat: Q.roof, tympanumMat: Q.wall });
  if (!g.far) {
    for (const x of [-cw + 0.45, cw - 0.45]) g.pilaster({ order: 'tuscan', h: fh - 0.8, w: 0.75, x, y: 0, z: 0.05 });
    // the painted panel: a white frame round a blue ground with three figures
    g.mat(Q.trim);
    g.box({ w: 6.0, h: 4.6, d: 0.16, y: 0.35, z: 0.12 });
    g.mat(Q.fresco('#5F7E9C'));
    g.box({ w: 5.4, h: 4.0, d: 0.06, y: 0.65, z: 0.22 });
    if (g.near) {
      const figs = [
        [-1.75, '#7E3A2E', { pose: 'blessing', holdL: 'staff' }], // Peter
        [0, '#A7343A', { pose: 'blessing' }], // Christ
        [1.75, '#3E5C86', { pose: 'contrapposto', holdR: 'sword' }], // Paul with the sword
      ];
      for (const [x, hex, pose] of figs) {
        g.mat(Q.fresco(hex));
        g.push().at(x, 0.85, 0.25).scale(1, 1, 0.12);
        g.figure({ h: x === 0 ? 3.3 : 3.0, robe: 'long', cloak: true, halo: true, ...pose });
        g.pop();
      }
    }
    // a gilded cross on the pediment
    g.mat(Q.gilt).flood(1.4);
    g.push().at(0, fh + 1.9, -0.2);
    g.cross({ h: 1.6, type: 'latin', ball: 0.1 });
    g.pop();
    g.flood(1);
  }
  g.pop();
}

/** The low altar annex at the east end. */
function annex(g, k, Q) {
  g.mat(Q.wall);
  const path = [[AX, ZE], [AX, ZA], [-AX, ZA], [-AX, ZE]];
  g.facade({
    path,
    y: 0,
    plinth: { h: PLINTH, proj: 0.15, mat: Q.plinth },
    storeys: [{ h: 6.0, mat: Q.wall, window: { w: 1.6, h: 3.0, sill: 1.6, head: 'round', keystone: true, surround: 'band', lit: 0.2 } }],
    segments: { 0: { bays: 1, margin: 1.5 }, 1: { bays: 3, margin: 1.2 }, 2: { bays: 1, margin: 1.5 } },
    trimMat: Q.trim,
    order: { order: 'tuscan', from: 0, to: 0, type: 'pilaster', d: 0.7, where: (j, n) => j === 0 || j === n },
    cornice: { h: 0.9, proj: 0.5, entablature: true },
  });
  g.mat(Q.roof).flood(0.3);
  g.push().at(0, PLINTH + 6.9, (ZE + ZA) / 2 - 0.2).rotY(90);
  g.wedge({ w: ZE - ZA + 0.8, h: 2.0, d: 2 * AX + 0.9, apex: 0.5, hip: 3.5, open: 'b' });
  g.pop();
  g.flood(1);
}

/** The south porch (towards the Neva): pilasters, a door, a segmental pediment. */
function southPorch(g, k, Q) {
  g.push().rotY(90).at(10, 0, HX); // frame: +z = south (+x), x along the wall (towards −z of the model)
  const w = 9, d = 5.35, h = 10.5;
  g.mat(Q.wall);
  g.box({ w, h, d, y: 0, z: d / 2, open: 'k' });
  g.mat(Q.plinth);
  g.box({ w: w + 0.3, h: PLINTH, d: d + 0.15, z: d / 2, open: 'kb' });
  g.mat(Q.trim);
  if (!g.far) for (const x of [-3.9, -2.9, 2.9, 3.9]) g.pilaster({ order: 'tuscan', h: h - 1.2, w: 0.8, x, y: 0, z: d });
  g.entablature({ w: w + 0.2, y: h - 1.2, h: 1.2, z: d, order: 'tuscan', proj: 0.55 });
  g.pediment({ w: w + 0.2, rise: 1.6, y: h, z: d, type: 'segment', depth: 0, tympanumMat: Q.wall });
  g.door({ w: 2.4, h: 4.6, head: 'round', x: 0, y: 0.25, z: d, surround: { type: 'architrave', w: 0.35 }, keystone: true, mat: Q.door, panels: [1, 3] });
  if (!g.far) g.window({ w: 1.6, h: 1.4, head: 'round', x: 0, y: 6.4, z: d, surround: 'band', lit: 0.2 });
  // granite steps
  g.mat(Q.steps);
  g.box({ w: 4.4, h: 0.25, d: 1.0, y: 0, z: d + 0.5, open: 'b' });
  g.mat(Q.roof).flood(0.3);
  g.box({ w: w - 0.2, h: 0.5, d: d - 0.3, y: h, z: (d - 0.3) / 2, open: 'b' });
  g.flood(1);
  g.pop();
}

/** The west porch of four columns before the door of the tower. */
function westPorch(g, k, Q) {
  g.push().at(0, 0, ZW);
  g.mat(Q.steps);
  const st = g.stylobate({ w: 9.6, d: 4.6, n: 3, rise: 0.2, run: 0.35, z: 2.3, sides: 'flr' });
  g.mat(Q.trim);
  const colH = 7.0;
  for (const x of [-3.3, -1.15, 1.15, 3.3]) {
    if (g.far) g.box({ w: 0.7, h: colH, d: 0.7, x, y: st.y, z: 3.5 });
    else g.column({ order: 'tuscan', h: colH, d: 0.72, x, y: st.y, z: 3.5 });
  }
  g.entablature({ path: [[-3.9, 0], [-3.9, 4.0], [3.9, 4.0], [3.9, 0]], y: st.y + colH, h: 1.0, order: 'tuscan', proj: 0.45, depth: 0.9 });
  g.pediment({ w: 8.2, rise: 1.5, y: st.y + colH + 1.0, z: 4.0, depth: 4.0, roofMat: Q.roof, tympanumMat: Q.wall });
  // ceiling
  g.mat(Q.wall);
  g.box({ w: 7.8, h: 0.2, d: 4.0, y: st.y + colH + 0.5, z: 2.0, open: 'b' });
  g.pop();
}

/** Tier 1 of the tower: the west front and the short returns, as tall as the hall plus an attic to 17 m. */
function towerTier1(g, k, Q) {
  const W = windowsSpec();
  g.mat(Q.wall);
  const path = [[-HX, ZT], [-HX, ZW], [HX, ZW], [HX, ZT]];
  const f = g.facade({
    path,
    y: 0,
    plinth: { h: PLINTH, proj: 0.15, mat: Q.plinth },
    storeys: [
      { h: 9.2, mat: Q.wall, window: W.lower },
      { h: 4.6, mat: Q.wall, window: W.upper },
    ],
    segments: { 0: { bays: 3, margin: 0 }, 1: { bays: 5, margin: 0.4 }, 2: { bays: 3, margin: 0 } },
    trimMat: Q.trim,
    order: !g.near ? undefined : { order: 'tuscan', from: 0, to: 1, type: 'pilaster', d: 0.85, pair: true, gap: 0.62 },
    cornice: { h: 1.6, proj: 0.85, entablature: true, order: 'tuscan' },
    parapet: { type: 'solid', h: 1.0, thick: 0.5 },
    each: ({ seg, bay, storey }) => {
      if (seg === 1 && bay === 2 && storey === 0) return { door: { w: 3.0, h: 6.4, head: 'round', surround: { type: 'architrave', w: 0.4 }, keystone: true, mat: Q.door, panels: [1, 4], transom: 1.4 } };
      if (seg === 1 && bay === 2 && storey === 1) return { w: 1.5, h: 1.5, sill: 1.4, head: 'round', surround: 'band', lit: 0.2 };
      return undefined;
    },
  });
  if (g.near) {
    const head = g.part((p) => {
      p.mat(Q.trim);
      cherub(p, { s: 0.42 });
    });
    for (const s of f.segments) s.frame(() => s.centres.forEach((cx, i) => (s.index === 1 && i === 2 ? null : g.put(head, cx, PLINTH + 2.2 + 6.0 + 0.32, 0.22))));
  }
  // roof of the shoulders (flat, behind the attic) and the floor of tier 2
  g.mat(Q.roof).flood(0.3);
  g.box({ w: 2 * HX, h: 0.3, d: ZW - ZT, y: 16.7, z: (ZW + ZT) / 2, open: 'b' });
  g.flood(1);
}

/** A square tier of the tower: walls with an arched belfry opening per side, paired pilasters, entablature. */
function tier(g, k, Q, { half, y, h, open, entH }) {
  g.push().at(0, 0, TZ);
  g.mat(Q.wall);
  const path = k.rectPath(2 * half, 2 * half);
  const f = g.facade({
    path,
    closed: true,
    y,
    storeys: [{ h: h - entH, mat: Q.wall, window: { ...open, lit: 0.1, bars: [2, 4] } }],
    segments: { 0: { bays: 1, margin: half - 0.01 }, 1: { bays: 1, margin: half - 0.01 }, 2: { bays: 1, margin: half - 0.01 }, 3: { bays: 1, margin: half - 0.01 } },
    trimMat: Q.trim,
    cornice: { h: entH, proj: entH * 0.55, entablature: true, order: 'tuscan' },
  });
  // the pilasters, paired at every corner
  g.mat(Q.trim);
  for (let s = 0; s < 4 && g.near; s++) {
    g.push().rotY(s * 90).at(0, 0, half);
    for (const x of [-half + 0.55, -half + 1.75, half - 1.75, half - 0.55]) g.pilaster({ order: 'tuscan', h: h - entH, w: 0.8, x, y, z: 0 });
    g.pop();
  }
  g.pop();
  return f;
}

/** The volutes joining a tier to the wider one below, front and back, on both sides. */
function volutes(g, Q, { inner, outer, y, h, thick }) {
  for (const zf of [TZ + inner, TZ - inner + thick]) {
    for (const m of [1, -1]) {
      g.push().at(0, y, zf - thick / 2);
      if (m < 0) g.mirrorX();
      g.at(inner, 0, 0);
      volute(g, { w: outer - inner, h, z0: -thick / 2, z1: thick / 2, curve: 'concave', mat: Q.wall, rollMat: Q.trim });
      g.pop();
    }
  }
  // the sloping metal roof between the front and back volutes
  g.mat(Q.roof).flood(0.3);
  for (const m of [1, -1]) {
    g.push().at(m * (inner + (outer - inner) / 2), y, TZ).rotY(m > 0 ? -90 : 90);
    g.wedge({ w: 2 * inner - 2 * thick + 0.1, h: h * 0.62, d: outer - inner, apex: 0, open: 'b' });
    g.pop();
  }
  g.flood(1);
}

/** Parts 6 to 10 of the tower: gilded roof with the clocks, drum, crown, turret, needle, ball, cross, angel. */
function gildedTop(g, k, Q) {
  g.push().at(0, 0, TZ);
  // a white plinth on tier 3 and the urn-like corners
  g.mat(Q.trim);
  g.box({ w: 2 * T3 - 0.2, h: 0.6, d: 2 * T3 - 0.2, y: 44 });
  // 6: the gilded eight-sided roof (44.6..52) with four clock dormers
  g.mat(Q.goldSeams).flood(1.6);
  g.lathe({
    profile: [[5.0, 44.6], [5.0, 44.95], [4.75, 45.4], [4.25, 46.6], [3.65, 48.0], [3.1, 49.4], [2.75, 50.6], [2.6, 51.6], [2.6, 52.0]],
    sides: 8,
    crease: 25,
  });
  for (let s = 0; s < 4; s++) {
    g.push().rotY(s * 90).at(0, 0, 4.2);
    // dormer: a heavy white frame round the clock face, a little gilded hood
    g.mat(Q.trim).flood(1);
    g.box({ w: 2.7, h: 2.7, d: 1.6, y: 45.6, z: -0.55 });
    if (!g.far) {
      g.push().at(0, 46.95, 0.25).rotX(90);
      g.torus({ R: 1.12, r: 0.2, y: 0, segments: g.seg(28, 14, 8), tube: g.seg(6, 4, 3) });
      g.pop();
    }
    g.mat(Q.goldSeams).flood(1.6);
    g.push().at(0, 48.3, -0.55);
    g.wedge({ w: 2.9, h: 0.9, d: 1.8, apex: 0.5, open: 'b' });
    g.pop();
    if (!g.far) g.clock({ r: 0.95, x: 0, y: 46.95, z: 0.27, numerals: 'roman', face: '#F2EEDF', ink: '#1C1C1C', rimMat: Q.gold });
    g.pop();
  }
  // 7: the drum (52..62), octagonal, with tall narrow openings
  g.mat(Q.goldSeams).flood(1.6);
  g.cyl({ r: 2.55, h: 0.5, y: 52, sides: 8 });
  g.cyl({ r: 2.3, h: 9.0, y: 52.5, sides: 8, caps: false });
  if (!g.far) {
    g.mat(Q.dark).flood(0);
    for (let i = 0; i < 8; i++) {
      g.push().rotY(i * 45).at(0, 0, 2.3 * Math.cos(Math.PI / 8) + 0.01);
      g.box({ w: 0.42, h: 5.2, d: 0.04, y: 54.4 });
      g.pop();
    }
    g.mat(Q.goldSeams).flood(1.6);
    for (let i = 0; i < 8; i++) {
      g.push().rotY(i * 45 + 22.5);
      g.box({ w: 0.3, h: 9.0, d: 0.3, y: 52.5, z: 2.22 });
      g.pop();
    }
  }
  g.cyl({ r: 2.6, h: 0.5, y: 61.5, sides: 8 });
  // 8: the crown (62..67.4) and the thin turret (to 70)
  g.lathe({
    profile: [[2.4, 62], [2.75, 62.9], [2.6, 63.8], [2.05, 64.8], [1.55, 65.8], [1.3, 66.6], [1.45, 67.0], [1.45, 67.4]],
    sides: 8,
    crease: 30,
  });
  if (!g.far) {
    // the points of the crown
    for (let i = 0; i < 8; i++) {
      g.push().rotY(i * 45);
      g.lathe({ profile: [[0.22, 0], [0.12, 0.5], [0, 0.75]], segments: 6, x: 0, z: 2.62, y: 63.0 });
      g.pop();
    }
  }
  g.cyl({ r: 1.25, h: 2.2, y: 67.4, sides: 8, caps: false });
  if (!g.far) {
    g.mat(Q.dark).flood(0);
    for (let i = 0; i < 8; i++) {
      g.push().rotY(i * 45).at(0, 0, 1.25 * Math.cos(Math.PI / 8) + 0.01);
      g.box({ w: 0.28, h: 1.3, d: 0.03, y: 67.8 });
      g.pop();
    }
  }
  g.mat(Q.goldSeams).flood(1.6);
  g.cyl({ r: 1.62, h: 0.9, y: 69.6, sides: 8 });
  // 9: the needle, 40 m, octagonal, gilded copper, with two bands
  g.mat(Q.needle).flood(2);
  g.lathe({ profile: [[1.5, 70.5], [1.38, 74.5], [1.1, 82.5], [0.78, 90.5], [0.47, 98.5], [0.24, 105.5], [0.13, 110.5]], segments: g.seg(24, 12, 8), crease: 20 });
  g.mat(Q.goldSeams).flood(2);
  if (!g.far) {
    for (const [y, r] of [[75, 1.44], [90.5, 0.84]]) g.cyl({ r, h: 0.35, y, sides: 8 });
  }
  // 10: the ball, the cross and the flying angel (top 122.5)
  g.mat(Q.gilt).flood(2);
  g.ball({ r: 0.8, y: 111.2, segments: g.seg(16, 10, 6), rings: g.seg(10, 6, 4) });
  g.push().at(0, 112.0, 0);
  flyingAngel(g, { h: 3.2, crossH: 6.5, crossY: 4.0 });
  g.pop();
  g.flood(1);
  g.pop();
}

/** The octagonal drum over the altar with its little dome and gilded lantern (OSM parts: drum to 34, to 40). */
function eastDome(g, k, Q) {
  const z = -14.45;
  g.push().at(0, 0, z);
  g.mat(Q.wall);
  g.cyl({ r: 3.45, h: 29 - 19, y: 19, sides: 8, caps: false });
  if (!g.far) {
    g.mat(Q.trim);
    for (let i = 0; i < 8; i++) {
      g.push().rotY(i * 45 + 22.5);
      g.box({ w: 0.5, h: 9.2, d: 0.3, y: 19.4, z: 3.35 });
      g.pop();
      g.push().rotY(i * 45).at(0, 0, 3.45 * Math.cos(Math.PI / 8));
      g.window({ w: 0.9, h: 2.6, head: 'round', x: 0, y: 23.0, z: 0, reveal: 0.1, surround: 'band', lit: 0.2, bars: [1, 3] });
      g.pop();
    }
  }
  g.mat(Q.trim);
  g.lathe({ profile: [[3.55, 28.6], [3.75, 28.9], [3.85, 29.2], [3.2, 29.3]], sides: 8 });
  // the dome, roof colour, and the lantern, gilded
  g.mat(Q.roof).flood(0.6);
  g.lathe({ profile: [[3.3, 29.3], [3.15, 30.6], [2.6, 32.0], [1.6, 33.3], [0.75, 33.8]], sides: 8 });
  g.mat(Q.gilt).flood(1.6);
  g.cyl({ r: 0.75, h: 1.5, y: 33.6, sides: 8 });
  g.lathe({ profile: [[0.8, 35.1], [1.05, 35.6], [0.9, 36.3], [0.35, 36.9], [0.12, 37.3]], segments: g.seg(14, 8, 6) });
  g.push().at(0, 37.3, 0);
  g.cross({ h: 2.7, type: 'latin', ball: 0.14 });
  g.pop();
  g.flood(1);
  g.pop();
}

export function build(k, env) {
  const g = k.geo(env);
  const Q = materials(k);

  hall(g, k, Q);
  hallRoof(g, Q);
  eastGable(g, k, Q);
  annex(g, k, Q);
  southPorch(g, k, Q);
  towerTier1(g, k, Q);
  westPorch(g, k, Q);

  // tier 2: 17..31, the belfry, joined to tier 1 by the big volutes
  tier(g, k, Q, { half: T2, y: 17, h: 14, entH: 1.3, open: { w: 3.0, h: 7.2, sill: 2.8, head: 'round', keystone: true, surround: { type: 'band', w: 0.35 } } });
  volutes(g, Q, { inner: T2, outer: HX - 0.1, y: 17, h: 8.6, thick: 1.4 });
  // tier 3: 31..44, the second pair of volutes
  tier(g, k, Q, { half: T3, y: 31, h: 13, entH: 1.2, open: { w: 2.4, h: 5.6, sill: 3.0, head: 'round', keystone: true, surround: { type: 'band', w: 0.3 } } });
  volutes(g, Q, { inner: T3, outer: T2 + 0.6, y: 31, h: 4.6, thick: 1.0 });

  gildedTop(g, k, Q);
  eastDome(g, k, Q);
  return g;
}

/** The hall and the tower as solids, the porches with steps one can climb, the west porch columns. */
export function collision(c) {
  c.box({ x: 0, z: (ZW + ZE) / 2, w: 2 * HX + 0.3, d: ZW - ZE, y0: 0, y1: CORNICE });
  c.box({ x: 0, z: (ZE + ZA) / 2, w: 2 * AX, d: ZE - ZA, y0: 0, y1: 8.5 });
  c.box({ x: HX + 2.7, z: -10, w: 5.4, d: 9, y0: 0, y1: 10.5 });
  c.box({ x: 0, z: TZ, w: 2 * T2, d: 2 * T2, y0: CORNICE, y1: 52 });
  c.steps({ x: 0, z: ZW + 2.3, w: 9.6, d: 4.6, n: 3, rise: 0.2, run: 0.35 });
  for (const x of [-3.3, -1.15, 1.15, 3.3]) c.cylinder({ x, z: ZW + 3.5, r: 0.4, n: 8, y0: 0.6, y1: 7.6 });
}
