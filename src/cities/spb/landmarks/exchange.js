/**
 * Биржа (J.-F. Thomas de Thomon, 1805–1810), the Exchange on the Strelka of Vasilievsky Island: a Greek Doric
 * temple on a granite podium. Dossier docs/style/landmarks.md §3.11; night: life.md §10.2 (3 000 K).
 *
 * Local frame: origin at the centre of the OSM outline of relation 3084726; +z = azimuth 59° (the east front,
 * towards the tip of the island and the Rostral Columns), +x = 329° (the Malaya Neva side).
 *
 * From the OSM parts (442 of them): the podium 109 x 84.6 m to 3 m, with a flight of steps 40 m wide on each end
 * and two carriage ramps cut into each long side (they climb from the corners to the middle); the peristyle of 44
 * unfluted Greek Doric columns without bases, 11.35 m, standing on the podium (10 on each end, 14 on each side,
 * the centres read from the parts), its entablature with triglyphs to 17.7 m and the attic over it to 19.6 m;
 * the cella 44.4 x 68.8 m rising above it to the cornice at 24.8 m, the low green gable roof to 31.9 m with the
 * skylight of the hall; on each end the huge semicircular window (20 m span, to 28.9 m) in a broad arch of
 * voussoirs, and in front of it on the attic a sculpture group: east, Neptune in a shell chariot drawn by
 * seahorses between two rivers; west, Navigation with Mercury and two rivers.
 */

const ID = -3084726;
const PODIUM = 3.0, COL_H = 11.35, COL_D = 2.0, ENT_Y = 14.35, ENT_TOP = 17.7, ATTIC = 19.6;
const CX = 22.2, CZ = 34.4; // half sizes of the cella
const PX = 28.1, PZ = 40.3; // half sizes of the peristyle (outer face of the entablature)
const EAVE = 24.8, RIDGE = 31.9;

export const meta = {
  id: 'exchange',
  name: 'Биржа',
  replaces: [ID],
  at: { e: -622.86, n: 496.48 },
  facing: 59,
  ground: 'curb',
  radius: 72,
  height: 32,
  flood: { color: '#FFE2B8', strength: 0.72 },
  studio: { detail: [0, 22, 40, 34, 20, 8] },
};

function palette(k) {
  const { KIND, PATTERN } = k;
  return {
    granite: k.mat(KIND.stone, '#A8938B', { pattern: PATTERN.ashlar, param: 50 }),
    granitePlain: k.mat(KIND.stone, '#A8938B'),
    steps: k.mat(KIND.stone, '#9C8A83'),
    wall: k.mat(KIND.plaster, '#D8D5CB'),
    wallRustic: k.M.rustic('#D8D5CB', 0.55),
    column: k.mat(KIND.plaster, '#E4E1D8'),
    roof: k.M.roof('#6B8076'),
    glass: k.M.glass,
    frame: k.mat(KIND.flat, '#E9E6DE'),
    statue: k.M.pudost,
    door: k.M.wood('#4A3426'),
    dark: k.M.flat('#2A2B2C'),
  };
}

/** Column centres from the OSM parts (the shafts: 44 parts from 3 to 13.4 m); a regular grid if they are missing. */
function columnsOf(env) {
  const o = env.outline(ID);
  const out = [];
  if (o) {
    for (const p of o.parts) {
      if (!(Math.abs(p.mh - 3) < 0.05 && Math.abs(p.h - 13.4) < 0.05)) continue;
      let x = 0, z = 0;
      for (const q of p.ring) {
        x += q[0];
        z += q[1];
      }
      out.push([x / p.ring.length, z / p.ring.length]);
    }
  }
  if (out.length >= 40) return out;
  const res = [];
  for (let i = 0; i < 10; i++) for (const z of [-39.45, 39.45]) res.push([-27.2 + i * 6.04, z]);
  for (let i = 1; i < 13; i++) for (const x of [-27.2, 27.2]) res.push([x, -39.45 + i * 6.07]);
  return res;
}

