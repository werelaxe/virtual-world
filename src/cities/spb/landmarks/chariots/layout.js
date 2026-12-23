/**
 * Where the sculpture of the three chariot monuments stands: the arch of the General Staff, the Narva Gate, the
 * Alexandrinsky Theatre. The buildings (`general-staff/arch.js`, `narva-gate.js`, `alexandrinsky-theatre.js`) build the
 * pedestals to these numbers, the models `general-staff-chariot.js`, `general-staff-arms.js`, `narva-gate-group.js`,
 * `narva-gate-statues.js` and `alexandrinsky-apollo.js` put the sculpts on them. Measured on photographs of the fronts
 * [E, ±0.3 m] unless a source is named; the dossier is docs/style/landmarks.md §3.3, §4.3, §4.6.
 *
 * Every list is in the frame of its building (+z out of the front). A figure is `{ name, at, yaw, mirror, s }`: the baked
 * sculpt, its place, the turn (degrees, + to the viewer's right), the mirrored twin, the scale; `roll` tilts a relief on its wall.
 */
const D = Math.PI / 180;

/** A point `(x, z)` of the frame `{ e, n, facing }` on the map. */
export const onMap = (b, x, z) => ({ e: b.e + z * Math.sin(b.facing * D) - x * Math.cos(b.facing * D), n: b.n + z * Math.cos(b.facing * D) + x * Math.sin(b.facing * D) });

/** Both halves of a symmetrical group: `list` stands on the viewer's right, its mirrored twins on the left. */
const pair = (list) => list.flatMap((q) => [q, { ...q, at: [-q.at[0], q.at[1], q.at[2]], yaw: -(q.yaw || 0), mirror: !q.mirror }]);

/* ------------------------------------------------------------------------------- the General Staff arch */

/** The frame of general-staff.js on the map (its `meta.at` in metres). */
export const STAFF = { e: 84.76, n: -106.87, facing: 324, axis: 1.5, front: 6.7, attic: 26.95 };
/**
 * Black-green sheet copper as it photographs against the yellow wall: a dull green-brown in which every form is seen, not a black
 * cut-out. The front looks north and is lit by the sky alone for most of the day, so the colour is that of the shade.
 */
export const STAFF_COPPER = '#838462';
/** The stepped pedestal of the group on the attic: a low step nearly as wide as the attic, the block on it (its front, its depth). */
export const STAFF_BASE = { low: { w: 25.3, h: 0.6 }, top: { w: 16.7, h: 1.0 }, rise: 0.33, front: 6.65, d: 8.05 };
/** The origin of the group (between the forehand of the horses), from the axis of the arch. */
export const STAFF_GROUP = { y: STAFF.attic + STAFF_BASE.low.h + STAFF_BASE.top.h, z: 5.1 };
/** The height of the pitched top of the pedestal at `x` over its edge: the middle of the group stands higher. */
const rise = (x) => STAFF_BASE.rise * (1 - (2 * Math.abs(x)) / STAFF_BASE.top.w) + 0.02;
const k = 1.0, c = 1.15, car = 1.2, S_CAR = -3.1;
/**
 * Six horses abreast, 15 m from warrior to warrior and 10 m high with the standard [K]; the sizes of the horses, the car and Glory
 * to one another are measured on the photograph of the front (`c`, `car` against `k`).
 */
export const STAFF_TEAM = pair([
  { name: 'staff-inner', at: [1.5, rise(1.5), 0], yaw: 8, s: k },
  { name: 'staff-middle', at: [3.15, rise(3.15), 0], yaw: 12, s: k },
  { name: 'staff-outer', at: [4.8, rise(4.8), 0], yaw: 9, s: k },
]);
export const STAFF_CAR = [
  { name: 'staff-car', at: [0, rise(1), S_CAR], s: car },
  { name: 'staff-glory', at: [0, 3.1 * car + rise(1), S_CAR - 0.1], s: c },
];
/** The two leaders are two men, not one man and his reflection; the right one was sculpted facing the other way. */
export const STAFF_LEADERS = [
  { name: 'staff-leader-left', at: [-6.7, rise(6.7), 0.6], s: 1.13 },
  { name: 'staff-leader-right', at: [6.7, rise(6.7), 0.6], s: 1.13, mirror: true },
];

