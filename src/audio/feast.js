/**
 * The sound of the New Year and of the fireworks (docs/style/life.md 10.3, 10.6): what the talks may be about there
 * (`where` tags of the lines: fair, rink, tree, moroz, salute), the sellers who call behind their counters, Father Frost
 * and Snegurochka, the band organ of the carousel, skates, pans, a sparkler, the crowd that grows festive, the countdown
 * of the crowd to midnight on 31 December, cheers under the shells.
 *
 * voices.js calls it four times a second. It reads `ctx.world.festive`, `ctx.world.fireworks` and the crowd's scene of
 * the feast (src/sim/people/feast.js); any of them may be missing. The shells themselves sound in
 * src/world/fireworks/sound.js, the chimes of the fortress in schedule.js.
 */
import { ROLE } from '../sim/people/roles.js';

/** What is on sale -> the line of the seller. */
export const CALLS = Object.freeze({
  'ГЛИНТВЕЙН': 'say-sell-mulled',
  'БЛИНЫ': 'say-sell-pancakes',
  'ПРЯНИКИ': 'say-sell-gingerbread',
  'ВАРЕЖКИ': 'say-sell-mittens',
  'ЁЛОЧНЫЕ ИГРУШКИ': 'say-sell-toys',
});
/** The recorded countdown: ten numbers a second apart, then the cheer (scripts/pack-voices.py `chorus`). */
const COUNT = 'countdown';
const COUNT_LENGTH = 16.5;
/** A great tree gathers those who count. */
const COUNT_REACH = 260;
const FREE = 0;
const NEW_YEARS_EVE = 365;

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const flat = (p, q) => Math.sqrt((p.x - q.x) ** 2 + (p.z - q.z) ** 2);

/**
 * Seconds to midnight of 31 December by the clock on the wall (negative after it, for a minute), or NaN on other days.
 * @param {{time: number, dayOfYear: number, timeScale?: number}} env
 */
export function toMidnight(env) {
  const scale = env.timeScale > 0 ? env.timeScale : 1;
  if (env.dayOfYear >= NEW_YEARS_EVE && env.time > 12) return ((24 - env.time) * 3600) / scale;
  if (env.dayOfYear === 1 && env.time < 1 / 60) return (-env.time * 3600) / scale;
  return NaN;
}

export class FeastSounds {
  /** @param {import('./voices.js').Voices} voices */
  constructor(voices) {
    this.v = voices;
    this.engine = voices.engine;
    this.ctx = voices.ctx;
    /** 0..1: how much of the crowd's babble is a festive one (murmur.js). */
    this.party = 0;
    /** Places of the fair and the trees, asked for now and then. */
    this._places = [];
    this._placesAt = -Infinity;
    this._loops = new Map();
    this._counted = false;
    this._callAt = 0;
    this._frostAt = 0;
    this._rinkAt = 0;
    this._cheerAt = 0;
  }

  /** Every place of a kind that is up; the nearest one and its distance in `_near`, `_d`. */
  _nearest(kind, ear, ok) {
    this._d = Infinity;
    this._near = null;
    for (const p of this._places) {
      if (p.kind !== kind || (ok && !ok(p))) continue;
      const d = flat(p, ear);
      if (d < this._d) {
        this._d = d;
        this._near = p;
      }
    }
    return this._near;
  }

  /** The tags of the place for the lines, called by `Voices._moment` after the others. */
  tag(where, ear) {
    const W = this.ctx.world || {};
    const F = W.festive;
    const now = this.v.now;
    if (now - this._placesAt > 6) {
      this._placesAt = now;
      this._places = F && F.active ? F.places() : [];
    }
    if (F && F.active) {
      if (this._nearest('tree', ear, (p) => p.height > 6) && this._d < (this._near.height > 20 ? 60 : 18)) where.add('tree');
      if (F.fairOpen && this._nearest('seller', ear) && this._d < 22) where.add('fair');
      const S = this._scene();
      if (S && S.frost && flat(S.frost, ear) < 14) where.add('moroz');
    }
    const X = W.fireworks;
    if (X && X.active && X.next.since > 3 && flat(X.place, ear) < 1800 && !where.has('yard')) where.add('salute');
  }

  _scene() {
    const C = this.ctx.world && this.ctx.world.pedestrians && this.ctx.world.pedestrians.crowd;
    return C && C.scenes ? C.scenes.feast : null;
  }

