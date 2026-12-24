/**
 * Kshesinskaya mansion: the house itself (1904-1906): the front on Kronverksky prospekt, the corner turret, the sides towards the
 * court and the garden, its roof; the granite wicket and the fence beside it. After PastVu 598623, 699812, 598620, 1809338, 1349597, 1417060.
 * Pure, worker-safe.
 */
import { hip4 } from '../sheremetev-palace/crown.js';
import { RING, TURRET, OCT, oct, Y, FRONT, FENCE } from './plan.js';
import { hash } from './parts.js';
import { onRun, leaf, stroke, sash, lintel, bar, line, circle, swag, wreath, wall, eave, parapet, chimney, lid } from './parts.js';

const box = (g, x0, x1, y0, y1, d, z = 0, open = 'k') => g.box({ w: x1 - x0, h: y1 - y0, d, x: (x0 + x1) / 2, y: y0, z: z + d / 2, open });

/** The complement of `gaps` = [[x0, x1]] on [a, b]. */
function between(a, b, gaps) {
  const out = [];
  let x = a;
  for (const [p, q] of [...gaps].sort((u, v) => u[0] - v[0])) {
    if (p > x + 0.01) out.push([x, p]);
    x = Math.max(x, q);
  }
  if (b > x + 0.01) out.push([x, b]);
  return out;
}

/** Rough blocks of three courses on the plane z = T: every one hewn to its own height and tone. */
function bosses(g, M, x0, x1, T) {
  const h = (Y.ledge - 0.14 - Y.foot) / 3;
  for (let r = 0; r < 3; r++) {
    let x = x0, i = 0;
    while (x < x1 - 0.02) {
      const s = hash(x0 * 7.3 + r * 3.1 + i * 1.7), w = Math.min(x1 - x < 0.7 ? x1 - x : 0.42 + 0.5 * s, x1 - x), y = Y.foot + r * h;
      const d = 0.05 + 0.09 * hash(s * 91 + i), t = hash(s * 37 + r), a = [x + 0.012, y + 0.012], b = [x + w - 0.012, y + h - 0.012], e = 0.05;
      const o = [[a[0], a[1], T], [b[0], a[1], T], [b[0], b[1], T], [a[0], b[1], T]];
      const p = [[a[0] + e, a[1] + e * 1.4, T + d * t], [b[0] - e * 1.6, a[1] + e, T + d], [b[0] - e, b[1] - e * 1.3, T + d * (0.4 + 0.6 * s)], [a[0] + e * 1.5, b[1] - e, T + d * 0.9]];
      g.mat(t > 0.5 ? M.boss : M.roughPlain);
      g.tri(p[0], p[1], p[2]);
      g.tri(p[0], p[2], p[3]);
      for (let j = 0; j < 4; j++) g.quad(o[j], o[(j + 1) % 4], p[(j + 1) % 4], p[j]);
      x += w;
      i++;
    }
  }
}

/** The granite foot on a run: smooth course, rough blocks, ledge, smooth granite up to the middle of the windows. */
function footing(g, M, x0, x1, { base = [], low = [], arch, top = Y.granite, mat = M.granite }) {
  const T = 0.14, cellar = base.map(([x, w]) => [x - w / 2, x + w / 2]);
  if (arch) cellar.push([arch.x - arch.w / 2, arch.x + arch.w / 2]);
  if (g.far) return void g.mat(M.rough).box({ w: x1 - x0, h: 1.5, d: 0.1, x: (x0 + x1) / 2, z: 0.05, open: 'kb' });
  g.mat(M.foot);
  box(g, x0, x1, -0.4, Y.foot, T + 0.04, 0, 'kb');
  g.mat(M.rough);
  for (const [a, b] of between(x0, x1, g.near ? cellar : [])) {
    box(g, a, b, Y.foot, Y.ledge - 0.14, T, 0, 'kb');
    if (g.near && low.length) bosses(g, M, a, b, T);
  }
  g.mat(M.rough);
  if (g.near) for (const [x, w] of base) box(g, x - w / 2, x + w / 2, Y.foot, 0.5, T, 0, 'kb');
  g.mat(M.ledge);
  const archGap = arch ? [[arch.x - 1.02, arch.x + 1.02]] : [];
  for (const [a, b] of between(x0, x1, archGap)) box(g, a, b, Y.ledge - 0.14, Y.ledge, T + 0.08, 0, 'k');
  for (const [x, w] of base) box(g, x - w / 2 - 0.16, x + w / 2 + 0.16, 1.44, 1.86, T + 0.1, 0, 'k');
  g.mat(mat);
  if (top <= Y.ledge) return;
  box(g, x0, x1, Y.ledge, Y.sill1 - 0.12, 0.08, 0, 'kb');
  for (const [a, b] of between(x0, x1, low.map(([x, w]) => [x - w / 2, x + w / 2]))) box(g, a, b, Y.sill1 - 0.12, top, 0.08, 0, 'kb');
  if (low.length) {
    g.mat(M.graniteDark);
    for (const [x, w] of low) for (const s of [-1, 1]) box(g, x + s * (w / 2 + 0.14) - 0.14, x + s * (w / 2 + 0.14) + 0.14, top, Y.band, 0.06, 0, 'kb');
    g.mat(M.ledge);
    for (const [x, w] of low) box(g, x - w / 2 - 0.05, x + w / 2 + 0.05, Y.sill1 - 0.13, Y.sill1, 0.18, 0, 'k');
  }
}

/** A cellar window behind three bars with a ring between them. */
function cellarWindow(g, M, x, w) {
  sash(g, M, { x, y: 0.5, w, h: 0.92, z: 0.1, n: 1, reveal: 0.3, lit: 0.1 });
  if (!g.near) return;
  g.push().mat(M.iron).at(x, 0, 0.08);
  for (const s of [-1, 0, 1]) bar(g, [s * w * 0.28, 0.5], [s * w * 0.28, 1.42], 0.025);
  line(g, circle(0, 1.12, w * 0.24, 10), 0.03);
  g.pop();
}

