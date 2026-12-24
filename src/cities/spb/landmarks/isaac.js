/**
 * Исаакиевский собор (1818–1858, Auguste Montferrand). Dossier: docs/style/landmarks.md §3.4; night: life.md §10.2.
 *
 * Local frame: origin = the axis of the dome on the ground of the square; +z = the "south" portico (143.6°,
 * towards St Isaac's Square and the Nicholas I monument), −z = the "north" portico (towards the Bronze Horseman),
 * +x = the altar end (53.6°), −x = the west portico (towards the Manege).
 *
 * Plan (fitted to the OSM outline of relation 3229838, made symmetric within ±1 m): main block 77.8 × 51 m with
 * four corner blocks that step 7.5 m forward beside the deep porticos and carry the bell towers; the deep
 * porticos (16 columns: 8 in front, 4 + 4 behind) on the long sides reach 40.4 m from the axis, the shallow ones
 * (8 columns) on the short sides 47.2 m.
 *
 * Heights (sourced: the colonnade floor 43 m, its columns 14 m, the portico columns 17 m and ⌀ 1.85 m, the dome
 * ⌀ 25.8 m, the cross 101.5 m; the rest are the dossier's estimates): granite socle and portico floors 2.2;
 * walls to 19.2; entablature to 23.4; attic to 28; bell towers to 52; drum base to 43; colonnade to 57;
 * entablature and balustrade with angels to 64; upper drum to 68.6; dome to 86; lantern to 95; cross 101.5.
 */
import { portico } from '../../../world/landmark/ext/isaac-admiralty/index.js';
import { ATTIC_TOP, BLOCKS, COL_D, COL_H, DOOR, ENT_H, HX, HZ, LAMP, PODIUM, RISE, SPAN, front } from './isaac/roof.js';

export const meta = {
  id: 'isaac',
  name: 'Исаакиевский собор',
  replaces: [-3229838],
  at: { e: -536.89, n: -550.47 },
  facing: 143.6,
  ground: 'curb',
  radius: 62,
  height: 101.5,
  // the OSM plaque "traces of shells" stands on the west steps as a generic prop: the marks are on the columns
  clear: [{ x: -49, z: -9.5, r: 3, props: true }],
  // life.md §10.2: the gilded dome the brightest object of the night skyline; porticos and drum washed, 3000 K
  flood: { color: '#FFE2B8', strength: 1.1 },
  studio: { detail: [0, 21, 40, 26, 20, 8] },
};

/* ------------------------------------------------------------------------------------- plan constants */
const A = 19.3; // half the width between the corner blocks = the deep portico
const B = 31.9; // outer face of the corner blocks
const C = 33.0; // front of the corner blocks
const PE = 19.6; // where the shallow portico meets the east / west wall
const WALL_TOP = PODIUM + COL_H; // 19.2

/** The outline of the walls, kit order (left to right seen from outside), split where the porticos stand. */
function mainRing() {
  return [
    [-A, HZ], [A, HZ], [A, C], [B, C], [B, HZ], [HX, HZ], [HX, PE], [HX, -PE], [HX, -HZ], [B, -HZ], [B, -C], [A, -C], [A, -HZ],
    [-A, -HZ], [-A, -C], [-B, -C], [-B, -HZ], [-HX, -HZ], [-HX, -PE], [-HX, PE], [-HX, HZ], [-B, HZ], [-B, C], [-A, C],
  ];
}
// what each run of the ring carries: w = a window, p = pilasters at its start (0) and / or end (1)
const RUNS = {
  0: {}, 1: {}, 2: { w: 1, p: [0, 1] }, 3: { w: 1, p: [0] }, 4: { w: 1, p: [1] }, 5: { p: [0] }, 6: {}, 7: { p: [1] },
  8: { w: 1, p: [0] }, 9: { w: 1, p: [1] }, 10: { w: 1, p: [0, 1] }, 11: {}, 12: {}, 13: {}, 14: { w: 1, p: [0, 1] },
  15: { w: 1, p: [0] }, 16: { w: 1, p: [1] }, 17: { p: [0] }, 18: {}, 19: { p: [1] }, 20: { w: 1, p: [0] },
  21: { w: 1, p: [1] }, 22: { w: 1, p: [0, 1] }, 23: {},
};

/** The four sides: rotation of the frame whose +z is that side, wall plane, portico depth. Their bronze is `isaac-sculpture.js`. */
const SIDES = [
  {
    key: 'south', rot: 0, wall: HZ, deep: true, door: true,
    text: 'ХРАМЪ МОЙ ХРАМЪ МОЛИТВЫ НАРЕЧЕТСЯ',
  },
  {
    key: 'east', rot: 90, wall: HX, deep: false, door: false,
    text: 'НА ТЯ ГОСПОДИ УПОВАХОМЪ ДА НЕ ПОСТЫДИМСЯ ВО ВѢКИ',
  },
  {
    key: 'north', rot: 180, wall: HZ, deep: true, door: true,
    text: 'ГОСПОДИ СИЛОЮ ТВОЕЮ ВОЗВЕСЕЛИТСЯ ЦАРЬ',
  },
  {
    key: 'west', rot: 270, wall: HX, deep: false, door: true,
    text: 'ЦАРЮ ЦАРСТВУЮЩИХЪ',
  },
];