export function build(k, env) {
  const g = k.geo(env);
  const Q = palette(k);
  g.flood(1);
  podium(g, k, Q);
  const cols = columnsOf(env);

  /* ------------------------------------------------------------------ the peristyle */
  g.mat(Q.column);
  for (const [x, z] of cols) {
    if (!g.near) g.cyl({ r: COL_D / 2, r2: COL_D * 0.42, h: COL_H, y: PODIUM, x, z, segments: g.far ? 6 : 8, caps: false });
    else g.column({ order: 'greekDoric', fluted: false, base: false, h: COL_H, d: COL_D, x, y: PODIUM, z });
  }
  // entablature with triglyphs round the peristyle, the ceiling of the walk behind it, the attic and its roof
  g.mat(Q.wall);
  const ring = k.rectPath(2 * PX, 2 * PZ);
  if (!g.near) g.prism({ pts: ring, holes: [k.rectPath(2 * CX, 2 * CZ)], y0: ENT_Y, y1: ATTIC, bottom: true });
  else {
    g.entablature({ path: ring, closed: true, y: ENT_Y, h: ENT_TOP - ENT_Y, order: 'greekDoric', triglyphs: true, proj: 0.55, depth: 0 });
    g.prism({ pts: k.rectPath(2 * PX - 0.2, 2 * PZ - 0.2), holes: [k.rectPath(2 * CX, 2 * CZ)], y0: ENT_Y, y1: ENT_TOP, sides: false, top: false });
    g.mat(Q.wallRustic);
    g.prism({ pts: k.rectPath(2 * PX - 0.6, 2 * PZ - 0.6), holes: [k.rectPath(2 * CX, 2 * CZ)], y0: ENT_TOP, y1: ATTIC, bottom: false });
  }

  /* ------------------------------------------------------------------ the cella */
  cella(g, k, Q, cols);
  for (const s of [1, -1]) endWall(g, k, Q, s);
  roof(g, k, Q);
  for (const s of [1, -1]) group(g, k, Q, s);
  return g;
}

/** The granite podium, the steps on both ends and the carriage ramps along the sides. */
function podium(g, k, Q) {
  const H = PODIUM;
  g.mat(Q.granite);
  // the main body and the side strips between the ramps
  g.box({ w: 71.0, h: H, d: 95.4, y: 0, open: 'b' });
  for (const s of [-1, 1]) {
    g.box({ w: 7.7, h: H, d: 22, x: s * 38.85, y: 0, open: 'b' });
    // parapets on the outer side of the ramps
    for (const t of [-1, 1]) g.box({ w: 1.2, h: H + 0.15, d: 23.0, x: s * 42.1, y: 0, z: t * 22.5, open: 'b' });
    // the cheeks of the steps
    for (const t of [-1, 1]) g.box({ w: 9.3, h: H, d: 6.8, x: s * 24.65, y: 0, z: t * 51.1, open: 'b' });
  }
  // ramps: from the podium top at |z| = 11 down to the ground at |z| = 33.2, between x 35.5 and 41.5
  g.mat(Q.granitePlain);
  for (const s of [-1, 1]) {
    for (const t of [-1, 1]) {
      const x0 = s > 0 ? 35.5 : -41.5, x1 = s > 0 ? 41.5 : -35.5;
      const zh = t * 11, zl = t * 33.2;
      const pts = t > 0 ? [[x0, H, zh], [x0, 0.02, zl], [x1, 0.02, zl], [x1, H, zh]] : [[x1, H, zh], [x1, 0.02, zl], [x0, 0.02, zl], [x0, H, zh]];
      g.face(pts);
      // the inner retaining wall of the ramp (the face of the main body towards it is drawn by the box)
    }
  }
  // flights of steps on both ends (40 m wide, 6 m deep)
  g.mat(Q.steps);
  const n = g.near ? 14 : g.mid ? 5 : 1;
  for (const t of [-1, 1]) {
    g.push().rotY(t > 0 ? 0 : 180);
    if (g.far) g.wedge({ w: 40, h: H, d: 6.8, y: 0, z: 51.1, apex: 1, open: 'b' });
    else g.stairs({ w: 40, n, rise: H / n, run: 6.8 / n, y: 0, z: 54.5 });
    g.pop();
  }
}

