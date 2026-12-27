/**
 * Угловая Арсенальная (Собакина) башня (1492, Solari), the mighty many-sided corner by the Historical Museum: 60.2 m. Dossier:
 * docs/style-msk/landmarks-kremlin.md §2.2, §2.4. Tiers measured on a photograph from the Alexander Garden against that height: a battered
 * sixteen-sided drum with corbels between white lines, a second drum, an eight-sided storey, a dark tent with white-studded
 * ribs and two rows of brick dormers, an open lantern with columns, a small lighter tent. Plan from OSM r1360653.
 */
import { palette, polar, ngon, shaft, skirt, parapet, course, opening, windowRow, faces, tent, gilt, ogee, lid, grow } from '../../../world/landmark/ext/msk-1H/kit.js';
import { eavesLace } from '../../../world/landmark/ext/msk-1H/standard.js';
import { towerMeta, flagVane, FOOT } from '../../../world/landmark/ext/msk-1H/tower.js';
import { drawVanes } from '../../../world/landmark/ext/msk-1H/star.js';

export const meta = towerMeta({
  id: 'uglovaya-arsenalnaya',
  name: 'Угловая Арсенальная башня',
  at: [-267.65, 138.04],
  facing: 330,
  height: 60.2,
  radius: 14,
  ids: [-1360653],
  vanes: [flagVane(60.05, 0, 0, 1.1, 1.2)],
});

