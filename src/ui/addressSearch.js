/**
 * Search over the addresses, streets and places of the city: the words of a query against
 * `public/data/<city>/addresses.vwz` (docs/data-format.md; written by `scripts/addresses.mjs`). No DOM here.
 *
 * ```js
 * const index = new AddressIndex(data, places);        // data: decoded addresses.vwz or null
 * index.search('невский 28', { limit: 8 });
 * // [{ kind: 'address', title: 'Невский проспект, 28', sub: '', x, z, score }, ...]
 * ```
 * `kind` is `place` (`id` is the place), `street` or `address`. Words may come in any order, cut short
 * (`наб. Мойки 12`, `Б. Морская 47`, `кан. Грибоедова 2`), in any case, with е for ё, with an ending or a letter wrong.
 * The number may stand anywhere and may carry letters, fractions, corpus and litera (`16/21`, `9А`, `4 к2 лит Б`).
 */

/** Words that say what kind of street it is: matching them is worth little, missing them costs nothing. */
const TYPES = new Set([
  'проспект', 'улица', 'переулок', 'набережная', 'площадь', 'бульвар', 'линия', 'шоссе', 'проезд', 'мост', 'аллея', 'тупик',
  'дорога', 'канала', 'канал', 'реки', 'остров', 'во', 'просек', 'просека',
]);
/** Short forms that are not the beginning of the word they stand for. */
const SHORT = { прт: 'проспект', пркт: 'проспект', бр: 'бульвар', блв: 'бульвар', блвд: 'бульвар', лн: 'линия', плщ: 'площадь', нб: 'набережная', прк: 'проспект', спб: '', санкт: '', петербург: '', дом: '', город: '', линии: 'линия' };
const LATIN = { a: 'а', b: 'в', c: 'с', e: 'е', h: 'н', k: 'к', m: 'м', o: 'о', p: 'р', t: 'т', x: 'х', y: 'у' };

/** Lower case, ё as е, one kind of dash and quote. */
export const fold = (s) => String(s || '').toLowerCase().replace(/ё/g, 'е').replace(/[–—−]/g, '-');

/** The words of a street or place name: `7-я линия В.О.` -> `['7', 'линия', 'во']`. */
export function words(name) {
  const s = fold(name)
    .replace(/васильевского острова/g, 'во')
    .replace(/(^|[^а-я])в\.\s?о\.?(?![а-я])/g, '$1во')
    .replace(/(^|[^а-я])п\.\s?с\.?(?![а-я])/g, '$1пс')
    .replace(/(\d)\s?-?(?:я|й|ая|ой|ый|ий|е)(?![а-я])/g, '$1');
  const out = [];
  for (let w of s.split(/[^а-яa-z0-9-]+/)) {
    w = w.replace(/^-+|-+$/g, '');
    if (!w) continue;
    // `пр-т`, `б-р` are one word; `ново-адмиралтейский` is two
    const joined = w.replace(/-/g, '');
    if (joined in SHORT) w = SHORT[joined];
    if (!w) continue;
    if (/^\d+(-\d+)+$/.test(w)) out.push(w);
    else for (const p of w.split('-')) if (p) out.push(p);
  }
  return out;
}

/** One key for the spellings of one street (`Обводного Канала`, `Глухоозёрское`, `линии В.О.`). */
export const streetKey = (name) => words(name).join(' ');

/**
 * A house number in one spelling: `16/21`, `9 К2 лит. Б` -> `9к2лб`, `12 стр. 1` -> `12с1`.
 * `л` before a letter marks the litera, so that `9а` and `9 лит. А` stay apart. `вл. 14`, a plot of land, is found as 14.
 */
