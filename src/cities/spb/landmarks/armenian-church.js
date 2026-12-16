/**
 * Армянская церковь Святой Екатерины (Y. Felten, 1771–1780). Dossier: docs/style/landmarks.md §4.3 (row
 * `armenian-church`): small, set back in a court: a four-column Ionic portico, one dome on a drum. **Sky blue**
 * `#A8C8DE` and white.
 *
 * Local frame: origin = the middle of the long side that faces Nevsky (OSM `60203073`, a 30.4 × 16.4 m
 * rectangle), facing 193.55; the body runs back to z = −16.4, the portico stands before it.
 *
 * Levels [E]: walls 11.5 m, the portico's columns 8 m on a 1 m podium, pediment apex 12.7 m; the drum from the
 * roof to 16.5 m, the dome to 20.5 m, lantern and cross to ≈ 24 m (OSM height 23.6 m).
 */
export const meta = {
  id: 'armenian-church',
  name: 'Армянская церковь Святой Екатерины',
  replaces: [60203073],
  at: { e: 918.84, n: -414.17 },
  facing: 193.55,
  ground: 'curb',
  radius: 22,
  height: 24.5,
  flood: { color: '#FFF3E2', strength: 0.9 },
  studio: { detail: [0, 7, 2, 18, 15, 8] },
};

const DEG = Math.PI / 180;
const W = 30.4, D = 16.4, HX = W / 2;
const EAVE = 11.5;
const PORT = { cols: [-4.05, -1.35, 1.35, 4.05], d: 0.85, h: 8.0, podium: 1.0, depth: 3.4, ent: 1.3, rise: 2.4 };
const DRUM = { z: -D / 2, r: 4.2, y1: 16.5, dome: 4.0 };

function materials(k) {
  const K = k.KIND;
  return {
    wall: k.mat(K.plaster, '#A8C8DE'),
    trim: k.mat(K.plaster, '#F4F2EC'),
    stone: k.mat(K.stone, '#8E8983', { pattern: k.PATTERN.ashlar, param: 40 }),
    roof: k.mat(K.roof, '#66716F', { pattern: k.PATTERN.seams, param: 45 }),
    dome: k.mat(K.roof, '#5E6E6C', { pattern: k.PATTERN.seams, param: 40 }),
    door: k.mat(K.wood, '#4D3526', { pattern: k.PATTERN.planks, param: 16 }),
    gold: k.M.gold,
    glass: k.M.glass,
  };
}

function body(g, M) {
  // kit order: the Nevsky side (segment 0) left to right, then round
  const path = [[-HX, 0], [HX, 0], [HX, -D], [-HX, -D]];
  g.facade({
    path,
    closed: true,
    y: 0,
    bay: 3.9,
    margin: 1.1,
    plinth: { h: 0.9, proj: 0.1, mat: M.stone },
    storeys: [
      { h: 6.6, mat: M.wall, window: { w: 1.5, h: 3.4, sill: 1.6, head: 'round', bars: [2, 3], surround: 'architrave', keystone: true, lit: 0.35 }, belt: { h: 0.4, proj: 0.15 } },
      { h: EAVE - 7.5, mat: M.wall, window: { w: 1.3, h: 1.6, sill: 1.1, bars: [2, 2], surround: 'band', lit: 0.3 } },
    ],
    trimMat: M.trim,
    orders: [{ order: 'ionic', from: 0, to: 1, type: 'pilaster', d: 0.6, where: (j, n) => j === 0 || j === n }],
    cornice: { h: 0.9, proj: 0.6, dentils: true, entablature: true },
    each: ({ seg, bay, bays, storey }) => {
      // the Nevsky side: the door behind the portico, blank wall either side of it
      if (seg !== 0) return undefined;
      const mid = (bays - 1) / 2;
      if (Math.abs(bay - mid) < 1.01) return storey === 0 && bay === mid ? { door: { w: 2.0, h: 3.8, head: 'round', mat: M.door, leaves: 2, panels: [1, 3], keystone: true, y: PORT.podium - 0.9 } } : null;
      return undefined;
    },
  });
  g.mat(M.roof);
  g.roof({ path, y: EAVE + 0.9, h: 1.6, run: 4.5, inset: 0.3 });
}

