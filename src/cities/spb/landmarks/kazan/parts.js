/**
 * Shared parts of the Kazan Cathedral models (`kazan.js`: the cathedral; `kazan-colonnade-west.js`,
 * `kazan-colonnade-east.js`: the wings of the colonnade with the passages at their ends (`wing.js`) and the generals). One building,
 * three models so that each loads its near level by its own distance: the wings reach 60 m out towards Nevsky.
 * Every function draws in the frame of the cathedral (see the header of `../kazan.js`); a wing model shifts to it.
 */
import { onArc, arcPts, bandPoly, kitOrder, pedestal, frieze, nicheFront, DEG } from '../../../../world/landmark/ext/nevsky/common.js';
import { statue, baton } from '../../../../world/landmark/ext/monuments/figures.js';
import { drawSculpt, sculptFiles } from '../../../../world/landmark/sculpt.js';
import { rng } from '../../../../core/rng.js';
import { wingFloor, wingColumns, wingTop, wingFarColumns, collideWingEnd } from './wing.js';
import kutuzovFar from './sculpts/kazan-kutuzov.far.js';
import barclayFar from './sculpts/kazan-barclay.far.js';

/* --------------------------------------------------------------------------------------- constants */
export const C = [0, 72.5]; // centre of the colonnade circles
// Column axes of the four rows. [E, tuned in wave p2: the rows stand 3.1 m apart (2.1 diameters, as the views along
// the colonnade show) and the eaves reach 53.9 m, where the outline of OSM has 54.2; they were 3.6 m and 55.4.]
export const ROWS = [44.0, 47.1, 50.2, 53.3];
export const R_IN = 43.4, R_OUT = 53.9; // faces of the entablature band
export const A0 = 24; // the first radial line of columns (degrees off the axis); the lines follow every 5° (wing.js)
export const B0 = 16.5; // the band begins at the side of the portico
// [E, tuned in wave p2: lower diameter 1.45 m (9 diameters to the 13 m of the column); on the photographs the
// columns stand 2.3 to 2.8 diameters apart along the garden row, which 1.3 m did not give.]
export const FLOOR = 1.5, COL_H = 13, COL_D = 1.45, COL_TOP = FLOOR + COL_H; // 14.5
export const ENT_H = 2.9, ENT_TOP = COL_TOP + ENT_H; // 17.4
const AXIS_Z = -1; // the nave axis (the arms are 31 m wide)
const HW = 15.5; // half width of the arms
export const WEST = 46.5, SOUTH = -26.5, NORTH = 25.2, EAST = -24.5, APSE_R = 7.2;
export const ATTIC_TOP = 21.5, CORNICE_TOP = 22;
// portico of the north front: six columns, four rows deep
export const PX = [-11.25, -6.75, -2.25, 2.25, 6.75, 11.25];
export const PZ = [37.8, 34.2, 30.6, 27.0];
// The end of a wing with its passage (the west one; the east one is its mirror image, see wing.js): the straight
// piece from the garden face `x0` to the outer face `x1`, from `z0` to the face on the square `z1`; `pier` = side
// of its square piers (the opening between them: 6.4 m, read off the photograph of the east attic against the
// pilasters); `attic` = height of the attic, `atticD` its depth.
export const END = { x0: 43.4, x1: 57.6, z0: 51.5, z1: 79.4, pier: 3.9, attic: 3.5, atticD: 12.9 };

export function materials(k) {
  const M = k.M;
  // Pudost stone as the photographs show it in open shade: a pale warm grey, greyer than the ochre plaster of the
  // walls behind it ([E]: #A69C88 before wave p2; columns measure #BEB6AB under an overcast sky, the wall behind
  // them 0.92 / 0.83 / 0.71 of that)
  const stone = '#A8A091';
  return {
    // Pudost stone: porous, matt, never painted
    stone: k.mat(k.KIND.porous, stone),
    blocks: k.mat(k.KIND.porous, stone, { pattern: k.PATTERN.ashlar, param: 55 }),
    // the plastered walls between the stone pilasters, painted to go with the stone and yellower than it
    plaster: k.mat(k.KIND.plaster, '#A08A6C'),
    // the plinth and the floors: grey granite
    low: k.mat(k.KIND.stone, '#84868A', { pattern: k.PATTERN.ashlar, param: 45 }),
    column: k.mat(k.KIND.porous, '#ADA596'),
    capital: k.mat(k.KIND.porous, '#A39B8E'),
    // the hollows of friezes and coffers, black with soot
    hollow: k.mat(k.KIND.porous, '#5E5A55'),
    reliefGround: k.mat(k.KIND.porous, '#7C766B'),
    reliefFig: k.mat(k.KIND.porous, '#B4AC9D'),
    ceiling: k.mat(k.KIND.porous, '#8E877A', { pattern: k.PATTERN.coffers, param: 14 }),
    granite: k.mat(k.KIND.stone, '#8F9195'),
    graniteRed: k.mat(k.KIND.stone, '#7E5A52'),
    // the bases of the columns and pilasters are cast iron, dark grey-blue [S: photographs of the north doors]
    iron: k.mat(k.KIND.iron, '#4B5158'),
    roof: k.mat(k.KIND.roof, '#5A7A6C', { pattern: k.PATTERN.seams, param: 55 }),
    flatRoof: k.mat(k.KIND.roof, '#5F6462'),
    farCols: k.mat(k.KIND.porous, '#7B766B'),
    dome: k.mat(k.KIND.roof, '#5F8F7A', { pattern: k.PATTERN.ribs, param: 32 }),
    domePlain: k.mat(k.KIND.roof, '#5F8F7A'),
    rib: k.mat(k.KIND.roof, '#6E9D88'),
    pane: k.mat(k.KIND.glass, '#27323A'),
    bronze: k.mat(k.KIND.bronze, '#3B3A33'),
    statue: k.mat(k.KIND.bronze, '#44412F'),
    saint: k.mat(k.KIND.bronze, '#6E6F6C'), // the four in the niches: grey and dull on the photographs, and always in the shade of the columns
    // the generals: dark green-brown patina, greener in the folds (not black)
    general: k.mat(k.KIND.patina, '#433F33'),
    doors: k.mat(k.KIND.bronze, '#4A4A52', { pattern: k.PATTERN.coffers, param: 9 }),
    gold: M.gold,
    letters: k.mat(k.KIND.gold, '#C9A23A'),
  };
}

/* ---------------------------------------------------------------------------------------- colonnade */

/** Angle (degrees from +z towards +x round C) of a wing's line `a` (degrees off the axis): side −1 east, +1 west. */
export const wingAngle = (side, a) => (side < 0 ? 180 + a : 180 - a);

/**
 * The pier between the portico and a wing: a solid block filling the band from the side of the portico to just
 * before the first line of columns, with a niche and a bronze saint facing the garden.
 */
export function wingPylon(g, k, Q, side, saint, env) {
  const p0 = B0, p1 = A0 - 3.2;
  const [ga, gb] = side < 0 ? [wingAngle(side, p0), wingAngle(side, p1)] : [wingAngle(side, p1), wingAngle(side, p0)];
  const n = g.seg(6, 3, 2);
  g.mat(Q.blocks).flood(0.8);
  const poly = bandPoly(C, R_IN, R_OUT, ga, gb, n);
  g.prism({ pts: poly, y0: FLOOR, y1: COL_TOP, bottom: false, top: false });
  g.mat(Q.stone);
  g.prism({ pts: bandPoly(C, R_IN + 0.2, R_OUT - 0.2, ga, gb, n), y0: COL_TOP, y1: ENT_TOP, bottom: false });
  if (g.far) return;
  // the niche faces the garden: a frame on the inner face, middle of the pier
  const am = wingAngle(side, (p0 + p1) / 2);
  const [x, z] = onArc(C, R_IN, am);
  // inward normal: towards C
  const deg = Math.atan2(C[0] - x, C[1] - z) / DEG;
  g.push().at(x, FLOOR, z).rotY(deg);
  g.mat(Q.stone);
  const N = { nw: 2.5, nh: 5.3, ny: 2.0, proj: 0.95, depth: 0.93 }, foot = nicheFront(g, k, { sw: 3.24, sh: COL_H, ...N });
  if (g.near) rosettes(g, { r: N.nw / 2, depth: N.depth, y: N.ny + N.nh - N.nw / 2, z: N.proj });
  // the square relief over the niche: the Annunciation by the east wing (no free photograph: figures by code), the Flight into Egypt by the west one
  reliefPanel(g, k, Q, side < 0 ? null : 'flight', 0, 8.35, N.proj, 2.4, 11);
  // the bronze saint, ≈ 4 m
  g.mat(Q.saint).flood(0.7);
  g.push().at(foot[0], foot[1], foot[2]);
  if (!claySaint(g, env, saint, SAINT)) g.withLod(g.near ? 'near' : 'mid', () => g.figure({ h: 3.9, ...saint, ...(g.near ? saint.near : null) }));
  g.pop();
  g.pop();
}

