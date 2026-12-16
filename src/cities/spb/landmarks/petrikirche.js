/**
 * Петрикирхе, Lutheran church of SS Peter and Paul (A. Bryullov, 1833–1838). Dossier: docs/style/landmarks.md
 * §4.3 (row `petrikirche`): set back 40 m in a court between two matching houses. Romanesque: a gabled front
 * with an arcaded loggia between **two square towers** with pyramid spires ≈ 32 m [E]. Wall `#E6DDBE` [E].
 *
 * Local frame: origin = the middle of the front on the pavement (OSM `75374318`, a 30.1 × 57.3 m rectangle),
 * facing 192.9 (towards Nevsky); the nave runs back to z = −57.3.
 *
 * Levels [E]: nave walls 14 m with a gabled roof to 20 m; the front gable to 22.5 m; the towers 6.5 m square
 * to 24 m, their pyramid spires to 31.6 m, crosses to 32.6 m.
 */
export const meta = {
  id: 'petrikirche',
  name: 'Лютеранская церковь Святых Петра и Павла',
  replaces: [75374318],
  at: { e: 447.0, n: -270.53 },
  facing: 192.9,
  ground: 'curb',
  radius: 40,
  height: 33,
  flood: { color: '#FFF0DA', strength: 0.9 },
  studio: { detail: [0, 9, 0, 22, 10, 8] },
};

const W = 30.06, L = 57.3;
const TW = 6.5; // tower side
const TOWER = { top: 24.0, spire: 7.6 };
const NAVE = { eave: 14.0, ridge: 20.0 };
const GABLE = { y0: 15.2, apex: 22.5 };
const HX = W / 2;

function materials(k) {
  const K = k.KIND;
  return {
    wall: k.mat(K.plaster, '#E6DDBE'),
    trim: k.mat(K.plaster, '#F3EFE4'),
    shade: k.mat(K.plaster, '#D3C9A8'),
    stone: k.mat(K.stone, '#8D877F', { pattern: k.PATTERN.ashlar, param: 40 }),
    roof: k.mat(K.roof, '#5F676A', { pattern: k.PATTERN.seams, param: 50 }),
    spire: k.mat(K.roof, '#596265', { pattern: k.PATTERN.seams, param: 40 }),
    door: k.mat(K.wood, '#4A3122', { pattern: k.PATTERN.planks, param: 16 }),
    dark: k.mat(K.flat, '#2A2725'),
    statue: k.mat(K.stone, '#E4E0D6'),
    gold: k.M.gold,
    glass: k.M.glass,
  };
}

/** A Romanesque corbel table (a row of small arches) under a cornice, along x from x0 to x1 at y, in plane z. */
function corbels(g, x0, x1, y, z, span = 0.9) {
  if (!g.near) return;
  const n = Math.max(1, Math.round((x1 - x0) / span));
  const s = (x1 - x0) / n;
  for (let i = 0; i < n; i++) {
    const cx = x0 + (i + 0.5) * s;
    g.box({ w: 0.12, h: 0.45, d: 0.14, x: x0 + i * s, y: y - 0.45, z: z + 0.07 });
    const path = [];
    for (let j = 0; j <= 6; j++) {
      const a = Math.PI * (1 - j / 6);
      path.push([cx + Math.cos(a) * s * 0.42, y - 0.35 + Math.sin(a) * s * 0.42]);
    }
    g.sweepV({ path, profile: [[0, 0], [0.12, 0], [0.12, 0.1], [0, 0.12]], z });
  }
  g.box({ w: x1 - x0, h: 0.4, d: 0.35, x: (x0 + x1) / 2, y, z: z + 0.17 });
}

/** An arched panel `w` × `h` (to the crown) with its sill at y, in the plane z, as a polygon facing +z. */
function archPanel(x, y, w, h, z) {
  const r = w / 2, pts = [[x + r, y, z]];
  for (let j = 0; j <= 8; j++) pts.push([x + Math.cos((Math.PI * j) / 8) * r, y + h - r + Math.sin((Math.PI * j) / 8) * r, z]);
  pts.push([x - r, y, z]);
  return pts;
}