export function build(k, env) {
  const g = k.geo(env), N = 16;
  const P = palette(k, { tent: '#1F5440', rib: '#1F3D33', eaves: '#8FC48F' });
  const S = ngon(7.75, N);
  g.mat(P.brick);
  // facets: `shaft` smooths plans of 14 sides and more, so draw this one by hand
  facets(g, ngon(8.75, N), FOOT, ngon(8.2, N), 6);
  facets(g, ngon(8.2, N), 6, S, 23.12);
  if (!g.far) {
    g.mat(P.white);
    course(g, ngon(8.55, N), 1.6, 0.25, 0.16);
    // on the battered wall: the radius at the sill
    const at = (y) => (y < 6 ? 8.75 - (0.55 * (y - FOOT)) / (6 - FOOT) : 8.2 - (0.45 * (y - 6)) / 17.12);
    for (const [y, a] of [[5, 0], [11, 1], [17, 0]]) faces(g, ngon(at(y), N), (w, i) => { if (i % 4 === a) opening(g, P, { w: 0.32, h: 1.1, y, z: 0.03 }); });
  }
  const T = skirt(g, P, S, 23.1, { h: 2.7, out: 0.5, top: 1.5, pitch: 1.5, gap: 0.36 });
  if (!g.far) {
    // white lines through the row of openings, as if threaded
    faces(g, T, (w) => {
      const n = Math.max(1, Math.round(w / 1.5)), p = w / n;
      g.mat(P.white);
      if (g.near) for (let i = 0; i < n; i++) for (const s of [-1, 1]) for (const [y, z] of [[23.12, -0.35], [25.2, -0.05]]) g.box({ w: p * 0.32, h: 0.18, d: 0.12, x: -w / 2 + (i + 0.5) * p + s * p * 0.34, y, z, open: 'k' });
      if (g.mid) g.box({ w, h: 0.18, d: 0.1, y: 25.2, z: -0.05, open: 'k' }).box({ w: w - 0.15, h: 0.18, d: 0.1, y: 23.12, z: -0.42, open: 'k' });
    });
  }
  parapet(g, P, T, 27.3, 1.9, { brackets: 0.85, bh: 0.34, deck: 1.2 });
  const D = ngon(6.25, g.near ? 28 : 16);
  g.mat(P.brick);
  shaft(g, D, 28, 32.4);
  if (!g.far) for (const a of [20, 110, 200, 290]) polar(g, a, 6.26, (q) => opening(q, P, { w: 0.7, h: 0.8, y: 30.2, glass: true }));
  parapet(g, P, D, 32.4, 1.35, { brackets: 0.7, deck: 0.8 });
  // the eight-sided storey with sunk panels and slits
  const O = ngon(5.2, 8);
  g.mat(P.brick);
  shaft(g, O, 33, 36.3);
  if (!g.far) {
    faces(g, O, (w) => {
      if (g.near) {
        g.mat(P.piece);
        for (const s of [-1, 1]) g.box({ w: 0.34, h: 3, d: 0.16, x: s * (w / 2 - 0.18), y: 33.2, z: 0.08, open: 'kbt' }).box({ w: 0.22, h: 2.2, d: 0.12, x: s * w * 0.24, y: 33.6, z: 0.06, open: 'kb' });
        g.box({ w: w * 0.62, h: 0.2, d: 0.12, y: 35.6, z: 0.06, open: 'k' });
      }
      opening(g, P, { w: 0.28, h: 1.3, y: 33.9, frame: null });
    });
    if (g.near) eavesLace(g, ngon(5.55, 8), 36.3, k.mat('metal', '#B98F3A', { flood: 0.7 }));
  }
  const midMat = k.mat('roof', '#8FA79A', { flood: 0.5 });
  tent(g, P, {
    a: O, b: ngon(2.25, 8), y: 36.4, h: 10.6, flecks: 0, midMat, ribW: 0.32,
    eaves: { out: 0.4, h: 0.3 },
    rows: [{ v: 0.2, n: 1, w: 1.25, h: 2, gable: 1.1, glass: true }, { v: 0.55, n: 1, w: 0.95, h: 1.7, gable: 1, glass: true }],
  });
  // the lantern: columns on the corners, tall openings, gablets
  const L = ngon(2.2, 8);
  g.mat(P.eaves);
  course(g, L, 46.9, 0.4, 0.22);
  g.mat(P.brick);
  shaft(g, L, 47.1, 53);
  if (!g.far) {
    g.mat(P.white);
    course(g, L, 48.2, 0.16, 0.14);
    course(g, L, 52.6, 0.2, 0.2);
    faces(g, L, (w) => {
      opening(g, P, { w: 0.5, h: 3.4, y: 48.5, glass: true, fw: 0.1 });
      if (g.near) {
        g.mat(P.piece);
        g.lathe({ profile: [[0.16, 48.35], [0.13, 48.6], [0.13, 51.7], [0.2, 52]], x: w / 2, z: 0.02, segments: 6 });
        g.mat(P.white).box({ w: 0.36, h: 0.14, d: 0.3, x: w / 2, y: 52, z: 0.02 });
      }
      ogee(g, P, { w: w + 0.1, h: 0.95, y: 52.8, z: 0.14, t: 0.3, rim: 0.1, proj: 0.05 });
    });
  }
  g.mat(P.eaves);
  lid(g, grow(L, 0.1), 53);
  tent(g, { ...P, tent: k.mat('roof', '#4F8A4E', { pattern: 'scales', param: 24, flood: 0.45 }) }, { a: ngon(2.05, 8), b: ngon(0.3, 8), y: 53, h: 4.7, flecks: 0, midMat, ribW: 0.22 });
  gilt(g, P, { y: 57.6, r: 0.32, cone: 0.7, ball: 0.3, pole: 1.35 });
  drawVanes(g, k, env);
  return g;
}

function facets(g, a, y0, b, y1) {
  for (let i = 0; i < a.n; i++) {
    const t = (j) => ((j - 0.5) / a.n) * 2 * Math.PI, p = (s, j, y) => [s.r * Math.sin(t(j)), y, s.r * Math.cos(t(j))];
    g.quad(p(a, i, y0), p(a, i + 1, y0), p(b, i + 1, y1), p(b, i, y1));
  }
}

export function collision(c) {
  const r = [];
  for (let i = 0; i < 16; i++) r.push([8.4 * Math.sin((i - 0.5) * 0.3927), 8.4 * Math.cos((i - 0.5) * 0.3927)]);
  c.ring(r, FOOT, 29).floor(r, 28);
}
