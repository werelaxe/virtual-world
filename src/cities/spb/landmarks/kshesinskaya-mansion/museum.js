/**
 * Kshesinskaya mansion: the other houses of the plot, joined into one museum in 1955-1957: the court range with its rough archway
 * (PastVu 598620), the hall with the marble front and the wide steps (496779, 1064618, 1060076), the former mansion of V. Brant towards
 * Kuibysheva street with the gate tower (1505988, 1505989, 805561). The backs were not found in photographs and are drawn plainly [P].
 * Pure, worker-safe.
 */
import { hip4 } from '../sheremetev-palace/crown.js';
import { YARD, HALL, REAR, BRANT, TOWER, len } from './plan.js';
import { onRun, sash, lintel, bar, line, circle, wreath, swag, wall, lid } from './parts.js';

const box = (g, x0, x1, y0, y1, d, z = 0, open = 'k') => g.box({ w: x1 - x0, h: y1 - y0, d, x: (x0 + x1) / 2, y: y0, z: z + d / 2, open });

/** A plain wall: `at` = window axes, `rows` = [sill, height] of every storey, `w` the width of a window. */
function plain(g, M, W, a, b, { mat, farMat, top, at, rows, w = 1.2, foot = M.foot, trim = M.trim, cornice = 0.35, more }) {
  const holes = at.flatMap((x) => rows.map(([y, h]) => ({ x, y, w, h })));
  wall(g, a, b, { y1: top, mat, holes, far: at.length ? [at.length, rows.length] : null, farMat });
  if (g.far) return;
  onRun(g, a, b, (L) => {
    for (const h of holes) g.put(W(h.w, h.h), h.x, h.y, 0);
    g.mat(foot).box({ w: L, h: 1.3, d: 0.08, x: L / 2, y: -0.4, z: 0.04, open: 'kb' });
    g.mat(trim);
    if (at.length) for (const [y] of rows.slice(1)) box(g, 0, L, y - 0.75, y - 0.6, 0.06);
    if (more) more(L);
  });
}
const even = (L, n) => Array.from({ length: n }, (_, i) => ((i + 0.5) * L) / n);
const sides = (R) => R.map((a, i) => [a, R[(i + 1) % R.length]]);
const crown = (g, M, ring, y, out, mat, closed = true) => g.mat(mat).sweep({ path: ring, y: y - 0.4, closed, caps: !closed, profile: g.near ? [[0, 0], [0.08, 0.04], [0.12, 0.14], [out * 0.8, 0.2], [out * 0.85, 0.32], [out, 0.42], [0, 0.45]] : [[0, 0], [out, 0.42], [0, 0.45]] });

function windowKit(g, M) {
  const made = new Map();
  return (w, h) => {
    const id = `${w.toFixed(2)}x${h.toFixed(2)}`;
    if (!made.has(id)) made.set(id, g.part((p) => {
      sash(p, M, { w, h, t: 0.66, n: w > 0.95 ? 2 : 1, reveal: 0.2, lit: 0.3 });
      p.mat(M.trim).box({ w: w + 0.2, h: 0.1, d: 0.14, y: -0.1, z: 0.07, open: 'k' });
    }));
    return made.get(id);
  };
}