function tower(g, M, side) {
  const cx = side * (HX - TW / 2);
  g.push().at(cx, 0, -TW / 2);
  g.mat(M.wall);
  g.prism({ pts: [[-TW / 2, -TW / 2], [TW / 2, -TW / 2], [TW / 2, TW / 2], [-TW / 2, TW / 2]], y0: 0, y1: TOWER.top, bottom: false, top: false });
  g.mat(M.stone);
  g.box({ w: TW + 0.2, h: 0.8, d: TW + 0.2, y: 0 });
  g.mat(M.trim);
  // three stages, each closed by a string course; corner lisenes
  for (const y of [8.6, 15.6, TOWER.top - 0.6]) g.box({ w: TW + 0.3, h: 0.55, d: TW + 0.3, y });
  if (!g.far) for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) g.box({ w: 0.55, h: TOWER.top - 0.8, d: 0.55, x: x * (TW / 2 - 0.2), y: 0.8, z: z * (TW / 2 - 0.2) });
  // each face: a niche with an apostle (front, ground stage), a twin window, the belfry openings
  for (let f = 0; f < 4; f++) {
    g.push().rotY(f * 90).at(0, 0, TW / 2);
    if (f === 0 && g.near) {
      // a blind niche (a shaded arched panel) with the apostle on a console before it
      g.mat(M.shade);
      const pts = [[0.9, 2.2, 0.02]];
      for (let j = 0; j <= 8; j++) pts.push([Math.cos((Math.PI * j) / 8) * 0.9, 5.3 + Math.sin((Math.PI * j) / 8) * 0.9, 0.02]);
      pts.push([-0.9, 2.2, 0.02]);
      g.face(pts);
      g.mat(M.trim);
      g.box({ w: 1.3, h: 0.3, d: 0.6, y: 2.0, z: 0.3 });
      g.mat(M.statue);
      g.push().at(0, 2.3, 0.35);
      g.figure({ h: 2.6, pose: side < 0 ? 'blessing' : 'contrapposto', robe: 'long', holdL: side < 0 ? undefined : 'sword', holdR: side < 0 ? 'staff' : undefined });
      g.pop();
    }
    g.mat(M.trim);
    if (g.near) {
      // the panes and the dark belfry openings behind the frames (the tower walls are not cut)
      g.mat(M.glass);
      for (const dx of [-0.8, 0.8]) g.face(archPanel(dx, 11.2, 1.0, 2.8, 0.012));
      g.mat(M.dark);
      for (const dx of [-1.0, 1.0]) g.face(archPanel(dx, 17.6, 1.4, 4.2, 0.012));
      g.mat(M.trim);
      for (const dx of [-0.8, 0.8]) g.window({ w: 1.0, h: 2.8, x: dx, y: 11.2, z: 0.02, head: 'round', bars: [1, 2], glassMat: M.glass, frameMat: M.trim, trimMat: M.trim, surround: 'band', sill: true, lit: 0.25 });
      // belfry: twin arched openings, dark
      g.mat(M.shade);
      for (const dx of [-1.0, 1.0]) g.window({ w: 1.4, h: 4.2, x: dx, y: 17.6, z: 0.02, head: 'round', bars: false, glassMat: M.dark, frameMat: M.trim, trimMat: M.trim, surround: 'band', sill: true, lit: 0 });
      g.mat(M.trim);
      corbels(g, -TW / 2 + 0.3, TW / 2 - 0.3, TOWER.top - 0.6, 0.01, 0.8);
    } else {
      g.mat(M.shade);
      g.quad([-2.0, 17.6, 0.02], [2.0, 17.6, 0.02], [2.0, 22.4, 0.02], [-2.0, 22.4, 0.02]);
    }
    g.pop();
  }
  // the pyramid spire with four little gables at its foot
  g.mat(M.spire);
  const yb = TOWER.top, yt = TOWER.top + TOWER.spire;
  const h = TW / 2 + 0.15;
  const c = [[-h, -h], [h, -h], [h, h], [-h, h]];
  for (let i = 0; i < 4; i++) {
    const a = c[i], b = c[(i + 1) % 4];
    g.face([[a[0], yb, a[1]], [0, yt, 0], [b[0], yb, b[1]]].reverse());
  }
  if (!g.far) {
    for (let f = 0; f < 4; f++) {
      g.push().rotY(f * 90).at(0, yb, h - 0.6);
      g.extrude({ pts: [[-1.4, 0], [1.4, 0], [0, 1.6]], z0: -0.6, z1: 0.6 });
      g.pop();
    }
  }
  g.mat(M.gold);
  g.ball({ r: 0.22, y: yt, segments: g.seg(8, 6, 4) });
  g.box({ w: 0.12, h: 1.4, d: 0.12, y: yt });
  g.box({ w: 0.7, h: 0.12, d: 0.12, y: yt + 0.95 });
  g.pop();
}

