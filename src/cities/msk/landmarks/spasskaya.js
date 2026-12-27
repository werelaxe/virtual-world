/**
 * Спасская башня (1491, Gothic top and clock 1624–1625): 71 m with the star. Dossier: docs/style-msk/landmarks-kremlin.md §2.4,
 * §2.3; proportions of the tiers read off photographs from Red Square against the sourced sizes (star 3.75 m, dials 6.12 m),
 * plan from the OSM parts of the relation 1360656.
 *
 * Local frame: +z to Red Square (azimuth 42). The great cube stands behind the outwork with the gate.
 */
import { palette, rect, ngon, grow, faces, shaft, lid, course, opening, windowRow, ogee, rail, tent, gilt, gateBlock, band } from '../../../world/landmark/ext/msk-1H/kit.js';
import { frontOgee, laceBelt, pinnacles, belfry, gateWalls } from '../../../world/landmark/ext/msk-1H/lace.js';
import { merlons } from '../../../world/landmark/ext/msk-1H/wall.js';
import { towerMeta, starVane, FOOT, FLOOD_GATE } from '../../../world/landmark/ext/msk-1H/tower.js';
import { drawVanes, STAR_SPAN } from '../../../world/landmark/ext/msk-1H/star.js';

const CX = -0.2, CZ = -6.5;
/** The gate: passable, 3.6 m wide. */
export const GATE = { w: 3.6, h: 6.8 };
const CUBE = rect(17.2, 16.2, CX, CZ);
const OUT = rect(11.2, 9.4, 0, 5.9);

export const meta = towerMeta({
  flood: { ...FLOOD_GATE, strength: 0.82 }, // the brightest of all (dossier §11)
  id: 'spasskaya',
  name: 'Спасская башня',
  at: [39.11, -149.86],
  facing: 42,
  // the mapped gates and the clock are the model's own
  clear: [{ r: 15, props: ['gate', 'clock'] }],
  height: 71,
  radius: 22,
  ids: [-1360656],
  vanes: [starVane(STAR_SPAN.spasskaya, 71, CX, CZ)],
  studio: { detail: [0, 36, -2, 24, 25, 5], air: [0, 34, -4, 95, 30, 35] },
});

export function build(k, env) {
  const g = k.geo(env);
  const P = palette(k, { brick: '#BE5838', tent: '#2E5E48', eaves: '#44865A' });
  outwork(g, P);
  cube(g, P);
  laceBelt(g, P, { S: grow(CUBE, 0.1), y: BELT + 1.3, core: rect(11.5, 11, CX, CZ), roof: [BELT + 3.8, BELT + 5.6, rect(9.6, 9.6, CX, CZ)] });
  clocks(g, P, k);
  belfry(g, P, { O: ngon(4.45, 8, CX, CZ), y: 44.8, spring: 51, gable: 3, tentAt: [53.7, 2.7] });
  spire(g, P, k);
  drawVanes(g, k, env);
  return g;
}

