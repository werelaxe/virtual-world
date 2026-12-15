/**
 * Water traffic simulation (life.md 8.2-8.4, 10.4), DOM-free and three-free: boats on the routes of
 * routes.js keep their lane (to the right), slow down in the canals, at bends and under bridges, move across
 * to where a bridge is high enough (and take turns under narrow ones), follow and give way to each other,
 * moor at the landings, and appear and vanish out of the player's sight by distance. The night flotilla at
 * Palace Bridge and the hydrofoils leaving the Palace pier are special boats of the same pool.
 *
 * ```js
 * const sim = new BoatSim({ net, routes, stops, rng: 1, water });
 * sim.update(dt, { hours, doy, weather, wind, px, pz, fx, fz, radius, density, warm });
 * for (const b of sim.boats) draw(b.x, b.y, b.z, b.yaw, b.pitch, b.roll);
 * ```
 * Boats are plain objects (`Boat`); the renderer keeps its instance id in `boat.inst`.
 */
import { passInterval } from './network.js';
import { TYPES, WATER, waterClass, vesselClass, CANAL_LIVERIES, BOAT_NAMES } from './types.js';
import { Rng, hashFloat } from '../../core/rng.js';
import { boatsPerKm, flotillaFactor, occupancy, inSeason, meteorPhase } from './schedule.js';

/** Boat modes. */
export const MODE = Object.freeze({ RUN: 0, MOORED: 1, STATION: 2, METEOR: 3, PIER: 4 });

/** Types allowed at night on the Neva (small craft are banned 23:00-05:00, life.md 8.4). */
const NIGHT_TYPES = new Set(['neva', 'banquet']);
/** Waters taken one direction at a time (life.md 8.3: the Winter Canal; boats wait at either mouth). */
export const ONE_WAY = new Set(['Зимняя канавка']);
/** where a boat waits for a one-way stretch to clear: bow this far before its mouth, m */
const ONE_WAY_HOLD = 38;
/** Who gives way to whom at a crossing: small craft, canal boats, river ships (by length). */
const rank = (len) => (len >= 25 ? 2 : len >= 15 ? 1 : 0);
/** Types that call at the landings. */
const STOPPING = { fontanka: 0.45, moika: 0.45, neva: 0.35, banquet: 0.15, taxi: 0.3 };

const _o = { x: 0, z: 0, hx: 0, hz: 0, i: 0 };
const _o2 = { x: 0, z: 0, hx: 0, hz: 0, i: 0 };

/**
 * @typedef {Object} Boat
 * @property {number} id @property {import('./types.js').VesselType} t
 * @property {import('./routes.js').RouteEntry|null} r route (null for station boats)
 * @property {number} s metres along the route @property {number} d lateral offset from the lane (+ right)
 * @property {number} v speed m/s @property {number} mode MODE
 * @property {number} x @property {number} y @property {number} z world position of the waterline origin
 * @property {number} hx @property {number} hz unit heading @property {number} yaw radians (0 = north)
 * @property {number} pitch @property {number} roll @property {number} lift hydrofoil lift, m
 * @property {Object} look see batch.js BoatLook
 * @property {number} inst renderer instance id (-1 none) @property {number} lod
 * @property {number} wait seconds left at a landing @property {Object|null} stop next landing call
 * @property {boolean} ridden the player is aboard
 */

export class BoatSim {
  /**
   * @param {Object} o
   * @param {import('./routes.js').RouteEntry[]} o.routes
   * @param {Object<string, Object[]>} [o.stops] landing calls per route id: `{ s, delta, landing }` sorted by s
   * @param {number} [o.seed]
   * @param {{heightAt?: Function, addWake?: Function}} [o.water]
   * @param {Array<{x: number, z: number, hx: number, hz: number}>} [o.stations] flotilla stations
   * @param {import('./routes.js').RouteEntry|null} [o.meteor] the hydrofoils' way out (open route)
   * @param {number} [o.meteorFoilAt] metres along it where the hydrofoil may rise onto its foils
   */
  constructor(o) {
    this.routes = o.routes;
    this.stops = o.stops || {};
    this.water = o.water || {};
    this.stations = o.stations || [];
    this.meteorRoute = o.meteor || null;
    this.meteorFoilAt = o.meteorFoilAt ?? 600;
    /** fixed things on the water: `{ x, z, hx, hz, length, beam, landing? }` (pontoons, moored ships) */
    this.obstacles = o.obstacles || [];
    this.rng = new Rng(o.seed ?? 1);
    /** @type {Boat[]} */
    this.boats = [];
    this._id = 1;
    /** bridge id -> boat id holding a narrow passage */
    this.reserved = new Map();
    /** bridge -> { id, seen }: the boat that has waited for it longest goes next */
    this.resQueue = new Map();
    /** landing key -> boat id moored or approaching */
    this.landingBusy = new Map();
    /** landing keys where the player waits: boats call there */
    this.service = new Set();
    this.time = 0;
    this.stats = { spawned: 0, despawned: 0, overlaps: 0, underLow: 0, stalls: 0 };
    this._prepareDensity();
    this._prepareOneWay();
    /** flotilla station -> boat */
    this._station = new Array(this.stations.length).fill(null);
    this._meteorCycle = -1;
    /** called with (boat) when a boat is added or removed: the renderer hooks these */
    this.onAdd = null;
    this.onRemove = null;
  }

  /** One-way stretches of each route: `{ name, s0, s1, dir }` (dir: +1 / -1 along the water's own axis). */
  _prepareOneWay() {
    /** name -> { ax, az, dir, boats: Set<boat id> } */
    this.oneWay = new Map();
    for (const e of this.routes) {
      const R = e.route;
      e._oneWay = [];
      let start = -1;
      for (let k = 0; k <= R.n; k++) {
        const ed = k < R.n ? R.net.edges[R.edge[k]] : null;
        // (the connector out to the middle of the river is open water: the boats wait on it)
        const on = ed !== null && ONE_WAY.has(ed.name) && !ed.connector;
        if (on && start < 0) start = k;
        if (!on && start >= 0) {
          const name = R.net.edges[R.edge[start]].name;
          const a = start, b = k - 1;
          let st = this.oneWay.get(name);
          if (!st) {
            st = { ax: R.x[b] - R.x[a], az: R.z[b] - R.z[a], dir: 0, boats: new Set(), waitDir: 0, waitT: 0 };
            this.oneWay.set(name, st);
          }
          const dir = (R.x[b] - R.x[a]) * st.ax + (R.z[b] - R.z[a]) * st.az >= 0 ? 1 : -1;
          e._oneWay.push({ name, s0: a * R.step, s1: b * R.step, dir, st });
          start = -1;
        }
      }
    }
  }

