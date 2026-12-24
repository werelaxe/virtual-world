/**
 * Barrier bays and posts as procedural models (DOM-free, pure): docs/style/street.md 10.6 (garden railings,
 * lawn fences, guard rails), architecture.md (Soviet yards: PO-2 concrete fences), the rest from the map tags
 * (`fence_type`, `wall`, `material`).
 *
 * A bay runs along +x from x = 0 to x = `len` (its nominal length; instances scale x by the real length over
 * the nominal one, within about ±25 %), stands on y = 0 and is `h` (nominal height) tall, centred on z = 0
 * (both faces alike unless said). Instances scale y by the real height over the nominal one. Posts stand at
 * the origin. Walls and panels carry the PART codes the shader turns into brickwork, PO-2 diamonds, sheet ribs
 * or planks (props/material.js), so they cost a box, not thousands of triangles.
 */
import { Builder, PART, FLAG } from '../props/geom.js';

const COL = {
  iron: '#1C1E1F',
  ironGreen: '#1F2A22',
  granite: '#9C9A94',
  granitePink: '#B5958A',
  concrete: '#A29E95',
  concreteDark: '#8A867D',
  galv: '#9A9EA2',
  galvDark: '#7E8286',
  brick: '#8E4B3A',
  stucco: '#D8C9A3',
  wood: '#6E5A44',
  gold: '#C9A23A',
  sheet: '#3E6B4C',
};

/** Square bar from (x, y0) to (x, y1), side s, at z = 0. */
function vbar(b, x, y0, y1, s, z = 0) {
  b.box(x - s / 2, y0, z - s / 2, x + s / 2, y1, z + s / 2, 0);
}

/** Spear tip of a railing bar: a little pyramid on (x, y), base side s. */
function spear(b, x, y, s, h) {
  const a = [x - s / 2, y, -s / 2];
  const c = [x + s / 2, y, -s / 2];
  const d = [x + s / 2, y, s / 2];
  const e = [x - s / 2, y, s / 2];
  const t = [x, y + h, 0];
  b.tri(e, d, t);
  b.tri(d, c, t);
  b.tri(c, a, t);
  b.tri(a, e, t);
}

/* ---------------------------------------------------------------------------------- garden railing */

/** The granite plinth of a G3 railing: 2.4 m bay, 0.45 high, chamfered top (drawn at every distance). */
function g3Plinth(b) {
  const L = 2.4;
  const P = 0.45;
  b.mat(COL.granite, 0.75, 0).flags(FLAG.TINT);
  b.box(0, 0, -0.24, L, P - 0.05, 0.24, 3);
  b.quad([0, P - 0.05, 0.24], [L, P - 0.05, 0.24], [L, P, 0.19], [0, P, 0.19]);
  b.quad([0, P, -0.19], [L, P, -0.19], [L, P - 0.05, -0.24], [0, P - 0.05, -0.24]);
  b.quad([0, P, 0.19], [L, P, 0.19], [L, P, -0.19], [0, P, -0.19]);
  b.flags(0);
}

/** G3 cast-iron garden railing (the iron of a bay; the plinth is `g3Plinth`), 2.4 m, top at 1.8. */
function g3Bay(b) {
  const L = 2.4;
  const H = 1.8;
  const P = 0.45;
  b.mat(COL.iron, 0.5, 0.45);
  b.box(0, P + 0.08, -0.025, L, P + 0.13, 0.025, 3);
  b.box(0, H - 0.3, -0.025, L, H - 0.25, 0.025, 3);
  b.box(0, H - 0.75, -0.015, L, H - 0.72, 0.015, 3);
  const n = 18;
  for (let k = 0; k < n; k++) {
    const x = ((k + 0.5) * L) / n;
    vbar(b, x, P, H - 0.08, 0.024);
    spear(b, x, H - 0.08, 0.05, 0.12);
  }
  // rings between the middle rails (one per two bars), cheap octagons
  for (let k = 0; k < n; k += 2) {
    const x = ((k + 1) * L) / n;
    b.push().translate(x, H - 0.51, 0).rotateX(Math.PI / 2);
    b.twoSided((bb) => bb.lathe([[0.07, -0.006], [0.07, 0.006]], 8));
    b.pop();
  }
}