/** The range across the court: brick, an archway of rough stone, narrow lights under an iron beam, wreaths under the eave. */
function yard(g, k, M, W) {
  const [a, b] = YARD.ring, L = len(a, b), ax = 11.45, top = YARD.eave;
  const hole = { x: ax, y: 0, w: 1.9, h: 2.85, head: 'round' };
  const groups = [2.2, 6.7, 11.4], lights = groups.flatMap((c) => [-1.23, -0.41, 0.41, 1.23].map((q) => ({ x: c + q, y: 5.9, w: 0.58, h: 1.6 })));
  const below = [2.2, 6.4].map((x) => ({ x, y: 1.7, w: 1.4, h: 1.9 }));
  wall(g, a, b, { y1: top, mat: M.brick, holes: [hole, ...lights, ...below], far: [6, 2], farMat: M.farBrick });
  onRun(g, a, b, () => {
    if (g.far) return void g.mat(M.dark).quad([ax - 0.95, 0, 0.05], [ax + 0.95, 0, 0.05], [ax + 0.95, 2.6, 0.05], [ax - 0.95, 2.6, 0.05]);
    for (const h of lights) sash(g, M, { ...h, n: 1, t: 0.6, reveal: 0.2, lit: 0.3 });
    for (const h of below) sash(g, M, { ...h, reveal: 0.22, lit: 0.3 });
    for (const c of groups) lintel(g, M, c - 1.68, c + 1.68, 7.5, 0.22, [c - 1.55, c - 0.82, c, c + 0.82, c + 1.55]);
    for (const x of [2.2, 6.4]) lintel(g, M, x - 0.86, x + 0.86, 3.6, 0.22);
    // the archway: rough voussoirs, a dark passage four metres deep
    const r = 0.95, y = 1.9, n = g.seg(9, 5);
    g.mat(M.rough);
    for (let i = 0; i < n; i++) {
      const s = (Math.PI * i) / n + 0.02, e = (Math.PI * (i + 1)) / n - 0.02, q = (t, d) => [ax + d * Math.cos(t), y + d * Math.sin(t)];
      g.extrude({ pts: [q(s, r), q(s, r + 0.55), q(e, r + 0.55), q(e, r)], z0: -0.3, z1: 0.14, back: false });
    }
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) box(g, ax + s * 1.22 - 0.27, ax + s * 1.22 + 0.27, i * 0.63, (i + 1) * 0.63 - 0.03, 0.14);
    if (g.near) {
      const p = [[ax + r, 0], [ax + r, y], ...circle(ax, y, r, 8, 0, 180).slice(1, -1), [ax - r, y], [ax - r, 0]];
      g.mat(M.plainBrick);
      for (let i = 0; i + 1 < p.length; i++) g.quad([p[i][0], p[i][1], -4], [p[i][0], p[i][1], 0], [p[i + 1][0], p[i + 1][1], 0], [p[i + 1][0], p[i + 1][1], -4]);
      g.mat(M.dark).face(p.map(([x, v]) => [x, v, -3.98]));
      g.mat(M.foot).quad([ax - r, 0.02, 0], [ax + r, 0.02, 0], [ax + r, 0.02, -4], [ax - r, 0.02, -4]);
    } else g.mat(M.dark).face([[ax - r, 0, 0.03], [ax + r, 0, 0.03], ...circle(ax, y, r, 8, 0, 180).map(([x, v]) => [x, v, 0.03])]);
    box(g.mat(M.rough), 0, ax - 1.5, -0.4, 1.2, 0.1, 0, 'kb');
    box(g, ax + 1.5, L, -0.4, 1.2, 0.1, 0, 'kb');
    box(g.mat(M.sand), 0, L, 8.35, 8.47, 0.05);
    g.mat(M.cast);
    for (const c of groups) for (const s of [-1, 1]) {
      g.push().at(c + s * 0.5, 9.2, 0.03);
      wreath(g, 0.3, 0.09);
      g.pop();
    }
    for (const c of [4.45, 9.05]) if (g.near) {
      g.push().at(c - 0.75, 0, 0.02);
      swag(g, 1.5, 9.4, 0.26, 0.11);
      g.pop();
    }
  });
  // the short sides, the flank towards the garden (plastered), the back
  const R = YARD.ring, kit = { mat: M.plaster, farMat: M.farPlaster, top };
  plain(g, M, W, R[1], R[2], { ...kit, at: [], rows: [] });
  plain(g, M, W, R[3], R[4], { ...kit, at: [2.2, 4.5, 6.8], rows: [[2.8, 2.1], [7.0, 2.1]], w: 0.95 });
  plain(g, M, W, R[5], R[0], { mat: M.brick, farMat: M.farBrick, top, at: [], rows: [] });
  crown(g, M, [R[5], R[0], R[1]], top + 0.1, 0.75, M.eave, false);
  crown(g, M, [[5.49, -25.79], [5.38, -34.81]], top + 0.1, 0.5, M.cornice, false);
  g.mat(M.roof);
  hip4(g, k, [[-15.95, -26.1], [5.45, -26.1], [5.38, -34.8], [-16.05, -34.8]], top + 0.12, YARD.ridge, 3, 0.35);
}

