/**
 * The Tolstoy House (F. Lidval with D. Smirnov, 1910–1912), Rubinshteina 15–17 / Fontanka 54: a street of three courtyards that
 * runs through the block from the Fontanka to Rubinshteina Street, entered and joined by four archways of layered limestone with
 * obelisks. Dossier: docs/style/landmarks.md §4.3.
 *
 * The plan is the OSM outline (`-1588827`) with its three courtyards and three light wells [M]. Heights and axes were read off
 * PastVu 2157597 (1979, parallel to the wall of the courtyard: 45 pixels to the metre), a photograph of the Fontanka front of
 * the 2000s solved as a projective line against the mapped 47.1 m, and Tolst3.JPG of Wikimedia Commons (2008) [P]; the details
 * from the plates of 1912 (PastVu 139830, 685504, 126351) and the postcard 685492 of Rubinshteina Street [P]. The mapped eave
 * of 24.5 m is that of the courtyards; the street fronts end at 20.7 m under a mansard. Good to about 0.4 m. The order of bays,
 * loggias and doors along the sides of the courtyards is composed after the photographs, not measured [E].
 *
 * Local frame: +z = out of the Fontanka front (azimuth 309.9), +x = to the right of it; Rubinshteina Street is at z = −100.
 */
import { straightSkeleton } from '../../../world/geom/skeleton.js';
import { front, Y } from './tolstoy-house/front.js';
import { lionCartouche, wave } from './tolstoy-house/parts.js';
import { ARCH, CROWN, gates, lanterns, openings, SIDE, track, tunnel } from './tolstoy-house/passage.js';

const OSM_ID = -1588827;

/** Ends of the walls that an archway cuts, left to right seen from outside, and the axis of the arch from the left end. */
export const WALLS = {
  fontanka: { a: [-14.91, 109.96], b: [32.19, 109.96], s: 17.4 },
  court1n: { a: [10.71, 94.1], b: [-5.84, 93.56], s: 8.28 },
  court1s: { a: [-4.44, 55.54], b: [12.1, 56.07], s: 8.27 },
  court2n: { a: [12.23, 40.85], b: [-5.01, 40.7], s: 8.62 },
  court2s: { a: [-13.03, -16.33], b: [3.44, -21.62], s: 8.65 },
  court3n: { a: [-0.13, -36.44], b: [-16.85, -31.5], s: 8.7 },
  court3s: { a: [-30.61, -83.08], b: [-15.19, -89.62], s: 8.37 },
  rubinstein: { a: [-8.87, -110.33], b: [-50.39, -92.22], s: 21.8 },
};
const len = (p, q) => Math.hypot(q[0] - p[0], q[1] - p[1]);
const lerp = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
const along = (w) => { const l = len(w.a, w.b); return [(w.b[0] - w.a[0]) / l, (w.b[1] - w.a[1]) / l]; };
const way = (p, q) => {
  const A = WALLS[p], B = WALLS[q];
  return { A: lerp(A.a, A.b, A.s / len(A.a, A.b)), ua: along(A), B: lerp(B.a, B.b, B.s / len(B.a, B.b)), ub: along(B) };
};
/** The four passages, from the street or the northern courtyard on. */
export const WAYS = [way('fontanka', 'court1n'), way('court1s', 'court2n'), way('court2s', 'court3n'), way('rubinstein', 'court3s')];

/** The small gateway from the southern courtyard through a light well to the yards of Shcherbakov Lane: [left, right] of every mouth. */
const LANE = { w: 2.3, h: 3.4 };
const mouth = (p, q, s) => [lerp(p, q, s / len(p, q)), lerp(p, q, (s + LANE.w) / len(p, q))];
export const LANES = [
  [mouth([-14.77, -87.99], [-0.13, -36.44], 0.3), mouth([-11.09, -86.85], [-12.86, -91.65], 0.9)],
  [mouth([-3.54, -95.1], [-1.76, -90.3], 1.4), mouth([-0.13, -93.64], [-1.34, -97.28], 0.6)],
];

