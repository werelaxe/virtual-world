/**
 * Строгановский дворец (F. B. Rastrelli, 1753–1754, Baroque), Nevsky 17 at the Moika. Dossier:
 * docs/style/landmarks.md §4.3 (row `stroganov-palace`): pink `#E3A6A0` with white trim, two storeys over a low
 * ground floor. In the centre of each street front an arched gateway between paired columns, above them a
 * broken pediment with the Stroganov arms held by two sables; window frames with lion masks and cupids.
 *
 * Built on the OSM outline (74.7 × 66.3 m round a courtyard). Proportions [E]: rusticated ground floor 4.4 m,
 * piano nobile 6.2 m, upper storey 4.6 m, entablature 1.4 m; Corinthian pilasters through the two upper
 * storeys at every bay; a central risalit of three bays on each street front with coupled columns; hipped roof.
 * The masks and cupids of the window frames are read as keystones and aprons.
 *
 * Local frame: origin = the middle of the Nevsky front on the building line, facing 13.4 (+z = out onto
 * Nevsky, +x = towards the Moika and the Green Bridge; the Moika front runs back from x = 36.7).
 */
import { hipBand } from '../../../world/landmark/ext/nevsky/roof.js';
import { offsetPath, planLine } from '../../../world/landmark/kit/facade.js';

export const meta = {
  id: 'stroganov-palace',
  name: 'Строгановский дворец',
  replaces: [-1028087],
  at: { e: 274.33, n: -349.82 },
  facing: 13.4,
  ground: 'curb',
  radius: 50,
  height: 24,
  flood: { color: '#FFE4C4', strength: 1.0 },
  studio: { detail: [0, 9, 2, 30, 20, 8] },
};

const OSM_ID = -1028087;
const NEVSKY = [[-36.68, 0.03], [36.69, -0.02]];
const MOIKA = [[36.69, -0.02], [38.02, -50.9]];
const LEVEL = { ground: 4.4, nobile: 6.2, upper: 4.6, cornice: 1.4, roof: 3.2 };
const WALL = LEVEL.ground + LEVEL.nobile + LEVEL.upper;
const EAVE = WALL + LEVEL.cornice;
const RIS = { nevsky: { w: 15.6, proj: 0.9 }, moika: { w: 14.4, proj: 0.8 } };

function materials(k) {
  const K = k.KIND;
  return {
    wall: k.mat(K.plaster, '#E3A6A0'),
    rustic: k.mat(K.plaster, '#DC9C95', { pattern: k.PATTERN.rustic, param: 44 }),
    trim: k.mat(K.plaster, '#F5F1E8'),
    court: k.mat(K.plaster, '#DDA59E'),
    plinth: k.M.graniteGreyRough || k.mat(K.stone, '#8A847E'),
    roof: k.mat(K.roof, '#6A706E', { pattern: k.PATTERN.seams, param: 55 }),
    gold: k.M.gold,
    door: k.mat(K.wood, '#4A3426'),
  };
}

/** The two street fronts with their risalits, as one path (left to right seen from the street). */
function streetPath() {
  const n = planLine(NEVSKY[0], NEVSKY[1], [{ at: Math.hypot(NEVSKY[1][0] - NEVSKY[0][0], NEVSKY[1][1] - NEVSKY[0][1]) / 2, ...RIS.nevsky }]);
  const m = planLine(MOIKA[0], MOIKA[1], [{ at: Math.hypot(MOIKA[1][0] - MOIKA[0][0], MOIKA[1][1] - MOIKA[0][1]) / 2, ...RIS.moika }]);
  return [...n, ...m.slice(1)];
}
/** Segment indices of the two risalit fronts in `streetPath()`. */
const RIS_SEGS = [2, 7];

