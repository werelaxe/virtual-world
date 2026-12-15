/**
 * The vessels of the water traffic (life.md 8.1): dimensions, speeds, where they go, how they look.
 * DOM-free. Lengths in metres, speeds in m/s, heights above still water.
 *
 * `height` is what a vessel needs under a bridge (life.md 8.4): the top of its fixed parts. Parts that fold
 * for the bridges (the mast of a Neva ship) are not counted; they fold within 60 m of a low span.
 * `top` is half the width of that highest part (a saloon roof, a canopy), `beam` the full beam.
 */

/** Speed classes of the water a vessel is on. */
export const WATER = Object.freeze({ CANAL: 0, FONTANKA: 1, RIVER: 2 });

/**
 * @typedef {Object} VesselType
 * @property {string} id @property {number} index position in TYPE_LIST (the model index)
 * @property {string} label Russian
 * @property {number} length @property {number} beam @property {number} height @property {number} top
 * @property {number} draught
 * @property {number[]} speed cruise speed on CANAL, FONTANKA, RIVER water, m/s (0: never goes there)
 * @property {number} seats passenger seats drawn
 * @property {boolean} [canal] may enter the small rivers and canals
 * @property {boolean} [moored] a ship that never moves
 * @property {number} accel m/s² @property {number} turn max yaw rate at cruise, rad/s
 * @property {number} roll how much it rolls and pitches, 0..1
 * @property {number} [foils] hydrofoil: height the hull rises on its foils, metres
 * @property {number} [foilSpeed] speed above which it is on its foils
 * @property {string} [audio] sound loop of its engine (ctx.audio)
 */

/** @type {VesselType[]} */
export const TYPE_LIST = [
  {
    id: 'fontanka',
    label: 'Прогулочный теплоход типа «Фонтанка»',
    length: 21,
    beam: 5.2,
    height: 2.3,
    top: 1.35,
    draught: 0.8,
    speed: [1.9, 2.9, 3.8],
    seats: 64,
    canal: true,
    accel: 0.25,
    turn: 0.22,
    roll: 0.35,
    audio: 'boatEngine',
  },
  {
    id: 'moika',
    label: 'Открытый катер типа «Мойка»',
    length: 18,
    beam: 4.6,
    height: 2.2,
    top: 1.4,
    draught: 0.7,
    speed: [1.9, 2.6, 3.4],
    seats: 48,
    canal: true,
    accel: 0.3,
    turn: 0.25,
    roll: 0.45,
    audio: 'boatEngine',
  },
  {
    id: 'launch',
    label: 'Катер с каютой',
    length: 8.2,
    beam: 2.7,
    height: 1.7,
    top: 0.95,
    draught: 0.6,
    speed: [2.1, 3.2, 7.5],
    seats: 8,
    canal: true,
    accel: 0.6,
    turn: 0.45,
    roll: 0.8,
    audio: 'smallEngine',
  },
  {
    id: 'runabout',
    label: 'Деревянный катер',
    length: 7.6,
    beam: 2.3,
    height: 1.3,
    top: 0.75,
    draught: 0.5,
    speed: [2.1, 3.4, 9],
    seats: 5,
    canal: true,
    accel: 0.8,
    turn: 0.5,
    roll: 0.9,
    audio: 'smallEngine',
  },
  {
    id: 'rib',
    label: 'Надувная лодка',
    length: 7.2,
    beam: 2.6,
    height: 1.45,
    top: 0.5,
    draught: 0.45,
    speed: [2.1, 3.5, 11],
    seats: 8,
    canal: true,
    accel: 1.0,
    turn: 0.55,
    roll: 1,
    audio: 'smallEngine',
  },
  {
    id: 'taxi',
    label: 'Водное такси',
    length: 9.6,
    beam: 2.9,
    height: 1.95,
    top: 1.15,
    draught: 0.7,
    speed: [2.1, 3.2, 8],
    seats: 8,
    canal: true,
    accel: 0.6,
    turn: 0.4,
    roll: 0.75,
    audio: 'smallEngine',
  },
  {
    id: 'neva',
    label: 'Теплоход типа «Москва»',
    length: 33,
    beam: 6.0,
    height: 4.55,
    top: 2.6,
    draught: 1.2,
    speed: [0, 0, 4.4],
    seats: 80,
    accel: 0.15,
    turn: 0.12,
    roll: 0.25,
    audio: 'shipEngine',
  },
  {
    id: 'banquet',
    label: 'Банкетный теплоход',
    length: 35,
    beam: 9,
    height: 4.6,
    top: 3.8,
    draught: 1.3,
    speed: [0, 0, 2.8],
    seats: 0,
    accel: 0.12,
    turn: 0.1,
    roll: 0.2,
    audio: 'shipEngine',
  },
  {
    id: 'meteor',
    label: 'Метеор',
    length: 34.6,
    beam: 9.5,
    height: 5.63,
    top: 2.6,
    draught: 2.35,
    speed: [0, 0, 6.5],
    seats: 0,
    accel: 0.35,
    turn: 0.12,
    roll: 0.2,
    foils: 1.15,
    foilSpeed: 11,
    audio: 'meteor',
  },
  {
    id: 'cargo',
    label: 'Сухогруз река-море',
    length: 118,
    beam: 13.4,
    height: 15,
    top: 5,
    draught: 3,
    speed: [0, 0, 3.1],
    seats: 0,
    accel: 0.05,
    turn: 0.04,
    roll: 0.08,
    audio: 'cargoEngine',
  },
  {
    id: 'tug',
    label: 'Буксир',
    length: 19,
    beam: 6,
    height: 5.2,
    top: 1.6,
    draught: 2,
    speed: [0, 0, 4.5],
    seats: 0,
    accel: 0.2,
    turn: 0.15,
    roll: 0.3,
    audio: 'shipEngine',
  },
  // ships that do not move (life.md 8.5) and the landings
  { id: 'frigate', label: 'Фрегат', length: 56, beam: 11, height: 36, top: 4, draught: 4, speed: [0, 0, 0], seats: 0, moored: true, accel: 0, turn: 0, roll: 0.05 },
  { id: 'restaurant', label: 'Плавучий ресторан', length: 42, beam: 12, height: 7.5, top: 5, draught: 1.5, speed: [0, 0, 0], seats: 0, moored: true, accel: 0, turn: 0, roll: 0.02 },
  { id: 'cruise', label: 'Круизный теплоход', length: 126, beam: 16.7, height: 15, top: 7, draught: 2.8, speed: [0, 0, 0], seats: 0, moored: true, accel: 0, turn: 0, roll: 0.01 },
  { id: 'pontoon', label: 'Причал', length: 16, beam: 4.4, height: 3, top: 2, draught: 0.5, speed: [0, 0, 0], seats: 0, moored: true, accel: 0, turn: 0, roll: 0.15 },
  { id: 'stage', label: 'Дебаркадер', length: 24, beam: 6, height: 4, top: 3, draught: 0.8, speed: [0, 0, 0], seats: 0, moored: true, accel: 0, turn: 0, roll: 0.05 },
];

