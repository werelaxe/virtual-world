/**
 * Пристань дачи Безбородко (Кушелева-Безбородко) на Свердловской набережной: the terrace over a grotto, 1780s, put back in
 * 1959-1960 by A. Rotach with four small sphinxes of grey granite cut after the pair of the Stroganov Palace
 * (ru.wikipedia, «Дача Безбородко»).
 *
 * Read off five photographs (Commons, category "Pier of Bezborodko dacha"): two sphinxes lie on granite pedestals at the front
 * corners of the terrace and look at each other over a plain iron railing with a row of rings under its rail; the other two
 * lie lower down at the ends of the quay and look at the river, each before the side wall of the quay; along the street
 * stand granite vases on pedestals, the outer ones joined by the same railing, between the others the stairs go down. The sphinx is 1.5 m long, measured against the front of the terrace (9.3 m).
 *
 * Real data: the four OSM nodes «Сфинкс», the six nodes «Ваза», the outline «Грот пристани» (the generic building there, 10 m
 * high, is replaced), the mapped quay (17.9 m along the water). The map has the edges of the terrace and of the street as retaining walls;
 * above the ground they are the iron railings drawn here, so the walls are cleared away. What is not like the original:
 * the terrace lies 3 m over the quay, and in its face opens the arch of the grotto with a lion's mask. The ground of the city
 * is one level here, so terrace and quay lie on one height and the grotto cannot be seen.
 *
 * Local frame: origin = planar (4682, 2141); +z = to the Neva (azimuth 202.1), +x = along the bank upstream.
 *
 * The sphinx is carved offline (scripts/beasts/recipes.js `dacha-sphinx`, scripts/beasts/sphinx.js).
 */
import { drawSculpt, sculptFiles } from '../../../world/landmark/sculpt.js';
import { ownLight } from '../../../world/landmark/kit/beast/light.js';
import sphinxFar from './beasts/dacha-sphinx.far.js';

/** The terrace: from `x0` to `x1`, front `z1`, back `z0`, its paving a step over the ground. */
const T = { x0: -3.93, x1: 5.36, z0: -11.2, z1: -5.42, h: 0.17 };
/** A pedestal: length (as the sphinx lies), width, height, and the slab the sphinx is cut with. */
const PED = { d: 1.72, w: 0.88, h: 1.22, slab: 0.09, sd: 1.58, sw: 0.64 };
/** The sphinxes: place, the turn of +z, the ground they stand on. */
const SPHINXES = [
  { x: T.x0 + PED.d / 2 + 0.06, z: T.z1 - PED.w / 2 - 0.06, turn: 90, y: T.h },
  { x: T.x1 - PED.d / 2 - 0.06, z: T.z1 - PED.w / 2 - 0.06, turn: -90, y: T.h },
  { x: -7.3, z: 4.75, turn: 0, y: 0, wall: 3.6 },
  { x: 9.45, z: 5.0, turn: 0, y: 0, wall: 3.2 },
];
const VASES = [[-13.56, -11.85], [-7.55, -11.74], [-3.62, -11.0], [5.05, -10.95], [10.29, -10.85], [16.59, -10.73]];
const VASE = { ped: 1.0, w: 0.72, h: 1.12 };
/** The vases joined by a railing. */
const STREET = [[0, 1], [4, 5]];
const HEAD = 0.9;

export const meta = {
  id: 'bezborodko-pier',
  name: 'Пристань дачи Безбородко',
  replaces: [-7357196],
  at: { e: 4682, n: 2141 },
  facing: 202.1,
  ground: 'curb',
  radius: 19,
  height: 2.8,
  nearTo: 90, // carved finer than a pixel further out (landmark/README.md §11)
  midTo: 420,
  clear: [
    ...SPHINXES.map((p) => ({ x: p.x, z: p.z, r: 1.9, props: ['artwork'] })),
    ...VASES.map(([x, z]) => ({ x, z, r: 1.2, props: ['artwork'] })),
    // the walls round the terrace, and the two along the street
    { x: 0.71, z: -8.4, r: 6, barriers: true },
    { x: -10.55, z: -11.8, r: 3.4, barriers: true },
    { x: 13.44, z: -10.8, r: 3.4, barriers: true },
  ],
  flood: { color: '#FFF1DC', strength: 0.55, axes: true },
  studio: { detail: [-3, 1.6, -6, 6, 20, 4] },
};

