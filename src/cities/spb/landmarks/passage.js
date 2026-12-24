/**
 * The Passage, Nevsky 48 (R. Zhelyazevich, 1846–1848; rebuilt by S. Kozlov, 1899–1901): a street under a glass roof, 178 m
 * long, that runs through the whole block from Nevsky to Italyanskaya.
 *
 * Measured from street panoramas (camera solved from the nine equal bays, the baked length of the front is 33.42 m;
 * heights +- 0.2 m): nine bays of 3.42 m; a grooved ground floor with basket arches under a belt at 7.95; pilasters of
 * the composite order through two storeys to 17.9; a frieze of running scrolls, the cornice at 20.3, a parapet with
 * pine cones and, over the middle, the attic with the name under a segment pediment, 24.2. In the middle bay a porch
 * of two columns. The front on Italyanskaya: a hall carried out over the pavement on grooved brackets between two bay
 * windows (from photographs taken from the pavement; its heights are estimates).
 *
 * Local frame: +z looks at Nevsky (azimuth 193.4), the house stretches from z = 89 to z = -89.
 */
import { stroke, scroll, rosette, leaf, rinceau } from './passage/ornament.js';
import { cartouche, onRun } from '../../../world/landmark/ext/south-west/common.js';
import { upTri } from '../../../world/landmark/ext/nevsky/roof.js';

/** The baked outline: Nevsky corners, east side, Italyanskaya corners, west side. */
const W0 = [-16.85, 88.91], E0 = [16.56, 89.17], E1 = [16.73, 24.52], E2 = [16.87, -0.38], E3 = [17.14, -89.07], W3 = [-16.86, -88.99];
const L = Math.hypot(E0[0] - W0[0], E0[1] - W0[1]), LR = Math.hypot(W3[0] - E3[0], W3[1] - E3[1]);
/** Bays of the Nevsky front, in the frame of that front (x from its middle). */
const BAY = 3.42, bx = (i) => (i - 4) * BAY, HALF = L / 2;
const CORNER = HALF - 1.03;
const Y = {
  plinth: 1.0, impost: 2.95, sill: 3.55, arch: 6.1, belt: 7.3, floor: 7.95, order: 8.7, cap: 17.9, frieze: 18.2, corn: 19.15,
  top: 20.3, rail: 22.1, attic: 22.85,
};
/** The body behind: eaves on the party walls, the curb and the ridge of the glass street, the front block. */
const EAVE = 17.4, CURB = 19.6, GLASS_R = 22.4, HALL_W = 4.6, BLOCK = 15, BLOCK_R = 23.2, REAR = 14, REAR_R = 21.6;

export const meta = {
  id: 'passage',
  name: 'Пассаж',
  replaces: [60203061],
  at: { e: 1044.34, n: -406.07 },
  facing: 193.38,
  ground: 'curb',
  radius: 92,
  midTo: 900,
  height: 24.3,
  flood: { color: '#FFE0B4', strength: 0.7 },
  glass: { use: 'hall', look: [48, 4, 18, 4] },
  studio: { detail: [-7, 9, 112, 0, 11, 89] },
  lamps: [{ x: -1.0, y: 5.6, z: 89.7, I: 0.5, R: 6 }, { x: 0.9, y: 5.6, z: 89.7, I: 0.5, R: 6 }],
};

export function collision(c) {
  c.ring([W0, E0, E1, E2, E3, W3], -0.4, EAVE);
  c.wall([W0[0], W0[1]], [E0[0], E0[1]], EAVE, Y.rail);
  c.floor([W0, E0, E1, E2, E3, W3], EAVE);
  c.box({ x: 0, z: 0, w: 2 * HALL_W, d: 140, y0: EAVE, y1: CURB, top: true });
  for (const s of [-1, 1]) c.box({ x: s * 1.75 - 0.14, z: 90.0, w: 1.07, d: 1.0, y0: -0.4, y1: 6.7 });
}

function mats(k) {
  const K = k.KIND, S = '#CFC9B6';
  return {
    wall: k.mat(K.plaster, S),
    grooved: k.mat(K.plaster, S, { pattern: 'rustic', param: 53 }),
    trim: k.mat(K.plaster, '#D6D0BE'),
    pil: k.mat(K.plaster, '#D9D4C3'),
    field: k.mat(K.plaster, '#C2BCA8'),
    relief: k.mat(K.plaster, '#D3CDBB'),
    granite: k.mat(K.stone, '#6E6A67', { pattern: 'ashlar', param: 50 }),
    granitePlain: k.mat(K.stone, '#6E6A67'),
    dark: k.mat(K.flat, '#24282B'),
    plate: k.mat(K.polished, '#2A2A2C'),
    brown: k.mat(K.wood, '#6B3B26'),
    oak: k.mat(K.wood, '#8A5A2C'),
    leadFrame: k.mat(K.flat, '#5F6B70'),
    screen: k.mat(K.lamp, '#CFDDF2', { flood: 0.32 }),
    blue: k.mat(K.flat, '#2B4FA0'),
    lamp: k.M.lamp,
    gold: k.M.gold,
    iron: k.M.iron,
    flashing: k.M.metal('#5B6166'),
    roof: k.M.roof('#7C858A'),
    pane: k.mat(K.glass, '#2E3A3C'),
    poster: k.mat(K.glazed, '#5FAFA6', { flood: 0.7 }),
    posterInk: k.mat(K.flat, '#24504C', { flood: 0.5 }),
    roofGlass: k.mat(K.glass, '#5E6E74'),
    bar: k.mat(K.glazed, '#8D979B'),
    barMid: k.mat(K.glazed, '#7E888D'),
    party: k.mat(K.plaster, '#BDB39B'),
    cream: k.mat(K.plaster, '#E8D9AE'),
    creamCut: k.mat(K.plaster, '#E8D9AE', { pattern: 'rustic', param: 60 }),
    white: k.mat(K.plaster, '#EFEBDF'),
    rough: k.mat(K.porous, '#93887A'),
    greyGranite: k.mat(K.stone, '#8B8983'),
    flag: k.mat(K.flat, '#7FA9B4'),
  };
}

/* ---------------------------------------------------------------------------------------------- the Nevsky front */

/** A framed panel `w` x `h` with its middle at `x`, foot at `y`, on the plane `z`: the field sits back, a bead round it. */
function panel(g, m, x, y, w, h, z, t = 0.05, field) {
  g.push();
  if (field) g.mat(field);
  g.quad([x - w / 2, y, z + 0.004], [x + w / 2, y, z + 0.004], [x + w / 2, y + h, z + 0.004], [x - w / 2, y + h, z + 0.004]);
  g.mat(m.trim);
  const s = [[0, 0], [0.035, t * 0.35], [0.035, t * 0.7], [0, t]];
  g.sweepV({ path: [[x - w / 2 + t, y + t], [x - w / 2 + t, y + h - t], [x + w / 2 - t, y + h - t], [x + w / 2 - t, y + t]], closed: true, profile: s, z });
  g.pop();
}

/** A shield in scrolls on the crown of an arch, `w` wide, with sprays to both sides; the middle of it at the origin. */
function crest(g, w, h, d) {
  g.push().scale(1, 1, 0.55);
  cartouche(g, { w: w * 0.42, h, z: 0 });
  g.pop();
  for (const s of [-1, 1]) {
    g.push();
    if (s < 0) g.mirrorX();
    stroke(g, scroll(w * 0.33, -h * 0.12, h * 0.26, 170, -1.2, 9), h * 0.13, d, h * 0.08, h * 0.1);
    leaf(g, w * 0.24, h * 0.02, w * 0.3, 20, -70, h * 0.2, d);
    leaf(g, w * 0.36, -h * 0.3, w * 0.24, -10, -40, h * 0.18, d);
    g.pop();
  }
}

/**
 * One bay of the two upper storeys, the origin at the pavement under its middle; `seg`: the pediment is a segment. Behind
 * the arched windows hang pale blinds, down in most of them, behind the upper ones light curtains [M: photographs].
 */