/** The arched cellar window under the balcony with its rough voussoirs and the flower rack over it. */
function cellarArch(g, M) {
  const { x, w } = FRONT.arch, r = w / 2, y = 0.76;
  g.push().at(x, 0, 0);
  if (g.near) {
    g.window({ y: 0.45, w, h: y + r - 0.45, head: 'round', z: 0.12, reveal: 0.34, frame: 0.05, bars: [3, 1], frameMat: M.frame, trimMat: M.rough, lit: 0.1, sill: false });
    g.mat(M.iron).push().at(0, 0, 0.1);
    for (const a of [30, 60, 90, 120, 150]) bar(g, [0, y - 0.2], [r * 0.95 * Math.cos((a * Math.PI) / 180), y + r * 0.95 * Math.sin((a * Math.PI) / 180)], 0.03);
    line(g, circle(0, y - 0.05, 0.25, 8, 0, 180), 0.03);
    g.pop();
  } else g.mat(M.dark).face(circle(0, y, r, 8, 180, 0).map(([a, b]) => [a, b, 0.16]).reverse().concat([[-r, 0.5, 0.16], [r, 0.5, 0.16]]));
  const n = g.seg(7, 5);
  g.mat(M.rough);
  for (let i = 0; i < n; i++) {
    const a = (Math.PI * i) / n + 0.02, b = (Math.PI * (i + 1)) / n - 0.02, R = r + 0.46 + (i === (n - 1) / 2 ? 0.14 : 0), q = (t, s) => [s * Math.cos(t), y + s * Math.sin(t)];
    g.extrude({ pts: [q(a, r), q(a, R), q(b, R), q(b, r)], z0: 0, z1: 0.22, back: false });
  }
  for (const s of [-1, 1]) g.box({ w: 0.46, h: 0.36, d: 0.22, x: s * (r + 0.23), y: Y.foot, z: 0.11, open: 'k' });
  // the rack for flower pots
  g.mat(M.iron).box({ w: 2.0, h: 0.05, d: 0.4, y: 1.98, z: 0.3 });
  if (g.near) {
    g.box({ w: 2.0, h: 0.04, d: 0.04, y: 2.36, z: 0.5 });
    g.push().at(0, 0, 0.5);
    for (let i = 0; i < 13; i++) bar(g, [-0.96 + i * 0.16, 2.0], [-0.96 + i * 0.16, 2.44], 0.028);
    for (let i = 0; i < 6; i++) line(g, circle(-0.8 + i * 0.32, 2.18, 0.1, 8), 0.022);
    g.pop();
    for (const s of [-1, 1]) g.push().at(s * 0.8, 0, 0.1).rotY(-90).mat(M.iron), bar(g, [0, 1.6], [0.36, 1.98], 0.04), g.pop();
  } else g.box({ w: 2.0, h: 0.34, d: 0.03, y: 2.03, z: 0.5, open: 'tblr' });
  g.pop();
}

/** The balcony before the French window: slab, stone posts, the iron rail with lyres and wreaths, the consoles, the lyre relief. */
function balcony(g, M) {
  const { x, w, d, y } = FRONT.balcony, h = w / 2;
  g.push().at(x, 0, 0);
  g.mat(M.sand).box({ w, h: 0.16, d, y: y - 0.16, z: d / 2, open: 'k' });
  g.mat(M.lintel).sweep({ path: [[-h, 0], [-h, d], [h, d], [h, 0]], y: y - 0.34, profile: [[0, 0], [0.05, 0.02], [0.05, 0.2], [0, 0.22]], caps: false });
  g.quad([-h, y - 0.34, 0], [h, y - 0.34, 0], [h, y - 0.34, d], [-h, y - 0.34, d]);
  // consoles of sandstone: a slope from the wall to the edge, a stepped drop at their foot
  g.mat(M.sand);
  for (const s of [-1, 1]) {
    g.push().at(s * (h - 0.17), 0, 0).rotY(-90);
    g.extrude({ pts: [[0, 4.72], [0.16, 4.72], [0.16, 4.98], [0.24, 5.02], [1.02, 5.9], [1.16, 5.9], [1.16, y - 0.34], [0, y - 0.34]], z0: -0.15, z1: 0.15 });
    g.pop();
    g.box({ w: 0.4, h: 0.12, d: 0.24, x: s * (h - 0.17), y: 4.84, z: 0.12, open: 'k' });
    // the round posts with their rings
    const px = s * (h - 0.16), pz = d - 0.16;
    g.lathe({ x: px, z: pz, y: y - 0.34, profile: g.near ? [[0.17, 0], [0.17, 0.62], [0.15, 0.64], [0.15, 0.68], [0.17, 0.7], [0.17, 0.92], [0.15, 0.94], [0.15, 0.98], [0.17, 1], [0.17, 1.2], [0.1, 1.34], [0, 1.36]] : [[0.17, 0], [0.17, 1.2], [0, 1.36]], segments: g.seg(12, 6), capBottom: false });
  }
  const top = y + 0.92, run = (a, b, L) => onRun(g, a, b, () => {
    g.mat(M.iron);
    g.box({ w: L, h: 0.05, d: 0.06, x: L / 2, y: top - 0.05, z: 0 });
    g.box({ w: L, h: 0.04, d: 0.04, x: L / 2, y: y + 0.06, z: 0 });
    if (!g.near) return void g.quad([0, y + 0.3, 0], [L, y + 0.3, 0], [L, y + 0.6, 0], [0, y + 0.6, 0]);
    line(g, [[0, top - 0.2], [L, top - 0.2]], 0.03);
    const n = Math.max(1, Math.round(L / 0.62)), p = L / n;
    for (let i = 0; i < n; i++) {
      const c = (i + 0.5) * p;
      if (i % 2 === 0) {
        line(g, circle(c, y + 0.36, 0.23, 14), 0.035);
        for (const q of [-0.07, 0, 0.07]) bar(g, [c + q, y + 0.08], [c + q, top - 0.2], 0.022);
      } else for (const q of [-0.18, -0.06, 0.06, 0.18]) bar(g, [c + q, y + 0.08], [c + q, top - 0.05], 0.025);
      for (const q of [-0.1, 0.1]) leaf(g, c + q, top - 0.16, 0.16, q < 0 ? 150 : 30, 0, 0.08, 0.05, 2);
      bar(g, [i * p, y + 0.08], [i * p, top], 0.035);
    }
  });
  run([-h + 0.06, 0.02], [-h + 0.06, d - 0.3], d - 0.32);
  run([-h + 0.32, d - 0.1], [h - 0.32, d - 0.1], w - 0.64);
  run([h - 0.06, d - 0.3], [h - 0.06, 0.02], d - 0.32);
  // the lyre with garlands on the wall below
  if (g.near) {
    g.mat(M.cast).push().at(-0.05, 5.72, 0.06);
    g.push().at(-0.95, 0.2, 0);
    swag(g, 0.85, 0, 0.12, 0.09);
    g.at(1.05, 0, 0);
    swag(g, 0.85, 0, 0.12, 0.09);
    g.pop();
    for (const s of [-1, 1]) stroke(g, [[s * 0.1, -0.35], [s * 0.26, -0.18], [s * 0.26, 0.05], [s * 0.16, 0.2], [s * 0.22, 0.34]], 0.05, 0.08);
    for (const q of [-0.07, 0, 0.07]) g.box({ w: 0.025, h: 1.3 - Math.abs(q) * 4, d: 0.03, x: q, y: -1.0 + Math.abs(q) * 4, z: 0.05, open: 'k' });
    g.push().at(0, -1.12, 0.02);
    wreath(g, 0.12, 0.05);
    g.pop();
    g.pop();
  }
  g.pop();
}

