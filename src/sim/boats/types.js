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
 * @property {number[][]} [roof] outline of the vessel across: rows `[half width, height above water]` from the middle
 *   out; a bridge must clear every row (fairway.js)
 * @property {number[]} speed cruise speed on CANAL, FONTANKA, RIVER water, m/s (0: never goes there)
 * @property {number} seats passenger seats drawn
 * @property {boolean} [canal] may enter the small rivers and canals
 * @property {boolean} [small] small craft: not on the central Neva 23:00-05:00 (life.md 8.4)
 * @property {boolean} [moored] a ship that never moves
 * @property {number} accel m/s² @property {number} turn max yaw rate at cruise, rad/s
 * @property {number} roll how much it rolls and pitches, 0..1
 * @property {number} [foils] hydrofoil: height the hull rises on its foils, metres
 * @property {number} [foilSpeed] speed above which it is on its foils
 * @property {boolean} [ferry] has a pier of its own in the city and a timetable (schedule.js)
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
    top: 1.1,
    roof: [[1.3, 2.18], [2.15, 2.04], [2.6, 1.25]],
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
    roof: [[1.0, 2.15], [1.95, 2.05], [2.3, 1.25]],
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
    height: 1.85,
    top: 0.95,
    roof: [[1.0, 1.8], [1.35, 1.0]],
    draught: 0.6,
    speed: [2.1, 3.2, 7.5],
    seats: 8,
    canal: true,
    accel: 0.6,
    turn: 0.45,
    roll: 0.8,
    small: true,
    audio: 'smallEngine',
  },
  {
    id: 'runabout',
    label: 'Деревянный катер',
    length: 7.6,
    beam: 2.3,
    height: 1.75,
    top: 0.9,
    roof: [[0.95, 1.7], [1.15, 0.8]],
    draught: 0.5,
    speed: [2.1, 3.4, 9],
    seats: 5,
    canal: true,
    accel: 0.8,
    turn: 0.5,
    roll: 0.9,
    small: true,
    audio: 'smallEngine',
  },
  {
    id: 'rib',
    label: 'Надувная лодка',
    length: 7.2,
    beam: 2.6,
    height: 2.0,
    top: 0.6,
    roof: [[0.75, 1.9], [1.3, 0.9]],
    draught: 0.45,
    speed: [2.1, 3.5, 11],
    seats: 8,
    canal: true,
    accel: 1.0,
    turn: 0.55,
    roll: 1,
    small: true,
    audio: 'smallEngine',
  },
  {
    id: 'taxi',
    label: 'Водное такси',
    length: 9.6,
    beam: 2.9,
    height: 2.1,
    top: 1.15,
    roof: [[1.2, 2.05], [1.45, 1.1]],
    draught: 0.7,
    speed: [2.1, 3.2, 8],
    seats: 8,
    canal: true,
    accel: 0.6,
    turn: 0.4,
    roll: 0.75,
    small: true,
    audio: 'smallEngine',
  },
  {
    id: 'neva',
    label: 'Теплоход типа «Москва»',
    length: 33,
    beam: 6.0,
    height: 4.55,
    top: 2.6,
    roof: [[2.75, 4.55], [3, 2.6]],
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
    height: 4.7,
    top: 3.8,
    roof: [[3.9, 4.7], [4.5, 2.6]],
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
    roof: [[2.7, 5.63], [4.75, 2]],
    draught: 2.35,
    // (60-65 km/h on its foils; the city reach holds it to 20-25 off them: places.js `city`)
    speed: [0, 0, 17.4],
    seats: 0,
    accel: 0.35,
    turn: 0.12,
    roll: 0.2,
    foils: 1.15,
    ferry: true,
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
    roof: [[6.7, 15]],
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
    height: 4.8,
    top: 1.6,
    roof: [[1.8, 4.8], [3, 2.4]],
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
  { id: 'sup', label: 'Сап-борд', length: 3.4, beam: 0.8, height: 2.0, top: 0.2, roof: [[0.3, 2.0], [0.45, 0.6]], draught: 0.1, speed: [1.25, 1.25, 1.25], seats: 0, canal: true, small: true, sup: true, accel: 0.3, turn: 0.5, roll: 0.5 },
  { id: 'pontoonS', label: 'Причал', length: 10, beam: 3, height: 3, top: 1.3, draught: 0.4, speed: [0, 0, 0], seats: 0, moored: true, accel: 0, turn: 0, roll: 0.15 },
  // the services on the river and the fast small craft (life.md 8.1)
  { id: 'catamaran', label: 'Катамаран в Кронштадт', length: 28, beam: 9, height: 5.9, top: 1.6, roof: [[1.7, 5.9], [3.4, 4.35], [4.5, 2.2]], draught: 1.1, speed: [0, 0, 11], seats: 0, accel: 0.3, turn: 0.12, roll: 0.2, ferry: true, audio: 'shipEngine' },
  { id: 'police', label: 'Катер речной полиции', length: 11.6, beam: 3.4, height: 3.4, top: 1.2, roof: [[1.3, 3.4], [1.7, 1.4]], draught: 0.8, speed: [0, 3.6, 7.8], seats: 0, accel: 0.7, turn: 0.35, roll: 0.7, audio: 'smallEngine' },
  { id: 'rescue', label: 'Катер спасателей', length: 8.4, beam: 3.0, height: 2.9, top: 1.0, roof: [[1.0, 2.9], [1.5, 1.1]], draught: 0.55, speed: [0, 4.2, 10], seats: 0, accel: 1.0, turn: 0.5, roll: 0.9, audio: 'smallEngine' },
  { id: 'pilot', label: 'Лоцманский катер', length: 15.6, beam: 4.4, height: 4.5, top: 1.4, roof: [[1.5, 4.5], [2.2, 2.0]], draught: 1.3, speed: [0, 0, 6.8], seats: 0, accel: 0.4, turn: 0.22, roll: 0.5, audio: 'shipEngine' },
  { id: 'jetski', label: 'Гидроцикл', length: 3.3, beam: 1.2, height: 1.75, top: 0.3, roof: [[0.35, 1.75], [0.6, 0.7]], draught: 0.3, speed: [0, 8, 14], seats: 0, small: true, accel: 2.2, turn: 0.9, roll: 1.3, audio: 'smallEngine' },
  // guests of the river (life.md 8.5): a sail-training barque, the grey ships of Navy Day
  { id: 'barque', label: 'Учебный парусник', length: 104, beam: 14, height: 52, top: 7, draught: 6, speed: [0, 0, 0], seats: 0, moored: true, accel: 0, turn: 0, roll: 0.02 },
  { id: 'corvette', label: 'Корвет', length: 104, beam: 13, height: 26, top: 6, draught: 3.7, speed: [0, 0, 0], seats: 0, moored: true, accel: 0, turn: 0, roll: 0.03 },
  { id: 'sweeper', label: 'Тральщик', length: 62, beam: 10.2, height: 19, top: 5, draught: 2.7, speed: [0, 0, 0], seats: 0, moored: true, accel: 0, turn: 0, roll: 0.05 },
  { id: 'submarine', label: 'Подводная лодка', length: 74, beam: 9.9, height: 12, top: 1.4, draught: 6.2, speed: [0, 0, 0], seats: 0, moored: true, accel: 0, turn: 0, roll: 0.03 },
  { id: 'stage', label: 'Дебаркадер', length: 24, beam: 6, height: 4, top: 3, draught: 0.8, speed: [0, 0, 0], seats: 0, moored: true, accel: 0, turn: 0, roll: 0.05 },
];

TYPE_LIST.forEach((t, i) => {
  t.index = i;
});

/** @type {Object<string, VesselType>} */
export const TYPES = Object.freeze(Object.fromEntries(TYPE_LIST.map((t) => [t.id, t])));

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
  'АДМИРАЛ', 'ФРЕГАТ', 'БРИГАНТИНА', 'БАЛТИКА', 'МЕТЕОР-12', 'МЕТЕОР-25', 'ВОЛГО-ДОН 207', 'ОМСКИЙ-131', 'АМУР-2514',
  'ДЕЛЬФИН', 'ЛАСТОЧКА', 'ЭРМИТАЖ',
]);
/** Numbers in BOAT_NAMES of the hydrofoils and of the cargo ships: `[from, to]`. */
export const NAMES_METEOR = Object.freeze([24, 25]);
export const NAMES_CARGO = Object.freeze([26, 28]);
