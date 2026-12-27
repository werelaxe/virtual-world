/**
 * Спас на Крови — the Church of the Resurrection of Christ (1883–1907, Alfred Parland). Dossier:
 * docs/style/landmarks.md §3.8 (the measures and colours taken from photographs are listed there with their
 * photographs); night: life.md §10.2 (neutral white 4000 K so the domes keep their colours).
 *
 * Local frame: origin = the OSM part of the central tent on the ground (OSM 28966446); +z = 282°, towards the bell
 * tower and the Griboedov Canal (the west end); +x = 192° (south, the Mikhailovsky Garden side is −z, the altar);
 * −x = north. **The tent does not stand on the origin**: in the photographs it stands over the middle of the
 * three-window bay of the side fronts, `ZT` = 2.95 m west of the OSM part (tall parts are drawn shifted on the map).
 *
 * Plan, fitted to the OSM outline (57.9 × 39.4 m): the main cube x ±14.6, z −12.6..17.2; three apses to the east
 * (the central one a half circle of r 9.5 round (0, −19), the side ones quarter circles of r 4.6 round
 * (±10, −14.5)); the bell tower 14 × 14 m round (0.5, 22.3) standing out into the canal to z = 29.3; the two
 * porches on its north and south sides (8 × 8 m) with their steps outside. Round the tent axis: the octagon of
 * 14.2 m, the four enamel domes on a square of ±9 m, the keel pediments of the north and south fronts (15.4 m).
 *
 * Heights (tent with cross 81 m [S:W], bell tower 62.5 m [K]; the rest measured in two photographs against these
 * two, see the dossier): plinth 1.5, the zone of blind arches with the 20 tablets to 5.4, windows 8.6 and 17.7,
 * cornice 24.5, pediments to 32.8; octagon to 50.8 with windows 39–47, tent 51.6–63, lantern, rope dome 67.8–74,
 * cross to 81; corner drums to 36.7, their domes (8.1 m across) to 45.3, crosses to 52.3; bell tower: shaft 27,
 * kokoshniks, belfry 32.8–42.3, drum to 47.9, dome (9.8 m across) to 56.7, cross to 62.5; porches: cornice 7.3,
 * gables to 12.5, tents 15.5–22, eagles to 23.8.
 *
 * Photo surfaces (docs/photos.md): the Crucifixion of the west face of the bell tower; the four tympana of the
 * porch gables (north porch: the Crucifixion to the west, the Carrying of the Cross to the north; south porch: the
 * Removal from the Cross to the west, the Descent into Hell to the south); "Christ in Glory" of the south
 * pediment; the Deesis among the coats of arms on the north face of the bell tower. Drawn by code, as stand-ins:
 * "The Resurrection" of the north pediment, the panel on the south face of the bell tower, the icons in the
 * kokoshniks, the coats of arms. Without the pictures every panel is such a figure.
 *
 * Behind the church, as part of this model at near and mid distance: the railing of the Mikhailovsky Garden
 * (`savior-on-blood/fence.js`), on the mapped line of the garden fence, which `meta.clear` removes there.
 */
import { kitOrder } from '../../../world/landmark/ext/nevsky/common.js';
import { tiledTent, nalichnik, tileBand, mosaic, coatsOfArms, keelArm, kubyshka, arcadeFrieze, insets, kok, kokRing } from '../../../world/landmark/ext/nevsky/russian.js';
import { ropeOnion, studdedOnion, PATTERNS, openCross } from './savior-on-blood/domes.js';
import { tileQuad, diamonds, lace, shirinki, lunette, iconKok } from './savior-on-blood/parts.js';
import { fence, fenceCollision, fenceClear } from './savior-on-blood/fence.js';

export const meta = {
  id: 'savior-on-blood',
  name: 'Спас на Крови',
  replaces: [28966446],
  at: { e: 730.4, n: 114.44 },
  facing: 282,
  ground: 'curb',
  radius: 58,
  height: 81,
  photos: true,
  clear: [
    { x: 0.5, z: 22.3, r: 9, props: ['bench', 'bollard'] },
    { x: 0.5 + 17, z: 21.5, r: 4, props: true, barriers: true },
    { x: 0.5 - 17, z: 21.5, r: 4, props: true, barriers: true },
    ...fenceClear(), // the railing of the Mikhailovsky Garden behind the church is drawn here
  ],
  flood: { color: '#FFF0DE', strength: 1.0 },
  studio: { detail: [0.5, 24, 22, 34, 30, 12] },
};

/* --------------------------------------------------------------------------------------------- plan */

const BX = 0.5; // axis of the west group: bell tower and porches
const PL = 1.5; // top of the granite plinth = floor
const CX = 14.6, CE = -12.6, CW = 17.2; // main cube: half width, east and west walls
const ZT = 2.95; // axis of the tent, the pediments and the cross arms (see the header)
const CORN = 24.5; // top of the main cornice [measured, dossier]
const OCT = 7.1; // the octagon under the tent: from its axis to a face
const CORNER = 9.0; // the enamel domes stand on a square of this half-size round the tent axis
/** Piers of the north and south fronts: [z0, z1, how far they stand out]. Between them the window bays. */
const PIERS = [[14.4, CW, 0.7], [ZT + 4.8, ZT + 7.7, 0.95], [ZT - 7.7, ZT - 4.8, 0.95], [CE, -9.0, 0.4]];
const BAYS = [[ZT + 7.7, 14.4], [ZT - 4.8, ZT + 4.8], [-9.0, ZT - 7.7]];
const WINS = [12.5, ZT + 3.0, ZT, ZT - 3.0, -6.9]; // window axes of the north and south fronts (z)
const TW = { x0: BX - 7, x1: BX + 7, z0: 15.3, z1: 29.3, zc: 22.3, top: 27 }; // bell tower shaft
const BEL = { r: 6.5, y0: 32.8, y1: 42.3 }; // octagonal belfry (radius to the corners)
const POR = { in: 7, out: 15, z0: 17.4, z1: 25.6, top: 7.3 }; // porch, x from the tower axis
const APSE = { c: [0, -19], r: 9.5, top: 19.6 };
const SIDE_APSE = { c: [10, -14.5], r: 4.6, top: 14.2 };

/** Colours measured in photographs (docs/style/landmarks.md §3.8 names the photograph of each). */
const C = {
  brick: '#935640', brickDark: '#6A3E30', stone: '#D2C4AB', pale: '#B9AE9B', granite: '#7A6C67',
  eBlue: '#2F6F8E', eSky: '#8DBBD0', eGreen: '#4B742F', eWhite: '#E4EDE6', eNavy: '#1F3550',
  tBlue: '#35548A', tNavy: '#22365A', tYellow: '#D2A640', tGreen: '#5E8A62', tWhite: '#E8E4D6', verd: '#7FA690',
};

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
    brick: k.mat(K.brick, C.brick, { pattern: P.brick, param: 38 }),
    brickDark: k.mat(K.brick, C.brickDark, { pattern: P.brick, param: 38 }),
    trim: k.mat(K.stone, C.stone),
    dentils: k.mat(K.stone, C.stone, { pattern: P.dentils, param: 24 }),
    pale: k.mat(K.stone, C.pale, { pattern: P.ashlar, param: 45 }),
    granite: k.mat(K.polished, C.granite, { pattern: P.ashlar, param: 50 }),
    tablet: k.mat(K.polished, '#6E3A35'),
    letters: k.mat(K.gold, '#C9A23A'),
    green: glazed('#3E8E63'),
    ochre: glazed('#C9973A'),
    blue: glazed('#2F5FA8'),
    white: glazed(C.tWhite),
    tBlue: glazed(C.tBlue),
    tNavy: glazed(C.tNavy),
    tYellow: glazed(C.tYellow),
    tGreen: glazed(C.tGreen),
    tWhite: glazed(C.tWhite),
    tLilac: glazed('#8E86A8'),
    gold: k.M.gold,
    mosaicGold: glazed('#C9A245'),
    roof: k.mat(K.roof, C.verd, { pattern: P.seams, param: 50 }),
    glass: k.M.glass,
    dark: k.mat(K.flat, '#1E1B19'),
    bronze: k.M.bronze,
    wood: k.mat(K.wood, '#4A2E22', { pattern: P.planks, param: 12 }),
    carved: k.mat(K.stone, '#8F8A80'), // the grey carved stone of the frames round the mosaics [E from the photographs]
    soffit: k.mat(K.stone, '#5C5852'), // the dark band of rosettes inside the hood
    iron: k.mat(K.flat, '#2A2826'),
    star: glazed('#3F78B5'),
    starFrame: glazed('#8E2F28'),
    // average colours of the tiled roofs, for the far level
    tentFar: glazed('#2C4264'),
    porchFar: glazed('#8E9A78'),
    apseFar: glazed('#6C7FA0'),
  };
  Q.E = { blue: glazed(C.eBlue), sky: glazed(C.eSky), green: glazed(C.eGreen), white: glazed(C.eWhite), navy: glazed(C.eNavy), yellow: Q.tYellow, gold: Q.gold };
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
  Q.icon = { rim: Q.trim, ground: glazed('#2F5E9A'), halo: Q.mosaic.halo, skin: Q.mosaic.skin, robe: Q.mosaic.red };
  Q.iconGold = { ...Q.icon, ground: Q.mosaicGold, robe: Q.mosaic.blue };
  Q.shir = { trim: Q.trim, brickDark: Q.brickDark, tileFrame: Q.starFrame, tiles: [glazed('#6FA9B5'), Q.star, glazed('#6FA9B5'), Q.tYellow] };
  Q.coats = {
    frame: Q.gold,
    fields: [glazed('#C9A245'), glazed('#B23A2E'), glazed('#2F5FA8'), glazed('#3E8E63'), glazed('#BDB8AC'), glazed('#C9A245')],
    charges: [glazed('#2A2420'), glazed('#EDE7DA'), glazed('#C9A245'), glazed('#B23A2E')],
  };
  Q.win = { trim: Q.trim, glass: Q.glass, field: Q.tBlue };
  Q.winOchre = { trim: Q.trim, glass: Q.glass, field: Q.tYellow };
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

