/**
 * Российская национальная библиотека, бывшая Императорская Публичная: the three buildings of the corner of Nevsky,
 * Sadovaya and Ostrovsky Square that are one house on the map (docs/style/landmarks.md §4.3, row `public-library`).
 *
 * 1. **Rossi's building** on the square (1828–1834, with A. Shchedrin): 109.8 m. Between two wings of three windows a
 *    recess of 19 intervals with **18 Ionic columns** on the rusticated ground floor; behind them, in turn, nine
 *    windows with a lunette over each and **ten statues** of antique writers under reliefs; over the middle a low gable
 *    with two flying Glories round a wreath and a book, and on its flat top the seated Minerva with her spear.
 * 2. **Sokolov's building** (1796–1801), the rounded corner of Nevsky and Sadovaya: six Ionic columns and five arched
 *    windows on the curve, an attic with the name of the library, four plain bays with pediments on either side.
 * 3. **Vorotilov's building** (1896–1901), the southern end: unpainted grey-brown cement, Tuscan pilasters, arched
 *    windows, a band of running scrolls, two risalits with a pair of half columns each, the present entrance.
 *
 * Heights are measured in photographs of all three buildings against the widths of the footprint (±0.3 m): ledge 7.1,
 * foot of the entablature 15.1, cornice 17.15, parapet 19 (18.75 over the colonnade). The interval 3.91 m is the recess
 * divided by 19.
 */
import { path, ringRoof, deck } from '../../../world/landmark/ext/east-gardens/common.js';

export const OSM_ID = -419489;

export const meta = {
  id: 'public-library',
  name: 'Российская национальная библиотека',
  replaces: [OSM_ID],
  at: { e: 1099.8, n: -646.2 },
  facing: 104.31,
  ground: 'curb',
  radius: 108,
  midTo: 900, // 26 m high among houses of the same height: a silhouette from here on
  height: 26,
  glass: { use: 'state', look: [120, 60, 25, 30] },
  flood: { color: '#FFE3B8', strength: 0.75 },
  studio: { detail: [33.4, 12, 14, 46, 14, 14] },
};

/** Heights (m above the pavement). */
export const Y = { impost: 4.85, ledge: 7.1, order: 15.1, cornice: 17.15, low: 18.75, parapet: 19.0 };
/** Top of the first tier of windows above the ledge, where the band of ornament ends. */
const TIER = 5.9;

/** Plan of the main front, left to right (local x) and depths (local z). */
const F = 15.3;
export const FRONT = { vorotilov: -21.5, left: -3.75, right: 70.5, end: 88.25 };
/** The colonnade: 19 intervals, columns at every boundary between them, statues in the even bays (0, 2 .. 18). */
export const BAYS = 19;
export const COLUMNS = BAYS - 1;
const STEP = (FRONT.right - FRONT.left) / BAYS;
const MID = (FRONT.right + FRONT.left) / 2;
export const isWindow = (bay) => bay % 2 === 1;
/** Depths of the recess: face of the ground floor, axes of the columns, wall behind, face of the entablature. */
const GZ = 14.72, CZ = 14.12, WZ = 13.25, EZ = 14.54;
const D = 1.08;

/** The rounded corner: centre and radius of the footprint, azimuths (from +z to +x), five bays between six columns. */
const C = { x: 67.2, z: -16.47, r: 21.3, a0: 80.2, a1: 152.7, bays: 5, edge: 2.2 };
export const CORNER_COLUMNS = C.bays + 1;
const CR = { column: 20.62, wall: 19.6, ent: 21.02 };
const PITCH = (C.a1 - C.a0 - 2 * C.edge) / C.bays;

/** The line of Vorotilov's building, from its south-western corner to Rossi's. */
const V_LINE = [[-92.12, -19.01], [-90.1, F], [-76.39, F], [-76.38, 14.51], [-35.23, 14.51], [-35.24, F], [FRONT.vorotilov, F]];
const V_BACK = 0.4;

function materials(k) {
  const { mat, M, PATTERN } = k;
  const grey = '#C4C4BF', cement = '#918C7E';
  return {
    wall: mat('plaster', grey), rustic: mat('plaster', grey, { pattern: PATTERN.rustic, param: 62 }),
    trim: mat('plaster', '#E6E4DC'), white: mat('plaster', '#ECEAE2', { flood: 1.15 }), statue: mat('marble', '#DAD7CC', { flood: 1.2 }),
    granite: mat('stone', '#8D8580'), base: mat('stone', '#8F8D88'), dark: mat('stone', '#6A625C'),
    cement: mat('stone', cement), cementRustic: mat('stone', cement, { pattern: PATTERN.rustic, param: 42 }), cementTrim: mat('stone', '#9C9789'),
    yard: mat('plaster', '#C9C3B2'), roof: M.roof('#6F7678'), flash: M.metal('#7D8486'),
    frame: M.flat('#6A5D4E'), frameDark: M.flat('#3E382F'), iron: M.iron, bronze: M.bronze, door: mat('wood', '#7A5431', { pattern: PATTERN.none }), doorPanel: mat('wood', '#55371F', { pattern: PATTERN.none }),
    pipe: M.metal('#B9BAB6'), marble: mat('marble', '#E2DFD6'),
  };
}

/* ------------------------------------------------------------------------------------------------- pieces */

/** Runs `fn` in the frame of the straight run a → b: x along it from its left end, z outwards. */
function along(g, a, b, fn) {
  g.push().at(a[0], 0, a[1]).rotY((Math.atan2(-(b[1] - a[1]), b[0] - a[0]) * 180) / Math.PI);
  fn(Math.hypot(b[0] - a[0], b[1] - a[1]));
  g.pop();
}

/** A horizontal strip between two paths of equal length at height `y` (`up`: seen from above). */
function strip(g, outer, inner, y, up) {
  for (let i = 0; i + 1 < outer.length; i++) {
    const a = outer[i], b = outer[i + 1], c = inner[i + 1], d = inner[i];
    if (up) g.quad([a[0], y, a[1]], [b[0], y, b[1]], [c[0], y, c[1]], [d[0], y, d[1]]);
    else g.quad([d[0], y, d[1]], [c[0], y, c[1]], [b[0], y, b[1]], [a[0], y, a[1]]);
  }
}

/** Radiating bars of a fanlight of half width `r` over a wall, glass `back` metres behind it. */
function fan(p, mat, r, back) {
  p.mat(mat);
  const bar = (a, r0, r1) => {
    const c = Math.cos(a), s = Math.sin(a), w = 0.03, z = 0.05 - back;
    p.quad([c * r0 + s * w, s * r0 - c * w, z], [c * r1 + s * w, s * r1 - c * w, z], [c * r1 - s * w, s * r1 + c * w, z], [c * r0 - s * w, s * r0 + c * w, z]);
  };
  for (const d of [30, 60, 90, 120, 150]) bar((d * Math.PI) / 180, r * 0.36, r);
  p.push().at(0, 0, 0.05 - back).arch({ w: r * 0.72, thick: 0.05, depth: 0.02, segments: 8, faces: 'f' }).pop();
}

