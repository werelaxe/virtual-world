/**
 * Троицкий собор Александро-Невской лавры (Ivan Starov, 1776–1790), early classicism. Dossier:
 * docs/style/landmarks.md §3.25. The red-and-white Baroque ranges of the monastery round it are the generic
 * buildings (their `ar` class and the facade layer give them their colours).
 *
 * Local frame: origin = the centre of the mapped outline of way 28808840 (76.8 x 44.4 m [M]), +z = azimuth 248°,
 * the west front into the courtyard; −z = the apse.
 *
 * The plan follows the mapped outline [M] with the middle of the west front set back behind the portico: a
 * Latin cross with a narthex between the two bell towers, transept arms, a polygonal apse. Heights [E]: walls
 * to 15.5 under a Doric entablature to 17; the six-column Roman Doric portico with its pediment on the west; the
 * two square bell towers in two tiers with gilded finials to ≈ 42 m; a tall drum with 16 windows and the
 * hemispherical dome over the crossing, the cross at ≈ 60 m. Wall `#E9D9A3`, columns and trim white, dome and
 * roofs `#5F6468`, crosses and finials gilded.
 */
import { deck } from '../../../world/landmark/ext/east-gardens/common.js';

const ID = 28808840;
const PL = 1.0, F1 = 10.0, F2 = 15.5, ENT = 1.5, TOP = F2 + ENT; // 17
const PX = 7.0, PZ = 38.28, PWALL = 32.5; // the portico between the towers and the wall behind it
const CZ = -12.5; // the crossing
const TX0 = 7.0, TX1 = 15.3, TZ0 = 29.8; // the towers: x from TX0 to TX1 (mirrored), z from TZ0 to PZ
const APSE = { z: -28.97, r: 14.2 };

/** The mapped outline with the middle of the west front set back behind the portico. */
function plan(env) {
  const o = env.outline ? env.outline(ID) : null;
  const ring = o && o.ring && o.ring.length > 10 ? o.ring : FALLBACK;
  const out = [];
  for (let i = 0; i < ring.length; i++) {
    const p = ring[i], q = ring[(i + 1) % ring.length];
    out.push(p);
    // the west front runs left to right at z ≈ 38.3: cut the portico recess into it
    if (p[1] > 37 && q[1] > 37 && q[0] > p[0]) out.push([-PX, PZ], [-PX, PWALL], [PX, PWALL], [PX, PZ]);
  }
  return out;
}
const FALLBACK = [[-16.02, 38.28], [15.32, 38.27], [15.32, 35.75], [17.46, 35.75], [17.45, 21.29], [15.3, 21.3], [15.28, -1.88], [18.94, -1.88], [18.92, -4.11], [21.98, -4.11], [21.96, -22.93], [18.76, -22.93], [18.76, -26.16], [16.17, -26.16], [16.18, -28.97], [13.94, -28.97], [12.78, -31.6], [10.04, -34.85], [6.5, -37.2], [2.45, -38.46], [-1.8, -38.52], [-5.88, -37.38], [-9.49, -35.15], [-12.31, -31.97], [-13.75, -28.96], [-16.07, -28.95], [-16.07, -26.14], [-19.87, -26.14], [-19.87, -22.91], [-22.45, -22.9], [-22.45, -4.09], [-19.31, -4.09], [-19.32, -1.85], [-16.05, -1.86], [-16.03, 21.31], [-17.86, 21.32], [-17.85, 25.41], [-17.85, 35.76], [-16.02, 35.77]];

export const meta = {
  id: 'nevsky-lavra',
  name: 'Троицкий собор Александро-Невской лавры',
  replaces: [ID],
  at: { lat: 59.92111, lon: 30.38865 },
  facing: 248,
  ground: 'curb',
  radius: 48,
  height: 60,
  clear: [{ x: 0, z: PZ + 3.5, r: 9, props: true, barriers: true }],
  flood: { color: '#FFE6C4', strength: 1.0 },
  studio: { detail: [0, 12, PZ, 34, 20, 8] },
};

