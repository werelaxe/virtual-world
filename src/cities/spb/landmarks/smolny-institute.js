/**
 * Смольный институт: G. Quarenghi, 1806–1808; the headquarters of the 1917 revolution, now the governor's office.
 * Dossier: docs/style/landmarks.md §4.6 (P2).
 *
 * The OSM relation `-2133719` («Смольный институт», 19.8 m) holds the whole Smolny ensemble in one outline: the
 * institute (the long building to the south, ≈ 220 m front to the west [K]) and, joined to it by a narrow block,
 * the ring of the convent cells round the Smolny Cathedral (the cathedral itself is `smolny.js`). The model cuts
 * the outline across that narrow block (local x = −141) and draws the two halves apart:
 * - the institute: three storeys, yellow `#EAD07C` with white trim, a rusticated ground floor; in the middle of the
 *   west front an eight-column Ionic portico with a pediment raised on a ground-floor arcade [K];
 * - the convent cells: two storeys, light blue `#86B6DC` and white like the cathedral, lower (15 m) [E].
 * Before the portico the bronze Lenin (1927) on its granite pedestal, the right arm stretched forward [M: position].
 *
 * Not drawn: the propylaea of 1923–1924 at the head of the avenue (OSM `30121247` stays generic). Estimated [E]:
 * storey heights, the portico's size (columns 1.15 m at 3.6 m, arcade 6 m deep), the convent's height and colour,
 * Lenin's size (figure 3.6 m on a 3.4 m pedestal).
 *
 * Local frame: facing 272 (the west front), +z = west, +x = south; origin = the dossier's anchor.
 */
import { buildBlock, blockCollision } from '../../../world/landmark/ext/palace-square/block.js';
import { column } from '../../../world/landmark/ext/palace-square/classic.js';
import { toLocal } from '../../../world/landmark/frame.js';

const ID = -2133719;
/** The cut between the institute (x > CUT) and the convent cells (x < CUT). */
const CUT = -141;
/** Planar position of the OSM node of the Lenin statue. */
const LENIN = { e: 4462.7, n: 805.3 };

export const meta = {
  id: 'smolny-institute',
  name: 'Смольный институт',
  replaces: [ID],
  at: { lat: 59.9463, lon: 30.3966 },
  facing: 272,
  ground: 'curb',
  radius: 330,
  height: 24,
  // the generic statue of the Lenin node (44.6 m west, 4 m south of the anchor)
  clear: [{ x: 4.0, z: 44.5, r: 3, props: true }],
  flood: { color: '#FFF1DC', strength: 1.0 },
  studio: { detail: [2.5, 9, 24, 45, 10, 8] },
};

const INST = {
  colors: { wall: '#EAD07C', trim: '#F4F1E8', plinth: '#8D918C', roof: '#6E7478' },
  levels: { plinth: 0.8, base: 5.6, cornice: 17.0, entH: 1.4, top: 19.8 },
  storeys: [
    { sill: 1.8, w: 1.5, h: 2.6, head: 'flat', sw: 0 },
    { sill: 7.0, w: 1.6, h: 3.4, head: 'flat', sw: 0.16, cornice: true },
    { sill: 12.4, w: 1.5, h: 2.8, head: 'flat', sw: 0.14 },
  ],
};
const CONV = {
  colors: { wall: '#86B6DC', trim: '#F4F1E8', plinth: '#86B6DC', roof: '#8C9298' },
  levels: { plinth: 0.6, base: 0, cornice: 13.4, entH: 1.6, top: 15.0 },
  storeys: [
    { sill: 1.6, w: 1.5, h: 3.2, head: 'segment', rise: 0.3, sw: 0.18 },
    { sill: 7.6, w: 1.5, h: 3.4, head: 'segment', rise: 0.3, sw: 0.18 },
  ],
};
const POR = { n: 8, step: 3.6, d: 1.15, deep: 6.0 };

