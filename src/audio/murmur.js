/**
 * The crowd behind the single voices (voices.js): the babble of the people around, recorded, by how many they are;
 * a laugh, a cough, a child's shout from somebody who is there; the talk and the crockery of a café terrace; the
 * applause when a street musician ends his song, and the cheer when a bridge goes up.
 *
 * The babble follows life.md §11.3, `48 + 10 log10(P)` dB for P people within 20 m, at most 68: three recorded beds of
 * a dozen, some forty and some hundred and fifty people cross-fade with P, so a crowd that grows does not only get
 * louder. It takes the place of the murmur the crowd simulation asks for under the name `people.crowd`.
 */
import { dbToGain } from './engine.js';
import { LAYOUT as L, STRIDE, KIND } from '../sim/people/look.js';
import { ROLE } from '../sim/people/roles.js';

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

/** The beds: `[name, file, dB(A) of life.md at that size]`. */
export const BEDS = [
  ['crowd.thin', 'crowd-thin', 58],
  ['crowd.medium', 'crowd-medium', 63],
  ['crowd.dense', 'crowd-dense', 68],
  ['crowd.festive', 'crowd-festive', 70],
];

/**
 * Level of the babble of P people within 20 m, dB(A): that of life.md, held back by 1.5 dB (by 4 in a dense crowd) so that
 * the single voices stay understandable; nothing under three people.
 */
export function babble(P) {
  if (P < 2.5) return -Infinity;
  const held = 1.5 + 2.5 * clamp01(Math.log10(P / 20) / 0.7);
  return Math.min(68, 48 + 10 * Math.log10(P)) - held - 8 * clamp01((8 - P) / 5);
}

/** How much of the energy each of the three beds has at P people. */
export function mixOf(P) {
  const x = Math.log10(Math.max(1, P));
  const a = Math.log10(12);
  const b = Math.log10(40);
  const c = Math.log10(150);
  if (x <= b) {
    const m = clamp01((x - a) / (b - a));
    return [1 - m, m, 0];
  }
  const m = clamp01((x - b) / (c - b));
  return [0, 1 - m, m];
}

export class Murmur {
  /** @param {{engine: import('./engine.js').AudioEngine, ctx: Object, rng: {next: () => number}, book: import('./lines.js').Lines}} o */
  constructor(o) {
    this.engine = o.engine;
    this.ctx = o.ctx;
    this.rng = o.rng;
    this.book = o.book;
    const E = this.engine;
    for (const [name, file, level] of BEDS) E.record(name, { file, group: 'speech', level, ref: 1, loop: true, street: true }, null);
    E.record('crowd.table', { file: 'crowd-indoors', group: 'speech', level: 62, ref: 3, loop: true, maxDistance: 45 }, null);
    // the crowd simulation asks for one bed of its own: it is replaced by these
    E.define('crowd.none', { kind: 'live', group: 'speech', level: -200, ref: 1, loop: true, create: () => ({ stop() {} }) });
    E.alias('people.crowd', 'crowd.none');
    this.beds = null;
    /** The synthesised murmur, when the recordings of the crowd are missing. */
    this.plain = null;
    this.table = null;
    this.P = 0;
    this.party = 0;
    this._cheer = 0;
    this._timers = new Map();
    this._defs = new Map();
    this._song = null;
    this._offs = [];
    const ev = this.ctx.events;
    if (ev) this._offs.push(ev.on('bridges:draw', (e) => e && e.phase === 'rising' && (this._draw = e.name)));
  }

  /** One-shot of a file of the index of voices. */
  _shot(id, pos, o) {
    let d = this._defs.get(id);
    if (!d) {
      const f = this.book.files.get(id);
      if (!f) return;
      d = { name: id, kind: 'sample', file: id, group: 'speech', level: f.level, ref: f.ref, synth: null, jitter: [0.05, 2.5], late: 2, maxDistance: 120, prio: 2 };
      this._defs.set(id, d);
    }
    this.engine.playAt(d, pos, o);
  }

  _timer(key, dt, min, max) {
    let t = this._timers.get(key);
    if (t === undefined) t = min + (max - min) * this.rng.next();
    t -= dt;
    const due = t <= 0;
    if (due) t = min + (max - min) * this.rng.next();
    this._timers.set(key, t);
    return due;
  }