/** The piers of the arch: their middle from the axis, width, the front of the mass under the columns, its top, the columns from the middle. */
export const PIER = { x: 10.85, w: 4.2, front: 1.73, plinth: 10.05, col: 1.45 };
/** The pedestal of a warrior between the columns, and of the great trophy before the pier. */
export const WARRIOR_PED = { w: 1.4, d: 1.25, h: 1.1 };
export const TROPHY_PED = { w: 2.06, d: 1.4, h: 4.55 };
/** The niche of a trophy in each wall of the passage: its sill, width, height, depth. */
export const PASSAGE_NICHE = { y: 3.38, w: 2.4, h: 4.75, d: 1.15 };
/** From the axis of the arch and the wall plane: warriors, trophies, spandrels, and the trophies in the passage. */
export const STAFF_ARMS = [
  { name: 'staff-young', at: [-PIER.x - 0.1, PIER.plinth + WARRIOR_PED.h, 0.8], s: 1.07 },
  { name: 'staff-old', at: [PIER.x + 0.05, PIER.plinth + WARRIOR_PED.h, 0.8], s: 1.07 },
  { name: 'staff-trophy', at: [-PIER.x, TROPHY_PED.h, PIER.front + 0.66], s: 1.03 },
  { name: 'staff-trophy', at: [PIER.x, TROPHY_PED.h, PIER.front + 0.66], s: 1.03, mirror: true },
  { name: 'staff-spray', at: [-PIER.x, 16.2, 0.22], s: 1.12 },
  { name: 'staff-spray', at: [PIER.x, 16.2, 0.22], s: 1.12, mirror: true },
  { name: 'staff-spandrel', at: [-7.25, 16.3, 0.45], s: 1.11 },
  { name: 'staff-spandrel', at: [7.25, 16.3, 0.45], s: 1.11, mirror: true },
  // in the niches of the passage, 5.5 m behind the front
  { name: 'staff-trophy', at: [-8.5 - 0.62, PASSAGE_NICHE.y + 1.1, -5.475], yaw: 90, s: 0.9 },
  { name: 'staff-trophy', at: [8.5 + 0.62, PASSAGE_NICHE.y + 1.1, -5.475], yaw: -90, s: 0.9, mirror: true },
  // in the spandrels of the back, over the court between the two arches
  { name: 'staff-spray', at: [9.1, 15.4, -10.95 - 0.22], yaw: 180, roll: 28, s: 1.05 },
  { name: 'staff-spray', at: [-9.1, 15.4, -10.95 - 0.22], yaw: 180, roll: -28, s: 1.05, mirror: true },
  // and over the second arch, seen through the first one from the square
  { name: 'staff-spray', at: [-7.0, 15.05, -31.97], roll: -30, s: 1.05 },
  { name: 'staff-spray', at: [6.2, 15.05, -31.97], roll: 30, s: 1.05, mirror: true },
];

/* ---------------------------------------------------------------------------------------- the Narva Gate */

export const NARVA = { e: -2337.37, n: -4243.23, facing: 155 };
/** The copper of the statues: the green of the gate, a shade lighter where the weather gets at it. */
export const NARVA_GREEN = '#73A080';
/**
 * The gate, metres: half width and half depth of the core, the arch, the stylobate, the columns (`colX` on the faces, `flankZ`
 * on the flanks, `stand` = their axes before the wall), entablature, attic; the pedestals of the warriors and the geniuses.
 * The depth is measured on an oblique photograph with a camera solved from fourteen points of the gate (5 pixels of 1280 off).
 */
