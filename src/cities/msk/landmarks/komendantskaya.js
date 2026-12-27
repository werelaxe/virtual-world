/**
 * Комендантская (Колымажная) башня (1493–1495): 41.25 m, over the Alexander Garden. Dossier: docs/style-msk/landmarks-kremlin.md §2.2, §2.4; plan
 * from OSM r1360655.
 */
import { rect, ngon } from '../../../world/landmark/ext/msk-1H/kit.js';
import { buildStandard, standardMeta } from '../../../world/landmark/ext/msk-1H/standard.js';

const T = {
  base: { s: rect(10.2, 7.6, 0, -0.5), y: 14.8, slots: [[-0.3, 8], [0.3, 8], [0, 11]] },
  skirt: { h: 1.6, out: 0.4, top: 0.35, pitch: 1.45, gap: 0.34 },
  parapet: 1.4,
  store: { s: rect(8.2, 5.8, 0, -0.9), y: 23.6, arches: { hood: true, n: [2, 1], w: 1.05, h: 2, sill: 1.4, step: 3.4 } },
  tent: { to: rect(4.6, 3.6, 0, -1), y: 30.2, rows: [{ v: 0.1, n: [2, 1], w: 1.1, h: 1.5, spread: 0.7 }] },
  look: { s: rect(4.5, 3.5, 0, -1), y: 34, n: [2, 1], aw: 0.95, ah: 2.2, sill: 0.8, step: 1.9 },
  top: { a: ngon(2, 8, 0, -1) },
};

export const meta = standardMeta({
  id: 'komendantskaya',
  name: 'Комендантская башня',
  at: [-451.97, -365.88],
  facing: 292,
  height: 41.25,
  radius: 14,
  ids: [-1360655],
}, T);

export const build = (k, env) => buildStandard(k, env, T);
