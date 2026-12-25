/**
 * Дом Лидваль (F. Lidval, 1899–1904), Kamennoostrovsky Prospect 1–3: the first large house of the northern modern style in the city,
 * built round a court of honour that is open to the street. Dossier: docs/style/landmarks.md §4.6.
 *
 * The plan is the OSM outline (`-1273188`) with its light yard and three passages [M]. Heights and axes were read off old frontal
 * photographs: PastVu 2296853 (back of the court, 30.2 m wide on the map: 35 px a metre), 244688 and 244684 (portals, by the men
 * who stand at the wall), 187123 (corner bay), good to about 0.4 m [P]; colours after the repainting on Commons «Дом Лидваль, новое
 * окрашивание» [P]. The long street front of the south wing and the side on Malaya Posadskaya are composed from the same pieces
 * after a general view (Commons «Lidval House»), their axes are estimates [E].
 *
 * Local frame: the back front of the court lies at z = −24, its middle at x = 0; facing 244.3: +z = out to the prospect,
 * −x = the low north wing, +x = the south wing.
 */
import { deck, ringRoof } from '../../../world/landmark/ext/east-gardens/common.js';
import { scroll } from './stieglitz-museum/ornament.js';
import { around, field, FOOT, headPoints, light, onEdge, pipe, rubbleArch, taper, wall } from './lidval-house/front.js';
import { bloom, fish, forest, hanging, lantern, lion, owl, sunflower, tulip, web } from './lidval-house/ornament.js';

const OSM_ID = -1273188;
/** Eaves: north wing, south wing, back of the court, house on Malaya Posadskaya, the sliver at the south boundary. */
export const EAVE = { n: 14.75, s: 19.4, b: 24.2, p: 22, low: 9 };
/** Sills of the storeys in the four parts. */
const F = { n: [1.9, 5.8, 10.6], s: [2.0, 6.3, 10.7, 15.1], b: [2.0, 6.2, 10.5, 14.9, 19.3], p: [2.0, 6.0, 9.9, 13.8, 17.7] };
/** Corners of the parts as numbers of the ring. */
const PARTS = {
  n: { ring: [0, 5, 7, 8, 9, 12, 13, 71, 72, 74, 75], h: 1.5, run: 1.9 },
  s: { ring: [15, 17, 18, 20, 22, 23, 24, 25, 28, 36, 37, 38, 39], h: 1.7, run: 1.8 },
  b: { ring: [14, 15, 39, 41, 42, 43, 45, 46, 71, 13], h: 1.6, run: 2.4 },
  p: { ring: [47, 48, 50, 52, 53, 55, 57, 60, 62, 63, 64, 65, 67, 69, 70, 71, 46], h: 1.4, run: 1.3 },
};
/** Passages: where they pierce the plan, `[edge, edge]` as first corners, a point in the middle, half width, height. */
const PASS = [
  { e: [13, 71], p: [[-15.2, -21.0], [-27.14, -21.3]], w: 3.2, h: 3.9 },
  { e: [70, 46], p: [[-32.75, -24.2], [-32.7, -36.2]], w: 2.9, h: 3.9 },
  { e: [66, 56], p: [[-34.4, -69.0], [-23.4, -59.85]], w: 3.2, h: 4.0 },
];
/** The fence on the street and its gates: carriage gate and wicket beside each wing. */
export const FENCE = { z: 28.2, x0: -34.9, x1: 50, gates: [{ x: -11.4, w: 3.5 }, { x: 7.6, w: 3.5 }], wicket: 1.15 };
/** x of the high posts; the lanterns stand on the two of every carriage gate. */
const POSTS = FENCE.gates.flatMap((q, i) => {
  const a = q.x - q.w / 2 - 0.4, b = q.x + q.w / 2 + 0.4, s = i ? 1 : -1;
  return [{ x: a, lamp: true }, { x: b, lamp: true }, { x: (s < 0 ? a : b) + s * (FENCE.wicket + 0.75) }];
});

export const meta = {
  id: 'lidval-house',
  name: 'Дом Лидваль',
  replaces: [OSM_ID],
  at: { e: 282.773, n: 2005.148 },
  facing: 244.28,
  ground: 'curb',
  radius: 92,
  height: 30,
  midTo: 900,
  clear: [
    ...Array.from({ length: 16 }, (_, i) => ({ x: -34 + i * 5.6, z: 28.2, r: 3.1, barriers: true, props: false })),
    ...PASS.flatMap((q) => q.p.map(([x, z]) => ({ x, z, r: 2, barriers: true, props: true }))),
  ],
  flood: { color: '#FFE2B8', strength: 0.18, rows: [0] },
  lamps: [...POSTS.filter((p) => p.lamp).map((p) => ({ x: p.x, y: 3.5, z: FENCE.z, I: 70, R: 13 })), { x: 0, y: 5.0, z: -22.8, I: 70, R: 11 }],
  glass: { use: 'room', look: [28, 25, 14, 18] },
  studio: { detail: [0, 12, -24, 24, 6, 8] },
};

function materials(k) {
  const K = k.KIND, P = k.PATTERN;
  return {
    cast: k.mat(K.porous, '#B3A58B'),
    comb: k.mat(K.plaster, '#A3957D', { pattern: P.planks, param: 9 }),
    brown: k.mat(K.porous, '#6B5F55'),
    cream: k.mat(K.plaster, '#CEC2A6'),
    pale: k.mat(K.plaster, '#D8CDB4'),
    terra: k.mat(K.plaster, '#B2674D'),
    soap: k.mat(K.stone, '#A9A599'),
    rubble: k.mat(K.porous, '#9A968A', { pattern: P.ashlar, param: 219 }),
    dress: k.mat(K.stone, '#A9A497', { pattern: P.ashlar, param: 46 }),
    granite: k.mat(K.stone, '#8E837B', { pattern: P.ashlar, param: 54 }),
    pink: k.mat(K.stone, '#94857C'),
    frame: k.mat(K.wood, '#3E2C25'),
    timber: k.mat(K.wood, '#4A3A31'),
    oak: k.mat(K.wood, '#8A4A26'),
    sill: k.mat(K.roof, '#4B4744'),
    tin: k.mat(K.roof, '#B9AE97'),
    roof: k.mat(K.roof, '#8C989D', { pattern: P.seams, param: 60 }),
    cap: k.mat(K.roof, '#6F5B50', { pattern: P.seams, param: 40 }),
    stack: k.mat(K.plaster, '#A39A8A'),
    yard: k.mat(K.plaster, '#B5A588'),
    dark: k.M.flat('#1E1C1A'),
    iron: k.mat(K.iron, '#23262A'),
    glass: k.M.glass,
    light: k.M.lamp,
  };
}

const seg = (x, y, w, h, o = {}) => ({ x, y, w, h, head: 'segment', rise: w * 0.13, n: 3, ...o });
const flat = (x, y, w, h, o = {}) => ({ x, y, w, h, ...o });
const each = (xs, f) => xs.flatMap((x, i) => f(x, i));
const columns = (w, pitch, side = 1.5) => {
  const n = Math.max(1, Math.round((w - 2 * side) / pitch) + 1), p = n > 1 ? (w - 2 * side) / (n - 1) : 0;
  return n > 1 ? Array.from({ length: n }, (_, i) => -w / 2 + side + p * i) : [0];
};

/* ------------------------------------------------------------------------------------------------ small pieces */

/** A row of tulips over a smooth ground. */
function tulips(g, m, x0, x1, y, h, holes = [], step = 0.52) {
  if (g.far) return;
  field(g, { x0, x1, y0: y, y1: y + h, d: 0.04, holes, mat: m.cream });
  if (!g.near) return;
  g.mat(m.brown);
  const one = g.part((q) => tulip(q, { h: h * 0.82, w: 0.36, pairs: 3 })), n = Math.max(1, Math.floor((x1 - x0) / step));
  for (let i = 0; i < n; i++) {
    const x = x0 + ((x1 - x0) * (i + 0.5)) / n;
    if (!holes.some((q) => Math.abs(q.x - x) < q.w / 2 + 0.2 && q.y < y + h && q.y + q.h > y)) g.put(one, x, y + h * 0.08, 0.035);
  }
}

/** A sunk panel between two windows: three flowers, or a rhombus round an oval. */
function panel(g, m, x, y, w, h, kind) {
  if (g.far) return;
  g.mat(m.cream).box({ w: w + 0.3, h, d: 0.05, x, y, z: 0.025, open: 'k' });
  g.mat(kind === 'terra' ? m.terra : m.brown);
  g.quad([x - w / 2, y + 0.12, 0.055], [x + w / 2, y + 0.12, 0.055], [x + w / 2, y + h - 0.12, 0.055], [x - w / 2, y + h - 0.12, 0.055]);
  if (!g.near) return;
  g.mat(m.pale).push().at(x, y + 0.12, 0.055);
  const H = h - 0.24;
  if (kind === 'terra') bloom(g, { w: w * 0.96, h: H, kind: Math.abs(Math.round(x * 2)) % 2 });
  else if (kind === 'flowers') {
    for (const s of [-1, 0, 1]) {
      g.push().at(s * w * 0.33, 0.04, 0);
      tulip(g, { h: H * 0.94, w: w * 0.3, pairs: 4 });
      g.pop();
      if (s < 1) g.box({ w: 0.1, h: H, d: 0.03, x: (s + 0.5) * w * 0.33, z: 0.015, open: 'k' });
    }
  } else {
    const l = Math.hypot(w / 2, H / 2), a = (Math.atan2(H, w) * 180) / Math.PI;
    for (const [sx, sy] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) {
      g.push().at((sx * w) / 4, H / 2 + (sy * H) / 4, 0).rotZ(-sx * sy * a);
      g.box({ w: l, h: 0.09, d: 0.05, y: -0.045, z: 0.025, open: 'k' });
      g.pop();
      g.push().at(sx * w * 0.37, H / 2 + sy * H * 0.36, 0).scale(sx, sy, 1);
      g.ball({ rx: 0.14, ry: 0.07, rz: 0.04, segments: 6, rings: 3 }).ball({ rx: 0.06, ry: 0.13, rz: 0.04, segments: 6, rings: 3 });
      g.pop();
    }
    g.ball({ rx: w * 0.13, ry: H * 0.3, rz: 0.05, y: H / 2, segments: 12, rings: 4 });
  }
  g.pop();
}