/** The hall of 1957: a marble front with large windows, the portal at the head of the steps, a heavy cornice, a rail on the roof. */
function hall(g, k, M, W) {
  const [a, b, c, d] = HALL.ring, H = HALL.eave;
  const tall = [{ x: 3.2, y: 2.9, w: 2.05, h: 3.5 }, { x: 3.2, y: 9.1, w: 2.05, h: 3.2 }, { x: 17.35, y: 2.9, w: 2.05, h: 3.5 }, { x: 17.35, y: 9.1, w: 2.05, h: 3.2 }];
  wall(g, a, b, { y1: H, mat: M.marble, holes: tall, far: [2, 2], farMat: M.farMarble });
  onRun(g, a, b, (L) => {
    const m = 10.28; // the axis of the door and of the steps
    // the steps with their cheeks
    const y0 = 2.0, n = g.seg(13, 7, 3), depth = 5.2, land = 1.4;
    g.mat(M.foot);
    for (let i = 0; i < n; i++) box(g, m - 5.35, m + 5.35, -0.3, (y0 * (n - i)) / n, (depth - land) / n, i ? land + ((i - 0) * (depth - land)) / n : 0, 'kb');
    box(g, m - 5.35, m + 5.35, -0.3, y0, land + (depth - land) / n, 0, 'kb');
    for (const s of [-1, 1]) {
      box(g.mat(M.marbleDark), m + s * 5.75 - 0.45, m + s * 5.75 + 0.45, -0.3, 1.0, depth + 0.2, 0, 'kb');
      box(g, m + s * 5.75 - 0.45, m + s * 5.75 + 0.45, 1.0, 2.1, 2.4, 0, 'kb');
      if (g.far) continue;
      g.mat(M.iron).push().at(m + s * 5.75, 1.0, depth - 1.3);
      g.lathe({ profile: [[0.22, 0], [0.22, 0.25], [0.12, 0.4], [0.09, 2.6], [0.14, 2.7], [0, 2.75]], segments: g.seg(10, 5), capBottom: false });
      g.box({ w: 0.9, h: 0.07, d: 0.07, y: 2.5 }).box({ w: 0.07, h: 0.07, d: 0.9, y: 2.5 });
      g.mat(M.lamp);
      for (const [x, z, y] of [[0.42, 0, 2.75], [-0.42, 0, 2.75], [0, 0.42, 2.75], [0, -0.42, 2.75], [0, 0, 3.0]]) g.push().at(x, y, z).ball({ r: 0.19, segments: g.seg(9, 5), rings: g.seg(6, 3) }).pop();
      g.pop();
    }
    if (g.far) return void g.mat(M.marbleDark).quad([6.6, 9.1, 0.06], [13.95, 9.1, 0.06], [13.95, 12.5, 0.06], [6.6, 12.5, 0.06]);
    for (const h of tall) {
      sash(g, M, { ...h, n: 3, t: 0.72, reveal: 0.3, lit: 0.6 });
      box(g.mat(M.marbleDark), h.x - 1.15, h.x + 1.15, h.y - 0.16, h.y, 0.14);
    }
    box(g.mat(M.marbleDark), 0, L, -0.4, 2.0, 0.12, 0, 'kb');
    // the string course, the frame of the door, its cornice, two leaves with small panes
    box(g, 0, L, 8.62, 8.86, 0.12);
    for (const s of [-1, 1]) box(g, m + s * 1.72 - 0.42, m + s * 1.72 + 0.42, 2.0, 7.15, 0.24);
    box(g, m - 1.3, m + 1.3, 6.35, 7.15, 0.2);
    g.sweep({ path: [[m - 2.2, 0], [m - 2.2, 0.2], [m + 2.2, 0.2], [m + 2.2, 0]], y: 7.15, profile: [[0, 0], [0.12, 0.08], [0.2, 0.26], [0.42, 0.34], [0.46, 0.56], [0, 0.62]], caps: false });
    g.quad([m - 2.6, 7.76, 0.66], [m + 2.6, 7.76, 0.66], [m + 2.6, 7.77, 0], [m - 2.6, 7.77, 0]);
    box(g.mat(M.door), m - 1.3, m + 1.3, 2.0, 5.4, 0.05);
    g.mat({ ...M.glass, aux: g.litAux(1) }).quad([m - 1.25, 5.48, 0.04], [m + 1.25, 5.48, 0.04], [m + 1.25, 6.3, 0.04], [m - 1.25, 6.3, 0.04]);
    if (g.near) {
      for (const s of [-1, 1]) for (const x of [0.32, 0.92]) for (let i = 0; i < 4; i++) g.quad([m + s * x - 0.2, 2.35 + i * 0.75, 0.056], [m + s * x + 0.2, 2.35 + i * 0.75, 0.056], [m + s * x + 0.2, 2.9 + i * 0.75, 0.056], [m + s * x - 0.2, 2.9 + i * 0.75, 0.056]);
      box(g.mat(M.dark), m - 0.02, m + 0.02, 2.0, 5.4, 0.07);
    }
    // the name of the museum on the slab over the string course, between two shallow piers
    box(g.mat(M.marble), 6.5, 14.05, 9.1, 12.55, 0.05);
    g.text({ text: 'ГОСУДАРСТВЕННЫЙ МУЗЕЙ\nПОЛИТИЧЕСКОЙ ИСТОРИИ\nРОССИИ', h: 0.36, x: m, y: 10.9, z: 0.075, mat: M.letter, align: 'center', font: 'serif' });
    g.mat(M.marble);
    for (const x of [1.0, 5.6, 14.95, 19.8]) box(g, x - 0.55, x + 0.55, 2.0, 12.55, 0.1);
  });
  const kit = { mat: M.plaster, farMat: M.farPlaster, top: H };
  plain(g, M, W, b, c, { ...kit, at: [], rows: [] });
  plain(g, M, W, c, d, { ...kit, at: [], rows: [] });
  plain(g, M, W, d, a, { ...kit, at: [], rows: [] });
  if (g.near) for (const x of [-10, -3]) g.mat(M.iron).box({ w: 0.8, h: 1, d: 0.8, x, y: HALL.top - 0.2, z: -45 });
  // architrave, frieze, cornice; the flat roof with its rail
  g.mat(M.cornice).sweep({
    path: HALL.ring, y: 12.7, closed: true,
    profile: g.near ? [[0, 0], [0.12, 0.02], [0.12, 0.42], [0.2, 0.46], [0.2, 0.86], [0.28, 0.92], [0.28, 1.6], [0.4, 1.68], [0.5, 1.95], [1.15, 2.05], [1.2, 2.35], [1.32, 2.62], [0, 2.72]] : [[0, 0], [0.12, 0.02], [0.28, 1.6], [1.15, 2.05], [1.32, 2.62], [0, 2.72]],
  });
  lid(g, M.roof, HALL.ring, HALL.top);
  if (g.far) return;
  g.mat(M.iron);
  for (const [p, q] of sides([[7.6, -35.3], [7, -55.2], [-15.8, -55.2], [-15.6, -35.3]])) onRun(g, p, q, (L) => {
    for (const y of [0.45, 0.9]) g.box({ w: L, h: 0.05, d: 0.05, x: L / 2, y: HALL.top + y, z: 0 });
    const n = Math.round(L / (g.near ? 2.4 : 5));
    for (let i = 0; i < n; i++) g.box({ w: 0.05, h: 0.95, d: 0.05, x: (i * L) / n, y: HALL.top, z: 0 });
  });
}

