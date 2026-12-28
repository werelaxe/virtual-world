/**
 * One wing of the colonnade of the Kazan Cathedral with the passage at its end, in the frame of the cathedral
 * (`parts.js`). Everything here is written for the west wing (x > 0); `parts.js` draws the east one in a mirrored
 * frame, and the collision takes `side`.
 *
 * The plan of the end, [S: the outline of OSM relation 11763697; photographs: the attic of the east passage from
 * Nevsky (Shakko, Commons), the canal side (Commons), PastVu views along the colonnade]: the arc does not stop
 * before a separate pavilion. Its garden face runs on to 90° and then straight north; from 67° the roof widens into
 * a straight piece 14.2 m wide that ends at the square with two piers and a tall square-headed opening under an
 * attic with a long relief. The road passes at ground level through that piece, beside the last columns of the arc,
 * which stand on the cut edge of the floor; towards the canal (the street, for the west wing) a straight row of
 * columns stands between two piers. Where each column of the last 25° stands is an estimate [E].
 */
import { onArc, arcPts, bandPoly, kitOrder, frieze, DEG } from '../../../../world/landmark/ext/nevsky/common.js';
import { C, ROWS, R_IN, R_OUT, A0, B0, FLOOR, COL_H, COL_D, COL_TOP, ENT_H, ENT_TOP, END } from './parts.js';

const BAL_H = 1.1;
/** The angle of the west wing (degrees from +z towards +x round C) of a line `a` degrees off the axis. */
const W = (a) => 180 - a;
/** Where the floor of the arc ends and the road begins: degrees off the axis. */
const SPLIT = 66;
const STEP_END = 90;

/** x of the faces of the road: the inner faces of the piers. */
export const roadX = () => [END.x0 + END.pier, END.x1 - END.pier];

/** The eaves of a wing from the portico round the end and back, west form, in the order of the kit. */
export function wingRing(n) {
  const aS = Math.acos((C[1] - END.z0) / R_OUT) / DEG;
  const inner = arcPts(C, R_IN, W(B0), W(90), n);
  const outer = arcPts(C, R_OUT, W(aS), W(B0), Math.max(2, Math.round(n * 0.7)));
  return [...inner, [END.x0, END.z1], [END.x1, END.z1], [END.x1, END.z0], ...outer];
}

/**
 * Every column of a wing, west form: `[x, z, angle, row]`. Lines every 5° from 24° to 64° carry four rows; beyond,
 * where the road passes, only the two garden rows go on to the pier (the second one drawn back to the edge of the
 * floor), with one more of the third row at 69°; a straight row of five stands on the far side of the road.
 */
export function wingColumnList() {
  const out = [], edge = roadX()[0] - COL_D / 2 - 0.03;
  for (let a = A0; a <= 89.5; a += 5) {
    for (let j = 0; j < ROWS.length; j++) {
      if (a > 64.5 && (j === 3 || (j === 2 && a > 69.5))) continue;
      const [x, z] = onArc(C, ROWS[j], W(a));
      out.push([a > 64.5 ? Math.min(x, edge) : x, z, W(a), j]);
    }
  }
  const [, xe] = roadX(), zs = END.z0 + END.pier, zn = END.z1 - END.pier, n = 5;
  for (let i = 1; i <= n; i++) out.push([(xe + END.x1) / 2, zs + ((zn - zs) * i) / (n + 1), 90, 3]);
  return out;
}

/** The three piers of the end: `[x, z]` of their middles (north-west, north-east, south-east). */
export function wingPiers() {
  const h = END.pier / 2;
  return [[END.x0 + h, END.z1 - h], [END.x1 - h, END.z1 - h], [END.x1 - h, END.z0 + h]];
}

/** The floor of the arc as far as the road, and the strip that goes on between the garden and the road. */
function floorPolys(n) {
  const r0 = R_IN - 0.6, r1 = R_OUT + 0.6, [xw] = roadX();
  const band = bandPoly(C, r0, r1, W(SPLIT), W(B0), n);
  // the radial line of the split meets the edge of the road
  const rs = xw / Math.sin(SPLIT * DEG), zs = C[1] - rs * Math.cos(SPLIT * DEG);
  const strip = [...arcPts(C, r0, W(SPLIT), W(90), Math.max(2, Math.round(n / 3))), [r0, END.z1 - END.pier], [xw, END.z1 - END.pier], [xw, zs]];
  return { band, strip };
}

