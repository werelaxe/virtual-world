/**
 * Боровицкая башня (1490, Solari; tiers 1666–1680): 54.05 m with the star of 3.2 m, three stepped cubes and an eight-sided open
 * storey under a tent of green, white, yellow and red tiles. Dossier: docs/style-msk/landmarks-kremlin.md §2.2–2.4. Tiers
 * measured on two photographs of 2026 against the sourced sizes, plan from the OSM parts of r1360630.
 *
 * Local frame: +z over the slope to the bridge (azimuth 150); the gate runs through the rear of the base: its front is the
 * cut corner of the plan, askew to the tower, towards Borovitskaya square; the street of the same name passes through it.
 */
import { palette, rect, poly, ringOf, ngon, grow, faces, shaft, lid, band, course, along, parapet, hoodWindow, opening, ogee, post, tent, gilt, chequer } from '../../../world/landmark/ext/msk-1H/kit.js';
import { towerMeta, starVane, FOOT } from '../../../world/landmark/ext/msk-1H/tower.js';
import { drawVanes, STAR_SPAN } from '../../../world/landmark/ext/msk-1H/star.js';

const CX = -0.7, CZ = 1.65;
const BASE = poly([[-7.75, 9.4], [5.65, 9.4], [5.65, -9.7], [-0.7, -9.9], [-7.75, -4.35]]);
/**
 * The gate, passable: `w` x `h`; `mouths`: the feet of its arch in the cut corner (outside) and in the wall to the Kremlin,
 * each from the right hand to the left of one who goes in: `[[x, z], [x, z]]`.
 */
export const GATE = { w: 4.6, h: 6.4, mouths: [[[-6.103, -5.647], [-2.488, -8.492]], [[5.65, -3.9], [5.65, -8.5]]] };
const SKIN = chequer(['#2F7F5B', '#E3E6DA', '#DCCF9C', '#2F7F5B', '#A9CDC2', '#3F9169', '#A84E36', '#E3E6DA', '#5BA884', '#DCCF9C'], 0.24, '#76A588');

export const meta = towerMeta({
  id: 'borovitskaya',
  name: 'Боровицкая башня',
  at: [-518.468, -556.245],
  facing: 150,
  // the mapped gates are the model's own
  clear: [{ r: 9.5, props: ['gate'] }],
  height: 54.05,
  radius: 17,
  ids: [-1360630],
  vanes: [starVane(STAR_SPAN.borovitskaya, 54.05, CX, CZ)],
  studio: { detail: [0, 30, 4, 24, 12, 4] },
});