/** An iron balcony on brackets: `w` x `d`, its floor at `y`. */
function balcony(g, m, { x, y, w, d = 1, h = 0.95, spider }) {
  g.push().at(x, y, 0);
  g.mat(m.iron).box({ w, h: 0.16, d, y: -0.16, z: d / 2, open: g.far ? 'klrt' : 'k' });
  if (g.far) {
    g.pop();
    return;
  }
  for (const s of [-1, 1]) {
    if (g.near) g.tube({ path: [[s * (w / 2 - 0.15), -0.16, d - 0.1], [s * (w / 2 - 0.15), -0.42, d * 0.6], [s * (w / 2 - 0.15), -0.8, 0.02]], radii: [0.05, 0.07, 0.05], segments: 5 });
    g.box({ w: 0.09, h: h + 0.14, d: 0.09, x: s * (w / 2 - 0.05), z: d - 0.05 });
    if (spider) g.box({ w: 0.17, h: 0.3, d: 0.24, x: s * (w / 2 - 0.05), y: h + 0.05, z: d - 0.05 });
  }
  if (g.near) {
    const bar = g.part((q) => q.tube({ path: [[0, 0.06, 0], [0, h * 0.4, 0], [0.045, h * 0.62, 0.03], [0, h - 0.03, 0]], r: 0.011, segments: 3 }));
    for (const s of [-1, 1]) {
      const n = Math.round(d / 0.13);
      for (let i = 1; i < n; i++) g.put(bar, s * (w / 2 - 0.05), 0, (d * i) / n);
      for (const yy of [0.05, h - 0.04]) g.box({ w: 0.035, h: 0.035, d, x: s * (w / 2 - 0.05), y: yy, z: d / 2 });
    }
    if (spider) {
      for (const s of [-1, 1]) {
        g.push().at(s * (w / 2 - 0.3), 0, d - 0.05);
        sunflower(g, { w: 0.34, h: h * 0.98 });
        g.pop();
      }
      g.push().at(0, 0.02, d - 0.05);
      web(g, { w: w - 0.96, h });
      g.pop();
    } else {
      const n = Math.round(w / 0.14);
      for (let i = 1; i < n; i++) g.put(bar, -w / 2 + (w * i) / n, 0, d - 0.05);
      for (const yy of [0.05, h * 0.34, h - 0.04]) g.box({ w, h: 0.035, d: 0.035, y: yy, z: d - 0.05 });
      for (const s of [-1, 1]) for (const t of [0.22, 0.4]) g.push().at(s * w * t, h - 0.13, d - 0.02).rotX(90).cyl({ r: 0.06, h: 0.03, segments: 8, caps: true }).pop();
    }
  } else {
    for (const yy of [0.05, h * 0.5, h - 0.04]) g.box({ w, h: 0.04, d: 0.04, y: yy, z: d - 0.05, open: 'lrk' });
    if (spider) g.box({ w: 0.18, h: 0.26, d: 0.05, y: h * 0.36, z: d - 0.03 });
  }
  g.pop();
}

/** The two leaves of a glazed oak door with a transom, `w` x `h`, set back by `z`. */
function door(g, m, { x = 0, y = 0, w, h, z, mat = m.oak }) {
  g.push().at(x, y, z);
  if (g.far) {
    g.mat(mat).quad([-w / 2, 0, 0], [w / 2, 0, 0], [w / 2, h, 0], [-w / 2, h, 0]);
    g.pop();
    return;
  }
  g.mat(mat).door({ w, h, leaves: 2, panels: [1, 3], transom: 0.5, mat, reveal: 0.04 });
  if (g.near) for (const s of [-1, 1]) {
    g.mat({ ...m.glass, aux: g.litAux(0.9) });
    g.quad([s * w * 0.25 - w * 0.15, h * 0.42, 0.1], [s * w * 0.25 + w * 0.15, h * 0.42, 0.1], [s * w * 0.25 + w * 0.15, h * 0.72, 0.1], [s * w * 0.25 - w * 0.15, h * 0.72, 0.1]);
    g.mat(m.iron).capsule([s * 0.1, h * 0.3, 0.14], [s * 0.1, h * 0.42, 0.14], 0.02, 0.02, { segments: 5 });
  }
  g.pop();
}

/** The sides and the soffit of a doorway `d` deep behind the wall plane. */
function throat(g, m, { x, w, h, r, d, mat = m.soap }) {
  const o = [[x - w / 2, 0], ...headPoints(x, h - r, w, r, g.seg(8, 4)).reverse(), [x + w / 2, 0]];
  g.mat(mat).ao(0.72);
  for (let i = 0; i + 1 < o.length; i++) g.quad([o[i][0], o[i][1], 0], [o[i][0], o[i][1], -d], [o[i + 1][0], o[i + 1][1], -d], [o[i + 1][0], o[i + 1][1], 0]);
  g.ao(1).mat(m.dark).quad([x - w / 2, 0, -d], [x + w / 2, 0, -d], [x + w / 2, h, -d], [x - w / 2, h, -d]);
}

/** Heads with radiating smooth stones round an arch. */
function ring(g, m, { x, y0, w, h, r, t, d, mat = m.soap }) {
  const inner = [[x + w / 2, y0], ...headPoints(x, h - r, w, r, g.seg(12, 5)), [x - w / 2, y0]];
  const outer = [[x + w / 2 + t, y0], ...headPoints(x, h - r, w + 2 * t, r + t, g.seg(12, 5)), [x - w / 2 - t, y0]];
  g.mat(mat);
  for (let i = 0; i + 1 < inner.length; i++) {
    const a = inner[i], b = inner[i + 1], u = outer[i], v = outer[i + 1];
    g.quad([a[0], a[1], d], [u[0], u[1], d], [v[0], v[1], d], [b[0], b[1], d]);
    g.quad([u[0], u[1], d], [u[0], u[1], 0], [v[0], v[1], 0], [v[0], v[1], d]);
    g.quad([a[0], a[1], 0], [a[0], a[1], d], [b[0], b[1], d], [b[0], b[1], 0]);
  }
}

/* ------------------------------------------------------------------------------------------------ the back of the court */

const TRI = [-8.7, -6.4, -4.1, 4.3, 6.6, 8.9];
/** Half outline of the gables from the shoulder to the top, `[x, y]` over the eaves. */
const BIG = [[3.85, -0.35], [3.8, 0.35], [3.55, 0.95], [3.0, 1.55], [2.3, 2.1], [1.65, 2.75], [1.25, 3.4], [1.12, 3.95], [1.3, 4.25], [1.62, 4.5], [1.62, 5.0], [1.35, 5.3], [0.8, 5.5]];
const SMALL = [[2.42, 0.2], [2.1, 0.75], [1.5, 1.45], [0.95, 2.1], [0.92, 2.9], [1.05, 3.0], [1.05, 3.4], [0.8, 3.55]];

function gable(g, m, x, half, big) {
  if (g.far) half = half.filter((_, i) => i % 3 === 0 || i === half.length - 1);
  const y = EAVE.b, right = half.map(([a, b]) => [x + a, y + b]), left = half.map(([a, b]) => [x - a, y + b]).reverse(), o = [...right, ...left];
  g.mat(m.brown).extrude({ pts: [[x + half[0][0], y - 0.6], ...o, [x - half[0][0], y - 0.6]], z0: -0.55, z1: 0, concave: true });
  // the pale moulding along the edge
  const path = o.slice().reverse();
  g.mat(m.cream);
  if (g.far) return;
  g.sweepV({ path, z: 0, profile: [[-0.55, 0.0], [-0.55, 0.12], [0.16, 0.12], [0.16, 0], [0.08, -0.26], [0, -0.28]] });
  if (!g.near) return;
  if (big) {
    g.mat(m.pale).push().at(x, y + 4.0, 0);
    owl(g, { h: 1.15, wide: true });
    g.pop();
    // the strips that hang under it
    for (const [d, l] of [[-0.18, 2.1], [0, 2.5], [0.18, 2.1]]) g.mat(m.cream).box({ w: 0.12, h: l, d: 0.07, x: x + d, y: y + 4.0 - l, z: 0.035, open: 'k' });
    for (const s of [-1, 1]) {
      g.push().at(x + s * 0.45, y + 3.1, 0).scale(s, 1, 1);
      scroll(g, { w: 0.55, h: 0.55, r: 0.05 });
      g.pop();
    }
  } else {
    for (const s of [-1, 1]) {
      g.push().at(x + s * 0.12, y + 1.75, 0).scale(s, 1, 1);
      scroll(g, { w: 0.7, h: 0.55, r: 0.05 });
      g.pop();
    }
    g.mat(m.cream).box({ w: 1.3, h: 0.5, d: 0.06, x, y: y + 2.75, z: 0.03, open: 'k' });
  }
}

