/**
 * Троице-Измайловский собор, Vasily Stasov, 1828–1835, Empire: the regimental church of the Izmailovsky Guards,
 * whose deep-blue dome with gold stars marks the south-west of the centre. Dossier: docs/style/landmarks.md §3.21;
 * night: life.md §10.2. The Column of Glory in front of it is its own model, `column-of-glory`.
 *
 * Local frame: origin = the centre of the mapped outline of relation 16834195 (a Greek cross inscribed in
 * 73.6 × 73.3 m [M]); +z = azimuth 269.5°, the west portico; the altar arm is −z (89.5°, true east), towards
 * Izmailovsky Prospekt and the column.
 *
 * Plan: four arms 29.4 m wide; the walls of an arm end at 30.2 m from the centre and the six-column Corinthian
 * portico stands in front of it on the granite podium, its steps reaching the end of the mapped outline (36.9 m).
 * Elevation [E] (dossier levels, fitted together): granite podium to 1.2 m; the order zone to 16.2 m (columns
 * H 15, D 1.5) with one tier of tall round-headed windows; the entablature with the sculpted frieze of wreaths
 * and garlands to 19.5; an attic to 24 (the dossier's top of the arms). The porticos carry a flat attic, no
 * pediment (dossier); bronze angels stand in niches beside the doors. Four small domes on low drums, one over
 * each arm on its axis, at 22 m from the centre (the OSM parts), to 45 m with their crosses; the central drum
 * 28 m across ringed by 24 engaged Corinthian columns with windows between, to 52 m; the raised dome 26 m across
 * to 71.5 m; lantern and gilded cross to 80 m [S:W]. Walls and columns white; all domes ultramarine with gilded
 * stars in a regular diagonal grid; crosses and the rings of the domes gilded.
 */
import { domeStars, farCross } from '../../../world/landmark/ext/south-west/common.js';

const A = 14.7; // half width of an arm
const ZB = 30.2; // the wall of an arm end
const PL = 1.2; // the granite podium
const ORD = 15.0, ENT = 3.3, ATT = 4.5; // column height, entablature, attic over it (to 24)
const COL_D = 1.5;
const PORT = { w: 24.5, n: 6, depth: 3.4 };
const DRUM = { r: 13.0, y0: 24.0, base: 4.0, colH: 15.6, ent: 3.0, attic: 5.4 }; // top 52.0
const DOME = { r: 13.15, h: 19.6, lantern: { r: 2.3, h: 3.4 }, cross: 3.0 };
const SMALL = { at: 22.2, r: 4.9, y0: 25.4, h: 6.4, dome: 5.5, domeH: 5.4, lantern: { r: 0.85, h: 2.0 }, cross: 3.4 };
const DOORS = [0, 90, 270]; // the altar arm (180) has a blind door

export const meta = {
  id: 'trinity',
  name: 'Троице-Измайловский собор',
  replaces: [-16834195],
  at: { lat: 59.91647, lon: 30.30585 },
  facing: 269.5,
  ground: 'curb',
  radius: 45,
  height: 80,
  clear: [{ r: 37, props: true, barriers: false }],
  // life.md §10.2: white walls washed neutral-warm; the blue dome reads deep, its stars and crosses catch the light
  flood: { color: '#FFF4E6', strength: 1.1 },
  studio: { detail: [0, 12, 36, 22, 25, 6] },
};

function palette(k) {
  const K = k.KIND;
  return {
    wall: k.mat(K.plaster, '#F0EDE4'),
    white: k.mat(K.plaster, '#F4F1E8'),
    podium: k.mat(K.stone, '#8F8A84', { pattern: k.PATTERN.ashlar, param: 40 }),
    steps: k.mat(K.stone, '#9A958E'),
    blue: k.mat(K.roof, '#2F4F9E'),
    roof: k.M.roof('#6E7478'),
    gold: k.M.gold,
    bronze: k.M.bronze,
  };
}

