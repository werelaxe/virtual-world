/**
 * Казанский собор (1801–1811, Andrey Voronikhin). Dossier: docs/style/landmarks.md §3.7; night: life.md §10.2
 * ("each column of the colonnade lit from its base, the dome washed", 3000 K).
 *
 * Local frame: origin = the axis of the dome on the ground (the OSM dome part, relation 11763697); +z = 17°,
 * towards Nevsky Prospekt (the colonnade side); +x = 287° (the west end, the real entrance); −x = the altar
 * (107°), which ends in a semicircular apse.
 *
 * Plan, fitted to the OSM outline: a Latin cross, arms 31 m wide on the axis z = −1; the west arm to x = 46.5 with
 * its portico to x = 53; the south transept to z = −26.5 with its portico to z = −36; the east arm to x = −24.5
 * and the apse to −31.7; the north transept to z = 25.2, hidden behind the deep north portico (6 × 4 columns,
 * front at z = 37.8). The colonnade: four concentric rows on circles round (0, 72.5) of radii 44, 47.6, 51.2 and
 * 54.8 m (the outline's inner and outer edges are 43 and 55.3 m), 9 columns per row per wing at 5° from 24° to
 * 64° off the axis: 72 in the wings and 24 in the portico, 96 in all. Each wing ends in a gate pavilion on the
 * Nevsky building line (z = 79.3) with an arched passage and a relief on its attic.
 *
 * Heights (columns 13 m [K], D 1.3 m [E], main cornice 22 m [S:O], cross 71.5 m [S:Q], dome ⌀ 17.7 m [S:W]; the
 * rest [E]): granite floor 1.5; order to 14.5; entablature to 17.4; balustrade to 18.5; body attic to 22; gable
 * roofs to 25.5; crossing podium to 30.5; drum (⌀ 19.2, 16 windows) to 47.5; attic to 50.5; ribbed dome to 60.5;
 * lantern, gilded cupola, ball and cross to 71.5.
 */
import { onArc, arcPts, bandPoly, kitOrder, pedestal, general, frieze, nicheFront, DEG } from '../../../world/landmark/ext/nevsky/common.js';

export const meta = {
  id: 'kazan',
  name: 'Казанский собор',
  replaces: [-11763697],
  at: { e: 490.84, n: -535.53 },
  facing: 17,
  ground: 'curb',
  radius: 118,
  height: 71.5,
  clear: [
    // the colonnade, its garden steps and the end pavilions are drawn here (the garden fountain and the
    // benches in the middle stay)
    { x: -47, z: 52, r: 14, props: ['lamp', 'bench', 'bollard'], barriers: true },
    { x: 47, z: 52, r: 14, props: ['lamp', 'bench', 'bollard'], barriers: true },
    // the two generals and their pedestals
    { x: -49.2, z: 103.6, r: 4, props: true, barriers: true },
    { x: 50.2, z: 104.6, r: 4, props: true, barriers: true },
  ],
  // life.md §10.2: each column lit from its base, the dome washed; 3000 K
  flood: { color: '#FFE2B8', strength: 1.05 },
  studio: { detail: [-16, 9, 44, 30, 20, 8] },
};

/* --------------------------------------------------------------------------------------- constants */
const C = [0, 72.5]; // centre of the colonnade circles
const ROWS = [44.0, 47.6, 51.2, 54.8];
const R_IN = 43.4, R_OUT = 55.4; // faces of the entablature band
const A0 = 24, A1 = 64, NLINE = 9; // radial column lines (degrees off the axis), per wing
const B0 = 16.5, B1 = A1 + 2.5; // the band: from the portico to the end of the wing
const FLOOR = 1.5, COL_H = 13, COL_D = 1.3, COL_TOP = FLOOR + COL_H; // 14.5
const ENT_H = 2.9, ENT_TOP = COL_TOP + ENT_H; // 17.4
const BAL_H = 1.1;
const AXIS_Z = -1; // the nave axis (the arms are 31 m wide)
const HW = 15.5; // half width of the arms
const WEST = 46.5, SOUTH = -26.5, NORTH = 25.2, EAST = -24.5, APSE_R = 7.2;
const ATTIC_TOP = 21.5, CORNICE_TOP = 22;
// portico of the north front: six columns, four rows deep
const PX = [-11.25, -6.75, -2.25, 2.25, 6.75, 11.25];
const PZ = [37.8, 34.2, 30.6, 27.0];
// the gate pavilions (east one; the west one is mirrored): x from the garden face to the canal face
const PAV = { x0: 43.0, x1: 57.6, z0: 61.0, z1: 79.3, passW: 6.4, passH: 9.8, attic: 3.8 };

