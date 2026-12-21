/**
 * Public transport of Saint Petersburg: the vehicle models in service, their sections, doors, axles and bogies,
 * the liveries and the route boards (life.md §4.1-4.3, README rule 27). Pure data and small pure helpers; no
 * three.js, safe in workers.
 *
 * A vehicle is a chain of rigid *sections* joined by bellows. Every section has two *reference points* that lie
 * on the path the front of the vehicle has driven (trail.js): for a rigid bus its two axles, for an articulated
 * bus the front axle and the pivot, for a tram the bogies (one under each joint and one at each end, like a
 * Jacobs-bogie car), so that the wheels of a tram are always on the rails and every joint is shared exactly by
 * its two sections.
 *
 * Section frame (the geometry of build.js): x right (doors on +x, the right side), y up from the road, z from
 * the front of the section (`-L/2`) to its rear (`+L/2`), the vehicle faces -Z. Numbers of the definitions
 * below are measured from the FRONT of the section (0 .. L) and converted by `sectionInfo`.
 *
 * ```js
 * const m = MODELS[MODEL_INDEX.vityaz];        // { id, mode, name, sections, gap, ... }
 * const info = modelInfo(m);                   // total length, reference points, part type ids
 * const look = pickLivery(m, rng);             // { livery, c1, c2, roofWhite }
 * ```
 */

/** Material codes of the vertices (build.js) read by the shaders of render.js. */
export const MAT = Object.freeze({
  BODY: 0, // painted body; the shader turns the window band into glass and paints liveries, lamps, boards
  MIRROR: 1, // the glass of a mirror head
  TRIM: 2, // black rubber and plastic: bumpers, arch liners, gaskets
  METAL: 3, // grey roof equipment, pole bases, pantograph, bogie frames
  UNDER: 4, // underside
  TYRE: 5,
  RIM: 6,
  DOOR: 7, // door leaf: livery below, glass above; slides open in the vertex shader
  PORTAL: 8, // the opening behind a door: the interior seen from outside
  BELLOWS: 9, // the rubber concertina between sections; bends in the vertex shader
  ROOFBOX: 10, // roof equipment painted in the roof colour of the livery
  POLE: 11, // trolley poles
  FIGURE: 12, // a person at the doors: clothes
  SKIN: 13,
  STEEL: 14, // tram wheels and rails-side parts
  END: 15, // inner end wall at a joint (dark)
  HOUSING: 16, // moulded plastic of a mirror head: dark with a soft sheen
});

/** Liveries (render.js paints them from the section coordinates). */
export const LIVERY = Object.freeze({
  BUS: 0, // turquoise all over, black bumpers and arches (life.md 4.1)
  EBUS: 1, // the same layout, electric bus colours
  TROLLEY_A: 2, // blue body, white roof and roof boxes
  TROLLEY_B: 3, // blue below the sills, white window band and roof
  TRAM_MODERN: 4, // white with red front mask, red skirt and red door leaves
  TRAM_OLD: 5, // red up to the sills, cream window band and roof
  TRAM_OLD_B: 6, // white with a red skirt and a red stripe under the windows
  RETRO: 7, // deep green below the windows, beige band and roof, cream whisker on the front
});

/** Colours of life.md §4.1 (sRGB hex; the hex values there are estimates that may be tuned by eye). */
export const COLOURS = Object.freeze({
  bus: 0x1f9aa6,
  busShade: 0x17808b,
  ebusBlue: 0x2b6fc2,
  ebusGreen: 0x7bc043,
  trolley: 0x1c6db5,
  white: 0xf1f1ee,
  tramWhite: 0xf2f2f0,
  tramRed: 0xc8102e,
  oldRed: 0xb3202a,
  cream: 0xede6d2,
  oldWhite: 0xebebe6,
  retroGreen: 0x1e5e50,
  retroBeige: 0xe6dcc2,
});

/** Tram route lamps (life.md §4.3): left = palette[n mod 5], right = palette[floor(n / 5) mod 5]. */
export const ROUTE_LAMP_PALETTE = Object.freeze([0xffffff, 0x2f6bff, 0xff2a2a, 0x22c55e, 0xffa51f]);

