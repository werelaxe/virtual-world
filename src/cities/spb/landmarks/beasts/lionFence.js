/**
 * Ограда дачи Безбородко (Кушелева-Безбородко), Свердловская набережная, 40: twenty-nine seated lions of cast iron with a chain
 * from mouth to mouth, in front of a plain iron fence on a low wall of Putilov stone, between the wings of the house; at both
 * ends a gate between two stone piers with iron vases. 1784 (ru.wikipedia, «Дача Безбородко»).
 *
 * Two models share this file, `bezborodko-lions.js` (the western gate and fifteen lions) and `bezborodko-lions-east.js` (fourteen
 * lions and the eastern gate): the fence is 84 m long, and each half is drawn finely only for who walks along it.
 *
 * Real data: the fence and its three gates in OSM (straight within a quarter of a metre, 84.0 m, the stone gates 71.9 m apart).
 * The middle one, before the portico, is of iron: two low leaves with a sheet below and bars above, no higher than the fence. A
 * photograph of 2006 taken from over the road shows it open, with people going in, so it is open here too. Its camera and that of a
 * second photograph were fitted to the row of lions and the two round towers of the house (rms 2.5 and 4 px): the gate is where the
 * map has it, the lion east of it stands 0.56 m out of the row, and a second, narrower gate of the same iron is closed at 65.6 m.
 *
 * Read off the photographs (Commons, category "Lions of the Kushelev-Bezborodko dacha fence"): 27 lions between the gates and one
 * outside each, 2.56 m apart; every lion on a slab of pink granite on a block of limestone that stands out of the wall towards the
 * street; wall and blocks end at one height; the finials of the fence reach the lion's mouth; between two lions a stay from the
 * fence down to the wall. The lion is about 1.03 m high: with its block it reaches the head of a passer-by. The wall is
 * lower at the western end, where the street rises; here it has one height, 0.55 m.
 *
 * Local frame of both halves: +z = to the street (azimuth 203.9), +x = to the east along the fence, z = 0 the line of the iron
 * fence. `a` = metres along it from the middle of the western gate.
 *
 * The lion is carved offline (scripts/beasts/recipes.js `fence-lion`, scripts/beasts/fence.js).
 */
import { drawSculpt } from '../../../../world/landmark/sculpt.js';
import { ownLight } from '../../../../world/landmark/kit/beast/light.js';
import { KEYS } from './keys.js';
import lionFar from './fence-lion.far.js';

/** The middle of the western gate, planar metres, and the way along the fence. */
const WEST = { e: 4667.57, n: 2200.43 }, ALONG = [0.9143, -0.4049];
/** The gates and the ends of the fence at the wings of the house. */
const GATES = [0, 71.91], ENDS = [-6.2, 77.8];
/** The wall and its blocks: height, front of the wall, front, back and width of a block; the granite slab. */
const WALL = { h: 0.55, z: 0.52, back: -0.14, block: 0.98, w: 0.7 };
const SLAB = { w: 0.5, d: 1.0, h: 0.22, z: 0.46 };
const H = 1.03;
/** The iron fence: top of the finials and of the rail, spacing of the bars. */
const IRON = { top: 1.6, rail: 1.38, step: 0.15, z: -0.07 };
/** A pier of the gate: its middle from the middle of the gate, half its width, heights of the plinth, the shaft and the cap. */
const PIER = { x: 1.82, r: 0.45, z: 0.4, plinth: 0.5, shaft: 2.62, cap: 3.0 };
const FIRST = PIER.x + PIER.r + 0.08 + WALL.w / 2;

/** All the lions, metres along the fence: an even row, but for the one that makes room for the middle gate. */
export const LIONS = Object.freeze([-FIRST, ...Array.from({ length: 27 }, (_, i) => FIRST + (i * (GATES[1] - 2 * FIRST)) / 26 + (i === 14 ? 0.56 : 0)), GATES[1] + FIRST]);

/** The two gates in the iron fence, between the blocks of the lions: the middle one stands open, the one near the eastern gate is shut. */
const MIDDLE = [LIONS[14] + WALL.w / 2, LIONS[15] - WALL.w / 2], WICKET = [LIONS[25] + 0.78, LIONS[26] - WALL.w / 2];
const OPEN = 62; // degrees