function materials(k) {
  const M = k.M;
  const stone = '#A69C88';
  return {
    // Pudost stone: porous, matt, grey-ochre, never painted
    stone: k.mat(k.KIND.porous, stone),
    blocks: k.mat(k.KIND.porous, stone, { pattern: k.PATTERN.ashlar, param: 55 }),
    // darker and greyer near the ground
    low: k.mat(k.KIND.porous, '#958C7A', { pattern: k.PATTERN.ashlar, param: 45 }),
    column: k.mat(k.KIND.porous, '#ABA18D'),
    capital: k.mat(k.KIND.porous, '#B0A692'),
    reliefGround: k.mat(k.KIND.porous, '#857C6B'),
    reliefFig: k.mat(k.KIND.porous, '#B9AF9B'),
    ceiling: k.mat(k.KIND.porous, '#9C927F', { pattern: k.PATTERN.coffers, param: 14 }),
    granite: k.mat(k.KIND.stone, '#8A7D76'),
    graniteRed: k.mat(k.KIND.stone, '#7E5A52'),
    roof: k.mat(k.KIND.roof, '#5A7A6C', { pattern: k.PATTERN.seams, param: 55 }),
    flatRoof: k.mat(k.KIND.roof, '#6F7570'),
    farCols: k.mat(k.KIND.porous, '#7D7565'),
    dome: k.mat(k.KIND.roof, '#5F8F7A', { pattern: k.PATTERN.ribs, param: 32 }),
    rib: k.mat(k.KIND.roof, '#6E9D88'),
    bronze: k.mat(k.KIND.bronze, '#3B3A33'),
    statue: k.mat(k.KIND.bronze, '#44412F'),
    doors: k.mat(k.KIND.bronze, '#4A4536', { pattern: k.PATTERN.coffers, param: 9 }),
    gold: M.gold,
    letters: k.mat(k.KIND.gold, '#C9A23A'),
  };
}

/* ---------------------------------------------------------------------------------------- colonnade */

/** Angle (degrees from +z towards +x round C) of a wing's line `a` (degrees off the axis): side −1 east, +1 west. */
const wingAngle = (side, a) => (side < 0 ? 180 + a : 180 - a);

/** The stylobate of one wing: the floor, three steps on the garden side, a plinth wall outside. */
function wingFloor(g, k, Q, side) {
  const n = g.seg(30, 14, 6);
  const [ga, gb] = side < 0 ? [wingAngle(side, B0), wingAngle(side, B1)] : [wingAngle(side, B1), wingAngle(side, B0)];
  g.mat(Q.low).flood(0.7);
  // the floor slab
  g.prism({ pts: bandPoly(C, R_IN - 0.6, R_OUT + 0.6, ga, gb, n), y0: 0, y1: FLOOR, bottom: false });
  // steps down to the garden: eight risers of 0.1875 m, 0.34 m deep
  if (!g.far) {
    g.mat(Q.granite);
    const steps = 8;
    for (let i = 0; i < steps; i++) {
      const r1 = R_IN - 0.6 - i * 0.34, r0 = r1 - 0.34;
      g.prism({ pts: bandPoly(C, r0, r1 + 0.02, ga, gb, n), y0: 0, y1: FLOOR - (i + 1) * (FLOOR / steps), bottom: false });
    }
  }
}

/** The columns of one wing (4 rows x 9 lines), stamped from one part. */
function wingColumns(g, k, Q, side, colPart) {
  for (let i = 0; i < NLINE; i++) {
    const a = wingAngle(side, A0 + ((A1 - A0) * i) / (NLINE - 1));
    for (const r of ROWS) {
      const [x, z] = onArc(C, r, a);
      if (colPart) g.put(colPart, x, FLOOR, z, a);
      else {
        // far: a plain shaft
        g.push().at(x, FLOOR, z).rotY(a);
        g.box({ w: COL_D * 0.9, h: COL_H, d: COL_D * 0.9, open: 'tb' });
        g.pop();
      }
    }
  }
}

