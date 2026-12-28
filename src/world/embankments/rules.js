/**
 * Which waterway gets which embankment (docs/style/README.md rule 16, street.md 7.2-7.3), and the measures
 * of every railing type. DOM-free.
 *
 * The rule works from the name of the water (`Water.n`), its kind, the position, and whether OSM maps a
 * retaining wall along the bank there (`Barrier.wt`). Mapped walls are reliable on the canals (80-90 % of
 * their banks) and unreliable on the central Neva, so the Neva inside the historic centre is granite by rule.
 * Names and places are the city's (`banks` of the city module); the kit of walls and railings here is shared.
 */
import { theCity } from '../../cities/index.js';

/** Railing patterns (index into the kit of patterns.js). */
export const RAIL = Object.freeze({
  NONE: 0,
  FON: 1, // Fontanka: paired balusters between granite pedestals
  MOI: 2, // Moika: ring frieze over five square cells
  GRI: 3, // Griboyedov and Kryukov canals: cast-iron balusters between stout granite pedestals
  SOV: 4, // Soviet upright ovals
  DEF: 5, // plain iron bars
  BRG: 6, // 19th century bridge default: bars under a ring frieze
  ANI: 7, // Anichkov Bridge
  PAL: 8, // Palace Bridge lattice
  TRI: 9, // Trinity Bridge: art nouveau, rings and lilies between uprights
  EGY: 10, // Egyptian Bridge: lotus uprights under a band of discs
  FAN: 11, // Bank Bridge: sunbursts of bars
  LION: 12, // Lion and Pochtamtsky bridges: plain uprights crossed by diagonals
});

/** Granite pedestals and other instanced stone (index into the kit). */
export const POST = Object.freeze({
  NONE: 0,
  FON: 1,
  MOI: 2,
  GRI: 3,
  SOV: 4,
  CORNER: 5, // 0.8 x 0.8 x 1.2 where a railing meets a bridge of another type
  OBELISK: 6, // square granite obelisk with gilded ball and two lanterns
  TORCHERE: 7, // lantern on a granite pillar
  BRG: 8, // cast-iron bridge post
  RING: 9, // mooring ring (iron) in the face of a wall
  NEVALAMP: 10, // cast-iron lamp column of the Neva bridges: two lanterns on a cross-arm and one on top
  CANDELABRA: 11, // Trinity Bridge: column with four lanterns on scrolls
  ROUND_OBELISK: 12, // Fontanka bridges: granite obelisk with a lantern (round in life, eight-sided here)
  PED_HORSE: 13, // Anichkov Bridge: granite pedestal 3.05 x 1.9 x 1.95 under a horse tamer (measured on photographs)
  PED_SPHINX: 14, // Egyptian Bridge: nothing here; its corners (obelisks, parapets, sphinxes) are the landmark model's (egyptian-bridge.js)
  PED_GRIFFIN: 15, // Bank Bridge: pedestal 1.7 x 1.2 x 1.5 under a griffin
  PED_LION: 16, // Lion Bridge: pedestal 2.0 x 1.1 x 1.4 under a lion
});

/**
 * Top of the sculpture pedestals (where the anchors of `ctx.world.bridges` stand), metres above their foot,
 * and their size in plan (along, across).
 */
export const PEDESTALS = Object.freeze({
  [POST.PED_HORSE]: { top: 1.95, along: 3.05, across: 1.9 },
  [POST.PED_GRIFFIN]: { top: 1.5, along: 1.7, across: 1.2 },
  [POST.PED_LION]: { top: 1.4, along: 2.0, across: 1.1 },
});

/** Wall treatments. */
export const WALL = Object.freeze({ NONE: 0, CANAL: 1, NEVA: 2, SLOPE: 3, LOW: 4 });

/**
 * Measures per railing type, metres (street.md 7.3). `post`: the pedestal that stands at the joints, `postW`
 * its size along the railing; `clear`: nominal iron length of a bay; `pitch` = clear + postW; `ironH`: height
 * of the iron; `lift`: gap between the stone and the bottom rail.
 */