/** Gilded tips (great gardens): the same bay with gold spear tips. */
function g3BayGilt(b) {
  g3Bay(b);
  b.mat(COL.gold, 0.3, 0.9);
  const L = 2.4;
  const H = 1.8;
  const n = 18;
  for (let k = 0; k < n; k++) spear(b, ((k + 0.5) * L) / n, H - 0.075, 0.056, 0.135);
}

/** Granite pier of a garden railing: 0.55 square, 2.1 tall with a cap. */
function g3Post(b) {
  b.mat(COL.granite, 0.75, 0).flags(FLAG.TINT);
  b.box(-0.28, 0, -0.28, 0.28, 1.95, 0.28);
  b.box(-0.33, 1.95, -0.33, 0.33, 2.05, 0.33);
  b.push().translate(0, 2.05, 0);
  b.lathe(
    [
      [0.25, 0],
      [0.2, 0.08],
      [0.06, 0.2],
      [0, 0.22],
    ],
    4,
    { smooth: false, a0: Math.PI / 4, a1: Math.PI / 4 + Math.PI * 2 },
  );
  b.pop();
  b.flags(0);
}

/* --------------------------------------------------------------------------------- yard fences */

/** Welded steel bars, bay 2.5 × 1.6, painted (TINT). */
function barsBay(b) {
  const L = 2.5;
  const H = 1.6;
  b.mat(COL.ironGreen, 0.55, 0.35).flags(FLAG.TINT);
  b.box(0, 0.08, -0.02, L, 0.12, 0.02, 3);
  b.box(0, H - 0.12, -0.02, L, H - 0.08, 0.02, 3);
  const n = 16;
  for (let k = 0; k < n; k++) vbar(b, ((k + 0.5) * L) / n, 0.04, H, 0.018);
  b.flags(0);
}

/** Square steel post 0.08, 1.7 tall with a cap, painted. */
function barsPost(b) {
  b.mat(COL.ironGreen, 0.55, 0.35).flags(FLAG.TINT);
  b.box(-0.04, 0, -0.04, 0.04, 1.66, 0.04);
  b.box(-0.05, 1.66, -0.05, 0.05, 1.7, 0.05);
  b.flags(0);
}

/** Chain-link mesh: galvanised top and bottom wires (the fabric is a card of the atlas), bay 2.5 × 1.8. */
function meshBay(b) {
  const L = 2.5;
  const H = 1.8;
  b.mat(COL.galv, 0.45, 0.8);
  b.box(0, H - 0.03, -0.012, L, H, 0.012, 3);
  b.box(0, 0.06, -0.006, L, 0.075, 0.006, 3);
}

/** Round galvanised post of a mesh fence, 1.9 tall. */
function meshPost(b) {
  b.mat(COL.galv, 0.45, 0.8);
  b.cyl(0.03, 0, 1.9, 7);
}

/** PO-2 concrete panel 4.0 × 2.0 on a 0.3 foot, diamonds drawn by the shader (both faces). */
function po2Bay(b) {
  const L = 4.0;
  b.mat(COL.concrete, 0.92, 0).flags(FLAG.TINT).part(PART.PO2);
  b.box(0, 0.3, -0.08, L, 2.3, 0.08, 3);
  b.part(0);
  b.color(COL.concreteDark);
  b.box(0, 0, -0.1, L, 0.3, 0.1, 3);
  b.box(0, 2.3, -0.1, L, 2.38, 0.1, 3);
  b.flags(0);
}

/** PO-2 post: a concrete column 0.25 square, 2.5 tall. */
function po2Post(b) {
  b.mat(COL.concreteDark, 0.92, 0).flags(FLAG.TINT);
  b.box(-0.13, 0, -0.13, 0.13, 2.5, 0.13);
  b.flags(0);
}

/** Profiled sheet hoarding 2.5 × 2.0 on steel rails (TINT colour), ribs by the shader. */
function sheetBay(b) {
  const L = 2.5;
  b.mat(COL.sheet, 0.5, 0.45).flags(FLAG.TINT).part(PART.RIBS);
  b.box(0, 0.05, -0.02, L, 2.0, 0.02, 3);
  b.part(0).flags(0);
  b.mat(COL.galvDark, 0.6, 0.5);
  b.box(0, 0.4, -0.06, L, 0.46, -0.02, 3);
  b.box(0, 1.6, -0.06, L, 1.66, -0.02, 3);
}

/** Steel post of a hoarding, 2.1 tall. */
function sheetPost(b) {
  b.mat(COL.galvDark, 0.6, 0.5);
  b.box(-0.04, 0, -0.1, 0.04, 2.1, -0.02);
}