/** Route lamp palette indices of a route number: `[left, right]`. */
export function routeLamps(ref) {
  const n = parseInt(String(ref).replace(/\D+/g, ''), 10);
  const k = Number.isFinite(n) ? n : 0;
  return [k % 5, Math.floor(k / 5) % 5];
}

/** Movement numbers per mode (life.md §4.5): cruise m/s, acceleration, braking, curve lateral acceleration. */
export const MOTION = Object.freeze({
  bus: Object.freeze({ cruise: 11.5, accel: 0.9, brake: 1.1, lat: 1.2, dwell: [15, 25], dwellBusy: [25, 40] }),
  trolleybus: Object.freeze({ cruise: 10.5, accel: 1.0, brake: 1.1, lat: 1.1, dwell: [15, 25], dwellBusy: [25, 40] }),
  tram: Object.freeze({ cruise: 10.0, accel: 1.1, brake: 1.2, lat: 0.6, dwell: [15, 30], dwellBusy: [20, 35] }),
});

/** Contact wire height above the roadway (street.md §6.5) and the trolley pole numbers (life.md §4.6). */
export const WIRE = Object.freeze({ height: 5.8, poleLength: 6.1, tipSpacing: 0.52, baseSpacing: 0.62, maxSide: 4.5 });

/**
 * @typedef {Object} SectionDef measured from the front of the section
 * @property {number} L length of the body
 * @property {'cab'|'joint'|'rear'|'both'} [front] what the front end is: the driver's cab, a joint, or
 *   for a single vehicle `'cab'` with `rear: 'rear'`
 * @property {'rear'|'joint'} [rear]
 * @property {Array<[number, number]>} doors right side: `[z0, z1]` of each door opening
 * @property {number[]} [axles] buses: axle positions
 * @property {number[]} [roof] roof equipment: `[z0, z1, halfWidth, height, painted (1) or grey (0)]`, flat list of 5
 * @property {number} [pole] trolleybus: z of the pole base on this section
 * @property {boolean} [panto] tram: the pantograph is on this section (at its middle)
 */

/**
 * @typedef {Object} ModelDef
 * @property {string} id
 * @property {'bus'|'trolleybus'|'tram'} mode
 * @property {string} name Russian
 * @property {number} weight fleet share within its mode (life.md §4.2 counts)
 * @property {number} hw half width
 * @property {number} H height of the body at the roof edge (without roof equipment)
 * @property {number} floor floor height at the doors
 * @property {number} winB @property {number} winT window band, bottom and top
 * @property {number} pillar pitch of the window pillars
 * @property {number} rw wheel radius (buses)
 * @property {number} gap length of a joint (bellows) between sections
 * @property {number} frontRef distance from the front of the vehicle to the first reference point
 * @property {number} rearRef distance from the rear of the vehicle to the last reference point
 * @property {{r: number, rake: number, ws: number, board: [number, number, number], lamp: [number, number, number, number], round: number}} nose
 *   plan corner radius, set-back of the roof edge over the windscreen, windscreen bottom, board `[y0, y1, halfWidth]`,
 *   headlamps `[y, halfHeight, x0, x1]`, `round` 1 for round lamps
 * @property {number} tailR plan corner radius at the rear
 * @property {'white'|'amber'} led colour of the route boards
 * @property {boolean} [retro] only on the retro routes
 * @property {boolean} [electric] battery bus (no gas fairing)
 * @property {SectionDef[]} sections
 */

const bus = (o) => ({ mode: 'bus', hw: 1.25, floor: 0.36, rw: 0.48, gap: 0.6, tailR: 0.22, pillar: 1.42, ...o });
const trolley = (o) => ({ mode: 'trolleybus', hw: 1.25, floor: 0.37, rw: 0.5, gap: 0.6, tailR: 0.22, pillar: 1.42, ...o });
const tram = (o) => ({ mode: 'tram', hw: 1.25, rw: 0.33, gap: 0.4, tailR: 0.5, pillar: 1.25, ...o });

