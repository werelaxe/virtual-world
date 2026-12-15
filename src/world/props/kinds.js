/**
 * Constants shared by the placement worker and the main thread of the street furniture (DOM-free).
 *
 * Instance record (`STRIDE` floats), tile-local three.js metres (x east, z south from the tile's south-west
 * corner); `Y` is the height above the local ground, resolved to a world height when the tile is shown:
 *   X, Y, Z, YAW (rotation about +y, radians), SX, SY, SZ (scale), LEAN (rotation about the local x axis),
 *   SEED (0..1), TINT (0xRRGGBB or 0 for none), A, B (model-specific state: the light of a signal head and the
 *   seconds it has left).
 *
 * Face record (`STRIDE` floats): X, Y, Z, YAW, SX, SY (size of the quad), -, LEAN, FACE id (or a text slot,
 * `TEXT_BASE` + n), FLAGS (FACE_FLAG), SEED, -.
 */

export const STRIDE = 12;
export const I = Object.freeze({ X: 0, Y: 1, Z: 2, YAW: 3, SX: 4, SY: 5, SZ: 6, LEAN: 7, SEED: 8, TINT: 9, A: 10, B: 11 });
export const F = Object.freeze({ FACE: 8, FLAGS: 9, SEED: 10 });

/** Flags of a face instance. */
export const FACE_FLAG = Object.freeze({
  LIT: 1, // glows at night
  BACKART: 2, // the back shows the art too (mirrored); otherwise the back is bare galvanised steel
  POSTER: 4, // a poster: hue shifted by the seed
  FAR: 8, // drawn only beyond the renderer's `faceNear` distance (the far card of a detailed railing)
});

/** Static cells of the face atlas. */
export const FACE = Object.freeze({
  CROSS: 0, // 5.19.1 pedestrian crossing (its back, mirrored, is 5.19.2)
  BUS: 1, // 5.16 bus and trolleybus stop
  TRAM: 2, // 5.17 tram stop
  NOSTOP: 3, // 3.27 no stopping
  NOENTRY: 4, // 3.1 no entry
  ONEWAY: 5, // 5.5 one-way road
  GIVEWAY: 6, // 2.4 give way
  MAIN: 7, // 2.1 main road
  PARKING: 8, // 6.4 parking
  TOW: 9, // 8.24 tow-away plate
  DIAL: 10, // clock dial
  POST: 11, // the post box mark
  MAP: 12, // network map in a shelter
  PAID: 13, // 8.8 paid parking plate
  POSTER: 16, // 16 .. 16 + POSTERS - 1: posters
});
export const POSTERS = 8;
/** Face ids at or above this are text slots of the record's own stop list: `TEXT_BASE + 2 * stop + (0 name | 1 routes)`. */
export const TEXT_BASE = 1000;

/** Signal head kinds in the heads list. */
export const HEAD = Object.freeze({ VEHICLE: 0, PED: 1 });
/** Floats per head: instance index, plan x, plan y (tile metres, north up), bearing d, kind. */
export const HEAD_STRIDE = 5;
/** Floats per seat: x, y (height above ground of the seat), z (tile-local three.js), yaw, length. */
export const SEAT_STRIDE = 5;
