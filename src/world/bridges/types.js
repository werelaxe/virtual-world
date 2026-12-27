/**
 * What kind of bridge a BridgePiece is, and how it is dressed (docs/style/street.md 8.1-8.3,
 * landmarks.md 3.13, 3.23, 4.2, 4.5). DOM-free: used by the bridge builder in a worker and by the tests.
 *
 * ```js
 * const st = bridgeStyle(piece, 'Фонтанка', 42);   // piece fields, name of the water under it, wet length (m)
 * st.type;        // 'neva' | 'arch' | 'tower' | 'chain' | 'foot' | 'wide' | 'soviet' | 'dry'
 * st.rail;        // RAIL pattern of the iron over the water (rules.js), or RAIL.NONE for a solid parapet
 * ```
 * The named bridges and the rules by the name of the water are the city's own (`bridges` of the city module):
 * `named` {name: part of a BridgeStyle}, `whole` {name: {L, side, wet}}, `river(water)` the great river, `rail(water)`,
 * `footRail(water)`, `arches(water, wet)` how many stone arches (1 or 3) a small road bridge has; `rule(piece, water, wet, width)`
 * the city's own dress of a bridge without a name in the list (part of a BridgeStyle; null: the rules below).
 */
import { theCity } from '../../cities/index.js';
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
/** Asphalt of the roadway `#626365`, granite slabs of the footways `#9A9792`, planks. */
export const ASPHALT = 0x626365;
export const SLABS = 0x9a9792;
export const PLANKS = 0x6b5a45;

/**
 * The entry of the whole-deck table a BridgePiece is, or null.
 * @param {{n?: string, L?: number, of?: number}} piece
 * @returns {{L: number, side: number[], wet: number[]}|null}
 */
export function wholeDeck(piece) {
  const w = piece && piece.n ? theCity().bridges.whole[piece.n] : null;
  if (!w || piece.of !== undefined || Math.abs((piece.L || 0) - w.L) > 1) return null;
  return w;
}

/** The piece with a straight axis where the style asks for one, else the piece itself. */
export function straightDeck(piece) {
  const st = piece && piece.n ? theCity().bridges.named[piece.n] : null;
  const ax = piece && piece.ax;
  if (!st || !st.straight || !ax || ax.length < 6) return piece;
  return { ...piece, ax: [ax[0], ax[1], ax[ax.length - 2], ax[ax.length - 1]] };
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
  const city = theCity().bridges;
  const named = piece.n ? city.named[piece.n] : null;
  const river = city.river(waterName);
  const railOf = city.rail || (() => RAIL.BRG);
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
  const own = !named && city.rule ? city.rule(piece, waterName, wet, width) : null;
  if (named || own) {
    st = { ...base, ...(named || own) };
  } else if (!piece.wt || wet < 2) {
    st = { ...base, type: BRIDGE.DRY, struct: STRUCT.BEAM, rail: RAIL.SOV, fascia: 0x8a8c8a };
  } else if (river && piece.L >= 150 && piece.k !== 'foot') {
    const n = Math.max(3, Math.min(9, Math.round(wet / 55)));
    st = { ...base, type: BRIDGE.NEVA, struct: STRUCT.STEEL, rail: RAIL.BRG, lamp: POST.NEVALAMP, nSpans: n, pierW: 6, draw: Math.floor(n / 2), leaves: 2, footway: 3 };
  } else if (piece.k === 'foot') {
    const rail = city.footRail ? city.footRail(waterName) : RAIL.SOV;
    st = { ...base, type: BRIDGE.FOOT, struct: STRUCT.BEAM, rail, corner: rail === RAIL.BRG ? POST.TORCHERE : POST.NONE };
  } else if (width > 60) {
    st = { ...base, type: BRIDGE.WIDE, struct: STRUCT.STONE, rail: railOf(waterName), footway: 4 };
  } else if (river || piece.L > 70) {
    const n = Math.max(1, Math.min(7, Math.round(wet / 45)));
    st = { ...base, type: BRIDGE.SOVIET, struct: STRUCT.STEEL, rail: RAIL.SOV, steel: 0x8a8f92, fascia: 0x8a8f92, nSpans: n, pierW: 4, lamp: POST.NONE, footway: 2.5 };
  } else {
    const rail = railOf(waterName);
    const nSpans = city.arches ? city.arches(waterName, wet) : 1;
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
