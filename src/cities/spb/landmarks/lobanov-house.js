/**
 * The house of Prince Lobanov-Rostovsky, «дом со львами» (Admiralteysky Prospect 12, A. Montferrand, 1817–1820): the triangular block between the
 * Admiralty, Voznesensky Prospect and St Isaac's Cathedral whose portico the lions of `lobanov-lions` guard.
 *
 * After six photographs (Commons, category "Lobanov-Rostovsky Residence"): yellow plaster with white trim on a plinth of
 * brown-pink granite; the ground floor in bands with round-headed windows in dark brown frames; a string course and over it
 * a pedestal course with a dark sill, which turns into balusters under the columns; tall windows under little pediments on
 * brackets, small square ones over them; an entablature the whole house round, with griffins and wreaths in the frieze (drawn as wreaths
 * and scrolls); a steep skirt of green sheet iron with a railing on its edge. Towards the Admiralty and towards the cathedral
 * a portico of eight Corinthian columns stands on an arcade one can walk through, and carries the arms of the prince held by two
 * winged Glories; the corner blocks of these two fronts have two columns between piers. The corners of the triangle are cut off
 * and carry one window with a balcony. The columns stand on dark bases. The middle of the front on Voznesensky Prospect has columns too.
 *
 * Real data: the OSM outline (relation 3077276; every step of the plan below is a corner of it). Heights [E], in the proportions of the
 * photographs: string course 5.2 m, columns 7.8 m, eaves 16.1 m, ridge 19.6 m.
 *
 * Local frame: origin = the middle of the edge of the northern portico, +z = into Admiralteysky Prospect (azimuth 322.4),
 * +x = along that front towards the cathedral.
 */
import { hipBand } from '../../../world/landmark/ext/nevsky/roof.js';
import { arcBand, archway, fan } from '../../../world/landmark/ext/south-west/fanlight.js';

export const meta = {
  id: 'lobanov-house',
  name: 'Дом Лобанова-Ростовского',
  replaces: [-3077276],
  at: { e: -462.585, n: -411.885 },
  facing: 322.4,
  ground: 'curb',
  radius: 75,
  height: 22.5,
  flood: { color: '#FFE4BC', strength: 0.95 },
  studio: { detail: [0, 7, 0, 34, 20, 8] },
};

/** The footprint, left to right seen from outside, from the corner at Voznesensky Prospect: `[x, z]`. */
const RING = [
  [-48.51, -3.67], [-33, -3.67], [-33, -4.83], [-11.93, -4.83], [-11.93, 0], [11.93, 0], [11.93, -4.83], [33.08, -4.83], [33.08, -3.63], [46.77, -3.63],
  [46.68, -17.24], [45.28, -17.24], [45.09, -47.7], [48.81, -47.7], [48.67, -71.72], [44.94, -71.72], [44.75, -102.19], [46.15, -102.19], [46.06, -117.65],
  [39.2, -119.35], [30.08, -108.13], [31.33, -107.12], [2.71, -71.87], [1.55, -72.83], [-13.16, -54.72], [-12, -53.77], [-40.45, -18.75], [-41.69, -19.77], [-50.74, -8.63],
];
/** The corners of the two porticoes in `RING`: the wall behind runs straight from the first to the last of each. */
const PORTICO = [[3, 4, 5, 6], [12, 13, 14, 15]];
const COURTS = [
  [[32.61, -21.73], [9.36, -20.96], [8.54, -45.77], [31.8, -46.55]],
  [[-3.12, -24.66], [-15.69, -24.72], [-3.95, -39.57]],
];
/** Heights from the pavement. */
const Y = { plinth: 1.15, belt: 4.85, band: 5.2, floor: 6.1, upper: 10.7, wall: 13.9, eaves: 16.1, skirt: 17.15, ridge: 19.6 };
const RECESS = 0.95, COL = 0.82;

/**
 * What stands on each wall of the house without its porticoes, by the index of its first corner in `RING`:
 * `n` windows; `col` columns between two piers `pier` wide, the wall behind them set back; `balcony` under the windows.
 */
