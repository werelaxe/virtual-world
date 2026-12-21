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
import { portico, tympanum, statue, kneelingAngel } from '../../../world/landmark/ext/isaac-admiralty/index.js';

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
const HX = 38.9; // the east and west walls
const HZ = 25.5; // the long walls behind the deep porticos
const PE = 19.6; // where the shallow portico meets the east / west wall
const PODIUM = 2.2;
const COL_H = 17, COL_D = 1.85;
const WALL_TOP = PODIUM + COL_H; // 19.2
const ENT_H = 4.2; // to 23.4
const ATTIC_TOP = 28;
const SPAN = 36.05; // between the outer column axes of a portico (8 columns at 5.15 m)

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

/** The four sides: rotation of the frame whose +z is that side, wall plane, portico depth, sculpture. */
const SIDES = [
  {
    key: 'south', rot: 0, wall: HZ, deep: true, door: true,
    text: 'ХРАМЪ МОЙ ХРАМЪ МОЛИТВЫ НАРЕЧЕТСЯ',
    // the Adoration of the Magi: the Virgin seated with the Child in the middle
    centre: { pose: 'sit', female: true, h: 0.62, lift: 0.75 },
    seed: 11,
  },
  {
    key: 'east', rot: 90, wall: HX, deep: false, door: false,
    text: 'НА ТЯ ГОСПОДИ УПОВАХОМЪ ДА НЕ ПОСТЫДИМСЯ ВО ВѢКИ',
    // St Isaac stops Emperor Valens: the saint with the arm raised
    centre: { pose: 'victory', cloak: true },
    seed: 23,
  },
  {
    key: 'north', rot: 180, wall: HZ, deep: true, door: true,
    text: 'ГОСПОДИ СИЛОЮ ТВОЕЮ ВОЗВЕСЕЛИТСЯ ЦАРЬ',
    // the Resurrection: Christ rising with the right arm raised
    centre: { pose: 'pointUp', cloak: true },
    seed: 37,
  },
  {
    key: 'west', rot: 270, wall: HX, deep: false, door: true,
    text: 'ЦАРЮ ЦАРСТВУЮЩИХЪ',
    // St Isaac blesses Emperor Theodosius
    centre: { pose: 'blessing', cloak: true },
    seed: 53,
  },
];

/**
 * The three statues of each pediment: [apex, left corner, right corner] (seen from outside). Evangelists with the
 * Gospel, John with his eagle; Peter with the keys (drawn as a short staff), Paul with the sword, Andrew with his
 * cross. The assignment to sides is an estimate.
 */
const PEDIMENT_STATUES = {
  south: [
    { pose: 'blessing', holdL: { type: 'book', open: true } },
    { pose: 'contrapposto', holdR: { type: 'staff', h: 0.3 }, holdL: 'book' },
    { pose: 'stride', holdL: 'sword', holdR: 'book' },
  ],
  east: [
    { pose: { base: 'stand', armR: [60, 25, 70], armL: [40, 30, 80], look: 6 }, holdL: { type: 'book', open: true }, holdR: { type: 'eagle', ground: true } },
    { pose: 'contrapposto', holdL: 'cross' },
    { pose: 'handOnBreast', holdL: 'book' },
  ],
  north: [
    { pose: 'blessing', holdL: 'book' },
    { pose: 'stride', holdR: 'sword', holdL: 'book' },
    { pose: 'contrapposto', holdR: { type: 'staff', h: 0.3 }, holdL: 'scroll' },
  ],
  west: [
    { pose: { base: 'stand', armR: [70, 20, 60], armL: [40, 35, 80], look: -6 }, holdL: { type: 'book', open: true } },
    { pose: 'handOnBreast', holdL: 'scroll' },
    { pose: 'contrapposto', holdL: 'cross' },
  ],
};

