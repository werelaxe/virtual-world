/**
 * Гостиница «Астория» (Fyodor Lidval, 1911–1912), Bolshaya Morskaya 39 on St Isaac's Square. Dossier: docs/style/landmarks.md
 * §4.4 (row `hotel-astoria`).
 *
 * Six storeys and a mansard on the baked outline (61 m to the square, 56 m to Bolshaya Morskaya, a cut corner of 13 m with a
 * bowed terrace before it): a ground floor of great arches and a low first floor in warm grey-brown granite, reddish-brown
 * plaster above with fluted pilasters, false balconies, festoons with little heads and round reliefs, an iron cresting on the
 * great cornice, an attic storey behind baskets of flowers, a balustrade, dormers on every axis and the white letters on the roof.
 * Red awnings over the arches to the square, the ribbed canopy and two lanterns at the entrance.
 *
 * Heights, axes and the kind of every bay were measured on photographs with solved cameras (`hotel-astoria/plan.js`). Read off
 * less surely: the middle of the front to Bolshaya Morskaya, the court and the back range [E].
 */
import { AT, FACING, N, W, E, S, BACK, COURT, Y, materials } from './hotel-astoria/plan.js';
import { streetFronts, cornices } from './hotel-astoria/fronts.js';
import { cornerFace, terrace, bowPath } from './hotel-astoria/corner.js';
import { roof } from './hotel-astoria/roof.js';

export const meta = {
  id: 'hotel-astoria',
  name: 'Гостиница «Астория»',
  replaces: [-3107676],
  at: AT,
  facing: FACING,
  ground: 'curb',
  radius: 52,
  height: 31,
  midTo: 560, // among houses of its height: hidden from Palace Square, a silhouette from here on
  flood: { color: '#FFDDB0', strength: 0.75 },
  glass: { use: 'room', look: [70, 30, 14, 4] },
  lamps: [2.18, 6.38].map((x) => ({ x, y: 6.4, z: 23.55, I: 45, R: 13 })),
  studio: { detail: [6, 6, 40, 6, 5, 20] },
};

export function build(k, env) {
  const g = k.geo(env);
  const M = { ...materials(k), lamp: k.M.lamp };
  streetFronts(g, k, M);
  cornerFace(g, k, M);
  cornices(g, M);
  terrace(g, k, M);
  roof(g, k, M);
  footing(g, M);
  return g;
}

/** The granite goes on below the pavement, so that no crack opens where the ground is lower. */
function footing(g, M) {
  g.mat(M.smooth);
  onRunPoints(bowPath(), (bow) => {
    const ring = [N, W, ...bow.slice(1, -1), E, ...BACK];
    for (let i = 0; i + 1 < ring.length; i++) {
      const [a, b] = [ring[i], ring[i + 1]];
      g.quad([a[0], -0.4, a[1]], [b[0], -0.4, b[1]], [b[0], 0.02, b[1]], [a[0], 0.02, a[1]]);
    }
  });
}

export function collision(c) {
  const ring = [N, W, E, S, ...BACK.slice(1, 6)];
  c.ring(ring, 0, 23.8);
  c.ring(COURT.slice().reverse(), 0, 25.4, { inside: true });
  c.floor(ring, 26.8, [COURT]);
  onRunPoints(bowPath(), (pts) => {
    for (let i = 0; i + 1 < pts.length; i++) c.wall(pts[i], pts[i + 1], 0, 6.0);
    c.floor([...pts], Y.terrace + 0.05);
  });
}

/** The bow of the terrace carried from the frame of the corner face into that of the model. */
function onRunPoints(path, fn) {
  const l = Math.hypot(E[0] - W[0], E[1] - W[1]), ux = (E[0] - W[0]) / l, uz = (E[1] - W[1]) / l;
  fn(path.map(([x, z]) => [W[0] + ux * x - uz * z, W[1] + uz * x + ux * z]));
}
