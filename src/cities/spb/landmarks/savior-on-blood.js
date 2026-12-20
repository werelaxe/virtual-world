/**
 * Спас на Крови — the Church of the Resurrection of Christ (1883–1907, Alfred Parland). Dossier:
 * docs/style/landmarks.md §3.8; night: life.md §10.2 (neutral white 4000 K so the domes keep their colours).
 *
 * Local frame: origin = the axis of the central tent on the ground (OSM 28966446); +z = 282°, towards the bell
 * tower and the Griboedov Canal (the west end); +x = 192° (south, the Mikhailovsky Garden side is −z, the altar);
 * −x = north.
 *
 * Plan, fitted to the OSM outline (57.9 × 39.4 m): the main cube x ±14.6, z −12.6..17.2; three apses to the east
 * (the central one a half circle of r 9.5 round (0, −19), the side ones quarter circles of r 4.6 round
 * (±10, −14.5)); the bell tower 14 × 14 m round (0.5, 22.3) standing out into the canal to z = 29.3; the two
 * porches on its north and south sides (8 × 8 m, x ±7..±15 from the tower axis) with their steps outside.
 * The four corner domes stand on a square of ±8.5 m round the tent axis, the gilded apse domes at (0, −24) and
 * (±10.2, −16) (positions from the OSM building parts).
 *
 * Heights (tent with cross 81 m [S:W], bell tower 62.5 m [K], corner domes ≈ 50 m, apses ≈ 22 m [E] from the
 * dossier; the rest [E]): granite plinth 1.5; cube cornice 22.4 with kokoshniks to 30.6; tent drum 24–37,
 * kokoshniks to 39.6, brick tent to 69.6, lantern, twisted enamel onion and cross to 81; corner drums to 38.4,
 * onions and crosses to 49.2; bell tower shaft to 31, open octagonal belfry to 39.6, kokoshniks, small drum to 46,
 * gilded onion to 58.3, cross to 62.5; porches to 10.6, tiled tents to 18.6, eagles to 20.4.
 */
import { kitOrder } from '../../../world/landmark/ext/nevsky/common.js';
import { RU, ENAMEL, onion, tiledTent, nalichnik, tileBand, mosaic, coatsOfArms, keelArm, kubyshka, arcadeFrieze, insets, kok, kokRing } from '../../../world/landmark/ext/nevsky/russian.js';

export const meta = {
  id: 'savior-on-blood',
  name: 'Спас на Крови',
  replaces: [28966446],
  at: { e: 730.4, n: 114.44 },
  facing: 282,
  ground: 'curb',
  radius: 45,
  height: 81,
  clear: [
    { x: 0.5, z: 22.3, r: 9, props: ['bench', 'bollard'] },
    { x: 0.5 + 17, z: 21.5, r: 4, props: true, barriers: true },
    { x: 0.5 - 17, z: 21.5, r: 4, props: true, barriers: true },
  ],
  flood: { color: '#FFF0DE', strength: 1.0 },
  studio: { detail: [0.5, 24, 22, 34, 30, 12] },
};

/* --------------------------------------------------------------------------------------------- plan */

const BX = 0.5; // axis of the west group: bell tower and porches
const PL = 1.5; // top of the granite plinth = floor
const CX = 14.6, CE = -12.6, CW = 17.2; // main cube: half width, east and west walls
const CORN = 22.4; // top of the main cornice = foot of the kokoshniks
const LIS = [-12.6, -4.4, 4.4, 12.6, 17.2]; // pilaster strips on the north and south fronts (z)
const TW = { x0: BX - 7, x1: BX + 7, z0: 15.3, z1: 29.3, zc: 22.3, top: 31 }; // bell tower shaft
const BEL = { r: 6.2, y0: 31, y1: 39.6 }; // octagonal belfry (radius to the corners)
const POR = { in: 7, out: 15, z0: 17.4, z1: 25.6, top: 10.2 }; // porch, x from the tower axis
const APSE = { c: [0, -19], r: 9.5, top: 19.2 };
const SIDE_APSE = { c: [10, -14.5], r: 4.6, top: 16.2 };
const CORNER = 8.5;

/** Points of an arc round `c` of radius `r` from `a0` to `a1` degrees (from +z towards +x). */
function arc(c, r, a0, a1, n) {
  const out = [];
  for (let i = 0; i <= n; i++) {
    const a = ((a0 + ((a1 - a0) * i) / n) * Math.PI) / 180;
    out.push([c[0] + r * Math.sin(a), c[1] + r * Math.cos(a)]);
  }
  return out;
}

/** Plan of the central apse (with its straight part back to the cube), grown by `d`. */
function apsePlan(n, d = 0) {
  const r = APSE.r + d;
  return [[r, CE + 0.01], ...arc(APSE.c, r, 90, 270, n), [-r, CE + 0.01]];
}

/** Plan of a side apse (`s` = +1 south, −1 north), grown by `d`. */
function sideApsePlan(s, n, d = 0) {
  const c = [s * SIDE_APSE.c[0], SIDE_APSE.c[1]];
  const r = SIDE_APSE.r + d;
  const pts = [[s * (APSE.r - 0.2), CE + 0.01], [s * (CX + d), CE + 0.01], ...arc(c, r, s > 0 ? 90 : 270, 180, n), [s * (APSE.r - 0.2), c[1] - r]];
  return s > 0 ? pts : pts.reverse();
}

/* ----------------------------------------------------------------------------------------- materials */

function materials(k) {
  const K = k.KIND, P = k.PATTERN;
  const glazed = (hex) => k.mat(K.glazed, hex);
  const Q = {
    brick: k.mat(K.brick, RU.brick, { pattern: P.brick, param: 38 }),
    brickDark: k.mat(K.brick, RU.brickDark, { pattern: P.brick, param: 38 }),
    trim: k.mat(K.stone, RU.trim),
    dentils: k.mat(K.stone, RU.trim, { pattern: P.dentils, param: 24 }),
    granite: k.mat(K.polished, RU.granite, { pattern: P.ashlar, param: 50 }),
    tablet: k.mat(K.polished, RU.redGranite),
    letters: k.mat(K.gold, '#C9A23A'),
    green: glazed(RU.green),
    ochre: glazed(RU.ochre),
    blue: glazed(RU.blue),
    white: glazed(RU.white),
    yellow: glazed(RU.yellow),
    gold: k.M.gold,
    mosaicGold: glazed(RU.mosaicGold),
    roof: k.mat(K.roof, '#4E6A5C', { pattern: P.seams, param: 50 }),
    glass: k.M.glass,
    dark: k.mat(K.flat, '#1E1B19'),
    bronze: k.M.bronze,
    wood: k.mat(K.wood, '#4A2E22', { pattern: P.planks, param: 12 }),
    // average colours of the tiled tents, for the far level
    tentFar: k.mat(K.brick, '#99846D'),
    porchFar: glazed('#90A38B'),
  };
  Q.enamel = { blue: Q.blue, green: Q.green, white: Q.white, gold: Q.gold };
  Q.mosaic = {
    ground: Q.mosaicGold,
    halo: glazed('#E8C25A'),
    skin: k.mat(K.flat, '#D8B89A'),
    white: glazed('#EDE7DA'),
    red: glazed('#9E2B25'),
    blue: glazed('#2F4F8F'),
    green: glazed('#3E7A55'),
    dark: k.mat(K.flat, '#2E2622'),
  };
  Q.coats = {
    frame: Q.gold,
    fields: [glazed('#C9A245'), glazed('#B23A2E'), glazed('#2F5FA8'), glazed('#3E8E63'), glazed('#BDB8AC'), glazed('#C9A245')],
    charges: [glazed('#2A2420'), glazed('#EDE7DA'), glazed('#C9A245'), glazed('#B23A2E')],
  };
  Q.win = { trim: Q.trim, glass: Q.glass, field: Q.green };
  Q.winOchre = { trim: Q.trim, glass: Q.glass, field: Q.ochre };
  return Q;
}

