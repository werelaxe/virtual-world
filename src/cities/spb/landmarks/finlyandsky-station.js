/**
 * Финляндский вокзал: the station building of 1960 on Lenin Square. Dossier: docs/style/landmarks.md §4.6 (P3).
 *
 * A low modernist hall with a thin spire [K]. Blocked out on the OSM outline `-2123616` (193 × 107 m, an L: the
 * main hall on the square to the south and the long wing along the platforms to the north): one tall storey of
 * glazed bays under a flat roof (10 m, OSM part `-2123616`), the tower over the middle of the front (OSM part
 * `158544845`, 10–16 m) and its needle spire to 30 m (part `314291447`).
 *
 * Not drawn: the Lenin on the armoured car on the square (its position is not in the bake). Estimated [E]: the
 * colours (pale stone `#D8D2C4`, the spire gilt), the bay of the glazing (4.2 m), the tower's top storey.
 *
 * Local frame: facing 196 (the front on the square), +z = out of that front, +x = 106°.
 */
import { buildBlock, blockCollision } from '../../../world/landmark/ext/palace-square/block.js';

const ID = -2123616;
/** The tower over the front and its spire (OSM parts 158544845 and 314291447). */
const TOWER = { x: -3.03, z: 88.72, w: 8.3, d: 7.6, y0: 10, y1: 16, spire: 30 };

export const meta = {
  id: 'finlyandsky-station',
  name: 'Финляндский вокзал',
  replaces: [ID],
  at: { lat: 59.95632, lon: 30.3569 },
  facing: 196,
  ground: 'curb',
  radius: 112,
  height: 30,
  flood: { color: '#F2F4FF', strength: 0.8 },
  studio: { detail: [-3, 10, 96, 30, 0, 10] },
};

const SPEC = {
  ids: [ID],
  colors: { wall: '#D8D2C4', trim: '#E8E4DA', plinth: '#7B7C7F', roof: '#6E7478' },
  levels: { plinth: 0.6, base: 0, cornice: 9.0, entH: 0.6, top: 10.0 },
  storeys: [{ sill: 0.9, w: 3.3, h: 7.3, head: 'flat', sw: 0 }],
  bay: 4.2,
  courtMin: 10,
  roofRise: 0.4,
  // near: the stone fins between the bays and the mullions and transoms of the glazing
  extra: (g, e, xs, bw, mat) => {
    if (!g.near) return;
    g.mat(mat.trim);
    for (const x of xs) {
      g.box({ w: 0.32, h: 9.0, d: 0.4, x: x - bw / 2, y: 0.6, open: 'b' });
      for (const dx of [-0.55, 0.55]) g.box({ w: 0.07, h: 7.3, d: 0.08, x: x + dx, y: 0.9, open: 'bt' });
      for (const y of [3.4, 6.0]) g.box({ w: 3.3, h: 0.08, d: 0.08, x, y, open: 'lr' });
    }
  },
};

export function build(k, env) {
  const g = k.geo(env);
  buildBlock(k, g, env, SPEC);
  const T = TOWER;
  g.push().at(T.x, 0, T.z);
  g.mat(k.M.plaster(SPEC.colors.wall));
  g.box({ w: T.w, h: T.y1 - SPEC.levels.top + 0.2, d: T.d, y: SPEC.levels.top - 0.2 });
  g.mat(k.M.glass);
  if (!g.far) {
    for (let i = 0; i < 4; i++) {
      g.push().rotY(i * 90);
      const half = i % 2 ? T.w / 2 : T.d / 2;
      g.box({ w: (i % 2 ? T.d : T.w) * 0.7, h: 3.6, d: 0.04, y: SPEC.levels.top + 1.2, z: half + 0.01 });
      g.pop();
    }
  }
  g.mat(k.mat(k.KIND.plaster, SPEC.colors.trim));
  g.box({ w: T.w + 0.6, h: 0.5, d: T.d + 0.6, y: T.y1 });
  // the needle spire with a star-less ball, gilt
  g.mat(k.M.gold);
  g.lathe({ profile: [[1.2, T.y1 + 0.5], [0.9, T.y1 + 1.2], [0.35, T.y1 + 2.0], [0.2, T.spire - 2.5], [0.32, T.spire - 2.0], [0.2, T.spire - 1.5], [0.03, T.spire], [0, T.spire]], sides: 8 });
  g.pop();
  return g;
}

export function collision(c, env) {
  blockCollision(c, env, SPEC);
  c.box({ x: TOWER.x, z: TOWER.z, w: TOWER.w, d: TOWER.d, y0: 0, y1: TOWER.y1 });
}