function portico(g, M) {
  const zc = PORT.depth - 0.7;
  const w = PORT.cols[3] - PORT.cols[0] + 2.0;
  g.mat(M.stone);
  // podium and steps
  g.box({ w: w + 0.6, h: PORT.podium, d: PORT.depth + 0.2, x: 0, y: 0, z: PORT.depth / 2 });
  if (!g.far) for (let i = 0; i < 4; i++) g.box({ w: w + 0.6 - 0.0, h: PORT.podium - i * 0.25, d: 0.32, x: 0, y: 0, z: PORT.depth + 0.2 + i * 0.32 + 0.16 });
  g.mat(M.trim);
  for (const x of PORT.cols) {
    if (g.far) g.cyl({ r: PORT.d / 2, h: PORT.h, x, y: PORT.podium, z: zc, segments: 6 });
    else g.column({ order: 'ionic', h: PORT.h, d: PORT.d, x, y: PORT.podium, z: zc });
  }
  for (const x of [PORT.cols[0], PORT.cols[3]]) g.box({ w: PORT.d * 0.9, h: PORT.h, d: 0.25, x, y: PORT.podium, z: 0.12 });
  const ye = PORT.podium + PORT.h;
  g.box({ w, h: PORT.ent, d: PORT.depth + 0.3, x: 0, y: ye, z: PORT.depth / 2 - 0.1 });
  g.pediment({ w: w + 0.2, rise: PORT.rise, x: 0, y: ye + PORT.ent, z: PORT.depth + 0.15, depth: PORT.depth + 0.6, roofMat: M.roof });
  // the portico's ceiling and the back wall panel framing the door
  if (!g.far) g.box({ w: w - 0.4, h: 0.12, d: PORT.depth, x: 0, y: ye - 0.12, z: PORT.depth / 2 });
}

function drum(g, M) {
  g.push().at(0, 0, DRUM.z);
  const y0 = EAVE + 0.9;
  const seg = g.seg(24, 14, 10);
  g.mat(M.wall);
  g.cyl({ r: DRUM.r, h: DRUM.y1 - y0, y: y0, segments: seg });
  g.mat(M.trim);
  g.lathe({ profile: [[DRUM.r + 0.02, DRUM.y1 - 0.55], [DRUM.r + 0.4, DRUM.y1 - 0.2], [DRUM.r + 0.45, DRUM.y1]], segments: seg });
  if (!g.far) {
    for (let i = 0; i < 8; i++) {
      const a = i * 45 + 22.5;
      g.push().rotY(a).at(0, 0, DRUM.r);
      g.mat(M.glass);
      const r = 0.55, pts = [[r, y0 + 1.0, 0.012]];
      for (let j = 0; j <= 6; j++) pts.push([Math.cos((Math.PI * j) / 6) * r, y0 + 2.4 + Math.sin((Math.PI * j) / 6) * r, 0.012]);
      pts.push([-r, y0 + 1.0, 0.012]);
      g.face(pts);
      g.mat(M.trim);
      g.window({ w: 1.1, h: 1.95, x: 0, y: y0 + 1.0, z: 0.02, head: 'round', bars: [1, 2], glassMat: M.glass, frameMat: M.trim, trimMat: M.trim, surround: 'band', sill: false, lit: 0.4 });
      g.pop();
      g.push().rotY(i * 45).at(0, 0, DRUM.r);
      g.box({ w: 0.42, h: DRUM.y1 - y0 - 0.6, d: 0.16, y: y0 + 0.05, z: 0.04 });
      g.pop();
    }
  }
  g.mat(M.dome);
  const prof = [];
  const n = g.seg(10, 6, 4);
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * (Math.PI / 2);
    prof.push([Math.max(0.7, Math.cos(t) * (DRUM.r + 0.35)), DRUM.y1 + Math.sin(t) * DRUM.dome]);
  }
  g.lathe({ profile: prof, segments: seg, crease: 80 });
  const yl = DRUM.y1 + DRUM.dome - 0.1;
  g.mat(M.wall);
  g.cyl({ r: 0.75, h: 1.4, y: yl, segments: g.seg(10, 8, 6) });
  g.mat(M.trim);
  g.cyl({ r: 0.95, r2: 0.2, h: 0.7, y: yl + 1.4, segments: g.seg(10, 8, 6) });
  g.mat(M.gold);
  g.ball({ r: 0.22, y: yl + 2.2, segments: g.seg(8, 6, 4) });
  g.box({ w: 0.12, h: 1.5, d: 0.12, y: yl + 2.3 });
  g.box({ w: 0.75, h: 0.12, d: 0.12, y: yl + 3.25 });
  g.pop();
}

export function build(k, env) {
  const g = k.geo(env);
  const M = materials(k);
  body(g, M);
  portico(g, M);
  drum(g, M);
  return g;
}

export function collision(c) {
  c.box({ x: 0, z: -D / 2, w: W, d: D, y0: 0, y1: EAVE + 0.9 });
  c.box({ x: 0, z: PORT.depth / 2, w: 11, d: PORT.depth, y0: 0, y1: PORT.podium });
  c.cylinder({ x: 0, z: DRUM.z, r: DRUM.r, y0: EAVE + 0.9, y1: DRUM.y1 + DRUM.dome });
}
