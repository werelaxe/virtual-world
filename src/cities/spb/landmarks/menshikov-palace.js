/**
 * Меншиковский дворец (1710–1727, G. M. Fontana and G. Schädel), the first stone palace of the city, on University
 * Embankment. Dossier docs/style/landmarks.md §4.2.
 *
 * Local frame: origin in the middle of the OSM outline of way 216655164; +z = azimuth 150° (the Neva front), +x =
 * 60° (downstream end towards the Kunstkamera... east along the embankment).
 *
 * Plan as mapped (kit order): the main block on the embankment x = ±20, z 2.7..21.5 with its two end bays stepped
 * 2.8 m forward, the back wings x = ±(19..33) running back to z = −22. Three storeys, each with its own row of
 * flat white pilasters; a centre porch on four columns carrying a balcony; the end bays crowned by curved gables
 * with princely crowns; tall broken (mansard) roofs `#7A4034`. Wall `#E3B85A` [dossier]; heights [E]: cornice
 * ≈ 13.7 m, ridge ≈ 19.5 m.
 */
import { curlyGableOutline, gableMoulding } from '../../../world/landmark/ext/neva-north/baroque.js';

const ID = 216655164;
const PLINTH = 0.6, CORNICE = 13.7;

export const meta = {
  id: 'menshikov-palace',
  name: 'Меншиковский дворец',
  replaces: [ID],
  at: { e: -1111.3, n: -14.5 },
  facing: 150,
  ground: 'curb',
  radius: 45,
  height: 22,
  flood: { color: '#FFE6C0', strength: 1.0 },
  studio: { detail: [0, 9, 22, 30, 15, 8] },
};

function ringOf(env) {
  const o = env && env.outline ? env.outline(ID) : null;
  if (o && o.ring && o.ring.length > 6) return o.ring;
  return [[-32.4, -21.8], [-32.7, 4.3], [-20, 4.3], [-20.1, 21.3], [-12.6, 21.3], [-12.6, 18.6], [12, 18.7], [12, 21.5], [20.1, 21.6], [20.2, 5.8], [32.8, 5.9], [33.4, -22], [19.8, -21.9], [19.6, 2.9], [6, 2.8], [6.1, -2.3], [-6, -2.4], [-6, 2.7], [-19.1, 2.6], [-18.8, -21.7]];
}

/** A broken (mansard) roof over a rectangle: steep lower slopes, then a low hipped top. */
function mansard(g, x0, x1, z0, z1, y) {
  const lower = 3.3, run = 1.3, upper = 2.6;
  g.roof({ path: [[x0, z1], [x1, z1], [x1, z0], [x0, z0]], y, h: lower, run });
  const w = x1 - x0 - 2 * run, d = z1 - z0 - 2 * run;
  if (w >= d) g.wedge({ w, d, h: upper, x: (x0 + x1) / 2, z: (z0 + z1) / 2, y: y + lower, hip: d * 0.5, open: 'b' });
  else {
    g.push().at((x0 + x1) / 2, y + lower, (z0 + z1) / 2).rotY(90);
    g.wedge({ w: d, d: w, h: upper, hip: w * 0.5, open: 'b' });
    g.pop();
  }
}

/** A small princely crown: a band, four arches, a ball and a cross. */
function crown(g, s) {
  g.cyl({ r: 0.45 * s, r2: 0.5 * s, h: 0.35 * s, segments: g.seg(12, 8, 6) });
  if (g.far) return;
  for (let i = 0; i < 4; i++) {
    g.push().rotY(i * 45);
    g.tube({ path: [[-0.47 * s, 0.35 * s, 0], [-0.3 * s, 0.75 * s, 0], [0, 0.85 * s, 0], [0.3 * s, 0.75 * s, 0], [0.47 * s, 0.35 * s, 0]], r: 0.04 * s, segments: 4 });
    g.pop();
  }
  g.ball({ r: 0.12 * s, y: 0.95 * s, segments: 8, rings: 5 });
  g.box({ w: 0.05 * s, h: 0.4 * s, d: 0.05 * s, y: 1.0 * s });
  g.box({ w: 0.25 * s, h: 0.05 * s, d: 0.05 * s, y: 1.25 * s });
}

