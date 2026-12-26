/**
 * People who speak (life.md §11.2): the passers-by round the player, guides, barkers, loudspeakers. The lines are
 * recordings of speech (`data/sounds/voices/`, `data/<city>/voices/`, docs/sounds.md); lines.js knows which of them
 * fit an hour, a season and a place, murmur.js makes the crowd behind them.
 *
 * - **Passers-by** within `HEAR` metres: two who walk or stand together, a parent with a child, somebody with a phone
 *   at the ear, neighbours at a stop, in a queue, at a table. Each turn of a talk comes from the mouth of the one who
 *   says it and follows him; sex and age of the voice are those of the figure. Two or three talks at most at a time,
 *   pauses between them, and no line again within `REPEAT` seconds. Not everybody talks.
 * - **Guides** with a group (a teacher with a class), **barkers** with their megaphones, the guide on a **canal boat**
 *   that goes by or carries the player.
 * - **Trams, trolleybuses, buses**: the stop, the next stop, the doors; loud inside, faint through open doors outside.
 * - **The New Year**: sellers at the fair, Father Frost, the countdown at midnight, the crowd under fireworks (feast.js).
 * - **Points**: the hall of the metro behind its doors, a window over a yard, tour buses, snow falling off a roof.
 *
 * Speech has to be understood: like people do, everybody raises the voice with the noise around (`_lift`, the
 * Lombard effect), and a talk whose people turn a corner or are left behind fades out.
 *
 * Nothing is fetched before a talk is planned: a line is chosen when its people come within `PLAN` metres, and begins
 * when it is decoded. Everything reads public data of the simulations (`ctx.world.pedestrians`, `.transit`, `.boats`);
 * any of them may be missing.
 */
import { Lines, seasonOf } from './lines.js';
import { blocked, wallAhead } from './place.js';
import { Murmur } from './murmur.js';
import { FeastSounds } from './feast.js';
import { Rng } from './dsp.js';
import { seedFrom } from '../core/rng.js';
import { LAYOUT as L, STRIDE, KIND, ARM } from '../sim/people/look.js';
import { ROLE } from '../sim/people/roles.js';

/** A talk begins within this distance, metres; a line is chosen (and fetched) within PLAN. */
export const HEAR = 12;
const PLAN = 18;
/** A talk goes on until its people are this far away. */
const LEAVE = 30;
/** People are looked for within this distance (the crowd murmur counts those within 20 m). */
const LOOK = 32;
/** Talks of passers-by at a time, at most. */
export const MOST = 3;
/** Barkers and passing boats are heard from here, metres. */
const FAR = 70;
/** Modes and reasons of the crowd (src/sim/people/crowd.js MODE, WHY). */
const FREE = 0;
const WALK = 1;
const SIT = 3;
const WHY_STOP = 6;
const WHY_SQUARE = 7;
/** A tram or bus standing at its stop (src/sim/transit/sim.js STATE). */
const DWELL = 1;
/** Who never chats while at it. */
const SILENT_ROLES = new Set([ROLE.GUITARIST, ROLE.VIOLINIST, ROLE.SAXOPHONIST, ROLE.ACCORDIONIST, ROLE.DRUMMER, ROLE.BRASS, ROLE.SINGER, ROLE.LISTENER, ROLE.BARKER, ROLE.FROST, ROLE.RIDER].filter((r) => r !== undefined));
const SILENT_KINDS = new Set([KIND.CLEANER, KIND.POLICE, KIND.PETER, KIND.CATHERINE, KIND.HUSSAR, KIND.COURTIER]);

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const toGain = (db) => Math.pow(10, db / 20);

/**
 * @typedef {Object} Mouth where a voice comes from: a figure of the crowd (`i`, `gen`), or anything with `at()`
 * @property {{x: number, y: number, z: number}} pos
 */

export class Voices {
  /**
   * @param {Object} o
   * @param {import('./engine.js').AudioEngine} o.engine
   * @param {import('../core/engine.js').Ctx} o.ctx
   * @param {import('./ambience.js').Ambience} o.ambience
   * @param {Array<{x: number, z: number, near: string[]}>} [o.touts] where tour buses are advertised
   */
  constructor(o) {
    this.engine = o.engine;
    this.ctx = o.ctx;
    this.ambience = o.ambience;
    this.touts = o.touts || [];
    this.book = new Lines();
    this.rng = new Rng(seedFrom('voices'));
    /** Seconds since the start, stands while the context does not run. */
    this.now = 0;
    /** Talks of passers-by, and everything else that speaks (guides, loudspeakers). @type {Object[]} */
    this.talks = [];
    this.others = [];
    this.murmur = new Murmur({ engine: this.engine, ctx: this.ctx, rng: this.rng, book: this.book });
    this.feast = new FeastSounds(this);
    /** People within 20 m and what the crowd bed makes of them. */
    this.people = 0;
    this.noise = 50;
    this.lift = 0;
    this.counters = { talks: 0, lines: 0, cut: 0 };
    this._ids = new Int32Array(600);
    this._groups = new Map();
    this._state = new Map();
    this._defs = new Map();
    this._timers = new Map();
    this._vehicles = new WeakMap();
    this._boats = new WeakMap();
    this._barkers = new Map();
    this._landmarks = null;
    this._scan = 0;
    this._slow = 0;
    this._gap = 0;
    this._here = { where: new Set(), near: new Set(), hour: 12, day: 170, season: 'summer', weather: new Set() };
    this._nearAt = { x: Infinity, z: 0 };
    this._places = null;
    this._offs = [];
    const ev = this.ctx.events;
    if (ev) {
      this._offs.push(
        ev.on('audio:noon-gun', () => (this._noon = this.now + 1.5)),
        ev.on('player:teleport', () => this.hush()),
      );
    }
  }