function upperBay(g, m, seg) {
  const near = g.near;
  g.mat(m.wall);
  if (near) g.wallOpenings({ x0: -BAY / 2, y0: Y.floor, w: BAY, h: Y.cap - Y.floor, holes: [{ x: 0, y: 8.76, w: 1.5, h: 3.24, head: 'round' }, { x: 0, y: 14.2, w: 1.05, h: 2.3 }] });
  g.window({ x: 0, y: 8.76, w: 1.5, h: 3.24, head: 'round', reveal: 0.3, bars: near ? [1, 1] : [1, 2], frame: 0.09, frameMat: m.brown, glassMat: m.pane, glass: 'state', lit: 0.55, sill: false, trimMat: m.trim, surround: { type: 'architrave', w: 0.3, proj: 0.1 } });
  g.window({ x: 0, y: 14.2, w: 1.05, h: 2.3, reveal: 0.28, bars: [1, 1], frame: 0.08, frameMat: m.leadFrame, glassMat: m.pane, glass: 'room', lit: 0.4, sill: false, trimMat: m.trim, surround: { type: 'architrave', w: 0.21, proj: 0.09 } });
  g.mat(m.trim);
  if (!near) {
    g.box({ w: 2.4, h: 0.4, d: 0.18, y: 13.75, z: 0.09, open: 'kb' });
    g.box({ w: 2.05, h: 0.13, d: 0.24, y: 16.9, z: 0.12, open: 'kb' });
    if (seg) g.face([[-1.05, 17.03, 0.18], [1.05, 17.03, 0.18], [0.55, 17.35, 0.18], [0, 17.43, 0.18], [-0.55, 17.35, 0.18]]);
    else g.face([[-1.1, 17.03, 0.18], [1.1, 17.03, 0.18], [0, 17.47, 0.18]]);
    g.mat(m.field);
    g.quad([-1.2, 13.05, 0.05], [1.2, 13.05, 0.05], [1.2, 13.7, 0.05], [-1.2, 13.7, 0.05]);
    return;
  }
  // the transom of the arched window, a rail under the glass of the upper one
  g.push().mat(m.brown);
  g.box({ w: 1.34, h: 0.13, d: 0.09, y: 11.12, z: -0.24, open: 'klr' });
  g.mat(m.leadFrame).box({ w: 0.92, h: 0.07, d: 0.06, y: 15.72, z: -0.24, open: 'klr' });
  g.pop();
  // the dado under the arched window
  g.box({ w: 2.02, h: 0.16, d: 0.14, y: 8.58, z: 0.07, open: 'k' });
  g.box({ w: 2.05, h: 0.18, d: 0.1, y: Y.floor, z: 0.05, open: 'kb' });
  // imposts of the arch and the relief in its spandrels
  for (const s of [-1, 1]) g.box({ w: 0.36, h: 0.13, d: 0.15, x: s * 0.92, y: 11.14, z: 0.075, open: 'k' });
  g.push().mat(m.relief).at(0, 0, 0);
  g.push().at(0, 12.62, 0.02);
  crest(g, 1.5, 0.62, 0.09);
  g.pop();
  for (const s of [-1, 1]) {
    g.push();
    if (s < 0) g.mirrorX();
    stroke(g, scroll(1.02, 12.35, 0.26, 200, -1.3, 11), 0.07, 0.06, 0.05, 0.05);
    leaf(g, 0.62, 12.62, 0.42, -15, -60, 0.13, 0.06);
    leaf(g, 1.14, 12.02, 0.5, -95, 25, 0.13, 0.06);
    rosette(g, 1.02, 12.35, 0.1, 0.06, 5);
    g.pop();
  }
  g.pop();
  // the band of panels between the storeys
  g.mat(m.trim).box({ w: 2.42, h: 0.05, d: 0.06, y: 12.97, z: 0.03, open: 'k' });
  panel(g, m, 0, 13.1, 1.2, 0.52, 0, 0.05, m.field);
  for (const s of [-1, 1]) panel(g, m, s * 0.93, 13.1, 0.4, 0.52, 0, 0.05, m.field);
  g.push().mat(m.relief);
  for (const s of [-1, 1]) {
    g.push().at(0, 13.36, 0.01);
    if (s < 0) g.mirrorX();
    stroke(g, scroll(0.29, 0.0, 0.17, 190, 1.2, 9), 0.05, 0.05, 0.04, 0.04);
    leaf(g, 0.04, -0.02, 0.2, 35, -60, 0.1, 0.05);
    g.pop();
  }
  rosette(g, 0, 13.36, 0.1, 0.06, 6);
  g.pop();
  // the sill course, the consoles and the pediment of the upper window
  g.mat(m.trim);
  g.sweep({ path: [[-1.21, 0], [1.21, 0]], y: 13.75, profile: [[0, 0], [0.07, 0.03], [0.07, 0.15], [0.19, 0.25], [0.19, 0.36], [0, 0.4]], caps: true });
  for (const s of [-1, 1]) {
    // blocks beside the frame, the foot of it wider
    for (const [y, h] of [[14.15, 0.42], [14.95, 0.3], [15.6, 0.3], [16.25, 0.3]]) g.box({ w: 0.24, h, d: 0.07, x: s * 0.86, y, z: 0.035, open: 'k' });
    g.box({ w: 0.3, h: 0.34, d: 0.12, x: s * 0.68, y: 14.15, z: 0.06, open: 'kb' });
    g.box({ w: 0.15, h: 0.22, d: 0.13, x: s * 0.86, y: 16.68, z: 0.065, open: 'kt' });
  }
  g.box({ w: 1.5, h: 0.19, d: 0.05, y: 16.71, z: 0.025, open: 'k' });
  g.sweep({ path: [[-0.98, 0], [-0.98, 0.03], [0.98, 0.03], [0.98, 0]], y: 16.9, profile: [[0, 0], [0.05, 0.04], [0.13, 0.07], [0.13, 0.13], [0, 0.13]], caps: false });
  g.pediment({ w: 1.96, x: 0, y: 17.02, z: 0.03, rise: seg ? 0.33 : 0.38, type: seg ? 'segment' : 'triangle', cornice: { h: 0.1, proj: 0.12 }, recess: 0, depth: 0.03 });
}

/** The parts of a ground-floor bay above its opening: the crest of the arch. */
function archCrest(g, m) {
  g.mat(m.relief);
  g.push().at(0, 6.47, 0.12);
  crest(g, 1.55, 0.66, 0.08);
  g.pop();
}

/** The four shop fronts west of the porch: one glazed opening from the pavement to the arch, a lit screen in its upper half. */
function shopBay(g, m, screen) {
  const w = 2.2, y0 = 0.1, z = 0.12;
  if (!g.near) {
    g.mat(m.dark).face([[-w / 2, y0, z + 0.04], [w / 2, y0, z + 0.04], [w / 2, 5.6, z + 0.04], [0.55, 6.02, z + 0.04], [0, 6.12, z + 0.04], [-0.55, 6.02, z + 0.04], [-w / 2, 5.6, z + 0.04]]);
    g.mat(screen ? m.screen : m.pane).quad([-0.92, 3.9, z + 0.08], [0.92, 3.9, z + 0.08], [0.92, 5.65, z + 0.08], [-0.92, 5.65, z + 0.08]);
    g.mat({ ...m.pane, aux: g.litAux(0.9) }).glass('shop');
    g.pane({ x: 0, y: 0.35, w: 1.9, h: 3.1, z: z + 0.08, bars: [2, 1], frame: m.dark.rgb, drawn: true });
    g.glass();
    return;
  }
  g.window({ x: 0, y: y0, z, w, h: 6.05, head: 'segment', rise: 0.55, reveal: 0.3, bars: [1, 1], frame: 0.13, frameMat: m.dark, glassMat: m.pane, lit: 0.9, glass: 'shop', sill: false });
  g.push().mat(m.dark);
  g.box({ w: w - 0.1, h: 0.42, d: 0.1, y: 3.46, z: z - 0.24, open: 'klr' });
  g.box({ w: 0.07, h: 3.3, d: 0.08, y: y0, z: z - 0.23, open: 'ktb' });
  for (const s of [-1, 1]) g.box({ w: 0.06, h: 3.3, d: 0.08, x: s * 0.84, y: y0, z: z - 0.23, open: 'ktb' });
  g.box({ w: w - 0.1, h: 0.2, d: 0.08, y: y0, z: z - 0.23, open: 'klr' });
  g.mat(m.iron);
  for (const s of [-1, 1]) g.box({ w: 0.035, h: 0.6, d: 0.05, x: s * 0.13, y: 1.0, z: z - 0.15 });
  if (screen) {
    g.mat(m.screen);
    const e = 0.93, zz = z - 0.21;
    g.face([[-e, 3.95, zz], [e, 3.95, zz], [e, 5.52, zz], [0.5, 5.82, zz], [0, 5.92, zz], [-0.5, 5.82, zz], [-e, 5.52, zz]]);
  }
  g.pop();
}

/** The poster that fills a window over the doors, on the plane `z`: the outline of the opening, `e` inside it. */
function poster(g, m, w, z, e) {
  const a = w / 2 - e, y0 = Y.sill + e, y1 = Y.sill + 1.95, top = Y.sill + 2.55 - e;
  g.push().mat(m.poster);
  g.face([[-a, y0, z], [a, y0, z], [a, y1, z], [a * 0.72, y1 + 0.3, z], [a * 0.38, top - 0.06, z], [0, top, z], [-a * 0.38, top - 0.06, z], [-a * 0.72, y1 + 0.3, z], [-a, y1, z]]);
  if (g.near) {
    // the name of the house in a frame, and rules of small print under it
    g.mat(m.posterInk);
    const yy = Y.sill + 1.5, fw = 0.72, fh = 0.2, zz = z + 0.012;
    for (const s of [-1, 1]) {
      g.quad([-fw, yy + s * fh - 0.012, zz], [fw, yy + s * fh - 0.012, zz], [fw, yy + s * fh + 0.012, zz], [-fw, yy + s * fh + 0.012, zz]);
      g.quad([s * fw - 0.012, yy - fh, zz], [s * fw + 0.012, yy - fh, zz], [s * fw + 0.012, yy + fh, zz], [s * fw - 0.012, yy + fh, zz]);
    }
  }
  g.pop();
}

/** The four bays east of the porch: a double door below, a window with a poster under the basket arch above, the belt between them. */
function doorBay(g, m) {
  const w = 2.24, z = 0.12;
  if (g.near) {
    g.window({ x: 0, y: Y.sill, z, w, h: 2.55, head: 'segment', rise: 0.6, reveal: 0.28, bars: [1, 1], frame: 0.09, frameMat: m.leadFrame, glassMat: m.pane, lit: 0, glass: 'shop', sill: false });
    poster(g, m, w, z - 0.2, 0.09);
    g.push().mat(m.wall).ao(0.75);
    // the reveal of the doorway, then the leaves folded back into it
    for (const s of [-1, 1]) g.quad(...(s < 0 ? [[-w / 2, 0.12, z], [-w / 2, 0.12, z - 0.45], [-w / 2, 2.65, z - 0.45], [-w / 2, 2.65, z]] : [[w / 2, 0.12, z - 0.45], [w / 2, 0.12, z], [w / 2, 2.65, z], [w / 2, 2.65, z - 0.45]]));
    g.quad([-w / 2, 2.65, z - 0.45], [w / 2, 2.65, z - 0.45], [w / 2, 2.65, z], [-w / 2, 2.65, z]);
    g.quad([-w / 2, 0.12, z], [w / 2, 0.12, z], [w / 2, 0.12, z - 0.45], [-w / 2, 0.12, z - 0.45]);
    g.pop();
    g.push().mat({ ...m.pane, aux: g.litAux(0.95) }).glass('shop');
    g.pane({ x: 0, y: 0.12, w: w, h: 2.53, z: z - 0.45, bars: [2, 1], frame: m.oak.rgb });
    g.glass();
    g.mat(m.oak);
    const zz = z - 0.4;
    for (const x of [-1.07, -0.56, 0, 0.56, 1.07]) g.box({ w: x ? 0.11 : 0.16, h: 2.5, d: 0.09, x, y: 0.12, z: zz, open: 'ktb' });
    g.box({ w: w, h: 0.16, d: 0.1, y: 2.49, z: zz, open: 'klrt' });
    g.box({ w: w, h: 0.12, d: 0.09, y: 2.05, z: zz, open: 'klr' });
    g.box({ w: w, h: 0.5, d: 0.08, y: 0.12, z: zz, open: 'klrb' });
    g.mat(m.gold);
    for (const s of [-1, 1]) g.box({ w: 0.035, h: 0.5, d: 0.05, x: s * 0.17, y: 1.0, z: zz + 0.07 });
    g.pop();
  } else {
    g.mat(m.oak).quad([-w / 2, 0.12, z + 0.04], [w / 2, 0.12, z + 0.04], [w / 2, 2.65, z + 0.04], [-w / 2, 2.65, z + 0.04]);
    g.mat({ ...m.pane, aux: g.litAux(0.9) }).glass('shop');
    g.pane({ x: 0, y: 0.6, w: 1.9, h: 1.85, z: z + 0.08, bars: [2, 1], frame: m.oak.rgb, drawn: true });
    g.glass();
    poster(g, m, w, z + 0.08, 0.05);
  }
}

