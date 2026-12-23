/**
 * Which waterway gets which embankment (docs/style/README.md rule 16, street.md 7.2-7.3), and the measures
 * of every railing type. DOM-free.
 *
 * The rule works from the name of the water (`Water.n`), its kind, the position, and whether OSM maps a
 * retaining wall along the bank there (`Barrier.wt`). Mapped walls are reliable on the canals (80-90 % of
 * their banks) and unreliable on the central Neva, so the Neva inside the historic centre is granite by rule.
 */

/** Railing patterns (index into the kit of patterns.js). */
export const RAIL = Object.freeze({
  NONE: 0,
  FON: 1, // Fontanka: paired balusters between granite pedestals
  MOI: 2, // Moika: ring frieze over five square cells
  GRI: 3, // Griboyedov and Kryukov canals: thin bars with tiny arches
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

/**
 * Bridges (data name) whose landmark model builds their corners in stone, the parapet of the wings included: the embankment sets no
 * pedestal of its own there and lets its iron run into the stone, and the bridges layer puts no iron on the wings.
 */
export const OWN_CORNERS = Object.freeze(new Set(['Египетский мост']));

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
  [RAIL.GRI]: { post: POST.GRI, postW: 0.36, clear: 1.7, pitch: 2.06, ironH: 0.92, lift: 0.05, postH: 1.05 },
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

const NEVA = new Set(['Нева', 'Большая Нева', 'Малая Нева', 'Большая Невка']);
const OUTER_NEVA = new Set(['Малая Невка', 'Средняя Невка', 'Невская губа', 'Финский залив']);
// 'Южный канал': the granite-walled canal of New Holland from the Moika under the Arch into the basin
const KRYUKOV = new Set(['Крюков канал', 'Зимняя канавка', 'Адмиралтейский канал', 'Ново-Адмиралтейский канал', 'Южный канал']);
const SOVIET = new Set(['Карповка', 'Смоленка', 'Пряжка', 'Ждановка', 'Обводный канал', 'Чёрная речка', 'Охта', 'Волковка', 'Монастырка', 'Екатерингофка', 'Таракановка']);

/**
 * City-specific boxes in planar metres (east, north from the city origin at Palace Square).
 * `centre`: where the Neva is granite whether or not a wall is mapped. `fortress`: Zayachy Island, whose
 * shore is a beach under the fortress walls. `gardens`: the Moika along the Field of Mars and the
 * Mikhailovsky Garden, grass banks with a low granite course (R-BAN).
 */
export const SPB_BOXES = Object.freeze({
  centre: [-3100, -1500, 3300, 2700],
  fortress: [-520, 900, 620, 1560],
  gardens: [640, 150, 1120, 360],
});

const inBox = (b, e, n) => e >= b[0] && e <= b[2] && n >= b[1] && n <= b[3];

/**
 * @param {string|undefined} name `Water.n`
 * @param {string|undefined} kind `Water.k`
 * @param {number} e planar east of the point on the bank @param {number} n planar north
 * @param {boolean} walled a retaining wall is mapped along the bank here
 * @param {typeof SPB_BOXES} [boxes]
 * @returns {{wall: number, rail: number, parapet: boolean}} `WALL`, `RAIL`; `parapet`: solid granite parapet
 *   (the Neva) instead of an iron railing
 */
export function classifyBank(name, kind, e, n, walled, boxes = SPB_BOXES) {
  if (NEVA.has(name)) {
    if (inBox(boxes.fortress, e, n)) return walled ? { wall: WALL.NEVA, rail: RAIL.NONE, parapet: true } : { wall: WALL.SLOPE, rail: RAIL.NONE, parapet: false };
    if (inBox(boxes.centre, e, n)) return { wall: WALL.NEVA, rail: RAIL.NONE, parapet: true };
    if (walled) return { wall: WALL.NEVA, rail: RAIL.SOV, parapet: false };
    return { wall: WALL.SLOPE, rail: RAIL.NONE, parapet: false };
  }
  if (name === 'Фонтанка') return { wall: WALL.CANAL, rail: RAIL.FON, parapet: false };
  if (name === 'Мойка') {
    if (!walled && inBox(boxes.gardens, e, n)) return { wall: WALL.LOW, rail: RAIL.NONE, parapet: false };
    return { wall: WALL.CANAL, rail: RAIL.MOI, parapet: false };
  }
  if (name === 'канал Грибоедова' || KRYUKOV.has(name)) return { wall: WALL.CANAL, rail: RAIL.GRI, parapet: false };
  if (name === 'Лебяжья канавка') return { wall: WALL.LOW, rail: RAIL.NONE, parapet: false };
  // a walled pool of the Summer Garden: its brick walls and kerb are the landmark model's (summer-garden-menagerie.js)
  if (name === 'Менажерийный пруд') return { wall: WALL.NONE, rail: RAIL.NONE, parapet: false };
  if (SOVIET.has(name) || OUTER_NEVA.has(name) || kind === 'sea') {
    return walled ? { wall: WALL.CANAL, rail: RAIL.SOV, parapet: false } : { wall: WALL.SLOPE, rail: RAIL.NONE, parapet: false };
  }
  // everything else: ponds, ditches, unnamed arms
  if (walled) return { wall: WALL.CANAL, rail: RAIL.DEF, parapet: false };
  return { wall: WALL.SLOPE, rail: RAIL.NONE, parapet: false };
}

/**
 * Whether an unwalled bank is a beach: the shore of Zayachy Island and the open gulf. Everywhere else on the Neva and
 * the Nevkas a bank without a wall is grass. Arguments as for `classifyBank`.
 */
export function isBeach(name, kind, e, n, boxes = SPB_BOXES) {
  if (kind === 'sea' || name === 'Невская губа' || name === 'Финский залив') return true;
  return NEVA.has(name) && inBox(boxes.fortress, e, n);
}

/** Steepness of a grass bank as run over rise, and the widest it may get. */
export const SLOPE_RUN = 1.5;
export const SLOPE_MAX_WIDTH = 4.5;

/** Measures of the walls, metres (street.md 7.2). */
export const WALLS = Object.freeze({
  /** Batter of the face: horizontal run per metre of height (1:12). */
  batter: 1 / 12,
  /** The crown stone: height and how far it stands out from the top of the face. */
  crownH: 0.3,
  crownOut: 0.1,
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