const WALLS = {
  0: { n: 3, col: 1, pier: 2.7 }, 2: { n: 7 }, 3: { n: 7, porch: true }, 6: { n: 7 }, 8: { n: 3, col: 1, pier: 1.95 },
  9: { n: 3, col: 1, pier: 1.95 }, 11: { n: 10 }, 12: { n: 7, porch: true }, 15: { n: 10 }, 17: { n: 3, col: 1, pier: 2.7 },
  18: { n: 1, balcony: true }, 19: { n: 3, balcony: true }, 21: { n: 15 }, 23: { n: 7, col: 1, pier: 1.6 }, 25: { n: 15 }, 27: { n: 3, balcony: true }, 28: { n: 1, balcony: true },
};

/** The run of walls without the porticoes: `[{ a, b, spec }]`. */
function walls() {
  const out = [], n = RING.length;
  for (let i = 0; i < n; i++) {
    const p = PORTICO.find((q) => q[0] === i), j = p ? p[3] : (i + 1) % n;
    out.push({ a: RING[i], b: RING[j], spec: WALLS[i] || {} });
    if (p) i = p[3] - 1;
  }
  return out;
}

function materials(k) {
  const K = k.KIND;
  const wall = '#E4BE62';
  return {
    wall: k.mat(K.plaster, wall),
    rustic: k.mat(K.plaster, wall, { pattern: k.PATTERN.rustic, param: 48 }),
    trim: k.mat(K.plaster, '#F3EFE6'),
    frieze: k.mat(K.plaster, '#EBDCB2'),
    granite: k.mat(K.stone, '#8C6A60', { pattern: k.PATTERN.ashlar, param: 58 }),
    dark: k.mat(K.stone, '#5B5653'),
    roof: k.mat(K.roof, '#4F8C78', { pattern: k.PATTERN.seams, param: 60 }),
    frame: k.mat(K.wood, '#4A3226'),
    iron: k.mat(K.flat, '#1B1D1E'),
    court: k.mat(K.plaster, '#DAB96C'),
    glass: k.M.glass,
  };
}

const ARCHED = (M) => ({ w: 1.35, h: 2.62, sill: 0.62, head: 'round', reveal: 0.32, frame: 0.1, bars: [2, 2], lit: 0.45, surround: false, sillStone: true, frameMat: M.frame });
const TALL = (M) => ({ w: 1.42, h: 2.75, sill: 0.3, reveal: 0.24, frame: 0.09, bars: [2, 4], lit: 0.5, surround: { type: 'architrave', w: 0.2, proj: 0.08 }, pediment: { type: 'triangle', h: 0.15, proj: 0.24, gap: 0.24 }, frameMat: M.frame });
const SMALL = (M) => ({ w: 1.2, h: 1.62, sill: 0.8, reveal: 0.22, frame: 0.09, bars: [2, 2], lit: 0.4, surround: { type: 'band', w: 0.17, proj: 0.05 }, frameMat: M.frame });