/** Gas cylinders of a city bus: a long fairing over the front two thirds of the roof (life.md 4.1). */
const GAS = (L) => [0.7, L * 0.68, 0.98, 0.3, 1];

/**
 * The models in service (life.md §4.2). Doors and axles from the front of each section.
 * @type {ReadonlyArray<ModelDef>}
 */
export const MODELS = Object.freeze([
  bus({
    id: 'liaz5292',
    name: 'ЛиАЗ-5292',
    weight: 5,
    H: 2.9,
    winB: 1.02,
    winT: 2.36,
    led: 'white',
    frontRef: 2.62,
    rearRef: 3.18,
    nose: { r: 0.24, rake: 0.16, ws: 0.92, board: [2.42, 2.7, 0.86], lamp: [0.62, 0.1, 0.72, 1.12], round: 0 },
    sections: [{ L: 12.4, front: 'cab', rear: 'rear', doors: [[0.72, 1.95], [4.55, 5.8], [9.85, 11.05]], axles: [2.62, 9.22], roof: [...GAS(12.4), 10.2, 11.9, 0.7, 0.32, 1] }],
  }),
  bus({
    id: 'maz203',
    name: 'МАЗ-203',
    weight: 3,
    H: 2.95,
    winB: 1.0,
    winT: 2.4,
    led: 'amber',
    frontRef: 2.72,
    rearRef: 3.0,
    nose: { r: 0.32, rake: 0.26, ws: 0.98, board: [2.46, 2.74, 0.84], lamp: [0.6, 0.11, 0.7, 1.1], round: 0 },
    sections: [{ L: 12.0, front: 'cab', rear: 'rear', doors: [[0.7, 1.95], [4.6, 5.85], [9.65, 10.85]], axles: [2.72, 9.0], roof: [...GAS(12.0), 9.8, 11.6, 0.7, 0.34, 1] }],
  }),
  bus({
    id: 'liaz4292',
    name: 'ЛиАЗ-4292',
    weight: 1.2,
    H: 2.88,
    winB: 1.02,
    winT: 2.34,
    led: 'white',
    frontRef: 2.35,
    rearRef: 2.6,
    nose: { r: 0.26, rake: 0.18, ws: 0.94, board: [2.4, 2.68, 0.8], lamp: [0.62, 0.1, 0.7, 1.1], round: 0 },
    sections: [{ L: 9.5, front: 'cab', rear: 'rear', doors: [[0.7, 1.75], [3.8, 5.05]], axles: [2.35, 6.9], roof: [0.7, 6.2, 0.95, 0.3, 1] }],
  }),
  bus({
    id: 'liaz6213',
    name: 'ЛиАЗ-6213',
    weight: 1.6,
    H: 2.9,
    winB: 1.02,
    winT: 2.36,
    led: 'white',
    frontRef: 2.62,
    rearRef: 1.8,
    nose: { r: 0.24, rake: 0.16, ws: 0.92, board: [2.42, 2.7, 0.86], lamp: [0.62, 0.1, 0.72, 1.12], round: 0 },
    sections: [
      { L: 11.2, front: 'cab', rear: 'joint', doors: [[0.72, 1.95], [4.2, 5.45], [9.5, 10.75]], axles: [2.62, 8.62], roof: [0.7, 7.4, 0.98, 0.3, 1] },
      { L: 6.2, front: 'joint', rear: 'rear', doors: [[0.5, 1.75]], axles: [4.4], roof: [0.6, 3.6, 0.9, 0.3, 1, 4.9, 5.9, 0.7, 0.3, 1] },
    ],
  }),
  bus({
    id: 'ebus',
    name: 'электробус',
    weight: 0.9,
    electric: true,
    H: 2.95,
    winB: 1.0,
    winT: 2.38,
    led: 'white',
    frontRef: 2.62,
    rearRef: 3.18,
    nose: { r: 0.3, rake: 0.22, ws: 0.9, board: [2.44, 2.72, 0.86], lamp: [0.6, 0.09, 0.74, 1.12], round: 0 },
    sections: [{ L: 12.2, front: 'cab', rear: 'rear', doors: [[0.72, 1.95], [4.55, 5.8], [9.7, 10.92]], axles: [2.62, 9.02], roof: [0.9, 3.4, 0.95, 0.34, 1, 6.6, 10.8, 0.95, 0.34, 1] }],
  }),
  trolley({
    id: 'vmz5298',
    name: 'ВМЗ-5298.01 «Авангард»',
    weight: 2.5,
    H: 3.0,
    winB: 1.04,
    winT: 2.42,
    led: 'amber',
    frontRef: 2.75,
    rearRef: 3.2,
    nose: { r: 0.3, rake: 0.22, ws: 0.95, board: [2.5, 2.78, 0.86], lamp: [0.62, 0.1, 0.72, 1.12], round: 0 },
    sections: [{ L: 12.95, front: 'cab', rear: 'rear', doors: [[0.75, 2.05], [4.95, 6.25], [9.95, 11.25]], axles: [2.75, 8.75], roof: [0.6, 3.3, 0.95, 0.34, 1, 9.2, 12.4, 0.95, 0.32, 1], pole: 7.4 }],
  }),
  trolley({
    id: 'trolza5265',
    name: 'Тролза-5265 «Мегаполис»',
    weight: 1.9,
    H: 3.08,
    winB: 1.0,
    winT: 2.48,
    led: 'amber',
    frontRef: 2.65,
    rearRef: 3.05,
    nose: { r: 0.46, rake: 0.38, ws: 0.88, board: [2.56, 2.84, 0.82], lamp: [0.64, 0.12, 0.7, 1.14], round: 0 },
    sections: [{ L: 12.3, front: 'cab', rear: 'rear', doors: [[0.75, 2.05], [4.7, 6.0], [9.4, 10.7]], axles: [2.65, 8.55], roof: [0.7, 3.4, 1.0, 0.36, 1, 8.8, 11.8, 1.0, 0.34, 1], pole: 7.0 }],
  }),
  trolley({
    id: 'bkm321',
    name: 'БКМ-321',
    weight: 2.3,
    H: 3.02,
    winB: 1.0,
    winT: 2.44,
    led: 'white',
    frontRef: 2.6,
    rearRef: 3.0,
    nose: { r: 0.28, rake: 0.42, ws: 0.9, board: [2.52, 2.8, 0.84], lamp: [0.58, 0.08, 0.68, 1.14], round: 0 },
    sections: [{ L: 12.1, front: 'cab', rear: 'rear', doors: [[0.72, 2.0], [4.6, 5.9], [9.3, 10.6]], axles: [2.6, 8.4], roof: [0.7, 3.2, 0.95, 0.34, 1, 8.7, 11.6, 0.95, 0.32, 1], pole: 6.9 }],
  }),
  trolley({
    id: 'vmz6215',
    name: 'ВМЗ-6215 «Премьер»',
    weight: 0.43,
    H: 3.0,
    winB: 1.04,
    winT: 2.42,
    led: 'amber',
    frontRef: 2.75,
    rearRef: 2.1,
    nose: { r: 0.3, rake: 0.22, ws: 0.95, board: [2.5, 2.78, 0.86], lamp: [0.62, 0.1, 0.72, 1.12], round: 0 },
    sections: [
      { L: 11.4, front: 'cab', rear: 'joint', doors: [[0.75, 2.05], [4.3, 5.6], [9.6, 10.9]], axles: [2.75, 8.75], roof: [0.6, 3.4, 0.95, 0.34, 1] },
      { L: 6.7, front: 'joint', rear: 'rear', doors: [[0.5, 1.8]], axles: [4.6], roof: [3.0, 6.2, 0.95, 0.32, 1], pole: 1.4 },
    ],
  }),
  tram({
    id: 'vityaz',
    name: '71-931М «Витязь-М»',
    weight: 1.15,
    H: 3.22,
    floor: 0.37,
    winB: 0.98,
    winT: 2.4,
    led: 'white',
    frontRef: 3.0,
    rearRef: 3.0,
    nose: { r: 0.95, rake: 0.5, ws: 0.98, board: [2.6, 2.9, 0.78], lamp: [0.78, 0.08, 0.58, 1.02], round: 0 },
    tailR: 0.85,
    sections: [
      { L: 9.4, front: 'cab', rear: 'joint', doors: [[1.15, 1.88], [5.0, 6.3]], roof: [2.2, 5.4, 0.9, 0.34, 0, 6.2, 8.6, 0.8, 0.3, 0] },
      { L: 7.9, front: 'joint', rear: 'joint', doors: [[3.3, 4.6]], roof: [0.8, 2.6, 0.8, 0.3, 0, 5.4, 7.2, 0.8, 0.3, 0], panto: true },
      { L: 9.4, front: 'joint', rear: 'rear', doors: [[1.6, 2.9], [4.9, 6.2], [7.6, 8.33]], roof: [1.0, 3.9, 0.9, 0.34, 0] },
    ],
  }),
  tram({
    id: 'bogatyr',
    name: '71-923М «Богатырь-М»',
    weight: 1.41,
    H: 3.3,
    floor: 0.37,
    winB: 1.0,
    winT: 2.45,
    led: 'amber',
    frontRef: 3.0,
    rearRef: 3.0,
    nose: { r: 0.62, rake: 0.36, ws: 1.0, board: [2.66, 2.96, 0.8], lamp: [0.8, 0.09, 0.62, 1.04], round: 0 },
    tailR: 0.6,
    sections: [
      { L: 9.6, front: 'cab', rear: 'joint', doors: [[1.2, 2.5], [5.4, 6.7]], roof: [2.4, 6.2, 0.9, 0.36, 0] },
      { L: 7.0, front: 'joint', rear: 'joint', doors: [[2.85, 4.15]], roof: [0.8, 2.4, 0.8, 0.3, 0, 4.8, 6.4, 0.8, 0.3, 0], panto: true },
      { L: 9.6, front: 'joint', rear: 'rear', doors: [[1.6, 2.9], [5.6, 6.9]], roof: [1.2, 5.6, 0.9, 0.36, 0] },
    ],
  }),
  tram({
    id: 'nevsky',
    name: '71-932 «Невский»',
    weight: 0.61,
    H: 3.3,
    floor: 0.37,
    winB: 1.0,
    winT: 2.45,
    led: 'amber',
    frontRef: 3.0,
    rearRef: 3.0,
    nose: { r: 0.7, rake: 0.42, ws: 1.0, board: [2.66, 2.96, 0.8], lamp: [0.8, 0.09, 0.6, 1.04], round: 0 },
    tailR: 0.65,
    sections: [
      { L: 10.8, front: 'cab', rear: 'joint', doors: [[1.2, 2.5], [5.6, 6.9]], roof: [2.6, 6.8, 0.9, 0.36, 0], panto: true },
      { L: 10.8, front: 'joint', rear: 'rear', doors: [[2.4, 3.7], [6.8, 8.1]], roof: [1.4, 5.6, 0.9, 0.36, 0] },
    ],
  }),
  tram({
    id: 'lvs86',
    name: 'ЛВС-86',
    weight: 1.11,
    H: 2.98,
    floor: 0.9,
    winB: 1.58,
    winT: 2.6,
    pillar: 1.12,
    led: 'amber',
    frontRef: 2.4,
    rearRef: 2.4,
    nose: { r: 0.16, rake: 0.12, ws: 1.25, board: [2.66, 2.88, 0.7], lamp: [1.02, 0.09, 0.72, 1.0], round: 1 },
    tailR: 0.16,
    sections: [
      { L: 11.0, front: 'cab', rear: 'joint', doors: [[3.7, 5.0], [7.8, 9.1]], roof: [3.4, 6.4, 0.8, 0.3, 0], panto: true },
      { L: 11.0, front: 'joint', rear: 'rear', doors: [[1.9, 3.2], [5.6, 6.9]], roof: [6.0, 7.8, 0.7, 0.26, 0] },
    ],
  }),
  tram({
    id: 'lm99',
    name: 'ЛМ-99',
    weight: 0.58,
    H: 2.96,
    floor: 0.86,
    winB: 1.55,
    winT: 2.58,
    pillar: 1.2,
    led: 'amber',
    frontRef: 3.7,
    rearRef: 3.7,
    nose: { r: 0.72, rake: 0.3, ws: 1.2, board: [2.64, 2.86, 0.72], lamp: [1.0, 0.1, 0.66, 0.98], round: 1 },
    tailR: 0.7,
    sections: [{ L: 15.3, front: 'cab', rear: 'rear', doors: [[0.75, 1.95], [6.95, 8.25], [12.55, 13.75]], roof: [5.0, 9.0, 0.85, 0.3, 0], panto: true }],
  }),
  tram({
    id: 'lm2008',
    name: 'ЛМ-2008',
    weight: 2.15,
    H: 3.0,
    floor: 0.88,
    winB: 1.52,
    winT: 2.6,
    pillar: 1.24,
    led: 'amber',
    frontRef: 3.8,
    rearRef: 3.8,
    nose: { r: 0.34, rake: 0.2, ws: 1.18, board: [2.66, 2.9, 0.76], lamp: [1.0, 0.09, 0.7, 1.02], round: 0 },
    tailR: 0.34,
    sections: [{ L: 16.7, front: 'cab', rear: 'rear', doors: [[0.75, 1.95], [7.65, 8.95], [13.9, 15.1]], roof: [5.6, 10.6, 0.85, 0.3, 0], panto: true }],
  }),
  tram({
    id: 'dostoevsky',
    name: '71-431Р «Достоевский»',
    weight: 0.42,
    retro: true,
    H: 3.34,
    floor: 0.37,
    winB: 1.06,
    winT: 2.45,
    pillar: 1.05,
    led: 'white',
    frontRef: 3.1,
    rearRef: 3.1,
    nose: { r: 0.85, rake: 0.36, ws: 1.08, board: [2.68, 2.98, 0.72], lamp: [0.82, 0.1, 0.62, 0.86], round: 1 },
    tailR: 0.85,
    sections: [
      { L: 9.6, front: 'cab', rear: 'joint', doors: [[1.2, 2.5], [5.6, 6.9]], roof: [2.6, 6.6, 0.9, 0.34, 1] },
      { L: 6.95, front: 'joint', rear: 'joint', doors: [[2.8, 4.1]], roof: [0.9, 2.4, 0.8, 0.3, 1, 4.6, 6.1, 0.8, 0.3, 1], panto: true },
      { L: 9.6, front: 'joint', rear: 'rear', doors: [[2.6, 3.9]], roof: [1.2, 5.8, 0.9, 0.34, 1] },
    ],
  }),
  tram({
    id: 'dovlatov',
    name: '71-421Р «Довлатов»',
    weight: 0.34,
    retro: true,
    H: 3.34,
    floor: 0.37,
    winB: 1.06,
    winT: 2.45,
    pillar: 1.05,
    led: 'white',
    frontRef: 3.1,
    rearRef: 3.1,
    nose: { r: 0.85, rake: 0.36, ws: 1.08, board: [2.68, 2.98, 0.72], lamp: [0.82, 0.1, 0.62, 0.86], round: 1 },
    tailR: 0.85,
    sections: [
      { L: 9.7, front: 'cab', rear: 'joint', doors: [[1.2, 2.5], [5.7, 7.0]], roof: [2.6, 6.8, 0.9, 0.34, 1], panto: true },
      { L: 9.7, front: 'joint', rear: 'rear', doors: [[2.4, 3.7], [6.4, 7.7]], roof: [1.4, 5.8, 0.9, 0.34, 1] },
    ],
  }),
]);