function backFront(g, k, m) {
  const [f0, f1, f2, f3, f4] = F.b, W = 30.16, side = [-12.62, 12.62];
  const wins = [
    ...each(TRI, (x) => [flat(x, f0, 1.2, 2.3, { edge: 0.22 }), flat(x, f1, 1.2, 2.5, { edge: 0.12 }), flat(x, f2, 1.2, 2.4, { sur: false }), flat(x, f3, 1.2, 2.55, { sur: false }), flat(x, f4, 1.15, 2.35, { edge: 0.1 })]),
    // the middle
    ...[-0.98, 0, 0.98].map((x) => flat(x, f1, x ? 0.68 : 0.86, 2.55, { sur: false, n: 1 })),
    flat(0, f4 + 0.1, 2.3, 2.5, { n: 3, edge: 0.24 }),
    // the bays at the sides
    ...each(side, (x) => [flat(x, f0, 2.3, 2.3, { n: 3 }), flat(x - 0.62, f1 - 0.55, 0.98, 2.95, { sur: false, n: 1 }), flat(x + 0.62, f1 - 0.55, 0.98, 2.95, { sur: false, n: 1 }), flat(x, f4 + 0.2, 2.1, 2.5, { n: 3, edge: 0.24 })]),
  ];
  const gate = { x: 0, w: 3.1, h: 4.85, r: 1.35 }, bay = [[-1.9, 0], [-1.45, 0.82], [-0.62, 1.2], [0.62, 1.2], [1.45, 0.82], [1.9, 0]];
  const strips = [];
  for (const x of TRI) strips.push({ x0: x - 0.82, x1: x + 0.82, y0: f2 - 0.12, y1: f3 + 2.78, mat: m.cream, d: 0.05 });
  wall(g, k, m, {
    w: W, top: EAVE.b, mat: m.brown, wins, gates: [gate], rubble: 4.15,
    bands: [{ y0: 4.15, y1: 5.45, mat: m.comb }, ...strips, { x0: -1.6, x1: 1.6, y0: f1 - 0.25, y1: f1 + 2.8, mat: m.cream, d: 0.06 },
      ...each(side, (x) => [{ x0: x - 1.35, x1: x + 1.35, y0: f1 - 0.55, y1: f1 + 2.65, mat: m.cream, d: 0.06 }])],
  });
  for (const x of TRI) panel(g, m, x, 13.05, 1.2, 1.7, 'terra');
  if (!g.far) {
    // the curling line between stone and plaster, three stripes over every group of windows
    g.mat(m.cream);
    for (const s of [-1, 1]) {
      const path = [], n = g.seg(56, 14);
      for (let i = 0; i <= n; i++) {
        const x = 2.75 + (12.2 * i) / n;
        path.push([s * x, 5.45 + 0.16 * Math.cos((x - 4.3) * 2.73), 0.05]);
      }
      g.tube({ path: s < 0 ? path.reverse() : path, r: 0.085, segments: 4 });
      for (const y of [9.35, 9.58, 9.81, 18.3, 18.53, 18.76]) g.box({ w: 5.9, h: 0.085, d: 0.05, x: s * 6.5, y, z: 0.025, open: 'k' });
      g.box({ w: 12, h: 0.12, d: 0.08, x: s * 8.9, y: 22.5, z: 0.04, open: 'k' });
      // cream tulips on brown under the eaves
      if (g.near) {
        g.mat(m.pale);
        const t = g.part((q) => {
          q.tube({ path: [[-0.34, 0.12, 0.02], [-0.15, 0.04, 0.03], [0, 0.2, 0.03], [0.05, 0.5, 0.03]], r: 0.035, segments: 4 });
          for (const [a, r] of [[-35, 0.2], [0, 0.22], [35, 0.2]]) {
            q.push().at(0.05, 0.5, 0.02).rotZ(a);
            q.ball({ rx: 0.07, ry: r, rz: 0.03, y: 0.13, segments: 5, rings: 3 });
            q.pop();
          }
        });
        for (let i = 0; i < 9; i++) g.put(t, s * 6.95 + (i - 4) * 0.68, 22.75, 0.01);
        g.mat(m.cream);
      }
    }
  }
  // the tall frame in the middle with its two rounded posts, the dark timber bay in it
  const box = [[-1.35, 0], [-0.8, 0.62], [0.8, 0.62], [1.35, 0]], y0 = 10.2, y1 = 17.8;
  g.mat(m.cream).box({ w: 3.5, h: 10.2, d: 0.1, y: 9.1, z: 0.05, open: 'k' });
  for (const s of [-1, 1]) {
    g.box({ w: 0.92, h: 10.9, d: 0.34, x: s * 1.98, y: 8.55, z: 0.17, open: 'k' });
    if (!g.far) g.push().at(s * 1.98, 19.45, 0).rotX(90).cyl({ r: 0.46, h: 0.34, segments: g.seg(14, 8), caps: true }).pop();
    if (g.near) {
      g.mat(m.brown);
      for (const [y, h] of [[17.0, 2.3], [11.6, 3.6]]) g.box({ w: 0.42, h, d: 0.02, x: s * 1.98, y, z: 0.345, open: 'k' });
      g.mat(m.cast);
      for (let i = 0; i < 6; i++) g.ball({ rx: 0.14, ry: 0.15, rz: 0.04, x: s * 1.98, y: 17.25 + i * 0.36, z: 0.36, segments: 6, rings: 3 });
      for (let i = 0; i < 9; i++) g.ball({ rx: 0.12, ry: 0.15, rz: 0.04, x: s * 1.98, y: 11.8 + i * 0.4, z: 0.36, segments: 6, rings: 3 });
      g.mat(m.cream);
    }
  }
  if (!g.far) ring(g, m, { x: 0, y0: 17.8, w: 2.5, h: 18.75, r: 0.85, t: 0.5, d: 0.3, mat: m.cream });
  g.mat(m.timber);
  around(g, box, (w, i) => {
    g.mat(m.timber).quad([-w / 2, y0, 0], [w / 2, y0, 0], [w / 2, y1, 0], [-w / 2, y1, 0]);
    for (const [y, h] of [[f2, 2.5], [f3 - 0.1, 2.8]]) g.push().at(0, 0, 0.02).mat(m.timber).pop() && pane(g, k, m, { x: 0, y, w: w - 0.16, h, n: i === 1 ? 2 : 1 });
    if (g.near) {
      g.mat(m.terra).box({ w: w - 0.2, h: 1.1, d: 0.03, y: 13.4, z: 0.015, open: 'k' });
      if (i === 1) g.mat(m.pale).push().at(0, 13.45, 0.03) && bloom(g, { w: 1.1, h: 0.95 });
      if (i === 1) g.pop();
    }
  });
  g.mat(m.cream);
  taper(g, box, y0, y0 - 0.75, 0.3, 0.9);
  g.mat(m.cap);
  taper(g, box, y1, y1 + 0.25, 0.5, 0.9);
  // the round bays at the sides, their balconies with the spider
  for (const x of side) {
    g.push().at(x, 0, 0);
    around(g, bay, (w, i) => {
      const a = 9.7, b = 18.15;
      const row = i > 0 && i < 4 ? [f2 + 0.1, f3 + 0.05].map((y) => flat(0, y, w - 0.42, 2.45, { n: i === 2 ? 2 : 1, sur: false })) : [];
      g.mat(m.cream);
      if (g.near) g.wallOpenings({ x0: -w / 2, y0: a, w, h: b - a, z: 0, depth: 0, holes: row });
      else g.quad([-w / 2, a, 0], [w / 2, a, 0], [w / 2, b, 0], [-w / 2, b, 0]);
      for (const h of row) light(g, k, m, h);
      if (row.length && !g.far) field(g, { x0: -w * 0.3, x1: w * 0.3, y0: 13.55, y1: 14.6, d: 0.02, mat: m.brown });
    });
    g.mat(m.cream);
    taper(g, bay, 9.7, 8.95, 0.55, 0.8);
    g.mat(m.cap);
    taper(g, bay.map(([a, b]) => [a * 1.07, b * 1.12 + 0.02]), 18.15, 19.1, 0.42, 0.72);
    g.pop();
    balcony(g, m, { x, y: f1 - 0.6, w: 2.75, d: 1.05, h: 1.0, spider: true });
    if (!g.far) g.mat(m.frame).oculus({ x, y: 23.85, z: 0, r: 0.42, ring: 0.17, proj: 0.08, trimMat: m.cream, lit: 0.2 });
    gable(g, m, x, SMALL, false);
  }
  gable(g, m, 0, BIG, true);
  if (!g.far) {
    g.push().at(0, 23.95, 0).scale(1.7, 1, 1);
    g.oculus({ r: 0.6, ring: 0.2, proj: 0.1, trimMat: m.cream, lit: 0.3 });
    g.pop();
  }
  // deep eaves on brackets between the gables
  for (const s of [-1, 1]) {
    g.mat(m.timber).box({ w: 6.3, h: 0.14, d: 0.95, x: s * 6.98, y: EAVE.b - 0.12, z: 0.42, open: 'k' });
    if (g.near) for (let i = 0; i < 9; i++) g.box({ w: 0.12, h: 0.2, d: 0.72, x: s * 6.98 - 2.9 + i * 0.725, y: EAVE.b - 0.32, z: 0.36, open: 'kt' });
    pipe(g, m, s * 10.1, EAVE.b);
  }
  // the portal: smooth pink and grey stone, the owl's tympanum with the year, oak doors
  throat(g, m, { ...gate, d: 1.1 });
  ring(g, m, { x: 0, y0: 0, w: 3.1, h: 4.85, r: 1.35, t: 0.95, d: 0.28 });
  door(g, m, { w: 3.1, h: 3.4, z: -0.75 });
  if (g.far) return;
  g.mat(m.soap).box({ w: 3.1, h: 0.3, d: 0.5, y: 3.4, z: -0.6, open: 'lrk' }).box({ w: 3.1, h: 1.4, d: 0.1, y: 3.7, z: -0.75, open: 'lrkbt' });
  if (g.near) {
    g.push().at(0, 3.72, -0.7);
    g.mat(m.soap).box({ w: 0.95, h: 0.62, d: 0.12, y: 0.16, z: 0.06, open: 'k' });
    g.text({ text: '1902', y: 0.36, z: 0.125, h: 0.26, w: 0.66, bold: true, mat: m.dark });
    g.mat(m.soap);
    for (const s of [-1, 1]) {
      g.push().at(s * 0.42, 0.42, 0.03).scale(s, 1, 1);
      scroll(g, { w: 0.34, h: 0.42, r: 0.045 });
      g.pop();
      g.box({ w: 0.17, h: 0.74, d: 0.08, x: s * 0.82, y: 0.06, z: 0.04, open: 'k' });
    }
    g.push().at(-1.13, 0.05, 0);
    owl(g, { h: 0.56 });
    g.pop();
    // a hare over a fern on the other side
    g.ball({ rx: 0.17, ry: 0.13, rz: 0.08, x: 1.13, y: 0.18, z: 0.04, segments: 7, rings: 5 }).ball({ rx: 0.08, ry: 0.075, rz: 0.07, x: 1.02, y: 0.36, z: 0.07, segments: 6, rings: 4 });
    for (const s of [-1, 1]) g.push().at(1.02 + s * 0.035, 0.42, 0.05).rotZ(-s * 14).ball({ rx: 0.02, ry: 0.1, rz: 0.02, y: 0.08, segments: 5, rings: 3 }).pop();
    g.pop();
    g.push().at(0, 5.55, 0.3);
    hanging(g, { m, drop: 0.5, out: 0.5 });
    g.pop();
  }
}

/** A sheet of glass with bars on a curved or timber wall that has no opening of its own. */
function pane(g, k, m, h) {
  light(g, k, m, { ...h, y: h.y, sur: false }, g.near ? 0.27 : 0);
}

/* ------------------------------------------------------------------------------------------------ the south wing */

/** Ground floor window of the south wing: a wide one under rough stones between two slits. */
const trio = (x, y = F.s[0]) => [seg(x, y, 2.35, 2.25, { rise: 0.62, sur: false }), flat(x - 1.86, y, 0.52, 1.4, { sur: false, n: 1 }), flat(x + 1.86, y, 0.52, 1.4, { sur: false, n: 1 })];