export const RAILINGS = Object.freeze({
  [RAIL.FON]: { post: POST.FON, postW: 0.55, clear: 2.5, pitch: 3.05, ironH: 0.85, lift: 0.06, postH: 0.98 },
  [RAIL.MOI]: { post: POST.MOI, postW: 0.6, clear: 3.15, pitch: 3.75, ironH: 0.8, lift: 0.07, postH: 0.95 },
  // from photographs (street.md 7.3 `R-GRI`): 14 balusters a bay, the pedestal half a metre wide with a rough block on its cap
  [RAIL.GRI]: { post: POST.GRI, postW: 0.5, clear: 2.4, pitch: 2.9, ironH: 0.92, lift: 0.05, postH: 1.36 },
  [RAIL.SOV]: { post: POST.SOV, postW: 0.25, clear: 2.75, pitch: 3.0, ironH: 0.95, lift: 0.05, postH: 1.05 },
  [RAIL.DEF]: { post: POST.NONE, postW: 0, clear: 2.4, pitch: 2.4, ironH: 1.0, lift: 0.0, postH: 1.05 },
  [RAIL.BRG]: { post: POST.BRG, postW: 0.14, clear: 2.1, pitch: 2.24, ironH: 1.05, lift: 0.0, postH: 1.2 },
  // two panels a bay, its own pilasters between them, no posts (measured on photographs)
  [RAIL.ANI]: { post: POST.NONE, postW: 0, clear: 3.46, pitch: 3.46, ironH: 1.05, lift: 0.0, postH: 1.05 },
  [RAIL.PAL]: { post: POST.BRG, postW: 0.14, clear: 2.4, pitch: 2.54, ironH: 1.1, lift: 0.0, postH: 1.25 },
  [RAIL.TRI]: { post: POST.BRG, postW: 0.14, clear: 2.6, pitch: 2.74, ironH: 1.15, lift: 0.0, postH: 1.3 },
  [RAIL.EGY]: { post: POST.BRG, postW: 0.14, clear: 2.0, pitch: 2.14, ironH: 1.05, lift: 0.0, postH: 1.2 },
  [RAIL.FAN]: { post: POST.BRG, postW: 0.12, clear: 1.8, pitch: 1.92, ironH: 1.0, lift: 0.0, postH: 1.12 },
  [RAIL.LION]: { post: POST.BRG, postW: 0.12, clear: 1.9, pitch: 2.02, ironH: 1.0, lift: 0.0, postH: 1.12 },
});

/** Iron colour of embankment railings (street.md 7.3 `#1C1E1F`), sRGB hex. */
export const IRON_COLOR = 0x1c1e1f;
/** Griboyedov canal iron `#2A2420`. */
export const IRON_GRI_COLOR = 0x2a2420;

/**
 * The treatment of a bank: the city's own rule (`banks.classify` of the city module; Petersburg: src/cities/spb/banks.js),
 * else a plain wall with iron bars where a retaining wall is mapped and a grass slope where none is.
 * @param {string|undefined} name `Water.n`
 * @param {string|undefined} kind `Water.k`
 * @param {number} e planar east of the point on the bank @param {number} n planar north
 * @param {boolean} walled a retaining wall is mapped along the bank here
 * @returns {{wall: number, rail: number, parapet: boolean}} `WALL`, `RAIL`; `parapet`: solid granite parapet
 *   (the Neva) instead of an iron railing
 */
export function classifyBank(name, kind, e, n, walled) {
  const { classify } = theCity().banks;
  if (classify) return classify(name, kind, e, n, walled);
  return walled ? { wall: WALL.CANAL, rail: RAIL.DEF, parapet: false } : { wall: WALL.SLOPE, rail: RAIL.NONE, parapet: false };
}

/** Whether an unwalled bank is a beach. Arguments as for `classifyBank`. */
export function isBeach(name, kind, e, n) {
  const { beach } = theCity().banks;
  return beach ? beach(name, kind, e, n) : kind === 'sea';
}

/** Whether a landmark model builds the corners of this bridge in stone (`banks.ownCorners`, names). @param {string} name */
export const ownCorners = (name) => !!name && theCity().banks.ownCorners.has(name);

/** Steepness of a grass bank as run over rise, and the widest it may get. */
export const SLOPE_RUN = 1.5;
export const SLOPE_MAX_WIDTH = 4.5;

/** Measures of the walls, metres (street.md 7.2). */
export const WALLS = Object.freeze({
  /** Batter of the face: horizontal run per metre of height (1:12). */
  batter: 1 / 12,
  /** The crown stone: height and how far it stands out from the top of the face. */
  crownH: 0.3,
  crownOut: 0.12,
  /** The Neva parapet: height, width, plinth, piers. */
  parapetH: 1.0,
  parapetW: 0.45,
  plinthH: 0.25,
  plinthOut: 0.04,
  pierL: 1.2,
  pierW: 0.6,
  pierH: 1.1,
  pierPitch: 24,
  /** The low granite course of grass banks (R-BAN): width, height. */
  lowW: 0.5,
  lowH: 0.45,
  /** Mooring rings: spacing and depth below the crown. */
  ringPitch: 16,
  ringDrop: 1.2,
});
