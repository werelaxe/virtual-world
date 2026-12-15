/**
 * The Mariinsky Theatre, Alberto Cavos 1859–1860, front by Viktor Schröter 1883–1896 (docs/style/landmarks.md
 * §3.19): the opera house on Teatralnaya Square, pale green `#A6C8AC` with white trim and grey roofs.
 *
 * Built on the real outline (OSM -1690283, 147 × 83 m along the Kryukov Canal):
 * - the front block on the square, four storeys and a little taller than the rest: rusticated ground floor,
 *   two tiers of round-headed windows between Corinthian pilasters, a low attic floor, entablature and parapet;
 * - in front of it the porch: a five-arch carriage arcade between solid end piers, an upper storey with five
 *   arched windows over the arches and a balustraded terrace on top; quarter-round wings at its sides;
 * - behind the front the auditorium as a low sixteen-sided drum with round windows under a shallow ribbed dome,
 *   a small lantern and the gilded lyre on top (≈ 32 m to the dome, the lyre above);
 * - the stage house, a plain box ≈ 34 m high behind the dome;
 * - all the other fronts (Dekabristov Street, the canal, the later south wings) with the shared classical block
 *   of the Palace Square ensemble (`ext/palace-square/block.js`): rusticated ground floor, three tiers of
 *   round-headed windows, cornice. A modest building: nothing grander than that.
 *
 * Frame: the model origin is the middle of the outline; the "porch frame" used below has its origin at the middle
 * of the porch front, x along the front (to the right seen from the square), z out to the square.
 */
import { buildBlock, blockCollision } from '../../../world/landmark/ext/palace-square/block.js';

export const meta = {
  id: 'mariinsky',
  name: 'Мариинский театр',
  replaces: [-1690283],
  // the middle of the outline; the porch front is at (20, 43) in this frame and faces the square at 65.6°
  at: { e: -1099.35, n: -1506.42 },
  facing: 65.6,
  ground: 'curb',
  radius: 85,
  height: 38.5,
  flood: { color: '#FFF1DC', strength: 1.0 },
  studio: { detail: [20, 9, 43, 34, 12, 8] },
};

/** The porch frame in the model frame. */
const SX = 20, SZ = 43;
/** The front block: half width, front and back planes, storey levels, entablature, parapet top. */
const C = { half: 23.8, front: -7.5, back: -22, plinth: 0.9, t0: 6.0, t1: 12.4, t2: 17.6, t3: 20.6, ent: 2.0, top: 23.8 };
/** The porch: half width, half width of the arcade, bay, top of the arcade, of the upper storey, terrace. */
const P = { half: 16.8, rec: 10.83, depth: 1.8, bay: 4.33, y1: 6.6, y2: 12.0, ent: 1.2 };
/** The auditorium drum and dome. */
const DRUM = { z: -32.5, r: 16.2, n: 16, y0: 19.0, y1: 26.0, cornice: 1.0, domeH: 5.0 };
/** The stage house. */
const STAGE = { half: 16.6, z0: -48.5, z1: -73.6, h: 33.0, rise: 1.8 };
/** The other blocks (palace-square block levels). */
const WING = { plinth: 0.9, base: 5.6, cornice: 17.6, entH: 1.6, top: 19.9 };

const COLORS = { wall: '#A6C8AC', trim: '#F4F1E8', plinth: '#8D918C', roof: '#6E7478', statue: '#3A3A36' };

const SPEC = {
  ids: [-1690283],
  colors: COLORS,
  levels: WING,
  storeys: [
    { sill: 1.9, w: 1.6, h: 2.6, head: 'round', sw: 0 },
    { sill: 7.0, w: 1.8, h: 3.8, head: 'round', sw: 0.18 },
    { sill: 12.3, w: 1.7, h: 3.2, head: 'round', sw: 0.16 },
  ],
  bay: 4.2,
  courtMin: 11,
  // the front block is drawn by hand
  classOf: (e) => (e.mid[1] - SZ > C.back - 0.5 && Math.abs(e.mid[0] - SX) < C.half + 0.6 ? 'skip' : null),
};