function southCourt(g, k, m, w) {
  const [f0, f1, f2, f3] = F.s, A = [-11.5, -7.2], P = [4.4, 10.2], B = -1.8;
  const pair = (x, y = f3, h = 2.15) => [-0.62, 0.62].map((d) => flat(x + d, y, 0.92, h, { n: 1, edge: 0.1 }));
  const gate = { x: 4.4, w: 2.9, h: 4.65, r: 1.25 };
  const wins = [
    ...each([...A, B, P[1]], (x) => trio(x)),
    ...each([...A, ...P], (x) => [seg(x, f1, 2.25, 2.75), seg(x, f2, 2.2, 2.55), ...pair(x)]),
    ...[-1.3, 0, 1.3].flatMap((d) => [flat(B + d, 5.75, 0.95, 2.35, { n: 1, edge: 0.12 }), flat(B + d, 17.0, 0.9, 1.7, { n: 1, edge: 0.08 })]),
  ];
  wall(g, k, m, { w, top: EAVE.s, wins, gates: [gate], bands: [{ y0: 2.75, y1: 3.6, mat: m.brown }, { y0: 6.7, y1: 7.75, x0: -w / 2, mat: m.brown }, { y0: 14.95, y1: 18.7, x0: -w / 2, x1: -4.7, mat: m.brown }, { y0: 18.7, y1: 19.1, x0: -w / 2, x1: -4.7, mat: m.cream }] });
  for (const x of [...A, B, P[1]]) rubbleArch(g, m, { x, y: f0, w: 2.35, h: 2.25, rise: 0.62, slits: 1.86 });
  for (const x of A) panel(g, m, x, 9.3, 1.95, 1.25, 'flowers');
  for (const x of P) panel(g, m, x, 9.3, 1.95, 1.25, 'rhomb');
  tulips(g, m, -w / 2, -4.7, 13.75, 1.2, wins);
  tulips(g, m, 1.3, w / 2, 17.75, 1.15, wins);
  // the bay over the triple window
  const bay = [[-2.2, 0], [-1.35, 1.15], [1.35, 1.15], [2.2, 0]];
  g.push().at(B, 0, 0);
  around(g, bay, (q, i) => {
    const row = [10.1, 13.35].map((y) => (i === 1 ? seg(0, y, 1.85, 2.35, { sur: false }) : flat(0.05, y + 0.25, 0.42, 1.7, { sur: false, n: 1 })));
    g.mat(m.cast);
    if (g.near) g.wallOpenings({ x0: -q / 2, y0: 8.95, w: q, h: 7.4, z: 0, depth: 0, holes: row });
    else g.quad([-q / 2, 8.95, 0], [q / 2, 8.95, 0], [q / 2, 16.35, 0], [-q / 2, 16.35, 0]);
    for (const h of row) light(g, k, m, h);
    if (g.near && i === 1) panel(g, m, 0, 12.5, 0.8, 0.8, 'rhomb');
  });
  g.mat(m.cream);
  taper(g, bay, 8.95, 8.6, 0.75, 0.9);
  g.mat(m.roof);
  taper(g, bay.map(([a, b]) => [a * 1.08, b * 1.14]), 16.35, 17.0, 0.4, 0.75);
  g.pop();
  for (const x of [-4.6, 1.2]) pipe(g, m, x, EAVE.s);
  southPortal(g, m, gate);
}

/** Portal with lions: a wide arch of smooth stones, a canopy, two posts with masks, lanterns on chains, a frieze of roses. */
function southPortal(g, m, q) {
  g.push().at(q.x, 0, 0);
  const c = { ...q, x: 0 };
  throat(g, m, { ...c, d: 1.0 });
  ring(g, m, { ...c, y0: 0, t: 0.45, d: 0.2 });
  door(g, m, { w: 2.5, h: 2.95, y: 0.3, z: -0.7, mat: m.timber });
  if (g.far) {
    g.pop();
    return;
  }
  g.mat(m.soap);
  for (const s of [-1, 1]) g.box({ w: 0.22, h: 3.3, d: 0.6, x: s * 1.34, z: -0.4 });
  g.box({ w: 3.5, h: 0.14, d: 1.1, y: 3.3, z: 0.05 }).box({ w: 2.9, h: 0.3, d: 1.7, z: 0.0, open: 'b' }).box({ w: 3.3, h: 0.15, d: 0.4, z: 1.0, open: 'kb' });
  g.mat(m.frame).quad([-1.45, 3.44, -0.7], [1.45, 3.44, -0.7], [1.45, 4.7, -0.7], [-1.45, 4.7, -0.7]);
  g.mat({ ...m.glass, aux: g.litAux(0.9) }).quad([-1.25, 3.5, -0.68], [1.25, 3.5, -0.68], [1.25, 4.6, -0.68], [-1.25, 4.6, -0.68]);
  if (g.near) for (let i = -4; i <= 4; i++) g.mat(m.frame).box({ w: 0.05, h: 1.2, d: 0.05, x: i * 0.28, y: 3.45, z: -0.66 });
  g.mat(m.soap).box({ w: 4.7, h: 0.72, d: 0.14, y: 5.32, z: 0.07, open: 'k' }).box({ w: 4.8, h: 0.12, d: 0.24, y: 6.02, z: 0.12, open: 'k' }).box({ w: 4.8, h: 0.1, d: 0.2, y: 5.25, z: 0.1, open: 'k' });
  for (const s of [-1, 1]) {
    g.mat(m.soap).box({ w: 0.52, h: 4.4, d: 0.3, x: s * 2.55, y: 2.65, z: 0.15, open: 'k' });
    if (!g.near) continue;
    for (const [y, h] of [[2.9, 1.0], [4.75, 1.45]]) g.box({ w: 0.36, h, d: 0.03, x: s * 2.55, y, z: 0.31, open: 'k' });
    for (const d of [-0.11, 0, 0.11]) g.capsule([s * 2.55 + d, 4.4, 0.32], [s * 2.55 + d, 4.05, 0.32], 0.035, 0.015, { segments: 5 });
    g.push().at(s * 2.55, 6.4, 0.3);
    lion(g, { h: 0.52 });
    g.pop();
    // roses in scrolls beside the middle panel
    for (let i = 0; i < 3; i++) {
      const x = s * (0.95 + i * 0.5);
      g.push().at(x, 5.67, 0.14).rotX(90).torus({ R: 0.15, r: 0.03, segments: 9, sides: 4 }).pop();
      g.ball({ r: 0.08, x, y: 5.67, z: 0.15, segments: 6, rings: 3 });
    }
    g.push().at(s * 2.55, 5.95, 0.3);
    hanging(g, { m, drop: 0.95, out: 0.3 });
    g.pop();
  }
  if (g.near) g.mat(m.soap).box({ w: 1.15, h: 0.4, d: 0.06, y: 5.46, z: 0.15, open: 'k' });
  g.pop();
}

/** The part of the court next to the street: three windows over each other in one stucco frame. */
function southBlock(g, k, m, w) {
  const [f0, f1, f2, f3] = F.s, X = [-2.0, -0.2, 1.6];
  const wins = each(X, (x) => [seg(x, f0 + 0.2, 1.05, 2.5, { n: 2, edge: 0.24 }), flat(x, f1, 1.08, 2.6, { edge: 0.12 }), flat(x, f2, 1.08, 2.55, { edge: 0.12 }), flat(x, f3, 1.0, 2.25, { edge: 0.12 })]);
  wall(g, k, m, { w, top: EAVE.s, wins, bands: [{ y0: 2.8, y1: 3.6, mat: m.brown }, { y0: 6.8, y1: 7.8, x1: -3.0, mat: m.brown }, { y0: 6.8, y1: 7.8, x0: 2.6, mat: m.brown }] });
  if (g.far) return;
  for (const x of X) panel(g, m, x, 9.25, 0.95, 1.2, 'rhomb');
  g.mat(m.cream).extrude({ pts: [[-3.0, 13.5], [2.6, 13.5], ...headPoints(-0.2, 13.75, 5.6, 0.85, 8)], z0: 0, z1: 0.07, back: false });
  if (g.near) {
    g.mat(m.brown);
    for (const x of [-2.9, -1.1, 0.7, 2.5]) {
      g.push().at(x, 17.9, 0.03).rotX(90).torus({ R: 0.26, r: 0.06, segments: 14, sides: 4 }).pop();
      g.mat(m.pale).push().at(x, 17.9, 0.01).rotX(90).cyl({ r: 0.2, h: 0.04, segments: 12, caps: true }).pop();
      g.mat(m.brown).capsule([x, 17.5, 0.03], [x, 16.9, 0.03], 0.05, 0.02, { segments: 4 });
    }
    g.mat(m.pale);
    for (const s of [-1, 1]) {
      g.push().at(-0.2 + s * 0.2, 14.05, 0.06).scale(s, 1, 1);
      scroll(g, { w: 1.3, h: 0.42, r: 0.05 });
      g.pop();
    }
  }
}

function southStreet(g, k, m, w) {
  const [f0, f1, f2, f3] = F.s, X = columns(w, 4.1, 2.6), wins = [], q = 2, r = X.length - 3;
  X.forEach((x, i) => {
    const bal = i === q || i === r;
    wins.push(seg(x, f0 - 0.15, 2.5, 2.5, { rise: 0.7, sur: false }), seg(x, f1, 2.0, 2.7), seg(x, bal ? f2 - 0.55 : f2, 1.9, bal ? 3.1 : 2.55), seg(x, bal ? f3 - 0.55 : f3, 1.8, bal ? 2.85 : 2.3));
  });
  wall(g, k, m, { w, top: EAVE.s, wins, rubble: 4.8, bands: [{ y0: 4.8, y1: 5.0, mat: m.cream }, { y0: 6.7, y1: 7.75, mat: m.brown }] });
  X.forEach((x, i) => {
    rubbleArch(g, m, { x, y: f0 - 0.15, w: 2.5, h: 2.5, rise: 0.7 });
    if (i === q || i === r) {
      balcony(g, m, { x, y: f2 - 0.6, w: 2.9, d: 1 });
      balcony(g, m, { x, y: f3 - 0.6, w: 2.9, d: 1 });
    } else {
      panel(g, m, x, 9.25, 1.7, 1.25, i % 2 ? 'rhomb' : 'flowers');
      panel(g, m, x, 13.55, 1.6, 1.3, i % 2 ? 'flowers' : 'rhomb');
    }
  });
  tulips(g, m, -w / 2, w / 2, 17.95, 1.05, wins);
  for (const x of [(X[0] + X[1]) / 2, (X[X.length - 2] + X[X.length - 1]) / 2]) pipe(g, m, x, EAVE.s);
}

