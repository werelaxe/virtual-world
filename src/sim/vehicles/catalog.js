/**
 * The road vehicles of the city: body types with their dimensions and shapes, colours, liveries and the
 * pickers that choose them (docs/style/life.md §3.1–3.3). Pure data and functions, no three.js: used by the
 * geometry builder (worker), the renderer and the traffic simulation alike.
 *
 * ```js
 * import { BODY, BODY_INDEX, pickMovingVehicle, pickParkedVehicle } from './catalog.js';
 * const v = pickMovingVehicle(rng, { hour: 13, night: false, month: 6, tier: 'B' });
 * // v = { type, colour: 0xRRGGBB, livery, metallic, dirt, beacon }
 * BODY[v.type].L   // length, metres
 * ```
 *
 * ## Body frame
 *
 * A body is modelled facing **-Z** (forward), **+X** to its right, **+Y** up, with the origin on the ground in
 * the middle of its footprint: the front bumper is at `z = -L / 2`, the rear one at `z = +L / 2`. Shape
 * parameters below use `u`, metres back from the front bumper (`z = u - L / 2`).
 *
 * ## Shape parameters (`BodyDef`)
 *
 * - `top`: the silhouette of the roof line as `[u, y]` points from the nose to the tail; a third element `1`
 *   marks a crease (the edge between bonnet and windscreen, the base of a sedan's rear window).
 * - `belt`: height of the beltline (bottom of the side glass) at the front and at the rear of the cabin.
 * - `side`: `[u0, u1]` the run of the side glass; `bp`: `[u, width]` B-pillars (black); `doors`: door gaps.
 * - `hw`: half width of the body; `roofW`: width of the roof as a fraction of the body; `nose`/`tail`: plan
 *   radius of the corners.
 * - `gc`: ground clearance, `rw` wheel radius, `ww` tyre width, `fo` front overhang (bumper to front axle),
 *   `wb` wheelbase.
 * - `lamps`: heights and spans of the lamps in body coordinates (fragment shader masks), see `lampParams`.
 * - `bottom`: optional `[u, y]` points of the underside where it is not `gc` (the box of a truck).
 * - `width`: optional `[u, hw]` points where the half width changes along the body (cab narrower than box).
 * - `extras`: geometry added on top: `taxiSign`, `lightBar`, `chassis`, `roofRails`, `wedding` (rings on the roof,
 *   ribbons over the bonnet in the look's accent, flowers: wedding.js).
 * - `near`, `mid`: numbers of a level (build.js `LOD_DEFS`) this body has its own of.
 * - `build`: the body is not a lofted car but made by this builder of `special.js` (motorcycles, working machines,
 *   coaches); the shape parameters above then only feed the shader (lamps, plates) and the wheels. `wx`: lateral
 *   position of the wheels where it is not at the sides; `tandem`: a second rear axle `TANDEM` behind the first.
 */

/** Material codes of the vehicle geometry (low 4 bits of the vertex code). */
export const MAT = Object.freeze({
  PAINT: 0,
  GLASS: 1,
  TRIM: 2,
  CHROME: 3,
  TYRE: 4,
  RIM: 5,
  UNDER: 6,
  BEACON: 7,
  SIGN: 8,
  CARGO: 9,
  PLATE: 10,
  HANDLE: 11,
  /** The second colour of the look (`accent`), plain: no lamps, no door gaps. */
  ACCENT: 12,
  /** ... and fixed colours of the same plain surface (a fraction tells them apart in the shader). */
  SKIN: 12 + 1 / 16,
  WHITE: 12 + 2 / 16,
  YELLOW: 12 + 3 / 16,
  SHIRT: 12 + 4 / 16,
  RED: 12 + 5 / 16,
  ALU: 12 + 6 / 16,
  /** Gilt: the rings on the roof of a wedding car. */
  GOLD: 12 + 7 / 16,
  /** Amber beacon (flashes with `LIGHTS.BEACON`). */
  AMBER: 13,
  /** Water thrown by a washing truck, drawn as drops while `LIGHTS.SPRAY` is set. */
  SPRAY: 14,
  /** Dark cloth: trousers, bristles. */
  CLOTH: 15,
});

/** Distance of the second rear axle of a three-axle truck behind the first, metres (wheels 5 and 6). */
export const TANDEM = 1.35;

/** Liveries (life.md §3.3). Index stored per instance. */
export const LIVERY = Object.freeze({
  NONE: 0,
  TAXI_CITY: 1, // white with a yellow stripe
  TAXI_YELLOW: 2, // wrapped fully yellow
  TAXI_STICKER: 3, // ordinary colour, a sticker and a roof lamp
  POLICE: 4,
  AMBULANCE: 5,
  CARSHARING: 6,
  PARCEL: 7,
  POST: 8,
});

/**
 * @typedef {Object} BodyDef
 * @property {string} id
 * @property {string} name Russian
 * @property {number} L @property {number} W @property {number} H metres
 * @property {number} wb wheelbase @property {number} fo front overhang
 * @property {number} rw wheel radius @property {number} ww tyre width @property {number} gc ground clearance
 * @property {number} hw half width of the body (W / 2 less the mirrors)
 * @property {number} roofW roof width as a fraction of the body width
 * @property {number} nose @property {number} tail plan radius of the corners
 * @property {number[][]} top silhouette `[u, y, crease?]`
 * @property {number[]} belt `[front, rear]`
 * @property {number[]} side `[u0, u1]` side glass
 * @property {number[][]} bp B-pillars `[u, width]`
 * @property {number[]} doors door gap positions (u)
 * @property {Object} lamps
 * @property {number[][]} [bottom] @property {number[][]} [width]
 * @property {string[]} [extras] @property {Object} [near] @property {Object} [mid]
 * @property {boolean} [cladding] black plastic arches and sills (crossovers)
 * @property {boolean} [old] an old car: solid paint of its years (`OLD_COLOURS`)
 * @property {boolean} [whip] a whip aerial on the wing instead of the fin on the roof (close-up level)
 * @property {boolean} [flaps] mud flaps behind the wheels (close-up level)
 * @property {string} cls class used by the shares: `car`, `van`, `truck`, `bus`, `moto`
 * @property {string} [build] builder of special.js @property {number} [wx] @property {boolean} [tandem]
 */

/**
 * Lamp layout shared by most cars: heights from the type's own numbers.
 * @returns {{head: number[], tail: number[], plateF: number, plateR: number, grille: number[], drl: number}}
 *   head `[y, halfHeight, x0, x1]`, tail the same, plate centres, grille `[y, halfHeight, halfWidth]`
 */
