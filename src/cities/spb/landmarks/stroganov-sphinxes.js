/**
 * Сфинксы Строгановского дворца: two small sphinxes of pink granite on either side of the entrance in the court of the
 * palace. They are of the end of the 18th century, stood at the pier of the Stroganov dacha (A. Voronikhin painted them there
 * in 1797) and came into this court at the beginning of the 20th; the four of the Bezborodko pier were cut after them
 * (ru.wikipedia, «Строгановский дворец»).
 *
 * Read off three photographs (Commons, category "Sphinxes in Stroganov Palace"): they lie on rough blocks of grey limestone a
 * foot high, square to the wall, looking into the court; a pleated head-cloth, two lappets with cross bars, a slab of the
 * same stone. The sphinx is about 1.5 m long, measured against the door.
 *
 * Real data: the two OSM nodes «Сфинкс», mapped 1.2 m apart on the middle of the western wall of the court (7.5 m long). The
 * door itself belongs to the palace model.
 *
 * Local frame: origin = the middle of that wall; +z = into the court (azimuth 104.9).
 *
 * The sphinx is carved offline (scripts/beasts/recipes.js `stroganov-sphinx`).
 */
import { drawSculpt, sculptFiles } from '../../../world/landmark/sculpt.js';
import { ownLight } from '../../../world/landmark/kit/beast/light.js';
import sphinxFar from './beasts/stroganov-sphinx.far.js';

const HALF = 1.95, Z = 1.12;
const BLOCK = { w: 0.8, d: 1.78, h: 0.36 }, SLAB = { w: 0.64, d: 1.6, h: 0.09 };

export const meta = {
  id: 'stroganov-sphinxes',
  name: 'Сфинксы Строгановского дворца',
  replaces: [],
  at: { e: 256.43, n: -362.74 },
  facing: 104.9,
  ground: 'curb',
  radius: 4,
  height: 1.4,
  nearTo: 45, // carved finer than a pixel further out (landmark/README.md §11)
  midTo: 260,
  clear: [{ x: 0, z: 0, r: 1.6, props: ['artwork'] }, ...[-1, 1].map((s) => ({ x: s * HALF, z: Z, r: 1.2, props: true }))],
  flood: { color: '#FFF1DC', strength: 0.5, axes: true },
  studio: { detail: [HALF, 0.8, 1, 3.5, 330, 3] },
};

export const sculpts = (q) => sculptFiles('stroganov-sphinx', q, (name) => new URL(`./beasts/${name}.vws`, import.meta.url));

export function build(k, env) {
  const g = k.geo(env);
  const pink = k.mat(k.KIND.stone, '#A9826F', { param: 3, flood: 0.9 }), lime = k.mat(k.KIND.porous, '#A39A88', { flood: 0.3 });
  for (const s of [-1, 1]) {
    g.push().at(s * HALF, 0, Z);
    // two rough stones, no edge quite straight
    g.mat(lime);
    for (const [z0, z1, dw] of [[-BLOCK.d / 2, 0.16, 0], [0.175, BLOCK.d / 2, 0.03]]) g.box({ w: BLOCK.w + dw, d: z1 - z0, h: BLOCK.h - dw * 0.3, z: (z0 + z1) / 2, open: 'b' });
    const from = g.nv;
    g.mat(pink).box({ w: SLAB.w, d: SLAB.d, h: SLAB.h, y: BLOCK.h, open: 'b' });
    // (twins in a mirror: the tail of either lies round its outer haunch)
    g.push().at(0, BLOCK.h + SLAB.h, 0.02);
    if (s < 0) g.scale(-1, 1, 1);
    if (!drawSculpt(g, env, 'stroganov-sphinx', { far: sphinxFar, height: 0.91 })) g.sphinx({ l: 1.5, style: 'egypt', crown: false, detail: 'medium' });
    g.pop();
    ownLight(g, from);
    g.pop();
  }
  return g;
}

export function collision(c) {
  for (const s of [-1, 1]) c.box({ x: s * HALF, z: Z, w: BLOCK.w, d: BLOCK.d, y0: 0, y1: 1.36 });
}
