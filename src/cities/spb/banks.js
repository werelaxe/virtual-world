/**
 * Which waterway of Saint Petersburg gets which embankment (docs/style/README.md rule 16, street.md 7.2-7.3). Read through
 * the city module: `theCity().banks` (../index.js).
 */
import { WALL, RAIL } from '../../world/embankments/rules.js';

/**
 * Bridges (data name) whose landmark model builds their corners in stone, the parapet of the wings included: the embankment sets no
 * pedestal of its own there and lets its iron run into the stone, and the bridges layer puts no iron on the wings.
 */
const OWN_CORNERS = Object.freeze(new Set(['Египетский мост']));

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
function classifyBank(name, kind, e, n, walled, boxes = SPB_BOXES) {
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
function isBeach(name, kind, e, n, boxes = SPB_BOXES) {
  if (kind === 'sea' || name === 'Невская губа' || name === 'Финский залив') return true;
  return NEVA.has(name) && inBox(boxes.fortress, e, n);
}

export default {
  classify: classifyBank,
  beach: isBeach,
  ownCorners: OWN_CORNERS,
};