  /** Speed limit at the mouth of a one-way stretch; registers the boat inside it. */
  _oneWayLimit(b, vt, dt) {
    b.owAhead = Infinity;
    const segs = b.r._oneWay;
    if (!segs || !segs.length) return vt;
    const R = b.r.route;
    const L = b.t.length;
    for (const g of segs) {
      const st = g.st;
      const len = R.wrap(g.s1 - g.s0);
      const into = R.wrap(b.s - g.s0 + L * 0.5);
      const inside = into <= len + L;
      if (inside) {
        st.boats.add(b.id);
        st.dir = g.dir;
        continue;
      }
      const ahead = R.wrap(g.s0 - b.s) - L * 0.5;
      b.owAhead = Math.min(b.owAhead, ahead);
      if (ahead > ONE_WAY_HOLD + 30 + L) {
        st.boats.delete(b.id);
        continue;
      }
      // anyone inside (or already let in) coming the other way?
      let against = false;
      for (const id of st.boats) {
        const o = this._byId(id);
        if (!o) st.boats.delete(id);
        else if (id !== b.id && st.dir !== g.dir) against = true;
      }
      if (!st.boats.size) st.dir = 0;
      // a convoy one way does not starve the far end: after a long wait there, no one else goes in
      const starved = !against && st.boats.size > 0 && !st.boats.has(b.id) && st.waitDir === -g.dir && st.waitT > 50;
      if (against || starved) {
        st.boats.delete(b.id);
        if (against) {
          if (st.waitDir !== g.dir) st.waitT = 0;
          st.waitDir = g.dir;
          st.waitT += dt;
        }
        // wait well back from the mouth: the boat coming out swings wide when it turns
        vt = Math.min(vt, Math.max(0, (ahead - ONE_WAY_HOLD) * 0.2));
        b.why = 'oneway';
        if (ahead < ONE_WAY_HOLD + 15 && !b.hornedAt) (b.horn = 1), (b.hornedAt = 1);
      } else {
        b.hornedAt = 0;
        // close to the mouth with the way free: claim the stretch, so the one at the far end waits
        if (ahead < ONE_WAY_HOLD + 8) {
          st.boats.add(b.id);
          st.dir = g.dir;
          if (st.waitDir === g.dir) (st.waitDir = 0), (st.waitT = 0);
        }
      }
    }
    return vt;
  }

  /** Share of each route of the boats of every waterway it uses, per route sample. */
  _prepareDensity() {
    const weight = new Map(); // waterway name -> sum of weights
    for (const e of this.routes) {
      const seen = new Set();
      const R = e.route;
      for (let i = 0; i < R.n; i += 10) {
        const nm = R.net.edges[R.edge[i]].name;
        if (seen.has(nm)) continue;
        seen.add(nm);
        weight.set(nm, (weight.get(nm) || 0) + e.weight);
      }
    }
    for (const e of this.routes) {
      const R = e.route;
      const share = new Float32Array(R.n);
      const names = new Array(R.n);
      const river = new Uint8Array(R.n);
      for (let i = 0; i < R.n; i++) {
        const E = R.net.edges[R.edge[i]];
        names[i] = E.name;
        share[i] = e.weight / (weight.get(E.name) || e.weight);
        river[i] = R.half[i] * 2 >= 90 ? 1 : 0;
      }
      e._share = share;
      e._names = names;
      e._river = river;
    }
  }

  /**
   * Advance the traffic.
   * @param {number} dt seconds
   * @param {Object} w
   * @param {number} w.hours @param {number} w.doy @param {number} [w.weather] factor @param {number} [w.wind]
   * @param {number} w.px @param {number} w.pz player @param {number} [w.fx] @param {number} [w.fz] view direction
   * @param {number} w.radius simulation radius (draw distance) @param {number} [w.density] setting factor
   * @param {boolean} [w.warm] fill at once anywhere (after a teleport / at start)
   * @param {number} [w.openBridges] 0..1 how far Palace Bridge is open (flotilla holds while it opens)
   */
  update(dt, w) {
    this.time += dt;
    const density = w.density ?? 1;
    // who comes and goes is decided twice a second (at once after a jump)
    this._popT = (this._popT ?? 0) - dt;
    if (w.warm || this._popT <= 0) {
      this._popT = 0.5;
      this._populate(w, density);
    }
    this._flotilla(w, density);
    this._meteor(w);
    for (const b of this.boats) this._step(b, dt, w);
    this._pose(dt);
    // despawn
    for (let k = this.boats.length - 1; k >= 0; k--) {
      const b = this.boats[k];
      if (b.dead) this._remove(k);
    }
    this.warmDone = true;
  }

  /* ---------------------------------------------------------------------------------------------------- */

