/**
 * Вторая Безымянная башня (1480s, river side): 30.2 m, a square look-out under an eight-sided little tent.
 * Dossier: docs/style-msk/landmarks-kremlin.md §2.2, §2.4; tiers from photographs from the river, plan from OSM r3229567.
 */
import { rect, ngon } from '../../../world/landmark/ext/msk-1H/kit.js';
import { buildStandard, standardMeta } from '../../../world/landmark/ext/msk-1H/standard.js';

const T = {
  base: { s: rect(9, 8), y: 8.6, white: 1.2, slots: [[-0.36, 5], [0.36, 5]] },
  skirt: { h: 1.4, out: 0.45, top: 0.3, pitch: 1.4, gap: 0.36 },
  parapet: 1.35,
  store: { s: rect(5.9, 5.3), y: 14.6, arches: { hood: true, n: 2, w: 0.9, h: 1.6, sill: 0.8, step: 2.7 } },
  tent: { to: rect(3.7, 3.4), y: 21, rows: [{ v: 0.12, n: 2, w: 0.95, h: 1.3, spread: 0.74 }] },
  look: { s: rect(3.7, 3.4), y: 24.3, n: 1, aw: 1.15, ah: 2.1, sill: 0.7 },
  top: { a: ngon(1.75, 8) },
};

export const meta = standardMeta({
  id: 'vtoraya-bezymyannaya',
  name: 'Вторая Безымянная башня',
  at: [-29.87, -478.19],
  facing: 172,
  height: 30.2,
  radius: 14,
  ids: [-3229567],
}, T);

export const build = (k, env) => buildStandard(k, env, T);