/** Metres of the city in one of the clay of a saint: 1.8 become 3.6 (our pier is 3.3 m wide, the figure has to fit); beside the doors the wall is narrower. */
const SAINT = 3.6 / 1.8, DOOR_SAINT = 3.45 / 1.8;

/** A saint of clay (scripts/monuments/saint-*.js: 1.8 units a man, y = 0 the top of a bronze plinth `plinth` high) on the floor of his niche, `at` metres off its middle; null until the file is there. */
function claySaint(g, env, { clay, plinth, at }, s) {
  if (!clay) return null;
  g.push().at(at[0], plinth * s, at[1]).scale(s, s, s);
  const done = drawSculpt(g, env, clay, { height: 1.8 * s, brown: true });
  g.pop();
  return done;
}

/** The coffers of a niche head: large rosettes in three rows, small ones in the gaps between them; `y` its springing, `z` the face of the wall. */
function rosettes(g, { r, depth, y, z }) {
  for (const [el, n, s, petals] of [[14, 5, 1, 12], [41, 5, 0.82, 12], [66, 3, 0.62, 10], [28, 4, 0.42, 4], [54, 4, 0.34, 4]]) {
    for (let i = 0; i < n; i++) {
      const az = ((i + 0.5) / n - 0.5) * 164 * DEG, ce = Math.cos(el * DEG), se = Math.sin(el * DEG), d = [-Math.sin(az) * ce / r, -se / r, Math.cos(az) * ce / depth], q = 1 - 0.035 / r, R = 0.2 * s * (r / 1.05);
      g.push().at(r * q * ce * Math.sin(az), y + r * q * se, z - depth * q * ce * Math.cos(az)).aim(...d); // off the true curve, whose chords the kit's niche is
      if (petals > 4) g.lathe({ profile: [[R * 1.16, 0], [R * 1.16, 0.022], [R * 1.05, 0.022], [R * 1.05, 0]], segments: 8, crease: 20 });
      g.lathe({ profile: [[R * 0.98, 0.004], [R * 0.8, 0.045], [R * 0.36, 0.028], [R * 0.3, 0.05], [R * 0.16, 0.07], [0, 0.074]], segments: petals * 3, lobes: petals, lobeDepth: petals > 4 ? 0.1 : 0.22 });
      g.pop();
    }
  }
}

/** The north portico: 6 x 4 columns, entablature on three sides, coffered ceiling, pediment, the doors. */
export function northPortico(g, k, Q, colPart, env) {
  const x0 = PX[0] - 1.35, x1 = PX[5] + 1.35, zf = PZ[0] + 0.85;
  // floor and front steps: grey granite
  g.mat(Q.granite).flood(0.7);
  g.box({ w: x1 - x0 + 1.2, h: FLOOR, d: zf - NORTH + 0.6, z: (zf + NORTH) / 2 + 0.3, open: 'b' });
  if (!g.far) {
    g.mat(Q.granite);
    for (let i = 0; i < 8; i++) {
      g.box({ w: x1 - x0 + 1.2, h: FLOOR - (i + 1) * (FLOOR / 8), d: 0.36, z: zf + 0.6 + 0.18 + i * 0.34, open: 'b' });
    }
  }
  // columns
  g.mat(Q.column).flood(1.1);
  if (colPart) for (const z of PZ) for (const x of PX) g.put(colPart, x, FLOOR, z);
  else {
    g.mat(Q.farCols);
    g.box({ w: PX[5] - PX[0] + COL_D, h: COL_H, d: PZ[0] - PZ[3] + COL_D, y: FLOOR, z: (PZ[0] + PZ[3]) / 2, open: 'tb' });
  }
  // entablature round three sides
  g.mat(Q.stone).flood(0.9);
  const path = [[x0, NORTH], [x0, zf], [x1, zf], [x1, NORTH]];
  if (g.far) g.box({ w: x1 - x0, h: ENT_H, d: zf - NORTH, z: (zf + NORTH) / 2, y: COL_TOP });
  else {
    g.entablature({ order: 'corinthian', path, y: COL_TOP, h: ENT_H, proj: 0.75, depth: 2.0, dentils: true, modillions: g.near });
    // beams over the inner rows and the coffered ceiling, dark with soot
    g.ao(0.75);
    for (const z of PZ.slice(1)) g.box({ w: x1 - x0 - 2, h: ENT_H * 0.3, d: 1.1, y: COL_TOP, z, open: 't' });
    g.mat(Q.ceiling).flood(0.6).ao(0.62);
    g.box({ w: x1 - x0 - 3.9, h: 0.05, d: zf - NORTH - 2.0, y: COL_TOP + ENT_H * 0.3, z: (zf - 2 + NORTH) / 2, open: 't' });
  }
  // pediment with the gilded eye of Providence, and the roof back to the transept
  g.mat(Q.stone).flood(0.9);
  const w = x1 - x0;
  const ped = g.pediment({ w, rise: 3.3, x: 0, y: ENT_TOP, z: zf, depth: zf - NORTH + 0.2, roofMat: Q.roof, recess: 0.25 });
  if (!g.far) glory(g, k, Q, 0, ENT_TOP + 0.38, zf - 0.22, w / 2 - 1.3, 2.5, true);
  // The north doors: a bronze copy of Ghiberti's Gates of Paradise, cast from the plaster moulds of the original
  // (so about 2.9 x 5.5 m with its bronze frame, not the 4.8 x 8.6 m drawn before wave p2), in a carved stone
  // portal with a cornice; on the cornice two bronze angels hold a vase, over them a dark window and a carved
  // tablet [S: Shakko, "Main gates of Kazan Cathedral 01", Commons]. The portal with the doors is a photograph.
  if (!g.far) {
    g.push().at(0, FLOOR, NORTH);
    g.ao(1).mat(Q.stone).flood(0.9);
    const portal = g.photo('north-portal', { x: 0, y: 0, z: 0.2 });
    if (!portal) {
      // the stand-in by code: the stone frame, the two leaves, ten gilded frames with figures
      g.box({ w: 3.5, h: 6.3, d: 0.2, open: 'k' });
      g.box({ w: 3.9, h: 0.8, d: 0.45, y: 6.3, open: 'k' });
      g.mat(Q.doors).flood(1);
      g.box({ w: 2.9, h: 5.5, d: 0.1, z: 0.16, open: 'k' });
      if (g.near) {
        for (let c = 0; c < 2; c++) for (let r = 0; r < 5; r++) {
          const x = (c - 0.5) * 1.38, y = 0.3 + r * 1.02;
          g.mat(Q.gold).flood(0.8);
          for (const [bw, bh, bx, by] of [[1.2, 0.04, 0, 0], [1.2, 0.04, 0, 0.88], [0.04, 0.88, -0.6, 0], [0.04, 0.88, 0.6, 0]]) g.box({ w: bw, h: bh, d: 0.04, x: x + bx, y: y + by, z: 0.23 });
          g.mat(Q.statue);
          g.relief({ w: 1.1, h: 0.8, x, y: y + 0.04, z: 0.2, figures: 3, seed: 31 + c * 5 + r, frame: 0 });
        }
      }
    } else {
      // the cornice of the portal stands out over the photograph of it
      g.box({ w: portal.w + 0.5, h: 0.14, d: 0.5, y: portal.h - 0.02, open: 'k' });
    }
    const top = portal ? portal.h + 0.12 : 7.1;
    // the angels with the vase, of dark bronze (kit figures: a stand-in for the group)
    g.mat(Q.statue).flood(0.8);
    if (g.near) {
      g.push().at(0, top, 0.22);
      g.vase({ h: 0.95, type: 'urn' });
      for (const sx of [-1, 1]) {
        g.push().at(sx * 0.62, 0, 0).rotY(-sx * 55);
        g.figure({ h: 0.98, pose: 'orant', robe: 'long', wings: true });
        g.pop();
      }
      g.pop();
    } else g.box({ w: 1.9, h: 0.95, d: 0.3, y: top, z: 0.1 });
    // the window and the tablet over it
    g.mat(Q.stone).flood(0.9);
    g.box({ w: 2.5, h: 2.1, d: 0.12, y: top + 0.05, open: 'k' });
    g.mat(Q.pane).flood(0);
    g.box({ w: 2.0, h: 1.7, d: 0.05, y: top + 0.25, z: 0.07, open: 'k' });
    g.mat(Q.hollow).flood(0.9);
    g.box({ w: 2.3, h: 0.62, d: 0.04, y: top + 2.5, open: 'k' });
    g.mat(Q.capital);
    if (g.near) for (let i = 0; i < 5; i++) g.ball({ rx: 0.17, ry: 0.2, rz: 0.05, x: (i - 2) * 0.44, y: top + 2.81, z: 0.03 });
    // two more bronze saints in niches either side of the doors: a slab before the wall with the hollow in it (a plain wall has no hole to look into)
    // [S: photos of the portico]: Andrew the First-called (V. Demut-Malinovsky) on the left of the doors, John the Baptist (I. Martos) on the right
    for (const s of [-1, 1]) {
      const x = s * 4.68;
      let foot = [x, 1.8, 0.42];
      if (g.near) { g.mat(Q.stone).flood(0.8); foot = nicheFront(g, k, { x, sw: 2.5, sh: 8.4, nw: 2.05, nh: 5.4, ny: 1.8, proj: 0.75, depth: 0.74 }); }
      reliefPanel(g, k, Q, s < 0 ? 'shepherds' : 'magi', x, 8.75, 0.02, 2.4, s < 0 ? 23 : 37);
      g.mat(Q.saint).flood(0.7);
      g.push().at(...foot);
      if (!claySaint(g, env, DOOR_SAINTS[s < 0 ? 0 : 1], DOOR_SAINT)) {
        if (g.near && s < 0) for (const t of [-1, 1]) { g.push().at(0, 1.98, -0.16).rotZ(t * 33); g.box({ w: 0.2, h: 4.2, d: 0.13, y: -2.1 }); g.pop(); }
        g.figure({
          h: 3.6, pose: s > 0 ? 'blessing' : 'contrapposto', robe: 'long', cloak: s < 0 && !g.near, holdL: s > 0 ? { type: 'cross', h: 1.22 } : undefined,
          ...(g.near ? { detail: 'high', face: s > 0 ? 'mature' : 'old', hair: s > 0 ? 'long' : 'balding', beard: s > 0 ? 'full' : 'long', moustache: true, mantle: { wrap: s > 0 ? 'diagonal' : 'toga', vol: 1.25, deep: 1.3, pull: 1 } } : { holdR: s < 0 ? 'staff' : undefined }),
        });
      }
      g.pop();
    }
    g.pop();
  }
  return ped;
}

