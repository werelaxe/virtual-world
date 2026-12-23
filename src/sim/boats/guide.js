/**
 * The guide of the boat trip: what he says as the boat goes along. DOM-free.
 *
 * The sights are the landmarks of the city with their texts (`data/<city>/landmarks-info.json`); each is named once a
 * trip, when it comes into view: on a canal what stands at the water or towers over the houses, on the river also what
 * is seen across it. Between them the bridges the boat is about to pass.
 *
 * ```js
 * const guide = new Guide(sights);           // [{ id, x, z, radius, height, name, year, architect }]
 * guide.start();
 * const line = guide.update(dt, boat);       // a short Russian line, or null
 * ```
 */

/** Seconds between two lines. */
const PAUSE = 9;
/** Under a vault lower than this over the water the passengers are asked to keep their seats, metres. */
const LOW = 2.5;
/** What stands lower than this is hidden by the first row of houses, metres. */
const TALL = 42;

/** The shape of an info record: only what fits a short line. */
export function sightLine(side, s) {
  let t = `${side} — ${s.name}`;
  if (s.year) t += `, ${String(s.year).split(/[;,]/)[0].trim()}`;
  const who = s.architect ? String(s.architect).split(/[;,]/)[0].trim() : '';
  if (who && who.length <= 34 && !/неизвест|—/i.test(who)) t += `. ${who}`;
  return t;
}

export class Guide {
  /**
   * @param {{id: string, x: number, z: number, radius: number, height: number, name: string, year?: string, architect?: string}[]} sights
   * @param {((x: number, z: number) => boolean)|null} [isWater]
   */
  constructor(sights, isWater = null) {
    this.isWater = isWater;
    this.sights = sights.filter((s) => Number.isFinite(s.x) && Number.isFinite(s.z));
    this.names = new Map(this.sights.map((s) => [s.name.toLowerCase(), s]));
    this.said = new Set();
    this.pause = 0;
    /** all lines of this trip, with where they were said (for tests) */
    this.log = [];
  }

  /** A new trip. */
  start() {
    this.said.clear();
    this.log.length = 0;
    this.pause = 5;
  }

  /**
   * How far a sight is seen from the water: `null` when it is not worth a word from here.
   * @returns {{side: string, d: number}|null}
   */
  view(s, b, river) {
    const dx = s.x - b.x;
    const dz = s.z - b.z;
    const D = Math.hypot(dx, dz) || 1;
    const edge = Math.max(0, D - s.radius);
    // over the roofs of a canal only what towers over them is seen, and not from far
    const reach = river ? Math.min(900, 60 + s.height * 9 + s.radius * 2) : s.height > 45 ? 60 + (s.height - 20) * 3.2 : 34;
    if (edge > reach) return null;
    if (this.isWater && s.height < TALL && edge > 60) {
      // houses between the water and the sight hide it: more than a street and a row of trees of dry land
      let dry = 0;
      for (let a = 15; a < edge; a += 15) if (!this.isWater(b.x + (dx * a) / D, b.z + (dz * a) / D)) dry += 15;
      if (dry > 75) return null;
    }
    const ahead = (dx * b.hx + dz * b.hz) / D;
    const right = (dz * b.hx - dx * b.hz) / D;
    if (ahead < -0.15) return null;
    if (Math.abs(right) < 0.42) {
      // dead ahead: later, when it has a side, unless the way ends at it
      return edge < reach * 0.45 && edge > 30 ? { side: 'Впереди', d: edge } : null;
    }
    return { side: right > 0 ? 'Справа' : 'Слева', d: edge };
  }

  /**
   * @param {number} dt @param {import('./sim.js').Boat} b
   * @returns {string|null}
   */
  update(dt, b) {
    this.pause -= dt;
    if (this.pause > 0) return null;
    const L = b.lane;
    const river = L.half[L.index(b.s)] * 2 >= 90;
    let best = null;
    let bd = Infinity;
    let line = '';
    for (const s of this.sights) {
      if (this.said.has(s.id)) continue;
      const v = this.view(s, b, river);
      if (!v) continue;
      // the nearest first; a tower a little before a house
      const w = v.d - Math.min(60, s.height * 0.6);
      if (w >= bd) continue;
      bd = w;
      best = s.id;
      line = sightLine(v.side, s);
    }
    if (!best) {
      for (const c of L.crossings) {
        if (!c.name) continue;
        const a = L.ahead(b.s, c.s0) - b.t.length / 2;
        if (a < 8 || a > 55) continue;
        const known = this.names.get(c.name.toLowerCase());
        const key = known ? known.id : `br:${c.name}`;
        if (this.said.has(key)) continue;
        best = key;
        line = known ? sightLine('Впереди', known) : `Впереди — ${c.name}`;
        if (c.crown < LOW) line += '. Мост низкий, не вставайте, пожалуйста';
        break;
      }
    }
    if (!best) return null;
    this.said.add(best);
    this.pause = PAUSE;
    this.log.push({ x: b.x, z: b.z, line });
    return line;
  }
}

/** What the player has been told already: once for every boat and every landing. */
export class News {
  constructor() {
    this._until = new Map();
  }

  /** Is this news at `now` (seconds)? Who stays by it has read it, and is told again only after `keep` seconds away. */
  tell(key, now, keep) {
    const known = this._until.get(key) > now;
    this._until.set(key, now + keep);
    if (!known && this._until.size > 60) for (const [k, t] of this._until) if (t < now) this._until.delete(k);
    return !known;
  }
}