  /**
   * @param {number} dt @param {{x: number, y: number, z: number}} ear
   * @param {Object|null} C the crowd, when the listener is low enough to hear single voices
   */
  update(dt, ear, C) {
    const W = this.ctx.world || {};
    const F = W.festive;
    const H = this.v._here;
    const open = !!(F && F.active && F.fairOpen);
    // the loops of the places
    this._loop('carousel.organ', open && this._nearest('carousel', ear) && this._d < 135 ? { x: this._near.x, y: this._near.y + 3, z: this._near.z } : null);
    this._loop('skate.rink', open && this._nearest('rink', ear) && this._d < 42 ? { x: this._near.x, y: this._near.y, z: this._near.z } : null);
    this._loop('fair.pans', open && this._nearest('seller', ear, (p) => p.goods === 'food') && this._d < 22 ? { x: this._near.x, y: 1.2, z: this._near.z } : null);
    const S = C ? this._scene() : null;
    this._loop('sparkler.fizz', S && S.spark && flat(S.spark, ear) < 15 ? S.spark : null);
    // how festive the crowd is
    const P = this.v.people;
    const night = Number.isFinite(toMidnight(this.ctx.env)) ? toMidnight(this.ctx.env) < 5400 : H.day === 1 && H.hour < 3;
    const out = H.where.has('street') || H.where.has('square') || H.where.has('embankment');
    const show = H.where.has('salute');
    this.party = !C ? 0 : (night && out) || show ? clamp01((P - 8) / 22) : H.where.has('fair') || H.where.has('tree') ? 0.45 * clamp01((P - 10) / 25) : 0;
    this._countdown(ear);
    if (!C) return;
    if (open) {
      this._seller(C, ear);
      this._skaters(C, ear);
    }
    if (S && S.frost) this._frost(C, S.frost, ear);
    if (show && P > 12 && this.v.now > this._cheerAt) {
      if (this._cheerAt) this._from(C, ear, ['cheer', 'whistle-call', 'applause-crowd', 'cheer'][Math.floor(this.v.rng.next() * 4)], 0.35 + 0.35 * this.v.rng.next());
      this._cheerAt = this.v.now + 7 + 16 * this.v.rng.next();
    }
  }

  /** Keep a loop at a point, or end it (null). */
  _loop(name, pos) {
    let h = this._loops.get(name);
    if (!pos) {
      if (h) {
        h.stop(0.6);
        this._loops.delete(name);
      }
      return;
    }
    if (!h) this._loops.set(name, (h = this.engine.loopOn(name, pos, {})));
    else if (h.setPosition) h.setPosition(pos);
  }

  /** A shout out of the crowd, from somebody between 4 and 26 m away. */
  _from(C, ear, id, gain) {
    const v = this.v;
    let best = -1;
    let m = 0;
    for (let k = 0; k < v._ids.length && k < 400; k++) {
      const i = v._ids[k];
      if (C.mode[i] === FREE) continue;
      const d = (C.x[i] - ear.x) ** 2 + (C.z[i] - ear.z) ** 2;
      if (d < 16 || d > 676 || v.rng.next() * ++m >= 1) continue;
      best = i;
    }
    if (best >= 0) v.murmur._shot(id, { x: C.x[best], y: C.y[best] + 1.6, z: C.z[best] }, { gain });
  }

  /** The sellers of the fair: the nearest one who has something to shout, a phrase every 12-25 s. */
  _seller(C, ear) {
    const v = this.v;
    if (v.now < this._callAt) return;
    this._callAt = v.now + 3;
    let who = -1;
    let bd = 24 * 24;
    let id = null;
    for (let i = 0; i < C.cap; i++) {
      if (C.role[i] !== ROLE.VENDOR || C.mode[i] === FREE) continue;
      const d = (C.x[i] - ear.x) ** 2 + (C.z[i] - ear.z) ** 2;
      if (d >= bd) continue;
      const at = this._nearest('seller', { x: C.x[i], z: C.z[i] });
      const line = at && this._d < 1.5 && CALLS[at.name];
      // (not the one that called last)
      if (!line || (line === this._called && this._nearest('seller', ear, (p) => CALLS[p.name] && CALLS[p.name] !== line) && this._d < 24)) continue;
      bd = d;
      who = i;
      id = line;
    }
    if (who < 0) return;
    const pick = v._choose({ role: 'seller', kinds: ['solo'], people: [v._person(C, who)], here: { ...v._here, where: new Set(['fair']) }, repeat: 45, filter: (l) => l.id === id });
    if (!pick) return;
    this._called = id;
    this._callAt = v.now + 12 + 13 * v.rng.next();
    v._say(pick.line, [v._mouth(C, who)], { db: 1, leave: 34 });
  }

