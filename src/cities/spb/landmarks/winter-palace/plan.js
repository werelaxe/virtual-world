/**
 * The Winter Palace in numbers: levels, the rhythm of windows and columns on each front, the gables over the cornice, the posts of the balustrade that carry
 * figures. Shared by the palace (`winter-palace.js`), its gables (`gables.js`) and the list of the figures (`roof.js`).
 *
 * The rhythm is read off photographs taken straight at the fronts (Wikimedia Commons, categories of the Palace Square, Dvortsovy Passage and Palace Embankment
 * facades): windows stand in threes without a column between them beside the corners, singly between columns in the middle of a block, and the columns are
 * coupled beside the gates and under the triangular gables.
 */
export const H = { plinth: 1.2, g1: 7.6, e1: 9.2, band: 15.8, top: 19.6, cor: 22.3, bal: 23.5 };
export const BAY = 4.25;
/** The gates: three arches 4.8 m wide, 7 m to the crown, in bays of 7.2 m on the axis of the square front. */
export const GATE = { bay: 7.2, w: 4.8, h: 7.0 };
/** Half the distance of two coupled columns, and what they take from the bays beside them. */
const PAIR = 0.58, PAIR_GAP = 0.8;

/**
 * The gables, `w` wide and `h` high over their foot, which stands `up` over the cornice. `seat`: how far from the middle, how high over the foot and how far
 * before the wall the figures on the slopes sit.
 *   arch   the wide low arch over the pavilions: two women, a gilded cartouche hanging down before the cornice
 *   small  the cornice itself rises in an arch over one window: a cartouche, a trophy of arms on either side
 *   three  a triangle over one bay between coupled columns: a cartouche, two figures
 *   neva   the wide triangle in the middle of the river front, filled with gilded arms
 *   clock  the triangle over the gates, on a low attic: the clock, two figures, the imperial crown on top
 */
export const GABLES = {
  arch: { w: 8.8, h: 2.7, up: 0, z: 1.8, seat: [2.45, 1.98, 0.85] },
  small: { w: 5.0, h: 1.5, up: 0, z: 1.8, seat: [2.55, 0.12, 0.7] },
  three: { w: 7.8, h: 2.9, up: 0, z: 1.8, seat: [1.95, 1.5, 0.85] },
  neva: { w: 13.2, h: 3.7, up: 0, z: 1.8, seat: [3.7, 1.7, 0.85] },
  clock: { w: 10.4, h: 3.0, up: 1.35, z: 1.5, seat: [2.8, 1.44, 0.75] },
};
const KIND = { A: 'arch', S: 'small', T: 'three', N: 'neva', K: 'clock' };

/**
 * The fronts that have a rhythm of their own, by the middle of the run. `C` a cluster of columns at the corner, `w` a window, `|` a column, `||` two, `G` a gate
 * (a window over it), `d` a door of the Jordan entrance, `A S T N K` a window under a gable.
 */
const FRONTS = [
  [[-103, 80], 'C w w w w'], [[-75.6, 84.8], 'C w w w | w | A | w | w w w C'], [[-49.4, 80], 'w w w'], [[-4.5, 87.9], 'C w | S | w | w w w || G || K || G || w w w | w | S | w C'], [[39.7, 79.5], 'w w w'],
  [[65.4, 83.5], 'C w w w | w | A | w | w w w C'], [[95.3, 79.4], 'w w w w C'],
  [[75.6, -90.8], 'C w w | w | w | w || T || w | w | w | w w C'], [[-5.8, -84.7], 'w w | w w | w w | w w | w w | w | N | w | w w | w w | w w | w w | w w'], [[-85, -91.1], 'C w | w | w | w || T || w | w | w | w C'],
  [[-112, -71.5], 'C w w | w | A | w | w w C'], [[-110.4, 64.1], 'C w w | w | A | w | w w C'],
];
/** The porches of one storey before the fronts: the middle of their own front. They are steps of the outline in the map; the upper floors run on behind them. */
const PORCHES = [[-75.75, 91.4], [65.9, 90.05], [-5.8, -89.6]];
const near = (p, q, d) => Math.hypot(p[0] - q[0], p[1] - q[1]) < d;

/** The outline without the porches, and each porch as its four points (left foot, two corners, right foot). */
export function splitPorches(ring) {
  const n = ring.length, out = new Set(), porches = [];
  for (let i = 0; i < n; i++) {
    const b = ring[(i + 1) % n], c = ring[(i + 2) % n], m = [(b[0] + c[0]) / 2, (b[1] + c[1]) / 2];
    if (!PORCHES.some((p) => near(p, m, 2.5))) continue;
    porches.push([ring[i], b, c, ring[(i + 3) % n]]);
    for (let j = 0; j < 4; j++) out.add((i + j) % n);
  }
  return { ring: ring.filter((_, i) => !out.has(i)), porches };
}

/**
 * Bays and column positions of one straight run of the ring.
 * Returns `{ bays: [{ x, w, kind, gable }], cols: [{ x, kind }] }` in metres from the run's left end; `kind` of a column:
 * `'full'` (three-quarter column), `'flat'` (pilaster).
 */