function materials(k) {
  const M = k.M;
  return {
    marble: k.withPattern(M.marble, 'ashlar', 80), // grey Ruskeala marble slabs, darkened: not white
    marbleTrim: k.mat(k.KIND.marble, '#A3A5A0'),
    socle: k.mat(k.KIND.stone, '#857671', { pattern: k.PATTERN.ashlar, param: 55 }),
    steps: k.mat(k.KIND.stone, '#8C7570'), // red granite steps, weathered and dusty
    // polished red rapakivi granite: the dossier's #8E4A45 reads salmon under the sky light, darkened here
    column: k.mat(k.KIND.polished, '#6A4A45'),
    frieze: k.mat(k.KIND.polished, '#76544B'), plate: k.mat(k.KIND.marble, '#B9BAB4'),
    bronze: k.mat(k.KIND.bronze, '#45412F'), // bells
    cap: k.mat(k.KIND.patina, '#5F6D63'), // capitals and bases: weathered bronze, a dark green-grey in which the leaves still read in the shade
    plinth: k.mat(k.KIND.patina, '#4A4A44'), // the sheet copper over the plinths of the attic, dark
    tympanum: k.mat(k.KIND.patina, '#3E3D33'), // the ground of the bronze high reliefs
    roof: M.roof('#6B7570'),
    gold: M.gold,
    goldRibs: M.goldRibs(24),
    iron: M.iron,
    letters: M.gold, // gilded bronze letters on the frieze
  };
}

/* --------------------------------------------------------------------------------------- porticos */

/** One portico in the frame of its side (+z out of the wall at `wall`), with doors, relief, statues, text. */
function sidePortico(g, k, S, Q) {
  const deep = S.deep;
  const depth = deep ? 13.1 : 6.6;
  g.push().rotY(S.rot);
  g.mat(Q.marbleTrim);
  const p = portico(g, k, {
    x: 0, y: 0, z: S.wall, w: SPAN, n: 8, depth, order: 'corinthian', h: COL_H, d: COL_D,
    colMat: Q.column, capMat: Q.cap, baseMat: Q.cap, stepMat: Q.steps,
    steps: 12, stepRise: PODIUM / 12, stepRun: 0.45, landing: 0.8, stepSides: deep ? 'flr' : 'f',
    rows: deep ? [{ dz: 5.15, idx: [0, 2, 5, 7] }, { dz: 10.3, idx: [0, 2, 5, 7] }] : [],
    pilasterMat: Q.marbleTrim,
    entablature: { h: ENT_H, proj: 1.15, dentils: true, modillions: true, beams: deep },
    ceilingMat: k.withPattern(Q.marbleTrim, 'coffers', 14),
    pediment: { rise: RISE, tympanumMat: Q.tympanum, recess: 0.55 }, // deep: the back row of the relief stands before it, not in it
    roofMat: Q.roof,
  });
  // the frieze: polished pink granite, in its middle a framed plate of pale marble with the inscription in gilded bronze letters
  if (!g.far) {
    const w = Math.min(SPAN - 1.2, S.text.length * 0.7 + 1.6), y = p.friezeY + 0.03, h = p.friezeH - 0.06, half = (p.xr - p.xl) / 2, z = p.zf + 0.015;
    g.mat(Q.frieze).flood(1);
    for (const [a, b] of [[-half, -w / 2], [w / 2, half]]) g.quad([a, y, z], [b, y, z], [b, y + h, z], [a, y + h, z]);
    const e = half + 0.015, zb = S.wall;
    g.quad([e, y, z], [e, y, zb], [e, y + h, zb], [e, y + h, z]);
    g.quad([-e, y, zb], [-e, y, z], [-e, y + h, z], [-e, y + h, zb]);
    g.mat(Q.plate);
    g.quad([-w / 2, y, z + 0.01], [w / 2, y, z + 0.01], [w / 2, y + h, z + 0.01], [-w / 2, y + h, z + 0.01]);
    if (g.near) for (const [bw, bh, bx, by] of [[w, 0.08, 0, 0], [w, 0.08, 0, h - 0.08], [0.08, h - 0.16, 0.04 - w / 2, 0.08], [0.08, h - 0.16, w / 2 - 0.04, 0.08]]) g.box({ w: bw, h: bh, d: 0.05, x: bx, y: y + by, z: z + 0.025, open: 'k' });
  }
  g.text({ text: S.text, h: 0.62, w: SPAN - 2, x: 0, y: p.friezeY + (p.friezeH - 0.62) / 2, z: p.zf + 0.04, mat: Q.letters, font: 'serif', spacing: 0.1 });
  // the gabled roof runs on behind the wall, over the attic to the drum
  const f = front(S.key), back = S.wall - (deep ? 9 : 17), eave = f.hw - 2.2, slope = RISE / (f.hw + 1.15), ey = p.apex - eave * slope;
  g.mat(Q.roof).flood(0);
  g.quad([-eave, ey, S.wall + 0.02], [0, p.apex, S.wall + 0.02], [0, p.apex, back], [-eave, ey, back]);
  g.quad([0, p.apex, S.wall + 0.02], [eave, ey, S.wall + 0.02], [eave, ey, back], [0, p.apex, back]);
  // the marble blocks under the statues: a tall one across the ridge, one on each end
  if (!g.far) {
    for (const B of [BLOCKS.apex(f), BLOCKS.end(f, -1), BLOCKS.end(f, 1)]) {
      const cap = 0.42;
      g.mat(Q.marbleTrim).flood(1);
      g.box({ w: B.w - 0.4, h: B.top - cap - B.y0, d: B.d - 0.4, x: B.x, y: B.y0, z: B.z, open: 'tb' });
      g.sweep({ path: k.rectPath(B.w - 0.4, B.d - 0.4, B.x, B.z), closed: true, y: B.top - cap, profile: g.near ? [[0, 0], [0.06, 0.05], [0.08, 0.16], [0.2, 0.24], [0.2, cap], [-0.3, cap]] : [[0, 0], [0.2, 0.24], [0.2, cap], [-0.3, cap]] });
      g.quad([B.x - B.w / 2, B.top, B.z + B.d / 2], [B.x + B.w / 2, B.top, B.z + B.d / 2], [B.x + B.w / 2, B.top, B.z - B.d / 2], [B.x - B.w / 2, B.top, B.z - B.d / 2]);
    }
  }
  // the plate of the bronze door (5 × 9.6 m) in a marble surround; its reliefs are in isaac-sculpture.js
  if (S.door && !g.far) {
    g.mat(Q.bronze).flood(0.9);
    const D = DOOR, side = D.half - D.w / 2, z = S.wall + D.out;
    g.mat(Q.marbleTrim).flood(1);
    for (const sx of [-1, 1]) g.box({ w: side, h: D.h, d: D.out, x: sx * (D.half - side / 2), y: p.floor, z: S.wall + D.out / 2, open: 'kb' });
    g.box({ w: 2 * D.half, h: 1.5, d: D.out, y: p.floor + D.h, z: S.wall + D.out / 2, open: 'k' });
    g.mat(Q.bronze).flood(0.9);
    g.door({ w: D.w, h: D.h, head: 'flat', leaves: 2, ...(g.near ? {} : { panels: [1, 4] }), x: 0, y: p.floor, z, mat: Q.bronze, reveal: D.reveal, surround: { type: 'architrave', w: 0.7, proj: 0.18, mat: Q.marbleTrim }, pediment: { type: 'cornice', h: 0.8, proj: 0.4 }, trimMat: Q.marbleTrim });
  }
  g.pop();
  return p;
}