/** The ranges behind and beside the hall: plaster, two storeys, only the garden side seen in a photograph. */
function rear(g, k, M, W) {
  const R = REAR.ring, kit = { mat: M.plaster, farMat: M.farPlaster, top: REAR.eave, rows: [[3.5, 2.6], [8.6, 2.1]] };
  plain(g, M, W, [7.35, -55.62], R[0], { ...kit, at: [] });
  plain(g, M, W, R[0], R[1], { ...kit, at: even(13.4, 4), w: 1.45 });
  plain(g, M, W, R[2], R[3], { ...kit, at: even(37.9, 11), w: 1.3 });
  plain(g, M, W, R[3], R[4], { ...kit, at: even(30.7, 9), w: 1.3 });
  plain(g, M, W, R[4], R[5], { ...kit, at: even(9, 2), w: 1.3 });
  plain(g, M, W, R[5], R[6], { ...kit, at: [] });
  crown(g, M, [R[0], R[1]], REAR.eave, 0.5, M.cornice, false);
  crown(g, M, [R[2], R[3], R[4], [-16.3, -52.44]], REAR.eave, 0.5, M.cornice, false);
  g.mat(M.roof);
  hip4(g, k, [[5.2, -55.7], [8.9, -86.9], [-28.1, -82.4], [-25.3, -52]], REAR.eave, REAR.ridge, 9, 0.45);
}