/** One half: its lions, its gates, where its wall runs (`[from, to]`, metres along the fence), its origin. */
function half(east) {
  const edge = PIER.x + PIER.r;
  return {
    east, lions: LIONS.slice(east ? 15 : 0, east ? 29 : 15), a0: east ? 56 : 15.5, gate: GATES[east ? 1 : 0],
    walls: east ? [[MIDDLE[1], WICKET[0]], [WICKET[1], GATES[1] - edge], [GATES[1] + edge, ENDS[1]]] : [[ENDS[0], -edge], [edge, MIDDLE[0]]],
    low: east ? { at: WICKET, open: 0 } : { at: MIDDLE, open: OPEN },
    end: ENDS[east ? 1 : 0],
  };
}

/** Is there a gate between two neighbours of the row? No chain hangs across it. */
const parted = (a, b) => [...GATES, (MIDDLE[0] + MIDDLE[1]) / 2, (WICKET[0] + WICKET[1]) / 2].some((x) => x > a && x < b);

export function metaOf(id, east) {
  const q = half(east), P = (a) => ({ e: WEST.e + ALONG[0] * a, n: WEST.n + ALONG[1] * a });
  return {
    id,
    name: 'Ограда со львами дачи Безбородко',
    replaces: [],
    at: P(q.a0),
    facing: 203.9,
    ground: 'curb',
    radius: 24,
    height: 4.2,
    nearTo: 50,
    midTo: 170,
    // the mapped fence (all five of its points) and its gates
    clear: [[-6.22, 0.26], [0, 0], [37.71, 0.15], [71.91, 0], [77.81, 0.24]].map(([a, z]) => ({ x: a - q.a0, z: -z, r: 1.5, props: ['gate', 'artwork'], barriers: true })),
    flood: { color: '#FFE6C4', strength: 0.28, axes: true }, // no floodlight of its own: what the street lamps lend it
    studio: { detail: [(east ? 62 : 6) - q.a0, 1.2, 0.5, 5, 25, 6] },
  };
}

/** Points of a chain that hangs from `p` to `q` with the sag `s`, `n` steps. */
const hang = (p, q, s, n) => Array.from({ length: n + 1 }, (_, i) => {
  const t = i / n;
  return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t - 4 * s * t * (1 - t), p[2] + (q[2] - p[2]) * t];
});

/** A chain of oval links from `p` to `q`; a plain cord further off. */
function chain(g, p, q, sag) {
  if (g.far) return;
  const L = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) + (8 * sag * sag) / (3 * Math.max(0.5, Math.hypot(q[0] - p[0], q[2] - p[2])));
  if (!g.near) {
    g.tube({ path: hang(p, q, sag, 6), r: 0.028, segments: 3 });
    return;
  }
  const n = Math.max(3, Math.round(L / 0.124)), line = hang(p, q, sag, n * 6), at = [0];
  for (let i = 1; i < line.length; i++) at.push(at[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1], line[i][2] - line[i - 1][2]));
  const all = at[at.length - 1], N = g.quality >= 1 ? 9 : 7;
  let k = 0;
  for (let i = 0; i < n; i++) {
    const s = (all * (i + 0.5)) / n;
    while (k < at.length - 2 && at[k + 1] < s) k++;
    const t = (s - at[k]) / (at[k + 1] - at[k] || 1), a = line[k], b = line[k + 1];
    const c = [0, 1, 2].map((j) => a[j] + (b[j] - a[j]) * t), l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1;
    const T = [(b[0] - a[0]) / l, (b[1] - a[1]) / l, (b[2] - a[2]) / l];
    // every other link is turned over; none hangs exactly square
    const w = ((i % 2 ? 78 : -6) + 10 * Math.sin(i * 2.4 + p[0])) * (Math.PI / 180), h = Math.hypot(T[0], T[2]) || 1;
    const U = [(-T[0] * T[1]) / h, h, (-T[2] * T[1]) / h], B = [T[1] * U[2] - T[2] * U[1], T[2] * U[0] - T[0] * U[2], T[0] * U[1] - T[1] * U[0]];
    const V = [0, 1, 2].map((j) => U[j] * Math.cos(w) + B[j] * Math.sin(w));
    g.tube({ path: Array.from({ length: N }, (_, j) => {
      const f = (j / N) * Math.PI * 2, x = Math.cos(f) * 0.074, y = Math.sin(f) * 0.05;
      return [c[0] + T[0] * x + V[0] * y, c[1] + T[1] * x + V[1] * y, c[2] + T[2] * x + V[2] * y];
    }), r: 0.0115, segments: 4, closed: true });
  }
}

