/**
 * How much road traffic there is: street tiers (street.md §2.1), moving-car densities per tier (life.md §3.4)
 * and the master clock of life.md §2 (hour of the day, day of the week, month, weather). Pure functions.
 *
 * ```js
 * const tier = streetTier(graph, edge);                      // 'A' | 'B' | 'C' | 'D' | 'P'
 * const k = laneDensity(graph, edge);                        // moving cars per 100 m of one lane at factor 1
 * const f = carFactor(env.time, env.dayOfYear, weather);     // 0..1.2: hour x day type x month x weather
 * ```
 */

/** Tier A street names (street.md §2.1). Nevsky east of площадь Восстания is tier B (handled by position). */
export const TIER_A = Object.freeze([
  'Невский проспект',
  'Дворцовая площадь',
  'Дворцовый проезд',
  'Дворцовая набережная',
  'Адмиралтейская набережная',
  'Английская набережная',
  'Университетская набережная',
  'Адмиралтейский проспект',
  'Большая Морская улица',
  'Малая Морская улица',
  'Большая Конюшенная улица',
  'Малая Конюшенная улица',
  'Малая Садовая улица',
  'Михайловская улица',
  'Итальянская улица',
  'площадь Искусств',
  'Инженерная улица',
  'Исаакиевская площадь',
  'Сенатская площадь',
  'площадь Островского',
  'улица Зодчего Росси',
  'Казанская площадь',
  'Миллионная улица',
  'Биржевая площадь',
  'Соляной переулок',
  'набережная канала Грибоедова',
  'Конногвардейский бульвар',
]);

/** Neva embankments (life.md §3.4: 700 veh/h per lane). */
const NEVA_EMBANKMENTS = ['Дворцовая набережная', 'Адмиралтейская набережная', 'Английская набережная', 'Университетская набережная', 'Кутузова', 'Петровская набережная', 'Пироговская набережная', 'Свердловская набережная', 'Синопская набережная', 'Робеспьера', 'Макарова'];
/** Small river and canal embankments (one-way, 1-2 lanes). */
const CANAL_WORDS = ['Фонтанки', 'Мойки', 'Грибоедова', 'Крюкова', 'Обводного', 'Карповки', 'Ждановки', 'Зимней канавки', 'Лебяжьей канавки'];

/** x (world, metres east of the origin) of площадь Восстания: Nevsky east of it is "Old Nevsky", tier B. */
const VOSSTANIYA_X = 2490;

const tierCache = new WeakMap();

/**
 * Tier of an edge of the street graph (street.md §2.1, without the Soviet-district test).
 * @param {import('../nav/graph.js').NavGraph} g @param {number} e edge
 * @returns {'A'|'B'|'C'|'D'|'P'}
 */
export function streetTier(g, e) {
  let cache = tierCache.get(g);
  if (!cache) {
    cache = new Uint8Array(g.edgeCount);
    tierCache.set(g, cache);
  }
  const c = cache[e];
  if (c) return 'ABCDP'[c - 1];
  const t = computeTier(g, e);
  cache[e] = 'ABCDP'.indexOf(t) + 1;
  return t;
}

function computeTier(g, e) {
  const k = g.className(e);
  if (k === 'pedestrian' || k === 'footway' || k === 'path' || k === 'steps' || k === 'cycleway') return 'P';
  const name = g.nameOf(e);
  if (name && TIER_A.includes(name)) {
    if (name === 'Невский проспект' && g.nodeX[g.edgeA[e]] > VOSSTANIYA_X) return 'B';
    return 'A';
  }
  const base = k.endsWith('_link') ? k.slice(0, -5) : k;
  if (base === 'primary' || base === 'secondary' || base === 'trunk' || base === 'motorway') return 'B';
  if (g.edgeLf[e] + g.edgeLb[e] >= 4) return 'B';
  if (base === 'tertiary' || base === 'residential' || base === 'unclassified' || base === 'road') return 'C';
  return 'D';
}

/**
 * Moving cars per 100 m of one lane at activity factor 1.00 (the peak column of life.md §3.4).
 * @param {import('../nav/graph.js').NavGraph} g @param {number} e
 */
export function laneDensity(g, e) {
  const name = g.nameOf(e);
  const k = g.className(e);
  const base = k.endsWith('_link') ? k.slice(0, -5) : k;
  if (name === 'Невский проспект') return g.nodeX[g.edgeA[e]] > VOSSTANIYA_X ? 2.9 : 3.7;
  if (name) {
    for (const w of NEVA_EMBANKMENTS) if (name.includes(w)) return 2.8;
    if (name.includes('набережная') || name.includes('канала')) for (const w of CANAL_WORDS) if (name.includes(w)) return 2.3;
  }
  switch (base) {
    case 'motorway':
    case 'trunk':
    case 'primary':
      return 2.9;
    case 'secondary':
      return 2.4;
    case 'tertiary':
      return 1.1;
    case 'unclassified':
    case 'residential':
    case 'road':
      return 0.6;
    case 'living_street':
      return 0.12;
    case 'service':
      return 0.05;
    default:
      return 0;
  }
}

