/**
 * Константино-Еленинская башня (1490, on the place of the Timofeyevskaya gate): 36.8 m, broad and dark, on the descent to the
 * river. Dossier: docs/style-msk/landmarks-kremlin.md §2.2, §2.4; tiers from photographs from the Bolshoy Moskvoretsky bridge, plan from OSM r1360645.
 */
import { rect } from '../../../world/landmark/ext/msk-1H/kit.js';
import { buildStandard, standardMeta } from '../../../world/landmark/ext/msk-1H/standard.js';

const T = {
  colors: { tent: '#3B4644', rib: '#2C3432', trim: '#C4A24A' },
  base: { s: rect(15.3, 14.8), y: 10, gate: { w: 4, h: 6.2 }, slots: [[-0.36, 5.5], [0.36, 5.5]] },
  skirt: { h: 1.4, out: 0.4, top: 0.3, pitch: 1.5, gap: 0.34 },
  parapet: 1.4,
  store: { s: rect(13.4, 12.9), y: 18, arches: { hood: true, n: 3, w: 1.1, h: 1.9, sill: 1.1, step: 4 } },
  tent: { to: rect(7, 5.7), y: 25.6, midRib: true, collar: 'grey', rows: [{ v: 0.12, n: 3, w: 1.3, h: 1.6, spread: 0.78 }] },
  look: { s: rect(6.9, 5.6), y: 29.4, n: 2, aw: 1.15, ah: 2.3, sill: 0.7, step: 2.7, glaze: true },
  top: { a: rect(6.2, 5), midRib: true, rows: [{ v: 0.2, n: 1, w: 0.9, h: 1.1 }] },
};

export const meta = standardMeta({
  id: 'konstantino-eleninskaya',
  name: 'Константино-Еленинская башня',
  at: [95.86, -304.3],
  facing: 66,
  height: 36.8,
  radius: 16,
  ids: [-1360645],
}, T);

export const build = (k, env) => buildStandard(k, env, T);