/** The wall from `x0` to `x1` with its slab of stone. */
function wall(g, m, x0, x1) {
  const w = x1 - x0, x = (x0 + x1) / 2, d = WALL.z - WALL.back, z = (WALL.z + WALL.back) / 2;
  g.mat(m.wall).box({ w, d, h: WALL.h - 0.07, x, z, open: g.far ? 'b' : 'bt' });
  if (!g.far) g.mat(m.slabs).box({ w, d: d + 0.05, h: 0.07, x, y: WALL.h - 0.07, z: z + 0.015 });
}

/** The iron fence over the wall from `x0` to `x1`; `stays`: where a stay runs down to the wall. */
function ironFence(g, m, x0, x1, stays) {
  const y = WALL.h, L = x1 - x0;
  g.push().at(0, 0, IRON.z);
  g.mat(m.iron).box({ w: L, d: 0.034, h: 0.026, x: (x0 + x1) / 2, y: IRON.rail });
  if (g.far) return void g.pop();
  g.box({ w: L, d: 0.034, h: 0.02, x: (x0 + x1) / 2, y: y + 0.012 });
  const n = Math.round(L / IRON.step), every = g.near ? 1 : 2;
  const finial = g.near && g.part((p) => {
    p.lathe({ profile: [[0.011, 0], [0.02, 0.05], [0, 0.17]], sides: 4 });
    for (const s of [-1, 1]) p.tube({ path: [[0, -0.02, 0], [s * 0.026, -0.03, 0], [s * 0.052, -0.012, 0], [s * 0.05, 0.02, 0], [s * 0.03, 0.022, 0]], r: 0.006, segments: 3 });
  });
  for (let i = 0; i <= n; i += every) {
    const x = x0 + (L * i) / n;
    if (g.near) {
      g.box({ w: 0.018, d: 0.018, h: IRON.top - 0.16 - y, x, y, open: 'bt' });
      g.put(finial, x, IRON.top - 0.16);
    } else g.box({ w: 0.022, d: 0.022, h: IRON.top - 0.06 - y, x, y, open: 'b' });
  }
  for (const x of stays) {
    g.box({ w: 0.036, d: 0.036, h: IRON.rail - y + 0.03, x, y, open: 'b' });
    g.tube({ path: [[x, IRON.rail - 0.25, 0.01], [x, y + 0.42, 0.2], [x, y + 0.01, 0.37]], r: 0.012, segments: 4 });
    // on the side of the garden the stay ends in a scroll
    if (g.near) g.tube({ path: [[0.2, 0.0], [0.5, -0.05], [0.72, -0.16], [0.94, -0.23], [1.02, -0.15], [0.96, -0.07], [0.87, -0.1], [0.89, -0.16]].map(([t, z]) => [x, IRON.rail - t * (IRON.rail - y), z]), r: 0.011, segments: 4 });
  }
  g.pop();
}