/**
 * The glory of a pediment: the eye of Providence in a triangle with rays all round it, as far as the mouldings of
 * the tympanum let them reach (about two fifths of its width). `hw`, `rise` = half the width and the height of the
 * tympanum above `y`, `z` = its plane. Gilded on the north front, of the stone of the wall on the south and west
 * ones [S: photographs of the three pediments].
 */
function glory(g, k, Q, x, y, z, hw, rise, gilded) {
  const s = 1.15, cy = rise * 0.4, n = g.near ? 44 : 22, R = hw * 0.4;
  g.push().at(x, y, z).mat(gilded ? Q.gold : Q.capital).flood(gilded ? 1.3 : 1);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + 0.07, dx = Math.sin(a), dy = Math.cos(a);
    let L = R * (i % 2 ? 0.62 : 1) * (0.88 + 0.12 * Math.abs(dx));
    if (dy < -1e-3) L = Math.min(L, (cy - 0.1) / -dy);
    const slope = dy + (rise * Math.abs(dx)) / hw;
    if (slope > 1e-3) L = Math.min(L, (rise - 0.2 - cy) / slope);
    const r0 = s * 0.42, w0 = 0.05 + L * 0.03, w1 = 0.015, px = dy, py = -dx;
    if (L < r0 + 0.2) continue;
    g.quad([dx * r0 - px * w1, cy + dy * r0 - py * w1, 0.03], [dx * r0 + px * w1, cy + dy * r0 + py * w1, 0.03], [dx * L + px * w0, cy + dy * L + py * w0, 0.03], [dx * L - px * w0, cy + dy * L - py * w0, 0.03]);
  }
  g.extrude({ pts: [[-s * 0.6, cy - s * 0.38], [s * 0.6, cy - s * 0.38], [0, cy + s * 0.66]], z0: 0, z1: 0.1 });
  g.mat(gilded ? k.mat(k.KIND.gold, '#B8922E') : Q.hollow);
  if (g.near) g.ball({ rx: s * 0.2, ry: s * 0.11, rz: 0.04, y: cy - 0.02, z: 0.12 });
  g.pop();
}

/** A square relief of the north front (F. Gordeev) over a niche: the photograph where there is one, figures by code where there is none (the stand-in). */
function reliefPanel(g, k, Q, id, x, y, z, w, seed) {
  if (g.far) return;
  g.mat(Q.stone).flood(0.9);
  const p = id ? g.photo(id, { x, y, z: z + 0.05, w }) : null, h = p ? p.h : w;
  if (!p && g.near) frieze(g, k, { w, h, x, y, z: z + 0.02, n: 4, seed, frame: 0.02, ground: Q.reliefGround, fig: Q.reliefFig, depth: 0.3 });
  else if (!p) { g.mat(Q.reliefGround); g.box({ w, h, d: 0.04, x, y, z: z + 0.02, open: 'k' }); }
  g.mat(Q.stone);
  if (g.near) for (const [bw, bh, bx, by] of [[w + 0.36, 0.18, 0, -0.18], [w + 0.36, 0.18, 0, h], [0.18, h, -w / 2 - 0.09, 0], [0.18, h, w / 2 + 0.09, 0]]) g.box({ w: bw, h: bh, d: 0.14, x: x + bx, y: y + by, z: z + 0.07 });
}

/* ---------------------------------------------------------------------------------------- the body */

function apsePoints(n) {
  // centre (EAST, AXIS_Z), radius APSE_R, the half circle on the −x side
  const out = [];
  for (let i = 0; i <= n; i++) {
    const a = (-90 - (180 * i) / n) * DEG;
    out.push([EAST + APSE_R * Math.cos(a), AXIS_Z - APSE_R * Math.sin(a)]);
  }
  return out;
}

export function ringOfBody(n) {
  const zs = AXIS_Z - HW, zn = AXIS_Z + HW;
  const ap = apsePoints(n);
  const ring = [[WEST, zn], [WEST, zs], [16.5, zs], [16.5, SOUTH], [-16.5, SOUTH], [-16.5, zs], [EAST, zs]];
  // the apse from the south side to the north side
  const pts = ap.slice();
  if (pts[0][1] > pts[pts.length - 1][1]) pts.reverse();
  ring.push(...pts);
  ring.push([EAST, zn], [-16.5, zn], [-16.5, NORTH], [16.5, NORTH], [16.5, zn]);
  return kitOrder(ring);
}

