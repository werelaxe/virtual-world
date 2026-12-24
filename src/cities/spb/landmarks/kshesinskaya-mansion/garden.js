/**
 * Kshesinskaya mansion: the low block with the winter garden along the south side: two tall windows under a frieze, the pavilion with
 * the glazed bay under a vault of glass, the garden stair with its vases. After PastVu 117813, 1809338, 598623 (avenue side) and
 * 331613 (garden side, 1912). Pure, worker-safe.
 */
import { LOW, Y } from './plan.js';
import { onRun, stroke, leaf, sash, lintel, bar, line, circle, swag, wreath, wall, eave, parapet, chimney, lid } from './parts.js';

const box = (g, x0, x1, y0, y1, d, z = 0, open = 'k') => g.box({ w: x1 - x0, h: y1 - y0, d, x: (x0 + x1) / 2, y: y0, z: z + d / 2, open });

/** The rough foot of the block with its ledge. */
function foot(g, M, L) {
  g.mat(M.rough);
  box(g, 0, L, -0.4, 1.3, 0.12, 0, 'kb');
  if (!g.far) box(g.mat(M.ledge), 0, L, 1.3, 1.44, 0.18);
}

const low = (x, w = 1.4, extra = {}) => ({ x, w, y: LOW.sill, h: LOW.head - LOW.sill, ...extra });

/** A brick wall of the block with tall windows under iron lintels. */
function run(g, M, a, b, holes, { y1 = LOW.eave + 0.15, far, more } = {}) {
  wall(g, a, b, { y1, mat: M.brick, holes, far, farMat: M.farBrick });
  onRun(g, a, b, (L) => {
    foot(g, M, L);
    if (g.far) return;
    for (const h of holes) {
      sash(g, M, { ...h, t: 0.72, n: 2, lit: 0.4 });
      lintel(g, M, h.x - h.w / 2 - 0.16, h.x + h.w / 2 + 0.16, h.y + h.h, 0.24, [h.x - h.w / 2, h.x + h.w / 2]);
      box(g.mat(M.sand), h.x - h.w / 2 - 0.05, h.x + h.w / 2 + 0.05, h.y - 0.13, h.y, 0.14);
    }
    if (more) more(L);
  });
}

/** Two wreaths side by side tied with ribbons, as on the parapet of the pavilion. */
function pair(g, M) {
  g.mat(M.cast);
  for (const s of [-1, 1]) {
    g.push().at(s * 0.75, 0, 0.03);
    wreath(g, 0.2, 0.09);
    if (g.near) for (const q of [-1, 1]) leaf(g, q * 0.1, 0.16, 0.3, 90 - q * 55, 0, 0.08, 0.05, 2);
    g.pop();
  }
}