/** A pier of the gate: a square shaft of limestone with an arched panel on every side, a hipped cap of iron sheet, an iron vase. */
function pier(g, m, x) {
  const P = PIER, r = P.r;
  g.push().at(x, 0, P.z);
  g.mat(m.stone);
  g.box({ w: 2 * r + 0.16, d: 2 * r + 0.16, h: P.plinth - 0.06, open: 'b' });
  g.box({ w: 2 * r + 0.08, d: 2 * r + 0.08, h: 0.06, y: P.plinth - 0.06, open: 'b' });
  g.box({ w: 2 * r, d: 2 * r, h: P.shaft - P.plinth, y: P.plinth, open: 'bt' });
  // the cornice: a band, a hollow, a swelling, the drip
  const rise = [[0, 0], [0.03, 0.01], [0.03, 0.06], [0, 0.08], [0, 0.17], [0.03, 0.19], [0.045, 0.22], [0.095, 0.25], [0.12, 0.28], [0.12, 0.31], [0.16, 0.33], [0.16, P.cap - P.shaft]];
  const shape = g.near ? rise : g.far ? [rise[0], rise[11]] : [rise[0], rise[4], rise[8], rise[11]];
  for (let i = 0; i < 4; i++) {
    g.push().rotY(i * 90);
    for (let j = 1; j < shape.length; j++) {
      const [a, y0] = shape[j - 1], [b, y1] = shape[j], p = r + a, q = r + b;
      g.quad([-p, P.shaft + y0, p], [p, P.shaft + y0, p], [q, P.shaft + y1, q], [-q, P.shaft + y1, q]);
    }
    g.pop();
  }
  if (g.near) for (let i = 0; i < 4; i++) {
    g.push().rotY(i * 90);
    // the arched panel in its moulding, a second arch over it, the corners stepped back
    const w = 0.29, y0 = P.plinth + 0.2, y1 = P.shaft - 0.5, z = r + 0.004;
    const bow = (a, b, n) => Array.from({ length: n + 1 }, (_, j) => { const f = Math.PI * (1 - j / n); return [Math.cos(f) * a, y1 + 0.06 + Math.sin(f) * b]; });
    g.tube({ path: [[-w + 0.06, y0], [-w + 0.06, y0 + 0.05], [-w, y0 + 0.05], [-w, y1], [-w * 0.72, y1], ...bow(w * 0.72, 0.15, 8), [w * 0.72, y1], [w, y1], [w, y0 + 0.05], [w - 0.06, y0 + 0.05], [w - 0.06, y0]].map(([a, b]) => [a, b, z]), r: 0.02, segments: 5, closed: true });
    g.tube({ path: [[-w - 0.03, y1 + 0.12], [-w * 0.95, y1 + 0.12], ...bow(w * 0.93, 0.27, 8), [w * 0.95, y1 + 0.12], [w + 0.03, y1 + 0.12]].map(([a, b]) => [a, b, z]), r: 0.022, segments: 5 });
    g.pop();
    // a strip on every corner, so that the edge is a double one
    g.push().rotY(i * 90).box({ w: 0.12, d: 0.12, h: P.shaft - P.plinth, x: r - 0.035, y: P.plinth, z: r - 0.035, open: 'bt' }).pop();
  }
  g.mat(m.sheet);
  const o = r + 0.18, top = P.cap + 0.1;
  for (let i = 0; i < 4; i++) {
    g.push().rotY(i * 90);
    g.quad([-o, P.cap, o], [o, P.cap, o], [0.17, top, 0.17], [-0.17, top, 0.17]);
    g.pop();
  }
  // the vase: a deep cup with two scrolled handles and a pointed lid
  g.push().at(0, top - 0.01, 0);
  g.mat(m.vase);
  g.box({ w: 0.36, d: 0.36, h: 0.05 });
  const cup = [[0.16, 0.05], [0.16, 0.08], [0.1, 0.12], [0.1, 0.15], [0.19, 0.2], [0.235, 0.27], [0.25, 0.33], [0.245, 0.35], [0.255, 0.37], [0.285, 0.68], [0.3, 0.7], [0.3, 0.74], [0.27, 0.755], [0.2, 0.81], [0.05, 0.88], [0, 0.89]];
  g.lathe({ profile: g.near ? cup : cup.filter((p, i) => i % 3 === 0), sides: g.seg(20, 6) });
  if (g.near) for (const s of [-1, 1]) g.tube({ path: [[0.24, 0.42], [0.31, 0.47], [0.33, 0.58], [0.36, 0.7], [0.36, 0.8], [0.31, 0.84], [0.27, 0.8], [0.29, 0.75]].map(([a, b]) => [s * a, b, 0]), r: 0.02, segments: 6 });
  g.pop();
  g.pop();
}