export function body(g, k, Q) {
  const ring = ringOfBody(g.seg(8, 6, 3));
  // which runs carry windows: index by the run's midpoint
  const runs = [];
  for (let i = 0; i < ring.length; i++) runs.push([ring[i], ring[(i + 1) % ring.length]]);
  const segments = {};
  runs.forEach(([a, b], i) => {
    const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const behindPortico = (Math.abs(mz - SOUTH) < 0.5 && Math.abs(mx) < 1) || (Math.abs(mz - NORTH) < 0.5 && Math.abs(mx) < 1) || (Math.abs(mx - WEST) < 0.5);
    if (behindPortico) segments[i] = { blank: true };
    else if (len < 5) segments[i] = { blank: true };
  });
  g.mat(Q.blocks).flood(1);
  const f = g.facade({
    path: ring,
    closed: true,
    y: 0,
    bay: 4.6,
    margin: 0.9,
    plinth: { h: FLOOR, proj: 0.25, mat: Q.low },
    storeys: [
      { h: 6.6, mat: Q.plaster, window: { w: 2.0, h: 3.6, sill: 1.4, surround: 'architrave', pediment: 'cornice', lit: 0.5, bars: [2, 4] } },
      { h: 6.4, mat: Q.plaster, window: { w: 1.9, h: 2.9, sill: 1.2, surround: 'band', lit: 0.4, bars: [2, 3] }, belt: { h: ENT_H, proj: 0.75, entablature: true, dentils: true } },
    ],
    trimMat: Q.stone,
    order: { order: 'corinthian', from: 0, to: 1, type: 'pilaster', d: COL_D, mat: Q.column, capMat: Q.capital, baseMat: Q.iron },
    segments,
    cornice: false,
  });
  // the attic: a plain wall with panels, then its cornice
  const atticY = f.wallTop;
  g.mat(Q.blocks).flood(0.8);
  const inset = k.offsetPath(ring, true, -0.25);
  g.wall({ path: inset, closed: true, y: atticY, h: ATTIC_TOP - atticY });
  if (!g.far) {
    g.mat(Q.stone);
    g.sweep({ path: inset, closed: true, y: ATTIC_TOP, profile: [[0, 0], [0.1, 0.1], [0.25, 0.25], [0.45, 0.4], [0.5, 0.5], [0, 0.5]] });
    // relief panels on the attic of the long walls
    for (const [a, b] of runs) {
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (len < 20) continue;
      const mx = (a[0] + b[0]) / 2;
      if (Math.abs(mx - WEST) < 0.5) continue;
      const deg = Math.atan2(-(b[1] - a[1]), b[0] - a[0]) / DEG;
      g.push().at(a[0], 0, a[1]).rotY(deg).at(0, 0, -0.25);
      g.mat(Q.stone).flood(0.9);
      const pw = Math.min(14, len - 8);
      frieze(g, k, { w: pw, h: 2.6, x: len / 2, y: atticY + 0.6, z: 0.05, seed: Math.round(len * 13), n: 10, ground: Q.reliefGround, fig: Q.reliefFig, depth: 0.3 });
      g.pop();
    }
  }
  // the roof slab behind the attic
  g.mat(Q.roof).flood(0);
  g.prism({ pts: inset, y0: ATTIC_TOP - 0.3, y1: ATTIC_TOP + 0.25, bottom: false });
  return f;
}

/** Gable roofs over the arms, the half-cone over the apse. */
export function roofs(g, k, Q) {
  const y = CORNICE_TOP, rise = 3.5;
  g.mat(Q.roof).flood(0);
  // west arm: ridge along x
  g.wedge({ w: WEST - 16.5, h: rise, d: 2 * HW - 0.8, x: (WEST + 16.5) / 2, y, z: AXIS_Z, open: 'b' });
  // east arm
  g.wedge({ w: 16.5 - 0.5 - (-EAST), h: rise, d: 2 * HW - 0.8, x: (EAST - 16.5) / 2, y, z: AXIS_Z, open: 'b' });
  // transepts: ridge along z
  for (const [z0, z1] of [[SOUTH + 0.4, AXIS_Z], [AXIS_Z, NORTH - 0.4]]) {
    g.push().at(0, y, (z0 + z1) / 2).rotY(90);
    g.wedge({ w: z1 - z0, h: rise, d: 33 - 0.8, open: 'b' });
    g.pop();
  }
  // the apse: a half cone
  g.push().at(EAST, 0, AXIS_Z);
  g.lathe({ profile: [[APSE_R + 0.2, ATTIC_TOP + 0.25], [0.3, ATTIC_TOP + 2.6]], segments: g.seg(16, 8, 4), sweep: 180, start: 180 });
  g.pop();
  // gable walls at the ends of the arms over the attic (the west front and the transept ends)
  g.mat(Q.blocks).flood(0.6);
  for (const [x, z, rot, w] of [[WEST - 0.25, AXIS_Z, 90, 2 * HW - 0.5], [0, SOUTH + 0.25, 180, 33 - 0.5], [0, NORTH - 0.25, 0, 33 - 0.5]]) {
    g.push().at(x, y, z).rotY(rot);
    g.extrude({ pts: [[-w / 2, 0], [w / 2, 0], [0, rise]], z0: -0.6, z1: 0 });
    g.pop();
  }
}

/**
 * The crossing: the round podium over the roofs, the drum on a plain foot, the blocking course, the ring of round
 * windows in stone frames at the foot of the dome, the dome, the lantern, the ball and the cross.
 * Levels [E, wave p2: read off a telephoto view from the square (Perituss, Commons, CC0), scaled by the dome's
 * 17.7 m and the cross at 71.5 m]: foot of the pilasters 38, their entablature 47 to 49, the ring of round windows
 * 50.2 to 53.8, the dome to 61, the lantern to 66, the ball at 66.7. Before: a drum of 17 m from the roofs, a plain
 * ring under a smaller dome, a stone lantern with a gilded onion.
 */
