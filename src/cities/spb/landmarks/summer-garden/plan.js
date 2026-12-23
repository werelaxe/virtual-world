/**
 * The plan of the Summer Garden's green architecture after the 2012 restoration (landmarks.md §3.16): what stands
 * where besides the trees, the trellis walls and the statues. Local frame of `summer-garden.js` (origin = the
 * middle of the Neva fence, +z towards the Neva, +x towards the Swan Canal, metres); `gardenPlan()` hands it to
 * the vegetation system in planar metres (east, north), which builds it per tile in a worker
 * (src/world/vegetation/treillage.js) and draws it (src/world/vegetation/gardenworks.js).
 *
 * Where the things stand comes from the baked OSM data (the fountains with their radii, the hedge lines of the
 * bosquets, the gates and the fences, the paths); what they look like from photographs of the restored garden:
 * - the four squares of the main alley, each with its fountain: the Tsaritsyn square (a round basin of black
 *   stone with a chequered floor, four green cabinets in the corners of the square), the Gerbovy square (a lobed
 *   basin of pink limestone, lattice gates into the four bosquets on the diagonals), the Third square and the
 *   Pyramid;
 * - the Cross promenade (Крестовое гульбище): four berceaux, covered galleries of lattice and trained linden,
 *   meeting at a round room with the Nereid fountain; three of them end blind, the fourth opens on the gate to the
 *   Gerbovy square;
 * - the arched portals of the School alley's double trellis, where the cross alleys pass through it;
 * - the Crown fountain among the busts of the philosophers, the fountain of the Aviary, the one of the Red garden;
 * - the wooden booths at the gates.
 * [E] sizes of the timber work (heights, lattice mesh) are read off photographs: estimates.
 */
import { frameOf, toWorld } from '../../../../world/landmark/frame.js';

/** The frame of the garden model (`summer-garden.js` `meta.at` / `meta.facing`). */
export const GARDEN_FRAME = { at: { e: 1031.27, n: 909.42 }, facing: 335.71 };

/**
 * Fountains: centre (the mapped fountain: those of the main alley lie on its axis), radius of the basin, kind
 * (treillage.js `FOUNTAINS`). `patch`: the mapped outline of the basin, metres from the centre; the three
 * square ones are rough sketches of the right size, so the radius (half the side of the Pyramid's basin) is what
 * fits inside them, and what is left of the patch round the basin is gravel like the square (the ground would
 * draw it as grass). The Nereid is mapped as a point in a round gap of the gravel (her `patch`): her basin is read
 * off a photograph by the height of the marble (1.95 m) [E].
 * @type {{id: string, name: string, x: number, z: number, r: number, kind: string, patch?: number[][]}[]}
 */