export function houseKey(num) {
  let s = fold(num).replace(/[a-z]/g, (c) => LATIN[c] || c);
  s = s.replace(/\s+/g, ' ').replace(/^(?:д\.?|дом|вл\.?|владение)\s*(?=\d)/, '');
  s = s.replace(/(?:литера|литер|лит)\.?\s*/g, 'л').replace(/(?:корпус|корп|к)\.?\s*(?=\d)/g, 'к').replace(/(?:строение|стр|с)\.?\s*(?=\d)/g, 'с');
  return s.replace(/(\d)\s+([а-я])$/, '$1$2').replace(/[\s."'«»]/g, '');
}

/** What a house number consists of, from its key. */
export function houseParts(key) {
  const m = /^(\d+)([а-я]?(?!\d)(?!л))?/.exec(key);
  const lit = /л([а-я].*)$/.exec(key);
  const bare = lit ? key.slice(0, lit.index) : key; // without the litera
  const front = bare.replace(/[кс]\d.*$/, ''); // without corpus and building: 16/21, 16-18, 9а
  return { n: m ? Number(m[1]) : NaN, bare, front, lit: lit ? lit[1] : '', nums: front.split(/[/,-]/), range: /^(\d+)-(\d+)$/.exec(front) };
}

/**
 * How well a wanted number fits the number of a house: 0 not at all .. 100 the same.
 * @param {string} q key of the wanted number @param {string} h key of the house
 * @param {{n: number, bare: string, front: string, lit: string, nums: string[], range: any}} p `houseParts(h)`
 */
export function houseScore(q, h, p) {
  if (q === h) return 100;
  if (q === p.bare) return p.lit === 'а' ? 97 : 94;
  if (q === p.front) return 88;
  if (p.nums.length > 1) {
    if (q === p.nums[0]) return 86; // the first number of a corner house is the one of this street
    if (p.range && p.nums.includes(q)) return 84;
    if (p.range && /^\d+$/.test(q) && (q - p.range[1]) % 2 === 0 && +q > +p.range[1] && +q < +p.range[2]) return 78;
  }
  const qq = houseParts(q);
  if (qq.nums.length > 1 && qq.nums[0] === p.front) return 60; // `16/21` where the city writes plain `16`
  if (h.startsWith(q)) return /\d$/.test(q) && /^\d/.test(h.slice(q.length)) ? 24 : 62; // still typing
  if (qq.n === p.n && /^\d/.test(q) && q.length > String(p.n).length) return 20; // the letter is not there: the house without it
  return 0;
}

/** At most one letter wrong, missing or too many. */
function nearly(a, b) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  let j = 0;
  while (j < a.length - i && j < b.length - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++;
  return Math.max(a.length, b.length) - i - j <= 1 || (a.length === b.length && a.length - i - j === 2 && a[i] === b[i + 1] && a[i + 1] === b[i]);
}

/** How well a typed word fits a word of a name, 0 .. 1. `open` = the word is still being typed. */
function wordScore(q, w) {
  if (q === w) return 1;
  if (/^\d/.test(q) || /^\d/.test(w)) return w.split('-').includes(q) ? 0.8 : 0;
  if (w.startsWith(q)) return 0.72 + 0.25 * (q.length / w.length);
  if (q.length < 4) return 0;
  // another ending: невского, садовой, мойка
  let k = 0;
  while (k < q.length && k < w.length && q[k] === w[k]) k++;
  if (k >= 4 && k >= q.length - 3 && k >= w.length - 3) return 0.66;
  if (k >= 3 && w.length <= 5 && k >= q.length - 2 && k >= w.length - 1) return 0.62;
  if (q.length < 5) return 0;
  if (nearly(q, w) || (w.length > q.length && nearly(q, w.slice(0, q.length)))) return 0.5;
  return 0;
}

/**
 * How well typed words fit a name: every typed word must find a word of its own.
 * @param {string[]} q @param {string[]} name @returns {number} 0 .. 1
 */
export function nameScore(q, name) {
  if (!q.length) return 0;
  const used = new Set();
  let sum = 0;
  let weight = 0;
  // the longest words choose first, so that a lone `м` takes what is left
  for (const w of [...q].sort((a, b) => b.length - a.length)) {
    let best = 0;
    let at = -1;
    for (let k = 0; k < name.length; k++) {
      if (used.has(k)) continue;
      const s = wordScore(w, name[k]) + (TYPES.has(name[k]) ? 0 : 1e-3);
      if (s > best) {
        best = s;
        at = k;
      }
    }
    if (at < 0 || best < 0.4) return 0;
    used.add(at);
    const g = TYPES.has(name[at]) ? 0.25 : 1;
    sum += Math.min(1, best) * g;
    weight += g;
  }
  let missed = 0;
  for (let k = 0; k < name.length; k++) if (!used.has(k) && !TYPES.has(name[k])) missed++;
  return (sum / weight) * (weight >= 1 ? 1 : 0.6) * (1 - 0.12 * Math.min(4, missed));
}

/**
 * The ways to read a query as a name and a house number: the number may stand anywhere (`Мойки 12 наб.`), and a
 * number may belong to the name (`7 линия 34`).
 * @param {string} query @param {RegExp|null} [self] the city's own name in front (`Москва, Тверская 13`), which says nothing
 * @returns {Array<{name: string[], house: string}>}
 */
export function readings(query, self = null) {
  const text = fold(query);
  const raw = (self ? text.replace(self, '') : text)
    .replace(/(\d)\s*([/-])\s*(?=\d)/g, '$1$2')
    .replace(/(^|[^а-я])(?:д\.?|дом|вл\.?|владение)\s*(?=\d)/g, '$1 ')
    .replace(/[«»"',;()№]/g, ' ')
    .replace(/^\s*(?:на|у|возле)\s+(?=[а-я\d])/, '')
    .split(/\s+/)
    .filter(Boolean);
  const out = [{ name: words(raw.join(' ')), house: '' }];
  for (let i = 0; i < raw.length; i++) {
    if (!/^\d/.test(raw[i]) || /^\d+-?(?:я|й|ая|ой|ый|ий)$/.test(raw[i])) continue;
    for (let j = raw.length; j > i; j--) {
      const run = raw.slice(i + 1, j).join(' ');
      if (run && !/^(?:(?:литера?|лит|корпус|корп|строение|стр|к|с)?\.?\s?(?:\d+[а-яa-z]?|[а-яa-z])\s?)+$/.test(run)) continue;
      const name = words([...raw.slice(0, i), ...raw.slice(j)].join(' '));
      if (name.length) out.push({ name, house: houseKey(raw.slice(i, j).join(' ')) });
    }
  }
  return out;
}

/** @typedef {{kind: 'place'|'street'|'address', title: string, sub: string, x: number, z: number, score: number, id?: string, street?: string}} SearchHit */

export class AddressIndex {
  /**
   * @param {{streets: Array<[string, number, number, string?, number[]?]>}|null} data decoded addresses.vwz
   * @param {Array<{id: string, name: string, label?: string, year?: any, style?: string, x: number, z: number}>} [places]
   * @param {{self?: RegExp|null}} [address] `address` of the city module
   */
  constructor(data, places = [], address = {}) {
    this.self = address.self || null;
    this.streets = ((data && data.streets) || []).map((s) => ({ name: s[0], words: words(s[0]), x: s[1], z: -s[2], raw: s[3] || '', pts: s[4] || null, houses: null }));
    this.setPlaces(places);
  }

  setPlaces(places) {
    this.places = places.map((place) => ({ place, names: [words(place.name), place.label && place.label !== place.name ? words(place.label) : null].filter(Boolean) }));
  }

  /** Houses of a street, unpacked when first asked for. */
  housesOf(s) {
    if (s.houses) return s.houses;
    s.houses = [];
    if (!s.raw) return s.houses;
    let e = 0;
    let n = 0;
    s.raw.split('|').forEach((num, k) => {
      e += s.pts[2 * k];
      n += s.pts[2 * k + 1];
      const key = houseKey(num);
      s.houses.push({ num, key, parts: houseParts(key), x: e, z: -n });
    });
    return s.houses;
  }

  /**
   * @param {string} query @param {{limit?: number, x?: number, z?: number}} [opts] `x`, `z`: where the player stands,
   *   to put the nearer of two equal finds first
   * @returns {SearchHit[]} best first
   */
  search(query, opts = {}) {
    const limit = opts.limit || 8;
    /** @type {SearchHit[]} */
    const hits = [];
    const near = (x, z) => (Number.isFinite(opts.x) ? Math.min(1, Math.hypot(x - opts.x, z - opts.z) / 12000) : 0);
    const reads = readings(query, this.self);
    if (!reads[0].name.length) return hits;
    for (const { place, names } of this.places) {
      let s = 0;
      for (const n of names) s = Math.max(s, nameScore(reads[0].name, n));
      if (s > 0) hits.push({ kind: 'place', id: place.id, title: place.name, sub: [place.year, place.style].filter(Boolean).join(' · '), x: place.x, z: place.z, score: 100 * s + 9 - near(place.x, place.z) });
    }
    const placeNames = new Set(hits.map((h) => streetKey(h.title)));
    for (const st of this.streets) {
      let shown = false;
      for (const r of reads) {
        const s = nameScore(r.name, st.words);
        if (!(s > 0)) continue;
        if (!r.house) {
          if (!st.raw && placeNames.has(st.words.join(' '))) continue; // a bridge that is a place already
          hits.push({ kind: 'street', title: st.name, sub: '', x: st.x, z: st.z, score: 100 * s - 2 - near(st.x, st.z) + Math.log2(1 + (st.pts ? st.pts.length / 2 : 0)) * 0.9 });
          continue;
        }
        // one line for a number, not one for each of its literas, unless the litera was asked for
        const lit = /л/.test(r.house);
        const best = new Map();
        for (const h of this.housesOf(st)) {
          const q = houseScore(r.house, h.key, h.parts);
          if (!q) continue;
          const g = lit ? h.key : h.parts.bare;
          const old = best.get(g);
          if (!old || q > old.q) best.set(g, { q, h });
        }
        for (const { q, h } of best.values()) {
          const num = lit || !h.parts.lit ? h.num : h.num.replace(/\s*лит.*$/i, '');
          hits.push({ kind: 'address', title: `${st.name}, ${num}`, street: st.name, sub: '', x: h.x, z: h.z, score: 100 * s * (0.55 + 0.6 * (q / 100)) - near(h.x, h.z) - h.parts.n * 1e-4 });
          shown = true;
        }
        if (!shown) hits.push({ kind: 'street', title: st.name, sub: `дома ${r.house.replace(/л(?=[а-я])/, ' лит. ')} в данных нет`, x: st.x, z: st.z, score: 50 * s - near(st.x, st.z) });
      }
    }
    hits.sort((a, b) => b.score - a.score);
    // the same thing found in two readings, and poor finds under good ones
    const seen = new Set();
    const top = hits.length ? hits[0].score : 0;
    const out = [];
    for (const h of hits) {
      const key = h.id ? `p:${h.id}` : h.kind === 'street' ? `s:${h.title}` : `a:${h.title}`;
      if (seen.has(key) || h.score < top * 0.45) continue;
      seen.add(key);
      out.push(h);
      if (out.length >= limit) break;
    }
    return out;
  }
}