  /** Add an index of lines (the files themselves are in the bank of the engine). */
  add(index) {
    this.book.add(index);
    this._places = null;
    return this;
  }

  /** Speech that is on. */
  get enabled() {
    return this.engine.config.groups.speech > 0;
  }

  /* --------------------------------------------------------------------------------------- update */

  /**
   * @param {number} dt @param {{x: number, y: number, z: number}} ear @param {{x: number, z: number}} feet
   */
  update(dt, ear, feet) {
    const E = this.engine;
    if (!E.running || !E.samples) return;
    this.now += dt;
    if (!this.enabled) {
      if (this.talks.length || this.others.length) this.hush();
      this.murmur.silence();
      this.feast.dispose();
      return;
    }
    for (const list of [this.talks, this.others]) {
      for (let i = list.length - 1; i >= 0; i--) if (!this._run(list[i], ear)) list.splice(i, 1);
    }
    // while somebody speaks close by the ear turns to him
    let close = 0;
    for (const list of [this.talks, this.others]) for (const t of list) if (t.t0 >= 0 && t.d < 16) close = Math.max(close, 1 - Math.max(0, t.d - 8) / 8);
    E.duck(3 * close);
    this._scan -= dt;
    if (this._scan > 0) return;
    const step = 0.25 - this._scan;
    this._scan = 0.25;
    const alt = this.ambience.altitude;
    this._listen();
    this._moment(ear, feet);
    const W = this.ctx.world || {};
    const crowd = W.pedestrians && W.pedestrians.crowd;
    // from above there are no single voices (life.md §11.2)
    const low = alt < 16;
    let n = 0;
    this.people = 0;
    if (crowd && low) {
      n = crowd.near(ear.x, ear.z, LOOK, this._ids);
      for (let k = 0; k < n; k++) {
        const i = this._ids[k];
        if ((crowd.x[i] - ear.x) ** 2 + (crowd.z[i] - ear.z) ** 2 < 400) this.people++;
      }
    }
    this.feast.update(step, ear, n ? crowd : null);
    this.murmur.update(step, { party: this.feast.party, crowd, ids: this._ids, n, people: this.people, ear, alt, muffle: E.place.muffle, here: this._here, seen: this._seen(ear), spots: this.ambience.spots, lift: this.lift, now: this.now });
    if (n) this._talkers(crowd, n, ear);
    this._transit(ear, step);
    this._slow -= step;
    if (this._slow <= 0) {
      this._slow = 1;
      if (crowd && low) this._callers(crowd, ear);
      if (alt < 60) this._boatGuides(ear);
      if (low) this._points(ear);
    }
  }

  /** Stop everything (a jump to another place, the setting switched off). */
  hush() {
    for (const list of [this.talks, this.others]) {
      for (const t of list) this._end(t, 0.1);
      list.length = 0;
    }
    this._state.clear();
    this._nearAt.x = Infinity;
    this.engine.duck(0);
  }

  /** How loud it is here without the voices, dB, from what the engine plays now; people speak up accordingly. */
  _listen() {
    const E = this.engine;
    const shut = Math.pow(10, (-22 * E.place.muffle) / 20);
    let e = 0;
    for (const h of E.active) {
      const v = h.voice;
      if (!v || !h.loop || h.def.group === 'speech' || h.def.group === 'steps') continue;
      const g = (v.g * E.balance(h.def.group) * (h.def.street ? shut : 1)) / toGain(h.def.cal || 0);
      e += g * g;
    }
    const db = 75 + 10 * Math.log10(Math.max(1e-6, e));
    this.noise += (db - this.noise) * 0.2;
    this.lift = Math.max(0, Math.min(9, (this.noise - 52) * 0.5));
  }

  /** What the lines are chosen by: the kind of place, the landmarks around, the hour, the season, the weather. */
  _moment(ear, feet) {
    const H = this._here;
    const env = this.ctx.env;
    const P = this.ambience.place;
    H.hour = env.time;
    H.day = env.dayOfYear;
    H.season = seasonOf(H.day);
    H.weather.clear();
    if ((env.rain || 0) > 0.12) H.weather.add('rain');
    if ((env.snow || 0) > 0.25) H.weather.add('snow');
    if ((env.windSpeed || 0) > 7) H.weather.add('wind');
    if (env.sunAltitude > 0.1 && (env.cloudCover ?? 0.5) < 0.4 && !H.weather.has('rain')) H.weather.add('sun');
    H.where.clear();
    if (P && P.known) {
      const w = H.where;
      if (P.space === 'yard' || P.space === 'arch') w.add('yard');
      else {
        if (P.green > 0.35 && P.roadDist > 15) w.add('park');
        else w.add('street');
        if (P.square || P.space === 'square') w.add('square');
        if (P.water < 40) w.add('embankment');
        if (P.water < 40 && !P.neva) w.add('canal');
        const g = this.ctx.world && this.ctx.world.ground;
        if (g && g.surfaceAt && g.surfaceAt(feet.x, feet.z, ear.y).type === 'deck') w.add('bridge');
      }
    }
    this.feast.tag(H.where, ear);
    // the names of the places around change slowly
    if ((ear.x - this._nearAt.x) ** 2 + (ear.z - this._nearAt.z) ** 2 > 100) {
      this._nearAt.x = ear.x;
      this._nearAt.z = ear.z;
      this._near(ear.x, ear.z, H.near);
    }
  }