/** One iron bracket of the eave: rods that bend from the wall to the soffit, leaves, a drop at the foot. */
function bracket(p, M) {
  p.mat(M.cast);
  const pts = [[0.05, 9.86], [0.08, 10.2], [0.18, 10.55], [0.42, 10.9], [0.85, 11.2]];
  for (const x of p.near ? [-0.09, 0, 0.09] : [0]) {
    const w = p.near ? 0.045 : 0.2;
    for (let i = 0; i + 1 < pts.length; i++) {
      const [a, b] = [pts[i], pts[i + 1]];
      p.quad([x - w / 2, a[1], a[0] + 0.03], [x + w / 2, a[1], a[0] + 0.03], [x + w / 2, b[1], b[0] + 0.03], [x - w / 2, b[1], b[0] + 0.03]);
      p.quad([x + w / 2, a[1], a[0]], [x - w / 2, a[1], a[0]], [x - w / 2, b[1], b[0]], [x + w / 2, b[1], b[0]]);
      if (p.near) for (const s of [-1, 1]) {
        const q = [[x + (s * w) / 2, a[1], a[0]], [x + (s * w) / 2, a[1], a[0] + 0.03], [x + (s * w) / 2, b[1], b[0] + 0.03], [x + (s * w) / 2, b[1], b[0]]];
        p.quad(...(s > 0 ? q.reverse() : q));
      }
    }
  }
  if (!p.near) return;
  p.box({ w: 0.26, h: 0.12, d: 0.08, y: 9.96, z: 0.06, open: 'k' });
  p.push().at(0, 9.78, 0.05).scale(0.8, 1.3, 0.7).ball({ r: 0.08, segments: 6, rings: 4 }).pop();
  for (const s of [-1, 1]) {
    for (const [y, l] of [[10.95, 0.34], [10.75, 0.3], [10.5, 0.26]]) leaf(p, s * 0.1, y, l, s > 0 ? -50 : 230, 0, 0.13, 0.12, 2);
    stroke(p, [[s * 0.12, 11.08], [s * 0.3, 11.02], [s * 0.48, 11.08]], 0.07, 0.06);
  }
}

/** The stone strip at an edge of a wall: a fluted drop, a plain shaft, the wreath with ribbons on a small corbel under the eave. */
function strip(g, M, x, w, y0, crown = true) {
  g.mat(M.sand).box({ w, h: Y.bed - 0.12 - y0, d: 0.1, x, y: y0, z: 0.05, open: 'kb' });
  if (g.far) return;
  g.box({ w: w + 0.06, h: 0.66, d: 0.16, x, y: y0 - 0.5, z: 0.08, open: 'k' });
  if (!g.near) return;
  for (const q of [-0.3, 0, 0.3]) g.box({ w: 0.07, h: 0.5, d: 0.05, x: x + q * w, y: y0 - 0.42, z: 0.18, open: 'kt' });
  g.box({ w: w - 0.06, h: 0.12, d: 0.12, x, y: y0 - 0.6, z: 0.06, open: 'kt' });
  if (!crown) return;
  g.box({ w: w + 0.1, h: 0.24, d: 0.3, x, y: Y.bed - 0.26, z: 0.15, open: 'k' });
  g.mat(M.cast).push().at(x, 10.5, 0.12);
  g.push().scale(0.8, 1.25, 1);
  wreath(g, 0.24, 0.1);
  g.pop();
  for (const s of [-1, 1]) stroke(g, [[s * 0.12, 0.36], [s * 0.24, 0.1], [s * 0.2, -0.3], [s * 0.24, -0.62]], 0.06, 0.05);
  for (let i = 0; i < 4; i++) leaf(g, 0, -0.3 - i * 0.13, 0.2, i % 2 ? 300 : 240, 0, 0.09, 0.05, 2);
  g.pop();
}

/** The frieze under the eave between two points of a run: glossy tiles, brackets, swags. */
function frieze(g, M, P, x0, x1, marks) {
  g.mat(M.tile).quad([x0, Y.frieze, 0.02], [x1, Y.frieze, 0.02], [x1, Y.bed + 0.1, 0.02], [x0, Y.bed + 0.1, 0.02]);
  if (g.far) return;
  for (const x of marks) g.put(P.bracket, x, 0, 0);
  const all = [x0, ...marks, x1];
  g.mat(M.cast);
  for (let i = 0; i + 1 < all.length; i++) {
    const a = all[i] + 0.16, b = all[i + 1] - 0.16;
    g.push().at(a, 0, 0.02);
    swag(g, b - a, 10.86, 0.3, 0.16);
    if (g.near) stroke(g, [[0, 11.02], [(b - a) * 0.25, 11.1], [(b - a) / 2, 11.02], [(b - a) * 0.75, 11.1], [b - a, 11.02]], 0.05, 0.04);
    g.pop();
  }
}