function mats(k) {
  const K = k.KIND;
  return {
    wall: k.M.plaster('#E9D9A3'),
    white: k.mat(K.plaster, '#F4F1E8'),
    column: k.mat(K.plaster, '#F4F1E8'),
    roof: k.M.roof('#5F6468'),
    dome: k.mat(K.roof, '#5F6468', { pattern: 'seams', param: 60 }),
    gold: k.M.gold,
    steps: k.mat(K.stone, '#8E8782'),
    plinth: k.mat(K.stone, '#8E8782', { pattern: 'ashlar', param: 50 }),
  };
}

export function build(k, env) {
  const g = k.geo(env);
  const m = mats(k);
  const ring = plan(env);

  /* ------------------------------------------------------------------ the walls: Doric pilasters, two tiers of windows */
  const segments = {};
  ring.forEach((p, i) => {
    const q = ring[(i + 1) % ring.length];
    const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const apse = p[1] < -28.5 && q[1] < -28.5 && len > 3.5 && len < 5;
    if (apse) segments[i] = { bays: 1, margin: 0.5 };
    else if (Math.abs(p[1] - PWALL) < 0.1 && Math.abs(q[1] - PWALL) < 0.1) segments[i] = { bays: 3, margin: 1.2 };
  });
  const win0 = { w: 2.0, h: 4.6, sill: 1.6, head: 'flat', surround: { type: 'architrave', w: 0.22, proj: 0.07 }, pediment: 'triangle', bars: [2, 5], lit: 0.4 };
  const win1 = { w: 1.8, h: 2.6, sill: 0.8, head: 'round', surround: { type: 'band', w: 0.18 }, keystone: true, bars: [2, 3], lit: 0.4 };
  g.flood(1);
  const f = g.facade({
    path: ring,
    closed: true,
    y: 0,
    bay: 4.8,
    margin: 1.2,
    segments,
    plinth: { h: PL, proj: 0.15, mat: m.plinth },
    storeys: [
      { h: F1 - PL, mat: m.wall, window: win0, belt: { h: 0.35, proj: 0.12, mat: m.white } },
      { h: F2 - F1, mat: m.wall, window: win1 },
    ],
    trimMat: m.white,
    // Doric pilasters: at every bay near, at the ends of the runs mid
    orders: g.far ? [] : [{ order: 'doric', from: 0, to: 1, type: 'pilaster', d: 1.0, mat: m.white, where: (j, n) => g.near || j === 0 || j === n }],
    cornice: { h: ENT, proj: 0.8, entablature: true, triglyphs: true, order: 'doric', mat: m.white },
    each: ({ seg, bay, bays, storey }) => {
      const p = ring[seg], q = ring[(seg + 1) % ring.length];
      if (storey === 0 && Math.abs(p[1] - PWALL) < 0.1 && Math.abs(q[1] - PWALL) < 0.1 && bay === 1) {
        return { door: { w: 3.0, h: 6.2, head: 'round', transom: 1.4, panels: [2, 5] } };
      }
      return undefined;
    },
  });
  void f;

  /* ------------------------------------------------------------------ roofs */
  g.mat(m.roof).flood(0.3);
  deck(g, ring, [], TOP - 0.02);
  // the nave and the narthex, the transept: low gables; the apse: a half cone
  g.push().at(0, TOP, (PWALL + CZ) / 2 + 2).rotY(90);
  g.wedge({ w: PWALL - CZ + 4, h: 4.2, d: 31.6, open: 'b' });
  g.pop();
  g.wedge({ w: 44.6, h: 4.2, d: 18.8, y: TOP, z: -13.5, open: 'b' });
  g.push().at(0, 0, APSE.z).scale(1, 1, 0.68);
  g.lathe({ profile: [[APSE.r, TOP], [0.5, TOP + 4.0], [0.01, TOP + 4.1]], sweep: 180, start: 90, segments: g.seg(16, 8, 4) });
  g.pop();
  g.flood(1);
  // pediments over the transept ends
  for (const s of [-1, 1]) {
    g.push().at(s * 22.2, 0, -13.5).rotY(s * 90);
    g.mat(m.white);
    g.pediment({ w: 18.9, x: 0, y: TOP, z: 0.1, rise: 4.2, recess: 0.2, depth: 1.2, roofMat: m.roof, tympanumMat: m.wall });
    g.pop();
  }

  portico(k, g, m);
  for (const s of [-1, 1]) tower(k, g, m, s);
  dome(k, g, m);
  return g;
}