/** Wooden plank fence 2.5 × 1.8, weathered (TINT). */
function woodBay(b) {
  const L = 2.5;
  b.mat(COL.wood, 0.9, 0).flags(FLAG.TINT).part(PART.PLANKS);
  b.box(0, 0.05, -0.012, L, 1.8, 0.012, 3);
  b.part(0);
  b.color('#5A4A38');
  b.box(0, 0.35, -0.06, L, 0.43, -0.012, 3);
  b.box(0, 1.4, -0.06, L, 1.48, -0.012, 3);
  b.flags(0);
}

function woodPost(b) {
  b.mat('#4E4034', 0.9, 0).flags(FLAG.TINT);
  b.box(-0.06, 0, -0.14, 0.06, 1.85, -0.02);
  b.flags(0);
}

/** G2 lawn fence: low iron hoops, bay 2.0 × 0.45. */
function lawnBay(b) {
  const L = 2.0;
  b.mat(COL.iron, 0.55, 0.4).flags(FLAG.TINT);
  b.box(0, 0.36, -0.01, L, 0.38, 0.01, 3);
  for (let k = 0; k < 4; k++) {
    const x0 = k * 0.5;
    const pts = [];
    for (let s = 0; s <= 8; s++) {
      const a = (s / 8) * Math.PI;
      pts.push([x0 + 0.25 - Math.cos(a) * 0.25, Math.sin(a) * 0.4, 0]);
    }
    b.tube(pts, 0.008, 4);
  }
  b.flags(0);
}

function lawnPost(b) {
  b.mat(COL.iron, 0.55, 0.4).flags(FLAG.TINT);
  b.box(-0.02, 0, -0.02, 0.02, 0.48, 0.02);
  b.sphere(0.035, 0.5, 6, 3);
  b.flags(0);
}

/** A chain sagging 0.15 between two posts 2.5 apart, hung at 0.6. */
function chainBay(b) {
  b.mat(COL.iron, 0.5, 0.6);
  const pts = [];
  for (let s = 0; s <= 10; s++) {
    const t = s / 10;
    pts.push([t * 2.5, 0.6 - 0.15 * 4 * t * (1 - t), 0]);
  }
  b.tube(pts, 0.012, 4);
}

/** K4 chain post (granite) 0.75. */
function chainPost(b) {
  b.mat(COL.granite, 0.85, 0).flags(FLAG.TINT);
  b.box(-0.11, 0, -0.11, 0.11, 0.68, 0.11);
  b.push().translate(0, 0.68, 0);
  b.lathe(
    [
      [0.155, 0],
      [0.1, 0.06],
      [0, 0.08],
    ],
    4,
    { smooth: false, a0: Math.PI / 4, a1: Math.PI / 4 + Math.PI * 2 },
  );
  b.pop();
  b.flags(0);
}

/* ------------------------------------------------------------------------------------------ walls */

/** Brick wall 3.0 × 2.2 × 0.38 with a sloped coping (TINT brick), brickwork by the shader. */
function brickBay(b) {
  const L = 3.0;
  const H = 2.2;
  b.mat(COL.brick, 0.88, 0).flags(FLAG.TINT).part(PART.BRICK);
  b.box(0, 0, -0.19, L, H - 0.08, 0.19, 3);
  b.part(0).flags(0);
  b.mat('#7A7670', 0.8, 0.1);
  b.box(0, H - 0.08, -0.23, L, H - 0.03, 0.23, 3);
  b.quad([0, H - 0.03, 0.23], [L, H - 0.03, 0.23], [L, H + 0.06, 0], [0, H + 0.06, 0]);
  b.quad([L, H - 0.03, -0.23], [0, H - 0.03, -0.23], [0, H + 0.06, 0], [L, H + 0.06, 0]);
}

/** Pier of a brick wall: 0.52 square, a bit taller, with a cap. */
function brickPost(b) {
  b.mat(COL.brick, 0.88, 0).flags(FLAG.TINT).part(PART.BRICK);
  b.box(-0.26, 0, -0.26, 0.26, 2.3, 0.26);
  b.part(0).flags(0);
  b.mat('#7A7670', 0.8, 0.1);
  b.box(-0.31, 2.3, -0.31, 0.31, 2.38, 0.31);
  b.push().translate(0, 2.38, 0);
  b.lathe(
    [
      [0.3, 0],
      [0, 0.18],
    ],
    4,
    { smooth: false, a0: Math.PI / 4, a1: Math.PI / 4 + Math.PI * 2 },
  );
  b.pop();
}