/** The stylobate: the floor, the eight steps to the garden, the plinth under the row beyond the road. */
export function wingFloor(g, k, Q) {
  const n = g.seg(30, 14, 6), { band, strip } = floorPolys(n);
  g.mat(Q.low).flood(0.7);
  g.prism({ pts: band, y0: 0, y1: FLOOR, bottom: false });
  g.prism({ pts: strip, y0: 0, y1: FLOOR, bottom: false });
  const [, xe] = roadX();
  g.box({ w: END.x1 - xe + 0.3, h: FLOOR, d: END.z1 - END.z0 - 2 * END.pier, x: (xe + END.x1) / 2, z: (END.z0 + END.z1) / 2, open: 'b' });
  if (g.far) return;
  // steps down to the garden: eight risers of 0.1875 m, 0.34 m deep, grey granite
  g.mat(Q.granite);
  const steps = 8;
  for (let i = 0; i < steps; i++) {
    const r1 = R_IN - 0.6 - i * 0.34, r0 = r1 - 0.34;
    g.prism({ pts: bandPoly(C, r0, r1 + 0.02, W(STEP_END), W(B0), n), y0: 0, y1: FLOOR - (i + 1) * (FLOOR / steps), bottom: false });
  }
}

/** The columns, stamped from one part (`inner`: a lighter one for the rows seen between the others); far: plain shafts. */
export function wingColumns(g, k, Q, colPart, innerPart) {
  for (const [x, z, a, j] of wingColumnList()) {
    const part = (j === 1 || j === 2) && innerPart ? innerPart : colPart;
    if (part) g.put(part, x, FLOOR, z, a);
    else {
      g.push().at(x, FLOOR, z).rotY(a);
      g.box({ w: COL_D * 0.9, h: COL_H, d: COL_D * 0.9, open: 'tb' });
      g.pop();
    }
  }
}

/** A pier of the end: a square block on a granite foot, two fluted pilasters on each face, a carved square between their capitals. */
function pier(g, k, Q, x, z) {
  const P = END.pier;
  g.push().at(x, 0, z);
  g.mat(Q.low).flood(0.7);
  g.box({ w: P + 0.3, h: FLOOR, d: P + 0.3, open: 'b' });
  g.mat(Q.blocks).flood(0.9);
  g.box({ w: P, h: COL_TOP - FLOOR, d: P, y: FLOOR, open: 'tb' });
  if (!g.far) {
    for (let i = 0; i < 4; i++) {
      g.push().rotY(i * 90);
      for (const sx of [-1, 1]) g.pilaster({ order: 'corinthian', x: sx * (P / 2 - 0.72), y: FLOOR, z: P / 2, h: COL_H, w: COL_D * 0.92, proj: 0.26, fluted: true, mat: Q.column, capMat: Q.capital, baseMat: Q.iron });
      if (g.near) {
        // the square of ornament between the capitals: a sunk field, a rosette in a wreath
        g.mat(Q.hollow);
        g.box({ w: 1.0, h: 1.0, d: 0.03, y: COL_TOP - 1.55, z: P / 2 });
        g.mat(Q.capital);
        g.push().at(0, COL_TOP - 1.05, P / 2 + 0.03).rotX(90);
        g.lathe({ profile: [[0.42, 0], [0.4, 0.05], [0.3, 0.02], [0.2, 0.06], [0.08, 0.09], [0, 0.09]], segments: 16, lobes: 8, lobeDepth: 0.14 });
        g.pop();
      }
      g.pop();
    }
  }
  g.pop();
}

/**
 * Everything over the columns: the entablature round the whole wing, the beams, the coffered ceiling, the roof,
 * the balustrades, and at the end the piers and the attic with its relief (`relief(g, w, h)` draws it on the plane
 * z = 0 with its foot on y = 0 and says whether it did).
 */