function outwork(g, P) {
  g.mat(P.brick);
  gateBlock(g, P, OUT, 0, 14, { gw: GATE.w, gh: GATE.h, back: false, leaf: 0.55, open: true });
  shaft(g, OUT, FOOT, 0, { skip: [2] });

  // merlons on three sides, the terrace behind them
  const x0 = -5.6, x1 = 5.6, z0 = 1.6, z1 = 10.6;
  const m = { h: 2.5, pitch: 1.66, w: 1.12, t: 0.55, sill: 0.35 };
  merlons(g, P, [x0, z1], [x1, z1], 14, { ...m });
  merlons(g, P, [x1, z1], [x1, z0], 14, m);
  merlons(g, P, [x0, z0], [x0, z1], 14, m);
  g.mat(P.floor);
  lid(g, grow(OUT, -0.2), 14.02);
  // the low hipped roof of the outwork
  g.mat(P.eaves);
  shaft(g, rect(8.2, 6.6, 0, 5.4), 14.4, 16.6, { to: rect(3, 0.4, 0, 5) });
  if (g.far) return;
  faces(g, OUT, (w, i) => {
    if (i === 2) return;
    g.mat(P.brick);
    // corner strips
    for (const s of [-1, 1]) g.box({ w: 1.35, h: 14, d: 0.16, x: s * (w / 2 - 0.675), z: 0.08, open: 'kb' });
    g.mat(P.white);
    for (const s of [-1, 1]) g.box({ w: 1.42, h: 0.22, d: 0.3, x: s * (w / 2 - 0.68), y: 9.4, z: 0.12, open: 'k' });
    if (i) {
      if (g.near) for (const x of [-2.4, 0, 2.4]) opening(g, P, { w: 0.35, h: 1, x, y: 9.8, frame: null });
      return;
    }
    for (const s of [-1, 1]) g.box({ w: 2.1, h: 0.2, d: 0.14, x: s * 3.25, y: 7.55, z: 0.07, open: 'k' });
    // the archivolt with its keystone and the scroll over the gate
    g.arch({ w: GATE.w, thick: 0.42, depth: 0.2, y: GATE.h - GATE.w / 2, z: 0.2, faces: 'fe' });
    for (const s of [-1, 1]) g.box({ w: 0.42, h: 5, d: 0.2, x: s * (GATE.w / 2 + 0.21), z: 0.1, open: 'kb' });
    g.box({ w: 0.5, h: 0.9, d: 0.3, y: GATE.h - 0.1, z: 0.15, open: 'k' });
    g.box({ w: 1.3, h: 0.7, d: 0.24, y: 7.75, z: 0.12, open: 'k' });
    // two tall slits of the drawbridge beams and small windows
    g.mat(P.dark);
    for (const s of [-1, 1]) g.box({ w: 0.34, h: 5.1, d: 0.02, x: s * 1.95, y: 7.5, z: 0.03, open: 'kb' });
    for (const s of [-1, 1]) opening(g, P, { w: 0.42, h: 0.95, x: s * 3.3, y: 9.35, frame: P.white, fw: 0.1 });
    // the icon of the Saviour in a white frame
    g.mat(P.white).box({ w: 1.95, h: 2.9, d: 0.14, y: 8.8, z: 0.07, open: 'k' });
    icon(g, 1.55, 2.5, 9, 0.16);
  });

}

/** The painted icon: a gilt ground, the standing Saviour, the book, two kneeling saints; patches of colour only. */
export function icon(g, w, h, y, z) {
  const q = (x0, y0, x1, y1, rgb, d) => g.mat({ kind: 15, rgb, pattern: 0, param: 0, aux: 110 }).quad([x0 * w, y + y0 * h, z + d], [x1 * w, y + y0 * h, z + d], [x1 * w, y + y1 * h, z + d], [x0 * w, y + y1 * h, z + d]);
  q(-0.5, 0, 0.5, 1, [150, 122, 62], 0);
  if (!g.near) return q(-0.16, 0.1, 0.16, 0.9, [70, 48, 60], 0.02);
  q(-0.5, 0, 0.5, 0.16, [78, 82, 48], 0.01);
  q(-0.15, 0.14, 0.15, 0.74, [52, 58, 92], 0.02);
  q(-0.08, 0.2, 0.1, 0.72, [122, 40, 38], 0.03);
  q(0.1, 0.46, 0.24, 0.62, [206, 190, 140], 0.04);
  const c = 0.8, r = 0.13;
  for (const [rr, rgb, d] of [[r, [214, 176, 84], 0.02], [r * 0.6, [150, 104, 72], 0.03]]) {
    g.mat({ kind: 15, rgb, pattern: 0, param: 0, aux: 110 });
    const pts = [];
    for (let i = 0; i < 10; i++) pts.push([Math.cos(i * 0.6283) * rr * w * 1.1, y + c * h + Math.sin(i * 0.6283) * rr * w * 1.1, z + d]);
    g.face(pts);
  }
  for (const s of [-1, 1]) q(s * 0.38 - 0.1, 0.1, s * 0.38 + 0.1, 0.42, s > 0 ? [92, 62, 40] : [70, 78, 70], 0.02);
}

