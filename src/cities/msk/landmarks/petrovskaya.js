/**
 * Петровская (Угрешская) башня (1485–1487, tent 1676–1680): 27.15 m, two plain cubes and one eight-sided tent of dark leaf-green
 * scales with white-studded ribs. Dossier: docs/style-msk/landmarks-kremlin.md §2.2, §2.4; tiers from a photograph from the Sofiyskaya embankment
 * (2025), plan from OSM r1360660.
 */
import { rect, ngon } from '../../../world/landmark/ext/msk-1H/kit.js';
import { buildStandard, standardMeta } from '../../../world/landmark/ext/msk-1H/standard.js';

const T = {
  colors: { tent: '#47693F', rib: '#2A4B33', eaves: '#5FA084' },
  base: { s: rect(9, 11.2), y: 9.55, white: 1.4, windows: { x: [-1.6, 1.8], y: 6.9, w: 0.55, h: 1.75, only: [0] } },
  skirt: { h: 0.85, out: 0.45, top: 0.35, pitch: 1.45, gap: 0.24 },
  parapet: 1.15,
  store: { s: rect(7.1, 7.1), y: 15, arches: { hood: true, n: 1, w: 1.1, h: 1.1, sill: 0.7 } },
  look: { s: rect(6.4, 6.4), y: 18.2, n: 1, aw: 0.95, ah: 1.8, sill: 0.7, head: 'flat', blind: true },
  top: { a: ngon(3.25, 8), flecks: 0 },
};

export const meta = standardMeta({
  id: 'petrovskaya',
  name: 'Петровская башня',
  at: [75.35, -468.22],
  facing: 178,
  height: 27.15,
  radius: 14,
  ids: [-1360660],
}, T);

export const build = (k, env) => buildStandard(k, env, T);
