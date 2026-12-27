/**
 * The bridges of Moscow: no drawbridge, no iron footbridge with lions; the big ones of 1938 over the river in steel or in
 * concrete faced with granite, plain ones elsewhere (docs/style-msk/street.md 8, landmarks-centre.md 15). Read through the city
 * module: `theCity().bridges` (../index.js). Shapes of the entries: src/world/bridges/types.js.
 */
import { BRIDGE, STRUCT } from '../../world/bridges/types.js';
import { RAIL } from '../../world/embankments/rules.js';

const RIVER = /^(Москва|Москва-река|река Москва)$/;
const river = (water) => RIVER.test(water || '');

/** Cast iron of the grille with the old arms of Moscow (landmarks-centre.md 15). */
const GRILLE = 0x3c4644;
/** Pink-red granite of the Большой Москворецкий, the greyer one of the small bridges [E]. */
const PINK = 0xa8746a;
const GREY_PINK = 0x9a8f86;

/**
 * The spans of the river bridges: what stands over the water is one arch, the side ones stand over the embankment roads.
 * Their models come with the landmark waves; until then this is their dress.
 */
const NAMED = {
  'Большой Москворецкий мост': { type: BRIDGE.NEVA, struct: STRUCT.STONE, rail: RAIL.NONE, fascia: PINK, nSpans: 1, footway: 4 },
  'Большой Каменный мост': { type: BRIDGE.NEVA, struct: STRUCT.STEEL, rail: RAIL.BRG, railColor: GRILLE, steel: 0xa3a9a8, nSpans: 1, footway: 4 },
  'Большой Устьинский мост': { type: BRIDGE.NEVA, struct: STRUCT.STEEL, rail: RAIL.DEF, steel: 0x7f8f9b, nSpans: 1, footway: 4 },
  'Большой Краснохолмский мост': { type: BRIDGE.NEVA, struct: STRUCT.STEEL, rail: RAIL.DEF, steel: 0x8a9296, nSpans: 1, footway: 4 },
  // hung on chains: no pier in the river; the pylons and the chains are the landmark model's
  'Крымский мост': { type: BRIDGE.SOVIET, struct: STRUCT.BEAM, rail: RAIL.DEF, steel: 0xb4b8b6, fascia: 0xb4b8b6, nSpans: 1, footway: 4 },
  'Малый Каменный мост': { type: BRIDGE.ARCH, struct: STRUCT.STONE, rail: RAIL.BRG, railColor: GRILLE, fascia: GREY_PINK, nSpans: 1, footway: 4 },
  'Малый Москворецкий мост': { type: BRIDGE.ARCH, struct: STRUCT.STONE, rail: RAIL.NONE, fascia: PINK, nSpans: 1, footway: 4 },
  'Малый Устьинский мост': { type: BRIDGE.ARCH, struct: STRUCT.STONE, rail: RAIL.NONE, fascia: 0x6f6a68, nSpans: 1, footway: 4 },
  'Чугунный мост': { type: BRIDGE.ARCH, struct: STRUCT.IRON, rail: RAIL.BRG, fascia: 0x4f5552, nSpans: 1 },
  'Патриарший мост': { type: BRIDGE.FOOT, struct: STRUCT.STEEL, rail: RAIL.BRG, steel: 0xb9bcb8, fascia: 0xb9bcb8, nSpans: 1 },
  'Третьяковский мост': { type: BRIDGE.FOOT, struct: STRUCT.STEEL, rail: RAIL.DEF, steel: 0x8a8f92, fascia: 0x8a8f92, nSpans: 1 },
};

/** The dress of a bridge without an entry: steel bars, no lamps and no obelisks at its corners; null: the shared rule. */
function rule(piece, water, wet, width) {
  // the brick bridge of the Kremlin over the garden: its walls of merlons are the landmark model's (landmarks/troitsky-bridge.js)
  if (piece.n === 'Троицкий мост' && !piece.wt) return { type: BRIDGE.DRY, struct: STRUCT.BEAM, rail: RAIL.NONE, fascia: 0x9a5240 };
  if (!piece.wt || wet < 2) return null;
  if (piece.k === 'foot') return { type: BRIDGE.FOOT, struct: STRUCT.BEAM, rail: RAIL.DEF };
  if (width > 60) return { type: BRIDGE.WIDE, struct: STRUCT.STONE, rail: RAIL.NONE, fascia: GREY_PINK, footway: 4 };
  if (river(water) || piece.L > 70) return { type: BRIDGE.SOVIET, struct: STRUCT.STEEL, rail: RAIL.DEF, steel: 0x8a8f92, fascia: 0x8a8f92, nSpans: Math.max(1, Math.min(5, Math.round(wet / 70))), pierW: 4, footway: 2.5 };
  return { type: BRIDGE.ARCH, struct: STRUCT.STONE, rail: RAIL.DEF, fascia: GREY_PINK, nSpans: 1 };
}

export default { named: NAMED, whole: {}, river, rail: () => RAIL.DEF, footRail: () => RAIL.DEF, arches: () => 1, rule, draw: null };
