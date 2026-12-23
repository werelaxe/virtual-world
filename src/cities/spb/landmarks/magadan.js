/**
 * The three-masted ship at Mytninskaya Embankment opposite the Strelka: built as the restaurant «Летучий голландец», now
 * «Магадан». Style bible: docs/style/life.md §8.5 — a frigate replica, dark hull with a white strake, yellow masts and yards,
 * the rigging lit with strings of lamps at night.
 *
 * Local frame: origin on the waterline amidships (ground = the water level, world y −2.6); +z = the bow, azimuth 221°
 * (down the river); +x = port, −x = starboard, the side of the quay. Fitted to the OSM outline of way 173528736
 * (74.1 × 14.0, its sharp end downstream), which takes in the bowsprit and the landing stage along the hull.
 */
import { frigate, frigateCollision, frigatePalette } from './ships/frigate.js';
import { hullRing } from './ships/ship.js';

const SHIP = {
  stern: -36, bow: 23, beam: 11.4, waist: 4.6, strakes: 2, name: 'МАГАДАН', masts: [[14.5, 34], [-3, 38], [-21, 29]],
  hall: { z0: -14.5, z1: 9.5, h: 2.6 }, quay: -1, quayX: 14.8, quayY: 2.75, ways: [-6],
};

export const meta = {
  id: 'magadan',
  name: 'Корабль-ресторан «Магадан»',
  replaces: [173528736],
  at: { e: -561.7, n: 974.09 },
  facing: 221,
  ground: -2.6,
  radius: 44,
  height: 39,
  flood: { color: '#FFE2B0', strength: 0.5 },
  studio: { detail: [24, 7, 34, 0, 8, 10] },
};

export function build(k, env) {
  const g = k.geo(env);
  frigate(g, frigatePalette(k, { hull: '#241B16', strake: '#E3DAC4', trim: '#C79A48', lid: '#6E241C', house: '#4A3222' }), SHIP);
  return g;
}

export function collision(c) {
  frigateCollision(c, SHIP, hullRing);
}