/** The six-column Roman Doric portico on the west front, with its pediment, steps and the relief over the door. */
function portico(k, g, m) {
  const w = 2 * PX, colH = 12.4, D = 1.3, y0 = 1.2, cz = PZ - 0.9;
  g.mat(m.steps).flood(0.7);
  g.stylobate({ w: w + 1.6, d: PZ - PWALL + 1.8, n: 7, rise: y0 / 7, run: 0.35, sides: 'flr', x: 0, z: (PZ + PWALL) / 2 + 0.6 });
  g.flood(1);
  g.colonnade({ w: w - 0.6, x: 0, z: cz, y: y0, n: 6, order: 'doric', h: colH, d: D, mat: m.column, capMat: m.column, baseMat: m.column, entablature: false });
  const ez = cz + D * 0.55;
  g.mat(m.white);
  g.entablature({ w: w + 0.4, x: 0, z: ez, y: y0 + colH, h: TOP + 0.6 - (y0 + colH), order: 'doric', triglyphs: true, depth: ez - PWALL + 0.4, proj: 0.7, mat: m.white });
  g.pediment({ w: w + 0.4, x: 0, y: TOP + 0.6, z: ez, rise: 3.4, recess: 0.2, depth: ez - PWALL + 1.5, roofMat: m.roof, tympanumMat: m.wall });
  // the relief over the door (the Old Testament Trinity under an arch)
  if (!g.far) {
    g.mat(m.white);
    g.relief({ w: 4.2, h: 2.2, x: 0, y: 7.6, z: PWALL + 0.02, figures: 3, seed: 3, frame: 0.16 });
  }
}

/** One bell tower: the square body to the roof is the facade; above it two tiers and a gilded finial. */
function tower(k, g, m, s) {
  const x = s * (TX0 + TX1) / 2, z = (TZ0 + PZ) / 2, a = TX1 - TX0;
  g.push().at(x, 0, z);
  // tier one: a square belfry with arched openings and corner pilasters, on the roof line
  g.mat(m.wall);
  const t1 = TOP, h1 = 10.5;
  belfry(g, m, a, t1, h1, 1.9);
  // tier two: a smaller square
  const t2 = t1 + h1 + 1.0, a2 = a * 0.72, h2 = 7.0;
  g.mat(m.wall);
  belfry(g, m, a2, t2, h2, 1.4);
  // a low cupola and a gilded spike with a cross
  const t3 = t2 + h2 + 0.8;
  g.mat(m.dome).flood(0.5);
  const dm = g.dome({ type: 'hemisphere', r: a2 / 2 - 0.3, h: 2.6, y: t3, sides: 8, top: 0.35 });
  g.mat(m.gold).flood(1.6);
  g.spire({ r: 0.35, h: 42 - dm.top - 2.0, y: dm.top, sides: 8, ball: 0.3, finial: 'cross', finialH: 1.6, mat: m.gold, finialMat: m.gold });
  g.flood(1);
  g.pop();
}

