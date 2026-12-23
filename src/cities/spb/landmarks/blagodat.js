/**
 * «Благодать», a three-masted sailing ship built as a restaurant (Petrograd Embankment, by the Sampsonievsky Bridge).
 * Style bible: docs/style/life.md §8.5 — dark hull with an ochre gun-strake, yellow masts and yards, lamps in the rigging.
 *
 * Local frame: origin on the waterline amidships (ground = the water level, world y −2.6); +z = the bow, azimuth 65.5°;
 * +x = port, the side of the quay. Fitted to the OSM outline of way 184437635 (80.6 × 11.6, its sharp end up the
 * Bolshaya Nevka); the outline takes in the bowsprit, so the hull is shorter. Decks and rig are an estimate.
 */
import { frigate, frigateCollision, frigatePalette } from './ships/frigate.js';
import { hullRing } from './ships/ship.js';

const SHIP = {
  stern: -40, bow: 27, beam: 11.6, waist: 5.0, strakes: 2, name: 'БЛАГОДАТЬ', masts: [[17, 35], [-2.5, 39], [-22.5, 30]],
  hall: { z0: -16.5, z1: 11.5, h: 2.7 }, quay: 1, quayX: 20.4, quayY: 2.75, ways: [-8, 4],
};

export const meta = {
  id: 'blagodat',
  name: 'Парусник «Благодать»',
  replaces: [184437635],
  at: { e: 696.34, n: 1404.35 },
  facing: 65.5,
  ground: -2.6,
  radius: 48,
  height: 40,
  flood: { color: '#FFE2B0', strength: 0.5 },
  studio: { detail: [-24, 7, 34, 0, 8, 10] },
};

export function build(k, env) {
  const g = k.geo(env);
  frigate(g, frigatePalette(k, { hull: '#3A2618', strake: '#B4833A', lid: '#7E2A20' }), SHIP);
  return g;
}

export function collision(c) {
  frigateCollision(c, SHIP, hullRing);
}
