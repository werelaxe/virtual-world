/**
 * Здание Академии наук (G. Quarenghi, 1783–1789), University Embankment 5, between the Kunstkamera and the Twelve
 * Collegia. Dossier docs/style/landmarks.md §4.2: "severe yellow block; eight-column Ionic portico with a pediment
 * on a granite stair with two side flights".
 *
 * Fitted to OSM 28566714 (`academy-of-sciences.osm.json`, 100.8 × 21 m): the river front (+z) has a centre
 * risalit 34.8 m wide stepping 3.5 m forward (x −18.7..16.1) and two end blocks 19–21 m wide; the portico stands on
 * the risalit's middle. Heights [E]: a rusticated basement 3.4 m, the main floor 5.4 m, the upper floor 4.0 m, the
 * cornice at 13.6 m (OSM gives 12.8 m and a hipped roof of 4.2 m); the portico of eight Ionic columns 8.4 m tall on a
 * granite podium at the main-floor level, the entablature and the pediment, reached by two flights running along
 * the front from both ends of the podium. Wall `#E6C680` [E] (the dossier says yellow), trim white, roof grey
 * metal.
 *
 * Local frame: origin = the middle of the OSM outline; +z = 146° (the river front), +x = 56° (towards the
 * Kunstkamera).
 */
const ID = 28566714;
const BASE = 3.4;
const CORNICE = 13.6;
const PX = -1.3; // the portico's axis
const FRONT = 12.09; // the risalit's face
const COLS = 8, SPACING = 3.45, COL_D = 0.95, COL_H = 8.4;
const PODIUM_W = (COLS - 1) * SPACING + 3.4;
const PODIUM_D = 3.6;

export const meta = {
  id: 'academy-of-sciences',
  name: 'Академия наук',
  replaces: [ID],
  at: { e: -718, n: 205 },
  facing: 146,
  ground: 'curb',
  radius: 54,
  height: 22,
  flood: { color: '#FFE2B8', strength: 1.0 },
  studio: { detail: [PX, 8, FRONT, 30, 20, 8] },
};

function palette(k) {
  const { KIND, PATTERN } = k;
  return {
    wall: k.mat(KIND.plaster, '#E6C680'),
    rustic: k.M.rustic('#DDBC74', 0.55),
    white: k.mat(KIND.plaster, '#F0EBDF'),
    granite: k.mat(KIND.stone, '#A8938B', { pattern: PATTERN.ashlar, param: 30 }),
    roof: k.mat(KIND.roof, '#5E6A66'),
  };
}

function ringOf(env) {
  const o = env && env.outline ? env.outline(ID) : null;
  if (o && o.ring && o.ring.length >= 8) return o.ring;
  return [[-50.8, -8.65], [-31.0, -8.75], [-31.0, -7.3], [29.0, -7.77], [29.0, -9.23], [50.0, -9.4], [50.1, 9.5], [29.1, 9.66], [29.1, 8.25], [16.05, 8.36], [16.08, 11.82], [-18.7, 12.09], [-18.7, 8.64], [-31.5, 8.74], [-31.5, 10.13], [-50.7, 10.24]];
}

export function build(k, env) {
  const g = k.geo(env);
  const Q = palette(k);
  g.flood(1);
  const ring = g.far ? [[-50.8, -9.0], [50.1, -9.0], [50.1, 9.6], [16.1, 9.6], [16.1, 12.0], [-18.7, 12.0], [-18.7, 9.6], [-50.8, 9.6]] : ringOf(env);
  const W = { w: 1.6, h: 2.9, surround: { type: 'architrave', w: 0.2 }, lit: 0.3 };
  g.facade({
    path: ring,
    closed: true,
    y: 0,
    bay: 4.3,
    margin: 1.4,
    plinth: { h: 0.6, proj: 0.12, mat: Q.granite },
    storeys: [
      { h: BASE - 0.6, mat: Q.rustic, window: { ...W, w: 1.4, h: 1.5, sill: 0.6 }, belt: { h: 0.35, proj: 0.15 } },
      { h: 5.4, mat: Q.wall, window: { ...W, h: 3.3, sill: 1.1, pediment: 'triangle' }, belt: { h: 0.3, proj: 0.1 } },
      { h: 4.0, mat: Q.wall, window: { ...W, h: 2.1, sill: 0.9 } },
    ],
    trimMat: Q.white,
    cornice: { h: CORNICE - BASE - 9.4, proj: 0.7 },
  });
  // the roofs: a lid on the walls and a low hipped roof over the main block
  g.mat(Q.roof).flood(0.4);
  g.prism({ pts: ring, y0: CORNICE - 0.1, y1: CORNICE, sides: false, bottom: false });
  g.roof({ path: [[-50.6, 9.4], [49.9, 9.4], [49.9, -8.6], [-50.6, -8.6]], y: CORNICE, h: 3.6, run: 7 });
  g.flood(1);
  portico(g, k, Q);
  return g;
}

