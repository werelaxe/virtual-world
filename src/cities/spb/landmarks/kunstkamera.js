/**
 * Кунсткамера (1718–1734, Mattarnovi, Gerbel, Chiaveri, Zemtsov; Petrine Baroque) on University Embankment.
 * Dossier docs/style/landmarks.md §3.12.
 *
 * Local frame: origin on the axis of symmetry (the tower) behind the river front; +z = azimuth 131° (the Neva
 * front, towards the Admiralty), +x = 41° (towards the Strelka).
 *
 * Plan fitted to the OSM outline of relation 3296328 (kunstkamera.osm.json): the historic block x = ±47.7, front
 * z = 27.7 (the end risalits 0.4 m proud, mirror-symmetric), the concave centre between the slanted sides of the
 * tower bay (z 29.5..31), the back wall with its stair projections exactly as mapped; the plain wing of 1887
 * behind the west half (x −47..−16, to z = −34.8) from the OSM ring.
 *
 * Heights (dossier estimates): a banded ground floor and two storeys under white pilasters, cornice 14.5 m,
 * hipped roofs over the wings to 18 m; curly Baroque gables over the end risalits. The tower (OSM parts 14–25 m and
 * 25–35 m): level 4 a square with chamfered corners and round-headed windows above a balustraded roof terrace, to
 * 25 m; level 5 the octagonal observatory to 31.5 m; a small ribbed dome, the lantern and the armillary sphere to
 * ≈ 40 m.
 */
import { curlyGableOutline, gableMoulding } from '../../../world/landmark/ext/neva-north/baroque.js';

const ID = -3296328;
const FRONT = 27.7, RISF = 28.1, HW = 47.7, RIS = 5.5;
const PLINTH = 0.5, CORNICE = 14.5, RIDGE = 18;
const BACK = 12.45, MIDZ = (RISF + BACK) / 2;
const TZ = 23.2; // tower axis
const L5 = 25, L5_TOP = 31.5;

export const meta = {
  id: 'kunstkamera',
  name: 'Кунсткамера',
  replaces: [ID],
  at: { e: -643.0, n: 291.5 },
  facing: 131,
  ground: 'curb',
  radius: 62,
  height: 40.5,
  flood: { color: '#FFF1DC', strength: 1.0 },
  studio: { detail: [0, 28, 26, 26, 10, 12] },
};

function palette(k) {
  return {
    wall: k.M.plaster('#93C0B4'),
    rustic: k.M.rustic('#93C0B4', 0.45),
    white: k.M.plaster('#F1EDE2'),
    plinth: k.mat(k.KIND.stone, '#9C9088', { pattern: k.PATTERN.ashlar, param: 50 }),
    roof: k.M.roof('#5F6468'),
    sphere: k.mat(k.KIND.iron, '#3B3A33'),
    gold: k.M.gold,
    door: k.M.wood('#4A3426'),
    wing: k.M.plaster('#9DC3B8'),
  };
}

/** The plan ring of the historic block in kit order (outside on the side of (−dz, dx)). */
export function mainRing() {
  return [
    [-HW, RISF], [-HW + RIS, RISF], [-HW + RIS, FRONT], [-7.6, FRONT], [-5.9, 30.95], [-2.0, 29.5], [2.0, 29.5], [5.9, 30.95], [7.6, FRONT],
    [HW - RIS, FRONT], [HW - RIS, RISF], [HW, RISF],
    // the back as mapped
    [HW, 12.4], [13.9, 12.45], [13.9, 11.13], [6.93, 11.15], [5.09, 9.0], [0.88, 10.64], [0.67, 8.45], [-1.87, 8.64], [-1.91, 10.55],
    [-6.12, 9.22], [-8.2, 12.65], [-10.1, 12.67], [-10.1, 10.81], [-14.35, 10.83], [-14.35, 12.58], [-32.53, 12.68], [-32.54, 10.96],
    [-34.94, 10.97], [-34.94, 12.41], [-37.38, 12.42], [-HW, BACK],
  ];
}
const SEG_FRONT = new Set([0, 2, 3, 4, 5, 6, 7, 8, 10, 11, 32]);