/** The grooved ground floor with the belt over it. */
function groundFloor(g, k, m) {
  const z = 0.12;
  if (g.far) {
    g.mat(m.granitePlain).quad([-HALF, 0, z], [HALF, 0, z], [HALF, Y.plinth, z], [-HALF, Y.plinth, z]);
    g.mat({ ...m.wall, ...k.mat(k.KIND.plaster, '#CFC9B6', { pattern: 'windows', param: 10 * 16 + 12 }) });
    const e = 4.5 * BAY;
    g.quad([-e, Y.plinth, z], [e, Y.plinth, z], [e, Y.belt, z], [-e, Y.belt, z], [[0, 0.1], [9, 0.1], [9, 1.1], [0, 1.1]]);
    g.mat(m.wall);
    for (const s of [-1, 1]) g.quad([Math.min(s * e, s * HALF), Y.plinth, z], [Math.max(s * e, s * HALF), Y.plinth, z], [Math.max(s * e, s * HALF), Y.belt, z], [Math.min(s * e, s * HALF), Y.belt, z]);
    for (const s of [-1, 1]) g.quad(...(s > 0 ? [[HALF, 0, z], [HALF, 0, -0.1], [HALF, Y.floor, -0.1], [HALF, Y.floor, z]] : [[-HALF, 0, -0.1], [-HALF, 0, z], [-HALF, Y.floor, z], [-HALF, Y.floor, -0.1]]));
    g.mat(m.trim).box({ w: 2 * HALF + 0.9, h: Y.floor - Y.belt, d: 0.6, y: Y.belt, z: 0.3, open: 'k' });
    return;
  }
  const holes = [];
  for (let i = 0; i < 9; i++) {
    if (i < 4) holes.push({ x: bx(i), y: 0.1, w: 2.2, h: 6.05, head: 'segment', rise: 0.55 });
    else if (i === 4) holes.push({ x: 0, y: 0.1, w: 2.37, h: 5.83, head: 'round' });
    else holes.push({ x: bx(i), y: 0.12, w: 2.24, h: 2.53 }, { x: bx(i), y: Y.sill, w: 2.24, h: 2.55, head: 'segment', rise: 0.6 });
  }
  g.mat(g.near ? m.grooved : m.wall);
  if (g.near) g.wallOpenings({ x0: -HALF, y0: 0, w: 2 * HALF, h: Y.belt, z, holes });
  else g.wallOpenings({ x0: -HALF, y0: 0, w: 2 * HALF, h: Y.belt, z, holes: [holes[4]] });
  g.quad([-HALF, 0, -0.1], [-HALF, 0, z], [-HALF, Y.belt, z], [-HALF, Y.belt, -0.1]);
  g.quad([HALF, 0, z], [HALF, 0, -0.1], [HALF, Y.belt, -0.1], [HALF, Y.belt, z]);

  // granite plinth, the impost belt and the dark plates on the piers
  const piers = [];
  for (let i = 0; i < 10; i++) {
    const a = i === 0 ? -HALF : bx(i - 1) + (i - 1 < 4 ? 1.1 : i - 1 === 4 ? 1.185 : 1.12);
    const b = i === 9 ? HALF : bx(i) - (i < 4 ? 1.1 : i === 4 ? 1.185 : 1.12);
    piers.push([a, b]);
  }
  piers.forEach(([a, b], i) => {
    const w = b - a, x = (a + b) / 2;
    g.mat(m.granite).box({ w: w + 0.02, h: Y.plinth, d: 0.1, x, y: 0, z: z + 0.05, open: 'kb' });
    if (i === 4 || i === 5) return;
    if (!g.near) {
      g.mat(m.plate).quad([x - 0.4, 1.6, z + 0.05], [x + 0.4, 1.6, z + 0.05], [x + 0.4, 2.3, z + 0.05], [x - 0.4, 2.3, z + 0.05]);
      return;
    }
    const pw = i === 0 || i === 9 ? 1.15 : 0.62;
    panel(g, m, x, 1.48, pw + 0.24, 0.94, z, 0.07, m.plate);
    g.mat(m.gold).box({ w: pw * 0.5, h: 0.035, d: 0.01, x, y: 2.0, z: z + 0.012, open: 'k' });
    g.box({ w: pw * 0.3, h: 0.03, d: 0.01, x, y: 1.86, z: z + 0.012, open: 'k' });
  });
  // the impost belt: broken by the tall shop fronts, running through under the windows of the other half
  const prof = g.near ? [[0, 0], [0.05, 0.03], [0.05, 0.16], [0.12, 0.2], [0.17, 0.3], [0.17, 0.38], [0, 0.42]] : [[0, 0], [0.15, 0.2], [0.15, 0.4], [0, 0.42]];
  g.mat(m.trim);
  for (const [a, b] of [...piers.slice(0, 5), [piers[5][0], HALF]]) g.sweep({ path: [[a, z], [b, z]], y: Y.impost, profile: prof, caps: true });
  if (g.near) {
    // the upper windows stand on a low sill; quiet mouldings run under the plain frieze
    g.sweep({ path: [[-HALF, z], [HALF, z]], y: 6.82, profile: [[0, 0], [0.05, 0.02], [0.05, 0.07], [0, 0.09]], caps: true });
    const c = g.part((p) => archCrest(p, m));
    for (let i = 0; i < 9; i++) if (i !== 4) g.put(c, bx(i), 0, 0);
  }
  const shop = [true, false].map((s) => g.part((p) => shopBay(p, m, s)));
  for (let i = 0; i < 4; i++) g.put(shop[0], bx(i), 0, 0);
  const door = g.part((p) => doorBay(p, m));
  for (let i = 5; i < 9; i++) g.put(door, bx(i), 0, 0);
  for (let i = 5; i < 9; i++) {
    // the posters of the house over the doors [M: photographs]; their small print is not legible there
    const lines = i % 2 ? [['ПАССАЖЪ', 1.5, 0.22, 1.24], ['УНИВЕРМАГ', 0.95, 0.15, 1.2], ['С 1848 ГОДА', 0.62, 0.15, 1.2]] : [['ПАССАЖЪ', 1.5, 0.22, 1.24], ['ГЛАВНЫЙ ВХОД', 0.95, 0.15, 1.4], ['С НЕВСКОГО ПРОСПЕКТА', 0.62, 0.1, 1.4]];
    for (const [text, dy, h, w] of lines) g.text({ text, x: bx(i), y: Y.sill + dy, z: g.near ? z - 0.18 : z + 0.1, h, w, font: 'sans', mat: m.posterInk });
  }
  for (const i of [0, 2]) g.text({ text: 'РИВ ГОШ', x: bx(i), y: 4.62, z: z - 0.2, h: 0.24, w: 1.45, font: 'sans', bold: true, mat: m.blue });

  // the belt cornice on pairs of mutules
  g.mat(m.trim);
  const path = [[-HALF, -0.1], [-HALF, z], [HALF, z], [HALF, -0.1]];
  g.sweep({ path, y: Y.belt, profile: g.near ? [[0, 0], [0.08, 0], [0.08, 0.12], [0.2, 0.2], [0.42, 0.24], [0.42, 0.42], [0.48, 0.46], [0.52, 0.56], [0.52, 0.62], [-0.12, 0.65]] : [[0, 0], [0.42, 0.24], [0.52, 0.62], [-0.12, 0.65]], caps: false });
  if (g.near) {
    const pair = g.part((p) => {
      p.mat(m.trim);
      for (const s of [-1, 1]) {
        p.box({ w: 0.34, h: 0.16, d: 0.36, x: s * 0.38, y: Y.belt + 0.08, z: z + 0.18, open: 'kt' });
        for (const q of [-0.1, 0, 0.1]) p.box({ w: 0.05, h: 0.05, d: 0.2, x: s * 0.38 + q, y: Y.belt + 0.03, z: z + 0.2, open: 'kt' });
      }
    });
    for (let i = 0; i < 8; i++) if (i !== 3 && i !== 4) g.put(pair, bx(i) + BAY / 2, 0, 0);
    for (const s of [-1, 1]) g.put(pair, s * CORNER, 0, 0);
    // two pairs of flags on the piers, the number of the house
    for (const x of [bx(1) - BAY / 2, bx(6) + BAY / 2]) flags(g, m, x, 4.4, z);
    g.plaque({ text: 'НЕВСКИЙ ПР.\n48', w: 0.62, h: 0.42, x: bx(7) + BAY / 2 - 0.05, y: 3.75, z, mat: k.mat(k.KIND.glazed, '#1E3E8C'), textMat: k.mat(k.KIND.flat, '#F4F4F0') });
  }
}

/** A bracket with two crossed flags. */
function flags(g, m, x, y, z) {
  g.push().at(x, y, z).mat(m.iron);
  g.box({ w: 0.16, h: 0.7, d: 0.06, z: 0.03, open: 'k' });
  for (const s of [-1, 1]) {
    g.tube({ path: [[0, 0.2, 0.06], [s * 1.0, 1.75, 0.85]], r: 0.022, segments: 5 });
    g.push().mat(m.flag);
    const a = [s * 0.5, 0.98, 0.45], b = [s * 0.98, 1.72, 0.83], c = [s * 0.93, 0.86, 0.8], d = [s * 0.5, 0.42, 0.44];
    g.face([d, c, b, a]);
    g.face([a, b, c, d]);
    g.pop();
  }
  g.pop();
}