/** Index of a model by id. */
export const MODEL_INDEX = Object.freeze(Object.fromEntries(MODELS.map((m, i) => [m.id, i])));

/**
 * One part type per section of every model, in model order: the body types of the batch (render.js).
 * `PART_TYPES[k] = { model, section }`.
 */
export const SECTION_TYPES = Object.freeze(
  MODELS.flatMap((m, mi) => m.sections.map((s, si) => Object.freeze({ model: mi, section: si }))),
);

/** First section type of each model: `SECTION_BASE[modelIndex] + sectionIndex`. */
export const SECTION_BASE = Object.freeze(
  MODELS.reduce((acc, m, i) => {
    acc.push(i === 0 ? 0 : acc[i - 1] + MODELS[i - 1].sections.length);
    return acc;
  }, []),
);

/** Small parts (the second batch of render.js): bellows, tram bogie, trolley pole, pantographs, a person. */
export const PART = Object.freeze({ BELLOWS: 0, BELLOWS_LOW: 1, BOGIE: 2, POLE: 3, PANTO: 4, PANTO_DIAMOND: 5, FIGURE: 6 });
export const PART_COUNT = 7;

/**
 * Derived numbers of a model: length, reference points of each section along the vehicle and in section
 * coordinates (centred: z from -L/2 to +L/2), the chord between them, and where the joints are.
 * @param {ModelDef} m
 * @returns {{length: number, sections: Array<{L: number, at: number, refA: number, refB: number, chord: number, type: number}>, joints: number[], bogies: number[]}}
 *   `at`: distance from the vehicle front to the section front; `refA` / `refB`: centred section z of the two
 *   reference points; `joints`: distances of the pivots from the vehicle front; `bogies` (trams): distances of
 *   the bogies from the front.
 */