/* ----------------------------------------------------------------------------------------- belfries */

/** A bell tower on a corner block: square pavilion with an open arch on each face between two columns. */
function belfry(g, k, Q, x, z) {
  g.push().at(x, ATTIC_TOP - 0.4, z);
  const S = 10; // pavilion (a walker sees the sky through its arches)
  g.mat(Q.marble).flood(0.9);
  g.box({ w: S + 2.4, h: 1.6, d: S + 2.4 });
  g.mat(Q.marbleTrim);
  if (!g.far) g.sweep({ path: k.rectPath(S + 2.4, S + 2.4).map((p) => [p[0], p[1]]), closed: true, y: 1.6, profile: [[0, 0], [0.25, 0.15], [0.25, 0.35], [0, 0.4]] });
  const y0 = 2.0, ch = 8.6;
  if (g.far) {
    g.mat(Q.marble);
    g.box({ w: S, h: ch + 1.6, d: S, y: y0 });
  } else {
    // core with four arched openings, a dark bell chamber behind
    g.mat(Q.marble);
    for (let i = 0; i < 4; i++) {
      g.push().rotY(i * 90);
      g.wallOpenings({ x0: -S / 2 + 0.6, y0, w: S - 1.2, h: ch, z: S / 2 - 0.6, depth: 1.2, holes: [{ x: 0, y: y0 + 0.6, w: 3.4, h: 6.6, head: 'round' }] });
      g.pop();
    }
    // the inside of the four walls: one looks through the chamber to the sky, the bells hang against it
    g.ao(0.45);
    const I = S / 2 - 1.8;
    for (let i = 0; i < 4; i++) {
      g.push().rotY(i * 90);
      g.wallOpenings({ x0: -I, y0, w: 2 * I, h: ch, z: -I, depth: 0, holes: [{ x: 0, y: y0 + 0.6, w: 3.4, h: 6.6, head: 'round' }] });
      g.pop();
    }
    g.face([[-I, y0 + ch - 0.4, I], [-I, y0 + ch - 0.4, -I], [I, y0 + ch - 0.4, -I], [I, y0 + ch - 0.4, I]]);
    g.face([[-I, y0 + 0.02, I], [I, y0 + 0.02, I], [I, y0 + 0.02, -I], [-I, y0 + 0.02, -I]]);
    // the soffit from the wall out over the columns: without it the sky shows between the capitals and the architrave
    const J = S / 2 + 0.7;
    g.ao(0.7).face([[-J, y0 + ch, J], [-J, y0 + ch, -J], [J, y0 + ch, -J], [J, y0 + ch, J]]);
    g.ao(1);
    // the great bell and four small ones on their beam
    g.mat(Q.bronze);
    const bell = (r, x, z, y) => g.push().at(x, y, z).lathe({ profile: [[0.98 * r, 0], [1.0 * r, 0.08 * r], [0.72 * r, 0.75 * r], [0.6 * r, 1.3 * r], [0.42 * r, 1.62 * r], [0.1 * r, 1.7 * r], [0.08 * r, 2.4 * r]], segments: g.seg(14, 8) }).pop();
    bell(1.05, 0, 0, y0 + 3.3);
    if (g.near) for (const [bx, bz] of [[-1.7, 1.4], [1.7, 1.4], [-1.7, -1.4], [1.7, -1.4]]) bell(0.42, bx, bz, y0 + 4.9);
    g.box({ w: 2 * I, h: 0.3, d: 0.3, y: y0 + 5.8 });
    // columns flanking each arch
    const col = g.part((p) => {
      p.cur = g.cur.slice();
      p.withLod(p.near ? 'near' : 'far', () => k.column(p, { order: 'corinthian', h: ch, d: 0.82, mat: Q.column, capMat: Q.cap, baseMat: Q.cap }));
    });
    for (let i = 0; i < 4; i++) {
      g.push().rotY(i * 90);
      for (const sx of [-1, 1]) g.put(col, sx * 3.15, y0, S / 2 + 0.25);
      g.pop();
    }
  }
  // entablature, attic, drum, gilded dome, lantern and cross
  g.mat(Q.marbleTrim);
  const ey = y0 + ch;
  g.entablature({ path: k.rectPath(S + 1.2, S + 1.2), closed: true, y: ey, h: 1.5, order: 'corinthian', proj: 0.45 });
  // a pediment over each face, their roofs cross under the drum
  if (!g.far) for (let i = 0; i < 4; i++) { g.push().rotY(i * 90); k.pediment(g, { w: S + 1.2, rise: 1.75, y: ey + 1.5, z: S / 2 + 0.6, cornice: { h: 0.5, proj: 0.45 }, recess: 0.2, depth: S / 2 - 2.6, roofMat: Q.roof, tympanumMat: Q.marble }); g.pop(); }
  g.mat(Q.marble);
  g.box({ w: S - 0.4, h: 1.2, d: S - 0.4, y: ey + 1.5, open: 'b' });
  const dy = ey + 2.7;
  g.cyl({ r: 3.7, h: 2.4, y: dy, segments: g.seg(28, 14, 8) });
  if (!g.far) {
    g.mat(k.mat(k.KIND.glass, '#1B2430'));
    for (let i = 0; i < 8; i++) {
      g.push().rotY(i * 45 + 22.5);
      g.box({ w: 0.7, h: 1.3, d: 0.05, y: dy + 0.5, z: 3.7 });
      g.pop();
    }
  }
  g.mat(Q.marbleTrim);
  g.lathe({ profile: [[3.7, dy + 2.4], [4.0, dy + 2.55], [4.05, dy + 2.75], [3.7, dy + 2.8]], segments: g.seg(28, 14, 8) });
  g.mat(Q.goldRibs).flood(1.7);
  g.push();
  const dm = g.dome({ y: dy + 2.8, type: 'hemisphere', r: 3.75, h: 4.1, top: 0.55 });
  g.pop();
  g.mat(Q.gold);
  g.cyl({ r: 0.55, h: 0.7, y: dm.top, segments: g.seg(12, 8, 6) });
  g.push().at(0, dm.top + 0.7, 0);
  g.cross({ h: 3.0, type: 'latin', ball: 0.3 });
  g.pop();
  g.pop();
}