/** Sutherland–Hodgman: the part of a ring with `sign * (x − CUT) >= 0`. */
function clip(ring, sign) {
  const out = [];
  const inside = (p) => sign * (p[0] - CUT) >= 0;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    const ia = inside(a), ib = inside(b);
    if (ia) out.push(a);
    if (ia !== ib) {
      const t = (CUT - a[0]) / (b[0] - a[0]);
      out.push([CUT, a[1] + (b[1] - a[1]) * t]);
    }
  }
  return out;
}

/** An env whose outline of `ID` is one half of the relation. */
function halfEnv(env, sign) {
  const e = Object.create(env);
  e.outline = (id) => {
    const o = env.outline(id);
    if (!o || id !== ID) return o;
    const holes = o.holes.filter((h) => sign * (h.reduce((s, p) => s + p[0], 0) / h.length - CUT) > 0);
    return { ...o, ring: clip(o.ring, sign), holes };
  };
  return e;
}

/** The westmost long run of a ring whose outward normal looks to +z (the west front) and which spans `lx` (the axis
 * of the avenue: the central projection, not the ends of the wings, which reach further west), in the model frame. */
function westFront(ring, lx) {
  let best = null;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz);
    if (len < 30 || dx / len < 0.95) continue;
    if (lx < Math.min(a[0], b[0]) || lx > Math.max(a[0], b[0])) continue;
    if (!best || a[1] + b[1] > best.z2 + 2 || (Math.abs(a[1] + b[1] - best.z2) <= 2 && len > best.len)) best = { a, b, len, z2: a[1] + b[1], deg: (Math.atan2(-dz, dx) * 180) / Math.PI };
  }
  return best;
}

function portico(k, g, M, Lv, run, cx) {
  const w = (POR.n - 1) * POR.step + POR.d * 2.4;
  g.push().at(run.a[0], 0, run.a[1]).rotY(run.deg);
  // the arcade of the ground floor
  g.mat(M.rustic);
  const arches = [];
  for (let i = 0; i < POR.n - 1; i++) arches.push({ x: cx + (i - (POR.n - 2) / 2) * POR.step, y: Lv.plinth, w: 2.2, h: 3.9, head: 'round' });
  if (g.near) k.wallOpenings(g, { x0: cx - w / 2, y0: Lv.plinth, w, h: Lv.base - Lv.plinth, z: POR.deep, holes: arches, depth: 0.6 });
  else g.quad([cx - w / 2, Lv.plinth, POR.deep], [cx + w / 2, Lv.plinth, POR.deep], [cx + w / 2, Lv.base, POR.deep], [cx - w / 2, Lv.base, POR.deep]);
  for (const s of [-1, 1]) g.box({ w: 0.8, h: Lv.base - Lv.plinth, d: POR.deep, x: cx + s * (w / 2 - 0.4), y: Lv.plinth, z: POR.deep / 2, open: 'bt' });
  g.mat(M.plinth);
  g.box({ w, h: Lv.plinth, d: POR.deep, x: cx, z: POR.deep / 2, open: 'b' });
  g.mat(M.trim);
  g.box({ w: w + 0.3, h: 0.4, d: POR.deep + 0.2, x: cx, y: Lv.base - 0.1, z: (POR.deep + 0.2) / 2, open: 'b' });
  // the columns
  const h = Lv.cornice - Lv.base - 0.3;
  for (let i = 0; i < POR.n; i++) {
    g.push().at(cx + (i - (POR.n - 1) / 2) * POR.step, Lv.base + 0.3, 0);
    column(k, g, { order: 'ionic', h, d: POR.d, stand: POR.deep - POR.d * 0.7, capMat: M.trim });
    g.pop();
  }
  // entablature and pediment
  g.box({ w: w + 0.4, h: Lv.entH, d: POR.deep + 0.3, x: cx, y: Lv.cornice, z: (POR.deep + 0.3) / 2, open: 'b' });
  g.push().at(cx, Lv.cornice + Lv.entH, (POR.deep + 0.3) / 2).rotY(90);
  g.wedge({ w: POR.deep + 0.3, h: 4.2, d: w + 0.4, apex: 0.5 });
  g.pop();
  g.pop();
}

