/**
 * Львы Михайловского дворца: the pair on the cheek walls of the front stair of the palace, now the Russian Museum (Carlo
 * Rossi; the lions cast in 1824). The palace, its stair and the granite of the cheek walls are `russian-museum.js`; the lions
 * are carved so finely that they are worth drawing near to the visitor only, so they are a model with distances of its own.
 *
 * Read off photographs on Commons (category "Medici lions at the Mikhailovsky Palace"): cast iron painted white with the
 * foundry's mark on the plinth, «Издѣліе С. Петербургск. К. завода 1824 года». They stand along the front, not across it,
 * facing each other over the stair, the forepaw nearer the square on a ball. They are two models, not a mirrored pair: the
 * western one parts its lips and looks along the stair, the eastern one grins and has turned its head to the square. The same
 * two models were cast for Yelagin Palace in 1822 (yelagin-lions.js).
 *
 * Under the plinth a white pedestal between two scrolled consoles on a common slab. Sizes measured on a front view against the
 * lion, 1.37 m to the top of the mane: slab 6.0 x 0.29 m, pedestal 3.06 x 0.6 m, consoles 1.34 x 0.47 m, plinth 2.5 x 0.24 m.
 *
 * Local frame: that of the palace moved to the middle between the lions (`STAIR_LIONS`), +z = towards Arts Square, +x = east.
 *
 * The lions are carved offline (scripts/beasts/lions/medici.js; scripts/beasts/lions/bake.mjs casts them).
 */
import { drawSculpt, sculptFiles } from '../../../world/landmark/sculpt.js';
import { ownLight } from '../../../world/landmark/kit/beast/light.js';
import { castPlinth, scrollConsole } from './beasts/plinths.js';
import { STAIR_LIONS } from './russian-museum.js';
import westFar from './beasts/mikhailovsky-west.far.js';
import eastFar from './beasts/mikhailovsky-east.far.js';

/** Half the distance between the lions; slab `w` x `d` x `h`, pedestal `pw` x `ph`, the lion's height at the withers. */
const HALF = 11.35;
const BASE = { w: 6.0, d: 1.45, h: 0.29, pw: 3.06, ph: 0.6, u: 1.12 };
const MARK = ['ИЗДѢЛІЕ', 'С. ПЕТЕРБУРГСК. К. ЗАВОДА 1824 ГОДА'];

export const meta = {
  id: 'mikhailovsky-lions',
  name: 'Львы Михайловского дворца',
  replaces: [],
  at: { e: 916.23, n: -61.89 }, // STAIR_LIONS in the frame of russian-museum.js
  facing: 193,
  ground: 'curb',
  radius: 15,
  height: 4,
  nearTo: 60,
  midTo: 330,
  flood: { color: '#FFE6C4', strength: 1.05, axes: true },
  studio: { detail: [-HALF, 2.9, 0, 6, 200, 6] },
};

export const sculpts = (q) => sculptFiles(['mikhailovsky-west', 'mikhailovsky-east'], q, (name) => new URL(`./beasts/${name}.vws`, import.meta.url));

export function build(k, env) {
  const g = k.geo(env), B = BASE;
  const white = k.mat(k.KIND.marble, '#EDEBE4', { flood: 0.72 }), ink = k.mat(k.KIND.marble, '#B9B5AC', { flood: 0.72 });
  for (const s of [-1, 1]) {
    // facing the stair: +z of the lion along the front
    g.push().at(s * HALF, STAIR_LIONS.y, 0).rotY(-90 * s);
    const from = g.nv;
    g.mat(white);
    g.box({ w: B.d, d: B.w, h: B.h, open: 'b' });
    g.box({ w: B.d, d: B.pw, h: B.ph, y: B.h, open: 'b' });
    for (const q of [-1, 1]) {
      // the console runs along +x of its own frame, away from the pedestal
      g.push().at(0, B.h, (q * B.pw) / 2).rotY(-90 * q).scale(1.12, 0.94, 1);
      scrollConsole(g, { depth: B.d - 0.04, mat: white });
      g.pop();
    }
    g.push().at(0, B.h + B.ph, 0);
    const top = castPlinth(g, { u: B.u, mat: white, ink, mark: MARK });
    g.mat(white).at(0, top, 0);
    const carved = s < 0 ? drawSculpt(g, env, 'mikhailovsky-west', { far: westFar, height: 1.4 }) : drawSculpt(g, env, 'mikhailovsky-east', { far: eastFar, height: 1.4 });
    if (!carved) g.lion({ h: B.u, pose: 'stand', ball: s, turn: s > 0 ? 48 : -12, bow: 16, open: s > 0 ? 13 : 4, tail: s, detail: 'medium' });
    g.pop();
    ownLight(g, from);
    g.pop();
  }
  return g;
}

export function collision(c) {
  const y = STAIR_LIONS.y;
  for (const s of [-1, 1]) {
    c.box({ x: s * HALF, z: 0, w: BASE.w, d: BASE.d, y0: y, y1: y + BASE.h });
    c.box({ x: s * HALF, z: 0, w: BASE.pw, d: 1.3, y0: y + BASE.h, y1: y + BASE.h + BASE.ph + 1.4 });
  }
}
