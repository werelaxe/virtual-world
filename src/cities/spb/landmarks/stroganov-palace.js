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
 * The court (after three photographs of its western wall, Commons, category "Sphinxes in Stroganov Palace"): smooth
 * pale pink plaster on a plinth of rough grey limestone, tall round-headed windows with dark brown frames and a fan of
 * bars in the head, white reveals and thin white sills; the ground floor of the other walls is rusticated, its joints
 * white. In the middle of the western wall, between the two sphinxes (stroganov-sphinxes.js), the entrance: a double
 * door of dark brown panels under a fanlight, a wrought lantern on a scrolled bracket on either side. The windows of
 * the upper floors are not in the pictures and follow the street fronts without their masks [E].
 *
 * Local frame: origin = the middle of the Nevsky front on the building line, facing 13.4 (+z = out onto
 * Nevsky, +x = towards the Moika and the Green Bridge; the Moika front runs back from x = 36.7).
 */
import { hipBand } from '../../../world/landmark/ext/nevsky/roof.js';
import { arcBand, fan, smoothPath } from '../../../world/landmark/ext/south-west/fanlight.js';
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
    courtRustic: k.mat(K.plaster, '#DBA59D', { pattern: k.PATTERN.rustic, param: 40 }),
    limestone: k.mat(K.porous || K.stone, '#A79E8C', { pattern: k.PATTERN.ashlar, param: 30 }),
    frame: k.mat(K.wood, '#3A2D27'),
    iron: k.mat(K.flat, '#17181A'),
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
  const far = g.far; // (inside `withLod` the level reads far)
  g.withLod('far', () => {
    g.mat(M.court);
    const storeys = [{ h: LEVEL.ground, window: { w: 1.4, h: 1.8, sill: 1.4 } }, { h: LEVEL.nobile, window: { w: 1.6, h: 3.0, sill: 1.0 } }, { h: LEVEL.upper + LEVEL.cornice, window: { w: 1.5, h: 2.3, sill: 0.9 } }];
    if (back.length > 1) g.facade({ path: back, y: 0, bay: 4.3, storeys, trimMat: M.trim, cornice: { h: 0.6, proj: 0.4 } });
    if (far) for (const h of o.holes) g.facade({ path: h, closed: true, y: 0, bay: 3.8, storeys, trimMat: M.trim, cornice: { h: 0.5, proj: 0.3 } });
  });
  if (!far) for (const h of o.holes) court(g, k, M, h);
}

/** The middle of the western wall of the court, where the entrance is. */
const ENTRANCE = [14.42, -16.72];
const REVEAL = 0.26;

