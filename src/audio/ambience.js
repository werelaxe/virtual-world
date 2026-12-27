/**
 * Ambience that follows the listener (life.md §11.1-11.4): beds cross-faded by what the data says is near
 * (place.js), occasional sounds of the place, and the acoustic space (reverb preset, muffling of the street).
 *
 * Beds (loops at the listener, `ambience` / `nature` groups): `amb.city` far traffic of the streets around, by
 * class and distance, blocked by buildings, scaled by the hour (life.md §2.3); `amb.crowd` voices of the street
 * (only when the pedestrians system is absent: it has its own murmur); `amb.courtyard` the hush of a closed
 * yard; `amb.leaves` and `amb.birds` in gardens and under trees (by season and daylight); `amb.water` lapping
 * at the embankment (none under ice); `amb.air` the open air above the roofs, rising with height; `amb.night`.
 * Rain and wind beds are run here only when the weather system is absent (it requests its own).
 *
 * Things that sound by themselves (crossing signals, playgrounds, metro entrances, flagpoles): spots.js.
 *
 * Every level is smoothed over about a second before it reaches a gain, so walking through an arch closes the
 * street off like a door, without a click.
 */
import { summarize, analyze as analyzePlace, wallAhead } from './place.js';
import { Spots } from './spots.js';
import { dayOfWeek } from './schedule.js';
import { dbToGain } from './engine.js';
import { Rng } from './dsp.js';
import { seedFrom } from '../core/rng.js';
import { theCity } from '../cities/index.js';

/** Hourly activity factors, life.md §2.3: [cars wd, cars we, residents wd, residents we, tourists]. */
const HOURS = [
  [0.15, 0.25, 0.1, 0.25, 0.3],
  [0.1, 0.18, 0.05, 0.15, 0.25],
  [0.07, 0.12, 0.03, 0.1, 0.15],
  [0.05, 0.08, 0.02, 0.06, 0.08],
  [0.05, 0.06, 0.02, 0.04, 0.04],
  [0.1, 0.07, 0.04, 0.03, 0.03],
  [0.3, 0.1, 0.15, 0.05, 0.04],
  [0.6, 0.18, 0.45, 0.1, 0.08],
  [0.9, 0.3, 0.85, 0.2, 0.15],
  [1.0, 0.45, 0.9, 0.35, 0.3],
  [0.9, 0.6, 0.65, 0.55, 0.55],
  [0.85, 0.75, 0.6, 0.75, 0.75],
  [0.85, 0.85, 0.7, 0.9, 0.9],
  [0.85, 0.9, 0.8, 1.0, 1.0],
  [0.88, 0.95, 0.75, 1.0, 1.0],
  [0.9, 1.0, 0.75, 1.0, 1.0],
  [0.95, 1.0, 0.8, 1.0, 1.0],
  [1.0, 1.0, 0.95, 1.0, 1.0],
  [1.0, 0.95, 1.0, 1.0, 1.0],
  [0.9, 0.9, 0.95, 0.95, 0.95],
  [0.7, 0.8, 0.8, 0.9, 0.9],
  [0.55, 0.65, 0.6, 0.75, 0.8],
  [0.4, 0.5, 0.4, 0.55, 0.65],
  [0.25, 0.35, 0.22, 0.4, 0.45],
];

/**
 * Activity of the city at a time: cars and people, 0..1 of their peak (life.md §2.3, interpolated).
 * @param {number} time hours
 * @param {number} day day of the year
 * @returns {{cars: number, people: number}}
 */
export function activity(time, day) {
  const we = dayOfWeek(day) >= 5;
  const h = ((time % 24) + 24) % 24;
  const a = Math.floor(h);
  const b = (a + 1) % 24;
  const f = h - a;
  const col = (c) => HOURS[a][c] * (1 - f) + HOURS[b][c] * f;
  const cars = col(we ? 1 : 0);
  const res = col(we ? 3 : 2);
  const tour = col(4);
  const nights = theCity().whiteNights;
  const white = within(nights, day) && (h >= 22 || h < 2.5);
  return { cars, people: Math.max(res, tour * (white ? 1.6 : 1)) };
}

