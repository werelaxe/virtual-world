/**
 * Первая Безымянная башня (1480s, river side): 34.15 m. Dossier: docs/style-msk/landmarks-kremlin.md §2.2, §2.4; greener tiles than her
 * neighbours and the open look-out from photographs from the river, plan from OSM r1360642.
 */
import { rect } from '../../../world/landmark/ext/msk-1H/kit.js';
import { buildStandard, standardMeta } from '../../../world/landmark/ext/msk-1H/standard.js';

const T = {
  colors: { tent: '#3C7050', eaves: '#5C9A66' },
  base: { s: rect(10.6, 11.4), y: 8, white: 1.2, slots: [[-0.36, 5.4], [0.36, 5.4]] },
  skirt: { h: 1.3, out: 0.45, top: 0.3, pitch: 1.5, gap: 0.34 },
  parapet: 1.35,
  store: { s: rect(8.7, 9.6), y: 14.4, arches: { open: true, n: 2, w: 1.3, h: 2, sill: 0.55, step: 3.6 } },
  tent: { to: rect(6, 6.6), y: 22.4, midRib: true, rows: [{ v: 0.22, n: 2, w: 1.1, h: 1.4, spread: 0.72 }] },
  look: { s: rect(6, 6.6), y: 26.4, n: 2, aw: 1.1, ah: 2.5, sill: 0.65, step: 2.3 },
  top: { a: rect(5.3, 5.9), midRib: true },
};

export const meta = standardMeta({
  id: 'pervaya-bezymyannaya',
  name: 'Первая Безымянная башня',
  at: [-116.96, -490.43],
  facing: 165,
  height: 34.15,
  radius: 14,
  ids: [-1360642],
}, T);

export const build = (k, env) => buildStandard(k, env, T);