/** The walls of the court with their cut windows, the plinth and the string courses. */
function court(g, k, M, ring) {
  if (!ring.length) return;
  const n = ring.length, found = ring.findIndex((a, i) => Math.hypot((a[0] + ring[(i + 1) % n][0]) / 2 - ENTRANCE[0], (a[1] + ring[(i + 1) % n][1]) / 2 - ENTRANCE[1]) < 1), west = found < 0 ? 0 : found;
  const ground = { w: 1.5, h: 2.75, sill: 0.8, head: 'round', reveal: REVEAL, frame: 0.1, bars: [2, 2], lit: 0.4, surround: { type: 'band', w: 0.1, proj: 0.025 }, frameMat: M.frame };
  const nobile = { w: 1.6, h: 3.2, sill: 1.1, head: 'segment', rise: 0.22, frame: 0.09, bars: [2, 4], lit: 0.45, surround: { type: 'architrave', w: 0.18 }, frameMat: M.frame, pediment: { type: 'cornice', h: 0.16, proj: 0.16, gap: 0.2, brackets: false } };
  const upper = { w: 1.5, h: 2.2, sill: 1.0, frame: 0.09, bars: [2, 3], lit: 0.45, surround: { type: 'band', w: 0.16 }, frameMat: M.frame };
  const narrow = { ...ground, w: 1.36, h: 2.68 };
  // the western wall with its return is smooth, the others are rusticated below: two runs that meet half a metre round the corner
  const at = (i) => ring[(i + 2 * n) % n], [p, q] = [at(west + 1), at(west + 2)], L = Math.hypot(q[0] - p[0], q[1] - p[1]), joint = [p[0] + ((q[0] - p[0]) * 0.5) / L, p[1] + ((q[1] - p[1]) * 0.5) / L];
  const run = (path, mat, extra) => g.facade({
    path, y: 0, bay: 3.7, margin: 0.5,
    plinth: { h: 0.55, proj: 0.07, mat: M.limestone },
    storeys: [
      { h: LEVEL.ground - 0.55, mat, window: ground, belt: { h: 0.32, proj: 0.12 } },
      { h: LEVEL.nobile, mat: M.court, window: nobile, belt: { h: 0.2, proj: 0.08 } },
      { h: LEVEL.upper + LEVEL.cornice - 0.6, mat: M.court, window: upper },
    ],
    trimMat: M.trim,
    cornice: { h: 0.6, proj: 0.42 },
    ...extra,
  });
  const smooth = run([at(west - 1), at(west), p, joint], M.court, {
    segments: { 1: { bays: 3, margin: 0 }, 2: { blank: true } },
    // (the entrance is drawn by `entrance`: the door starts at the pavement, below the plinth)
    each: ({ seg, bay, storey }) => (seg !== 1 || storey ? undefined : bay === 1 ? null : narrow),
  });
  const rest = [joint];
  for (let i = 2; i < n; i++) rest.push(at(west + i));
  const others = run(rest, M.courtRustic), door = smooth.segments[1];
  if (g.mid) {
    door.frame(() => g.mat(M.frame).box({ w: 2.3, h: 4.0, d: 0.1, x: door.len / 2, y: 0, z: 0.05, open: 'bk' }));
    return;
  }
  // the fans of the round heads
  const fans = [ground, narrow].map((w) => [g.part((p) => fan(p, M.frame, w.w - 0.2)), 0.55 + w.sill + w.h - w.w / 2]);
  for (const s of [...smooth.segments, ...others.segments]) s.frame(() => {
    const [part, y] = fans[s === door ? 1 : 0];
    s.centres.forEach((x, i) => { if (s !== door || i !== 1) g.put(part, x, y, 0.045 - REVEAL); });
    if (s === door) {
      entrance(g, k, M, s.len / 2);
      // the downpipe in the corner
      g.mat(M.court).tube({ path: [[s.len - 0.16, WALL + 0.6, 0.12], [s.len - 0.16, 0.42, 0.12], [s.len - 0.16, 0.26, 0.2], [s.len - 0.16, 0.2, 0.34]], r: 0.065, segments: 8 });
      for (const y of [1.2, 3.6, 6.4, 9.2, 12]) g.box({ w: 0.17, h: 0.05, d: 0.2, x: s.len - 0.16, y, z: 0.1, open: 'k' });
    }
  });
}