/** Iron bars before a window `w` x `h`, its sill at the origin. */
function grille(p, mat, w, h) {
  p.mat(mat);
  const n = Math.round(w / 0.2), z = -0.05;
  for (let i = 1; i < n; i++) { const x = -w / 2 + (i * w) / n; p.quad([x - 0.014, 0, z], [x + 0.014, 0, z], [x + 0.014, h, z], [x - 0.014, h, z]); }
  for (let j = 1; j < 5; j++) p.quad([-w / 2, (j * h) / 5 - 0.02, z + 0.012], [w / 2, (j * h) / 5 - 0.02, z + 0.012], [w / 2, (j * h) / 5 + 0.02, z + 0.012], [-w / 2, (j * h) / 5 + 0.02, z + 0.012]);
}

/** The wedge of a keystone from `y0` to `y1`. */
const key = (p, w0, w1, y0, y1, d) => p.extrude({ pts: [[-w0 / 2, y0], [w0 / 2, y0], [w1 / 2, y1], [-w1 / 2, y1]], z0: 0, z1: d, back: false });

/** A row of ornaments between `x0` and `x1` on a band at height `y`: `scroll` (running dog) or `palm` (small rosettes). */
function ornament(g, part, x0, x1, y, z, pitch) {
  const n = Math.max(1, Math.round((x1 - x0) / pitch));
  for (let i = 0; i < n; i++) g.put(part, x0 + ((i + 0.5) * (x1 - x0)) / n, y, z);
}

/** The carved panel under a statue: two scrolled rosettes with a swag between them. */
function swagPanel(p, M, w, h) {
  p.mat(M.trim).box({ w, h, d: 0.05, z: 0.025, open: 'k' });
  if (p.far) return;
  if (p.mid) {
    // from afar: two round wreaths and the swag between them
    for (const s of [-1, 1]) p.push().at(s * w * 0.23, h * 0.5, 0.04).rotX(90).lathe({ profile: [[h * 0.36, 0], [h * 0.3, 0.1], [0, 0.05]], segments: 8 }).pop();
    p.box({ w: w * 0.3, h: h * 0.16, d: 0.08, y: h * 0.45, z: 0.06, open: 'k' });
    return;
  }
  for (const s of [-1, 1]) {
    p.push().at(s * w * 0.23, h * 0.5, 0.05).wreath({ r: h * 0.3, thick: h * 0.11 }).pop();
    p.push().at(s * w * 0.23, h * 0.5, 0.04).rotX(90).lathe({ profile: [[h * 0.22, 0], [h * 0.17, 0.08], [h * 0.09, 0.05], [0, 0.11]], segments: 8 }).pop();
    p.garland([s * w * 0.47, h * 0.9, 0.05], [s * w * 0.4, h * 0.12, 0.05], h * 0.02, h * 0.12);
    p.garland([s * w * 0.47, h * 0.88, 0.05], [s * w * 0.24, h * 0.92, 0.05], h * 0.08, h * 0.1);
  }
  for (const dy of [0.9, 0.62]) p.garland([-w * 0.2, h * dy, 0.05], [w * 0.2, h * dy, 0.05], h * 0.3, h * 0.13);
}

function drainpipe(g, M, x, z, top) {
  g.mat(M.pipe);
  g.tube({ path: [[x, top, z + 0.62], [x, top - 0.55, z + 0.4], [x, top - 1.1, z + 0.12], [x, Y.ledge + 0.5, z + 0.12], [x, Y.ledge + 0.1, z + 0.42], [x, Y.ledge - 0.4, z + 0.42], [x, Y.ledge - 0.8, z + 0.12], [x, 0.4, z + 0.12], [x, 0.16, z + 0.4]], r: 0.075, segments: g.near ? 6 : 4 });
}

/* -------------------------------------------------------------------------------------- Rossi and Sokolov */

/** The windows of the grey buildings. */
function windows(M) {
  const bars = { frameMat: M.frame, frame: 0.09 };
  const flat = { w: 0.26, proj: 0.06, type: 'architrave' };
  return {
    low: { w: 1.35, h: 2.42, sill: 1.92, bars: [2, 3], lit: 0.3, surround: false, ...bars },
    fan: { w: 2.5, h: 1.36, sill: 0.02, head: 'round', bars: [1, 1], lit: 0.3, surround: { type: 'band', w: 0.2, proj: 0.07 }, reveal: 0.2, ...bars },
    main: { w: 1.95, h: 3.1, sill: 0.45, bars: [2, 4], lit: 0.4, surround: flat, pediment: { type: 'cornice', h: 0.18, proj: 0.24, gap: 0.2 }, ...bars },
    wing: { w: 1.4, h: 2.85, sill: 0.9, bars: [2, 4], lit: 0.4, surround: { type: 'band', w: 0.12, proj: 0.04 }, ...bars },
    triangle: { w: 1.45, h: 2.75, sill: 0.95, bars: [2, 4], lit: 0.4, surround: flat, pediment: { type: 'triangle', h: 0.18, proj: 0.26, gap: 0.26 }, ...bars },
    lunette: { w: 2.45, h: 1.3, sill: 0.04, head: 'round', bars: [1, 1], lit: 0.3, surround: { type: 'architrave', w: 0.24, proj: 0.06 }, ...bars },
    arched: { w: 1.75, h: 3.3, sill: 0.85, head: 'round', bars: [2, 4], lit: 0.4, surround: { type: 'architrave', w: 0.2, proj: 0.06 }, ...bars },
    small: { w: 1.22, h: 1.25, sill: 0.42, bars: [2, 2], lit: 0.25, surround: { type: 'band', w: 0.2, proj: 0.05 }, ...bars },
  };
}