function lamps(headY, tailY, plateF, plateR, hw, o = {}) {
  return {
    head: [headY, o.headH || 0.055, o.headX0 || hw * 0.5, o.headX1 || hw * 0.93],
    tail: [tailY, o.tailH || 0.065, o.tailX0 || hw * 0.55, o.tailX1 || hw * 0.96],
    plateF,
    plateR,
    grille: [o.grilleY || headY - 0.1, o.grilleH || 0.09, o.grilleW || hw * 0.45],
  };
}

/** @type {BodyDef[]} */
export const BODY = [
  {
    id: 'sedan',
    name: 'седан',
    cls: 'car',
    L: 4.4,
    W: 1.72,
    H: 1.47,
    wb: 2.6,
    fo: 0.86,
    rw: 0.31,
    ww: 0.19,
    gc: 0.16,
    hw: 0.86,
    roofW: 0.78,
    nose: 0.42,
    tail: 0.34,
    top: [[0, 0.6], [0.1, 0.73], [0.5, 0.84], [1.42, 0.95, 1], [1.75, 1.22], [2.08, 1.43], [2.4, 1.47], [2.95, 1.45], [3.3, 1.3], [3.7, 1.02, 1], [4.2, 1.0], [4.33, 0.97], [4.4, 0.86]],
    belt: [0.97, 1.02],
    side: [1.55, 3.32],
    bp: [[2.52, 0.1]],
    doors: [1.5, 2.52, 3.45],
    lamps: lamps(0.73, 0.9, 0.42, 0.62, 0.86),
  },
  {
    id: 'hatch',
    name: 'хэтчбек',
    cls: 'car',
    L: 4.05,
    W: 1.7,
    H: 1.5,
    wb: 2.52,
    fo: 0.8,
    rw: 0.31,
    ww: 0.19,
    gc: 0.16,
    hw: 0.85,
    roofW: 0.8,
    nose: 0.42,
    tail: 0.28,
    top: [[0, 0.6], [0.1, 0.74], [0.48, 0.86], [1.3, 0.97, 1], [1.62, 1.25], [1.95, 1.46], [2.25, 1.5], [3.3, 1.47], [3.55, 1.38], [3.93, 1.06], [4.0, 1.0], [4.05, 0.9]],
    belt: [0.98, 1.04],
    side: [1.42, 3.36],
    bp: [[2.42, 0.1]],
    doors: [1.38, 2.42, 3.3],
    lamps: lamps(0.75, 1.0, 0.42, 0.72, 0.85, { tailH: 0.08 }),
  },
  {
    id: 'crossover',
    name: 'кроссовер',
    cls: 'car',
    L: 4.4,
    W: 1.82,
    H: 1.63,
    wb: 2.65,
    fo: 0.88,
    rw: 0.34,
    ww: 0.21,
    gc: 0.2,
    hw: 0.91,
    roofW: 0.8,
    nose: 0.4,
    tail: 0.3,
    top: [[0, 0.72], [0.1, 0.86], [0.55, 0.99], [1.42, 1.09, 1], [1.75, 1.36], [2.08, 1.58], [2.4, 1.63], [3.65, 1.61], [3.9, 1.52], [4.3, 1.18], [4.37, 1.12], [4.4, 1.02]],
    belt: [1.09, 1.15],
    side: [1.55, 3.86],
    bp: [[2.55, 0.11], [3.5, 0.12]],
    doors: [1.52, 2.55, 3.5],
    lamps: lamps(0.86, 1.06, 0.48, 0.8, 0.91, { tailH: 0.07 }),
    cladding: true,
    extras: ['roofRails'],
  },
  {
    id: 'suv',
    name: 'внедорожник',
    cls: 'car',
    L: 4.9,
    W: 1.96,
    H: 1.8,
    wb: 2.85,
    fo: 0.95,
    rw: 0.38,
    ww: 0.24,
    gc: 0.22,
    hw: 0.98,
    roofW: 0.84,
    nose: 0.34,
    tail: 0.22,
    top: [[0, 0.82], [0.1, 0.99], [0.65, 1.12], [1.58, 1.2, 1], [1.9, 1.5], [2.22, 1.74], [2.55, 1.8], [4.45, 1.79], [4.65, 1.7], [4.84, 1.32], [4.88, 1.24], [4.9, 1.12]],
    belt: [1.2, 1.25],
    side: [1.7, 4.45],
    bp: [[2.78, 0.12], [3.85, 0.12]],
    doors: [1.65, 2.78, 3.85],
    lamps: lamps(0.97, 1.16, 0.55, 0.92, 0.98, { headH: 0.06, tailH: 0.08 }),
    extras: ['roofRails'],
  },
  {
    id: 'bigsedan',
    name: 'бизнес-седан',
    cls: 'car',
    L: 4.9,
    W: 1.86,
    H: 1.46,
    wb: 2.85,
    fo: 0.94,
    rw: 0.33,
    ww: 0.22,
    gc: 0.15,
    hw: 0.93,
    roofW: 0.76,
    nose: 0.4,
    tail: 0.34,
    top: [[0, 0.62], [0.1, 0.74], [0.6, 0.86], [1.66, 0.96, 1], [2.0, 1.22], [2.35, 1.42], [2.7, 1.46], [3.3, 1.44], [3.65, 1.28], [4.12, 1.03, 1], [4.72, 1.01], [4.83, 0.97], [4.9, 0.86]],
    belt: [0.98, 1.03],
    side: [1.78, 3.72],
    bp: [[2.85, 0.1]],
    doors: [1.72, 2.85, 3.85],
    lamps: lamps(0.74, 0.9, 0.42, 0.66, 0.93, { headH: 0.045 }),
  },
  {
    id: 'estate',
    name: 'универсал',
    cls: 'car',
    L: 4.55,
    W: 1.78,
    H: 1.52,
    wb: 2.65,
    fo: 0.88,
    rw: 0.32,
    ww: 0.2,
    gc: 0.16,
    hw: 0.89,
    roofW: 0.8,
    nose: 0.42,
    tail: 0.26,
    top: [[0, 0.62], [0.1, 0.75], [0.52, 0.87], [1.45, 0.97, 1], [1.78, 1.26], [2.1, 1.48], [2.4, 1.52], [4.1, 1.5], [4.3, 1.42], [4.5, 1.08], [4.55, 0.96]],
    belt: [0.99, 1.04],
    side: [1.58, 4.12],
    bp: [[2.6, 0.1], [3.62, 0.12]],
    doors: [1.53, 2.6, 3.6],
    lamps: lamps(0.75, 1.0, 0.42, 0.72, 0.89),
    extras: ['roofRails'],
  },
  {
    id: 'minivan',
    name: 'минивэн',
    cls: 'van',
    L: 4.95,
    W: 1.93,
    H: 1.93,
    wb: 3.0,
    fo: 0.95,
    rw: 0.34,
    ww: 0.22,
    gc: 0.18,
    hw: 0.965,
    roofW: 0.88,
    nose: 0.4,
    tail: 0.16,
    top: [[0, 0.8], [0.1, 0.95], [0.55, 1.06], [1.12, 1.13, 1], [1.45, 1.52], [1.78, 1.86], [2.1, 1.93], [4.78, 1.91], [4.9, 1.82], [4.95, 1.3]],
    belt: [1.13, 1.15],
    side: [1.25, 4.75],
    bp: [[2.22, 0.12], [3.55, 0.1]],
    doors: [1.2, 2.22, 3.55],
    lamps: lamps(0.93, 1.25, 0.45, 0.7, 0.965, { tailH: 0.12, tailX0: 0.78 }),
  },
  {
    id: 'van',
    name: 'фургон',
    cls: 'van',
    L: 5.9,
    W: 2.03,
    H: 2.6,
    wb: 3.66,
    fo: 0.94,
    rw: 0.36,
    ww: 0.22,
    gc: 0.2,
    hw: 1.0,
    roofW: 0.94,
    nose: 0.36,
    tail: 0.1,
    top: [[0, 0.86], [0.1, 1.0], [0.52, 1.12], [1.0, 1.2, 1], [1.38, 1.85], [1.72, 2.46], [1.98, 2.6], [5.84, 2.6], [5.9, 2.5]],
    belt: [1.2, 1.2],
    side: [1.12, 2.0],
    bp: [],
    doors: [1.08, 2.02, 2.85],
    lamps: lamps(0.95, 1.1, 0.42, 0.72, 1.0, { tailH: 0.16, tailX0: 0.86, headH: 0.07 }),
    extras: [],
  },
  {
    id: 'smallvan',
    name: 'каблучок',
    cls: 'van',
    L: 4.47,
    W: 1.75,
    H: 1.85,
    wb: 2.9,
    fo: 0.84,
    rw: 0.31,
    ww: 0.2,
    gc: 0.17,
    hw: 0.875,
    roofW: 0.9,
    nose: 0.38,
    tail: 0.14,
    top: [[0, 0.66], [0.1, 0.8], [0.52, 0.92], [1.3, 1.02, 1], [1.62, 1.42], [1.95, 1.78], [2.25, 1.85], [4.4, 1.83], [4.47, 1.62]],
    belt: [1.02, 1.04],
    side: [1.42, 2.55],
    bp: [],
    doors: [1.38, 2.6, 3.3],
    lamps: lamps(0.8, 1.1, 0.42, 0.66, 0.875, { tailH: 0.13, tailX0: 0.74 }),
  },
  {
    id: 'truck',
    name: 'грузовик',
    cls: 'truck',
    L: 7.5,
    W: 2.5,
    H: 3.4,
    wb: 4.2,
    fo: 1.25,
    rw: 0.47,
    ww: 0.3,
    gc: 0.32,
    hw: 1.25,
    roofW: 0.9,
    nose: 0.18,
    tail: 0.04,
    top: [[0, 1.1], [0.08, 1.32], [0.3, 1.55], [0.46, 1.72, 1], [0.66, 2.3], [0.84, 2.62], [1.0, 2.66], [1.86, 2.66], [1.92, 2.62], [2.02, 3.4, 1], [7.46, 3.4], [7.5, 3.36]],
    width: [[0, 1.15], [1.92, 1.15], [2.02, 1.25], [7.5, 1.25]],
    bottom: [[0, 0.52], [1.9, 0.52], [2.0, 1.12], [7.5, 1.12]],
    belt: [1.72, 1.72],
    side: [0.5, 1.82],
    bp: [],
    doors: [0.46, 1.86],
    lamps: lamps(0.82, 0.9, 0.62, 0.75, 1.15, { headX0: 0.72, headX1: 1.05, tailY: 0.9, tailX0: 0.85, tailX1: 1.18, grilleY: 1.3, grilleH: 0.25, grilleW: 0.7 }),
    extras: ['chassis'],
  },
  {
    id: 'gazelle',
    flaps: true,
    name: 'газель',
    cls: 'truck',
    L: 6.0,
    W: 2.1,
    H: 2.9,
    wb: 3.5,
    fo: 1.0,
    rw: 0.36,
    ww: 0.22,
    gc: 0.22,
    hw: 1.05,
    roofW: 0.86,
    nose: 0.34,
    tail: 0.04,
    top: [[0, 0.84], [0.1, 1.0], [0.5, 1.1], [0.96, 1.18, 1], [1.28, 1.62], [1.58, 2.04], [1.8, 2.14], [2.26, 2.14], [2.33, 2.1], [2.42, 2.9, 1], [5.96, 2.9], [6.0, 2.86]],
    width: [[0, 0.99], [2.33, 0.99], [2.42, 1.05], [6.0, 1.05]],
    bottom: [[0, 0.22], [2.3, 0.22], [2.4, 0.98], [6.0, 0.98]],
    belt: [1.18, 1.18],
    side: [1.08, 2.18],
    bp: [],
    doors: [1.02, 2.22],
    lamps: lamps(0.92, 0.85, 0.42, 0.75, 0.99, { tailX0: 0.78, tailY: 0.82 }),
    extras: ['chassis'],
  },
  {
    id: 'niva',
    flaps: true,
    name: 'нива',
    cls: 'car',
    L: 3.74,
    W: 1.68,
    H: 1.64,
    wb: 2.2,
    fo: 0.7,
    rw: 0.36,
    ww: 0.2,
    gc: 0.22,
    hw: 0.84,
    roofW: 0.86,
    nose: 0.16,
    tail: 0.12,
    top: [[0, 0.8], [0.06, 0.93], [0.5, 1.0], [1.04, 1.03, 1], [1.3, 1.36], [1.5, 1.6], [1.65, 1.64], [3.5, 1.62], [3.62, 1.5], [3.7, 1.32], [3.74, 1.05]],
    belt: [1.03, 1.04],
    side: [1.16, 3.42],
    bp: [[2.34, 0.1]],
    doors: [1.12, 2.34],
    lamps: lamps(0.84, 1.0, 0.5, 0.64, 0.84, { headX0: 0.5, headX1: 0.76, headH: 0.08, tailH: 0.09, grilleY: 0.86, grilleW: 0.38, grilleH: 0.07 }),
    cladding: true,
  },
  {
    id: 'citycar',
    name: 'малолитражка',
    cls: 'car',
    L: 3.6,
    W: 1.65,
    H: 1.5,
    wb: 2.4,
    fo: 0.64,
    rw: 0.29,
    ww: 0.18,
    gc: 0.15,
    hw: 0.825,
    roofW: 0.82,
    nose: 0.4,
    tail: 0.24,
    top: [[0, 0.6], [0.1, 0.74], [0.4, 0.86], [1.05, 0.97, 1], [1.35, 1.24], [1.65, 1.46], [1.95, 1.5], [3.12, 1.47], [3.32, 1.36], [3.52, 1.06], [3.57, 0.99], [3.6, 0.9]],
    belt: [0.98, 1.04],
    side: [1.16, 3.0],
    bp: [[2.08, 0.1]],
    doors: [1.12, 2.08, 2.95],
    lamps: lamps(0.75, 1.0, 0.42, 0.7, 0.825, { tailH: 0.08 }),
  },
];