/** The front between the towers: loggia of three arches, the great window, the gable. */
function centre(g, M) {
  const x0 = -HX + TW, x1 = HX - TW, w = x1 - x0;
  g.mat(M.wall);
  const holes = !g.near ? [] : [-1, 0, 1].map((i) => ({ x: i * 3.9, y: 0.8, w: 3.1, h: 6.2, head: 'round' }));
  if (g.near) {
    holes.push({ x: 0, y: 9.0, w: 3.0, h: 5.0, head: 'round' });
    for (const s of [-1, 1]) holes.push({ x: s * 2.6, y: 9.6, w: 1.3, h: 3.6, head: 'round' });
  }
  g.push().at(0, 0, -0.4);
  if (!g.near) g.quad([x0, 0, 0], [x1, 0, 0], [x1, GABLE.y0, 0], [x0, GABLE.y0, 0]);
  else g.wallOpenings({ x0, y0: 0, w, h: GABLE.y0, holes, depth: 0 });
  // the gable
  g.extrude({ pts: [[x0, GABLE.y0], [x1, GABLE.y0], [0, GABLE.apex]], z0: -0.6, z1: 0 });
  g.mat(M.trim);
  // raking cornices and a cross at the apex
  if (!g.near) {
    // the loggia and the window group as shaded panels
    g.mat(M.shade);
    for (const i of [-1, 0, 1]) g.quad([i * 3.9 - 1.55, 0.8, 0.02], [i * 3.9 + 1.55, 0.8, 0.02], [i * 3.9 + 1.55, 7.0, 0.02], [i * 3.9 - 1.55, 7.0, 0.02]);
    g.quad([-1.5, 9.0, 0.02], [1.5, 9.0, 0.02], [1.5, 14.0, 0.02], [-1.5, 14.0, 0.02]);
  } else {
    g.sweepV({ path: [[x0 - 0.3, GABLE.y0 - 0.1], [0, GABLE.apex + 0.1], [x1 + 0.3, GABLE.y0 - 0.1]], profile: [[0, 0], [0.35, 0], [0.35, 0.25], [0, 0.4]], z: 0, caps: true });
    corbels(g, x0 + 0.2, x1 - 0.2, GABLE.y0, 0.01, 0.95);
    // the window group
    for (const [x, y, ww, hh] of [[0, 9.0, 3.0, 5.0], [-2.6, 9.6, 1.3, 3.6], [2.6, 9.6, 1.3, 3.6]]) g.window({ w: ww, h: hh, x, y, z: 0, head: 'round', bars: [ww > 2 ? 3 : 1, 4], glassMat: M.glass, frameMat: M.trim, trimMat: M.trim, surround: 'band', sill: true, lit: 0.45 });
    // the loggia: columns between the arches, archivolts, the doors in its back wall
    for (const i of [-1, 0, 1]) {
      const path = [];
      for (let j = 0; j <= 8; j++) {
        const a = Math.PI * (1 - j / 8);
        path.push([i * 3.9 + Math.cos(a) * 1.55, 0.8 + 6.2 - 1.55 + Math.sin(a) * 1.55]);
      }
      g.sweepV({ path, profile: [[0, 0], [0.14, 0], [0.14, 0.32], [0, 0.36]], z: 0 });
    }
    for (const x of [-5.85, -1.95, 1.95, 5.85]) g.column({ order: 'tuscan', h: 5.3, d: 0.45, x, y: 0.8, z: -0.15 });
    g.mat(M.shade);
    g.box({ w: 11.8, h: 7.2, d: 0.2, x: 0, y: 0.6, z: -2.8 });
    g.box({ w: 11.8, h: 0.2, d: 2.6, x: 0, y: 7.0, z: -1.3 });
    for (const s of [-1, 1]) g.box({ w: 0.2, h: 6.6, d: 2.6, x: s * 5.95, y: 0.6, z: -1.4 });
    g.mat(M.trim);
    for (const x of [-3.9, 0, 3.9]) g.door({ w: 1.8, h: 3.6, x, y: 0.8, z: -2.35, head: 'round', mat: M.door, trimMat: M.trim, surround: 'band', leaves: 2, panels: [1, 3] });
  }
  g.mat(M.stone);
  g.box({ w, h: 0.8, d: 2.9, x: 0, y: 0, z: -1.25 });
  g.mat(M.gold);
  g.box({ w: 0.14, h: 1.6, d: 0.14, y: GABLE.apex });
  g.box({ w: 0.8, h: 0.14, d: 0.14, y: GABLE.apex + 1.1 });
  g.pop();
}

