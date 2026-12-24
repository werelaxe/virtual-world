/**
 * The Fountain House (Фонтанный дом, the Sheremetev Palace), Fontanka 34: S. Chevakinsky and F. Argunov, 1750-1755; the
 * cast-iron fence with the gate by I. Corsini, 1838. The museum of music today, Anna Akhmatova's museum in the garden wing.
 *
 * A yellow Baroque front of nineteen axes far back behind a court: three parts step forward, the side ones under triangular
 * pediments, the middle one under an attic storey ("mezzanine") with a round pediment where two lions hold the arms of the
 * counts Sheremetev; a balcony on brackets over a glazed wooden porch. Two wings stand back on both sides, each with a round pediment
 * of its own; low ranges close the court, a lodge with a round end and the fence stand on the embankment.
 *
 * Files: `sheremetev-palace/plan.js` (outline, axes, heights, colours), `fronts.js` (walls, windows, order, balcony, porch), `crown.js`
 * (roofs, attic, pediments), `fence.js` (fence and gate), `service.js` (lodge, portal, garden wing, café), `ornament.js` (stucco).
 */
import { fronts } from './sheremetev-palace/fronts.js';
import { crown } from './sheremetev-palace/crown.js';
import { fence } from './sheremetev-palace/fence.js';
import { service } from './sheremetev-palace/service.js';
import { materials, BODIES, WING, LINK, LODGE, RANGE, CAFE, FENCE, GATE, RING, Y } from './sheremetev-palace/plan.js';

/** The mapped points of the fence that the model draws itself. */
const MAPPED = [[-48.01, 49.99], [-28.8, 44.47], [-6.99, 38.19], [-2.33, 35.22], [0.03, 34.64], [2.71, 34.01], [7.24, 34.09], [48.74, 23.25]];

export const meta = {
  id: 'sheremetev-palace',
  name: 'Фонтанный дом (Шереметевский дворец)',
  replaces: [-3801091, -16079432],
  at: { e: 1645.385, n: -281.925 },
  facing: 274.12,
  ground: 'curb',
  radius: 125,
  height: 21.4,
  midTo: 700,
  clear: [
    ...MAPPED.map(([x, z]) => ({ x, z, r: 2.4, props: ['gate'], barriers: true })),
    { x: -55.6, z: 1.8, r: 2.5, props: ['gate'], barriers: true },
  ],
  flood: { color: '#FFE2B4', strength: 0.75 },
  glass: { use: 'palace', look: [95, 60, 70, 60] },
  studio: { detail: [0, 13.4, 0, 20, 0, 4] },
};

export function build(k, env) {
  const g = k.geo(env), M = materials(k);
  fronts(g, k, M);
  crown(g, k, M);
  service(g, k, M);
  fence(g, k, M);
  return g;
}

export function collision(c) {
  for (const b of Object.values(BODIES)) {
    c.ring(b.ring, -0.4, Y.eave);
    c.floor(b.ring, Y.eave + 1.6);
  }
  c.box({ x: 0, z: -3, w: 13.2, d: 6.4, y0: Y.eave, y1: Y.atticTop });
  c.box({ x: 0, z: 0.8, w: 7.4, d: 1.5, y0: -0.4, y1: 5 });
  c.box({ x: 0, z: 0.95, w: 12.8, d: 1.55, y0: 5.02, y1: 5.36 });
  c.ring(WING.ring, -0.4, WING.eave);
  c.floor(WING.ring, WING.eave);
  c.ring(LINK.ring, -0.4, LINK.eave);
  c.floor(LINK.ring, LINK.eave);
  const lodge = [LODGE.a, ...LODGE.round, [53.17, 10.4], LODGE.back];
  c.ring(lodge, -0.4, LODGE.eave);
  c.floor(lodge, LODGE.eave);
  c.ring(CAFE.ring, -0.4, CAFE.h);
  c.floor(CAFE.ring, CAFE.h);
  // the northern range, open at the passage
  const { z, w } = RANGE.gate, z0 = z - w / 2, z1 = z + w / 2, E = RANGE.eave;
  const upper = [[-55.5, z1], [-55.46, 7.81], [-65, 7.75], [-64.76, 31.41], [-48.8, 31.46], [-48.4, z1]];
  const lower = [[-48.36, z0], ...RING.slice(2, 4), [-44.6, -33.6], ...RING.slice(36, 49), [-55.65, -0.76], [-55.6, z0]];
  for (const r of [upper, lower]) {
    c.ring(r, -0.4, E);
    c.floor(r, E);
  }
  c.box({ x: -52, z, w: 7.3, d: w, y0: 4.45, y1: 6 });
  // the fence and the gate: the right leaf stands open
  for (const path of [FENCE.north, FENCE.south]) for (let i = 0; i + 1 < path.length; i++) {
    const [a, b] = [path[i], path[i + 1]], dx = b[0] - a[0], dz = b[1] - a[1];
    c.box({ x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2, w: Math.hypot(dx, dz), d: 0.5, deg: (-Math.atan2(dz, dx) * 180) / Math.PI, y0: -0.4, y1: 3.6 });
  }
  const px = GATE.half + GATE.pier / 2;
  for (const s of [-1, 1]) c.box({ x: s * px, z: GATE.z, w: 1.1, d: 1.1, y0: -0.4, y1: 4.4 });
  c.box({ x: -GATE.half / 2, z: GATE.z, w: GATE.half, d: 0.14, y0: 0, y1: 3.4 });
}