/** The cella: plain walls with pilasters behind the columns and tall windows between them, cornice at 24.8 m. */
function cella(g, k, Q, cols) {
  g.mat(Q.wall);
  // the body to the attic; above it only the long walls (the end walls with the windows are `endWall`)
  g.box({ w: 2 * CX, h: ATTIC - PODIUM, d: 2 * CZ, y: PODIUM, open: 'b' });
  for (const s of [-1, 1]) g.box({ w: 1.2, h: EAVE - 1.0 - ATTIC, d: 2 * CZ - 1.2, x: s * (CX - 0.6), y: ATTIC });
  if (g.far) return;
  // cornice of the cella
  g.sweep({ path: k.rectPath(2 * CX, 2 * CZ), closed: true, y: EAVE - 1.0, profile: [[0, 0], [0.15, 0.1], [0.2, 0.35], [0.45, 0.5], [0.75, 0.8], [0.75, 1.0], [0, 1.0]] });
  // pilasters and windows on the long sides, under the peristyle roof
  if (!g.near) return;
  // flat windows on the wall face (the wall is a plain box; under the peristyle they are seen through the columns)
  const W = { w: 2.2, h: 5.0, head: 'flat', surround: 'band', lit: 0.25 };
  const win = (o) => g.withLod('mid', () => g.window(o));
  for (const [x, z] of cols) {
    if (Math.abs(Math.abs(x) - 27.2) < 1.5 && Math.abs(z) < 36) {
      const s = Math.sign(x);
      g.push().rotY(s > 0 ? 90 : -90);
      g.pilaster({ order: 'tuscan', h: 10.9, w: 1.3, x: s > 0 ? -z : z, y: PODIUM, z: CX, proj: 0.2 });
      g.pop();
    }
  }
  for (const s of [-1, 1]) {
    g.push().rotY(s > 0 ? 90 : -90);
    for (let i = 0; i < 11; i++) {
      const u = -30.35 + i * 6.07;
      win({ ...W, x: u, y: PODIUM + 2.6, z: CX });
    }
    g.pop();
  }
  // doors on the end walls under the colonnade
  for (const t of [-1, 1]) {
    g.push().rotY(t > 0 ? 0 : 180);
    g.door({ w: 3.4, h: 6.2, x: 0, y: PODIUM, z: CZ, head: 'flat', mat: Q.door, surround: { type: 'architrave', w: 0.4 }, panels: [2, 4] });
    for (const x of [-12, 12]) win({ ...W, x, y: PODIUM + 2.6, z: CZ });
    g.pop();
  }
}

/** The end wall above the peristyle with its semicircular window in an arch of voussoirs, and the gable. */
function endWall(g, k, Q, t) {
  g.push().rotY(t > 0 ? 0 : 180);
  const r = 10, spring = 19.8, zf = CZ;
  const n = g.far ? 10 : g.seg(24, 12, 6);
  const hole = [];
  for (let i = 0; i <= n; i++) {
    const a = Math.PI * (1 - i / n);
    hole.push([Math.cos(a) * r, spring + Math.sin(a) * r]);
  }
  // the gable outline: the wall from the attic to the eaves, then the triangle to the ridge
  const outline = [[-CX, ATTIC], [CX, ATTIC], [CX, EAVE], [0, RIDGE], [-CX, EAVE]];
  g.mat(Q.wall);
  if (g.far) {
    g.extrude({ pts: outline, z0: zf - 0.5, z1: zf, back: false });
    g.mat(Q.dark);
    g.extrude({ pts: hole, z0: zf, z1: zf + 0.02, back: false, sides: false });
    g.pop();
    return;
  }
  g.extrude({ pts: outline, holes: [hole], z0: zf - 0.6, z1: zf, back: false });
  // raking cornices
  g.mat(Q.wall);
  for (const s of [-1, 1]) {
    const len = Math.hypot(CX + 0.8, RIDGE - EAVE);
    const ang = (Math.atan2(RIDGE - EAVE, CX) * 180) / Math.PI;
    g.push().at(s * (CX + 0.8) / 2, (EAVE + RIDGE) / 2 + 0.15, zf + 0.35).rotZ(s * -ang);
    g.box({ w: len + 0.6, h: 0.7, d: 0.7, y: -0.35 });
    g.pop();
  }
  // the arch of voussoirs round the window
  g.mat(Q.wallRustic);
  g.arch({ w: 2 * r + 0.1, rise: r, thick: 2.0, depth: 0.35, y: spring, z: zf + 0.18, faces: 'fe', segments: n });
  if (g.near) {
    g.push().mat(Q.frame);
    for (let i = 1; i < 15; i++) {
      const a = Math.PI * (i / 15);
      g.push().at(0, spring, zf + 0.22).rotZ(90 - (a * 180) / Math.PI);
      g.box({ w: 0.35, h: 0.06, d: 0.1, x: 0, y: r + 1.0 });
      g.pop();
    }
    g.pop();
  }
  // the glazing with radial bars
  g.push().mat({ ...Q.glass, aux: g.litAux(0.6) });
  g.extrude({ pts: hole, z0: zf - 0.5, z1: zf - 0.45, back: false, sides: false });
  g.pop();
  g.mat(Q.frame);
  const bars = g.near ? 9 : 5;
  for (let i = 1; i < bars; i++) {
    const a = 180 * (i / bars);
    g.push().at(0, spring, zf - 0.4).rotZ(90 - a);
    g.box({ w: 0.18, h: r, d: 0.12, y: 0 });
    g.pop();
  }
  g.box({ w: 2 * r, h: 0.25, d: 0.15, y: spring, z: zf - 0.4 });
  const inner = [];
  for (let i = 0; i <= 12; i++) {
    const a = Math.PI * (i / 12);
    inner.push([Math.cos(a) * r * 0.45, spring + Math.sin(a) * r * 0.45, zf - 0.4]);
  }
  g.tube({ path: inner, r: 0.1, segments: 4 });
  g.pop();
}