/* ------------------------------------------------------------------------------------- facade frames */

/**
 * Draw `fn` on a face of the cube: `face` 'n', 's', 'e', 'w'. In `fn` the wall is the plane z = 0 facing +z,
 * x runs left to right seen from outside; `u(z)` / `u(x)` converts a model coordinate along the face.
 */
function onFace(g, face, fn) {
  g.push();
  if (face === 'n') g.at(-CX, 0, 0).rotY(-90);
  else if (face === 's') g.at(CX, 0, 0).rotY(90);
  else if (face === 'e') g.at(0, 0, CE).rotY(180);
  else g.at(0, 0, CW);
  // along-face coordinate of a model z (north, south) or x (east, west)
  const u = face === 'n' ? (z) => z : face === 's' ? (z) => -z : face === 'e' ? (x) => -x : (x) => x;
  fn(u);
  g.pop();
}

/* ------------------------------------------------------------------------------------------ plinth */

function plinth(g, k, Q) {
  g.mat(Q.granite).flood(0.6);
  const d = 0.35;
  g.prism({ pts: [[-CX - d, CE - d], [CX + d, CE - d], [CX + d, CW + d], [-CX - d, CW + d]], y0: 0, y1: PL, bottom: false });
  const n = g.seg(24, 12, 6);
  g.prism({ pts: apsePlan(n, d), y0: 0, y1: PL, bottom: false, smooth: !g.far });
  for (const s of [-1, 1]) g.prism({ pts: sideApsePlan(s, g.seg(10, 6, 3), d), y0: 0, y1: PL, bottom: false });
  g.box({ w: TW.x1 - TW.x0 + 2 * d, d: TW.z1 - TW.z0 + d, x: BX, z: (TW.z0 + TW.z1 + d) / 2, y: 0, h: PL, open: 'b' });
  if (g.far) return;
  // a moulded cap on the plinth
  g.mat(Q.trim);
  for (const s of [-1, 1]) {
    g.box({ w: 0.5, h: 0.18, d: CW - CE + 0.7, x: s * (CX + 0.1), y: PL - 0.02, z: (CE + CW) / 2, open: 'b' });
  }
  // the twenty dark red granite tablets with gilded lines, on the plinth
  const spots = [];
  for (const s of [-1, 1]) {
    for (const z of [-9.5, -6, 2.5, 6, 9.5]) spots.push(['side', s, z]);
    for (const a of [125, 160]) spots.push(['sideApse', s, a]);
  }
  for (const a of [126, 162, 198, 234]) spots.push(['apse', 0, a]);
  for (const x of [-4.4, 5.4]) spots.push(['tower', 0, x]);
  for (const [kind, s, v] of spots) {
    g.push();
    if (kind === 'side') g.at(s * (CX + d), 0, v).rotY(s * 90);
    else if (kind === 'apse') g.at(APSE.c[0], 0, APSE.c[1]).rotY(v).at(0, 0, APSE.r + d);
    else if (kind === 'sideApse') g.at(s * SIDE_APSE.c[0], 0, SIDE_APSE.c[1]).rotY(s > 0 ? v : 360 - v).at(0, 0, SIDE_APSE.r + d);
    else g.at(v, 0, TW.z1 + d);
    g.mat(Q.tablet);
    g.box({ w: 1.3, h: 0.95, d: 0.08, y: 0.3, z: 0.04, open: 'k' });
    if (g.near) {
      g.mat(Q.letters);
      for (let i = 0; i < 4; i++) {
        const y = 1.05 - i * 0.18, w = i === 0 ? 0.7 : 1.0;
        g.quad([-w / 2, y, 0.085], [w / 2, y, 0.085], [w / 2, y + 0.05, 0.085], [-w / 2, y + 0.05, 0.085]);
      }
    }
    g.pop();
  }
}

/* -------------------------------------------------------------------------------------------- cube */

/** Window bays of the north and south fronts: [z of the middle, count, spacing]. */
const BAYS = [
  [-8.5, 2, 3.5],
  [0, 3, 2.55],
  [8.5, 2, 3.5],
  [14.9, 1, 0],
];
const TIERS = [
  { y: 3.4, h: 4.6, w: 1.5 },
  { y: 10.4, h: 4.2, w: 1.4 },
  { y: 16.8, h: 3.3, w: 1.2 },
];

