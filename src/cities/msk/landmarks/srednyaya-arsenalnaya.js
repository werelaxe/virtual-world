/**
 * Средняя Арсенальная башня (1493–1495, the Italian grotto at its foot belongs to the garden): 38.9 m. Dossier:
 * docs/style-msk/landmarks-kremlin.md §2.2, §2.4 (the height is the dossier's, OSM's parts reach 44); plan from OSM r1360654.
 */
import { rect } from '../../../world/landmark/ext/msk-1H/kit.js';
import { buildStandard, standardMeta } from '../../../world/landmark/ext/msk-1H/standard.js';

const T = {
  base: { s: rect(10.2, 9, 0, -0.3), y: 14, slots: [[-0.3, 8], [0.3, 8], [0, 11]] },
  skirt: { h: 1.6, out: 0.5, top: 0.35, pitch: 1.45, gap: 0.34 },
  parapet: 1.4,
  store: { s: rect(8, 6.9, 0, -0.35), y: 22.3, arches: { open: true, n: 2, w: 1.35, h: 2.5, sill: 1, step: 3.2 } },
  tent: { to: rect(5, 4.5, 0, -0.35), y: 28.6, rows: [{ v: 0.1, n: 2, w: 1.1, h: 1.5, spread: 0.66 }] },
  look: { s: rect(4.9, 4.4, 0, -0.35), y: 32, n: 2, aw: 0.95, ah: 2, sill: 0.75, step: 1.95 },
  top: { a: rect(4.4, 3.9, 0, -0.35), midRib: true },
};

export const meta = standardMeta({
  id: 'srednyaya-arsenalnaya',
  name: 'Средняя Арсенальная башня',
  at: [-327.09, -19.98],
  facing: 290,
  height: 38.9,
  radius: 14,
  ids: [-1360654],
}, T);

export const build = (k, env) => buildStandard(k, env, T);