export function dome(g, k, Q) {
  const n = g.seg(48, 24, 12), FOOT = 38, DR = 9.7, L0 = 50.2, L1 = 53.8, RL = 9.0, TOP = 71.5;
  // round podium over the crossing (the OSM part of radius 17 from 22 to 30.5)
  g.mat(Q.blocks).flood(0.6);
  g.cyl({ r: 15.6, h: 26 - CORNICE_TOP, y: CORNICE_TOP, segments: n });
  if (!g.far) {
    g.mat(Q.stone);
    g.lathe({ profile: [[15.6, 25.6], [15.8, 25.75], [16.0, 26.0], [15.0, 26.0]], segments: n });
  }
  g.mat(Q.roof).flood(0);
  g.lathe({ profile: [[15.4, 26.0], [12.4, 28.6], [10.4, 30.5]], segments: n });
  // the plain foot of the drum
  g.mat(Q.blocks).flood(0.9);
  g.lathe({ profile: [[DR + 0.35, 30.3], [DR + 0.35, FOOT - 0.5], [DR + 0.5, FOOT - 0.35], [DR + 0.5, FOOT], [DR - 0.2, FOOT]], segments: n, crease: 30 });
  // the drum: 16 tall square-headed windows with light bars between Corinthian pilasters, a full entablature
  g.mat(Q.stone).flood(1);
  const dr = g.drum({
    r: DR, h: 9.0, n: 16, y: FOOT, mat: Q.plaster, trimMat: Q.stone,
    window: { w: 1.55, h: 6.3, sill: 1.1, head: 'flat', surround: 'band', lit: 0.25, bars: [3, 6] },
    pilasters: { order: 'corinthian', w: 0.95 },
    cornice: { h: 2.0, proj: 0.75, entablature: true, dentils: true },
    base: { h: 0.6, proj: 0.2 },
  });
  // the blocking course over the cornice
  g.mat(Q.stone).flood(0.8);
  g.lathe({ profile: [[DR - 0.15, dr.top - 0.05], [DR - 0.15, L0 - 0.2], [DR - 0.05, L0 - 0.1], [DR - 0.05, L0], [RL - 0.3, L0]], segments: n, crease: 30 });
  // the foot of the dome: an upright band of the same copper, sixteen round windows in stone frames with little pediments
  g.mat(Q.domePlain).flood(0.9);
  g.lathe({ profile: [[RL, L0], [RL, L1 - 0.25], [RL - 0.12, L1]], segments: n, crease: 30 });
  if (!g.far) {
    const oct = [];
    for (let i = 0; i < 10; i++) oct.push([0.5 * Math.cos((i / 10) * TAU), 1.55 + 0.72 * Math.sin((i / 10) * TAU)]);
    for (let i = 0; i < 16; i++) {
      g.push().rotY(i * 22.5).at(0, L0, RL - 0.12);
      g.mat(Q.stone).flood(0.9);
      g.box({ w: 1.7, h: g.near ? 2.7 : 3.0, d: 0.5, y: 0.16, z: 0.08, open: 'kb' });
      if (g.near) {
        g.box({ w: 2.0, h: 0.16, d: 0.6, z: 0.1 });
        g.extrude({ pts: [[-1.0, 2.86], [1.0, 2.86], [0, 3.4]], z0: -0.1, z1: 0.38 });
      }
      g.mat(Q.pane).flood(0);
      if (g.near) g.extrude({ pts: oct, z0: 0.33, z1: 0.345 });
      else g.quad([-0.45, 0.9, 0.34], [0.45, 0.9, 0.34], [0.45, 2.2, 0.34], [-0.45, 2.2, 0.34]);
      g.pop();
    }
  }
  // the dome: copper gone green, 32 ribs, a little lower than a hemisphere
  g.mat(Q.dome).flood(0.9);
  const d = g.dome({ type: 'hemisphere', r: RL - 0.12, h: 7.5, y: L1, top: 2.3, ribs: g.near ? 32 : 0, ribMat: Q.rib });
  // the lantern: a concave skirt, a slim round body with eight openings, a cap; all of the dome's copper
  const y0 = d.top - 0.12;
  g.mat(Q.domePlain).flood(0.9);
  g.lathe({ profile: [[2.55, y0], [1.9, y0 + 0.35], [1.5, y0 + 0.9], [1.35, y0 + 1.5], [1.35, y0 + 3.6], [1.58, y0 + 3.7], [1.58, y0 + 3.9], [1.2, y0 + 4.3], [0.7, y0 + 4.75], [0.3, y0 + 5.0], [0.3, y0 + 5.35], [0, y0 + 5.35]], segments: g.seg(20, 12, 8), crease: 40 });
  if (g.near) {
    g.mat(Q.pane).flood(0);
    for (let i = 0; i < 8; i++) {
      g.push().rotY(i * 45 + 22.5).at(0, y0 + 1.75, 1.33);
      g.box({ w: 0.5, h: 1.5, d: 0.06 });
      g.pop();
    }
  }
  // the gilded ball and the cross, thick enough to read from Nevsky and across the city (0.12 m vanished)
  g.mat(Q.gold).flood(1.6);
  const by = y0 + 5.35 + 0.72;
  g.ball({ r: 0.8, y: by });
  g.push().at(0, by + 0.7, 0);
  g.cross({ h: TOP - by - 0.7, type: 'latin', ball: 0, thick: Math.max(0.22, (TOP - by - 0.7) * 0.065) });
  g.pop();
}

/** South and west porticos: six columns, steps, pediment with the gilded eye. */
export function sidePorticos(g, k, Q) {
  for (const [rot, z, w] of [[180, -SOUTH, 22.5], [90, WEST, 22.5]]) {
    g.push().rotY(rot);
    g.mat(Q.stone).flood(1);
    if (g.far) {
      // the columns as one shaded block, the entablature and the pediment
      const depth = rot === 90 ? 4.6 : 7.6, x = rot === 90 ? -AXIS_Z : 0;
      g.mat(Q.farCols);
      g.box({ w: w + 1, h: COL_TOP, d: depth, x, z: z + depth / 2 + 0.6, open: 'bk' });
      g.mat(Q.stone);
      g.box({ w: w + 2, h: ENT_H, d: depth + 0.8, x, y: COL_TOP, z: z + depth / 2 + 0.6, open: 'k' });
      g.pediment({ w: w + 2, rise: 3.3, x, y: ENT_TOP, z: z + depth + 1.0, depth: depth + 1, roofMat: Q.roof });
      g.pop();
      continue;
    }
    const p = g.portico({
      x: rot === 90 ? -AXIS_Z : 0, y: 0, z, w, n: 6, depth: rot === 90 ? 4.6 : 7.6, order: 'corinthian', h: COL_H, d: COL_D, fluted: true,
      mat: Q.column, capMat: Q.capital, baseMat: Q.iron, steps: 8, stepRise: FLOOR / 8, stepRun: 0.34, entablature: { h: ENT_H, dentils: true, modillions: g.near },
      pediment: { rise: 3.3, recess: 0.25 }, roofMat: Q.roof, pilasters: true,
    });
    if (!g.far && p.front !== undefined) glory(g, k, Q, rot === 90 ? -AXIS_Z : 0, ENT_TOP + 0.38, p.front + 0.5, w / 2 - 0.3, 2.5, false);
    g.pop();
  }
}

/* ---------------------------------------------------------------------------------------- generals */

/** The two generals in front of the wing ends (positions from OSM, dossier §3.7): Kutuzov east, Barclay west. */
export const GENERALS = [
  { side: -1, x: -49.2, z: 103.6, who: 'kutuzov', text: 'ФЕЛЬДМАРШАЛУ\nКНЯЗЮ\nКУТУЗОВУ СМОЛЕНСКОМУ\n1812' },
  { side: 1, x: 50.2, z: 104.6, who: 'barclay', text: 'ФЕЛЬДМАРШАЛУ\nКНЯЗЮ\nБАРКЛАЮ ДЕ ТОЛЛИ\n1812, 1813, 1814 и 1815' },
];

/** Figure height of the generals (about 4 m of bronze [S: visit-petersburg]). */
const GEN_H = 3.9;
const TAU = Math.PI * 2;
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (e0, e1, x) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

/** Epaulettes with a fringe on both shoulders, and a high standing collar. */
function uniform(g, f, H) {
  if (!g.near || !f.S) return;
  const S = f.S;
  for (const side of [-1, 1]) {
    const c = f.scale(S.spine([S.pivot[0] + side * S.shW * 1.02, H * 0.818, -0.004 * H]));
    g.ball({ rx: 0.026 * H, ry: 0.008 * H, rz: 0.024 * H, x: c[0], y: c[1], z: c[2] });
    g.lathe({ profile: [[0.023 * H, -0.024 * H], [0.026 * H, -0.01 * H], [0.023 * H, 0]], x: c[0], y: c[1], z: c[2], segments: 12, lobes: 12, lobeDepth: 0.12 });
  }
  const n = f.scale(S.spine([S.pivot[0], H * 0.835, 0.004 * H]));
  g.lathe({ profile: [[0.042 * H, -0.012 * H], [0.041 * H, 0.016 * H], [0.036 * H, 0.02 * H]], x: n[0], y: n[1], z: n[2], segments: 14 });
}

/**
 * Kutuzov (Boris Orlovsky, 1837; [S: photos of the monument, Commons; visit-petersburg]): in the uniform with the
 * field-marshal's cloak over the left shoulder, wrapped across the body and falling round him to the plinth; the
 * left arm raised forward with the baton, the bare sword lowered in the right hand that comes out from under the
 * cloak; the left foot forward over French standards and an eagle; the head turned to his right.
 */
