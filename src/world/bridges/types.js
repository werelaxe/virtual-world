/**
 * What kind of bridge a BridgePiece is, and how it is dressed (docs/style/street.md 8.1-8.3,
 * landmarks.md 3.13, 3.23, 4.2, 4.5). DOM-free: used by the bridge builder in a worker and by the tests.
 *
 * ```js
 * const st = bridgeStyle(piece, 'Фонтанка', 42);   // piece fields, name of the water under it, wet length (m)
 * st.type;        // 'neva' | 'arch' | 'tower' | 'chain' | 'foot' | 'wide' | 'soviet' | 'dry'
 * st.rail;        // RAIL pattern of the iron over the water (rules.js), or RAIL.NONE for a solid parapet
 * ```
 */
import { RAIL, POST, IRON_COLOR, IRON_GRI_COLOR } from '../embankments/rules.js';

/** Bridge types (street.md 8.1). */
export const BRIDGE = Object.freeze({
  NEVA: 'neva', // steel arches on granite piers, one draw span
  ARCH: 'arch', // canal road bridge: stone or iron arch, granite abutments
  TOWER: 'tower', // Lomonosov and Staro-Kalinkin: three spans, four granite tower-pavilions
  CHAIN: 'chain', // Bank, Lion, Pochtamtsky: plank deck, sculpture at the corners
  FOOT: 'foot', // footbridge on a steel beam
  WIDE: 'wide', // so wide it is part of a square (Blue, Kazansky, Pevchesky)
  SOVIET: 'soviet', // plain beams
  DRY: 'dry', // flyover, not over water
});

/** How the structure under the deck is made. */
export const STRUCT = Object.freeze({ STONE: 'stone', IRON: 'iron', STEEL: 'steel', BEAM: 'beam' });

/** Granite of piers, abutments, parapets: weathered pink `#A8938B` (README 4.7). */
export const GRANITE = 0xa8938b;
/** Asphalt of the roadway `#4A4C50`, granite slabs of the footways `#9A9792`, planks. */
export const ASPHALT = 0x4a4c50;
export const SLABS = 0x9a9792;
export const PLANKS = 0x6b5a45;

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
 * table, draw.js.) Belongs to the bake: tests/drawbridges.test.js checks the lengths.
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

/**
 * The entry of the whole-deck table a BridgePiece is, or null.
 * @param {{n?: string, L?: number, of?: number}} piece
 * @returns {{L: number, side: number[], wet: number[]}|null}
 */
export function wholeDeck(piece) {
  const w = piece && piece.n ? WHOLE[piece.n] : null;
  if (!w || piece.of !== undefined || Math.abs((piece.L || 0) - w.L) > 1) return null;
  return w;
}

/** The piece with a straight axis where the style asks for one, else the piece itself. */
export function straightDeck(piece) {
  const st = piece && piece.n ? NAMED[piece.n] : null;
  const ax = piece && piece.ax;
  if (!st || !st.straight || !ax || ax.length < 6) return piece;
  return { ...piece, ax: [ax[0], ax[1], ax[ax.length - 2], ax[ax.length - 1]] };
}

/** The railing of an embankment, by the water it stands over (README rule 16). */
export function canalRail(waterName) {
  if (waterName === 'Фонтанка') return RAIL.FON;
  if (waterName === 'Мойка') return RAIL.MOI;
  if (waterName === 'канал Грибоедова' || waterName === 'Крюков канал' || waterName === 'Зимняя канавка' || waterName === 'Адмиралтейский канал') return RAIL.GRI;
  return RAIL.BRG;
}

/** Corner piece a railing of this pattern ends on. */
function cornerFor(rail) {
  if (rail === RAIL.MOI) return POST.OBELISK;
  if (rail === RAIL.FON) return POST.ROUND_OBELISK;
  return POST.TORCHERE;
}

/**
 * @typedef {Object} BridgeStyle
 * @property {string} type BRIDGE
 * @property {string} struct STRUCT: what the spans are made of
 * @property {number} rail RAIL pattern of the iron sections, RAIL.NONE: solid granite parapet only
 * @property {number} railColor sRGB hex of the iron
 * @property {number} fascia sRGB hex of the facade sheets / steelwork seen from the side
 * @property {number} steel sRGB hex of the steel under the deck
 * @property {number} corner POST at the four ends of the railings over the water (POST.NONE: a plain corner block)
 * @property {string|null} cornerAnchor name of the sculpture that stands on the corner pedestals (landmark agents)
 * @property {number} lamp POST of the lamp posts along the railing (POST.NONE: none)
 * @property {number} lampPitch metres between lamp posts
 * @property {number} footway width of each footway, 0 when the whole deck is for walking
 * @property {boolean} planks timber deck
 * @property {number[]|null} spans relative span lengths, or null for `nSpans` equal spans
 * @property {number} nSpans
 * @property {number[]|null} piers pier thickness per joint
 * @property {number} pierW default pier thickness along the axis
 * @property {number} draw index of the opening span (-1 none) @property {number} leaves 1 or 2
 * @property {boolean} pavilion four granite tower-pavilions on the river piers
 * @property {number} archRise wanted rise of stone arches, metres (0: as high as the deck allows)
 */