/** The plan ring in kit order: per arm its left side, its end, and (through the next arm's first point) its right side. */
function plan() {
  const out = [], kinds = [], arms = [];
  for (const deg of [0, 90, 180, 270]) {
    for (const [p, kind] of [[[-A, A], 'side'], [[-A, ZB], 'end'], [[A, ZB], 'side']]) {
      out.push(rot(p, deg));
      kinds.push(kind);
      arms.push(deg);
    }
  }
  return { ring: out, kinds, arms };
}

function rot(p, deg) {
  const c = Math.cos((deg * Math.PI) / 180), s = Math.sin((deg * Math.PI) / 180);
  return [p[0] * c + p[1] * s, -p[0] * s + p[1] * c];
}

export function build(k, env) {
  const g = k.geo(env);
  const m = palette(k);
  const { ring, kinds, arms } = plan();
  g.flood(1);

  /* -------------------------------------------------------------- the podium under the whole cross */
  g.mat(m.podium);
  g.sweep({ path: ring, closed: true, y: 0, profile: g.far ? [[0.4, 0], [0.4, PL], [0, PL]] : [[0.45, 0], [0.45, PL - 0.25], [0.3, PL - 0.1], [0.3, PL], [0, PL]] });

  /* -------------------------------------------------------------- walls of the arms */
  const segments = {};
  kinds.forEach((kind, i) => {
    segments[i] = kind === 'end' ? { bays: 3, margin: 2.6 } : { bays: 2, margin: 2.2 };
  });
  const win = { w: 2.7, h: 7.4, sill: 3.6, head: 'round', surround: { type: 'architrave', w: 0.32, proj: 0.1 }, pediment: { type: 'cornice', h: 0.32, proj: 0.2, gap: 0.25 }, bars: [3, 7], lit: 0.4 };
  const attWin = { w: 1.4, h: 1.5, sill: 1.1, head: 'flat', surround: { type: 'band', w: 0.18 }, bars: [2, 2], lit: 0.2 };
  g.facade({
    path: ring,
    closed: true,
    y: PL,
    segments,
    storeys: [
      { h: ORD + ENT, mat: m.wall, window: win, belt: { h: ENT, entablature: true, order: 'corinthian', proj: 1.2, dentils: true, mat: m.white } },
      { h: 24 - PL - ORD - ENT - 0.6, mat: m.wall, window: attWin },
    ],
    trimMat: m.white,
    order: { order: 'corinthian', from: 0, to: 0, type: 'pilaster', d: COL_D, mat: m.white, where: (j, bays, seg) => kinds[seg] === 'side' && (j === 0 || j === bays) },
    cornice: { h: 0.6, proj: 0.35, mat: m.white },
    each: ({ seg, bay, bays, storey }) => {
      if (kinds[seg] !== 'end') return undefined;
      // behind the portico: the doors in the middle, statue niches beside them
      if (storey === 0 && bay === (bays - 1) / 2) {
        return DOORS.includes(arms[seg])
          ? { door: { w: 2.8, h: 7.6, head: 'round', transom: 1.8, panels: [2, 6], surround: { type: 'architrave', w: 0.32 }, pediment: { type: 'cornice', h: 0.4, proj: 0.3, gap: 0.3 } } }
          : { ...win, w: 2.6, h: 7.4, sill: 2.0, lit: 0.1 };
      }
      return null;
    },
  });

  /* -------------------------------------------------------------- frieze, niches, porticos */
  for (const deg of [0, 90, 180, 270]) {
    g.push().rotY(deg);
    portico(k, g, m);
    g.pop();
  }
  if (g.near) frieze(k, g, m, ring);

  /* -------------------------------------------------------------- roofs of the arms */
  g.mat(m.roof).flood(0.3);
  g.roof({ path: ring, y: 24 - 0.05, h: 1.6, run: 6, inset: 0.4 });
  g.flood(1);

  /* -------------------------------------------------------------- the central drum and dome */
  centre(k, g, m);
  for (const deg of [0, 90, 180, 270]) {
    const [x, z] = rot([0, SMALL.at], deg);
    small(k, g, m, x, z);
  }
  return g;
}

