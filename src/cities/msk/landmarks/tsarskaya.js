/**
 * Царская башня (1680s): not a tower but a tented porch on the wall itself by the Spasskaya: 16.7 m with its vane over the walk.
 * Dossier: docs/style-msk/landmarks-kremlin.md §2.2, §2.4; levels measured on a photograph from the Vasilyevsky slope. A brick
 * block with white bands and two small arches, four fat jug-shaped columns, arches with hanging pendants, four white
 * pyramids with gilt flags, an eight-sided dark tent with cream and ochre studs, a gilt ball and a vane like a little tree.
 */
import { palette, rect, ngon, shaft, lid, course, faces, opening, tent, gilt } from '../../../world/landmark/ext/msk-1H/kit.js';
import { towerMeta, flagVane } from '../../../world/landmark/ext/msk-1H/tower.js';
import { drawVanes } from '../../../world/landmark/ext/msk-1H/star.js';

/** Height of the walk of the wall under the tower. */
const Y = 12;
const X = 1.7, Z = 1.35;

export const meta = towerMeta({
  id: 'tsarskaya',
  name: 'Царская башня',
  at: [46.98, -184.81],
  facing: 69,
  height: 28.7,
  radius: 9,
  ids: [-1360663],
  vanes: [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([a, b]) => flagVane(Y + 11.75, a * X, b * Z, 0.32, 0.26)),
  studio: { detail: [0, 21, 0, 14, 25, 0] },
});