/** The beams, ceiling, roof and balustrades over one wing. */
function wingTop(g, k, Q, side) {
  const n = g.seg(36, 16, 6);
  const lo = wingAngle(side, B0), hi = wingAngle(side, B1);
  const [ga, gb] = side < 0 ? [lo, hi] : [hi, lo];
  // outer face: left to right seen from outside = increasing angle
  const outer = arcPts(C, R_OUT, ga, gb, n);
  // inner (garden) face: seen from the garden, increasing angle runs right to left
  const inner = arcPts(C, R_IN, gb, ga, n);
  g.mat(Q.stone).flood(0.9);
  if (g.far) {
    g.prism({ pts: bandPoly(C, R_IN, R_OUT, ga, gb, n), y0: COL_TOP, y1: ENT_TOP + 0.4, bottom: true });
    return;
  }
  const ent = { order: 'corinthian', h: ENT_H, proj: 0.75, depth: 2.2, dentils: true, modillions: g.near, mat: Q.stone };
  g.entablature({ ...ent, path: outer, y: COL_TOP });
  g.entablature({ ...ent, path: inner, y: COL_TOP });
  // architrave beams over the two middle rows
  const ah = ENT_H * 0.3;
  for (const r of [ROWS[1], ROWS[2]]) {
    g.prism({ pts: bandPoly(C, r - 0.55, r + 0.55, ga, gb, n), y0: COL_TOP, y1: COL_TOP + ah, top: false });
  }
  // the flat coffered ceiling between the beams, and the roof
  g.mat(Q.ceiling).flood(0.6);
  g.prism({ pts: bandPoly(C, R_IN + 2.0, R_OUT - 2.0, ga, gb, n), y0: COL_TOP + ah, y1: ENT_TOP - 0.05, top: false, sides: false });
  g.mat(Q.flatRoof).flood(0);
  g.prism({ pts: bandPoly(C, R_IN + 0.3, R_OUT - 0.3, ga, gb, n), y0: ENT_TOP - 0.05, y1: ENT_TOP + 0.12, bottom: false, sides: false });
  // balustrades along both edges
  g.mat(Q.stone).flood(0.8);
  const bo = arcPts(C, R_OUT - 0.35, ga, gb, n);
  const bi = arcPts(C, R_IN + 0.35, gb, ga, n);
  g.balustrade({ path: bo, y: ENT_TOP, h: BAL_H, pedestals: 4.6, thick: 0.34 });
  g.balustrade({ path: bi, y: ENT_TOP, h: BAL_H, pedestals: 3.9, thick: 0.34 });
}

/**
 * The pier between the portico and a wing: a solid block filling the band from the side of the portico to just
 * before the first line of columns, with a niche and a bronze saint facing the garden.
 */
function wingPylon(g, k, Q, side, saint) {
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
  const foot = nicheFront(g, k, { sw: 3.2, sh: COL_H, proj: 0.9, nw: 2.1, nh: 6.0, ny: 2.0, depth: 1.0 });
  // the bronze saint, ≈ 4 m
  g.mat(Q.statue).flood(1.2);
  g.push().at(foot[0], foot[1], foot[2]);
  g.withLod(g.near ? 'near' : 'mid', () => g.figure({ h: 3.9, ...saint }));
  g.pop();
  g.pop();
}