/** The porch in the middle bay: two columns on granite, a short entablature with the name, a pediment; the way in behind it. */
function porch(g, k, m) {
  const z = 0.12, zc = 0.92, fr = 1.45;
  if (g.far) {
    g.mat(m.trim);
    for (const s of [-1, 1]) g.box({ w: 0.6, h: 6.8, d: 0.6, x: s * 1.75, y: 0, z: zc, open: 'tb' });
    g.box({ w: 4.3, h: 0.8, d: fr, y: 6.75, z: z + fr / 2, open: 'k' });
    g.face([[-2.55, 7.6, z + fr], [2.55, 7.6, z + fr], [0, 8.7, z + fr]]);
    g.face([[-2.55, 7.6, 0], [-2.55, 7.6, z + fr], [0, 8.7, z + fr], [0, 8.7, 0]]);
    g.face([[2.55, 7.6, z + fr], [2.55, 7.6, 0], [0, 8.7, 0], [0, 8.7, z + fr]]);
    g.mat(m.dark).quad([-1.18, 0.1, z + 0.05], [1.18, 0.1, z + 0.05], [1.18, 5.6, z + 0.05], [-1.18, 5.6, z + 0.05]);
    return;
  }
  // the deep doorway: a soffit, the glazed screen, a transom, two doors
  const D = 1.35, w = 2.37, top = 5.93;
  g.push().mat(m.wall).ao(0.7);
  const out = k.openingOutline({ x: 0, y: 0.1, w, h: top - 0.1, head: 'round' }, g.seg(12, 8));
  for (let i = 0; i < out.length; i++) {
    const a = out[i], b = out[(i + 1) % out.length];
    if (i === 0) g.mat(m.granitePlain);
    else g.mat(m.wall);
    g.quad([a[0], a[1], z], [b[0], b[1], z], [b[0], b[1], z - D], [a[0], a[1], z - D]);
  }
  g.pop();
  g.push().mat({ ...m.pane, aux: 1 + Math.floor(40) }).glass('hall');
  g.pane({ x: 0, y: 0.1, w, h: top - 0.1, z: z - D, head: 'round', bars: [3, 3], frame: m.oak.rgb, pts: out });
  g.glass();
  g.mat(m.brown);
  g.box({ w, h: 0.24, d: 0.14, y: 2.62, z: z - D + 0.08, open: 'klr' });
  g.box({ w, h: 0.12, d: 0.12, y: 4.7, z: z - D + 0.08, open: 'klr' });
  for (const x of [-1.12, -0.4, 0.4, 1.12]) g.box({ w: 0.11, h: x === -1.12 || x === 1.12 ? 4.65 : 5.6, d: 0.12, x, y: 0.1, z: z - D + 0.08, open: 'ktb' });
  g.pop();
  if (g.near) {
    g.mat(m.trim).sweepV({ path: [[-w / 2, 3.35], ...k.archPoints(w, w / 2, 12).map((p) => [p[0], top - w / 2 + p[1]]), [w / 2, 3.35]], profile: k.profiles.architrave ? k.profiles.architrave(0.2, 0.08) : [[0, 0], [0.08, 0], [0.08, 0.2], [0, 0.2]], z, caps: true });
  }

  // columns
  const col = g.part((p) => {
    p.mat(m.granitePlain).box({ w: 1.07, h: 1.42, d: 1.12, y: 0, open: 'b' });
    p.box({ w: 1.15, h: 0.15, d: 1.2, y: 1.42 });
    p.mat(m.pil);
    if (p.near) {
      p.box({ w: 0.86, h: 0.12, d: 0.86, y: 1.57, open: 'b' });
      p.lathe({ profile: [[0.42, 1.69], [0.43, 1.76], [0.36, 1.82], [0.39, 1.88], [0.33, 1.95], [0.33, 2.9], [0.37, 2.93], [0.37, 3.0], [0.42, 3.05], [0.44, 3.18], [0.44, 3.26], [0.34, 3.32], [0.31, 3.42], [0.265, 3.5], [0.265, 4.3], [0.225, 6.18], [0.26, 6.21], [0.26, 6.27], [0.225, 6.29], [0.23, 6.4], [0.33, 6.52], [0.35, 6.55]], segments: 18, crease: 40 });
      p.box({ w: 0.78, h: 0.12, d: 0.78, y: 6.55 });
    } else {
      p.lathe({ profile: [[0.42, 1.57], [0.33, 1.95], [0.33, 3.0], [0.44, 3.2], [0.27, 3.45], [0.23, 6.25], [0.35, 6.55]], segments: 8 });
      p.box({ w: 0.78, h: 0.12, d: 0.78, y: 6.55 });
    }
  });
  for (const s of [-1, 1]) {
    g.put(col, s * 1.75, 0, zc);
    // the pilaster behind each column
    g.mat(m.pil).box({ w: 0.6, h: Y.belt - 0.6, d: 0.1, x: s * 1.62, y: 0, z: z + 0.05, open: 'kb' });
  }
  // the entablature: a box on the columns
  const hw = 2.12, zf = z + fr;
  const path = [[-hw, z], [-hw, zf], [hw, zf], [hw, z]];
  g.mat(m.trim);
  g.sweep({ path, y: 6.67, profile: [[0, 0], [0, 0.88]], caps: false });
  g.push().ao(0.62).quad([-hw, 6.67, z], [hw, 6.67, z], [hw, 6.67, zf], [-hw, 6.67, zf]).pop();
  g.sweep({ path, y: 6.67, profile: [[0, 0], [0.03, 0], [0.03, 0.12], [0, 0.14]], caps: false });
  g.sweep({ path, y: 7.5, profile: g.near ? [[0, 0], [0.1, 0.05], [0.3, 0.1], [0.3, 0.2], [0.38, 0.24], [0, 0.26]] : [[0, 0], [0.36, 0.12], [0.36, 0.24], [0, 0.26]], caps: false });
  g.pediment({ w: 2 * hw, y: 7.74, z: zf, rise: 0.86, cornice: { h: 0.2, proj: 0.36 }, recess: 0.06, depth: fr, roofMat: m.flashing, tympanumMat: m.wall });
  g.text({ text: 'ПАССАЖЪ', x: 0, y: 6.95, z: zf + 0.02, h: 0.42, w: 3.5, bold: true, spacing: 0.22, mat: m.gold });
  if (g.near) {
    // two globes beside the arch, a lantern under the ceiling, a star of lamps on the pediment
    for (const s of [-1, 1]) {
      g.mat(m.iron).tube({ path: [[s * 0.95, 5.95, z], [s * 0.95, 6.02, z + 0.3], [s * 0.95, 5.8, z + 0.42]], r: 0.02, segments: 5 });
      g.push().mat(m.lamp).at(s * 0.95, 5.6, z + 0.42);
      g.ball({ r: 0.18, segments: 12, rings: 8 });
      g.pop();
    }
    g.mat(m.iron).box({ w: 0.02, h: 0.25, d: 0.02, y: 6.42, z: 0.95 });
    g.push().mat(m.lamp).at(0, 6.32, 0.95);
    g.ball({ r: 0.11, segments: 8, rings: 5 });
    g.pop();
  } else {
    g.mat(m.lamp);
    for (const s of [-1, 1]) g.box({ w: 0.3, h: 0.3, d: 0.3, x: s * 0.95, y: 5.45, z: z + 0.42 });
  }
}

/** The pilasters of the two upper storeys on their pedestals. */
function order(g, m) {
  const h = Y.cap - Y.order, proj = 0.26;
  if (g.far) {
    g.mat(m.pil);
    for (let i = 0; i < 8; i++) g.quad([bx(i) + BAY / 2 - 0.5, Y.floor, 0.12], [bx(i) + BAY / 2 + 0.5, Y.floor, 0.12], [bx(i) + BAY / 2 + 0.5, Y.cap, 0.12], [bx(i) + BAY / 2 - 0.5, Y.cap, 0.12]);
    for (const s of [-1, 1]) g.quad([s * CORNER - 0.65, Y.floor, 0.12], [s * CORNER + 0.65, Y.floor, 0.12], [s * CORNER + 0.65, Y.cap, 0.12], [s * CORNER - 0.65, Y.cap, 0.12]);
    return;
  }
  const one = g.part((p) => {
    p.mat(m.pil);
    if (p.near) {
      p.box({ w: 1.42, h: 0.14, d: 0.46, y: Y.floor, z: 0.23, open: 'kb' });
      p.box({ w: 1.3, h: 0.5, d: 0.4, y: Y.floor + 0.14, z: 0.2, open: 'kb' });
      p.box({ w: 1.44, h: 0.11, d: 0.47, y: Y.order - 0.11, z: 0.235, open: 'k' });
    } else p.box({ w: 1.4, h: Y.order - Y.floor, d: 0.42, y: Y.floor, z: 0.21, open: 'kb' });
    p.pilaster({ order: 'composite', w: 1.0, h, proj, y: Y.order, capMat: m.trim });
  });
  for (let i = 0; i < 8; i++) g.put(one, bx(i) + BAY / 2, 0, 0);
  for (const s of [-1, 1]) {
    g.push().at(s * CORNER, 0, 0).scale(1.3, 1, 1);
    g.put(one, 0, 0, 0);
    g.pop();
    if (g.near) {
      panel(g, m, s * CORNER, 16.02, 1.0, 0.52, proj, 0.05, m.field);
      g.mat(m.trim);
      g.box({ w: 1.38, h: 0.07, d: proj + 0.04, x: s * CORNER, y: 15.88, z: (proj + 0.04) / 2, open: 'k' });
    }
  }
}

