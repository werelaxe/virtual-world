/**
 * The bridges of Saint Petersburg: the drawbridges (night timetable, where the lifting parts are, the baked decks they lie
 * on), the look of every named bridge and the rules by the name of the water (docs/style/street.md 8.1-8.3, life.md 10.4,
 * landmarks.md 3.13, 3.23, 4.2, 4.5). Read through the city module: `theCity().bridges` (../index.js).
 */
import { BRIDGE, STRUCT } from '../../world/bridges/types.js';
import { LEAF_ANGLE } from '../../world/bridges/schedule.js';
import { RAIL, POST, IRON_COLOR } from '../../world/embankments/rules.js';

/** Opening windows in clock hours (after midnight); a second pair: the bridge closes in between. */
export const DRAW_TIMES = Object.freeze({
  'Дворцовый мост': [[1 + 10 / 60, 2 + 50 / 60], [3 + 10 / 60, 4 + 55 / 60]],
  'Благовещенский мост': [[1 + 25 / 60, 2 + 45 / 60], [3 + 10 / 60, 5]],
  'Троицкий мост': [[1 + 20 / 60, 4 + 50 / 60]],
  'Литейный мост': [[1 + 40 / 60, 4 + 45 / 60]],
  'Большеохтинский мост': [[2, 5]],
  'мост Александра Невского': [[2 + 20 / 60, 5 + 10 / 60]],
  'Биржевой мост': [[2, 4 + 55 / 60]],
  'Тучков мост': [[2, 2 + 55 / 60], [3 + 35 / 60, 4 + 55 / 60]],
});

/** Sourced raised angles, degrees: Trinity opens to 72° [S:WP-TR], Liteyny to 67° [S:B] (landmarks.md 4.2). */
export const RAISED = Object.freeze({ 'Троицкий мост': 72, 'Литейный мост': 67 });

/**
 * The lifting part of every deck of the timetable that lies inside the city rectangle, world metres (x east,
 * z south; the height is the deck's: `ctx.world.ground`).
 *
 * `(x0, z0)`-`(x1, z1)` is the axis of the lifting part along the middle of the deck (not the mapped way, which
 * runs along one carriageway), `hw` its half-width (the deck with its footways, railing to railing).
 * - `leaves: 2`: both ends are pivots; the two leaves part in the middle of the axis and turn up about their ends.
 * - `leaves: 1`: `(x0, z0)` is the pivot, `(x1, z1)` the free end, which rises.
 * `angle`: how far a leaf stands up when fully open, radians (`raisedAngle`).
 * `y0`, `y1`: deck surface at the two ends when down. `piers`: thickness along the axis of the pier that stands
 * behind each end (the bridge builder puts the piers of the draw span there).
 *
 * From the baked decks (bake of 2026-12): the pier platforms in the outlines of the decks give the piers of each
 * draw span, the leaves lie between them (tests/drawbridges.test.js fails when a re-bake moves a deck from under
 * its entry). Types and sizes: Дворцовый two leaves, 56.6 m between the pivots [S:WP-PA]; Благовещенский two
 * leaves in the middle [S:B]; Троицкий one leaf of 43 m by the left bank, its axis in the granite pier at the
 * bank side [S:WP-TR]; Литейный one leaf of 55.4 m, its axis in the big pier by the left bank [S:B, the side of
 * the axis E from the outline]; Большеохтинский two leaves between the towers (48 m [S:B]; 42.2 m between the
 * mapped tower platforms); Александра Невского two leaves of a 50 m span in the middle [S:W]; Биржевой and
 * Тучков two leaves in the middle (lengths from the mapped piers [E]).
 */