  /** Wanted boats per route near the player, and spawning / despawning to match. */
  _populate(w, density) {
    const R2 = w.radius * w.radius;
    const night = w.hours >= 23 || w.hours < 5;
    const fx = w.fx ?? 0, fz = w.fz ?? -1;
    for (const e of this.routes) {
      if (!e.types.length) continue;
      const R = e.route;
      // expected count on the part of the route within the radius
      let want = 0;
      const when = this._when || (this._when = { hours: 0, doy: 0, weather: 1, wind: 0 });
      when.hours = w.hours;
      when.doy = w.doy;
      when.weather = w.weather ?? 1;
      when.wind = w.wind ?? 0;
      const step = R.step * 8;
      const cands = this._cands || (this._cands = []);
      cands.length = 0;
      let cw = 0;
      for (let i = 0; i < R.n; i += 8) {
        const dx = R.x[i] - w.px, dz = R.z[i] - w.pz;
        const d2 = dx * dx + dz * dz;
        if (d2 > R2) continue;
        if (night && !e.night) continue;
        const k = boatsPerKm(e._names[i], !!e._river[i], when) * e._share[i] * density;
        if (k <= 0) continue;
        want += (k * step) / 1000;
        // spawn candidates: out of sight (far or behind) unless warm
        const d = Math.sqrt(d2);
        const behind = (dx * fx + dz * fz) / (d || 1) < -0.25;
        if (w.warm || (d > w.radius * 0.55 && d < w.radius * 0.95) || (behind && d > 120)) {
          cw += k;
          cands.push(i, cw);
        }
      }
      let have = 0;
      for (const b of this.boats) if (b.r === e && b.mode !== MODE.STATION) have++;
      // hysteresis: spawn below want - 0.5, despawn above want + 1.5
      const target = Math.round(want);
      let guard = 0;
      while (have < target && cands.length && guard++ < 40) {
        const u = this.rng.next() * cw;
        let j = 0;
        while (j < cands.length - 2 && cands[j + 1] < u) j += 2;
        const i = cands[j];
        const b = this._spawn(e, i * R.step + this.rng.range(0, step), night, w);
        if (!b) break;
        have++;
      }
      if (have > target + 1) {
        // drop the farthest boat that is out of sight
        let far = null, fd = 0;
        for (const b of this.boats) {
          if (b.r !== e || b.ridden || b.mode === MODE.MOORED) continue;
          const dx = b.x - w.px, dz = b.z - w.pz;
          const d = Math.hypot(dx, dz);
          const behind = (dx * fx + dz * fz) / (d || 1) < -0.25;
          if ((d > w.radius * 0.6 || (behind && d > 150)) && d > fd) (far = b), (fd = d);
        }
        if (far) far.dead = true;
      }
    }
    // anything beyond the radius goes (the ridden boat never)
    const out2 = (w.radius * 1.15) ** 2;
    for (const b of this.boats) {
      if (b.ridden || b.mode === MODE.STATION || b.mode === MODE.PIER) continue;
      const dx = b.x - w.px, dz = b.z - w.pz;
      if (dx * dx + dz * dz > out2) b.dead = true;
      // the canals empty after 23:00; small craft leave the Neva at night
      // out of the navigation season (life.md 8.6) everything leaves
      const season = inSeason(b.t.canal ? 'canal' : 'river', w.doy);
      if (!season && !b.ridden && (w.warm || dx * dx + dz * dz > 250 * 250)) b.dead = true;
      if (night && (b.mode === MODE.RUN || b.mode === MODE.MOORED) && !NIGHT_TYPES.has(b.t.id) && (dx * dx + dz * dz > 250 * 250 || w.warm)) b.dead = true;
    }
  }

  /** Pick a type for a route. */
  _pickType(e, night) {
    let tot = 0;
    for (let k = 0; k < e.types.length; k++) if (!night || NIGHT_TYPES.has(e.types[k])) tot += e.weights[k];
    if (tot <= 0) return null;
    let u = this.rng.next() * tot;
    for (let k = 0; k < e.types.length; k++) {
      if (night && !NIGHT_TYPES.has(e.types[k])) continue;
      u -= e.weights[k];
      if (u <= 0) return TYPES[e.types[k]];
    }
    return TYPES[e.types[e.types.length - 1]];
  }

  /** A new boat on a route at s, if there is room. */
  _spawn(e, s, night, w) {
    const t = this._pickType(e, night);
    if (!t) return null;
    const R = e.route;
    s = R.wrap(s);
    R.sample(s, 0, _o);
    // room: no boat within its length either way, not under a bridge
    for (const b of this.boats) {
      const dx = b.x - _o.x, dz = b.z - _o.z;
      if (dx * dx + dz * dz < (t.length + b.t.length + 10) ** 2) return null;
    }
    for (const c of R.crossings) if (Math.abs(R.wrap(c.s - s + R.length / 2) - R.length / 2) < c.reach + t.length) return null;
    const b = this._make(t, e, s, 0);
    b.v = this._cruise(b, _o.i) * this.rng.range(0.7, 1);
    b.x = _o.x;
    b.z = _o.z;
    b.hx = _o.hx;
    b.hz = _o.hz;
    this._nextStop(b, w);
    return b;
  }

  _make(t, e, s, mode) {
    const id = this._id++;
    const rng = new Rng(id * 7919 + 13);
    const look = { hull: 0xf2f1ec, band: 0x1d3f8a, name: rng.int(0, Math.min(32, BOAT_NAMES.length) - 1), seed: rng.int(0, 1023), bits: 1, occupancy: 0.6, hiddenSeat: 0 };
    if (t.canal || t.id === 'pontoon' || t.id === 'stage') {
      const lv = rng.weighted(CANAL_LIVERIES.map((l) => l.w));
      const L = CANAL_LIVERIES[lv];
      look.hull = L.hull;
      look.band = rng.pick(L.band);
    }
    if (t.id === 'rib') look.band = rng.pick([0x5a5e64, 0x3a3e44, 0xe86a1a, 0x22262a]);
    if (t.id === 'taxi') (look.hull = 0xf4f2ea), (look.band = 0xf2c21b);
    if (t.id === 'runabout') (look.hull = 0x7a3f1e), (look.band = 0xd8d0c0);
    if (t.id === 'neva') (look.hull = 0xf4f4f0), (look.band = rng.pick([0x1d3f8a, 0x1f5fa8, 0x1d6a4a]));
    if (t.id === 'banquet') (look.hull = rng.pick([0xf4f4f0, 0x1c2b4a, 0xf4f4f0])), (look.band = rng.pick([0xc9a54a, 0x1d3f8a, 0xb3262a]));
    if (t.id === 'meteor') (look.hull = 0xf0f0ec), (look.band = rng.pick([0x1f5fa8, 0x1d3f8a, 0xb3262a])), (look.name = 24 + rng.int(0, 1));
    if (t.id === 'tug') (look.hull = 0x161616), (look.band = 0xf0f0ec);
    if (t.id === 'cargo') (look.hull = rng.pick([0x5a1d1a, 0x161616, 0x1c2b4a])), (look.band = 0xf0f0ec);
    const b = {
      id,
      t,
      r: e,
      s,
      d: 0,
      dt: 0,
      v: 0,
      vt: 0,
      mode,
      x: 0,
      y: 0,
      z: 0,
      hx: 0,
      hz: -1,
      yaw: 0,
      pitch: 0,
      roll: 0,
      lift: 0,
      yawRate: 0,
      _yaw: NaN,
      look,
      inst: -1,
      lod: -1,
      wait: 0,
      stop: null,
      ridden: false,
      dead: false,
      wakeAt: 0,
      horn: 0,
      rng,
      heldBy: 0,
      stall: 0,
      flo: -Infinity,
      fhi: Infinity,
      plo: -Infinity,
      phi: Infinity,
      sp: 0,
    };
    this.boats.push(b);
    this.stats.spawned++;
    if (this.onAdd) this.onAdd(b);
    return b;
  }