/** The north portico: 6 x 4 columns, entablature on three sides, coffered ceiling, pediment, the doors. */
function northPortico(g, k, Q, colPart) {
  const x0 = PX[0] - 1.35, x1 = PX[5] + 1.35, zf = PZ[0] + 0.85;
  // floor and front steps
  g.mat(Q.low).flood(0.7);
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
    // beams over the inner rows and the coffered ceiling
    for (const z of PZ.slice(1)) g.box({ w: x1 - x0 - 2, h: ENT_H * 0.3, d: 1.1, y: COL_TOP, z, open: 't' });
    g.mat(Q.ceiling).flood(0.6);
    g.box({ w: x1 - x0 - 3.9, h: 0.05, d: zf - NORTH - 2.0, y: COL_TOP + ENT_H * 0.3, z: (zf - 2 + NORTH) / 2, open: 't' });
  }
  // pediment with the gilded eye of Providence, and the roof back to the transept
  g.mat(Q.stone).flood(0.9);
  const w = x1 - x0;
  const ped = g.pediment({ w, rise: 3.3, x: 0, y: ENT_TOP, z: zf, depth: zf - NORTH + 0.2, roofMat: Q.roof, recess: 0.25 });
  if (!g.far) eye(g, k, Q, 0, ENT_TOP + 0.45, zf - 0.2, 1.9);
  // the bronze doors (a copy of Ghiberti's Gates of Paradise): ten panels in two leaves, gilded frames
  if (!g.far) {
    g.push().at(0, FLOOR, NORTH);
    g.mat(Q.stone);
    g.box({ w: 6.8, h: 10.4, d: 0.3, open: 'k' });
    g.mat(Q.doors).flood(1);
    g.box({ w: 4.8, h: 8.6, d: 0.12, z: 0.2, open: 'k' });
    if (g.near) {
      g.mat(Q.gold).flood(0.8);
      for (let c = 0; c < 2; c++) {
        for (let r = 0; r < 5; r++) {
          const x = (c - 0.5) * 2.3, y = 0.6 + r * 1.55;
          g.box({ w: 1.95, h: 0.06, d: 0.06, x, y, z: 0.3 });
          g.box({ w: 1.95, h: 0.06, d: 0.06, x, y: y + 1.35, z: 0.3 });
          g.box({ w: 0.06, h: 1.35, d: 0.06, x: x - 0.95, y, z: 0.3 });
          g.box({ w: 0.06, h: 1.35, d: 0.06, x: x + 0.95, y, z: 0.3 });
        }
      }
      g.mat(Q.statue);
      for (let c = 0; c < 2; c++) for (let r = 0; r < 5; r++) g.relief({ w: 1.8, h: 1.25, x: (c - 0.5) * 2.3, y: 0.65 + r * 1.55, z: 0.26, figures: 3, seed: 31 + c * 5 + r, frame: 0 });
    }
    // two more bronze saints in niches either side of the doors
    g.mat(Q.stone).flood(0.8);
    for (const s of [-1, 1]) {
      const x = s * 4.5;
      if (g.near) g.niche({ w: 1.7, h: 5.0, depth: 0.7, x, y: 1.8, z: 0.0 });
      g.mat(Q.statue).flood(1.1);
      g.push().at(x, 1.8, -0.3);
      g.figure({ h: 3.6, pose: s < 0 ? 'blessing' : 'contrapposto', robe: 'long', cloak: s > 0, holdL: s < 0 ? 'cross' : 'staff' });
      g.pop();
      g.mat(Q.stone).flood(0.8);
    }
    g.pop();
  }
  return ped;
}

/** The radiant eye of Providence in a triangle, gilded, centred on `x` with its foot at `y`, plane `z`. */
function eye(g, k, Q, x, y, z, s) {
  g.push().at(x, y, z).mat(Q.gold).flood(1.2);
  const t = [[-s * 0.55, 0], [s * 0.55, 0], [0, s * 0.95]];
  g.extrude({ pts: t, z0: 0, z1: 0.12 });
  g.mat(k.mat(k.KIND.gold, '#B8922E'));
  g.ball({ rx: s * 0.17, ry: s * 0.1, rz: 0.04, y: s * 0.34, z: 0.14 });
  // rays
  g.mat(Q.gold);
  const n = g.near ? 16 : 8;
  for (let i = 0; i < n; i++) {
    const a = -80 + (160 * i) / (n - 1);
    const L = s * (i % 2 ? 0.75 : 1.05);
    g.push().at(0, s * 0.34, 0.02).rotZ(-a);
    g.box({ w: s * 0.05, h: L, d: 0.05, y: s * 0.55 });
    g.pop();
  }
  g.pop();
}

