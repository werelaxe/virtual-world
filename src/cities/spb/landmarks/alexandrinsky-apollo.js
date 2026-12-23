/**
 * Квадрига Аполлона on the attic of the Alexandrinsky Theatre (S. Pimenov, 1832, copper sheet made at the Alexandrovsky
 * works), with the two statues in the niches of the front and the Glories of the attic. Dossier: docs/style/landmarks.md §4.3.
 *
 * Four stallions rear before the car, the inner pair almost side by side with their heads to the front, the outer two swung
 * out to the sides; flying manes, breast collars and girths with chased rosettes, open mouths. Apollo stands on a drum with
 * the Muses on it between two garlands, a wreath held out in the right hand, the lyre on the left arm, the mantle clasped at
 * his neck and falling to his feet; the pole ends in a lion's head between the horses. In the niches a youth in a belted
 * tunic (left) and a Muse with a lyre (right), white; on the attic two Glories in relief fly to a wreath with a lyre in it.
 *
 * Sculpted in clay by scripts/chariots/ after photographs, baked by scripts/pack-statue.mjs (landmark/README.md §11). The
 * attic, the niches and the wreath are in `alexandrinsky-theatre.js`, the places in `chariots/layout.js`.
 *
 * Local frame: origin on the pavement on the axis of the front, in its plane; +z = towards Nevsky (13.4°).
 */
import { sculptFiles } from '../../../world/landmark/sculpt.js';
import { ALEX, ALEX_GROUP, ALEX_TEAM, ALEX_CAR, ALEX_FRONT, onMap } from './chariots/layout.js';
import { drawFigures, rings, hang } from './chariots/draw.js';
import inner from './chariots/sculpts/apollo-inner.far.js';
import outer from './chariots/sculpts/apollo-outer.far.js';
import car from './chariots/sculpts/apollo-car.far.js';
import apollo from './chariots/sculpts/apollo-apollo.far.js';
import youth from './chariots/sculpts/apollo-youth.far.js';
import erato from './chariots/sculpts/apollo-erato.far.js';
import glory from './chariots/sculpts/apollo-glory.far.js';

const FAR = { 'apollo-inner': inner, 'apollo-outer': outer, 'apollo-car': car, 'apollo-apollo': apollo, 'apollo-youth': youth, 'apollo-erato': erato, 'apollo-glory': glory };

/** The dark grey-green copper of the photographs, in which every form is seen. */
export const COPPER = '#4A574F';

export const meta = {
  id: 'alexandrinsky-apollo',
  name: 'Квадрига Аполлона',
  replaces: [],
  at: onMap(ALEX, 0, ALEX.front),
  facing: ALEX.facing,
  ground: 'curb',
  radius: 19,
  height: ALEX_GROUP.y + 7,
  nearTo: 90,
  midTo: 420,
  flood: { color: '#FFE6C4', strength: 0.75 },
  studio: { detail: [0, ALEX_GROUP.y + 3, ALEX_GROUP.z - ALEX.front, 13, 14, -8] },
};

export const sculpts = (q) => sculptFiles(Object.keys(FAR), q, (name) => new URL(`./chariots/sculpts/${name}.vws`, import.meta.url));

/** The reins: from the bit along the neck to the ring of the girth (the photographs show none from there to the car). */
function reins(g) {
  for (const q of ALEX_TEAM) {
    const p = rings(q);
    if (!p) return;
    hang(g, p.bitIn, p.in, 0.14, 0.018);
    hang(g, p.bitOut, p.out, 0.14, 0.018);
  }
}

export function build(k, env) {
  const g = k.geo(env);
  g.mat(k.mat(k.KIND.patina, COPPER)).flood(1.3).ao(1);
  g.push().at(0, ALEX_GROUP.y, ALEX_GROUP.z - ALEX.front);
  drawFigures(g, env, [...ALEX_TEAM, ...ALEX_CAR], FAR);
  if (g.near) reins(g);
  g.pop();
  // the plaster figures of the front: white statues, a relief half sunk in the attic
  g.mat(k.mat(k.KIND.stone, '#F1EEE6')).flood(1).ao(1);
  g.push().at(0, 0, -ALEX.front);
  drawFigures(g, env, ALEX_FRONT, FAR);
  g.pop();
  return g;
}

/** A flier meets the horses and Apollo. */
export function collision(c) {
  const y = ALEX_GROUP.y, z = ALEX_GROUP.z - ALEX.front;
  c.box({ x: 0, z: z + 0.1, w: 9.2, d: 3.6, y0: y, y1: y + 4.6 });
  c.box({ x: 0, z: z - 2.4, w: 3.6, d: 2.6, y0: y, y1: y + 6.9 });
}