/* --------------------------------------------------------------------------------- drum, dome, lantern */

function drumAndDome(g, k, Q) {
  const segs = g.seg(64, 32, 16);
  // the drum base: a plain marble cylinder rising out of the roof to the colonnade floor (43 m)
  const RB = 18.3;
  g.mat(Q.marble).flood(1);
  // a wider lower ring with its own cornice, then the cylinder that carries the platform
  g.lathe({ profile: [[RB + 1.6, 26.5], [RB + 1.6, 32.6], [RB + 1.9, 32.8], [RB + 2.0, 33.3], [RB + 1.2, 33.5], [RB, 33.6], [RB, 41.6]], segments: segs, crease: 40 });
  g.mat(Q.marbleTrim);
  g.lathe({ profile: [[RB, 41.6], [RB + 0.25, 41.8], [RB + 0.55, 42.3], [RB + 0.65, 42.85], [RB + 0.65, 43.0], [13.6, 43.0]], segments: segs, crease: 40 });
  if (!g.far) {
    // panels on the drum base
    for (let i = 0; i < 24; i++) {
      g.push().rotY(i * 15 + 7.5);
      g.box({ w: 0.9, h: 7.6, d: 0.16, y: 33.7, z: RB });
      g.pop();
    }
  }
  // the iron railing of the viewing platform
  if (g.near) {
    g.mat(Q.iron).flood(0.3);
    const rr = RB + 0.35;
    g.torus({ R: rr, r: 0.04, y: 44.05, segments: 64, tube: 4 });
    g.torus({ R: rr, r: 0.03, y: 43.25, segments: 64, tube: 4 });
    const bar = g.part((p) => {
      p.cur = g.cur.slice();
      p.box({ w: 0.035, h: 1.05, d: 0.035 });
    });
    for (let i = 0; i < 144; i++) {
      const a = (i * 2.5 * Math.PI) / 180;
      g.put(bar, rr * Math.sin(a), 43, rr * Math.cos(a));
    }
  }

  // the colonnade: 24 red granite Corinthian columns, 14 m, on the 43 m platform
  const RC = 16.0, CD = 1.42, CH = 14, Y0 = 43;
  const RW = 13.8; // the drum wall behind
  if (g.far) {
    g.mat(Q.column);
    for (let i = 0; i < 24; i++) {
      const a = ((i + 0.5) * 15 * Math.PI) / 180;
      g.box({ w: CD, h: CH, d: CD, x: RC * Math.sin(a), y: Y0, z: RC * Math.cos(a), open: 'tb' });
    }
  } else {
    const col = g.part((p) => {
      p.cur = g.cur.slice();
      k.column(p, { order: 'corinthian', h: CH, d: CD, mat: Q.column, capMat: Q.cap, baseMat: Q.cap });
    });
    g.mat(Q.column).flood(0.7);
    for (let i = 0; i < 24; i++) {
      const a = ((i + 0.5) * 15 * Math.PI) / 180;
      g.put(col, RC * Math.sin(a), Y0, RC * Math.cos(a), (i + 0.5) * 15);
    }
  }
  // the drum wall with 12 tall windows between the columns
  g.mat(Q.marble).flood(0.9);
  g.drum({ r: RW, h: 18, y: Y0, n: 12, window: { w: 2.3, h: 8.2, sill: 3.4, head: 'round', bars: [2, 5], lit: 0.25, surround: { type: 'architrave', w: 0.35 }, pediment: { type: 'cornice', h: 0.45, proj: 0.3 } }, cornice: { h: 0.1, proj: 0.05 }, trimMat: Q.marbleTrim });
  // entablature over the columns, roofing the walk
  const rT = RC + CD * 0.85 * 0.5;
  g.mat(Q.marbleTrim).flood(1);
  g.entablature({ path: k.arcPath({ r: rT, n: g.seg(48, 24, 12) }), closed: true, y: Y0 + CH, h: 2.2, order: 'corinthian', depth: rT - RW + 0.05, proj: 0.7, dentils: 'flat' });
  // balustrade with a pedestal over every column, an angel on each
  const by = Y0 + CH + 2.2;
  const rb = rT - 0.3;
  g.balustrade({ path: k.arcPath({ r: rb, n: g.seg(48, 24, 12) }), closed: true, y: by, h: 1.15, pedestals: 0, spacing: 0.32 });
  g.mat(Q.marbleTrim);
  g.lathe({ profile: [[rb - 0.15, by], [RW, by]], segments: g.seg(48, 24, 12) });
  const ped = g.part((p) => {
    p.cur = g.cur.slice();
    p.box({ w: 1.1, h: 1.35, d: 1.1 });
    p.box({ w: 1.3, h: 0.15, d: 1.3, y: 1.35 }); // on it stands an angel (isaac-sculpture.js, `RING`)
  });
  for (let i = 0; i < 24; i++) {
    const a = ((i + 0.5) * 15 * Math.PI) / 180;
    g.put(ped, rb * Math.sin(a), by, rb * Math.cos(a), (i + 0.5) * 15);
  }
  // the upper drum: pilasters and small windows, a cornice
  const UY = Y0 + 18; // 61
  g.mat(Q.marble).flood(0.8);
  g.drum({ r: 13.4, h: 6.9, y: UY, n: 24, window: { w: 1.1, h: 2.3, sill: 2.0, head: 'flat', bars: [1, 2], lit: 0.2, surround: 'band' }, pilasters: { order: 'tuscan', w: 0.75 }, cornice: { h: 0.75, proj: 0.6 }, trimMat: Q.marbleTrim });
  const DY = UY + 6.9 + 0.75; // 68.65
  // the gilded dome, raised a little, with ribs
  g.mat(Q.goldRibs).flood(2.1);
  g.lathe({ profile: [[13.2, DY - 0.05], [12.9, DY + 0.25], [12.9, DY + 0.5]], segments: segs });
  g.push();
  const dm = g.dome({ y: DY + 0.5, type: 'hemisphere', r: 12.9, h: 17.2, top: 2.9, ribs: g.near ? 24 : 0, ribW: 0.16, ribMat: Q.gold, segments: g.seg(64, 32, 14), rings: g.seg(16, 9, 5) });
  g.pop();

  // the lantern: 8 Corinthian columns round a glazed core, its own gilded cupola, the cross
  const LY = dm.top; // ≈ 86
  g.mat(Q.marbleTrim).flood(1.3);
  g.lathe({ profile: [[3.5, LY - 0.3], [3.5, LY + 0.45], [3.3, LY + 0.6]], segments: g.seg(32, 16, 8) });
  const LC = 4.8;
  g.mat(Q.marble);
  g.drum({ r: 2.3, h: LC + 0.7, y: LY + 0.6, n: 8, window: { w: 0.8, h: 2.8, sill: 1.0, head: 'round', bars: [1, 3], lit: 0.4 }, cornice: { h: 0.1, proj: 0.05 }, trimMat: Q.marbleTrim });
  if (g.far) {
    g.mat(Q.column);
    g.cyl({ r: 3.05, h: LC, y: LY + 0.6, sides: 8, caps: false });
  } else {
    const lc = g.part((p) => {
      p.cur = g.cur.slice();
      p.withLod(p.near ? 'near' : 'far', () => k.column(p, { order: 'corinthian', h: LC, d: 0.46, mat: Q.column, capMat: Q.cap, baseMat: Q.cap }));
    });
    for (let i = 0; i < 8; i++) {
      const a = ((i * 45 + 22.5) * Math.PI) / 180;
      g.put(lc, 3.0 * Math.sin(a), LY + 0.6, 3.0 * Math.cos(a), i * 45 + 22.5);
    }
  }
  g.mat(Q.marbleTrim);
  g.entablature({ path: k.arcPath({ r: 3.2, n: g.seg(24, 12, 8) }), closed: true, y: LY + 0.6 + LC, h: 0.75, order: 'corinthian', depth: 0.95, proj: 0.3 });
  const cy = LY + 0.6 + LC + 0.75;
  g.mat(Q.goldRibs).flood(2.1);
  g.push();
  const cu = g.dome({ y: cy, type: 'hemisphere', r: 3.2, h: 2.8, top: 0.45, segments: g.seg(32, 16, 8) });
  g.pop();
  g.mat(Q.gold).flood(2.1);
  g.cyl({ r: 0.45, h: 0.5, y: cu.top, segments: g.seg(12, 8, 6) });
  const top = cu.top + 0.5;
  g.push().at(0, top, 0);
  g.cross({ h: 101.5 - top, type: 'latin', ball: 0.55, w: 2.4, thick: 0.28 });
  g.pop();
}

