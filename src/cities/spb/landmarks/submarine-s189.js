/**
 * Подводная лодка С-189 (project 613, 1954; a museum since 2010), at the Lieutenant Schmidt Embankment near the 16th–17th
 * lines. Style bible: docs/style/life.md §8.5 — 76 × 6.3, black, low, a sail 5 m high.
 *
 * Local frame: origin on the waterline amidships (ground = the water level, world y −2.6); +z = the bow, azimuth 47.5° (the
 * outline is the same at both ends: the bow is put upstream, an assumption); +x = port, towards the granite; the floating
 * pier of the baked data lies along the other side, 3 m from the hull.
 */
import { flag, ensign, gangway, line, tier } from './ships/ship.js';
import { subHull, submarineBody, sail, tail } from './ships/submarine.js';

const S = subHull({
  stern: -38, bow: 38, beam: 6.3, depth: 5.2, axis: -1.55,
  deck: (z) => (z > 12 ? 1.75 + 1.05 * ((z - 12) / 26) ** 1.6 : z < -16 ? 1.75 - 0.75 * ((-16 - z) / 22) ** 1.5 : 1.75),
  half: (z) => (z > 20 ? 1.5 * (1 - ((z - 20) / 18) ** 2.1) : z < -10 ? 1.5 - 1.2 * ((-10 - z) / 28) ** 1.3 : 1.5),
});
const D = S.o.deck, GANG = [17.5, -17];
const PIER_X = -4.2, PIER_Y = 2.78; // the pier of the baked data is land at the height of the quay

export const meta = {
  id: 'submarine-s189',
  name: 'Подводная лодка С-189',
  replaces: [133084707],
  at: { e: -2244.28, n: -761.25 },
  facing: 47.5,
  ground: -2.6,
  radius: 42,
  height: 11,
  flood: { color: '#FFF1D8', strength: 0.3 },
  studio: { detail: [-16, 5, 20, 0, 3, 4] },
};

export function build(k, env) {
  const g = k.geo(env);
  const { KIND, M } = k;
  const iron = (c) => k.mat(KIND.iron, c), flat = (c) => k.mat(KIND.flat, c);
  const Q = {
    hull: iron('#1C1E21'), deck: flat('#2A2C2F'), slot: flat('#08090A'), white: flat('#ECEBE6'), rail: iron('#6E7276'), pane: M.glass, ring: iron('#4A4D50'), scope: iron('#5C6064'), brass: M.bronze,
    staff: iron('#8C8F92'), flagW: flat('#F2F2EE'), flagB: flat('#1C3F94'), plank: M.wood('#7C6246'), rope: flat('#B9A988'), hut: iron('#9AA3AA'), hutTop: flat('#4A5054'),
  };
  submarineBody(g, Q, S, { hatches: [26, -27], rails: [[-34, GANG[1] - 1.2], [GANG[1] + 1.2, -4.6], [7.4, GANG[0] - 1.2], [GANG[0] + 1.2, 35]] });
  sail(g, Q, { z0: -4.2, z1: 7, w: 1.15, y: D(0) - 0.05, h: 4.6, step: [-0.8, 3.1], scopes: [[2.4, 0, 9.3, 0.11], [1.2, 0, 8.7, 0.1], [0, 0.3, 7.9, 0.14], [-0.4, -0.35, 7.4, 0.09]], text: 'С-189', textH: 1.15 });
  tail(g, Q, S, false);
  // the huts over the two ladders by which the visitors go down
  for (const z of GANG) tier(g, Q, { plan: [[0.85, z + 1.3], [0.85, z - 1.3]], y: D(z), h: 2.05, wall: Q.hut, roof: Q.hutTop, over: 0.08, win: { w: 0.5, h: 0.6, y: 1.05, step: 1.3, sides: 's' } });
  if (!g.far) {
    for (const z of GANG) gangway(g, Q, PIER_X, PIER_Y, -1.0, D(z) + 0.05, z, 1.1);
    flag(g, Q, 0, D(-35), -35.2, 3.4, 1.8, 1.2, ensign(g, Q), -6);
    flag(g, Q, 0, D(36), 36.4, 2.6, 1.2, 0.8, ensign(g, Q));
  }
  if (g.near) {
    g.mat(Q.rail);
    // the net wires from the sail to both ends
    for (const p of [[[0, 6.2, 6.4], [0, D(35) + 0.3, 35]], [[0, 4.9, -3.6], [0, D(-33) + 0.3, -33]]]) g.tube({ path: p, r: 0.025, segments: 3 });
    for (const [z, to] of [[30, 38], [24, 18], [-22, -16], [-29, -37]]) line(g, Q, [-S.o.half(z) + 0.2, D(z) + 0.3, z], [PIER_X - 0.6, PIER_Y + 0.35, to], 0.35, 0.045);
  }
  return g;
}

export function collision(c) {
  const ring = [], n = 24, w = (z) => Math.max(S.wide(z, 0.2), S.o.half(z)) + 0.15;
  for (let i = 0; i <= n; i++) ring.push([w(-37.5 + (75 * i) / n), -37.5 + (75 * i) / n]);
  for (let i = n; i >= 0; i--) ring.push([-w(-37.5 + (75 * i) / n), -37.5 + (75 * i) / n]);
  c.ring(ring, -3, 1.3);
  const deck = [];
  for (let i = 0; i <= n; i++) deck.push([S.o.half(-36 + (72 * i) / n), -36 + (72 * i) / n]);
  for (let i = n; i >= 0; i--) deck.push([-S.o.half(-36 + (72 * i) / n), -36 + (72 * i) / n]);
  c.floor(deck, D(0));
  c.box({ x: 0, z: 1.4, w: 2.2, d: 11, y0: D(0), y1: D(0) + 4.6 });
  for (const z of GANG) {
    c.box({ x: 0, z, w: 1.7, d: 2.6, y0: D(z), y1: D(z) + 2.05 });
    c.ramp([PIER_X, PIER_Y, z - 0.55], [-1.0, D(z), z - 0.55], [-1.0, D(z), z + 0.55], [PIER_X, PIER_Y, z + 0.55]);
  }
}
