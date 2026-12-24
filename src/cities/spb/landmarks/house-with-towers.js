/**
 * Дом с башнями, the Rosenstein house (K. Rosenstein and A. Belogrud, 1913–1917), Kamennoostrovsky 35 / Bolshoy pr. 75 on Leo
 * Tolstoy Square: a light plastered castle with dressings of rough dark stone. Dossier: docs/style/landmarks.md §4.6.
 *
 * The plan is the OSM outline (`-2139268`) with its two tower parts [M]. Heights and openings of the front were read off PastVu
 * 327644 (1958, long lens) with the 10.1 m of wall between the towers as the measure and checked against the mapped 39 m of the
 * towers [P]; the flanks follow PastVu 592674, 1561575, 1100317 and a KartaView picture of 2019 [P]. Good to about 0.4 m.
 *
 * - two hexagonal towers with a face parallel to the front hang on stepped corbels over a narrower hexagonal foot; each ends in a
 *   gallery of balusters with balls on its six posts;
 * - between them five floors of three windows: a pointed portal, blocks round the first-floor windows, small balconies on the
 *   axis, round-headed windows under a cornice with a balustrade, a steep seamed roof;
 * - left tower: windows at the first and second floor, right one: at the first and third; both a coupled pointed window above;
 *   the ring of a clock on the left one only;
 * - flanks: eleven and ten axes, pointed arches at the ground, strings on teeth over the ground floor and the second floor,
 *   round-headed windows with breasts, a long balustrade; on Leo Tolstoy Street two bay windows, the second arch is the gateway.
 *
 * Local frame: origin = the middle of the front between the towers, facing 250.7: +z = out onto the square, +x = south (Leo Tolstoy
 * Street), −x = north (Bolshoy Prospekt).
 */
import { hipBand } from '../../../world/landmark/ext/nevsky/roof.js';
import { offsetPath } from '../../../world/landmark/kit/facade.js';
import { balcony, balusters, bay, each, jambs, keystone, pointed, reveal, ring, rustic, sill, string, towerWindow } from './house-with-towers/stone.js';

const OSM_ID = -2139268;
/** Levels [P]: string over the ground floor, second string, cornice and top of the balustrade of the front. */
export const Y = { corbel0: 4.4, corbel1: 7.6, s1: 10.4, s2: 19.4, eave: 28.2, parapet: 30.45, ridge: 33.8, shaft: 33.6, gallery: 35.3, tower: 38.25 };
/** The towers: middle, side of the hexagon of the shaft and of the foot; the plane of their front faces is 2.76. */
export const T = { x: 8.73, z: -0.62, s: 3.9, foot: 3.05 };
/** Windows: axes of the front, foot of every floor, clear size. */
const AXES = [-3.43, 0, 3.43], W = 1.6;
const F = { f1: [10.5, 2.15], f2: [14.95, 2.15], f3: [19.5, 2.25], f4: [24, 1.9] };
/** Ends of the flanks in the plan: at the tower, at the neighbour. */
export const SOUTH = [[11, -2.94], [27.66, -38.58]], NORTH = [[-29.25, -32.96], [-10.75, -2.7]];
/** Axes of the flanks, metres from the tower along the wall: the southern ones measured on PastVu 592674 [P], the northern ones even [E]. */
export const AXIS = { south: [2.3, 5.55, 8.85, 12.4, 16, 19.8, 23.6, 27.3, 30.9, 34.2, 37.4], north: Array.from({ length: 10 }, (_, i) => 2.2 + i * 3.45) };
/** The gateway: the third axis of the southern flank. */
const GATE = { s: AXIS.south[2], w: 2.9, h: 5.0 };

export const meta = {
  id: 'house-with-towers',
  name: 'Дом с башнями',
  replaces: [OSM_ID],
  at: { e: -173.14, n: 2980.23 },
  facing: 250.67,
  ground: 'curb',
  radius: 62,
  height: 39,
  midTo: 800,
  flood: { color: '#FFE2B8', strength: 0.38 },
  lamps: [{ x: 0, y: 5, z: 1.6, I: 22, R: 9 }],
  glass: { use: 'room', look: [60, 18, 8, 24], trade: 11 },
  studio: { detail: [-8, 26, 0, -8, 30, 26] },
};

function materials(k) {
  const K = k.KIND;
  return {
    wall: k.mat(K.plaster, '#D9D5CB'),
    bay: k.mat(K.plaster, '#CAC6BC'),
    stone: k.mat(K.porous, '#848582'),
    foot: k.mat(K.stone, '#858684'),
    frame: k.mat(K.wood, '#54483C'),
    pipe: k.mat(K.flat, '#B5B1A7'),
    iron: k.mat(K.iron, '#26282A'),
    metal: k.mat(K.flat, '#3B4247'),
    yellow: k.M.flat('#E3B23A'),
    glass: k.M.glass,
    yard: k.mat(K.plaster, '#CDBF9E', { flood: 0 }),
    party: k.mat(K.plaster, '#BDB29A', { flood: 0 }),
    roof: k.mat(K.roof, '#5E6467', { pattern: k.PATTERN.seams, param: 60 }),
    light: k.mat(K.flat, '#FFE7C0'),
  };
}

/** The six corners of a tower from its left front corner on, left to right as seen from outside; `s` = side. */
export function hexagon(x, s, z = T.z) {
  const a = (s * Math.sqrt(3)) / 2;
  return [[x - s / 2, z + a], [x + s / 2, z + a], [x + s, z], [x + s / 2, z - a], [x - s / 2, z - a], [x - s, z]];
}

/** Frame of a wall from `a` to `b` (left to right from outside): x from its middle, +z out; `fn(length)`. */
function onWall(g, a, b, fn) {
  each([a, b], false, (p, q, l, ry) => {
    g.push().at((p[0] + q[0]) / 2, 0, (p[1] + q[1]) / 2).rotY(ry);
    fn(l);
    g.pop();
  });
}