/** Rendered (stuccoed) wall 3.0 × 2.2 × 0.4 with a plinth and a coping (TINT stucco). */
function stuccoBay(b) {
  const L = 3.0;
  const H = 2.2;
  b.mat('#8C8780', 0.85, 0);
  b.box(0, 0, -0.23, L, 0.35, 0.23, 3);
  b.mat(COL.stucco, 0.9, 0).flags(FLAG.TINT);
  b.box(0, 0.35, -0.2, L, H - 0.1, 0.2, 3);
  b.flags(0);
  b.mat('#9A958C', 0.75, 0.15);
  b.box(0, H - 0.1, -0.25, L, H, 0.25, 3);
}

function stuccoPost(b) {
  b.mat('#8C8780', 0.85, 0);
  b.box(-0.3, 0, -0.3, 0.3, 0.38, 0.3);
  b.mat(COL.stucco, 0.9, 0).flags(FLAG.TINT);
  b.box(-0.27, 0.38, -0.27, 0.27, 2.3, 0.27);
  b.flags(0);
  b.mat('#9A958C', 0.75, 0.15);
  b.box(-0.32, 2.3, -0.32, 0.32, 2.4, 0.32);
}

/** Retaining wall 3.0 × 1.0 × 0.5 of dressed granite (TINT), coping slab. */
function retainBay(b) {
  const L = 3.0;
  b.mat(COL.granite, 0.8, 0).flags(FLAG.TINT).part(PART.STONE);
  b.box(0, 0, -0.25, L, 0.92, 0.25, 3);
  b.box(0, 0.92, -0.3, L, 1.0, 0.3, 3);
  b.part(0).flags(0);
}

/* Stair wells of the underpasses (street.md 10.5; roads/wells.js): the sides under the parapet, its rail and end
   piers, one tread, the doorway at the foot. */

/** Granite side of a well, 3.0 long and 1.0 high, stretched to the depth of the well. */
function wellSide(b) {
  b.mat(COL.granite, 0.8, 0).flags(FLAG.TINT | FLAG.NOSNOW).part(PART.STONE);
  b.box(0, 0, -0.25, 3.0, 1.0, 0.25, 4 | 8);
  b.part(0).flags(0);
}

/** Steel handrail on the coping: y = 0 is the top of the parapet. */
function wellRail(b) {
  b.mat('#8A8E91', 0.35, 0.85);
  b.tube([[0, 0.13, 0], [2.0, 0.13, 0]], 0.024, 6);
  b.box(0.98, 0, -0.012, 1.02, 0.12, 0.012);
}

/** Pier at the open end of a parapet. */
function wellPost(b) {
  b.mat(COL.granite, 0.8, 0).flags(FLAG.TINT).part(PART.STONE);
  b.box(-0.31, 0, -0.31, 0.31, 1.1, 0.31, 4 | 8);
  b.box(-0.35, 1.1, -0.35, 0.35, 1.2, 0.35);
  b.part(0).flags(0);
}

/** A tread one metre wide (x from 0) and one deep, its top at y = 0, the way down along +z; stretched to size. */
function wellStep(b) {
  b.mat(COL.granite, 0.78, 0).flags(FLAG.TINT | FLAG.NOSNOW).part(PART.STONE);
  b.box(0, -1, 0, 1, 0, 1, 1 | 2 | 4 | 16);
  b.part(0).flags(0);
}

/**
 * The doorway at the foot: a recess 2.4 wide, 2.2 high and 0.9 deep behind the wall (z from -0.9 to 0, the way out
 * along +z), tiled, with a lamp under the ceiling and glazed doors to the lit passage.
 */
