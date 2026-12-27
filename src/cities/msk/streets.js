/**
 * Streets of Moscow by name and place: the tiers of docs/style-msk/street.md 2, which fronts are floodlit (life.md 10.2), how
 * much traffic they carry (life.md 3.4). One table for the facades, the signs, the lamps, the traffic and the people; key
 * `streets` of the city module (../index.js says what the shared code asks).
 *
 * The names are those of the OpenStreetMap extract of 23 December 2026. Many of them come again in the towns round the city
 * (a Никольская улица, a Комсомольский проспект), so a name counts only near the place that is meant.
 */
import { normName } from '../names.js';

const names = (list) => new Set(list.split(',').map(normName));

/**
 * The two rings as distances from the origin (Red Square), metres, one per equal sector of the compass from due west
 * anticlockwise. Measured on the ways of the extract: the Third Ring by its own carriageways (sectors without one are the
 * mean of their neighbours), the Garden Ring by the streets of `RING`.
 */
// prettier-ignore
const THIRD = [5596, 5572, 5565, 5508, 5366, 5422, 5449, 5471, 5420, 5252, 5154, 5159, 5333, 5609, 5655, 5754, 5913, 5634, 5360, 5551, 5719, 5907, 6054, 5847, 5742, 5739, 5826, 6001, 6281, 6542, 6479, 5298, 5037, 4996, 4949, 4736, 4517, 4058, 4156, 4425, 4706, 4620, 4579, 4570, 4562, 4553, 4545, 4536, 4744, 4788, 4510, 4328, 4294, 4355, 4416, 4478, 4539, 4600, 4661, 4786, 4933, 5080, 4945, 4930, 4867, 4804, 4919, 5191, 5380, 5400, 5440, 5501];
// prettier-ignore
const GARDEN = [2414, 2534, 2560, 2745, 2671, 2631, 2629, 2673, 2705, 2696, 2694, 2719, 2611, 2605, 2527, 2401, 2259, 2223, 2306, 2452, 2492, 2453, 2421, 2313, 2272, 2248, 2224, 2219, 2262, 2302, 2315, 2314, 2316, 2326, 2330, 2326];

/** Distance of a planar place from the origin as a share of a ring in that direction: below 1 inside it. */
function within(ring, e, n) {
  const N = ring.length;
  const t = ((Math.atan2(n, e) + Math.PI) / (2 * Math.PI)) * N - 0.5;
  const i = Math.floor(t);
  const f = t - i;
  const r = ring[(i + N) % N] * (1 - f) + ring[(i + 1 + N) % N] * f;
  return Math.hypot(e, n) / r;
}

/** Inside the Garden Ring, the ring itself with its fronts among it (the S of the style documents)? */
export const inGardenRing = (e, n) => within(GARDEN, e, n) < 1.05;
/** Inside the Third Ring (S and T)? */
export const inThirdRing = (e, n) => within(THIRD, e, n) < 1.01;
/** Within the ring motorway, roughly [E]: what lies beyond belongs to other towns. */
const inCity = (e, n) => Math.hypot(e, n) < 17500;

/** W: the expressways by name. Those of class trunk or motorway are W too; a limit of 80 is not known here. */
const FAST = names('Третье транспортное кольцо,МКАД,Московская кольцевая автомобильная дорога');
/** R: the Garden Ring, street by street and with its squares (other streets called «… Вал» are not on it). */
const RING = names(
  'Садовое кольцо,улица Земляной Вал,площадь Земляной Вал,Садовая-Черногрязская улица,Садовая-Спасская улица,Садовая-Сухаревская улица,' +
    'Садовая-Самотёчная улица,Садовая-Каретная улица,Садовая-Триумфальная улица,Садовая-Триумфальная улица (дублёр),Садовая-Кудринская улица,' +
    'Большая Садовая улица,Новинский бульвар,Смоленский бульвар,Зубовский бульвар,улица Крымский Вал,улица Коровий Вал,Житная улица,Валовая улица,' +
    'улица Зацепский Вал,Народная улица,Нижняя Краснохолмская улица,Самотёчная эстакада,Сухаревская эстакада,Большая Сухаревская площадь,' +
    'Малая Сухаревская площадь,Кудринская площадь,Смоленская площадь,Смоленская-Сенная площадь,Зубовская площадь,Триумфальная площадь,Калужская площадь,Таганская площадь,' +
    'Октябрьский тоннель,Новоарбатский тоннель',
);
/** R: the great radial roads. */
const RADIAL = names('улица Новый Арбат,Ленинский проспект,Кутузовский проспект,Ленинградский проспект,Комсомольский проспект,проспект Мира,Волгоградский проспект,Рязанский проспект,шоссе Энтузиастов');
/** A: the parade streets. */
export const TIER_A_NAMES = names(
  'Тверская улица,1-я Тверская-Ямская улица,Моховая улица,улица Охотный Ряд,Театральный проезд,улица Воздвиженка,улица Большая Лубянка,Лубянская площадь,улица Знаменка,улица Волхонка',
);
/** V: the ten boulevards of the ring (street.md 11.3) and Цветной. */
export const BOULEVARDS = Object.freeze([
  'Гоголевский бульвар', 'Никитский бульвар', 'Тверской бульвар', 'Страстной бульвар', 'Петровский бульвар', 'Рождественский бульвар',
  'Сретенский бульвар', 'Чистопрудный бульвар', 'Покровский бульвар', 'Яузский бульвар', 'Цветной бульвар',
]);
const TIER_V = names(BOULEVARDS.join());