/** A round drum with an arcade of windows: near the kit's drum, mid a shaft with dark slits and a cornice, far the shaft. */
function arcadeDrum(g, Q, o) {
  const r = o.r, h = o.h, y = o.y, n = o.n || 8;
  const ww = o.w || ((2 * Math.PI * r) / n) * 0.4, wh = o.wh || h * 0.58, sill = o.sill === undefined ? h * 0.2 : o.sill;
  g.push().at(o.x || 0, 0, o.z || 0);
  if (g.near) {
    g.drum({ r, h, y, n, window: { w: ww, h: wh, sill, head: 'round', bars: [1, 2], surround: { type: 'band', w: 0.12 } }, cornice: { h: 0.45, proj: 0.3 }, mat: Q.brick, trimMat: Q.trim });
  } else {
    g.mat(Q.brick);
    g.lathe({ profile: [[r, y], [r, y + h]], segments: g.seg(18, 12, 8) });
    g.mat(Q.dark);
    const m = g.far ? 4 : n, wf = g.far ? ww * 1.6 : ww;
    for (let i = 0; i < m; i++) {
      g.push().rotY((i * 360) / m + (g.far ? 45 : 0));
      g.quad([-wf / 2, y + sill, r + 0.05], [wf / 2, y + sill, r + 0.05], [wf / 2, y + sill + wh, r + 0.05], [-wf / 2, y + sill + wh, r + 0.05]);
      g.pop();
    }
    if (!g.far) {
      g.mat(Q.trim);
      g.lathe({ profile: [[r, y + h - 0.5], [r + 0.3, y + h - 0.3], [r + 0.3, y + h], [r - 0.2, y + h + 0.05]], segments: 12 });
    }
  }
  g.pop();
}

/** A gilded onion on a collar with its openwork cross. Returns the top of the cross. */
function goldOnion(g, Q, o) {
  g.mat(Q.gold);
  if (!g.far) g.torus({ R: o.r, r: o.r * 0.06, x: o.x || 0, y: o.y + o.r * 0.04, z: o.z || 0, segments: g.seg(20, 10), tube: 4, half: true });
  const d = g.dome({ type: 'onion', r: o.r, h: o.h, bulge: o.bulge, x: o.x, y: o.y, z: o.z, segments: g.seg(o.big ? 32 : 20, o.big ? 16 : 10, o.big ? 8 : 6), rings: g.seg(14, 8, o.big ? 4 : 3) });
  if (g.far && o.small) return d.top; // the crosses of the two small domes are lost at that distance
  return openCross(g, { x: o.x, z: o.z, y: d.top - o.h * 0.04, h: o.crossH, r: o.r * o.bulge, rAt: o.h * 0.55, mat: Q.gold });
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
  // the twenty dark red granite tablets, each in a blind arch of pale stone over the plinth: five on the north and
  // five on the south front (under the windows), four on the central apse, two on each side apse, two on the tower
  for (const a of [117, 144, 216, 243]) {
    g.push().at(APSE.c[0], 0, APSE.c[1]).rotY(a).at(0, 0, APSE.r + 0.12);
    tablet(g, Q);
    g.pop();
  }
  for (const s of [-1, 1]) {
    for (const a of [112, 158]) {
      g.push().at(s * SIDE_APSE.c[0], 0, SIDE_APSE.c[1]).rotY(s > 0 ? a : 360 - a).at(0, 0, SIDE_APSE.r + 0.12);
      tablet(g, Q);
      g.pop();
    }
  }
}

/** A memorial tablet in its blind arch: on the plane z = 0, x = 0 its middle. */
function tablet(g, Q) {
  g.mat(Q.trim);
  g.arch({ w: 2.0, rise: 0.6, thick: 0.2, depth: 0.16, y: 3.75, z: 0.08, segments: g.seg(8, 4), faces: 'fe' });
  if (g.near) for (const s of [-1, 1]) g.box({ w: 0.2, h: 1.85, d: 0.16, x: s * 1.1, y: 1.9, z: 0.08, open: 'k' });
  g.mat(Q.tablet);
  g.box({ w: 1.6, h: 1.25, d: 0.08, y: 2.3, z: 0.04, open: 'k' });
  if (g.near) {
    g.mat(Q.letters);
    for (let i = 0; i < 5; i++) {
      const y = 3.3 - i * 0.2, w = i === 0 ? 0.8 : 1.25;
      g.quad([-w / 2, y, 0.085], [w / 2, y, 0.085], [w / 2, y + 0.06, 0.085], [-w / 2, y + 0.06, 0.085]);
    }
  }
}

/* -------------------------------------------------------------------------------------------- cube */

function cube(g, k, Q) {
  g.mat(Q.brick).flood(1);
  g.prism({ pts: [[-CX, CE], [CX, CE], [CX, CW], [-CX, CW]], y0: PL, y1: CORN, top: false, bottom: false });
  for (const face of ['n', 's']) onFace(g, face, (u) => side(g, k, Q, u));
  // east and west: cornice; west windows above the porch roofs
  onFace(g, 'e', () => cornice(g, Q, -CX - 0.7, CX + 0.7, 0));
  onFace(g, 'w', () => {
    cornice(g, Q, -CX - 0.7, CX + 0.7, 0);
    for (const s of [-1, 1]) nalichnik(g, k, { x: BX + s * 11, y: 17.7, w: 1.3, h: 2.7, z: 0, mats: Q.winOchre });
  });
}

