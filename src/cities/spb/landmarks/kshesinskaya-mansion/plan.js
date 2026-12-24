/**
 * Kshesinskaya mansion: the plan in the local frame (x along the front on Kronverksky prospekt to the right = south, z out
 * to the avenue), the heights and the colours. The outline is the mapped one (OSM 43679385), which joins four buildings; the heights
 * were measured in PastVu photographs 598623, 699812, 598620, 117813, 496779, 1505989 on the mapped lengths, +-0.4 m [E].
 */

/** The mapped outline. */
export const RING = [
  [0, 0], [9.24, 0], [10.74, 0.96], [12.69, 0.88], [13.38, 0.03], [13.91, -0.81], [13.91, -2.93], [13.08, -3.65], [13.06, -5.81],
  [31.59, -6.3], [31.57, -23.12], [24.83, -23.11], [24.79, -24.55], [12.65, -24.35], [12.69, -25.89], [5.49, -25.79], [5.38, -34.81],
  [7.98, -34.87], [7.86, -40.05], [13.22, -40.19], [12.7, -50.95], [7.7, -50.71], [7.4, -55.66], [5.3, -55.6], [4.97, -68.98],
  [15.35, -69.59], [15.77, -67.51], [15.76, -66.12], [16.71, -65.19], [17.94, -64.96], [19.22, -65.68], [28.3, -68.2], [29.49, -68.1],
  [30.6, -68.93], [30.74, -70.29], [30.03, -71.28], [26.07, -85.62], [26.93, -87.63], [31.07, -88.87], [28.99, -95.85], [22.94, -94.18],
  [24.16, -90.05], [17.6, -88.26], [14.95, -90.01], [11.16, -89.22], [9.42, -87.08], [-28.17, -82.46], [-25.28, -51.92],
  [-16.26, -52.44], [-15.95, -26.06], [-2.77, -26.16], [-2.75, -25.33], [-0.81, -25.35], [-0.85, -19.17], [-3.43, -19.18],
  [-3.41, -15.33], [-4.13, -15.33], [-4.1, -7.35], [0, -7.5],
];

/** The turret: a regular octagon whose first side goes on with the front (the photographs show no step there). */
const S = 1.91, D = S * Math.SQRT1_2;
export const TURRET = { x: 11.59, z: -2.305, r: S / (2 * Math.sin(Math.PI / 8)), side: S };
/** Its sides, left to right seen from outside, the front one first; the last three stand inside the house or over its roof. */
export const OCT = (() => {
  const p = [[10.635, 0], [12.545, 0], [12.545 + D, -D], [12.545 + D, -D - S], [12.545, -2 * D - S], [10.635, -2 * D - S], [10.635 - D, -D - S], [10.635 - D, -D]];
  return p;
})();
export const oct = (r) => Array.from({ length: 8 }, (_, i, a = ((22.5 - 45 * i + 180) * Math.PI) / 180) => [TURRET.x + r * Math.sin(a), TURRET.z - r * Math.cos(a)]);

/** Heights over the pavement. */
export const Y = {
  foot: 0.42, ledge: 1.56, granite: 4.18, band: 4.48,
  sill1: 2.83, head1: 5.13, sill2: 7.2, head2: 9.23, line: 10.05, frieze: 10.28, bed: 11.2, eave: 11.6, parapet: 13.1, ridge: 13.0,
  tEave: 12.65, tTop: 13.05, merlon: 14.15, dome: 15.65, spire: 19.0,
};

/** The front: every opening `[centre, width, sill, height]` read off the frontal photograph 699812. */
export const FRONT = {
  len: 12.545,
  base: [[2.62, 0.56], [4.21, 0.56], [5.73, 0.56], [11.88, 0.46]],
  arch: { x: 9.06, w: 1.2 },
  low: [[2.58, 1.03], [4.17, 0.98], [5.71, 0.96], [8.33, 0.9], [9.74, 0.88], [11.85, 0.48]],
  up: [[2.39, 0.66], [3.41, 0.68], [4.91, 0.64], [5.86, 0.64]],
  slit: 11.6,
  french: { x: 8.93, w: 2.3, y: 6.56, h: 2.64 },
  brackets: [2.73, 4.31, 5.89, 7.47, 9.05], frieze: [1.15, 10.63],
  balcony: { x: 8.95, w: 3.0, d: 1.3, y: 6.5 },
};

