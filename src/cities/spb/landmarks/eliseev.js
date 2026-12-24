/**
 * Елисеевский магазин, the trading house of the Eliseev brothers (G. Baranovsky, 1902–1903, Art Nouveau),
 * Nevsky 56 at the corner of Malaya Sadovaya. Dossier: docs/style/landmarks.md §4.3 (row `eliseev`).
 *
 * The Nevsky front is one enormous arched window three storeys high in a frame of grey-pink granite `#9A8F88`;
 * at its sides, at second-floor level, four bronze figures ≈ 3 m: Industry, Trade, Art and Science [K]; corner
 * turrets with metal crowns; in the ground-floor window, mechanical puppets. Proportions [E]: the arch 15 m wide
 * from 5.6 m to 20.2 m between two granite pylons 7 m wide, a bay of ordinary windows at each end under a
 * turret, cornice at 21 m, a solid parapet. The Malaya Sadovaya front: shop windows, two-storey windows above,
 * the same granite. The two other sides are party walls; the courtyard is plain plaster.
 *
 * Local frame: origin = the middle of the Nevsky front on the building line, facing 194 (+z = out onto
 * Nevsky, +x = east towards No. 58, −x = the corner of Malaya Sadovaya; the building runs back to z = −64).
 */

export const meta = {
  id: 'eliseev',
  name: 'Елисеевский магазин',
  replaces: [-16655507],
  at: { e: 1235.96, n: -545.02 },
  facing: 194,
  ground: 'curb',
  radius: 40,
  height: 31,
  flood: { color: '#FFE2B8', strength: 1.0 },
  studio: { detail: [0, 12, 0, 30, 20, 8] },
};

const OSM_ID = -16655507;
const X0 = -22.32, X1 = 22.31; // the Nevsky front
const SIDE = [[-22.72, -64.14], [-22.32, 0]]; // the Malaya Sadovaya front, left to right seen from the street
const STREET = [SIDE[0], [X0, 0], [X1, 0]]; // both street fronts, for the mouldings
const H = { ground: 5.2, f1: 9.8, f2: 14.4, f3: 19.0, wall: 21.0, cornice: 1.0, parapet: 1.6 };
const ARCH = { w: 15, sill: 5.6, crown: 20.2 };
const PYLON = 7.0; // width of each pylon beside the arch
const TURRET = { w: 5.6, h: 4.2 };
const DEG = Math.PI / 180;

function materials(k) {
  const K = k.KIND, P = k.PATTERN;
  return {
    granite: k.mat(K.polished, '#9A8F88'),
    graniteRough: k.mat(K.stone, '#958A83', { pattern: P.ashlar, param: 60 }),
    trim: k.mat(K.polished, '#ADA39B'),
    plinth: k.mat(K.polished, '#6E6661'),
    party: k.mat(K.plaster, '#B9ADA0'),
    court: k.mat(K.plaster, '#D8CDBB'),
    roof: k.mat(K.roof, '#5E6466', { pattern: P.seams, param: 55 }),
    frame: k.mat(K.bronze, '#2F2C27'),
    bronze: k.mat(K.bronze, '#3D3A31'),
    crown: k.mat(K.patina, '#5D8A78'),
    gold: k.M.gold,
    amber: k.mat(K.glazed, '#B08A4C'),
    green: k.mat(K.glazed, '#5B7B66'),
    glass: k.M.glass,
  };
}

/* ------------------------------------------------------------------------------------- the Nevsky front */

/** Centre of the end bay on side s (−1 corner, +1 east). */
function endBay(s) {
  const a = ARCH.w / 2 + PYLON, b = s < 0 ? -X0 : X1;
  return s * (a + b) / 2;
}
function endW(s) {
  return (s < 0 ? -X0 : X1) - ARCH.w / 2 - PYLON;
}
const pylonX = (s) => s * (ARCH.w / 2 + PYLON / 2);

/** Window rows of the end bays: [sill, h, head]. */
const END_ROWS = [[6.0, 3.0, 'flat'], [10.6, 3.0, 'flat'], [15.1, 2.9, 'round']];