/** Is the day in `[first, last]`? `null`: never. */
const within = (days, day) => !!days && day >= days[0] && day <= days[1];

/** Energy sum of levels in dB. */
function dbSum(...levels) {
  let e = 0;
  for (const L of levels) if (Number.isFinite(L)) e += Math.pow(10, L / 10);
  return e > 0 ? 10 * Math.log10(e) : -Infinity;
}

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

/** Leaves on the trees, 0.15 (bare) .. 1 (life.md §2.1: leaf-out 5-15 May, leaf fall 25 Sep - 31 Oct). */
function leafFactor(day) {
  if (day < 125 || day > 305) return 0.15;
  if (day < 140) return 0.15 + (0.85 * (day - 125)) / 15;
  if (day > 268) return 0.15 + (0.85 * (305 - day)) / 37;
  return 1;
}

/** Songbirds by season: spring and early summer full, winter a few tits and sparrows. */
function birdSeason(day) {
  if (day >= 75 && day <= 200) return 1;
  if (day > 200 && day <= 290) return 0.6;
  return 0.3;
}

/** Ice on the canals and the Neva (life.md §2.1, §8.6): deep winter. */
function iced(day) {
  return day >= 345 || day <= 80;
}

const BEDS = ['amb.city', 'amb.crowd', 'amb.courtyard', 'amb.leaves', 'amb.birds', 'amb.water', 'amb.air', 'amb.night'];

export class Ambience {
  /**
   * @param {Object} o
   * @param {import('./engine.js').AudioEngine} o.engine
   * @param {import('../core/engine.js').Ctx} o.ctx
   */
  constructor(o) {
    this.engine = o.engine;
    this.ctx = o.ctx;
    /** @type {Map<string, import('./place.js').Acoustic>} */
    this.acoustic = new Map();
    this._failedTiles = new Set();
    this.beds = new Map();
    /** Smoothed level per bed, dB. */
    this.levels = new Map();
    /** Target level per bed, dB (-Infinity: off). */
    this.targets = new Map();
    /** The last analysis of the place (public for the debug overlay). @type {import('./place.js').PlaceInfo|null} */
    this.place = null;
    this.space = 'open';
    this._spaceCandidate = 'open';
    this._spaceVotes = 0;
    this._analyzeIn = 0;
    this.rng = new Rng(seedFrom('ambience'));
    this.timers = new Map();
    this.altitude = 0;
    this.own = { rain: null, wind: null };
    this._drip = null;
    /** Loops of the moment: a window with a piano, a drainpipe. */
    this._piano = null;
    this._pipe = null;
    this._shovel = null;
    this.spots = new Spots(this.engine);
    this._offs = [];
    const ev = this.ctx.events;
    if (ev) {
      this._offs.push(
        ev.on('tile:unloaded', (p) => {
          if (p && p.nextLod == null) this.acoustic.delete(p.key);
          else if (p && p.nextLod === 'mid') this.acoustic.delete(p.key);
        }),
      );
    }
  }

  /** Create the bed loops (virtual until the context runs). */
  _ensureBeds() {
    if (this.beds.size) return;
    for (const name of BEDS) {
      const h = this.engine.loopOn(name, null, { gain: 0 });
      this.beds.set(name, h);
      this.levels.set(name, -Infinity);
      this.targets.set(name, -Infinity);
    }
  }

