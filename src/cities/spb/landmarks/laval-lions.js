/**
 * Львы дома Лаваль, Английская набережная, 4: two lying lions of red granite on the blocks at both ends of the porch, about
 * 1810, when Jean-François Thomas de Thomon rebuilt the house for Count Laval. They are free copies of the Egyptian lions of the
 * pharaoh Nectanebo from the fountain of Acqua Felice in Rome: smooth, with their heads turned square to the flank, so that
 * the two look at each other over the steps.
 *
 * Read off three photographs (Commons, category "Sculptures of lions at Laval House"): each lies on a slab on a block of the same
 * granite that stands out from the wall as far as the second of three steps; between the blocks the landing before the door.
 * Sizes [E] by the steps (0.15 m) and by the passers-by: block 1.0 x 2.1 x 0.48 m, the lion 1.42 m long and 0.7 m high, 7.4 m between the
 * blocks.
 *
 * Real data: the wall of the house and its `entrance` in OSM (building -1374228); the lions are not mapped. The door and
 * the wall belong to the ordinary house builder: its door begins at the pavement, so that the landing hides its foot.
 *
 * Local frame: origin = the door on the line of the wall; +z = to the Neva (azimuth 323.4), +x = to the south-west along the wall.
 *
 * The lion is carved offline (scripts/beasts/laval.js, recipe `laval-lion`); its twin is the mirror image.
 */
import { drawSculpt, sculptFiles } from '../../../world/landmark/sculpt.js';
import { ownLight } from '../../../world/landmark/kit/beast/light.js';
import lionFar from './beasts/laval-lion.far.js';

const HALF = 3.7, STEPS = [[1.32, 0.45], [1.7, 0.3], [2.14, 0.15]];
const BLOCK = { w: 1.0, d: 2.08, h: 0.48 }, SLAB = { w: 0.64, d: 1.56, h: 0.085, z: 1.12 };
const X = HALF + BLOCK.w / 2;

export const meta = {
  id: 'laval-lions',
  name: 'Львы дома Лаваль',
  replaces: [],
  at: { e: -924.22, n: -354.51 },
  facing: 323.4,
  ground: 'curb',
  radius: 5.5,
  height: 1.3,
  nearTo: 45, // carved finer than a pixel further out (landmark/README.md §11)
  midTo: 260,
  clear: [{ x: 0, z: 1.2, r: 2.6, props: true }, ...[-1, 1].map((s) => ({ x: s * X, z: 1.2, r: 1.6, props: true }))],
  flood: { color: '#FFF1DC', strength: 0.5, axes: true },
  studio: { detail: [-X, 0.9, 1.2, 4.2, 35, 12] },
};

export const sculpts = (q) => sculptFiles('laval-lion', q, (name) => new URL(`./beasts/${name}.vws`, import.meta.url));

export function build(k, env) {
  const g = k.geo(env);
  const lion = k.mat(k.KIND.stone, '#96685A', { param: 3, flood: 0.9 }), step = k.mat(k.KIND.stone, '#8B6459', { param: 3, flood: 0.3 });
  // the landing and its steps, three stones to a step, every tread with a nose
  const W = (2 * HALF) / 3;
  for (let q = -1; q <= 1; q++) {
    const from = g.nv;
    g.mat(step);
    STEPS.forEach(([z, y], i) => {
      const z0 = i ? STEPS[i - 1][0] - 0.03 : 0;
      g.box({ w: W, d: z - z0 - (g.near ? 0.02 : 0), h: g.near ? y - 0.03 : y, x: q * W, z: (z + z0) / 2 - (g.near ? 0.01 : 0), open: g.near ? 'bt' : 'b' });
      if (g.near) g.box({ w: W - 0.008, d: z - z0, h: 0.03, x: q * W, y: y - 0.03, z: (z + z0) / 2 });
    });
    ownLight(g, from);
  }
  for (const s of [-1, 1]) {
    // the block: one stone with its upper edges worn round, and the joint across it
    const e = 0.05, w = BLOCK.w / 2, h = BLOCK.h, from = g.nv;
    g.mat(step);
    g.push().at(s * X, 0, 0);
    if (g.near) {
      g.box({ w: BLOCK.w, d: BLOCK.d, h: h - e, z: BLOCK.d / 2, open: 'bt' });
      const ring = (q, y) => [[-w + q, y, 0], [-w + q, y, BLOCK.d - q], [w - q, y, BLOCK.d - q], [w - q, y, 0]];
      const rows = [[0, h - e], [0.012, h - 0.018], [0.045, h]].map(([q, y]) => ring(q, y));
      for (let i = 0; i < 2; i++) for (let j = 0; j < 3; j++) g.quad(rows[i][j], rows[i][j + 1], rows[i + 1][j + 1], rows[i + 1][j]);
      g.quad(rows[2][0], rows[2][1], rows[2][2], rows[2][3]);
    } else g.box({ w: BLOCK.w, d: BLOCK.d, h, z: BLOCK.d / 2, open: 'b' });
    g.pop();
    ownLight(g, from);
  }
  for (const s of [-1, 1]) {
    g.push().at(s * X, 0, SLAB.z);
    if (s > 0) g.scale(-1, 1, 1);
    const one = g.nv;
    g.mat(lion).box({ w: SLAB.w, d: SLAB.d, h: SLAB.h, y: BLOCK.h, open: 'b' });
    g.push().at(-0.01, BLOCK.h + SLAB.h, 0.03);
    if (!drawSculpt(g, env, 'laval-lion', { far: lionFar, height: 0.69 })) g.lion({ h: 0.66, pose: 'lie', detail: 'medium', turn: 60, mane: 'fringe', tail: 1 });
    g.pop();
    ownLight(g, one);
    g.pop();
  }
  return g;
}

export function collision(c) {
  STEPS.forEach(([z, y], i) => c.box({ x: 0, z: (z + (i ? STEPS[i - 1][0] : 0)) / 2, w: 2 * HALF, d: z - (i ? STEPS[i - 1][0] : 0), y0: 0, y1: y }));
  for (const s of [-1, 1]) {
    c.box({ x: s * X, z: BLOCK.d / 2, w: BLOCK.w, d: BLOCK.d, y0: 0, y1: BLOCK.h });
    c.box({ x: s * X, z: SLAB.z, w: 0.5, d: 1.45, y0: BLOCK.h, y1: BLOCK.h + SLAB.h + 0.66 });
  }
}