export const NARVA_GATE = (() => {
  const g = {
    hw: 12.05, hd: 4.0, span: 8.9, spring: 9.95, base: 1.5, colH: 14.4, colD: 1.5, colX: [6.45, 11.0], flankZ: 2.6, stand: 1.35, ent: 3.1, attic: 5.2, atticW: 12.25,
    warrior: { x: 8.72, z: 0.85, w: 1.8, d: 1.8, h: 1.85 }, geniusAt: [6.45, 11.35],
  };
  g.colTop = g.base + g.colH;
  g.entTop = g.colTop + g.ent;
  g.top = g.entTop + g.attic;
  g.geniusY = g.entTop + 0.5;
  g.geniusZ = g.hd + g.stand - 0.2;
  return g;
})();
/** The low arched plinth of the horses on the roof: half an ellipse forward of a straight back. */
export const NARVA_BASE = { r: 6.2, d: 1.9, back: 4.4, z: 1.0, y: NARVA_GATE.top + 1.08 };
const n = 0.92;
const N_CAR = { y: 0.3, z: -3.5, floor: 2.0 * 1.22 + 0.3 };
/** The origin of the group. */
export const NARVA_GROUP = { y: NARVA_BASE.y, z: 2.6 };
export const NARVA_TEAM = pair([
  { name: 'narva-inner', at: [1.34 * n, 0, 0], yaw: 12, s: n },
  { name: 'narva-middle', at: [3.5 * n, 0, -0.1 * n], yaw: 22, s: n },
  { name: 'narva-outer', at: [5.36 * n, 0, -0.5 * n], yaw: 38, s: n },
]);
export const NARVA_CAR = [
  { name: 'narva-car', at: [0, N_CAR.y * n, N_CAR.z * n], s: n },
  { name: 'narva-victory', at: [0, N_CAR.floor * n, (N_CAR.z - 0.1) * n], s: n * 1.12 },
];
/** The statues of one face, from its wall plane; the back has the same (turned by 180°). */
export const NARVA_FACE = [
  { name: 'narva-warrior-a', at: [-NARVA_GATE.warrior.x, NARVA_GATE.base + NARVA_GATE.warrior.h, NARVA_GATE.warrior.z], s: 1.22 },
  { name: 'narva-warrior-b', at: [NARVA_GATE.warrior.x, NARVA_GATE.base + NARVA_GATE.warrior.h, NARVA_GATE.warrior.z], s: 1.22 },
  ...pair([
    { name: 'narva-genius-b', at: [NARVA_GATE.geniusAt[0], NARVA_GATE.geniusY, NARVA_GATE.geniusZ - NARVA_GATE.hd], mirror: true, s: 1.12 },
    { name: 'narva-genius-a', at: [NARVA_GATE.geniusAt[1], NARVA_GATE.geniusY, NARVA_GATE.geniusZ - NARVA_GATE.hd], mirror: true, s: 1.12 },
  ]),
  { name: 'narva-spandrel', at: [-3.75, 13.0, 0.18], s: 1.14 },
  { name: 'narva-spandrel', at: [3.75, 13.0, 0.18], s: 1.14, mirror: true },
];

/* ------------------------------------------------------------------------------ the Alexandrinsky Theatre */

export const ALEX = { e: 1138.11, n: -805.64, facing: 13.4, front: 38.45, eaves: 20.9 };
/**
 * The front measured on the photograph of 2017 by its own perspective (a shift lens 30.5 m from the wall, 19.8 pixels a metre in
 * its plane): the low gable over the loggia with its flat middle, the plinth of the group behind it, the high block of the
 * auditorium with its console cornice and balustrade.
 */
export const ALEX_ATTIC = { half: 13.76, flat: 6.75, low: 22.55, high: 23.2, top: 23.7, ped: { half: 6.9, y: 25.55, front: -1.7, back: -6.35 }, block: { half: 16.1, front: -6.5, cornice: 29.35, eaves: 31.8, top: 34.2 } };
export const ALEX_GROUP = { y: ALEX_ATTIC.ped.y, z: ALEX.front + ALEX_ATTIC.ped.front - 0.35 };
/** The horses: 9.2 m from hoof to hoof; Apollo's crown is 6.8 m over the plinth. */
export const ALEX_TEAM = pair([
  { name: 'apollo-inner', at: [1.32, 0, 0], yaw: 8, s: 0.94 },
  { name: 'apollo-outer', at: [3.4, 0, -0.35], yaw: 33, s: 0.94 },
]);
export const ALEX_CAR = [
  { name: 'apollo-car', at: [0, 0, -2.25] },
  { name: 'apollo-apollo', at: [0, 2.6, -1.8], s: 1.04 },
];
/** Two niches in the side sections of the front with statues 3.9 m high, the Glories beside the wreath with the lyre. */
export const ALEX_NICHE = { x: 17.75, y: 6.9, w: 2.27, h: 5.04 };
export const ALEX_FRONT = [
  { name: 'apollo-youth', at: [-ALEX_NICHE.x + 0.28, ALEX_NICHE.y + 0.05, ALEX.front - 0.42], s: 1.38 },
  { name: 'apollo-erato', at: [ALEX_NICHE.x - 0.25, ALEX_NICHE.y + 0.05, ALEX.front - 0.42], s: 1.33 },
  { name: 'apollo-glory', at: [-5.05, 20.12, ALEX.front - 0.25], s: 1.1 },
  { name: 'apollo-glory', at: [5.05, 20.12, ALEX.front - 0.25], s: 1.1, mirror: true },
];