/** Entablature with its frieze of scrolls, the parapet with pine cones, the attic. */
function crown(g, k, m) {
  const zf = 0.22;
  // the lower face of the architrave, from the pilasters to the wall
  g.push().mat(m.trim).ao(0.7).quad([-HALF, Y.cap, -0.6], [HALF, Y.cap, -0.6], [HALF, Y.cap, zf], [-HALF, Y.cap, zf]).pop();
  const path = [[-HALF, -0.6], [-HALF, zf], [HALF, zf], [HALF, -0.6]];
  if (g.far) {
    g.mat(m.wall).sweep({ path, y: Y.cap, profile: [[0, 0], [0, Y.corn - Y.cap]], caps: true });
    g.mat(m.trim).sweep({ path, y: Y.corn, profile: [[0, 0], [1.05, 0.6], [1.05, Y.top - Y.corn], [-0.3, Y.top - Y.corn]], caps: true });
  } else {
    g.mat(m.trim);
    g.sweep({ path, y: Y.cap, profile: g.near ? [[0, 0], [0, 0.13], [0.03, 0.14], [0.03, 0.24], [0.07, 0.3], [0, 0.34]] : [[0, 0], [0, 0.3]], caps: true });
    g.mat(m.field).sweep({ path, y: Y.frieze, profile: [[0, 0], [0, Y.corn - Y.frieze]], caps: true });
    g.mat(m.trim);
    const n = Math.round((2 * HALF) / 0.62);
    if (g.near) {
      g.sweep({ path, y: Y.corn, profile: [[0, 0], [0.05, 0], [0.05, 0.05], [0.12, 0.08], [0.12, 0.3], [0.2, 0.36], [0.2, 0.62], [0.92, 0.64], [0.92, 0.86], [0.97, 0.89], [1.03, 1.0], [1.06, 1.1]], caps: true });
      g.mat(m.flashing).sweep({ path, y: Y.corn + 1.1, profile: [[1.06, 0], [1.08, 0.0], [1.08, 0.05], [-0.3, 0.16]], caps: true });
      const dent = g.part((p) => p.mat(m.trim).box({ w: 0.09, h: 0.15, d: 0.1, y: Y.corn + 0.12, z: zf + 0.16, open: 'kt' }));
      const dn = Math.floor((2 * HALF) / 0.17);
      for (let i = 0; i <= dn; i++) g.put(dent, -HALF + (i * 2 * HALF) / dn, 0, 0);
      const mod = g.part((p) => {
        p.mat(m.trim).box({ w: 0.2, h: 0.2, d: 0.62, y: Y.corn + 0.42, z: zf + 0.51, open: 'kt' });
        p.box({ w: 0.26, h: 0.05, d: 0.68, y: Y.corn + 0.585, z: zf + 0.52, open: 'kt' });
      });
      for (let i = 0; i <= n; i++) g.put(mod, -HALF - 0.1 + (i * (2 * HALF + 0.2)) / n, 0, 0);
      // the running scrolls
      const half = g.part((p) => {
        p.mat(m.relief);
        rinceau(p, BAY / 2, (Y.corn - Y.frieze) * 1.22, 0.075);
      });
      const yc = (Y.frieze + Y.corn) / 2 + 0.02;
      for (let i = 0; i < 9; i++) {
        g.put(half, bx(i), yc, zf + 0.004);
        g.push().at(bx(i), yc, zf + 0.004).mirrorX();
        g.put(half, 0, 0, 0);
        g.pop();
        g.mat(m.relief);
        g.push().at(0, 0, zf + 0.004);
        rosette(g, bx(i), yc, 0.22, 0.09, 8);
        if (i < 8) rosette(g, bx(i) + BAY / 2, yc, 0.12, 0.07, 6);
        g.pop();
      }
      for (const s of [-1, 1]) {
        g.push().at(s * (4.5 * BAY), yc, zf + 0.004);
        if (s < 0) g.mirrorX();
        stroke(g, scroll(0.62, 0, 0.3, 180, -1.3, 12), 0.09, 0.07, 0.06, 0.06);
        leaf(g, 0.05, 0.02, 0.4, 40, -80, 0.15, 0.07);
        g.pop();
      }
    } else {
      g.sweep({ path, y: Y.corn, profile: [[0, 0], [0.2, 0.36], [0.2, 0.62], [0.92, 0.64], [1.06, 1.1]], caps: true });
      g.mat(m.flashing).sweep({ path, y: Y.corn + 1.1, profile: [[1.06, 0], [1.06, 0.05], [-0.3, 0.16]], caps: true });
      g.mat(k.mat(k.KIND.plaster, '#D6D0BE', { pattern: 'dentils', param: 62 }));
      g.quad([-HALF - 0.4, Y.corn + 0.36, zf + 0.5], [HALF + 0.4, Y.corn + 0.36, zf + 0.5], [HALF + 0.4, Y.corn + 0.64, zf + 0.5], [-HALF - 0.4, Y.corn + 0.64, zf + 0.5]);
      g.mat(m.relief);
      for (let i = 0; i < 9; i++) g.push().at(bx(i), 18.68, zf + 0.03).face([[-0.22, 0, 0], [0, -0.22, 0], [0.22, 0, 0], [0, 0.22, 0]]).pop();
    }
  }

  // the parapet
  const zp = -0.02, d = 0.42, yb = Y.top - 0.05;
  g.mat(m.wall);
  const ring = [[-HALF, zp], [HALF, zp], [HALF, zp - d], [-HALF, zp - d]];
  g.sweep({ path: ring, closed: true, y: yb, profile: [[0, 0], [0, Y.rail - 0.18 - yb]], caps: false });
  g.mat(m.trim).sweep({ path: ring, closed: true, y: Y.rail - 0.18, profile: g.near ? [[0, 0], [0.05, 0.04], [0.09, 0.06], [0.09, 0.15], [-d / 2, 0.19]] : [[0, 0], [0.08, 0.06], [0.08, 0.15], [-d / 2, 0.19]], caps: false });
  if (g.near) g.sweep({ path: ring.slice(0, 2), y: yb, profile: [[0, 0], [0.07, 0], [0.07, 0.3], [0, 0.36]], caps: true });
  const posts = [];
  for (let i = 0; i < 8; i++) if (i !== 3 && i !== 4) posts.push(bx(i) + BAY / 2);
  posts.push(CORNER + 0.1);
  const post = (cone) => g.part((p) => {
    p.mat(m.trim);
    if (p.far) {
      p.box({ w: 0.6, h: 2.1, d: 0.55, y: yb, z: zp - 0.2, open: 'b' });
      if (cone) p.box({ w: 0.25, h: 0.5, d: 0.25, y: yb + 2.1, z: zp - 0.2, open: 'b' });
      return;
    }
    p.box({ w: 0.66, h: 2.0, d: 0.62, y: yb, z: zp - 0.2, open: 'b' });
    p.sweep({ path: [[-0.33, zp - 0.51], [-0.33, zp + 0.11], [0.33, zp + 0.11], [0.33, zp - 0.51]], closed: true, y: yb + 1.95, profile: p.near ? [[0, 0], [0.09, 0.05], [0.09, 0.15], [-0.31, 0.25]] : [[0, 0], [0.09, 0.05], [0.09, 0.15], [-0.31, 0.25]] });
    if (p.near) panel(p, m, 0, yb + 0.55, 0.44, 1.15, zp + 0.11, 0.05, m.field);
    if (!cone) return;
    // a pine cone on a foot
    p.push().at(0, yb + 2.15, zp - 0.2).mat(m.trim);
    p.lathe({ profile: p.near ? [[0.17, 0], [0.17, 0.06], [0.08, 0.1], [0.07, 0.16], [0.15, 0.2], [0.17, 0.3], [0.14, 0.43], [0.07, 0.55], [0, 0.62]] : [[0.15, 0], [0.07, 0.14], [0.16, 0.28], [0, 0.62]], segments: p.near ? 10 : 6 });
    p.pop();
  });
  const cone = post(true), bare = post(false);
  for (const x of posts) g.put(cone, x, 0, 0);
  g.put(bare, -CORNER - 0.1, 0, 0);
  if (g.near) {
    // long sunk fields between the posts
    const xs = [-CORNER - 0.1, bx(0) + BAY / 2, bx(1) + BAY / 2, bx(2) + BAY / 2, -2.6];
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) panel(g, m, (s * (xs[i] + xs[i + 1])) / 2, yb + 0.62, xs[i + 1] - xs[i] - 1.05, 0.95, zp, 0.05);
  }

  // the attic over the middle bay
  const za = 0.1, ad = 0.9;
  g.mat(m.wall).box({ w: 4.1, h: Y.attic - yb, d: ad, y: yb, z: za - ad / 2, open: 'b' });
  if (g.far) {
    g.mat(m.trim).extrude({ pts: [[-2.5, Y.attic], [2.5, Y.attic], [1.9, 23.75], [1.0, 24.12], [0, 24.25], [-1.0, 24.12], [-1.9, 23.75]], z0: za - ad, z1: za + 0.3 });
    return;
  }
  g.mat(m.trim);
  for (const s of [-1, 1]) {
    if (g.near) {
      g.pilaster({ order: 'tuscan', w: 0.62, h: Y.attic - yb - 0.05, proj: 0.2, x: s * 1.72, y: yb, z: za });
      // the scrolled wing that leans on the attic
      const w = [[0, 0], [1.25, 0], [1.25, 0.12], [0.95, 0.16], [0.72, 0.3], [0.52, 0.62], [0.3, 0.8], [0, 0.86]];
      g.push().at(s * 2.05, Y.rail, za - 0.32);
      if (s < 0) g.mirrorX();
      g.extrude({ pts: w, z0: -0.2, z1: 0.2 });
      g.push().at(0, 0, 0.205);
      stroke(g, scroll(0.95, 0.16, 0.14, 100, -1.2, 8), 0.06, 0.05);
      stroke(g, [[0.1, 0.72], [0.35, 0.66], [0.52, 0.42], [0.68, 0.2], [0.86, 0.06]], 0.09, 0.05, 0.05, 0.05);
      g.pop();
      g.pop();
    } else {
      g.box({ w: 0.62, h: Y.attic - yb, d: 0.2, x: s * 1.72, y: yb, z: za + 0.1, open: 'kb' });
      g.push().at(s * 2.05, Y.rail, za - 0.32);
      if (s < 0) g.mirrorX();
      g.extrude({ pts: [[0, 0], [1.25, 0], [0.7, 0.3], [0.3, 0.8], [0, 0.86]], z0: -0.2, z1: 0.2 });
      g.pop();
    }
  }
  if (g.near) panel(g, m, 0, 20.72, 2.45, 1.5, za, 0.09, m.field);
  g.text({ text: 'ПАССАЖЪ', x: 0, y: 21.22, z: za + 0.02, h: 0.5, w: 2.1, bold: true, mat: m.trim });
  g.mat(m.trim);
  const cp = [[-2.1, za - ad], [-2.1, za + 0.2], [2.1, za + 0.2], [2.1, za - ad]];
  g.sweep({ path: cp, y: Y.attic - 0.06, profile: g.near ? [[0, 0], [0.12, 0.05], [0.3, 0.09], [0.3, 0.17], [0.36, 0.2], [0, 0.22]] : [[0, 0], [0.34, 0.08], [0.34, 0.2], [0, 0.22]], caps: false });
  g.push().ao(0.7).quad([-2.1, Y.attic - 0.06, za - 0.1], [2.1, Y.attic - 0.06, za - 0.1], [2.1, Y.attic - 0.06, za + 0.2], [-2.1, Y.attic - 0.06, za + 0.2]).pop();
  g.pediment({ type: 'segment', w: 4.2, y: Y.attic + 0.15, z: za + 0.2, rise: 0.98, cornice: { h: 0.24, proj: 0.34 }, recess: 0, depth: ad + 0.2, roofMat: m.flashing, tympanumMat: m.field });
  g.push().at(0, 0, za + 0.2 - ad).rotY(180);
  g.mat(m.wall).face([[-2.4, Y.attic, -0.2], [2.4, Y.attic, -0.2], [1.8, 23.55, -0.2], [0, 24.0, -0.2], [-1.8, 23.55, -0.2]]);
  g.pop();
  if (g.near) {
    g.push().at(0, 23.38, za + 0.13).mat(m.relief);
    crest(g, 2.3, 0.5, 0.1);
    g.pop();
  }
}

/** The whole front on Nevsky, x from its middle, z from the mapped wall. */
function nevsky(g, k, m) {
  groundFloor(g, k, m);
  if (g.far) {
    const e = 4.5 * BAY, win = (w, h) => k.mat(k.KIND.plaster, '#CFC9B6', { pattern: 'windows', param: w * 16 + h });
    g.mat(win(7, 9)).quad([-e, Y.floor, 0], [e, Y.floor, 0], [e, 13.4, 0], [-e, 13.4, 0], [[0, 4.056], [9, 4.056], [9, 5.056], [0, 5.056]]);
    g.mat(win(5, 8)).quad([-e, 13.4, 0], [e, 13.4, 0], [e, Y.cap, 0], [-e, Y.cap, 0], [[0, 8.067], [9, 8.067], [9, 9.067], [0, 9.067]]);
    g.mat(m.wall);
    for (const s of [-1, 1]) g.quad([s < 0 ? -HALF : e, Y.floor, 0], [s < 0 ? -e : HALF, Y.floor, 0], [s < 0 ? -e : HALF, Y.cap, 0], [s < 0 ? -HALF : e, Y.cap, 0]);
  } else {
    const bay = [false, true].map((s) => g.part((p) => upperBay(p, m, s)));
    for (let i = 0; i < 9; i++) g.put(bay[i & 1], bx(i), 0, 0);
    g.mat(m.wall);
    const e = 4.5 * BAY;
    for (const s of [-1, 1]) g.quad([s < 0 ? -HALF : e, Y.floor, 0], [s < 0 ? -e : HALF, Y.floor, 0], [s < 0 ? -e : HALF, Y.cap, 0], [s < 0 ? -HALF : e, Y.cap, 0]);
    if (g.mid) g.quad([-e, Y.floor, 0], [e, Y.floor, 0], [e, Y.cap, 0], [-e, Y.cap, 0]);
  }
  order(g, m);
  crown(g, k, m);
  porch(g, k, m);
}