/* ------------------------------------------------------------------------------------------------ the north wing */

/** Storeys of a plain axis of the north wing. */
const northAxis = (x, o = {}) => [...(o.g === false ? [] : [flat(o.gx ?? x, F.n[0], o.gw ?? 1.1, 2.2, { edge: 0.26, transom: 0.7 })]), flat(x, F.n[1], 1.12, 2.85, { edge: 0.18 }), flat(x, F.n[2], 1.1, 2.6, { edge: 0.12 })];
const northBands = (m) => [{ y0: 2.65, y1: 3.45, mat: m.brown }, { y0: 12.05, y1: 13.75, mat: m.brown }, { y0: 13.75, y1: 14.45, mat: m.cream }];

function northStreet(g, k, m, w) {
  const C = -23.55, X = [-14.2, -16.9, -19.6, -22.3, -25.0].map((x) => x - C), far = [-29.6, -33.0].map((x) => x - C);
  const wins = [...each(X, (x, i) => northAxis(x, { g: i > 2 })), ...each(far, (x) => [flat(x, F.n[0], 1.5, 2.3, { n: 3, edge: 0.26 }), flat(x, F.n[1], 1.7, 2.85, { n: 3 }), flat(x, F.n[2], 1.5, 2.6, { n: 3 })])];
  const b = X[2];
  wall(g, k, m, { w, top: EAVE.n, wins, bands: northBands(m) });
  pipe(g, m, X[4] - 1.9, EAVE.n);
  pipe(g, m, X[0] + 1.3, EAVE.n);
  balcony(g, m, { x: b, y: F.n[2] - 0.05, w: 3.3, d: 1 });
  // the brow over the balcony swings up over the eaves
  const brow = [[b - 3.6, 13.8], [b + 3.6, 13.8], [b + 3.6, 14.75], [b + 2.6, 14.85], [b + 1.9, 15.25], [b + 1.0, 15.6], [b, 15.7], [b - 1.0, 15.6], [b - 1.9, 15.25], [b - 2.6, 14.85], [b - 3.6, 14.75]];
  g.mat(m.cream).extrude({ pts: brow, z0: -0.4, z1: 0.12 });
  if (g.far) return;
  g.mat(m.roof).sweepV({ path: brow.slice(2).reverse(), z: 0.12, profile: [[-0.6, 0], [0.22, 0], [0.22, 0.1], [-0.6, 0.12]] });
  g.mat(m.cream).box({ w: 3.7, h: 0.16, d: 0.22, x: b, y: 13.62, z: 0.11, open: 'k' });
  if (g.near) {
    g.mat(m.pale).ball({ rx: 0.95, ry: 0.42, rz: 0.1, x: b, y: 14.85, z: 0.12, segments: 16, rings: 5 });
    for (const s of [-1, 1]) {
      g.push().at(b + s * 1.0, 14.55, 0.12).scale(s, 1, 1);
      scroll(g, { w: 1.1, h: 0.5, r: 0.055 });
      g.pop();
      const t = g.part((q) => q.tube({ path: [[-0.3, -0.12, 0], [-0.1, 0.12, 0.03], [0.1, 0.1, 0.03], [0.12, -0.06, 0.03], [0.3, -0.12, 0]], r: 0.035, segments: 4 }));
      for (let i = 0; i < 9; i++) if (Math.abs(b + s * (4 + i * 0.7)) < w / 2 - 0.4) g.put(t, b + s * (4 + i * 0.7), 14.1, 0.05);
    }
  }
}

/** The glazed veranda on four piers of soapstone that swell towards the foot, a terrace on it. */
function veranda(g, k, m) {
  const x0 = -20.2, x1 = -13.86, z = 26.45, zb = 23.9, top = 4.45, xs = [x0 + 0.42, (x0 + x1) / 2, x1 - 0.42], pier = [[0, 0], [0.13, 0.2], [0.13, 0.75], [0.02, 1.25], [0, 1.6]];
  g.mat(m.soap).box({ w: x1 - x0 + 0.7, h: 0.32, d: z - zb + 0.7, x: (x0 + x1) / 2, y: top, z: (z + zb) / 2 + 0.05, open: 'k' });
  g.box({ w: x1 - x0 + 0.95, h: 0.14, d: z - zb + 0.95, x: (x0 + x1) / 2, y: top + 0.32, z: (z + zb) / 2 + 0.1, open: 'k' });
  // glazing over a rubble breast
  const sides = [[[x0 + 0.1, zb], [x0 + 0.1, z - 0.2]], [[x0 + 0.1, z - 0.2], [x1 - 0.1, z - 0.2]], [[x1 - 0.1, z - 0.2], [x1 - 0.1, zb]]];
  for (const [a, b] of sides) onEdge(g, a, b, (w) => {
    g.mat(m.granite).box({ w, h: 0.62 + 0.6, d: 0.2, y: -0.6, open: 'kbt' });
    g.mat(m.rubble).quad([-w / 2, 0.6, 0.05], [w / 2, 0.6, 0.05], [w / 2, 1.55, 0.05], [-w / 2, 1.55, 0.05]);
    g.mat(m.soap).box({ w, h: 0.12, d: 0.36, y: 1.5, z: 0.05, open: 'k' });
    g.mat(m.timber).quad([-w / 2, 1.6, 0], [w / 2, 1.6, 0], [w / 2, top, 0], [-w / 2, top, 0]);
    const n = w > 4 ? 2 : 1, q = w / n;
    for (let i = 0; i < n; i++) {
      const x = -w / 2 + q * (i + 0.5);
      g.mat({ ...m.glass, aux: g.litAux(0.8) }).quad([x - q / 2 + 0.5, 1.75, 0.03], [x + q / 2 - 0.5, 1.75, 0.03], [x + q / 2 - 0.5, top - 0.55, 0.03], [x - q / 2 + 0.5, top - 0.55, 0.03]);
      if (g.near) {
        g.mat(m.frame);
        const c = Math.max(3, Math.round((q - 1) / 0.42));
        for (let j = 1; j < c; j++) g.box({ w: 0.04, h: top - 2.3, d: 0.05, x: x - q / 2 + 0.5 + ((q - 1) * j) / c, y: 1.75, z: 0.05, open: 'k' });
        for (const y of [2.4, 2.8, 3.2, 3.55]) g.box({ w: q - 1, h: 0.035, d: 0.05, x, y, z: 0.05, open: 'k' });
      }
    }
  });
  for (const x of xs) {
    g.mat(m.soap).box({ w: 0.78, h: top, d: 0.62, x, z: z - 0.25, open: 'k' });
    if (g.far) continue;
    for (let i = 0; i + 1 < pier.length; i++) {
      const [e0, y0] = pier[i], [e1, y1] = pier[i + 1], p = [[x - 0.39, z + 0.06], [x + 0.39, z + 0.06], [x + 0.39, z - 0.5], [x - 0.39, z - 0.5]];
      const o = (e) => [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([a, b], j) => [p[j][0] + a * e, p[j][1] + b * e]);
      const a = o(e0 + 0.02), b = o(e1 + 0.02);
      for (let j = 0; j < 4; j++) g.quad([a[j][0], y0, a[j][1]], [a[(j + 1) % 4][0], y0, a[(j + 1) % 4][1]], [b[(j + 1) % 4][0], y1, b[(j + 1) % 4][1]], [b[j][0], y1, b[j][1]]);
    }
    if (g.near) {
      g.push().at(x, 1.42, z + 0.07);
      forest(g, { w: 0.62, h: 1.7 });
      g.pop();
      g.box({ w: 0.86, h: 0.42, d: 0.66, x, y: top - 0.55, z: z - 0.24, open: 'k' });
      for (let i = 0; i < 6; i++) g.box({ w: 0.06, h: 0.34, d: 0.05, x: x - 0.33 + i * 0.13, y: top - 0.5, z: z + 0.1, open: 'k' });
    }
  }
  // the rail of the terrace between stone posts
  const y = top + 0.46;
  if (g.far) return void g.mat(m.iron).box({ w: x1 - x0 - 0.3, h: 0.7, d: 0.05, x: (x0 + x1) / 2, y, z: z - 0.1, open: 'lrb' });
  for (const x of xs) g.mat(m.soap).box({ w: 0.42, h: 1.0, d: 0.42, x, y, z: z - 0.1 }).box({ w: 0.34, h: 0.12, d: 0.34, x, y: y + 1.0, z: z - 0.1 });
  g.mat(m.iron);
  for (const [a, b] of [[[x0 + 0.2, zb], [x0 + 0.2, z - 0.1]], [[x0 + 0.2, z - 0.1], [x1 - 0.2, z - 0.1]], [[x1 - 0.2, z - 0.1], [x1 - 0.2, zb]]]) onEdge(g, a, b, (w) => {
    for (const q of [0.08, 0.62, 0.86]) g.box({ w, h: 0.045, d: 0.045, y: y + q });
    if (g.near) for (let i = 1; i < w / 0.13; i++) g.box({ w: 0.018, h: 0.8, d: 0.018, x: -w / 2 + i * 0.13, y: y + 0.08, open: 'tb' });
  });
}