export function build(k, env) {
  const g = k.geo(env), M = materials(k), W = walls(), n = W.length;
  // ground floor, on the granite: straight runs, the walls behind the porticoes among them
  const low = W.map((w) => w.a);
  const margin = (w) => (w.spec.col ? w.spec.pier * 0.72 : 0.6);
  const arched = ARCHED(M);
  const f = g.facade({
    path: low, closed: true, y: 0,
    plinth: { h: Y.plinth, proj: 0.12, mat: M.granite },
    segments: Object.fromEntries(W.map((w, i) => [i, w.spec.n ? { bays: w.spec.n, margin: margin(w) } : { blank: true }])),
    storeys: [{ h: Y.belt - Y.plinth, mat: M.rustic, window: arched }],
    trimMat: M.dark,
    each: ({ seg, bay, bays }) => (W[seg].spec.porch && bay === (bays - 1) / 2 ? { door: { w: 1.9, h: 3.35, head: 'round', leaves: 2, transom: 1, y: 0.02, mat: M.frame, panels: [1, 3], reveal: 0.35 } } : undefined),
  });
  if (g.near) {
    const part = g.part((p) => fan(p, M.frame, arched.w - 0.2));
    f.segments.forEach((s, i) => s.frame(() => s.centres.forEach((x, j) => { if (!W[i].spec.porch || j !== (s.bays - 1) / 2) g.put(part, x, Y.plinth + arched.sill + arched.h - arched.w / 2, 0.045 - arched.reveal); })));
  }
  courses(g, k, M);
  // the two storeys over it: the plan with the wall set back behind the columns
  const high = [], specs = {};
  for (const w of W) {
    const s = w.spec, L = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]), t = [(w.b[0] - w.a[0]) / L, (w.b[1] - w.a[1]) / L], at = (x, z) => [w.a[0] + t[0] * x - t[1] * z, w.a[1] + t[1] * x + t[0] * z];
    if (!s.col) { specs[high.length] = s.n ? { bays: s.n, margin: 0.6 } : { blank: true }; high.push(w.a); continue; }
    for (const [i, p] of [w.a, at(s.pier, 0), at(s.pier, -RECESS), at(L - s.pier, -RECESS), at(L - s.pier, 0)].entries()) { specs[high.length] = i === 2 ? { bays: s.n, margin: 0 } : { blank: true }; high.push(p); }
    niche(g, M, w, L, s);
  }
  g.facade({
    path: high, closed: true, y: Y.floor, segments: specs, trimMat: M.trim,
    storeys: [{ h: Y.upper - Y.floor, mat: M.wall, window: TALL(M) }, { h: Y.wall - Y.upper, mat: M.wall, window: SMALL(M) }],
  });
  g.mat(M.trim).entablature({ path: RING, closed: true, y: Y.wall, h: Y.eaves - Y.wall, order: 'corinthian', proj: 0.95, friezeMat: M.frieze, dentils: 'flat', modillions: true });
  if (g.near) frieze(g, k, M);
  for (const p of PORTICO) portico(g, k, M, p.map((i) => RING[i]));
  roof(g, k, M);
  for (const w of W) if (w.spec.balcony && !g.far) balcony(g, k, M, w);
  courts(g, k, M);
  return g;
}

/** The string course over the ground floor and the pedestal course above it, round the porticoes too. */
function courses(g, k, M) {
  g.mat(M.trim).sweep({ path: RING, closed: true, y: Y.belt, profile: g.far ? [[0, 0], [0.2, 0.12], [0.2, 0.35], [0, 0.35]] : [[0, 0], [0.05, 0], [0.05, 0.09], [0.12, 0.13], [0.24, 0.19], [0.24, 0.29], [0.16, 0.35], [0, 0.35]] });
  g.mat(M.wall).sweep({ path: RING, closed: true, y: Y.band, profile: [[0, 0], [0, Y.floor - Y.band]] });
  if (g.far) return;
  g.mat(M.dark).sweep({ path: RING, closed: true, y: Y.floor - 0.12, profile: [[0, 0], [0.09, 0.02], [0.09, 0.1], [0, 0.12]] });
  if (!g.near) return;
  // white lists frame the panels of the pedestal course
  g.mat(M.trim);
  g.sweep({ path: RING, closed: true, y: Y.band + 0.04, profile: [[0, 0], [0.035, 0], [0.035, 0.09], [0, 0.09]] });
  g.sweep({ path: RING, closed: true, y: Y.floor - 0.25, profile: [[0, 0], [0.035, 0], [0.035, 0.12], [0, 0.12]] });
}

/** Two (or more) columns between the piers of a corner block, with balusters between their pedestals. */
function niche(g, M, w, L, s) {
  const deg = (Math.atan2(-(w.b[1] - w.a[1]), w.b[0] - w.a[0]) * 180) / Math.PI, x0 = s.pier, x1 = L - s.pier, bw = (x1 - x0) / s.n;
  g.push().at(w.a[0], 0, w.a[1]).rotY(deg);
  // the floor and the ceiling of the recess
  g.mat(M.trim).quad([x0, Y.floor, 0], [x1, Y.floor, 0], [x1, Y.floor, -RECESS], [x0, Y.floor, -RECESS]);
  g.ao(0.6).quad([x0, Y.wall, -RECESS], [x1, Y.wall, -RECESS], [x1, Y.wall, 0], [x0, Y.wall, 0]).ao(1);
  for (let j = 0; j <= s.n; j++) {
    const end = j === 0 || j === s.n, x = x0 + j * bw;
    if (end && g.far) continue;
    if (end) g.mat(M.trim).pilaster({ order: 'corinthian', x: j ? x - COL * 0.4 : x + COL * 0.4, y: Y.floor, z: -RECESS, h: Y.wall - Y.floor, w: COL * 0.8, proj: 0.16 });
    else g.mat(M.trim).column({ order: 'corinthian', x, y: Y.floor, z: -COL * 0.66, h: Y.wall - Y.floor, d: COL, baseMat: M.dark });
  }
  if (!g.far) for (let j = 0; j < s.n; j++) balusters(g, M, x0 + (j + 0.5) * bw, bw - 0.95);
  g.pop();
}

