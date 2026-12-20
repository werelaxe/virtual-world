/**
 * Дом Вавельберга, the trading house of M. Wawelberg's bank (M. Peretyatkovich, 1911–1912), Nevsky 7–9 at the
 * corner of Malaya Morskaya. Dossier: docs/style/landmarks.md §4.3 (row "Wawelberg Bank", no id there):
 * a dark grey granite Venetian palazzo `#6B7778` [S:O]: two tiers of arcades, heavy rustication.
 *
 * Built on the OSM outline (`66233044`, a wedge 60 × 50 m). Street fronts: Nevsky (57.3 m), the cut corner
 * on the junction (18.9 m) and Malaya Morskaya (41 m); the west and south-west sides are party walls.
 * Proportions [E]: polished plinth 0.9 m; a ground-floor arcade of big round arches in rough rusticated
 * blocks, 6.2 m; a second arcade of smaller arches on colonnettes, 5.0 m; two upper storeys of square windows
 * in coursed ashlar; a heavy Florentine cornice on modillions at ≈ 21 m; a low hipped metal roof. Entrances in
 * the middle of the Nevsky front and of the corner front. Everything above the plinth is the one grey granite.
 *
 * Local frame: origin = the middle of the Nevsky front on the building line, facing 13.4 (+z = out onto
 * Nevsky, +x = west towards the Admiralty, −x = the corner of Malaya Morskaya; the wedge runs back to z = −50).
 */
import { hipBand } from '../../../world/landmark/ext/nevsky/roof.js';
import { offsetPath } from '../../../world/landmark/kit/facade.js';

export const meta = {
  id: 'wawelberg-bank',
  name: 'Дом Вавельберга',
  replaces: [66233044],
  at: { e: -79.22, n: -260.56 },
  facing: 13.4,
  ground: 'curb',
  radius: 45,
  height: 25,
  flood: { color: '#FFE6C8', strength: 0.9 },
  studio: { detail: [-14, 6, 10, -14, 9, 0] },
};

const OSM_ID = 66233044;
/** The street fronts, left to right seen from the street: Malaya Morskaya, the corner, Nevsky. */
const STREET = [[-1.22, -49.77], [-27.73, -18.53], [-28.64, 0.37], [28.65, -0.38]];
/** The party walls: west end of the Nevsky front round to the south tip. */
const PARTY = [[28.65, -0.38], [31.32, -21.8], [-1.22, -49.77]];
const SEG = { morskaya: 0, corner: 1, nevsky: 2 };
const LEVEL = { plinth: 0.9, arcade: 6.2, loggia: 5.0, upper: 4.4, attic: 4.0, cornice: 1.9, roof: 2.4 };
const WALL = LEVEL.plinth + LEVEL.arcade + LEVEL.loggia + LEVEL.upper + LEVEL.attic;
const EAVE = WALL + LEVEL.cornice;

function materials(k) {
  const K = k.KIND, P = k.PATTERN;
  return {
    rustic: k.mat(K.stone, '#646F70', { pattern: P.rustic, param: 62 }),
    ashlar: k.mat(K.stone, '#6B7778', { pattern: P.ashlar, param: 48 }),
    trim: k.mat(K.stone, '#737E7F'),
    plinth: k.mat(K.polished, '#4E5656'),
    party: k.mat(K.plaster, '#8B8F8C'),
    roof: k.mat(K.roof, '#5A6062', { pattern: P.seams, param: 55 }),
    door: k.mat(K.wood, '#3A2E24'),
    iron: k.mat(K.iron, '#262827'),
    bronze: k.mat(K.bronze, '#4A4535'),
  };
}

function windows() {
  return {
    arcade: { w: 3.0, h: 4.5, sill: 0.8, head: 'round', reveal: 0.45, bars: [3, 4], lit: 0.5, surround: false },
    loggia: { w: 2.3, h: 3.4, sill: 0.7, head: 'round', reveal: 0.35, bars: [2, 3], lit: 0.45, surround: { type: 'band', w: 0.16 } },
    upper: { w: 1.9, h: 2.5, sill: 1.0, head: 'flat', bars: [2, 3], lit: 0.45, surround: { type: 'architrave', w: 0.2 }, pediment: 'cornice' },
    attic: { w: 1.7, h: 1.9, sill: 0.9, head: 'flat', bars: [2, 2], lit: 0.4, surround: { type: 'band', w: 0.16 } },
  };
}

