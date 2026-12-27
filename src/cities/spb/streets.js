/**
 * Streets of Saint Petersburg by name: the parade streets (tier A of docs/style/street.md 2.1), which fronts are floodlit
 * (life.md 10), how much traffic the named streets carry (life.md 3.4). One table for the facades, the signs, the lamps,
 * the traffic and the people; key `streets` of the city module (../index.js says what the shared code asks).
 */
import { normName } from '../names.js';

/** Tier A names (street.md 2.1). */
export const TIER_A_NAMES = new Set(
  [
    'Невский проспект', 'Дворцовая площадь', 'Дворцовый проезд', 'Дворцовая набережная', 'Адмиралтейская набережная',
    'Английская набережная', 'Университетская набережная', 'Адмиралтейский проспект', 'Большая Морская улица',
    'Малая Морская улица', 'Большая Конюшенная улица', 'Малая Конюшенная улица', 'Малая Садовая улица', 'Михайловская улица',
    'Итальянская улица', 'площадь Искусств', 'Инженерная улица', 'Исаакиевская площадь', 'Сенатская площадь',
    'площадь Островского', 'улица Зодчего Росси', 'Казанская площадь', 'Миллионная улица', 'Биржевая площадь',
    'Соляной переулок', 'набережная канала Грибоедова', 'Конногвардейский бульвар',
  ].map(normName),
);

/** Planar east coordinate of площадь Восстания: Nevsky is tier A west of it, B east of it. */
export const VOSSTANIYA_E = 2470;

/** Is this the show street of the city, Nevsky (all of it)? */
export const isMain = (name) => normName(name) === 'невский проспект';

/**
 * The tier the city's own list gives a street, or undefined where the class of the way decides.
 * @param {string} name `n` of the way @param {string} cls its class
 * @param {number} e planar east metres of the point considered
 */
export function tierOf(name, cls, e) {
  const n = normName(name);
  return n && TIER_A_NAMES.has(n) && !(n === 'невский проспект' && e > VOSSTANIYA_E) ? 'A' : undefined;
}

/** Fronts washed by floodlights besides tier A: the Neva embankments of the ensemble (life.md 10.1, 10.2). */
const FLOOD_EXTRA = new Set(['набережная Кутузова', 'Петровская набережная', 'Набережная Кутузова'].map(normName));

/**
 * The Neva fronts of the ensemble, whose architectural lighting stays on after 01:00 while the bridges are open in
 * the navigation season (life.md 10.1: "except the Neva ensemble and the bridges").
 */
const NEVA_FRONTS = new Set(
  [
    'Дворцовая набережная', 'Адмиралтейская набережная', 'Английская набережная', 'Университетская набережная',
    'набережная Кутузова', 'Петровская набережная',
  ].map(normName),
);

/**
 * How the fronts on a way of this name are floodlit (life.md 10.2: "ordinary facades of tier A streets" and the Neva
 * embankments): 0 not, 1 until about 01:00, 2 a Neva front (to sunrise in the navigation season).
 */
export function flood(name, cls, e) {
  if (tierOf(name, cls, e) !== 'A' && !FLOOD_EXTRA.has(normName(name))) return 0;
  return NEVA_FRONTS.has(normName(name)) ? 2 : 1;
}

/** Neva embankments (life.md §3.4: 700 veh/h per lane). */
const NEVA_EMBANKMENTS = ['Дворцовая набережная', 'Адмиралтейская набережная', 'Английская набережная', 'Университетская набережная', 'Кутузова', 'Петровская набережная', 'Пироговская набережная', 'Свердловская набережная', 'Синопская набережная', 'Робеспьера', 'Макарова'];
/** Small river and canal embankments (one-way, 1-2 lanes). */
const CANAL_WORDS = ['Фонтанки', 'Мойки', 'Грибоедова', 'Крюкова', 'Обводного', 'Карповки', 'Ждановки', 'Зимней канавки', 'Лебяжьей канавки'];

/** x (world, metres east of the origin) of площадь Восстания: Nevsky east of it is "Old Nevsky", tier B. */
const VOSSTANIYA_X = 2490;

/**
 * Rows of life.md 3.4 that go by the name of the street: moving cars per 100 m of one lane at the peak, at 13:00 and at
 * 03:00, and the cars an hour one lane carries (`perHour`; left out: by the class of the street).
 */
const NEVSKY = 0;
const OLD_NEVSKY = 1;
const NEVA = 2;
const CANAL = 3;
const CANAL_LANE = 4;
export const flows = Object.freeze([
  { peak: 3.7, mid: 2.3, night: 0.1, perHour: 550 },
  { peak: 2.9, mid: 1.6, night: 0.1 },
  { peak: 2.8, mid: 1.4, night: 0.2, perHour: 700 },
  { peak: 2.3, mid: 1.2, night: 0.05, perHour: 350 },
  { peak: 2.3, mid: 1.2, night: 0.05, perHour: 250 },
]);

/** Which row of `flows` a street belongs to, -1 for none. `cls` without its `_link`, `e` where the street begins. */
export function flowOf(name, cls, e) {
  if (name === 'Невский проспект') return e > VOSSTANIYA_X ? OLD_NEVSKY : NEVSKY;
  for (const w of NEVA_EMBANKMENTS) if (name.includes(w)) return NEVA;
  if (name.includes('набережная') || name.includes('канала')) for (const w of CANAL_WORDS) if (name.includes(w)) return cls === 'residential' || cls === 'unclassified' ? CANAL_LANE : CANAL;
  return -1;
}

export default { tierOf, isMain, flood, flows, flowOf };