export function build(k, env) {
  const g = k.geo(env);
  const P = palette(k, { brick: '#AE5B46', eaves: '#3F9A5C', rib: '#9C3A26' });
  base(g, P);
  const t1 = rect(9.4, 10.6, CX, CZ - 0.05), t2 = rect(7.9, 8.7, CX, CZ), t3 = rect(6.7, 7.3, CX, CZ), O = ngon(3.12, 8, CX, CZ);
  // the first cube with its parapet on small arches
  g.mat(P.brick);
  shaft(g, t1, 15.6, 20.3);
  const s1 = grow(t1, 0.28);
  g.mat(P.brick);
  if (g.far) shaft(g, t1, 19.6, 20.4, { to: s1 });
  else band(g, t1, 19.35, [[0, 0], [0.14, 0.06], [0.14, 0.26], [0.28, 0.4], [0.28, 1]]);
  parapet(g, P, s1, 20.3, 1.2, { brackets: 0.8 });
  if (!g.far) faces(g, t1, (w) => {
    for (const s of [-1, 1]) hoodWindow(g, P, { w: 0.95, h: 1.35, x: s * w * 0.155, y: 16.75, glass: true });
    if (g.near) for (let j = 0; j < 5; j++) opening(g, P, { w: 0.62, h: 0.6, x: (j - 2) * w * 0.19, y: 19.75, z: 0.28, fw: 0.1, fp: 0.05 });
  });
  // the second cube, white cornice of blocks
  tier(g, P, t2, 20.5, 25.6, (w) => {
    for (const s of [-1, 1]) hoodWindow(g, P, { w: 0.62, h: 1.3, x: s * w * 0.24, y: 21.7, glass: true, frame: P.white });
    opening(g, P, { w: 0.7, h: 1.1, y: 21.6 });
  }, 'blocks');
  // the third with the blind arcade on its brow
  tier(g, P, t3, 25.6, 29.9, (w) => {
    for (const s of [-1, 1]) hoodWindow(g, P, { w: 0.78, h: 1.65, x: s * w * 0.18, y: 26, glass: true });
  }, 'line');
  const c3 = grow(t3, 0.15);
  g.mat(P.brick);
  shaft(g, c3, 30.2, 31.05);
  g.mat(P.floor);
  lid(g, c3, 31.05);
  if (!g.far) {
    g.mat(P.eaves);
    course(g, c3, 31, 0.1, 0.12, false);
    if (g.near) along(g, c3, 0.52, g.part((p) => p.mat(P.sunk).face([[-0.17, 0, 0.02], [0.17, 0, 0.02], [0.17, 0.32, 0.02], [0, 0.56, 0.02], [-0.17, 0.32, 0.02]])), { y: 30.28 });
  }
  belfry(g, P, O);
  tent(g, P, {
    a: ngon(2.82, 8, CX, CZ), b: ngon(0.3, 8, CX, CZ), y: 34.7, h: 14.7, ...SKIN,
    ribs: [P.white, P.red, P.white, k.mat('roof', '#2C7552', { flood: 0.5 })], midMat: k.mat('roof', '#D3B9A8', { flood: 0.5 }), ribW: 0.22, ribLen: 0.36,
    rows: [{ v: 0.115, n: 1, w: 0.98, h: 1.55, gable: 0.62, fore: 0.3 }, { v: 0.33, n: 1, w: 0.78, h: 1.25, gable: 0.5, fore: 0.15 }],
  });
  if (g.near) faces(g, ngon(2.82, 8, CX, CZ), () => opening(g, P, { w: 0.22, h: 0.7, y: 43.4, z: -1.46, head: 'flat', frame: null }));
  gilt(g, P, { x: CX, y: 49.2, z: CZ, r: 0.36, cone: 1.05, ball: 0.3, pole: 0.5 });
  drawVanes(g, k, env);
  return g;
}

