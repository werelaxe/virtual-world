/**
 * The Baltic Station on the Obvodny Canal (A. I. Krakau, 1855–1857; the Peterhof Station until 1872). Dossier: docs/style/landmarks.md
 * §4.4 (row `baltic-station`). Two pavilions of two storeys over open arcades, a gallery of nine arches with a balustrade between
 * them, behind it two square towers and a gable with the great half-round window of the hall and its clock.
 *
 * Measured on the frontal photograph of 1996 (PastVu 1996116; the footprint of the gallery and the pavilions gives the camera:
 * 57 m before the gallery), checked with 1967, 1994 and 1996 (126691): heights agree to about 0.3 m. The map has the towers at the
 * inner corners of the pavilions; the photograph puts them 3 m nearer to the axis, with a low wall between. The long sides, the
 * ranges along the platforms and the back are plain and guessed [E].
 *
 * Local frame: +z = north, onto the square of the station; +x = west; y = 0 the pavement.
 */
import { onRun } from '../../../world/landmark/ext/south-west/common.js';

export const meta = {
  id: 'baltic-station',
  name: 'Балтийский вокзал',
  replaces: [-2210356],
  at: { e: -947.87, n: -3572.58 },
  facing: 2.94,
  ground: 'curb',
  radius: 96,
  height: 21,
  midTo: 700,
  flood: { color: '#FFE4B8', strength: 0.5 },
  glass: { use: 'hall', look: [70, 60, 40, 40] },
  studio: { detail: [0, 9, 48, 26, 14, 10] },
};

/** Heights over the pavement. */
export const Y = {
  floor: 0.95, porch: 0.45, capital: 6.35, terrace: 7.4, rail: 8.4, // the gallery
  upper: 7.6, eave: 12.5, cornice: 13.75, parapet: 14.85, // the pavilions
  tower: 15.2, stage: 15.7, head: 19.2, top: 20.2, merlon: 20.85,
  arch: 9.05, rake: 14.35, apex: 17.5, shed: 13, ridge: 19.4, range: 8.0,
};
const GZ = 50, BACK = 42.6, PZ = 55.2, PX = [15.2, 27.7], TX = [7.35, 12.3], R = 5.15, BAY = 30.4 / 9;

function materials(k) {
  const K = k.KIND, T = k.PATTERN, wall = '#D8C692', white = '#EFEADC';
  return {
    wall: k.mat(K.plaster, wall),
    block: k.mat(K.plaster, wall, { pattern: T.ashlar, param: 46 }),
    course: k.mat(K.plaster, wall, { pattern: T.rustic, param: 46 }),
    inside: k.mat(K.plaster, wall, { ao: 0.5, flood: 0.5 }),
    dim: k.mat(K.plaster, '#CFC4A4', { ao: 0.38, flood: 0.4 }),
    plain: k.mat(K.plaster, '#D3C294', { flood: 0.2 }),
    white: k.mat(K.plaster, white),
    plinth: k.mat(K.stone, '#8B8882', { pattern: T.ashlar, param: 45 }),
    step: k.mat(K.stone, '#9A968E'),
    frame: k.mat(K.wood, '#5A4636'),
    door: k.mat(K.wood, '#5B4030'),
    bar: k.mat(K.flat, '#4C4F4E'),
    metal: k.mat(K.roof, '#8A9290'),
    roof: k.mat(K.roof, '#7E8A8C', { pattern: T.seams, param: 60, flood: 0 }),
    red: k.mat(K.roof, '#8E4A3C', { pattern: T.seams, param: 60, flood: 0 }),
    sign: k.mat(K.flat, '#EDEFF0', { flood: 1.5 }),
    pipe: k.mat(K.flat, '#D2C08E'),
  };
}