/** A panel of the pedestal course opened into balusters, `w` wide round `x` in the plane of the wall. */
function balusters(g, M, x, w) {
  const y0 = Y.band + 0.14, h = Y.floor - 0.26 - y0;
  g.mat({ ...M.dark, ao: 0.5 }).quad([x - w / 2, y0, 0.012], [x + w / 2, y0, 0.012], [x + w / 2, y0 + h, 0.012], [x - w / 2, y0 + h, 0.012]);
  g.mat(M.trim);
  if (g.mid) { g.quad([x - w / 2, y0, 0.03], [x + w / 2, y0, 0.03], [x + w / 2, y0 + h, 0.03], [x - w / 2, y0 + h, 0.03]); return; }
  const n = Math.max(3, Math.round(w / 0.27));
  const one = g.part((p) => p.lathe({ profile: [[0.07, 0], [0.07, 0.05], [0.035, 0.1], [0.075, 0.22], [0.075, 0.28], [0.035, h * 0.72], [0.035, h * 0.86], [0.065, h * 0.9], [0.065, h]], segments: 6 }));
  for (let i = 0; i < n; i++) g.put(one, x - w / 2 + ((i + 0.5) * w) / n, y0, 0.07);
}

/** Wreaths between pairs of scrolls (griffins in the original) along the frieze. */
function frieze(g, k, M) {
  const h = Y.eaves - Y.wall, [a, fr] = [0.3, 0.33], y = Y.wall + h * (a + fr / 2), r = h * fr * 0.33;
  const one = g.part((p) => {
    p.mat(M.trim);
    p.push().at(0, 0, 0.02).rotX(90).torus({ R: r * 0.8, r: 0.055, y: 0, segments: 10, tube: 4 }).pop();
    for (const s of [-1, 1]) {
      const pts = [];
      for (let i = 0; i <= 9; i++) { const t = i / 9, q = -2.5 + t * 5.6, R = r * (1 - 0.72 * t); pts.push([s * (r * 2.35 + Math.cos(q) * R * 1.1), Math.sin(q) * R, 0.03]); }
      p.tube({ path: pts, r: 0.035, segments: 4 });
      p.tube({ path: [[s * r * 1.05, -r * 0.7, 0.02], [s * r * 1.35, -r * 0.1, 0.04], [s * r * 1.15, r * 0.75, 0.02]], r: 0.04, segments: 4 });
    }
  });
  const m = RING.length;
  for (let i = 0; i < m; i++) {
    const p = RING[i], q = RING[(i + 1) % m], L = Math.hypot(q[0] - p[0], q[1] - p[1]), c = Math.round(L / 2.1);
    if (L < 1.6) continue;
    g.push().at(p[0], y, p[1]).rotY((Math.atan2(-(q[1] - p[1]), q[0] - p[0]) * 180) / Math.PI);
    for (let j = 0; j < c; j++) g.put(one, ((j + 0.5) * L) / c, 0, 0);
    g.pop();
  }
}