  /** Can the listener see a point (is no building between)? @returns {(x: number, z: number) => boolean} */
  _seen(ear) {
    const T = this.ctx.city.tileSize;
    const tiles = this.ambience.acoustic;
    return (x, z) => !blocked(tiles, T, ear.x, ear.z, x, z);
  }

  /** Names of the places round a point: landmarks, the circles of the index, a landing of the boats. */
  _near(x, z, out) {
    if (!this._places) this._places = this._gather();
    out.clear();
    for (const p of this._places) if ((p.x - x) ** 2 + (p.z - z) ** 2 < p.r * p.r) out.add(p.id);
    const boats = this.ctx.world && this.ctx.world.boats;
    const lands = boats && boats.ready && boats.landings;
    if (Array.isArray(lands)) for (const l of lands) if (Number.isFinite(l.x) && (l.x - x) ** 2 + (l.z - z) ** 2 < 2500) out.add('pier');
    return out;
  }

  _gather() {
    const city = this.ctx.city;
    const out = [];
    for (const [id, circles] of Object.entries(this.book.places)) {
      for (const [lat, lon, r] of circles) {
        const w = city.toWorld(lat, lon);
        out.push({ id, x: w.x, z: w.z, r });
      }
    }
    const used = new Set();
    for (const l of this.book.lines) for (const n of l.near || []) used.add(n);
    const have = new Set();
    for (const l of city.landmarks || []) {
      if (!used.has(l.id)) continue;
      have.add(l.id);
      out.push({ id: l.id, x: l.x, z: l.z, r: 160 });
    }
    for (const [id, l] of Object.entries(this._landmarks || {})) {
      if (!used.has(id) || have.has(id) || !Number.isFinite(l.lat)) continue;
      const w = city.toWorld(l.lat, l.lon);
      out.push({ id, x: w.x, z: w.z, r: 120 });
    }
    return out;
  }

  /** The places of landmarks that are not in the manifest (`landmarks-info.json`). */
  setLandmarks(info) {
    this._landmarks = (info && info.landmarks) || info || null;
    this._places = null;
  }

  /* ----------------------------------------------------------------------------------- passers-by */

  /** Find the groups among the people around and let some of them talk. */
  _talkers(C, n, ear) {
    const groups = this._groups;
    groups.clear();
    const alone = [];
    for (let k = 0; k < n; k++) {
      const i = this._ids[k];
      const ld = C.leader[i];
      const led = ld >= 0 && C.leaderGen[i] === C.gen[ld] && C.mode[ld] !== FREE;
      const r = led ? ld : i;
      let g = groups.get(r);
      if (!g) groups.set(r, (g = { root: r, ids: [], d: Infinity, near: -1, pair: false }));
      if (r === i) g.ids.unshift(i);
      else g.ids.push(i);
      const d = Math.hypot(C.x[i] - ear.x, C.z[i] - ear.z);
      if (d < g.d) {
        g.d = d;
        g.near = i;
      }
    }
    // people who stand or sit beside each other and came alone: neighbours at a stop, in a queue, at a table
    for (const g of groups.values()) {
      const i = g.root;
      if (g.ids.length === 1 && g.d < PLAN && C.v[i] < 0.1 && (C.arms[i] & 15) !== ARM.EAR && C.role[i] !== ROLE.BARKER) alone.push(g);
    }
    for (let a = 0; a < alone.length; a++) {
      const g = alone[a];
      if (g.pair) continue;
      let best = null;
      // (on a square they stand wider apart)
      let bd = C.why[g.root] === WHY_SQUARE ? 3 : 2.2;
      for (let b = a + 1; b < alone.length; b++) {
        const h = alone[b];
        if (h.pair) continue;
        const d = Math.hypot(C.x[g.root] - C.x[h.root], C.z[g.root] - C.z[h.root]);
        if (d < bd) {
          bd = d;
          best = h;
        }
      }
      if (!best) continue;
      g.pair = best.pair = true;
      g.ids.push(best.root);
      g.d = Math.min(g.d, best.d);
      best.d = Infinity; // it is part of the other now
    }
    const near = [...groups.values()].filter((g) => g.d < LOOK).sort((a, b) => a.d - b.d);
    let plans = 0;
    for (const g of near) if (this._consider(C, g, ear, plans)) plans++;
    if (this._noon && this.now > this._noon) {
      this._noon = 0;
      this._startNoon(C, near);
    }
    for (const [i, s] of this._state) if (this.now - s.seen > 25) this._state.delete(i);
  }

  _person(C, i) {
    const o = i * STRIDE;
    const child = C.rec[o + L.CHILD] > 0.3;
    return { i, sex: child ? 'c' : C.rec[o + L.FEM] > 0.5 ? 'f' : 'm', old: !child && (C.kind[i] === KIND.ELDERLY || C.rec[o + L.OLD] >= 0.42) };
  }