/** A pavilion of 12.5 x 18.2 m; `s` = -1 east, 1 west. Its arcades are open towards the square and towards the steps of the gallery. */
function pavilion(g, M, s) {
  const x0 = s < 0 ? -PX[1] : PX[0], x1 = x0 + 12.5, z0 = 37, path = [[x0, z0], [x0, PZ], [x1, PZ], [x1, z0]];
  const inner = s < 0 ? 2 : 0, arch = { w: 2.1, h: 5.65, y: 0, head: 'round' };
  const open = (seg, bay, bays) => seg === 1 || (seg === inner && (seg === 0 ? bay === bays - 1 : bay === 0));
  const f = g.facade({
    path, bay: 3.66, margin: 0.4, trimMat: M.white,
    plinth: { h: Y.porch, proj: 0.08, mat: M.plinth },
    storeys: [
      { h: Y.upper - Y.porch, mat: M.block, window: { w: 1.25, h: 3.2, sill: 1.5, head: 'round', bars: [2, 4], frameMat: M.frame, lit: 0.6, surround: { type: 'band', w: 0.25, proj: 0.05 } }, belt: { h: 0.9, proj: 0.34, entablature: true } },
      { h: Y.eave - Y.upper, mat: M.block, window: { w: 1.08, h: 2.6, sill: 1.18, head: 'round', bars: [2, 3], frameMat: M.frame, surround: { type: 'architrave', w: 0.32, proj: 0.07 }, pediment: { type: 'cornice', h: 0.22, proj: 0.24, gap: 0.12 }, apron: { h: 0.72 } } },
    ],
    orders: [{ order: 'tuscan', from: 0, to: 0, d: 0.58, pedestal: 1.05, proj: 0.16 }, { order: 'corinthian', from: 1, to: 1, d: 0.52, pedestal: 0.95, proj: 0.13 }],
    cornice: { h: Y.cornice - Y.eave, proj: 0.7, entablature: true, order: 'corinthian', modillions: true, dentils: true },
    parapet: { type: 'balustrade', h: Y.parapet - Y.cornice, pedestals: 3.66 },
    each: ({ seg, bay, bays, storey }) => {
      if (storey === 0 && open(seg, bay, bays)) return g.far ? { w: 2.1, h: 5.4, sill: 0.1, open: true } : { hole: arch };
      if (storey === 0 && seg === inner) return null; // behind the gallery
      return undefined;
    },
  });
  // the porch: what one sees through the arches
  const zb = GZ - 0.2, top = 6.6;
  if (!g.far) {
    g.mat(M.step).quad([x0, Y.porch, PZ], [x1, Y.porch, PZ], [x1, Y.porch, zb], [x0, Y.porch, zb]);
    g.mat(M.dim).quad([x0 + 0.1, top, zb], [x1 - 0.1, top, zb], [x1 - 0.1, top, PZ - 0.1], [x0 + 0.1, top, PZ - 0.1]);
    g.mat(M.inside).quad([x0 + 0.1, Y.porch, zb], [x1 - 0.1, Y.porch, zb], [x1 - 0.1, top, zb], [x0 + 0.1, top, zb]);
    // the walls of the porch from within: the outer side closed, the other two with their arches
    const lining = (a, b, xs) => onRun(g, a, b, (l) => { g.mat(M.inside); KIT.wallOpenings(g, { x0: 0, y0: Y.porch, w: l, h: top - Y.porch, holes: xs.map((x) => ({ x, y: Y.porch, w: arch.w, h: arch.h, head: 'round' })), depth: 0, z: 0 }); });
    const xl = x0 + 0.55, xr = x1 - 0.55, zp = PZ - 0.55, side = zp - (PZ - 2.14); // 2.14: the middle of the last bay from the corner
    lining([xr, zp], [xl, zp], [1.8, 5.7, 9.6]);
    lining([xl, zp], [xl, zb], s < 0 ? [] : [side]);
    lining([xr, zb], [xr, zp], s < 0 ? [zp - zb - side] : []);
    for (const s0 of f.segments) s0.frame(() => {
      s0.centres.forEach((x, i) => {
        if (!open(s0.index, i, s0.bays)) return;
        const y = Y.porch, h = arch.h, r = arch.w / 2;
        g.mat(M.inside);
        const out = KIT.openingOutline({ x, y, w: arch.w, h, head: 'round' }, g.seg(10, 6));
        out.forEach((a, i) => { const b = out[(i + 1) % out.length]; if (i) g.quad([a[0], a[1], 0], [b[0], b[1], 0], [b[0], b[1], -0.56], [a[0], a[1], -0.56]); });
        if (g.near) {
          const pts = KIT.archPoints(arch.w, r, 14).map((p) => [x + p[0], y + h - r + p[1]]);
          g.mat(M.white).sweepV({ path: pts, profile: [[0, 0], [0.1, 0], [0.1, 0.2], [0.05, 0.3], [0, 0.3]], z: 0, caps: true });
          for (const q of [-1, 1]) g.box({ w: 0.5, h: 0.2, d: 0.12, x: x + q * (r + 0.18), y: y + h - r - 0.2, z: 0.04, open: 'k' });
        }
      });
    });
    for (const x of [-3.9, 0, 3.9]) g.push().at(x0 + 6.25 + x, Y.porch, zb).mat(M.white).door({ w: 1.5, h: 3.6, transom: 0.8, mat: M.door, reveal: -0.05, lit: 1 }).pop();
  }
  g.mat(M.metal).quad([x0, Y.cornice + 0.02, PZ], [x1, Y.cornice + 0.02, PZ], [x1, Y.cornice + 0.02, z0], [x0, Y.cornice + 0.02, z0]);
  g.mat(M.plain).quad([x1, 0, z0], [x0, 0, z0], [x0, Y.cornice, z0], [x1, Y.cornice, z0]);
}