/** The line of the grey buildings, with the depth of the recess and the radius of the corner given: ground floor, wall, entablature. */
function line(z, r, plain) {
  const p = path().to(FRONT.vorotilov, F).tag('wing').to(FRONT.left, F).tag('jog').to(FRONT.left, z).tag('col').to(FRONT.right, z).tag('jog').to(FRONT.right, F)
    .tag('wing').to(FRONT.end, F).tag('end').to(FRONT.end, 4.78).tag('jog').to(87.13, 4.78).tag('nevsky').to(87.13, -12.85);
  const at = (a) => [C.x + r * Math.sin((a * Math.PI) / 180), C.z + r * Math.cos((a * Math.PI) / 180)];
  p.tag('jog').to(...at(C.a0)).tag('pier').to(...at(C.a0 + C.edge));
  const half = 3.95;
  for (let i = 0; i < C.bays; i++) {
    const m = C.a0 + C.edge + (i + 0.5) * PITCH;
    if (plain) p.tag('arc').to(...at(m + PITCH / 2));
    else p.tag('pier').to(...at(m - (PITCH / 2 + half) / 2)).to(...at(m - half)).tag('arc').to(...at(m + half)).tag('pier').to(...at(m + (PITCH / 2 + half) / 2)).to(...at(m + PITCH / 2));
  }
  p.to(...at(C.a1)).tag('jog').to(76.29, -34.41).tag('sadovaya').to(61.5, -44.79).tag('jog').to(62.14, -45.73).tag('gate').to(49.23, -54.78);
  return p;
}

const RUNS = { wing: { bays: 3, margin: 0.775 }, col: { bays: BAYS, margin: 0 }, end: { bays: 1, margin: 2.5 }, nevsky: { bays: 4, margin: 0.5 }, arc: { bays: 1, margin: 0 }, sadovaya: { bays: 4, margin: 0.5 }, gate: { bays: 3, margin: 0.6 } };

function segmentsOf(p) {
  const out = {};
  for (let i = 0; i + 1 < p.pts.length; i++) out[i] = RUNS[p.kind(i)] || { blank: true };
  return out;
}

function greyWalls(g, k, M) {
  const W = windows(M);
  const low = line(GZ, C.r, g.far), high = line(WZ, CR.wall, g.far), ent = line(EZ, CR.ent, g.far);
  const kindLow = (i) => low.kind(i), kindHigh = (i) => high.kind(i);
  g.push();
  const door = { door: { w: 2.5, h: 4.3, y: 0.32, mat: M.door, reveal: 0.35 } };
  const gate = { door: { w: 2.8, h: 4.6, y: 0.02, mat: M.frameDark, panels: [2, 4], reveal: 0.5 } };
  const ground = g.facade({
    path: low.pts, segments: segmentsOf(low), trimMat: M.trim,
    storeys: [
      { h: Y.impost, mat: M.rustic, window: W.low, belt: { h: 0.2, proj: 0.07, mat: M.trim } },
      { h: Y.ledge - Y.impost, mat: M.rustic, window: W.fan, belt: { h: 0.32, proj: 0.24, mat: M.trim } },
    ],
    each: ({ seg, bay, storey }) => {
      const s = kindLow(seg);
      if (s === 'col') return isWindow(bay) ? (bay === 9 && !storey ? door : undefined) : null;
      if (s === 'gate' && bay === 1) return storey ? { ...W.fan, w: 2.8, h: 1.45, sill: 0.01 } : gate;
      return undefined;
    },
  });
  const upper = g.facade({
    path: high.pts, y: Y.ledge, segments: segmentsOf(high), trimMat: M.trim,
    storeys: [
      { h: TIER, mat: M.wall, window: W.main, belt: { h: 0.46, proj: 0.05, mat: M.trim } },
      { h: Y.order - Y.ledge - TIER, mat: M.wall, window: W.small },
    ],
    each: ({ seg, bay, storey }) => {
      const s = kindHigh(seg);
      if (s === 'col') return isWindow(bay) ? (storey ? W.lunette : W.main) : null;
      if (storey) return undefined;
      return s === 'arc' ? W.arched : s === 'nevsky' || s === 'sadovaya' ? W.triangle : W.wing;
    },
  });
  // the ledge under the columns, the soffit over them
  g.mat(M.trim);
  strip(g, low.pts, high.pts, Y.ledge - 0.002, true);
  strip(g, ent.pts, high.pts, Y.order, false);
  // granite plinth, broken at the two doors
  g.mat(M.granite);
  const profile = g.far ? [[0.09, 0], [0.09, 1.0]] : [[0.09, 0], [0.09, 0.93], [0, 1.0]];
  const gateSeg = ground.segments.find((s) => kindLow(s.index) === 'gate');
  const onGate = (x) => [gateSeg.a[0] + ((gateSeg.b[0] - gateSeg.a[0]) * x) / gateSeg.len, gateSeg.a[1] + ((gateSeg.b[1] - gateSeg.a[1]) * x) / gateSeg.len];
  const cut = low.pts.findIndex((p) => p[0] === FRONT.right), last = low.pts.length - 1;
  for (const run of [[...low.pts.slice(0, cut), [MID - 1.4, GZ]], [[MID + 1.4, GZ], ...low.pts.slice(cut, last), onGate(gateSeg.centres[1] - 1.5)], [onGate(gateSeg.centres[1] + 1.5), low.pts[last]]]) g.sweep({ path: run, profile, caps: true });
  // the entablature in two runs that meet in the middle of a straight wall: real dentils on both
  const E = ent.pts, split = E.findIndex((p) => p[1] === -12.85), joint = [87.13, -4];
  for (const run of [[...E.slice(0, split), joint], [joint, ...E.slice(split)]]) {
    g.mat(M.trim).entablature({ path: run, y: Y.order, h: Y.cornice - Y.order, proj: 0.72, order: 'ionic', dentils: true, modillions: true, friezeMat: M.wall });
  }
  // the parapet stands higher over the wings than over the colonnade
  const inset = (pts) => k.offsetPath(pts, false, -0.18), high2 = Y.parapet - Y.cornice;
  parapet(g, k, M.wall, M.trim, inset([E[0], E[1], [E[1][0], EZ - 1]]), Y.cornice, high2);
  const [, half] = GABLE.block; // it gives way to the gable in the middle
  for (const run of [[E[2], [MID - half + 0.2, EZ]], [[MID + half - 0.2, EZ], E[3]]]) parapet(g, k, M.wall, M.trim, inset(run), Y.cornice, Y.low - Y.cornice);
  parapet(g, k, M.wall, M.trim, inset([[E[3][0], EZ - 1], ...E.slice(4)]), Y.cornice, high2);
  g.pop();
  return { ground, upper, low, high, ent };
}

/** A solid parapet with a moulded coping; its back is closed. */
function parapet(g, k, wall, trim, pts, y, h) {
  g.mat(wall).sweep({ path: pts, y, profile: [[0, 0], [0, h - 0.2]], caps: false });
  g.mat(trim).sweep({ path: pts, y, profile: g.far ? [[0, h - 0.2], [0, h], [-0.5, h]] : [[0, h - 0.2], [0.1, h - 0.12], [0.1, h], [-0.5, h]], caps: true });
  if (!g.far) g.mat(wall).sweep({ path: pts, y, profile: [[-0.5, h], [-0.5, 0]], caps: false });
}

