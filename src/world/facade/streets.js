/**
 * Named streets that matter to the look of the fronts (pure, worker-safe): the parade tier A of street.md 2.1 and
 * the fronts that are floodlit at night (life.md 10.2: "ordinary facades of tier A streets" and the Neva
 * embankments).
 */

/** Lower case, `ё` as `е`, single spaces. */
export const normName = (s) => String(s || '').toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ').trim();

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

/** Fronts washed by floodlights besides tier A: the Neva embankments of the ensemble (life.md 10.1, 10.2). */
const FLOOD_EXTRA = new Set(['набережная Кутузова', 'Петровская набережная', 'Набережная Кутузова'].map(normName));

/**
 * Is a way of this name a tier A street at planar east `e`?
 * @param {string} name `n` of the way
 * @param {number} e planar east metres of the point considered
 */
export function isTierA(name, e) {
  const n = normName(name);
  return !!n && TIER_A_NAMES.has(n) && !(n === 'невский проспект' && e > VOSSTANIYA_E);
}

/**
 * Are the fronts on a way of this name floodlit at night (life.md 10.2)?
 * @param {string} name
 * @param {number} e planar east metres
 */
export function isFloodlit(name, e) {
  return isTierA(name, e) || FLOOD_EXTRA.has(normName(name));
}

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
 * How the fronts on a way of this name are floodlit: 0 not, 1 until about 01:00, 2 a Neva front (to sunrise in the
 * navigation season).
 * @param {string} name
 * @param {number} e planar east metres
 * @returns {0|1|2}
 */
export function floodKind(name, e) {
  if (!isFloodlit(name, e)) return 0;
  return NEVA_FRONTS.has(normName(name)) ? 2 : 1;
}
