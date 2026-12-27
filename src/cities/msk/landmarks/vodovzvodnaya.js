/**
 * Водовзводная (Свиблова) башня (1488, rebuilt 1817–1819 by Bove), the round corner by the Bolshoy Kamenny bridge: 61.25 m with
 * the star of 3.0 m. Dossier: docs/style-msk/landmarks-kremlin.md §2.2–2.4. Tiers measured on a photograph from across the river: a white foot,
 * a rusticated lower half, a ring of blind arches, tall corbels under merlons, two stepped drums, a pale green tent in
 * steps with brick dormers, a brick lantern and a needle. Plan from OSM r1360648.
 */
import { palette, polar, ngon, shaft, skirt, course, lid, opening, windowRow, faces, tent, gilt, band, ogee } from '../../../world/landmark/ext/msk-1H/kit.js';
import { merlon } from '../../../world/landmark/ext/msk-1H/wall.js';
import { towerMeta, starVane, FOOT } from '../../../world/landmark/ext/msk-1H/tower.js';
import { drawVanes, STAR_SPAN } from '../../../world/landmark/ext/msk-1H/star.js';

export const meta = towerMeta({
  id: 'vodovzvodnaya',
  name: 'Водовзводная башня',
  at: [-450.73, -647.70],
  facing: 240,
  height: 61.25,
  radius: 12,
  ids: [-1360648],
  vanes: [starVane(STAR_SPAN.vodovzvodnaya, 61.25)],
});