/** The front on the avenue. */
function front(g, M, P) {
  const F = FRONT, L = F.len;
  onRun(g, [0, 0], [L, 0], () => {
    if (g.far) {
      const at = (x0, x1, y0, y1, n, m) => g.mat(y0 < 2 ? M.farGranite : M.farBrick).quad([x0, y0, 0], [x1, y0, 0], [x1, y1, 0], [x0, y1, 0], [[0, 0], [n, 0], [n, m], [0, m]]);
      at(0, L, 1.5, 4.3, 6, 1);
      at(0, L, 4.3, Y.bed, 6, 1);
      footing(g, M, 0, L, {});
      return void frieze(g, M, P, F.frieze[0], F.frieze[1], []);
    }
    const holes = [
      ...F.base.map(([x, w]) => ({ x, y: 0.5, w, h: 0.92 })), { x: F.arch.x, y: 0.45, w: F.arch.w, h: 0.91, head: 'round' },
      ...F.low.map(([x, w]) => ({ x, y: Y.sill1, w, h: Y.head1 - Y.sill1 })), ...F.up.map(([x, w]) => ({ x, y: Y.sill2, w, h: Y.head2 - Y.sill2 })),
      { ...F.french }, { x: 11.6, y: Y.sill2, w: 0.46, h: 1.95 },
    ];
    g.mat(M.brick).wallOpenings({ x0: 0, y0: -0.4, w: L, h: Y.bed + 0.15 + 0.4, holes: g.near ? holes : [] });
    footing(g, M, 0, L, F);
    for (const [x, w] of F.base) cellarWindow(g, M, x, w);
    cellarArch(g, M);
    for (const [x, w] of F.low) sash(g, M, { x, y: Y.sill1, w, h: Y.head1 - Y.sill1, z: 0.0, t: 0.7, n: w > 0.7 ? 2 : 1, grid: w > 0.7 ? 5 : 3, reveal: 0.26, lit: 0.4 });
    for (const [x, w] of F.up) sash(g, M, { x, y: Y.sill2, w, h: Y.head2 - Y.sill2, t: 0.66, n: 1, lit: 0.4 });
    sash(g, M, { x: 11.6, y: Y.sill2, w: 0.46, h: 1.95, t: 0.66, n: 1, lit: 0.3 });
    sash(g, M, { ...F.french, t: 0.62, n: 3, lit: 0.7 });
    // iron over the openings, stone below them
    lintel(g, M, 1.92, 6.33, Y.head1, 0.27, [2.0, 3.38, 4.95, 6.25]);
    lintel(g, M, 7.74, 10.34, Y.head1, 0.2, []);
    lintel(g, M, 1.94, 3.87, Y.head2, 0.26, [2.03, 2.9, 3.78]);
    lintel(g, M, 4.47, 6.3, Y.head2, 0.26, [4.56, 5.38, 6.21]);
    lintel(g, M, 7.63, 10.23, Y.head2 - 0.03, 0.26, [7.72, 8.4, 9.46, 10.14]);
    g.mat(M.sand);
    for (const [x, y] of [[11.85, Y.head1], [11.6, 9.15]]) { // the stone heads of the turret windows with their ears
      box(g, x - 0.42, x + 0.42, y, y + 0.3, 0.08);
      for (const s of [-1, 1]) box(g, x + s * 0.34 - 0.1, x + s * 0.34 + 0.1, y - 0.45, y, 0.08);
    }
    for (const x of [2.9, 5.385]) {
      box(g, x - 0.15, x + 0.15, 6.45, Y.head2, 0.07);
      if (g.near) g.push().at(x, 8.95, 0.07).rotX(90).cyl({ r: 0.12, h: 0.03, segments: 12 }).pop();
    }
    for (const [x, w] of [...F.up, [11.6, 0.46]]) box(g, x - w / 2 - 0.04, x + w / 2 + 0.04, Y.sill2 - 0.12, Y.sill2, 0.13);
    if (g.near) {
      g.mat(M.brick); // the sunk brick panels over the openings
      for (const [x0, x1, y] of [[2.0, 3.05, 5.46], [3.65, 4.65, 5.46], [5.25, 6.2, 5.46], [2.15, 3.68, 9.56], [4.66, 6.1, 9.56], [7.8, 10.05, 9.52]]) box(g, x0, x1, y, y + 0.17, 0.045);
      g.mat(M.sand); // the memorial tablets
      box(g, 6.72, 7.42, 2.55, 4.1, 0.1, 0.08);
      box(g, 10.45, 11.12, 2.55, 4.1, 0.1, 0.08);
      g.mat(M.letter);
      for (const x of [7.07, 10.785]) for (let i = 0; i < 5; i++) g.quad([x - 0.24, 3.75 - i * 0.24, 0.186], [x + 0.24, 3.75 - i * 0.24, 0.186], [x + 0.24, 3.8 - i * 0.24, 0.186], [x - 0.24, 3.8 - i * 0.24, 0.186]);
    }
    balcony(g, M);
    // the belt under the frieze and the edge strips
    g.mat(M.sand);
    box(g, F.frieze[0], 10.63, Y.line, Y.frieze - 0.06, 0.05);
    strip(g, M, 0.82, 0.4, 7.85);
    strip(g, M, 10.8, 0.26, 9.1);
    frieze(g, M, P, F.frieze[0], F.frieze[1], F.brackets);
  });
}