  /** @returns {boolean} true when the group holds a line it waits to say */
  _consider(C, g, ear, plans) {
    const i = g.root;
    let s = this._state.get(i);
    if (!s || s.gen !== C.gen[i]) {
      if (s) this._drop(s);
      // who talks at all: most pairs do now and then, everybody with a phone at the ear
      const phone = g.ids.length === 1 && (C.arms[i] & 15) === ARM.EAR;
      const chance = phone ? 0.95 : g.pair ? 0.5 : 0.7;
      s = { gen: C.gen[i], next: this.now + (this.rng.next() < chance ? 0 : 20 + 30 * this.rng.next()), plan: null, planAt: 0, d: g.d, seen: this.now, talk: null };
      this._state.set(i, s);
    }
    // metres a second towards the listener (looked at four times a second)
    const coming = this.now > s.seen ? (s.d - g.d) / (this.now - s.seen) : 0;
    s.d = g.d;
    s.seen = this.now;
    if (s.talk) {
      if (!s.talk.over) return false;
      s.talk = null;
      // they go on after a while; strangers have said all there was to say
      s.next = this.now + (g.pair ? 15 : 7) + 14 * this.rng.next();
    }
    const guide = C.kind[i] === KIND.GUIDE && g.ids.length > 2;
    if (g.d > (guide ? 24 : PLAN) || this.now < s.next) {
      if (s.plan && g.d > LOOK - 6) this._drop(s);
      return false;
    }
    if (!s.plan) {
      if (plans > 4) return false;
      s.plan = guide ? this._guideLine(C, g) : this._line(C, g);
      s.planAt = this.now;
      if (!s.plan) {
        s.next = this.now + 6 + 6 * this.rng.next();
        return false;
      }
      this._reserve(s);
    }
    const P = s.plan;
    // a line that nobody could say in time is given back
    if (this.now - s.planAt > 14 && !guide) {
      this._drop(s);
      s.next = this.now + 4;
      return false;
    }
    if (g.d > (guide ? 24 : HEAR) || (!guide && !this._room()) || !this._fetched(P.line.id)) return true;
    // who comes nearer begins when he is near: what is said is to be understood
    if (!guide && coming > 0.3 && g.d > 7) return true;
    if (blocked(this.ambience.acoustic, this.ctx.city.tileSize, ear.x, ear.z, C.x[i], C.z[i])) return true;
    s.plan = null;
    const db = P.line.kind === 'phone' ? 4 : 2.5;
    s.talk = this._say(P.line, P.people.map((p) => this._mouth(C, p.i)), { db, ear, of: guide ? this.others : this.talks });
    if (guide) s.next = this.now + P.line.dur + 2.5 + 7 * this.rng.next();
    else {
      // a pause before anybody else begins: silence is normal too
      this._gap = this.now + (this.people > 20 ? 2 : 3.5) + 5 * this.rng.next();
      this.counters.talks++;
    }
    return false;
  }

  /** May one more talk begin now? */
  _room() {
    const most = this.people > 30 ? MOST : this.people > 6 ? 2 : 1;
    return this.now >= this._gap && this.talks.length < most;
  }

  /** What this group could say here. */
  _line(C, g) {
    const i = g.root;
    if (SILENT_KINDS.has(C.kind[i]) || g.ids.some((k) => SILENT_ROLES.has(C.role[k]))) return null;
    const people = g.ids.slice(0, 8).map((k) => this._person(C, k));
    const here = this._where(C, i, people);
    const single = people.length === 1;
    let kinds = ['talk', 'child', 'solo'];
    let role = 'passer';
    if (single) {
      // (one of eight who only stand there has earphones in, always the same ones)
      const idle = C.v[i] < 0.1 && (C.why[i] === WHY_SQUARE || C.why[i] === WHY_STOP);
      if ((C.arms[i] & 15) === ARM.EAR || (idle && (C.rec[i * STRIDE + L.SEED] * 61) % 1 < 0.12)) kinds = ['phone'];
      else if (C.role[i] === ROLE.DOG_WALKER && this.rng.next() < 0.3) role = 'dog';
      else return null;
    }
    return this._choose({ role, kinds, people, strangers: g.pair ? undefined : false, here });
  }

  _choose(q) {
    // one voice is not in two places
    const busy = new Set();
    for (const list of [this.talks, this.others]) for (const t of list) for (const w of t.names) busy.add(w);
    const r = this.book.choose({ here: this._here, now: this.now, rng: this.rng, filter: (l) => !l.who.some((w) => busy.has(w.name)), ...q });
    return r && { line: r.line, people: r.cast.map((k) => q.people[k]) };
  }

  /** The moment, seen from one figure: at a stop, in a queue, at a table, at the kerb. */
  _where(C, i, people) {
    const H = this._here;
    const why = C.why[i];
    const role = C.role[i];
    let own = null;
    if (role === ROLE.QUEUER) own = H.where.has('fair') ? ['queue', 'fair'] : ['queue'];
    else if (role === ROLE.SITTER) own = ['cafe'];
    else if (why === WHY_STOP) own = ['stop'];
    else if (C.mode[i] === WALK && C.v[i] < 0.05) own = ['crossing', ...H.where];
    else return H;
    // (children at a table say what children say anywhere)
    if (people.some((p) => p.sex === 'c')) own = [...own, ...H.where];
    return { ...H, where: new Set(own) };
  }