  /** @param {number} dt seconds since the last call @param {Object} c see voices.js `update` */
  update(dt, c) {
    const E = this.engine;
    this.P += (c.people - this.P) * (1 - Math.exp(-dt / 1.6));
    if (!this.beds) this.beds = BEDS.map(([name]) => E.loopOn(name, null, { gain: 0 }));
    // the level falls as one rises above the heads
    const db = babble(this.P) - 0.7 * Math.max(0, c.alt - 2);
    const night = c.here.hour >= 21.5 || c.here.hour < 3.5;
    // warm nights by the water: guitars, singing, a festive crowd
    // (the New Year, the fireworks: feast.js)
    const party = c.party > 0 ? c.party : night && c.here.season === 'summer' && (c.here.where.has('embankment') || c.here.where.has('bridge')) ? clamp01((this.P - 12) / 25) : 0;
    this.party += (party - this.party) * (1 - Math.exp(-dt / 4));
    this._cheer = Math.max(0, this._cheer - dt);
    const extra = this._cheer > 0 ? 8 * Math.min(1, this._cheer / 4) : 0;
    const m = mixOf(this.P);
    const share = [m[0], m[1], m[2], 0].map((x) => x * (1 - 0.7 * this.party));
    share[3] = 0.7 * this.party;
    for (let k = 0; k < BEDS.length; k++) {
      const g = Number.isFinite(db) && share[k] > 0.02 ? (dbToGain(db + extra) / dbToGain(BEDS[k][2])) * Math.sqrt(share[k]) : 0;
      if (Math.abs(g - this.beds[k].gain) > 0.01 * (g + 0.01)) this.beds[k].setGain(g);
    }
    const missing = !E.has(BEDS[1][0]);
    if (missing && !this.plain) this.plain = E.loopOn('amb.crowd', null, { gain: 0 });
    if (this.plain) this.plain.setGain(missing && Number.isFinite(db) ? dbToGain(db) / dbToGain(64) : 0);
    if (c.crowd) this._people(dt, c);
    else this._terrace(null, 0, 0, 0);
    if (c.crowd) this._musician(dt, c);
    this._children(dt, c);
  }

  /** Somebody laughs, coughs, sneezes; a child shouts; the tables of a café. */
  _people(dt, c) {
    const C = c.crowd;
    const r = this.rng;
    let tables = 0;
    let tx = 0;
    let tz = 0;
    let child = -1;
    const busy = clamp01(this.P / 25);
    // one figure among those between 2 and `far` metres, by chance; it must be in sight
    const one = (far, ok) => {
      let best = -1;
      let m = 0;
      for (let k = 0; k < c.n; k++) {
        const i = c.ids[k];
        const d = (C.x[i] - c.ear.x) ** 2 + (C.z[i] - c.ear.z) ** 2;
        if (d < 4 || d > far * far || (ok && !ok(i)) || r.next() * ++m >= 1) continue;
        best = i;
      }
      return best >= 0 && c.seen(C.x[best], C.z[best]) ? best : -1;
    };
    const kid = (i) => C.rec[i * STRIDE + L.CHILD] > 0.3;
    for (let k = 0; k < c.n; k++) {
      const i = c.ids[k];
      if (C.role[i] === ROLE.SITTER) {
        tables++;
        tx += C.x[i];
        tz += C.z[i];
      }
      if (kid(i) && (child < 0 || r.next() < 0.3)) child = i;
    }
    const at = (i) => () => ({ x: C.x[i], y: C.y[i] + 1.5, z: C.z[i] });
    const gain = Math.pow(10, (0.6 * c.lift) / 20);
    if (this.P > 5 && this._timer('laugh', dt * (0.4 + 0.6 * busy), 20, 60)) {
      const i = one(18, (k) => !kid(k) && C.kind[k] !== KIND.POLICE);
      if (i >= 0) {
        const trio = this.P > 15 && r.next() < 0.3;
        this._shot(trio ? 'laugh-group' : C.rec[i * STRIDE + L.FEM] > 0.5 ? 'laugh-woman' : 'laugh-man', at(i), { gain: gain * (0.5 + 0.4 * r.next()) });
      }
    }
    const cold = c.here.season === 'winter' ? 2 : c.here.season === 'summer' ? 0.7 : 1.2;
    if (this.P > 1 && this._timer('cough', dt * cold * (0.3 + busy), 35, 130)) {
      const i = one(14, (k) => !kid(k));
      const x = r.next();
      if (i >= 0) this._shot(x < 0.6 ? 'cough' : x < 0.82 ? 'throat' : 'sneeze', at(i), { gain: 0.5 + 0.3 * r.next(), rate: C.rec[i * STRIDE + L.FEM] > 0.5 ? 1.12 : 0.97 });
    }
    if (child >= 0 && this._timer('child', dt, 50, 160)) this._shot(r.next() < 0.55 ? 'laugh-children' : 'children-call', at(child), { gain: 0.45 + 0.3 * r.next() });
    if (this.P > 6 && (c.here.hour > 17 || c.here.hour < 2) && this._timer('whistle', dt, 260, 800)) {
      const i = one(28, (k) => !kid(k));
      if (i >= 0) this._shot('whistle-call', at(i), { gain: 0.35 + 0.25 * r.next() });
    }
    // a bridge goes up before the people at the parapet
    if (this._draw) {
      this._draw = null;
      if (this.P > 10) {
        this._cheer = 12;
        for (let k = 0; k < 3; k++) {
          const i = one(28);
          if (i >= 0) this._shot(['cheer', 'applause-crowd', 'whistle-call'][k], at(i), { gain: 0.7, delay: 1 + 2.5 * k * r.next() });
        }
      }
    }
    this._terrace(c, tables, tx / Math.max(1, tables), tz / Math.max(1, tables), dt);
  }