function kutuzov(g) {
  const H = GEN_H;
  const f = statue(g, {
    h: H,
    detail: 'high',
    robe: 'coat',
    coatLen: 0.3,
    boots: true,
    hair: 'short',
    bulk: [1.1, 1.08],
    // the cloak: gathered diagonally across the chest from the left shoulder to the right hip, round the back
    // behind the lowered right arm; it covers the legs in front and falls in folds to the plinth
    cloak2: { range: [-0.9, 4.35], top: (th) => (th < 0.9 ? mix(0.5, 0.815, smooth(-0.9, 0.9, th)) : 0.815), hem: 0.012, ease: 0.034, folds: 17, amp: 0.026, arms: [], seed: 12, flare: 0.12, roll: 0.02 },
    pose: { base: 'stand', armL: [128, 30, 26], armR: [14, 40, 22], legL: [14, 14, 7], legR: [0, 0, 3], look: -22, bow: -6, twist: 5 },
    holdR: { type: 'sword', dir: [-0.12, -1, 0.42], h: 0.34 },
    seed: 21,
  });
  if (g.far) return;
  // the baton raised in the left hand, pointing up and forward
  const hd = f.handL;
  baton(g, [hd[0] - 0.01 * H, hd[1] - 0.035 * H, hd[2] - 0.02 * H], [0.18, 0.85, 0.5], 0.14 * H, 0.011 * H);
  uniform(g, f, H);
  if (g.near) {
    // French standards and the eagle lying under his left foot
    g.push().at(0.06 * H, 0.02, 0.08 * H);
    g.tube({ path: [[-0.22 * H, 0.015, 0.06 * H], [0.18 * H, 0.03, -0.06 * H]], r: 0.01 * H, segments: 6 });
    g.tube({ path: [[-0.18 * H, 0.03, -0.08 * H], [0.16 * H, 0.03, 0.1 * H]], r: 0.009 * H, segments: 6 });
    g.push().at(0.02 * H, 0.02, 0.02 * H).rotY(18);
    g.box({ w: 0.2 * H, h: 0.012 * H, d: 0.11 * H });
    g.pop();
    g.push().at(-0.12 * H, 0.03, 0.08 * H).rotY(30);
    g.eagle({ h: 0.06 * H, heads: 1, spread: 0.5 });
    g.pop();
    g.pop();
  }
}

/**
 * Barclay de Tolly (Orlovsky, 1837; [S: photos]): standing calm and straight in the uniform with epaulettes and
 * orders; the cloak hangs from the shoulders round the back, covers the lowered right arm and is drawn across
 * the hips to the left forearm, falling to the plinth; the baton held low across the body in the left hand; the
 * weight on the right leg; a cocked hat by his feet.
 */
function barclay(g) {
  const H = GEN_H;
  const f = statue(g, {
    h: H,
    detail: 'high',
    robe: 'coat',
    coatLen: 0.32,
    boots: true,
    hair: 'short',
    bulk: [1.08, 1.06],
    // the cloak: over both shoulders and round the back, off the right shoulder and drawn across the front at the
    // waist to the left forearm; it covers the legs in front and falls to the plinth
    cloak2: { range: [1.2, TAU + 0.95], top: (th) => (th < TAU - 1.1 ? 0.815 : th < TAU + 0.3 ? mix(0.815, 0.53, smooth(TAU - 1.1, TAU - 0.2, th)) : mix(0.53, 0.6, smooth(TAU + 0.3, TAU + 0.95, th))), hem: 0.012, ease: 0.03, folds: 17, amp: 0.024, arms: [-1], seed: 5, flare: 0.12, roll: 0.018 },
    pose: { base: 'stand', armR: [12, 18, 72], armL: [30, 30, 84], legR: [0, 0, 3], legL: [10, 14, 7], look: 8, bow: 3 },
    seed: 33,
  });
  if (g.far) return;
  const hd = f.handL;
  baton(g, [hd[0] - 0.05 * H, hd[1] - 0.01 * H, hd[2] - 0.015 * H], [0.88, -0.2, 0.45], 0.16 * H, 0.011 * H);
  uniform(g, f, H);
  if (g.near) {
    // the stars of his orders on the breast
    for (const [x, y] of [[0.045, 0.72], [0.075, 0.695], [-0.05, 0.705]]) g.ball({ rx: 0.013 * H, ry: 0.013 * H, rz: 0.004 * H, x: x * H * 1.08, y: y * H, z: 0.092 * H });
    // the cocked hat on the plinth by the left foot
    g.push().at(0.19 * H, 0.0, 0.08 * H).rotY(25).scale(1, 0.5, 0.45);
    g.ball({ rx: 0.075 * H, ry: 0.06 * H, rz: 0.06 * H, y: 0.0 });
    g.pop();
  }
}

/**
 * The stand of a general, measured on photographs against the 3.9 m of bronze [S: Commons, the monuments from the front, from the side and from behind]:
 * a die of red granite 2.4 m wide with a plain coping, a plinth, one broad step, all on a round platform of granite with four domed stubs at its edge; round
 * it a bed of flowers in summer inside a kerb, with low iron posts and a chain along its edge (the ring of 7.1 m that OSM maps as a fence).
 */
const STAND = { die: 2.4, platform: 3.95, py: 0.5, step: 3.7, stepH: 0.45, plinth: 2.76, plinthH: 0.72, coping: 0.38, slab: [2.19, 0.31, 2.12], bed: 6.75, posts: 6.42, flowers: [140, 283] };

/** The general at the end of wing `side` on his pedestal: clay in code (scripts/monuments/kutuzov.js, barclay.js), the kit's figure until the files have come. */
export function generals(g, k, Q, side, env) {
  // Night (life.md §10.2): pedestal() sets its own material, so a `.flood()` before it was lost and the red granite
  // took the full wash: a flat salmon block (sRGB 0.68 0.40 0.26) brighter than the bronze. The weight lives in the
  // material; about half keeps it a dark polished red under the colonnade's light. [E], tuned on the night picture.
  // speckled rose-brown granite [S: photos]
  const granite = k.mat(k.KIND.stone, '#87645A', { flood: 0.4, param: 3 });
  for (const o of GENERALS.filter((v) => v.side === side)) {
    g.push().at(o.x, 0, o.z);
    const top = stand(g, k, Q, o, granite, env);
    g.mat(Q.general);
    const [w, h, d] = STAND.slab, scale = GEN_H / 1.8;
    g.box({ w, h, d, x: -0.04, y: top, open: 'b' });
    g.push().at(0, top + h, 0);
    g.push().scale(scale);
    const done = drawSculpt(g, env, `kazan-${o.who}`, { far: o.who === 'kutuzov' ? kutuzovFar : barclayFar, height: 1.8 });
    g.pop();
    if (!done && !g.far) {
      if (o.who === 'kutuzov') kutuzov(g);
      else barclay(g);
    }
    g.pop();
    g.pop();
  }
}

/** The pedestal, the platform and the bed round it; returns the height of the granite under the bronze. */
function stand(g, k, Q, o, granite, env) {
  const S = STAND, top = 4.4, y1 = S.py + S.stepH, y2 = y1 + S.plinthH, hw = S.die / 2;
  g.mat(granite);
  if (g.far) {
    g.box({ w: S.plinth, h: y2, d: S.plinth, open: 'tb' });
    g.box({ w: S.die, h: top - y2, d: S.die, y: y2, open: 'b' });
    return top;
  }
  const rough = k.mat(k.KIND.stone, '#8A7268', { flood: 0.35 }), square = (pts) => g.lathe({ profile: pts.map(([r, y]) => [r * Math.SQRT2, y]), sides: 4, phase: 45, crease: 20 });
  // the platform, the step, the plinth with its moulded top, the die and the coping
  g.mat(rough);
  g.lathe({ profile: [[S.platform, 0], [S.platform, S.py - 0.05], [S.platform - 0.05, S.py], [0, S.py]], segments: g.seg(56, 20, 12), crease: 40 });
  g.box({ w: S.step, h: S.stepH, d: S.step, y: S.py, open: 'b' });
  g.mat(granite);
  square(g.near ? [[S.plinth / 2, y1], [S.plinth / 2, y2 - 0.02], [S.plinth / 2 - 0.02, y2], [S.plinth / 2 - 0.05, y2 + 0.03], [hw + 0.06, y2 + 0.09], [hw + 0.045, y2 + 0.14], [hw, y2 + 0.17], [hw, top - S.coping - 0.1], [hw + 0.03, top - S.coping - 0.09], [hw + 0.045, top - S.coping - 0.05], [hw + 0.1, top - S.coping], [hw + 0.115, top - S.coping + 0.02], [hw + 0.115, top - 0.02], [hw + 0.095, top], [0, top]]
    : [[S.plinth / 2, y1], [S.plinth / 2, y2], [hw, y2 + 0.17], [hw, top - S.coping - 0.05], [hw + 0.115, top - S.coping + 0.02], [hw + 0.115, top], [0, top]]);
  // the name in gilded letters high on the die
  o.text.split('\n').forEach((line, i) => g.text({ text: line, h: i === 3 ? 0.13 : 0.145, w: 2.0, x: 0, y: y2 + (top - y2) * 0.7 - i * 0.29, z: hw + 0.012, mat: Q.letters, font: 'serif', spacing: 0.06 }));
  // the stubs on the diagonals
  g.mat(rough);
  const n = g.seg(20, 7, 6), stub = [[0.5, 0], [0.5, 0.74], [0.56, 0.76], [0.56, 0.84], [0.42, 0.92], [0.2, 0.97], [0, 0.98]];
  for (let i = 0; i < 4; i++) { const a = (45 + i * 90) * DEG; g.lathe({ profile: g.near ? stub : [[0.52, 0], [0.55, 0.84], [0, 0.98]], segments: n, x: Math.sin(a) * (S.platform + 0.12), z: Math.cos(a) * (S.platform + 0.12), crease: 50 }); }
  bed(g, k, o, env);
  return top;
}