/** The former Brant mansion: light brick, two high storeys, round corners, a rail over the cornice. */
function brant(g, k, M, W) {
  const R = BRANT.ring, top = BRANT.eave, rows = [[4.0, 2.55], [8.75, 2.1]];
  const kit = { mat: M.brickWhite, farMat: M.farWhite, top, rows, trim: M.stonePlain };
  const n = R.length, sixth = { 0: [3, 1.3], 7: [3, 1.3], 11: [5, 1.35], 12: [1, 0.8], 13: [2, 1.2], 14: [1, 1.1] };
  sides(R).forEach(([a, b], i) => {
    if (i === n - 1) return; // against the rear range
    const L = len(a, b), [m, w] = sixth[i] || (L > 1.35 && i > 1 && i < 11 ? [1, 0.75] : [0, 1]);
    plain(g, M, W, a, b, { ...kit, at: even(L, m), w });
  });
  crown(g, M, R, top + 0.05, 0.55, M.stonePlain);
  lid(g, M.roof, R, top + 0.12);
  // the rail on the cornice of the garden and street sides
  const path = R.slice(0, 13);
  for (let i = 0; i + 1 < path.length; i++) onRun(g, path[i], path[i + 1], (L) => {
    if (g.far) return;
    g.mat(M.iron).push().at(0, 0, 0.1);
    for (const y of [0.25, 0.95]) g.box({ w: L, h: 0.05, d: 0.05, x: L / 2, y: top + y, z: 0 });
    const q = Math.max(1, Math.round(L / (g.near ? 0.24 : 6)));
    for (let j = 0; j < q; j++) bar(g, [((j + 0.5) * L) / q, top + 0.05], [((j + 0.5) * L) / q, top + 0.95], 0.03);
    g.pop();
  });
  for (const [x, z] of [[24.5, -75], [20.2, -80], [18, -71]]) {
    g.mat(M.stonePlain).lathe({ x, z, y: top, profile: [[0.55, 0], [0.55, 1.8], [0.85, 2.05], [0.9, 2.4], [0.6, 2.5], [0, 2.5]], segments: g.seg(12, 6, 4), capBottom: false });
  }
}

/** Outlines of the relief on the tower: a man who holds a rearing horse, in [x, y] about the middle of the panel. */
const HORSE = [[-0.1, -0.05], [0.25, 0.18], [0.45, 0.62], [0.72, 0.86], [0.8, 0.74], [0.98, 0.56], [0.92, 0.44], [0.72, 0.5], [0.72, 0.28], [0.86, 0.1], [1.2, 0.22], [1.36, 0.02], [1.24, -0.04], [1.12, 0.1], [0.9, -0.06], [0.98, -0.2], [1.24, -0.28], [1.2, -0.46], [1.08, -0.44], [1.06, -0.36], [0.74, -0.32], [0.1, -0.42], [0.16, -0.62], [0.02, -0.88], [-0.14, -0.9], [-0.02, -0.62], [-0.16, -0.46], [-0.42, -0.62], [-0.38, -0.9], [-0.54, -0.92], [-0.56, -0.54], [-0.44, -0.2], [-0.66, 0.02], [-0.72, -0.3], [-0.84, -0.26], [-0.78, 0.12], [-0.5, 0.14]];
const MAN = [[-1.62, -0.92], [-1.36, -0.92], [-1.4, -0.6], [-1.18, -0.28], [-1.02, -0.6], [-0.98, -0.92], [-0.76, -0.92], [-0.84, -0.5], [-0.98, -0.06], [-0.94, 0.24], [-0.4, 0.42], [0.36, 0.66], [0.34, 0.76], [-0.46, 0.56], [-1.0, 0.48], [-1.02, 0.62], [-0.96, 0.8], [-1.08, 0.9], [-1.2, 0.84], [-1.22, 0.64], [-1.32, 0.5], [-1.44, 0.2], [-1.4, -0.2], [-1.6, -0.56]];