/** A portico: `p` = the wall, the two front corners, the wall. Drawn in its own frame, x along the front, z = 0 its edge. */
function portico(g, k, M, p) {
  const [a, b, c] = p, w = Math.hypot(c[0] - b[0], c[1] - b[1]), d = Math.hypot(b[0] - a[0], b[1] - a[1]), T = 1.05;
  g.push().at((b[0] + c[0]) / 2, 0, (b[1] + c[1]) / 2).rotY((Math.atan2(-(c[1] - b[1]), c[0] - b[0]) * 180) / Math.PI);
  const step = (w - 1.25) / 7, xs = Array.from({ length: 8 }, (_, i) => (i - 3.5) * step), arch = { w: step - 1.17, h: 4.42 }, spring = arch.h - arch.w / 2, side = { w: d - T - 0.45, h: 4.7 };
  // the arcade: a wall one metre thick on granite feet, open to the street, to the house and at both ends
  const holes = xs.slice(1).map((x) => ({ x: x - step / 2, y: 0, w: arch.w, h: arch.h, head: 'round' }));
  if (g.far) {
    g.mat(M.wall).box({ w, d: T, h: Y.belt, z: -T / 2, open: 'bt' });
    g.mat({ ...M.dark, ao: 0.35 });
    for (const q of holes) g.quad([q.x - q.w / 2, 0, 0.03], [q.x + q.w / 2, 0, 0.03], [q.x + q.w / 2, q.h - 0.3, 0.03], [q.x - q.w / 2, q.h - 0.3, 0.03]);
  } else {
    g.mat(M.wall);
    archway(g, { w, h: Y.belt, holes, depth: T });
    for (const s of [-1, 1]) {
      g.push().at((s * w) / 2, 0, -d / 2).rotY(s * 90);
      const x = s * ((d - side.w) / 2 - 0.45); // the pier of the front is the wide one
      g.mat(M.wall);
      archway(g, { w: d, h: Y.belt, holes: [{ x, y: 0, w: side.w, h: side.h, head: 'segment', rise: 1.35 }], depth: 0.62 });
      g.mat(M.granite);
      for (const [cx, cw] of [[x - side.w / 2 - 0.23, 0.54], [x + side.w / 2 + 0.23, 0.54]]) g.box({ w: cw, h: Y.plinth, d: 0.76, x: cx, z: -0.3, open: 'b' });
      g.pop();
    }
    // the granite feet, the imposts and the archivolts
    for (const x of xs) {
      const pw = step - arch.w;
      g.mat(M.granite).box({ w: pw + 0.12, h: Y.plinth, d: T + 0.12, x, z: -T / 2, open: 'b' });
      g.mat(M.dark).box({ w: pw + 0.22, h: 0.07, d: T + 0.22, x, y: spring - 0.02, z: -T / 2 });
      g.mat(M.trim).box({ w: pw + 0.13, h: 0.24, d: T + 0.13, x, y: spring - 0.26, z: -T / 2 });
    }
    g.mat(M.trim);
    for (const q of holes) for (const back of [0, 1]) {
      g.push().at(q.x, spring + 0.05, back ? -T - 0.03 : 0.03);
      if (back) g.rotY(180);
      arcBand(g, arch.w / 2 - 0.01, arch.w / 2 + 0.2, 0, g.seg(14, 8));
      g.pop();
    }
    // the vault is flat and white
    g.ao(0.7).quad([-w / 2, Y.belt - 0.02, -d], [w / 2, Y.belt - 0.02, -d], [w / 2, Y.belt - 0.02, -T], [-w / 2, Y.belt - 0.02, -T]).ao(1);
  }
  // the terrace, the columns, the ceiling under the entablature
  const z = -0.62;
  g.mat(M.dark).quad([-w / 2, Y.floor, 0], [w / 2, Y.floor, 0], [w / 2, Y.floor, -d], [-w / 2, Y.floor, -d]);
  g.mat(M.trim);
  for (const x of xs) g.column({ order: 'corinthian', x, y: Y.floor, z, h: Y.wall - Y.floor, d: COL, baseMat: M.dark });
  if (!g.far) for (const s of [-1, 1]) g.pilaster({ order: 'corinthian', x: s * (w / 2 - 0.55), y: Y.floor, z: -d, h: Y.wall - Y.floor, w: COL * 0.9, proj: 0.2 });
  const e = Y.wall, q = 1.15;
  g.ao(0.72);
  g.quad([-w / 2, e, -q], [w / 2, e, -q], [w / 2, e, 0], [-w / 2, e, 0]);
  for (const s of [-1, 1]) g.quad([s * (w / 2 - (s > 0 ? q : 0)), e, -d], [s * (w / 2 - (s > 0 ? 0 : q)), e, -d], [s * (w / 2 - (s > 0 ? 0 : q)), e, -q], [s * (w / 2 - (s > 0 ? q : 0)), e, -q]);
  g.mat(M.wall).quad([-w / 2 + q, e + 0.5, -d], [w / 2 - q, e + 0.5, -d], [w / 2 - q, e + 0.5, -q], [-w / 2 + q, e + 0.5, -q]).mat(M.trim);
  // (the sides of the sunk ceiling: the beam in front, the wall behind)
  g.quad([w / 2 - q, e, -q], [-w / 2 + q, e, -q], [-w / 2 + q, e + 0.5, -q], [w / 2 - q, e + 0.5, -q]).quad([-w / 2, e, -d], [w / 2, e, -d], [w / 2, e + 0.5, -d], [-w / 2, e + 0.5, -d]);
  for (const s of [-1, 1]) { const x = s * (w / 2 - q), z0 = s > 0 ? -q : -d, z1 = s > 0 ? -d : -q; g.quad([x, e, z1], [x, e, z0], [x, e + 0.5, z0], [x, e + 0.5, z1]); }
  g.ao(1);
  if (!g.far) for (const s of [-1, 1]) { g.push().at((s * w) / 2, 0, -d / 2).rotY(s * 90); balusters(g, M, 0, d - 2); g.pop(); }
  attic(g, k, M, d);
  g.pop();
}