export function build(k, env) {
  const g = k.geo(env), P = palette(k);
  const B = rect(4.8, 4.1);
  g.mat(P.brick);
  shaft(g, B, Y - 0.5, Y + 4.1);
  g.mat(P.white);
  if (g.far) {
    for (const y of [0.2, 2.2, 3.9]) course(g, B, Y + y, 0.2, 0.05);
  } else faces(g, B, (w, i) => {
    // corner blocks banded with white
    for (const s of [-1, 1]) {
      g.mat(P.piece).box({ w: 1.3, h: 4.1, d: 0.12, x: s * (w / 2 - 0.6), y: Y, z: 0.06, open: 'kb' });
      g.mat(P.white);
      for (const [y, h, cw] of [[0, 0.22, 1.35], [0.62, 0.3, 0.9], [1.35, 0.3, 0.75], [2.05, 0.3, 0.9], [2.75, 0.2, 0.75], [3.75, 0.36, 1.45]]) g.box({ w: cw, h, d: 0.18, x: s * (w / 2 - cw / 2 + 0.07), y: Y + y, z: 0.08, open: 'k' });
    }
    if (!(i & 1)) {
      for (const s of [-1, 1]) opening(g, P, { w: 0.62, h: 1.35, x: s * 0.62, y: Y + 0.1, z: 0.02, fw: 0.16 });
      g.mat(P.white).box({ w: 0.28, h: 0.4, d: 0.1, y: Y + 2.15, z: 0.05, open: 'k' });
    } else opening(g, P, { w: 0.9, h: 2, y: Y, z: 0.02, fw: 0.16 });
    g.mat(P.white).box({ w: w - 1.6, h: 0.16, d: 0.12, y: Y + 3.95, z: 0.05, open: 'k' });
  });
  g.mat(P.floor);
  lid(g, B, Y + 4.1);
  // the four jugs
  const jug = [[0.66, 0], [0.66, 0.25], [0.5, 0.35], [0.52, 0.55], [0.78, 1.2], [0.8, 1.6], [0.6, 2.2], [0.48, 2.6], [0.5, 2.8], [0.66, 2.95], [0.66, 3.15]];
  const j = g.part((p) => {
    if (g.far) return void p.mat(P.brick).lathe({ profile: [[0.6, 0], [0.75, 1.4], [0.6, 3.2]], sides: 4 });
    p.mat(P.brick).lathe({ profile: g.near ? jug : [[0.6, 0], [0.8, 1.4], [0.5, 2.6], [0.66, 3.15]], segments: g.near ? 14 : 6 });
    p.mat(P.white);
    for (const [y, r] of [[0.32, 0.6], [2.55, 0.58]]) p.lathe({ profile: [[r - 0.12, y - 0.07], [r, y - 0.05], [r, y + 0.09], [r - 0.12, y + 0.12]], segments: g.near ? 14 : 6 });
    p.box({ w: 1.42, h: 0.22, d: 1.42, y: 3.1 });
  });
  for (const [a, b] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) g.put(j, a * X, Y + 4.1, b * Z);
  // the arches between them: a brick block with a double arch and a pendant on every side
  const S = rect(4.75, 4.05), y0 = Y + 7.42;
  faces(g, S, (w) => {
    const h = 1.5;
    if (g.far) return void g.mat(P.brick).box({ w, h: 0.9, d: 0.8, y: y0 + 0.6, z: -0.4, open: 'k' });
    const half = w / 2, pr = 0.62, r = (half - pr) / 2;
    const pts = [[-half, 0], [-half + pr, 0]];
    for (const c of [-r, r]) for (let i = 0; i <= 5; i++) pts.push([c - r * 0.96 * Math.cos((Math.PI * i) / 5), 0.28 + r * 0.96 * Math.sin((Math.PI * i) / 5)]);
    pts.push([half - pr, 0], [half, 0], [half, h], [-half, h]);
    g.mat(P.brick).extrude({ pts: pts.map((p) => [p[0], y0 + p[1]]), z0: -0.75, z1: 0 });
    g.mat(P.white).lathe({ profile: [[0.02, y0 - 0.5], [0.16, y0 - 0.34], [0.08, y0 - 0.18], [0.2, y0 - 0.02], [0.2, y0 + 0.28]], z: -0.36, segments: 6 });
    // the round brow over the pair and little gables at the corners
    g.mat(P.piece).arch({ w: w * 0.58, thick: 0.3, depth: 0.2, y: y0 + 0.1, z: 0.18, faces: 'fse' });
    g.mat(P.brick).extrude({ pts: [[-w * 0.29, y0 + 1.45], [w * 0.29, y0 + 1.45], [w * 0.2, y0 + 1.72], [0, y0 + 1.84], [-w * 0.2, y0 + 1.72]], z0: -0.6, z1: 0.02 });
    for (const s of [-1, 1]) {
      g.mat(P.piece).box({ w: 1.05, h: 0.5, d: 0.16, x: s * (half - 0.45), y: y0 + 0.62, z: 0.08, open: 'k' });
      g.extrude({ pts: [[s * (half - 0.45) - 0.55, y0 + 1.12], [s * (half - 0.45) + 0.55, y0 + 1.12], [s * (half - 0.45), y0 + 1.8]], z0: -0.4, z1: 0.14 });
    }
    g.mat(P.eaves).box({ w: w * 0.5, h: 0.06, d: 0.5, y: y0 + 1.8, z: -0.35, open: '' });
  });
  g.mat(P.floor);
  lid(g, S, y0 + 1.5);
  // the white pyramids
  const py = g.part((p) => {
    p.mat(P.brick).box({ w: 1.15, h: 0.75, d: 1.15 });
    p.mat(P.white).lathe({ profile: g.far ? [[0.7, 0.75], [0.04, 2.5]] : [[0.72, 0.75], [0.72, 0.95], [0.5, 1.05], [0.4, 1.25], [0.3, 1.4], [0.04, 2.6]], sides: 4 });
  });
  for (const [a, b] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) g.put(py, a * X, y0 + 1.25, b * Z);
  const cream = k.mat('roof', '#E8D9AE', { flood: 0.5 }), dark = k.mat('roof', '#23352E', { flood: 0.4 });
  tent(g, P, { a: ngon(2.3, 8), b: ngon(0.2, 8), y: y0 + 1.7, h: 6, flecks: 0, ribs: [cream, dark], midMat: k.mat('roof', '#8E8A6E', { flood: 0.5 }), midRib: true, ribW: 0.16, ribLen: 0.22 });
  gilt(g, P, { y: Y + 15, r: 0.22, cone: 0.35, ball: 0.27, pole: 0.35 });
  // the vane: a stem with curled branches
  g.mat(P.gold);
  if (!g.far) {
    g.box({ w: 0.07, h: 0.9, d: 0.07, y: Y + 15.7 });
    for (const [y, r] of [[15.95, 0.42], [16.25, 0.34]]) for (let i = 0; i < 4; i++) g.push().at(0, Y + y, 0).rotY(i * 90).box({ w: r, h: 0.07, d: 0.05, x: r / 2 }).ball({ r: 0.1, x: r, y: 0.12, segments: 5, rings: 4 }).pop();
    g.ball({ r: 0.12, y: Y + 16.58, segments: 6, rings: 4 });
  }
  drawVanes(g, k, env);
  return g;
}

export function collision(c) {
  c.ring([[-2.4, 2.05], [2.4, 2.05], [2.4, -2.05], [-2.4, -2.05]], Y, Y + 4.1);
}
