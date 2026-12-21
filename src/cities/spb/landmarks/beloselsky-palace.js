/**
 * Дворец Белосельских-Белозерских (A. Stakenschneider, 1847–1848, neo-Baroque), Nevsky 41 at the corner of the
 * Fontanka: the crimson backdrop of the Anichkov horses. Dossier: docs/style/landmarks.md §4.3 (P1).
 *
 * Blocked out on the OSM outline (`-1588865`, 89 x 52.8 m, eaves 17 m, two courtyards) [M]: the two street
 * fronts (Nevsky 81 m, the chamfered corner, Fontanka 46.3 m) get the real façade — a rusticated ground floor, a tall first floor
 * with curved (segmental) pediments over the windows, a lower top floor, an entablature and a balustrade
 * [dossier]. Shallow risalits: one in the middle of each front with paired Corinthian three-quarter columns
 * through the two upper floors, and one at each end of the Nevsky front (the Fontanka corner and the west end)
 * where bearded atlantes, half-figures growing out of pillars, stand between the first-floor windows and carry
 * the entablature of that floor [dossier; their exact places on the front are an estimate, E]. The courtyard
 * and party walls are plain walls with the window pattern. Wall `#B8504A`, columns and trim white.
 *
 * Local frame: origin = the middle of the outline's box on the pavement, facing 14.7 (out of the Nevsky front):
 * +z = towards Nevsky, +x = west (the Fontanka front at x ≈ 42, the chamfered corner towards the bridge at
 * x ≈ 38, z ≈ 23), −x = east (the party wall).
 */

import { planLine } from '../../../world/landmark/kit/facade.js';

export const meta = {
  id: 'beloselsky-palace',
  name: 'Дворец Белосельских-Белозерских',
  replaces: [-1588865],
  at: { e: 1605.95, n: -704.65 },
  facing: 14.7,
  ground: 'curb',
  radius: 50,
  height: 19,
  flood: { color: '#FFE4C8', strength: 0.8 },
  studio: { detail: [36, 8, 20, 36, 45, 6] },
};

/**
 * The street fronts in the local frame, left to right seen from the street [M: from the outline]: Nevsky from
 * the east party wall to the corner, the chamfered corner facing the bridge, the Fontanka front southwards.
 * Risalits: `at` = middle along the run, `w`, `kind`.
 */
const LINES = [
  { from: [-44.91, 25.09], to: [36.05, 25.17], risalits: [{ at: 6.4, w: 12.8, kind: 'atlantes' }, { at: 40.5, w: 13.0, kind: 'columns' }, { at: 74.6, w: 12.8, kind: 'atlantes' }] },
  { from: [36.05, 25.17], to: [39.69, 21.61], risalits: [] },
  { from: [39.69, 21.61], to: [44.97, -24.42], risalits: [{ at: 23.2, w: 13.0, kind: 'columns' }] },
];
/** Storeys [E], fitted to the OSM ground-floor part (4.17 m) and eaves (17 m). */
const G = 4.17, F1 = 6.1, F2 = 4.9, ENT = 1.83, TOP = G + F1 + F2 + ENT; // 17.0
const BAY = 4.05;
/** How far the risalits stand out of the OSM wall line [E]. */
const PROJ = 0.45;

function materials(k) {
  const K = k.KIND;
  return {
    wall: k.mat(K.plaster, '#B8504A'),
    rustic: k.mat(K.plaster, '#AE4A44', { pattern: k.PATTERN.rustic, param: 42 }),
    plain: k.mat(K.plaster, '#B0504A', { pattern: k.PATTERN.windows, param: 5 * 16 + 9 }),
    yard: k.mat(K.plaster, '#C4A88E', { pattern: k.PATTERN.windows, param: 4 * 16 + 8 }),
    trim: k.mat(K.plaster, '#F2EEE6'),
    stucco: k.mat(K.stone, '#EEEAE2'),
    granite: k.mat(K.stone, '#8C857E', { pattern: k.PATTERN.ashlar, param: 45 }),
    roof: k.mat(K.roof, '#6E7376', { pattern: k.PATTERN.seams, param: 55 }),
    door: k.mat(K.wood, '#4E3424', { pattern: k.PATTERN.planks, param: 14 }),
  };
}