export function modelInfo(m) {
  const mi = MODELS.indexOf(m);
  const n = m.sections.length;
  let at = 0;
  const sections = [];
  const joints = [];
  for (let i = 0; i < n; i++) {
    const s = m.sections[i];
    // front reference: the first axle / bogie of the vehicle, or the pivot in the middle of the joint ahead;
    // rear reference: the pivot in the middle of the joint behind, or the last axle / bogie. Buses take the
    // end references from their axles.
    const ax = s.axles || [];
    const a = i === 0 ? (ax.length ? ax[0] : m.frontRef) : -m.gap / 2;
    const b = i === n - 1 ? (ax.length ? ax[ax.length - 1] : s.L - m.rearRef) : s.L + m.gap / 2;
    sections.push({ L: s.L, at, refA: a - s.L / 2, refB: b - s.L / 2, chord: b - a, type: (mi >= 0 ? SECTION_BASE[mi] : 0) + i });
    if (i < n - 1) joints.push(at + s.L + m.gap / 2);
    at += s.L + (i < n - 1 ? m.gap : 0);
  }
  const bogies = m.mode === 'tram' ? [m.frontRef, ...joints, at - m.rearRef] : [];
  return { length: at, sections, joints, bogies };
}

/**
 * Livery of a vehicle (life.md 4.1): layout and the two colours as sRGB hex.
 * @param {ModelDef} m
 * @param {() => number} rnd uniform [0, 1)
 * @returns {{livery: number, c1: number, c2: number}}
 */