  /** The hum of a terrace from among its tables, and its cups. */
  _terrace(c, n, x, z, dt) {
    const want = n >= 3 && c.seen(x, z) ? Math.min(1.1, 0.35 + n / 22) : 0;
    if (want && !this.table) {
      this._tableAt = { x, y: 1.1, z };
      this.table = this.engine.loopOn('crowd.table', () => this._tableAt, { gain: 0 });
    }
    if (!this.table) return;
    if (want) {
      const p = this._tableAt;
      const far = Math.hypot(x - p.x, z - p.z) > 25;
      const k = far ? 1 : 0.15;
      p.x += (x - p.x) * k;
      p.z += (z - p.z) * k;
      p.y = c.ear.y - 0.5;
      this.table.setGain(want);
      if (this._timer('cups', dt * Math.min(2, n / 5), 6, 24)) {
        const r = this.rng;
        this.engine.playAt('cafe.crockery', { x: x + 4 * (r.next() - 0.5), y: p.y, z: z + 4 * (r.next() - 0.5) }, { gain: 0.45 + 0.4 * r.next() });
      }
    } else {
      this.table.stop(1.2);
      this.table = null;
    }
  }

  /** The song of a street musician ends now and then; who listens claps; then the next one begins. */
  _musician(dt, c) {
    const C = c.crowd;
    const now = C.scenes && C.scenes._sound;
    let s = this._song;
    if (!now || !now.handle || typeof now.handle.setGain !== 'function') {
      this._song = null;
      return;
    }
    if (!s || s.of !== now) s = this._song = { of: now, left: 40 + 70 * this.rng.next(), step: 0, full: now.handle.gain || 0.8 };
    s.left -= dt;
    if (s.step === 0 && s.left <= 0) {
      s.step = 1;
      s.left = 1.5;
    }
    if (s.step === 1) {
      now.handle.setGain(s.full * clamp01(s.left / 1.5));
      if (s.left <= 0) {
        s.step = 2;
        s.left = 7 + 5 * this.rng.next();
        let n = 0;
        for (let i = 0; i < C.cap; i++) if (C.role[i] === ROLE.LISTENER && C.mode[i] !== 0 && (C.x[i] - now.x) ** 2 + (C.z[i] - now.z) ** 2 < 200) n++;
        const p = { x: now.x + (c.ear.x - now.x) * 0.15, y: c.ear.y, z: now.z + (c.ear.z - now.z) * 0.15 };
        if (n >= 3) this._shot(n > 11 ? 'applause-crowd' : 'applause-small', p, { gain: 0.5 + 0.4 * clamp01(n / 20) });
        if (n > 14 && this.rng.next() < 0.5) this._shot('cheer', p, { gain: 0.4, delay: 0.6 });
      }
    } else if (s.step === 2 && s.left <= 0) {
      now.handle.setGain(s.full);
      s.step = 0;
      s.left = 80 + 90 * this.rng.next();
    }
  }

  /** Single shouts over the recorded noise of a playground. */
  _children(dt, c) {
    for (const o of (c.spots && c.spots.on) || []) {
      if (o.kind !== 'playground' || !(o.h.gain > 0.05)) continue;
      if (this._timer('play', dt, 14, 50)) {
        const r = this.rng;
        this._shot(r.next() < 0.6 ? 'children-call' : 'laugh-children', { x: o.s.x + 8 * (r.next() - 0.5), y: (o.s.y || 0) + 1.2, z: o.s.z + 8 * (r.next() - 0.5) }, { gain: 0.5 + 0.4 * r.next() });
      }
      return;
    }
  }

  /** The setting is off. */
  silence() {
    if (this.beds) for (const h of this.beds) if (h.gain) h.setGain(0);
    if (this.plain) this.plain.setGain(0);
    if (this.table) {
      this.table.stop(0.3);
      this.table = null;
    }
  }

  dispose() {
    for (const off of this._offs) off();
    if (this.beds) for (const h of this.beds) h.stop(0.1);
    if (this.plain) this.plain.stop(0.1);
    if (this.table) this.table.stop(0.1);
  }
}