function materials(k) {
  const M = k.M;
  return {
    marble: k.withPattern(M.marble, 'ashlar', 80), // grey Ruskeala marble slabs, darkened: not white
    marbleTrim: k.mat(k.KIND.marble, '#A3A5A0'),
    socle: k.mat(k.KIND.stone, '#857671', { pattern: k.PATTERN.ashlar, param: 55 }),
    steps: k.mat(k.KIND.stone, '#8C7570'), // red granite steps, weathered and dusty
    // polished red rapakivi granite: the dossier's #8E4A45 reads salmon under the sky light, darkened here
    column: k.mat(k.KIND.polished, '#6A4A45'),
    bronze: k.mat(k.KIND.bronze, '#45412F'), // capitals, bases, doors: dark, never gilded
    // the statues and the high reliefs: cast bronze gone dark brown-green, greener in the folds (a dull patina, not
    // polished metal: as metal they read as black cut-outs against the sky)
    statue: k.mat(k.KIND.patina, '#55533F'),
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
    colMat: Q.column, capMat: Q.bronze, baseMat: Q.bronze, stepMat: Q.steps,
    steps: 12, stepRise: PODIUM / 12, stepRun: 0.45, landing: 0.8, stepSides: deep ? 'flr' : 'f',
    rows: deep ? [{ dz: 5.15, idx: [0, 2, 5, 7] }, { dz: 10.3, idx: [0, 2, 5, 7] }] : [],
    pilasterMat: Q.marbleTrim,
    entablature: { h: ENT_H, proj: 1.15, dentils: true, modillions: true, beams: deep },
    ceilingMat: k.withPattern(Q.marbleTrim, 'coffers', 14),
    pediment: { rise: 4.6, tympanumMat: Q.tympanum },
    roofMat: Q.roof,
  });
  // the inscription in gilded bronze letters on the frieze
  g.text({ text: S.text, h: 0.62, w: SPAN - 2, x: 0, y: p.friezeY + (p.friezeH - 0.62) / 2, z: p.zf + 0.04, mat: Q.letters, font: 'serif', spacing: 0.1 });
  // the bronze high relief of the tympanum
  g.mat(Q.statue).flood(1.15);
  tympanum(g, k, {
    w: p.xr - p.xl - 1.0, rise: p.rise - 0.25, x: 0, y: p.entTop + 0.05, z: p.zf - 0.1, seed: S.seed, figures: 15,
    centre: S.centre.lift ? { ...S.centre, h: S.centre.h } : S.centre,
  });
  // statues (Vitali): an evangelist on the apex and an apostle on each lower corner, bearded, in long robes with
  // a mantle, each with his own attribute (which saint stands where is an estimate). They stand 28 m up and are seen
  // from the square, so they keep the kit's low detail at near (faces, beards, hands) rather than a cheap mid figure.
  const sh = 4.4;
  const [apex, left, right] = PEDIMENT_STATUES[S.key];
  g.push().at(0, p.apex - 0.15, p.zf - 0.6);
  g.box({ w: 1.6, h: 0.5, d: 1.4, open: 'b' });
  g.at(0, 0.5, 0);
  statue(g, { h: sh, hair: 'curls', beard: 'long', mantle: 'L', seed: S.seed, ...apex });
  g.pop();
  for (const sx of [-1, 1]) {
    g.push().at(sx * (p.xr - p.xl - 1.4) / 2, p.entTop - 0.05, p.zf - 0.7);
    g.box({ w: 1.5, h: 0.45, d: 1.4, open: 'b' });
    g.at(0, 0.45, 0).rotY(-sx * 18);
    statue(g, { h: sh * 0.94, hair: 'curls', beard: 'long', mantle: sx < 0 ? 'R' : 'L', seed: S.seed + (sx < 0 ? 3 : 5), ...(sx < 0 ? left : right) });
    g.pop();
  }
  // the bronze door (5 × 9.5 m) with its relief panels and a marble surround
  if (S.door && !g.far) {
    g.mat(Q.bronze).flood(0.9);
    g.door({ w: 5.0, h: 9.6, head: 'flat', leaves: 2, panels: [1, 4], x: 0, y: p.floor, z: S.wall, mat: Q.bronze, reveal: 0.5, surround: { type: 'architrave', w: 0.7, proj: 0.18, mat: Q.marbleTrim }, pediment: { type: 'cornice', h: 0.8, proj: 0.4 }, trimMat: Q.marbleTrim });
  }
  g.pop();
  return p;
}

/* ----------------------------------------------------------------------------------------- belfries */