/** A north or south front in the frame of `onFace`: piers of sunk panels, window bays, bands, tablets, cornice. */
function side(g, k, Q, u) {
  const X0 = Math.min(u(CE), u(CW)), X1 = Math.max(u(CE), u(CW)), xm = (X0 + X1) / 2;
  if (!g.far) {
    // the pale stone zone of the blind arches over the granite; string courses; bands of glazed tiles
    g.mat(Q.pale);
    g.box({ w: X1 - X0, h: 5.4 - PL, d: 0.3, x: xm, y: PL, z: 0.15, open: 'kb' });
    g.mat(Q.trim);
    for (const y of [5.4, 15.9]) g.box({ w: X1 - X0, h: 0.32, d: 0.5, x: xm, y, z: 0.25, open: 'k' });
    tileBand(g, { x0: X0, x1: X1, y: 7.3, h: 0.7, z: 0, mats: [Q.tBlue, Q.tYellow], rows: 2 });
    tileBand(g, { x0: X0, x1: X1, y: 16.4, h: 0.6, z: 0, mats: [Q.tBlue, Q.tYellow, Q.tGreen], rows: 2 });
  }
  let seed = 0;
  for (const [z0, z1, pr] of PIERS) {
    const x0 = Math.min(u(z0), u(z1)), x1 = Math.max(u(z0), u(z1)), x = (x0 + x1) / 2, w = x1 - x0;
    g.mat(Q.brick);
    g.box({ w, h: CORN - 1.2 - PL, d: pr, x, y: PL, z: pr / 2, open: 'kb' });
    if (g.far) continue;
    g.mat(Q.granite);
    g.box({ w: w + 0.2, h: 5.4 - PL, d: pr + 0.35, x, y: PL, z: (pr + 0.35) / 2, open: 'kb' });
    g.mat(Q.trim);
    g.box({ w: w + 0.3, h: 0.32, d: pr + 0.5, x, y: 5.4, z: (pr + 0.5) / 2, open: 'kb' });
    g.box({ w: w + 0.3, h: 0.3, d: pr + 0.4, x, y: CORN - 1.5, z: (pr + 0.4) / 2, open: 'kb' });
    shirinki(g, { x0: x0 + 0.12, x1: x1 - 0.12, y0: 5.9, y1: CORN - 1.7, z: pr, cols: 2, rows: 9, Q: Q.shir, seed: seed++ });
  }
  for (const zc of WINS) {
    const x = u(zc);
    if (g.far) {
      g.mat(Q.dark);
      g.quad([x - 0.75, 8.6, 0.05], [x + 0.75, 8.6, 0.05], [x + 0.75, 12.2, 0.05], [x - 0.75, 12.2, 0.05]);
      g.quad([x - 0.7, 17.7, 0.05], [x + 0.7, 17.7, 0.05], [x + 0.7, 20.4, 0.05], [x - 0.7, 20.4, 0.05]);
      continue;
    }
    nalichnik(g, k, { x, y: 8.6, w: 1.5, h: 3.6, z: 0, mats: Q.win });
    nalichnik(g, k, { x, y: 17.7, w: 1.4, h: 2.7, z: 0, mats: Q.winOchre });
    g.push().at(x, 0, 0.3);
    tablet(g, Q);
    g.pop();
    // crosses of glazed tiles on the brick between the tiers
    if (g.near) insets(g, { pts: [[x, 14.9], [x - 0.42, 14.5], [x + 0.42, 14.5], [x, 14.1], [x, 13.7]], z: 0, s: 0.2, mats: [Q.tYellow, Q.tBlue, Q.tBlue, Q.tYellow, Q.tGreen] });
  }
  if (g.near) {
    g.mat(Q.trim);
    for (const [z0, z1] of BAYS) arcadeFrieze(g, { x0: Math.min(u(z0), u(z1)) + 0.2, x1: Math.max(u(z0), u(z1)) - 0.2, y: 22.7, z: 0, w: 0.8 });
  }
  cornice(g, Q, X0 - 0.7, X1 + 0.7, 0.95);
}

/** The main cornice: a stepped stone band with a dentil course, from `a` to `b` along the face, `pr` out of the wall. */
function cornice(g, Q, a, b, pr) {
  g.mat(Q.trim);
  const x = (a + b) / 2;
  if (g.far) {
    g.box({ w: b - a, h: 0.8, d: 0.6 + pr, x, y: CORN - 0.8, z: (0.6 + pr) / 2, open: 'k' });
    return;
  }
  g.box({ w: b - a, h: 0.3, d: 0.5 + pr, x, y: CORN - 0.95, z: (0.5 + pr) / 2, open: 'k' });
  g.mat(Q.dentils);
  g.box({ w: b - a, h: 0.28, d: 0.62 + pr, x, y: CORN - 0.65, z: (0.62 + pr) / 2, open: 'k' });
  g.mat(Q.trim);
  g.box({ w: b - a + 0.3, h: 0.37, d: 0.85 + pr, x, y: CORN - 0.37, z: (0.85 + pr) / 2, open: 'k' });
}

/* -------------------------------------------------------------------------- pediments and kokoshniks */

/**
 * The keel pediment of the north or the south front (15.4 m wide, to 32.8 m) with its pointed mosaic of 9.8 x 4 m
 * (south "Christ in Glory": a photograph; north "The Resurrection": drawn by code), and the roof arm behind it.
 */
function pediment(g, k, Q, x, face) {
  const w = 15.4, h = 8.3, zf = 0.95;
  g.mat(Q.trim).flood(1.1);
  kok(g, k, { w, h, depth: 1.0, x, y: CORN, z: zf + 0.25, type: 'keel', fieldMat: Q.brick, back: false });
  const pw = 9.8, ph = 4.0, py = CORN + 0.85, zp = zf + 0.2;
  g.flood(1.2);
  const p = g.photo(face === 's' ? 'south-glory' : 'north-resurrection', { x, y: py, z: zp });
  let hole = p && p.outline;
  if (!hole) {
    hole = lunette(x, py, pw, ph, g.seg(8, 5, 3));
    mosaic(g, { outline: hole, z: zp, scene: face === 's' ? 'glory' : 'resurrection', m: Q.mosaic, box: [x - pw * 0.3, py + 0.25, x + pw * 0.3, py + ph * 0.8] });
  }
  if (!g.far) {
    // the stepped frame of the mosaic: a toothed stone band, a band of dark sunk squares, a stone band
    const ring = (grow, mat, z1) => {
      g.mat(mat);
      g.extrude({ pts: lunette(x, py - grow * 0.35, pw + 2 * grow, ph + grow * 1.25, 8), holes: [hole], z0: zf + 0.1, z1, back: false });
    };
    ring(1.15, Q.dentils, zp - 0.06);
    ring(0.8, Q.brickDark, zp - 0.02);
    ring(0.3, Q.trim, zp + 0.08);
  }
  g.mat(Q.roof).flood(0.5);
  keelArm(g, k, { x, w: w - 0.5, h: h - 0.3, y: CORN, z0: -(CX - OCT) - 0.3, z1: zf - 0.2 });
  g.flood(1);
}

function crown(g, k, Q) {
  for (const face of ['n', 's']) {
    onFace(g, face, (u) => {
      pediment(g, k, Q, u(ZT), face);
      // an icon in a round kokoshnik over each single bay
      for (const [z0, z1] of [BAYS[0], BAYS[2]]) iconKok(g, k, { x: u((z0 + z1) / 2), y: CORN, z: 0.6, w: 3.6, depth: 0.5, back: true, m: Q.icon });
    });
  }
  // the east gable over the altar (its mosaic is drawn by code)
  onFace(g, 'e', () => {
    const w = 11.5, h = 7.6;
    g.mat(Q.trim);
    kok(g, k, { w, h, depth: 0.6, x: 0, y: CORN, z: 0.4, type: 'keel', fieldMat: Q.brick, back: false });
    const out = lunette(0, CORN + 1.2, 4.6, 4.2, g.seg(8, 5, 3));
    mosaic(g, { outline: out, z: 0.33, scene: 'saint', m: Q.mosaic, box: [-1.3, CORN + 1.4, 1.3, CORN + 4.6], robe: Q.mosaic.red, mantle: Q.mosaic.blue });
    for (const sx of [-1, 1]) iconKok(g, k, { x: sx * 10.4, y: CORN, z: 0.4, w: 3.6, depth: 0.5, back: true, m: Q.icon });
  });
}

/* -------------------------------------------------------------------------------------------- roof */

function roof(g, k, Q) {
  g.mat(Q.roof).flood(0.5);
  // the low hipped roof of the corner cells, the west arm to the bell tower, the east arm to the gable over the altar
  g.wedge({ w: 2 * CX + 0.6, d: CW - CE + 0.6, h: 2.4, x: 0, y: CORN - 0.05, z: (CE + CW) / 2, hip: CX, open: 'b' });
  keelArm(g, k, { x: 0, w: 11.2, h: 7.3, y: CORN, z0: ZT + OCT - 0.4, z1: TW.z0 + 0.4 });
  keelArm(g, k, { x: 0, w: 11.2, h: 7.3, y: CORN, z0: CE - 0.2, z1: ZT - OCT + 0.4 });
  g.flood(1);
}