/** A square tier `a` wide from `y` up `h`: walls with an arch on every side, pilasters, a cornice. */
function belfry(g, m, a, y, h, ow) {
  if (!g.near) {
    g.box({ w: a, h, d: a, y });
    if (g.mid) {
      // the arches as dark panels
      g.mat({ kind: 9, rgb: [24, 28, 34], pattern: 0, aux: 0 });
      for (let i = 0; i < 4; i++) {
        g.push().rotY(i * 90);
        g.quad([-ow / 2, y + h * 0.18, a / 2 + 0.02], [ow / 2, y + h * 0.18, a / 2 + 0.02], [ow / 2, y + h * 0.8, a / 2 + 0.02], [-ow / 2, y + h * 0.8, a / 2 + 0.02]);
        g.pop();
      }
    }
  } else {
    for (let i = 0; i < 4; i++) {
      g.push().rotY(i * 90);
      g.wallOpenings({ x0: -a / 2, y0: y, w: a, h, holes: [{ x: 0, y: y + h * 0.18, w: ow, h: h * 0.62, head: 'round' }], depth: 0.6, z: a / 2 });
      g.pop();
    }
    g.mat({ kind: 9, rgb: [24, 28, 34], pattern: 0, aux: 0 });
    g.box({ w: a - 1.0, h: h - 0.2, d: a - 1.0, y: y + 0.1 });
    g.mat(m.white);
    for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      // near: an Ionic column standing free at every corner; mid: a pier
      if (g.near) {
        for (const [dx, dz] of [[0, 0.75], [0.75, 0]]) g.column({ order: 'ionic', h: h - 0.1, d: 0.55, x: sx * (a / 2 + dx * 0.6), y, z: sz * (a / 2 + dz * 0.6), mat: m.white, capMat: m.white, baseMat: m.white });
      } else g.box({ w: 0.7, h, d: 0.7, x: sx * (a / 2 - 0.25), y, z: sz * (a / 2 - 0.25) });
    }
  }
  g.mat(m.white);
  g.box({ w: a + 0.8, h: 0.9, d: a + 0.8, y: y + h });
  g.box({ w: a + 0.3, h: 0.3, d: a + 0.3, y });
}

/** The crossing: a square base, the drum with sixteen windows, the hemispherical dome, lantern and cross. */
function dome(k, g, m) {
  g.push().at(0, 0, CZ);
  g.mat(m.wall);
  g.box({ w: 21, h: 5.2, d: 21, y: TOP - 0.5 });
  g.mat(m.white);
  g.box({ w: 21.6, h: 0.6, d: 21.6, y: TOP + 4.7 });
  const d = g.drum({
    r: 9.4, h: 13.0, n: 16, y: TOP + 5.3, mat: m.wall, trimMat: m.white,
    window: { w: 1.5, h: 5.6, sill: 3.2, head: 'round', surround: { type: 'architrave', w: 0.18 }, bars: [2, 5], lit: 0.4 },
    pilasters: { order: 'doric', w: 0.75 },
    cornice: { h: 1.2, proj: 0.8, entablature: true },
    base: { h: 0.8, proj: 0.3 },
  });
  g.mat(m.dome).flood(0.5);
  const dm = g.dome({ type: 'hemisphere', r: 9.9, h: 11.8, y: d.top, top: 1.9, ribs: 16, ribMat: m.dome });
  g.flood(1);
  const ln = g.lantern({ r: 1.9, h: 3.6, n: 8, y: dm.top - 0.2, mat: m.wall, domeMat: m.dome, finial: false });
  g.mat(m.gold).flood(1.8);
  g.ball({ r: 0.45, y: ln.top + 0.35, segments: g.seg(12, 8, 6), rings: g.seg(8, 6, 4) });
  g.push().at(0, ln.top + 0.7, 0);
  g.cross({ h: Math.max(2.5, 60 - ln.top - 0.7), type: 'latin', ball: 0 });
  g.pop();
  g.flood(1);
  g.pop();
}

export function collision(c, env) {
  const ring = plan(env);
  c.ring(ring, 0, TOP);
  c.floor(ring, TOP);
  c.box({ x: 0, z: (PZ + PWALL) / 2, w: 2 * PX, d: PZ - PWALL, y0: 0, y1: 1.2 });
  for (let i = 0; i < 6; i++) c.cylinder({ x: -PX + 0.3 + 0.65 + (i * (2 * PX - 0.6 - 1.3)) / 5, z: PZ - 0.9, r: 0.65, n: 8, y0: 1.2, y1: 13.6 });
  c.cylinder({ x: 0, z: CZ, r: 10.6, n: 12, y0: TOP, y1: TOP + 18 });
}