function streetFronts(g, k, M) {
  const W = windows();
  const f = g.facade({
    path: STREET,
    y: 0,
    bay: 4.4,
    margin: 1.4,
    segments: { [SEG.corner]: { bays: 3, margin: 1.6 }, [SEG.nevsky]: { bays: 13 }, [SEG.morskaya]: { bays: 9 } },
    plinth: { h: LEVEL.plinth, proj: 0.14, mat: M.plinth },
    storeys: [
      { h: LEVEL.arcade, mat: M.rustic, window: W.arcade, belt: { h: 0.75, proj: 0.32, entablature: true } },
      { h: LEVEL.loggia, mat: M.ashlar, window: W.loggia, belt: { h: 0.45, proj: 0.22 } },
      { h: LEVEL.upper, mat: M.ashlar, window: W.upper },
      { h: LEVEL.attic, mat: M.ashlar, window: W.attic },
    ],
    trimMat: M.trim,
    orders: [
      // the second arcade: colonnettes between its arches
      { order: 'tuscan', from: 1, to: 1, type: 'half', d: 0.48 },
    ],
    cornice: { h: LEVEL.cornice, proj: 1.5, entablature: true, modillions: true, dentils: true },
    each: ({ seg, bay, bays, storey }) => {
      const mid = bay === (bays - 1) / 2;
      if (storey === 0 && mid && (seg === SEG.nevsky || seg === SEG.corner)) {
        return { door: { w: 2.8, h: 4.6, head: 'round', leaves: 2, transom: 1.3, mat: M.door, panels: [1, 3], keystone: true } };
      }
      return undefined;
    },
  });
  if (!g.near) return f;
  const y0 = f.levels[0].y;
  f.segments.forEach((s, si) => {
    if (!s || !s.bays) return;
    const door = si === SEG.nevsky || si === SEG.corner ? (s.bays - 1) / 2 : -1;
    s.frame(() => {
      g.mat(M.rustic);
      s.centres.forEach((cx, i) => { if (i !== door) voussoirs(g, cx, y0 + W.arcade.sill + W.arcade.h - W.arcade.w / 2, W.arcade.w / 2); });
      if (door >= 0) portal(g, M, s.centres[door]);
    });
  });
  return f;
}

/** Rough granite voussoirs round a ground-floor arch (springing `y`, opening radius `r`): the heavy
 * rustication of a Florentine palazzo, with a taller keystone. Near only. */
function voussoirs(g, cx, y, r) {
  const n = 9, gap = 0.035, depth = 0.85;
  for (let i = 0; i < n; i++) {
    const a0 = Math.PI - (Math.PI * i) / n - gap, a1 = Math.PI - (Math.PI * (i + 1)) / n + gap;
    const R = r + depth + (i === (n - 1) / 2 ? 0.35 : 0);
    const pts = [
      [cx + Math.cos(a0) * r, y + Math.sin(a0) * r],
      [cx + Math.cos(a1) * r, y + Math.sin(a1) * r],
      [cx + Math.cos(a1) * R, y + Math.sin(a1) * R],
      [cx + Math.cos(a0) * R, y + Math.sin(a0) * R],
    ];
    g.extrude({ pts, z0: -0.02, z1: 0.14 });
  }
}

/** The entrance (near only): a deeper granite archivolt on two short columns and a pair of iron lanterns. */
function portal(g, M, cx) {
  const y = LEVEL.plinth;
  g.mat(M.trim);
  for (const s of [-1, 1]) {
    g.column({ order: 'tuscan', h: 3.6, d: 0.55, x: cx + s * 2.05, y, z: 0.42 });
    g.box({ w: 0.95, h: 0.5, d: 0.95, x: cx + s * 2.05, y: y + 3.6, z: 0.42 });
  }
  g.arch({ w: 4.1, rise: 2.05, thick: 0.5, depth: 0.6, x: cx, y: y + 4.1, z: 0.12 });
  g.mat(M.iron);
  for (const s of [-1, 1]) {
    const x = cx + s * 3.1;
    g.box({ w: 0.08, h: 0.08, d: 0.7, x, y: y + 3.9, z: 0.35 });
    g.box({ w: 0.36, h: 0.62, d: 0.36, x, y: y + 3.3, z: 0.72 });
  }
}

/** Party walls: plain plaster, no windows; the far level keeps them too. */
function partyWalls(g, M) {
  g.mat(M.party);
  g.wall({ path: PARTY, y: 0, h: WALL + 0.6 });
}

function roof(g, M, o) {
  const ring = o ? o.ring : [...STREET.slice(0, 3), ...PARTY];
  g.mat(M.roof);
  const ridge = offsetPath(ring, true, -7.5);
  hipBand(g, ring, ridge, EAVE - 0.05, EAVE + LEVEL.roof);
  // the flat top inside the ridge, wound to face up
  let top = ridge.map((p) => [p[0], EAVE + LEVEL.roof, p[1]]);
  let ny = 0;
  for (let i = 0; i < top.length; i++) {
    const a = top[i], b = top[(i + 1) % top.length];
    ny += (a[2] - b[2]) * (a[0] + b[0]);
  }
  if (ny < 0) top = top.reverse();
  g.face(top, { concave: true });
}

export function build(k, env) {
  const g = k.geo(env);
  const M = materials(k);
  const o = env.outline(OSM_ID);
  streetFronts(g, k, M);
  partyWalls(g, M);
  roof(g, M, o);
  return g;
}

export function collision(c) {
  c.ring([...STREET.slice(0, 3), ...PARTY], 0, EAVE);
}