/** The gallery: nine shallow arched recesses with glazed doors in the middle, windows at the sides; the terrace on its roof. */
function gallery(g, M) {
  const w = 30.4, z = GZ, y = Y.floor, r = 1.22, crown = 5.75, holes = [], deep = 0.36;
  const at = (i) => (i + 0.5) * BAY - w / 2;
  for (let i = 0; i < 9; i++) holes.push({ x: at(i), y, w: 2 * r, h: crown - y, head: 'round' });
  g.mat(M.block);
  if (g.far) {
    g.quad([-w / 2, 0, z], [w / 2, 0, z], [w / 2, Y.terrace, z], [-w / 2, Y.terrace, z]);
    g.mat(KIT.M.glass);
    for (let i = 0; i < 9; i++) g.quad([at(i) - 0.7, 1, z + 0.05], [at(i) + 0.7, 1, z + 0.05], [at(i) + 0.7, 5.2, z + 0.05], [at(i) - 0.7, 5.2, z + 0.05]);
  } else {
    KIT.wallOpenings(g, { x0: -w / 2, y0: y, w, h: Y.capital - y, holes, depth: deep, z });
    const zi = z - deep, win = { w: 1.25, h: 3.35, head: 'round' }, sill = 1.75;
    const inner = [];
    for (let i = 0; i < 9; i++) inner.push(i > 2 && i < 6 ? { x: at(i), y, w: 1.6, h: 4.2, head: 'round' } : { x: at(i), y: y + sill - 0.9, w: win.w, h: win.h, head: 'round' });
    g.mat(M.wall);
    KIT.wallOpenings(g, { x0: -w / 2, y0: y, w, h: Y.capital - y, holes: g.near ? inner : [], depth: 0, z: zi });
    for (let i = 0; i < 9; i++) {
      const q = inner[i];
      g.mat(M.white);
      if (i > 2 && i < 6) g.door({ x: q.x, y: q.y, w: q.w, h: q.h, head: 'round', transom: 0.8, leaves: 2, mat: M.door, reveal: 0.12, z: zi, lit: 1 });
      else g.window({ x: q.x, y: q.y, w: q.w, h: q.h, head: 'round', bars: [2, 4], frameMat: M.frame, reveal: 0.12, z: zi, lit: 0.9 });
    }
    if (g.near) for (let i = 0; i < 9; i++) {
      const spring = crown - r;
      const pts = KIT.archPoints(2 * r, r, 14).map((p) => [at(i) + p[0], spring + p[1]]);
      g.mat(M.white).sweepV({ path: pts, profile: [[0, 0], [0.09, 0], [0.09, 0.2], [0.04, 0.32], [0, 0.32]], z, caps: true });
    }
  }
  // the pilasters on their pedestals
  if (!g.far) {
    const p = g.part((q) => {
      q.mat(M.white).box({ w: 0.72, h: 1.0, d: 0.24, z: 0.12, open: 'kb' });
      q.pilaster({ order: 'tuscan', h: Y.capital - Y.floor - 1.0, w: 0.54, y: 1.0, proj: 0.16 });
    });
    for (let i = 0; i <= 9; i++) g.put(p, Math.max(-w / 2 + 0.36, Math.min(w / 2 - 0.36, i * BAY - w / 2)), Y.floor, z);
  }
  const line = [[-w / 2, z], [w / 2, z]];
  g.mat(M.white).entablature({ path: line, y: Y.capital, h: Y.terrace - Y.capital, proj: 0.42, order: 'tuscan', caps: false });
  g.balustrade({ path: [[-w / 2, z + 0.1], [w / 2, z + 0.1]], y: Y.terrace, h: Y.rail - Y.terrace, pedestals: BAY, spacing: 0.27, thick: 0.24 });
  g.mat(M.metal).quad([-w / 2, Y.terrace, z], [w / 2, Y.terrace, z], [w / 2, Y.terrace, BACK], [-w / 2, Y.terrace, BACK]);
  // the terrace before the doors and its steps between the pavilions
  const t = 1.9, n = 6, run = 0.36;
  g.mat(M.step).quad([-w / 2, y, z + t], [w / 2, y, z + t], [w / 2, y, z], [-w / 2, y, z]);
  if (g.far) g.quad([-w / 2, 0, z + t], [w / 2, 0, z + t], [w / 2, y, z + t], [-w / 2, y, z + t]);
  else g.stairs({ w, n, rise: y / n, run, z: z + t + n * run, sides: false });
  // the name on its frame over the balustrade
  g.mat(M.bar);
  if (g.near) {
    for (const yy of [8.72, 9.95]) g.box({ w: 26, h: 0.07, d: 0.07, y: yy, z: z - 0.1 });
    for (let i = 0; i <= 13; i++) g.box({ w: 0.05, h: 2.6, d: 0.05, x: i * 2 - 13, y: Y.terrace, z: z - 0.14 });
  }
  if (!g.far) g.text({ text: 'БАЛТИЙСКИЙ ВОКЗАЛ', h: 1.18, w: 25.4, y: 8.8, z: z + 0.02, mat: M.sign, font: 'sans', bold: true, spacing: 0.12 });
}

