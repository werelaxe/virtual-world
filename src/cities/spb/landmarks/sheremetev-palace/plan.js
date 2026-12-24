/**
 * Fountain House: the mapped outline, the heights and the axes that every other file of the model takes from here.
 *
 * Local frame: the origin is the middle of the front of the main house on the ground of the court, +z = to the Fontanka,
 * +x = south. Axes, storeys, attic, roof, fence and gate were measured on a sharp photograph taken straight across the river
 * (PastVu 599243, 1996: the 48.8 m of the front are 5600 pixels wide), the ground storey and the plinth on one taken in the
 * court (460191); the wings were put in place with two views from the side (1015285, 2126362). About 0.2 m either way in the
 * width, 0.4 m in the height of the eaves [P].
 */

/** The outline of the map, left to right seen from outside (local metres). */
export const RING = [
  [-48.8, 31.46], [-48.36, 1.85], [-48.21, -20.29], [-44.6, -20.35], [-44.69, -13.42], [-24.33, -13.38], [-24.42, 0], [24.42, 0],
  [24.57, -13.53], [48.96, -13.35], [50.9, -14.86], [53.11, -15.1], [53.17, 10.4], [45.73, 12.56], [48.74, 23.25], [61.55, 19.75],
  [63.3, 18.56], [64.44, 16.76], [64.75, 14.65], [64.19, 12.58], [62.83, 10.91], [60.92, 9.93], [59, 9.57], [58.9, 4.34],
  [60.06, -14.84], [61.01, -53.81], [63.64, -101.58], [54.61, -102.02], [54.1, -93.37], [51.04, -36.41], [46.98, -36.36], [46.89, -33.36],
  [24.28, -33.1], [24.29, -19.49], [-23.6, -18.84], [-24, -34.07], [-49.02, -33.52], [-49.03, -41.85], [-53.91, -41.7], [-53.88, -34.23],
  [-71.04, -34.06], [-83.03, -34.13], [-82.63, -13.73], [-78.86, -13.8], [-78.49, -3.93], [-67.63, -3.88], [-67.81, -13.67], [-64.19, -13.71],
  [-64.06, -0.51], [-55.65, -0.76], [-55.46, 7.81], [-65, 7.75], [-64.76, 31.41],
];

/** Heights of the two-storey palace. */
export const Y = {
  plinth: 0.84, sill1: 1.06, head1: 3.26, string: 4.2, belt: 4.86, foot: 5.32, sill2: 6.3, head2: 8.72, ear: 9.46, cap: 10.42,
  frieze: 10.66, bed: 11.26, eave: 11.85, ridge: 16.3, attic0: 12.1, attic: 14.42, atticTop: 14.92, arch: 16.95,
};
export const PITCH = 2.5;
const span = (n, step, x0) => Array.from({ length: n }, (_, i) => x0 + i * step);

/**
 * The fronts of the palace: `a`, `b` the run on the plan (left to right from outside), everything else metres along it.
 * - `out`: parts standing before the wall `[x0, x1]` with a strip of rusticated quoins at both ends;
 * - `up`: windows of the main floor `[x, kind]`: `A` arched hood over a sill with a garland, `B` a hood with ears and a hanging
 *   frame, `C` a gable, `D` the plain one of the garden side; `W` the wide window of the southern wing;
 * - `pil`: pilasters; `gable`, `arc`: the middles of the triangular and the round pediments `[x, half width]`.
 */