/** The six-column Corinthian portico of one arm (the arm faces +z), its podium and steps, the niche angels. */
function portico(k, g, m) {
  const zc = ZB + PORT.depth;
  // the podium of the portico and its steps down to the pavement (all three sides)
  g.mat(m.podium);
  const pw = PORT.w + 3.6;
  g.box({ w: pw, d: zc + 1.1 - ZB, h: PL, z: (ZB + zc + 1.1) / 2, open: 'bk' });
  g.mat(m.steps);
  const n = 8, rise = PL / n, run = 0.34;
  if (g.far) {
    // far: the flight as one ramp-like block, the portico as a fluted screen under its entablature and attic
    const out = n * run * 0.5;
    g.box({ w: pw + 2 * out, d: zc + 1.1 - ZB + out, h: PL * 0.5, z: (ZB + zc + 1.1 + out) / 2, open: 'bk' });
    g.mat(k.withPattern(m.white, k.PATTERN.flutes, PORT.n * 2));
    g.box({ w: PORT.w - COL_D, d: PORT.depth, h: ORD, y: PL, z: ZB + PORT.depth / 2, open: 'bkt' });
    g.mat(m.white);
    g.box({ w: PORT.w + 0.6, d: PORT.depth + 0.6, h: ENT, y: PL + ORD, z: ZB + (PORT.depth + 0.6) / 2, open: 'k' });
    g.mat(m.wall);
    g.box({ w: PORT.w, d: PORT.depth, h: 2.6, y: PL + ORD + ENT, z: ZB + PORT.depth / 2, open: 'bk' });
    return;
  }
  for (let i = 0; i < n; i++) {
    const out = (n - i) * run;
    g.box({ w: pw + 2 * out, d: zc + 1.1 - ZB + out, h: rise, y: i * rise, z: (ZB + zc + 1.1 + out) / 2, open: 'bk' });
  }
  g.mat(m.white);
  g.portico({
    x: 0, y: PL, z: ZB, w: PORT.w, n: PORT.n, depth: PORT.depth, order: 'corinthian', h: ORD, d: COL_D,
    steps: 0, pilasters: true, entablature: { h: ENT, dentils: true, mat: m.white }, pediment: false,
    attic: { h: 2.6, mat: m.wall }, roofMat: m.roof,
  });
  if (!g.far) {
    // the attic's coping and a gilded cross in a wreath over the middle
    g.mat(m.white);
    g.box({ w: PORT.w + 2.0, d: PORT.depth + 1.5, h: 0.35, y: PL + ORD + ENT + 2.6, z: ZB + (PORT.depth + 1.5) / 2 - 0.1, open: 'b' });
    // bronze angels in niches beside the door. The arm's wall is not cut, so each niche is sunk into a shallow
    // pier standing out from it between the pilasters (a niche behind the wall face would hide the angel)
    for (const sx of [-1, 1]) {
      const x = sx * 4.9, D = 0.55, zf = ZB + D;
      const nw = 1.8, nh = 4.6, ny = PL + 2.4, pw = 2.5, ph = ny + nh + 0.6 - PL;
      g.mat(m.wall);
      k.wallOpenings(g, { x0: x - pw / 2, y0: PL, w: pw, h: ph, z: zf, holes: [{ x, y: ny, w: nw, h: nh, head: 'round' }], depth: 0 });
      g.box({ w: pw, h: ph, d: D, x, y: PL, z: ZB + D / 2, open: 'fkb' });
      g.niche({ w: nw, h: nh, depth: D, x, y: ny, z: zf });
      g.mat(m.white);
      g.box({ w: pw + 0.2, h: 0.3, d: 0.3, x, y: ny - 0.3, z: zf + 0.15 });
      g.box({ w: pw + 0.2, h: 0.25, d: D + 0.2, x, y: PL + ph, z: ZB + (D + 0.2) / 2, open: 'kb' });
      g.mat(m.bronze).flood(1.2);
      g.push().at(x, ny, zf - 0.26);
      g.figure({ h: 3.2, pose: sx < 0 ? 'orant' : 'blessing', robe: 'long', wings: { span: 0.5, raise: 35, sweep: 20 }, holdR: sx < 0 ? undefined : 'staff' });
      g.pop();
      g.flood(1);
    }
  }
}