  _remove(k) {
    const b = this.boats[k];
    if (this.onRemove) this.onRemove(b);
    for (const [id, bid] of this.reserved) if (bid === b.id) this.reserved.delete(id);
    for (const [key, bid] of this.landingBusy) if (bid === b.id) this.landingBusy.delete(key);
    for (let i = 0; i < this._station.length; i++) if (this._station[i] === b) this._station[i] = null;
    for (const st of this.oneWay.values()) st.boats.delete(b.id);
    this.boats[k] = this.boats[this.boats.length - 1];
    this.boats.pop();
    this.stats.despawned++;
  }

  /** Cruise speed of a boat at route sample i. */
  _cruise(b, i) {
    const R = b.r.route;
    const cls = waterClass(R.half[i] * 2);
    let v = b.t.speed[cls] || b.t.speed[WATER.RIVER] || 2;
    // canal boats keep the slow speeds even on the Neva when they only cross it
    if (b.t.canal && cls === WATER.RIVER) v = Math.min(v, b.t.id === 'fontanka' || b.t.id === 'moika' ? 3.8 : v);
    return v * (0.92 + 0.16 * hashFloat(b.id, 3));
  }

  /** Choose the next landing call of a boat. */
  _nextStop(b, w) {
    b.stop = null;
    const list = this.stops[b.r.id];
    if (!list || !list.length) return;
    const p = STOPPING[b.t.id] || 0;
    if (p <= 0) return;
    const R = b.r.route;
    for (let k = 0; k < list.length; k++) {
      const c = list[k];
      const ahead = R.wrap(c.s - b.s);
      if (ahead < 40 + b.t.length) continue;
      if (c.small && b.t.length > 22) continue;
      const svc = this.service.has(c.landing.key);
      if (svc || hashFloat(b.id, c.landing.key.length, k, Math.floor(this.time / 600)) < p) {
        b.stop = c;
        b.stopAhead = ahead;
        return;
      }
    }
    void w;
  }

  /* --------------------------------------------------------------------------------------- movement */