function cube(g, k, Q) {
  g.mat(Q.brick).flood(1);
  g.prism({ pts: [[-CX, CE], [CX, CE], [CX, CW], [-CX, CW]], y0: PL, y1: CORN, top: false, bottom: false });
  for (const face of ['n', 's']) {
    onFace(g, face, (u) => {
      const zs = LIS.map(u);
      if (!g.far) {
        // pilaster strips with stone capitals and bases
        g.mat(Q.brick);
        for (const z of zs) g.box({ w: 1.1, h: CORN - 0.5 - PL, d: 0.4, x: z, y: PL, z: 0.2, open: 'kb' });
        g.mat(Q.trim);
        for (const z of zs) {
          g.box({ w: 1.3, h: 0.35, d: 0.55, x: z, y: CORN - 0.85, z: 0.27, open: 'k' });
          g.box({ w: 1.3, h: 0.3, d: 0.55, x: z, y: PL, z: 0.27, open: 'k' });
        }
        // string courses over the first and second tier, a tile band and the main cornice
        const a = Math.min(...zs) - 0.7, b = Math.max(...zs) + 0.7;
        for (const y of [9.35, 15.95]) g.box({ w: b - a, h: 0.28, d: 0.55, x: (a + b) / 2, y, z: 0.27, open: 'k' });
        tileBand(g, { x0: a + 0.7, x1: b - 0.7, y: 21.0, h: 0.5, z: 0, mats: [Q.green, Q.ochre], rows: 2 });
        if (g.near) {
          // blind arcading under the cornice, between the pilaster strips
          g.mat(Q.trim);
          const sorted = zs.slice().sort((p, q) => p - q);
          for (let i = 0; i + 1 < sorted.length; i++) arcadeFrieze(g, { x0: sorted[i] + 0.6, x1: sorted[i + 1] - 0.6, y: 20.35, z: 0, w: 0.75 });
          // glazed lozenges up the pilaster strips and in panels under the windows
          const pts = [];
          for (const z of zs) for (let y = 2.6; y < 20; y += 1.6) if (Math.abs(y - 9.5) > 0.6 && Math.abs(y - 16.1) > 0.6) pts.push([z, y]);
          insets(g, { pts, z: 0.4, s: 0.2, mats: [Q.green, Q.ochre, Q.blue] });
          g.mat(Q.brickDark);
          for (const [zc, n, sp] of BAYS) {
            for (let i = 0; i < n; i++) {
              const x = u(zc + (i - (n - 1) / 2) * sp), hw = n === 1 ? 0.75 : 0.9;
              for (const y of [1.9, 8.95 - 0.2]) {
                if (y > 2) continue;
                g.quad([x - hw, y, 0.015], [x + hw, y, 0.015], [x + hw, y + 1.0, 0.015], [x - hw, y + 1.0, 0.015]);
              }
            }
          }
          const lp = [];
          for (const [zc, n, sp] of BAYS) for (let i = 0; i < n; i++) lp.push([u(zc + (i - (n - 1) / 2) * sp), 2.4]);
          insets(g, { pts: lp, z: 0.02, s: 0.32, mats: [Q.green, Q.ochre] });
          g.mat(Q.brick);
        }
      }
      cornice(g, Q, Math.min(...zs) - 0.7, Math.max(...zs) + 0.7);
      // windows
      for (const [zc, n, sp] of BAYS) {
        for (let i = 0; i < n; i++) {
          const x = u(zc + (i - (n - 1) / 2) * sp);
          for (let t = 0; t < TIERS.length; t++) {
            const T = TIERS[t];
            nalichnik(g, k, { x, y: T.y, w: n === 1 ? T.w * 0.85 : T.w, h: n === 1 ? T.h * 0.9 : T.h, z: 0, mats: t === 1 ? Q.winOchre : Q.win });
          }
        }
      }
      if (g.far) {
        // dark windows on the brick
        g.mat(Q.dark);
        for (const [zc, n, sp] of BAYS) {
          for (let i = 0; i < n; i++) {
            const x = u(zc + (i - (n - 1) / 2) * sp);
            g.quad([x - 0.7, 3.4, 0.05], [x + 0.7, 3.4, 0.05], [x + 0.7, 20.2, 0.05], [x - 0.7, 20.2, 0.05]);
          }
        }
      }
    });
  }
  // east and west: cornice; west windows above the porch roofs
  onFace(g, 'e', () => cornice(g, Q, -CX - 0.7, CX + 0.7));
  onFace(g, 'w', () => {
    cornice(g, Q, -CX - 0.7, CX + 0.7);
    for (const s of [-1, 1]) {
      const x = BX + s * 11;
      nalichnik(g, k, { x, y: 16.8, w: 1.2, h: 3.3, z: 0, mats: Q.win });
    }
  });
}

/** The main cornice: a stepped stone band with a dentil course, from `a` to `b` along the face. */
function cornice(g, Q, a, b) {
  g.mat(Q.trim);
  if (g.far) {
    g.box({ w: b - a, h: 0.7, d: 0.6, x: (a + b) / 2, y: CORN - 0.7, z: 0.3, open: 'k' });
    return;
  }
  g.box({ w: b - a, h: 0.25, d: 0.5, x: (a + b) / 2, y: CORN - 0.85, z: 0.25, open: 'k' });
  g.mat(Q.dentils);
  g.box({ w: b - a, h: 0.25, d: 0.62, x: (a + b) / 2, y: CORN - 0.6, z: 0.31, open: 'k' });
  g.mat(Q.trim);
  g.box({ w: b - a + 0.3, h: 0.35, d: 0.85, x: (a + b) / 2, y: CORN - 0.35, z: 0.42, open: 'k' });
}

/* ---------------------------------------------------------------------------------- kokoshnik crown */

/** Kokoshniks crowning the cube, per face: [u middle, w, h, mosaic scene or null, keel arm depth]. */
function crownSpec(face) {
  const big = 8.6;
  if (face === 'n') return [[-8.5, 7.4, 5.4, 'saint'], [0, big, 8.2, 'resurrection', 9.4], [8.5, 7.4, 5.4, 'saint'], [14.9, 4.0, 3.4, null]];
  if (face === 's') return [[8.5, 7.4, 5.4, 'saint'], [0, big, 8.2, 'glory', 9.4], [-8.5, 7.4, 5.4, 'saint'], [-14.9, 4.0, 3.4, null]];
  if (face === 'e') return [[-8.5, 7.4, 5.4, 'saint'], [0, big, 8.2, 'saint', 7.4], [8.5, 7.4, 5.4, 'saint']];
  return [[BX - 10.8, 6.2, 4.6, 'saint'], [BX + 10.8, 6.2, 4.6, 'saint']];
}

function crown(g, k, Q) {
  for (const face of ['n', 's', 'e', 'w']) {
    onFace(g, face, () => {
      let i = 0;
      for (const [x, w, h, scene, arm] of crownSpec(face)) {
        i++;
        if (g.far && !arm) continue;
        // the gable: stone rim, brick field, a mosaic in it
        g.mat(Q.trim);
        kok(g, k, { w, h, depth: 0.55, x, y: CORN, z: 0.35, type: 'keel', fieldMat: Q.brick, back: !arm });
        if (scene) {
          const cy = CORN + h * 0.36, s = 0.62;
          const outline = k.kokoshnikOutline(w, h, 'keel', g.seg(12, 6, 3)).map((p) => [x + p[0] * s, cy + (CORN + p[1] - cy) * s]);
          const yb = cy + (CORN - cy) * s;
          mosaic(g, {
            outline,
            z: 0.25,
            scene,
            m: Q.mosaic,
            box: [x - w * 0.27, yb + 0.15, x + w * 0.27, yb + h * 0.5],
            robe: i % 2 ? Q.mosaic.red : Q.mosaic.blue,
            mantle: i % 2 ? Q.mosaic.blue : Q.mosaic.green,
          });
        }
        if (arm) {
          g.mat(Q.roof).flood(0.5);
          keelArm(g, k, { x, w: w - 0.3, h: h - 0.25, y: CORN, z0: -arm, z1: -0.15 });
          g.flood(1);
        }
      }
    });
  }
}

