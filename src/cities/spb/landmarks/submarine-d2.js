/**
 * Подводная лодка Д-2 «Народоволец» (1931, the first Soviet submarine built after 1917; a museum ashore since 1994), on its
 * concrete cradles at Shkipersky Protok with the low pavilion of the museum along the port side. Style bible:
 * docs/style/life.md §8.5 — a museum submarine: about 76 × 6.5, low, a sail with periscopes.
 *
 * Local frame: the centre of the OSM outline of relation 14595064 (88.8 × 17.4) on the ground; +z = the bow, azimuth 65.5° (which
 * end is the bow is an assumption); the boat lies along x = +4.9, the pavilion along the other side. Grey above, the bottom
 * dark, the gun before the sail: from the class of the ship; the measures of the pavilion are an estimate.
 */
import { flag, ensign, tier, rail } from './ships/ship.js';
import { subHull, submarineBody, sail, tail } from './ships/submarine.js';

const AT = { x: 4.9, z: 7 };
const S = subHull({
  stern: -37.4, bow: 37.4, beam: 6.5, depth: 5.7, axis: 3.75,
  deck: (z) => 7.0 + (z > 14 ? 0.8 * ((z - 14) / 23) ** 1.7 : z < -18 ? -0.6 * ((-18 - z) / 19) ** 1.5 : 0),
  half: (z) => (z > 20 ? 1.55 * (1 - ((z - 20) / 17.4) ** 2.1) : z < -10 ? 1.55 - 1.2 * ((-10 - z) / 27.4) ** 1.3 : 1.55),
});
const D = S.o.deck;

export const meta = {
  id: 'submarine-d2',
  name: 'Подводная лодка Д-2 «Народоволец»',
  replaces: [-14595064],
  at: { e: -4599.03, n: -668.22 },
  facing: 65.5,
  ground: 'curb',
  radius: 50,
  height: 16,
  flood: { color: '#FFF1D8', strength: 0.3 },
  studio: { detail: [30, 6, 30, 4.9, 5, 12] },
};