/** The podium with its two side flights, eight Ionic columns, the entablature and the pediment. */
function portico(g, k, Q) {
  const x0 = PX - PODIUM_W / 2, x1 = PX + PODIUM_W / 2;
  const zc = FRONT + PODIUM_D / 2;
  // the granite podium at the level of the main floor
  g.mat(Q.granite);
  g.box({ w: PODIUM_W, h: BASE, d: PODIUM_D, x: PX, y: 0, z: zc });
  if (!g.far) {
    g.mat(Q.white);
    g.box({ w: PODIUM_W + 0.2, h: 0.25, d: PODIUM_D + 0.2, x: PX, y: BASE - 0.25, z: zc });
  }
  // the two flights running along the front, climbing towards the podium
  const n = g.near ? 18 : 6, rise = BASE / n, L = 18 * 0.34, run = L / n;
  g.mat(Q.granite);
  for (const s of [-1, 1]) {
    const xe = s < 0 ? x0 : x1;
    if (g.far) continue;
    g.push().at(xe + s * L, 0, zc).rotY(s < 0 ? -90 : 90);
    g.stairs({ w: PODIUM_D - 0.6, n, rise, run, x: 0, y: 0, z: 0 });
    g.pop();
    // a low granite cheek wall on the outer side of each flight
    if (g.near) {
      g.box({ w: L, h: 0.9, d: 0.4, x: xe + s * L / 2, y: 0, z: FRONT + PODIUM_D - 0.2 });
    }
  }
  // the columns
  g.mat(Q.white);
  const zcol = FRONT + PODIUM_D - 1.1;
  for (let i = 0; i < COLS; i++) {
    const x = PX + (i - (COLS - 1) / 2) * SPACING;
    if (g.far) g.cyl({ r: COL_D / 2, r2: COL_D * 0.43, h: COL_H, x, y: BASE, z: zcol, segments: 6, caps: false });
    else if (g.mid) g.cyl({ r: COL_D / 2, r2: COL_D * 0.43, h: COL_H, x, y: BASE, z: zcol, segments: 10, caps: false });
    else g.column({ order: 'ionic', h: COL_H, d: COL_D, x, y: BASE, z: zcol });
  }
  // the entablature from the columns back to the wall, the pediment over it
  const eY = BASE + COL_H, eH = CORNICE - eY;
  const depth = zcol + 0.8 - FRONT;
  if (g.near) {
    g.entablature({ w: PODIUM_W - 1.6, y: eY, h: eH, order: 'ionic', x: PX, z: zcol + 0.6, proj: 0.5, depth });
  } else {
    g.box({ w: PODIUM_W - 1.4, h: eH, d: depth, x: PX, y: eY, z: FRONT + depth / 2 });
  }
  g.push().at(PX, CORNICE, zcol + 0.6);
  g.pediment({ w: PODIUM_W - 1.2, rise: 3.4, type: 'triangle', y: 0, z: 0, depth: depth + 1.2, tympanumMat: Q.wall });
  g.pop();
}

export function collision(c, env) {
  c.ring(ringOf(env), 0, CORNICE);
  const x0 = PX - PODIUM_W / 2, x1 = PX + PODIUM_W / 2;
  c.box({ x: PX, z: FRONT + PODIUM_D / 2, w: PODIUM_W, d: PODIUM_D, y0: 0, y1: BASE });
  const len = 18 * 0.34;
  // the flights: ramps up to the podium from both ends
  c.ramp([x0 - len, 0, FRONT + 0.3], [x0, BASE, FRONT + 0.3], [x0, BASE, FRONT + PODIUM_D - 0.3], [x0 - len, 0, FRONT + PODIUM_D - 0.3]);
  c.ramp([x1, BASE, FRONT + 0.3], [x1 + len, 0, FRONT + 0.3], [x1 + len, 0, FRONT + PODIUM_D - 0.3], [x1, BASE, FRONT + PODIUM_D - 0.3]);
}