/** One side of the turret from the garden: the same openings as on its front side. */
function turretSide(g, M, a, b, open) {
  const holes = open ? [[0.5, 0.92, 0.46], [Y.sill1, Y.head1 - Y.sill1, 0.48], [Y.sill2, 1.95, 0.46]].map(([y, h, w]) => ({ x: 0.955, y, h, w })) : [];
  onRun(g, a, b, (L) => {
    if (g.far) {
      g.mat(open ? M.farBrick : M.brick).quad([0, 0, 0], [L, 0, 0], [L, Y.tEave, 0], [0, Y.tEave, 0], open ? [[0, 0], [1, 0], [1, 3], [0, 3]] : undefined);
      return;
    }
    g.mat(M.brick).wallOpenings({ x0: 0, y0: -0.4, w: L, h: Y.tEave + 0.4, holes: g.near ? holes : [] });
    if (!open) return;
    footing(g, M, 0, L, { base: [[0.955, 0.46]], low: [[0.955, 0.48]] });
    cellarWindow(g, M, 0.955, 0.46);
    sash(g, M, { x: 0.955, y: Y.sill1, w: 0.48, h: Y.head1 - Y.sill1, t: 0.7, n: 1, grid: 3, lit: 0.3 });
    sash(g, M, { x: 0.955, y: Y.sill2, w: 0.46, h: 1.95, t: 0.66, n: 1, lit: 0.3 });
    g.mat(M.sand);
    for (const y of [Y.head1, 9.15]) {
      box(g, 0.955 - 0.42, 0.955 + 0.42, y, y + 0.3, 0.08);
      for (const s of [-1, 1]) box(g, 0.955 + s * 0.34 - 0.1, 0.955 + s * 0.34 + 0.1, y - 0.45, y, 0.08);
    }
  });
}

/** Turret over the eaves: slit windows, relief with wreaths, the wide cap, brick merlons with iron lyres, the dome with its mast. */
function turret(g, k, M) {
  for (let i = 1; i < 8; i++) turretSide(g, M, OCT[i], OCT[(i + 1) % 8], i < 3);
  // the front side over the frieze
  onRun(g, OCT[0], OCT[1], (L) => {
    g.mat(M.brick).quad([0, Y.bed + 0.1, 0], [L, Y.bed + 0.1, 0], [L, Y.tEave, 0], [0, Y.tEave, 0]);
  });
  if (!g.far) for (let i = 0; i < 8; i++) onRun(g, OCT[i], OCT[(i + 1) % 8], (L) => {
    const side = i < 3;
    g.mat(M.sand);
    if (i < 5) box(g, 0, L, 11.42, 11.56, 0.06);
    if (side) for (const s of [-1, 1]) {
      g.mat(M.dark).quad([L / 2 + s * 0.2 - 0.09, 10.2, 0.012], [L / 2 + s * 0.2 + 0.09, 10.2, 0.012], [L / 2 + s * 0.2 + 0.09, 11.1, 0.012], [L / 2 + s * 0.2 - 0.09, 11.1, 0.012]);
    }
    if (i < 5 && g.near) {
      g.mat(M.cast).push().at(L / 2, 12.05, 0.03);
      for (const s of [-1, 1]) {
        g.push().at(s * 0.42, 0.05, 0);
        wreath(g, 0.17, 0.09);
        g.pop();
        stroke(g, [[s * 0.42, -0.1], [s * 0.7, 0], [s * 0.78, 0.18]], 0.06, 0.05);
      }
      stroke(g, [[-0.3, 0.16], [-0.1, 0.02], [0.1, 0.02], [0.3, 0.16]], 0.08, 0.06);
      g.pop();
    }
  });
  const path = OCT.map((p) => p.slice()), { x, z } = TURRET;
  eave(g, M, path, Y.tEave, 0.85, { closed: true, h: 0.3 });
  lid(g, M.metal, oct(2.62), Y.tTop + 0.02);
  // the dome in dark sheet iron
  const R = 1.95, dy = Y.dome - Y.tTop - 0.35, n = g.seg(9, 5, 3);
  g.mat(M.dome).lathe({ x, z, y: Y.tTop, segments: g.seg(28, 14, 8), profile: [[R, 0], [R, 0.35], ...Array.from({ length: n }, (_, i, a = (((i + 1) / n) * Math.PI) / 2) => [R * Math.cos(a), 0.35 + dy * Math.sin(a)])], capBottom: false });
  for (let i = 0; i < 8; i++) {
    const p = oct(2.4)[i], q = oct(2.4)[(i + 1) % 8], a = (Math.atan2(p[0] - x, p[1] - z) * 180) / Math.PI;
    g.push().at(p[0], Y.tTop, p[1]).rotY(a);
    g.mat(M.brick).box({ w: 0.52, h: Y.merlon - Y.tTop, d: 0.36, open: 'b' });
    g.mat(M.eave).box({ w: 0.6, h: 0.07, d: 0.44, y: Y.merlon - Y.tTop });
    g.pop();
    if (g.near) onRun(g, p, q, (L) => {
      g.mat(M.iron);
      const m = L / 2, y = Y.tTop;
      line(g, [[0.3, y + 0.32], [L - 0.3, y + 0.32]], 0.03);
      for (const s of [-1, 1]) {
        line(g, [[m + s * 0.12, y + 0.05], [m + s * 0.12, y + 0.85]], 0.03);
        line(g, [[m + s * 0.12, y + 0.2], [m + s * 0.32, y + 0.45], [m + s * 0.3, y + 0.78]], 0.03);
        line(g, circle(m + s * 0.45, y + 0.5, 0.13, 8), 0.025);
      }
      bar(g, [m, y + 0.05], [m, y + 0.9], 0.03);
    });
  }
  // the mast on its foot of scrolls
  g.mat(M.iron).lathe({ x, z, y: Y.dome - 0.06, segments: g.seg(8, 5, 4), profile: g.near ? [[0.34, 0], [0.26, 0.1], [0.12, 0.18], [0.1, 0.5], [0.15, 0.56], [0.09, 0.62], [0.06, 0.9], [0.11, 0.96], [0.05, 1.04], [0.045, Y.spire - Y.dome], [0, Y.spire - Y.dome + 0.06]] : [[0.3, 0], [0.09, 0.2], [0.06, 1], [0.05, Y.spire - Y.dome], [0, Y.spire - Y.dome + 0.06]], capBottom: false });
  if (g.near) g.box({ w: 0.3, h: 0.05, d: 0.05, x: x - 0.1, y: Y.spire - 0.16, z });
}