export const DRAW_SPANS = Object.freeze(
  [
    { name: 'Дворцовый мост', x0: -444.47, z0: -261.75, x1: -410.85, z1: -216.22, hw: 14.1, leaves: 2, y0: 4.28, y1: 4.15, piers: [11.2, 11.2] },
    { name: 'Благовещенский мост', x0: -1443.79, z0: 504.61, x1: -1461.65, z1: 467.37, hw: 18.77, leaves: 2, y0: 5.54, y1: 6.21, piers: [9.7, 9.6] },
    { name: 'Троицкий мост', x0: 747.09, z0: -858.18, x1: 730.29, z1: -897.76, hw: 12.25, leaves: 1, y0: 0.75, y1: 2.72, piers: [11.6, 7] },
    { name: 'Литейный мост', x0: 1862.71, z0: -1279.27, x1: 1868.92, z1: -1334.32, hw: 17.9, leaves: 1, y0: 5.45, y1: 5.45, piers: [17.7, 7] },
    { name: 'Большеохтинский мост', x0: 4789.99, z0: -403.14, x1: 4747.86, z1: -405.58, hw: 11.22, leaves: 2, y0: 5.45, y1: 5.45, piers: [11.8, 10] },
    { name: 'мост Александра Невского', x0: 4430.33, z0: 1491.66, x1: 4477.1, z1: 1472.61, hw: 17.93, leaves: 2, y0: 5.45, y1: 5.45, piers: [6.5, 5.8] },
    { name: 'Биржевой мост', x0: -693, z0: -780.68, x1: -689.64, z1: -833.48, hw: 13.56, leaves: 2, y0: 3.94, y1: 4, piers: [9.1, 9.2] },
    { name: 'Тучков мост', x0: -1672.88, z0: -1125.95, x1: -1702.37, z1: -1082.51, hw: 18.08, leaves: 2, y0: 3.65, y1: 3.55, piers: [8, 7.5] },
  ].map((s) => Object.freeze({ ...s, angle: RAISED[s.name] ? (RAISED[s.name] * Math.PI) / 180 : LEAF_ANGLE, piers: Object.freeze(s.piers) })),
);

/**
 * Navigation season: 10 April (day 100) to 30 November (day 334), both included (life.md 10.4). The dates are those
 * of the calendar at the hour of the opening: every bridge opens after midnight, so the first opening of the year is
 * in the small hours of 10 April and the last in the small hours of 30 November.
 */
export const SEASON = Object.freeze([100, 334]);
/** Nights without raising: 1-2 May and 9-10 May, by the evening they begin on (the night after the day listed). */
export const HOLIDAY_NIGHTS = new Set([121, 122, 129, 130]);

/**
 * The baked decks of the draw spans. Stations are metres along the baked way axis (`BridgePiece.ax`).
 * `piers`: `[from, to]` of every pier in the wet stretch; the two around `at` are the piers of the draw span.
 * Sources of the span schemes: docs/style/street.md 8.3 (Trinity: 10 spans from the left bank), landmarks.md 3.13
 * and 4.2; pier positions of the draw spans are the pier platforms of the mapped deck outlines; the other piers
 * are spaced evenly between them [E].
 */
export const DRAW_DECKS = Object.freeze({
  'Дворцовый мост': {
    L: 254.05, rise: 4.66, ramp: 0.5, th: 1.91, at: [100.45, 157.05], side: [19.76, 8.43], wet: [6, 254.05],
    piers: [[40.9, 46.9], [89.25, 100.45], [157.05, 168.25], [213.1, 219.1]],
  },
  'Благовещенский мост': {
    L: 332.26, rise: 6.09, ramp: 0.5, th: 2.2, at: [131.1, 172.4], side: [26.8, 10.75], wet: [0, 332.26],
    piers: [[35.2, 41.2], [77.7, 83.7], [121.4, 131.1], [172.4, 182], [218.8, 224.8], [259.2, 265.2], [297, 303]],
  },
  // from the Petrograd side (station 0) to the left bank: three stone arches, five steel arches, the draw span
  // with its axis in the big granite pier, and the shore span (street.md 8.3)
  'Троицкий мост': {
    L: 553.64, rise: 6.5, ramp: 0.32, th: 2.2, at: [520.5, 477.5], side: [17.25, 7.26], wet: [0, 553.64],
    piers: [[21.5, 25.5], [49.4, 53.4], [79.7, 86.7], [140, 147], [223.4, 230.4], [326.8, 333.8], [410.2, 417.2], [470.5, 477.5], [520.5, 532.1]],
  },
  // from the Vyborg side (station 0): five arch spans [E: sized to the mapped water], the draw span at the left
  // bank with its axis in the wide pier, the shore span over the embankment road
  'Литейный мост': {
    L: 488.81, rise: 5.3, ramp: 0.136, th: 2.2, at: [330.3, 274.9], side: [24.5, 11.3], wet: [8, 378],
    piers: [[54.4, 61.4], [107.8, 114.8], [161.1, 168.1], [214.5, 221.5], [267.9, 274.9], [330.3, 348]],
  },
  'Большеохтинский мост': {
    L: 488.69, rise: 5.3, ramp: 0.232, th: 2.2, at: [293.8, 336], side: [15.1, 7.35], wet: [154, 480],
    piers: [[283, 293.8], [336, 346.8]],
  },
  'мост Александра Невского': {
    L: 807.38, rise: 5.3, ramp: 0.082, th: 2.2, at: [350.1, 400.6], side: [26.95, 8.9], wet: [134, 626],
    piers: [[201.2, 205.2], [272.3, 276.3], [343.5, 350.1], [400.6, 406.4], [476.9, 480.9], [551.5, 555.5]],
  },
  'Биржевой мост': {
    L: 238.49, rise: 4.37, ramp: 0.5, th: 1.82, at: [92.1, 145], side: [19.7, 7.43], wet: [0, 238.49],
    piers: [[39.5, 43.5], [83, 92.1], [145, 154.2], [194.3, 198.3]],
  },
  'Тучков мост': {
    L: 220.06, rise: 4.03, ramp: 0.5, th: 1.72, at: [85, 137.5], side: [27.1, 9.06], wet: [0, 220.06],
    piers: [[77, 85], [137.5, 145]],
  },
});

