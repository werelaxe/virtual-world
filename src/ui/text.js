/**
 * Russian wording of the interface: names of the style classes and building kinds, number, date and key
 * formatting. Pure functions, no DOM (covered by tests/ui.test.js).
 *
 * Typography rules used throughout: a no-break space between a number and its unit, an en dash in ranges,
 * «ёлочки» for quotes, a decimal comma.
 */

import { theCity } from '../cities/index.js';

export const NBSP = ' ';

/** The 14 style classes of the field `ar` (docs/style/architecture.md §3.2–3.15) in Russian. */
export const STYLE_NAMES = Object.freeze({
  petrine_baroque: 'петровское барокко',
  baroque: 'барокко',
  classicism: 'классицизм',
  eclectic: 'эклектика',
  brick_style: 'кирпичный стиль',
  art_nouveau: 'модерн',
  neoclassical_revival: 'неоклассицизм начала XX века',
  constructivism: 'конструктивизм',
  stalinist: 'сталинский неоклассицизм',
  khrushchev: 'типовая застройка 1950–1960-х годов',
  soviet_modernism: 'советский модернизм',
  contemporary: 'современная архитектура',
  industrial: 'промышленная архитектура',
  utility: 'хозяйственная постройка',
});

/** Short forms for the one-line label under the crosshair. */
export const STYLE_SHORT = Object.freeze({
  ...STYLE_NAMES,
  neoclassical_revival: 'неоклассицизм',
  stalinist: 'сталинский неоклассицизм',
  khrushchev: 'типовой дом 1950–1960-х',
  contemporary: 'современное здание',
  industrial: 'промышленное здание',
});

/** Approximate period of each style class, for the card of a building without a year. */
export const STYLE_PERIOD = Object.freeze({
  petrine_baroque: '1703–1730-е годы',
  baroque: '1740–1760-е годы',
  classicism: '1760–1830-е годы',
  eclectic: '1830–1890-е годы',
  brick_style: '1870–1910-е годы',
  art_nouveau: '1898–1914 годы',
  neoclassical_revival: '1905–1917 годы',
  constructivism: '1925–1934 годы',
  stalinist: '1933–1956 годы',
  khrushchev: '1957–1970 годы',
  soviet_modernism: '1965–1991 годы',
  contemporary: 'после 1991 года',
});

/** Values of `Building.k` in Russian. `yes` and unknown kinds have no label. */
export const BUILDING_KINDS = Object.freeze({
  apartments: 'жилой дом',
  residential: 'жилой дом',
  house: 'жилой дом',
  detached: 'жилой дом',
  dormitory: 'общежитие',
  hotel: 'гостиница',
  office: 'офисное здание',
  commercial: 'коммерческое здание',
  retail: 'магазин',
  store: 'магазин',
  mall: 'торговый центр',
  kiosk: 'киоск',
  industrial: 'промышленное здание',
  factory: 'фабричный корпус',
  manufacture: 'фабричный корпус',
  workshop: 'мастерская',
  warehouse: 'склад',
  hangar: 'ангар',
  depot: 'депо',
  garage: 'гараж',
  garages: 'гаражи',
  parking: 'паркинг',
  parking_entrance: 'въезд в паркинг',
  carport: 'навес',
  roof: 'навес',
  shed: 'сарай',
  barn: 'амбар',
  service: 'служебная постройка',
  garbage_shed: 'площадка для мусора',
  toilets: 'общественный туалет',
  guardhouse: 'караульное помещение',
  gatehouse: 'привратницкая',
  security_booth: 'пост охраны',
  school: 'школа',
  kindergarten: 'детский сад',
  college: 'колледж',
  university: 'учебный корпус',
  hospital: 'больница',
  clinic: 'поликлиника',
  policlinic: 'поликлиника',
  polyclinic: 'поликлиника',
  public: 'общественное здание',
  civic: 'общественное здание',
  government: 'административное здание',
  fire_station: 'пожарная часть',
  train_station: 'вокзал',
  transportation: 'транспортное здание',
  museum: 'музей',
  theatre: 'театр',
  pavilion: 'павильон',
  church: 'церковь',
  cathedral: 'собор',
  chapel: 'часовня',
  temple: 'храм',
  mosque: 'мечеть',
  synagogue: 'синагога',
  monastery: 'монастырь',
  campanile: 'колокольня',
  castle: 'замок',
  mansion: 'особняк',
  ruins: 'руины',
  bunker: 'бункер',
  shelter: 'укрытие',
  tower: 'башня',
  chimney: 'дымовая труба',
  water_tower: 'водонапорная башня',
  communications_tower: 'башня связи',
  cooling_tower: 'градирня',
  lighthouse: 'маяк',
  storage_tank: 'резервуар',
  gasometer: 'газгольдер',
  silo: 'силосная башня',
  greenhouse: 'оранжерея',
  sports_centre: 'спортивный комплекс',
  sports_hall: 'спортивный зал',
  stadium: 'стадион',
  stands: 'трибуны',
  grandstand: 'трибуны',
  ship: 'корабль',
  houseboat: 'плавучий дом',
  bridge: 'крытый переход',
  tent: 'шатёр',
  construction: 'строящееся здание',
});