  _step(b, dt, w) {
    if (b.mode === MODE.STATION) return this._stepStation(b, dt, w);
    if (b.mode === MODE.PIER) return;
    const R = b.r.route;
    const L = b.t.length;
    R.sample(b.s, b.d, _o);
    const i = _o.i;
    b.why = '';
    b.queued = false;
    let vt = this._cruise(b, i);
    // bends: lateral acceleration limit over the way ahead
    const look = Math.max(20, b.v * 8) + L * 0.5;
    let cmax = 0;
    for (let a = 0; a < look; a += R.step * 3) {
      const k = (i + Math.round(a / R.step)) % R.n;
      cmax = Math.max(cmax, Math.abs(R.curv[k]));
    }
    if (cmax > 1e-4) vt = Math.min(vt, Math.sqrt((b.t.canal ? 0.35 : 0.2) / cmax));
    // bridges ahead: slow down under canal bridges, move across into the high part, take turns
    let dTarget = 0;
    let ilo = -Infinity, ihi = Infinity, inZone = false, nearBridge = false;
    let alo = -Infinity, ahi = Infinity;
    const vc = vesselClass(b.t);
    for (const c of R.crossings) {
      const ahead = R.wrap(c.s - b.s + R.length / 2) - R.length / 2;
      if (ahead < -(c.reach + L * 0.6) || ahead > 90) continue;
      const iv = passInterval(c, vc);
      if (!iv) {
        // should not happen (the route was checked): stop before it
        vt = Math.min(vt, Math.max(0, (ahead - c.reach - L * 0.6) * 0.3));
        continue;
      }
      const want = Math.max(iv[0], Math.min(iv[1], 0));
      if (Math.abs(want) > Math.abs(dTarget)) dTarget = want;
      nearBridge = true;
      alo = Math.max(alo, iv[0]);
      ahi = Math.min(ahi, iv[1]);
      if (Math.abs(ahead) < c.reach + L * 0.6 + 4) {
        inZone = true;
        ilo = Math.max(ilo, iv[0]);
        ihi = Math.min(ihi, iv[1]);
      }
      const narrow = R.half[i] * 2 < 40;
      if (narrow) vt = Math.min(vt, 1.4 + Math.max(0, ahead - c.reach) * 0.04);
      // a passage that needs the middle of the water is taken one boat at a time
      if (Math.abs(want) > 0.8) {
        const holder = this.reserved.get(c.bridge);
        const hb = holder && holder !== b.id ? this._byId(holder) : null;
        const q = this.resQueue.get(c.bridge);
        const queued = q && q.id !== b.id && this.time - q.seen < 1 && holder !== b.id;
        if ((hb && hb.stall < 8) || (queued && ahead > 0)) {
          if (ahead > 0) {
            vt = Math.min(vt, Math.max(0, (ahead - c.reach - L * 0.6 - 22) * 0.25));
            b.why = 'res:' + (hb ? holder : q.id);
            // the first to wait goes next, so a file of boats one way does not shut out the other way
            if (!q || this.time - q.seen >= 1 || q.id === b.id) this.resQueue.set(c.bridge, { id: b.id, seen: this.time });
          }
        } else if (ahead < 40 + L) {
          this.reserved.set(c.bridge, b.id);
          b.heldBy = c.bridge;
          if (q && q.id === b.id) this.resQueue.delete(c.bridge);
        }
      }
      if (ahead < -(c.reach + L * 0.55) && this.reserved.get(c.bridge) === b.id) this.reserved.delete(c.bridge);
    }
    // landing call
    if (b.stop) {
      const c = b.stop;
      const ahead = R.wrap(c.s - b.s);
      const busy = this.landingBusy.get(c.landing.key);
      if (busy && busy !== b.id && this._alive(busy)) {
        if (ahead < 120) this._nextStop(b, w), (b.stop = null);
      } else if (ahead < 160 && ahead < R.length - 50) {
        this.landingBusy.set(c.landing.key, b.id);
        const vStop = Math.sqrt(2 * 0.12 * Math.max(0, ahead - 0.5));
        vt = Math.min(vt, vStop + 0.05);
        if (ahead < 60) dTarget = (c.edge - b.t.beam * 0.5 - 0.2) * Math.min(1, (60 - ahead) / 45);
        if (ahead < 1.2 && b.v < 0.35) {
          b.mode = MODE.MOORED;
          // a boat lying at a pontoon keeps no passage under a bridge for itself
          for (const [k, v] of this.reserved) if (v === b.id) this.reserved.delete(k);
          b.wait = b.rng.range(45, 120);
          b.d = c.edge - b.t.beam * 0.5 - 0.2;
          b.s = c.s;
          b.v = 0;
        }
      }
    }
    if (b.mode === MODE.MOORED) {
      vt = 0;
      dTarget = b.stop ? b.stop.edge - b.t.beam * 0.5 - 0.2 : b.d;
      if (b.hold) b.wait = Math.max(b.wait, 2);
      else b.wait -= dt;
      if (b.wait <= 0) {
        b.mode = MODE.RUN;
        const key = b.stop && b.stop.landing.key;
        if (key && this.landingBusy.get(key) === b.id) this.landingBusy.delete(key);
        b.lastStop = b.stop;
        b.s = R.wrap(b.s + 0.5);
        this._nextStop(b, w);
        b.horn = 1;
      }
    }
    // the band of water over the way just ahead, the narrowest of it (_traffic passes inside it)
    {
      const fb = this._fb || (this._fb = [0, 0]);
      R.bounds(i, fb);
      let flo = fb[0], fhi = fb[1];
      // near: where the boat must already be; far: the water it may pass something in
      const na = Math.ceil((L * 0.6 + b.v * 6 + 8) / R.step);
      const nf = Math.ceil((Math.max(35, b.v * 14) + L * 1.5 + 30) / R.step);
      for (let a = 1; a <= nf; a++) {
        const k = R.closed ? (i + a) % R.n : Math.min(R.n - 1, i + a);
        R.bounds(k, fb);
        if (fb[0] > flo) flo = fb[0];
        if (fb[1] < fhi) fhi = fb[1];
        if (a === na) (b.flo = flo), (b.fhi = fhi);
      }
      if (na > nf) (b.flo = flo), (b.fhi = fhi);
      b.plo = flo;
      b.phi = fhi;
    }
    // other boats: follow the one ahead, give way to the one coming
    if (b.mode === MODE.RUN) {
      vt = this._oneWayLimit(b, vt, dt);
      vt = this._traffic(b, vt, dTarget);
    }
    // speed
    const acc = b.t.accel * (vt > b.v ? 1 : 1.6);
    b.v += Math.max(-acc * dt, Math.min(acc * dt, vt - b.v));
    if (b.v < 0) b.v = 0;
    b.vt = vt;
    if (b.mode === MODE.RUN) {
      b.stall = b.v < 0.05 ? b.stall + dt : 0;
      // (waiting for a one-way canal is no jam: a file of boats there takes minutes)
      if (b.stall > (b.why === 'oneway' || (b.queued && b.why.startsWith('follow')) ? 240 : 40)) {
        // a jam that does not clear: the boat leaves (out of sight only)
        this.stats.stalls++;
        b.stall = 0;
        if (!b.ridden) b.wantGone = true;
      }
    }
    // lateral
    if (b.mode === MODE.RUN) {
      b.dt = b.pass < Infinity ? Math.min(dTarget, b.pass) : dTarget + (b.dodge || 0);
      if (b.passLo > b.dt) b.dt = b.passLo;
      // never move across into a boat alongside
      const sl = b.sideLo ?? -Infinity, sh = b.sideHi ?? Infinity;
      if (sl <= sh) b.dt = Math.max(sl, Math.min(sh, b.dt));
      else b.dt = (sl + sh) * 0.5;
      // before a bridge the way across leads into the part of the span that is high enough
      if (nearBridge && alo <= ahi) b.dt = Math.max(alo, Math.min(ahi, b.dt));
    } else b.dt = dTarget;
    const bounds = R.bounds(i, (this._bb || (this._bb = [0, 0])));
    const m = b.t.beam * 0.5 + 0.5;
    // the water narrows ahead (a canal mouth off a river): steer into the narrower band in good time
    if (b.mode === MODE.RUN && b.flo + m <= b.fhi - m) b.dt = Math.max(b.flo + m, Math.min(b.fhi - m, b.dt));
    const lat = Math.min(1.2, 0.25 + b.v * 0.35) * dt;
    b.d += Math.max(-lat, Math.min(lat, b.dt - b.d));
    b.d = Math.max(bounds[0] + m, Math.min(bounds[1] - m, b.d));
    // under a bridge the boat is always where the span is high enough for it (life.md 8.4)
    if (inZone && ilo <= ihi) b.d = Math.max(ilo, Math.min(ihi, b.d));
    // advance
    const ds = b.v * dt;
    b.s = R.wrap(b.s + ds);
    if (!R.closed && b.s + ds >= R.length - 1) b.dead = true;
    R.sample(b.s, b.d, _o);
    b.x = _o.x;
    b.z = _o.z;
    b.hx = _o.hx;
    b.hz = _o.hz;
    b.sp += ds;
    // the boat's own heading lags a little behind the lane direction
    if (b.wantGone) {
      const dx = b.x - w.px, dz = b.z - w.pz;
      const dd = Math.hypot(dx, dz);
      if (dd > 200 && (dx * (w.fx ?? 0) + dz * (w.fz ?? -1)) / dd < 0) b.dead = true;
    }
  }