/* -------------------------------------------------------------------------------------------- tent */

function tent(g, k, Q) {
  const R = OCT / Math.cos(Math.PI / 8), fw = 2 * R * Math.sin(Math.PI / 8);
  g.push().at(0, 0, ZT);
  g.mat(Q.brick).flood(1.1);
  g.lathe({ profile: [[R, CORN + 0.5], [R, 50.2]], sides: 8 });
  if (!g.far) {
    g.mat(Q.trim);
    g.lathe({ profile: [[R + 0.15, 37.6], [R + 0.15, 38.0]], sides: 8 });
    g.mat(Q.dentils);
    g.lathe({ profile: [[R + 0.12, 49.2], [R + 0.3, 49.4], [R + 0.3, 49.9]], sides: 8 });
    g.mat(Q.trim);
    g.lathe({ profile: [[R + 0.3, 49.9], [R + 0.55, 50.1], [R + 0.55, 50.6], [R - 0.4, 50.8]], sides: 8 });
    for (let i = 0; i < 8; i++) {
      // a tall window in a stone frame on every face
      g.push().rotY(i * 45);
      nalichnik(g, k, { x: 0, y: 39.2, w: 2.2, h: 7.4, z: OCT, mats: Q.win, frame: 0.3, proj: 0.3 });
      if (g.near) {
        g.mat(Q.trim);
        arcadeFrieze(g, { x0: -fw / 2 + 0.5, x1: fw / 2 - 0.5, y: 48.4, z: OCT, w: 0.8 });
        tileBand(g, { x0: -fw / 2 + 0.4, x1: fw / 2 - 0.4, y: 38.1, h: 0.6, z: OCT, mats: [Q.tBlue, Q.tYellow], rows: 2 });
      }
      g.pop();
      // white columns on the corners
      g.push().rotY(i * 45 + 22.5);
      g.mat(Q.trim);
      g.lathe({ x: 0, z: R + 0.05, profile: [[0.36, 38.0], [0.3, 43.2], [0.4, 43.4], [0.3, 43.6], [0.3, 49.2]], segments: g.seg(8, 5) });
      g.pop();
    }
  } else {
    g.mat(Q.dark);
    for (let i = 0; i < 8; i++) {
      g.push().rotY(i * 45);
      g.quad([-1.1, 39.2, OCT + 0.05], [1.1, 39.2, OCT + 0.05], [1.1, 46.6, OCT + 0.05], [-1.1, 46.6, OCT + 0.05]);
      g.pop();
    }
  }
  // keel kokoshniks with icons at the foot of the tent
  if (!g.far) kokRing(g, k, { r: OCT + 0.15, n: 8, h: 3.4, y: 50.7, rows: 1, mat: Q.trim, fieldMat: Q.icon.ground });
  // the tent: dark blue glazed tiles, white rolls on its edges, two tiers of dormers
  const y0 = 51.6, h = 11.4, r0 = 6.7, r1 = 2.45;
  g.flood(1.2);
  tiledTent(g, { sides: 8, r: r0, rTop: r1, y: y0, h, cols: 4, rows: 10, mats: [Q.tNavy, Q.tBlue, Q.tNavy, Q.E.sky], farMat: Q.tentFar, farRows: 3, edgeMat: Q.trim, edgeR: 0.16 });
  if (!g.far) {
    const ca = Math.cos(Math.PI / 8);
    for (const [t, w, hh] of [[0.03, 3.3, 4.2], [0.36, 2.1, 2.9]]) {
      const rr = (r0 + (r1 - r0) * t) * ca;
      for (let i = 0; i < 8; i++) {
        g.push().rotY(i * 45).at(0, y0 + h * t, rr + 0.1);
        g.mat(Q.trim);
        kok(g, k, { w, h: hh, depth: w * 0.45, type: 'keel', fieldMat: Q.dark, back: true });
        g.pop();
      }
    }
  }
  // the lantern, the twisted enamel dome and the cross
  const ly = y0 + h;
  g.mat(Q.trim).flood(1.2);
  g.lathe({ profile: [[1.95, ly - 0.2], [1.95, ly + 4.2]], sides: 8 });
  if (!g.far) g.lathe({ profile: [[1.95, ly + 4.0], [2.3, ly + 4.25], [2.3, ly + 4.7], [1.9, ly + 4.8]], sides: 8 });
  if (!g.far) {
    g.mat(Q.dark);
    const zl = 1.95 * Math.cos(Math.PI / 8) + 0.03;
    for (let i = 0; i < 8; i++) {
      g.push().rotY(i * 45);
      g.face(k.openingOutline({ x: 0, y: ly + 0.7, w: 0.8, h: 2.9, head: 'round' }, 5).map((p) => [p[0], p[1], zl]));
      g.pop();
    }
  }
  g.flood(1.4);
  const top = ropeOnion(g, k, { r: 1.95, bulge: 1.55, h: 6.3, y: ly + 4.8, lobes: 12, twist: 110, mats: [Q.E.white, Q.E.green, Q.E.blue] });
  openCross(g, { y: top - 0.3, h: 81 - top + 0.3, r: 3.0, rAt: 3.4, mat: Q.gold });
  g.flood(1);
  g.pop();
}

/* ------------------------------------------------------------------------------------ corner domes */