/**
 * The outline with the porch cut off: the front block's front becomes one straight run at `C.front` (the porch,
 * its corner quadrants and the arcade recess are drawn by hand in front of it).
 */
function wingEnv(env) {
  const e = Object.create(env);
  e.outline = (id) => {
    const o = env.outline(id);
    if (!o || id !== -1690283) return o;
    const ring = [];
    for (const p of o.ring) {
      const x = p[0] - SX, z = p[1] - SZ;
      if (z > -7.05 && Math.abs(x) < 23) continue;
      ring.push(Math.abs(x) < C.half + 0.7 && z > -8.5 ? [p[0], SZ + C.front] : p);
    }
    return { ...o, ring };
  };
  return e;
}

function palette(k) {
  const K = k.KIND;
  return {
    wall: k.M.plaster(COLORS.wall),
    rustic: k.mat(K.plaster, COLORS.wall, { pattern: k.PATTERN.rustic, param: 46 }),
    white: k.mat(K.plaster, COLORS.trim),
    plinth: k.mat(K.stone, COLORS.plinth, { pattern: k.PATTERN.ashlar, param: 36 }),
    roof: k.M.roof(COLORS.roof),
    roofRibs: k.withPattern(k.M.roof(COLORS.roof), 'ribs', 32),
    gold: k.M.gold,
    floor: k.mat(K.stone, '#8E8B86'),
    shade: k.mat(K.plaster, '#7E9A84'),
  };
}

export function build(k, env) {
  const g = k.geo(env);
  const m = palette(k);
  buildBlock(k, g, wingEnv(env), SPEC);
  g.push().at(SX, 0, SZ);
  frontBlock(k, g, m);
  porch(k, g, m);
  auditorium(k, g, m);
  stageHouse(k, g, m);
  g.pop();
  return g;
}

/* ------------------------------------------------------------------------------------------ front block */

function frontBlock(k, g, m) {
  const h = C.half;
  const bays = 11;
  const bw = (2 * h) / bays;
  const w0 = { w: 1.7, h: 2.8, sill: 1.2, head: 'round', keystone: true, bars: [2, 3], lit: 0.3 };
  const w1 = { w: 2.0, h: 4.0, sill: 1.2, head: 'round', surround: { type: 'architrave', w: 0.22, proj: 0.08 }, keystone: true, bars: [2, 4], lit: 0.45 };
  const w2 = { w: 1.9, h: 3.1, sill: 0.9, head: 'round', surround: { type: 'architrave', w: 0.2, proj: 0.07 }, bars: [2, 3], lit: 0.4 };
  const w3 = { w: 1.5, h: 1.4, sill: 0.8, head: 'flat', surround: { type: 'band', w: 0.16 }, bars: [2, 2], lit: 0.3 };
  const door = { w: 2.3, h: 4.3, head: 'round', transom: 1.2, panels: [2, 4], surround: { type: 'architrave', w: 0.28 }, keystone: true };
  g.push().mat(m.wall);
  g.facade({
    path: [[-h, C.back], [-h, C.front], [h, C.front], [h, C.back]],
    y: 0,
    segments: { 1: { bays, margin: 0 } },
    plinth: { h: C.plinth, proj: 0.16, mat: m.plinth },
    storeys: [
      { h: C.t0 - C.plinth, mat: m.rustic, window: w0, belt: { h: 0.45, proj: 0.2, mat: m.white } },
      { h: C.t1 - C.t0, mat: m.wall, window: w1 },
      { h: C.t2 - C.t1, mat: m.wall, window: w2, belt: { h: 0.4, proj: 0.16, mat: m.white } },
      { h: C.t3 - C.t2, mat: m.wall, window: w3 },
    ],
    trimMat: m.white,
    order: { order: 'corinthian', from: 1, to: 2, type: 'pilaster', where: (j, n, seg) => seg === 1 },
    cornice: { h: C.ent, proj: 1.0, entablature: true, modillions: true, order: 'corinthian', mat: m.white },
    parapet: { type: 'solid', h: C.top - C.t3 - C.ent, mat: m.wall },
    each: ({ seg, bay, storey }) => {
      if (seg !== 1) return undefined;
      const x = (bay - (bays - 1) / 2) * bw;
      const ax = Math.abs(x);
      if (storey === 0) {
        if (ax < P.rec) return Math.round(ax / P.bay) % 2 === 0 ? { door } : { ...w0, w: 1.9 };
        return ax < 20.5 ? null : undefined;
      }
      if (storey === 1) return ax < P.half ? null : undefined;
      return undefined;
    },
  });
  // the back of the part that rises above the other blocks, and its low roof
  g.quad([h, WING.top - 0.8, C.back], [-h, WING.top - 0.8, C.back], [-h, C.top, C.back], [h, C.top, C.back]);
  g.mat(m.roof).flood(0);
  k.roof(g, { path: [[-h + 0.4, C.back + 0.4], [-h + 0.4, C.front - 0.4], [h - 0.4, C.front - 0.4], [h - 0.4, C.back + 0.4]], y: C.t3 + C.ent, h: 0.9, run: 2.5 });
  g.pop();
}

