/**
 * Конногвардейский манеж, the Horse Guards Riding Hall (G. Quarenghi, 1804–1807 [K]). Dossier:
 * docs/style/landmarks.md §4.4.
 *
 * Local frame: origin = the middle of the hall's box, +z = the long axis towards the show front (≈ 59°, the
 * end facing the Admiralty and the Alexander Garden), +x = 329° (Konnogvardeisky Boulevard side), −x = the
 * St Isaac's Square side with the side risalit.
 *
 * A long plain hall 139 × 35 m [M], eaves 13.1 m, a low gabled roof 4.5 m high [M]. The show is the end towards
 * +z: a deep portico of eight Tuscan-Doric columns [K] under a pediment that is the gable of the hall itself.
 * Walls a pale warm grey, columns and trim white: every daylight photograph of 2008–2016 (no yellow anywhere).
 *
 * From photographs (Commons, day 2016, dusk 2010, night 2012): the portico stands on a terrace of the pavement side, 1.17 m
 * high, faced with thin courses of split limestone under a granite coping, nine steps between two blocks in front, a
 * ramp down along each long wall (the plan is OSM's: `manege/plan.js`); the columns have bases of red granite; on the
 * roof over the ends and the top of the pediment three white statues on plastered pedestals: helmeted women in long robes, the
 * middle one with a spear. The long walls: ashlar with plain tall windows below, a string course, a blind arch with
 * a lunette above each window. In the portico a frieze of horsemen runs over the string course from pilaster to pilaster (no
 * lunette there), the ceiling is white with a sunk rosette in each bay; the metopes are grey between white triglyphs. The side risalit's pilasters are an estimate in Quarenghi's manner, not a survey.
 *
 * The marble Dioscuri on the terrace are a model of their own: `manege-dioscuri.js`.
 */
import { portico } from '../../../world/landmark/ext/isaac-admiralty/index.js';
import { hash01 } from '../../../world/landmark/ext/nevsky/russian.js';
import { TERRACE, STEPS, FLANKS, WIDE } from './manege/plan.js';

export const meta = {
  id: 'manege',
  name: 'Конногвардейский манеж',
  replaces: [-11284410],
  at: { e: -741.97, n: -562.87 },
  facing: 59.04,
  ground: 'curb',
  radius: 80,
  height: 19.2,
  // the street furniture on the terrace, and its retaining walls: the model draws them
  clear: [{ x: 1.3, z: 72, r: 17, props: true }, { x: 0.95, z: 63.5, r: 22.6, props: false, barriers: true }],
  flood: { color: '#FFF1DC', strength: 0.8 },
  studio: { detail: [-7, 4.5, 70, 24, -38, 5] },
};

const XL = -14.4, XR = 17.47; // the long walls (the St Isaac's side wall steps 1 m in OSM: taken as one line)
const CX = (XL + XR) / 2, HW = (XR - XL) / 2;
const ZS = -69.5, ZE = 69.5; // the ends of the outline
const ZW = 62.4; // the end wall behind the portico
const RX = -17.5, RZ0 = -7.0, RZ1 = 10.4; // the side risalit (St Isaac's side)
const EAVE = 13.1, ENT = 2.7, PLINTH = 0.8, RISE = 4.5;
const WALL_TOP = EAVE - ENT;
const LEDGE = 6.6; // the string course under the lunettes

/** The hall's ring, left to right seen from outside, starting at the portico end. */
function ring() {
  return [[XL, ZW], [XR, ZW], [XR, ZS], [XL, ZS], [XL, RZ0], [RX, RZ0], [RX, RZ1], [XL, RZ1]];
}

/** The two slopes of the roof over the hall, from the far end to the back of the portico's pediment. */
function gableRoof(g, z0, z1, over) {
  const xl = XL - over, xr = XR + over, y = EAVE - 0.02, top = EAVE + RISE;
  g.quad([xl, y, z1], [CX, top, z1], [CX, top, z0], [xl, y, z0]);
  g.quad([CX, top, z1], [xr, y, z1], [xr, y, z0], [CX, top, z0]);
}

/** A block `[x0, x1, z0, z1]` from `y0` to `y1`. */
const slab = (g, [x0, x1, z0, z1], y0, y1, open = 'b') => g.box({ w: x1 - x0, d: z1 - z0, h: y1 - y0, x: (x0 + x1) / 2, y: y0, z: (z0 + z1) / 2, open });