/** The wing of 1887 from the OSM ring, in kit order; its top edge tucked under the back wall of the block. */
export function wingRing() {
  return [
    [-36.72, -34.78], [-46.04, 8.86], [-46.78, 8.83], [-46.95, 12.2], [-37.3, 12.2], [-36.56, 7.45], [-25.09, 7.58], [-24.03, 3.83],
    [-26.42, 3.66], [-24.17, -4.84], [-22.67, -4.53], [-21.68, -8.75], [-23.39, -9.2], [-18.86, -26.94], [-16.86, -26.53], [-15.86, -32.06],
  ];
}

export function build(k, env) {
  const g = k.geo(env);
  const Q = palette(k);
  g.flood(1);
  mainBlock(g, k, Q);
  wing(g, k, Q);
  tower(g, k, Q);
  return g;
}

function mainBlock(g, k, Q) {
  const W2 = { w: 1.3, h: 2.4, sill: 1.0, head: 'flat', surround: { type: 'architrave', w: 0.18 }, bars: [2, 4], lit: 0.3 };
  const W3 = { ...W2, h: 1.9, sill: 0.8, bars: [2, 3] };
  const path = mainRing();
  g.facade({
    path,
    closed: true,
    y: 0,
    bay: 3.8,
    plinth: { h: PLINTH, proj: 0.1, mat: Q.plinth },
    storeys: [
      { h: 5.0, mat: Q.rustic, window: { w: 1.3, h: 2.3, sill: 1.5, head: 'segment', surround: 'band', bars: [2, 3], lit: 0.25 }, belt: { h: 0.35, proj: 0.18 } },
      { h: 4.4, mat: Q.wall, window: W2 },
      { h: 3.7, mat: Q.wall, window: W3 },
    ],
    segments: { 0: { bays: 1 }, 2: { bays: 9 }, 3: { bays: 1 }, 4: { bays: 1 }, 5: { bays: 1 }, 6: { bays: 1 }, 7: { bays: 1 }, 8: { bays: 9 }, 10: { bays: 1 }, 31: { blank: true } },
    trimMat: Q.white,
    order: { order: 'tuscan', from: 1, to: 2, type: 'pilaster', d: 0.62, where: (j, bays, seg) => SEG_FRONT.has(seg) },
    cornice: { h: 0.9, proj: 0.65 },
    each: ({ seg, storey }) => {
      if (seg === 5 && storey === 0) return { door: { w: 2.2, h: 3.9, head: 'round', mat: Q.door, surround: { type: 'architrave', w: 0.3 }, keystone: true } };
      if (seg === 5 && storey === 1) return { ...W2, w: 1.5, h: 3.0, head: 'round', keystone: true };
      return undefined;
    },
  });
  // a flat lid at the cornice over the whole block (the terrace round the tower), then the wing roofs
  g.mat(Q.roof).flood(0.35);
  g.prism({ pts: path, y0: CORNICE - 0.15, y1: CORNICE, sides: false, bottom: false });
  for (const s of [-1, 1]) {
    const x0 = 8.6, x1 = HW + 0.35;
    g.wedge({ w: x1 - x0, h: RIDGE - CORNICE, d: RISF - BACK + 0.9, x: (s * (x0 + x1)) / 2, y: CORNICE, z: MIDZ, hip: 3.2, open: 'b' });
  }
  g.flood(1);
  // the curly gables over the end risalits: a block from the front to the ridge, the outline in front
  const gh = RIDGE - CORNICE + 0.9;
  const out = curlyGableOutline(RIS - 0.2, gh, g.near ? 10 : g.mid ? 6 : 3);
  for (const s of [-1, 1]) {
    g.push().at(s * (HW - RIS / 2), CORNICE, RISF);
    g.mat(Q.wall);
    g.extrude({ pts: out, z0: -(RISF - MIDZ), z1: -0.05 });
    if (g.near) {
      g.mat(Q.white);
      gableMoulding(g, out, -0.05, 0.24);
      g.withLod('mid', () => g.window({ w: 1.0, h: 1.3, x: 0, y: 1.0, z: -0.05, head: 'round', surround: 'band', bars: [1, 2], lit: 0.1 }));
    }
    g.pop();
  }
  // a balustrade along the front of the terrace at the foot of the tower
  if (g.near) {
    g.mat(Q.white);
    g.balustrade({ path: [[-7.6, FRONT - 0.3], [-5.95, 30.65], [-2.0, 29.2], [2.0, 29.2], [5.95, 30.65], [7.6, FRONT - 0.3]], y: CORNICE, h: 0.95, pedestals: 0 });
    g.balustrade({ path: [[8.3, FRONT - 0.3], [8.3, 12.9]], y: CORNICE, h: 0.95, pedestals: 0 });
    g.balustrade({ path: [[-8.3, 12.9], [-8.3, FRONT - 0.3]], y: CORNICE, h: 0.95, pedestals: 0 });
  }
}