/* ------------------------------------------------------------------------------------------------ porch */

function porch(k, g, m) {
  const h = P.half, r = P.rec, d = P.depth;
  const endW = h - r;
  g.push().mat(m.rustic);
  // the arcade of five arches, recessed between the end piers
  k.arcade(g, { x: 0, y: 0, z: -d, w: 2 * r, h: P.y1, n: 5, open: 3.2, openH: 5.3, depth: 0.9, through: true, head: 'round', archivolt: { w: 0.32, proj: 0.08 }, imposts: true, keystones: true });
  // the end piers, solid from the front to the front block, a niche in their front
  for (const s of [-1, 1]) {
    const cx = s * (r + endW / 2);
    k.box(g, { w: endW, h: P.y1, d: -C.front, x: cx, y: 0, z: C.front / 2, open: 'fb' });
    if (g.far) k.box(g, { w: endW, h: P.y1, d: 0.01, x: cx, y: 0, z: 0, open: 'kblrt' });
    else {
      k.wallOpenings(g, { x0: cx - endW / 2, y0: 0, w: endW, h: P.y1, holes: [{ x: cx, y: 1.0, w: 1.7, h: 3.9, head: 'round' }], z: 0 });
      g.push().mat(m.wall);
      k.niche(g, { w: 1.7, h: 3.9, x: cx, y: 1.0, z: 0, floor: true });
      g.pop();
    }
  }
  // the soffit of the carriage porch and its floor
  g.mat(m.shade);
  k.box(g, { w: 2 * r, h: 0.5, d: -C.front - d - 0.9, x: 0, y: P.y1 - 0.5, z: (C.front - d - 0.9) / 2, open: 't' });
  g.mat(m.floor);
  if (!g.far) k.box(g, { w: 2 * r, h: 0.04, d: -C.front - d, x: 0, y: 0, z: (C.front - d) / 2, open: 'b' });
  // quarter-round wings between the porch and the front block
  g.mat(m.rustic);
  for (const s of [-1, 1]) {
    const pts = [[s * h, C.front]];
    const R = 3.8, n = g.seg(10, 5, 3);
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI / 2;
      pts.push([s * (h + R * Math.sin(a)), C.front + R * Math.cos(a)]);
    }
    k.prism(g, { pts, y0: 0, y1: 4.2, smooth: true, bottom: false });
    if (!g.far) {
      g.push().mat(m.white);
      k.prism(g, { pts: pts.map((p) => [s * h + (p[0] - s * h) * 1.05, C.front + (p[1] - C.front) * 1.05]), y0: 4.2, y1: 4.5, smooth: true, bottom: false });
      g.pop();
    }
  }
  g.pop();
  // the upper storey over the arcade, pilasters between its windows, entablature and the balustrade of the terrace
  const wU = { w: 2.1, h: 3.5, sill: 1.1, head: 'round', surround: { type: 'architrave', w: 0.22, proj: 0.08 }, keystone: true, bars: [2, 4], lit: 0.5 };
  g.push().mat(m.wall);
  g.facade({
    path: [[-h, C.front], [-h, 0], [-r, 0], [-r, -d], [r, -d], [r, 0], [h, 0], [h, C.front]],
    y: P.y1,
    segments: { 3: { bays: 5, margin: 0 } },
    storeys: [{ h: P.y2 - P.y1, mat: m.wall, window: wU }],
    trimMat: m.white,
    order: { order: 'corinthian', from: 0, to: 0, type: 'pilaster', where: (j, n, seg) => seg === 3 || seg === 1 || seg === 5 },
    cornice: { h: P.ent, proj: 0.7, entablature: true, dentils: true, mat: m.white },
    parapet: { type: 'balustrade', h: 1.1, mat: m.white },
    each: ({ seg, storey }) => (seg === 1 || seg === 5 ? { ...wU, w: 1.7, h: 3.0, head: 'flat', sill: 1.4 } : undefined),
  });
  // the terrace
  g.mat(m.floor);
  k.box(g, { w: 2 * h - 0.2, h: P.ent, d: -C.front - 0.2, x: 0, y: P.y2, z: C.front / 2 - 0.1, open: 'b' });
  g.pop();
}

