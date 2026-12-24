/**
 * Казанский собор (1801–1811, Andrey Voronikhin). Dossier: docs/style/landmarks.md §3.7; night: life.md §10.2
 * ("each column of the colonnade lit from its base, the dome washed", 3000 K).
 *
 * Local frame: origin = the axis of the dome on the ground (the OSM dome part, relation 11763697); +z = 17°,
 * towards Nevsky Prospekt (the colonnade side); +x = 287° (the west end, the real entrance); −x = the altar
 * (107°), which ends in a semicircular apse.
 *
 * Plan, fitted to the OSM outline: a Latin cross, arms 31 m wide on the axis z = −1; the west arm to x = 46.5 with
 * its portico to x = 53; the south transept to z = −26.5 with its portico to z = −36; the east arm to x = −24.5
 * and the apse to −31.7; the north transept to z = 25.2, hidden behind the deep north portico (6 × 4 columns,
 * front at z = 37.8). The colonnade: four concentric rows on circles round (0, 72.5) of radii 44, 47.6, 51.2 and
 * 54.8 m (the outline's inner and outer edges are 43 and 55.3 m), 9 columns per row per wing at 5° from 24° to
 * 64° off the axis: 72 in the wings and 24 in the portico, 96 in all. Each wing ends in a gate pavilion on the
 * Nevsky building line (z = 79.3) with an arched passage and a relief on its attic.
 *
 * Heights (columns 13 m [K], D 1.3 m [E], main cornice 22 m [S:O], cross 71.5 m [S:Q], dome ⌀ 17.7 m [S:W]; the
 * rest [E]): granite floor 1.5; order to 14.5; entablature to 17.4; balustrade to 18.5; body attic to 22; gable
 * roofs to 25.5; crossing podium to 30.5; drum (⌀ 19.2, 16 windows) to 47.5; attic to 50.5; ribbed dome to 60.5;
 * lantern, gilded cupola, ball and cross to 71.5.
 *
 * The cathedral is three models that share `kazan/parts.js`: this one (the body with its porticos, the pylons by
 * the north portico, the drum and dome) and the two wings of the colonnade with their gate pavilions and the
 * generals (`kazan-colonnade-west.js`, `kazan-colonnade-east.js`), so that each loads its near level by its own
 * distance. This model replaces the OSM relation, colonnade included.
 */
import { KAZAN_AT, KAZAN_FACING, bodySculpts, buildBody, collideBody } from './kazan/parts.js';

export const meta = {
  id: 'kazan',
  name: 'Казанский собор',
  replaces: [-11763697],
  at: KAZAN_AT,
  facing: KAZAN_FACING,
  ground: 'curb',
  radius: 56,
  height: 71.5,
  // the map's fence before the portico has no type and came out as chain-link; the real one is a movable steel barrier
  clear: [{ x: 0, z: 38, r: 18.5, props: false, barriers: true }],
  // life.md §10.2: each column lit from its base, the dome washed; 3000 K
  flood: { color: '#FFE2B8', strength: 0.8 },
  studio: { detail: [-16, 9, 44, 30, 20, 8] },
};

/** Saint Vladimir in the east niche. */
export const sculpts = bodySculpts;

export function build(k, env) {
  return buildBody(k, env);
}

export function collision(c) {
  collideBody(c);
}