/** Walls of the outline that touch a neighbour (index of the edge). */
const PARTY = new Set([0, 14, 34, 35, 36]);

export const meta = {
  id: 'tolstoy-house',
  name: 'Толстовский дом',
  replaces: [OSM_ID],
  at: { e: 1460, n: -1080 },
  facing: 309.9,
  ground: 'curb',
  radius: 126,
  height: 29.5,
  midTo: 900,
  flood: { color: '#FFE2B8', strength: 0.22 },
  lamps: [
    ...WAYS.flatMap((p) => {
      const at = track(p), one = (s, t, y, I, R) => { const q = at(s, t); return { x: q[0], y, z: q[1], I, R }; };
      return [one(0, 0.5, 7.5, 110, 24), one(0, 0.06, 6, 55, 17), one(0, 0.94, 6, 55, 17)];
    }),
    ...[[-3.4, 78], [9.6, 72], [-28, 20], [-20, 8], [6.4, 8], [-9, -56], [-21.5, -64]].map(([x, z]) => ({ x, y: 4, z, I: 80, R: 23 })),
  ],
  glass: { use: 'room', look: [20, 65, 18, 20] },
  studio: { detail: [2.5, 7, 110, 4, 6, 24] },
};

function materials(k) {
  const K = k.KIND, P = k.PATTERN;
  return {
    wall: k.mat(K.porous, '#958B7B'),
    brick: k.mat(K.brick, '#A96853', { pattern: P.brick, param: 38 }),
    slab: k.mat(K.porous, '#B6AC98', { pattern: P.ashlar, param: 17 }),
    stone: k.mat(K.porous, '#B0A48F', { pattern: P.ashlar, param: 46 }),
    trim: k.mat(K.plaster, '#C9B996'),
    strip: k.mat(K.plaster, '#A89B82'),
    bay: k.mat(K.plaster, '#CBAE74'),
    vault: k.mat(K.plaster, '#8F8371'),
    frame: k.mat(K.wood, '#5B4636'),
    wood: k.mat(K.wood, '#4A3022'),
    metal: k.mat(K.flat, '#2C2F31'),
    pipe: k.mat(K.flat, '#A9A69C'),
    iron: k.mat(K.iron, '#1F2122'),
    shade: k.mat(K.flat, '#2B2723', { flood: 0 }),
    ink: k.M.flat('#4A3F30'),
    gold: k.M.flat('#E2C27A'),
    yard: k.mat(K.plaster, '#B7A585', { flood: 0 }),
    party: k.mat(K.plaster, '#A9977C', { flood: 0 }),
    roof: k.mat(K.roof, '#7C8588', { pattern: P.seams, param: 60, flood: 0 }),
    glass: k.M.glass,
    lamp: k.M.lamp,
  };
}

/** Frame of a wall: x = metres from its left end `a`, z = out; `fn(length)`. */
function onWall(g, a, b, fn) {
  g.push().at(a[0], 0, a[1]).rotY((Math.atan2(-(b[1] - a[1]), b[0] - a[0]) * 180) / Math.PI);
  fn(len(a, b));
  g.pop();
}

/** Axes of a side of a courtyard: `kinds`, one letter per axis: w window, d door, p hood, b bay, l loggia. */
const KIND = { w: 'w', d: 'door', p: 'ped', b: 'bay', l: 'loggia' };
const axes = (L, kinds) => [...kinds].map((c, i) => ({ s: ((i + 0.5) * L) / kinds.length, k: KIND[c] }));
const over = (s) => [-6.65, -3.3, 0, 3.3, 6.65].map((d) => ({ s: s + d, k: d ? 'w' : 'wide' }));

