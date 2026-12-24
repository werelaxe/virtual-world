/**
 * Мариинский дворец (Andrei Stackenschneider, 1839–1844) on the south side of St Isaac's Square, now the Legislative
 * Assembly. Row `mariinsky-palace` of docs/style/landmarks.md §4.4 holds the measurements and where they come from.
 *
 * The front: a rusticated ground floor on a granite plinth; over it a Corinthian order through two rows of windows on
 * pedestals; a centre of five bays with fluted three-quarter columns and a heavy attic (scroll brackets, carved panels,
 * the painted arms of the city, two flags); seven bays of recessed wall with fluted pilasters on each side; two
 * pavilions of three arched bays under a pediment with a gilded medallion. Before the centre a pale porch of five
 * arches with six urns on its balcony, steps between granite blocks with cast-iron lanterns, carriage ramps on both
 * sides. The same order runs along Antonenko lane (23 bays) and Voznesensky avenue (5 bays and a bent end). Green iron
 * roofs, a glass pyramid over the hall behind the attic.
 *
 * Parts: `mariinsky-palace/plan.js` (outline, heights, colours), `front.js`, `doors.js`, `porch.js`, `attic.js`, `roof.js`,
 * `evening.js` (the floodlight).
 */
import { STREET, REAR, Y, materials } from './mariinsky-palace/plan.js';
import { streets, rear } from './mariinsky-palace/front.js';
import { details } from './mariinsky-palace/doors.js';
import { porch, porchCollision, porchShade, BLOCK, LANTERN } from './mariinsky-palace/porch.js';
import { attic, ATTIC_HALF, ATTIC_DEPTH } from './mariinsky-palace/attic.js';
import { roofs, HALL } from './mariinsky-palace/roof.js';
import { evening } from './mariinsky-palace/evening.js';

export const meta = {
  id: 'mariinsky-palace',
  name: 'Мариинский дворец',
  replaces: [-2001070],
  at: { e: -358.01, n: -885.47 },
  facing: 335.44,
  ground: 'curb',
  radius: 134,
  height: 38,
  flood: { color: '#FFEFD8', strength: 1 },
  lamps: [-1, 1].map((s) => ({ x: s * LANTERN.x, y: BLOCK.top + LANTERN.h - 0.85, z: LANTERN.z, I: 45, R: 13 })),
  studio: { detail: [0, 14, 0, 44, 18, 6] },
};

export function build(k, env) {
  const g = k.geo(env);
  const M = materials(k);
  const o = env.outline();
  streets(g, k, M);
  rear(g, k, M, o ? o.holes : []);
  details(g, k, M);
  porch(g, k, M);
  attic(g, k, M);
  roofs(g, k, M);
  evening(g, M);
  porchShade(g);
  return g;
}

export function collision(c, env) {
  const ring = [...STREET.slice(0, -1), ...REAR.slice(0, -1)];
  c.ring(ring, -0.4, Y.rail);
  const o = env.outline(), holes = o ? o.holes : [];
  for (const h of holes) c.ring(h, -0.4, Y.gutter, { inside: true });
  c.floor(ring, Y.gutter + 0.1, holes);
  c.box({ x: 0, z: -ATTIC_DEPTH / 2, w: 2 * ATTIC_HALF, d: ATTIC_DEPTH, y0: Y.gutter, y1: Y.attic });
  const H = HALL, G = H.glass;
  c.box({ x: (H.x0 + H.x1) / 2, z: (H.z0 + H.z1) / 2, w: H.x1 - H.x0, d: H.z1 - H.z0, y0: Y.gutter, y1: H.top });
  c.box({ x: (G.x0 + G.x1) / 2, z: (G.z0 + G.z1) / 2, w: (G.x1 - G.x0) * 0.6, d: (G.z1 - G.z0) * 0.6, y0: H.top, y1: G.ty - 3 });
  porchCollision(c);
}