/** The corner bay on the court: windows in the slant faces, a stucco shield with a strip of beads over the eaves in the middle. */
function northBay(g, k, m, w, i) {
  const mid = i === 1, x = 0, wins = mid ? [flat(0, F.n[0], 1.25, 2.25, { sur: false })] : [flat(x, F.n[0], 0.95, 2.25, { sur: false }), flat(x, F.n[1], 1.1, 2.9, { edge: 0.12 }), flat(x, F.n[2], 1.1, 2.75, { edge: 0.12 })];
  wall(g, k, m, { w, top: EAVE.n, mat: m.brown, wins, rubble: 4.6, bands: [{ y0: 4.6, y1: 5.3, mat: m.dress }, { y0: 5.3, y1: 14.4, x0: -w / 2, x1: -w / 2 + 0.3, mat: m.cream }, { y0: 5.3, y1: 14.4, x0: w / 2 - 0.3, x1: w / 2, mat: m.cream }, { y0: 13.7, y1: 14.5, mat: m.cream }, { y0: FOOT, y1: 4.6, x0: -w / 2, x1: -w / 2 + 0.42, mat: m.dress, d: 0.09 }, { y0: FOOT, y1: 4.6, x0: w / 2 - 0.42, x1: w / 2, mat: m.dress, d: 0.09 }] });
  if (g.far) {
    if (mid) g.mat(m.cream).box({ w: 1.45, h: 5.4, d: 0.5, y: 10.4, z: -0.1 });
    return;
  }
  if (!mid) return panel(g, m, 0, 8.95, 1.05, 1.5, 'rhomb');
  g.mat(m.cast);
  field(g, { x0: -1.8, x1: 1.8, y0: 5.35, y1: 9.6, d: 0.03, mat: m.cast });
  g.mat(m.cream).box({ w: 3.7, h: 0.75, d: 0.06, y: 9.6, z: 0.03, open: 'k' });
  g.box({ w: 1.5, h: 5.6, d: 0.55, y: 10.2, z: -0.15 }).box({ w: 1.62, h: 0.16, d: 0.7, y: 15.8, z: -0.15 });
  g.mat(m.brown).box({ w: 0.95, h: 4.0, d: 0.03, y: 10.8, z: 0.135, open: 'k' });
  g.mat(m.cream).box({ w: 2.3, h: 2.9, d: 0.08, y: 6.1, z: 0.04, open: 'k' });
  if (!g.near) return;
  g.mat(m.pale);
  for (const s of [-0.27, -0.09, 0.09, 0.27]) {
    g.box({ w: 0.045, h: 2.4 + (Math.abs(s) < 0.1 ? 0.5 : 0), d: 0.05, x: s, y: 12.35 - (Math.abs(s) < 0.1 ? 0.5 : 0), z: 0.17, open: 'k' });
    for (let j = 0; j < 4; j++) g.ball({ rx: 0.06, ry: 0.13, rz: 0.05, x: s, y: 12.5 + j * 0.6, z: 0.18, segments: 5, rings: 3 });
  }
  g.mat(m.brown).box({ w: 1.55, h: 0.75, d: 0.03, y: 8.1, z: 0.09, open: 'k' });
  for (const s of [-1, 1]) for (let j = 0; j < 4; j++) g.box({ w: 0.05, h: 1.4, d: 0.03, x: s * (0.86 + j * 0.075), y: 6.6, z: 0.09, open: 'k' });
  g.mat(m.pale).ball({ rx: 0.68, ry: 0.85, rz: 0.1, y: 7.25, z: 0.07, segments: 14, rings: 5 });
  g.garland([-0.72, 7.2, 0.1], [0.72, 7.2, 0.1], 0.85, 0.1);
  // the flying girl over the shield
  g.capsule([-0.35, 8.55, 0.14], [0.25, 8.45, 0.13], 0.1, 0.05, { segments: 6 }).ball({ r: 0.1, x: -0.47, y: 8.62, z: 0.16, segments: 7, rings: 5 });
  g.tube({ path: [[-0.4, 8.6, 0.15], [-0.62, 8.42, 0.14]], r: 0.03, segments: 4 }).tube({ path: [[-0.2, 8.5, 0.13], [0.2, 8.65, 0.12], [0.55, 8.5, 0.12], [0.72, 8.6, 0.1]], radii: [0.05, 0.07, 0.05, 0.02], segments: 5 });
}

function northCourt(g, k, m, w) {
  const X = [-9.7, -6.6, -3.35, 0, 3.35, 6.6, 9.7], gate = { x: 0, w: 1.95, h: 4.2, r: 0.75 };
  const wins = each(X, (x) => northAxis(x, { g: x !== 0, gx: Math.abs(x) === 3.35 ? Math.sign(x) * 2.8 : x, gw: Math.abs(x) === 3.35 ? 1.0 : 1.1 }));
  wall(g, k, m, { w, top: EAVE.n, wins, gates: [gate], bands: northBands(m) });
  for (const x of [-8.15, -5, 5, 8.15]) pipe(g, m, x, EAVE.n);
  balcony(g, m, { x: 0, y: F.n[2] - 0.05, w: 3.2, d: 1 });
  northPortal(g, m, gate);
}

/** Portal with the fish: two posts with curled heads, between and beside them a stepped, swinging gable full of foliage. */
function northPortal(g, m, q) {
  throat(g, m, { ...q, d: 0.9 });
  door(g, m, { w: 1.95, h: 3.7, y: 0.5, z: -0.7, mat: m.timber });
  if (g.far) return void g.mat(m.soap).box({ w: 4.2, h: 1.1, d: 0.2, y: 4.2, z: 0.1, open: 'k' });
  g.mat(m.soap).box({ w: 1.95, h: 0.5, d: 0.9, z: -0.45, open: 'kblr' });
  for (let i = 0; i < 3; i++) g.box({ w: 2.7, h: 0.17 * (3 - i), d: 0.32, z: 0.16 + 0.32 * i, open: 'kb' });
  ring(g, m, { ...q, y0: 0, t: 0.42, d: 0.16 });
  const o = [[-4.25, 4.35], [4.25, 4.35], [4.25, 4.85], [3.6, 4.85], [3.0, 4.95], [2.4, 5.25], [1.85, 5.65], [1.2, 5.8], [-1.2, 5.8], [-1.85, 5.65], [-2.4, 5.25], [-3.0, 4.95], [-3.6, 4.85], [-4.25, 4.85]];
  g.mat(m.soap).extrude({ pts: o, z0: 0, z1: 0.14, back: false, concave: true });
  g.sweepV({ path: o.slice(2).reverse(), z: 0.14, profile: [[-0.14, 0], [0.1, 0], [0.1, 0.1], [-0.14, 0.13]] });
  for (const s of [-1, 1]) {
    g.mat(m.soap).box({ w: 0.36, h: 0.62, d: 0.2, x: s * 4.1, y: 4.35, z: 0.1, open: 'k' });
    g.box({ w: 0.6, h: 5.6, d: 0.42, x: s * 1.6, y: 0, z: 0.21, open: 'k' });
    g.push().at(s * 1.6, 5.6, 0).rotY(90);
    g.extrude({ pts: [[0, 0], [-0.55, 0], [-0.6, 0.45], [-0.5, 0.78], [-0.28, 0.9], [0, 0.9]].reverse(), z0: -0.29, z1: 0.29 });
    g.pop();
    if (!g.near) continue;
    g.mat(m.dark).box({ w: 0.42, h: 1.32, d: 0.01, x: s * 1.6, y: 0.95, z: 0.422, open: 'k' });
    g.mat(m.soap).box({ w: 0.5, h: 1.4, d: 0.02, x: s * 1.6, y: 0.9, z: 0.424, open: 'k' });
    g.push().at(s * 1.6, 0.98, 0.43);
    fish(g, { h: 1.2 });
    g.pop();
    for (const d of [-0.12, 0, 0.12]) g.capsule([s * 1.6 + d, 4.65, 0.43], [s * 1.6 + d, 4.2, 0.43], 0.045, 0.02, { segments: 5 });
    g.push().at(s * 1.6, 5.75, 0.58);
    hanging(g, { m, drop: 0.45, out: 0.22 });
    g.pop();
    g.mat(m.soap);
    for (const [x, y, w, h] of [[2.05, 4.75, 0.85, 0.62], [2.95, 4.62, 0.75, 0.36], [0.55, 5.35, 0.62, 0.5]]) {
      g.push().at(s * x, y, 0.13).scale(s, 1, 1);
      scroll(g, { w, h, r: 0.05 });
      g.pop();
    }
  }
}

function northEnd(g, k, m, w) {
  const X = [-2.25, 2.25], [f0, f1, f2] = F.n;
  const wins = each(X, (x) => [flat(x, f0, 2.0, 2.3, { n: 3, edge: 0.26 }), flat(x, f1, 2.2, 2.9, { n: 3, edge: 0.26 }), flat(x, f2, 1.9, 2.55, { n: 3, edge: 0.22 })]);
  wall(g, k, m, { w, top: EAVE.n, mat: m.cast, wins, bands: [...northBands(m).slice(0, 1), { y0: 13.8, y1: 14.5, mat: m.cream }] });
  for (const x of X) panel(g, m, x, 9.05, 1.8, 1.35, 'flowers');
  g.mat(m.cream).box({ w: 1.1, h: 6.2, d: 0.14, y: 9.4, z: 0.07, open: 'k' }).box({ w: 1.25, h: 0.95, d: 0.5, y: EAVE.n, z: -0.1 });
  if (g.near) {
    g.push().at(0, 9.4, 0).rotX(90).cyl({ r: 0.55, h: 0.14, segments: 14, caps: true }).pop();
    g.mat(m.pale).ball({ rx: 0.36, ry: 0.5, rz: 0.08, y: 14.2, z: 0.14, segments: 12, rings: 4 });
    g.garland([-0.42, 14.3, 0.16], [0.42, 14.3, 0.16], 0.6, 0.08);
    for (const s of [-0.2, 0, 0.2]) g.mat(m.brown).box({ w: 0.07, h: 1.6, d: 0.02, x: s, y: 11.0, z: 0.145, open: 'k' });
  }
  pipe(g, m, -w / 2 + 0.25, EAVE.n);
}

/* ------------------------------------------------------------------------------------------------ yards, roofs, fence */

/** Any wall without a face of its own: plain windows in rows. */
function plain(g, k, m, w, { floors, top, gates = [], mat = m.yard, pitch = 3.3, blank, foot }) {
  const wins = [];
  if (!blank && w > (g.far ? 9 : 2.2)) for (const x of columns(w, pitch, Math.min(1.6, w / 2))) floors.forEach((y, i) => {
    if (gates.some((q) => Math.abs(q.x - x) < q.w / 2 + 0.75) && y < 5) return;
    wins.push(flat(x, y, 1.1, i ? 2.2 : 2.0, { sur: false, transom: 0.7, lit: 0.45 }));
  });
  wall(g, k, m, { w, top, mat, wins, gates, foot, rubble: 1.4, vents: false });
}