const H = 24.42; // half the front
export const FRONTS = [
  {
    id: 'north', a: [-44.69, -13.42], b: [-24.33, -13.38], out: [[0, 10.4]],
    up: [[1.95, 'C'], [5.05, 'C'], [8.15, 'C'], [12.05, 'B'], [15.05, 'B'], [18.05, 'B']], pil: [3.5, 6.6], arcs: [[5.2, 2.75]],
  },
  { id: 'northSide', a: [-24.33, -13.38], b: [-24.42, 0], out: [], up: span(4, 2.95, 2.25).map((x) => [x, 'A']), pil: span(5, 2.95, 0.8) },
  {
    id: 'main', a: [-H, 0], b: [H, 0], out: [[0, 8.57], [H - 6.72, H + 6.72], [2 * H - 8.57, 2 * H]],
    up: span(19, PITCH, H - 9 * PITCH).map((x, i) => [x, i < 3 || i > 15 ? 'A' : i > 6 && i < 12 ? 'C' : 'B']),
    pil: [...span(4, PITCH, H - 9.5 * PITCH), ...span(6, PITCH, H - 2.5 * PITCH), ...span(4, PITCH, H + 6.5 * PITCH)],
    gables: [[H - 8 * PITCH, 4.1], [H + 8 * PITCH, 4.1]], door: [H - 3.75, H + 3.75],
  },
  { id: 'southSide', a: [24.42, 0], b: [24.57, -13.53], out: [], up: span(4, 2.95, 2.35).map((x) => [x, 'A']), pil: span(5, 2.95, 0.9) },
  {
    id: 'south', a: [24.57, -13.53], b: [48.96, -13.35], out: [[9.65, 20.4]],
    up: [[1.95, 'B'], [4.95, 'B'], [7.95, 'B'], [11.75, 'C'], [15.02, 'W'], [18.3, 'C'], [22.5, 'B']], pil: [13.15, 16.9], arcs: [[15.02, 2.75]],
  },
];
/** The fronts to the garden, plainer. */
export const GARDEN = [
  { id: 'gSouth', a: [48.4, -33.38], b: [24.28, -33.1], up: span(7, 3.2, 2.5).map((x) => [x, 'D']), out: [], pil: [] },
  { id: 'gSouthSide', a: [24.28, -33.1], b: [24.29, -19.49], up: span(4, 3.1, 2.1).map((x) => [x, 'D']), out: [], pil: [] },
  { id: 'gMain', a: [24.29, -19.49], b: [-23.6, -18.84], up: span(19, 2.46, 1.8).map((x) => [x, 'D']), out: [[16.6, 31.4]], pil: [] },
  { id: 'gNorthSide', a: [-23.6, -18.84], b: [-24, -34.07], up: span(4, 3.4, 2.5).map((x) => [x, 'D']), out: [], pil: [] },
  { id: 'gNorth', a: [-24, -34.07], b: [-44.6, -33.62], up: span(6, 3.2, 2.3).map((x) => [x, 'D']), out: [], pil: [] },
];
export const len = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
/** How far the wall stands out at `x` of a front. */
export const STEP = 0.18;
export const outAt = (F, x) => (F.out.some(([p, q]) => x > p && x < q) ? STEP : 0);
/** `[x0, x1, out]`: the runs of one projection. */
export function runs(F) {
  const L = len(F.a, F.b), cuts = [...new Set([0, L, ...F.out.flat()].map((x) => Math.min(L, Math.max(0, x))))].sort((p, q) => p - q);
  const all = [];
  for (let i = 0; i + 1 < cuts.length; i++) if (cuts[i + 1] - cuts[i] > 0.01) all.push([cuts[i], cuts[i + 1], outAt(F, (cuts[i] + cuts[i + 1]) / 2)]);
  return all;
}
/** The plan path of a list of fronts that follow each other; `forward(F)` gives more steps `[x0, x1, out]`. */
export function pathOf(list, forward) {
  const path = [];
  for (const F of list) {
    const L = len(F.a, F.b), tx = (F.b[0] - F.a[0]) / L, tz = (F.b[1] - F.a[1]) / L;
    const more = forward ? forward(F) : [];
    const cuts = [...new Set([0, L, ...F.out.flat(), ...more.flatMap((s) => [s[0], s[1]])].map((x) => Math.min(L, Math.max(0, x))))].sort((p, q) => p - q);
    for (let i = 0; i + 1 < cuts.length; i++) {
      const m = (cuts[i] + cuts[i + 1]) / 2, o = outAt(F, m) + more.reduce((s, e) => (m > e[0] && m < e[1] ? Math.max(s, e[2]) : s), 0);
      for (const x of [cuts[i], cuts[i + 1]]) {
        const p = [F.a[0] + tx * x - tz * o, F.a[1] + tz * x + tx * o], e = path[path.length - 1];
        if (!e || Math.hypot(e[0] - p[0], e[1] - p[1]) > 0.02) path.push(p);
      }
    }
  }
  return path;
}