const MAIN = new Set(['primary', 'secondary', 'primary_link', 'secondary_link']);
const ORDINARY = new Set(['tertiary', 'tertiary_link', 'residential', 'unclassified', 'road']);
const YARD = new Set(['service', 'living_street', 'track']);
const PATHS = new Set(['footway', 'path', 'steps', 'cycleway']);

/** The show street: Tverskaya. */
export const isMain = (name) => name === 'Тверская улица' || normName(name) === 'тверская улица';

/** Which list holds a name, remembered (it is asked for every way and every edge): 'W', 'R', 'r' (a radial road), 'A', 'V' or ''. */
const listed = new Map();
function listOf(name) {
  if (!name) return '';
  let l = listed.get(name);
  if (l === undefined) {
    const n = normName(name);
    l = FAST.has(n) ? 'W' : RING.has(n) ? 'R' : RADIAL.has(n) ? 'r' : TIER_A_NAMES.has(n) ? 'A' : TIER_V.has(n) ? 'V' : '';
    listed.set(name, l);
  }
  return l;
}

/**
 * The tier of a street, first match wins (street.md 2). Every carriageway has one, so the shared code never guesses the outer
 * districts from their houses (`complete`); the footways go by their class.
 * @param {string} name `n` of the way @param {string} cls its class
 * @param {number} e @param {number} n planar metres of the point considered
 * @returns {'W'|'R'|'A'|'V'|'P'|'B'|'C'|'D'|'E'|undefined}
 */
export function tierOf(name, cls, e, n) {
  if (cls === 'trunk' || cls === 'motorway' || cls === 'trunk_link' || cls === 'motorway_link') return 'W';
  const l = listOf(name);
  if (l === 'W') return 'W';
  if (l === 'r' && inCity(e, n)) return 'R';
  if ((l === 'R' || l === 'A' || l === 'V') && inThirdRing(e, n)) return l;
  if (cls === 'pedestrian') return 'P';
  if (PATHS.has(cls)) return undefined;
  if (MAIN.has(cls)) return 'B';
  if (YARD.has(cls)) return 'D';
  if (ORDINARY.has(cls)) return inThirdRing(e, n) ? 'C' : 'E';
  return undefined;
}

/** Floodlit fronts (life.md 10.2): everything on R, on A and on the embankments [the reach of these: E, inside the Third Ring]. */
export function flood(name, cls, e, n) {
  const t = tierOf(name, cls, e, n);
  if (t === 'R' || t === 'A') return 1;
  return name && normName(name).includes('набережная') && inThirdRing(e, n) ? 1 : 0;
}

/**
 * The rows of life.md 3.4 [E there]: moving cars per 100 m of one lane at the peak, at 13:00 and at 03:00, and the cars an hour
 * one lane carries. C: 100-250 a street of one lane, the middle of it.
 */
export const flows = Object.freeze([
  { peak: 4.5, mid: 2.6, night: 0.4, perHour: 900 }, // R
  { peak: 4.5, mid: 2.5, night: 0.5, perHour: 1500 }, // W
  { peak: 4.4, mid: 2.5, night: 0.3, perHour: 700 }, // A
  { peak: 4.0, mid: 2.0, night: 0.2, perHour: 600 }, // V
  { peak: 2.9, mid: 1.6, night: 0.15, perHour: 600 }, // B
  { peak: 1.0, mid: 0.6, night: 0.05, perHour: 175 }, // C
  { peak: 2.3, mid: 1.0, night: 0.1, perHour: 700 }, // E, its streets of two and three lanes each way
]);
const ROW = { R: 0, W: 1, A: 2, V: 3, B: 4, C: 5 };

/** Which row of `flows` a street belongs to, -1 for none: yards and the small streets of the districts go by their class. */
export function flowOf(name, cls, e, n) {
  if (cls === 'pedestrian' || PATHS.has(cls) || YARD.has(cls)) return -1;
  const t = tierOf(name, cls, e, n);
  if (t === 'E') return cls === 'tertiary' ? 6 : -1;
  return t && ROW[t] !== undefined ? ROW[t] : -1;
}

export default { complete: true, tierOf, isMain, flood, flows, flowOf };
