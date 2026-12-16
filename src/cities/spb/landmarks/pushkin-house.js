/**
 * Здание Таможни (Пушкинский Дом) — the Customs House of the Exchange ensemble (G. Lucchini, 1829–1832 [K]),
 * Makarov Embankment 4, since 1927 the Institute of Russian Literature. Dossier docs/style/landmarks.md §3.11
 * "Flanking buildings": "the Customs House (Pushkin House, 93 × 37 m [M]) with an eight-column Ionic portico,
 * statues of Mercury, Neptune and Ceres on the pediment and a low dome on a drum. All pale yellow-grey `#DDD3B6`
 * with white." Seen from the Strelka up the Malaya Neva, beyond the North Warehouse (`north-warehouse`).
 *
 * Fitted to OSM 28566721 (`pushkin-house.osm.json`, 93.3 × 36.5 m, 17 m, hipped roof 4.5 m → eaves 12.5 m): the
 * front faces 18° (the Malaya Neva); a centre risalit 39.6 m wide steps 2.2 m forward and the portico's footprint
 * 26.4 × 3.5 m stands in front of its middle; two short wings at the back corners. The round OSM part 216655349
 * (⌀ 12 m, from 12.5 m) is the drum; OSM ends it at 16.7 m, below the roof's ridge (17 m), which would hide it: it is
 * raised to 19.2 m so the drum and its dome show over the roof as they do from the embankment [E].
 *
 * Section [E]: granite plinth 0.5 m, rusticated ground floor 4.0 m, main floor 4.6 m with pedimented windows,
 * upper floor 2.0 m with small windows, an entablature 1.4 m (eaves 12.5 m). The portico: a rusticated podium the
 * height of the ground floor with three arched doors, eight Ionic columns 6.6 m through the two upper floors, the
 * entablature in line with the building's, a pediment with Mercury on the apex and Neptune and Ceres on the
 * corners (pale stone [E]). The drum to 19.2 m with pilasters and windows, a low metal dome to 22.6 m.
 *
 * Local frame: origin = the centre of the OSM outline's box; +z = 18° (the river front), +x = 288°.
 */
const ID = 28566721;
const PLINTH = 0.5, S1 = 4.0, S2 = 4.6, S3 = 2.0, ENT = 1.4;
const EAVES = PLINTH + S1 + S2 + S3 + ENT; // 12.5
const PODIUM = PLINTH + S1; // 4.5
const COL_H = EAVES - ENT - PODIUM; // 6.6
const PX = 1.1, WALL_Z = 16.8, FRONT_Z = 20.3;
const DRUM = { x: 0.88, z: 4.01, r: 6.0, top: 19.2 };

export const meta = {
  id: 'pushkin-house',
  name: 'Пушкинский Дом (здание Таможни)',
  replaces: [ID],
  at: { e: -810, n: 640 },
  facing: 18,
  ground: 'curb',
  radius: 56,
  height: 23,
  flood: { color: '#FFE6C4', strength: 0.9 },
  studio: { detail: [PX, 8, FRONT_Z, 30, 20, 8] },
};

/** The walls: the OSM ring with the portico's footprint taken out (its wall runs at z = 16.8). */
const WALLS = [[46.6, -13.1], [42.5, -13.1], [42.5, -16.1], [33.5, -16.1], [33.5, -6.8], [20.9, -6.8], [20.9, -8.4], [-18.7, -8.5], [-18.7, -6.8], [-32.8, -6.8], [-32.8, -16.2], [-42, -16.2], [-42, -13.2], [-46, -13.2], [-46, 14.5], [-18.7, 14.6], [-18.8, 16.8], [20.9, 16.8], [20.9, 14.6], [47.2, 14.6]];
/** The eaves of the hipped roof: the walls without the small jogs. */
const ROOF = [[46.6, -13.1], [33.5, -13.1], [33.5, -8.5], [-32.8, -8.5], [-32.8, -13.2], [-46, -13.2], [-46, 14.5], [-18.7, 14.6], [-18.8, 16.8], [20.9, 16.8], [20.9, 14.6], [47.2, 14.6]];
const FAR_WALLS = [[46.6, -13.1], [33.5, -13.1], [33.5, -8.5], [-32.8, -8.5], [-32.8, -13.2], [-46, -13.2], [-46, 14.5], [47.2, 14.6]];

function palette(k) {
  const { KIND, PATTERN } = k;
  return {
    wall: k.mat(KIND.plaster, '#DDD3B6'),
    rustic: k.M.rustic('#D5CAAB', 0.5),
    white: k.mat(KIND.plaster, '#EEEAE0'),
    column: k.mat(KIND.plaster, '#E8E4D8'),
    granite: k.mat(KIND.stone, '#A8938B', { pattern: PATTERN.ashlar, param: 50 }),
    roof: k.M.roof('#6E7C77'),
    dome: k.mat(KIND.roof, '#7E8A86', { pattern: PATTERN.seams, param: 60 }),
    statue: k.mat(KIND.porous, '#C9C3B5'),
    door: k.M.wood('#4A3426'),
  };
}