/** Fontanka front: thirteen axes, metres from the left end [P]. */
export const FONTANKA = [2.77, 6.31, 9.3, 13.0, 17.4, 22.3, 25.75, 28.85, 32.05, 35.27, 38.46, 41.6, 44.7];
/** Rubinshteina front between the risalits [P, less certain: from a slanting postcard]. */
export const RUBINSTEIN = [2.6, 7.3, 11.6, 18.5, 21.8, 25.1, 30.9, 34.9, 38.9, 42.9];

/** The three outlines without the smallest jogs. */
export function plan(env) {
  const o = env.outline(OSM_ID);
  return { ring: o.ring.map((p) => [p[0], p[1]]), holes: o.holes.map((h) => h.map((p) => [p[0], p[1]])) };
}

/** Where the line of the Rubinshteina front between the risalits meets the two party walls. */
function setback(ring) {
  const { a, b } = WALLS.rubinstein, d = along({ a, b });
  const meet = (p, q) => {
    const e = [q[0] - p[0], q[1] - p[1]], det = d[0] * e[1] - d[1] * e[0], t = ((p[0] - a[0]) * e[1] - (p[1] - a[1]) * e[0]) / det;
    return [a[0] + d[0] * t, a[1] + d[1] * t];
  };
  return [meet(ring[14], ring[15]), meet(ring[20], ring[21])];
}

/** All decorated fronts: `[a, b, options]`. */
function fronts(ring, holes, parts) {
  const W = WALLS, R = RUBINSTEIN, F = FONTANKA, out = [], c = parts;
  const col = (s, k = 'w') => ({ s, k });
  out.push([W.fontanka.a, W.fontanka.b, { type: 'street', portal: W.fontanka.s, date: '1912', cols: F.map((s, i) => col(s, i === 0 || i === 7 ? 'door' : i === 4 ? 'wide' : 'w')), pipes: [0.35, 10.15, 24.62, 39.95, 46.75], vases: [[7.7, 9.95], [27.3, 9.95], [36.85, 9.95]].map(([s, y]) => ({ s, y })), ...c }]);
  out.push([W.rubinstein.a, W.rubinstein.b, {
    type: 'street', portal: W.rubinstein.s, date: '1911', cols: R.map((s, i) => col(s, i === 0 ? 'door' : i === 7 ? 'door' : i === 4 ? 'wide' : 'w')), pipes: [0.4, 14.45, 29.12, 44.9], vases: [{ s: 9.45, y: 9.95 }, { s: 32.9, y: 9.95 }],
    shops: [{ x0: 5.9, x1: 13.4, sign: 'КАФЕ' }, { x0: 29.55, x1: 32.35, sign: 'ЦВЕТЫ' }, { x0: 37.6, x1: 44.2, sign: 'РЕСТОРАН' }], lamps: false, mansard: false, ...c,
  }]);
  // the risalits of Rubinshteina Street
  out.push([ring[15], ring[16], { type: 'street', cols: [col(2.65), col(5.25), col(8.9)], strips: [0.5, 7.0, 10.7], shops: [{ x0: 1.0, x1: 6.4, sign: 'КНИГИ' }, { x0: 7.5, x1: 10.3, sign: 'КОФЕ' }], mansard: false, ...c }]);
  out.push([ring[16], ring[17], { type: 'street', cols: [], strips: [0.5], mansard: false, ...c }]);
  out.push([ring[18], ring[19], { type: 'street', cols: [col(1.45)], strips: [2.75], top: 16.6, mansard: false, ...c }]);
  out.push([ring[19], ring[20], { type: 'street', cols: [col(1.9)], strips: [0.45, 3.35], top: 16.6, mansard: false, ...c }]);
  // the walls of the courtyards with the archways
  for (const [w, gallery] of [['court1n'], ['court1s'], ['court2n'], ['court2s'], ['court3n', true], ['court3s']]) {
    const q = W[w], L = len(q.a, q.b);
    out.push([q.a, q.b, { type: 'court', portal: q.s, date: '1912', gallery, cols: over(q.s), pipes: [0.62, L - 0.62], vases: gallery ? [] : [-1, 1].map((s) => ({ s: q.s + s * 4.95, y: 13.75 })), ...c }]);
  }
  // their sides
  const side = (a, b, kinds, pipes = []) => out.push([a, b, { type: 'court', cols: axes(len(a, b), kinds), pipes, ...c }]);
  const [, h2, h3, h4] = holes;
  side(h2[1], h2[2], 'wbwdwlwpwbww', [6.35, 19.1, 31.75]);
  side(h2[3], h2[0], 'wwbwpwlwdwbw', [6.35, 19.1, 31.75]);
  const k3 = { 1: 'www', 3: 'w', 4: 'w', 5: 'wbwlwdwpbw', 6: '', 7: 'www', 8: '', 9: 'wbwdwlwpbw', 10: 'w', 11: 'wdwpw', 14: 'wpww', 16: 'w', 17: 'w', 18: 'wbwdlw', 19: 'w', 20: 'w', 22: 'wpdw' };
  for (let i = 1; i < h3.length; i++) if (i !== 12 && i !== 13) side(h3[i], h3[(i + 1) % h3.length], k3[i] || '', i === 5 || i === 9 ? [6.7, 23.4] : []);
  side(h4[2], h4[3], 'wbwpwdlwwlwdwpbw', [6.7, 26.7, 46.6]);
  side(LANES[0][0][1], h4[0], 'wbwdwlwpwlwdpbww', [6.4, 25.5, 44.6]);
  side(h4[5], LANES[0][0][0], '');
  return out;
}