/** Water kinds (`Tile.water[].k`). */
export const WATER_KINDS = Object.freeze({
  river: 'река',
  canal: 'канал',
  pond: 'пруд',
  lake: 'озеро',
  sea: 'залив',
  water: 'вода',
});

const MONTHS_GEN = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
const MONTH_DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

/**
 * Month (0..11) and day of the month of a day of the year of a non-leap year.
 * @param {number} dayOfYear 1..365
 * @returns {{month: number, day: number}}
 */
export function monthDay(dayOfYear) {
  let d = Math.max(1, Math.min(365, Math.round(dayOfYear)));
  for (let m = 0; m < 12; m++) {
    if (d <= MONTH_DAYS[m]) return { month: m, day: d };
    d -= MONTH_DAYS[m];
  }
  return { month: 11, day: 31 };
}

/** Day of the year (1..365) of a month (0..11) and a day. */
export function dayOfYear(month, day) {
  let d = day;
  for (let m = 0; m < month; m++) d += MONTH_DAYS[m];
  return d;
}

/** `172` -> `"21 июня"`. */
export function fmtDate(day) {
  const md = monthDay(day);
  return `${md.day}${NBSP}${MONTHS_GEN[md.month]}`;
}

/** Hours `13.5` -> `"13:30"`. */
export function fmtClock(hours) {
  const total = Math.floor((((hours % 24) + 24) % 24) * 60 + 1e-6);
  const hh = Math.floor(total / 60) % 24;
  const mm = total % 60;
  return `${hh < 10 ? '0' : ''}${hh}:${mm < 10 ? '0' : ''}${mm}`;
}

/** A number with a decimal comma and thin groups: `12345.6` -> `"12 345,6"`. */
export function fmtNum(value, digits = 0) {
  if (!Number.isFinite(value)) return '—';
  const neg = value < 0;
  const s = Math.abs(value).toFixed(digits);
  const dot = s.indexOf('.');
  let int = dot < 0 ? s : s.slice(0, dot);
  const frac = dot < 0 ? '' : s.slice(dot + 1);
  if (int.length > 4) int = int.replace(/\B(?=(\d{3})+(?!\d))/g, NBSP);
  return (neg && Number(s) !== 0 ? '−' : '') + int + (frac ? ',' + frac : '');
}

/** Metres -> `"850 м"` or `"1,2 км"`. */
export function fmtDist(m) {
  if (!Number.isFinite(m)) return '—';
  if (m < 995) return `${Math.max(0, Math.round(m / 10) * 10)}${NBSP}м`;
  if (m < 9950) return `${fmtNum(m / 1000, 1)}${NBSP}км`;
  return `${fmtNum(m / 1000)}${NBSP}км`;
}

/**
 * Russian plural form: `plural(3, 'этаж', 'этажа', 'этажей')` -> `'этажа'`.
 * @param {number} n @param {string} one @param {string} few @param {string} many
 */
export function plural(n, one, few, many) {
  const a = Math.abs(Math.round(n)) % 100;
  const b = a % 10;
  if (a > 10 && a < 20) return many;
  if (b === 1) return one;
  if (b >= 2 && b <= 4) return few;
  return many;
}

const COMPASS_SHORT = ['С', 'СВ', 'В', 'ЮВ', 'Ю', 'ЮЗ', 'З', 'СЗ'];
const COMPASS_LONG = ['север', 'северо-восток', 'восток', 'юго-восток', 'юг', 'юго-запад', 'запад', 'северо-запад'];