const BELT = 27.6;

function cube(g, P) {
  g.mat(P.brick);
  gateBlock(g, P, CUBE, 0, 14, { gw: GATE.w, gh: GATE.h, x: 0.2 });
  shaft(g, CUBE, FOOT, 0);
  g.mat(P.brick);
  shaft(g, CUBE, 14, BELT);
  // the band that carries the lace: white, stepped
  g.mat(P.white);
  band(g, CUBE, BELT, g.far ? [[0, 0], [0.5, 0.5], [0.5, 1.3], [0, 1.3]] : [[0, 0], [0.18, 0], [0.18, 0.3], [0.34, 0.4], [0.34, 0.75], [0.52, 0.85], [0.52, 1.3], [0, 1.3]]);
  g.mat(P.floor);
  lid(g, grow(CUBE, 0.1), BELT + 1.28);
  if (g.far) return;
  g.mat(P.white);
  course(g, CUBE, 20.75, 0.28, 0.2);
  faces(g, CUBE, (w, i) => {
    g.mat(P.brick);
    for (const s of [-1, 1]) g.box({ w: 1.5, h: BELT - 14, d: 0.14, x: s * (w / 2 - 0.75), y: 14, z: 0.07, open: 'kbt' });
    if (i) for (const s of [-1, 1]) g.box({ w: 1.5, h: 14, d: 0.14, x: s * (w / 2 - 0.75), z: 0.07, open: 'kbt' });
    if (i) {
      g.mat(P.white);
      for (const y of [12.6, 14.6]) for (const s of [-1, 1]) g.box({ w: 1.56, h: 0.22, d: 0.26, x: s * (w / 2 - 0.76), y, z: 0.13, open: 'k' });
    }
    // seven small windows and blind niches over the string course, seven tall ones above
    for (let j = 0; j < 7; j++) {
      const x = (j - 3) * (w - 4.4) / 6;
      if (g.near || !(j & 1)) opening(g, P, { w: 0.85, h: 0.95, x, y: 21.05, blind: !!(j & 1), glass: !(j & 1), frame: j & 1 ? null : undefined });
      if (i) opening(g, P, { w: 1, h: 2.6, x, y: 23.9, blind: !!(j & 1), glass: !(j & 1), sill: P.eaves });
      else if (Math.abs(j - 3) > 2) opening(g, P, { w: 0.95, h: 2.3, x: x * 1.02, y: 24, blind: Math.abs(j - 3) === 3, glass: Math.abs(j - 3) !== 3 });
    }
    if (!i) opening(g, P, { w: 1.1, h: 1.7, x: -0.6, y: 17.2, frame: P.white, glass: true });
    if (i && g.near) for (const x of [-3.4, 0, 3.4]) for (const y of [5, 9.5, 16.6]) if (i !== 2 || x || y > 7) opening(g, P, { w: 0.3, h: 1.1, x, y, frame: null });
    if (i === 0) frontOgee(g, P, { x: 4, ledge: 22.3, y: 27.9, w: 9.2, h: 6.3 });
  });
}

const CLOCK = { r: 3.06, y: 38.2 };