/** Malaya Posadskaya: the same smooth frames and dark bands, the gateway to the yards. */
function posad(g, k, m, w, gates) {
  const X = columns(w, 3.4, 1.9), wins = [];
  for (const x of X) F.p.forEach((y, i) => {
    if (i === 0 && gates.some((q) => Math.abs(q.x - x) < q.w / 2 + 0.95)) return;
    wins.push(i === 1 ? seg(x, y, 1.5, 2.4, { edge: 0.18 }) : flat(x, y, 1.35, i === 4 ? 2.2 : 2.4, { edge: 0.14 }));
  });
  wall(g, k, m, { w, top: EAVE.p, wins, gates, rubble: 4.6, bands: [{ y0: 4.6, y1: 4.85, mat: m.cream }, { y0: 17.4, y1: 20.3, mat: m.brown }] });
  X.forEach((x, i) => panel(g, m, x, 12.45, 1.2, 1.15, i % 2 ? 'rhomb' : 'flowers'));
  tulips(g, m, -w / 2, w / 2, 20.4, 1.1, wins);
  balcony(g, m, { x: X[2], y: F.p[2] - 0.1, w: 2.6 });
  balcony(g, m, { x: X[X.length - 3], y: F.p[2] - 0.1, w: 2.6 });
}

/** Where a passage meets the edge `i` -> `i + 1`: its place along the edge. */
function gatesOf(R, i) {
  const out = [];
  for (const q of PASS) q.e.forEach((e, j) => {
    if (e !== i) return;
    const a = R[i], b = i === 66 ? R[67] : R[(i + 1) % R.length], a0 = i === 66 ? R[65] : a, l = Math.hypot(b[0] - a0[0], b[1] - a0[1]);
    out.push({ x: ((q.p[j][0] - a0[0]) * (b[0] - a0[0]) + (q.p[j][1] - a0[1]) * (b[1] - a0[1])) / l - l / 2, w: q.w, h: q.h, r: 0.6, pass: q });
  });
  return out;
}

/** Jambs of a passage at its two ends, `[left, right]` seen from outside. */
function jambs(R, q) {
  return q.e.map((e, j) => {
    const a = e === 66 ? R[65] : R[e], b = R[(e + 1) % R.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), d = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    const t = (q.p[j][0] - a[0]) * d[0] + (q.p[j][1] - a[1]) * d[1];
    return [t - q.w / 2, t + q.w / 2].map((s) => [a[0] + d[0] * s, a[1] + d[1] * s]);
  });
}

function passages(g, m, R) {
  for (const q of PASS) {
    const [[a, b], [c, d]] = jambs(R, q), h = q.h;
    g.mat(m.yard).ao(0.7);
    for (const [p, r] of [[d, a], [b, c]]) g.quad([p[0], -0.02, p[1]], [r[0], -0.02, r[1]], [r[0], h, r[1]], [p[0], h, p[1]]);
    g.ao(0.55).face([[a[0], h - 0.02, a[1]], [d[0], h - 0.02, d[1]], [c[0], h - 0.02, c[1]], [b[0], h - 0.02, b[1]]]);
    g.face([[b[0], h - 0.02, b[1]], [c[0], h - 0.02, c[1]], [d[0], h - 0.02, d[1]], [a[0], h - 0.02, a[1]]]);
    g.ao(1);
  }
}

/** Kind of every edge of the ring. */
function fronts(g, k, m, R, hole) {
  const at = (i, j, fn) => onEdge(g, R[i], R[j % R.length], fn);
  at(0, 5, (w) => northStreet(g, k, m, w));
  veranda(g, k, m);
  at(5, 6, (w) => wall(g, k, m, { w, top: EAVE.n, mat: m.cream, rubble: 4.6 }));
  [[6, 7], [7, 8], [8, 9]].forEach(([i, j], n) => at(i, j, (w) => northBay(g, k, m, w, n)));
  at(9, 10, (w) => northCourt(g, k, m, w));
  at(10, 11, (w) => wall(g, k, m, { w, top: EAVE.n }));
  at(11, 12, (w) => northEnd(g, k, m, w));
  at(12, 13, (w) => plain(g, k, m, w, { floors: F.n, top: EAVE.n, mat: m.cast }));
  at(13, 14, (w) => {
    const gates = gatesOf(R, 13), wins = F.b.slice(1).flatMap((y) => [-1.7, 1.7].map((x) => flat(x, y, 1.15, 2.4, { edge: 0.12 })));
    wall(g, k, m, { w, top: EAVE.b, mat: m.brown, wins, gates, rubble: 4.15, bands: [{ y0: 4.15, y1: 5.45, mat: m.comb }] });
    if (!g.far) ring(g, m, { x: gates[0].x, y0: 0, w: gates[0].w, h: gates[0].h, r: gates[0].r, t: 0.45, d: 0.12 });
  });
  at(14, 15, () => backFront(g, k, m));
  at(15, 16, (w) => plain(g, k, m, w, { floors: F.s, top: EAVE.s, mat: m.cast }));
  at(16, 17, (w) => {
    wall(g, k, m, { w, top: EAVE.s, wins: F.s.map((y) => flat(0, y, 1.5, 2.4, { n: 3 })), bands: [{ y0: 6.7, y1: 7.75, mat: m.brown }] });
    tulips(g, m, -w / 2, w / 2, 17.9, 1.1);
  });
  at(17, 18, (w) => southCourt(g, k, m, w));
  at(18, 19, (w) => wall(g, k, m, { w, top: EAVE.s, wins: [flat(0, F.s[0], 0.8, 2.2), flat(0, F.s[1], 0.8, 2.4), flat(0, F.s[2] - 0.5, 0.95, 2.9), flat(0, F.s[3], 0.9, 2.2)] }));
  onEdge(g, R[18], R[19], () => balcony(g, m, { x: 0, y: F.s[2] - 0.55, w: 1.75, d: 1.1 }));
  at(19, 20, (w) => southBlock(g, k, m, w));
  at(20, 21, (w) => {
    const [, f1, f2, f3] = F.s;
    wall(g, k, m, { w, top: EAVE.s, wins: [flat(0, 1.9, 2.6, 2.3, { n: 3, sur: false }), flat(-1.4, f1 + 0.6, 0.55, 1.5, { n: 1 }), flat(-0.4, f1 + 0.6, 0.55, 1.5, { n: 1 }), flat(0.6, f1 + 0.6, 0.55, 1.5, { n: 1 }), flat(-0.2, f2 + 1, 1.7, 1.2, { n: 3 }), ...[-1.1, -0.2, 0.7].map((x) => flat(x, f3, 0.62, 2.1, { n: 1, edge: 0.08 }))], bands: [{ y0: 4.4, y1: 5.0, mat: m.timber }, { y0: 5.0, y1: 6.7, mat: m.comb }] });
    if (g.near) for (const x of [-1.65, 1.65]) for (let i = 0; i < 6; i++) g.mat(m.soap).box({ w: 0.62 + 0.08 * (i % 2), h: 0.5, d: 0.42 + 0.06 * (i % 2), x, y: FOOT + i * 0.53, z: 0.2, open: 'k' });
    if (g.near) for (const s of [-1, 1]) {
      g.mat(m.pale).push().at(s * 0.3, 6.35, 0.03).scale(s, 1, 1);
      scroll(g, { w: 1.6, h: 0.55, r: 0.06 });
      g.pop();
    }
  });
  at(21, 22, (w) => wall(g, k, m, { w, top: EAVE.s, wins: [flat(0, F.s[0], 1.1, 2.4), flat(0, F.s[1], 1.1, 2.6), flat(0, F.s[2], 1.1, 2.5), flat(0, F.s[3], 1.1, 2.2)] }));
  at(22, 23, (w) => southStreet(g, k, m, w));
  at(23, 24, (w) => {
    const wins = each([-2, 2], (x) => F.s.map((y, i) => seg(x, i ? y : y - 0.1, i ? 1.7 : 2.0, 2.5, i ? {} : { rise: 0.55, sur: false })));
    wall(g, k, m, { w, top: EAVE.s, wins, rubble: 4.8, bands: [{ y0: 4.8, y1: 5.0, mat: m.cream }, { y0: 6.7, y1: 7.75, mat: m.brown }] });
    for (const x of [-2, 2]) {
      rubbleArch(g, m, { x, y: F.s[0] - 0.1, w: 2.0, h: 2.5, rise: 0.55 });
      panel(g, m, x, 9.25, 1.45, 1.25, 'rhomb');
      panel(g, m, x, 13.55, 1.45, 1.3, 'flowers');
    }
    tulips(g, m, -w / 2, w / 2, 17.95, 1.05, wins);
  });
  for (let i = 24; i < 28; i++) at(i, i + 1, (w) => plain(g, k, m, w, { floors: F.s, top: EAVE.s, mat: m.cast }));
  for (let i = 28; i < 36; i++) at(i, i + 1, (w) => plain(g, k, m, w, { floors: [], top: EAVE.low, blank: true, foot: w > 2 }));
  onEdge(g, R[28], R[36], (w) => g.mat(m.yard).quad([-w / 2, EAVE.low, 0], [w / 2, EAVE.low, 0], [w / 2, EAVE.s, 0], [-w / 2, EAVE.s, 0]));
  for (let i = 36; i < 39; i++) at(i, i + 1, (w) => plain(g, k, m, w, { floors: F.s, top: EAVE.s }));
  for (let i = 39; i < 46; i++) at(i, i + 1, (w) => plain(g, k, m, w, { floors: F.b, top: EAVE.b }));
  for (let i = 46; i < 65; i++) at(i, i + 1, (w) => plain(g, k, m, w, { floors: F.p, top: EAVE.p, gates: gatesOf(R, i), blank: i === 64 }));
  at(65, 67, (w) => posad(g, k, m, w, gatesOf(R, 66)));
  for (let i = 67; i < 71; i++) at(i, i + 1, (w) => plain(g, k, m, w, { floors: F.p, top: EAVE.p, gates: gatesOf(R, i), blank: i === 69 }));
  for (let i = 71; i < 75; i++) at(i, i + 1, (w) => plain(g, k, m, w, { floors: F.n, top: EAVE.n, gates: gatesOf(R, i) }));
  at(75, 76, (w) => plain(g, k, m, w, { floors: F.n, top: EAVE.n, blank: true }));
  if (hole) for (let i = 0; i < hole.length; i++) onEdge(g, hole[i], hole[(i + 1) % hole.length], (w) => plain(g, k, m, w, { floors: F.b, top: EAVE.b, foot: false }));
  // blank walls where a higher part stands over the roof of a lower one
  g.mat(m.stack);
  for (const [i, j, lo, hi] of [[71, 13, EAVE.n, EAVE.b], [15, 39, EAVE.s, EAVE.b], [46, 71, EAVE.p, EAVE.b]]) {
    const a = R[i], b = R[j];
    for (const [p, q] of [[a, b], [b, a]]) g.quad([p[0], lo - 0.1, p[1]], [q[0], lo - 0.1, q[1]], [q[0], hi, q[1]], [p[0], hi, p[1]]);
  }
}

