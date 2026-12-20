/**
 * Корпуса Александро-Невской лавры: the Baroque quadrangle round Trinity Cathedral (Domenico and Pietro Trezzini,
 * Mikhail Rastorguev, 1717–1771). Dossier: docs/style/landmarks.md §3.25: "all the Baroque ranges are painted dark
 * red with white trim: wall #B8574B, pilasters, window frames and cornices #F4F1E8, roofs grey". The generic
 * builder gave them the colours of their style class (classicism, eclectic), which is the opposite of the first
 * thing the dossier asks for: red-and-white Baroque ranges round a green court. The cathedral is `nevsky-lavra`,
 * the gate church `lavra-gate-church`.
 *
 * Local frame: the cathedral's (origin = the centre of its outline, +z = azimuth 248°, into the court; +x = 158°).
 * The five mapped ranges [M] round the court (x −102..105, z 17..137):
 * - east side, north of the cathedral: the Brotherly range (Братский корпус) ending in the Annunciation Church
 *   (Благовещенская церковь, 1717–1724, the oldest building, its OSM point at local −142, −3 [M]);
 * - east side, south of it: the Fyodorovsky range ending in the Fyodorovskaya church, its mirror [E: position];
 * - north and south sides: the Prosphora range (with the north gate of the court) and the South range;
 * - west side: the Metropolitan's House, 247 m [M], with a curved pediment in the middle of its court front.
 * Heights [E]: two storeys on a low plinth, the cornice at 12.4 m (the mapped heights of the two eastern ranges;
 * the others carry only the default of their level count); hipped grey roofs. Pilasters at every bay, white
 * window surrounds with segmental heads and aprons, a white belt between the storeys. The two corner churches
 * carry an octagonal drum and a Baroque dome with a lantern and a gilded cross [E: sizes].
 */

const IDS = [28808793, 28808825, -6147391, -6147396, -6147392];
const PL = 0.7, F1 = 5.6, F2 = 11.2, CORN = 1.2, TOP = F2 + CORN; // 12.4
// the square Sacristy and Library towers at the west corners of the quadrangle, where the north and south ranges
// meet the Metropolitan's House [M: the corner blocks of the outlines; the names after the dossier]
const TOWERS = [
  { x: -112.0, z: 152.3 },
  { x: 117.5, z: 150.8 },
];
const CHURCHES = [
  { x: -141.0, z: -8.0, name: 'annunciation' },
  { x: 142.9, z: -8.0, name: 'fyodorovskaya' },
];

export const meta = {
  id: 'lavra-ranges',
  name: 'Корпуса Александро-Невской лавры',
  replaces: IDS,
  at: { lat: 59.92111, lon: 30.38865 },
  facing: 248,
  ground: 'curb',
  radius: 215,
  height: 36,
  flood: { color: '#FFE2B8', strength: 0.6 },
  studio: { detail: [0, 8, 120, 60, 200, 14] },
};

function mats(k) {
  const K = k.KIND;
  return {
    wall: k.M.plaster('#B8574B'),
    white: k.mat(K.plaster, '#F4F1E8'),
    plinth: k.mat(K.plaster, '#E9E4D8', { pattern: 'rustic', param: 35 }),
    roof: k.M.roof('#6E7478'),
    dome: k.mat(K.roof, '#5F6468', { pattern: 'seams', param: 50 }),
    gold: k.M.gold,
  };
}