function windowSpecs(M) {
  return {
    ground: { w: 1.5, h: 1.9, sill: 1.5, head: 'segment', rise: 0.25, bars: [2, 2], lit: 0.4, surround: false, keystone: true },
    nobile: { w: 1.8, h: 3.4, sill: 1.0, head: 'segment', rise: 0.3, bars: [2, 4], lit: 0.5, surround: { type: 'eared', w: 0.22 }, keystone: true, apron: { h: 0.55 }, pediment: { type: 'segment', h: 0.22, proj: 0.16, gap: 0.35 } },
    upper: { w: 1.7, h: 2.5, sill: 0.95, head: 'segment', rise: 0.25, bars: [2, 3], lit: 0.45, surround: { type: 'band', w: 0.18 }, keystone: true },
  };
}

function streetFronts(g, k, M) {
  const W = windowSpecs(M);
  const path = streetPath();
  const isRis = (seg) => RIS_SEGS.includes(seg);
  const f = g.facade({
    path,
    y: 0,
    bay: 4.3,
    margin: 1.2,
    plinth: { h: 0.5, proj: 0.08, mat: M.plinth },
    segments: { 2: { bays: 3, margin: 0.9 }, 7: { bays: 3, margin: 0.9 } },
    storeys: [
      { h: LEVEL.ground - 0.5, mat: M.rustic, window: W.ground, belt: { h: 0.45, proj: 0.16 } },
      { h: LEVEL.nobile, mat: M.wall, window: W.nobile },
      { h: LEVEL.upper, mat: M.wall, window: W.upper },
    ],
    trimMat: M.trim,
    orders: [
      { order: 'corinthian', from: 1, to: 2, type: 'pilaster', d: 0.62, where: (j, bays, seg) => !(isRis(seg) && (j === 1 || j === 2)) },
      { order: 'corinthian', from: 1, to: 2, type: 'column', d: 0.66, pair: true, gap: 0.5, where: (j, bays, seg) => isRis(seg) && (j === 1 || j === 2) },
      { order: 'tuscan', from: 0, to: 0, type: 'column', d: 0.55, pair: true, gap: 0.42, where: (j, bays, seg) => isRis(seg) && (j === 1 || j === 2) },
    ],
    cornice: { h: LEVEL.cornice, proj: 0.95, entablature: true, dentils: true },
    each: ({ seg, bay, storey }) => {
      if (!isRis(seg) || bay !== 1) return undefined;
      if (storey === 0) return { door: { w: 3.2, h: LEVEL.ground - 0.75, head: 'round', leaves: 2, transom: 0, mat: M.door, panels: [1, 3], keystone: true } };
      if (storey === 1) return { ...W.nobile, w: 2.3, h: 4.1, head: 'round', sill: 0.7, pediment: false, apron: false };
      return { ...W.upper, w: 2.0, h: 2.4 };
    },
  });
  // the centrepieces: balcony over the gate, broken pediment with the arms and two sables
  for (const si of RIS_SEGS) {
    const s = f.segments[si];
    if (!s || !s.bays) continue;
    const cx = s.centres[1];
    s.frame(() => centrepiece(g, k, M, cx, f.top));
  }
  return f;
}