  _byId(id) {
    for (const o of this.boats) if (o.id === id && !o.dead) return o;
    return null;
  }

  _alive(id) {
    for (const o of this.boats) if (o.id === id && !o.dead) return true;
    return false;
  }

  /**
   * Speed limit from the boats around: follow the one ahead in the lane, keep right of the one coming, and
   * let the bigger one through where there is no room to pass (life.md 8.4).
   */
  _traffic(b, vt, dTarget) {
    const L = b.t.length;
    const look = Math.max(35, b.v * 14) + L;
    let right = 0, block = false;
    const R = b.r.route;
    const bounds = R.bounds(R.sample(b.s, 0, _o2).i, (this._bb2 || (this._bb2 = [0, 0])));
    // pass inside the narrowest water just ahead, not only the water here
    if (b.plo > bounds[0]) bounds[0] = b.plo;
    if (b.phi < bounds[1]) bounds[1] = b.phi;
    const m = b.t.beam * 0.5 + 0.5;
    const wide = R.half[_o2.i] * 2 > 50;
    let passD = Infinity, passLo = -Infinity;
    let sideLo = -Infinity, sideHi = Infinity;
    const test = (ox, oz, ohx, ohz, olen, obeam, ov, ovx, ovz, moving, oid, ob) => {
      const dx = ox - b.x, dz = oz - b.z;
      const along = dx * b.hx + dz * b.hz;
      if (along < -(L + olen) * 0.5 - 3 || along > look + olen / 2 + 30) return;
      const lat = -dx * b.hz + dz * b.hx;
      const dot = b.hx * ohx + b.hz * ohz;
      // its half extent across my heading and along it (a boat lying across my way is as wide as it is long)
      const ca = Math.abs(dot), sa = Math.abs(b.hx * ohz - b.hz * ohx);
      const latExt = olen * 0.5 * sa + obeam * 0.5 * ca;
      const alongExt = olen * 0.5 * ca + obeam * 0.5 * sa;
      const room = b.t.beam * 0.5 + latExt + 1.2;
      // alongside (not crossing): the side it is on is closed to me
      if (ca > 0.3 && Math.abs(along) < L * 0.5 + alongExt + 2 && Math.abs(lat) < room + 1.5) {
        if (lat > 0) sideHi = Math.min(sideHi, b.d + lat - room);
        else sideLo = Math.max(sideLo, b.d + lat + room);
      }
      if (ob !== null && ob.r === b.r && moving && Math.abs(ob.d - b.d) < room) {
        // the same route: the order and the distance along it decide, which also holds in sharp bends
        const ds = R.wrap(ob.s - b.s + R.length / 2) - R.length / 2;
        if (ds <= 0) return;
        const gs = ds - (L + olen) * 0.5;
        if (gs > look) return;
        const lim = ov + (gs - 5 - b.v * 2) * 0.25;
        if (lim < vt) (b.why = 'follow:' + oid), (b.queued = ob.why === 'oneway' || ob.queued);
        vt = Math.min(vt, Math.max(0, lim));
        if (gs < 3) block = true;
        return;
      }
      if (along > look + olen / 2) return;
      const gap = along - L * 0.5 - alongExt;
      // the same way, or standing still across it: follow it or pass it
      if (!moving || dot > 0.6 || (ov < 0.3 && dot > -0.85)) {
        if (Math.abs(lat) > room + 6) return;
        // a boat waiting at the mouth of a one-way canal I do not enter is passed like a moored one
        const parked = ob !== null && ob.why === 'oneway' && ov < 0.15 && !(b.owAhead < 150);
        // pass it where the water allows (a pontoon, a moored boat, a slower boat on wide water): something
        // standing on the side that needs the smaller move, a moving boat on its left
        const still = !moving || parked;
        if (still || (wide && ov < b.v * 0.8 + 0.2)) {
          const tl = b.d + lat - room - 0.3;
          const tr = b.d + lat + room + 0.3;
          // what lies at a bank (a pontoon, a boat moored at it) is passed on its open-water side only, so
          // no boat squeezes in between a moored boat and its landing
          const moored = ob === null || (ob.mode !== MODE.RUN && ob.mode !== MODE.METEOR);
          const od = b.d + lat;
          const atRight = moored && od > (bounds[0] + bounds[1]) * 0.5;
          const atLeft = moored && !atRight;
          const okL = !atLeft && lat > -room && tl >= bounds[0] + m;
          const okR = still && !atRight && lat < room && tr <= bounds[1] - m;
          const side = okL && okR ? (b.d - tl <= tr - b.d ? -1 : 1) : okL ? -1 : okR ? 1 : 0;
          if (side !== 0) {
            if (side < 0) passD = Math.min(passD, tl);
            else passLo = Math.max(passLo, tr);
            if (still) {
              // while it is still in the way, slow down so that the move across is done before reaching it
              if (Math.abs(lat) < room && along > 0) {
                vt = Math.min(vt, b.t.canal ? 1.8 : 3.5, Math.max(0, (gap - 1.5) * 0.3));
                if (gap < 1.5) b.why = 'pass:' + oid;
              }
              return;
            }
            // overtaking: keep the distance until out beside it
            if (Math.abs(lat) >= room) return;
          }
        }
        if (along <= 0 || Math.abs(lat) > room) return;
        // never two boats waiting for each other: the one that already follows me is not followed back
        if (ob && ob.why === 'follow:' + b.id && b.id < oid) return;
        const safe = 5 + b.v * 2;
        const lim = (moving ? ov * Math.max(0, dot) : 0) + (gap - safe) * 0.25;
        if (lim < vt) b.why = 'follow:' + oid;
        vt = Math.min(vt, Math.max(0, lim));
        if (gap < 3) block = true;
        return;
      }
      // coming towards or crossing: closest approach of the two tracks
      if (Math.abs(lat) > look) return;
      // whoever should give way, never run into a boat that is already across the bow
      if (dot > -0.85 && along > 0 && Math.abs(lat) < room && gap < 6 + b.v * 3) {
        const lim = (gap - 3) * 0.25;
        if (lim < vt) b.why = 'avoid:' + oid;
        vt = Math.min(vt, Math.max(0, lim));
      }
      const rvx = ovx - b.hx * b.v, rvz = ovz - b.hz * b.v;
      const rv2 = rvx * rvx + rvz * rvz;
      const tc = rv2 > 1e-4 ? -(dx * rvx + dz * rvz) / rv2 : 0;
      if (tc < 0 || tc > 25) return;
      const cx = dx + rvx * tc, cz = dz + rvz * tc;
      const miss = Math.hypot(cx, cz);
      const need = dot < -0.85 ? room : (L + olen) * 0.5 + 2;
      if (miss > need) return;
      if (dot < -0.85) {
        // head on: both keep right; where there is no room the smaller (or later) one waits
        const shift = need - miss + 0.5;
        if (b.d + shift <= bounds[1] - m) right = Math.max(right, shift);
        const mine = L * 1000 + (1000 - (b.id % 1000));
        const theirs = olen * 1000 + (1000 - (oid % 1000));
        if (b.d + shift > bounds[1] - m && mine < theirs && gap < 60) {
          vt = Math.min(vt, Math.max(0, (gap - 15) * 0.15));
          b.why = 'yield:' + oid;
        }
      } else if (rank(L) < rank(olen) || (rank(L) === rank(olen) && (lat > 0 || (Math.abs(lat) < 2 && b.id > oid)))) {
        // crossing: small craft keep out of the way of the big ships; between equals the one that has the
        // other on its starboard side gives way. It stops short of where the two tracks cross until the
        // other is through
        const cr = b.hx * ohz - b.hz * ohx;
        let stopAt = gap - 6;
        if (Math.abs(cr) > 0.2) stopAt = (dx * ohz - dz * ohx) / cr - (obeam + L) * 0.5 - 4;
        // already in its way: go on and clear it rather than stop across its bow
        if (stopAt > -4) {
          vt = Math.min(vt, Math.max(0, stopAt * 0.15));
          b.why = 'cross:' + oid;
        }
      }
    };
    const reach = look + 160;
    for (const o of this.boats) {
      if (o === b || o.dead) continue;
      if (Math.abs(o.x - b.x) > reach || Math.abs(o.z - b.z) > reach) continue;
      const mv = o.mode === MODE.RUN || o.mode === MODE.METEOR;
      test(o.x, o.z, o.hx, o.hz, o.t.length, o.t.beam, o.v, o.hx * o.v, o.hz * o.v, mv, o.id, o);
    }
    for (const o of this.obstacles) {
      if (b.stop && b.stop.landing === o.landing && R.wrap(b.stop.s - b.s) < 170) continue;
      if (b.lastStop && b.lastStop.landing === o.landing && R.wrap(b.s - b.lastStop.s) < 60) continue;
      test(o.x, o.z, o.hx, o.hz, o.length, o.beam, 0, 0, 0, false, 0, null);
    }
    b.pass = passD;
    b.passLo = passLo;
    b.dodge = right;
    b.sideLo = sideLo;
    b.sideHi = sideHi;
    if (block) vt = 0;
    void dTarget;
    return vt;
  }

