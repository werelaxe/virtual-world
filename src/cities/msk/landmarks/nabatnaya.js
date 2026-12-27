/**
 * Набатная башня (1495, the alarm bell): 38 m, on the slope towards St Basil's. Dossier: docs/style-msk/landmarks-kremlin.md §2.2, §2.4; the
 * tall dark tent, the look-out of one arch a side and the small tent from photographs from Red Square, plan from OSM r1360661.
 */
import { rect, ngon } from '../../../world/landmark/ext/msk-1H/kit.js';
import { buildStandard, standardMeta } from '../../../world/landmark/ext/msk-1H/standard.js';

const T = {
  base: { s: rect(9, 9), y: 13.2, slots: [[-0.3, 8], [0.3, 8], [0, 5]] },
  skirt: { h: 1.6, out: 0.45, top: 0.35, pitch: 1.5, gap: 0.36 },
  parapet: 1.4,
  store: { s: rect(6.3, 6.3), y: 20, arches: { hood: true, n: 2, w: 0.95, h: 1.8, sill: 0.8, step: 2.9 } },
  tent: { to: rect(3.7, 3.7), y: 27.4, rows: [{ v: 0.08, n: 2, w: 1, h: 1.4, spread: 0.72 }] },
  look: { s: rect(3.5, 3.5), y: 31, n: 1, aw: 1.2, ah: 2.2, sill: 0.75 },
  top: { a: ngon(1.8, 8) },
};

export const meta = standardMeta({
  id: 'nabatnaya',
  name: 'Набатная башня',
  at: [65.74, -232.24],
  facing: 72,
  height: 38,
  radius: 14,
  ids: [-1360661],
}, T);

export const build = (k, env) => buildStandard(k, env, T);
