/**
 * The Small Hermitage, Vallin de la Mothe and Felten, 1764–1775 (docs/style/landmarks.md §4.2): the long block
 * running back from the Neva beside the Winter Palace, in the palace's green `#9CC4B4` with white trim. On the river
 * front a rusticated ground floor and a six-column Corinthian portico through the two upper floors, an attic
 * over it with statues at the ends; the Millionnaya end repeats the windows. The long sides stand on narrow
 * passages (the palace on one side, the Old Hermitage on the other) and stay plain; the courtyard is the hanging
 * garden.
 */
import { buildBlock, blockCollision } from '../../../world/landmark/ext/palace-square/block.js';

export const meta = {
  id: 'small-hermitage',
  name: 'Малый Эрмитаж',
  replaces: [-1067948],
  at: { lat: 59.9416, lon: 30.3155 },
  facing: 324,
  ground: 'curb',
  radius: 100,
  height: 26,
  flood: { color: '#FFE2B8', strength: 1.0 },
  studio: { detail: [13, 12, 40, 42, 12, 6] },
};

const L = { plinth: 1.1, base: 7.4, cornice: 19.0, entH: 2.4, top: 22.6 };
const ORDER = { order: 'corinthian', y: L.base + 0.35, h: L.cornice - L.base - 0.35, d: 1.1, stand: 0.45 };

const SPEC = {
  ids: [-1067948],
  colors: { wall: '#9CC4B4', trim: '#F4F1E8', plinth: '#8D918C', roof: '#6B8076', statue: '#35342F' },
  levels: L,
  storeys: [
    { sill: 2.4, w: 1.7, h: 3.2, head: 'round', sw: 0 },
    { sill: 9.0, w: 1.8, h: 4.3, head: 'round', sw: 0.18 },
    { sill: 15.2, w: 1.7, h: 2.5, head: 'flat', sw: 0.15 },
  ],
  bay: 4.3,
  order: ORDER,
  classOf: (e) => (Math.abs(e.normal[1]) > 0.7 ? 'front' : null),
  courtMin: 30,
  // six columns on the river front: the boundaries of its five middle bays
  columns: (e, xs, bw) => {
    if (e.normal[1] < 0.7 || xs.length < 5) return null;
    const i0 = Math.floor((xs.length - 5) / 2), x0 = xs[i0] - bw / 2;
    const out = [];
    for (let j = 0; j <= 5; j++) out.push({ x: x0 + j * bw });
    return out;
  },
};

export function build(k, env) {
  const g = k.geo(env);
  buildBlock(k, g, env, {
    ...SPEC,
    // the attic over the portico, a statue at each end
    extra: (gg, e, xs, bw, mat) => {
      if (e.normal[1] < 0.7 || xs.length < 5) return;
      const i0 = Math.floor((xs.length - 5) / 2);
      const x0 = xs[i0] - bw / 2 - 0.7, x1 = xs[i0 + 4] + bw / 2 + 0.7;
      const y0 = L.cornice + L.entH, ah = 2.6;
      gg.push().mat(mat.wall);
      k.box(gg, { w: x1 - x0, h: L.top - y0 + ah, d: 2.4, x: (x0 + x1) / 2, y: y0, z: -1.2 + 0.25, open: 'b' });
      gg.mat(mat.trim);
      k.box(gg, { w: x1 - x0 + 0.5, h: 0.35, d: 2.9, x: (x0 + x1) / 2, y: L.top + ah - 0.35, z: -1.2 + 0.4, open: 'b' });
      gg.pop();
      if (!gg.far) {
        gg.push().mat(mat.statue);
        for (const [x, i] of [[x0 + 0.6, 0], [x1 - 0.6, 1]]) {
          gg.push().at(x, L.top + ah, 0.1);
          k.figure(gg, { h: 2.6, pose: i ? { base: 'stand', armR: [130, 20, 20] } : { base: 'stand', armL: [130, 20, 20] }, robe: 'long', female: !!i, [i ? 'holdR' : 'holdL']: i ? 'wreath' : 'torch', plinth: 0.4 });
          gg.pop();
        }
        gg.pop();
      }
    },
  });
  return g;
}

export function collision(c, env) {
  blockCollision(c, env, SPEC);
}