/* -------------------------------------------------------------------------------------------- roof */

function roof(g, k, Q) {
  g.mat(Q.roof).flood(0.5);
  // the west arm of the cross runs from the bell tower to the tent
  keelArm(g, k, { x: 0, w: 8.3, h: 7.95, y: CORN, z0: 5, z1: TW.z0 });
  g.wedge({ w: 2 * CX + 0.8, d: CW - CE + 0.8, h: 5, x: 0, y: CORN - 0.05, z: (CE + CW) / 2, hip: CX + 0.4, open: 'b' });
  g.flood(1);
}

/* -------------------------------------------------------------------------------------------- tent */

function tent(g, k, Q) {
  const R = 6.5, ap = R * Math.cos(Math.PI / 8);
  g.mat(Q.brick).flood(1.1);
  g.lathe({ profile: [[R, 24], [R, 37]], sides: 8 });
  if (!g.far) {
    g.mat(Q.trim);
    g.lathe({ profile: [[R + 0.12, 27.0], [R + 0.12, 27.35]], sides: 8 });
    g.lathe({ profile: [[R, 36.4], [R + 0.25, 36.6], [R + 0.25, 37.2], [R - 0.3, 37.25]], sides: 8 });
    for (let i = 0; i < 8; i++) {
      g.push().rotY(i * 45);
      nalichnik(g, k, { x: 0, y: 28.6, w: 1.35, h: 5.4, z: ap, mats: i % 2 ? Q.winOchre : Q.win });
      g.pop();
    }
    kokRing(g, k, { r: ap + 0.05, n: 8, h: 2.6, y: 37.2, rows: 2, mat: Q.trim, fieldMat: Q.green });
  } else {
    g.mat(Q.dark);
    for (let i = 0; i < 8; i++) {
      g.push().rotY(i * 45);
      g.quad([-0.65, 28.6, ap + 0.05], [0.65, 28.6, ap + 0.05], [0.65, 34, ap + 0.05], [-0.65, 34, ap + 0.05]);
      g.pop();
    }
  }
  // the tent: brick with white rolls on its edges and rows of little kokoshnik dormers
  const y0 = 39.4, h = 30.2, r0 = 6.1, r1 = 1.45;
  // brick faced with a harlequin of glazed tiles, white rolls on the edges
  tiledTent(g, { sides: 8, r: r0, rTop: r1, y: y0, h, cols: 3, rows: 16, mats: [Q.brick, Q.white, Q.green, Q.brick], farMat: Q.tentFar, farRows: 4, edgeMat: Q.trim, edgeR: 0.14 });
  if (g.far) {
    g.mat(Q.brick);
    g.lathe({ profile: [[r1, y0 + h], [0, y0 + h + 0.01]], sides: 8 });
  }
  if (g.near) {
    g.mat(Q.trim);
    const ca = Math.cos(Math.PI / 8);
    const part = g.part((p) => p.kokoshnik({ w: 1.25, h: 1.5, depth: 0.7, type: 'keel', fieldMat: Q.dark, back: true }));
    for (const [t, w] of [[0.1, 1], [0.32, 0.82], [0.53, 0.64]]) {
      const rr = (r0 + (r1 - r0) * t) * ca;
      for (let i = 0; i < 8; i++) {
        g.push().rotY(i * 45 + (t > 0.3 && t < 0.4 ? 0 : 0)).at(0, y0 + h * t, rr + 0.05).scale(w);
        g.stamp(part);
        g.pop();
      }
    }
  }
  // lantern, the twisted enamel onion and the cross
  const ly = y0 + h;
  g.mat(Q.brick);
  g.lathe({ profile: [[1.55, ly - 0.2], [1.55, ly + 3.0]], sides: 8 });
  g.mat(Q.trim);
  g.lathe({ profile: [[1.55, ly + 2.8], [1.78, ly + 3.0], [1.78, ly + 3.3], [1.2, ly + 3.4]], sides: 8 });
  if (!g.far) {
    g.mat(Q.dark);
    for (let i = 0; i < 8; i++) {
      g.push().rotY(i * 45);
      const z = 1.55 * Math.cos(Math.PI / 8) + 0.03;
      g.quad([-0.22, ly + 0.6, z], [0.22, ly + 0.6, z], [0.22, ly + 2.2, z], [-0.22, ly + 2.2, z]);
      g.pop();
    }
  }
  g.flood(1.4);
  onion(g, { r: 1.25, bulge: 1.6, h: 5.6, y: ly + 3.4, mat: Q.white, paint: ENAMEL.rope(Q.enamel), twist: 150, goldMat: Q.gold, crossH: 2.3 });
  g.flood(1);
}

/* ------------------------------------------------------------------------------------ corner domes */

function cornerDomes(g, k, Q) {
  const pats = { stripes: ENAMEL.stripes, crosses: ENAMEL.crosses, diagonal: ENAMEL.diagonal, lozenges: ENAMEL.lozenges };
  const list = [
    [-CORNER, CORNER, 'stripes'],
    [-CORNER, -CORNER, 'crosses'],
    [CORNER, CORNER, 'diagonal'],
    [CORNER, -CORNER, 'lozenges'],
  ];
  const r = 2.35;
  // one drum, stamped four times
  const drumPart = g.part((p) => {
    p.mat(Q.brick);
    p.cyl({ r: r + 0.1, h: 5.4, y: 23, segments: p.seg(18, 10, 6), caps: !p.far });
    if (!p.far) {
      p.lathe({ profile: [[r + 0.18, 26.0], [r + 0.18, 26.5]], segments: p.seg(24, 12), paint: (a, t, i) => (i % 2 ? Q.green : Q.ochre) });
      p.mat(Q.trim);
      p.lathe({ profile: [[r + 0.3, 28.1], [r + 0.3, 28.45], [r, 28.5]], segments: p.seg(18, 10) });
    }
    p.mat(Q.brick);
    if (!p.near) {
      p.cyl({ r, h: 9.9, y: 28.4, segments: p.seg(18, 10, 6), caps: false });
      if (p.mid) {
        p.mat(Q.dark);
        for (let i = 0; i < 8; i++) {
          p.push().rotY(i * 45);
          p.quad([-0.35, 30.8, r + 0.03], [0.35, 30.8, r + 0.03], [0.35, 34.4, r + 0.03], [-0.35, 34.4, r + 0.03]);
          p.pop();
        }
        p.mat(Q.trim);
        p.lathe({ profile: [[r, 37.8], [r + 0.3, 38.0], [r + 0.3, 38.3], [r - 0.2, 38.35]], segments: 10 });
      }
      return;
    }
    const d = p.drum({ r, h: 8.4, y: 28.4, n: 8, window: { w: 0.7, h: 3.6, sill: 2.4, head: 'round', bars: [1, 2], surround: { type: 'band', w: 0.14 } }, cornice: { h: 0.45, proj: 0.3 }, mat: Q.brick, trimMat: Q.trim });
    kokRing(p, k, { r: r + 0.05, n: 8, h: 1.3, y: d.top, mat: Q.trim, fieldMat: Q.blue });
  });
  for (const [x, z, pat] of list) {
    g.push().at(x, 0, z);
    g.stamp(drumPart);
    g.flood(1.3);
    onion(g, { r: 1.8, bulge: 1.53, h: 7.4, y: 38.3, mat: Q.blue, paint: pats[pat](Q.enamel), goldMat: Q.gold, crossH: 3.4 });
    g.flood(1);
    g.pop();
  }
}