function lenin(k, g, env) {
  const [x, z] = toLocal(env.frame, LENIN.e, LENIN.n);
  g.push().at(x, 0, z);
  g.mat(k.mat(k.KIND.polished, '#6E6A66'));
  g.box({ w: 2.6, h: 0.5, d: 2.6 });
  g.box({ w: 1.9, h: 2.6, d: 1.9, y: 0.5 });
  g.box({ w: 2.2, h: 0.3, d: 2.2, y: 3.1 });
  // Lenin (V. Kozlov, 1927): in an open coat, trousers and shoes, bald with a short beard, the right arm stretched
  // forward with the palm open, the left hand gripping the coat at the waist [E]; dull olive bronze
  g.mat(k.M.statueBronze);
  g.push().at(0, 3.4, 0);
  const pose = { base: 'stand', armR: [80, 10, 0], armL: [14, 12, 60], legR: [12, 0, 0], look: 4 };
  if (g.near) g.figure({ h: 3.6, detail: 'high', seed: 27, robe: 'coat', coatLen: 0.34, hair: 'bald', beard: 'short', handR: 'open', handL: 'fist', pose });
  else g.withLod('far', () => g.figure({ h: 3.6, robe: 'coat', pose }));
  g.pop();
  g.pop();
}

/** Walls and a flat roof over a ring with its holes, for the far level. */
function farMass(k, g, o, spec) {
  const top = spec.levels.top;
  g.mat(k.M.plaster(spec.colors.wall));
  for (const r of [o.ring, ...o.holes]) {
    for (let i = 0; i < r.length; i++) {
      const a = r[i], b = r[(i + 1) % r.length];
      g.quad([a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], top, b[1]], [a[0], top, a[1]]);
    }
  }
  g.mat(k.M.roof(spec.colors.roof));
  g.face(o.ring.map((p) => [p[0], top, p[1]]), { concave: true, holes: o.holes.map((h) => h.map((p) => [p[0], top, p[1]])) });
}

export function build(k, env) {
  const g = k.geo(env);
  const inst = halfEnv(env, 1), conv = halfEnv(env, -1);
  const oi = inst.outline(ID), oc = conv.outline(ID);
  if (!oi || !oc) return g;
  const specI = { ids: [ID], ...INST, bay: 4.2, courtMin: 12, neighbours: [oc.ring] };
  const specC = { ids: [ID], ...CONV, bay: 4.0, courtMin: 12, neighbours: [oi.ring] };
  buildBlock(k, g, inst, specI);
  // the convent's ring has a great many short runs: on the far level a plain mass keeps it under budget
  if (g.far) farMass(k, g, oc, CONV);
  else buildBlock(k, g, conv, specC);
  const M = {
    rustic: k.M.rustic(INST.colors.wall, 0.5),
    trim: k.mat(k.KIND.plaster, INST.colors.trim),
    plinth: k.mat(k.KIND.stone, INST.colors.plinth),
  };
  // the portico on the axis of the avenue, where Lenin stands
  const [lx] = toLocal(env.frame, LENIN.e, LENIN.n);
  const run = westFront(oi.ring, lx);
  if (run) {
    const ux = (run.b[0] - run.a[0]) / run.len;
    const cx = Math.min(run.len - 16, Math.max(16, (lx - run.a[0]) / ux));
    portico(k, g, M, INST.levels, run, cx);
  }
  if (!g.far) lenin(k, g, env);
  return g;
}

export function collision(c, env) {
  blockCollision(c, halfEnv(env, 1), { ids: [ID], levels: INST.levels });
  blockCollision(c, halfEnv(env, -1), { ids: [ID], levels: CONV.levels });
  const [x, z] = toLocal(env.frame, LENIN.e, LENIN.n);
  c.box({ x, z, w: 2.6, d: 2.6, y0: 0, y1: 3.4 });
}
