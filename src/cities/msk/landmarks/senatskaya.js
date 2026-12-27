/**
 * Сенатская башня (1491, tent 1680) behind the Mausoleum: 34.3 m, blind, no gate. Dossier: docs/style-msk/landmarks-kremlin.md §2.2, §2.4;
 * tiers and the light green chequered tent with white and red ribs from a close photograph of 2025, plan from OSM r1359374.
 */
import { rect, ngon, chequer } from '../../../world/landmark/ext/msk-1H/kit.js';
import { buildStandard, standardMeta } from '../../../world/landmark/ext/msk-1H/standard.js';

/** Tiles of one pale green, some a shade lighter or bluer: the difference shows only from near. */
const SKIN = chequer(['#73A670', '#7DB07A', '#73A670', '#6C9E6B', '#7BAF85', '#78AA72'], 0.3, '#76A874', 0.45, true);

const T = {
  colors: { tent: '#6E9F68', rib: '#A8573E', light: '#F0EADA', eaves: '#6A9A62', trim: '#BFA557' },
  midRib: '#CFA48E',
  base: { s: rect(9.2, 8.2), y: 12.4, strips: 1.5, slots: [[0, 7], [-0.3, 9.5], [0.3, 9.5]] },
  skirt: { h: 1.6, out: 0.45, top: 0.35, pitch: 2.8, gap: 0.2 },
  parapet: 1.25,
  store: { s: rect(6.5, 5.7), y: 18.3, arches: { open: true, n: [2, 2], w: 1.55, h: 2.55, sill: 0.35, step: 3, glaze: true } },
  tent: { to: rect(4, 3.4), y: 24.7, flecks: 0, collar: 'grey', rows: [{ v: 0.1, n: 2, w: 1.15, h: 1.6, spread: 0.72 }], skin: SKIN },
  look: { s: rect(4, 3.4), y: 27.9, n: 2, aw: 0.72, ah: 1.7, sill: 0.75, step: 1.55, glaze: true },
  top: { a: ngon(1.95, 8), flecks: 0, skin: SKIN, ribW: 0.2 },
};

export const meta = standardMeta({
  id: 'senatskaya',
  name: 'Сенатская башня',
  at: [-77.35, -44.29],
  facing: 42,
  height: 34.3,
  radius: 14,
  ids: [-1359374],
}, T);

export const build = (k, env) => buildStandard(k, env, T);