function cornerDomes(g, k, Q) {
  // [x, z, pattern, points round, rows]: every dome its own (docs/style/landmarks.md §3.8)
  const list = [
    [-CORNER, ZT + CORNER, 'lobes', 24, 9],
    [-CORNER, ZT - CORNER, 'crosses', 20, 10],
    [CORNER, ZT + CORNER, 'diagonal', 18, 8],
    [CORNER, ZT - CORNER, 'goldChequer', 18, 8],
  ];
  const r = 2.75, yd = 36.7;
  // one drum, stamped four times: an eight-sided foot with icons in kokoshniks, the arcade of windows
  const drumPart = g.part((p) => {
    p.mat(Q.brick);
    if (p.far) p.lathe({ profile: [[r, CORN - 0.4], [r, 29.3]], segments: 8 });
    else p.lathe({ profile: [[r + 0.7, CORN - 0.4], [r + 0.7, 29.0], [r, 29.3]], sides: 8 });
    if (!p.far) kokRing(p, k, { r: (r + 0.7) * Math.cos(Math.PI / 8) + 0.05, n: 8, h: 2.3, y: 26.6, mat: Q.trim, fieldMat: Q.icon.ground });
    arcadeDrum(p, Q, { r, h: yd - 29.3, y: 29.3, n: 8, w: 0.85, wh: 3.9, sill: 2.2 });
  });
  for (const [x, z, pat, cols, rows] of list) {
    g.push().at(x, 0, z);
    g.stamp(drumPart);
    g.pop();
    g.flood(1.3);
    const top = studdedOnion(g, k, { x, z, r: 2.7, bulge: 1.5, h: 8.6, y: yd, cols, rows, pattern: PATTERNS[pat], E: Q.E, ground: Q.gold });
    openCross(g, { x, z, y: top - 0.3, h: 7.3, r: 4.05, rAt: 5.0, mat: Q.gold });
    g.flood(1);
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
    g.mat(Q.pale);
    g.lathe({ x: cx, z: cz, profile: [[APSE.r + 0.3, PL], [APSE.r + 0.3, 5.4]], sweep: 180, start: 90, segments: n });
    g.mat(Q.trim);
    g.lathe({ x: cx, z: cz, profile: [[APSE.r + 0.5, 5.4], [APSE.r + 0.5, 5.72], [APSE.r, 5.75]], sweep: 180, start: 90, segments: n });
    g.lathe({ x: cx, z: cz, profile: [[APSE.r + 0.03, 15.4], [APSE.r + 0.03, 16.1]], sweep: 180, start: 90, segments: 36, paint: (a, t, i) => (i % 2 ? Q.tBlue : Q.tYellow) });
    g.lathe({ x: cx, z: cz, profile: [[APSE.r, APSE.top - 0.6], [APSE.r + 0.45, APSE.top - 0.4], [APSE.r + 0.45, APSE.top + 0.1], [APSE.r, APSE.top + 0.2]], sweep: 180, start: 90, segments: n });
    // tall windows between ringed white columns, icons on gold in round kokoshniks over them
    for (const a of [108, 132, 156, 180, 204, 228, 252]) {
      g.push().at(cx, 0, cz).rotY(a);
      if (a % 48 === 36) nalichnik(g, k, { x: 0, y: 7.2, w: 1.5, h: 6.4, z: APSE.r, mats: Q.win });
      else {
        g.mat(Q.trim);
        g.lathe({ x: 0, z: APSE.r + 0.2, profile: [[0.3, 5.75], [0.24, 10], [0.34, 10.2], [0.24, 10.4], [0.24, 15.4]], segments: g.seg(8, 5) });
      }
      iconKok(g, k, { x: 0, y: APSE.top + 0.2, z: APSE.r + 0.35, w: 3.7, depth: 0.5, back: true, m: Q.iconGold });
      g.pop();
    }
  }
  // roof of scale tiles: a half dome and a vault over the straight part
  g.flood(0.7);
  const ry = APSE.top + 0.2, rh = 4.4, rr = APSE.r + 0.4;
  const prof = [];
  const nr = g.seg(10, 5, 2);
  for (let i = 0; i <= nr; i++) prof.push([Math.max(1.6, rr * Math.cos((i / nr) * 1.39)), ry + rh * Math.sin((i / nr) * 1.39)]);
  const scale = (a, t, i, kk) => (g.far ? Q.apseFar : [Q.tBlue, Q.tNavy, Q.tBlue, Q.tWhite, Q.tBlue, Q.tLilac][(i + kk * 2) % 6]);
  g.lathe({ x: cx, z: cz, profile: prof, sweep: 180, start: 90, segments: g.seg(44, 22, 8), paint: scale });
  g.mat(Q.apseFar);
  g.extrude({ pts: prof.slice().reverse().map((p) => [-p[0], p[1]]).concat(prof.map((p) => [p[0], p[1]])).reverse(), z0: cz, z1: CE, front: false, back: false });
  // side apses
  for (const s of [-1, 1]) {
    const c = [s * SIDE_APSE.c[0], SIDE_APSE.c[1]];
    g.mat(Q.brick).flood(1);
    g.prism({ pts: sideApsePlan(s, g.seg(12, 6, 3)), y0: PL, y1: SIDE_APSE.top, bottom: false, smooth: false });
    const a0 = s > 0 ? 90 : 180, sw = 90;
    if (!g.far) {
      g.mat(Q.trim);
      g.lathe({ x: c[0], z: c[1], profile: [[SIDE_APSE.r, SIDE_APSE.top - 0.4], [SIDE_APSE.r + 0.35, SIDE_APSE.top - 0.2], [SIDE_APSE.r + 0.35, SIDE_APSE.top + 0.15], [SIDE_APSE.r, SIDE_APSE.top + 0.2]], sweep: sw, start: a0, segments: g.seg(12, 6) });
      g.lathe({ x: c[0], z: c[1], profile: [[SIDE_APSE.r + 0.3, 5.4], [SIDE_APSE.r + 0.3, 5.72], [SIDE_APSE.r, 5.75]], sweep: sw, start: a0, segments: g.seg(12, 6) });
      for (const a of [112, 135, 158]) {
        g.push().at(c[0], 0, c[1]).rotY(s > 0 ? a : 360 - a);
        nalichnik(g, k, { x: 0, y: 7.0, w: 1.1, h: 4.6, z: SIDE_APSE.r, mats: Q.winOchre, cols: a !== 135 });
        g.pop();
      }
    }
    g.flood(0.7);
    const sp = [];
    for (let i = 0; i <= 4; i++) sp.push([Math.max(0.95, (SIDE_APSE.r + 0.35) * Math.cos((i / 4) * 1.36)), SIDE_APSE.top + 0.2 + 2.6 * Math.sin((i / 4) * 1.36)]);
    g.lathe({ x: c[0], z: c[1], profile: sp, sweep: sw, start: a0, segments: g.seg(12, 6, 3), paint: (a, t, i, kk) => (g.far ? Q.apseFar : (i + kk) % 3 ? Q.tBlue : Q.tYellow) });
  }
  // the gilded domes of the apses: the big one on an arcade over the altar, two small ones
  g.flood(1.2);
  arcadeDrum(g, Q, { x: 0, z: -22.2, r: 1.7, h: 6.8, y: 23.4, n: 8, w: 0.6, wh: 3.6, sill: 1.9 });
  goldOnion(g, Q, { x: 0, z: -22.2, r: 1.65, bulge: 1.5, h: 5.6, y: 30.2, crossH: 4.8 });
  for (const s of [-1, 1]) {
    const x = s * 10.2, z = -16;
    g.mat(Q.brick);
    g.cyl({ r: 0.95, h: 4.9, x, y: 16.4, z, segments: g.seg(12, 8, 6) });
    g.mat(Q.trim);
    if (!g.far) g.lathe({ x, z, profile: [[0.95, 20.9], [1.15, 21.05], [1.15, 21.3], [0.9, 21.35]], segments: g.seg(12, 8) });
    goldOnion(g, Q, { x, z, r: 0.9, bulge: 1.5, h: 3.1, y: 21.3, crossH: 2.9, small: true });
  }
  g.flood(1);
}

/* -------------------------------------------------------------------------------------- bell tower */

/** Coats of arms in sunk squares of the brick: `cols` x `rows` between `x0..x1`, `y0..y1` on the plane z = 0. */
function arms(g, Q, x0, x1, y0, y1, cols, rows, seed) {
  if (g.far) return;
  const cw = (x1 - x0) / cols, rh = (y1 - y0) / rows;
  g.mat(Q.brickDark);
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const x = x0 + (i + 0.5) * cw, y = y0 + (j + 0.5) * rh, a = cw * 0.4, b = rh * 0.4;
      g.quad([x - a, y - b, 0.015], [x + a, y - b, 0.015], [x + a, y + b, 0.015], [x - a, y + b, 0.015]);
    }
  }
  coatsOfArms(g, { x0, x1, y0, y1, z: 0, cols, rows, sw: 0.5, sh: 0.56, seed, m: Q.coats });
}

