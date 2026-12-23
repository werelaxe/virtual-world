/**
 * Пристань со сфинксами на набережной Малой Невки: two cast-iron sphinxes at the head of a granite landing on Kamenny
 * Island, by Kamennoostrovsky Bridge. They are the two trial casts that Berd's works made for the Egyptian Bridge in the
 * 1820s after P. Sokolov's model; a merchant later kept them at his house, and since 1971 they lie here (ru.wikipedia,
 * «Египетский мост»).
 *
 * Read off four photographs (Commons, category "Sphinxes on Malaya Nevka Embankment"): the pair lies on two blocks of
 * pale grey granite at either side of the landing and looks at the river; behind each the side wall of the landing goes
 * on one block higher towards the street. Unlike the pair of the bridge they are painted a fresh green; the plume, the border
 * of the diadem and the bars of the lappets are dull gold bronze.
 *
 * Real data: the OSM `artwork` node «Пристань со сфинксами» (planar -971.94, 4289.8) in the middle of the mapped `pier`
 * (10.8 x 9.3 m, its long side on the water, azimuth of the outward normal 152.5°). The ground of the city is flat here,
 * while in truth it falls to the water between the walls: the stair of the landing is not modelled and the blocks stand on
 * the level of the pier. Sizes [E] from the photographs with the sphinx 2.55 m long: blocks 1.5 x 3.2 x 0.9 m, the wall behind
 * 0.6 m higher.
 *
 * Local frame: origin = the middle of the pier; +z = to the river (azimuth 152.5), +x = along it to the north-east.
 */
import { drawSculpt, sculptFiles } from '../../../world/landmark/sculpt.js';
import { ownLight } from '../../../world/landmark/kit/beast/light.js';
import { sphinx } from '../../../world/landmark/ext/south-west/beasts.js';
import ironFar from './beasts/egyptian-bridge.far.js';
import goldFar from './beasts/egyptian-bridge-gold.far.js';

/** The blocks: `x` of their middle line, front edge `z1`, length, width, height; and the higher block of the wall behind. */
const B = { x: 4.45, w: 1.5, z1: 4.45, d: 3.2, h: 0.92, back: 2.7, h2: 1.52 };
const L = 2.8;

export const meta = {
  id: 'malaya-nevka-sphinxes',
  name: 'Пристань со сфинксами',
  replaces: [],
  at: { e: -971.9, n: 4289.8 },
  facing: 152.5,
  ground: 'curb',
  radius: 9,
  height: 3.2,
  nearTo: 70, // carved finer than a pixel further out (landmark/README.md §11)
  midTo: 330,
  clear: [
    { x: 0, z: 0, r: 2, props: ['artwork'] },
    ...[-1, 1].map((s) => ({ x: s * B.x, z: B.z1 - B.d / 2, r: 2, props: true })),
  ],
  flood: { color: '#FFF1DC', strength: 0.6, axes: true },
  studio: { detail: [B.x, 1.7, 3, 6.5, 320, 3] },
};

export const sculpts = (q) => sculptFiles(['egyptian-bridge', 'egyptian-bridge-gold'], q, (name) => new URL(`./beasts/${name}.vws`, import.meta.url));

export function build(k, env) {
  const g = k.geo(env);
  const paint = k.mat(k.KIND.patina, '#2C6E52', { flood: 0.7 }), gold = k.mat(k.KIND.bronze, '#A87844', { flood: 0.8 });
  const granite = k.mat(k.KIND.stone, '#A5A29C', { param: 3, flood: 0.2 }), dark = k.mat(k.KIND.stone, '#4E4C48', { flood: 0.1 });
  for (const s of [-1, 1]) {
    g.push().at(s * B.x, 0, B.z1);
    const under = g.nv;
    g.mat(granite);
    // the block of the sphinx, one stone with a narrow top course; the wall behind it in two stones
    g.box({ w: B.w, d: B.d, h: B.h, z: -B.d / 2, open: 'b' });
    for (let i = 0; i < 2; i++) g.box({ w: B.w, d: B.back / 2 - 0.012, h: B.h2, z: -B.d - 0.012 - (B.back / 2) * (i + 0.5), open: 'b' });
    if (g.near) g.mat(dark).box({ w: B.w - 0.02, d: B.d + B.back - 0.04, h: B.h - 0.02, z: -(B.d + B.back) / 2, open: 'bt' });
    ownLight(g, under);
    const from = g.nv;
    g.mat(paint);
    g.push().at(0, B.h, -B.d / 2 + 0.06);
    if (drawSculpt(g, env, 'egyptian-bridge', { far: ironFar, height: 1.9 })) {
      g.mat(gold);
      drawSculpt(g, env, 'egyptian-bridge-gold', { far: goldFar, height: 1.9 });
    } else sphinx(g, { l: L, dress: gold, detail: 'medium', tail: s });
    g.pop();
    ownLight(g, from);
    g.pop();
  }
  return g;
}

export function collision(c) {
  for (const s of [-1, 1]) {
    c.box({ x: s * B.x, z: B.z1 - B.d / 2, w: B.w, d: B.d, y0: 0, y1: B.h });
    c.box({ x: s * B.x, z: B.z1 - B.d / 2 + 0.06, w: 0.95, d: 2.5, y0: B.h, y1: B.h + 1.85 });
    c.box({ x: s * B.x, z: B.z1 - B.d - B.back / 2, w: B.w, d: B.back, y0: 0, y1: B.h2 });
  }
}