/* ------------------------------------------------------------------------------------------ the front on Italyanskaya */

/** Middle of the rear front: the hall over the pavement; the bay windows at its two ends. Heights above the pavement. */
const R = { mid: 11.6, midOut: 1.65, end: LR / 2 - 0.12, endOut: 2.0, belt: 3.6, foot: 4.2, under: 7.3, band: 9.35, sill: 9.75, head: 15.2, cornice: 16.35, top: EAVE };

/** A storey-high field of dark roughcast between white bands. */
function roughField(g, m, x0, x1, y0, y1, z) {
  g.push().mat(m.rough).quad([x0, y0, z + 0.01], [x1, y0, z + 0.01], [x1, y1, z + 0.01], [x0, y1, z + 0.01]).pop();
}

/** A tall window of two storeys under an arch, with its white frame; `w` wide. */
function hallWindow(g, m, x, w, head, z) {
  g.window({ x, y: R.sill, z, w, h: head - R.sill, head: 'round', reveal: 0.22, bars: g.near ? [2, 5] : [2, 4], frame: 0.07, frameMat: m.white, glassMat: m.pane, lit: 0.45, sill: false, trimMat: m.white, surround: { type: 'band', w: 0.2, proj: 0.07 } });
  if (g.near) g.push().mat(m.white).box({ w: w - 0.1, h: 0.42, d: 0.1, x, y: R.sill + 2.35, z: z - 0.12, open: 'klr' }).pop();
}

/** A box carried out over the pavement from `x0` to `x1`, `out` deep, from `y0` to the cornice: its side walls, its underside. */
function carriedBox(g, m, x0, x1, out, y0) {
  g.mat(m.cream);
  g.quad([x0, y0, 0], [x0, y0, out], [x0, R.cornice, out], [x0, R.cornice, 0]);
  g.quad([x1, y0, out], [x1, y0, 0], [x1, R.cornice, 0], [x1, R.cornice, out]);
  g.push().ao(0.6).quad([x0, y0, 0], [x1, y0, 0], [x1, y0, out], [x0, y0, out]).pop();
}

function rearGround(g, k, m) {
  const W = LR / 2;
  if (g.far) {
    g.mat(m.cream).quad([-W, 0, 0], [W, 0, 0], [W, R.top, 0], [-W, R.top, 0]);
    g.mat(m.brown);
    for (const x of [-14, -7.8, 0, 7.8, 14]) g.quad([x - 1, 0.1, 0.05], [x + 1, 0.1, 0.05], [x + 1, 2.9, 0.05], [x - 1, 2.9, 0.05]);
    return;
  }
  const doors = [-14.1, -7.8, -3.9, 0, 3.9, 7.8, 14.1], holes = g.near ? doors.map((x) => ({ x, y: 0.12, w: 1.9, h: 2.75 })) : [];
  const arches = [-7.8, -3.9, 0, 3.9, 7.8].map((x) => ({ x, y: 4.35, w: 1.5, h: 2.35, head: 'round' }));
  g.mat(g.near ? m.creamCut : m.cream);
  g.wallOpenings({ x0: -W, y0: 0, w: 2 * W, h: R.belt, holes });
  g.mat(m.cream).wallOpenings({ x0: -W, y0: R.belt, w: 2 * W, h: R.top - R.belt, holes: g.near ? arches : [] });
  const cuts = [-W, ...doors.flatMap((x) => [x - 1.25, x + 1.25]), W];
  g.mat(m.greyGranite);
  for (let i = 0; i < cuts.length; i += 2) if (cuts[i + 1] - cuts[i] > 0.05) g.box({ w: cuts[i + 1] - cuts[i], h: 0.55, d: 0.08, x: (cuts[i] + cuts[i + 1]) / 2, z: 0.04, open: 'kb' });
  const door = g.part((p) => {
    p.mat(m.greyGranite);
    if (p.near) {
      for (const s of [-1, 1]) p.box({ w: 0.32, h: 2.87, d: 0.16, x: s * 1.11, z: 0.08, open: 'kb' });
      p.box({ w: 2.54, h: 0.34, d: 0.18, y: 2.87, z: 0.09, open: 'k' });
      p.box({ w: 0.5, h: 0.42, d: 0.24, y: 2.84, z: 0.12, open: 'k' });
      p.push().ao(0.7);
      p.quad([-0.95, 0.12, 0], [-0.95, 0.12, -0.35], [-0.95, 2.87, -0.35], [-0.95, 2.87, 0]);
      p.quad([0.95, 0.12, -0.35], [0.95, 0.12, 0], [0.95, 2.87, 0], [0.95, 2.87, -0.35]);
      p.quad([-0.95, 2.87, -0.35], [0.95, 2.87, -0.35], [0.95, 2.87, 0], [-0.95, 2.87, 0]);
      p.quad([-0.95, 0.12, 0], [0.95, 0.12, 0], [0.95, 0.12, -0.35], [-0.95, 0.12, -0.35]);
      p.pop();
      p.mat({ ...m.pane, aux: p.litAux(0.8) });
      p.pane({ x: 0, y: 0.12, w: 1.9, h: 2.75, z: -0.35, bars: [2, 1], frame: m.brown.rgb, glass: 'shop' });
      p.mat(m.brown);
      for (const x of [-0.89, 0, 0.89]) p.box({ w: 0.14, h: 2.75, d: 0.09, x, y: 0.12, z: -0.3, open: 'ktb' });
      p.box({ w: 1.9, h: 0.9, d: 0.08, y: 0.12, z: -0.3, open: 'klrb' });
      p.box({ w: 1.9, h: 0.14, d: 0.1, y: 2.2, z: -0.3, open: 'klr' });
      p.box({ w: 1.9, h: 0.12, d: 0.09, y: 2.75, z: -0.3, open: 'klrt' });
    } else {
      p.quad([-1.25, 0, 0.05], [1.25, 0, 0.05], [1.25, 3.2, 0.05], [-1.25, 3.2, 0.05]);
      p.mat(m.brown).quad([-0.95, 0.12, 0.09], [0.95, 0.12, 0.09], [0.95, 2.87, 0.09], [-0.95, 2.87, 0.09]);
    }
  });
  for (const x of doors) g.put(door, x, 0, 0);
  g.mat(m.white).sweep({ path: [[-W, 0], [W, 0]], y: R.belt, profile: g.near ? [[0, 0], [0.06, 0.02], [0.06, 0.14], [0.16, 0.22], [0.22, 0.34], [0.22, 0.44], [0, 0.5]] : [[0, 0], [0.2, 0.3], [0.2, 0.44], [0, 0.5]], caps: true });
  const arch = g.part((p) => p.window({ x: 0, y: 4.35, w: 1.5, h: 2.35, head: 'round', reveal: 0.25, bars: [2, 2], frame: 0.08, frameMat: m.brown, glassMat: m.pane, lit: 0.3, sill: false, trimMat: m.white, surround: { type: 'band', w: 0.14, proj: 0.05 } }));
  for (const a of arches) g.put(arch, a.x, 0, 0);
}

/** The grooved S-bracket under the hall: from the belt up and out to `out`. */
function bracket(g, m, out) {
  g.push().rotY(-90).mat(m.white);
  const b = R.belt + 0.5, t = R.under;
  const pts = g.near
    ? [[0, b], [0.34, b], [0.5, b + 0.16], [0.52, b + 0.42], [0.36, b + 0.62], [0.3, b + 0.95], [0.4, b + 1.5], [0.68, b + 2.1], [1.08, b + 2.55], [out - 0.32, t - 0.52], [out - 0.1, t - 0.46], [out - 0.02, t - 0.26], [out - 0.1, t - 0.06], [out - 0.12, t], [0, t]]
    : [[0, b], [0.5, b + 0.1], [0.32, b + 0.8], [0.68, b + 2.1], [out - 0.1, t - 0.5], [out - 0.1, t], [0, t]];
  g.extrude({ pts, z0: -0.3, z1: 0.3 });
  if (g.near) {
    // three grooves down its face: slim ridges between them
    for (const zz of [-0.23, 0, 0.23]) g.extrude({ pts: pts.map(([x, y], i) => [i && i < pts.length - 1 ? x + 0.035 : x, y]), z0: zz - 0.05, z1: zz + 0.05 });
    // the eyes of the scrolls
    for (const s of [-1, 1]) {
      g.push().at(0.3, b + 0.3, s * 0.3).rotX(s * 90);
      g.lathe({ profile: [[0.17, 0], [0.13, 0.05], [0, 0.06]], segments: 8 });
      g.pop();
    }
  }
  g.pop();
}