function centrepiece(g, k, M, cx, top) {
  g.mat(M.trim);
  // balcony slab on the ground-floor columns
  g.box({ w: 4.2, h: 0.32, d: 1.3, x: cx, y: LEVEL.ground - 0.05, z: 0.65 });
  if (!g.far) g.balustrade({ w: 4.0, x: cx, z: 1.2, y: LEVEL.ground + 0.27, h: 0.95, pedestals: 2 });
  // broken segmental pediment: two raking halves with the arms in the gap
  const w = 9.6, rise = 2.1, y = top, z = 0.95;
  const n = g.seg(8, 4);
  for (const side of [-1, 1]) {
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n; // from the end inwards
      const u = 0.5 - 0.32 * t; // fraction of the half width from the middle
      const x = side * u * w;
      const yy = y + rise * (1 - (2 * u) * (2 * u));
      pts.push([x, yy]);
    }
    const path = side < 0 ? pts : pts.slice().reverse();
    g.push().at(cx, 0, 0);
    if (!g.far) g.sweepV({ path, profile: [[0, 0], [0.3, 0], [0.3, 0.32], [0.12, 0.45], [0, 0.45]], z, caps: true });
    // tympanum piece
    g.extrude({ pts: [[side * 0.5 * w, y], ...pts.map((p) => [p[0], p[1] - 0.05]).slice(1), [pts[pts.length - 1][0], y]], z0: z - 0.6, z1: z - 0.05 });
    g.pop();
  }
  // the arms: a cartouche shield under a crown
  g.push().at(cx, y, z - 0.1);
  g.extrude({ pts: shield(2.3, 2.8), z0: -0.2, z1: 0.25 });
  g.mat(M.gold);
  g.push().at(0, 2.85, 0);
  g.torus({ R: 0.62, r: 0.08, y: 0 });
  for (let i = 0; i < 5; i++) {
    const a = ((i - 2) / 4) * 1.6;
    g.ball({ r: 0.11, x: Math.sin(a) * 0.62, y: 0.4, z: Math.cos(a) * 0.35 });
  }
  g.pop();
  // the sables, sitting on the raking halves and holding the shield
  g.mat(M.trim);
  for (const side of [-1, 1]) {
    g.push().at(side * 2.05, 0.75, 0.1).rotY(-side * 60);
    const draw = () => g.lion({ h: 1.15, pose: 'sit', mane: false });
    if (g.near) draw();
    else g.withLod('far', draw);
    g.pop();
  }
  g.pop();
}

/** A cartouche shield, front view, foot at y = 0. */
function shield(w, h) {
  const pts = [];
  const n = 10;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const a = Math.PI * (1 - t);
    pts.push([Math.cos(a) * w / 2, h * 0.38 - Math.sin(a) * h * 0.38]);
  }
  pts.push([w / 2, h * 0.92], [w * 0.2, h], [0, h * 0.9], [-w * 0.2, h], [-w / 2, h * 0.92]);
  return pts.map((p) => [p[0], p[1]]);
}

/** Sides to the neighbours and the courtyard: plain pink fronts, shader windows. */
function otherFronts(g, k, M, o) {
  if (!o) return;
  const ring = o.ring;
  // the ring from the Moika end round the back to the Nevsky corner (everything but the two street fronts)
  const i0 = ring.findIndex((p) => Math.abs(p[0] - MOIKA[1][0]) < 0.5 && Math.abs(p[1] - MOIKA[1][1]) < 0.5);
  const i1 = ring.findIndex((p) => Math.abs(p[0] - NEVSKY[0][0]) < 0.5 && Math.abs(p[1] - NEVSKY[0][1]) < 0.5);
  const back = [];
  if (i0 >= 0 && i1 >= 0) for (let i = i0; ; i = (i + 1) % ring.length) {
    back.push(ring[i]);
    if (i === i1) break;
  }
  g.withLod('far', () => {
    g.mat(M.court);
    const storeys = [{ h: LEVEL.ground, window: { w: 1.4, h: 1.8, sill: 1.4 } }, { h: LEVEL.nobile, window: { w: 1.6, h: 3.0, sill: 1.0 } }, { h: LEVEL.upper + LEVEL.cornice, window: { w: 1.5, h: 2.3, sill: 0.9 } }];
    if (back.length > 1) g.facade({ path: back, y: 0, bay: 4.3, storeys, trimMat: M.trim, cornice: { h: 0.6, proj: 0.4 } });
    for (const h of o.holes) g.facade({ path: h, closed: true, y: 0, bay: 3.8, storeys, trimMat: M.trim, cornice: { h: 0.5, proj: 0.3 } });
  });
}

function roof(g, k, M, o) {
  if (!o) return;
  g.mat(M.roof);
  const ridge = offsetPath(o.ring, true, -6.4);
  hipBand(g, o.ring, ridge, EAVE - 0.02, EAVE + LEVEL.roof);
  for (const h of o.holes) hipBand(g, h, ridge, EAVE - 0.6, EAVE + LEVEL.roof);
}

export function build(k, env) {
  const g = k.geo(env);
  const M = materials(k);
  const o = env.outline(OSM_ID);
  streetFronts(g, k, M);
  otherFronts(g, k, M, o);
  roof(g, k, M, o);
  return g;
}