/**
 * The plan path of the street fronts (`LINES` with their risalits, one run after another) and the kind of each
 * run: `'columns'`, `'atlantes'` or null. `planLine` is the kit's.
 */
function frontPath(planLine) {
  const path = [], kinds = [];
  for (const L of LINES) {
    const pts = planLine(L.from, L.to, L.risalits.map((r) => ({ at: r.at, w: r.w, proj: PROJ })));
    const len = Math.hypot(L.to[0] - L.from[0], L.to[1] - L.from[1]);
    const tx = (L.to[0] - L.from[0]) / len, tz = (L.to[1] - L.from[1]) / len;
    for (let i = 0; i < pts.length; i++) {
      if (i === 0 && path.length) continue; // shared corner point
      path.push(pts[i]);
    }
    // a forward run (off the base line) at a risalit's position belongs to that risalit
    for (let i = 0; i + 1 < pts.length; i++) {
      const a = pts[i], b = pts[i + 1];
      const m = [(a[0] + b[0]) / 2 - L.from[0], (a[1] + b[1]) / 2 - L.from[1]];
      const along = m[0] * tx + m[1] * tz, off = -m[0] * tz + m[1] * tx;
      const r = Math.abs(off) > 0.3 && Math.hypot(b[0] - a[0], b[1] - a[1]) > 2 ? L.risalits.find((q) => Math.abs(q.at - along) < 0.5) : null;
      kinds.push(r ? r.kind : null);
    }
  }
  return { path, kinds };
}

/** Is a plan run (by its middle) one of the street fronts or the corner? */
function isStreetRun(mid) {
  return mid[1] > 20 || mid[0] > 39;
}

/**
 * The street fronts as one façade along `LINES` (so the corner closes). Returns the facade result and
 * `kindOf(seg)`: `'columns'`, `'atlantes'` or null for each run of the path.
 */
function fronts(g, k, M) {
  const { path, kinds } = frontPath(k.planLine);
  const kindOf = (seg) => kinds[seg] || null;
  g.mat(M.wall);
  const res = g.facade({
    path,
    y: 0,
    bay: BAY,
    margin: 0.5,
    plinth: { h: 0.5, proj: 0.08, mat: M.granite },
    storeys: [
      { h: G, mat: M.rustic, window: { w: 1.6, h: 2.3, sill: 0.9, keystone: true, bars: [2, 3], lit: 0.45 }, belt: { h: 0.45, proj: 0.2 } },
      { h: F1, mat: M.wall, window: { w: 1.75, h: 3.4, sill: 0.8, surround: 'architrave', pediment: 'segment', bars: [2, 3], lit: 0.35 }, belt: { h: 0.35, proj: 0.15 } },
      { h: F2, mat: M.wall, window: { w: 1.6, h: 2.3, sill: 0.8, surround: 'architrave', keystone: true, bars: [2, 2], lit: 0.3 } },
    ],
    trimMat: M.trim,
    orders: [
      {
        order: 'corinthian', from: 1, to: 2, type: g.near ? 'half' : 'pilaster', d: 0.62, pair: true,
        where: (j, bays, seg) => kindOf(seg) === 'columns' && (j === 0 || j === bays),
      },
      {
        order: 'corinthian', from: 1, to: 2, type: g.near ? 'half' : 'pilaster', d: 0.58,
        where: (j, bays, seg) => kindOf(seg) === 'columns' && j > 0 && j < bays,
      },
    ],
    cornice: { h: ENT, proj: 0.9, entablature: true, modillions: true },
    parapet: g.near ? { type: 'balustrade', h: 1.1, pedestals: true } : { type: 'solid', h: 1.1 },
    each: ({ seg, bay, bays, storey }) => (storey === 0 && kindOf(seg) === 'columns' && bay === (bays - 1) / 2 ? { door: { w: 2.0, h: 3.3, mat: M.door, transom: 0.8 } } : undefined),
  });
  return { res, kindOf };
}

