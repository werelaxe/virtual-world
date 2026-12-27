/**
 * Words on the walls (DOM-free, pure): text layout on the glyph atlas, the Latin transliteration of street
 * names, addresses as plates write them, and what a shop sign says (docs/style/street.md 0 "Names", 3.2, 3.4,
 * 4.3).
 *
 * Layout works in metres: `layout(m, 'НЕВСКИЙ', { face: FACE.sansBold, cap: 0.085 })` gives the advance of every
 * glyph for a cap height of 8.5 cm; `glyph quad = [x − ox·em, x + (cellEm − ox)·em] × [base − oy·em, ...]` with
 * the metrics of `glyphs.js`. Every worker gets the metrics of the atlas built at start (`signage.setup`).
 */
import { theCity } from '../../cities/index.js';
import { CHARSET } from './glyphs.js';

const CHAR_INDEX = new Map(Array.from(CHARSET, (c, i) => [c, i]));
const SUBST = { 'ё': 'е', 'Ё': 'Е', '—': '-', '–': '-', '"': '"', '„': '"', '“': '"', '”': '"', '‘': "'", '’': "'", ' ': ' ', '\t': ' ' };

/**
 * Index of a character in `CHARSET`, with substitutes for characters that are not there; -1 when none.
 * @param {string} ch
 * @returns {number}
 */
export function charIndex(ch) {
  let i = CHAR_INDEX.get(ch);
  if (i !== undefined) return i;
  const s = SUBST[ch];
  if (s !== undefined && (i = CHAR_INDEX.get(s)) !== undefined) return i;
  const n = ch.normalize ? ch.normalize('NFD')[0] : ch;
  i = CHAR_INDEX.get(n);
  return i !== undefined ? i : -1;
}

/**
 * @typedef {Object} LineLayout
 * @property {number} w width in metres (from the first pen position to the last advance)
 * @property {number} em em size in metres
 * @property {number} cap cap height in metres
 * @property {number} sx horizontal scale applied to the glyphs
 * @property {number} face
 * @property {number[]} cells atlas cell of every visible glyph
 * @property {number[]} xs pen position of every visible glyph, metres from the start of the line
 */

/**
 * Lay out one line.
 * @param {import('./glyphs.js').AtlasMetrics} m
 * @param {string} text
 * @param {{face: number, cap: number, track?: number, sx?: number}} opts `track`: extra spacing in em
 * @returns {LineLayout}
 */
export function layout(m, text, opts) {
  const f = m.faces[opts.face] || m.faces[0];
  const em = opts.cap / f.cap;
  const sx = opts.sx || 1;
  const track = opts.track || 0;
  const cells = [];
  const xs = [];
  let x = 0;
  const str = String(text || '');
  for (let k = 0; k < str.length; k++) {
    const ch = str[k];
    const idx = charIndex(ch);
    if (idx < 0) {
      x += 0.5 * em * sx;
      continue;
    }
    if (ch !== ' ') {
      cells.push(f.base + idx);
      xs.push(x);
    }
    x += (f.adv[idx] + track) * em * sx;
  }
  if (str.length && track) x -= track * em * sx;
  return { w: x, em, cap: opts.cap, sx, face: opts.face, cells, xs };
}

/**
 * Lay out a line that must fit a width: first squeeze the letters (down to `minSx`), then make them smaller
 * (down to `minCap`). Null when it cannot fit.
 * @param {import('./glyphs.js').AtlasMetrics} m
 * @param {string} text
 * @param {{face: number, cap: number, maxW: number, minCap?: number, minSx?: number, track?: number}} opts
 * @returns {LineLayout|null}
 */
export function fitLine(m, text, opts) {
  const minSx = opts.minSx !== undefined ? opts.minSx : 0.82;
  const minCap = opts.minCap !== undefined ? opts.minCap : opts.cap;
  let l = layout(m, text, opts);
  if (l.w <= opts.maxW) return l;
  const sx = Math.max(minSx, opts.maxW / l.w);
  if (l.w * sx <= opts.maxW + 1e-9) return layout(m, text, { ...opts, sx });
  const cap = (opts.cap * opts.maxW) / (l.w * sx);
  if (cap < minCap - 1e-9) return null;
  l = layout(m, text, { ...opts, cap, sx });
  return l.w <= opts.maxW * 1.001 ? l : null;
}