/** The gable over the great window, the two towers, the walls between them and the pavilions. */
function centre(g, M) {
  const z = BACK, xi = TX[0], y0 = Y.terrace - 0.2, n = g.seg(28, 16, 10), wall = [[-xi, y0], [xi, y0], [xi, Y.rake], [0, Y.apex], [-xi, Y.rake]];
  const arc = [];
  for (let i = 0; i <= n; i++) { const a = Math.PI * (i / n); arc.push([R * Math.cos(a), Y.arch + R * Math.sin(a)]); }
  const hole = [[-R, y0 + 0.01], [R, y0 + 0.01], ...arc.slice(1, -1)];
  g.push().at(0, 0, z);
  g.mat(M.wall).extrude({ pts: wall, holes: [hole], z0: -0.5, z1: 0 });
  // the glass in upright strips, each a pane; lit in the evening like the hall behind it
  const strips = 10, zg = -0.42, topAt = (x) => Y.arch + Math.sqrt(Math.max(0, R * R - x * x));
  for (let i = 0; i < strips; i++) {
    const a = -R + (2 * R * i) / strips, b = -R + (2 * R * (i + 1)) / strips;
    g.mat({ ...KIT.M.glass, aux: g.litAux(1) }).face([[a, y0, zg], [b, y0, zg], [b, topAt(b) + 0.02, zg], [(a + b) / 2, topAt((a + b) / 2) + 0.02, zg], [a, topAt(a) + 0.02, zg]]);
  }
  if (!g.far) {
    g.mat(M.bar);
    for (let i = 1; i < strips * 2; i++) { const x = -R + (R * i) / strips, t = i % 4 === 0 ? 0.075 : 0.035; if (g.near || i % 2 === 0) g.quad([x - t, y0, zg + 0.05], [x + t, y0, zg + 0.05], [x + t, topAt(x), zg + 0.05], [x - t, topAt(x), zg + 0.05]); }
    for (let y = y0 + 0.9, j = 0; y < Y.arch + R - 0.3; y += 0.86, j++) { if (!g.near && j % 2) continue; const h = Math.sqrt(Math.max(0, R * R - Math.max(0, y - Y.arch) ** 2)); g.quad([-h, y - 0.035, zg + 0.06], [h, y - 0.035, zg + 0.06], [h, y + 0.035, zg + 0.06], [-h, y + 0.035, zg + 0.06]); }
  }
  // three rings round it, the middle one of small blocks
  const ring = (r, prof) => { const p = []; for (let i = 0; i <= n; i++) { const a = Math.PI - Math.PI * (i / n); p.push([r * Math.cos(a), Y.arch + r * Math.sin(a)]); } g.sweepV({ path: p, profile: prof, z: 0, caps: true }); };
  g.mat(M.white);
  if (g.far) ring(R, [[0.1, 0], [0.1, 1.3]]);
  else {
    ring(R, [[0, 0], [0.12, 0], [0.12, 0.42], [0, 0.46]]);
    ring(R + 0.82, [[0, 0], [0.2, 0.06], [0.24, 0.4], [0.16, 0.5], [0, 0.52]]);
    if (g.near) for (let i = 0; i < 58; i++) { const a = Math.PI * ((i + 0.5) / 58), r = R + 0.64; g.push().at(r * Math.cos(a), Y.arch + r * Math.sin(a), 0.05).rotZ((a * 180) / Math.PI - 90).box({ w: 0.16, h: 0.26, d: 0.1, y: -0.13, open: 'k' }).pop(); }
  }
  // the raking cornice with its blocks, the roof behind
  const rake = [[-xi - 0.1, Y.rake], [0, Y.apex], [xi + 0.1, Y.rake]], th = 1.25;
  g.mat(M.white).sweepV({ path: rake, profile: g.far ? [[0, 0], [0.6, 0.6], [0.6, th], [0, th]] : [[0, 0], [0.1, 0.02], [0.1, 0.5], [0.3, 0.72], [0.6, 0.78], [0.66, th - 0.1], [0.66, th], [0, th]], z: 0, caps: true });
  if (g.near) for (const s of [-1, 1]) for (let i = 0; i < 13; i++) { const t = (i + 0.5) / 13; g.push().at(s * xi * t, Y.apex - (Y.apex - Y.rake) * t + 0.52, 0.2).rotZ((-s * Math.atan2(Y.apex - Y.rake, xi) * 180) / Math.PI).box({ w: 0.22, h: 0.24, d: 0.22, open: 'k' }).pop(); }
  const k = th / Math.cos(Math.atan2(Y.apex - Y.rake, xi));
  g.mat(M.red);
  g.quad([-xi, Y.rake + k, 0.66], [0, Y.apex + k, 0.66], [0, Y.apex + k, -5.2], [-xi, Y.rake + k, -5.2]);
  g.quad([0, Y.apex + k, 0.66], [xi, Y.rake + k, 0.66], [xi, Y.rake + k, -5.2], [0, Y.apex + k, -5.2]);
  if (!g.far) g.push().at(0, 12.0, 0.02 + zg + 0.2).mat(M.bar).clock({ r: 0.72, y: 0, z: 0.05, face: '#F2F0E6', ink: '#22242A', rimMat: M.bar }).pop();
  g.pop();

  const wx = (TX[0] + TX[1]) / 2, w = TX[1] - TX[0], deep = 5;
  const tower = g.part((q) => {
    // lower stage: courses with a smooth middle, a square light and an arched window
    const p = [[-w / 2, 0], [w / 2, 0], [w / 2, -deep], [-w / 2, -deep]], W = 1.5;
    q.mat(M.course).wall({ path: p, closed: true, y: y0, h: Y.tower - y0 });
    if (!q.far) {
      q.mat(M.wall).quad([-W / 2 - 0.15, y0, 0.03], [W / 2 + 0.15, y0, 0.03], [W / 2 + 0.15, Y.tower, 0.03], [-W / 2 - 0.15, Y.tower, 0.03]);
      q.mat(M.white).window({ w: 0.8, h: 0.85, y: 12.95, z: 0.05, reveal: -0.03, bars: [1, 1], surround: { type: 'band', w: 0.22, proj: 0.06 }, sill: { h: 0.1, proj: 0.14 }, frameMat: M.frame });
      q.window({ w: 0.9, h: 1.9, y: 9.2, z: 0.05, reveal: -0.03, head: 'round', bars: [2, 3], surround: { type: 'band', w: 0.2, proj: 0.06 }, pediment: { type: 'cornice', h: 0.16, proj: 0.2 }, frameMat: M.frame });
    }
    q.mat(M.white).entablature({ path: p, closed: true, y: Y.tower - 0.55, h: Y.stage - Y.tower + 0.55, proj: 0.38, order: 'tuscan', dentils: true });
    // upper stage: coupled pilasters at the corners, an arched window on every side
    const a = w / 2 - 0.12, u = [[-a, -0.12], [a, -0.12], [a, -deep + 0.12], [-a, -deep + 0.12]], h = Y.head - Y.stage;
    if (q.far) q.mat(M.wall).wall({ path: u, closed: true, y: Y.stage, h });
    else q.facade({
      path: u, closed: true, y: Y.stage, bay: 4.6, trimMat: M.white, margin: 0.1,
      storeys: [{ h, mat: M.wall, window: { w: 1.05, h: 2.35, sill: 0.45, head: 'round', bars: [2, 3], frameMat: M.frame, surround: { type: 'architrave', w: 0.24, proj: 0.06 }, lit: 0.15 } }],
      cornice: { h: Y.top - Y.head, proj: 0.62, dentils: true, entablature: true, order: 'tuscan' },
    });
    if (!q.far) for (let i = 0; i < 4; i++) {
      const s = u[i], e = u[(i + 1) % 4];
      onRun(q, s, e, (l) => { q.mat(M.white); for (const x of [0.3, 0.98, l - 0.98, l - 0.3]) q.pilaster({ order: 'tuscan', h, w: 0.46, x, y: Y.stage, proj: 0.1 }); });
    } else q.mat(M.white).box({ w: w + 0.9, h: Y.top - Y.head, d: deep + 0.9, y: Y.head, z: -deep / 2 });
    // the parapet: corner blocks and balusters
    q.mat(M.metal).quad([-w / 2, Y.top + 0.01, 0], [w / 2, Y.top + 0.01, 0], [w / 2, Y.top + 0.01, -deep], [-w / 2, Y.top + 0.01, -deep]);
    q.mat(M.wall);
    for (const x of [-1, 1]) for (const zz of [-0.55, -deep + 0.55]) q.box({ w: 0.95, h: Y.merlon - Y.top, d: 0.95, x: x * (w / 2 - 0.5), y: Y.top, z: zz, open: 'b' });
    q.mat(M.white).balustrade({ path: [[-w / 2 + 0.3, -0.3], [w / 2 - 0.3, -0.3], [w / 2 - 0.3, -deep + 0.3], [-w / 2 + 0.3, -deep + 0.3]], closed: true, y: Y.top, h: 0.58, spacing: 0.24, thick: 0.18, pedestals: 0 });
  });
  for (const s of [-1, 1]) {
    g.put(tower, s * wx, 0, z);
    const a = s < 0 ? -PX[0] : TX[1], b = s < 0 ? -TX[1] : PX[0], h = 11.4;
    g.mat(M.course).quad([a, y0, z - 0.6], [b, y0, z - 0.6], [b, h, z - 0.6], [a, h, z - 0.6]);
    g.mat(M.white).sweep({ path: [[a, z - 0.6], [b, z - 0.6]], y: h, profile: [[0, 0], [0.12, 0.1], [0.3, 0.3], [0.34, 0.5], [0, 0.5]], caps: false });
    g.mat(M.metal).quad([a, h + 0.5, z - 0.3], [b, h + 0.5, z - 0.3], [b, h + 0.5, 37.3], [a, h + 0.5, 37.3]);
  }
}