export function pickLivery(m, rnd) {
  const u = rnd();
  if (m.mode === 'bus') {
    if (m.electric) return { livery: LIVERY.EBUS, c1: u < 0.6 ? COLOURS.ebusBlue : COLOURS.ebusGreen, c2: COLOURS.white };
    // turquoise, the roof turquoise or white
    return { livery: LIVERY.BUS, c1: COLOURS.bus, c2: u < 0.7 ? COLOURS.bus : COLOURS.white };
  }
  if (m.mode === 'trolleybus') return { livery: u < 0.5 ? LIVERY.TROLLEY_A : LIVERY.TROLLEY_B, c1: COLOURS.trolley, c2: COLOURS.white };
  if (m.retro) return { livery: LIVERY.RETRO, c1: COLOURS.retroGreen, c2: COLOURS.retroBeige };
  if (m.floor < 0.5) return { livery: LIVERY.TRAM_MODERN, c1: COLOURS.tramWhite, c2: COLOURS.tramRed };
  return u < 0.6 ? { livery: LIVERY.TRAM_OLD, c1: COLOURS.oldRed, c2: COLOURS.cream } : { livery: LIVERY.TRAM_OLD_B, c1: COLOURS.oldWhite, c2: COLOURS.oldRed };
}

/** Lines that run the retro trams (life.md 4.4: 3, 6, 16, 40) and the tourist tram. */
export const RETRO_ROUTES = Object.freeze(['3', '6', '16', '40', 'Т1', 'T1']);