function nevskyFront(g, k, M) {
  const rise = ARCH.w / 2, spring = ARCH.crown - rise;
  const holes = [];
  // ground floor: shop windows in the end bays, the entrance and two display windows under the arch
  for (const s of [-1, 1]) holes.push({ x: endBay(s), y: 0.7, w: Math.min(5.2, endW(s) - 1.6), h: 3.8, head: 'segment', rise: 0.5 });
  holes.push({ x: 0, y: 0, w: 3.2, h: 4.1, head: 'segment', rise: 0.5 });
  for (const s of [-1, 1]) holes.push({ x: s * 4.6, y: 0.7, w: 4.4, h: 3.8, head: 'segment', rise: 0.5 });
  // the great arch
  holes.push({ x: 0, y: ARCH.sill, w: ARCH.w, h: ARCH.crown - ARCH.sill, head: 'round' });
  const wins = [];
  for (const s of [-1, 1]) {
    const cx = endBay(s), ew = endW(s);
    for (const [y, h, head] of END_ROWS) for (const dx of [-ew * 0.22, ew * 0.22]) wins.push({ x: cx + dx, y, w: 1.9, h, head });
    wins.push({ x: cx, y: 19.45, w: 2.6, h: 1.1, head: 'flat' });
    // a narrow window up each pylon, below and above the statues
    wins.push({ x: pylonX(s), y: 6.0, w: 1.3, h: 2.9, head: 'flat' });
    wins.push({ x: pylonX(s), y: 15.1, w: 1.3, h: 2.9, head: 'round' });
  }
  g.mat(M.granite);
  if (g.far) {
    g.quad([X0, 0, 0], [X1, 0, 0], [X1, H.wall, 0], [X0, H.wall, 0]);
    g.mat(M.glass);
    g.face(k.openingOutline({ x: 0, y: ARCH.sill, w: ARCH.w, h: ARCH.crown - ARCH.sill, head: 'round' }, 6).map((p) => [p[0], p[1], 0.05]));
    return;
  }
  g.wallOpenings({ x0: X0, y0: 0, w: X1 - X0, h: H.wall, holes: [...holes, ...wins], depth: g.near ? 0.55 : 0, z: 0 });
  // windows and shop fronts
  for (const w of wins) g.window({ ...w, reveal: 0.5, bars: w.w > 2 ? [3, 1] : [2, w.head === 'round' ? 3 : 2], frameMat: M.frame, frame: 0.08, lit: 0.45, surround: false, sill: { h: 0.14, proj: 0.12 } });
  for (const h of holes.slice(0, 5)) {
    if (h.y === 0) g.door({ w: h.w, h: h.h, head: 'segment', rise: 0.5, leaves: 2, transom: 1.1, reveal: 0.55, x: h.x, y: 0, z: 0, lit: 0.9 });
    else g.window({ ...h, reveal: 0.55, bars: [3, 2], frameMat: M.frame, frame: 0.09, lit: 0.95, glass: 'shop', surround: false, sill: false });
  }
  if (g.near) puppets(g, k, M);
  greatWindow(g, k, M, spring, rise);
  // relief of the front: pylon edges, the archivolt, floor bands of the end bays, consoles under the statues
  g.mat(M.trim);
  for (const s of [-1, 1]) {
    for (const e of [-1, 1]) g.box({ w: 0.55, h: H.wall - 0.6, d: 0.2, x: pylonX(s) + e * (PYLON / 2 - 0.28), y: 0.6, z: 0.1, open: 'kb' });
    g.box({ w: endW(s), h: 0.35, d: 0.14, x: endBay(s), y: H.f1 - 0.2, z: 0.07, open: 'kb' });
    g.box({ w: endW(s), h: 0.35, d: 0.14, x: endBay(s), y: H.f2 - 0.2, z: 0.07, open: 'kb' });
  }
  const pts = k.archPoints(ARCH.w, rise, g.seg(28, 12)).map((p) => [p[0], spring + p[1]]);
  g.sweepV({ path: pts, profile: [[0, 0], [0.3, 0], [0.3, 0.6], [0.15, 0.9], [0, 0.9]], z: 0, caps: true });
  // the jambs of the arch carry the same band down to the sill
  for (const s of [-1, 1]) g.box({ w: 0.9, h: spring - ARCH.sill, d: 0.3, x: s * (ARCH.w / 2 + 0.45), y: ARCH.sill, z: 0.15, open: 'kb' });
  // keystone cartouche
  g.box({ w: 1.5, h: 1.6, d: 0.45, x: 0, y: ARCH.crown - 0.4, z: 0.22, open: 'k' });
  g.mat(M.gold);
  g.ball({ r: 0.32, x: 0, y: ARCH.crown + 0.4, z: 0.5 });
  g.mat(M.trim);
  // sill of the arch: a granite balcony slab
  g.box({ w: ARCH.w + 1.6, h: 0.35, d: 0.8, x: 0, y: ARCH.sill - 0.35, z: 0.4 });
  statues(g, k, M);
}