export function build(k, env) {
  const g = k.geo(env);
  const wall = k.M.plaster('#E3B85A');
  const white = k.M.plaster('#F1EDE2');
  const roof = k.M.roof('#7A4034');
  const r = ringOf(env);
  const W = { w: 1.25, h: 2.3, sill: 0.95, surround: { type: 'architrave', w: 0.16 }, bars: [2, 4], lit: 0.3 };
  g.flood(1);
  g.facade({
    path: r,
    closed: true,
    y: 0,
    bay: 3.4,
    plinth: { h: PLINTH, proj: 0.1, mat: k.M.plaster('#B89A60') },
    storeys: [
      { h: 4.2, mat: wall, window: { ...W, h: 2.0, sill: 1.0 }, belt: { h: 0.3, proj: 0.12 } },
      { h: 4.4, mat: wall, window: { ...W, h: 2.5 }, belt: { h: 0.3, proj: 0.12 } },
      { h: 3.8, mat: wall, window: { ...W, h: 2.1, sill: 0.8 } },
    ],
    trimMat: white,
    orders: !g.near ? [] : [0, 1, 2].map((s) => ({ order: 'tuscan', type: 'pilaster', d: 0.45, from: s, to: s })),
    cornice: { h: 0.7, proj: 0.5 },
  });
  // roofs: the main block, the two back wings, the small back projection
  g.mat(roof).flood(0.35);
  g.prism({ pts: r, y0: CORNICE - 0.1, y1: CORNICE, sides: false, bottom: false });
  mansard(g, -20.1, 20.2, 2.7, 18.7, CORNICE);
  mansard(g, -32.6, -19.0, -21.8, 2.6, CORNICE);
  mansard(g, 19.7, 33.0, -22.0, 2.9, CORNICE);
  g.flood(1);
  // curved gables with princely crowns over the end bays of the river front
  const gable = g.far ? [[-3.7, 0], [3.7, 0], [2.6, 2.4], [0.8, 4.6], [-0.8, 4.6], [-2.6, 2.4]] : curlyGableOutline(7.4, 4.6, g.near ? 10 : 6);
  for (const cx of [-16.35, 16.05]) {
    g.push().at(cx, CORNICE, 21.45);
    g.mat(wall);
    g.extrude({ pts: gable, z0: -(21.45 - 12), z1: -0.05 });
    if (!g.far) {
      g.mat(white);
      gableMoulding(g, gable, -0.05, 0.22);
      g.withLod('mid', () => g.window({ w: 1.3, h: 1.4, x: 0, y: 1.2, z: -0.05, head: 'round', surround: 'band', bars: [2, 2], lit: 0.2 }));
    }
    g.mat(k.M.gold);
    g.push().at(0, 4.6, -0.6);
    crown(g, 1.3);
    g.pop();
    g.pop();
  }
  // the porch: four columns carrying a balcony with an iron railing
  const pz = 18.7, px = -0.3;
  g.mat(white);
  for (const dx of [-3.3, -1.1, 1.1, 3.3]) g.column({ order: 'tuscan', h: 4.2, d: 0.48, x: px + dx, y: PLINTH, z: pz + 2.4 });
  g.mat(wall);
  g.box({ w: 8.4, h: 0.45, d: 3.0, x: px, y: PLINTH + 4.2, z: pz + 1.5 });
  if (!g.far) {
    g.mat(k.M.iron);
    g.tube({ path: [[px - 4.1, PLINTH + 5.65, pz + 0.1], [px - 4.1, PLINTH + 5.65, pz + 2.95], [px + 4.1, PLINTH + 5.65, pz + 2.95], [px + 4.1, PLINTH + 5.65, pz + 0.1]], r: 0.04, segments: 4 });
    for (let i = 0; i <= 16; i++) g.box({ w: 0.03, h: 1.0, d: 0.03, x: px - 4.1 + (8.2 * i) / 16, y: PLINTH + 4.65, z: pz + 2.95 });
    g.mat(k.M.granitePink);
    g.stairs({ w: 6.4, n: 3, rise: 0.2, run: 0.35, x: px, y: 0, z: pz + 4.0 });
  }
  return g;
}

export function collision(c, env) {
  const r = ringOf(env);
  c.ring(r, 0, CORNICE);
  c.floor(r, CORNICE);
  for (const dx of [-3.3, -1.1, 1.1, 3.3]) c.cylinder({ x: -0.3 + dx, z: 21.1, r: 0.3, n: 8, y0: 0, y1: 4.8 });
}
