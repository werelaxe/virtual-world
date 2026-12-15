/**
 * Таврический дворец: the palace of Prince Potemkin, I. Starov, 1783–1789; the State Duma sat here in 1906–1917.
 * Dossier: docs/style/landmarks.md §4.6 (P2).
 *
 * Deliberately bare [S:W]: a two-storey centre with a six-column white portico (Roman Doric, triglyph frieze) and
 * a flat green dome on a low drum; one-storey galleries lead to two-storey wings that enclose a wide forecourt
 * towards Shpalernaya Street. Wall `#ECD484`.
 *
 * A blocked-out model on the OSM outline `-3801092` (243 × 166 m, one height of 13.1 m for the whole: so the
 * galleries are drawn two storeys high like the rest, which they are not). The portico stands on the outline's
 * projection in the middle of the north front (25.6 × 5.7 m), the dome over the hall behind it.
 *
 * Estimated [E]: storey heights, the portico (six columns at 3.7 m, 10.4 m high, pediment 3.2 m), the drum (r 10 m,
 * 13.1–15.6 m) and the dome (5 m, `#5C7A68`), its place (13 m behind the portico).
 *
 * Local frame: facing 2 (the forecourt front on Shpalernaya), +z = north, +x = west; ground 'curb'.
 */
import { buildBlock, blockCollision } from '../../../world/landmark/ext/palace-square/block.js';
import { column } from '../../../world/landmark/ext/palace-square/classic.js';

const ID = -3801092;

export const meta = {
  id: 'tauride-palace',
  name: 'Таврический дворец',
  replaces: [ID],
  at: { lat: 59.94791, lon: 30.37585 },
  facing: 2,
  ground: 'curb',
  radius: 125,
  height: 21,
  flood: { color: '#FFF1DC', strength: 1.0 },
  studio: { detail: [-5, 8, 45, 40, 0, 10] },
};

const LV = { plinth: 0.8, base: 0, cornice: 11.0, entH: 1.4, top: 13.1 };
const COLORS = { wall: '#ECD484', trim: '#F4F1E8', plinth: '#8D918C', roof: '#6E7478' };
/** The portico on the projection of the north front: its x range, the wall behind, the front. */
const POR = { x0: -17.7, x1: 7.9, back: 23.5, front: 29.1, n: 6, step: 3.7, d: 1.1, h: 10.4 };
const DOME = { x: -4.9, z: 10.5, r: 10.0, y0: LV.top, y1: 15.6, h: 5.0 };

const inPortico = (e) => e.mid[1] > POR.back + 0.3 && e.mid[0] > POR.x0 - 0.5 && e.mid[0] < POR.x1 + 0.5;

const spec = () => ({
  ids: [ID],
  colors: COLORS,
  levels: LV,
  storeys: [
    { sill: 1.5, w: 1.5, h: 3.0, head: 'flat', sw: 0.14 },
    { sill: 6.3, w: 1.6, h: 3.3, head: 'flat', sw: 0.16 },
  ],
  bay: 4.4,
  courtMin: 12,
  classOf: (e) => (inPortico(e) ? 'skip' : null),
});