function bellTower(g, k, Q) {
  const w = TW.x1 - TW.x0, d = TW.z1 - TW.z0;
  g.mat(Q.brick).flood(1.1);
  g.box({ w, h: TW.top - PL, d, x: BX, y: PL, z: TW.zc, open: 'b' });
  if (!g.far) {
    // corner pilaster strips and string courses
    for (const sx of [-1, 1]) {
      g.mat(Q.brick);
      g.box({ w: 1.2, h: TW.top - PL - 1.6, d: 1.2, x: BX + sx * (w / 2 - 0.45), y: PL, z: TW.zc + (d / 2 - 0.45), open: 'b' });
    }
    g.mat(Q.trim);
    for (const y of [15.4, 25.3]) g.box({ w: w + 0.6, h: 0.35, d: d + 0.6, x: BX, y, z: TW.zc, open: 'b' });
    g.mat(Q.dentils);
    g.box({ w: w + 0.8, h: 0.3, d: d + 0.8, x: BX, y: 25.95, z: TW.zc, open: 'b' });
    g.mat(Q.trim);
    g.box({ w: w + 1.0, h: 0.4, d: d + 1.0, x: BX, y: 26.25, z: TW.zc, open: '' });
    tileBand(g, { x0: BX - w / 2, x1: BX + w / 2, y: 14.7, h: 0.5, z: TW.z1 + 0.0, mats: [Q.tBlue, Q.tYellow], rows: 2 });
  }
  // the west face over the canal: the Crucifixion in its carved frame under a gilded hood
  g.push().at(BX, 0, TW.z1);
  const kw = 3.6, kh = 4.1, ky = PL; // [E] from the photograph
  const DADO = 3.3; // the granite stands higher round the foot of the tower than elsewhere [E, photograph]
  if (!g.far) {
    g.mat(Q.granite).flood(0.8);
    for (const s of [-1, 1]) g.box({ w: (w + 0.3 - kw - 0.9) / 2, h: DADO - PL, d: 0.3, x: s * ((w + 0.3) / 2 + kw / 2 + 0.45) / 2, y: PL, z: 0.15, open: 'b' });
    for (const s of [-1, 1]) g.box({ w: 0.3, h: DADO - PL, d: TW.z1 - POR.z1 - 0.3, x: s * (w / 2 + 0.15), y: PL, z: -(TW.z1 - POR.z1 - 0.3) / 2, open: 'b' });
  }
  g.mat(Q.brick).flood(1.1);
  const shrine = g.photo('west-crucifixion', { x: 0, y: ky, z: 0.06 });
  let hole = shrine && shrine.outline;
  if (!hole) {
    hole = k.openingOutline({ x: 0, y: ky, w: kw, h: kh, head: 'round' }, g.seg(14, 8, 4));
    mosaic(g, { outline: hole.slice().reverse(), z: 0.06, scene: 'crucifixion', m: Q.mosaic, box: [-kw / 2 + 0.3, ky + 0.2, kw / 2 - 0.3, ky + kh - 0.5] });
  }
  // the hood: a keel with full sides, open in front; gilded outside, carved rosettes in its soffit
  const hood = (hw, hh, n) => {
    const pts = [];
    const v = hh * 0.92, a1 = Math.asin(Math.min(1, (hh * 0.83) / v));
    for (let i = 0; i <= n; i++) pts.push([hw * Math.cos((a1 * i) / n), v * Math.sin((a1 * i) / n)]);
    const [xe, ye] = pts[pts.length - 1];
    for (let i = 1; i <= 3; i++) pts.push([xe * (1 - i / 3) ** 1.5, ye + (hh - ye) * (i / 3)]);
    // right foot, over the tip, to the left foot
    return pts.concat(pts.slice(0, -1).reverse().map((q) => [-q[0], q[1]]));
  };
  const band = (out, inn) => out.concat(inn.slice().reverse());
  const hy = 3.1, n = g.seg(9, 5, 3);
  const h0 = hood(2.9, 3.85, n).map((q) => [q[0], hy + q[1]]), h1 = hood(2.48, 3.4, n).map((q) => [q[0], hy + q[1]]), h2 = hood(2.3, 3.2, n).map((q) => [q[0], hy + q[1]]);
  if (!g.far) {
    g.mat(Q.carved);
    g.extrude({ pts: hole.map((q) => [q[0] * 1.16, ky - 0.04 + (q[1] - ky) * 1.07]), holes: [hole], z0: 0, z1: 0.22, back: false });
    g.mat(Q.soffit);
    g.extrude({ pts: band(h1, h2), z0: 0, z1: 0.95, back: false });
    g.mat(Q.granite);
    g.box({ w: kw + 1.1, h: 0.3, d: 0.5, x: 0, y: PL - 0.3, z: 0.25 });
    // what carries the hood, and the square tiles with a star beside it
    g.mat(Q.iron);
    for (const s of [-1, 1]) {
      g.box({ w: 0.2, h: 0.12, d: 0.95, x: s * 2.66, y: hy - 0.14, z: 0.5 });
      g.box({ w: 0.16, h: 0.7, d: 0.16, x: s * 2.66, y: hy - 0.84, z: 0.1 });
      g.push().at(s * 2.66, 0, 0).rotY(-90);
      g.extrude({ pts: [[0.08, hy - 0.8], [0.9, hy - 0.2], [0.75, hy - 0.2], [0.08, hy - 0.68]], z0: -0.05, z1: 0.05 });
      g.pop();
    }
    for (const s of [-1, 1]) {
      g.mat(Q.trim).box({ w: 1.3, h: 1.3, d: 0.12, x: s * 3.55, y: 4.7, z: 0.06 });
      g.mat(Q.starFrame).box({ w: 1.02, h: 1.02, d: 0.05, x: s * 3.55, y: 4.84, z: 0.145 });
      g.mat(Q.star).box({ w: 0.7, h: 0.7, d: 0.04, x: s * 3.55, y: 5.0, z: 0.19 });
    }
    // the shelf over the hood and the window above it [E: only its sill shows in the photograph]
    g.mat(Q.trim);
    g.box({ w: 4.4, h: 0.3, d: 0.45, x: 0, y: 6.75, z: 0.22 });
  }
  if (g.near) nalichnik(g, k, { x: 0, y: 7.5, w: 2.2, h: 4.4, z: 0, mats: Q.win, cols: true });
  g.mat(Q.gold).flood(1.4);
  g.extrude({ pts: band(h0, g.far ? h2 : h1), z0: 0, z1: g.far ? 0.9 : 1.1, back: false, sides: !g.far });
  g.flood(1);
  if (g.near) {
    // beside the shrine: small windows, glazed lozenges, a blind arcade under the tile band
    for (const sx of [-1, 1]) {
      nalichnik(g, k, { x: sx * 5.3, y: 4.6, w: 0.9, h: 2.4, z: 0, mats: Q.win, cols: false });
      nalichnik(g, k, { x: sx * 5.0, y: 9.6, w: 0.9, h: 2.6, z: 0, mats: Q.winOchre, cols: false });
      insets(g, { pts: [[sx * 5.0, 8.4], [sx * 5.0, 13.0], [sx * 2.9, 9.0], [sx * 2.9, 12.2]], z: 0, s: 0.26, mats: [Q.tBlue, Q.tYellow] });
    }
    g.mat(Q.trim);
    arcadeFrieze(g, { x0: -6.2, x1: 6.2, y: 13.8, z: 0, w: 0.78 });
  }
  // the coats of arms of the provinces, each in a sunk square
  arms(g, Q, -5.9, 5.9, 16.0, 25.1, 9, 6, 11);
  g.pop();
  // the north and south faces: a gold-ground panel among the coats of arms (north: the Deesis, a photograph;
  // south: drawn by code)
  for (const s of [-1, 1]) {
    g.push().at(BX + (s * w) / 2, 0, TW.zc).rotY(s * 90);
    const pw = 4.6, ph = 3.5, py = 16.1;
    const p = s < 0 ? g.photo('tower-n-deesis', { x: 0, y: py, z: 0.07 }) : null;
    let out = p && p.outline;
    if (!out) {
      out = [[-pw / 2, py], [pw / 2, py], [pw / 2, py + ph], [-pw / 2, py + ph]];
      mosaic(g, { outline: out, z: 0.07, scene: s < 0 ? 'glory' : 'saint', m: Q.mosaic, box: [-pw * 0.36, py + 0.2, pw * 0.36, py + ph - 0.3], robe: Q.mosaic.blue, mantle: Q.mosaic.red });
    }
    if (!g.far) {
      g.mat(Q.trim);
      g.extrude({ pts: [[-pw / 2 - 0.25, py - 0.25], [pw / 2 + 0.25, py - 0.25], [pw / 2 + 0.25, py + ph + 0.25], [-pw / 2 - 0.25, py + ph + 0.25]], holes: [out], z0: 0, z1: 0.14, back: false });
    }
    arms(g, Q, -5.9, 5.9, 20.3, 25.1, 9, 3, 40 + s);
    arms(g, Q, -5.9, -2.9, 16.0, 20.0, 2, 3, 50 + s);
    arms(g, Q, 2.9, 5.9, 16.0, 20.0, 2, 3, 60 + s);
    g.pop();
  }
  // on the top of the shaft: icons in round kokoshniks, three a face; green gablets on the corners; the eight-sided
  // foot of the belfry with its own ring of kokoshniks
  for (let f = 0; f < 4; f++) {
    g.push().at(BX, 0, TW.zc).rotY(f * 90);
    for (const x of [-4.4, 0, 4.4]) iconKok(g, k, { x, y: TW.top - 0.35, z: d / 2 + 0.3, w: 4.1, depth: 0.5, back: true, m: Q.icon });
    g.pop();
  }
  g.mat(Q.roof).flood(0.5);
  g.box({ w: w - 0.2, h: 0.2, d: d - 0.2, x: BX, y: TW.top - 0.2, z: TW.zc, open: 'b' });
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) g.lathe({ x: BX + sx * (w / 2 - 1.3), z: TW.zc + sz * (d / 2 - 1.3), profile: [[1.7, TW.top - 0.1], [0, TW.top + 3.8]], sides: 4 });
  }
  g.flood(1);
  const ap = BEL.r * Math.cos(Math.PI / 8), fw = 2 * BEL.r * Math.sin(Math.PI / 8);
  g.push().at(BX, 0, TW.zc);
  g.mat(Q.brick).flood(1.1);
  g.lathe({ profile: [[BEL.r + 0.25, TW.top - 0.1], [BEL.r + 0.25, BEL.y0]], sides: 8 });
  if (!g.far) kokRing(g, k, { r: ap + 0.35, n: 8, h: 3.1, y: 29.4, rows: 1, mat: Q.trim, fieldMat: Q.icon.ground });
  // the belfry: an open octagon on columns
  if (g.far) {
    g.mat(Q.brick);
    g.lathe({ profile: [[BEL.r, BEL.y0], [BEL.r, BEL.y1]], sides: 8 });
    g.mat(Q.dark);
    for (let i = 0; i < 8; i++) {
      g.push().rotY(i * 45);
      g.quad([-1.3, 34, ap + 0.05], [1.3, 34, ap + 0.05], [1.3, 39.4, ap + 0.05], [-1.3, 39.4, ap + 0.05]);
      g.pop();
    }
  } else {
    g.mat(Q.dark);
    g.lathe({ profile: [[BEL.r - 1.0, BEL.y0], [BEL.r - 1.0, BEL.y1]], sides: 8 });
    for (let i = 0; i < 8; i++) {
      g.push().rotY(i * 45);
      g.mat(Q.brick);
      g.wallOpenings({ x0: -fw / 2, y0: BEL.y0, w: fw, h: BEL.y1 - BEL.y0, holes: [{ x: 0, y: 34.0, w: 2.6, h: 5.4, head: 'round' }], depth: 0.9, z: ap });
      g.mat(Q.trim);
      kok(g, k, { w: fw - 0.5, h: 2.3, depth: 0.3, x: 0, y: 39.9, z: ap + 0.3, type: 'keel', fieldMat: Q.brick, back: false });
      g.pop();
    }
    g.mat(Q.trim);
    for (let i = 0; i < 8; i++) {
      g.push().rotY(i * 45 + 22.5);
      kubyshka(g, { x: 0, y: BEL.y0, z: BEL.r + 0.05, h: 7.2, r: 0.3 });
      g.pop();
    }
    // a bell in the west opening
    g.mat(Q.bronze);
    g.lathe({ x: 0, z: ap - 2.2, profile: [[1.05, 34.6], [0.9, 34.9], [0.6, 36.1], [0.55, 36.7], [0, 36.9]], segments: g.seg(12, 6) });
    g.mat(Q.trim);
    g.lathe({ profile: [[BEL.r, BEL.y1 - 0.1], [BEL.r + 0.35, BEL.y1 + 0.1], [BEL.r + 0.35, BEL.y1 + 0.5], [BEL.r - 0.4, BEL.y1 + 0.55]], sides: 8 });
    kokRing(g, k, { r: 4.9, n: 8, h: 2.0, y: BEL.y1 + 0.5, rows: 1, mat: Q.trim, fieldMat: Q.icon.ground });
  }
  // the drum with its arcade, the gilded dome and the cross
  arcadeDrum(g, Q, { r: 4.5, h: 5.2, y: BEL.y1 + 0.4, n: 12, w: 0.9, wh: 2.9, sill: 1.3 });
  g.flood(1.5);
  goldOnion(g, Q, { r: 4.45, bulge: 1.1, h: 8.8, y: BEL.y1 + 5.6, crossH: 62.5 - (BEL.y1 + 5.6 + 8.8 - 0.35), big: true });
  g.flood(1);
  g.pop();
}