/** Derived liveried types: same body, extra geometry. */
function derive(baseId, id, name, extras) {
  const base = BODY.find((b) => b.id === baseId);
  return { ...base, id, name, base: baseId, extras: [...(base.extras || []).filter((e) => e !== 'roofRails'), ...extras] };
}
BODY.push(derive('sedan', 'taxi', 'такси', ['taxiSign']));
BODY.push(derive('crossover', 'taxix', 'такси-кроссовер', ['taxiSign']));
BODY.push(derive('sedan', 'police', 'полиция', ['lightBar']));
BODY.push(derive('van', 'ambulance', 'скорая помощь', ['lightBar']));

/* The bodies made by special.js (life.md §3.1, §3.3). They follow the cars, so that the indices above stay. */
const NO_LAMP = { headX0: 0, headX1: 0.01, tailX0: 0, tailX1: 0.01, grilleY: -1, grilleH: 0.01, grilleW: 0 };
/** Numbers a body of special.js shares with the trucks: the shader reads them, the builder makes its own shape. */
function machine(o) {
  const h = o.H;
  return {
    cls: 'truck',
    hw: o.W / 2,
    roofW: 0.9,
    nose: 0.2,
    tail: 0.04,
    gc: 0.35,
    ww: 0.3,
    belt: [1.5, 1.5],
    side: [0.28, 1.6],
    bp: [],
    doors: [0.3, 1.72],
    // cab, then whatever the machine carries (`cabEnd` is the second crease)
    top: [[0, 1.15], [0.05, 1.35], [0.12, 1.5, 1], [0.3, 2.3], [0.5, 2.7], [1.95, 2.72, 1], [o.L, h]],
    ...o,
  };
}
const TRUCK_LAMPS = (hw) => lamps(0.85, 0.78, 0.6, 0.62, hw, { headX0: hw * 0.55, headX1: hw * 0.86, headH: 0.08, tailX0: hw * 0.62, tailX1: hw * 0.92, tailH: 0.08, grilleY: 1.2, grilleH: 0.14, grilleW: hw * 0.6 });
BODY.push(
  {
    ...machine({ id: 'moto', name: 'мотоцикл', build: 'motorcycle', cls: 'moto', L: 2.1, W: 0.8, H: 1.65, wb: 1.42, fo: 0.32, rw: 0.31, ww: 0.14, wx: 0 }),
    nose: 0.05,
    tail: 0.05,
    top: [[0, 0.6], [0.3, 0.9, 1], [0.5, 1.1], [1.0, 1.1], [2.1, 0.9]],
    belt: [0.95, 0.95],
    side: [0.4, 0.5],
    doors: [],
    lamps: lamps(0.92, 0.87, -1, 0.58, 0.4, { ...NO_LAMP, headX0: 0, headX1: 0.06, headH: 0.07, tailX0: 0, tailX1: 0.03, tailH: 0.035 }),
  },
  {
    ...machine({ id: 'moped', name: 'мопед курьера', build: 'moped', cls: 'moto', L: 1.85, W: 0.72, H: 1.66, wb: 1.28, fo: 0.27, rw: 0.23, ww: 0.12, wx: 0 }),
    nose: 0.05,
    tail: 0.05,
    top: [[0, 0.6], [0.3, 0.9, 1], [0.5, 1.1], [1.0, 1.1], [1.85, 0.9]],
    belt: [0.95, 0.95],
    side: [0.4, 0.5],
    doors: [],
    lamps: lamps(0.96, 0.64, -1, 0.48, 0.36, { ...NO_LAMP, headX0: 0, headX1: 0.05, headH: 0.05, tailX0: 0, tailX1: 0.03, tailH: 0.035 }),
  },
  { ...machine({ id: 'washer', name: 'поливомоечная машина', build: 'washer', L: 8.2, W: 2.5, H: 3.1, wb: 3.85, fo: 1.3, rw: 0.5, tandem: true }), lamps: TRUCK_LAMPS(1.19) },
  { ...machine({ id: 'plough', name: 'снегоуборочная машина', build: 'plough', L: 9.1, W: 2.5, H: 2.95, wb: 3.85, fo: 2.25, rw: 0.5, tandem: true, cabAt: 0.95 }), lamps: TRUCK_LAMPS(1.19) },
  {
    ...machine({ id: 'sweeper', name: 'подметальная машина', build: 'sweeper', L: 4.5, W: 1.7, H: 2.2, wb: 2.0, fo: 1.15, rw: 0.36, ww: 0.24 }),
    top: [[0, 0.85], [0.04, 0.98], [0.1, 1.05, 1], [0.24, 1.7], [0.5, 2.05], [1.5, 2.05, 1], [4.5, 2.2]],
    belt: [1.05, 1.05],
    side: [0.2, 1.36],
    doors: [0.22, 1.42],
    lamps: lamps(0.72, 0.78, 0.5, 0.6, 0.81, { headX0: 0.5, headX1: 0.72, headH: 0.06, tailX0: 0.5, tailX1: 0.74, grilleY: -1, grilleH: 0.01, grilleW: 0 }),
  },
  { ...machine({ id: 'refuse', name: 'мусоровоз', build: 'refuse', L: 8.0, W: 2.5, H: 3.4, wb: 4.3, fo: 1.3, rw: 0.5 }), lamps: TRUCK_LAMPS(1.19) },
  { ...machine({ id: 'firetruck', name: 'пожарная машина', build: 'fire', L: 8.0, W: 2.5, H: 3.25, wb: 3.9, fo: 1.35, rw: 0.5, tandem: true }), lamps: TRUCK_LAMPS(1.2) },
  {
    ...machine({ id: 'coach', name: 'туристический автобус', build: 'coach', cls: 'bus', L: 12.2, W: 2.55, H: 3.62, wb: 6.3, fo: 2.75, rw: 0.5 }),
    roofW: 0.93,
    nose: 0.32,
    tail: 0.16,
    gc: 0.32,
    top: [[0, 0.95], [0.05, 1.2], [0.1, 1.32, 1], [0.32, 2.5], [0.62, 3.4], [0.95, 3.58], [2.0, 3.62], [11.9, 3.6], [12.15, 3.45], [12.2, 3.2]],
    belt: [1.62, 1.62],
    side: [0.75, 11.75],
    bp: [[1.95, 0.12], [5.1, 0.1], [8.3, 0.1]],
    doors: [0.7, 1.9, 6.9],
    lamps: lamps(0.8, 1.1, 0.5, 0.85, 1.275, { headX0: 0.72, headX1: 1.1, headH: 0.075, tailX0: 0.98, tailX1: 1.2, tailH: 0.22, grilleY: 0.6, grilleH: 0.04, grilleW: 0.5 }),
  },
  {
    ...machine({ id: 'citytour', name: 'двухэтажный экскурсионный автобус', build: 'tour', cls: 'bus', L: 10.9, W: 2.55, H: 4.1, wb: 5.6, fo: 2.5, rw: 0.48 }),
    nose: 0.14,
    tail: 0.02,
    top: [[0, 1.0], [0.04, 1.05, 1], [0.1, 2.1], [0.4, 4.1], [10.9, 4.1]],
    belt: [1.05, 1.05],
    side: [0.2, 10.7],
    doors: [],
    lamps: lamps(0.72, 0.8, 0.45, 0.6, 1.275, { headX0: 0.72, headX1: 1.08, headH: 0.08, tailX0: 0.95, tailX1: 1.2, tailH: 0.16, grilleY: -1, grilleH: 0.01, grilleW: 0 }),
  },
);
/* The wedding cars (life.md §3.3): a large sedan and the stretch limousine, 8.5-10 x 1.9 x 1.5 m: the same sedan cut
   behind the front doors and let out by `STRETCH` metres. Both wear rings, ribbons and flowers. */