/* ------------------------------------------------------------------------------------------- build */

/**
 * The far level (2–12 km, the skyline): the block, the porticos as solids with their pediments, the corner
 * towers, the red colonnade, the drum and the gilded dome with lantern and cross. About 2 000 triangles.
 */
function buildFar(g, k, Q) {
  const ring = mainRing();
  g.mat(Q.marble).flood(1);
  g.prism({ pts: ring, y0: 0, y1: WALL_TOP + ENT_H });
  g.mat(Q.marbleTrim);
  g.prism({ pts: k.offsetPath(ring, true, 0.9), y0: WALL_TOP + ENT_H - 1.4, y1: WALL_TOP + ENT_H, bottom: false });
  g.mat(Q.marble);
  g.prism({ pts: ring, y0: WALL_TOP + ENT_H, y1: ATTIC_TOP, bottom: false });
  for (const S of SIDES) {
    const depth = S.deep ? 13.1 : 6.6;
    g.push().rotY(S.rot);
    const zf = S.wall + depth + 0.8, hw = SPAN / 2 + 1.6;
    g.mat(Q.steps);
    g.box({ w: hw * 2 + 3, h: PODIUM, d: zf - S.wall + 5.5, z: S.wall + (zf - S.wall + 5.5) / 2, open: 'bk' });
    g.mat(Q.column);
    const xs = [];
    for (let i = 0; i < 8; i++) xs.push(-SPAN / 2 + (SPAN * i) / 7);
    const cols = xs.map((x) => [x, S.wall + depth]);
    if (S.deep) for (const dz of [5.15, 10.3]) for (const i of [0, 7]) cols.push([xs[i], S.wall + depth - dz]);
    for (const [x, z] of cols) g.box({ w: COL_D, h: COL_H, d: COL_D, x, y: PODIUM, z, open: 'tb' });
    g.mat(Q.marbleTrim);
    g.box({ w: hw * 2, h: ENT_H, d: zf - S.wall, y: WALL_TOP, z: S.wall + (zf - S.wall) / 2, open: 'k' });
    g.mat(Q.roof);
    g.push().at(0, WALL_TOP + ENT_H, S.wall + (zf - S.wall) / 2);
    g.wedge({ w: hw * 2, h: 4.6, d: zf - S.wall, open: 'b' });
    g.pop();
    g.mat(Q.marbleTrim);
    g.face([[-hw, WALL_TOP + ENT_H, zf + 0.02], [hw, WALL_TOP + ENT_H, zf + 0.02], [0, WALL_TOP + ENT_H + 4.6, zf + 0.02]]);
    g.pop();
  }
  // corner towers
  const bx = (A + B) / 2, bz = HZ + 0.4;
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, -1], [-1, 1]]) {
    g.push().at(sx * bx, ATTIC_TOP - 0.4, sz * bz);
    g.mat(Q.marble);
    g.box({ w: 10, h: 13.5, d: 10, open: 'b' });
    g.cyl({ r: 3.7, h: 2.6, y: 13.5, segments: 8, caps: false });
    g.mat(Q.gold).flood(1.7);
    g.lathe({ profile: [[3.9, 16.1], [3.3, 18.2], [1.8, 19.8], [0.3, 20.4]], segments: 8 });
    g.box({ w: 0.25, h: 3.2, d: 0.25, y: 20.4 });
    g.box({ w: 1.4, h: 0.25, d: 0.25, y: 22.3 });
    g.pop();
  }
  // drum base, colonnade, drum, dome
  g.mat(Q.marble).flood(1);
  g.cyl({ r: 18.3, h: 43 - 26.5, y: 26.5, segments: 16, caps: false });
  g.lathe({ profile: [[18.9, 42.5], [18.9, 43], [13.8, 43]], segments: 16 });
  g.mat(Q.column).flood(0.7);
  for (let i = 0; i < 24; i++) {
    const a = ((i + 0.5) * 15 * Math.PI) / 180;
    g.box({ w: 1.4, h: 14, d: 1.4, x: 16 * Math.sin(a), y: 43, z: 16 * Math.cos(a), open: 'tb' });
  }
  g.mat({ ...Q.marble, rgb: [62, 64, 66] });
  g.cyl({ r: 13.8, h: 14, y: 43, segments: 16, caps: false });
  g.mat(Q.marbleTrim).flood(1);
  g.lathe({ profile: [[13.8, 57], [17.1, 57], [17.1, 60.4], [13.4, 60.4]], segments: 16 });
  g.mat(Q.marble);
  g.cyl({ r: 13.4, h: 8.2, y: 60.4, segments: 16, caps: false });
  g.mat(Q.goldRibs).flood(2.1);
  g.push();
  const dm = g.dome({ y: 68.6, type: 'hemisphere', r: 13.1, h: 17.4, top: 2.9, segments: 16, rings: 6 });
  g.pop();
  g.mat(Q.marbleTrim).flood(1.3);
  g.cyl({ r: 3.1, h: 6.2, y: dm.top, segments: 8, caps: false });
  g.mat(Q.gold).flood(2.1);
  g.lathe({ profile: [[3.3, dm.top + 6.2], [2.6, dm.top + 7.8], [1.2, dm.top + 8.8], [0.2, dm.top + 9.2]], segments: 8 });
  g.box({ w: 0.45, h: 101.5 - dm.top - 9.2, d: 0.45, y: dm.top + 9.2 });
  g.box({ w: 2.4, h: 0.4, d: 0.45, y: 99.2 });
  return g;
}