/** Over the portico: a pedestal in steps with the arms of the prince between two winged Glories, white. */
function attic(g, k, M, d) {
  const y = Y.skirt - 0.1, z = -1.75;
  g.push().at(0, y, z);
  g.mat(M.wall).box({ w: 9.4, h: 0.85, d: 1.6 }).box({ w: 5.4, h: 0.6, d: 1.4, y: 0.85 });
  g.mat(M.trim).box({ w: 9.6, h: 0.12, d: 1.8, y: 0.79 }).box({ w: 5.6, h: 0.1, d: 1.6, y: 1.42 });
  const st = k.M.statueMarble || M.trim;
  g.mat(st).at(0, 1.52, 0.1).scale(1.22, 1.22, 1.22);
  // the shield under a princely cap
  const ns = g.seg(18, 10, 6), oval = Array.from({ length: ns }, (_, i) => { const t = (i / ns) * 2 * Math.PI; return [Math.sin(-t) * 0.62, 0.95 + Math.cos(t) * 0.85]; });
  g.extrude({ pts: oval, z0: -0.15, z1: 0.22 });
  if (!g.far) {
    g.push().at(0, 1.78, 0).ball({ r: 0.4, segments: g.seg(12, 8), rings: 6 }).torus({ R: 0.42, r: 0.1, y: 0 }).ball({ r: 0.1, y: 0.45, segments: 6, rings: 4 }).pop();
    if (g.near) for (let i = 0; i < 12; i++) { const t = (i / 12) * 2 * Math.PI; g.ball({ r: 0.07, x: Math.sin(t) * 0.56, y: 0.95 + Math.cos(t) * 0.78, z: 0.24, segments: 5, rings: 3 }); }
  }
  for (const s of [-1, 1]) {
    g.push().at(s * 1.2, 0, 0);
    if (g.far) g.box({ w: 0.8, h: 2.1, d: 0.6 }).box({ w: 0.5, h: 1.5, d: 0.2, x: s * 0.6, y: 1.1, z: -0.2 });
    else {
      g.push().rotY(-s * 32);
      g.figure({ h: 2.1, female: true, dress: 'chiton', pose: s > 0 ? 'offer' : 'abundance', detail: 'medium', wings: true, hair: 'knot', seed: 7 + s });
      g.pop();
    }
    g.pop();
  }
  g.pop();
}