export function build(k, env) {
  const g = k.geo(env), m = materials(k), { ring, holes } = plan(env);
  if (g.far) return farHouse(g, m, ring, holes);
  const parts = { cartouche: g.part((p) => { p.mat(m.trim); lionCartouche(p); }), wave: g.part((p) => { p.mat(m.trim); wave(p); }) };
  for (const [a, b, o] of fronts(ring, holes, parts)) {
    g.flood(o.type === 'court' ? 0.4 : 1); // the courtyards live by their own lanterns
    onWall(g, a, b, (L) => front(g, m, L, o));
  }
  g.flood(1);
  for (const p of WAYS) {
    tunnel(g, m, p);
    lanterns(g, m, p);
  }
  gates(g, m, WAYS[0]);
  gates(g, m, WAYS[3]);
  yards(g, m, ring, holes);
  roofs(g, m, ring, holes);
  return g;
}

/** The plain walls: towards the neighbours, their yards and the light wells, and the small gateway through one of them. */
function yards(g, m, ring, holes) {
  const window = { w: 1.15, h: 1.95, sill: 1.0, bars: [2, 2], surround: false, lit: 0.32, glass: 'room' };
  const plain = (a, b, y = 0, top = Y.top) => {
    const L = len(a, b);
    g.mat(m.yard);
    if (L < 2) return g.wall({ path: [a, b], y: y || -0.5, h: top - (y || -0.5) });
    if (!y) g.wall({ path: [a, b], y: -0.5, h: 0.5 });
    const n = Math.round((top - y) / 4.05), h = (top - y) / n;
    return g.facade({ path: [a, b], y, bay: 3.6, trimMat: m.yard, storeys: Array.from({ length: n }, () => ({ h, mat: m.yard, window })) });
  };
  const [s0, n0] = setback(ring), wall = (a, b, h, y = -0.5) => { g.mat(m.party); g.wall({ path: [a, b], y, h: h - y }); };
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    if ((i >= 15 && i <= 19) || i === 37) continue;
    if (i === 14) { wall(a, s0, Y.top); wall(s0, b, Y.eave); } else if (i === 20) { wall(a, n0, 16.6); plain(n0, b); } else if (i === 11) laneWall(g, m, plain, a, b, LANES[1][1]);
    else if (PARTY.has(i)) wall(a, b, Y.top);
    else plain(a, b);
  }
  for (const h of [holes[0], holes[4], holes[5]]) {
    h.forEach((a, i) => {
      const b = h[(i + 1) % h.length], lane = h === holes[4] && (i === 1 ? LANES[0][1] : i === 3 ? LANES[1][0] : null);
      if (lane) laneWall(g, m, plain, a, b, lane);
      else plain(a, b);
    });
  }
  // over the mouth of the gateway in the courtyard, and the gateway itself
  const [[c, d]] = LANES[0];
  onWall(g, c, d, (L) => {
    g.mat(m.brick);
    g.quad([0, LANE.h, 0], [L, LANE.h, 0], [L, Y.s1, 0], [0, Y.s1, 0]);
    g.mat(m.wall);
    g.quad([0, Y.s1, 0], [L, Y.s1, 0], [L, Y.top, 0], [0, Y.top, 0]);
  });
  for (const [[p, q], [r, s]] of LANES) {
    const P = (v, y) => [v[0], y, v[1]], h = LANE.h;
    g.mat(m.yard);
    g.ao(0.55);
    g.quad(P(p, -0.3), P(s, -0.3), P(s, h), P(p, h));
    g.quad(P(r, -0.3), P(q, -0.3), P(q, h), P(r, h));
    g.quad(P(p, h), P(s, h), P(r, h), P(q, h));
    g.ao(1);
  }
}