/** A gate pavilion at the end of a wing: `side` −1 east (by the canal), +1 west. */
function pavilion(g, k, Q, side, relief) {
  const s = side;
  const xa = s * PAV.x0, xb = s * PAV.x1; // garden face, outer face
  const xm = (xa + xb) / 2;
  const pw = PAV.passW, z0 = PAV.z0, z1 = PAV.z1;
  const xl = Math.min(xa, xb), xr = Math.max(xa, xb);
  const pl = xm - pw / 2, pr = xm + pw / 2;
  const top = ENT_TOP, atticTop = top + PAV.attic;
  g.mat(Q.blocks).flood(0.9);
  // two piers either side of the passage, the block over it
  for (const [a, b] of [[xl, pl], [pr, xr]]) g.box({ w: b - a, h: COL_TOP, d: z1 - z0, x: (a + b) / 2, z: (z0 + z1) / 2, open: 'b' });
  const springY = PAV.passH - pw / 2;
  g.mat(Q.stone);
  g.box({ w: pw, h: COL_TOP - PAV.passH, d: z1 - z0, x: xm, y: PAV.passH, z: (z0 + z1) / 2 });
  // the arch heads front and back
  for (const [zz, rot] of [[z1, 0], [z0, 180]]) {
    g.push().at(xm, 0, zz).rotY(rot);
    g.extrude({ pts: archSpandrel(pw, springY, PAV.passH, g.seg(14, 7, 3)), z0: -0.01, z1: 0.0 });
    if (!g.far) {
      g.arch({ w: pw, rise: pw / 2, thick: 0.55, depth: 0.25, y: springY, z: 0.25, faces: 'fs' });
      g.box({ w: 0.9, h: 1.1, d: 0.35, y: PAV.passH - 0.35, z: 0.1 }); // keystone
      // imposts
      for (const sx of [-1, 1]) g.box({ w: 0.9, h: 0.4, d: 0.3, x: sx * (pw / 2 + 0.1), y: springY - 0.4, z: 0.1 });
    }
    g.pop();
  }
  // the barrel vault of the passage, coffered
  if (!g.far) {
    g.mat(Q.ceiling).flood(0.5);
    g.vault({ w: pw, rise: pw / 2, x: xm, y: springY, z0: z1, z1: z0 });
    g.mat(Q.blocks).flood(0.5);
    g.quad([pl, 0, z1], [pl, 0, z0], [pl, springY, z0], [pl, springY, z1]);
    g.quad([pr, 0, z0], [pr, 0, z1], [pr, springY, z1], [pr, springY, z0]);
  }
  // pilasters on every face, a framed niche with a tablet on the two faces without the arch
  g.mat(Q.stone).flood(0.9);
  const fw = xr - xl;
  const ring = [[xl, z1], [xr, z1], [xr, z0], [xl, z0]];
  if (!g.far) {
    k.eachSegment(kitOrder(ring), true, (a, len, deg) => {
      const arched = Math.abs(len - fw) < 0.01; // the Nevsky and the colonnade faces carry the arch
      g.push().at(a[0], 0, a[1]).rotY(deg);
      const xs = arched ? [0.9, len - 0.9, len / 2 - pw / 2 - 1.25, len / 2 + pw / 2 + 1.25] : [0.9, len - 0.9, len / 2 - 3.6, len / 2 + 3.6];
      for (const px of xs) g.pilaster({ order: 'corinthian', x: px, y: 0, h: COL_TOP, w: COL_D, proj: 0.3, capMat: Q.capital });
      if (!arched) {
        // a frontispiece with a tall niche and an urn, and a tablet above it
        const foot = nicheFront(g, k, { x: len / 2, sw: 4.6, sh: COL_TOP - 0.2, proj: 0.6, nw: 2.4, nh: 6.4, ny: 2.6, depth: 0.9 });
        if (g.near) {
          g.push().at(foot[0], foot[1], foot[2]);
          g.vase({ h: 1.9, type: 'urn' });
          g.pop();
        }
        g.box({ w: 3.6, h: 1.8, d: 0.12, x: len / 2, y: 10.6, z: 0.6 });
      }
      g.pop();
    });
  }
  if (g.far) g.box({ w: fw, h: atticTop - COL_TOP, d: z1 - z0, x: xm, y: COL_TOP, z: (z0 + z1) / 2 });
  else {
    g.entablature({ order: 'corinthian', path: kitOrder(ring), closed: true, y: COL_TOP, h: ENT_H, proj: 0.75, dentils: true, modillions: g.near });
    g.box({ w: fw - 0.3, h: 0.01, d: z1 - z0 - 0.3, x: xm, y: COL_TOP, z: (z0 + z1) / 2, open: 'b' });
    g.mat(Q.blocks);
    g.box({ w: fw - 0.2, h: atticTop - top, d: z1 - z0 - 0.2, x: xm, y: top, z: (z0 + z1) / 2 });
    g.mat(Q.stone);
    g.sweep({ path: kitOrder(ring.map(([x, z]) => [xm + (x - xm) * (fw - 0.2) / fw, (z0 + z1) / 2 + (z - (z0 + z1) / 2) * (z1 - z0 - 0.2) / (z1 - z0)])), closed: true, y: atticTop - 0.6, profile: [[0, 0], [0.12, 0.15], [0.3, 0.42], [0.32, 0.6], [0, 0.6]] });
  }
  // the roof
  g.mat(Q.roof).flood(0);
  g.box({ w: fw - 0.6, h: 0.3, d: z1 - z0 - 0.6, x: xm, y: atticTop - 0.1, z: (z0 + z1) / 2, open: 'b' });
  // the relief on the attic, facing Nevsky, and the same on the colonnade side
  if (!g.far) {
    g.mat(Q.stone).flood(1.0);
    for (const [zz, rot, seed] of [[z1 - 0.1, 0, relief.seed], [z0 + 0.1, 180, relief.seed + 7]]) {
      g.push().at(xm, 0, zz).rotY(rot);
      frieze(g, k, { w: fw - 2.2, h: PAV.attic - 0.9, y: top + 0.45, z: 0.05, n: 12, seed, ground: Q.reliefGround, fig: Q.reliefFig, depth: 0.35 });
      g.pop();
    }
  }
}