/** The skirt of green iron, the railing on it, the slopes to the ridge, chimneys. */
function roof(g, k, M) {
  g.mat(M.roof).sweep({ path: RING, closed: true, y: Y.eaves - 0.02, profile: g.far ? [[0.8, 0], [-0.2, Y.skirt - Y.eaves]] : [[0.93, 0], [0.9, 0.1], [0.5, 0.2], [-0.05, Y.skirt - Y.eaves - 0.06], [-0.2, Y.skirt - Y.eaves]] });
  // seven metres in from the walls the slopes reach the flat top (drawn level [E]), which falls to the courts on the inside
  const edge = k.offsetPath(RING, true, -0.2), top = [[-37, -11.8], [38.1, -11.8], [37.9, -104.2]], rims = COURTS.map((h, i) => {
    const c = [0, 1].map((q) => h.reduce((s, p) => s + p[q], 0) / h.length), f = i ? 1.9 : 1.32;
    return h.map((p) => p.map((v, q) => c[q] + (v - c[q]) * f));
  });
  hipBand(g, edge, top, Y.skirt - 0.02, Y.ridge);
  g.face(top.map((p) => [p[0], Y.ridge, p[1]]), { concave: true, holes: rims.map((h) => h.map((p) => [p[0], Y.ridge, p[1]])) });
  COURTS.forEach((h, i) => hipBand(g, h, rims[i], Y.eaves - 0.6, Y.ridge));
  if (g.far) return;
  g.mat(M.iron);
  if (g.near) {
    const m = edge.length;
    for (let i = 0; i < m; i++) {
      const p = edge[i], q = edge[(i + 1) % m], L = Math.hypot(q[0] - p[0], q[1] - p[1]), c = Math.max(1, Math.round(L / 1.7));
      g.push().at(p[0], Y.skirt - 0.03, p[1]).rotY((Math.atan2(-(q[1] - p[1]), q[0] - p[0]) * 180) / Math.PI);
      for (const y of [0.12, 0.42, 0.74]) g.box({ w: L, h: 0.03, d: 0.03, x: L / 2, y, open: 'lr' });
      for (let j = 0; j < c; j++) {
        const x = (j * L) / c, x1 = ((j + 1) * L) / c;
        g.box({ w: 0.035, h: 0.78, d: 0.035, x, open: 'bt' });
        for (const [u, v] of [[0.14, 0.42], [0.42, 0.14]]) g.quad([x, u - 0.012, 0], [x1, v - 0.012, 0], [x1, v + 0.012, 0], [x, u + 0.012, 0]).quad([x1, v - 0.012, 0], [x, u - 0.012, 0], [x, u + 0.012, 0], [x1, v + 0.012, 0]);
      }
      g.pop();
    }
  }
  for (const [x, z, w] of [[-40, -8.5, 1.8], [-27, -10, 1.6], [-17, -9.5, 2.2], [16, -9.5, 2.2], [27, -10, 1.7], [39.5, -9.5, 2], [40.2, -28, 1.7], [39.8, -40, 1.7], [40, -78, 1.7], [39.6, -92, 1.8], [39.5, -108, 1.8], [25, -90, 1.7], [11, -72.5, 1.7], [-7, -50, 1.7], [-24, -29.5, 1.7], [-33, -18, 1.7], [4, -24, 1.7], [4, -44, 1.7]]) {
    g.mat(M.wall).box({ w, d: 1.05, h: 3.3, x, y: Y.skirt - 0.4, z, open: 'b' });
    g.mat(M.dark).box({ w: w + 0.3, d: 1.35, h: 0.16, x, y: Y.skirt + 2.9, z });
    g.mat(M.roof).push().at(x, Y.skirt + 3.06, z).loft({ rings: [[[-w / 2 - 0.1, 0, 0.6], [w / 2 + 0.1, 0, 0.6], [w / 2 + 0.1, 0, -0.6], [-w / 2 - 0.1, 0, -0.6]], [[-w / 2 + 0.4, 0.28, 0.03], [w / 2 - 0.4, 0.28, 0.03], [w / 2 - 0.4, 0.28, -0.03], [-w / 2 + 0.4, 0.28, -0.03]]].map((r) => r.map(([a, b, c]) => [a, b, c])), closed: true }).pop();
  }
}