export const FOUNTAINS = [
  { id: 'tsaritsyn', name: 'Фонтан на Царицынской площадке', x: 21.18, z: -42.73, r: 4.1, kind: 'tsaritsyn', patch: [[4.4, -4.2], [0.6, -4.2], [-3.8, -4.3], [-3.9, -0.1], [-4.1, 4.1], [-0.3, 4.2], [4.0, 4.1], [4.3, -0.3]] },
  { id: 'gerbovy', name: 'Гербовый фонтан', x: 25.51, z: -93.13, r: 7.2, kind: 'gerbovy', patch: [[-7.1, 0.9], [-6.8, 2.1], [-6.2, 3.7], [-5.7, 4.4], [-4.0, 6.2], [-2.6, 6.9], [-0.5, 7.3], [1.0, 7.3], [2.8, 6.8], [4.3, 5.8], [5.8, 4.1], [6.6, 2.1], [6.9, 1.1], [6.3, -2.0], [5.1, -4.5], [2.2, -6.0], [0.5, -6.5], [-1.1, -6.3], [-2.6, -5.9], [-4.3, -5.1], [-4.9, -4.5], [-5.9, -3.3], [-6.6, -1.7], [-7.0, 0.0]] },
  { id: 'third', name: 'Фонтан на Третьей площадке', x: 29.49, z: -139.14, r: 5.3, kind: 'octagon', patch: [[-0.7, 5.6], [4.5, 6.0], [5.0, 0.9], [5.4, -4.2], [0.6, -4.6], [-4.6, -5.0], [-5.0, 0.1], [-5.5, 5.2]] },
  { id: 'pyramid', name: 'Пирамида', x: 33.62, z: -185.08, r: 5.2, kind: 'pyramid', patch: [[-0.5, 5.5], [5.5, 5.9], [5.9, 0.8], [6.3, -4.6], [0.5, -5.1], [-4.5, -5.5], [-5.0, 0.0], [-5.3, 5.1]] },
  { id: 'crown', name: 'Коронный фонтан', x: 95.44, z: -87.85, r: 6.0, kind: 'crown', patch: [[-5.5, 2.4], [-4.6, 3.9], [-3.4, 5.1], [-1.9, 5.9], [-0.3, 6.3], [1.5, 6.2], [3.1, 5.6], [4.5, 4.6], [5.6, 3.3], [6.2, 1.7], [6.4, 0.0], [6.2, -1.6], [5.5, -3.1], [4.5, -4.4], [3.1, -5.3], [1.6, -5.9], [-0.1, -6.0], [-1.7, -5.7], [-3.2, -5.0], [-4.4, -3.9], [-5.3, -2.5], [-5.8, -1.0], [-5.9, 0.7]] },
  { id: 'nereid', name: 'Нереида', x: 46.86, z: -68.31, r: 1.3, kind: 'nereid', patch: [[0.1, -1.3], [-0.3, -1.3], [-0.7, -1.2], [-1.2, -0.9], [-1.5, -0.5], [-1.6, -0.1], [-1.6, 0.4], [-1.4, 0.9], [-1.2, 1.3], [-0.9, 1.5], [-0.6, 1.6], [-0.2, 1.7], [0.2, 1.6], [0.7, 1.35], [1.0, 1.1], [1.3, 0.6], [1.35, 0.1], [1.25, -0.4], [1.0, -0.8], [0.6, -1.15]] },
  { id: 'aviary', name: 'Фонтан Птичьего двора', x: 52.59, z: -111.05, r: 2.1, kind: 'plain-dark' },
  { id: 'red', name: 'Фонтан Красного сада', x: -0.34, z: -296.56, r: 2.3, kind: 'plain', patch: [[-2.2, 1.3], [-1.3, 2.3], [-0.4, 2.6], [0.7, 2.5], [2.2, 1.4], [2.6, 0.2], [2.3, -1.0], [1.6, -1.9], [0.4, -2.4], [-1.2, -2.1], [-2.2, -1.2], [-2.5, -0.2]] },
];

/** The middle of the Cross promenade (the round room of the Nereid). */
const CROSS = [46.7, -68.2];
/** Its four galleries: the far end of each on its path's axis; `open` where the gallery leads out. */
const CROSS_ARMS = [
  { to: [31.95, -54.35], open: false },
  { to: [61.45, -81.05], open: false },
  { to: [60.15, -52.4], open: false },
  { to: [35.3, -81.1], open: true },
];
const CROSS_ROOM = 4.45; // the trellis wall of the round room, m from the middle
/** Clear width of a berceau and the height of its walls to the spring of the vault, read off a photograph of the
 * Cross promenade by the marble in it (1.95 m) [E]. */
export const BERCEAU = { w: 2.4, spring: 2.5 };

/**
 * Berceaux: `a` the end at the room, `b` the far end, `closed` a blind end.
 * @type {{a: number[], b: number[], closed: boolean}[]}
 */
export const BERCEAUX = CROSS_ARMS.map((arm) => {
  const dx = arm.to[0] - CROSS[0], dz = arm.to[1] - CROSS[1];
  const l = Math.hypot(dx, dz);
  return { a: [CROSS[0] + (dx / l) * CROSS_ROOM, CROSS[1] + (dz / l) * CROSS_ROOM], b: arm.to, closed: !arm.open };
});

/**
 * The green cabinets in the corners of the Tsaritsyn square: the mapped square alcove of the trellis (`x`, `z` its
 * middle, `half` its half size on the wall lines) under a lattice dome, `door` the two ends of the walls its
 * entrance lies between.
 */
export const CABINETS = [
  { x: 29.8, z: -34.0, half: 1.55, door: [[28.3, -34.3], [29.7, -35.4]] },
  { x: 12.5, z: -34.45, half: 1.6, door: [[14.2, -34.6], [12.6, -36.0]] },
  { x: 13.2, z: -51.05, half: 1.65, door: [[13.3, -49.4], [14.8, -51.0]] },
  { x: 29.9, z: -50.4, half: 1.7, door: [[29.6, -48.7], [28.1, -50.3]] },
];

/**
 * Lattice gates of the bosquets on the diagonals of the Gerbovy square: the mapped gate (`x`, `z`), the two ends
 * of the short fence it stands in (`ends`, the wings of the gate reach them).
 */
export const GATES = [
  { x: 33.85, z: -82.74, ends: [[31.8, -81.6], [35.7, -84.7]] },
  { x: 15.74, z: -84.73, ends: [[14.2, -86.2], [17.4, -83.0]] },
  { x: 35.4, z: -101.75, ends: [[36.8, -100.0], [34.1, -103.3]] },
  { x: 17.31, z: -102.87, ends: [[18.8, -104.0], [15.8, -101.8]] },
];