function italyanskaya(g, k, m) {
  rearGround(g, k, m);
  const M0 = R.mid, zo = R.midOut, H = R.cornice;
  // the hall between the bay windows
  if (g.far) {
    g.mat(m.white).box({ w: 2 * M0, h: 2.1, d: zo, y: R.under, z: zo / 2, open: 'k' });
    g.mat(k.mat(k.KIND.plaster, '#BFB39A', { pattern: 'windows', param: 6 * 16 + 12 }));
    g.quad([-9.75, R.band, zo], [9.75, R.band, zo], [9.75, H, zo], [-9.75, H, zo], [[0, 0.03], [5, 0.03], [5, 1.03], [0, 1.03]]);
    g.mat(m.rough);
    for (const s of [-1, 1]) g.quad([s < 0 ? -M0 : 9.75, R.band, zo], [s < 0 ? -9.75 : M0, R.band, zo], [s < 0 ? -9.75 : M0, H, zo], [s < 0 ? -M0 : 9.75, H, zo]);
  } else {
    g.push().ao(0.6).mat(m.cream).quad([-M0, R.under, 0], [M0, R.under, 0], [M0, R.under, zo], [-M0, R.under, zo]).pop();
    g.mat(m.white).quad([-M0, R.under, zo], [M0, R.under, zo], [M0, R.band, zo], [-M0, R.band, zo]);
    g.mat(m.white).sweep({ path: [[-M0, zo], [M0, zo]], y: R.band - 0.02, profile: [[0, 0], [0.1, 0.06], [0.1, 0.2], [0, 0.26]], caps: true });
    g.sweep({ path: [[-M0, zo], [M0, zo]], y: R.under, profile: [[0, 0], [0.06, 0], [0.06, 0.22], [0, 0.26]], caps: true });
    const xs = [-7.8, -3.9, 0, 3.9, 7.8];
    g.mat(m.rough);
    if (g.near) g.wallOpenings({ x0: -M0, y0: R.band, w: 2 * M0, h: H - R.band, z: zo, holes: xs.map((x) => ({ x, y: R.sill, w: 1.5, h: R.head - R.sill, head: 'round' })) });
    else g.quad([-M0, R.band, zo], [M0, R.band, zo], [M0, H, zo], [-M0, H, zo]);
    const win = g.part((p) => {
      // the white frame of a window runs into broad white strips to both sides
      if (p.near) {
        p.mat(m.white);
        for (const s of [-1, 1]) p.box({ w: 0.42, h: H - R.band, d: 0.05, x: s * 1.16, y: R.band, z: 0.025, open: 'kbt' });
        p.quad([-0.95, R.band, 0.03], [0.95, R.band, 0.03], [0.95, R.sill, 0.03], [-0.95, R.sill, 0.03]);
      } else {
        p.mat(m.white).quad([-1.35, R.band, 0.02], [1.35, R.band, 0.02], [1.35, H, 0.02], [-1.35, H, 0.02]);
      }
      hallWindow(p, m, 0, 1.5, R.head, 0);
      // slots in the white band
      p.mat(m.rough);
      for (const s of [-1, 1]) p.box({ w: 1.1, h: 0.2, d: 0.012, x: s * 0.95, y: 8.72, z: 0.006, open: 'k' });
      p.box({ w: 0.8, h: 0.62, d: 0.012, x: 0, y: 7.72, z: 0.006, open: 'k' });
    });
    for (const x of xs) g.put(win, x, 0, zo);
    const br = g.part((p) => bracket(p, m, zo));
    for (let i = 0; i < 6; i++) g.put(br, (i - 2.5) * 3.9, 0, 0);
    // globes of milky glass between the brackets
    for (const x of xs) {
      g.mat(m.iron).box({ w: 0.025, h: 1.6, d: 0.025, x, y: R.under - 1.6, z: 1.0, open: 'tb' });
      g.push().mat(m.lamp).at(x, R.under - 1.8, 1.0);
      g.ball({ r: 0.24, segments: g.near ? 12 : 6, rings: g.near ? 7 : 4 });
      g.pop();
    }
  }
  // the two bay windows at the ends
  for (const s of [-1, 1]) {
    const x0 = Math.min(s * R.mid, s * R.end), x1 = Math.max(s * R.mid, s * R.end), out = R.endOut, w = x1 - x0;
    carriedBox(g, m, x0, x1, out, R.foot + 0.35);
    g.push().at((x0 + x1) / 2, 0, out);
    if (g.far) {
      g.mat(m.cream).quad([-w / 2, R.foot + 0.35, 0], [w / 2, R.foot + 0.35, 0], [w / 2, 8.4, 0], [-w / 2, 8.4, 0]);
      g.mat(m.rough).quad([-w / 2, 8.4, 0], [w / 2, 8.4, 0], [w / 2, H, 0], [-w / 2, H, 0]);
      g.mat(m.white).quad([-1.5, 9.4, 0.05], [1.5, 9.4, 0.05], [1.5, 15.4, 0.05], [-1.5, 15.4, 0.05]);
      g.mat(m.dark).quad([-1.2, R.sill, 0.1], [1.2, R.sill, 0.1], [1.2, 14.6, 0.1], [-1.2, 14.6, 0.1]);
      g.pop();
      continue;
    }
    const holes = [{ x: 0, y: R.sill, w: 0.95, h: 5.4, head: 'round' }, { x: -1.2, y: R.sill, w: 0.75, h: 4.55, head: 'round' }, { x: 1.2, y: R.sill, w: 0.75, h: 4.55, head: 'round' }];
    g.mat(g.near ? m.creamCut : m.cream);
    if (g.near) g.wallOpenings({ x0: -w / 2, y0: R.foot + 0.35, w, h: 8.4 - R.foot - 0.35, holes: [{ x: 0, y: 5.35, w: 0.62, h: 2.75 }] });
    else g.quad([-w / 2, R.foot + 0.35, 0], [w / 2, R.foot + 0.35, 0], [w / 2, 8.4, 0], [-w / 2, 8.4, 0]);
    g.mat(m.rough);
    if (g.near) g.wallOpenings({ x0: -w / 2, y0: 8.4, w, h: H - 8.4, holes });
    else g.quad([-w / 2, 8.4, 0], [w / 2, 8.4, 0], [w / 2, H, 0], [-w / 2, H, 0]);
    g.window({ x: 0, y: 5.35, w: 0.62, h: 2.75, reveal: 0.22, bars: [1, 2], frame: 0.05, frameMat: m.white, glassMat: m.pane, lit: 0.3, sill: false, trimMat: m.white, surround: { type: 'band', w: 0.12, proj: 0.05 } });
    for (const h of holes) g.window({ ...h, reveal: 0.2, bars: [h.x ? 1 : 2, 5], frame: 0.06, frameMat: m.white, glassMat: m.pane, lit: 0.4, sill: false, trimMat: m.white, surround: { type: 'band', w: 0.2, proj: 0.07 } });
    g.mat(m.white);
    // white: the strips beside the window, the corners, the belts
    if (g.near) {
      for (const q of [-1, 1]) {
        g.box({ w: 0.16, h: 3.0, d: 0.05, x: q * 1.15, y: 5.15, z: 0.025, open: 'k' });
        g.box({ w: 0.16, h: H - 9.4, d: 0.05, x: q * 1.95, y: 9.4, z: 0.025, open: 'k' });
      }
      g.box({ w: 3.9, h: 0.36, d: 0.09, y: R.sill - 0.36, z: 0.045, open: 'k' });
    }
    const wrap = [[-w / 2, -out], [-w / 2, 0], [w / 2, 0], [w / 2, -out]];
    const belt = (y, h, p) => g.sweep({ path: wrap, y, profile: g.near ? [[0, 0], [p * 0.6, h * 0.1], [p * 0.6, h * 0.55], [p, h * 0.68], [p, h * 0.94], [0, h]] : [[0, 0], [p, h * 0.2], [p, h * 0.94], [0, h]], caps: false });
    belt(4.72, 0.42, 0.1);
    belt(8.38, 1.0, 0.09);
    // the moulded foot under the box
    g.mat(m.cream).sweep({ path: wrap, y: R.foot, profile: g.near ? [[-0.5, 0], [-0.32, 0.03], [-0.14, 0.14], [-0.03, 0.32], [0, 0.36]] : [[-0.5, 0], [0, 0.36]], caps: false });
    g.push().ao(0.55).quad([-w / 2 + 0.5, R.foot, -out], [w / 2 - 0.5, R.foot, -out], [w / 2 - 0.5, R.foot, -0.5], [-w / 2 + 0.5, R.foot, -0.5]).pop();
    if (g.near) {
      g.mat(m.rough);
      for (const x of [-1.9, -0.75, 0.75, 1.9]) g.box({ w: 0.7, h: 0.2, d: 0.11, x, y: 8.86, z: 0.055, open: 'k' });
    }
    g.pop();
    // blank white fields on the outer cheek of the box
    if (g.near) {
      g.push().at(s * R.end, 0, out / 2).rotY(s * 90).mat(m.rough);
      g.quad([-out / 2, 9.4, 0.008], [out / 2, 9.4, 0.008], [out / 2, H, 0.008], [-out / 2, H, 0.008]);
      g.mat(m.white);
      for (const [y, h] of [[9.65, 2.8], [12.95, 3.1]]) g.box({ w: out - 0.5, h, d: 0.05, y, z: 0.025, open: 'k' });
      g.box({ w: out, h: 0.22, d: 0.06, y: 12.6, z: 0.03, open: 'k' });
      g.pop();
      // the rainwater pipe that slants back from the corner of the hall
      g.mat(m.cream).tube({ path: [[s * (R.mid - 0.14), H - 0.1, zo + 0.09], [s * (R.mid - 0.14), 7.2, zo + 0.09], [s * (R.mid - 0.14), 6.9, zo - 0.05], [s * (R.mid - 0.14), 4.6, 0.32], [s * (R.mid - 0.14), 0.2, 0.32]], r: 0.075, segments: 7 });
    }
  }
  // one cornice round everything
  const e = R.end;
  const path = [[-e, -0.1], [-e, R.endOut], [-M0, R.endOut], [-M0, zo], [M0, zo], [M0, R.endOut], [e, R.endOut], [e, -0.1]];
  g.mat(m.white);
  const hc = R.top - H;
  g.sweep({ path, y: H, profile: g.near ? [[0, 0], [0.06, 0], [0.06, 0.18], [0.16, 0.28], [0.2, 0.42], [0.46, 0.46], [0.46, 0.66], [0.58, 0.8], [0.6, hc]] : g.mid ? [[0, 0], [0.18, 0.4], [0.5, 0.5], [0.6, hc]] : [[0, 0], [0.55, 0.5], [0.55, hc]], caps: false });
}

/* ---------------------------------------------------------------------------------------------- the body and its roofs */

const edge = (s, z) => {
  const at = (a, b) => a[0] + ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]);
  if (s < 0) return at(W0, W3);
  return z > E1[1] ? at(E0, E1) : z > E2[1] ? at(E1, E2) : at(E2, E3);
};

/** Glazing on a slope from the foot `a0`–`a1` to the top `b0`–`b1`, in lengths that light up one by one, with bars. */
function glazing(g, m, z0, z1, x0, y0, x1, y1, lit) {
  const len = z0 - z1, n = Math.max(1, Math.round(len / (g.near ? 6.1 : g.mid ? 12.2 : 37)));
  const s = Math.sign(x0) || 1;
  const P = (z, t, lift = 0) => {
    const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy);
    return [x0 + dx * t + ((s * Math.abs(dy)) / l) * lift, y0 + dy * t + (Math.abs(dx) / l) * lift, z];
  };
  const quad = (za, zb, ta, tb, lift) => (s > 0 ? g.quad(P(za, ta, lift), P(zb, ta, lift), P(zb, tb, lift), P(za, tb, lift)) : g.quad(P(zb, ta, lift), P(za, ta, lift), P(za, tb, lift), P(zb, tb, lift)));
  for (let i = 0; i < n; i++) {
    g.mat({ ...m.roofGlass, aux: g.litAux(lit) });
    quad(z0 - (len * i) / n, z0 - (len * (i + 1)) / n, 0, 1, 0);
  }
  if (g.far) return;
  const c = Math.round(len / (g.near ? 0.76 : 3.05)), w = g.near ? 0.035 : 0.09, lift = g.near ? 0.06 : 0.12;
  g.mat(g.near ? m.bar : m.barMid);
  for (let i = 0; i <= c; i++) {
    const z = z0 - (len * i) / c, big = g.near && i % 8 === 0 ? 2.2 : 1;
    quad(z + w * big, z - w * big, 0, 1, lift);
  }
  for (const t of g.near ? [0.02, 0.34, 0.67, 0.97] : [0.5]) quad(z0, z1, t - 0.012, t + 0.012, lift + 0.01);
}