  /** The guide of a group, or the teacher of a class. */
  _guideLine(C, g) {
    const i = g.root;
    let kids = 0;
    for (const k of g.ids) if (C.rec[k * STRIDE + L.CHILD] > 0.05) kids++;
    const role = kids * 2 > g.ids.length ? 'teacher' : 'guide';
    const me = this._person(C, i);
    const walking = C.v[i] > 0.3;
    const where = new Set(this._here.where);
    if (where.has('embankment') && this._here.near.has('savior-on-blood')) where.add('square');
    if (role === 'teacher' && !walking && C.mode[i] === WALK) where.add('crossing');
    return this._choose({ role, people: [me], here: { ...this._here, where }, repeat: 240, filter: (l) => l.fx !== 'amp' && (!l.near || !walking) });
  }

  _startNoon(C, near) {
    const people = [];
    for (const g of near) if (g.d < HEAR) for (const i of g.ids) people.push(this._person(C, i));
    const p = this._choose({ role: 'noon', people });
    if (p) this._say(p.line, p.people.map((x) => this._mouth(C, x.i)), { of: this.talks });
  }

  /** Keep a line for a group and fetch it. */
  _reserve(s) {
    const l = s.plan.line;
    s.plan.was = l.usedAt;
    l.usedAt = this.now;
    this.engine.samples.want(l.id, 5);
  }

  /** The people are gone, the line was not said. */
  _drop(s) {
    if (!s.plan) return;
    s.plan.line.usedAt = s.plan.was;
    s.plan = null;
  }

  _fetched(id) {
    return this.engine.samples.want(id, 6);
  }

  /** The mouth of a figure of the crowd. */
  _mouth(C, i) {
    const gen = C.gen[i];
    const pos = { x: 0, y: 0, z: 0 };
    const seed = C.rec[i * STRIDE + L.SEED];
    const h = C.rec[i * STRIDE + L.H] || 1.7;
    return {
      pos,
      // the same actor sounds a little higher from one person and lower from another
      rate: 0.96 + 0.09 * seed,
      at() {
        if (C.gen[i] !== gen || C.mode[i] === FREE) return false;
        pos.x = C.x[i];
        pos.y = C.y[i] + (C.mode[i] === SIT ? 0.62 : 0.92) * h;
        pos.z = C.z[i];
        return true;
      },
    };
  }

  /* -------------------------------------------------------------------------------------- playing */

  /** The sound of a file of speech; the levels are those of the index. */
  _def(id) {
    let d = this._defs.get(id);
    if (!d) {
      const f = this.book.files.get(id) || {};
      // the voices of passers-by carry a little further than their dB: one listens to speech
      const ref = f.fx ? f.ref || 1 : (f.ref || 1) * 1.6;
      d = { name: id, kind: 'sample', file: id, group: 'speech', level: f.level || 62, ref, synth: null, jitter: [0, 0], late: 1.5, maxDistance: 150, prio: 4 };
      this._defs.set(id, d);
    }
    return d;
  }

  /**
   * Say a line: every turn at its time, from the mouth of its person.
   * @param {import('./lines.js').Line} line @param {Object[]} mouths one per person of the line
   * @param {{db?: number, of?: Object[], lift?: boolean, leave?: number}} o
   */
  _say(line, mouths, o = {}) {
    const parts = [];
    let end = 0;
    const t0 = line.turns[0].t[0];
    for (let k = 0; k < line.turns.length; k++) {
      const u = line.turns[k];
      const next = line.turns[k + 1];
      const from = Math.max(end, u.t[0] - 0.06);
      end = Math.min(line.dur || u.t[1] + 0.1, u.t[1] + 0.1, next ? Math.max(u.t[1] - 0.5, next.t[0] - 0.02) : Infinity);
      parts.push({ id: line.id, at: Math.max(0, from - t0 + 0.06), part: [from, end - from], mouth: mouths[u.who] || mouths[0] });
    }
    this.book.used(line, this.now);
    this.counters.lines++;
    return this._speak(parts, { ...o, names: line.who.map((w) => w.name), line });
  }

  /** Say whole files one after another (an announcement put together from its parts). */
  _join(ids, mouth, o = {}) {
    const parts = [];
    let at = 0;
    for (const id of ids) {
      if (!id || !this.book.files.has(id)) continue;
      const f = this.book.files.get(id);
      const [s, len] = f.cuts[0];
      this.engine.samples.want(id, 8);
      parts.push({ id, at, part: [s, len], mouth });
      at += len + (o.space || 0.08);
    }
    if (!parts.length) return null;
    this.counters.lines++;
    return this._speak(parts, { ...o, names: [], line: null });
  }

  _speak(parts, o) {
    // who shouts already cannot raise the voice much more
    const loud = o.line && o.line.loud;
    const db = (o.db || 0) + (o.lift === false ? 0 : this.lift * (loud === 'shout' ? 0.3 : loud === 'raised' ? 0.7 : 1)) - (loud === 'shout' ? 5 : 0);
    const t = { parts, k: 0, t0: -1, asked: this.now, gain: toGain(db), names: o.names, line: o.line, handles: [], over: false, leave: o.leave || LEAVE, d: Infinity };
    (o.of || this.others).push(t);
    return t;
  }