  /** Summaries of the near tiles around a point (at most one new summary per call: spreads the cost). */
  _tilesAround(x, z) {
    const tiles = this.ctx.world && this.ctx.world.tiles;
    if (!tiles || typeof tiles.get !== 'function') return;
    const T = this.ctx.city.tileSize;
    const ci = Math.floor(x / T);
    const cj = Math.floor(-z / T);
    let built = 0;
    for (let dj = -1; dj <= 1; dj++) {
      for (let di = -1; di <= 1; di++) {
        const key = `${ci + di}_${cj + dj}`;
        if (this.acoustic.has(key) || this._failedTiles.has(key)) continue;
        if (built >= 1 && !(di === 0 && dj === 0)) continue;
        const tile = tiles.get(ci + di, cj + dj);
        if (!tile || tile.lod !== 'near' || tile.bytes === undefined) continue; // null bytes: a loaded empty tile
        try {
          this.acoustic.set(key, summarize(tile.data, T));
          built++;
        } catch (err) {
          this._failedTiles.add(key);
          console.warn('[audio] tile acoustics failed', key, err && err.message);
        }
      }
    }
    // forget what is far away
    if (this.acoustic.size > 16) {
      for (const [key, a] of this.acoustic) if (Math.abs(a.i - ci) > 2 || Math.abs(a.j - cj) > 2) this.acoustic.delete(key);
    }
  }

  _timer(key, dt, min, max) {
    let t = this.timers.get(key);
    if (t === undefined) t = min + (max - min) * this.rng.next();
    t -= dt;
    if (t <= 0) {
      this.timers.set(key, min + (max - min) * this.rng.next());
      return true;
    }
    this.timers.set(key, t);
    return false;
  }

  /**
   * @param {number} dt
   * @param {{x: number, y: number, z: number}} ear camera position
   * @param {{x: number, z: number}} feet player position on the ground
   */
  update(dt, ear, feet) {
    const E = this.engine;
    const ctx = this.ctx;
    const env = ctx.env;
    this._ensureBeds();
    const sys = ctx.engine && ctx.engine.systems;
    const ready = (id) => !!(sys && typeof sys.isReady === 'function' && sys.isReady(id));

    // ---- the place, a few times a second
    this._analyzeIn -= dt;
    if (this._analyzeIn <= 0) {
      this._analyzeIn = 0.25;
      this._tilesAround(feet.x, feet.z);
      this.place = analyzePlace(this.acoustic, ctx.city.tileSize, feet.x, feet.z);
      const ground = ctx.world && ctx.world.ground;
      let gy = 0;
      try {
        gy = ground ? ground.heightAt(ear.x, ear.z, ear.y) : 0;
      } catch {
        gy = 0;
      }
      this.altitude = Math.max(0, ear.y - (Number.isFinite(gy) ? gy : 0) - 1.6);
      this._targets(env, ready);
      this._space(env);
      const day = env.dayOfYear;
      const sunUp = env.sunAltitude > (-3 * Math.PI) / 180;
      this.spots.update(this.acoustic, feet, { env, day, sunUp, act: activity(env.time, day), nav: ctx.world && ctx.world.nav }, clamp01(1 - (this.altitude - 8) / 40));
    }

    // ---- smooth levels into gains (cross-fade over about a second)
    const k = 1 - Math.exp(-dt / 0.9);
    for (const [name, h] of this.beds) {
      const target = this.targets.get(name);
      let cur = this.levels.get(name);
      if (!Number.isFinite(cur)) cur = Number.isFinite(target) ? target - 30 : -Infinity;
      if (Number.isFinite(target)) cur += (target - cur) * k;
      else if (Number.isFinite(cur)) cur -= 30 * k; // fade out: about -30 dB a second
      if (Number.isFinite(cur) && cur < 0) cur = -Infinity;
      this.levels.set(name, cur);
      const def = E.library.get(name);
      const g = Number.isFinite(cur) && def ? Math.min(3, dbToGain(cur) / dbToGain(def.level)) : 0;
      h.setGain(g);
    }
    this._own(dt, env, ready);
    this._spice(dt, ear, env, ready);
  }