/** The bodies under the hipped roofs: plan corners (left to right from outside, the front first) and how far the hips run in. */
export const BODIES = {
  main: { ring: [[-24.4, 0], [24.42, 0], [24.29, -19.49], [-23.9, -18.84]], hip: 7.6 },
  north: { ring: [[-44.69, -13.42], [-24.1, -13.38], [-24, -34.07], [-44.6, -33.62]], hip: 8.2 },
  south: { ring: [[24.4, -13.53], [48.96, -13.35], [48.4, -33.38], [24.28, -33.1]], hip: 9 },
};
/** The service wing along the garden (three storeys: the Akhmatova Museum): corner list as above. */
export const WING = {
  ring: [[50.9, -14.95], [60.06, -14.84], [61.01, -53.81], [63.64, -101.58], [54.61, -102.02], [54.1, -93.37], [51.04, -36.41], [48.6, -36.4], [48.7, -15]],
  eave: 11.1, ridge: 14,
};
/** The low link and the lodge on the embankment. */
export const LINK = { ring: [[53.17, 10.4], [58.98, 8.7], [58.9, 4.34], [60.06, -14.84], [53.11, -14.84]], eave: 5.1, ridge: 6.7 };
export const LODGE = {
  a: [48.74, 23.25], b: [61.55, 19.75], back: [45.73, 12.56],
  /** the round end, from the front to the back */
  round: [[61.55, 19.75], [63.3, 18.56], [64.44, 16.76], [64.75, 14.65], [64.19, 12.58], [62.83, 10.91], [60.92, 9.93], [59, 9.57]],
  eave: 6.95, ridge: 8.7,
};
/** The low northern range along the court with the arched passage to Liteyny. */
export const RANGE = {
  front: [[-48.8, 31.46], [-48.36, 1.85], [-48.21, -20.29]], gate: { z: 2.05, w: 3.6 }, eave: 4.75, ridge: 6.4,
};
/** The café between the lodge and the library (a separate small building on the map). */
export const CAFE = { ring: [[64.9, 16.79], [71.41, 17.21], [72.26, 5.49], [58.95, 4.36], [59.05, 9.4], [60.92, 9.76], [62.98, 10.75], [64.42, 12.48], [65, 14.65]], h: 3.5 };

/** The fence: granite plinth, cast-iron piers and panels; the gate stands back from its line in a shallow bow. */
export const GATE = { z: 34.55, half: 1.8, pier: 0.8 };
export const FENCE = {
  south: [[2.46, 34.32], [7.24, 34.09], [48.74, 23.25]], north: [[-48.01, 49.99], [-28.8, 44.47], [-6.99, 38.19], [-2.46, 34.95]],
  plinth: 0.9, rail: 3.26, pier: 3.72, bay: 5.05,
};

export function materials(k) {
  const K = k.KIND, P = k.PATTERN;
  return {
    wall: k.mat(K.plaster, '#E7CB88'),
    rustic: k.mat(K.plaster, '#E2C684', { pattern: P.rustic, param: 38 }),
    quoin: k.mat(K.plaster, '#F0EADB', { pattern: P.rustic, param: 40 }),
    plain: k.mat(K.plaster, '#E7CB88', { pattern: P.windows, param: 5 * 16 + 8 }),
    plainWhite: k.mat(K.plaster, '#EBDBB0', { pattern: P.windows, param: 5 * 16 + 8 }), // the far front: walls and pilasters in one tone
    trim: k.mat(K.plaster, '#F1ECE0'),
    stucco: k.mat(K.stone, '#EFEADD'),
    shade: k.mat(K.plaster, '#E0D3B4'),
    metope: k.mat(K.plaster, '#CDB47C'),
    base: k.mat(K.stone, '#A9A297', { pattern: P.ashlar, param: 42 }),
    granite: k.mat(K.stone, '#7F746B', { pattern: P.ashlar, param: 45 }),
    roof: k.mat(K.roof, '#8E8F87', { pattern: P.seams, param: 60 }),
    metal: k.mat(K.roof, '#8E8F87'),
    chimney: k.mat(K.plaster, '#DCCFAF'),
    frame: k.mat(K.flat, '#6B5A48'),
    wood: k.mat(K.wood, '#A5662F'),
    woodDark: k.mat(K.wood, '#7A4520'),
    rail: k.mat(K.wood, '#4A4038'),
    baluster: k.mat(K.plaster, '#CFC4AC'),
    iron: k.mat(K.iron, '#23282A'),
    ironLight: k.mat(K.iron, '#30373A'),
    gold: k.M.gold,
    lamp: k.M.lamp,
    dark: k.mat(K.flat, '#2B2723'),
    cafe: k.mat(K.wood, '#4E3B2D', { pattern: P.planks, param: 14 }),
    awning: k.mat(K.flat, '#8A7F70'),
    arms: k.mat(K.flat, '#A8412F'),
  };
}