/** The walls away from the avenue, the eaves, the brick parapet, the roof, the big chimney. */
function body(g, k, M, P) {
  const W = (x, w, r, extra = {}) => ({ x, w, y: [Y.sill1, Y.sill2][r], h: [Y.head1 - Y.sill1, Y.head2 - Y.sill2][r], ...extra });
  const windows = (a, b, holes, o = {}) => {
    wall(g, a, b, { y1: Y.bed + 0.15, mat: M.brick, holes, far: o.far, farMat: M.farBrick });
    onRun(g, a, b, (L) => {
      footing(g, M, 0, L, { top: o.granite ? Y.granite : 0 });
      if (g.far) return;
      for (const h of holes) sash(g, M, { ...h, n: h.w > 0.95 ? 2 : 1, t: 0.68, lit: 0.35 });
      for (const [x0, x1, y, st] of o.lintels || []) lintel(g, M, x0, x1, y, 0.26, st);
      g.mat(M.sand);
      for (const h of holes) if (g.near) box(g, h.x - h.w / 2 - 0.04, h.x + h.w / 2 + 0.04, h.y - 0.12, h.y, 0.12);
      box(g, 0, L, Y.line, Y.frieze - 0.06, 0.05);
      if (o.more) o.more(L);
    });
  };
  // the side towards the wicket: a panel of render with one window over a row of three
  windows([-0.02, -7.5], [0, 0], [W(1.6, 0.8, 0), W(2.95, 0.8, 0), W(4.3, 0.8, 0), W(2.6, 0.95, 1)], {
    far: [2, 2], lintels: [[1.1, 4.8, Y.head1, [1.2, 2.28, 3.62, 4.7]], [2.05, 3.15, Y.head2, []]],
    more: (L) => {
      g.mat(M.render);
      if (g.near) for (const [x0, x1] of [[0.6, 2.1], [3.1, 4.85]]) box(g, x0, x1, 5.55, 9.5, 0.03);
      strip(g, M, L - 0.72, 0.4, 7.85);
      g.mat(M.metal).lathe({ x: 5.35, z: 0.16, y: 1.6, profile: [[0.09, 0], [0.09, 9.9]], segments: g.seg(8, 4), capTop: false, capBottom: false });
    },
  });
  // the projection with the entrance: blind towards the avenue but for a round niche
  windows(RING[57], RING[58], [], { more: () => {
    if (!g.near) return;
    // rough render in a ring of bricks (PastVu 598623), the upper rim in shade
    g.push().at(3.2, 9.2, 0);
    g.push().rotX(90);
    g.mat(M.plainBrick).cyl({ r: 0.46, h: 0.03, segments: 20 }).mat(M.render).cyl({ r: 0.29, h: 0.036, segments: 18 });
    g.pop();
    g.mat(M.graniteDark).at(0, 0, 0.034);
    line(g, circle(0, 0, 0.285, 10, 15, 165), 0.03);
    g.pop();
  } });
  windows(RING[56], RING[57], [W(1.5, 1, 1), W(3.9, 1.2, 1), W(6.4, 1, 1), W(1.4, 1, 0), W(6.5, 1, 0)], { far: [3, 2], more: () => entrance(g, M, 3.95) });
  windows(RING[55], RING[56], []);
  windows(RING[54], RING[55], [W(1.2, 0.9, 1), W(2.7, 0.9, 1), W(1.9, 1, 0)], { far: [2, 2] });
  windows(RING[53], RING[54], []);
  windows(RING[52], RING[53], [W(1.5, 0.9, 1), W(3.1, 0.9, 1), W(4.7, 0.9, 1), W(1.5, 0.9, 0), W(3.1, 0.9, 0), W(4.7, 0.9, 0)], { far: [3, 2] });
  // over the garden block and at its end: groups of three
  const S = [13.0, -4.6], E = [12.65, -24.35];
  wall(g, S, E, { y1: Y.bed + 0.15, mat: M.brick, farMat: M.farBrick });
  onRun(g, S, E, (L) => {
    if (g.far) return void frieze(g, M, P, 0.3, L - 0.4, []);
    for (const c of [5, 10.5, 15.5]) {
      for (const q of [-0.75, 0, 0.75]) sash(g, M, { x: c + q, y: 8.3, w: 0.52, h: 1.15, n: 1, z: 0.26, reveal: 0.24, lit: 0.3 });
      lintel(g, M, c - 1.2, c + 1.2, 9.45, 0.22, []);
    }
    g.mat(M.sand);
    box(g, 0, L, Y.line, Y.frieze - 0.06, 0.05);
    frieze(g, M, P, 0.3, L - 0.4, Array.from({ length: 11 }, (_, i) => 0.3 + ((i + 1) * (L - 0.7)) / 12));
  });
  windows(RING[13], RING[14], []);
  const three = [1.7, 3.6, 5.5].flatMap((x) => [W(x, 0.95, 0), W(x, 0.95, 1)]);
  windows(RING[14], RING[15], three, { far: [3, 2], lintels: [[1.1, 6.1, Y.head1, [2.65, 4.55]], [1.1, 6.1, Y.head2, [2.65, 4.55]]] });
  // the eaves; the parapet stands only over the avenue and the wicket
  const north = [[-0.83, -25.6], [-0.85, -19.18], [-3.5, -19.18], [-4.12, -15.33], [-4.1, -7.35], [0, -7.5], [0, 0], [10.66, 0]];
  eave(g, M, north, Y.bed, 1.12, { h: 0.34 });
  eave(g, M, [[12.99, -4.7], [12.65, -24.35], [12.69, -25.89], [-0.83, -25.6]], Y.bed, 1.1, { h: 0.34 });
  parapet(g, M, M.brick, [[0.12, -7.3], [0.12, -0.12], [10.5, -0.12]], Y.bed + 0.4, Y.parapet);
  if (!g.far) { // the stepped corner of the parapet
    g.mat(M.brick).box({ w: 1.0, h: 0.32, d: 1.0, x: 0.6, y: Y.parapet, z: -0.6, open: 'b' });
    g.mat(M.eave).box({ w: 1.1, h: 0.1, d: 1.1, x: 0.6, y: Y.parapet + 0.32, z: -0.6 });
  }
  g.mat(M.roof);
  hip4(g, k, [[12.95, -0.3], [12.75, -25.75], [-0.75, -25.55], [0, -0.3]], Y.eave + 0.06, Y.ridge, 6, 0.1);
  g.mat(M.metal).face([[-4.12, Y.eave + 0.05, -15.3], [-4.1, Y.eave + 0.05, -7.35], [0.4, Y.eave + 0.25, -7.45], [0.4, Y.eave + 0.25, -19.1], [-3.45, Y.eave + 0.05, -19.18]]);
  chimney(g, M, 11.6, -20.8, 11.4, 15.4, 1.15);
  chimney(g, M, 4.2, -22, 11.6, 14, 0.8);
  chimney(g, M, 0.6, -16.5, 11.6, 13.8, 0.8);
}