/** Bearded atlantes between the first-floor windows of a risalit run (its frame: x along it, z out). */
function atlantes(g, k, M, seg) {
  if (g.far) return;
  const c = seg.centres, bw = seg.bw;
  if (!c || !c.length) return;
  const xs = [c[0] - bw / 2, ...c.map((x) => x + bw / 2)];
  seg.frame(() => {
    for (const x of xs) {
      // the pillar the figure grows out of: a tapering herm from the belt of the ground floor
      g.mat(M.wall);
      g.box({ w: 0.7, h: 2.6, d: 0.5, x, y: G + 0.45, z: 0.25 });
      g.mat(M.stucco);
      g.push().at(x, G + 0.45 + 2.6 - 1.65, 0.38).scale(1, 1, 0.55);
      // a bearded, muscular atlas at eye level from the pavement: the kit's low detail at near (faces, beards,
      // hands), its cheap figure from the mid level on
      g.figure({ h: 3.3, pose: 'atlas', robe: 'none', build: 'heroic', hair: 'curls', beard: 'short', seed: 3 + Math.round(x) });
      g.pop();
      // the bracket block over the hands, under the belt of the first floor
      g.mat(M.trim);
      g.box({ w: 0.95, h: 0.35, d: 0.7, x, y: G + F1 - 0.35, z: 0.3 });
    }
  });
}

export function build(k, env) {
  const g = k.geo(env);
  const M = materials(k);
  const o = env.outline();

  // the street fronts, and the atlantes on the end risalits of the Nevsky front
  const f = fronts(g, k, M);
  f.res.segments.forEach((sg, i) => {
    if (f.kindOf(i) === 'atlantes') atlantes(g, k, M, sg);
  });

  if (o) {
    // the other outside walls (party walls and the back): plain, with the window pattern; slightly inside the
    // street fronts so the corners close behind their returns
    const ring = o.ring;
    g.mat(M.plain);
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], b = ring[(i + 1) % ring.length];
      const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      if (isStreetRun(mid)) continue; // the street fronts and the corner
      const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz);
      if (L < 0.5) continue;
      g.push().at(a[0], 0, a[1]).rotY((Math.atan2(-dz, dx) * 180) / Math.PI);
      g.quad([0, 0, 0], [L, 0, 0], [L, TOP + 0.4, 0], [0, TOP + 0.4, 0], [[0, 0], [L / BAY, 0], [L / BAY, 4], [0, 4]]);
      g.pop();
    }
    // the courtyards: walls facing in, the ground-floor roof over the covered yard, the flat main roof
    g.mat(M.yard);
    for (const h of o.holes || []) {
      for (let i = 0; i < h.length; i++) {
        const a = h[i], b = h[(i + 1) % h.length];
        const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz);
        if (L < 0.3) continue;
        g.push().at(a[0], 0, a[1]).rotY((Math.atan2(-dz, dx) * 180) / Math.PI);
        // both faces: the hole's winding is not fixed by the data
        g.quad([0, 0, 0], [L, 0, 0], [L, TOP, 0], [0, TOP, 0], [[0, 0], [L / 3.6, 0], [L / 3.6, 4], [0, 4]]);
        g.quad([L, 0, 0], [0, 0, 0], [0, TOP, 0], [L, TOP, 0], [[0, 0], [L / 3.6, 0], [L / 3.6, 4], [0, 4]]);
        g.pop();
      }
    }
    g.mat(M.roof);
    const ground = (o.parts || []).find((p) => p.h < 6);
    if (ground) g.prism({ pts: ground.ring, holes: ground.holes, y0: G - 0.05, y1: G, sides: false, bottom: false });
    const inner = k.offsetPath(ring, true, -0.6);
    g.prism({ pts: inner, holes: o.holes, y0: TOP + 0.3, y1: TOP + 0.4, sides: false, bottom: false });
  }
  return g;
}

/**
 * Walls along the real fronts (with the risalits standing out of the OSM line), the other outside walls, the
 * courtyard walls, and the roof to walk on.
 */
export function collision(c, env) {
  const { path } = frontPath(planLine);
  for (let i = 0; i + 1 < path.length; i++) c.wall(path[i], path[i + 1], 0, TOP + 1.5);
  const o = env && env.outline ? env.outline() : null;
  if (!o) return;
  const ring = o.ring;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    if (!isStreetRun([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2])) c.wall(a, b, 0, TOP + 0.4);
  }
  for (const h of o.holes || []) c.ring(h, 0, TOP + 0.4);
  c.floor(ring, TOP + 0.4, o.holes);
}