export function wingTop(g, k, Q, relief) {
  const n = g.seg(40, 18, 7), ring = wingRing(n);
  const [xw] = roadX();
  g.mat(Q.stone).flood(0.9);
  if (g.far) g.prism({ pts: ring, y0: COL_TOP, y1: ENT_TOP + 0.4 });
  else {
    g.entablature({ order: 'corinthian', path: ring, y: COL_TOP, h: ENT_H, proj: 0.75, depth: 2.2, dentils: true, modillions: g.near, mat: Q.stone });
    // architrave beams over the middle rows, and over the edge of the road
    const ah = ENT_H * 0.3;
    g.ao(0.75);
    g.prism({ pts: bandPoly(C, ROWS[1] - 0.55, ROWS[1] + 0.55, W(74), W(B0), n), y0: COL_TOP, y1: COL_TOP + ah, top: false });
    g.prism({ pts: bandPoly(C, ROWS[2] - 0.55, ROWS[2] + 0.55, W(SPLIT + 3.5), W(B0), n), y0: COL_TOP, y1: COL_TOP + ah, top: false });
    g.box({ w: 1.1, h: ah, d: END.z1 - END.pier - 59, x: xw - 0.78, y: COL_TOP, z: (END.z1 - END.pier + 59) / 2, open: 't' });
    // the flat coffered ceiling, dark with soot in its hollows, and the roof
    g.mat(Q.ceiling).flood(0.6).ao(0.62);
    g.prism({ pts: ring, y0: COL_TOP + ah, y1: ENT_TOP - 0.05, top: false, sides: false });
    g.ao(1);
  }
  g.mat(Q.flatRoof).flood(0);
  g.prism({ pts: ring, y0: ENT_TOP - 0.05, y1: ENT_TOP + 0.12, bottom: false, sides: false });
  // the attic over the end: a base course, the block with the relief in a sunk frame, a plain cornice
  const aw = END.x1 - END.x0 - 1.3, ax = (END.x0 + END.x1) / 2, az1 = END.z1 - 0.65, az = az1 - END.atticD / 2;
  const base = 0.7, top = ENT_TOP + END.attic;
  g.mat(Q.stone).flood(0.8);
  g.box({ w: aw + 0.3, h: base, d: END.atticD + 0.3, x: ax, y: ENT_TOP + 0.1, z: az, open: 'b' });
  g.mat(Q.blocks);
  g.box({ w: aw, h: top - ENT_TOP - base, d: END.atticD, x: ax, y: ENT_TOP + base, z: az, open: 'b' });
  if (!g.far) {
    g.mat(Q.stone);
    const r = [[ax - aw / 2, az1], [ax + aw / 2, az1], [ax + aw / 2, az1 - END.atticD], [ax - aw / 2, az1 - END.atticD]];
    g.sweep({ path: kitOrder(r), closed: true, y: top - 0.42, profile: [[0, 0], [0.1, 0.08], [0.22, 0.2], [0.26, 0.42], [0, 0.42]] });
    // the relief, 11.7 x 1.5 m [S: measured on the photograph against the pilasters], facing the square
    const rw = 11.7, rh = 1.5, ry = ENT_TOP + base + (top - ENT_TOP - base - 0.42 - rh) / 2;
    g.push().at(ax, ry, az1);
    g.mat(Q.stone).flood(1);
    for (const [bw, bh, bx, by] of [[rw + 0.5, 0.2, 0, -0.2], [rw + 0.5, 0.2, 0, rh], [0.25, rh, -rw / 2 - 0.125, 0], [0.25, rh, rw / 2 + 0.125, 0]]) g.box({ w: bw, h: bh, d: 0.12, x: bx, y: by, z: 0.06 });
    if (!relief || !relief(g, rw, rh)) frieze(g, k, { w: rw, h: rh, x: 0, y: 0, z: 0.03, n: 15, seed: 41, frame: 0.02, ground: Q.reliefGround, fig: Q.reliefFig, depth: 0.32 });
    g.pop();
    // the same frame on the back and a plain sunk field
    g.push().at(ax, ry, az1 - END.atticD).rotY(180);
    g.mat(Q.reliefGround);
    g.box({ w: rw, h: rh, d: 0.04, z: 0.02 });
    g.pop();
  }
  g.mat(Q.flatRoof).flood(0);
  g.box({ w: aw - 0.5, h: 0.12, d: END.atticD - 0.5, x: ax, y: top - 0.02, z: az, open: 'b' });
  // the piers
  for (const [x, z] of wingPiers()) pier(g, k, Q, x, z);
  if (g.far) return;
  // balustrades along both edges, up to the attic
  g.mat(Q.stone).flood(0.8);
  const aS = Math.acos((C[1] - END.z0) / R_OUT) / DEG;
  g.balustrade({ path: arcPts(C, R_IN + 0.35, W(B0), W(84), n), y: ENT_TOP, h: BAL_H, pedestals: 3.9, thick: 0.34 });
  g.balustrade({ path: [[END.x1 - 0.35, az1 - END.atticD - 0.5], [END.x1 - 0.35, END.z0 + 0.35], ...arcPts(C, R_OUT - 0.35, W(aS - 0.6), W(B0), Math.round(n * 0.7))], y: ENT_TOP, h: BAL_H, pedestals: 4.6, thick: 0.34 });
}