/** Front-view polygon of the wall over an arch: from the springing line up to `top`, with the round head cut out. */
function archSpandrel(w, spring, top, n) {
  const pts = [[w / 2, spring], [w / 2, top], [-w / 2, top], [-w / 2, spring]];
  for (let i = n; i >= 0; i--) {
    const a = Math.PI - (Math.PI * i) / n;
    pts.push([(-w / 2) * Math.cos(Math.PI - a), spring + (w / 2) * Math.sin(a)]);
  }
  return pts;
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

function ringOfBody(n) {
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

function body(g, k, Q) {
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
      { h: 6.6, mat: Q.blocks, window: { w: 2.0, h: 3.6, sill: 1.4, surround: 'architrave', pediment: 'cornice', lit: 0.5, bars: [2, 4] } },
      { h: 6.4, mat: Q.stone, window: { w: 1.9, h: 2.9, sill: 1.2, surround: 'band', lit: 0.4, bars: [2, 3] }, belt: { h: ENT_H, proj: 0.75, entablature: true, dentils: true } },
    ],
    trimMat: Q.stone,
    order: { order: 'corinthian', from: 0, to: 1, type: 'pilaster', d: COL_D, capMat: Q.capital },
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
function roofs(g, k, Q) {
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

/** The crossing: podium, drum, dome, lantern, cross. */
function dome(g, k, Q) {
  // round podium over the crossing (the OSM part of radius 17 from 22 to 30.5)
  g.mat(Q.blocks).flood(0.6);
  g.cyl({ r: 15.6, h: 26 - CORNICE_TOP, y: CORNICE_TOP, segments: g.seg(48, 24, 10) });
  if (!g.far) {
    g.mat(Q.stone);
    g.lathe({ profile: [[15.6, 25.6], [15.8, 25.75], [16.0, 26.0], [15.0, 26.0]], segments: g.seg(48, 24, 10) });
  }
  g.mat(Q.roof).flood(0);
  g.lathe({ profile: [[15.4, 26.0], [12.4, 28.6], [10.6, 30.5]], segments: g.seg(48, 24, 10) });
  // the drum: 16 tall windows between Corinthian pilasters
  g.mat(Q.stone).flood(1);
  const dr = g.drum({
    r: 9.6, h: 17.0, n: 16, y: 30.5, mat: Q.blocks, trimMat: Q.stone,
    window: { w: 1.5, h: 5.6, sill: 5.4, head: 'round', surround: 'band', lit: 0.25, bars: [2, 4] },
    pilasters: { order: 'corinthian', w: 0.85 },
    cornice: { h: 1.4, proj: 0.7, entablature: true, dentils: true },
    base: { h: 1.2, proj: 0.25 },
  });
  // attic ring under the dome
  g.mat(Q.blocks).flood(0.7);
  g.cyl({ r: 9.3, h: 50.5 - dr.top, y: dr.top, segments: g.seg(48, 24, 10) });
  if (!g.far) {
    g.mat(Q.stone);
    g.lathe({ profile: [[9.3, 50.1], [9.5, 50.25], [9.55, 50.5], [9.0, 50.5]], segments: g.seg(48, 24, 10) });
  }
  // the ribbed dome, green-grey painted metal, raised a little above a hemisphere
  g.mat(Q.dome).flood(0.9);
  const d = g.dome({ type: 'hemisphere', r: 9.0, h: 10.0, y: 50.5, top: 1.3, ribs: g.near ? 32 : 0, ribMat: Q.rib });
  // the lantern: a little round drum with windows, a gilded cupola, ball and cross
  g.mat(Q.stone).flood(1);
  g.push().at(0, d.top - 0.15, 0);
  g.cyl({ r: 1.45, h: 2.3, segments: g.seg(16, 10, 6) });
  if (!g.far) for (let i = 0; i < 8; i++) {
    g.push().rotY(i * 45 + 22.5);
    g.window({ w: 0.45, h: 1.2, head: 'round', x: 0, y: 0.5, z: 1.45, reveal: 0.12, bars: [1, 2], lit: 0.6 });
    g.pop();
  }
  g.mat(Q.gold).flood(1.6);
  g.lathe({ profile: [[1.55, 2.3], [1.6, 2.45], [1.5, 2.6]], segments: g.seg(16, 10, 6) });
  const cu = g.dome({ type: 'onion', r: 1.45, h: 3.0, y: 2.6, bulge: 1.25 });
  g.ball({ r: 0.42, y: cu.top + 0.3 });
  const crossH = 71.5 - (d.top - 0.15 + cu.top + 0.7);
  g.push().at(0, cu.top + 0.7, 0);
  g.cross({ h: crossH, type: 'latin', ball: 0 });
  g.pop();
  g.pop();
}

/** South and west porticos: six columns, steps, pediment with the gilded eye. */
function sidePorticos(g, k, Q) {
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
      mat: Q.column, capMat: Q.capital, steps: 8, stepRise: FLOOR / 8, stepRun: 0.34, entablature: { h: ENT_H, dentils: true, modillions: g.near },
      pediment: { rise: 3.3, recess: 0.25 }, roofMat: Q.roof, pilasters: true,
    });
    if (!g.far && p.front !== undefined) eye(g, k, Q, rot === 90 ? -AXIS_Z : 0, ENT_TOP + 0.45, p.front + 0.5, 1.9);
    g.pop();
  }
}