/** A plain wall with the mouth `[p, q]` of the gateway in it. */
function laneWall(g, m, plain, a, b, [p, q]) {
  g.mat(m.yard);
  g.wall({ path: [a, p], y: -0.5, h: LANE.h + 0.5 });
  g.wall({ path: [q, b], y: -0.5, h: LANE.h + 0.5 });
  plain(a, b, LANE.h);
}

/** The plan of the main roof: the outline, 1 m behind the two street fronts, across the risalits of Rubinshteina Street. */
function roofRings(ring, holes) {
  const [s0, n0] = setback(ring), d = along(WALLS.rubinstein), back = 1.0;
  const inward = [d[1] * back, -d[0] * back], shift = (p) => [p[0] + inward[0], p[1] + inward[1]];
  const outer = [...ring.slice(0, 15), shift(s0), shift(n0), ...ring.slice(21)];
  outer[0] = [ring[0][0], ring[0][1] - back];
  outer[outer.length - 1] = [ring[37][0], ring[37][1] - back];
  return [outer, ...holes];
}

function roofs(g, m, ring, holes) {
  const rings = roofRings(ring, holes), slope = 0.3;
  const sk = straightSkeleton(rings.map((r) => r.flatMap((p) => [p[0], -p[1]])));
  g.mat(m.roof);
  const y = (t) => Y.top + 0.06 + t * slope;
  if (sk) {
    for (const f of sk.faces) if (f) g.face(f.map((n) => [sk.x[n], y(sk.t[n]), -sk.y[n]]), { concave: true });
    if (!g.far) {
      // chimneys on the ridges: brick stacks with a row of slots under the slab
      const nodes = sk.t.map((t, n) => ({ t, x: sk.x[n], z: -sk.y[n] })).filter((n) => n.t > 4.5).sort((a, b) => b.t - a.t || a.x - b.x), done = [];
      for (const n of nodes) {
        if (done.length >= 22 || done.some((q) => Math.hypot(q.x - n.x, q.z - n.z) < 9)) continue;
        done.push(n);
        g.push().at(n.x, y(n.t) - 0.5, n.z).rotY(done.length % 2 ? 0 : 90);
        g.mat(done.length % 3 ? m.party : m.brick);
        g.box({ w: 2.7, h: 2.1, d: 0.8, open: 'b' });
        g.box({ w: 2.9, h: 0.16, d: 1.0, y: 2.1 });
        if (g.near) for (let i = -3; i <= 3; i++) g.box({ w: 0.24, h: 0.32, d: 0.7, x: i * 0.38, y: 2.26 });
        g.box({ w: 2.9, h: 0.08, d: 1.0, y: 2.56 });
        g.pop();
      }
    }
  } else g.face(rings[0].map((p) => [p[0], Y.top, p[1]]).reverse(), { concave: true, holes: rings.slice(1).map((h) => h.map((p) => [p[0], Y.top, p[1]]).reverse()) });
  // the risalits of Rubinshteina Street end in terraces under the mansard, which runs over them
  const [s0, n0] = setback(ring);
  const flat = (pts, h) => { g.mat(m.roof); g.face(pts.map((p) => [p[0], h, p[1]]).reverse(), { concave: true }); };
  flat([s0, ring[15], ring[16], ring[17]], Y.eave + 0.1);
  flat([ring[18], ring[19], ring[20], n0], 16.7);
  onWall(g, ring[18], n0, (l) => { g.mat(m.wall); g.quad([0, 16.5, 0], [l, 16.5, 0], [l, Y.eave + 0.1, 0], [0, Y.eave + 0.1, 0]); });
  onWall(g, s0, n0, (L) => {
    const off = len(s0, ring[17]);
    front.mansard(g, m, L, [{ s: 3 }, { s: 7.5 }, ...RUBINSTEIN.map((s, i) => ({ s: s + off, k: i === 4 ? 'wide' : 'w' }))]);
  });
  if (!g.near) return;
  g.mat(m.iron);
  for (const [pts, h] of [[[ring[15], ring[16], ring[17]], Y.eave + 0.1], [[ring[18], ring[19], ring[20]], 16.7]]) {
    for (let i = 0; i + 1 < pts.length; i++) {
      onWall(g, pts[i], pts[i + 1], (l) => {
        for (const yy of [0.12, 1.0]) g.tube({ path: [[0, h + yy, -0.1], [l, h + yy, -0.1]], r: 0.024, segments: 4 });
        for (let j = 0, n = Math.round(l / 0.2); j <= n; j++) g.box({ w: 0.02, h: 0.92, d: 0.02, x: (l * j) / n, y: h + 0.1, z: -0.1, open: 'tb' });
      });
    }
  }
}