/** What the facades do not draw: keystones, fans, bars, sandriks' panels, bands of ornament. */
function greyDetails(g, k, M, f) {
  if (g.far) return;
  const W = windows(M);
  const keyLow = g.part((p) => { p.mat(M.trim); key(p, 0.3, 0.5, Y.impost + 1.36, Y.ledge - 0.32, 0.13); });
  // the white panel under every arch, from the plinth to the impost, with the barred window in it
  const panel = g.part((p) => {
    p.mat(M.trim);
    const w = 2.7, y0 = 1.0, h = Y.impost - 0.2 - y0, o = W.low;
    for (const s of [-1, 1]) p.box({ w: (w - o.w) / 2, h, d: 0.04, x: (s * (w + o.w)) / 4, y: y0, z: 0.02, open: 'k' });
    p.box({ w: o.w, h: o.sill - y0, d: 0.04, y: y0, z: 0.02, open: 'klr' }).box({ w: o.w, h: Y.impost - 0.2 - o.sill - o.h, d: 0.04, y: o.sill + o.h, z: 0.02, open: 'klr' });
    if (g.near) p.box({ w: o.w + 0.16, h: 0.09, d: 0.14, y: o.sill - 0.09, z: 0.07, open: 'k' });
  });
  const eachArch = (fn) => {
    for (const s of f.ground.segments) {
      if (!s.bays) continue;
      const kind = f.low.kind(s.index);
      s.frame(() => s.centres.forEach((x, i) => {
        if (kind === 'col' && !isWindow(i)) return;
        fn(x, (kind === 'gate' && i === 1) || (kind === 'col' && i === 9), kind === 'gate' && i === 1);
      }));
    }
  };
  eachArch((x, door) => { g.put(keyLow, x, 0, 0); if (!door) g.put(panel, x, 0, 0); });
  if (g.mid) return;
  const fans = g.part((p) => fan(p, M.frame, W.fan.w / 2 - 0.04, 0.2));
  const bars = g.part((p) => grille(p, M.iron, W.low.w, W.low.h));
  const lun = g.part((p) => fan(p, M.frame, W.lunette.w / 2 - 0.04, 0.22));
  const palm = g.part((p) => {
    p.mat(M.white);
    p.push().at(0, 0.21, 0.04).rotX(90).lathe({ profile: [[0.12, 0], [0.1, 0.04], [0.05, 0.02], [0, 0.05]], segments: 6 }).pop();
    for (const s of [-1, 1]) p.push().at(s * 0.2, 0.08, 0.04).rotX(90).lathe({ profile: [[0.05, 0], [0, 0.05]], segments: 4 }).pop();
  });
  // the case of a window of the wings: a baluster panel, two flat strips, a frieze and a wide straight sandrik on consoles
  const aedicule = g.part((p) => {
    const w = W.wing.w, top = W.wing.sill + W.wing.h;
    p.mat(M.trim);
    for (const s of [-1, 1]) p.box({ w: 0.52, h: top + 0.42, d: 0.1, x: s * (w / 2 + 0.42), z: 0.05, open: 'kb' }).box({ w: 0.6, h: 0.14, d: 0.15, x: s * (w / 2 + 0.42), y: top + 0.42, z: 0.075, open: 'k' });
    p.box({ w: w + 0.4, h: 0.12, d: 0.16, y: W.wing.sill - 0.1, z: 0.08, open: 'k' }).box({ w: w + 0.4, h: 0.3, d: 0.05, y: top + 0.12, z: 0.025, open: 'k' });
    const x = w / 2 + 0.86;
    p.sweep({ path: [[-x, 0], [-x, 0.1], [x, 0.1], [x, 0]], y: top + 0.72, profile: [[0, 0], [0.12, 0.08], [0.3, 0.14], [0.3, 0.26], [0, 0.32]], caps: false });
    for (const s of [-1, 1]) p.box({ w: 0.2, h: 0.5, d: 0.2, x: s * (x - 0.1), y: top + 0.24, z: 0.1, open: 'kt' });
    p.at(0, 0.02, 0.15).balustrade({ w: w + 0.1, h: 0.76, spacing: 0.22, pedestals: 0, thick: 0.13 });
  });
  eachArch((x, door, wide) => {
    if (!wide) g.put(fans, x, Y.impost + 0.12, 0);
    if (!door) g.put(bars, x, W.low.sill, 0);
  });
  for (const s of f.upper.segments) {
    const kind = f.high.kind(s.index), y = Y.ledge + TIER - 0.46;
    if (kind === 'jog') continue;
    s.frame(() => {
      if (kind !== 'end') ornament(g, palm, 0.05, s.len - 0.05, y, 0.03, 0.46);
      if (kind === 'wing' || kind === 'end' || kind === 'gate') s.centres.forEach((x) => g.put(aedicule, x, Y.ledge, 0));
      if (kind === 'col') s.centres.forEach((x, i) => { if (isWindow(i)) g.put(lun, x, Y.ledge + TIER + 0.11, 0); });
      if (kind === 'arc') cornerWindow(g, M, s.centres[0]);
    });
  }
}

/** The surround of an arched window of the corner: two small pilasters, a frieze and a straight sandrik. */
function cornerWindow(g, M, x) {
  g.push().at(x, Y.ledge, 0).mat(M.trim);
  for (const s of [-1, 1]) g.pilaster({ order: 'tuscan', h: 4.0, d: 0.24, proj: 0.12, x: s * 1.22, y: 0.4 });
  g.box({ w: 2.8, h: 0.4, d: 0.14, z: 0.07, open: 'kb' });
  g.box({ w: 2.72, h: 0.22, d: 0.13, y: 4.42, z: 0.065, open: 'k' });
  g.sweep({ path: [[-1.36, 0], [-1.36, 0.1], [1.36, 0.1], [1.36, 0]], y: 4.64, profile: [[0, 0], [0.12, 0.06], [0.2, 0.1], [0.2, 0.2], [0, 0.22]], caps: false });
  g.pop();
}