/** Compass point of a bearing in degrees: `compassPoint(118)` -> `'ЮВ'`. */
export function compassPoint(deg, long = false) {
  const k = Math.round((((deg % 360) + 360) % 360) / 45) % 8;
  return (long ? COMPASS_LONG : COMPASS_SHORT)[k];
}

const WIND_NAMES = ['северный', 'северо-восточный', 'восточный', 'юго-восточный', 'южный', 'юго-западный', 'западный', 'северо-западный'];

/** A wind by the direction it blows from: `windName(270)` -> `'западный'`. */
export function windName(fromDeg) {
  if (!Number.isFinite(fromDeg)) return '';
  return WIND_NAMES[Math.round((((fromDeg % 360) + 360) % 360) / 45) % 8];
}

/** Air temperature as a weather report prints it: `12.4` -> `"+12°"`, `-3` -> `"−3°"`, `0.2` -> `"0°"`. */
export function fmtTemp(celsius) {
  if (!Number.isFinite(celsius)) return '';
  const t = Math.round(celsius);
  return `${t > 0 ? '+' : t < 0 ? '−' : ''}${Math.abs(t)}°`;
}

/* -------------------------------------------------------------------------------------------- streets */

// Type words of a street name, as they are written on the city's plates (docs/style/street.md §3.2).
const STREET_TYPES = [
  'проспект', 'улица', 'переулок', 'набережная', 'площадь', 'бульвар', 'линия', 'шоссе', 'проезд', 'мост',
  'аллея', 'тупик', 'дорога', 'остров', 'канал', 'сад', 'парк', 'сквер', 'спуск', 'тракт', 'дорожка',
  // Moscow has these as well
  'просек', 'просека', 'тропа', 'тоннель', 'эстакада',
];

/**
 * Split a street name the way the navy plates of the city do: the proper name large, the type word small.
 * `"Невский проспект"` -> `{ name: 'Невский', type: 'проспект' }`,
 * `"набережная реки Мойки"` -> `{ name: 'реки Мойки', type: 'набережная' }`,
 * `"7-я линия В.О."` -> `{ name: '7-я линия', type: 'В.О.' }`.
 * @param {string} full
 * @returns {{name: string, type: string}}
 */
export function splitStreetName(full) {
  const s = String(full || '').trim().replace(/\s+/g, ' ');
  if (!s) return { name: '', type: '' };
  const vo = /^(.*линия)\s+(В\.\s?О\.)$/i.exec(s);
  if (vo) return { name: vo[1], type: 'В.О.' };
  const words = s.split(' ');
  if (words.length < 2) return { name: s, type: '' };
  const first = words[0].toLowerCase();
  const last = words[words.length - 1].toLowerCase();
  if (STREET_TYPES.includes(last)) return { name: words.slice(0, -1).join(' '), type: last };
  if (STREET_TYPES.includes(first)) return { name: words.slice(1).join(' '), type: first };
  return { name: s, type: '' };
}

/**
 * A short form of an address for the label under the crosshair: `"Невский проспект, 28"` -> `"Невский пр., 28"`.
 * @param {string} ad
 */
export function shortAddress(ad) {
  let s = tidyAddress(ad);
  for (const [word, short] of ADDRESS_SHORT) s = s.replace(word, short);
  return s;
}

/**
 * An address as it is printed: a range of house numbers takes an en dash (`"18-20"` -> `"18–20"`), and in a city that says so
 * (`address.long` of its module) the parts of a house are written out: `"13 к2 с1"` -> `"13, корп. 2, стр. 1"`.
 * @param {string} ad
 */