/** The bay of iron and glass: half-round ends, a flat middle with an oval wreath, a vault of glass over a cornice. */
function bay(g, M) {
  const B = LOW.bay, z0 = 0, nEnd = g.seg(8, 4, 2), nMid = g.seg(6, 2, 1);
  // the plan as [x, z] at the scale s of the ends (1 = the wall of glass, 0 = the wall of the house)
  const plan = (s) => {
    const p = [];
    for (let i = 0; i <= nEnd; i++) { const t = (i / nEnd) * (Math.PI / 2); p.push([-B.flat - B.rx * Math.cos(t) * s, z0 + B.d * Math.sin(t) * s]); }
    for (let i = 1; i < nMid; i++) p.push([-B.flat + (2 * B.flat * i) / nMid, z0 + B.d * s]);
    for (let i = nEnd; i >= 0; i--) { const t = (i / nEnd) * (Math.PI / 2); p.push([B.flat + B.rx * Math.cos(t) * s, z0 + B.d * Math.sin(t) * s]); }
    return p;
  };
  const P = plan(1), glassMat = () => g.mat({ ...M.glassPale, aux: g.litAux(0.9) });
  // the granite foot
  g.mat(M.rough).prism({ pts: P, y0: -0.4, y1: B.foot - 0.12, top: false, bottom: false });
  g.mat(M.ledge).sweep({ path: P, y: B.foot - 0.12, profile: [[0, 0], [0.08, 0], [0.08, 0.12], [-0.1, 0.14]], caps: false });
  // the glass
  glassMat();
  const uv = [[0, 0], [1, 0], [1, 1], [0, 1]];
  for (let i = 0; i + 1 < P.length; i++) g.quad([P[i][0], B.foot, P[i][1]], [P[i + 1][0], B.foot, P[i + 1][1]], [P[i + 1][0], B.spring, P[i + 1][1]], [P[i][0], B.spring, P[i][1]], uv);
  const m = g.seg(5, 3, 2), rows = Array.from({ length: m + 1 }, (_, j, a = (j / m) * (Math.PI / 2)) => ({ p: plan(Math.max(0.02, Math.cos(a))), y: B.spring + 0.12 + B.rise * Math.sin(a) }));
  g.mat({ ...M.glassPale, aux: g.litAux(0.9) });
  for (let j = 0; j < m; j++) for (let i = 0; i + 1 < P.length; i++) {
    const [a, b] = [rows[j], rows[j + 1]], v = ([x, z], y) => [x, y, z];
    g.quad(v(a.p[i], a.y), v(a.p[i + 1], a.y), v(b.p[i + 1], b.y), v(b.p[i], b.y), uv);
  }
  // the iron: the cornice at the springing, a belt with leaves, uprights, glazing bars
  g.mat(M.frameLight).sweep({ path: P, y: B.spring - 0.08, profile: g.near ? [[0, 0], [0.07, 0.02], [0.1, 0.1], [0.14, 0.2], [0, 0.24]] : [[0, 0], [0.14, 0.12], [0, 0.24]], caps: false });
  if (g.far) return;
  g.sweep({ path: P, y: 4.35, profile: [[0, 0], [0.07, 0.02], [0.09, 0.14], [0, 0.2]], caps: false });
  g.sweep({ path: P, y: B.foot, profile: [[0, 0], [0.05, 0], [0.05, 0.12], [0, 0.12]], caps: false });
  const main = (i) => i === 0 || i === P.length - 1 || i === nEnd || i === nEnd + nMid;
  for (let i = 0; i < P.length; i++) {
    const w = i === nEnd || i === nEnd + nMid ? 0.3 : main(i) ? 0.16 : 0.045, [x, z] = P[i];
    if (!g.near && !main(i)) continue;
    g.box({ w, h: B.spring - B.foot, d: w, x, y: B.foot, z, open: 'tb' });
  }
  const hoop = (p, y, w) => {
    for (let i = 0; i + 1 < p.length; i++) {
      const [a, b] = [p[i], p[i + 1]], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, n = [(-dz / l) * 0.03, (dx / l) * 0.03];
      g.quad([a[0] + n[0], y, a[1] + n[1]], [b[0] + n[0], y, b[1] + n[1]], [b[0] + n[0], y + w, b[1] + n[1]], [a[0] + n[0], y + w, a[1] + n[1]]);
    }
  };
  if (g.near) {
    for (const y of [1.9, 2.75, 3.6, 5.0]) hoop(P, y, 0.04);
    for (let j = 1; j < m; j++) hoop(rows[j].p, rows[j].y + 0.02, 0.045);
  }
  // the ribs of the vault
  for (let i = 0; i < P.length; i++) {
    if (!g.near && !main(i)) continue;
    const w = i === nEnd || i === nEnd + nMid ? 0.15 : main(i) ? 0.07 : 0.025; // the two broad arches between the ends and the middle
    for (let j = 0; j < m; j++) {
      const a = rows[j], b = rows[j + 1];
      g.capsule([a.p[i][0], a.y, a.p[i][1]], [b.p[i][0], b.y, b.p[i][1]], w, w, { segments: 4, rings: 1 });
    }
  }
  if (!g.near) return;
  // the oval wreath in the flat middle, leaves on the belt
  g.mat(M.cast).push().at(0, 3.55, z0 + B.d + 0.05);
  g.push().scale(1, 1.35, 1);
  wreath(g, 0.62, 0.1);
  line(g, circle(0, 0, 0.62, 18), 0.05);
  g.pop();
  g.pop();
  for (let i = 0; i + 1 < P.length; i++) {
    const [a, b] = [P[i], P[i + 1]];
    onRun(g, a, b, (L) => { g.push().at(0, 0, 0.08); for (const q of [55, 125]) leaf(g, L / 2, 4.5, 0.26, q, 0, 0.12, 0.05, 2); g.pop(); });
  }
}