/** The ten statues: writers and philosophers of antiquity in himatia, no two alike. */
const STATUES = [
  { dress: 'himation', beard: 'long', holdL: 'scroll', pose: 'contrapposto' },
  { dress: 'toga', holdR: 'scroll', pose: { base: 'contrapposto', armR: [70, 25, 60] } },
  { dress: 'philosopher', beard: 'long', holdL: 'scroll', pose: { base: 'stand', armR: [55, 20, 75] } },
  { dress: 'toga', holdL: 'scroll', pose: { base: 'contrapposto', armR: [105, 30, 30], look: 20 } },
  { dress: 'himation', beard: 'short', holdL: 'book', pose: { base: 'contrapposto', armR: [35, 15, 100], look: -15 } },
  { dress: 'himation', beard: 'long', headdress: 'wreath', holdL: 'lyre', pose: 'contrapposto' },
  { dress: 'toga', headdress: 'wreath', holdL: 'scroll', pose: { base: 'contrapposto', armR: [30, 10, 95], bow: 8 } },
  { dress: 'philosopher', beard: 'short', holdL: 'scroll', pose: { base: 'contrapposto', armR: [60, 40, 70], look: 25 } },
  { dress: 'toga', beard: 'short', holdR: 'scroll', pose: { base: 'stand', look: -20 } },
  { dress: 'himation', beard: 'long', holdL: 'book', pose: { base: 'contrapposto', armR: [80, 30, 45], look: -25 } },
];
export const STATUE_COUNT = STATUES.length;

function colonnade(g, k, M) {
  g.mat(M.white);
  g.colonnade({ path: [[FRONT.left, CZ], [FRONT.right, CZ]], n: COLUMNS, inset: STEP, y: Y.ledge, h: Y.order - Y.ledge, d: D, order: 'ionic', baseMat: g.far ? undefined : M.base, entablature: false });
  if (g.far) {
    g.mat(M.statue);
    for (let i = 0; i < BAYS; i += 2) g.box({ w: 0.75, h: 3.4, d: 0.5, x: FRONT.left + (i + 0.5) * STEP, y: Y.ledge, z: WZ + 0.55, open: 'kb' });
    return;
  }
  const swag = g.part((p) => swagPanel(p, M, 2.1, 1.0));
  for (let i = 0, n = 0; i < BAYS; i += 2, n++) {
    const x = FRONT.left + (i + 0.5) * STEP;
    g.put(swag, x, Y.impost + 0.55, GZ);
    // the block under the statue, the statue, the relief above
    g.push().at(x, Y.ledge, WZ + 0.62).mat(M.trim);
    g.box({ w: 1.02, h: 0.12, d: 0.98, open: 'b' }).box({ w: 0.92, h: 0.62, d: 0.88, y: 0.12, open: 'b' }).box({ w: 0.98, h: 0.08, d: 0.94, y: 0.74, open: 'b' });
    g.at(0, 0.82, 0).mat(M.statue).figure({ h: 2.45, detail: g.near ? 'medium' : 'low', seed: 40 + n, ...STATUES[n] });
    g.pop();
    const yr = Y.ledge + TIER + 0.06;
    if (g.near) g.relief({ w: 2.85, h: 1.9, x, y: yr, z: WZ, frame: 0.12, figures: 5, depth: 0.2, seed: 11 + n * 5, mat: M.trim });
    else {
      // from afar: five standing shapes in a row, of the height and the relief of the near ones
      g.mat(M.trim);
      for (const [dx, h] of [[-1.05, 1.45], [-0.5, 1.6], [0.02, 1.5], [0.55, 1.62], [1.08, 1.4]]) g.box({ w: 0.34, h, d: 0.12, x: x + dx, y: yr + 0.12, z: WZ + 0.06, open: 'kb' });
    }
  }
  // the steps of the middle door
  g.mat(M.granite);
  g.box({ w: 3.4, h: 0.16, d: 1.1, x: MID, z: GZ + 0.35, open: 'kb' }).box({ w: 2.9, h: 0.16, d: 0.7, x: MID, y: 0.16, z: GZ + 0.1, open: 'kb' });
  if (g.mid) return;
  // two leaves of ten sunk panels each
  g.mat(M.doorPanel);
  for (let c = 0; c < 4; c++) for (let j = 0; j < 5; j++) g.box({ w: 0.42, h: j === 2 ? 0.42 : 0.66, d: 0.02, x: MID - 0.92 + c * 0.6 + (c > 1 ? 0.04 : 0), y: 0.45 + j * 0.84 + (j === 2 ? 0.12 : 0), z: GZ - 0.335, open: 'k' });
  // the marble plaques: Stasov and Krylov beside the door, Plekhanov under the fifteenth interval
  for (const [x, name] of [[30.4, 'В. В. СТАСОВ'], [37.7, 'И. А. КРЫЛОВ'], [FRONT.left + 14.5 * STEP, 'Г. В. ПЛЕХАНОВ']]) {
    g.push().at(x, 1.95, GZ).mat(M.marble).box({ w: 0.95, h: 1.35, d: 0.07, z: 0.035, open: 'k' });
    g.push().at(0, 0.88, 0.07).rotX(90).lathe({ profile: [[0.3, 0], [0.3, 0.03], [0.26, 0.05], [0.24, 0.02], [0, 0.03]], segments: 16 }).pop();
    g.push().at(0, 0.7, 0.07).scale(1, 1, 0.3).bust({ h: 0.42, beard: 'long', seed: 5 + Math.round(x) });
    g.pop();
    g.text({ text: name, h: 0.075, w: 0.8, y: 0.32, z: 0.075, mat: k.M.flat('#4A443C') });
    g.pop();
  }
  for (const x of [FRONT.left + 0.2, FRONT.left + 5 * STEP + 0.62, FRONT.right - 5 * STEP - 0.62, FRONT.right - 0.2]) drainpipe(g, M, x, GZ, Y.cornice - 0.3);
}

/** The gable over the middle with Minerva: half widths and heights over the cornice. */
export const GABLE = { block: [13.2, 17.4], top: 3.1, eave: 1.85, crest: 4.8, minerva: 2.75 };