export function tidyAddress(ad) {
  const { long } = theCity().address;
  return (long ? longParts(String(ad || '')) : String(ad || ''))
    .replace(/(\d)\s?-\s?(\d)/g, '$1–$2')
    .replace(/(\d)\s*лит\.?\s*([А-ЯЁA-Z])(?![а-яёa-z])/g, '$1, литера $2')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Corpus, building and ownership in the number, which follows the last comma; OSM writes some of them with Latin letters. */
function longParts(ad) {
  const at = ad.lastIndexOf(',') + 1;
  const number = ad
    .slice(at)
    .replace(/(^|\s)вл\.?\s*(?=\d)/, '$1вл. ')
    .replace(/([\dА-ЯЁA-Z])\s*[кk](?=\d)/g, '$1, корп. ')
    .replace(/([\dА-ЯЁA-Z])\s*[сc](?=\d)/g, '$1, стр. ');
  return ad.slice(0, at) + number;
}

// `\b` knows only Latin letters, so word boundaries are spelled out for Cyrillic.
const ADDRESS_SHORT = [
  ['проспект', 'пр.'],
  ['улица', 'ул.'],
  ['переулок', 'пер.'],
  ['набережная', 'наб.'],
  ['площадь', 'пл.'],
  ['бульвар', 'бул.'],
  ['канала', 'кан.'],
  ['реки', 'р.'],
].map(([word, short]) => [new RegExp(`(?<![а-яёА-ЯЁ])${word}(?![а-яёА-ЯЁ])`, 'g'), short]);

/** First letter in upper case. */
export function capitalize(s) {
  return s ? s[0].toUpperCase() + s.slice(1) : s;
}

/* ------------------------------------------------------------------------------------------ buildings */

/**
 * True when the data about a building can be stated as fact: it has a name or belongs to a landmark.
 * Years and styles of the other houses come from registers and from an estimate by their neighbours
 * (docs/style/sources.md §10), so the interface words them as likely, not certain.
 * @param {{n?: string, landmark?: string|null}} b
 */
export function isDocumented(b) {
  return !!(b && (b.n || b.landmark));
}

/** Where an approximate year comes from (`ys` 5..8, docs/data-format.md "Fact sources"), for the card. */
const YEAR_APPROX_SOURCE = {
  5: 'по реестру жилого фонда',
  6: 'по реестру памятников',
  7: 'по OpenStreetMap',
  8: 'по Викиданным',
};

const isStructural = (ar) => ar === 'utility' || ar === 'industrial';

/**
 * How certain the year and the style of a building are. The tile record says where each comes from
 * (`ys`, `as`: docs/data-format.md "Fact sources"): a year from the landmark table, the heritage list,
 * an exact OSM tag or Wikidata (ys 1..4) is a fact; a housing-register year (5) and approximate datings (6..8)
 * are not. A style from a tag or a register (as 1, 2) is a fact, an estimate (4) is not, and a style derived
 * from the year (3) only when that year is a fact outside 1898..1917, where three styles were built side by side.
 * Tiles baked without the codes (missing = unknown) fall back to `isDocumented`.
 * @param {{yr?: number, ys?: number, ar?: string, as?: number, n?: string, landmark?: string|null}} b
 * @returns {{year: 'exact'|'approx'|null, style: 'sure'|'likely'|null}}
 */
export function factCertainty(b) {
  const doc = isDocumented(b);
  let year = null;
  if (b && b.yr) {
    if (b.ys >= 1 && b.ys <= 4) year = 'exact';
    else if (b.ys >= 5 && b.ys <= 8) year = 'approx';
    else year = doc ? 'exact' : 'approx';
  }
  let style = null;
  if (b && b.ar) {
    if (isStructural(b.ar) || b.as === 1 || b.as === 2) style = 'sure';
    else if (b.as === 3) style = year === 'exact' && !(b.yr >= 1898 && b.yr <= 1917) ? 'sure' : 'likely';
    else if (b.as === 4) style = 'likely';
    else style = doc ? 'sure' : 'likely';
  }
  return { year, style };
}

/** Why the card words a fact as likely, from the source codes; '' when the codes are unknown. */
function doubtNote(b, f) {
  const why = [];
  if (f.year === 'approx') {
    if (b.ys === 5) why.push('Год взят из реестра жилого фонда: там нередко стоит год перестройки дома.');
    else if (b.ys >= 6 && b.ys <= 8) why.push('Источник датирует здание лишь приблизительно.');
    else return '';
  }
  if (f.style === 'likely') {
    if (b.as === 4) why.push('Стиль оценён по соседней застройке и типу здания.');
    else if (b.as === 3 && b.yr >= 1898 && b.yr <= 1917) {
      why.push(`Стиль выведен из года постройки: в${NBSP}1898–1917${NBSP}годах рядом строили эклектику, модерн и неоклассицизм.`);
    } else if (b.as === 3) why.push('Стиль выведен из приблизительного года постройки.');
    else return '';
  }
  return why.length ? `${why.join(' ')} Возможны неточности.` : '';
}

/** Era of a year, in words, for buildings without a style class. */
function centuryOf(year) {
  const c = Math.floor((year - 1) / 100) + 1;
  const roman = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX', 'XXI'];
  return roman[c] ? `${roman[c]}${NBSP}век` : '';
}

/**
 * The one-line label under the crosshair for a building.
 * @param {Object} b indexed building (`n`, `ad`, `yr`, `ar`, `k`, `landmark`)
 * @returns {{title: string, sub: string}}
 */
export function buildingLabel(b) {
  const f = factCertainty(b);
  const kind = BUILDING_KINDS[b.k] || '';
  const title = b.n || (b.ad ? capitalize(tidyAddress(b.ad)) : kind ? capitalize(kind) : 'Здание без адреса');
  const parts = [];
  if (b.n && b.ad) parts.push(shortAddress(b.ad));
  if (b.yr) parts.push(f.year === 'exact' ? String(b.yr) : `≈${NBSP}${b.yr}`);
  const style = STYLE_SHORT[b.ar];
  if (style && style !== title.toLowerCase()) parts.push(f.style === 'sure' ? style : `вероятно, ${style}`);
  return { title, sub: parts.join(' · ') };
}

/**
 * The architects of a building, from the data field `arc` («И. О. Фамилия; …», docs/data-format.md).
 * @param {string} [arc] @returns {string[]}
 */
export function architects(arc) {
  return String(arc || '')
    .split(';')
    .map((s) => s.trim())
    .filter(Boolean);
}

/**
 * Rows of the information card of an ordinary building: what the data knows, worded with the right
 * degree of certainty.
 * @param {Object} b indexed building
 * @returns {{kicker: string, title: string, rows: Array<[string, string]>, note: string}}
 */
export function buildingCard(b) {
  const f = factCertainty(b);
  const kind = BUILDING_KINDS[b.k] || '';
  const rows = [];
  const title = b.n || (b.ad ? capitalize(tidyAddress(b.ad)) : kind ? capitalize(kind) : 'Здание без адреса');
  if (b.n && b.ad) rows.push(['Адрес', capitalize(tidyAddress(b.ad))]);
  if (kind && title.toLowerCase() !== kind) rows.push(['Назначение', kind]);
  if (b.yr) {
    rows.push(['Год постройки', f.year === 'exact' ? `${b.yr}` : `около ${b.yr} (${YEAR_APPROX_SOURCE[b.ys] || 'по открытым реестрам'})`]);
  } else if (STYLE_PERIOD[b.ar]) {
    rows.push(['Время постройки', `предположительно ${STYLE_PERIOD[b.ar]}`]);
  }
  const arcs = architects(b.arc);
  if (arcs.length) rows.push([arcs.length > 1 ? 'Архитекторы' : 'Архитектор', arcs.join(', ')]);
  const style = STYLE_NAMES[b.ar];
  if (style) rows.push([isStructural(b.ar) ? 'Тип' : 'Стиль', f.style === 'sure' ? style : `вероятно, ${style}`]);
  if (b.lv && !b.nw) rows.push(['Этажей', String(b.lv)]);
  if (b.h) rows.push(['Высота', `около ${fmtNum(b.h)}${NBSP}м`]);
  let note = '';
  if (f.year === 'approx' || f.style === 'likely') {
    note =
      doubtNote(b, f) ||
      'Год и стиль рядовых домов взяты из открытых реестров, а там, где сведений нет, оценены по соседней застройке. Возможны неточности.';
  } else if (f.year === 'exact' && b.yr < 1840 && b.lv >= 5) {
    note = `Дата относится к первой постройке на участке: нынешний фасад, вероятно, появился позже, чем в ${b.yr}${NBSP}году.`;
  } else if (!b.yr && !style) {
    note = 'В открытых данных об этом здании почти ничего нет.';
  }
  const era = f.year === 'exact' ? centuryOf(b.yr) : '';
  return { kicker: era ? `Здание · ${era}` : 'Здание', title, rows, note };
}

/* --------------------------------------------------------------------------------------- landmark groups */

/** Titles of the groups of the «Места» panel, in display order. */
export const PLACE_GROUPS = Object.freeze([
  ['ensemble', 'Дворцы и ансамбли'],
  ['church', 'Храмы'],
  ['bridge', 'Мосты и набережные'],
  ['monument', 'Памятники'],
  ['museum', 'Музеи, театры, общественные здания'],
  ['garden', 'Сады, площади, улицы'],
  ['other', 'Другие места'],
]);

/**
 * Group of a landmark, guessed from its Russian name (the data has no category field). An entry of
 * `landmarks-info.json` may override it with its own `group`.
 * @param {{name?: string, style?: string, group?: string}} l
 * @returns {string} key of `PLACE_GROUPS`
 */
export function placeGroup(l) {
  if (l.group && PLACE_GROUPS.some((g) => g[0] === l.group)) return l.group;
  const n = ` ${String(l.name || '').toLowerCase()} `;
  const has = (re) => re.test(n);
  if (has(/стрелка/)) return 'ensemble';
  if (has(/памятник|колонна|обелиск|всадник|сфинкс|атлант|ши-цза|чижик|монумент|ворота|крейсер/)) return 'monument';
  if (has(/мост|канавк|набережн/)) return 'bridge';
  if (has(/собор|церковь|церкви|храм|базилика|спас |лавра|мечеть|синагога|кирха|часовн|монастыр/)) return 'church';
  if (has(/сад |сада |поле|площадь|парк|сквер|остров|голландия|улица/)) return 'garden';
  if (has(/дворец|замок|крепость|адмиралтейств|штаб|сенат|коллеги|институт/)) return 'ensemble';
  if (has(/музей|театр|кунсткамера|бирж|академия|вокзал|дом |домик|двор |манеж|елисеев|магазин|банк /)) return 'museum';
  return 'other';
}

/**
 * The fact rows of a landmark card. The card file has three free-text fields (`year`, `architect`, `style`);
 * the labels are chosen so that a sculptor is not called an architect and a cruiser's class is not a style.
 * @param {{year?: string, architect?: string, style?: string, group?: string}} p
 * @returns {Array<[string, string]>} label, value
 */
export function placeFacts(p) {
  const rows = [];
  const year = String(p.year || '').trim();
  if (year && year !== '—') {
    const label = /^\d{4}$/.test(year) ? 'Год' : /^(\d|[IVX]+\s)/.test(year) ? 'Годы' : 'История';
    rows.push([label, year]);
  }
  const who = String(p.architect || '').trim();
  if (who && who !== '—') {
    // Several people: a list, «A и B» (a name after «и»), or «и другие». «постаменты и установка — Бенуа» is one.
    const several = /[,;]| и [А-ЯЁA-Z]| и другие/.test(who);
    const roles = /—|инженер|скульптор|архитектор|общество|\(/i.test(who);
    let label;
    if (/верфь|завод/i.test(who)) label = 'Строитель';
    else if (roles) label = several ? 'Авторы' : 'Автор';
    else if (p.group === 'monument' || p.group === 'bridge') label = several ? 'Авторы' : 'Автор';
    else label = several ? 'Архитекторы' : 'Архитектор';
    rows.push([label, who]);
  }
  const style = String(p.style || '').trim();
  if (style && style !== '—') {
    const isStyle = /стиль|барокко|классици|ампир|модерн|эклект|историзм|ренессанс|монументализм|египет/i.test(style);
    rows.push([isStyle ? 'Стиль' : 'Тип', style]);
  }
  return rows;
}

/* ----------------------------------------------------------------------------------------------- keys */

const KEY_NAMES = {
  Space: 'Пробел',
  ShiftLeft: 'Shift',
  ShiftRight: 'Shift',
  ControlLeft: 'Ctrl',
  ControlRight: 'Ctrl',
  AltLeft: 'Alt',
  AltRight: 'Alt',
  Tab: 'Tab',
  Enter: 'Enter',
  Escape: 'Esc',
  ArrowUp: '↑',
  ArrowDown: '↓',
  ArrowLeft: '←',
  ArrowRight: '→',
  BracketLeft: '[',
  BracketRight: ']',
  Comma: ',',
  Period: '.',
  Minus: '−',
  Equal: '+',
  Backquote: '`',
};

/** `KeyboardEvent.code` -> what is printed on the key: `'KeyW'` -> `'W'`, `'Space'` -> `'Пробел'`. */
export function keyName(code) {
  if (KEY_NAMES[code]) return KEY_NAMES[code];
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Numpad')) return 'Num ' + code.slice(6);
  return code;
}

/** Distinct key names of a list of codes, in order: `['ShiftLeft', 'ShiftRight']` -> `['Shift']`. */
export function keyNames(codes) {
  const out = [];
  for (const c of codes || []) {
    const n = keyName(c);
    if (!out.includes(n)) out.push(n);
  }
  return out;
}