/* ------------------------------------------------------------------------------------------- apses */

function apses(g, k, Q) {
  const n = g.seg(28, 14, 8);
  const [cx, cz] = APSE.c;
  g.mat(Q.brick).flood(1);
  // central apse: half cylinder and the straight walls back to the cube
  g.lathe({ x: cx, z: cz, profile: [[APSE.r, PL], [APSE.r, APSE.top]], sweep: 180, start: 90, segments: n });
  for (const s of [-1, 1]) {
    const x = s * APSE.r;
    if (s < 0) g.quad([x, PL, cz], [x, PL, CE], [x, APSE.top, CE], [x, APSE.top, cz]);
    else g.quad([x, PL, CE], [x, PL, cz], [x, APSE.top, cz], [x, APSE.top, CE]);
  }
  if (!g.far) {
    g.mat(Q.trim);
    for (const y of [9.35, 15.95]) g.lathe({ x: cx, z: cz, profile: [[APSE.r + 0.22, y], [APSE.r + 0.22, y + 0.28]], sweep: 180, start: 90, segments: n });
    g.lathe({ x: cx, z: cz, profile: [[APSE.r + 0.03, APSE.top - 1.1], [APSE.r + 0.03, APSE.top - 0.6]], sweep: 180, start: 90, segments: 36, paint: (a, t, i) => (i % 2 ? Q.green : Q.ochre) });
    g.lathe({ x: cx, z: cz, profile: [[APSE.r, APSE.top - 0.5], [APSE.r + 0.45, APSE.top - 0.3], [APSE.r + 0.45, APSE.top + 0.15], [APSE.r, APSE.top + 0.2]], sweep: 180, start: 90, segments: n });
    if (g.near) {
      // blind arcading under the cornice and glazed lozenges between the windows, round the curve
      const step = (0.75 / APSE.r) * (180 / Math.PI);
      for (let a = 90 + step / 2; a < 270; a += step) {
        g.push().at(cx, 0, cz).rotY(a);
        g.mat(Q.trim);
        g.arch({ w: 0.63, rise: 0.315, thick: 0.07, depth: 0.08, y: APSE.top - 1.95, z: APSE.r + 0.08, segments: 6, faces: 'fe' });
        g.pop();
      }
      for (const a of [110, 160, 200, 250]) {
        g.push().at(cx, 0, cz).rotY(a);
        insets(g, { pts: [[0, 3.2], [0, 6.0], [0, 8.4], [0, 10.6], [0, 12.9], [0, 15.0], [0, 17.0]], z: APSE.r, s: 0.22, mats: [Q.green, Q.ochre, Q.blue] });
        g.pop();
      }
    }
    for (const a of [140, 180, 220]) {
      g.push().at(cx, 0, cz).rotY(a);
      nalichnik(g, k, { x: 0, y: 4.0, w: 1.4, h: 4.6, z: APSE.r, mats: Q.win });
      nalichnik(g, k, { x: 0, y: 11.0, w: 1.3, h: 4.0, z: APSE.r, mats: Q.winOchre });
      g.pop();
    }
    // kokoshniks round the top
    for (const a of [108, 144, 180, 216, 252]) {
      g.push().at(cx, 0, cz).rotY(a);
      g.mat(Q.trim);
      kok(g, k, { w: 5.4, h: 3.0, depth: 0.75, x: 0, y: APSE.top + 0.2, z: APSE.r + 0.3, fieldMat: Q.mosaicGold, back: true });
      g.pop();
    }
  }
  // roof: a half cone and a gable over the straight part
  g.mat(Q.roof).flood(0.5);
  const ry = APSE.top + 0.2, rh = 3.8;
  g.lathe({ x: cx, z: cz, profile: [[APSE.r + 0.45, ry], [0, ry + rh]], sweep: 180, start: 90, segments: n });
  g.push().at(0, ry, (CE + cz) / 2).rotY(90);
  g.wedge({ w: CE - cz, d: 2 * (APSE.r + 0.45), h: rh, open: 'blr' });
  g.pop();
  g.flood(1);
  // side apses
  for (const s of [-1, 1]) {
    const c = [s * SIDE_APSE.c[0], SIDE_APSE.c[1]];
    g.mat(Q.brick);
    g.prism({ pts: sideApsePlan(s, g.seg(12, 6, 3)), y0: PL, y1: SIDE_APSE.top, bottom: false, smooth: false });
    const a0 = s > 0 ? 90 : 180, sw = 90;
    if (!g.far) {
      g.mat(Q.trim);
      g.lathe({ x: c[0], z: c[1], profile: [[SIDE_APSE.r, SIDE_APSE.top - 0.4], [SIDE_APSE.r + 0.35, SIDE_APSE.top - 0.2], [SIDE_APSE.r + 0.35, SIDE_APSE.top + 0.15], [SIDE_APSE.r, SIDE_APSE.top + 0.2]], sweep: sw, start: a0, segments: g.seg(12, 6) });
      g.lathe({ x: c[0], z: c[1], profile: [[SIDE_APSE.r + 0.2, 9.35], [SIDE_APSE.r + 0.2, 9.63]], sweep: sw, start: a0, segments: g.seg(12, 6) });
      for (const a of [118, 160]) {
        const aa = s > 0 ? a : 360 - a;
        g.push().at(c[0], 0, c[1]).rotY(aa);
        nalichnik(g, k, { x: 0, y: 4.0, w: 1.15, h: 4.0, z: SIDE_APSE.r, mats: Q.win, cols: false });
        nalichnik(g, k, { x: 0, y: 10.4, w: 1.05, h: 3.4, z: SIDE_APSE.r, mats: Q.winOchre, cols: false });
        g.mat(Q.trim);
        kok(g, k, { w: 3.0, h: 2.1, depth: 0.6, y: SIDE_APSE.top + 0.2, z: SIDE_APSE.r + 0.2, fieldMat: Q.mosaicGold, back: true });
        g.pop();
      }
    }
    g.mat(Q.roof).flood(0.5);
    g.lathe({ x: c[0], z: c[1], profile: [[SIDE_APSE.r + 0.35, SIDE_APSE.top + 0.2], [0, SIDE_APSE.top + 3.0]], sweep: sw, start: a0, segments: g.seg(10, 6, 3) });
    g.flood(1);
  }
  // the gilded domes of the apses
  g.flood(1.2);
  for (const [x, z, r, y0, dy] of [[0, -24, 1.3, 20.9, 3.4], [-10.2, -16, 1.0, 17.9, 2.6], [10.2, -16, 1.0, 17.9, 2.6]]) {
    g.mat(Q.brick);
    g.cyl({ r: r + 0.08, h: dy, x, y: y0, z, segments: g.seg(14, 8, 6) });
    g.mat(Q.trim);
    if (!g.far) g.lathe({ x, z, profile: [[r + 0.08, y0 + dy - 0.3], [r + 0.3, y0 + dy - 0.1], [r + 0.3, y0 + dy + 0.15], [r, y0 + dy + 0.2]], segments: g.seg(14, 8) });
    onion(g, { x, z, r, bulge: 1.5, h: r * 3.5, y: y0 + dy + 0.2, mat: Q.gold, goldMat: Q.gold, crossH: r * 1.7 });
  }
  g.flood(1);
}