/** The far level of the columns: bands in the average colour of the shafts and the shade between them. */
export function wingFarColumns(g, k, Q) {
  g.mat(Q.farCols);
  g.prism({ pts: bandPoly(C, ROWS[0], ROWS[3], W(64.8), W(A0 - 1), 5), y0: FLOOR, y1: COL_TOP, top: false, bottom: false });
  g.prism({ pts: bandPoly(C, ROWS[0], ROWS[1], W(89), W(64.8), 3), y0: FLOOR, y1: COL_TOP, top: false, bottom: false });
  const [, xe] = roadX();
  g.box({ w: COL_D * 0.9, h: COL_H, d: END.z1 - END.z0 - 2 * END.pier, x: (xe + END.x1) / 2, y: FLOOR, z: (END.z0 + END.z1) / 2, open: 'tb' });
}

/** Collision of one wing (`side` −1 east, +1 west): floors, the garden steps as a ramp, walls of the floor, columns, piers, roof. */
export function collideWingEnd(c, side) {
  const m = (p) => [side * p[0], p[1]], poly = (pts) => (side < 0 ? pts.map(m).reverse() : pts);
  const wall = (a, b, y0, y1) => (side < 0 ? c.wall(m(b), m(a), y0, y1) : c.wall(a, b, y0, y1));
  const { band, strip } = floorPolys(24);
  c.floor(poly(band), FLOOR);
  c.floor(poly(strip), FLOOR);
  const [xw, xe] = roadX();
  // the garden steps
  const n = 16, r = R_IN - 0.6;
  for (let i = 0; i < n; i++) {
    const a0 = W(STEP_END) + ((W(B0) - W(STEP_END)) * i) / n, a1 = W(STEP_END) + ((W(B0) - W(STEP_END)) * (i + 1)) / n;
    const p = m(onArc(C, r, a0)), q = m(onArc(C, r, a1)), p2 = m(onArc(C, r - 2.72, a0)), q2 = m(onArc(C, r - 2.72, a1));
    if (side < 0) c.ramp([q2[0], 0, q2[1]], [p2[0], 0, p2[1]], [p[0], FLOOR, p[1]], [q[0], FLOOR, q[1]]);
    else c.ramp([p2[0], 0, p2[1]], [q2[0], 0, q2[1]], [q[0], FLOOR, q[1]], [p[0], FLOOR, p[1]]);
  }
  // the plinth outside the arc, the cut edges of the floor along the road
  const no = 10;
  for (let i = 0; i < no; i++) {
    const a0 = W(SPLIT) + ((W(B0) - W(SPLIT)) * i) / no, a1 = W(SPLIT) + ((W(B0) - W(SPLIT)) * (i + 1)) / no;
    wall(onArc(C, R_OUT + 0.6, a0), onArc(C, R_OUT + 0.6, a1), 0, FLOOR);
  }
  const rs = xw / Math.sin(SPLIT * DEG), zs = C[1] - rs * Math.cos(SPLIT * DEG);
  wall([xw, END.z1 - END.pier], [xw, zs], 0, FLOOR);
  wall([xw, zs], onArc(C, R_OUT + 0.6, W(SPLIT)), 0, FLOOR);
  wall([r, END.z1 - END.pier], onArc(C, r, W(90)), 0, FLOOR);
  c.box({ x: side * (xe + END.x1) / 2, z: (END.z0 + END.z1) / 2, w: END.x1 - xe + 0.3, d: END.z1 - END.z0 - 2 * END.pier, y0: 0, y1: FLOOR });
  for (const [x, z] of wingColumnList()) c.cylinder({ x: side * x, z, r: COL_D / 2 + 0.05, n: 8, y0: FLOOR, y1: COL_TOP });
  for (const [x, z] of wingPiers()) c.box({ x: side * x, z, w: END.pier + 0.3, d: END.pier + 0.3, y0: 0, y1: COL_TOP });
  // the roof and the attic
  c.floor(poly(wingRing(24)), ENT_TOP + 0.1);
  c.box({ x: side * (END.x0 + END.x1) / 2, z: END.z1 - 0.65 - END.atticD / 2, w: END.x1 - END.x0 - 1.3, d: END.atticD, y0: ENT_TOP, y1: ENT_TOP + END.attic });
}