/** A C of iron with a volute at both ends, round the origin, `r` the radius of its back; it opens towards +x. */
const VOLUTE = (() => {
  const end = (q) => Array.from({ length: 7 }, (_, i) => {
    const t = i / 6, a = q * (0.92 - 4 * t), r = 0.36 * (1 - 0.5 * t);
    return [Math.cos(q * 0.92) * 0.64 + Math.cos(a) * r, Math.sin(q * 0.92) * 0.64 + Math.sin(a) * r, 0];
  });
  const back = Array.from({ length: 9 }, (_, i) => { const a = 0.92 + ((2 * Math.PI - 1.84) * (i + 1)) / 10; return [Math.cos(a), Math.sin(a), 0]; });
  return [...end(1).reverse(), ...back, ...end(-1)];
})();

/** The two closed leaves of the gate, read off two photographs: narrow outer panels, bars under a rising rail, a crest of foliage. */
function leaves(g, m) {
  const w = PIER.x - PIER.r - 0.03, z = PIER.z, side = w - 0.33, strip = side - 0.12, top = 2.42;
  const arch = (x, d = 0) => top + (0.42 - d) * (1 - Math.max(0, Math.min(1, x / side)) ** 2.1) - d;
  g.push().at(0, 0, z);
  g.mat(m.iron);
  if (g.far) {
    for (const y of [0.1, 1.37, top]) g.box({ w: 2 * w, d: 0.03, h: 0.05, y });
    g.box({ w: 0.07, d: 0.05, h: 3.2, y: 0.05 });
    g.pop();
    return;
  }
  g.box({ w: 0.075, d: 0.05, h: 3.2, y: 0.03 });
  for (const y of g.near ? [0.08, 0.42] : [0.08]) g.box({ w: 2 * w, d: 0.034, h: 0.03, y });
  const N = g.near ? 10 : 4, bars = g.near ? 5 : 3;
  for (const s of [-1, 1]) {
    for (const x of g.near ? [w - 0.02, side, strip] : [w - 0.02, side]) g.box({ w: 0.04, d: 0.04, h: arch(x) - 0.03, x: s * x, y: 0.03 });
    g.tube({ path: Array.from({ length: N + 1 }, (_, i) => { const x = 0.03 + ((side - 0.03) * i) / N; return [s * x, arch(x), 0]; }), r: 0.018, segments: 4 });
    g.box({ w: w - side, d: 0.034, h: 0.03, x: (s * (w + side)) / 2, y: top - 0.015 });
    for (let i = 1; i <= bars; i++) {
      const x = 0.04 + ((strip - 0.04) * i) / (bars + 1);
      g.box({ w: 0.022, d: 0.022, h: arch(x, 0.1) - 0.1, x: s * x, y: 0.09, open: 'bt' });
    }
  }
  if (g.near) {
    const thin = g.part((p) => p.tube({ path: VOLUTE, r: 0.115, segments: 4 }));
    const leaf = g.part((p) => {
      p.tube({ path: VOLUTE.slice(3, -3), r: 0.16, segments: 5 });
      // the lobes of the acanthus along its back
      for (let i = 0; i < 7; i++) {
        const a = 1.5 + i * 0.55;
        p.push().at(Math.cos(a) * 1.02, Math.sin(a) * 1.02, 0).rotZ((a * 180) / Math.PI - 62).scale(1, 0.5, 0.42).ball({ r: 0.26, segments: 6 }).pop();
      }
    });
    const cx = (0.04 + strip) / 2, cy = 1.37, px = (w + side) / 2;
    /** [x, y, radius, turn]: turn 0 opens to the outside, 90 up. */
    const C = [
      // the bottom band
      ...[0, 1, 2, 3].map((i) => [0.14 + i * 0.205, 0.25, 0.1, i % 2 ? -90 : 90]),
      // the rosette in the middle of the leaf
      [cx - 0.095, cy + 0.19, 0.105, 0], [cx + 0.095, cy + 0.19, 0.105, 180], [cx - 0.095, cy - 0.19, 0.105, 0], [cx + 0.095, cy - 0.19, 0.105, 180],
      [cx - 0.22, cy, 0.09, 180], [cx + 0.22, cy, 0.09, 0], [cx - 0.36, cy, 0.05, 0], [cx + 0.36, cy, 0.05, 180],
      [cx - 0.045, cy + 0.33, 0.05, 180], [cx + 0.045, cy + 0.33, 0.05, 0], [cx - 0.045, cy - 0.33, 0.05, 180], [cx + 0.045, cy - 0.33, 0.05, 0],
      // under the rising rail
      [cx - 0.07, 2.4, 0.15, -90], [cx + 0.08, 2.4, 0.15, -90], [cx - 0.27, 2.52, 0.09, -120], [cx + 0.29, 2.3, 0.09, -60], [cx, 2.22, 0.05, 90],
      ...[0.2, 0.42, 0.64, 0.84].map((x) => [x, arch(x) - 0.055, 0.045, x > 0.5 ? 60 : 90]),
      // the outer panel
      [px, 2.13, 0.12, -90], [px, 1.86, 0.12, 90], [px - 0.07, 0.6, 0.06, 0], [px + 0.07, 0.6, 0.06, 180], [px, 0.25, 0.11, 90],
      ...[0.62, 1.0, 1.36, 1.74, 2.1].flatMap((y) => [[(side + strip) / 2, y - 0.05, 0.042, -90], [(side + strip) / 2, y + 0.05, 0.042, 90]]),
      [px - 0.1, 2.35, 0.04, 0], [px, 2.35, 0.04, 0], [px + 0.1, 2.35, 0.04, 0], [px - 0.1, 1.3, 0.035, 90], [px, 1.3, 0.035, 90], [px + 0.1, 1.3, 0.035, 90],
    ];
    const CREST = [[0.18, 3.0, 0.13, 200], [0.12, 3.2, 0.07, 150], [0.4, 2.94, 0.1, 20], [0.6, 2.8, 0.11, 215], [0.82, 2.66, 0.08, 40], [1.02, 2.53, 0.09, 200], [1.2, 2.49, 0.055, 20]];
    for (const s of [-1, 1]) {
      g.push().scale(s, 1, 1);
      for (const [part, list] of [[thin, C], [leaf, CREST]]) for (const [x, y, r, turn] of list) {
        g.push().at(x, y, 0).rotZ(turn).scale(r, r, part === thin ? Math.max(r, 0.07) : r);
        g.stamp(part);
        g.pop();
      }
      // the bars of the outer panel draw together downwards; a string of husks between them
      for (const [a, b] of [[0.13, 0.085], [0.07, 0.04]]) for (const q of [-1, 1]) g.tube({ path: [[px + q * a, 1.72, 0], [px + q * b, 0.66, 0]], r: 0.009, segments: 4 });
      g.push().at(px, 0.7, 0).lathe({ profile: Array.from({ length: 13 }, (_, i) => [i % 2 ? 0.008 : 0.026, i * 0.08]), sides: 5 }).pop();
      g.push().at(cx, cy, 0).scale(1, 0.55, 0.4).ball({ r: 0.1 }).pop();
      for (let i = 0; i < 6; i++) g.push().at(cx, cy, 0).rotZ(i * 60).at(0.12, 0, 0).scale(1, 0.4, 0.3).ball({ r: 0.07 }).pop();
      g.pop();
    }
    // the palmette on the middle post
    g.push().at(0, 3.22, 0).lathe({ profile: [[0.04, 0], [0.05, 0.03], [0.03, 0.06], [0.055, 0.12], [0.03, 0.2], [0, 0.28]], sides: 7 }).pop();
    for (const s of [-1, 1]) g.tube({ path: [[0, 3.26, 0], [s * 0.05, 3.34, 0], [s * 0.095, 3.36, 0], [s * 0.1, 3.32, 0]], r: 0.014, segments: 4 });
  }
  g.pop();
}