function portico(k, g, M) {
  const cx = (POR.x0 + POR.x1) / 2, w = POR.x1 - POR.x0;
  // the wall behind the columns, with three doors and windows over them
  g.mat(M.wall);
  const doors = [-1, 0, 1].map((i) => ({ x: cx + i * POR.step * 1.5, y: LV.plinth, w: 1.8, h: 3.6, head: 'flat' }));
  const wins = [-1, 0, 1].map((i) => ({ x: cx + i * POR.step * 1.5, y: 6.3, w: 1.6, h: 3.3, head: 'flat' }));
  g.push().at(0, 0, POR.back);
  if (g.near) k.wallOpenings(g, { x0: POR.x0, y0: LV.plinth, w, h: LV.cornice - LV.plinth, holes: [...doors, ...wins], depth: 0.4 });
  else g.quad([POR.x0, LV.plinth, 0], [POR.x1, LV.plinth, 0], [POR.x1, LV.cornice, 0], [POR.x0, LV.cornice, 0]);
  if (!g.far) {
    g.mat(M.dark);
    for (const o of [...doors, ...wins]) g.box({ w: o.w, h: o.h, d: 0.02, x: o.x, y: o.y, z: g.near ? -0.4 : 0.02 });
  }
  g.pop();
  // the floor of the portico and the steps
  g.mat(M.plinth);
  g.box({ w: w - 1.0, h: LV.plinth, d: POR.front - POR.back + 1.2, x: cx, z: (POR.front + POR.back + 1.2) / 2 });
  // six Roman Doric columns
  const stand = POR.front - POR.back - POR.d * 0.7;
  for (let i = 0; i < POR.n; i++) {
    g.push().at(cx + (i - (POR.n - 1) / 2) * POR.step, LV.plinth, POR.back);
    column(k, g, { order: 'doric', h: POR.h - LV.plinth, d: POR.d, stand, capMat: M.trim });
    g.pop();
  }
  // the entablature with its triglyphs, the pediment
  const d = POR.front - POR.back;
  g.mat(M.trim);
  g.box({ w: w - 2.2, h: LV.top - POR.h, d: d + 0.2, x: cx, y: POR.h, z: POR.back + (d + 0.2) / 2, open: 'b' });
  if (g.near) {
    g.mat(M.dark);
    for (let x = POR.x0 + 1.6; x < POR.x1 - 1.4; x += POR.step / 2) g.box({ w: 0.5, h: 0.8, d: 0.04, x, y: POR.h + 0.75, z: POR.front + 0.22 });
  }
  g.mat(M.trim);
  g.push().at(cx, LV.top, POR.back + (d + 0.2) / 2).rotY(90);
  g.wedge({ w: d + 0.2, h: 3.2, d: w - 2.2, apex: 0.5 });
  g.pop();
}

function dome(k, g, M) {
  const D = DOME;
  g.push().at(D.x, 0, D.z);
  g.mat(M.wall);
  g.lathe({ profile: [[D.r, D.y0 - 0.5], [D.r, D.y1], [D.r + 0.4, D.y1 + 0.2], [D.r + 0.4, D.y1 + 0.6], [0, D.y1 + 0.6]], segments: g.seg(40, 20, 10) });
  if (!g.far) {
    g.mat(M.glass);
    for (let i = 0; i < 12; i++) {
      g.push().rotY(i * 30);
      g.face(k.openingOutline({ x: 0, y: D.y0 + 0.4, w: 1.4, h: 1.3, head: 'round' }, 6).map((p) => [p[0], p[1], D.r + 0.03]));
      g.pop();
    }
  }
  const y = D.y1 + 0.6;
  g.mat(M.dome);
  g.lathe({ profile: [[D.r + 0.3, y], [D.r * 0.92, y + D.h * 0.4], [D.r * 0.66, y + D.h * 0.8], [D.r * 0.3, y + D.h * 0.98], [0, y + D.h]], segments: g.seg(40, 20, 10), rings: g.seg(6, 4, 3) });
  g.mat(M.wall);
  g.lathe({ profile: [[1.4, y + D.h - 0.2], [1.4, y + D.h + 1.2], [1.6, y + D.h + 1.4], [0, y + D.h + 1.4]], sides: 8 });
  g.mat(M.dome);
  g.lathe({ profile: [[1.6, y + D.h + 1.4], [0.9, y + D.h + 2.1], [0, y + D.h + 2.4]], segments: g.seg(12, 8, 6) });
  g.pop();
}

export function build(k, env) {
  const g = k.geo(env);
  const M = {
    wall: k.M.plaster(COLORS.wall),
    trim: k.mat(k.KIND.plaster, COLORS.trim),
    plinth: k.mat(k.KIND.stone, COLORS.plinth),
    dome: k.mat(k.KIND.roof, '#5C7A68', { pattern: k.PATTERN.seams, param: 70 }),
    glass: k.M.glass,
    dark: k.mat(k.KIND.flat, '#3B3A36'),
  };
  buildBlock(k, g, env, spec());
  portico(k, g, M);
  dome(k, g, M);
  return g;
}

export function collision(c, env) {
  blockCollision(c, env, spec());
  c.cylinder({ x: DOME.x, z: DOME.z, r: DOME.r, n: 16, y0: LV.top, y1: DOME.y1 + DOME.h });
}