/* ------------------------------------------------------------------------------------------ porches */

const TENT = 6.0, TENT_Y = 15.5; // the tent of a porch stands on a square tower behind its gables [measured, dossier]
const RAKE = Math.tan((50 * Math.PI) / 180); // the gables rise at 50 degrees, as the tops of their mosaics do

function porch(g, k, Q, s) {
  // drawn for the south porch in a frame where x runs outwards from the tower axis; mirrored for the north
  g.push().at(BX, 0, 0);
  if (s < 0) g.mirrorX();
  const zc = (POR.z0 + POR.z1) / 2, dz = POR.z1 - POR.z0, xc = (POR.in + POR.out) / 2, dx = POR.out - POR.in;
  const t = 0.9, aw = 3.3, ah = 4.4;
  g.mat(Q.granite).flood(0.6);
  g.box({ w: dx + 0.3, h: PL, d: dz + 0.3, x: xc + 0.15, z: zc + 0.15, open: 'b' });
  // the steps outside and their sloping cheek walls
  g.push().at(POR.out + 4.3, 0, zc).rotY(90);
  g.stairs(g.far ? { w: aw, n: 2, rise: PL / 2, run: 2.15 } : { w: aw, n: 10, rise: PL / 10, run: 0.43 });
  g.pop();
  if (!g.far) for (const sz of [-1, 1]) g.extrude({ pts: [[POR.out, 0], [POR.out + 4.5, 0], [POR.out + 4.5, 0.7], [POR.out, PL + 0.8]], z0: zc + sz * (aw / 2 + 0.05) - 0.3, z1: zc + sz * (aw / 2 + 0.05) + 0.3 });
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
    nalichnik(g, k, { x: 0, y: PL, w: 1.8, h: 3.4, z: 0, mats: { trim: Q.trim, glass: Q.wood, field: Q.mosaicGold }, lit: 0, cols: true });
    g.pop();
    // massive pot-bellied columns of grey granite beside the arches
    g.mat(Q.granite);
    for (const sz of [-1, 1]) kubyshka(g, { x: POR.out + 0.35, y: PL, z: zc + sz * (aw / 2 + 0.6), h: ah - 1.3, r: 0.32 });
    for (const sx of [-1, 1]) kubyshka(g, { x: xc + sx * (aw / 2 + 0.6), y: PL, z: POR.z1 + 0.35, h: ah - 1.3, r: 0.32 });
    kubyshka(g, { x: POR.out + 0.3, y: PL, z: POR.z1 + 0.3, h: H - 0.4, r: 0.34 });
    // archivolts
    g.mat(Q.trim);
    for (const [x, z, ry] of [[POR.out, zc, 90], [xc, POR.z1, 0]]) {
      g.push().at(x, 0, z).rotY(ry);
      g.arch({ w: aw + 0.1, rise: aw / 2 + 0.05, thick: 0.32, depth: 0.2, y: PL + ah - aw / 2, z: 0.2, faces: 'fe' });
      g.pop();
    }
  }
  // cornice / ceiling slab, the gables of the two free faces, the tiled tent and the eagle
  g.mat(Q.trim);
  g.box({ w: dx + 0.6, h: 0.4, d: dz + 0.6, x: xc + 0.15, y: POR.top, z: zc + 0.15 });
  // (the north porch is the south one in a mirror: its pictures are its own)
  g.push().at(xc, 0, POR.z1);
  gable(g, k, Q, { w: dx, back: dz / 2, corner: 1, photo: s < 0 ? 'porch-nw-crucifixion' : 'porch-sw-deposition', scene: 'crucifixion' });
  g.pop();
  g.push().at(POR.out, 0, zc).rotY(90);
  gable(g, k, Q, { w: dz, back: dx / 2, corner: -1, photo: s < 0 ? 'porch-n-carrying' : 'porch-s-descent', scene: s < 0 ? 'saint' : 'resurrection' });
  g.pop();
  // the square tower between the gables: icons in round kokoshniks at the foot of the tent
  const tx = xc + 0.15, tz = zc + 0.15, th = TENT + 0.3;
  g.mat(Q.brick).flood(1);
  g.box({ w: th, h: TENT_Y - POR.top - 0.4, d: th, x: tx, y: POR.top + 0.4, z: tz, open: 'b' });
  if (!g.far) {
    for (let f = 0; f < 4; f++) {
      g.push().at(tx, 0, tz).rotY(f * 90);
      for (const x of [-1.55, 1.55]) iconKok(g, k, { x, y: TENT_Y - 2.3, z: th / 2 + 0.25, w: 2.9, depth: 0.4, back: true, m: Q.icon });
      g.mat(Q.trim);
      g.box({ w: th + 0.5, h: 0.3, d: 0.4, x: 0, y: TENT_Y - 2.6, z: th / 2 + 0.1, open: 'k' });
      g.pop();
    }
  }
  g.flood(1.2);
  const tt = tiledTent(g, { x: tx, z: tz, w: TENT, d: TENT, y: TENT_Y - 0.6, h: 7.1, top: 0.2, mats: [Q.tYellow, Q.tBlue, Q.tWhite, Q.tBlue], farMat: Q.porchFar, farRows: 2, edgeMat: Q.trim });
  g.mat(Q.gold).flood(1.6);
  g.push().at(tx, tt.top, tz).rotY(90);
  if (!g.far) g.finial({ type: 'eagle', h: 1.8 });
  g.pop();
  g.flood(1);
  g.pop();
}