/** The terrace of the portico: walls of split limestone, a granite coping, the steps, the two ramps. */
function terrace(g, Q) {
  const C = 0.14, L = 0.05, T = TERRACE, W = WIDE, S = STEPS;
  const wall = [
    [FLANKS[0], 'btk'], [FLANKS[1], 'btk'],
    [[W.x0, W.x1, ZW, W.z1], 'btk'],
    [[W.x0, XL, W.z0, ZW], 'btrkf'], [[XR, W.x1, W.z0, ZW], 'btlkf'],
  ];
  g.ao(1).mat(Q.slabs);
  for (const [r, open] of wall) slab(g, r, 0, T - C, open);
  // the coping: every stone comes 5 cm over the wall, on the open sides only
  g.mat(Q.steps);
  const out = ([x0, x1, z0, z1], l, r, k, f) => [x0 - l, x1 + r, z0 - k, z1 + f];
  slab(g, out(FLANKS[0], L, 0, 0, L), T - C, T, 'k');
  slab(g, out(FLANKS[1], 0, L, 0, L), T - C, T, 'k');
  slab(g, out([W.x0, W.x1, ZW, W.z1], L, L, 0, 0), T - C, T, 'bk');
  slab(g, out([W.x0, XL, W.z0, ZW], L, 0, 0, 0), T - C, T, 'brkf');
  slab(g, out([XR, W.x1, W.z0, ZW], 0, L, 0, 0), T - C, T, 'blkf');
  // the coping of the wide part in front, either side of the flanks
  if (!g.far) for (const [x0, x1] of [[W.x0 - L, FLANKS[0][0] - L], [FLANKS[1][1] + L, W.x1 + L]]) slab(g, [x0, x1, W.z1, W.z1 + L], T - C, T, 'k');
  // the steps between the flanks
  const n = g.far ? 3 : S.n, run = (S.z1 - S.z0) / S.n * (S.n / n);
  for (let i = 0; i < n; i++) {
    const y0 = (T * i) / n, y1 = (T * (i + 1)) / n, z = S.z1 - i * run;
    g.quad([S.x0, y0, z], [S.x1, y0, z], [S.x1, y1, z], [S.x0, y1, z]);
    g.quad([S.x0, y1, z], [S.x1, y1, z], [S.x1, y1, z - run], [S.x0, y1, z - run]);
  }
  // the ramps down along the hall
  const zr = W.z0 - W.ramp;
  for (const [x0, x1, s] of [[W.x0 - L, XL, -1], [XR, W.x1 + L, 1]]) {
    g.mat(Q.steps);
    g.quad([x0, T, W.z0], [x1, T, W.z0], [x1, 0.01, zr], [x0, 0.01, zr]);
    if (g.far) continue;
    g.mat(Q.slabs);
    if (s < 0) g.quad([x0, 0, zr], [x0, 0, W.z0], [x0, T, W.z0], [x0, 0.01, zr]);
    else g.quad([x1, 0, W.z0], [x1, 0, zr], [x1, 0.01, zr], [x1, T, W.z0]);
  }
}

/** The statues of the roof: over the two corners of the front and over the top of the pediment. */
function roofStatues(g, k, Q) {
  const base = (w, d, h) => {
    g.mat(Q.trim).flood(1);
    g.box({ w, d, h: h - 0.22, open: 'b' });
    g.box({ w: w + 0.22, d: d + 0.22, h: 0.22, y: h - 0.22 });
  };
  const H = 2.75;
  const women = [
    // x, y of the foot, size of the pedestal, how she stands
    { x: XL + 0.9, y: EAVE + 0.05, w: 1.5, d: 1.9, h: 1.6, turn: -8, o: { seed: 31, robe: { kind: 'long', deep: 1.2, seed: 31 }, mantle: { wrap: 'swag', over: 'L' }, headdress: 'helmet', pose: { base: 'contrapposto', armR: [6, 12, 14], armL: [16, 26, 52] }, holdL: { type: 'sword' } } },
    { x: CX, y: EAVE + RISE - 0.15, w: 1.5, d: 1.5, h: 1.05, turn: 0, o: { seed: 32, robe: { kind: 'long', deep: 1.2, seed: 32 }, overfold: true, headdress: 'helmet', pose: { base: 'contrapposto', armR: [96, 44, 78], armL: [10, 16, 20] }, holdR: { type: 'spear', h: 1.5 } } },
    { x: XR - 0.9, y: EAVE + 0.05, w: 1.5, d: 1.9, h: 1.6, turn: 8, o: { seed: 33, robe: { kind: 'long', deep: 1.2, seed: 33 }, mantle: { wrap: 'swag', over: 'R' }, headdress: 'helmet', pose: { base: 'contrapposto', armR: [18, 22, 66], armL: [8, 14, 16] } } },
  ];
  for (const s of women) {
    g.push().at(s.x, s.y, ZE - 2.2);
    base(s.w, s.d, s.h);
    g.at(0, s.h, 0).rotY(s.turn);
    g.mat(Q.statue).flood(1.1);
    if (g.far) g.box({ w: 0.75, d: 0.6, h: H, open: 'b' });
    else if (g.mid) g.withLod('far', () => g.figure({ h: H, female: true, ...s.o }));
    else g.figure({ h: H, female: true, detail: 'medium', plinth: 0.08, ...s.o });
    g.pop();
  }
}

