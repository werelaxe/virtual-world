/**
 * Оружейная (Конюшенная) башня (1493–1495): 32.65 m, plain, by the Borovitskaya. Dossier: docs/style-msk/landmarks-kremlin.md §2.2, §2.4 (the
 * height is the dossier's, OSM has 38.3); plan from OSM r1360631.
 */
import { rect, ngon } from '../../../world/landmark/ext/msk-1H/kit.js';
import { buildStandard, standardMeta } from '../../../world/landmark/ext/msk-1H/standard.js';

const T = {
  base: { s: rect(10.2, 10), y: 11.6, slots: [[-0.3, 6], [0.3, 6], [0, 9]] },
  skirt: { h: 1.3, out: 0.35, top: 0.35, pitch: 1.45, gap: 0.34 },
  parapet: 1.35,
  store: { s: rect(6.4, 6.4), y: 18.6, arches: { hood: true, n: 2, w: 0.95, h: 1.7, sill: 1, step: 2.9 } },
  tent: { to: rect(3.9, 3.9), y: 23.2, rows: [{ v: 0.1, n: 2, w: 0.95, h: 1.3, spread: 0.52 }] },
  look: { s: rect(3.8, 3.8), y: 26.4, n: 1, aw: 1.2, ah: 1.9, sill: 0.7 },
  top: { a: ngon(1.95, 8) },
};

export const meta = standardMeta({
  id: 'oruzheynaya',
  name: 'Оружейная башня',
  at: [-506.59, -502.4],
  facing: 285,
  height: 32.65,
  radius: 14,
  ids: [-1360631],
}, T);

export const build = (k, env) => buildStandard(k, env, T);