  /** Target levels of the beds from the place, the hour, the season and the height. */
  _targets(env, ready) {
    const P = this.place;
    const T = this.targets;
    const day = env.dayOfYear;
    const act = activity(env.time, day);
    const alt = this.altitude;
    const fg = clamp01(1 - (alt - 8) / 50); // how much of the ground is still heard as the ground
    const sunUp = env.sunAltitude > (-3 * Math.PI) / 180;
    const wind = Math.min(15, env.windSpeed || 0);
    const off = -Infinity;
    if (!P || !P.known) {
      // nothing loaded yet: a neutral city hum so that the start is not silent
      T.set('amb.city', 52 + 6 * act.cars);
      for (const n of BEDS) if (n !== 'amb.city') T.set(n, off);
      return;
    }
    // far traffic of the streets around; from above one broad hum (life.md §11.2: 55-58 at 50 m, 45-48 at 300 m)
    let ground = P.traffic + 10 * Math.log10(Math.max(0.03, act.cars));
    ground = Math.max(ground, 42 + 8 * act.cars);
    if (ready('traffic')) ground = Math.min(ground - 8, 54); // the moving cars bring their own bed and engines, and the small sounds need room
    const air = 57 - 10 * Math.log10(Math.max(50, alt) / 50) + 3 * Math.log10(Math.max(0.05, act.cars));
    T.set('amb.city', dbSum(ground + 10 * Math.log10(Math.max(1e-3, fg)), air + 10 * Math.log10(Math.max(1e-3, 1 - fg))));

    // voices of the street when nobody simulates them
    if (ready('pedestrians') || P.space === 'yard') T.set('amb.crowd', off);
    else {
      let v = P.roadLevel >= 75 ? 64 : P.roadLevel >= 68 ? 55 : P.roadLevel >= 63 ? 50 : 44;
      if (P.square) v = Math.max(v, 56);
      if (P.roadDist > 40) v -= 10;
      T.set('amb.crowd', fg > 0.05 ? v + 10 * Math.log10(Math.max(0.02, act.people)) + 10 * Math.log10(fg) : off);
    }

    // the hush of a yard
    const yard = P.space === 'yard' ? 1 : P.space === 'arch' ? 0.6 : 0;
    T.set('amb.courtyard', yard > 0 && fg > 0.2 ? (act.cars > 0.3 ? 38 : 33) + 10 * Math.log10(yard) : off);

    // leaves and birds of a garden or of a few yard trees
    const leafy = Math.min(1, P.trees / 10 + P.green);
    const lf = leafFactor(day);
    T.set('amb.leaves', leafy > 0.05 && fg > 0.05 ? 30 + 18 * leafy + 10 * Math.log10(lf * (0.4 + 0.6 * Math.min(1, wind / 7)) * fg) : off);
    const birdy = Math.min(1, P.green * 1.2 + P.trees / 15);
    const dawn = day >= 120 && day <= 200 && env.time > 3.5 && env.time < 7 ? 3 : 0;
    const bl = 49 + dawn + 10 * Math.log10(Math.max(1e-3, birdSeason(day) * birdy * fg)) - (ready('birds') ? 4 : 0) - (env.rain > 0.3 ? 8 : 0);
    // in winter there is no chorus, only the tits and sparrows of `_spice`
    T.set('amb.birds', sunUp && birdy > 0.08 && day >= 70 && day <= 290 ? bl : off);

    // water at the wall
    if (P.water < 120 && !(iced(day) && !P.neva) && !(P.neva && day >= 355) && !(P.neva && day <= 75)) {
      let w = 52 - 10 * Math.log10(Math.max(1, P.water / 3));
      if (P.neva) w += 2 + Math.min(4, wind / 3);
      T.set('amb.water', w + 10 * Math.log10(Math.max(1e-3, 0.3 + 0.7 * fg)));
    } else T.set('amb.water', off);

    // the open air: on the roofs, over the water, on an open square, and rising with height
    const openness = Math.max(P.open, clamp01((alt - 10) / 80));
    T.set('amb.air', openness > 0.3 ? 38 + 14 * clamp01((alt - 10) / 150) + 6 * openness + 0.6 * wind - (sunUp ? 0 : 3) : off);
    // the night hum of the city
    T.set('amb.night', act.cars < 0.3 ? 40 - 10 * (act.cars / 0.3) : off);
  }