function clocks(g, P, k) {
  const B = rect(9, 9, CX, CZ), y0 = BELT + 1.3, y1 = 41.4;
  g.mat(P.brick);
  shaft(g, B, y0, y1);
  g.mat(P.eaves);
  shaft(g, grow(B, 0.15), y1, y1 + 0.9, { to: ngon(4.5, 4, CX, CZ) });
  faces(g, B, (w, i) => {
    // the ogee gable over the dial stands on the body, the dial before it
    ogee(g, P, { w: 7.6, h: 5.6, y: 39.2, z: 0.3, t: 0.9, rim: 0.42, proj: 0.16, knob: 0.36 });
    if (g.far) g.mat(P.dark).face(circle(CLOCK.r, CLOCK.y, 0.5, 8));
    else {
      g.mat(P.brick);
      g.push().at(0, CLOCK.y, 0).rotX(90).lathe({ profile: [[CLOCK.r * 1.1, 0], [CLOCK.r * 1.1, 0.5]], segments: g.seg(28, 12) });
      g.pop();
      g.clock({ r: CLOCK.r, y: CLOCK.y, z: 0.5, face: '#141414', ink: '#D9B24C', numerals: 'roman', rimMat: P.gold });
    }
    if (g.far) return;
    // white rails by the dial, above and below, and the white line at the foot
    g.mat(P.white);

    for (const s of [-1, 1]) {
      rail(g, P, { w: 1.5, h: 1.1, x: s * 3.55, y: 40.9, z: 0.1, pitch: 0.36 });
      rail(g, P, { w: 1.3, h: 1, x: s * 3.6, y: 34.2, z: 0.12, pitch: 0.36 });
    }
    g.box({ w: w + 0.2, h: 0.2, d: 0.18, y: 40.7, z: 0.05, open: 'k' });
    g.box({ w: w + 0.2, h: 0.2, d: 0.2, y: 33.95, z: 0.05, open: 'k' });
  });
  pinnacles(g, P, B, 34, 7.5, 2.7);
  // the octagon behind the gables with its blind arcade
  const O = ngon(4.45, 8, CX, CZ);
  g.mat(P.brick);
  shaft(g, O, y1, 45);
  if (g.near) windowRow(g, P, O, 41.9, { w: 0.8, h: 2.5, count: 3, inset: 0.7, blind: true, fw: 0.12 });
}

const circle = (r, y, z, n) => Array.from({ length: n }, (_, i) => [r * Math.sin((-i * 2 * Math.PI) / n), y + r * Math.cos((i * 2 * Math.PI) / n), z]);

function spire(g, P, k) {
  const { mat } = k;
  const C = (h, f = 0.45) => mat('roof', h, { flood: f });
  const colors = [C('#4A7053'), C('#DED7B2', 0.65), C('#75A074'), C('#3E644C'), C('#D0C294', 0.6), C('#648F67')];
  tent(g, P, {
    a: ngon(2.62, 8, CX, CZ), b: ngon(0.28, 8, CX, CZ), y: 53.2, h: 13.2,
    skin: 'mosaic', colors, mean: C('#879A74'), tile: 0.24,
    // light studs at the crossings of a lattice of paler tiles
    key: (u, v) => {
      const a = ((u % 3) + 3) % 3, b = ((v % 3) + 3) % 3;
      return !a && !b ? ((u + v) & 1 ? 4 : 1) : !a || !b ? ((u + v) & 1 ? 2 : 5) : (u + v) & 1 ? 0 : 3;
    },
    ribs: [C('#E9E2C8', 0.7), C('#9C3A26')], ribW: 0.3, ribLen: 0.42, midMat: C('#C6917A', 0.6),
    rows: [{ v: 0.04, n: 1, w: 0.62, h: 1, mat: P.white, roof: P.white, fore: 0.18 }],
  });
  gilt(g, P, { x: CX, y: 66.2, z: CZ, r: 0.34, cone: 0.7, ball: 0.24, pole: 0.7 });
}

/** The walls round the gate and the passage; you walk through it. */
export function collision(c) {
  gateWalls(c, { out: [-5.6, 5.6, 10.6], cube: [CX - 8.6, CX + 8.6, 1.6, -14.5], w: GATE.w, h: GATE.h });
}