/** The hall's walls, cornice and the side risalit. */
function hall(g, k, Q) {
  g.mat(Q.wall).flood(1).ao(1);
  const near = !g.far;
  g.facade({
    path: ring(),
    closed: true,
    y: 0,
    bay: 9.4,
    margin: 1.6,
    plinth: { h: PLINTH, proj: 0.15, mat: Q.plinth },
    storeys: near
      ? [
          { h: LEDGE - PLINTH, mat: Q.ashlar, window: { w: 1.75, h: 3.5, sill: 0.9, bars: [4, 7], lit: 0.15 }, belt: { h: 0.34, proj: 0.16 } },
          { h: WALL_TOP - LEDGE, mat: Q.wall, window: { w: 4.4, h: 2.45, sill: 0.42, head: 'round', keystone: true, surround: { type: 'band', w: 0.36 }, bars: [7, 3], lit: 0.15 } },
        ]
      : [{ h: LEDGE - PLINTH, mat: Q.wall, window: { w: 1.75, h: 3.5, sill: 0.9 } }, { h: WALL_TOP - LEDGE, mat: Q.wall, window: { w: 4.4, h: 2.45, sill: 0.42, head: 'round' } }],
    trimMat: Q.trim,
    segments: { 0: { bays: 7, margin: 1.4 }, 4: { blank: true }, 6: { blank: true }, 5: { bays: 3, margin: 1.2 } },
    each: ({ seg, bay, bays, storey }) => {
      if (seg === 0) {
        // the end wall in the portico: the great door in the middle, the rest blank (its frieze: `porticoWall`)
        return storey === 0 && bay === 3 ? { door: { w: 2.4, h: 4.6 } } : null;
      }
      if (seg === 5) {
        // the side entrance: the bays of the risalit are narrow
        if (storey === 0 && bay === 1) return { door: { w: 2.6, h: 4.0 } };
        if (storey === 1) return { w: 2.2, h: 2.3, sill: 0.5, head: 'round', keystone: true, surround: { type: 'band', w: 0.25 }, bars: [4, 3], lit: 0.15 };
      }
      return undefined;
    },
    order: near ? { order: 'tuscan', type: 'pilaster', from: 0, to: 1, where: (j, bays, seg) => seg === 5 } : undefined,
    cornice: { h: ENT, proj: 1.0, entablature: true, order: 'doric', dentils: false, triglyphs: g.near, friezeMat: Q.wall },
  });
}

/**
 * What the portico `P` (its measures) holds: the frieze of horsemen on the wall, the cornice over the door, the ceiling
 * with a rosette in each bay, the triglyphs of its front as real stone.
 */