function body(g, k, m) {
  const zb = 88.98 - BLOCK, zr = -88.98 + REAR;
  // the party walls
  g.mat(m.party);
  const side = (a, b, y0, y1) => onRun(g, a, b, (len) => g.quad([0, y0, 0], [len, y0, 0], [len, y1, 0], [0, y1, 0]));
  side(E0, E1, 0, EAVE);
  side(E1, E2, 0, EAVE);
  side(E2, E3, 0, EAVE);
  side(W3, W0, 0, EAVE);
  // the front block: higher, its roof behind the parapet
  const top = Y.top - 0.1, zw = W0[1], ze0 = E0[1], zm = (zw + zb) / 2 - 0.6;
  const xw = [W0[0], edge(-1, zb)], xe = [E0[0], edge(1, zb)];
  g.quad([xw[1], EAVE - 0.1, zb], [xw[0], EAVE - 0.1, zw], [xw[0], top, zw], [xw[1], top, zb]);
  g.quad([xe[0], EAVE - 0.1, ze0], [xe[1], EAVE - 0.1, zb], [xe[1], top, zb], [xe[0], top, ze0]);
  g.quad([xe[1], EAVE - 0.1, zb], [xw[1], EAVE - 0.1, zb], [xw[1], top, zb], [xe[1], top, zb]);
  g.face([[xw[1], top, zb], [xw[0], top, zw], [(xw[0] + xw[1]) / 2, BLOCK_R, zm]]);
  g.face([[xe[0], top, ze0], [xe[1], top, zb], [(xe[0] + xe[1]) / 2, BLOCK_R, zm]]);
  g.mat(m.roof);
  const xm = [(xw[0] + xw[1]) / 2, (xe[0] + xe[1]) / 2];
  g.quad([xw[0], top, zw], [xe[0], top, ze0], [xm[1], BLOCK_R, zm], [xm[0], BLOCK_R, zm]);
  g.quad([xe[1], top, zb - 0.25], [xw[1], top, zb - 0.25], [xm[0], BLOCK_R, zm], [xm[1], BLOCK_R, zm]);
  // the rear block: hipped
  const rw = [edge(-1, zr), W3[0]], re = [edge(1, zr), E3[0]], zq = (zr + W3[1]) / 2 - 0.4;
  const eave = 0.55;
  const y = EAVE - 0.02;
  g.mat(m.roof);
  g.quad([rw[0], y, zr], [re[0], y, zr], [re[1] - 6, REAR_R, zq], [rw[1] + 6, REAR_R, zq]);
  upTri(g, [rw[0], y, zr], [rw[1], y, W3[1]], [rw[1] + 6, REAR_R, zq]);
  upTri(g, [re[0], y, zr], [re[1], y, E3[1]], [re[1] - 6, REAR_R, zq]);
  g.quad([re[1], y, E3[1]], [rw[1], y, W3[1]], [rw[1] + 6, REAR_R, zq], [re[1] - 6, REAR_R, zq]);
  // the lid over the carried-out hall, out to the edge of the cornice
  onRun(g, E3, W3, () => {
    g.at(LR / 2, 0, 0);
    const mo = R.midOut + eave, eo = R.endOut + eave;
    g.quad([-R.mid - eave, y, mo], [R.mid + eave, y, mo], [R.mid + eave, y + 0.5, 0], [-R.mid - eave, y + 0.5, 0]);
    for (const s of [-1, 1]) {
      const a = Math.min(s * (R.mid - eave), s * (R.end + eave)), b = Math.max(s * (R.mid - eave), s * (R.end + eave));
      g.quad([a, y, eo], [b, y, eo], [b, y + 0.62, 0], [a, y + 0.62, 0]);
      g.quad([a, y, eo], [a, y + 0.62, 0], [a, y - 0.1, 0], [a, y - 0.1, eo]);
      g.quad([b, y - 0.1, eo], [b, y - 0.1, 0], [b, y + 0.62, 0], [b, y, eo]);
    }
  });

  // the long part: sheet-iron slopes from the party walls to the curb of the glass street
  const cuts = [zb, E1[1], E2[1], zr];
  for (const s of [-1, 1]) {
    for (let i = 0; i + 1 < cuts.length; i++) {
      const a = cuts[i], b = cuts[i + 1], p = [edge(s, a), EAVE, a], q = [edge(s, b), EAVE, b], r = [s * HALL_W, CURB, b], t = [s * HALL_W, CURB, a];
      g.mat(m.roof);
      if (s > 0) g.quad(p, q, r, t);
      else g.quad(q, p, t, r);
    }
  }
  // its end over the eaves of the rear block
  g.mat(m.party);
  g.face([[-HALL_W, EAVE, zr], [edge(-1, zr), EAVE, zr], [-HALL_W, CURB, zr]]);
  g.face([[edge(1, zr), EAVE, zr], [HALL_W, EAVE, zr], [HALL_W, CURB, zr]]);
  const h = 0.55, za = zb - 0.02, ze = zr + 1.6;
  g.mat(m.flashing);
  g.box({ w: 2 * HALL_W, h: h + 0.6, d: za - ze, y: CURB - 0.6, z: (za + ze) / 2, open: 'tbf' });
  g.box({ w: 2 * HALL_W, h: CURB + 0.02 - EAVE, d: ze - zr + 0.02, y: EAVE, z: (ze + zr) / 2, open: 'bf' });
  for (const s of [-1, 1]) glazing(g, m, za, ze, s * (HALL_W + 0.12), CURB + h, s * 0.45, GLASS_R - 0.2, 0.8);
  // the gable of the glass roof at its far end, the ventilator along its ridge
  g.mat({ ...m.roofGlass, aux: 0 }).face([[HALL_W, CURB + h, ze], [-HALL_W, CURB + h, ze], [-0.45, GLASS_R - 0.2, ze], [0.45, GLASS_R - 0.2, ze]]);
  g.mat(m.flashing);
  if (g.far) g.box({ w: 1.0, h: 0.35, d: za - ze, y: GLASS_R - 0.3, z: (za + ze) / 2, open: 'b' });
  else {
    g.box({ w: 0.8, h: 0.42, d: za - ze, y: GLASS_R - 0.35, z: (za + ze) / 2, open: 'tb' });
    g.extrude({ pts: [[-0.62, GLASS_R + 0.05], [0.62, GLASS_R + 0.05], [0, GLASS_R + 0.36]], z0: ze - 0.1, z1: za });
    if (g.near) {
      // frames of the gable
      g.mat(m.bar);
      for (const x of [-3, -1.5, 0, 1.5, 3]) g.box({ w: 0.07, h: (GLASS_R - 0.2 - CURB - h) * Math.min(1, (HALL_W - Math.abs(x)) / (HALL_W - 0.45)), d: 0.06, x, y: CURB + h, z: ze - 0.03, open: 'tb' });
    }
  }
  roofLife(g, m, zb, zr);
}

/** What stands on the sheet iron: roof lights over the shops, chimneys, ventilators. */
function roofLife(g, m, zb, zr) {
  if (g.far) return;
  const slope = (CURB - EAVE) / (16.8 - HALL_W), yAt = (x) => EAVE + (16.8 - Math.abs(x)) * slope;
  const light = g.part((p) => {
    p.mat(m.flashing).box({ w: 2.0, h: 1.1, d: 3.6, y: -0.6, open: 'b' });
    p.mat({ ...m.roofGlass, aux: p.litAux(0.35) });
    p.quad([1.05, 0.5, 1.85], [1.05, 0.5, -1.85], [0, 1.1, -1.85], [0, 1.1, 1.85]);
    p.quad([-1.05, 0.5, -1.85], [-1.05, 0.5, 1.85], [0, 1.1, 1.85], [0, 1.1, -1.85]);
    p.mat(m.flashing).face([[-1.05, 0.5, 1.85], [1.05, 0.5, 1.85], [0, 1.1, 1.85]]);
    p.face([[1.05, 0.5, -1.85], [-1.05, 0.5, -1.85], [0, 1.1, -1.85]]);
    if (p.near) {
      p.mat(m.bar);
      for (const z of [-1.2, -0.4, 0.4, 1.2]) for (const s of [-1, 1]) {
        const a = [s * 1.05, 0.54, z], b = [0, 1.14, z], t = 0.035;
        if (s > 0) p.quad([a[0], a[1], z + t], [a[0], a[1], z - t], [b[0], b[1], z - t], [b[0], b[1], z + t]);
        else p.quad([a[0], a[1], z - t], [a[0], a[1], z + t], [b[0], b[1], z + t], [b[0], b[1], z - t]);
      }
    }
  });
  const stack = g.part((p) => {
    p.mat(m.party).box({ w: 0.7, h: 2.3, d: 1.7, y: -0.5, open: 'b' });
    p.mat(m.flashing).box({ w: 0.86, h: 0.12, d: 1.86, y: 1.8 });
    if (p.near) for (const z of [-0.5, 0, 0.5]) p.box({ w: 0.3, h: 0.35, d: 0.3, y: 1.92, z, open: 'b' });
  });
  const vent = g.part((p) => {
    p.mat(m.flashing).box({ w: 1.5, h: 1.5, d: 2.2, y: -0.4, open: 'b' });
    if (p.near) p.box({ w: 1.7, h: 0.08, d: 2.4, y: 1.1 });
  });
  let i = 0;
  for (let z = zb - 6; z > zr + 6; z -= 12.4, i++) {
    for (const s of [-1, 1]) {
      const x = s * 9.6, zz = z - (s > 0 ? 3.1 : 0);
      if (zz < zr + 4) continue;
      if ((i + (s > 0 ? 1 : 0)) % 4 === 3) g.put(vent, x, yAt(x), zz);
      else g.put(light, x, yAt(x), zz);
      if (i % 2 === (s > 0 ? 0 : 1)) g.put(stack, s * 15.2, yAt(15.2), zz - 6);
    }
  }
  // the front and the rear block
  const y = Y.top + 1.0;
  for (const x of [-12.5, -5, 6, 12.6]) g.put(stack, x, y, zb + 3.2, 90);
  for (const x of [-10, 10]) g.put(stack, x, REAR_R - 1.6, zr - 4, 90);
}

export function build(k, env) {
  const g = k.geo(env), m = mats(k);
  onRun(g, W0, E0, (len) => {
    g.at(len / 2, 0, 0);
    nevsky(g, k, m);
  });
  onRun(g, E3, W3, (len) => {
    g.at(len / 2, 0, 0);
    italyanskaya(g, k, m);
  });
  body(g, k, m);
  return g;
}