  /* -------------------------------------------------------------------------------- special boats */

  _flotilla(w, density) {
    if (!this.stations.length) return;
    const f = flotillaFactor(w.hours, w.doy);
    const n = Math.min(this.stations.length, Math.round(f * 45 * Math.min(1.5, density)));
    for (let k = 0; k < this.stations.length; k++) {
      const st = this.stations[k];
      const b = this._station[k];
      const near = Math.hypot(st.x - w.px, st.z - w.pz) < w.radius;
      if (k < n && near && !b) {
        // appear out of sight, or at once when warm
        const dx = st.x - w.px, dz = st.z - w.pz;
        const d = Math.hypot(dx, dz);
        const behind = (dx * (w.fx ?? 0) + dz * (w.fz ?? -1)) / (d || 1) < -0.2;
        if (!w.warm && !behind && d < w.radius * 0.6 && f > 0.05 && this.warmDone) continue;
        const t = TYPES[k % 5 === 4 ? 'banquet' : 'neva'];
        const nb = this._make(t, null, 0, MODE.STATION);
        nb.x = st.x;
        nb.z = st.z;
        nb.hx = st.hx;
        nb.hz = st.hz;
        nb.st = st;
        this._station[k] = nb;
      } else if (b && (k >= n || !near)) {
        const dx = b.x - w.px, dz = b.z - w.pz;
        const d = Math.hypot(dx, dz);
        const behind = (dx * (w.fx ?? 0) + dz * (w.fz ?? -1)) / (d || 1) < -0.2;
        if (w.warm || behind || d > w.radius * 0.6 || !near) b.dead = true;
      }
    }
  }

  _stepStation(b, dt, w) {
    // holding station: a slow drift round the mark with the engines ticking
    const st = b.st;
    const ph = this.time * 0.05 + b.id;
    b.x = st.x + Math.sin(ph) * 2.0 + st.hx * Math.sin(ph * 0.7) * 1.5;
    b.z = st.z + Math.cos(ph * 0.8) * 2.0 + st.hz * Math.sin(ph * 0.7) * 1.5;
    const a = Math.sin(ph * 0.6) * 0.06;
    const c = Math.cos(a), s = Math.sin(a);
    b.hx = st.hx * c - st.hz * s;
    b.hz = st.hx * s + st.hz * c;
    b.v = 0.2;
    void dt;
    void w;
  }

