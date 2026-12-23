/**
 * Львы на западной стрелке Елагина острова: two lions of white-painted stone on pink granite pedestals at the ends of the
 * curved parapet from which the city watches the sun go down over the gulf. L. Ilyin laid out the terrace in the 1920s and
 * brought them over from the Stroganov dacha (ru.wikipedia, «Елагин остров»; late 18th century). They are naive cousins of
 * the Medici lions: a flat mane of fine wavy locks, round staring eyes, an open jaw without
 * teeth, ribs cut into the flank.
 *
 * Read off five photographs (Commons, category "West end of Yelagin Island"): the pair is mirrored, the lions stand along the
 * parapet and look at each other over it, the forepaw on the side of the land lies on the ball. Sizes measured on a
 * photograph square to the northern lion, scaled by a man behind the pedestal: lion 2.08 m long and 1.27 m high, its slab
 * 2.13 x 1.07 x 0.18 m, a cap of 2.28 x 1.16 x 0.15 m, the pedestal 2.44 x 1.32 m, all together 1.8 m to the feet of the lion.
 *
 * Real data: the two OSM `artwork` nodes «Лев» at the ends of the mapped `retaining_wall`, 28.7 m apart. The parapet and the
 * steps beside it are the generic ones (barriers and embankment layers); the granite benches that grow out of the side
 * walls are not modelled.
 *
 * Local frame: origin = the middle between the lions; +z = to the water (azimuth 255.3), +x = to the southern lion.
 *
 * The lion is carved offline (scripts/beasts/recipes.js `spit-lion`), its twin is the mirror image.
 */
import { drawSculpt, sculptFiles } from '../../../world/landmark/sculpt.js';
import { ownLight } from '../../../world/landmark/kit/beast/light.js';
import lionFar from './beasts/spit-lion.far.js';

const HALF = 14.37;
/** From the ground up: base course, two courses, cap, the lion's own slab: length, width, height. */
const COURSES = [[2.5, 1.38, 0.24], [2.44, 1.32, 0.62], [2.44, 1.32, 0.61]];
const CAP = [2.28, 1.16, 0.15], SLAB = [2.13, 1.07, 0.18];
const TOP = COURSES.reduce((h, c) => h + c[2], 0) + CAP[2] + SLAB[2];
const LION = 1.3;

export const meta = {
  id: 'yelagin-spit-lions',
  name: 'Львы на стрелке Елагина острова',
  replaces: [],
  at: { e: -4422.44, n: 4566.89 },
  facing: 255.3,
  ground: 'curb',
  radius: 17,
  height: TOP + LION + 0.1,
  nearTo: 75, // carved finer than a pixel further out (landmark/README.md §11)
  midTo: 330,
  clear: [-1, 1].map((s) => ({ x: s * HALF, z: 0, r: 1.8, props: ['artwork'] })),
  flood: { color: '#FFF1DC', strength: 0.6, axes: true },
  studio: { detail: [-HALF, 2.4, 0, 6, 200, 4] },
};

export const sculpts = (q) => sculptFiles('spit-lion', q, (name) => new URL(`./beasts/${name}.vws`, import.meta.url));

export function build(k, env) {
  const g = k.geo(env);
  const granite = k.mat(k.KIND.stone, '#8B7770', { param: 3, flood: 0.22 }), dark = k.mat(k.KIND.stone, '#4A403C', { flood: 0.1 });
  const white = k.mat(k.KIND.marble, '#E4E1D8', { flood: 0.85 });
  const J = 0.01;
  for (const s of [-1, 1]) {
    // looking at each other: +z of the lion along the parapet
    g.push().at(s * HALF, 0, 0).rotY(-90 * s);
    const under = g.nv;
    let y = 0;
    COURSES.forEach(([d, w, h], i) => {
      g.mat(granite);
      // two stones to a course, the joint shifted from course to course
      const cut = [0, -0.02, 0.36][i] * d, a = d / 2 + cut, b = d / 2 - cut;
      const open = y ? 'b' : 'b';
      g.box({ w, d: a - J / 2, h: h - J, y, z: -d / 2 + (a - J / 2) / 2, open });
      g.box({ w, d: b - J / 2, h: h - J, y, z: d / 2 - (b - J / 2) / 2, open });
      y += h;
    });
    if (g.near) g.mat(dark).box({ w: COURSES[1][1] - 0.03, d: COURSES[1][0] - 0.03, h: y - 0.02, open: 'bt' });
    g.mat(granite).box({ w: CAP[1], d: CAP[0], h: CAP[2], y, open: 'b' });
    y += CAP[2];
    ownLight(g, under);
    const from = g.nv;
    g.mat(white);
    // the slab the lion is cut from, its upper edge worn round
    const [d, w, h] = SLAB;
    g.box({ w, d, h: h - 0.04, y, open: 'bt' });
    if (g.far) g.box({ w, d, h: 0.04, y: y + h - 0.04, open: 'b' });
    else {
      const ring = (m, q) => [[-w / 2 + m, y + q, d / 2 - m], [w / 2 - m, y + q, d / 2 - m], [w / 2 - m, y + q, -d / 2 + m], [-w / 2 + m, y + q, -d / 2 + m]];
      const lo = ring(0, h - 0.04), hi = ring(0.05, h);
      for (let i = 0; i < 4; i++) g.face([lo[i], lo[(i + 1) % 4], hi[(i + 1) % 4], hi[i]]);
      g.face(hi);
    }
    g.push().at(0, TOP, -0.06).scale(s, 1, 1);
    if (!drawSculpt(g, env, 'spit-lion', { far: lionFar, height: LION })) g.lion({ h: 0.99, pose: 'stand', ball: -1, turn: -10, bow: 12, open: 18, tail: -1, detail: 'medium' });
    g.pop();
    ownLight(g, from);
    g.pop();
  }
  return g;
}

/** The pedestals and the lions stop the walker. */
export function collision(c) {
  for (const s of [-1, 1]) c.box({ x: s * HALF, z: 0, w: COURSES[0][0], d: COURSES[0][1], y0: 0, y1: TOP + 1.1 });
}