/* ---------------------------------------------------------------------------------------- generals */

function generals(g, k, Q) {
  if (g.far) return;
  const list = [
    // Kutuzov, east end; Barclay de Tolly, west end (positions from OSM, dossier §3.7)
    { x: -49.2, z: 103.6, pose: 'forward', text: 'КНЯЗЮ\nКУТУЗОВУ\nСМОЛЕНСКОМУ' },
    { x: 50.2, z: 104.6, pose: 'still', text: 'БАРКЛАЮ\nДЕ ТОЛЛИ' },
  ];
  for (const o of list) {
    g.push().at(o.x, 0, o.z);
    g.mat(Q.graniteRed).flood(0.9);
    const p = pedestal(g, k, { w: 2.5, d: 2.5, h: 4.4, steps: 2, mat: Q.graniteRed, text: { text: o.text, h: 0.2, mat: Q.letters, at: 0.5 } });
    g.mat(Q.statue).flood(1.4);
    g.push().at(0, p.top, 0);
    g.box({ w: 1.6, h: 0.18, d: 1.6 });
    g.push().at(0, 0.18, 0);
    general(g, k, { h: 3.9, pose: o.pose });
    g.pop();
    g.pop();
    g.pop();
  }
}

/* ------------------------------------------------------------------------------------------- build */

export function build(k, env) {
  const g = k.geo(env);
  const Q = materials(k);
  const colPart = g.far
    ? null
    : g.part((p) => {
        p.mat(Q.column).flood(1.1);
        p.column({ order: 'corinthian', h: COL_H, d: COL_D, fluted: true, mat: Q.column, capMat: Q.capital, baseMat: Q.column });
      });

  // the colonnade
  const saints = [
    { pose: 'blessing', robe: 'long', cloak: true, holdL: 'cross' }, // St Vladimir
    { pose: 'contrapposto', robe: 'short', cloak: true, helmet: true, holdR: 'sword', holdL: 'shield' }, // St Alexander Nevsky
  ];
  for (const side of [-1, 1]) {
    wingFloor(g, k, Q, side);
    g.mat(Q.column).flood(1.1);
    if (g.far) {
      // a band in the average colour of columns and the shade between them
      g.mat(Q.farCols);
      const [ga, gb] = side < 0 ? [wingAngle(side, A0 - 1), wingAngle(side, A1 + 1)] : [wingAngle(side, A1 + 1), wingAngle(side, A0 - 1)];
      g.prism({ pts: bandPoly(C, ROWS[0], ROWS[3], ga, gb, 5), y0: FLOOR, y1: COL_TOP, top: false, bottom: false });
    } else wingColumns(g, k, Q, side, colPart);
    wingTop(g, k, Q, side);
    wingPylon(g, k, Q, side, saints[side < 0 ? 0 : 1]);
    pavilion(g, k, Q, side, { seed: side < 0 ? 17 : 41 });
  }
  northPortico(g, k, Q, colPart);

  // the cathedral
  body(g, k, Q);
  roofs(g, k, Q);
  sidePorticos(g, k, Q);
  dome(g, k, Q);
  generals(g, k, Q);
  return g;
}

