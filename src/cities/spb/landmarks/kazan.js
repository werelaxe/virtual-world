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
 * front at z = 37.8). The colonnade (`kazan/wing.js`): four concentric rows on circles round (0, 72.5) of radii
 * 44, 47.1, 50.2 and 53.3 m, lines of columns every 5° from 24° off the axis. A wing does not end in a separate
 * pavilion: from 67° its roof widens into a straight piece 14.2 m wide that reaches the square at z = 79.4 with two
 * piers, a tall square-headed opening for the road and an attic with a long relief; 52 columns a wing, 24 in the
 * portico (the plan of the ends is an estimate, see the dossier).
 *
 * Heights (columns 13 m [K], D 1.45 m [E], main cornice 22 m [S:O], cross 71.5 m [S:Q], dome ⌀ 17.7 m [S:W]; the
 * rest [E]): granite floor 1.5; order to 14.5; entablature to 17.4; balustrade to 18.5; attics of the passages to
 * 20.9; body attic to 22; gable roofs to 25.5; crossing podium to 30.5; plain foot of the drum to 38; drum (⌀ 19.4,
 * 16 windows) to 47, its entablature to 49; the ring of round windows 50.2 to 53.8; ribbed dome to 61; lantern to
 * 66; gilded ball and cross to 71.5.
 *
 * Photo surfaces (docs/photos.md, atlas `kazan.webp`): the north doors in their stone portal, three of the four
 * square reliefs of the north front, and the relief of the east attic (drawn by the east wing, which shares the
 * atlas). Stand-ins by code where no free photograph was found: the west attic relief, the Annunciation.
 *
 * The cathedral is three models that share `kazan/parts.js`: this one (the body with its porticos, the pylons by
 * the north portico, the drum and dome) and the two wings of the colonnade with the passages at their ends and the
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
  clear: [
    { x: 0, z: 38, r: 18.5, props: false, barriers: true },
    // the garden before the colonnade: its fence has no height on the map and came out as 317 m of spear bars 1.6 m high
    // with stone posts; the real one is a lawn edging below the knee (not built yet), so the lawn lies open to the avenue
    { x: 4, z: 103, r: 68, props: ['gate'], barriers: true },
  ],
  // life.md §10.2: each column lit from its base, the dome washed; 3000 K
  flood: { color: '#FFE2B8', strength: 0.8 },
  photos: true,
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
