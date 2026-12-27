/**
 * Sounds on a schedule (life.md §11.5), driven by the city clock `ctx.env.time` (hours, UTC+3) and
 * `ctx.env.dayOfYear`:
 *
 * What a city has of it stands in its `sounds` (src/cities/<id>/sounds.js); Petersburg has all of it:
 *
 * - **the noon gun**: 12:00:00 from the Naryshkin Bastion, heard after distance / 340 s; inside streets as a
 *   muffled thump (`cannon.street`), in the open with its crack (`cannon`). Emits `audio:noon-gun`
 *   `{ x, z, delay }` when it fires (delay = seconds until the listener hears it);
 * - **the Peter and Paul chimes**: one, two, three phrases at :15, :30, :45; four phrases and the hour count at
 *   :00 (the hymn is not played: life.md has no transcription of it); at 12:00 the gun fires first;
 * - **church bells**: благовест daily at about 09:45 and 17:45; трезвон on Saturday 17:45-18:00, Sunday
 *   09:40-10:00 and after the liturgy about 12:00; Easter night from 23:50 and noon through Easter week.
 *
 * Crossing a mark fires it once; a jump of the clock (more than 15 minutes, or backwards) fires nothing but joins
 * a ringing that is under way, part way through.
 */
import { hashFloat } from '../core/rng.js';

/** Day of the week, 0 = Monday (life.md §0; true for 2026). */
export function dayOfWeek(day) {
  return (((day + 2) % 7) + 7) % 7;
}

/**
 * Chime and gun marks in the half-open interval (t0, t1] of one day, hours.
 * @returns {Array<{t: number, kind: 'gun'|'quarter'|'hour', count?: number, hours?: number}>}
 */
export function marksBetween(t0, t1) {
  const out = [];
  for (let k = Math.floor(t0 * 4) + 1; k / 4 <= t1 + 1e-9; k++) {
    const m = k / 4;
    if (m <= t0) continue;
    const q = k % 4;
    const h24 = Math.floor(m) % 24;
    if (q === 0) {
      if (h24 === 12) out.push({ t: m, kind: 'gun' });
      out.push({ t: m, kind: 'hour', hours: h24 % 12 || 12 });
    } else {
      out.push({ t: m, kind: 'quarter', count: q });
    }
  }
  return out;
}

/**
 * Ringing windows of a bell tower on a day.
 * @param {number} day day of the year
 * @param {{id: string, feasts?: boolean}} tower
 * @param {number} [easterDay]
 * @returns {Array<{kind: 'blagovest'|'trezvon', start: number, end: number, bursts?: number}>} hours of that day
 *   (an end past 24 runs into the next day)
 */
export function ringings(day, tower, easterDay = -1) {
  const out = [];
  const dow = dayOfWeek(day);
  const easter = easterDay > 0 && day >= easterDay && day < easterDay + 7;
  if (day === easterDay - 1) out.push({ kind: 'trezvon', start: 23 + 50 / 60, end: 24 + 20 / 60, bursts: 6 });
  if (tower.feasts) {
    if (day === easterDay) out.push({ kind: 'trezvon', start: 12 + 5 / 60, end: 12.5, bursts: 3 });
    return out;
  }
  if (dow === 5) out.push({ kind: 'trezvon', start: 17.75, end: 18, bursts: 3 });
  else out.push({ kind: 'blagovest', start: 17.75, end: 18 });
  if (dow === 6) {
    out.push({ kind: 'trezvon', start: 9 + 40 / 60, end: 10, bursts: 3 });
    out.push({ kind: 'trezvon', start: 12 + 5 / 60, end: 12 + 15 / 60, bursts: 1 });
  } else {
    out.push({ kind: 'blagovest', start: 9.75, end: 10 });
  }
  if (easter) {
    if (dow !== 6) out.push({ kind: 'trezvon', start: 12 + 5 / 60, end: 12 + 15 / 60, bursts: 1 });
    out.push({ kind: 'trezvon', start: 15, end: 15 + 10 / 60, bursts: 1 });
  }
  return out;
}

/**
 * Runs the schedule against the engine.
 */
export class Schedule {
  /**
   * @param {Object} o
   * @param {import('./engine.js').AudioEngine} o.engine
   * @param {{gun?: {x,y,z}, chimes?: {x,y,z,tune?,gain?,reach?}, towers: Array<{id: string, x, y, z, pitch: number, feasts?: boolean}>, easterDay?: number}} o.places
   *   world positions
   * @param {import('../core/events.js').Events} [o.events]
   * @param {() => string} [o.space] reverberation preset of the listener's place (to choose the muffled gun)
   * @param {() => boolean} [o.openToGun] true when the listener has an open line towards the fortress (water)
   */
  constructor(o) {
    this.engine = o.engine;
    this.places = o.places;
    this.events = o.events || null;
    this.space = o.space || (() => 'open');
    this.openToGun = o.openToGun || (() => false);
    this.prev = null;
    this.prevDay = null;
    /** Ringings started: key -> true (one per tower, day and window). */
    this.started = new Set();
    /** Last things fired, for the debug overlay and tests. */
    this.log = [];
  }