export function build(k, env) {
  const g = k.geo(env);
  const Q = materials(k);
  if (g.far) return buildFar(g, k, Q);
  const ring = mainRing();

  /* walls: socle, one tall storey of huge windows, the entablature of the order all round */
  g.mat(Q.marble).flood(1).ao(1);
  const segments = {};
  for (let i = 0; i < ring.length; i++) {
    const R = RUNS[i] || {};
    segments[i] = R.w || R.p ? { bays: 1, margin: 0 } : { blank: true };
  }
  g.facade({
    path: ring,
    closed: true,
    y: 0,
    plinth: { h: PODIUM, proj: 0.3, mat: Q.socle },
    segments,
    storeys: [
      {
        h: COL_H,
        mat: Q.marble,
        window: { w: 3.4, h: 8.0, sill: 4.4, head: 'round', bars: [3, 6], lit: 0.12, reveal: 0.45, surround: { type: 'architrave', w: 0.45, proj: 0.14 }, pediment: { type: 'triangle', h: 1.3, proj: 0.45, brackets: true }, apron: { h: 1.2 } },
      },
    ],
    each: ({ seg }) => ((RUNS[seg] || {}).w ? undefined : null),
    trimMat: Q.marbleTrim,
    order: { order: 'corinthian', type: 'pilaster', d: 1.75, from: 0, to: 0, capMat: Q.cap, baseMat: Q.cap, where: (j, bays, seg) => ((RUNS[seg] || {}).p || []).some((q) => (q === 0 ? j === 0 : j === bays)) },
    cornice: { h: ENT_H, proj: 1.15, entablature: true, order: 'corinthian', dentils: true, modillions: true },
  });

  /* the frieze: a band of polished red granite runs round the whole building */
  g.mat(Q.frieze).flood(1);
  g.sweep({ path: ring, closed: true, y: WALL_TOP + ENT_H * 0.3, profile: [[0.345, 0.05], [0.345, ENT_H * 0.3 - 0.04]] });

  /* the attic, its crowning cornice and the roof */
  g.mat(Q.marble).flood(0.8);
  const AH = ATTIC_TOP - 0.55 - (WALL_TOP + ENT_H);
  g.wall({ path: ring, closed: true, y: WALL_TOP + ENT_H, h: AH });
  g.mat(Q.marbleTrim);
  g.sweep({ path: ring, closed: true, y: WALL_TOP + ENT_H + AH, profile: g.far ? [[0, 0], [0.4, 0.3], [0.4, 0.55], [0, 0.55]] : [[0, 0], [0.12, 0.08], [0.15, 0.2], [0.4, 0.38], [0.45, 0.48], [0.45, 0.55], [0, 0.55]] });
  g.mat(Q.roof).flood(0);
  g.prism({ pts: ring, y0: ATTIC_TOP - 0.05, y1: ATTIC_TOP, sides: false, bottom: false });

  /* the four porticos */
  for (const S of SIDES) sidePortico(g, k, S, Q);

  /* the plinths of the lamp angels: a corner of dark stone that follows the two edges of the attic */
  if (!g.far) {
    g.mat(Q.plinth).flood(0.9);
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, -1], [-1, 1]]) {
      const x = sx * LAMP.x, z = sz * LAMP.z, edge = 2.6;
      g.box({ w: 7.0, h: LAMP.up, d: 3.0, x: x - sx * (3.5 - edge), y: ATTIC_TOP - 0.02, z: z + sz * (edge - 1.5), open: 'b' });
      g.box({ w: 3.0, h: LAMP.up, d: 4.0, x: x + sx * (edge - 1.5), y: ATTIC_TOP - 0.02, z: z - sz * (5.0 - edge), open: 'b' });
      g.push().at(x, ATTIC_TOP + LAMP.up, z).rotY((Math.atan2(sx, sz) * 180) / Math.PI);
      g.box({ w: 7.4, h: LAMP.step, d: 2.6, open: 'b' });
      g.pop();
    }
  }

  /* bell towers on the corner blocks */
  const bx = (A + B) / 2, bz = HZ + 0.4;
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, -1], [-1, 1]]) belfry(g, k, Q, sx * bx, sz * bz);

  /* drum, colonnade, dome, lantern, cross */
  drumAndDome(g, k, Q);
  return g;
}