/** The low block with the winter garden. */
export const LOW = {
  a: [13.06, -5.85], step: [20.8, -6.0], pav: [20.8, -5.6], c: [31.59, -5.75], d: [31.57, -23.12], e: [24.83, -23.11], f: [24.79, -24.55], h: [12.65, -24.35],
  sill: 2.35, head: 5.45, eave: 6.9, pavEave: 7.45, parapet: 8.95,
  bay: { x: 26.2, flat: 1.75, rx: 2.0, d: 1.9, foot: 0.95, spring: 5.75, rise: 1.5 },
};
/** The other houses of the plot, each with its own height. */
export const YARD = { ring: [[-15.95, -26.06], [-2.77, -26.16], [-2.75, -25.4], [5.49, -25.79], [5.38, -34.81], [-16.05, -34.85]], eave: 10.6, ridge: 12.3 };
export const HALL = { ring: [[7.98, -34.87], [7.4, -55.66], [-16.3, -55.6], [-16.05, -34.85]], eave: 13.9, top: 15.4 };
export const REAR = { ring: [[5.3, -55.6], [4.97, -68.98], [9.42, -87.08], [-28.17, -82.46], [-25.28, -51.92], [-16.26, -52.44], [-16.3, -55.6]], eave: 12.2, ridge: 14 };
export const BRANT = { ring: [...RING.slice(24, 38), [24.16, -90.05], ...RING.slice(42, 46)], eave: 12.2, rail: 13.1 };
export const TOWER = { ring: [[31.07, -88.87], [28.99, -95.85], [22.94, -94.18], [24.16, -90.05], [26.93, -87.63]], top: 16, arch: { x: 3.64, w: 3.74, spring: 5.0 } };

/** The street fence that belongs to the front: posts `[x, width]`, runs of railing `[x0, x1]`, the wicket. */
export const FENCE = {
  posts: [[-5.55, 0.95], [-9.43, 0.95], [-15.6, 0.95]], panels: [[-5.07, -2.75], [-15.12, -9.9]], gate: [-8.95, -6.03], top: 3.42, post: 4.3,
  wicket: { x0: -2.75, x1: 0, door: [-1.52, -0.38], r: 0.85, depth: 0.8 },
};

export const len = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);

export function materials(k) {
  const K = k.KIND, P = k.PATTERN;
  const M = {
    brick: k.mat(K.brick, '#D9D0BC', { pattern: P.brick, param: 244 }),
    brickWhite: k.mat(K.brick, '#DAD5C6', { pattern: P.brick, param: 38 }),
    plainBrick: k.mat(K.plaster, '#CCC3AF'),
    render: k.mat(K.plaster, '#B4AB99'),
    rough: k.mat(K.stone, '#8B7A72', { pattern: P.ashlar, param: 236 }),
    granite: k.mat(K.stone, '#93918C', { pattern: P.rustic, param: 46 }),
    graniteDark: k.mat(K.stone, '#6C6966'),
    ledge: k.mat(K.stone, '#9C9690'),
    foot: k.mat(K.stone, '#81766F'),
    sand: k.mat(K.stone, '#ABA596'),
    eave: k.mat(K.plaster, '#C2BCAE'),
    soffit: k.mat(K.wood, '#9A917F', { pattern: P.planks, param: 16 }),
    tile: k.mat(K.glazed, '#B3BECB', { flood: 0.8 }),
    cast: k.mat(K.flat, '#4A524D'),
    iron: k.mat(K.iron, '#2E3433'),
    lintel: k.mat(K.flat, '#43484A'),
    frame: k.mat(K.flat, '#3F332B'),
    frameLight: k.mat(K.flat, '#C9C7BC'),
    roof: k.mat(K.roof, '#8D918F', { pattern: P.seams, param: 60 }),
    metal: k.mat(K.roof, '#8D918F'),
    dome: k.mat(K.roof, '#623A35'),
    plaster: k.mat(K.plaster, '#C8B29C'),
    marble: k.mat(K.stone, '#B4B7B8', { pattern: P.ashlar, param: 90 }),
    marbleDark: k.mat(K.stone, '#6E7073'),
    cornice: k.mat(K.plaster, '#B79C87'),
    stone: k.mat(K.stone, '#C7C2B4', { pattern: P.ashlar, param: 40 }),
    stonePlain: k.mat(K.stone, '#CBC6B9'),
    trim: k.mat(K.stone, '#C9C4B6'),
    door: k.mat(K.wood, '#6E3F24'),
    dark: k.mat(K.flat, '#23211F'),
    letter: k.mat(K.flat, '#3A3733'),
    lamp: k.M.lamp,
    glass: k.M.glass,
    glassPale: k.mat(k.M.glass, '#5E6D71'),
    roughPlain: k.mat(K.stone, '#83736B'),
    boss: k.mat(K.stone, '#92817A'),
  };
  const win = (hex) => k.mat(K.plaster, hex, { pattern: P.windows, param: 4 * 16 + 8 });
  M.farBrick = win('#CCC3AF');
  M.farGranite = win('#93918C');
  M.farPlaster = win('#C8B29C');
  M.farWhite = win('#D3CEC0');
  M.farMarble = win('#B4B7B8');
  return M;
}