function gable(g, k, M) {
  const G = GABLE, z = EZ - 0.12, back = z - 2.6, T = 0.24;
  g.push().at(MID, Y.cornice, 0);
  const relief = g.part((p) => swagPanel(p, M, 3.3, 1.15));
  // blocks at both ends with a relief on each
  for (const s of [-1, 1]) {
    const cx = (s * (G.block[0] + G.block[1])) / 2, w = G.block[1] - G.block[0];
    g.mat(M.wall).box({ w, h: 1.86, d: 0.9, x: cx, z: z - 0.3, open: 'b' });
    g.mat(M.trim).box({ w: w + 0.24, h: 0.2, d: 1.14, x: cx, y: 1.86, z: z - 0.3 });
    if (!g.far) g.put(relief, cx, 0.42, z + 0.15);
  }
  const hw = G.block[0], top = G.crest - T;
  const pts = [[-hw, 0], [hw, 0], [hw, G.eave - T], [G.top, top], [-G.top, top], [-hw, G.eave - T]];
  g.mat(M.wall).extrude({ pts, z0: back, z1: z, sides: false });
  // the raking coping and the flat of the top
  const rake = [[-hw, G.eave - T], [-G.top, top], [G.top, top], [hw, G.eave - T]];
  g.mat(M.trim).sweepV({ path: rake, z, profile: g.far ? [[0, 0], [0.2, 0], [0.2, T], [0, T]] : [[0, -0.1], [0.06, -0.06], [0.24, 0.02], [0.24, T], [0, T]], caps: true });
  g.mat(M.flash);
  for (let i = 0; i + 1 < rake.length; i++) { const a = rake[i], b = rake[i + 1]; g.quad([a[0], a[1] + T, z], [b[0], b[1] + T, z], [b[0], b[1] + T, back], [a[0], a[1] + T, back]); }
  // the block of Minerva
  g.mat(M.granite).box({ w: 5.4, h: 0.34, d: 2.0, y: G.crest, z: back + 1.1, open: 'b' }).box({ w: 3.2, h: 0.3, d: 1.8, y: G.crest + 0.34, z: back + 1.1, open: 'b' });
  g.push().at(0, G.crest + 0.64, back + 1.0);
  if (g.far) g.mat(M.statue).box({ w: 1.1, h: 2.3, d: 0.9, open: 'b' });
  else {
    g.mat(M.statue).box({ w: 1.15, h: 0.95, d: 0.75, z: -0.25, open: 'b' });
    g.at(0, 0.1, 0.05).figure({ h: G.minerva, female: true, detail: g.near ? 'medium' : 'low', robe: 'long', mantle: 'L', headdress: 'helmet', holdR: 'spear', holdL: { type: 'shield', ground: true }, seed: 9, pose: { base: 'sit' } });
  }
  g.pop();
  if (!g.far) glories(g, M, z);
  g.pop();
}

/** Two Glories flying towards the wreath with the open book, ribbons fluttering under it. */
function glories(g, M, z) {
  g.push().at(0, 2.35, z + 0.08).mat(M.white);
  g.wreath({ r: 0.95, thick: 0.24 });
  g.push().at(0, -0.1, 0.05);
  for (const s of [-1, 1]) g.quad([s < 0 ? -0.62 : 0, -0.28, s < 0 ? 0.12 : 0.03], [s < 0 ? 0 : 0.62, -0.28, s < 0 ? 0.03 : 0.12], [s < 0 ? 0 : 0.62, 0.42, s < 0 ? 0.03 : 0.12], [s < 0 ? -0.62 : 0, 0.42, s < 0 ? 0.12 : 0.03]);
  g.pop();
  for (const s of [-1, 1]) {
    g.garland([s * 0.1, -1.0, 0.05], [s * 1.0, -1.35, 0.05], 0.22, 0.13);
    g.garland([s * 1.0, -1.35, 0.05], [s * 1.75, -1.2, 0.05], 0.16, 0.1);
  }
  g.pop();
  for (const s of [-1, 1]) {
    g.push().at(s * 2.75, 0.95, z + 0.14).mat(M.white);
    if (s > 0) g.mirrorX();
    g.scale(1.3, 1, 0.6).rotZ(-9);
    g.figure({ h: 2.55, female: true, detail: g.near ? 'medium' : 'low', robe: 'long', mantle: 'L', seed: 70, wings: { span: 1.15, raise: 35, sweep: 30 }, holdR: 'wreath', holdL: 'trumpet', pose: { base: 'victory', armR: [100, 20, 15], armL: [60, 40, 50] } });
    g.pop();
  }
}

/** The six columns of the corner with the balustrades between them, the attic and the name on it. */
function corner(g, k, M) {
  const at = (a, r) => [C.x + r * Math.sin((a * Math.PI) / 180), C.z + r * Math.cos((a * Math.PI) / 180)];
  const axes = [];
  for (let i = 0; i <= C.bays; i++) axes.push(C.a0 + C.edge + i * PITCH);
  const one = g.mat(M.white).part((p) => p.column({ order: 'ionic', h: Y.order - Y.ledge, d: D, baseMat: g.far ? undefined : M.base }));
  for (const a of axes) { const p = at(a, CR.column); g.put(one, p[0], Y.ledge, p[1], a); }
  if (!g.far) {
    g.mat(M.trim);
    for (let i = 0; i < C.bays; i++) {
      const u = (0.72 * 180) / Math.PI / CR.column;
      g.balustrade({ path: [at(axes[i] + u, CR.column + 0.16), at(axes[i + 1] - u, CR.column + 0.16)], y: Y.ledge, h: 1.0, pedestals: 0, spacing: 0.28 });
    }
  }
  // the attic is higher than the parapet
  const h = 2.7, n = g.far ? 5 : 15, r = CR.ent - 0.1, arc = [];
  for (let i = 0; i <= n; i++) arc.push(at(C.a0 + 1 + ((C.a1 - C.a0 - 2) * i) / n, r));
  const inner = k.offsetPath(arc, false, -0.9);
  parapet(g, k, M.wall, M.trim, arc, Y.cornice, h);
  g.mat(M.wall);
  for (const [p, q, s] of [[arc[0], inner[0], 1], [arc[n], inner[n], -1]]) {
    const a = s > 0 ? q : p, b = s > 0 ? p : q;
    g.quad([a[0], Y.cornice, a[1]], [b[0], Y.cornice, b[1]], [b[0], Y.cornice + h, b[1]], [a[0], Y.cornice + h, a[1]]);
  }
  if (g.far) return;
  g.mat(M.wall);
  strip(g, arc, inner, Y.cornice + h - 0.01, true);
  g.sweep({ path: inner, y: Y.cornice, profile: [[0, h], [0, 0]], caps: false });
  const panel = g.part((p) => swagPanel(p, M, 2.6, 0.95));
  for (const a of [C.a0 + 6.2, C.a1 - 6.2]) { const p = at(a, r - 0.02); g.put(panel, p[0], Y.cornice + 0.85, p[1], a); }
  // the name along the curve, in pieces short enough to follow it; `mid`: as one line of the same pieces
  const words = ['РОССИ', 'ЙСКАЯ', '', 'НАЦИО', 'НАЛЬ', 'НАЯ', '', 'БИБЛИ', 'ОТЕКА'];
  const letter = 0.505, gap = 0.42, total = words.reduce((s, w) => s + (w ? w.length * letter : gap), 0);
  let u = -total / 2;
  for (const w of words) {
    const l = w ? w.length * letter : gap;
    if (w) {
      const a = (C.a0 + C.a1) / 2 + (((u + l / 2) / r) * 180) / Math.PI, p = at(a, r);
      g.push().at(p[0], Y.cornice + 1.12, p[1]).rotY(a).text({ text: w, h: 0.6, w: l, spacing: 0.02, z: 0.0, mat: k.M.flat('#625F59') }).pop();
    }
    u += l;
  }
}

/* --------------------------------------------------------------------------------------------- Vorotilov */