export function build(k, env) {
  const g = k.geo(env);
  const m = mats(k);
  const win0 = { w: 1.35, h: 2.3, sill: 1.0, head: 'segment', surround: { type: 'eared', w: 0.2, proj: 0.07 }, bars: [2, 3], lit: 0.3 };
  const win1 = { w: 1.45, h: 2.75, sill: 0.95, head: 'segment', surround: { type: 'architrave', w: 0.2, proj: 0.07 }, apron: true, bars: [2, 3], lit: 0.3 };
  for (const id of IDS) {
    const o = env.outline(id);
    if (!o || !o.ring || o.ring.length < 3) continue;
    // far: the jogs of the risalits (up to 3 m) vanish at that distance; drop them to keep the level light
    const ring = g.far ? simplify(o.ring, 3.4) : o.ring;
    g.flood(1);
    g.facade({
      path: ring,
      closed: true,
      y: 0,
      bay: 4.6,
      margin: 1.0,
      plinth: g.far ? undefined : { h: PL, proj: 0.12, mat: m.plinth },
      storeys: [
        { h: F1 - PL, mat: m.wall, window: win0, belt: { h: 0.4, proj: 0.14, mat: m.white } },
        { h: F2 - F1, mat: m.wall, window: win1 },
      ],
      trimMat: m.white,
      // flat white pilasters at every bay near and mid (they carry the Baroque rhythm), none far
      orders: g.far ? [] : [{ order: 'tuscan', from: 0, to: 1, type: 'pilaster', d: 0.62, mat: m.white, where: (j, n) => g.near || j === 0 || j === n || j % 2 === 0 }],
      cornice: { h: CORN, proj: 0.75, mat: m.white },
    });
    g.mat(m.roof).flood(0.25);
    // a low hip: the run must stay under half the narrowest jog of the outlines (4.6 m)
    g.roof({ path: ring, y: TOP, h: 2.0, run: 2.2 });
    g.flood(1);
  }
  metropolitanPediment(k, g, m);
  for (const c of CHURCHES) church(k, g, m, c);
  for (const t of TOWERS) tower(k, g, m, t);
  return g;
}

/** Douglas–Peucker on a closed ring (kept in its order), split at its two farthest-apart vertices. */
function simplify(ring, tol) {
  const n = ring.length;
  if (n <= 4) return ring;
  let a = 0, b = 0, best = -1;
  for (let i = 0; i < n; i++) {
    const d = (ring[i][0] - ring[0][0]) ** 2 + (ring[i][1] - ring[0][1]) ** 2;
    if (d > best) { best = d; b = i; }
  }
  const keep = new Uint8Array(n);
  keep[a] = keep[b] = 1;
  const dp = (i, j) => {
    // vertices strictly between i and j going forward round the ring
    const p = ring[i], q = ring[j % n];
    const dx = q[0] - p[0], dz = q[1] - p[1], L = Math.hypot(dx, dz) || 1;
    let far = -1, fd = tol;
    for (let t = i + 1; t < j; t++) {
      const r = ring[t % n];
      const d = Math.abs((r[0] - p[0]) * dz - (r[1] - p[1]) * dx) / L;
      if (d > fd) { fd = d; far = t; }
    }
    if (far < 0) return;
    keep[far % n] = 1;
    dp(i, far);
    dp(far, j);
  };
  dp(a, b);
  dp(b, n + a);
  const out = ring.filter((_, i) => keep[i]);
  return out.length >= 3 ? out : ring;
}

/** The curved pediment over the middle risalit of the Metropolitan's House court front (x −12.7..15.8 at z 137.4 [M]). */
function metropolitanPediment(k, g, m) {
  const X = 1.55, Z = 137.4, W = 16;
  g.push().at(X, 0, Z).rotY(180);
  // a low attic carrying the segmental pediment, a gilded cartouche in it
  g.mat(m.wall);
  g.box({ w: W, h: 1.4, d: 1.2, y: TOP, z: -0.6 });
  g.mat(m.white);
  g.box({ w: W + 0.3, h: 0.25, d: 1.35, y: TOP + 1.3, z: -0.6 });
  g.pediment({ type: 'segment', w: W + 0.6, y: TOP + 1.55, z: 0.1, rise: 2.6, recess: 0.2, depth: 2.4, roofMat: m.roof, tympanumMat: m.wall });
  if (!g.far) {
    g.mat(m.gold).flood(1.2);
    g.push().at(0, TOP + 2.5, 0.05).scale(1, 1.3, 0.25);
    g.ball({ r: 0.7, segments: g.seg(12, 6) });
    g.pop();
    g.flood(1);
  }
  g.pop();
}