/** A stone vase on a post. */
function vase(p, M) {
  p.mat(M.brick).box({ w: 0.62, h: 1.1, d: 0.62, open: 'b' });
  p.mat(M.ledge).box({ w: 0.76, h: 0.12, d: 0.76, y: 1.1 });
  p.mat(M.sand).lathe({ y: 1.22, profile: [[0.16, 0], [0.16, 0.06], [0.08, 0.14], [0.1, 0.2], [0.3, 0.4], [0.33, 0.55], [0.38, 0.6], [0.34, 0.62], [0, 0.5]], segments: p.seg(12, 6), capBottom: false });
}

/** The garden stair in the angle before the door: a landing between brick walls, a flight down, vases on every post. */
function stair(g, M, L) {
  const y = 1.5, x0 = 2.6, x1 = L - 0.02, d = 2.1, P = g.far ? null : g.part((p) => vase(p, M));
  g.mat(M.brick);
  box(g, x0, x1, -0.4, y - 0.1, d, 0, 'kb');
  box(g.mat(M.ledge), x0 - 0.06, x1, y - 0.1, y, d + 0.06, 0);
  if (g.far) return;
  const s0 = L - 2.45, s1 = L - 0.75; // the flight
  g.mat(M.foot);
  const n = 9, rise = y / n, r = 0.32;
  for (let i = 0; i < n - 1; i++) box(g, s0, s1, -0.2, y - (i + 1) * rise, r, d + i * r, 'kb');
  const len = r * (n - 1);
  for (const [a, b] of [[s0 - 0.3, s0], [s1, s1 + 0.3]]) {
    g.mat(M.brick).push().at((a + b) / 2, 0, d).rotY(-90);
    g.extrude({ pts: [[0, -0.4], [len, -0.4], [len, 0.55], [0, y + 0.75]], z0: -0.15, z1: 0.15 });
    g.pop();
    g.put(P, (a + b) / 2, -0.2, d + len + 0.2);
    g.put(P, (a + b) / 2, y - 0.25, d - 0.2);
  }
  g.mat(M.brick);
  box(g, x0, x0 + 0.3, y, y + 0.75, d, 0, 'kb');
  box(g, x0, s0 - 0.5, y, y + 0.75, 0.3, d - 0.3, 'b');
  g.put(P, x0 + 0.2, y - 0.25, d - 0.2);
}