/** The sculpted frieze of the arms: a wreath over every bay boundary and garlands hanging between them (near). */
function frieze(k, g, m, ring) {
  const P = k.ORDERS.corinthian.parts;
  const yf = PL + ORD + ENT * (P[0] + P[1] * 0.5); // the middle of the frieze band
  g.mat(m.white);
  const wreath = g.part((p) => {
    p.push().rotX(90);
    p.torus({ R: 0.36, r: 0.08, segments: 12, tube: 4, lobes: 10, lobeDepth: 0.2 });
    p.pop();
  });
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz);
    const deg = Math.atan2(-dz, dx) / (Math.PI / 180);
    const n = Math.max(2, Math.round(len / 3.6));
    g.push().at(a[0], 0, a[1]).rotY(deg);
    for (let j = 0; j <= n; j++) {
      const x = (len * j) / n;
      if (j > 0 && j < n) g.put(wreath, x, yf, 0.12);
      if (j < n) {
        const x1 = (len * (j + 1)) / n;
        g.garland([x + 0.5, yf + 0.3, 0.1], [x1 - 0.5, yf + 0.3, 0.1], 0.45, 0.08);
      }
    }
    g.pop();
  }
}

/** The central drum: a plain base, 24 engaged Corinthian columns with windows between, entablature, attic; the dome. */
function centre(k, g, m) {
  const D = DRUM;
  const yc = D.y0 + D.base; // foot of the columns
  // the base
  g.mat(m.wall);
  g.lathe({ profile: [[D.r + 0.9, D.y0 - 0.2], [D.r + 0.9, yc - 0.4], [D.r + 1.1, yc - 0.3], [D.r + 1.1, yc], [D.r, yc]], segments: g.seg(48, 24, 12), crease: 40 });
  // the colonnade zone: windows in every bay, engaged columns between them
  const d = g.drum({
    r: D.r, h: D.colH, n: 24, y: yc, mat: m.wall, trimMat: m.white,
    window: { w: 1.6, h: 6.2, sill: 3.4, head: 'round', surround: { type: 'architrave', w: 0.2, proj: 0.08 }, bars: [2, 5], lit: 0.35 },
    cornice: { h: 0.05, proj: 0.01 },
  });
  void d;
  g.mat(m.white);
  if (!g.far) {
    const col = g.part((p) => p.column({ order: 'corinthian', h: D.colH, d: 1.3 }));
    for (let i = 0; i < 24; i++) {
      const a = ((i + 0.5) * 15) * (Math.PI / 180), rr = D.r + 0.25;
      g.put(col, rr * Math.sin(a), yc, rr * Math.cos(a), (i + 0.5) * 15);
    }
  } else {
    // far: the columns as a fluted ring
    g.mat(k.withPattern(m.white, k.PATTERN.flutes, 24));
    g.lathe({ profile: [[D.r + 0.45, yc], [D.r + 0.45, yc + D.colH]], segments: g.seg(24, 16, 12) });
    g.mat(m.white);
  }
  const ring = [];
  const rs = g.seg(48, 24, 12);
  for (let i = 0; i < rs; i++) ring.push([(D.r + 0.95) * Math.sin((i / rs) * 2 * Math.PI), (D.r + 0.95) * Math.cos((i / rs) * 2 * Math.PI)]);
  const ent = g.entablature({ path: ring, closed: true, y: yc + D.colH, h: D.ent, order: 'corinthian', proj: 0.9, dentils: 'flat' });
  // the attic: plain, with a moulded top, carrying the dome
  g.mat(m.wall);
  g.lathe({ profile: [[D.r + 0.2, ent.top], [D.r + 0.2, ent.top + D.attic - 0.4]], segments: g.seg(48, 24, 12) });
  g.mat(m.white);
  g.lathe({ profile: [[D.r + 0.2, ent.top + D.attic - 0.4], [D.r + 0.55, ent.top + D.attic - 0.2], [D.r + 0.55, ent.top + D.attic], [D.r, ent.top + D.attic]], segments: g.seg(48, 24, 12) });
  const yd = ent.top + D.attic; // 52
  domeWithStars(k, g, m, { x: 0, z: 0, y: yd, r: DOME.r, h: DOME.h, lantern: DOME.lantern, cross: DOME.cross, spacing: 2.3, size: 0.62, lanternN: 8 });
}