/**
 * @param {{n?: string, k?: string, L: number, wt?: number}} piece shared fields of the bridge
 * @param {string|undefined} waterName name of the water under the middle of the bridge
 * @param {number} wet length of the axis over water, metres
 * @param {number} width typical deck width, metres
 * @returns {BridgeStyle}
 */
export function bridgeStyle(piece, waterName, wet, width) {
  const named = piece.n ? NAMED[piece.n] : null;
  const base = {
    type: BRIDGE.ARCH,
    struct: STRUCT.STONE,
    rail: RAIL.BRG,
    railColor: IRON_COLOR,
    fascia: GRANITE,
    steel: 0x7f8f86,
    corner: POST.NONE,
    cornerAnchor: null,
    lamp: POST.NONE,
    lampPitch: 30,
    footway: 0,
    planks: false,
    spans: null,
    nSpans: 1,
    piers: null,
    pierW: 2.6,
    draw: -1,
    leaves: 0,
    pavilion: false,
    archRise: 0,
    lattice: false,
  };
  let st;
  if (named) {
    st = { ...base, ...named };
  } else if (!piece.wt || wet < 2) {
    st = { ...base, type: BRIDGE.DRY, struct: STRUCT.BEAM, rail: RAIL.SOV, fascia: 0x8a8c8a };
  } else if (NEVA_WATER.has(waterName) && piece.L >= 150 && piece.k !== 'foot') {
    const n = Math.max(3, Math.min(9, Math.round(wet / 55)));
    st = { ...base, type: BRIDGE.NEVA, struct: STRUCT.STEEL, rail: RAIL.BRG, lamp: POST.NEVALAMP, nSpans: n, pierW: 6, draw: Math.floor(n / 2), leaves: 2, footway: 3 };
  } else if (piece.k === 'foot') {
    const rail = waterName === 'Мойка' || waterName === 'Фонтанка' || waterName === 'канал Грибоедова' ? RAIL.BRG : RAIL.SOV;
    st = { ...base, type: BRIDGE.FOOT, struct: STRUCT.BEAM, rail, corner: rail === RAIL.BRG ? POST.TORCHERE : POST.NONE };
  } else if (width > 60) {
    st = { ...base, type: BRIDGE.WIDE, struct: STRUCT.STONE, rail: canalRail(waterName), footway: 4 };
  } else if (NEVA_WATER.has(waterName) || piece.L > 70) {
    const n = Math.max(1, Math.min(7, Math.round(wet / 45)));
    st = { ...base, type: BRIDGE.SOVIET, struct: STRUCT.STEEL, rail: RAIL.SOV, steel: 0x8a8f92, fascia: 0x8a8f92, nSpans: n, pierW: 4, lamp: POST.NONE, footway: 2.5 };
  } else {
    const rail = canalRail(waterName);
    const nSpans = waterName === 'Фонтанка' && wet > 34 ? 3 : 1;
    st = { ...base, type: BRIDGE.ARCH, struct: nSpans === 3 ? STRUCT.STONE : STRUCT.IRON, rail, corner: cornerFor(rail), nSpans, fascia: nSpans === 3 ? GRANITE : 0x4f5552 };
  }
  if (st.railColor === undefined || st.railColor === IRON_COLOR) st.railColor = st.rail === RAIL.GRI ? IRON_GRI_COLOR : IRON_COLOR;
  if (st.struct === STRUCT.STEEL && st.fascia === GRANITE) st.fascia = st.steel;
  if (!st.footway && piece.k === 'road') st.footway = width >= 9 ? Math.max(2, Math.min(3, width * 0.14)) : 0;
  if (piece.k !== 'road') st.footway = 0;
  if (st.type === BRIDGE.CHAIN) st.planks = true;
  return st;
}

/**
 * Lengths of the spans of a wet run, scaled to fit it exactly, and the thickness of each pier.
 * @param {BridgeStyle} st @param {number} wet length of the run, metres
 * @returns {{spans: number[], piers: number[]}} spans in order from the start of the run; the piers stand
 *   between them and take their thickness out of the run as well
 */
export function spanLayout(st, wet) {
  let rel = st.spans;
  let piers = st.piers;
  if (!rel) {
    const n = Math.max(1, st.nSpans | 0);
    rel = new Array(n).fill(1);
    piers = new Array(n - 1).fill(st.pierW);
  }
  if (!piers || piers.length !== rel.length - 1) piers = new Array(rel.length - 1).fill(st.pierW);
  const pierSum = piers.reduce((a, b) => a + b, 0);
  const relSum = rel.reduce((a, b) => a + b, 0);
  // a run too short for the scheme drops spans from the ends, keeping the middle
  if (wet - pierSum < relSum * 0.35 && rel.length > 1) {
    const keep = Math.max(1, Math.round(rel.length * (wet / (relSum + pierSum))));
    const cut = Math.floor((rel.length - keep) / 2);
    return spanLayout({ ...st, spans: rel.slice(cut, cut + keep), piers: piers.slice(cut, cut + keep - 1), nSpans: keep }, wet);
  }
  const k = Math.max(0.05, wet - pierSum) / relSum;
  return { spans: rel.map((v) => v * k), piers: piers.slice() };
}