/** The hall over the platforms and the ranges along it. */
function hall(g, M, env) {
  const x0 = -15.2, x1 = 15.4, zf = 37.4, zb = -50, xm = (x0 + x1) / 2, y0 = 4;
  g.mat(M.plain);
  const side = (a, b) => onRun(g, a, b, (l) => {
    g.mat(M.plain).quad([0, y0, 0], [l, y0, 0], [l, Y.shed, 0], [0, Y.shed, 0]);
    if (g.far) return;
    const n = 14;
    for (let i = 0; i < n; i++) g.mat(M.white).window({ w: 2.6, h: 3.0, x: ((i + 0.5) * l) / n, y: 9, reveal: -0.04, z: 0.02, head: 'round', bars: [4, 4], frameMat: M.bar, lit: 0.9, sill: false });
  });
  side([x0, zb], [x0, zf]);
  side([x1, zf], [x1, zb]);
  g.mat(M.wall).face([[x0, Y.terrace, zf], [x1, Y.terrace, zf], [x1, Y.shed, zf], [xm, Y.ridge, zf], [x0, Y.shed, zf]]);
  // the open end to the tracks: glass in a grid over the platforms
  g.mat({ ...KIT.M.glass, aux: g.litAux(1) });
  for (let i = 0; i < 6; i++) {
    const a = x1 - ((x1 - x0) * i) / 6, b = x1 - ((x1 - x0) * (i + 1)) / 6, t = (x) => Y.shed + (Y.ridge - Y.shed) * (1 - Math.abs(x - xm) / (xm - x0));
    g.face([[a, 4.2, zb], [b, 4.2, zb], [b, t(b), zb], [a, t(a), zb]]);
  }
  g.mat(M.dim).quad([x1, 0, zb + 0.6], [x0, 0, zb + 0.6], [x0, 4.4, zb + 0.6], [x1, 4.4, zb + 0.6]);
  if (g.near) { g.mat(M.bar); for (let i = 0; i <= 12; i++) { const x = x0 + ((x1 - x0) * i) / 12, t = Y.shed + (Y.ridge - Y.shed) * (1 - Math.abs(x - xm) / (xm - x0)); g.box({ w: 0.12, h: t - 4.2, d: 0.12, x, y: 4.2, z: zb - 0.06 }); } for (const y of [4.2, 7, 10, 13]) g.box({ w: x1 - x0, h: 0.14, d: 0.14, x: xm, y, z: zb - 0.07 }); }
  const e = 0.6, drop = ((Y.ridge - Y.shed) * e) / (xm - x0);
  for (const s of [-1, 1]) {
    const xe = s < 0 ? x0 - e : x1 + e, p = [[xe, Y.shed - drop, zf], [xm, Y.ridge, zf], [xm, Y.ridge, zb - 0.8], [xe, Y.shed - drop, zb - 0.8]];
    g.mat(M.red);
    if (s < 0) g.quad(...p); else g.quad(p[1], p[0], p[3], p[2]);
    if (!g.far) { const c = xm + (s * (xm - x0)) / 2, y = (Y.ridge + Y.shed) / 2 + 0.06, sl = (Y.ridge - Y.shed) / (xm - x0), hw = 1.5; g.mat(KIT.M.glass); for (let i = 0; i < 9; i++) { const za = zb + 4 + i * 9.2, q = [[c - hw, y + s * hw * sl, za + 6], [c + hw, y - s * hw * sl, za + 6], [c + hw, y - s * hw * sl, za], [c - hw, y + s * hw * sl, za]]; g.face(q); } }
  }
  // low ranges
  const lit = { w: 1.2, h: 2.1, sill: 1.1, bars: [2, 3], frameMat: M.frame, reveal: 0.18, surround: { type: 'band', w: 0.16, proj: 0.04 } };
  const range = (ring, h, blank = []) => {
    const two = h > 6;
    g.withLod('mid', () => g.facade({
      path: ring, closed: true, bay: 3.6, margin: 0.6, trimMat: M.white, segments: Object.fromEntries(blank.map((i) => [i, { blank: true }])),
      plinth: { h: 0.5, proj: 0.06, mat: M.plinth },
      storeys: two ? [{ h: 4, mat: M.plain, window: lit, belt: { h: 0.2, proj: 0.08 } }, { h: h - 4.5, mat: M.plain, window: { ...lit, h: 1.8, sill: 0.7 } }] : [{ h: h - 0.5, mat: M.plain, window: lit }],
      cornice: { h: 0.55, proj: 0.4 },
    }));
    const eave = KIT.offsetPath(ring, true, 0.3);
    g.mat(M.roof).face(eave.map((p) => [p[0], h + 0.56, p[1]]), { concave: true });
  };
  range([[34.1, -86.9], [16.6, -87.1], [15.4, -49], [15.4, 37], [27.6, 37], [27.6, 42.15], [34.6, 42.2], [34.8, 24.2], [25.9, 24.1], [26.5, -31.4], [29.2, -31.4], [29.6, -60.4], [33.8, -60.3]], Y.range, [2, 3, 4]);
  range([[-15.2, 24.1], [-27.1, 23.7], [-27.6, 37], [-15.2, 37]], Y.range, [2, 3]);
  const l1 = env.outline(-3216479), l2 = env.outline(-3216477);
  if (l1) range(l1.ring, Y.range);
  if (l2) range(l2.ring, 4.2);
}

let KIT = null;
export function build(k, env) {
  KIT = k;
  const g = k.geo(env), M = materials(k);
  gallery(g, M);
  for (const s of [-1, 1]) pavilion(g, M, s);
  centre(g, M);
  hall(g, M, env);
  return g;
}

export function collision(c) {
  c.osm();
  // the terrace before the gallery: walk up the steps
  c.floor([[-15.2, GZ + 1.9], [15.2, GZ + 1.9], [15.2, GZ], [-15.2, GZ]], Y.floor);
  c.steps({ x: 0, z: GZ + 1.9 + 6 * 0.36, w: 30.4, d: 6 * 0.36, n: 6, rise: Y.floor / 6, run: 0.36, deg: 0, y: 0 });
}