const STRETCH = 4.05;
{
  const base = BODY.find((b) => b.id === 'bigsedan');
  // (every body of a level is drawn with the vertex count of the largest: these pay for what they wear)
  const thrift = { arch: 6, wheelSegs: 12 };
  BODY.push({ ...base, id: 'wedcar', name: 'свадебная машина', extras: ['wedding'], near: thrift });
  const far = (u) => (u > 3 ? u + STRETCH : u);
  BODY.push({
    ...base,
    id: 'limo',
    name: 'свадебный лимузин',
    L: base.L + STRETCH,
    W: 1.92,
    H: 1.5,
    hw: 0.96,
    wb: base.wb + STRETCH,
    top: base.top.map(([u, y, k]) => [far(u), u > 2 && u < 4 ? y + 0.03 : y, ...(k ? [k] : [])]),
    side: [base.side[0], far(base.side[1])],
    // the front doors, two long panes of the saloon, the rear doors
    bp: [[2.95, 0.13], [6.72, 0.13], [4.85, 0.09]],
    doors: [1.72, 2.95, far(base.doors[2])],
    extras: ['wedding'],
    near: { ...thrift, step: 1.9, nose: [0, 0.25, 0.55, 0.8, 1] },
    mid: { step: 3.4 },
  });
}
/* An old Zhiguli now and then (life.md §3.1): the classic three-box saloon of the 1980s, upright and square, solid
   paint, a whip aerial on the wing and mud flaps. It comes last, so that the indices above stay. */