  /** Go on with a talk. @returns {boolean} false when it is over */
  _run(t, ear) {
    const E = this.engine;
    const now = E.ac.currentTime;
    if (t.t0 < 0) {
      // every part must be decoded, or the pauses would come out wrong
      let all = true;
      for (const p of t.parts) if (!E.samples.want(p.id, 7)) all = false;
      if (!all) {
        if (this.now - t.asked < 4) return true;
        this._end(t);
        return false;
      }
      t.t0 = now + 0.08;
    }
    // where they are now; who is gone says no more
    for (const p of t.parts) {
      if (p.mouth.at && !p.mouth.at()) {
        this._end(t, 0.25);
        this.counters.cut++;
        return false;
      }
    }
    const m = t.parts[Math.min(t.k, t.parts.length - 1)].mouth.pos;
    t.d = Math.hypot(m.x - ear.x, m.y - ear.y, m.z - ear.z);
    if (t.d > t.leave) {
      this._end(t, 0.8);
      return false;
    }
    while (t.k < t.parts.length && t.t0 + t.parts[t.k].at < now + 0.25) {
      const p = t.parts[t.k++];
      const pos = p.mouth.pos;
      const h = E.playAt(this._def(p.id), () => pos, { when: t.t0 + p.at, part: p.part, gain: t.gain * (p.mouth.gain || 1), rate: p.mouth.rate || 1 });
      t.handles.push(h);
      t.end = t.t0 + p.at + p.part[1] / (p.mouth.rate || 1);
    }
    if (t.k >= t.parts.length && now > t.end + 0.1) {
      this._end(t);
      return false;
    }
    return true;
  }

  _end(t, fade) {
    t.over = true;
    if (fade) for (const h of t.handles) h.stop(fade);
    t.handles.length = 0;
  }

  /** A clock for something that happens now and then: true when it is time, and again after `min`..`max` seconds. */
  _timer(key, dt, min, max) {
    let t = this._timers.get(key);
    if (t === undefined) t = min * this.rng.next();
    t -= dt;
    const due = t <= 0;
    if (due) t = min + (max - min) * this.rng.next();
    this._timers.set(key, t);
    return due;
  }

  /* ------------------------------------------------------------------------------------ loud ones */

  /** The nearest barker with a megaphone: a phrase every 15-25 s (life.md §11.2). */
  _callers(C, ear) {
    let best = -1;
    let bd = FAR * FAR;
    for (let i = 0; i < C.cap; i++) {
      if (C.role[i] !== ROLE.BARKER || C.mode[i] === FREE) continue;
      let d = (C.x[i] - ear.x) ** 2 + (C.z[i] - ear.z) ** 2;
      // the one that spoke last goes on unless another is much nearer; who has lowered the megaphone talks only to
      // people right beside
      if (i === this._caller) d *= 0.5;
      if ((C.arms[i] & 15) === ARM.HANG) d = d < 80 ? d * 2 : Infinity;
      if (d < bd) {
        bd = d;
        best = i;
      }
    }
    if (best < 0) return;
    this._caller = best;
    if (this.now < (this._callAt || 0)) return;
    const near = new Set(this._here.near).add('pier');
    const here = { ...this._here, near, where: new Set(['pier', 'bridge', 'street']) };
    const up = (C.arms[best] & 15) !== ARM.HANG;
    const pick = this._choose({ role: 'barker', people: [this._person(C, best)], here, repeat: 70, filter: (l) => !l.near.includes('gostiny-dvor') && (up || l.fx !== 'megaphone') });
    this._callAt = this.now + (pick ? 15 + 10 * this.rng.next() : 5);
    if (!pick) return;
    const m = this._mouth(C, best);
    // round the corner of a house one hears it, but not from beside one's ear
    if (blocked(this.ambience.acoustic, this.ctx.city.tileSize, ear.x, ear.z, C.x[best], C.z[best])) m.gain = 0.3;
    this._say(pick.line, [m], { db: pick.line.fx === 'megaphone' ? -4 : 3, lift: pick.line.fx !== 'megaphone', leave: FAR + 20 });
  }

  /** The guides on the boats of the canals, by loudspeaker: a boat that goes by is heard for 20-40 s. */
  _boatGuides(ear) {
    const api = this.ctx.world && this.ctx.world.boats;
    const boats = api && api.ready && api.sim && api.sim.boats;
    if (!boats) return;
    let best = null;
    let bd = FAR * FAR;
    for (const b of boats) {
      if (!b.t || !(b.t.seats >= 40) || b.dead || (b !== api.riding && !(b.v > 0.3))) continue;
      const d = b === api.riding ? 0 : (b.x - ear.x) ** 2 + (b.z - ear.z) ** 2;
      if (d < bd) {
        bd = d;
        best = b;
      }
    }
    if (!best) return;
    let s = this._boats.get(best);
    if (!s) this._boats.set(best, (s = { next: 0, sex: this.rng.next() < 0.5 ? 'm' : 'f', talk: null }));
    if (this.now < s.next || (s.talk && !s.talk.over)) return;
    const near = this._near(best.x, best.z, new Set());
    if (best.t.canal) near.add('canals');
    // what comes just now: a bridge to duck under, the open river
    const L = best.lane;
    if (L && L.crossings && L.ahead) {
      if (best.t.canal && L.crossings.some((c) => { const d = L.ahead(best.s, c.s0); return d >= 0 && d < 35; })) near.add('bridge-ahead');
      if (!near.has('neva') && L.at && L.wrap) {
        const p = L.at(L.wrap(best.s + 90), 0, { x: 0, z: 0, hx: 0, hz: 0 });
        if (this._near(p.x, p.z, new Set()).has('neva')) near.add('neva-ahead');
      }
    }
    const here = { ...this._here, near, where: new Set(['boat']) };
    const q = { role: 'guide', here, repeat: 150, people: null };
    // one boat has one guide
    const pick = this._choose({ ...q, filter: (l) => l.fx === 'amp' && l.who[0].sex === s.sex }) || (best === api.riding ? this._choose({ ...q, filter: (l) => l.fx === 'amp' }) : null);
    s.next = this.now + (pick ? 2.5 + 5 * this.rng.next() : 3);
    if (!pick) return;
    const pos = { x: 0, y: 0, z: 0 };
    const mouth = {
      pos,
      at() {
        if (best.dead) return false;
        pos.x = best.x;
        pos.y = (best.y || -2.6) + 2;
        pos.z = best.z;
        return true;
      },
    };
    s.next += pick.line.dur;
    s.talk = this._say(pick.line, [mouth], { lift: false, db: best === api.riding ? -4 : 3, leave: FAR + 30 });
  }