  /**
   * @param {{time: number, dayOfYear: number, timeScale?: number}} env
   * @param {{x: number, y: number, z: number}} listener
   */
  update(env, listener) {
    const t = env.time;
    const day = env.dayOfYear;
    if (!Number.isFinite(t)) return;
    if (this.prev === null) {
      this.prev = t;
      this.prevDay = day;
      this._join(env, listener);
      return;
    }
    let dt = t - this.prev;
    if (day !== this.prevDay && dt < 0) dt += 24;
    if (dt < 0 || dt > 0.25) {
      // the clock was set: nothing is fired, but a ringing under way is joined
      this.prev = t;
      this.prevDay = day;
      this._join(env, listener);
      return;
    }
    if (dt === 0) return;
    const t0 = this.prev;
    if (t < t0) {
      // past midnight: 00:00 is the 24:00 of the day before
      this._span(t0, 24, this.prevDay, env, listener);
      this._span(0, t, day, env, listener);
    } else this._span(t0, t, day, env, listener);
    this.prev = t;
    this.prevDay = day;
  }

  /** Fire what falls in (a, b] of day d. Allocates nothing unless a quarter hour or a ringing starts. */
  _span(a, b, d, env, listener) {
    if (Math.floor(a * 4) !== Math.floor(b * 4)) for (const m of marksBetween(a, b)) this._mark(m, listener);
    this._ring(a, b, d, env, listener);
  }

  _mark(m, listener) {
    const E = this.engine;
    const P = this.places;
    if (m.kind === 'gun' && P.gun) {
      const d = Math.hypot(P.gun.x - listener.x, P.gun.y - listener.y, P.gun.z - listener.z);
      const muffled = !this.openToGun() && this.space() !== 'open' && this.space() !== 'square';
      E.playAt(muffled ? 'cannon.street' : 'cannon', P.gun, { travel: true });
      this.log.push({ kind: 'gun', delay: d / 340, muffled });
      if (this.events) this.events.emit('audio:noon-gun', { x: P.gun.x, z: P.gun.z, delay: d / 340 });
    } else if (m.kind === 'quarter' && P.chimes) {
      E.playAt('chime.quarter', P.chimes, this._chime({ count: m.count, travel: true }));
      this.log.push({ kind: 'quarter', count: m.count });
    } else if (m.kind === 'hour' && P.chimes) {
      E.playAt('chime.hour', P.chimes, this._chime({ hours: m.hours, travel: true, delay: m.t % 24 === 12 && P.gun ? 2.5 : 0 }));
      this.log.push({ kind: 'hour', hours: m.hours });
    }
    if (this.log.length > 50) this.log.shift();
  }

  /** The options of a chime, with what the clock of this city has of its own. */
  _chime(o) {
    const { tune, gain, reach } = this.places.chimes;
    if (tune) o.tune = tune;
    if (gain) o.gain = gain;
    if (reach) o.maxDistance = reach;
    return o;
  }

  /** Start the ringings whose (staggered) start lies in (a, b] of day d. */
  _ring(a, b, d, env, listener) {
    for (const r of this._day(d)) if (r.s > a && r.s <= b) this._start(r.tw, d, r.w, r.s, 0, env, listener);
  }

  /** The ringings of a day, every tower, with their staggered starts (cached for the last two days asked). */
  _day(d) {
    const c = this._days || (this._days = new Map());
    let list = c.get(d);
    if (!list) {
      list = [];
      for (const tw of this.places.towers || []) {
        for (const w of ringings(d, tw, this.places.easterDay)) list.push({ tw, w, s: w.start + this._stagger(tw, d, w) });
      }
      if (c.size >= 2) c.delete(c.keys().next().value);
      c.set(d, list);
    }
    return list;
  }

  /** Join every ringing whose window contains the current time (after a jump of the clock, or at start). */
  _join(env, listener) {
    const t = env.time;
    const day = env.dayOfYear;
    for (const tw of this.places.towers || []) {
      for (const [d, shift] of [
        [day, 0],
        [day - 1, 24],
      ]) {
        for (const w of ringings(d, tw, this.places.easterDay)) {
          const s = w.start + this._stagger(tw, d, w);
          const now = t + shift;
          if (now > s && now < w.end) this._start(tw, d, w, s, (now - s) * 3600, env, listener);
        }
      }
    }
  }

  _stagger(tw, d, w) {
    // towers do not strike in unison: up to 2 minutes apart, seeded by tower and day
    return (hashFloat('ring', tw.id, d, w.start) * 2) / 60;
  }

  _start(tw, d, w, s, offset, env, listener) {
    const key = `${tw.id}:${d}:${w.start}`;
    if (this.started.has(key)) return;
    this.started.add(key);
    if (this.started.size > 400) this.started.clear();
    // the pattern runs in real seconds; a fast clock shortens it to what is left of the window
    let duration = w.kind === 'blagovest' ? 150 + 90 * hashFloat('blag', tw.id, d) : undefined;
    const scale = env.timeScale > 1 ? env.timeScale : 1;
    const left = ((w.end - s) * 3600) / scale - offset / scale;
    if (left < 8) return;
    if (duration !== undefined) duration = Math.min(duration, left);
    const name = w.kind === 'blagovest' ? 'bells.blagovest' : 'bells.trezvon';
    const o = { pitch: tw.pitch, scale: tw.pitch / 120, offset: offset / scale, seed: hashFloat('tower', tw.id, d) * 1e9 };
    if (duration !== undefined) o.duration = duration;
    if (w.kind === 'trezvon') o.bursts = w.bursts || 1;
    this.engine.playAt(name, tw, o);
    this.log.push({ kind: w.kind, tower: tw.id, offset: Math.round(offset) });
  }
}