/** The entrance in the court under a canopy on iron brackets (its bracket shows in PastVu 598620; the door is assumed). */
function entrance(g, M, x) {
  g.mat(M.sand);
  for (const s of [-1, 1]) box(g, x + s * 1.05 - 0.2, x + s * 1.05 + 0.2, 0, 4.2, 0.12);
  box(g, x - 1.25, x + 1.25, 4.2, 4.5, 0.14);
  g.mat(M.door);
  box(g, x - 0.85, x + 0.85, 0.3, 3.0, 0.05, 0.08);
  g.mat({ ...M.glass, aux: g.litAux(1) }).quad([x - 0.85, 3.05, 0.1], [x + 0.85, 3.05, 0.1], [x + 0.85, 4.15, 0.1], [x - 0.85, 4.15, 0.1]);
  g.mat(M.foot);
  box(g, x - 1.3, x + 1.3, -0.1, 0.15, 1.3);
  box(g, x - 1.1, x + 1.1, 0.15, 0.3, 0.9);
  g.mat(M.metal).box({ w: 3.4, h: 0.1, d: 2.2, x, y: 4.55, z: 1.1 });
  if (!g.near) return;
  g.mat(M.iron);
  for (const s of [-1, 1]) {
    g.push().at(x + s * 1.5, 0, 0.05).rotY(-90);
    line(g, [[0, 3.1], [0.35, 3.4], [1, 4.1], [2.05, 4.5]], 0.07);
    line(g, circle(0.45, 4.05, 0.32, 12), 0.04);
    line(g, circle(1.05, 4.32, 0.17, 10), 0.04);
    g.pop();
  }
}

/** A panel of the street fence from x0 to x1: thin bars, two rails, the band of leaves between them, scrolls at the foot. */
function railing(g, M, x0, x1, y0, top) {
  const L = x1 - x0, m = (x0 + x1) / 2, rail = (y, h) => g.mat(M.iron).box({ w: L, h, d: 0.05, x: m, y, z: 0 });
  rail(top - 0.5, 0.04);
  rail(top - 0.24, 0.04);
  rail(y0 + 0.4, 0.05);
  rail(y0 + 0.06, 0.04);
  if (g.far) return;
  const n = Math.round(L / (g.near ? 0.17 : 0.8)), p = L / n;
  for (let i = 0; i <= n; i++) bar(g, [x0 + i * p, y0], [x0 + i * p, top + (i % 2 ? 0 : 0.14) - 0.12], g.near ? 0.028 : 0.11);
  if (!g.near) return void g.quad([x0, top - 0.46, 0.01], [x1, top - 0.46, 0.01], [x1, top - 0.26, 0.01], [x0, top - 0.26, 0.01]);
  const q = Math.round(L / 0.34), t = L / q;
  for (let i = 0; i < q; i++) {
    const c = x0 + (i + 0.5) * t;
    g.mat(M.cast);
    for (const a of [55, 90, 125]) leaf(g, c, top - 0.48, 0.27, a, 0, 0.1, 0.05, 2);
    g.mat(M.iron);
    line(g, circle(c, y0 + 0.24, 0.13, 8), 0.025);
  }
}