/** The green gable roof with the skylight of the hall. */
function roof(g, k, Q) {
  g.mat(Q.roof).flood(0.5);
  g.push().rotY(90);
  g.wedge({ w: 2 * CZ + 0.4, h: RIDGE - EAVE, d: 2 * CX + 1.6, y: EAVE, open: 'lrb' });
  g.pop();
  if (g.far) return;
  g.push().mat({ ...Q.glass, aux: g.litAux(0.5) });
  g.box({ w: 11.7, h: 1.0, d: 13.9, y: RIDGE - 1.2 });
  g.pop();
  g.mat(Q.roof);
  g.box({ w: 12.1, h: 0.2, d: 14.3, y: RIDGE - 0.2 });
}

/**
 * Sculpture over the colonnade at the end `t` (+1 east, −1 west): a central figure on a chariot or plinth
 * between two reclining river figures, Pudost stone.
 */
function group(g, k, Q, t) {
  g.push().rotY(t > 0 ? 0 : 180).mat(Q.statue).flood(1);
  const z = 38.4, y = ATTIC;
  g.box({ w: 7.2, h: 0.6, d: 2.6, y, z });
  if (g.far) {
    g.box({ w: 1.4, h: 4.0, d: 1.0, y: y + 0.6, z });
    g.pop();
    return;
  }
  g.withLod(g.near ? 'mid' : 'far', () => {
    if (t > 0) {
      // Neptune in a shell chariot drawn by two seahorses
      g.push().at(0, y + 0.6, z - 0.4);
      g.lathe({ profile: [[0.2, 0], [1.2, 0.3], [1.5, 0.9], [1.3, 1.2]], segments: g.seg(12, 8, 6), lobes: 8, lobeDepth: 0.12 });
      g.push().at(0, 0.9, 0);
      g.figure({ h: 4.6, pose: { base: 'stand', armR: [150, 20, 10], armL: [40, 40, 40] }, robe: 'short', holdR: 'spear' });
      g.pop();
      g.pop();
      for (const s of [-1, 1]) {
        g.push().at(s * 1.3, y + 0.6, z + 1.0).scale(0.75);
        g.horse({ pose: 'rear' });
        g.pop();
      }
    } else {
      // Navigation with Mercury
      g.push().at(0.8, y + 0.6, z);
      g.figure({ h: 4.4, female: true, pose: 'victory', robe: 'long' });
      g.pop();
      g.push().at(-1.0, y + 0.6, z - 0.2);
      g.figure({ h: 4.2, pose: 'contrapposto', robe: 'short', helmet: true, holdL: 'staff' });
      g.pop();
    }
    // the two rivers, reclining at the ends
    for (const s of [-1, 1]) {
      // hips (half the figure's height above its origin) on the plinth
      g.push().at(s * 3.0, y + 0.6 + 0.3 - 4.4 * 0.5, z).rotY(s * 90);
      g.figure({ h: 4.4, female: s > 0, pose: { base: 'sit', lean: -35, legR: [80, 20, 6], legL: [70, 40, 8], armR: [20, 30, 70], armL: [60, 20, 40] }, robe: 'long' });
      g.pop();
    }
  });
  g.pop();
}

export function collision(c, env) {
  c.box({ w: 71, d: 95.4, y0: 0, y1: PODIUM });
  for (const s of [-1, 1]) {
    c.box({ x: s * 38.85, w: 7.7, d: 22, y0: 0, y1: PODIUM });
    for (const t of [-1, 1]) {
      c.box({ x: s * 42.1, z: t * 22.5, w: 1.2, d: 23, y0: 0, y1: PODIUM + 0.15 });
      c.box({ x: s * 24.65, z: t * 51.1, w: 9.3, d: 6.8, y0: 0, y1: PODIUM });
      const x0 = s > 0 ? 35.5 : -41.5, x1 = s > 0 ? 41.5 : -35.5;
      c.ramp([x0, PODIUM, t * 11], [x1, PODIUM, t * 11], [x1, 0, t * 33.2], [x0, 0, t * 33.2]);
    }
  }
  for (const t of [-1, 1]) c.ramp([-20, PODIUM, t * 47.7], [20, PODIUM, t * 47.7], [20, 0, t * 54.5], [-20, 0, t * 54.5]);
  c.box({ w: 2 * CX, d: 2 * CZ, y0: PODIUM, y1: EAVE });
  for (const [x, z] of columnsOf(env)) c.cylinder({ x, z, r: COL_D / 2, n: 8, y0: PODIUM, y1: ENT_Y });
}