/** The line of his entablature and parapet: it steps forward over the broad pilasters at the ends of the risalits. */
function vorotilovEntablature() {
  const e = 0.05, s = 0.16, w = 1.42;
  const run = (x0, x1) => [[x0, F + e + s], [x0 + w, F + e + s], [x0 + w, F + e], [x1 - w, F + e], [x1 - w, F + e + s], [x1, F + e + s]];
  return [[-92.12 - e - s, -19.01], ...run(-90.1 - e - s, -76.39 + e), [-76.38 + e, 14.51 + e], [-35.23 - e, 14.51 + e], ...run(-35.24 - e, FRONT.vorotilov)];
}

function vorotilov(g, k, M) {
  const bars = { frameMat: M.frameDark, frame: 0.09 };
  const W = {
    low: { w: 1.75, h: 2.95, sill: 2.1, bars: [2, 3], lit: 0.3, reveal: 0.35, ...bars },
    arch: { w: 1.88, h: 3.85, sill: 0.85, head: 'round', bars: [2, 3], lit: 0.45, reveal: 0.35, surround: { type: 'architrave', w: 0.3, proj: 0.09 }, ...bars },
    small: { w: 1.0, h: 1.0, sill: 0.45, bars: [1, 1], lit: 0.2, surround: { type: 'eared', w: 0.17, proj: 0.06 }, ...bars },
  };
  const RUN = { 0: { bays: 7, margin: 0.4 }, 1: { bays: 3, margin: 0.87 }, 2: { blank: true }, 3: { bays: 9, margin: 0 }, 4: { blank: true }, 5: { bays: 3, margin: 0.87 } };
  const portal = { door: { w: 2.0, h: 4.7, y: 0.32, mat: M.door, panels: [1, 4], transom: 1.0, reveal: 0.45 } };
  const side = { door: { w: 1.75, h: 4.7, y: 0.3, mat: M.frameDark, panels: [1, 4], transom: 0.9, reveal: 0.4 } };
  const upperPath = k.offsetPath(V_LINE, false, -V_BACK);
  const ground = g.facade({
    path: V_LINE, segments: RUN, trimMat: M.cementTrim,
    storeys: [{ h: Y.ledge, mat: M.cementRustic, window: W.low, belt: { h: 0.34, proj: 0.2, mat: M.cementTrim } }],
    each: ({ seg, bay }) => (seg === 5 && bay === 1 ? portal : seg === 3 && bay === 0 ? side : undefined),
  });
  const upper = g.facade({
    path: upperPath, y: Y.ledge, segments: RUN, trimMat: M.cementTrim,
    storeys: [
      { h: 5.78, mat: M.cement, window: W.arch, belt: { h: 0.36, proj: 0.05, mat: M.cementTrim } },
      { h: Y.order - Y.ledge - 5.78, mat: M.cement, window: W.small },
    ],
    orders: [
      { order: 'tuscan', from: 0, to: 1, type: 'pilaster', d: 0.95, proj: 0.24, mat: M.cement, where: (j, n, s) => s === 0 || (s === 3 && j > 0 && j < n) },
      { order: 'tuscan', from: 0, to: 1, type: 'half', d: 0.9, mat: M.cement, where: (j, n, s) => (s === 1 || s === 5) && (j === 1 || j === 2) },
    ],
  });
  g.mat(M.cementTrim);
  strip(g, V_LINE, upperPath, Y.ledge - 0.002, true);
  // the broad pilasters at the ends of both risalits
  const broad = g.part((p) => p.mat(M.cement).pilaster({ order: 'tuscan', h: Y.order - Y.ledge, d: 1.3, proj: 0.55 }));
  for (const s of [1, 5]) upper.segments[s].frame(() => { const L = upper.segments[s].len; g.put(broad, 0.68, Y.ledge, 0); g.put(broad, L - 0.68, Y.ledge, 0); });
  const ent = vorotilovEntablature();
  g.mat(M.cementTrim).entablature({ path: ent, y: Y.order, h: Y.cornice - Y.order, proj: 0.74, order: 'tuscan', dentils: true, modillions: true, friezeMat: M.cement });
  strip(g, ent.slice(1, 7), ent.slice(1, 7).map((p) => [p[0], F - V_BACK]), Y.order, false);
  strip(g, ent.slice(9), ent.slice(9).map((p) => [p[0], F - V_BACK]), Y.order, false);
  strip(g, [ent[0], ent[1]], [upperPath[0], upperPath[1]], Y.order, false);
  strip(g, [ent[7], ent[8]], [[ent[7][0], 14.51 - V_BACK], [ent[8][0], 14.51 - V_BACK]], Y.order, false);
  parapet(g, k, M.cement, M.cementTrim, k.offsetPath(ent, false, -0.22), Y.cornice, Y.parapet - Y.cornice);
  // plinth, broken at the doors
  g.mat(M.dark);
  const cd = -35.24 + ground.segments[5].centres[1], cs = -76.38 + ground.segments[3].centres[0];
  const L = V_LINE;
  for (const run of [[L[0], L[1], L[2], L[3], [cs - 1.0, 14.51]], [[cs + 1.0, 14.51], L[4], L[5], [cd - 1.15, F]], [[cd + 1.15, F], L[6]]]) g.sweep({ path: run, profile: [[0.08, 0], [0.08, 0.92], [0, 1.0]], caps: true });
  if (g.far) return;
  g.mat(M.granite).box({ w: 3.0, h: 0.32, d: 1.0, x: cd, z: F + 0.3, open: 'kb' }).box({ w: 2.4, h: 0.3, d: 0.8, x: cs, z: 14.51 + 0.25, open: 'kb' });
  // flat arches of wedges over the ground-floor openings
  const wedges = g.part((p) => {
    p.mat(M.cementTrim);
    const n = 5, y0 = 5.05, y1 = 6.15;
    for (let i = 0; i < n; i++) {
      const t0 = i / n - 0.5, t1 = (i + 1) / n - 0.5, a = 1.9, b = 2.75, up = i === 2 ? 0.3 : 0;
      p.extrude({ pts: [[t0 * a + 0.012, y0], [t1 * a - 0.012, y0], [t1 * b - 0.012, y1 + up], [t0 * b + 0.012, y1 + up]], z0: 0, z1: i === 2 ? 0.09 : 0.055, back: false });
    }
  });
  for (const s of ground.segments) s.frame(() => s.centres.forEach((x) => g.put(wedges, x, 0, 0)));
  if (g.mid) return;
  const bars1 = g.part((p) => grille(p, M.iron, W.low.w, W.low.h));
  for (const s of ground.segments) s.frame(() => s.centres.forEach((x, i) => { if (!(s.index === 5 && i === 1) && !(s.index === 3 && i === 0)) g.put(bars1, x, W.low.sill, -0.1); }));
  // imposts and keystones of the arched windows, the running scrolls
  const arch = g.part((p) => {
    p.mat(M.cementTrim);
    const y = W.arch.sill + W.arch.h - W.arch.w / 2;
    for (const s of [-1, 1]) p.box({ w: 0.5, h: 0.2, d: 0.13, x: s * 1.24, y: y - 0.2, z: 0.065, open: 'k' });
    key(p, 0.24, 0.36, 4.7, 5.4, 0.16);
  });
  const scroll = g.part((p) => p.mat(M.cementTrim).tube({ path: [[-0.24, 0.05, 0.05], [-0.06, 0.09, 0.06], [0.07, 0.2, 0.06], [0, 0.29, 0.06], [-0.1, 0.24, 0.06], [-0.05, 0.17, 0.06]], r: 0.03, segments: 3 }));
  for (const s of upper.segments) {
    if (!s.bays) continue;
    s.frame(() => {
      ornament(g, scroll, 0.1, s.len - 0.1, Y.ledge + 5.78 - 0.36, 0.02, 0.44);
      s.centres.forEach((x) => g.put(arch, x, Y.ledge, 0));
    });
  }
  // sunk panels of the parapet over the piers, seen as narrow frames
  g.mat(M.cementTrim);
  for (const x of [-86.2, -80.3, -31.4, -25.4]) g.box({ w: 1.5, h: 0.72, d: 0.08, x, y: Y.cornice + 0.45, z: F + 0.05 - 0.22 + 0.04, open: 'k' });
  for (const s of [1, 5]) ground.segments[s].frame(() => { for (const x of [1.0, 4.9 - 0.02, 8.95, 12.7]) if (s === 5 || x < 2 || x > 12) torch(g, k, M, x); });
  for (const x of [-76.0, -35.6]) drainpipe(g, M, x, 14.51, Y.cornice - 0.3);
}