BODY.push({
  id: 'zhiguli',
  name: 'старые «Жигули»',
  cls: 'car',
  L: 4.14,
  W: 1.62,
  H: 1.44,
  wb: 2.42,
  fo: 0.64,
  rw: 0.288,
  ww: 0.175,
  gc: 0.17,
  hw: 0.8,
  roofW: 0.83,
  nose: 0.1,
  tail: 0.09,
  top: [[0, 0.7], [0.04, 0.84], [0.3, 0.885], [1.2, 0.915, 1], [1.45, 1.2], [1.66, 1.4], [1.85, 1.44], [2.72, 1.435], [2.9, 1.36], [3.27, 0.97, 1], [4.0, 0.95], [4.1, 0.93], [4.14, 0.84]],
  belt: [0.92, 0.95],
  side: [1.28, 3.2],
  bp: [[2.2, 0.09]],
  doors: [1.22, 2.2, 3.1],
  lamps: lamps(0.72, 0.77, 0.45, 0.77, 0.8, { headH: 0.065, headX0: 0.43, headX1: 0.74, tailH: 0.075, tailX0: 0.4, tailX1: 0.77, grilleY: 0.72, grilleH: 0.065, grilleW: 0.4 }),
  old: true,
  whip: true,
  flaps: true,
});
Object.freeze(BODY);

/** Index of a body type by id. @type {Readonly<Record<string, number>>} */
export const BODY_INDEX = Object.freeze(Object.fromEntries(BODY.map((b, i) => [b.id, i])));

/** Number of body types. */
export const BODY_COUNT = BODY.length;

/**
 * Shares of moving light vehicles on tier A and B streets by day (life.md §3.1), percent. City cars are a
 * third of the hatchbacks, the Niva 1 in 25 crossovers; van rows split between panel vans and box GAZelles.
 */
export const MOVING_SHARES = Object.freeze({
  sedan: 25.2,
  zhiguli: 0.8,
  hatch: 8,
  citycar: 4,
  crossover: 28.8,
  niva: 1.2,
  suv: 9,
  bigsedan: 8,
  estate: 3,
  minivan: 3,
  van: 3.5,
  gazelle: 2.5,
  smallvan: 2,
  truck: 1,
});

/** Parked rows: the same mix without the trucks (life.md §3.1). */
export const PARKED_SHARES = Object.freeze({ ...MOVING_SHARES, truck: 0, gazelle: 1.2, van: 2.5 });

/**
 * Colours (life.md §3.2): weight per group and the hexes to pick from.
 * @type {ReadonlyArray<{w: number, hex: number[], name: string}>}
 */