/** The granite wicket with its horseshoe arch, the gate, the posts with lantern cages. */
function streetFence(g, k, M) {
  const F = FENCE, w = F.wicket, top = F.top;
  // posts
  for (const [x, a] of F.posts) {
    const z = -a / 2 + 0.05;
    g.mat(M.foot).box({ w: a + 0.12, h: 0.7, d: a + 0.12, x, y: -0.3, z, open: 'b' });
    g.mat(M.granite).box({ w: a, h: 2.6, d: a, x, y: 0.4, z, open: 'tb' });
    g.mat(M.rough).box({ w: a + 0.1, h: 0.42, d: a + 0.1, x, y: 3.0, z });
    g.mat(M.granite).box({ w: a - 0.1, h: F.post - 3.42, d: a - 0.1, x, y: 3.42, z, open: 'b' });
    if (g.far) continue;
    // the round boss on straps and the lantern cage on top
    g.mat(M.iron).box({ w: a * 0.62, h: 0.05, d: a * 0.62, x, y: F.post, z });
    g.push().at(x, F.post, z);
    const n = g.seg(8, 4);
    for (let i = 0; i < n; i++) g.push().rotY((i * 360) / n).at(0, 0, a * 0.26), bar(g, [0, 0], [0, 0.78], 0.035), g.pop();
    for (const y of [0.42, 0.8]) g.push().at(0, y, 0).torus({ R: a * 0.26, r: 0.03, segments: g.seg(12, 6), sides: 4 }).pop();
    g.mat(M.lamp).push().at(0, 0.3, 0).ball({ r: 0.17, segments: g.seg(10, 6), rings: g.seg(6, 4) }).pop();
    g.pop();
    if (g.near) {
      g.mat(M.iron).push().at(x, 0, 0.03);
      for (const s of [-1, 1]) line(g, [[s * 0.1, F.post], [s * 0.1, 3.75], [s * 0.2, 3.62], [s * 0.14, 3.42]], 0.04);
      g.push().at(0, 3.72, 0).scale(1, 1, 0.6).ball({ r: 0.12, segments: 10, rings: 6 }).pop();
      g.pop();
    }
  }
  // railings on their granite kerb
  for (const [x0, x1] of F.panels) {
    g.mat(M.foot).box({ w: x1 - x0, h: 0.85, d: 0.5, x: (x0 + x1) / 2, y: -0.4, z: -0.4, open: 'b' });
    g.push().at(0, 0, -0.4);
    railing(g, M, x0, x1, 0.45, top);
    g.pop();
  }
  // the carriage gate: two leaves, shut
  const [a, b] = F.gate, m = (a + b) / 2;
  g.push().at(0, 0, -0.4);
  railing(g, M, a + 0.05, m - 0.03, 0.1, top);
  railing(g, M, m + 0.03, b - 0.05, 0.1, top);
  g.mat(M.iron).box({ w: 0.07, h: top - 0.1, d: 0.07, x: m, y: 0.1, z: 0 });
  g.pop();
  // the wicket: rough foot, smooth wall, the round opening wider than the door under it
  const [d0, d1] = w.door, cx = (d0 + d1) / 2, D = w.depth, r = w.r, zf = 0.06;
  const h = 3.55;
  if (g.far) {
    g.mat(M.granite).box({ w: d0 - w.x0, h, d: D, x: (w.x0 + d0) / 2, z: zf - D / 2, open: 'b' }).box({ w: w.x1 - d0, h: 0.7, d: D, x: (w.x1 + d0) / 2, y: h - 0.7, z: zf - D / 2 });
    return;
  }
  const spring = 1.98;
  g.push().at(0, 0, zf);
  const shape = (pts) => g.extrude({ pts, z0: -D, z1: 0 });
  g.mat(M.rough);
  shape([[w.x0, Y.foot], [d0, Y.foot], [d0, 1.42], [w.x0, 1.42]]);
  shape([[d1, Y.foot], [w.x1, Y.foot], [w.x1, 1.42], [d1, 1.42]]);
  g.mat(M.foot);
  g.box({ w: d0 - w.x0 + 0.1, h: Y.foot + 0.4, d: D + 0.12, x: (w.x0 + d0) / 2, y: -0.4, z: -D / 2, open: 'b' });
  g.box({ w: w.x1 - d1 + 0.05, h: Y.foot + 0.4, d: D + 0.12, x: (w.x1 + d1) / 2, y: -0.4, z: -D / 2, open: 'b' });
  g.mat(M.ledge);
  g.box({ w: d0 - w.x0 + 0.08, h: 0.14, d: D + 0.12, x: (w.x0 + d0) / 2, y: 1.42, z: -D / 2 });
  g.box({ w: w.x1 - d1 + 0.04, h: 0.14, d: D + 0.12, x: (w.x1 + d1) / 2, y: 1.42, z: -D / 2 });
  const arc = (q, a0, a1, n) => circle(cx, spring, q, n, a0, a1);
  const lo = -28, n = g.seg(16, 8);
  g.mat(M.granite);
  // the wall in two halves round the opening
  const left = [[w.x0, 1.56], ...arc(r, 180 - lo, 90, n / 2).filter(([, y]) => y >= 1.56), [cx, h], [w.x0, h]];
  const right = [[w.x1, 1.56], [w.x1, h], [cx, h], ...arc(r, 90, lo, n / 2).filter(([, y]) => y >= 1.56)];
  shape(left);
  shape(right);
  g.mat(M.ledge);
  const ring = [...arc(r + 0.34, lo, 180 - lo, n), ...arc(r, 180 - lo, lo, n)];
  g.extrude({ pts: ring, z0: 0, z1: 0.05, back: false });
  // the coping: a flat gable stone, a rough block on the left
  g.mat(M.rough).box({ w: 0.95, h: 0.34, d: D + 0.16, x: w.x0 + 0.42, y: h - 0.42, z: -D / 2 });
  g.mat(M.ledge);
  g.extrude({ pts: [[w.x0 - 0.05, h], [w.x1, h], [w.x1, h + 0.12], [cx + 0.7, h + 0.26], [cx - 0.7, h + 0.26], [w.x0 - 0.05, h + 0.12]], z0: -D - 0.08, z1: 0.1 });
  // the hollow block that leads up to the granite of the house
  g.mat(M.granite).extrude({ pts: [[-0.8, h], [0.02, h], [0.02, 4.5], [-0.28, 4.5], [-0.3, 4.2], [-0.4, 3.95], [-0.58, 3.78], [-0.8, 3.7]], z0: -0.5, z1: 0.02 });
  if (g.near) {
    g.mat(M.cast).push().at(cx, 3.22, 0.06);
    g.push().scale(0.85, 1.1, 1);
    g.push().rotX(90).torus({ R: 0.18, r: 0.045, segments: 14, sides: 5 }).pop();
    g.pop();
    for (const s of [-1, 1]) for (const [d, l] of [[60, 0.3], [30, 0.36], [5, 0.38], [-20, 0.34]]) leaf(g, s * 0.16, 0.08, l, s > 0 ? d : 180 - d, 0, 0.12, 0.07, 2);
    g.pop();
  }
  // the iron door: bars that spread like a bunch of reeds
  g.mat(M.iron).push().at(0, 0, -D * 0.6);
  const dw = d1 - d0;
  for (const x of [d0 + 0.03, d1 - 0.03]) bar(g, [x, 0.1], [x, spring + 0.5], 0.05);
  for (const y of [0.15, 1.72, 1.86, 2.0]) bar(g, [d0, y], [d1, y], 0.045);
  for (const q of [-0.36, -0.18, 0, 0.18, 0.36]) line(g, [[cx + q * 0.35 * dw, 0.15], [cx + q * 0.35 * dw, 0.7], [cx + q * dw * 1.1, 1.72]], 0.026);
  line(g, arc(r - 0.03, 0, 180, 12), 0.05);
  if (g.near) for (const a of [30, 60, 90, 120, 150]) leaf(g, cx, spring + 0.08, 0.5, a, 0, 0.07, 0.03, 3);
  line(g, circle(cx, 0.45, 0.16, 8), 0.03);
  g.pop();
  g.pop();
  // the post where the garden fence begins, with its low wall up to the turret
  g.mat(M.granite).lathe({ x: 13.38, z: 0.03, y: -0.3, profile: [[0.24, 0], [0.24, 1.3], [0.2, 1.36], [0.2, 2.5], [0.12, 2.7], [0, 2.72]], segments: g.seg(12, 6), capBottom: false });
  g.box({ w: 0.3, h: 1.0, d: 0.8, x: 13.3, y: -0.3, z: -0.4, open: 'bfk' });
}

export function street(g, k, M) {
  const P = g.far ? null : { bracket: g.part((p) => bracket(p, M)) };
  front(g, M, P);
  turret(g, k, M);
  body(g, k, M, P);
  streetFence(g, k, M);
}
