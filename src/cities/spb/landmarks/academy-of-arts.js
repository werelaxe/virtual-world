/**
 * Академия художеств (A. Kokorinov and J.-B. Vallin de la Mothe, 1764–1788) on University Embankment.
 * Dossier docs/style/landmarks.md §4.2.
 *
 * Local frame: origin in the middle of the OSM outline of relation 165182; +z = azimuth 150° (the Neva front),
 * +x = 60° (along the embankment towards the sphinxes and Palace Bridge).
 *
 * The outline with its courts (the round court ⌀ 55 m and four small ones) is followed as mapped. Four storeys:
 * the lower two rusticated as a base, the upper two tied by Tuscan pilasters; the corner pavilions step forward.
 * In the middle of the river front a four-column Tuscan portico with a pediment through the upper floors, with the
 * statues of Hercules and Flora between the columns, and behind it the low dome carrying a seated Minerva [K].
 * Wall `#D4AD66`, trim `#EDE6D6`. Heights [E]: cornice ≈ 17.3 m (OSM 17 m).
 */
const ID = -165182;
const PLINTH = 0.5, BASE = 8.3, WALL = 16.5, CORNICE = 17.3;
const PX = 0.35, PZ = 62.25; // portico: middle and wall plane

export const meta = {
  id: 'academy-of-arts',
  name: 'Академия художеств',
  replaces: [ID, 866449060, 866473808],
  at: { e: -1442.0, n: -138.0 },
  facing: 150,
  ground: 'curb',
  radius: 95,
  height: 28,
  flood: { color: '#FFE6C0', strength: 1.0 },
  studio: { detail: [0, 14, 62, 40, 10, 8] },
};

function area2(r) {
  let a = 0;
  for (let i = 0; i < r.length; i++) {
    const p = r[i], q = r[(i + 1) % r.length];
    a += p[0] * q[1] - q[0] * p[1];
  }
  return a;
}

function plan(env) {
  const o = env && env.outline ? env.outline(ID) : null;
  if (!o || !o.ring || o.ring.length < 8) return { ring: [[-69, 58], [69, 57], [69, -62], [-69, -61]].reverse(), holes: [] };
  const s = Math.sign(area2(o.ring));
  // the courts face inwards: run them the other way round from the outer ring
  const holes = (o.holes || []).map((h) => (Math.sign(area2(h)) === s ? h.slice().reverse() : h));
  return { ring: o.ring, holes };
}

export function build(k, env) {
  const g = k.geo(env);
  const wall = k.M.plaster('#D4AD66');
  const rustic = k.M.rustic('#D4AD66', 0.45);
  const trim = k.M.plaster('#EDE6D6');
  const roof = k.M.roof('#6E7478');
  const { ring, holes } = plan(env);
  const W = { w: 1.35, h: 2.5, sill: 0.95, surround: { type: 'architrave', w: 0.16 }, bars: [2, 4], lit: 0.35 };
  const storeys = [
    { h: 4.0, mat: rustic, window: { ...W, h: 2.0, sill: 1.1, head: 'round', surround: false } },
    { h: 3.8, mat: rustic, window: { ...W, h: 2.1, sill: 0.8, head: 'segment', surround: false }, belt: { h: 0.4, proj: 0.2 } },
    { h: 4.6, mat: wall, window: { ...W, h: 2.7, pediment: g.near ? 'cornice' : false } },
    { h: 3.6, mat: wall, window: { ...W, h: 1.9, sill: 0.8 } },
  ];
  g.flood(1);
  g.facade({
    path: ring,
    closed: true,
    y: 0,
    bay: 4.0,
    plinth: { h: PLINTH, proj: 0.12, mat: k.M.granitePink },
    storeys,
    trimMat: trim,
    order: g.near ? { order: 'tuscan', type: 'pilaster', d: 0.6, from: 2, to: 3 } : undefined,
    cornice: { h: 0.8, proj: 0.6 },
  });
  for (const h of holes) {
    if (g.far) {
      g.wall({ path: h, closed: true, h: CORNICE, mat: wall });
      continue;
    }
    g.facade({ path: h, closed: true, y: 0, bay: 4.2, storeys: storeys.map((s) => ({ ...s, belt: undefined })), trimMat: trim, cornice: { h: 0.5, proj: 0.3 } });
  }
  g.mat(roof).flood(0.35);
  g.prism({ pts: ring, holes, y0: CORNICE - 0.1, y1: CORNICE, sides: false, bottom: false });
  g.flood(1);
  portico(g, k, trim, wall);
  dome(g, k, trim, roof);
  return g;
}