/* --------------------------------------------------------------------------------------- collision */

export function collision(c) {
  // the body: solid to the attic
  const ring = ringOfBody(8);
  c.ring(ring, 0, CORNICE_TOP + 3.5);
  c.floor(ring, CORNICE_TOP);
  // the colonnade: floor, steps on the garden side (as a ramp), a plinth outside, the columns, the roof
  for (const side of [-1, 1]) {
    const lo = wingAngle(side, B0), hi = wingAngle(side, B1);
    const [ga, gb] = side < 0 ? [lo, hi] : [hi, lo];
    c.floor(bandPoly(C, R_IN - 0.6, R_OUT + 0.6, ga, gb, 24), FLOOR);
    const n = 12;
    for (let i = 0; i < n; i++) {
      const a0 = ga + ((gb - ga) * i) / n, a1 = ga + ((gb - ga) * (i + 1)) / n;
      const p = onArc(C, R_IN - 0.6, a0), q = onArc(C, R_IN - 0.6, a1);
      const p2 = onArc(C, R_IN - 0.6 - 2.72, a0), q2 = onArc(C, R_IN - 0.6 - 2.72, a1);
      c.ramp([p2[0], 0, p2[1]], [q2[0], 0, q2[1]], [q[0], FLOOR, q[1]], [p[0], FLOOR, p[1]]);
      // the plinth outside
      const o0 = onArc(C, R_OUT + 0.6, a0), o1 = onArc(C, R_OUT + 0.6, a1);
      if (side < 0) c.wall(o1, o0, 0, FLOOR);
      else c.wall(o0, o1, 0, FLOOR);
    }
    for (let i = 0; i < NLINE; i++) {
      const a = wingAngle(side, A0 + ((A1 - A0) * i) / (NLINE - 1));
      for (const r of ROWS) {
        const [x, z] = onArc(C, r, a);
        c.cylinder({ x, z, r: COL_D / 2 + 0.05, n: 8, y0: FLOOR, y1: COL_TOP });
      }
    }
    // the pylon by the portico
    const pp = bandPoly(C, R_IN, R_OUT, wingAngle(side, B0), wingAngle(side, A0 - 3.2), 3);
    c.ring(pp, FLOOR, ENT_TOP);
    c.floor(bandPoly(C, R_IN, R_OUT, ga, gb, 24), ENT_TOP + 0.1);
    // the pavilion: two piers and the block over the passage
    const xa = side * PAV.x0, xb = side * PAV.x1, xm = (xa + xb) / 2;
    const xl = Math.min(xa, xb), xr = Math.max(xa, xb), pl = xm - PAV.passW / 2, pr = xm + PAV.passW / 2;
    for (const [a, b] of [[xl, pl], [pr, xr]]) c.box({ x: (a + b) / 2, z: (PAV.z0 + PAV.z1) / 2, w: b - a, d: PAV.z1 - PAV.z0, y0: 0, y1: ENT_TOP + PAV.attic });
    c.box({ x: xm, z: (PAV.z0 + PAV.z1) / 2, w: PAV.passW, d: PAV.z1 - PAV.z0, y0: PAV.passH - 0.4, y1: ENT_TOP + PAV.attic });
  }
  // the north portico: floor, front steps, columns
  const x0 = PX[0] - 1.35 - 0.6, x1 = PX[5] + 1.35 + 0.6, zf = PZ[0] + 0.85 + 0.6;
  c.floor([[x0, NORTH], [x1, NORTH], [x1, zf], [x0, zf]], FLOOR);
  c.steps({ x: 0, z: zf + 1.36, w: x1 - x0, d: 2.72, n: 8, rise: FLOOR / 8, run: 0.34, deg: 0, y: 0 });
  for (const z of PZ) for (const x of PX) c.cylinder({ x, z, r: COL_D / 2 + 0.05, n: 8, y0: FLOOR, y1: COL_TOP });
  // generals' pedestals
  for (const [x, z] of [[-49.2, 103.6], [50.2, 104.6]]) c.box({ x, z, w: 3.5, d: 3.5, y0: 0, y1: 8.4 });
}