/* -------------------------------------------------------------------------------------- bell tower */

function bellTower(g, k, Q) {
  const w = TW.x1 - TW.x0, d = TW.z1 - TW.z0;
  g.mat(Q.brick).flood(1.1);
  g.box({ w, h: TW.top - PL, d, x: BX, y: PL, z: TW.zc, open: 'b' });
  if (!g.far) {
    // corner pilaster strips and string courses
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        if (sz < 0) continue;
        g.mat(Q.brick);
        g.box({ w: 1.2, h: TW.top - PL - 0.6, d: 1.2, x: BX + sx * (w / 2 - 0.45), y: PL, z: TW.zc + sz * (d / 2 - 0.45), open: 'b' });
      }
    }
    g.mat(Q.trim);
    for (const y of [16.2, 27.7]) g.box({ w: w + 0.6, h: 0.35, d: d + 0.6, x: BX, y, z: TW.zc, open: 'b' });
    g.mat(Q.dentils);
    g.box({ w: w + 0.8, h: 0.3, d: d + 0.8, x: BX, y: 28.05, z: TW.zc, open: 'b' });
    g.mat(Q.trim);
    g.box({ w: w + 1.0, h: 0.35, d: d + 1.0, x: BX, y: 28.35, z: TW.zc, open: '' });
    tileBand(g, { x0: BX - w / 2, x1: BX + w / 2, y: 15.6, h: 0.5, z: TW.z1 + 0.0, mats: [Q.green, Q.ochre], rows: 2 });
  }
  // the west face over the canal: the Crucifixion under a gilded canopy
  g.push().at(BX, 0, TW.z1);
  const kw = 5.2, ky = 3.4, kh = 9.2;
  const hole = k.openingOutline({ x: 0, y: ky, w: kw, h: kh, head: 'round' }, g.seg(14, 8, 4));
  mosaic(g, { outline: hole.slice().reverse(), z: 0.04, scene: 'crucifixion', m: Q.mosaic, box: [-kw / 2 + 0.3, ky + 0.2, kw / 2 - 0.3, ky + kh - 0.6] });
  if (!g.far) {
    g.mat(Q.trim);
    const outer = k.openingOutline({ x: 0, y: ky - 0.45, w: kw + 0.9, h: kh + 0.9, head: 'round' }, g.seg(14, 8));
    g.extrude({ pts: outer, holes: [hole], z0: 0, z1: 0.4, back: false });
    for (const s of [-1, 1]) kubyshka(g, { x: s * (kw / 2 + 0.75), y: PL + 0.4, z: 0.55, h: ky + kh - kw / 2 - PL - 0.2, r: 0.26 });
    for (const s of [-1, 1]) g.box({ w: 0.9, h: 0.4, d: 0.9, x: s * (kw / 2 + 0.75), y: PL, z: 0.5, open: 'b' });
  }
  if (g.near) {
    // beside the shrine: small windows, glazed lozenges, a blind arcade under the tile band
    for (const sx of [-1, 1]) {
      nalichnik(g, k, { x: sx * 5.0, y: 4.2, w: 0.9, h: 2.6, z: 0, mats: Q.win, cols: false });
      nalichnik(g, k, { x: sx * 5.0, y: 9.6, w: 0.9, h: 2.6, z: 0, mats: Q.winOchre, cols: false });
      insets(g, { pts: [[sx * 5.0, 2.4], [sx * 5.0, 8.3], [sx * 5.0, 13.7]], z: 0, s: 0.26, mats: [Q.green, Q.ochre] });
    }
    g.mat(Q.trim);
    arcadeFrieze(g, { x0: -6.2, x1: 6.2, y: 14.6, z: 0, w: 0.78 });
  }
  // canopy: a gilded keel roof on two brackets
  g.mat(Q.gold).flood(1.4);
  const cy = ky + kh + 0.4;
  keelArm(g, k, { w: kw + 2.2, h: 3.4, y: cy, z0: -0.05, z1: 1.7 });
  kok(g, k, { w: kw + 2.2, h: 3.4, depth: 0.15, y: cy, z: 1.85, type: 'keel', fieldMat: Q.mosaicGold });
  g.cross({ h: 1.6, type: 'orthodox', y: cy + 3.35, z: 1.2 });
  g.flood(1);
  g.pop();
  // coats of arms of the provinces
  if (!g.far) {
    g.push().at(BX, 0, TW.z1);
    coatsOfArms(g, { x0: -6.1, x1: 6.1, y0: 16.8, y1: 27.4, z: 0, cols: 8, rows: 6, sw: 0.46, sh: 0.5, seed: 11, m: Q.coats });
    g.pop();
    for (const s of [-1, 1]) {
      g.push().at(BX + s * w / 2, 0, TW.zc).rotY(s * 90);
      coatsOfArms(g, { x0: -6.1, x1: 6.1, y0: 20.6, y1: 27.4, z: 0, cols: 8, rows: 4, sw: 0.46, sh: 0.62, seed: 40 + s, m: Q.coats });
      g.pop();
    }
  }
  // kokoshniks on the top of the shaft, flat roof, pinnacles
  for (let f = 0; f < 4; f++) {
    g.push().at(BX, 0, TW.zc).rotY(f * 90);
    if (!g.far) {
      g.mat(Q.trim);
      for (const x of [-4.4, 0, 4.4]) kok(g, k, { w: 4.2, h: 2.6, depth: 0.5, x, y: 28.7, z: d / 2 + 0.45, fieldMat: x === 0 ? Q.mosaicGold : Q.brick, back: true });
    }
    g.pop();
  }
  g.mat(Q.roof).flood(0.5);
  g.box({ w: w - 0.2, h: 0.2, d: d - 0.2, x: BX, y: TW.top - 0.2, z: TW.zc, open: 'b' });
  g.flood(1);
  if (!g.far) {
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const x = BX + sx * (w / 2 - 0.6), z = TW.zc + sz * (d / 2 - 0.6);
        g.mat(Q.brick);
        g.lathe({ x, z, profile: [[0.5, TW.top], [0.5, TW.top + 2.2]], sides: 8 });
        g.mat(Q.trim);
        g.lathe({ x, z, profile: [[0.62, TW.top + 2.2], [0.62, TW.top + 2.45], [0.4, TW.top + 2.5]], sides: 8 });
        onion(g, { x, z, r: 0.38, bulge: 1.5, h: 1.3, y: TW.top + 2.5, mat: Q.gold, goldMat: Q.gold, crossH: 0 });
      }
    }
  }
  // the belfry: an open octagon on columns
  const ap = BEL.r * Math.cos(Math.PI / 8), fw = 2 * BEL.r * Math.sin(Math.PI / 8);
  g.push().at(BX, 0, TW.zc);
  if (g.far) {
    g.mat(Q.brick);
    g.lathe({ profile: [[BEL.r, BEL.y0], [BEL.r, BEL.y1]], sides: 8 });
    g.mat(Q.dark);
    for (let i = 0; i < 8; i++) {
      g.push().rotY(i * 45);
      g.quad([-1.1, 32.6, ap + 0.05], [1.1, 32.6, ap + 0.05], [1.1, 38, ap + 0.05], [-1.1, 38, ap + 0.05]);
      g.pop();
    }
  } else {
    g.mat(Q.dark);
    g.lathe({ profile: [[BEL.r - 1.0, BEL.y0], [BEL.r - 1.0, BEL.y1]], sides: 8 });
    g.mat(Q.brick);
    for (let i = 0; i < 8; i++) {
      g.push().rotY(i * 45);
      g.wallOpenings({ x0: -fw / 2, y0: BEL.y0, w: fw, h: BEL.y1 - BEL.y0, holes: [{ x: 0, y: 32.6, w: 2.3, h: 5.6, head: 'round' }], depth: 0.9, z: ap });
      g.pop();
    }
    g.mat(Q.trim);
    for (let i = 0; i < 8; i++) {
      g.push().rotY(i * 45 + 22.5);
      kubyshka(g, { x: 0, y: BEL.y0, z: BEL.r + 0.05, h: 7.6, r: 0.24 });
      g.pop();
    }
    // a bell in the west opening
    g.mat(Q.bronze);
    g.lathe({ x: 0, z: ap - 2.2, profile: [[0.95, 33.2], [0.8, 33.5], [0.55, 34.6], [0.5, 35.1], [0, 35.3]], segments: g.seg(12, 6) });
    g.lathe({ profile: [[BEL.r, BEL.y1 - 0.1], [BEL.r + 0.35, BEL.y1 + 0.1], [BEL.r + 0.35, BEL.y1 + 0.5], [BEL.r - 0.4, BEL.y1 + 0.55]], sides: 8 });
    kokRing(g, k, { r: ap + 0.1, n: 8, h: 2.4, y: BEL.y1 + 0.5, rows: 2, mat: Q.trim, fieldMat: Q.mosaicGold });
  }
  // small drum, the gilded onion and the cross
  g.mat(Q.brick);
  g.lathe({ profile: [[3.75, BEL.y1], [3.75, 46.0]], sides: 8 });
  if (!g.far) {
    for (let i = 0; i < 8; i++) {
      g.push().rotY(i * 45);
      nalichnik(g, k, { x: 0, y: 43.0, w: 0.8, h: 2.2, z: 3.75 * Math.cos(Math.PI / 8), mats: Q.win, cols: false, hood: false, frame: 0.16 });
      g.pop();
    }
    g.mat(Q.trim);
    g.lathe({ profile: [[3.75, 45.6], [3.98, 45.8], [3.98, 46.05], [3.4, 46.1]], sides: 8 });
  }
  g.flood(1.5);
  onion(g, { r: 3.4, bulge: 1.45, h: 12.2, y: 46.1, mat: Q.gold, goldMat: Q.gold, crossH: 4.2 });
  g.flood(1);
  g.pop();
}