export function build(k, env, east) {
  const g = k.geo(env), q = half(east), X = (a) => a - q.a0;
  const m = {
    wall: k.mat(k.KIND.porous, '#A9A598', { pattern: k.PATTERN.ashlar, param: 16, flood: 0.4 }),
    slabs: k.mat(k.KIND.porous, '#B1ADA0', { flood: 0.4 }),
    stone: k.mat(k.KIND.porous, '#A3937B', { flood: 0.4 }),
    granite: k.mat(k.KIND.stone, '#9A7F74', { param: 3, flood: 0.5 }),
    lion: k.mat(k.KIND.marble, '#83775F', { flood: 0.9 }),
    iron: k.mat(k.KIND.iron, '#4A4238', { flood: 0.2 }),
    chain: k.mat(k.KIND.iron, '#7A6C58', { flood: 0.5 }),
    vase: k.mat(k.KIND.flat, '#CFC4A4', { flood: 0.6 }),
    sheet: k.mat(k.KIND.flat, '#6E7173', { flood: 0.3 }),
    rust: k.mat(k.KIND.flat, '#62503F', { flood: 0.2 }),
  };
  // the wall with a block under every lion, and the iron fence
  for (const [a0, a1] of q.walls) {
    wall(g, m, X(a0), X(a1));
    const inside = LIONS.filter((a) => a >= a0 - 1 && a <= a1 + 1);
    const stays = [];
    for (let i = 1; i < inside.length; i++) if (!parted(inside[i - 1], inside[i])) stays.push(X((inside[i] + inside[i - 1]) / 2));
    ironFence(g, m, X(a0) + 0.03, X(a1) - 0.03, stays);
  }
  const key = KEYS['fence-lion'], my = WALL.h + SLAB.h + key.mouth[1], mz = SLAB.z - 0.015 + key.mouthSide[2] + 0.015, mx = key.mouthSide[0];
  /** Where the chains hang: the clasp at the foot of the ring that the lion holds. */
  const clasp = (a, s) => [X(a) + s * 0.035, my - 0.19, mz + 0.075];
  for (const a of q.lions) {
    g.push().at(X(a), 0, 0);
    g.mat(m.wall).box({ w: WALL.w, d: WALL.block - 0.3, h: WALL.h - 0.07, z: (WALL.block + 0.3) / 2, open: 'b' });
    g.mat(m.slabs).box({ w: WALL.w + 0.04, d: WALL.block - WALL.back + 0.03, h: g.far ? 0.07 : 0.072, y: WALL.h - 0.07, z: (WALL.block + WALL.back) / 2 + 0.012 });
    const from = g.nv;
    g.mat(m.granite).box({ w: SLAB.w, d: SLAB.d, h: SLAB.h, y: WALL.h, z: SLAB.z, open: 'b' });
    g.push().at(0, WALL.h + SLAB.h, SLAB.z - 0.015);
    g.mat(m.lion);
    if (!drawSculpt(g, env, 'fence-lion', { far: lionFar, height: H })) g.lion({ h: H / 1.5, pose: 'sit', detail: 'low', tail: 1 });
    g.pop();
    ownLight(g, from);
    g.pop();
    if (g.near) {
      // the ring from corner to corner of the mouth, and the clasp of the two chains
      g.mat(m.chain).tube({ path: [[-0.75, 0.0, -0.02], [-1.12, -0.03, 0], [-1.12, -0.08, 0.03], [-0.8, -0.14, 0.06], [-0.3, -0.175, 0.075], [0.3, -0.175, 0.075], [0.8, -0.14, 0.06], [1.12, -0.08, 0.03], [1.12, -0.03, 0], [0.75, 0.0, -0.02]].map(([x, y, z]) => [X(a) + x * mx, my + y, mz + z]), r: 0.011, segments: 5 });
      g.box({ w: 0.062, d: 0.045, h: 0.075, x: X(a), y: my - 0.235, z: mz + 0.075 });
    }
  }
  // the chains; the outer lion's runs to a ring in the wall of the wing
  g.mat(m.chain);
  for (let i = 1; i < q.lions.length; i++) if (!parted(q.lions[i - 1], q.lions[i])) chain(g, clasp(q.lions[i - 1], 1), clasp(q.lions[i], -1), 0.7);
  const out = east ? q.lions[q.lions.length - 1] : q.lions[0], s = east ? 1 : -1;
  chain(g, clasp(out, s), [X(q.end) - s * 0.04, my - 0.19, mz + 0.03], 0.8);
  // the gate
  for (const e of [-1, 1]) {
    pier(g, m, X(q.gate) + e * PIER.x);
    // a guard stone before its inner corner
    g.push().at(X(q.gate) + e * (PIER.x - 0.4), 0, PIER.z + PIER.r + 0.36);
    const from = g.nv;
    g.mat(m.granite).lathe({ profile: g.far ? [[0.25, 0], [0.2, 0.72], [0, 0.74]] : [[0.255, 0], [0.25, 0.1], [0.215, 0.66], [0.195, 0.71], [0.15, 0.74], [0, 0.75]], sides: g.seg(18, 6) });
    ownLight(g, from);
    g.pop();
  }
  g.push().at(X(q.gate), 0, 0);
  leaves(g, m);
  g.pop();
  for (const s of [-1, 1]) {
    g.push().at(X(q.low.at[s < 0 ? 0 : 1]) - s * 0.03, 0, IRON.z).rotY(s < 0 ? q.low.open : 180 - q.low.open);
    lowLeaf(g, m, (q.low.at[1] - q.low.at[0]) / 2 - 0.045);
    g.pop();
  }
  return g;
}

