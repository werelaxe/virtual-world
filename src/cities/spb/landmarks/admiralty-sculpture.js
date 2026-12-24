/**
 * The sculpture of the Admiralty tower (1812): the four heroes who sit on the corners of the attic (F. Shchedrin), the high relief that fills the
 * front of the attic, "The founding of the fleet", and the two Glories who lower crossed banners over the arch (I. Terebenev), and the ring of 28
 * statues over the upper colonnade (cast anew after S. Pimenov, V. Demut-Malinovsky and others). The tower itself is `admiralty.js`; the nymphs at
 * the gate are `admiralty-nymphs.js`; the places are in `admiralty/tower.js` and `admiralty/gate.js`.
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
import { ATTIC, CUBE, HEROES, RING } from './admiralty/tower.js';
import { GATE } from './admiralty/gate.js';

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

const urlOf = (name) => new URL(`./admiralty/sculpts/${name}.vws`, import.meta.url);
/** Over the yard behind the tower the relief and the Glories are drawn from their mid level even when the front has the near one. */
const BEHIND = ['fleet', 'glory'];
export const sculpts = (q) => [
  ...sculptFiles(Object.keys(FAR).map((n) => `tower-${n}`), q, urlOf),
  ...(q.lod === 'near' ? BEHIND.map((n) => ({ key: `tower-${n}.mid`, name: `tower-${n}-behind`, level: 'mid', url: urlOf(`tower-${n}.mid`) })) : []),
];

export function build(k, env = {}) {
  const g = k.geo(env);
  const cream = k.mat(k.KIND.porous, '#E9E1CC', { flood: 1.2 }), white = k.mat(k.KIND.porous, '#F0EEE7', { flood: 1.5 }), plaster = k.mat(k.KIND.porous, '#EDE9DE', { flood: 1.2 });
  const put = (name, height, mirrored, stand, behind) => { g.push(); if (mirrored) g.mirrorX(); if (!drawSculpt(g, env, `tower-${name}${behind && g.near ? '-behind' : ''}`, { far: FAR[name], height }) && !g.far && stand) stand(); g.pop(); };
  g.push().at(CUBE.cx, 0, 0);
  // the heroes look out over the corners; the two pairs face each other across the front
  g.mat(cream).ao(1);
  HEROES.forEach(([x, y, z, turn, who, mirrored]) => {
    g.push().at(x, y, z).rotY(turn);
    put(who, 3.6, mirrored, () => statue(g, { h: 3.4, pose: { base: 'sit', armR: [60, 30, 60], armL: [20, 40, 70] }, robe: 'short', helmet: true, holdL: 'shield', cheap: true }));
    g.pop();
  });
  for (const rot of [0, 180]) g.withLod(rot && g.mid ? 'far' : g.lod, () => {
    g.push().rotY(rot);
    // the relief in its frame on the attic, before and behind; the banners of the Glories cross over the keystone
    g.mat(plaster);
    g.push().at(0, ATTIC.panel.y, (rot ? ATTIC.d - ATTIC.z : ATTIC.z) + 0.04);
    put('fleet', ATTIC.panel.h, false, null, !!rot);
    g.pop();
    g.push().at(0, GATE.glories.y, (rot ? CUBE.back : CUBE.front) + 0.05);
    put('glory', 3.1, false, null, !!rot);
    g.pop();
    g.pop();
  });
  g.mat(white);
  RING.places.forEach(([x, z], i) => {
    g.push().at(x, RING.y, z).rotY((Math.abs(x) > Math.abs(z) || (Math.abs(x) === Math.abs(z) && i % 2) ? Math.sign(x) * 90 : z > 0 ? 0 : 180));
    const [who, mirrored] = RING.order[i % RING.order.length];
    g.scale(RING.scale);
    put(who, 2.8, mirrored, () => g.withLod(g.near ? 'mid' : 'far', () => g.figure({ h: 2.6, robe: 'long', cloak: true, pose: 'contrapposto' })));
    g.pop();
  });
  g.pop();
  return g;
}

/** The heroes on their plinths and the 28 statues, for those who fly. */
export function collision(c) {
  for (const [x, y, z, turn] of HEROES) c.box({ x: CUBE.cx + x, z, w: 2.2, d: 2, deg: turn, y0: y, y1: y + 3.4 });
  for (const [x, z] of RING.places) c.box({ x: CUBE.cx + x, z, w: 1, d: 0.9, y0: RING.y, y1: RING.y + 2.4 });
}