function roofs(g, k, m, R, hole) {
  for (const [id, p] of Object.entries(PARTS)) {
    const y = EAVE[id], outer = p.ring.map((i) => R[i]);
    g.mat(m.roof);
    ringRoof(k, g, { outer, courts: id === 'b' && hole ? [hole] : [], y: y + 0.05, h: p.h, run: p.run, mat: m.roof });
  }
  g.mat(m.roof);
  deck(g, Array.from({ length: 9 }, (_, i) => R[28 + i]), [], EAVE.low);
  // eaves
  const run = (list, y, d = 0.45) => {
    g.mat(m.tin).sweep({ path: list.map((i) => R[i % R.length]), y: y - 0.22, profile: g.far ? [[0, 0], [d, 0.1], [d, 0.36]] : [[0, 0], [0.08, 0.04], [0.12, 0.14], [d - 0.06, 0.2], [d, 0.24], [d, 0.34], [-0.4, 0.42]], caps: !g.far });
  };
  run([0, 5, 6, 7, 8, 9, 10, 11, 12, 13], EAVE.n, 0.4);
  run([15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28], EAVE.s, 0.5);
  run([13, 14], EAVE.b, 0.5);
  if (!g.far) {
    run([36, 37, 38, 39], EAVE.s, 0.3);
    run([39, 40, 41, 42, 43, 44, 45, 46], EAVE.b, 0.3);
    run([46, 47, 48, 49, 50, 51, 52, 53, 54, 55, 56, 57, 58, 59, 60, 61, 62, 63, 64], EAVE.p, 0.25);
    run([71, 72, 73, 74, 75], EAVE.n, 0.3);
  }
  run([65, 67], EAVE.p, 0.6);
  if (g.far) return;
  const stack = (x, z, y, h, w = 1.5, d = 0.7) => {
    g.mat(m.stack).box({ w, h, d, x, y, z, open: 'b' }).box({ w: w + 0.18, h: 0.14, d: d + 0.18, x, y: y + h, z });
    g.mat(m.sill).box({ w: w - 0.2, h: 0.22, d: d - 0.2, x, y: y + h + 0.14, z, open: 'b' });
  };
  for (const x of [-10.2, -2.6, 6.2, 9.4]) stack(x, -27.6, EAVE.b, 3.1);
  for (const x of [-6, 4]) stack(x, -34, EAVE.b, 3.4);
  for (const [x, z] of [[19, -12], [20, -2], [19, 7], [22, 17], [32, 18], [42, 19], [48, 21.5]]) stack(x, z, EAVE.s, 3.6);
  for (const [x, z] of [[-14.6, 17], [-20, 2], [-19, -8], [-27, 17]]) stack(x, z, EAVE.n, 3.0, 0.9, 0.9);
  for (const [x, z] of [[-34, -60], [-40, -45], [-27, -66], [-36, -30], [-22, -68], [-14, -61]]) stack(x, z, EAVE.p, 3.0);
}

/** Granite wall, posts, swinging iron bars, two carriage gates with wickets, lanterns. */
function fence(g, m) {
  const { z, x0, x1, gates, wicket } = FENCE, open = [];
  gates.forEach((q, i) => {
    const s = i ? 1 : -1, e = q.x + s * (q.w / 2 + 0.8);
    open.push([q.x - q.w / 2, q.x + q.w / 2]);
    open.push([Math.min(e, e + s * wicket), Math.max(e, e + s * wicket)]);
  });
  open.sort((a, b) => a[0] - b[0]);
  let runs = [], u = x0;
  for (const [a, b] of open) {
    runs.push([u, a]);
    u = b;
  }
  runs.push([u, x1]);
  runs = runs.filter(([a, b]) => b - a > 1);
  const bar = g.near && g.part((q) => q.mat(m.iron).tube({ path: [[0, 0.02, 0], [0, 0.42, 0], [0.028, 0.54, 0], [0.03, 0.64, 0], [-0.03, 0.82, 0], [-0.028, 0.92, 0], [0, 1.02, 0], [0, 1.24, 0]], r: 0.013, segments: 3 }));
  for (const [a, b] of runs) {
    const c = (a + b) / 2, w = b - a;
    g.mat(m.pink).box({ w, h: 1.05, d: 0.42, x: c, y: -0.5, z, open: 'b' }).box({ w, h: 0.1, d: 0.5, x: c, y: 0.55, z });
    if (g.far) {
      g.mat(m.iron).box({ w, h: 0.5, d: 0.05, x: c, y: 1.0, z });
      continue;
    }
    g.mat(m.iron);
    for (const y of [0.72, 1.62]) g.box({ w, h: 0.05, d: 0.04, x: c, y, z, open: 'lr' });
    const n = Math.max(1, Math.round(w / 0.17));
    if (bar) for (let i = 0; i <= n; i++) g.put(bar, a + (w * i) / n, 0.65, z);
    const n2 = Math.max(1, Math.round(w / 2.8));
    for (let i = 0; i <= n2; i++) g.box({ w: 0.08, h: 1.25, d: 0.08, x: Math.min(b - 0.05, Math.max(a + 0.05, a + (w * i) / n2)), y: 0.65, z });
  }
  for (const p of POSTS) {
    g.push().at(p.x, 0, z);
    g.mat(m.pink).box({ w: 0.8, h: 2.15, d: 0.8, y: -0.5, open: 'b' });
    if (!g.far) {
      // the swelling foot, the shoulders under the iron band
      g.box({ w: 0.92, h: 0.85, d: 0.92, y: -0.4, open: 'b' });
      g.lathe({ y: 1.65, sides: 4, segments: 4, profile: [[0.565, 0], [0.565, 0.18], [0.48, 0.34], [0.2, 0.42], [0, 0.42]] });
      g.mat(m.iron).box({ w: 0.86, h: 0.14, d: 0.86, y: 1.5 });
      if (g.near) for (let i = 0; i < 4; i++) {
        g.push().rotY(i * 90);
        g.box({ w: 0.16, h: 0.62, d: 0.05, y: 1.12, z: 0.43 }).tube({ path: [[0, 1.7, 0.43], [0, 1.98, 0.38], [0, 2.1, 0.2]], r: 0.04, segments: 4 });
        g.push().at(0, 1.26, 0.46).rotX(90).torus({ R: 0.09, r: 0.022, segments: 10, sides: 4 }).pop();
        g.pop();
      }
    }
    if (p.lamp) {
      g.at(0, 2.05, 0);
      lantern(g, { m, h: 1.7 });
    } else g.mat(m.pink).box({ w: 0.5, h: 0.12, d: 0.5, y: 2.05 });
    g.pop();
  }
  if (g.far) return;
  // carriage gates stand open into the court, the wickets are shut
  const leaf = (w) => {
    g.mat(m.iron);
    for (const y of [0.12, 0.62, 1.55]) g.box({ w, h: 0.05, d: 0.045, x: w / 2, y });
    g.box({ w, h: 0.5, d: 0.02, x: w / 2, y: 0.14 });
    for (const x of [0.03, w - 0.03]) g.box({ w: 0.06, h: 1.85, d: 0.06, x, y: 0.1 });
    if (bar) for (let i = 1; i < w / 0.17 - 0.5; i++) g.put(bar, i * 0.17, 0.6, 0);
  };
  gates.forEach((q, i) => {
    for (const s of [-1, 1]) {
      g.push().at(q.x + s * (q.w / 2), 0, z - 0.1).rotY(s < 0 ? 80 : 100);
      leaf(q.w / 2 - 0.05);
      g.pop();
    }
    const s = i ? 1 : -1;
    g.push().at(q.x + s * (q.w / 2 + 0.8) + (s < 0 ? -wicket : 0), 0, z);
    leaf(wicket);
    g.pop();
  });
}

export function build(k, env) {
  const g = k.geo(env), m = materials(k), o = env.outline(OSM_ID), R = o.ring, h = o.holes[0];
  const s = (r) => r.reduce((t, p, i) => t + p[0] * r[(i + 1) % r.length][1] - r[(i + 1) % r.length][0] * p[1], 0);
  const hole = h && (s(h) * s(R) > 0 ? h.slice().reverse() : h);
  fronts(g, k, m, R, hole);
  passages(g, m, R);
  roofs(g, k, m, R, hole);
  fence(g, m);
  return g;
}

export function collision(c, env) {
  const o = env.outline(OSM_ID), R = o.ring, eave = (i) => (i < 13 || i > 70 ? EAVE.n : i < 15 ? EAVE.b : i < 28 ? EAVE.s : i < 36 ? EAVE.low : i < 39 ? EAVE.s : i < 46 ? EAVE.b : EAVE.p);
  const J = new Map();
  for (const q of PASS) {
    const j = jambs(R, q);
    q.e.forEach((e, i) => J.set(e, j[i]));
    c.wall(j[0][0], j[1][1], 0, q.h);
    c.wall(j[0][1], j[1][0], 0, q.h);
  }
  for (let i = 0; i < R.length; i++) {
    if (i >= 1 && i < 4) continue;
    const a = R[i], b = i === 0 ? R[4] : R[(i + 1) % R.length], y = eave(i), j = J.get(i);
    if (!j) c.wall(a, b, 0, y);
    else {
      c.wall(a, j[0], 0, y);
      c.wall(j[1], b, 0, y);
      c.wall(j[0], j[1], 3.9, y);
    }
  }
  for (const h of o.holes) for (let i = 0; i < h.length; i++) c.wall(h[i], h[(i + 1) % h.length], 0, EAVE.b);
  c.box({ x: -17.03, z: 25.2, w: 6.5, d: 2.9, y0: 0, y1: 4.9 });
  // storeys above the passages and the roofs of the four parts
  for (const [id, p] of Object.entries(PARTS)) c.floor(p.ring.map((i) => R[i]), EAVE[id], id === 'b' ? o.holes : []);
  // the fence between its open carriage gates
  const { z, x0, x1, gates } = FENCE;
  let u = x0;
  for (const q of gates) {
    c.box({ x: (u + q.x - q.w / 2) / 2, z, w: q.x - q.w / 2 - u, d: 0.45, y0: 0, y1: 1.9 });
    u = q.x + q.w / 2;
  }
  c.box({ x: (u + x1) / 2, z, w: x1 - u, d: 0.45, y0: 0, y1: 1.9 });
}