/** The great window: glass, a grid of bronze mullions, a sunburst in the head with coloured glass. */
function greatWindow(g, k, M, spring, rise) {
  const z = -0.5, r = rise;
  g.mat({ ...M.glass, aux: g.litAux(0.97) });
  g.face(k.openingOutline({ x: 0, y: ARCH.sill, w: ARCH.w, h: ARCH.crown - ARCH.sill, head: 'round' }, g.seg(24, 10)).map((p) => [p[0], p[1], z]));
  g.mat(M.frame);
  const bw = g.near ? 0.12 : 0.18, zf = z + 0.06;
  const bar = (x0, y0, x1, y1) => g.quad([x0, y0, zf], [x1, y0, zf], [x1, y1, zf], [x0, y1, zf]);
  // verticals of the rectangular part
  const n = g.near ? 10 : 5;
  for (let j = 1; j < n; j++) {
    const x = -ARCH.w / 2 + (ARCH.w * j) / n;
    bar(x - bw / 2, ARCH.sill, x + bw / 2, spring);
  }
  // transoms
  for (const y of g.near ? [7.6, H.f1, 11.6, spring] : [H.f1, spring]) bar(-ARCH.w / 2, y - bw / 2, ARCH.w / 2, y + bw / 2);
  // the head: rays from a half-round hub, coloured glass in the hub and a ring of panes
  const rays = g.near ? 14 : 6;
  const hub = 2.2;
  for (let i = 1; i < rays; i++) {
    const a = (i / rays) * Math.PI;
    const c = Math.cos(a), s = Math.sin(a);
    const p0 = [c * hub, spring + s * hub], p1 = [c * r, spring + s * r];
    const nx = -s * bw / 2, ny = c * bw / 2;
    g.quad([p0[0] - nx, p0[1] - ny, zf], [p1[0] - nx, p1[1] - ny, zf], [p1[0] + nx, p1[1] + ny, zf], [p0[0] + nx, p0[1] + ny, zf]);
  }
  if (g.near) {
    // an inner ring of the tracery
    const ring = k.archPoints(r * 1.3, r * 0.65, 24).map((p) => [p[0], spring + p[1]]);
    for (let i = 0; i < ring.length - 1; i++) {
      const a = ring[i], b = ring[i + 1];
      const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
      const nx = (-dy / l) * bw / 2, ny = (dx / l) * bw / 2;
      g.quad([a[0] - nx, a[1] - ny, zf], [b[0] - nx, b[1] - ny, zf], [b[0] + nx, b[1] + ny, zf], [a[0] + nx, a[1] + ny, zf]);
    }
    // coloured panes between the hub and the ring, alternating amber and green
    for (let i = 0; i < rays; i++) {
      const a0 = (i / rays) * Math.PI, a1 = ((i + 1) / rays) * Math.PI;
      g.mat(i % 2 ? M.green : M.amber);
      const r0 = hub + 0.1, r1 = r * 0.65 - 0.1;
      const P = (rr, a) => [Math.cos(a) * rr, spring + Math.sin(a) * rr, z + 0.03];
      g.quad(P(r0, a0), P(r1, a0), P(r1, a1), P(r0, a1));
    }
  }
  g.mat(M.amber);
  const hubPts = [];
  const hn = g.seg(12, 6);
  for (let i = 0; i <= hn; i++) hubPts.push([Math.cos((i / hn) * Math.PI) * hub, spring + Math.sin((i / hn) * Math.PI) * hub, z + 0.08]);
  g.face(hubPts.reverse());
}