function porticoWall(g, k, Q, P) {
  const w = (P.xs[7] - P.xs[0]) / 7, y0 = LEDGE + 0.62, h = 2.5, pil = 1.25;
  g.mat(Q.trim).flood(1).ao(1);
  // over the door: a shelf on two brackets
  g.box({ w: 3.6, h: 0.26, d: 0.42, x: CX, y: 5.62, z: ZW + 0.21, open: 'k' });
  for (const s of [-1, 1]) g.box({ w: 0.26, h: 0.62, d: 0.26, x: CX + s * 1.5, y: 5.0, z: ZW + 0.13, open: 'kt' });
  for (let i = 0; i < 7; i++) {
    const x = (P.xs[i] + P.xs[i + 1]) / 2, L = w - pil;
    g.mat(Q.trim);
    g.box({ w: L, h: 0.16, d: 0.14, x, y: y0 - 0.16, z: ZW + 0.07, open: 'k' });
    g.box({ w: L, h: 0.2, d: 0.2, x, y: y0 + h, z: ZW + 0.1, open: 'k' });
    if (g.near) horsemen(g, Q, x, y0, L, h, 41 + i * 7);
    // the ceiling: a beam over each column, between them a sunk square with a rosette
    const zc = (ZW + P.front) / 2, yc = P.colTop, d = P.front - ZW - 0.6;
    g.mat(Q.trim).ao(0.7);
    if (i > 0) g.box({ w: 1.05, h: 0.24, d, x: P.xs[i], y: yc - 0.24, z: zc, open: 't' });
    if (!g.near) continue;
    const a = 1.36, b = 0.62;
    for (const [bw, bd, dx, dz] of [[2 * a, 0.12, 0, a], [2 * a, 0.12, 0, -a], [0.12, 2 * a, a, 0], [0.12, 2 * a, -a, 0], [2 * b, 0.1, 0, b], [2 * b, 0.1, 0, -b], [0.1, 2 * b, b, 0], [0.1, 2 * b, -b, 0]]) g.box({ w: bw, h: 0.07, d: bd, x: x + dx, y: yc - 0.07, z: zc + dz, open: 't' });
    g.mat(Q.shade).ao(0.8).box({ w: 2 * b, h: 0.02, d: 2 * b, x, y: yc - 0.02, z: zc, open: 't' });
    g.mat(Q.trim).ao(0.85);
    for (let q = 0; q < 8; q++) g.ball({ r: 0.15, x: x + Math.cos((q * Math.PI) / 4) * 0.3, y: yc - 0.05, z: zc + Math.sin((q * Math.PI) / 4) * 0.3, segments: 6, rings: 4 });
    g.ball({ r: 0.17, x, y: yc - 0.07, z: zc, segments: 8, rings: 4 });
  }
  g.ao(1);
  if (!g.near) return;
  // the triglyphs of the front: three shanks under a band
  const run = P.xr - P.xl, n = 29, tw = 0.62;
  const one = g.part((p) => {
    p.mat(Q.trim).flood(1.2);
    p.box({ w: tw, h: P.friezeH, d: 0.04, z: 0.02, open: 'kbt' });
    for (const s of [-1, 0, 1]) p.box({ w: tw * 0.23, h: P.friezeH * 0.86, d: 0.05, x: s * tw * 0.345, z: 0.065, open: 'kbt' });
    p.box({ w: tw + 0.04, h: P.friezeH * 0.14, d: 0.1, y: P.friezeH * 0.86, z: 0.05, open: 'kt' });
  });
  for (let i = 0; i < n; i++) g.put(one, P.xl + tw / 2 + 0.02 + (i * (run - tw - 0.04)) / (n - 1), P.friezeY, P.zf);
}

/** A panel of the frieze: horsemen at the gallop, one behind the other, a man on foot between them. */
function horsemen(g, Q, x, y, w, h, seed) {
  const n = 2, dir = seed % 2 ? 1 : -1;
  g.mat(Q.wall).ao(0.9).box({ w, h, d: 0.02, x, y, z: ZW + 0.01, open: 'k' });
  g.mat(Q.relief).ao(1);
  g.withLod('mid', () => {
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n - 0.5, k = hash01(seed, i), rear = (i + (seed >> 1)) % 2 === 0;
      g.push().at(x + u * w * 0.94 - dir * 0.12, y + 0.03, ZW + 0.05).scale(1, 1, 0.26).rotY(dir * (82 - 14 * k));
      g.rider({ h: h * 0.55, pose: rear ? 'levade' : 'prance', rider: { h: h * 0.56, robe: 'short', helmet: k > 0.4, cloak: k > 0.55, pose: { base: 'ride', armR: k > 0.5 ? [120, 40, 40] : [60, 30, 60] } } });
      g.pop();
    }
    g.push().at(x + dir * w * 0.02, y + 0.03, ZW + 0.05).scale(1, 1, 0.24).rotY(dir * 60);
    g.figure({ h: h * 0.8, pose: seed % 3 ? 'stride' : 'victory', robe: 'short', helmet: seed % 4 > 1, detail: 'low' });
    g.pop();
  });
}

/** The side risalit's pediment, over its front face (the face looks to −x). */
function risalitPediment(g, k, Q) {
  g.push().at(RX, EAVE, (RZ0 + RZ1) / 2).rotY(-90);
  g.mat(Q.wall);
  k.pediment(g, { w: RZ1 - RZ0 + 0.6, x: 0, y: 0, z: 0.05, rise: 2.4, depth: XL - RX + 0.9, roofMat: Q.roof, tympanumMat: Q.wall });
  g.pop();
}