export function garden(g, k, M) {
  const { a, step, pav, c, d, e, f, h, eave: ey, pavEave, parapet: py } = LOW;
  // the avenue side: two wide windows between iron posts, the frieze with swags over them
  const wide = [[2.35, 1.75], [5.45, 1.75]].map(([x, w]) => ({ x, w, y: 2.3, h: 3.25 }));
  wall(g, a, step, { y1: ey + 0.15, mat: M.brick, holes: wide, far: [2, 1], farMat: M.farBrick });
  onRun(g, a, step, (L) => {
    foot(g, M, L);
    if (g.far) return;
    g.mat(M.granite);
    for (const [x0, x1] of [[0, 1.47], [3.23, 4.57], [6.33, L]]) box(g, x0, x1, 1.44, 3.3, 0.06, 0, 'kb');
    for (const w of wide) {
      sash(g, M, { ...w, t: 0.72, n: 2, lit: 0.5 });
      box(g.mat(M.sand), w.x - w.w / 2 - 0.1, w.x + w.w / 2 + 0.1, 5.55, 5.85, 0.1);
      box(g, w.x - w.w / 2 - 0.05, w.x + w.w / 2 + 0.05, 2.17, 2.3, 0.14);
      g.mat(M.tile).quad([w.x - 1.1, 6.0, 0.02], [w.x + 1.1, 6.0, 0.02], [w.x + 1.1, ey, 0.02], [w.x - 1.1, ey, 0.02]);
      g.mat(M.cast).push().at(w.x - 1.05, 0, 0.02);
      swag(g, 2.1, 6.72, 0.34, 0.14);
      g.pop();
    }
    g.mat(M.cast);
    for (const x of [1.1, 3.55, 4.25, 6.7]) box(g, x - 0.05, x + 0.05, 4.6, ey, 0.1);
  });
  // the pavilion with the bay
  const Lp = c[0] - pav[0];
  g.mat(M.brick).quad([pav[0], -0.4, step[1]], [pav[0], -0.4, pav[1]], [pav[0], py, pav[1]], [pav[0], py, step[1]].map((v, i) => (i === 2 ? -9 : v)));
  g.quad([pav[0], ey, -9], [pav[0], ey, pav[1]], [pav[0], py, pav[1]], [pav[0], py, -9]);
  wall(g, pav, c, { y1: py, mat: M.brick });
  onRun(g, pav, c, (L) => {
    foot(g, M, L);
    if (!g.far) for (const x of [0.35, L - 0.35]) box(g.mat(M.sand), x - 0.14, x + 0.14, 4.2, pavEave, 0.09);
    g.push().at(LOW.bay.x - pav[0], 0, 0);
    bay(g, M);
    if (!g.far) {
      g.at(0, 8.42, 0);
      pair(g, M);
    }
    g.pop();
  });
  // the south side: a high window of the winter garden, plain ones, and the garden side with the stair
  const grid = { x: 4.2, w: 4.0, y: 1.6, h: 5.0 };
  run(g, M, c, d, [low(9.2), low(12.4), low(15.2)], {
    y1: py, far: [4, 1], more: () => {
      g.mat({ ...M.glassPale, aux: g.litAux(0.9) }).quad([grid.x - 2, grid.y, 0.03], [grid.x + 2, grid.y, 0.03], [grid.x + 2, grid.y + grid.h, 0.03], [grid.x - 2, grid.y + grid.h, 0.03], [[0, 0], [1, 0], [1, 1], [0, 1]]);
      g.mat(M.frameLight);
      const nx = g.seg(8, 4), ny = g.seg(7, 3);
      for (let i = 0; i <= nx; i++) box(g, grid.x - 2 + (i * 4) / nx - (i % 4 ? 0.025 : 0.08), grid.x - 2 + (i * 4) / nx + (i % 4 ? 0.025 : 0.08), grid.y, grid.y + grid.h, i % 4 ? 0.07 : 0.12, 0.02);
      for (let i = 0; i <= ny; i++) box(g, grid.x - 2, grid.x + 2, grid.y + (i * grid.h) / ny - 0.03, grid.y + (i * grid.h) / ny + 0.03, 0.08, 0.02);
    },
  });
  run(g, M, d, e, [low(1.55), { ...low(4.4, 1.25), y: 1.5, h: LOW.head - 1.5 }], { y1: pavEave + 0.2, far: [2, 1], more: (L) => stair(g, M, L) });
  if (g.far) onRun(g, d, e, (L) => stair(g, M, L));
  run(g, M, e, f, []);
  run(g, M, f, h, [low(2.2), low(5.6), low(9.4)], { far: [3, 1] });
  // eaves, parapets, roofs
  eave(g, M, [[13.0, a[1]], [20.9, step[1]]], ey, 0.9, { h: 0.34 });
  eave(g, M, [[24.83, -22.6], f, [12.65, -24.35]], ey, 0.9, { h: 0.34 });
  const top = [[pav[0], -9], pav, c, d, [24.6, -23.11]];
  eave(g, M, top, pavEave, 0.95, { h: 0.4 });
  parapet(g, M, M.brick, [[pav[0] + 0.02, -8.9], [pav[0] + 0.02, pav[1] - 0.02], [c[0] - 0.02, c[1] - 0.02], [d[0] - 0.02, -13]], pavEave + 0.4, py);
  // the parapet of the pavilion rises at both ends of its front (PastVu 1984035, 1809338)
  if (!g.far) for (const [x, w, dep] of [[pav[0] + 1.22, 2.4, 2.6], [c[0] - 0.77, 1.5, 1.6]]) {
    g.mat(M.brick).box({ w, h: 0.62, d: dep, x, y: py + 0.1, z: pav[1] - 0.02 - dep / 2, open: 'b' });
    g.mat(M.eave).box({ w: w + 0.12, h: 0.1, d: dep + 0.12, x, y: py + 0.72, z: pav[1] - 0.02 - dep / 2 });
  }
  lid(g, M.roof, [[13, a[1]], [20.9, step[1]], [20.9, -23.2], e, f, h], ey + 0.42);
  lid(g, M.roof, [[pav[0], pav[1]], c, d, [pav[0], -23.11]], pavEave + 0.5);
  g.mat(M.brick).quad([20.8, ey + 0.3, -23.11], [20.8, ey + 0.3, -8.9], [20.8, pavEave + 0.52, -8.9], [20.8, pavEave + 0.52, -23.11]);
  if (!g.far) {
    // posts and rail of the terrace over the low part
    for (const x of [14.2, 17.2, 20.2]) g.mat(M.brick).box({ w: 0.5, h: 0.95, d: 0.5, x, y: ey + 0.4, z: -6.5, open: 'b' }), g.mat(M.eave).box({ w: 0.62, h: 0.09, d: 0.62, x, y: ey + 1.35, z: -6.5 });
    g.push().at(0, 0, -6.5).mat(M.iron);
    for (const [x0, x1] of [[14.45, 16.95], [17.45, 19.95]]) {
      for (const y of [ey + 0.55, ey + 1.2]) g.box({ w: x1 - x0, h: 0.04, d: 0.04, x: (x0 + x1) / 2, y, z: 0 });
      if (g.near) for (let i = 1; i < 12; i++) bar(g, [x0 + ((x1 - x0) * i) / 12, ey + 0.42], [x0 + ((x1 - x0) * i) / 12, ey + 1.2], 0.025);
    }
    g.pop();
    // the skylight of the winter garden
    g.mat({ ...M.glass, aux: 0 });
    const r = [[23.5, -8], [28.8, -8.2], [28.8, -12.5], [23.5, -12.4]], y = pavEave + 0.5;
    g.quad([r[0][0], y, r[0][1]], [r[1][0], y, r[1][1]], [28, y + 1.1, -10.3], [24.3, y + 1.1, -10.2]).quad([r[2][0], y, r[2][1]], [r[3][0], y, r[3][1]], [24.3, y + 1.1, -10.2], [28, y + 1.1, -10.3]);
    g.face([[r[1][0], y, r[1][1]], [r[2][0], y, r[2][1]], [28, y + 1.1, -10.3]]).face([[r[3][0], y, r[3][1]], [r[0][0], y, r[0][1]], [24.3, y + 1.1, -10.2]]);
  }
  chimney(g, M, 23.4, -16.5, ey, 11.2, 0.75);
}