/** A corner church of the quadrangle: a raised square block, an octagonal drum, a Baroque dome, lantern, cross. */
function church(k, g, m, c) {
  g.push().at(c.x, 0, c.z);
  // the church rises a storey above the ranges as a square block with corner pilasters and a cornice
  g.mat(m.wall);
  g.box({ w: 13, h: 5.2, d: 13, y: TOP - 0.4 });
  g.mat(m.white);
  g.box({ w: 13.8, h: 0.8, d: 13.8, y: TOP + 4.8 });
  if (!g.far) for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) g.box({ w: 0.9, h: 5.2, d: 0.9, x: sx * 6.3, y: TOP - 0.4, z: sz * 6.3 });
  g.mat(m.roof).flood(0.3);
  g.roof({ path: k.rectPath(13.8, 13.8, 0, 0), y: TOP + 5.6, h: 1.6, run: 2.6 });
  g.flood(1);
  const d = g.drum({
    r: 3.6, h: 5.0, n: 8, y: TOP + 5.6, mat: m.wall, trimMat: m.white,
    window: { w: 1.0, h: 2.4, sill: 1.2, head: 'round', surround: { type: 'band', w: 0.16 }, bars: [1, 2], lit: 0.35 },
    pilasters: { order: 'tuscan', w: 0.45 },
    cornice: { h: 0.6, proj: 0.45 },
    base: { h: 0.4, proj: 0.2 },
  });
  g.mat(m.dome).flood(0.5);
  const dm = g.dome({ type: 'baroque', r: 3.9, h: 5.6, y: d.top, top: 0.7, sides: 8 });
  g.flood(1);
  const ln = g.far ? { top: dm.top } : g.lantern({ r: 0.8, h: 1.8, n: 8, y: dm.top - 0.1, mat: m.wall, domeMat: m.dome, finial: false });
  g.mat(m.gold).flood(1.6);
  if (!g.far) g.ball({ r: 0.28, y: ln.top + 0.2, segments: g.seg(10, 6, 4), rings: g.seg(6, 4, 3) });
  g.push().at(0, ln.top + 0.45, 0);
  g.cross({ h: 2.6, type: 'latin', ball: 0 });
  g.pop();
  g.flood(1);
  g.pop();
}

/** A corner tower: a square body a storey above the ranges, a Baroque dome straight on it, a lantern, a cross. */
function tower(k, g, m, c) {
  const W = 11, H = 6.8;
  g.push().at(c.x, 0, c.z);
  g.mat(m.wall);
  g.box({ w: W, h: H + 0.4, d: W, y: TOP - 0.4 });
  g.mat(m.white);
  g.box({ w: W + 0.8, h: 0.8, d: W + 0.8, y: TOP + H });
  if (!g.far) {
    for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) g.box({ w: 0.9, h: H, d: 0.9, x: sx * (W / 2 - 0.3), y: TOP, z: sz * (W / 2 - 0.3) });
    // a round window in a white frame on every face
    for (let i = 0; i < 4; i++) {
      g.push().rotY(i * 90).at(0, TOP + H * 0.5, W / 2).rotX(90);
      g.mat(m.white);
      g.lathe({ profile: [[1.25, -0.02], [1.25, 0.12], [1.0, 0.12], [1.0, 0.04]], segments: g.seg(16, 10) });
      g.mat({ kind: 9, rgb: [24, 28, 34], pattern: 0, aux: 0 });
      g.lathe({ profile: [[1.0, 0.04], [0.001, 0.04]], segments: g.seg(16, 10) });
      g.pop();
    }
  }
  g.mat(m.dome).flood(0.5);
  const dm = g.dome({ type: 'baroque', r: W / 2 + 0.1, h: 6.0, y: TOP + H + 0.8, top: 0.8, sides: 8 });
  g.flood(1);
  const ln = g.far ? { top: dm.top } : g.lantern({ r: 0.9, h: 2.0, n: 8, y: dm.top - 0.1, mat: m.wall, domeMat: m.dome, finial: false });
  g.mat(m.gold).flood(1.6);
  g.push().at(0, ln.top + 0.2, 0);
  g.cross({ h: 2.4, type: 'latin', ball: 0 });
  g.pop();
  g.flood(1);
  g.pop();
}

export function collision(c) {
  c.osm();
}
