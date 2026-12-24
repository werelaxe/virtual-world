/**
 * The sculpture of the Admiralty tower (1812): the four heroes who sit on the corners of the lower cube (F. Shchedrin), the high relief of the
 * attic "The founding of the fleet" and the two Glories over the arch (I. Terebenev), and the ring of 28 statues over the upper colonnade (cast
 * anew after S. Pimenov, V. Demut-Malinovsky and others). The tower itself is `admiralty.js`; the nymphs at the gate are `admiralty-nymphs.js`.
 *
 * Sculpted by scripts/monuments/roof/admiralty.js after photographs. Five of the 28 are here: Water, Autumn, Fire, Winter, Isis; turned and
 * mirrored they make the ring. In reality there are fourteen, each cast twice.
 */
import { drawSculpt, sculptFiles } from '../../../world/landmark/sculpt.js';
import { statue } from '../../../world/landmark/ext/isaac-admiralty/index.js';
import pyrrhus from './admiralty/sculpts/tower-pyrrhus.far.js';
import ajax from './admiralty/sculpts/tower-ajax.far.js';
import water from './admiralty/sculpts/tower-water.far.js';
import bacchus from './admiralty/sculpts/tower-bacchus.far.js';
import fire from './admiralty/sculpts/tower-fire.far.js';
import winter from './admiralty/sculpts/tower-winter.far.js';
import isis from './admiralty/sculpts/tower-isis.far.js';
import glory from './admiralty/sculpts/tower-glory.far.js';
import fleet from './admiralty/sculpts/tower-fleet.far.js';
import { CUBE, HEROES, RELIEF, RING } from './admiralty/tower.js';

const FAR = { pyrrhus, ajax, water, bacchus, fire, winter, isis, glory, fleet };

export const meta = {
  id: 'admiralty-sculpture',
  name: 'Башня Адмиралтейства: скульптура',
  replaces: [],
  at: { e: -400.42, n: -171.35 },
  facing: 142.53,
  ground: 'curb',
  radius: 24,
  height: 40,
  nearTo: 170,
  midTo: 560,
  flood: { color: '#FFDDAA', strength: 0.95 },
  studio: { detail: [0, 20, 14, 26, 14, 8] },
};

export const sculpts = (q) => sculptFiles(Object.keys(FAR).map((n) => `tower-${n}`), q, (name) => new URL(`./admiralty/sculpts/${name}.vws`, import.meta.url));

export function build(k, env = {}) {
  const g = k.geo(env);
  const cream = k.mat(k.KIND.porous, '#E9E1CC', { flood: 1.2 }), white = k.mat(k.KIND.porous, '#F0EEE7', { flood: 1.5 }), plaster = k.mat(k.KIND.porous, '#EDE9DE', { flood: 1.2 });
  const put = (name, height, mirrored, stand) => { g.push(); if (mirrored) g.mirrorX(); if (!drawSculpt(g, env, `tower-${name}`, { far: FAR[name], height }) && !g.far && stand) stand(); g.pop(); };
  g.push().at(CUBE.cx, 0, 0);
  // the heroes look out over the corners; the two pairs face each other across the front
  g.mat(cream).ao(1);
  HEROES.forEach(([x, y, z, turn, who, mirrored]) => {
    g.push().at(x, y, z).rotY(turn);
    put(who, 3.8, mirrored, () => statue(g, { h: 3.4, pose: { base: 'sit', armR: [60, 30, 60], armL: [20, 40, 70] }, robe: 'short', helmet: true, holdL: 'shield', cheap: true }));
    g.pop();
  });
  for (const rot of [0, 180]) {
    g.push().rotY(rot);
    g.mat(plaster);
    g.push().at(0, RELIEF.y, RELIEF.z + 0.05);
    put('fleet', 2.5, false);
    g.pop();
    // the Glories fly to one another over the arch: the trumpets meet above the keystone
    for (const s of [1, -1]) { g.push().at(s * 2.85, 13.05, (rot ? CUBE.back : CUBE.front) + 0.16).scale(0.85); put('glory', 3.4, s < 0); g.pop(); }
    g.pop();
  }
  g.mat(white);
  RING.places.forEach(([x, z], i) => {
    g.push().at(x, RING.y, z).rotY((Math.abs(x) > Math.abs(z) || (Math.abs(x) === Math.abs(z) && i % 2) ? Math.sign(x) * 90 : z > 0 ? 0 : 180));
    const [who, mirrored] = RING.order[i % RING.order.length];
    put(who, 2.8, mirrored, () => g.withLod(g.near ? 'mid' : 'far', () => g.figure({ h: 2.6, robe: 'long', cloak: true, pose: 'contrapposto' })));
    g.pop();
  });
  g.pop();
  return g;
}

/** The heroes on their plinths and the 28 statues, for those who fly. */
export function collision(c) {
  for (const [x, y, z, turn] of HEROES) c.box({ x: CUBE.cx + x, z, w: 2.2, d: 2, deg: turn, y0: y, y1: y + 3.6 });
  for (const [x, z] of RING.places) c.box({ x: CUBE.cx + x, z, w: 1, d: 0.9, y0: RING.y, y1: RING.y + 2.7 });
}