  /* -------------------------------------------------------------------------------------- transit */

  /** The stop and the doors, in the vehicle the player rides and through the open doors of the others. */
  _transit(ear, dt) {
    const T = this.ctx.world && this.ctx.world.transit;
    const list = T && T.vehicles;
    if (!list || !list.length) return;
    const service = T.service;
    const tr = service && service.sim && service.sim.transit;
    if (!tr) return;
    const riding = T.riding;
    for (const v of list) {
      const inside = v === riding;
      if (!inside && Math.hypot(v.cx - ear.x, v.cz - ear.z) > 26) continue;
      let s = this._vehicles.get(v);
      if (!s) this._vehicles.set(v, (s = { stop: v.servedK, doors: -1, talk: null, extra: 8, dwell: false }));
      const talking = s.talk && !s.talk.over;
      const dwell = v.state === DWELL && v.stopK >= 0;
      if (inside) {
        // before the stop: its name; before the doors close: that, and the next one
        if (!talking && s.stop !== v.stopK && v.stopK >= 0 && (dwell || v.stopAt - v.runS < 35)) {
          s.stop = v.stopK;
          this._pa(s, v, ['say-pa-stop', this.book.stopFile(tr.stopNameOf(v.stopK))]);
        } else if (dwell && s.doors !== v.stopK && v.stood > v.dwell - 4.6) {
          s.doors = s.stop = v.stopK;
          const next = this._nextStop(tr, v);
          if (talking) this._end(s.talk, 0.2);
          this._pa(s, v, next >= 0 ? ['say-pa-doors', 'say-pa-next', this.book.stopFile(tr.stopNameOf(next))] : ['say-pa-final']);
          s.extra = 14 + 20 * this.rng.next();
        } else if (!dwell && !talking) {
          s.extra -= dt;
          if (s.extra <= 0 && v.stopAt - v.runS > 90) {
            s.extra = 35 + 40 * this.rng.next();
            this._aboard(s, v, ear);
          }
        }
      } else if (dwell && v.door > 0.6 && !talking) {
        // outside one hears it through the doors
        if (s.stop !== v.stopK) {
          s.stop = v.stopK;
          this._pa(s, v, ['say-pa-stop', this.book.stopFile(tr.stopNameOf(v.stopK))], -7);
        } else if (s.doors !== v.stopK && v.stood > v.dwell - 5) {
          s.doors = v.stopK;
          this._pa(s, v, ['say-pa-doors'], -7);
        }
      }
    }
  }

  _nextStop(tr, v) {
    const r = v.route;
    for (let k = v.stopK + 1, end = r.stop0 + r.stopCount; k < end; k++) if (tr.stopRun[k] === v.run) return k;
    return -1;
  }

  _pa(s, v, ids, db = 0) {
    const pos = { x: 0, y: 0, z: 0 };
    const mouth = {
      pos,
      at() {
        pos.x = v.cx;
        pos.y = (v.cy || 0) + 2.3;
        pos.z = v.cz;
        return true;
      },
    };
    s.talk = this._join(ids, mouth, { db, lift: false, space: 0.02 }) || s.talk;
  }

  /** Between two stops: a reminder by loudspeaker, the conductor, somebody asking to be let through. */
  _aboard(s, v, ear) {
    const here = { ...this._here, where: new Set(['transit']) };
    if (this.rng.next() < 0.45) {
      const pick = this._choose({ role: 'announcer', here, people: null, repeat: 200, filter: (l) => l.fx === 'pa' && !l.join && !/doors|final/.test(l.id) });
      if (pick) this._pa(s, v, [pick.line.id]);
      if (pick) this.book.used(pick.line, this.now);
      return;
    }
    const pick = (this.rng.next() < 0.3 && this._choose({ role: 'conductor', here, people: null })) || this._choose({ here, people: null });
    if (!pick) return;
    // two passengers a couple of metres from the listener, carried along
    const mouths = pick.line.who.map((w, k) => {
      const a = this.rng.next() * Math.PI * 2;
      const dx = ear.x - v.cx + Math.sin(a) * (1.8 + 0.5 * k);
      const dz = ear.z - v.cz + Math.cos(a) * (1.8 + 0.5 * k);
      const pos = { x: 0, y: 0, z: 0 };
      return {
        pos,
        at() {
          pos.x = v.cx + dx;
          pos.y = ear.y - 0.1;
          pos.z = v.cz + dz;
          return true;
        },
      };
    });
    s.talk = this._say(pick.line, mouths, {});
  }

  /* --------------------------------------------------------------------------------------- points */

  _still(x, y, z, gain = 1) {
    return { pos: { x, y, z }, gain, rate: 1 };
  }