/** Wall with its openings cut out near by; `holes`: outlines, or `[x, y, w, h, round]` for windows. */
function wall(g, m, { x0, x1, y0, y1, holes = [] }) {
  g.mat(m.wall);
  const cut = g.near ? holes.map((h) => (typeof h[0] !== 'number' ? h : h[4] ? pointed(h[0], h[1], h[1] + h[3] - h[2] / 2, h[2] / 2, h[2] / 2, 5) : [[h[0] - h[2] / 2, h[1]], [h[0] + h[2] / 2, h[1]], [h[0] + h[2] / 2, h[1] + h[3]], [h[0] - h[2] / 2, h[1] + h[3]]])) : [];
  const v = (p) => [p[0], p[1], 0];
  g.face([[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(v), cut.length ? { holes: cut.map((c) => c.map(v)) } : undefined);
}

const pane = (g, m, [x, y, w, h, round], lit = 0.38, bars = [2, 2]) => {
  g.mat(m.wall);
  g.window({ x, y, w, h, head: round ? 'round' : 'flat', reveal: 0.3, bars, frameMat: m.frame, sill: false, surround: false, lit });
};

/** A big pointed arch at the ground: ring, reveal, glass with the rays of the fanlight, the sign of the theatre. */
function portal(g, m, { x, a, ys, h, w, k, glass = 'shop', open = 0, sign = 0, foot = 0 }) {
  const z = -0.75, pts = pointed(x, foot, ys, a, h, g.seg(10, 5));
  g.mat(m.stone);
  ring(g, { x, y0: 0, ys, a, h, w, k, proj: 0.2 });
  if (g.near) {
    // a second, smooth order inside the rough one
    reveal(g, pts, 0.35);
    const b = a - 0.24, inner = pointed(x, foot, ys, b, h - 0.26, 10);
    g.extrude({ pts: pts.slice(1).concat([pts[0]], [inner[0]], inner.slice(1).reverse()), z0: -0.6, z1: -0.3, back: false });
    reveal(g, inner, 0.45, -0.32);
  }
  const b = g.near ? a - 0.24 : a, top = g.near ? h - 0.26 : h, zz = g.near ? z : 0.04;
  const glassPts = open ? pointed(x, open, Math.max(open, ys), b, top, 8) : pointed(x, foot + (g.near ? 0.5 : 0), ys, b, top, 8);
  const y0 = glassPts[0][1], y1 = ys + top;
  g.mat({ ...m.glass, aux: g.litAux(0.95) });
  g.pane({ x, y: y0, w: 2 * b, h: y1 - y0, z: zz, pts: glassPts, bars: [2, 2], frame: m.metal.rgb, glass, drawn: 1 });
  if (g.near) {
    g.mat(m.metal);
    if (!open) {
      g.box({ w: 2 * b, h: 0.5, d: 0.16, x, y: foot, z: z + 0.08, open: 'kb' });
      const n = Math.max(2, Math.round((2 * b) / 0.95));
      for (let i = 0; i <= n; i++) g.box({ w: 0.07, h: ys - foot, d: 0.12, x: x - b + (2 * b * i) / n, y: foot, z: z + 0.07, open: 'ktb' });
      for (const y of [foot + 2.4]) g.box({ w: 2 * b, h: 0.06, d: 0.1, x, y, z: z + 0.06, open: 'klr' });
    }
    g.box({ w: 2 * b, h: 0.14, d: 0.16, x, y: Math.max(open, ys) - 0.07, z: z + 0.08, open: 'klr' });
    // the rays
    const c = [x, Math.max(open, ys)];
    for (let i = 1; i <= 7; i++) {
      const t = (Math.PI * i) / 8, p = [Math.cos(t), Math.sin(t)];
      let r = b * 0.4;
      while (r < 4.5 && inside(glassPts, c[0] + p[0] * (r + 0.05), c[1] + p[1] * (r + 0.05))) r += 0.05;
      g.tube({ path: [[c[0] + p[0] * b * 0.4, c[1] + p[1] * b * 0.4, z + 0.04], [c[0] + p[0] * r, c[1] + p[1] * r, z + 0.04]], r: 0.03, segments: 4 });
    }
    g.tube({ path: Array.from({ length: 9 }, (_, i) => [c[0] + Math.cos((Math.PI * i) / 8) * b * 0.4, c[1] + Math.sin((Math.PI * i) / 8) * b * 0.4, z + 0.04]), r: 0.035, segments: 4 });
  }
  if (sign && g.near) {
    g.text({ text: 'ТЕАТР', x, y: ys + 0.95, z: z + 0.16, h: 0.42 * sign, w: 1.7 * sign, font: 'sans', bold: true, mat: m.yellow });
    g.text({ text: 'ИМЕНИ АНДРЕЯ МИРОНОВА', x, y: ys + 0.42, z: z + 0.16, h: 0.22 * sign, w: 2.7 * sign, font: 'sans', bold: true, mat: m.yellow });
  }
}

/** Is a point in a polygon? */
function inside(pts, x, y) {
  let r = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [a, b] = pts[i], [c, d] = pts[j];
    if (b > y !== d > y && x < ((c - a) * (y - b)) / (d - b) + a) r = !r;
  }
  return r;
}

/** The front between the towers. */
function front(g, m) {
  const half = 5.25, wide = 6.75, door = { a: 2.75, ys: 4.7, h: 3.55 };
  const w = (f, i, round) => [AXES[i], F[f][0], W, F[f][1], round];
  const f1 = [0, 1, 2].map((i) => w('f1', i)), f2 = [0, 1, 2].map((i) => w('f2', i)), f3 = [0, 1, 2].map((i) => w('f3', i)), f4 = [0, 1, 2].map((i) => w('f4', i, 1));
  wall(g, m, { x0: -wide, x1: wide, y0: 0, y1: Y.corbel1 + 0.3 + 1.8, holes: [pointed(0, 0.001, door.ys, door.a, door.h, g.seg(10, 5))] });
  wall(g, m, { x0: -half, x1: half, y0: 9.7, y1: Y.eave, holes: [...f1, ...f2, ...f3, ...f4] });
  portal(g, m, { x: 0, ...door, w: 0.62, k: 8, sign: 1.15, glass: 'shop' });
  g.mat(m.stone);
  string(g, [[-half, 0], [half, 0]], Y.s1);
  g.sweep({ path: [[-half, 0], [half, 0]], y: Y.s2 - 0.3, profile: [[0, 0], [0.16, 0.12], [0.16, 0.24], [0, 0.3]], caps: false });
  for (const i of [0, 2]) {
    rustic(g, { x: AXES[i], y: F.f1[0], w: W, h: F.f1[1] });
    rustic(g, { x: AXES[i], y: F.f3[0], w: W, h: F.f3[1] });
    sill(g, AXES[i], F.f2[0], W);
    if (g.near) keystone(g, AXES[i], F.f2[0] + F.f2[1] - 0.04, 0.72);
  }
  if (g.near) keystone(g, 0, F.f1[0] + F.f1[1] - 0.04, 0.72);
  // the axis: a gabled hood over the second floor, two balconies
  balcony(g, { x: 0, y: 14.0, w: 2.35, d: 0.95, h: 1.5, bracket: 1.25 });
  balcony(g, { x: 0, y: 23.2, w: 1.95, d: 0.8, h: 1.3, bracket: 0.95 });
  const top = F.f2[0] + F.f2[1];
  g.extrude({ pts: [[-1.3, top + 0.35], [1.3, top + 0.35], [1.3, top + 0.55], [0, top + 1.4], [-1.3, top + 0.55]], z0: 0, z1: 0.2, back: false });
  if (g.near) {
    g.extrude({ pts: [[-1.55, top + 0.5], [-1.4, top + 0.36], [0, top + 1.28], [1.4, top + 0.36], [1.55, top + 0.5], [0, top + 1.55]], z0: 0.15, z1: 0.42, back: true });
    for (const s of [-1, 1]) jambs(g, { x: s * 0.82, s, y0: F.f2[0], y1: top + 0.35, w: 0.26, proj: 0.1 });
  }
  for (const [i, x] of AXES.entries()) {
    ring(g, { x, y0: F.f4[0], ys: F.f4[0] + F.f4[1] - W / 2, a: W / 2, h: W / 2, w: 0.27, k: 4, proj: 0.11 });
    if (i !== 1) sill(g, x, F.f4[0], W);
  }
  for (const [f, list] of Object.entries({ f1, f2, f3, f4 })) for (const o of list) pane(g, m, o, f === 'f4' ? 0.45 : 0.38);
  crown(g, m, [[-half, 0], [half, 0]], { x: [-1.7, 1.7], h: Y.parapet - Y.eave, bays: 3 });
  // drainpipes beside the towers
  if (g.near) {
    g.mat(m.pipe);
    for (const s of [-1, 1]) g.tube({ path: [[s * 4.3, Y.eave - 1.0, 0.16], [s * 4.95, Y.eave - 1.75, 0.16], [s * 4.95, 0.3, 0.16], [s * 4.95, 0.15, 0.35]], r: 0.085, segments: 6 });
  }
}

/** Cornice on teeth and corbels with a balustrade on it, along a wall; `x`: corbels from its middle; `h` of the balustrade. */
function crown(g, m, path, { x, h, bays, y = Y.eave }) {
  const out = 0.5;
  g.mat(m.stone);
  string(g, path, y, { out, h: 0.72 });
  if (g.near) {
    onWall(g, path[0], path[1], () => {
      for (const c of x) {
        for (const [w, hh, dy] of [[0.72, 0.42, 1.1], [0.42, 0.42, 1.5]]) g.box({ w, h: hh, d: 0.42 - (dy - 1.1) * 0.4, x: c, y: y - dy, z: (0.42 - (dy - 1.1) * 0.4) / 2, open: 'k' });
      }
    });
  }
  const off = offsetPath(path, false, 0.22);
  balusters(g, off, { y: y - 0.02, h, bays, base: 0.34, rail: 0.36, thick: 0.4, post: 0.5, pitch: 0.42 });
}

/** A tower: `side` −1 = left with the clock, 1 = right. */
function tower(g, m, side) {
  const cx = side * T.x, hex = hexagon(cx, T.s), foot = hexagon(cx, T.foot), grow = (o) => hexagon(cx, T.s + (o * 2) / Math.sqrt(3));
  // faces: 0 = front, 1 = right of it ... ; the outer one looks along the flank, the inner one onto the front wall
  const outer = side > 0 ? 1 : 5, inner = side > 0 ? 5 : 1;
  const base = 9.7;
  g.mat(m.wall);
  // the foot with its doors
  each(foot, true, (a, b, l, ry, i) => {
    g.push().at((a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2).rotY(ry);
    const door = i === 0 || i === outer, o = pointed(0, 0.001, 2.55, 0.62, 0.62, 6);
    wall(g, m, { x0: -l / 2, x1: l / 2, y0: 0, y1: Y.corbel0 + 0.1, holes: door ? [o] : [] });
    if (door) {
      g.mat(m.stone);
      ring(g, { x: 0, y0: 0, ys: 2.55, a: 0.62, h: 0.62, w: 0.22, k: 4, proj: 0.1 });
      if (g.near) reveal(g, o, 0.3);
      g.mat({ ...m.glass, aux: g.litAux(0.9) });
      g.pane({ x: 0, y: 0.3, w: 1.24, h: 2.87, z: g.near ? -0.28 : 0.03, head: 'round', bars: [2, 2], frame: m.frame.rgb, glass: 'shop', drawn: 1 });
      if (g.near) {
        g.mat(m.frame);
        g.box({ w: 1.24, h: 0.42, d: 0.1, z: -0.24, open: 'k' });
      }
    }
    g.mat(m.stone);
    for (const s of [-1, 1]) jambs(g, { x: (s * l) / 2, s: -s, y0: 0, y1: Y.corbel0, w: 0.26, proj: 0.05 });
    g.pop();
  });
  // the stepped corbels: three tiers on teeth
  g.mat(m.stone);
  const step = (T.s - T.foot) * (Math.sqrt(3) / 2);
  for (const [i, [y0, y1, o0, o1]] of [[Y.corbel0, 5.15, -step, -step + 0.42], [5.15, 6.35, -step + 0.36, -step + 0.86], [6.35, Y.corbel1, -0.14, 0.34]].entries()) {
    const h = y1 - y0;
    g.sweep({ path: grow(o0), closed: true, y: y0, profile: [[-0.4, 0], [0, 0], [0.02, h * 0.42], [o1 - o0 - 0.06, h * 0.52], [o1 - o0, h * 0.62], [o1 - o0, h * 0.92], [(o1 - o0) * 0.8, h], [-0.3, h]] });
    if (!g.near) continue;
    const tooth = g.part((p) => p.box({ w: 0.26, h: h * 0.5, d: o1 - o0 - 0.08, z: (o1 - o0 - 0.08) / 2, open: 'kt' }));
    each(grow(o0), true, (a, b, l, ry, j) => {
      if (j === 3 || j === 4) return;
      const n = Math.round(l / 0.62);
      for (let q = 0; q < n; q++) g.put(tooth, a[0] + ((b[0] - a[0]) * (q + 0.5)) / n, y0 + h * 0.03, a[1] + ((b[1] - a[1]) * (q + 0.5)) / n, ry);
    });
    if (i === 0) g.face(foot.map((p) => [p[0], y0, p[1]]).reverse());
  }
  // the shaft
  const high = [0, 23.8, 1.9, 1.96], narrow = [0, 28.0, 0.95, 1.75];
  each(hex, true, (a, b, l, ry, i) => {
    g.push().at((a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2).rotY(ry);
    const f1 = [0, F.f1[0], W, F.f1[1]], f2 = [0, F.f2[0], W, F.f2[1]], f3 = [0, F.f3[0], W, F.f3[1]], slim = (f) => [0, F[f][0], 1.0, F[f][1]];
    const list = i === 0 ? (side < 0 ? [f1, f2] : [f1, f3]) : i === outer ? [f1, f2] : i === inner ? [slim('f2'), slim('f3'), slim('f4')] : [];
    const goth = i === 0 ? high : i === outer ? narrow : null;
    wall(g, m, { x0: -l / 2, x1: l / 2, y0: Y.corbel1 - 0.1, y1: Y.shaft + 0.2, holes: goth ? [...list, goth] : list });
    for (const o of list) pane(g, m, o);
    g.mat(m.stone);
    for (const o of list) {
      if (o === f1) rustic(g, { x: 0, y: o[1], w: o[2], h: o[3] });
      else {
        sill(g, 0, o[1], o[2]);
        if (g.near) keystone(g, 0, o[1] + o[3] - 0.04, 0.72);
      }
    }
    if (goth) towerWindow(g, { x: 0, y: goth[1], w: goth[2], h: goth[3], rise: i === 0 ? 2.45 : 1.25, m });
    if (i === 0 && side < 0) dial(g, m, 31.15);
    // the quoins
    if (i !== 3 && i !== 4) {
      g.mat(m.stone);
      for (const s of [-1, 1]) {
        if (g.near) {
          const n = Math.round((Y.shaft - Y.corbel1) / 0.47), h = (Y.shaft - Y.corbel1) / n;
          for (let q = 0; q < n; q++) {
            const w = (q + (s > 0 ? 1 : 0)) % 2 ? 0.5 : 0.26;
            g.box({ w: w + 0.03, h: h - 0.025, d: 0.055, x: s * (l / 2 - w / 2 + 0.015), y: Y.corbel1 + q * h, z: 0.0275, open: 'k' });
          }
        } else g.box({ w: 0.38, h: Y.shaft - Y.corbel1, d: 0.05, x: s * (l / 2 - 0.19), y: Y.corbel1, z: 0.025, open: 'ktb' });
      }
    }
    g.pop();
  });
  g.mat(m.stone);
  string(g, hex, Y.s1, { closed: true });
  // the crown: two cornices on teeth, a gallery of balusters, balls on the posts
  string(g, hex, 34.3, { closed: true, out: 0.62, h: 0.95 });
  g.mat(m.stone);
  g.wall({ path: grow(0.32), closed: true, y: 34.2, h: 0.95 });
  string(g, grow(0.32), Y.gallery, { closed: true, out: 0.3, h: 0.5 });
  const gal = grow(0.22);
  balusters(g, gal, { y: Y.gallery, h: Y.tower - Y.gallery, closed: true, base: 0.5, rail: 0.62, thick: 0.44, post: 0.62, pitch: 0.55, ball: 0.29 });
  g.mat(m.roof);
  g.face(grow(0.3).map((p) => [p[0], Y.gallery + 0.02, p[1]]), { concave: true });
}

/** The ring of the clock on the left tower: twelve marks on a dark ring round a light middle. */
function dial(g, m, y) {
  g.push().at(0, y, 0).rotX(90);
  g.mat(m.stone);
  g.torus({ R: 1.42, r: 0.09, y: 0.06, segments: g.seg(30, 14), sides: g.seg(6, 4) });
  g.torus({ R: 0.9, r: 0.06, y: 0.05, segments: g.seg(26, 12), sides: g.seg(5, 4) });
  g.pop();
  g.mat(m.bay);
  const n = g.seg(30, 14);
  const circle = (r, z, back) => Array.from({ length: n }, (_, i) => [r * Math.cos((2 * Math.PI * i) / n), y + r * Math.sin((2 * Math.PI * i) / n), z]);
  g.face(circle(1.4, 0.04));
  if (!g.near) return;
  g.mat(m.stone);
  for (let i = 0; i < 12; i++) {
    const a = (i * 30 * Math.PI) / 180;
    g.push().at(1.16 * Math.sin(a), y + 1.16 * Math.cos(a), 0.04).rotZ((-a * 180) / Math.PI);
    g.box({ w: 0.12, h: 0.36, d: 0.05, y: -0.18, z: 0.025, open: 'k' });
    g.pop();
  }
}

/** A flank: `a`, `b` its ends left to right; `dir` 1 = the tower at the left end (Leo Tolstoy Street), −1 = at the right end. */
function flank(g, m, [a, b], dir) {
  onWall(g, a, b, (L) => {
    const south = dir > 0, ax = (south ? AXIS.south : AXIS.north).map((s) => dir * (s - L / 2)), n = ax.length;
    const top = 29.4, w = 1.25, bays = south ? [3, 7] : [], loggia = south ? -1 : 7, big = south ? -1 : 3;
    const x0 = dir > 0 ? -L / 2 - 1.2 : -L / 2, x1 = dir > 0 ? L / 2 : L / 2 + 1.2;
    const holes = [], panes = [], add = (o, lit) => { holes.push(o); panes.push([o, lit]); };
    const arches = south ? [{ i: 0, a: 1.45, ys: 4.9, h: 2.6 }, { i: 2, a: 1.45, ys: 5.0, h: 2.35, gate: true }] : ax.map((_, i) => ({ i, a: i === 1 || i === 4 ? 1.36 : 1.16, ys: 4.4, h: i === 1 || i === 4 ? 2.6 : 2.2 }));
    for (const q of arches) holes.push(pointed(ax[q.i], 0.001, q.ys, q.a, q.h, g.seg(10, 5)));
    for (let i = 0; i < n; i++) {
      const x = ax[i], inBay = bays.includes(i);
      if (south && i > 2) {
        if (!inBay) add([x, 6.3, 1.1, 1.9], 0.4);
        add([x, 2.4, 1.05, 1.6], 0.3);
      }
      if (!inBay) add([x, F.f1[0], w, F.f1[1]]);
      if (!inBay && i !== loggia) add([x, F.f2[0], w, F.f2[1] - 0.1]);
      if ((south ? i < 3 : i % 2 === 0) && i !== loggia) add([x, F.f3[0] + 0.45, 1.0, 1.5]);
      if (i !== loggia) add([x, F.f4[0] - 0.4, 1.3, 2.3, 1]);
    }
    wall(g, m, { x0, x1, y0: 0, y1: Y.eave, holes });
    for (const [o, lit] of panes) pane(g, m, o, lit, o[4] ? [2, 3] : [2, 2]);
    for (const q of arches) portal(g, m, { x: ax[q.i], a: q.a, ys: q.ys, h: q.h, w: 0.42, k: 6, open: q.gate ? GATE.h : 0, sign: south ? 0.8 : 0, glass: south || q.i < 4 ? 'shop' : 'room' });
    g.mat(m.stone);
    string(g, [[x0, 0], [x1, 0]], Y.s1);
    string(g, [[x0, 0], [x1, 0]], Y.s2, { out: 0.2, h: 0.4 });
    for (let i = 0; i < n; i++) {
      const x = ax[i], inBay = bays.includes(i);
      if (!inBay) {
        if (i % 2 === 0 || !south) rustic(g, { x, y: F.f1[0], w, h: F.f1[1] });
        else if (g.near) keystone(g, x, F.f1[0] + F.f1[1] - 0.04, 0.6);
        if (i !== loggia) sill(g, x, F.f2[0], w);
        if (g.near && south && i > 2) { sill(g, x, 6.3, 1.1); jambs(g, { x: x - 0.55, s: -1, y0: 7.6, y1: 8.4, w: 0.22, proj: 0.08 }); jambs(g, { x: x + 0.55, s: 1, y0: 7.6, y1: 8.4, w: 0.22, proj: 0.08 }); }
      }
      if (i === loggia) continue;
      ring(g, { x, y0: 23.6, ys: 25.25, a: 0.65, h: 0.65, w: 0.22, k: 4, proj: 0.1, jamb: g.near });
      g.mat(m.bay);
      balcony(g, { x, y: 23.0, w: 1.75, d: 0.5, h: 1.0, bracket: 0.4, box: true });
      g.mat(m.stone);
      // a blind pointed niche in rough blocks over the second string
      if (g.near && south && [3, 5, 7].includes(i)) ring(g, { x, y0: 19.9, ys: 20.5, a: 0.5, h: 0.95, w: 0.26, k: 3, proj: 0.08 });
      // round lights between the arches on Bolshoy Prospekt
      if (!south && i + 1 < n) {
        const c = (x + ax[i + 1]) / 2;
        if (g.near) ring(g, { x: c, y0: 7.9, ys: 7.9, a: 0.42, h: 0.42, w: 0.24, k: 3, proj: 0.1, key: false, jamb: false });
        g.push().at(c, 7.9, 0);
        if (g.near) { g.push().rotZ(180); ring(g, { x: 0, y0: 0, ys: 0, a: 0.42, h: 0.42, w: 0.24, k: 3, proj: 0.1, key: false, jamb: false }); g.pop(); }
        g.mat({ ...m.glass, aux: g.litAux(0.3) });
        g.pane({ x: 0, y: -0.43, w: 0.86, h: 0.86, z: 0.03, pts: Array.from({ length: 10 }, (_, j) => [0.43 * Math.cos((j * Math.PI) / 5), 0.43 * Math.sin((j * Math.PI) / 5)]), bars: [1, 1], frame: m.metal.rgb, glass: 'church', drawn: 1 });
        g.mat(m.stone);
        g.pop();
      }
    }
    for (const i of bays) bay(g, { x: ax[i], m });
    if (loggia > 0) hanging(g, m, ax[loggia]);
    if (big > 0) { g.mat(m.stone); balcony(g, { x: ax[big], y: F.f1[0] + 0.05, w: 3.0, d: 1.2, h: 1.1, bracket: 2.2 }); }
    // the crown
    const post = Math.round(L / 3.45);
    crown(g, m, [[x0, 0], [x1, 0]], { x: Array.from({ length: post - 1 }, (_, i) => -L / 2 + ((i + 1) * L) / post), h: top - Y.eave, bays: Math.round((x1 - x0) / 1.75) });
    if (g.near) {
      g.mat(m.pipe);
      for (const i of south ? [4, 8] : [2, 6]) { const x = (ax[i] + ax[i - 1]) / 2 + 0.5; g.tube({ path: [[x, Y.eave - 0.9, 0.14], [x, 0.4, 0.14], [x, 0.18, 0.32]], r: 0.075, segments: 6 }); }
      if (south) {
        // the lamp and the open leaves of the gateway, the awning of the cafe under the first bay window
        g.mat(m.metal);
        const c = ax[3];
        g.push().at(c, 2.9, 0).rotY(-90);
        g.extrude({ pts: [[0, 1.1], ...Array.from({ length: 7 }, (_, i) => [1.0 * Math.sin((i * Math.PI) / 12), 1.1 * Math.cos((i * Math.PI) / 12)]), [0, 0]], z0: -1.15, z1: 1.15, smooth: true });
        g.pop();
      }
    }
  });
}

/** The hanging loggia of the third and fourth floors on Bolshoy Prospekt: four scroll corbels, a balcony, posts with an arch. */
function hanging(g, m, x) {
  const y0 = 18.0, w = 4.0, d = 0.95;
  g.mat(m.stone);
  for (let i = 0; i < 4; i++) {
    g.push().at(x - w / 2 + 0.35 + (i * (w - 0.7)) / 3, y0, 0).rotY(-90);
    g.extrude({ pts: g.near ? [[0, 0], [d, 0], [d, -0.35], [d - 0.2, -0.6], [d - 0.3, -1.1], [d - 0.55, -1.45], [0.2, -1.75], [0, -1.8]] : [[0, 0], [d, 0], [0, -1.8]], z0: -0.2, z1: 0.2 });
    g.pop();
  }
  g.box({ w: w + 0.2, h: 0.3, d: d + 0.15, x, y: y0, z: (d + 0.15) / 2, open: 'k' });
  g.push().at(x, y0 + 0.3, 0);
  balusters(g, [[-w / 2 + 0.1, 0.1], [-w / 2 + 0.1, d - 0.05], [w / 2 - 0.1, d - 0.05], [w / 2 - 0.1, 0.1]], { y: 0, h: 1.05, post: 0.3, thick: 0.22, base: 0.1, rail: 0.16, pitch: 0.3, bays: 1 });
  g.pop();
  g.mat(m.bay);
  const path = [[x - w / 2 + 0.3, 0], [x - w / 2 + 0.3, 0.5], [x + w / 2 - 0.3, 0.5], [x + w / 2 - 0.3, 0]];
  g.wall({ path, y: y0 + 0.3, h: 7.9 });
  g.mat(m.stone);
  g.sweep({ path, y: y0 + 8.1, profile: [[0, 0], [0.22, 0.12], [0.22, 0.32], [0, 0.4]], caps: false });
  g.face([...path].reverse().map((p) => [p[0], y0 + 8.4, p[1]]).reverse());
  g.push().at(x, 0, 0.5);
  for (const s of [-1, 0, 1]) {
    if (g.near) jambs(g, { x: s * 1.05 + 0.42, s: 1, y0: y0 + 1.4, y1: y0 + 4.2, w: 0.18, proj: 0.1 });
    g.window({ x: s * 1.05, y: y0 + 1.4, w: 0.8, h: 2.8, z: 0.02, reveal: 0, bars: [1, 3], frameMat: m.frame, sill: false, surround: false, lit: 0.45 });
    g.window({ x: s * 1.05, y: y0 + 5.2, w: 0.8, h: 2.1, z: 0.02, reveal: 0, head: 'round', bars: [1, 2], frameMat: m.frame, sill: false, surround: false, lit: 0.45 });
    g.mat(m.stone);
  }
  g.box({ w: w - 0.5, h: 0.3, d: 0.14, y: y0 + 4.6, z: 0.07, open: 'k' });
  g.pop();
}

const area = (r) => r.reduce((s, p, i) => { const q = r[(i + 1) % r.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;

/** The plan: the mapped outline, the courtyard without its smallest jogs, the ways of the gate. */
export function plan(env) {
  const o = env.outline(OSM_ID), raw = o.holes[0].map((p) => [p[0], p[1]]);
  // drop corners that stand less than half a metre off the line between their neighbours
  let hole = raw.slice(), again = true;
  while (again && hole.length > 6) {
    again = false;
    for (let i = 0; i < hole.length; i++) {
      const p = hole[(i + hole.length - 1) % hole.length], q = hole[i], r = hole[(i + 1) % hole.length], l = Math.hypot(r[0] - p[0], r[1] - p[1]) || 1;
      if (Math.abs((r[0] - p[0]) * (q[1] - p[1]) - (r[1] - p[1]) * (q[0] - p[0])) / l < 0.45) { hole.splice(i, 1); again = true; break; }
    }
  }
  if (area(hole) * area(o.ring) > 0) hole = hole.reverse();
  // the way in: from the third axis of Leo Tolstoy Street to the wall of the yard that is nearest
  const [a, b] = SOUTH, l = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], c = [a[0] + u[0] * GATE.s, a[1] + u[1] * GATE.s];
  const gate = [-1, 1].map((s) => [c[0] + (s * u[0] * GATE.w) / 2, c[1] + (s * u[1] * GATE.w) / 2]);
  let best = null;
  for (let i = 0; i < hole.length; i++) {
    const p = hole[i], q = hole[(i + 1) % hole.length], ll = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (ll < 1.6) continue;
    const t = Math.min(0.5, 1.3 / ll), mid = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], d = Math.hypot(mid[0] - c[0], mid[1] - c[1]);
    if (!best || d < best.d) best = { i, d, t, p, q };
  }
  const at = (t) => [best.p[0] + (best.q[0] - best.p[0]) * t, best.p[1] + (best.q[1] - best.p[1]) * t];
  let mouth = [at(0.5 - best.t), at(0.5 + best.t)];
  // left jamb to left jamb: the shorter pair of walls
  const cross = Math.hypot(mouth[0][0] - gate[0][0], mouth[0][1] - gate[0][1]) + Math.hypot(mouth[1][0] - gate[1][0], mouth[1][1] - gate[1][1]);
  const other = Math.hypot(mouth[1][0] - gate[0][0], mouth[1][1] - gate[0][1]) + Math.hypot(mouth[0][0] - gate[1][0], mouth[0][1] - gate[1][1]);
  if (other < cross) mouth = [mouth[1], mouth[0]];
  return { ring: o.ring, hole, gate, mouth, yard: best.i, t: best.t };
}

/** The walls behind, the yard, the roofs, the gateway. */
function body(g, m, env) {
  const { hole, gate, mouth, yard, t } = plan(env), east = 28.2;
  const back = [SOUTH[1], [19.08, -42.72], [-7.49, -55.3], [-11.24, -49.6], [-13.18, -46.51], [-17.83, -39.95], NORTH[0]];
  g.mat(m.party);
  g.wall({ path: back, y: -0.6, h: east + 0.6 });
  // footing of the fronts
  g.mat(m.foot);
  for (const [a, b] of [SOUTH, NORTH, [[-6.75, 0], [6.75, 0]]]) onWall(g, a, b, (l) => g.box({ w: l, h: 0.62, d: 0.9, y: -0.6, z: -0.42, open: 'kb' }));
  for (const s of [-1, 1]) g.prism({ pts: hexagon(s * T.x, T.foot + 0.05), y: -0.6, h: 0.62 });
  const window = { w: 1.2, h: 2.0, sill: 0.95, bars: [2, 2], surround: false, lit: 0.35, glass: 'room' };
  g.mat(m.yard);
  hole.forEach((a, i) => {
    const b = hole[(i + 1) % hole.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (i === yard) {
      // the yard wall over the mouth of the gateway
      onWall(g, a, b, () => {
        const c = l * t, h = 4;
        g.mat(m.yard);
        g.face([[-l / 2, 0, 0], [-c, 0, 0], [-c, h, 0], [c, h, 0], [c, 0, 0], [l / 2, 0, 0], [l / 2, east - 0.4, 0], [-l / 2, east - 0.4, 0]], { concave: true });
      });
    } else if (l < 2.2 || g.far) { g.mat(m.yard); g.wall({ path: [a, b], y: 0, h: east - 0.4 }); }
    else g.facade({ path: [a, b], y: 0, bay: 3.2, trimMat: m.yard, storeys: [4.6, 4.6, 4.6, 4.6, 4.6, 4.8].map((h) => ({ h, mat: m.yard, window })) });
  });
  g.mat(m.yard);
  const P = (p, y) => [p[0], y, p[1]], h = 4;
  g.ao(0.5);
  g.quad(P(gate[0], 0), P(mouth[0], 0), P(mouth[0], h), P(gate[0], GATE.h));
  g.quad(P(mouth[1], 0), P(gate[1], 0), P(gate[1], GATE.h), P(mouth[1], h));
  g.ao(0.4);
  g.quad(P(mouth[0], h), P(mouth[1], h), P(gate[1], GATE.h), P(gate[0], GATE.h));
  g.ao(1);
  if (g.near) {
    g.mat(m.light);
    g.ball({ r: 0.16, x: (gate[0][0] + mouth[1][0]) / 2, y: 3.9, z: (gate[0][1] + mouth[1][1]) / 2, segments: 8, rings: 6 });
    g.mat(m.iron);
    for (const [p, q, s] of [[gate[0], mouth[0], 1], [gate[1], mouth[1], -1]]) {
      const l = Math.hypot(q[0] - p[0], q[1] - p[1]), u = [(q[0] - p[0]) / l, (q[1] - p[1]) / l], v = [s * -u[1] * -0.08, s * u[0] * -0.08];
      const at = (d, y) => [p[0] + u[0] * d + v[0], y, p[1] + u[1] * d + v[1]];
      for (let i = 0; i <= 9; i++) g.tube({ path: [at(0.9 + i * 0.15, 0.08), at(0.9 + i * 0.15, 3.4)], r: 0.016, segments: 4 });
      for (const y of [0.12, 1.1, 3.1]) g.tube({ path: [at(0.9, y), at(2.25, y)], r: 0.026, segments: 4 });
    }
  }
  // the roof: from the walls to a ridge round the yard, a steep one behind the front
  const outer = [NORTH[0], NORTH[1], [-5.2, -0.3], [5.2, -0.3], SOUTH[0], ...back.slice(0, -1)], inner = hole.slice().reverse(), ridge = offsetPath(inner, true, 3.6);
  g.mat(m.roof);
  hipBand(g, outer, ridge, east, 31.2);
  hipBand(g, offsetPath(inner, true, -0.2), ridge, east - 0.35, 31.2);
  const A = [-5.6, Y.eave, -0.35], B = [5.6, Y.eave, -0.35], C = [5.6, Y.ridge, -4.4], D = [-5.6, Y.ridge, -4.4], E = [5.6, 30, -9.5], G = [-5.6, 30, -9.5];
  g.quad(A, B, C, D);
  g.quad(D, C, E, G);
  g.face([B, [5.6, 29, -9.5], E, C]);
  g.face([[-5.6, 29, -9.5], A, D, G]);
  if (g.far) return;
  // chimneys
  g.mat(m.wall);
  const stack = (x, z, w, d, y0, y1) => {
    g.mat(m.wall);
    g.box({ w, d, h: y1 - y0, x, y: y0, z, open: 'b' });
    g.mat(m.stone);
    g.box({ w: w + 0.24, d: d + 0.24, h: 0.24, x, y: y1, z });
  };
  stack(-4.0, -4.6, 1.5, 0.8, 32.6, 35.6);
  stack(4.6, -4.4, 0.9, 0.8, 32.6, 35.6);
  for (const [[a, b], dir, list] of [[SOUTH, 1, [4.5, 7, 14.5, 17, 19.5, 26, 34]], [NORTH, -1, [5, 12, 18.5, 26, 32]]]) {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    for (const s of list) {
      const d = dir > 0 ? s : l - s;
      g.push().at(a[0] + u[0] * d + u[1] * 3.2, 0, a[1] + u[1] * d - u[0] * 3.2).rotY((Math.atan2(-u[1], u[0]) * 180) / Math.PI);
      stack(0, 0, s % 1 ? 1.7 : 1.0, 0.75, 28.4, 31.9);
      g.pop();
    }
  }
}

export function build(k, env) {
  const g = k.geo(env), m = materials(k);
  if (g.far) {
    farHouse(g, m, env);
    return g;
  }
  front(g, m);
  tower(g, m, -1);
  tower(g, m, 1);
  flank(g, m, SOUTH, 1);
  flank(g, m, NORTH, -1);
  body(g, m, env);
  return g;
}

/** From far off: the masses in their colours, windows as a pattern, the towers with their dark crowns and corbels. */
function farHouse(g, m, env) {
  for (const [a, b, n] of [[[-5.25, 0], [5.25, 0], 3], [...SOUTH, AXIS.south.length], [...NORTH, AXIS.north.length]]) {
    onWall(g, a, b, (l) => {
      g.mat(m.wall);
      g.quad([-l / 2, 0, 0], [l / 2, 0, 0], [l / 2, Y.eave, 0], [-l / 2, Y.eave, 0]);
      if (n === 3) for (const s of [-1, 1]) g.quad([s * 6 - 0.8, 0, -0.01], [s * 6 + 0.8, 0, -0.01], [s * 6 + 0.8, 8, -0.01], [s * 6 - 0.8, 8, -0.01]);
      g.mat(m.stone);
      for (const [y, h] of [[Y.s1 - 0.45, 0.45], [Y.s2 - 0.35, 0.35]]) g.box({ w: l, h, d: 0.24, y, z: 0.12, open: 'k' });
      g.box({ w: l, h: n === 3 ? 3 : 1.9, d: 0.5, y: Y.eave - 0.7, z: 0.2, open: 'k' });
      for (let i = 0; i < n; i++) {
        const x = n === 3 ? AXES[i] : -l / 2 + ((i + 0.6) * l) / n;
        for (const [y, h] of [F.f1, F.f2, F.f4]) {
          g.mat({ ...m.glass, aux: g.litAux(0.4) });
          g.quad([x - 0.65, y, 0.04], [x + 0.65, y, 0.04], [x + 0.65, y + h, 0.04], [x - 0.65, y + h, 0.04]);
        }
      }
      if (n === 3) g.face(pointed(0, 0, 4.7, 2.75, 3.55, 4).map((p) => [p[0], p[1], 0.05]), { concave: true });
    });
  }
  for (const s of [-1, 1]) {
    const cx = s * T.x, grow = (o) => hexagon(cx, T.s + (o * 2) / Math.sqrt(3));
    g.mat(m.wall);
    g.wall({ path: hexagon(cx, T.foot), closed: true, y: 0, h: Y.corbel0 + 0.2 });
    g.wall({ path: hexagon(cx, T.s), closed: true, y: Y.corbel1, h: Y.shaft - Y.corbel1 });
    g.mat(m.stone);
    g.sweep({ path: hexagon(cx, T.foot), closed: true, y: Y.corbel0, profile: [[0, 0], [0.6, 1.4], [1.3, 2.6], [1.3, 3.2], [0.9, 3.3]] });
    g.wall({ path: grow(0.1), closed: true, y: Y.s1 - 0.4, h: 0.4 });
    g.wall({ path: grow(0.4), closed: true, y: Y.shaft, h: 2.2 });
    g.wall({ path: grow(0.3), closed: true, y: Y.shaft + 2.2, h: Y.tower - Y.shaft - 2.2 });
    g.face(grow(0.3).map((p) => [p[0], Y.tower - 0.6, p[1]]), { concave: true });
    g.face(grow(0.4).map((p) => [p[0], Y.shaft, p[1]]).reverse(), { concave: true });
    for (const [y, h, w] of [[F.f1[0], F.f1[1], 1.6], [s < 0 ? F.f2[0] : F.f3[0], 2.2, 1.6], [23.8, 3.6, 1.9]]) {
      g.mat({ ...m.glass, aux: g.litAux(0.4) });
      const z = T.z + (T.s * Math.sqrt(3)) / 2 + 0.04;
      g.quad([cx - w / 2, y, z], [cx + w / 2, y, z], [cx + w / 2, y + h, z], [cx - w / 2, y + h, z]);
    }
  }
  body(g, m, env);
}

/** Walls, the feet of the towers, the gateway open to the yard. */
export function collision(c, env) {
  const { hole, gate, mouth, yard } = plan(env), top = 28.2;
  const back = [SOUTH[1], [19.08, -42.72], [-7.49, -55.3], [-11.24, -49.6], [-13.18, -46.51], [-17.83, -39.95], NORTH[0]];
  c.wall([-6.75, 0], [6.75, 0], 0, top);
  c.wall(SOUTH[0], gate[0], 0, top);
  c.wall(gate[1], SOUTH[1], 0, top);
  c.wall(gate[0], gate[1], GATE.h, top);
  c.wall(NORTH[0], NORTH[1], 0, top);
  for (let i = 0; i + 1 < back.length; i++) c.wall(back[i], back[i + 1], 0, top);
  c.wall(gate[0], mouth[0], 0, 4);
  c.wall(mouth[1], gate[1], 0, 4);
  hole.forEach((a, i) => {
    const b = hole[(i + 1) % hole.length];
    if (i !== yard) { c.wall(a, b, 0, top); return; }
    const d = (p) => Math.hypot(p[0] - a[0], p[1] - a[1]), [p, q] = d(mouth[0]) < d(mouth[1]) ? mouth : [mouth[1], mouth[0]];
    c.wall(a, p, 0, top);
    c.wall(q, b, 0, top);
    c.wall(p, q, 4, top);
  });
  for (const s of [-1, 1]) {
    const foot = hexagon(s * T.x, T.foot), hex = hexagon(s * T.x, T.s + 0.3);
    for (let i = 0; i < 6; i++) {
      c.wall(foot[i], foot[(i + 1) % 6], 0, Y.corbel1);
      c.wall(hex[i], hex[(i + 1) % 6], 6.2, Y.tower);
    }
    c.floor(hex, Y.gallery);
  }
  c.floor([NORTH[0], NORTH[1], [-5.2, 0], [5.2, 0], SOUTH[0], ...back.slice(0, -1)], 29.4, [hole]);
}