function wellDoor(b) {
  const W = 1.2;
  const H = 2.2;
  const D = 0.9;
  b.flags(FLAG.NOSNOW);
  b.mat('#B9B4A6', 0.35, 0);
  b.flipped((q) => q.box(-W, 0, -D, W, H, 0, 4 | 32));
  b.mat('#6F6C67', 0.8, 0);
  b.quad([-W, 0.012, 0.02], [W, 0.012, 0.02], [W, 0.012, -D], [-W, 0.012, -D]);
  // steel lintel and jambs round the opening
  b.mat('#4A4D50', 0.5, 0.6);
  b.box(-W, H - 0.1, 0, W, H + 0.02, 0.3, 16);
  for (const s of [-1, 1]) b.box(s < 0 ? -W : W - 0.07, 0, 0, s < 0 ? -W + 0.07 : W, H - 0.1, 0.29, 16);
  // the lamp and the light of the passage in the glass: burning day and night
  b.mat('#FFF3DC', 0.4, 0).part(PART.LAMP_ALWAYS);
  b.box(-0.6, H - 0.17, -0.5, 0.6, H - 0.11, -0.38, 8);
  for (const s of [-1, 1]) {
    const x0 = s < 0 ? -W + 0.1 : 0.06;
    b.mat('#C9BC9C', 0.2, 0).part(PART.LAMP_ALWAYS);
    b.box(x0 + 0.09, 0.32, -D + 0.02, x0 + 0.95, 2.0, -D + 0.05, 1 | 2 | 4 | 8 | 16);
  }
  b.part(0);
  b.mat('#3E4247', 0.45, 0.6);
  b.box(-W, 2.0, -D + 0.02, W, H, -D + 0.09, 16);
  for (const s of [-1, 1]) {
    const x0 = s < 0 ? -W + 0.1 : 0.06;
    b.box(x0, 0, -D + 0.02, x0 + 0.09, 2.0, -D + 0.08, 16);
    b.box(x0 + 0.95, 0, -D + 0.02, x0 + 1.04, 2.0, -D + 0.08, 16);
    b.box(x0 + 0.09, 0, -D + 0.02, x0 + 0.95, 0.32, -D + 0.08, 16);
    b.box(x0 + 0.09, 1.0, -D + 0.05, x0 + 0.95, 1.05, -D + 0.12, 16);
  }
  b.flags(0);
}

/** The blue frame over the head of the stairs of a metro entrance, `М` in its middle; one metre wide, stretched. */
function wellSign(b) {
  b.mat('#3A3D40', 0.5, 0.5);
  for (const s of [-1, 1]) b.box(s * 2 - 0.05, 0, -0.05, s * 2 + 0.05, 2.9, 0.05);
  // (the blue ground is dim behind its letter: as bright as a light box it would turn pale by night)
  b.mat('#0A4F96', 0.4, 0.1).part(PART.LAMP_ALWAYS);
  b.box(-2.1, 2.45, -0.07, 2.1, 2.95, 0.07);
  b.mat('#F4F4F0', 0.3, 0).part(PART.LIT);
  // the letter: two legs and a wide pointed middle, on both faces
  for (const z of [0.072, -0.072]) {
    const f = z > 0 ? 1 : -1;
    const q = (pts) => b.poly((f > 0 ? pts : pts.slice().reverse()).map(([x, y]) => [x, y, z]));
    for (const s of [-1, 1]) {
      const m = (pts) => q(s > 0 ? pts : pts.map(([x, y]) => [-x, y]).reverse());
      m([[0.13, 2.53], [0.2, 2.53], [0.17, 2.87], [0.11, 2.87]]);
      m([[0.0, 2.55], [0.0, 2.66], [-0.11, 2.87], [-0.17, 2.87]].map(([x, y]) => [-x, y]).reverse());
    }
  }
  b.part(0);
}

/** Road guard rail (W-beam) on posts, 4.0 bay, top 0.75. */
function guardBay(b) {
  const L = 4.0;
  b.mat(COL.galv, 0.4, 0.85);
  const prof = [
    [0.0, 0.5],
    [0.07, 0.54],
    [0.07, 0.6],
    [0.0, 0.64],
    [0.07, 0.68],
    [0.07, 0.74],
    [0.0, 0.78],
  ];
  for (let k = 0; k + 1 < prof.length; k++) {
    const [za, ya] = prof[k];
    const [zc, yc] = prof[k + 1];
    b.twoSided((bb) => bb.quad([0, ya, za + 0.05], [L, ya, za + 0.05], [L, yc, zc + 0.05], [0, yc, zc + 0.05]));
  }
}

function guardPost(b) {
  b.mat(COL.galvDark, 0.5, 0.75);
  b.box(-0.05, 0, -0.04, 0.05, 0.76, 0.04);
}