function base(g, P) {
  const L = ringOf(BASE), r = GATE.w / 2, spring = GATE.h - r, n = g.seg(12, 6, 4);
  // the walls; the arch is cut into the edges 1 (to the Kremlin) and 3 (the cut corner)
  faces(g, BASE, (w, i) => {
    g.mat(P.brick);
    const m = i === 3 ? GATE.mouths[0] : i === 1 ? GATE.mouths[1] : null;
    if (!m) return void g.quad([-w / 2, FOOT, 0], [w / 2, FOOT, 0], [w / 2, 15, 0], [-w / 2, 15, 0]);
    const c = along2(L[i], m) - w / 2, arc = [];
    for (let j = 0; j <= n; j++) arc.push([c - r * Math.cos((Math.PI * j) / n), spring + r * Math.sin((Math.PI * j) / n)]);
    g.face([[-w / 2, FOOT, 0], [c - r, FOOT, 0], ...arc.map((p) => [p[0], p[1], 0]), [c + r, FOOT, 0], [w / 2, FOOT, 0], [w / 2, 15, 0], [-w / 2, 15, 0]], { concave: true });
    if (g.far) return;
    g.mat(P.white).arch({ w: GATE.w, thick: 0.4, depth: 0.2, x: c, y: spring, z: 0.2, faces: 'fse' });
    for (const s2 of [-1, 1]) g.box({ w: 0.4, h: spring, d: 0.2, x: c + s2 * (r + 0.2), z: 0.1, open: 'kb' });
    // over the outer gate the white plaques with the arms of Moscow and of Lithuania
    if (i === 3) for (const s2 of [-1, 1]) g.box({ w: 0.8, h: 1, d: 0.12, x: c + s2 * 1.1, y: 8, z: 0.06, open: 'k' });
  });
  // the passage, a vault between the two arches
  const at = (m, j) => {
    const t = (1 - Math.cos((Math.PI * j) / n)) / 2;
    return [m[0][0] + (m[1][0] - m[0][0]) * t, spring + r * Math.sin((Math.PI * j) / n), m[0][1] + (m[1][1] - m[0][1]) * t];
  };
  const [A, B] = GATE.mouths;
  g.mat(P.sunk);
  for (let j = 0; j < n; j++) g.quad(at(A, j), at(A, j + 1), at(B, j + 1), at(B, j));
  g.quad([B[0][0], FOOT, B[0][1]], [A[0][0], FOOT, A[0][1]], [A[0][0], spring, A[0][1]], [B[0][0], spring, B[0][1]]);
  g.quad([A[1][0], FOOT, A[1][1]], [B[1][0], FOOT, B[1][1]], [B[1][0], spring, B[1][1]], [A[1][0], spring, A[1][1]]);
  g.mat(P.brick);
  const S = grow(BASE, 0.24);
  if (g.far) shaft(g, BASE, 14.6, 15.2, { to: S });
  else band(g, BASE, 14.6, [[0, 0], [0.12, 0.05], [0.12, 0.2], [0.24, 0.32], [0.24, 0.6]]);
  parapet(g, P, S, 15.1, 1.55, { brackets: 0.95, deck: 1 });
  if (g.far) return;
  g.mat(P.white);
  course(g, BASE, 12.4, 0.16, 0.12);
  faces(g, BASE, (w, i) => {
    if (i === 0) {
      opening(g, P, { w: 1.2, h: 1.5, x: 0.8, y: 12.7, frame: P.white, glass: true });
      opening(g, P, { w: 0.8, h: 1.3, x: -3, y: 5.5, frame: P.piece, glass: true });
      opening(g, P, { w: 0.8, h: 1.3, x: 3, y: 5.5, frame: P.piece, glass: true });
    } else for (const x of w > 10 ? [-w * 0.3, 0, w * 0.3] : [0]) opening(g, P, { w: 0.7, h: 1.2, x, y: 9.6, frame: P.piece, glass: true });
  });
}

/** Distance from the corner `a` of the plan to the middle of a mouth of the gate. */
const along2 = (a, m) => Math.hypot((m[0][0] + m[1][0]) / 2 - a[0], (m[0][1] + m[1][1]) / 2 - a[1]);

/** A cube of the tower: paired corner strips, windows by `fn`, a white cornice with blocks. */
function tier(g, P, s, y0, y1, fn, kind) {
  g.mat(P.brick);
  shaft(g, s, y0, y1 + 0.3);
  const c = grow(s, 0.12);
  if (g.far) {
    g.mat(P.white);
    band(g, s, y1 - 0.5, [[0, 0], [0.3, 0.3], [0.3, 0.75], [0, 0.75]]);
    g.mat(P.floor);
    lid(g, grow(s, 0.2), y1 + 0.24);
    return;
  }
  faces(g, s, (w) => {
    fn(w);
    if (!g.near) return;
    g.mat(P.piece);
    const q = g.part((p) => p.lathe({ profile: [[0.16, 0], [0.13, 0.2], [0.13, 1.5], [0.18, 1.6], [0.13, 1.7], [0.13, y1 - y0 - 1.3], [0.18, y1 - y0 - 1.1]], segments: 6 }));
    for (const a of [-1, 1]) for (const d of [0.22, 0.68]) g.put(q, a * (w / 2 - d), y0, 0.05);
  });
  g.mat(P.piece);
  course(g, s, y1 - 1.05, 0.3, 0.14);
  g.mat(P.white);
  band(g, s, y1 - 0.5, [[0, 0], [0.12, 0], [0.12, 0.5], [0.3, 0.56], [0.3, 0.7], [0, 0.74]]);
  if (g.near) along(g, c, kind === 'blocks' ? 0.62 : 0.4, g.part((p) => (kind === 'blocks' ? p.mat(P.sunk).box({ w: 0.26, h: 0.38, d: 0.03, y: 0.06, z: 0.02, open: 'kb' }).mat(P.white).box({ w: 0.14, h: 0.14, d: 0.04, y: 0.18, z: 0.03, open: 'k' }) : p.mat(P.sunk).box({ w: 0.12, h: 0.22, d: 0.03, y: 0.2, z: 0.02, open: 'kb' }))), { y: y1 - 0.5 });
  g.mat(P.floor);
  lid(g, grow(s, 0.2), y1 + 0.24);
}