  /** The acoustic space of the place (with hysteresis: a change must hold for half a second). */
  _space(env) {
    const P = this.place;
    let space = P && P.known ? P.space : 'open';
    let muffle = P && P.known ? P.muffle : 0;
    const fg = clamp01(1 - (this.altitude - 8) / 30);
    if (fg < 0.5) space = 'open';
    muffle *= fg;
    if (space !== this._spaceCandidate) {
      this._spaceCandidate = space;
      this._spaceVotes = 0;
    } else this._spaceVotes++;
    const snow = (env.snow || 0) > 0.3;
    if ((this._spaceVotes >= 2 && space !== this.space) || Math.abs(muffle - this.engine.place.muffle) > 0.05 || snow !== this.engine.place.snow) {
      if (this._spaceVotes >= 2) this.space = space;
      this.engine.setPlace({ reverb: this.space, muffle, snow });
    }
  }

  /** Rain and wind beds when the weather system is not there to request them. */
  _own(dt, env, ready) {
    const E = this.engine;
    const mine = !ready('weather');
    const want = {
      rain: mine && env.rain > 0.02 ? Math.sqrt(Math.min(1, env.rain)) : 0,
      wind: mine ? Math.min(1, (env.windSpeed || 0) / 14) * clamp01(0.4 + this.altitude / 40) : 0,
    };
    for (const key of ['rain', 'wind']) {
      let h = this.own[key];
      if (!h && want[key] > 0.01) h = this.own[key] = E.loopOn(key, null, { gain: 0 });
      if (h) {
        h.setGain(want[key]);
        if (key === 'wind') h.set('speed', env.windSpeed || 0);
      }
    }
  }