export const sculpts = (q) => sculptFiles('dacha-sphinx', q, (name) => new URL(`./beasts/${name}.vws`, import.meta.url));

export function build(k, env) {
  const g = k.geo(env);
  const m = {
    granite: k.mat(k.KIND.stone, '#9B9892', { param: 3, flood: 0.25 }),
    sphinx: k.mat(k.KIND.stone, '#A19E98', { param: 3, flood: 0.9 }),
    paving: k.mat(k.KIND.stone, '#8E8B86', { pattern: 'ashlar', param: 60, flood: 0.1 }),
    edge: k.mat(k.KIND.stone, '#9B9892', { flood: 0.2 }),
    iron: k.mat(k.KIND.iron, '#1D1F20', { flood: 0.1 }),
  };
  // the terrace: a step with a rolled edge
  g.mat(m.paving).box({ w: T.x1 - T.x0, d: T.z1 - T.z0, h: T.h, x: (T.x0 + T.x1) / 2, z: (T.z0 + T.z1) / 2, open: 'b' });
  if (g.near) {
    const y = T.h - 0.07;
    g.mat(m.edge).tube({ path: [[T.x0, y, T.z0], [T.x0, y, T.z1]], r: 0.075, segments: 8 });
    g.tube({ path: [[T.x0, y, T.z1], [T.x1, y, T.z1]], r: 0.075, segments: 8 });
    g.tube({ path: [[T.x1, y, T.z1], [T.x1, y, T.z0]], r: 0.075, segments: 8 });
  }
  for (const p of SPHINXES) {
    g.push().at(p.x, p.y, p.z).rotY(p.turn);
    const under = g.nv;
    g.mat(m.granite);
    g.box({ w: PED.w + 0.06, d: PED.d + 0.06, h: 0.22, open: 'b' });
    g.box({ w: PED.w, d: PED.d, h: PED.h - 0.22, y: 0.22, open: 'b' });
    // the side wall of the quay behind the lower pair
    if (p.wall) g.box({ w: 0.5, d: p.wall, h: 0.86, z: -PED.d / 2 - p.wall / 2, open: 'b' });
    ownLight(g, under);
    const from = g.nv;
    g.mat(m.sphinx).box({ w: PED.sw, d: PED.sd, h: PED.slab, y: PED.h, open: 'b' });
    // (the two of a pair are twins in a mirror, the tail on the inner side)
    g.push().at(0, PED.h + PED.slab, 0.02);
    if (p.x > 0) g.scale(-1, 1, 1);
    if (!drawSculpt(g, env, 'dacha-sphinx', { far: sphinxFar, height: HEAD })) g.sphinx({ l: 1.5, style: 'egypt', crown: false, detail: 'medium' });
    g.pop();
    ownLight(g, from);
    g.pop();
  }
  for (const [x, z] of VASES) {
    g.push().at(x, 0, z);
    const from = g.nv;
    vase(g, m);
    ownLight(g, from);
    g.pop();
  }
  // the railing between the pedestals and back along both sides to the vases
  const z = T.z1 - PED.w / 2 - 0.06, back = -10.6;
  railing(g, m, SPHINXES[0].x + PED.d / 2, z, SPHINXES[1].x - PED.d / 2, z);
  for (const x of [T.x0 + 0.31, T.x1 - 0.31]) railing(g, m, x, z - PED.w / 2, x, back);
  // and between the outer vases along the street
  for (const [a, b] of STREET) railing(g, m, VASES[a][0] + VASE.w / 2, VASES[a][1], VASES[b][0] - VASE.w / 2, VASES[b][1], 0);
  return g;
}