/** From far off: brick below, grey plaster above, windows as a pattern, dark archways, the roof. */
function farHouse(g, m, ring, holes) {
  const wall = (a, b, top, plain, hidden) => {
    if (len(a, b) < 0.8) return;
    const window = plain ? undefined : { w: 1.3, h: 2.1, sill: 1.0 }, n = Math.round((top - 8.2) / 4.05), mat = plain ? m.party : hidden ? m.yard : m.wall, low = hidden ? m.yard : m.brick;
    if (plain || len(a, b) < 3) { g.mat(mat); g.wall({ path: [a, b], y: -0.5, h: top + 0.5 }); } else g.facade({ path: [a, b], y: 0, bay: 3.3, storeys: [{ h: 4.1, mat: low, window }, { h: 4.1, mat: low, window }, ...Array.from({ length: n }, () => ({ h: (top - 8.2) / n, mat, window }))] });
  };
  const [s0, n0] = setback(ring);
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length];
    if (i === 14) { wall(a, s0, Y.top, true); wall(s0, b, Y.eave, true); } else wall(a, b, i === 18 || i === 19 ? 16.6 : i === 20 ? 20 : (i >= 15 && i <= 17) || i === 37 ? Y.eave : Y.top, PARTY.has(i), i < 15 || (i > 19 && i !== 37));
  });
  for (const h of holes) h.forEach((a, i) => wall(a, h[(i + 1) % h.length], Y.top, false, h === holes[0] || h === holes[4] || h === holes[5]));
  for (const w of Object.values(WALLS)) {
    onWall(g, w.a, w.b, () => {
      g.mat(m.slab);
      g.box({ w: 2 * ARCH.half, h: 9.6, d: 0.5, x: w.s, y: 0, z: 0.1, open: 'kb' });
      g.mat(m.shade);
      const n = 6, arc = Array.from({ length: n + 1 }, (_, i) => [w.s + ARCH.a * Math.cos((Math.PI * i) / n), ARCH.spring + ARCH.a * Math.sin((Math.PI * i) / n), 0.4]);
      g.face([[w.s - ARCH.a, 0, 0.4], [w.s + ARCH.a, 0, 0.4], ...arc]);
      for (const s of [-1, 1]) g.quad(...[[-1, 0], [1, 0], [1, 6.6], [-1, 6.6]].map(([e, y]) => [w.s + s * SIDE + e * ARCH.b, y, 0.4]));
    });
  }
  onWall(g, WALLS.fontanka.a, WALLS.fontanka.b, (L) => { g.mat(m.roof); g.quad([0, Y.eave, 0.3], [L, Y.eave, 0.3], [L, Y.top, -1], [0, Y.top, -1]); });
  roofs(g, m, ring, holes);
  return g;
}