export function build(k, env) {
  const g = k.geo(env), R = g.near ? 36 : g.mid ? 20 : 14;
  const P = palette(k, { tent: '#86BE8E', rib: '#D8D9C0', eaves: '#7DB489' });
  const S = ngon(5.85, R);
  // the white foot
  g.mat(P.white);
  shaft(g, ngon(6.35, R), FOOT, 1.3, { to: ngon(6.2, R) });
  if (g.far) lid(g, ngon(6.2, R), 1.3);
  else band(g, ngon(5.95, R), 1.3, [[0.25, 0], [0.22, 0.3], [0, 0.45]]);
  // the lower half with its horizontal grooves
  g.mat({ ...P.brick, pattern: 2, param: 98 });
  shaft(g, ngon(6, R), 1.3, 14);
  g.mat(P.brick);
  shaft(g, S, 14, 23.42);
  if (!g.far) {
    g.mat(P.white);
    course(g, S, 13.95, 0.22, 0.2);
    course(g, S, 22.95, 0.22, 0.14);
    // the ring of blind arches over the string
    const n = 28, A = ngon(S.r + 0.02, n);
    if (g.near) faces(g, A, (w) => {
      g.mat(P.sunk).face([[-w * 0.36, 14.2, 0.03], [w * 0.36, 14.2, 0.03], [w * 0.36, 14.75, 0.03], [w * 0.2, 15.1, 0.03], [0, 15.2, 0.03], [-w * 0.2, 15.1, 0.03], [-w * 0.36, 14.75, 0.03]]);
      g.mat(P.piece).arch({ w: w * 0.72, thick: w * 0.2, depth: 0.14, y: 14.75, z: 0.14, faces: 'fse', segments: 5 });
    });
    for (let i = 0; i < 8; i++) polar(g, i * 45 + 22.5, S.r + 0.02, (q) => opening(q, P, { w: 0.75, h: 2, y: 19.6, glass: true, fw: 0.16, sill: P.white }));
    for (let i = 0; i < 6; i++) polar(g, i * 60 + 10, 6.02, (q) => opening(q, P, { w: 0.5, h: 0.75, y: 3.4, frame: P.piece, fw: 0.1 }));
  }
  const T = skirt(g, P, S, 23.4, { h: 3.1, out: 0.72, top: 0.95, bays: g.near ? 30 : undefined, pitch: 1.35, gap: 0.55 });
  // merlons with straight tops round the platform
  g.mat(P.floor);
  lid(g, T, 27.45);
  if (g.far) {
    g.mat({ ...P.brick, pattern: 10, param: 170 });
    shaft(g, T, 27.45, 29);
    g.mat(P.floor);
    lid(g, T, 28.9);
  } else {
    g.mat(P.brick);
    band(g, T, 27.45, [[0, 0], [0, 0.55], [-0.5, 0.55], [-0.5, 0]]);
    const m = g.part((p) => merlon(p, P, { w: 1.02, h: 1.6, t: 0.5 }));
    for (let i = 0; i < 24; i++) {
      g.push().rotY(i * 15).at(0, 27.5, T.r - 0.04).stamp(m).pop();
    }
  }
  // two stepped drums
  const D = ngon(4.85, R), O = ngon(4.3, 16);
  g.mat(P.brick);
  shaft(g, D, 27.45, 32.4);
  shaft(g, O, 32.4, 35.9);
  g.mat(P.floor);
  lid(g, D, 32.4);
  if (!g.far) {
    g.mat(P.white);
    course(g, D, 31.95, 0.2, 0.16);
    course(g, D, 32.3, 0.14, 0.24);
    for (let i = 0; i < 8; i++) polar(g, i * 45 + 22.5, 4.86, (q) => opening(q, P, { w: 0.85, h: 2.1, y: 29.2, glass: true, fw: 0.2, sill: P.white }));
    faces(g, O, (w, i) => {
      if (g.near) {
        g.mat(P.piece);
        for (const s of [-1, 1]) g.box({ w: 0.24, h: 3, d: 0.14, x: s * (w / 2 - 0.16), y: 32.4, z: 0.07, open: 'kbt' });
        g.mat(P.white);
        for (const s of [-1, 1]) g.box({ w: 0.32, h: 0.16, d: 0.22, x: s * (w / 2 - 0.16), y: 35.05, z: 0.1, open: 'k' }).box({ w: 0.32, h: 0.14, d: 0.22, x: s * (w / 2 - 0.16), y: 32.4, z: 0.1, open: 'k' });
      }
      if (!(i & 1)) opening(g, P, { w: 0.7, h: 1.6, y: 32.9, glass: true, fw: 0.12 });
    });
    g.mat(P.piece);
    course(g, O, 35.3, 0.6, 0.22);
  }
  // the pale green tent in two steps with a scalloped edge, brick dormers of two sizes
  const A = ngon(4.35, 8), B = ngon(3.1, 8), C = ngon(1.95, 8);
  const ribs = [P.white, P.stud], midMat = k.mat('roof', '#D5E2CC', { flood: 0.5 });
  if (!g.far) {
    g.mat(P.tentPlain);
    const s = g.part((p) => p.mat(P.tentPlain).face([[-0.42, 0, 0], [-0.3, -0.3, 0], [0, -0.45, 0], [0.3, -0.3, 0], [0.42, 0, 0]]));
    faces(g, ngon(4.6, 8), (w) => { for (let j = 0; j < 4; j++) g.put(s, ((j + 0.5) / 4 - 0.5) * w, 35.98, 0); });
  }
  const hood = { frame: P.piece, glass: true };
  tent(g, P, { a: A, b: B, y: 35.95, h: 5.4, ribs, midMat, flecks: 0, eaves: { out: 0.26, h: 0.12 }, rows: [{ v: 0.4, n: 1, w: 1.25, h: 1.85, fore: 0.45, gable: 0.85, ...hood }] });
  tent(g, P, { a: B, b: C, y: 41.35, h: 4.6, ribs, midMat, flecks: 0, rows: [{ v: 0.36, n: 1, w: 0.85, h: 1.25, fore: 0.2, gable: 0.3, ...hood }] });
  // the lantern
  const L = ngon(1.95, 8);
  g.mat(P.brick);
  shaft(g, L, 45.9, 50.2);
  if (!g.far) {
    g.mat(P.white);
    course(g, L, 46, 0.2, 0.16);
    course(g, L, 47.2, 0.16, 0.12);
    windowRow(g, P, L, 47.55, { w: 0.5, h: 1.6, count: 1, glass: true, fw: 0.14 });
    faces(g, L, (w) => ogee(g, P, { w: w + 0.1, h: 1.35, y: 49.7, z: 0.1, t: 0.3, rim: 0.12, proj: 0.06 }));
  }
  tent(g, P, { a: ngon(1.85, 8), b: ngon(0.2, 8), y: 50.2, h: 7, ribs, midMat, flecks: 0, ribW: 0.18, eaves: { out: 0.2, h: 0.12 } });
  gilt(g, P, { y: 57.1, r: 0.24, cone: 0.7, ball: 0.22, pole: 0.6 });
  drawVanes(g, k, env);
  return g;
}

export function collision(c) {
  const r = [];
  for (let i = 0; i < 16; i++) r.push([6.1 * Math.sin(i * 0.3927), 6.1 * Math.cos(i * 0.3927)]);
  c.ring(r, FOOT, 29).floor(r, 27.5);
}
