/**
 * The mansion of Matilda Kshesinskaya, Kuibysheva 2-4 at Kronverksky prospekt 1: A. von Gauguin (Gogen), 1904-1906; the Museum of
 * Political History of Russia today, joined in the 1950s with the former mansion of V. Brant by a hall between them.
 *
 * Northern Art Nouveau: volumes of unequal height round a court: a two-storey house with a front of light glazed brick on rough red and smooth
 * grey granite, iron beams over the windows, a frieze of iron garlands under an eave that reaches far out, a balcony, a corner turret with
 * a dome behind brick merlons; to the right the low block with the glazed bay of the winter garden; to the left a granite wicket and the iron fence.
 *
 * Files: `kshesinskaya-mansion/plan.js` (outline, axes, heights, colours), `parts.js` (sashes, lintels, swags, eaves), `street.js` (the house, the turret,
 * the fence), `garden.js` (the winter garden), `museum.js` (court range, hall of 1957, Brant mansion with the gate tower).
 */
import { street } from './kshesinskaya-mansion/street.js';
import { garden } from './kshesinskaya-mansion/garden.js';
import { museum } from './kshesinskaya-mansion/museum.js';
import { materials, RING, OCT, Y, FENCE, LOW, YARD, HALL, REAR, BRANT, TOWER, len } from './kshesinskaya-mansion/plan.js';

export const meta = {
  id: 'kshesinskaya-mansion',
  name: 'Особняк Кшесинской',
  replaces: [43679385],
  at: { e: 481.38, n: 1712.51 },
  facing: 244.29,
  ground: 'curb',
  radius: 105,
  height: 19,
  midTo: 700,
  // the mapped fence beside the front: the model draws it with the granite wicket and the gate
  clear: [[-17.18, 0.41], [-15.74, 0.38], [-8.99, 0.22], [-2.08, 0.05], [0, 0]].map(([x, z]) => ({ x, z, r: 1.6, props: ['gate'], barriers: true })),
  flood: { color: '#FFE0B0', strength: 0.6 },
  glass: { use: 'museum', look: [60, 30, 25, 25] },
  studio: { detail: [9, 6, 0, 17, 10, 4] },
};

export function build(k, env) {
  const g = k.geo(env), M = materials(k);
  street(g, k, M);
  garden(g, k, M);
  museum(g, k, M);
  return g;
}

export function collision(c) {
  const solid = (ring, top) => {
    c.ring(ring, -0.4, top);
    c.floor(ring, top);
  };
  solid([[0, 0], ...OCT.slice(1, 5), ...RING.slice(13, 16), ...RING.slice(51)], Y.eave);
  solid(OCT, Y.tTop);
  solid([LOW.a, LOW.step, LOW.pav, LOW.c, LOW.d, LOW.e, LOW.f, LOW.h], LOW.eave + 0.4);
  const B = LOW.bay;
  c.box({ x: B.x, z: LOW.pav[1] + B.d / 2, w: 2 * (B.flat + B.rx) - 1, d: B.d, y0: -0.4, y1: B.spring + 1 });
  solid(YARD.ring, YARD.eave);
  solid(HALL.ring, HALL.top);
  solid(REAR.ring, REAR.eave);
  solid(BRANT.ring, BRANT.eave);
  // the steps of the hall, climbed from the garden
  const [a, b] = HALL.ring, L = len(a, b), u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n = [-u[1], u[0]], deg = (-Math.atan2(u[1], u[0]) * 180) / Math.PI;
  const at = (x, z) => ({ x: a[0] + u[0] * x + n[0] * z, z: a[1] + u[1] * x + n[1] * z });
  for (let i = 0; i < 13; i++) {
    const d = 1.4 + ((13 - i) * 3.8) / 13;
    c.box({ ...at(10.28, d / 2), w: 10.7, d, deg, y0: -0.4, y1: (2 * (i + 1)) / 13, top: true });
  }
  // the tower: two piers and what is above the passage
  const [p, q, r, s, t] = TOWER.ring, A = TOWER.arch, Lt = len(p, q), F = (x) => [p[0] + ((q[0] - p[0]) * x) / Lt, p[1] + ((q[1] - p[1]) * x) / Lt];
  const Lb = len(r, s), Q = (x) => [r[0] + ((s[0] - r[0]) * x) / Lb, r[1] + ((s[1] - r[1]) * x) / Lb];
  c.ring([p, F(A.x - A.w / 2), Q(Lb - 0.35), s, t], -0.4, TOWER.top);
  c.ring([F(A.x + A.w / 2), q, r, Q(0.35)], -0.4, TOWER.top);
  c.ring([p, q, r, s, t], A.spring + 0.8, TOWER.top);
  c.floor([p, q, r, s, t], TOWER.top);
  // the fence, the gate, the wicket (its iron door stands shut)
  for (const [x, w] of FENCE.posts) c.box({ x, z: -w / 2, w, d: w, y0: -0.4, y1: FENCE.post });
  for (const [x0, x1] of [...FENCE.panels, FENCE.gate]) c.box({ x: (x0 + x1) / 2, z: -0.4, w: x1 - x0, d: 0.4, y0: -0.4, y1: FENCE.top });
  c.box({ x: -1.375, z: -0.35, w: 2.75, d: 0.8, y0: -0.4, y1: 3.7 });
}