export function layout(e, court, special) {
  const len = e.len, mid = [(e.a[0] + e.b[0]) / 2, (e.a[1] + e.b[1]) / 2], known = !court && !special?.porch && FRONTS.find(([p]) => near(p, mid, 3) && len > 9);
  if (known) return byPattern(known[1], len);
  if (e.cls === 'return') {
    const cols = [];
    if (!court && len >= 2.4 && (e.convexA || e.convexB)) cols.push({ x: len / 2, kind: 'full' });
    return { bays: [], cols };
  }
  const front = e.cls === 'front', mA = e.convexA ? (front ? 2.1 : 1.7) : 1.0, mB = e.convexB ? (front ? 2.1 : 1.7) : 1.0, bays = [];
  if (special === 'gate') {
    const m = len / 2, gw = 3 * GATE.bay, side = m - gw / 2 - mA, ns = Math.max(1, Math.round(side / BAY)), bw = side / ns;
    for (let i = 0; i < ns; i++) bays.push({ x: mA + (i + 0.5) * bw, w: bw, kind: 'win' });
    for (let i = -1; i <= 1; i++) bays.push({ x: m + i * GATE.bay, w: GATE.bay, kind: 'gate' });
    for (let i = 0; i < ns; i++) bays.push({ x: m + gw / 2 + (i + 0.5) * bw, w: bw, kind: 'win' });
  } else {
    const run = len - mA - mB, nb = Math.max(1, Math.round(run / BAY)), bw = run / nb;
    for (let i = 0; i < nb; i++) bays.push({ x: mA + (i + 0.5) * bw, w: bw, kind: 'win' });
    // the arch in the middle of the long sides of the Great Courtyard
    if (court === 'great' && len > 40) bays[nb >> 1].gable = 'arch';
  }
  const bounds = [bays[0].x - bays[0].w / 2, ...bays.map((b) => b.x + b.w / 2)], cols = [], flat = court && !front ? 'flat' : 'full';
  bounds.forEach((x, j) => {
    const end = j === 0 || j === bounds.length - 1;
    if (front || special) cols.push({ x, kind: flat });
    else if (j % 2 === 1 && !end) cols.push({ x, kind: flat });
    else if (end && ((j === 0 && e.convexA) || (j > 0 && e.convexB))) cols.push({ x, kind: flat });
  });
  // clusters at the convex corners of projecting blocks
  if (!court || front) {
    if (e.convexA && (front || e.cls === 'step')) cols.unshift({ x: 0.62, kind: 'full', corner: true });
    if (e.convexB && (front || e.cls === 'step')) cols.push({ x: len - 0.62, kind: 'full', corner: true });
  }
  return { bays, cols };
}

function byPattern(pattern, len) {
  const t = pattern.split(' '), corner = t.map((s) => s === 'C'), inner = t.filter((s) => s !== 'C'), isGate = (s) => s === 'G' || s === 'K';
  const gap = (i) => (inner[i] === '||' && !(isGate(inner[i - 1]) && isGate(inner[i + 1])) ? PAIR_GAP : 0);
  const mA = corner[0] ? 2.1 : 1.0, mB = corner[t.length - 1] ? 2.1 : 1.0, bay = (s) => /^\w$/.test(s);
  const fixed = inner.reduce((q, s, i) => q + gap(i) + (isGate(s) ? GATE.bay : 0), 0), n = inner.filter((s) => bay(s) && !isGate(s)).length, w = (len - mA - mB - fixed) / n;
  const bays = [], cols = [], full = (x) => cols.push({ x, kind: 'full' });
  if (corner[0]) { full(0.62); full(mA); }
  let x = mA;
  inner.forEach((s, i) => {
    if (s === '|') full(x);
    else if (s === '||') { x += gap(i) / 2; full(x - PAIR); full(x + PAIR); x += gap(i) / 2; } else {
      const bw = isGate(s) ? GATE.bay : w;
      bays.push({ x: x + bw / 2, w: bw, kind: isGate(s) ? 'gate' : 'win', gable: KIND[s] });
      x += bw;
    }
  });
  if (corner[t.length - 1]) { full(len - mB); full(len - 0.62); }
  return { bays, cols };
}

/** Columns that stand close share one block of entablature and one post: `[{ a, b, x, w }]`, `a` and `b` the axes of the first and the last. */
export function groups(L) {
  const out = [];
  for (const { x } of L.cols.filter((c) => c.kind === 'full')) {
    const last = out[out.length - 1];
    if (last && x - last.b < 1.7) last.b = x; else out.push({ a: x, b: x });
  }
  for (const p of out) { p.x = (p.a + p.b) / 2; p.w = p.b - p.a + 1.12; }
  return out;
}
/** The gables of a run: `[{ kind, x, ...GABLES[kind] }]`. */
export const gablesOf = (L) => L.bays.filter((b) => b.gable).map((b) => ({ kind: b.gable, x: b.x, ...GABLES[b.gable] }));
/** The posts that carry something: those a gable does not stand on. */
export const postsOf = (L) => { const G = gablesOf(L); return groups(L).filter((p) => !G.some((q) => Math.abs(q.x - p.x) < (q.w + p.w) / 2 - 0.1)); };