/**
 * Named bridges (street.md 8.3, landmarks.md). `spans`: span lengths from the end of the axis nearest the
 * left (south or east) bank, scaled to the wet length; `piers`: their thickness, one per joint; `draw`: index
 * of the opening span, `leaves`: 1 or 2.
 */
const NAMED = {
  // The eight drawbridges of the timetable: `spans`, `piers`, `nSpans`, `pierW` and `draw` of these entries are the
  // schemes for a builder without the table; the tile builder lays their spans and piers out from
  // `DRAW_DECKS` (draw.js: stations on the baked axis, the same in every tile) and reads only the dress
  // (type, structure, railing, colours, lamps, footway, `leaves`) from here.
  'Дворцовый мост': {
    type: BRIDGE.NEVA, struct: STRUCT.STEEL, rail: RAIL.PAL, railColor: 0x1f2a24, steel: 0x7b8582, lamp: POST.NEVALAMP,
    spans: [38.63, 47.12, 58.6, 47.12, 38.63], piers: [6, 14, 14, 6], draw: 2, leaves: 2, footway: 2.85, lampPitch: 30,
    // "arch-shaped trusses with an open lattice between the curved lower chord and the flat deck" (landmarks.md 3.13)
    lattice: true,
  },
  'Троицкий мост': {
    type: BRIDGE.NEVA, struct: STRUCT.STEEL, rail: RAIL.TRI, railColor: IRON_COLOR, steel: 0x5e6f66, lamp: POST.CANDELABRA,
    spans: [43, 53.3, 76.4, 96.4, 76.4, 53.3, 22, 20, 18], piers: [8, 7, 7, 7, 7, 7, 4, 4], draw: 0, leaves: 1, footway: 2.3, lampPitch: 34,
  },
  'Литейный мост': {
    type: BRIDGE.NEVA, struct: STRUCT.STEEL, rail: RAIL.BRG, railColor: IRON_COLOR, steel: 0x7f8f86, lamp: POST.NEVALAMP,
    spans: [55.4, 64, 64, 64, 64, 64], piers: [9, 7, 7, 7, 7], draw: 0, leaves: 1, footway: 3, lampPitch: 30,
  },
  'Благовещенский мост': {
    type: BRIDGE.NEVA, struct: STRUCT.STEEL, rail: RAIL.BRG, railColor: IRON_COLOR, steel: 0x7f8f86, lamp: POST.NEVALAMP,
    // the two piers of the opening span carry the operators' pavilions on round platforms in the baked outline, at
    // 126.2 and 177.1 m of 332.3 from the south end (landmark model blagoveshchensky-bridge): spans sized to put them there
    spans: [35.2, 36.5, 38, 41.9, 37.2, 34.4, 31.8, 29], piers: [6, 6, 9, 9, 6, 6, 6], draw: 3, leaves: 2, footway: 3, lampPitch: 30,
  },
  'Биржевой мост': { type: BRIDGE.NEVA, struct: STRUCT.STEEL, rail: RAIL.BRG, steel: 0x8a8f92, lamp: POST.NEVALAMP, nSpans: 6, draw: 3, leaves: 2, footway: 3, lampPitch: 30 },
  'Тучков мост': { type: BRIDGE.NEVA, struct: STRUCT.STEEL, rail: RAIL.BRG, steel: 0x8a8f92, lamp: POST.NEVALAMP, nSpans: 5, draw: 2, leaves: 2, footway: 3, lampPitch: 30 },
  // through-arches: the trusses stand above the deck (landmark model bolsheokhtinsky-bridge), so no arch under it
  'Большеохтинский мост': {
    type: BRIDGE.NEVA, struct: STRUCT.BEAM, rail: RAIL.BRG, steel: 0x8c9296, fascia: 0x8c9296, lamp: POST.NEVALAMP,
    spans: [136, 48, 136], piers: [10, 10], draw: 1, leaves: 2, footway: 3, lampPitch: 30,
  },
  // 1965: prestressed concrete beams on plain piers, a double-leaf steel draw span of 50 m in the middle
  // (landmarks.md 4.2; scheme in draw.js)
  'мост Александра Невского': {
    type: BRIDGE.SOVIET, struct: STRUCT.BEAM, rail: RAIL.SOV, steel: 0x8a8f92, fascia: 0x9a9c98, lamp: POST.NONE,
    nSpans: 7, pierW: 4, draw: 3, leaves: 2, footway: 3,
  },
  'Аничков мост': {
    type: BRIDGE.ARCH, struct: STRUCT.STONE, rail: RAIL.ANI, railColor: 0x717b69, nSpans: 3, pierW: 3.2, footway: 3.2,
    corner: POST.PED_HORSE, cornerAnchor: 'horse-tamer', archRise: 2.0,
  },
  'Красный мост': { type: BRIDGE.ARCH, struct: STRUCT.IRON, rail: RAIL.MOI, fascia: 0x8e2b2b, nSpans: 1, corner: POST.OBELISK, footway: 2.6 },
  'Поцелуев мост': { type: BRIDGE.ARCH, struct: STRUCT.IRON, rail: RAIL.MOI, fascia: 0x6f7478, nSpans: 1, corner: POST.OBELISK, footway: 3 },
  'Зелёный мост': { type: BRIDGE.ARCH, struct: STRUCT.IRON, rail: RAIL.MOI, fascia: 0x3c5e45, nSpans: 1, corner: POST.TORCHERE, footway: 3.2 },
  // (skew: the canal runs under these two squares at a slant to the mapped axis; the vault runs with the canal, and
  // the axis, a street with a bend in it, is taken straight: 60 m to the side a bend would break the vault)
  'Синий мост': { type: BRIDGE.WIDE, struct: STRUCT.STONE, rail: RAIL.BRG, fascia: 0x2f5d9b, nSpans: 1, skew: 0.155, straight: true, footway: 4, corner: POST.TORCHERE },
  'Казанский мост': { type: BRIDGE.WIDE, struct: STRUCT.STONE, rail: RAIL.NONE, nSpans: 1, skew: -0.055, straight: true, footway: 5 },
  'Певческий мост': { type: BRIDGE.WIDE, struct: STRUCT.IRON, rail: RAIL.MOI, fascia: 0x56605a, nSpans: 1, footway: 4 },
  'мост Ломоносова': {
    type: BRIDGE.TOWER, struct: STRUCT.STONE, rail: RAIL.FON, nSpans: 3, pierW: 4.4, footway: 2.6, corner: POST.ROUND_OBELISK, pavilion: true,
    // the river passes under it at a skew, and the piers stand with the river: under the four platforms of the
    // mapped outline, which carry the pavilions (landmark model lomonosov-bridge)
    piersAt: [[13.4, 17.4], [28.6, 32.6]], skew: 0.33,
  },
  'Старо-Калинкин мост': {
    type: BRIDGE.TOWER, struct: STRUCT.STONE, rail: RAIL.FON, nSpans: 3, pierW: 4.4, footway: 3, corner: POST.ROUND_OBELISK, pavilion: true,
  },
  // three granite arches, the piers standing with the river, which passes askew (street.md 8.1)
  'Обуховский мост': {
    type: BRIDGE.ARCH, struct: STRUCT.STONE, rail: RAIL.FON, nSpans: 3, pierW: 2.6, skew: -0.45, footway: 3, corner: POST.ROUND_OBELISK,
  },
  'Египетский мост': {
    type: BRIDGE.ARCH, struct: STRUCT.STEEL, rail: RAIL.EGY, railColor: 0x2f2a24, fascia: 0x3d3833, nSpans: 1, footway: 3,
    corner: POST.PED_SPHINX, cornerAnchor: 'sphinx', lamp: POST.TORCHERE,
  },
  'Банковский мост': { type: BRIDGE.CHAIN, struct: STRUCT.BEAM, rail: RAIL.FAN, corner: POST.PED_GRIFFIN, cornerAnchor: 'griffin', planks: true },
  'Львиный мост': { type: BRIDGE.CHAIN, struct: STRUCT.BEAM, rail: RAIL.LION, corner: POST.PED_LION, cornerAnchor: 'lion', planks: true },
  'Почтамтский мост': { type: BRIDGE.CHAIN, struct: STRUCT.BEAM, rail: RAIL.LION, corner: POST.OBELISK, planks: true },
  'Итальянский мост': { type: BRIDGE.FOOT, struct: STRUCT.BEAM, rail: RAIL.BRG, corner: POST.TORCHERE },
  'Мало-Конюшенный мост': { type: BRIDGE.ARCH, struct: STRUCT.IRON, rail: RAIL.GRI, fascia: 0x4d4f4a, nSpans: 1, corner: POST.TORCHERE },
  'Театральный мост': { type: BRIDGE.ARCH, struct: STRUCT.IRON, rail: RAIL.GRI, fascia: 0x4d4f4a, nSpans: 1, skew: -0.2, corner: POST.TORCHERE },
  'Пантелеймоновский мост': { type: BRIDGE.ARCH, struct: STRUCT.STEEL, rail: RAIL.BRG, fascia: 0x3a3d3c, nSpans: 1, corner: POST.TORCHERE, footway: 3 },
  '1-й Инженерный мост': { type: BRIDGE.ARCH, struct: STRUCT.IRON, rail: RAIL.BRG, fascia: 0x2d3a33, nSpans: 1, corner: POST.TORCHERE },
  'Эрмитажный мост': { type: BRIDGE.ARCH, struct: STRUCT.STONE, rail: RAIL.NONE, nSpans: 1 },
  'Каменный мост': { type: BRIDGE.ARCH, struct: STRUCT.STONE, rail: RAIL.GRI, nSpans: 1, corner: POST.OBELISK },
  // (the canal passes under these two askew: the vault goes with the canal, or the boats could not get through)
  'Демидов мост': { type: BRIDGE.ARCH, struct: STRUCT.IRON, rail: RAIL.GRI, fascia: 0x3e4441, nSpans: 1, skew: -0.95, corner: POST.OBELISK },
  'Харламов мост': { type: BRIDGE.ARCH, struct: STRUCT.IRON, rail: RAIL.GRI, fascia: 0x4f5552, nSpans: 1, skew: -0.3, corner: POST.TORCHERE },
};