/**
 * The walls of the main block (the socle is a step too high to climb), the four porticos with their steps, floors
 * and columns, the drum on the roof.
 */
export function collision(c) {
  c.ring(mainRing(), 0, ATTIC_TOP);
  c.floor(mainRing(), ATTIC_TOP);
  for (const S of SIDES) {
    const deep = S.deep;
    const depth = deep ? 13.1 : 6.6;
    const deg = S.rot;
    const rad = (deg * Math.PI) / 180;
    const lx = (x, z) => [x * Math.cos(rad) + z * Math.sin(rad), -x * Math.sin(rad) + z * Math.cos(rad)];
    const front = S.wall + depth;
    const half = SPAN / 2 + 1.4 + 0.8;
    // the steps: 12 boxes, each 0.18 m higher and 0.45 m further in
    for (let i = 0; i < 12; i++) {
      const out = 12 - i;
      const zf = front + 1.4 + 0.8 + out * 0.45;
      const w = 2 * (half + (deep ? out * 0.45 : 0));
      const [cx, cz] = lx(0, (S.wall + zf) / 2);
      c.box({ x: cx, z: cz, w, d: zf - S.wall, deg, y0: 0, y1: ((i + 1) * PODIUM) / 12 });
    }
    if (S.door) { const [cx, cz] = lx(0, S.wall + DOOR.out / 2); c.box({ x: cx, z: cz, w: 2 * DOOR.half, d: DOOR.out, deg, y0: 0, y1: PODIUM + DOOR.h + 1.5 }); }
    // the columns of the front row (and the rows behind)
    const xs = [];
    for (let i = 0; i < 8; i++) xs.push(-SPAN / 2 + (SPAN * i) / 7);
    const cols = xs.map((x) => [x, front]);
    if (deep) for (const dz of [5.15, 10.3]) for (const i of [0, 2, 5, 7]) cols.push([xs[i], front - dz]);
    for (const [x, z] of cols) {
      const [cx, cz] = lx(x, z);
      c.cylinder({ x: cx, z: cz, r: 1.0, n: 10, y0: PODIUM, y1: PODIUM + COL_H });
    }
  }
  c.cylinder({ r: 18.4, n: 32, y0: ATTIC_TOP, y1: 43 });
  c.cylinder({ r: 13.9, n: 32, y0: 43, y1: 86 });
}