/** The gate tower on Kuibysheva street: pale stone, the arch with its iron gate and lantern, three windows, the relief. */
function tower(g, k, M, W) {
  const R = TOWER.ring, T = TOWER.top, A = TOWER.arch, r = A.w / 2;
  onRun(g, R[0], R[1], (L) => {
    if (g.far) {
      g.mat(M.stone);
      g.face([[0, 0, 0], [L, 0, 0], [L, T, 0], [0, T, 0]], { holes: [[[A.x - r, 0.01, 0], [A.x + r, 0.01, 0], [A.x + r, A.spring + 1.2, 0], [A.x - r, A.spring + 1.2, 0]]] });
      return;
    }
    const win = [{ x: 1.85, w: 0.72 }, { x: 3.75, w: 1.15 }, { x: 5.6, w: 0.62 }].map((o) => ({ ...o, y: 9.7, h: 2.15 }));
    // the arch is a hole on every level: one walks through it
    g.mat(M.stone).wallOpenings({ x0: 0, y0: -0.4, w: L, h: T + 0.4, holes: [{ x: A.x, y: -0.4, w: A.w, h: A.spring + r + 0.4, head: 'round' }, ...(g.near ? win : [])] });
    for (const h of win) g.put(W(h.w, h.h), h.x, h.y, 0);
    g.mat(M.stonePlain);
    box(g, 1.2, 6.2, 9.46, 9.62, 0.22);
    if (g.near) for (const x of [1.4, 2.5, 3.75, 5, 6]) g.push().at(x, 9.36, 0.1).ball({ r: 0.1, segments: 8, rings: 5 }).pop();
    // the moulded ring of the arch, imposts, the panels of flutes
    g.sweepV({ path: [[A.x - r, 0], [A.x - r, A.spring], ...circle(A.x, A.spring, r, g.seg(18, 8), 180, 0).slice(1, -1), [A.x + r, A.spring], [A.x + r, 0]], profile: g.near ? [[0, 0], [0.12, 0], [0.16, 0.1], [0.1, 0.16], [0.16, 0.24], [0.14, 0.36], [0, 0.4]] : [[0, 0], [0.16, 0.06], [0.14, 0.36], [0, 0.4]], z: 0 });
    for (const [x0, x1] of [[0, A.x - r - 0.45], [A.x + r + 0.45, L]]) {
      box(g, x0, x1, 2.55, 2.75, 0.14);
      box(g.mat(M.foot), x0, x1, -0.4, 0.5, 0.1, 0, 'kb');
      g.mat(M.stonePlain);
      if (g.near) for (let i = 0; i < 6; i++) box(g, x0 + 0.2 + (i * (x1 - x0 - 0.4)) / 6, x0 + 0.32 + (i * (x1 - x0 - 0.4)) / 6, 1.85, 2.5, 0.07);
    }
    // the relief in its sunk frame
    const [cx, cy, hw, hh] = [3.6, 14.15, 2.35, 1.05];
    g.sweepV({ path: [[cx - hw, cy - hh], [cx - hw, cy + hh], [cx + hw, cy + hh], [cx + hw, cy - hh]], closed: true, profile: [[0, 0], [0.07, 0.02], [0.07, 0.1], [0, 0.12]], z: 0 });
    if (g.near) {
      g.push().at(cx, cy, 0);
      g.extrude({ pts: HORSE.map(([x, y]) => [x * 1.35 + 0.35, y]), z0: 0, z1: 0.09, back: false });
      g.extrude({ pts: MAN.map(([x, y]) => [x * 1.2 - 0.1, y]), z0: 0, z1: 0.14, back: false });
      for (const [x, y, s, t] of [[0.1, -0.12, 0.42, 0.24], [1.0, 0.12, 0.3, 0.26]]) g.push().at(x + 0.35, y, 0.07).scale(s, t, 0.09).ball({ r: 1, segments: 9, rings: 5 }).pop();
      g.pop();
    }
    // the plate with the number
    g.mat(M.lintel).box({ w: 0.72, h: 0.3, d: 0.03, x: 0.75, y: 3.2, z: 0.03, open: 'k' });
    if (g.near) g.text({ text: '2-4', h: 0.17, x: 0.75, y: 3.27, z: 0.05, mat: M.trim, align: 'center', font: 'sans' });
    // the lantern on its swags under the crown of the arch, the open leaves of the gate
    if (g.near) {
      g.mat(M.iron).push().at(A.x, A.spring + 0.75, -0.6);
      bar(g, [0, 0.4], [0, r - 0.75], 0.04);
      for (const s of [-1, 1]) line(g, [[s * 0.25, 0.3], [s * 0.7, 0.75], [s * 1.1, 0.35], [s * 1.55, 0.15]], 0.07);
      g.lathe({ y: -0.35, profile: [[0.05, 0], [0.24, 0.08]], sides: 6, capTop: false }).lathe({ y: 0.32, profile: [[0.3, 0], [0.05, 0.22], [0, 0.24]], sides: 6 });
      g.mat(M.lamp).lathe({ y: -0.27, profile: [[0.22, 0], [0.26, 0.6]], sides: 6 });
      g.pop();
    }
    for (const s of [-1, 1]) {
      g.push().at(A.x + s * (r - 0.04), 0, -0.5).rotY(s * 78);
      const w = r - 0.1, X = (x) => -s * x;
      g.mat(M.iron);
      const p = (x, y) => [X(x), y];
      for (const x of [0.03, w]) bar(g, p(x, 0.08), p(x, x > 1 ? 3.7 : 3.5), 0.07);
      for (const y of [0.1, 0.6, 2.75, 3.2]) bar(g, p(0, y), p(w, y), 0.05);
      if (g.near) {
        for (let i = 1; i < 9; i++) bar(g, p((w * i) / 9, 0.6), p((w * i) / 9, 2.75), 0.022);
        line(g, circle(X(w / 2), 1.68, 0.62, 16).map(([x, y]) => [X(w / 2) + (x - X(w / 2)) * 0.7, 1.68 + (y - 1.68) * 1.5]), 0.05);
        for (let i = 0; i < 5; i++) line(g, circle(X(0.2 + (i * (w - 0.4)) / 4), 2.98, 0.14, 8), 0.025);
        line(g, [p(0, 3.2), p(w * 0.3, 3.45), p(w * 0.6, 3.75), p(w, 3.9)], 0.05);
        line(g, circle(X(w * 0.45), 3.4, 0.16, 8), 0.03);
      }
      g.pop();
    }
  });
  // the other walls; the passage runs through to the back with a vault
  const kit = { mat: M.stone, farMat: M.stone, top: T, rows: [], at: [], trim: M.stonePlain };
  plain(g, M, W, R[1], R[2], kit);
  plain(g, M, W, R[4], R[0], kit);
  const F = (x) => { const L = len(R[0], R[1]); return [R[0][0] + ((R[1][0] - R[0][0]) * x) / L, R[0][1] + ((R[1][1] - R[0][1]) * x) / L]; };
  const Lb = len(R[2], R[3]), Q = (x) => [R[2][0] + ((R[3][0] - R[2][0]) * x) / Lb, R[2][1] + ((R[3][1] - R[2][1]) * x) / Lb];
  const f0 = F(A.x - r), f1 = F(A.x + r), q0 = Q(0.35), q1 = Q(Lb - 0.35), hb = A.spring + r - 0.4;
  g.mat(M.stone);
  onRun(g, R[2], R[3], (L) => g.wallOpenings({ x0: 0, y0: -0.4, w: L, h: T + 0.4, holes: [{ x: L / 2, y: -0.4, w: L - 0.7, h: hb + 0.4 }] }));
  // from the tower's back up to the roof of the mansion: a wall on the shared side
  plain(g, M, W, R[3], R[4], kit);
  const v = ([x, z], y) => [x, y, z];
  const n = g.seg(12, 6, 2), arc = Array.from({ length: n + 1 }, (_, i, a = Math.PI * (1 - i / n)) => [A.x + r * Math.cos(a), A.spring + r * Math.sin(a)]);
  g.quad(v(f0, -0.4), v(q1, -0.4), v(q1, hb), v(f0, A.spring)).quad(v(q0, -0.4), v(f1, -0.4), v(f1, A.spring), v(q0, hb));
  for (let i = 0; i < n; i++) {
    const s = i / n, t = (i + 1) / n, b = (u) => Q(Lb - 0.35 - (Lb - 0.7) * u);
    g.quad(v(F(arc[i][0]), arc[i][1]), v(b(s), hb), v(b(t), hb), v(F(arc[i + 1][0]), arc[i + 1][1]));
  }
  crown(g, M, R, T, 0.4, M.stonePlain);
  lid(g, M.roof, R, T + 0.04);
}

export function museum(g, k, M) {
  const W = g.far ? null : windowKit(g, M);
  yard(g, k, M, W);
  hall(g, k, M, W);
  rear(g, k, M, W);
  brant(g, k, M, W);
  tower(g, k, M, W);
}