export const COLOURS = Object.freeze([
  { name: 'white', w: 24, hex: [0xf1f2f0, 0xe8e9e6] },
  { name: 'grey', w: 16, hex: [0x474b50, 0x5f6368, 0x6e7276] },
  { name: 'silver', w: 13, hex: [0xb4b7ba, 0x9ea2a6] },
  { name: 'black', w: 21, hex: [0x0e0f11, 0x1a1b1e] },
  { name: 'blue', w: 8, hex: [0x1e2f4f, 0x2b4c7e, 0x3c6ea5] },
  { name: 'red', w: 5, hex: [0x9e1b1e, 0x6b1420] },
  { name: 'brown', w: 5, hex: [0x5a4636, 0x8c7b66, 0xb8a88e] },
  { name: 'green', w: 2.5, hex: [0x2f4a3a, 0x4b5d3c] },
  { name: 'orange', w: 1.5, hex: [0xd9531e, 0xe0b01c] },
  { name: 'other', w: 4, hex: [0x6fa8c8, 0x2e8c8c, 0x4d3b6b] },
]);

/** The solid paints of an old Zhiguli [E]: white, beige, cherry, the blues and greens of its years, red. */
export const OLD_COLOURS = Object.freeze([0xe9e7dd, 0xe9e7dd, 0xcbb994, 0x6e1218, 0x23466e, 0x1f5a52, 0x2f4a3a, 0xa41e1c, 0x8f9aa0]);

const COLOUR_W = COLOURS.map((c) => c.w);
const WHITE = 0;
const BLACK = 3;

/** Livery colours (life.md §3.3). */
export const LIVERY_COLOURS = Object.freeze({
  taxiStripe: 0xffd400,
  taxiYellow: 0xf7c600,
  police: 0x1d3f9a,
  ambulanceRed: 0xd0181c,
  ambulanceYellow: 0xe6e32a,
  carsharing: [0x19b5c8, 0xff6b1a, 0x5b3fd6],
  parcel: [0x005bff, 0xa6119f, 0x1ab248, 0xffcc00, 0x2d8b4e],
  post: 0x0055a6,
  /** Municipal machines (washers, ploughs, sweepers). */
  works: 0xf26b1d,
  fire: 0xc8201e,
  tour: 0xd5111e,
  tourYellow: 0xffd400,
  /** Backpack boxes and coats of the food couriers: yellow, red, green. */
  courier: [0xffdd2d, 0xff335f, 0x21a038],
  coach: [0xf1f2f0, 0xf1f2f0, 0xb4b7ba, 0x7b1a1a, 0x1e2f4f],
  /** Ribbons of the wedding cars: red, pink, gold, blue, white. */
  ribbon: [0xb3141f, 0xe58aae, 0xd9a72c, 0x5f8fd0, 0xf4f1ea],
  refuse: [0xf1f2f0, 0x2f8f4e, 0x3c7a45],
});

/**
 * @typedef {Object} VehicleLook
 * @property {number} type index into BODY
 * @property {number} colour 0xRRGGBB (sRGB) of the paint
 * @property {number} accent 0xRRGGBB of the livery's second colour (0 when none)
 * @property {number} livery LIVERY.*
 * @property {boolean} metallic
 * @property {number} dirt 0..1
 * @property {boolean} beacon flashing lights on the roof
 */

function pickWeighted(rng, table) {
  let total = 0;
  for (const k in table) total += table[k];
  let x = rng.next() * total;
  for (const k in table) {
    x -= table[k];
    if (x < 0) return k;
  }
  return Object.keys(table)[0];
}

/**
 * A paint colour from the table of life.md §3.2, with the rules for vans (60 % white) and for large sedans and
 * SUVs (40 % black).
 * @param {import('../../core/rng.js').Rng} rng
 * @param {string} bodyId
 * @returns {number} 0xRRGGBB
 */
export function pickColour(rng, bodyId) {
  const cls = BODY[BODY_INDEX[bodyId]] ? BODY[BODY_INDEX[bodyId]].cls : 'car';
  if (BODY[BODY_INDEX[bodyId]] && BODY[BODY_INDEX[bodyId]].old) return OLD_COLOURS[rng.int(0, OLD_COLOURS.length - 1)];
  let g;
  if ((cls === 'van' || cls === 'truck') && bodyId !== 'minivan' && rng.next() < 0.6) g = WHITE;
  else if ((bodyId === 'bigsedan' || bodyId === 'suv') && rng.next() < 0.4) g = BLACK;
  else g = rng.weighted(COLOUR_W);
  const hex = COLOURS[g].hex;
  return hex[rng.int(0, hex.length - 1)];
}

/**
 * Dirt on the body for the day of the year (life.md §3.2): from 1 November to 31 March and after rain, 80 % of
 * cars carry road dirt; in summer 30 % a pale dust film.
 * @param {import('../../core/rng.js').Rng} rng @param {number} dayOfYear @param {number} wetness 0..1
 * @returns {number} 0..1 (above 0.5 is the dark winter film)
 */
export function pickDirt(rng, dayOfYear, wetness = 0) {
  const winter = dayOfYear >= 305 || dayOfYear <= 90;
  if (winter || wetness > 0.5) return rng.next() < 0.8 ? 0.55 + rng.next() * 0.45 : rng.next() * 0.2;
  return rng.next() < 0.3 ? 0.1 + rng.next() * 0.3 : rng.next() * 0.08;
}

/**
 * Share of taxis among moving cars at an hour (life.md §3.1): 12–18 % by day, about 60 % from 00:00 to 05:00.
 * @param {number} hour 0..24
 */
export function taxiShare(hour) {
  const h = ((hour % 24) + 24) % 24;
  if (h < 5) return 0.6;
  if (h < 6.5) return 0.6 - ((h - 5) / 1.5) * 0.45;
  if (h >= 22) return 0.15 + ((h - 22) / 2) * 0.45;
  return 0.15;
}

/** A patrol car standing on its post: the same car as the one that drives by, the light bar dark. */
export function policeLook(rng, day = 172, wetness = 0) {
  return {
    type: BODY_INDEX.police,
    colour: 0xf1f2f0,
    accent: LIVERY_COLOURS.police,
    livery: LIVERY.POLICE,
    metallic: false,
    dirt: pickDirt(rng, day, wetness),
    beacon: false,
  };
}

/**
 * Choose a moving vehicle.
 * @param {import('../../core/rng.js').Rng} rng
 * @param {{hour?: number, dayOfYear?: number, wetness?: number, tier?: string, nevsky?: boolean}} [opts]
 *   `tier` of the street (street.md §2.1) where it appears; no box trucks in daytime on Nevsky
 * @returns {VehicleLook}
 */