function wing(g, k, Q) {
  const path = wingRing();
  g.facade({
    path,
    closed: true,
    y: 0,
    bay: 3.6,
    plinth: { h: PLINTH, proj: 0.08, mat: Q.plinth },
    storeys: [
      { h: 4.4, mat: Q.wing, window: { w: 1.3, h: 2.2, sill: 1.2, surround: 'band', lit: 0.3 } },
      { h: 4.0, mat: Q.wing, window: { w: 1.3, h: 2.3, sill: 0.9, surround: 'band', lit: 0.3 } },
      { h: 3.6, mat: Q.wing, window: { w: 1.3, h: 2.0, sill: 0.8, surround: 'band', lit: 0.3 } },
    ],
    segments: { 3: { blank: true } },
    trimMat: Q.white,
    cornice: { h: 0.6, proj: 0.4 },
  });
  g.roof({ path, y: PLINTH + 12.0 + 0.6, h: 2.0, run: 4.5, mat: Q.roof });
}

/** The tower: level 4 (chamfered square), level 5 (octagon), the dome, the lantern and the armillary sphere. */
function tower(g, k, Q) {
  g.push().at(0, 0, TZ);
  // level 4: from below the roof terrace to 25 m
  const a = 4.9, c = 1.25;
  const sq = [[-a + c, a], [a - c, a], [a, a - c], [a, -a + c], [a - c, -a], [-a + c, -a], [-a, -a + c], [-a, a - c]];
  const y4 = CORNICE - 0.6;
  g.facade({
    path: sq,
    closed: true,
    y: y4,
    plinth: { h: 0.9, proj: 0.12, mat: Q.white },
    storeys: [{ h: L5 - 0.8 - y4 - 0.9, mat: Q.wall, window: { w: 1.6, h: 4.2, sill: 2.3, head: 'round', surround: 'band', bars: [2, 5], lit: 0.15, keystone: true } }],
    segments: { 0: { bays: 1 }, 1: { blank: true }, 2: { bays: 1 }, 3: { blank: true }, 4: { bays: 1 }, 5: { blank: true }, 6: { bays: 1 }, 7: { blank: true } },
    trimMat: Q.white,
    order: { order: 'tuscan', type: 'pilaster', d: 0.55, from: 0, to: 0, pair: true, gap: 0.5, where: (j, bays, seg) => seg % 2 === 0 },
    cornice: { h: 0.8, proj: 0.5 },
  });
  // the roof of level 4 round the foot of level 5
  g.mat(Q.roof).flood(0.4);
  g.prism({ pts: sq, y0: L5 - 0.05, y1: L5 + 0.1, sides: false, bottom: false });
  g.flood(1);
  // level 5: the octagonal observatory
  const ap = 3.6, R = ap / Math.cos(Math.PI / 8);
  const oct = [];
  for (let i = 0; i < 8; i++) {
    const t = ((112.5 - 45 * i) * Math.PI) / 180;
    oct.push([R * Math.cos(t), R * Math.sin(t)]);
  }
  g.facade({
    path: oct,
    closed: true,
    y: L5,
    plinth: { h: 0.6, proj: 0.1, mat: Q.white },
    storeys: [{ h: L5_TOP - L5 - 0.6 - 0.6, mat: Q.wall, window: { w: 1.25, h: 3.3, sill: 0.9, head: 'round', surround: 'band', bars: [2, 4], lit: 0.15 } }],
    segments: { 0: { bays: 1 }, 1: { bays: 1 }, 2: { bays: 1 }, 3: { bays: 1 }, 4: { bays: 1 }, 5: { bays: 1 }, 6: { bays: 1 }, 7: { bays: 1 } },
    trimMat: Q.white,
    order: { order: 'tuscan', type: 'pilaster', d: 0.36, from: 0, to: 0, where: (j) => j === 0 },
    cornice: { h: 0.6, proj: 0.4 },
  });
  // the ribbed dome, the lantern and the armillary sphere
  const dy = L5_TOP;
  g.mat(Q.roof).flood(0.6);
  g.prism({ pts: oct, y0: dy - 0.05, y1: dy + 0.05, sides: false, bottom: false });
  g.dome({ r: R * 0.97, h: 3.1, y: dy, sides: 8, top: 0.7, ribs: 8, ribPhase: 22.5, ribMat: Q.white, ribW: 0.09 });
  g.mat(Q.white).flood(1);
  g.cyl({ r: 0.72, h: 1.5, y: dy + 3.0, sides: 8 });
  if (g.near) {
    g.mat(Q.roof);
    for (let i = 0; i < 8; i++) {
      g.push().rotY(i * 45);
      g.box({ w: 0.36, h: 0.9, d: 0.05, z: 0.7, y: dy + 3.3, open: 'kb' });
      g.pop();
    }
  }
  g.mat(Q.roof);
  g.dome({ r: 0.85, h: 0.55, y: dy + 4.5, sides: 8 });
  armillary(g, Q, dy + 5.0);
  g.pop();
}