/* ------------------------------------------------------------------------------------------- auditorium */

function auditorium(k, g, m) {
  const { r, n } = DRUM;
  const ap = r * Math.cos(Math.PI / n);
  g.push().at(0, 0, DRUM.z);
  // the drum: sixteen flat sides with a round window in each, white pilaster strips on the corners
  g.mat(m.wall);
  k.lathe(g, { profile: [[r, DRUM.y0], [r, DRUM.y1]], sides: n });
  if (!g.far) {
    g.mat(m.white);
    for (let i = 0; i < n; i++) {
      const a = (i * 360) / n;
      g.push().rotY(a + 180 / n);
      k.box(g, { w: 0.9, h: DRUM.y1 - 21.0, d: 0.25, x: 0, y: 21.0, z: r - 0.05, open: 'kb' });
      g.pop();
      g.push().rotY(a);
      g.mat(m.white);
      k.oculus(g, { r: 0.95, x: 0, y: 23.6, z: ap, trimMat: m.white, lit: 0.4 });
      g.pop();
    }
    g.mat(m.white);
    k.lathe(g, { profile: [[r - 0.1, 22.0], [r + 0.15, 22.0], [r + 0.15, 22.3], [r - 0.1, 22.3]], sides: n });
  }
  // cornice
  g.mat(m.white);
  const c = DRUM.cornice, y1 = DRUM.y1;
  k.lathe(g, { profile: [[r, y1], [r + 0.25, y1 + 0.1], [r + 0.3, y1 + c * 0.45], [r + 0.7, y1 + c * 0.8], [r + 0.75, y1 + c], [r - 0.2, y1 + c]], sides: n });
  // the shallow ribbed dome, the lantern and the lyre
  g.mat(m.roofRibs).flood(0.4);
  const dm = k.dome(g, { type: 'hemisphere', r: r + 0.2, h: DRUM.domeH, y: y1 + c, sides: n, top: 1.9, ribs: n, ribMat: m.roof, ribW: 0.16 });
  g.mat(m.white).flood(1);
  const ln = k.lantern(g, { r: 1.75, h: 2.3, y: dm.top, n: 8, finial: false, mat: m.white, domeMat: m.roof, trimMat: m.white });
  lyre(k, g, { y: ln.top - 0.05, h: 2.6, mat: m.gold });
  g.pop();
}