/**
 * Arched portals in the double row of trellis along the School alley, at the four alleys that cross it: the mapped
 * ends of the two rows either side of the crossing. The pair at the alley of the Crown fountain is the one in the
 * photograph [S], its width and the distance between its two arches are those of the mapped gaps [M]; the same at the
 * other three crossings, where a pair of statues stands behind the bays in the same way, is by analogy [E]. (In the
 * second row at the alley of the Tsaritsyn square a mapped lamp stands in the middle of the gap: no portal there.)
 */
export const PORTALS = [
  { ends: [[73.97, -86.06], [74.49, -91.94]] },
  { ends: [[71.03, -86.27], [71.57, -92.12]] },
  { ends: [[69.84, -40.54], [70.33, -46.54]] },
  { ends: [[78.05, -132.18], [78.69, -139.39]] },
  { ends: [[75.19, -132.36], [75.95, -140.63]] },
  { ends: [[82.21, -178.49], [82.67, -183.85]] },
  { ends: [[79.43, -178.68], [79.91, -183.99]] },
];

/** The wooden booths at the gates (the mapped little buildings; ids in `summer-garden.js` `meta.replaces`). */
export const BOOTHS = [
  { id: 1086062770, ring: [[26.53, -2.88], [26.51, -5.31], [24.18, -5.32], [24.19, -2.89]] },
  { id: 1086062766, ring: [[11.36, -2.83], [11.32, -5.14], [9.02, -5.08], [9.06, -2.78]] },
  { id: 1086062748, ring: [[113.91, -2.36], [113.92, -5.14], [111.28, -5.13], [111.27, -2.33]] },
  { id: 1086062753, ring: [[-110.4, -3.15], [-110.44, -5.52], [-112.77, -5.44], [-112.73, -3.09]] },
  { id: 1090301743, ring: [[-68.28, -59.8], [-68.18, -62.09], [-70.35, -62.18], [-70.43, -59.88]] },
  { id: 592178587, ring: [[-6.05, -420.44], [-5.12, -422.89], [-7.55, -423.8], [-8.48, -421.35]] },
  { id: 307653069, ring: [[107.59, -598.47], [107.35, -600.61], [105.21, -600.37], [105.45, -598.23]] },
];

/** The cream white of the Aviary bosquet's joinery (linear rgb) [S: photograph of the Dovecote]. */
const CREAM = [0.74, 0.69, 0.56];

/**
 * The low lattice fences of the garden, on the mapped fence lines: the green diamond-lattice fence, 1 m high, on
 * the top of the banks of the Karpiev pond and round the Menagerie pond, and the low cream-white lattice fences
 * either side of the Aviary bosquet (`col`: linear rgb, default the green of the garden's timber).
 * `summer-garden.js` takes the generic iron fences off these lines (a clear zone on every vertex).
 */
export const FENCES = [
  { h: 1.0, pts: [[145.62, -554.69], [144.71, -565.52], [137.66, -576.53], [130.17, -581.9], [127.05, -584.14], [114.38, -587.3], [104.01, -585.95], [101.69, -585.64], [91.76, -578.9], [83.76, -569.82], [80.47, -559.83], [73.27, -560.18], [69.51, -516.81], [147.67, -511.07], [151.43, -554.19], [145.62, -554.69]] },
  { h: 1.0, pts: [[3.02, -87.3], [0.09, -86.98], [-2.68, -85.9], [-5.16, -84.14], [-7.31, -81.83], [-9.03, -79.08], [-10.31, -75.98], [-11.13, -72.62], [-11.47, -69.16], [-11.32, -65.67], [-10.67, -62.28], [-9.55, -59.12], [-7.96, -56.28], [-5.95, -53.86], [-3.57, -51.97], [-0.85, -50.74], [2.05, -50.27], [4.97, -50.58], [7.73, -51.68], [10.23, -53.43], [12.36, -55.74], [14.09, -58.5], [15.37, -61.61], [16.2, -64.95], [16.54, -68.42], [16.38, -71.91], [15.73, -75.28], [14.61, -78.46], [13.03, -81.31], [11.03, -83.73], [8.63, -85.6], [5.91, -86.83], [3.02, -87.3]] },
  { h: 0.95, col: CREAM, pts: [[40.73, -127.47], [39.06, -106.4], [39.32, -104.98], [39.63, -103.74], [39.95, -102.4], [40.39, -100.62]] },
  { h: 0.95, col: CREAM, pts: [[66.43, -125.11], [64.58, -97.89], [64.16, -97.9]] },
];