/** The ring of flowers round a platform: ground, plants, kerb, posts with a chain. */
function bed(g, k, o, env) {
  const S = STAND, day = env && Number.isFinite(env.dayOfYear) ? env.dayOfYear : 180, planted = day >= S.flowers[0] && day < S.flowers[1], seg = g.seg(48, 20, 10);
  const earth = k.mat(k.KIND.stone, '#4A3E33', { flood: 0.3 }), pink = k.mat(k.KIND.flat, o.who === 'kutuzov' ? '#D88A2C' : '#B4606A', { flood: 0.35 }), silver = k.mat(k.KIND.flat, o.who === 'kutuzov' ? '#7A5C94' : '#8C9A92', { flood: 0.35 }), leaf = k.mat(k.KIND.flat, '#44592F', { flood: 0.3 }), iron = k.mat(k.KIND.iron, '#26292A', { flood: 0.25 }), kerb = k.mat(k.KIND.stone, '#8A7E78', { flood: 0.3 });
  const r0 = S.platform, r1 = S.bed;
  g.mat(kerb);
  g.lathe({ profile: [[r1 + 0.16, 0], [r1 + 0.16, 0.13], [r1, 0.13], [r1, 0.05]], segments: seg, crease: 20 });
  if (!g.near) { // two bands of colour seen from afar
    if (!planted) { g.mat(earth); g.lathe({ profile: [[r1, 0.08], [r0, 0.1]], segments: seg }); }
    else { g.mat(silver); g.lathe({ profile: [[r1, 0.1], [r1 - 0.35, 0.22]], segments: seg }); g.mat(pink); g.lathe({ profile: [[r1 - 0.35, 0.22], [r0, 0.25]], segments: seg }); }
  } else {
    g.mat(earth);
    g.lathe({ profile: [[r1, 0.09], [r0, 0.12]], segments: seg });
    if (planted) {
      const r = rng('kazan-bed', o.who), step = 0.24 / Math.sqrt(Math.max(0.3, g.quality || 1));
      for (let q = r0 + 0.12; q < r1 - 0.06; q += step) for (let i = 0, m = Math.round((6.2832 * q) / step); i < m; i++) {
        const a = ((i + r.range(-0.35, 0.35)) / m) * 6.2832, x = Math.sin(a) * (q + r.range(-0.05, 0.05)), z = Math.cos(a) * (q + r.range(-0.05, 0.05)), edge = q > r1 - 0.3, h = r.range(0.22, 0.32), t = r.range(0, 6.28), w = r.range(0.115, 0.15);
        const P = (b, s, y) => [x + Math.sin(t + b) * s, y, z + Math.cos(t + b) * s];
        g.mat(edge ? silver : leaf);
        for (let j = 0; j < 3; j++) g.face([P(j * 2.09, w * 1.15, h * 0.6), P(j * 2.09 + 1.6, w * 0.5, h * 0.78), [x, 0.08, z]]);
        g.mat(edge ? silver : pink);
        for (let q2 = 0; q2 < 3; q2++) { // three heads of petals, low pyramids
          const b = t + q2 * 2.09 + 0.5, o = r.range(0.045, 0.085), c = r.range(0.042, 0.056), hx = x + Math.sin(b) * o, hz = z + Math.cos(b) * o, hy = h - r.range(0, 0.05), H = (e) => [hx + Math.sin(b + e * 1.571) * c, hy, hz + Math.cos(b + e * 1.571) * c];
          for (let e = 0; e < 4; e++) g.face([H(e), H(e + 1), [hx, hy + 0.028, hz]]);
        }
      }
    }
  }
  // the iron posts: a drum foot, a ringed shaft, a ball
  g.mat(iron);
  const N = 14, post = g.part((p) => p.lathe({ profile: p.near ? [[0.13, 0], [0.13, 0.12], [0.095, 0.15], [0.085, 0.5], [0.12, 0.53], [0.12, 0.6], [0.075, 0.64], [0.1, 0.7], [0.085, 0.77], [0, 0.81]] : [[0.12, 0], [0.1, 0.62], [0, 0.8]], segments: p.near ? 12 : 4, crease: 50 })), link = g.near ? g.part((p) => p.torus({ R: 0.062, r: 0.015, y: 0, segments: 6, tube: 4 })) : null;
  const at = (i) => { const a = ((i + 0.5) / N) * 6.2832; return [Math.sin(a) * S.posts, Math.cos(a) * S.posts]; };
  for (let i = 0; i < N; i++) {
    const [x0, z0] = at(i), [x1, z1] = at(i + 1), l = Math.hypot(x1 - x0, z1 - z0), m = Math.round(l / 0.125), sag = 0.3, P = (t) => [x0 + (x1 - x0) * t, 0.56 - 4 * sag * t * (1 - t), z0 + (z1 - z0) * t], yaw = Math.atan2(x1 - x0, z1 - z0) / DEG;
    if (link || i % 2) g.put(post, x0, 0, z0);
    if (!link) continue; // the wings turn to the mid level a street away: no chain there
    for (let j = 0; j < m; j++) {
      g.push().at(...P((j + 0.5) / m)).rotY(yaw).rotX(Math.atan2(4 * sag * (1 - (2 * j + 1) / m), l) / DEG).rotZ(j % 2 ? 90 : 0).scale(0.72, 1, 1.15); g.put(link, 0, 0, 0); g.pop();
    }
  }
}

/* ------------------------------------------------------------------------------------------ models */

/** The anchor and facing of the cathedral frame (the dome axis on the ground, +z = 17° towards Nevsky). */
export const KAZAN_AT = { e: 490.84, n: -535.53 };
export const KAZAN_FACING = 17;
const FLOOD = { color: '#FFE2B8', strength: 0.8 }; // life.md §10.2: each column lit from its base, 3000 K (0.8: the pale Pudost stone washes out at 1)

const SAINTS = [
  // he stands off the middle, so that the arm of his cross reaches over the frame of the niche and not past the pier
  { clay: 'kazan-vladimir', plinth: 0.085, at: [0.28, 0.1], pose: 'blessing', robe: 'long', cloak: true, holdL: 'cross' }, // St Vladimir
  // St Alexander Nevsky; what stands after `at` is the kit figure that stands in until the clay has come, `near` what only its near level carries
  { clay: 'kazan-alexander', plinth: 0.082, at: [-0.22, 0.1], pose: 'contrapposto', robe: 'short', cloak: true, helmet: true, holdR: 'sword', holdL: 'shield', near: { detail: 'high', armor: 'cuirass', boots: true, face: 'mature', hair: 'long', beard: 'short', moustache: true, cloak: { style: 'back', to: 0.04, deep: 1.4 } } },
];

/** Beside the doors, from the left. */
const DOOR_SAINTS = [{ clay: 'kazan-andrew', plinth: 0.066, at: [-0.02, 0.15] }, { clay: 'kazan-john', plinth: 0.074, at: [-0.02, 0.14] }];