function portico(g, k, trim, wall) {
  const xs = [-4.5, -1.5, 1.5, 4.5];
  const colH = WALL - BASE;
  g.mat(trim);
  for (const dx of xs) g.column({ order: 'tuscan', h: colH, d: 0.95, x: PX + dx, y: BASE, z: PZ + 1.1 });
  g.entablature({ w: 11.4, y: WALL, h: 1.4, order: 'tuscan', x: PX, z: PZ + 1.65, depth: 1.75 });
  g.pediment({ w: 11.8, rise: 2.4, type: 'triangle', y: WALL + 1.4, z: PZ + 1.7, x: PX, depth: 1.8, tympanumMat: wall });
  // a balcony floor between the columns on top of the base
  g.box({ w: 11.0, h: 0.3, d: 1.9, x: PX, y: BASE - 0.3, z: PZ + 0.95 });
  // Hercules and Flora in the outer intercolumniations
  if (!g.far) {
    g.mat(k.mat(k.KIND.marble, '#E4E0D6'));
    for (const [dx, female] of [[-3.0, false], [3.0, true]]) {
      g.push().at(PX + dx, BASE, PZ + 0.6);
      g.box({ w: 0.9, h: 0.5, d: 0.9 });
      g.push().at(0, 0.5, 0);
      // copies of the Farnese Hercules (bearded, heavy, leaning on his club with the lion skin) and the Farnese
      // Flora (stepping out in a girdled chiton, a wreath of flowers in her hair, flowers in the hand)
      if (female) g.figure({ h: 2.6, female, robe: 'long', mantle: 'L', hair: 'bun', headdress: 'wreath', holdL: 'flowers', handR: 'hold', detail: 'medium', seed: 61, pose: { base: 'striding', armR: [22, 30, 40], look: 8 } });
      else g.figure({ h: 2.6, robe: 'none', build: 'heroic', hair: 'curls', beard: 'short', holdL: 'club', holdR: 'lionskin', detail: 'medium', seed: 62, pose: { base: 'contrapposto', bow: 10, look: -12 } });
      g.pop();
      g.pop();
    }
  }
}

function dome(g, k, trim, roof) {
  const cz = 48.75, r = 6.4;
  g.push().at(PX, 0, cz);
  g.mat(k.M.plaster('#D4AD66'));
  g.cyl({ r, h: 2.6, y: CORNICE - 0.4, segments: g.seg(32, 16, 10), caps: false });
  g.mat(trim);
  g.cyl({ r: r + 0.25, h: 0.45, y: CORNICE + 2.2, segments: g.seg(32, 16, 10) });
  g.mat(roof).flood(0.6);
  const top = g.dome({ r: r + 0.1, h: 3.4, y: CORNICE + 2.65, segments: g.seg(32, 16, 10), top: 0.9 }).top;
  g.flood(1);
  // the seated Minerva with spear and shield (dull bronze, so that she does not read as a black cut-out)
  g.mat(k.M.statueBronze);
  g.cyl({ r: 0.95, h: 0.6, y: top - 0.05, segments: g.seg(12, 8, 6) });
  g.push().at(0, top + 0.55, 0);
  if (g.far) g.box({ w: 1.0, h: 2.6, d: 1.0 });
  else {
    g.box({ w: 1.0, h: 0.9, d: 0.9, z: -0.15 });
    g.push().at(0, -0.45 + 0.9, 0);
    g.figure({ h: 3.0, female: true, robe: 'long', helmet: true, pose: { base: 'sit' }, holdR: 'spear', holdL: 'shield' });
    g.pop();
  }
  g.pop();
  g.pop();
}

export function collision(c, env) {
  const { ring, holes } = plan(env);
  c.ring(ring, 0, CORNICE);
  for (const h of holes) c.ring(h, 0, CORNICE, { inside: true });
  c.floor(ring, CORNICE, holes);
  for (const dx of [-4.5, -1.5, 1.5, 4.5]) c.cylinder({ x: PX + dx, z: PZ + 1.1, r: 0.5, n: 8, y0: BASE, y1: WALL });
}