/**
 * The stone kerb of the Karpiev pond at the foot of its grass banks [S: photographs of the pond]: the mapped
 * outline of the water (planar metres), `run` how far inside it the banks meet the water (world/embankments/build.js
 * lays a bank 4.5 m wide from the land to 0.3 m under the water), `y` the level of the water.
 */
export const POND_KERB = {
  y: -2.6,
  run: 4.05,
  ring: [[1182.95, 360.99], [1179.95, 370.66], [1186.52, 372.99], [1176.43, 401.51], [1113.32, 379.19], [1123.59, 350.17], [1129.27, 352.17], [1133.32, 342.70], [1136.62, 338.69], [1140.62, 335.38], [1145.18, 332.90], [1150.13, 331.32], [1155.29, 330.72], [1160.47, 331.10], [1165.48, 332.46], [1170.10, 334.70], [1174.21, 337.79], [1177.67, 341.59], [1180.35, 345.98], [1182.16, 350.79], [1183.04, 355.84]],
};

/**
 * The gravel of the garden: reddish-brown granite screenings, redder and a little darker than the ochre of the city's
 * other park paths. Colour [S: eight Commons photographs of the fountains, the Dovecote and the Coffee House: the paths
 * in them measured in linear light, red to green 1.65 and blue to green 0.81 on average; the albedo is set so that the
 * drawn path, sun and shade together, comes out at those ratios]. `ring`: four corners round the
 * garden, between its canal and its rivers.
 */
export const GRAVEL = { color: '#9b8077', ring: [[120, 12], [-150, 12], [42, -625], [171, -625]] };

/**
 * The plan in planar metres (east, north) for the vegetation system: `works` (treillage.js `buildWorks`) and
 * `openings`, the stretches of mapped trellis the works replace (classify.js `cutOpening`: x0, y0, x1, y1, half
 * width, 0).
 * @returns {{works: Object[], openings: number[], gravel: {color: string, ring: number[][]}}}
 */
export function gardenPlan() {
  const frame = frameOf(GARDEN_FRAME);
  const P = (p) => {
    const [X, Z] = toWorld(frame, p[0], p[1]);
    return [X, -Z];
  };
  const works = [];
  const openings = [];
  // lobes and sides turn with the garden: the angle of its long axis in the plane of the world (x east, z south)
  const rot = ((GARDEN_FRAME.facing - 90) * Math.PI) / 180;
  for (const f of FOUNTAINS) {
    const w = { t: 'fountain', id: f.id, kind: f.kind, c: P([f.x, f.z]), r: f.r, rot };
    // the mapped patch round the basin, a hand wider: gravel like the square, where the ground would draw grass
    if (f.patch) w.patch = f.patch.map((p) => P([f.x + p[0] * 1.04, f.z + p[1] * 1.04]));
    // the Nereid looks down the open gallery, at the gate of the Gerbovy square
    if (f.kind === 'nereid') w.face = P([GATES[0].x, GATES[0].z]);
    works.push(w);
  }
  for (const b of BERCEAUX) {
    works.push({ t: 'berceau', a: P(b.a), b: P(b.b), w: BERCEAU.w, spring: BERCEAU.spring, closed: b.closed });
    // the mapped hedge lines either side of the gallery's path and round its blind end
    const dx = b.b[0] - b.a[0], dz = b.b[1] - b.a[1];
    const l = Math.hypot(dx, dz);
    const a0 = [b.a[0] - (dx / l) * 0.9, b.a[1] - (dz / l) * 0.9];
    const b1 = [b.b[0] + (dx / l) * (b.closed ? 1.2 : 0.2), b.b[1] + (dz / l) * (b.closed ? 1.2 : 0.2)];
    openings.push(...P(a0), ...P(b1), BERCEAU.w / 2 + 0.3, 0);
  }
  for (const c of CABINETS) works.push({ t: 'cabinet', c: P([c.x, c.z]), ax: P([c.x + 1, c.z]), half: c.half, door: c.door.map(P) });
  for (const g of GATES) works.push({ t: 'gate', c: P([g.x, g.z]), ends: g.ends.map(P), w: 2.6 });
  for (const p of PORTALS) works.push({ t: 'portal', ends: p.ends.map(P) });
  for (const b of BOOTHS) works.push({ t: 'booth', ring: b.ring.map(P) });
  for (const f of FENCES) works.push({ t: 'fence', pts: f.pts.map(P), h: f.h, ...(f.col ? { col: f.col } : {}) });
  works.push({ t: 'kerb', ring: POND_KERB.ring, run: POND_KERB.run, y: POND_KERB.y });
  return { works, openings, gravel: { color: GRAVEL.color, ring: GRAVEL.ring.map(P) } };
}