  /** Voices without a figure: behind the doors of the metro, from a window over a yard, by the tour buses. */
  _points(ear) {
    const H = this._here;
    const P = this.ambience.place;
    const r = this.rng;
    if (!P || !P.known) return;
    const T = this.ctx.city.tileSize;
    const tiles = this.ambience.acoustic;
    // the hall of a metro station, heard at its doors
    for (const o of this.ambience.spots.on) {
      if (o.kind !== 'subway' || Math.hypot(o.s.x - ear.x, o.s.z - ear.z) > 22) continue;
      if (this._timer('metro', 1, 25, 60)) {
        const pick = this._choose({ role: 'announcer', people: null, repeat: 180, here: { ...H, near: new Set(['metro']), where: new Set(['metro']) }, filter: (l) => l.fx === 'hall' });
        if (pick) this._say(pick.line, [this._still(o.s.x, (o.s.y || 0) + 2.2, o.s.z)], { db: -4, lift: false });
      }
      break;
    }
    // buses of the city tours call through a loudspeaker
    for (const t of this.touts) {
      const d = Math.hypot(t.x - ear.x, t.z - ear.z);
      if (d > FAR || !this._timer('tout', 1, 18, 32)) continue;
      const pick = this._choose({ role: 'barker', people: null, repeat: 60, here: { ...H, near: new Set(t.near), where: new Set(['street', 'square']) } });
      if (pick) this._say(pick.line, [this._still(t.x, 2.2, t.z, blocked(tiles, T, ear.x, ear.z, t.x, t.z) ? 0.3 : 1)], { db: -6, lift: false, leave: FAR + 20 });
      break;
    }
    const wall = (h) => {
      const a = r.next() * Math.PI * 2;
      for (let k = 0; k < 6; k++) {
        const b = a + (k * Math.PI) / 3;
        const d = wallAhead(tiles, T, ear.x, ear.z, b, 26);
        if (d < Infinity) return this._still(ear.x + Math.sin(b) * (d - 0.4), h, ear.z - Math.cos(b) * (d - 0.4));
      }
      return null;
    };
    const yard = H.where.has('yard');
    const warm = H.day >= 120 && H.day <= 265;
    // a yard: "Misha! Home!" from a window, a talk behind an open one, somebody at the stair door
    if (yard) {
      if (this.now - (this._yardAt ?? -Infinity) > 60) this._timers.set('flat', 10 + 14 * r.next());
      this._yardAt = this.now;
      const child = warm && H.hour > 16 && this._timer('window', 1, 150, 420);
      const flat = !child && warm && H.hour > 9 && H.hour < 23 && this._timer('flat', 1, 45, 130);
      const door = !child && !flat && this._timer('hold', 1, 240, 700);
      const m = (child || flat || door) && wall(door ? 1.5 : 7 + 8 * r.next());
      const pick = m && this._choose(child ? { role: 'window', people: null } : door ? { role: 'door', people: null } : { kinds: ['phone', 'talk'], people: null, strangers: false, here: { ...H, where: new Set(['yard', 'cafe']), weather: new Set() }, filter: (l) => !l.near && !l.weather && l.loud !== 'shout' && !l.who.some((w) => w.sex === 'c') });
      if (pick) this._say(pick.line, pick.line.who.map(() => m), { db: flat ? 2 : 0 });
    }
    // winter: snow is pushed off the roofs, and somebody below keeps the people away
    if (H.weather.has('snow') && H.where.has('street') && this._timer('roof', 1, 150, 420)) {
      const pick = this._choose({ role: 'roof', people: null });
      const m = pick && wall(1.6);
      if (m) this._say(pick.line, [m], {});
    }
    // a bicycle or a scooter coming up behind
    const riders = this.ctx.world.pedestrians && this.ctx.world.pedestrians.riders;
    if (riders && riders.pool && this.now > (this._bellAt || 0)) {
      for (const q of riders.pool) {
        if (!q.live || q.v < 2.5 || q.walk > 0.1) continue;
        const dx = ear.x - q.x;
        const dz = ear.z - q.z;
        const d = Math.hypot(dx, dz);
        if (d > 13 || dx * q.hx + dz * q.hz < 0.8 * d) continue;
        this._bellAt = this.now + 40 + 60 * r.next();
        const pick = this._choose({ role: 'rider', kinds: ['solo'], people: null });
        if (!pick) break;
        const pos = { x: 0, y: 0, z: 0 };
        this._say(pick.line, [{ pos, at: () => ((pos.x = q.x), (pos.y = q.y + 1.6), (pos.z = q.z), q.live) }], {});
        break;
      }
    }
  }

  /* ----------------------------------------------------------------------------------------- misc */

  /** JSON-safe state for the overlay, the demos and the tests. */
  stats() {
    return {
      lines: this.book.lines.length,
      people: this.people,
      noise: Math.round(this.noise * 10) / 10,
      lift: Math.round(this.lift * 10) / 10,
      talks: this.talks.map((t) => t.line && t.line.id),
      others: this.others.map((t) => (t.line ? t.line.id : t.parts.map((p) => p.id).join('+'))),
      where: [...this._here.where],
      near: [...this._here.near],
      feast: this.feast.stats(),
      ...this.counters,
    };
  }

  dispose() {
    for (const off of this._offs) off();
    this.hush();
    this.murmur.dispose();
    this.feast.dispose();
  }
}