  /** Occasional sounds of the place: pigeons in yards, gulls by the water, a crow, a siren, a car passing. */
  _spice(frameDt, ear, env, ready) {
    const E = this.engine;
    if (!E.running) return;
    const P = this.place;
    if (!P || !P.known) return;
    // four times a second is often enough, and keeps the per-frame cost (and garbage) at nothing
    this._spiceDt = (this._spiceDt || 0) + frameDt;
    if (this._spiceDt < 0.25) return;
    const dt = this._spiceDt;
    this._spiceDt = 0;
    const r = this.rng;
    const day = env.dayOfYear;
    const time = env.time;
    const sunUp = env.sunAltitude > (-3 * Math.PI) / 180;
    const act = activity(time, day);
    const low = this.altitude < 25;
    const at = (dist, h) => {
      const a = r.next() * Math.PI * 2;
      return { x: ear.x + Math.sin(a) * dist, y: ear.y + h, z: ear.z - Math.cos(a) * dist };
    };

    // a place on a wall near by, `h` metres up; without a wall just somewhere near
    const wall = (h, max = 24) => {
      const a = r.next() * Math.PI * 2;
      for (let k = 0; k < 6; k++) {
        const b = a + (k * Math.PI) / 3;
        const d = wallAhead(this.acoustic, this.ctx.city.tileSize, ear.x, ear.z, b, max);
        if (d < Infinity) return { x: ear.x + Math.sin(b) * (d - 0.5), y: ear.y + h, z: ear.z - Math.cos(b) * (d - 0.5) };
      }
      return at(max * 0.5, h);
    };
    const warm = day >= 120 && day <= 265;

    // a yard: pigeons cooing on the ledges, an entry-phone and a door, a drip after rain
    // (one who comes in from the street, where the noise ends like behind a door, soon hears what lives here)
    this._clock = (this._clock || 0) + dt;
    if (P.space === 'yard') {
      if (this._clock - (this._yardAt ?? -Infinity) > 60) {
        this.timers.set('coo', 2 + 4 * r.next());
        this.timers.set('kitchen', 9 + 16 * r.next());
        if (r.next() < 0.7) this.timers.set('piano', 3 + 7 * r.next());
      }
      this._yardAt = this._clock;
    }
    if (low && (P.space === 'yard' || P.space === 'arch')) {
      if (sunUp && this._timer('coo', dt, 5, 18)) {
        const p = at(5 + 8 * r.next(), 6 + 10 * r.next());
        const n = 1 + Math.floor(r.next() * 3);
        for (let k = 0; k < n; k++) E.playAt('pigeon.coo', p, { delay: k * (1.4 + 2 * r.next()), gain: 0.8 + 0.4 * r.next() });
      }
      if (act.people > 0.15 && this._timer('door', dt, 45, 160)) E.playAt('door.entry', wall(-0.3), {});
      if ((env.wetness || 0) > 0.3) {
        if (!this._drip) this._drip = at(3 + 4 * r.next(), 0.2);
        if (this._timer('drip', dt, 1.2, 2.6)) E.playAt('drip', this._drip, { gain: 0.7 + 0.3 * r.next() });
      }
      // kitchens with open windows, somebody's piano, bottles going into the container
      if (warm && time > 8 && time < 22.5 && this._timer('kitchen', dt, 25, 110)) E.playAt('cafe.crockery', wall(4 + 9 * r.next()), { gain: 0.6 + 0.5 * r.next() });
      if (warm && time > 9 && time < 21.5 && !this._piano && this._timer('piano', dt, 70, 300)) {
        const radio = (time < 11 || time > 19 || r.next() < 0.5) && E.has('window.radio');
        this._piano = { h: E.loopOn(radio ? 'window.radio' : 'window.piano', wall(5 + 7 * r.next()), { gain: 0 }), left: 40 + 60 * r.next() };
      }
      if (((time > 6.5 && time < 9.5) || (time > 21 && time < 23.5)) && this._timer('bottles', dt, 400, 1200)) E.playAt('bottle.bank', at(18 + 15 * r.next(), 0), {});
    } else this._drip = null;
    if (this._piano) {
      const p = this._piano;
      p.left -= dt;
      p.h.setGain(p.left > 4 && low && P.space !== 'street' ? 1 : 0);
      if (p.left <= 0) {
        p.h.stop(1);
        this._piano = null;
      }
    }

    // rain running out of a drainpipe on the nearest wall
    const pour = low && P.space !== 'open' ? clamp01(((env.rain || 0) - 0.12) * 2.5) : 0;
    const q = this._pipe;
    if (q && (pour <= 0 || Math.hypot(q.p.x - ear.x, q.p.z - ear.z) > 14)) {
      q.h.stop(1.5);
      this._pipe = null;
    }
    if (pour > 0) {
      if (!this._pipe) {
        const p = wall(-1.4, 10);
        this._pipe = { p, h: E.loopOn('rain.pipe', p, { gain: 0 }) };
      }
      this._pipe.h.setGain(0.4 + 0.6 * pour);
    }

    // snow being cleared before the working day: a run of strokes from one place
    if ((env.snow || 0) > 0.25 && low && time > 5 && time < 10 && P.roadDist < 60) {
      if (!this._shovel && this._timer('shovel', dt, 20, 90)) this._shovel = { p: at(14 + 25 * r.next(), -1), n: 6 + Math.floor(10 * r.next()), t: 0 };
    }
    if (this._shovel) {
      const w = this._shovel;
      w.t -= dt;
      if (w.t <= 0) {
        E.playAt('snow.shovel', w.p, { gain: 0.7 + 0.4 * r.next() });
        w.t = 1.9 + 1.3 * r.next();
        if (--w.n <= 0) this._shovel = null;
      }
    }

    // a suitcase on wheels going by: hotels are everywhere in the centre
    if (low && P.space !== 'yard' && P.roadDist < 30 && time > 6 && time < 24 && this._timer('suitcase', dt, 110 / Math.max(0.2, act.people), 330 / Math.max(0.2, act.people))) {
      E.playAt('suitcase.pass', at(5 + 6 * r.next(), -1.3), { gain: 0.7 + 0.3 * r.next() });
    }
    // a motorcycle in the warm evenings and nights
    if (warm && (time > 18 || time < 3) && P.roadPoint && P.roadDist < 200 && (env.rain || 0) < 0.1 && this._timer('moto', dt, 200, 700)) {
      E.playAt('moto.passby', { x: P.roadPoint.x, y: 0.6, z: P.roadPoint.z }, { gain: 0.6 + 0.4 * r.next() });
    }

    // by the water: a quarrel of gulls now and then
    const { sounds, birds } = theCity();
    const gulls = !birds.gulls.days || within(birds.gulls.days, day) ? birds.gulls.share : 0;
    if (gulls > 0 && P.water < 100 && sunUp && this._timer('flock', dt, 60 / gulls, 170 / gulls)) {
      const w = P.waterPoint || ear;
      E.playAt('gull.flock', { x: w.x + 60 * (r.next() - 0.5), y: ear.y + 8, z: w.z + 60 * (r.next() - 0.5) }, { gain: 0.7 + 0.4 * r.next() });
    }
    // by the water: gulls (and in June from 03:00 to 05:00 one call every 5-10 s from the roofs everywhere)
    const june = birds.gulls.roofs && day >= 152 && day <= 181 && time >= 3 && time < 5;
    if (june && this._timer('gullchorus', dt, 5, 10)) E.playAt('gull.call', at(30 + 60 * r.next(), 18 + 10 * r.next()), {});
    else if (gulls > 0 && P.water < 100 && sunUp && this._timer('gull', dt, (ready('birds') ? 14 : 10) / gulls, (ready('birds') ? 40 : 30) / gulls)) {
      const w = P.waterPoint || ear;
      const a = r.next() * Math.PI * 2;
      const d = 8 + 50 * r.next();
      E.playAt(r.next() < 0.7 ? 'gull.call' : 'gull.cry', { x: w.x + Math.sin(a) * d, y: ear.y + 8 + 12 * r.next(), z: w.z - Math.cos(a) * d }, {});
    }
    // they nest on the roofs of the centre and cry over the whole city from April to August
    else if (birds.gulls.roofs && day >= 95 && day <= 235 && sunUp && this._timer('gullroof', dt, 30, 100)) {
      E.playAt('gull.call', at(35 + 50 * r.next(), 20 + 10 * r.next()), { gain: 0.8 });
    }
    // a white night at the river: somebody plays a guitar by the wall, and motorcycles race along the embankment
    const white = within(sounds.guitar, day) && (time > 22.8 || time < 3.2) && P.neva && P.water < 90 && low && (env.rain || 0) < 0.1;
    if (white && !this._guitar && this._timer('guitar', dt, 6, 40) && E.has('busker.guitar')) {
      const w = P.waterPoint || ear;
      const p = at(24 + 12 * r.next(), -0.8);
      // on the bank, not over the water
      if (Math.hypot(p.x - w.x, p.z - w.z) < 12) {
        p.x += (ear.x - w.x) * 0.5;
        p.z += (ear.z - w.z) * 0.5;
      }
      this._guitar = { p, h: E.loopOn('busker.guitar', p, { gain: 0 }), left: 70 + 90 * r.next() };
    }
    if (this._guitar) {
      const g = this._guitar;
      g.left -= dt;
      const d = Math.hypot(g.p.x - ear.x, g.p.z - ear.z);
      g.h.setGain(white && g.left > 4 ? 0.8 : 0);
      if (g.left <= 0 || d > 120) {
        g.h.stop(2);
        this._guitar = null;
      }
    }
    if (white && P.roadPoint && this._timer('racer', dt, 45, 150)) E.playAt('moto.passby', { x: P.roadPoint.x, y: 0.6, z: P.roadPoint.z }, { gain: 0.8 + 0.3 * r.next() });
    // winter: the crows own the roofs, most of all when they fly to their roosts and back
    if (low && (day > 300 || day < 85) && env.sunAltitude > (-11 * Math.PI) / 180) {
      const dusk = Math.abs(env.sunAltitude) < (11 * Math.PI) / 180 && (time < 11 || time > 14);
      if (this._timer('wintercrow', dt, dusk ? 9 : 35, dusk ? 35 : 120)) {
        const p = at(20 + 45 * r.next(), 14 + 10 * r.next());
        const n = 1 + Math.floor(r.next() * (dusk ? 4 : 2));
        for (let i = 0; i < n; i++) E.playAt(r.next() < 0.25 ? 'jackdaw' : 'crow.caw', { x: p.x + 14 * r.next(), y: p.y, z: p.z + 14 * r.next() }, { delay: i * (0.7 + 1.5 * r.next()), gain: 0.6 + 0.4 * r.next() });
      }
    }
    // gardens: a crow
    if (low && sunUp && (P.green > 0.3 || P.trees > 6) && this._timer('crow', dt, ready('birds') ? 90 : 35, ready('birds') ? 200 : 110)) {
      E.playAt('crow.caw', at(25 + 40 * r.next(), 10 + 10 * r.next()), {});
    }
    // sparrows in a bush, and tits, also in winter
    if (low && sunUp && (P.green > 0.15 || P.trees > 3) && this._timer('sparrow', dt, ready('birds') ? 25 : 10, ready('birds') ? 80 : 35)) {
      E.playAt(r.next() < 0.7 ? 'sparrows' : 'tits', at(6 + 14 * r.next(), 1 + 3 * r.next()), { gain: 0.6 + 0.4 * r.next() });
    }
    // swifts screaming round the yards and along the streets, dawn and evening
    if (low && within(birds.swifts, day) && ((time > 4 && time < 8) || (time > 18 && time < 22)) && P.space !== 'open' && this._timer('swift', dt, 25, 80)) {
      E.playAt('swifts', at(15 + 20 * r.next(), 12 + 10 * r.next()), {});
    }
    // a siren somewhere within earshot every 15-25 min by day
    if (time > 6 && time < 23.5 && this._timer('siren', dt, 900, 1500)) E.playAt('siren', at(300 + 400 * r.next(), 2), {});
    // boat horns on the Neva in the navigation season, 00:45-01:30 (bridge openings)
    if (P.neva && P.water < 300 && within(sounds.horns, day) && time > 0.75 && time < 1.5 && this._timer('horn', dt, 60, 180)) {
      const w = P.waterPoint || ear;
      E.playAt('boat.horn', { x: w.x + 200 * (r.next() - 0.5), y: 2, z: w.z + 200 * (r.next() - 0.5) }, {});
    }
    // cars passing in the street when no traffic system drives them
    if (low && !ready('traffic') && P.roadPoint && P.roadDist < 25 && P.roadLevel >= 55 && P.space !== 'yard') {
      const perMin = act.cars * (P.roadLevel >= 70 ? 18 : P.roadLevel >= 63 ? 7 : 2);
      if (perMin > 0.05 && this._timer('car', dt, 30 / perMin, 90 / perMin)) E.playAt((env.wetness || 0) > 0.45 && E.has('car.passby.wet') ? 'car.passby.wet' : 'car.passby', { x: P.roadPoint.x, y: 0.5, z: P.roadPoint.z }, { gain: 0.8 + 0.3 * r.next() });
    }
    // a tram bell near the rails when no transit system rings its own
    if (low && !ready('transit') && P.tram < 40 && act.cars > 0.2 && this._timer('tram', dt, 90, 240)) E.playAt('tram.bell', at(15 + 25 * r.next(), 2), {});
  }

  dispose() {
    for (const off of this._offs) off();
    for (const h of this.beds.values()) h.stop(0.1);
    for (const h of Object.values(this.own)) if (h) h.stop(0.1);
    for (const o of [this._piano, this._pipe, this._guitar]) if (o) o.h.stop(0.1);
    this.spots.dispose();
    this.beds.clear();
  }
}