/** Four bronze figures on consoles at second-floor level, two on each pylon. */
function statues(g, k, M) {
  const who = [
    { female: false, robe: 'short', holdL: 'wreath' }, // Industry
    { female: false, robe: 'short', helmet: true, holdR: 'staff' }, // Trade
    { female: true, robe: 'long', holdR: 'branch' }, // Art
    { female: true, robe: 'long', holdR: 'torch' }, // Science
  ];
  let i = 0;
  for (const s of [-1, 1]) {
    for (const e of [-1, 1]) {
      const x = pylonX(s) + e * 1.55;
      g.mat(M.trim);
      g.box({ w: 1.3, h: 0.5, d: 1.1, x, y: H.f1 - 0.5, z: 0.55, open: 'k' });
      g.mat(M.bronze);
      g.push().at(x, H.f1, 0.65).rotY(-e * 12);
      const draw = () => g.figure({ h: 3.0, pose: { base: 'contrapposto', look: -e * 10 }, ...who[i] });
      if (g.near) draw();
      else g.withLod('far', draw);
      g.pop();
      i++;
    }
  }
}

/** The mechanical puppets in the display windows: small figures on a stage behind the glass. */
function puppets(g, k, M) {
  for (const s of [-1, 1]) {
    g.mat(M.frame);
    g.box({ w: 4.2, h: 0.8, d: 1.2, x: s * 4.6, y: 0, z: -1.2 });
    g.mat(k.mat(k.KIND.glazed, s < 0 ? '#9A2F2A' : '#2D4E8A'));
    for (const dx of [-1.2, 0, 1.2]) {
      g.push().at(s * 4.6 + dx, 0.8, -1.1);
      g.withLod('mid', () => g.figure({ h: 1.1, pose: dx === 0 ? 'blessing' : 'stand', robe: 'long', female: dx !== 0 }));
      g.pop();
    }
  }
}

/* --------------------------------------------------------------------------------- the other fronts */

function sideFront(g, k, M) {
  g.facade({
    path: SIDE,
    y: 0,
    bay: 5.0,
    margin: 0.8,
    plinth: { h: 0.6, proj: 0.08, mat: M.plinth },
    storeys: [
      { h: H.ground - 0.6, mat: M.granite, window: { w: 3.4, h: 3.6, sill: 0.3, head: 'segment', rise: 0.45, bars: [3, 1], lit: 0.9, glass: 'shop', frameMat: M.frame, surround: false, sill: false } },
      { h: H.f2 - H.ground, mat: M.granite, window: { w: 2.8, h: 7.4, sill: 0.9, head: 'flat', bars: [2, 5], lit: 0.5, frameMat: M.frame, surround: false }, belt: { h: 0.3, proj: 0.1 } },
      { h: H.f3 - H.f2, mat: M.granite, window: { w: 2.4, h: 2.8, sill: 0.9, head: 'round', bars: [2, 3], lit: 0.4, frameMat: M.frame, surround: false } },
      { h: H.wall - H.f3, mat: M.granite, window: { w: 2.2, h: 1.0, sill: 0.45, bars: [2, 1], lit: 0.3, frameMat: M.frame, surround: false } },
    ],
    trimMat: M.trim,
  });
}

function backAndCourt(g, k, M, o) {
  // party walls to the neighbours: plain
  g.mat(M.party);
  g.wall({ path: [[X1, 0], [22.32, -31.09], [22.14, -64.37], SIDE[0]], h: H.wall });
  // the courtyard: plain plaster fronts; the shop hall roofed at the ground floor
  const hole = o && o.holes && o.holes[0];
  if (hole) {
    g.withLod('far', () => {
      g.mat(M.court);
      g.facade({ path: hole, closed: true, y: 0, bay: 3.4, storeys: [{ h: H.ground }, { h: 4.6, window: { w: 1.5, h: 2.4, sill: 1 } }, { h: 4.6, window: { w: 1.5, h: 2.4, sill: 1 } }, { h: 4.6, window: { w: 1.5, h: 2.4, sill: 1 } }, { h: H.wall - H.f3, window: { w: 1.2, h: 1, sill: 0.4 } }], cornice: { h: 0.3, proj: 0.2 } });
    });
    g.mat(M.roof);
    g.face(hole.slice().reverse().map((p) => [p[0], 4.4, p[1]]), { concave: true });
  }
  // the roof: flat behind the parapet, with the courtyard open
  const outer = o ? o.ring : [[X0, 0], [X1, 0], [22.14, -64.37], SIDE[0]];
  g.mat(M.roof);
  g.face(outer.map((p) => [p[0], H.wall + H.cornice, p[1]]), { concave: true, holes: hole ? [hole.map((p) => [p[0], H.wall + H.cornice, p[1]])] : undefined });
}