  /** Two on the ice who hold on to each other. */
  _skaters(C, ear) {
    const v = this.v;
    if (v.now < this._rinkAt || !this._nearest('rink', ear) || this._d > 24) return;
    this._rinkAt = v.now + 20 + 40 * v.rng.next();
    let f = -1;
    let m = -1;
    for (let k = 0; k < C.cap; k++) {
      if (C.role[k] !== ROLE.SKATER || C.mode[k] === FREE) continue;
      const p = v._person(C, k);
      if (p.old || p.sex === 'c') continue;
      if (p.sex === 'f' && f < 0) f = k;
      if (p.sex === 'm' && m < 0) m = k;
    }
    if (f < 0 || m < 0) return;
    const pick = v._choose({ role: 'passer', kinds: ['talk'], people: [v._person(C, f), v._person(C, m)], strangers: false, here: { ...v._here, where: new Set(['rink']) } });
    if (pick) v._say(pick.line, pick.people.map((p) => v._mouth(C, p.i)), { db: 3, of: v.talks, leave: 40 });
  }

  /** Father Frost and Snegurochka call the children; he shakes the bells first. */
  _frost(C, frost, ear) {
    const v = this.v;
    if (flat(frost, ear) > 24) return;
    if (!this._frostAt) this._frostAt = v.now + 3 + 5 * v.rng.next();
    if (v.now < this._frostAt) return;
    this._frostAt = v.now + 16 + 18 * v.rng.next();
    const them = [];
    for (let i = 0; i < C.cap; i++) if (C.role[i] === ROLE.FROST && C.mode[i] !== FREE && flat({ x: C.x[i], z: C.z[i] }, frost) < 3) them.push(i);
    if (!them.length) return;
    const who = them[Math.floor(v.rng.next() * them.length) % them.length];
    const pick = v._choose({ role: 'moroz', kinds: ['solo'], people: [v._person(C, who)], here: { ...v._here, where: new Set(['moroz']) }, repeat: 60 });
    this.engine.playAt('sleigh.bells', frost, { gain: 0.7 + 0.3 * v.rng.next() });
    if (pick) v._say(pick.line, [v._mouth(C, who)], { db: 2, leave: 36 });
  }

  /** The crowd counts the last ten seconds of the year; the chimes of the fortress strike after it (schedule.js). */
  _countdown(ear) {
    const left = toMidnight(this.ctx.env);
    if (!(left < 40)) {
      if (!(left > -60)) this._counted = false;
      return;
    }
    const E = this.engine;
    const f = this.v.book.files.get(COUNT);
    if (!f || this._counted) return;
    if (E.samples) E.samples.want(COUNT, 8);
    if (left > 10.3 || left < 2 || this.ctx.env.clockLocked) return;
    // round the great tree, or wherever enough people stand together
    const tree = this._nearest('tree', ear, (p) => p.height > 20);
    const at = tree && this._d < COUNT_REACH ? { x: tree.x, y: 2, z: tree.z } : this.v.people > 14 ? { x: ear.x, y: ear.y, z: ear.z } : null;
    if (!at) return;
    this._counted = true;
    // the voices are all round: the sound stands between the listener and the tree, not in it
    if (tree && this._d < COUNT_REACH) {
      const k = Math.min(1, 14 / Math.max(1, this._d));
      at.x = ear.x + (at.x - ear.x) * k;
      at.z = ear.z + (at.z - ear.z) * k;
    }
    const late = Math.max(0, 10 - left);
    this.v.murmur._shot(COUNT, at, { gain: tree ? clamp01(1.25 - this._d / COUNT_REACH) : 0.7, part: [late, COUNT_LENGTH - late], delay: Math.max(0, left - 10) });
  }

  stats() {
    return { party: Math.round(this.party * 100) / 100, loops: [...this._loops.keys()], counted: this._counted };
  }

  dispose() {
    for (const h of this._loops.values()) h.stop(0.1);
    this._loops.clear();
  }
}
