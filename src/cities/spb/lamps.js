/**
 * Street lamps of Saint Petersburg (docs/style/street.md 6.3): which post of the catalogue (src/world/lamps/catalog.js)
 * stands where, the places that have posts of their own, the light over the middle of the squares. Key `lamps` of the city
 * module (../index.js says what the shared code asks).
 */
import { TYPE } from '../../world/lamps/catalog.js';
import { normName as norm } from '../names.js';
import { isMain } from './streets.js';

/** Tier A places that get crook posts (street.md 6.3: squares, Neva embankments, two named streets). */
const CROOK_NAMES = new Set(
  [
    'Дворцовая набережная', 'Адмиралтейская набережная', 'Английская набережная', 'Университетская набережная',
    'Адмиралтейский проспект', 'Дворцовый проезд',
  ].map(norm),
);
/**
 * Places where photographs show historic black posts though the tier of the street gives masts: planar centre and
 * radius, the type, `street` (only the lamps of that street), `d` a bearing for all of them (degrees; default: the
 * prop's own). Street lamps only: a garden inside the circle keeps its lanterns.
 */
export const HISTORIC_POSTS = [
  // the forecourt of the Mariinsky Palace: twin posts, their arms along the front (photographs of 2012-2024)
  { e: -374, n: -869, r: 40, type: TYPE.NEVSKY, d: 65.4 },
  // before the Nakhimov School and the Aurora: crook posts on both kerbs (KartaView 2016, 2018)
  { e: 1165, n: 1845, r: 135, type: TYPE.CROOK, street: norm('Петроградская набережная') },
];

/**
 * Light in the middle of squares that no post reaches. The deck of the Blue Bridge (97 m wide) is the southern half of
 * St Isaac's Square: the map has no lamp on it, the bake sets none on a deck (`tools/vw/synth.py`), and the crook posts
 * of its edges reach 40 m, so 90 x 50 m of asphalt before the Mariinsky Palace lay almost black, and the roadway between
 * it and the monument of Nicholas I with it. Photographs of autumn evenings (Wikimedia Commons, 2005-2024) show the
 * square evenly lit from the high lamps round it, with no post in the middle: sources without a lamp of their own, as
 * over the wide bridges (`FILL` of bridges/leaf.js). Planar places, height `h`, reach `R` and intensity `I` are
 * estimates: a third to a half of what the asphalt under a post gets.
 */
export const SQUARE_LIGHTS = [
  { e: -429, n: -849, h: 12, R: 42, I: 150 },
  { e: -403, n: -838, h: 12, R: 42, I: 150 },
  { e: -376, n: -827, h: 12, R: 42, I: 150 },
  { e: -386, n: -803, h: 12, R: 42, I: 120 },
  { e: -402, n: -786, h: 12, R: 42, I: 120 },
  // Palace Square: its posts stand along the edges, 60-130 m from the middle, and the light of the washed walls (landmark/frontLight.js)
  // reaches 40 m, so the setts were 67 : 1 under the palace, where photographs have 3.3-18 : 1 (life.md 10.3). What the palace, the
  // General Staff and the beams on the column throw over the whole square is drawn as high, wide sources with no pool of their own [E]
  ...[[-120, -30], [-75, 15], [-70, -60], [-30, 50], [-15, -60], [40, -55], [42, 15], [25, 80], [90, -20], [90, 45]].map(([e, n]) => ({ e, n, h: 38, R: 100, I: 470 })),
];

/**
 * The lamp of a street (street.md 6.3, first match wins): `type` the post, `wall` try a bracket on the facade first, `narrow`
 * try a lamp on a cable or a bracket first where the facades stand at most that many metres apart.
 * @param {string} tier A, B, C, D or E
 * @param {{name: string, w?: number, wire: boolean, median: boolean, r: number}} p the street: normalised name, width in
 *   metres, contact wires over it, the lamp stands on its median, a random number of the street
 */
function pick(tier, p) {
  if (tier === 'A') {
    if (isMain(p.name)) return { type: TYPE.NEVSKY };
    return { type: TYPE.CROOK, wall: p.w < 14 && !(p.name.includes('площадь') || CROOK_NAMES.has(p.name)) };
  }
  if (tier === 'D') return { type: TYPE.CONCRETE };
  if (tier === 'B') {
    // a narrow lane classed secondary (переулок Гривцова, street.md P10) is lit like tier C
    return { type: p.wire ? TYPE.POLE : p.median || p.w >= 16 ? TYPE.MAST2 : TYPE.MAST, narrow: !p.wire && !p.median && p.w < 11 ? 16 : 0 };
  }
  if (tier === 'E') return { type: p.wire ? TYPE.POLE : p.median ? TYPE.MAST2 : p.r < 0.6 ? TYPE.MAST : TYPE.CONCRETE };
  // tier C: cables or wall brackets in the narrow streets, masts elsewhere
  return { type: p.wire ? TYPE.POLE : p.median ? TYPE.MAST2 : TYPE.MAST, narrow: p.median ? 0 : 18 };
}

export default {
  posts: HISTORIC_POSTS,
  squares: SQUARE_LIGHTS,
  pick,
  // pedestrian streets and footways
  foot: TYPE.PARK,
  // a garden has one kind of lantern: the torchères of the Field of Mars, elsewhere by the garden's random number
  park: (garden, r) => (garden === 'field-of-mars' ? TYPE.TORCH : r < 0.7 ? TYPE.PARK : TYPE.GLOBE),
  // brackets on the facades and the height they hang at, metres: above the ground floor within these bounds
  wall: { type: TYPE.WALL, height: [6.9, 8.3] },
  // data cables from roof to roof over 100 m of street, by tier (street.md 2.2)
  roofCables: { A: 1, B: 2, C: 5, D: 2, E: 0, P: 1 },
};