TYPE_LIST.forEach((t, i) => {
  t.index = i;
});

/** @type {Object<string, VesselType>} */
export const TYPES = Object.freeze(Object.fromEntries(TYPE_LIST.map((t) => [t.id, t])));

/** The class key `passInterval` (network.js) caches by. */
export function vesselClass(t) {
  return { key: t.id, height: t.height, top: t.top, beam: t.beam };
}

/** Speed class of the water at a width: canals and small rivers, the Fontanka-sized rivers, the open river. */
export function waterClass(width) {
  return width < 38 ? WATER.CANAL : width < 90 ? WATER.FONTANKA : WATER.RIVER;
}

/**
 * Hull colours of the canal fleet (life.md 8.1): white 60 %, navy 15 %, varnished wood 10 %, dark red or
 * green 15 %; with the contrasting band at the sheer. sRGB hex.
 */
export const CANAL_LIVERIES = Object.freeze([
  { w: 0.6, hull: 0xf2f1ec, band: [0x1d3f8a, 0x1f5fa8, 0xb3262a, 0x1d6a4a, 0x22314d] },
  { w: 0.15, hull: 0x1c2b4a, band: [0xf2f1ec, 0xc9a54a] },
  { w: 0.1, hull: 0x7a4a26, band: [0xf2f1ec, 0x2a2420] },
  { w: 0.08, hull: 0x6e1f22, band: [0xf2f1ec, 0xd9c28a] },
  { w: 0.07, hull: 0x24493a, band: [0xf2f1ec, 0xd9c28a] },
]);

/** Names on the bows (life.md 8.1). */
export const BOAT_NAMES = Object.freeze([
  'ФОНТАНКА', 'МОЙКА', 'ЛАДОГА', 'ОНЕГА', 'ЧАЙКА', 'АЛЬБАТРОС', 'ГАРДЕМАРИН', 'КОРЮШКА', 'КРОНВЕРК', 'РАСТРЕЛЛИ',
  'РОССИ', 'КВАРЕНГИ', 'МОНФЕРРАН', 'АССОЛЬ', 'АВРОРА', 'НЕВА', 'ЛЕТНИЙ САД', 'ПЕТРОГРАД', 'МОСКВА-81', 'НЕВСКИЙ',
  'АДМИРАЛ', 'ФРЕГАТ', 'БРИГАНТИНА', 'КОМЕТА', 'МЕТЕОР-12', 'МЕТЕОР-25', 'ТРИТОН', 'ДЕЛЬФИН', 'ЛАСТОЧКА', 'БАЛТИКА',
  'ВОЛНА', 'ЭРМИТАЖ',
]);
