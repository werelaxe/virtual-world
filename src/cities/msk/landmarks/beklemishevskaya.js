/**
 * Беклемишевская (Москворецкая) башня (1487–1488, Marco Ruffo), the round corner over the Bolshoy Moskvoretsky bridge: 46.2 m.
 * Dossier: docs/style-msk/landmarks-kremlin.md §2.2, §2.4. Tiers measured on two photographs from the Sofiyskaya embankment against that height:
 * a plain slightly battered drum, a crown of tall arched corbels, an eight-sided storey, a tent of blue-green chequered
 * tiles with a brick dormer on every face, a thin lantern, a needle of a second tent. Plan from OSM r1360651.
 */
import { palette, polar, ngon, shaft, skirt, parapet, course, lid, opening, windowRow, faces, tent, gilt, chequer, band } from '../../../world/landmark/ext/msk-1H/kit.js';
import { eavesLace } from '../../../world/landmark/ext/msk-1H/standard.js';
import { towerMeta, flagVane, FOOT } from '../../../world/landmark/ext/msk-1H/tower.js';
import { drawVanes } from '../../../world/landmark/ext/msk-1H/star.js';

const SKIN = chequer(['#5B9C86', '#6FAF9A', '#4B8A78', '#5B9C86', '#8FBFB4', '#7F9A5C', '#4B8A78', '#6FAF9A', '#C0B27A', '#A98258', '#5B9C86', '#A9CFC0'], 0.2, '#6E9F88', 0.45, true);

export const meta = towerMeta({
  id: 'beklemishevskaya',
  name: 'Беклемишевская башня',
  at: [150.53, -464.67],
  facing: 130,
  height: 46.2,
  radius: 10,
  ids: [-1360651],
  vanes: [flagVane(46.1, 0, 0, 1.05, 0.75)],
});

export function build(k, env) {
  const g = k.geo(env), R = g.near ? 32 : g.mid ? 18 : 14;
  const P = palette(k, { eaves: '#6FA98C' });
  const S = ngon(4.32, R);
  g.mat(P.brick);
  shaft(g, ngon(4.62, R), FOOT, 1, { to: ngon(4.5, R) });
  shaft(g, ngon(4.45, R), 1, 19.82, { to: S });
  if (!g.far) {
    g.mat(P.white);
    course(g, ngon(4.45, R), 0.95, 0.22, 0.12);
    // loopholes in four rows, turned against each other
    for (const [y, n, a, h] of [[2.2, 6, 15, 1.1], [5, 7, 0, 1], [8.2, 6, 25, 1], [13.6, 5, 10, 0.95], [17.9, 6, 0, 0.9]]) {
      for (let i = 0; i < n; i++) polar(g, a + (i * 360) / n, 4.42 - y * 0.006, (q) => slit(q, P, y, h));
    }
  }
  const T = skirt(g, P, S, 19.8, { h: 2.35, out: 0.55, top: 0.95, bays: g.near ? 26 : undefined, pitch: 1.2, gap: 0.42 });
  parapet(g, P, T, 23.1, 1.15, { brackets: 0.6, cap: P.piece, t: 0.4 });
  const D = ngon(3.95, R);
  g.mat(P.brick);
  shaft(g, D, 23.2, 25.35);
  g.mat(P.eaves);
  if (!g.far) band(g, D, 25.2, [[0, 0], [0.16, 0], [0.16, 0.18], [0, 0.22]]);
  g.mat(P.floor);
  lid(g, D, 25.4);
  // the eight-sided storey
  const O = ngon(2.72, 8);
  g.mat(P.brick);
  shaft(g, O, 25.4, 28);
  if (!g.far) {
    corners(g, P, O, 25.4, 2.6);
    windowRow(g, P, O, 26, { w: 0.3, h: 1.15, count: 1, frame: P.piece, fw: 0.22, fp: 0.08 });
    const lace = k.mat('metal', '#B98F3A', { flood: 0.7 });
    if (g.near) eavesLace(g, ngon(2.98, 8), 28.02, lace);
  }
  const ribs = [P.stud, k.mat('roof', '#8FBFA6', { flood: 0.5 })], midMat = k.mat('roof', '#BFD3C2', { flood: 0.5 });
  tent(g, P, {
    a: ngon(2.72, 8), b: ngon(1.62, 8), y: 28.1, h: 6.7, ...SKIN, ribs, midMat, ribW: 0.2, ribLen: 0.36,
    rows: [{ v: 0.2, n: 1, w: 1.02, h: 1.9, frame: P.piece, glass: true, fore: 0.25 }], eaves: { out: 0.28, h: 0.18 },
  });
  if (g.near) for (let i = 0; i < 8; i++) polar(g, i * 45, 2.52 - 1.0 * 0.72 + 0.12, (q) => slit(q, P, 33.1, 0.7));
  // the lantern: a white collar, a panelled drum, tall windows
  const L = ngon(1.6, 8);
  g.mat(P.white);
  course(g, L, 34.75, 0.35, 0.22);
  g.mat(P.brick);
  shaft(g, L, 34.8, 39.1);
  if (!g.far) {
    g.mat(P.piece);
    course(g, L, 36.4, 0.4, 0.16);
    course(g, L, 38.85, 0.25, 0.16);
    corners(g, P, L, 36.8, 2.05);
    corners(g, P, L, 35.1, 1.3);
    windowRow(g, P, L, 36.95, { w: 0.42, h: 1.65, count: 1, frame: P.white, glass: true, fw: 0.09, fp: 0.05 });
    if (g.near) eavesLace(g, ngon(1.86, 8), 39.12, k.mat('metal', '#B98F3A', { flood: 0.7 }));
  }
  g.mat(P.eaves);
  course(g, L, 39.05, 0.16, 0.26, false);
  lid(g, ngon(1.86, 8), 39.21);
  tent(g, P, { a: ngon(1.3, 8), b: ngon(0.2, 8), y: 39.15, h: 5.1, ...SKIN, ribs, midMat, ribW: 0.16, ribLen: 0.34 });
  gilt(g, P, { y: 44.2, r: 0.22, cone: 0.6, ball: 0.2, pole: 1.1 });
  drawVanes(g, k, env);
  return g;
}

const slit = (g, P, y, h) => opening(g, P, { w: 0.26, h, y, frame: g.near ? P.piece : null, fw: 0.08, fp: 0.05 });

/** Half-round brick strips on the corners of an octagon. */
function corners(g, P, o, y, h) {
  if (!g.near) return;
  g.mat(P.piece);
  faces(g, o, (w) => { for (const s of [-1, 1]) g.box({ w: 0.22, h, d: 0.12, x: s * (w / 2 - 0.13), y, z: 0.06, open: 'kbt' }); });
}

export function collision(c) {
  const r = [];
  for (let i = 0; i < 16; i++) r.push([4.5 * Math.sin(i * 0.3927), 4.5 * Math.cos(i * 0.3927)]);
  c.ring(r, FOOT, 25).floor(r, 23.4);
}
