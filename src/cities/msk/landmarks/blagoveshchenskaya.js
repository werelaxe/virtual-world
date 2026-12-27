/**
 * Благовещенская башня (1487–1488): 30.7 m (32.45 with the vane), once a prison, on the slope over the river. Dossier:
 * docs/style-msk/landmarks-kremlin.md §2.2, §2.4; tiers from photographs from the river, plan from OSM r3229300.
 */
import { rect } from '../../../world/landmark/ext/msk-1H/kit.js';
import { buildStandard, standardMeta } from '../../../world/landmark/ext/msk-1H/standard.js';

const T = {
  base: { s: rect(10.2, 8.8), y: 7.2, white: 1.2, slots: [[-0.34, 4.4], [0.34, 4.4]] },
  skirt: { h: 1.2, out: 0.4, top: 0.3, pitch: 1.3, gap: 0.36 },
  parapet: 1.3,
  store: { s: rect(8.3, 6.7), y: 14, arches: { hood: true, n: 2, w: 1.1, h: 1.7, sill: 0.9, step: 3.4 } },
  tent: { to: rect(4.4, 3.4), y: 21.2, midRib: true, rows: [{ v: 0.12, n: 2, w: 1.05, h: 1.35, spread: 0.6 }] },
  look: { s: rect(4.4, 3.4), y: 24.4, n: [2, 1], aw: 0.85, ah: 1.9, sill: 0.75, step: 1.8 },
  top: { a: rect(3.9, 3), midRib: true },
  vane: 1.75,
};

export const meta = standardMeta({
  id: 'blagoveshchenskaya',
  name: 'Благовещенская башня',
  at: [-351.71, -580.14],
  facing: 148,
  height: 32.45,
  radius: 14,
  ids: [-3229300],
}, T);

export const build = (k, env) => buildStandard(k, env, T);