/**
 * Break text into lines of at most `max` characters at spaces (a longer word stays whole).
 * @param {string} text @param {number} max
 * @returns {string[]}
 */
export function wrap(text, max) {
  const words = String(text || '').split(/\s+/).filter(Boolean);
  const lines = [];
  let cur = '';
  for (const w of words) {
    if (!cur) cur = w;
    else if (cur.length + 1 + w.length <= max) cur += ' ' + w;
    else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

// ---------------------------------------------------------------------------------------------------------------
// Transliteration (street.md 0, "Names": the practice of the city's plates)

const TR = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'yo', ж: 'zh', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm',
  н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'kh', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'shch',
  ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya',
};

/**
 * Latin transliteration as written on the city's plates: `БОРОВАЯ УЛИЦА` → `BOROVAYA ULITSA`,
 * `ИТАЛЬЯНСКАЯ` → `ITALYANSKAYA`, `НЕВСКИЙ` → `NEVSKY` (ий → y).
 * @param {string} s
 * @returns {string} upper case
 */
export function translit(s) {
  const low = String(s || '').toLowerCase();
  let out = '';
  for (let k = 0; k < low.length; k++) {
    const c = low[k];
    if (c === 'и' && low[k + 1] === 'й') {
      out += 'y';
      k++;
      continue;
    }
    if (c === 'ы' && low[k + 1] === 'й') {
      out += 'y';
      k++;
      continue;
    }
    const t = TR[c];
    out += t !== undefined ? t : c;
  }
  return out.toUpperCase();
}

// ---------------------------------------------------------------------------------------------------------------
// Addresses

/**
 * Type words of street names and their short forms (street.md 3.4, type C: `УЛ.`, `ПР.`, `ПЕР.`).
 */
export const STREET_TYPES = Object.freeze({
  улица: 'УЛ.', проспект: 'ПР.', переулок: 'ПЕР.', набережная: 'НАБ.', площадь: 'ПЛ.', бульвар: 'БУЛ.', шоссе: 'Ш.',
  проезд: 'ПР-Д', линия: 'ЛИН.', аллея: 'АЛ.', дорога: 'ДОР.', тупик: 'ТУП.', спуск: 'СП.', мост: 'МОСТ', сквер: 'СКВ.',
  сад: 'САД', парк: 'ПАРК', остров: 'О.', площадка: 'ПЛ.',
});

/**
 * @typedef {Object} Address
 * @property {string} street street name as in the data (`Невский проспект`)
 * @property {string} number house number as the plate writes it (`28`, `50Б`, `25/14`, `26-28`)
 * @property {string} [korpus] building number of a block (`к6` → `6`)
 * @property {string} [stroenie] number of a building of the plot (`с1` → `1`), in a city that counts them (`signage.parts`)
 * @property {string} [litera] letter of the cadastral unit (`литА` → `А`)
 * @property {string} [extra] what else followed the number (`соор1`)
 * @property {number} n numeric part of the number (NaN when it does not start with a digit)
 */

/**
 * Split a building's `ad` ("street, housenumber") into what plates need.
 * @param {string} ad e.g. `Садовая улица, 50Б литЯ`, `Александровский парк, 4 к6 литБ`
 * @returns {Address|null}
 */
export function parseAddress(ad) {
  if (typeof ad !== 'string') return null;
  const cut = ad.lastIndexOf(',');
  if (cut <= 0) return null;
  const street = ad.slice(0, cut).trim();
  let rest = ad.slice(cut + 1).trim();
  // a city whose numbers name the parts of a house (`12с1`, `5к2`): `parts` sets them apart
  const { parts } = theCity().signage;
  if (parts) rest = parts(rest);
  if (!street || !rest) return null;
  const tokens = rest.split(/\s+/);
  const out = { street, number: '', n: NaN };
  const extra = [];
  for (const t of tokens) {
    let m;
    if ((m = /^лит\.?([А-ЯЁA-Z]+)$/i.exec(t))) out.litera = m[1].toUpperCase();
    else if ((m = /^(?:к|корп\.?)(\d+[А-ЯЁа-яё]?)$/i.exec(t))) out.korpus = m[1];
    else if (parts && (m = /^(?:с|стр\.?)(\d+(?:[-/]\d+)?[А-ЯЁа-яё]?)$/i.exec(t))) out.stroenie = m[1];
    else if (!out.number) out.number = t;
    else extra.push(t);
  }
  if (extra.length) out.extra = extra.join(' ');
  if (!out.number) return null;
  const d = /^(\d+)/.exec(out.number);
  out.n = d ? Number(d[1]) : NaN;
  return out;
}

/**
 * @typedef {Object} StreetName
 * @property {string} name the proper name in capitals: the big line of a plate (`НЕВСКИЙ`, `РЕКИ ФОНТАНКИ`, `7-я ЛИНИЯ`)
 * @property {string} type the type word in capitals (`ПРОСПЕКТ`, `НАБЕРЕЖНАЯ`, `В.О.`), '' when there is none
 * @property {string} short the name as a Soviet enamel plate writes it (`УЛ. РУБИНШТЕЙНА`)
 * @property {string} latin the Latin line (`NEVSKY PROSPEKT`)
 * @property {string} typeWord the type word in lower case (`улица`), '' when there is none
 */

const ABBR = /^[А-ЯЁ]\.[А-ЯЁ]\.$/;
const upperName = (s) => s.toUpperCase().replace(/(\d)-([ЯЙЕ])(?=\s|$)/g, (_, d, e) => `${d}-${e.toLowerCase()}`);

/**
 * How a street name is set on a plate (street.md 3.2: "which word goes large: the proper name").
 * @param {string} street e.g. `набережная реки Фонтанки`, `Большая Морская улица`, `7-я линия В.О.`
 * @returns {StreetName}
 */
export function splitStreetName(street) {
  const tokens = String(street || '').trim().split(/\s+/).filter(Boolean);
  let ti = -1;
  for (let k = 0; k < tokens.length; k++) {
    if (STREET_TYPES[tokens[k].toLowerCase()] !== undefined) {
      ti = k;
      break;
    }
  }
  if (ti < 0) {
    const name = upperName(tokens.join(' '));
    return { name, type: '', short: name, latin: translit(tokens.join(' ')), typeWord: '' };
  }
  const typeWord = tokens[ti].toLowerCase();
  const rest = tokens.filter((_, k) => k !== ti);
  const tail = [];
  while (rest.length > 1 && ABBR.test(rest[rest.length - 1])) tail.unshift(rest.pop());
  let name = upperName(rest.join(' '));
  let type = typeWord.toUpperCase();
  if (typeWord === 'линия') {
    // `7-я ЛИНИЯ` / `В.О.` (street.md 3.2)
    name = `${name} ЛИНИЯ`;
    type = tail.join(' ');
  } else if (tail.length) type = `${type} ${tail.join(' ')}`;
  const short = typeWord === 'линия' ? `${name}${tail.length ? ' ' + tail.join(' ') : ''}` : `${STREET_TYPES[typeWord]} ${upperName(rest.join(' '))}${tail.length ? ' ' + tail.join(' ') : ''}`;
  const latin = typeWord === 'линия' ? translit(`${rest.join(' ')} линия ${tail.join(' ')}`).trim() : translit(`${rest.join(' ')} ${typeWord}${tail.length ? ' ' + tail.join(' ') : ''}`);
  return { name, type, short, latin, typeWord };
}

/** Two street names name the same street (case, `ё` and spacing ignored). */
export function sameStreet(a, b) {
  const norm = (s) => String(s || '').toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ').trim();
  return !!a && !!b && norm(a) === norm(b);
}

// ---------------------------------------------------------------------------------------------------------------
// What shop signs say (street.md 4.3)

/**
 * Generic words by `Poi.k` (street.md 4.3). The key is tried whole, then by its key part (`shop`, `amenity`).
 * Local words: шаверма, булочная, пышечная, кура (street.md 4.3, 14 item 12).
 */
export const SIGN_WORDS = Object.freeze({
  'shop:bakery': ['БУЛОЧНАЯ', 'ПЕКАРНЯ', 'КОНДИТЕРСКАЯ'],
  'shop:confectionery': ['КОНДИТЕРСКАЯ', 'СЛАДОСТИ'],
  'shop:pastry': ['КОНДИТЕРСКАЯ'],
  'amenity:cafe': ['КАФЕ', 'КОФЕЙНЯ', 'ПЫШЕЧНАЯ', 'ЧАЙНАЯ', 'КОФЕ'],
  'amenity:fast_food': ['ШАВЕРМА', 'БЛИННАЯ', 'ПИРОГИ', 'СТОЛОВАЯ', 'ПЕЛЬМЕННАЯ', 'ЧЕБУРЕЧНАЯ', 'КУРА ГРИЛЬ'],
  'amenity:restaurant': ['РЕСТОРАН', 'ТРАКТИР', 'ГРУЗИНСКАЯ КУХНЯ', 'СУШИ'],
  'amenity:bar': ['БАР', 'РЮМОЧНАЯ', 'ВИННЫЙ БАР'],
  'amenity:pub': ['ПАБ', 'ПИВО', 'РЮМОЧНАЯ'],
  'amenity:ice_cream': ['МОРОЖЕНОЕ'],
  'shop:supermarket': ['ПРОДУКТЫ', 'ГАСТРОНОМ', 'УНИВЕРСАМ'],
  'shop:convenience': ['ПРОДУКТЫ', 'ПРОДУКТЫ 24', 'МИНИМАРКЕТ'],
  'shop:greengrocer': ['ОВОЩИ ФРУКТЫ'],
  'shop:butcher': ['МЯСО'],
  'shop:alcohol': ['ВИНО', 'АЛКОМАРКЕТ'],
  'shop:wine': ['ВИНО'],
  'shop:beverages': ['НАПИТКИ'],
  'amenity:pharmacy': ['АПТЕКА'],
  'shop:chemist': ['БЫТОВАЯ ХИМИЯ', 'КОСМЕТИКА'],
  'shop:books': ['КНИГИ', 'БУКИНИСТ'],
  'shop:florist': ['ЦВЕТЫ', 'ЦВЕТЫ 24'],
  'shop:jewelry': ['ЮВЕЛИРНЫЙ', 'ЗОЛОТО', 'СЕРЕБРО', 'ЯНТАРЬ'],
  'shop:clothes': ['ОДЕЖДА', 'СЕКОНД-ХЕНД'],
  'shop:shoes': ['ОБУВЬ'],
  'shop:fashion': ['ОДЕЖДА'],
  'shop:boutique': ['БУТИК'],
  'shop:second_hand': ['СЕКОНД-ХЕНД'],
  'shop:fur': ['МЕХА'],
  'amenity:bank': ['БАНК'],
  'amenity:atm': ['БАНКОМАТ 24'],
  'amenity:bureau_de_change': ['ОБМЕН ВАЛЮТЫ'],
  'shop:mobile_phone': ['СВЯЗЬ', 'САЛОН СВЯЗИ'],
  'shop:hairdresser': ['ПАРИКМАХЕРСКАЯ'],
  'shop:beauty': ['САЛОН КРАСОТЫ'],
  'shop:cosmetics': ['КОСМЕТИКА', 'ПАРФЮМЕРИЯ'],
  'shop:perfumery': ['ПАРФЮМЕРИЯ'],
  'shop:shoe_repair': ['РЕМОНТ ОБУВИ'],
  'craft:shoemaker': ['РЕМОНТ ОБУВИ'],
  'shop:watches': ['ЧАСЫ', 'РЕМОНТ ЧАСОВ'],
  'craft:watchmaker': ['РЕМОНТ ЧАСОВ'],
  'shop:tailor': ['АТЕЛЬЕ'],
  'craft:tailor': ['АТЕЛЬЕ'],
  'shop:dry_cleaning': ['ХИМЧИСТКА'],
  'shop:laundry': ['ПРАЧЕЧНАЯ'],
  'shop:optician': ['ОПТИКА'],
  'shop:photo': ['ФОТО'],
  'craft:photographer': ['ФОТОСТУДИЯ'],
  'shop:copyshop': ['КОПИЦЕНТР'],
  'shop:pawnbroker': ['ЛОМБАРД'],
  'office:notary': ['НОТАРИУС'],
  'amenity:dentist': ['СТОМАТОЛОГИЯ'],
  'amenity:doctors': ['МЕДИЦИНСКИЙ ЦЕНТР'],
  'amenity:clinic': ['КЛИНИКА', 'МЕДИЦИНСКИЙ ЦЕНТР'],
  'amenity:veterinary': ['ВЕТКЛИНИКА'],
  'shop:pet': ['ЗООМАГАЗИН', 'ЗООТОВАРЫ'],
  'shop:hardware': ['ХОЗТОВАРЫ'],
  'shop:doityourself': ['ХОЗТОВАРЫ'],
  'shop:houseware': ['ПОСУДА', 'ХОЗТОВАРЫ'],
  'shop:stationery': ['КАНЦТОВАРЫ'],
  'shop:tobacco': ['ТАБАК'],
  'shop:e-cigarette': ['ВЕЙП ШОП', 'ТАБАК'],
  'shop:gift': ['СУВЕНИРЫ', 'ПОДАРКИ'],
  'shop:souvenir': ['СУВЕНИРЫ'],
  'shop:antiques': ['АНТИКВАРИАТ'],
  'shop:art': ['ГАЛЕРЕЯ'],
  'shop:ticket': ['ТЕАТРАЛЬНАЯ КАССА', 'КАССЫ'],
  'shop:travel_agency': ['ЭКСКУРСИИ', 'ТУРАГЕНТСТВО'],
  'shop:outpost': ['ПУНКТ ВЫДАЧИ'],
  'shop:electronics': ['ЭЛЕКТРОНИКА'],
  'shop:computer': ['КОМПЬЮТЕРЫ'],
  'craft:electronics_repair': ['РЕМОНТ ТЕЛЕФОНОВ'],
  'shop:furniture': ['МЕБЕЛЬ'],
  'shop:fabric': ['ТКАНИ'],
  'shop:toys': ['ИГРУШКИ'],
  'shop:sports': ['СПОРТТОВАРЫ'],
  'shop:music': ['МУЗЫКА'],
  'shop:musical_instrument': ['МУЗЫКАЛЬНЫЕ ИНСТРУМЕНТЫ'],
  'shop:tea': ['ЧАЙ'],
  'shop:coffee': ['КОФЕ'],
  'shop:seafood': ['РЫБА'],
  'shop:deli': ['ДЕЛИКАТЕСЫ'],
  'shop:medical_supply': ['ОРТОПЕДИЯ', 'МЕДТЕХНИКА'],
  'shop:massage': ['МАССАЖ'],
  'shop:tattoo': ['ТАТУ'],
  'shop:bag': ['СУМКИ'],
  'shop:car_parts': ['АВТОЗАПЧАСТИ'],
  'shop:car_repair': ['АВТОСЕРВИС'],
  'shop:bicycle': ['ВЕЛОСИПЕДЫ'],
  'shop:kiosk': ['ПЕЧАТЬ'],
  'shop:newsagent': ['ПЕЧАТЬ'],
  'shop:variety_store': ['ВСЁ ПО 99'],
  'shop:interior_decoration': ['ИНТЕРЬЕР'],
  'shop:lottery': ['ЛОТЕРЕИ'],
  'shop:frame': ['БАГЕТ'],
  'amenity:post_office': ['ПОЧТА РОССИИ'],
  'amenity:cinema': ['КИНО'],
  'amenity:theatre': ['ТЕАТР'],
  'amenity:nightclub': ['КЛУБ'],
  'amenity:hookah_lounge': ['КАЛЬЯННАЯ'],
  'amenity:food_court': ['ФУДКОРТ'],
  'tourism:hotel': ['ОТЕЛЬ', 'ГОСТИНИЦА', 'МИНИ-ОТЕЛЬ'],
  'tourism:hostel': ['ХОСТЕЛ'],
  'tourism:guest_house': ['МИНИ-ОТЕЛЬ'],
  'tourism:museum': ['МУЗЕЙ'],
  'tourism:gallery': ['ГАЛЕРЕЯ'],
  'leisure:fitness_centre': ['ФИТНЕС'],
  shop: ['МАГАЗИН'],
  craft: ['МАСТЕРСКАЯ'],
  amenity: [],
  office: [],
  tourism: [],
});

/**
 * Trades of invented tenants on a commercial front without a Poi (street.md 4.3: "Trade weights for invented
 * tenants"), as Poi kinds with weights. `АРЕНДА` stands for a vacant shop.
 */
export const INVENTED_TRADES = Object.freeze([
  ['shop:convenience', 0.07], ['shop:bakery', 0.05], ['shop:alcohol', 0.02],
  ['amenity:cafe', 0.11], ['amenity:fast_food', 0.05],
  ['amenity:restaurant', 0.08], ['amenity:bar', 0.06],
  ['amenity:pharmacy', 0.06],
  ['shop:clothes', 0.06], ['shop:shoes', 0.04],
  ['shop:hairdresser', 0.04], ['shop:beauty', 0.03], ['shop:optician', 0.02], ['shop:copyshop', 0.02], ['shop:shoe_repair', 0.02], ['shop:dry_cleaning', 0.01], ['shop:pawnbroker', 0.01], ['amenity:dentist', 0.01],
  ['amenity:bank', 0.04], ['shop:mobile_phone', 0.02],
  ['shop:florist', 0.04],
  ['shop:books', 0.02], ['shop:gift', 0.04],
  ['tourism:hostel', 0.05],
  ['vacant', 0.03],
]);

/** Poi kinds that put a sign on the facade (the facade plan's shop rule plus clinics and the like). */
export const SIGN_POI = /^(shop|craft|amenity:(cafe|restaurant|bar|pub|fast_food|bank|pharmacy|ice_cream|food_court|bureau_de_change|post_office|cinema|theatre|nightclub|dentist|doctors|clinic|veterinary|hookah_lounge)|tourism:(hotel|hostel|museum|gallery|guest_house)|office:(notary|travel_agent|estate_agent|insurance)|leisure:fitness_centre)/;

/**
 * Generic words for a Poi kind: the city's own (`signage.words`), else those of the table.
 * @param {string} kind `Poi.k`
 * @returns {string[]}
 */
export function wordsFor(kind) {
  const k = String(kind || '');
  const own = theCity().signage.words;
  if (own && own[k]) return own[k];
  if (SIGN_WORDS[k]) return SIGN_WORDS[k];
  const key = k.split(':')[0];
  return SIGN_WORDS[key] || [];
}

/**
 * The text of a tenant's sign: the Poi name when it has one that reads as a sign, else a generic word.
 * @param {{k: string, n?: string}} poi
 * @param {import('../../core/rng.js').Rng} r
 * @returns {{text: string, named: boolean}|null}
 */
export function signText(poi, r) {
  const name = typeof poi.n === 'string' ? poi.n.replace(/\s+/g, ' ').trim() : '';
  // a name is used as it is; very long ones (a full legal name) give way to the trade's word
  if (name && name.length <= 28 && !/^(ООО|ОАО|ЗАО|ИП|АО|ПАО)\s/i.test(name)) return { text: name, named: true };
  const words = wordsFor(poi.k);
  if (!words.length) return name ? { text: name, named: true } : null;
  return { text: r.pick(words), named: false };
}

/** Letter case of a sign (street.md 4.2: capitals 70 %, lower case with an initial capital 20 %, script 10 %). */
export function caseOf(text, mode) {
  if (mode === 'upper') return text.toUpperCase();
  if (mode === 'title') {
    // keep a name's own mixed case (iPhone, ВкусВилл); otherwise an initial capital
    if (/[a-zа-яё]/.test(text) && /[A-ZА-ЯЁ]/.test(text)) return text;
    const low = text.toLowerCase();
    return low.charAt(0).toUpperCase() + low.slice(1);
  }
  return text;
}
