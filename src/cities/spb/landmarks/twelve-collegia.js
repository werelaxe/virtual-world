/**
 * Здание Двенадцати коллегий (D. Trezzini, 1722–1742; Petrine Baroque), now the St Petersburg University. Dossier
 * docs/style/landmarks.md §4.2 (Vasilievsky Island, University Embankment).
 *
 * Local frame: origin in the middle of the OSM outline of relation 3170387; +z = azimuth 61° (the main front, onto
 * Mendeleevskaya Line), +x = 331° (northwards, away from the Neva: the 25 m end at x = −198 is the one on the
 * embankment).
 *
 * The outline is followed as mapped (kit order): twelve sections of ≈ 32.5 m, each with a centre bay of three
 * windows stepped ≈ 1.8 m forward; the west gallery is the long straight back wall. Each section gets its own
 * hipped roof and a curved Baroque gable over its centre bay; red-brown wall `#B5533C`, all trim white.
 * Heights [E]: three storeys, cornice ≈ 14.8 m, roof ridges ≈ 20 m (OSM 17.4 m for the whole).
 */
import { curlyGableOutline, gableMoulding } from '../../../world/landmark/ext/neva-north/baroque.js';

const ID = -3170387;
const CENTRES = [-176.6, -141.9, -109.2, -77.0, -44.4, -11.9, 20.6, 52.4, 84.7, 116.7, 149.6, 181.6];
const X0 = -197.9, X1 = 198.2;
const PLINTH = 0.6, WALL = 14.0, CORNICE = 14.8, ROOF_H = 5.2;

export const meta = {
  id: 'twelve-collegia',
  name: 'Здание Двенадцати коллегий',
  replaces: [ID],
  at: { e: -921.2, n: 292.8 },
  facing: 61,
  ground: 'curb',
  radius: 200,
  height: 22,
  flood: { color: '#FFE2C0', strength: 0.8 },
  studio: { detail: [-176.6, 10, 14, 30, 20, 8] },
};

/** z of the main front (the recessed wall) and of the back at x: the outline is turned by 0.45°. */
const zFront = (x) => 11.0 - 0.0071 * x;
const zBack = (x) => -12.5 - 0.0077 * x;

/** The outline as mapped (kit order), from env.outline (twelve-collegia.osm.json). */
export function ring(env) {
  const o = env && env.outline ? env.outline(ID) : null;
  if (o && o.ring && o.ring.length > 8) return o.ring;
  // fallback: a plain rectangle
  return [[X1, zBack(X1)], [X0, zBack(X0)], [X0, zFront(X0) + 1], [X1, zFront(X1) + 1]];
}

export function build(k, env) {
  const g = k.geo(env);
  const wall = k.M.plaster('#B5533C');
  const white = k.M.plaster('#F1EDE2');
  const roof = k.M.roof('#6E7478');
  // at the far level the 1.8 m steps of the centre bays are dropped: a plain long block
  const r = g.far ? [[X1, zBack(X1)], [X0, zBack(X0)], [X0, zFront(X0) + 0.9], [X1, zFront(X1) + 0.9]] : ring(env);
  // which runs belong to the main front (they run towards +x with the outside to +z)
  const front = new Set();
  for (let i = 0; i < r.length; i++) {
    const a = r[i], b = r[(i + 1) % r.length];
    if (b[0] - a[0] > 3 && a[1] > 5) front.add(i);
  }
  const W = { w: 1.3, h: 2.5, sill: 1.0, surround: { type: 'architrave', w: 0.17 }, bars: [2, 4], lit: 0.35 };
  g.flood(0.9);
  g.facade({
    path: r,
    closed: true,
    y: 0,
    bay: 3.9,
    plinth: { h: PLINTH, proj: 0.1, mat: k.M.plaster('#8E3E2E') },
    storeys: [
      { h: 4.6, mat: wall, window: { ...W, h: 2.2, sill: 1.1 } },
      { h: 4.6, mat: wall, window: W },
      { h: 4.2, mat: wall, window: { ...W, h: 2.2, sill: 0.9 } },
    ],
    trimMat: white,
    order: g.near ? { order: 'tuscan', type: 'pilaster', d: 0.55, from: 0, to: 2, where: (j, bays, seg) => front.has(seg) } : undefined,
    cornice: { h: 0.8, proj: 0.55 },
  });
  g.mat(roof).flood(0.3);
  g.prism({ pts: r, y0: CORNICE - 0.12, y1: CORNICE, sides: false, bottom: false });
  // twelve hipped roofs, one per section, and the curved gable over each centre bay
  const bounds = [X0];
  for (let i = 0; i + 1 < CENTRES.length; i++) bounds.push((CENTRES[i] + CENTRES[i + 1]) / 2);
  bounds.push(X1);
  const gable = g.far ? [[-5.8, 0], [5.8, 0], [4.2, 2.4], [1.6, 4.4], [-1.6, 4.4], [-4.2, 2.4]] : curlyGableOutline(11.6, 4.4, g.near ? 10 : 6);
  for (let i = 0; i < CENTRES.length; i++) {
    const xa = bounds[i] + 0.25, xb = bounds[i + 1] - 0.25, xm = (xa + xb) / 2;
    const zf = zFront(xm) + 0.6, zb = zBack(xm) - 0.4;
    g.mat(roof);
    g.wedge({ w: xb - xa, h: ROOF_H, d: zf - zb, x: xm, y: CORNICE, z: (zf + zb) / 2, hip: 4.5, open: 'b' });
    // the gable: a block from the front of the centre bay into the roof
    const cz = zFront(CENTRES[i]) + 1.8;
    g.push().at(CENTRES[i], CORNICE, cz);
    g.mat(wall);
    g.extrude({ pts: gable, z0: -(cz - (zf + zb) / 2), z1: -0.05 });
    if (!g.far) {
      g.mat(white);
      gableMoulding(g, gable, -0.05, 0.24);
      g.withLod('mid', () => g.window({ w: 1.6, h: 1.6, x: 0, y: 1.0, z: -0.05, head: 'round', surround: 'band', bars: [2, 2], lit: 0.2 }));
    }
    g.pop();
  }
  g.flood(1);
  return g;
}

export function collision(c, env) {
  const r = ring(env);
  c.ring(r, 0, CORNICE);
  c.floor(r, CORNICE);
}