/** A balcony of black iron on consoles along the wall of `w`. */
function balcony(g, k, M, w) {
  const L = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]), W = Math.min(L - 1.2, w.spec.n * 3.1), D = 1.05;
  g.push().at((w.a[0] + w.b[0]) / 2, 0, (w.a[1] + w.b[1]) / 2).rotY((Math.atan2(-(w.b[1] - w.a[1]), w.b[0] - w.a[0]) * 180) / Math.PI);
  g.mat(M.dark).box({ w: W, h: 0.14, d: D, y: Y.floor - 0.1, z: D / 2, open: 'k' });
  g.mat(M.iron);
  const n = w.spec.n * 2 + 1;
  for (let i = 0; i < n; i++) g.box({ w: 0.12, h: 0.34, d: D * 0.75, x: ((i / (n - 1)) - 0.5) * (W - 0.4), y: Y.floor - 0.44, z: D * 0.37, open: 'k' });
  const rail = (x0, z0, x1, z1) => {
    const l = Math.hypot(x1 - x0, z1 - z0);
    g.push().at(x0, Y.floor + 0.04, z0).rotY((Math.atan2(-(z1 - z0), x1 - x0) * 180) / Math.PI);
    if (g.mid) g.box({ w: l, h: 0.06, d: 0.03, x: l / 2, y: 0.9 });
    else {
      for (const y of [0.06, 0.72, 0.92]) g.box({ w: l, h: 0.035, d: 0.035, x: l / 2, y });
      const c = Math.round(l / 0.13);
      for (let i = 0; i <= c; i++) g.box({ w: 0.018, h: 0.88, d: 0.018, x: (i * l) / c, y: 0.04, open: 'bt' });
    }
    g.pop();
  };
  rail(-W / 2, 0.02, -W / 2, D - 0.04); rail(-W / 2, D - 0.04, W / 2, D - 0.04); rail(W / 2, D - 0.04, W / 2, 0.02);
  g.pop();
}

/** The two courts: plain walls with real windows. */
function courts(g, k, M) {
  const s = (w, h, sill) => ({ w, h, sill, reveal: 0.2, bars: [2, 3], lit: 0.4, surround: false, frameMat: M.frame });
  for (const path of COURTS) g.facade({
    path, closed: true, y: 0, bay: 3.5, margin: 0.5, trimMat: M.trim, plinth: { h: 0.6, proj: 0.06, mat: M.granite },
    storeys: [{ h: Y.floor - 0.6, mat: M.court, window: s(1.3, 2.3, 1.2), belt: { h: 0.2, proj: 0.08 } }, { h: Y.upper - Y.floor, mat: M.court, window: s(1.3, 2.4, 0.9) }, { h: Y.eaves - 0.6 - 0.5 - Y.upper, mat: M.court, window: s(1.2, 1.6, 0.9) }],
    cornice: { h: 0.5, proj: 0.35 },
  });
}

/** The walls without the porticoes, whose arcades are open: only their piers stop the walker. */
export function collision(c) {
  const low = walls().map((w) => w.a);
  c.ring(low, 0, Y.eaves);
  for (const h of COURTS) c.ring(h, 0, Y.eaves);
  c.floor(low, Y.skirt, COURTS);
  for (const [a, b, d] of PORTICO.map((p) => p.map((i) => RING[i]))) {
    const w = Math.hypot(d[0] - b[0], d[1] - b[1]), deg = (Math.atan2(-(d[1] - b[1]), d[0] - b[0]) * 180) / Math.PI, step = (w - 1.25) / 7, D = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const t = [(d[0] - b[0]) / w, (d[1] - b[1]) / w], m = [(b[0] + d[0]) / 2, (b[1] + d[1]) / 2], at = (x, z) => ({ x: m[0] + t[0] * x - t[1] * z, z: m[1] + t[1] * x + t[0] * z, deg });
    for (let i = 0; i < 8; i++) c.box({ ...at((i - 3.5) * step, -0.52), w: 1.29, d: 1.17, y0: 0, y1: Y.belt });
    // the terrace with its columns, the roof over it
    c.box({ ...at(0, -D / 2), w, d: D, y0: Y.belt - 0.05, y1: Y.floor, top: true });
    for (let i = 0; i < 8; i++) c.cylinder({ ...at((i - 3.5) * step, -0.62), r: COL / 2, y0: Y.floor, y1: Y.wall });
    c.box({ ...at(0, -D / 2), w, d: D, y0: Y.wall, y1: Y.skirt, top: true });
  }
}