  /** Hydrofoils: one waits at the Palace pier, leaves on the half hour, rises onto its foils past the bridge. */
  _meteor(w) {
    const e = this.meteorRoute;
    if (!e) return;
    const R = e.route;
    const near = Math.hypot(R.x[0] - w.px, R.z[0] - w.pz) < w.radius + R.length;
    const ph = meteorPhase(w.hours);
    const season = inSeason('meteor', w.doy);
    let pier = null;
    for (const b of this.boats) if (b.t.id === 'meteor' && b.mode === MODE.PIER) pier = b;
    const cycle = ph < 0 ? -1 : Math.floor(((w.hours - 10) * 60) / 30);
    if (!season || ph < 0 || !near) {
      if (pier) pier.dead = true;
      this._meteorCycle = cycle;
      return;
    }
    if (!pier && ph > 8) {
      const b = this._make(TYPES.meteor, e, 0, MODE.PIER);
      R.sample(0, 0, _o);
      b.x = _o.x;
      b.z = _o.z;
      b.hx = _o.hx;
      b.hz = _o.hz;
      pier = b;
    }
    if (pier && cycle !== this._meteorCycle && this._meteorCycle >= 0 && ph < 2) {
      pier.mode = MODE.METEOR;
      pier.horn = 1;
    }
    // a departure that was missed by a jump in time: send one already under way when warm
    if (w.warm && ph < 12 && !this.boats.some((b) => b.t.id === 'meteor' && b.mode === MODE.METEOR)) {
      const s = Math.min(R.length - 200, ph * 60 * 9);
      if (s > 60) {
        const b = this._make(TYPES.meteor, e, s, MODE.METEOR);
        b.v = s > this.meteorFoilAt ? 15 : 6.5;
        R.sample(s, 0, _o);
        b.x = _o.x;
        b.z = _o.z;
        b.hx = _o.hx;
        b.hz = _o.hz;
      }
    }
    this._meteorCycle = cycle;
  }

  /* ------------------------------------------------------------------------------------------ pose */

  /** Float: height from the waves, pitch and roll from the water, the speed and the turn; the foils. */
  _pose(dt) {
    const hAt = this.water.heightAt;
    const k = 1 - Math.exp(-dt * 2.5);
    for (const b of this.boats) {
      if (b.mode === MODE.METEOR) this._stepMeteor(b, dt);
      const yaw = Math.atan2(-b.hx, -b.hz);
      if (Number.isNaN(b._yaw)) b._yaw = yaw;
      let dy = yaw - b._yaw;
      dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      b.yawRate = dt > 0 ? dy / dt : 0;
      b._yaw = yaw;
      b.yaw = yaw;
      const L = b.t.length;
      let y = 0, pitchW = 0, rollW = 0;
      if (hAt) {
        const h0 = hAt(b.x, b.z);
        const hb = hAt(b.x + b.hx * L * 0.4, b.z + b.hz * L * 0.4);
        const hs = hAt(b.x - b.hx * L * 0.4, b.z - b.hz * L * 0.4);
        const hr = hAt(b.x - b.hz * b.t.beam * 0.4, b.z + b.hx * b.t.beam * 0.4);
        const hl = hAt(b.x + b.hz * b.t.beam * 0.4, b.z - b.hx * b.t.beam * 0.4);
        y = (h0 * 2 + hb + hs + hr + hl) / 6;
        pitchW = Math.atan2(hb - hs, L * 0.8);
        rollW = Math.atan2(hl - hr, b.t.beam * 0.8);
      }
      const roll = b.t.roll;
      // squat and bow-up under power, heel outward in a turn (displacement), inward for fast craft
      const accel = b.vt > b.v + 0.1 ? 1 : 0;
      const pTarget = pitchW * (0.4 + 0.6 * roll) + (accel * 0.012 + Math.min(1, b.v / 8) * 0.02) * roll;
      const fast = b.v > 6 && b.t.canal;
      const rTarget = rollW * (0.4 + 0.6 * roll) + Math.max(-0.08, Math.min(0.08, b.yawRate * b.v * (fast ? -0.06 : 0.03))) * roll;
      b.pitch += (pTarget - b.pitch) * k;
      b.roll += (rTarget - b.roll) * k;
      const lift = b.t.foils ? b.t.foils * smoothstep(b.t.foilSpeed * 0.75, b.t.foilSpeed, b.v) : 0;
      b.lift += (lift - b.lift) * (1 - Math.exp(-dt * 0.8));
      b.y = y + b.lift - (b.t.canal ? 0.02 : 0);
      // wake every few metres of way
      const add = this.water.addWake;
      if (add && b.v > 0.4 && b.sp - b.wakeAt > 3) {
        b.wakeAt = b.sp;
        const sx = b.x - b.hx * L * 0.48, sz = b.z - b.hz * L * 0.48;
        const strength = Math.min(1, 0.25 + b.v / 6) * (b.lift > 0.5 ? 0.6 : 1);
        add(sx, sz, { width: b.t.beam * (b.lift > 0.5 ? 0.6 : 1), speed: b.v, strength });
      }
    }
  }

  _stepMeteor(b, dt) {
    const R = b.r.route;
    const vt = b.s > this.meteorFoilAt ? 17 : 6.5;
    const acc = b.s > this.meteorFoilAt ? 0.6 : 0.35;
    b.v += Math.max(-acc * dt, Math.min(acc * dt, vt - b.v));
    b.vt = vt;
    b.s += b.v * dt;
    b.sp += b.v * dt;
    if (b.s >= R.length - 2) {
      b.dead = true;
      return;
    }
    R.sample(b.s, 0, _o2);
    b.x = _o2.x;
    b.z = _o2.z;
    b.hx = _o2.hx;
    b.hz = _o2.hz;
  }

  /** Occupancy factor of a new boat. */
  occupancyFor(hours, doy, weather) {
    return occupancy(hours, doy, weather);
  }

  /** Remove every boat. */
  clear() {
    for (let k = this.boats.length - 1; k >= 0; k--) this._remove(k);
  }
}

function smoothstep(a, b, x) {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}