/** The lyre weathervane: a stem, two curving horns, the yoke and the strings, all gilt. */
function lyre(k, g, o) {
  const s = o.h / 2.6;
  g.push().at(0, o.y, 0).mat(o.mat);
  k.cyl(g, { r: 0.07 * s, h: 0.5 * s, sides: g.seg(8, 6, 4) });
  k.ball(g, { r: 0.16 * s, y: 0.45 * s });
  if (g.far) {
    k.box(g, { w: 1.1 * s, h: 2.0 * s, d: 0.08, y: 0.6 * s });
    g.pop();
    return;
  }
  const arm = [[0.1, 0.6], [0.4, 0.75], [0.58, 1.1], [0.55, 1.6], [0.4, 2.05], [0.42, 2.35], [0.6, 2.55], [0.72, 2.45]];
  for (const sx of [-1, 1]) k.tube(g, { path: arm.map((p) => [sx * p[0] * s, p[1] * s, 0]), r: 0.06 * s, segments: 6 });
  k.tube(g, { path: [[-0.45 * s, 2.1 * s, 0], [0.45 * s, 2.1 * s, 0]], r: 0.05 * s, segments: 6 });
  k.tube(g, { path: [[-0.18 * s, 0.6 * s, 0], [0.18 * s, 0.6 * s, 0]], r: 0.06 * s, segments: 6 });
  for (let i = -2; i <= 2; i++) k.box(g, { w: 0.025 * s, h: 1.45 * s, d: 0.025 * s, x: i * 0.09 * s, y: 0.64 * s });
  g.pop();
}

/* ------------------------------------------------------------------------------------------- stage house */

function stageHouse(k, g, m) {
  const h = STAGE.half, z0 = STAGE.z0, z1 = STAGE.z1;
  const zc = (z0 + z1) / 2, dz = z0 - z1;
  const y0 = WING.top - 1.0;
  g.push().mat(m.wall);
  k.box(g, { w: 2 * h, h: STAGE.h - y0, d: dz, x: 0, y: y0, z: zc, open: 'bt' });
  if (!g.far) {
    // white lesenes on the corners and a cornice
    g.mat(m.white);
    for (const sx of [-1, 1]) for (const sz of [z0, z1]) k.box(g, { w: 1.2, h: STAGE.h - y0, d: 1.2, x: sx * (h - 0.5), y: y0, z: sz + (sz === z0 ? -0.5 : 0.5), open: 'bt' });
    // round windows high up on the face over the dome
    for (const x of [-9, -3, 3, 9]) k.oculus(g, { r: 0.9, x, y: STAGE.h - 3.2, z: z0, trimMat: m.white, lit: 0.2 });
  }
  g.mat(m.white);
  k.box(g, { w: 2 * h + 0.9, h: 0.9, d: dz + 0.9, x: 0, y: STAGE.h - 0.9, z: zc, open: 'b' });
  g.mat(m.roof).flood(0);
  k.wedge(g, { w: 2 * h + 0.6, h: STAGE.rise, d: dz + 0.6, x: 0, y: STAGE.h, z: zc, hip: 0.3 });
  g.pop();
}

/* -------------------------------------------------------------------------------------------- collision */

export function collision(c, env) {
  blockCollision(c, wingEnv(env), SPEC);
  const W = (x, z) => [x + SX, z + SZ];
  const box = (x, z, w, d, y0, y1, top = true) => {
    const p = W(x, z);
    c.box({ x: p[0], z: p[1], w, d, deg: 0, y0, y1, top });
  };
  // the front block above the others, the porch piers and terrace, the drum and the stage house
  box(0, (C.front + C.back) / 2, 2 * C.half, C.front - C.back, 0, C.t3 + C.ent);
  const endW = P.half - P.rec;
  for (const s of [-1, 1]) box(s * (P.rec + endW / 2), C.front / 2, endW, -C.front, 0, P.y2 + P.ent);
  for (let i = 0; i <= 5; i++) box(-P.rec + 0.56 + i * ((2 * P.rec - 1.12) / 5), -P.depth - 0.45, 1.12, 0.9, 0, P.y1, false);
  box(0, (C.front - P.depth) / 2, 2 * P.rec, -C.front + P.depth, P.y1 - 0.5, P.y2 + P.ent);
  const d = W(0, DRUM.z);
  c.cylinder({ x: d[0], z: d[1], r: DRUM.r, n: 16, y0: DRUM.y0, y1: DRUM.y1 + DRUM.cornice + DRUM.domeH * 0.6 });
  box(0, (STAGE.z0 + STAGE.z1) / 2, 2 * STAGE.half, STAGE.z0 - STAGE.z1, 0, STAGE.h + STAGE.rise * 0.5);
}