/* ------------------------------------------------------------------------------------------ porches */

function porch(g, k, Q, s) {
  // drawn for the south porch in a frame where x runs outwards from the tower axis; mirrored for the north
  g.push().at(BX, 0, 0);
  if (s < 0) g.mirrorX();
  const zc = (POR.z0 + POR.z1) / 2, dz = POR.z1 - POR.z0, xc = (POR.in + POR.out) / 2, dx = POR.out - POR.in;
  const t = 0.9, aw = 4.6, ah = 7.0;
  g.mat(Q.granite).flood(0.6);
  g.box({ w: dx + 0.3, h: PL, d: dz + 0.3, x: xc + 0.15, z: zc + 0.15, open: 'b' });
  // the steps outside and their sloping cheek walls
  g.push().at(POR.out + 4.3, 0, zc).rotY(90);
  g.stairs({ w: aw, n: 10, rise: PL / 10, run: 0.43 });
  g.pop();
  for (const sz of [-1, 1]) g.extrude({ pts: [[POR.out, 0], [POR.out + 4.5, 0], [POR.out + 4.5, 0.7], [POR.out, PL + 0.8]].map((p) => [p[0], p[1]]), z0: zc + sz * (aw / 2 + 0.05) - 0.3, z1: zc + sz * (aw / 2 + 0.05) + 0.3 });
  g.mat(Q.brick).flood(1);
  const H = POR.top - PL;
  if (g.far) {
    g.box({ w: dx, h: H, d: dz, x: xc, y: PL, z: zc, open: 'b' });
  } else {
    // outer wall (faces +x) and west wall (faces +z), each with an arch, both faces and the reveals
    g.push().at(POR.out, 0, zc).rotY(90);
    g.wallOpenings({ x0: -dz / 2, y0: PL, w: dz, h: H, holes: [{ x: 0, y: PL, w: aw, h: ah, head: 'round' }], depth: t });
    g.pop();
    g.push().at(POR.out - t, 0, zc).rotY(-90);
    g.wallOpenings({ x0: -dz / 2, y0: PL, w: dz - t, h: H, holes: [{ x: 0, y: PL, w: aw, h: ah, head: 'round' }] });
    g.pop();
    g.push().at(xc, 0, POR.z1);
    g.wallOpenings({ x0: -dx / 2, y0: PL, w: dx, h: H, holes: [{ x: 0, y: PL, w: aw, h: ah, head: 'round' }], depth: t });
    g.pop();
    g.push().at(xc - t / 2, 0, POR.z1 - t).rotY(180);
    g.wallOpenings({ x0: -(dx - t) / 2, y0: PL, w: dx - t, h: H, holes: [{ x: -t / 2, y: PL, w: aw, h: ah, head: 'round' }] });
    g.pop();
    // the door into the church on the tower's side face, in a white frame
    g.push().at(POR.in, 0, zc).rotY(90);
    nalichnik(g, k, { x: 0, y: PL, w: 2.0, h: 4.2, z: 0, mats: { trim: Q.trim, glass: Q.wood, field: Q.mosaicGold }, lit: 0, cols: true });
    g.pop();
    // pot-bellied columns beside the arches
    g.mat(Q.trim);
    for (const sz of [-1, 1]) kubyshka(g, { x: POR.out + 0.3, y: PL, z: zc + sz * (aw / 2 + 0.55), h: ah - 1.6, r: 0.24 });
    for (const sx of [-1, 1]) kubyshka(g, { x: xc + sx * (aw / 2 + 0.55), y: PL, z: POR.z1 + 0.3, h: ah - 1.6, r: 0.24 });
    kubyshka(g, { x: POR.out + 0.3, y: PL, z: POR.z1 + 0.3, h: H - 0.5, r: 0.3 });
    // archivolts
    for (const [x, z, ry] of [[POR.out, zc, 90], [xc, POR.z1, 0]]) {
      g.push().at(x, 0, z).rotY(ry);
      g.arch({ w: aw + 0.1, rise: aw / 2 + 0.05, thick: 0.35, depth: 0.2, y: PL + ah - aw / 2, z: 0.2, faces: 'fe' });
      g.pop();
    }
  }
  // cornice / ceiling slab, kokoshniks, the tiled tent and the eagle
  g.mat(Q.trim);
  g.box({ w: dx + 0.6, h: 0.45, d: dz + 0.6, x: xc + 0.15, y: POR.top, z: zc + 0.15 });
  if (!g.far) {
    for (const off of [-2.0, 2.0]) {
      g.push().at(POR.out + 0.4, 0, zc + off).rotY(90);
      kok(g, k, { w: 3.7, h: 2.3, depth: 0.4, y: POR.top + 0.45, fieldMat: Q.green, back: true });
      g.pop();
      g.push().at(xc + off, 0, POR.z1 + 0.4);
      kok(g, k, { w: 3.7, h: 2.3, depth: 0.4, y: POR.top + 0.45, fieldMat: Q.green, back: true });
      g.pop();
    }
  }
  g.flood(1.2);
  const tt = tiledTent(g, { x: xc + 0.15, z: zc + 0.15, w: dx + 0.2, d: dz + 0.2, y: POR.top + 0.45, h: 7.8, top: 0.25, mats: [Q.green, Q.yellow, Q.blue, Q.white], farMat: Q.porchFar, farRows: 2, edgeMat: Q.gold });
  g.mat(Q.gold).flood(1.6);
  g.push().at(xc + 0.15, tt.top, zc + 0.15).rotY(90);
  g.finial({ type: 'eagle', h: 1.8 });
  g.pop();
  g.flood(1);
  g.pop();
}