/** The open eight-sided storey: brick piers with paired half-columns, white imposts, ogee gables with white rims and balls. */
function belfry(g, P, O) {
  const y = 31.05, spring = 33.9;
  g.mat(P.brick);
  shaft(g, O, y, y + 0.75);
  g.mat(P.floor);
  lid(g, O, y + 0.7);
  g.mat(P.sunk);
  shaft(g, ngon(0.9, 8, CX, CZ), y, 36);
  faces(g, O, (w) => {
    if (g.far) {
      g.mat(P.brick);
      for (const s of [-1, 1]) g.box({ w: 0.62, h: 2.9, d: 0.5, x: s * (w / 2 - 0.31), y, z: -0.25, open: 'tb' });
    } else {
      for (const s of [-1, 1]) {
        g.mat(P.brick).box({ w: 0.62, h: spring - y, d: 0.6, x: s * (w / 2 - 0.31), y, z: -0.3, open: 'tb' });
        if (g.near) for (const d of [0.16, 0.46]) post(g, { ...P }, { x: s * (w / 2 - d), y: y + 0.7, z: 0.06, r: 0.105, h: spring - y - 0.8, mat: P.piece });
        g.mat(P.white).box({ w: 0.8, h: 0.16, d: 0.8, x: s * (w / 2 - 0.34), y: spring - 0.12, z: -0.22 });
      }
      g.mat(P.eaves).box({ w: w - 1.2, h: 0.06, d: 0.7, y: y + 0.74, z: -0.3 });
    }
    // the brick arch and its gable; the green sheet behind
    ogee(g, P, { w: w + 0.3, h: 3.1, y: spring, z: 0.14, t: 0.62, aw: 1.2, rim: 0.24, proj: 0.14 });
    if (!g.far) {
      g.mat(P.piece).arch({ w: 1.2, thick: 0.22, depth: 0.12, y: spring, z: 0.24, faces: 'fe' });
      g.mat(P.white).ball({ r: 0.24, y: spring + 3.32, z: -0.05, segments: g.seg(8, 5), rings: g.seg(6, 3) });
    }
  });
  g.mat(P.eaves);
  shaft(g, grow(O, 0), spring + 0.9, 36.6, { to: ngon(2.4, 8, CX, CZ) });
}

export function collision(c) {
  const L = ringOf(BASE), H = 16, [A, B] = GATE.mouths;
  c.wall(L[0], L[1], FOOT, H).wall(L[2], L[3], FOOT, H).wall(L[4], L[0], FOOT, H);
  c.wall(L[1], B[0], FOOT, H).wall(B[1], L[2], FOOT, H).wall(B[0], B[1], GATE.h, H);
  c.wall(L[3], A[1], FOOT, H).wall(A[0], L[4], FOOT, H).wall(A[1], A[0], GATE.h, H);
  // the sides of the passage
  c.wall(B[0], A[0], FOOT, GATE.h).wall(A[1], B[1], FOOT, GATE.h);
}
