/**
 * The book of spoken lines (`voices/index.json`, scripts/pack-voices.py): which of them fit a moment, and which of the
 * people present can say them. DOM-free and engine-free; voices.js plays what it chooses.
 *
 * ```js
 * const book = new Lines();
 * book.add(await fetchJson('.../voices/index.json'));
 * const here = { where: new Set(['street', 'any']), near: new Set(['nevsky']), hour: 14, day: 170, season: 'summer', weather: new Set(['sun']) };
 * const pick = book.choose({ role: 'passer', kinds: ['talk'], people: [{ sex: 'f', old: false }, { sex: 'm', old: false }], here, now, rng });
 * // { line, cast: [1, 0] }: the first person of the line is spoken by people[1]
 * book.used(pick.line, now);
 * ```
 */

/** A line is not said again within this many seconds. */
export const REPEAT = 420;
/** Age from which a voice belongs to an old figure. */
const OLD = 60;

/**
 * @typedef {Object} Line
 * @property {string} id also the id of its recording
 * @property {'talk'|'phone'|'solo'|'child'} kind
 * @property {string} role passer, guide, teacher, barker, announcer, or who shouts it (rider, dog, window, ...)
 * @property {Array<{name: string, sex: 'm'|'f'|'c', old: boolean}>} who the persons, in the order they begin
 * @property {Array<{who: number, t: [number, number], text: string}>} turns `who` indexes the persons
 * @property {'m'|'f'|null} to a child's "mum" or "dad" beside it, who says nothing in the line
 * @property {number} usedAt
 */

/** Is `x` inside [a, b) on a circle (hours past midnight, days past the new year)? */
export function within(x, a, b) {
  return a <= b ? x >= a && x < b : x >= a || x < b;
}

/** Season of a day of the year. */
export function seasonOf(day) {
  return day < 60 || day >= 335 ? 'winter' : day < 152 ? 'spring' : day < 244 ? 'summer' : 'autumn';
}

export class Lines {
  constructor() {
    /** @type {Line[]} */
    this.lines = [];
    /** Name of a stop -> id of the file that says it. */
    this.stops = {};
    /** Name of a place -> circles [lat, lon, metres]. */
    this.places = {};
    /** @type {Map<string, Object>} id -> entry of the index (also of shots and beds) */
    this.files = new Map();
  }

  /** Add an index. Later ones replace lines of the same id. */
  add(index) {
    for (const [id, f] of Object.entries((index && index.files) || {})) {
      this.files.set(id, f);
      if (!Array.isArray(f.turns) || !f.turns.length || f.kind === 'stop') continue;
      const who = [];
      const turns = [];
      for (const t of f.turns) {
        let k = who.findIndex((w) => w.name === t.who);
        if (k < 0) k = who.push({ name: t.who, sex: t.sex, old: t.age >= OLD }) - 1;
        turns.push({ who: k, t: t.t, text: t.text });
      }
      let to = null;
      if (who.length === 1 && who[0].sex === 'c') {
        const said = turns.map((t) => t.text).join(' ');
        to = /(^|[\s,!])[Мм]ам([,!\s]|$)/.test(said) ? 'f' : /(^|[\s,!])[Пп]ап([,!\s]|$)/.test(said) ? 'm' : null;
      }
      const line = { ...f, id, role: f.role || 'passer', loud: f.loud || 'talk', where: new Set(f.where || ['any']), who, turns, to, usedAt: -Infinity };
      const old = this.lines.findIndex((l) => l.id === id);
      if (old >= 0) this.lines[old] = line;
      else this.lines.push(line);
    }
    Object.assign(this.stops, (index && index.stops) || {});
    Object.assign(this.places, (index && index.places) || {});
    return this;
  }

  /** @returns {Line|undefined} */
  get(id) {
    return this.lines.find((l) => l.id === id);
  }

  /**
   * How well a line fits a moment: 0 not at all; more for lines that belong to this very place, season or weather.
   * @param {Line} l
   * @param {{where: Set<string>, near: Set<string>, hour: number, day: number, season: string, weather: Set<string>}} here
   */
  static fits(l, here) {
    let w = 0;
    for (const x of l.where) if (x === 'any' || here.where.has(x)) w = Math.max(w, x === 'any' || x === 'street' ? 1 : 1.6);
    if (!w) return 0;
    if (l.hours && l.hours[0] !== l.hours[1] && !within(here.hour, l.hours[0], l.hours[1])) return 0;
    if (l.days && !l.days.some(([a, b]) => within(here.day, a, b + 1))) return 0;
    if (l.season) {
      if (!l.season.includes(here.season)) return 0;
      if (l.season.length < 3) w *= 1.3;
    }
    if (l.weather) {
      if (!l.weather.some((x) => here.weather.has(x))) return 0;
      w *= 2.2;
    }
    if (l.near) {
      if (!l.near.some((x) => here.near.has(x))) return 0;
      w *= 2.5;
    }
    return w;
  }

  /**
   * Give the persons of a line to the people present: sex must agree, children are children, and an old voice goes to
   * an old figure and only there.
   * @param {Line} l @param {Array<{sex: string, old: boolean}>} people
   * @returns {number[]|null} for every person of the line the index into `people`
   */
  static cast(l, people) {
    const n = l.who.length;
    if (n > people.length) return null;
    const out = new Array(n).fill(-1);
    const taken = new Set();
    const ok = (w, p) => w.sex === p.sex && (w.sex === 'c' || w.old === !!p.old);
    const place = (k) => {
      if (k === n) return true;
      for (let i = 0; i < people.length; i++) {
        if (taken.has(i) || !ok(l.who[k], people[i])) continue;
        taken.add(i);
        out[k] = i;
        if (place(k + 1)) return true;
        taken.delete(i);
      }
      return false;
    };
    if (!place(0)) return null;
    if (l.to && !people.some((p, i) => p.sex === l.to && !taken.has(i))) return null;
    return out;
  }

  /**
   * Choose a line for some people at a place, by chance among those that fit and were not heard lately.
   * @param {Object} q
   * @param {string} [q.role] default passer
   * @param {string[]} [q.kinds] default any
   * @param {Array<{sex: string, old: boolean}>|null} [q.people] null: nobody to match (a loudspeaker)
   * @param {boolean} [q.strangers] false: these two belong together, no line between strangers
   * @param {Object} q.here see `fits`
   * @param {number} q.now seconds @param {{next: () => number}} q.rng
   * @param {number} [q.repeat] seconds before a line may be said again
   * @param {(l: Line) => boolean} [q.filter]
   * @returns {{line: Line, cast: number[]}|null}
   */
  choose(q) {
    const role = q.role || 'passer';
    const again = q.repeat ?? REPEAT;
    let sum = 0;
    let best = null;
    for (const line of this.lines) {
      if (line.role !== role || (q.kinds && !q.kinds.includes(line.kind))) continue;
      if (q.now - line.usedAt < again || (line.pair === 'strangers' && q.strangers === false)) continue;
      if (q.filter && !q.filter(line)) continue;
      const w = Lines.fits(line, q.here);
      if (!w) continue;
      const cast = q.people ? Lines.cast(line, q.people) : [];
      if (!cast) continue;
      // one pass over the list: the k-th candidate replaces the choice with the chance of its weight
      sum += w;
      if (q.rng.next() * sum < w) best = { line, cast };
    }
    return best;
  }

  /** A line was said (or is about to be). */
  used(line, now) {
    line.usedAt = now;
  }

  /** The file that says the name of a stop, or null. */
  stopFile(name) {
    const id = name && this.stops[name];
    return id && this.files.has(id) ? id : null;
  }
}