/** A bronze torch-holder: a cartouche with scrolls and three lamps. */
function torch(g, k, M, x) {
  g.push().at(x, 3.6, 0).mat(M.bronze);
  g.extrude({ pts: [[-0.1, -0.5], [0.1, -0.5], [0.22, -0.1], [0.16, 0.35], [-0.16, 0.35], [-0.22, -0.1]], z0: 0, z1: 0.08, back: false });
  for (const s of [-1, 0, 1]) {
    g.tube({ path: [[0, -0.2, 0.06], [s * 0.28, -0.15, 0.3], [s * 0.42, 0.1, 0.34]], r: 0.025, segments: 5 });
    g.push().at(s * 0.42, 0.1, 0.34).lathe({ profile: [[0.03, 0], [0.08, 0.05], [0.06, 0.1]], segments: 8 });
    g.mat({ ...k.M.lamp }).ball({ r: 0.1, y: 0.2, segments: 8 });
    g.pop();
  }
  g.pop();
}

/* --------------------------------------------------------------------------------------- courts, back, roof */

function plainWalls(g, k, M, o) {
  const ring = o.ring;
  const window = { w: 1.35, h: 2.3, sill: 1.1, bars: [2, 3], lit: 0.4, frameMat: M.frame, surround: false };
  const spec = (pts, closed) => g.facade({
    path: pts, closed, bay: 3.9, margin: 0.6, trimMat: M.yard,
    storeys: [{ h: 4.9, mat: M.yard, window, belt: { h: 0.18, proj: 0.05 } }, { h: 5.4, mat: M.yard, window }, { h: 5.2, mat: M.yard, window: { ...window, h: 1.9 } }],
    cornice: { h: Y.cornice - Y.order, proj: 0.35 },
  });
  // from the end of the Sadovaya front round the back to the corner of Vorotilov's building
  const i = ring.findIndex((p) => Math.hypot(p[0] - 49.23, p[1] + 54.78) < 0.3);
  if (i >= 0) {
    const pts = [];
    for (let j = 0; j < ring.length; j++) {
      const p = ring[(i + j) % ring.length];
      pts.push(p);
      if (j && Math.hypot(p[0] + 92.12, p[1] + 19.01) < 0.3) break;
    }
    spec(pts, false);
  }
  if (!g.far) for (const h of o.holes) spec(h, true);
}

function roofs(g, k, M, o) {
  g.mat(M.flash);
  deck(g, o.ring, g.far ? [] : o.holes, Y.cornice - 0.02);
  g.mat(M.roof);
  const eave = k.offsetPath(o.ring, true, -1.0);
  if (!g.far) ringRoof(k, g, { outer: eave, courts: o.holes.map((h) => k.offsetPath(h, true, -0.02)), y: Y.cornice, h: 0.9, run: 1.7, mat: M.roof });
  // hipped roofs over the front ranges and the corner, hardly higher than the parapet
  const hip = (x0, x1, z0, z1, h) => {
    const m = (z0 + z1) / 2, r = (z1 - z0) / 2, y = Y.cornice, t = y + h;
    g.quad([x0, y, z1], [x1, y, z1], [x1 - r, t, m], [x0 + r, t, m]);
    g.quad([x1, y, z0], [x0, y, z0], [x0 + r, t, m], [x1 - r, t, m]);
    g.face([[x1, y, z1], [x1, y, z0], [x1 - r, t, m]]);
    g.face([[x0, y, z0], [x0, y, z1], [x0 + r, t, m]]);
  };
  hip(-90.4, FRONT.vorotilov, -1.8, 13.6, 3.0);
  hip(FRONT.vorotilov + 0.01, 86.2, 1.4, 12.2, 2.7);
  g.push().at(68.9, 0, -39.6).rotY(145);
  hip(-16, 19, -11.5, -1.2, 2.5);
  g.pop();
  if (g.far) return;
  const chimney = g.part((p) => p.mat(M.yard).box({ w: 1.5, h: 2.9, d: 0.8, open: 'b' }).mat(M.flash).box({ w: 1.66, h: 0.12, d: 0.96, y: 2.9 }));
  for (const [x, z] of [[-80, 9.6], [-62, 2.6], [-45, 9.8], [-26, 3], [-12, 9], [4, 4.6], [19, 9.2], [48, 9.2], [62, 4.6], [80, 8.8], [79, -20], [64, -38]]) g.put(chimney, x, Y.cornice + 0.8, z);
}

export function build(k, env) {
  const g = k.geo(env);
  const M = materials(k);
  const o = env.outline(OSM_ID);
  const f = greyWalls(g, k, M);
  greyDetails(g, k, M, f);
  colonnade(g, k, M);
  gable(g, k, M);
  corner(g, k, M);
  vorotilov(g, k, M);
  if (o) {
    plainWalls(g, k, M, o);
    roofs(g, k, M, o);
  }
  return g;
}
