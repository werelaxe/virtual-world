/**
 * Тайницкая башня (1485, the first of the towers): 38.4 m, the middle of the river side, its gate long bricked up.
 * Dossier: docs/style-msk/landmarks-kremlin.md §2.2, §2.4; tiers from photographs from the Sofiyskaya embankment, plan from OSM r3229147.
 */
import { rect } from '../../../world/landmark/ext/msk-1H/kit.js';
import { buildStandard, standardMeta } from '../../../world/landmark/ext/msk-1H/standard.js';

const T = {
  base: { s: rect(18.6, 14.8), y: 7.7, white: 1.2, gate: { w: 3.8, h: 5.6 }, slots: [[-0.36, 4], [0.36, 4]] },
  skirt: { h: 1.15, out: 0.5, top: 0.3, pitch: 1.35, gap: 0.34 },
  parapet: 1.35,
  store: { s: rect(14.3, 11.7), y: 15, arches: { open: true, n: 2, w: 1.9, h: 1.9, sill: 0.9, step: 4.4 } },
  tent: { to: rect(7.6, 6.2), y: 22.9, midRib: true, rows: [{ v: 0.16, n: 2, w: 1.35, h: 1.7, spread: 0.52 }] },
  look: { s: rect(7.6, 6.2), y: 28, n: 2, aw: 1.05, ah: 2.6, sill: 1.1, step: 2.6 },
  top: { a: rect(6.6, 5.4), midRib: true, rows: [{ v: 0.18, n: 1, w: 1.15, h: 1.5 }] },
};

export const meta = standardMeta({
  id: 'taynitskaya',
  name: 'Тайницкая башня',
  at: [-184.3, -508.08],
  facing: 164,
  height: 38.4,
  radius: 16,
  ids: [-3229147],
}, T);

export const build = (k, env) => buildStandard(k, env, T);