/** One leaf of an iron gate in the fence, hung at the origin and running along +x: a sheet as high as the wall, bars above it. */
function lowLeaf(g, m, w) {
  g.mat(m.rust).box({ w: w - 0.03, d: 0.012, h: WALL.h - 0.02, x: w / 2, y: 0.05 });
  g.mat(m.iron);
  for (const y of g.far ? [IRON.rail] : [0.04, WALL.h, IRON.rail]) g.box({ w, d: 0.03, h: 0.03, x: w / 2, y });
  if (g.far) return;
  for (const x of [0.02, w - 0.02]) {
    g.box({ w: 0.05, d: 0.05, h: IRON.top - 0.12, x, y: 0.03, open: 'b' });
    if (g.near) g.push().at(x, IRON.top - 0.1, 0).lathe({ profile: [[0.012, 0], [0.034, 0.05], [0, 0.2]], sides: 4 }).pop();
  }
  const n = Math.round(w / IRON.step);
  for (let i = 1; i < n; i += g.near ? 1 : 2) {
    const x = (w * i) / n;
    g.box({ w: 0.018, d: 0.018, h: IRON.top - WALL.h - 0.1, x, y: WALL.h, open: 'b' });
    if (g.near) g.push().at(x, IRON.top - 0.12, 0).lathe({ profile: [[0.011, 0], [0.02, 0.04], [0, 0.15]], sides: 4 }).pop();
  }
}