export function pickMovingVehicle(rng, opts = {}) {
  const hour = opts.hour !== undefined ? opts.hour : 13;
  const day = opts.dayOfYear || 172;
  const look = { type: 0, colour: 0xb4b7ba, accent: 0, livery: LIVERY.NONE, metallic: true, dirt: 0, beacon: false };
  const u = rng.next();
  if (u < 0.006) {
    // a patrol car (life.md §3.3: one passes a tier A point every 10-15 min)
    look.type = BODY_INDEX.police;
    look.colour = 0xf1f2f0;
    look.livery = LIVERY.POLICE;
    look.accent = LIVERY_COLOURS.police;
    look.metallic = false;
    look.beacon = rng.next() < 0.25;
  } else if (u < 0.01) {
    look.type = BODY_INDEX.ambulance;
    const yellow = rng.next() < 0.15;
    look.colour = yellow ? LIVERY_COLOURS.ambulanceYellow : 0xf1f2f0;
    look.livery = LIVERY.AMBULANCE;
    look.accent = LIVERY_COLOURS.ambulanceRed;
    look.metallic = false;
    look.beacon = rng.next() < 0.5;
  } else if (u < 0.03 && hour >= 7 && day >= 121 && day <= 273 && (opts.wetness || 0) < 0.35) {
    // May to September, in the dry: motorcycles 1 %, mopeds of the food couriers 1 % (life.md §3.1)
    return cycle(look, rng, u < 0.02 || hour < 9 ? 'moto' : 'moped');
  } else if (u >= 0.03 && u < 0.03 + 0.007 * coachSeason(day) && (opts.tier === 'A' || opts.tier === 'B') && hour >= 8 && hour < 21) {
    // a tourist coach on its way between the sights (life.md §3.3)
    return coach(look, rng, day, opts.wetness || 0);
  } else if (rng.next() < taxiShare(hour)) {
    // 7 in 10 taxis are small sedans; of 100: 50 city livery, 15 fully yellow, 35 any colour with a sticker
    look.type = rng.next() < 0.7 ? BODY_INDEX.taxi : BODY_INDEX.taxix;
    const l = rng.next();
    if (l < 0.5) {
      look.livery = LIVERY.TAXI_CITY;
      look.colour = 0xf1f2f0;
      look.accent = LIVERY_COLOURS.taxiStripe;
      look.metallic = false;
    } else if (l < 0.65) {
      look.livery = LIVERY.TAXI_YELLOW;
      look.colour = LIVERY_COLOURS.taxiYellow;
      look.metallic = false;
    } else {
      look.livery = LIVERY.TAXI_STICKER;
      look.colour = pickColour(rng, 'sedan');
      look.accent = LIVERY_COLOURS.taxiStripe;
      look.metallic = rng.next() < 0.7;
    }
  } else {
    const shares = { ...MOVING_SHARES };
    if (opts.nevsky && hour >= 10 && hour < 22) shares.truck = 0; // none in the daytime on N1
    if (hour >= 5 && hour < 10) shares.truck *= 3; // shops are supplied in the morning
    const id = pickWeighted(rng, shares);
    look.type = BODY_INDEX[id];
    look.colour = pickColour(rng, id);
    look.metallic = rng.next() < 0.7 && BODY[look.type].cls === 'car' && !BODY[look.type].old;
    const cls = BODY[look.type].cls;
    if ((id === 'van' || id === 'smallvan' || id === 'gazelle') && hour >= 8 && hour < 21 && rng.next() < 0.35) {
      look.livery = LIVERY.PARCEL;
      look.colour = 0xf1f2f0;
      look.accent = rng.pick(LIVERY_COLOURS.parcel);
      look.metallic = false;
    } else if ((id === 'van' || id === 'gazelle') && rng.next() < 0.03) {
      look.livery = LIVERY.POST;
      look.colour = LIVERY_COLOURS.post;
      look.accent = 0xf4f4f2;
      look.metallic = false;
    } else if (cls === 'car' && (id === 'sedan' || id === 'crossover') && rng.next() < 0.04) {
      look.livery = LIVERY.CARSHARING;
      look.colour = 0xf1f2f0;
      look.accent = rng.pick(LIVERY_COLOURS.carsharing);
      look.metallic = false;
    }
  }
  look.dirt = pickDirt(rng, day, opts.wetness || 0);
  return look;
}

/**
 * An ambulance (2 in 3) or a patrol car on a call: light bar flashing (life.md §3.3: an ambulance passes a
 * tier B point with its siren every 15-25 min by day).
 * @param {import('../../core/rng.js').Rng} rng
 * @param {{dayOfYear?: number, wetness?: number}} [opts]
 * @returns {VehicleLook}
 */
export function pickUrgentVehicle(rng, opts = {}) {
  const look = { type: 0, colour: 0xf1f2f0, accent: 0, livery: LIVERY.NONE, metallic: false, dirt: 0, beacon: true };
  if (rng.next() < 0.67) {
    look.type = BODY_INDEX.ambulance;
    if (rng.next() < 0.15) look.colour = LIVERY_COLOURS.ambulanceYellow;
    look.livery = LIVERY.AMBULANCE;
    look.accent = LIVERY_COLOURS.ambulanceRed;
  } else {
    look.type = BODY_INDEX.police;
    look.livery = LIVERY.POLICE;
    look.accent = LIVERY_COLOURS.police;
  }
  look.dirt = pickDirt(rng, opts.dayOfYear || 172, opts.wetness || 0);
  return look;
}

/** Colours of motorcycles: black, red, blue, white, green, orange. */
const MOTO_COLOURS = [0x0e0f11, 0x0e0f11, 0x9e1b1e, 0x2b4c7e, 0xf1f2f0, 0x2f4a3a, 0xd9531e];
/** ... and the jackets of their riders. */
const JACKETS = [0x0e0f11, 0x0e0f11, 0x1a1b1e, 0x474b50, 0x9e1b1e, 0x1e2f4f];

function cycle(look, rng, id) {
  look.type = BODY_INDEX[id];
  if (id === 'moped') {
    look.colour = rng.next() < 0.6 ? 0xf1f2f0 : 0x1a1b1e;
    look.accent = rng.pick(LIVERY_COLOURS.courier);
  } else {
    look.colour = rng.pick(MOTO_COLOURS);
    look.accent = rng.pick(JACKETS);
  }
  look.metallic = false;
  look.dirt = rng.next() * 0.1;
  return look;
}

