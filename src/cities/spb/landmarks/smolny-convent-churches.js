/**
 * The four corner churches of the Smolny convent (Rastrelli, 1748–1764). Dossier: docs/style/landmarks.md §3.18,
 * "The convent": four two-storey ranges round the cathedral "in the same blue and white, with a single-domed
 * church at each of the four inner corners (each ≈ 45 m high [E]) repeating the cathedral in small". The ranges
 * are drawn by `smolny-institute` (top at 15 m); the corner churches are not in the map data, so this model adds
 * them and replaces nothing.
 *
 * Local frame: the cathedral's (`smolny`: origin = its centre, +z = azimuth 272°, west; +x = south). The corner
 * blocks of the convent ring [M: the outline of -2133719] are centred ≈ 7 m out from the inner corners of the
 * court along the diagonal. Each church [E]: a square body rising out of the corner of the ranges from their roof
 * to 25.5 m, white pilaster bundles at its corners, round-headed windows in white frames, a cornice with a
 * segmental pediment on each face; a blue octagonal drum with windows between coupled white pilasters; a steep
 * grey Baroque dome with ribs and four oval lucarnes; a lantern, a gilded onion and a cross at ≈ 45.5 m.
 */

// the corner blocks of the ring [M]: their centres, and the body of each church kept 0.3–0.5 m inside the block
// (the north-east block is only 10 m across)
const CORNERS = [
  { x: -105.8, z: 61.7, w: 12.4, d: 12.6 }, // north-west: block 13.4 x 15.4
  { x: -104.3, z: -81.2, w: 9.4, d: 12.0 }, // north-east: block 10 x 13.1
  { x: 107.6, z: -82.0, w: 12.6, d: 11.2 }, // south-east: block 14 x 12
  { x: 109.2, z: 59.1, w: 12.6, d: 11.8 }, // south-west: block 14.3 x 12.6
];
const Y0 = 14.4, BODY = 11.1; // the body: from just under the ranges' roof (15 m) to 25.5 m
const TOP = 45.5;

export const meta = {
  id: 'smolny-convent-churches',
  name: 'Угловые церкви Смольного монастыря',
  replaces: [],
  at: { lat: 59.9489, lon: 30.39539 },
  facing: 272,
  ground: 'curb',
  radius: 150,
  height: TOP,
  flood: { color: '#FFF1DC', strength: 0.9 },
  studio: { detail: [-106, 30, 61.5, 40, 30, 14] },
};

function mats(k) {
  const K = k.KIND;
  return {
    wall: k.M.plaster('#86B6DC'),
    white: k.mat(K.plaster, '#F4F1E8'),
    roof: k.M.roof('#8C9298'),
    dome: k.mat(K.roof, '#8C9298', { pattern: 'seams', param: 45 }),
    gold: k.M.gold,
  };
}

export function build(k, env) {
  const g = k.geo(env);
  const m = mats(k);
  for (const c of CORNERS) church(k, g, m, c);
  return g;
}

function church(k, g, m, c) {
  g.push().at(c.x, 0, c.z);
  const ring = k.rectPath(c.w, c.d, 0, 0);
  g.flood(1);
  g.facade({
    path: ring,
    closed: true,
    y: Y0,
    bay: 4.2,
    margin: 1.4,
    storeys: [{ h: BODY - 1.2, mat: m.wall, window: { w: 1.5, h: 4.2, sill: 2.4, head: 'round', surround: { type: 'architrave', w: 0.2, proj: 0.07 }, keystone: true, bars: [2, 4], lit: 0.4 } }],
    trimMat: m.white,
    orders: g.far ? [] : [{ order: 'corinthian', from: 0, to: 0, type: g.near ? 'half' : 'pilaster', d: 0.7, pair: true, mat: m.white, capMat: m.white, where: (j, n) => j === 0 || j === n }],
    cornice: { h: 1.2, proj: 0.7, entablature: !g.far, order: 'corinthian', mat: m.white },
  });
  const yt = Y0 + BODY;
  // a segmental pediment over every face, and a low hipped roof between them
  if (!g.far) {
    for (let i = 0; i < 4; i++) {
      const L = i % 2 ? c.d : c.w, D = i % 2 ? c.w : c.d;
      g.push().rotY(i * 90);
      g.mat(m.white);
      g.pediment({ type: 'segment', w: L * 0.55, y: yt, z: D / 2 + 0.05, rise: 1.3, recess: 0.15, depth: 0, tympanumMat: m.wall });
      g.pop();
    }
  }
  g.mat(m.roof).flood(0.35);
  g.roof({ path: ring, y: yt, h: 1.4, run: 2.4 });
  g.flood(1);
  // the drum
  const d = g.drum({
    r: 3.85, h: 6.6, n: 8, y: yt + 0.9, mat: m.wall, trimMat: m.white,
    window: { w: 1.1, h: 3.0, sill: 1.5, head: 'round', surround: { type: 'band', w: 0.16 }, bars: [1, 3], lit: 0.4 },
    pilasters: { order: 'corinthian', w: 0.42, pair: true },
    cornice: { h: 0.8, proj: 0.5, entablature: !g.far },
    base: { h: 0.9, proj: 0.3 },
  });
  g.mat(m.dome).flood(0.55);
  const dm = g.dome({ type: 'baroque', r: 4.2, h: 6.9, y: d.top, top: 0.9, sides: 8, ribs: g.far ? 0 : 8, ribMat: m.gold, ribW: 0.14 });
  g.flood(1);
  // four oval lucarnes on the dome's lower slope
  if (!g.far) {
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + Math.PI / 8;
      g.push().at(Math.sin(a) * 3.5, d.top + 1.9, Math.cos(a) * 3.5).rotY((a * 180) / Math.PI).rotX(-35);
      g.mat(m.white);
      g.push().scale(0.55, 0.8, 0.3);
      g.ball({ r: 1, segments: g.seg(12, 8), rings: g.seg(6, 4) });
      g.pop();
      g.pop();
    }
  }
  const ln = g.far ? { top: dm.top } : g.lantern({ r: 0.95, h: 2.4, n: 8, y: dm.top - 0.15, mat: m.wall, domeMat: m.dome, finial: false });
  // the gilded onion and the cross
  g.mat(m.gold).flood(1.6);
  const oy = ln.top - 0.05;
  g.lathe({ profile: [[0.02, oy], [0.55, oy + 0.35], [0.62, oy + 0.8], [0.35, oy + 1.25], [0.08, oy + 1.6], [0.02, oy + 1.7]], segments: g.seg(12, 8, 6) });
  g.push().at(0, oy + 1.65, 0);
  g.cross({ h: Math.max(1.6, TOP - oy - 1.65), type: 'latin', ball: 0 });
  g.pop();
  g.flood(1);
  g.pop();
}

export function collision(c) {
  for (const p of CORNERS) c.box({ x: p.x, z: p.z, w: p.w, d: p.d, y0: Y0, y1: Y0 + BODY });
}