export function collision(c, east) {
  const q = half(east), X = (a) => a - q.a0;
  for (const [a0, a1] of q.walls) {
    c.box({ x: (X(a0) + X(a1)) / 2, z: (WALL.z + WALL.back) / 2, w: a1 - a0, d: WALL.z - WALL.back, y0: 0, y1: WALL.h });
    c.box({ x: (X(a0) + X(a1)) / 2, z: IRON.z, w: a1 - a0, d: 0.06, y0: WALL.h, y1: IRON.top });
  }
  for (const a of q.lions) {
    c.box({ x: X(a), z: (WALL.block + WALL.z) / 2, w: WALL.w, d: WALL.block - WALL.z, y0: 0, y1: WALL.h });
    c.box({ x: X(a), z: SLAB.z, w: SLAB.w, d: SLAB.d, y0: WALL.h, y1: WALL.h + SLAB.h + H });
  }
  for (const e of [-1, 1]) {
    c.box({ x: X(q.gate) + e * PIER.x, z: PIER.z, w: 2 * PIER.r + 0.16, d: 2 * PIER.r + 0.16, y0: 0, y1: PIER.cap });
    c.box({ x: X(q.gate) + e * (PIER.x - 0.4), z: PIER.z + PIER.r + 0.36, w: 0.4, d: 0.4, y0: 0, y1: 0.75 });
  }
  c.box({ x: X(q.gate), z: PIER.z, w: 2 * (PIER.x - PIER.r), d: 0.06, y0: 0, y1: 2.6 });
  const w = (q.low.at[1] - q.low.at[0]) / 2, f = (q.low.open * Math.PI) / 180;
  for (const s of [-1, 1]) {
    const x = X(q.low.at[s < 0 ? 0 : 1]), a = [x, IRON.z], b = [x - s * Math.cos(f) * w, IRON.z - Math.sin(f) * w];
    c.wall(a, b, 0, IRON.top);
    c.wall(b, a, 0, IRON.top);
  }
}
