/**
 * The measures of the Admiralty tower (metres, the frame of admiralty.js, x from the middle of the arch), shared by the tower and its sculpture.
 *
 * All of them come from one photograph of the whole front taken from the fountain of the Alexander Garden (File:Admirality Saint Petersburg SE facade and
 * park fountain.jpg): the camera stands on the axis 128 m before the front, its horizon is at the eyes of the people by the fence, the scale is the 30.2 m of
 * the cube in the city's outline, and the heights are drawn to the known 72 m. ± 3 %.
 */
/** The lower cube: width, planes of the front and of the back wall counted outwards from the axis, the top of its cornice. */
export const CUBE = { cx: 0.1, w: 30.2, d: 23.7, front: 11.9, back: 11.8, top: 16.8 };
const mid = (CUBE.front - CUBE.back) / 2;
/** The attic on the cube, almost as wide: its body, the foot of its cornice, its top; the framed relief: half width, foot, height; the plane of its front from the axis. */
export const ATTIC = { w: 29.5, d: 23.0, cornice: 19.95, top: 20.7, z: mid + 11.5, panel: { x: 11.55, y: 17.6, h: 2.15 } };
const hx = ATTIC.w / 2 - 1.75, hz = ATTIC.d / 2 - 1.75;
/** The heroes sit on the corners of the attic on slabs of lead. `[x, y, z, turn, who, mirrored]` */
const HY = ATTIC.top + 0.16;
export const HEROES = [[hx, HY, mid + hz, 32, 'pyrrhus', false], [-hx, HY, mid + hz, -32, 'ajax', false], [hx, HY, mid - hz, 148, 'ajax', true], [-hx, HY, mid - hz, -148, 'pyrrhus', true]];
/** The colonnade: the block it stands on, the columns, the entablature, the parapet with the blocks of the statues. */
export const RINGS = { base: 14.8, y: 23.9, s: 13.4, h: 6.1, d: 0.78, ent: 1.72, core: 10.0 };
const S = RINGS.s, side = (f) => Array.from({ length: 7 }, (_, i) => f(-S / 2 + (S * i) / 7));
/** The statues over the 28 columns, clockwise from the left corner of the front; the top of their blocks. */
export const RING = {
  y: 32.9,
  /** Their clay is 2.77 m tall with its slab; on the tower they stand about 2.35 m (from the photograph: a seventh of the colonnade's bay and a half). */
  scale: 0.85,
  places: [...side((t) => [t, S / 2]), ...side((t) => [S / 2, -t]), ...side((t) => [-t, -S / 2]), ...side((t) => [-S / 2, t])],
  /** Neighbours differ in outline: the torch, the hooded old man, the urn, the cup, the tall jar. */
  order: [['winter', false], ['water', false], ['fire', false], ['bacchus', false], ['isis', false], ['water', true], ['winter', true], ['fire', true], ['bacchus', true]],
};
/**
 * What stands on the colonnade. `drum`, `dome`: a square with its corners cut, `[a, c]` = half its width and half the length of a wide face; the dome as
 * `[y, a, c]` from the eave up. `clock`: the dials are round dormers of the dome over the four wide faces. Then the balcony, the round lantern and the spire.
 */
export const TOP = {
  drum: { a: 4.85, c: 3.7, y1: 35.5, eave: 36.8, out: 0.55 },
  dome: [[36.8, 5.0, 3.78], [37.4, 4.98, 3.7], [38.0, 4.9, 3.56], [38.6, 4.74, 3.36], [39.1, 4.5, 3.1], [39.5, 4.2, 2.8], [39.85, 3.85, 2.46], [40.1, 3.5, 2.14], [40.3, 3.15, 1.8]],
  clock: { y: 37.82, r: 0.93 },
  balcony: { y0: 40.3, y: 40.78, a: 3.2, c: 1.75, rail: 2.82, h: 0.95 },
  lantern: { r: 2.1, y1: 43.9, top: 44.7, out: 2.65, win: { w: 0.98, h: 2.75, y: 40.95 } },
  spire: { flare: [[2.02, 44.72], [1.96, 44.95], [1.68, 45.5], [1.5, 45.95], [1.42, 46.3]], tip: [0.2, 66.2] },
  height: 72,
};