/**
 * The gable of a free face of a porch, in the frame of that face (the wall = the plane z = 0, facing +z, x = 0 its
 * middle): the brick front over the arch, the mosaic of its tympanum (a photo surface `o.photo`; without the
 * picture a figure `o.scene` on a gold ground), the roof of glazed tiles behind running `o.back` metres into the
 * tower, its gilded crest and the gilded lace under the green verges. `o.corner`: the side (-1 left, 1 right) on
 * which the other gable of the porch stands; there the roof ends at that gable's front.
 */
function gable(g, k, Q, o) {
  const hw = o.w / 2 + 0.3, ye = POR.top + 0.3, ya = ye + hw * RAKE;
  const front = 0.5, pw = 3.05, ph = 2.8, py = 6.55, an = 6.3;
  g.mat(Q.brick).flood(1);
  const wall = [[-hw, POR.top - 1.4], [-2.1, POR.top - 1.4], [-2.1, an], [2.1, an], [2.1, POR.top - 1.4], [hw, POR.top - 1.4], [hw, ye], [0, ya], [-hw, ye]];
  g.extrude({ pts: g.far ? [[-hw, an], [hw, an], [hw, ye], [0, ya], [-hw, ye]] : wall, z0: 0, z1: front, back: false });
  // the tympanum
  g.flood(1.2);
  const p = g.photo(o.photo, { x: 0, y: py, z: front + 0.07 });
  let hole = p && p.outline;
  if (!hole) {
    hole = [[-pw / 2, py], [0, py + 0.42], [pw / 2, py], [pw / 2, py + ph * 0.32], [0, py + ph], [-pw / 2, py + ph * 0.32]];
    mosaic(g, { outline: hole, z: front + 0.07, scene: o.scene, m: Q.mosaic, box: [-pw / 2 + 0.45, py + 0.5, pw / 2 - 0.45, py + ph - 0.75] });
  }
  if (!g.far) {
    // its pale stone frame, which below is the top of the great archivolt; a second, toothed one outside it
    g.mat(Q.trim);
    const fr = (m) => [[-pw / 2 - m, an], [pw / 2 + m, an], [pw / 2 + m, py + ph * 0.32 + m * 0.4], [0, py + ph + m * 1.5], [-pw / 2 - m, py + ph * 0.32 + m * 0.4]];
    g.extrude({ pts: fr(0.22), holes: [hole], z0: front, z1: front + 0.14, back: false });
    if (g.near) {
      g.mat(Q.dentils);
      g.extrude({ pts: fr(0.8), holes: [fr(0.5)], z0: front, z1: front + 0.1, back: false });
    }
    // the blocks the verges spring from
    g.mat(Q.trim);
    for (const s of [-1, 1]) g.box({ w: 1.2, h: 0.45, d: 0.35, x: s * (hw - 0.7), y: ye - 0.7, z: front + 0.17 });
  }
  // the roof behind: two slopes of glazed tiles on green boards, the gilded crest, the verges with their lace
  const ex = hw + 0.55, ey = ye - 0.55 * RAKE;
  const xl = o.corner < 0 ? hw + 0.2 : ex, xr = o.corner > 0 ? hw + 0.2 : ex;
  const yl = ya - xl * RAKE, yr = ya - xr * RAKE;
  const z0 = -o.back, z1 = front + 0.4;
  g.mat(Q.roof).flood(1);
  if (!g.far) g.extrude({ pts: [[-xl, yl + 0.28], [0, ya + 0.28], [xr, yr + 0.28], [xr, yr + 0.4], [0, ya + 0.4], [-xl, yl + 0.4]], z0, z1, front: false, back: false });
  const tiles = diamonds([Q.tYellow, Q.tBlue, Q.tGreen, Q.tWhite]);
  const nz = Math.round((z1 - z0) / 0.55), nr = Math.round((hw * 1.55) / 0.55);
  tileQuad(g, [xr, yr + 0.42, z1], [xr, yr + 0.42, z0], [0, ya + 0.42, z0], [0, ya + 0.42, z1], nz, nr, tiles, Q.porchFar);
  tileQuad(g, [-xl, yl + 0.42, z0], [-xl, yl + 0.42, z1], [0, ya + 0.42, z1], [0, ya + 0.42, z0], nz, nr, tiles, Q.porchFar);
  g.mat(Q.roof);
  g.extrude({ pts: [[-ex, ey + 0.05], [0, ya + 0.05], [ex, ey + 0.05], [ex, ey + 0.42], [0, ya + 0.42], [-ex, ey + 0.42]], z0: front + 0.12, z1: front + 0.42, back: false, sides: !g.far });
  g.mat(Q.gold).flood(1.4);
  lace(g, -ex, ey + 0.05, 0, ya + 0.05, front + 0.4, 0.5);
  lace(g, 0, ya + 0.05, ex, ey + 0.05, front + 0.4, 0.5);
  if (!g.far) {
    // the crest of the ridge
    const yc = ya + 0.42;
    g.quad([0, yc, z0], [0, yc, z1], [0, yc + 0.45, z1], [0, yc + 0.45, z0]);
    g.quad([0, yc, z1], [0, yc, z0], [0, yc + 0.45, z0], [0, yc + 0.45, z1]);
  }
  if (g.near) {
    g.push().at(0, ya + 0.4, front + 0.2);
    g.finial({ type: 'ball', h: 0.5 });
    g.pop();
  }
  g.flood(1);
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
  fence(g, k, Q);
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
    c.steps({ x: xo + s * 2.15, z: zc, w: 3.3, d: 4.3, n: 10, rise: PL / 10, run: 0.43, deg: s > 0 ? 90 : -90, y: 0 });
    // outer wall piers (beside the arch) and the west wall piers
    for (const sz of [-1, 1]) {
      const z0 = zc + sz * 1.65, z1 = zc + sz * 4.1;
      c.box({ x: xo - s * 0.45, z: (z0 + z1) / 2, w: 0.9, d: Math.abs(z1 - z0), y0: 0, y1: POR.top + 8 });
      const x0 = BX + s * ((POR.in + POR.out) / 2 + sz * 1.65), x1 = BX + s * ((POR.in + POR.out) / 2 + sz * 4);
      c.box({ x: (x0 + x1) / 2, z: POR.z1 - 0.45, w: Math.abs(x1 - x0), d: 0.9, y0: 0, y1: POR.top + 8 });
    }
    c.box({ x: BX + s * (POR.in + POR.out) / 2, z: zc, w: POR.out - POR.in, d: POR.z1 - POR.z0, y0: POR.top, y1: POR.top + 8 });
  }
  // the tent and the domes for flying players
  c.cylinder({ x: 0, z: ZT, r: OCT + 0.6, n: 8, y0: CORN, y1: 63 });
  for (const [x, z] of [[-CORNER, ZT + CORNER], [-CORNER, ZT - CORNER], [CORNER, ZT + CORNER], [CORNER, ZT - CORNER]]) c.cylinder({ x, z, r: 4.1, n: 8, y0: CORN, y1: 45 });
  c.cylinder({ x: BX, z: TW.zc, r: 6.6, n: 8, y0: TW.top, y1: 56 });
  fenceCollision(c);
}
