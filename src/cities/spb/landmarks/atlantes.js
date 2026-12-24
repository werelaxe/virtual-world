/**
 * The New Hermitage (Leo von Klenze, 1842–1851) with its porch on Millionnaya Street (docs/style/landmarks.md §4.2, `atlantes`).
 *
 * The building: sand-coloured `#D9C9A0`, a rusticated ground floor with tall windows, the top-lit upper floor closed, with statues
 * of artists in niches along it. The porch (`atlantes/portico.js`, numbers in `atlantes/plan.js`): a covered carriage drive on
 * a podium of red granite, piers, pedestals, a beam with wreaths, a balcony. The ten giants of grey granite that stand in it are a
 * model of their own (`atlantes-giants.js`).
 */
import { buildBlock, blockCollision } from '../../../world/landmark/ext/palace-square/block.js';
import { porch, porchCollision } from './atlantes/portico.js';
import { RUN, P } from './atlantes/plan.js';

export const meta = {
  id: 'atlantes',
  name: 'Новый Эрмитаж и атланты',
  replaces: [-1202918],
  at: { lat: 59.94118, lon: 30.31758 },
  facing: 144,
  ground: 'curb',
  radius: 100,
  height: 22,
  flood: { color: '#FFE2B8', strength: 1.1 },
  studio: { detail: [1.6, 5, 2, 22, 10, 6] },
};

const L = { plinth: 1.2, base: 8.6, cornice: 17.4, entH: 2.2, top: 20.4 };

const SPEC = {
  ids: [-1202918],
  colors: { wall: '#D9C9A0', trim: '#EFE8D8', plinth: '#7B7C7F', roof: '#6E7478', statue: '#8A8E90' },
  levels: L,
  storeys: [
    { sill: 2.7, w: 2.0, h: 3.9, head: 'flat', sw: 0.2, cornice: true },
    { sill: 10.4, w: 1.5, h: 3.6, head: 'flat', sw: 0.16 },
  ],
  bay: 4.6,
  // Millionnaya and the canal side are shown, the courtyards and the sides on the other Hermitages are not
  classOf: (e) => (e.normal[1] > 0.7 ? 'front' : e.normal[0] > 0.7 ? 'front' : 'court'),
  // on Millionnaya the upper floor is closed: statues in niches; no windows behind the portico
  skipWindows: (e, xs) => {
    if (e.normal[1] < 0.7) return null;
    const mid = e.len / 2, inPortico = (x) => Math.abs(x - mid - RUN.mid) < P.half + 0.4;
    const main = e.len > 50;
    return (i, j) => (main && inPortico(xs[i]) ? (j === 0 ? 'none' : 'window') : j === 1 ? 'niche' : null);
  },
};

export function build(k, env) {
  const g = k.geo(env);
  buildBlock(k, g, env, {
    ...SPEC,
    extra: (gg, e) => {
      if (e.normal[1] < 0.7 || e.len < 50) return;
      porch(k, gg, e.len / 2 + RUN.mid);
    },
  });
  return g;
}

export function collision(c, env) {
  blockCollision(c, env, SPEC);
  // the porch, in the frame of the Millionnaya run
  const o = env.outline(-1202918);
  if (!o) return;
  let best = null;
  for (let i = 0; i < o.ring.length; i++) {
    const a = o.ring[i], b = o.ring[(i + 1) % o.ring.length];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const nz = (b[0] - a[0]) / len;
    if (nz > 0.7 && len > 50) best = { a, b, len };
  }
  if (!best) return;
  const ux = (best.b[0] - best.a[0]) / best.len, uz = (best.b[1] - best.a[1]) / best.len;
  const nx = -uz, nz = ux;
  const at = (s, d) => [best.a[0] + ux * s + nx * d, best.a[1] + uz * s + nz * d];
  const cx = best.len / 2 + RUN.mid;
  const deg = (Math.atan2(ux, uz) * 180) / Math.PI - 90;
  porchCollision(c, (x, z) => at(cx + x, z), deg);
}