/** A small dome over an arm: low drum with eight windows, the starred dome, lantern and cross. */
function small(k, g, m, x, z) {
  const S = SMALL;
  g.push().at(x, 0, z);
  g.mat(m.wall);
  g.lathe({ profile: [[S.r + 0.5, S.y0 - 0.3], [S.r + 0.5, S.y0 + 0.6], [S.r, S.y0 + 0.7]], segments: g.seg(32, 16, 8) });
  const d = g.drum({
    r: S.r, h: S.h, n: 8, y: S.y0 + 0.7, mat: m.wall, trimMat: m.white,
    window: { w: 1.2, h: 3.3, sill: 1.3, head: 'round', surround: { type: 'band', w: 0.16 }, bars: [2, 3], lit: 0.3 },
    pilasters: { order: 'corinthian', w: 0.55 },
    cornice: { h: 0.7, proj: 0.55, entablature: true },
  });
  domeWithStars(k, g, m, { x: 0, z: 0, y: d.top, r: S.dome, h: S.domeH, lantern: S.lantern, cross: S.cross, spacing: 1.9, size: 0.5, lanternN: 6 });
  g.pop();
}

/** An ultramarine dome with a gilded ring at its foot and gilded stars, a white lantern, a small dome and the cross. */
function domeWithStars(k, g, m, o) {
  const L = o.lantern;
  g.flood(0.9);
  g.mat(m.blue);
  const dm = g.dome({ type: 'hemisphere', r: o.r, h: o.h, y: o.y, top: L.r * 0.95, segments: g.seg(48, 24, 10), rings: g.seg(14, 8, 4) });
  g.flood(1.5);
  if (!g.far) {
    g.mat(m.gold);
    g.lathe({ profile: [[o.r + 0.02, o.y], [o.r + 0.14, o.y + 0.12], [o.r + 0.02, o.y + 0.28]], segments: g.seg(48, 24) });
  }
  domeStars(g, { r: o.r, h: o.h, y: o.y, top: L.r * 1.6, size: o.size, spacing: o.spacing, mat: m.gold });
  // the lantern: white drum with windows, a little blue dome with a gilded ring, the cross
  g.flood(1.1);
  let lt;
  if (g.far) {
    g.mat(m.wall);
    g.lathe({ profile: [[L.r, dm.top - 0.05], [L.r, dm.top - 0.05 + L.h]], segments: 8 });
    lt = { top: dm.top - 0.05 + L.h };
  } else {
    lt = g.drum({
      r: L.r, h: L.h, n: o.lanternN, y: dm.top - 0.05, mat: m.wall, trimMat: m.white,
      window: { w: Math.min(0.9, L.r * 0.55), h: L.h * 0.55, sill: L.h * 0.18, head: 'round', bars: [1, 2], lit: 0.5, reveal: 0.1 },
      cornice: { h: L.h * 0.1, proj: L.h * 0.08 },
    });
  }
  g.flood(0.9);
  g.mat(m.blue);
  const ld = g.dome({ type: 'hemisphere', r: L.r * 1.02, h: L.r * 0.9, y: lt.top, segments: g.seg(20, 12, 8), rings: g.seg(8, 5, 3) });
  g.flood(1.7);
  g.mat(m.gold);
  g.push().at(0, ld.top - 0.05, 0);
  if (g.far) farCross(g, o.cross);
  else g.cross({ h: o.cross, type: 'latin', ball: o.cross * 0.08 });
  g.pop();
  g.flood(1);
}