/** Hourly activity of cars, weekdays and weekends (life.md §2.3), index = hour. */
export const CARS_WD = Object.freeze([0.15, 0.1, 0.07, 0.05, 0.05, 0.1, 0.3, 0.6, 0.9, 1.0, 0.9, 0.85, 0.85, 0.85, 0.88, 0.9, 0.95, 1.0, 1.0, 0.9, 0.7, 0.55, 0.4, 0.25]);
export const CARS_WE = Object.freeze([0.25, 0.18, 0.12, 0.08, 0.06, 0.07, 0.1, 0.18, 0.3, 0.45, 0.6, 0.75, 0.85, 0.9, 0.95, 1.0, 1.0, 1.0, 0.95, 0.9, 0.8, 0.65, 0.5, 0.35]);
/** Month factor of cars (life.md §2.2). */
export const CARS_MONTH = Object.freeze([0.95, 1.0, 1.0, 1.0, 1.0, 0.95, 0.85, 0.85, 1.05, 1.05, 1.0, 1.05]);

const MONTH_START = [1, 32, 60, 91, 121, 152, 182, 213, 244, 274, 305, 335];

/** Month index 0..11 of a day of the year (non-leap). */
export function monthOf(dayOfYear) {
  let m = 0;
  for (let i = 0; i < 12; i++) if (dayOfYear >= MONTH_START[i]) m = i;
  return m;
}

/** Day of the week, 0 = Monday (life.md §0: `(dayOfYear + 2) mod 7` for 2026). */
export function dayOfWeek(dayOfYear) {
  return (((dayOfYear + 2) % 7) + 7) % 7;
}

/**
 * Hour factor of moving cars, interpolated between the hours (life.md §2.3).
 * @param {number} hour 0..24 @param {number} dayOfYear
 */
export function hourFactor(hour, dayOfYear) {
  const h = ((hour % 24) + 24) % 24;
  const i = Math.floor(h);
  const t = h - i;
  const dow = dayOfWeek(dayOfYear);
  // the night after Friday and Saturday belongs to the weekend table
  const we = dow >= 5;
  const tab = we ? CARS_WE : CARS_WD;
  return tab[i] + (tab[(i + 1) % 24] - tab[i]) * t;
}

/**
 * @typedef {Object} WeatherState
 * @property {number} [rain] 0..1 @property {number} [snow] 0..1 @property {number} [fog] 0..1 (visibility loss)
 * @property {number} [wind] m/s
 */

/**
 * Weather factors of cars (life.md §2.4): count and speed.
 * @param {WeatherState} w
 * @returns {{count: number, speed: number}}
 */
export function weatherFactor(w = {}) {
  let count = 1;
  let speed = 1;
  const rain = w.rain || 0;
  const snow = w.snow || 0;
  if (rain > 0.75) {
    count = 1.1;
    speed = 0.8;
  } else if (rain > 0.3) {
    count = 1.1;
    speed = 0.9;
  } else if (rain > 0.05) {
    count = 1.05;
    speed = 0.95;
  }
  if (snow > 0.1) {
    count = Math.min(count, 0.9);
    speed = Math.min(speed, 0.7);
  }
  if ((w.fog || 0) > 0.5) speed = Math.min(speed, 0.85);
  return { count, speed };
}

/**
 * The car activity factor of the master clock: hour x month x weather (life.md §2).
 * @param {number} hour @param {number} dayOfYear @param {WeatherState} [weather]
 */
export function carFactor(hour, dayOfYear, weather) {
  return hourFactor(hour, dayOfYear) * CARS_MONTH[monthOf(dayOfYear)] * weatherFactor(weather).count;
}

/**
 * Kerb occupancy of parked cars by tier (street.md §2.2): A 0-20 %, B 30-50 %, C 85-95 %, D 40-60 %.
 * @param {'A'|'B'|'C'|'D'|'P'} tier @param {string} name street name (Nevsky has none at all)
 * @returns {number} 0..1, the middle of the range
 */
export function kerbOccupancy(tier, name = '') {
  if (name === 'Невский проспект') return 0;
  switch (tier) {
    case 'A':
      return 0.12;
    case 'B':
      return 0.4;
    case 'C':
      return 0.9;
    case 'D':
      return 0.5;
    default:
      return 0;
  }
}
