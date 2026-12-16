/**
 * Египетский мост: the four cast-iron sphinxes at the corners of the bridge over the Fontanka. Sculpture of 1826
 * by P. Sokolov from the chain bridge that fell in 1905; the bridge of today is of 1954–1955. Dossier:
 * docs/style/landmarks.md §4.5, docs/style/street.md §8.3.
 *
 * The bridges layer draws the steel span, the railing with Egyptian motifs, the obelisk lamps and the granite
 * pedestals `POST.PED_SPHINX` (3.0 × 1.3 m, 1.25 m high); this model lays the sphinxes on those pedestals and
 * replaces no OSM building.
 *
 * Pedestals: the anchors `ctx.world.bridges.anchors('sphinx')` as `buildBridges` computes them from the bake
 * (tests/south-west-bridges.test.js fails if they move). The bake knows this bridge only as a narrow deck, so its
 * pedestals stand 7 to 20 m off the four OSM sculpture nodes «Сфинкс» at the true corners; the sphinxes follow
 * the pedestals, and the generic statues of the OSM nodes are cleared.
 *
 * Look: black cast iron `#1C1E1F` with gilded head-dresses (the nemes and a low crown) [E−, street.md]. Each lies
 * along the bridge axis; which way the sphinxes look is not verified: they are drawn facing the middle of the
 * bridge, like the griffins and lions of the chain bridges. Length 2.5 m on the 3.0 m pedestal [E].
 *
 * Local frame: origin = the middle of the four pedestals on the roadway level (ground 'road', local y = world
 * y), facing 90: +z = east, +x = north.
 */
import { centreOf, frameOf, studioPedestal } from '../../../world/landmark/ext/south-west/chain-bridge.js';
import { sphinx } from '../../../world/landmark/ext/south-west/beasts.js';

/** The pedestal tops of the bridges layer: planar metres, world y of the top, azimuth of the axis away from the middle. */
export const PEDESTALS = Object.freeze([
  { e: -1019.104, n: -2428.682, y: 1.401, away: 2.18 },
  { e: -1031.951, n: -2497.679, y: 1.401, away: 176.67 },
  { e: -1043.614, n: -2430.664, y: 1.401, away: -4.73 },
  { e: -1045.586, n: -2497.822, y: 1.406, away: -162.01 },
]);
/** Pedestal size of the bridges layer (src/world/embankments/rules.js `PEDESTALS[POST.PED_SPHINX]`). */
const PED = { top: 1.25, along: 3.0, across: 1.3 };
/** Sphinx length, rump to forepaws (`ext/south-west/beasts.js` `sphinx`: top of the crown at 0.645 l), sized to
 * fill the 3 m top of the pedestal. */
const L = 2.8;
/** Planar (e, n) of the OSM `artwork=sculpture` nodes «Сфинкс» (NE, NW, SE, SW). */
const OSM_STATUES = [[-1013.4, -2420.29], [-1056.86, -2440.58], [-1006.74, -2483.09], [-1050.77, -2503.04]];

const C = centreOf(PEDESTALS);

export const meta = {
  id: 'egyptian-bridge',
  name: 'Египетский мост',
  replaces: [],
  at: { e: C.e, n: C.n },
  facing: 90,
  ground: 'road',
  radius: 48,
  height: 3.6,
  clear: [
    ...PEDESTALS.map((p) => ({ x: p.n - C.n, z: p.e - C.e, r: 1.7, props: true })),
    ...OSM_STATUES.map(([e, n]) => ({ x: n - C.n, z: e - C.e, r: 1.5, props: ['artwork'] })),
  ],
  flood: { color: '#FFE4C0', strength: 0.75 },
  studio: { detail: [35.0, 2.1, 16.0, 5, 250, 8] },
};

export function build(k, env) {
  const g = k.geo(env);
  // black cast iron, given dull highlights so that the modelling reads against the light
  const iron = k.mat(k.KIND.bronze, '#3A3C3A'), gold = k.M.gold;
  const granite = k.mat(k.KIND.stone, '#A8938B', { pattern: k.PATTERN.ashlar, param: 40 });
  for (const p of PEDESTALS) {
    const f = frameOf(p, C);
    g.push().at(f.x, f.y, f.z).rotY(f.ry);
    if (env.studio) g.with(() => studioPedestal(g, granite, PED));
    g.mat(iron);
    // the cast-iron lion body and the woman's face; the head-cloth and the crown gilded
    g.push().at(0, 0, 0.04 * L);
    g.flood(1.2);
    sphinx(g, { l: L, dress: gold, tail: Math.sign(f.x * Math.cos((f.ry * Math.PI) / 180) - f.z * Math.sin((f.ry * Math.PI) / 180)) || 1 });
    g.flood(1);
    g.pop();
    g.pop();
  }
  return g;
}

export function collision(c) {
  for (const p of PEDESTALS) {
    const f = frameOf(p, C);
    c.box({ x: f.x, z: f.z, w: 1.0, d: 2.6, deg: f.ry, y0: f.y, y1: f.y + 1.85 });
  }
}
