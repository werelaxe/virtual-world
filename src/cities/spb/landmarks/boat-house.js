/**
 * Ботный дом — the Boat House in the Peter and Paul Fortress (A. Vist, 1762–1766 [S:W]), built on Cathedral Square
 * for Peter I's little boat, "the grandfather of the Russian fleet". Dossier docs/style/landmarks.md §4.1 (Inside):
 * "a small yellow-and-white pavilion beside the cathedral; on the roof a statue of a woman with an oar".
 *
 * Fitted to OSM -8857004 (`boat-house.osm.json`, 16.8 × 15 m, roof top 8.1 m): a square with its corners cut, the
 * 10 m faces towards 156° (the front, with the door) and 336°, the 7 m faces towards 66° (the cathedral) and 246°.
 * [E] for the rest: a granite plinth, walls to 6.0 m with one tall round-headed opening in the middle of each face,
 * white rusticated quoins on the cut corners, a moulded cornice, urns over the corners, a hipped roof of grey metal
 * in two pitches to 9.7 m (OSM 8.1 m left the roof a flat lid under the statue) carrying a square pedestal and the
 * allegory of Navigation, a standing woman with an oar.
 *
 * Local frame: origin = the centre of the OSM outline; +z = 156° (the front), +x = 66°.
 */
const ID = -8857004;
const PLINTH = 0.4, WALL = 5.6, CORNICE = 0.6;
const EAVES = PLINTH + WALL + CORNICE; // 6.6
const ROOF1 = 2.2, ROOF2 = 0.9, RUN1 = 3.6, RUN2 = 1.9; // two pitches, the upper one steeper [E]
const ROOF_TOP = EAVES + ROOF1 + ROOF2, PED = 1.5;

export const meta = {
  id: 'boat-house',
  name: 'Ботный дом',
  replaces: [ID],
  at: { e: -24.4, n: 1258.2 },
  facing: 156,
  ground: 'curb',
  radius: 14,
  height: 12.5,
  flood: { color: '#FFE2B8', strength: 1.0 },
  studio: { detail: [0, 5, 7.5, 12, 8, 6] },
};

/** The OSM ring (kit order), the fallback when the sidecar is missing. */
const RING = [[-8.3, -4], [-8.5, 3.1], [-7, 3.1], [-5.2, 5.1], [-5.3, 7.3], [4.9, 7.6], [5, 5], [6.5, 3.6], [8.2, 3.7], [8.5, -3.4], [6.8, -3.5], [5.3, -5.2], [5.4, -7.3], [-4.8, -7.7], [-4.9, -5.8], [-6.9, -3.9]];
/**
 * The roof's eaves: the octagon of the four sides and the lines of the four cut corners (the little returns at
 * each corner stand outside it and get the flat lid). Kit order; every second edge is a cut corner.
 */
const EAVE_RING = [[-8.3, -2.6], [-8.45, 1.5], [-3.4, 7.3], [2.2, 7.6], [8.3, 1.9], [8.45, -1.6], [3.3, -7.5], [-3.0, -7.6]];

function palette(k) {
  const { KIND, PATTERN } = k;
  return {
    wall: k.mat(KIND.plaster, '#E6C678'),
    white: k.mat(KIND.plaster, '#F0ECE2'),
    quoin: k.M.rustic('#F0ECE2', 0.45),
    granite: k.mat(KIND.stone, '#A8938B', { pattern: PATTERN.ashlar, param: 40 }),
    roof: k.M.roof('#7C8A86'),
    statue: k.mat(KIND.porous, '#CFC8B8'),
    door: k.M.wood('#5A4030'),
  };
}

function ringOf(env) {
  const o = env && env.outline ? env.outline(ID) : null;
  if (o && o.ring && o.ring.length >= 8) return o.ring;
  return RING;
}

export function build(k, env) {
  const g = k.geo(env);
  const Q = palette(k);
  const ring = g.far ? EAVE_RING : ringOf(env);
  g.flood(1);
  // one opening in the middle of every long face; the front's is the door
  const segments = {};
  let front = -1, best = -Infinity;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (len > 6) segments[i] = { bays: 1, margin: (len - 3.2) / 2 };
    const mz = (a[1] + b[1]) / 2;
    if (len > 6 && mz > best) {
      best = mz;
      front = i;
    }
  }
  g.facade({
    path: ring,
    closed: true,
    y: 0,
    bay: 3.2,
    margin: 0.5,
    plinth: { h: PLINTH, proj: 0.08, mat: Q.granite },
    storeys: [{ h: WALL, mat: Q.wall, window: { w: 2.2, h: 3.7, head: 'round', sill: 0.9, keystone: true, surround: { type: 'architrave', w: 0.22 }, lit: 0.2 } }],
    trimMat: Q.white,
    cornice: { h: CORNICE, proj: 0.45 },
    segments,
    each: ({ seg, storey }) => (seg === front && storey === 0 ? { door: { w: 2.2, h: 4.0, head: 'round' } } : undefined),
  });
  // white rusticated quoins on the cut corners and their returns
  if (!g.far) {
    g.mat(Q.quoin);
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], b = ring[(i + 1) % ring.length];
      const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz);
      if (len > 3.2) continue;
      g.push().at((a[0] + b[0]) / 2, PLINTH, (a[1] + b[1]) / 2).rotY((Math.atan2(dx, dz) * 180) / Math.PI - 90);
      g.box({ w: len + 0.1, h: WALL, d: 0.14, z: 0.07, open: 'bk' });
      g.pop();
    }
  }
  // the roof, the pedestal and Navigation
  g.mat(Q.roof).flood(0.4);
  g.prism({ pts: ring, y0: EAVES - 0.05, y1: EAVES, sides: false, bottom: false });
  g.roof({ path: EAVE_RING, y: EAVES, h: ROOF1, run: RUN1 });
  g.roof({ path: k.offsetPath(EAVE_RING, true, -RUN1), y: EAVES + ROOF1, h: ROOF2, run: RUN2 });
  g.flood(1);
  g.mat(Q.white);
  g.box({ w: 2.4, h: 0.25, d: 2.4, y: ROOF_TOP - 0.3 });
  g.mat(Q.wall);
  g.box({ w: 1.9, h: PED - 0.45, d: 1.9, y: ROOF_TOP - 0.05 });
  g.mat(Q.white);
  g.box({ w: 2.2, h: 0.25, d: 2.2, y: ROOF_TOP + PED - 0.5 });
  g.mat(Q.statue).flood(1.2);
  g.push().at(0, ROOF_TOP + PED - 0.25, 0);
  if (g.far) g.box({ w: 0.7, h: 2.2, d: 0.5 });
  else {
    // seen from the square below: full detail near, the far figure at mid
    g.withLod(g.near ? 'near' : 'far', () => g.figure({
      h: 2.3, female: true, robe: 'long',
      pose: { base: 'contrapposto', armR: [40, 20, 30], armL: [25, 15, 50], look: 10 },
      holdR: { type: 'staff', h: 1.15 },
    }));
  }
  g.pop();
  // urns over the cut corners
  if (g.near) {
    g.mat(Q.white);
    for (let i = 1; i < EAVE_RING.length; i += 2) {
      const a = EAVE_RING[i], b = EAVE_RING[(i + 1) % EAVE_RING.length];
      g.push().at(((a[0] + b[0]) / 2) * 0.94, EAVES, ((a[1] + b[1]) / 2) * 0.94);
      g.vase({ h: 1.0, type: 'urn' });
      g.pop();
    }
  }
  g.flood(1);
  return g;
}
