/**
 * Mariinsky Palace: the plan, the heights and the colours that every part of the model shares. All measured from
 * photographs by a joint camera fit on the baked outline (four pictures, 1.8 px rms), so [E], unless noted.
 *
 * Local frame: x to the right seen from the square (west, Voznesensky), z out onto the square, 0 = the front plane of
 * the centre and of the two pavilions, y from the pavement.
 */
import { offsetPath } from '../../../../world/landmark/kit/facade.js';

/** Half width of the centre and of its porch; the line where the recessed parts meet the pavilions. */
export const RIS = 10.3, PORCH = 10.45, PAV = 36.15, BACK = 6.95;
/** How far the middle of a pavilion steps out. */
const STEP = 0.25;

/** The heights. */
export const Y = {
  plinth: 1.4, // granite
  ledge: 8.1, // cornice of the rusticated floor
  sill: 9.52, // foot of the order, sill of the great windows
  mid: 14.4, // the wall is cut here into two storeys (nothing marks it outside)
  order: 18.3, // top of the capitals
  cornice: 20.6,
  gutter: 21.0, // the balustrade stands here
  rail: 22.2,
  gable: 22.9, // apex of the pavilions' pediments
  attic: 27.0,
  flag: 33.6,
  floor: 1.25, // of the porch
  balcony: 8.45,
};

/** The walls towards the streets and the square, left to right seen from outside. */
export const STREET = [
  [-54.63, -84.25], [-52.84, 0.06], [-50.77, 0.06], [-50.77, 0.06 + STEP], [-37.97, 0.06 + STEP], [-37.97, 0.05], [-PAV, 0.05],
  [-PAV, -BACK], [-RIS, -BACK], [-RIS, 0], [RIS, 0], [RIS, -BACK], [PAV, -BACK],
  [PAV, 0.05], [37.8, 0.05], [37.8, 0.06 + STEP], [50.6, 0.06 + STEP], [50.6, 0.06], [52.5, 0.06], [62.94, -21.6],
  [61.78, -25.15], [60.03, -26.96], [57.2, -27.81],
];
/** The rest of the outline: garden and yards. */
export const REAR = [
  [57.2, -27.81], [53.93, -26.6], [46.37, -30.57], [14.4, -30.53], [14.39, -43.87], [25.57, -43.72], [25.92, -83.02],
  [2.12, -82.98], [1.69, -116.98], [-12.26, -117.13], [-12.27, -84.64], [-20.95, -84.6], [-42.19, -84.65], [-54.63, -84.25],
];

/** Runs of `STREET` (index of the first point). */
export const RUN = {
  east: 0, eCorner: 1, eMid: 3, eInner: 5, eReturn: 6, eRecess: 7, eSide: 8, centre: 9,
  wSide: 10, wRecess: 11, wReturn: 12, wInner: 13, wMid: 15, wCorner: 17, west: 18, bend: 19,
};
/** Middles of the pavilions. */
export const PAVILIONS = [-44.37, 44.2];

/** The face of the frieze: just before the pilasters, and out over the columns of the centre and the pavilions. */
export const FRIEZE = offsetPath(STREET, false, 0.12);
for (const i of [3, 4, 15, 16]) FRIEZE[i][1] = 0.62;
for (const i of [9, 10]) FRIEZE[i] = [Math.sign(FRIEZE[i][0]) * (RIS + 0.13), 0.52];
/** Projection of the main cornice from the frieze. */
export const EAVE = 0.95;

/** The five bays of the centre and the six supports between them; the attic repeats them. */
export const BAY = 3.9;
export const AXES = [-2.5, -1.5, -0.5, 0.5, 1.5, 2.5].map((i) => i * BAY);
/** The arches of the porch. */
export const ARCHES = [-2, -1, 0, 1, 2].map((i) => i * BAY);
/** Bays of the recessed parts: the windows keep this step, the outer two stand close to the corners. */
export const RECESS = { bays: 7, margin: -0.5 };

export function materials(k) {
  const { KIND: K, PATTERN: P } = k, still = { flood: 0 };
  const m = {
    wall: k.mat(K.stone, '#B1A399', { pattern: P.ashlar, param: 40 }),
    plain: k.mat(K.stone, '#B1A399'),
    rustic: k.mat(K.stone, '#A69789', { pattern: P.ashlar, param: 53 }),
    joint: k.mat(K.stone, '#7F7267'),
    blocks: ['#AD9D8E', '#A8998B', '#B0A190', '#A59688', '#AE9F92'].map((c) => k.mat(K.stone, c)),
    band: k.mat(K.stone, '#B0A298'),
    trim: k.mat(K.stone, '#D2C9C1'),
    order: k.mat(K.stone, '#D9D2CC'),
    capital: k.mat(K.stone, '#C6BEB4'),
    frame: k.mat(K.stone, '#B8AA92'), // the yellower stone of the window surrounds
    scroll: k.mat(K.stone, '#ABA493'),
    urn: k.mat(K.stone, '#C3BFB3'),
    porch: k.mat(K.stone, '#C0C3BE'),
    porchDark: k.mat(K.stone, '#8E8F84', { flood: 0.6 }),
    granite: k.mat(K.stone, '#86746B'),
    redGranite: k.mat(K.stone, '#8B766B'),
    paving: k.mat(K.stone, '#8C8781', { pattern: P.ashlar, param: 40 }),
    sash: k.mat(K.wood, '#74452F'),
    door: k.mat(K.wood, '#6E3F22'),
    leaf: k.mat(K.wood, '#5A3520', { pattern: P.planks, param: 24 }),
    iron: k.M.iron,
    lantern: k.mat(K.iron, '#4E5A55'),
    pane: k.mat(K.glass, '#76838E'), // white curtains behind every window
    green: k.mat(K.roof, '#3B7755', { ...still }),
    roof: k.mat(K.roof, '#45855F', { pattern: P.seams, param: 60, ...still }),
    chimney: k.mat(K.plaster, '#B4AA9C', still),
    glass: k.mat(K.glass, '#97A498'),
    metal: k.mat(K.flat, '#B7BEBA', still),
    gold: k.M.gold,
    tympanum: k.mat(K.stone, '#B1A399', { flood: 1.55 }),
    knob: k.mat(K.stone, '#B9BBB8', { flood: 0.9 }),
    dark: k.mat(K.flat, '#191715', still),
  };
  // what no floodlight reaches: the garden, the yards
  for (const n of ['wall', 'rustic', 'trim', 'frame', 'order', 'granite', 'band']) m['yard_' + n] = { ...m[n], aux: 0 };
  return m;
}
