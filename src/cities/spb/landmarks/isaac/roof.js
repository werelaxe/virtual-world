/**
 * The measures of St Isaac's that its bronze stands by (metres, the frame of isaac.js), shared by the building and its sculpture.
 */
/** The east and west walls, the long walls, the deck of the attic. */
export const HX = 38.9, HZ = 25.5, ATTIC_TOP = 28;
export const PODIUM = 2.2, COL_H = 17, COL_D = 1.85, ENT_H = 4.2, SPAN = 36.05;
/**
 * A pediment rises 6 m between the tips of its cornice: 3 in 10, measured on a frontal photograph of the south side (the dossier's levels
 * for it were an estimate). The raking cornice on top of that line is as high as the cornice below.
 */
export const RISE = 6.0;
/** The four fronts: rotation of the frame whose +z looks out of that side, wall plane, depth of the portico. */
export const FRONTS = { south: { rot: 0, wall: HZ, depth: 13.1 }, east: { rot: 90, wall: HX, depth: 6.6 }, north: { rot: 180, wall: HZ, depth: 13.1 }, west: { rot: 270, wall: HX, depth: 6.6 } };
const beam = (COL_D * 0.85) / 2;
/** Of one front: plane of the frieze, half the width of the entablature, top of the cornice, top of the pediment. */
export const front = (key) => ({ ...FRONTS[key], zf: FRONTS[key].wall + FRONTS[key].depth + beam, hw: SPAN / 2 + beam, y: PODIUM + COL_H + ENT_H, apex: PODIUM + COL_H + ENT_H + RISE + ENT_H * 0.4 });
/** The marble blocks the statues of a pediment stand on: middle of the block in the frame of its front, size, top. */
export const BLOCKS = {
  apex: (f) => ({ x: 0, z: f.zf - 0.95, w: 2.9, d: 2.3, y0: f.apex - 1.6, top: f.apex + 0.9 }),
  end: (f, s) => ({ x: s * (f.hw - 1.0), z: f.zf - 0.75, w: 1.75, d: 1.75, y0: f.y, top: f.y + 2.75 }),
};
/** The angels with the lamps: their place on the diagonal of a corner of the attic, on a plinth `LAMP.up` high with a second step on it. */
export const LAMP = { x: HX - 3.1, z: HZ - 3.1, up: 0.7, step: 0.5 };
/** The eight angels that stand on the main cornice against the attic, one on each face of its four corners: how far from the corner, before the wall, height. */
export const CORNER = { in: 1.55, out: 0.52, y: PODIUM + COL_H + ENT_H + 0.02 };
/** The angels of the balustrade over the colonnade: ring, height of the pedestals, number. */
export const RING = { r: 16.0 + (1.42 * 0.85) / 2 - 0.3, y: 43 + 14 + 2.2 + 1.5, n: 24 };
/**
 * A great door: the opening, how far its marble portal stands out of the wall (it covers the two pilasters behind the middle columns), half
 * the width of the portal and how deep in it the leaves hang.
 */
export const DOOR = { w: 5.0, h: 9.6, out: 1.1, half: 3.6, reveal: 0.62 };