/** The Corinthian column of the colonnade and the portico, built once and stamped (null at the far level). */
function columnPart(g, Q) {
  if (g.far) return null;
  return g.part((p) => {
    p.mat(Q.column).flood(1.1);
    p.column({ order: 'corinthian', h: COL_H, d: COL_D, fluted: true, mat: Q.column, capMat: Q.capital, baseMat: Q.iron });
  });
}

/** At mid distance the two middle rows of a wing, seen only between the others: a tapered shaft, a block for the capital, the iron base. */
function midColumnPart(g, Q) {
  return g.part((p) => {
    const r = COL_D / 2;
    p.mat(Q.iron).flood(1.1);
    p.box({ w: COL_D * 1.3, h: 0.45, d: COL_D * 1.3, open: 'b' });
    p.mat(Q.column);
    p.lathe({ profile: [[r, 0.45], [r, COL_H * 0.36], [r * 0.85, COL_H - 1.5]], segments: 10 });
    p.mat(Q.capital);
    p.box({ w: COL_D * 1.12, h: 1.5, d: COL_D * 1.12, y: COL_H - 1.5, open: 't' });
  });
}

/** The files of the body (`sculpt.js`). */
export const bodySculpts = (q) => sculptFiles(['kazan-vladimir', 'kazan-alexander', 'kazan-andrew', 'kazan-john'], q, (name) => new URL(`./sculpts/${name}.vws`, import.meta.url));

/** The cathedral: body, porticos, roofs, dome, and the pylons between the north portico and the wings. */
export function buildBody(k, env) {
  const g = k.geo(env);
  const Q = materials(k);
  const colPart = columnPart(g, Q);
  for (const side of [-1, 1]) wingPylon(g, k, Q, side, SAINTS[side < 0 ? 0 : 1], env);
  northPortico(g, k, Q, colPart, env);
  body(g, k, Q);
  roofs(g, k, Q);
  sidePorticos(g, k, Q);
  dome(g, k, Q);
  return g;
}

/** One wing of the colonnade (`side` −1 east, +1 west) with the passage at its end and its general, in the cathedral frame. */
function drawWing(g, k, Q, side, env) {
  // wing.js draws the west wing; the east one is its mirror image
  g.push();
  if (side < 0) g.mirrorX();
  wingFloor(g, k, Q);
  g.mat(Q.column).flood(1.1);
  if (g.far) wingFarColumns(g, k, Q);
  else {
    // the middle rows: the same column with fewer segments round the shaft and the capital
    const inner = g.near ? columnPart(k.geo({ lod: 'near', quality: 0.5 * (g.quality || 1), seed: g.seed }), Q) : midColumnPart(g, Q);
    wingColumns(g, k, Q, columnPart(g, Q), inner);
  }
  // the attic reliefs: "Moses brings water out of the rock" (I. Martos) on the east passage is a photograph; "The
  // brazen serpent" (I. Prokofiev) on the west one has no free photograph and is figures by code (a stand-in)
  wingTop(g, k, Q, side < 0 ? (gg, w) => gg.photo('moses', { x: 0, y: 0, z: 0.04, w }) : null);
  g.pop();
  generals(g, k, Q, side, env);
}

/** Collision of the cathedral: the body to the attic, the pylons, the north portico. */
export function collideBody(c) {
  const ring = ringOfBody(8);
  c.ring(ring, 0, CORNICE_TOP + 3.5);
  c.floor(ring, CORNICE_TOP);
  for (const side of [-1, 1]) {
    const pp = bandPoly(C, R_IN, R_OUT, wingAngle(side, B0), wingAngle(side, A0 - 3.2), 3);
    c.ring(pp, FLOOR, ENT_TOP);
  }
  // the north portico: floor, front steps, columns
  const x0 = PX[0] - 1.35 - 0.6, x1 = PX[5] + 1.35 + 0.6, zf = PZ[0] + 0.85 + 0.6;
  c.floor([[x0, NORTH], [x1, NORTH], [x1, zf], [x0, zf]], FLOOR);
  c.steps({ x: 0, z: zf + 1.36, w: x1 - x0, d: 2.72, n: 8, rise: FLOOR / 8, run: 0.34, deg: 0, y: 0 });
  for (const z of PZ) for (const x of PX) c.cylinder({ x, z, r: COL_D / 2 + 0.05, n: 8, y0: FLOOR, y1: COL_TOP });
}

/** Collision of one wing (wing.js) and of its general. */
function collideWing(c, side) {
  collideWingEnd(c, side);
  for (const o of GENERALS) if (o.side === side) {
    c.cylinder({ x: o.x, z: o.z, r: STAND.platform, n: 16, y0: 0, y1: STAND.py });
    c.box({ x: o.x, z: o.z, w: STAND.plinth, d: STAND.plinth, y0: 0, y1: 8.6 });
  }
}

/** A collision recorder that takes points in the cathedral frame and records them in a frame shifted by `ox, oz`. */
function shifted(c, ox, oz) {
  const s = Object.create(c);
  const p2 = (p) => [p[0] - ox, p[1] - oz];
  const p3 = (p) => [p[0] - ox, p[1], p[2] - oz];
  s.wall = (a, b, y0, y1) => (c.wall(p2(a), p2(b), y0, y1), s);
  s.floor = (pts, y, holes) => (c.floor(pts.map(p2), y, holes && holes.map((h) => h.map(p2))), s);
  s.ramp = (a, b, cc, d) => (c.ramp(p3(a), p3(b), p3(cc), p3(d)), s);
  return s;
}

/**
 * The model of one wing: anchored at the middle of the wing (`OX`, `OZ` in the cathedral frame) with the
 * cathedral's facing, so that its distance, and so its level of detail, is its own.
 * @param {number} side −1 east (by the canal), +1 west
 */
export function wingModel(side) {
  const OX = side * 35, OZ = 63;
  const f = KAZAN_FACING * DEG, fx = (KAZAN_FACING - 90) * DEG;
  const meta = {
    id: side < 0 ? 'kazan-colonnade-east' : 'kazan-colonnade-west',
    name: side < 0 ? 'Колоннада Казанского собора, восточное крыло' : 'Колоннада Казанского собора, западное крыло',
    replaces: [],
    at: { e: KAZAN_AT.e + OX * Math.sin(fx) + OZ * Math.sin(f), n: KAZAN_AT.n + OX * Math.cos(fx) + OZ * Math.cos(f) },
    facing: KAZAN_FACING,
    ground: 'curb',
    radius: 51,
    height: 23,
    clear: [
      // the colonnade, its garden steps and the passage at its end (the garden fountain and benches in the middle stay)
      { x: side * 47 - OX, z: 52 - OZ, r: 14, props: ['lamp', 'bench', 'bollard'], barriers: true },
      { x: side * 50.5 - OX, z: 68 - OZ, r: 13, props: ['lamp', 'bench', 'bollard'], barriers: true },
      // the general and his pedestal
      ...GENERALS.filter((o) => o.side === side).map((o) => ({ x: o.x - OX, z: o.z - OZ, r: 8.2, props: true, barriers: true })),
    ],
    flood: FLOOD,
    ...(side < 0 ? { photos: 'kazan' } : null), // the relief of the east attic is in the cathedral's atlas (docs/photos.md)
    // the middle of the arc seen from the garden (the centre of the colonnade circles)
    studio: { detail: [side * -0.7, 9, -26, 34, side * -44, 8] },
  };
  return {
    meta,
    /** The files of the general of this wing. */
    sculpts: (q) => sculptFiles([side < 0 ? 'kazan-kutuzov' : 'kazan-barclay'], q, (name) => new URL(`./sculpts/${name}.vws`, import.meta.url)),
    build(k, env) {
      const g = k.geo(env);
      const Q = materials(k);
      g.push().at(-OX, 0, -OZ);
      drawWing(g, k, Q, side, env);
      g.pop();
      return g;
    },
    collision(c) {
      collideWing(shifted(c, OX, OZ), side);
    },
  };
}