export function build(k, env) {
  const g = k.geo(env);
  const Q = palette(k);
  g.flood(1);
  const W1 = { w: 1.5, h: 2.3, head: 'round', sill: 0.9, keystone: true, surround: { type: 'architrave', w: 0.15 }, lit: 0.3 };
  const W2 = { w: 1.5, h: 2.8, sill: 0.9, surround: { type: 'architrave', w: 0.18 }, pediment: 'triangle', lit: 0.35 };
  const W3 = { w: 1.5, h: 1.2, sill: 0.4, surround: { type: 'architrave', w: 0.15 }, lit: 0.3 };
  g.facade({
    path: g.far ? FAR_WALLS : WALLS,
    closed: true,
    y: 0,
    bay: 3.9,
    margin: 1.2,
    plinth: { h: PLINTH, proj: 0.1, mat: Q.granite },
    storeys: [
      { h: S1, mat: Q.rustic, window: W1, belt: { h: 0.3, proj: 0.12 } },
      { h: S2, mat: Q.wall, window: W2 },
      { h: S3, mat: Q.wall, window: W3 },
    ],
    trimMat: Q.white,
    cornice: { h: ENT, proj: 0.7, entablature: true },
  });
  g.mat(Q.roof).flood(0.35);
  g.prism({ pts: g.far ? FAR_WALLS : WALLS, y0: EAVES - 0.1, y1: EAVES, sides: false, bottom: false });
  g.roof({ path: ROOF, y: EAVES, h: 4.5, run: 6 });
  g.flood(1);
  portico(g, k, Q);
  dome(g, k, Q);
  return g;
}

/** The podium with three doors, eight Ionic columns, the entablature, the pediment and its three statues. */
function portico(g, k, Q) {
  const w = FRONT_Z - WALL_Z;
  g.mat(Q.rustic);
  g.box({ w: 26.4, h: PODIUM, d: w, x: PX, y: 0, z: WALL_Z + w / 2, open: 'bk' });
  if (!g.far) {
    g.mat(Q.white);
    g.box({ w: 26.6, h: 0.3, d: w + 0.1, x: PX, y: PODIUM - 0.3, z: WALL_Z + w / 2, open: 'bk' });
  }
  if (g.near) {
    for (const dx of [-6.6, 0, 6.6]) g.door({ w: 1.9, h: 3.3, x: PX + dx, y: 0, z: FRONT_Z, head: 'round', mat: Q.door, surround: { type: 'architrave', w: 0.2 } });
  }
  const depth = w - 0.45;
  if (g.far) {
    g.mat(Q.column);
    for (let i = 0; i < 8; i++) g.box({ w: 0.7, h: COL_H, d: 0.7, x: PX - 12.1 + (24.2 * i) / 7, y: PODIUM, z: WALL_Z + depth, open: 'tb' });
    g.mat(Q.white);
    g.box({ w: 26.4, h: ENT, d: w, x: PX, y: EAVES - ENT, z: WALL_Z + w / 2, open: 'k' });
    g.push().at(PX, EAVES, FRONT_Z).rotY(90);
    g.mat(Q.roof).flood(0.35);
    g.wedge({ w: w + 6, h: 3.4, d: 26.4, x: (w + 6) / 2, open: 'b' });
    g.flood(1);
    g.pop();
    return;
  }
  g.mat(Q.column);
  const p = g.portico({
    x: PX, y: PODIUM, z: WALL_Z,
    w: 24.2, n: 8, depth,
    order: 'ionic', h: COL_H, d: 0.76,
    steps: 0,
    entablature: { h: ENT },
    pediment: { rise: 3.4, tympanumMat: Q.wall, depth: w + 6 },
    roofMat: Q.roof,
    mat: Q.column,
  });
  // Mercury on the apex, Neptune and Ceres on the corners [S: dossier §3.11; poses E]
  const zf = WALL_Z + depth;
  g.mat(Q.statue).flood(1.1);
  g.withLod('mid', () => {
    g.push().at(PX, p.apex - 0.2, zf);
    g.figure({ h: 3.0, pose: { base: 'stand', armR: [150, 20, 10], armL: [20, 15, 40] }, robe: 'short', cloak: true, helmet: true, holdL: { type: 'staff', h: 0.55 }, plinth: 0.35 });
    g.pop();
    g.push().at(PX - 12.6, p.entTop, zf);
    g.figure({ h: 3.0, pose: { base: 'stand', armR: [160, 10, 5], armL: [25, 20, 30] }, robe: 'none', cloak: true, holdR: { type: 'spear', h: 1.1 }, plinth: 0.4 });
    g.pop();
    g.push().at(PX + 12.6, p.entTop, zf);
    g.figure({ h: 2.9, female: true, pose: { base: 'stand', armR: [30, 25, 70], armL: [20, 15, 40] }, robe: 'long', holdR: 'branch', plinth: 0.4 });
    g.pop();
  });
  g.flood(1);
}

/** The drum on the roof and its low dome. */
function dome(g, k, Q) {
  g.push().at(DRUM.x, 0, DRUM.z);
  const seg = g.seg(32, 14, 10);
  const h = DRUM.top - EAVES + 0.8; // the drum rises from inside the roof
  if (g.far) {
    g.mat(Q.wall);
    g.cyl({ r: DRUM.r, h, y: EAVES - 0.8, segments: seg, caps: false });
  } else {
    g.drum({
      r: DRUM.r, h, y: EAVES - 0.8, n: 12,
      window: { w: 1.1, h: 1.8, sill: 1.6, head: 'round', lit: 0.2 },
      pilasters: { order: 'tuscan', w: 0.55 },
      cornice: { h: 0.6, proj: 0.4 },
      mat: Q.wall, trimMat: Q.white,
    });
  }
  g.mat(Q.dome).flood(0.6);
  g.dome({ type: 'hemisphere', r: DRUM.r + 0.2, h: 3.4, y: DRUM.top, segments: seg });
  g.flood(1);
  g.pop();
}

export function collision(c) {
  c.ring(WALLS, 0, EAVES);
  c.box({ x: PX, z: (WALL_Z + FRONT_Z) / 2, w: 26.4, d: FRONT_Z - WALL_Z, y0: 0, y1: PODIUM });
}