/** A granite vase on its pedestal: a deep bowl with gadroons, a ringed foot, a wide lip. */
function vase(g, m) {
  g.mat(m.granite);
  g.box({ w: VASE.w + 0.1, d: VASE.w + 0.1, h: 0.16, open: 'b' });
  g.box({ w: VASE.w, d: VASE.w, h: VASE.ped - 0.28, y: 0.16, open: 'b' });
  g.box({ w: VASE.w + 0.1, d: VASE.w + 0.1, h: 0.12, y: VASE.ped - 0.12 });
  const pts = [[0.27, 0], [0.27, 0.07], [0.2, 0.1], [0.13, 0.17], [0.115, 0.22], [0.15, 0.26], [0.15, 0.3], [0.3, 0.42], [0.39, 0.55], [0.42, 0.68], [0.4, 0.78], [0.33, 0.88], [0.31, 0.95], [0.36, 1.02], [0.45, 1.07], [0.45, 1.12], [0.38, 1.1], [0.27, 0.98], [0, 0.94]];
  g.push().at(0, VASE.ped, 0);
  g.lathe({ profile: g.far ? pts.filter((p, i) => i % 3 === 0 || i === pts.length - 1) : pts, sides: g.seg(24, 8) });
  if (g.near) for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    g.tube({ path: [[0.17, 0.32], [0.3, 0.43], [0.385, 0.555], [0.41, 0.66]].map(([r, y]) => [c * r, y, s * r]), radii: [0.02, 0.04, 0.052, 0.018], segments: 6 });
  }
  g.pop();
}

/** The iron railing from (x0, z0) to (x1, z1): two rails with a row of rings between them, bars, a low rail. */
function railing(g, m, x0, z0, x1, z1, y = T.h) {
  const L = Math.hypot(x1 - x0, z1 - z0), H = 0.98;
  if (g.far || L < 0.3) return;
  g.push().at(x0, y, z0).rotY((-Math.atan2(z1 - z0, x1 - x0) * 180) / Math.PI);
  g.mat(m.iron);
  g.box({ w: L, d: 0.05, h: 0.03, x: L / 2, y: H - 0.03 });
  for (const h of [H - 0.14, 0.2, 0.08]) g.box({ w: L, d: 0.03, h: 0.02, x: L / 2, y: h });
  const n = Math.round(L / 0.125);
  for (let i = 0; i <= n; i++) g.box({ w: 0.016, d: 0.016, h: H - 0.16, x: (L * i) / n, y: 0.02, open: 'bt' });
  if (g.near) for (let i = 0; i < n; i++) for (const [h, r] of [[H - 0.085, 0.034], [0.14, 0.036]]) {
    const cx = (L * (i + 0.5)) / n;
    g.tube({ path: Array.from({ length: 9 }, (_, j) => [cx + Math.cos((j / 8) * Math.PI * 2) * r, h + Math.sin((j / 8) * Math.PI * 2) * r, 0]), r: 0.006, segments: 4 });
  }
  g.pop();
}

export function collision(c) {
  c.box({ x: (T.x0 + T.x1) / 2, z: (T.z0 + T.z1) / 2, w: T.x1 - T.x0, d: T.z1 - T.z0, y0: 0, y1: T.h });
  for (const p of SPHINXES) {
    const flat = p.turn !== 0;
    c.box({ x: p.x, z: p.z, w: flat ? PED.d : PED.w, d: flat ? PED.w : PED.d, y0: 0, y1: p.y + PED.h + 0.85 });
    if (p.wall) c.box({ x: p.x, z: p.z - PED.d / 2 - p.wall / 2, w: 0.5, d: p.wall, y0: 0, y1: 0.86 });
  }
  for (const [x, z] of VASES) c.box({ x, z, w: VASE.w, d: VASE.w, y0: 0, y1: VASE.ped + 1 });
  for (const [a, b] of STREET) c.wall(VASES[a], VASES[b], 0, 1).wall(VASES[b], VASES[a], 0, 1);
  const z = T.z1 - PED.w / 2 - 0.06;
  c.box({ x: (T.x0 + T.x1) / 2, z, w: T.x1 - T.x0 - 2 * PED.d, d: 0.1, y0: 0, y1: T.h + 1 });
  for (const x of [T.x0 + 0.31, T.x1 - 0.31]) c.box({ x, z: (z - 10.6) / 2, w: 0.1, d: z + 10.6, y0: 0, y1: T.h + 1 });
}