function mouldings(g, k, M) {
  g.mat(M.plinth);
  if (!g.far) g.sweep({ path: STREET.slice(1), y: 0, profile: [[0.1, 0], [0.1, 0.55], [0, 0.6]], caps: true });
  g.mat(M.trim);
  const ch = H.cornice;
  g.sweep({ path: STREET, y: H.wall, profile: g.near ? k.profiles.cornice(ch, 0.8) : g.mid ? k.profiles.corniceSimple(ch, 0.8) : [[0, 0], [0.8, ch * 0.5], [0.8, ch], [0, ch]], caps: true });
  g.mat(M.granite);
  const top = H.wall + ch, ph = H.parapet;
  g.sweep({ path: STREET, y: top, profile: [[0, 0], [0, ph * 0.85], [0.06, ph * 0.88], [0.06, ph], [-0.4, ph], [-0.4, 0]], caps: true });
  // an attic over the arch, stepped up
  g.mat(M.trim);
  g.box({ w: ARCH.w + 2, h: 2.2, d: 0.6, x: 0, y: top, z: -0.1, open: 'b' });
  g.box({ w: ARCH.w * 0.55, h: 1.2, d: 0.5, x: 0, y: top + 2.2, z: -0.15, open: 'b' });
}

/** Corner turrets under metal crowns. */
function turrets(g, k, M) {
  const w = TURRET.w, top = H.wall + H.cornice;
  for (const s of [-1, 1]) {
    const cx = s < 0 ? X0 + w / 2 : X1 - w / 2, cz = -w / 2;
    g.push().at(cx, top, cz);
    g.mat(M.granite);
    if (g.far) g.box({ w, h: TURRET.h, d: w, open: 'b' });
    else {
      for (let f = 0; f < 4; f++) {
        g.push().rotY(f * 90);
        g.wallOpenings({ x0: -w / 2, y0: 0, w, h: TURRET.h, holes: [{ x: 0, y: 0.8, w: 1.6, h: 2.6, head: 'round' }], depth: g.near ? 0.4 : 0, z: w / 2 });
        g.window({ x: 0, y: 0.8, z: w / 2, w: 1.6, h: 2.6, head: 'round', bars: [2, 3], lit: 0.3, frameMat: M.frame, reveal: 0.4, surround: false, sill: false });
        g.pop();
      }
      g.mat(M.trim);
      g.sweep({ path: k.rectPath(w, w), closed: true, y: TURRET.h, profile: g.near ? k.profiles.cornice(0.6, 0.45) : [[0, 0], [0.45, 0.3], [0.45, 0.6], [0, 0.6]] });
    }
    // the crown: a ribbed metal cupola with a ring of points and a gilded ball
    g.mat(M.crown);
    const y = TURRET.h + 0.6;
    g.push().at(0, y, 0);
    const d = g.dome({ type: 'helmet', r: w * 0.46, h: w * 0.62, sides: 8, ribs: g.near ? 8 : 0 });
    g.pop();
    if (!g.far) {
      g.mat(M.gold);
      const n = 8;
      for (let i = 0; i < n; i++) {
        const a = ((i + 0.5) / n) * 2 * Math.PI;
        g.push().at(Math.sin(a) * w * 0.47, y, Math.cos(a) * w * 0.47);
        g.cyl({ r: 0.09, r2: 0.01, h: 0.9, segments: 4 });
        g.pop();
      }
      g.torus({ R: w * 0.47, r: 0.08, y: y + 0.05 });
    }
    g.mat(M.gold);
    g.push().at(0, d.top, 0);
    g.finial('ball', { h: 1.4 });
    g.pop();
    g.pop();
  }
}

export function build(k, env) {
  const g = k.geo(env);
  const M = materials(k);
  const o = env.outline(OSM_ID);
  nevskyFront(g, k, M);
  if (g.far) {
    g.facade({ path: SIDE, y: 0, bay: 5, storeys: [{ h: H.ground, mat: M.granite, window: { w: 3.4, h: 3.6, sill: 0.3 } }, { h: H.f2 - H.ground, mat: M.granite, window: { w: 2.8, h: 7.4, sill: 0.9 } }, { h: H.wall - H.f2, mat: M.granite, window: { w: 2.4, h: 2.8, sill: 0.9 } }] });
  } else sideFront(g, k, M);
  backAndCourt(g, k, M, o);
  mouldings(g, k, M);
  turrets(g, k, M);
  return g;
}
