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
 * The Menagerie pond (Менажерийный, or Птичий, пруд), a walled pool with its own still water high under the kerb:
 * the middle of the water, its half axes along x and z (the mapped outline is that ellipse within 1.3 % [M]), the
 * radius of the island, the world height of the water [E: off a photograph, 0.8 m below the kerb of brick]. Walls,
 * kerb, fence, bird houses and pavilion: `summer-garden-menagerie.js`; the water: src/world/vegetation/pond.js.
 */
export const POND = { x: 2.5, z: -68.8, A: 11.5, B: 16.0, island: 2.62, y: -0.55 };

/**
 * The low fences of the garden, on the mapped fence lines: the green diamond-lattice fence, 1 m high, on the top of the
 * banks of the Karpiev pond (`col`: linear rgb, default the green of the garden's timber), and the white fence of
 * frames (`frames`, its yard on the `side`: 1 left, -1 right of the way of the line) with green benches before it on
 * the two sides of the yard of the Dovecote [S: photographs of the yard]. The fence of the Menagerie pond is a part of
 * its model. `summer-garden.js` takes the generic iron fences off these lines (a clear zone on every vertex).
 */
export const FENCES = [
  { h: 1.0, pts: [[145.62, -554.69], [144.71, -565.52], [137.66, -576.53], [130.17, -581.9], [127.05, -584.14], [114.38, -587.3], [104.01, -585.95], [101.69, -585.64], [91.76, -578.9], [83.76, -569.82], [80.47, -559.83], [73.27, -560.18], [69.51, -516.81], [147.67, -511.07], [151.43, -554.19], [145.62, -554.69]] },
  { h: 1.12, col: CREAM, frames: true, side: 1, pts: [[40.73, -127.47], [39.06, -106.4], [39.32, -104.98], [39.63, -103.74], [39.95, -102.4], [40.39, -100.62]] },
  { h: 1.12, col: CREAM, frames: true, side: -1, pts: [[66.43, -125.11], [64.58, -97.89], [64.16, -97.9]] },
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

/** The statues as mapped: [x, z, kind ('s' statue, 'b' bust, 'g' group), female, yaw]; drawn by statuary.js. */
export const STATUES = [[34.4,-234.3,'s',0,90],[40.6,-233.8,'s',1,-90],[33.1,-212.7,'b',0,90],[38.8,-212.1,'b',1,-90],[-68.3,-196.0,'s',0,90],[-54.7,-194.7,'b',1,0],[31.4,-193.5,'s',1,12],[36.8,-193.1,'s',1,-12],[-32.5,-192.5,'b',1,0],[-9.4,-190.9,'b',1,78],[26.0,-189.8,'b',1,78],[-69.2,-187.9,'s',0,90],[-55.8,-187.5,'b',0,180],[43.7,-186.8,'b',1,-78],[-33.1,-186.2,'b',0,180],[59.2,-185.1,'b',1,0],[-10.1,-184.6,'b',1,102],[76.2,-184.2,'s',1,78],[86.2,-183.2,'s',1,-78],[43.2,-181.3,'b',0,-102],[25.5,-180.9,'b',0,102],[58.8,-180.3,'b',1,180],[75.4,-178.7,'s',1,102],[85.5,-178.1,'s',1,-102],[30.4,-176.7,'s',1,168],[35.5,-176.3,'s',1,-168],[29.1,-162.4,'b',0,90],[34.4,-162.0,'b',1,-90],[74.2,-161.1,'b',1,90],[83.8,-160.5,'b',1,-90],[101.3,-154.5,'g',0,-90],[27.6,-147.4,'s',1,12],[33.1,-146.9,'s',1,-12],[72.0,-137.8,'s',1,78],[71.6,-132.7,'s',1,102],[26.1,-131.3,'s',1,168],[31.3,-130.8,'s',1,-168],[24.9,-118.4,'b',1,90],[30.3,-117.8,'b',1,-90],[97.8,-112.2,'g',0,-90],[69.3,-109.1,'b',1,90],[23.8,-104.8,'s',0,12],[29.1,-104.2,'s',1,-12],[14.2,-96.6,'s',1,78],[96.2,-96.5,'b',0,-5],[37.0,-94.1,'b',1,-78],[87.8,-93.5,'b',0,55],[103.6,-92.3,'b',0,-60],[67.7,-92.0,'s',1,78],[13.6,-91.5,'s',1,102],[36.8,-89.7,'b',1,-102],[67.7,-86.6,'s',0,102],[87.0,-83.4,'b',0,120],[102.7,-82.4,'b',0,-125],[21.8,-82.1,'s',1,168],[27.0,-81.8,'s',1,-168],[94.7,-79.3,'b',0,175],[20.5,-68.3,'b',0,90],[65.5,-67.9,'b',1,90],[26.1,-67.8,'b',0,-90],[93.6,-64.1,'g',0,-90],[18.9,-51.5,'s',1,12],[25.0,-51.0,'s',0,-12],[63.5,-45.9,'s',1,78],[30.1,-45.8,'b',1,-78],[12.2,-45.3,'b',1,78],[-23.3,-45.0,'b',1,60],[-18.0,-45.0,'b',1,-60],[-47.4,-44.9,'b',0,0],[-68.7,-44.5,'b',1,-78],[62.9,-40.7,'s',1,102],[30.3,-40.5,'b',0,-102],[12.3,-40.0,'b',0,102],[-47.4,-39.7,'b',0,180],[-18.7,-39.7,'b',0,-120],[-69.0,-39.6,'b',0,-102],[-23.6,-39.6,'b',0,120],[17.6,-34.0,'s',1,168],[23.4,-33.8,'s',0,-168],[90.8,-30.3,'b',0,-90],[71.9,-19.9,'s',0,0],[-28.1,-19.7,'s',1,12],[-20.4,-19.7,'s',1,-12],[-69.8,-19.5,'s',1,0],[-47.7,-19.4,'b',1,0],[42.4,-19.4,'b',0,0],[61.3,-19.4,'s',0,0],[-3.5,-19.2,'b',0,0],[14.8,-19.2,'s',1,12],[24.2,-19.2,'s',1,-12],[-96.3,-19.0,'g',0,0]];

/**
 * Where the gravel runs from trellis to trellis. The restored garden has no grass along its alleys: the screenings fill
 * the alleys, the four squares and the walks between the bosquets up to the foot of the clipped walls [S: photographs
 * of the four fountains, of the main alley, of the Coffee House]. The map draws each path as a ribbon of its own width
 * and leaves lawn beside it, so inside `rings[0]` of a zone (the other rings are left out of it) mapped lawn is
 * ground as gravel (src/world/geom/gravel.js). Lawn stays inside the bosquets of the Cross promenade and round the
 * Tea House beyond the paths that frame it, in the yard of the Summer Palace, round the Crown fountain, in the Red
 * garden and south of the bosquets. The outer row of the School alley's trellis is the eastern edge.
 */
export const GRAVEL_ZONES = [
  {
    rings: [
      [[-83.5, -11.6], [67.7, -11.6], [68.4, -19], [70.3, -46.5], [74, -86.1], [78.7, -139.4], [82.7, -183.8], [84, -199.6], [86.5, -200.2], [86.2, -187], [121, -183.5], [121, -175.5], [89, -179], [89.4, -190], [86.7, -236], [-0.5, -243.4], [-9.6, -245.2], [-10, -213], [-22, -226], [-30, -226.5], [-41, -207], [-57, -197], [-57.5, -208.6], [-53.5, -209], [-57.8, -234], [-62, -239], [-65.5, -209.6], [-82, -211.8], [-88.8, -178], [-90.5, -175.4], [-70.2, -172.6], [-76.4, -66.6], [-79.5, -57], [-81.5, -30]],
      // the bosquet of the Cross promenade, to the middle of its trellis
      [[31.6, -45.1], [54.7, -45.3], [62.3, -45.4], [62.4, -47.1], [64.4, -47.1], [66.2, -67], [64.6, -67.1], [64.8, -68.9], [66.4, -68.8], [67.9, -85.3], [66.3, -85.4], [66.4, -87.4], [37.7, -89.7], [36.8, -87.1], [35.7, -84.7], [33.8, -82.8], [31.8, -81.6], [29.8, -81.1], [26.9, -80.8], [26.1, -69.2], [28, -69], [27.7, -66.4], [25.8, -66.5], [24.6, -52.2], [26.1, -52.1], [26.1, -50.3], [28.1, -50.3], [28.2, -52.1], [31.6, -52.1], [31.6, -48.7], [29.6, -48.7], [29.6, -46.8], [31.6, -46.8]],
      // the lawns with trees round the Tea House
      [[-13.5, -140.2], [-42.3, -142.7], [-63.7, -144.4], [-66.2, -101.3], [-45.7, -100.2], [-41.7, -99.8], [-17.7, -97.9]],
      // the flower bed in the middle of the French parterre
      [[2.5, -122], [12, -122], [12, -112], [2.5, -112]],
      // the flower bed in the yard of the Aviary
      [[58, -109], [66, -109], [66, -97], [58, -97]],
    ],
  },
  // from the gates of the Neva fence to the first walk
  { rings: [[[-31.5, -0.4], [-26.4, -0.4], [-23.5, -11.7], [-34.5, -11.7]]] },
  { rings: [[[7.5, -0.4], [28, -0.4], [28, -11.7], [7.5, -11.7]]] },
  { rings: [[[61.7, -0.4], [66.8, -0.4], [69, -11.7], [59.5, -11.7]]] },
  // round the Tea House, up to the cobbles at its foot [S: photograph of the house]
  { rings: [[[-23.5, -119.3], [-22.4, -130.6], [-40.1, -132.1], [-41.9, -109.8], [-24.5, -108.3]]] },
];

/**
 * The plan in planar metres (east, north) for the vegetation system: `works` (treillage.js `buildWorks`) and
 * `openings`, the stretches of mapped trellis the works replace (classify.js `cutOpening`: x0, y0, x1, y1, half
 * width, 0), `ponds` the pools with a level of their own (src/world/vegetation/pond.js).
 * @returns {{works: Object[], openings: number[], gravel: {color: string, ring: number[][], zones: Array}, ponds: {id: string, ring: number[][], hole: number[][], y: number}[]}}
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
  for (const f of FENCES) works.push({ t: 'fence', pts: f.pts.map(P), h: f.h, ...(f.col ? { col: f.col } : {}), ...(f.frames ? { frames: true, side: f.side } : {}) });
  works.push({ t: 'kerb', ring: POND_KERB.ring, run: POND_KERB.run, y: POND_KERB.y });
  const round = (a, b, n) => Array.from({ length: n }, (_, i) => P([POND.x + a * Math.sin((i / n) * 2 * Math.PI), POND.z + b * Math.cos((i / n) * 2 * Math.PI)]));
  const ponds = [{ id: 'menagerie', ring: round(POND.A - 0.1, POND.B - 0.1, 64), hole: round(POND.island - 0.1, POND.island - 0.1, 8), y: POND.y }];
  return { works, openings, gravel: { color: GRAVEL.color, ring: GRAVEL.ring.map(P), zones: gravelZones() }, ponds };
}

/**
 * `GRAVEL_ZONES` in planar metres, each zone a polygon of flat rings `[e, n, ...]`, outline first, for the ground
 * (`GroundSpecial.gravel`, src/cities/spb/ground.js) and the lawns of the vegetation. After them the niches: where a
 * statue stands before a wall the wall steps back round it (classify.js `statueZones`) and the gravel follows it to the
 * foot of the leaves, over what the map calls the wood of the bosquet (`wood: true`).
 * @returns {(number[][]|{rings: number[][], wood: boolean})[]}
 */
export function gravelZones() {
  const frame = frameOf(GARDEN_FRAME);
  const flat = (ring) => ring.flatMap(([x, zz]) => {
    const [X, Z] = toWorld(frame, x, zz);
    return [Math.round(X * 100) / 100, Math.round(-Z * 100) / 100];
  });
  const zones = GRAVEL_ZONES.map((z) => z.rings.map(flat));
  for (const [x, z, kind, , yaw] of STATUES) {
    // those that stand on the gravel; round the Crown fountain, in the hall and before the palace they stand in grass
    if (!GRAVEL_ZONES.some((g) => inRing(g.rings[0], x, z) && !g.rings.slice(1).some((h) => inRing(h, x, z)))) continue;
    // the back of the niche, the splay of its sides (1.5 m to a metre) and how far the map's wood reaches past the statue
    const half = kind === 'b' ? 0.33 : 0.55, a = Math.max(0.9, half + 0.45) + 0.45, b = half + 0.7, F = 0.8, w = a + 1.5 * (F + b);
    const s = Math.sin((yaw * Math.PI) / 180), c = Math.cos((yaw * Math.PI) / 180);
    zones.push({ wood: true, rings: [flat([[-a, -b], [a, -b], [w, F], [-w, F]].map(([u, v]) => [x + c * u + s * v, z - s * u + c * v]))] });
  }
  return zones;
}

/** Is a point inside a ring of points? @param {number[][]} ring @param {number} x @param {number} z */
function inRing(ring, x, z) {
  let q = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, az] = ring[i], [bx, bz] = ring[j];
    if (az > z !== bz > z && x < ax + ((z - az) / (bz - az)) * (bx - ax)) q = !q;
  }
  return q;
}