/** Season factor of the tourist coaches, 0..1: June to August full, a fifth in the winter, more over New Year. */
export function coachSeason(day) {
  if (day <= 8 || day >= 360) return 0.5;
  if (day < 105 || day > 305) return 0.2;
  if (day < 135) return 0.2 + ((day - 105) / 30) * 0.6;
  if (day > 258) return 1 - ((day - 258) / 47) * 0.8;
  return day < 150 ? 0.8 : 1;
}

function coach(look, rng, day, wetness) {
  look.type = BODY_INDEX.coach;
  look.colour = rng.pick(LIVERY_COLOURS.coach);
  look.accent = 0;
  look.metallic = rng.next() < 0.4;
  look.dirt = pickDirt(rng, day, wetness) * 0.6;
  return look;
}

/**
 * A tourist coach waiting by one of the sights (`coachRows` in traffic/parked.js).
 * @param {import('../../core/rng.js').Rng} rng @param {{dayOfYear?: number}} [opts] @returns {VehicleLook}
 */
export function pickCoach(rng, opts = {}) {
  return coach({ type: 0, colour: 0, accent: 0, livery: LIVERY.NONE, metallic: false, dirt: 0, beacon: false }, rng, opts.dayOfYear || 172, 0);
}

/**
 * A car of a wedding party waiting at the kerb (life.md §3.3): the limousine white, the sedans white or black, clean,
 * in ribbons.
 * @param {import('../../core/rng.js').Rng} rng @param {'limo'|'wedcar'} id @returns {VehicleLook}
 */
export function pickWeddingCar(rng, id) {
  const white = rng.next() < 0.6 || id === 'limo';
  const colour = white ? 0xf1f2f0 : 0x0e0f11;
  // (white ribbons do not show on a white car)
  const ribbons = LIVERY_COLOURS.ribbon;
  const accent = ribbons[Math.min(ribbons.length - 1, Math.floor(rng.next() * (ribbons.length - (white ? 1 : 0))))];
  return { type: BODY_INDEX[id], colour, accent, livery: LIVERY.NONE, metallic: !white, dirt: 0, beacon: false };
}

/**
 * A working machine, a fire engine or the sightseeing bus in its livery (traffic/roles.js, life.md §3.3).
 * @param {import('../../core/rng.js').Rng} rng
 * @param {'washer'|'plough'|'sweeper'|'refuse'|'firetruck'|'citytour'} id body
 * @param {{dayOfYear?: number, wetness?: number}} [opts]
 * @returns {VehicleLook}
 */
export function pickRoleVehicle(rng, id, opts = {}) {
  const look = { type: BODY_INDEX[id], colour: LIVERY_COLOURS.works, accent: 0xf1f2f0, livery: LIVERY.NONE, metallic: false, dirt: 0, beacon: true };
  if (id === 'refuse') {
    if (rng.next() < 0.6) look.colour = 0xf1f2f0;
    look.accent = rng.pick(LIVERY_COLOURS.refuse);
    look.beacon = false;
  } else if (id === 'firetruck') look.colour = LIVERY_COLOURS.fire;
  else if (id === 'citytour') {
    look.colour = LIVERY_COLOURS.tour;
    look.accent = LIVERY_COLOURS.tourYellow;
    look.beacon = false;
  } else if (id === 'plough') look.accent = LIVERY_COLOURS.works;
  look.dirt = pickDirt(rng, opts.dayOfYear || 172, opts.wetness || 0) * (id === 'citytour' ? 0.3 : 0.7);
  return look;
}

/**
 * A taxi waiting on a rank (by a station, on a square): parked, the roof lamp lit.
 * @param {import('../../core/rng.js').Rng} rng
 * @param {{dayOfYear?: number}} [opts]
 * @returns {VehicleLook}
 */
export function pickRankTaxi(rng, opts = {}) {
  const look = { type: 0, colour: 0xf1f2f0, accent: LIVERY_COLOURS.taxiStripe, livery: LIVERY.TAXI_CITY, metallic: false, dirt: 0, beacon: false };
  look.type = rng.next() < 0.7 ? BODY_INDEX.taxi : BODY_INDEX.taxix;
  const l = rng.next();
  if (l >= 0.5 && l < 0.65) {
    look.livery = LIVERY.TAXI_YELLOW;
    look.colour = LIVERY_COLOURS.taxiYellow;
    look.accent = 0;
  } else if (l >= 0.65) {
    look.livery = LIVERY.TAXI_STICKER;
    look.colour = pickColour(rng, 'sedan');
    look.metallic = rng.next() < 0.7;
  }
  look.dirt = pickDirt(rng, opts.dayOfYear || 172, 0);
  return look;
}

/**
 * Choose a parked vehicle (the same mix without taxis and service vehicles; 1 in 30 is a car-sharing car on
 * tier B and C streets, life.md §3.3).
 * @param {import('../../core/rng.js').Rng} rng
 * @param {{dayOfYear?: number, tier?: string}} [opts]
 * @returns {VehicleLook}
 */
export function pickParkedVehicle(rng, opts = {}) {
  const look = { type: 0, colour: 0xb4b7ba, accent: 0, livery: LIVERY.NONE, metallic: true, dirt: 0, beacon: false };
  const id = pickWeighted(rng, PARKED_SHARES);
  look.type = BODY_INDEX[id];
  look.colour = pickColour(rng, id);
  look.metallic = rng.next() < 0.7 && BODY[look.type].cls === 'car' && !BODY[look.type].old;
  if ((opts.tier === 'B' || opts.tier === 'C') && (id === 'sedan' || id === 'crossover') && rng.next() < 0.08) {
    look.livery = LIVERY.CARSHARING;
    look.colour = 0xf1f2f0;
    look.accent = rng.pick(LIVERY_COLOURS.carsharing);
    look.metallic = false;
  } else if ((id === 'van' || id === 'smallvan') && rng.next() < 0.2) {
    look.livery = LIVERY.PARCEL;
    look.colour = 0xf1f2f0;
    look.accent = rng.pick(LIVERY_COLOURS.parcel);
    look.metallic = false;
  }
  look.dirt = pickDirt(rng, opts.dayOfYear || 172, 0);
  return look;
}

/** Front axle position along the body (z in the body frame). */
export function frontAxleZ(b) {
  return b.fo - b.L / 2;
}

/** Rear axle position along the body (z in the body frame). */
export function rearAxleZ(b) {
  return b.fo + b.wb - b.L / 2;
}

/** Lateral position of the wheel centres (x, right side). */
export function wheelX(b) {
  if (b.wx !== undefined) return b.wx;
  const hwAtAxle = b.width ? b.width[0][1] : b.hw;
  return Math.min(hwAtAxle, b.hw) - b.ww / 2 - 0.03;
}
