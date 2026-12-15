/**
 * The Old (Large) Hermitage, Yuri Felten, 1771–1787 (docs/style/landmarks.md §4.2): deliberately plain, three
 * storeys with no columns and a long even row of windows over the Neva, pale `#E5D9B8` with white trim, keeping
 * the cornice line of the embankment (22–24 m). The west end touches the Small Hermitage; the east end looks over
 * the Winter Canal; the back stands on the court of the New Hermitage.
 */
import { buildBlock, blockCollision } from '../../../world/landmark/ext/palace-square/block.js';

export const meta = {
  id: 'old-hermitage',
  name: 'Большой (Старый) Эрмитаж',
  replaces: [-270634],
  at: { lat: 59.9421, lon: 30.3163 },
  facing: 324,
  ground: 'curb',
  radius: 70,
  height: 23,
  flood: { color: '#FFE2B8', strength: 0.9 },
  studio: { detail: [0, 10, 20, 40, 15, 6] },
};

const SPEC = {
  ids: [-270634],
  colors: { wall: '#E5D9B8', trim: '#F4F1E8', plinth: '#A8938B', roof: '#6B7473' },
  levels: { plinth: 1.0, base: 7.2, band: 13.2, cornice: 18.6, entH: 2.4, top: 22.4 },
  storeys: [
    { sill: 2.3, w: 1.6, h: 3.1, head: 'round', sw: 0 },
    { sill: 8.4, w: 1.7, h: 3.8, head: 'flat', sw: 0.17, cornice: true },
    { sill: 14.3, w: 1.6, h: 2.6, head: 'flat', sw: 0.14 },
  ],
  bay: 4.1,
  // the river front and the canal end are shown; the back is a court, the west end meets the Small Hermitage
  classOf: (e) => (e.normal[1] > 0.7 ? 'front' : e.normal[0] < -0.7 ? 'front' : e.normal[0] > 0.7 ? 'party' : 'court'),
};

export function build(k, env) {
  const g = k.geo(env);
  buildBlock(k, g, env, SPEC);
  return g;
}

export function collision(c, env) {
  blockCollision(c, env, SPEC);
}