/** Handrail: two tubes at 1.0 and 0.5 on posts, bay 2.0. */
function handBay(b) {
  b.mat(COL.iron, 0.45, 0.6).flags(FLAG.TINT);
  b.tube(
    [
      [0, 1.0, 0],
      [2.0, 1.0, 0],
    ],
    0.025,
    6,
  );
  b.tube(
    [
      [0, 0.5, 0],
      [2.0, 0.5, 0],
    ],
    0.015,
    5,
  );
  b.flags(0);
}

function handPost(b) {
  b.mat(COL.iron, 0.45, 0.6).flags(FLAG.TINT);
  b.cyl(0.022, 0, 1.02, 6);
  b.flags(0);
}

/* ------------------------------------------------------------------------------------- catalogue */

/**
 * @typedef {Object} BayDef
 * @property {string} id
 * @property {(b: Builder) => void} build
 * @property {number} [len] nominal length along x (bays)
 * @property {number} [h] nominal height
 * @property {boolean} [shadow]
 * @property {boolean} [detail] fine geometry: drawn only within the detail distance (a card further)
 */

/** @type {BayDef[]} */
export const BARRIER_MODELS = [
  { id: 'g3_plinth', build: g3Plinth, len: 2.4, h: 1.8, shadow: true },
  { id: 'g3', build: g3Bay, len: 2.4, h: 1.8, shadow: true, detail: true },
  { id: 'g3_gilt', build: g3BayGilt, len: 2.4, h: 1.8, shadow: true, detail: true },
  { id: 'g3_post', build: g3Post, h: 2.27, shadow: true },
  { id: 'bars', build: barsBay, len: 2.5, h: 1.6, shadow: true, detail: true },
  { id: 'bars_post', build: barsPost, h: 1.7, shadow: false },
  { id: 'mesh', build: meshBay, len: 2.5, h: 1.8, shadow: false },
  { id: 'mesh_post', build: meshPost, h: 1.9, shadow: false },
  { id: 'po2', build: po2Bay, len: 4.0, h: 2.38, shadow: true },
  { id: 'po2_post', build: po2Post, h: 2.5, shadow: true },
  { id: 'sheet', build: sheetBay, len: 2.5, h: 2.0, shadow: true },
  { id: 'sheet_post', build: sheetPost, h: 2.1, shadow: false },
  { id: 'wood', build: woodBay, len: 2.5, h: 1.8, shadow: true },
  { id: 'wood_post', build: woodPost, h: 1.85, shadow: false },
  { id: 'lawn', build: lawnBay, len: 2.0, h: 0.45, shadow: false, detail: true },
  { id: 'lawn_post', build: lawnPost, h: 0.53, shadow: false, detail: true },
  { id: 'chain', build: chainBay, len: 2.5, h: 0.6, shadow: false, detail: true },
  { id: 'chain_post', build: chainPost, h: 0.76, shadow: false },
  { id: 'brick', build: brickBay, len: 3.0, h: 2.2, shadow: true },
  { id: 'brick_post', build: brickPost, h: 2.56, shadow: true },
  { id: 'stucco', build: stuccoBay, len: 3.0, h: 2.2, shadow: true },
  { id: 'stucco_post', build: stuccoPost, h: 2.4, shadow: true },
  { id: 'retain', build: retainBay, len: 3.0, h: 1.0, shadow: true },
  { id: 'guard', build: guardBay, len: 4.0, h: 0.78, shadow: false },
  { id: 'guard_post', build: guardPost, h: 0.76, shadow: false },
  { id: 'hand', build: handBay, len: 2.0, h: 1.0, shadow: false, detail: true },
  { id: 'hand_post', build: handPost, h: 1.02, shadow: false, detail: true },
  { id: 'well_side', build: wellSide, len: 3.0, h: 1.0, shadow: true },
  { id: 'well_rail', build: wellRail, len: 2.0, h: 0.15, shadow: false, detail: true },
  { id: 'well_post', build: wellPost, h: 1.2, shadow: true },
  { id: 'well_step', build: wellStep, h: 1.0, shadow: false },
  { id: 'well_door', build: wellDoor, h: 2.2, shadow: false },
  { id: 'well_sign', build: wellSign, h: 2.95, shadow: false },
];

/** Model index by id. */
export const BMODEL = Object.freeze(Object.fromEntries(BARRIER_MODELS.map((m, k) => [m.id, k])));

/** Build every barrier model, in catalogue order. */
export function buildBarrierModels() {
  return BARRIER_MODELS.map((def) => {
    const b = new Builder();
    def.build(b);
    return b.finish();
  });
}