/** The entrance from the court: the panelled door under its fanlight in a wooden case, and the two lanterns. */
function entrance(g, k, M, x) {
  const W = 2.44, H = 4.02, LEAF = 2.72;
  g.push().at(x, 0, 0);
  // the case stands on the wall, its arch on top of it: the void behind is a dark pane
  g.mat(M.frame);
  for (const s of [-1, 1]) g.box({ w: 0.2, h: LEAF, d: 0.18, x: (s * (W - 0.2)) / 2, z: 0.09, open: 'bk' });
  g.box({ w: W + 0.16, h: 0.2, d: 0.24, y: LEAF, z: 0.12, open: 'k' }).box({ w: W + 0.06, h: 0.09, d: 0.2, y: LEAF - 0.09, z: 0.1, open: 'k' });
  g.mat({ ...k.M.glass, aux: g.litAux(0.8) });
  const R = W / 2, y = LEAF + 0.2, n = 16;
  for (let i = 0; i < n; i++) { const a = (i * Math.PI) / n, b = ((i + 1) * Math.PI) / n; g.quad([0, y, 0.03], [Math.cos(a) * R, y + Math.sin(a) * (H - y), 0.03], [Math.cos(b) * R, y + Math.sin(b) * (H - y), 0.03], [0, y, 0.03]); }
  g.push().at(0, y, 0.05).scale(1, (H - y) / R, 1);
  fan(g, M.frame, W - 0.26);
  g.pop();
  g.mat(M.trim).push().at(0, y, 0.045).scale(1, (H - y) / R, 1);
  arcBand(g, R, R + 0.12, 0, n);
  g.pop();
  // two leaves: a pane above, two panels below
  for (const s of [-1, 1]) {
    const lw = (W - 0.4) / 2, cx = (s * lw) / 2;
    g.mat(M.frame).box({ w: lw - 0.012, h: LEAF - 0.1, d: 0.06, x: cx, y: 0.01, z: 0.05, open: 'bk' });
    g.mat({ ...k.M.glass, aux: g.litAux(0.6) }).box({ w: lw * 0.56, h: 1.22, d: 0.01, x: cx, y: 1.2, z: 0.084, open: 'k' });
    g.mat(M.frame);
    for (const [px, py, w, h] of [[0, 1.13, lw * 0.7, 0.07], [0, 2.42, lw * 0.7, 0.07], [-lw * 0.32, 1.2, 0.06, 1.22], [lw * 0.32, 1.2, 0.06, 1.22]]) g.box({ w, h, d: 0.035, x: cx + px, y: py, z: 0.095, open: 'k' });
    for (const [py, h] of [[0.16, 0.42], [0.68, 0.36]]) g.box({ w: lw * 0.62, h, d: 0.03, x: cx, y: py, z: 0.09, open: 'k' }).box({ w: lw * 0.46, h: h - 0.14, d: 0.02, x: cx, y: py + 0.07, z: 0.115, open: 'k' });
    g.mat(M.gold).box({ w: 0.035, h: 0.24, d: 0.03, x: s * 0.06, y: 1.0, z: 0.1 });
    lantern(g, k, M, s * 1.62);
  }
  g.pop();
}

/** A wrought lantern hanging from a bracket of scrolls on the wall at `x`. */
function lantern(g, k, M, x) {
  g.push().at(x, 3.05, 0).mat(M.iron);
  const T = (path, r) => g.tube({ path: path.length > 3 ? smoothPath(path, 3) : path, r, segments: 5 });
  g.box({ w: 0.07, h: 0.86, d: 0.03, y: -0.1, z: 0.015, open: 'k' });
  T([[0, 0.7, 0.02], [0, 0.74, 0.35], [0, 0.68, 0.62], [0, 0.55, 0.66], [0, 0.5, 0.57], [0, 0.57, 0.52]], 0.016);
  T([[0, 0.02, 0.02], [0, 0.1, 0.2], [0, 0.3, 0.3], [0, 0.5, 0.26], [0, 0.56, 0.14], [0, 0.46, 0.09], [0, 0.4, 0.16]], 0.014);
  T([[0, 0.69, 0.55], [0, 0.4, 0.55]], 0.008);
  // the cage: six panes between ribs, a dome of scrolls over it, a knob with leaves under it
  g.at(0, -0.22, 0.55);
  g.mat({ ...k.M.lamp, aux: g.litAux(1) }).lathe({ profile: [[0.035, 0.08], [0.035, 0.3], [0.012, 0.34]], segments: 6 });
  g.mat(M.iron);
  g.lathe({ profile: [[0.012, -0.12], [0.035, -0.08], [0.02, -0.04], [0.06, 0], [0.13, 0.03], [0.14, 0.05], [0.12, 0.06]], segments: 8, capTop: true });
  g.lathe({ profile: [[0.15, 0.44], [0.17, 0.46], [0.15, 0.49], [0.08, 0.55], [0.04, 0.62], [0.05, 0.65], [0.01, 0.68]], segments: 8, capTop: true });
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3, c = Math.cos(a), s = Math.sin(a);
    T([[c * 0.12, 0.05, s * 0.12], [c * 0.155, 0.45, s * 0.155]], 0.009);
    T([[c * 0.155, 0.46, s * 0.155], [c * 0.21, 0.5, s * 0.21], [c * 0.19, 0.55, s * 0.19], [c * 0.15, 0.52, s * 0.15]], 0.007);
  }
  g.pop();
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