/**
 * Choose a model for a vehicle of a route.
 * @param {'bus'|'trolleybus'|'tram'} mode
 * @param {string} ref route number
 * @param {number} u uniform [0, 1)
 * @param {{busy?: boolean}} [opts] busy: the route runs on a main street (articulated buses more likely)
 * @returns {number} model index
 */
export function pickModel(mode, ref, u, opts = {}) {
  const retroRoute = mode === 'tram' && RETRO_ROUTES.includes(String(ref));
  const tourist = retroRoute && /^[ТT]/.test(String(ref));
  let total = 0;
  const w = MODELS.map((m) => {
    if (m.mode !== mode) return 0;
    let k = m.weight;
    if (m.retro) k = retroRoute ? (tourist ? 10 : 2.2) : 0;
    if (m.id === 'liaz6213' || m.id === 'vmz6215') k *= opts.busy ? 1.6 : 0.4;
    total += k;
    return k;
  });
  let x = u * total;
  for (let i = 0; i < w.length; i++) {
    x -= w[i];
    if (x < 0 && w[i] > 0) return i;
  }
  return MODELS.findIndex((m) => m.mode === mode);
}

/* -------------------------------------------------------------------------------------- route boards */

const ABBREV = [
  [/станция метро/gi, 'СТ. М.'],
  [/площадь/gi, 'ПЛ.'],
  [/проспект/gi, 'ПР.'],
  [/улица/gi, 'УЛ.'],
  [/набережная/gi, 'НАБ.'],
  [/переулок/gi, 'ПЕР.'],
  [/бульвар/gi, 'БУЛЬВ.'],
  [/конечная станция/gi, ''],
  [/[«»"]/g, ''],
];

/**
 * The destination as the LED board shows it: capitals, the usual abbreviations, at most `max` characters.
 * @param {string} name terminus name (route `to`, or the end of the route name)
 * @param {number} [max]
 */
export function boardText(name, max = 26) {
  let t = String(name || '').trim();
  for (const [re, s] of ABBREV) t = t.replace(re, s);
  t = t.replace(/\s+/g, ' ').trim().toUpperCase();
  if (t.length > max) {
    const cut = t.lastIndexOf(' ', max);
    t = (cut > 8 ? t.slice(0, cut) : t.slice(0, max)).replace(/[,.\s]+$/, '');
  }
  return t;
}

/** The terminus of a route: `to`, else the part of the name after "=>". */
export function destinationOf(route) {
  if (route.to) return route.to;
  const m = /=>\s*(.+)$/.exec(route.name || '');
  return m ? m[1] : '';
}

/** Russian name of a mode, for hints: `{ nom, acc }` (nominative and accusative). */
export const MODE_NAMES = Object.freeze({
  bus: Object.freeze({ nom: 'автобус', acc: 'автобус', short: 'Автобус' }),
  trolleybus: Object.freeze({ nom: 'троллейбус', acc: 'троллейбус', short: 'Троллейбус' }),
  tram: Object.freeze({ nom: 'трамвай', acc: 'трамвай', short: 'Трамвай' }),
});

/** sRGB hex to linear floats into `out` at `o`. */
export function hexToLinear(hex, out, o = 0) {
  for (let c = 0; c < 3; c++) {
    const v = ((hex >> (16 - 8 * c)) & 255) / 255;
    out[o + c] = v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  }
  return out;
}