/** The armillary sphere ≈ 2.5 m across on a short stem: dark rings with gilded bands. Origin = foot of the stem. */
function armillary(g, Q, y) {
  const R = 1.25, cy = y + 0.75 + R;
  g.mat(Q.sphere);
  g.cyl({ r: 0.12, r2: 0.07, h: 0.75 + 0.1, y, segments: 6 });
  if (g.far) {
    g.ball({ r: R * 0.8, y: cy, segments: 6, rings: 4 });
    return;
  }
  if (!g.near) {
    // from the far bank: still an open globe of rings, not a dark ball
    for (const deg of [0, 90]) {
      g.push().at(0, cy, 0).rotY(deg).rotX(90);
      g.torus({ R, r: 0.08, segments: 10, tube: 3 });
      g.pop();
    }
    g.mat(Q.gold);
    g.torus({ R: R * 1.01, r: 0.1, y: cy, segments: 10, tube: 3 });
    g.push().at(0, cy, 0).rotX(23.5);
    g.torus({ R: R * 0.99, r: 0.12, segments: 10, tube: 3 });
    g.pop();
    return;
  }
  const seg = g.seg(28, 14, 8), tube = g.near ? 4 : 3;
  // meridians
  for (const deg of [0, 45, 90, 135]) {
    g.push().at(0, cy, 0).rotY(deg).rotX(90);
    g.torus({ R, r: 0.045, segments: seg, tube });
    g.pop();
  }
  // equator, the tropics and the tilted ecliptic band, gilded
  g.mat(Q.gold);
  g.torus({ R: R * 1.01, r: 0.06, y: cy, segments: seg, tube });
  for (const s of [-1, 1]) {
    const yy = s * R * 0.4;
    g.torus({ R: Math.sqrt(R * R - yy * yy), r: 0.035, y: cy + yy, segments: seg, tube });
  }
  g.push().at(0, cy, 0).rotX(23.5);
  g.torus({ R: R * 0.99, r: 0.1, segments: seg, tube });
  g.pop();
  g.ball({ r: 0.2, y: cy, segments: 8, rings: 5 });
  g.push().at(0, cy, 0).rotX(23.5);
  g.cyl({ r: 0.03, h: 2 * R + 0.6, y: -R - 0.3, segments: 4 });
  g.pop();
  g.ball({ r: 0.09, y: cy + R + 0.32, segments: 6, rings: 4 });
}

/** Solid parts for the player: the block, the wing, the tower. */
export function collision(c) {
  c.ring(mainRing(), 0, CORNICE);
  c.floor(mainRing(), CORNICE);
  c.ring(wingRing(), 0, 13);
  c.floor(wingRing(), 13.1);
  for (const s of [-1, 1]) {
    c.box({ x: (s * (8.6 + HW + 0.35)) / 2, z: MIDZ, w: HW + 0.35 - 8.6, d: RISF - BACK + 0.6, y0: CORNICE, y1: RIDGE - 1.2 });
  }
  c.box({ x: 0, z: TZ, w: 9.8, d: 9.8, y0: CORNICE - 0.6, y1: L5 });
  c.cylinder({ x: 0, z: TZ, r: 3.8, y0: L5, y1: L5_TOP + 3 });
}