/** A bell tower on a corner block: square pavilion with an open arch on each face between two columns. */
function belfry(g, k, Q, x, z) {
  g.push().at(x, ATTIC_TOP - 0.4, z);
  const S = 10; // pavilion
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
      g.wallOpenings({ x0: -S / 2 + 0.6, y0, w: S - 1.2, h: ch, z: S / 2 - 0.6, depth: 1.2, holes: [{ x: S / 2 - 0.6, y: 0.6, w: 3.4, h: 6.6, head: 'round' }] });
      g.pop();
    }
    g.mat(k.mat(k.KIND.flat, '#1E1D1C')).ao(0.4);
    g.box({ w: S - 3.6, h: ch, d: S - 3.6, y: y0 });
    g.ao(1);
    // a bell in the opening
    g.mat(Q.bronze);
    g.lathe({ profile: [[0.9, y0 + 3.6], [0.85, y0 + 3.8], [0.6, y0 + 4.6], [0.55, y0 + 5.3], [0.2, y0 + 5.5]], segments: g.seg(14, 8) });
    // columns flanking each arch
    const col = g.part((p) => {
      p.cur = g.cur.slice();
      p.withLod(p.near ? 'near' : 'far', () => k.column(p, { order: 'corinthian', h: ch, d: 0.82, mat: Q.column, capMat: Q.bronze, baseMat: Q.bronze }));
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
  g.push().at(0, dy + 2.8, 0);
  const dm = g.dome({ type: 'hemisphere', r: 3.75, h: 4.1, top: 0.55 });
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
      k.column(p, { order: 'corinthian', h: CH, d: CD, mat: Q.column, capMat: Q.bronze, baseMat: Q.bronze });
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
    p.box({ w: 1.3, h: 0.15, d: 1.3, y: 1.35 });
  });
  for (let i = 0; i < 24; i++) {
    const a = ((i + 0.5) * 15 * Math.PI) / 180;
    g.put(ped, rb * Math.sin(a), by, rb * Math.cos(a), (i + 0.5) * 15);
  }
  // 24 bronze angels, 3.5 m, two poses alternating
  g.mat(Q.statue).flood(1.1);
  const angels = [0, 1].map((v) =>
    g.part((p) => {
      p.cur = g.cur.slice();
      const fig = () => p.figure({ h: 3.5, robe: 'long', female: true, wings: { span: 0.5, raise: 30, sweep: 55 }, pose: v ? { base: 'stand', armR: [70, 30, 70], armL: [70, 30, 70], bow: 12 } : { base: 'contrapposto', armR: [110, 30, 30], armL: [30, 40, 60] }, holdR: v ? undefined : 'wreath' });
      p.withLod(p.near ? 'mid' : 'far', fig);
    }),
  );
  for (let i = 0; i < 24; i++) {
    const deg = (i + 0.5) * 15;
    const a = (deg * Math.PI) / 180;
    g.put(angels[i % 2], rb * Math.sin(a), by + 1.5, rb * Math.cos(a), deg);
  }

  // the upper drum: pilasters and small windows, a cornice
  const UY = Y0 + 18; // 61
  g.mat(Q.marble).flood(0.8);
  g.drum({ r: 13.4, h: 6.9, y: UY, n: 24, window: { w: 1.1, h: 2.3, sill: 2.0, head: 'flat', bars: [1, 2], lit: 0.2, surround: 'band' }, pilasters: { order: 'tuscan', w: 0.75 }, cornice: { h: 0.75, proj: 0.6 }, trimMat: Q.marbleTrim });
  const DY = UY + 6.9 + 0.75; // 68.65
  // the gilded dome, raised a little, with ribs
  g.mat(Q.goldRibs).flood(2.1);
  g.lathe({ profile: [[13.2, DY - 0.05], [12.9, DY + 0.25], [12.9, DY + 0.5]], segments: segs });
  g.push().at(0, DY + 0.5, 0);
  const dm = g.dome({ type: 'hemisphere', r: 12.9, h: 17.2, top: 2.9, ribs: g.near ? 24 : 0, ribW: 0.16, ribMat: Q.gold, segments: g.seg(64, 32, 14), rings: g.seg(16, 9, 5) });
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
      p.withLod(p.near ? 'near' : 'far', () => k.column(p, { order: 'corinthian', h: LC, d: 0.46, mat: Q.column, capMat: Q.bronze, baseMat: Q.bronze }));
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
  g.push().at(0, cy, 0);
  const cu = g.dome({ type: 'hemisphere', r: 3.2, h: 2.8, top: 0.45, segments: g.seg(32, 16, 8) });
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
  g.push().at(0, 68.6, 0);
  const dm = g.dome({ type: 'hemisphere', r: 13.1, h: 17.4, top: 2.9, segments: 16, rings: 6 });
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
    order: { order: 'corinthian', type: 'pilaster', d: 1.75, from: 0, to: 0, capMat: Q.bronze, baseMat: Q.bronze, where: (j, bays, seg) => ((RUNS[seg] || {}).p || []).some((q) => (q === 0 ? j === 0 : j === bays)) },
    cornice: { h: ENT_H, proj: 1.15, entablature: true, order: 'corinthian', dentils: true, modillions: true },
  });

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

  /* kneeling angels with torches on the four corners of the attic */
  if (!g.far) {
    g.mat(Q.statue).flood(1.1);
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, -1], [-1, 1]]) {
      g.push().at(sx * (HX - 1.6), ATTIC_TOP, sz * (HZ - 1.6)).rotY(Math.atan2(sx, sz) * (180 / Math.PI));
      g.box({ w: 3.2, h: 0.6, d: 3.2, open: 'b' });
      g.push().at(0, 0.6, 0);
      // the torch stand between the two angels
      g.lathe({ profile: [[0.45, 0], [0.3, 0.3], [0.16, 0.5], [0.13, 3.2], [0.4, 3.6], [0.48, 3.9], [0.3, 4.0]], segments: g.seg(12, 8) });
      g.mat(Q.gold).flood(1.4);
      g.lathe({ profile: [[0.3, 4.0], [0.36, 4.4], [0.18, 4.9], [0.02, 5.3]], segments: g.seg(10, 6) });
      g.mat(Q.statue).flood(1.1);
      // the eight kneeling angels stand at the corners right above the street: the kit's low detail at near
      const pair = () => {
        for (const m of [false, true]) {
          g.push().at(m ? 1.05 : -1.05, 0, 0.2).rotY(m ? -35 : 35);
          kneelingAngel(g, { h: 4.6, mirror: m });
          g.pop();
        }
      };
      if (g.near) pair();
      else g.withLod('far', pair);
      g.pop();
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