/* ------------------------------------------------------------------------------------------- build */

export function build(k, env) {
  const g = k.geo(env);
  const Q = materials(k);
  plinth(g, k, Q);
  cube(g, k, Q);
  crown(g, k, Q);
  roof(g, k, Q);
  tent(g, k, Q);
  cornerDomes(g, k, Q);
  apses(g, k, Q);
  bellTower(g, k, Q);
  for (const s of [-1, 1]) porch(g, k, Q, s);
  return g;
}

/* --------------------------------------------------------------------------------------- collision */

export function collision(c) {
  const cubeRing = kitOrder([[-CX - 0.35, CE - 0.35], [CX + 0.35, CE - 0.35], [CX + 0.35, CW], [-CX - 0.35, CW]]);
  c.ring(cubeRing, 0, CORN);
  c.floor(cubeRing, CORN);
  const ap = kitOrder(apsePlan(12, 0.35));
  c.ring(ap, 0, APSE.top);
  c.floor(ap, APSE.top);
  for (const s of [-1, 1]) {
    const sp = kitOrder(sideApsePlan(s, 6, 0.35));
    c.ring(sp, 0, SIDE_APSE.top);
    c.floor(sp, SIDE_APSE.top);
  }
  const tw = kitOrder([[TW.x0 - 0.35, TW.z0], [TW.x1 + 0.35, TW.z0], [TW.x1 + 0.35, TW.z1 + 0.35], [TW.x0 - 0.35, TW.z1 + 0.35]]);
  c.ring(tw, 0, TW.top);
  c.floor(tw, TW.top);
  // the porches: platform, steps, piers round the two arches
  const zc = (POR.z0 + POR.z1) / 2;
  for (const s of [-1, 1]) {
    const xi = BX + s * POR.in, xo = BX + s * POR.out;
    c.floor(kitOrder([[xi, POR.z0], [xo, POR.z0], [xo, POR.z1], [xi, POR.z1]]), PL);
    c.steps({ x: xo + s * 2.15, z: zc, w: 4.6, d: 4.3, n: 10, rise: PL / 10, run: 0.43, deg: s > 0 ? 90 : -90, y: 0 });
    // outer wall piers (beside the arch) and the west wall piers
    for (const sz of [-1, 1]) {
      const z0 = zc + sz * 2.3, z1 = zc + sz * 4.1;
      c.box({ x: xo - s * 0.45, z: (z0 + z1) / 2, w: 0.9, d: Math.abs(z1 - z0), y0: 0, y1: POR.top + 8 });
      const x0 = BX + s * ((POR.in + POR.out) / 2 + sz * 2.3), x1 = BX + s * ((POR.in + POR.out) / 2 + sz * 4);
      c.box({ x: (x0 + x1) / 2, z: POR.z1 - 0.45, w: Math.abs(x1 - x0), d: 0.9, y0: 0, y1: POR.top + 8 });
    }
    c.box({ x: BX + s * (POR.in + POR.out) / 2, z: zc, w: POR.out - POR.in, d: POR.z1 - POR.z0, y0: POR.top, y1: POR.top + 8 });
  }
  // the tent and the domes for flying players
  c.cylinder({ x: 0, z: 0, r: 6.6, n: 8, y0: CORN, y1: 70 });
  for (const [x, z] of [[-CORNER, CORNER], [-CORNER, -CORNER], [CORNER, CORNER], [CORNER, -CORNER]]) c.cylinder({ x, z, r: 2.8, n: 8, y0: CORN, y1: 46 });
  c.cylinder({ x: BX, z: TW.zc, r: 6.4, n: 8, y0: TW.top, y1: 57 });
}