/** The walls with the archways and the gateway open, piers one can walk round, the roof to stand on. */
export function collision(c, env) {
  const { ring, holes } = plan(env), cut = Object.values(WALLS), y0 = -1;
  const same = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.6;
  const straight = (a, b, top = Y.top) => c.wall(a, b, y0, top);
  const lane = (a, b) => LANES.flat().find((q) => Math.abs(len(a, q[0]) + len(q[1], b) + LANE.w - len(a, b)) < 0.1);
  const edge = (a, b, top) => {
    const l = lane(a, b);
    if (!l) return straight(a, b, top);
    straight(a, l[0], top);
    straight(l[1], b, top);
    return c.wall(l[0], l[1], LANE.h, top);
  };
  const [s0] = setback(ring);
  ring.forEach((a, i) => {
    if (i !== 17 && i !== 37) edge(a, ring[(i + 1) % ring.length], i === 18 || i === 19 ? 16.6 : i === 15 || i === 16 ? Y.eave : Y.top);
  });
  // the walls with archways follow below; two of them bend a little in the map: two edges for one wall
  for (const h of holes) {
    const at = (i) => h[(i + h.length) % h.length];
    h.forEach((a, i) => {
      const b = at(i + 1), arch = cut.some((w) => (same(a, w.a) && (same(b, w.b) || same(at(i + 2), w.b))) || (same(b, w.b) && same(at(i - 1), w.a)));
      if (!arch) edge(a, b);
    });
  }
  for (const w of cut) {
    const L = len(w.a, w.b), at = (s) => lerp(w.a, w.b, s / L), e = ARCH.half - ARCH.pier;
    straight(w.a, at(w.s - e));
    straight(at(w.s + e), w.b);
    c.wall(at(w.s - e), at(w.s + e), CROWN, Y.top);
  }
  for (const p of WAYS) {
    const at = track(p), D = len(p.A, p.B), op = openings(p), e = ARCH.half - ARCH.pier, w = ARCH.pier;
    c.wall(at(-e, 0), at(-e, 1), y0, 7.1);
    c.wall(at(e, 1), at(e, 0), y0, 7.1);
    const ends = [[-0.4 / D, op[0][0]], ...op.slice(1).map((h, i) => [op[i][1], h[0]]), [op.at(-1)[1], 1 + 0.4 / D]];
    for (const [t0, t1] of ends) {
      for (const s of [-1, 1]) {
        const q = at(s * (ARCH.a + w / 2), (t0 + t1) / 2), dir = [p.B[0] - p.A[0], p.B[1] - p.A[1]];
        c.box({ x: q[0], z: q[1], w: (t1 - t0) * D, d: w, deg: (Math.atan2(-dir[1], dir[0]) * 180) / Math.PI, y0, y1: 8, top: false });
      }
    }
  }
  for (const [[p, q], [r, s]] of LANES) {
    c.wall(p, s, y0, LANE.h);
    c.wall(r, q, y0, LANE.h);
  }
  const rings = roofRings(ring, holes);
  c.floor(rings[0], Y.top + 0.6, rings.slice(1));
  c.floor([s0, ring[15], ring[16], ring[17]], Y.eave + 0.1);
}