export function build(k, env) {
  const g = k.geo(env);
  const { KIND, M, PATTERN } = k;
  const iron = (c) => k.mat(KIND.iron, c), flat = (c) => k.mat(KIND.flat, c);
  const Q = {
    hull: iron('#737E84'), deck: flat('#4C5357'), slot: flat('#1A1D1F'), white: flat('#ECEBE6'), rail: iron('#8E969A'), pane: M.glass, ring: iron('#5A6266'), scope: iron('#8A9296'), brass: M.bronze,
    staff: iron('#A3A9AC'), flagW: flat('#F2F2EE'), flagB: flat('#1C3F94'), plank: M.wood('#7C6246'), wall: M.plaster('#D8D2C2'), roof: flat('#5B6266'), beton: M.stone('#9C9A93'), door: flat('#4A3A2E'), paint: iron('#3E2B28'),
  };
  g.push().at(AT.x, 0, AT.z);
  submarineBody(g, Q, S, { foot: 5.2, hatches: [25, -25], rails: [[-33, -5.4], [8.6, 34]] });
  sail(g, Q, { z0: -5, z1: 5.6, w: 1.2, y: D(0) - 0.05, h: 3.6, step: [-1.4, 2.3], scopes: [[1.6, 0, 15.2, 0.12], [0.3, 0, 14.4, 0.11], [-0.8, 0.3, 12.6, 0.1]], text: 'Д-2', textH: 1.0 });
  tail(g, Q, S, true);
  // the keel and the cradles it stands on
  g.mat(Q.paint);
  g.box({ w: 0.7, h: 0.5, d: 52, y: 0.75, z: 0 });
  g.mat(Q.beton);
  const nc = g.seg(7, 4, 3);
  for (let i = 0; i < nc; i++) {
    const z = -27 + (54 * i) / (nc - 1);
    g.box({ w: 5.4, h: 0.6, d: 1.6, z });
    if (!g.far) for (const s of [1, -1]) g.prism({ pts: [[s * 1.0, z - 0.7], [s * 2.6, z - 0.7], [s * 2.6, z + 0.7], [s * 1.0, z + 0.7]], y0: 0.6, y1: 1.9 });
  }
  if (!g.far) {
    // the 100 mm gun on its platform before the sail
    g.mat(Q.hull);
    const y = D(9);
    g.cyl({ r: 1.0, h: 0.2, y, z: 9.2, segments: g.seg(16, 8) });
    g.cyl({ r: 0.28, r2: 0.22, h: 1.0, y: y + 0.2, z: 9.2, segments: 8 });
    g.box({ w: 0.7, h: 0.5, d: 1.3, y: y + 1.1, z: 9.0 });
    g.push().at(0, y + 1.4, 9.4).rotX(84);
    g.cyl({ r: 0.13, r2: 0.09, h: 4.4, segments: g.seg(9, 6) });
    g.pop();
    flag(g, Q, 0, D(-34), -34, 3.2, 1.6, 1.05, ensign(g, Q), -6);
  }
  g.pop();
  // the museum: a long low house with a band of windows, a glazed way into the boat
  const P = { x: -6.1, z0: -44, z1: 31 };
  g.push().at(P.x, 0, 0);
  tier(g, Q, { plan: [[2.6, P.z1], [2.6, P.z0]], y: 0, h: 4.0, wall: Q.wall, roof: Q.roof, edge: Q.white, over: 0.35, win: { w: 2.2, h: 1.3, y: 1.5, step: 3.2, lit: 0.35 } });
  if (!g.far) {
    g.mat(Q.beton);
    g.box({ w: 5.4, h: 0.45, d: P.z1 - P.z0 + 0.2, z: (P.z0 + P.z1) / 2 });
    g.mat(Q.door);
    g.box({ w: 0.12, h: 2.3, d: 1.8, x: -2.62, y: 0.15, z: 6 });
    if (g.near) { g.mat(Q.beton); for (let i = 0; i < 2; i++) g.box({ w: 0.5, h: 0.15 * (2 - i), d: 2.6, x: -2.9 - i * 0.4, z: 6 }); g.mat(Q.white); g.box({ w: 1.3, h: 0.14, d: 2.8, x: -3.2, y: 2.7, z: 6 }); }
  }
  g.pop();
  // the covered way from the house to the hatches in the side of the boat
  if (!g.far) for (const z of [-16, 24]) {
    tier(g, Q, { plan: [[0.0, 0], [0, 0]].map((_, i) => [1.1, z + (i ? -1.2 : 1.2)]), y: 1.6, h: 2.6, wall: Q.wall, roof: Q.roof, edge: Q.white, over: 0.12, win: g.near ? { w: 0.9, h: 1.0, y: 0.95, step: 1.2, lit: 0.35 } : null });
    g.mat(Q.beton);
    for (const x of [-0.8, 0.8]) g.box({ w: 0.3, h: 1.6, d: 2.0, x, z });
    g.mat(Q.wall);
    g.box({ w: 2.8, h: 2.5, d: 2.2, x: -2.2, y: 1.62, z });
    g.box({ w: 1.6, h: 2.5, d: 2.2, x: 1.6, y: 1.62, z });
  }
  if (g.near) {
    // lamps on the wall of the museum and its drainpipes
    for (let z = P.z0 + 5; z < P.z1; z += 9.6) {
      g.mat(Q.rail);
      g.tube({ path: [[P.x - 2.72, 0.3, z], [P.x - 2.72, 3.85, z]], r: 0.06, segments: 6 });
      g.box({ w: 0.3, h: 0.2, d: 0.24, x: P.x - 2.75, y: 3.2, z: z + 4 });
    }
  }
  if (g.near) rail(g, Q.rail, [[9.4, 0, -33], [9.4, 0, 46], [0, 0, 46]], { h: 1.1, step: 2.4 });
  return g;
}

export function collision(c) {
  c.box({ x: AT.x, z: AT.z, w: 6.2, d: 74, y0: 0, y1: 7 });
  c.box({ x: AT.x, z: AT.z + 0.5, w: 2.4, d: 11, y0: 7, y1: 10.5 });
  c.box({ x: -6.1, z: -6.5, w: 5.4, d: 75.2, y0: 0, y1: 4.1 });
  for (const z of [-16, 24]) c.box({ x: -0.4, z, w: 6, d: 2.4, y0: 1.6, y1: 4.3 });
}