/** Nave: plain Romanesque walls with tall round-headed windows and lisenes, gabled roof. */
function nave(g, M) {
  const z0 = -TW, z1 = -L, zr = -1.0;
  const path = [[HX, z0], [HX, z1], [-HX, z1], [-HX, z0]];
  g.withLod(g.near ? 'near' : 'far', () => g.facade({
    path,
    y: 0,
    bay: 5.6,
    margin: 1.0,
    plinth: { h: 0.8, proj: 0.08, mat: M.stone },
    storeys: [{ h: NAVE.eave - 1.4, mat: M.wall, window: { w: 2.0, h: 6.6, sill: 3.2, head: 'round', bars: [2, 5], surround: 'band', lit: 0.4 } }],
    trimMat: M.trim,
    orders: [{ order: 'tuscan', from: 0, to: 0, type: 'pilaster', d: 0.7 }],
    cornice: { h: 0.6, proj: 0.45 },
  }));
  // the back gable and the roof
  g.mat(M.wall);
  g.push().at(0, 0, z1);
  g.extrude({ pts: [[-HX, NAVE.eave], [0, NAVE.ridge], [HX, NAVE.eave]], z0: 0, z1: 0.4 });
  g.pop();
  g.mat(M.roof);
  const e = NAVE.eave - 0.1, r = NAVE.ridge;
  const o = 0.45;
  g.quad([-HX - o, e, z1 - o], [-HX - o, e, zr], [0, r, zr], [0, r, z1 - o]);
  g.quad([HX + o, e, zr], [HX + o, e, z1 - o], [0, r, z1 - o], [0, r, zr]);
}

export function build(k, env) {
  const g = k.geo(env);
  const M = materials(k);
  tower(g, M, -1);
  tower(g, M, 1);
  centre(g, M);
  nave(g, M);
  return g;
}

export function collision(c) {
  c.box({ x: 0, z: -L / 2, w: W, d: L, y0: 0, y1: NAVE.eave });
  for (const s of [-1, 1]) c.box({ x: s * (HX - TW / 2), z: -TW / 2, w: TW, d: TW, y0: 0, y1: TOWER.top });
}