export function build(k, env) {
  const g = k.geo(env);
  const M = k.M;
  const Q = {
    wall: k.mat(k.KIND.plaster, '#DCD7D0'),
    trim: k.mat(k.KIND.plaster, '#F6F3EC'),
    plinth: M.granitePinkBlocks,
    ashlar: k.withPattern(k.mat(k.KIND.plaster, '#DCD7D0'), 'ashlar', 52),
    statue: k.mat(k.KIND.plaster, '#EFEBE0'),
    slabs: k.mat(k.KIND.porous, '#CBC4B5', { pattern: 'brick', param: 45, flood: 0.12 }),
    base: k.mat(k.KIND.stone, '#A0786C', { flood: 0.25 }),
    relief: k.mat(k.KIND.plaster, '#E9E5DD'),
    shade: k.mat(k.KIND.plaster, '#8F8A84'),
    roof: M.roofGrey,
    // at night the lamps stand behind the columns: the wall and the pediment shine, the columns stand darker before them
    col: k.mat(k.KIND.plaster, '#F6F3EC', { flood: 0.4 }),
    steps: k.mat(k.KIND.stone, '#ADA69F', { flood: 0.12 }),
  };

  hall(g, k, Q);

  /* the roof: two slopes from the far end to the portico; the far end closed by a plain pediment */
  g.mat(Q.roof).flood(0);
  gableRoof(g, ZS - 0.6, ZW + 0.05, 1.0);
  g.mat(Q.wall).flood(1);
  g.push().at(CX, EAVE, ZS).rotY(180);
  k.pediment(g, { w: 2 * HW + 1.6, x: 0, y: 0, z: 0.05, rise: RISE, depth: 0, tympanumMat: Q.wall });
  g.pop();
  if (!g.far) risalitPediment(g, k, Q);

  /* the portico: eight Tuscan columns, a second pair behind the corners, the hall's gable as its pediment */
  g.mat(Q.trim).flood(1.2);
  const cw = 2 * HW - 2.6;
  const P = portico(g, k, {
    order: 'tuscan',
    x: CX,
    y: 0,
    floor: TERRACE,
    z: ZW,
    w: cw,
    n: 8,
    h: WALL_TOP - TERRACE,
    d: 1.36,
    depth: ZE - 1.2 - ZW,
    steps: 0,
    colMat: Q.col,
    capMat: Q.col,
    baseMat: Q.base,
    rows: [{ dz: (ZE - 1.2 - ZW) / 2, idx: [0, 7] }],
    pilasters: true,
    pilasterMat: Q.trim,
    entablature: { h: ENT, proj: 1.0, order: 'doric', friezeMat: Q.wall },
    ceilingMat: Q.trim,
    pediment: { rise: RISE, tympanumMat: Q.wall },
    roofMat: Q.roof,
  });
  if (!g.far) porticoWall(g, k, Q, P);
  terrace(g, Q);
  roofStatues(g, k, Q);
  return g;
}

/** Walls of the hall, the terrace with its steps and ramps, the columns; the roof is walkable. */
export function collision(c) {
  c.ring(ring(), 0, EAVE);
  c.floor(ring(), EAVE);
  const T = TERRACE, W = WIDE, S = STEPS, run = (S.z1 - S.z0) / S.n;
  const rect = (x0, x1, z0, z1) => [[x0, z1], [x1, z1], [x1, z0], [x0, z0]];
  for (const [x0, x1, z0, z1] of FLANKS) c.box({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: x1 - x0, d: z1 - z0, y0: 0, y1: T });
  c.floor(rect(W.x0, W.x1, ZW, W.z1), T);
  c.floor(rect(W.x0, XL, W.z0, ZW), T);
  c.floor(rect(XR, W.x1, W.z0, ZW), T);
  // the walls of the wide part: its front beside the flanks, its two sides
  c.wall([W.x0, W.z0], [W.x0, W.z1], 0, T);
  c.wall([W.x0, W.z1], [FLANKS[0][0], W.z1], 0, T);
  c.wall([FLANKS[1][1], W.z1], [W.x1, W.z1], 0, T);
  c.wall([W.x1, W.z1], [W.x1, W.z0], 0, T);
  for (let i = 0; i < S.n; i++) {
    const z = S.z1 - i * run;
    c.box({ x: (S.x0 + S.x1) / 2, z: (z + S.z0) / 2, w: S.x1 - S.x0, d: z - S.z0, y0: (T * i) / S.n, y1: (T * (i + 1)) / S.n });
  }
  const zr = W.z0 - W.ramp;
  for (const [x0, x1] of [[W.x0, XL], [XR, W.x1]]) c.ramp([x0, T, W.z0], [x1, T, W.z0], [x1, 0, zr], [x0, 0, zr]);
  const cw = 2 * HW - 2.6, front = ZE - 1.2;
  for (let i = 0; i < 8; i++) c.cylinder({ x: CX - cw / 2 + (cw * i) / 7, z: front, r: 0.7, y0: 0, y1: EAVE, n: 8, top: false });
}