/** Water names whose road bridges are mostly three-span stone (the Fontanka) or single-span (the rest). */
const NEVA_WATER = new Set(['Нева', 'Большая Нева', 'Малая Нева', 'Большая Невка', 'Средняя Невка', 'Малая Невка']);

/**
 * Decks that the bake splits between tiles so that no tile sees enough of the outline to measure it: the
 * half-widths left and right of the baked axis and the stretch of the axis over water (`wet`, stations in metres),
 * measured on the whole deck. Every tile then lays out the same spans and piers. (The drawbridges have their own
 * table, `DRAW_DECKS`.) Belongs to the bake: tests/drawbridges.test.js checks the lengths.
 */
const WHOLE = Object.freeze({
  // the border of tiles -9,-10 and -9,-11 crosses it 14 m from its north end
  'Старо-Калинкин мост': Object.freeze({ L: 65.41, side: [9.62, 8.81], wet: [4, 65.41] }),
  // over the canal or the river at a slant: the water beside the deck says too little about the water under its axis
  'Демидов мост': Object.freeze({ L: 24.06, side: [8.1, 7.7], wet: [0.4, 23.1] }),
  'Харламов мост': Object.freeze({ L: 22.26, side: [16.7, 9.6], wet: [1.7, 20.2] }),
  'Обуховский мост': Object.freeze({ L: 69.23, side: [21, 10.8], wet: [3, 66] }),
  'Театральный мост': Object.freeze({ L: 17.63, side: [9.0, 4.9], wet: [1, 16.6] }),
});

/** The railing of an embankment, by the water it stands over (README rule 16). */
function canalRail(waterName) {
  if (waterName === 'Фонтанка') return RAIL.FON;
  if (waterName === 'Мойка') return RAIL.MOI;
  if (waterName === 'канал Грибоедова' || waterName === 'Крюков канал' || waterName === 'Зимняя канавка' || waterName === 'Адмиралтейский канал') return RAIL.GRI;
  return RAIL.BRG;
}

export default {
  named: NAMED,
  whole: WHOLE,
  river: (water) => NEVA_WATER.has(water),
  rail: canalRail,
  footRail: (water) => (water === 'Мойка' || water === 'Фонтанка' || water === 'канал Грибоедова' ? RAIL.BRG : RAIL.SOV),
  arches: (water, wet) => (water === 'Фонтанка' && wet > 34 ? 3 : 1),
  // `water`: the river all of them cross, where the tile of a deck does not say it
  draw: Object.freeze({ water: 'Нева', times: DRAW_TIMES, raised: RAISED, spans: DRAW_SPANS, decks: DRAW_DECKS, season: SEASON, holidayNights: HOLIDAY_NIGHTS }),
};
